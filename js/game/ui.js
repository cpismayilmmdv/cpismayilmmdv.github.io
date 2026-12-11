// RoadMap 3D game: everything in HTML on top of the 3D view.
// HUD (stage, timer, falls, controls hint, "Hold to skip"), toasts, contextual hints,
// the "Press E" prompt, the pause menu, the terminal panel, the respawn fade
// and the touch controls (joystick, buttons, look area).

(function () {
  const RG = window.RoadmapGame;

  const FOCUSABLE = 'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

  function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text) e.textContent = text;
    return e;
  }

  // Keep Tab inside a dialog
  function trapFocus(container, event) {
    if (event.key !== "Tab") return;
    const items = Array.from(container.querySelectorAll(FOCUSABLE)).filter((n) => n.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    } else if (!container.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
    }
  }

  function UI(root, options) {
    this.root = root;
    this.isTouch = options.isTouch;
    this.reduceMotion = options.reduceMotion;
    this.toastQueue = [];
    this.toastBusy = false;
    this.hintTimer = null;

    // ---- HUD ----
    const hud = el("div", "rmg-hud");
    this.stageText = el("p", "rmg-chip rmg-stage");
    const stats = el("div", "rmg-stats");
    this.timeText = el("p", "rmg-chip rmg-time");
    this.fallsText = el("p", "rmg-chip rmg-falls");
    this.autoUsedText = el("p", "rmg-chip rmg-auto-used", "Auto-run used");
    this.autoUsedText.hidden = true;
    this.pauseBtn = el("button", "rmg-chip rmg-pause-btn", "Pause");
    this.pauseBtn.type = "button";
    stats.append(this.timeText, this.autoUsedText, this.fallsText, this.pauseBtn);

    // "Hold to skip": a progress bar fills while the button (or N) is held
    this.skipBtn = el("button", "rmg-skip");
    this.skipBtn.type = "button";
    this.skipBtn.setAttribute("aria-label",
      `Hold to skip: press and hold for ${RG.AutoRun.HOLD_SECONDS} seconds to let Bit run to the next island`);
    this.skipLabel = el("span", "rmg-skip-label", "Hold to skip");
    this.skipLabel.setAttribute("aria-hidden", "true");
    this.skipBar = el("span", "rmg-skip-bar");
    this.skipBar.setAttribute("aria-hidden", "true");
    this.skipBtn.append(this.skipLabel, this.skipBar);
    this.skipBtn.addEventListener("contextmenu", (e) => e.preventDefault()); // long press on touch screens
    this.stopBtn = el("button", "rmg-skip rmg-stop", "Stop");
    this.stopBtn.type = "button";
    this.stopBtn.setAttribute("aria-label", "Stop the auto-run and take control");
    this.stopBtn.hidden = true;

    this.toastSlot = el("div", "rmg-toasts");
    this.toastSlot.setAttribute("role", "status");
    this.toastSlot.setAttribute("aria-live", "polite");

    this.hint = el("p", "rmg-hint");
    this.hint.setAttribute("aria-live", "polite");
    this.prompt = el("p", "rmg-prompt", this.isTouch ? "Tap Use to open the terminal" : "Press E");
    this.prompt.hidden = true;
    this.lockPrompt = el("p", "rmg-lock-prompt", "Click to look around with the mouse");
    this.lockPrompt.hidden = true;

    this.controls = el(
      "p",
      "rmg-controls",
      this.isTouch
        ? "Stick: move · Drag right side: look · Jump · Sprint · Slide · Use · Hold to skip"
        : "WASD/arrows: move · Mouse: look · Space: jump · Shift: sprint · C: slide · E: use · R: checkpoint · Hold N: skip · Esc: pause"
    );
    hud.append(this.stageText, stats, this.skipBtn, this.stopBtn, this.toastSlot, this.hint, this.prompt, this.lockPrompt, this.controls);

    // ---- Respawn fade ----
    this.fadeEl = el("div", "rmg-fade");
    this.fadeEl.setAttribute("aria-hidden", "true");

    // ---- Pause menu ----
    this.menu = el("div", "rmg-dialog rmg-menu");
    this.menu.setAttribute("role", "dialog");
    this.menu.setAttribute("aria-modal", "true");
    this.menu.setAttribute("aria-labelledby", "rmg-menu-title");
    this.menu.hidden = true;
    const menuBox = el("div", "rmg-dialog-box rmg-menu-box");
    const menuTitle = el("h2", "rmg-menu-title", "Paused");
    menuTitle.id = "rmg-menu-title";
    this.menuButtons = {};
    const actions = [
      ["resume", "Resume"],
      ["restart", "Restart from the last checkpoint"],
      ["skip", "Skip to the next terminal"],
      ["classic", "Classic view"],
      ["quit", "Quit"],
    ];
    const list = el("div", "rmg-menu-actions");
    actions.forEach(([key, label]) => {
      const b = el("button", "rmg-btn" + (key === "resume" ? " rmg-btn-primary" : ""), label);
      b.type = "button";
      b.dataset.action = key;
      this.menuButtons[key] = b;
      list.append(b);
    });
    menuBox.append(menuTitle, list);
    this.menu.append(menuBox);
    this.menu.addEventListener("keydown", (e) => trapFocus(this.menu, e));

    // ---- Terminal panel ----
    this.panel = el("div", "rmg-dialog rmg-panel");
    this.panel.setAttribute("role", "dialog");
    this.panel.setAttribute("aria-modal", "true");
    this.panel.hidden = true;
    this.panelBox = el("div", "rmg-dialog-box rmg-panel-box");
    const panelBar = el("div", "rmg-panel-bar");
    this.panelLabel = el("p", "rmg-panel-label");
    this.panelClose = el("button", "rmg-btn rmg-btn-primary rmg-panel-close", "Close");
    this.panelClose.type = "button";
    panelBar.append(this.panelLabel, this.panelClose);
    this.panelBody = el("div", "rmg-panel-body");
    this.panelBody.tabIndex = 0; // scrollable with the keyboard
    this.panelBox.append(panelBar, this.panelBody);
    this.panel.append(this.panelBox);
    this.panel.addEventListener("keydown", (e) => trapFocus(this.panel, e));

    // ---- End screen: shown once all stages are cleared ----
    this.end = el("div", "rmg-dialog rmg-end");
    this.end.setAttribute("role", "dialog");
    this.end.setAttribute("aria-modal", "true");
    this.end.setAttribute("aria-labelledby", "rmg-end-title");
    this.end.hidden = true;
    const endBox = el("div", "rmg-dialog-box rmg-menu-box rmg-end-box");
    const endTitle = el("h2", "rmg-menu-title", "All stages cleared");
    endTitle.id = "rmg-end-title";
    this.endStats = el("ul", "rmg-end-stats");
    this.endButtons = {};
    const endList = el("div", "rmg-menu-actions");
    [["again", "Play again"], ["classic", "Classic view"], ["quit", "Quit"]].forEach(([key, label]) => {
      const b = el("button", "rmg-btn" + (key === "again" ? " rmg-btn-primary" : ""), label);
      b.type = "button";
      b.dataset.action = key;
      this.endButtons[key] = b;
      endList.append(b);
    });
    endBox.append(endTitle, this.endStats, endList);
    this.end.append(endBox);
    this.end.addEventListener("keydown", (e) => trapFocus(this.end, e));

    root.append(hud, this.fadeEl, this.menu, this.panel, this.end);

    // ---- Touch controls ----
    this.touch = {
      x: 0, y: 0, lookX: 0, lookY: 0,
      jumpHeld: false, jumpPressed: false, sprint: false,
      slideHeld: false, slidePressed: false, usePressed: false,
    };
    if (this.isTouch) this.buildTouch();
  }

  UI.prototype.buildTouch = function () {
    const t = this.touch;
    const wrap = el("div", "rmg-touch");
    const look = el("div", "rmg-look-zone");
    const stickZone = el("div", "rmg-stick-zone");
    const stick = el("div", "rmg-stick");
    const knob = el("div", "rmg-stick-knob");
    stick.append(knob);
    stickZone.append(stick);
    stickZone.setAttribute("aria-hidden", "true");
    look.setAttribute("aria-hidden", "true");

    const buttons = el("div", "rmg-touch-buttons");
    const mk = (label, cls) => {
      const b = el("button", "rmg-touch-btn " + cls, label);
      b.type = "button";
      return b;
    };
    const jump = mk("Jump", "rmg-t-jump");
    const sprint = mk("Sprint", "rmg-t-sprint");
    sprint.setAttribute("aria-pressed", "false");
    const slide = mk("Slide", "rmg-t-slide");
    const use = mk("Use", "rmg-t-use");
    buttons.append(sprint, slide, use, jump);
    wrap.append(look, stickZone, buttons);
    this.root.append(wrap);
    this.useBtn = use;

    // Joystick: the first finger on the left side
    const RADIUS = 50;
    let stickId = null;
    let cx = 0, cy = 0;
    stickZone.addEventListener("pointerdown", (e) => {
      t.takeover = true; // touching the joystick stops an auto-run
      if (stickId !== null) return;
      stickId = e.pointerId;
      stickZone.setPointerCapture(e.pointerId);
      const r = stick.getBoundingClientRect();
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
      moveStick(e);
    });
    const moveStick = (e) => {
      if (e.pointerId !== stickId) return;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const len = Math.hypot(dx, dy);
      if (len > RADIUS) { dx *= RADIUS / len; dy *= RADIUS / len; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      t.x = dx / RADIUS;
      t.y = -dy / RADIUS;
    };
    const endStick = (e) => {
      if (e.pointerId !== stickId) return;
      stickId = null;
      t.x = t.y = 0;
      knob.style.transform = "";
    };
    stickZone.addEventListener("pointermove", moveStick);
    stickZone.addEventListener("pointerup", endStick);
    stickZone.addEventListener("pointercancel", endStick);

    // Look: drag on the right side
    let lookId = null, lx = 0, ly = 0;
    look.addEventListener("pointerdown", (e) => {
      if (lookId !== null) return;
      lookId = e.pointerId;
      look.setPointerCapture(e.pointerId);
      lx = e.clientX; ly = e.clientY;
    });
    look.addEventListener("pointermove", (e) => {
      if (e.pointerId !== lookId) return;
      t.lookX += e.clientX - lx;
      t.lookY += e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
    });
    const endLook = (e) => { if (e.pointerId === lookId) lookId = null; };
    look.addEventListener("pointerup", endLook);
    look.addEventListener("pointercancel", endLook);

    // Buttons: hold for jump and slide, tap for sprint (toggle) and use
    const hold = (btn, onDown, onUp) => {
      btn.addEventListener("pointerdown", (e) => { e.preventDefault(); btn.setPointerCapture(e.pointerId); onDown(); });
      btn.addEventListener("pointerup", onUp);
      btn.addEventListener("pointercancel", onUp);
    };
    hold(jump, () => { t.jumpHeld = true; t.jumpPressed = true; }, () => { t.jumpHeld = false; });
    hold(slide, () => { t.slideHeld = true; t.slidePressed = true; }, () => { t.slideHeld = false; });
    sprint.addEventListener("click", () => {
      t.sprint = !t.sprint;
      sprint.setAttribute("aria-pressed", String(t.sprint));
    });
    use.addEventListener("click", () => { t.usePressed = true; });
  };

  // ---- HUD updates ----
  UI.prototype.setStage = function (number, total, name) {
    this.stageText.textContent = `Stage ${number} / ${total}: ${name}`;
  };

  UI.prototype.setTime = function (seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    const text = `Time ${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    if (this.timeText.textContent !== text) this.timeText.textContent = text;
  };

  UI.prototype.setFalls = function (n) {
    this.fallsText.textContent = `Falls ${n}`;
  };

  // Hold to skip: fraction 0..1 while held, or null when released
  UI.prototype.setHold = function (fraction) {
    const holding = fraction !== null;
    this.skipBtn.classList.toggle("is-holding", holding);
    this.skipLabel.textContent = holding ? "Keep holding..." : "Hold to skip";
    this.skipBar.style.transform = `scaleX(${holding ? fraction : 0})`;
  };

  // During an auto-run the Stop button replaces "Hold to skip"
  UI.prototype.setAutoRunning = function (running) {
    const focusWasOn = document.activeElement;
    this.skipBtn.hidden = running;
    this.stopBtn.hidden = !running;
    if (running && focusWasOn === this.skipBtn) this.stopBtn.focus();
    if (!running && focusWasOn === this.stopBtn) this.skipBtn.focus();
  };

  UI.prototype.setAutoUsed = function (used) {
    this.autoUsedText.hidden = !used;
  };

  UI.prototype.setPrompt = function (visible) {
    if (this.prompt.hidden === !visible) return;
    this.prompt.hidden = !visible;
    if (this.useBtn) this.useBtn.classList.toggle("is-ready", visible);
  };

  UI.prototype.setLockPrompt = function (visible) {
    this.lockPrompt.hidden = !visible;
  };

  // ---- Toasts: one at a time; a waiting toast shortens the current one ----
  const TOAST_TIME = 2600;
  const TOAST_MIN = 1200;

  UI.prototype.toast = function (text, kind) {
    this.toastQueue.push({ text, kind });
    if (!this.toastBusy) this.nextToast();
    else this.scheduleToastEnd();
  };

  UI.prototype.nextToast = function () {
    const item = this.toastQueue.shift();
    if (!item) {
      this.toastBusy = false;
      return;
    }
    this.toastBusy = true;
    const t = el("p", "rmg-toast" + (item.kind ? " rmg-toast-" + item.kind : ""), item.text);
    this.toastSlot.replaceChildren(t);
    this.toastShownAt = performance.now();
    this.scheduleToastEnd();
  };

  UI.prototype.scheduleToastEnd = function () {
    const t = this.toastSlot.querySelector(".rmg-toast:not(.is-leaving)");
    if (!t) return;
    clearTimeout(this.toastTimer);
    const stay = this.toastQueue.length ? TOAST_MIN : TOAST_TIME;
    const wait = Math.max(0, stay - (performance.now() - this.toastShownAt));
    this.toastTimer = setTimeout(() => {
      t.classList.add("is-leaving");
      setTimeout(() => { t.remove(); this.nextToast(); }, this.reduceMotion ? 0 : 250);
    }, wait);
  };

  // ---- Contextual hints ----
  UI.prototype.showHint = function (text, seconds) {
    clearTimeout(this.hintTimer);
    this.hint.textContent = text;
    this.hint.classList.add("is-visible");
    this.hintTimer = setTimeout(() => this.hideHint(), (seconds || 7) * 1000);
  };

  UI.prototype.hideHint = function () {
    clearTimeout(this.hintTimer);
    this.hint.classList.remove("is-visible");
  };

  // ---- Respawn fade (skipped with reduced motion) ----
  UI.prototype.fade = function (midway) {
    if (this.reduceMotion) {
      midway();
      return;
    }
    this.fadeEl.classList.add("is-on");
    setTimeout(() => {
      midway();
      this.fadeEl.classList.remove("is-on");
    }, 220);
  };

  // ---- Pause menu ----
  UI.prototype.openMenu = function () {
    this.menu.hidden = false;
    this.menuButtons.resume.focus();
  };

  UI.prototype.closeMenu = function () {
    this.menu.hidden = true;
  };

  UI.prototype.menuOpen = function () {
    return !this.menu.hidden;
  };

  // ---- End screen ----
  UI.prototype.openEnd = function (result) {
    const m = Math.floor(result.time / 60);
    const sec = Math.floor(result.time % 60);
    const lines = [
      `Time ${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`,
      `Falls ${result.falls}`,
    ];
    if (result.autoUsed) lines.push("Auto-run used");
    this.endStats.replaceChildren(...lines.map((text) => el("li", "rmg-chip", text)));
    if (result.autoUsed) this.endStats.lastChild.classList.add("rmg-auto-used");
    this.root.classList.add("rmg-ended");
    this.end.hidden = false;
    this.endButtons.again.focus();
  };

  UI.prototype.closeEnd = function () {
    this.end.hidden = true;
    this.root.classList.remove("rmg-ended");
  };

  UI.prototype.endOpen = function () {
    return !this.end.hidden;
  };

  // ---- Terminal panel: shows a copy of a stage section ----
  UI.prototype.openPanel = function (content, label) {
    this.panelLabel.textContent = label;
    this.panelBody.replaceChildren(content);
    const heading = content.querySelector("h2");
    if (heading) {
      heading.id = "rmg-panel-title";
      this.panel.setAttribute("aria-labelledby", "rmg-panel-title");
    } else {
      this.panel.setAttribute("aria-label", label);
    }
    this.panel.hidden = false;
    this.panelBody.scrollTop = 0;
    this.panelClose.focus();
  };

  UI.prototype.closePanel = function () {
    this.panel.hidden = true;
    this.panelBody.replaceChildren();
  };

  UI.prototype.panelOpen = function () {
    return !this.panel.hidden;
  };

  RG.UI = UI;
})();

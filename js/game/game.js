// RoadMap 3D game: main loop and orchestration.
// RoadmapGame is the only global (besides THREE). js/roadmap.js calls
// RoadmapGame.start(options) after loading the scripts:
//   options.getStage(n) -> { node, achievement } : a copy of stage n's section
//   options.onClassic() : open the Classic view
//   options.returnFocus : element that gets focus back after quitting

(function () {
  const RG = window.RoadmapGame;

  const MOUSE_SENSITIVITY = 0.0024; // radians per pixel
  const TOUCH_SENSITIVITY = 0.006;
  const TERMINAL_RANGE = 2.3;       // m from a terminal to show "Press E"
  const CHECKPOINT_RADIUS = 1.2;
  const MOVE_KEYS = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"];

  const MOVE_TOASTS = { wallJump: "Wall jump!", slide: "Slide!", ledgeGrab: "Ledge grab!", vault: "Vault!" };
  const GAME_KEYS = [
    "KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
    "Space", "ShiftLeft", "ShiftRight", "KeyC", "KeyE", "KeyR",
  ];

  const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;
  const currentTheme = () => (document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");

  function Game() {
    this.level = RG.levelData;
    this.reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.isTouch = window.matchMedia("(hover: none) and (pointer: coarse)").matches;

    // Overlay that holds the 3D view and the HTML interface
    this.root = document.createElement("div");
    this.root.className = "rmg-root";
    this.root.tabIndex = -1;
    this.root.setAttribute("role", "application");
    this.root.setAttribute("aria-label", "RoadMap 3D game");
    if (this.isTouch) this.root.classList.add("rmg-is-touch");

    // One renderer for the whole visit (it throws if WebGL cannot start)
    this.renderer = new THREE.WebGLRenderer({ antialias: !this.isTouch, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isTouch ? 1.5 : 2));
    this.canvas = this.renderer.domElement;
    this.canvas.className = "rmg-canvas";
    this.canvas.setAttribute("aria-hidden", "true");
    this.root.append(this.canvas);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 1400);
    this.world = new RG.World(this.scene, this.level, currentTheme(), this.reduceMotion);
    this.player = new RG.Player(this.scene, this.reduceMotion);
    this.player.setTheme(currentTheme());
    this.follow = new RG.FollowCamera(this.camera, this.reduceMotion);
    this.ui = new RG.UI(this.root, { isTouch: this.isTouch, reduceMotion: this.reduceMotion });
    this.autoRun = new RG.AutoRun(this.level, this.world.colliders, this.reduceMotion, this.world.movers);
    this.holdSources = new Set(); // what is holding "Hold to skip": pointer, N key, keyboard on the button
    this.holdTime = 0;

    this.colliders = this.world.colliders;
    this.keys = new Set();
    this.edges = {};          // keys pressed since the last frame
    this.lookX = 0;
    this.lookY = 0;
    this.running = false;
    this.isOpen = false;
    this.raf = 0;

    this.frame = this.frame.bind(this);
    this.bindHandlers();
    this.bindUi();
  }

  // ---- Opening and closing ----
  Game.prototype.open = function (options) {
    this.options = options || {};
    this.resetRun();
    document.documentElement.classList.add("rmg-open");
    document.body.append(this.root);
    this.isOpen = true;
    this.paused = false;
    this.addListeners();
    this.applyTheme();
    this.requestFullscreen();
    this.resize();
    this.root.focus({ preventScroll: true });
    this.updateLockPrompt();
    this.startLoop();
  };

  Game.prototype.quit = function () {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.stopLoop();
    this.removeListeners();
    this.releaseLock();
    if (fullscreenElement() === this.root) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) {
        const p = exit.call(document);
        if (p && p.catch) p.catch(() => {});
      }
    }
    this.ui.closeMenu();
    this.ui.closePanel();
    this.ui.hideHint();
    this.root.remove();
    document.documentElement.classList.remove("rmg-open");
    this.keys.clear();
  };

  // A fresh run: Bit at the spawn point, no progress
  Game.prototype.resetRun = function () {
    this.time = 0;
    this.falls = 0;
    this.checkpoint = null;
    this.islandStage = null;
    this.visitedIslands = new Set();
    this.openedTerminals = new Set();
    this.movesDone = new Set();
    this.hintsShown = new Set();
    this.currentHint = null;
    this.respawning = false;
    this.nearTerminal = null;
    this.finished = false;     // the last terminal has been opened: the timer stops
    this.result = null;        // the frozen numbers shown at the top of the last terminal's panel
    this.endAutoRun();
    this.autoUsed = false;
    this.ui.setAutoUsed(false);
    this.cancelHold();
    this.world.refreshCheckpoints(null);
    const spawn = this.level.spawn;
    this.player.reset(spawn.pos, spawn.yaw);
    this.follow.snap(this.player.pos, spawn.yaw);
    this.setIsland(this.level.islands.find((i) => i.open));
    this.ui.setFalls(0);
    this.ui.setTime(0);
    this.ui.setPrompt(false);
  };

  // ---- Full screen and pointer lock ----
  Game.prototype.requestFullscreen = function () {
    const req = this.root.requestFullscreen || this.root.webkitRequestFullscreen;
    if (!req || fullscreenElement() === this.root) return; // no API: the fixed overlay fills the viewport
    try {
      const p = req.call(this.root);
      if (p && p.catch) p.catch(() => {});
    } catch (e) {
      /* not allowed now: the overlay still fills the viewport */
    }
  };

  Game.prototype.requestLock = function () {
    if (this.isTouch || !this.canvas.requestPointerLock || document.pointerLockElement === this.canvas) return;
    try {
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => this.updateLockPrompt());
    } catch (e) {
      /* the lock prompt stays visible */
    }
  };

  Game.prototype.releaseLock = function () {
    if (document.pointerLockElement === this.canvas) {
      this.releasingLock = true;
      document.exitPointerLock();
    }
  };

  Game.prototype.updateLockPrompt = function () {
    const show = !this.isTouch && this.isOpen && !this.paused && !this.ui.panelOpen() &&
      document.pointerLockElement !== this.canvas;
    this.ui.setLockPrompt(show);
  };

  // ---- Loop ----
  Game.prototype.startLoop = function () {
    if (this.running || !this.isOpen) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  };

  Game.prototype.stopLoop = function () {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.keys.clear();
    this.cancelHold();
  };

  Game.prototype.frame = function (now) {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.step(dt);
    this.render();
  };

  Game.prototype.render = function () {
    this.renderer.render(this.scene, this.camera);
  };

  // ---- One game step ----
  Game.prototype.step = function (dt) {
    const t = this.ui.touch;

    // Camera from mouse or touch drag
    this.follow.rotate(this.lookX * MOUSE_SENSITIVITY + t.lookX * TOUCH_SENSITIVITY,
      this.lookY * MOUSE_SENSITIVITY + t.lookY * TOUCH_SENSITIVITY);
    this.lookX = this.lookY = t.lookX = t.lookY = 0;

    // Movement relative to the camera
    const k = this.keys;
    let fwd = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0) + t.y;
    let right = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0) + t.x;
    const forwardV = new THREE.Vector3();
    const rightV = new THREE.Vector3();
    this.follow.basis(forwardV, rightV);
    const wish = forwardV.multiplyScalar(fwd).add(rightV.multiplyScalar(right));
    if (wish.length() > 1) wish.normalize();

    const input = {
      wish,
      sprint: k.has("ShiftLeft") || k.has("ShiftRight") || t.sprint,
      jumpPressed: !!this.edges.jump || t.jumpPressed,
      jumpHeld: k.has("Space") || t.jumpHeld,
      slidePressed: !!this.edges.slide || t.slidePressed,
      slideHeld: k.has("KeyC") || t.slideHeld,
      forward: fwd > 0.5, // climbs up from a ledge hang
    };
    const usePressed = !!this.edges.use || t.usePressed;
    const respawnPressed = !!this.edges.respawn;
    const takeover = !!this.edges.takeover || !!t.takeover || t.jumpPressed;
    this.edges = {};
    t.jumpPressed = t.slidePressed = t.usePressed = t.takeover = false;

    // Moving platforms move first, so Bit (or the auto-run) can ride them this frame
    this.world.updateMovers(dt);

    // Hold to skip: after RG.AutoRun.HOLD_SECONDS of holding (real time), the auto-run starts
    if (this.holdSources.size && !this.autoRun.active()) {
      this.holdTime = (performance.now() - this.holdStartedAt) / 1000;
      this.ui.setHold(Math.min(1, this.holdTime / RG.AutoRun.HOLD_SECONDS));
      if (this.holdTime >= RG.AutoRun.HOLD_SECONDS) {
        this.cancelHold();
        this.startAutoRun();
      }
    }

    // Any movement key, the jump key or the joystick gives control back at once
    if (this.autoRun.active() && takeover) this.stopAutoRun();

    if (this.autoRun.active()) {
      if (this.autoRun.update(dt, this.player)) this.finishAutoRun();
      else this.steerCamera(dt);
    } else if (!this.respawning) {
      const events = this.player.update(dt, input, this.colliders);
      this.handleEvents(events);
      if (this.player.pos.y < this.level.killY) this.respawn(true);
      else if (respawnPressed) this.respawn(false);
    }

    this.checkProgress();
    this.checkTerminals(usePressed);
    if (!this.finished) {
      this.time += dt;
      this.ui.setTime(this.time);
    }
    this.world.update(dt);
    this.follow.update(dt, this.player.pos, this.colliders);
  };

  Game.prototype.handleEvents = function (events) {
    for (const e of events) {
      if (MOVE_TOASTS[e] && !this.movesDone.has(e)) this.ui.toast(MOVE_TOASTS[e], "move");
      if (e === "roll") this.follow.addShake(0.25);
      this.movesDone.add(e);
      if (this.currentHint && this.currentHint.doneOn === e) {
        this.ui.hideHint();
        this.currentHint = null;
      }
    }
  };

  // Checkpoints, islands and hints
  Game.prototype.checkProgress = function () {
    const p = this.player;
    if (p.grounded) {
      for (const cp of this.level.checkpoints) {
        const d = Math.hypot(p.pos.x - cp.pos[0], p.pos.z - cp.pos[2]);
        if (d < CHECKPOINT_RADIUS && Math.abs(p.pos.y - cp.pos[1]) < 0.5 && this.checkpoint !== cp) {
          this.checkpoint = cp;
          this.world.refreshCheckpoints(cp.id);
          this.ui.toast("Checkpoint saved", "checkpoint");
        }
      }
      if (p.groundBox && p.groundBox.island && p.groundBox.island !== this.island) this.setIsland(p.groundBox.island);
    }

    if (this.autoRun.active()) return; // no hints while Bit runs by itself
    for (const hint of this.level.hints) {
      if (this.hintsShown.has(hint)) continue;
      const d = Math.hypot(p.pos.x - hint.at[0], p.pos.y - hint.at[1], p.pos.z - hint.at[2]);
      if (d < hint.radius) {
        this.hintsShown.add(hint);
        if (hint.doneOn && this.movesDone.has(hint.doneOn)) continue; // already knows this move
        this.currentHint = hint;
        this.ui.showHint(this.isTouch ? hint.touchText : hint.text, 7);
      }
    }
  };

  Game.prototype.setIsland = function (island) {
    if (!island) return;
    this.island = island;
    this.ui.setStage(island.stage, this.level.totalStages, island.name);
    this.visitedIslands.add(island.id);
  };

  // ---- Terminals ----
  Game.prototype.checkTerminals = function (usePressed) {
    const p = this.player.pos;
    let near = null;
    for (const t of this.level.terminals) {
      const d = Math.hypot(p.x - t.pos[0], p.z - t.pos[2]);
      if (d < TERMINAL_RANGE && Math.abs(p.y - t.pos[1]) < 1.5) near = t;
    }
    this.nearTerminal = near;
    this.ui.setPrompt(!!near);
    if (near && usePressed) this.openTerminal(near);
  };

  Game.prototype.openTerminal = function (t) {
    const info = this.options.getStage && this.options.getStage(t.stage);
    if (!info) return;
    this.stopLoop();
    this.releaseLock();
    this.ui.setPrompt(false);
    // Every link opens in a new tab, so the game and its state are never left behind
    info.node.querySelectorAll("a[href]").forEach((a) => {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      if (!a.hasAttribute("aria-label")) a.setAttribute("aria-label", a.textContent.trim() + " (opens in a new tab)");
    });
    // The last stage's terminal ends the run: the first time it is opened, the
    // timer stops and the result is saved; the panel always shows it at the top
    const last = t.stage === this.level.totalStages;
    let cleared = false;
    if (last && !this.finished) {
      this.finished = true;
      this.result = { time: this.time, falls: this.falls, autoUsed: this.autoUsed };
      this.ui.setTime(this.time);
      cleared = true;
    }
    if (last) this.ui.setResult(this.result);
    const island = this.level.islands.find((i) => i.id === t.island);
    this.ui.openPanel(info.node, `Terminal: Stage ${t.stage} / ${this.level.totalStages}${island ? ", " + island.name : ""}`,
      last ? this.ui.result : null);
    if (!this.openedTerminals.has(t.stage)) {
      this.openedTerminals.add(t.stage);
      if (info.achievement) this.ui.toast("Achievement unlocked: " + info.achievement, "achievement");
    }
    if (cleared) this.ui.toast("Achievement unlocked: All stages cleared", "achievement");
    this.updateLockPrompt();
  };

  Game.prototype.closeTerminal = function () {
    this.ui.closePanel();
    this.root.focus({ preventScroll: true });
    if (!this.paused) this.startLoop();
    this.updateLockPrompt();
  };

  // A new run from the first island: timer, falls, checkpoints and progress reset
  Game.prototype.playAgain = function () {
    this.ui.closePanel();
    this.resetRun();
    this.resume();
  };

  // ---- Respawn and skipping ----
  Game.prototype.respawn = function (fell) {
    if (this.respawning) return;
    this.respawning = true;
    if (fell) {
      this.falls += 1;
      this.ui.setFalls(this.falls);
    }
    const point = this.checkpoint || this.level.spawn;
    this.endAutoRun();
    this.ui.fade(() => {
      this.player.reset(point.pos, point.yaw);
      this.follow.snap(this.player.pos, point.yaw);
      this.respawning = false;
      this.render();
    });
  };

  // ---- Hold to skip and auto-run ----
  Game.prototype.holdStart = function (source) {
    if (!this.running || this.autoRun.active()) return;
    if (!this.holdSources.size) {
      this.holdStartedAt = performance.now(); // measured in real time
      // A timer starts the auto-run exactly on time, without waiting for the next frame
      clearTimeout(this.holdTimer);
      this.holdTimer = setTimeout(() => {
        if (this.holdSources.size && this.running && !this.autoRun.active()) {
          this.cancelHold();
          this.startAutoRun();
        }
      }, RG.AutoRun.HOLD_SECONDS * 1000);
    }
    this.holdSources.add(source);
    this.ui.setHold(Math.min(1, this.holdTime / RG.AutoRun.HOLD_SECONDS));
  };

  // Releasing before RG.AutoRun.HOLD_SECONDS cancels: nothing happens
  Game.prototype.holdEnd = function (source) {
    this.holdSources.delete(source);
    if (!this.holdSources.size) this.cancelHold();
  };

  Game.prototype.cancelHold = function () {
    if (!this.holdSources) return;
    clearTimeout(this.holdTimer);
    this.holdSources.clear();
    this.holdTime = 0;
    this.ui.setHold(null);
  };

  // Bit runs by itself to the terminal of the next island not reached yet
  Game.prototype.startAutoRun = function () {
    if (this.autoRun.active() || this.respawning) return;
    const plan = this.autoRun.start(this.player, this.visitedIslands);
    if (!plan) return;
    this.autoUsed = true;
    this.ui.setAutoUsed(true);
    this.ui.hideHint();
    this.currentHint = null;
    this.ui.setAutoRunning(true);
    this.ui.toast("Auto-run started", "info");
  };

  // The player takes over from where Bit is
  Game.prototype.stopAutoRun = function () {
    if (!this.autoRun.active()) return;
    this.autoRun.stop(this.player);
    this.ui.setAutoRunning(false);
  };

  // Ends an auto-run without moving Bit (used when Bit is placed somewhere else)
  Game.prototype.endAutoRun = function () {
    if (!this.autoRun.active()) return;
    this.autoRun.legs = null;
    this.autoRun.release(this.player);
    this.ui.setAutoRunning(false);
  };

  Game.prototype.finishAutoRun = function () {
    this.ui.setAutoRunning(false);
    this.ui.toast("Auto-run finished", "info");
    // Save a checkpoint where Bit stopped, facing the terminal
    const plan = this.autoRun.current;
    const t = plan && plan.terminal;
    const p = this.player.pos;
    const yaw = t ? Math.atan2(-(t.pos[0] - p.x), -(t.pos[2] - p.z)) : this.follow.yaw;
    this.checkpoint = { id: "auto-" + (plan && plan.island ? plan.island.id : "run"), pos: [p.x, p.y, p.z], yaw };
    this.world.refreshCheckpoints(this.checkpoint.id);
  };

  // During an auto-run, the camera turns slowly to look where Bit is going
  Game.prototype.steerCamera = function (dt) {
    const dir = this.autoRun.direction;
    if (this.reduceMotion || dir === null || dir === undefined) return;
    const target = dir + Math.PI; // camera yaw that looks along the running direction
    const diff = Math.atan2(Math.sin(target - this.follow.yaw), Math.cos(target - this.follow.yaw));
    this.follow.yaw += diff * (1 - Math.exp(-2.5 * dt));
  };

  // ---- Pause menu ----
  // While a terminal panel is open the game is already halted, so a pause (from
  // switching tabs, leaving full screen or opening a link) leaves the panel as it is
  Game.prototype.pause = function () {
    if (!this.isOpen || this.paused || this.ui.panelOpen()) return;
    this.paused = true;
    this.stopLoop();
    this.releaseLock();
    this.ui.hideHint();
    this.updateLockPrompt();
    this.render();
    this.ui.openMenu();
  };

  Game.prototype.resume = function () {
    if (!this.isOpen) return;
    this.ui.closeMenu();
    this.paused = false;
    this.root.focus({ preventScroll: true });
    this.requestFullscreen(); // a click on Resume is a user gesture, so this is allowed
    this.requestLock();
    this.updateLockPrompt();
    this.startLoop();
  };

  Game.prototype.bindUi = function () {
    const b = this.ui.menuButtons;
    b.resume.addEventListener("click", () => this.resume());
    b.restart.addEventListener("click", () => {
      this.endAutoRun();
      const point = this.checkpoint || this.level.spawn;
      this.player.reset(point.pos, point.yaw);
      this.follow.snap(this.player.pos, point.yaw);
      this.resume();
    });
    b.skip.addEventListener("click", () => {
      this.resume();
      this.startAutoRun(); // the same auto-run as "Hold to skip", without the hold
    });
    b.classic.addEventListener("click", () => {
      this.quit();
      if (this.options.onClassic) this.options.onClassic();
    });
    b.quit.addEventListener("click", () => {
      this.quit();
      if (this.options.returnFocus) this.options.returnFocus.focus();
    });
    this.ui.panelClose.addEventListener("click", () => this.closeTerminal());
    const e = this.ui.resultButtons;
    e.again.addEventListener("click", () => this.playAgain());
    e.classic.addEventListener("click", () => b.classic.click());
    e.quit.addEventListener("click", () => b.quit.click());
    this.ui.pauseBtn.addEventListener("click", () => this.pause());

    // Hold to skip with a mouse, pen or finger
    const skip = this.ui.skipBtn;
    skip.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      try { skip.setPointerCapture(e.pointerId); } catch (err) { /* not needed */ }
      this.holdStart("pointer");
    });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((type) =>
      skip.addEventListener(type, () => this.holdEnd("pointer")));
    this.ui.stopBtn.addEventListener("click", () => this.stopAutoRun());
  };

  // ---- Input and page events ----
  Game.prototype.bindHandlers = function () {
    this.onKeyDown = (e) => {
      if (this.ui.panelOpen()) {
        if (e.key === "Escape") {
          e.preventDefault();
          this.closeTerminal();
        }
        return;
      }
      if (this.ui.menuOpen()) return; // the menu buttons handle the keyboard
      if (e.key === "Escape") {
        e.preventDefault();
        this.pause();
        return;
      }
      if (e.altKey || e.metaKey) return;
      // Hold to skip: hold N anywhere, or Space/Enter on the focused button
      const onSkip = e.target === this.ui.skipBtn && (e.code === "Space" || e.code === "Enter" || e.code === "NumpadEnter");
      if (e.code === "KeyN" || onSkip) {
        e.preventDefault();
        if (!e.repeat) this.holdStart(e.code === "KeyN" ? "key" : "button-key");
        return;
      }
      if (e.target === this.ui.stopBtn && (e.code === "Space" || e.code === "Enter")) return; // let the button work
      if (MOVE_KEYS.includes(e.code) && !e.repeat) this.edges.takeover = true;
      if (!GAME_KEYS.includes(e.code)) return;
      e.preventDefault();
      if (!e.repeat) {
        if (e.code === "Space") this.edges.jump = true;
        if (e.code === "KeyC") this.edges.slide = true;
        if (e.code === "KeyE") this.edges.use = true;
        if (e.code === "KeyR") this.edges.respawn = true;
      }
      this.keys.add(e.code);
    };
    this.onKeyUp = (e) => {
      this.keys.delete(e.code);
      if (e.code === "KeyN") this.holdEnd("key");
      if (e.code === "Space" || e.code === "Enter" || e.code === "NumpadEnter") this.holdEnd("button-key");
    };
    this.onBlur = () => {
      this.keys.clear();
      this.cancelHold();
    };

    this.onMouseMove = (e) => {
      if (document.pointerLockElement !== this.canvas || !this.running) return;
      this.lookX += e.movementX || 0;
      this.lookY += e.movementY || 0;
    };
    this.onCanvasClick = () => {
      if (this.paused || this.ui.panelOpen()) return;
      this.requestFullscreen();
      this.requestLock();
    };
    this.onLockChange = () => {
      const locked = document.pointerLockElement === this.canvas;
      if (!locked && this.releasingLock) {
        this.releasingLock = false;
      } else if (!locked && this.running) {
        this.pause(); // Esc released the mouse
      }
      this.updateLockPrompt();
    };
    this.onFullscreenChange = () => {
      if (fullscreenElement() !== this.root && this.isOpen) this.pause(); // left full screen
      this.resize();
    };
    this.onVisibility = () => {
      if (document.hidden) this.pause();
    };
    this.onResize = () => this.resize();
    this.themeObserver = new MutationObserver(() => this.applyTheme());
  };

  Game.prototype.addListeners = function () {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    window.addEventListener("resize", this.onResize);
    document.addEventListener("mousemove", this.onMouseMove);
    document.addEventListener("pointerlockchange", this.onLockChange);
    document.addEventListener("fullscreenchange", this.onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", this.onFullscreenChange);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.canvas.addEventListener("click", this.onCanvasClick);
    this.ui.lockPrompt.addEventListener("click", this.onCanvasClick);
    this.themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  };

  Game.prototype.removeListeners = function () {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    window.removeEventListener("resize", this.onResize);
    document.removeEventListener("mousemove", this.onMouseMove);
    document.removeEventListener("pointerlockchange", this.onLockChange);
    document.removeEventListener("fullscreenchange", this.onFullscreenChange);
    document.removeEventListener("webkitfullscreenchange", this.onFullscreenChange);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.canvas.removeEventListener("click", this.onCanvasClick);
    this.ui.lockPrompt.removeEventListener("click", this.onCanvasClick);
    this.themeObserver.disconnect();
  };

  Game.prototype.resize = function () {
    const w = this.root.clientWidth || window.innerWidth;
    const h = this.root.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isTouch ? 1.5 : 2));
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (!this.running && this.isOpen) this.render();
  };

  Game.prototype.applyTheme = function () {
    const theme = currentTheme();
    this.root.dataset.scene = theme;
    this.world.setTheme(theme);
    this.player.setTheme(theme);
    if (!this.running && this.isOpen) this.render();
  };

  // ---- Public API ----
  let game = null;

  RG.start = function (options) {
    if (!game) game = new Game();
    if (game.isOpen) return;
    game.open(options);
  };

  RG.isOpen = function () {
    return !!(game && game.isOpen);
  };
})();

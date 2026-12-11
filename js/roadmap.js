// RoadMap game layer (roadmap.html only, loaded with defer).
// The stage text lives only in the HTML: every <section data-stage="N"> is one stage.
// Without JavaScript the stages are a plain readable list. This script reads them
// and builds the game around them: a start screen, a circuit track with the robot
// "Bit", a HUD with progress and Previous/Next, keyboard/click/swipe controls,
// achievement pop-ups and a "Show everything as a list" switch.
// A button with class "rm-replay" inside a stage returns the game to Stage 1.
// The start screen also offers "Play the game" (and the Classic view has the same
// button next to "Show everything as a list"): the 3D game (js/game/) and
// Three.js (js/vendor/three.min.js) are loaded only when one is pressed, once.
//
// To add or unlock a stage, only the HTML changes: add a <section data-stage>
// (with data-title and data-achievement) or remove its data-locked="true".
// State is kept in memory only (no localStorage).

(function () {
  const root = document.getElementById("roadmap");
  if (!root) return;

  const stageEls = Array.from(root.querySelectorAll("[data-stage]"));
  if (stageEls.length === 0) return;

  const reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const RUN_TIME = 700;          // ms for Bit to run between markers (matches the CSS)
  const TOAST_TIME = 3500;       // ms an achievement pop-up stays visible
  const TOAST_MIN = 1500;        // ms it stays at least, when another pop-up is waiting
  const TOAST_FADE = 400;        // ms of fade-out before the next one
  const SWIPE_MIN = 50;          // px of horizontal movement that counts as a swipe

  // ---- 1. Read the stages from the HTML ----
  const stages = stageEls.map((el, index) => {
    const heading = el.querySelector("h2");
    const title = el.dataset.title || (heading ? heading.textContent.trim() : "Stage " + (index + 1));
    return {
      el,
      heading,
      number: index + 1,
      title,
      achievement: el.dataset.achievement || title + " reached",
      locked: el.dataset.locked === "true",
    };
  });
  const total = stages.length;

  // ---- 2. Game state (memory only) ----
  let current = -1;              // index of the open stage, -1 before Press Start
  let started = false;
  let listMode = false;
  const visited = new Set();
  let runTimer = null;
  let allCleared = false;        // "All stages cleared" is shown only once
  const toastQueue = [];         // pop-ups wait their turn, so none is cut short
  let toastBusy = false;
  let toastShownAt = 0;
  let toastLeaveTimer = null;
  const openCount = stages.filter((s) => !s.locked).length;

  // ---- 3. Build the game UI ----
  const BIT_SVG = `
    <svg class="rm-bit-svg" viewBox="0 0 40 50" width="40" height="50" aria-hidden="true" focusable="false">
      <line class="rm-bit-stroke" x1="20" y1="3" x2="20" y2="9"/>
      <circle class="rm-bit-accent" cx="20" cy="3" r="2.4"/>
      <rect class="rm-bit-body" x="8" y="9" width="24" height="17" rx="6"/>
      <rect class="rm-bit-screen" x="12" y="13" width="16" height="9" rx="3"/>
      <circle class="rm-bit-eye" cx="17" cy="17.5" r="1.7"/>
      <circle class="rm-bit-eye" cx="23" cy="17.5" r="1.7"/>
      <rect class="rm-bit-body" x="11" y="28" width="18" height="12" rx="4"/>
      <circle class="rm-bit-accent" cx="20" cy="34" r="2"/>
      <rect class="rm-bit-limb rm-bit-arm-l" x="5" y="29" width="4" height="9" rx="2"/>
      <rect class="rm-bit-limb rm-bit-arm-r" x="31" y="29" width="4" height="9" rx="2"/>
      <rect class="rm-bit-limb rm-bit-leg-l" x="13" y="40" width="5" height="9" rx="2.5"/>
      <rect class="rm-bit-limb rm-bit-leg-r" x="22" y="40" width="5" height="9" rx="2.5"/>
    </svg>`;

  const LOCK_SVG = `
    <svg class="rm-lock" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
         stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <rect x="5" y="11" width="14" height="10" rx="2"/>
      <path d="M8 11V7a4 4 0 0 1 8 0v4"/>
    </svg>`;

  // Circuit trace through all marker centers, with a small "jog" between each pair
  // (viewBox units: 600 wide, 120 high; markers sit on y = 84)
  function tracePath() {
    const W = 600, Y = 84, JOG_Y = 72;
    const x = (i) => ((i + 0.5) * W) / total;
    let d = `M ${x(0)} ${Y}`;
    for (let i = 0; i < total - 1; i++) {
      const a = x(i), b = x(i + 1), step = (b - a) * 0.22;
      d += ` L ${a + step} ${Y} L ${a + step + 10} ${JOG_Y} L ${b - step - 10} ${JOG_Y} L ${b - step} ${Y} L ${b} ${Y}`;
    }
    return d;
  }

  const markerLeft = (index) => ((index + 0.5) * 100) / total + "%";

  const game = document.createElement("div");
  game.className = "rm-game";
  game.innerHTML = `
    <div class="rm-toolbar">
      <button type="button" class="btn btn-primary btn-small rm-toolbar-play">Play the game</button>
      <button type="button" class="btn btn-outline btn-small rm-view-toggle" aria-pressed="false">Show everything as a list</button>
    </div>
    <p class="rm-game-status rm-toolbar-status" role="status" aria-live="polite"></p>

    <div class="rm-start">
      <div class="rm-start-bit">${BIT_SVG}</div>
      <p class="rm-start-text">Bit is ready to run through ${total} stages.</p>
      <div class="rm-start-actions">
        <button type="button" class="btn btn-primary rm-play-game">Play the game</button>
        <button type="button" class="btn btn-outline rm-start-btn">Classic view</button>
      </div>
      <p class="rm-game-status" role="status" aria-live="polite"></p>
      <p class="rm-hint">Keys: ← → to move, 1–${total} to jump. On touch screens, swipe on the track.</p>
    </div>

    <div class="rm-play">
      <div class="rm-hud">
        <div class="rm-progress">
          <div class="rm-progress-text">
            <span class="rm-progress-label"></span>
            <span class="rm-progress-pct"></span>
          </div>
          <div class="rm-progress-bar" role="progressbar" aria-label="RoadMap progress"
               aria-valuemin="1" aria-valuemax="${total}" aria-valuenow="1">
            <span class="rm-progress-fill"></span>
          </div>
        </div>
        <div class="rm-hud-buttons">
          <button type="button" class="btn btn-outline btn-small rm-prev">Previous</button>
          <button type="button" class="btn btn-primary btn-small rm-next">Next</button>
        </div>
      </div>

      <!-- Reserved space for achievement pop-ups, so they never cover anything -->
      <div class="rm-toast-slot" role="status" aria-live="polite"></div>

      <div class="rm-track-wrap">
        <div class="rm-track">
          <svg class="rm-trace rm-trace-base" viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path d="${tracePath()}" vector-effect="non-scaling-stroke"/>
          </svg>
          <svg class="rm-trace rm-trace-lit" viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <defs>
              <!-- Lit trace fades from the main accent to the second accent (colors from CSS) -->
              <linearGradient id="rm-lit-gradient" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="600" y2="0">
                <stop offset="0" class="rm-stop-1"/>
                <stop offset="1" class="rm-stop-2"/>
              </linearGradient>
            </defs>
            <path d="${tracePath()}" vector-effect="non-scaling-stroke" stroke="url(#rm-lit-gradient)"/>
          </svg>
          <div class="rm-bit" aria-hidden="true">${BIT_SVG}</div>
          ${stages.map((s, i) => `
          <button type="button" class="rm-marker${s.locked ? " is-locked" : ""}" data-index="${i}"
                  style="left: ${markerLeft(i)}"
                  aria-label="Stage ${s.number}: ${s.title}${s.locked ? ", locked, coming soon" : ""}"
                  ${s.locked ? 'aria-disabled="true"' : ""}>
            <span class="rm-marker-dot">${s.locked ? LOCK_SVG : s.number}</span>
            <span class="rm-marker-label">${s.locked ? "Coming soon" : s.title}</span>
          </button>`).join("")}
        </div>
      </div>
    </div>

    <p class="rm-sr-only" aria-live="polite"></p>
  `;
  root.insertBefore(game, root.firstChild);
  root.classList.add("rm-js"); // switches the stages from list view to game view

  const q = (selector) => game.querySelector(selector);
  const toggleBtn = q(".rm-view-toggle");
  const startBtn = q(".rm-start-btn");
  const playBtn = q(".rm-play-game");
  const gameStatus = q(".rm-start .rm-game-status");
  const toolbarPlayBtn = q(".rm-toolbar-play");
  const toolbarStatus = q(".rm-toolbar-status");
  const prevBtn = q(".rm-prev");
  const nextBtn = q(".rm-next");
  const bar = q(".rm-progress-bar");
  const fill = q(".rm-progress-fill");
  const label = q(".rm-progress-label");
  const pct = q(".rm-progress-pct");
  const toastSlot = q(".rm-toast-slot");
  const live = q(".rm-sr-only");
  const trackWrap = q(".rm-track-wrap");
  const litTrace = q(".rm-trace-lit");
  const bit = q(".rm-bit");
  const markers = Array.from(game.querySelectorAll(".rm-marker"));

  // Stage headings can receive focus after a stage change
  stages.forEach((s) => {
    if (s.heading) s.heading.setAttribute("tabindex", "-1");
  });

  // ---- 4. Showing stages ----
  function showOnlyCurrent() {
    stages.forEach((s, i) => {
      s.el.hidden = listMode ? false : !(started && i === current);
    });
  }

  function announce(text) {
    live.textContent = "";
    // A short delay makes screen readers announce repeated text too
    setTimeout(() => { live.textContent = text; }, 50);
  }

  function nextOpen(from, direction) {
    for (let i = from + direction; i >= 0 && i < total; i += direction) {
      if (!stages[i].locked) return i;
    }
    return -1;
  }

  function updateHud() {
    const s = stages[current];
    const text = `Stage ${s.number} / ${total}: ${s.title}`;
    const percent = Math.round((s.number / total) * 100);
    label.textContent = text;
    pct.textContent = percent + "%";
    fill.style.width = percent + "%";
    bar.setAttribute("aria-valuenow", String(s.number));
    bar.setAttribute("aria-valuetext", `${text} (${percent}%)`);
    prevBtn.disabled = nextOpen(current, -1) === -1;
    nextBtn.disabled = nextOpen(current, 1) === -1;
  }

  function updateTrack(previous) {
    markers.forEach((marker, i) => {
      marker.classList.toggle("is-current", i === current);
      marker.classList.toggle("is-reached", visited.has(i));
      if (i === current) marker.setAttribute("aria-current", "step");
      else marker.removeAttribute("aria-current");
    });

    // Light up the trace up to the current marker
    const right = 100 - ((current + 0.5) * 100) / total;
    litTrace.style.clipPath = `inset(0 ${right}% 0 0)`;

    // Bit runs to the new marker (or jumps there with reduced motion)
    bit.classList.toggle("is-facing-left", previous > current);
    bit.style.left = markerLeft(current);
    if (!reduceMotion && previous !== -1 && previous !== current) {
      bit.classList.add("is-running");
      clearTimeout(runTimer);
      runTimer = setTimeout(() => bit.classList.remove("is-running"), RUN_TIME);
    }
  }

  function playEnterTransition(el) {
    if (reduceMotion) return;
    el.classList.add("rm-enter");
    void el.offsetWidth; // apply the start state before animating
    el.classList.remove("rm-enter");
  }

  function focusStage(s) {
    if (!s.heading) return;
    s.heading.focus({ preventScroll: true });
    // Bring the heading into view if it is off screen
    const top = s.heading.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight - 80) {
      s.heading.scrollIntoView({ block: "start", behavior: reduceMotion ? "auto" : "smooth" });
    }
  }

  function showToast(text) {
    toastQueue.push(text);
    if (!toastBusy) showNextToast();
    else scheduleToastLeave(); // the current pop-up may now leave sooner
  }

  function showNextToast() {
    const text = toastQueue.shift();
    if (text === undefined) {
      toastBusy = false;
      return;
    }
    toastBusy = true;
    const toast = document.createElement("p");
    toast.className = "rm-toast";
    toast.textContent = "Achievement unlocked: " + text;
    toastSlot.replaceChildren(toast);
    toastShownAt = Date.now();
    scheduleToastLeave();
  }

  // A pop-up stays TOAST_TIME, or only TOAST_MIN when another one is waiting
  function scheduleToastLeave() {
    const toast = toastSlot.querySelector(".rm-toast:not(.is-leaving)");
    if (!toast) return;
    clearTimeout(toastLeaveTimer);
    const stay = (toastQueue.length ? TOAST_MIN : TOAST_TIME) - TOAST_FADE;
    const wait = Math.max(0, stay - (Date.now() - toastShownAt));
    toastLeaveTimer = setTimeout(() => {
      toast.classList.add("is-leaving");
      setTimeout(() => {
        toast.remove();
        showNextToast();
      }, TOAST_FADE);
    }, wait);
  }

  // Go to a stage by index; locked stages only give a message
  function goTo(index, { focus = true } = {}) {
    const s = stages[index];
    if (!s) return;
    if (s.locked) {
      announce(`Stage ${s.number}: ${s.title} is locked. Coming soon.`);
      return;
    }
    if (index === current) return;

    const previous = current;
    current = index;
    const firstVisit = !visited.has(index);
    visited.add(index);

    showOnlyCurrent();
    playEnterTransition(s.el);
    updateHud();
    updateTrack(previous);
    announce(`Stage ${s.number} / ${total}: ${s.title}`);
    if (firstVisit) showToast(s.achievement);
    if (!allCleared && visited.size === openCount) {
      allCleared = true;
      showToast("All stages cleared");
    }
    if (focus) focusStage(s);
  }

  // ---- 5. Start screen and list view ----
  function start() {
    started = true;
    root.classList.add("rm-started");
    const first = nextOpen(-1, 1);
    if (first !== -1) goTo(first);
  }

  function setListMode(on) {
    listMode = on;
    root.classList.toggle("rm-list", on);
    toggleBtn.setAttribute("aria-pressed", String(on));
    toggleBtn.textContent = on ? "Back to the game" : "Show everything as a list";
    showOnlyCurrent();
    announce(on ? "Showing all stages as a list." : "Back to the game.");
  }

  // ---- 6. The 3D game: loaded on demand ----
  const GAME_SCRIPTS = [
    "js/vendor/three.min.js",
    "js/game/level-data.js",
    "js/game/world.js",
    "js/game/player.js",
    "js/game/camera.js",
    "js/game/ui.js",
    "js/game/autorun.js",
    "js/game/game.js",
  ];
  const scriptLoads = {}; // src -> Promise, so each file loads only once

  function loadScript(src) {
    if (!scriptLoads[src]) {
      scriptLoads[src] = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = src;
        script.onload = resolve;
        script.onerror = () => {
          delete scriptLoads[src]; // allow another try
          script.remove();
          reject(new Error("Could not load " + src));
        };
        document.head.append(script);
      });
    }
    return scriptLoads[src];
  }

  // One after another, in order
  function loadGame() {
    return GAME_SCRIPTS.reduce((chain, src) => chain.then(() => loadScript(src)), Promise.resolve());
  }

  function hasWebGL() {
    try {
      const canvas = document.createElement("canvas");
      return !!(window.WebGLRenderingContext && (canvas.getContext("webgl2") || canvas.getContext("webgl")));
    } catch (e) {
      return false;
    }
  }

  // A copy of a stage's section for a game terminal (ids removed, so they stay unique)
  function stageCopy(number) {
    const s = stages[number - 1];
    if (!s || s.locked) return null;
    const node = s.el.cloneNode(true);
    node.hidden = false;
    node.classList.remove("rm-enter");
    node.removeAttribute("aria-labelledby");
    node.removeAttribute("id");
    node.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    node.querySelectorAll("[tabindex]").forEach((n) => n.removeAttribute("tabindex"));
    node.querySelectorAll(".rm-replay-item").forEach((n) => n.remove()); // only works in the Classic view
    return { node, achievement: s.el.dataset.achievement || "" };
  }

  // Show a message under the button that was pressed and offer the Classic view
  // (on the start screen, focus moves to its "Classic view" button)
  function gameProblem(text, from) {
    playBtn.disabled = toolbarPlayBtn.disabled = false;
    const fromToolbar = from === toolbarPlayBtn;
    (fromToolbar ? toolbarStatus : gameStatus).textContent = text;
    (fromToolbar ? toolbarPlayBtn : startBtn).focus();
  }

  // While the game is open, the page behind it is inert (no focus, hidden from
  // screen readers); it comes back when the game is closed in any way
  function gameClosed() {
    root.inert = false;
  }

  let gameLoading = false;
  // "from" is the button that was pressed: focus returns to it after Quit
  function playGame(from) {
    if (gameLoading || (window.RoadmapGame && window.RoadmapGame.isOpen && window.RoadmapGame.isOpen())) return;
    const status = from === toolbarPlayBtn ? toolbarStatus : gameStatus;
    gameStatus.textContent = toolbarStatus.textContent = "";
    if (!hasWebGL()) {
      gameProblem("The 3D game needs WebGL, which this browser does not support. You can use the Classic view instead.", from);
      return;
    }
    gameLoading = true;
    playBtn.disabled = toolbarPlayBtn.disabled = true;
    status.textContent = "Loading the game...";
    loadGame()
      .then(() => {
        status.textContent = "";
        playBtn.disabled = toolbarPlayBtn.disabled = false;
        window.RoadmapGame.start({
          getStage: stageCopy,
          onClassic: () => {
            gameClosed();
            // Open the Classic view, or return to the stage it was showing
            if (!started) start();
            else if (listMode) toggleBtn.focus();
            else if (stages[current]) focusStage(stages[current]);
          },
          returnFocus: {
            focus: () => {
              gameClosed();
              from.focus();
            },
          },
        });
        if (window.RoadmapGame.isOpen()) root.inert = true;
      })
      .catch(() => {
        gameClosed();
        gameProblem("The game could not be loaded. You can use the Classic view instead.", from);
      })
      .finally(() => {
        gameLoading = false;
      });
  }

  // ---- 7. Controls ----
  startBtn.addEventListener("click", start);
  playBtn.addEventListener("click", () => playGame(playBtn));
  toolbarPlayBtn.addEventListener("click", () => playGame(toolbarPlayBtn));
  toggleBtn.addEventListener("click", () => setListMode(!listMode));
  prevBtn.addEventListener("click", () => goTo(nextOpen(current, -1)));
  nextBtn.addEventListener("click", () => goTo(nextOpen(current, 1)));
  markers.forEach((marker, i) => marker.addEventListener("click", () => goTo(i)));

  // "Replay from the start": hidden without JavaScript, returns the game to the first open stage
  root.querySelectorAll(".rm-replay").forEach((button) => {
    const item = button.closest("[hidden]");
    if (item) item.hidden = false;
    button.hidden = false;
    button.addEventListener("click", () => {
      if (listMode) setListMode(false);
      if (!started) {
        start();
        return;
      }
      const first = nextOpen(-1, 1);
      if (first === current) focusStage(stages[first]);
      else goTo(first);
    });
  });

  // Keyboard: ← → for previous/next, 1–9 to jump. Ignored while typing or with modifier keys.
  document.addEventListener("keydown", (event) => {
    if (!started || listMode || event.defaultPrevented) return;
    if (window.RoadmapGame && window.RoadmapGame.isOpen && window.RoadmapGame.isOpen()) return; // the 3D game has the keys
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;

    let index = -1;
    if (event.key === "ArrowRight") index = nextOpen(current, 1);
    else if (event.key === "ArrowLeft") index = nextOpen(current, -1);
    else if (/^[1-9]$/.test(event.key) && Number(event.key) <= total) index = Number(event.key) - 1;
    else return;

    event.preventDefault();
    if (index !== -1) goTo(index);
  });

  // Touch: swipe left/right on the track. Passive listeners keep vertical scrolling normal.
  let touchX = null;
  let touchY = null;
  trackWrap.addEventListener("touchstart", (event) => {
    touchX = event.changedTouches[0].clientX;
    touchY = event.changedTouches[0].clientY;
  }, { passive: true });

  trackWrap.addEventListener("touchend", (event) => {
    if (touchX === null) return;
    const dx = event.changedTouches[0].clientX - touchX;
    const dy = event.changedTouches[0].clientY - touchY;
    touchX = touchY = null;
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * 1.5) return; // mostly vertical: a scroll
    const index = nextOpen(current, dx < 0 ? 1 : -1);
    if (index !== -1) goTo(index);
  }, { passive: true });

  // Initial state: start screen, Bit waiting at the first marker
  bit.style.left = markerLeft(0);
  litTrace.style.clipPath = "inset(0 100% 0 0)";
  showOnlyCurrent();
})();

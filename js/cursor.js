// Subtle pointer effect for the whole site (loaded with defer on every page).
// - Mouse and pen: a short fading trail, a slow ripple ring when the pointer
//   pauses, and a ripple ring on every click.
// - Touch: no trail, only one short ripple ring per tap.
// Everything is drawn on one fixed, full-screen <canvas> that ignores the pointer
// (pointer-events: none), so it never blocks clicks, selection, scrolling or the
// lightbox. The effect is not started at all for visitors who prefer reduced motion,
// and if this script fails the site works exactly as before.

(function () {
  const motionQuery = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!window.requestAnimationFrame || (motionQuery && motionQuery.matches)) return;

  // ---- Settings ----
  const MAX_PARTICLES = 80;      // hard cap on everything drawn at once
  const TRAIL_LIFE = 500;        // ms for a trail dot to shrink and fade
  const TRAIL_SPACING = 6;       // px the pointer must move before a new dot is added
  const PAUSE_DELAY = 450;       // ms without movement before the pause ripple
  const PAUSE_LIFE = 1400;       // ms for the slow pause ripple
  const CLICK_LIFE = 650;        // ms for a click or tap ripple

  // Colors per theme: [main accent, second accent] as "r, g, b"
  const PALETTES = {
    light: { colors: ["79, 70, 229", "240, 113, 79"], glow: false },   // indigo, coral
    dark: { colors: ["34, 211, 238", "74, 222, 128"], glow: true },    // cyan, green
  };

  let canvas = null;
  let ctx = null;
  let dpr = 1;
  let particles = [];
  let running = false;
  let lastTime = 0;
  let lastDot = null;            // last trail position, for spacing
  let pauseTimer = null;
  let colorIndex = 0;            // alternates between the two accent colors
  let disabled = false;          // set when the visitor turns on reduced motion
  let palette = currentPalette();

  // ---- Theme: read data-theme on <html> and follow changes immediately ----
  function currentPalette() {
    return document.documentElement.getAttribute("data-theme") === "dark" ? PALETTES.dark : PALETTES.light;
  }

  new MutationObserver(() => {
    palette = currentPalette();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // ---- Canvas: created on first use, sized for the device pixel ratio ----
  function ensureCanvas() {
    if (canvas) return;
    canvas = document.createElement("canvas");
    canvas.className = "cursor-canvas";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d");
    resize();
    window.addEventListener("resize", resize);
    watchPixelRatio();
  }

  function resize() {
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // draw in CSS pixels
  }

  // Re-size when the pixel ratio changes (browser zoom, moving to another screen)
  function watchPixelRatio() {
    if (!window.matchMedia) return;
    const query = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    const onChange = () => {
      resize();
      watchPixelRatio(); // listen again for the new ratio
    };
    if (query.addEventListener) query.addEventListener("change", onChange, { once: true });
    else if (query.addListener) query.addListener(onChange);
  }

  // ---- Particles ----
  function nextColor() {
    colorIndex = (colorIndex + 1) % 2;
    return colorIndex;
  }

  function add(particle) {
    if (disabled) return;
    ensureCanvas();
    if (particles.length >= MAX_PARTICLES) particles.shift(); // drop the oldest
    particles.push(particle);
    start();
  }

  function addTrailDot(x, y) {
    add({ type: "dot", x, y, age: 0, life: TRAIL_LIFE, size: 4, color: nextColor() });
  }

  function addRing(x, y, life, maxRadius, color) {
    add({ type: "ring", x, y, age: 0, life, size: maxRadius, color });
  }

  // ---- Animation loop: runs only while something is visible ----
  function start() {
    if (running || document.hidden) return;
    running = true;
    lastTime = performance.now();
    requestAnimationFrame(frame);
  }

  function frame(now) {
    const dt = Math.min(now - lastTime, 50); // avoid big jumps after a slow frame
    lastTime = now;

    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    ctx.globalCompositeOperation = palette.glow ? "lighter" : "source-over";

    particles = particles.filter((p) => (p.age += dt) < p.life);
    particles.forEach(draw);

    if (particles.length > 0 && !document.hidden) {
      requestAnimationFrame(frame);
    } else {
      running = false; // nothing left to draw: stop until the next pointer event
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }

  function draw(p) {
    const t = p.age / p.life;            // 0 → 1 over the particle's life
    const rgb = palette.colors[p.color];

    ctx.shadowBlur = palette.glow ? 8 : 0;
    ctx.shadowColor = `rgba(${rgb}, 0.8)`;

    if (p.type === "dot") {
      // Trail dot: shrinks and fades
      const fade = 1 - t;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * fade + 0.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${rgb}, ${0.45 * fade})`;
      ctx.fill();
    } else {
      // Ripple ring: grows with an ease-out curve and fades
      const ease = 1 - Math.pow(1 - t, 3);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2 + p.size * ease, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${rgb}, ${0.55 * (1 - t)})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // ---- Pointer input ----
  // Mouse and pen: trail + pause ripple. Touch: nothing on move.
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    const x = event.clientX;
    const y = event.clientY;

    if (!lastDot || Math.hypot(x - lastDot.x, y - lastDot.y) >= TRAIL_SPACING) {
      addTrailDot(x, y);
      lastDot = { x, y };
    }

    // When the pointer stops for a moment, send out one slow ripple
    clearTimeout(pauseTimer);
    pauseTimer = setTimeout(() => addRing(x, y, PAUSE_LIFE, 26, 1), PAUSE_DELAY);
  }, { passive: true });

  // Every click or tap: one ripple at the pointer position
  window.addEventListener("pointerdown", (event) => {
    const radius = event.pointerType === "touch" ? 30 : 36;
    addRing(event.clientX, event.clientY, CLICK_LIFE, radius, 0);
  }, { passive: true });

  // Pointer left the window: no pause ripple at the edge
  document.documentElement.addEventListener("pointerleave", () => clearTimeout(pauseTimer));

  // ---- Pause when the tab is hidden ----
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearTimeout(pauseTimer);
      particles = [];
      lastDot = null;
    }
  });

  // ---- Turn the effect off if the visitor switches on reduced motion later ----
  if (motionQuery) {
    const onMotionChange = () => {
      if (!motionQuery.matches) return;
      disabled = true;
      particles = [];
      clearTimeout(pauseTimer);
      if (canvas) canvas.remove();
      canvas = null;
    };
    if (motionQuery.addEventListener) motionQuery.addEventListener("change", onMotionChange);
    else if (motionQuery.addListener) motionQuery.addListener(onMotionChange);
  }
})();

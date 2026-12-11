// Visual effects, used on every page (loaded with defer):
// 1. Section reveal: headings and cards fade in and slide up as they scroll into view.
// 2. Theme switch button: a short rotate/scale animation after each click.
// Content is never hidden without this script, and nothing moves if the
// visitor prefers reduced motion.

(function () {
  const reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---- 1. Section reveal ----
  function setupReveal() {
    if (reduceMotion || !("IntersectionObserver" in window)) return;

    const STAGGER_MS = 80;    // delay between neighboring cards
    const MAX_STAGGER = 5;    // cap, so late cards never wait long
    const targets = document.querySelectorAll(
      "main .section-title, main .section-intro, main .cert-group-title, main .timeline-item, main .card"
    );

    // Elements already on screen stay as they are, so nothing flickers on load.
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
    const hidden = Array.from(targets).filter(
      (el) => el.getBoundingClientRect().top >= viewportHeight
    );
    if (hidden.length === 0) return;

    // Small stagger: position among revealed siblings in the same container
    hidden.forEach((el) => {
      const siblings = Array.from(el.parentElement.children).filter((child) => hidden.includes(child));
      const index = Math.min(siblings.indexOf(el), MAX_STAGGER);
      el.style.setProperty("--reveal-delay", index * STAGGER_MS + "ms");
      el.classList.add("reveal");
    });

    // Only now hide them (the CSS rule needs this class on <html>)
    document.documentElement.classList.add("reveal-ready");

    // When the animation has finished, remove the helper classes so the
    // element's normal hover transitions work again.
    function cleanUp(el) {
      el.classList.remove("reveal", "is-visible");
      el.style.removeProperty("--reveal-delay");
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          observer.unobserve(el);
          el.classList.add("is-visible");
          el.addEventListener("transitionend", () => cleanUp(el), { once: true });
          setTimeout(() => cleanUp(el), 1500); // fallback if transitionend does not fire
        });
      },
      { rootMargin: "0px 0px -40px 0px", threshold: 0.1 }
    );

    hidden.forEach((el) => observer.observe(el));
  }

  // ---- 2. Theme switch animation (the theme itself is handled by js/theme.js) ----
  function setupThemeButtonAnimation() {
    if (reduceMotion) return;

    document.querySelectorAll(".theme-toggle").forEach((button) => {
      button.addEventListener("click", () => {
        // Restart the animation even on quick repeated clicks
        button.classList.remove("is-animating");
        void button.offsetWidth; // force a reflow so the animation can run again
        button.classList.add("is-animating");
      });
      button.addEventListener("animationend", () => button.classList.remove("is-animating"));
    });
  }

  setupReveal();
  setupThemeButtonAnimation();
})();

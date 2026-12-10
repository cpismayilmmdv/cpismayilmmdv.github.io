// Lightbox for the ICPC certificate gallery (about.html).
// Every <a class="cert-card"> links to its full-size image, so the gallery still
// works without JavaScript. With JavaScript, a click opens the image in an overlay
// that supports buttons, arrow keys, Escape, overlay clicks and touch swipes.

(function () {
  const cards = Array.from(document.querySelectorAll(".cert-card"));
  if (cards.length === 0) return;

  const SWIPE_THRESHOLD = 50; // minimum horizontal swipe distance in px
  let currentIndex = 0;
  let lastFocused = null; // the card to give focus back to on close
  let touchStartX = null;

  // ---- Build the lightbox markup once ----
  const overlay = document.createElement("div");
  overlay.className = "lightbox";
  overlay.hidden = true;
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Certificate viewer");
  overlay.innerHTML = `
    <button type="button" class="lightbox-btn lightbox-close" aria-label="Close">&times;</button>
    <button type="button" class="lightbox-btn lightbox-prev" aria-label="Previous certificate">&#8249;</button>
    <figure class="lightbox-figure">
      <img class="lightbox-img" src="" alt="">
      <figcaption class="lightbox-caption"></figcaption>
    </figure>
    <button type="button" class="lightbox-btn lightbox-next" aria-label="Next certificate">&#8250;</button>
  `;
  document.body.appendChild(overlay);

  const img = overlay.querySelector(".lightbox-img");
  const caption = overlay.querySelector(".lightbox-caption");
  const closeBtn = overlay.querySelector(".lightbox-close");
  const prevBtn = overlay.querySelector(".lightbox-prev");
  const nextBtn = overlay.querySelector(".lightbox-next");
  const buttons = [closeBtn, prevBtn, nextBtn];

  // ---- Show a certificate by its position in the gallery ----
  function show(index) {
    // Wrap around at both ends
    currentIndex = (index + cards.length) % cards.length;
    const card = cards[currentIndex];
    const thumb = card.querySelector("img");
    img.src = card.getAttribute("href");
    img.alt = thumb ? thumb.alt : "";
    caption.textContent = card.querySelector(".cert-award").textContent;
  }

  function open(index) {
    lastFocused = cards[index];
    show(index);
    overlay.hidden = false;
    document.body.classList.add("lightbox-open"); // stops the page from scrolling
    closeBtn.focus();
  }

  function close() {
    overlay.hidden = true;
    document.body.classList.remove("lightbox-open");
    if (lastFocused) lastFocused.focus();
  }

  // ---- Open on card click ----
  cards.forEach((card, index) => {
    card.addEventListener("click", (event) => {
      event.preventDefault();
      open(index);
    });
  });

  // ---- Buttons ----
  closeBtn.addEventListener("click", close);
  prevBtn.addEventListener("click", () => show(currentIndex - 1));
  nextBtn.addEventListener("click", () => show(currentIndex + 1));

  // ---- Close on a click on the dark overlay (not on the image or buttons) ----
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay || event.target.classList.contains("lightbox-figure")) {
      close();
    }
  });

  // ---- Keyboard: Escape, arrows, and keep Tab inside the dialog ----
  document.addEventListener("keydown", (event) => {
    if (overlay.hidden) return;

    if (event.key === "Escape") {
      close();
    } else if (event.key === "ArrowLeft") {
      show(currentIndex - 1);
    } else if (event.key === "ArrowRight") {
      show(currentIndex + 1);
    } else if (event.key === "Tab") {
      const i = buttons.indexOf(document.activeElement);
      const next = event.shiftKey ? i - 1 : i + 1;
      buttons[(next + buttons.length) % buttons.length].focus();
      event.preventDefault();
    }
  });

  // ---- Touch: swipe left/right to move between certificates ----
  overlay.addEventListener("touchstart", (event) => {
    touchStartX = event.changedTouches[0].clientX;
  }, { passive: true });

  overlay.addEventListener("touchend", (event) => {
    if (touchStartX === null) return;
    const deltaX = event.changedTouches[0].clientX - touchStartX;
    touchStartX = null;
    if (deltaX > SWIPE_THRESHOLD) show(currentIndex - 1);
    else if (deltaX < -SWIPE_THRESHOLD) show(currentIndex + 1);
  });
})();

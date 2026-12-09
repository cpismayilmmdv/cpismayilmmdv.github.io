/* main.js - shared behaviour for all pages */

(function () {
  "use strict";

  /** Mobile menu: toggle the nav list open/closed. */
  function initNavToggle() {
    var toggle = document.querySelector(".nav-toggle");
    var list = document.querySelector(".nav-list");
    if (!toggle || !list) return;

    toggle.addEventListener("click", function () {
      var isOpen = list.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(isOpen));
    });

    // Close the menu after choosing a link
    list.addEventListener("click", function (event) {
      if (event.target.tagName === "A") {
        list.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /** Mark the nav link that matches the current page. */
  function highlightActiveLink() {
    var current = window.location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll(".nav-list a").forEach(function (link) {
      if (link.getAttribute("href") === current) {
        link.setAttribute("aria-current", "page");
      }
    });
  }

  /** Fill in the current year in the footer. */
  function setFooterYear() {
    var el = document.getElementById("year");
    if (el) el.textContent = new Date().getFullYear();
  }

  document.addEventListener("DOMContentLoaded", function () {
    initNavToggle();
    highlightActiveLink();
    setFooterYear();
  });
})();

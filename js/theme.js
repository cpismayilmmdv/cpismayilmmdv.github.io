// Light/dark theme switch, used on every page.
// Loaded in <head> without defer, so the theme is set on <html data-theme="...">
// before the page is drawn (no flash of the wrong theme).
// The visitor's choice is saved in localStorage; without a saved choice,
// the system setting (prefers-color-scheme) is used.

(function () {
  const STORAGE_KEY = "theme";
  const root = document.documentElement;
  const darkQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  // ---- localStorage access (can fail, e.g. in private mode or with storage blocked) ----
  function getSavedTheme() {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      return value === "dark" || value === "light" ? value : null;
    } catch (error) {
      return null;
    }
  }

  function saveTheme(theme) {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (error) {
      // Storage not available: the theme still changes for this page view.
    }
  }

  function getSystemTheme() {
    return darkQuery && darkQuery.matches ? "dark" : "light";
  }

  // ---- Update the button label to describe what a click will do ----
  function updateButtons(theme) {
    const label = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
    document.querySelectorAll(".theme-toggle").forEach((button) => {
      button.setAttribute("aria-label", label);
      button.setAttribute("title", label);
    });
  }

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    updateButtons(theme);
  }

  // ---- 1. Apply the theme right away (runs before the body is drawn) ----
  applyTheme(getSavedTheme() || getSystemTheme());

  // ---- 2. Follow system changes while the visitor has not chosen a theme ----
  if (darkQuery) {
    const onSystemChange = () => {
      if (!getSavedTheme()) applyTheme(getSystemTheme());
    };
    if (darkQuery.addEventListener) darkQuery.addEventListener("change", onSystemChange);
    else if (darkQuery.addListener) darkQuery.addListener(onSystemChange); // older Safari
  }

  // ---- 3. Attach the click handler once the button exists ----
  document.addEventListener("DOMContentLoaded", () => {
    updateButtons(root.getAttribute("data-theme"));

    document.querySelectorAll(".theme-toggle").forEach((button) => {
      button.addEventListener("click", () => {
        const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
        applyTheme(next);
        saveTheme(next);
      });
    });
  });
})();

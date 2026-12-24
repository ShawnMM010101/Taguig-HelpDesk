function initCityHallTheme() {
  const STORAGE_KEY = "cityHallTheme";
  const THEME_PARAM = "theme";
  const root = document.documentElement;

  function isDarkTheme() {
    return root.dataset.theme === "dark";
  }

  function getInitialTheme() {
    const urlTheme = new URLSearchParams(window.location.search).get(THEME_PARAM);
    if (urlTheme === "dark" || urlTheme === "light") {
      return urlTheme;
    }

    try {
      const savedTheme = localStorage.getItem(STORAGE_KEY);
      return savedTheme === "dark" ? "dark" : "light";
    } catch {
      // Fall back to light mode if localStorage is blocked or unavailable.
      return "light";
    }
  }

  function updateButton(button) {
    const dark = isDarkTheme();
    const nextTheme = dark ? "light" : "dark";

    button.setAttribute("aria-pressed", String(dark));
    button.setAttribute("aria-label", `Switch to ${nextTheme} mode`);

    const label = button.querySelector(".theme-toggle__label");
    if (label) {
      label.textContent = dark ? "Light mode" : "Dark mode";
    }

    const icon = button.querySelector(".theme-toggle__icon");
    if (icon) {
      icon.textContent = dark ? "☀" : "☾";
    }
  }

  function syncButtons() {
    const buttons = document.querySelectorAll("[data-theme-toggle]");
    buttons.forEach(updateButton);
  }

  function setTheme(theme) {
    root.dataset.theme = theme;

    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors (e.g. private browsing restrictions).
    }

    syncButtons();
  }

  function toggleTheme() {
    const nextTheme = isDarkTheme() ? "light" : "dark";
    setTheme(nextTheme);
  }

  function preserveThemeOnLink(link) {
    const rawHref = link.getAttribute("href");
    if (!rawHref || rawHref.startsWith("#")) {
      return;
    }

    const destination = new URL(link.href, window.location.href);
    if (destination.origin !== window.location.origin) {
      return;
    }

    destination.searchParams.set(THEME_PARAM, root.dataset.theme);
    link.href = destination.href;
  }

  function handleDocumentClick(event) {
    const toggleButton = event.target.closest("[data-theme-toggle]");
    if (toggleButton) {
      toggleTheme();
      return;
    }

    const link = event.target.closest("a[href]");
    if (link) {
      preserveThemeOnLink(link);
    }
  }

  // Apply the theme immediately so the page renders without flashing.
  root.dataset.theme = getInitialTheme();

  // Sync toggle buttons once the DOM is ready.
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", syncButtons);
  } else {
    syncButtons();
  }

  document.addEventListener("click", handleDocumentClick);

  window.CityHallTheme = {
    sync: syncButtons,
    set: setTheme,
  };
}

initCityHallTheme();
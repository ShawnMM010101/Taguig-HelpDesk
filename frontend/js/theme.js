(function () {
  var storageKey = "cityHallTheme";

  function readTheme() {
    var queryTheme = new URLSearchParams(window.location.search).get("theme");
    if (queryTheme === "dark" || queryTheme === "light") {
      return queryTheme;
    }

    try {
      return localStorage.getItem(storageKey) === "dark" ? "dark" : "light";
    } catch (error) {
      return "light";
    }
  }

  function syncButtons() {
    var isDark = document.documentElement.dataset.theme === "dark";

    document.querySelectorAll("[data-theme-toggle]").forEach(function (button) {
      var label = button.querySelector(".theme-toggle__label");
      var icon = button.querySelector(".theme-toggle__icon");

      button.setAttribute("aria-pressed", String(isDark));
      button.setAttribute(
        "aria-label",
        "Switch to " + (isDark ? "light" : "dark") + " mode"
      );

      if (label) {
        label.textContent = isDark ? "Light mode" : "Dark mode";
      }

      if (icon) {
        icon.textContent = isDark ? "☀" : "☾";
      }
    });
  }

  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;

    try {
      localStorage.setItem(storageKey, theme);
    } catch (error) {
      // The selected theme still applies for this page.
    }

    syncButtons();
  }

  // Runs before the page is drawn, so the saved theme is on the first frame.
  document.documentElement.dataset.theme = readTheme();

  // The buttons only exist once the page has been parsed.
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", syncButtons);
  } else {
    syncButtons();
  }

  document.addEventListener("click", function (event) {
    var button = event.target.closest("[data-theme-toggle]");

    if (button) {
      var nextTheme =
        document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      setTheme(nextTheme);
      return;
    }

    var link = event.target.closest("a[href]");
    if (!link || link.getAttribute("href").startsWith("#")) {
      return;
    }

    var destination = new URL(link.href, window.location.href);
    if (destination.origin === window.location.origin) {
      destination.searchParams.set(
        "theme",
        document.documentElement.dataset.theme
      );
      link.href = destination.href;
    }
  });

  window.CityHallTheme = {
    sync: syncButtons,
    set: setTheme
  };
})();

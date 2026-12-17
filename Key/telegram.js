"use strict";

(() => {
  const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
  const dialog = document.getElementById("order");
  let app;

  function applyTheme() {
    const scheme = app?.colorScheme ?? (systemTheme.matches ? "dark" : "light");
    document.documentElement.dataset.scheme = scheme;
    const background = getComputedStyle(document.documentElement).getPropertyValue("--page").trim();
    document.querySelector('meta[name="theme-color"]').content = background;
  }

  function connect() {
    app = window.Telegram?.WebApp;
    if (!app) return;
    applyTheme();
    app.onEvent("themeChanged", applyTheme);
    if (app.isVersionAtLeast("6.1")) {
      const back = app.BackButton;
      back.onClick(() => { if (dialog.open) dialog.close(); });
      function syncBack() {
        if (dialog.open) back.show();
        else back.hide();
      }
      document.addEventListener("key:dialogchange", syncBack);
      syncBack();
    }
    app.ready();
    app.expand();
  }

  applyTheme();
  systemTheme.addEventListener("change", applyTheme);
  if (window.Telegram?.WebApp) {
    connect();
    return;
  }
  const launch = new URLSearchParams(location.hash.slice(1));
  if (launch.has("tgWebAppVersion") || launch.has("tgWebAppPlatform") || window.TelegramWebviewProxy) {
    const sdk = document.createElement("script");
    sdk.src = "https://telegram.org/js/telegram-web-app.js?65";
    sdk.referrerPolicy = "no-referrer";
    sdk.onload = connect;
    document.head.append(sdk);
  }
})();

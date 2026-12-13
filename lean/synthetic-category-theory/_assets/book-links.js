// Link visibility and permission to read the AI-written companion are separate preferences.
(() => {
  "use strict";
  const key = "notes-reader:synthetic-category-theory:v1:lean-links";
  const consent = window.LeanConsent;
  const box = document.querySelector("[data-lean-links-setting]");
  if (!consent || !box) return;
  let pageOnly;
  function refresh() {
    let saved = false;
    try { saved = localStorage.getItem(key) === "on"; } catch { /* Page-local only. */ }
    box.checked = consent.allowed() && (pageOnly ?? saved);
    document.documentElement.dataset.leanLinks = box.checked ? "on" : "off";
  }
  box.addEventListener("change", async () => {
    const on = box.checked;
    if (on && !consent.allowed()) {
      box.checked = false;
      if (!await consent.request()) return;
    }
    try { localStorage.setItem(key, on ? "on" : "off"); } catch { pageOnly = on; }
    refresh();
  });
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) refresh();
  });
  window.addEventListener("lean-consent-change", refresh);
  window.addEventListener("pageshow", refresh);
  refresh();
})();

// Shared by the SCT book links, the authored About page's file viewer and the Lean reader.
(() => {
  "use strict";
  const key = "notes-reader:synthetic-category-theory:v1:lean-consent";
  const dialog = document.getElementById("lean-consent");
  const reading = document.getElementById("lean-reading");
  const intro = dialog.querySelector("a").href;
  const companion = document.body.classList.contains("companion-page");
  let pageOnly = false;
  let pending;

  function allowed() {
    try { return pageOnly || localStorage.getItem(key) === "on"; }
    catch { return pageOnly; }
  }

  function update() {
    document.querySelectorAll(".lean-withdraw").forEach(button => { button.hidden = !allowed(); });
    window.dispatchEvent(new Event("lean-consent-change"));
  }

  function request() {
    if (allowed()) return Promise.resolve(true);
    if (!pending) {
      pending = new Promise(resolve => {
        dialog.addEventListener("close", () => {
          pending = null;
          resolve(allowed());
        }, { once: true });
      });
      dialog.showModal();
    }
    return pending;
  }
  window.LeanConsent = { allowed, request };

  dialog.querySelector("[data-cancel]").addEventListener("click", () => dialog.close());
  dialog.querySelector("[data-continue]").addEventListener("click", () => {
    try { localStorage.setItem(key, "on"); } catch { pageOnly = true; }
    update();
    dialog.close();
  });
  // Escape uses the native dialog cancel behavior. Keep the underlying settings panel stationary.
  dialog.addEventListener("keydown", event => event.stopPropagation());
  dialog.addEventListener("click", event => event.stopPropagation());

  function leave() {
    // Drop any open code panel or file browser as well as the current reading.
    document.body.hidden = true;
    location.replace(intro);
  }
  document.addEventListener("click", event => {
    if (!event.target.closest(".lean-withdraw")) return;
    pageOnly = false;
    try { localStorage.removeItem(key); } catch { /* No persistent storage. */ }
    update();
    if (companion) leave();
  });

  // Refresh open tabs and pages restored by Back/Forward, including a storage clear.
  function sync() {
    update();
    if (allowed() && dialog.open) dialog.close();
    if (companion && !allowed() && document.body.hasAttribute("data-lean-accepted")) leave();
    else document.body.hidden = false;
  }
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) sync();
  });
  window.addEventListener("pagehide", event => {
    if (event.persisted && companion) document.body.hidden = true;
  });
  window.addEventListener("pageshow", event => { if (event.persisted) sync(); });

  update();
  if (reading) request().then(ok => {
    if (!ok) return leave();
    document.body.dataset.leanAccepted = "";
    document.title = reading.dataset.title;
    const content = document.importNode(reading.content, true);
    // Dynamic scripts default to async. The reader shell must precede its adapter.
    for (const script of content.querySelectorAll("script[src]")) script.async = false;
    reading.replaceWith(content);
    update();
    // The browser may have looked for the fragment while the template was still inert.
    if (location.hash) {
      let id = location.hash.slice(1);
      try { id = decodeURIComponent(id); } catch { /* Literal fragment. */ }
      document.getElementById(id)?.scrollIntoView();
    }
  });
})();

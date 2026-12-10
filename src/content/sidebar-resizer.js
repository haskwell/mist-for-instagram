(() => {
  const BI = globalThis.BetterInsta;
  if (!BI) return;

  const api = BI.getBrowserApi();
  const MIN_WIDTH = 180;
  const MIN_CHAT_WIDTH = 340;
  const MAX_WIDTH_CAP = 680;

  let settings = BI.mergeSettings(BI.DEFAULT_SETTINGS);
  let handleEl = null;
  let currentNav = null;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartWidth = 0;
  let syncScheduled = false;

  function isDirectRoute() {
    return window.location.pathname.startsWith("/direct");
  }

  function isActive() {
    return Boolean(settings.enabled && settings.layout.resizableSidebar && isDirectRoute());
  }

  function findDmListNav() {
    const main = document.querySelector('[role="main"]');
    if (!main) return null;
    const navs = main.querySelectorAll('[role="navigation"]');
    for (const nav of navs) {
      const rect = nav.getBoundingClientRect();
      if (rect.width < 120 || rect.height < 200) continue;
      const parent = nav.parentElement;
      if (!parent || parent.children.length < 2) continue;
      // Verify there is a visible right-hand sibling column (chat pane / inbox empty state)
      const sibling = Array.from(parent.children).find((el) => el !== nav);
      if (!sibling) continue;
      const sibRect = sibling.getBoundingClientRect();
      if (sibRect.width >= 200 && sibRect.left >= rect.right - 4) {
        return nav;
      }
    }
    return null;
  }

  function clampWidth(width, nav) {
    const parent = nav?.parentElement;
    const totalWidth = parent ? parent.getBoundingClientRect().width : window.innerWidth;
    const maxAllowed = Math.max(
      MIN_WIDTH,
      Math.min(MAX_WIDTH_CAP, Math.floor(totalWidth - MIN_CHAT_WIDTH))
    );
    return Math.round(Math.max(MIN_WIDTH, Math.min(maxAllowed, width)));
  }

  function applyWidthCss(widthPx) {
    const root = document.documentElement;
    if (isActive() && typeof widthPx === "number") {
      root.setAttribute("data-bi-resizable", "true");
      root.style.setProperty("--bi-sidebar-width", `${widthPx}px`);
    } else {
      root.removeAttribute("data-bi-resizable");
      root.style.removeProperty("--bi-sidebar-width");
    }
  }

  function ensureHandle() {
    if (handleEl && document.body.contains(handleEl)) return;
    handleEl = document.createElement("div");
    handleEl.id = "better-insta-resize-handle";
    handleEl.title = "Drag to resize DM list (double-click to reset)";
    handleEl.hidden = true;
    document.body.appendChild(handleEl);

    handleEl.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || !currentNav || !isActive()) return;
      e.preventDefault();
      isDragging = true;
      dragStartX = e.clientX;
      dragStartWidth = currentNav.getBoundingClientRect().width;
      handleEl.setPointerCapture(e.pointerId);
      handleEl.classList.add("dragging");
      document.documentElement.classList.add("bi-resizing");
    });

    handleEl.addEventListener("pointermove", (e) => {
      if (!isDragging || !currentNav) return;
      const delta = e.clientX - dragStartX;
      const nextWidth = clampWidth(dragStartWidth + delta, currentNav);
      settings.layout.sidebarWidth = nextWidth;
      applyWidthCss(nextWidth);
      positionHandle();
      window.dispatchEvent(new Event("resize"));
    });

    const finishDrag = async (e) => {
      if (!isDragging) return;
      isDragging = false;
      try {
        handleEl.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture already released
      }
      handleEl.classList.remove("dragging");
      document.documentElement.classList.remove("bi-resizing");
      positionHandle();
      try {
        await BI.saveSettings(settings);
      } catch (err) {
        console.error("[Better Insta] Failed to save sidebar width:", err);
      }
    };

    handleEl.addEventListener("pointerup", finishDrag);
    handleEl.addEventListener("pointercancel", finishDrag);

    handleEl.addEventListener("dblclick", async (e) => {
      e.preventDefault();
      settings.layout.sidebarWidth = null;
      applyWidthCss(null);
      positionHandle();
      window.dispatchEvent(new Event("resize"));
      try {
        await BI.saveSettings(settings);
      } catch (err) {
        console.error("[Better Insta] Failed to reset sidebar width:", err);
      }
    });
  }

  function positionHandle() {
    if (!handleEl) return;
    if (!isActive() || !currentNav || !document.contains(currentNav)) {
      handleEl.hidden = true;
      return;
    }
    const rect = currentNav.getBoundingClientRect();
    if (rect.width < 120 || rect.height < 200) {
      handleEl.hidden = true;
      return;
    }
    handleEl.hidden = false;
    handleEl.style.left = `${Math.round(rect.right - 4)}px`;
    handleEl.style.top = `${Math.round(rect.top)}px`;
    handleEl.style.height = `${Math.round(rect.height)}px`;
  }

  function syncLayout() {
    if (!isActive()) {
      document.querySelectorAll("[data-bi-dm-list]").forEach((el) => {
        el.removeAttribute("data-bi-dm-list");
      });
      currentNav = null;
      applyWidthCss(null);
      if (handleEl) handleEl.hidden = true;
      return;
    }

    const nav = findDmListNav();
    if (currentNav && currentNav !== nav) {
      currentNav.removeAttribute("data-bi-dm-list");
    }
    currentNav = nav;

    if (!nav) {
      applyWidthCss(null);
      if (handleEl) handleEl.hidden = true;
      return;
    }

    nav.setAttribute("data-bi-dm-list", "true");
    ensureHandle();

    if (typeof settings.layout.sidebarWidth === "number") {
      const clamped = clampWidth(settings.layout.sidebarWidth, nav);
      applyWidthCss(clamped);
    } else {
      applyWidthCss(null);
    }

    positionHandle();
  }

  function scheduleSync() {
    if (syncScheduled || isDragging) return;
    syncScheduled = true;
    window.requestAnimationFrame(() => {
      syncScheduled = false;
      syncLayout();
    });
  }

  async function init() {
    settings = await BI.loadSettings();
    syncLayout();

    const observer = new MutationObserver(scheduleSync);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });

    window.addEventListener("resize", scheduleSync);
    window.addEventListener("popstate", scheduleSync);

    api.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "local" || !changes[BI.STORAGE_KEY]) return;
      settings = BI.mergeSettings(changes[BI.STORAGE_KEY].newValue);
      syncLayout();
    });
  }

  init().catch((err) => {
    console.error("[Better Insta] Sidebar resizer init failed:", err);
  });
})();

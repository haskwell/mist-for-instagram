(() => {
  const BI = globalThis.BetterInsta;
  if (!BI) return;

  const api = BI.getBrowserApi();
  let currentSettings = BI.mergeSettings(BI.DEFAULT_SETTINGS);
  let scanScheduled = false;
  let lastPath = "";

  function isDirectRoute() {
    return window.location.pathname.startsWith("/direct");
  }

  function hexToRgbTriplet(hex) {
    if (typeof hex !== "string") return "124, 58, 237";
    const clean = hex.trim().replace(/^#/, "");
    if (clean.length === 3) {
      const r = parseInt(clean[0] + clean[0], 16);
      const g = parseInt(clean[1] + clean[1], 16);
      const b = parseInt(clean[2] + clean[2], 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return `${r}, ${g}, ${b}`;
      }
    } else if (clean.length === 6) {
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return `${r}, ${g}, ${b}`;
      }
    }
    return "124, 58, 237";
  }

  function applyCssVariables(settings, hasAnyPane = false) {
    const root = document.documentElement;
    const theme = settings.chatTheme;
    const active = Boolean(settings.enabled && (isDirectRoute() || hasAnyPane));
    const hasBg = Boolean(active && theme.bgImage);

    root.setAttribute("data-bi-enabled", active ? "true" : "false");
    root.setAttribute("data-bi-bubbles", active && theme.customBubbles ? "true" : "false");
    root.setAttribute("data-bi-has-bg", hasBg ? "true" : "false");

    root.style.setProperty("--bi-sent-bg", theme.sentBg);
    root.style.setProperty("--bi-sent-bg-rgb", hexToRgbTriplet(theme.sentBg));
    root.style.setProperty("--bi-sent-text", theme.sentText);
    root.style.setProperty("--bi-recv-bg", theme.receivedBg);
    root.style.setProperty("--bi-recv-text", theme.receivedText);

    if (hasBg) {
      const safeUrl = theme.bgImage.replace(/"/g, '\\"');
      root.style.setProperty("--bi-bg-image", `url("${safeUrl}")`);
      root.style.setProperty(
        "--bi-bg-size",
        theme.bgFit === "repeat" ? "auto" : theme.bgFit
      );
      root.style.setProperty(
        "--bi-bg-repeat",
        theme.bgFit === "repeat" ? "repeat" : "no-repeat"
      );
      root.style.setProperty("--bi-bg-dim", String(theme.bgDim / 100));
      root.style.setProperty("--bi-bg-blur", `${theme.bgBlur}px`);
      root.style.setProperty(
        "--bi-bg-transform",
        theme.bgBlur > 0 ? "scale(1.06)" : "none"
      );
    } else {
      root.style.removeProperty("--bi-bg-image");
    }
  }

  function clearAllTags() {
    document
      .querySelectorAll("[data-bi-chat-bg], [data-bi-transparent], [data-bi-bubble], [data-bi-glass]")
      .forEach((el) => {
        el.removeAttribute("data-bi-chat-bg");
        el.removeAttribute("data-bi-transparent");
        el.removeAttribute("data-bi-bubble");
        el.removeAttribute("data-bi-glass");
      });
  }

  function parseRgba(colorStr) {
    if (!colorStr || colorStr === "transparent") return null;
    const match = colorStr.match(
      /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i
    );
    if (!match) return null;
    return {
      r: Number(match[1]),
      g: Number(match[2]),
      b: Number(match[3]),
      a: match[4] !== undefined ? Number(match[4]) : 1
    };
  }

  function isOpaqueBackground(style) {
    if (!style) return false;
    if (style.backgroundImage && style.backgroundImage !== "none") return true;
    const rgba = parseRgba(style.backgroundColor);
    return Boolean(rgba && rgba.a > 0.08);
  }

  function isPageCanvasColor(style) {
    const rgba = parseRgba(style.backgroundColor);
    if (!rgba || rgba.a < 0.5) return false;
    // Detect dark mode blacks/charcoals (#000000 - #212328) or light mode whites (#f2f2f5 - #ffffff)
    const isDarkCanvas = rgba.r <= 40 && rgba.g <= 44 && rgba.b <= 50;
    const isLightCanvas = rgba.r >= 242 && rgba.g >= 242 && rgba.b >= 245;
    return isDarkCanvas || isLightCanvas;
  }

  function hasRoundedCorners(style) {
    const radii = [
      parseFloat(style.borderTopLeftRadius) || 0,
      parseFloat(style.borderTopRightRadius) || 0,
      parseFloat(style.borderBottomLeftRadius) || 0,
      parseFloat(style.borderBottomRightRadius) || 0
    ];
    return Math.max(...radii) >= 8;
  }

  function findDirectMainPane() {
    if (!isDirectRoute()) return null;
    const main = document.querySelector('[role="main"]');
    if (!main) return null;

    const anchor =
      main.querySelector('[role="article"][aria-roledescription="message"]') ||
      main.querySelector('[role="textbox"][contenteditable="true"]') ||
      main.querySelector('[role="grid"] [role="row"]');

    if (!anchor || anchor.closest('[role="navigation"]')) return null;

    let best = null;
    let cur = anchor.parentElement;
    while (cur && cur !== main && cur !== document.body) {
      if (cur.querySelector('[role="navigation"]')) break;
      const rect = cur.getBoundingClientRect();
      if (rect.width >= 260 && rect.height >= 260) {
        best = cur;
      }
      cur = cur.parentElement;
    }

    return best;
  }

  function findFloatingChatPanes() {
    const panes = new Set();
    const main = document.querySelector('[role="main"]');
    const anchors = document.querySelectorAll(
      '[role="article"][aria-roledescription="message"], [role="textbox"][contenteditable="true"]'
    );

    for (const anchor of anchors) {
      if (main && main.contains(anchor)) continue;
      if (anchor.closest('[role="navigation"]')) continue;

      // Walk up inside the floating bottom-right DM card, stopping BEFORE the
      // position:fixed outer card root so we never override its fixed positioning.
      let best = null;
      let cur = anchor.parentElement;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        const style = window.getComputedStyle(cur);
        if (style.position === "fixed") break;
        const rect = cur.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) break;
        if (rect.width >= 240 && rect.height >= 240 && rect.width <= 560) {
          best = cur;
        }
        cur = cur.parentElement;
      }

      if (best) panes.add(best);
    }

    return Array.from(panes);
  }

  function findChatPanes() {
    const panes = [];
    const mainPane = findDirectMainPane();
    if (mainPane) panes.push(mainPane);
    for (const floating of findFloatingChatPanes()) {
      if (!panes.includes(floating)) panes.push(floating);
    }
    return panes;
  }

  function markTransparentWrappers(chatPanes) {
    // Clean stale markers outside active chatPanes
    document.querySelectorAll("[data-bi-transparent]").forEach((el) => {
      if (!chatPanes.some((pane) => pane.contains(el))) {
        el.removeAttribute("data-bi-transparent");
      }
    });

    for (const chatPane of chatPanes) {
      const divs = chatPane.querySelectorAll("div");
      for (const el of divs) {
        if (
          el.hasAttribute("data-bi-bubble") ||
          el.hasAttribute("data-bi-glass") ||
          el.closest(
            '[data-bi-bubble], [role="article"], [role="button"], button, [role="dialog"], [role="menu"], [role="listbox"]'
          )
        ) {
          continue;
        }
        const style = window.getComputedStyle(el);
        if (isPageCanvasColor(style)) {
          const rect = el.getBoundingClientRect();
          if (rect.width < 220 && hasRoundedCorners(style)) continue;
          el.setAttribute("data-bi-transparent", "true");
        }
      }
    }
  }

  function isSentMessage(container, bubble, paneRect) {
    // 1. Accessible cue fallback if present
    const headings = container.querySelectorAll("h1, h2, h3, h4, h5, h6, [aria-label]");
    for (const h of headings) {
      const txt = (h.textContent || h.getAttribute("aria-label") || "").trim().toLowerCase();
      if (txt === "you sent" || txt.startsWith("you sent") || txt.startsWith("you replied")) {
        return true;
      }
    }

    // 2. Horizontal position relative to chat pane (works in all languages & message lengths)
    const bRect = bubble.getBoundingClientRect();
    if (bRect.width > 0 && paneRect.width > 0) {
      const leftGap = bRect.left - paneRect.left;
      const rightGap = paneRect.right - bRect.right;
      if (Math.abs(leftGap - rightGap) > 10) {
        return rightGap < leftGap;
      }
    }

    // 3. Flex alignment fallback
    let el = bubble.parentElement;
    for (let i = 0; i < 6 && el && el !== document.body; i++) {
      const style = window.getComputedStyle(el);
      if (style.justifyContent === "flex-end" || style.alignItems === "flex-end") {
        return true;
      }
      el = el.parentElement;
    }

    return false;
  }

  function findBubbleInMessage(messageEl, paneRect) {
    // Primary: current Instagram Direct DOM puts text inside:
    // [role="article"][aria-roledescription="message"] -> ... -> [role="presentation"] -> [dir="auto"]
    const textEls = messageEl.querySelectorAll('[dir="auto"]');
    const bubbles = new Set();

    for (const textEl of textEls) {
      if (
        textEl.closest(
          'button, [role="button"], [role="textbox"], [contenteditable="true"], h1, h2, h3, h4, h5, h6'
        )
      ) {
        continue;
      }

      // Check direct enclosing [role="presentation"] first
      const pres = textEl.closest('[role="presentation"]');
      if (pres && messageEl.contains(pres)) {
        const rect = pres.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && rect.width <= paneRect.width * 0.86) {
          bubbles.add(pres);
          continue;
        }
      }

      // Fallback: walk up from textEl to find the rounded colored bubble container
      let cur = textEl;
      for (let depth = 0; depth < 5 && cur && cur !== messageEl; depth++) {
        if (cur.tagName === "BUTTON" || cur.getAttribute("role") === "button") {
          break;
        }
        const rect = cur.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) {
          cur = cur.parentElement;
          continue;
        }
        if (paneRect.width > 0 && rect.width > paneRect.width * 0.86) {
          break;
        }
        if (cur.hasAttribute("data-bi-bubble")) {
          bubbles.add(cur);
          break;
        }
        const style = window.getComputedStyle(cur);
        if (isOpaqueBackground(style) && hasRoundedCorners(style)) {
          bubbles.add(cur);
          break;
        }
        cur = cur.parentElement;
      }
    }

    return Array.from(bubbles);
  }

  function isOutgoingVoiceBubble(bubbleEl) {
    const timer = bubbleEl.querySelector('[role="timer"]');
    if (timer) {
      const styleAttr = (timer.getAttribute("style") || "").toLowerCase();
      if (styleAttr.includes("--ig-outgoing-message-bubble")) return true;
    }
    const outgoingPath = bubbleEl.querySelector('svg path[fill*="ig-outgoing-message-bubble"]');
    return Boolean(outgoingPath);
  }

  function isChromaticOrGradient(style) {
    if (!style) return false;
    if (style.backgroundImage && style.backgroundImage !== "none") return true;
    const rgba = parseRgba(style.backgroundColor);
    if (!rgba || rgba.a < 0.08) return false;
    const max = Math.max(rgba.r, rgba.g, rgba.b);
    const min = Math.min(rgba.r, rgba.g, rgba.b);
    return max - min > 22;
  }

  function classifyReplyQuote(group, bubble) {
    // 1. Voice reply preview: use explicit --ig-outgoing-message-bubble marker
    if (bubble.querySelector('[role="slider"]')) {
      return isOutgoingVoiceBubble(bubble) ? "sent" : "received";
    }

    // 2. Preserve existing classification once we've painted our custom color
    const existing = bubble.getAttribute("data-bi-bubble");
    if (existing === "sent" || existing === "received") {
      return existing;
    }

    // 3. Check reply header text in the enclosing [role="group"] (e.g. "X replied to you")
    if (group) {
      const headerEls = group.querySelectorAll("span, div");
      for (const el of headerEls) {
        if (el.closest('[role="article"], [role="button"]')) continue;
        if (el.children.length > 0) continue;
        const txt = (el.textContent || "").trim().toLowerCase();
        if (!txt || txt.length > 80) continue;
        if (txt.includes("replied to you") || txt.includes("replied to yourself")) {
          return "sent";
        }
        if (txt.startsWith("you replied to ") || txt.includes("replied to themselves")) {
          return "received";
        }
      }
    }

    // 4. Language-independent fallback: native outgoing quote bubble is chromatic/gradient,
    // while incoming quote bubble is neutral gray.
    const style = window.getComputedStyle(bubble);
    return isChromaticOrGradient(style) ? "sent" : "received";
  }

  function tagReplyQuoteBubbles(chatPane) {
    // Replied-to previews (text & voice) live inside [role="group"] -> [role="button"] -> [role="presentation"]
    const quoteButtons = chatPane.querySelectorAll('[role="group"] [role="button"]');
    for (const btn of quoteButtons) {
      if (btn.closest('[role="article"]')) continue;
      const bubble = btn.querySelector('[role="presentation"]');
      if (!bubble) continue;

      const isVoiceQuote = Boolean(bubble.querySelector('[role="slider"]'));
      const isTextQuote =
        Boolean((bubble.textContent || "").trim()) &&
        !bubble.querySelector("img, video, canvas");

      if (!isVoiceQuote && !isTextQuote) continue;

      const group = btn.closest('[role="group"]');
      const kind = classifyReplyQuote(group, bubble);
      if (bubble.getAttribute("data-bi-bubble") !== kind) {
        bubble.setAttribute("data-bi-bubble", kind);
      }
    }
  }

  function tagVoiceBubbles(chatPane) {
    // Matches both regular voice messages (inside [role="article"]) and
    // replied-to voice message previews (inside [role="group"] -> [role="button"]).
    const voiceSliders = chatPane.querySelectorAll('[role="slider"]');
    for (const slider of voiceSliders) {
      const bubble = slider.closest('[role="presentation"]');
      if (!bubble || !chatPane.contains(bubble)) continue;
      const kind = isOutgoingVoiceBubble(bubble) ? "sent" : "received";
      if (bubble.getAttribute("data-bi-bubble") !== kind) {
        bubble.setAttribute("data-bi-bubble", kind);
      }
    }
  }

  function tagGlassBars(chatPanes) {
    const activeGlass = new Set();

    for (const chatPane of chatPanes) {
      const paneRect = chatPane.getBoundingClientRect();
      if (paneRect.width === 0) continue;

      // 1. Top header bar inside full /direct chatPane
      const candidates = chatPane.querySelectorAll("div");
      let headerEl = null;
      for (const el of candidates) {
        if (el.querySelector('[role="article"], [role="textbox"]')) continue;
        const rect = el.getBoundingClientRect();
        if (
          rect.height >= 44 &&
          rect.height <= 96 &&
          rect.width >= paneRect.width * 0.85 &&
          Math.abs(rect.top - paneRect.top) <= 8 &&
          el.querySelector('h1, h2, h3, a[role="link"], [role="button"]')
        ) {
          headerEl = el;
          break;
        }
      }

      // Also check sibling header right above floating DM popup body
      if (!headerEl && chatPane.previousElementSibling) {
        const prev = chatPane.previousElementSibling;
        const prevRect = prev.getBoundingClientRect();
        if (
          prevRect.height >= 40 &&
          prevRect.height <= 84 &&
          prevRect.width >= paneRect.width * 0.85
        ) {
          headerEl = prev;
        }
      }

      if (headerEl) {
        headerEl.setAttribute("data-bi-glass", "header");
        activeGlass.add(headerEl);
      }

      // 2. Bottom message composer bar + rounded input pill
      const textbox = chatPane.querySelector('[role="textbox"][contenteditable="true"]');
      if (textbox) {
        let pillEl = null;
        let barEl = null;
        let cur = textbox.parentElement;

        while (cur && cur !== chatPane && cur !== document.body) {
          if (cur.querySelector('[role="article"]')) break;
          const rect = cur.getBoundingClientRect();
          const style = window.getComputedStyle(cur);

          if (
            !pillEl &&
            rect.height >= 34 &&
            rect.height <= 160 &&
            rect.width >= paneRect.width * 0.55 &&
            rect.width <= paneRect.width * 0.98 &&
            hasRoundedCorners(style)
          ) {
            pillEl = cur;
          }

          if (rect.height >= 48 && rect.height <= 220 && rect.width >= paneRect.width * 0.92) {
            barEl = cur;
          }

          cur = cur.parentElement;
        }

        if (pillEl) {
          pillEl.setAttribute("data-bi-glass", "composer-pill");
          activeGlass.add(pillEl);
        }
        if (barEl && barEl !== pillEl) {
          barEl.setAttribute("data-bi-glass", "composer-bar");
          activeGlass.add(barEl);
        }
      }
    }

    document.querySelectorAll("[data-bi-glass]").forEach((el) => {
      if (!activeGlass.has(el)) {
        el.removeAttribute("data-bi-glass");
      }
    });
  }

  function tagChatElements() {
    if (!currentSettings.enabled) {
      applyCssVariables(currentSettings, false);
      clearAllTags();
      return;
    }

    const chatPanes = findChatPanes();
    applyCssVariables(currentSettings, chatPanes.length > 0);

    if (chatPanes.length === 0) {
      clearAllTags();
      return;
    }

    // 1. Tag active chat background containers (full /direct pane and/or floating DM popup)
    document.querySelectorAll("[data-bi-chat-bg]").forEach((el) => {
      if (!chatPanes.includes(el)) {
        el.removeAttribute("data-bi-chat-bg");
      }
    });
    for (const chatPane of chatPanes) {
      chatPane.setAttribute("data-bi-chat-bg", "true");
    }

    // 2. Tag sent & received bubbles first (so markTransparentWrappers skips them)
    if (!currentSettings.chatTheme.customBubbles) {
      document.querySelectorAll("[data-bi-bubble]").forEach((el) => {
        el.removeAttribute("data-bi-bubble");
      });
    } else {
      for (const chatPane of chatPanes) {
        const paneRect = chatPane.getBoundingClientRect();
        let messages = chatPane.querySelectorAll(
          '[role="article"][aria-roledescription="message"]'
        );
        if (messages.length === 0) {
          messages = chatPane.querySelectorAll('[role="article"], [role="row"]');
        }

        for (const msg of messages) {
          const bubbles = findBubbleInMessage(msg, paneRect);
          for (const bubble of bubbles) {
            const kind = isSentMessage(msg, bubble, paneRect) ? "sent" : "received";
            if (bubble.getAttribute("data-bi-bubble") !== kind) {
              bubble.setAttribute("data-bi-bubble", kind);
            }
          }
        }

        // Also theme voice messages & replied-to text/voice message previews
        tagVoiceBubbles(chatPane);
        tagReplyQuoteBubbles(chatPane);
      }
    }

    // 3. Tag translucent top header & bottom composer bars before canvas transparency pass
    tagGlassBars(chatPanes);

    // 4. Make opaque canvas wrappers transparent when a custom background image is active
    if (currentSettings.chatTheme.bgImage) {
      markTransparentWrappers(chatPanes);
    } else {
      document.querySelectorAll("[data-bi-transparent]").forEach((el) => {
        el.removeAttribute("data-bi-transparent");
      });
    }
  }

  function tagAddedNodesSync(mutations) {
    if (!currentSettings.enabled || !currentSettings.chatTheme.customBubbles) return;

    const affectedPanes = new Set();
    for (const m of mutations) {
      if (!m.addedNodes || m.addedNodes.length === 0) continue;
      for (const node of m.addedNodes) {
        if (!(node instanceof Element)) continue;
        const pane = node.closest('[data-bi-chat-bg="true"]');
        if (pane) {
          affectedPanes.add(pane);
        }
      }
    }

    if (affectedPanes.size === 0) return;

    for (const chatPane of affectedPanes) {
      const paneRect = chatPane.getBoundingClientRect();
      if (paneRect.width === 0) continue;

      let messages = chatPane.querySelectorAll(
        '[role="article"][aria-roledescription="message"]'
      );
      if (messages.length === 0) {
        messages = chatPane.querySelectorAll('[role="article"], [role="row"]');
      }

      for (const msg of messages) {
        const bubbles = findBubbleInMessage(msg, paneRect);
        for (const bubble of bubbles) {
          const kind = isSentMessage(msg, bubble, paneRect) ? "sent" : "received";
          if (bubble.getAttribute("data-bi-bubble") !== kind) {
            bubble.setAttribute("data-bi-bubble", kind);
          }
        }
      }

      tagVoiceBubbles(chatPane);
      tagReplyQuoteBubbles(chatPane);
    }
  }

  function scheduleScan() {
    if (scanScheduled) return;
    scanScheduled = true;
    window.requestAnimationFrame(() => {
      scanScheduled = false;
      const path = window.location.pathname;
      if (path !== lastPath) {
        lastPath = path;
        applyCssVariables(currentSettings);
      }
      tagChatElements();
    });
  }

  async function init() {
    currentSettings = await BI.loadSettings();
    lastPath = window.location.pathname;
    applyCssVariables(currentSettings);
    tagChatElements();

    const observer = new MutationObserver((mutations) => {
      tagAddedNodesSync(mutations);
      scheduleScan();
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });

    window.addEventListener("popstate", scheduleScan);
    window.addEventListener("resize", scheduleScan);

    api.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "local" || !changes[BI.STORAGE_KEY]) return;
      currentSettings = BI.mergeSettings(changes[BI.STORAGE_KEY].newValue);
      applyCssVariables(currentSettings);
      tagChatElements();
    });
  }

  init().catch((err) => {
    console.error("[Better Insta] Failed to initialize:", err);
  });
})();

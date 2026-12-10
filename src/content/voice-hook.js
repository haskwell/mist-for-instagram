(() => {
  if (window.__betterInstaVoiceHookLoaded) return;
  window.__betterInstaVoiceHookLoaded = true;

  const HOOK_SRC = "better-insta-voice-hook";
  const CMD_SRC = "better-insta-voice-cmd";

  let featureEnabled = true;
  let activeAudio = null;
  let activeTitle = "Voice message";
  let preferredRate = 1;
  let internalAction = false;
  let lastPlayPauseClickTime = 0;
  let lastSliderInteractTime = 0;
  let lastStateEmit = 0;

  const origPlay = HTMLMediaElement.prototype.play;
  const origPause = HTMLMediaElement.prototype.pause;
  const origLoad = HTMLMediaElement.prototype.load;
  const origRemoveAttribute = Element.prototype.removeAttribute;
  const srcDescriptor = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "src");
  const currentTimeDescriptor = Object.getOwnPropertyDescriptor(
    HTMLMediaElement.prototype,
    "currentTime"
  );

  function isDirectOrFloatingChat() {
    if (window.location.pathname.startsWith("/direct")) return true;
    return Boolean(
      document.querySelector('[role="article"][aria-roledescription="message"]') ||
        document.querySelector('[role="presentation"] [role="slider"]')
    );
  }

  function isVoiceAudioElement(el) {
    return el instanceof HTMLAudioElement;
  }

  function normalizeUrl(url) {
    if (!url || typeof url !== "string") return "";
    try {
      const u = new URL(url, window.location.origin);
      return `${u.origin}${u.pathname}`;
    } catch {
      return url;
    }
  }

  function getAudioUrl(el) {
    return el?.currentSrc || (srcDescriptor?.get ? srcDescriptor.get.call(el) : el?.src) || "";
  }

  function sameAudio(a, b) {
    const ua = normalizeUrl(getAudioUrl(a));
    const ub = normalizeUrl(getAudioUrl(b));
    return Boolean(ua && ub && ua === ub);
  }

  function detectChatTitle() {
    const main = document.querySelector('[role="main"]');
    if (!main) return "Voice message";
    const headings = main.querySelectorAll("h1, h2, h3");
    for (const h of headings) {
      if (h.closest('[role="navigation"]')) continue;
      const rect = h.getBoundingClientRect();
      if (rect.width > 0 && rect.top >= 0 && rect.top < 110) {
        const txt = (h.textContent || "").trim();
        if (txt && txt.length <= 40) return txt;
      }
    }
    return "Voice message";
  }

  function emitState(force = false) {
    const now = Date.now();
    if (!force && now - lastStateEmit < 120) return;
    lastStateEmit = now;

    if (!activeAudio) {
      window.postMessage(
        {
          source: HOOK_SRC,
          type: "state",
          payload: { active: false }
        },
        "*"
      );
      return;
    }

    const duration = Number.isFinite(activeAudio.duration) ? activeAudio.duration : 0;
    const currentTime = Number.isFinite(activeAudio.currentTime) ? activeAudio.currentTime : 0;

    window.postMessage(
      {
        source: HOOK_SRC,
        type: "state",
        payload: {
          active: true,
          playing: !activeAudio.paused && !activeAudio.ended,
          ended: Boolean(activeAudio.ended),
          currentTime,
          duration,
          playbackRate: activeAudio.playbackRate || preferredRate,
          title: activeTitle
        }
      },
      "*"
    );
  }

  const audioEvents = ["play", "pause", "timeupdate", "loadedmetadata", "durationchange", "ratechange", "ended"];

  function onAudioEvent(e) {
    if (e.target !== activeAudio) return;
    if (e.type === "ended") {
      detachAudio(activeAudio, false);
      activeAudio = null;
      emitState(true);
      return;
    }
    const isImportant = e.type !== "timeupdate";
    emitState(isImportant);
  }

  function detachAudio(el, shouldPause = false) {
    if (!el) return;
    for (const evt of audioEvents) {
      el.removeEventListener(evt, onAudioEvent);
    }
    if (shouldPause) {
      internalAction = true;
      try {
        origPause.call(el);
      } finally {
        internalAction = false;
      }
    }
  }

  function adoptAudio(el) {
    if (activeAudio && activeAudio !== el) {
      detachAudio(activeAudio, true);
    }
    activeAudio = el;
    activeTitle = detectChatTitle();
    try {
      el.playbackRate = preferredRate;
    } catch {
      // Ignore if browser rejects playbackRate before metadata loads
    }
    for (const evt of audioEvents) {
      el.addEventListener(evt, onAudioEvent);
    }
    emitState(true);
  }

  // Track genuine user clicks on a voice bubble's Play/Pause button or waveform slider
  function trackUserInteraction(e) {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const bubble = target.closest('[role="presentation"]');
    if (!bubble || !bubble.querySelector('[role="slider"]')) return;

    if (target.closest('[role="slider"]')) {
      lastSliderInteractTime = Date.now();
      return;
    }

    const btn = target.closest('[role="button"], button');
    if (btn) {
      const label = (btn.getAttribute("aria-label") || "").toLowerCase();
      const hasSvg = Boolean(btn.querySelector("svg"));
      if (label === "play" || label === "pause" || hasSvg) {
        lastPlayPauseClickTime = Date.now();
      }
    }
  }

  document.addEventListener("pointerdown", trackUserInteraction, true);
  document.addEventListener("click", trackUserInteraction, true);

  // Patch HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function patchedPlay(...args) {
    if (!featureEnabled || !isVoiceAudioElement(this) || !isDirectOrFloatingChat()) {
      return origPlay.apply(this, args);
    }

    if (internalAction) {
      return origPlay.apply(this, args);
    }

    // If React remounted the same voice bubble and the user clicked Play on it again,
    // control our persistent activeAudio instead of playing a second overlapping copy.
    if (activeAudio && this !== activeAudio && sameAudio(activeAudio, this)) {
      if (!activeAudio.ended) {
        internalAction = true;
        try {
          if (!activeAudio.paused) {
            origPause.call(activeAudio);
          } else {
            origPlay.call(activeAudio);
          }
          origPause.call(this);
        } finally {
          internalAction = false;
        }
        emitState(true);
        return Promise.resolve();
      }
    }

    adoptAudio(this);
    const res = origPlay.apply(this, args);
    emitState(true);
    return res;
  };

  // Patch HTMLMediaElement.prototype.pause
  HTMLMediaElement.prototype.pause = function patchedPause(...args) {
    if (
      featureEnabled &&
      this === activeAudio &&
      !internalAction &&
      !this.ended &&
      Date.now() - lastPlayPauseClickTime > 380
    ) {
      // Block React unmount/cleanup teardown pause (Reply / Send / re-render)
      return;
    }
    return origPause.apply(this, args);
  };

  // Patch HTMLMediaElement.prototype.load
  HTMLMediaElement.prototype.load = function patchedLoad(...args) {
    if (
      featureEnabled &&
      this === activeAudio &&
      !internalAction &&
      !this.ended &&
      !this.paused
    ) {
      // Prevent teardown load() from killing active playback
      return;
    }
    return origLoad.apply(this, args);
  };

  // Patch src setter so teardown cannot clear src="" on the active voice message
  if (srcDescriptor && srcDescriptor.set && srcDescriptor.configurable) {
    Object.defineProperty(HTMLMediaElement.prototype, "src", {
      configurable: true,
      enumerable: srcDescriptor.enumerable,
      get: srcDescriptor.get,
      set(val) {
        if (
          featureEnabled &&
          this === activeAudio &&
          !internalAction &&
          !this.ended &&
          (!val || val === "")
        ) {
          return;
        }
        return srcDescriptor.set.call(this, val);
      }
    });
  }

  // Patch removeAttribute("src")
  Element.prototype.removeAttribute = function patchedRemoveAttribute(name) {
    if (
      featureEnabled &&
      this === activeAudio &&
      !internalAction &&
      !this.ended &&
      typeof name === "string" &&
      name.toLowerCase() === "src"
    ) {
      return;
    }
    return origRemoveAttribute.call(this, name);
  };

  // Patch currentTime setter so teardown cannot reset currentTime = 0
  if (currentTimeDescriptor && currentTimeDescriptor.set && currentTimeDescriptor.configurable) {
    Object.defineProperty(HTMLMediaElement.prototype, "currentTime", {
      configurable: true,
      enumerable: currentTimeDescriptor.enumerable,
      get: currentTimeDescriptor.get,
      set(val) {
        if (
          featureEnabled &&
          this === activeAudio &&
          !internalAction &&
          !this.ended &&
          Date.now() - lastSliderInteractTime > 450
        ) {
          return;
        }
        return currentTimeDescriptor.set.call(this, val);
      }
    });
  }

  // Listen for commands & config updates from the isolated content script (voice-player.js)
  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const msg = event.data;
    if (!msg || msg.source !== CMD_SRC) return;

    if (msg.type === "config") {
      featureEnabled = Boolean(msg.enabled);
      if (!featureEnabled && activeAudio) {
        detachAudio(activeAudio, true);
        activeAudio = null;
        emitState(true);
      }
      return;
    }

    if (!activeAudio) return;

    if (msg.type === "toggle") {
      internalAction = true;
      try {
        if (activeAudio.ended) {
          currentTimeDescriptor?.set
            ? currentTimeDescriptor.set.call(activeAudio, 0)
            : (activeAudio.currentTime = 0);
          origPlay.call(activeAudio);
        } else if (activeAudio.paused) {
          origPlay.call(activeAudio);
        } else {
          origPause.call(activeAudio);
        }
      } finally {
        internalAction = false;
      }
      emitState(true);
    } else if (msg.type === "seek" && typeof msg.time === "number" && Number.isFinite(msg.time)) {
      internalAction = true;
      try {
        const dur = Number.isFinite(activeAudio.duration) ? activeAudio.duration : 0;
        const clamped = Math.max(0, Math.min(dur || msg.time, msg.time));
        if (currentTimeDescriptor?.set) {
          currentTimeDescriptor.set.call(activeAudio, clamped);
        } else {
          activeAudio.currentTime = clamped;
        }
      } finally {
        internalAction = false;
      }
      emitState(true);
    } else if (msg.type === "rate" && typeof msg.rate === "number") {
      preferredRate = msg.rate;
      internalAction = true;
      try {
        activeAudio.playbackRate = preferredRate;
      } finally {
        internalAction = false;
      }
      emitState(true);
    } else if (msg.type === "close") {
      detachAudio(activeAudio, true);
      activeAudio = null;
      emitState(true);
    }
  });
})();

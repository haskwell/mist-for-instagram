(() => {
  const BI = globalThis.BetterInsta;
  if (!BI) return;

  const api = BI.getBrowserApi();
  const HOOK_SRC = "better-insta-voice-hook";
  const CMD_SRC = "better-insta-voice-cmd";
  const RATES = [1, 1.5, 2];

  let settings = BI.mergeSettings(BI.DEFAULT_SETTINGS);
  let lastState = { active: false };
  let isScrubbing = false;
  let barEl = null;
  let els = null;

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const total = Math.floor(seconds);
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  }

  function sendCommand(payload) {
    window.postMessage({ source: CMD_SRC, ...payload }, "*");
  }

  function syncHookConfig() {
    const enabled = Boolean(settings.enabled && settings.voicePlayer.enabled);
    sendCommand({ type: "config", enabled });
    if (!enabled) {
      hideBar();
    } else if (lastState.active && settings.voicePlayer.showMiniPlayer) {
      renderBar(lastState);
    } else {
      hideBar();
    }
  }

  function positionBar() {
    if (!barEl || barEl.hidden) return;
    const chatPane = document.querySelector('[data-bi-chat-bg="true"]');
    if (chatPane) {
      const rect = chatPane.getBoundingClientRect();
      if (rect.width >= 240 && rect.height >= 200) {
        const barWidth = Math.min(420, Math.max(220, rect.width - 24));
        const left = Math.round(rect.left + (rect.width - barWidth) / 2);
        const topOffset = rect.top > 20 ? 10 : 82;
        const top = Math.max(12, Math.round(rect.top + topOffset));
        barEl.style.width = `${barWidth}px`;
        barEl.style.left = `${left}px`;
        barEl.style.top = `${top}px`;
        barEl.style.right = "auto";
        return;
      }
    }

    // Fallback when outside an open chat pane (e.g. inbox or feed while listening)
    barEl.style.width = "340px";
    barEl.style.left = "auto";
    barEl.style.right = "20px";
    barEl.style.top = "18px";
  }

  function createIconSvg(kind) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("fill", "currentColor");

    if (kind === "pause") {
      const r1 = document.createElementNS(svgNS, "rect");
      r1.setAttribute("x", "6");
      r1.setAttribute("y", "5");
      r1.setAttribute("width", "4");
      r1.setAttribute("height", "14");
      r1.setAttribute("rx", "1.2");
      const r2 = document.createElementNS(svgNS, "rect");
      r2.setAttribute("x", "14");
      r2.setAttribute("y", "5");
      r2.setAttribute("width", "4");
      r2.setAttribute("height", "14");
      r2.setAttribute("rx", "1.2");
      svg.append(r1, r2);
    } else if (kind === "close") {
      const path = document.createElementNS(svgNS, "path");
      path.setAttribute(
        "d",
        "M18.3 5.71a1 1 0 0 0-1.41 0L12 10.59 7.11 5.7A1 1 0 1 0 5.7 7.11L10.59 12 5.7 16.89a1 1 0 1 0 1.41 1.41L12 13.41l4.89 4.89a1 1 0 0 0 1.41-1.41L13.41 12l4.89-4.89a1 1 0 0 0 0-1.4z"
      );
      svg.append(path);
    } else {
      const path = document.createElementNS(svgNS, "path");
      path.setAttribute("d", "M8 5.14v14l11-7-11-7z");
      svg.append(path);
    }
    return svg;
  }

  function ensureBar() {
    if (barEl && document.body.contains(barEl)) return;

    barEl = document.createElement("div");
    barEl.id = "better-insta-voice-bar";
    barEl.hidden = true;

    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "bi-vp-btn bi-vp-play";
    playBtn.title = "Play / Pause";
    playBtn.appendChild(createIconSvg("play"));

    const body = document.createElement("div");
    body.className = "bi-vp-body";

    const meta = document.createElement("div");
    meta.className = "bi-vp-meta";

    const title = document.createElement("span");
    title.className = "bi-vp-title";
    title.textContent = "Voice message";

    const time = document.createElement("span");
    time.className = "bi-vp-time";
    time.textContent = "0:00 / 0:00";

    meta.append(title, time);

    const scrubber = document.createElement("input");
    scrubber.type = "range";
    scrubber.className = "bi-vp-scrubber";
    scrubber.min = "0";
    scrubber.max = "100";
    scrubber.step = "0.05";
    scrubber.value = "0";

    body.append(meta, scrubber);

    const rateBtn = document.createElement("button");
    rateBtn.type = "button";
    rateBtn.className = "bi-vp-rate";
    rateBtn.title = "Playback speed";
    rateBtn.textContent = "1x";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "bi-vp-btn bi-vp-close";
    closeBtn.title = "Stop and close";
    closeBtn.appendChild(createIconSvg("close"));

    barEl.append(playBtn, body, rateBtn, closeBtn);
    document.body.appendChild(barEl);

    els = { playBtn, title, time, scrubber, rateBtn, closeBtn };

    playBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      sendCommand({ type: "toggle" });
    });

    scrubber.addEventListener("pointerdown", () => {
      isScrubbing = true;
    });
    scrubber.addEventListener("input", () => {
      const val = Number(scrubber.value);
      const dur = Number(scrubber.max) || 0;
      els.time.textContent = `${formatTime(val)} / ${formatTime(dur)}`;
      sendCommand({ type: "seek", time: val });
    });
    const endScrub = () => {
      isScrubbing = false;
    };
    scrubber.addEventListener("pointerup", endScrub);
    scrubber.addEventListener("change", endScrub);

    rateBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const cur = lastState.playbackRate || 1;
      const idx = RATES.indexOf(cur);
      const next = RATES[(idx + 1) % RATES.length];
      sendCommand({ type: "rate", rate: next });
    });

    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      sendCommand({ type: "close" });
      hideBar();
    });
  }

  function hideBar() {
    if (barEl) barEl.hidden = true;
  }

  function renderBar(state) {
    if (
      !settings.enabled ||
      !settings.voicePlayer.enabled ||
      !settings.voicePlayer.showMiniPlayer ||
      !state?.active ||
      state.ended
    ) {
      hideBar();
      return;
    }

    ensureBar();
    barEl.hidden = false;
    positionBar();

    const iconKind = state.playing ? "pause" : "play";
    if (els.playBtn.dataset.icon !== iconKind) {
      els.playBtn.dataset.icon = iconKind;
      els.playBtn.replaceChildren(createIconSvg(iconKind));
    }

    els.title.textContent = state.title || "Voice message";

    const dur = Number.isFinite(state.duration) && state.duration > 0 ? state.duration : 0;
    const cur = Number.isFinite(state.currentTime) ? state.currentTime : 0;

    if (!isScrubbing) {
      els.scrubber.max = String(dur || 1);
      els.scrubber.value = String(Math.min(cur, dur || cur));
      els.time.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
    }

    const rate = state.playbackRate || 1;
    els.rateBtn.textContent = `${rate}x`;
  }

  async function init() {
    settings = await BI.loadSettings();
    syncHookConfig();

    window.addEventListener("message", (event) => {
      if (event.source !== window) return;
      const msg = event.data;
      if (!msg || msg.source !== HOOK_SRC || msg.type !== "state") return;
      lastState = msg.payload || { active: false };
      renderBar(lastState);
    });

    window.addEventListener("resize", positionBar);
    window.addEventListener("popstate", () => {
      setTimeout(positionBar, 120);
    });

    api.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "local" || !changes[BI.STORAGE_KEY]) return;
      settings = BI.mergeSettings(changes[BI.STORAGE_KEY].newValue);
      syncHookConfig();
    });
  }

  init().catch((err) => {
    console.error("[Better Insta] Voice player init failed:", err);
  });
})();

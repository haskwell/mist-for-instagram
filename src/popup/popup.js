(() => {
  const BI = globalThis.BetterInsta;
  if (!BI) return;

  const api = BI.getBrowserApi();
  const isFullTab = new URLSearchParams(window.location.search).get("mode") === "tab";
  if (isFullTab) {
    document.body.classList.add("full-tab");
  }

  const els = {
    masterEnabled: document.getElementById("masterEnabled"),
    permissionBanner: document.getElementById("permissionBanner"),
    grantPermissionBtn: document.getElementById("grantPermissionBtn"),
    controlsContainer: document.getElementById("controlsContainer"),
    customBubbles: document.getElementById("customBubbles"),
    presetSelect: document.getElementById("presetSelect"),
    wallpaperMatchRow: document.getElementById("wallpaperMatchRow"),
    matchWallpaperBtn: document.getElementById("matchWallpaperBtn"),
    extractedSwatches: document.getElementById("extractedSwatches"),
    sentBg: document.getElementById("sentBg"),
    sentText: document.getElementById("sentText"),
    receivedBg: document.getElementById("receivedBg"),
    receivedText: document.getElementById("receivedText"),
    dropZone: document.getElementById("dropZone"),
    uploadBtn: document.getElementById("uploadBtn"),
    uploadHint: document.getElementById("uploadHint"),
    bgFileInput: document.getElementById("bgFileInput"),
    bgFileName: document.getElementById("bgFileName"),
    bgUrlInput: document.getElementById("bgUrlInput"),
    applyUrlBtn: document.getElementById("applyUrlBtn"),
    clearBgBtn: document.getElementById("clearBgBtn"),
    bgFit: document.getElementById("bgFit"),
    bgDim: document.getElementById("bgDim"),
    bgDimVal: document.getElementById("bgDimVal"),
    bgBlur: document.getElementById("bgBlur"),
    bgBlurVal: document.getElementById("bgBlurVal"),
    autoMatchColors: document.getElementById("autoMatchColors"),
    voiceEnabled: document.getElementById("voiceEnabled"),
    voiceMiniPlayer: document.getElementById("voiceMiniPlayer"),
    resizableSidebar: document.getElementById("resizableSidebar"),
    resetBtn: document.getElementById("resetBtn"),
    statusText: document.getElementById("statusText"),
    previewBg: document.getElementById("previewBg"),
    previewDim: document.getElementById("previewDim"),
    previewSent: document.getElementById("previewSent"),
    previewReceived: document.getElementById("previewReceived")
  };

  let state = BI.mergeSettings(BI.DEFAULT_SETTINGS);
  let statusTimer = null;
  let extractedPalettes = [];
  let lastExtractedBg = "";

  function showStatus(message, isError = false) {
    els.statusText.textContent = message;
    els.statusText.style.color = isError ? "#f87171" : "#34d399";
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      els.statusText.textContent = "";
    }, 2000);
  }

  function renderPreview() {
    const t = state.chatTheme;

    if (t.customBubbles) {
      els.previewSent.style.backgroundColor = t.sentBg;
      els.previewSent.style.color = t.sentText;
      els.previewReceived.style.backgroundColor = t.receivedBg;
      els.previewReceived.style.color = t.receivedText;
    } else {
      els.previewSent.style.backgroundColor = "#3797f0";
      els.previewSent.style.color = "#ffffff";
      els.previewReceived.style.backgroundColor = "#262626";
      els.previewReceived.style.color = "#f5f5f5";
    }

    if (t.bgImage) {
      const safeUrl = t.bgImage.replace(/"/g, '\\"');
      els.previewBg.style.backgroundImage = `url("${safeUrl}")`;
      els.previewBg.style.backgroundSize = t.bgFit === "repeat" ? "auto" : t.bgFit;
      els.previewBg.style.backgroundRepeat = t.bgFit === "repeat" ? "repeat" : "no-repeat";
      els.previewBg.style.filter = `blur(${t.bgBlur}px)`;
      els.previewBg.style.transform = t.bgBlur > 0 ? "scale(1.06)" : "none";
      els.previewDim.style.backgroundColor = `rgba(0, 0, 0, ${t.bgDim / 100})`;
    } else {
      els.previewBg.style.backgroundImage = "none";
      els.previewBg.style.filter = "none";
      els.previewBg.style.transform = "none";
      els.previewDim.style.backgroundColor = "transparent";
    }
  }

  function syncUiFromState() {
    const t = state.chatTheme;
    els.masterEnabled.checked = state.enabled;
    els.controlsContainer.classList.toggle("disabled", !state.enabled);

    els.customBubbles.checked = t.customBubbles;
    els.sentBg.value = t.sentBg;
    els.sentText.value = t.sentText;
    els.receivedBg.value = t.receivedBg;
    els.receivedText.value = t.receivedText;

    const matchedPreset = BI.BUBBLE_PRESETS.find(
      (p) =>
        p.sentBg.toLowerCase() === t.sentBg.toLowerCase() &&
        p.sentText.toLowerCase() === t.sentText.toLowerCase() &&
        p.receivedBg.toLowerCase() === t.receivedBg.toLowerCase() &&
        p.receivedText.toLowerCase() === t.receivedText.toLowerCase()
    );
    els.presetSelect.value = matchedPreset ? matchedPreset.id : "custom";

    els.bgFit.value = t.bgFit;
    els.bgDim.value = String(t.bgDim);
    els.bgDimVal.textContent = `${t.bgDim}%`;
    els.bgBlur.value = String(t.bgBlur);
    els.bgBlurVal.textContent = `${t.bgBlur}px`;
    els.autoMatchColors.checked = t.autoMatchColors;

    els.wallpaperMatchRow.hidden = !t.bgImage;
    if (!t.bgImage) {
      extractedPalettes = [];
      lastExtractedBg = "";
      els.extractedSwatches.innerHTML = "";
    }

    els.voiceEnabled.checked = state.voicePlayer.enabled;
    els.voiceMiniPlayer.checked = state.voicePlayer.showMiniPlayer;
    els.voiceMiniPlayer.disabled = !state.voicePlayer.enabled;
    els.resizableSidebar.checked = state.layout.resizableSidebar;

    if (t.bgImage) {
      els.clearBgBtn.hidden = false;
      els.bgFileName.textContent = t.bgImageName || "Custom image active";
      els.bgUrlInput.value = t.bgImage.startsWith("http") ? t.bgImage : "";
    } else {
      els.clearBgBtn.hidden = true;
      els.bgFileName.textContent = "No image selected";
      els.bgUrlInput.value = "";
    }

    renderPreview();
  }

  async function persist(message = "Saved") {
    try {
      state = await BI.saveSettings(state);
      renderPreview();
      if (message) showStatus(message);
    } catch (err) {
      console.error("[Better Insta] Save failed:", err);
      showStatus("Failed to save", true);
    }
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error || new Error("File read failed"));
      reader.readAsDataURL(file);
    });
  }

  async function processUploadedImage(file) {
    // Keep animated GIFs and moderately sized images untouched
    if (file.type === "image/gif" || file.size <= 1.5 * 1024 * 1024) {
      return readFileAsDataUrl(file);
    }

    // Downscale huge images (> 1.5MB) to max 1920px so rendering stays fast
    const rawUrl = await readFileAsDataUrl(file);
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1920;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/webp", 0.88));
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    });
  }

  function buildPresets() {
    els.presetSelect.innerHTML = "";

    const customOpt = document.createElement("option");
    customOpt.value = "custom";
    customOpt.textContent = "🎨 Custom";
    els.presetSelect.appendChild(customOpt);

    for (const preset of BI.BUBBLE_PRESETS) {
      const opt = document.createElement("option");
      opt.value = preset.id;
      opt.textContent = `${preset.icon ? preset.icon + " " : ""}${preset.name}`;
      els.presetSelect.appendChild(opt);
    }

    els.presetSelect.addEventListener("change", () => {
      const preset = BI.BUBBLE_PRESETS.find((p) => p.id === els.presetSelect.value);
      if (!preset) return;
      state.chatTheme.customBubbles = true;
      state.chatTheme.sentBg = preset.sentBg;
      state.chatTheme.sentText = preset.sentText;
      state.chatTheme.receivedBg = preset.receivedBg;
      state.chatTheme.receivedText = preset.receivedText;
      syncUiFromState();
      persist(`${preset.name} applied`);
    });
  }

  function applyExtractedPalette(palette, statusLabel) {
    if (!palette) return;
    state.chatTheme.customBubbles = true;
    state.chatTheme.sentBg = palette.sentBg;
    state.chatTheme.sentText = palette.sentText;
    state.chatTheme.receivedBg = palette.receivedBg;
    state.chatTheme.receivedText = palette.receivedText;
    syncUiFromState();
    persist(statusLabel || `${palette.label} palette applied`);
  }

  function renderExtractedSwatches() {
    els.extractedSwatches.innerHTML = "";
    for (const pal of extractedPalettes) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "swatch-btn";
      btn.title = `${pal.label} (${pal.sentBg})`;
      btn.style.background = `linear-gradient(135deg, ${pal.sentBg} 55%, ${pal.receivedBg} 55%)`;
      btn.addEventListener("click", () => {
        applyExtractedPalette(pal);
      });
      els.extractedSwatches.appendChild(btn);
    }
  }

  async function refreshWallpaperPalettes(autoApply = false) {
    const bg = state.chatTheme.bgImage;
    if (!bg || !BI.extractWallpaperPalettes) return false;

    if (bg === lastExtractedBg && extractedPalettes.length > 0) {
      renderExtractedSwatches();
      if (autoApply) applyExtractedPalette(extractedPalettes[0], "Matched wallpaper");
      return true;
    }

    try {
      extractedPalettes = await BI.extractWallpaperPalettes(bg);
      lastExtractedBg = bg;
      renderExtractedSwatches();
      if (autoApply && extractedPalettes.length > 0) {
        applyExtractedPalette(extractedPalettes[0], "Matched wallpaper");
      }
      return extractedPalettes.length > 0;
    } catch (err) {
      console.warn("[Better Insta] Color extraction unavailable for this image:", err);
      extractedPalettes = [];
      els.extractedSwatches.innerHTML = "";
      if (autoApply) {
        showStatus("Upload image locally to extract colors", true);
      }
      return false;
    }
  }

  async function handleImageFile(file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showStatus("Please select an image file", true);
      return;
    }
    showStatus("Processing image...");
    try {
      const dataUrl = await processUploadedImage(file);
      state.chatTheme.bgImage = dataUrl;
      state.chatTheme.bgImageName = file.name || "Pasted image";
      syncUiFromState();
      await persist("Background updated");
      await refreshWallpaperPalettes(state.chatTheme.autoMatchColors);
    } catch (err) {
      console.error("[Better Insta] Image load failed:", err);
      showStatus("Could not load image", true);
    }
  }

  function bindEvents() {
    if (!isFullTab) {
      els.uploadBtn.textContent = "Upload Image ↗";
      els.uploadHint.textContent =
        "Opens a tab to pick a file reliably, or paste an image (Ctrl+V).";
    } else {
      els.uploadBtn.textContent = "Choose Image";
      els.uploadHint.textContent =
        "Click Choose Image, drag & drop an image here, or paste (Ctrl+V). Changes apply live to Instagram.";
    }

    els.uploadBtn.addEventListener("click", () => {
      if (!isFullTab) {
        api.tabs.create({ url: api.runtime.getURL("src/popup/popup.html?mode=tab") });
        window.close();
        return;
      }
      els.bgFileInput.click();
    });

    els.dropZone.addEventListener("dragover", (e) => {
      e.preventDefault();
      els.dropZone.classList.add("drag-over");
    });

    els.dropZone.addEventListener("dragleave", () => {
      els.dropZone.classList.remove("drag-over");
    });

    els.dropZone.addEventListener("drop", async (e) => {
      e.preventDefault();
      els.dropZone.classList.remove("drag-over");
      const file = e.dataTransfer?.files?.[0];
      await handleImageFile(file);
    });

    document.addEventListener("paste", async (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          await handleImageFile(file);
          return;
        }
      }
    });

    els.masterEnabled.addEventListener("change", () => {
      state.enabled = els.masterEnabled.checked;
      syncUiFromState();
      persist(state.enabled ? "Enabled" : "Paused");
    });

    els.customBubbles.addEventListener("change", () => {
      state.chatTheme.customBubbles = els.customBubbles.checked;
      persist();
    });

    const colorBindings = [
      ["sentBg", "sentBg"],
      ["sentText", "sentText"],
      ["receivedBg", "receivedBg"],
      ["receivedText", "receivedText"]
    ];
    for (const [elKey, themeKey] of colorBindings) {
      els[elKey].addEventListener("input", () => {
        state.chatTheme[themeKey] = els[elKey].value;
        state.chatTheme.customBubbles = true;
        els.customBubbles.checked = true;
        els.presetSelect.value = "custom";
        persist();
      });
    }

    els.bgFileInput.addEventListener("change", async () => {
      const file = els.bgFileInput.files?.[0];
      await handleImageFile(file);
      els.bgFileInput.value = "";
    });

    els.applyUrlBtn.addEventListener("click", async () => {
      const url = els.bgUrlInput.value.trim();
      if (!url) return;
      if (!/^https?:\/\/.+/i.test(url) && !url.startsWith("data:image/")) {
        showStatus("Enter a valid http(s) image URL", true);
        return;
      }
      state.chatTheme.bgImage = url;
      state.chatTheme.bgImageName = "Image URL";
      syncUiFromState();
      await persist("Background URL applied");
      await refreshWallpaperPalettes(state.chatTheme.autoMatchColors);
    });

    els.clearBgBtn.addEventListener("click", () => {
      state.chatTheme.bgImage = "";
      state.chatTheme.bgImageName = "";
      syncUiFromState();
      persist("Background removed");
    });

    els.bgFit.addEventListener("change", () => {
      state.chatTheme.bgFit = els.bgFit.value;
      persist();
    });

    els.bgDim.addEventListener("input", () => {
      state.chatTheme.bgDim = Number(els.bgDim.value);
      els.bgDimVal.textContent = `${state.chatTheme.bgDim}%`;
      persist();
    });

    els.bgBlur.addEventListener("input", () => {
      state.chatTheme.bgBlur = Number(els.bgBlur.value);
      els.bgBlurVal.textContent = `${state.chatTheme.bgBlur}px`;
      persist();
    });

    els.autoMatchColors.addEventListener("change", () => {
      state.chatTheme.autoMatchColors = els.autoMatchColors.checked;
      persist(state.chatTheme.autoMatchColors ? "Auto-match enabled" : "Auto-match off");
    });

    els.matchWallpaperBtn.addEventListener("click", async () => {
      await refreshWallpaperPalettes(true);
    });

    els.voiceEnabled.addEventListener("change", () => {
      state.voicePlayer.enabled = els.voiceEnabled.checked;
      syncUiFromState();
      persist(state.voicePlayer.enabled ? "Voice player enabled" : "Voice player off");
    });

    els.voiceMiniPlayer.addEventListener("change", () => {
      state.voicePlayer.showMiniPlayer = els.voiceMiniPlayer.checked;
      persist();
    });

    els.resizableSidebar.addEventListener("change", () => {
      state.layout.resizableSidebar = els.resizableSidebar.checked;
      persist(state.layout.resizableSidebar ? "Resizable divider on" : "Resizable divider off");
    });

    els.resetBtn.addEventListener("click", () => {
      state = BI.mergeSettings(BI.DEFAULT_SETTINGS);
      syncUiFromState();
      persist("Reset to defaults");
    });
  }

  async function checkHostPermission() {
    if (!api?.permissions?.contains) return;
    try {
      const granted = await api.permissions.contains({
        origins: ["*://*.instagram.com/*"]
      });
      els.permissionBanner.hidden = Boolean(granted);
    } catch {
      els.permissionBanner.hidden = true;
    }
  }

  async function init() {
    buildPresets();
    bindEvents();

    els.grantPermissionBtn.addEventListener("click", async () => {
      if (!api?.permissions?.request) return;
      try {
        const granted = await api.permissions.request({
          origins: ["*://*.instagram.com/*"]
        });
        if (granted) {
          els.permissionBanner.hidden = true;
          showStatus("Access granted! Refresh Instagram");
        }
      } catch (err) {
        console.error("[Better Insta] Permission request failed:", err);
        showStatus("Permission denied", true);
      }
    });

    await checkHostPermission();
    state = await BI.loadSettings();
    syncUiFromState();
    if (state.chatTheme.bgImage) {
      refreshWallpaperPalettes(false);
    }
  }

  init().catch((err) => {
    console.error("[Better Insta] Popup init failed:", err);
  });
})();

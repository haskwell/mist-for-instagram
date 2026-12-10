(() => {
  const STORAGE_KEY = "betterInstaSettings";

  const DEFAULT_SETTINGS = {
    enabled: true,
    voicePlayer: {
      enabled: true,
      showMiniPlayer: true
    },
    layout: {
      resizableSidebar: true,
      sidebarWidth: null // number (px) or null for Instagram default
    },
    chatTheme: {
      customBubbles: true,
      sentBg: "#7c3aed",
      sentText: "#ffffff",
      receivedBg: "#262626",
      receivedText: "#f5f5f5",
      bgImage: "",
      bgImageName: "",
      bgFit: "cover", // "cover" | "contain" | "repeat"
      bgDim: 45, // 0 - 90 (%)
      bgBlur: 0, // 0 - 20 (px)
      autoMatchColors: false
    }
  };

  const BUBBLE_PRESETS = [
    {
      id: "violet",
      icon: "🟣",
      name: "Violet",
      sentBg: "#7c3aed",
      sentText: "#ffffff",
      receivedBg: "#262626",
      receivedText: "#f5f5f5"
    },
    {
      id: "ocean",
      icon: "🔵",
      name: "Ocean",
      sentBg: "#0284c7",
      sentText: "#ffffff",
      receivedBg: "#1e293b",
      receivedText: "#e2e8f0"
    },
    {
      id: "sakura",
      icon: "🩷",
      name: "Sakura",
      sentBg: "#ec4899",
      sentText: "#ffffff",
      receivedBg: "#2e1a27",
      receivedText: "#fce7f3"
    },
    {
      id: "emerald",
      icon: "🟢",
      name: "Forest",
      sentBg: "#059669",
      sentText: "#ffffff",
      receivedBg: "#1a2e26",
      receivedText: "#ecfdf5"
    },
    {
      id: "amber",
      icon: "🟠",
      name: "Sunset",
      sentBg: "#ea580c",
      sentText: "#ffffff",
      receivedBg: "#2b211c",
      receivedText: "#fff7ed"
    },
    {
      id: "crimson",
      icon: "🔴",
      name: "Crimson",
      sentBg: "#dc2626",
      sentText: "#ffffff",
      receivedBg: "#2a1a1a",
      receivedText: "#fee2e2"
    },
    {
      id: "indigo",
      icon: "🟦",
      name: "Indigo",
      sentBg: "#4f46e5",
      sentText: "#ffffff",
      receivedBg: "#1e1b33",
      receivedText: "#e0e7ff"
    },
    {
      id: "teal",
      icon: "🩵",
      name: "Teal",
      sentBg: "#0d9488",
      sentText: "#ffffff",
      receivedBg: "#162928",
      receivedText: "#ccfbf1"
    },
    {
      id: "gold",
      icon: "🟡",
      name: "Gold",
      sentBg: "#d97706",
      sentText: "#111111",
      receivedBg: "#2a2417",
      receivedText: "#fef3c7"
    },
    {
      id: "minimal",
      icon: "⚪",
      name: "Mono",
      sentBg: "#e5e5e5",
      sentText: "#111111",
      receivedBg: "#262626",
      receivedText: "#f5f5f5"
    }
  ];

  function getBrowserApi() {
    return globalThis.browser ?? globalThis.chrome;
  }

  function mergeSettings(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const theme = src.chatTheme && typeof src.chatTheme === "object" ? src.chatTheme : {};
    const voice = src.voicePlayer && typeof src.voicePlayer === "object" ? src.voicePlayer : {};
    const layout = src.layout && typeof src.layout === "object" ? src.layout : {};
    return {
      enabled: typeof src.enabled === "boolean" ? src.enabled : DEFAULT_SETTINGS.enabled,
      voicePlayer: {
        enabled:
          typeof voice.enabled === "boolean"
            ? voice.enabled
            : DEFAULT_SETTINGS.voicePlayer.enabled,
        showMiniPlayer:
          typeof voice.showMiniPlayer === "boolean"
            ? voice.showMiniPlayer
            : DEFAULT_SETTINGS.voicePlayer.showMiniPlayer
      },
      layout: {
        resizableSidebar:
          typeof layout.resizableSidebar === "boolean"
            ? layout.resizableSidebar
            : DEFAULT_SETTINGS.layout.resizableSidebar,
        sidebarWidth:
          typeof layout.sidebarWidth === "number" &&
          Number.isFinite(layout.sidebarWidth) &&
          layout.sidebarWidth >= 160 &&
          layout.sidebarWidth <= 800
            ? Math.round(layout.sidebarWidth)
            : null
      },
      chatTheme: {
        customBubbles:
          typeof theme.customBubbles === "boolean"
            ? theme.customBubbles
            : DEFAULT_SETTINGS.chatTheme.customBubbles,
        sentBg: typeof theme.sentBg === "string" ? theme.sentBg : DEFAULT_SETTINGS.chatTheme.sentBg,
        sentText:
          typeof theme.sentText === "string" ? theme.sentText : DEFAULT_SETTINGS.chatTheme.sentText,
        receivedBg:
          typeof theme.receivedBg === "string"
            ? theme.receivedBg
            : DEFAULT_SETTINGS.chatTheme.receivedBg,
        receivedText:
          typeof theme.receivedText === "string"
            ? theme.receivedText
            : DEFAULT_SETTINGS.chatTheme.receivedText,
        bgImage:
          typeof theme.bgImage === "string" ? theme.bgImage : DEFAULT_SETTINGS.chatTheme.bgImage,
        bgImageName:
          typeof theme.bgImageName === "string"
            ? theme.bgImageName
            : DEFAULT_SETTINGS.chatTheme.bgImageName,
        bgFit: ["cover", "contain", "repeat"].includes(theme.bgFit)
          ? theme.bgFit
          : DEFAULT_SETTINGS.chatTheme.bgFit,
        bgDim:
          typeof theme.bgDim === "number" && Number.isFinite(theme.bgDim)
            ? Math.min(90, Math.max(0, theme.bgDim))
            : DEFAULT_SETTINGS.chatTheme.bgDim,
        bgBlur:
          typeof theme.bgBlur === "number" && Number.isFinite(theme.bgBlur)
            ? Math.min(20, Math.max(0, theme.bgBlur))
            : DEFAULT_SETTINGS.chatTheme.bgBlur,
        autoMatchColors:
          typeof theme.autoMatchColors === "boolean"
            ? theme.autoMatchColors
            : DEFAULT_SETTINGS.chatTheme.autoMatchColors
      }
    };
  }

  async function loadSettings() {
    const api = getBrowserApi();
    const res = await api.storage.local.get(STORAGE_KEY);
    return mergeSettings(res?.[STORAGE_KEY]);
  }

  async function saveSettings(settings) {
    const api = getBrowserApi();
    const merged = mergeSettings(settings);
    await api.storage.local.set({ [STORAGE_KEY]: merged });
    return merged;
  }

  globalThis.BetterInsta = {
    STORAGE_KEY,
    DEFAULT_SETTINGS,
    BUBBLE_PRESETS,
    getBrowserApi,
    mergeSettings,
    loadSettings,
    saveSettings
  };
})();

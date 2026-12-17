# Mist for Instagram

A cross-browser Manifest V3 extension for **Microsoft Edge, Chrome, Brave, Firefox, and Zen Browser** that upgrades Instagram Direct on the web — zero build step required.

## Install

- **Microsoft Edge**: [Install from Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/mist-for-instagram/fhbjhiiojiapajbjlepkdkkfbkocdhje)
- **Firefox / Zen Browser**: [Install from Mozilla Add-ons](https://addons.mozilla.org/en-US/firefox/addon/mist-for-instagram/)

## Features

- **Custom Chat Bubble Colors & 10 Presets**: Theme sent & received text bubbles, voice messages, reply previews, and the composer Send button — or pick from 10 built-in color presets.
- **Custom Chat Wallpaper**: Upload any local image (PNG, JPG, WebP, or animated GIF), paste from clipboard (`Ctrl+V`), or enter an image URL, with `Cover` / `Contain` / `Tile` fit modes, dim overlay, and background blur sliders.
- **Material You Wallpaper Color Matching**: Automatically extract harmonious bubble color palettes directly from your uploaded wallpaper, with clickable tonal variations and automatic WCAG contrast text.
- **Translucent Frosted UI**: Frosted glass top chat header and message composer bar in both full-screen Direct and the floating bottom-right DM popup.
- **Uninterrupted Voice Messages + Mini-Player**: Keeps voice messages playing when you click Reply or send a message, with a floating mini-player bar (Play/Pause, scrubber, `1x` / `1.5x` / `2x` speed, auto-hides when done).
- **Resizable DM Sidebar**: Drag the middle divider between the DM list and chat pane to any width (double-click to reset).

## Manual Installation (From Source)

Clone or download this repository:

```bash
git clone https://github.com/haskwell/mist-for-instagram.git
```

### Chrome / Edge / Brave
1. Open `chrome://extensions` (or `edge://extensions`).
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select the cloned `mist-for-instagram` folder.

### Firefox / Zen Browser
1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...** and select `manifest.json` inside the `mist-for-instagram` folder.
3. Open the **Mist for Instagram** popup and click **Grant Instagram Access** once, then refresh Instagram Direct.

## Privacy

All settings and uploaded wallpapers are stored locally in your browser (`storage.local`). No personal data is collected, tracked, or transmitted. See [PRIVACY.md](PRIVACY.md) for details.

---

*Disclaimer: Mist for Instagram is an independent open-source project and is not affiliated with, endorsed by, or sponsored by Instagram or Meta Platforms, Inc.*

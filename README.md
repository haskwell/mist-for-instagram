# Mist for Instagram

A single-manifest (MV3) cross-browser extension for **Chrome, Edge, Brave, Firefox, and Zen Browser** to customize Instagram Web — zero build step required.

## Features

- **Custom Chat Bubble Colors**: Theme sent & received text bubbles, voice messages, reply previews, and the composer Send button, or pick from built-in presets.
- **Custom Chat Background Image**: Upload any local image (PNG, JPG, WebP, or animated GIF) or paste an image URL, with fit mode (`Cover`, `Contain`, `Tile`), dim overlay, and blur controls.
- **Uninterrupted Voice Messages + Mini-Player**: Keeps voice messages playing when clicking Reply or sending a message, with a floating mini-player bar (Play/Pause, scrubber, `1x / 1.5x / 2x` speed, auto-hides when done).
- **Resizable DM Sidebar**: Drag the middle divider between the DM list and chat pane (double-click to reset).

## Load in Chrome / Edge / Brave

1. Open `chrome://extensions` (or `edge://extensions`).
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this repository folder (`/home/frost/Projects/better-insta`).

## Load in Firefox / Zen Browser

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...** and select `manifest.json`.
3. Open the **Mist for Instagram** popup and click **Grant Instagram Access** once (Firefox MV3 requires granting site access on first load), then refresh Instagram Direct.

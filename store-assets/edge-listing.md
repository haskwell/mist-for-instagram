# Microsoft Edge Add-ons Listing Copy

## Extension Name
Mist for Instagram

## Category
Social

## Short Description (max 132 chars)
Customize Instagram Direct with custom bubble colors, any chat wallpaper, Material You color matching, and uninterrupted voice notes.

## Detailed Description
Mist for Instagram upgrades Instagram Direct on the web with clean visual customization and quality-of-life improvements — all running 100% locally in your browser.

Key Features:
• Custom Chat Bubble Colors & 10 Presets: Customize sent and received text bubbles, voice messages, reply previews, and the Send button — or pick from 10 built-in color themes.
• Custom Chat Wallpaper: Set any local image (PNG, JPG, WebP, or animated GIF) or image URL as your chat background, with Cover/Contain/Tile fit modes, dim overlay, and background blur sliders.
• Material You Wallpaper Color Matching: Automatically extract harmonious bubble color palettes directly from your uploaded wallpaper, with clickable tonal variations and automatic WCAG contrast text.
• Translucent Frosted UI: Sleek frosted glass top chat header and message composer bar in both full-screen Direct and the floating bottom-right DM popup.
• Uninterrupted Voice Messages + Mini-Player: Prevents voice messages from stopping when you click Reply or send a message, complete with a floating mini-player bar (Play/Pause, progress scrubber, 1x / 1.5x / 2x speed, auto-hides when finished).
• Resizable DM Sidebar: Drag the middle divider between the DM list and chat pane to any width you like (double-click to reset).

Privacy:
Mist for Instagram stores all settings and wallpapers locally on your device. No personal data is collected, tracked, or sent to any external server.

Disclaimer: Mist for Instagram is an independent project and is not affiliated with, endorsed by, or sponsored by Instagram or Meta Platforms, Inc.

## Search Terms (up to 7)
instagram, instagram direct, instagram theme, chat wallpaper, voice message, dark mode, customization

## Notes for Certification (Reviewer Justification)
This extension enhances Instagram Web (https://www.instagram.com/direct/) locally in the browser and does not collect or transmit any user data.

Permission justifications:
- storage & unlimitedStorage: Stores user theme settings and locally uploaded wallpaper images (data URLs) in browser.storage.local.
- host_permissions (*://*.instagram.com/*): Injects content scripts/CSS on Instagram Web to apply chat bubble colors, custom chat backgrounds, translucent header/composer styling, a resizable DM sidebar divider, and a MAIN-world audio hook (src/content/voice-hook.js) that prevents React unmounts from interrupting active voice message playback when replying or sending a message.

How to test:
1. Open https://www.instagram.com/direct/inbox/ and open any chat thread.
2. Click the Mist for Instagram toolbar icon to pick a preset, customize bubble colors, or upload a chat wallpaper (click "Upload Image" to open the full settings tab, or paste an image with Ctrl+V).
3. Click "Match Wallpaper" to extract Material You–style bubble colors from the uploaded wallpaper.
4. Drag the vertical divider between the DM list and chat pane to resize it (double-click to reset).
5. Play a voice message and click Reply — the voice message continues playing uninterrupted with a floating mini-player bar at the top of the chat.

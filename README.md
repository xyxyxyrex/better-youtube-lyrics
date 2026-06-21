# Better YouTube Lyrics

A Chrome extension that overlays time-synced lyrics on YouTube music videos, supporting manual search fallbacks, synchronization correction, ambient/theatre modes, and lyric romanization.

## Features

- **Synced Lyrics Overlay:** Overlays scrolling, time-synced lyrics directly onto YouTube watch pages.
- **Ambient Mode:** Aesthetic full-screen view with album cover art blur or transparent video mode backgrounds.
- **Romanization Support:** Toggle between original characters and Romanized text (Romaji/Hangeul) for Japanese and Korean songs, powered by a built-in offline Romanizer and Google Translate API transliteration.
- **Manual Sync & Anchor Points:** Nudge offsets by +/-0.25s or drop precise synchronization anchors (Alt+Shift+A) to align lyrics to live audio.
- **Search Fallback:** Allows manual song and artist keyword search if the database fails to retrieve the correct track.
- **Settings Customization:** Tailor the overlay font size, background blur, overlay transparency, and layout via the popup menu or extension options page.

## Project Structure

- `manifest.json`: Configuration for Chrome Extension (Manifest V3).
- `extension/content/`: Content scripts and styles for injecting the lyrics panel into YouTube.
- `extension/background/`: Background service worker managing search requests and API transliteration.
- `extension/lib/`: Modular libraries handling synchronization, storage, LRCLIB API connections, and phonetic romanization rules.
- `extension/popup/` & `options/`: Customization pages for managing settings.
- `tests/`: Unit tests validating logic for title parsing, sync engines, and romanization.

## Installation

1. Clone or download this repository.
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** using the toggle switch in the top-right corner.
4. Click **Load unpacked** and select the `extension` folder inside this project.

## Development

Install the development dependencies to run unit tests:

```bash
npm install
npm test
```

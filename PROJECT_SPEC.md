# YouTube Synced Lyrics Overlay — Chrome Extension

## Instructions for the AI agent

You are building a Chrome extension (Manifest V3) that overlays time-synced
lyrics on top of YouTube music videos. Read this entire document before
writing code. Build in the phases listed in Section 9, in order — each phase
should be a working, testable increment. Use only free / open-source
libraries and APIs (no paid keys required to run the core feature set). Ask
before introducing any dependency that requires a paid plan or a secret that
can't safely live in client-side code.

---

## 1. Problem Statement

Synced lyrics (timestamped line-by-line text) assume `t=0` is the start of
the song audio. A YouTube video of that same song frequently does **not**
start at `t=0` of the song — there can be:

- A silent/visual intro before the song starts
- Spoken intros, applause, count-ins
- Mid-song pauses or extended instrumental sections not present in the
  "canonical" studio timing the lyrics were synced against
- Live versions, remixes, or extended cuts that drift from the original

A single fixed offset cannot fix mid-song drift. The extension needs both
a simple offset *and* a way to correct sync at specific points in time.

## 2. Goals

- Detect the song playing in a YouTube video (best-effort, from title/channel)
- Fetch synced lyrics (LRC-format, line-by-line timestamps) from a free
  lyrics API
- Render a clean, readable, auto-scrolling lyrics overlay on the watch page
- Let the user manually correct sync with hotkeys, with corrections
  persisted per video so they don't have to redo it on rewatch
- Handle both "song starts late" (constant offset) and "song pauses mid-way"
  (changing offset partway through) cases

## 3. Non-Goals (v1)

- No automatic, fully reliable audio-fingerprint matching (too heavy for a
  browser extension — see Section 10 for an optional lightweight heuristic)
- No lyrics editing/contribution UI (read-only consumption of the lyrics DB)
- No mobile browser support (Chrome desktop extension only)
- No paid APIs required for the core flow

---

## 4. Libraries & APIs (all free / open-source)

| Purpose | Choice | Why |
|---|---|---|
| Synced lyrics database | **[LRCLIB](https://lrclib.net)** REST API | Free, no API key, no auth, returns LRC-format synced lyrics. Purpose-built for this exact use case (originally for FOSS music players). |
| Metadata fallback / duration check | **MusicBrainz API** | Free, open, no key required for read-only lookups (rate-limited to ~1 req/sec, requires a descriptive `User-Agent` header). Useful for canonical track duration. |
| Extension framework | **Chrome Manifest V3** | Required by Chrome Web Store for new extensions. |
| UI | Vanilla JS/CSS, or **Preact** (3kb, MIT license) if component structure gets complex | Keeps the bundle small; avoids unnecessary build complexity for a content-script UI. |
| Icons | **Lucide** (open-source, MIT) | Matches a clean, modern UI without bundling a big icon font. |
| Storage | `chrome.storage.local` (built into the browser) | No external dependency needed for per-video offsets/anchors. |
| Bundler (optional) | **Vite** | If you want TypeScript + module bundling for the content script; not required for an MVP. |
| Unit tests | **Vitest** or **Jest** | For the pure sync-math functions (Section 7). |

### About Spotipy / Spotify Web API

Spotipy is a **Python** wrapper for Spotify's Web API — it can't run inside
a Chrome extension's JS context, so it's not directly usable here. If
Spotify metadata (cleaner artist/track names, canonical duration, cover art)
is wanted later, the options are:

1. **Skip it.** LRCLIB's search endpoint plus the YouTube video title is
   usually enough to find a match. Recommended for v1.
2. **Use Spotify's Client Credentials flow directly via `fetch()`** —
   this is free and doesn't require Spotipy, but it requires a `client_id`
   + `client_secret`. **A client secret must never be embedded in
   extension code** (anyone can unpack a `.crx` and read it). If this is
   added later, proxy the token exchange through a small free serverless
   function (e.g. Cloudflare Workers free tier) rather than calling
   Spotify directly from the extension.

Default recommendation: **don't integrate Spotify in v1.** Lean on
LRCLIB + MusicBrainz, both of which work fine with anonymous, keyless,
client-side requests.

---

## 5. Architecture

```
YouTube watch page
   │
   ├─ content script (content.js)
   │     - detects <video> element, video ID, title, channel
   │     - extracts/guesses artist + track name from the title
   │     - renders the lyrics overlay (Shadow DOM, isolated from YT's CSS)
   │     - listens to `timeupdate`, asks syncEngine for the active line
   │     - captures hotkeys for offset/anchor adjustment
   │     - reads/writes per-video sync data via storage.js
   │     - sends messages to background.js for any network requests
   │
   ├─ background service worker (background.js)
   │     - does all fetch() calls to LRCLIB / MusicBrainz
   │       (keeps CORS/host_permissions handling in one place,
   │        and avoids YouTube's page CSP interfering with fetches)
   │     - simple in-memory + chrome.storage cache of lyrics by track
   │     - responds to messages from content.js
   │
   ├─ popup (popup.html/js)
   │     - on/off toggle, quick settings (font size, opacity)
   │
   └─ options page (options.html/js)
         - manage saved per-video sync corrections (view/edit/clear)
         - general preferences
```

**Why fetches happen in the background worker, not the content script:**
content scripts run in the page's context and can hit CORS / CSP issues
calling third-party domains. The background service worker, with the right
`host_permissions` declared in `manifest.json`, can call external APIs
cleanly. Relay results to the content script via
`chrome.runtime.sendMessage` / `chrome.runtime.onMessage`.

---

## 6. Data Models

```ts
// A single lyric line, in seconds relative to "song time" (t=0 = song start)
interface LyricLine {
  time: number;   // seconds, e.g. 17.12
  text: string;
}

// A fetched/cached lyrics record
interface SyncedTrack {
  lrclibId: number;
  trackName: string;
  artistName: string;
  albumName?: string;
  duration: number;       // seconds, canonical track duration
  lines: LyricLine[];
}

// One manual correction point a user sets while watching
interface OffsetAnchor {
  videoTime: number;   // YouTube video.currentTime when this anchor was set
  lyricTime: number;   // the "song time" that should map to videoTime
}

// Persisted per YouTube video ID
interface VideoSyncProfile {
  videoId: string;
  lrclibId: number | null;
  globalOffsetSeconds: number;   // initial coarse offset (start-of-song delay)
  anchors: OffsetAnchor[];       // sorted by videoTime, for mid-song corrections
  lastUpdated: number;           // epoch ms
}
```

Storage key convention in `chrome.storage.local`:
`syncProfile:<videoId>` → `VideoSyncProfile`
`lyricsCache:<lrclibId>` → `SyncedTrack`

---

## 7. Sync Algorithm

Use a **step function**, not linear interpolation, as the default model:
a pause adds a fixed delay from that point in the video forward — it's a
jump, not a gradual drift. (Linear interpolation is listed as an optional
v2 mode for genuinely sped-up/slowed-down covers — see Section 10.)

```js
// anchors: OffsetAnchor[], sorted ascending by videoTime
// globalOffsetSeconds: number
// videoTime: current video.currentTime
function getSongTime(videoTime, anchors, globalOffsetSeconds) {
  // Find the latest anchor whose videoTime has already passed.
  let applicable = null;
  for (const a of anchors) {
    if (a.videoTime <= videoTime) applicable = a;
    else break;
  }

  if (!applicable) {
    // Before any anchor: fall back to the coarse global offset.
    return videoTime - globalOffsetSeconds;
  }

  const offset = applicable.videoTime - applicable.lyricTime;
  return videoTime - offset;
}

function getActiveLineIndex(songTime, lines) {
  // lines sorted ascending by `time`
  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time <= songTime) idx = i;
    else break;
  }
  return idx;
}
```

Call `getSongTime` then `getActiveLineIndex` on every `timeupdate` event
(throttle to ~4–10 times/sec, not every event — YouTube fires `timeupdate`
frequently).

---

## 8. Core Features & UX

### 8.1 Lyrics overlay
- Floating, draggable panel docked near the player by default
- Active line large/bold/highlighted; past lines dimmed; future lines
  faded; smooth auto-scroll to keep the active line centered
- Click any line to seek the video to that line's mapped video time
  (inverse of `getSongTime`)
- Render inside a **Shadow DOM** custom element so YouTube's site CSS
  can't bleed in or get overridden

### 8.2 Manual offset (coarse, "song starts late")
- Hotkey (e.g. `Alt+Shift+↑` / `Alt+Shift+↓`) nudges `globalOffsetSeconds`
  by ±0.25s while watching, with the lyrics line visibly reacting
  immediately
- Persisted automatically to `VideoSyncProfile` for that video ID

### 8.3 Anchors (fine, "there was a pause here")
- Hotkey (e.g. `Alt+Shift+A`) sets a new anchor: pairs the current
  `video.currentTime` with whichever lyric line is currently
  highlighted/selected
- Small UI affordance to nudge "which line is this anchor for" (e.g.
  arrow keys move the selection up/down one line before confirming)
- Anchors list is editable/removable from the options page
- New anchors auto-sort into the profile by `videoTime`

### 8.4 Per-video persistence
- All corrections keyed by YouTube video ID in `chrome.storage.local`
- Revisiting the same video instantly re-applies saved corrections

### 8.5 Settings
- Font size, panel opacity/background blur, panel position
- Toggle overlay visibility (also a keyboard shortcut)
- Clear sync data for current video / clear all

---

## 9. Build Phases (build and test in this order)

1. **Scaffold** — MV3 manifest, content script injects a placeholder
   "Lyrics" panel on `youtube.com/watch*` pages. Confirm it loads.
2. **Metadata extraction** — Parse the YouTube page title/channel into a
   best-guess `{ artistName, trackName }`. Log it to confirm reasonable
   accuracy across a few test videos (official MVs, lyric videos, live
   performances).
3. **LRCLIB integration** — Background worker calls LRCLIB's search
   endpoint with the guessed artist/track (and video duration as a
   sanity filter); content script renders the *unsynced* lyrics list
   first to confirm the fetch pipeline works end-to-end.
4. **Sync engine + live highlighting** — Implement `getSongTime` /
   `getActiveLineIndex`, wire to `timeupdate`, get the active line
   highlighting and auto-scroll working using `globalOffsetSeconds = 0`.
5. **Manual global offset** — Hotkeys to nudge `globalOffsetSeconds`,
   persisted per video ID.
6. **Anchors** — Implement anchor creation, the step-function lookup,
   and a simple list view to review/delete anchors.
7. **UI polish** — Shadow DOM isolation, draggable/resizable panel,
   dark theme matching YouTube, settings/options page, popup toggle.
8. **(Optional, v2)** — see Section 10.

---

## 10. Optional v2 Enhancements (not required for MVP)

- **Auto-detect intro silence**: use the Web Audio API
  (`createMediaElementSource` + `AnalyserNode`) on the video element to
  detect the first real audio onset in the first ~20–30s, and use it to
  auto-seed `globalOffsetSeconds`. Heuristic only — won't catch mid-song
  pauses.
- **Crowdsourced sync profiles**: once a user manually corrects a video,
  optionally share that `VideoSyncProfile` (keyed by video ID) to a small
  free backend (e.g. a Cloudflare Workers + KV free tier) so other users
  benefit. Needs explicit user opt-in and a basic abuse-resistance plan
  (e.g. only accept profiles after some minimum watch time).
- **Linear interpolation mode**: for covers/remixes with genuine tempo
  drift (not discrete pauses), interpolate the offset between two
  bracketing anchors instead of stepping. Make it a per-profile toggle,
  default off.
- **MusicBrainz duration cross-check**: when LRCLIB returns multiple
  candidate matches, use MusicBrainz's canonical duration to pick the
  best one.

---

## 11. Manifest V3 Notes

```json
{
  "manifest_version": 3,
  "permissions": ["storage", "scripting"],
  "host_permissions": [
    "https://www.youtube.com/*",
    "https://lrclib.net/*",
    "https://musicbrainz.org/*"
  ],
  "content_scripts": [
    {
      "matches": ["https://www.youtube.com/watch*"],
      "js": ["content.js"],
      "run_at": "document_idle"
    }
  ],
  "background": {
    "service_worker": "background.js"
  },
  "action": {
    "default_popup": "popup.html"
  }
}
```

YouTube is a single-page app — navigating between videos doesn't trigger
a full page reload. The content script must watch for URL/video-ID
changes (e.g. via a `MutationObserver` on the title element, or listening
for YouTube's internal `yt-navigate-finish` event) and re-run the
detection/fetch pipeline rather than relying on script re-injection.

---

## 12. Suggested File Structure

```
/extension
  manifest.json
  /background
    background.js
  /content
    content.js
    overlay.js
    styles.css
  /lib
    syncEngine.js
    lrclib.js
    musicbrainz.js
    titleParser.js
    storage.js
  /popup
    popup.html
    popup.js
  /options
    options.html
    options.js
  /icons
    icon16.png  icon48.png  icon128.png
```

---

## 13. Testing Notes

- Unit test `syncEngine.js` functions directly (pure functions, no DOM) —
  trivial to cover with Vitest/Jest.
- Manually test against a deliberately varied set of video types:
  official audio uploads (often have label-intro silence), lyric videos
  (often already close to in-sync), live performance videos (unpredictable
  pauses/crowd noise), and a song with a spoken intro before the track
  starts.

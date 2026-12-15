# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A Chrome Manifest V3 extension that adds Spotify-style time-synced lyrics to YouTube Music (`music.youtube.com`), using synced LRC lyrics from LRCLIB (`lrclib.net`). Plain JavaScript, no build step, no dependencies, no package.json. A toolbar popup lets the user change the lyrics' font size and family.

## Running

- Load it with `chrome://extensions` → Developer mode → "Load unpacked" → select this directory. After edits, click reload on the extension card and refresh the YT Music tab (service worker changes need the extension reload; content script/CSS changes also need the page refresh).
- Tests: `node --test` (no arguments; it finds `tests/*.test.js`). `node --test tests/` does not work on Node 22. Only the pure modules are unit-tested.
- `lrc.js` and `settings.js` are pure and export via `module.exports` when present, so they can be exercised from Node without a browser:
  `node -e "const {parseLRC,findActiveLine}=require('./lrc.js'); console.log(parseLRC('[00:01.50]hi'))"`

## Architecture

Wired together in `manifest.json`:

- **`background.js` (service worker)** does all network calls, because the content script on music.youtube.com is subject to that page's CORS/CSP. It answers `{type: 'fetchLyrics', track}` messages and returns `{synced, source}` or `{synced: null}` (or `{error}`). Lookup strategy: exact `/api/get` (title, artist, album, duration) first; if no synced lyrics, fall back to `/api/search` with a cleaned title (strips "feat.", "official", etc.) and first artist only, choosing the result with synced lyrics whose duration is closest and within 5s.
- **`settings.js`** and **`lrc.js`** are loaded as content scripts *before* `content.js` (in that order) and share its global scope, so their functions are globals there. `lrc.js`: Handles multiple timestamps per line and the `[offset:ms]` tag.
- **`content.js`** (IIFE, single `state` object) does three things:
  1. **Track detection**: `checkTrack` runs every 1s and on `loadedmetadata` (captured at document level). It reads `navigator.mediaSession.metadata`, falling back to the player bar DOM. Track identity is `"title|artist"`. The title can change before the new media loads, while `video.duration` is still the old track's, and a wrong duration makes LRCLIB miss. So a new title is only looked up once `video.currentSrc` has changed, or after `SRC_WAIT_MS`. Responses are cached per tab by `title|artist|duration` (errors are not cached), and a stale response is dropped if the track changed during the fetch.
  2. **Mounting**: `setStatus` (`idle`/`loading`/`ready`/`none`) is the single place that changes what the panel shows. `mount()` only attaches the panel next to YT Music's static lyrics shelf. Don't fall back to `#tab-renderer`: it also holds "Up next"/"Related", so the panel would leak into them. The `ytsl-host` class on the shelf's parent hides the native shelf via CSS; status `none` removes the panel so the static lyrics show again. YT Music is an SPA that re-renders the tab, so a `MutationObserver` re-mounts, but it returns early while the panel is attached and coalesces the rest to one `mount()` per frame (the page mutates constantly).
  3. **Display settings**: `applySettings` sets `--ytsl-font-size` / `--ytsl-font-family` on `<html>` (so they apply before the panel mounts), which `styles.css` reads. It runs on load from `chrome.storage.sync` and on every `storage.onChanged`, from either area.
  4. **Sync loop**: a `requestAnimationFrame` loop finds the active line for `video.currentTime + LEAD` (0.25s early on purpose), toggles `active`/`past` classes only when the index changes, and smooth-scrolls the active line to ~35% of panel height. Wheel/touch input pauses auto-scroll for 3s; clicking a line seeks the video.

- **Popup** (`popup.html/js/css`, `action.default_popup`): a size slider and a font `<select>`. It also loads `settings.js`, which owns the defaults, the allowed range (14–40px) and font list, and `normalizeSettings` (clamps and falls back on bad stored values). Settings live under the key `ytslSettings`. `chrome.storage.sync` allows ~120 writes/min, so the popup writes `local` immediately (the page updates live from it) and `sync` 600ms after the last change, flushing on `pagehide`. Don't write `sync` per slider `input` or `change`: the keyboard fires `change` on every press. `sync` is the source of truth on load, and `local` only drives live updates.

## Things to know

- The DOM selectors in `getTrack()` and `mount()` (`ytmusic-description-shelf-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]`, `ytmusic-player-page #tab-renderer`, `ytmusic-player-bar .title/.byline`) are YT Music internals and the most likely thing to break.
- All injected classes use the `ytsl-` prefix. `.ytsl-panel` must stay `position: relative` because the scroll math uses `line.offsetTop`; it is `box-sizing: border-box` so the padding stays inside its `70vh`. The small top padding only clears the mask's fade, so a song starts with its first lines rather than a gap (early lines sit above the focus point, like Spotify), and the large bottom padding lets the last lines reach the focus point.
- Figtree is bundled in `fonts/` (bold 700 only, latin + latin-ext, from Fontsource, licensed under the OFL in `fonts/OFL.txt`). It's declared twice: in `styles.css` via `chrome-extension://__MSG_@@extension_id__/fonts/…` (the files must stay in `web_accessible_resources` for music.youtube.com) and in `popup.css` with relative URLs. Adding another bundled font means repeating all three.
- The only host permission is `https://lrclib.net/*`; adding another lyrics source means updating `host_permissions` too.

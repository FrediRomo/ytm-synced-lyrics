# Lyrics font & size popup — design

**Why:** lyrics are too big on the user's screen; they want to adjust size (primarily) and font from the extension's toolbar icon, live.

**Goals:** size slider + font picker in a toolbar popup; changes apply live to an open YT Music tab; settings persist.
**Non-goals:** arbitrary installed fonts, colors, weight, in-page controls.

## Approaches
- **Toolbar popup + `chrome.storage.sync` (picked):** what the user asked for; sync keeps the setting across their signed-in Chromes at no cost.
- In-panel A−/A+ buttons: quicker to reach but not what was asked.
- `chrome.storage.local`: works, but no cross-device sync.

## Design
- `popup.html` / `popup.js` / `popup.css` registered as `action.default_popup`; `storage` permission added.
- Popup (~260px, dark): size slider 14–40px step 1, default 28 (shows value); font `<select>` with YouTube Sans (default), Roboto, Arial, Georgia, Verdana, Trebuchet MS, Courier New, each option in its own font; Reset button.
- Settings `{ fontSize: number, fontFamily: string }` in `chrome.storage.sync`; ~~writes on slider `input` (live)~~ **Changed during build:** `sync` allows ~120 writes/min, so the popup writes `chrome.storage.local` immediately (live) and `sync` 600ms after the last change (flushed on popup close); the content script applies changes from either area and loads from `sync`.
- `styles.css`: `.ytsl-line` uses `--ytsl-font-size` / `--ytsl-font-family` with current values as fallbacks; line gap becomes `0.5em`.
- `content.js`: reads settings on load, applies them as CSS variables on `document.documentElement`, and re-applies on `chrome.storage.onChanged`.

**Left to the builder:** popup styling details.

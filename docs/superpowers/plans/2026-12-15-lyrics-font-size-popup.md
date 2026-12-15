# Lyrics Font & Size Popup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A toolbar popup with a size slider and font picker that restyles the lyrics live and persists the choice.

**Architecture:** A shared `settings.js` (defaults, font list, `normalizeSettings`) is loaded by both the popup and the content script. The popup writes settings to `chrome.storage`; the content script applies them as CSS variables on `<html>` and re-applies on `storage.onChanged`.

**Tech Stack:** Plain JS, Chrome MV3 (`action.default_popup`, `chrome.storage`), `node --test` for pure logic. No build step, no dependencies.

**Spec:** `docs/superpowers/specs/2026-12-15-lyrics-font-size-popup-design.md`

## Global Constraints

- Size slider: 14–40px, step 1, default 28.
- Fonts (in order): YouTube Sans (default), Roboto, Arial, Georgia, Verdana, Trebuchet MS, Courier New.
- Settings shape `{ fontSize: number, fontFamily: string }`; key `ytslSettings`.
- Weight and colors unchanged; line gap becomes `0.5em`.
- Not a git repo: skip commit steps.

**Deviation from spec (quota):** `chrome.storage.sync` allows ~120 writes/min, and writing on every slider `input` would exceed it while dragging. So the popup writes `chrome.storage.local` on `input` (live, no quota) and `chrome.storage.sync` on `change` (release). The content script loads from `sync` and applies `onChanged` from both areas.

## Review Focus

1. Stored values out of range or unknown font (old version, hand-edited, sync from elsewhere) → clamp size to 14–40 and fall back to YouTube Sans. *(Task 1 test)*
2. Dragging the slider quickly → no `MAX_WRITE_OPERATIONS_PER_MINUTE` errors. *(the local/sync split above; Task 2 manual check)*
3. Settings changed while lyrics aren't mounted yet → applied when the panel appears. *(variables live on `<html>`, not the panel; Task 1 browser check)*
4. Reset → back to 28px and YouTube Sans in the popup and on the page. *(Task 2 check)*
5. Missing or empty storage on first install → defaults, no errors. *(Task 1 test: `normalizeSettings(undefined)`)*

---

### Task 1: Settings module + applying them to the lyrics

**Files:**
- Create: `settings.js`, `tests/settings.test.js`
- Modify: `manifest.json` (add `"permissions": ["storage"]`; content_scripts js → `["settings.js", "lrc.js", "content.js"]`)
- Modify: `styles.css` (`.ytsl-line` font/margin)
- Modify: `content.js` (apply + listen)

**Interfaces:**
- Produces (globals in `settings.js`, also `module.exports` when `module` exists, like `lrc.js`):
  - `YTSL_DEFAULTS = { fontSize: 28, fontFamily: 'YouTube Sans' }`
  - `YTSL_FONTS: string[]` (the seven names, in order)
  - `YTSL_SIZE = { min: 14, max: 40 }`
  - `YTSL_KEY = 'ytslSettings'`
  - `normalizeSettings(raw: any) -> { fontSize: number, fontFamily: string }`
  - `fontStack(name: string) -> string` returns a CSS font-family value: quoted name + `, Roboto, sans-serif` (Courier New → `, monospace`)

- [ ] **Step 1: Write `tests/settings.test.js`** (`node:test` + `node:assert`):
  - `normalizeSettings(undefined)` and `({})` deep-equal `YTSL_DEFAULTS`
  - `normalizeSettings({ fontSize: 5 }).fontSize === 14`; `{ fontSize: 99 }` → `40`; `{ fontSize: '22' }` → `22`; `{ fontSize: 'abc' }` → `28`; `{ fontSize: 21.6 }` → `22`
  - `normalizeSettings({ fontFamily: 'Comic Sans' }).fontFamily === 'YouTube Sans'`; `'Georgia'` kept
  - `fontStack('Georgia') === '"Georgia", Roboto, sans-serif'`; `fontStack('Courier New')` ends with `monospace`
- [ ] **Step 2:** Run `node --test tests/` → FAIL (cannot find `../settings.js`)
- [ ] **Step 3:** Implement `settings.js` per Interfaces.
- [ ] **Step 4:** Run `node --test tests/` → all pass.
- [ ] **Step 5: CSS.** In `.ytsl-line`: `font-weight: 700; line-height: 1.35; font-size: var(--ytsl-font-size, 28px); font-family: var(--ytsl-font-family, "YouTube Sans", Roboto, sans-serif); margin: 0 0 0.5em;` (replace the `font:` shorthand).
- [ ] **Step 6: content.js.** Add `applySettings(raw)`: normalize, then set `--ytsl-font-size` (`${n}px`) and `--ytsl-font-family` (`fontStack`) on `document.documentElement.style`. On startup call `chrome.storage.sync.get(YTSL_KEY)`; add a `chrome.storage.onChanged` listener (any area) that applies `changes[YTSL_KEY].newValue` when present.
- [ ] **Step 7: Browser check** (mock harness in the scratchpad, injecting `settings.js` before `lrc.js` and stubbing `chrome.storage` with `get` returning `{ytslSettings:{fontSize:18,fontFamily:'Georgia'}}`): before lyrics mount the variables are already on `<html>`; after mount, `getComputedStyle(.ytsl-line).fontSize === '18px'` and the family starts with `Georgia`; firing the stubbed onChanged with `{fontSize:32}` → `32px`, and auto-scroll still puts the active line at ~0.35 of the panel height.

### Task 2: Popup

**Files:**
- Create: `popup.html`, `popup.css`, `popup.js`
- Modify: `manifest.json` (`"action": { "default_popup": "popup.html", "default_title": "Lyrics settings" }`)

**Interfaces:**
- Consumes: everything from `settings.js` (loaded via `<script src="settings.js">` before `popup.js`).

- [ ] **Step 1: `popup.html`**: `<input type="range" id="size">` with min/max/step set from `YTSL_SIZE` in JS, a `<output id="sizeVal">` showing e.g. `24px`, `<select id="font">` filled from `YTSL_FONTS` with each `<option style="font-family: fontStack(name)">`, and `<button id="reset">Reset</button>`. Labels "Lyrics size" and "Font".
- [ ] **Step 2: `popup.css`**: ~260px wide, dark background `#212121`, text `#fff`, Roboto; native controls with `accent-color: #fff`.
- [ ] **Step 3: `popup.js`**: on load, read `sync` → `normalizeSettings` → fill controls. Slider `input` → update `sizeVal` + `chrome.storage.local.set`. Slider `change` and select `change` → `chrome.storage.sync.set` (and `local` for the select). Reset → set controls to `YTSL_DEFAULTS` and write both areas.
- [ ] **Step 4: Check** by opening `popup.html` in the mock harness with `chrome.storage` stubbed to record writes: dragging through 20 values produces 20 `local` writes and 1 `sync` write; Reset writes `{fontSize:28, fontFamily:'YouTube Sans'}` and shows `28px`; an unknown stored font shows YouTube Sans selected.
- [ ] **Step 5: Manual check on the real extension** (user): reload the extension, open YT Music lyrics, drag the slider → lyrics resize live; reopen the popup → the value is kept.

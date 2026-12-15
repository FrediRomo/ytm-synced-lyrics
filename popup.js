const sizeEl = document.getElementById('size');
const sizeVal = document.getElementById('sizeVal');
const fontEl = document.getElementById('font');

sizeEl.min = YTSL_SIZE.min;
sizeEl.max = YTSL_SIZE.max;
sizeEl.step = 1;
for (const name of YTSL_FONTS) {
  const opt = new Option(name, name);
  opt.style.fontFamily = fontStack(name);
  fontEl.add(opt);
}

function show(s) {
  sizeEl.value = s.fontSize;
  sizeVal.textContent = `${s.fontSize}px`;
  fontEl.value = s.fontFamily;
  fontEl.style.fontFamily = fontStack(s.fontFamily);
}
const current = () => normalizeSettings({ fontSize: sizeEl.value, fontFamily: fontEl.value });

// storage.sync allows ~120 writes/min (1800/h). Every change goes to `local` right away (the
// content script applies changes from either area, so the page updates live), and to `sync`
// SYNC_DELAY_MS after the last change. That caps sync writes at ~100/min however fast the slider
// is dragged or arrow-keyed (keyboard fires `change` per press, so `change` can't be used).
// Closing the popup flushes a pending write so the value isn't lost.
const SYNC_DELAY_MS = 600;
let pending = null, timer = 0;

function flushSync() {
  clearTimeout(timer);
  if (!pending) return;
  chrome.storage.sync.set({ [YTSL_KEY]: pending })
    .catch((e) => console.warn('Lyrics settings: sync save failed', e));
  pending = null;
}
function save(s) {
  chrome.storage.local.set({ [YTSL_KEY]: s });
  pending = s;
  clearTimeout(timer);
  timer = setTimeout(flushSync, SYNC_DELAY_MS);
}
window.addEventListener('pagehide', flushSync);

sizeEl.addEventListener('input', () => { const s = current(); show(s); save(s); });
fontEl.addEventListener('change', () => { const s = current(); show(s); save(s); });
document.getElementById('reset').addEventListener('click', () => { show(YTSL_DEFAULTS); save({ ...YTSL_DEFAULTS }); });

chrome.storage.sync.get(YTSL_KEY).then((r) => show(normalizeSettings(r[YTSL_KEY])));

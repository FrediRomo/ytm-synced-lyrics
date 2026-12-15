// Parses LRC text into [{ time: seconds, text }] sorted by time.
// Handles multiple timestamps per line ("[00:12.00][01:30.50]Chorus") and the [offset:ms] tag.
function parseLRC(lrc) {
  const lines = [];
  let offset = 0;
  const stamp = /\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g;

  for (const raw of lrc.split(/\r?\n/)) {
    const off = raw.match(/^\[offset:\s*([+-]?\d+)\]/i);
    if (off) { offset = Number(off[1]) / 1000; continue; }

    const times = [...raw.matchAll(stamp)];
    if (!times.length) continue;
    const text = raw.replace(stamp, '').trim();
    for (const [, m, s] of times) {
      lines.push({ time: Number(m) * 60 + Number(s.replace(':', '.')), text });
    }
  }
  // LRC's offset tag: positive means lyrics appear earlier
  return lines.map((l) => ({ ...l, time: Math.max(0, l.time - offset) }))
              .sort((a, b) => a.time - b.time);
}

// Index of the last line whose time <= t (binary search), or -1 before the first line.
function findActiveLine(lines, t) {
  let lo = 0, hi = lines.length - 1, ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].time <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return ans;
}

if (typeof module !== 'undefined') module.exports = { parseLRC, findActiveLine };

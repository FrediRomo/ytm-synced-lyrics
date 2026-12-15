// Network requests live here: the service worker isn't bound by music.youtube.com's CORS/CSP.
const API = 'https://lrclib.net/api';

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== 'fetchLyrics') return;
  fetchLyrics(msg.track)
    .then(sendResponse)
    .catch((e) => sendResponse({ error: String(e) }));
  return true; // keep the channel open for the async response
});

// "Lovers on the Sun (feat. Sam Martin)" -> "Lovers on the Sun"
function cleanTitle(t) {
  return t
    .replace(/\s*[\(\[](feat\.?|ft\.?|with|official|lyric|audio|video|remaster)[^\)\]]*[\)\]]/gi, '')
    .trim();
}
const firstArtist = (a) => a.split(/\s*(?:,|&|feat\.?|ft\.?|x|and)\s+/i)[0].trim();

async function getJSON(url) {
  const r = await fetch(url);
  return r.ok ? r.json() : null;
}

async function fetchLyrics({ title, artist, album, duration }) {
  // 1) Exact lookup (LRCLIB matches duration within ~2s)
  const exact = new URLSearchParams({
    track_name: title,
    artist_name: artist,
    duration: String(Math.round(duration)),
  });
  if (album) exact.set('album_name', album);
  const hit = await getJSON(`${API}/get?${exact}`);
  if (hit?.syncedLyrics) return { synced: hit.syncedLyrics, source: 'lrclib' };

  // 2) Fuzzy search with a cleaned title, pick the closest duration that has synced lyrics
  const q = new URLSearchParams({ track_name: cleanTitle(title), artist_name: firstArtist(artist) });
  const results = (await getJSON(`${API}/search?${q}`)) || [];
  const best = results
    .filter((r) => r.syncedLyrics && Math.abs(r.duration - duration) <= 5)
    .sort((a, b) => Math.abs(a.duration - duration) - Math.abs(b.duration - duration))[0];
  if (best) return { synced: best.syncedLyrics, source: 'lrclib-search' };

  return { synced: null };
}

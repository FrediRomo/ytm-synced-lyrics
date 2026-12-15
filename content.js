(() => {
  const LEAD = 0.25;         // seconds: highlight slightly early so it feels in sync, like Spotify
  const SRC_WAIT_MS = 3000;  // max wait for new media after the title changes (see checkTrack)
  const CACHE_MAX = 200;
  // YT Music internal: the static lyrics shelf in the Lyrics tab. Adjust if YT Music changes.
  const SHELF = 'ytmusic-description-shelf-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]';

  const state = {
    key: null,          // "title|artist" of the track whose lyrics are loaded/loading
    src: null,          // video.currentSrc when that lookup started
    pendingKey: null,   // new title seen, but its media hasn't loaded yet
    pendingSince: 0,
    status: 'idle',     // idle | loading | ready | none
    lines: [],          // parsed synced lines
    panel: null,        // our lyrics element
    lineEls: [],
    active: -2,
    userScrollUntil: 0, // pause auto-scroll briefly after the user scrolls
  };
  const cache = new Map(); // "title|artist|duration" -> lookup response (lives as long as the tab)

  const $ = (sel) => document.querySelector(sel);
  const getVideo = () => $('video');

  // Track info: prefer Media Session (YT Music sets it), fall back to the player bar.
  function getTrack() {
    const m = navigator.mediaSession?.metadata;
    if (m?.title) return { title: m.title, artist: m.artist || '', album: m.album || '' };
    const title = $('ytmusic-player-bar .title')?.textContent?.trim();
    const byline = $('ytmusic-player-bar .byline')?.textContent?.trim();
    if (!title) return null;
    return { title, artist: (byline || '').split('•')[0].trim(), album: '' };
  }

  // ---------- rendering ----------
  function buildPanel() {
    const panel = document.createElement('div');
    panel.className = 'ytsl-panel';
    panel.addEventListener('wheel', () => (state.userScrollUntil = performance.now() + 3000), { passive: true });
    panel.addEventListener('touchmove', () => (state.userScrollUntil = performance.now() + 3000), { passive: true });
    panel.addEventListener('click', (e) => {
      const el = e.target.closest('.ytsl-line');
      const v = getVideo();
      if (!el || !v) return;
      v.currentTime = Number(el.dataset.time);
      state.userScrollUntil = 0;
    });
    return panel;
  }

  function renderLines() {
    state.lineEls = state.lines.map((l) => {
      const el = document.createElement('div');
      el.className = 'ytsl-line';
      el.dataset.time = l.time;
      el.textContent = l.text || '♪';
      return el;
    });
    state.panel.replaceChildren(...state.lineEls);
    state.active = -2;
  }

  function renderMessage(msg) {
    state.panel.replaceChildren(Object.assign(document.createElement('div'), { className: 'ytsl-msg', textContent: msg }));
    state.lineEls = [];
  }

  // Single place that changes what the panel shows; panel content survives detach/re-attach.
  function setStatus(status) {
    state.status = status;
    if (status === 'none') return unmount(); // no synced lyrics: show YT Music's static ones again
    if (!state.panel) state.panel = buildPanel();
    if (status === 'loading') renderMessage('Loading lyrics…');
    else renderLines();
    mount();
  }

  // Mount next to YT Music's static lyrics shelf (CSS hides the shelf). Only there: the shared
  // tab container also holds "Up next"/"Related", so falling back to it leaks the panel into them.
  function mount() {
    if (!state.panel || state.status === 'idle' || state.status === 'none') return;
    if (state.panel.isConnected) return;
    const host = $(SHELF)?.parentElement;
    if (!host) return;
    host.classList.add('ytsl-host');
    host.prepend(state.panel);
    state.active = -2; // re-attached panels start at scrollTop 0: force a re-scroll on next tick
  }

  function unmount() {
    state.panel?.parentElement?.classList.remove('ytsl-host');
    state.panel?.remove();
  }

  // ---------- sync loop ----------
  function tick() {
    requestAnimationFrame(tick);
    const v = getVideo();
    if (!v || !state.lineEls.length || !state.panel?.isConnected) return;

    const idx = findActiveLine(state.lines, v.currentTime + LEAD);
    if (idx === state.active) return;
    state.active = idx;

    state.lineEls.forEach((el, i) => {
      el.classList.toggle('active', i === idx);
      el.classList.toggle('past', i < idx);
    });

    if (idx >= 0 && performance.now() > state.userScrollUntil) {
      const el = state.lineEls[idx];
      const p = state.panel;
      p.scrollTo({ top: el.offsetTop - p.clientHeight * 0.35, behavior: 'smooth' });
    }
  }
  requestAnimationFrame(tick);

  // ---------- display settings (from the popup) ----------
  // Set on <html> rather than the panel so they're already in place when the panel mounts.
  function applySettings(raw) {
    const s = normalizeSettings(raw);
    const root = document.documentElement.style;
    root.setProperty('--ytsl-font-size', `${s.fontSize}px`);
    root.setProperty('--ytsl-font-family', fontStack(s.fontFamily));
    state.active = -2; // line positions changed: re-scroll to the active line on the next tick
  }
  chrome.storage.sync.get(YTSL_KEY).then((r) => applySettings(r[YTSL_KEY]));
  // The popup writes `local` while the slider is dragged (live) and `sync` on release.
  chrome.storage.onChanged.addListener((changes) => {
    if (changes[YTSL_KEY]?.newValue) applySettings(changes[YTSL_KEY].newValue);
  });

  // ---------- track changes ----------
  async function checkTrack() {
    const t = getTrack();
    const v = getVideo();
    if (!t || !v) return;
    const key = `${t.title}|${t.artist}`;
    if (key === state.key) return;

    // Media Session can switch to the new title before the new media loads, while v.duration
    // is still the previous track's. A wrong duration makes LRCLIB miss, so wait for the media
    // source to change (giving up after SRC_WAIT_MS in case YT Music ever reuses the source).
    if (state.pendingKey !== key) {
      state.pendingKey = key;
      state.pendingSince = performance.now();
    }
    const srcChanged = v.currentSrc !== state.src;
    if (!srcChanged && performance.now() - state.pendingSince < SRC_WAIT_MS) return;
    if (!isFinite(v.duration) || v.duration === 0) return;

    state.key = key;
    state.src = v.currentSrc;
    state.pendingKey = null;
    state.lines = [];
    setStatus('loading');

    const cacheKey = `${key}|${Math.round(v.duration)}`;
    let res = cache.get(cacheKey);
    if (!res) {
      res = await chrome.runtime.sendMessage({ type: 'fetchLyrics', track: { ...t, duration: v.duration } });
      if (res && !res.error) {
        cache.set(cacheKey, res);
        if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value); // drop oldest
      }
    }
    if (state.key !== key) return; // user skipped while we were fetching

    if (res?.synced) {
      state.lines = parseLRC(res.synced);
      setStatus('ready');
    } else {
      setStatus('none');
    }
  }

  setInterval(checkTrack, 1000);
  // Media events don't bubble, but they can be caught in the capture phase: react as soon as new media loads.
  document.addEventListener('loadedmetadata', checkTrack, true);

  // YT Music is a SPA: re-mount whenever the Lyrics tab is (re)rendered. The page mutates constantly,
  // so do nothing while the panel is attached and coalesce the rest to one mount() per frame.
  let mountQueued = false;
  new MutationObserver(() => {
    if (mountQueued || !state.panel || state.panel.isConnected) return;
    if (state.status !== 'loading' && state.status !== 'ready') return;
    mountQueued = true;
    requestAnimationFrame(() => { mountQueued = false; mount(); });
  }).observe(document.body, { childList: true, subtree: true });
})();

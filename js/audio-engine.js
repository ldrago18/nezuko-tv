/* ==========================================================================
   चिमणी · NEZUKO'S MIDNIGHT RADIO — Persistent Audio + Live Playlist Sync (v15)
   Fixes stale song names during native YouTube playlist playback by reading
   yt.getVideoData() + yt.getPlaylist() + yt.getPlaylistIndex() live.
   ========================================================================== */
window.NMR = window.NMR || {};
NMR.audio = (function () {
  let yt = null, ready = false, apiFailed = false;
  let currentTrack = null, nativePlaylistActive = false, activePlaylistId = "";
  let volume = NMR.storage.getVolume();
  let callbacks = {};
  let pendingLoad = null;
  let plPollTimer = null, plPollTries = 0;
  let lastReportedVid = "";
  let apiWaiters = [];
  let apiLoaded = false;

  function parseYouTubeId(input) {
    if (!input) return null;
    const t = input.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(t)) return t;
    try {
      const u = new URL(t);
      if (u.hostname.includes("youtu.be")) {
        const s = u.pathname.replace(/^[/]/, "").split("/")[0];
        return /^[a-zA-Z0-9_-]{11}$/.test(s) ? s : null;
      }
      const v = u.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const m = u.pathname.match(/[/](?:embed|shorts|live)[/]([a-zA-Z0-9_-]{11})/);
      return m ? m[1] : null;
    } catch { return null; }
  }

  async function lookupOEmbed(vid) {
    try {
      const r = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${encodeURIComponent(vid)}&format=json`);
      if (!r.ok) return null;
      const d = await r.json();
      return { title: d.title || "", artist: d.author_name || "" };
    } catch { return null; }
  }

  function readLiveVideoInfo() {
    if (!ready || !yt || typeof yt.getVideoData !== "function") return null;
    try {
      const vd = yt.getVideoData();
      if (!vd || !vd.video_id) return null;
      const pIdx = (typeof yt.getPlaylistIndex === "function") ? yt.getPlaylistIndex() : -1;
      return {
        id: vd.video_id,
        title: (vd.title || "").trim(),
        artist: (vd.author || "").trim(),
        playlistIndex: (typeof pIdx === "number" && pIdx >= 0) ? pIdx : 0,
        playlistId: activePlaylistId || ""
      };
    } catch { return null; }
  }

  function readPlaylistIds() {
    if (!ready || !yt || typeof yt.getPlaylist !== "function") return null;
    try {
      const arr = yt.getPlaylist();
      return (Array.isArray(arr) && arr.length > 0) ? arr.slice() : null;
    } catch { return null; }
  }

  function stopPlaylistPoll() {
    if (plPollTimer) { clearInterval(plPollTimer); plPollTimer = null; }
  }

  function reportLivePlaylistState() {
    if (!nativePlaylistActive) return;
    const ids = readPlaylistIds();
    if (ids && ids.length) {
      callbacks.onPlaylistIds && callbacks.onPlaylistIds(activePlaylistId, ids);
    }
    const vd = readLiveVideoInfo();
    if (vd && vd.id) {
      const changed = vd.id !== lastReportedVid;
      if (vd.title || changed) {
        lastReportedVid = vd.id;
        currentTrack = {
          id: vd.id,
          title: vd.title || (currentTrack && currentTrack.id === vd.id ? currentTrack.title : ""),
          artist: vd.artist || (currentTrack && currentTrack.id === vd.id ? currentTrack.artist : ""),
          start: 0,
          end: 0,
          playlistId: activePlaylistId,
          playlistIndex: vd.playlistIndex
        };
        callbacks.onVideoInfo && callbacks.onVideoInfo(vd);
      }
    }
  }

  function startPlaylistPoll() {
    stopPlaylistPoll();
    plPollTries = 0;
    plPollTimer = setInterval(() => {
      plPollTries++;
      reportLivePlaylistState();
      const hasIds = Boolean(readPlaylistIds());
      const vd = readLiveVideoInfo();
      if (hasIds && vd && vd.title && plPollTries >= 2) {
        stopPlaylistPoll();
      } else if (plPollTries >= 12) {
        stopPlaylistPoll();
        if (!hasIds && nativePlaylistActive) {
          callbacks.onPlaylistEmpty && callbacks.onPlaylistEmpty(activePlaylistId);
        }
      }
    }, 650);
  }

  function initYouTube(cb, initialVideoId, initialStartSec) {
    callbacks = cb || {};
    const timer = setTimeout(() => {
      if (!ready) { apiFailed = true; callbacks.onStatus && callbacks.onStatus("Connect to stream music"); }
    }, 9000);
    const prevReady = window.onYouTubeIframeAPIReady;
    const apiFn = function () {
      apiLoaded = true;
      clearTimeout(timer);
      if (typeof prevReady === "function" && prevReady !== apiFn) { try { prevReady(); } catch {} }
      while (apiWaiters.length) { const fn = apiWaiters.shift(); try { fn(); } catch {} }
      const pv = { playsinline: 1, controls: 1, rel: 0, modestbranding: 1, iv_load_policy: 3 };
      if (location.origin && location.origin !== "null") pv.origin = location.origin;
      if (initialStartSec && initialStartSec > 1) pv.start = Math.floor(initialStartSec);
      yt = new YT.Player("ytPlayer", {
        host: "https://www.youtube-nocookie.com",
        width: "100%", height: "100%",
        videoId: initialVideoId || window.NMR_CONFIG.defaultVideoId || "lIk5ZBlIByo",
        playerVars: pv,
        events: {
          onReady: () => {
            ready = true;
            yt.setVolume(volume);
            if (pendingLoad) {
              const p = pendingLoad; pendingLoad = null;
              if (p.isPlaylist) loadPlaylist(p.playlistId, p.index, p.cueOnly);
              else if (p.cueOnly) cueTrack(p.track, p.offsetSec);
              else loadTrack(p.track, p.offsetSec);
            }
            callbacks.onReady && callbacks.onReady();
          },
          onStateChange: (e) => {
            if (nativePlaylistActive) reportLivePlaylistState();
            if (e.data === 1) {
              callbacks.onPlayState && callbacks.onPlayState(true);
              if (nativePlaylistActive) reportLivePlaylistState();
            } else if (e.data === 2 || e.data === -1 || e.data === 5) {
              callbacks.onPlayState && callbacks.onPlayState(false);
              if (nativePlaylistActive && e.data === 5) reportLivePlaylistState();
            } else if (e.data === 3) {
              callbacks.onStatus && callbacks.onStatus("Loading…");
              if (nativePlaylistActive) reportLivePlaylistState();
            } else if (e.data === 0) {
              callbacks.onPlayState && callbacks.onPlayState(false);
              if (!nativePlaylistActive) callbacks.onEnded && callbacks.onEnded();
            }
          },
          onError: (e) => {
            const msgs = {
              2: "Invalid video link",
              5: "Player error — skipping",
              100: "Song unavailable — skipping",
              101: "Owner blocked embed — skipping",
              150: "Owner blocked embed — skipping"
            };
            callbacks.onError && callbacks.onError(msgs[e.data] || "Unavailable — skipping", e.data);
          }
        }
      });
    };
    window.onYouTubeIframeAPIReady = apiFn;
    if (window.YT && window.YT.Player) apiFn();
    else {
      const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api";
      s.onerror = () => { clearTimeout(timer); apiFailed = true; callbacks.onStatus && callbacks.onStatus("Offline — check connection"); };
      document.head.appendChild(s);
    }
  }

  function loadTrack(t, offsetSec) {
    stopPlaylistPoll();
    nativePlaylistActive = false; activePlaylistId = ""; lastReportedVid = "";
    currentTrack = t;
    if (!ready || !yt) {
      pendingLoad = { track: t, offsetSec: offsetSec || 0, cueOnly: false, isPlaylist: false };
      callbacks.onStatus && callbacks.onStatus(apiFailed ? "Offline" : "Connecting…");
      return false;
    }
    callbacks.onStatus && callbacks.onStatus("Loading…");
    const startSec = Math.max(0, (Number(t.start) || 0) + (Number(offsetSec) || 0));
    if (startSec > 0 || t.end) {
      yt.loadVideoById({ videoId: t.id, startSeconds: startSec, endSeconds: Number(t.end) || undefined });
    } else {
      yt.loadVideoById(t.id);
    }
    return true;
  }

  function cueTrack(t, offsetSec) {
    stopPlaylistPoll();
    nativePlaylistActive = false; activePlaylistId = ""; lastReportedVid = "";
    currentTrack = t;
    if (!ready || !yt) {
      pendingLoad = { track: t, offsetSec: offsetSec || 0, cueOnly: true, isPlaylist: false };
      return false;
    }
    const startSec = Math.max(0, (Number(t.start) || 0) + (Number(offsetSec) || 0));
    yt.cueVideoById({ videoId: t.id, startSeconds: startSec, endSeconds: Number(t.end) || undefined });
    return true;
  }

  function loadPlaylist(pid, startIndex, cueOnly) {
    nativePlaylistActive = true;
    activePlaylistId = pid;
    lastReportedVid = "";
    const idx = Math.max(0, Number(startIndex) || 0);
    currentTrack = { title: "", artist: "", id: "", playlistId: pid, playlistIndex: idx, start: 0, end: 0 };
    if (!ready || !yt) {
      pendingLoad = { playlistId: pid, index: idx, cueOnly: Boolean(cueOnly), isPlaylist: true };
      callbacks.onStatus && callbacks.onStatus(apiFailed ? "Offline" : "Connecting…");
      return false;
    }
    if (cueOnly) {
      yt.cuePlaylist({ list: pid, listType: "playlist", index: idx });
    } else {
      yt.loadPlaylist({ list: pid, listType: "playlist", index: idx });
    }
    startPlaylistPoll();
    return true;
  }

  function playPlaylistIndex(idx) {
    if (!ready || !yt || !nativePlaylistActive) return false;
    try {
      yt.playVideoAt(Math.max(0, Number(idx) || 0));
      startPlaylistPoll();
      return true;
    } catch { return false; }
  }

  function getProgress() {
    if (!ready || !yt || typeof yt.getCurrentTime !== "function") return { pos: 0, dur: 0, frac: 0 };
    const ap = yt.getCurrentTime() || 0, ad = yt.getDuration() || 0;
    if (currentTrack && currentTrack.end > currentTrack.start) {
      const rd = currentTrack.end - currentTrack.start;
      const rp = Math.max(0, Math.min(rd, ap - currentTrack.start));
      return { pos: rp, dur: rd, frac: rd > 0 ? rp / rd : 0 };
    }
    return { pos: ap, dur: ad, frac: ad > 0 ? ap / ad : 0 };
  }

  function seekFraction(frac) {
    if (!ready || !yt) return;
    const c = Math.max(0, Math.min(1, frac));
    if (currentTrack && currentTrack.end > currentTrack.start) yt.seekTo(currentTrack.start + c * (currentTrack.end - currentTrack.start), true);
    else { const d = yt.getDuration() || 0; if (d > 0) yt.seekTo(c * d, true); }
  }

  function seekToSeconds(relSec) {
    if (!ready || !yt) return;
    const base = (currentTrack && currentTrack.start) ? Number(currentTrack.start) : 0;
    yt.seekTo(Math.max(0, base + Math.max(0, Number(relSec) || 0)), true);
  }

  async function fetchTrendingIndia() {
    const c = window.NMR_CONFIG;
    if (c.liveTrendingEndpoint) {
      const r = await fetch(c.liveTrendingEndpoint);
      if (!r.ok) throw new Error("Endpoint error " + r.status);
      const j = await r.json();
      return Array.isArray(j) ? j : (Array.isArray(j.tracks) ? j.tracks : []);
    }
    if (c.youtubeApiKey) {
      const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet&chart=mostPopular&regionCode=IN&videoCategoryId=10&maxResults=25&key=${encodeURIComponent(c.youtubeApiKey)}`);
      if (!r.ok) throw new Error("API error " + r.status);
      const d = await r.json();
      return (d.items || []).map((i) => ({ title: i.snippet.title, artist: i.snippet.channelTitle, id: i.id, start: 0, end: 0 }));
    }
    return null;
  }

  return {
    initYouTube, loadTrack, cueTrack, loadPlaylist, playPlaylistIndex,
    pollPlaylistMeta: reportLivePlaylistState,
    readLiveVideoInfo, readPlaylistIds,
    togglePlay: () => { if (!ready || !yt) return false; yt.getPlayerState() === 1 ? yt.pauseVideo() : yt.playVideo(); return true; },
    play: () => { if (ready && yt) yt.playVideo(); },
    pause: () => { if (ready && yt) yt.pauseVideo(); },
    isReady: () => ready,
    isPlayingNow: () => ready && yt && yt.getPlayerState && yt.getPlayerState() === 1,
    isMuted: () => ready && yt && yt.isMuted && yt.isMuted(),
    toggleMute: () => { if (!ready || !yt) return false; yt.isMuted() ? yt.unMute() : yt.mute(); return yt.isMuted(); },
    getProgress, seekFraction, seekToSeconds,
    setVolume: (v) => { volume = Math.max(0, Math.min(100, Number(v) || 0)); NMR.storage.setVolume(volume); if (ready && yt) { yt.unMute(); yt.setVolume(volume); } },
    getVolume: () => volume,
    parseYouTubeId, lookupOEmbed, fetchTrendingIndia,
    getCurrentTrack: () => currentTrack,
    isNativePlaylist: () => nativePlaylistActive,
    getActivePlaylistId: () => activePlaylistId,
    playlistNext: () => { if (ready && yt && nativePlaylistActive) { yt.nextVideo(); startPlaylistPoll(); } },
    playlistPrev: () => { if (ready && yt && nativePlaylistActive) { yt.previousVideo(); startPlaylistPoll(); } },
    onApiReady(cb) {
      if (typeof cb !== "function") return;
      if (apiLoaded || (window.YT && window.YT.Player)) { cb(); return; }
      apiWaiters.push(cb);
    }
  };
})();

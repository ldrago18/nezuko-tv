/* ==========================================================================
   चिमणी · Midnight Radio & नेझुको TELEVISION (v24)
   Fixed Wooden CRT TV · Yellow-Lit Analog Dial · Real Dancing Cat Medallion
   Seamless Playback Continuity (Desktop <-> Mobile, zero reshuffle!)
   ========================================================================== */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = window.NMR_CONFIG;
  const DIAL_MIN = 87.5, DIAL_MAX = 112.0;
  const STYLE_LABELS = { silk: "Silk Waves", moon: "Moon Rings", horizon: "Horizon" };

  // Short vintage radio glass dial labels printed behind yellow acrylic window
  const DIAL_SHORT = {
    hindi90s: "90s", marathi: "MAR", trending: "TRN", evergreen: "EVG",
    chill: "CHL", chimani: "CHM", mine: "MY", anime: "OST"
  };

  const STATION_COLORS = {
    hindi90s: "235, 195, 141", marathi: "159, 197, 250", trending: "193, 164, 252",
    evergreen: "226, 198, 128", chill: "127, 184, 245", chimani: "244, 166, 193",
    mine: "184, 146, 252", anime: "232, 136, 184"
  };

  let chapters = cfg.chapters.map((c) => ({ ...c, tracks: [...(c.tracks || [])] }));
  let liked = NMR.storage.getLiked();
  let playlists = NMR.storage.getPlaylists();
  let chapterAdditions = NMR.storage.getChapterAdditions();
  let stationMemory = NMR.storage.getStationMemory();
  let ytPlCache = NMR.storage.getYtPlaylistCache(); // { [playlistId]: { ids: [], meta: { [vid]: {title,artist} } } }
  let livePlTrack = null;
  let resolvingPlMeta = false;
  let activePlaylistId = playlists[0].id;

  let tunedIdx = 0, browsingIdx = 0;
  let mode = "radio", tvVideoOn = true, tvPowerOn = true, tvDimmed = false;
  let tvGuideCat = "all";
  let fullViz = false, activeTab = "songs", sheetOpen = false, pickerOpen = false;
  let plSyncState = {}; // { [playlistId]: "idle" | "syncing" | "empty" | "ok" }
  let queue = [], queueIdx = -1, shuffle = false;

  let rainOn = NMR.storage.getBool("rain", false);
  let lightningOn = NMR.storage.getBool("lightning", true);
  let petalsOn = NMR.storage.getBool("petals", true);
  let scanlinesOn = NMR.storage.getBool("scanlines", true);
  let laceOn = NMR.storage.getBool("laceOn", false); // clean walnut top by default
  let mascotMode = NMR.storage.getStr("mascotMode", "always");
  if (!["always", "bumper", "off"].includes(mascotMode)) mascotMode = "always";
  let burstStyle = NMR.storage.getStr("burstStyle", "stars");
  if (!["stars", "bubbles", "both"].includes(burstStyle)) burstStyle = "stars";
  let mascotBumperTimer = null, mascotPartyTimer = null;
  let mascotBumperActive = false, mascotPartyActive = false;
  const CAT_QUIPS = ["Cowboy cat approves! ♪", "Stars across the sky", "Slow-mo midnight magic", "Squad locked in!", "3 kittens dancing!"];
  let tuneSfxOn = NMR.storage.getBool("tuneSfx", true);
  let bgVizOn = NMR.storage.getBool("bgViz", true);
  let zoomOn = NMR.storage.getBool("zoom", true);
  let filmGradeOn = NMR.storage.getBool("filmGrade", true);
  let dockAlpha = NMR.storage.getDockAlpha(); // default 22%
  let mastheadGlow = Math.max(0, Math.min(100, Number(NMR.storage.getStr("mastheadGlow", "65"))));
  if (!Number.isFinite(mastheadGlow)) mastheadGlow = 65;
  let wallpaper = NMR.storage.getStr("wallpaper", "classic") === "veranda" ? "classic" : "veranda";
  let vizStyle = NMR.storage.getStr("vizStyle", "silk");
  if (!STYLE_LABELS[vizStyle]) vizStyle = "silk";

  let customCatSrc = null, customCatIsVid = false;
  let restoredOffsetSec = 0, restoredWasPlaying = false, isRestoring = false;
  let lastSavedAt = 0;
  let searchQuery = "", toastTimer = null, osdTimer = null, autoSkipTimer = null, errSkipCount = 0;
  let installPrompt = null, plModalMode = "create", confirmCb = null;

  const fmt = (s) => { const n = Math.max(0, Math.floor(Number(s) || 0)); return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0"); };
  const pctForIndex = (i) => 7 + (i / Math.max(1, chapters.length - 1)) * 86;
  const pctForFreq = (f) => {
    const exact = chapters.findIndex((c) => Math.abs(c.freq - f) < 0.05);
    if (exact >= 0) return pctForIndex(exact);
    return Math.max(5, Math.min(95, ((f - DIAL_MIN) / (DIAL_MAX - DIAL_MIN)) * 100));
  };
  const trackKey = (t) => `${t.id || ""}|${t.start || 0}|${t.end || 0}|${t.title || ""}`;
  const isLiked = (t) => liked.some((x) => trackKey(x) === trackKey(t));

  function toast(msg) {
    const el = $("toast"); el.textContent = msg; el.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2300);
  }
  function showTvOsd(text) {
    const el = $("tvOsd"); el.textContent = text; el.classList.add("show");
    clearTimeout(osdTimer); osdTimer = setTimeout(() => el.classList.remove("show"), 2500);
  }

  function syncDockGlowStates() {
    $("stormChip").setAttribute("aria-pressed", String(rainOn));
    $("shuffleDockBtn").setAttribute("aria-pressed", String(shuffle));
    $("openVizBtn").setAttribute("aria-pressed", String(fullViz));
    $("openVizBtn").classList.toggle("is-lit", fullViz || bgVizOn);
    $("openStationsBtn").setAttribute("aria-pressed", String(sheetOpen && (activeTab === "songs" || activeTab === "search")));
    $("openMoreBtn").setAttribute("aria-pressed", String(sheetOpen && activeTab === "more"));
    const muted = NMR.audio.isMuted();
    $("muteDockBtn").setAttribute("aria-pressed", String(muted));
    $("muteIco").innerHTML = muted
      ? '<path d="M11 5L6 9H2v6h4l5 4V5zM22 9l-6 6M16 9l6 6"/>'
      : '<path d="M11 5L6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>';
  }
  function flashBtn(id) {
    const el = $(id); if (!el) return;
    el.classList.add("is-flash");
    setTimeout(() => el.classList.remove("is-flash"), 260);
  }
  function getCachedPlaylistTracks(pid) {
    const entry = ytPlCache[pid];
    if (!entry || !Array.isArray(entry.ids) || !entry.ids.length) return [];
    const meta = entry.meta || {};
    return entry.ids.map((vid, idx) => ({
      id: vid,
      title: (meta[vid] && meta[vid].title) ? meta[vid].title : `Track ${idx + 1}`,
      artist: (meta[vid] && meta[vid].artist) ? meta[vid].artist : "YouTube Playlist",
      start: 0, end: 0,
      playlistId: pid,
      playlistIndex: idx,
      _resolved: Boolean(meta[vid] && meta[vid].title)
    }));
  }
  async function resolvePlaylistOEmbeds(pid) {
    if (resolvingPlMeta) return;
    const entry = ytPlCache[pid];
    if (!entry || !Array.isArray(entry.ids)) return;
    if (!entry.meta) entry.meta = {};
    const missing = entry.ids.filter((id) => !entry.meta[id] || !entry.meta[id].title);
    if (!missing.length) return;
    resolvingPlMeta = true;
    // Resolve cleanly in gentle batches of 3 so we never overwhelm browser connections
    for (let i = 0; i < missing.length; i += 3) {
      const batch = missing.slice(i, i + 3);
      await Promise.all(batch.map(async (vid) => {
        const m = await NMR.audio.lookupOEmbed(vid);
        if (m && m.title) {
          entry.meta[vid] = { title: m.title, artist: m.artist || "YouTube Music" };
        }
      }));
      ytPlCache[pid] = entry;
      NMR.storage.setYtPlaylistCache(ytPlCache);
      // Update playbar live if this track is currently playing!
      if (livePlTrack && entry.meta[livePlTrack.id]) {
        livePlTrack.title = entry.meta[livePlTrack.id].title;
        livePlTrack.artist = entry.meta[livePlTrack.id].artist;
        updateNowPlaying(livePlTrack);
      }
      if (sheetOpen && activeTab === "songs") { renderSongsPane(); if (pickerOpen) renderStations(); }
    }
    resolvingPlMeta = false;
  }

  function getStationTracks(ch) {
    if (ch.sourceType === "liked") return liked;
    if (ch.sourceType === "custom") { const pl = playlists.find((p) => p.id === activePlaylistId) || playlists[0]; return pl ? pl.tracks : []; }
    return [...ch.tracks, ...(chapterAdditions[ch.id] || [])];
  }

  // ---- PERSISTENCE: Exact same station, song & timestamp across Desktop <-> Mobile reloads! ----
  function savePlaybackState(force) {
    if (isRestoring) return;
    const now = Date.now();
    if (!force && now - lastSavedAt < 2200) return;
    lastSavedAt = now;

    const isPl = NMR.audio.isNativePlaylist();
    const cur = isPl ? livePlTrack : queue[queueIdx];
    const ch = chapters[tunedIdx];
    const pr = NMR.audio.getProgress();
    const pos = pr.pos > 0 ? pr.pos : (restoredOffsetSec || 0);
    if (!cur || !ch) return;

    const state = {
      stationId: ch.id,
      tunedIdx,
      trackId: cur.id || "",
      trackTitle: cur.title || "",
      trackArtist: cur.artist || "",
      trackStart: Number(cur.start) || 0,
      trackEnd: Number(cur.end) || 0,
      playlistId: isPl ? (NMR.audio.getActivePlaylistId() || ch.playlistId || "") : "",
      playlistIndex: isPl ? (Number(cur.playlistIndex) || 0) : 0,
      queueIdx: Math.max(0, isPl ? (Number(cur.playlistIndex) || 0) : queueIdx),
      positionSec: Math.round(pos),
      wasPlaying: NMR.audio.isPlayingNow(),
      mode,
      savedAt: now
    };
    NMR.storage.setPlaybackState(state);

    // Per-station memory so tuning back to a station resumes its last song (zero random jump)
    stationMemory[ch.id] = Math.max(0, queueIdx);
    NMR.storage.setStationMemory(stationMemory);

    // Silent URL hash sync so sharing/switching between Desktop & Mobile URL lands on exact song!
    try {
      const hash = `#ch=${encodeURIComponent(ch.id)}&v=${encodeURIComponent(cur.id || "")}&t=${Math.round(pos)}&m=${mode}`;
      if (location.hash !== hash) history.replaceState(null, "", hash);
    } catch {}
  }

  function parseInitialRestore() {
    let fromHash = null;
    try {
      if (location.hash && location.hash.length > 1) {
        const sp = new URLSearchParams(location.hash.slice(1));
        if (sp.get("ch") || sp.get("v")) {
          fromHash = {
            stationId: sp.get("ch") || "",
            trackId: sp.get("v") || "",
            positionSec: Math.max(0, Number(sp.get("t")) || 0),
            mode: ""
          };
        }
      }
    } catch {}
    const saved = NMR.storage.getPlaybackState();
    if (!saved && !fromHash) return null;

    const src = fromHash && fromHash.trackId ? { ...(saved || {}), ...fromHash } : (saved || fromHash);
    let idx = chapters.findIndex((c) => c.id === src.stationId);
    if (idx < 0 && Number.isFinite(Number(src.tunedIdx))) {
      idx = Math.max(0, Math.min(chapters.length - 1, Number(src.tunedIdx)));
    }
    if (idx < 0) idx = 0;

    const list = getStationTracks(chapters[idx]);
    let foundIdx = -1;
    if (src.trackId) {
      foundIdx = list.findIndex((t) => t.id === src.trackId && (!src.trackStart || Number(t.start) === Number(src.trackStart)));
      if (foundIdx < 0) foundIdx = list.findIndex((t) => t.id === src.trackId);
    }
    if (foundIdx < 0 && Number.isFinite(Number(src.queueIdx)) && list[src.queueIdx]) {
      foundIdx = Number(src.queueIdx);
    }
    if (foundIdx < 0 && list.length) foundIdx = 0;

    const restoredPlId = (src.playlistId || (chapters[idx] && chapters[idx].sourceType === "liked" && !list.length ? chapters[idx].playlistId : ""));
    let resolvedTrack = (foundIdx >= 0 ? list[foundIdx] : null);
    if (!resolvedTrack && restoredPlId && src.trackId) {
      resolvedTrack = { id: src.trackId, title: src.trackTitle || "Loading song…", artist: src.trackArtist || "चिमणी’s Playlist", start: 0, end: 0, playlistId: restoredPlId, playlistIndex: Number(src.playlistIndex) || 0 };
    }
    return {
      idx,
      list,
      trackIdx: foundIdx,
      track: resolvedTrack,
      playlistId: restoredPlId,
      playlistIndex: Number(src.playlistIndex) || 0,
      positionSec: Math.max(0, Number(src.positionSec) || 0),
      wasPlaying: Boolean(src.wasPlaying),
      mode: src.mode === "tv" ? "tv" : (saved && saved.mode === "tv" ? "tv" : "radio")
    };
  }

  // ---- MEDIA SESSION API (Lock screen & Notification Controls!) ----
  function updateMediaSession(t, isPlaying) {
    if (!("mediaSession" in navigator)) return;
    try {
      if (t) {
        const ch = chapters[tunedIdx];
        const artUrl = t.id ? `https://i.ytimg.com/vi/${t.id}/hqdefault.jpg` : "assets/art.jpg";
        navigator.mediaSession.metadata = new MediaMetadata({
          title: t.title || "Midnight Session",
          artist: t.artist || "चिमणी · Midnight Radio",
          album: ch ? `${ch.label} · ${ch.freq.toFixed(1)} MHz` : "चिमणी",
          artwork: [
            { src: artUrl, sizes: "480x360", type: "image/jpeg" },
            { src: "assets/icon.png", sizes: "512x512", type: "image/png" }
          ]
        });
      }
      navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
    } catch {}
  }

  function updateMediaSessionPosition() {
    if (!("mediaSession" in navigator) || !navigator.mediaSession.setPositionState) return;
    try {
      const pr = NMR.audio.getProgress();
      if (pr.dur > 0 && pr.pos <= pr.dur) {
        navigator.mediaSession.setPositionState({ duration: pr.dur, playbackRate: 1, position: Math.max(0, pr.pos) });
      }
    } catch {}
  }

  function registerMediaSessionHandlers() {
    if (!("mediaSession" in navigator)) return;
    const bind = (act, fn) => { try { navigator.mediaSession.setActionHandler(act, fn); } catch {} };
    bind("play", () => { if (queueIdx < 0) tuneToStation(tunedIdx, { startPlaying: true }); else NMR.audio.play(); });
    bind("pause", () => NMR.audio.pause());
    bind("previoustrack", prevTrack);
    bind("nexttrack", nextTrack);
    bind("seekbackward", (d) => { const pr = NMR.audio.getProgress(); NMR.audio.seekToSeconds(pr.pos - (d.seekOffset || 10)); });
    bind("seekforward", (d) => { const pr = NMR.audio.getProgress(); NMR.audio.seekToSeconds(pr.pos + (d.seekOffset || 10)); });
    bind("seekto", (d) => { if (typeof d.seekTime === "number") NMR.audio.seekToSeconds(d.seekTime); });
  }

  // ---- REAL ANIMATED DANCING KITTENS (Rest = trio-idle.webp, Play = trio-dance.webp!) ----

  // ---- Tiny Real Animated Dancing Kittens Trio (Playbar Rim + TV Top!) ----
  function fireFullScreenBurst(anchorEl) {
    let cx = window.innerWidth * 0.72, cy = window.innerHeight * 0.68;
    if (anchorEl && typeof anchorEl.getBoundingClientRect === "function") {
      const r = anchorEl.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        cx = r.left + r.width * 0.5;
        cy = r.top + r.height * 0.45;
      }
    }
    NMR.visualizer.triggerTapBurst(cx, cy, burstStyle);
  }

  function syncBurstUi() {
    const order = ["stars", "bubbles", "both"];
    const idx = Math.max(0, order.indexOf(burstStyle));
    if ($("burstSeg")) $("burstSeg").dataset.burst = burstStyle;
    if ($("burstSegThumb")) $("burstSegThumb").style.transform = `translateX(${idx * 100}%)`;
    order.forEach((b) => { const el = $("bs-" + b); if (el) el.setAttribute("aria-pressed", String(b === burstStyle)); });
  }

  function updateOneTrioMedia(containerId, playing) {
    const box = $(containerId);
    if (!box) return;
    if (customCatSrc) {
      const cur = box.firstElementChild;
      const needTag = customCatIsVid ? "VIDEO" : "IMG";
      if (!cur || cur.tagName !== needTag || cur.getAttribute("src") !== customCatSrc) {
        box.replaceChildren();
        const el = document.createElement(customCatIsVid ? "video" : "img");
        el.src = customCatSrc;
        if (customCatIsVid) { el.muted = true; el.loop = true; el.playsInline = true; el.autoplay = true; }
        else el.alt = "";
        el.onerror = () => { customCatSrc = null; customCatIsVid = false; syncCatVisual(NMR.audio.isPlayingNow()); };
        box.appendChild(el);
      }
      return;
    }
    const desired = (playing || mascotPartyActive || mascotBumperActive) ? "assets/trio-dance.webp" : "assets/trio-idle.webp";
    let img = box.querySelector("img");
    if (!img) {
      img = document.createElement("img"); img.alt = "";
      box.replaceChildren(img);
    }
    if (!img.getAttribute("src") || !img.getAttribute("src").endsWith(desired)) {
      img.src = desired;
    }
  }

  function syncCatVisual(playing) {
    const isP = typeof playing === "boolean" ? playing : NMR.audio.isPlayingNow();
    updateOneTrioMedia("playbarTrioMedia", isP);
    updateOneTrioMedia("tvTrioMedia", isP);
  }

  function syncMascotUi() {
    const isPlaying = NMR.audio.isPlayingNow();
    const showAlways = mascotMode === "always";
    const showBumper = mascotMode === "bumper" && (mascotBumperActive || mascotPartyActive);
    const show = showAlways || showBumper;
    const pb = $("playbarTrio"), tv = $("tvTrio");
    if (pb) pb.classList.toggle("is-shown", Boolean(show && mode !== "tv"));
    if (tv) tv.classList.toggle("is-shown", Boolean(show && mode === "tv"));
    const order = ["always", "bumper", "off"];
    const idx = Math.max(0, order.indexOf(mascotMode));
    if ($("mascotSeg")) $("mascotSeg").dataset.mode = mascotMode;
    if ($("mascotSegThumb")) $("mascotSegThumb").style.transform = `translateX(${idx * 100}%)`;
    order.forEach((m) => { const b = $("ms-" + m); if (b) b.setAttribute("aria-pressed", String(m === mascotMode)); });
    syncCatVisual(isPlaying);
  }

  function triggerMascotBumper(durationMs, partyMode, anchorEl) {
    if (partyMode) fireFullScreenBurst(anchorEl);
    if (mascotMode === "off") return;
    mascotBumperActive = true;
    clearTimeout(mascotBumperTimer);
    mascotBumperTimer = setTimeout(() => {
      mascotBumperActive = false;
      syncMascotUi();
    }, durationMs || 5400);
    if (partyMode) {
      mascotPartyActive = true;
      clearTimeout(mascotPartyTimer);
      mascotPartyTimer = setTimeout(() => {
        mascotPartyActive = false;
        syncMascotUi();
      }, durationMs || 5800);
      const target = anchorEl || (mode === "tv" ? $("tvTrio") : $("playbarTrio"));
      if (target) {
        target.classList.remove("is-hop"); void target.offsetWidth; target.classList.add("is-hop");
        setTimeout(() => target.classList.remove("is-hop"), 680);
      }
    }
    syncMascotUi();
  }

  function restoreSavedCustomCat() {
    const savedUrl = NMR.storage.getStr("customCatUrl", "");
    if (savedUrl) { customCatSrc = savedUrl; customCatIsVid = /\.(mp4|webm)(\?|$)/i.test(savedUrl); syncCatVisual(false); return; }
    const savedData = NMR.storage.getStr("customCat", "");
    if (savedData) { customCatSrc = savedData; customCatIsVid = savedData.startsWith("data:video/"); syncCatVisual(false); }
  }

  function setAppVolume(v, showOsd) {
    const clamped = Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
    if (mode === "tv" && NMR.tv) {
      NMR.tv.setVolume(clamped);
    } else {
      NMR.audio.setVolume(clamped);
    }
    $("volSlider").value = clamped; $("volSlider").style.setProperty("--pct", clamped + "%");
    $("volReadLabel").textContent = clamped + "%";
    $("tvVolSlider").value = clamped; $("tvVolSlider").style.setProperty("--pct", clamped + "%");
    $("tvVolRead").textContent = clamped + "%";
    const vDeg = -135 + (clamped / 100) * 270;
    if ($("tvVolDialBar")) $("tvVolDialBar").style.transform = `rotate(${Math.round(vDeg)}deg)`;
    if (showOsd && mode === "tv") showTvOsd(`VOL ${String(clamped).padStart(2, "0")}%`);
  }

  function applyMastheadGlow(val) {
    mastheadGlow = Math.max(0, Math.min(100, Math.round(Number(val) || 0)));
    NMR.storage.setStr("mastheadGlow", String(mastheadGlow));
    document.documentElement.style.setProperty("--masthead-glow", (mastheadGlow / 100).toFixed(2));
    $("mastheadGlowSlider").value = mastheadGlow;
    $("mastheadGlowSlider").style.setProperty("--pct", mastheadGlow + "%");
    $("glowReadLabel").textContent = mastheadGlow + "%";
  }

  function applyDockGlass(pct) {
    dockAlpha = Math.max(0, Math.min(55, Math.round(Number(pct) || 0)));
    NMR.storage.setDockAlpha(dockAlpha);
    document.documentElement.style.setProperty("--dock-alpha", (dockAlpha / 100).toFixed(2));
    document.documentElement.style.setProperty("--dock-blur", Math.round(10 + (dockAlpha / 55) * 20) + "px");
    $("glassSlider").value = dockAlpha;
    $("glassSlider").style.setProperty("--pct", Math.round((dockAlpha / 55) * 100) + "%");
    let tag = "Balanced";
    if (dockAlpha <= 8) tag = "Ultra Clear";
    else if (dockAlpha <= 24) tag = "Sweet Spot";
    else if (dockAlpha >= 40) tag = "Smoked";
    $("glassReadLabel").textContent = `${dockAlpha}% · ${tag}`;
  }

  function applyWallpaper(wp) {
    wallpaper = wp === "veranda" ? "veranda" : "classic";
    NMR.storage.setStr("wallpaper", wallpaper);
    document.body.classList.toggle("wp-veranda", wallpaper === "veranda");
    NMR.visualizer.setWallpaper(wallpaper);
    $("tileWpSub").textContent = wallpaper === "veranda" ? "Veranda (vintage)" : "Classic night art";
    $("tileWp").setAttribute("aria-pressed", String(wallpaper === "veranda"));
  }

  function setPlayIcons(on) {
    const svg = on
      ? '<svg viewBox="0 0 24 24"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M8.5 5.4a1 1 0 0 1 1.5-.86l9.6 6.6a1 1 0 0 1 0 1.66l-9.6 6.6A1 1 0 0 1 8.5 18.6z"/></svg>';
    $("playBtn").innerHTML = svg; $("vizPlayBtn").innerHTML = svg;
    $("playBtn").setAttribute("aria-label", on ? "Pause" : "Play");
    $("vizPlayBtn").setAttribute("aria-label", on ? "Pause" : "Play");
    if (mode !== "tv" && $("tvKeyPlay")) { $("tvKeyPlay").classList.toggle("is-on", on); $("tvKeyPlay").textContent = on ? "Pause" : "Play"; }
    syncCatVisual(on);
    syncMascotUi();
  }

  function updateNowPlaying(t) {
    if (!t) return;
    const thumb = t.id ? `https://i.ytimg.com/vi/${t.id}/hqdefault.jpg` : "assets/art.jpg";
    $("artThumb").src = thumb; $("artThumb").onerror = () => { $("artThumb").src = "assets/art.jpg"; };
    $("vizThumb").src = thumb; $("vizThumb").onerror = () => { $("vizThumb").src = "assets/art.jpg"; };
    $("nowTitle").textContent = t.title || "Midnight Session";
    const ch = chapters[tunedIdx];
    $("nowSub").textContent = `${t.artist || "Nezuko’s Radio"} · ${ch.label}`;
    $("vizTitle").textContent = t.title || "Midnight Session";
    $("heartBtn").setAttribute("aria-pressed", String(isLiked(t)));
    const meta = $("nowMeta"); meta.classList.remove("swap"); void meta.offsetWidth; meta.classList.add("swap");
    updateMediaSession(t, NMR.audio.isPlayingNow());
  }

  function setStatusSub(msg) {
    const ch = chapters[tunedIdx];
    const cur = NMR.audio.isNativePlaylist() ? livePlTrack : queue[queueIdx];
    if (msg) { $("nowSub").textContent = msg; return; }
    if (cur && cur.artist) $("nowSub").textContent = `${cur.artist} · ${ch.label}`;
    else if (cur && cur.title) $("nowSub").textContent = ch.label;
    else $("nowSub").textContent = `${ch.freq.toFixed(1)} MHz · ${ch.label}`;
  }

  function syncLayoutHeights() {
    const dock = $("glassDock");
    if (dock) {
      const h = Math.round(dock.getBoundingClientRect().height);
      if (h > 90) document.documentElement.style.setProperty("--dock-h", h + "px");
    }
  }

  function syncTvControls() {
    const snap = NMR.tv ? NMR.tv.getSnapshot() : null;
    const chNum = snap && snap.channel ? String(snap.channel.number).padStart(2, "0") : String(tunedIdx + 1).padStart(2, "0");
    const total = snap && snap.channels.length ? snap.channels.length : chapters.length;
    const idxVal = snap ? snap.chIdx : tunedIdx;
    if ($("tvChMid")) $("tvChMid").textContent = `CH ${chNum}`;
    const cDeg = -130 + (idxVal / Math.max(1, total - 1)) * 260;
    if ($("tvChDialBar")) $("tvChDialBar").style.transform = `rotate(${Math.round(cDeg)}deg)`;
    if (snap) {
      const vDeg = -135 + (snap.volume / 100) * 270;
      if ($("tvVolDialBar")) $("tvVolDialBar").style.transform = `rotate(${Math.round(vDeg)}deg)`;
      if ($("tvVolRead")) $("tvVolRead").textContent = `${snap.volume}%`;
      if ($("tvVolSlider")) { $("tvVolSlider").value = snap.volume; $("tvVolSlider").style.setProperty("--pct", snap.volume + "%"); }
      if (mode === "tv") {
        if ($("volSlider")) { $("volSlider").value = snap.volume; $("volSlider").style.setProperty("--pct", snap.volume + "%"); }
        if ($("volReadLabel")) $("volReadLabel").textContent = `${snap.volume}%`;
      }
    }
    if ($("tvKeyVid")) $("tvKeyVid").classList.toggle("is-on", tvVideoOn);
    if ($("tvKeyCrt")) $("tvKeyCrt").classList.toggle("is-on", scanlinesOn);
    if ($("tvKeyDim")) $("tvKeyDim").classList.toggle("is-on", tvDimmed);
    if ($("tvKeyPlay") && snap) {
      const isP = mode === "tv" ? snap.playing : NMR.audio.isPlayingNow();
      $("tvKeyPlay").classList.toggle("is-on", isP);
      $("tvKeyPlay").textContent = isP ? "Pause" : "Play";
    }
  }

  function syncTvIframe() {
    syncLayoutHeights();
    const deck = $("tvDeck");
    if (deck) {
      const dh = Math.round(deck.getBoundingClientRect().height);
      if (dh > 60) document.documentElement.style.setProperty("--tv-deck-h", dh + "px");
    }

    const host = $("ytHost"), ov = $("tvOverlayLayer");
    if (mode === "tv" && !fullViz) {
      document.body.classList.remove("is-tv-video");
      if (host) {
        host.style.left = "0px"; host.style.top = "auto"; host.style.bottom = "0px";
        host.style.width = "200px"; host.style.height = "200px"; host.style.borderRadius = "0px";
      }
      const scr = $("tvScreen") && $("tvScreen").getBoundingClientRect();
      if (ov && scr && scr.width > 0) {
        const br = window.innerWidth <= 719 ? "18px / 16px" : "26px / 22px";
        ov.style.left = Math.round(scr.left) + "px";
        ov.style.top = Math.round(scr.top) + "px";
        ov.style.width = Math.round(scr.width) + "px";
        ov.style.height = Math.round(scr.height) + "px";
        ov.style.borderRadius = br;
      }
      renderTvVisualState();
    } else {
      document.body.classList.remove("is-tv-video", "tv-program-active", "tv-splash-active");
      if (ov) { ov.style.width = "0px"; ov.style.height = "0px"; }
    }
  }

  function renderTvVisualState(snapOpt) {
    if (!NMR.tv) return;
    const snap = snapOpt || NMR.tv.getSnapshot();
    const inTv = mode === "tv";

    document.body.classList.toggle("tv-is-playing", Boolean(inTv && snap.playing));
    document.body.classList.toggle("tv-power-off", Boolean(inTv && !snap.powerOn));

    const showSplash = Boolean(inTv && (!snap.tuned || !snap.powerOn || !tvVideoOn));
    const showError = Boolean(inTv && snap.tuned && snap.powerOn && tvVideoOn && snap.error);
    const showPlayer = Boolean(inTv && snap.tuned && snap.powerOn && tvVideoOn && !snap.error);

    document.body.classList.toggle("tv-splash-active", showSplash);
    document.body.classList.toggle("tv-program-active", showPlayer);

    if ($("tvStandbySplash")) $("tvStandbySplash").hidden = !showSplash;
    if ($("tvStandbyCta")) $("tvStandbyCta").hidden = !snap.powerOn;
    if ($("tvStandbyOffBadge")) $("tvStandbyOffBadge").hidden = snap.powerOn;
    if ($("tvProgramFrame")) $("tvProgramFrame").hidden = !showPlayer;
    if ($("tvSignalSlate")) $("tvSignalSlate").hidden = !showError;

    if (showError && snap.error) {
      if ($("tvSignalCode")) $("tvSignalCode").textContent = snap.error.code ? `SIGNAL ERR ${snap.error.code}` : "NO SIGNAL";
      if ($("tvSignalTitle")) $("tvSignalTitle").textContent = (snap.now && snap.now.title) ? snap.now.title : "Programme Unavailable";
      if ($("tvSignalMsg")) $("tvSignalMsg").textContent = snap.error.message;
      if ($("tvSignalYtLink")) $("tvSignalYtLink").href = snap.error.watchUrl || "https://www.youtube.com/";
    }

    const ch = snap.channel;
    if ($("tvDeckChNum")) $("tvDeckChNum").textContent = ch ? `CH ${String(ch.number).padStart(2, "0")}` : "CH --";
    if ($("tvDeckChName")) $("tvDeckChName").textContent = (snap.tuned && ch) ? ch.name : "नेझुको Television";

    const badge = $("tvDeckBadge");
    if (badge) {
      if (!snap.powerOn) { badge.textContent = "Standby"; badge.className = "tv-deck-badge"; }
      else if (!snap.tuned) { badge.textContent = "Ready"; badge.className = "tv-deck-badge"; }
      else if (snap.loading) { badge.textContent = "Tuning…"; badge.className = "tv-deck-badge"; }
      else if (snap.error) { badge.textContent = "Unavailable"; badge.className = "tv-deck-badge tone-rose"; }
      else if (ch) {
        badge.textContent = ch.badge || ch.category;
        badge.className = "tv-deck-badge" + (ch.badgeTone ? ` tone-${ch.badgeTone}` : "");
      }
    }

    if ($("tvDeckNow")) {
      if (!snap.tuned) {
        $("tvDeckNow").textContent = "Your Little Window to Another World.";
      } else if (snap.now) {
        const durTxt = snap.now.duration || snap.now.durationLabel || "";
        $("tvDeckNow").textContent = `Now: ${snap.now.title}${durTxt ? ` (${durTxt})` : ""}`;
      } else {
        $("tvDeckNow").textContent = ch ? ch.name : "On Air";
      }
    }
    if ($("tvDeckNext")) {
      if (!snap.tuned) {
        $("tvDeckNext").textContent = `${snap.channels.length} India-first channels ready — tap Watch or Guide`;
      } else if (snap.next) {
        const nDur = snap.next.duration || snap.next.durationLabel || "";
        $("tvDeckNext").textContent = `Next: ${snap.next.title}${nDur ? ` (${nDur})` : ""}`;
      } else if (ch && ch.externalLink) {
        $("tvDeckNext").textContent = "Official compilation — full episodes link in Guide";
      } else {
        $("tvDeckNext").textContent = ch && ch.publisher ? `Publisher: ${ch.publisher}` : "";
      }
    }

    if ($("tvDeckFavBtn")) $("tvDeckFavBtn").setAttribute("aria-pressed", String(Boolean(snap.isFav)));
    const playSvg = snap.playing
      ? '<svg viewBox="0 0 24 24"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M8.5 5.4a1 1 0 0 1 1.5-.86l9.6 6.6a1 1 0 0 1 0 1.66l-9.6 6.6A1 1 0 0 1 8.5 18.6z"/></svg>';
    if ($("tvDeckPlayBtn")) {
      $("tvDeckPlayBtn").innerHTML = playSvg;
      $("tvDeckPlayBtn").setAttribute("aria-label", snap.playing ? "Pause TV" : "Play TV");
    }
    if ($("tvDeckVolSlider")) {
      $("tvDeckVolSlider").value = snap.volume;
      $("tvDeckVolSlider").style.setProperty("--pct", `${snap.volume}%`);
    }
    if ($("tvDeckMuteBtn")) {
      $("tvDeckMuteBtn").setAttribute("aria-pressed", String(Boolean(snap.muted)));
      if ($("tvDeckMuteIco")) {
        $("tvDeckMuteIco").innerHTML = snap.muted
          ? '<path d="M11 5L6 9H2v6h4l5 4V5zM22 9l-6 6M16 9l6 6"/>'
          : '<path d="M11 5L6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>';
      }
    }
    syncTvControls();
    if (inTv) syncCatVisual(snap.playing || NMR.audio.isPlayingNow());
  }

  function stepTvProgramme(delta) {
    if (!NMR.tv) return;
    if (NMR.audio.isPlayingNow()) NMR.audio.pause();
    tvVideoOn = true;
    NMR.tv.stepChannel(delta);
    NMR.visualizer.triggerTvStaticBurst(14);
    NMR.visualizer.playTuneStatic(tuneSfxOn && !NMR.tv.getSnapshot().muted);
    const snap = NMR.tv.getSnapshot();
    if (snap.channel) showTvOsd(`CH ${String(snap.channel.number).padStart(2, "0")} · ${snap.channel.shortLabel.toUpperCase()}`);
    if ($("tvGuideDialog") && $("tvGuideDialog").open) renderTvGuide();
  }

  function tuneTvByIdOrIndex(idOrIdx, epIdx) {
    if (!NMR.tv) return;
    if (mode !== "tv") setMode("tv", true);
    if (NMR.audio.isPlayingNow()) NMR.audio.pause();
    tvVideoOn = true;
    NMR.tv.tune(idOrIdx, epIdx || 0);
    NMR.visualizer.triggerTvStaticBurst(13);
    NMR.visualizer.playTuneStatic(tuneSfxOn && !NMR.tv.getSnapshot().muted);
    const snap = NMR.tv.getSnapshot();
    if (snap.channel) showTvOsd(`CH ${String(snap.channel.number).padStart(2, "0")} · ${snap.channel.shortLabel.toUpperCase()}`);
    renderTvGuide();
  }

  function renderTvGuide() {
    if (!NMR.tv) return;
    const cfgTv = window.NTV_CONFIG || { categories: [], expansionSlots: [] };
    const snap = NMR.tv.getSnapshot();

    const catsEl = $("tvGuideCats");
    if (catsEl) {
      catsEl.replaceChildren(...(cfgTv.categories || []).map((cat) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "filter-pill";
        b.setAttribute("role", "tab");
        b.setAttribute("aria-pressed", String(tvGuideCat === cat.id));
        b.textContent = cat.id === "favs" ? `Favourites (${snap.favCount})` : cat.label;
        b.onclick = () => { tvGuideCat = cat.id; renderTvGuide(); };
        return b;
      }));
    }

    const filtered = snap.channels.filter((ch) => {
      if (tvGuideCat === "all") return true;
      if (tvGuideCat === "favs") return NMR.tv.isFavorite(ch.id);
      return ch.category === tvGuideCat;
    });

    const list = $("tvGuideList");
    if (list) {
      if (!filtered.length) {
        const empty = document.createElement("div");
        empty.className = "empty-box";
        const h3 = document.createElement("h3");
        h3.textContent = tvGuideCat === "favs" ? "No favourite channels yet" : "No linked channels yet";
        const p = document.createElement("p");
        p.textContent = tvGuideCat === "favs"
          ? "Tap the ★ star next to any channel to keep your favourites right here."
          : "No verified official playlist is linked for this category yet.";
        empty.append(h3, p);
        list.replaceChildren(empty);
      } else {
        list.replaceChildren(...filtered.map((ch) => {
          const isCur = snap.tuned && snap.channel && snap.channel.id === ch.id;
          const card = document.createElement("div");
          card.className = "tv-guide-item" + (isCur ? " is-active" : "");

          const numBtn = document.createElement("button");
          numBtn.type = "button"; numBtn.className = "tv-guide-num-btn";
          numBtn.textContent = `CH ${String(ch.number).padStart(2, "0")}`;
          numBtn.onclick = () => { tuneTvByIdOrIndex(ch.id, 0); $("tvGuideDialog").close(); };

          const body = document.createElement("div");
          body.className = "tv-guide-body";
          const topRow = document.createElement("div");
          topRow.className = "tv-guide-top-row";
          const nameEl = document.createElement("span");
          nameEl.className = "tv-guide-name";
          nameEl.textContent = ch.name;
          const badgeEl = document.createElement("span");
          badgeEl.className = "tv-deck-badge" + (ch.badgeTone ? ` tone-${ch.badgeTone}` : "");
          badgeEl.textContent = ch.badge || ch.category;
          topRow.append(nameEl, badgeEl);

          const metaEl = document.createElement("span");
          metaEl.className = "tv-guide-meta";
          const cnt = ch.episodeCount || (ch.items ? ch.items.length : 0);
          metaEl.textContent = `${ch.publisher || "Official"}${cnt ? ` · ${cnt} ${ch.countLabel || "programme"}${cnt === 1 ? "" : "s"}` : ""}`;

          const progEl = document.createElement("span");
          progEl.className = "tv-guide-prog";
          if (ch.playlistId) {
            progEl.textContent = `Playlist · ${ch.description}`;
          } else if (ch.items && ch.items.length) {
            const first = ch.items[0];
            const second = ch.items[1];
            const d1 = first.duration || first.durationLabel || "";
            progEl.textContent = `Now: ${first.title}${d1 ? ` (${d1})` : ""}${second ? `  ·  Next: ${second.title}` : ""}`;
          } else {
            progEl.textContent = ch.description || "";
          }

          body.append(topRow, metaEl, progEl);

          const acts = document.createElement("div");
          acts.className = "tv-guide-actions";

          const favB = document.createElement("button");
          favB.type = "button"; favB.className = "tv-guide-fav";
          const fOn = NMR.tv.isFavorite(ch.id);
          favB.setAttribute("aria-pressed", String(fOn));
          favB.title = fOn ? "Remove favourite" : "Add to favourites";
          favB.textContent = "★";
          favB.onclick = (e) => { e.stopPropagation(); NMR.tv.toggleFavorite(ch.id); renderTvGuide(); };

          const tuneB = document.createElement("button");
          tuneB.type = "button"; tuneB.className = "tv-guide-tune";
          tuneB.textContent = isCur ? "ON AIR" : "TUNE";
          tuneB.onclick = () => { tuneTvByIdOrIndex(ch.id, 0); $("tvGuideDialog").close(); };

          acts.append(favB, tuneB);
          if (ch.customId) {
            const rm = document.createElement("button");
            rm.type = "button"; rm.className = "tv-guide-rm";
            rm.title = "Remove linked channel"; rm.textContent = "×";
            rm.onclick = (e) => { e.stopPropagation(); NMR.tv.removeCustomPlaylist(ch.customId); renderTvGuide(); toast("Removed linked playlist"); };
            acts.appendChild(rm);
          }

          card.append(numBtn, body, acts);
          return card;
        }));
      }
    }

    const slots = (cfgTv.expansionSlots || []).filter((s) => tvGuideCat === "all" || tvGuideCat === "favs" || s.category === tvGuideCat);
    if ($("tvSlotsCount")) $("tvSlotsCount").textContent = String((cfgTv.expansionSlots || []).length);
    const slotsEl = $("tvGuideSlots");
    if (slotsEl) {
      slotsEl.replaceChildren(...slots.map((s) => {
        const card = document.createElement("div");
        card.className = "tv-slot-card";
        const b = document.createElement("b"); b.textContent = s.name;
        const sm = document.createElement("small"); sm.textContent = s.status;
        const btn = document.createElement("button");
        btn.type = "button"; btn.className = "mini-btn accent";
        btn.style.marginTop = "2px"; btn.textContent = "+ Link Playlist";
        btn.onclick = () => {
          $("tvLinkName").value = s.name;
          $("tvLinkCat").value = s.category || "retro";
          $("tvLinkUrl").value = "";
          $("tvLinkPlDialog").showModal();
        };
        card.append(b, sm, btn);
        return card;
      }));
    }
  }

  function openTvGuide() {
    renderTvGuide();
    const d = $("tvGuideDialog");
    if (d && !d.open) d.showModal();
  }


  function setMode(nextMode, skipStatic) {
    if (nextMode === "radio") {
      const guide = $("tvGuideDialog");
      if (guide && guide.open) guide.close();
      const linkDialog = $("tvLinkPlDialog");
      if (linkDialog && linkDialog.open) linkDialog.close();
    }
    if (nextMode === mode && !fullViz) {
      document.body.classList.toggle("mode-tv", mode === "tv");
      $("segSwitch").dataset.mode = mode;
      $("segRadio").setAttribute("aria-pressed", String(mode === "radio"));
      $("segTv").setAttribute("aria-pressed", String(mode === "tv"));
      return;
    }
    if (fullViz) setFullViz(false);
    mode = nextMode;
    document.body.classList.toggle("mode-tv", mode === "tv");
    NMR.visualizer.setTvMode(mode === "tv");
    if (NMR.tv) NMR.tv.setRoomActive(mode === "tv");
    $("segSwitch").dataset.mode = mode;
    $("segRadio").setAttribute("aria-pressed", String(mode === "radio"));
    $("segTv").setAttribute("aria-pressed", String(mode === "tv"));
    renderDockDialMarks();
    updateStationChip();
    if (mode === "tv") {
      if (NMR.tv) NMR.tv.setPower(true);
      tvPowerOn = true;
      document.body.classList.remove("tv-power-off");
      syncTvControls();
      if (!skipStatic) NMR.visualizer.triggerTvStaticBurst(14);
      requestAnimationFrame(() => setTimeout(syncTvIframe, 70));
      setTimeout(syncTvIframe, 560);
      const snap = NMR.tv ? NMR.tv.getSnapshot() : null;
      showTvOsd(snap && snap.tuned && snap.channel
        ? `CH ${String(snap.channel.number).padStart(2, "0")} · ${snap.channel.shortLabel.toUpperCase()}`
        : "नेझुको TELEVISION");
      renderTvVisualState();
    } else {
      if (NMR.tv && NMR.tv.isPlaying()) NMR.tv.pause();
      setAppVolume(NMR.audio.getVolume(), false);
      syncTvIframe();
      setPlayIcons(NMR.audio.isPlayingNow());
    }
    syncMascotUi();
    if (!skipStatic) NMR.visualizer.playTuneStatic(tuneSfxOn && !NMR.audio.isMuted());
    savePlaybackState(true);
  }

  function setFullViz(on) {
    fullViz = Boolean(on);
    if (fullViz && mode === "tv") {
      mode = "radio"; document.body.classList.remove("mode-tv");
      NMR.visualizer.setTvMode(false); $("segSwitch").dataset.mode = "radio";
      $("segRadio").setAttribute("aria-pressed", "true"); $("segTv").setAttribute("aria-pressed", "false");
      renderDockDialMarks(); updateStationChip(); syncTvIframe();
    }
    if (fullViz && sheetOpen) setSheetOpen(false);
    document.body.classList.toggle("mode-viz", fullViz);
    NMR.visualizer.setFullViz(fullViz);
    syncDockGlowStates();
    syncMascotUi();
  }

  function toggleStorm(force) {
    rainOn = typeof force === "boolean" ? force : !rainOn;
    NMR.storage.setBool("rain", rainOn);
    document.body.classList.toggle("is-storming", rainOn);
    $("stormChip").setAttribute("aria-pressed", String(rainOn));
    NMR.visualizer.setRain(rainOn, true);
    syncDockGlowStates(); renderMorePane(); toast(rainOn ? "Rain & distant lightning on" : "Storm cleared");
  }

  function syncVizStyleUi() {
    const idx = Math.max(0, NMR.visualizer.STYLES.indexOf(vizStyle));
    $("vizSeg").dataset.style = vizStyle;
    $("vizSegThumb").style.transform = `translateX(${idx * 100}%)`;
    $("vizStyleBtn").textContent = STYLE_LABELS[vizStyle];
    NMR.visualizer.STYLES.forEach((s) => { const b = $("vs-" + s); if (b) b.setAttribute("aria-pressed", String(s === vizStyle)); });
  }
  function setVizStyle(s) { vizStyle = NMR.visualizer.setStyle(s); NMR.storage.setStr("vizStyle", vizStyle); syncVizStyleUi(); }

  function setPickerOpen(open) {
    pickerOpen = Boolean(open);
    $("stationPickerWrap").hidden = !pickerOpen;
    $("toggleStationPickerBtn").setAttribute("aria-expanded", String(pickerOpen));
    $("switchBtnLabel").textContent = pickerOpen ? "Done" : "Switch";
    if (pickerOpen) renderStations();
  }
  function scrollCurrentSongIntoView() {
    requestAnimationFrame(() => {
      const cur = $("tracksList") && $("tracksList").querySelector(".t-row.is-current");
      if (cur && typeof cur.scrollIntoView === "function") {
        cur.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    });
  }
  function openPlayingSongs(showPicker) {
    browsingIdx = tunedIdx;
    setPickerOpen(Boolean(showPicker));
    setSheetTab("songs");
    setSheetOpen(true);
    if (!showPicker) scrollCurrentSongIntoView();
  }
  function setSheetOpen(open) {
    sheetOpen = Boolean(open); document.body.classList.toggle("sheet-open", sheetOpen);
    syncDockGlowStates();
    if (sheetOpen) {
      renderSongsPane();
      if (pickerOpen) renderStations();
      renderSearchPane();
      renderMorePane();
    }
  }
  function setSheetTab(tab) {
    activeTab = tab;
    const order = ["songs", "search", "more"];
    $("sheetTabThumb").style.transform = `translateX(${Math.max(0, order.indexOf(tab)) * 100}%)`;
    order.forEach((t) => {
      $("tabBtn-" + t).setAttribute("aria-selected", String(t === tab));
      $("pane-" + t).classList.toggle("is-active", t === tab);
    });
    if (tab === "search") setTimeout(() => $("searchInput").focus(), 140);
    if (tab === "songs") { renderSongsPane(); if (!pickerOpen) scrollCurrentSongIntoView(); }
    syncDockGlowStates();
  }

  // Printed station markers on yellow vintage glass window!
  function renderDockDialMarks() {
    $("dockTunerPips").replaceChildren(...chapters.map((ch, i) => {
      const m = document.createElement("span");
      m.className = "tuner-station-mark" + (i === tunedIdx ? " is-on" : "");
      m.style.left = pctForIndex(i) + "%";
      m.textContent = mode === "tv" ? String(i + 1).padStart(2, "0") : (DIAL_SHORT[ch.id] || ch.label.slice(0, 3).toUpperCase());
      return m;
    }));
  }

  function renderFmPips() { /* FM dial now lives solely on the main yellow playbar */ }

  function updateStationChip() {
    const ch = chapters[tunedIdx];
    const dockPct = pctForIndex(tunedIdx) + "%";
    $("dockTunerFreq").textContent = mode === "tv" ? `CH ${String(tunedIdx + 1).padStart(2, "0")}` : `${ch.freq.toFixed(1)}`;
    $("dockTunerNeedle").style.left = dockPct;
    [...$("dockTunerPips").children].forEach((p, i) => p.classList.toggle("is-on", i === tunedIdx));
    if ($("heroEyebrow")) $("heroEyebrow").textContent = mode === "tv" ? `रात्रीचा टीव्ही · CH ${String(tunedIdx + 1).padStart(2, "0")}` : `रात्रीचा रेडिओ · ${ch.freq.toFixed(1)} MHz`;
    syncTvControls();
  }

  function pulseStageZoom() { const st = $("stage"); st.classList.add("is-shifting"); setTimeout(() => st.classList.remove("is-shifting"), 420); }

  function tuneToStation(idx, opts = {}) {
    clearTimeout(autoSkipTimer); errSkipCount = 0;
    const target = (idx + chapters.length) % chapters.length;
    const changed = target !== tunedIdx;
    tunedIdx = target; browsingIdx = target;
    const ch = chapters[tunedIdx];
    updateStationChip(); renderStations();
    if (changed) {
      NMR.visualizer.playTuneStatic(tuneSfxOn && !NMR.audio.isMuted());
      pulseStageZoom();
      if (mode === "tv") NMR.visualizer.triggerTvStaticBurst(14);
    }
    if (mode === "tv") showTvOsd(`CH ${String(tunedIdx + 1).padStart(2, "0")} · ${ch.label.toUpperCase()}`);

    const list = getStationTracks(ch);
    if (opts.startPlaying) {
      if (!list.length) {
        if (ch.playlistId) {
          queue = []; queueIdx = -1; restoredOffsetSec = 0; livePlTrack = null;
          $("artThumb").src = "assets/art.jpg";
          $("vizThumb").src = "assets/art.jpg";
          $("nowTitle").textContent = "Tuning playlist…";
          $("nowSub").textContent = `${ch.label} · Syncing songs`;
          $("vizTitle").textContent = ch.label;
          $("heartBtn").setAttribute("aria-pressed", "false");
          if (mode === "tv" && !tvPowerOn) { tvPowerOn = true; document.body.classList.remove("tv-power-off"); syncTvIframe(); }
          const cached = getCachedPlaylistTracks(ch.playlistId);
          const startPlIdx = (Number.isFinite(Number(stationMemory[ch.id])) && stationMemory[ch.id] < (cached.length || 999))
            ? Number(stationMemory[ch.id]) : 0;
          plSyncState[ch.playlistId] = "syncing";
          NMR.audio.loadPlaylist(ch.playlistId, startPlIdx, false);
          toast(`Tuning ${ch.label}`);
        } else { toast(`${ch.label} is empty — add a song`); setPickerOpen(false); setSheetTab("songs"); setSheetOpen(true); }
        return;
      }
      // NO RANDOM RESHUFFLE: Resume saved song on that station, or #1 (unless Shuffle is explicitly ON!)
      let startAt = 0;
      if (shuffle && list.length > 1) {
        startAt = Math.floor(Math.random() * list.length);
      } else if (Number.isFinite(Number(stationMemory[ch.id])) && list[stationMemory[ch.id]]) {
        startAt = Number(stationMemory[ch.id]);
      }
      livePlTrack = null; queue = list.slice(); queueIdx = startAt; restoredOffsetSec = 0;
      updateNowPlaying(queue[queueIdx]);
      if (NMR.audio.isReady()) {
        if (mode === "tv" && !tvPowerOn) { tvPowerOn = true; document.body.classList.remove("tv-power-off"); syncTvIframe(); }
        NMR.audio.loadTrack(queue[queueIdx], 0);
      }
      savePlaybackState(true);
      if (mascotMode === "bumper") triggerMascotBumper(5600, false, mode === "tv" ? $("tvTrio") : $("playbarTrio"));
      toast(`${mode === "tv" ? `CH ${String(tunedIdx + 1).padStart(2, "0")}` : `${ch.freq.toFixed(1)} MHz`} · ${ch.label}`);
    }
    if (sheetOpen && activeTab === "songs") renderSongsPane();
  }

  function stepStation(delta) {
    for (let k = 1; k <= chapters.length; k++) {
      const cand = (tunedIdx + delta * k + chapters.length) % chapters.length;
      if (getStationTracks(chapters[cand]).length > 0 || chapters[cand].playlistId) { tuneToStation(cand, { startPlaying: true }); return; }
    }
  }

  function renderStations() {
    const playing = NMR.audio.isPlayingNow();
    $("stationGrid").replaceChildren(...chapters.map((ch, i) => {
      const count = getStationTracks(ch).length;
      const wrap = document.createElement("div"); wrap.className = "st-card-wrap";
      const card = document.createElement("button"); card.type = "button";
      card.style.setProperty("--sc", STATION_COLORS[ch.id] || "193, 164, 252");
      card.className = "st-card" + (i === tunedIdx ? " is-tuned" : "") + (i === tunedIdx && playing ? " is-playing" : "");
      card.innerHTML = `<div class="st-top"><span class="st-freq tabular">${mode === "tv" ? `CH ${String(i + 1).padStart(2, "0")}` : `${ch.freq.toFixed(1)} MHz`}</span><span class="st-dot"></span></div><div class="st-name"></div><div class="st-desc"></div><div class="st-count"></div>`;
      card.querySelector(".st-name").textContent = ch.label;
      card.querySelector(".st-desc").textContent = ch.theme;
      const plCnt = ch.playlistId ? getCachedPlaylistTracks(ch.playlistId).length : 0;
      const totCnt = count + plCnt;
      card.querySelector(".st-count").textContent = totCnt ? `${totCnt} song${totCnt === 1 ? "" : "s"}` : (ch.playlistId ? "YT Music link" : "Add songs");
      card.onclick = () => {
        tuneToStation(i, { startPlaying: true });
        setPickerOpen(false);
        renderSongsPane();
        scrollCurrentSongIntoView();
      };
      const peek = document.createElement("button"); peek.type = "button"; peek.className = "st-peek-btn";
      peek.title = `Preview ${ch.label} songs`; peek.setAttribute("aria-label", `Preview ${ch.label} songs`);
      peek.innerHTML = '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.6"/></svg>';
      peek.onclick = (e) => {
        e.stopPropagation();
        browsingIdx = i;
        setPickerOpen(false);
        renderSongsPane();
      };
      wrap.append(card, peek);
      return wrap;
    }));
  }

  function toggleLike(t) {
    if (!t || !t.id) { toast("Play a song first"); return; }
    const k = trackKey(t);
    if (liked.some((x) => trackKey(x) === k)) { liked = liked.filter((x) => trackKey(x) !== k); toast("Removed from liked"); }
    else { liked.unshift({ ...t }); toast("Saved to चिमणी’s Collection"); }
    NMR.storage.setLiked(liked);
    const cur = NMR.audio.isNativePlaylist() ? livePlTrack : queue[queueIdx]; if (cur) $("heartBtn").setAttribute("aria-pressed", String(isLiked(cur)));
    if (sheetOpen) { renderStations(); renderTracksPane(); renderSearchPane(); }
  }

  function buildTrackRow(t, idx, list, opts = {}) {
    const li = document.createElement("li"), row = document.createElement("div");
    const cur = NMR.audio.isNativePlaylist() ? livePlTrack : queue[queueIdx]; row.className = "t-row" + (cur && (trackKey(cur) === trackKey(t) || (cur.id && t.id && cur.id === t.id && Number(cur.start || 0) === Number(t.start || 0))) ? " is-current" : "");
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "t-play";
    const img = document.createElement("img"); img.className = "t-thumb"; img.loading = "lazy"; img.alt = "";
    img.src = t.id ? `https://i.ytimg.com/vi/${t.id}/default.jpg` : "assets/art.jpg"; img.onerror = () => { img.src = "assets/art.jpg"; };
    const info = document.createElement("span"); info.className = "t-info";
    const b = document.createElement("b"); b.textContent = t.title;
    const sm = document.createElement("small");
    sm.textContent = (t.artist || "Music") + (opts.origin ? ` · ${opts.origin}` : "") + (t.end > t.start ? ` · ${fmt(t.end - t.start)}` : "");
    info.append(b, sm); btn.append(img, info);
    btn.onclick = () => {
      if (typeof opts.stationIdx === "number" && opts.stationIdx !== tunedIdx) { tunedIdx = opts.stationIdx; updateStationChip(); }
      playFromList(t, idx, list); if (opts.closeOnPlay) setSheetOpen(false);
    };
    const heart = document.createElement("button"); heart.type = "button"; heart.className = "t-act";
    const lk = isLiked(t); heart.setAttribute("aria-pressed", String(lk)); heart.textContent = lk ? "♥" : "♡"; heart.onclick = () => toggleLike(t);
    row.append(btn, heart);
    if (opts.removable) {
      const rm = document.createElement("button"); rm.type = "button"; rm.className = "t-act"; rm.textContent = "×";
      rm.onclick = () => opts.onRemove && opts.onRemove(idx); row.appendChild(rm);
    }
    li.appendChild(row); return li;
  }

  function renderSongsPane() {
    const bar = $("tracksToolbar"), listEl = $("tracksList");
    const ch = chapters[browsingIdx], list = getStationTracks(ch);
    const chNum = String(browsingIdx + 1).padStart(2, "0");
    const plTracks = ch.playlistId ? getCachedPlaylistTracks(ch.playlistId) : [];
    const totalCount = list.length + plTracks.length;

    // Clean unified station header card
    $("songsChMeta").textContent = `${mode === "tv" ? `CH ${chNum}` : `${ch.freq.toFixed(1)} MHz`} · ${totalCount} song${totalCount === 1 ? "" : "s"}${browsingIdx === tunedIdx ? " · Playing" : ""}`;
    $("songsChTitle").textContent = ch.label;

    // Show calm "Back to playing" pill when peeking at a different section
    const bp = $("backToPlayingBtn");
    if (browsingIdx !== tunedIdx) {
      bp.hidden = false;
      $("backToPlayingTxt").textContent = `Back to playing: ${chapters[tunedIdx].label}`;
      bp.onclick = () => { browsingIdx = tunedIdx; renderSongsPane(); scrollCurrentSongIntoView(); };
    } else {
      bp.hidden = true;
    }

    // Single compact action bar — ZERO duplicated buttons!
    bar.replaceChildren();
    const labelSpan = document.createElement("span");
    labelSpan.textContent = ch.playlistId
      ? (plTracks.length ? `${plTracks.length} synced · ${list.length} hearted` : `${list.length} hearted`)
      : ch.theme;
    const acts = document.createElement("div"); acts.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";

    if (ch.playlistId) {
      const tp = document.createElement("button"); tp.type = "button";
      const syncing = plSyncState[ch.playlistId] === "syncing";
      tp.className = "mini-btn accent" + (syncing ? " sync-spin" : "");
      tp.textContent = syncing ? "Syncing…" : (plTracks.length ? "Refresh YT" : "Sync YT");
      tp.onclick = () => {
        tunedIdx = browsingIdx; updateStationChip();
        queue = []; queueIdx = -1; livePlTrack = null;
        plSyncState[ch.playlistId] = "syncing";
        $("artThumb").src = "assets/art.jpg";
        $("vizThumb").src = "assets/art.jpg";
        $("nowTitle").textContent = "Syncing playlist…";
        $("nowSub").textContent = `${ch.label} · YouTube Music`;
        NMR.audio.loadPlaylist(ch.playlistId, 0, false);
        renderSongsPane();
        toast("Syncing songs from YouTube Music…");
      };
      acts.appendChild(tp);
    }

    if (ch.sourceType === "custom") {
      const np = document.createElement("button"); np.type = "button"; np.className = "mini-btn"; np.textContent = "+ New";
      np.onclick = () => { plModalMode = "create"; $("plModalTitle").textContent = "New Playlist"; $("plModalName").value = ""; $("playlistDialog").showModal(); };
      const sv = document.createElement("button"); sv.type = "button"; sv.className = "mini-btn accent"; sv.textContent = "Save Current"; sv.onclick = saveCurrentToPlaylist;
      const rn = document.createElement("button"); rn.type = "button"; rn.className = "mini-btn"; rn.textContent = "Rename";
      rn.onclick = () => { const pl = playlists.find((p) => p.id === activePlaylistId); if (!pl) return; plModalMode = "rename"; $("plModalTitle").textContent = "Rename Playlist"; $("plModalName").value = pl.name; $("playlistDialog").showModal(); };
      acts.append(np, sv, rn);
      if (playlists.length > 1) {
        const dl = document.createElement("button"); dl.type = "button"; dl.className = "mini-btn danger"; dl.textContent = "Delete";
        dl.onclick = () => {
          const pl = playlists.find((p) => p.id === activePlaylistId); if (!pl) return;
          $("confirmTitle").textContent = "Delete Playlist"; $("confirmMsg").textContent = `Delete “${pl.name}” (${pl.tracks.length} songs)?`;
          confirmCb = () => { playlists = playlists.filter((p) => p.id !== activePlaylistId); activePlaylistId = playlists[0].id; NMR.storage.setPlaylists(playlists); renderSongsPane(); toast("Playlist deleted"); };
          $("confirmDialog").showModal();
        };
        acts.appendChild(dl);
      }
    }

    const addB = document.createElement("button"); addB.type = "button"; addB.className = "mini-btn"; addB.textContent = "+ Add";
    addB.onclick = () => openAddModal(ch.id); acts.appendChild(addB);
    bar.append(labelSpan, acts);

    // Song List
    listEl.replaceChildren();
    if (ch.sourceType === "custom" && playlists.length > 1) {
      const pr = document.createElement("div"); pr.className = "pill-scroll";
      playlists.forEach((pl) => {
        const pb = document.createElement("button"); pb.type = "button"; pb.className = "filter-pill";
        pb.setAttribute("aria-pressed", String(pl.id === activePlaylistId)); pb.textContent = `${pl.name} (${pl.tracks.length})`;
        pb.onclick = () => { activePlaylistId = pl.id; renderSongsPane(); }; pr.appendChild(pb);
      });
      listEl.appendChild(pr);
    }

    if (ch.playlistId) {
      if (plTracks.length) {
        const sh = document.createElement("li"); sh.className = "pl-section-head";
        sh.textContent = `YouTube Music (${plTracks.length})`;
        listEl.appendChild(sh);
        plTracks.forEach((pt, pi) => {
          const li = document.createElement("li"), row = document.createElement("div");
          const isCur = Boolean(NMR.audio.isNativePlaylist() && livePlTrack && livePlTrack.id === pt.id);
          row.className = "t-row" + (isCur ? " is-current" : "");
          const btn = document.createElement("button"); btn.type = "button"; btn.className = "t-play";
          const img = document.createElement("img"); img.className = "t-thumb"; img.loading = "lazy"; img.alt = "";
          img.src = `https://i.ytimg.com/vi/${pt.id}/default.jpg`; img.onerror = () => { img.src = "assets/art.jpg"; };
          const info = document.createElement("span"); info.className = "t-info";
          const b = document.createElement("b"); b.textContent = pt.title;
          const sm = document.createElement("small"); sm.textContent = pt.artist;
          info.append(b, sm); btn.append(img, info);
          btn.onclick = () => {
            tunedIdx = browsingIdx; updateStationChip();
            queue = []; queueIdx = -1;
            livePlTrack = { ...pt };
            updateNowPlaying(livePlTrack);
            if (NMR.audio.isNativePlaylist() && NMR.audio.getActivePlaylistId() === ch.playlistId) {
              NMR.audio.playPlaylistIndex(pi);
            } else {
              NMR.audio.loadPlaylist(ch.playlistId, pi, false);
            }
            renderSongsPane();
          };
          const heart = document.createElement("button"); heart.type = "button"; heart.className = "t-act";
          const lk = isLiked(pt); heart.setAttribute("aria-pressed", String(lk)); heart.textContent = lk ? "♥" : "♡";
          heart.onclick = () => toggleLike(pt);
          row.append(btn, heart); li.appendChild(row); listEl.appendChild(li);
        });
      } else {
        // Single calm inline status note for linked YouTube Music playlist
        const note = document.createElement("li"); note.className = "pl-inline-info";
        const msg = document.createElement("span");
        if (plSyncState[ch.playlistId] === "empty") {
          msg.textContent = "YT Music didn’t expose songs here (check if playlist is Public/Unlisted).";
        } else if (plSyncState[ch.playlistId] === "syncing") {
          msg.textContent = "Fetching song titles from YouTube Music…";
        } else {
          msg.textContent = `Linked playlist (${ch.playlistId}) — tap Sync YT above.`;
        }
        note.appendChild(msg);
        if (ch.playlistUrl) {
          const a = document.createElement("a"); a.href = ch.playlistUrl; a.target = "_blank"; a.rel = "noopener noreferrer";
          a.textContent = "Open ↗"; note.appendChild(a);
        }
        listEl.appendChild(note);
      }
      if (list.length) {
        const sh2 = document.createElement("li"); sh2.className = "pl-section-head"; sh2.style.marginTop = "8px";
        sh2.textContent = `Hearted Songs (${list.length})`;
        listEl.appendChild(sh2);
      } else {
        return;
      }
    } else if (!list.length) {
      const em = document.createElement("li"); em.className = "empty-box";
      const eh = document.createElement("h3"); eh.textContent = ch.label;
      const ep = document.createElement("p"); ep.textContent = ch.emptyHint || "Tap + Add to paste any YouTube link.";
      em.append(eh, ep);
      listEl.appendChild(em); return;
    }

    const canRem = ch.sourceType === "liked" || ch.sourceType === "custom";
    list.forEach((t, i) => listEl.appendChild(buildTrackRow(t, i, list, {
      stationIdx: browsingIdx, removable: canRem,
      onRemove: (ri) => {
        if (ch.sourceType === "liked") { liked.splice(ri, 1); NMR.storage.setLiked(liked); }
        else { const pl = playlists.find((p) => p.id === activePlaylistId); if (pl) { pl.tracks.splice(ri, 1); NMR.storage.setPlaylists(playlists); } }
        renderSongsPane(); if (pickerOpen) renderStations();
      }
    })));
  }
  const renderTracksPane = renderSongsPane;

  function renderSearchPane() {
    const q = searchQuery.trim().toLowerCase(), pool = [];
    chapters.forEach((ch, sIdx) => { if (ch.sourceType !== "liked" && ch.sourceType !== "custom") getStationTracks(ch).forEach((t) => pool.push({ ...t, _origin: ch.label, _sIdx: sIdx })); });
    liked.forEach((t) => pool.push({ ...t, _origin: "चिमणी’s", _sIdx: chapters.findIndex((c) => c.id === "chimani") }));
    const chmIdx = chapters.findIndex((c) => c.id === "chimani");
    if (chmIdx >= 0 && chapters[chmIdx].playlistId) {
      getCachedPlaylistTracks(chapters[chmIdx].playlistId).forEach((t) => pool.push({ ...t, _origin: "चिमणी’s YT", _sIdx: chmIdx }));
    }
    playlists.forEach((p) => p.tracks.forEach((t) => pool.push({ ...t, _origin: p.name, _sIdx: chapters.findIndex((c) => c.id === "mine") })));
    const hits = q ? pool.filter((t) => (t.title || "").toLowerCase().includes(q) || (t.artist || "").toLowerCase().includes(q) || (t._origin || "").toLowerCase().includes(q)) : pool.slice(0, 60);
    if (!hits.length) { $("searchList").innerHTML = `<li class="empty-box"><h3>No songs found</h3><p>Try another title, singer, or station name.</p></li>`; return; }
    $("searchList").replaceChildren(...hits.slice(0, 120).map((t, i) => buildTrackRow(t, i, hits, { origin: t._origin, stationIdx: t._sIdx, closeOnPlay: true })));
  }

  function renderMorePane() {
    $("dedicationTitle").textContent = cfg.dedication.to;
    $("dedicationBody").textContent = cfg.dedication.message;
    syncVizStyleUi();
    $("tileBgViz").setAttribute("aria-pressed", String(bgVizOn));
    $("tileMic").setAttribute("aria-pressed", String(NMR.visualizer.isMicActive()));
    $("tileRain").setAttribute("aria-pressed", String(rainOn));
    $("tileLightning").setAttribute("aria-pressed", String(lightningOn));
    $("tileZoom").setAttribute("aria-pressed", String(zoomOn));
    $("tileFilm").setAttribute("aria-pressed", String(filmGradeOn));
    $("tileTvAmbient").setAttribute("aria-pressed", String(NMR.tv ? NMR.tv.isAmbientEnabled() : true));
    $("tileLace").setAttribute("aria-pressed", String(laceOn));
    $("tilePetals").setAttribute("aria-pressed", String(petalsOn));
    $("tileSfx").setAttribute("aria-pressed", String(tuneSfxOn));
    $("tileTvVid").setAttribute("aria-pressed", String(tvVideoOn));
    $("tileScan").setAttribute("aria-pressed", String(scanlinesOn));
    $("tileShuffle").setAttribute("aria-pressed", String(shuffle));
    $("tileWp").setAttribute("aria-pressed", String(wallpaper === "veranda"));
    $("actCatRemove").hidden = !customCatSrc;
  }

  function playFromList(t, idx, list) {
    clearTimeout(autoSkipTimer); errSkipCount = 0;
    livePlTrack = null; queue = list.slice(); queueIdx = idx; restoredOffsetSec = 0;
    updateNowPlaying(t); NMR.audio.loadTrack(t, 0);
    if (mascotMode === "bumper") triggerMascotBumper(5200, false, null);
    savePlaybackState(true);
    if (sheetOpen && activeTab === "songs") renderSongsPane();
  }
  function nextTrack() {
    if (NMR.audio.isNativePlaylist()) { NMR.audio.playlistNext(); return; }
    if (!queue.length) { tuneToStation(tunedIdx, { startPlaying: true }); return; }
    if (shuffle && queue.length > 1) { let r = queueIdx; while (r === queueIdx) r = Math.floor(Math.random() * queue.length); playFromList(queue[r], r, queue); return; }
    playFromList(queue[(queueIdx + 1) % queue.length], (queueIdx + 1) % queue.length, queue);
  }
  function prevTrack() {
    if (NMR.audio.isNativePlaylist()) { NMR.audio.playlistPrev(); return; }
    if (!queue.length) return;
    playFromList(queue[(queueIdx - 1 + queue.length) % queue.length], (queueIdx - 1 + queue.length) % queue.length, queue);
  }
  function saveCurrentToPlaylist() {
    const cur = NMR.audio.isNativePlaylist() ? livePlTrack : queue[queueIdx]; if (!cur) { toast("Play a song first"); return; }
    const pl = playlists.find((p) => p.id === activePlaylistId) || playlists[0];
    if (!pl.tracks.some((x) => trackKey(x) === trackKey(cur))) { pl.tracks.push({ ...cur }); NMR.storage.setPlaylists(playlists); toast(`Saved to ${pl.name}`); renderTracksPane(); }
    else toast("Already saved");
  }
  function openAddModal(cid) {
    const sel = $("addTarget"); sel.replaceChildren();
    chapters.forEach((c) => { if (c.sourceType !== "custom") { const o = document.createElement("option"); o.value = "ch:" + c.id; o.textContent = c.label; if (c.id === cid) o.selected = true; sel.appendChild(o); } });
    playlists.forEach((p) => { const o = document.createElement("option"); o.value = "pl:" + p.id; o.textContent = `Playlist: ${p.name}`; if (cid === "mine" && p.id === activePlaylistId) o.selected = true; sel.appendChild(o); });
    $("addUrl").value = ""; $("addTitle").value = ""; $("addArtist").value = ""; $("addDialog").showModal();
  }

  function bindAnalogTuner(railId, needleId, freqId, nameId) {
    const rail = $(railId); let dragging = false, preview = tunedIdx;
    const isDock = railId === "dockTuner";
    const calc = (x) => {
      const r = rail.getBoundingClientRect();
      // Reserve right-edge readout pocket width on dockTuner so needle tracks the printed station span!
      const usableW = Math.max(1, isDock ? (r.width - 54) : r.width);
      const frac = Math.max(0, Math.min(1, (x - r.left) / usableW));
      if (isDock) {
        const idx = Math.max(0, Math.min(chapters.length - 1, Math.round(frac * (chapters.length - 1))));
        return { pct: Math.max(4, Math.min(96, frac * 100)), idx, freq: chapters[idx].freq };
      }
      const f = DIAL_MIN + frac * (DIAL_MAX - DIAL_MIN);
      let b = 0, bd = Infinity;
      chapters.forEach((c, i) => { const d = Math.abs(c.freq - f); if (d < bd) { bd = d; b = i; } });
      return { pct: Math.max(4, Math.min(96, frac * 100)), idx: b, freq: f };
    };
    rail.addEventListener("pointerdown", (e) => {
      dragging = true; rail.classList.add("is-dragging"); rail.setPointerCapture(e.pointerId);
      const res = calc(e.clientX); preview = res.idx;
      $(needleId).style.left = res.pct + "%";
      $(freqId).textContent = (isDock && mode === "tv") ? `CH ${String(preview + 1).padStart(2, "0")}` : (isDock ? res.freq.toFixed(1) : res.freq.toFixed(1) + " MHz");
      if (nameId && $(nameId)) $(nameId).textContent = chapters[preview].label;
      [...$("dockTunerPips").children].forEach((p, i) => p.classList.toggle("is-on", i === preview));
    });
    rail.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const res = calc(e.clientX);
      if (res.idx !== preview) { preview = res.idx; NMR.visualizer.playTuneStatic(tuneSfxOn && !NMR.audio.isMuted()); }
      $(needleId).style.left = res.pct + "%";
      $(freqId).textContent = (isDock && mode === "tv") ? `CH ${String(preview + 1).padStart(2, "0")}` : (isDock ? res.freq.toFixed(1) : res.freq.toFixed(1) + " MHz");
      if (nameId && $(nameId)) $(nameId).textContent = chapters[preview].label;
      [...$("dockTunerPips").children].forEach((p, i) => p.classList.toggle("is-on", i === preview));
    });
    const end = (e) => {
      if (!dragging) return; dragging = false; rail.classList.remove("is-dragging");
      try { rail.releasePointerCapture(e.pointerId); } catch {}
      tuneToStation(preview, { startPlaying: true });
    };
    rail.addEventListener("pointerup", end); rail.addEventListener("pointercancel", end);
  }

  function bindSheetSwipe() {
    const area = $("sheetHandleArea"), sheet = $("sheet"); let sy = 0, dy = 0, dr = false;
    area.addEventListener("pointerdown", (e) => { dr = true; sy = e.clientY; dy = 0; sheet.classList.add("is-dragging"); area.setPointerCapture(e.pointerId); });
    area.addEventListener("pointermove", (e) => { if (!dr) return; dy = Math.max(0, e.clientY - sy); sheet.style.transform = `translate(-50%, ${dy}px)`; });
    const done = (e) => { if (!dr) return; dr = false; sheet.classList.remove("is-dragging"); sheet.style.transform = ""; try { area.releasePointerCapture(e.pointerId); } catch {} if (dy > 85) setSheetOpen(false); };
    area.addEventListener("pointerup", done); area.addEventListener("pointercancel", done);
  }

  function bindTvSwipe() {
    const scr = $("tvScreen"); let sx = 0;
    scr.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
    scr.addEventListener("touchend", (e) => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 65) { if (mode === "tv") stepTvProgramme(dx < 0 ? 1 : -1); else stepStation(dx < 0 ? 1 : -1); } }, { passive: true });
  }

  function bindGlassPointerSheen() {
    const dock = $("glassDock");
    dock.addEventListener("pointermove", (e) => {
      const r = dock.getBoundingClientRect();
      dock.style.setProperty("--mx", ((e.clientX - r.left) / Math.max(1, r.width) * 100).toFixed(1) + "%");
      dock.style.setProperty("--my", ((e.clientY - r.top) / Math.max(1, r.height) * 100).toFixed(1) + "%");
    }, { passive: true });
  }

  function init() {
    mode = "radio";
    document.body.classList.remove("mode-tv", "tv-power-off");
    $("segSwitch").dataset.mode = "radio";
    $("segRadio").setAttribute("aria-pressed", "true");
    $("segTv").setAttribute("aria-pressed", "false");
    try {
      const params = new URLSearchParams(location.hash.slice(1));
      if (params.has("m") && params.get("m") !== "radio") {
        params.set("m", "radio");
        history.replaceState(null, "", location.pathname + location.search + "#" + params.toString());
      }
    } catch {}
    document.body.classList.toggle("no-scanlines", !scanlinesOn);
    document.body.classList.toggle("no-lace", !laceOn);
    document.body.classList.toggle("zoom-on", zoomOn);
    document.body.classList.toggle("film-grade", filmGradeOn);
    document.body.classList.toggle("is-storming", rainOn);
    $("stormChip").setAttribute("aria-pressed", String(rainOn));

    applyDockGlass(dockAlpha);
    applyMastheadGlow(mastheadGlow);
    applyWallpaper(wallpaper);
    restoreSavedCustomCat();


    // ---- Restore EXACT station, song, timestamp & mode BEFORE YouTube loads! ----
    const restored = parseInitialRestore();
    if (restored && restored.track) {
      isRestoring = true;
      tunedIdx = restored.idx;
      browsingIdx = restored.idx;
      queue = restored.list.slice();
      queueIdx = restored.trackIdx;
      restoredOffsetSec = restored.positionSec;
      restoredWasPlaying = restored.wasPlaying;
      updateNowPlaying(restored.track);
      // Always open on the Radio home page; restore the song/station, not the TV view.
      isRestoring = false;
    }

    setPlayIcons(false);
    renderDockDialMarks();
    renderFmPips();
    updateStationChip();
    renderStations();
    setAppVolume(NMR.audio.getVolume(), false);

    NMR.visualizer.init({ petals: petalsOn, rain: false, lightning: lightningOn, bgViz: bgVizOn, style: vizStyle, wallpaper });
    syncVizStyleUi(); syncBurstUi(); syncDockGlowStates(); syncMascotUi(); renderMorePane();
    if (NMR.tv) {
      NMR.tv.init({
        callbacks: {
          onUpdate: (snap) => {
            renderTvVisualState(snap);
            if ($("tvGuideDialog") && $("tvGuideDialog").open) renderTvGuide();
          },
          onPlayStart: () => {
            if (NMR.audio.isPlayingNow()) NMR.audio.pause();
          },
          onAutoAdvance: (snap) => {
            if (mode === "tv" && snap.now) showTvOsd(`NEXT · ${snap.now.title.slice(0, 20).toUpperCase()}`);
          },
          onError: (err) => {
            if (mode === "tv") toast(err && err.message ? err.message : "Programme unavailable");
          }
        }
      });
      NMR.tv.setRoomActive(mode === "tv");
      renderTvVisualState();
    }
    registerMediaSessionHandlers();

    const initVid = (restored && restored.track && restored.track.id) ? restored.track.id : cfg.defaultVideoId;
    const initStart = (restored && restored.track) ? ((Number(restored.track.start) || 0) + restoredOffsetSec) : 0;

    NMR.audio.initYouTube({
      onReady: () => {
        setAppVolume(NMR.audio.getVolume(), false);
        if (restored && restored.track) {
          if (restored.playlistId) {
            livePlTrack = { ...restored.track, playlistId: restored.playlistId, playlistIndex: restored.playlistIndex || 0 };
            NMR.audio.loadPlaylist(restored.playlistId, restored.playlistIndex || 0, !restoredWasPlaying);
          } else {
            NMR.audio.cueTrack(restored.track, restoredOffsetSec);
            if (restoredWasPlaying) NMR.audio.play();
          }
          setStatusSub(`${restored.track.artist || "Music"} · ${chapters[tunedIdx].label}`);
          if (restoredOffsetSec > 0) $("timeCur").textContent = fmt(restoredOffsetSec);
        } else {
          setStatusSub("Tap play to listen");
        }
        syncTvIframe();
      },
      onVideoInfo: async (vd) => {
        if (!vd || !vd.id) return;
        const pid = vd.playlistId || NMR.audio.getActivePlaylistId();
        let title = vd.title, artist = vd.artist;
        const cachedMeta = (pid && ytPlCache[pid] && ytPlCache[pid].meta && ytPlCache[pid].meta[vd.id]) || null;
        if (!title && cachedMeta) { title = cachedMeta.title; artist = cachedMeta.artist; }
        livePlTrack = {
          id: vd.id,
          title: title || "Loading song…",
          artist: artist || "चिमणी’s Playlist",
          start: 0, end: 0,
          playlistId: pid,
          playlistIndex: vd.playlistIndex || 0
        };
        updateNowPlaying(livePlTrack);
        if (pid) stationMemory[chapters[tunedIdx].id] = vd.playlistIndex || 0;
        if (!title) {
          const m = await NMR.audio.lookupOEmbed(vd.id);
          if (m && m.title && livePlTrack && livePlTrack.id === vd.id) {
            livePlTrack.title = m.title;
            livePlTrack.artist = m.artist || "YouTube Music";
            if (pid) {
              if (!ytPlCache[pid]) ytPlCache[pid] = { ids: [], meta: {} };
              if (!ytPlCache[pid].meta) ytPlCache[pid].meta = {};
              ytPlCache[pid].meta[vd.id] = { title: m.title, artist: m.artist || "YouTube Music" };
              NMR.storage.setYtPlaylistCache(ytPlCache);
            }
            updateNowPlaying(livePlTrack);
          }
        }
        if (sheetOpen && activeTab === "songs") renderSongsPane();
      },
      onPlaylistEmpty: (pid) => {
        if (!pid) return;
        plSyncState[pid] = "empty";
        if (sheetOpen && activeTab === "songs") renderSongsPane();
      },
      onPlaylistIds: (pid, ids) => {
        if (!pid || !Array.isArray(ids) || !ids.length) return;
        plSyncState[pid] = "ok";
        if (!ytPlCache[pid]) ytPlCache[pid] = { ids: [], meta: {} };
        ytPlCache[pid].ids = ids.slice();
        NMR.storage.setYtPlaylistCache(ytPlCache);
        if (sheetOpen && pickerOpen) renderStations();
        if (sheetOpen && activeTab === "songs") renderSongsPane();
        resolvePlaylistOEmbeds(pid);
      },
      onPlayState: (on) => {
        if (on) errSkipCount = 0;
        document.body.classList.toggle("is-playing", on);
        NMR.visualizer.setPlaying(on);
        setPlayIcons(on);
        if (on && !NMR.audio.isNativePlaylist()) setStatusSub();
        else if (on && livePlTrack) updateNowPlaying(livePlTrack);
        updateMediaSession(NMR.audio.isNativePlaylist() ? livePlTrack : queue[queueIdx], on);
        savePlaybackState(true);
        if (mode === "tv") syncTvIframe();
        if (sheetOpen) renderStations();
      },
      onStatus: (msg) => setStatusSub(msg),
      onEnded: nextTrack,
      onError: (msg) => {
        setStatusSub(msg); toast(msg);
        if (!NMR.audio.isNativePlaylist() && queue.length > 1 && errSkipCount < 3) {
          errSkipCount++; clearTimeout(autoSkipTimer); autoSkipTimer = setTimeout(nextTrack, 2200);
        }
      }
    }, initVid, initStart);

    // Flush exact song & second before Desktop/Mobile reload, lock screen, or tab switch
    window.addEventListener("pagehide", () => savePlaybackState(true));
    window.addEventListener("beforeunload", () => savePlaybackState(true));
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) savePlaybackState(true);
      // NEVER pause audio on visibilitychange!
    });

    // Interactive slow-motion full-screen stars/bubbles celebration on playbar & TV trio taps!
    const handleCatPartyTap = (anchor) => {
      if (!NMR.audio.isMuted() && tuneSfxOn) NMR.visualizer.playCatChirp();
      triggerMascotBumper(5600, true, anchor);
      if (mode !== "tv" && !NMR.audio.isPlayingNow() && !NMR.audio.isNativePlaylist() && queueIdx < 0) {
        tuneToStation(tunedIdx, { startPlaying: true });
      } else {
        toast(CAT_QUIPS[Math.floor(Math.random() * CAT_QUIPS.length)]);
      }
    };
    $("playbarTrio").onclick = () => handleCatPartyTap($("playbarTrio"));
    $("tvTrio").onclick = () => handleCatPartyTap($("tvTrio"));
    ["always", "bumper", "off"].forEach((m) => {
      const b = $("ms-" + m);
      if (b) b.onclick = () => {
        mascotMode = m; NMR.storage.setStr("mascotMode", m);
        syncMascotUi();
        const actEl = mode === "tv" ? $("tvTrio") : $("playbarTrio");
        if (m !== "off") triggerMascotBumper(4200, m === "bumper", actEl);
        toast(m === "always" ? "Dancing trio always visible" : (m === "bumper" ? "Trio pops up on tap & song change" : "Dancing trio hidden"));
      };
    });
    ["stars", "bubbles", "both"].forEach((bk) => {
      const el = $("bs-" + bk);
      if (el) el.onclick = () => {
        burstStyle = bk; NMR.storage.setStr("burstStyle", bk);
        syncBurstUi();
        fireFullScreenBurst(mode === "tv" ? $("tvTrio") : $("playbarTrio"));
        toast(bk === "stars" ? "Slow-mo stars on tap" : (bk === "bubbles" ? "Slow-mo bubbles on tap" : "Stars & bubbles on tap"));
      };
    });

    $("brandMasthead").onclick = () => { pulseStageZoom(); setSheetTab("more"); setSheetOpen(true); };
    if ($("miniBrandBtn")) $("miniBrandBtn").onclick = () => { setSheetTab("more"); setSheetOpen(true); };
    $("segRadio").onclick = () => setMode("radio");
    $("segTv").onclick = () => setMode("tv");

    const togglePlay = () => {
      if (!NMR.audio.isReady()) { toast("Connecting to music…"); return; }
      if (!NMR.audio.isNativePlaylist() && (queueIdx < 0 || !queue.length)) { tuneToStation(tunedIdx, { startPlaying: true }); return; }
      if (!NMR.audio.getCurrentTrack()) { NMR.audio.loadTrack(queue[queueIdx], restoredOffsetSec); return; }
      NMR.audio.togglePlay();
    };
    $("playBtn").onclick = togglePlay; $("vizPlayBtn").onclick = togglePlay;
    $("nextBtn").onclick = nextTrack; $("vizNextBtn").onclick = nextTrack; $("prevBtn").onclick = prevTrack;
    $("heartBtn").onclick = () => toggleLike(NMR.audio.isNativePlaylist() ? livePlTrack : queue[queueIdx]);

    $("seekSlider").oninput = (e) => {
      const f = Number(e.target.value) / 1000;
      $("seekTrack").style.setProperty("--pct", (f * 100).toFixed(2) + "%");
      NMR.audio.seekFraction(f);
      savePlaybackState(true);
    };

    $("nowMeta").onclick = () => openPlayingSongs(false);
    $("openStationsBtn").onclick = () => openPlayingSongs(false);
    $("toggleStationPickerBtn").onclick = () => setPickerOpen(!pickerOpen);
    $("openMoreBtn").onclick = () => { setSheetTab("more"); setSheetOpen(true); };
    $("stormChip").onclick = () => toggleStorm();
    $("openVizBtn").onclick = () => setFullViz(true);
    $("vizExitBtn").onclick = () => setFullViz(false);
    $("vizStyleBtn").onclick = () => { vizStyle = NMR.visualizer.cycleStyle(); NMR.storage.setStr("vizStyle", vizStyle); syncVizStyleUi(); toast(STYLE_LABELS[vizStyle]); };
    $("tvChPrev").onclick = () => { flashBtn("tvChPrev"); stepTvProgramme(-1); };
    $("tvChNext").onclick = () => { flashBtn("tvChNext"); stepTvProgramme(1); };
    $("shuffleDockBtn").onclick = () => { shuffle = !shuffle; syncDockGlowStates(); renderMorePane(); toast(shuffle ? "Shuffle on" : "Shuffle off"); };
    $("muteDockBtn").onclick = () => { const m = NMR.audio.toggleMute(); syncDockGlowStates(); toast(m ? "Muted" : "Unmuted"); };

    // Fixed Wooden CRT Controls + Dedicated v23 #tvDeck Controls
    const toggleTvPower = () => {
      if (!NMR.tv) return;
      const nextPwr = !NMR.tv.getSnapshot().powerOn;
      tvPowerOn = nextPwr;
      NMR.tv.setPower(nextPwr);
      NMR.visualizer.playTuneStatic(tuneSfxOn);
      if (!nextPwr) {
        toast("TV on standby");
      } else {
        NMR.visualizer.triggerTvStaticBurst(16);
        setTimeout(syncTvIframe, 120);
        const s = NMR.tv.getSnapshot();
        showTvOsd(s.tuned && s.channel ? `CH ${String(s.channel.number).padStart(2, "0")} · ON` : "नेझुको TELEVISION");
      }
      renderTvVisualState();
    };
    const toggleTvPlayAction = () => {
      if (!NMR.tv) return;
      if (NMR.audio.isPlayingNow()) NMR.audio.pause();
      if (!NMR.tv.isTuned()) { tuneTvByIdOrIndex(NMR.tv.getSnapshot().chIdx, 0); return; }
      NMR.tv.togglePlay();
    };

    $("tvChDown").onclick = () => stepTvProgramme(-1);
    $("tvChUp").onclick   = () => stepTvProgramme(1);
    $("tvVolDown").onclick = () => setAppVolume((mode === "tv" && NMR.tv ? NMR.tv.getSnapshot().volume : NMR.audio.getVolume()) - 5, true);
    $("tvVolUp").onclick   = () => setAppVolume((mode === "tv" && NMR.tv ? NMR.tv.getSnapshot().volume : NMR.audio.getVolume()) + 5, true);
    $("tvVolSlider").oninput = (e) => setAppVolume(e.target.value, true);
    $("tvKeyPwr").onclick = toggleTvPower;
    $("tvKeyPlay").onclick = () => (mode === "tv" ? toggleTvPlayAction() : togglePlay());
    $("tvKeyVid").onclick = () => { tvVideoOn = !tvVideoOn; syncTvIframe(); syncTvControls(); syncMascotUi(); renderMorePane(); showTvOsd(tvVideoOn ? "VIDEO IN" : "SPLASH"); };
    $("tvKeyCrt").onclick = () => { scanlinesOn = !scanlinesOn; NMR.storage.setBool("scanlines", scanlinesOn); document.body.classList.toggle("no-scanlines", !scanlinesOn); syncTvControls(); renderMorePane(); showTvOsd(scanlinesOn ? "CRT LINES ON" : "CRT LINES OFF"); };
    $("tvKeyDim").onclick = () => { tvDimmed = !tvDimmed; document.body.classList.toggle("tv-dimmed", tvDimmed); syncTvControls(); showTvOsd(tvDimmed ? "CONTRAST LOW" : "CONTRAST NORM"); };
    const roomLamp = $("tvRoomLamp");
    if (roomLamp) roomLamp.onclick = () => {
      const dark = !document.body.classList.contains("tv-room-lights-off");
      document.body.classList.toggle("tv-room-lights-off", dark);
      roomLamp.setAttribute("aria-pressed", String(dark));
      roomLamp.setAttribute("aria-label", dark ? "Turn room lights on" : "Turn room lights off");
      roomLamp.querySelector("small").textContent = dark ? "LIGHTS OFF" : "LAMP";
      toast(dark ? "Room lights off · TV stays bright" : "Room lights on");
    };
    const roomCandles = $("tvRoomCandles");
    if (roomCandles) roomCandles.onclick = () => {
      const lit = !document.body.classList.contains("tv-room-candles-on");
      document.body.classList.toggle("tv-room-candles-on", lit);
      roomCandles.setAttribute("aria-pressed", String(lit));
      roomCandles.setAttribute("aria-label", lit ? "Extinguish the candles" : "Light the candles");
      roomCandles.querySelector("small").textContent = lit ? "CANDLES ON" : "CANDLES";
      toast(lit ? "Candles lit" : "Candles off");
    };
    $("tvKeyMenu").onclick = openTvGuide;
    $("tvGuideClose").onclick = () => $("tvGuideDialog").close();

    $("tvSplashWatchBtn").onclick = () => tuneTvByIdOrIndex(NMR.tv ? NMR.tv.getSnapshot().chIdx : 0, 0);
    $("tvSplashGuideBtn").onclick = openTvGuide;

    $("tvSignalNextBtn").onclick = () => { if (NMR.tv) NMR.tv.nextEpisode(false); };
    $("tvSignalGuideBtn").onclick = openTvGuide;

    $("tvDeckPwrBtn").onclick = toggleTvPower;
    $("tvDeckChPrev").onclick = () => stepTvProgramme(-1);
    $("tvDeckChNext").onclick = () => stepTvProgramme(1);
    $("tvDeckEpPrev").onclick = () => { if (NMR.tv) { NMR.tv.prevEpisode(); NMR.visualizer.triggerTvStaticBurst(9); } };
    $("tvDeckEpNext").onclick = () => { if (NMR.tv) { NMR.tv.nextEpisode(false); NMR.visualizer.triggerTvStaticBurst(9); } };
    $("tvDeckPlayBtn").onclick = toggleTvPlayAction;
    $("tvDeckSurfBtn").onclick = () => {
      if (!NMR.tv) return;
      if (NMR.audio.isPlayingNow()) NMR.audio.pause();
      tvVideoOn = true;
      const snap = NMR.tv.surpriseMe();
      NMR.visualizer.triggerTvStaticBurst(16);
      NMR.visualizer.playTuneStatic(tuneSfxOn && !snap.muted);
      if (snap && snap.channel) {
        showTvOsd(`SURF · ${snap.channel.shortLabel.toUpperCase()}`);
        toast(`Tuned CH ${String(snap.channel.number).padStart(2, "0")} · ${snap.channel.name}`);
      }
    };
    $("tvDeckFavBtn").onclick = () => {
      if (!NMR.tv) return;
      const added = NMR.tv.toggleFavorite();
      toast(added ? "Added to TV Favourites ★" : "Removed from TV Favourites");
    };
    $("tvDeckVolSlider").oninput = (e) => { if (NMR.tv) NMR.tv.setVolume(e.target.value); };
    $("tvDeckMuteBtn").onclick = () => {
      if (!NMR.tv) return;
      const m = NMR.tv.toggleMute();
      toast(m ? "TV muted" : "TV unmuted");
    };
    $("tvDeckSeek").oninput = (e) => {
      if (!NMR.tv) return;
      NMR.tv.seekFraction(Number(e.target.value) / 1000);
    };
    $("tvDeckGuideBtn").onclick = openTvGuide;

    $("tvGuideSurpriseBtn").onclick = () => {
      $("tvGuideDialog").close();
      $("tvDeckSurfBtn").click();
    };


    // Sheet & More
    $("sheetBackdrop").onclick = () => setSheetOpen(false);
    $("sheetCloseBtn").onclick = () => setSheetOpen(false);
    ["songs", "search", "more"].forEach((t) => { $("tabBtn-" + t).onclick = () => setSheetTab(t); });
    $("searchInput").oninput = (e) => { searchQuery = e.target.value; renderSearchPane(); };
    NMR.visualizer.STYLES.forEach((s) => { const b = $("vs-" + s); if (b) b.onclick = () => { setVizStyle(s); toast(STYLE_LABELS[s]); }; });

    $("volSlider").oninput = (e) => setAppVolume(e.target.value, false);
    $("mastheadGlowSlider").oninput = (e) => applyMastheadGlow(e.target.value);
    $("glassSlider").oninput = (e) => applyDockGlass(e.target.value);

    $("tileWp").onclick = () => { const n = wallpaper === "veranda" ? "classic" : "veranda"; applyWallpaper(n); toast(n === "veranda" ? "Veranda wallpaper" : "Classic artwork"); };
    $("tileTvAmbient").onclick = () => { if (!NMR.tv) return; const nxt = !NMR.tv.isAmbientEnabled(); NMR.tv.setAmbientEnabled(nxt); renderMorePane(); toast(nxt ? "TV room dust & glow on" : "TV room dust paused"); };
    $("tileLace").onclick = () => { laceOn = !laceOn; NMR.storage.setBool("laceOn", laceOn); document.body.classList.toggle("no-lace", !laceOn); renderMorePane(); toast(laceOn ? "Lace TV cover on" : "Lace TV cover off"); };
    $("tileBgViz").onclick = () => { bgVizOn = !bgVizOn; NMR.storage.setBool("bgViz", bgVizOn); NMR.visualizer.setBgViz(bgVizOn); syncDockGlowStates(); renderMorePane(); };
    $("tileMic").onclick = async () => {
      if (NMR.visualizer.isMicActive()) { NMR.visualizer.disableMicSync(); renderMorePane(); toast("Ambient Flow active"); return; }
      try { await NMR.visualizer.enableMicSync(); renderMorePane(); toast("Live Beat Sync active"); }
      catch { NMR.visualizer.disableMicSync(); renderMorePane(); toast("Mic blocked — using Ambient Flow"); }
    };
    $("tileRain").onclick = () => toggleStorm();
    $("tileLightning").onclick = () => { lightningOn = !lightningOn; NMR.storage.setBool("lightning", lightningOn); NMR.visualizer.setLightning(lightningOn); renderMorePane(); if (lightningOn && rainOn) NMR.visualizer.triggerLightning(); };
    $("tileZoom").onclick = () => { zoomOn = !zoomOn; NMR.storage.setBool("zoom", zoomOn); document.body.classList.toggle("zoom-on", zoomOn); renderMorePane(); };
    $("tileFilm").onclick = () => { filmGradeOn = !filmGradeOn; NMR.storage.setBool("filmGrade", filmGradeOn); document.body.classList.toggle("film-grade", filmGradeOn); renderMorePane(); };
    $("tileHowl").onclick = () => { NMR.visualizer.playWolfHowl(); toast("The Black Wolf howls under the moon"); };
    $("tilePetals").onclick = () => { petalsOn = !petalsOn; NMR.storage.setBool("petals", petalsOn); NMR.visualizer.setPetals(petalsOn); renderMorePane(); };
    $("tileSfx").onclick = () => { tuneSfxOn = !tuneSfxOn; NMR.storage.setBool("tuneSfx", tuneSfxOn); renderMorePane(); if (tuneSfxOn) NMR.visualizer.playTuneStatic(true); };
    $("tileScan").onclick = () => { scanlinesOn = !scanlinesOn; NMR.storage.setBool("scanlines", scanlinesOn); document.body.classList.toggle("no-scanlines", !scanlinesOn); syncTvControls(); renderMorePane(); };
    $("tileTvVid").onclick = () => { tvVideoOn = !tvVideoOn; syncTvIframe(); syncTvControls(); renderMorePane(); };
    $("tileShuffle").onclick = () => { shuffle = !shuffle; syncDockGlowStates(); renderMorePane(); toast(shuffle ? "Shuffle on" : "Shuffle off"); };

    // Swap Custom Cat GIF/MP4 (works inside the same circular playbar medallion!)
    $("actCatUpload").onclick = () => { $("catUrlInput").value = NMR.storage.getStr("customCatUrl", ""); $("catDialog").showModal(); };
    $("catCancelBtn").onclick = () => $("catDialog").close();
    $("catPickFileBtn").onclick = () => { $("catDialog").close(); $("catFileInput").click(); };
    $("catForm").onsubmit = (e) => {
      e.preventDefault(); const raw = $("catUrlInput").value.trim();
      if (!raw) return; try { new URL(raw); } catch { toast("Enter a valid https:// URL"); return; }
      NMR.storage.removeKey("customCat"); NMR.storage.setStr("customCatUrl", raw);
      customCatSrc = raw; customCatIsVid = /\.(mp4|webm)(\?|$)/i.test(raw);
      mascotMode = "always"; NMR.storage.setStr("mascotMode", "always"); syncMascotUi(); renderMorePane();
      $("catDialog").close(); toast("Custom cats updated on playbar & TV!");
    };
    $("catFileInput").onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      customCatIsVid = f.type.startsWith("video/"); customCatSrc = URL.createObjectURL(f);
      NMR.storage.removeKey("customCatUrl");
      mascotMode = "always"; NMR.storage.setStr("mascotMode", "always"); syncMascotUi();
      if (f.size <= 1.8 * 1024 * 1024) {
        const fr = new FileReader(); fr.onload = () => { try { NMR.storage.setStr("customCat", fr.result); } catch {} }; fr.readAsDataURL(f);
        toast("Custom cats saved on playbar & TV!");
      } else toast("Loaded for this session (over 1.8 MB)");
      renderMorePane(); e.target.value = "";
    };
    $("actCatRemove").onclick = () => {
      customCatSrc = null; customCatIsVid = false;
      NMR.storage.removeKey("customCat"); NMR.storage.removeKey("customCatUrl");
      syncCatVisual(NMR.audio.isPlayingNow()); renderMorePane(); toast("Restored the 3 dancing kittens!");
    };

    $("actStrike").onclick = () => { if (!rainOn) toggleStorm(true); setTimeout(() => NMR.visualizer.triggerLightning(), 160); };
    $("actOpenGuide").onclick = () => { setSheetOpen(false); if (mode !== "tv") setMode("tv", true); openTvGuide(); };
    $("actPass").onclick = () => {
      const cur = NMR.audio.isNativePlaylist() ? livePlTrack : queue[queueIdx], ch = chapters[tunedIdx];
      $("psTop").textContent = `${cfg.dedication.to} · ${ch.freq.toFixed(1)} MHz`;
      $("psSong").textContent = cur ? cur.title : "Midnight Session";
      $("psArtist").textContent = cur ? cur.artist : "Nezuko · Black Wolf · चिमणी";
      $("psStation").textContent = ch.label; $("psMode").textContent = mode === "tv" ? "नेझुको TELEVISION" : (fullViz ? "Visualizer" : "Midnight Radio");
      $("psClock").textContent = `${$("clockHm").textContent}:${$("clockSec").textContent}`; $("passDialog").showModal();
    };
    $("passCloseBtn").onclick = () => $("passDialog").close();
    const getPassBlob = () => {
      const cur = NMR.audio.isNativePlaylist() ? livePlTrack : queue[queueIdx], ch = chapters[tunedIdx];
      return NMR.pass.generateBlob({ dedicationTo: cfg.dedication.to, freq: ch.freq, title: cur ? cur.title : "Midnight Session", artist: cur ? cur.artist : "Nezuko · Black Wolf · चिमणी", station: ch.label, modeLabel: mode === "tv" ? "नेझुको TELEVISION" : "Midnight Radio", clock: `${$("clockHm").textContent}:${$("clockSec").textContent}` });
    };
    $("passSaveBtn").onclick = async () => { const b = await getPassBlob(); if (!b) return; const u = URL.createObjectURL(b); const a = document.createElement("a"); a.href = u; a.download = "chimani-midnight-pass.png"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1500); toast("Saved pass image"); };
    $("passShareBtn").onclick = async () => { const b = await getPassBlob(); if (!b) return; const f = new File([b], "chimani-midnight-pass.png", { type: "image/png" }); try { if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: "चिमणी" }); else $("passSaveBtn").click(); } catch {} };
    $("actShare").onclick = async () => { savePlaybackState(true); try { if (navigator.share) await navigator.share({ title: "चिमणी · Midnight Radio", url: location.href }); else if (navigator.clipboard) { await navigator.clipboard.writeText(location.href); toast("Link with current song copied!"); } } catch {} };
    $("actBackup").onclick = () => { const b = new Blob([JSON.stringify(NMR.storage.exportSnapshot(), null, 2)], { type: "application/json" }); const u = URL.createObjectURL(b); const a = document.createElement("a"); a.href = u; a.download = "chimani-radio-backup.json"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1500); toast("Backup downloaded"); };
    $("actRestore").onclick = () => $("importFile").click();
    // Complete PWA Install App UX (Native prompt on Chrome/Brave/Edge + polished guide fallback on iOS/others)
    const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    const syncInstallUi = () => {
      const done = isStandalone();
      $("railInstallBtn").hidden = done;
      $("installCardBtn").textContent = done ? "Installed ✓" : "Install";
      $("installCardBtn").classList.toggle("is-done", done);
      $("installCardBtn").disabled = done;
      $("installCardSub").textContent = done
        ? "Running as an installed app"
        : (location.host ? `${location.host} · Add to home screen` : "Add to your home screen as an app");
    };
    const openInstallGuide = () => {
      $("installHostLabel").textContent = location.host || "Nezuko’s Midnight Radio";
      const ua = navigator.userAgent || "";
      const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
      const ul = $("installGuideList");
      if (isIOS) {
        ul.innerHTML = '<li><b>1.</b> Tap the <b>Share</b> button at the bottom of Safari.</li><li><b>2.</b> Scroll down and tap <b>Add to Home Screen</b>, then tap <b>Add</b>.</li>';
      } else {
        ul.innerHTML = '<li><b>1.</b> Tap your browser menu (<b>⋮</b>) in the top-right corner of Chrome or Brave.</li><li><b>2.</b> Tap <b>Install app</b> or <b>Add to Home screen</b>, then confirm <b>Install</b>.</li><li><b>Tip:</b> Once this site is open over HTTPS, use “Add to Home screen” if “Install app” is not offered.</li>';
      }
      $("installDialog").showModal();
    };
    const triggerInstall = async () => {
      if (isStandalone()) { toast("Already installed!"); return; }
      if (installPrompt) {
        try {
          installPrompt.prompt();
          const choice = await installPrompt.userChoice;
          if (choice && choice.outcome === "accepted") toast("Installing चिमणी…");
        } catch {
          openInstallGuide();
        }
        installPrompt = null;
        return;
      }
      openInstallGuide();
    };
    $("railInstallBtn").onclick = triggerInstall;
    $("installCardBtn").onclick = triggerInstall;
    $("installCancelBtn").onclick = () => $("installDialog").close();
    $("installOkBtn").onclick = () => $("installDialog").close();
    window.addEventListener("appinstalled", () => {
      installPrompt = null;
      syncInstallUi();
      toast("चिमणी installed to Home Screen!");
    });
    syncInstallUi();

    // Register Service Worker (required for Chromium/Brave native Install App popup!)
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }

    $("addCancelBtn").onclick = () => $("addDialog").close();
    $("addForm").onsubmit = async (e) => {
      e.preventDefault(); const vid = NMR.audio.parseYouTubeId($("addUrl").value.trim());
      if (!vid) { toast("Enter a valid YouTube link or 11-char ID"); return; }
      let title = $("addTitle").value.trim(), artist = $("addArtist").value.trim();
      if (!title) { const meta = await NMR.audio.lookupOEmbed(vid); if (meta) { title = meta.title; if (!artist) artist = meta.artist; } }
      if (!title) title = `YouTube Track (${vid})`; if (!artist) artist = "Added song";
      const nt = { title, artist, id: vid, start: 0, end: 0 }, tgt = $("addTarget").value;
      if (tgt.startsWith("pl:")) { const pl = playlists.find((p) => p.id === tgt.slice(3)); if (pl) { pl.tracks.push(nt); NMR.storage.setPlaylists(playlists); } }
      else { const cid = tgt.slice(3); if (cid === "chimani") { liked.unshift(nt); NMR.storage.setLiked(liked); } else { if (!chapterAdditions[cid]) chapterAdditions[cid] = []; chapterAdditions[cid].push(nt); NMR.storage.setChapterAdditions(chapterAdditions); } }
      $("addDialog").close(); toast(`Added “${title}”`); renderTracksPane(); renderStations();
    };
    $("plCancelBtn").onclick = () => $("playlistDialog").close();
    $("playlistForm").onsubmit = (e) => {
      e.preventDefault(); const n = $("plModalName").value.trim(); if (!n) return;
      if (plModalMode === "rename") { const pl = playlists.find((p) => p.id === activePlaylistId); if (pl) pl.name = n; }
      else { const np = { id: "pl-" + Date.now(), name: n, tracks: [] }; playlists.push(np); activePlaylistId = np.id; }
      NMR.storage.setPlaylists(playlists); $("playlistDialog").close(); renderTracksPane(); toast(`Saved “${n}”`);
    };
    $("confirmCancelBtn").onclick = () => { confirmCb = null; $("confirmDialog").close(); };
    $("confirmOkBtn").onclick = () => { const fn = confirmCb; confirmCb = null; $("confirmDialog").close(); if (fn) fn(); };
    $("importFile").onchange = (e) => {
      const f = e.target.files[0]; if (!f) return; const r = new FileReader();
      r.onload = () => { try { NMR.storage.importSnapshot(JSON.parse(r.result)); liked = NMR.storage.getLiked(); playlists = NMR.storage.getPlaylists(); chapterAdditions = NMR.storage.getChapterAdditions(); activePlaylistId = playlists[0].id; if (NMR.tv) NMR.tv.rebuild(); renderTracksPane(); renderStations(); renderTvGuide(); toast("Backup restored"); } catch { toast("Invalid backup JSON"); } };
      r.readAsText(f); e.target.value = "";
    };

    bindAnalogTuner("dockTuner", "dockTunerNeedle", "dockTunerFreq", null);
    bindSheetSwipe(); bindTvSwipe(); bindGlassPointerSheen();
    syncLayoutHeights();
    if (window.ResizeObserver) {
      const dockRo = new ResizeObserver(() => { syncLayoutHeights(); if (mode === "tv") syncTvIframe(); });
      dockRo.observe($("glassDock"));
      if ($("tvDeck")) dockRo.observe($("tvDeck"));
    }
    window.addEventListener("resize", syncTvIframe);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", syncTvIframe);
    window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; syncInstallUi(); });

    window.addEventListener("keydown", (e) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
      if (document.querySelector("dialog[open]") && e.key !== "Escape") return;
      const k = e.key.toLowerCase();
      if (e.key === "Escape") { if (sheetOpen) setSheetOpen(false); else if (fullViz) setFullViz(false); return; }
      if (k === " ") { e.preventDefault(); if (mode === "tv") toggleTvPlayAction(); else togglePlay(); }
      else if (k === "n") nextTrack(); else if (k === "p") prevTrack();
      else if (k === "t") setMode(mode === "tv" ? "radio" : "tv");
      else if (mode === "tv" && (e.key === "ArrowUp" || e.key === "ArrowRight")) { e.preventDefault(); stepTvProgramme(1); }
      else if (mode === "tv" && (e.key === "ArrowDown" || e.key === "ArrowLeft")) { e.preventDefault(); stepTvProgramme(-1); }
      else if (k === "v") setFullViz(!fullViz);
      else if (k === "r") toggleStorm();
      else if (k === "g") { if ($("tvGuideDialog").open) $("tvGuideDialog").close(); else openTvGuide(); }
      else if (k === "j" && mode === "tv") $("tvDeckSurfBtn").click();
      else if (k === "f" && mode === "tv") $("tvDeckFavBtn").click();
      else if (k === "m") { if (mode === "tv" && NMR.tv) NMR.tv.toggleMute(); else $("muteDockBtn").click(); }
      else if (k === "s") { if (sheetOpen && activeTab === "songs") setSheetOpen(false); else openPlayingSongs(false); }
      else if (k === "l") toggleLike(NMR.audio.isNativePlaylist() ? livePlTrack : queue[queueIdx]);
    });

    function tick() {
      const nowD = new Date();
      const hh = String(nowD.getHours() % 12 || 12).padStart(2, "0");
      const mm = String(nowD.getMinutes()).padStart(2, "0");
      const ss = String(nowD.getSeconds()).padStart(2, "0");
      $("clockHm").textContent = `${hh}:${mm}`;
      $("clockSec").textContent = ss;
      const pr = NMR.audio.getProgress();
      $("timeCur").textContent = fmt(pr.pos > 0 ? pr.pos : (queueIdx >= 0 && !NMR.audio.isPlayingNow() ? restoredOffsetSec : 0));
      $("timeDur").textContent = fmt(pr.dur);
      if (document.activeElement !== $("seekSlider")) {
        $("seekSlider").value = Math.round(pr.frac * 1000);
        $("seekTrack").style.setProperty("--pct", (pr.frac * 100).toFixed(2) + "%");
      }
      if (NMR.audio.isNativePlaylist()) {
        NMR.audio.pollPlaylistMeta();
      }
      if (NMR.audio.isPlayingNow()) {
        updateMediaSessionPosition();
        savePlaybackState(false);
      }
      if (mode === "tv" && NMR.tv) {
        const tp = NMR.tv.getProgress();
        if ($("tvDeckProgFill")) $("tvDeckProgFill").style.width = `${(tp.frac * 100).toFixed(2)}%`;
        if ($("tvDeckSeek") && document.activeElement !== $("tvDeckSeek")) {
          $("tvDeckSeek").value = Math.round(tp.frac * 1000);
        }
        const snap = NMR.tv.getSnapshot();
        if (snap.playing && snap.channel && (snap.channel.playlistId || snap.channel.rotatePlaylists)) {
          NMR.tv.pollPlaylistMeta();
        }
      }
    }
    tick(); setInterval(tick, 500);
  }
  document.addEventListener("DOMContentLoaded", init);
})();

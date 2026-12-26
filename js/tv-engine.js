/* ==========================================================================
   नेझुको TELEVISION — Independent Broadcast Player & Atmospheric Dust (v24)
   Completely decoupled from Radio's #ytPlayer queue, state & localStorage.
   Features:
     - Independent channel catalogue (Cartoons, Anime, Sitcoms, Music TV,
       Discovery + user-linked official YouTube playlists).
     - Dedicated YT.Player instance inside #tvProgramPlayer for real
       auto-advance, play/pause, volume, mute, duration & error detection.
     - Honest fallback slate for geo-blocked / embed-disabled videos with
       Next Programme, Open on YouTube & Back to Guide (no page refresh).
     - Subtle golden dust mote canvas (#tvDustCanvas) honoring reduced motion.
   ========================================================================== */
window.NMR = window.NMR || {};
NMR.tv = (function () {
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let channels = [];
  let favorites = new Set();
  let customPlaylists = [];
  let chIdx = 0;
  let epIdx = 0;
  let tuned = false;      // false while showing नेझुको TELEVISION standby splash
  let powerOn = true;
  let playing = false;
  let loading = false;
  let muted = false;
  let volume = 80;
  let activeError = null; // { code, message, watchUrl }
  let activeQueue = [];   // shuffled copy for shuffle/discovery channels
  let liveMeta = null;    // { id, title, artist, playlistIndex, playlistName }
  let plPollTimer = null;

  let player = null;
  let playerReady = false;
  let pendingPlay = null;
  let callbacks = {};
  let apiWatchTimer = null;

  // Ambient dust motes inside the midnight TV room
  let dustCanvas = null, dustCtx = null, dustRaf = 0, dustRunning = false;
  let dustActive = false, dustEnabled = true;
  let dw = 0, dh = 0, motes = [];

  function parsePlaylistId(input) {
    if (!input) return null;
    const t = String(input).trim();
    if (/^(?:PL|OLAK5uy_|UU|FL|RD|LL)[a-zA-Z0-9_-]{8,}$/.test(t)) return t;
    try {
      const u = new URL(t);
      const list = u.searchParams.get("list");
      return (list && /^[a-zA-Z0-9_-]{10,}$/.test(list)) ? list : null;
    } catch { return null; }
  }

  function shuffleArray(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function buildChannels() {
    const cfg = window.NTV_CONFIG || {};
    const radioCfg = window.NMR_CONFIG || { chapters: [] };
    const list = [];

    (cfg.baseChannels || []).forEach((ch) => {
      list.push({
        ...ch,
        items: Array.isArray(ch.items) ? ch.items.map((it) => ({ ...it })) : null
      });
    });

    (cfg.musicChannelMap || []).forEach((mc) => {
      const rCh = (radioCfg.chapters || []).find((c) => c.id === mc.radioId);
      if (!rCh || !Array.isArray(rCh.tracks) || !rCh.tracks.length) return;
      list.push({
        id: mc.id,
        name: mc.name,
        shortLabel: mc.shortLabel,
        category: "music",
        publisher: "चिमणी Music Library",
        badge: mc.badge || "Music TV",
        badgeTone: "amber",
        description: mc.description,
        availabilityNote: "Uses verified official YouTube uploads from your library; TV queue stays completely separate from Radio.",
        items: rCh.tracks.map((t) => ({
          id: t.id,
          title: t.title,
          artist: t.artist || "",
          duration: (t.end > t.start) ? fmtDur(t.end - t.start) : null,
          start: Number(t.start) || 0,
          end: Number(t.end) || 0,
          type: "Music video"
        }))
      });
    });

    customPlaylists.forEach((cp) => {
      list.push({
        id: "custom-" + cp.id,
        customId: cp.id,
        name: cp.name,
        shortLabel: cp.name.slice(0, 14),
        category: cp.category || "retro",
        publisher: cp.publisher || "User-Linked Official Playlist",
        badge: "Linked Playlist",
        badgeTone: "green",
        description: cp.description || "Custom official YouTube playlist linked in TV Guide.",
        availabilityNote: "Plays via YouTube’s official playlist embed. Playback & regional access remain controlled by the publisher.",
        playlistId: cp.playlistId,
        playlistUrl: cp.playlistUrl || `https://www.youtube.com/playlist?list=${cp.playlistId}`,
        countLabel: "playlist"
      });
    });

    const cn = list.find((c) => c.id === "cn-tom-jerry");
    const bean = list.find((c) => c.id === "mr-bean-animated");
    const friends = list.find((c) => c.id === "friends-compilations");
    const hello = list.find((c) => c.id === "hello-friends");
    const flop = list.find((c) => c.id === "flop-show");
    const chill = list.find((c) => c.id === "tv-music-chill");
    const gold = list.find((c) => c.id === "tv-music-evergreen");
    const animeOst = list.find((c) => c.id === "tv-music-anime");

    const mixedCartoons = [...((cn && cn.items) || []), ...((bean && bean.items) || [])];
    if (mixedCartoons.length) {
      list.push({
        id: "disc-mixed-cartoons",
        name: "Mixed Cartoon Channel",
        shortLabel: "Cartoons Mix",
        category: "discovery",
        publisher: "CN India · WildBrain Kids",
        badge: "Continuous Mix",
        badgeTone: "green",
        description: "Continuous rotating block of Tom & Jerry marathons and Mr Bean episodes.",
        availabilityNote: "Combines verified cartoon uploads from Cartoon Network India & WildBrain Kids.",
        shuffle: true,
        items: mixedCartoons
      });
    }

    const animePools = list.filter((c) => c.category === "anime" && c.playlistId);
    if (animePools.length) {
      list.push({
        id: "disc-mixed-anime",
        name: "Mixed Anime Channel",
        shortLabel: "Anime Mix",
        category: "discovery",
        publisher: "Muse India · Anime OST",
        badge: "Playlist Rotator",
        badgeTone: "amber",
        description: "Rotates between Muse India’s licensed anime playlists (JoJo Hindi, SHY Sub).",
        availabilityNote: "Uses official Muse India playlists; auto-advance runs natively inside the YouTube playlist player.",
        rotatePlaylists: animePools.map((p) => ({ playlistId: p.playlistId, name: p.name, publisher: p.publisher, episodeCount: p.episodeCount })),
        fallbackItems: (animeOst && animeOst.items) || []
      });
    }

    const randomLong = [
      ...((cn && cn.items) || []),
      ...((flop && flop.items) || []),
      ...((hello && hello.items) || []),
      ...((friends && friends.items) || [])
    ];
    if (randomLong.length) {
      list.push({
        id: "disc-random-replay",
        name: "Random Replay",
        shortLabel: "Random Replay",
        category: "discovery",
        publisher: "Mixed Official Channels",
        badge: "Shuffled TV",
        badgeTone: "amber",
        description: "A shuffled mix of long-form cartoons, classic sitcoms & Friends compilations.",
        availabilityNote: "Friends entries inside this mix are official extended compilations, not complete episodes.",
        shuffle: true,
        items: randomLong
      });
    }

    const lateNight = [
      ...((flop && flop.items) || []),
      ...((hello && hello.items) || []),
      ...((chill && chill.items) ? chill.items.slice(-4) : []),
      ...((gold && gold.items) ? gold.items.slice(0, 4) : [])
    ];
    if (lateNight.length) {
      list.push({
        id: "disc-late-night",
        name: "Late-Night Television",
        shortLabel: "Late Night",
        category: "discovery",
        publisher: "Archive Sitcoms · Slow Music",
        badge: "After Hours",
        badgeTone: "amber",
        description: "Cozy midnight block: Flop Show, Hello Friends, slow ballads & golden classics.",
        availabilityNote: "Independent continuous late-night queue — switches cleanly without affecting Radio.",
        items: lateNight
      });
    }

    channels = list.map((ch, idx) => ({ ...ch, number: idx + 1 }));
    if (chIdx >= channels.length) chIdx = 0;
  }

  function fmtDur(sec) {
    const n = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60;
    return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}:${String(s).padStart(2, "0")}`;
  }

  function emit() {
    callbacks.onUpdate && callbacks.onUpdate(getSnapshot());
  }

  function currentChannel() { return channels[chIdx] || channels[0] || null; }

  function buildQueueForChannel(ch) {
    if (!ch) return [];
    if (ch.items && ch.items.length) return ch.shuffle ? shuffleArray(ch.items) : ch.items.slice();
    return [];
  }

  function getNowAndNext() {
    const ch = currentChannel();
    if (!ch) return { now: null, next: null };
    if (ch.playlistId || (ch.rotatePlaylists && ch.rotatePlaylists.length)) {
      const plName = ch.playlistId ? ch.name : (liveMeta && liveMeta.playlistName ? liveMeta.playlistName : ch.rotatePlaylists[0].name);
      const now = liveMeta && liveMeta.title
        ? { id: liveMeta.id, title: liveMeta.title, artist: liveMeta.artist || ch.publisher, duration: null, durationLabel: "Playlist episode" }
        : { id: "", title: `${plName} · Playlist`, artist: ch.publisher, duration: null, durationLabel: ch.episodeCount ? `${ch.episodeCount} eps` : "Playlist" };
      const next = { title: ch.rotatePlaylists ? "Next episode / next anime playlist" : "Auto-advances in official playlist", durationLabel: "" };
      return { now, next };
    }
    const q = activeQueue.length ? activeQueue : (ch.items || []);
    if (!q.length) return { now: null, next: null };
    const ni = ((epIdx % q.length) + q.length) % q.length;
    const nxt = q.length > 1 ? q[(ni + 1) % q.length] : null;
    return { now: q[ni], next: nxt };
  }

  function getSnapshot() {
    const ch = currentChannel();
    const { now, next } = getNowAndNext();
    return {
      channels,
      chIdx,
      epIdx,
      channel: ch,
      now,
      next,
      tuned,
      powerOn,
      playing,
      loading,
      muted,
      volume,
      error: activeError,
      isFav: ch ? favorites.has(ch.id) : false,
      favCount: favorites.size
    };
  }

  function stopPlPoll() {
    if (plPollTimer) { clearInterval(plPollTimer); plPollTimer = null; }
  }

  function pollPlaylistMeta() {
    if (!playerReady || !player || typeof player.getVideoData !== "function") return;
    try {
      const vd = player.getVideoData();
      if (vd && vd.video_id) {
        const pIdx = typeof player.getPlaylistIndex === "function" ? player.getPlaylistIndex() : 0;
        const prevTitle = liveMeta && liveMeta.title;
        liveMeta = {
          ...(liveMeta || {}),
          id: vd.video_id,
          title: (vd.title || "").trim() || (liveMeta && liveMeta.id === vd.video_id ? liveMeta.title : ""),
          artist: (vd.author || "").trim() || (currentChannel() ? currentChannel().publisher : ""),
          playlistIndex: pIdx >= 0 ? pIdx : 0
        };
        if (liveMeta.title !== prevTitle) emit();
      }
    } catch {}
  }

  function startPlPoll() {
    stopPlPoll();
    let tries = 0;
    plPollTimer = setInterval(() => {
      tries++;
      pollPlaylistMeta();
      if (tries >= 14) stopPlPoll();
    }, 800);
  }

  function errorInfoForCode(code, vid) {
    const msgs = {
      2:   "Invalid video parameter or ID.",
      5:   "HTML5 player error inside the CRT receiver.",
      100: "This video was removed or marked private by the uploader.",
      101: "The publisher does not allow embedded playback here.",
      150: "Embedded playback restricted by publisher or region (India)."
    };
    const ch = currentChannel();
    const watchUrl = vid
      ? `https://www.youtube.com/watch?v=${encodeURIComponent(vid)}`
      : (ch && ch.playlistUrl ? ch.playlistUrl : "https://www.youtube.com/");
    return {
      code: Number(code) || 0,
      message: msgs[code] || "Programme unavailable on this browser right now.",
      watchUrl
    };
  }

  function ensurePlayer(afterReady) {
    if (player && playerReady) { afterReady(); return; }
    if (player) { pendingPlay = afterReady; return; }
    pendingPlay = afterReady;

    const create = () => {
      if (player) return;
      clearTimeout(apiWatchTimer);
      const playerVars = {
        playsinline: 1,
        controls: 1,
        rel: 0,
        modestbranding: 1,
        iv_load_policy: 3
      };
      if (location.origin && location.origin !== "null") playerVars.origin = location.origin;
      try {
        player = new YT.Player("tvProgramPlayer", {
          host: "https://www.youtube-nocookie.com",
          width: "100%",
          height: "100%",
          playerVars,
          events: {
            onReady: () => {
              playerReady = true;
              try {
                player.setVolume(volume);
                if (muted) player.mute(); else player.unMute();
              } catch {}
              if (pendingPlay) {
                const fn = pendingPlay; pendingPlay = null; fn();
              }
              emit();
            },
            onStateChange: (e) => {
              const ch = currentChannel();
              if (e.data === 1) { // PLAYING
                playing = true; loading = false; activeError = null;
                if (ch && (ch.playlistId || ch.rotatePlaylists)) startPlPoll();
                callbacks.onPlayStart && callbacks.onPlayStart(getSnapshot());
                emit();
              } else if (e.data === 2) { // PAUSED
                playing = false; loading = false;
                emit();
              } else if (e.data === 3) { // BUFFERING
                loading = true;
                emit();
              } else if (e.data === 0) { // ENDED
                playing = false; loading = false;
                if (ch && !ch.playlistId && !ch.rotatePlaylists && activeQueue.length > 0) {
                  nextEpisode(true);
                } else {
                  emit();
                }
              }
            },
            onError: (e) => {
              playing = false; loading = false;
              const { now } = getNowAndNext();
              activeError = errorInfoForCode(e.data, now && now.id);
              emit();
              callbacks.onError && callbacks.onError(activeError, getSnapshot());
            }
          }
        });
      } catch (err) {
        loading = false;
        activeError = errorInfoForCode(5, "");
        emit();
      }
    };

    if (window.YT && window.YT.Player) {
      create();
    } else {
      if (NMR.audio && typeof NMR.audio.onApiReady === "function") {
        NMR.audio.onApiReady(create);
      }
      clearTimeout(apiWatchTimer);
      apiWatchTimer = setTimeout(() => {
        if (!playerReady && loading) {
          loading = false;
          const { now } = getNowAndNext();
          activeError = {
            code: -1,
            message: "YouTube player couldn’t connect (offline or blocked). You can still open this programme directly on YouTube.",
            watchUrl: (now && now.id)
              ? `https://www.youtube.com/watch?v=${encodeURIComponent(now.id)}`
              : ((currentChannel() && currentChannel().playlistUrl) || "https://www.youtube.com/")
          };
          emit();
        }
      }, 9500);
    }
  }

  function loadCurrentIntoPlayer() {
    const ch = currentChannel();
    if (!ch) return;
    activeError = null;
    loading = true;
    emit();

    ensurePlayer(() => {
      try {
        player.setVolume(volume);
        if (muted) player.mute(); else player.unMute();
      } catch {}

      if (ch.playlistId) {
        stopPlPoll();
        liveMeta = { playlistName: ch.name, title: "", id: "", artist: ch.publisher, playlistIndex: 0 };
        try {
          player.loadPlaylist({ list: ch.playlistId, listType: "playlist", index: 0 });
          startPlPoll();
        } catch {
          loading = false;
          activeError = errorInfoForCode(5, "");
        }
        emit();
        return;
      }

      if (ch.rotatePlaylists && ch.rotatePlaylists.length) {
        const pick = ch.rotatePlaylists[epIdx % ch.rotatePlaylists.length];
        liveMeta = { playlistName: pick.name, title: "", id: "", artist: pick.publisher, playlistIndex: 0 };
        try {
          player.loadPlaylist({ list: pick.playlistId, listType: "playlist", index: 0 });
          startPlPoll();
        } catch {
          loading = false;
          activeError = errorInfoForCode(5, "");
        }
        emit();
        return;
      }

      stopPlPoll();
      liveMeta = null;
      const item = activeQueue[epIdx];
      if (!item || !item.id) {
        loading = false;
        activeError = { code: 100, message: "No playable programme queued on this channel.", watchUrl: "https://www.youtube.com/" };
        emit();
        return;
      }
      try {
        const startSec = Number(item.start) || 0;
        const endSec = Number(item.end) || 0;
        if (startSec > 0 || endSec > 0) {
          player.loadVideoById({ videoId: item.id, startSeconds: startSec, endSeconds: endSec || undefined });
        } else {
          player.loadVideoById(item.id);
        }
      } catch {
        loading = false;
        activeError = errorInfoForCode(5, item.id);
      }
      emit();
    });
  }

  function saveLastChannel() {
    const ch = currentChannel();
    if (ch) NMR.storage.setTvLastChannel({ id: ch.id, epIdx });
  }

  function tune(channelIndexOrId, episodeIndex) {
    let idx = -1;
    if (typeof channelIndexOrId === "string") {
      idx = channels.findIndex((c) => c.id === channelIndexOrId);
    } else if (typeof channelIndexOrId === "number") {
      idx = ((channelIndexOrId % channels.length) + channels.length) % channels.length;
    }
    if (idx < 0) idx = 0;

    chIdx = idx;
    const ch = currentChannel();
    activeQueue = buildQueueForChannel(ch);
    const len = ch.rotatePlaylists ? ch.rotatePlaylists.length : activeQueue.length;
    epIdx = (typeof episodeIndex === "number" && len > 0) ? ((episodeIndex % len) + len) % len : 0;
    tuned = true;
    powerOn = true;
    activeError = null;
    saveLastChannel();
    callbacks.onTune && callbacks.onTune(getSnapshot());
    loadCurrentIntoPlayer();
    return getSnapshot();
  }

  function stepChannel(delta) {
    if (!channels.length) return;
    const nextIdx = tuned ? ((chIdx + delta) % channels.length + channels.length) % channels.length : 0;
    return tune(nextIdx, 0);
  }

  function nextEpisode(auto) {
    const ch = currentChannel();
    if (!ch) return;
    if (ch.playlistId) {
      if (playerReady && player && typeof player.nextVideo === "function") {
        try { player.nextVideo(); startPlPoll(); } catch {}
      }
      return;
    }
    if (ch.rotatePlaylists && ch.rotatePlaylists.length) {
      epIdx = (epIdx + 1) % ch.rotatePlaylists.length;
      loadCurrentIntoPlayer();
      return;
    }
    if (!activeQueue.length) return;
    epIdx = (epIdx + 1) % activeQueue.length;
    saveLastChannel();
    loadCurrentIntoPlayer();
    if (auto && callbacks.onAutoAdvance) callbacks.onAutoAdvance(getSnapshot());
  }

  function prevEpisode() {
    const ch = currentChannel();
    if (!ch) return;
    if (ch.playlistId) {
      if (playerReady && player && typeof player.previousVideo === "function") {
        try { player.previousVideo(); startPlPoll(); } catch {}
      }
      return;
    }
    if (ch.rotatePlaylists && ch.rotatePlaylists.length) {
      epIdx = (epIdx - 1 + ch.rotatePlaylists.length) % ch.rotatePlaylists.length;
      loadCurrentIntoPlayer();
      return;
    }
    if (!activeQueue.length) return;
    epIdx = (epIdx - 1 + activeQueue.length) % activeQueue.length;
    saveLastChannel();
    loadCurrentIntoPlayer();
  }

  function surpriseMe() {
    if (!channels.length) return;
    const pool = channels.filter((_, i) => channels.length <= 1 || i !== chIdx);
    const pick = pool[Math.floor(Math.random() * pool.length)] || channels[0];
    const itemsLen = (pick.items || []).length;
    const randEp = itemsLen > 1 ? Math.floor(Math.random() * itemsLen) : 0;
    return tune(pick.id, randEp);
  }

  function pause() {
    playing = false;
    if (playerReady && player && typeof player.pauseVideo === "function") {
      try { player.pauseVideo(); } catch {}
    }
    emit();
  }

  function play() {
    if (!tuned) { tune(chIdx, epIdx); return; }
    if (!powerOn) { setPower(true); return; }
    if (activeError) { loadCurrentIntoPlayer(); return; }
    if (playerReady && player && typeof player.playVideo === "function") {
      try { player.playVideo(); } catch {}
    } else {
      loadCurrentIntoPlayer();
    }
  }

  function togglePlay() {
    if (!tuned || !powerOn || activeError) { play(); return; }
    if (playerReady && player && typeof player.getPlayerState === "function") {
      const st = player.getPlayerState();
      if (st === 1) pause(); else play();
    } else {
      play();
    }
  }

  function setPower(on) {
    powerOn = Boolean(on);
    NMR.storage.setBool("tvPower", powerOn);
    if (!powerOn) {
      pause();
    } else if (tuned) {
      play();
    }
    emit();
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
    NMR.storage.setTvVolume(volume);
    if (playerReady && player) {
      try {
        player.setVolume(volume);
        if (volume > 0 && muted) { muted = false; NMR.storage.setBool("tvMuted", false); player.unMute(); }
      } catch {}
    }
    emit();
  }

  function toggleMute() {
    muted = !muted;
    NMR.storage.setBool("tvMuted", muted);
    if (playerReady && player) {
      try { if (muted) player.mute(); else player.unMute(); } catch {}
    }
    emit();
    return muted;
  }

  function toggleFavorite(channelId) {
    const id = channelId || (currentChannel() && currentChannel().id);
    if (!id) return false;
    let added = false;
    if (favorites.has(id)) favorites.delete(id);
    else { favorites.add(id); added = true; }
    NMR.storage.setTvFavorites(Array.from(favorites));
    emit();
    return added;
  }

  function addCustomPlaylist(urlOrId, name, category) {
    const pid = parsePlaylistId(urlOrId);
    if (!pid) return { ok: false, error: "Enter a valid YouTube playlist URL (list=PL…) or playlist ID." };
    if (customPlaylists.some((p) => p.playlistId === pid)) {
      return { ok: false, error: "That playlist is already linked in TV Guide." };
    }
    const cleanName = String(name || "").trim() || "Linked Playlist";
    const entry = {
      id: String(Date.now()),
      playlistId: pid,
      playlistUrl: String(urlOrId).includes("http") ? String(urlOrId).trim() : `https://www.youtube.com/playlist?list=${pid}`,
      name: cleanName.slice(0, 46),
      category: category || "retro",
      publisher: "Linked Official Playlist"
    };
    customPlaylists.push(entry);
    NMR.storage.setTvCustomPlaylists(customPlaylists);
    buildChannels();
    emit();
    return { ok: true, channelId: "custom-" + entry.id, name: entry.name };
  }

  function removeCustomPlaylist(customId) {
    customPlaylists = customPlaylists.filter((p) => p.id !== customId);
    NMR.storage.setTvCustomPlaylists(customPlaylists);
    const removedCh = "custom-" + customId;
    if (favorites.has(removedCh)) {
      favorites.delete(removedCh);
      NMR.storage.setTvFavorites(Array.from(favorites));
    }
    buildChannels();
    emit();
  }

  function getProgress() {
    if (!tuned || !playerReady || !player || typeof player.getCurrentTime !== "function") {
      return { pos: 0, dur: 0, frac: 0 };
    }
    try {
      const ch = currentChannel();
      const item = (!ch || ch.playlistId || ch.rotatePlaylists) ? null : activeQueue[epIdx];
      const ap = player.getCurrentTime() || 0, ad = player.getDuration() || 0;
      if (item && item.end > item.start) {
        const rd = item.end - item.start;
        const rp = Math.max(0, Math.min(rd, ap - item.start));
        return { pos: rp, dur: rd, frac: rd > 0 ? rp / rd : 0 };
      }
      return { pos: ap, dur: ad, frac: ad > 0 ? ap / ad : 0 };
    } catch { return { pos: 0, dur: 0, frac: 0 }; }
  }

  function seekFraction(frac) {
    if (!tuned || !playerReady || !player) return;
    try {
      const c = Math.max(0, Math.min(1, Number(frac) || 0));
      const ch = currentChannel();
      const item = (!ch || ch.playlistId || ch.rotatePlaylists) ? null : activeQueue[epIdx];
      if (item && item.end > item.start) player.seekTo(item.start + c * (item.end - item.start), true);
      else { const d = player.getDuration() || 0; if (d > 0) player.seekTo(c * d, true); }
    } catch {}
  }

  function resizeDust() {
    if (!dustCanvas || !dustCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    dw = window.innerWidth; dh = window.innerHeight;
    dustCanvas.width = Math.floor(dw * dpr);
    dustCanvas.height = Math.floor(dh * dpr);
    dustCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function seedDust() {
    motes = Array.from({ length: 30 }, () => ({
      x: Math.random() * Math.max(320, dw),
      y: Math.random() * Math.max(480, dh),
      r: 0.7 + Math.random() * 1.9,
      vx: -0.08 + Math.random() * 0.22,
      vy: -(0.06 + Math.random() * 0.16),
      ph: Math.random() * Math.PI * 2,
      a: 0.16 + Math.random() * 0.34,
      warm: Math.random() > 0.32
    }));
  }
  function stepDust() {
    if (!dustRunning || !dustCtx) return;
    dustCtx.clearRect(0, 0, dw, dh);
    if (dustActive && dustEnabled && !reduced) {
      const t = performance.now() * 0.001;
      for (const m of motes) {
        m.x += m.vx + Math.sin(t * 0.45 + m.ph) * 0.14;
        m.y += m.vy;
        if (m.y < -12) { m.y = dh + 10; m.x = Math.random() * dw; }
        if (m.x < -12) m.x = dw + 10;
        if (m.x > dw + 12) m.x = -10;
        const op = m.a * (0.55 + 0.45 * Math.sin(t * 1.3 + m.ph));
        const g = dustCtx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 3.4);
        if (m.warm) {
          g.addColorStop(0, `rgba(255, 224, 158, ${op.toFixed(3)})`);
          g.addColorStop(1, "rgba(255, 224, 158, 0)");
        } else {
          g.addColorStop(0, `rgba(244, 186, 212, ${(op * 0.85).toFixed(3)})`);
          g.addColorStop(1, "rgba(244, 186, 212, 0)");
        }
        dustCtx.fillStyle = g;
        dustCtx.beginPath(); dustCtx.arc(m.x, m.y, m.r * 3.4, 0, Math.PI * 2); dustCtx.fill();
      }
    }
    dustRaf = requestAnimationFrame(stepDust);
  }
  function syncDustLoop() {
    const need = Boolean(dustCanvas && dustActive && dustEnabled && !reduced && !document.hidden);
    if (need && !dustRunning) {
      dustRunning = true; dustRaf = requestAnimationFrame(stepDust);
    } else if (!need && dustRunning) {
      dustRunning = false; cancelAnimationFrame(dustRaf);
      if (dustCtx) dustCtx.clearRect(0, 0, dw, dh);
    }
  }

  return {
    init(opts) {
      callbacks = (opts && opts.callbacks) || {};
      favorites = new Set(NMR.storage.getTvFavorites());
      customPlaylists = NMR.storage.getTvCustomPlaylists();
      volume = NMR.storage.getTvVolume();
      muted = NMR.storage.getBool("tvMuted", false);
      dustEnabled = NMR.storage.getBool("tvAmbient", true);
      buildChannels();

      const last = NMR.storage.getTvLastChannel();
      if (last && last.id) {
        const li = channels.findIndex((c) => c.id === last.id);
        if (li >= 0) {
          chIdx = li;
          activeQueue = buildQueueForChannel(channels[li]);
          epIdx = Math.max(0, Number(last.epIdx) || 0) % Math.max(1, activeQueue.length || 1);
        }
      }

      dustCanvas = document.getElementById("tvDustCanvas");
      if (dustCanvas) {
        dustCtx = dustCanvas.getContext("2d");
        resizeDust(); seedDust();
        window.addEventListener("resize", resizeDust);
        document.addEventListener("visibilitychange", syncDustLoop);
      }
      emit();
    },
    rebuild: () => { buildChannels(); emit(); },
    setRoomActive: (on) => { dustActive = Boolean(on); syncDustLoop(); },
    setAmbientEnabled: (on) => { dustEnabled = Boolean(on); NMR.storage.setBool("tvAmbient", dustEnabled); syncDustLoop(); },
    isAmbientEnabled: () => dustEnabled,
    tune, stepChannel, nextEpisode, prevEpisode, surpriseMe,
    play, pause, togglePlay, setPower,
    setVolume, toggleMute, toggleFavorite,
    addCustomPlaylist, removeCustomPlaylist,
    getProgress, seekFraction, pollPlaylistMeta,
    getSnapshot,
    getChannels: () => channels,
    getFavorites: () => favorites,
    isTuned: () => tuned,
    isPlaying: () => playing,
    isFavorite: (id) => favorites.has(id)
  };
})();

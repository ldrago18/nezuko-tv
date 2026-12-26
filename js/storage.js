window.NMR = window.NMR || {};
NMR.storage = (function () {
  const KEYS = {
    liked: "nmr_liked_v2",
    playlists: "nmr_playlists_v2",
    volume: "nmr_volume_v2",
    rain: "nmr_rain_v5",
    lightning: "nmr_lightning_v7",
    petals: "nmr_petals_v5",
    scanlines: "nmr_scanlines_v5",
    tuneSfx: "nmr_tune_sfx_v4",
    vizStyle: "nmr_viz_style_v6",
    bgViz: "nmr_bg_viz_v6",
    zoom: "nmr_zoom_v7",
    filmGrade: "nmr_film_grade_v7",
    dockAlpha: "nmr_dock_alpha_v8",
    mastheadGlow: "nmr_masthead_glow_v11",
    wallpaper: "nmr_wallpaper_v8",
    laceOn: "nmr_lace_on_v13",
    mascotMode: "nmr_mascot_mode_v20",
    burstStyle: "nmr_burst_style_v20",
    customCat: "nmr_custom_cat_v9",
    customCatUrl: "nmr_custom_cat_url_v11",
    customChapters: "nmr_chapter_additions_v2",
    playbackState: "nmr_playback_state_v13",
    stationMemory: "nmr_station_memory_v13",
    ytPlaylistCache: "nmr_yt_pl_cache_v15",
    // Additive v23 नेझुको TELEVISION keys (never touches Radio keys)
    tvFavorites: "nmr_tv_favorites_v23",
    tvLastChannel: "nmr_tv_last_channel_v23",
    tvCustomPlaylists: "nmr_tv_custom_playlists_v23",
    tvVolume: "nmr_tv_volume_v23",
    tvMuted: "nmr_tv_muted_v23",
    tvPower: "nmr_tv_power_v23",
    tvAmbient: "nmr_tv_ambient_v23"
  };
  const read = (k, fb) => { try { const r = localStorage.getItem(k); return r === null ? fb : (JSON.parse(r) ?? fb); } catch { return fb; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const loadLiked = () => {
    let l = read(KEYS.liked, null);
    if (!Array.isArray(l)) { const old = read("nezukoLiked", []); l = Array.isArray(old) ? old : []; write(KEYS.liked, l); }
    return l;
  };
  const loadPlaylists = () => {
    let p = read(KEYS.playlists, null);
    if (!Array.isArray(p)) { const old = read("nezukoMine", []); p = [{ id: "pl-default", name: "Favorites", tracks: Array.isArray(old) ? old : [] }]; write(KEYS.playlists, p); }
    if (!p.length) p = [{ id: "pl-default", name: "Favorites", tracks: [] }];
    return p;
  };
  return {
    getLiked: loadLiked, setLiked: (l) => write(KEYS.liked, l),
    getPlaylists: loadPlaylists, setPlaylists: (p) => write(KEYS.playlists, p),
    getChapterAdditions: () => read(KEYS.customChapters, {}), setChapterAdditions: (m) => write(KEYS.customChapters, m),
    getVolume: () => { const v = Number(read(KEYS.volume, 80)); return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 80; },
    setVolume: (v) => write(KEYS.volume, Math.min(100, Math.max(0, Number(v) || 0))),
    getDockAlpha: () => { const v = Number(read(KEYS.dockAlpha, 22)); return Number.isFinite(v) ? Math.min(55, Math.max(0, v)) : 22; },
    setDockAlpha: (v) => write(KEYS.dockAlpha, Math.min(55, Math.max(0, Number(v) || 0))),
    getBool: (name, fb) => { const v = read(KEYS[name], null); return v === null ? fb : Boolean(v); },
    setBool: (name, val) => write(KEYS[name], Boolean(val)),
    getStr: (name, fb) => { const v = read(KEYS[name], null); return typeof v === "string" ? v : fb; },
    setStr: (name, val) => write(KEYS[name], String(val)),
    removeKey: (name) => { try { localStorage.removeItem(KEYS[name]); } catch {} },
    getPlaybackState: () => read(KEYS.playbackState, null),
    setPlaybackState: (obj) => write(KEYS.playbackState, obj),
    getStationMemory: () => { const m = read(KEYS.stationMemory, {}); return (m && typeof m === "object") ? m : {}; },
    setStationMemory: (m) => write(KEYS.stationMemory, m),
    getYtPlaylistCache: () => { const c = read(KEYS.ytPlaylistCache, {}); return (c && typeof c === "object") ? c : {}; },
    setYtPlaylistCache: (c) => write(KEYS.ytPlaylistCache, c),
    getTvFavorites: () => { const a = read(KEYS.tvFavorites, []); return Array.isArray(a) ? a : []; },
    setTvFavorites: (arr) => write(KEYS.tvFavorites, Array.isArray(arr) ? arr : []),
    getTvLastChannel: () => read(KEYS.tvLastChannel, null),
    setTvLastChannel: (obj) => write(KEYS.tvLastChannel, obj),
    getTvCustomPlaylists: () => { const a = read(KEYS.tvCustomPlaylists, []); return Array.isArray(a) ? a : []; },
    setTvCustomPlaylists: (arr) => write(KEYS.tvCustomPlaylists, Array.isArray(arr) ? arr : []),
    getTvVolume: () => { const v = Number(read(KEYS.tvVolume, 80)); return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 80; },
    setTvVolume: (v) => write(KEYS.tvVolume, Math.min(100, Math.max(0, Number(v) || 0))),
    exportSnapshot: () => ({
      app: "चिमणी · नेझुको TELEVISION",
      exportedAt: new Date().toISOString(),
      liked: loadLiked(),
      playlists: loadPlaylists(),
      chapterAdditions: read(KEYS.customChapters, {}),
      tvFavorites: read(KEYS.tvFavorites, []),
      tvCustomPlaylists: read(KEYS.tvCustomPlaylists, [])
    }),
    importSnapshot(data) {
      if (!data || typeof data !== "object") throw new Error("Invalid backup file");
      if (Array.isArray(data.liked)) write(KEYS.liked, data.liked);
      if (Array.isArray(data.playlists) && data.playlists.length) write(KEYS.playlists, data.playlists);
      if (data.chapterAdditions && typeof data.chapterAdditions === "object") write(KEYS.customChapters, data.chapterAdditions);
      if (Array.isArray(data.tvFavorites)) write(KEYS.tvFavorites, data.tvFavorites);
      if (Array.isArray(data.tvCustomPlaylists)) write(KEYS.tvCustomPlaylists, data.tvCustomPlaylists);
    }
  };
})();

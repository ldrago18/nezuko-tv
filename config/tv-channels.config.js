/* ==========================================================================
   नेझुको TELEVISION — India-First Channel Catalogue (v23)
   STRICT INTEGRITY:
     - Preserves every verified YouTube video/playlist ID from v22 verbatim.
     - Reuses the 98 verified tracks in config/tracks.config.js for Music TV.
     - Zero invented video IDs, titles, durations, or regional claims.
     - Unpopulated requested categories sit in expansionSlots (awaiting
       verified official India-playable playlists) so CH +/- never hits fakes.
   ========================================================================== */
window.NTV_CONFIG = {
  brandName: "नेझुको TELEVISION",
  tagline: "Your Little Window to Another World.",
  subline: "CARTOONS · ANIME · SITCOMS · MUSIC",

  categories: [
    { id: "all",       label: "All Channels" },
    { id: "favs",      label: "Favourites" },
    { id: "cartoons",  label: "Cartoons" },
    { id: "anime",     label: "Anime" },
    { id: "sitcoms",   label: "Sitcoms & Comedy" },
    { id: "music",     label: "Music TV" },
    { id: "retro",     label: "Retro TV" },
    { id: "discovery", label: "Discovery" }
  ],

  baseChannels: [
    // ---------- CARTOONS ----------
    {
      id: "cn-tom-jerry",
      name: "Tom & Jerry · CN India",
      shortLabel: "Tom & Jerry",
      category: "cartoons",
      publisher: "Cartoon Network India",
      badge: "Long-Form Official",
      badgeTone: "green",
      description: "Official Cartoon Network India long-form Tom & Jerry uploads (~60–90 min each).",
      availabilityNote: "Embedded from Cartoon Network India. Regional playback & embedding depend on YouTube/publisher rules.",
      items: [
        { id: "7rgqo1sSAXE", title: "Tom & Jerry — Jerry’s Prank Fest", artist: "Cartoon Network India", duration: "1h 30m", type: "Long-form upload" },
        { id: "vRbDJvS71jE", title: "Tom & Jerry — Just Cat & Mouse Things", artist: "Cartoon Network India", duration: "1h 00m", type: "Long-form upload" },
        { id: "NR0tYoyxBCs", title: "Tom & Jerry — Jumbo Game of Chase", artist: "Cartoon Network India", duration: "1h 28m", type: "Long-form upload" }
      ]
    },
    {
      id: "mr-bean-animated",
      name: "Mr Bean Animated",
      shortLabel: "Mr Bean",
      category: "cartoons",
      publisher: "WildBrain Kids",
      badge: "Full Episodes",
      badgeTone: "green",
      description: "Complete Mr Bean animated episodes from WildBrain Kids.",
      availabilityNote: "Official WildBrain Kids uploads. India playback & embedding are controlled by the publisher.",
      items: [
        { id: "FLrYNVAgqSU", title: "Mr Bean — Super Marrow", artist: "WildBrain Kids", duration: null, durationLabel: "Full episode", type: "Full episode" },
        { id: "DlMeZG8YDec", title: "Mr Bean — Chocks Away", artist: "WildBrain Kids", duration: null, durationLabel: "Full episode", type: "Full episode" }
      ]
    },

    // ---------- ANIME (Muse India Licensed Playlists) ----------
    {
      id: "anime-jojo",
      name: "JoJo’s Bizarre Adventure",
      shortLabel: "JoJo (Hindi)",
      category: "anime",
      publisher: "Muse India",
      badge: "Hindi Dub · Playlist",
      badgeTone: "amber",
      description: "Muse India licensed Hindi-dubbed episode playlist (26 episodes).",
      availabilityNote: "Plays via Muse India’s official YouTube playlist; auto-advance is handled by the YouTube playlist player. Geo-restrictions in India may vary by title.",
      playlistId: "PLpm1VVK4UL17hS7Fx413Wl8kwJ0ezu6lA",
      playlistUrl: "https://www.youtube.com/playlist?list=PLpm1VVK4UL17hS7Fx413Wl8kwJ0ezu6lA",
      episodeCount: 26,
      countLabel: "episodes"
    },
    {
      id: "anime-shy",
      name: "SHY",
      shortLabel: "SHY (Sub)",
      category: "anime",
      publisher: "Muse India",
      badge: "Eng Sub · Playlist",
      badgeTone: "amber",
      description: "Muse India licensed English-sub episode playlist (24 episodes).",
      availabilityNote: "Plays via Muse India’s official YouTube playlist; auto-advance is handled by the YouTube playlist player.",
      playlistId: "PLpm1VVK4UL159JrDEfT1UmJLROIdl6Ote",
      playlistUrl: "https://www.youtube.com/playlist?list=PLpm1VVK4UL159JrDEfT1UmJLROIdl6Ote",
      episodeCount: 24,
      countLabel: "episodes"
    },

    // ---------- SITCOMS & COMEDY ----------
    {
      id: "friends-compilations",
      name: "Friends · Extended Mixes",
      shortLabel: "Friends Mixes",
      category: "sitcoms",
      publisher: "Official Friends Channel",
      badge: "Compilations Only",
      badgeTone: "rose",
      description: "Official extended compilations — NOT complete sitcom episodes.",
      availabilityNote: "Complete Friends episodes are not freely embeddable on YouTube. Use the licensed India streaming guide link below for full episodes.",
      externalLink: {
        label: "Full episodes in India (JustWatch) ↗",
        url: "https://www.justwatch.com/in/tv-show/friends"
      },
      items: [
        { id: "AyS3gDFheVI", title: "The Ones with the Physical Comedy", artist: "Friends (Official Compilation)", duration: "59m 51s", type: "Official compilation" },
        { id: "8ogHDXAXtww", title: "The Ones with Snow", artist: "Friends (Official Compilation)", duration: "21m 32s", type: "Official compilation" }
      ]
    },
    {
      id: "hello-friends",
      name: "Hello Friends",
      shortLabel: "Hello Friends",
      category: "sitcoms",
      publisher: "Zee TV",
      badge: "Full Episode",
      badgeTone: "green",
      description: "Classic Indian sitcom uploaded by Zee TV.",
      availabilityNote: "Currently 1 verified full episode in catalogue. Add Zee TV’s playlist via TV Guide to expand.",
      items: [
        { id: "DPeyPJtSIc8", title: "Hello Friends — Episode 1", artist: "Zee TV", duration: null, durationLabel: "Full episode", type: "Full episode" }
      ]
    },
    {
      id: "flop-show",
      name: "Flop Show",
      shortLabel: "Flop Show",
      category: "sitcoms",
      publisher: "Prasar Bharati Archives",
      badge: "Full Episodes",
      badgeTone: "green",
      description: "Classic Doordarshan Hindi satire by Jaspal Bhatti (Prasar Bharati Archives).",
      availabilityNote: "Verified archive episodes from Prasar Bharati. Add the full playlist anytime via TV Guide.",
      items: [
        { id: "slgUaBfmJTE", title: "Flop Show — Episode 1", artist: "Prasar Bharati Archives", duration: "23m 33s", type: "Full episode" },
        { id: "DTxvRb8welM", title: "Flop Show — Episode 4", artist: "Prasar Bharati Archives", duration: "24m 38s", type: "Full episode" }
      ]
    }
  ],

  /* Music TV channel definitions mapped independently from config/tracks.config.js */
  musicChannelMap: [
    { radioId: "hindi90s",  id: "tv-music-90s",       name: "90s Bollywood TV",     shortLabel: "90s Hindi",     description: "20 standalone HD/4K 90s Hindi music videos.",              badge: "Music TV · 90s" },
    { radioId: "evergreen", id: "tv-music-evergreen", name: "Evergreen Gold TV",    shortLabel: "Evergreen",     description: "18 golden-era Hindi classics for late nights.",            badge: "Music TV · Gold" },
    { radioId: "marathi",   id: "tv-music-marathi",   name: "Marathi Moonlight TV", shortLabel: "Marathi TV",    description: "28 Marathi hits, timeless classics & jukebox mixes.",      badge: "Music TV · Marathi" },
    { radioId: "trending",  id: "tv-music-trending",  name: "Trending India TV",    shortLabel: "Trending IN",   description: "14 verified official music uploads (Dec 2026 snapshot).",  badge: "Music TV · Dec 2026" },
    { radioId: "chill",     id: "tv-music-chill",     name: "Chill Nights TV",      shortLabel: "Chill TV",      description: "Ballads, acoustic sets & 1-hour rain/lofi mixes.",         badge: "Music TV · Slow" },
    { radioId: "anime",     id: "tv-music-anime",     name: "Anime OST TV",         shortLabel: "Anime OST",     description: "Solo Leveling openings & night-sky themes.",               badge: "Music TV · Anime" }
  ],

  /* Unpopulated requested slots — honest status, ZERO invented IDs! */
  expansionSlots: [
    { id: "slot-pokemon",     name: "Pokémon",                  category: "anime",    status: "Intentionally omitted until an India-playable official full-episode source is confirmed." },
    { id: "slot-looney",      name: "Looney Tunes",             category: "cartoons", status: "No verified India-embeddable official full-episode playlist linked yet." },
    { id: "slot-scooby",      name: "Scooby-Doo",               category: "cartoons", status: "No verified India-embeddable official full-episode playlist linked yet." },
    { id: "slot-courage",     name: "Courage the Cowardly Dog", category: "cartoons", status: "No verified India-embeddable official full-episode playlist linked yet." },
    { id: "slot-ppg",         name: "The Powerpuff Girls",      category: "cartoons", status: "No verified India-embeddable official full-episode playlist linked yet." },
    { id: "slot-ben10",       name: "Ben 10",                   category: "cartoons", status: "No verified India-embeddable official full-episode playlist linked yet." },
    { id: "slot-disney",      name: "Disney Classics",          category: "cartoons", status: "No verified India-embeddable official full-episode playlist linked yet." },
    { id: "slot-anione",      name: "Ani-One India",            category: "anime",    status: "Paste an official Ani-One India playlist URL via + Link Playlist." },
    { id: "slot-classic-an",  name: "Classic Anime & Movies",   category: "anime",    status: "Paste a legally licensed official YouTube playlist URL to enable." },
    { id: "slot-retro-ads",   name: "Retro Indian TV Ads",      category: "retro",    status: "No verified archive playlist linked yet — add one via + Link Playlist." },
    { id: "slot-idents",      name: "Old TV Idents & Bumpers",  category: "retro",    status: "Add a curated classic Doordarshan/90s TV ident playlist anytime." },
    { id: "slot-in-sitcoms",  name: "Classic Indian Sitcoms",   category: "sitcoms",  status: "Add Prasar Bharati or official broadcaster sitcom playlists anytime." }
  ]
};

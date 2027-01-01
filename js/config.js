  "use strict";

  (function freshStart() {
    var KEY = "cottage.reset.v2";
    try {
      if (localStorage.getItem(KEY)) { return; }
      Object.keys(localStorage).forEach(function (k) {
        if (k.indexOf("cottage.") === 0) { localStorage.removeItem(k); }
      });
      localStorage.setItem(KEY, "1");
      console.log("fresh start: saved settings cleared");
    } catch (e) {}
  })();

  var MODE = "live";

  var STAGE_W = 2560, STAGE_H = 1440;
  var FIT = "contain";

  var DEFAULTS = [
    { id: "tv-screen",  name: "tv_screen",   x: 701,  y: 738,  w: 325, h: 221, rot: -1 },
    { id: "tv-next",    name: "tv_next",     x: 1039, y: 747,  w: 36,  h: 29  },
    { id: "tv-random",  name: "tv_random",   x: 1040, y: 780,  w: 31,  h: 27  },
    { id: "tv-volume",  name: "tv_volume",   x: 1034, y: 821,  w: 50,  h: 13  },
    { id: "tv-onoff",   name: "tv_onoff",    x: 717,  y: 1067, w: 36,  h: 34  },
    { id: "tv-twitch",  name: "tv_channels", x: 763,  y: 1068, w: 21,  h: 30  },
    { id: "tv-youtube", name: "tv_menu",     x: 807,  y: 1069, w: 20,  h: 29  },

    { id: "radio-onoff",   name: "radio_onoff",   x: 615, y: 569, w: 28, h: 23 },
    { id: "radio-switch",  name: "radio_switch",  x: 715, y: 609, w: 24, h: 24 },
    { id: "radio-volume",  name: "radio_volume",  x: 741, y: 609, w: 22, h: 25 },
    { id: "radio-station", name: "radio_station", x: 645, y: 577, w: 98, h: 15, rot: 3 },

    { id: "fireplace",  name: "fireplace",     x: 124,  y: 904,  w: 280, h: 199 },
    { id: "clock",      name: "clock",         x: 883,  y: 515,  w: 70,  h: 117 },
    { id: "squeak",     name: "squeak squeak", x: 9,    y: 1090, w: 59,  h: 90  },
    { id: "moon",       name: "moon",          x: 1777, y: 42,   w: 220, h: 170 },
    { id: "cat-purr",   name: "cat_purr",      x: 358,  y: 1282, w: 71,  h: 72  },
    { id: "catmeow2",   name: "catmeow2",      x: 668,  y: 658,  w: 155, h: 59  },
    { id: "catmeow1",   name: "catmeow1",      x: 553,  y: 910,  w: 85,  h: 120 },
    { id: "mohan",      name: "mohan",         x: 1245, y: 749,  w: 300, h: 357 },
    { id: "nom",        name: "nom",           x: 2152, y: 1125, w: 73,  h: 60  },
    { id: "region-1",   name: "book_credits",  x: 640,  y: 752,  w: 20,  h: 48  }
  ];

  var EGGS = {
    "squeak": "vLJERILmd8w"
  };

  var HELP = {
    "tv-onoff":        "On/Off",
    "tv-next":         "Next",
    "tv-random":       "Random",
    "tv-volume":       "Volume",
    "tv-twitch":       "Channels",
    "tv-youtube":      "Menu",
    "radio-onoff":     "On/Off",
    "radio-switch":    "Next",
    "radio-volume":    "Volume",
    "radio-station":   "Music"
  };

  var TWITCH_PRESETS = [
    { label: "mohan_coy", channel: "mohan_coy" },
    { label: "kacey",     channel: "kacey" }
  ];

  var YT_PRESETS = [
    { label: "Rich & Jen",      id: "UCdKBjP5OToC8xdckCxxa0jA" },
    { label: "VA Fun Seekers",  id: "UC9XxHnREdy2SacokiYcNwLw" },
    { label: "Will & Dawn",     id: "UCXnEaF8sO9_yFegZ7p5xsLg" },
    { label: "Smokey Mountain", id: "UCeIw8zmkjGUoZP28Bp-xCKg" },
    { label: "Pokemon",         id: "UC8wrbl5viYtQmRUgdFdf4ew" }
  ];

  function uploadsOf(channelId) { return "UU" + channelId.slice(2); }

  var VOLUME_FOR = { "tv-volume": "TV volume", "radio-volume": "Radio volume" };

  var TV_BROADCASTS = [
    { label: "Retro Plus TV",    url: "https://video06.logicahost.com.br/aretroplustv01/aretroplustv01/playlist.m3u8", uuid: "48a95457-66dd-4c6a-9462-72a1cd929446" },
    { label: "RetroStrange TV",  url: "https://live.retrostrange.com/hls/stream.m3u8", uuid: "cb1f3f15-61c8-4d14-9906-f6bfb88d4ba4" },
    { label: "Now Rock",         url: "https://lightning-now90s-samsungnz.amagi.tv/playlist.m3u8" },
    { label: "Intergalactic FM", url: "https://intergalactic.tv/live/smil:tv.smil/playlist.m3u8", uuid: "d6c34790-76f6-4e74-a529-d0d9ae563e1b" },
    { label: "Now 80s",          url: "https://lightning-now80s-samsunguk.amagi.tv/playlist.m3u8" },
    { label: "Now 70s",          url: "https://lightning-now70s-samsungnz.amagi.tv/playlist.m3u8" },
    { label: "MUGEN Radio",      url: "https://mugenradio.com/hls/live.m3u8", uuid: "d266dca3-e9dc-4764-921e-8d26a9d8b309" },
    { label: "MUSIC BOX Classic", url: "https://dash2.antik.sk/live/mb_classic/index.m3u8" },
    { label: "BBC News",         url: "https://vs-hls-push-ww-live.akamaized.net/x=4/i=urn:bbc:pips:service:bbc_news_channel_hd/t=3840/v=pv14/b=5070016/main.m3u8" }
  ];

  var RADIO_TRACKS = [
    "5_subs.mp4",
    "basement.mp4",
    "Burgers_in_the_Toaster.mp4",
    "cannot_file_a_ticket.mp4",
    "coy_kpop.mp4",
    "daily_reset.mp4",
    "dont_be_a_mohan_coy.mp4",
    "Favorite_Cat_Boy.mp4",
    "fornite_fails_1.mp4",
    "Four_Bars_of_G.mp4",
    "Friendly_Fire_Idiot.mp4",
    "Head_Held_High.mp4",
    "Kawaii_And_Fierce.mp4",
    "landlord_called.mp4",
    "leader.mp4",
    "Lobby_for_One.mp4",
    "lullaby.mp4",
    "miles_between_the_frames.mp4",
    "mohan_fortnite_rap.mp4",
    "mohan_happy_fortnite_league_1.mp4",
    "mohan_reggae.mp4",
    "Please_Ping_for_the_Crew.mp4",
    "stuck_in_the_system.mp4",
    "talk_to_me_miles.mp4",
    "The_Feeder_King.mp4",
    "Where_the_Woodsmoke_Went.mp4"
  ];

  var TV_CLIPS = [
    "banjo.mp4",
    "butterfree.mp4",
    "chef mohan.mp4",
    "dear leader.mp4",
    "gamer.mp4",
    "good luck besties.mp4",
    "help us mohan.mp4",
    "interview.mp4",
    "it just isnt right.mp4",
    "kitchen chaos.mp4",
    "kpop star.mp4",
    "mohan kaceyholly.mp4",
    "nani.mp4",
    "olive garden.mp4",
    "pupcup_curse.mp4",
    "rich and jen.mp4",
    "skating king.mp4",
    "smoking fajitas.mp4",
    "smoking fajitas 2.mp4",
    "smoking fajitas 3.mp4",
    "storytime.mp4",
    "why would he lie.mp4"
  ];

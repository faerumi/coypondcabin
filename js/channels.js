  "use strict";

  var YT_SHUT_STORE = "cottage.ytsections.v1";
  var ytShut = {};
  try { ytShut = JSON.parse(localStorage.getItem(YT_SHUT_STORE) || "{}") || {}; } catch (e) {}

  var SOMA_PRESETS = [
    { label: "Nightwave Plaza",  url: "https://radio.plaza.one/ogg", codec: "OGG" },
    { label: "Yumi Co. Radio",   url: "https://yumicoradio.net/stream" },
    { label: "Gensokyo Radio",   url: "https://stream.gensokyoradio.net/2", codec: "OGG" },
    { label: "Only Hits K-Pop",  url: "https://kpop.onlyhit.us/play" },
    { label: "Heart 80s",        url: "https://media-ssl.musicradio.com/Heart80sMP3" },
    { label: "80s Drive",        url: "https://samcloud.spacial.com/api/listen?sid=111415&m=sc&rid=293634&t=ssl?&80sradio128mp3stereo44" },
    { label: "Magic Radio UK",   url: "https://stream-mz.hellorayo.co.uk/magicnational.mp3?direct=true" },
    { label: "Club Hits 2000s",  url: "https://radio.retrolan.party:8000/radio.mp3" },
    { label: "Anon.FM",          url: "https://icecast.anon.fm/radio" }
  ];

  var CH_STORE = "cottage.channels.v1";
  var channels = null;

  function seedChannels() {
    return {
      twitch: TWITCH_PRESETS.map(function (q) {
        return { label: q.label, channel: q.channel };
      }),
      youtube: YT_PRESETS.map(function (q) {
        return { label: q.label, list: uploadsOf(q.id) };
      }),
      tv: TV_BROADCASTS.map(function (q) {
        return { label: q.label, url: q.url, uuid: q.uuid || null };
      }),
      soma: SOMA_PRESETS.map(function (q) {
        return { label: q.label, url: q.url, alts: [q.url] };
      })
    };
  }
  try {
    var sc2 = JSON.parse(localStorage.getItem(CH_STORE) || "null");
    if (sc2 && Array.isArray(sc2.twitch) && Array.isArray(sc2.youtube)) { channels = sc2; }
  } catch (e) {}
  if (!channels) { channels = seedChannels(); }
  if (!Array.isArray(channels.soma)) { channels.soma = seedChannels().soma; saveChannels(); }
  if (!Array.isArray(channels.tv)) { channels.tv = seedChannels().tv; saveChannels(); }
  if (channels.soma.some(function (q) { return /somafm\.com/i.test(q.url || ""); })) {
    channels.soma = seedChannels().soma;
    saveChannels();
  }

  var SEEN_STORE = "cottage.seeded.v1";

  function storageFlag(key) {
    try { return !!localStorage.getItem(key); } catch (e) { return false; }
  }
  function setStorageFlag(key) {
    try { localStorage.setItem(key, "1"); } catch (e) {}
  }

  var RESTORE_STORE = "cottage.tvrestore.v2";
  (function restoreBroadcastFavourites() {
    if (storageFlag(RESTORE_STORE)) { return; }
    var added = 0;
    TV_BROADCASTS.forEach(function (q) {
      var here = channels.tv.some(function (c) { return c.url === q.url; });
      if (here) { return; }
      channels.tv.push({ label: q.label, url: q.url, uuid: q.uuid || null });
      added++;
    });
    if (added) {
      var rank = {};
      TV_BROADCASTS.forEach(function (q, i) { rank[q.url] = i; });
      channels.tv.sort(function (a, b) {
        var ra = rank[a.url], rb = rank[b.url];
        if (ra === undefined && rb === undefined) { return 0; }
        if (ra === undefined) { return 1; }
        if (rb === undefined) { return -1; }
        return ra - rb;
      });
      saveChannels();
      console.log("restored " + added + " broadcast favourite(s)");
    }
    setStorageFlag(RESTORE_STORE);
  })();

  var SOMA_RESTORE_STORE = "cottage.somarestore.v1";
  (function restoreStationFavourites() {
    if (storageFlag(SOMA_RESTORE_STORE)) { return; }
    var added = 0;
    SOMA_PRESETS.forEach(function (q) {
      var here = channels.soma.some(function (c) { return c.url === q.url; });
      if (here) { return; }
      channels.soma.push({ label: q.label, url: q.url, alts: [q.url] });
      added++;
    });
    if (added) {
      var rank = {};
      SOMA_PRESETS.forEach(function (q, i) { rank[q.url] = i; });
      channels.soma.sort(function (a, b) {
        var ra = rank[a.url], rb = rank[b.url];
        if (ra === undefined && rb === undefined) { return 0; }
        if (ra === undefined) { return 1; }
        if (rb === undefined) { return -1; }
        return ra - rb;
      });
      saveChannels();
      console.log("restored " + added + " station favourite(s)");
    }
    setStorageFlag(SOMA_RESTORE_STORE);
  })();

  var DROP_STORE = "cottage.dropped.v1";
  (function dropRetiredStations() {
    if (storageFlag(DROP_STORE)) { return; }
    var gone = ["https://radio.rklab.co.in/stream.mp3"];
    var before = channels.soma.length;
    channels.soma = channels.soma.filter(function (q) { return gone.indexOf(q.url) < 0; });
    if (channels.soma.length !== before) {
      if (somaIdx >= channels.soma.length) { somaIdx = 0; }
      saveChannels();
      console.log("dropped " + (before - channels.soma.length) + " retired station(s)");
    }
    setStorageFlag(DROP_STORE);
  })();

  var REMOUNT_STORE = "cottage.remount.v1";
  (function moveToWorkingMounts() {
    if (storageFlag(REMOUNT_STORE)) { return; }
    var moved = { "https://stream.gensokyoradio.net/3": "https://stream.gensokyoradio.net/2" };
    var changed = 0;
    channels.soma.forEach(function (q) {
      if (!moved[q.url]) { return; }
      q.url = moved[q.url];
      q.alts = [q.url];
      changed++;
    });
    if (changed) {
      saveChannels();
      console.log("moved " + changed + " station(s) to a mount that plays here");
    }
    setStorageFlag(REMOUNT_STORE);
  })();

  var SOMAORDER_STORE = "cottage.somaorder.v1";
  (function matchStationOrder() {
    if (storageFlag(SOMAORDER_STORE)) { return; }
    var order = SOMA_PRESETS.map(function (q) { return q.url; });
    var preset = [], added = [];
    channels.soma.forEach(function (q) {
      (order.indexOf(q.url) > -1 ? preset : added).push(q);
    });
    preset.sort(function (a, b) { return order.indexOf(a.url) - order.indexOf(b.url); });
    channels.soma = preset.concat(added);
    if (somaIdx >= channels.soma.length) { somaIdx = 0; }
    saveChannels();
    setStorageFlag(SOMAORDER_STORE);
  })();

  var TVORDER_STORE = "cottage.tvorder.v2";
  (function matchBroadcastOrder() {
    if (storageFlag(TVORDER_STORE)) { return; }
    var order = TV_BROADCASTS.map(function (q) { return q.url; });
    var preset = [], added = [];
    channels.tv.forEach(function (c) {
      (order.indexOf(c.url) > -1 ? preset : added).push(c);
    });
    preset.sort(function (a, b) { return order.indexOf(a.url) - order.indexOf(b.url); });
    channels.tv = preset.concat(added);
    saveChannels();
    setStorageFlag(TVORDER_STORE);
  })();

  var RETIRED_STORE = "cottage.retired.v3";
  (function retireOldPresets() {
    if (storageFlag(RETIRED_STORE)) { return; }
    var gone = [
      "https://lofi-beats.stream.laut.fm/lofi-beats",
      "https://media-ssl.musicradio.com/ChillMP3",
      "https://0nlineradio.radioho.st/lounge-coffee-bar-lounge?ref=radio-browser26",
      "https://0nlineradio.radioho.st/lounge-piano-jazz-bar?ref=radio-browser26",
      "https://cafe-roma-lounge.stream.laut.fm/cafe-roma-lounge",
      "https://radio4.vip-radios.fm:18060/stream-128kmp3-SmoothJazzLounge",
      "https://jfm1.hostingradio.ru:14536/ijstream.mp3",
      "https://0nlineradio.radioho.st/lounge-ibiza-chillout-lounge?ref=rb26",
      "https://caster04.streampakket.com/proxy/8982/CeltCast",
      "https://s2.stationplaylist.com:9000/gaiafm.aac",
      "https://my2.radiolize.com/radio/8100/radio.mp3",
      "https://stupidpotato.com/christmas-lounge/live",
      "https://myradio24.org/2455"
    ];
    var before = channels.soma.length;
    channels.soma = channels.soma.filter(function (q) { return gone.indexOf(q.url) < 0; });
    if (channels.soma.length !== before) {
      if (somaIdx >= channels.soma.length) { somaIdx = 0; }
      saveChannels();
      console.log("retired " + (before - channels.soma.length) + " old station(s)");
    }

    var goneTv = [
      "https://live-hls-web-aje-gcp.thehlive.com/AJE/index.m3u8",
      "https://www.bloomberg.com/media-manifest/streams/eu.m3u8"
    ];
    var beforeTv = channels.tv.length;
    channels.tv = channels.tv.filter(function (q) { return goneTv.indexOf(q.url) < 0; });
    if (channels.tv.length !== beforeTv) {
      saveChannels();
      console.log("retired " + (beforeTv - channels.tv.length) + " old channel(s)");
    }

    var before = channels.soma.length;
    channels.soma = channels.soma.filter(function (q) {
      return gone.indexOf(q.url) < 0;
    });
    if (channels.soma.length !== before) {
      if (somaIdx >= channels.soma.length) { somaIdx = 0; }
      saveChannels();
      console.log("retired " + (before - channels.soma.length) + " old preset(s)");
    }
    setStorageFlag(RETIRED_STORE);
  })();

  (function introduceNewPresets() {
    var seen = {};
    try { seen = JSON.parse(localStorage.getItem(SEEN_STORE) || "{}") || {}; } catch (e) {}
    var fresh = seedChannels(), added = 0;
    ["twitch", "youtube", "tv", "soma"].forEach(function (kind) {
      fresh[kind].forEach(function (entry) {
        var key = kind + ":" + (entry.channel || entry.list || entry.url || entry.label);
        if (seen[key]) { return; }
        seen[key] = 1;
        var here = channels[kind].some(function (q) {
          return (q.channel || q.list || q.url || q.label) ===
                 (entry.channel || entry.list || entry.url || entry.label);
        });
        if (!here) { channels[kind].push(entry); added++; }
      });
    });
    try { localStorage.setItem(SEEN_STORE, JSON.stringify(seen)); } catch (e) {}
    if (added) { saveChannels(); console.log("added " + added + " new preset(s)"); }
  })();

  function saveChannels() {
    try { localStorage.setItem(CH_STORE, JSON.stringify(channels)); } catch (e) {}
  }

  function ytTargetFrom(text) {
    text = (text || "").trim();
    if (!text) { return null; }
    var ch = text.match(/channel\/(UC[\w-]{20,24})/) || text.match(/^(UC[\w-]{20,24})$/);
    if (ch) { return { list: uploadsOf(ch[1]) }; }
    var pl = text.match(/[?&]list=((?:PL|UU|OL)[\w-]+)/);
    if (pl) { return { list: pl[1] }; }
    var vid = ytIdFrom(text);
    if (vid) { return { video: vid }; }
    if (/@[\w.-]+/.test(text)) { return { handle: true }; }
    return null;
  }

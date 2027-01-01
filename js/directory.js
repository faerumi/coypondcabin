  "use strict";

  var RB_FALLBACK = "https://all.api.radio-browser.info";
  var rbServers = null, rbAt = 0;

  function rbBase() {
    if (rbServers && rbServers.length) { return rbServers[rbAt % rbServers.length]; }
    return RB_FALLBACK;
  }

  function rbDiscover() {
    fetch(RB_FALLBACK + "/json/servers", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (list) {
        if (!Array.isArray(list) || !list.length) { return; }
        var urls = list.map(function (q) { return "https://" + (q.name || q); })
                       .filter(function (u) { return /^https:\/\/[\w.-]+$/.test(u); });
        for (var i = urls.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var t = urls[i]; urls[i] = urls[j]; urls[j] = t;
        }
        rbServers = urls;
        console.log("radio-browser: " + urls.length + " servers");
      })
      .catch(function () {  });
  }

  function rbSearch(params, cb) {
    var tries = 0;
    function go() {
      var u = rbBase() + "/json/stations/search?hidebroken=true&order=clickcount" +
              "&reverse=true&limit=40&" + params;
      fetch(u, { cache: "no-store" })
        .then(function (r) { return r.json(); })
        .then(function (list) {
          cb((list || []).filter(function (q) {
            return /^https:/i.test(q.url_resolved || "");
          }));
        })
        .catch(function () {
          rbAt++;
          if (++tries < 3) { go(); } else { cb(null); }
        });
    }
    go();
  }


  var LIB_BLOCKED = ["foxnews", "fox news"];
  var LIB_RELIGIOUS = ["religio", "christian", "gospel", "catholic", "islam",
    "quran", "muslim", "bhakti", "devotional", "spiritual", "church", "worship",
    "bible", "jesus", "christ", "hillsong", "ewtn", "k-love", "prayer",
    "sermon", "hindu", "temple", "torah", "jewish", "buddh"];
  var LIB_MISLABELLED = ["bollywood", "hindi", "marathi", "tamil", "telugu",
    "kannada", "malayalam", "akashvani", "vividh bharati", "air fm", "desi",
    "punjabi", "urdu", "bangla", "betar"];
  var NON_LATIN = /[\u0600-\u06FF\u0900-\u097F\u4E00-\u9FFF\u0400-\u04FF\u0E00-\u0E7F\u0590-\u05FF]/;

  var LIB_CATS = {
    "Chill": ["lofi", "lo-fi", "chill", "ambient", "downtempo", "study",
              "sleep", "relax"],
    "Jazz & Blues": ["jazz", "blues", "swing", "bebop"],
    "Classical": ["classical", "baroque", "opera", "symphon", "piano",
                  "orchestr"],
    "Rock & Metal": ["rock", "metal", "punk", "grunge", "alternative",
                     "hardcore", "hardstyle"],
    "Pop & Hits": ["pop", "top 40", "hits", "chart", "contemporary",
                   "hit music"],
    "Electronic": ["electronic", "house", "techno", "trance", "edm", "dnb",
                   "drum and bass", "synth", "dance", "disco", "eurodance",
                   "italo"],
    "Hip Hop & R&B": ["hip hop", "hiphop", "rap", "r&b", "rnb", "urban",
                      "funk", "beats"],
    "Country & Folk": ["country", "folk", "bluegrass", "americana"],
    "Oldies & Retro": ["oldies", "60s", "70s", "80s", "90s", "retro",
                       "classic hits", "vintage", "1940s", "1950s",
                       "big band", "old time radio"],
    "World & Reggae": ["reggae", "ska", "latin", "afro", "celtic", "world",
                       "caribbean"],
    "News & Talk": ["news", "talk", "current affairs", "public radio", "npr",
                    "cnn", "bbc"],
    "Soundtrack": ["anime", "cinema", "soundtrack", "game", "video game",
                   "touhou"],
    "Comedy": ["comedy", "humour", "humor"],
    "Variety": ["variety", "community radio", "mixed", "adult contemporary"]
  };
  var LIB_CAT_ORDER = ["Chill", "Jazz & Blues", "Classical", "Rock & Metal",
    "Pop & Hits", "Electronic", "Hip Hop & R&B", "Country & Folk",
    "Oldies & Retro", "World & Reggae", "News & Talk", "Soundtrack", "Comedy",
    "Variety"];

  function libHay(st) {
    return ((st.name || "") + " " + (st.tags || "")).toLowerCase();
  }
  function libHas(st, words) {
    var h = libHay(st);
    for (var i = 0; i < words.length; i++) {
      if (h.indexOf(words[i]) >= 0) { return true; }
    }
    return false;
  }
  function libEligible(st) {
    if (!/^https:/i.test(st.url_resolved || "")) { return false; }
    if (/somafm/i.test(st.url_resolved) || /somafm/i.test(st.name || "")) { return false; }
    if (LIB_BLOCKED.some(function (w) { return (st.name || "").toLowerCase().indexOf(w) >= 0; })) {
      return false;
    }
    if (NON_LATIN.test(st.name || "")) { return false; }
    if (libHas(st, LIB_RELIGIOUS)) { return false; }
    if (libHas(st, LIB_MISLABELLED)) { return false; }
    return true;
  }
  function libCategoryOf(st) {
    var h = libHay(st), best = null, bestScore = 0;
    for (var i = 0; i < LIB_CAT_ORDER.length; i++) {
      var c = LIB_CAT_ORDER[i], words = LIB_CATS[c], n = 0;
      for (var j = 0; j < words.length; j++) {
        if (h.indexOf(words[j]) >= 0) { n++; }
      }
      if (n > bestScore) { bestScore = n; best = c; }
    }
    return best;
  }

  var library = { radio: null, tv: null };
  var libBroken = { radio: false, tv: false };
  var libBusy = { radio: false, tv: false };
  var LIB_KEY = "cottage.library.v2";
  var LIB_MAX_AGE = 24 * 3600 * 1000;

  function libInCat(kind, cat) {
    var l = library[kind] || [];
    return l.filter(function (st) { return st.cat === cat; });
  }

  function libSave() {
    try {
      localStorage.setItem(LIB_KEY, JSON.stringify({
        at: Date.now(), radio: library.radio, tv: library.tv
      }));
    } catch (e) {}
  }

  function libHealFavourites() {
    var ours = {};
    TV_BROADCASTS.forEach(function (b) { ours[b.url] = 1; });
    SOMA_PRESETS.forEach(function (b) { ours[b.url] = 1; });

    var byId = {};
    ["radio", "tv"].forEach(function (k) {
      (library[k] || []).forEach(function (st) { byId[st.uuid] = st; });
    });
    var touched = false;
    [["soma", "radio"], ["tv", "tv"]].forEach(function (pair) {
      if (!library[pair[1]]) { return; }
      (channels[pair[0]] || []).forEach(function (f) {
        if (ours[f.url]) {
          if (f.lost) { f.lost = false; touched = true; }
          return;
        }
        if (!f.uuid) { return; }
        var live = byId[f.uuid];
        if (live) {
          if (f.lost) { f.lost = false; touched = true; }
          if (live.url && live.url !== f.url) {
            console.log("library: url changed for " + f.label);
            f.url = live.url;
            f.alts = [live.url];
            touched = true;
          }
        } else if (!f.lost) {
          f.lost = true; touched = true;
          console.log("library: " + f.label + " is no longer in the directory");
        }
      });
    });
    if (touched) { saveChannels(); }
  }

  function libFetch(kind, cb) {
    if (libBusy[kind]) { return; }
    libBusy[kind] = true;
    var tries = 0;
    (function go() {
      var u = rbBase() + "/json/stations/search?hidebroken=true&language=english" +
              "&order=clickcount&reverse=true&limit=3000" +
              (kind === "tv" ? "&codec=" + encodeURIComponent("AAC,H.264") : "");
      fetch(u, { cache: "no-store" })
        .then(function (r) { return r.json(); })
        .then(function (list) {
          var out = [];
          (list || []).forEach(function (st) {
            if (!libEligible(st)) { return; }
            var c = libCategoryOf(st);
            if (!c) { return; }
            out.push({ name: (st.name || "Station").trim().slice(0, 48),
                       url: st.url_resolved, uuid: st.stationuuid,
                       cat: c, country: st.country || "",
                       codec: (st.codec || "").toUpperCase() });
          });
          var before = library[kind] ? library[kind].length : 0;
          library[kind] = out;
          libBusy[kind] = false;
          console.log("library/" + kind + ": " + out.length + " stations" +
                      (before ? " (was " + before + ")" : ""));
          libSave();
          libHealFavourites();
          if (cb) { cb(); }
        })
        .catch(function () {
          rbAt++;
          if (++tries < 3) { return go(); }
          libBusy[kind] = false;
          libBroken[kind] = true;
          if (cb) { cb(); }
        });
    }());
  }

  function libLoad(kind, cb) {
    if (libBroken[kind]) { if (cb) { cb(); } return; }
    if (library[kind]) {
      if (cb) { cb(); }
      return;
    }
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(LIB_KEY) || "null"); } catch (e) {}
    if (raw && raw[kind] && raw[kind].length) {
      library[kind] = raw[kind];
      console.log("library/" + kind + ": " + raw[kind].length + " from cache");
      libHealFavourites();
      if (cb) { cb(); }
      if (Date.now() - (raw.at || 0) > LIB_MAX_AGE) { libFetch(kind, cb); }
      return;
    }
    libFetch(kind, cb);
  }

  setInterval(function () {
    ["radio", "tv"].forEach(function (k) { if (library[k]) { libFetch(k); } });
  }, LIB_MAX_AGE);

  function libResolve(uuid, cb) {
    if (!uuid) { return cb(null); }
    fetch(rbBase() + "/json/stations/byuuid/" + encodeURIComponent(uuid),
          { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (a) { cb(a && a[0] && a[0].url_resolved ? a[0].url_resolved : null); })
      .catch(function () { cb(null); });
  }


  function rbReportPlay(uuid) {
    if (!uuid) { return; }
    try { fetch(rbBase() + "/json/url/" + uuid, { cache: "no-store" }).catch(function () {}); }
    catch (e) {}
  }

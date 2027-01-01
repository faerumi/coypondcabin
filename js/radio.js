  "use strict";

  var radioEl = $("radio-media");
  var streamEl = $("radio-stream");
  var tvEl = $("tv-video");
  var tvShell = $("tv-shell");

  var EN_STORE = "cottage.enabled.v1";
  var enabled = { tv: {}, radio: {} };
  try {
    var se = JSON.parse(localStorage.getItem(EN_STORE) || "null");
    if (se && se.tv && se.radio) { enabled = se; }
  } catch (e) {}
  function saveEnabled() {
    try { localStorage.setItem(EN_STORE, JSON.stringify(enabled)); } catch (e) {}
  }
  function isOn(kind, name) { return enabled[kind][name] !== false; }
  function listOf(kind) { return kind === "tv" ? TV_CLIPS : RADIO_TRACKS; }
  function onIdx(kind) {
    var l = listOf(kind), out = [];
    for (var i = 0; i < l.length; i++) { if (isOn(kind, l[i])) { out.push(i); } }
    return out;
  }
  function nextOn(kind, i) {
    var l = listOf(kind);
    for (var n = 1; n <= l.length; n++) {
      var j = (i + n) % l.length;
      if (isOn(kind, l[j])) { return j; }
    }
    return -1;
  }

  var radioFails = 0, tvFails = 0;
  var RADIO_SRC_STORE = "cottage.radiosource.v1";
  var radioSource = "tracks";
  var somaIdx = 0;
  var firstRun = false;
  try {
    var rs = localStorage.getItem(RADIO_SRC_STORE);
    if (rs === "soma") { radioSource = "soma"; }
    firstRun = !rs;
  } catch (e) {}
  var searching = false;

  function stopStationSearch(why) {
    if (searching) { radioOn = false; if (srcOpen) { srcRender(); } }
    if (!searching) { return; }
    searching = false;
    cancelSkips("radio");
    clearTimeout(streamEl._stall);
    somaFails = 0;
    somaHost = 0;
    try { streamEl.pause(); streamEl.removeAttribute("src"); streamEl.load(); } catch (e) {}
    console.log("station search stopped: " + why);
  }

  function setRadioSource(v) {
    if (v !== "soma") { stopStationSearch("switched to " + v); }
    radioSource = v;
    try { localStorage.setItem(RADIO_SRC_STORE, v); } catch (e) {}
  }

  var radioIdx = Math.floor(Math.random() * RADIO_TRACKS.length);
  var tvIdx = Math.floor(Math.random() * TV_CLIPS.length);
  var radioOn = false, tvOn = false;

  function mediaSrc(folder, file) {
    return "assets/" + folder + "/" + encodeURIComponent(file);
  }

  var STALL_MS = 9000;
  var SKIP_MS = 400;

  var skipTimers = { tv: null, radio: null };
  function softSkip(fn, who) {
    who = who || "tv";
    clearTimeout(skipTimers[who]);
    skipTimers[who] = setTimeout(function () {
      skipTimers[who] = null;
      if (who === "tv" ? tvOn : radioOn) { fn(); }
    }, SKIP_MS);
  }
  function cancelSkips(who) {
    clearTimeout(skipTimers[who]);
    skipTimers[who] = null;
  }

  function hideShellIfIdle() {
    if (!menuIsOpen()) { tvShell.classList.remove("on"); }
  }

  function failSkip(el, why, name, onFail) {
    console.warn((el === tvEl ? "tv" : "radio") + ": " + why + " - " + name);
    if (el === tvEl) { tvFails++; } else { radioFails++; }
    if ((el === tvEl ? tvFails : radioFails) >= 5) {
      if (el === tvEl) { tvOn = false; hideShellIfIdle(); }
      else { radioOn = false; }
      console.error("5 files in a row would not play - is the folder being " +
                    "served, and does the server support range requests?");
      return;
    }
    softSkip(onFail, el === tvEl ? "tv" : "radio");
  }

  function playMedia(el, folder, list, idx, onFail) {
    clearTimeout(el._stall);
    el._stall = setTimeout(function () {
      if (el.readyState >= 3) { return; }
      try { el.removeAttribute("src"); el.load(); } catch (e) {}
      failSkip(el, "stalled after " + (STALL_MS / 1000) + "s", list[idx], onFail);
    }, STALL_MS);

    el.src = mediaSrc(folder, list[idx]);
    var pr = el.play();
    if (pr && pr.catch) {
      pr.catch(function (err) {
        if (err && err.name === "NotAllowedError") { return; }
        failSkip(el, "play refused (" + (err && err.name) + ")", list[idx], onFail);
      });
    }
  }

  function radioPlay(i) {
    streamEl.pause();
    setRadioSource("tracks");
    radioIdx = (i + RADIO_TRACKS.length) % RADIO_TRACKS.length;
    radioOn = true;
    radioEl.volume = volume["radio-volume"];
    playMedia(radioEl, "radio", RADIO_TRACKS, radioIdx, radioNext);
    console.log("radio:", RADIO_TRACKS[radioIdx]);
  }
  var waitingForGesture = false;
  var reresolvedThisSession = {};
  function retryAfterGesture() {
    if (!waitingForGesture) { return; }
    waitingForGesture = false;
    if (!radioOn || radioSource !== "soma") { return; }
    var held = currentStation || channels.soma[somaIdx];
    if (held) { playStation(held); }
  }
  window.addEventListener("pointerdown", retryAfterGesture);
  window.addEventListener("keydown", retryAfterGesture);

  function playStation(entry, fromList) {
    var list = channels.soma;
    if (!entry) {
      if (!list.length) { radioOn = false; return; }
      somaIdx = Math.min(somaIdx, list.length - 1);
      entry = list[somaIdx];
    }
    if (fromList) { somaIdx = Math.max(0, list.indexOf(entry)); somaHost = 0; }
    oneOffStation = !fromList && list.indexOf(entry) < 0;
    currentStation = entry;
    setRadioSource("soma");
    radioOn = true;
    radioEl.pause();
    clearTimeout(streamEl._stall);
    streamEl.volume = volume["radio-volume"];
    streamEl.src = (entry.alts && entry.alts[somaHost]) || entry.url;
    if (fromList && entry.uuid) { rbReportPlay(entry.uuid); }
    var gen = ++playGen;
    var pr = streamEl.play();
    if (pr && pr.catch) {
      pr.catch(function (err) {
        if (gen !== playGen) { return; }
        if (err && err.name === "AbortError") { return; }
        if (err && err.name === "NotAllowedError") {
          clearTimeout(streamEl._stall);
          waitingForGesture = true;
          console.warn("station: waiting for a click before audio may start");
          showToast("radio-onoff", "Click anywhere to start the radio");
          return;
        }
        stationFailed("would not start (" + (err && err.name) + ")");
      });
    }
    streamEl._stall = setTimeout(function () {
      if (gen !== playGen) { return; }
      if (streamEl.readyState > 0 || !radioOn) { return; }
      stationFailed("nothing after 15s");
    }, 15000);
    console.log("station:", entry.label, entry.url);
    if (menuIsOpen()) { menuRender(); }
  }

  var somaFails = 0, somaHost = 0, playGen = 0;
  var oneOffStation = false;
  var currentStation = null;

  function stationFailed(why) {
    if (!streamEl.paused && streamEl.readyState >= 2 && !streamEl.error) {
      console.warn("station: ignoring '" + why + "' - audio is playing");
      return;
    }
    if (oneOffStation) {
      oneOffStation = false;
      somaFails = 0; somaHost = 0; searching = false;
      clearTimeout(streamEl._stall);
      radioOn = false;
      try { streamEl.pause(); streamEl.removeAttribute("src"); streamEl.load(); } catch (e) {}
      console.warn("station: the random pick would not play - " + why);
      if (srcOpen) {
        stationFail = "That one didn't respond. Try again?";
        srcRender();
      } else {
        showToast("radio-station", "That one didn't respond. Try again?");
      }
      return;
    }
    var list = channels.soma, cur = list[somaIdx] || {};
    console.warn("station: " + why + " - " + (cur.label || "?"));
    if (cur.alts && somaHost < cur.alts.length - 1) {
      somaHost++;
      console.warn("station: trying alternate " + somaHost);
      searching = true;
      return softSkip(function () { playStation(cur); }, "radio");
    }
    if (cur.uuid && !reresolvedThisSession[cur.uuid]) {
      reresolvedThisSession[cur.uuid] = 1;
      console.warn("station: re-resolving " + cur.label + " by id");
      searching = true;
      libResolve(cur.uuid, function (fresh) {
        if (fresh && fresh !== cur.url) {
          console.log("station: directory moved it to " + fresh);
          cur.url = fresh;
          cur.alts = [fresh];
          somaHost = 0;
          saveChannels();
          return softSkip(function () { playStation(cur); }, "radio");
        }
        searching = false;
        stationFailed("no newer address on file");
      });
      return;
    }

    somaHost = 0;
    if (++somaFails >= Math.min(5, Math.max(1, list.length))) {
      radioOn = false;
      searching = false;
      somaFails = 0;
      somaHost = 0;
      // Giving up has to stop the element too. Marking the radio off while a
      // half-loaded attempt was still in flight let it arrive a moment later
      // and play on, with the panel insisting nothing was on.
      cancelSkips("radio");
      clearTimeout(streamEl._stall);
      try { streamEl.pause(); streamEl.removeAttribute("src"); streamEl.load(); } catch (e) {}
      currentStation = null;
      if (srcOpen) { srcRender(); }
      console.error("stations: several in a row would not play. The host may be " +
                    "rate limiting or unreachable; try again in a minute.");
      showToast("radio-onoff", "Stations unavailable just now");
      return;
    }
    searching = true;
    softSkip(stationNext, "radio");
  }

  function stationNext() {
    var list = channels.soma;
    if (!list.length) { radioOn = false; console.warn("no stations in the list"); return; }
    somaIdx = (somaIdx + 1) % list.length;
    playStation(list[somaIdx]);
  }

  function stationRandom() {
    var list = channels.soma;
    if (!list.length) { return; }
    if (list.length < 2) { return playStation(list[0], true); }
    var n = somaIdx;
    while (n === somaIdx) { n = Math.floor(Math.random() * list.length); }
    somaIdx = n;
    playStation(list[n]);
  }

  function radioRandom() {
    var pool = RADIO_TRACKS.filter(function (n) { return isOn("radio", n); });
    if (!pool.length) {
      radioOn = false; radioEl.pause();
      warnEmpty("radio", "radio-switch");
      return;
    }
    var pick = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1) {
      while (pick === RADIO_TRACKS[radioIdx]) {
        pick = pool[Math.floor(Math.random() * pool.length)];
      }
    }
    radioPlay(RADIO_TRACKS.indexOf(pick));
  }

  function announceNowPlaying() {
    if (srcOpen) { return; }
    if (radioSource === "soma") {
      var st = (currentStation && currentStation.label) ||
               (channels.soma[somaIdx] || {}).label || "";
      if (st) { showToast("radio-switch", "Now playing \u201c" + st + "\u201d broadcast"); }
      return;
    }
    var track = prettify(RADIO_TRACKS[radioIdx]);
    if (track) { showToast("radio-switch", "Now playing: " + track); }
  }

  function radioNext(fromClick) {
    if (radioSource === "soma") {
      stationNext();
      if (fromClick) { announceNowPlaying(); }
      return;
    }
    var j = nextOn("radio", radioIdx);
    if (j < 0) {
      radioOn = false; radioEl.pause();
      console.warn("radio: every track is unticked");
      if (fromClick) { warnEmpty("radio", "radio-switch"); }
      return;
    }
    radioPlay(j);
    if (fromClick) { announceNowPlaying(); }
  }
  function radioStart() {
    if (!isOn("radio", RADIO_TRACKS[radioIdx])) {
      var j = nextOn("radio", radioIdx);
      if (j < 0) {
        console.warn("radio: every track is unticked");
        warnEmpty("radio", "radio-onoff");
        return;
      }
      radioIdx = j;
    }
    radioPlay(radioIdx);
  }

  function radioToggle() {
    if (radioOn) {
      radioOn = false;
      searching = false;
      cancelSkips("radio");
      radioEl.pause(); clearTimeout(radioEl._stall);
      streamEl.pause(); clearTimeout(streamEl._stall);
      console.log("radio: off");
    }
    else if (radioSource === "soma") {
      var list = channels.soma;
      if (currentStation) { playStation(currentStation); }
      else if (list.length) { playStation(list[Math.min(somaIdx, list.length - 1)]); }
      else {
        showToast("radio-onoff", "No stations yet \u2014 pick one from the library.",
                  function () { openSrcBoxAt("library"); });
      }
    } else { radioStart(); }
  }
  function streamAlive() {
    searching = false;
    somaFails = 0; somaHost = 0;
    clearTimeout(streamEl._stall);
  }
  streamEl.addEventListener("loadedmetadata", streamAlive);
  streamEl.addEventListener("canplay", streamAlive);
  streamEl.addEventListener("playing", function () {
    streamAlive();
    waitingForGesture = false;
  });
  streamEl.addEventListener("error", function () {
    if (!streamEl.error) { return; }
    if (streamEl.error.code === 3) { return; }
    if (radioSource === "soma" && radioOn) {
      stationFailed("stream error code " + streamEl.error.code);
    }
  });
  streamEl.addEventListener("ended", function () {
    if (radioOn && radioSource === "soma") { stationFailed("stream ended"); }
  });

  radioEl.addEventListener("playing", function () {
    radioFails = 0; clearTimeout(radioEl._stall);
    if (srcOpen) { srcRender(); }
  });
  radioEl.addEventListener("ended", function () {
    if (!radioOn) { return; }
    radioNext();
  });
  radioEl.addEventListener("error", function () {
    if (!radioEl.error) { return; }
    if (radioEl.error.code === 3) { return; }
    if (!radioOn) { return; }
    failSkip(radioEl, "cannot play", RADIO_TRACKS[radioIdx], radioNext);
  });

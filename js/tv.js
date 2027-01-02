  "use strict";

  function fitInto(el, boxW, boxH) {
    var w = parseFloat(el.style.width) || 640;
    var h = parseFloat(el.style.height) || 360;
    var k = Math.min(boxW / w, boxH / h);
    el.style.transform = "translate(" + ((boxW - w * k) / 2).toFixed(2) + "px," +
                         ((boxH - h * k) / 2).toFixed(2) + "px) scale(" + k.toFixed(4) + ")";
  }

  function twVirtual() { return { w: 640, h: 360 }; }

  function placeFsButton() {
    var btn = $("fsbtn");
    var onTwitch = tvShell.classList.contains("twitch");
    var onYt = tvShell.classList.contains("youtube");
    if (!onTwitch && !onYt) {
      btn.style.right = ""; btn.style.bottom = "";
      btn.style.width = ""; btn.style.height = "";
      return;
    }
    // Measured against the player, not the shell: the embed is scaled and
    // letterboxed inside the painted screen, so a percentage of the shell
    // lands outside the picture. This puts our button exactly where the
    // player draws its own, so theirs can never be clicked.
    var fit = onTwitch ? $("twitch-fit") : $("yt-fit");
    var fb = fit.getBoundingClientRect(), sb = tvShell.getBoundingClientRect();
    if (!fb.width || !sb.width || !tvShell.offsetWidth) { return; }
    // The stage is scaled, so a rectangle read from the screen is not in the
    // shell's own units. Everything below is divided back into them before it
    // is written as a style, or the value gets scaled a second time.
    var k = sb.width / tvShell.offsetWidth;
    var unit = fb.width / twVirtual().w / k;
    var cornerRight = (sb.right - fb.right) / k;
    var cornerBottom = (sb.bottom - fb.bottom) / k;

    // YouTube is asked for fs=0, so nothing of theirs is left to cover and
    // ours simply takes the player's corner. Twitch offers no such option,
    // so ours is centred on where their control bar draws fullscreen.
    if (onYt) {
      var ySize = Math.max(22, Math.min(64, Math.round(fb.height / k * 0.18)));
      var clearBar = Math.max(24, Math.round(fb.height / k * 0.055));
      btn.style.width = ySize + "px";
      btn.style.height = ySize + "px";
      btn.style.right = Math.round(cornerRight + ySize * 0.2) + "px";
      btn.style.bottom = Math.round(cornerBottom + clearBar) + "px";
      return;
    }

    var tSize = Math.max(28, Math.min(64, Math.round(38 * unit)));
    btn.style.width = tSize + "px";
    btn.style.height = tSize + "px";
    btn.style.right = Math.round(Math.max(cornerRight, cornerRight + 24 * unit - tSize / 2)) + "px";
    btn.style.bottom = Math.round(Math.max(cornerBottom, cornerBottom + 14 * unit - tSize / 2)) + "px";
  }

  function sizeTvNote() {
    var h = tvShell.getBoundingClientRect().height;
    if (!h) { return; }
    $("tv-note").style.fontSize = Math.max(11, Math.round(h * 0.11)) + "px";
  }

  function placeTvScreen() {
    var twFit = $("twitch-fit");

    if (document.fullscreenElement === tvShell) {
      tvShell.style.left = "";
      tvShell.style.top = "";
      tvShell.style.width = "";
      tvShell.style.height = "";
      tvShell.style.transform = "";
      var b = tvShell.getBoundingClientRect();
      sizeTvNote();
      // Inset by the same 5.5vmin the video uses, so the embeds sit inside
      // the cabinet rather than painting over it. vmin is the shorter side of
      // the shell, which in fullscreen is the display.
      var pad = Math.round(5.5 * Math.min(b.width, b.height) / 100);
      [twFit, $("yt-fit")].forEach(function (f) {
        f.style.width = Math.round(b.width - pad * 2) + "px";
        f.style.height = Math.round(b.height - pad * 2) + "px";
        f.style.margin = pad + "px";
        f.style.transform = "none";
      });
      placeFsButton();
      return;
    }

    if (TV_SIZE_FRAC[tvMode]) {
      var frac = TV_SIZE_FRAC[tvMode];
      var pw = Math.round(STAGE_W * frac);
      var ph = frac === 1 ? STAGE_H : Math.round(pw * 9 / 16);
      tvShell.style.left = Math.round((STAGE_W - pw) / 2) + "px";
      tvShell.style.top = Math.round((STAGE_H - ph) / 2) + "px";
      tvShell.style.width = pw + "px";
      tvShell.style.height = ph + "px";
      tvShell.style.transform = "";
      sizeTvNote();
      var ppad = Math.round(5.5 * Math.min(pw, ph) / 100);
      [twFit, $("yt-fit")].forEach(function (f) {
        f.style.width = (pw - ppad * 2) + "px";
        f.style.height = (ph - ppad * 2) + "px";
        f.style.margin = ppad + "px";
        f.style.transform = "none";
      });
      placeFsButton();
      return;
    }

    var r = regions.filter(function (q) { return q.id === "tv-screen"; })[0];
    if (!r) { return; }
    tvShell.style.left = r.x + "px";
    tvShell.style.top = r.y + "px";
    tvShell.style.width = r.w + "px";
    tvShell.style.height = r.h + "px";
    tvShell.style.transform = r.rot ? "rotate(" + r.rot + "deg)" : "";
    var v = twVirtual();
    twFit.style.margin = "";
    $("yt-fit").style.margin = "";
    twFit.style.width = v.w + "px";
    twFit.style.height = v.h + "px";
    $("yt-fit").style.width = "640px";
    $("yt-fit").style.height = "360px";
    fitInto(twFit, r.w, r.h);
    fitInto($("yt-fit"), r.w, r.h);
    sizeTvNote();
    placeFsButton();
  }

  var lastFsChange = 0;
  document.addEventListener("fullscreenchange", function () {
    lastFsChange = Date.now();
    document.body.classList.toggle("fs", document.fullscreenElement === tvShell);
    placeTvScreen();
  });

  function tvPlay(i) {
    leaveBroadcast();
    tvEverPlayed = true;
    tvSource = "clips";
    markEmbed(false);
    clearInterval(freezeTimer);
    stopStationSearch("TV switched on");
    tvIdx = (i + TV_CLIPS.length) % TV_CLIPS.length;
    tvOn = true;
    tvShell.classList.add("on");
    tvShell.classList.remove("twitch", "youtube", "note");
    if (ytPlayer && ytPlayer.pauseVideo) { try { ytPlayer.pauseVideo(); } catch (e) {} }
    placeTvScreen();
    tvEl.volume = volume["tv-volume"];
    playMedia(tvEl, "clips", TV_CLIPS, tvIdx, tvNext);
    console.log("tv:", TV_CLIPS[tvIdx]);
  }
  var tvBroadcastOn = null;

  function leaveBroadcast() {
    tvBroadcastOn = null;
    currentBroadcast = null;
    clearInterval(freezeTimer);
    freezeStrikes = 0;
    strikeChannel = null;
    tuningShown = false;
    $("tv-note").classList.remove("tuning");
  }
  var tvEverPlayed = false;
  var currentBroadcast = null, broadcastOrigin = "fav";
  var ytCurrent = null, twCurrent = null;
  function tvBroadcast(b, origin) {
    tvEverPlayed = true;
    markEmbed(false);
    currentBroadcast = b;
    if (origin) { broadcastOrigin = origin; }
    stopStationSearch("TV switched on");
    leaveEmbeds();
    tvOn = true;
    tvBroadcastOn = b.label;
    tvShell.classList.add("on");
    tvShell.classList.remove("twitch", "youtube", "note");
    placeTvScreen();
    clearTimeout(tvEl._stall);
    tvEl.volume = volume["tv-volume"];
    tvTuning(b.label);
    tvEl.src = b.url;
    var pr = tvEl.play();
    if (pr && pr.catch) {
      pr.catch(function (err) {
        if (err && err.name === "NotAllowedError") { return; }
        broadcastFailed(b, err && err.name);
      });
    }
    tvEl._stall = setTimeout(function () {
      if (tvEl.readyState > 0 || !tvOn || tvBroadcastOn !== b.label) { return; }
      broadcastFailed(b, "no video after 15s");
    }, 15000);
    watchForFreeze();
    console.log("tv broadcast:", b.label, b.url);
  }

  var freezeTimer = null, lastT = -1, lastTAt = 0;
  var STALL_SECONDS = 6;
  var MAX_RETRIES = 2;
  var STABLE_SECONDS = 30;
  var freezeStrikes = 0, strikeChannel = null, goodSince = 0;

  function watchForFreeze() {
    clearInterval(freezeTimer);
    lastT = -1; lastTAt = Date.now();
    if (strikeChannel !== tvBroadcastOn) { freezeStrikes = 0; strikeChannel = tvBroadcastOn; }
    goodSince = 0;
    freezeTimer = setInterval(function () {
      if (!tvBroadcastOn || !tvOn) { return; }
      if (tvEl.paused) { lastTAt = Date.now(); return; }
      var t = tvEl.currentTime;
      if (t !== lastT) {
        lastT = t;
        lastTAt = Date.now();
        if (!goodSince) { goodSince = Date.now(); }
        if (freezeStrikes && Date.now() - goodSince > STABLE_SECONDS * 1000) {
          freezeStrikes = 0;
          console.log("broadcast: " + tvBroadcastOn + " steady, strikes cleared");
        }
        return;
      }
      if (Date.now() - lastTAt < STALL_SECONDS * 1000) { return; }

      var from = tvBroadcastOn;
      var entry = currentBroadcast;
      lastTAt = Date.now();
      goodSince = 0;

      if (freezeStrikes < MAX_RETRIES && entry) {
        freezeStrikes++;
        strikeChannel = from;
        console.warn("broadcast: " + from + " stalled, reloading (" +
                     freezeStrikes + " of " + MAX_RETRIES + ")");
        tvTuning(from);
        clearTimeout(tvEl._stall);
        try { tvEl.removeAttribute("src"); tvEl.load(); } catch (e) {}
        tvEl.src = entry.url;
        var pr3 = tvEl.play();
        if (pr3 && pr3.catch) { pr3.catch(function () {}); }
        tvEl._stall = setTimeout(function () {
          if (tvBroadcastOn === from && tvEl.paused) {
            broadcastFailed(entry, "no video after a reload");
          }
        }, 15000);
        return;
      }

      var list = (channels.tv || []).length ? channels.tv : TV_BROADCASTS;
      var at = listIndexByUrl(list, entry && entry.url);
      var next = list[(at + 1 + list.length) % list.length];
      if (!next || (entry && next.url === entry.url)) { return; }
      freezeStrikes = 0;
      strikeChannel = null;
      console.warn("broadcast: " + from + " would not recover, moving to " + next.label);
      tvNote(from + " wouldn't hold. Switching to " + next.label + "\u2026");
      setTimeout(function () {
        if (!tvOn || tvBroadcastOn !== from) { return; }
        tvShell.classList.remove("note");
        tvBroadcast(next, broadcastOrigin);
      }, 2200);
    }, 1000);
  }

  function announceTv(label, fromWhat) {
    if (menuIsOpen()) { return; }
    showToast("tv-screen", "Now playing " + label + " from " + fromWhat);
  }

  function broadcastFailed(b, why) {
    if (tvBroadcastOn !== b.label) { return; }
    if (!tvEl.paused && tvEl.readyState >= 2) { return; }
    if (Date.now() - lastFsChange < 4000) {
      console.warn("broadcast: ignoring '" + why + "' around a fullscreen change");
      return;
    }
    if (freezeStrikes < MAX_RETRIES) {
      freezeStrikes++;
      strikeChannel = b.label;
      console.warn("broadcast: " + b.label + " - " + why + ", retrying (" +
                   freezeStrikes + " of " + MAX_RETRIES + ")");
      tvTuning(b.label);
      return setTimeout(function () {
        if (tvOn && tvBroadcastOn === b.label) { tvBroadcast(b, broadcastOrigin); }
      }, 1200);
    }
    console.warn("broadcast: " + b.label + " - " + why);
    tvBroadcastOn = null;
    currentBroadcast = null;
    freezeStrikes = 0;
    // Same reasoning as the radio: the note hides the picture but not the
    // sound, so a late arrival would play on behind a card saying it could
    // not play at all.
    cancelSkips("tv");
    clearInterval(freezeTimer);
    clearTimeout(tvEl._stall);
    try { tvEl.pause(); tvEl.removeAttribute("src"); tvEl.load(); } catch (e) {}
    tvNote(b.label + " wouldn't play here. This build has no HLS fallback yet.");
  }

  function tvNext() {
    var j = nextOn("tv", tvIdx);
    if (j < 0) { tvOn = false; hideShellIfIdle(); console.warn("tv: no clips to play"); return; }
    tvPlay(j);
  }

  var tvBag = [];
  function refillBag() {
    tvBag = onIdx("tv");
    for (var i = tvBag.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = tvBag[i]; tvBag[i] = tvBag[j]; tvBag[j] = t;
    }
    if (tvBag.length > 1 && tvBag[0] === tvIdx) { tvBag.push(tvBag.shift()); }
  }
  function tvRandom(fromClick) {
    tvFromMenu = false;
    if (!tvBag.length) { refillBag(); }
    if (!tvBag.length) {
      console.warn("tv: no clips to play");
      if (fromClick) { warnEmpty("tv", "tv-random"); }
      return;
    }
    tvPlay(tvBag.shift());
  }
  var TV_SIZE_FRAC = { medium: 0.55, large: 0.8, full: 1 };
  var TV_SIZE_ROWS = [["default", "Default"], ["medium", "Medium"],
                      ["large", "Large"], ["full", "Fullscreen"]];
  var tvMode = "default";
  var sizeMenuTimer = null;

  function applyTvSize(mode) {
    if (document.fullscreenElement === tvShell) {
      document.exitFullscreen();
    }
    tvMode = mode;
    tvShell.classList.toggle("popped", !!TV_SIZE_FRAC[mode]);
    placeTvScreen();
  }

  function renderSizeMenu() {
    var box = $("tvsizes");
    if (!box) { return; }
    box.innerHTML = "";
    TV_SIZE_ROWS.forEach(function (pair) {
      var row = document.createElement("div");
      row.className = "size" + (tvMode === pair[0] ? " now" : "");
      var tick = document.createElement("span");
      tick.className = "tick";
      tick.textContent = "\u2713";
      var label = document.createElement("span");
      label.textContent = pair[1];
      row.appendChild(tick);
      row.appendChild(label);
      row.addEventListener("pointerdown", function (ev) {
        ev.stopPropagation();
        ev.preventDefault();
        applyTvSize(pair[0]);
        renderSizeMenu();
        hideSizeMenu();
      });
      box.appendChild(row);
    });
  }

  function hideSizeMenu() {
    clearTimeout(sizeMenuTimer);
    var box = $("tvsizes");
    if (box) { box.classList.remove("on"); }
  }

  function showSizeMenu() {
    var box = $("tvsizes");
    var btn = $("fsbtn");
    if (!box || !btn) { return; }
    renderSizeMenu();
    box.classList.add("on");
    // Measured from where the button actually sits, not its inline styles -
    // without them the menu anchored to the shell edge and the cabinet's
    // bezel clipped it.
    var sb = tvShell.getBoundingClientRect();
    var bb = btn.getBoundingClientRect();
    var ui = parseFloat(getComputedStyle(document.documentElement)
                        .getPropertyValue("--ui")) || 1;
    var shellW = tvShell.offsetWidth || 325;
    box.style.fontSize =
      Math.round(Math.max(11, Math.min(18, shellW * 0.028)) * ui) + "px";
    var k = sb.width && tvShell.offsetWidth ? sb.width / tvShell.offsetWidth : 1;
    box.style.right = Math.round((sb.right - bb.right) / k) + "px";
    box.style.bottom = Math.round((sb.bottom - bb.bottom) / k + bb.height / k + 9) + "px";
    clearTimeout(sizeMenuTimer);
  }

  function hideSizeMenuSoon() {
    clearTimeout(sizeMenuTimer);
    sizeMenuTimer = setTimeout(hideSizeMenu, 420);
  }

  (function wireFullscreen() {
    var btn = $("fsbtn");
    btn.addEventListener("pointerdown", function (ev) {
      ev.stopPropagation();
      ev.preventDefault();
      showSizeMenu();
    });
    var closeBtn = $("tvclose");
    if (closeBtn) {
      closeBtn.addEventListener("pointerdown", function (ev) {
        ev.stopPropagation();
        ev.preventDefault();
        applyTvSize("default");
        hideSizeMenu();
        renderSizeMenu();
      });
    }
    btn.addEventListener("pointerenter", showSizeMenu);
    btn.addEventListener("pointerleave", hideSizeMenuSoon);
    var box = $("tvsizes");
    if (box) {
      box.addEventListener("pointerenter", function () { clearTimeout(sizeMenuTimer); });
      box.addEventListener("pointerleave", hideSizeMenuSoon);
    }
  }());

  var ytPlayer = null, ytLoading = false, ytQueue = [];

  var YT_RESUME_STORE = "cottage.ytresume.v1";
  var ytResume = {};
  var ytCurrentKey = null;
  try {
    var yr = JSON.parse(localStorage.getItem(YT_RESUME_STORE) || "null");
    if (yr && typeof yr === "object") { ytResume = yr; }
  } catch (e) {}

  function ytKey(what) { return what.list ? "l:" + what.list : "v:" + what.video; }

  function ytSavePosition() {
    if (!ytPlayer || !ytCurrentKey || !ytPlayer.getCurrentTime) { return; }
    try {
      var t = ytPlayer.getCurrentTime();
      var dur = ytPlayer.getDuration ? ytPlayer.getDuration() : 0;
      var vd = ytPlayer.getVideoData ? ytPlayer.getVideoData() : null;
      var id = vd && vd.video_id;
      if (!id || !(t > 5)) { return; }
      if (dur && t > dur - 15) { delete ytResume[ytCurrentKey]; }
      else { ytResume[ytCurrentKey] = { video: id, t: Math.max(0, Math.floor(t - 2)) }; }
      try { localStorage.setItem(YT_RESUME_STORE, JSON.stringify(ytResume)); } catch (e) {}
    } catch (e) {}
  }

  setInterval(function () {
    if (tvSource === "youtube" && tvOn) { ytSavePosition(); }
  }, 5000);

  function loadYtApi(cb) {
    if (window.YT && window.YT.Player) { return cb(); }
    ytQueue.push(cb);
    if (ytLoading) { return; }
    ytLoading = true;
    window.onYouTubeIframeAPIReady = function () {
      ytLoading = false;
      ytQueue.splice(0).forEach(function (f) { f(); });
    };
    var sc = document.createElement("script");
    sc.src = "https://www.youtube.com/iframe_api";
    sc.onerror = function () {
      ytLoading = false; ytQueue.length = 0;
      tvNote("Can't reach YouTube. Check the connection.");
    };
    document.head.appendChild(sc);
  }

  function ytShow() {
    tvFromMenu = false;
    tvOn = true;
    tvSource = "youtube";
    tvEl.pause();
    clearTimeout(tvEl._stall);
    if (twitchPlayer) { try { twitchPlayer.pause(); } catch (e) {} }
    tvShell.classList.remove("twitch", "note", "menu");
    tvShell.classList.add("on", "youtube");
    markEmbed(true);
    placeTvScreen();
  }

  function tvYouTube(what) {
    tvEverPlayed = true;
    leaveBroadcast();
    ytCurrent = what;
    ytSavePosition();
    ytShow();
    loadYtApi(function () {
      var vol = Math.round(volume["tv-volume"] * 100);
      var key = ytKey(what);
      var held = ytResume[key];

      if (ytPlayer) { try { ytPlayer.destroy(); } catch (e) {} ytPlayer = null; }
      $("yt-fit").innerHTML = '<div id="yt-box"></div>';
      ytCurrentKey = key;

      {
        var vars = { autoplay: 1, mute: 1, rel: 0, playsinline: 1, fs: 0,
                     origin: location.origin };
        var opts = { width: "100%", height: "100%", playerVars: vars };
        if (what.list) {
          vars.listType = "playlist";
          vars.list = what.list;
        } else {
          opts.videoId = what.video;
        }
        opts.events = {
          onReady: function (e) {
            e.target.setVolume(vol);
            try { e.target.unMute(); } catch (err) {}
            // The playlist always opens on the newest upload. A saved position
            // is honoured only when it belongs to that same video: if the
            // channel has posted since, the newer one starts from the top
            // rather than jumping to a timestamp from a different video.
            if (held && held.video) {
              try {
                var vd2 = e.target.getVideoData ? e.target.getVideoData() : null;
                if (vd2 && vd2.video_id === held.video) {
                  e.target.seekTo(held.t, true);
                  console.log("youtube: resuming at " + held.t + "s");
                } else {
                  delete ytResume[key];
                }
              } catch (err) {}
            }
            e.target.playVideo();
            ytWatch(what);
          },
          onStateChange: function (e) {
            if (e.data === YT.PlayerState.PLAYING) { clearTimeout(ytTimer); }
            // A playlist would roll on to that channel's previous upload.
            // Only the newest one is ever shown, so the end of it means the
            // end of this channel.
            if (e.data === YT.PlayerState.ENDED && tvOn && tvSource === "youtube") {
              console.log("youtube: video ended, moving to the next channel");
              tvNextSmart();
            }
          },
          onError: ytError(what)
        };
        ytCurrentKey = key;
        volAdoptAfter = Date.now() + 5000;
        ytPlayer = new YT.Player("yt-box", opts);
      }
      console.log("youtube:", what.list ? "uploads " + what.list : "video " + what.video);
    });
  }

  var ytTimer = null;

  var YT_ERRORS = {
    2: "the video id was rejected",
    5: "the HTML5 player could not play it",
    100: "the video does not exist or is private",
    101: "the owner does not allow it to be embedded",
    150: "the owner does not allow it to be embedded"
  };

  function ytError(what) {
    return function (e) {
      var code = e && e.data;
      console.warn("youtube error " + code + ": " + (YT_ERRORS[code] || "unknown"));
      clearTimeout(ytTimer);
      tvNote("YouTube: " + (YT_ERRORS[code] || "error " + code) +
             ". Use Menu \u203a TV \u203a YouTube to paste a link.");
    };
  }

  function ytWatch(what) {
    clearTimeout(ytTimer);
    ytTimer = setTimeout(function () {
      var st = ytPlayer && ytPlayer.getPlayerState ? ytPlayer.getPlayerState() : -1;
      var at = 0;
      try { at = ytPlayer && ytPlayer.getCurrentTime ? ytPlayer.getCurrentTime() : 0; } catch (err) {}
      if (st === 1 || st === 3 || at > 0) { return; }
      if (Date.now() - lastFsChange < 5000) { ytWatch(what); return; }
      console.warn("youtube: nothing started (state " + st + ")",
                   what.list ? "list " + what.list : "video " + what.video);
      if (what.list) {
        tvNote("That channel's uploads playlist won't embed. " +
               "Use Menu \u203a TV \u203a YouTube to paste a video link.");
      } else {
        tvNote("That video didn't start. Try another link.");
      }
    }, 8000);
  }

  function tvTwitchVod(videoId) {
    leaveBroadcast();
    var host = location.hostname;
    if (!host) {
      tvNote("Twitch needs this page served over http(s).");
      return;
    }
    tvFromMenu = false;
    tvOn = true;
    tvSource = "twitch";
    tvEl.pause();
    clearTimeout(tvEl._stall);
    tvShell.classList.remove("note", "youtube", "menu");
    tvShell.classList.add("on", "twitch");
    markEmbed(true);
    placeTvScreen();
    loadTwitchPlayerApi(function () {
      if (twitchPlayer) { try { twitchPlayer.destroy && twitchPlayer.destroy(); } catch (e) {} }
      twitchPlayer = null;
      $("twitch-fit").innerHTML = '<div id="twitch-box"></div>';
      volAdoptAfter = Date.now() + 5000;

      twitchPlayer = new Twitch.Player("twitch-box", {
        video: videoId, parent: [host],
        width: "100%", height: "100%", autoplay: true, muted: true
      });
      twitchPlayer.addEventListener(Twitch.Player.READY, function () {
        try {
          twitchPlayer.setVolume(volume["tv-volume"]);
          twitchPlayer.setMuted(false);
        } catch (e) {}
      });
      console.log("twitch: replay " + videoId);
    });
  }

  function ytIdFrom(text) {
    text = (text || "").trim();
    if (!text) { return null; }
    var m = text.match(/[?&]v=([\w-]{11})/) ||
            text.match(/youtu\.be\/([\w-]{11})/) ||
            text.match(/\/(?:embed|shorts|live)\/([\w-]{11})/) ||
            text.match(/^([\w-]{11})$/);
    return m ? m[1] : null;
  }

  var twitchPlayer = null, tvSource = "clips";

  var tuningShown = false;

  function tvNote(msg) {
    if (!tvOn) { return; }
    tuningShown = false;
    $("tv-note").classList.remove("tuning");
    $("tv-note").textContent = msg;
    tvShell.classList.add("on", "note");
    placeTvScreen();
  }

  function tvTuning(label) {
    var n = $("tv-note");
    n.textContent = "";
    n.appendChild(el("span", null, "\u25ba TUNING \u2014 " + label));
    n.classList.add("tuning");
    tuningShown = true;
    tvShell.classList.add("on", "note");
    placeTvScreen();
  }
  function tvTuned() {
    if (!tuningShown) { return; }
    tuningShown = false;
    $("tv-note").classList.remove("tuning");
    tvShell.classList.remove("note");
    placeTvScreen();
  }

  var TW_SCRIPTS = { player: "https://player.twitch.tv/js/embed/v1.js" };
  var twLoaded = {};

  function twHas() { return !!(window.Twitch && window.Twitch.Player); }

  function loadTwitchPlayerApi(cb) {
    if (twHas()) { return cb(); }
    if (twLoaded.player === "loading") { return; }
    twLoaded.player = "loading";
    var sc = document.createElement("script");
    sc.src = TW_SCRIPTS.player;
    sc.onload = function () { twLoaded.player = "ok"; cb(); };
    sc.onerror = function () {
      twLoaded.player = "failed";
      tvNote("Can't reach Twitch. Check the connection.");
    };
    document.head.appendChild(sc);
  }


  function tvTwitch(channel) {
    tvEverPlayed = true;
    leaveBroadcast();
    twCurrent = channel;
    tvFromMenu = false;
    if (tvSource === "youtube") { ytSavePosition(); }
    var host = location.hostname;
    if (!host) {
      tvNote("Twitch needs this page served over http(s). Open the Pages URL, not the local file.");
      console.warn("twitch: no hostname - parent= cannot be set on a file:// page");
      return;
    }
    tvOn = true;
    tvSource = "twitch";
    tvEl.pause();
    clearTimeout(tvEl._stall);
    tvShell.classList.remove("note", "youtube", "menu");
    tvShell.classList.add("on", "twitch");
    markEmbed(true);
    if (ytPlayer && ytPlayer.pauseVideo) { try { ytPlayer.pauseVideo(); } catch (e) {} }
    placeTvScreen();

    loadTwitchPlayerApi(function () {
      if (!twitchPlayer) {
        volAdoptAfter = Date.now() + 5000;
        twitchPlayer = new Twitch.Player("twitch-box", {
          channel: channel,
          parent: [host],
          width: "100%",
          height: "100%",
          autoplay: true,
          muted: true
        });
        twitchPlayer.addEventListener(Twitch.Player.READY, function () {
          twitchPlayer.setVolume(volume["tv-volume"]);
          try { twitchPlayer.setMuted(false); } catch (e) {}
        });
      } else {
        volAdoptAfter = Date.now() + 5000;
        try {
          twitchPlayer.setChannel(channel);
          twitchPlayer.setVolume(volume["tv-volume"]);
        } catch (e) {}
      }
      console.log("twitch:", channel, "parent=" + host);
    });
  }

  function listIndexByUrl(list, url) {
    for (var i = 0; i < list.length; i++) { if (list[i].url === url) { return i; } }
    return -1;
  }

  function idxBy(list, test) {
    for (var i = 0; i < list.length; i++) { if (test(list[i])) { return i; } }
    return -1;
  }

  function tvRandomChannel() {
    function pick() {
      // The library, not the raw directory. Querying the directory direct
      // skipped every rule the library is built from -- English only, no
      // religious stations, a recognisable genre -- so it surfaced regional
      // radio feeds that happen to carry a video codec.
      var pool = TV_BROADCASTS.map(function (b) {
        return { name: b.label, url: b.url, uuid: b.uuid || null };
      }).concat(library.tv || []);
      if (!pool.length) {
        return showToast("tv-random", "Couldn't reach the channel directory");
      }
      var onAir = currentBroadcast && currentBroadcast.url;
      var choices = pool.filter(function (q) { return q.url !== onAir; });
      if (!choices.length) { choices = pool; }
      var st = choices[Math.floor(Math.random() * choices.length)];
      tvBroadcast({ label: st.name, url: st.url, uuid: st.uuid }, "random");
      if (st.uuid) { rbReportPlay(st.uuid); }
      announceTv(st.name, "the channel library");
      if (menuIsOpen()) { menuRender(); }
    }
    if (library.tv) { return pick(); }
    showToast("tv-random", "Finding a channel\u2026");
    libLoad("tv", pick);
  }


  function tvNextSmart() {
    if (tvBroadcastOn) {
      if (broadcastOrigin === "random") { return tvRandomChannel(); }
      var favs = channels.tv || [];
      if (!favs.length) { return tvRandomChannel(); }
      var at = listIndexByUrl(favs, currentBroadcast && currentBroadcast.url);
      var nx = favs[(at + 1 + favs.length) % favs.length];
      tvBroadcast(nx, "fav");
      announceTv(nx.label, "favourite channels");
      return;
    }
    if (tvSource === "youtube") {
      var yl = channels.youtube || [];
      if (!yl.length) {
        return showToast("tv-next", "No YouTube channels saved yet.");
      }
      var ykey = ytCurrent ? ytKey(ytCurrent) : null;
      var ya = idxBy(yl, function (q) { return ykey && ytKey(q) === ykey; });
      var yn = yl[(ya + 1 + yl.length) % yl.length];
      tvYouTube(yn);
      announceTv(yn.label, "YouTube");
      return;
    }
    if (tvSource === "twitch") {
      var wl = channels.twitch || [];
      if (!wl.length) {
        return showToast("tv-next", "No Twitch channels saved yet.");
      }
      var wa = idxBy(wl, function (q) { return q.channel === twCurrent; });
      var wn = wl[(wa + 1 + wl.length) % wl.length];
      tvTwitch(wn.channel);
      announceTv(wn.label, "Twitch");
      return;
    }
    tvClipsNext(true);
    if (tvOn) { announceTv(prettify(TV_CLIPS[tvIdx]), "Mohan clips"); }
  }

  var ytBag = [];
  function refillYtBag() {
    var n = (channels.youtube || []).length;
    ytBag = [];
    for (var i = 0; i < n; i++) { ytBag.push(i); }
    for (var j = ytBag.length - 1; j > 0; j--) {
      var k = Math.floor(Math.random() * (j + 1));
      var t = ytBag[j]; ytBag[j] = ytBag[k]; ytBag[k] = t;
    }
    var curKey = ytCurrent ? ytKey(ytCurrent) : null;
    var at = curKey ? idxBy(channels.youtube || [],
                            function (q) { return ytKey(q) === curKey; }) : -1;
    if (ytBag.length > 1 && ytBag[0] === at) { ytBag.push(ytBag.shift()); }
  }

  function tvRandomSmart() {
    if (tvBroadcastOn) {
      if (broadcastOrigin === "random") { return tvRandomChannel(); }
      var favs = (channels.tv || []).filter(function (q) {
        return !currentBroadcast || q.url !== currentBroadcast.url;
      });
      if (!favs.length) { return tvRandomChannel(); }
      var pick = favs[Math.floor(Math.random() * favs.length)];
      tvBroadcast(pick, "fav");
      announceTv(pick.label, "favourite channels");
      return;
    }
    if (tvSource === "youtube") {
      var ylist = channels.youtube || [];
      if (!ylist.length) {
        return showToast("tv-random", "No YouTube channels saved yet.");
      }
      if (ylist.length === 1) {
        tvYouTube(ylist[0]);
        announceTv(ylist[0].label, "your YouTube channels");
        return;
      }
      if (!ytBag.length) { refillYtBag(); }
      var ypick = ylist[ytBag.shift()];
      if (!ypick) { refillYtBag(); ypick = ylist[ytBag.shift()]; }
      if (!ypick) { return showToast("tv-random", "No YouTube channels saved yet."); }
      tvYouTube(ypick);
      announceTv(ypick.label, "your YouTube channels");
      return;
    }
    if (tvSource === "twitch") {
      return showToast("tv-random", "Random doesn't work for Twitch");
    }
    tvRandom(true);
    if (tvOn) { announceTv(prettify(TV_CLIPS[tvIdx]), "Mohan clips"); }
  }

  function tvClipsNext(fromClick) {
    tvFromMenu = false;
    if (tvSource === "youtube") { ytSavePosition(); }
    var j = nextOn("tv", tvIdx);
    if (j < 0) {
      console.warn("tv: no clips to play");
      if (fromClick) { warnEmpty("tv", "tv-next"); }
      return;
    }
    tvClips(j);
  }

  function tvClips(i) {
    leaveEmbeds();
    tvShell.classList.remove("note");
    tvPlay(i);
  }

  function markEmbed(on) {
    document.body.classList.toggle("embed-showing", !!on);
    // Every source change passes through here, but before the new source is
    // settled, so the open menu is repainted a tick later.
    if (!menuIsOpen()) { return; }
    clearTimeout(markEmbed._paint);
    markEmbed._paint = setTimeout(function () {
      if (menuIsOpen()) { menuRender(); }
    }, 80);
  }

  function leaveEmbeds() {
    markEmbed(false);
    if (tvSource === "youtube") {
      ytSavePosition();
      if (ytPlayer && ytPlayer.pauseVideo) { try { ytPlayer.pauseVideo(); } catch (e) {} }
    }
    if (tvSource === "twitch" && twitchPlayer) {
      try { twitchPlayer.pause(); } catch (e) {}
    }
    tvSource = "clips";
    tvShell.classList.remove("twitch", "youtube");
  }

  function tvToggle() {
    if (tvOn) {
      if (tvSource === "youtube") { ytSavePosition(); }
      tvOn = false;
      tvFromMenu = false;
      tvEl.pause();
      clearTimeout(tvEl._stall);
      if (twitchPlayer) { try { twitchPlayer.pause(); } catch (e) {} }
      if (ytPlayer && ytPlayer.pauseVideo) { try { ytPlayer.pauseVideo(); } catch (e) {} }
      cancelSkips("tv");
      tvShell.classList.remove("on", "note");
      console.log("tv: off");
    } else if (tvSource === "youtube" && ytPlayer) {
      tvOn = true;
      tvShell.classList.add("on");
      try { ytPlayer.playVideo(); } catch (e) {}
      console.log("tv: on (youtube)");
    } else if (tvSource === "twitch" && twitchPlayer) {
      tvOn = true;
      tvShell.classList.add("on");
      twitchPlayer.play();
      console.log("tv: on (twitch)");
    } else if (tvBroadcastOn && currentBroadcast) {
      tvBroadcast(currentBroadcast, broadcastOrigin);
    } else if (tvEverPlayed) {
      tvPlay(tvIdx);
    } else {
      console.log("tv: first switch-on, starting at random");
      tvRandom(true);
    }
  }
  // The set has three sources sharing one screen, and only the chosen one
  // may be heard. Asking "is the TV on" alone let a clip resume underneath a
  // Twitch stream, since both were true at once.
  tvEl.addEventListener("play", function () {
    if (tvOn && tvSource === "clips") { return; }
    this.pause();
    console.warn("tv: clips tried to start while the set was " +
                 (tvOn ? "on " + tvSource : "off"));
  });

  // The embeds are cross-origin, so their playback cannot be intercepted the
  // way the video and audio elements can. Their iframes stay loaded while the
  // set is off, so anything that resumes them is put back here instead.
  setInterval(function () {
    var wantYt = tvOn && tvSource === "youtube";
    var wantTwitch = tvOn && tvSource === "twitch";
    if (!wantYt && ytPlayer && ytPlayer.getPlayerState && ytPlayer.pauseVideo) {
      try {
        if (ytPlayer.getPlayerState() === 1) {
          ytPlayer.pauseVideo();
          console.warn("tv: youtube was sounding while the set was " +
                       (tvOn ? "on " + tvSource : "off"));
        }
      } catch (e) {}
    }
    if (!wantTwitch && twitchPlayer && twitchPlayer.isPaused && twitchPlayer.pause) {
      try {
        if (!twitchPlayer.isPaused()) {
          twitchPlayer.pause();
          console.warn("tv: twitch was sounding while the set was " +
                       (tvOn ? "on " + tvSource : "off"));
        }
      } catch (e) {}
    }
  }, 2000);

  tvEl.addEventListener("playing", function () {
    tvTuned();
    tvFails = 0; clearTimeout(tvEl._stall);
  });
  tvEl.addEventListener("ended", function () {
    if (!tvOn) { return; }
    if (tvBroadcastOn) {
      var b = currentBroadcast;
      console.warn("broadcast: feed ended, reconnecting - " + tvBroadcastOn);
      return setTimeout(function () {
        if (tvOn && b && tvBroadcastOn === b.label) { tvBroadcast(b, broadcastOrigin); }
      }, 1500);
    }
    if (tvFromMenu) {
      tvFromMenu = false;
      menuReopen();
      return;
    }
    tvNext();
  });
  setInterval(function () {
    if (!tvOn || tvBroadcastOn) { return; }
    if (!tvEl.paused || !tvEl.duration || !isFinite(tvEl.duration)) { return; }
    if (tvEl.currentTime <= 0) { return; }
    if (tvEl.duration - tvEl.currentTime > 0.75) { return; }
    console.warn("tv: clip finished without an 'ended' event - rolling on");
    tvNext();
  }, 1000);

  tvEl.addEventListener("error", function () {
    if (!tvEl.error) { return; }
    if (tvEl.error.code === 3) { return; }
    if (tvBroadcastOn && currentBroadcast) {
      return broadcastFailed(currentBroadcast, "error code " + tvEl.error.code);
    }
    if (tvOn) { failSkip(tvEl, "cannot play", TV_CLIPS[tvIdx], tvNext); }
  });

  console.log("coy pond cabin build " + BUILD);

  setTimeout(function () {
    libLoad("radio");
    libLoad("tv");
  }, 4000);
  $("buildline").textContent = "build " + BUILD;

  var RELOAD_STORE = "cottage.reloadedfor.v1";
  function checkForUpdate() {
    if (location.protocol === "file:") { return; }
    var ac = ("AbortController" in window) ? new AbortController() : null;
    if (ac) { setTimeout(function () { try { ac.abort(); } catch (e) {} }, 20000); }
    fetch(location.pathname + "?v=" + Date.now(),
          ac ? { cache: "no-store", signal: ac.signal } : { cache: "no-store" })
      .then(function (r) { return r.ok ? r.text() : null; })
      .then(function (txt) {
        if (!txt) { return; }
        var m = txt.match(/var BUILD = "([^"]+)"/);
        if (!m || m[1] === BUILD) { return; }
        console.log("newer build on the server: " + m[1] + " (running " + BUILD + ")");
        var tried = null;
        try { tried = localStorage.getItem(RELOAD_STORE); } catch (e) {}
        if (tried === m[1]) {
          console.log("already reloaded for " + m[1] + "; the cache is still stale");
          return;
        }
        if (tvOn || radioOn) {
          console.log("reload deferred until the TV and radio are idle");
          return;
        }
        try { localStorage.setItem(RELOAD_STORE, m[1]); } catch (e) {}
        location.reload();
      })
      .catch(function () {});
  }

  setTimeout(checkForUpdate, 20000);
  setInterval(checkForUpdate, 60 * 60 * 1000);

  var DIM_STORE = "cottage.brightness.v1";
  var MAX_DIM = 0.88;
  var DEFAULT_BRIGHTNESS = 75;
  var dimEl = $("dim");
  var brightness = DEFAULT_BRIGHTNESS;

  try {
    var sb = parseInt(localStorage.getItem(DIM_STORE), 10);
    if (!isNaN(sb)) { brightness = Math.min(100, Math.max(0, sb)); }
  } catch (e) {}

  function applyBrightness() {
    dimEl.style.opacity = ((100 - brightness) / 100 * MAX_DIM).toFixed(3);
  }
  function setBrightness(v) {
    brightness = Math.min(100, Math.max(0, Math.round(v)));
    applyBrightness();
    try { localStorage.setItem(DIM_STORE, String(brightness)); } catch (e) {}
  }
  applyBrightness();

  (function probeVignette() {
    var probe = new Image();
    probe.onload = function () {
      dimEl.classList.add("art");
      console.log("dimmer: using assets/vignette.png");
    };
    probe.src = "assets/vignette.png";
  }());

  var twStatus = {};
  var TW_STATUS_EVERY = 3 * 60 * 1000;

  function loadTwitchStatus() {
    if (location.protocol === "file:") { return; }
    var sac = ("AbortController" in window) ? new AbortController() : null;
    if (sac) { setTimeout(function () { try { sac.abort(); } catch (e) {} }, 20000); }
    fetch("assets/twitch-status.json?t=" + Date.now(),
          sac ? { cache: "no-store", signal: sac.signal } : { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || typeof j !== "object") { return; }
        twStatus = j;
        if (menuIsOpen() && /twitch/.test(mStack[mStack.length - 1] || "")) { menuRender(); }
      })
      .catch(function () {});
  }
  loadTwitchStatus();
  setInterval(loadTwitchStatus, TW_STATUS_EVERY);

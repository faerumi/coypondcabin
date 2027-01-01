  "use strict";

  (function checkAllScriptsLoaded() {
    var need = {
      "config.js": "MODE", "util.js": "sigOf", "scene.js": "render",
      "sound.js": "volAdoptAfter", "hud.js": "toastEl", "directory.js": "RB_FALLBACK",
      "radio-panel.js": "srcStack", "radio.js": "radioEl", "tv.js": "fitInto",
      "channels.js": "YT_SHUT_STORE", "tv-menu.js": "mStack", "edit.js": "drag"
    };
    var missing = [];
    for (var file in need) {
      if (!Object.prototype.hasOwnProperty.call(need, file)) { continue; }
      if (typeof window[need[file]] === "undefined") { missing.push(file); }
    }
    if (!missing.length) { return false; }
    // One file failing to arrive leaves the rest running against absent
    // globals: a scene that looks finished and answers nothing. Saying so
    // beats a wallpaper that is quietly half alive.
    console.error("these did not load:", missing.join(", "));
    var f = $("fallback");
    if (f) {
      f.style.display = "grid";
      f.innerHTML = "Couldn't load everything<br>" +
        "<span style=\"font-size:20px\">refresh, or check " +
        missing.join(", ") + "</span>";
    }
    return true;
  })();

  (function checkAssetVersions() {
    var tags = document.querySelectorAll('script[src*="js/"], link[href*="css/"]');
    var stale = [];
    for (var i = 0; i < tags.length; i++) {
      var u = tags[i].src || tags[i].href || "";
      var m = u.match(/[?&]v=([^&]+)/);
      if (!m) { stale.push(u.split("/").pop() + " (unversioned)"); }
      else if (decodeURIComponent(m[1]) !== BUILD) { stale.push(u.split("/").pop()); }
    }
    if (stale.length) {
      console.warn("build mismatch, a stale copy may be cached:", stale.join(", "));
    }
  })();


  setInterval(function () {
    if (!tvOn || Date.now() < volAdoptAfter) { return; }
    var v = null;
    try {
      if (tvSource === "twitch" && twitchPlayer && twitchPlayer.getVolume) {
        v = (twitchPlayer.getMuted && twitchPlayer.getMuted()) ? 0 : twitchPlayer.getVolume();
      } else if (tvSource === "youtube" && ytPlayer && ytPlayer.getVolume) {
        v = (ytPlayer.isMuted && ytPlayer.isMuted()) ? 0 : ytPlayer.getVolume() / 100;
      }
    } catch (e) { return; }
    if (typeof v === "number" && isFinite(v) && v > 0) { adoptTvVolume(v); }
  }, 700);

  function layout() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var sx = vw / STAGE_W, sy = vh / STAGE_H;
    scale = (FIT === "cover") ? Math.max(sx, sy) : Math.min(sx, sy);
    offX = (vw - STAGE_W * scale) / 2;
    offY = (vh - STAGE_H * scale) / 2;
    stage.style.transform =
      "translate(" + offX + "px," + offY + "px) scale(" + scale + ")";
    document.documentElement.style.setProperty("--inv", (1 / scale).toFixed(4));
    updateFillPrompt();
  }

  function updateFillPrompt() {
    var btn = $("fillbtn");
    if (!btn) { return; }
    var want = STAGE_W / STAGE_H;
    var have = window.innerWidth / window.innerHeight;
    var off = Math.abs(have - want) / want;
    var show = MODE === "live" && !document.fullscreenElement &&
               document.fullscreenEnabled && off > 0.03;
    btn.classList.toggle("on", show);
  }

  (function wireFillPrompt() {
    var btn = $("fillbtn");
    if (!btn) { return; }
    btn.addEventListener("click", function () {
      var el = document.documentElement;
      var ask = el.requestFullscreen || el.webkitRequestFullscreen;
      if (ask) { try { ask.call(el); } catch (e) {} }
    });
    document.addEventListener("fullscreenchange", updateFillPrompt);
  })();

  function setMode() {
    document.body.classList.toggle("edit", MODE === "edit");
    document.body.classList.toggle("live", MODE === "live");
    hideTip();
    closeVolume();
    if (MODE !== "edit") { sel = null; }
    render();
  }

  panel.querySelector("h1").addEventListener("click", function () {
    panel.classList.toggle("min");
  });

  var OPENING_STATION = "Nightwave Plaza";
  if (firstRun) {
    (function startOpeningStation() {
      var pick = null;
      for (var i = 0; i < SOMA_PRESETS.length; i++) {
        if (SOMA_PRESETS[i].label === OPENING_STATION) { pick = SOMA_PRESETS[i]; break; }
      }
      if (!pick) { pick = SOMA_PRESETS[0]; }
      if (!pick) { return; }
      console.log("first run: opening with " + pick.label);
      playStation({ label: pick.label, url: pick.url, alts: [pick.url] }, true);
    })();
  }

  window.addEventListener("error", function (ev) {
    console.error("uncaught:", ev && ev.message, ev && ev.filename, ev && ev.lineno);
  });
  window.addEventListener("unhandledrejection", function (ev) {
    console.error("unhandled promise rejection:", ev && ev.reason);
  });

  rbDiscover();

  dragScroll($("mbody"));
  dragScroll($("src-body"));

  window.addEventListener("resize", layout);
  layout();
  setMode();

  function hideFallback() {
    var f = $("fallback"); if (f) { f.style.display = "none"; }
  }
  video.addEventListener("loadeddata", hideFallback);
  if (video.readyState >= 2) { hideFallback(); }
  var p = video.play();
  if (p && p.catch) { p.catch(function () {}); }

  (function debugOverlay() {
    if (location.search.indexOf("debug") < 0) { return; }
    var box = document.createElement("div");
    box.id = "debuglog";
    document.body.appendChild(box);
    var lines = [];
    function add(kind, args) {
      var text = Array.prototype.map.call(args, function (a) {
        if (a && a.message) { return a.message; }
        return typeof a === "object" ? JSON.stringify(a) : String(a);
      }).join(" ");
      lines.push(kind + "  " + text);
      if (lines.length > 18) { lines.shift(); }
      box.textContent = lines.join("\n");
    }
    ["log", "warn", "error"].forEach(function (k) {
      var was = console[k];
      console[k] = function () { add(k, arguments); was.apply(console, arguments); };
    });
    window.addEventListener("error", function (ev) { add("crash", [ev.message]); });
    window.addEventListener("unhandledrejection", function (ev) { add("reject", [ev.reason]); });
    var wheels = 0;
    window.addEventListener("wheel", function (ev) {
      wheels++;
      add("log", ["wheel #" + wheels + " dy=" + Math.round(ev.deltaY) +
                  " over " + (ev.target && ev.target.id ? ev.target.id : ev.target && ev.target.className)]);
    }, { passive: true, capture: true });
    add("log", ["debug overlay on - build " + BUILD]);
    add("log", ["scroll the wheel over a menu: no 'wheel' line means Lively isn't forwarding it"]);
  })();

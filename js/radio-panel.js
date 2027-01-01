  "use strict";

  var srcStack = ["root"];

  var randomBusy = false, randomNote = "", stationFail = "";
  var POPULAR_STATIONS = "Popular Stations";

  function srcRow(label, opts) {
    opts = opts || {};
    var d = el("div", "opt" + (opts.now ? " now" : "") +
               (opts.mark === "\u203a" ? " nav" : "") +
               (opts.kind ? " " + opts.kind : ""));
    d.appendChild(el("span", "lbl", label));
    if (opts.mark) {
      d.appendChild(el("span",
        "mark" + (opts.mark === "\u203a" ? " chevron" : ""), opts.mark));
    }
    if (opts.onClick) { d.addEventListener("click", opts.onClick); }
    return d;
  }

  var SUBS_STORE = "cottage.srcsubs.v1";
  var subShut = {};
  try { subShut = JSON.parse(localStorage.getItem(SUBS_STORE) || "{}") || {}; } catch (e) {}

  function srcSection(key, text, into) {
    var h = el("div", "sub" + (subShut[key] ? " shut" : ""));
    h.appendChild(el("span", "caret", subShut[key] ? "\u203a" : "\u2304"));
    h.appendChild(el("span", "lbl", text));
    h.addEventListener("click", function (ev) {
      ev.stopPropagation();
      subShut[key] = !subShut[key];
      try { localStorage.setItem(SUBS_STORE, JSON.stringify(subShut)); } catch (e) {}
      srcRender();
    });
    into.appendChild(h);
    return !subShut[key];
  }

  function srcRender() {
    try { srcRenderInner(); }
    catch (err) {
      console.error("radio panel:", err && (err.stack || err.message || err));
      try { $("src-body").innerHTML = ""; } catch (e2) {}
    }
  }

  function srcRenderInner() {
    var view = srcStack[srcStack.length - 1];
    var body = $("src-body");
    body.innerHTML = "";
    $("src-back").disabled = srcStack.length < 2;
    var titles = { root: "Music", mohan: "Mohan Station",
                   stations: "Radio Station",
                   library: "Station Library", libcat: srcCat || "Stations" };
    $("src-title").textContent = titles[view] || "Music";

    var onTracks = radioSource !== "soma";

    if (view === "root") {
      body.appendChild(srcRow("Mohan Station", {
        now: onTracks, mark: onTracks ? "\u2713" : "\u203a",
        onClick: function () { srcGo("mohan"); }
      }));
      body.appendChild(srcRow("Radio Station", {
        now: !onTracks, mark: !onTracks ? "\u2713" : "\u203a",
        onClick: function () { srcGo("stations"); }
      }));
      var note = "";
      if (!onTracks && radioOn && currentStation) { note = "Playing " + currentStation.label; }
      else if (onTracks && radioOn) { note = "Playing " + prettify(RADIO_TRACKS[radioIdx]); }
      if (note) { body.appendChild(el("div", "note", note)); }
      return;
    }

    if (view === "stations") {
      body.appendChild(el("div", "note", "Live internet radio broadcasts"));

      var cur = (!onTracks && radioOn) ? currentStation : null;
      if (srcSection("current", "Current Station", body)) {
        if (!cur) {
          body.appendChild(el("div", "note", stationFail || "Nothing playing."));
        } else {
          stationFail = "";
          var inList = channels.soma.some(function (q2) { return q2.url === cur.url; });
          var cd = srcRow(cur.label, { now: true });
          var cstar = el("span", "star" + (inList ? " on" : ""), inList ? "\u2605" : "\u2606");
          cstar.title = inList ? "In your favourites" : "Add to favourites";
          cstar.addEventListener("click", function (ev) {
            ev.stopPropagation();
            if (inList) { return; }
            channels.soma.push({ label: cur.label, url: cur.url,
                                 alts: cur.alts || [cur.url], uuid: cur.uuid });
            saveChannels();
            srcRender();
          });
          cd.insertBefore(cstar, cd.firstChild);
          body.appendChild(cd);
        }
      }
      body.appendChild(el("div", "split"));

      if (channels.soma.length) {
        body.appendChild(srcRow("Random Favorite", {
          kind: "action",
          onClick: function () { stationRandom(); srcRender(); }
        }));
      }
      body.appendChild(srcRow("Random Station", {
        kind: "action",
        onClick: function () {
          randomBusy = true;
          srcRender();
          // The library, not a random offset across the whole directory.
          // Offsetting the directory direct skipped the English-only and
          // no-religion rules the library exists to apply.
          libLoad("radio", function () {
            randomBusy = false;
            var pool = SOMA_PRESETS.map(function (q) {
              return { name: q.label, url: q.url, uuid: null, codec: q.codec };
            }).concat(library.radio || []);
            if (!pool.length) {
              randomNote = "Couldn't reach the directory";
              srcRender();
              return;
            }
            var onAir = currentStation && currentStation.url;
            var choices = pool.filter(function (q) { return q.url !== onAir; });
            if (!choices.length) { choices = pool; }
            var st = choices[Math.floor(Math.random() * choices.length)];
            randomNote = "";
            playStation({ label: st.name, url: st.url,
                          alts: [st.url], uuid: st.uuid, codec: st.codec });
            if (st.uuid) { rbReportPlay(st.uuid); }
            srcRender();
          });
        },
        mark: randomBusy ? "\u2026" : ""
      }));
      if (randomNote) { body.appendChild(el("div", "note", randomNote)); }

      body.appendChild(srcRow("Station Library", {
        mark: "\u203a",
        onClick: function () { srcGo("library"); }
      }));


      var showFavs = channels.soma.length
                     ? srcSection("favourites", "Favorite Stations", body) : false;
      var playingUrl = (!onTracks && radioOn && currentStation) ? currentStation.url : null;
      (showFavs ? channels.soma : []).forEach(function (st, idx) {
        var d = srcRow(st.label, {
          now: !!playingUrl && st.url === playingUrl,
          onClick: function () { playStation(st, true); srcRender(); }
        });

        if (st.lost) {
          d.classList.add("lost");
          d.title = "Lost in time \u2014 no longer in the station directory";
        }

        var grip = el("span", "grip", "\u2630");
        d.insertBefore(grip, d.firstChild);
        d.draggable = true;
        d.addEventListener("dragstart", function (ev) {
          ev.dataTransfer.effectAllowed = "move";
          ev.dataTransfer.setData("text/plain", String(idx));
          d.classList.add("dragging");
        });
        d.addEventListener("dragend", function () { d.classList.remove("dragging"); });
        d.addEventListener("dragover", function (ev) {
          ev.preventDefault();
          ev.dataTransfer.dropEffect = "move";
          d.classList.add("dropinto");
        });
        d.addEventListener("dragleave", function () { d.classList.remove("dropinto"); });
        d.addEventListener("drop", function (ev) {
          ev.preventDefault();
          d.classList.remove("dropinto");
          var from = parseInt(ev.dataTransfer.getData("text/plain"), 10);
          if (isNaN(from) || from === idx) { return; }
          var moving = channels.soma[from];
          var current = channels.soma[somaIdx];
          channels.soma.splice(from, 1);
          channels.soma.splice(idx, 0, moving);
          var back = channels.soma.indexOf(current);
          if (back > -1) { somaIdx = back; }
          saveChannels();
          srcRender();
        });

        var x = el("span", "x", "\u2715");
        x.title = "Remove";
        x.addEventListener("click", function (ev) {
          ev.stopPropagation();
          d.innerHTML = "";
          d.appendChild(el("span", "lbl", "Remove?"));
          var yes = el("span", "mark", "\u2713"); yes.style.cursor = "pointer";
          var no = el("span", "x", "\u2715"); no.style.opacity = "1";
          yes.addEventListener("click", function (e2) {
            e2.stopPropagation();
            var at = channels.soma.indexOf(st);
            if (at > -1) { channels.soma.splice(at, 1); saveChannels(); }
            if (somaIdx >= channels.soma.length) { somaIdx = 0; }
            srcRender();
          });
          no.addEventListener("click", function (e2) { e2.stopPropagation(); srcRender(); });
          d.appendChild(yes); d.appendChild(no);
        });
        d.appendChild(x);
        body.appendChild(d);
      });


      return;
    }

    if (view === "library") {
      if (!library.radio) {
        if (libBroken.radio) {
          body.appendChild(el("div", "note", "Couldn't reach the station directory."));
          return;
        }
        libLoad("radio", function () {
          if (srcStack[srcStack.length - 1] === "library") { srcRender(); }
        });
        body.appendChild(el("div", "note", "Loading the library\u2026"));
        return;
      }
      body.appendChild(srcRow(POPULAR_STATIONS, {
        mark: String(SOMA_PRESETS.length),
        onClick: function () { srcCat = POPULAR_STATIONS; srcGo("libcat"); }
      }));

      LIB_CAT_ORDER.forEach(function (c) {
        var n = libInCat("radio", c).length;
        if (!n) { return; }
        body.appendChild(srcRow(c, {
          mark: String(n),
          onClick: function () { srcCat = c; srcGo("libcat"); }
        }));
      });
      return;
    }

    if (view === "libcat") {
      if (srcCat === POPULAR_STATIONS) {
        SOMA_PRESETS.forEach(function (st) {
          var pfav = channels.soma.some(function (q) { return q.url === st.url; });
          var pr = srcRow(st.label, {
            now: currentStation && currentStation.url === st.url,
            onClick: function () {
              playStation({ label: st.label, url: st.url, alts: [st.url] });
              srcRender();
            }
          });
          var pstar = el("span", "star" + (pfav ? " on" : ""), pfav ? "\u2605" : "\u2606");
          pstar.title = pfav ? "In your favourites" : "Add to favourites";
          pstar.addEventListener("click", function (ev) {
            ev.stopPropagation();
            if (pfav) { return; }
            channels.soma.push({ label: st.label, url: st.url, alts: [st.url] });
            saveChannels();
            srcRender();
          });
          pr.insertBefore(pstar, pr.firstChild);
          body.appendChild(pr);
        });
        return;
      }
      var inCat = libInCat("radio", srcCat);
      if (!inCat.length) {
        body.appendChild(el("div", "note", "Nothing here."));
        return;
      }
      inCat.slice(0, 120).forEach(function (st) {
        var fav = channels.soma.some(function (q) { return q.uuid === st.uuid || q.url === st.url; });
        var playing = currentStation && currentStation.url === st.url;
        var r = srcRow(st.name, {
          now: playing,
          onClick: function () {
            playStation({ label: st.name, url: st.url, alts: [st.url], uuid: st.uuid, codec: st.codec });
            rbReportPlay(st.uuid);
            srcRender();
          }
        });
        if (st.country) { r.appendChild(el("span", "where", st.country.slice(0, 22))); }
        var star = el("span", "star" + (fav ? " on" : ""), fav ? "\u2605" : "\u2606");
        star.title = fav ? "In your favourites" : "Add to favourites";
        star.addEventListener("click", function (ev) {
          ev.stopPropagation();
          if (fav) { return; }
          channels.soma.push({ label: st.name, url: st.url, alts: [st.url], uuid: st.uuid, codec: st.codec });
          saveChannels();
          srcRender();
        });
        r.insertBefore(star, r.firstChild);
        body.appendChild(r);
      });
      if (inCat.length > 120) {
        body.appendChild(el("div", "note",
          "Showing the 120 most popular of " + inCat.length + "."));
      }
      return;
    }

    if (view === "mohan") {
      body.appendChild(srcRow("Random Clip", {
        onClick: function () {
          setRadioSource("tracks");
          radioRandom();
          srcRender();
        }
      }));
      if (!srcSection("clips", "Clips", body)) { return; }
      var now = (onTracks && radioOn) ? RADIO_TRACKS[radioIdx] : null;
      RADIO_TRACKS.forEach(function (name) {
        body.appendChild(srcRow(prettify(name), {
          now: name === now,
          onClick: function () {
            setRadioSource("tracks");
            radioPlay(RADIO_TRACKS.indexOf(name));
            srcRender();
          }
        }));
      });
      return;
    }
  }

  function srcGo(v) { randomNote = ""; stationFail = ""; srcStack.push(v); srcRender(); }
  var srcCat = "";

  function openSrcBoxAt(view) {
    var r = regions.filter(function (q) { return q.id === "radio-station"; })[0];
    if (!r) { return; }
    openSrcBox(r);
    if (view && view !== "root") { srcStack = ["root", view]; srcRender(); }
  }
  function paintSrcBox() { srcRender(); }

  srcBox.addEventListener("mousedown", function (ev) { ev.stopPropagation(); });
  $("src-back").addEventListener("click", function (ev) {
    ev.stopPropagation();
    if (srcStack.length > 1) { srcStack.pop(); srcRender(); }
  });

  function dragScroll(el) {
    var down = false, startY = 0, startTop = 0, moved = 0;
    var onBar = false, barTested = false;
    el.addEventListener("pointerdown", function (ev) {
      var box = el.getBoundingClientRect();
      onBar = ev.clientX > box.left + el.clientWidth;
      barTested = false;
      down = true; moved = 0;
      startY = ev.clientY;
      startTop = el.scrollTop;
    });
    el.addEventListener("pointermove", function (ev) {
      if (!down) { return; }
      if (onBar && !barTested) {
        barTested = true;
        if (el.scrollTop !== startTop) { down = false; return; }
        startY = ev.clientY;
        startTop = el.scrollTop;
      }
      var dy = ev.clientY - startY;
      if (Math.abs(dy) > 9) {
        moved = Math.abs(dy);
        el.classList.add("grabbing");
        el.scrollTop = startTop - dy;
        ev.preventDefault();
      }
    });
    function end() { down = false; el.classList.remove("grabbing"); }
    el.addEventListener("pointerup", end);
    el.addEventListener("pointerleave", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener("click", function (ev) {
      if (moved > 12) { ev.stopPropagation(); ev.preventDefault(); moved = 0; }
    }, true);
    var edgeTimer = null, edgeDir = 0;
    el.addEventListener("pointermove", function (ev) {
      var box = el.getBoundingClientRect();
      var zone = Math.min(34, box.height * 0.2);
      var y = ev.clientY - box.top;
      var dir = 0;
      if (el.scrollHeight > el.clientHeight + 4) {
        if (y < zone) { dir = -1; }
        else if (y > box.height - zone) { dir = 1; }
      }
      if (dir === edgeDir) { return; }
      edgeDir = dir;
      clearInterval(edgeTimer);
      if (dir) {
        edgeTimer = setInterval(function () { el.scrollTop += dir * 13; }, 40);
      }
    });
    var hint = document.createElement("div");
    hint.className = "scrollhint";
    hint.textContent = "\u25be";
    if (el.parentNode) { el.parentNode.appendChild(hint); }
    function syncHint() {
      hint.classList.toggle("on",
        el.scrollTop + el.clientHeight < el.scrollHeight - 4);
    }
    el.addEventListener("scroll", syncHint);
    if (window.MutationObserver) {
      new MutationObserver(syncHint).observe(el, { childList: true, subtree: true });
    }
    setTimeout(syncHint, 400);

    function edgeStop() { edgeDir = 0; clearInterval(edgeTimer); }
    el.addEventListener("pointerleave", edgeStop);
    el.addEventListener("pointerdown", edgeStop);

    el.addEventListener("wheel", function (ev) {
      el.scrollTop += ev.deltaY;
      ev.preventDefault();
    }, { passive: false });

  }

  function nudgeVolumeTimer() {
    clearTimeout(volTimer);
    volTimer = setTimeout(closeVolume, 2800);
  }

  function paintVolume() {
    if (!volOpenFor) { return; }
    var v = volume[volOpenFor];
    $("vol-fill").style.width = (v * 100) + "%";
    $("vol-knob").style.left = (v * 100) + "%";
    $("vol-num").textContent = Math.round(v * 100);
    volBox.classList.toggle("muted", v === 0);
  }

  function setVolume(id, v) {
    if (id === "tv-volume") { volAdoptAfter = Date.now() + 1200; }
    v = Math.min(1, Math.max(0, v));
    if (v < 0.02) { v = 0; } else if (v > 0.98) { v = 1; }
    volume[id] = v;
    paintVolume();
    try { localStorage.setItem(VOL_STORE, JSON.stringify(volume)); } catch (e) {}
    applyVolume(id, v);
  }

  function applyVolume(id, v) {
    if (id === "radio-volume") { radioEl.volume = v; streamEl.volume = v; }
    if (id === "tv-volume") {
      tvEl.volume = v;
      if (twitchPlayer) {
        try {
          twitchPlayer.setVolume(v);
          twitchPlayer.setMuted(v === 0);
        } catch (e) {}
      }
      if (ytPlayer && ytPlayer.setVolume) {
        try {
          ytPlayer.setVolume(Math.round(v * 100));
          if (v === 0) { ytPlayer.mute(); } else { ytPlayer.unMute(); }
        } catch (e) {}
      }
    }
  }

  (function wireVolumeTrack() {
    var track = $("vol-track");
    var dragging = false;

    function fromEvent(ev) {
      var b = track.getBoundingClientRect();
      if (!b.width) { return; }
      setVolume(volOpenFor, (ev.clientX - b.left) / b.width);
      nudgeVolumeTimer();
    }

    track.addEventListener("mousedown", function (ev) {
      if (!volOpenFor) { return; }
      ev.preventDefault();
      ev.stopPropagation();
      dragging = true;
      fromEvent(ev);
    });
    window.addEventListener("mousemove", function (ev) {
      if (dragging && volOpenFor) { fromEvent(ev); }
    });
    window.addEventListener("mouseup", function () { dragging = false; });

    volBox.addEventListener("mousedown", function (ev) { ev.stopPropagation(); });
    volBox.addEventListener("mouseenter", nudgeVolumeTimer);
    volBox.addEventListener("mousemove", nudgeVolumeTimer);
    volBox.addEventListener("wheel", function (ev) {
      if (!volOpenFor) { return; }
      ev.preventDefault();
      setVolume(volOpenFor, volume[volOpenFor] + (ev.deltaY < 0 ? 0.05 : -0.05));
      nudgeVolumeTimer();
    }, { passive: false });
  }());

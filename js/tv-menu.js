  "use strict";

  var mStack = [];
  var tvFromMenu = false;
  var tvMenuReturn = null;

  function menuIsOpen() { return tvShell.classList.contains("menu"); }

  function menuReopen() {
    if (tvMenuReturn) { mStack = tvMenuReturn; tvMenuReturn = null; }
    if (!mStack.length) { mStack = ["root"]; }
    tvShell.classList.add("on", "menu");
    tvShell.classList.remove("note");
    placeTvScreen();
    menuRender();
  }

  function menuOpenPath(path) {
    menuOpen();
    mStack = path.slice();
    menuRender();
  }

  function menuOpen(at) {
    mStack = [at || "root"];
    tvShell.classList.add("on", "menu");
    tvShell.classList.remove("note");
    placeTvScreen();
    menuRender();
  }
  function menuClose() {
    tvShell.classList.remove("menu");
    if (!tvOn) { tvShell.classList.remove("on"); }
  }
  function menuGo(v) { mStack.push(v); menuRender(); }

  function menuToggle(view, alias) {
    var here = menuIsOpen() ? mStack[mStack.length - 1] : null;
    if (here === view || (alias && here === alias)) { menuClose(); }
    else { menuOpen(view); }
  }
  function menuBack() { if (mStack.length > 1) { mStack.pop(); menuRender(); } }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text != null) { e.textContent = text; }
    return e;
  }
  function row(label, onClick, chev) {
    var d = el("div", "item");
    d.appendChild(el("span", "lbl", label));
    if (chev) { d.appendChild(el("span", "chev", "\u203a")); }
    d.addEventListener("click", onClick);
    return d;
  }
  function prettify(name) {
    return name.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim()
      .replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); });
  }

  function trackList(kind) {
    var body = $("mbody");
    var list = listOf(kind);
    var playingName = kind === "tv"
      ? (tvSource === "clips" && tvOn ? TV_CLIPS[tvIdx] : null)
      : (radioOn ? RADIO_TRACKS[radioIdx] : null);

    var anyOn = list.some(function (n) { return isOn(kind, n); });
    var bar = el("div", "bar");
    var tog = el("button", null, anyOn ? "Turn all off" : "Turn all on");
    tog.addEventListener("click", function () {
      list.forEach(function (n) { enabled[kind][n] = !anyOn; });
      saveEnabled(); tvBag = []; menuRender();
    });
    bar.appendChild(tog);
    body.appendChild(bar);

    body.appendChild(el("div", "note",
      "Tick to let a track come up on its own. Tap the name to play it now."));

    list.forEach(function (name, i) {
      var d = el("div", "item" + (name === playingName ? " now" : ""));
      var box = el("div", "box" + (isOn(kind, name) ? " on" : ""), isOn(kind, name) ? "\u2713" : "");
      box.addEventListener("click", function (ev) {
        ev.stopPropagation();
        enabled[kind][name] = !isOn(kind, name);
        saveEnabled(); tvBag = []; menuRender();
      });
      d.appendChild(box);
      d.appendChild(el("span", "lbl", prettify(name)));
      d.addEventListener("click", function () {
        if (kind === "tv") {
          tvMenuReturn = mStack.slice();
          tvFromMenu = true;
          tvClips(i);
          menuClose();
        } else {
          setRadioSource("tracks");
          radioPlay(i);
          menuRender();
        }
      });
      body.appendChild(d);
    });
  }

  function playEntry(kind, e) {
    if (kind === "twitch") { tvTwitch(e.channel); }
    else if (e.list) { tvYouTube({ list: e.list }); }
    else { tvYouTube({ video: e.video }); }
    menuClose();
  }

  function nameFrom(kind, text) {
    text = (text || "").trim();
    if (kind === "twitch") {
      return text.replace(/^.*twitch\.tv\//, "").replace(/[/?#].*$/, "") || "channel";
    }
    var m = text.match(/@([\w.-]+)/) || text.match(/\/c\/([\w.-]+)/) ||
            text.match(/\/user\/([\w.-]+)/);
    if (m) { return m[1]; }
    return /[?&]v=|youtu\.be\//.test(text) ? "Video" : "Channel";
  }

  function sliderBlock(opts) {
    var wrap = el("div", "slider" + (opts.dim ? " muted" : ""));
    var lab = el("div", "lab");

    if (opts.tick) {
      var box = el("div", "box" + (opts.on ? " on" : ""), opts.on ? "\u2713" : "");
      box.style.marginRight = "7px";
      box.addEventListener("click", opts.onTick);
      var left = el("span");
      left.style.cssText = "display:flex;align-items:center;flex:1";
      left.appendChild(box);
      left.appendChild(el("span", null, opts.label));
      lab.appendChild(left);
    } else {
      lab.appendChild(el("span", null, opts.label));
    }

    var right = el("span", "right");
    var val = el("b", null, opts.text(opts.value));
    right.appendChild(val);
    if (Math.abs(opts.value - opts.def) > 0.001) {
      var rb = el("button", "reset", "\u21ba");
      rb.title = "Back to " + opts.text(opts.def);
      rb.addEventListener("click", function (ev) {
        ev.stopPropagation();
        opts.onInput(opts.def);
        menuRender();
      });
      right.appendChild(rb);
    }
    lab.appendChild(right);
    wrap.appendChild(lab);

    var rng = document.createElement("input");
    rng.type = "range";
    rng.min = opts.min; rng.max = opts.max; rng.step = opts.step;
    rng.value = opts.value;
    rng.addEventListener("input", function () {
      var v = parseFloat(this.value);
      opts.onInput(v);
      val.textContent = opts.text(v);
    });
    rng.addEventListener("change", menuRender);
    wrap.appendChild(rng);
    return wrap;
  }

  var tvCat = "";
  var POPULAR_CAT = "Popular Channels";
  function libChannelRow(st) {
    var fav = (channels.tv || []).some(function (q) {
      return (st.uuid && q.uuid === st.uuid) || q.url === st.url;
    });
    var playing = tvBroadcastOn && currentBroadcast && currentBroadcast.url === st.url;
    var r = row(st.name, function () {
      tvBroadcast({ label: st.name, url: st.url, uuid: st.uuid }, "fav");
      if (st.uuid) { rbReportPlay(st.uuid); }
      menuClose();
    });
    if (playing) { r.classList.add("now"); }
    if (st.country) { r.appendChild(el("span", "where", st.country.slice(0, 20))); }
    var star = el("span", "star" + (fav ? " on" : ""), fav ? "\u2605" : "\u2606");
    star.title = fav ? "In your favourites" : "Add to favourites";
    star.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (fav) { return; }
      channels.tv.push({ label: st.name, url: st.url, uuid: st.uuid });
      saveChannels();
      menuRender();
    });
    r.insertBefore(star, r.firstChild);
    return r;
  }

  function channelView(kind) {
    var body = $("mbody");
    var list = channels[kind];

    if (kind === "youtube") {
      body.appendChild(el("div", "note",
        "A channel plays its latest uploaded video. To pin one video, " +
        "paste its link in the box below."));
    }

    if (!list.length) {
      body.appendChild(el("div", "note", "The list is empty. Add one below."));
    }

    function entryRow(entry) {
      var d = el("div", "item");
      d.appendChild(el("span", "lbl", entry.label));

      var st = (kind === "twitch" && entry.channel)
             ? twStatus[entry.channel.toLowerCase()] : null;
      if (st && st.live) { d.appendChild(el("span", "live", "live")); }
      else if (st && st.vod) { d.appendChild(el("span", "vod", "replay")); }

      var x = el("button", "x", "\u2715");
      x.title = "Remove";
      x.addEventListener("click", function (ev) {
        ev.stopPropagation();
        d.className = "item confirm";
        d.innerHTML = "";
        d.appendChild(el("span", "ask", "Remove " + entry.label + "?"));
        var yes = el("button", "yes", "Remove");
        var no = el("button", "no", "Keep");
        yes.addEventListener("click", function (e2) {
          e2.stopPropagation();
          var at = list.indexOf(entry);
          if (at > -1) { list.splice(at, 1); saveChannels(); }
          menuRender();
        });
        no.addEventListener("click", function (e2) { e2.stopPropagation(); menuRender(); });
        d.appendChild(yes); d.appendChild(no);
      });
      d.appendChild(x);

      d.addEventListener("click", function () {
        if (d.classList.contains("confirm")) { return; }
        if (st && !st.live && st.vod) { tvTwitchVod(st.vod); menuClose(); return; }
        playEntry(kind, entry);
      });
      return d;
    }

    function section(key, title, rows) {
      if (!rows.length) { return; }
      var shut = !!ytShut[key];
      var h = el("div", "sec" + (shut ? " shut" : ""));
      h.appendChild(el("span", "caret", shut ? "\u25b8" : "\u25be"));
      h.appendChild(el("span", "lbl", title));
      h.appendChild(el("span", "count", String(rows.length)));
      h.addEventListener("click", function () {
        ytShut[key] = !ytShut[key];
        try { localStorage.setItem(YT_SHUT_STORE, JSON.stringify(ytShut)); } catch (e) {}
        menuRender();
      });
      body.appendChild(h);
      if (shut) { return; }
      rows.forEach(function (e2) { body.appendChild(entryRow(e2)); });
    }

    if (kind === "youtube") {
      section("channels", "Channels",
              list.filter(function (e2) { return !!e2.list; }));
      section("videos", "Videos",
              list.filter(function (e2) { return !e2.list && !!e2.video; }));
    } else if (kind === "twitch") {
      section("twchannels", "Channels", list);
    } else {
      list.forEach(function (entry) { body.appendChild(entryRow(entry)); });
    }

    var f = el("div", "form");
    var inp = el("input");
    inp.placeholder = kind === "twitch" ? "twitch.tv link or channel"
                                       : "Channel Id or direct video link";
    inp.spellcheck = false;
    var go = el("button", null, "Go");
    var add = el("button", null, "Add");
    add.title = "Add to the list";

    function parse() {
      if (kind === "twitch") {
        var c = inp.value.trim().replace(/^.*twitch\.tv\//, "").replace(/[/?#].*$/, "");
        return c ? { channel: c } : null;
      }
      var t = ytTargetFrom(inp.value);
      if (t && t.handle) {
        inp.value = "";
        inp.placeholder = "@handles don't work \u2014 see below";
        ytHandleHelp(body);
        return null;
      }
      if (!t) { inp.value = ""; inp.placeholder = "couldn't read that link"; return null; }
      return t;
    }

    go.addEventListener("click", function () {
      var e = parse();
      if (e) { playEntry(kind, e); }
    });
    inp.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { go.click(); } });

    add.addEventListener("click", function () {
      var e = parse();
      if (!e) { return; }
      var guess = kind === "twitch" ? e.channel
                                    : nameFrom(kind, inp.value);
      namePrompt(kind, e, guess);
    });

    f.appendChild(inp); f.appendChild(go); f.appendChild(add);
    body.appendChild(f);

  }

  function ytHandleHelp(body) {
    if (body.querySelector(".handlehelp")) { return; }
    var n = el("div", "note handlehelp");
    n.innerHTML = "A <b>@handle</b> link carries no channel id. On the " +
                  "channel page open <b>\u2026 more</b> \u203a <b>Share channel</b> " +
                  "\u203a <b>Copy channel ID</b>, or use any " +
                  "<b>youtube.com/channel/UC\u2026</b> link.";
    body.appendChild(n);
  }

  function namePrompt(kind, entry, guess) {
    var body = $("mbody");
    body.innerHTML = "";
    body.appendChild(el("div", "note", "Name this one as it should appear in the list."));
    var f = el("div", "form");
    var inp = el("input");
    inp.value = guess; inp.spellcheck = false;
    var save = el("button", null, "Save");
    var cancel = el("button", null, "Cancel");
    function commit() {
      var label = inp.value.trim() || guess;
      entry.label = label;
      channels[kind].push(entry);
      saveChannels();
      menuRender();
    }
    save.addEventListener("click", commit);
    cancel.addEventListener("click", menuRender);
    inp.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { commit(); } });
    f.appendChild(inp); f.appendChild(save); f.appendChild(cancel);
    body.appendChild(f);
    setTimeout(function () { inp.focus(); inp.select(); }, 0);
  }

  function tvSection(key, title, into) {
    var shut = !!ytShut[key];
    var h = el("div", "sec" + (shut ? " shut" : ""));
    h.appendChild(el("span", "caret", shut ? "\u25b8" : "\u25be"));
    h.appendChild(el("span", "lbl", title));
    h.addEventListener("click", function () {
      ytShut[key] = !ytShut[key];
      try { localStorage.setItem(YT_SHUT_STORE, JSON.stringify(ytShut)); } catch (e) {}
      menuRender();
    });
    into.appendChild(h);
    return !shut;
  }

  function menuRender() {
    try { menuRenderInner(); }
    catch (err) {
      console.error("tv menu:", err && (err.stack || err.message || err));
    }
  }

  function menuRenderInner() {
    var view = mStack[mStack.length - 1];
    var body = $("mbody");
    body.innerHTML = "";
    $("mback").disabled = mStack.length < 2;

    var titles = {
      root: "Menu", sounds: "Sounds", brightness: "Brightness",
      textsize: "Text size",
      "pick-twitch": "Twitch", "pick-youtube": "YouTube",
      "tv-tracks": "Mohan clips", broadcasts: "Live broadcasts",
      channels: "Channels",
      "tv-library": "Channel Library", "tv-libcat": tvCat || "Channels",
      twitch: "Twitch", youtube: "YouTube"
    };
    $("mtitle").textContent = titles[view] || "Menu";

    if (view === "pick-twitch" || view === "twitch" ||
        view === "pick-youtube" || view === "youtube") {
      channelView(view.indexOf("twitch") > -1 ? "twitch" : "youtube");
      return;
    }

    if (view === "root") {
      body.appendChild(row("Brightness", function () { menuGo("brightness"); }, true));
      body.appendChild(row("Text size", function () { menuGo("textsize"); }, true));
      body.appendChild(row("Sounds", function () { menuGo("sounds"); }, true));

    } else if (view === "brightness") {
      body.appendChild(sliderBlock({
        label: "Brightness",
        value: brightness, def: DEFAULT_BRIGHTNESS,
        min: 0, max: 100, step: 1,
        text: function (v) { return Math.round(v) + "%"; },
        onInput: function (v) { setBrightness(v); }
      }));

    } else if (view === "textsize") {
      body.appendChild(sliderBlock({
        label: "Text size",
        value: uiScale, def: DEFAULT_UI,
        min: MIN_UI, max: MAX_UI, step: 5,
        text: function (v) { return Math.round(v) + "%"; },
        onInput: function (v) { setUiScale(v); menuRender(); if (srcOpen) { srcRender(); } }
      }));
      body.appendChild(el("div", "note", "Applies to both menus."));

    } else if (view === "channels") {
      body.appendChild(row("Live broadcasts", function () { menuGo("broadcasts"); }, true));
      body.appendChild(row("YouTube", function () { menuGo("youtube"); }, true));
      body.appendChild(row("Twitch", function () { menuGo("twitch"); }, true));
      body.appendChild(row("Mohan clips", function () { menuGo("tv-tracks"); }, true));

    } else if (view === "broadcasts") {
      body.appendChild(el("div", "note", "Live broadcast channels"));

      var curTv = (tvBroadcastOn && currentBroadcast) ? currentBroadcast : null;
      if (curTv) {
        body.appendChild(el("div", "sub", "Current Channel"));
        var savedTv = (channels.tv || []).some(function (q) { return q.url === curTv.url; });
        var cr = row(curTv.label, function () {});
        cr.classList.add("now");
        var cstar2 = el("span", "star" + (savedTv ? " on" : ""), savedTv ? "\u2605" : "\u2606");
        cstar2.title = savedTv ? "In your favourites" : "Add to favourites";
        cstar2.addEventListener("click", function (ev) {
          ev.stopPropagation();
          if (savedTv) { return; }
          channels.tv.push({ label: curTv.label, url: curTv.url, uuid: curTv.uuid });
          saveChannels();
          menuRender();
        });
        cr.insertBefore(cstar2, cr.firstChild);
        body.appendChild(cr);
        body.appendChild(el("div", "split"));
      }

      if ((channels.tv || []).length) {
        body.appendChild(row("Random Favorite", function () {
          var favs = channels.tv;
          var pick = favs[Math.floor(Math.random() * favs.length)];
          tvBroadcast(pick, "fav");
          menuRender();
        }));
      }
      body.appendChild(row("Random Channel", function () { tvRandomChannel(); }));

      var showTvFavs = (channels.tv || []).length
                       ? tvSection("tv-favs", "Favorite Channels", body) : false;
      (showTvFavs ? (channels.tv || []) : []).forEach(function (b, idx) {
        var r2 = row(b.label, function () { tvBroadcast(b, "fav"); menuClose(); });
        if (curTv && curTv.url === b.url) { r2.classList.add("now"); }
        if (b.lost) {
          r2.classList.add("lost");
          r2.title = "Lost in time \u2014 no longer in the channel directory";
        }

        var grip2 = el("span", "grip", "\u2630");
        r2.insertBefore(grip2, r2.firstChild);
        r2.draggable = true;
        r2.addEventListener("dragstart", function (ev) {
          ev.dataTransfer.effectAllowed = "move";
          ev.dataTransfer.setData("text/plain", String(idx));
          r2.classList.add("dragging");
        });
        r2.addEventListener("dragend", function () { r2.classList.remove("dragging"); });
        r2.addEventListener("dragover", function (ev) {
          ev.preventDefault(); r2.classList.add("dropinto");
        });
        r2.addEventListener("dragleave", function () { r2.classList.remove("dropinto"); });
        r2.addEventListener("drop", function (ev) {
          ev.preventDefault();
          r2.classList.remove("dropinto");
          var from = parseInt(ev.dataTransfer.getData("text/plain"), 10);
          if (isNaN(from) || from === idx) { return; }
          var moving = channels.tv[from];
          channels.tv.splice(from, 1);
          channels.tv.splice(idx, 0, moving);
          saveChannels();
          menuRender();
        });

        var x2 = el("span", "x", "\u2715");
        x2.title = "Remove";
        x2.addEventListener("click", function (ev) {
          ev.stopPropagation();
          channels.tv = channels.tv.filter(function (q) { return q.url !== b.url; });
          saveChannels();
          menuRender();
        });
        r2.appendChild(x2);
        body.appendChild(r2);
      });

      body.appendChild(row("Channel Library", function () { menuGo("tv-library"); }, true));


    } else if (view === "tv-library") {
      if (!library.tv && !libBroken.tv) {
        libLoad("tv", function () {
          if (mStack[mStack.length - 1] === "tv-library") { menuRender(); }
        });
        body.appendChild(el("div", "note", "Loading the channel list\u2026"));
      } else if (!library.tv || !library.tv.length) {
        body.appendChild(el("div", "note", "Couldn't reach the channel directory."));
      } else {
        var pc = row(POPULAR_CAT, function () {
          tvCat = POPULAR_CAT; menuGo("tv-libcat");
        }, true);
        pc.insertBefore(el("span", "count", String(TV_BROADCASTS.length)),
                        pc.querySelector(".chev"));
        body.appendChild(pc);

        LIB_CAT_ORDER.forEach(function (c) {
          var n = libInCat("tv", c).length;
          if (!n) { return; }
          var cr3 = row(c, function () { tvCat = c; menuGo("tv-libcat"); }, true);
          cr3.insertBefore(el("span", "count", String(n)), cr3.querySelector(".chev"));
          body.appendChild(cr3);
        });
      }

    } else if (view === "tv-libcat") {
      var inCat2 = tvCat === POPULAR_CAT
        ? TV_BROADCASTS.map(function (b) {
            return { name: b.label, url: b.url, uuid: b.uuid || null, country: "" };
          })
        : libInCat("tv", tvCat);
      if (!inCat2.length) {
        body.appendChild(el("div", "note", "Nothing here."));
      } else {
        inCat2.forEach(function (st) { body.appendChild(libChannelRow(st)); });
      }

    } else if (view === "tv-tracks") {
      trackList("tv");

    } else if (view === "sounds") {
      Object.keys(AMBIENT).forEach(function (k) {
        var a = AMBIENT[k];
        if (a.oneshot) { return; }
        body.appendChild(sliderBlock({
          label: a.label, tick: true, on: a.on, dim: !a.on,
          onTick: function (ev) { ev.stopPropagation(); toggleAmbient(k); menuRender(); },
          value: a.gain, def: a.def,
          min: 0, max: 1, step: 0.01,
          text: function (v) { return Math.round(v * 100) + "%"; },
          onInput: function (v) {
            a.gain = v;
            if (a.el) { a.el.volume = v; }
            saveAmbient();
          }
        }));
      });

    }
  }

  $("mback").addEventListener("click", function (e) { e.stopPropagation(); menuBack(); });
  $("mclose").addEventListener("click", function (e) { e.stopPropagation(); menuClose(); });

  function onRegionClick(id, name, fx, fy) {
    try {
      onRegionClickInner(id, name, fx, fy);
    } catch (err) {
      console.error("region '" + id + "' threw:", err && (err.stack || err.message || err));
    }
  }

  function showBookCredits() {
    var el = $("credits");
    if (!el || el.dataset.busy === "1") { return; }
    el.dataset.busy = "1";
    clearInterval(el._write);
    clearTimeout(el._hold);
    clearTimeout(el._gone);

    var full = "Coy Pond Cabin 2027\nxoxo Faerumi";
    var at = 0;
    el.textContent = "";
    el.style.cssText = "";
    el.classList.add("on");

    el._write = setInterval(function () {
      at++;
      el.textContent = full.slice(0, at);
      if (at < full.length) { return; }
      clearInterval(el._write);
      el._hold = setTimeout(function () {
        el.style.transition = "opacity 900ms ease, transform 900ms ease";
        el.style.opacity = "0";
        el.style.transform = "translateY(-9px)";
        el._gone = setTimeout(function () {
          el.classList.remove("on");
          el.style.cssText = "";
          el.textContent = "";
          el.dataset.busy = "0";
        }, 950);
      }, 2000);
    }, 62);
  }

  function onRegionClickInner(id, name, fx, fy) {
    var r = regions.filter(function (q) { return q.id === id; })[0];

    if (VOLUME_FOR[id] && r) {
      if (r.w / r.h >= 2) { setVolume(id, fx); }
      openVolume(r);
      return;
    }
    closeVolume();

    switch (id) {
      case "tv-onoff":        tvToggle();        break;
      case "tv-next":         tvNextSmart(); break;
      case "tv-random":       tvRandomSmart(); break;

      case "tv-twitch":       menuToggle("channels"); break;
      case "tv-youtube":      menuToggle("root");     break;
      case "squeak":
        tvYouTube({ video: EGGS[id], fresh: true });
        break;

      case "region-1":  showBookCredits();      break;

      case "fireplace": toggleAmbient("fire");  break;
      case "clock":     toggleAmbient("clock"); break;
      case "moon":      toggleAmbient("night"); break;
      case "cat-purr":  toggleAmbient("purr");  break;

      case "catmeow1":
      case "catmeow2":  playOneShot(MEOWS[id], "meow"); break;

      case "mohan":     playRandomOneShot("mohan"); break;
      case "nom":       playOneShot(AMBIENT.nom.file, "nom"); break;

      case "tv-screen":
        break;

      case "radio-onoff":     radioToggle();     break;
      case "radio-switch":    radioNext(true);   break;
      case "radio-station":
        if (srcOpen) { closeSrcBox(); } else { openSrcBox(r); }
        break;
    }
    console.log("clicked:", id, name, "at", fx.toFixed(2), fy.toFixed(2));
  }

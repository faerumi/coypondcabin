  "use strict";

  var volAdoptAfter = 0;

  function adoptTvVolume(v) {
    v = Math.min(1, Math.max(0, v));
    if (Math.abs(v - volume["tv-volume"]) < 0.02) { return; }
    volume["tv-volume"] = v;
    tvEl.volume = v;
    try { localStorage.setItem(VOL_STORE, JSON.stringify(volume)); } catch (e) {}
    if (volOpenFor === "tv-volume") { paintVolume(); }
  }

  var SND = "assets/sounds/";

  var AMBIENT = {
    fire:  { file: "fireplace.m4a",    label: "Fire",        def: 0.45, on: true },
    clock: { file: "clock.m4a",        label: "Clock",       def: 0.55, on: false },
    night: { file: "night_noises.m4a", label: "Night sounds", def: 0.50, on: true },
    purr:  { file: "catpurr.m4a",      label: "Cat purr",     def: 0.55, on: false },
    meow:  { file: "catmeow.mp3",      label: "Cat meows",    def: 0.70, on: true,
             oneshot: true },
    mohan: { files: ["mohan_snore.mp3", "mohan_league.mp3", "mohan_all_men_lie.mp3"],
             label: "Mohan", def: 0.70, on: true, oneshot: true, solo: true },
    nom:   { file: "nom.mp3",          label: "Nom",          def: 0.70, on: true,
             oneshot: true },
    click: { file: "button_click.m4a", label: "Button clicks", def: 0.42, on: true,
             oneshot: true }
  };

  var SCENE_OBJECTS = {
    "tv-screen": 1, "fireplace": 1, "clock": 1, "squeak": 1,
    "moon": 1, "cat-purr": 1, "catmeow1": 1, "catmeow2": 1, "mohan": 1, "nom": 1
  };

  var MEOWS = { "catmeow1": "catmeow.mp3", "catmeow2": "catmeow2.m4a" };
  Object.keys(AMBIENT).forEach(function (k) { AMBIENT[k].gain = AMBIENT[k].def; });

  var AMB_STORE = "cottage.ambient.v2";
  try {
    var sa = JSON.parse(localStorage.getItem(AMB_STORE) || "null");
    if (sa) {
      Object.keys(AMBIENT).forEach(function (k) {
        if (!sa[k]) { return; }
        if (typeof sa[k].on === "boolean") { AMBIENT[k].on = sa[k].on; }
        if (typeof sa[k].gain === "number") {
          AMBIENT[k].gain = Math.min(1, Math.max(0, sa[k].gain));
        }
      });
    }
  } catch (e) {}
  function saveAmbient() {
    var o = {};
    Object.keys(AMBIENT).forEach(function (k) {
      o[k] = { on: AMBIENT[k].on, gain: AMBIENT[k].gain };
    });
    try { localStorage.setItem(AMB_STORE, JSON.stringify(o)); } catch (e) {}
  }

  Object.keys(AMBIENT).forEach(function (k) {
    var a = AMBIENT[k];
    if (a.oneshot) { return; }
    a.el = new Audio(SND + a.file);
    a.el.loop = true;
    a.el.preload = "auto";
    a.el.dataset.amb = k;
    a.el.volume = a.gain;
    document.body.appendChild(a.el);
    a.el.addEventListener("play", function () {
      if (a.on) { return; }
      this.pause();
      this.currentTime = 0;
    });
    a.el.addEventListener("error", function () {
      console.warn("ambient: could not load " + a.file);
    });
  });


  function syncAmbient() {
    Object.keys(AMBIENT).forEach(function (k) {
      var a = AMBIENT[k];
      if (!a.el) { return; }
      if (a.on && a.el.paused) {
        var pr = a.el.play();
        if (pr && pr.catch) { pr.catch(function () {}); }
      } else if (!a.on && !a.el.paused) {
        a.el.pause();
      }
    });
  }

  function toggleAmbient(k) {
    AMBIENT[k].on = !AMBIENT[k].on;
    if (AMBIENT[k].oneshot) {
      saveAmbient();
      console.log("ambient " + k + ": " + (AMBIENT[k].on ? "on" : "off"));
      if (menuIsOpen()) { menuRender(); }
      return;
    }
    saveAmbient();
    syncAmbient();
    console.log("ambient " + k + ": " + (AMBIENT[k].on ? "on" : "off"));
    if (menuIsOpen() && mStack[mStack.length - 1] === "sounds") { menuRender(); }
  }

  var hadGesture = false;
  function firstGesture() {
    if (hadGesture) { return; }
    hadGesture = true;
    syncAmbient();
  }
  window.addEventListener("pointerdown", firstGesture, { once: true });
  window.addEventListener("keydown", firstGesture, { once: true });
  syncAmbient();

  var pools = {};
  function playOneShot(file, cfgKey) {
    var cfg = AMBIENT[cfgKey];
    if (cfg && !cfg.on) { return; }
    if (!pools[file]) {
      pools[file] = { list: [], at: 0 };
      for (var i = 0; i < 4; i++) {
        var e = new Audio(SND + file);
        e.preload = "auto";
        e.dataset.amb = cfgKey;
        // Deliberately left out of the document. A host that resumes a
        // suspended wallpaper by playing every media element it can find
        // would otherwise start all of these at once.
        e.asked = false;
        e.addEventListener("play", function () {
          if (this.asked) { return; }
          this.pause();
          this.currentTime = 0;
        });
        e.addEventListener("ended", function () { this.asked = false; });
        pools[file].list.push(e);
      }
    }
    if (cfg && cfg.solo) {
      Object.keys(pools).forEach(function (f) {
        pools[f].list.forEach(function (e) {
          if (e.dataset.amb !== cfgKey) { return; }
          e.asked = false;
          if (!e.paused) { e.pause(); e.currentTime = 0; }
        });
      });
    }
    var pool = pools[file];
    var el2 = pool.list[pool.at = (pool.at + 1) % pool.list.length];
    try {
      el2.volume = cfg ? cfg.gain : 0.7;
      el2.currentTime = 0;
      el2.asked = true;
      var pr = el2.play();
      if (pr && pr.catch) { pr.catch(function () { el2.asked = false; }); }
    } catch (err) { el2.asked = false; }
  }
  function playRandomOneShot(cfgKey) {
    var cfg = AMBIENT[cfgKey];
    var files = cfg.files || [cfg.file];
    if (files.length === 1) { return playOneShot(files[0], cfgKey); }
    if (!cfg._bag || !cfg._bag.length) {
      var bag = files.slice();
      for (var i = bag.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = bag[i]; bag[i] = bag[j]; bag[j] = t;
      }
      if (bag.length > 1 && bag[bag.length - 1] === cfg._last) {
        bag.unshift(bag.pop());
      }
      cfg._bag = bag;
    }
    var pick = cfg._bag.pop();
    cfg._last = pick;
    playOneShot(pick, cfgKey);
  }

  function playClick() { playOneShot("button_click.m4a", "click"); }

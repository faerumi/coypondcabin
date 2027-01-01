  "use strict";

  function render() {
    Array.prototype.forEach.call(stage.querySelectorAll(".hit"), function (n) {
      n.remove();
    });
    regions.forEach(function (r) {
      var el = document.createElement("div");
      el.className = "hit" + (sel === r.id ? " sel" : "");
      el.id = r.id;
      el.style.left = r.x + "px";
      el.style.top = r.y + "px";
      el.style.width = r.w + "px";
      el.style.height = r.h + "px";
      if (r.rot) { el.style.transform = "rotate(" + r.rot + "deg)"; }
      if (MODE === "edit") { el.title = r.name; }

      var tag = document.createElement("div");
      tag.className = "tag";
      tag.textContent = r.name;
      el.appendChild(tag);

      ["nw", "n", "ne", "e", "se", "s", "sw", "w"].forEach(function (h) {
        var k = document.createElement("div");
        k.className = "hdl";
        k.dataset.h = h;
        el.appendChild(k);
      });

      el.addEventListener("mousedown", function (ev) { onDown(ev, r); });
      el.addEventListener("mouseenter", function () { showTip(r); });
      el.addEventListener("mouseleave", hideTip);
      el.addEventListener("click", function (ev) {
        if (MODE !== "live") { return; }
        ev.stopPropagation();
        var b = el.getBoundingClientRect();
        var fx = b.width  ? (ev.clientX - b.left) / b.width  : 0;
        var fy = b.height ? (ev.clientY - b.top)  / b.height : 0;
        if (!SCENE_OBJECTS[r.id]) { playClick(); }
        onRegionClick(r.id, r.name, Math.min(1, Math.max(0, fx)),
                                    Math.min(1, Math.max(0, fy)));
      });
      stage.appendChild(el);
    });
    syncForm();
    placeTvScreen();
  }

  var tip = $("tip");

  function showTip(r) {
    if (MODE !== "live") { return; }
    var txt = HELP[r.id];
    if (!txt || volOpenFor === r.id) { return; }
    tip.textContent = txt;
    tip.classList.remove("below");
    tip.style.visibility = "hidden";
    tip.classList.add("on");
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    var x = r.x + r.w / 2 - tw / 2;
    var y = r.y - th - 8;
    if (y < 8) { y = r.y + r.h + 8; tip.classList.add("below"); }
    tip.style.left = Math.round(Math.min(Math.max(8, x), STAGE_W - tw - 8)) + "px";
    tip.style.top = Math.round(y) + "px";
    tip.style.visibility = "";
  }

  function hideTip() { tip.classList.remove("on"); }

  var UI_STORE = "cottage.uiscale.v2";
  var DEFAULT_UI = 110;
  var MIN_UI = 80;
  var MAX_UI = 140;
  var uiScale = DEFAULT_UI;
  try {
    var savedUi = parseFloat(localStorage.getItem(UI_STORE));
    if (!isNaN(savedUi)) { uiScale = Math.min(MAX_UI, Math.max(MIN_UI, savedUi)); }
  } catch (e) {}

  function applyUiScale() {
    document.documentElement.style.setProperty("--ui", (uiScale / 100).toFixed(3));
  }
  function setUiScale(v) {
    // Clamped at both ends: the panels are a fixed width and the television's
    // menu lives inside the painted screen, so text past this runs out of room
    // rather than simply looking large.
    uiScale = Math.min(MAX_UI, Math.max(MIN_UI, Math.round(v)));
    applyUiScale();
    try { localStorage.setItem(UI_STORE, String(uiScale)); } catch (e) {}
  }
  applyUiScale();

  "use strict";

  var toastEl = $("toast"), toastTimer = null, toastAction = null;

  function showToast(anchorId, text, action) {
    var r = regions.filter(function (q) { return q.id === anchorId; })[0];
    toastEl.innerHTML = "";
    toastEl.appendChild(document.createTextNode(text));
    var em = document.createElement("em");
    em.textContent = action ? "Tap here to open the menu" : "";
    toastEl.appendChild(em);
    toastAction = action;

    toastEl.style.visibility = "hidden";
    toastEl.classList.add("on");
    var tw = toastEl.offsetWidth, th = toastEl.offsetHeight;
    var cx = r ? r.x + r.w / 2 : STAGE_W / 2;
    var cy = r ? r.y : STAGE_H / 2;
    var x = cx - tw / 2, y = cy - th - 12;
    if (y < 8) { y = (r ? r.y + r.h : STAGE_H / 2) + 12; }
    toastEl.style.left = Math.round(Math.min(Math.max(8, x), STAGE_W - tw - 8)) + "px";
    toastEl.style.top = Math.round(Math.min(Math.max(8, y), STAGE_H - th - 8)) + "px";
    toastEl.style.visibility = "";

    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 6000);
  }
  function hideToast() {
    toastEl.classList.remove("on");
    clearTimeout(toastTimer);
    toastAction = null;
  }
  toastEl.addEventListener("mousedown", function (ev) { ev.stopPropagation(); });
  toastEl.addEventListener("click", function (ev) {
    ev.stopPropagation();
    var a = toastAction;
    hideToast();
    if (a) { a(); }
  });

  function warnEmpty(kind, anchorId) {
    showToast(anchorId,
      kind === "tv" ? "Every clip is switched off." : "Every track is switched off.",
      kind === "tv"
        ? function () { menuOpenPath(["root", "channels", "tv-tracks"]); }
        : function () { openSrcBoxAt("mohan"); });
  }

  var VOL_STORE = "cottage.volume.v1";
  var volume = { "tv-volume": 0.6, "radio-volume": 0.5 };
  try {
    var sv = JSON.parse(localStorage.getItem(VOL_STORE) || "null");
    if (sv) {
      if (typeof sv["tv-volume"] === "number") { volume["tv-volume"] = sv["tv-volume"]; }
      if (typeof sv["radio-volume"] === "number") { volume["radio-volume"] = sv["radio-volume"]; }
    }
  } catch (e) {}

  var volBox = $("vol"), volOpenFor = null, volTimer = null;

  function openVolume(r) {
    hideTip();
    volOpenFor = r.id;
    $("vol-for").textContent = VOLUME_FOR[r.id] || "Volume";
    volBox.style.display = "block";
    volBox.style.visibility = "hidden";
    volBox.classList.add("on");

    var vw = volBox.offsetWidth, vh = volBox.offsetHeight;
    var x = r.x + r.w / 2 - vw / 2;
    var y = r.y - vh - 8;
    if (y < 8) { y = r.y + r.h + 8; }
    volBox.style.left = Math.round(Math.min(Math.max(8, x), STAGE_W - vw - 8)) + "px";
    volBox.style.top = Math.round(Math.min(Math.max(8, y), STAGE_H - vh - 8)) + "px";
    volBox.style.visibility = "";

    paintVolume();
    nudgeVolumeTimer();
  }

  function closeVolume() {
    if (!volOpenFor) { return; }
    volOpenFor = null;
    volBox.classList.remove("on");
    clearTimeout(volTimer);
    setTimeout(function () {
      if (!volOpenFor) { volBox.style.display = "none"; }
    }, 200);
  }

  var srcBox = $("srcbox"), srcOpen = false;

  function openSrcBox(r) {
    hideTip();
    closeVolume();
    srcStack = ["root"];
    paintSrcBox();
    srcBox.style.display = "block";
    srcBox.style.visibility = "hidden";
    srcBox.classList.add("on");
    srcOpen = true;

    var bw = srcBox.offsetWidth, bh = srcBox.offsetHeight;
    var x = r.x + r.w - bw + 24;
    var y = r.y - bh - 8;
    if (y < 8) { y = r.y + r.h + 8; }
    srcBox.style.left = Math.round(Math.min(Math.max(8, x), STAGE_W - bw - 8)) + "px";
    srcBox.style.top = Math.round(Math.min(Math.max(8, y), STAGE_H - bh - 8)) + "px";
    srcBox.style.visibility = "";
  }

  function closeSrcBox() {
    if (!srcOpen) { return; }
    srcOpen = false;
    srcBox.classList.remove("on");
    setTimeout(function () {
      if (!srcOpen) { srcBox.style.display = "none"; }
    }, 200);
  }

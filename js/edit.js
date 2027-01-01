  "use strict";

  var drag = null;

  function onDown(ev, r) {
    if (MODE !== "edit") { return; }
    ev.preventDefault();
    ev.stopPropagation();
    sel = r.id;
    render();

    var handle = ev.target.classList.contains("hdl") ? ev.target.dataset.h : null;
    drag = {
      r: r, handle: handle,
      sx: ev.clientX, sy: ev.clientY,
      ox: r.x, oy: r.y, ow: r.w, oh: r.h, rot: r.rot || 0
    };
  }

  window.addEventListener("mousemove", function (ev) {
    var mx = Math.round((ev.clientX - offX) / scale);
    var my = Math.round((ev.clientY - offY) / scale);

    if (MODE === "edit") {
      readout.textContent = "cursor  " + mx + ", " + my +
        "\nscale   " + scale.toFixed(3) + "   fit " + FIT;
    }

    if (!drag) { return; }

    var dx = Math.round((ev.clientX - drag.sx) / scale);
    var dy = Math.round((ev.clientY - drag.sy) / scale);
    var r = drag.r, h = drag.handle;

    if (!h) {
      r.x = drag.ox + dx;
      r.y = drag.oy + dy;
    } else {
      var a = -(drag.rot || 0) * Math.PI / 180;
      var ca = Math.cos(a), sa = Math.sin(a);
      var lx = dx * ca - dy * sa;
      var ly = dx * sa + dy * ca;

      var nx = drag.ox, ny = drag.oy, nw = drag.ow, nh = drag.oh;
      if (h.indexOf("w") > -1) { nx = drag.ox + lx; nw = Math.max(8, drag.ow - lx); }
      if (h.indexOf("e") > -1) { nw = Math.max(8, drag.ow + lx); }
      if (h.indexOf("n") > -1) { ny = drag.oy + ly; nh = Math.max(8, drag.oh - ly); }
      if (h.indexOf("s") > -1) { nh = Math.max(8, drag.oh + ly); }

      if (drag.rot) {
        var cx = drag.ox + drag.ow / 2, cy = drag.oy + drag.oh / 2;
        var dcx = (nx + nw / 2) - cx, dcy = (ny + nh / 2) - cy;
        var b = drag.rot * Math.PI / 180;
        var cb = Math.cos(b), sb = Math.sin(b);
        r.x = Math.round(cx + (dcx * cb - dcy * sb) - nw / 2);
        r.y = Math.round(cy + (dcx * sb + dcy * cb) - nh / 2);
      } else {
        r.x = Math.round(nx); r.y = Math.round(ny);
      }
      r.w = Math.round(nw); r.h = Math.round(nh);
    }
    applyBox(r);
    if (r.id === "tv-screen") { placeTvScreen(); }
    syncForm();
  });

  window.addEventListener("mouseup", function () {
    if (drag) { drag = null; save(); }
  });

  function applyBox(r) {
    var el = document.getElementById(r.id);
    if (!el) { return; }
    el.style.left = r.x + "px";
    el.style.top = r.y + "px";
    el.style.width = r.w + "px";
    el.style.height = r.h + "px";
    el.style.transform = r.rot ? "rotate(" + r.rot + "deg)" : "";
  }

  stage.addEventListener("mousedown", function () {
    if (MODE === "edit") { sel = null; render(); }
    else { closeVolume(); closeSrcBox(); hideToast(); }
  });

  function current() {
    return regions.filter(function (r) { return r.id === sel; })[0] || null;
  }

  function syncForm() {
    var r = current();
    $("editor").style.display = r ? "block" : "none";
    $("none").style.display = r ? "none" : "block";
    if (!r) { return; }
    $("f-name").value = r.name;
    $("f-x").value = r.x;
    $("f-y").value = r.y;
    $("f-w").value = r.w;
    $("f-h").value = r.h;
    $("f-rot").value = r.rot || 0;
  }

  ["x", "y", "w", "h", "rot"].forEach(function (k) {
    $("f-" + k).addEventListener("input", function () {
      var r = current(); if (!r) { return; }
      var v = (k === "rot") ? parseFloat(this.value) : parseInt(this.value, 10);
      if (!isNaN(v)) {
        r[k] = v; applyBox(r);
        if (r.id === "tv-screen") { placeTvScreen(); }
        save();
      }
    });
  });

  $("f-name").addEventListener("input", function () {
    var r = current(); if (!r) { return; }
    r.name = this.value;
    var el = document.getElementById(r.id);
    if (el) { el.querySelector(".tag").textContent = r.name; el.title = r.name; }
    save();
  });

  $("add").addEventListener("click", function () {
    var n = 1, id;
    do { id = "region-" + n++; } while (document.getElementById(id));
    var r = { id: id, name: id, x: 1100, y: 600, w: 220, h: 150, rot: 0 };
    regions.push(r);
    sel = id;
    render();
    save();
  });

  $("del").addEventListener("click", function () {
    if (!sel) { return; }
    regions = regions.filter(function (r) { return r.id !== sel; });
    sel = null;
    render();
    save();
  });

  $("reset").addEventListener("click", function () {
    if (!confirm("Discard your edits and restore the defaults?")) { return; }
    regions = DEFAULTS.map(function (r) { return Object.assign({ rot: 0 }, r); });
    sel = null;
    render();
    save();
  });

  $("copy").addEventListener("click", function () {
    var lines = regions.map(function (r) {
      return '    { id: "' + r.id + '", name: "' + r.name + '", x: ' + r.x +
             ", y: " + r.y + ", w: " + r.w + ", h: " + r.h +
             (r.rot ? ", rot: " + r.rot : "") + " }";
    });
    var txt = "  var DEFAULTS = [\n" + lines.join(",\n") + "\n  ];";
    var btn = this;
    function done(ok) {
      btn.textContent = ok ? "Copied" : "See console";
      setTimeout(function () { btn.textContent = "Copy code"; }, 1400);
    }
    console.log(txt);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { done(true); },
                                              function () { done(false); });
    } else { done(false); }
  });

  window.addEventListener("keydown", function (ev) {
    if (/^(INPUT|TEXTAREA)$/.test(ev.target.tagName)) { return; }

    if (ev.key === "e" || ev.key === "E") {
      MODE = (MODE === "edit") ? "live" : "edit";
      setMode();
      return;
    }
    if (MODE !== "edit") { return; }

    if (ev.key === "Delete" || ev.key === "Backspace") {
      ev.preventDefault(); $("del").click(); return;
    }

    var r = current(); if (!r) { return; }
    var step = ev.shiftKey ? 10 : 1;
    var moved = true;

    if (ev.key === "," || ev.key === ".") {
      ev.preventDefault();
      var rs = ev.shiftKey ? 1 : 0.1;
      r.rot = Math.round(((r.rot || 0) + (ev.key === "," ? -rs : rs)) * 10) / 10;
      applyBox(r);
      if (r.id === "tv-screen") { placeTvScreen(); }
      syncForm(); save();
      return;
    }

    switch (ev.key) {
      case "ArrowLeft":  (ev.altKey ? r.w -= step : r.x -= step); break;
      case "ArrowRight": (ev.altKey ? r.w += step : r.x += step); break;
      case "ArrowUp":    (ev.altKey ? r.h -= step : r.y -= step); break;
      case "ArrowDown":  (ev.altKey ? r.h += step : r.y += step); break;
      default: moved = false;
    }
    if (moved) {
      ev.preventDefault();
      r.w = Math.max(8, r.w); r.h = Math.max(8, r.h);
      applyBox(r); syncForm(); save();
    }
  });

  "use strict";

  function sigOf(list) {
    var str = JSON.stringify(list), n = 0;
    for (var i = 0; i < str.length; i++) { n = (n * 31 + str.charCodeAt(i)) | 0; }
    return (n >>> 0).toString(36);
  }
  var STORE = "cottage.regions." + sigOf(DEFAULTS);

  var stage = document.getElementById("stage");
  var video = document.getElementById("scene");
  var panel = document.getElementById("panel");
  var readout = document.getElementById("readout");

  var regions = load();
  var sel = null;
  var scale = 1, offX = 0, offY = 0;

  function $(id) { return document.getElementById(id); }

  function load() {
    try {
      var raw = localStorage.getItem(STORE);
      if (raw) {
        return JSON.parse(raw).map(function (r) {
          if (typeof r.rot !== "number") { r.rot = 0; }
          return r;
        });
      }
    } catch (e) {}
    return DEFAULTS.map(function (r) {
      var c = Object.assign({ rot: 0 }, r);
      return c;
    });
  }

  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(regions)); } catch (e) {}
  }

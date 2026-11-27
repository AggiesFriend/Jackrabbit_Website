/* In the Loop, stage 9: data glyph generator (JavaScript port of stage9_glyph_v2.py).
 *
 * Four shades (white, 30%, 60%, 100%), three overlaid layers at different scales,
 * an invented 48-symbol stroke alphabet, and ring anchors with an oriented notch.
 *
 * generateGlyph(seed, size, shades) -> Uint8ClampedArray of greyscale values (size*size)
 * drawGlyph(canvas, seed, shades)    -> renders onto a canvas at the canvas's width
 *
 * The same seed always gives the same glyph. The JS random generator differs from
 * numpy's, so seed 9 here is not identical to the v2 PNG; it is the same design.
 */
(function (root) {
  "use strict";

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function generateGlyph(seed, W, shades) {
    W = W || 2048;
    shades = shades || [0.3, 0.6, 1.0];
    var S = W / 2048;                       // scale factor so other sizes keep proportions
    var rnd = mulberry32(seed >>> 0);
    var int = function (a, b) { return a + Math.floor(rnd() * (b - a)); };     // [a, b)
    var uni = function (a, b) { return a + rnd() * (b - a); };
    var choice = function (arr) { return arr[Math.floor(rnd() * arr.length)]; };
    var px = function (v) { return Math.max(1, Math.round(v * S)); };
    var C = W / 2;

    // ---------- invented alphabet: 5x5 symbols built from strokes ----------
    var STROKES = [];
    function blank() { return new Uint8Array(25); }
    [0, 2, 4].forEach(function (i) {
      var a = blank(), b = blank();
      for (var j = 0; j < 5; j++) { a[i * 5 + j] = 1; b[j * 5 + i] = 1; }
      STROKES.push(a, b);
    });
    [0, 2, 4].forEach(function (i) {
      [[0, 3], [2, 5]].forEach(function (h) {
        var a = blank(), b = blank();
        for (var j = h[0]; j < h[1]; j++) { a[i * 5 + j] = 1; b[j * 5 + i] = 1; }
        STROKES.push(a, b);
      });
    });
    var d1 = blank(), d2 = blank();
    for (var i = 0; i < 5; i++) { d1[i * 5 + i] = 1; d2[i * 5 + 4 - i] = 1; }
    var dot = blank(); dot[12] = 1;
    STROKES.push(d1, d2, dot);

    var ALPHA = [];
    while (ALPHA.length < 48) {
      var k = int(2, 4), g = blank(), used = {};
      for (var n = 0; n < k; n++) {
        var s; do { s = int(0, STROKES.length); } while (used[s]); used[s] = 1;
        for (var q = 0; q < 25; q++) g[q] |= STROKES[s][q];
      }
      var sum = 0; for (q = 0; q < 25; q++) sum += g[q];
      var key = g.join("");
      if (sum >= 6 && sum <= 15 && ALPHA.every(function (a) { return a.join("") !== key; })) ALPHA.push(g);
    }

    // ---------- irregular outline ----------
    var WOB = [];
    for (k = 2; k < 8; k++) WOB.push([k, uni(0.015, 0.05), uni(0, 6.3)]);
    function edgeAt(y, x) {
      var a = Math.atan2(y - C, x - C), e = 0.80;
      for (var i = 0; i < WOB.length; i++) e += WOB[i][1] * Math.sin(WOB[i][0] * a + WOB[i][2]);
      return e;
    }
    function placeOK(y, x, h, w, reach) {
      reach = reach || 1.0;
      var cy = y + h / 2, cx = x + w / 2;
      var r = Math.hypot(cy - C, cx - C) / C, e = edgeAt(cy, cx);
      if (r < e * reach) return true;
      return rnd() < Math.max(0, 1 - (r - e * reach) / 0.18) * 0.5;
    }

    // ---------- layers ----------
    var L1 = new Uint8Array(W * W), L2 = new Uint8Array(W * W), L3 = new Uint8Array(W * W);
    function fillRect(L, y, x, h, w, v) {
      var y0 = Math.max(0, y), x0 = Math.max(0, x), y1 = Math.min(W, y + h), x1 = Math.min(W, x + w);
      for (var yy = y0; yy < y1; yy++) L.fill(v, yy * W + x0, yy * W + x1);
    }
    function stamp(L, g, y, x, m, v) {
      if (y < 0 || x < 0 || y + 5 * m > W || x + 5 * m > W) return;
      for (var r = 0; r < 5; r++) for (var c = 0; c < 5; c++)
        if (g[r * 5 + c]) fillRect(L, y + r * m, x + c * m, m, m, v);
    }
    function textBlock(L, y, x, rows, cols, m, vertical, v) {
      v = v === undefined ? 1 : v;
      var step = 6 * m;
      for (var r = 0; r < rows; r++) {
        var len = rnd() < 0.7 ? cols : int(Math.max(1, Math.floor(cols / 3)), cols + 1);
        for (var c = 0; c < len; c++) {
          if (rnd() < 0.08) continue;
          var gy = vertical ? y + c * step : y + r * step;
          var gx = vertical ? x + r * step : x + c * step;
          stamp(L, ALPHA[int(0, ALPHA.length)], gy, gx, m, v);
        }
      }
    }
    function ruler(L, y, x, length, m, vertical) {
      for (var i = 0; i < length; i++) {
        var tick = i % 8 === 0 ? 3 : (i % 4 === 0 ? 2 : 1);
        for (var t = 0; t < tick; t++) {
          var py = vertical ? y + i * m : y + t * m, pxx = vertical ? x + t * m : x + i * m;
          if (py >= 0 && py < W - m && pxx >= 0 && pxx < W - m) fillRect(L, py, pxx, m, m, 1);
        }
      }
    }
    function anchor(L, cy, cx, R, notch, knock) {
      var R2 = R * 1.15;
      var y0 = Math.max(0, Math.floor(cy - R2)), y1 = Math.min(W - 1, Math.ceil(cy + R2));
      var x0 = Math.max(0, Math.floor(cx - R2)), x1 = Math.min(W - 1, Math.ceil(cx + R2));
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
        var d = Math.hypot(y - cy, x - cx);
        if (d > R2) continue;
        var idx = y * W + x;
        if (knock) knock.forEach(function (K) { K[idx] = 0; });
        var a = Math.atan2(y - cy, x - cx);
        var dn = Math.abs(((a - notch + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI);
        var ring = d <= R && d >= R * 0.72 && !(dn < 0.28);
        var core = d <= R * 0.34;
        var spoke = dn < 0.10 && d > R * 0.34 && d < R * 0.72;
        L[idx] = (ring || core || spoke) ? 1 : 0;
      }
    }
    function bars(L, y, x, h, w, m) {
      for (var r = 0; r < h; r += 2 * m) {
        var c = 0;
        while (c < w) {
          var run = int(1, 7) * m;
          if (rnd() < 0.55) fillRect(L, y + r, x + c, m, Math.min(w, c + run) - c, 1);
          c += run;
        }
      }
    }
    // occupancy on a coarse 4px grid
    var OG = 4, OW = Math.ceil(W / OG), OCC = {};
    function free(name, y, x, h, w, pad) {
      var O = OCC[name] || (OCC[name] = new Uint8Array(OW * OW));
      var cy0 = Math.max(0, Math.floor((y - pad) / OG)), cy1 = Math.min(OW, Math.ceil((y + h + pad) / OG));
      var cx0 = Math.max(0, Math.floor((x - pad) / OG)), cx1 = Math.min(OW, Math.ceil((x + w + pad) / OG));
      for (var a = cy0; a < cy1; a++) for (var b = cx0; b < cx1; b++) if (O[a * OW + b]) return false;
      var ey0 = Math.floor(y / OG), ey1 = Math.ceil((y + h) / OG), ex0 = Math.floor(x / OG), ex1 = Math.ceil((x + w) / OG);
      for (a = ey0; a < ey1; a++) for (b = ex0; b < ex1; b++) O[a * OW + b] = 1;
      return true;
    }
    function snap(v, g) { g = g || px(16); return Math.floor(v / g) * g; }
    function panel(L, y, x, h, w) {
      var m = px(choice([8, 10, 12]));
      fillRect(L, y, x, h, w, 1);
      var rows = Math.max(1, Math.floor((h - 2 * m) / (6 * m))), cols = Math.max(1, Math.floor((w - 2 * m) / (6 * m)));
      textBlock(L, y + m, x + m, rows, cols, m, false, 0);   // knocked-out lettering
    }

    // Layer 1: coarse panels with knocked-out lettering, and bar fields (30%)
    var it, h, w, y, x, m, rows, cols, vert, nn;
    for (it = 0; it < 1200; it++) {
      h = snap(px(int(96, 360))); w = snap(px(int(96, 460)));
      y = snap(int(0, W - h)); x = snap(int(0, W - w));
      if (!placeOK(y, x, h, w, 0.9) || !free("L1", y, x, h, w, px(8))) continue;
      if (rnd() < 0.55) panel(L1, y, x, h, w); else bars(L1, y, x, h, w, px(choice([8, 12, 16])));
    }
    // Layer 2: medium text blocks, rulers (60%)
    for (it = 0; it < 1500; it++) {
      m = px(choice([4, 5, 6])); rows = int(1, 6); cols = int(3, 14); vert = rnd() < 0.3;
      h = (vert ? cols : rows) * 6 * m; w = (vert ? rows : cols) * 6 * m;
      y = snap(int(0, W - h)); x = snap(int(0, W - w));
      if (!placeOK(y, x, h, w) || !free("L2", y, x, h, w, px(6))) continue;
      textBlock(L2, y, x, rows, cols, m, vert);
    }
    for (it = 0; it < 14; it++) {
      m = px(4); nn = int(24, 70); vert = rnd() < 0.5;
      y = int(0, W - nn * m); x = int(0, W - nn * m);
      if (placeOK(y, x, vert ? nn * m : 3 * m, vert ? 3 * m : nn * m)) ruler(L2, y, x, nn, m, vert);
    }
    // Layer 3: fine dense text, fine rulers (100%)
    for (it = 0; it < 9000; it++) {
      m = px(choice([2, 2, 3])); rows = int(1, 7); cols = int(4, 24); vert = rnd() < 0.25;
      h = (vert ? cols : rows) * 6 * m; w = (vert ? rows : cols) * 6 * m;
      y = snap(int(0, W - h), px(8)); x = snap(int(0, W - w), px(8));
      if (!placeOK(y, x, h, w, 1.04) || !free("L3", y, x, h, w, px(3))) continue;
      textBlock(L3, y, x, rows, cols, m, vert);
    }
    for (it = 0; it < 30; it++) {
      m = px(2); nn = int(30, 120); vert = rnd() < 0.5;
      y = int(0, W - nn * m); x = int(0, W - nn * m);
      if (placeOK(y, x, vert ? nn * m : 3 * m, vert ? 3 * m : nn * m)) ruler(L3, y, x, nn, m, vert);
    }
    // Anchors: three primary in an uneven triangle, plus secondaries and tertiaries
    var base = uni(0, 2 * Math.PI), radii = [0.56, 0.60, 0.52];
    for (i = 0; i < 3; i++) {
      var a = base + i * 2 * Math.PI / 3 + uni(-0.25, 0.25);
      anchor(L3, C + radii[i] * C * Math.sin(a), C + radii[i] * C * Math.cos(a), 58 * S, a + Math.PI, [L1, L2]);
    }
    for (i = 0; i < 9; i++) {
      a = uni(0, 2 * Math.PI); var r = uni(0.1, 0.7) * C;
      anchor(L2, C + r * Math.sin(a), C + r * Math.cos(a), int(16, 28) * S, uni(0, 2 * Math.PI), [L1]);
    }
    for (i = 0; i < 25; i++) {
      a = uni(0, 2 * Math.PI); r = uni(0.05, 0.8) * C;
      anchor(L3, C + r * Math.sin(a), C + r * Math.cos(a), int(6, 11) * S, uni(0, 2 * Math.PI), [L2]);
    }

    // Compose: white, then 30%, 60%, 100%
    var out = new Uint8ClampedArray(W * W).fill(255);
    var v1 = Math.round(255 * (1 - shades[0])), v2 = Math.round(255 * (1 - shades[1])), v3 = Math.round(255 * (1 - shades[2]));
    for (i = 0; i < W * W; i++) {
      if (L3[i]) out[i] = v3; else if (L2[i]) out[i] = v2; else if (L1[i]) out[i] = v1;
    }
    return out;
  }

  function drawGlyph(canvas, seed, shades) {
    var W = canvas.width;
    var grey = generateGlyph(seed, W, shades);
    var ctx = canvas.getContext("2d"), img = ctx.createImageData(W, W), d = img.data;
    for (var i = 0, j = 0; i < grey.length; i++, j += 4) { d[j] = d[j + 1] = d[j + 2] = grey[i]; d[j + 3] = 255; }
    ctx.putImageData(img, 0, 0);
  }

  root.Stage9Glyph = { generateGlyph: generateGlyph, drawGlyph: drawGlyph };
  if (typeof module !== "undefined") module.exports = root.Stage9Glyph;
})(typeof window !== "undefined" ? window : globalThis);

/* Draw the glyph when the reader gets near it, so the page itself loads quickly.
 * A fresh glyph every visit; add ?seed=9 (any whole number) to the address to fix one. */
(function () {
  "use strict";
  var c = document.getElementById("glyph");
  if (!c || !window.Stage9Glyph) return;
  var q = new URLSearchParams(location.search).get("seed");
  var seed = (q !== null && /^\d+$/.test(q)) ? (parseInt(q, 10) >>> 0) : (Math.floor(Math.random() * 4294967296) >>> 0);
  var done = false;
  function draw() {
    if (done) return;
    done = true;
    Stage9Glyph.drawGlyph(c, seed);
    c.hidden = false;
    c.parentNode.classList.add("is-drawn");
  }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) { io.disconnect(); draw(); }
    }, { rootMargin: "1200px 0px" });
    io.observe(c.parentNode);
  } else {
    draw();
  }
})();

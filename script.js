(function () {
  'use strict';
  var W = 256, H = 144, GROUND = 112;
  var canvas = document.getElementById('c');
  var ctx = canvas.getContext('2d');
  var img = ctx.createImageData(W, H);
  var px = new Uint32Array(img.data.buffer);

  // ---------- yardımcılar ----------
  function pack(c) { return (255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]; }
  function hex(s) { return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)]; }
  function mulberry(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function set(x, y, c) {
    x |= 0; y |= 0;
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    px[y * W + x] = c;
  }
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  // ---------- renk paletleri ----------
  // her lale: [açık, ana, koyu, kontur]
  var TULIPS = {
    red:    [hex('#ff7a73'), hex('#e8283c'), hex('#a3122e'), hex('#4a0a1e')],
    pink:   [hex('#ffc2dc'), hex('#ff7eb6'), hex('#c8447f'), hex('#5a1740')],
    yellow: [hex('#fff0a0'), hex('#ffd23f'), hex('#d18f0a'), hex('#5c3a05')],
    purple: [hex('#d6bcff'), hex('#a77bff'), hex('#6a3fc4'), hex('#2c1763')],
    white:  [hex('#ffffff'), hex('#e6e8f0'), hex('#a9aec4'), hex('#3f4460')]
  };
  var TULIP_KEYS = ['red', 'pink', 'yellow', 'purple', 'white'];
  var LEAF = [hex('#7fd16a'), hex('#3f9a4c'), hex('#1f5f33'), hex('#0f3320')];

  var SKY = {
    dusk:  { bands: ['#1b1740', '#3a2268', '#7a3a82', '#c4577f', '#f08c6a', '#ffc27a'], hill: ['#2a1d4a', '#1f1638', '#150f28'], stars: 0.7, moon: true,  moonCol: '#ffe9c4', grass: ['#2d6a3e', '#1f4d2d', '#143520'] },
    night: { bands: ['#04050f', '#070a1c', '#0b1030', '#101a45', '#16245a', '#1c2f6e'], hill: ['#0e1630', '#0a1024', '#060a18'], stars: 1.0, moon: true, moonCol: '#e8efff', grass: ['#1e4a38', '#14352a', '#0c231c'] },
    day:   { bands: ['#3c8ee0', '#5aa6ec', '#7fbcf2', '#a6d2f6', '#c9e5f8', '#e6f3fb'], hill: ['#6fae7a', '#4f9460', '#37754a'], stars: 0, moon: false, moonCol: '#fff6b0', grass: ['#58b05a', '#3c8a47', '#27663a'] }
  };

  // ---------- durum ----------
  var state = { flowers: [], stars: [], petals: [], blades: [], seed: 2024 };
  var t = 0;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(id) { return document.getElementById(id); }

  function build() {
    var seed = parseInt(el('seed').value, 10) || 0;
    state.seed = seed;
    var rnd = mulberry(seed);
    var n = +el('count').value;
    var mode = el('palette').value;
    var fl = [];
    for (var i = 0; i < n; i++) {
      var key = mode === 'mix' ? TULIP_KEYS[Math.floor(rnd() * TULIP_KEYS.length)] : mode;
      var slot = (i + 0.5) / n;
      fl.push({
        x: 14 + slot * (W - 28) + (rnd() - 0.5) * 10,
        base: GROUND + 4 + Math.floor(rnd() * 14),
        h: 38 + Math.floor(rnd() * 34),
        r: 7 + Math.floor(rnd() * 3),
        lean: (rnd() - 0.5) * 0.35,
        ph: rnd() * 6.28,
        pal: TULIPS[key],
        leafA: 0.18 + rnd() * 0.12,
        leafB: 0.36 + rnd() * 0.12
      });
    }
    fl.sort(function (a, b) { return a.base - b.base; });
    state.flowers = fl;

    var st = [];
    for (var s = 0; s < 70; s++) st.push({ x: Math.floor(rnd() * W), y: Math.floor(rnd() * 70), ph: rnd() * 6.28 });
    state.stars = st;

    var bl = [];
    for (var b = 0; b < 150; b++) bl.push({ x: rnd() * W, h: 4 + Math.floor(rnd() * 9), ph: rnd() * 6.28, layer: Math.floor(rnd() * 3), y: GROUND + 8 + Math.floor(rnd() * (H - GROUND - 8)) });
    state.blades = bl;

    var pt = [];
    for (var p = 0; p < 14; p++) pt.push({ x: rnd() * W, y: rnd() * H, vx: 0.1 + rnd() * 0.3, vy: 0.15 + rnd() * 0.25, ph: rnd() * 6.28 });
    state.petals = pt;
  }

  // ---------- gökyüzü ----------
  function drawSky(th) {
    var bands = th.bands.map(function (h) { return pack(hex(h)); });
    var nb = bands.length;
    var horizon = GROUND + 6;
    for (var y = 0; y < H; y++) {
      var f = Math.min(1, y / horizon) * (nb - 1);
      var i0 = Math.floor(f), frac = f - i0;
      var i1 = Math.min(nb - 1, i0 + 1);
      for (var x = 0; x < W; x++) {
        var thr = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        px[y * W + x] = frac > thr ? bands[i1] : bands[i0];
      }
    }
    // yıldızlar
    if (th.stars > 0) {
      for (var s = 0; s < state.stars.length; s++) {
        var st = state.stars[s];
        var tw = Math.sin(t * 2 + st.ph);
        if (tw > -0.3) {
          var c = tw > 0.6 ? 0xFFFFFFFF : pack([200, 210, 240]);
          set(st.x, st.y, c);
          if (tw > 0.85) { set(st.x - 1, st.y, pack([150, 160, 210])); set(st.x + 1, st.y, pack([150, 160, 210])); set(st.x, st.y - 1, pack([150, 160, 210])); set(st.x, st.y + 1, pack([150, 160, 210])); }
        }
      }
    }
    // ay / güneş
    var mx = 200, my = 30, mr = 11;
    var mc = hex(th.moonCol);
    for (var yy = -mr - 2; yy <= mr + 2; yy++) {
      for (var xx = -mr - 2; xx <= mr + 2; xx++) {
        var d = Math.sqrt(xx * xx + yy * yy);
        if (d <= mr) {
          var shade = 1 - (d / mr) * 0.18;
          if (th.moon && ((xx + 3) * (xx + 3) + (yy - 2) * (yy - 2) < 9 || (xx - 4) * (xx - 4) + (yy + 3) * (yy + 3) < 5)) shade *= 0.86;
          set(mx + xx, my + yy, pack([Math.round(mc[0] * shade), Math.round(mc[1] * shade), Math.round(mc[2] * shade)]));
        } else if (d <= mr + 2 && ((xx + yy) & 1) === 0) {
          set(mx + xx, my + yy, pack([Math.round(mc[0] * 0.55), Math.round(mc[1] * 0.55), Math.round(mc[2] * 0.6)]));
        }
      }
    }
  }

  function drawHills(th) {
    var cols = th.hill.map(function (h) { return pack(hex(h)); });
    var defs = [
      { base: GROUND - 18, a: 9, f: 0.021, p: 1.2, a2: 4, f2: 0.057 },
      { base: GROUND - 8, a: 7, f: 0.028, p: 3.4, a2: 3, f2: 0.071 },
      { base: GROUND + 2, a: 5, f: 0.035, p: 0.4, a2: 2, f2: 0.09 }
    ];
    for (var d = 0; d < 3; d++) {
      var h = defs[d];
      for (var x = 0; x < W; x++) {
        var top = Math.round(h.base + Math.sin(x * h.f + h.p) * h.a + Math.sin(x * h.f2 + h.p * 2) * h.a2);
        for (var y = top; y < H; y++) px[y * W + x] = cols[d];
        // kenar vurgusu
        if (top >= 0 && top < H) {
          var c = hex(th.hill[d]);
          set(x, top, pack([Math.min(255, c[0] + 22), Math.min(255, c[1] + 22), Math.min(255, c[2] + 26)]));
        }
      }
    }
  }

  function drawGround(th) {
    var g = th.grass.map(function (h) { return pack(hex(h)); });
    for (var y = GROUND + 6; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var k = (y - GROUND - 6) / (H - GROUND - 6);
        var thr = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        px[y * W + x] = k + (thr - 0.5) * 0.35 > 0.5 ? g[2] : g[1];
      }
    }
    for (var x2 = 0; x2 < W; x2++) {
      var wob = Math.round(Math.sin(x2 * 0.17 + 1) * 1.2);
      set(x2, GROUND + 6 + wob, g[0]);
    }
  }

  function drawBlades(th, layer, wind) {
    var g = th.grass.map(function (h) { return pack(hex(h)); });
    for (var i = 0; i < state.blades.length; i++) {
      var b = state.blades[i];
      if (b.layer !== layer) continue;
      var sw = Math.sin(t * 1.6 + b.ph + b.x * 0.05) * wind * 2.2;
      for (var k = 0; k < b.h; k++) {
        var u = k / b.h;
        set(b.x + sw * u * u, b.y - k, k > b.h * 0.6 ? g[0] : (layer === 2 ? g[1] : g[2]));
      }
    }
  }

  // ---------- lale ----------
  function drawLeaf(sx, sy, dir, len, rise, pal) {
    // yaprak: iki kenar arasındaki alan, kenar = kontur
    var pts = [];
    for (var k = 0; k <= len; k++) {
      var u = k / len;
      var cx = sx + dir * k;
      var cy = sy - rise * (u * 1.6 - u * u * 0.9) * 1.0;
      var wd = Math.sin(u * Math.PI) * 2.4 + 0.4;
      pts.push([cx, cy, wd]);
    }
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      for (var o = -Math.ceil(p[2]); o <= Math.ceil(p[2]); o++) {
        var edge = Math.abs(o) >= p[2] - 0.4;
        var c = edge ? LEAF[3] : (o < 0 ? LEAF[0] : (o === 0 ? LEAF[1] : LEAF[2]));
        if (dir < 0 && !edge) c = o > 0 ? LEAF[0] : (o === 0 ? LEAF[1] : LEAF[2]);
        set(p[0], p[1] + o, pack(c));
      }
    }
  }

  function drawFlower(f, wind) {
    var sway = Math.sin(t * 1.1 + f.ph) * wind * 5;
    var top = f.base - f.h;
    var tx = 0, ty = 0;
    var stemPts = [];
    for (var s = 0; s <= f.h; s++) {
      var u = s / f.h;
      var curve = f.lean * f.h * u + sway * u * u + Math.sin(u * 3.2 + f.ph) * 1.4 * u;
      var x = Math.round(f.x + curve), y = f.base - s;
      stemPts.push([x, y, u]);
      set(x - 1, y, pack(LEAF[3]));
      set(x, y, pack(LEAF[1]));
      set(x + 1, y, pack(LEAF[2]));
      set(x + 2, y, pack(LEAF[3]));
      if (s === f.h) { tx = x + 0.5; ty = y; }
    }
    // yapraklar
    var la = stemPts[Math.round(f.h * f.leafA)], lb = stemPts[Math.round(f.h * f.leafB)];
    drawLeaf(la[0] - 1, la[1], -1, 22, 11 + wind * 0.5, LEAF);
    drawLeaf(lb[0] + 2, lb[1], 1, 19, 10 + wind * 0.5, LEAF);

    // çiçek başı
    var r = f.r, hh = Math.round(r * 2.5);
    var mask = {};
    var rows = [];
    for (var j = 0; j <= hh; j++) {
      var v = j / hh;
      var w = r * Math.pow(Math.sin(Math.PI * (0.12 + 0.8 * v)), 0.7);
      var lean = Math.sin(t * 1.1 + f.ph) * wind * 0.8 * v;
      rows.push({ y: ty - j, w: Math.max(1, Math.round(w)), cx: Math.round(tx + lean), v: v });
    }
    function inside(x, y) { return mask[x + ',' + y] === 1; }
    rows.forEach(function (rw) {
      for (var dx = -rw.w; dx <= rw.w; dx++) {
        // üst bölümde ortadaki girintiler (taç yaprak ayrımı)
        if (rw.v > 0.86 && Math.abs(dx) > rw.w * 0.28 && Math.abs(dx) < rw.w * 0.72) continue;
        mask[(rw.cx + dx) + ',' + rw.y] = 1;
      }
    });
    // taç yaprak uçları
    var top0 = rows[rows.length - 1];
    var tipL = Math.round(top0.w * 0.9), tipR = tipL;
    for (var k = 1; k <= 1; k++) { mask[(top0.cx - tipL) + ',' + (top0.y - k)] = 1; mask[(top0.cx + tipR) + ',' + (top0.y - k)] = 1; }
    for (var k2 = 1; k2 <= 2; k2++) mask[top0.cx + ',' + (top0.y - k2)] = 1;
    
    // boya
    for (var key in mask) {
      if (mask[key] !== 1) continue;
      var sp = key.split(',');
      var X = +sp[0], Y = +sp[1];
      var rw2 = null;
      for (var q = 0; q < rows.length; q++) if (rows[q].y === Y) { rw2 = rows[q]; break; }
      var cxr = rw2 ? rw2.cx : top0.cx, wr = rw2 ? rw2.w : tipL;
      var rel = (X - cxr) / Math.max(1, wr);
      var col;
      var edge = !inside(X - 1, Y) || !inside(X + 1, Y) || !inside(X, Y - 1) || !inside(X, Y + 1);
      if (edge) col = f.pal[3];
      else if (Math.abs(Math.abs(X - cxr) - Math.round(wr * 0.38)) === 0 && Y < ty - 1) col = f.pal[2];
      else if (rel < -0.38) col = f.pal[0];
      else if (rel > 0.38) col = f.pal[2];
      else col = f.pal[1];
      set(X, Y, pack(col));
    }
    // parlak nokta
    set(cxr0(rows), ty - Math.round(hh * 0.55), pack(f.pal[0]));
    function cxr0(rs) { var m = rs[Math.round(rs.length * 0.55)]; return m.cx - Math.round(m.w * 0.5); }
    // taç altı sap bağlantısı
    set(Math.round(tx), ty + 1, pack(LEAF[2]));
  }

  function drawPetals(th, wind) {
    for (var i = 0; i < state.petals.length; i++) {
      var p = state.petals[i];
      p.x += p.vx + wind * 0.08;
      p.y += p.vy;
      if (p.x > W + 4) p.x = -4;
      if (p.y > H + 4) { p.y = -4; }
      var wob = Math.sin(t * 2 + p.ph) * 2;
      var c = th === SKY.day ? [255, 140, 170] : [255, 170, 200];
      set(p.x + wob, p.y, pack(c));
      set(p.x + wob + 1, p.y, pack([c[0] - 60, c[1] - 60, c[2] - 40]));
    }
  }

  // ---------- çizim döngüsü ----------
  function render() {
    var th = SKY[el('time').value];
    var wind = +el('wind').value / 10;
    drawSky(th);
    drawHills(th);
    drawGround(th);
    drawBlades(th, 0, wind);
    drawBlades(th, 1, wind);
    state.flowers.forEach(function (f) { drawFlower(f, wind); });
    drawBlades(th, 2, wind);
    drawPetals(th, wind);
    ctx.putImageData(img, 0, 0);
  }

  function loop() {
    t += 0.03;
    render();
    requestAnimationFrame(loop);
  }

  function fit() {
    var avail = Math.min(window.innerWidth - 56, 1280);
    var scale = Math.max(1, Math.floor(avail / W));
    canvas.style.width = (W * scale) + 'px';
    canvas.style.height = (H * scale) + 'px';
  }

  // ---------- olaylar ----------
  el('count').addEventListener('input', function () { el('countOut').textContent = this.value; build(); });
  el('wind').addEventListener('input', function () { el('windOut').textContent = this.value; });
  el('palette').addEventListener('change', build);
  el('time').addEventListener('change', function () { if (reduce) render(); });
  el('seed').addEventListener('change', build);
  el('regen').addEventListener('click', function () {
    el('seed').value = Math.floor(Math.random() * 999999);
    build();
    if (reduce) render();
  });
  el('save').addEventListener('click', function () {
    render();
    canvas.toBlob(function (blob) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'pixel-laleler-' + state.seed + '.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    }, 'image/png');
  });
  window.addEventListener('resize', fit);

  build();
  fit();
  if (reduce) render(); else requestAnimationFrame(loop);
})();

// Pseudo-3D road (segments projected to the screen, drawn far-to-near) shared by the two
// racing games, plus hand-drawn scenery and vehicles. No image files: everything is canvas paths.
(function () {
  'use strict';
  var RZ = window.RZ;
  function poly(c, x1, y1, x2, y2, x3, y3, x4, y4, col) {
    c.fillStyle = col; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.lineTo(x4, y4); c.closePath(); c.fill();
  }
  function ell(c, x, y, rx, ry, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 6.3); c.fill(); }

  // ── scenery & vehicles. (x, y) = bottom centre on screen, u = pixels per world unit ──
  var P = (RZ.paint = {});
  P.palm = function (c, x, y, u) {
    var tx = x + 140 * u, ty = y - 1500 * u, i, a;
    c.lineCap = 'round'; c.strokeStyle = '#7a4f24'; c.lineWidth = Math.max(1, 110 * u);
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 260 * u, y - 700 * u, tx, ty); c.stroke();
    var ang = [-2.7, -2.1, -1.5, -0.9, -0.3, 0.2, 3.3];
    for (i = 0; i < ang.length; i++) {
      a = ang[i]; c.strokeStyle = i % 2 ? '#1c8f4d' : '#2bb564'; c.lineWidth = Math.max(1, 95 * u);
      c.beginPath(); c.moveTo(tx, ty);
      c.quadraticCurveTo(tx + Math.cos(a) * 420 * u, ty + Math.sin(a) * 420 * u - 160 * u, tx + Math.cos(a) * 760 * u, ty + Math.sin(a) * 380 * u + 240 * u);
      c.stroke();
    }
    ell(c, tx - 40 * u, ty + 40 * u, 60 * u, 60 * u, '#5a3716'); ell(c, tx + 60 * u, ty + 50 * u, 55 * u, 55 * u, '#5a3716');
  };
  P.rock = function (c, x, y, u) {
    c.fillStyle = '#7d808c'; c.beginPath(); c.moveTo(x - 330 * u, y); c.lineTo(x - 240 * u, y - 270 * u); c.lineTo(x - 30 * u, y - 400 * u);
    c.lineTo(x + 210 * u, y - 300 * u); c.lineTo(x + 340 * u, y); c.closePath(); c.fill();
    c.fillStyle = '#a4a7b3'; c.beginPath(); c.moveTo(x - 240 * u, y - 270 * u); c.lineTo(x - 30 * u, y - 400 * u); c.lineTo(x + 40 * u, y - 190 * u); c.closePath(); c.fill();
  };
  P.mesa = function (c, x, y, u) {
    c.fillStyle = '#9c4a22'; c.beginPath(); c.moveTo(x - 420 * u, y); c.lineTo(x - 300 * u, y - 620 * u); c.lineTo(x + 260 * u, y - 660 * u); c.lineTo(x + 430 * u, y); c.closePath(); c.fill();
    c.fillStyle = '#c4622c'; c.beginPath(); c.moveTo(x - 300 * u, y - 620 * u); c.lineTo(x + 260 * u, y - 660 * u); c.lineTo(x + 120 * u, y - 430 * u); c.lineTo(x - 200 * u, y - 400 * u); c.closePath(); c.fill();
  };
  P.cactus = function (c, x, y, u) {
    c.fillStyle = '#2f8f4e';
    RZ.rr(c, x - 80 * u, y - 950 * u, 160 * u, 950 * u, 80 * u); c.fill();
    RZ.rr(c, x - 330 * u, y - 640 * u, 110 * u, 300 * u, 55 * u); c.fill(); c.fillRect(x - 330 * u, y - 420 * u, 300 * u, 90 * u);
    RZ.rr(c, x + 220 * u, y - 800 * u, 110 * u, 340 * u, 55 * u); c.fill(); c.fillRect(x + 30 * u, y - 560 * u, 300 * u, 90 * u);
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x - 40 * u, y - 900 * u, 30 * u, 820 * u);
  };
  P.umbrella = function (c, x, y, u) {
    c.fillStyle = '#eee'; c.fillRect(x - 15 * u, y - 800 * u, 30 * u, 800 * u);
    var cols = ['#ff4d6d', '#fff', '#ff4d6d', '#fff', '#ff4d6d'], i;
    for (i = 0; i < 5; i++) {
      c.fillStyle = cols[i]; c.beginPath(); c.moveTo(x, y - 800 * u);
      c.arc(x, y - 780 * u, 470 * u, Math.PI + (i * Math.PI) / 5, Math.PI + ((i + 1) * Math.PI) / 5); c.closePath(); c.fill();
    }
  };
  P.pine = function (c, x, y, u) {
    c.fillStyle = '#5a3a1e'; c.fillRect(x - 50 * u, y - 300 * u, 100 * u, 300 * u);
    var i, w, top;
    for (i = 0; i < 3; i++) {
      w = (430 - i * 100) * u; top = y - (700 + i * 360) * u;
      c.fillStyle = ['#145a3a', '#187048', '#1d8656'][i];
      c.beginPath(); c.moveTo(x - w, top + 520 * u); c.lineTo(x, top); c.lineTo(x + w, top + 520 * u); c.closePath(); c.fill();
    }
  };
  P.post = function (c, x, y, u, col) {
    col = col || '#35f0ff';
    c.fillStyle = '#1b2440'; c.fillRect(x - 22 * u, y - 1150 * u, 44 * u, 1150 * u);
    if (u * 420 > 3) { c.fillStyle = RZ.rg(c, x, y - 1180 * u, 1, 420 * u, [col, 'rgba(0,0,0,0)']); c.globalAlpha = 0.55; c.beginPath(); c.arc(x, y - 1180 * u, 420 * u, 0, 6.3); c.fill(); c.globalAlpha = 1; }
    ell(c, x, y - 1180 * u, 80 * u, 80 * u, col);
  };
  P.sign = function (c, x, y, u) {
    c.fillStyle = '#3b3f52'; c.fillRect(x - 380 * u, y - 800 * u, 40 * u, 800 * u); c.fillRect(x + 340 * u, y - 800 * u, 40 * u, 800 * u);
    c.fillStyle = '#ffcf33'; RZ.rr(c, x - 480 * u, y - 1180 * u, 960 * u, 440 * u, 50 * u); c.fill();
    if (u * 300 > 7) { c.fillStyle = '#3a1d6e'; c.font = '900 ' + Math.round(300 * u) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ROZ', x, y - 950 * u); }
  };
  P.car = function (c, x, y, w, col, dark) {
    var h = w * 0.62;
    ell(c, x, y, w * 0.56, w * 0.09, 'rgba(0,0,0,.35)');
    c.fillStyle = '#14151b'; RZ.rr(c, x - w * 0.5, y - w * 0.24, w * 0.17, w * 0.24, w * 0.04); c.fill(); RZ.rr(c, x + w * 0.33, y - w * 0.24, w * 0.17, w * 0.24, w * 0.04); c.fill();
    c.fillStyle = dark; RZ.rr(c, x - w * 0.34, y - h, w * 0.68, h * 0.5, w * 0.11); c.fill();
    c.fillStyle = 'rgba(160,220,255,.85)'; RZ.rr(c, x - w * 0.27, y - h * 0.93, w * 0.54, h * 0.27, w * 0.07); c.fill();
    c.fillStyle = col; RZ.rr(c, x - w * 0.46, y - h * 0.66, w * 0.92, h * 0.5, w * 0.09); c.fill();
    c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(x - w * 0.4, y - h * 0.63, w * 0.8, h * 0.07);
    c.fillStyle = '#ff2a3c'; RZ.rr(c, x - w * 0.43, y - h * 0.5, w * 0.17, h * 0.13, w * 0.02); c.fill(); RZ.rr(c, x + w * 0.26, y - h * 0.5, w * 0.17, h * 0.13, w * 0.02); c.fill();
    c.fillStyle = '#20222b'; c.fillRect(x - w * 0.44, y - h * 0.24, w * 0.88, h * 0.09);
  };
  P.truck = function (c, x, y, w, col) {
    ell(c, x, y, w * 0.58, w * 0.09, 'rgba(0,0,0,.35)');
    c.fillStyle = '#14151b'; c.fillRect(x - w * 0.5, y - w * 0.2, w * 0.2, w * 0.2); c.fillRect(x + w * 0.3, y - w * 0.2, w * 0.2, w * 0.2);
    c.fillStyle = col; RZ.rr(c, x - w * 0.5, y - w * 1.1, w, w * 0.98, w * 0.05); c.fill();
    c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(x - w * 0.02, y - w * 1.06, w * 0.04, w * 0.9); c.fillRect(x - w * 0.46, y - w * 0.6, w * 0.92, w * 0.03);
    c.fillStyle = '#ff2a3c'; c.fillRect(x - w * 0.47, y - w * 0.2, w * 0.14, w * 0.06); c.fillRect(x + w * 0.33, y - w * 0.2, w * 0.14, w * 0.06);
    c.fillStyle = '#ffd54a'; c.fillRect(x - w * 0.47, y - w * 1.08, w * 0.94, w * 0.05);
  };
  P.buggy = function (c, x, y, w, steer, boost, t) {
    c.save(); c.translate(x, y + Math.sin(t * 34) * w * 0.008); c.rotate(steer * 0.07);
    ell(c, 0, 0, w * 0.62, w * 0.1, 'rgba(0,0,0,.4)');
    var i, fl;
    if (boost) for (i = -1; i <= 1; i += 2) {
      fl = w * (0.22 + Math.random() * 0.2);
      c.fillStyle = '#ff7a1a'; c.beginPath(); c.moveTo(i * w * 0.12 - w * 0.05, -w * 0.16); c.lineTo(i * w * 0.12, -w * 0.16 + fl); c.lineTo(i * w * 0.12 + w * 0.05, -w * 0.16); c.fill();
      c.fillStyle = '#fff3a0'; c.beginPath(); c.moveTo(i * w * 0.12 - w * 0.025, -w * 0.16); c.lineTo(i * w * 0.12, -w * 0.16 + fl * 0.6); c.lineTo(i * w * 0.12 + w * 0.025, -w * 0.16); c.fill();
    }
    for (i = -1; i <= 1; i += 2) { // chunky rear tyres with tread
      c.fillStyle = '#15161c'; RZ.rr(c, i * w * 0.38 - w * 0.13, -w * 0.44, w * 0.26, w * 0.44, w * 0.07); c.fill();
      c.fillStyle = '#2c2e38';
      for (var k = 0; k < 5; k++) c.fillRect(i * w * 0.38 - w * 0.11, -w * 0.42 + ((k + (t * 14) % 1) % 5) * w * 0.085, w * 0.22, w * 0.03);
    }
    c.fillStyle = RZ.lg(c, 0, -w * 0.54, 0, -w * 0.18, ['#ffb02e', '#ff6a13', '#d43d0a']);
    RZ.rr(c, -w * 0.3, -w * 0.54, w * 0.6, w * 0.36, w * 0.08); c.fill();
    c.fillStyle = '#23252e'; RZ.rr(c, -w * 0.15, -w * 0.34, w * 0.3, w * 0.15, w * 0.03); c.fill();
    c.fillStyle = '#ff2a3c'; c.fillRect(-w * 0.28, -w * 0.4, w * 0.09, w * 0.05); c.fillRect(w * 0.19, -w * 0.4, w * 0.09, w * 0.05);
    c.strokeStyle = '#2b2f3a'; c.lineWidth = w * 0.04; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(-w * 0.27, -w * 0.5); c.lineTo(-w * 0.2, -w * 0.86); c.lineTo(w * 0.2, -w * 0.86); c.lineTo(w * 0.27, -w * 0.5); c.stroke();
    ell(c, 0, -w * 0.68, w * 0.105, w * 0.105, '#f4f6fb'); c.fillStyle = '#ff3d5a'; c.fillRect(-w * 0.105, -w * 0.7, w * 0.21, w * 0.04);
    c.fillStyle = '#fff'; c.fillRect(-w * 0.08, -w * 0.5, w * 0.16, w * 0.08);
    c.fillStyle = '#1b1340'; c.font = '900 ' + Math.round(w * 0.07) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('7', 0, -w * 0.455);
    c.restore();
  };
  P.bike = function (c, x, y, w, lean, t, blink) {
    c.save(); c.translate(x, y); ell(c, 0, 0, w * 0.34, w * 0.07, 'rgba(0,0,0,.4)');
    c.rotate(lean * 0.4); if (blink) c.globalAlpha = 0.45;
    c.fillStyle = '#101116'; RZ.rr(c, -w * 0.1, -w * 0.52, w * 0.2, w * 0.52, w * 0.09); c.fill();
    c.fillStyle = '#2a2c36'; for (var k = 0; k < 5; k++) c.fillRect(-w * 0.08, -w * 0.5 + ((k + (t * 16) % 1) % 5) * w * 0.1, w * 0.16, w * 0.03);
    c.fillStyle = '#8a8f9e'; c.fillRect(-w * 0.3, -w * 0.44, w * 0.12, w * 0.07); c.fillRect(w * 0.18, -w * 0.44, w * 0.12, w * 0.07);
    c.fillStyle = RZ.lg(c, 0, -w * 0.8, 0, -w * 0.4, ['#ff4d6d', '#c9184a']); RZ.rr(c, -w * 0.2, -w * 0.78, w * 0.4, w * 0.36, w * 0.1); c.fill();
    c.fillStyle = '#ff2a3c'; RZ.rr(c, -w * 0.08, -w * 0.6, w * 0.16, w * 0.05, w * 0.02); c.fill();
    c.fillStyle = '#1f2937'; RZ.rr(c, -w * 0.25, -w * 1.24, w * 0.5, w * 0.56, w * 0.17); c.fill();
    c.fillStyle = '#35f0ff'; c.fillRect(-w * 0.03, -w * 1.2, w * 0.06, w * 0.48);
    c.strokeStyle = '#1f2937'; c.lineWidth = w * 0.11; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-w * 0.22, -w * 1.1); c.lineTo(-w * 0.36, -w * 0.84); c.moveTo(w * 0.22, -w * 1.1); c.lineTo(w * 0.36, -w * 0.84); c.stroke();
    ell(c, 0, -w * 1.36, w * 0.17, w * 0.17, '#ffd54a'); c.fillStyle = '#1b1340'; c.fillRect(-w * 0.17, -w * 1.4, w * 0.34, w * 0.05);
    c.restore();
  };

  // ── road ──
  RZ.Road = function (theme) {
    var R = { segs: [], SL: 200, RW: 2000, camH: 1500, depth: 0.84, dist: 110, theme: theme, len: 0, bgX: 0 };
    R.pz = R.camH * R.depth; // the player sits this far in front of the camera

    R.add = function (n, curve, hill) {
      var y0 = R.segs.length ? R.segs[R.segs.length - 1].y2 : 0, y1 = y0 + (hill || 0) * R.SL, i, a, b, idx;
      for (i = 0; i < n; i++) {
        a = i / n; b = (i + 1) / n; idx = R.segs.length;
        R.segs.push({
          i: idx, z: idx * R.SL, curve: (curve || 0) * Math.min(1, Math.min(a, 1 - a) * 4),
          y1: y0 + (y1 - y0) * (0.5 - Math.cos(a * Math.PI) / 2), y2: y0 + (y1 - y0) * (0.5 - Math.cos(b * Math.PI) / 2),
          dark: Math.floor(idx / 3) % 2, sprites: [], p1: {}, p2: {}, clip: 0, vis: false
        });
      }
    };
    R.close = function () { R.add(80, 0, -R.segs[R.segs.length - 1].y2 / R.SL); R.len = R.segs.length * R.SL; };
    R.at = function (z) { var n = R.segs.length; return R.segs[((Math.floor(z / R.SL) % n) + n) % n]; };
    R.decorate = function (names, every) {
      for (var i = 10; i < R.segs.length; i += every) {
        var side = Math.random() < 0.5 ? -1 : 1;
        R.segs[i].sprites.push({ o: side * (1.35 + Math.random() * 1.5), n: RZ.pick(names) });
        if (Math.random() < 0.4) R.segs[i].sprites.push({ o: -side * (1.4 + Math.random() * 2), n: RZ.pick(names) });
      }
    };

    R.bg = function (c, W, H, t) {
      var T = R.theme, HY = H * 0.42, i, x, l, y;
      c.fillStyle = RZ.lg(c, 0, 0, 0, HY + 10, T.sky); c.fillRect(0, 0, W, HY + 10);
      if (T.stars) for (i = 0; i < 60; i++) {
        c.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + i * 1.7));
        c.fillStyle = '#fff'; c.fillRect((i * 97.3) % W, (i * 53.7) % (HY * 0.85), 1.6, 1.6);
      }
      c.globalAlpha = 1;
      var sx = W * T.sun[0], sy = HY * T.sun[1], sr = W * T.sun[2];
      c.fillStyle = RZ.rg(c, sx, sy, sr * 0.6, sr * 3.4, [T.sun[4], 'rgba(255,255,255,0)']); c.beginPath(); c.arc(sx, sy, sr * 3.4, 0, 6.3); c.fill();
      ell(c, sx, sy, sr, sr, T.sun[3]);
      if (T.clouds) for (i = 0; i < 5; i++) {
        x = ((i * 190 + t * 6 - R.bgX * 0.2) % (W + 240) + W + 240) % (W + 240) - 120; y = HY * (0.18 + (i % 3) * 0.16);
        c.fillStyle = 'rgba(255,255,255,.8)'; ell(c, x, y, 46, 15, c.fillStyle); ell(c, x + 26, y - 9, 30, 15, c.fillStyle); ell(c, x - 24, y - 6, 24, 12, c.fillStyle);
      }
      for (l = 0; l < T.hills.length; l++) { // parallax silhouettes
        var hl = T.hills[l], off = R.bgX * hl[2];
        c.fillStyle = hl[0]; c.beginPath(); c.moveTo(0, HY + 4);
        for (x = 0; x <= W + 8; x += 8) {
          var q = (x + off) * hl[3];
          y = HY - hl[1] * H * (0.45 + 0.3 * Math.sin(q) + 0.18 * Math.sin(q * 2.3 + l) + 0.07 * Math.sin(q * 5.1));
          if (T.city && l === T.hills.length - 1) y = HY - hl[1] * H * (0.3 + 0.7 * Math.abs(Math.sin(Math.floor((x + off) / 26) * 12.9898)));
          c.lineTo(x, y);
        }
        c.lineTo(W, HY + 4); c.closePath(); c.fill();
      }
      if (T.sea) { c.fillStyle = RZ.lg(c, 0, HY - H * 0.035, 0, HY + 4, T.sea); c.fillRect(0, HY - H * 0.035, W, H * 0.035 + 4); }
      c.fillStyle = T.fog; c.fillRect(0, HY, W, H - HY);
    };

    function proj(p, y, z, camX, camY, camZ, W, HY, VS) {
      p.cz = z - camZ; p.sc = R.depth / p.cz;
      p.sx = W / 2 - p.sc * camX * W / 2; p.sy = Math.round(HY - p.sc * (y - camY) * VS); p.sw = p.sc * R.RW * W / 2;
    }

    // pos = camera z, px = player x (-1..1 = on the road). ents: [{z, o, draw(c, x, y, u)}]
    R.render = function (c, W, H, pos, px, ents) {
      var T = R.theme, HY = H * 0.42, VS = H * 0.58, n = R.segs.length, base = R.at(pos), pct = (pos % R.SL) / R.SL;
      var camY = base.y1 + (base.y2 - base.y1) * pct + R.camH, maxy = H, x = 0, dx = -(base.curve * pct), i, j, s, camZ, list = [], bins = {}, e, k;
      for (i = 0; i < ents.length; i++) { k = R.at(ents[i].z).i; (bins[k] = bins[k] || []).push(ents[i]); }
      for (i = 0; i < R.dist; i++) {
        s = R.segs[(base.i + i) % n]; camZ = pos - (s.i < base.i ? R.len : 0);
        proj(s.p1, s.y1, s.z, px * R.RW - x, camY, camZ, W, HY, VS);
        proj(s.p2, s.y2, s.z + R.SL, px * R.RW - x - dx, camY, camZ, W, HY, VS);
        x += dx; dx += s.curve; s.clip = maxy; s.vis = false; list.push(s);
        if (s.p1.cz <= R.depth || s.p2.sy >= s.p1.sy || s.p2.sy >= maxy) continue;
        s.vis = true;
        var a = s.p1, b = s.p2, r1 = a.sw * 0.13, r2 = b.sw * 0.13;
        c.fillStyle = s.dark ? T.g2 : T.g1; c.fillRect(0, b.sy, W, a.sy - b.sy);
        poly(c, a.sx - a.sw - r1, a.sy, a.sx - a.sw, a.sy, b.sx - b.sw, b.sy, b.sx - b.sw - r2, b.sy, s.dark ? T.rum2 : T.rum1);
        poly(c, a.sx + a.sw + r1, a.sy, a.sx + a.sw, a.sy, b.sx + b.sw, b.sy, b.sx + b.sw + r2, b.sy, s.dark ? T.rum2 : T.rum1);
        poly(c, a.sx - a.sw, a.sy, a.sx + a.sw, a.sy, b.sx + b.sw, b.sy, b.sx - b.sw, b.sy, s.finish ? (s.dark ? '#fff' : '#222') : s.dark ? T.r2 : T.r1);
        if (!s.dark && !s.finish) for (j = -1; j <= 1; j += 2) {
          var l1 = a.sw * 0.02, l2 = b.sw * 0.02, o1 = a.sx + j * a.sw / 3, o2 = b.sx + j * b.sw / 3;
          poly(c, o1 - l1, a.sy, o1 + l1, a.sy, o2 + l2, b.sy, o2 - l2, b.sy, T.lane);
        }
        if (s.pad !== undefined) { // boost pad: glowing chevron strip
          var pw1 = a.sw * 0.22, pw2 = b.sw * 0.22, c1 = a.sx + s.pad * a.sw, c2 = b.sx + s.pad * b.sw;
          poly(c, c1 - pw1, a.sy, c1 + pw1, a.sy, c2 + pw2, b.sy, c2 - pw2, b.sy, s.dark ? '#19e6ff' : '#b8fbff');
        }
        if (i > R.dist * 0.5) { c.globalAlpha = Math.min(0.92, ((i / R.dist) - 0.5) * 2); c.fillStyle = T.fog; c.fillRect(0, b.sy, W, a.sy - b.sy); c.globalAlpha = 1; }
        maxy = b.sy;
      }
      for (i = list.length - 1; i >= 0; i--) { // sprites and vehicles, far to near
        s = list[i];
        var has = s.sprites.length || bins[s.i];
        if (!has || s.p1.cz <= R.depth) continue;
        c.save(); c.beginPath(); c.rect(0, 0, W, s.clip); c.clip();
        var u1 = s.p1.sc * W / 2;
        for (j = 0; j < s.sprites.length; j++) {
          var sp = s.sprites[j], X = s.p1.sx + sp.o * s.p1.sw;
          if (X > -300 * 1 && X < W + 300 && u1 * 1500 > 2) P[sp.n](c, X, s.p1.sy, u1, T.accent);
        }
        if (bins[s.i]) for (j = 0; j < bins[s.i].length; j++) {
          e = bins[s.i][j]; k = RZ.clamp((e.z - s.z) / R.SL, 0, 1);
          var sc = RZ.lerp(s.p1.sc, s.p2.sc, k);
          e.draw(c, RZ.lerp(s.p1.sx, s.p2.sx, k) + e.o * RZ.lerp(s.p1.sw, s.p2.sw, k), RZ.lerp(s.p1.sy, s.p2.sy, k), sc * W / 2);
        }
        c.restore();
      }
    };
    return R;
  };

  // signed distance from a to b along a looping track (positive = b is ahead)
  RZ.gap = function (a, b, len) { var d = (b - a) % len; if (d > len / 2) d -= len; if (d < -len / 2) d += len; return d; };

  RZ.ROAD_THEMES = {
    'coral-coast': { sky: ['#1e9bff', '#7fd4ff', '#d8f4ff'], sun: [0.74, 0.3, 0.07, '#fff8d0', 'rgba(255,244,190,.55)'], clouds: true, fog: '#e9d8a2',
      g1: '#f3d98f', g2: '#eccd7c', r1: '#74747c', r2: '#6c6c74', rum1: '#ff4d4d', rum2: '#ffffff', lane: '#f5f5f5',
      hills: [['#7fb7d9', 0.1, 0.25, 0.012], ['#3f9c7a', 0.06, 0.5, 0.02]], sea: ['#1fa5c9', '#5fe0e6'], props: ['palm', 'palm', 'umbrella', 'rock', 'sign'], accent: '#35f0ff' },
    'ember-canyon': { sky: ['#3b1d5e', '#e2543c', '#ffc66b'], sun: [0.5, 0.86, 0.13, '#fff1b8', 'rgba(255,190,90,.6)'], fog: '#d98a54',
      g1: '#cf7440', g2: '#c26535', r1: '#5d5560', r2: '#565059', rum1: '#ffd54a', rum2: '#3a2a35', lane: '#ffe7b0',
      hills: [['#8a3b3b', 0.16, 0.2, 0.01], ['#6a2a33', 0.1, 0.45, 0.021]], props: ['cactus', 'mesa', 'rock', 'cactus', 'sign'], accent: '#ffd54a' },
    'midnight-bay': { sky: ['#040720', '#1b1454', '#51308a'], sun: [0.24, 0.26, 0.055, '#f4f1ff', 'rgba(200,190,255,.4)'], stars: true, city: true, fog: '#1a1f4a',
      g1: '#122347', g2: '#0e1d3d', r1: '#2b2f47', r2: '#262a40', rum1: '#35f0ff', rum2: '#ff3df0', lane: '#cfd6ff',
      hills: [['#241a5c', 0.12, 0.2, 0.011], ['#0c1030', 0.13, 0.5, 0.02]], props: ['post', 'post', 'palm', 'sign'], accent: '#ff3df0' },
    'pine-pass': { sky: ['#16324f', '#3f7f93', '#ffc7a6'], sun: [0.3, 0.8, 0.09, '#ffe9c4', 'rgba(255,200,150,.5)'], clouds: true, fog: '#9fc3b4',
      g1: '#3f9b58', g2: '#378d4f', r1: '#4b4f5c', r2: '#454954', rum1: '#ffffff', rum2: '#d83a3a', lane: '#ffd54a',
      hills: [['#5f8fa8', 0.2, 0.2, 0.009], ['#2f6b62', 0.12, 0.45, 0.019]], props: ['pine', 'pine', 'pine', 'rock', 'sign'], accent: '#ffd54a' }
  };
})();

// 3D toolkit for the mini games (three.js / WebGL), drawn on canvas #g underneath the 2D
// overlay canvas that the engine uses for popups and particles.
// Everything is low-poly geometry with vertex colours: no textures or model files to download.
// If WebGL is not available RZ3.ok stays false and the 2D version of the game runs instead.
(function () {
  'use strict';
  var RZ = window.RZ, T = window.THREE, RZ3 = (window.RZ3 = { ok: false });
  if (!T) return;
  var renderer;
  try { renderer = new T.WebGLRenderer({ canvas: document.getElementById('g'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { return; }
  if (!renderer || !renderer.getContext()) return;
  RZ3.ok = true;

  var scene = (RZ3.scene = new T.Scene()), cam = (RZ3.cam = new T.PerspectiveCamera(60, 1, 0.1, 500));
  var cache = {}, v3 = new T.Vector3(), m4 = new T.Matrix4(), quat = new T.Quaternion(), eul = new T.Euler(), pv = new T.Vector3(), sv = new T.Vector3(), col = new T.Color();
  RZ3.M = {
    vc: new T.MeshLambertMaterial({ vertexColors: true }),                       // lit, vertex colours
    glow: new T.MeshBasicMaterial({ vertexColors: true }),                       // unlit (lights, lasers)
    far: new T.MeshBasicMaterial({ vertexColors: true, fog: false })             // skyline, ignores fog
  };

  function size() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    cam.aspect = window.innerWidth / Math.max(1, window.innerHeight); cam.updateProjectionMatrix();
  }
  window.addEventListener('resize', size); size();

  // ── geometry helpers: a part is { g, c, p, r, s } = geometry, colour, position, rotation, scale ──
  RZ3.B = function (w, h, d, c, p, r) { return { g: new T.BoxGeometry(w, h, d), c: c, p: p, r: r }; };
  RZ3.C = function (rt, rb, h, c, p, r, seg) { return { g: new T.CylinderGeometry(rt, rb, h, seg || 8), c: c, p: p, r: r }; };
  RZ3.S = function (rad, c, p, s, seg) { return { g: new T.SphereGeometry(rad, seg || 8, (seg || 8) - 2), c: c, p: p, s: s }; };
  RZ3.I = function (rad, c, p, s) { return { g: new T.IcosahedronGeometry(rad, 0), c: c, p: p, s: s }; };
  /** Merge parts into one flat-shaded geometry with vertex colours (one draw call per object). */
  RZ3.geo = function (parts) {
    var pos = [], cols = [], i, j;
    for (i = 0; i < parts.length; i++) {
      var p = parts[i], g = p.g.index ? p.g.toNonIndexed() : p.g.clone();
      eul.set.apply(eul, p.r || [0, 0, 0]); quat.setFromEuler(eul); pv.set.apply(pv, p.p || [0, 0, 0]); sv.set.apply(sv, p.s || [1, 1, 1]);
      g.applyMatrix4(m4.compose(pv, quat, sv)); col.set(p.c);
      var a = g.attributes.position.array;
      for (j = 0; j < a.length; j++) pos.push(a[j]);
      for (j = 0; j < a.length / 3; j++) cols.push(col.r, col.g, col.b);
      g.dispose(); p.g.dispose();
    }
    var out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    out.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    out.computeVertexNormals();
    return out;
  };
  RZ3.mesh = function (geo, mat) { return new T.Mesh(geo, mat || RZ3.M.vc); };
  RZ3.add = function (o) { scene.add(o); return o; };
  RZ3.remove = function (o) { if (!o) return; scene.remove(o); if (o.geometry && !o.geometry.keep) o.geometry.dispose(); };

  // ── models (cached). All sit on the ground at y = 0 and face -Z ──
  var B = RZ3.B, C = RZ3.C, S = RZ3.S, I = RZ3.I, HP = Math.PI / 2;
  function wheels(parts, x, z, r, w, c) {
    for (var i = -1; i <= 1; i += 2) for (var j = -1; j <= 1; j += 2) {
      parts.push(C(r, r, w, c || '#17181d', [i * x, r, j * z], [0, 0, HP], 10));
      parts.push(C(r * 0.45, r * 0.45, w + 0.04, '#9aa3b5', [i * x, r, j * z], [0, 0, HP], 6));
    }
  }
  var MODELS = {
    car: function (c, d) {
      var p = [B(1.9, 0.62, 4.2, c, [0, 0.62, 0]), B(1.62, 0.56, 2.1, d, [0, 1.2, 0.25]), B(1.66, 0.34, 1.9, '#9fdcff', [0, 1.22, 0.25]),
        B(1.5, 0.3, 0.06, '#bfe8ff', [0, 1.2, -0.82]), B(0.42, 0.16, 0.06, '#ff2a3c', [-0.62, 0.72, 2.11]), B(0.42, 0.16, 0.06, '#ff2a3c', [0.62, 0.72, 2.11]),
        B(0.4, 0.14, 0.06, '#fff6c9', [-0.64, 0.7, -2.11]), B(0.4, 0.14, 0.06, '#fff6c9', [0.64, 0.7, -2.11]), B(1.94, 0.2, 4.24, '#20222b', [0, 0.36, 0])];
      wheels(p, 0.93, 1.35, 0.38, 0.3); return p;
    },
    truck: function (c) {
      var p = [B(2.3, 2.5, 5.2, c, [0, 1.95, 0.8]), B(2.2, 1.7, 1.7, '#3b6bff', [0, 1.5, -2.7]), B(2.0, 0.6, 0.06, '#9fdcff', [0, 1.9, -3.56]),
        B(2.34, 0.12, 5.24, '#ffd54a', [0, 3.14, 0.8]), B(0.5, 0.2, 0.06, '#ff2a3c', [-0.8, 0.85, 3.41]), B(0.5, 0.2, 0.06, '#ff2a3c', [0.8, 0.85, 3.41]), B(2.3, 0.3, 7, '#20222b', [0, 0.55, 0])];
      wheels(p, 1.08, 2.3, 0.46, 0.36); return p;
    },
    buggy: function () {
      var p = [B(1.3, 0.34, 3.0, '#ff7a1a', [0, 0.72, 0]), B(1.05, 0.3, 1.1, '#ffb02e', [0, 0.86, -1.2], [0.28, 0, 0]), B(0.9, 0.5, 0.9, '#23252e', [0, 0.98, 1.05]),
        C(0.09, 0.09, 0.5, '#8a8f9e', [-0.3, 1.0, 1.6], [HP, 0, 0], 6), C(0.09, 0.09, 0.5, '#8a8f9e', [0.3, 1.0, 1.6], [HP, 0, 0], 6),
        B(0.07, 1.0, 0.07, '#2b2f3a', [-0.6, 1.35, 0.5]), B(0.07, 1.0, 0.07, '#2b2f3a', [0.6, 1.35, 0.5]), B(0.07, 0.9, 0.07, '#2b2f3a', [-0.6, 1.3, -0.5], [-0.3, 0, 0]),
        B(0.07, 0.9, 0.07, '#2b2f3a', [0.6, 1.3, -0.5], [-0.3, 0, 0]), B(1.27, 0.07, 0.07, '#2b2f3a', [0, 1.85, 0.5]), B(0.07, 0.07, 1.1, '#2b2f3a', [-0.6, 1.8, 0]), B(0.07, 0.07, 1.1, '#2b2f3a', [0.6, 1.8, 0]),
        S(0.27, '#f4f6fb', [0, 1.42, 0.05]), B(0.5, 0.1, 0.3, '#ff3d5a', [0, 1.44, 0.0]), B(0.6, 0.55, 0.3, '#3b6bff', [0, 1.0, 0.15]),
        B(1.5, 0.06, 0.4, '#ff3d5a', [0, 1.5, 1.6]), B(0.3, 0.12, 0.05, '#ff2a3c', [-0.45, 0.8, 1.52]), B(0.3, 0.12, 0.05, '#ff2a3c', [0.45, 0.8, 1.52])];
      wheels(p, 0.95, 1.15, 0.56, 0.5); return p;
    },
    bike: function () {
      return [C(0.42, 0.42, 0.18, '#15161c', [0, 0.42, 0.85], [0, 0, HP], 12), C(0.42, 0.42, 0.16, '#15161c', [0, 0.42, -0.85], [0, 0, HP], 12),
        B(0.34, 0.46, 1.5, '#e11d48', [0, 0.78, 0]), B(0.3, 0.2, 0.7, '#1b1e28', [0, 1.02, 0.45]), B(0.36, 0.36, 0.5, '#ff4d6d', [0, 0.95, -0.55], [0.3, 0, 0]),
        B(0.7, 0.05, 0.06, '#8a8f9e', [0, 1.22, -0.62]), C(0.07, 0.07, 0.7, '#8a8f9e', [0.22, 0.5, 0.75], [HP, 0, 0], 6), B(0.2, 0.1, 0.05, '#ff2a3c', [0, 0.95, 0.96]),
        B(0.56, 0.7, 0.4, '#1f2937', [0, 1.5, 0.12], [-0.42, 0, 0]), B(0.08, 0.66, 0.05, '#35f0ff', [0, 1.52, 0.33], [-0.42, 0, 0]),
        B(0.14, 0.14, 0.62, '#1f2937', [-0.33, 1.42, -0.32], [0.5, 0, 0]), B(0.14, 0.14, 0.62, '#1f2937', [0.33, 1.42, -0.32], [0.5, 0, 0]),
        B(0.17, 0.5, 0.2, '#111827', [-0.24, 0.92, 0.22], [0.5, 0, 0]), B(0.17, 0.5, 0.2, '#111827', [0.24, 0.92, 0.22], [0.5, 0, 0]),
        S(0.25, '#ffd54a', [0, 1.98, -0.12]), B(0.4, 0.12, 0.2, '#1b1340', [0, 1.98, -0.3])];
    },
    palm: function () {
      var p = [C(0.16, 0.24, 2.4, '#7a4f24', [0.15, 1.2, 0], [0, 0, -0.12], 6), C(0.12, 0.16, 2.4, '#8a5a2b', [0.52, 3.5, 0], [0, 0, -0.2], 6), S(0.2, '#5a3716', [0.7, 4.55, 0.15]), S(0.2, '#5a3716', [0.85, 4.5, -0.15])], i, a;
      for (i = 0; i < 7; i++) { a = (i / 7) * 6.283; p.push({ g: new T.ConeGeometry(0.42, 2.6, 4), c: i % 2 ? '#1c8f4d' : '#2bb564', p: [0.78 + Math.cos(a) * 1.1, 4.5, Math.sin(a) * 1.1], r: [Math.sin(a) * 1.9, 0, -Math.cos(a) * 1.9], s: [1, 1, 0.35] }); }
      return p;
    },
    pine: function () {
      return [C(0.2, 0.26, 1.2, '#5a3a1e', [0, 0.6, 0], null, 6), { g: new T.ConeGeometry(1.7, 2.4, 7), c: '#145a3a', p: [0, 2.1, 0] }, { g: new T.ConeGeometry(1.3, 2.1, 7), c: '#187048', p: [0, 3.4, 0] }, { g: new T.ConeGeometry(0.9, 1.8, 7), c: '#1d8656', p: [0, 4.6, 0] }];
    },
    rock: function () { return [I(1, '#8d8f98', [0, 0.5, 0], [1.3, 0.8, 1]), I(0.6, '#a4a7b3', [0.9, 0.3, 0.4], [1, 0.8, 1])]; },
    mesa: function () { return [C(2.2, 3.2, 3.4, '#9c4a22', [0, 1.7, 0], null, 7), C(1.5, 2.2, 1.2, '#c4622c', [0.3, 4.0, 0], null, 7)]; },
    cactus: function () {
      return [C(0.3, 0.34, 3.2, '#2f8f4e', [0, 1.6, 0], null, 7), C(0.2, 0.2, 1.2, '#2f8f4e', [-0.75, 2.2, 0], null, 6), C(0.2, 0.2, 0.7, '#2f8f4e', [-0.4, 1.7, 0], [0, 0, HP], 6),
        C(0.2, 0.2, 1.4, '#37a35a', [0.8, 2.6, 0], null, 6), C(0.2, 0.2, 0.7, '#37a35a', [0.42, 2.0, 0], [0, 0, HP], 6)];
    },
    umbrella: function () {
      var p = [C(0.05, 0.05, 2.6, '#eeeeee', [0, 1.3, 0], null, 5), B(1.8, 0.1, 0.7, '#35c2ff', [1.2, 0.35, 0.3])], i;
      for (i = 0; i < 8; i++) p.push({ g: new T.ConeGeometry(1.7, 0.7, 8, 1, true, (i / 8) * 6.283, 0.7854), c: i % 2 ? '#ffffff' : '#ff4d6d', p: [0, 2.6, 0] });
      return p;
    },
    post: function (c) { return [C(0.07, 0.09, 4.2, '#1b2440', [0, 2.1, 0], null, 5), B(1.3, 0.1, 0.1, '#1b2440', [0.55, 4.2, 0]), S(0.28, c || '#35f0ff', [1.15, 4.1, 0])]; },
    sign: function () { return [B(0.14, 2.6, 0.14, '#3b3f52', [-1.4, 1.3, 0]), B(0.14, 2.6, 0.14, '#3b3f52', [1.4, 1.3, 0]), B(3.6, 1.5, 0.14, '#ffcf33', [0, 3.2, 0]), B(3.0, 0.3, 0.16, '#3a1d6e', [0, 3.35, 0]), B(2.0, 0.3, 0.16, '#3a1d6e', [0, 2.85, 0])]; },
    coin: function () { return [C(0.7, 0.7, 0.14, '#ffcf33', [0, 0, 0], [HP, 0, 0], 14), C(0.5, 0.5, 0.17, '#fff3b0', [0, 0, 0], [HP, 0, 0], 14)]; }
  };
  /** Cached geometry for a named model, e.g. RZ3.model('car', '#f00', '#900'). */
  RZ3.model = function (name, a, b) {
    var key = name + '|' + (a || '') + '|' + (b || '');
    if (!cache[key]) { cache[key] = RZ3.geo(MODELS[name](a, b)); cache[key].keep = true; }
    return cache[key];
  };
  RZ3.coin = function () { return RZ3.mesh(RZ3.model('coin'), RZ3.M.glow); };

  // ── scene setup ──
  var skyTex = null;
  RZ3.sky = function (stops) {
    var c = document.createElement('canvas'); c.width = 4; c.height = 256;
    var x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256), i;
    for (i = 0; i < stops.length; i++) g.addColorStop(i / (stops.length - 1), stops[i]);
    x.fillStyle = g; x.fillRect(0, 0, 4, 256);
    if (skyTex) skyTex.dispose();
    skyTex = new T.CanvasTexture(c); scene.background = skyTex;
  };
  /** Clear the scene and set sky, fog and lights. o = { sky:[..], fog:[color, near, far], fov, night, far } */
  RZ3.reset = function (o) {
    o = o || {};
    for (var i = scene.children.length - 1; i >= 0; i--) {
      var ch = scene.children[i]; scene.remove(ch);
      ch.traverse(function (n) { if (n.geometry && !n.geometry.keep) n.geometry.dispose(); if (n.material && n.material.own) { if (n.material.map) n.material.map.dispose(); n.material.dispose(); } });
    }
    RZ3.sky(o.sky || ['#1e9bff', '#d8f4ff']);
    scene.fog = o.fog ? new T.Fog(o.fog[0], o.fog[1], o.fog[2]) : null;
    cam.fov = o.fov || 60; cam.far = o.far || 500; cam.updateProjectionMatrix();
    scene.add(new T.HemisphereLight(o.night ? '#8fa0ff' : '#ffffff', o.night ? '#1a1640' : '#8a7a66', o.night ? 0.72 : 0.68));
    var d = new T.DirectionalLight(o.night ? '#b9c4ff' : '#fff4dc', o.night ? 0.42 : 0.5); d.position.set(0.5, 1, 0.35); scene.add(d);
  };
  /** Texture drawn with canvas 2D: paint(ctx, w, h). */
  RZ3.tex = function (w, h, paint) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
    return new T.CanvasTexture(c);
  };
  RZ3.own = function (mat) { mat.own = true; return mat; }; // material created per play; disposed on reset
  /** World position -> CSS pixel position on screen (for popups and particles). */
  RZ3.screen = function (x, y, z) {
    v3.set(x, y, z).project(cam);
    return { x: (v3.x * 0.5 + 0.5) * RZ.W, y: (-v3.y * 0.5 + 0.5) * RZ.H, behind: v3.z > 1 };
  };
  /** Half-width of the view (world units) at a distance in front of the camera. */
  RZ3.halfWidth = function (dist) { return Math.tan((cam.fov * Math.PI) / 360) * dist * cam.aspect; };
  RZ3.render = function (sx, sy) {
    if (sx || sy) { cam.position.x += sx * 0.012; cam.position.y -= sy * 0.012; }
    renderer.render(scene, cam);
    if (sx || sy) { cam.position.x -= sx * 0.012; cam.position.y += sy * 0.012; }
  };

  // ── race track: a ribbon that follows a list of [length, curve, hill] sections ──
  // One unit = one metre. s = distance along the track, o = sideways offset in road half-widths.
  RZ3.Track = function (layout, th, repeat, pads) {
    var HW = 6, STEP = 2.5, pts = [], x = 0, y = 0, z = 0, h = 0, rep, i, k, a, cu;
    for (rep = 0; rep < (repeat || 1); rep++) for (i = 0; i < layout.length; i++) {
      var n = layout[i][0], y0 = y, y1 = y + (layout[i][2] || 0) * 0.55;
      for (k = 0; k < n; k += STEP) {
        a = k / n; cu = (layout[i][1] || 0) * Math.min(1, Math.min(a, 1 - a) * 4);
        y = y0 + (y1 - y0) * (0.5 - Math.cos(a * Math.PI) / 2);
        pts.push({ x: x, y: y, z: z, h: h, c: cu });
        h += cu * 0.0015 * STEP; x += Math.sin(h) * STEP; z -= Math.cos(h) * STEP;
      }
      y = y1;
    }
    for (k = 0; k < 120; k += STEP) { pts.push({ x: x, y: y, z: z, h: h, c: 0 }); x += Math.sin(h) * STEP; z -= Math.cos(h) * STEP; } // run-off after the finish
    var Tk = { HW: HW, len: (pts.length - 49) * STEP, group: new T.Group() };
    Tk.at = function (s) {
      var f = RZ.clamp(s / STEP, 0, pts.length - 1.001), i0 = Math.floor(f), t = f - i0, p = pts[i0], q = pts[i0 + 1];
      return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t, h: p.h + (q.h - p.h) * t, c: p.c };
    };
    /** Put an object on the track at distance s, sideways offset in metres. */
    Tk.place = function (obj, s, off, lift) {
      var p = Tk.at(s);
      obj.position.set(p.x + Math.cos(p.h) * off, p.y + (lift || 0), p.z + Math.sin(p.h) * off); obj.rotation.y = -p.h;
      return p;
    };
    var padAt = {};
    (pads || []).forEach(function (pd) { for (var q = Math.floor(pd.s / STEP); q < (pd.s + pd.len) / STEP; q++) padAt[q] = pd.o; });
    // build the ribbon in chunks so far-away chunks are culled
    var CH = 40, c1 = new T.Color(), c2 = new T.Color();
    for (var st = 0; st < pts.length - 1; st += CH) {
      var pos = [], cols = [];
      var quad = function (p, q, l0, l1, yy, color) { // strip between sideways offsets l0..l1 from point p to q
        var px = Math.cos(p.h), pz = Math.sin(p.h), qx = Math.cos(q.h), qz = Math.sin(q.h);
        var A = [p.x + px * l0, p.y + yy, p.z + pz * l0], Bq = [p.x + px * l1, p.y + yy, p.z + pz * l1], Cq = [q.x + qx * l1, q.y + yy, q.z + qz * l1], D = [q.x + qx * l0, q.y + yy, q.z + qz * l0];
        pos.push(A[0], A[1], A[2], Bq[0], Bq[1], Bq[2], Cq[0], Cq[1], Cq[2], A[0], A[1], A[2], Cq[0], Cq[1], Cq[2], D[0], D[1], D[2]);
        c1.set(color); for (var w = 0; w < 6; w++) cols.push(c1.r, c1.g, c1.b);
      };
      for (i = st; i < Math.min(st + CH, pts.length - 1); i++) {
        var p = pts[i], q = pts[i + 1], dark = Math.floor(i / 3) % 2, fin = i < 3 || Math.abs(i * STEP - Tk.len) < STEP * 2;
        quad(p, q, -HW, HW, 0, fin ? (dark ? '#ffffff' : '#222222') : dark ? th.r2 : th.r1);
        quad(p, q, -HW - 0.9, -HW, 0.01, dark ? th.rum2 : th.rum1); quad(p, q, HW, HW + 0.9, 0.01, dark ? th.rum2 : th.rum1);
        quad(p, q, -170, -HW - 0.9, -0.02, dark ? th.g2 : th.g1); quad(p, q, HW + 0.9, 170, -0.02, dark ? th.g2 : th.g1);
        if (!dark && !fin) { quad(p, q, -HW / 3 - 0.1, -HW / 3 + 0.1, 0.02, th.lane); quad(p, q, HW / 3 - 0.1, HW / 3 + 0.1, 0.02, th.lane); }
        if (padAt[i] !== undefined) quad(p, q, padAt[i] * HW - 1.25, padAt[i] * HW + 1.25, 0.03, dark ? '#19e6ff' : '#6ff2ff');
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
      g.computeVertexNormals(); g.computeBoundingSphere();
      Tk.group.add(new T.Mesh(g, RZ3.M.vc));
    }
    scene.add(Tk.group);
    // roadside props
    Tk.decorate = function (names, every) {
      for (var s = 25; s < Tk.len + 100; s += every) for (var side = -1; side <= 1; side += 2) {
        if (Math.random() < 0.3) continue;
        var m = RZ3.mesh(RZ3.model(RZ.pick(names), th.accent)), sc = RZ.rnd(0.85, 1.5);
        Tk.place(m, s + RZ.rnd(0, every), side * (HW + 3.5 + Math.random() * 22)); m.scale.set(sc, sc, sc); m.rotation.y += Math.random() * 6;
        Tk.group.add(m);
      }
    };
    // distant skyline + sun that follow the camera
    var sky = new T.Group(), parts = [], n2 = 26;
    for (i = 0; i < n2; i++) {
      a = (i / n2) * 6.283; var hh = 30 + ((i * 37) % 50), rr = 330 + ((i * 53) % 60);
      parts.push({ g: new T.ConeGeometry(60 + ((i * 29) % 50), hh, th.city ? 4 : 6), c: th.hills[i % 2][0], p: [Math.cos(a) * rr, hh / 2 - 6, Math.sin(a) * rr], s: th.city ? [0.4, 2.4, 0.4] : [1, 1, 1] });
    }
    sky.add(RZ3.mesh(RZ3.geo(parts), RZ3.M.far));
    var sun = new T.Mesh(new T.CircleGeometry(15, 24), RZ3.own(new T.MeshBasicMaterial({ color: th.sun[3], fog: false })));
    sun.position.set(-95, 150 - th.sun[1] * 95, -380); sun.lookAt(0, 0, 0); sky.add(sun);
    var halo = new T.Mesh(new T.CircleGeometry(38, 24), RZ3.own(new T.MeshBasicMaterial({ color: th.sun[3], fog: false, transparent: true, opacity: 0.22 })));
    halo.position.copy(sun.position).multiplyScalar(1.01); halo.lookAt(0, 0, 0); sky.add(halo);
    scene.add(sky);
    /** Chase camera behind distance s / sideways offset (metres). */
    Tk.chase = function (s, off, back, up) {
      var p = Tk.at(s), f = Tk.at(s + 16), b = Tk.at(Math.max(0, s - back));
      cam.position.set(b.x + Math.cos(b.h) * off * 0.94, Math.max(b.y, p.y) + up, b.z + Math.sin(b.h) * off * 0.94);
      cam.lookAt(f.x + Math.cos(f.h) * off * 0.9, f.y + 1.1, f.z + Math.sin(f.h) * off * 0.9); // keep the vehicle centred on a narrow phone screen
      sky.position.set(cam.position.x, cam.position.y - up - 4, cam.position.z);
    };
    return Tk;
  };
})();

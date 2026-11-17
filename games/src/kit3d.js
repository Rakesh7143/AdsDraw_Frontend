// 3D toolkit for the mini games (three.js / WebGL), drawn on canvas #g underneath the 2D
// overlay canvas that the engine uses for popups and HUD.
// Everything is low-poly geometry with vertex colours: no textures or model files to download.
// If WebGL is not available RZ3.ok stays false and the 2D version of the game runs instead.
//
// Shared systems (all games get them through RZ3.reset / RZ3.render):
//   RZ3.Q        quality manager: tier 2 High / 1 Medium / 0 Low, auto-lowered from measured FPS
//   lighting     hemisphere + sun, real soft shadows on High, blob shadows on Medium / Low
//   post         bloom, vignette, colour grade and speed blur (High / Medium only)
//   RZ3.emit     GPU point particles (dust, sparks, flame, sparkle, confetti, explosions)
//   camera FX    RZ3.shake (trauma), RZ3.setSpeed (FOV kick + speed blur)
//   RZ3.vehicle  body + spinning / steering wheels;  RZ3.crowd  instanced, animated spectators
(function () {
  'use strict';
  var RZ = window.RZ, T = window.THREE, RZ3 = (window.RZ3 = { ok: false });
  if (!T) return;
  var cfg = RZ.cfg || {}, gfx = cfg.gfx || {};
  var renderer;
  try { renderer = new T.WebGLRenderer({ canvas: document.getElementById('g'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { return; }
  if (!renderer || !renderer.getContext()) return;
  RZ3.ok = true;
  var GL2 = !!renderer.capabilities.isWebGL2;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  var scene = (RZ3.scene = new T.Scene()), cam = (RZ3.cam = new T.PerspectiveCamera(60, 1, 0.1, 500));
  var cache = {}, v3 = new T.Vector3(), m4 = new T.Matrix4(), quat = new T.Quaternion(), eul = new T.Euler(), pv = new T.Vector3(), sv = new T.Vector3(), col = new T.Color();
  var dummy = new T.Object3D();
  RZ3.M = {
    vc: new T.MeshLambertMaterial({ vertexColors: true }),                       // lit, vertex colours
    glow: new T.MeshBasicMaterial({ vertexColors: true }),                       // unlit (lights, lasers)
    far: new T.MeshBasicMaterial({ vertexColors: true, fog: false })             // skyline, ignores fog
  };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  // ═══════════════════════ quality manager ═══════════════════════
  // High: DPR up to 2, MSAA post, shadow maps, full particles.  Medium: DPR 1.5, post, blob shadows.
  // Low: DPR 1, no post, blob shadows, fewer particles and props. "Simple graphics" in the app menu locks Low.
  var PR = [1, 1.5, 2], FXCAP = [0.35, 0.7, 1], DENS = [0.5, 0.78, 1];
  var Q = (RZ3.Q = { tier: 2, locked: false, fps: 0, post: true, shadows: false });
  if (gfx.simple) { Q.tier = 0; Q.locked = true; }
  else if (typeof gfx.tier === 'number') Q.tier = clamp(Math.round(gfx.tier), 0, 2);
  else { // first run on this phone: guess from the hardware, then let the FPS monitor correct it
    var cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
    Q.tier = cores <= 2 || mem <= 1 ? 0 : cores <= 4 || mem <= 3 ? 1 : 2;
  }
  RZ3.density = function () { return DENS[Q.tier]; };

  var sun = null, casters = [], baseFov = 60;
  function applyTier() {
    Q.post = Q.tier > 0; Q.shadows = Q.tier === 2;
    if (renderer.shadowMap.enabled !== Q.shadows) {
      renderer.shadowMap.enabled = Q.shadows;
      scene.traverse(function (n) { if (n.material) n.material.needsUpdate = true; });
    }
    if (sun) sun.castShadow = Q.shadows;
    for (var i = 0; i < casters.length; i++) casters[i].visible = !Q.shadows; // blob shadows only without shadow maps
    size();
  }
  Q.set = function (tier, report) {
    tier = clamp(tier, 0, 2);
    if (tier === Q.tier) return;
    Q.tier = tier; applyTier();
    if (report && RZ.post) RZ.post('quality', { tier: tier });
  };
  // FPS monitor: 2 s windows after a warm-up. Two bad windows in a row drop one tier.
  // It may step back up once if the phone holds 58+ FPS and nothing was dropped this session.
  var mon = { last: 0, warm: 0, t: 0, f: 0, bad: 0, good: 0, dropped: false };
  function monitor(now) {
    if (Q.locked || cfg.sim || cfg.bot || document.hidden || !(RZ.playing && RZ.playing())) { mon.last = 0; return; }
    if (!mon.last) { mon.last = now; return; }
    var d = (now - mon.last) / 1000; mon.last = now;
    if (d > 0.25) return; // a hitch or a tab switch, not a slow GPU
    mon.warm += d; if (mon.warm < 1.5) return; // shaders compile in the first frames
    mon.t += d; mon.f++;
    if (mon.t < 2) return;
    var fps = (Q.fps = mon.f / mon.t); mon.t = 0; mon.f = 0;
    if (Q.tier > 0 && fps < (Q.tier === 2 ? 55 : 40)) { // High must hold ~60, Medium ~45; otherwise step down
      if (++mon.bad >= 2) { mon.bad = 0; mon.warm = 0; mon.dropped = true; Q.set(Q.tier - 1, true); }
    } else mon.bad = 0;
    if (!mon.dropped && Q.tier < 2 && fps >= 58) {
      if (++mon.good >= 3) { mon.good = 0; mon.warm = 0; mon.dropped = true; Q.set(Q.tier + 1, true); }
    } else mon.good = 0;
  }

  // ═══════════════════════ post-processing (no extra library) ═══════════════════════
  var post = { rt: null, a: null, b: null, scene: new T.Scene(), cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), w: 0, h: 0, ms: -1 };
  var PVS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  var mk = function (u, fs) { return new T.ShaderMaterial({ uniforms: u, vertexShader: PVS, fragmentShader: fs, depthTest: false, depthWrite: false }); };
  var matBright = mk({ tDiffuse: { value: null }, uTexel: { value: new T.Vector2() }, uTh: { value: 0.75 } },
    'uniform sampler2D tDiffuse;uniform vec2 uTexel;uniform float uTh;varying vec2 vUv;' +
    'void main(){vec3 c=(texture2D(tDiffuse,vUv-uTexel).rgb+texture2D(tDiffuse,vUv+uTexel).rgb+texture2D(tDiffuse,vUv+vec2(uTexel.x,-uTexel.y)).rgb+texture2D(tDiffuse,vUv+vec2(-uTexel.x,uTexel.y)).rgb)*0.25;' +
    'float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(uTh,uTh+0.25,l),1.);}');
  var matBlur = mk({ tDiffuse: { value: null }, uDir: { value: new T.Vector2() } },
    'uniform sampler2D tDiffuse;uniform vec2 uDir;varying vec2 vUv;' +
    'void main(){vec3 c=texture2D(tDiffuse,vUv).rgb*0.227;' +
    'c+=(texture2D(tDiffuse,vUv+uDir*1.385).rgb+texture2D(tDiffuse,vUv-uDir*1.385).rgb)*0.316;' +
    'c+=(texture2D(tDiffuse,vUv+uDir*3.231).rgb+texture2D(tDiffuse,vUv-uDir*3.231).rgb)*0.07;gl_FragColor=vec4(c,1.);}');
  var GRADE0 = { bloom: 0.55, th: 0.78, vig: 0.32, sat: 1.12, con: 1.06, tint: [1, 1, 1], lift: 0 };
  var matComp = mk({ tScene: { value: null }, tBloom: { value: null }, uBloom: { value: 0.5 }, uVig: { value: 0.3 }, uSat: { value: 1.1 }, uCon: { value: 1.05 },
    uSpeed: { value: 0 }, uTint: { value: new T.Vector3(1, 1, 1) }, uLift: { value: 0 } },
    'uniform sampler2D tScene,tBloom;uniform float uBloom,uVig,uSat,uCon,uSpeed,uLift;uniform vec3 uTint;varying vec2 vUv;' +
    'void main(){vec3 c=texture2D(tScene,vUv).rgb;' +
    'if(uSpeed>0.0005){vec2 d=(vUv-vec2(0.5,0.42))*uSpeed;c+=texture2D(tScene,vUv-d).rgb+texture2D(tScene,vUv-d*2.).rgb+texture2D(tScene,vUv-d*3.).rgb;c*=0.25;}' +
    'c+=texture2D(tBloom,vUv).rgb*uBloom;' +
    'c=(c-0.5)*uCon+0.5+uLift;float l=dot(c,vec3(0.299,0.587,0.114));c=mix(vec3(l),c,uSat)*uTint;' +
    'c*=1.-uVig*smoothstep(0.32,0.78,length(vUv-0.5));gl_FragColor=vec4(clamp(c,0.,1.),1.);}');
  var quad = new T.Mesh(new T.PlaneGeometry(2, 2), matComp); quad.frustumCulled = false; post.scene.add(quad);
  function postBuffers() {
    var w = renderer.domElement.width, h = renderer.domElement.height, ms = GL2 && Q.tier === 2 ? 4 : 0;
    if (!Q.post) { if (post.rt) { post.rt.dispose(); post.a.dispose(); post.b.dispose(); post.rt = null; } return; }
    if (post.rt && post.w === w && post.h === h && post.ms === ms) return;
    if (post.rt) { post.rt.dispose(); post.a.dispose(); post.b.dispose(); }
    post.w = w; post.h = h; post.ms = ms;
    post.rt = new T.WebGLRenderTarget(w, h, { samples: ms });
    var sh = Q.tier === 2 ? 2 : 3, bw = Math.max(1, w >> sh), bh = Math.max(1, h >> sh); // bloom at 1/4 (High) or 1/8 (Medium)
    post.a = new T.WebGLRenderTarget(bw, bh, { depthBuffer: false });
    post.b = new T.WebGLRenderTarget(bw, bh, { depthBuffer: false });
  }
  function pass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(post.scene, post.cam); }
  RZ3.grade = function (g) {
    g = g || {}; var u = matComp.uniforms, d = GRADE0;
    u.uBloom.value = g.bloom !== undefined ? g.bloom : d.bloom; matBright.uniforms.uTh.value = g.th || d.th;
    u.uVig.value = g.vig !== undefined ? g.vig : d.vig; u.uSat.value = g.sat || d.sat; u.uCon.value = g.con || d.con;
    u.uLift.value = g.lift || 0; u.uTint.value.fromArray(g.tint || d.tint);
  };

  function size() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PR[Q.tier]));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    cam.aspect = window.innerWidth / Math.max(1, window.innerHeight); cam.updateProjectionMatrix();
    postBuffers();
  }
  window.addEventListener('resize', size);

  // ═══════════════════════ particles ═══════════════════════
  var PVS2 = 'attribute vec3 pcol;attribute float psize;attribute float palpha;uniform float uScale;varying vec3 vC;varying float vA;' +
    'void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=psize*uScale/max(0.2,-mv.z);gl_Position=projectionMatrix*mv;vC=pcol;vA=palpha;}';
  var PFS_SOFT = 'varying vec3 vC;varying float vA;void main(){vec2 p=gl_PointCoord-0.5;float d=dot(p,p)*4.;if(d>1.)discard;float k=1.-d;gl_FragColor=vec4(vC,vA*k*k);}';
  var PFS_SOLID = 'varying vec3 vC;varying float vA;void main(){vec2 p=abs(gl_PointCoord-0.5);if(max(p.x,p.y*1.8)>0.5)discard;gl_FragColor=vec4(vC,vA);}';
  function Pool(max, fs, blend) {
    var g = new T.BufferGeometry(), pos = new Float32Array(max * 3), cl = new Float32Array(max * 3), sz = new Float32Array(max), al = new Float32Array(max), P = [], n = 0, i;
    var aPos = new T.BufferAttribute(pos, 3), aCol = new T.BufferAttribute(cl, 3), aSz = new T.BufferAttribute(sz, 1), aAl = new T.BufferAttribute(al, 1);
    [aPos, aCol, aSz, aAl].forEach(function (a) { a.setUsage(T.DynamicDrawUsage); });
    g.setAttribute('position', aPos); g.setAttribute('pcol', aCol); g.setAttribute('psize', aSz); g.setAttribute('palpha', aAl); g.keep = true;
    var mat = new T.ShaderMaterial({ uniforms: { uScale: { value: 400 } }, vertexShader: PVS2, fragmentShader: fs, transparent: true, depthWrite: false, blending: blend });
    var pts = new T.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 10;
    for (i = 0; i < max; i++) P.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, l: 0, m: 1, s0: 1, s1: 0, r: 1, g: 1, b: 1, r1: 1, g1: 1, b1: 1, gr: 0, dr: 0, a: 1, fl: 0 });
    return {
      pts: pts, uni: mat.uniforms,
      clear: function () { n = 0; g.setDrawRange(0, 0); },
      spawn: function () { if (n >= Math.floor(max * FXCAP[Q.tier])) return null; var p = P[n++]; p.l = 0; return p; },
      update: function (dt) {
        var j = 0, p, k, t;
        while (j < n) {
          p = P[j]; p.l += dt;
          if (p.l >= p.m) { P[j] = P[n - 1]; P[n - 1] = p; n--; continue; }
          var dmp = Math.max(0, 1 - p.dr * dt);
          p.vx *= dmp; p.vz *= dmp; p.vy = p.vy * dmp - p.gr * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          k = p.l / p.m; t = 1 - k;
          pos[j * 3] = p.x; pos[j * 3 + 1] = p.y; pos[j * 3 + 2] = p.z;
          cl[j * 3] = p.r * t + p.r1 * k; cl[j * 3 + 1] = p.g * t + p.g1 * k; cl[j * 3 + 2] = p.b * t + p.b1 * k;
          sz[j] = (p.s0 * t + p.s1 * k) * (p.fl ? 0.45 + 0.55 * Math.abs(Math.sin(p.l * p.fl + j)) : 1);
          al[j] = p.a * Math.min(1, p.l * 25) * (1 - k * k);
          j++;
        }
        g.setDrawRange(0, n);
        aPos.needsUpdate = aCol.needsUpdate = aSz.needsUpdate = aAl.needsUpdate = true;
      }
    };
  }
  var pools = { glow: Pool(700, PFS_SOFT, T.AdditiveBlending), soft: Pool(500, PFS_SOFT, T.NormalBlending), solid: Pool(400, PFS_SOLID, T.NormalBlending) };
  var c0 = new T.Color(), c1 = new T.Color();
  /** Spawn particles. o = { pool: 'glow'|'soft'|'solid', n, c: colour or [colours], c1: end colour, v: [vx,vy,vz] base velocity,
   *  spread: random speed, up: extra upward speed, life, size, size1, grav, drag, a: alpha, flut: flicker speed, jit: position jitter } */
  RZ3.emit = function (x, y, z, o) {
    var pl = pools[o.pool || 'glow'], n = o.n || 1, i, p, cs = o.c instanceof Array ? o.c : [o.c || '#ffffff'], sp = o.spread || 0, v = o.v || [0, 0, 0], jit = o.jit || 0;
    for (i = 0; i < n; i++) {
      p = pl.spawn(); if (!p) return;
      var u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), s = sp * (0.35 + Math.random() * 0.65);
      p.x = x + (Math.random() - 0.5) * jit; p.y = y + (Math.random() - 0.5) * jit; p.z = z + (Math.random() - 0.5) * jit;
      p.vx = v[0] + r * Math.cos(a) * s; p.vy = v[1] + u * s + (o.up || 0) * (0.6 + Math.random() * 0.4); p.vz = v[2] + r * Math.sin(a) * s;
      p.m = (o.life || 0.6) * (0.7 + Math.random() * 0.6); p.s0 = o.size || 0.4; p.s1 = o.size1 !== undefined ? o.size1 : p.s0 * 0.2;
      c0.set(cs[Math.floor(Math.random() * cs.length)]); c1.set(o.c1 || c0);
      p.r = c0.r; p.g = c0.g; p.b = c0.b; p.r1 = c1.r; p.g1 = c1.g; p.b1 = c1.b;
      p.gr = o.grav || 0; p.dr = o.drag || 0; p.a = o.a === undefined ? 1 : o.a; p.fl = o.flut || 0;
    }
  };
  var GOLD = ['#fff3b0', '#ffd54a', '#ffb300'], CONF = ['#ff4d6d', '#ffd54a', '#35c2ff', '#7bd957', '#b388ff', '#ffffff'];
  RZ3.FX = {
    dust: function (x, y, z, c, v, big) { RZ3.emit(x, y, z, { pool: 'soft', c: c, v: v, spread: 1.2, up: 1.2, life: 0.8, size: big ? 1.2 : 0.7, size1: big ? 3.2 : 2.2, grav: -0.5, drag: 2.2, a: 0.55, jit: 0.4 }); },
    smoke: function (x, y, z, n) { RZ3.emit(x, y, z, { pool: 'soft', n: n || 6, c: ['#4a4d57', '#6b6e78'], spread: 2.5, up: 2.5, life: 1.2, size: 1.5, size1: 4.5, grav: -1, drag: 1.5, a: 0.6, jit: 0.8 }); },
    spark: function (x, y, z, n, v) { RZ3.emit(x, y, z, { n: n || 14, c: ['#fff6c9', '#ffd54a', '#ff9a1a'], c1: '#ff4d1a', v: v, spread: 9, up: 3, life: 0.4, size: 0.32, size1: 0.06, grav: 16, drag: 1.5 }); },
    flame: function (x, y, z, v) { RZ3.emit(x, y, z, { c: '#fff3a0', c1: '#ff3d1a', v: v, spread: 0.8, life: 0.2, size: 0.75, size1: 0.12, jit: 0.15 }); },
    sparkle: function (x, y, z, n) { RZ3.emit(x, y, z, { n: n || 24, c: GOLD, spread: 6, up: 2, life: 0.7, size: 0.55, size1: 0, grav: 3, drag: 2.5, flut: 22 }); },
    confetti: function (x, y, z, n, spread) { RZ3.emit(x, y, z, { pool: 'solid', n: n || 60, c: CONF, spread: spread || 7, up: 9, life: 2.4, size: 0.42, size1: 0.3, grav: 7, drag: 1.6, flut: 9, jit: 2 }); },
    burst: function (x, y, z, c, n) { RZ3.emit(x, y, z, { n: n || 20, c: c || GOLD, spread: 8, life: 0.45, size: 0.6, size1: 0.05, drag: 3 }); },
    boom: function (x, y, z, s) {
      s = s || 1;
      RZ3.emit(x, y, z, { n: 26, c: ['#ffffff', '#fff3a0', '#ffb02e'], c1: '#ff3d1a', spread: 11 * s, life: 0.5, size: 1.4 * s, size1: 0.2, drag: 3 });
      RZ3.FX.spark(x, y, z, 18); RZ3.FX.smoke(x, y, z, 8);
    }
  };

  // ═══════════════════════ camera effects ═══════════════════════
  var trauma = 0, fovNow = 0, fovTgt = 0, blurNow = 0, blurTgt = 0, focus = null;
  /** Add camera shake (0..1, it decays by itself). Bigger hits: bigger numbers. */
  RZ3.shake = function (a) { trauma = Math.min(1, trauma + (a || 0.4)); };
  /** Speed feel: k = 0..1 sets the FOV kick (degrees = fov) and the radial speed blur. Call every frame. */
  RZ3.setSpeed = function (k, fov) { blurTgt = clamp(k, 0, 1); fovTgt = (fov || 10) * blurTgt; };
  /** Keep the sun's shadow box centred on this point (usually the player). */
  RZ3.focus = function (x, y, z) { focus = focus || new T.Vector3(); focus.set(x, y, z); };
  var ns = function (t, s) { return Math.sin(t * 1.7 + s) * 0.6 + Math.sin(t * 3.1 + s * 2) * 0.4; };

  // ═══════════════════════ geometry helpers ═══════════════════════
  // a part is { g, c, p, r, s } = geometry, colour, position, rotation, scale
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
  var B = RZ3.B, C = RZ3.C, S = RZ3.S, I = RZ3.I, HP = Math.PI / 2, bare = false;
  function wheels(parts, x, z, r, w, c) {
    if (bare) return; // RZ3.vehicle adds separate wheels that spin
    for (var i = -1; i <= 1; i += 2) for (var j = -1; j <= 1; j += 2) {
      parts.push(C(r, r, w, c || '#17181d', [i * x, r, j * z], [0, 0, HP], 10));
      parts.push(C(r * 0.45, r * 0.45, w + 0.04, '#9aa3b5', [i * x, r, j * z], [0, 0, HP], 6));
    }
  }
  var WSPEC = { buggy: [0.95, 1.15, 0.56, 0.5], car: [0.93, 1.35, 0.38, 0.3], truck: [1.08, 2.3, 0.46, 0.36] }; // x, z, radius, width
  var MODELS = {
    car: function (c, d) {
      var p = [B(1.9, 0.62, 4.2, c, [0, 0.62, 0]), B(1.62, 0.56, 2.1, d, [0, 1.2, 0.25]), B(1.66, 0.34, 1.9, '#9fdcff', [0, 1.22, 0.25]),
        B(1.5, 0.3, 0.06, '#bfe8ff', [0, 1.2, -0.82]), B(0.42, 0.16, 0.06, '#ff2a3c', [-0.62, 0.72, 2.11]), B(0.42, 0.16, 0.06, '#ff2a3c', [0.62, 0.72, 2.11]),
        B(0.4, 0.14, 0.06, '#fff6c9', [-0.64, 0.7, -2.11]), B(0.4, 0.14, 0.06, '#fff6c9', [0.64, 0.7, -2.11]), B(1.94, 0.2, 4.24, '#20222b', [0, 0.36, 0]),
        B(1.7, 0.08, 0.5, d, [0, 1.45, 1.75]), B(0.08, 0.3, 0.08, '#20222b', [-0.6, 1.25, 1.75]), B(0.08, 0.3, 0.08, '#20222b', [0.6, 1.25, 1.75]), // spoiler
        B(0.5, 0.05, 4.22, '#ffffff', [0, 0.94, 0])];                                                                                              // racing stripe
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
        B(1.5, 0.06, 0.4, '#ff3d5a', [0, 1.5, 1.6]), B(0.3, 0.12, 0.05, '#ff2a3c', [-0.45, 0.8, 1.52]), B(0.3, 0.12, 0.05, '#ff2a3c', [0.45, 0.8, 1.52]),
        B(0.34, 0.1, 0.06, '#fff6c9', [-0.4, 0.86, -1.72]), B(0.34, 0.1, 0.06, '#fff6c9', [0.4, 0.86, -1.72]),                           // headlights
        B(1.9, 0.12, 0.55, '#ff7a1a', [0, 0.82, -1.0]), B(1.9, 0.12, 0.6, '#ff7a1a', [0, 0.82, 1.2]),                                   // mudguards
        B(0.42, 0.3, 0.06, '#ffffff', [0, 0.92, -1.55], [0.28, 0, 0]), B(0.08, 0.5, 0.08, '#2b2f3a', [-0.5, 1.75, 1.5]), B(0.5, 0.3, 0.02, '#ffd54a', [-0.25, 2.1, 1.5])]; // number plate, flag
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
    coin: function () { return [C(0.7, 0.7, 0.14, '#ffcf33', [0, 0, 0], [HP, 0, 0], 14), C(0.5, 0.5, 0.17, '#fff3b0', [0, 0, 0], [HP, 0, 0], 14)]; },
    /** start / finish gantry spanning a road of half-width a (default 7) */
    arch: function (a, c) {
      a = a || 7; c = c || '#ff3d5a';
      var p = [B(0.8, 7, 0.8, c, [-a, 3.5, 0]), B(0.8, 7, 0.8, c, [a, 3.5, 0]), B(a * 2 + 0.8, 0.5, 0.9, c, [0, 7.2, 0]), B(1.3, 0.3, 1.3, '#20222b', [-a, 0.15, 0]), B(1.3, 0.3, 1.3, '#20222b', [a, 0.15, 0])], i, j, n = Math.round(a * 2 / 0.8);
      for (i = 0; i < n; i++) for (j = 0; j < 2; j++) p.push(B(0.8, 0.6, 0.12, (i + j) % 2 ? '#ffffff' : '#15161c', [-a + 0.4 + i * 0.8 + 0.0, 6.35 - j * 0.6, 0]));
      for (i = 0; i < 6; i++) p.push(S(0.16, '#fff6c9', [-a + 0.6 + i * (a * 2 - 1.2) / 5, 7.5, -0.3]));
      return p;
    },
    /** a short chevron arrow lying flat on the road, pointing forward (-Z) */
    chevron: function () { return [B(0.32, 0.04, 1.5, '#ffffff', [-0.45, 0, 0], [0, -0.75, 0]), B(0.32, 0.04, 1.5, '#ffffff', [0.45, 0, 0], [0, 0.75, 0])]; },
    person: function () {
      return [B(0.5, 0.62, 0.32, '#ffffff', [0, 0.8, 0]), B(0.46, 0.5, 0.28, '#3a3f52', [0, 0.25, 0]), S(0.21, '#ffe0c4', [0, 1.33, 0], null, 6),
        B(0.13, 0.55, 0.13, '#ffffff', [-0.34, 1.2, 0], [0, 0, 0.35]), B(0.13, 0.55, 0.13, '#ffffff', [0.34, 1.2, 0], [0, 0, -0.35])];
    },
    stand: function (len) { // spectator stand: tiers + roof posts, len long along X
      len = len || 12;
      return [B(len, 0.5, 1.4, '#c9ced9', [0, 0.25, 0]), B(len, 0.5, 1.4, '#b3b9c7', [0, 0.75, 1.4]), B(len, 0.5, 1.4, '#c9ced9', [0, 1.25, 2.8]),
        B(len + 0.4, 0.2, 4.8, '#ff3d5a', [0, 4.2, 1.4]), B(0.2, 4, 0.2, '#3b3f52', [-len / 2, 2.1, 3.6]), B(0.2, 4, 0.2, '#3b3f52', [len / 2, 2.1, 3.6])];
    }
  };
  /** Cached geometry for a named model, e.g. RZ3.model('car', '#f00', '#900'). bareWheels = body only. */
  RZ3.model = function (name, a, b, bareWheels) {
    var key = name + '|' + (a || '') + '|' + (b || '') + (bareWheels ? '|bare' : '');
    if (!cache[key]) { bare = !!bareWheels; try { cache[key] = RZ3.geo(MODELS[name](a, b)); } finally { bare = false; } cache[key].keep = true; }
    return cache[key];
  };
  RZ3.coin = function () { return RZ3.mesh(RZ3.model('coin'), RZ3.M.glow); };
  function wheelGeo(r, w) {
    var key = 'wheel|' + r + '|' + w;
    if (cache[key]) return cache[key];
    var p = [C(r, r, w, '#17181d', null, [0, 0, HP], 12), C(r * 0.56, r * 0.56, w + 0.04, '#c9ced9', null, [0, 0, HP], 8),
      B(w + 0.08, r * 0.95, r * 0.16, '#6b7180'), B(w + 0.08, r * 0.16, r * 0.95, '#6b7180')], k, a;
    for (k = 0; k < 10; k++) { a = (k / 10) * 6.283; p.push(B(w * 1.04, r * 0.16, r * 0.3, '#2a2c35', [0, Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97], [a, 0, 0])); }
    cache[key] = RZ3.geo(p); cache[key].keep = true;
    return cache[key];
  }

  // ── blob shadows: a soft dark disc under an object (shown when real shadows are off) ──
  var blobTex = null, blobMat = null, blobGeo = null;
  /** Make obj (and its children) cast real shadows on High, and give it a blob shadow w x d metres for Medium / Low. */
  RZ3.shadow = function (obj, w, d) {
    if (!blobMat) {
      blobTex = RZ3.tex(64, 64, function (x) { var g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(0.55, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
      blobMat = new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      blobGeo = new T.PlaneGeometry(1, 1); blobGeo.rotateX(-HP); blobGeo.keep = true;
    }
    obj.traverse(function (n) { if (n.isMesh) n.castShadow = true; });
    var b = new T.Mesh(blobGeo, blobMat); b.scale.set(w || 2, 1, d || 3); b.position.y = 0.05; b.renderOrder = 1; b.visible = !Q.shadows;
    obj.add(b); casters.push(b);
    return b;
  };

  /** A vehicle with separate wheels: v.root (add to scene), v.body (lean / squash it), v.drive(distance, steerAngle). */
  RZ3.vehicle = function (name, a, b) {
    var sp = WSPEC[name], root = new T.Group(), body = RZ3.mesh(RZ3.model(name, a, b, true)), ws = [], spin = 0, i, j;
    root.add(body);
    for (i = -1; i <= 1; i += 2) for (j = -1; j <= 1; j += 2) {
      var w = RZ3.mesh(wheelGeo(sp[2], sp[3])); w.position.set(i * sp[0], sp[2], j * sp[1]); w.rotation.order = 'YXZ';
      root.add(w); ws.push({ m: w, front: j < 0 });
    }
    RZ3.shadow(root, sp[0] * 2 + 1.1, sp[1] * 2 + sp[2] * 2 + 0.9);
    return {
      root: root, body: body, wheels: ws, spec: sp,
      drive: function (dist, steerA) { spin -= dist / sp[2]; for (var k = 0; k < ws.length; k++) ws[k].m.rotation.set(spin, ws[k].front ? steerA || 0 : 0, 0); }
    };
  };

  /** n spectators as one instanced mesh. place(i, obj) sets obj.position / rotation.y. c.update(t, hype 0..1) makes them bounce. */
  RZ3.crowd = function (n, place, palette) {
    var im = new T.InstancedMesh(RZ3.model('person'), RZ3.M.vc, n), base = [], i;
    palette = palette || ['#ff4d6d', '#35c2ff', '#ffd54a', '#7bd957', '#b388ff', '#ff9a3c', '#ffffff'];
    for (i = 0; i < n; i++) {
      dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); place(i, dummy);
      base.push({ x: dummy.position.x, y: dummy.position.y, z: dummy.position.z, r: dummy.rotation.y, ph: Math.random() * 6.3, sp: 6 + Math.random() * 5, s: 0.9 + Math.random() * 0.25 });
      im.setColorAt(i, col.set(palette[i % palette.length]));
    }
    im.frustumCulled = false; // instances are spread far from the base geometry's bounding sphere
    var c = {
      mesh: im,
      update: function (t, hype) {
        hype = hype || 0;
        for (var k = 0; k < n; k++) {
          var q = base[k], j = Math.max(0, Math.sin(t * q.sp + q.ph)) * (0.06 + hype * 0.45);
          dummy.position.set(q.x, q.y + j, q.z); dummy.rotation.set(0, q.r + Math.sin(t * 2 + q.ph) * 0.2, 0);
          dummy.scale.set(q.s, q.s * (1 + j * 0.25), q.s); dummy.updateMatrix(); im.setMatrixAt(k, dummy.matrix);
        }
        im.instanceMatrix.needsUpdate = true;
      }
    };
    c.update(0, 0);
    return c;
  };

  // ═══════════════════════ scene setup ═══════════════════════
  var skyTex = null;
  RZ3.sky = function (stops) {
    var c = document.createElement('canvas'); c.width = 4; c.height = 256;
    var x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256), i;
    for (i = 0; i < stops.length; i++) g.addColorStop(i / (stops.length - 1), stops[i]);
    x.fillStyle = g; x.fillRect(0, 0, 4, 256);
    if (skyTex) skyTex.dispose();
    skyTex = new T.CanvasTexture(c); scene.background = skyTex;
  };
  /** Clear the scene and set sky, fog, lights and colour grade.
   *  o = { sky:[..], fog:[color, near, far], fov, night, far, grade:{bloom, th, vig, sat, con, tint, lift} } */
  RZ3.reset = function (o) {
    o = o || {};
    for (var i = scene.children.length - 1; i >= 0; i--) {
      var ch = scene.children[i]; scene.remove(ch);
      ch.traverse(function (n) { if (n.isInstancedMesh) n.dispose(); if (n.geometry && !n.geometry.keep) n.geometry.dispose(); if (n.material && n.material.own) { if (n.material.map) n.material.map.dispose(); n.material.dispose(); } });
    }
    casters = []; trauma = 0; fovNow = fovTgt = 0; blurNow = blurTgt = 0; focus = null;
    RZ3.sky(o.sky || ['#1e9bff', '#d8f4ff']);
    scene.fog = o.fog ? new T.Fog(o.fog[0], o.fog[1], o.fog[2]) : null;
    baseFov = cam.fov = o.fov || 60; cam.far = o.far || 500; cam.updateProjectionMatrix();
    scene.add(new T.HemisphereLight(o.night ? '#8fa0ff' : '#ffffff', o.night ? '#1a1640' : '#8a7a66', o.night ? 0.7 : 0.62));
    sun = new T.DirectionalLight(o.night ? '#b9c4ff' : '#fff4dc', o.night ? 0.45 : 0.6); sun.position.set(20, 40, 14); // same direction as before, far enough out for the shadow camera
    var sc = sun.shadow.camera; sc.left = -18; sc.right = 18; sc.top = 18; sc.bottom = -18; sc.near = 1; sc.far = 90;
    sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.castShadow = Q.shadows;
    scene.add(sun); scene.add(sun.target);
    for (var k in pools) { pools[k].clear(); scene.add(pools[k].pts); }
    RZ3.grade(o.grade);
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

  /** Draw a frame. sx, sy = 2D screen shake from the engine (pixels), dt = frame time. */
  RZ3.render = function (sx, sy, dt) {
    dt = dt || 0.016;
    var now = window.performance ? performance.now() : Date.now();
    monitor(now);
    // camera effects are applied for this frame only, then undone, so the game's own camera code stays simple
    fovNow += (fovTgt - fovNow) * Math.min(1, dt * 4); blurNow += (blurTgt - blurNow) * Math.min(1, dt * 5);
    var fovSet = Math.abs(fovNow) > 0.01;
    if (fovSet) { cam.fov = baseFov + fovNow; cam.updateProjectionMatrix(); }
    var k = trauma * trauma, tt = now / 1000, ox = 0, oy = 0, roll = 0;
    if (k > 0) { ox = ns(tt * 9, 1) * k * 0.55; oy = ns(tt * 9, 7) * k * 0.4; roll = ns(tt * 7, 3) * k * 0.05; }
    trauma = Math.max(0, trauma - dt * 1.5);
    ox += sx * 0.012; oy -= sy * 0.012;
    cam.position.x += ox; cam.position.y += oy; if (roll) cam.rotateZ(roll);
    if (focus && Q.shadows) { sun.position.set(focus.x + 20, focus.y + 40, focus.z + 14); sun.target.position.copy(focus); }
    var uScale = renderer.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360));
    for (var p in pools) { pools[p].uni.uScale.value = uScale; pools[p].update(dt); }

    if (Q.post && post.rt) {
      renderer.setRenderTarget(post.rt); renderer.render(scene, cam);
      matBright.uniforms.tDiffuse.value = post.rt.texture; matBright.uniforms.uTexel.value.set(1 / post.w, 1 / post.h);
      pass(matBright, post.a);
      matBlur.uniforms.tDiffuse.value = post.a.texture; matBlur.uniforms.uDir.value.set(1 / post.a.width, 0); pass(matBlur, post.b);
      matBlur.uniforms.tDiffuse.value = post.b.texture; matBlur.uniforms.uDir.value.set(0, 1 / post.a.height); pass(matBlur, post.a);
      matComp.uniforms.tScene.value = post.rt.texture; matComp.uniforms.tBloom.value = post.a.texture;
      matComp.uniforms.uSpeed.value = blurNow * (Q.tier === 2 ? 0.022 : 0.016);
      pass(matComp, null);
    } else {
      renderer.setRenderTarget(null); renderer.render(scene, cam);
    }

    if (roll) cam.rotateZ(-roll);
    cam.position.x -= ox; cam.position.y -= oy;
    if (fovSet) { cam.fov = baseFov; cam.updateProjectionMatrix(); }
  };
  /** True when speed blur is drawn by the post pass (otherwise a game may draw 2D speed lines). */
  RZ3.speedBlur = function () { return Q.post; };

  applyTier();

  // ═══════════════════════ race track ═══════════════════════
  // A ribbon that follows a list of [length, curve, hill] sections.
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
    var Tk = { HW: HW, len: (pts.length - 49) * STEP, group: new T.Group(), props: [] };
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
    var CH = 40, c1 = new T.Color();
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
        if (fin) for (var cc = 0; cc < 8; cc++) quad(p, q, -HW + cc * HW / 4, -HW + (cc + 1) * HW / 4, 0, (cc + i) % 2 ? '#ffffff' : '#25262c'); // checkered line
        else quad(p, q, -HW, HW, 0, dark ? th.r2 : th.r1);
        quad(p, q, -HW - 0.9, -HW, 0.01, dark ? th.rum2 : th.rum1); quad(p, q, HW, HW + 0.9, 0.01, dark ? th.rum2 : th.rum1);
        quad(p, q, -170, -HW - 0.9, -0.02, dark ? th.g2 : th.g1); quad(p, q, HW + 0.9, 170, -0.02, dark ? th.g2 : th.g1);
        if (!dark && !fin) { quad(p, q, -HW / 3 - 0.1, -HW / 3 + 0.1, 0.02, th.lane); quad(p, q, HW / 3 - 0.1, HW / 3 + 0.1, 0.02, th.lane); }
        if (padAt[i] !== undefined) quad(p, q, padAt[i] * HW - 1.25, padAt[i] * HW + 1.25, 0.03, dark ? '#19e6ff' : '#6ff2ff');
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
      g.computeVertexNormals(); g.computeBoundingSphere();
      var chunk = new T.Mesh(g, RZ3.M.vc); chunk.receiveShadow = true;
      Tk.group.add(chunk);
    }
    // run-up behind the start line: scenery only (distances along the track are unchanged)
    var p0 = pts[0], pre = [];
    for (k = 60; k >= 0; k -= STEP) pre.push({ x: p0.x - Math.sin(p0.h) * k, y: p0.y, z: p0.z + Math.cos(p0.h) * k, h: p0.h });
    pos = []; cols = [];
    for (i = 0; i < pre.length - 1; i++) {
      var dk = Math.floor((pre.length - 1 - i) / 3) % 2;
      quad(pre[i], pre[i + 1], -HW, HW, 0, dk ? th.r2 : th.r1);
      quad(pre[i], pre[i + 1], -HW - 0.9, -HW, 0.01, dk ? th.rum2 : th.rum1); quad(pre[i], pre[i + 1], HW, HW + 0.9, 0.01, dk ? th.rum2 : th.rum1);
      quad(pre[i], pre[i + 1], -170, -HW - 0.9, -0.02, dk ? th.g2 : th.g1); quad(pre[i], pre[i + 1], HW + 0.9, 170, -0.02, dk ? th.g2 : th.g1);
    }
    var gp = new T.BufferGeometry();
    gp.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gp.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    gp.computeVertexNormals(); gp.computeBoundingSphere();
    var runup = new T.Mesh(gp, RZ3.M.vc); runup.receiveShadow = true; Tk.group.add(runup);
    scene.add(Tk.group);
    // roadside props: one InstancedMesh per prop type per 150 m of track; far chunks are hidden in Tk.chase
    var PCH = 150;
    Tk.decorate = function (names, every) {
      var bins = {}, dens = DENS[Q.tier], key, s, side;
      for (s = 25; s < Tk.len + 100; s += every) for (side = -1; side <= 1; side += 2) {
        if (Math.random() < 1 - 0.7 * dens) continue;
        var nm = RZ.pick(names), sc = RZ.rnd(0.85, 1.5), at = s + RZ.rnd(0, every);
        Tk.place(dummy, at, side * (HW + 3.5 + Math.random() * 22)); dummy.rotation.y += Math.random() * 6; dummy.scale.set(sc, sc, sc); dummy.updateMatrix();
        key = Math.floor(at / PCH) + '|' + nm;
        (bins[key] = bins[key] || []).push(dummy.matrix.clone());
      }
      dummy.scale.set(1, 1, 1);
      for (key in bins) {
        var list = bins[key], im = new T.InstancedMesh(RZ3.model(key.split('|')[1], th.accent), RZ3.M.vc, list.length);
        for (var m = 0; m < list.length; m++) im.setMatrixAt(m, list[m]);
        im.frustumCulled = false; im.s0 = Number(key.split('|')[0]) * PCH;
        Tk.props.push(im); Tk.group.add(im);
      }
    };
    // distant skyline + sun that follow the camera
    var sky = new T.Group(), parts = [], n2 = 26;
    for (i = 0; i < n2; i++) {
      a = (i / n2) * 6.283; var hh = 30 + ((i * 37) % 50), rr = 330 + ((i * 53) % 60);
      parts.push({ g: new T.ConeGeometry(60 + ((i * 29) % 50), hh, th.city ? 4 : 6), c: th.hills[i % 2][0], p: [Math.cos(a) * rr, hh / 2 - 6, Math.sin(a) * rr], s: th.city ? [0.4, 2.4, 0.4] : [1, 1, 1] });
    }
    sky.add(RZ3.mesh(RZ3.geo(parts), RZ3.M.far));
    var sunM = new T.Mesh(new T.CircleGeometry(15, 24), RZ3.own(new T.MeshBasicMaterial({ color: th.sun[3], fog: false })));
    sunM.position.set(-95, 150 - th.sun[1] * 95, -380); sunM.lookAt(0, 0, 0); sky.add(sunM);
    var halo = new T.Mesh(new T.CircleGeometry(38, 24), RZ3.own(new T.MeshBasicMaterial({ color: th.sun[3], fog: false, transparent: true, opacity: 0.22 })));
    halo.position.copy(sunM.position).multiplyScalar(1.01); halo.lookAt(0, 0, 0); sky.add(halo);
    scene.add(sky);
    /** Chase camera behind distance s / sideways offset (metres). */
    Tk.chase = function (s, off, back, up) {
      var p = Tk.at(s), f = Tk.at(s + 16), b = Tk.at(Math.max(0, s - back)), e = s - back;
      if (e < 0) { b = { x: b.x - Math.sin(b.h) * -e, y: b.y, z: b.z + Math.cos(b.h) * -e, h: b.h }; } // before the start line: keep the full chase distance
      cam.position.set(b.x + Math.cos(b.h) * off * 0.94, Math.max(b.y, p.y) + up, b.z + Math.sin(b.h) * off * 0.94);
      cam.lookAt(f.x + Math.cos(f.h) * off * 0.9, f.y + 1.1, f.z + Math.sin(f.h) * off * 0.9); // keep the vehicle centred on a narrow phone screen
      sky.position.set(cam.position.x, cam.position.y - up - 4, cam.position.z);
      for (var j = 0; j < Tk.props.length; j++) { var im2 = Tk.props[j]; im2.visible = im2.s0 < s + 340 && im2.s0 + PCH > s - 40; }
      RZ3.focus(p.x + Math.cos(p.h) * off, p.y, p.z + Math.sin(p.h) * off);
    };
    return Tk;
  };
})();

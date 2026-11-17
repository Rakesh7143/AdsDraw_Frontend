// Star Sweep (3D): drag to fly, the ship fires by itself. Asteroids and drones fly at you
// through a star field. 3 lives. Goal: clear every wave.
(function () {
  'use strict';
  var RZ = window.RZ, RZ3 = window.RZ3;
  if (!RZ3 || !RZ3.ok) return;
  var T = window.THREE, B = RZ3.B, S = RZ3.S, HP = Math.PI / 2, SHIP_Z = 5, FAR = -36;
  var ship, flame, shield, guard, XW, tx, lastX, shots, foes, eshots, drops, stars, wave, waves, toSpawn, spawnT, fireT, lives, inv, power, coin, done, between;
  var geos = {};
  function geo(name) {
    if (geos[name]) return geos[name];
    var g;
    if (name === 'ship') g = RZ3.geo([{ g: new T.ConeGeometry(0.42, 1.7, 6), c: '#7df9ff', p: [0, 0, -0.9], r: [-HP, 0, 0] }, B(0.7, 0.34, 1.5, '#2b7bff', [0, 0, 0.3]),
      B(2.3, 0.1, 0.8, '#1b5fe0', [0, -0.03, 0.6]), B(0.14, 0.5, 0.7, '#35f0ff', [-1.1, 0.12, 0.75]), B(0.14, 0.5, 0.7, '#35f0ff', [1.1, 0.12, 0.75]),
      S(0.3, '#0b1a4a', [0, 0.2, -0.1], [0.8, 0.7, 1.5]), B(0.3, 0.26, 0.3, '#ff8a1e', [-0.25, 0, 1.1]), B(0.3, 0.26, 0.3, '#ff8a1e', [0.25, 0, 1.1])]);
    else if (name === 'drone') g = RZ3.geo([{ g: new T.OctahedronGeometry(0.8, 0), c: '#d946ef', s: [1.5, 0.55, 1.1] }, S(0.3, '#35f0ff', [0, 0.25, 0]),
      B(0.5, 0.08, 0.9, '#8a1fb5', [-1.25, 0, 0.2]), B(0.5, 0.08, 0.9, '#8a1fb5', [1.25, 0, 0.2])]);
    else g = RZ3.geo([RZ3.I(1, name === 'rockA' ? '#9a8468' : '#7d6a55', [0, 0, 0], name === 'rockA' ? [1, 0.8, 0.9] : [0.9, 1, 0.75]), RZ3.I(0.45, '#b9a58c', [0.6, 0.35, 0.2])]);
    g.keep = true; geos[name] = g; return g;
  }
  var shotGeo = new T.BoxGeometry(0.14, 0.14, 1.1); shotGeo.keep = true;
  var ballGeo = new T.SphereGeometry(0.26, 8, 6); ballGeo.keep = true;
  var cyan = new T.MeshBasicMaterial({ color: '#b8fbff' }), pink = new T.MeshBasicMaterial({ color: '#ff7df5' }), green = new T.MeshBasicMaterial({ color: '#7dff8a' });

  function boom(o, cols, n) { var p = RZ3.screen(o.x, 0, o.z); RZ.burst(p.x, p.y, cols, n, 230, 4, 0); return p; }
  function startWave() {
    wave++; toSpawn = 6 + wave * 2 + Math.round(Math.min(26, RZ.lvl)); spawnT = 0.8; between = 0;
    RZ.popup('WAVE ' + wave, RZ.W / 2, RZ.H * 0.4, '#7df9ff', 34);
  }
  function spawnFoe() {
    var drone = Math.random() < Math.min(0.65, 0.2 + wave * 0.06 + RZ.lvl * 0.02), big = !drone && Math.random() < 0.35, r = drone ? 1.0 : big ? 1.5 : 0.85;
    var m = RZ3.add(RZ3.mesh(geo(drone ? 'drone' : Math.random() < 0.5 ? 'rockA' : 'rockB')));
    if (!drone) m.scale.set(r, r, r);
    // rocks drift sideways and bounce off the edges, so a lane that looks clear may not stay clear
    foes.push({ x: RZ.rnd(-XW + r, XW - r), z: FAR, r: r, drone: drone, hp: drone ? 2 : big ? 3 : 1, mesh: m, vr: RZ.rnd(-2, 2),
      vx: drone ? 0 : RZ.rnd(-1, 1) * Math.min(3.2, 0.6 + RZ.lvl * 0.22),
      vz: (drone ? 4.4 : RZ.rnd(5.5, 9.5)) * Math.min(2.4, 1 + 0.05 * RZ.lvl), ph: Math.random() * 6, fire: RZ.rnd(1, 2.5), big: big });
  }
  function kill(arr, i) { RZ3.remove(arr[i].mesh); arr.splice(i, 1); }
  function hurt() {
    if (inv > 0) return;
    lives--; inv = 1.8; power = 0; RZ.shake(6, 0.25); RZ.flash('#ff3b3b', 0.28); RZ.sfx('boom'); RZ.haptic('heavy');
    boom({ x: ship.position.x, z: SHIP_Z }, ['#35f0ff', '#fff', '#ff8a1e'], 30);
    if (lives <= 0) { done = true; ship.visible = false; RZ.end({ title: 'Ship destroyed', text: 'You reached wave ' + wave + ' of ' + waves + '.' }); }
  }

  RZ.start({
    gl: true,
    help: 'DRAG anywhere to move your ship. It fires on its own.\nDodge rocks and drone fire. You have 3 lives.',
    init: function () {
      var i, cam = RZ3.cam;
      RZ3.reset({ sky: ['#04041a', '#0b0f3a', '#2a0f52'], fov: 56, night: true });
      cam.position.set(0, 10.5, 14); cam.lookAt(0, 0, -5);
      XW = RZ3.halfWidth(13) * 0.74; // 13 = depth of the ship in front of the camera; the margin keeps the wings on screen
      var pos = []; for (i = 0; i < 520; i++) pos.push(RZ.rnd(-34, 34), RZ.rnd(-16, -3), RZ.rnd(-90, 16));
      var sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      stars = RZ3.add(new T.Points(sg, RZ3.own(new T.PointsMaterial({ color: '#ffffff', size: 0.22, sizeAttenuation: true }))));
      var neb = RZ3.tex(128, 128, function (x) { var g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
      [['#7c3aed', -14, -30], ['#06b6d4', 16, -55], ['#ec4899', -6, -78]].forEach(function (n) {
        var m = new T.Mesh(new T.PlaneGeometry(60, 60), RZ3.own(new T.MeshBasicMaterial({ map: neb, color: n[0], transparent: true, depthWrite: false, opacity: 0.55 })));
        m.rotation.x = -HP; m.position.set(n[1], -18, n[2]); RZ3.add(m);
      });
      ship = RZ3.add(RZ3.mesh(geo('ship'))); ship.position.set(0, 0, SHIP_Z); tx = 0;
      flame = new T.Mesh(new T.ConeGeometry(0.2, 0.8, 6), RZ3.own(new T.MeshBasicMaterial({ color: '#ffb02e' }))); flame.rotation.x = HP; flame.position.set(0, 0, 1.6); ship.add(flame);
      shield = new T.Mesh(new T.TorusGeometry(1.5, 0.05, 6, 24), RZ3.own(new T.MeshBasicMaterial({ color: '#7dff8a' }))); shield.rotation.x = HP; ship.add(shield);
      // after a hit the ship stays visible inside a pulsing white ring (an on/off blink on a moving ship reads as two ships)
      guard = new T.Mesh(new T.TorusGeometry(1.75, 0.07, 6, 28), RZ3.own(new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 }))); guard.rotation.x = HP; ship.add(guard);
      shots = []; foes = []; eshots = []; drops = []; wave = 0; lives = 3; inv = 0; power = 0; fireT = 0; coin = null; done = false; between = 0;
      waves = 6 + Math.min(4, RZ.stage);
      startWave();
    },
    // relative drag: the ship follows finger movement from anywhere on screen (1.5x), so the thumb never
    // has to cover the ship or reach the screen edges, where Android's back gesture would pause the game
    down: function (x) { lastX = x; },
    grab: function (x) { lastX = x; }, // another finger took over: re-anchor so the ship does not jump
    move: function (x) { tx = RZ.clamp(tx + ((x - lastX) / RZ.W) * 2 * XW * 1.5, -XW + 0.9, XW - 0.9); lastX = x; },
    update: function (dt) {
      if (done) return;
      var i, j, f, s, sx = ship.position.x, a = stars.geometry.attributes.position;
      var nx = RZ.clamp(RZ.lerp(sx, tx, Math.min(1, dt * 18)), -XW + 0.9, XW - 0.9);
      ship.rotation.z = RZ.lerp(ship.rotation.z, RZ.clamp(-(nx - sx) / (dt || 0.016) / 22, -0.5, 0.5), Math.min(1, dt * 6)); ship.position.x = sx = nx;
      if (inv > 0) inv -= dt; if (power > 0) power -= dt;
      for (i = 2; i < a.array.length; i += 3) { a.array[i] += 26 * dt; if (a.array[i] > 16) a.array[i] = -90; } a.needsUpdate = true;
      fireT -= dt;
      if (fireT <= 0) {
        fireT = 0.17; RZ.sfx('shoot');
        (power > 0 ? [-0.75, 0.75] : [0]).forEach(function (o) { var m = RZ3.add(new T.Mesh(shotGeo, cyan)); m.position.set(sx + o, 0, SHIP_Z - 1.4); shots.push({ mesh: m }); });
      }
      for (i = shots.length - 1; i >= 0; i--) { shots[i].mesh.position.z -= 34 * dt; if (shots[i].mesh.position.z < FAR - 4) kill(shots, i); }
      if (toSpawn > 0) { spawnT -= dt; if (spawnT <= 0) {
        spawnFoe(); toSpawn--;
        if (toSpawn > 0 && Math.random() < Math.min(0.4, RZ.lvl * 0.035)) { spawnFoe(); toSpawn--; } // sometimes two arrive together
        spawnT = Math.max(0.26, 0.75 - wave * 0.04 - RZ.lvl * 0.015);
      } }
      for (i = foes.length - 1; i >= 0; i--) {
        f = foes[i]; f.z += f.vz * dt;
        if (f.drone) {
          f.x = RZ.clamp(f.x + Math.sin(RZ.t * 2 + f.ph) * 5 * dt, -XW + 1, XW - 1); f.mesh.rotation.y += dt * 2;
          f.fire -= dt; if (f.fire <= 0 && f.z > -30 && f.z < -6) { f.fire = RZ.rnd(1.6, 3) / Math.min(2.6, 1 + 0.06 * RZ.lvl); var em = RZ3.add(new T.Mesh(ballGeo, pink)); em.position.set(f.x, 0, f.z + 1); eshots.push({ mesh: em, vx: RZ.clamp((sx - f.x) * 0.5, -4, 4) }); }
        } else {
          f.x += f.vx * dt; if (Math.abs(f.x) > XW - f.r) { f.x = RZ.clamp(f.x, -XW + f.r, XW - f.r); f.vx = -f.vx; }
          f.mesh.rotation.x += f.vr * dt; f.mesh.rotation.y += f.vr * 0.7 * dt;
        }
        f.mesh.position.set(f.x, 0, f.z);
        for (j = shots.length - 1; j >= 0; j--) {
          s = shots[j].mesh.position;
          if (Math.abs(s.x - f.x) < f.r + 0.2 && Math.abs(s.z - f.z) < f.r + 0.6) {
            kill(shots, j); f.hp--;
            if (f.hp <= 0) {
              RZ.add(f.drone ? 25 : f.big ? 20 : 10); RZ.sfx('hit');
              boom(f, f.drone ? ['#ff3df0', '#fff', '#35f0ff'] : ['#b9a58c', '#7d6a55', '#fff'], f.drone ? 20 : 14);
              if (f.drone && Math.random() < 0.16) { var dm = RZ3.add(new T.Mesh(new T.BoxGeometry(0.8, 0.8, 0.8), green)); dm.position.set(f.x, 0, f.z); drops.push({ mesh: dm }); }
              kill(foes, i); f = null; break;
            } else { f.mesh.scale.multiplyScalar(0.93); }
          }
        }
        if (!f) continue;
        if (Math.hypot(f.x - sx, f.z - SHIP_Z) < f.r + 0.8) { boom(f, '#fff', 12); kill(foes, i); hurt(); if (done) return; continue; }
        if (f.z > 11) kill(foes, i);
      }
      for (i = eshots.length - 1; i >= 0; i--) {
        s = eshots[i].mesh.position; s.x += eshots[i].vx * dt; s.z += 13 * dt;
        if (Math.hypot(s.x - sx, s.z - SHIP_Z) < 0.95) { kill(eshots, i); hurt(); if (done) return; continue; }
        if (s.z > 11) kill(eshots, i);
      }
      for (i = drops.length - 1; i >= 0; i--) {
        s = drops[i].mesh.position; s.z += 6 * dt; drops[i].mesh.rotation.y += dt * 3; drops[i].mesh.rotation.x += dt * 2;
        if (Math.hypot(s.x - sx, s.z - SHIP_Z) < 1.5) { power = 8; kill(drops, i); RZ.sfx('good'); RZ.popup('DOUBLE SHOT', RZ.W / 2, RZ.H * 0.6, '#7dff8a', 20); }
        else if (s.z > 11) kill(drops, i);
      }
      if (!coin) { var tk = RZ.bonusDue(); if (tk) { coin = { tk: tk, mesh: RZ3.add(RZ3.coin()) }; coin.mesh.position.set(RZ.rnd(-XW + 1, XW - 1), 0, FAR); coin.mesh.rotation.x = -0.9; } }
      else {
        s = coin.mesh.position; s.z += 6.5 * dt; coin.mesh.rotation.z += dt * 4;
        if (Math.hypot(s.x - sx, s.z - SHIP_Z) < 1.6) { var cp = RZ3.screen(s.x, 0, s.z); RZ.bonusGot(coin.tk, cp.x, cp.y); RZ3.remove(coin.mesh); coin = null; }
        else if (s.z > 11) { RZ.bonusMissed(coin.tk); RZ3.remove(coin.mesh); coin = null; }
      }
      if (toSpawn <= 0 && foes.length === 0) {
        between += dt;
        if (between > 1) { if (wave >= waves) { done = true; RZ.add(100); RZ.end({ win: true, title: 'Sector cleared!', text: 'All ' + waves + ' waves swept. Bonus +100' }); } else startWave(); }
      }
      RZ.info('Wave ' + wave + '/' + waves + '   ' + '♥♥♥'.slice(0, lives));
    },
    draw: function () {
      ship.visible = lives > 0;
      guard.visible = inv > 0; guard.material.opacity = 0.35 + 0.55 * Math.abs(Math.sin(RZ.t * 9)); var gs = 1 + 0.08 * Math.sin(RZ.t * 9); guard.scale.set(gs, gs, 1);
      flame.scale.set(1, 0.7 + Math.random() * 0.8, 1); shield.visible = power > 0; shield.rotation.z = RZ.t * 3;
    }
  });
})();

// Feather Glide (3D): tap to flap a low-poly bird through gaps between rock spires,
// with hills and clouds drifting behind. The sky turns from day to sunset to night.
(function () {
  'use strict';
  var RZ = window.RZ, RZ3 = window.RZ3;
  if (!RZ3 || !RZ3.ok) return;
  var T = window.THREE, B = RZ3.B, C = RZ3.C, S = RZ3.S, HP = Math.PI / 2, BX = -0.9, GROUND = -5.4, CEIL = 7.2, GW = 1.5, SPACE = 5.6;
  var bird, wingL, wingR, vy, wing, gates, passed, target, speed, gap, dead, deadT, done, hills, clouds, stripes, skyStep;
  var spire = null, featherGeo = null;

  function setSky(p) {
    var top = p < 0.5 ? ['#2f9bff', '#ff8a5c'] : ['#ff8a5c', '#0b1038'], bot = p < 0.5 ? ['#c9efff', '#ffd9a0'] : ['#ffd9a0', '#3a2a7a'], k = p < 0.5 ? p * 2 : (p - 0.5) * 2;
    function mix(a, b) { var r = [], j; for (j = 1; j < 7; j += 2) r.push(Math.round(RZ.lerp(parseInt(a.substr(j, 2), 16), parseInt(b.substr(j, 2), 16), k))); return 'rgb(' + r.join(',') + ')'; }
    var b2 = mix(bot[0], bot[1]); RZ3.sky([mix(top[0], top[1]), b2]); if (RZ3.scene.fog) RZ3.scene.fog.color.set(b2);
  }
  function gateY(g) { return g.gy + Math.sin(RZ.t * 1.6 + g.ph) * g.mv; }
  function addGate(x) {
    var g = { x: x, gy: RZ.rnd(-2.6, 3.2), gap: gap, hit: false, ph: Math.random() * 6, mv: RZ.rnd(0.4, 0.5 + Math.min(1, RZ.lvl * 0.07)), feather: null, coin: null, tk: null };
    g.bot = RZ3.add(RZ3.mesh(spire)); g.top = RZ3.add(RZ3.mesh(spire)); g.top.rotation.z = Math.PI;
    if (gates.length + passed < target) { var tk = RZ.bonusDue(); if (tk) { g.tk = tk; g.coin = RZ3.add(RZ3.coin()); g.coin.scale.set(0.75, 0.75, 0.75); } }
    if (!g.tk && Math.random() < 0.45) g.feather = RZ3.add(RZ3.mesh(featherGeo, RZ3.M.glow));
    gates.push(g);
  }
  function dropGate(g) { RZ3.remove(g.bot); RZ3.remove(g.top); RZ3.remove(g.feather); RZ3.remove(g.coin); }
  function die() {
    if (dead) return;
    dead = true; deadT = 0; RZ.shake(10, 0.35); RZ.sfx('boom'); RZ.haptic('error');
    var p = RZ3.screen(BX, bird.position.y, 0); RZ.burst(p.x, p.y, ['#ffd54a', '#ff8a1e', '#fff'], 26, 260, 5);
  }

  RZ.start({
    gl: true,
    help: 'TAP to flap. Fly through the gaps.\nGrab feathers for extra points.',
    init: function () {
      var i, m, parts;
      RZ3.reset({ fog: ['#c9efff', 26, 75], fov: 50 }); skyStep = -1; setSky(0);
      RZ3.cam.position.set(1.4, 0.6, 17); RZ3.cam.lookAt(1.4, 0.4, 0);
      if (!spire) { // column hanging down from y = 0 with a grassy cap; flipped for the top one
        spire = RZ3.geo([B(GW, 22, GW, '#a98464', [0, -11.3, 0]), B(GW + 0.5, 0.5, GW + 0.5, '#3fbf5f', [0, -0.25, 0]), B(GW + 0.52, 0.16, GW + 0.52, '#69dd82', [0, -0.06, 0]),
          B(0.5, 0.18, GW + 0.04, '#7a5a43', [-0.3, -2.4, 0]), B(0.6, 0.18, GW + 0.04, '#7a5a43', [0.25, -5.1, 0]), B(0.5, 0.18, GW + 0.04, '#7a5a43', [-0.1, -8.2, 0])]); spire.keep = true;
        featherGeo = RZ3.geo([{ g: new T.ConeGeometry(0.16, 0.9, 5), c: '#7df9ff', r: [0, 0, -0.5] }, B(0.04, 1.1, 0.04, '#ffffff', [0, 0, 0], [0, 0, -0.5])]); featherGeo.keep = true;
      }
      // ground with scrolling grass tufts
      RZ3.add(RZ3.mesh(RZ3.geo([B(80, 6, 14, '#4a3423', [0, GROUND - 3.2, -2]), B(80, 0.4, 14, '#3fbf5f', [0, GROUND - 0.2, -2])])));
      stripes = []; for (i = 0; i < 22; i++) { m = RZ3.add(RZ3.mesh(RZ3.geo([B(0.9, 0.12, 0.5, '#69dd82')]))); m.position.set(i * 1.6 - 14, GROUND + 0.02, RZ.rnd(-1, 3.5)); stripes.push(m); }
      // three rows of hills at different depths (period 40 so they can wrap)
      hills = [];
      [['#2f8a63', -9, 1], ['#4a6fa0', -20, 1.7], ['#6f8fc4', -34, 2.6]].forEach(function (L, li) {
        parts = [];
        for (i = -8; i < 16; i++) { var h = (2.2 + 1.6 * Math.abs(Math.sin(i * 1.7 + li))) * L[2]; parts.push({ g: new T.ConeGeometry(3.2 * L[2], h * 2, 6), c: L[0], p: [i * 5 * L[2] * 0.62, GROUND + h * 0.6, 0] }); }
        m = RZ3.add(RZ3.mesh(RZ3.geo(parts))); m.position.z = L[1]; m.par = 0.18 / (li + 1); m.period = 5 * L[2] * 0.62 * 8; hills.push(m);
      });
      clouds = []; for (i = 0; i < 7; i++) {
        m = new T.Mesh(new T.SphereGeometry(1, 8, 6), RZ3.own(new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, fog: false })));
        m.scale.set(RZ.rnd(1.6, 3), RZ.rnd(0.5, 0.8), 1); m.position.set(RZ.rnd(-12, 16), RZ.rnd(1.5, 7), RZ.rnd(-16, -6)); clouds.push(RZ3.add(m));
      }
      m = new T.Mesh(new T.CircleGeometry(3, 24), RZ3.own(new T.MeshBasicMaterial({ color: '#fff6d6', fog: false }))); m.position.set(7, 8, -45); RZ3.add(m);
      // bird: body + two wings that flap
      bird = RZ3.add(RZ3.mesh(RZ3.geo([S(0.5, '#ffcf33', [0, 0, 0], [1.15, 0.95, 0.9]), S(0.3, '#fff7d6', [0.12, -0.2, 0], [1.1, 0.8, 0.8]),
        { g: new T.ConeGeometry(0.17, 0.5, 5), c: '#ff5a3c', p: [0.72, 0.0, 0], r: [0, 0, -HP] }, S(0.13, '#ffffff', [0.36, 0.2, 0.3]), S(0.13, '#ffffff', [0.36, 0.2, -0.3]),
        S(0.07, '#1b1340', [0.42, 0.21, 0.4]), S(0.07, '#1b1340', [0.42, 0.21, -0.4]), B(0.5, 0.08, 0.5, '#ff8a1e', [-0.7, 0.05, 0], [0, 0, 0.35]), C(0.03, 0.03, 0.3, '#ff8a1e', [0, -0.55, 0.12], null, 4), C(0.03, 0.03, 0.3, '#ff8a1e', [0, -0.55, -0.12], null, 4)])));
      var wg = RZ3.geo([B(0.6, 0.07, 0.75, '#ffb000', [0, 0, 0.42])]);
      wingL = RZ3.mesh(wg); wingL.position.set(-0.05, 0.12, 0.3); bird.add(wingL);
      wingR = RZ3.mesh(wg); wingR.position.set(-0.05, 0.12, -0.3); wingR.rotation.y = Math.PI; bird.add(wingR);
      bird.position.set(BX, 1, 0); vy = 0; wing = 9;
      gates = []; passed = 0; dead = false; deadT = 0; done = false;
      target = 18 + 5 * RZ.stage; speed = Math.min(7.6, 4.2 + 0.26 * RZ.lvl); gap = Math.max(2.5, 3.9 - 0.14 * RZ.lvl);
      for (i = 0; i < 4; i++) addGate(8 + i * SPACE);
    },
    down: function () { if (!dead) { vy = 8.9; wing = 0; RZ.sfx('jump'); } },
    update: function (dt) {
      if (done) return;
      var i, g, y = bird.position.y, p;
      if (dead) { deadT += dt; vy -= 34 * dt; bird.position.y = Math.max(GROUND + 0.4, y + vy * dt); bird.rotation.z -= dt * 9;
        if (deadT > 0.6) { done = true; RZ.end({ title: 'Crashed!', text: 'You cleared ' + passed + ' of ' + target + ' gates.', delay: 200 }); } return; }
      if (RZ.t > 0.7) vy -= 26 * dt;
      y += vy * dt; wing += dt;
      if (y > CEIL) { y = CEIL; vy = 0; }
      bird.position.y = y;
      if (y < GROUND + 0.45) return die();
      for (i = 0; i < hills.length; i++) { hills[i].position.x -= speed * hills[i].par * dt; if (hills[i].position.x < -hills[i].period) hills[i].position.x += hills[i].period; }
      for (i = 0; i < clouds.length; i++) { clouds[i].position.x -= speed * 0.12 * dt; if (clouds[i].position.x < -14) clouds[i].position.x = 18; }
      for (i = 0; i < stripes.length; i++) { stripes[i].position.x -= speed * dt; if (stripes[i].position.x < -14) stripes[i].position.x += 35; }
      for (i = gates.length - 1; i >= 0; i--) {
        g = gates[i]; g.x -= speed * dt;
        var cy = gateY(g);
        if (BX + 0.4 > g.x - GW / 2 && BX - 0.4 < g.x + GW / 2 && (y + 0.38 > cy + g.gap / 2 || y - 0.38 < cy - g.gap / 2)) return die();
        if (g.feather && Math.abs(g.x - BX) < 0.8 && Math.abs(cy - y) < 0.9) { RZ3.remove(g.feather); g.feather = null; RZ.add(3); RZ.sfx('good'); p = RZ3.screen(g.x, cy, 0); RZ.popup('+3', p.x, p.y - 16, '#7df9ff', 18); RZ.burst(p.x, p.y, '#7df9ff', 8, 120, 3); }
        if (g.coin && Math.abs(g.x - BX) < 0.95 && Math.abs(cy - y) < 1.05) { p = RZ3.screen(g.x, cy, 0); RZ.bonusGot(g.tk, p.x, p.y); RZ3.remove(g.coin); g.coin = null; g.tk = null; }
        if (!g.hit && g.x + GW / 2 < BX - 0.45) {
          g.hit = true; passed++; RZ.add(5); RZ.sfx('tick');
          if (g.tk) { RZ.bonusMissed(g.tk); RZ3.remove(g.coin); g.coin = null; g.tk = null; }
          if (passed >= target) { done = true; RZ.add(50); RZ.end({ win: true, title: 'All gates cleared!', text: 'Flight bonus +50' }); return; }
        }
        if (g.x < -9) { dropGate(g); gates.splice(i, 1); }
      }
      if (gates.length && gates[gates.length - 1].x < 14) addGate(gates[gates.length - 1].x + SPACE);
      var st = Math.floor((passed / Math.max(1, target)) * 10); if (st !== skyStep) { skyStep = st; setSky(Math.min(1, passed / Math.max(1, target))); }
      RZ.info('Gates ' + passed + ' / ' + target);
    },
    draw: function () {
      var t = RZ.t, i, g, cy, fl;
      if (!dead) bird.rotation.z = RZ.clamp(vy * 0.065, -1.0, 0.55);
      fl = Math.sin(Math.min(wing, 0.45) * 26) * 1.1 * Math.max(0, 1 - wing * 2.2) + Math.sin(t * 10) * 0.28;
      wingL.rotation.x = -fl; wingR.rotation.x = -fl;
      for (i = 0; i < gates.length; i++) {
        g = gates[i]; cy = gateY(g);
        g.bot.position.set(g.x, cy - g.gap / 2, 0); g.top.position.set(g.x, cy + g.gap / 2, 0);
        if (g.feather) { g.feather.position.set(g.x, cy + Math.sin(t * 4 + i) * 0.18, 0); g.feather.rotation.y = t * 2; }
        if (g.coin) { g.coin.position.set(g.x, cy, 0); g.coin.rotation.y = t * 4; }
      }
    }
  });
})();

// Star Sweep: drag to fly, the ship fires by itself. Clear waves of asteroids and drones.
// 3 lives. Drones sometimes drop a double-shot power-up. Goal: clear every wave.
(function () {
  'use strict';
  var RZ = window.RZ;
  var ship, shots, foes, eshots, stars, wave, waves, toSpawn, spawnT, fireT, lives, inv, power, drops, coin, done, between;

  function startWave() {
    wave++; toSpawn = 6 + wave * 2 + Math.round(Math.min(26, RZ.lvl)); spawnT = 0.8; between = 0;
    RZ.popup('WAVE ' + wave, RZ.W / 2, RZ.H * 0.4, '#7df9ff', 34);
  }
  function spawnFoe() {
    var W = RZ.W, drone = Math.random() < Math.min(0.65, 0.2 + wave * 0.06 + RZ.lvl * 0.02), big = !drone && Math.random() < 0.35, i, pts = [];
    var r = drone ? 15 : big ? 30 : 18;
    if (!drone) for (i = 0; i < 9; i++) pts.push(RZ.rnd(0.72, 1.1));
    foes.push({ x: RZ.rnd(r + 6, W - r - 6), y: -r - 10, r: r, drone: drone, hp: drone ? 2 : big ? 3 : 1, pts: pts, rot: Math.random() * 6, vr: RZ.rnd(-2, 2),
      vy: (drone ? 70 : RZ.rnd(80, 150)) * Math.min(2.4, 1 + 0.05 * RZ.lvl), ph: Math.random() * 6, fire: RZ.rnd(1, 2.5), flash: 0 });
  }
  function hurt() {
    if (inv > 0) return;
    lives--; inv = 1.8; power = 0; RZ.shake(12, 0.4); RZ.flash('#ff3b3b', 0.4); RZ.sfx('boom'); RZ.haptic('heavy');
    RZ.burst(ship.x, ship.y, ['#35f0ff', '#fff', '#ff8a1e'], 30, 300, 5, 0);
    if (lives <= 0) { done = true; RZ.end({ title: 'Ship destroyed', text: 'You reached wave ' + wave + ' of ' + waves + '.' }); }
  }

  RZ.start({
    help: 'DRAG to move your ship. It fires on its own.\nDodge rocks and drone fire. You have 3 lives.',
    init: function () {
      var W = RZ.W, H = RZ.H, i;
      ship = { x: W / 2, y: H * 0.84, tx: W / 2, tilt: 0 };
      shots = []; foes = []; eshots = []; drops = []; wave = 0; lives = 3; inv = 0; power = 0; fireT = 0; coin = null; done = false; between = 0;
      waves = 6 + Math.min(4, RZ.stage);
      stars = []; for (i = 0; i < 110; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, z: RZ.rnd(0.3, 1) });
      startWave();
    },
    down: function (x) { ship.tx = x; },
    move: function (x) { ship.tx = x; },
    update: function (dt) {
      if (done) return;
      var W = RZ.W, H = RZ.H, i, j, f, s;
      var px = ship.x; ship.x = RZ.clamp(RZ.lerp(ship.x, ship.tx, Math.min(1, dt * 14)), 22, W - 22); ship.tilt = RZ.lerp(ship.tilt, RZ.clamp((ship.x - px) / (dt || 0.016) / 600, -1, 1), Math.min(1, dt * 10));
      if (inv > 0) inv -= dt; if (power > 0) power -= dt;
      for (i = 0; i < stars.length; i++) { s = stars[i]; s.y += (40 + 160 * s.z) * dt; if (s.y > H) { s.y = 0; s.x = Math.random() * W; } }
      fireT -= dt;
      if (fireT <= 0) {
        fireT = 0.17; RZ.sfx('shoot');
        if (power > 0) { shots.push({ x: ship.x - 11, y: ship.y - 20 }); shots.push({ x: ship.x + 11, y: ship.y - 20 }); } else shots.push({ x: ship.x, y: ship.y - 24 });
      }
      for (i = shots.length - 1; i >= 0; i--) { shots[i].y -= 640 * dt; if (shots[i].y < -20) shots.splice(i, 1); }
      if (toSpawn > 0) { spawnT -= dt; if (spawnT <= 0) { spawnFoe(); toSpawn--; spawnT = Math.max(0.26, 0.75 - wave * 0.04 - RZ.lvl * 0.015); } }
      for (i = foes.length - 1; i >= 0; i--) {
        f = foes[i]; f.y += f.vy * dt; f.rot += f.vr * dt; if (f.flash > 0) f.flash -= dt;
        if (f.drone) {
          f.x = RZ.clamp(f.x + Math.sin(RZ.t * 2 + f.ph) * 110 * dt, f.r, W - f.r);
          f.fire -= dt; if (f.fire <= 0 && f.y > 20 && f.y < H * 0.6) { f.fire = RZ.rnd(1.6, 3) / Math.min(2.6, 1 + 0.06 * RZ.lvl); eshots.push({ x: f.x, y: f.y + f.r, vx: RZ.clamp((ship.x - f.x) * 0.5, -90, 90), vy: 250 }); }
        }
        for (j = shots.length - 1; j >= 0; j--) {
          s = shots[j];
          if (Math.abs(s.x - f.x) < f.r + 4 && Math.abs(s.y - f.y) < f.r + 8) {
            shots.splice(j, 1); f.hp--; f.flash = 0.08;
            if (f.hp <= 0) {
              RZ.add(f.drone ? 25 : f.r > 24 ? 20 : 10); RZ.sfx('hit');
              RZ.burst(f.x, f.y, f.drone ? ['#ff3df0', '#fff', '#35f0ff'] : ['#b9a58c', '#7d6a55', '#fff'], f.drone ? 20 : 14, 220, 4, 0);
              if (f.drone && Math.random() < 0.16) drops.push({ x: f.x, y: f.y });
              foes.splice(i, 1); f = null; break;
            }
          }
        }
        if (!f) continue;
        if (Math.hypot(f.x - ship.x, f.y - ship.y) < f.r + 15) { hurt(); foes.splice(i, 1); RZ.burst(f.x, f.y, '#fff', 12, 200, 4, 0); if (done) return; continue; }
        if (f.y > H + 50) foes.splice(i, 1);
      }
      for (i = eshots.length - 1; i >= 0; i--) {
        s = eshots[i]; s.x += s.vx * dt; s.y += s.vy * dt;
        if (Math.hypot(s.x - ship.x, s.y - ship.y) < 17) { eshots.splice(i, 1); hurt(); if (done) return; continue; }
        if (s.y > H + 20) eshots.splice(i, 1);
      }
      for (i = drops.length - 1; i >= 0; i--) {
        s = drops[i]; s.y += 120 * dt;
        if (Math.hypot(s.x - ship.x, s.y - ship.y) < 30) { power = 8; drops.splice(i, 1); RZ.sfx('good'); RZ.popup('DOUBLE SHOT', ship.x, ship.y - 40, '#7dff8a', 20); }
        else if (s.y > H + 20) drops.splice(i, 1);
      }
      if (!coin) { var tk = RZ.bonusDue(); if (tk) coin = { x: RZ.rnd(40, W - 40), y: -20, tk: tk }; }
      else { coin.y += 105 * dt;
        if (Math.hypot(coin.x - ship.x, coin.y - ship.y) < 34) { RZ.bonusGot(coin.tk, coin.x, coin.y); coin = null; }
        else if (coin.y > H + 30) { RZ.bonusMissed(coin.tk); coin = null; } }
      if (toSpawn <= 0 && foes.length === 0) {
        between += dt;
        if (between > 1) { if (wave >= waves) { done = true; RZ.add(100); RZ.end({ win: true, title: 'Sector cleared!', text: 'All ' + waves + ' waves swept. Bonus +100' }); } else startWave(); }
      }
      RZ.info('Wave ' + wave + '/' + waves + '   ' + '♥♥♥'.slice(0, lives));
    },
    draw: function (c) {
      var W = RZ.W, H = RZ.H, t = RZ.t, i, f, s;
      c.fillStyle = RZ.lg(c, 0, 0, 0, H, ['#04041a', '#0b0f3a', '#1a0b3d']); c.fillRect(0, 0, W, H);
      var neb = [[0.2, 0.25, '120,60,255'], [0.85, 0.5, '0,200,220'], [0.35, 0.8, '255,60,160']];
      for (i = 0; i < 3; i++) { var nx = W * neb[i][0], ny = H * neb[i][1] + Math.sin(t * 0.2 + i) * 20; c.fillStyle = RZ.rg(c, nx, ny, 10, W * 0.6, ['rgba(' + neb[i][2] + ',.22)', 'rgba(' + neb[i][2] + ',0)']); c.fillRect(0, 0, W, H); }
      for (i = 0; i < stars.length; i++) { s = stars[i]; c.globalAlpha = 0.3 + s.z * 0.7; c.fillStyle = '#fff'; c.fillRect(s.x, s.y, 1 + s.z * 1.4, 1 + s.z * 3); }
      c.globalAlpha = 1;
      for (i = 0; i < shots.length; i++) { s = shots[i]; c.fillStyle = 'rgba(53,240,255,.35)'; RZ.rr(c, s.x - 5, s.y - 12, 10, 26, 5); c.fill(); c.fillStyle = '#eaffff'; RZ.rr(c, s.x - 2, s.y - 10, 4, 20, 2); c.fill(); }
      for (i = 0; i < eshots.length; i++) { s = eshots[i]; c.fillStyle = 'rgba(255,61,240,.4)'; c.beginPath(); c.arc(s.x, s.y, 9, 0, 6.3); c.fill(); c.fillStyle = '#ffd6fb'; c.beginPath(); c.arc(s.x, s.y, 4, 0, 6.3); c.fill(); }
      for (i = 0; i < foes.length; i++) {
        f = foes[i]; c.save(); c.translate(f.x, f.y);
        if (f.drone) {
          c.fillStyle = 'rgba(255,61,240,.25)'; c.beginPath(); c.arc(0, 0, f.r * 1.7, 0, 6.3); c.fill();
          c.fillStyle = f.flash > 0 ? '#fff' : RZ.lg(c, 0, -f.r, 0, f.r, ['#ff7df5', '#8a1fb5']);
          c.beginPath(); c.moveTo(0, f.r); c.lineTo(-f.r * 1.2, -f.r * 0.5); c.lineTo(-f.r * 0.4, -f.r * 0.2); c.lineTo(0, -f.r); c.lineTo(f.r * 0.4, -f.r * 0.2); c.lineTo(f.r * 1.2, -f.r * 0.5); c.closePath(); c.fill();
          c.fillStyle = '#35f0ff'; c.beginPath(); c.arc(0, 0, f.r * 0.3, 0, 6.3); c.fill();
        } else {
          c.rotate(f.rot); c.fillStyle = f.flash > 0 ? '#fff' : RZ.rg(c, -f.r * 0.3, -f.r * 0.3, 2, f.r * 1.2, ['#c9b79e', '#8a7660', '#4f4234']);
          c.beginPath(); for (var k = 0; k < f.pts.length; k++) { var an = (k / f.pts.length) * 6.283, rr = f.r * f.pts[k]; if (k) c.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); else c.moveTo(Math.cos(an) * rr, Math.sin(an) * rr); } c.closePath(); c.fill();
          c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.arc(f.r * 0.25, f.r * 0.1, f.r * 0.22, 0, 6.3); c.arc(-f.r * 0.3, -f.r * 0.25, f.r * 0.14, 0, 6.3); c.fill();
        }
        c.restore();
      }
      for (i = 0; i < drops.length; i++) { s = drops[i]; c.fillStyle = 'rgba(125,255,138,.3)'; c.beginPath(); c.arc(s.x, s.y, 20, 0, 6.3); c.fill(); c.fillStyle = '#7dff8a'; RZ.rr(c, s.x - 11, s.y - 11, 22, 22, 6); c.fill(); c.fillStyle = '#0b3d1a'; c.font = '900 15px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('x2', s.x, s.y + 1); }
      if (coin) RZ.drawCoin(c, coin.x, coin.y, 16, t);
      // ship
      if (lives > 0 && !(inv > 0 && Math.floor(t * 14) % 2 === 0)) {
        c.save(); c.translate(ship.x, ship.y); c.rotate(ship.tilt * 0.3);
        var fl = 14 + Math.random() * 12;
        c.fillStyle = '#ff8a1e'; c.beginPath(); c.moveTo(-7, 16); c.lineTo(0, 16 + fl); c.lineTo(7, 16); c.fill(); c.fillStyle = '#fff3a0'; c.beginPath(); c.moveTo(-3.5, 16); c.lineTo(0, 16 + fl * 0.55); c.lineTo(3.5, 16); c.fill();
        c.fillStyle = 'rgba(53,240,255,.22)'; c.beginPath(); c.arc(0, 0, 34, 0, 6.3); c.fill();
        c.fillStyle = RZ.lg(c, -22, 0, 22, 0, ['#1b6dff', '#7df9ff', '#1b6dff']);
        c.beginPath(); c.moveTo(0, -26); c.lineTo(9, -4); c.lineTo(24, 14); c.lineTo(8, 12); c.lineTo(0, 18); c.lineTo(-8, 12); c.lineTo(-24, 14); c.lineTo(-9, -4); c.closePath(); c.fill();
        c.fillStyle = '#0b1a4a'; c.beginPath(); c.ellipse(0, -6, 4.5, 9, 0, 0, 6.3); c.fill(); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(-1.2, -9, 1.6, 3.4, 0, 0, 6.3); c.fill();
        if (power > 0) { c.strokeStyle = 'rgba(125,255,138,.8)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 30, 0, 6.3); c.stroke(); }
        c.restore();
      }
    }
  });
})();

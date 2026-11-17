// Throttle Trail (3D): weave a bike through highway traffic. 3 lives, speed keeps rising.
// Goal: reach the checkpoint distance.
(function () {
  'use strict';
  var RZ = window.RZ, RZ3 = window.RZ3;
  if (!RZ3 || !RZ3.ok) return;
  var MAXS = 60, MPU = 1.5; // metres of track per "metre" shown on the HUD (keeps runs about a minute)
  var tk, s, px, speed, steer, lives, inv, cars, coin, near, target, done, me;
  var COLS = [['#35c2ff', '#1b7fb5'], ['#ff8a1e', '#b85a08'], ['#7bd957', '#3f8f2a'], ['#f4f6fb', '#9aa3b5'], ['#b388ff', '#6b3fd1'], ['#ffd54a', '#c79200']];
  var THEMES = ['pine-pass', 'ember-canyon', 'midnight-bay', 'coral-coast'];

  RZ.start({
    gl: true,
    help: 'Hold LEFT or RIGHT side to steer.\nDodge the traffic. You have 3 lives.',
    init: function () {
      var th = RZ.ROAD_THEMES[THEMES[(RZ.stage - 1) % THEMES.length]], i, L = [];
      var c = [0, 3, -4, 0, 5, -3, 0, 4, -5.5, 2, 0, -4, 5, 0], h = [0, 25, -25, 30, 0, -30, 20, 0, -20, 35, -35, 0, 15, -15];
      target = 2600 + 300 * RZ.stage;
      for (i = 0; L.length * 170 < target * MPU + 200; i++) L.push([170, c[i % c.length], h[i % h.length]]);
      RZ3.reset({ sky: th.sky, fog: [th.fog, 70, 300], night: !!th.stars, fov: 62 });
      tk = RZ3.Track(L, th, 1); tk.decorate(th.props, 10);
      s = 4; px = 0; speed = MAXS * 0.3; steer = 0; lives = 3; inv = 0; coin = null; near = 0; done = false;
      me = RZ3.add(RZ3.mesh(RZ3.model('bike')));
      cars = [];
      var gap = Math.max(26, 60 - RZ.lvl * 2.2);
      for (var z = 90; z < tk.len; z += gap * RZ.rnd(0.6, 1.4)) {
        var col = RZ.pick(COLS), truck = Math.random() < Math.min(0.4, 0.2 + RZ.lvl * 0.012);
        cars.push({ s: z, o: RZ.pick([-0.66, 0, 0.66]), sp: MAXS * RZ.rnd(0.26, 0.52), truck: truck, prev: 1, lane: 0, sw: RZ.rnd(1, 4), weave: Math.random() < Math.min(0.5, RZ.lvl * 0.03), mesh: RZ3.add(RZ3.mesh(truck ? RZ3.model('truck', col[0]) : RZ3.model('car', col[0], col[1]))) });
      }
    },
    update: function (dt) {
      if (done) return;
      var W = RZ.W, t = RZ.t, i, c, p = tk.at(s), dir = RZ.ptr.down ? (RZ.ptr.x < W / 2 ? -1 : 1) : 0;
      steer = RZ.lerp(steer, dir, Math.min(1, dt * 10));
      var sp = speed / MAXS, off = Math.abs(px) > 1.02;
      var cap = MAXS * Math.min(1.2, (0.68 + 0.32 * Math.min(1, t / 30)) * (1 + 0.012 * RZ.lvl)) * (off ? 0.4 : 1);
      speed = speed < cap ? Math.min(cap, speed + MAXS * 0.2 * dt) : Math.max(cap, speed - MAXS * 1.3 * dt);
      px += steer * dt * 2.6; px -= dt * 2 * sp * sp * p.c * 0.3; px = RZ.clamp(px, -1.9, 1.9);
      s += speed * dt; if (inv > 0) inv -= dt;
      for (i = 0; i < cars.length; i++) {
        c = cars[i]; c.s += c.sp * dt;
        if (c.weave) { // some drivers change lane as you come up behind them (slowly, so it can be read)
          if (c.s - s < 150 && c.s - s > 12) { c.sw -= dt; if (c.sw <= 0) { c.sw = RZ.rnd(2.5, 5); c.lane = c.lane === 0 ? RZ.pick([-0.66, 0.66]) : 0; c.go = true; } }
          if (c.go) c.o = RZ.lerp(c.o, c.lane, Math.min(1, dt * 1.6));
        }
        var g = c.s - s, dx = Math.abs(c.o - px);
        if (g > 320 || g < -30) continue;
        if (Math.abs(g) < (c.truck ? 4.6 : 3.3) && dx < (c.truck ? 0.34 : 0.28) && inv <= 0) {
          lives--; inv = 1.8; speed *= 0.3; RZ.shake(12, 0.4); RZ.flash('#ff3b3b', 0.35); RZ.sfx('boom'); RZ.haptic('heavy');
          RZ.burst(W / 2, RZ.H * 0.7, ['#ff7a1a', '#ffd54a', '#fff'], 30, 320, 6);
          if (lives <= 0) { done = true; RZ.end({ title: 'Wiped out!', text: 'You rode ' + Math.round(s / MPU) + ' m of ' + target + ' m.' }); return; }
        } else if (c.prev > -2 && g <= -2) { // just overtook this car
          if (dx < 0.6 && inv <= 0) { near += 5; RZ.popup('CLOSE! +5', W / 2 + (c.o > px ? 70 : -70), RZ.H * 0.6, '#7df9ff', 20); RZ.sfx('tick'); }
        }
        c.prev = g;
      }
      if (!coin) { var tok = RZ.bonusDue(); if (tok) { coin = { s: s + 110, o: RZ.pick([-0.66, 0, 0.66]), tk: tok, mesh: RZ3.add(RZ3.coin()) }; coin.mesh.scale.set(1.5, 1.5, 1.5); } }
      else {
        var cg = coin.s - s;
        if (Math.abs(cg) < 3.2 && Math.abs(coin.o - px) < 0.4) { RZ.bonusGot(coin.tk, W / 2, RZ.H * 0.6); RZ3.remove(coin.mesh); coin = null; }
        else if (cg < -8) { RZ.bonusMissed(coin.tk); RZ3.remove(coin.mesh); coin = null; }
      }
      var m = Math.round(s / MPU);
      RZ.score = m / 2 + near;
      RZ.info(m + ' / ' + target + ' m   ' + '♥♥♥'.slice(0, lives));
      if (m >= target) { done = true; RZ.score += 100; RZ.end({ win: true, title: 'Checkpoint reached!', text: 'Clean riding bonus +100' }); }
    },
    draw: function (c) {
      var W = RZ.W, H = RZ.H, t = RZ.t, i, off = px * tk.HW, k;
      tk.place(me, s, off); me.rotation.y -= steer * 0.2; me.rotation.z = -steer * 0.42;
      me.visible = !(inv > 0 && Math.floor(t * 12) % 2 === 0);
      for (i = 0; i < cars.length; i++) { k = cars[i]; k.mesh.visible = k.s - s > -20 && k.s - s < 320; if (k.mesh.visible) tk.place(k.mesh, k.s, k.o * tk.HW); }
      if (coin) { tk.place(coin.mesh, coin.s, coin.o * tk.HW, 1.5); coin.mesh.rotation.y += t * 4; }
      tk.chase(s, off, 9.5, 3.9);
      var kmh = Math.round((speed / MAXS) * 190);
      c.fillStyle = 'rgba(8,12,28,.55)'; RZ.rr(c, 12, H - 62, 96, 44, 12); c.fill();
      c.fillStyle = '#fff'; c.font = '900 22px sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(kmh, 22, H - 41);
      c.font = '700 10px sans-serif'; c.fillStyle = 'rgba(255,255,255,.7)'; c.fillText('KM/H', 66, H - 38);
      var pr = Math.min(1, s / MPU / target);
      c.fillStyle = 'rgba(8,12,28,.5)'; RZ.rr(c, W - 22, H * 0.3, 8, H * 0.4, 4); c.fill();
      c.fillStyle = '#7dff8a'; RZ.rr(c, W - 22, H * 0.3 + H * 0.4 * (1 - pr), 8, H * 0.4 * pr, 4); c.fill();
    }
  });
})();

// Throttle Trail: weave a bike through highway traffic. Speed keeps rising.
// 3 lives. Squeezing past a car scores a "close call". Goal: reach the checkpoint distance.
(function () {
  'use strict';
  var RZ = window.RZ, P = RZ.paint;
  var road, pos, px, speed, maxS, steer, prog, lives, inv, cars, coin, near, target, done;
  var COLS = [['#35c2ff', '#1b7fb5'], ['#ff8a1e', '#b85a08'], ['#7bd957', '#3f8f2a'], ['#f4f6fb', '#9aa3b5'], ['#b388ff', '#6b3fd1'], ['#ffd54a', '#c79200']];
  var THEMES = ['pine-pass', 'ember-canyon', 'midnight-bay', 'coral-coast'];

  RZ.start({
    help: 'Hold LEFT or RIGHT side to steer.\nDodge the traffic. You have 3 lives.',
    init: function () {
      var i, c = [0, 3, -4, 0, 5, -3, 0, 4, -5.5, 2, 0, -4, 5, 0], h = [0, 25, -25, 30, 0, -30, 20, 0, -20, 35, -35, 0, 15, -15];
      road = RZ.Road(RZ.ROAD_THEMES[THEMES[(RZ.stage - 1) % THEMES.length]]);
      for (i = 0; i < c.length; i++) road.add(170, c[i], h[i]);
      road.close(); road.decorate(road.theme.props, 6);
      maxS = road.SL * 60; pos = 0; px = 0; speed = maxS * 0.3; steer = 0; prog = 0; lives = 3; inv = 0; coin = null; near = 0; done = false;
      target = 2200 + 300 * RZ.stage;
      cars = [];
      var n = Math.min(46, 26 + RZ.stage * 2);
      for (i = 0; i < n; i++) cars.push({ z: road.SL * 60 + (i / n) * (road.len - road.SL * 60) + RZ.rnd(0, 400), o: RZ.pick([-0.66, 0, 0.66]),
        sp: maxS * RZ.rnd(0.3, 0.5), col: RZ.pick(COLS), truck: Math.random() < 0.22 });
    },
    update: function (dt) {
      if (done) return;
      var W = RZ.W, t = RZ.t, i, c, dir = RZ.ptr.down ? (RZ.ptr.x < W / 2 ? -1 : 1) : 0;
      steer = RZ.lerp(steer, dir, Math.min(1, dt * 10));
      var seg = road.at(pos + road.pz), sp = speed / maxS, off = Math.abs(px) > 1.02;
      var cap = maxS * Math.min(1.12, (0.62 + 0.38 * Math.min(1, t / 45)) * (1 + 0.012 * RZ.stage)) * (off ? 0.4 : 1);
      speed = speed < cap ? Math.min(cap, speed + maxS * 0.2 * dt) : Math.max(cap, speed - maxS * 1.3 * dt);
      px += steer * dt * 2.6; px -= dt * 2 * sp * sp * seg.curve * 0.3; px = RZ.clamp(px, -1.9, 1.9);
      pos = (pos + speed * dt) % road.len; prog += speed * dt; road.bgX += seg.curve * sp * dt * 90;
      if (inv > 0) inv -= dt;
      for (i = 0; i < cars.length; i++) {
        c = cars[i]; c.z = (c.z + c.sp * dt) % road.len;
        var g = RZ.gap(pos + road.pz, c.z, road.len), dx = Math.abs(c.o - px);
        if (Math.abs(g) < 240 && dx < (c.truck ? 0.4 : 0.34) && inv <= 0) {
          lives--; inv = 1.8; speed *= 0.3; RZ.shake(12, 0.4); RZ.flash('#ff3b3b', 0.35); RZ.sfx('boom'); RZ.haptic('heavy');
          RZ.burst(W / 2, RZ.H * 0.85, ['#ff7a1a', '#ffd54a', '#fff'], 30, 320, 6);
          if (lives <= 0) { done = true; RZ.end({ title: 'Wiped out!', text: 'You rode ' + Math.round(prog / 300) + ' m of ' + target + ' m.' }); return; }
        } else if (c.prev !== undefined && c.prev > -120 && g <= -120) { // just overtook this car
          if (dx < 0.72 && inv <= 0) { near += 5; RZ.popup('CLOSE! +5', W / 2 + (c.o > px ? 60 : -60), RZ.H * 0.7, '#7df9ff', 20); RZ.sfx('tick'); }
        }
        c.prev = g;
      }
      if (!coin) { var tk = RZ.bonusDue(); if (tk) coin = { z: (pos + road.pz + road.SL * 80) % road.len, o: RZ.pick([-0.66, 0, 0.66]), tk: tk }; }
      else {
        var cg = RZ.gap(pos + road.pz, coin.z, road.len);
        if (Math.abs(cg) < 210 && Math.abs(coin.o - px) < 0.4) { RZ.bonusGot(coin.tk, W / 2, RZ.H * 0.7); coin = null; }
        else if (cg < -400) { RZ.bonusMissed(coin.tk); coin = null; }
      }
      var m = Math.round(prog / 300);
      RZ.score = m / 2 + near;
      RZ.info(m + ' / ' + target + ' m   ' + '♥♥♥'.slice(0, lives));
      if (m >= target) { done = true; RZ.score += 100; RZ.end({ win: true, title: 'Checkpoint reached!', text: 'Clean riding bonus +100' }); }
    },
    draw: function (c) {
      var W = RZ.W, H = RZ.H, t = RZ.t, ents = [], i;
      road.bg(c, W, H, t);
      for (i = 0; i < cars.length; i++) (function (k) {
        ents.push({ z: k.z, o: k.o, draw: function (c2, x, y, u) { if (k.truck) P.truck(c2, x, y, 800 * u, k.col[0]); else P.car(c2, x, y, 740 * u, k.col[0], k.col[1]); } });
      })(cars[i]);
      if (coin) ents.push({ z: coin.z, o: coin.o, draw: function (c2, x, y, u) { RZ.drawCoin(c2, x, y - 330 * u, Math.max(3, 210 * u), t); } });
      road.render(c, W, H, pos, px, ents);
      P.bike(c, W / 2, H * 0.955, Math.min(W * 0.3, 150), steer, t, inv > 0 && Math.floor(t * 12) % 2 === 0);
      var kmh = Math.round((speed / maxS) * 190);
      c.fillStyle = 'rgba(8,12,28,.55)'; RZ.rr(c, 12, H - 62, 96, 44, 12); c.fill();
      c.fillStyle = '#fff'; c.font = '900 22px sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(kmh, 22, H - 41);
      c.font = '700 10px sans-serif'; c.fillStyle = 'rgba(255,255,255,.7)'; c.fillText('KM/H', 66, H - 38);
      // progress bar to the checkpoint
      var pr = Math.min(1, prog / 300 / target);
      c.fillStyle = 'rgba(8,12,28,.5)'; RZ.rr(c, W - 22, H * 0.3, 8, H * 0.4, 4); c.fill();
      c.fillStyle = '#7dff8a'; RZ.rr(c, W - 22, H * 0.3 + H * 0.4 * (1 - pr), 8, H * 0.4 * pr, 4); c.fill();
    }
  });
})();

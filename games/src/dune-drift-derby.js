// Dune Drift Derby: 2-lap buggy race against 5 rivals on one of three maps.
// Hold the left / right side of the screen to steer. Blue pads give a speed boost.
// Goal: finish 1st. Rivals get faster every stage.
(function () {
  'use strict';
  var RZ = window.RZ, P = RZ.paint, cfg = RZ.cfg;
  var LAPS = 2, road, pos, px, speed, maxS, boostT, padCool, rivals, prog, steer, coin, done, rank, hitCool;
  var COLS = [['#35c2ff', '#1b7fb5'], ['#ff4d6d', '#b3243f'], ['#7bd957', '#3f8f2a'], ['#b388ff', '#6b3fd1'], ['#ffd54a', '#c79200']];
  var LAYOUT = {
    'coral-coast': [[90, 0, 0], [220, 2.5, 0], [140, 0, 22], [200, -3.5, -22], [160, 0, 0], [240, 3, 30], [180, -2, -30], [150, 0, 0], [220, -4, 18], [200, 2, -18], [240, 0, 0]],
    'ember-canyon': [[80, 0, 0], [180, -4, 40], [160, 4.5, -20], [120, 0, 45], [220, -5, -65], [150, 3, 30], [200, 0, -30], [220, 5, 50], [180, -4.5, -50], [190, 2, 0], [240, 0, 0]],
    'midnight-bay': [[80, 0, 0], [200, 4, 0], [120, -5, 20], [180, 5.5, -20], [140, 0, 35], [220, -5.5, -35], [160, 4, 0], [200, -3, 28], [180, 6, -28], [200, -4, 0], [260, 0, 0]]
  };

  function build() {
    var map = LAYOUT[cfg.map] ? cfg.map : 'coral-coast', L = LAYOUT[map], i;
    road = RZ.Road(RZ.ROAD_THEMES[map]);
    for (i = 0; i < L.length; i++) road.add(L[i][0], L[i][1], L[i][2]);
    road.close(); road.decorate(road.theme.props, 7);
    for (i = 0; i < 6; i++) road.segs[i].finish = true;
    for (i = 150; i < road.segs.length - 60; i += 230) { // boost pads, 8 segments long
      var o = RZ.pick([-0.6, 0, 0.6]);
      for (var k = 0; k < 8; k++) road.segs[i + k].pad = o;
    }
  }

  RZ.start({
    help: 'Hold LEFT or RIGHT side to steer.\nDrive over blue pads for a boost. Stay on the road!',
    init: function () {
      build();
      maxS = road.SL * 60; pos = 0; px = 0; speed = 0; boostT = 0; padCool = 0; prog = 0; steer = 0; coin = null; done = false; rank = 6; hitCool = 0;
      rivals = [];
      var top = Math.min(0.995, 0.925 + RZ.stage * 0.006); // fastest rival, as a share of your top speed
      for (var i = 0; i < 5; i++) {
        var z = road.pz + (i + 1) * road.SL * 5;
        rivals.push({ z: z, prog: z, o: [-0.6, 0.6, 0, -0.6, 0.6][i], base: [-0.6, 0.6, 0, -0.6, 0.6][i], sp: maxS * (top - (4 - i) * 0.022), col: COLS[i], wob: 0.5 + i * 0.23 });
      }
    },
    auto: function () { return px > 0.1 ? -1 : px < -0.1 ? 1 : 0; }, // lane-keeping test driver
    update: function (dt) {
      var t = RZ.t, go = t > 3, W = RZ.W, i, r;
      if (done) return;
      var dir = RZ.ptr.down ? (RZ.ptr.x < W / 2 ? -1 : 1) : 0;
      steer = RZ.lerp(steer, dir, Math.min(1, dt * 9));
      var sp = speed / maxS, seg = road.at(pos + road.pz);
      if (go) {
        px += steer * dt * 2.3 * Math.min(1, sp * 1.6);
        px -= dt * 2.1 * sp * sp * seg.curve * 0.34;               // curves push you outwards
        var off = Math.abs(px) > 1.02, cap = maxS * (boostT > 0 ? 1.27 : 1) * (off ? 0.42 : 1);
        if (speed < cap) speed = Math.min(cap, speed + maxS * 0.24 * dt * (boostT > 0 ? 2.4 : 1));
        else speed = Math.max(cap, speed - maxS * (off ? 1.5 : 0.5) * dt);
        if (off && speed > maxS * 0.3 && Math.random() < 0.5) RZ.burst(W / 2 + RZ.rnd(-40, 40), RZ.H * 0.9, road.theme.g2, 1, 120, 5, 200);
      }
      px = RZ.clamp(px, -2.1, 2.1);
      pos = (pos + speed * dt) % road.len; prog += speed * dt;
      road.bgX += seg.curve * sp * dt * 90;
      if (boostT > 0) boostT -= dt; if (padCool > 0) padCool -= dt; if (hitCool > 0) hitCool -= dt;
      if (seg.pad !== undefined && padCool <= 0 && Math.abs(px - seg.pad) < 0.3) {
        boostT = 2.6; padCool = 1.2; RZ.sfx('boost'); RZ.popup('BOOST!', W / 2, RZ.H * 0.6, '#7df9ff', 30); RZ.haptic('medium');
      }
      rank = 1;
      for (i = 0; i < rivals.length; i++) {
        r = rivals[i];
        if (go) {
          var rs = r.sp * (1 - Math.min(0.1, Math.abs(road.at(r.z).curve) * 0.014)); // rivals ease off in bends
          r.z = (r.z + rs * dt) % road.len; r.prog += rs * dt;
          r.o = r.base + Math.sin(t * r.wob + i) * 0.22;
        }
        var d = r.prog - (prog + road.pz);
        if (d > 0) rank++;
        if (Math.abs(d) < 230 && Math.abs(r.o - px) < 0.44 && hitCool <= 0) { // bump
          hitCool = 0.6; boostT = 0;
          if (d > 0) speed = Math.min(speed, r.sp * 0.72);
          px += px < r.o ? -0.18 : 0.18;
          RZ.shake(7, 0.25); RZ.sfx('hit'); RZ.haptic('heavy');
        }
      }
      // bonus coin token on the road ahead
      if (!coin) { var tk = RZ.bonusDue(); if (tk) coin = { z: (pos + road.pz + road.SL * 85) % road.len, o: RZ.pick([-0.62, 0, 0.62]), tk: tk }; }
      else {
        var g = RZ.gap(pos + road.pz, coin.z, road.len);
        if (Math.abs(g) < 210 && Math.abs(coin.o - px) < 0.4) { RZ.bonusGot(coin.tk, W / 2, RZ.H * 0.7); coin = null; }
        else if (g < -400) { RZ.bonusMissed(coin.tk); coin = null; }
      }
      RZ.score = prog / 400;
      var lap = Math.min(LAPS, Math.floor(prog / road.len) + 1);
      RZ.dbg = 'rank=' + rank + ' lap=' + lap + ' pct=' + Math.round(prog / (road.len * LAPS) * 100);
      RZ.info('Lap ' + lap + '/' + LAPS + '  ·  P' + rank + '/6');
      if (prog >= road.len * LAPS || t > 260) {
        done = true;
        var fin = prog >= road.len * LAPS, bonus = fin ? [500, 300, 150, 60, 30, 0][rank - 1] : 0;
        RZ.score += bonus;
        RZ.end({ win: fin && rank === 1, title: !fin ? 'Out of time' : rank === 1 ? 'You won the race!' : 'Finished P' + rank + ' of 6',
          text: fin ? 'Podium bonus +' + bonus + (rank === 1 ? '' : '\nFinish 1st to earn the race reward.') : 'The race took too long.' });
      }
    },
    draw: function (c) {
      var W = RZ.W, H = RZ.H, t = RZ.t, ents = [], i;
      road.bg(c, W, H, t);
      for (i = 0; i < rivals.length; i++) (function (r) {
        ents.push({ z: r.z, o: r.o, draw: function (c2, x, y, u) { P.car(c2, x, y, 760 * u, r.col[0], r.col[1]); } });
      })(rivals[i]);
      if (coin) ents.push({ z: coin.z, o: coin.o, draw: function (c2, x, y, u) { RZ.drawCoin(c2, x, y - 330 * u, Math.max(3, 210 * u), t); } });
      road.render(c, W, H, pos, px, ents);
      if (boostT > 0) { // speed streaks
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2;
        for (i = 0; i < 14; i++) { var a = Math.random() * 6.28, r0 = W * (0.35 + Math.random() * 0.3); c.beginPath(); c.moveTo(W / 2 + Math.cos(a) * r0, H * 0.5 + Math.sin(a) * r0); c.lineTo(W / 2 + Math.cos(a) * r0 * 1.5, H * 0.5 + Math.sin(a) * r0 * 1.5); c.stroke(); }
      }
      P.buggy(c, W / 2, H * 0.955, Math.min(W * 0.36, 190), steer, boostT > 0, speed > 0 ? t : 0);
      // speedometer
      var kmh = Math.round((speed / maxS) * 186);
      c.fillStyle = 'rgba(8,12,28,.55)'; RZ.rr(c, 12, H - 62, 96, 44, 12); c.fill();
      c.fillStyle = '#fff'; c.font = '900 22px sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(kmh, 22, H - 41);
      c.font = '700 10px sans-serif'; c.fillStyle = 'rgba(255,255,255,.7)'; c.fillText('KM/H', 66, H - 38);
      if (t < 3.8) { // start lights
        var n = t < 3 ? String(3 - Math.floor(t)) : 'GO!';
        c.font = '900 ' + Math.round(W * 0.3) + 'px sans-serif'; c.textAlign = 'center'; c.lineWidth = 8; c.strokeStyle = 'rgba(0,0,0,.5)';
        c.strokeText(n, W / 2, H * 0.3); c.fillStyle = t < 3 ? '#ffd54a' : '#7dff8a'; c.fillText(n, W / 2, H * 0.3);
      }
    }
  });
})();

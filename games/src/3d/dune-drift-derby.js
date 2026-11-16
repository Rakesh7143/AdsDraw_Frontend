// Dune Drift Derby (3D): buggy race against 5 rivals over a real 3D track with a chase camera.
// Same rules as the 2D version: hold left / right to steer, blue pads boost, finish 1st to win.
(function () {
  'use strict';
  var RZ = window.RZ, RZ3 = window.RZ3, cfg = RZ.cfg;
  if (!RZ3 || !RZ3.ok) return; // no WebGL: the 2D game takes over
  var T = window.THREE, LAPS = 2, MAXS = 60;
  var tk, s, px, speed, boostT, padCool, hitCool, steer, rivals, pads, coin, done, rank, me, flame, lapLen;
  var COLS = [['#35c2ff', '#1b7fb5'], ['#ff4d6d', '#b3243f'], ['#7bd957', '#3f8f2a'], ['#b388ff', '#6b3fd1'], ['#ffd54a', '#c79200']];
  var LAYOUT = {
    'coral-coast': [[90, 0, 0], [220, 2.5, 0], [140, 0, 22], [200, -3.5, -22], [160, 0, 0], [240, 3, 30], [180, -2, -30], [150, 0, 0], [220, -4, 18], [200, 2, -18], [240, 0, 0]],
    'ember-canyon': [[80, 0, 0], [180, -4, 40], [160, 4.5, -20], [120, 0, 45], [220, -5, -65], [150, 3, 30], [200, 0, -30], [220, 5, 50], [180, -4.5, -50], [190, 2, 0], [240, 0, 0]],
    'midnight-bay': [[80, 0, 0], [200, 4, 0], [120, -5, 20], [180, 5.5, -20], [140, 0, 35], [220, -5.5, -35], [160, 4, 0], [200, -3, 28], [180, 6, -28], [200, -4, 0], [260, 0, 0]]
  };

  RZ.start({
    gl: true,
    help: 'Hold LEFT or RIGHT side to steer.\nDrive over blue pads for a boost. Stay on the road!',
    init: function () {
      var map = LAYOUT[cfg.map] ? cfg.map : 'coral-coast', th = RZ.ROAD_THEMES[map], i, L = LAYOUT[map];
      lapLen = 0; for (i = 0; i < L.length; i++) lapLen += L[i][0];
      pads = []; for (i = 150; i < lapLen * LAPS - 80; i += 230) pads.push({ s: i, len: 14, o: RZ.pick([-0.6, 0, 0.6]), used: false });
      RZ3.reset({ sky: th.sky, fog: [th.fog, 70, 300], night: !!th.stars, fov: 62 });
      tk = RZ3.Track(L, th, LAPS, pads); tk.decorate(th.props, 11);
      s = 6; px = 0; speed = 0; boostT = 0; padCool = 0; hitCool = 0; steer = 0; coin = null; done = false; rank = 6;
      me = RZ3.add(RZ3.mesh(RZ3.model('buggy')));
      flame = new T.Mesh(new T.ConeGeometry(0.28, 1.6, 6), RZ3.own(new T.MeshBasicMaterial({ color: '#ffb02e' }))); flame.rotation.x = Math.PI / 2; flame.position.set(0, 1.0, 2.5); // tip points backwards me.add(flame);
      rivals = [];
      var top = Math.min(0.995, 0.925 + RZ.stage * 0.006);
      for (i = 0; i < 5; i++) {
        var base = [-0.6, 0.6, 0, -0.6, 0.6][i];
        rivals.push({ s: 6 + (i + 1) * 7, o: base, base: base, sp: MAXS * (top - (4 - i) * 0.022), wob: 0.5 + i * 0.23, mesh: RZ3.add(RZ3.mesh(RZ3.model('car', COLS[i][0], COLS[i][1]))) });
      }
    },
    update: function (dt) {
      if (done) return;
      var t = RZ.t, go = t > 3, W = RZ.W, i, r, p = tk.at(s);
      var dir = RZ.ptr.down ? (RZ.ptr.x < W / 2 ? -1 : 1) : 0;
      steer = RZ.lerp(steer, dir, Math.min(1, dt * 9));
      var sp = speed / MAXS;
      if (go) {
        px += steer * dt * 2.3 * Math.min(1, sp * 1.6);
        px -= dt * 2.1 * sp * sp * p.c * 0.34;                         // bends push you outwards
        var off = Math.abs(px) > 1.02, cap = MAXS * (boostT > 0 ? 1.27 : 1) * (off ? 0.42 : 1);
        if (speed < cap) speed = Math.min(cap, speed + MAXS * 0.24 * dt * (boostT > 0 ? 2.4 : 1));
        else speed = Math.max(cap, speed - MAXS * (off ? 1.5 : 0.5) * dt);
        if (off && speed > MAXS * 0.3 && Math.random() < 0.5) RZ.burst(W / 2 + RZ.rnd(-50, 50), RZ.H * 0.78, tk ? '#d9c08a' : '#fff', 1, 120, 5, 200);
      }
      px = RZ.clamp(px, -2.1, 2.1); s += speed * dt;
      if (boostT > 0) boostT -= dt; if (padCool > 0) padCool -= dt; if (hitCool > 0) hitCool -= dt;
      for (i = 0; i < pads.length; i++) if (padCool <= 0 && s > pads[i].s && s < pads[i].s + pads[i].len && Math.abs(px - pads[i].o) < 0.3) {
        boostT = 2.6; padCool = 1.2; RZ.sfx('boost'); RZ.popup('BOOST!', W / 2, RZ.H * 0.5, '#7df9ff', 30); RZ.haptic('medium');
      }
      rank = 1;
      for (i = 0; i < rivals.length; i++) {
        r = rivals[i];
        if (go) { r.s += r.sp * (1 - Math.min(0.1, Math.abs(tk.at(r.s).c) * 0.014)) * dt; r.o = r.base + Math.sin(t * r.wob + i) * 0.22; }
        var d = r.s - s;
        if (d > 0) rank++;
        if (Math.abs(d) < 3.7 && Math.abs(r.o - px) < 0.36 && hitCool <= 0) {
          hitCool = 0.6; boostT = 0; if (d > 0) speed = Math.min(speed, r.sp * 0.72);
          px += px < r.o ? -0.18 : 0.18; RZ.shake(7, 0.25); RZ.sfx('hit'); RZ.haptic('heavy');
        }
      }
      if (!coin) { var tok = RZ.bonusDue(); if (tok && s + 130 < tk.len) { coin = { s: s + 120, o: RZ.pick([-0.62, 0, 0.62]), tk: tok, mesh: RZ3.add(RZ3.coin()) }; coin.mesh.scale.set(1.5, 1.5, 1.5); } else if (tok) RZ.bonusMissed(tok); }
      else {
        var g = coin.s - s;
        if (Math.abs(g) < 3.2 && Math.abs(coin.o - px) < 0.4) { RZ.bonusGot(coin.tk, W / 2, RZ.H * 0.6); RZ3.remove(coin.mesh); coin = null; }
        else if (g < -8) { RZ.bonusMissed(coin.tk); RZ3.remove(coin.mesh); coin = null; }
      }
      RZ.score = (s - 6) * 0.5;
      var lap = Math.min(LAPS, Math.floor(s / lapLen) + 1);
      RZ.dbg = 'rank=' + rank + ' lap=' + lap;
      RZ.info('Lap ' + lap + '/' + LAPS + '  ·  P' + rank + '/6');
      if (s >= tk.len || t > 260) {
        done = true;
        var fin = s >= tk.len, bonus = fin ? [500, 300, 150, 60, 30, 0][rank - 1] : 0;
        RZ.score += bonus;
        RZ.end({ win: fin && rank === 1, title: !fin ? 'Out of time' : rank === 1 ? 'You won the race!' : 'Finished P' + rank + ' of 6',
          text: fin ? 'Podium bonus +' + bonus + (rank === 1 ? '' : '\nFinish 1st to earn the race reward.') : 'The race took too long.' });
      }
    },
    auto: function () { return px > 0.1 ? -1 : px < -0.1 ? 1 : 0; }, // lane-keeping test driver
    draw: function (c) {
      var W = RZ.W, H = RZ.H, t = RZ.t, i, off = px * tk.HW;
      tk.place(me, s, off, Math.abs(Math.sin(t * 30)) * 0.03 * (speed / MAXS));
      me.rotation.y -= steer * 0.22; me.rotation.z = -steer * 0.07;
      flame.visible = boostT > 0; flame.scale.set(1, 0.7 + Math.random() * 0.8, 1);
      for (i = 0; i < rivals.length; i++) tk.place(rivals[i].mesh, rivals[i].s, rivals[i].o * tk.HW);
      if (coin) { tk.place(coin.mesh, coin.s, coin.o * tk.HW, 1.5); coin.mesh.rotation.y += t * 4; }
      tk.chase(s, off, boostT > 0 ? 13.5 : 12, 4.6);
      if (boostT > 0) { // speed streaks
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2;
        for (i = 0; i < 14; i++) { var a = Math.random() * 6.28, r0 = W * (0.35 + Math.random() * 0.3); c.beginPath(); c.moveTo(W / 2 + Math.cos(a) * r0, H * 0.5 + Math.sin(a) * r0); c.lineTo(W / 2 + Math.cos(a) * r0 * 1.5, H * 0.5 + Math.sin(a) * r0 * 1.5); c.stroke(); }
      }
      var kmh = Math.round((speed / MAXS) * 186);
      c.fillStyle = 'rgba(8,12,28,.55)'; RZ.rr(c, 12, H - 62, 96, 44, 12); c.fill();
      c.fillStyle = '#fff'; c.font = '900 22px sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(kmh, 22, H - 41);
      c.font = '700 10px sans-serif'; c.fillStyle = 'rgba(255,255,255,.7)'; c.fillText('KM/H', 66, H - 38);
      var pr = Math.min(1, s / tk.len); // race progress
      c.fillStyle = 'rgba(8,12,28,.5)'; RZ.rr(c, W - 22, H * 0.3, 8, H * 0.4, 4); c.fill();
      c.fillStyle = '#ffd54a'; RZ.rr(c, W - 22, H * 0.3 + H * 0.4 * (1 - pr), 8, H * 0.4 * pr, 4); c.fill();
      if (t < 3.8) {
        var n = t < 3 ? String(3 - Math.floor(t)) : 'GO!';
        c.font = '900 ' + Math.round(W * 0.3) + 'px sans-serif'; c.textAlign = 'center'; c.lineWidth = 8; c.strokeStyle = 'rgba(0,0,0,.5)';
        c.strokeText(n, W / 2, H * 0.3); c.fillStyle = t < 3 ? '#ffd54a' : '#7dff8a'; c.fillText(n, W / 2, H * 0.3);
      }
    }
  });
})();

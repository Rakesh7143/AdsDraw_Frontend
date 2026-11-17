// Sixer Storm (3D): a floodlit stadium seen from behind the batter. The ball is bowled down a
// real pitch; tap to swing as it arrives. Perfect timing = 6, good = 4, okay = 2 or 1,
// a miss on a straight ball = BOWLED. Chase the target in 60 seconds with 3 wickets.
(function () {
  'use strict';
  var RZ = window.RZ, RZ3 = window.RZ3;
  if (!RZ3 || !RZ3.ok) return;
  var T = window.THREE, B = RZ3.B, C = RZ3.C, S = RZ3.S, HP = Math.PI / 2, TIME = 60, HIT = [0, 1.0, 8.9];
  var runs, target, wk, timeLeft, phase, pt, ball, swingT, done, shot, ballMesh, goldMesh, shadow, bat, bowler, stumps, stumpT, lastSix;

  function newBall() {
    var kinds = [0.82, 1.02, 1.36, 0.92, 1.12], quick = Math.max(0.7, 1 - 0.03 * (RZ.lvl - 1));
    ball = { d: RZ.pick(kinds) * quick * RZ.rnd(0.94, 1.06), t: 0, line: RZ.rnd(-1, 1), swing: RZ.rnd(-1, 1) * Math.min(1.5, 0.7 + RZ.lvl * 0.06), kb: RZ.rnd(0.52, 0.7),
      stumps: Math.random() < Math.min(0.75, 0.45 + 0.03 * RZ.lvl), swung: false, gold: RZ.bonusDue() };
    phase = 'flight'; pt = 0; ballMesh.visible = !ball.gold; goldMesh.visible = !!ball.gold;
  }
  function ballAt(k) { // k: 0 = bowler's hand, 1 = at the bat
    var kk = Math.min(1.25, k), y = kk < ball.kb ? RZ.lerp(2.2, 0.16, Math.pow(kk / ball.kb, 1.3)) : 0.16 + 1.0 * Math.sin(Math.PI * Math.min(1, (kk - ball.kb) / (1.3 - ball.kb)));
    return { x: ball.line * 0.32 * kk + ball.swing * 0.42 * Math.sin(Math.min(1, kk) * 1.6) * kk, y: y, z: RZ.lerp(-9.6, 9.2, kk) };
  }
  function say(r, label, col) {
    runs += r;
    RZ.popup(label, RZ.W / 2, RZ.H * 0.42, col, r >= 4 ? 44 : 28);
    if (r === 6) { lastSix = RZ.t; RZ.shake(8, 0.3); RZ.haptic('heavy'); for (var i = 0; i < 4; i++) RZ.burst(RZ.rnd(40, RZ.W - 40), RZ.H * RZ.rnd(0.1, 0.26), ['#ffd54a', '#ff4d6d', '#35f0ff', '#7dff8a'], 22, 220, 4, 120); }
    else if (r === 4) RZ.haptic('medium');
  }

  RZ.start({
    gl: true,
    help: 'TAP when the ball reaches the bat.\nWatch the ring: swing as it closes. Slower balls will trick you!',
    init: function () {
      var m, i, cam = RZ3.cam;
      RZ3.reset({ sky: ['#050822', '#131c5a', '#27357d'], fov: 42 }); // floodlit: normal white light under a night sky
      cam.position.set(0.25, 3.7, 19.5); cam.lookAt(0, 1.1, -3);
      // outfield with mowing stripes
      var grass = RZ3.tex(256, 256, function (x, w, h) { for (var i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#1f9a4a' : '#27ad56'; x.fillRect(0, i * 16, w, 16); } });
      grass.wrapS = grass.wrapT = T.RepeatWrapping; grass.repeat.set(1, 5);
      m = new T.Mesh(new T.CircleGeometry(72, 48), RZ3.own(new T.MeshLambertMaterial({ map: grass }))); m.rotation.x = -HP; RZ3.add(m);
      // stands full of people
      var crowd = RZ3.tex(1024, 256, function (x, w, h) {
        x.fillStyle = '#161b45'; x.fillRect(0, 0, w, h);
        for (var i = 0; i < 3800; i++) { x.fillStyle = RZ.pick(['#ff4d6d', '#35c2ff', '#ffd54a', '#f4f6fb', '#7dff8a', '#b388ff', '#ff8a1e']); x.globalAlpha = RZ.rnd(0.4, 1); x.fillRect(Math.random() * w, 10 + Math.random() * (h - 50), 3, 3); }
        x.globalAlpha = 1; x.fillStyle = '#0c1030'; x.fillRect(0, h - 36, w, 36); x.fillStyle = '#ffd54a'; x.fillRect(0, h - 38, w, 4);
      });
      crowd.wrapS = T.RepeatWrapping; crowd.repeat.set(4, 1);
      m = new T.Mesh(new T.CylinderGeometry(84, 60, 30, 48, 1, true), RZ3.own(new T.MeshBasicMaterial({ map: crowd, side: T.BackSide }))); m.position.y = 15; RZ3.add(m);
      for (i = 0; i < 4; i++) { // floodlight towers
        var a = [0.62, 1.25, 1.9, 2.52][i], fx = Math.cos(a) * 58, fz = -Math.sin(a) * 58;
        RZ3.add(RZ3.mesh(RZ3.geo([B(0.7, 30, 0.7, '#2a3158', [fx, 15, fz])])));
        m = new T.Mesh(new T.BoxGeometry(7, 3.4, 0.6), RZ3.own(new T.MeshBasicMaterial({ color: '#fffbe0' }))); m.position.set(fx, 31, fz); m.lookAt(0, 0, 0); RZ3.add(m);
        m = new T.Mesh(new T.CircleGeometry(15, 20), RZ3.own(new T.MeshBasicMaterial({ color: '#fff7c8', transparent: true, opacity: 0.16, depthWrite: false }))); m.position.set(fx * 0.98, 31, fz * 0.98); m.lookAt(0, 0, 0); RZ3.add(m);
      }
      // pitch, creases, far stumps
      RZ3.add(RZ3.mesh(RZ3.geo([B(3.05, 0.04, 22.5, '#d9c48c', [0, 0.02, 0]), B(3.6, 0.045, 0.07, '#ffffff', [0, 0.03, 8.8]), B(3.6, 0.045, 0.07, '#ffffff', [0, 0.03, -8.8]),
        B(0.07, 0.045, 1.3, '#ffffff', [-1.3, 0.03, 9.4]), B(0.07, 0.045, 1.3, '#ffffff', [1.3, 0.03, 9.4]),
        C(0.04, 0.04, 0.75, '#f1e2b8', [-0.12, 0.38, -10], null, 6), C(0.04, 0.04, 0.75, '#f1e2b8', [0, 0.38, -10], null, 6), C(0.04, 0.04, 0.75, '#f1e2b8', [0.12, 0.38, -10], null, 6)])));
      stumps = RZ3.add(RZ3.mesh(RZ3.geo([C(0.045, 0.045, 0.78, '#f1e2b8', [-0.13, 0.39, 0], null, 6), C(0.045, 0.045, 0.78, '#f1e2b8', [0, 0.39, 0], null, 6), C(0.045, 0.045, 0.78, '#f1e2b8', [0.13, 0.39, 0], null, 6), B(0.34, 0.04, 0.05, '#c9a25a', [0, 0.8, 0])])));
      stumps.position.set(0, 0, 10); stumpT = 9;
      bowler = RZ3.add(RZ3.mesh(RZ3.geo([B(0.2, 0.85, 0.22, '#e8eefc', [-0.14, 0.43, 0]), B(0.2, 0.85, 0.22, '#e8eefc', [0.14, 0.43, 0]), B(0.6, 0.72, 0.3, '#e8eefc', [0, 1.2, 0]), S(0.2, '#c98d5e', [0, 1.78, 0]), B(0.16, 0.7, 0.16, '#e8eefc', [0.38, 1.75, 0])])));
      // batter (right-hander) with a bat that swings from the hands
      var bat0 = RZ3.add(RZ3.mesh(RZ3.geo([B(0.26, 0.8, 0.3, '#f4f6fb', [-0.2, 0.4, 0]), B(0.26, 0.8, 0.3, '#f4f6fb', [0.18, 0.4, 0.05]), B(0.72, 0.8, 0.4, '#2f5bff', [0, 1.2, 0]), B(0.74, 0.1, 0.42, '#ffd54a', [0, 1.3, 0]),
        S(0.25, '#1b2a7a', [0.02, 1.86, -0.02]), B(0.36, 0.1, 0.2, '#1b2a7a', [0.02, 1.84, -0.24]), B(0.17, 0.52, 0.17, '#2f5bff', [0.4, 1.25, -0.1], [0.5, 0, 0.3]), B(0.17, 0.52, 0.17, '#2f5bff', [-0.3, 1.25, -0.16], [0.6, 0, -0.5])])));
      bat0.position.set(-0.85, 0, 9.35);
      bat = new T.Group(); bat.add(RZ3.mesh(RZ3.geo([B(0.07, 0.34, 0.07, '#5a3a1e', [0, -0.17, 0]), B(0.2, 0.86, 0.09, '#f1cf8f', [0, -0.75, 0]), B(0.2, 0.86, 0.02, '#e2b56a', [0, -0.75, 0.05])])));
      bat.position.set(-0.42, 1.12, 9.15); RZ3.add(bat);
      ballMesh = RZ3.add(new T.Mesh(new T.SphereGeometry(0.15, 12, 10), RZ3.own(new T.MeshLambertMaterial({ color: '#e0202e', emissive: '#4a0508' }))));
      goldMesh = RZ3.add(RZ3.coin()); goldMesh.scale.set(0.34, 0.34, 0.34);
      shadow = new T.Mesh(new T.CircleGeometry(0.2, 12), RZ3.own(new T.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.35 }))); shadow.rotation.x = -HP; RZ3.add(shadow);
      ballMesh.visible = goldMesh.visible = shadow.visible = false;
      runs = 0; wk = 0; timeLeft = TIME; phase = 'wait'; pt = 0; ball = null; swingT = 9; done = false; shot = null; lastSix = -9;
      target = 36 + 8 * RZ.stage;
    },
    down: function () {
      if (phase !== 'flight' || !ball || ball.swung) return;
      ball.swung = true; swingT = 0;
      var k = ball.t / ball.d, e = (k - 0.97) * ball.d, a = Math.abs(e), w = Math.max(0.58, 1 - 0.04 * (RZ.lvl - 1));
      if (a < 0.19 * w) {
        RZ.sfx('bat');
        var r = a < 0.045 * w ? 6 : a < 0.088 * w ? 4 : a < 0.135 * w ? 2 : 1, b = ballAt(Math.min(1, k)), big = r >= 4;
        shot = { x: b.x, y: b.y, z: b.z, vx: (e < 0 ? -1 : 1) * RZ.rnd(3, 13) * (big ? 1.3 : 0.7), vy: r === 6 ? 15 : big ? 6 : 2.5, vz: -(r === 6 ? 36 : big ? 30 : 13), t: 0, gold: !!ball.gold };
        say(r, r === 6 ? 'SIX!' : r === 4 ? 'FOUR!' : r + (r === 1 ? ' run' : ' runs'), r === 6 ? '#ffd54a' : r === 4 ? '#7df9ff' : '#fff');
        if (ball.gold) { if (big) { var p = RZ3.screen(b.x, b.y, b.z); RZ.bonusGot(ball.gold, p.x, p.y); } else RZ.bonusMissed(ball.gold); }
        ball = null; phase = 'result'; pt = 0;
      }
    },
    update: function (dt) {
      if (done) return;
      timeLeft -= dt; pt += dt; swingT += dt; stumpT += dt;
      if (shot) { shot.t += dt; shot.vy -= 9.8 * dt; shot.x += shot.vx * dt; shot.y = Math.max(0.15, shot.y + shot.vy * dt); shot.z += shot.vz * dt; if (shot.t > 1.5) shot = null; }
      if (phase === 'wait' && pt > 0.55) newBall();
      else if (phase === 'flight') {
        ball.t += dt;
        if (ball.t / ball.d > 1.1) {
          if (ball.stumps) {
            wk++; stumpT = 0; RZ.popup('BOWLED!', RZ.W / 2, RZ.H * 0.42, '#ff4d6d', 40); RZ.shake(10, 0.35); RZ.sfx('boom'); RZ.haptic('error');
            var p = RZ3.screen(0, 0.5, 10); RZ.burst(p.x, p.y, ['#f1e2b8', '#fff', '#ff4d6d'], 24, 260, 5);
          } else { RZ.popup(ball.swung ? 'Missed!' : 'Dot ball', RZ.W / 2, RZ.H * 0.45, '#cfd6ff', 22); RZ.sfx('tick'); }
          if (ball.gold) RZ.bonusMissed(ball.gold);
          ball = null; phase = 'result'; pt = 0;
        }
      } else if (phase === 'result' && pt > 0.75) { phase = 'wait'; pt = 0; }
      RZ.score = runs;
      RZ.info('Need ' + Math.max(0, target - runs) + ' in ' + Math.max(0, Math.ceil(timeLeft)) + 's  ·  Wkts ' + wk + '/3');
      if (runs >= target) { done = true; RZ.end({ win: true, title: 'Chase complete!', text: target + ' runs chased with ' + Math.ceil(timeLeft) + 's to spare.' }); }
      else if (wk >= 3) { done = true; RZ.end({ title: 'All out!', text: 'You made ' + runs + ' of ' + target + '.' }); }
      else if (timeLeft <= 0) { done = true; RZ.end({ title: 'Time up!', text: 'You made ' + runs + ' of ' + target + '.' }); }
    },
    draw: function (c) {
      var t = RZ.t, b = null, gold = false;
      if (ball) { b = ballAt(ball.t / ball.d); gold = !!ball.gold; } else if (shot) { b = shot; gold = shot.gold; }
      ballMesh.visible = !!b && !gold; goldMesh.visible = !!b && gold; shadow.visible = !!b && b.z > -12;
      if (b) { (gold ? goldMesh : ballMesh).position.set(b.x, b.y, b.z); goldMesh.rotation.y = t * 6; shadow.position.set(b.x, 0.05, b.z); var sc = RZ.clamp(1.4 - b.y * 0.3, 0.5, 1.4); shadow.scale.set(sc, sc, sc); }
      // bat: lifted back, sweeps across the ball line, then returns
      bat.rotation.z = swingT < 0.2 ? RZ.lerp(-1.25, 1.5, swingT / 0.2) : swingT < 0.5 ? 1.5 : RZ.lerp(1.5, -1.25, Math.min(1, (swingT - 0.5) / 0.22));
      bat.rotation.x = swingT < 0.5 ? -0.35 : -0.1;
      var run = phase === 'wait' ? pt / 0.55 : 1; bowler.position.set(0.7, Math.abs(Math.sin(run * 9)) * 0.12 * (phase === 'wait' ? 1 : 0), -12.4 + run * 2.2);
      stumps.rotation.x = stumpT < 0.9 ? Math.min(0.9, stumpT * 6) : 0; stumps.position.y = stumpT < 0.9 ? 0.1 : 0;
      RZ3.cam.position.y = 3.7 + (t - lastSix < 0.8 ? Math.sin((t - lastSix) * 30) * 0.03 : 0);
      if (phase === 'flight' && ball && !ball.swung) { // timing ring around the hitting zone
        var k = ball.t / ball.d, p = RZ3.screen(HIT[0], HIT[1], HIT[2]), rr = RZ.lerp(70, 17, RZ.clamp(k / 0.97, 0, 1));
        c.lineWidth = 3; c.strokeStyle = 'rgba(125,255,138,.9)'; c.beginPath(); c.arc(p.x, p.y, 17, 0, 6.3); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,' + (0.25 + 0.6 * Math.min(1, k)) + ')'; c.beginPath(); c.arc(p.x, p.y, rr, 0, 6.3); c.stroke();
      }
    }
  });
})();

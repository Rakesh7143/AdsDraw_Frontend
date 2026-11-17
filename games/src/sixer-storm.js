// Sixer Storm: a timed run chase under floodlights. Tap to swing as the ball reaches the bat.
// Timing decides the shot: perfect = 6, good = 4, okay = 2 or 1, miss = dot ball or BOWLED.
// Goal: reach the target before the clock or your 3 wickets run out.
(function () {
  'use strict';
  var RZ = window.RZ;
  var runs, target, wk, timeLeft, phase, pt, ball, swingT, crowd, done, win, shot, lastMsg;
  var TIME = 60;

  function newBall() {
    var kinds = [[0.82, 'pace'], [1.02, 'medium'], [1.36, 'slower'], [0.92, 'pace'], [1.12, 'medium']];
    var k = RZ.pick(kinds), quick = Math.max(0.7, 1 - 0.03 * (RZ.lvl - 1));
    ball = { d: k[0] * quick * RZ.rnd(0.94, 1.06), t: 0, line: RZ.rnd(-1, 1), swing: RZ.rnd(-1, 1) * Math.min(1.5, 0.7 + RZ.lvl * 0.06), kb: RZ.rnd(0.52, 0.7),
      stumps: Math.random() < Math.min(0.75, 0.45 + 0.03 * RZ.lvl), swung: false, gold: RZ.bonusDue() };
    phase = 'flight'; pt = 0;
  }
  // ball position on screen for flight fraction k (0 = bowler's hand, 1 = at the bat)
  function ballAt(k) {
    var W = RZ.W, H = RZ.H, e = Math.pow(k, 1.7), y = RZ.lerp(H * 0.4, H * 0.8, e);
    var x = W / 2 + ball.line * W * 0.05 * e + ball.swing * W * 0.05 * Math.sin(Math.min(1, k) * 1.6) * e;
    var hgt = k < ball.kb ? 46 * (1 - k / ball.kb) * (0.3 + 0.7 * e) : 34 * Math.sin(Math.PI * Math.min(1, (k - ball.kb) / (1.3 - ball.kb))) * (0.4 + e);
    return { x: x, y: y, h: hgt, r: RZ.lerp(2.5, 11, e) };
  }
  function result(r, label, col) {
    runs += r; lastMsg = label;
    RZ.popup(label, RZ.W / 2, RZ.H * 0.5, col, r >= 4 ? 44 : 28);
    if (r === 6) { RZ.shake(8, 0.3); RZ.haptic('heavy'); for (var i = 0; i < 4; i++) RZ.burst(RZ.rnd(40, RZ.W - 40), RZ.H * RZ.rnd(0.12, 0.28), ['#ffd54a', '#ff4d6d', '#35f0ff', '#7dff8a'], 22, 220, 4, 120); }
    else if (r === 4) RZ.haptic('medium');
  }

  RZ.start({
    help: 'TAP when the ball reaches the bat.\nWatch the ring: swing as it closes. Slower balls will trick you!',
    init: function () {
      runs = 0; wk = 0; timeLeft = TIME; phase = 'wait'; pt = 0; ball = null; swingT = 9; done = false; win = false; shot = null; lastMsg = '';
      target = 36 + 8 * RZ.stage;
      crowd = [];
      for (var i = 0; i < 260; i++) crowd.push({ x: Math.random(), y: Math.random(), c: RZ.pick(['#ff4d6d', '#35c2ff', '#ffd54a', '#f4f6fb', '#7dff8a', '#b388ff', '#ff8a1e']), p: Math.random() * 6 });
    },
    down: function () {
      if (phase !== 'flight' || !ball || ball.swung) return;
      ball.swung = true; swingT = 0;
      var k = ball.t / ball.d, e = (k - 0.97) * ball.d, a = Math.abs(e), w = Math.max(0.58, 1 - 0.04 * (RZ.lvl - 1));
      if (a < 0.19 * w) {
        RZ.sfx('bat');
        var r = a < 0.045 * w ? 6 : a < 0.088 * w ? 4 : a < 0.135 * w ? 2 : 1, b = ballAt(Math.min(1, k));
        shot = { x: b.x, y: b.y - b.h, vx: (e < 0 ? -1 : 1) * RZ.rnd(60, 260) * (r >= 4 ? 1.5 : 0.6), vy: -(r >= 4 ? 900 : 380), r: 9, t: 0, six: r === 6 };
        result(r, r === 6 ? 'SIX!' : r === 4 ? 'FOUR!' : r + (r === 1 ? ' run' : ' runs'), r === 6 ? '#ffd54a' : r === 4 ? '#7df9ff' : '#fff');
        if (ball.gold) { if (r >= 4) RZ.bonusGot(ball.gold, b.x, b.y - 30); else RZ.bonusMissed(ball.gold); }
        ball = null; phase = 'result'; pt = 0;
      }
    },
    update: function (dt) {
      if (done) return;
      timeLeft -= dt; pt += dt; swingT += dt;
      if (shot) { shot.t += dt; shot.x += shot.vx * dt; shot.y += shot.vy * dt; shot.r = Math.max(3, shot.r - dt * 6); if (shot.t > 0.9) shot = null; }
      if (phase === 'wait' && pt > 0.55) newBall();
      else if (phase === 'flight') {
        ball.t += dt;
        if (ball.t / ball.d > 1.1) { // went past the bat
          if (ball.stumps) {
            wk++; lastMsg = 'BOWLED!'; RZ.popup('BOWLED!', RZ.W / 2, RZ.H * 0.5, '#ff4d6d', 40); RZ.shake(10, 0.35); RZ.sfx('boom'); RZ.haptic('error');
            RZ.burst(RZ.W / 2, RZ.H * 0.83, ['#f1e2b8', '#fff', '#ff4d6d'], 24, 260, 5);
          } else { lastMsg = 'Beaten'; RZ.popup(ball.swung ? 'Missed!' : 'Dot ball', RZ.W / 2, RZ.H * 0.52, '#cfd6ff', 22); RZ.sfx('tick'); }
          if (ball.gold) RZ.bonusMissed(ball.gold);
          ball = null; phase = 'result'; pt = 0;
        }
      } else if (phase === 'result' && pt > 0.75) { phase = 'wait'; pt = 0; }
      RZ.score = runs;
      RZ.info('Need ' + Math.max(0, target - runs) + ' in ' + Math.max(0, Math.ceil(timeLeft)) + 's  ·  Wkts ' + wk + '/3');
      if (runs >= target) { done = true; win = true; RZ.end({ win: true, title: 'Chase complete!', text: target + ' runs chased with ' + Math.ceil(timeLeft) + 's to spare.' }); }
      else if (wk >= 3) { done = true; RZ.end({ title: 'All out!', text: 'You made ' + runs + ' of ' + target + '.' }); }
      else if (timeLeft <= 0) { done = true; RZ.end({ title: 'Time up!', text: 'You made ' + runs + ' of ' + target + '.' }); }
    },
    draw: function (c) {
      var W = RZ.W, H = RZ.H, t = RZ.t, i, x, y;
      // night sky + floodlights
      c.fillStyle = RZ.lg(c, 0, 0, 0, H * 0.4, ['#050822', '#131c5a', '#27357d']); c.fillRect(0, 0, W, H * 0.4);
      for (i = 0; i < 4; i++) {
        x = W * [0.08, 0.34, 0.66, 0.92][i]; y = H * 0.075;
        c.fillStyle = RZ.rg(c, x, y, 2, W * 0.34, ['rgba(255,255,230,.3)', 'rgba(255,255,230,0)']); c.beginPath(); c.arc(x, y, W * 0.34, 0, 6.3); c.fill();
        c.fillStyle = '#2a3158'; c.fillRect(x - 2, y, 4, H * 0.12);
        c.fillStyle = '#fffbe0'; RZ.rr(c, x - 16, y - 8, 32, 14, 4); c.fill();
      }
      // stands and crowd
      c.fillStyle = '#161b45'; c.fillRect(0, H * 0.15, W, H * 0.22);
      for (i = 0; i < crowd.length; i++) {
        var q = crowd[i]; c.globalAlpha = 0.55 + 0.45 * Math.sin(t * 3 + q.p);
        c.fillStyle = q.c; c.fillRect(q.x * W, H * 0.16 + q.y * H * 0.19 + (lastMsg === 'SIX!' ? Math.sin(t * 14 + q.p) * 2 : 0), 3.2, 3.2);
      }
      c.globalAlpha = 1;
      c.fillStyle = '#ffd54a'; c.fillRect(0, H * 0.365, W, 3); // boundary boards
      c.fillStyle = '#0c1030'; c.fillRect(0, H * 0.37, W, H * 0.012);
      // outfield with mowing stripes
      for (i = 0; i < 12; i++) {
        var y0 = H * 0.382 + Math.pow(i / 12, 1.6) * H * 0.62, y1 = H * 0.382 + Math.pow((i + 1) / 12, 1.6) * H * 0.62;
        c.fillStyle = i % 2 ? '#1f9a4a' : '#23a852'; c.fillRect(0, y0, W, y1 - y0 + 1);
      }
      c.fillStyle = RZ.rg(c, W / 2, H * 0.6, 10, W * 0.9, ['rgba(255,255,220,.16)', 'rgba(0,0,0,.28)']); c.fillRect(0, H * 0.38, W, H * 0.62);
      // pitch
      c.fillStyle = '#d9c48c'; c.beginPath(); c.moveTo(W * 0.44, H * 0.4); c.lineTo(W * 0.56, H * 0.4); c.lineTo(W * 0.76, H * 0.93); c.lineTo(W * 0.24, H * 0.93); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(W * 0.29, H * 0.845, W * 0.42, 3); c.fillRect(W * 0.445, H * 0.415, W * 0.11, 1.5);
      // bowler end: stumps + bowler running in
      c.fillStyle = '#f1e2b8'; for (i = -1; i <= 1; i++) c.fillRect(W / 2 + i * 3 - 1, H * 0.385, 1.6, 12);
      var run = phase === 'wait' ? pt / 0.55 : 1, by = H * 0.37 + run * H * 0.02;
      c.fillStyle = '#e8eefc'; RZ.rr(c, W / 2 + 10, by - 16, 7, 14, 3); c.fill(); c.fillStyle = '#c98d5e'; c.beginPath(); c.arc(W / 2 + 13.5, by - 19, 3.4, 0, 6.3); c.fill();
      // batter's stumps
      c.fillStyle = '#f1e2b8'; for (i = -1; i <= 1; i++) RZ.rr(c, W / 2 + i * 9 - 2.5, H * 0.79, 5, H * 0.06, 2), c.fill();
      c.fillStyle = '#c9a25a'; c.fillRect(W / 2 - 12, H * 0.788, 24, 3);
      // timing ring
      if (phase === 'flight' && ball && !ball.swung) {
        var k = ball.t / ball.d, rr = RZ.lerp(64, 15, RZ.clamp(k / 0.97, 0, 1));
        c.lineWidth = 3; c.strokeStyle = 'rgba(125,255,138,.9)'; c.beginPath(); c.arc(W / 2, H * 0.775, 15, 0, 6.3); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,' + (0.25 + 0.6 * Math.min(1, k)) + ')'; c.beginPath(); c.arc(W / 2, H * 0.775, rr, 0, 6.3); c.stroke();
      }
      // ball
      if (ball) {
        var b = ballAt(ball.t / ball.d);
        c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(b.x, b.y + 3, b.r, b.r * 0.4, 0, 0, 6.3); c.fill();
        if (ball.gold) RZ.drawCoin(c, b.x, b.y - b.h, b.r * 1.25, t * 2);
        else { c.fillStyle = RZ.rg(c, b.x - b.r * 0.3, b.y - b.h - b.r * 0.3, 1, b.r, ['#ff8f8f', '#d81e2c', '#8f0f1a']); c.beginPath(); c.arc(b.x, b.y - b.h, b.r, 0, 6.3); c.fill();
          c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1; c.beginPath(); c.arc(b.x, b.y - b.h, b.r * 0.7, t * 9, t * 9 + 2.2); c.stroke(); }
      }
      if (shot) { c.fillStyle = '#fff'; c.globalAlpha = 0.9; c.beginPath(); c.arc(shot.x, shot.y, shot.r, 0, 6.3); c.fill(); c.globalAlpha = 1; if (shot.six) RZ.burst(shot.x, shot.y, '#ffd54a', 1, 40, 3, 0); }
      // batter (right-hander, standing left of the stumps)
      var bx = W / 2 - W * 0.13, fy = H * 0.9, s = Math.min(1.25, W / 390);
      c.save(); c.translate(bx, fy); c.scale(s, s);
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(6, 2, 40, 9, 0, 0, 6.3); c.fill();
      c.fillStyle = '#f4f6fb'; RZ.rr(c, -16, -62, 13, 62, 5); c.fill(); RZ.rr(c, 6, -62, 13, 62, 5); c.fill();           // pads
      c.fillStyle = RZ.lg(c, 0, -122, 0, -56, ['#3b6bff', '#1f3fb5']); RZ.rr(c, -22, -122, 46, 66, 14); c.fill();          // jersey
      c.fillStyle = '#ffd54a'; c.fillRect(-22, -96, 46, 5);
      c.fillStyle = '#1b2a7a'; c.beginPath(); c.arc(1, -136, 17, 0, 6.3); c.fill(); c.fillStyle = '#c98d5e'; c.fillRect(-8, -134, 20, 9);
      c.strokeStyle = '#8fa3c7'; c.lineWidth = 1.5; for (i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-8, -132 + i * 3.5); c.lineTo(13, -132 + i * 3.5); c.stroke(); } // grille
      var a = swingT < 0.22 ? RZ.lerp(-2.3, 0.9, swingT / 0.22) : swingT < 0.5 ? 0.9 : RZ.lerp(0.9, -2.3, Math.min(1, (swingT - 0.5) / 0.2));
      c.translate(18, -96); c.rotate(a);
      c.fillStyle = '#c98d5e'; RZ.rr(c, -5, -4, 12, 12, 5); c.fill();
      c.fillStyle = '#5a3a1e'; c.fillRect(-2.5, 4, 6, 24);
      c.fillStyle = RZ.lg(c, -8, 0, 9, 0, ['#f6d9a0', '#e2b56a']); RZ.rr(c, -8, 26, 17, 66, 5); c.fill();
      c.restore();
    }
  });
})();

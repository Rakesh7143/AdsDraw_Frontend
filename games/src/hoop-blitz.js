// Hoop Blitz: swipe up to shoot at a moving hoop before the clock runs out.
// Swish (dead centre) = 3, normal basket = 2. Three in a row sets the ball on fire (+1 each).
// Goal: beat the target score in 45 seconds.
(function () {
  'use strict';
  var RZ = window.RZ;
  var balls, rest, restT, hoop, timeLeft, target, pts, streak, netT, sx, sy, dragging, done, dots;
  var TIME = 45, G = 1500, RW = 36;

  function rim() { return { x: hoop.x, y: RZ.H * 0.3 }; }
  function newRest() { rest = { gold: RZ.bonusDue() }; }
  function drawBall(c, x, y, r, rot, gold, fire) {
    if (fire) { c.fillStyle = RZ.rg(c, x, y, r * 0.6, r * 2.1, ['rgba(255,140,30,.7)', 'rgba(255,140,30,0)']); c.beginPath(); c.arc(x, y, r * 2.1, 0, 6.3); c.fill(); }
    if (gold) { RZ.drawCoin(c, x, y, r, 0.2); return; }
    c.fillStyle = RZ.rg(c, x - r * 0.35, y - r * 0.35, 1, r * 1.1, ['#ffbe73', '#f47a1c', '#b84d08']); c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill();
    c.save(); c.translate(x, y); c.rotate(rot); c.strokeStyle = 'rgba(40,18,4,.75)'; c.lineWidth = Math.max(1, r * 0.07);
    c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.moveTo(0, -r); c.lineTo(0, r); c.stroke();
    c.beginPath(); c.arc(-r * 1.25, 0, r, -0.9, 0.9); c.stroke(); c.beginPath(); c.arc(r * 1.25, 0, r, Math.PI - 0.9, Math.PI + 0.9); c.stroke();
    c.restore();
  }

  RZ.start({
    help: 'SWIPE UP from the ball to shoot.\nLonger swipe = more power. Aim where the hoop is going!',
    init: function () {
      balls = []; timeLeft = TIME; pts = 0; streak = 0; netT = 9; dragging = false; done = false; restT = 0;
      target = 12 + 3 * RZ.stage; hoop = { x: RZ.W / 2, ph: 0 };
      dots = []; for (var i = 0; i < 90; i++) dots.push({ x: Math.random(), y: Math.random(), r: RZ.rnd(2, 5), c: RZ.pick(['#ff4d6d', '#35c2ff', '#ffd54a', '#b388ff', '#fff']), p: Math.random() * 6 });
      newRest();
    },
    down: function (x, y) { if (rest && y > RZ.H * 0.55) { dragging = true; sx = x; sy = y; } },
    up: function (x, y) {
      if (!dragging || !rest) { dragging = false; return; }
      dragging = false;
      var dx = x - sx, dy = y - sy;
      if (dy > -45) return;
      var len = Math.min(300, -dy);
      balls.push({ x: RZ.W / 2, y: RZ.H * 0.82, vx: RZ.clamp(dx * 2.4, -520, 520), vy: -RZ.clamp(820 + len * 2.1, 900, 1440), rot: 0, gold: rest.gold, scored: false, wasAbove: false, fire: streak >= 3 });
      rest = null; restT = 0.38; RZ.sfx('jump');
    },
    update: function (dt) {
      if (done) return;
      var W = RZ.W, H = RZ.H, i, b, r = rim();
      timeLeft -= dt; netT += dt;
      hoop.ph += dt * Math.min(2.6, 0.7 + 0.22 * RZ.stage);
      hoop.x = W / 2 + Math.sin(hoop.ph) * W * Math.min(0.3, 0.1 + 0.035 * RZ.stage);
      if (!rest) { restT -= dt; if (restT <= 0) newRest(); }
      for (i = balls.length - 1; i >= 0; i--) {
        b = balls[i]; b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vx * dt * 0.02 + dt * 3;
        var br = 22 * RZ.lerp(0.62, 1, RZ.clamp((b.y - r.y) / (H * 0.52), 0, 1));
        if (b.x < br || b.x > W - br) { b.vx *= -0.6; b.x = RZ.clamp(b.x, br, W - br); }
        if (b.y < r.y - br) b.wasAbove = true;
        if (b.vy > 0 && b.wasAbove && !b.scored && b.y >= r.y && b.y - b.vy * dt < r.y) { // crossing rim height on the way down
          var d = Math.abs(b.x - r.x);
          if (d < RW - br * 0.45) {
            b.scored = true; streak++; netT = 0;
            var sw = d < RW * 0.33, add = (sw ? 3 : 2) + (streak > 3 ? 1 : 0);
            pts += add; RZ.sfx('good'); RZ.haptic(sw ? 'medium' : 'light');
            RZ.popup((sw ? 'SWISH! +' : '+') + add, r.x, r.y - 34, sw ? '#ffd54a' : '#fff', sw ? 30 : 24);
            RZ.burst(r.x, r.y + 10, sw ? ['#ffd54a', '#fff'] : '#fff', sw ? 18 : 8, 180, 4);
            if (streak === 3) RZ.popup('ON FIRE!', W / 2, H * 0.5, '#ff8a1e', 32);
            if (b.gold) { RZ.bonusGot(b.gold, r.x, r.y); b.gold = null; }
            b.vx *= 0.25;
          } else if (d < RW + br * 0.8) { // rim clank
            b.vx = (b.x < r.x ? -1 : 1) * RZ.rnd(140, 260); b.vy = -RZ.rnd(180, 320); b.wasAbove = false; b.scored = true; b.miss = true;
            RZ.sfx('hit'); RZ.shake(3, 0.12);
          }
        }
        if (b.y > H + 60) {
          if (!b.scored || b.miss) { streak = 0; }
          if (b.gold) RZ.bonusMissed(b.gold);
          balls.splice(i, 1);
        }
      }
      RZ.score = pts;
      RZ.info(Math.max(0, Math.ceil(timeLeft)) + 's  ·  ' + pts + ' / ' + target);
      if (timeLeft <= 0) { done = true; var w = pts >= target; RZ.end({ win: w, title: w ? 'Target beaten!' : 'Buzzer!', text: 'You scored ' + pts + ' (target ' + target + ').' }); }
    },
    draw: function (c) {
      var W = RZ.W, H = RZ.H, t = RZ.t, i, r = rim(), x;
      c.fillStyle = RZ.lg(c, 0, 0, 0, H, ['#12082e', '#2a1463', '#3b1d78']); c.fillRect(0, 0, W, H);
      for (i = 0; i < 3; i++) { // spotlights
        x = W * (0.2 + i * 0.3) + Math.sin(t * 0.7 + i * 2) * 30;
        c.fillStyle = RZ.lg(c, x, 0, x, H * 0.75, ['rgba(255,255,255,.16)', 'rgba(255,255,255,0)']);
        c.beginPath(); c.moveTo(x - 10, 0); c.lineTo(x + 10, 0); c.lineTo(x + 90, H * 0.75); c.lineTo(x - 90, H * 0.75); c.closePath(); c.fill();
      }
      for (i = 0; i < dots.length; i++) { var d = dots[i]; c.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(t * 2 + d.p)); c.fillStyle = d.c; c.beginPath(); c.arc(d.x * W, H * 0.04 + d.y * H * 0.2, d.r, 0, 6.3); c.fill(); }
      c.globalAlpha = 1;
      // wooden floor
      var fy = H * 0.74; c.fillStyle = RZ.lg(c, 0, fy, 0, H, ['#c9853c', '#8a5220']); c.fillRect(0, fy, W, H - fy);
      c.strokeStyle = 'rgba(60,30,8,.35)'; c.lineWidth = 1.5;
      for (i = -8; i <= 8; i++) { c.beginPath(); c.moveTo(W / 2 + i * W * 0.07, fy); c.lineTo(W / 2 + i * W * 0.2, H); c.stroke(); }
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; c.beginPath(); c.ellipse(W / 2, H * 0.86, W * 0.3, H * 0.055, 0, 0, 6.3); c.stroke();
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, fy, W, 6);
      // backboard
      var bw = 124, bh = 84, bx = r.x - bw / 2, by = r.y - bh + 14;
      c.fillStyle = '#3a3f58'; c.fillRect(r.x - 5, by + bh, 10, fy - by - bh);
      c.fillStyle = 'rgba(240,246,255,.94)'; RZ.rr(c, bx, by, bw, bh, 8); c.fill();
      c.strokeStyle = '#ff4d2e'; c.lineWidth = 4; RZ.rr(c, bx + 2, by + 2, bw - 4, bh - 4, 7); c.stroke(); c.strokeRect(r.x - 24, r.y - 40, 48, 34);
      for (i = 0; i < balls.length; i++) if (balls[i].vy > 0 && balls[i].y < r.y + 4) one(balls[i]); // falling balls behind the rim
      // net
      var wob = netT < 0.4 ? Math.sin(netT * 40) * 5 * (1 - netT / 0.4) : 0;
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.6;
      for (i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(r.x + i * (RW / 3), r.y); c.lineTo(r.x + i * (RW / 4.6) + wob, r.y + 36); c.stroke(); }
      for (i = 1; i <= 3; i++) { c.beginPath(); c.ellipse(r.x + wob * i / 3, r.y + i * 11, RW - i * 4.5, 3, 0, 0, 6.3); c.stroke(); }
      c.strokeStyle = '#ff5a2e'; c.lineWidth = 5; c.beginPath(); c.ellipse(r.x, r.y, RW, 7, 0, 0, 6.3); c.stroke();
      for (i = 0; i < balls.length; i++) if (!(balls[i].vy > 0 && balls[i].y < r.y + 4)) one(balls[i]);
      function one(b) { var br = 22 * RZ.lerp(0.62, 1, RZ.clamp((b.y - r.y) / (H * 0.52), 0, 1)); drawBall(c, b.x, b.y, br, b.rot, b.gold, b.fire); }
      if (rest) {
        c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(W / 2, H * 0.82 + 24, 22, 6, 0, 0, 6.3); c.fill();
        drawBall(c, W / 2, H * 0.82 + Math.sin(t * 3) * 2, 22, 0, rest.gold, streak >= 3);
        if (dragging) { // aim guide
          c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; c.setLineDash([6, 8]);
          c.beginPath(); c.moveTo(W / 2, H * 0.82); c.lineTo(W / 2 + (RZ.ptr.x - sx) * 0.9, H * 0.82 + Math.min(0, RZ.ptr.y - sy) * 0.9); c.stroke(); c.setLineDash([]);
        }
      }
      // clock bar
      c.fillStyle = 'rgba(255,255,255,.15)'; RZ.rr(c, 16, H - 20, W - 32, 7, 4); c.fill();
      c.fillStyle = timeLeft < 10 ? '#ff4d6d' : '#7dff8a'; RZ.rr(c, 16, H - 20, (W - 32) * Math.max(0, timeLeft / TIME), 7, 4); c.fill();
    }
  });
})();

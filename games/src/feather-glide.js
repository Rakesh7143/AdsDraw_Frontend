// Feather Glide: tap to flap and steer a bird through gaps between rock spires.
// The sky moves from day to sunset to night as you go. Goal: clear every gate.
(function () {
  'use strict';
  var RZ = window.RZ;
  var bird, gates, spawnX, passed, target, speed, gap, dead, deadT, scroll, done, GW = 64;

  function ground() { return RZ.H * 0.9; }
  function addGate(x) {
    var H = RZ.H, g = { x: x, gy: RZ.rnd(H * 0.24, H * 0.66), gap: gap, hit: false, ph: Math.random() * 6, mv: RZ.rnd(14, 18 + Math.min(36, RZ.lvl * 2.6)), feather: Math.random() < 0.45, coin: null };
    if (gates.length + passed < target) { var tk = RZ.bonusDue(); if (tk) { g.coin = tk; g.feather = false; } }
    gates.push(g);
  }
  function gy(g) { return g.gy + Math.sin(RZ.t * 1.6 + g.ph) * g.mv; }
  function die() {
    if (dead) return;
    dead = true; deadT = 0; RZ.shake(10, 0.35); RZ.sfx('boom'); RZ.haptic('error');
    RZ.burst(bird.x, bird.y, ['#ffd54a', '#ff8a1e', '#fff'], 26, 260, 5);
  }
  function spire(c, x, top, bot, flip) { // rock column with a grassy cap at the gap end
    var h = bot - top; if (h <= 0) return;
    c.fillStyle = RZ.lg(c, x, 0, x + GW, 0, ['#7a5a43', '#a98464', '#6b4c38']); RZ.rr(c, x, top, GW, h, 10); c.fill();
    c.fillStyle = 'rgba(0,0,0,.14)'; for (var i = 0; i < h; i += 34) c.fillRect(x + 8 + ((i * 7) % 30), top + i + 10, 18, 5);
    var cy = flip ? bot - 14 : top;
    c.fillStyle = '#3fbf5f'; RZ.rr(c, x - 7, cy, GW + 14, 14, 7); c.fill();
    c.fillStyle = '#69dd82'; RZ.rr(c, x - 7, cy, GW + 14, 6, 3); c.fill();
  }

  RZ.start({
    help: 'TAP to flap. Fly through the gaps.\nGrab feathers for extra points.',
    init: function () {
      var W = RZ.W, H = RZ.H;
      bird = { x: W * 0.3, y: H * 0.42, vy: 0, wing: 0 };
      gates = []; passed = 0; dead = false; deadT = 0; scroll = 0; done = false;
      target = 18 + 5 * RZ.stage; speed = Math.min(265, 150 + 9 * RZ.lvl); gap = Math.max(118, 188 - 7 * RZ.lvl);
      spawnX = W + 120;
      for (var i = 0; i < 3; i++) addGate(spawnX + i * 235);
    },
    down: function () { if (!dead) { bird.vy = -410; bird.wing = 0; RZ.sfx('jump'); } },
    update: function (dt) {
      if (done) return;
      var H = RZ.H, i, g;
      if (dead) { deadT += dt; bird.vy += 1500 * dt; bird.y = Math.min(ground() - 10, bird.y + bird.vy * dt);
        if (deadT > 0.6) { done = true; RZ.end({ title: 'Crashed!', text: 'You cleared ' + passed + ' of ' + target + ' gates.', delay: 200 }); } return; }
      if (RZ.t > 0.7) bird.vy += 1300 * dt;
      bird.y += bird.vy * dt; bird.wing += dt; scroll += speed * dt;
      if (bird.y < 14) { bird.y = 14; bird.vy = 0; }
      if (bird.y > ground() - 13) return die();
      for (i = gates.length - 1; i >= 0; i--) {
        g = gates[i]; g.x -= speed * dt;
        var cy = gy(g);
        if (bird.x + 11 > g.x && bird.x - 11 < g.x + GW && (bird.y - 11 < cy - g.gap / 2 || bird.y + 11 > cy + g.gap / 2)) return die();
        var ix = g.x + GW / 2;
        if (g.feather && Math.abs(ix - bird.x) < 22 && Math.abs(cy - bird.y) < 24) { g.feather = false; RZ.add(3); RZ.sfx('good'); RZ.popup('+3', ix, cy - 16, '#7df9ff', 18); RZ.burst(ix, cy, '#7df9ff', 8, 120, 3); }
        if (g.coin && Math.abs(ix - bird.x) < 26 && Math.abs(cy - bird.y) < 28) { RZ.bonusGot(g.coin, ix, cy); g.coin = null; }
        if (!g.hit && g.x + GW < bird.x - 11) {
          g.hit = true; passed++; RZ.add(5); RZ.sfx('tick');
          if (g.coin) { RZ.bonusMissed(g.coin); g.coin = null; }
          if (passed >= target) { done = true; RZ.add(50); RZ.end({ win: true, title: 'All gates cleared!', text: 'Flight bonus +50' }); return; }
        }
        if (g.x < -GW - 20) gates.splice(i, 1);
      }
      if (gates.length && gates[gates.length - 1].x < RZ.W - 110) addGate(gates[gates.length - 1].x + 235);
      RZ.info('Gates ' + passed + ' / ' + target);
    },
    draw: function (c) {
      var W = RZ.W, H = RZ.H, t = RZ.t, i, x, y, G = ground(), p = Math.min(1, passed / Math.max(1, target));
      // sky: day -> sunset -> night
      var top = p < 0.5 ? ['#2f9bff', '#ff8a5c'] : ['#ff8a5c', '#0b1038'], bot = p < 0.5 ? ['#c9efff', '#ffd9a0'] : ['#ffd9a0', '#3a2a7a'], k = p < 0.5 ? p * 2 : (p - 0.5) * 2;
      function mix(a, b) { var r = [], j; for (j = 1; j < 7; j += 2) r.push(Math.round(RZ.lerp(parseInt(a.substr(j, 2), 16), parseInt(b.substr(j, 2), 16), k))); return 'rgb(' + r.join(',') + ')'; }
      c.fillStyle = RZ.lg(c, 0, 0, 0, G, [mix(top[0], top[1]), mix(bot[0], bot[1])]); c.fillRect(0, 0, W, H);
      if (p > 0.6) for (i = 0; i < 50; i++) { c.globalAlpha = (p - 0.6) * 2.5 * (0.4 + 0.6 * Math.abs(Math.sin(t + i))); c.fillStyle = '#fff'; c.fillRect((i * 83.1) % W, (i * 47.3) % (H * 0.6), 1.6, 1.6); }
      c.globalAlpha = 1;
      var sy = H * (0.16 + p * 0.5);
      c.fillStyle = RZ.rg(c, W * 0.74, sy, 10, 130, ['rgba(255,240,190,.75)', 'rgba(255,240,190,0)']); c.beginPath(); c.arc(W * 0.74, sy, 130, 0, 6.3); c.fill();
      c.fillStyle = '#fff6d6'; c.beginPath(); c.arc(W * 0.74, sy, 30, 0, 6.3); c.fill();
      for (i = 0; i < 5; i++) { // clouds
        x = ((i * 170 - scroll * 0.12) % (W + 220) + W + 220) % (W + 220) - 110; y = H * (0.1 + (i % 3) * 0.11);
        c.fillStyle = 'rgba(255,255,255,' + (0.75 - p * 0.45) + ')';
        RZ.ell(c, x, y, 44, 14); RZ.ell(c, x + 24, y - 9, 28, 14); RZ.ell(c, x - 22, y - 6, 22, 11);
      }
      var layers = [['#6f8fc4', 0.3, 0.1, 0.008], ['#4a6fa0', 0.22, 0.22, 0.013], ['#2f8a63', 0.12, 0.45, 0.02]];
      for (i = 0; i < 3; i++) { // parallax hills
        var L = layers[i]; c.fillStyle = L[0]; c.globalAlpha = 1 - p * 0.35; c.beginPath(); c.moveTo(0, G);
        for (x = 0; x <= W + 10; x += 10) { var q = (x + scroll * L[2]) * L[3]; c.lineTo(x, G - H * L[1] * (0.5 + 0.32 * Math.sin(q) + 0.18 * Math.sin(q * 2.7 + i))); }
        c.lineTo(W, G); c.closePath(); c.fill();
      }
      c.globalAlpha = 1;
      for (i = 0; i < gates.length; i++) {
        var g = gates[i], cy = gy(g);
        spire(c, g.x, -20, cy - g.gap / 2, true); spire(c, g.x, cy + g.gap / 2, G + 4, false);
        if (g.feather) { c.save(); c.translate(g.x + GW / 2, cy + Math.sin(t * 4 + i) * 5); c.rotate(-0.5); c.fillStyle = '#7df9ff'; c.beginPath(); c.ellipse(0, 0, 5, 14, 0, 0, 6.3); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -13); c.lineTo(0, 17); c.stroke(); c.restore(); }
        if (g.coin) RZ.drawCoin(c, g.x + GW / 2, cy, 15, t);
      }
      // ground
      c.fillStyle = '#4a3423'; c.fillRect(0, G, W, H - G); c.fillStyle = '#3fbf5f'; c.fillRect(0, G, W, 12); c.fillStyle = '#69dd82';
      for (x = -((scroll) % 28); x < W; x += 28) c.fillRect(x, G, 14, 5);
      // bird
      c.save(); c.translate(bird.x, bird.y); c.rotate(RZ.clamp(bird.vy / 700, -0.5, 1.1));
      c.fillStyle = '#ff8a1e'; c.beginPath(); c.moveTo(-13, 2); c.lineTo(-27, -5); c.lineTo(-25, 8); c.closePath(); c.fill();          // tail
      c.fillStyle = RZ.rg(c, -3, -5, 2, 20, ['#fff0a6', '#ffcf33', '#f29a00']); c.beginPath(); c.ellipse(0, 0, 17, 14, 0, 0, 6.3); c.fill(); // body
      c.fillStyle = '#fff7d6'; c.beginPath(); c.ellipse(3, 5, 10, 7, 0, 0, 6.3); c.fill();                                         // belly
      var wa = Math.sin(Math.min(bird.wing, 0.5) * 22) * 0.9 * Math.max(0, 1 - bird.wing * 2) + Math.sin(t * 9) * 0.25;
      c.save(); c.translate(-3, -1); c.rotate(-wa); c.fillStyle = '#ffb000'; c.beginPath(); c.ellipse(-5, 0, 12, 7, 0, 0, 6.3); c.fill(); c.restore(); // wing
      c.fillStyle = '#fff'; c.beginPath(); c.arc(9, -5, 5, 0, 6.3); c.fill(); c.fillStyle = '#1b1340'; c.beginPath(); c.arc(10.5, -5, 2.4, 0, 6.3); c.fill();
      c.fillStyle = '#ff5a3c'; c.beginPath(); c.moveTo(15, -2); c.lineTo(26, 2); c.lineTo(15, 6); c.closePath(); c.fill();           // beak
      c.restore();
    }
  });
})();

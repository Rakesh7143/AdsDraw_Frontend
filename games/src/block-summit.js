// Block Summit: tap to drop each sliding block onto the tower. Whatever hangs over is cut
// off, so the tower gets thinner. A perfect drop keeps the full width. Miss completely and it's over.
// Goal: reach the target height.
(function () {
  'use strict';
  var RZ = window.RZ;
  var stack, cur, cam, target, combo, perfects, pieces, done, BH = 36, D = 12, clouds;

  function hue(n) { return (205 + n * 13) % 360; }
  function baseY() { return RZ.H * 0.8; }
  function spawn() {
    var top = stack[stack.length - 1], n = stack.length, fromLeft = n % 2 === 0;
    cur = { age: 0, w: top.w, x: fromLeft ? -top.w : RZ.W, dir: fromLeft ? 1 : -1, n: n,
      sp: Math.min(560, 150 + n * 13 + RZ.stage * 12), gold: RZ.bonusDue() };
  }
  function block(c, x, y, w, h, n, gold) { // faux-3D box: front, top and right side
    var H0 = gold ? 46 : hue(n);
    c.fillStyle = 'hsl(' + H0 + ',' + (gold ? 95 : 72) + '%,' + (gold ? 58 : 56) + '%)'; RZ.rr(c, x, y, w, h, 4); c.fill();
    c.fillStyle = 'hsl(' + H0 + ',' + (gold ? 95 : 78) + '%,' + (gold ? 76 : 72) + '%)';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + D, y - D); c.lineTo(x + w + D, y - D); c.lineTo(x + w, y); c.closePath(); c.fill();
    c.fillStyle = 'hsl(' + H0 + ',70%,' + (gold ? 42 : 40) + '%)';
    c.beginPath(); c.moveTo(x + w, y); c.lineTo(x + w + D, y - D); c.lineTo(x + w + D, y + h - D); c.lineTo(x + w, y + h); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x + 4, y + 4, Math.max(0, w - 8), 4);
    c.fillStyle = 'rgba(0,0,0,.13)'; for (var i = x + 14; i < x + w - 8; i += 22) c.fillRect(i, y + 14, 8, h - 22); // windows
  }

  RZ.start({
    help: 'TAP to drop the block.\nLine it up with the tower. Perfect drops keep it wide.',
    init: function () {
      var W = RZ.W;
      stack = [{ x: W * 0.22, w: W * 0.56 }]; cam = 0; combo = 0; perfects = 0; pieces = []; done = false;
      target = 12 + 3 * RZ.stage;
      clouds = []; for (var i = 0; i < 9; i++) clouds.push({ x: Math.random() * W, y: -i * 190 + RZ.rnd(-40, 40), s: RZ.rnd(0.7, 1.4), v: RZ.rnd(6, 18) });
      spawn();
    },
    down: function () {
      if (done || !cur || cur.age < 0.22) return; // ignore taps in the instant a block appears
      var top = stack[stack.length - 1], l = Math.max(cur.x, top.x), r = Math.min(cur.x + cur.w, top.x + top.w), ov = r - l;
      var y = baseY() - stack.length * BH;
      if (ov <= 4) { // missed the tower
        pieces.push({ x: cur.x, y: y, w: cur.w, vy: 0, vx: cur.dir * 60, n: cur.n, rot: 0, vr: cur.dir * 2 });
        if (cur.gold) RZ.bonusMissed(cur.gold);
        cur = null; done = true; RZ.sfx('boom'); RZ.shake(8, 0.3);
        RZ.end({ title: 'Tower toppled!', text: 'You built ' + (stack.length - 1) + ' of ' + target + ' floors.' });
        return;
      }
      var cx = RZ.W / 2, perfect = Math.abs(cur.x - top.x) < 6;
      if (perfect) {
        combo++; perfects++;
        var grow = combo >= 3 ? Math.min(8, RZ.W * 0.56 - top.w) : 0;
        stack.push({ x: top.x - grow / 2, w: top.w + grow });
        RZ.popup(combo > 1 ? 'PERFECT x' + combo : 'PERFECT', cx, y - cam - 30, '#ffd54a', 26); RZ.sfx('good'); RZ.haptic('medium');
        RZ.burst(top.x + top.w / 2, y - cam + BH, ['#fff', '#ffd54a'], 16, 200, 4, 0);
      } else {
        combo = 0;
        stack.push({ x: l, w: ov });
        var cutX = cur.x < top.x ? cur.x : r, cutW = cur.w - ov;
        pieces.push({ x: cutX, y: y, w: cutW, vy: 0, vx: (cur.x < top.x ? -1 : 1) * 70, n: cur.n, rot: 0, vr: (cur.x < top.x ? -1 : 1) * 3 });
        RZ.sfx('tick'); RZ.haptic('light');
      }
      if (cur.gold) { if (ov >= cur.w * 0.6) RZ.bonusGot(cur.gold, cx, y - cam); else RZ.bonusMissed(cur.gold); }
      RZ.score = (stack.length - 1) + perfects * 2;
      if (stack.length - 1 >= target) { cur = null; done = true; RZ.score += 30; RZ.end({ win: true, title: 'Summit reached!', text: 'Tower bonus +30  ·  ' + perfects + ' perfect drops' }); return; }
      spawn();
    },
    update: function (dt) {
      var i, p;
      if (cur) {
        cur.age += dt; cur.x += cur.dir * cur.sp * dt;
        if (cur.x > RZ.W - cur.w * 0.25) cur.dir = -1; else if (cur.x < -cur.w * 0.75) cur.dir = 1;
      }
      cam = RZ.lerp(cam, -Math.max(0, stack.length - 6) * BH, Math.min(1, dt * 4));
      for (i = pieces.length - 1; i >= 0; i--) { p = pieces[i]; p.vy += 1400 * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.rot += p.vr * dt; if (p.y - cam > RZ.H + 200) pieces.splice(i, 1); }
      for (i = 0; i < clouds.length; i++) { clouds[i].x += clouds[i].v * dt; if (clouds[i].x > RZ.W + 80) clouds[i].x = -80; }
      RZ.info('Floor ' + (stack.length - 1) + ' / ' + target);
    },
    draw: function (c) {
      var W = RZ.W, H = RZ.H, t = RZ.t, i, n = stack.length, k = Math.min(1, n / 34), B = baseY();
      // sky climbs from sunrise to space
      var a = k < 0.5 ? k * 2 : 1, b = k < 0.5 ? 0 : (k - 0.5) * 2;
      c.fillStyle = RZ.lg(c, 0, 0, 0, H, ['hsl(' + (215 + b * 30) + ',70%,' + (62 - a * 22 - b * 30) + '%)', 'hsl(' + (28 + a * 180) + ',85%,' + (74 - b * 45) + '%)']); c.fillRect(0, 0, W, H);
      if (k > 0.35) for (i = 0; i < 60; i++) { c.globalAlpha = Math.min(1, (k - 0.35) * 3) * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + i))); c.fillStyle = '#fff'; c.fillRect((i * 71.7) % W, (i * 113.3) % H, 1.7, 1.7); }
      c.globalAlpha = 1;
      c.fillStyle = RZ.rg(c, W * 0.78, H * 0.2, 8, 110, ['rgba(255,244,200,.7)', 'rgba(255,244,200,0)']); c.beginPath(); c.arc(W * 0.78, H * 0.2, 110, 0, 6.3); c.fill();
      c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(W * 0.78, H * 0.2, 26, 0, 6.3); c.fill();
      c.save(); c.translate(0, -cam);
      for (i = 0; i < clouds.length; i++) { var q = clouds[i], y = B + q.y - 220 + cam * 0.5; c.fillStyle = 'rgba(255,255,255,.7)'; RZ.ell(c, q.x, y, 46 * q.s, 15 * q.s); RZ.ell(c, q.x + 26 * q.s, y - 9 * q.s, 28 * q.s, 14 * q.s); }
      // ground and city silhouette
      c.fillStyle = '#243b55'; for (i = 0; i < 12; i++) c.fillRect(i * (W / 11) - 10, B + BH - 40 - ((i * 37) % 70), W / 13, 200);
      c.fillStyle = '#2f9d5b'; c.fillRect(0, B + BH, W, H); c.fillStyle = '#5fd487'; c.fillRect(0, B + BH, W, 8);
      c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(W / 2, B + BH + 6, W * 0.36, 9, 0, 0, 6.3); c.fill();
      for (i = Math.max(0, n - 26); i < n; i++) block(c, stack[i].x, B - i * BH, stack[i].w, BH, i, false);
      // target flag
      var ty = B - target * BH;
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2; c.setLineDash([8, 8]); c.beginPath(); c.moveTo(0, ty); c.lineTo(W, ty); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#fff'; c.font = '800 11px sans-serif'; c.textAlign = 'right'; c.textBaseline = 'bottom'; c.fillText('GOAL', W - 10, ty - 3);
      if (cur) {
        var cy = B - n * BH;
        block(c, cur.x, cy, cur.w, BH, cur.n, !!cur.gold);
        if (cur.gold) RZ.drawCoin(c, cur.x + cur.w / 2, cy + BH / 2, 12, t);
        var top = stack[n - 1]; c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(top.x, cy - 400, top.w, 400 + BH); // drop guide
      }
      for (i = 0; i < pieces.length; i++) { var p = pieces[i]; c.save(); c.translate(p.x + p.w / 2, p.y + BH / 2); c.rotate(p.rot); block(c, -p.w / 2, -BH / 2, p.w, BH, p.n, false); c.restore(); }
      c.restore();
    }
  });
})();

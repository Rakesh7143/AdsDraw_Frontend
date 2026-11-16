// Block Summit (3D): blocks slide in from alternating sides (left, then front). Tap to drop.
// The overhang is sliced off and tumbles away. Perfect drops keep the full size.
// Goal: reach the target height.
(function () {
  'use strict';
  var RZ = window.RZ, RZ3 = window.RZ3;
  if (!RZ3 || !RZ3.ok) return;
  var T = window.THREE, SIZE = 3.2, RANGE = 5.2, BH = 1;
  var unit = new T.BoxGeometry(1, 1, 1); unit.keep = true;
  var stack, cur, target, combo, perfects, pieces, done, camY, clouds, goalRing, skyStep, coinMesh;

  function color(n, gold) { return gold ? new T.Color('#ffc928') : new T.Color().setHSL(((205 + n * 13) % 360) / 360, 0.72, 0.56); }
  function box(w, d, n, gold) {
    var m = new T.Mesh(unit, RZ3.own(new T.MeshLambertMaterial({ color: color(n, gold) })));
    m.scale.set(w, BH, d); return RZ3.add(m);
  }
  function sky(n) {
    var k = Math.min(1, n / 34), a = k < 0.5 ? k * 2 : 1, b = k < 0.5 ? 0 : (k - 0.5) * 2;
    RZ3.sky(['hsl(' + (215 + b * 30) + ',70%,' + (62 - a * 22 - b * 30) + '%)', 'hsl(' + (28 + a * 180) + ',85%,' + (74 - b * 45) + '%)']);
  }
  function spawn() {
    var top = stack[stack.length - 1], n = stack.length, ax = n % 2 ? 'x' : 'z';
    cur = { x: top.x, z: top.z, w: top.w, d: top.d, ax: ax, dir: 1, age: 0, n: n, sp: Math.min(13, 4 + n * 0.33 + RZ.stage * 0.3), gold: RZ.bonusDue() };
    cur[ax] = -RANGE; cur.mesh = box(cur.w, cur.d, n, !!cur.gold);
    if (cur.gold) { coinMesh = RZ3.add(RZ3.coin()); coinMesh.scale.set(0.8, 0.8, 0.8); }
  }
  function pop(text, x, y, z, col, size) { var p = RZ3.screen(x, y, z); RZ.popup(text, p.x, p.y - 30, col, size); return p; }

  RZ.start({
    gl: true,
    help: 'TAP to drop the block.\nLine it up with the tower. Perfect drops keep it wide.',
    init: function () {
      var i, m;
      RZ3.reset({ fov: 36 }); skyStep = 0; sky(0);
      target = 12 + 3 * RZ.stage; combo = 0; perfects = 0; pieces = []; done = false; camY = 0; coinMesh = null;
      m = box(SIZE, SIZE, 0); m.scale.y = 14; m.position.y = -7.5; m.material.color.set('#3a4a78');   // pedestal
      var ground = new T.Mesh(new T.CylinderGeometry(60, 60, 1, 40), RZ3.own(new T.MeshLambertMaterial({ color: '#3aa866' }))); ground.position.y = -15; RZ3.add(ground);
      for (i = 0; i < 26; i++) { // little city far below, for a sense of height
        var a = Math.random() * 6.283, r = RZ.rnd(9, 40), h = RZ.rnd(2, 9);
        m = new T.Mesh(unit, RZ3.own(new T.MeshLambertMaterial({ color: RZ.pick(['#4b5d8f', '#5c6fa8', '#3f4f7d', '#7083bd']) })));
        m.scale.set(RZ.rnd(1.5, 3), h, RZ.rnd(1.5, 3)); m.position.set(Math.cos(a) * r, -14.5 + h / 2, Math.sin(a) * r); RZ3.add(m);
      }
      clouds = [];
      for (i = 0; i < 12; i++) {
        m = new T.Mesh(new T.SphereGeometry(1, 8, 6), RZ3.own(new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 })));
        m.scale.set(RZ.rnd(1.6, 3), RZ.rnd(0.45, 0.8), RZ.rnd(1, 2)); m.position.set(RZ.rnd(-22, 4), i * 4 - 6 + RZ.rnd(-1, 1), RZ.rnd(-22, 4)); m.v = RZ.rnd(0.2, 0.8);
        clouds.push(RZ3.add(m));
      }
      goalRing = new T.Mesh(unit, RZ3.own(new T.MeshBasicMaterial({ color: '#ffd54a', transparent: true, opacity: 0.3 })));
      goalRing.scale.set(SIZE + 1.4, 0.06, SIZE + 1.4); goalRing.position.y = target * BH + BH; RZ3.add(goalRing);
      stack = [{ x: 0, z: 0, w: SIZE, d: SIZE, mesh: box(SIZE, SIZE, 0) }]; stack[0].mesh.position.y = BH / 2;
      spawn();
    },
    down: function () {
      if (done || !cur || cur.age < 0.22) return;
      var top = stack[stack.length - 1], a = cur.ax, sz = a === 'x' ? 'w' : 'd', S = top[sz], delta = cur[a] - top[a], ov = S - Math.abs(delta);
      var y = stack.length * BH + BH / 2, sign = delta < 0 ? -1 : 1, p;
      if (ov <= 0.12) { // missed the tower
        pieces.push({ mesh: cur.mesh, vy: 0, ax: a, v: cur.dir * 2, rot: cur.dir });
        if (cur.gold) { RZ.bonusMissed(cur.gold); RZ3.remove(coinMesh); coinMesh = null; }
        cur = null; done = true; RZ.sfx('boom'); RZ.shake(8, 0.3);
        RZ.end({ title: 'Tower toppled!', text: 'You built ' + (stack.length - 1) + ' of ' + target + ' floors.' });
        return;
      }
      var b = { x: cur.x, z: cur.z, w: cur.w, d: cur.d, mesh: cur.mesh };
      if (Math.abs(delta) < 0.16) {
        combo++; perfects++; b[a] = top[a];
        if (combo >= 3) { b.w = Math.min(SIZE, b.w + 0.2); b.d = Math.min(SIZE, b.d + 0.2); }
        p = pop(combo > 1 ? 'PERFECT x' + combo : 'PERFECT', b.x, y + 1, b.z, '#ffd54a', 26); RZ.burst(p.x, p.y + 30, ['#fff', '#ffd54a'], 16, 200, 4, 0);
        RZ.sfx('good'); RZ.haptic('medium');
      } else {
        combo = 0; b[sz] = ov; b[a] = top[a] + delta / 2;
        var cut = box(a === 'x' ? Math.abs(delta) : cur.w, a === 'z' ? Math.abs(delta) : cur.d, cur.n, !!cur.gold);
        cut.position.set(cur.x, y, cur.z); cut.position[a] = top[a] + sign * (S / 2 + Math.abs(delta) / 2);
        pieces.push({ mesh: cut, vy: 0, ax: a, v: sign * 2.2, rot: sign });
        RZ.sfx('tick'); RZ.haptic('light');
      }
      b.mesh.scale.set(b.w, BH, b.d); b.mesh.position.set(b.x, y, b.z); stack.push(b);
      if (cur.gold) { if (ov >= S * 0.6) { p = RZ3.screen(b.x, y, b.z); RZ.bonusGot(cur.gold, p.x, p.y); } else RZ.bonusMissed(cur.gold); RZ3.remove(coinMesh); coinMesh = null; }
      RZ.score = (stack.length - 1) + perfects * 2;
      if (stack.length - 1 >= target) { cur = null; done = true; RZ.score += 30; RZ.end({ win: true, title: 'Summit reached!', text: 'Tower bonus +30  ·  ' + perfects + ' perfect drops' }); return; }
      spawn();
    },
    update: function (dt) {
      var i, p;
      if (cur) {
        cur.age += dt; cur[cur.ax] += cur.dir * cur.sp * dt;
        if (cur[cur.ax] > RANGE) cur.dir = -1; else if (cur[cur.ax] < -RANGE) cur.dir = 1;
      }
      camY = RZ.lerp(camY, Math.max(0, stack.length - 3) * BH, Math.min(1, dt * 4));
      for (i = pieces.length - 1; i >= 0; i--) {
        p = pieces[i]; p.vy -= 26 * dt; p.mesh.position.y += p.vy * dt; p.mesh.position[p.ax] += p.v * dt;
        p.mesh.rotation[p.ax === 'x' ? 'z' : 'x'] += (p.ax === 'x' ? -1 : 1) * p.rot * 2.4 * dt;
        if (p.mesh.position.y < camY - 22) { RZ3.remove(p.mesh); pieces.splice(i, 1); }
      }
      for (i = 0; i < clouds.length; i++) { clouds[i].position.x += clouds[i].v * dt; if (clouds[i].position.x > 8) clouds[i].position.x = -26; }
      var st = Math.floor(stack.length / 5); if (st !== skyStep) { skyStep = st; sky(stack.length); }
      RZ.info('Floor ' + (stack.length - 1) + ' / ' + target);
    },
    draw: function () {
      var cam = RZ3.cam, need = 5.6, dist = need / (Math.tan((cam.fov * Math.PI) / 360) * cam.aspect), k = dist / Math.sqrt(2.72);
      cam.position.set(k, camY + 2 + k * 0.85, k); cam.lookAt(0, camY + 2, 0);
      if (cur) {
        cur.mesh.position.set(cur.x, stack.length * BH + BH / 2, cur.z);
        if (coinMesh) { coinMesh.position.set(cur.x, stack.length * BH + BH + 0.9, cur.z); coinMesh.rotation.y = RZ.t * 4; }
      }
    }
  });
})();

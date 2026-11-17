// Dune Drift Derby (3D): buggy race against 5 rivals over a real 3D track with a chase camera.
// Same rules as the 2D version: hold left / right to steer, blue pads boost, finish 1st to win.
// Everything marked "feel" below is visual / audio only and never changes speed, position, rank or score.
(function () {
  'use strict';
  var RZ = window.RZ, RZ3 = window.RZ3, cfg = RZ.cfg;
  if (!RZ3 || !RZ3.ok) return; // no WebGL: the 2D game takes over
  var T = window.THREE, LAPS = 2, MAXS = 60, HP = Math.PI / 2;
  var tk, s, px, speed, boostT, padCool, hitCool, steer, rivals, pads, coin, done, rank, me, lapLen;
  // feel state
  var th, chev, crowds, sq, sqV, pitch, lastSpeed, camOff, camBack, prevRank, lastCount, dustC, finT, won, v3 = new T.Vector3();
  var COLS = [['#35c2ff', '#1b7fb5'], ['#ff4d6d', '#b3243f'], ['#7bd957', '#3f8f2a'], ['#b388ff', '#6b3fd1'], ['#ffd54a', '#c79200']];
  var LAYOUT = {
    'coral-coast': [[90, 0, 0], [220, 2.5, 0], [140, 0, 22], [200, -3.5, -22], [160, 0, 0], [240, 3, 30], [180, -2, -30], [150, 0, 0], [220, -4, 18], [200, 2, -18], [240, 0, 0]],
    'ember-canyon': [[80, 0, 0], [180, -4, 40], [160, 4.5, -20], [120, 0, 45], [220, -5, -65], [150, 3, 30], [200, 0, -30], [220, 5, 50], [180, -4.5, -50], [190, 2, 0], [240, 0, 0]],
    'midnight-bay': [[80, 0, 0], [200, 4, 0], [120, -5, 20], [180, 5.5, -20], [140, 0, 35], [220, -5.5, -35], [160, 4, 0], [200, -3, 28], [180, 6, -28], [200, -4, 0], [260, 0, 0]]
  };
  // per-map look: colour grade for the post pass, and the dust colour kicked up on the road
  var LOOK = {
    'coral-coast': { grade: { bloom: 0.42, th: 0.84, sat: 1.16, con: 1.05, tint: [1.02, 1, 0.97] }, dust: '#efe0b4' },
    'ember-canyon': { grade: { bloom: 0.55, th: 0.78, sat: 1.12, con: 1.08, tint: [1.05, 0.98, 0.92] }, dust: '#e0a070' },
    'midnight-bay': { grade: { bloom: 0.95, th: 0.55, sat: 1.2, con: 1.1, vig: 0.42, tint: [0.95, 0.97, 1.08] }, dust: '#5a6290' }
  };

  // ── track dressing (feel) ──
  function sideObj(obj, at, off, side) { tk.place(obj, at, off); obj.rotation.y += side * HP; obj.updateMatrix(); return obj; }
  function stands(at) { // two spectator stands facing the road, with an animated crowd on the tiers
    var len = 14, perTier = Math.round(12 * RZ3.density()), list = [], side, j, k;
    for (side = -1; side <= 1; side += 2) {
      var st = sideObj(RZ3.mesh(RZ3.model('stand', len)), at, side * (tk.HW + 4.2), side);
      tk.group.add(st); list.push(st);
    }
    var n = list.length * 3 * perTier;
    var cr = RZ3.crowd(n, function (i, o) {
      var st2 = list[Math.floor(i / (3 * perTier))], tier = Math.floor(i / perTier) % 3, x = -len / 2 + 0.8 + ((i % perTier) + Math.random() * 0.4) * ((len - 1.6) / perTier);
      o.position.set(x, 0.5 + tier * 0.5, tier * 1.4).applyMatrix4(st2.matrix); o.rotation.y = st2.rotation.y;
    });
    tk.group.add(cr.mesh); cr.at = at;
    return cr;
  }
  function dress(map) {
    var arch = RZ3.model('arch', tk.HW + 1.2, th.rum1 === '#ffffff' ? '#ff3d5a' : th.rum1);
    var a1 = RZ3.mesh(arch); tk.place(a1, 16, 0); tk.group.add(a1);
    var a2 = RZ3.mesh(arch); tk.place(a2, tk.len, 0); tk.group.add(a2);
    crowds = [stands(14), stands(tk.len - 10)];
    // glowing chevrons on every boost pad (they pulse, and bloom picks them up)
    var cg = RZ3.model('chevron'), mat = RZ3.own(new T.MeshBasicMaterial({ vertexColors: true, color: '#7df9ff' }));
    chev = new T.InstancedMesh(cg, mat, pads.length * 3); chev.frustumCulled = false;
    var d = new T.Object3D(), i, k;
    for (i = 0; i < pads.length; i++) for (k = 0; k < 3; k++) { tk.place(d, pads[i].s + 2.5 + k * 4.5, pads[i].o * tk.HW, 0.06); d.updateMatrix(); chev.setMatrixAt(i * 3 + k, d.matrix); }
    tk.group.add(chev);
    if (map === 'midnight-bay') { // street lamps light up the night: glow dots on posts along the road
      var lamp = RZ3.model('post', '#ffe08a');
      var lm = new T.InstancedMesh(lamp, RZ3.M.glow, Math.ceil(tk.len / 60) * 2), n = 0;
      for (var s2 = 30; s2 < tk.len && n < lm.count - 1; s2 += 60) for (var sd = -1; sd <= 1; sd += 2) { sideObj(d, s2, sd * (tk.HW + 1.6), sd > 0 ? 2 : 0); d.scale.set(1, 1, 1); d.updateMatrix(); lm.setMatrixAt(n++, d.matrix); }
      lm.count = n; lm.frustumCulled = false; tk.group.add(lm);
    }
  }

  RZ.start({
    gl: true,
    music: 'drive',
    help: 'Hold LEFT or RIGHT side to steer.\nDrive over blue pads for a boost. Stay on the road!',
    init: function () {
      var map = LAYOUT[cfg.map] ? cfg.map : 'coral-coast', i, L = LAYOUT[map];
      th = RZ.ROAD_THEMES[map];
      lapLen = 0; for (i = 0; i < L.length; i++) lapLen += L[i][0];
      pads = []; for (i = 150; i < lapLen * LAPS - 80; i += 230) pads.push({ s: i, len: 14, o: RZ.pick([-0.6, 0, 0.6]), used: false });
      RZ3.reset({ sky: th.sky, fog: [th.fog, 70, 300], night: !!th.stars, fov: 62, grade: LOOK[map].grade });
      tk = RZ3.Track(L, th, LAPS, pads); tk.decorate(th.props, 11);
      s = 6; px = 0; speed = 0; boostT = 0; padCool = 0; hitCool = 0; steer = 0; coin = null; done = false; rank = 6;
      me = RZ3.vehicle('buggy'); RZ3.add(me.root);
      rivals = [];
      var top = Math.min(1.08, 0.97 + RZ.lvl * 0.006);
      for (i = 0; i < 5; i++) {
        var base = [-0.6, 0.6, 0, -0.6, 0.6][i], v = RZ3.vehicle('car', COLS[i][0], COLS[i][1]);
        RZ3.add(v.root);
        rivals.push({ s: 6 + (i + 1) * 7, o: base, base: base, sp: MAXS * (top - (4 - i) * 0.016), wob: 0.5 + i * 0.23, mesh: v.root, veh: v, lo: base });
      }
      dress(map);
      sq = 0; sqV = 0; pitch = 0; lastSpeed = 0; camOff = 0; camBack = 12; prevRank = 6; lastCount = -1; dustC = LOOK[map].dust; finT = 0; won = false;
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
        if (off && speed > MAXS * 0.3) { sqV += RZ.rnd(-1.5, 1.5); if (Math.random() < 0.08) RZ.haptic('light'); } // feel: bumpy off-road
      }
      px = RZ.clamp(px, -2.1, 2.1); s += speed * dt;
      if (boostT > 0) boostT -= dt; if (padCool > 0) padCool -= dt; if (hitCool > 0) hitCool -= dt;
      for (i = 0; i < pads.length; i++) if (padCool <= 0 && s > pads[i].s && s < pads[i].s + pads[i].len && Math.abs(px - pads[i].o) < 0.3) {
        boostT = 2.6; padCool = 1.2; RZ.sfx('boost'); RZ.popup('BOOST!', W / 2, RZ.H * 0.5, '#7df9ff', 34); RZ.haptic('medium');
        sqV -= 7; RZ3.shake(0.15); RZ.sfx('whoosh'); // feel: stretch + whoosh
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
          crash(r, d); // feel
        }
      }
      if (!coin) { var tok = RZ.bonusDue(); if (tok && s + 130 < tk.len) { coin = { s: s + 120, o: RZ.pick([-0.62, 0, 0.62]), tk: tok, mesh: RZ3.add(RZ3.coin()) }; coin.mesh.scale.set(1.5, 1.5, 1.5); } else if (tok) RZ.bonusMissed(tok); }
      else {
        var g = coin.s - s;
        if (Math.abs(g) < 3.2 && Math.abs(coin.o - px) < 0.4) { RZ.bonusGot(coin.tk, W / 2, RZ.H * 0.6); pickup(coin); RZ3.remove(coin.mesh); coin = null; }
        else if (g < -8) { RZ.bonusMissed(coin.tk); RZ3.remove(coin.mesh); coin = null; }
      }
      RZ.score = (s - 6) * 0.5;
      var lap = Math.min(LAPS, Math.floor(s / lapLen) + 1);
      RZ.dbg = 'rank=' + rank + ' lap=' + lap;
      RZ.info('Lap ' + lap + '/' + LAPS + '  ·  P' + rank + '/6');
      // feel: overtakes, countdown beeps, engine sound
      if (go && rank < prevRank) { RZ.sfx('whoosh'); RZ.haptic('light'); RZ.popup(rank === 1 ? 'P1!' : 'OVERTAKE!', W / 2, RZ.H * 0.42, rank === 1 ? '#ffd54a' : '#ffffff', rank === 1 ? 40 : 28); }
      prevRank = rank;
      var cnt = t < 3 ? 3 - Math.floor(t) : 0;
      if (cnt !== lastCount) { lastCount = cnt; RZ.sfx(cnt ? 'count' : 'go'); RZ.haptic(cnt ? 'light' : 'medium'); }
      RZ.motor(Math.min(1.3, speed / MAXS), boostT > 0);
      if (s >= tk.len || t > 260) {
        done = true;
        var fin = s >= tk.len, bonus = fin ? [500, 300, 150, 60, 30, 0][rank - 1] : 0;
        RZ.score += bonus;
        won = fin && rank === 1; finT = 0.001;
        if (fin) { RZ.slowmo(0.3, 1.3); if (won) RZ.sfx('cheer'); }
        RZ.end({ win: fin && rank === 1, title: !fin ? 'Out of time' : rank === 1 ? 'You won the race!' : 'Finished P' + rank + ' of 6',
          text: fin ? 'Podium bonus +' + bonus + (rank === 1 ? '' : '\nFinish 1st to earn the race reward.') : 'The race took too long.',
          stars: !fin ? 0 : rank === 1 ? 3 : rank <= 3 ? 2 : 1, delay: fin ? 1500 : 700 });
      }
    },
    auto: function () { return px > 0.1 ? -1 : px < -0.1 ? 1 : 0; }, // lane-keeping test driver
    draw: function (c, dt) {
      var W = RZ.W, H = RZ.H, t = RZ.t, i, off = px * tk.HW, sp = speed / MAXS, boosting = boostT > 0 && !done;
      if (done) { // feel: after the line everyone rolls on in slow motion (rules are already settled)
        speed *= Math.max(0, 1 - dt * 0.5); s += speed * dt; finT += dt;
        for (i = 0; i < rivals.length; i++) rivals[i].s += rivals[i].sp * 0.85 * dt;
      }
      // ── player buggy: lean, pitch, squash & stretch, spinning wheels ──
      var p = tk.place(me.root, s, off);
      me.root.rotation.y -= steer * 0.22;
      var acc = dt > 0 ? (speed - lastSpeed) / dt / MAXS : 0; lastSpeed = speed;
      pitch = RZ.lerp(pitch, RZ.clamp(acc * 0.12, -0.08, 0.1) + (boosting ? 0.05 : 0), Math.min(1, dt * 6));
      sqV += (-sq * 180 - sqV * 12) * dt; sq += sqV * dt;
      var k = RZ.clamp(sq * 0.04, -0.18, 0.18);
      me.body.rotation.set(pitch, 0, steer * 0.09 * Math.min(1, sp * 1.5));
      me.body.scale.set(1 + k * 0.5, 1 - k, 1 + k * 0.5 + (boosting ? 0.04 : 0));
      me.body.position.y = Math.abs(Math.sin(t * 30)) * 0.03 * sp + (Math.abs(px) > 1.02 && sp > 0.3 ? Math.random() * 0.06 : 0);
      me.drive(speed * dt, -steer * 0.35);
      // ── particles: dust, boost flame (all in world space, carried along with the buggy) ──
      var fx = Math.sin(p.h), fz = -Math.cos(p.h), vel = [fx * speed, 0, fz * speed];
      if (sp > 0.15 && dt > 0) {
        var offRoad = Math.abs(px) > 1.02, n = offRoad ? 2 : Math.random() < sp * 0.7 ? 1 : 0;
        for (i = 0; i < n; i++) {
          var side = Math.random() < 0.5 ? -1 : 1;
          me.root.localToWorld(v3.set(side * 0.95, 0.25, 1.3));
          RZ3.FX.dust(v3.x, v3.y, v3.z, offRoad ? th.g1 : dustC, [vel[0] * 0.72, 0, vel[2] * 0.72], offRoad);
        }
      }
      if (boosting && dt > 0) for (i = -1; i <= 1; i += 2) {
        me.root.localToWorld(v3.set(i * 0.3, 1.0, 1.9));
        RZ3.FX.flame(v3.x, v3.y, v3.z, [vel[0] * 0.92 - fx * 4, 0.6, vel[2] * 0.92 - fz * 4]);
        RZ3.FX.flame(v3.x, v3.y, v3.z, [vel[0] * 0.95 - fx * 2, 0.4, vel[2] * 0.95 - fz * 2]);
      }
      // ── rivals ──
      for (i = 0; i < rivals.length; i++) {
        var r = rivals[i], rp = tk.place(r.mesh, r.s, r.o * tk.HW);
        var yaw = dt > 0 ? RZ.clamp((r.o - r.lo) / dt * 0.25, -0.15, 0.15) : 0; r.lo = r.o;
        r.mesh.rotation.y -= yaw; r.veh.body.rotation.z = yaw * 0.3;
        r.veh.drive(r.sp * dt, -yaw * 2);
        var rd = r.s - s;
        if (dt > 0 && rd > -10 && rd < 60 && Math.random() < 0.3) {
          r.mesh.localToWorld(v3.set(RZ.pick([-0.9, 0.9]), 0.2, 1.6));
          RZ3.FX.dust(v3.x, v3.y, v3.z, dustC, [Math.sin(rp.h) * r.sp * 0.72, 0, -Math.cos(rp.h) * r.sp * 0.72]);
        }
      }
      // ── bonus coin: bob, spin, pulse and a sparkle trail ──
      if (coin) {
        tk.place(coin.mesh, coin.s, coin.o * tk.HW, 1.6 + Math.sin(t * 4) * 0.25);
        coin.mesh.rotation.y += t * 4; var cs = 1.5 + Math.sin(t * 8) * 0.12; coin.mesh.scale.set(cs, cs, cs);
        if (dt > 0 && Math.random() < 0.4) RZ3.emit(coin.mesh.position.x, coin.mesh.position.y, coin.mesh.position.z, { c: ['#fff3b0', '#ffd54a'], spread: 2, life: 0.5, size: 0.35, size1: 0, jit: 1.4, flut: 20 });
      }
      // ── pads, crowd, finish ──
      chev.material.color.setHSL(0.5, 1, 0.55 + Math.abs(Math.sin(t * 5)) * 0.4);
      for (i = 0; i < crowds.length; i++) if (Math.abs(crowds[i].at - s) < 260) crowds[i].update(t, done ? (won ? 1 : 0.4) : i === 0 && t < 4 ? 0.6 : 0.15);
      if (done && finT < 1.6 && Math.random() < 0.6 && s - tk.len < 80) { // confetti over the finish line
        var fp = tk.at(tk.len); RZ3.FX.confetti(fp.x + RZ.rnd(-6, 6), fp.y + 7, fp.z, won ? 10 : 4, 5);
      }
      // ── camera: smooth chase, lean into turns, FOV kick + speed blur on boost ──
      camOff = RZ.lerp(camOff, off, Math.min(1, dt * 6));
      camBack = RZ.lerp(camBack, done ? 9 + finT * 3 : boosting ? 13.8 : 12, Math.min(1, dt * 3));
      tk.chase(s, camOff, camBack, done ? 4.6 + finT * 0.8 : 4.6);
      RZ3.cam.rotateZ(-steer * 0.03 * sp);
      RZ3.setSpeed(boosting ? 1 : Math.max(0, sp - 0.6) * 0.6, 11);
      // ── 2D overlay ──
      if (boosting && !RZ3.speedBlur()) { // Low quality: speed lines instead of the post blur
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2;
        for (i = 0; i < 14; i++) { var a = Math.random() * 6.28, r0 = W * (0.35 + Math.random() * 0.3); c.beginPath(); c.moveTo(W / 2 + Math.cos(a) * r0, H * 0.5 + Math.sin(a) * r0); c.lineTo(W / 2 + Math.cos(a) * r0 * 1.5, H * 0.5 + Math.sin(a) * r0 * 1.5); c.stroke(); }
      }
      hud(c, W, H, t);
    }
  });

  // feel: collision sparks, squash and a camera kick
  function crash(r, d) {
    var a = tk.at(s + d * 0.5), mid = (r.o + px) * 0.5 * tk.HW;
    var fx = Math.sin(a.h), fz = -Math.cos(a.h);
    RZ3.FX.spark(a.x + Math.cos(a.h) * mid, a.y + 0.8, a.z + Math.sin(a.h) * mid, 22, [fx * speed * 0.9, 0, fz * speed * 0.9]);
    RZ3.shake(0.45); sqV += 9; RZ.sfx('crash');
  }
  // feel: coin burst where the coin was
  function pickup(cn) {
    var a = tk.at(cn.s), q = cn.mesh.position, fx = Math.sin(a.h) * speed * 0.9, fz = -Math.cos(a.h) * speed * 0.9;
    RZ3.emit(q.x, q.y, q.z, { n: 30, c: ['#fff3b0', '#ffd54a', '#ffb300'], v: [fx, 0, fz], spread: 7, up: 2, life: 0.7, size: 0.6, size1: 0, drag: 2, flut: 22 });
    sqV -= 4;
  }

  function hud(c, W, H, t) {
    var i, kmh = Math.round((speed / MAXS) * 186), sp = Math.min(1.27, speed / MAXS) / 1.27;
    // speedometer: arc gauge
    var gx = 62, gy = H - 52, R = 40;
    c.fillStyle = 'rgba(8,12,28,.55)'; c.beginPath(); c.arc(gx, gy, R + 8, 0, 6.3); c.fill();
    c.lineCap = 'round'; c.lineWidth = 7;
    c.strokeStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.arc(gx, gy, R, Math.PI * 0.75, Math.PI * 2.25); c.stroke();
    c.strokeStyle = boostT > 0 ? '#7df9ff' : sp > 0.75 ? '#ffd54a' : '#ffffff'; c.beginPath(); c.arc(gx, gy, R, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * sp)); c.stroke();
    c.fillStyle = '#fff'; c.font = '900 24px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(kmh, gx, gy - 2);
    c.font = '800 9px sans-serif'; c.fillStyle = 'rgba(255,255,255,.7)'; c.fillText('KM/H', gx, gy + 16);
    // race progress with rival dots
    var bx = W - 22, by = H * 0.3, bh = H * 0.4, pr = Math.min(1, s / tk.len);
    c.fillStyle = 'rgba(8,12,28,.5)'; RZ.rr(c, bx, by, 8, bh, 4); c.fill();
    c.fillStyle = '#ffd54a'; RZ.rr(c, bx, by + bh * (1 - pr), 8, bh * pr, 4); c.fill();
    for (i = 0; i < rivals.length; i++) {
      var rp = Math.min(1, rivals[i].s / tk.len);
      c.fillStyle = COLS[i][0]; c.beginPath(); c.arc(bx + 4, by + bh * (1 - rp), 4, 0, 6.3); c.fill();
    }
    c.fillStyle = '#fff'; c.strokeStyle = '#ff7a1a'; c.lineWidth = 3; c.beginPath(); c.arc(bx + 4, by + bh * (1 - pr), 6.5, 0, 6.3); c.fill(); c.stroke();
    // countdown with a pop on every number
    if (t > 0 && t < 3.8) {
      var n = t < 3 ? String(3 - Math.floor(t)) : 'GO!', f = t < 3 ? t % 1 : (t - 3) / 0.8;
      var pop = 1.5 - 0.5 * Math.min(1, f * 5), alpha = t < 3 ? 1 : 1 - f;
      c.save(); c.globalAlpha = Math.max(0, alpha); c.translate(W / 2, H * 0.3); c.scale(pop, pop);
      c.font = '900 ' + Math.round(W * 0.26) + 'px sans-serif'; c.textAlign = 'center'; c.lineWidth = 10; c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,.45)';
      c.strokeText(n, 0, 0); c.fillStyle = t < 3 ? '#ffd54a' : '#7dff8a'; c.fillText(n, 0, 0);
      c.restore();
    }
  }
})();

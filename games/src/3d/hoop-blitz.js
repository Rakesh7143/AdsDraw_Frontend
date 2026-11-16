// Hoop Blitz (3D): swipe up to throw a real 3D ball at a moving hoop. It can bank off the
// backboard, clank off the rim or drop clean through. 45 seconds. Swish = 3, basket = 2.
(function () {
  'use strict';
  var RZ = window.RZ, RZ3 = window.RZ3;
  if (!RZ3 || !RZ3.ok) return;
  var T = window.THREE, HP = Math.PI / 2, TIME = 45, G = -15.7, RIM_Y = 3.05, RIM_Z = -7.2, RING = 0.5, BR = 0.26, REST = [0, 1.05, 1.4];
  var hoop, net, balls, rest, restT, timeLeft, target, pts, streak, netT, sx, sy, dragging, done, ballTex, ballGeo, goldMat, ballMat;

  function makeBall(gold) { var m = new T.Mesh(ballGeo, gold ? goldMat : ballMat); return RZ3.add(m); }
  function newRest() { var tk = RZ.bonusDue(); rest = { gold: tk, mesh: makeBall(!!tk) }; rest.mesh.position.set(REST[0], REST[1], REST[2]); }

  RZ.start({
    gl: true,
    help: 'SWIPE UP from the ball to shoot.\nLonger swipe = more power. Aim where the hoop is going!',
    init: function () {
      var m, cam = RZ3.cam;
      RZ3.reset({ sky: ['#12082e', '#2a1463', '#3b1d78'], fov: 58 });
      cam.position.set(0, 2.35, 5.0); cam.lookAt(0, 2.45, -7);
      // wooden court
      var wood = RZ3.tex(512, 512, function (x, w, h) {
        x.fillStyle = '#c9853c'; x.fillRect(0, 0, w, h);
        for (var i = 0; i < 16; i++) { x.fillStyle = i % 2 ? 'rgba(90,45,10,.16)' : 'rgba(255,220,160,.1)'; x.fillRect(i * 32, 0, 32, h); x.fillStyle = 'rgba(60,30,8,.4)'; x.fillRect(i * 32, 0, 1.5, h); }
        x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 6; x.strokeRect(166, 0, 180, 250); x.beginPath(); x.arc(256, 250, 90, 0, 6.3); x.stroke(); x.beginPath(); x.arc(256, 0, 250, 0, Math.PI); x.stroke();
      });
      m = new T.Mesh(new T.PlaneGeometry(18, 18), RZ3.own(new T.MeshBasicMaterial({ map: wood }))); m.rotation.x = -HP; m.position.set(0, 0, -2); RZ3.add(m);
      // crowd wall
      var crowd = RZ3.tex(512, 256, function (x, w, h) {
        x.fillStyle = '#1a0f45'; x.fillRect(0, 0, w, h);
        for (var i = 0; i < 2600; i++) { x.fillStyle = RZ.pick(['#ff4d6d', '#35c2ff', '#ffd54a', '#b388ff', '#ffffff', '#7dff8a']); x.globalAlpha = RZ.rnd(0.25, 0.8); x.beginPath(); x.arc(Math.random() * w, 40 + Math.random() * (h - 60), RZ.rnd(0.8, 1.9), 0, 6.3); x.fill(); }
        x.globalAlpha = 1; x.fillStyle = '#ffd54a'; x.fillRect(0, h - 14, w, 5);
      });
      m = new T.Mesh(new T.PlaneGeometry(34, 15), RZ3.own(new T.MeshBasicMaterial({ map: crowd }))); m.position.set(0, 7, -11.5); RZ3.add(m);
      [-1, 1].forEach(function (sd) { // spotlight beams
        var b = new T.Mesh(new T.ConeGeometry(3.4, 14, 16, 1, true), RZ3.own(new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.07, side: T.DoubleSide, depthWrite: false })));
        b.position.set(sd * 4.5, 7, -6); b.rotation.z = sd * 0.18; RZ3.add(b);
      });
      // hoop: backboard, ring, net, post
      hoop = new T.Group();
      var board = RZ3.tex(256, 160, function (x, w, h) { x.fillStyle = '#f4f8ff'; x.fillRect(0, 0, w, h); x.strokeStyle = '#ff4d2e'; x.lineWidth = 9; x.strokeRect(5, 5, w - 10, h - 10); x.strokeRect(w / 2 - 44, h - 92, 88, 62); });
      m = new T.Mesh(new T.BoxGeometry(1.9, 1.2, 0.08), RZ3.own(new T.MeshLambertMaterial({ map: board }))); m.position.set(0, 3.55, -7.78); hoop.add(m);
      m = new T.Mesh(new T.TorusGeometry(RING, 0.04, 8, 28), RZ3.own(new T.MeshLambertMaterial({ color: '#ff5a2e' }))); m.rotation.x = HP; m.position.set(0, RIM_Y, RIM_Z); hoop.add(m);
      m = new T.Mesh(new T.BoxGeometry(0.14, 0.08, 0.3), RZ3.own(new T.MeshLambertMaterial({ color: '#ff5a2e' }))); m.position.set(0, RIM_Y, -7.62); hoop.add(m);
      net = new T.Mesh(new T.CylinderGeometry(RING, RING * 0.62, 0.62, 12, 3, true), RZ3.own(new T.MeshBasicMaterial({ color: '#ffffff', wireframe: true }))); net.position.set(0, RIM_Y - 0.33, RIM_Z); hoop.add(net);
      m = new T.Mesh(new T.BoxGeometry(0.22, 3.6, 0.22), RZ3.own(new T.MeshLambertMaterial({ color: '#3a3f58' }))); m.position.set(0, 1.8, -8.3); hoop.add(m);
      m = new T.Mesh(new T.BoxGeometry(0.16, 0.16, 0.6), RZ3.own(new T.MeshLambertMaterial({ color: '#3a3f58' }))); m.position.set(0, 3.5, -8.05); hoop.add(m);
      RZ3.add(hoop); hoop.ph = 0;
      // ball
      ballTex = RZ3.tex(256, 128, function (x, w, h) {
        x.fillStyle = '#f47a1c'; x.fillRect(0, 0, w, h); x.strokeStyle = '#3a1a05'; x.lineWidth = 5;
        x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.moveTo(w / 4, 0); x.lineTo(w / 4, h); x.moveTo(3 * w / 4, 0); x.lineTo(3 * w / 4, h); x.stroke();
        x.beginPath(); x.ellipse(w / 2, h / 2, 34, h / 2, 0, 0, 6.3); x.stroke(); x.beginPath(); x.ellipse(0, h / 2, 34, h / 2, 0, 0, 6.3); x.ellipse(w, h / 2, 34, h / 2, 0, 0, 6.3); x.stroke();
      });
      ballGeo = new T.SphereGeometry(BR, 18, 14); ballGeo.keep = true; ballMat = RZ3.own(new T.MeshLambertMaterial({ map: ballTex })); goldMat = RZ3.own(new T.MeshLambertMaterial({ color: '#ffcf33', emissive: '#7a5200' }));
      balls = []; timeLeft = TIME; pts = 0; streak = 0; netT = 9; dragging = false; done = false; restT = 0;
      target = 12 + 3 * RZ.stage;
      newRest();
    },
    down: function (x, y) { if (rest && y > RZ.H * 0.5) { dragging = true; sx = x; sy = y; } },
    up: function (x, y) {
      if (!dragging || !rest) { dragging = false; return; }
      dragging = false;
      var dx = x - sx, dy = y - sy;
      if (dy > -45) return;
      var p = RZ.clamp(-dy / (RZ.H * 0.3), 0.35, 1.25);
      balls.push({ mesh: rest.mesh, vx: RZ.clamp((dx / RZ.W) * 10, -4.5, 4.5), vy: 6.55 + p * 4.3, vz: -(6.3 + p * 2.6), gold: rest.gold, scored: false, miss: false, age: 0, bounces: 0, fire: streak >= 3 });
      rest = null; restT = 0.38; RZ.sfx('jump');
    },
    update: function (dt) {
      if (done) return;
      var i, b, p, q;
      timeLeft -= dt; netT += dt;
      hoop.ph += dt * Math.min(2.6, 0.7 + 0.22 * RZ.stage);
      hoop.position.x = Math.sin(hoop.ph) * Math.min(2.6, 0.9 + 0.3 * RZ.stage);
      if (!rest) { restT -= dt; if (restT <= 0) newRest(); }
      for (i = balls.length - 1; i >= 0; i--) {
        b = balls[i]; p = b.mesh.position; b.age += dt;
        var py = p.y; b.vy += G * dt; p.x += b.vx * dt; p.y += b.vy * dt; p.z += b.vz * dt;
        b.mesh.rotation.x -= dt * 7; b.mesh.rotation.z -= b.vx * dt;
        var hx = hoop.position.x;
        // backboard
        if (b.vz < 0 && p.z < -7.74 + BR && p.z > -8.2 && p.y > 2.95 && p.y < 4.15 && Math.abs(p.x - hx) < 0.95 + BR) { p.z = -7.74 + BR; b.vz = -b.vz * 0.45; RZ.sfx('hit'); }
        // crossing rim height on the way down
        if (b.vy < 0 && !b.scored && py >= RIM_Y && p.y < RIM_Y) {
          var d = Math.hypot(p.x - hx, p.z - RIM_Z);
          if (d < RING - BR * 0.45) {
            b.scored = true; streak++; netT = 0;
            var sw = d < RING * 0.34, add = (sw ? 3 : 2) + (streak > 3 ? 1 : 0);
            pts += add; RZ.sfx('good'); RZ.haptic(sw ? 'medium' : 'light');
            q = RZ3.screen(hx, RIM_Y, RIM_Z);
            RZ.popup((sw ? 'SWISH! +' : '+') + add, q.x, q.y - 40, sw ? '#ffd54a' : '#fff', sw ? 30 : 24);
            RZ.burst(q.x, q.y + 10, sw ? ['#ffd54a', '#fff'] : '#fff', sw ? 18 : 8, 180, 4);
            if (streak === 3) RZ.popup('ON FIRE!', RZ.W / 2, RZ.H * 0.5, '#ff8a1e', 32);
            if (b.gold) { RZ.bonusGot(b.gold, q.x, q.y); b.gold = null; }
            b.vx *= 0.2; b.vz *= 0.2;
          } else if (d < RING + BR) { // rim clank
            b.scored = true; b.miss = true; b.vy = RZ.rnd(2.2, 3.6); b.vx += (p.x - hx) * 4; b.vz = -b.vz * 0.3 + (p.z - RIM_Z) * 4;
            RZ.sfx('hit'); RZ.shake(3, 0.12);
          }
        }
        if (p.y < BR && b.vy < 0) { p.y = BR; b.vy = -b.vy * 0.55; b.bounces++; }
        if (b.bounces >= 2 || p.z < -10.5 || b.age > 4.5) {
          if (!b.scored || b.miss) streak = 0;
          if (b.gold) RZ.bonusMissed(b.gold);
          RZ3.remove(b.mesh); balls.splice(i, 1);
        }
      }
      RZ.score = pts;
      RZ.info(Math.max(0, Math.ceil(timeLeft)) + 's  ·  ' + pts + ' / ' + target);
      if (timeLeft <= 0) { done = true; var w = pts >= target; RZ.end({ win: w, title: w ? 'Target beaten!' : 'Buzzer!', text: 'You scored ' + pts + ' (target ' + target + ').' }); }
    },
    draw: function (c) {
      var W = RZ.W, H = RZ.H, t = RZ.t;
      var wob = netT < 0.4 ? 1 + Math.sin(netT * 40) * 0.35 * (1 - netT / 0.4) : 1; net.scale.set(1, wob, 1);
      if (rest) {
        rest.mesh.position.y = REST[1] + Math.abs(Math.sin(t * 3)) * 0.06; rest.mesh.rotation.y = t * 0.8;
        if (dragging) { // aim guide
          var p = RZ3.screen(REST[0], REST[1], REST[2]);
          c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 3; c.setLineDash([6, 8]);
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + (RZ.ptr.x - sx) * 0.9, p.y + Math.min(0, RZ.ptr.y - sy) * 0.9); c.stroke(); c.setLineDash([]);
        }
      }
      c.fillStyle = 'rgba(255,255,255,.15)'; RZ.rr(c, 16, H - 20, W - 32, 7, 4); c.fill();
      c.fillStyle = timeLeft < 10 ? '#ff4d6d' : '#7dff8a'; RZ.rr(c, 16, H - 20, (W - 32) * Math.max(0, timeLeft / TIME), 7, 4); c.fill();
    }
  });
})();

// Roz Pick mini-game engine. Shared by all 7 games: canvas + loop, touch input, HUD,
// start / pause / result menus, sound, particles, bonus-coin tokens and the bridge to the app.
// A game calls RZ.start({ help, init, update(dt), draw(ctx), down/move/up(x,y) }).
// 3D games (games/src/3d) set gl: true and draw with RZ3 (kit3d.js); this canvas is then a transparent overlay.
(function () {
  'use strict';
  var RZ = (window.RZ = {});
  var cfg = (RZ.cfg = window.RZ_CONFIG || {});
  if (cfg.sound === undefined) cfg.sound = true;
  var cv = document.getElementById('c'), ctx = cv.getContext('2d');
  var $ = function (id) { return document.getElementById(id); };
  var game = null, state = 'intro', last = 0, ended = false, coinsRun = 0, shownScore = -1;
  var fx = [], pops = [], shakeT = 0, shakeM = 0, flashA = 0, flashC = '#fff';
  var plan = [], collected = [], ac = null, botT = 0;
  RZ.W = 0; RZ.H = 0; RZ.t = 0; RZ.score = 0; RZ.stage = cfg.stage || 1; RZ.ptr = { down: false, x: 0, y: 0 };

  // ── helpers ──
  RZ.rnd = function (a, b) { return a + Math.random() * (b - a); };
  RZ.irnd = function (a, b) { return Math.floor(RZ.rnd(a, b + 1)); };
  RZ.pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  RZ.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  RZ.lerp = function (a, b, t) { return a + (b - a) * t; };
  RZ.rr = function (c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  };
  RZ.lg = function (c, x0, y0, x1, y1, stops) {
    var g = c.createLinearGradient(x0, y0, x1, y1);
    for (var i = 0; i < stops.length; i++) g.addColorStop(i / (stops.length - 1), stops[i]);
    return g;
  };
  RZ.ell = function (c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 6.3); c.fill(); };
  RZ.rg = function (c, x, y, r0, r1, stops) {
    var g = c.createRadialGradient(x, y, r0, x, y, r1);
    for (var i = 0; i < stops.length; i++) g.addColorStop(i / (stops.length - 1), stops[i]);
    return g;
  };
  // spinning gold coin used for every bonus token
  RZ.drawCoin = function (c, x, y, r, t) {
    var sq = Math.abs(Math.cos(t * 3)) * 0.75 + 0.25;
    c.save(); c.translate(x, y);
    c.fillStyle = RZ.rg(c, 0, 0, r * 0.5, r * 2.4, ['rgba(255,214,74,.55)', 'rgba(255,214,74,0)']);
    c.beginPath(); c.arc(0, 0, r * 2.4, 0, 6.3); c.fill();
    c.scale(sq, 1);
    c.fillStyle = '#d98f00'; c.beginPath(); c.arc(0, 0, r, 0, 6.3); c.fill();
    c.fillStyle = RZ.rg(c, -r * 0.3, -r * 0.3, 1, r, ['#fff8c4', '#ffd23a', '#f0a800']);
    c.beginPath(); c.arc(0, 0, r * 0.84, 0, 6.3); c.fill();
    c.fillStyle = '#b97800'; c.font = '900 ' + Math.round(r * 1.05) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('R', 0, r * 0.06);
    c.restore();
  };

  // ── bridge ──
  function post(type, data) {
    var m = data || {}; m.type = type;
    var s = JSON.stringify(m);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(s);
    else if (window.console) console.log('RZ>' + s);
  }
  RZ.haptic = function (style) { post('haptic', { style: style || 'light' }); };
  window.onerror = function (msg, src, line) {
    document.title = 'ERR ' + msg + ' @' + line;
    post('error', { message: String(msg), line: line });
  };

  // ── sound (tiny synth, no audio files) ──
  function tone(f, d, type, vol, to, delay) {
    if (!cfg.sound || !ac) return;
    try {
      var t0 = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + d);
      g.gain.setValueAtTime(vol || 0.1, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + d);
      o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + d + 0.03);
    } catch (e) {}
  }
  RZ.sfx = function (n) {
    if (n === 'coin') { tone(988, 0.09, 'square', 0.07); tone(1319, 0.22, 'square', 0.07, null, 0.08); }
    else if (n === 'hit') tone(220, 0.12, 'square', 0.1, 110);
    else if (n === 'bat') tone(520, 0.08, 'triangle', 0.16, 180);
    else if (n === 'boom') tone(140, 0.4, 'sawtooth', 0.14, 35);
    else if (n === 'jump') tone(420, 0.12, 'sine', 0.09, 720);
    else if (n === 'tick') tone(880, 0.04, 'square', 0.04);
    else if (n === 'good') { tone(660, 0.08, 'triangle', 0.1); tone(880, 0.14, 'triangle', 0.1, null, 0.07); }
    else if (n === 'boost') tone(200, 0.5, 'sawtooth', 0.07, 900);
    else if (n === 'shoot') tone(900, 0.07, 'square', 0.03, 400);
    else if (n === 'win') { tone(523, 0.14, 'triangle', 0.12); tone(659, 0.14, 'triangle', 0.12, null, 0.13); tone(784, 0.14, 'triangle', 0.12, null, 0.26); tone(1047, 0.4, 'triangle', 0.12, null, 0.39); }
    else if (n === 'lose') { tone(392, 0.2, 'sawtooth', 0.08, 300); tone(262, 0.45, 'sawtooth', 0.08, 150, 0.2); }
  };

  // ── effects ──
  RZ.burst = function (x, y, color, n, speed, size, grav) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, s = (speed || 160) * (0.3 + Math.random() * 0.7);
      fx.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 0.4 + Math.random() * 0.5,
        color: color instanceof Array ? RZ.pick(color) : color, size: (size || 4) * (0.5 + Math.random()), g: grav === undefined ? 300 : grav });
    }
    if (fx.length > 420) fx.splice(0, fx.length - 420);
  };
  RZ.popup = function (text, x, y, color, size) {
    pops.push({ text: text, x: x, y: y, life: 0, color: color || '#fff', size: size || 20 });
  };
  RZ.shake = function (m, t) { shakeM = Math.max(shakeM, m || 6); shakeT = Math.max(shakeT, t || 0.25); };
  RZ.flash = function (c, a) { flashC = c || '#fff'; flashA = a || 0.5; };
  function stepFx(dt) {
    var i, p;
    for (i = fx.length - 1; i >= 0; i--) {
      p = fx[i]; p.life += dt; if (p.life >= p.max) { fx.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (i = pops.length - 1; i >= 0; i--) { p = pops[i]; p.life += dt; p.y -= 46 * dt; if (p.life > 1.1) pops.splice(i, 1); }
    if (shakeT > 0) shakeT -= dt; else shakeM = 0;
    if (flashA > 0) flashA = Math.max(0, flashA - dt * 2.2);
  }
  function drawFx() {
    var i, p, k;
    for (i = 0; i < fx.length; i++) {
      p = fx[i]; k = 1 - p.life / p.max;
      ctx.globalAlpha = k; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.4 + k * 0.6), 0, 6.3); ctx.fill();
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (i = 0; i < pops.length; i++) {
      p = pops[i]; k = p.life < 0.15 ? p.life / 0.15 : 1;
      ctx.globalAlpha = p.life > 0.8 ? Math.max(0, (1.1 - p.life) / 0.3) : 1;
      ctx.font = '900 ' + Math.round(p.size * (0.6 + 0.4 * k)) + 'px sans-serif';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  // ── bonus coin tokens (decided by the server, see cfg.plan) ──
  RZ.bonusDue = function () {
    for (var i = 0; i < plan.length; i++) if (!plan[i].s && RZ.t >= plan[i].at) { plan[i].s = 1; return plan[i]; }
    return null;
  };
  RZ.bonusMissed = function (t) { t.s = 0; t.at = RZ.t + 12; };
  RZ.bonusGot = function (t, x, y) {
    collected.push(t.id); coinsRun += t.value; $('cn').textContent = coinsRun;
    RZ.popup('+' + t.value + ' COINS', x, y - 20, '#ffd54a', 30);
    RZ.burst(x, y, ['#ffd54a', '#fff3b0', '#ffb300'], 26, 240, 5);
    RZ.sfx('coin'); RZ.haptic('success');
  };

  // ── score / hud ──
  RZ.add = function (n) { RZ.score += n; };
  RZ.info = function (s) { if ($('info').textContent !== s) $('info').textContent = s; };

  // ── menus ──
  function show(tag, title, big, body, buttons) {
    $('ovTag').textContent = tag || ''; $('ovTitle').textContent = title || '';
    $('ovBig').style.display = big === null ? 'none' : 'block'; $('ovBig').textContent = big === null ? '' : big;
    $('ovBody').textContent = body || ''; $('rw').style.display = 'none';
    var box = $('btns'); box.innerHTML = '';
    buttons.forEach(function (b, i) {
      var el = document.createElement('button');
      el.className = 'btn' + (i ? ' alt' : ''); el.textContent = b[0];
      el.onclick = function (e) { e.stopPropagation(); unlockAudio(); b[1](); };
      box.appendChild(el);
    });
    $('ov').style.display = 'flex';
  }
  function hide() { $('ov').style.display = 'none'; }
  function intro() {
    state = 'intro';
    show('Stage ' + RZ.stage, cfg.name || 'Game', null,
      (cfg.goal ? 'Goal: ' + cfg.goal + '\n' : '') + (game.help || ''),
      [['Start', function () { hide(); state = 'play'; last = 0; }], ['Exit', function () { post('exit'); }]]);
  }
  RZ.pause = function () {
    if (state !== 'play') return;
    state = 'pause';
    show('Paused', cfg.name || 'Game', null, 'Score ' + Math.round(RZ.score),
      [['Resume', function () { hide(); state = 'play'; last = 0; }],
        ['Restart', function () { post('replay', { abandon: true }); if (!window.ReactNativeWebView) RZ.restart(cfg); }],
        ['Quit game', function () { post('exit'); }]]);
  };
  RZ.end = function (o) {
    if (ended) return;
    ended = true; state = 'over'; o = o || {};
    var sc = Math.max(0, Math.round(RZ.score));
    RZ.sfx(o.win ? 'win' : 'lose'); RZ.haptic(o.win ? 'success' : 'error');
    setTimeout(function () {
      show(o.win ? 'Goal complete' : 'Run over', o.title || (o.win ? 'You did it!' : 'Game over'), sc, o.text || '',
        [['Play again', function () { post('replay'); if (!window.ReactNativeWebView) RZ.restart(cfg); }], ['Exit', function () { post('exit'); }]]);
      $('rw').style.display = 'block'; $('rw').textContent = 'Checking your rewards…';
      post('finish', { score: sc, duration: Math.round(RZ.t), goal_met: !!o.win, collected: collected });
      if (!window.ReactNativeWebView) setTimeout(function () { RZ.onResult({ coins: { total: coinsRun }, best_score: sc }); }, 300);
    }, o.delay === undefined ? 700 : o.delay);
  };
  // the app calls this with the server's answer
  RZ.onResult = function (r) {
    var el = $('rw'); el.style.display = 'block';
    if (!r || r.error) { el.textContent = (r && r.error) || 'Could not save this play. Check your connection.'; return; }
    var c = r.coins || {}, parts = [];
    if (c.total > 0) {
      if (c.pickup) parts.push(c.pickup + ' bonus');
      if (c.goal) parts.push(c.goal + ' goal');
      if (c.bonus) parts.push(c.bonus + ' play time');
      el.textContent = '+' + c.total + ' coins' + (parts.length > 1 ? '  (' + parts.join(' + ') + ')' : '');
    } else el.textContent = r.daily_cap_reached ? 'Daily coin limit reached. Come back tomorrow!' : 'No coins this time. Keep playing!';
    if (r.new_best) $('ovTag').textContent = 'New best score!';
    if (r.stage && r.stage > RZ.stage) el.textContent += '\nStage ' + r.stage + ' unlocked';
  };
  RZ.restart = function (c) {
    if (c) for (var k in c) cfg[k] = c[k];
    reset(); game.init(); intro();
  };
  RZ.setSound = function (on) { cfg.sound = !!on; };
  function reset() {
    plan = (cfg.plan || []).map(function (t) { return { id: t.id, at: t.at, value: t.value, s: 0 }; });
    collected = []; coinsRun = 0; ended = false; fx = []; pops = []; shakeT = 0; flashA = 0;
    RZ.t = 0; RZ.score = 0; RZ.stage = cfg.stage || 1; shownScore = -1;
    $('cn').textContent = '0'; RZ.info('');
  }

  // ── input ──
  function unlockAudio() {
    if (ac || !cfg.sound) return;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
  }
  function pt(e) { var t = e.touches ? (e.touches[0] || e.changedTouches[0]) : e; return { x: t.clientX, y: t.clientY }; }
  function onDown(e) {
    e.preventDefault(); unlockAudio(); if (ac && ac.state === 'suspended') ac.resume();
    var p = pt(e); RZ.ptr.down = true; RZ.ptr.x = p.x; RZ.ptr.y = p.y;
    if (state === 'play' && game.down) game.down(p.x, p.y);
  }
  function onMove(e) {
    e.preventDefault(); var p = pt(e); RZ.ptr.x = p.x; RZ.ptr.y = p.y;
    if (state === 'play' && game.move && RZ.ptr.down) game.move(p.x, p.y);
  }
  function onUp(e) {
    e.preventDefault(); var p = pt(e); RZ.ptr.down = false;
    if (state === 'play' && game.up) game.up(p.x, p.y);
  }
  cv.addEventListener('touchstart', onDown, { passive: false });
  cv.addEventListener('touchmove', onMove, { passive: false });
  cv.addEventListener('touchend', onUp, { passive: false });
  cv.addEventListener('touchcancel', onUp, { passive: false });
  cv.addEventListener('mousedown', onDown); cv.addEventListener('mousemove', onMove); cv.addEventListener('mouseup', onUp);
  $('pz').onclick = function () { RZ.pause(); };
  document.addEventListener('visibilitychange', function () { if (document.hidden) RZ.pause(); });

  function resize() {
    var d = Math.min(window.devicePixelRatio || 1, 2);
    RZ.W = window.innerWidth; RZ.H = window.innerHeight;
    cv.width = Math.round(RZ.W * d); cv.height = Math.round(RZ.H * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    if (game && game.resize) game.resize();
  }
  window.addEventListener('resize', resize);

  // ── loop ──
  function bot(dt) { // smoke-test player: random taps and drags (cfg.bot only)
    if (cfg.bot === 'auto' && game.auto) { var d = game.auto(); RZ.ptr.down = d !== 0; RZ.ptr.x = d < 0 ? 0 : RZ.W; return; } // balance testing
    botT -= dt; if (botT > 0) return; botT = 0.12 + Math.random() * 0.3;
    var x = Math.random() * RZ.W, y = RZ.H * (0.3 + Math.random() * 0.65);
    RZ.ptr.down = true; RZ.ptr.x = x; RZ.ptr.y = y;
    if (game.down) game.down(x, y);
    if (game.move) game.move(x + RZ.rnd(-60, 60), y - RZ.rnd(0, 160));
    if (Math.random() < 0.6) { RZ.ptr.down = false; if (game.up) game.up(x + RZ.rnd(-40, 40), y - RZ.rnd(40, 260)); }
  }
  function tick(dt, render) {
    if (state === 'play') { RZ.t += dt; if (cfg.bot) bot(dt); game.update(dt); }
    if (state !== 'pause') stepFx(dt);
    if (!render) return;
    var sx = shakeT > 0 ? RZ.rnd(-shakeM, shakeM) : 0, sy = shakeT > 0 ? RZ.rnd(-shakeM, shakeM) : 0;
    if (game.gl) ctx.clearRect(0, 0, RZ.W, RZ.H); // 3D games: this canvas is only the overlay
    ctx.save();
    if (sx || sy) ctx.translate(sx, sy);
    game.draw(ctx, dt); drawFx();
    ctx.restore();
    if (game.gl) window.RZ3.render(sx, sy);
    if (flashA > 0) { ctx.globalAlpha = flashA; ctx.fillStyle = flashC; ctx.fillRect(0, 0, RZ.W, RZ.H); ctx.globalAlpha = 1; }
    var sc = Math.round(RZ.score);
    if (sc !== shownScore) { shownScore = sc; $('sc').textContent = sc; }
  }
  function frame(ts) {
    tick(last ? Math.min(0.05, (ts - last) / 1000) : 0.016, true); last = ts;
    requestAnimationFrame(frame);
  }

  RZ.start = function (def) {
    if (game) return; // the 3D version registered first; the 2D file is only a fallback
    game = def;
    if (cfg.topInset) $('hud').style.paddingTop = (10 + cfg.topInset) + 'px';
    resize(); reset(); game.init();
    if (cfg.bot) { state = 'play'; } else intro();
    if (cfg.sim) { // test mode: fast-forward cfg.sim seconds of bot play, drawing every 6th frame
      for (var i = 0; i < cfg.sim * 60 && state === 'play'; i++) tick(1 / 60, i % 6 === 0);
      document.title = 'SIM ok t=' + RZ.t.toFixed(1) + ' score=' + Math.round(RZ.score) + ' state=' + state + ' coins=' + coinsRun + (RZ.dbg ? ' ' + RZ.dbg : '');
    }
    post('ready');
    requestAnimationFrame(frame);
  };
})();

// Roz Pick mini-game engine. Shared by all 7 games: canvas + loop, touch input, HUD,
// start / pause / result menus, sound, particles, bonus-coin tokens and the bridge to the app.
// A game calls RZ.start({ help, init, update(dt), draw(ctx), down/move/up(x,y) }).
// 3D games (games/src/3d) set gl: true and draw with RZ3 (kit3d.js); this canvas is then a transparent overlay.
// Optional game field: music: 'drive' (background loop while playing).
// Feel helpers: RZ.motor(k, boost) engine sound, RZ.slowmo(scale, seconds) visual slow motion,
// RZ.end({ stars: 0..3 }) for the result screen, RZ.confetti(n), RZ.bump(id).
(function () {
  'use strict';
  var RZ = (window.RZ = {});
  var cfg = (RZ.cfg = window.RZ_CONFIG || {});
  if (cfg.sound === undefined) cfg.sound = true;
  var cv = document.getElementById('c'), ctx = cv.getContext('2d');
  var $ = function (id) { return document.getElementById(id); };
  var game = null, state = 'intro', last = 0, ended = false, coinsRun = 0, shownScore = -1;
  var fx = [], pops = [], shakeT = 0, shakeM = 0, flashA = 0, flashC = '#fff';
  var plan = [], collected = [], ac = null, master = null, noiseBuf = null, botT = 0, ts = 1, tsT = 0, resultT = [];
  RZ.W = 0; RZ.H = 0; RZ.t = 0; RZ.score = 0; RZ.stage = cfg.stage || 1;
  // Difficulty level used by every game's formulas. Stage 1 plays like the old stage 9 and each
  // stage adds 2 levels, so every game is hard to win from the first stage and ramps up fast. RZ.stage stays the number shown to the player.
  RZ.lvl = 7 + RZ.stage * 2; RZ.ptr = { down: false, x: 0, y: 0 };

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
  RZ.post = post;
  RZ.haptic = function (style) { post('haptic', { style: style || 'light' }); };
  RZ.playing = function () { return state === 'play'; };
  window.onerror = function (msg, src, line) {
    document.title = 'ERR ' + msg + ' @' + line;
    post('error', { message: String(msg), line: line });
  };

  // ── sound (tiny synth + filtered noise, no audio files) ──
  function out() { return master || ac.destination; }
  function tone(f, d, type, vol, to, delay) {
    if (!cfg.sound || !ac) return;
    try {
      var t0 = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + d);
      g.gain.setValueAtTime(vol || 0.1, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + d);
      o.connect(g); g.connect(out()); o.start(t0); o.stop(t0 + d + 0.03);
    } catch (e) {}
  }
  /** Filtered white noise for whooshes, crashes and crowd. attack = seconds to reach full volume. */
  function noise(d, vol, f0, f1, ftype, delay, attack, q) {
    if (!cfg.sound || !ac) return;
    try {
      if (!noiseBuf) {
        noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        var ch = noiseBuf.getChannelData(0); for (var i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      }
      var t0 = ac.currentTime + (delay || 0), src = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = noiseBuf; src.loop = true; fl.type = ftype || 'bandpass'; fl.Q.value = q || 1;
      fl.frequency.setValueAtTime(f0, t0); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t0 + d);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + (attack || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      src.connect(fl); fl.connect(g); g.connect(out()); src.start(t0, Math.random() * 0.5); src.stop(t0 + d + 0.05);
    } catch (e) {}
  }
  RZ.sfx = function (n) {
    if (n === 'coin') { tone(988, 0.09, 'square', 0.07); tone(1319, 0.22, 'square', 0.07, null, 0.08); tone(1976, 0.18, 'sine', 0.05, null, 0.16); }
    else if (n === 'hit') { tone(220, 0.12, 'square', 0.1, 110); noise(0.12, 0.12, 900, 300, 'lowpass'); }
    else if (n === 'crash') { noise(0.35, 0.22, 2200, 180, 'lowpass'); tone(95, 0.25, 'square', 0.1, 40); }
    else if (n === 'bat') { tone(520, 0.08, 'triangle', 0.16, 180); noise(0.06, 0.15, 3000, 1200, 'bandpass'); }
    else if (n === 'boom') { tone(140, 0.4, 'sawtooth', 0.14, 35); noise(0.5, 0.2, 1400, 120, 'lowpass'); }
    else if (n === 'jump') tone(420, 0.12, 'sine', 0.09, 720);
    else if (n === 'tick') tone(880, 0.04, 'square', 0.04);
    else if (n === 'count') tone(660, 0.12, 'square', 0.06);
    else if (n === 'go') { tone(1047, 0.32, 'square', 0.07); tone(1568, 0.32, 'triangle', 0.05); }
    else if (n === 'pop') tone(520, 0.09, 'sine', 0.12, 1100);
    else if (n === 'star') { tone(1175, 0.12, 'triangle', 0.09); tone(1760, 0.2, 'sine', 0.06, null, 0.06); }
    else if (n === 'whoosh') noise(0.4, 0.13, 500, 2600, 'bandpass', 0, 0.12, 0.8);
    else if (n === 'cheer') { noise(1.8, 0.09, 1100, 900, 'bandpass', 0, 0.25, 0.6); noise(1.4, 0.05, 2400, 1800, 'bandpass', 0.15, 0.2, 1.5); }
    else if (n === 'good') { tone(660, 0.08, 'triangle', 0.1); tone(880, 0.14, 'triangle', 0.1, null, 0.07); }
    else if (n === 'boost') { tone(200, 0.5, 'sawtooth', 0.07, 900); noise(0.5, 0.12, 400, 3000, 'bandpass', 0, 0.05); }
    else if (n === 'shoot') tone(900, 0.07, 'square', 0.03, 400);
    else if (n === 'win') { tone(523, 0.14, 'triangle', 0.12); tone(659, 0.14, 'triangle', 0.12, null, 0.13); tone(784, 0.14, 'triangle', 0.12, null, 0.26); tone(1047, 0.4, 'triangle', 0.12, null, 0.39); }
    else if (n === 'lose') { tone(392, 0.2, 'sawtooth', 0.08, 300); tone(262, 0.45, 'sawtooth', 0.08, 150, 0.2); }
  };
  // engine loop: two oscillators through a low-pass filter; pitch and brightness follow speed (k = 0..1)
  var mot = null;
  RZ.motor = function (k, boost) {
    if (!ac || !cfg.sound || state !== 'play') return;
    try {
      if (!mot) {
        mot = { a: ac.createOscillator(), b: ac.createOscillator(), f: ac.createBiquadFilter(), g: ac.createGain(), on: false };
        mot.a.type = 'sawtooth'; mot.b.type = 'square'; mot.f.type = 'lowpass'; mot.f.Q.value = 3; mot.g.gain.value = 0;
        mot.a.connect(mot.f); mot.b.connect(mot.f); mot.f.connect(mot.g); mot.g.connect(out()); mot.a.start(); mot.b.start();
      }
      var t = ac.currentTime, f = 46 + k * 118 + (boost ? 22 : 0);
      mot.a.frequency.setTargetAtTime(f, t, 0.08); mot.b.frequency.setTargetAtTime(f * 0.502, t, 0.08);
      mot.f.frequency.setTargetAtTime(260 + k * 1500 + (boost ? 600 : 0), t, 0.1);
      mot.g.gain.setTargetAtTime(0.022 + k * 0.03, t, 0.1); mot.on = true;
    } catch (e) {}
  };
  function motorOff() { if (mot && mot.on) { mot.on = false; try { mot.g.gain.setTargetAtTime(0, ac.currentTime, 0.12); } catch (e) {} } }
  // background music: a small step sequencer (bass, arpeggio, kick, hat) scheduled slightly ahead; plays only during a run
  var MUSIC = {
    drive: { bpm: 128, chords: [[0, 0], [-4, 1], [3, 1], [-2, 1]], bass: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1], arp: [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 3, 2, 1, 2] }
  };
  var mus = { next: 0, step: 0 };
  function music() {
    var m = game && MUSIC[game.music];
    if (!m || !ac || !cfg.sound || state !== 'play' || document.hidden) { mus.next = 0; return; }
    var st = 60 / m.bpm / 4, now = ac.currentTime;
    if (mus.next < now) mus.next = now + 0.05;
    while (mus.next < now + 0.3) {
      var i = mus.step % 16, ch = m.chords[Math.floor(mus.step / 16) % m.chords.length], root = 110 * Math.pow(2, ch[0] / 12), d = mus.next - now;
      var tones = ch[1] ? [0, 4, 7, 12] : [0, 3, 7, 12];
      if (m.bass[i]) tone(root * (i % 8 === 6 ? 2 : 1), st * 1.6, 'triangle', 0.075, null, d);
      tone(root * 4 * Math.pow(2, tones[m.arp[i]] / 12), st * 0.9, 'square', 0.018, null, d);
      if (i % 4 === 0) tone(130, 0.12, 'sine', 0.13, 42, d);
      if (i % 4 === 2) noise(0.04, 0.035, 8000, 0, 'highpass', d);
      mus.next += st; mus.step++;
    }
  }
  setInterval(music, 90);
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
      ctx.font = '900 ' + Math.round(p.size * (0.6 + 0.4 * k + 0.3 * Math.sin(Math.min(1, p.life / 0.3) * Math.PI))) + 'px sans-serif';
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
    collected.push(t.id); coinsRun += t.value; $('cn').textContent = coinsRun; bump('coinbox');
    RZ.popup('+' + t.value + ' COINS', x, y - 20, '#ffd54a', 30);
    RZ.burst(x, y, ['#ffd54a', '#fff3b0', '#ffb300'], 26, 240, 5);
    RZ.sfx('coin'); RZ.haptic('success');
  };

  // ── score / hud ──
  function bump(id) { var el = $(id); if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  RZ.bump = bump;
  RZ.add = function (n) { RZ.score += n; };
  RZ.info = function (s) { if ($('info').textContent !== s) $('info').textContent = s; };

  // ── menus ──
  function show(tag, title, big, body, buttons, isResult) {
    $('ovTag').textContent = tag || ''; $('ovTitle').textContent = title || '';
    $('ovBig').style.display = big === null ? 'none' : 'block'; $('ovBig').textContent = big === null ? '' : big; $('ovBig').className = '';
    $('ovBody').textContent = body || ''; $('rw').style.display = 'none';
    $('stars').style.display = $('stats').style.display = isResult ? '' : 'none';
    var box = $('btns'); box.innerHTML = '';
    buttons.forEach(function (b, i) {
      var el = document.createElement('button');
      el.className = 'btn' + (i ? ' alt' : ''); el.textContent = b[0];
      el.onclick = function (e) { e.stopPropagation(); unlockAudio(); RZ.sfx('pop'); b[1](); };
      box.appendChild(el);
    });
    $('ov').style.display = 'flex';
  }
  function hide() {
    $('ov').style.display = 'none'; $('tap').style.display = 'none';
    resultT.forEach(clearTimeout); resultT = [];
    $('confetti').innerHTML = '';
  }
  // instant start: no menu card, one tap anywhere starts the run
  function intro() {
    state = 'intro'; hide();
    $('tapName').textContent = cfg.name || 'Game';
    $('tapStage').textContent = 'Stage ' + RZ.stage + (cfg.goal ? '  ·  Goal: ' + cfg.goal : '');
    $('tapHelp').textContent = game.help || '';
    $('tap').style.display = 'flex'; $('hud').style.visibility = 'hidden';
  }
  function startPlay() { if (state !== 'intro') return; unlockAudio(); if (ac && ac.state === 'suspended') ac.resume(); hide(); $('hud').style.visibility = ''; state = 'play'; last = 0; RZ.haptic('light'); }
  // Any touch starts the run, and the same finger keeps controlling the game: a player who starts by
  // dragging (Star Sweep) must not have that first drag swallowed by the start layer.
  (function () {
    var tp = $('tap'), notX = function (fn) { return function (e) { if (e.target !== $('tapX')) fn(e); }; };
    tp.addEventListener('touchstart', notX(function (e) { startPlay(); onDown(e); }), { passive: false });
    tp.addEventListener('touchmove', notX(onMove), { passive: false });
    tp.addEventListener('touchend', notX(onUp), { passive: false });
    tp.addEventListener('touchcancel', notX(onUp), { passive: false });
    tp.addEventListener('mousedown', notX(function () { startPlay(); }));
  })();
  $('tapX').addEventListener('click', function (e) { e.stopPropagation(); post('exit'); });
  RZ.pause = function () {
    if (state !== 'play') return;
    state = 'pause'; motorOff();
    show('Paused', cfg.name || 'Game', null, 'Score ' + Math.round(RZ.score),
      [['Resume', function () { hide(); state = 'play'; last = 0; }],
        ['Restart', function () { post('replay', { abandon: true }); if (!window.ReactNativeWebView) RZ.restart(cfg); }],
        ['Quit game', function () { post('exit'); }]]);
  };
  /** Count a number up inside an element (ease-out), with optional ticks. */
  function countUp(el, to, dur, sound) {
    var t0 = 0;
    function step(ts2) {
      if (!t0) t0 = ts2;
      var k = Math.min(1, (ts2 - t0) / (dur * 1000)), v = Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (el.textContent !== String(v)) { el.textContent = v; if (sound && k < 1 && Math.random() < 0.35) RZ.sfx('tick'); }
      if (k < 1 && $('ov').style.display !== 'none') requestAnimationFrame(step); else el.textContent = to;
    }
    requestAnimationFrame(step);
  }
  function confetti(n) {
    var box = $('confetti'), cols = ['#ff4d6d', '#ffd54a', '#35c2ff', '#7bd957', '#b388ff', '#ffffff'], i, el;
    for (i = 0; i < n; i++) {
      el = document.createElement('i');
      el.style.left = (Math.random() * 100).toFixed(1) + '%'; el.style.background = cols[i % cols.length];
      el.style.animationDelay = (Math.random() * 0.6).toFixed(2) + 's'; el.style.animationDuration = (1.8 + Math.random() * 1.6).toFixed(2) + 's';
      el.style.setProperty('--dx', Math.round(RZ.rnd(-80, 80)) + 'px'); el.style.setProperty('--rot', Math.round(RZ.rnd(360, 1080)) + 'deg');
      box.appendChild(el);
    }
  }
  RZ.confetti = confetti;
  RZ.end = function (o) {
    if (ended) return;
    ended = true; state = 'over'; o = o || {}; motorOff();
    var sc = Math.max(0, Math.round(RZ.score));
    var stars = o.stars !== undefined ? RZ.clamp(o.stars, 0, 3) : o.win ? 3 : sc > 0 ? 1 : 0;
    RZ.sfx(o.win ? 'win' : 'lose'); RZ.haptic(o.win ? 'success' : 'error');
    setTimeout(function () {
      show(o.win ? 'Goal complete' : 'Run over', o.title || (o.win ? 'You did it!' : 'Game over'), 0, o.text || '',
        [['↻  Play again', function () { post('replay'); if (!window.ReactNativeWebView) RZ.restart(cfg); }], ['Exit', function () { post('exit'); }]], true);
      countUp($('ovBig'), sc, 0.9, true);
      var st = $('stars'); st.innerHTML = '';
      for (var i = 0; i < 3; i++) {
        var el = document.createElement('span'); el.textContent = '★'; st.appendChild(el);
        if (i < stars) resultT.push(setTimeout((function (e) { return function () { e.className = 'on'; RZ.sfx('star'); RZ.haptic('light'); }; })(el), 450 + i * 280));
      }
      $('bestVal').textContent = '…'; $('coinVal').textContent = '…';
      if (o.win) confetti(70);
      $('rw').style.display = 'block'; $('rw').textContent = 'Checking your rewards…';
      post('finish', { score: sc, duration: Math.round(RZ.t), goal_met: !!o.win, collected: collected });
      if (!window.ReactNativeWebView) setTimeout(function () { RZ.onResult({ coins: { total: coinsRun }, best_score: sc }); }, 300);
    }, o.delay === undefined ? 700 : o.delay);
  };
  // the app calls this with the server's answer
  RZ.onResult = function (r) {
    var el = $('rw'); el.style.display = 'block';
    if (!r || r.error) { el.textContent = (r && r.error) || 'Could not save this play. Check your connection.'; $('coinVal').textContent = '0'; $('bestVal').textContent = '–'; return; }
    var c = r.coins || {}, parts = [];
    if (r.best_score !== undefined) $('bestVal').textContent = r.best_score;
    countUp($('coinVal'), c.total || 0, 0.8, false);
    if (c.total > 0) {
      bump('coinStat'); RZ.sfx('coin');
      if (c.pickup) parts.push(c.pickup + ' bonus');
      if (c.goal) parts.push(c.goal + ' win');
      if (c.bonus) parts.push(c.bonus + ' play time');
      el.textContent = (r.first_win ? 'First win of the day!  ' : '') + '+' + c.total + ' coins' + (parts.length > 1 ? '  (' + parts.join(' + ') + ')' : '');
      if (r.first_win) { confetti(50); RZ.sfx('good'); }
    } else el.textContent = r.daily_cap_reached ? 'Today’s coins are collected. More tomorrow!' : 'No coins this time. Win to earn coins!';
    if (r.new_best) { $('ovTag').textContent = 'New best score!'; $('ovBig').className = 'best'; bump('bestStat'); confetti(30); RZ.sfx('good'); }
    if (r.stage && r.stage > RZ.stage) el.textContent += '\nStage ' + r.stage + ' unlocked';
  };
  /** Visual slow motion (particles, camera, game draw) for `dur` real seconds. Game rules always run at real speed. */
  RZ.slowmo = function (scale, dur) { ts = scale; tsT = dur; };

  RZ.restart = function (c) {
    if (c) for (var k in c) cfg[k] = c[k];
    reset(); game.init(); intro();
  };
  RZ.setSound = function (on) { cfg.sound = !!on; $('snd').className = cfg.sound ? '' : 'off'; if (!cfg.sound) motorOff(); };
  $('snd').onclick = function (e) { e.stopPropagation(); RZ.setSound(!cfg.sound); unlockAudio(); post('sound', { on: cfg.sound }); };
  function reset() {
    plan = (cfg.plan || []).map(function (t) { return { id: t.id, at: t.at, value: t.value, s: 0 }; });
    collected = []; coinsRun = 0; ended = false; fx = []; pops = []; shakeT = 0; flashA = 0; ts = 1; tsT = 0;
    RZ.t = 0; RZ.score = 0; RZ.stage = cfg.stage || 1; RZ.lvl = 7 + RZ.stage * 2; shownScore = -1;
    $('cn').textContent = '0'; RZ.info('');
  }

  // ── input ──
  function unlockAudio() {
    if (ac || !cfg.sound) return;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.connect(ac.destination); } catch (e) {}
  }
  // One finger controls the game at a time: the newest touch takes over, and its moves are followed by
  // identifier. (Reading "the first touch on screen" made the position jump whenever a second thumb
  // touched or the thumbs swapped.)
  var tid = null;
  function byId(list) { if (list) for (var i = 0; i < list.length; i++) if (list[i].identifier === tid) return list[i]; return null; }
  function onDown(e) {
    e.preventDefault(); unlockAudio(); if (ac && ac.state === 'suspended') ac.resume();
    var t = e.changedTouches ? e.changedTouches[0] : e;
    tid = e.changedTouches ? t.identifier : null;
    RZ.ptr.down = true; RZ.ptr.x = t.clientX; RZ.ptr.y = t.clientY;
    if (state === 'play' && game.down) game.down(t.clientX, t.clientY);
  }
  function onMove(e) {
    e.preventDefault();
    var t = e.touches ? byId(e.touches) : e;
    if (!t) return;
    RZ.ptr.x = t.clientX; RZ.ptr.y = t.clientY;
    if (state === 'play' && game.move && RZ.ptr.down) game.move(t.clientX, t.clientY);
  }
  function onUp(e) {
    e.preventDefault();
    var t = e.changedTouches ? byId(e.changedTouches) : e;
    if (!t) return; // a finger that was not in control lifted
    var rest = e.touches && e.touches.length ? e.touches[e.touches.length - 1] : null;
    if (rest && e.type !== 'touchcancel') { // another finger is still down: it takes over (e.g. steering with two thumbs)
      tid = rest.identifier; RZ.ptr.x = rest.clientX; RZ.ptr.y = rest.clientY;
      if (state === 'play' && game.grab) game.grab(rest.clientX, rest.clientY);
      return;
    }
    RZ.ptr.down = false; tid = null;
    if (state === 'play' && game.up) game.up(t.clientX, t.clientY);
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
    if (state === 'play') { RZ.t += dt; if (cfg.bot) bot(dt); game.update(dt); } else motorOff();
    if (tsT > 0) { tsT -= dt; if (tsT <= 0) ts = 1; }
    var vdt = dt * ts; // visual time (slow motion); the rules above always use real dt
    if (state !== 'pause') stepFx(vdt);
    if (!render) return;
    var sx = shakeT > 0 ? RZ.rnd(-shakeM, shakeM) : 0, sy = shakeT > 0 ? RZ.rnd(-shakeM, shakeM) : 0;
    if (game.gl) ctx.clearRect(0, 0, RZ.W, RZ.H); // 3D games: this canvas is only the overlay
    ctx.save();
    if (sx || sy) ctx.translate(sx, sy);
    game.draw(ctx, state === 'pause' ? 0 : vdt); drawFx();
    ctx.restore();
    if (game.gl) window.RZ3.render(sx, sy, state === 'pause' ? 0 : vdt);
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
    RZ.setSound(cfg.sound);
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

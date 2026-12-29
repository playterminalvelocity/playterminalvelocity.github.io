// The soundtrack. Fights play the songs listed in config.js. The menu plays a dark loop in D minor
// that the browser generates live. If no song can be played, fights use that loop too, and its
// layers come in with your style rank:
//   0 drone   1 kick and sub   2 hats and bass   3 snare and arpeggio   4 lead and double-time hats
(() => {
  const BPM = 150, STEP = 60 / BPM / 4, AHEAD = 0.14;
  let ctx, bus, tone, noise, drive, echo, timer = null, step = 0, at = 0, level = 0, want = 0, muffled = false, loop = false;

  // ---------- Songs ----------
  const FADE = 3; // seconds, at the end of a song
  const bad = new Set(); // songs that would not load
  let el = null, song = null, vol = 0, seen = 0, retryAt = 0;

  // The next song after the current one, skipping any that failed
  function pick() {
    const all = TV.C.songs, from = song ? all.indexOf(song) : Math.floor(Math.random() * all.length); // start anywhere, so each visit differs
    for (let i = 1; i <= all.length; i++) {
      const s = all[(from + i + all.length) % all.length];
      if (!bad.has(s)) return s;
    }
    return null;
  }

  function load(s) {
    if (el) { el.pause(); el.removeAttribute('src'); }
    song = s;
    if (!s) { el = null; return; }
    const a = el = new Audio();
    a.preload = 'auto'; a.volume = 0;
    a.addEventListener('loadedmetadata', () => { a.currentTime = s.from || 0; });
    a.addEventListener('error', () => { if (a === el) { bad.add(s); load(pick()); } });
    a.src = encodeURI(s.file);
  }

  // A plain audio element rather than the Web Audio graph, which is silent for files opened from disk.
  function playSong(on, target) {
    const now = performance.now(), dt = Math.min(0.1, (now - seen) / 1000);
    seen = now;
    if (!el) return;
    if (!on) target = 0;
    const end = song.to || el.duration || Infinity, left = end - el.currentTime;
    if (on && (el.ended || left <= 0)) { load(pick()); return; }
    vol += (target - vol) * Math.min(1, dt * 7);
    el.volume = TV.clamp(vol * Math.min(1, left / FADE), 0, 1);
    if (!on) {
      if (vol < 0.01 && !el.paused) { el.pause(); load(pick()); } // back in the menu: the next fight gets the next song
    } else if (el.paused && now > retryAt) {
      const a = el, s = song;
      retryAt = now + 1000;
      a.play().then(() => { if (a === el) TV.emit('song', { title: s.title, by: s.by }); }, () => { /* not allowed yet, or it failed to load */ });
    }
  }

  // Go quiet while the tab is hidden. The next drawn frame starts it again.
  document.addEventListener('visibilitychange', () => { if (document.hidden && el) el.pause(); });

  // ---------- The generated loop ----------


  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const ROOTS = [38, 38, 34, 36, 38, 41, 34, 33]; // one per bar
  const MINOR = [0, 3, 7, 12, 7, 3, 10, 7], MAJOR = [0, 4, 7, 12, 7, 4, 11, 7];
  const isMajor = (r) => r === 34 || r === 36 || r === 41;
  const KICK = [1, 0, 0, 0, 0, 0, 0.6, 0, 0, 0, 1, 0, 0, 0, 0, 0.35];
  const BASS = [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0];
  const LEAD = [[0, 24], [6, 27], [12, 26], [16, 24], [22, 19], [32, 24], [38, 31], [44, 29], [48, 27], [56, 26]]; // step within four bars, note above D

  function init() {
    const g = TV.Audio.graph();
    if (!g || ctx) return;
    ctx = g.ctx; noise = g.noise;
    bus = ctx.createGain(); bus.gain.value = 0;
    tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 18000;
    bus.connect(tone).connect(g.out);
    drive = ctx.createWaveShaper();
    const curve = new Float32Array(512);
    for (let i = 0; i < 512; i++) curve[i] = Math.tanh((i / 256 - 1) * 3.2);
    drive.curve = curve;
    drive.connect(bus);
    echo = ctx.createDelay(1); echo.delayTime.value = STEP * 3;
    const back = ctx.createGain(), wet = ctx.createGain();
    back.gain.value = 0.42; wet.gain.value = 0.35;
    echo.connect(back).connect(echo);
    echo.connect(wet).connect(bus);
  }

  function voice(type, freq, t, dur, gain, cutoff, into, sweep = 0.35, detune = 0) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq; o.detune.value = detune;
    f.type = 'lowpass'; f.Q.value = 5;
    f.frequency.setValueAtTime(cutoff, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(60, cutoff * sweep), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(into);
    o.start(t); o.stop(t + dur + 0.02);
    return g;
  }
  function hiss(t, dur, gain, type, freq) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(bus);
    s.start(t, Math.random() * 1.5); s.stop(t + dur);
  }
  function kick(t, v) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(165, t);
    o.frequency.exponentialRampToValueAtTime(43, t + 0.09);
    g.gain.setValueAtTime(0.85 * v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    o.connect(g).connect(bus);
    o.start(t); o.stop(t + 0.28);
    hiss(t, 0.012, 0.25 * v, 'highpass', 3000);
  }
  function drone(t, root) {
    const dur = STEP * 16 * 1.08;
    for (const [n, d] of [[12, -9], [12, 8], [19, 4], [24, -5]]) {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = hz(root + n); o.detune.value = d;
      f.type = 'lowpass'; f.frequency.setValueAtTime(240, t);
      f.frequency.linearRampToValueAtTime(460 + level * 130, t + dur * 0.5);
      f.frequency.linearRampToValueAtTime(240, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.055, t + dur * 0.25);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(f).connect(g).connect(bus);
      o.start(t); o.stop(t + dur);
    }
  }

  function play(n, t) {
    const s = n % 16, bar = Math.floor(n / 16) % 8, root = ROOTS[bar], phrase = n % 64;
    if (s === 0) { level = want; drone(t, root); } // layers change on the bar line
    if (level >= 1) {
      if (KICK[s]) kick(t, KICK[s]);
      if (s === 0) voice('sine', hz(root), t, STEP * 14, 0.34, 400, bus, 0.8);
      if (bar % 4 === 3 && s === 14) kick(t, 0.8);
    }
    if (level >= 2) {
      if (s % 2 === 0) hiss(t, s % 4 === 2 ? 0.09 : 0.03, s % 4 === 2 ? 0.15 : 0.08, 'highpass', 8200);
      if (BASS[s]) {
        const note = root + (s === 14 ? 10 : s === 9 ? 12 : 0);
        voice('sawtooth', hz(note), t, STEP * 1.7, 0.16 + level * 0.03, 800 + level * 380, drive, 0.2);
        voice('sawtooth', hz(note), t, STEP * 1.7, 0.1 + level * 0.03, 700 + level * 300, drive, 0.2, 12);
      }
    }
    if (level >= 3) {
      if (s === 4 || s === 12) { hiss(t, 0.2, 0.85, 'bandpass', 1900); voice('triangle', 210, t, 0.12, 0.5, 2000, bus); }
      if (bar % 2 === 1 && s === 15) hiss(t, 0.07, 0.2, 'bandpass', 2200);
      const scale = isMajor(root) ? MAJOR : MINOR;
      const a = voice('square', hz(root + 24 + scale[s % 8]), t, STEP * 1.3, 0.08, 1700 + 900 * Math.sin(n / 24), bus);
      a.connect(echo);
    }
    if (level >= 4) {
      if (s % 2 === 1) hiss(t, 0.03, 0.13, 'highpass', 9500);
      const hit = LEAD.find((q) => q[0] === phrase);
      if (hit) for (const d of [-11, 11]) voice('sawtooth', hz(38 + hit[1] + 12), t, STEP * 6, 0.15, 4200, bus, 0.3, d).connect(echo);
    }
  }

  function pump() {
    if (ctx.state !== 'running' || !loop || document.hidden) return;
    if (at < ctx.currentTime) at = ctx.currentTime + 0.03; // fell behind (hidden tab): skip ahead
    while (at < ctx.currentTime + AHEAD) { play(step++, at); at += STEP; }
  }

  function start() {
    init();
    if (!ctx || timer) return;
    load(pick());
    step = 0; at = ctx.currentTime + 0.05;
    timer = setInterval(pump, 30);
  }

  // Called every frame. next: how heavy it should be, 0 to 4. behind: a match is paused or over.
  // menu: no match at all.
  function set(next, behind, menu) {
    if (!ctx) return;
    const music = TV.settings.music * TV.Beat.calm; // steps back while someone dances, and is silent while you do, see beat.js
    playSong(!menu, music * 1.1 * (behind ? 0.3 : 0.84 + TV.clamp(next, 0, 4) * 0.04));
    if (menu) { behind = false; next = 1; }
    loop = menu || !song;
    want = TV.clamp(Math.round(next), 0, 4);
    const t = ctx.currentTime;
    bus.gain.setTargetAtTime(loop ? music * 0.75 : 0, t, 0.15);
    if (behind !== muffled) {
      muffled = behind;
      tone.frequency.cancelScheduledValues(t);
      tone.frequency.setTargetAtTime(behind ? 380 : 18000, t, 0.12);
    }
  }

  TV.Music = { start, set, get level() { return level; }, get song() { return song && { title: song.title, at: el.currentTime, volume: el.volume, paused: el.paused }; } };
})();

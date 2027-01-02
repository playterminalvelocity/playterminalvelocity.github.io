// All sound is synthesised, so there are no audio files to load.
(() => {
  let ctx, out, master, noiseBuf, windGain, windFilter, wetGain, wetFilter, dripT = 0, railGain, railFilter, joint = -1, veil; // veil: dulls everything while you are destabilized

  const CLEAR = 20000, DULL = 620, RAIN = 0.045, RAIL = 0.16; // RAIN and RAIL: how loud the rain and a train are
  // Each sound goes through one of these, with a slider of its own in the settings. What is in neither list only follows the overall volume
  const IN = { rest: '' };
  for (const k of ['shot', 'slash', 'guard', 'switch', 'swap', 'reload', 'reloaded', 'telegraph', 'lunge', 'vigilAim', 'vigilShot']) IN[k] = 'arms';
  for (const k of ['hit', 'parry', 'block', 'hurt', 'died', 'finish', 'staggered', 'deflect', 'clash', 'wasted', 'fatigued', 'refused', 'rested', 'destabilized', 'parriedBack', 'broken', 'steadied', 'recovered', 'rivalGuard']) IN[k] = 'hits';
  for (const k of ['thunder', 'power', 'kraken']) IN[k] = 'world';
  const bus = {};
  let to = ''; // where what is being played now goes
  function into(name, f) { const was = to; to = name; try { f(); } finally { to = was; } }
  const on = (type, f) => TV.on(type, (e) => into(IN[type] || '', () => f(e)));
  const setTimeout = (f, ms) => { const name = to; return window.setTimeout(() => into(name, f), ms); }; // what follows later goes the same way

  function start() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    out = ctx.createGain();
    master = comp;
    veil = ctx.createBiquadFilter(); veil.type = 'lowpass'; veil.Q.value = 0.3; veil.frequency.value = CLEAR;
    out.connect(comp).connect(veil).connect(ctx.destination);
    for (const k of ['arms', 'hits', 'world']) { bus[k] = ctx.createGain(); bus[k].gain.value = TV.settings[k]; bus[k].connect(out); }
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    src.connect(windFilter).connect(windGain).connect(bus.world);
    src.start();
    // Rain: a soft hiss with a low murmur under it. Two copies at speeds that don't fit together, so that no loop can be heard in it
    wetGain = ctx.createGain(); wetGain.gain.value = 0; wetGain.connect(bus.world);
    wetFilter = ctx.createBiquadFilter(); wetFilter.type = 'lowpass'; wetFilter.Q.value = 0.2; wetFilter.frequency.value = 5200; wetFilter.connect(wetGain);
    for (const [speed, type, f, q, gain] of [[0.83, 'highpass', 900, 0.3, 0.3], [0.31, 'bandpass', 340, 0.4, 0.9]]) {
      const s = ctx.createBufferSource(), c = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = speed; c.type = type; c.frequency.value = f; c.Q.value = q; g.gain.value = gain;
      s.connect(c).connect(g).connect(wetFilter); s.start(0, speed);
    }
    // A train: only the low end, a rumble you feel more than hear
    railGain = ctx.createGain(); railGain.gain.value = 0; railGain.connect(bus.world);
    railFilter = ctx.createBiquadFilter(); railFilter.type = 'lowpass'; railFilter.Q.value = 0.5; railFilter.frequency.value = 120; railFilter.connect(railGain);
    for (const [speed, gain] of [[0.23, 1], [0.37, 0.7]]) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = speed; g.gain.value = gain; s.connect(g).connect(railFilter); s.start(0, speed); }
  }

  function env(gain, dur) {
    const g = ctx.createGain(), t = ctx.currentTime;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(bus[to] || out);
    return g;
  }
  function tone(type, from, to, dur, gain) {
    if (!ctx) return;
    const o = ctx.createOscillator(), t = ctx.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    o.connect(env(gain, dur));
    o.start(t); o.stop(t + dur);
  }
  function noise(type, from, to, dur, gain, q = 0.8) {
    if (!ctx) return;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = ctx.currentTime;
    s.buffer = noiseBuf;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    s.connect(f).connect(env(gain, dur));
    s.start(t, Math.random()); s.stop(t + dur);
  }

  // Struck metal: partials that are not in tune with each other. The higher they are, the sooner they die away
  function ring(base, gain, long, bend = 0.985) {
    for (const [k, loud, last] of [[1, 1, 1], [2.76, 0.7, 0.62], [5.4, 0.42, 0.36], [8.93, 0.24, 0.2]]) for (const off of [1, 1.007]) tone('sine', base * k * off, base * k * off * bend, long * last, gain * loud * 0.5);
  }

  function air(speed, dazed, cold, wet = 0, rail = null) { // cold: out in the open in winter, where there is always some wind. wet: how much rain there is to hear, see ground.js. rail: the train we are on, see rush.js
    if (!ctx) return;
    veil.frequency.setTargetAtTime(dazed ? DULL : Math.min(CLEAR, ctx.sampleRate * 0.45), ctx.currentTime, dazed ? 0.14 : 0.3); // not before the blow itself is heard
    out.gain.value = TV.settings.vol; for (const k in bus) bus[k].gain.value = TV.settings[k];
    const k = TV.clamp((speed - 8) / 28, 0, 1), t = ctx.currentTime;
    const gust = cold ? 0.5 + 0.5 * Math.sin(t * 0.37) * Math.sin(t * 0.13 + 1) : 0;
    windGain.gain.setTargetAtTime(Math.max(k * 0.35, cold ? 0.05 + gust * 0.06 : 0), t, 0.08);
    windFilter.frequency.setTargetAtTime(220 + k * 900 + gust * 260 * (1 - k), t, 0.08);
    wetGain.gain.setTargetAtTime(wet * RAIN, t, 0.25); wetFilter.frequency.setTargetAtTime(700 + wet * wet * 4600, t, 0.2); // duller from indoors
    into('world', () => {
    if (wet && t > dripT) { dripT = t + 0.12 + Math.random() * 0.5; const f = 900 + Math.random() * 1500; tone('sine', f, f * 1.35, 0.035, 0.012 + Math.random() * 0.012); } // drops close by
    railGain.gain.setTargetAtTime(rail ? RAIL * rail.loud * (1 + rail.echo * 0.7) : 0, t, 0.3); railFilter.frequency.setTargetAtTime(rail ? 110 + rail.echo * 190 : 110, t, 0.3);
    const at = rail ? Math.floor(rail.run / 27) : -1;
    if (at !== joint) { if (at >= 0 && joint >= 0) for (const wait of [0, 105]) setTimeout(() => tone('sine', 104, 52, 0.09, (wait ? 0.05 : 0.07) * (0.7 + rail.echo * 0.5)), wait); joint = at; } // over a joint in the rails: da-dum
    });
  }

  // What a slider in the settings sounds like now
  function sample(key) {
    if (!ctx) return;
    air(0, false, false);
    if (key === 'arms') into(key, () => { noise('lowpass', 5200, 500, 0.12, 0.45); tone('triangle', 260, 60, 0.1, 0.5); });
    else if (key === 'hits') into(key, () => { ring(650, 0.5, 0.9); noise('highpass', 2400, 9000, 0.07, 0.75); });
    else if (key === 'world') into(key, () => { noise('lowpass', 260, 40, 1.8, 0.55, 0.5); noise('lowpass', 900, 120, 0.5, 0.25); });
    else if (key === 'vol') tone('sine', 950, 800, 0.08, 0.3);
  }

  on('shot', (e) => {
    if (e.player) { noise('lowpass', 5200, 500, 0.12, 0.45); tone('triangle', 260, 60, 0.1, 0.5); }
    else if (e.sniper) { noise('lowpass', 6000, 200, 0.4, 0.55); tone('sawtooth', 180, 40, 0.3, 0.25); }
    else { noise('bandpass', 1800, 500, 0.1, 0.3); tone('square', 420, 120, 0.08, 0.08); }
  });
  on('slash', (e) => {
    if (e.blade === 'dagger') { noise('bandpass', e.step ? 1900 : 1500, e.step ? 6800 : 5600, 0.1, 0.34, 1.6); tone('sine', e.step ? 560 : 470, 280, 0.07, 0.08); return; } // short and thin
    noise('bandpass', e.step ? 900 : 650, e.step ? 4200 : 3400, 0.17, 0.42, 1.4);
    tone('sine', e.step ? 330 : 260, e.step ? 180 : 140, 0.12, 0.12);
  });
  on('guard', () => { noise('highpass', 2500, 6000, 0.07, 0.2); tone('triangle', 900, 700, 0.05, 0.08); });
  on('switch', (e) => { tone('square', e.weapon ? 520 : 300, e.weapon ? 780 : 420, 0.05, 0.08); noise('bandpass', 2400, 1200, 0.08, 0.15); });
  // Choosing a loadout, and the new one coming up into your hands
  on('pickOpen', () => { noise('bandpass', 700, 2400, 0.09, 0.2, 1.2); tone('triangle', 150, 240, 0.08, 0.16); });
  on('pick', () => { tone('sine', 130, 48, 0.2, 0.5); tone('square', 392, 588, 0.08, 0.12); noise('highpass', 3200, 6000, 0.05, 0.2); });
  on('pickTick', () => { tone('square', 440, 440, 0.06, 0.12); });
  on('swap', () => { noise('bandpass', 1500, 700, 0.09, 0.3, 1.5); setTimeout(() => { tone('square', 300, 520, 0.05, 0.1); noise('bandpass', 2600, 1300, 0.08, 0.28, 1.5); }, 330); });
  on('wear', () => { noise('bandpass', 900, 2600, 0.1, 0.16, 0.7); tone('triangle', 210, 150, 0.05, 0.1); }); // cloth
  on('wallrun', () => noise('bandpass', 400, 1400, 0.3, 0.3, 1.2));
  on('thunder', (e) => setTimeout(() => {
    noise('lowpass', 260, 40, 2.6, 0.55, 0.5);
    noise('lowpass', 900, 120, 0.5, 0.25);
  }, e.delay * 1000));
  on('parry', (e) => {
    tone('triangle', 2100, 1900, e.perfect ? 0.7 : 0.35, 0.35);
    tone('sine', 3170, 3100, e.perfect ? 0.9 : 0.3, 0.22);
    if (e.perfect) tone('sine', 1050, 2100, 0.35, 0.3);
    noise('highpass', 4000, 7000, 0.08, 0.4);
  });
  on('block', () => { tone('square', 900, 700, 0.09, 0.1); noise('highpass', 3000, 5000, 0.05, 0.2); });
  on('hit', (e) => {
    tone('sine', e.head ? 1500 : 950, e.head ? 1300 : 800, 0.06, 0.25);
    if (e.kill && e.melee) { // a cut, then the weight of it
      noise('highpass', 3200, 9000, 0.12, 0.5, 1.5);
      tone('sawtooth', 1900, 240, 0.1, 0.16);
      setTimeout(() => { tone('sine', 95, 28, 0.45, 0.75); noise('lowpass', 700, 60, 0.35, 0.5); }, e.finisher ? 170 : 90);
    } else if (e.finisher) { tone('sine', 95, 28, 0.45, 0.75); noise('highpass', 3200, 9000, 0.12, 0.5, 1.5); }
    else if (e.kill) { noise('lowpass', 1600, 100, 0.3, 0.5); tone('triangle', 520, 1040, 0.16, 0.25); }
  });
  on('hurt', () => { tone('sawtooth', 170, 60, 0.22, 0.35); noise('lowpass', 900, 200, 0.15, 0.4); });
  on('died', () => tone('sawtooth', 300, 30, 1.2, 0.4));
  on('telegraph', (e) => {
    if (e.bot.type === 'sniper') tone('sine', 700, 1500, 1.1, 0.12);
    else if (e.bot.type === 'duelist') tone('sawtooth', 220, 480, 0.32, 0.12);
    else tone('square', 1250, 1250, 0.07, 0.07);
  });
  // The Vigil: an alarm as you cross the line, a bolt sliding home, four even beats, then the shot. Its report arrives after it does
  const later = (ms, f) => setTimeout(f, ms);
  on('vigilWarn', () => [[0, 1480], [120, 1110], [300, 1480], [420, 1110], [600, 1480]].forEach(([ms, f]) => later(ms, () => { tone('square', f, f, 0.1, 0.09); tone('sine', f / 2, f / 2, 0.12, 0.14); })));
  on('vigilAim', () => { noise('bandpass', 2600, 1100, 0.05, 0.55, 2.5); later(80, () => { noise('bandpass', 1300, 3000, 0.06, 0.6, 2.5); tone('triangle', 320, 180, 0.05, 0.2); }); });
  on('vigilBeat', (e) => { const f = 1900 - e.n * 210; tone('sine', f, f, 0.08, 0.2); noise('highpass', 5000, 7000, 0.02, 0.12); });
  on('vigilShot', (e) => {
    if (e.mine) { noise('highpass', 6000, 700, 0.14, 0.8); tone('sawtooth', 1500, 55, 0.16, 0.3); }
    later(e.mine ? 320 : 180, () => { noise('lowpass', 520, 50, 1.5, e.mine ? 0.6 : 0.35, 0.6); tone('sine', 78, 28, 0.9, e.mine ? 0.45 : 0.25); });
  });
  // The kraken: low and wet, and iron when it gets hold of something. k: how near it is
  const gulp = (k, f) => tone('sine', f, f * 2.1, 0.09, 0.2 * k), groan = (k, from, to, dur) => { tone('sawtooth', from, to, dur, 0.13 * k); tone('sawtooth', from * 1.02, to * 0.97, dur, 0.11 * k); noise('bandpass', from * 7, to * 5, dur * 0.8, 0.18 * k, 4); };
  const BEAST = {
    stir: (k) => { noise('lowpass', 120, 210, 1, 0.6 * k, 0.8); noise('bandpass', 900, 1500, 0.9, 0.09 * k, 0.6); tone('sine', 40, 58, 0.95, 0.26 * k); }, // the sand, before one breaks through
    rise: (k, of) => { if (of.build === 'giant') return; if (of.b.dry) { noise('bandpass', 720, 170, 0.8, 0.6 * k, 0.6); noise('lowpass', 260, 70, 1.1, 0.55 * k, 0.8); tone('sine', 74, 34, 0.6, 0.4 * k); return; } noise('lowpass', 300, 90, 1.1, 0.6 * k, 0.8); for (let n = 0; n < 5; n++) later(70 + n * 130, () => gulp(k, TV.rand(62, 120))); },
    seen: (k, of, mine) => { groan(k * (mine ? 0.9 : 0.5), 64, 92, 0.5); if (mine) for (const n of [0, 1, 2]) later(n * 190, () => tone('sine', 84 + n * 14, 56, 0.2, 0.3 + n * 0.08)); }, // the three knocks are only for you
    reach: (k, of, mine) => { noise('bandpass', 190, 760, 1, (mine ? 1.2 : 0.5) * k, 1.1); noise('lowpass', 420, 120, 0.8, 0.35 * k); },
    sink: (k, of) => { if (of.b.dry) { noise('bandpass', 640, 200, 1, 0.3 * k, 0.6); noise('lowpass', 300, 70, 0.9, 0.35 * k); return; } noise('lowpass', 520, 80, 0.9, 0.4 * k); for (let n = 0; n < 3; n++) later(140 + n * 150, () => gulp(k, TV.rand(54, 90))); },
    caught: (k) => { noise('bandpass', 760, 210, 0.36, 0.6 * k, 1.4); tone('sine', 98, 56, 0.5, 0.4 * k); },
    wound: (k) => { noise('bandpass', 950, 260, 0.13, 0.5 * k, 1.3); tone('sine', 150, 70, 0.1, 0.25 * k); },
    severed: (k) => { noise('bandpass', 1300, 180, 0.3, 0.7 * k, 1.1); groan(k * 1.3, 96, 38, 1.3); },
    free: (k) => noise('lowpass', 700, 120, 0.4, 0.4 * k),
    toss: (k) => noise('bandpass', 320, 1500, 0.4, 0.55 * k),
    lift: (k) => { groan(k, 58, 84, 1); later(120, () => ring(150, 0.16 * k, 0.9)); noise('lowpass', 800, 120, 0.5, 0.4 * k); },
    hurl: (k) => noise('bandpass', 180, 820, 0.8, 0.6 * k),
    land: (k) => { tone('sine', 96, 26, 0.7, 0.7 * k); noise('lowpass', 1400, 70, 0.6, 0.7 * k); ring(118, 0.34 * k, 1.1); },
    cut: (k) => { ring(640, 0.5 * k, 0.9); noise('highpass', 2400, 9000, 0.08, 0.7 * k); noise('lowpass', 1500, 110, 0.3, 0.5 * k); },
    ships: () => { tone('sine', 62, 34, 2.6, 0.4); noise('lowpass', 220, 60, 2.6, 0.4); },
    clamp: (k) => { noise('lowpass', 900, 80, 0.5, 0.6 * k); groan(k, 74, 52, 1.4); },
    tear: (k) => { groan(k * 1.5, 66, 30, 2.1); ring(84, 0.4 * k, 1.8); noise('bandpass', 620, 150, 1.9, 0.5 * k, 2); noise('lowpass', 900, 60, 1.1, 0.6 * k); },
    sunk: (k) => { noise('lowpass', 1000, 60, 2.2, 0.7 * k); tone('sine', 70, 24, 1.3, 0.45 * k); for (let n = 0; n < 6; n++) later(500 + n * 210, () => gulp(k, TV.rand(46, 90))); },
  };
  on('kraken', (e) => { if (BEAST[e.what] && e.near > 0.1) BEAST[e.what](e.near, e.of, e.mine); });
  on('lunge', () => noise('bandpass', 500, 2000, 0.2, 0.4));
  on('leap', () => noise('bandpass', 300, 900, 0.2, 0.15));
  on('botLand', () => { tone('sine', 110, 35, 0.25, 0.4); noise('lowpass', 500, 90, 0.2, 0.3); });
  on('dash', () => noise('bandpass', 2600, 500, 0.24, 0.5));
  on('dashReady', () => tone('sine', 620, 760, 0.07, 0.07));
  on('slide', () => noise('lowpass', 1400, 400, 0.3, 0.25));
  on('jump', (e) => tone('sine', e.wall ? 260 : 190, e.wall ? 420 : 300, 0.09, 0.18));
  on('power', (e) => { if (e.on) { tone('sine', 48, 60, 0.7, 0.3); tone('square', 120, 122, 0.18, 0.06); } else { tone('sine', 130, 26, 0.9, 0.5); noise('lowpass', 900, 60, 0.5, 0.35); } }); // it fails, or comes back
  on('land', (e) => tone('sine', 120, 45, 0.14, Math.min(0.45, e.force * 0.022)));
  on('grapple', () => { tone('square', 700, 1300, 0.06, 0.1); noise('bandpass', 1200, 3000, 0.14, 0.25); });
  on('grappleMiss', () => tone('square', 200, 150, 0.07, 0.07));
  on('reload', () => tone('square', 340, 240, 0.05, 0.09));
  on('reloaded', () => tone('square', 420, 640, 0.06, 0.1));
  on('finish', () => { noise('bandpass', 300, 3600, 0.16, 0.6, 1.2); tone('sawtooth', 110, 440, 0.14, 0.12); });
  on('staggered', (e) => { const k = e.near === undefined ? 1 : e.near; tone('triangle', 1400, 320, 0.4, 0.35 * k); noise('highpass', 3500, 7000, 0.15, 0.4 * k); });
  on('deflect', () => { tone('triangle', 1700, 1500, 0.22, 0.25); noise('highpass', 4000, 6500, 0.06, 0.3); });
  // near: 1 when it is yours, less the further away it is
  on('clash', (e) => {
    const k = e.near === undefined ? 1 : e.near, f = TV.rand(560, 740);
    ring(f, 0.5 * k, 0.9); noise('highpass', 2400, 9000, 0.07, 0.75 * k); noise('bandpass', 5200, 2600, 0.28, 0.22 * k, 3);
    if (k === 1) { tone('sine', 170, 42, 0.2, 0.7); noise('lowpass', 1500, 120, 0.12, 0.5); }
  });
  on('wasted', (e) => { tone('triangle', 170 + e.v * 190, 120 + e.v * 130, 0.16, 0.22); noise('bandpass', 700 + e.v * 900, 420, 0.1, 0.22, 2); });
  on('fatigued', () => { noise('highpass', 5200, 1100, 0.24, 0.5); ring(410, 0.3, 0.5, 0.8); tone('sawtooth', 300, 62, 0.42, 0.22); });
  on('refused', () => { tone('square', 128, 96, 0.08, 0.24); noise('bandpass', 800, 500, 0.06, 0.55, 2); });
  on('rested', () => { tone('sine', 520, 780, 0.1, 0.16); later(80, () => tone('sine', 780, 790, 0.18, 0.14)); });
  on('destabilized', () => {
    tone('sine', 120, 24, 1.1, 0.9); noise('lowpass', 2200, 50, 0.8, 0.7); noise('highpass', 6500, 2200, 0.35, 0.5); ring(330, 0.34, 1.5, 0.86);
    for (const ms of [30, 95, 180, 240]) later(ms, () => tone('sine', TV.rand(2600, 5200), 2200, 0.09, 0.1)); // glass
  });
  on('parriedBack', () => { ring(520, 0.4, 0.7); tone('sine', 190, 48, 0.3, 0.6); noise('highpass', 4200, 1600, 0.2, 0.45); }); // yours was parried
  on('broken', (e) => { const k = e.near === undefined ? 1 : e.near; tone('sine', 150, 34, 0.5, 0.5 * k); noise('highpass', 5200, 2400, 0.25, 0.4 * k); ring(420, 0.22 * k, 0.8, 0.88); });
  on('steadied', () => { noise('bandpass', 380, 5200, 0.4, 0.3, 1); tone('sine', 300, 620, 0.34, 0.22); later(180, () => tone('triangle', 930, 940, 0.3, 0.12)); });
  on('recovered', (e) => { const k = 0.35 + e.had * 0.65; noise('bandpass', 900, 6200, 0.22, 0.22 * k, 1); [0, 70, 150].forEach((ms, i) => later(ms, () => tone('triangle', 440 * [1, 1.5, 2][i], 441 * [1, 1.5, 2][i], 0.22, 0.16 * k))); });
  on('rivalGuard', () => tone('sine', 1900, 2300, 0.16, 0.16));
  on('rivalDash', () => noise('bandpass', 2200, 600, 0.2, 0.3));
  on('rage', () => { tone('sawtooth', 70, 210, 0.8, 0.4); noise('bandpass', 300, 2400, 0.8, 0.4); });
  on('boss', () => { tone('sawtooth', 73, 73, 1.6, 0.3); tone('sawtooth', 104, 104, 1.6, 0.2); noise('lowpass', 400, 60, 1.4, 0.4); });
  on('bossDown', () => [0, 160, 320, 560].forEach((ms, i) => setTimeout(() => tone('triangle', [294, 349, 440, 587][i], [294, 349, 440, 587][i], 0.5, 0.25), ms)));
  on('rank', (e) => { if (e.up) { const f = 330 * 2 ** (e.rank * 3 / 12); tone('square', f, f, 0.09, 0.08); setTimeout(() => tone('square', f * 1.5, f * 1.5, 0.16, 0.08), 80); } });
  // The Dead Drop. level: from 0 for the most common rank to 4 for the rarest
  on('browse', () => { tone('square', 640, 520, 0.04, 0.12); noise('bandpass', 2600, 1800, 0.05, 0.3, 2); });
  on('crateFall', () => later(200, () => { noise('bandpass', 5200, 420, 0.52, 0.34, 1.6); tone('sawtooth', 1250, 150, 0.5, 0.05); })); // the air it pushes ahead of it
  on('crateSlam', () => {
    tone('sine', 105, 22, 1.1, 1); noise('lowpass', 2600, 45, 0.7, 0.8); ring(172, 0.4, 0.9, 0.93); noise('highpass', 3800, 1200, 0.16, 0.45);
    for (const ms of [130, 210, 330, 420]) later(ms, () => { noise('bandpass', TV.rand(900, 2600), 500, 0.07, 0.16, 2); }); // rubble
  });
  on('crateTick', (e) => { tone('square', 880 + e.level * 170, 620 + e.level * 120, 0.045, 0.2 + e.level * 0.03); tone('triangle', 330, 150, 0.05, 0.26); noise('highpass', 4200, 5200, 0.02, 0.36); });
  on('crateStop', (e) => { ring(520 + e.level * 60, 0.2, 0.5); tone('square', 420, 300, 0.07, 0.12); later(430, () => noise('bandpass', 2400, 500, 0.3, 0.26, 1.4)); });
  on('crateOpen', (e) => {
    tone('sine', 150, 26, 0.9, 0.9); noise('lowpass', 5200, 70, 0.6, 0.75); ring(260, 0.32, 0.8, 0.9);
    noise('bandpass', 420, 4600, 0.5 + e.level * 0.12, 0.3, 1); tone('sawtooth', 82 + e.level * 9, 164 + e.level * 18, 0.5 + e.level * 0.12, 0.16);
  });
  const CHIMES = [[392, 587], [392, 587, 784], [349, 523, 698, 1047], [330, 494, 740, 988, 1480], [294, 440, 587, 880, 1175, 1760]]; // longer and higher, the rarer it is
  on('crateNew', (e) => CHIMES[e.level].forEach((f, i) => later(i * 75, () => { tone('triangle', f, f, 0.55 + e.level * 0.14, 0.2); tone('sine', f * 2.01, f * 2, 0.4, 0.07); })));
  on('crateBack', () => [0, 65, 130, 210].forEach((ms, i) => later(ms, () => { tone('triangle', 1250 + i * 190, 1240 + i * 190, 0.12, 0.13); noise('highpass', 6000, 7000, 0.02, 0.1); }))); // coins
  on('round', () => tone('square', 294, 294, 0.14, 0.12));
  on('fight', () => { tone('square', 587, 587, 0.3, 0.14); noise('highpass', 3000, 6000, 0.1, 0.2); });
  on('wave', () => { tone('triangle', 330, 330, 0.25, 0.25); setTimeout(() => tone('triangle', 495, 495, 0.4, 0.25), 160); });

  TV.Audio = { start, air, sample, graph: () => (ctx ? { ctx, out: master, noise: noiseBuf } : null) };
})();

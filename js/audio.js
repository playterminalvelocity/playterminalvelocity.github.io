// All sound is synthesised, so there are no audio files to load.
(() => {
  let ctx, out, master, noiseBuf, windGain, windFilter;

  function start() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    out = ctx.createGain();
    master = comp;
    out.connect(comp).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    src.connect(windFilter).connect(windGain).connect(out);
    src.start();
  }

  function env(gain, dur) {
    const g = ctx.createGain(), t = ctx.currentTime;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(out);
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

  function wind(speed) {
    if (!ctx) return;
    out.gain.value = TV.settings.vol;
    const k = TV.clamp((speed - 8) / 28, 0, 1), t = ctx.currentTime;
    windGain.gain.setTargetAtTime(k * 0.35, t, 0.08);
    windFilter.frequency.setTargetAtTime(220 + k * 900, t, 0.08);
  }

  TV.on('shot', (e) => {
    if (e.player) { noise('lowpass', 5200, 500, 0.12, 0.45); tone('triangle', 260, 60, 0.1, 0.5); }
    else if (e.sniper) { noise('lowpass', 6000, 200, 0.4, 0.55); tone('sawtooth', 180, 40, 0.3, 0.25); }
    else { noise('bandpass', 1800, 500, 0.1, 0.3); tone('square', 420, 120, 0.08, 0.08); }
  });
  TV.on('slash', (e) => {
    noise('bandpass', e.step ? 900 : 650, e.step ? 4200 : 3400, 0.17, 0.42, 1.4);
    tone('sine', e.step ? 330 : 260, e.step ? 180 : 140, 0.12, 0.12);
  });
  TV.on('guard', () => { noise('highpass', 2500, 6000, 0.07, 0.2); tone('triangle', 900, 700, 0.05, 0.08); });
  TV.on('switch', (e) => { tone('square', e.weapon ? 520 : 300, e.weapon ? 780 : 420, 0.05, 0.08); noise('bandpass', 2400, 1200, 0.08, 0.15); });
  TV.on('wear', () => { noise('bandpass', 900, 2600, 0.1, 0.16, 0.7); tone('triangle', 210, 150, 0.05, 0.1); }); // cloth
  TV.on('wallrun', () => noise('bandpass', 400, 1400, 0.3, 0.3, 1.2));
  TV.on('thunder', (e) => setTimeout(() => {
    noise('lowpass', 260, 40, 2.6, 0.55, 0.5);
    noise('lowpass', 900, 120, 0.5, 0.25);
  }, e.delay * 1000));
  TV.on('parry', (e) => {
    tone('triangle', 2100, 1900, e.perfect ? 0.7 : 0.35, 0.35);
    tone('sine', 3170, 3100, e.perfect ? 0.9 : 0.3, 0.22);
    if (e.perfect) tone('sine', 1050, 2100, 0.35, 0.3);
    noise('highpass', 4000, 7000, 0.08, 0.4);
  });
  TV.on('block', () => { tone('square', 900, 700, 0.09, 0.1); noise('highpass', 3000, 5000, 0.05, 0.2); });
  TV.on('hit', (e) => {
    tone('sine', e.head ? 1500 : 950, e.head ? 1300 : 800, 0.06, 0.25);
    if (e.kill && e.melee) { // a cut, then the weight of it
      noise('highpass', 3200, 9000, 0.12, 0.5, 1.5);
      tone('sawtooth', 1900, 240, 0.1, 0.16);
      setTimeout(() => { tone('sine', 95, 28, 0.45, 0.75); noise('lowpass', 700, 60, 0.35, 0.5); }, e.finisher ? 170 : 90);
    } else if (e.finisher) { tone('sine', 95, 28, 0.45, 0.75); noise('highpass', 3200, 9000, 0.12, 0.5, 1.5); }
    else if (e.kill) { noise('lowpass', 1600, 100, 0.3, 0.5); tone('triangle', 520, 1040, 0.16, 0.25); }
  });
  TV.on('hurt', () => { tone('sawtooth', 170, 60, 0.22, 0.35); noise('lowpass', 900, 200, 0.15, 0.4); });
  TV.on('died', () => tone('sawtooth', 300, 30, 1.2, 0.4));
  TV.on('telegraph', (e) => {
    if (e.bot.type === 'sniper') tone('sine', 700, 1500, 1.1, 0.12);
    else if (e.bot.type === 'duelist') tone('sawtooth', 220, 480, 0.32, 0.12);
    else tone('square', 1250, 1250, 0.07, 0.07);
  });
  // The Vigil: an alarm as you cross the line, a bolt sliding home, four even beats, then the shot. Its report arrives after it does
  const later = (ms, f) => setTimeout(f, ms);
  TV.on('vigilWarn', () => [[0, 1480], [120, 1110], [300, 1480], [420, 1110], [600, 1480]].forEach(([ms, f]) => later(ms, () => { tone('square', f, f, 0.1, 0.09); tone('sine', f / 2, f / 2, 0.12, 0.14); })));
  TV.on('vigilAim', () => { noise('bandpass', 2600, 1100, 0.05, 0.55, 2.5); later(80, () => { noise('bandpass', 1300, 3000, 0.06, 0.6, 2.5); tone('triangle', 320, 180, 0.05, 0.2); }); });
  TV.on('vigilBeat', (e) => { const f = 1900 - e.n * 210; tone('sine', f, f, 0.08, 0.2); noise('highpass', 5000, 7000, 0.02, 0.12); });
  TV.on('vigilShot', (e) => {
    if (e.mine) { noise('highpass', 6000, 700, 0.14, 0.8); tone('sawtooth', 1500, 55, 0.16, 0.3); }
    later(e.mine ? 320 : 180, () => { noise('lowpass', 520, 50, 1.5, e.mine ? 0.6 : 0.35, 0.6); tone('sine', 78, 28, 0.9, e.mine ? 0.45 : 0.25); });
  });
  TV.on('lunge', () => noise('bandpass', 500, 2000, 0.2, 0.4));
  TV.on('leap', () => noise('bandpass', 300, 900, 0.2, 0.15));
  TV.on('botLand', () => { tone('sine', 110, 35, 0.25, 0.4); noise('lowpass', 500, 90, 0.2, 0.3); });
  TV.on('dash', () => noise('bandpass', 2600, 500, 0.24, 0.5));
  TV.on('dashReady', () => tone('sine', 620, 760, 0.07, 0.07));
  TV.on('slide', () => noise('lowpass', 1400, 400, 0.3, 0.25));
  TV.on('jump', (e) => tone('sine', e.wall ? 260 : 190, e.wall ? 420 : 300, 0.09, 0.18));
  TV.on('land', (e) => tone('sine', 120, 45, 0.14, Math.min(0.45, e.force * 0.022)));
  TV.on('grapple', () => { tone('square', 700, 1300, 0.06, 0.1); noise('bandpass', 1200, 3000, 0.14, 0.25); });
  TV.on('grappleMiss', () => tone('square', 200, 150, 0.07, 0.07));
  TV.on('reload', () => tone('square', 340, 240, 0.05, 0.09));
  TV.on('reloaded', () => tone('square', 420, 640, 0.06, 0.1));
  TV.on('finish', () => { noise('bandpass', 300, 3600, 0.16, 0.6, 1.2); tone('sawtooth', 110, 440, 0.14, 0.12); });
  TV.on('staggered', () => { tone('triangle', 1400, 320, 0.4, 0.35); noise('highpass', 3500, 7000, 0.15, 0.4); });
  TV.on('deflect', () => { tone('triangle', 1700, 1500, 0.22, 0.25); noise('highpass', 4000, 6500, 0.06, 0.3); });
  TV.on('clash', () => { tone('triangle', 1250, 900, 0.3, 0.35); tone('square', 620, 580, 0.12, 0.1); noise('highpass', 3000, 6000, 0.1, 0.45); });
  TV.on('rivalGuard', () => tone('sine', 1900, 2300, 0.16, 0.16));
  TV.on('rivalDash', () => noise('bandpass', 2200, 600, 0.2, 0.3));
  TV.on('rage', () => { tone('sawtooth', 70, 210, 0.8, 0.4); noise('bandpass', 300, 2400, 0.8, 0.4); });
  TV.on('boss', () => { tone('sawtooth', 73, 73, 1.6, 0.3); tone('sawtooth', 104, 104, 1.6, 0.2); noise('lowpass', 400, 60, 1.4, 0.4); });
  TV.on('bossDown', () => [0, 160, 320, 560].forEach((ms, i) => setTimeout(() => tone('triangle', [294, 349, 440, 587][i], [294, 349, 440, 587][i], 0.5, 0.25), ms)));
  TV.on('rank', (e) => { if (e.up) { const f = 330 * 2 ** (e.rank * 3 / 12); tone('square', f, f, 0.09, 0.08); setTimeout(() => tone('square', f * 1.5, f * 1.5, 0.16, 0.08), 80); } });
  TV.on('round', () => tone('square', 294, 294, 0.14, 0.12));
  TV.on('fight', () => { tone('square', 587, 587, 0.3, 0.14); noise('highpass', 3000, 6000, 0.1, 0.2); });
  TV.on('wave', () => { tone('triangle', 330, 330, 0.25, 0.25); setTimeout(() => tone('triangle', 495, 495, 0.4, 0.25), 160); });

  TV.Audio = { start, wind, graph: () => (ctx ? { ctx, out: master, noise: noiseBuf } : null) };
})();

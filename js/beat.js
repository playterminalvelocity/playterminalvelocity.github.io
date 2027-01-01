// What people dance to, see emotes.js. Whoever is close enough hears it, from where the dancer is and in time with what they see: the
// sound follows the dance, never the other way round.
(() => {
  const HALF = 9, GONE = 60; // metres: where it is half as loud as your own, and where it can't be heard any more
  const LEVEL = 0.6;         // next to the other sounds

  // The songs are in TV.Songs, each in a file with the name of its emote. late: how far into the recording the dance begins. loop: once it
  // has played to the second of these it goes back to the first, in seconds from there. That is a whole number of rounds of the dance: two
  // for the Jiggy, from one short silence to another, sixteen for the Scuba, and one for the others. All but the Jiggy's recording go on
  // with what comes after the first of them, so that nobody hears it go back
  const TRACKS = {
    jiggy: { late: 0.012, loop: [3.604, 10.9327] }, pharaoh: { late: 0.072, loop: [0.633, 16.92291] },
    scuba: { late: 0.012, loop: [0.28, 23.751] }, brazilian: { late: 0.012, loop: [1.32, 6.65333] },
    dab: { late: 0.012, loop: [1.3715, 3.1195] },
  };

  async function open(id) {
    const text = atob(TV.Songs[id]), bytes = new Uint8Array(text.length);
    for (let i = 0; i < bytes.length; i++) bytes[i] = text.charCodeAt(i);
    return new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 48000).decodeAudioData(bytes.buffer);
  }
  // ---------- Hearing it ----------
  const tapes = {}; // ready to play, by emote
  let now = null, loud = 0, hush = 0, seen = 0; // now: what is playing, { who, id, src, dull, pan, gain, zero: when it was at its beginning, off: since when it has been out of time }

  function play(g, who, id, t, at) {
    const c = g.ctx, src = c.createBufferSource(), dull = c.createBiquadFilter(), pan = c.createStereoPanner(), gain = c.createGain();
    const { late, loop: [a, b] } = TRACKS[id], from = at < b ? at : a + (at - a) % (b - a); // someone who comes along later hears it where it is by now
    src.buffer = tapes[id]; src.loop = true; src.loopStart = late + a; src.loopEnd = late + b; dull.type = 'lowpass'; dull.Q.value = 0.4; dull.frequency.value = 9000; gain.gain.value = 0;
    src.connect(dull).connect(pan).connect(gain).connect(g.out); src.start(t, late + from);
    now = { who, id, src, dull, pan, gain, zero: t - at, off: 0 };
  }
  // hand: as if someone put one on the record
  function stop(t, hand) {
    if (hand) now.src.playbackRate.setTargetAtTime(0.25, t, 0.08);
    now.gain.gain.cancelScheduledValues(t); now.gain.gain.setTargetAtTime(0, t, hand ? 0.07 : 0.012); now.src.stop(t + (hand ? 0.5 : 0.1)); now = null;
  }

  // Called every frame with the match, or nothing in the menu. frozen: it is paused, and the dancers with it. behind: there is a menu
  // in front of it. Only the loudest dancer is heard: two beats at once are none. While you dance yourself, that is you and nobody else
  function hear(match, frozen, behind) {
    const g = TV.Audio.graph(), real = performance.now(), dt = Math.min(0.1, (real - seen) / 1000); seen = real;
    for (const id in TRACKS) if (!(id in tapes)) { tapes[id] = null; open(id).then((tape) => { tapes[id] = tape; }, (e) => console.warn('No song for', id, e)); } // as soon as the page is there, so that it is ready for the first dance
    if (!g) return;
    const t = g.ctx.currentTime, me = match && match.player, ear = me && match.watch ? match.watch.bot : me;
    const own = !!me && !frozen && !!me.emote && !me.dead;
    let best = null, most = 0, k = 0, far = 0;
    if (me && !frozen) for (const who of own ? [me] : [me, ...match.bots]) {
      if (!who.emote || who.dead || !tapes[who.emote.id]) continue;
      const d = who === ear ? 0 : Math.hypot(who.pos.x - ear.pos.x, who.pos.y - ear.pos.y, who.pos.z - ear.pos.z), v = TV.clamp((GONE - d) / 15, 0, 1) / (1 + d / HALF);
      const score = now && now.who === who ? v * 1.3 : v; // no going to and fro between two of them
      if (score > most) { best = who; most = score; k = v; far = d; }
    }
    loud += (k - loud) * Math.min(1, dt * 6); hush += (own - hush) * Math.min(1, dt * 12);
    if (now && (!best || now.who !== best || now.id !== best.emote.id)) stop(t, !own || now.who === me); // theirs makes way for yours at once
    if (!best) return;
    const e = best.emote, at = e.t + TV.clamp(g.ctx.outputLatency || 0, 0, 0.25); // some headphones are late
    if (now) {
      if (Math.abs(at - (t - now.zero)) < 0.07) now.off = 0; else if (!now.off) now.off = t; else if (t - now.off > 0.25) stop(t); // the game stumbled: pick it up again where they are
    }
    const fresh = !now; if (fresh) play(g, best, e.id, t, at);
    const x = best.pos.x - ear.pos.x, z = best.pos.z - ear.pos.z, yaw = ear.viewYaw === undefined ? ear.yaw : ear.viewYaw, flat = Math.hypot(x, z);
    const level = k * LEVEL * TV.settings.vol * TV.settings.songs * (behind ? 0.4 : 1);
    if (fresh && at < 0.1) now.gain.gain.value = level; else now.gain.gain.setTargetAtTime(level, t, 0.03); // the very first beat isn't faded in
    now.dull.frequency.setTargetAtTime(behind ? 420 : 17000 / (1 + far / 7), t, 0.08);
    now.pan.pan.setTargetAtTime(flat > 0.5 ? (x * Math.cos(yaw) - z * Math.sin(yaw)) / flat * 0.65 * Math.min(1, flat / 4) : 0, t, 0.05);
  }
  document.addEventListener('visibilitychange', () => { const g = TV.Audio.graph(); if (document.hidden && now && g) stop(g.ctx.currentTime); });

  // calm: how much of the other music is left. A little while somebody near you dances, none at all while you do
  TV.Beat = { hear, get loud() { return loud; }, get calm() { return (1 - 0.85 * loud) * (1 - hush); }, get now() { return now; } };
})();

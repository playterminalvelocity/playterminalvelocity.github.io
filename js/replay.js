// The kill cam. Online, the last seconds of everybody in the match are kept, on your own computer only. When somebody takes you out
// you see them again over that person's shoulder. After a fall, or a shot from the Vigil, the one you see is yourself. The match itself
// goes on underneath: nothing here can change it. Solo waves and practice have none. The numbers are under killCam in config.js.
(() => {
  const C = TV.C, K = C.killCam, ME = 'me'; // that is what render.js calls the figure that is you
  const GAP = 1 / 60, SPARE = 1; // seconds between two pictures, and how much more than needed is kept
  // What belongs to the picture. While a replay is on you don't see or hear these from the match
  const SCENE = ['shot', 'impact', 'cutdown', 'deflect', 'clash', 'graze', 'broken', 'staggered', 'vigilShot', 'kraken'];
  let match = () => null, of = null; // of: the match all of this belongs to
  let film = [], notes = [], nextT = 0; // the pictures: { t, all, shots }, and what happened in between: { t, name, data }
  let due = null, on = false; // due: how we died, until the replay of it is over. on: it is running
  let at = 0, i = 0, n = 0, from = 0, to = 0, age = 0, cast = new Map(), shots = [], lastSlash = 9;

  // ---------- Keeping it ----------
  const xyz = (v) => ({ x: v.x, y: v.y, z: v.z });
  function other(b) {
    return { id: b.id, seat: b.who.id, look: b.look, loadout: b.loadout, blade: b.blade, dead: b.dead, pos: xyz(b.pos), vel: xyz(b.vel), yaw: b.yaw, pitch: b.pitch, h: b.h, grounded: b.grounded, sliding: b.sliding, held: b.held,
      state: b.state, destabilized: b.destabilized, reeling: b.reeling, brokenT: b.brokenT, reloading: b.reloading, wall: b.wall, rope: b.rope, emote: b.emote && { ...b.emote },
      weapon: b.weapon, slash: b.slash, slashAge: b.slashAge, parryAge: b.parryAge, guardEnd: b.guardEnd, turn: b.turn, turnAge: b.turnAge, shotAge: b.shotAge, hurtT: b.hurtT };
  }
  function me(p) {
    const w = p.wallRun, full = p.stunT > 0;
    return { id: ME, seat: match().me.id, look: TV.Render.worn, held: !!p.held, loadout: p.loadout, blade: p.blade, dead: p.dead, pos: xyz(p.pos), vel: xyz(p.vel), yaw: p.bodyYaw, pitch: p.emote ? 0 : p.viewPitch, h: p.h, grounded: p.grounded, sliding: p.sliding,
      state: p.helpless ? 'stagger' : 'move', destabilized: full, reeling: p.helpless && p.flatSpeed < 2.5, brokenT: full ? C.instability.broken - p.stunT : p.helpless ? C.parry.stagger - p.reelT : 9, reloading: p.reloadT > 0,
      wall: w ? [w.nx, w.nz] : null, rope: p.grapple && xyz(p.grapple), emote: p.emote && { id: p.emote.id, t: p.emote.t },
      weapon: p.weapon, slash: p.slash, slashAge: p.slashAge, parryAge: p.parryAge, guardEnd: p.guardEnd, turn: p.turn, turnAge: p.turnAge, shotAge: p.weapon ? 9 : Math.max(0, p.gun.interval - p.fireCd), hurtT: 0 };
  }
  const shot = (b) => ({ pos: xyz(b.pos), dir: b.dir, speed: b.speed, age: b.age, damage: b.damage, parried: b.parried, vigil: b.vigil, by: b.owner === 'player' ? ME : b.shooter && b.shooter.id });

  // Something happened in the match: keep what can be seen and heard of it. Who it happened to is on the move, so where they are is copied
  const brief = (b) => ({ id: b.id, type: 'remote', yaw: b.yaw, pos: xyz(b.pos), vel: xyz(b.vel) });
  function keep(name, e, m) {
    const p = m.player, add = (as, data) => notes.push({ t: m.time, name: as, data });
    if (name === 'shot') add('shot', xyz(e.player ? p.pos : e));
    else if (name === 'impact') add(name, { ...e });
    else if (name === 'graze' || name === 'deflect' || name === 'parry') add(name === 'graze' ? name : 'deflect', xyz(e));
    else if (name === 'hurt') add('graze', { x: p.pos.x, y: p.pos.y + 1.2, z: p.pos.z });
    else if (name === 'cutdown' || name === 'hit' && e.kill) add('cutdown', { bot: brief(e.bot), melee: e.melee, blade: e.blade, finisher: e.finisher, reflected: e.reflected, step: e.step, head: e.head, dir: { ...e.dir }, x: e.x, y: e.y, z: e.z });
    else if (name === 'vigilShot') add(name, { from: xyz(e.from), to: xyz(e.to), mine: false }); // seen from outside, even if it was for you
    else if (name === 'kraken') add(name, { ...e, mine: false });
    else if (name === 'clash') add(name, { ...xyz(e), far: true, near: e.far ? e.near : 0.8, both: e.both ? e.both.map(brief) : [brief(e.bot), { id: ME }] });
    else if (name === 'broken' || name === 'staggered') add(name, { bot: brief(e.bot), near: e.near });
  }

  // One step of the match goes through here
  function step(f) {
    const m = match();
    if (!m.online) { f(); return; }
    const { emit } = TV;
    TV.emit = (name, e) => { if (m.playing) keep(name, e || {}, m); if (!on || !SCENE.includes(name)) emit(name, e); };
    try { f(); } finally { TV.emit = emit; }
  }

  // ---------- Showing it ----------
  function died(e) {
    const m = match(), p = m.player, k = e.by, alone = k ? '' : e.how && TV.Match.OTHERS[e.how.by] ? e.how.by : 'fall', kit = (k || p).loadout;
    if (!m.online || !K.time) return;
    due = { t: m.time, who: k ? k.id : ME, name: k ? m.killer.name : '', how: e.how, kit, life: m.life, alone };
    m.recap = true;
    if (alone === 'fall') return; // gone, and there is no body to see
    const [x, y, z] = alone ? e.how.d : [-Math.sin(k.yaw), 0, -Math.cos(k.yaw)];
    notes.push({ t: m.time, name: 'cutdown', data: { bot: { id: ME, type: 'remote', yaw: p.bodyYaw, pos: xyz(p.pos), vel: xyz(p.vel) }, melee: !!e.how.m, blade: kit.blade, finisher: !!e.how.fin, reflected: !!e.how.rf, step: e.how.st, head: !!e.how.h,
      dir: { x, y, z }, x: p.pos.x, y: p.pos.y + 1.2, z: p.pos.z } });
  }

  // From as early as it goes: they have to be on their feet all the way up to the blow
  function begin() {
    const up = (f) => f.all.some((b) => b.id === due.who && !b.dead), first = due.t + K.after - K.time;
    let last = film.length - 1;
    while (last >= 0 && (film[last].t > due.t || !up(film[last]))) last--;
    let start = last;
    while (start > 0 && film[start - 1].t >= first && up(film[start - 1])) start--;
    if (start < 0 || film[start].t < first || due.t - film[start].t < 0.3) { end(); return; } // nothing to see
    on = true; i = start; at = from = film[start].t; to = due.t + (due.alone === 'fall' ? 0.3 : K.after); age = 0; lastSlash = 9;
    n = notes.findIndex((q) => q.t >= from); if (n < 0) n = notes.length;
    cast = new Map();
    TV.Render.scrub();
    pose();
  }
  function end() {
    if (on) TV.Render.scrub();
    on = false; due = null; cast = new Map(); shots = [];
    if (of && of.recap) of.recapped();
  }

  // Everybody as they were at this moment, between two pictures
  function pose() {
    while (i < film.length - 1 && film[i + 1].t <= at) i++;
    const a = film[i], b = film[i + 1] || a, late = at - a.t, k = b === a ? 0 : TV.clamp(late / (b.t - a.t), 0, 1), next = new Map(b.all.map((q) => [q.id, q])), here = new Set();
    const mid = (p, q) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, z: p.z + (q.z - p.z) * k });
    for (const p of a.all) {
      let g = cast.get(p.id);
      if (p.dead && p.id === due.who && g) { here.add(p.id); g.dead = true; continue; } // we got each other: keep looking from where they were
      const q = next.get(p.id) || p, near = !q.dead && Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y, q.pos.z - p.pos.z) < 4, turn = q.yaw - p.yaw;
      if (!g) cast.set(p.id, (g = { type: 'remote', k: {}, t: 0, attacking: false }));
      here.add(p.id);
      Object.assign(g, p, near ? { pos: mid(p.pos, q.pos), vel: mid(p.vel, q.vel), yaw: p.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * k, pitch: p.pitch + (q.pitch - p.pitch) * k } : {});
      for (const t of ['slashAge', 'parryAge', 'turnAge', 'shotAge', 'brokenT']) g[t] = p[t] + late;
      if (p.emote) g.emote = { id: p.emote.id, t: p.emote.t + late };
      g.prev = g.pos;
    }
    for (const id of cast.keys()) if (!here.has(id)) cast.delete(id);
    shots = a.shots.map((s) => { const pos = { x: s.pos.x + s.dir.x * s.speed * late, y: s.pos.y + s.dir.y * s.speed * late, z: s.pos.z + s.dir.z * s.speed * late }; return { ...s, pos, prev: pos, age: s.age + late, owner: s.by === due.who ? 'player' : 'bot' }; });
  }

  function play(dt) {
    at += dt; age += dt;
    if (at >= to) { end(); return; }
    while (n < notes.length && notes[n].t <= at) { const q = notes[n++]; TV.emit(q.name, { ...q.data, replay: true }); }
    pose();
    const k = cast.get(due.who);
    if (k && k.weapon === 1 && k.slash < 2 && k.slashAge < lastSlash) TV.emit('slash', { step: k.slash, blade: k.loadout.blade });
    lastSlash = k ? k.slashAge : 9;
  }

  // After every step of the match
  function tick(dt) {
    const m = match();
    if (m !== of) { if (of) of.recap = false; if (on) TV.Render.scrub(); on = false; due = null; of = m; film = []; notes = []; nextT = 0; cast = new Map(); }
    if (!m.online) return;
    if (due && (!m.player.dead || m.life !== due.life || !['live', 'end'].includes(m.phase))) end(); // the match goes on
    if (!m.playing) { film = []; notes = []; return; }
    if (m.time >= nextT) {
      nextT = m.time + GAP - dt / 2;
      film.push({ t: m.time, all: [...m.cast.map(other), me(m.player)], shots: m.bullets.list.filter((b) => !b.dead).map(shot) });
      if (!due) { // the rest is too long ago
        const old = m.time - K.time - SPARE;
        while (film.length && film[0].t < old) film.shift();
        while (notes.length && notes[0].t < old) notes.shift();
      }
    }
    if (on) play(dt); else if (due && m.time - due.t >= K.wait) begin();
  }

  // A click from the fight you were just in doesn't count
  function skip() { if (on && age > K.steady) end(); }
  function clear() { film = []; notes = []; nextT = 0; }

  // What render.js draws in place of the match. player: you are down, so there are no hands
  const NONE = { from: null };
  const view = {
    online: true, vigil: NONE,
    get player() { return match().player; },
    get cast() { return match().cast; },
    get self() { return cast.get(ME) || null; },
    get everyone() { return [...cast.values()].filter((b) => b.id !== ME); },
    get watch() { return { bot: cast.get(due.who), falls: due.alone === 'fall' }; },
    get bullets() { return { list: shots }; },
  };

  function init(get) {
    match = get;
    TV.on('died', died);
    TV.on('round', clear); // new places for everybody
  }

  TV.Replay = { init, step, tick, skip, view, get on() { return on && of === match(); }, get by() { return due; }, get at() { return at; }, get done() { return TV.clamp((at - from) / (to - from), 0, 1); }, get you() { const b = cast.get(ME); return b && !b.dead ? b : null; }, get can() { return age > K.steady; } };
})();

// Arena layouts, collision and raycasts. No rendering or DOM in here, so the
// same file can run on a server later.
(() => {
  const listeners = {};
  TV.on = (name, fn) => (listeners[name] = listeners[name] || []).push(fn);
  TV.emit = (name, data) => { for (const fn of listeners[name] || []) { try { fn(data || {}); } catch (e) { TV.fault(name, e); } } }; // one that fails can't take the others with it
  // Something went wrong. The game carries on, and keeps the latest ones for the problem report in game.js
  TV.faults = [];
  TV.fault = (where, e) => {
    const text = `${where}: ${(e && e.message) || e}`, had = TV.faults.find((f) => f.text === text);
    if (had) { had.times++; return; }
    TV.faults.push({ text, at: String((e && e.stack) || '').split('\n').slice(1, 5).map((l) => l.trim().replace(/\(?(https?|file):\S*\//, '')).join(' < '), times: 1 });
    if (TV.faults.length > 12) TV.faults.shift();
    TV.emit('fault', TV.faults[TV.faults.length - 1]);
    console.error(where, e);
  };
  TV.rand = (a, b) => a + Math.random() * (b - a);
  TV.clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const EPS = 0.0005;
  const boxes = [], decor = [], signs = []; // solid boxes; scenery you can pass through; lettering

  // cx/cz = centre, top = height of the walkable surface
  function box(cx, top, cz, w, h, d, kind) {
    boxes.push({
      x0: cx - w / 2, x1: cx + w / 2, y0: top - h, y1: top, z0: cz - d / 2, z1: cz + d / 2, kind,
    });
  }

  // The same, but only for show. o: { rx, ry, rz }
  const deco = (x, top, z, w, h, d, kind, o = {}) => decor.push({ x, y: top - h / 2, z, w, h, d, kind, ...o });
  // Glowing letters, `size` metres tall, facing ry (0 faces +z)
  const sign = (text, x, y, z, ry, size, tone) => signs.push({ text, x, y, z, ry, size, tone });

  // ---------- The Runway: waves and practice ----------
  function runway() {
  // Decks: a plaza and four outlying pads named after runway headings
  box(0, 0, 0, 34, 2, 34, 'deck');
  box(0, 3, -36, 28, 2, 18, 'deck');  // 36, north
  box(36, 3, 0, 18, 2, 28, 'deck');   // 09, east
  box(0, 0, 36, 28, 2, 18, 'deck');   // 18, south
  box(-36, 0, 0, 18, 2, 28, 'deck');  // 27, west

  // Flat bridges south and west, stairs north and east
  box(0, 0, 22, 5, 0.8, 10, 'bridge');
  box(-22, 0, 0, 10, 0.8, 5, 'bridge');
  for (let i = 1; i <= 6; i++) {
    const at = 17 + (i - 0.5) * (10 / 6);
    box(0, i * 0.5, -at, 5, 0.8, 10 / 6, 'bridge');
    box(at, i * 0.5, 0, 10 / 6, 0.8, 5, 'bridge');
  }

  // Corner towers, used as sniper perches
  box(-26, 9, -26, 8, 40, 8, 'tower');
  box(26, 12, -26, 8, 40, 8, 'tower');
  box(26, 8, 26, 8, 40, 8, 'tower');
  box(-26, 12, 26, 8, 40, 8, 'tower');

  // Plaza cover and wall-jump panels
  box(0, 5, 0, 4, 5, 4, 'block');
  box(-9, 2.6, -7, 3, 2.6, 3, 'block');
  box(9, 1.3, 8, 5, 1.3, 2, 'block');
  box(7, 3.4, -9, 2.4, 3.4, 6, 'block');
  box(-8, 1.3, 9, 2, 1.3, 6, 'block');
  box(-14, 6, 4, 1, 6, 8, 'block');
  box(14, 6, -4, 1, 6, 8, 'block');

  // Outer deck cover
  box(-7, 5.2, -38, 4, 2.2, 2, 'block');
  box(8, 6, -34, 2, 3, 5, 'block');
  box(39, 5, -8, 2, 2, 5, 'block');
  box(34, 6.5, 8, 3, 3.5, 3, 'block');
  box(0, 1.4, 39, 8, 1.4, 2, 'block');
  box(-9, 3, 34, 2, 3, 4, 'block');
  box(-39, 1.4, 0, 2, 1.4, 8, 'block');
  box(-34, 3.5, 9, 3, 3.5, 3, 'block');

  // Overhead gantry: the grapple playground
  for (const s of [-1, 1]) {
    box(0, 17, s * 21, 44, 1.2, 1.6, 'gantry');
    box(s * 21, 17, 0, 1.6, 1.2, 40.4, 'gantry');
    for (const t of [-1, 1]) box(s * 21, 15.8, t * 21, 1.6, 44, 1.6, 'pylon');
  }
  box(0, 17, 0, 1.6, 1.2, 40.4, 'gantry');
  box(0, 15.8, 0, 5, 2, 5, 'gantry');

  // Loose slabs past the edge, for anyone willing to be shot at (see vigil.js)
  for (const s of [-1, 1]) {
    const a = s < 0 ? 3 : 0, b = 3 - a; // level with the deck they broke away from
    box(0, a, s * 62, 18, 2.4, 12, 'tower'); box(s * 6, a + 9, s * 65, 1.6, 9, 1.6, 'pylon'); box(s * -13, a - 1, s * 60, 5, 1.8, 6, 'tower');
    box(s * 62, b, 0, 12, 2.4, 18, 'tower'); box(s * 65, b + 9, s * -6, 1.6, 9, 1.6, 'pylon'); box(s * 60, b - 1, s * 13, 6, 1.8, 5, 'tower');
  }
  }

  // ---------- The Shaft: 1v1 ----------
  // Same view from both ends. Long walls to run along, a drop in the middle, beams to grapple.
  function shaft() {
    const both = (x, top, z, w, h, d, kind) => { box(x, top, z, w, h, d, kind); box(-x, top, -z, w, h, d, kind); };
    both(0, 0, -16.5, 32, 2, 19, 'deck');
    box(0, 0, 0, 9, 2, 14, 'deck');
    both(17, 11, 0, 2, 14, 54, 'tower');
    both(0, 11, -27, 32, 14, 2, 'tower');
    box(0, 5, 0, 5, 5, 3, 'block');               // blocks the view between the spawns
    both(-9, 1.4, -11, 5, 1.4, 1.6, 'block');
    both(9, 3.2, -17, 3, 3.2, 3, 'block');
    both(-5, 1.2, -20, 1.6, 1.2, 4, 'block');
    both(11, 5.6, 0, 3, 0.6, 15, 'bridge');       // catwalks over the drop
    both(0, 15.5, -9, 36, 1.2, 1.6, 'gantry');
    box(0, 15.5, 0, 1.6, 1.2, 54, 'gantry');
    // Ledges outside the long walls: out of sight, and past the edge
    both(20, 9.4, 0, 4, 0.6, 44, 'bridge');
    for (const z of [-15, 15]) both(20, 8.8, z, 4, 1.2, 0.6, 'gantry');
  }

  function overlap(x, y, z, hw, h) {
    for (const b of boxes) {
      if (x + hw > b.x0 && x - hw < b.x1 && z + hw > b.z0 && z - hw < b.z1 && y + h > b.y0 && y < b.y1) return b;
    }
    return null;
  }

  function moveAxis(e, axis, amount) {
    const p = e.pos;
    p[axis] += amount;
    for (let i = 0; i < 4; i++) {
      const b = overlap(p.x, p.y, p.z, e.hw, e.h);
      if (!b) return;
      if (axis === 'y') {
        if (amount <= 0) { p.y = b.y1 + EPS; e.grounded = true; } else p.y = b.y0 - e.h - EPS;
        e.vel.y = 0;
        continue;
      }
      const rise = b.y1 - p.y;
      if (rise <= TV.C.move.stepUp && !overlap(p.x, b.y1 + EPS, p.z, e.hw, e.h)) {
        p.y = b.y1 + EPS;
        continue;
      }
      const lo = axis === 'x' ? b.x0 : b.z0, hi = axis === 'x' ? b.x1 : b.z1;
      p[axis] = amount > 0 ? lo - e.hw - EPS : hi + e.hw + EPS;
      e.vel[axis] = 0;
      e.hitWall = { x: axis === 'x' ? -Math.sign(amount) : 0, z: axis === 'z' ? -Math.sign(amount) : 0 };
    }
  }

  // Moves an entity {pos, vel, hw, h}; sets grounded and hitWall.
  function move(e, dt) {
    e.grounded = false;
    e.hitWall = null;
    const most = Math.max(Math.abs(e.vel.x), Math.abs(e.vel.y), Math.abs(e.vel.z)) * dt;
    const n = Math.max(1, Math.ceil(most / 0.25));
    for (let i = 0; i < n; i++) {
      moveAxis(e, 'x', e.vel.x * dt / n);
      moveAxis(e, 'z', e.vel.z * dt / n);
      moveAxis(e, 'y', e.vel.y * dt / n);
    }
  }

  // Slab test. Returns distance along the ray, or -1.
  function rayBox(o, d, b, max, grow = 0, out) {
    let t0 = 0, t1 = max, axis = '', sign = 0;
    for (const a of ['x', 'y', 'z']) {
      const lo = b[a + '0'] - grow, hi = b[a + '1'] + grow;
      if (Math.abs(d[a]) < 1e-9) {
        if (o[a] < lo || o[a] > hi) return -1;
        continue;
      }
      let near = (lo - o[a]) / d[a], far = (hi - o[a]) / d[a], s = -1;
      if (near > far) { const t = near; near = far; far = t; s = 1; }
      if (near > t0) { t0 = near; axis = a; sign = s; }
      if (far < t1) t1 = far;
      if (t0 > t1) return -1;
    }
    if (out) { out.axis = axis; out.sign = sign; }
    return t0;
  }

  function raycast(o, d, max) {
    let best = null;
    const info = {};
    for (const b of boxes) {
      const t = rayBox(o, d, b, best ? best.t : max, 0, info);
      if (t >= 0 && (!best || t < best.t)) best = { t, axis: info.axis, sign: info.sign };
    }
    if (best) { best.x = o.x + d.x * best.t; best.y = o.y + d.y * best.t; best.z = o.z + d.z * best.t; }
    return best;
  }

  function canSee(a, b) {
    const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const l = Math.hypot(d.x, d.y, d.z) || 1;
    d.x /= l; d.y /= l; d.z /= l;
    return !raycast(a, d, l);
  }

  // Past the edge of the map, where the Vigil shoots. edge: how far it reaches each way from the middle, and how high
  function outside(p) {
    const e = TV.World.edge;
    return Math.abs(p.x) > e[0] || Math.abs(p.z) > e[1] || p.y > e[2];
  }

  const DOWN = { x: 0, y: -1, z: 0 };
  const groundBelow = (x, y, z, max) => raycast({ x, y, z }, DOWN, max);

  const RUNWAY_PERCHES = [{ x: -26, y: 9, z: -26 }, { x: 26, y: 12, z: -26 }, { x: 26, y: 8, z: 26 }, { x: -26, y: 12, z: 26 }];
  const maps = {
    runway: {
      name: 'The Runway',
      build: runway, edge: [49, 49],
      spawns: [{ x: 0, y: 0.01, z: 14, yaw: 0 }],
      lamps: RUNWAY_PERCHES.map((p) => ({ light: [p.x, p.y + 1.6, p.z], bulb: [p.x + 3.7, p.y + 0.15, p.z + 3.7] })),
      marks: [['36', 0, 3, -30.5, 0], ['09', 30.5, 3, 0, -Math.PI / 2], ['18', 0, 0, 30.5, Math.PI], ['27', -30.5, 0, 0, Math.PI / 2]],
    },
    shaft: {
      name: 'The Shaft', note: 'Small, over a drop',
      build: shaft, edge: [18.4, 28.4],
      teams: [[0, -4, 4].map((x) => ({ x, y: 0.01, z: 23, yaw: 0 })), [0, 4, -4].map((x) => ({ x, y: 0.01, z: -23, yaw: Math.PI }))],
      ffa: [[0, 23, 0], [0, -23, Math.PI], [-12, 14, 0], [12, -14, Math.PI], [13, 22, 0], [-13, -22, Math.PI], [0, 4, 0], [0, -4, Math.PI]].map(([x, z, yaw]) => ({ x, y: 0.01, z, yaw })),
      spawns: [{ x: 0, y: 0.01, z: 23, yaw: 0 }, { x: 0, y: 0.01, z: -23, yaw: Math.PI }],
      lamps: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ light: [a * 13, 7, b * 20], bulb: [a * 15.85, 7, b * 20] })),
      marks: [['A', 0, 0, 18, 0], ['B', 0, 0, -18, Math.PI]],
    },
  };
  function load(name) {
    if (TV.World.map === name) return;
    boxes.length = decor.length = signs.length = 0;
    const m = maps[name];
    m.build({ box, deco, sign });
    Object.assign(TV.World, {
      map: name, spawns: m.spawns || m.teams[0], teams: m.teams, ffa: m.ffa, lamps: m.lamps, marks: m.marks || [], lights: m.lights || [], mood: m.mood || {}, size: m.size || 1,
      edge: [0, 1, 2].map((i) => (m.edge && m.edge[i]) || Infinity),
    });
  }
  // lamps: [x, y, z] for a red beacon with its bulb in the same place, or { light, bulb }
  function add(name, m) {
    maps[name] = { ...m, lamps: m.lamps.map((p) => (Array.isArray(p) ? { light: [p[0], p[1] + 0.1, p[2]], bulb: p } : p)) };
  }

  TV.World = {
    boxes, decor, signs, maps, add, load, move, overlap, rayBox, raycast, canSee, groundBelow, outside,
    entityBox: (e) => ({
      x0: e.pos.x - e.hw, x1: e.pos.x + e.hw, y0: e.pos.y, y1: e.pos.y + e.h, z0: e.pos.z - e.hw, z1: e.pos.z + e.hw,
    }),
    groundSpawns: [
      { x: -4, y: 3, z: -34 }, { x: 4, y: 3, z: -40 }, { x: 36, y: 3, z: -4 }, { x: 40, y: 3, z: 6 },
      { x: 5, y: 0, z: 34 }, { x: -4, y: 0, z: 42 }, { x: -36, y: 0, z: 6 }, { x: -42, y: 0, z: -6 },
      { x: -11, y: 0, z: -13 }, { x: 11, y: 0, z: -14 },
    ],
    perches: RUNWAY_PERCHES,
  };
  load('runway');
})();

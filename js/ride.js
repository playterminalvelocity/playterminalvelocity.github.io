// Last Ride: an amusement park nobody closed properly. One wide path runs the length of it, with a dead carousel in the middle, a big
// wheel on one side and a mirror maze on the other, and a coaster track goes round them all. The left and the right half are the same.
// The ground is open (see world.js) but nearly flat, the round things are drawn by shapes.js, and past the fence the Vigil watches.
(() => {
  const { facing, kit, at, opposite, noise, soft, mix, dice, EAST, NORTH, SOUTH, AMBER, COLD, VIOLET } = TV.Draft, PI = Math.PI;
  const ROOM = [63, 42, 12]; // the fence: straight for this far each way, and the corners are this round
  const out = (x, z) => Math.hypot(Math.max(0, Math.abs(x) - ROOM[0]), Math.max(0, Math.abs(z) - ROOM[1])) - ROOM[2]; // how far past the fence
  const CANAL = -50.7; // a ditch where swan boats used to go

  // ---------- The ground ----------
  // Level places, on the left half: [x0, z0, x1, z1]
  const LEVEL = [[-88, -15.5, 0, 15.5], [-27, -25, 0, 25], [-17, -50, 0, -20], [-18, 18, 0, 56], [-46, -39, -17, -17], [-43, 16, -18, 41], [-72, -42, -54, -23], [-49, -50, 0, -44], [-49, 43, 0, 54], [-49, 12, -43, 50]];
  const level = (x, z) => Math.min(...LEVEL.map(([a, b, c, d]) => Math.hypot(Math.max(0, a - x, x - c), Math.max(0, b - z, z - d))));
  const ditch = (x, z) => soft((3.9 - Math.abs(x - CANAL)) / 2.1) * soft((z + 48) / 4) * soft((-15 - z) / 4);
  function height(x, z) {
    const X = -Math.abs(x), far = out(x, z);
    let h = (noise(X / 12 + 9, z / 12) * 0.95 + noise(X / 5 + 3, z / 5 + 4) * 0.22 + 0.3) * soft(level(X, z) / 6);
    h = mix(h, -1.55, ditch(X, z));
    return h + soft((far + 3) / 14) * 1.3 + Math.max(0, far) * 0.03;
  }
  // Where people walked the grass away
  const worn = (x, z) => soft(1.1 - level(-Math.abs(x), z) / 5 + noise(x / 4, z / 4) * 0.35);

  // ---------- The coaster ----------
  // The left half of the track, by how far along it: from the station (0, 49) round to behind the wheel (0, -47). The other half mirrors it
  const BEND = 8 * PI / 2, LEGS = [38, BEND, 80, BEND, 38], ALL = LEGS.reduce((a, b) => a + b), GAP = [-2.4, 2.4], OVER = 6.2;
  function track(s) {
    const climb = (t, a, b, y0, y1) => mix(y0, y1, soft((t - a) / (b - a)));
    let t = s; if (t <= LEGS[0]) return { x: -t, z: 49, y: climb(t, 12, 36, 2.9, 13), leg: 0 };
    t -= LEGS[0]; if (t <= BEND) { const a = t / 8; return { x: -38 - Math.sin(a) * 8, z: 41 + Math.cos(a) * 8, y: 13, leg: 1, a }; }
    t -= BEND; if (t <= LEGS[2]) return { x: -46, z: 41 - t, y: t < 41 ? climb(t, 3, 27, 13, OVER) : climb(t, 55, 72, OVER, 10), leg: 2 };
    t -= LEGS[2]; if (t <= BEND) { const a = t / 8; return { x: -38 - Math.cos(a) * 8, z: -39 - Math.sin(a) * 8, y: 10, leg: 3, a }; }
    t -= BEND; return { x: -38 + Math.min(38, t), z: -47, y: climb(t, 2, 22, 10, 4.6), leg: 4 };
  }
  const broken = (p) => p.leg === 2 && p.z > GAP[0] && p.z < GAP[1];

  function coaster(k) {
    // To the rules it is a row of boxes, and where it climbs they are steps low enough to run up
    let a = track(0), len = 0;
    for (let s = 0.1; s <= ALL + 0.05; s += 0.1) {
      const p = track(Math.min(s, ALL)); len += 0.1;
      const last = s > ALL - 0.05, bend = p.leg % 2, edge = p.leg !== a.leg || last || broken(p) !== broken(a);
      if (!edge && Math.abs(p.y - a.y) < 0.36 && len < (bend ? 1.8 : 16)) continue;
      if (!broken(a) || !broken(p)) { const w = Math.abs(p.x - a.x), d = Math.abs(p.z - a.z); if (a.leg % 2) k.b((a.x + p.x) / 2, p.y, (a.z + p.z) / 2, 2.3, 0.4, 2.3, null); else k.b((a.x + p.x) / 2, (a.y + p.y) / 2, (a.z + p.z) / 2, w > d ? w : 2.3, 0.4, w > d ? 2.3 : d, null); }
      a = p; len = 0;
    }
    // What you see: planks between two rails, on a thick pipe
    const line = (off, up, t, mat, s0, s1) => { const pts = []; for (let s = s0; s <= s1 + 0.01; s += 1.5) { const p = track(Math.min(s, ALL)), q = track(Math.min(ALL, Math.max(0, s) + 0.05)), o = track(Math.max(0, Math.min(ALL, s) - 0.05)), l = Math.hypot(q.x - o.x, q.z - o.z) || 1; pts.push([p.x + (q.z - o.z) / l * off, p.y + up, p.z - (q.x - o.x) / l * off]); } k.p('wire', 0, 0, 0, { pts, t, mat, n: 5, seg: pts.length * 2 }); };
    const cut = LEGS[0] + BEND + 41; // how far along the middle of the gap is
    for (const [s0, s1] of [[0, cut - 2.4], [cut + 2.4, ALL]]) { for (const o of [-0.8, 0.8]) line(o, 0.13, 0.085, 'rust', s0, s1); line(0, -0.62, 0.2, 'hullred', s0, s1); }
    for (let s = 0.45; s < ALL; s += 0.9) {
      const p = track(s), q = track(Math.min(ALL, s + 0.1)); if (broken(p)) continue;
      const m = (q.y - p.y) / 0.1, tilt = Math.atan(m), o = p.leg % 2 ? { ry: p.leg === 1 ? -(PI - p.a) : p.a - PI / 2 } : p.leg === 2 ? { rx: tilt } : { rz: p.leg ? tilt : -tilt };
      if (p.leg % 2) k.d(p.x, p.y + 0.02, p.z, 0.78, 0.1, 2.1, 'plank', o); else if (p.leg === 2) k.d(p.x, p.y + 0.02, p.z, 2.1, 0.1, 0.78, 'plank', o); else k.d(p.x, p.y + 0.02, p.z, 0.78, 0.1, 2.1, 'plank', o);
      if (Math.round(s / 0.9) % 3 === 0) k.p('wire', 0, 0, 0, { pts: [[p.x, p.y - 0.6, p.z], [p.x, p.y - 0.05, p.z]], t: 0.07, mat: 'rust' });
    }
    // Legs, clear of the path
    const legs = [21, 29, LEGS[0] + BEND / 2, ...[37, 28, 19.5, 12, -12, -20.5, -29, -37].map((z) => LEGS[0] + BEND + 41 - z), ALL - 38 - BEND / 2, ALL - 32, ALL - 23, ALL - 14];
    for (const s of legs) {
      const p = track(s), g = height(p.x, p.z), side = p.leg === 2 ? [1, 0] : [0, 1];
      k.b(p.x, p.y - 0.42, p.z, 0.6, p.y - 0.42 - g + 0.4, 0.6, null); k.p('tube', p.x, (p.y - 0.5 + g) / 2, p.z, { r: 0.28, r1: 0.22, h: p.y - 0.5 - g + 0.3, n: 8, mat: 'rust' }); k.p('tube', p.x, g + 0.1, p.z, { r: 0.75, r1: 0.55, h: 0.5, n: 8, mat: 'concrete' });
      for (const e of [-1, 1]) k.p('wire', 0, 0, 0, { pts: [[p.x + side[0] * e, p.y - 0.12, p.z + side[1] * e], [p.x, p.y - 1.9, p.z]], t: 0.09, mat: 'rust' });
    }
    // Up to it beside the path, where it broke
    k.stairs('z', -1, -48.6, 24.6, 0, OVER, 11.8, 2.2, 'steel', 0.4); k.b(-48.3, OVER, 11.6, 2.8, 0.4, 2.5, 'steel');
    for (const z of [12.6, 10.6]) k.b(-49.4, OVER - 0.4, z, 0.25, OVER, 0.25, 'rust');
  }
  // One car of the train. It looks along +x or +z, up: how far its nose points up. lead: with a face
  function car(k, x, y, z, along, up, lead) {
    const c = Math.cos(up), s = Math.sin(up), put = (u, v, w, l, h, d, mat) => { const X = u * c - v * s, Y = u * s + v * c; if (along === 'x') k.d(x + X, y + Y + h / 2, z + w, l, h, d, mat, { rz: up }); else k.d(x + w, y + Y + h / 2, z + X, d, h, l, mat, { rx: -up }); };
    put(0, 0.42, 0, 2.7, 0.5, 1.5, 'hullred'); for (const w of [-0.74, 0.74]) { put(0, 0.85, w, 2.6, 0.5, 0.1, 'hullred'); put(0, 1.12, w, 2.7, 0.07, 0.14, 'gilt'); }
    for (const u of [-0.95, 0.3]) { put(u, 1.1, 0, 0.16, 0.95, 1.4, 'velvet'); put(u + 0.55, 1.15, 0, 0.06, 0.06, 1.3, 'steel'); }
    for (const u of [-0.8, 0.8]) for (const w of [-0.75, 0.75]) put(u, 0.14, w, 0.42, 0.3, 0.16, 'rubber');
    if (!lead) return;
    const nose = (u, v, w, o) => { const X = u * c - v * s, Y = u * s + v * c; k.p('ball', along === 'x' ? x + X : x + w, y + Y, along === 'x' ? z + w : z + X, o); };
    nose(1.45, 0.8, 0, { w: along === 'x' ? 1.3 : 1.5, h: 1.15, d: along === 'x' ? 1.5 : 1.3, mat: 'hullpale' }); for (const w of [-0.36, 0.36]) { nose(1.93, 0.95, w, { w: 0.34, h: 0.3, d: 0.34, mat: 'rubber', n: 8 }); nose(2.06, 0.95, w, { w: 0.13, h: 0.1, d: 0.13, mat: w > 0 ? 'amber' : 'dim', n: 6 }); }
    for (let i = -2; i <= 2; i++) put(1.98 - Math.abs(i) * 0.08, 0.5, i * 0.2, 0.12, 0.26, 0.15, 'paint'); // teeth
  }

  // ---------- What stands in it ----------
  // Something round, for the rules: three boxes laid over each other
  const disc = (k, x, z, r, top, h) => { for (const [a, b] of [[0.96, 0.4], [0.74, 0.74], [0.4, 0.96]]) k.b(x, top, z, r * 2 * a, h, r * 2 * b, null); };
  const hang = (a, b, sag, n = 6) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [mix(a[0], b[0], t), mix(a[1], b[1], t) - sag * 4 * t * (1 - t), mix(a[2], b[2], t)]; });
  // A string of bulbs. Most are dead
  function bulbs(k, R, a, b, sag, every = 1.5) {
    const pts = hang(a, b, sag, 8); k.p('wire', 0, 0, 0, { pts, t: 0.025, mat: 'rubber', n: 3 });
    const n = Math.round(Math.hypot(a[0] - b[0], a[2] - b[2]) / every); for (const [x, y, z] of hang(a, b, sag, n).slice(1, -1)) k.d(x, y - 0.02, z, 0.13, 0.17, 0.13, R() < 0.42 ? 'amber' : 'dim');
  }

  function horse(k, x, y, z, turn, tone, whole) {
    const c = Math.cos(turn), s = Math.sin(turn), put = (kind, u, v, w, o) => k.p(kind, x + u * c + w * s, y + v, z - u * s + w * c, { ry: turn, mat: tone, ...o });
    put('ball', 0, 1.15, 0, { w: 1.35, h: 0.6, d: 0.48, n: 10 });
    for (const [u, w, lean] of [[0.45, 0.13, 0.75], [0.42, -0.13, 0.35], [-0.45, 0.13, -0.6], [-0.48, -0.13, -0.3]]) { put('tube', u + lean * 0.22, 0.78, w, { r: 0.045, r1: 0.085, h: 0.6, n: 5, rz: lean }); put('tube', u + lean * 0.3, 0.38, w, { r: 0.06, r1: 0.045, h: 0.42, n: 5, rz: -lean * 0.5 }); }
    put('wire', 0, 0, 0, { pts: [[-0.6, 1.25, 0], [-0.85, 1.15, 0], [-0.95, 0.75, 0]], t: 0.06, mat: 'rubber' });
    put('tube', 0.6, 1.5, 0, { r: 0.2, r1: 0.12, h: 0.7, n: 7, rz: -0.55 });
    if (whole) { put('ball', 0.92, 1.76, 0, { w: 0.56, h: 0.25, d: 0.21, n: 8, rz: -0.6 }); put('ball', 0.55, 1.62, 0, { w: 0.14, h: 0.7, d: 0.1, n: 6, rz: -0.55, mat: 'rubber' }); for (const w of [-0.06, 0.06]) put('tube', 0.78, 1.98, w, { r: 0.035, r1: 0, h: 0.16, n: 4 }); }
    put('ball', -0.02, 1.4, 0, { w: 0.5, h: 0.22, d: 0.5, n: 8, mat: 'velvet' });
  }

  function carousel(k, R) {
    k.p('tube', 0, 0.2, 0, { r: 9.2, r1: 9, h: 0.6, n: 36, mat: 'boards' }); k.p('ring', 0, 0.46, 0, { r: 9.05, t: 0.09, n: 48, rx: PI / 2, mat: 'gilt' }); disc(k, 0, 0, 9, 0.5, 0.7);
    k.p('tube', 0, 3, 0, { r: 2.4, h: 5, n: 10, mat: 'mirror' }); for (const y of [0.7, 2.9, 5.2]) k.p('ring', 0, y, 0, { r: 2.42, t: 0.13, n: 10, rx: PI / 2, mat: 'gilt' }); k.b(0, 5.5, 0, 4.2, 5, 4.2, null);
    // The roof, and a rim of pictures and bulbs under it
    const top = 5.6, r = 9.9; k.p('tube', 0, top + 1.6, 0, { r, r1: 0.7, h: 3.2, n: 24, mat: 'tent' }); k.p('tube', 0, top - 0.05, 0, { r: r - 0.1, h: 0.12, n: 24, mat: 'dark' });
    k.p('tube', 0, top - 0.25, 0, { r: r + 0.05, h: 0.9, n: 24, mat: 'velvet', open: true }); for (const y of [top + 0.18, top - 0.7]) k.p('ring', 0, y, 0, { r: r + 0.06, t: 0.07, n: 24, rx: PI / 2, mat: 'gilt' });
    for (let i = 0; i < 48; i++) { const a = i / 48 * PI * 2; k.d(Math.cos(a) * (r + 0.12), top - 0.1, Math.sin(a) * (r + 0.12), 0.16, 0.16, 0.16, i % 24 < 9 || R() < 0.15 ? 'amber' : 'dim'); }
    for (let i = 0; i < 7; i++) disc(k, 0, 0, r - i * 1.32, top + 0.35 + i * 0.44, 0.6); k.p('ball', 0, 9.2, 0, { w: 1, h: 1, d: 1, mat: 'gilt' }); k.p('tube', 0, 10.4, 0, { r: 0.09, r1: 0.02, h: 2, n: 6, mat: 'gilt' }); k.b(0, 9.7, 0, 1.4, 1.4, 1.4, null);
    for (let i = 0; i < 12; i++) {
      const a = (i + 0.5) / 12 * PI * 2, x = Math.cos(a) * 6.5, z = Math.sin(a) * 6.5, up = [0, 0.35, 0.15][i % 3]; k.p('tube', x, 3, z, { r: 0.05, h: 5.1, n: 6, mat: 'brass' });
      if (i === 3 || i === 8) continue; // these two were stolen
      horse(k, x, 0.45 + up, z, PI / 2 - a + PI, ['hullpale', 'dark', 'hullpale', 'rust'][i % 4], i !== 5); k.b(x, 1.95 + up, z, 1.05, 0.95, 1.05, null);
    }
  }

  const WHEEL = { y: 18.8, z: -35, r: 15 };
  function wheel(k, R) {
    const { y, z, r } = WHEEL, on = (a, q = r) => [Math.cos(a) * q, y + Math.sin(a) * q];
    for (const s of [-1.25, 1.25]) {
      k.p('ring', 0, y, z + s, { r, t: 0.17, n: 72, mat: 'rust' }); k.p('ring', 0, y, z + s, { r: 11, t: 0.09, n: 60, mat: 'rust' }); k.p('ring', 0, y, z + s, { r: 1.7, t: 0.14, n: 20, mat: 'rust' });
      for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; k.p('wire', 0, 0, 0, { pts: [[...on(a + (i % 2 ? 0.7 : -0.7), 1.6), z + s * 0.9], [...on(a), z + s]], t: 0.05, mat: 'rust', n: 4 }); }
    }
    for (let i = 0; i < 48; i++) { const a = (i + 0.5) / 48 * PI * 2, [X, Y] = on(a); k.d(X, Y + 0.07, z, 0.14, 0.14, 2.5, 'rust'); for (const s of [-1, 1]) k.d(X * 1.012, Y + 0.1, z + s * 1.45, 0.17, 0.17, 0.17, i > 4 && i < 22 || R() < 0.12 ? 'amber' : 'dim'); }
    for (let i = 0; i < 36; i++) { const [X, Y] = on((i + 0.5) / 36 * PI * 2); k.b(X, Y + 0.35, z, 0.7, 0.7, 2.7, null); } // catches a hook
    // Cabins you can stand in, or on
    for (let i = 0; i < 12; i++) if (i !== 8) cabin(k, ...on(i / 12 * PI * 2), z, ['hullred', 'container2', 'gilt', 'hullpale'][i % 4]);
    k.b(-10.6, 1.3, -24.4, 2.3, 1.3, 2.3, null); k.p('tube', -10.6, 0.65, -24.4, { r: 1.25, r1: 1.4, h: 1.35, n: 8, mat: 'hullred' }); k.p('tube', -10.6, 1.34, -24.4, { r: 1.33, h: 0.04, n: 8, mat: 'rubber' }); k.p('tube', -8.2, 0.55, -22.6, { r: 1.7, r1: 0.12, h: 0.75, n: 8, mat: 'tent', rz: -2.2, ry: 0.5 }); // and the one that came down
    // The axle, and four legs
    k.p('tube', 0, y, z, { r: 0.75, h: 8.4, n: 12, rx: PI / 2, mat: 'hullred' }); k.b(0, y + 0.75, z, 1.5, 1.5, 8.4, null);
    for (const s of [-1, 1]) for (const e of [-1, 1]) {
      k.p('wire', 0, 0, 0, { pts: [[0, y, z + s * 3.6], [e * 9, -0.3, z + s * 4]], t: 0.34, mat: 'hullred', n: 8 }); k.p('tube', e * 9, 0.2, z + s * 4, { r: 1.1, r1: 0.9, h: 0.8, n: 8, mat: 'concrete' });
      for (let i = 0; i < 8; i++) k.b(e * (i + 0.5) / 8 * 9, y * (1 - i / 8), z + s * (3.6 + i * 0.05), 1.25, y / 8, 0.7, null);
    }
    for (const s of [-1, 1]) k.p('wire', 0, 0, 0, { pts: [[-4.5, y / 2, z + s * 3.8], [4.5, y / 2, z + s * 3.8]], t: 0.16, mat: 'rust' });
    // Where they got on, and the hut with the brake
    k.b(0, 0.5, z + 6.4, 11, 0.9, 4, 'boards'); k.b(-7.6, 2.8, z + 6.6, 2.4, 3.2, 2.4, 'container2'); k.b(-7.6, 3, z + 6.6, 2.9, 0.2, 2.9, 'dark'); k.d(-7.6, 2.2, z + 7.82, 1.6, 0.9, 0.05, 'amber');
    k.b(4.2, 1.5, z + 8.2, 2.6, 1, 0.12, 'steel'); k.s('ONE MORE TURN', 0, 5.2, z + 5.1, 0, 1.1, 'amber'); k.p('wire', 0, 0, 0, { pts: [[-6.6, 5.9, z + 5], [6.6, 5.9, z + 5]], t: 0.06, mat: 'steel' }); for (const x of [-6.6, 6.6]) k.p('tube', x, 3, z + 5, { r: 0.09, h: 6, n: 6, mat: 'steel' });
  }
  function cabin(k, x, y, z, mat) {
    k.p('wire', 0, 0, 0, { pts: [[x, y, z - 1.2], [x, y, z + 1.2]], t: 0.12, mat: 'steel' });
    k.p('tube', x, y - 0.35, z, { r: 1.55, r1: 0.25, h: 0.6, n: 8, mat }); k.p('tube', x, y - 2.45, z, { r: 1.05, r1: 1.35, h: 1, n: 8, mat }); k.p('tube', x, y - 2.42, z, { r: 1.2, h: 0.08, n: 8, mat: 'dark' });
    for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * PI * 2; k.p('tube', x + Math.cos(a) * 1.2, y - 1.3, z + Math.sin(a) * 1.2, { r: 0.045, h: 1.6, n: 5, mat: 'steel' }); }
    k.b(x, y - 0.35, z, 2.5, 0.3, 2.5, null); k.b(x, y - 2.38, z, 2.2, 0.6, 2.2, null);
  }

  // The maze: [the wall's axis, where it is on the other one, from, to]. The right half mirrors the left
  const M = { x: 15, z0: 21, z1: 41, y: 3.7 }, MIRRORS = [['x', 25, -11, -4], ['z', -11, 25, 30], ['z', -7, 29, 37], ['x', 37, -7, -2.6], ['z', -11, 34, 41], ['z', -3.6, 25, 29.5], ['x', 33.4, -4, 0]];
  function maze(k, one) {
    const Y = M.y, frame = (axis, at_, a, b) => { k.wall(axis, at_, a, b, 0, Y - 0.35, 'mirror', [], 0.16); for (const p of [a, b]) if (axis === 'x') k.b(p, Y - 0.3, at_, 0.24, Y, 0.26, 'gilt'); else k.b(at_, Y - 0.3, p, 0.26, Y, 0.24, 'gilt'); };
    for (const w of MIRRORS) frame(...w);
    k.wall('x', M.z0, -M.x, 0, 0, Y, 'container2', [[0, 5.4, 0, 3.3]], 0.4); k.wall('x', M.z1, -M.x, 0, 0, Y, 'container2', [[-9, 3.4, 0, 2.9]], 0.4); k.wall('z', -M.x, M.z0, M.z1, 0, Y, 'container2', [[31.6, 4.2, 0, 2.9]], 0.4);
    k.slab(-M.x - 0.2, M.z0 - 0.2, 0, M.z1 + 0.2, Y + 0.3, 0.3, 'dark', [[-10.6, 26, -7.4, 32.4], [-6.4, 38, 0, 40.4], [-3.2, 25.6, 0, 32.6]]); // open to the sky here and there
    for (const x of [-13, -5.4]) k.d(x, Y - 0.02, 35, 0.16, 0.06, 3, x < -10 ? 'violet' : 'cold'); k.d(-9, Y - 0.02, 23, 3, 0.06, 0.16, 'violet');
    k.s(k.fx > 0 ? 'MIRROR MAZE' : 'NO WAY BACK', k.fx > 0 ? -10 : -10, 4.9, M.z0 - 0.3, PI, 1.1, 'violet'); k.b(-10, 5.5, M.z0, 9.4, 1.5, 0.2, 'dark');
    k.b(-17.2, 1.3, 37.6, 2, 1.3, 2, 'wood'); k.b(-16.4, 2.6, 40, 1.8, 2.6, 1.8, 'wood'); // a way up to the roof
    if (!one) return;
    // The face you walk in through
    const z = M.z0 - 0.35, face = (kind, x, y, zz, o) => k.p(kind, x, y, z + zz, o);
    face('tube', 0, 7.6, 0, { r: 4.4, h: 0.6, n: 32, rx: PI / 2, mat: 'hullpale' }); k.b(0, 12, z, 4.6, 8.4, 0.6, null); k.b(0, 10.4, z, 8, 5.6, 0.6, null);
    for (const e of [-1, 1]) {
      face('ball', e * 1.65, 8.7, -0.28, { w: 1.7, h: 2, d: 0.5, mat: 'rubber' }); face('ball', e * 1.6, 8.5, -0.52, { w: 0.42, h: 0.42, d: 0.2, mat: e < 0 ? 'amber' : 'dim', n: 8 }); face('ball', e * 2.7, 6.6, -0.26, { w: 1.4, h: 1.4, d: 0.3, mat: 'stripe' });
      for (const [x, y, r] of [[4.3, 9.6, 2.2], [4.9, 8, 1.9], [3.6, 11, 1.8]]) face('ball', e * x, y, 0.1, { w: r, h: r, d: 1, mat: 'rust', n: 9 }); k.d(e * 1.7, 10.35, z - 0.36, 1.5, 0.2, 0.1, 'rubber', { rz: e * -0.35 });
      k.b(e * 2.85, 3.4, z - 0.1, 0.4, 3.4, 0.7, 'stripe');
    }
    face('ball', 0, 7.2, -0.6, { w: 1.3, h: 1.3, d: 1.2, mat: 'stripe' }); face('tube', -1.6, 12.7, 0, { r: 1.3, r1: 0.1, h: 2.6, n: 12, rz: 0.3, mat: 'tent' }); face('ball', -2, 14, 0, { w: 0.6, h: 0.6, d: 0.6, mat: 'gilt' });
    k.b(0, 3.9, z - 0.1, 6.1, 0.55, 0.7, 'stripe'); for (let i = 0; i < 9; i++) k.p('tube', -2.2 + i * 0.55, 3.05 + (i % 3 === 1 ? 0.08 : 0), z - 0.1, { r: 0.05, r1: 0.25, h: 0.7, n: 6, mat: 'paint' }); // teeth
  }

  function tent(k, name) {
    const X = -31, Z = 28.6, r = 11.2, low = 4.5, tall = 11.8;
    k.p('tube', X, (low + tall) / 2, Z, { r: r + 0.7, r1: 0.5, h: tall - low, n: 24, open: true, mat: 'tent' }); k.p('tube', X, low - 0.35, Z, { r: r + 0.75, h: 0.8, n: 24, open: true, mat: 'velvet2' }); k.p('ring', X, low, Z, { r: r + 0.72, t: 0.08, n: 24, rx: PI / 2, mat: 'gilt' });
    for (let i = 0; i < 9; i++) disc(k, X, Z, (r + 0.6) * (1 - i / 9) + 0.2, low + (i + 0.6) * (tall - low) / 9, 0.5);
    k.p('tube', X, tall / 2 + 0.6, Z, { r: 0.2, h: tall + 1.2, n: 8, mat: 'wood' }); k.b(X, tall, Z, 0.4, tall, 0.4, null); k.p('ball', X, tall + 1.3, Z, { w: 0.6, h: 0.6, d: 0.6, mat: 'gilt' });
    for (let i = 0; i < 12; i++) {
      const a = (i + 0.5) / 12 * PI * 2, x = X + Math.cos(a) * (r - 0.1), z = Z + Math.sin(a) * (r - 0.1); k.p('tube', x, low / 2, z, { r: 0.1, h: low, n: 6, mat: 'wood' }); k.b(x, low, z, 0.2, low, 0.2, null);
      k.p('wire', 0, 0, 0, { pts: [[x, low, z], [X + Math.cos(a) * (r + 3), 0, Z + Math.sin(a) * (r + 3)]], t: 0.025, mat: 'rubber', n: 3 });
    }
    // Canvas still up between some of the posts
    for (const i of [1, 2, 5, 7, 10]) { const a = i / 12 * PI * 2, x = X + Math.cos(a) * (r - 0.4), z = Z + Math.sin(a) * (r - 0.4); k.d(x, low, z, 0.06, low, 5.8, 'tent', { ry: -a }); for (const t of [-2, 0, 2]) k.b(x - Math.sin(a) * t, low, z + Math.cos(a) * t, Math.max(0.3, Math.abs(Math.sin(a)) * 2), low, Math.max(0.3, Math.abs(Math.cos(a)) * 2), null); }
    // The ring, with a cannon somebody was fired from, and two stands
    k.p('tube', X, 0.25, Z, { r: 3.6, r1: 3.5, h: 0.6, n: 24, mat: 'boards' }); disc(k, X, Z, 3.5, 0.5, 0.6); k.p('ring', X, 0.5, Z, { r: 3.5, t: 0.09, n: 24, rx: PI / 2, mat: 'gilt' });
    k.p('tube', X + 1.7, 2.3, Z + 0.6, { r: 0.85, r1: 0.6, h: 4.2, n: 12, rz: -0.95, mat: 'hullred' }); k.p('ring', X + 3.35, 3.5, Z + 0.6, { r: 0.62, t: 0.12, n: 14, ry: PI / 2, rx: 0, mat: 'gilt' }); for (const e of [-1, 1]) k.p('ring', X + 1.2, 1.35, Z + 0.6 + e * 0.95, { r: 0.8, t: 0.12, n: 16, mat: 'wood' });
    k.b(X + 1.3, 2.3, Z + 0.6, 2.6, 2.2, 1.8, null); k.b(X + 2.7, 3.7, Z + 0.6, 1.4, 1.8, 1.4, null);
    for (const e of [-1, 1]) for (let i = 0; i < 3; i++) k.b(X - 3.2, 0.5 + i * 0.5, Z + e * (6.8 + i * 1), 7.6 - i, 0.5 + i * 0.5, 1, 'wood');
    k.s(name, X, low + 0.95, Z - r - 0.95, PI, 1.2, 'amber'); k.b(X, low + 1.7, Z - r - 0.8, 9.6, 1.6, 0.16, 'dark');
  }

  function rink(k, name, R) {
    const [x0, z0, x1, z1] = [-43, -36.6, -19, -19.4], X = (x0 + x1) / 2, Z = (z0 + z1) / 2;
    k.slab(x0, z0, x1, z1, 0.14, 0.5, 'dark');
    for (const z of [z0, z1]) k.wall('x', z, x0, x1, 0, 0.95, 'stripe', [[X, 5, 0, 2]], 0.4); for (const x of [x0, x1]) k.wall('z', x, z0, z1, 0, 0.95, 'stripe', [[Z, 4.4, 0, 2]], 0.4);
    for (const x of [x0 + 0.4, X - 4, X + 4, x1 - 0.4]) for (const z of [z0 + 0.4, z1 - 0.4]) { k.p('tube', x, 2.7, z, { r: 0.2, h: 5.4, n: 8, mat: 'steel' }); k.b(x, 5.4, z, 0.36, 5.4, 0.36, null); }
    k.slab(x0 - 0.8, z0 - 0.8, x1 + 0.8, z1 + 0.8, 5.7, 0.35, 'dark', [[X - 7.4, Z - 4.6, X + 7.4, Z + 4.6]]);
    for (let i = 0; i < 7; i++) k.d(X - 7.4 + i * 2.46, 5.5, Z, 0.07, 0.07, 9.2, 'steel'); for (let i = 0; i < 4; i++) k.d(X, 5.5, Z - 4.6 + i * 3.06, 14.8, 0.07, 0.07, 'steel'); // the wire net they took their power from
    const tones = ['hullred', 'container2', 'gilt', 'hullpale'];
    [[-40, -33.8, 0.4], [-36.4, -27, 2], [-39.6, -23, 1.2], [-31, -32.6, 2.8], [-29.4, -24, 0.2], [-25, -29, 1.7], [-21.8, -33.6, 0.9], [-22.4, -22.6, 2.4]].forEach(([x, z, a], i) => {
      const c = Math.cos(a), s = Math.sin(a), on = (u, w) => [x + u * c + w * s, z - u * s + w * c], q = on(-0.75, 0), f = on(0.35, 0);
      k.p('ball', x, 0.55, z, { w: 2.2, h: 0.95, d: 1.5, ry: a, mat: tones[i % 4] }); k.p('tube', x, 0.36, z, { r: 1.08, h: 0.32, n: 14, mat: 'rubber' }); k.d(q[0], 1.45, q[1], 0.2, 0.8, 1.1, 'velvet', { ry: a }); k.p('ring', f[0], 1.12, f[1], { r: 0.2, t: 0.03, n: 10, ry: a + PI / 2, rx: 0.5, mat: 'rubber' });
      k.p('tube', q[0], R() < 0.4 ? 1.9 : 2.9, q[1], { r: 0.03, h: R() < 0.4 ? 2.4 : 5, n: 4, mat: 'steel' }); k.b(x, 1.05, z, 1.75, 0.95, 1.75, null);
    });
    k.s(name, X, 6.5, z1 + 1.02, 0, 1.4, 'cold'); k.b(X, 7.2, z1 + 0.8, 8.4, 1.6, 0.16, 'dark');
  }

  function cups(k) {
    const X = -63, Z = -32.4;
    k.p('tube', X, 0.05, Z, { r: 8.8, r1: 8.6, h: 0.6, n: 32, mat: 'boards' }); disc(k, X, Z, 8.6, 0.34, 0.8); k.p('ring', X, 0.34, Z, { r: 8.6, t: 0.08, n: 40, rx: PI / 2, mat: 'gilt' });
    for (let i = 0; i < 6; i++) {
      const a = (i + 0.25) / 6 * PI * 2, x = X + Math.cos(a) * 5.9, z = Z + Math.sin(a) * 5.9, over = i === 1, y = 0.34, mat = ['hullpale', 'container2', 'hullpale', 'hullred'][i % 4];
      k.p('tube', x, y + 0.03, z, { r: 1.75, r1: 1.85, h: 0.1, n: 18, mat: 'paint' }); k.b(x, y + 1.25, z, 2.5, 1.3, 2.5, null);
      if (over) { k.p('tube', x, y + 1.1, z, { r: 1, r1: 1.55, h: 1.25, n: 16, rz: 1.35, ry: 0.6, mat }); continue; }
      k.p('tube', x, y + 0.68, z, { r: 0.95, r1: 1.5, h: 1.2, n: 18, mat }); k.p('ring', x, y + 1.28, z, { r: 1.49, t: 0.05, n: 22, rx: PI / 2, mat: 'gilt' }); k.p('tube', x, y + 1.18, z, { r: 1.4, h: 0.06, n: 18, mat: 'rubber' }); k.p('ring', x + Math.cos(a) * 1.5, y + 0.75, z + Math.sin(a) * 1.5, { r: 0.36, t: 0.08, n: 12, ry: -a, mat });
    }
    k.p('ball', X, 1.75, Z, { w: 3.6, h: 2.8, d: 3.6, n: 18, m: 12, mat: 'hullpale' }); k.p('tube', X, 3.2, Z, { r: 1, r1: 0.7, h: 0.3, n: 16, mat: 'gilt' }); k.p('ball', X, 3.5, Z, { w: 0.5, h: 0.5, d: 0.5, mat: 'gilt' }); k.b(X, 3.3, Z, 3, 3.2, 3, null); // the pot
    k.p('wire', 0, 0, 0, { pts: [[X + 1.5, 1.4, Z], [X + 2.3, 1.7, Z], [X + 2.7, 2.6, Z]], t: 0.22, mat: 'hullpale', n: 8 }); k.p('ring', X - 1.9, 1.9, Z, { r: 0.75, t: 0.12, n: 16, mat: 'hullpale' });
  }

  function stall(k, x, z, dir, name, tone, R) { // dir: 1 looks towards +z
    const g = 0, D = (v) => z + v * dir, w = 6.4;
    k.b(x, 1.08, D(1.7), w, 1.1, 0.5, 'plank'); k.d(x, 1.14, D(1.75), w + 0.2, 0.07, 0.75, 'wood');
    k.wall('x', D(-1.7), x - w / 2, x + w / 2, g, 3.1, 'plank', [[x + w / 2 - 1.3, 1.9, 0, 2.5]], 0.2); for (const e of [-1, 1]) k.b(x + e * (w / 2 - 0.1), 3.1, z, 0.2, 3.1, 3.6, 'plank');
    k.b(x, 3.35, D(0), w + 0.5, 0.26, 4.2, 'dark'); k.d(x, 3.28, D(2.75), w + 0.4, 0.07, 1.7, 'tent', { rx: dir * 0.42 });
    k.b(x, 4.6, D(1.9), w, 1.25, 0.14, 'dark'); k.s(name, x, 3.98, D(2) + dir * 0.02, dir > 0 ? 0 : PI, 0.95, tone);
    for (const y of [1.5, 2.2]) { k.d(x - 1, y, D(-1.4), w - 2.6, 0.06, 0.45, 'wood'); for (let i = 0; i < 6; i++) if (R() < 0.6) k.p('ball', x - 2.5 + i * 0.6, y + 0.2, D(-1.4), { w: 0.36, h: 0.42, d: 0.34, n: 7, m: 5, mat: ['velvet', 'hullpale', 'container2', 'gilt'][Math.floor(R() * 4)] }); } // prizes nobody won
    if (R() < 0.6) k.d(x, 3.06, D(1.2), 2.2, 0.05, 0.12, 'amber');
  }

  function build(raw) {
    const R = dice(77), one = kit(raw), g = height;
    carousel(one, R); wheel(one, R);
    // The station: a platform under a roof, with the train still waiting
    one.b(0, 2.6, 45.6, 28, 3, 3.4, 'boards'); one.b(0, 7, 47, 26, 0.35, 8.6, 'dark'); one.d(0, 7.08, 47, 26.3, 0.2, 8.9, 'hullred'); one.d(0, 7.12, 47, 25.6, 0.12, 8.2, 'dark'); for (const x of [-12, -4, 4, 12]) { one.b(x, 6.7, 44.2, 0.3, 6.7, 0.3, 'wood'); one.b(x, 6.7, 50.8, 0.3, 6.7, 0.3, 'wood'); }
    one.s('LAST RIDE BOARDS HERE', 0, 6, 42.75, PI, 0.95, 'cold'); one.b(0, 6.6, 42.9, 15.4, 1.2, 0.14, 'dark'); one.d(0, 6.6, 46, 9, 0.07, 0.16, 'mains');
    for (let i = 0; i < 3; i++) { car(one, 3.2 - i * 3.2, 2.95, 49, 'x', 0, !i); one.b(3.2 - i * 3.2, 4.1, 49, 2.8, 1.1, 1.7, null); }
    let half = 0;
    facing(raw, (k) => {
      const left = !half++, r = dice(left ? 5 : 11);
      coaster(k); maze(k, left); tent(k, left ? 'THE BIG GOODBYE' : 'SHOW IS OVER'); rink(k, left ? 'BUMP' : 'CRASH', r); cups(k);
      k.stairs('x', 1, -19.8, 45.6, 0, 2.6, 5.8, 3.2, 'boards');
      // The train that didn't make it: hanging off the end of the track
      const z = GAP[1]; car(k, -46, OVER + 0.05, z + 5.2, 'z', 0, false); k.b(-46, OVER + 1.2, z + 5.2, 1.7, 1.1, 2.7, null);
      if (left) { car(k, -46, OVER - 0.1, z + 1.9, 'z', 0.32, false); car(k, -46.1, OVER - 2.3, z + 0.35, 'z', 1.42, true); k.b(-46, OVER + 1.2, z + 1.9, 1.7, 1.4, 2.4, null); k.b(-46, OVER - 0.7, z + 0.2, 1.7, 3.2, 1.6, null); } // its nose is up: it slid back off
      for (const e of [-1, 1]) for (const o of [-0.8, 0.8]) k.p('wire', 0, 0, 0, { pts: [[-46 + o, OVER + 0.13, e * 2.4], [-46 + o * 1.1, OVER, e * 1.6], [-46 + o * 1.5, OVER - 0.7 - (o > 0 ? 0.4 : 0), e * 1]], t: 0.085, mat: 'rust' }); // torn rails
      // The path: paving, edged with stone
      k.b(-43.5, 0.05, 0, 63, 0.5, 18.8, 'concrete'); k.b(-6, 0.05, 0, 12, 0.5, 30, 'concrete'); for (const s of [-1, 1]) k.b(-43.5, 0.13, s * 9.5, 63, 0.4, 0.3, 'stone');
      k.b(-6, 0.05, -19.6, 6, 0.5, 9.2, 'concrete'); k.b(-3, 0.05, 18, 6, 0.5, 6, 'concrete');
      // Stalls down both sides
      const names = left ? ['RING TOSS', 'NO PRIZES', 'BAD LUCK', 'DUCK SHOOT', 'SWEET TOOTH', 'GUESS WHEN', 'LAST CHANCE', 'HOT DOGS'] : ['HOOK A FISH', 'TRY AGAIN', 'STRONG MAN', 'YOU LOSE', 'POP CORN', 'FORTUNES', 'ALL MUST GO', 'COLD ONES'], tones = ['red', 'cold', 'amber', 'violet'];
      [-61.8, -53.2, -36.4, -27].forEach((x, i) => { stall(k, x, -12.6, 1, names[i], tones[i], r); stall(k, x, 12.6, -1, names[i + 4], tones[(i + 2) % 4], r); });
      // The gate
      for (const s of [-1, 1]) { k.b(-73.6, 8.6, s * 10.2, 3, 9, 3, 'container'); k.p('tube', -73.6, 10.6, s * 10.2, { r: 2.5, r1: 0.1, h: 4, n: 8, ry: PI / 8, mat: 'tent' }); k.p('ball', -73.6, 12.7, s * 10.2, { w: 0.5, h: 0.5, d: 0.5, mat: 'gilt' }); k.b(-73.6, 10, s * 10.2, 2.6, 1.4, 2.6, null); }
      k.b(-73.6, 8.3, 0, 0.7, 2.5, 17.4, 'dark'); for (const e of [-1, 1]) for (const [word, z] of [['LAST', 3.5], ['RIDE', -3.5]]) k.s(word, -73.6 + e * 0.4, 7.05, z * e * k.fx, e * PI / 2, 2.1, e > 0 ? 'amber' : 'dead'); for (let i = 0; i < 24; i++) k.d(-73.2, i % 2 ? 8.36 : 5.95, -8 + i * 0.7, 0.14, 0.16, 0.16, r() < 0.55 ? 'amber' : 'dim');
      for (const s of [-1, 1]) { k.b(-65, 2.9, s * 5.4, 2.4, 3, 2.4, 'hullred'); k.p('tube', -65, 3.6, s * 5.4, { r: 2.1, r1: 0.1, h: 1.4, n: 4, ry: PI / 4, mat: 'tent' }); k.b(-65, 3.2, s * 5.4, 2.8, 0.3, 2.8, 'dark'); k.d(-66.22, 2.1, s * 5.4, 0.05, 0.6, 1.3, 'paneA'); k.b(-65, 1.05, s * 2.4, 0.3, 1.05, 2.6, 'steel'); }
      // Their mascot. The head came off
      k.b(-56, 1.1, 0, 3.2, 1.4, 3.2, 'stone'); k.b(-56, 5.6, 0, 1.6, 4.5, 1.6, null); for (const s of [-1, 1]) { k.p('tube', -56, 1.8, s * 0.45, { r: 0.34, r1: 0.3, h: 1.5, n: 8, mat: 'dark' }); k.p('ball', -55.75, 1.25, s * 0.5, { w: 1.2, h: 0.5, d: 0.6, mat: 'rubber' }); }
      k.p('ball', -56, 3.7, 0, { w: 1.9, h: 2.7, d: 2.1, n: 14, m: 10, mat: 'gilt' }); k.p('tube', -56, 5.05, 0, { r: 1, r1: 0.7, h: 0.35, n: 14, mat: 'velvet' }); k.p('tube', -56, 5.3, 0, { r: 0.26, r1: 0.2, h: 0.5, n: 7, mat: 'dark' });
      k.p('wire', 0, 0, 0, { pts: [[-56, 4.4, 0.8], [-55.7, 5.2, 1.7], [-55.5, 6.4, 1.8]], t: 0.26, mat: 'gilt', n: 8 }); k.p('ball', -55.5, 6.6, 1.8, { w: 0.8, h: 0.8, d: 0.8, mat: 'velvet' }); k.p('wire', 0, 0, 0, { pts: [[-56, 4.4, -0.8], [-55.6, 3.6, -1.6], [-55.2, 2.9, -1.4]], t: 0.26, mat: 'gilt', n: 8 }); k.p('ball', -55.1, 2.8, -1.3, { w: 0.8, h: 0.8, d: 0.8, mat: 'velvet' });
      k.p('ball', -52, 1.15, 4.2, { w: 2.7, h: 2.6, d: 2.7, n: 18, m: 12, mat: 'hullpale' }); k.b(-52, 2.2, 4.2, 2.1, 2.4, 2.1, null); for (const s of [-0.55, 0.55]) { k.p('ball', -52 + s, 1.6, 3, { w: 0.62, h: 0.8, d: 0.4, n: 9, mat: 'rubber' }); } k.p('wire', 0, 0, 0, { pts: [[-52.85, 0.95, 3.15], [-52, 0.6, 2.86], [-51.15, 0.95, 3.15]], t: 0.09, mat: 'rubber' }); k.p('ball', -52, 1.2, 2.86, { w: 0.4, h: 0.4, d: 0.4, mat: 'stripe', n: 8 }); k.p('tube', -51.2, 2.6, 4.7, { r: 0.75, r1: 0.05, h: 1.5, n: 10, rz: -0.5, rx: 0.3, mat: 'tent' });
      // On the path and round the carousel: carts, benches, planters
      const cart = (x, z, tone) => { k.b(x, 1.25, z, 2.3, 1, 1.3, tone); k.d(x, 1.32, z, 2.5, 0.08, 1.5, 'gilt'); for (const a of [-1, 1]) { k.d(x + a, 2.6, z, 0.07, 1.3, 0.07, 'brass'); k.p('ring', x + a * 0.6, 0.45, z - 0.72, { r: 0.42, t: 0.05, n: 14, mat: 'wood' }); k.p('ring', x + a * 0.6, 0.45, z + 0.72, { r: 0.42, t: 0.05, n: 14, mat: 'wood' }); } k.p('tube', x, 2.8, z, { r: 1.55, r1: 0.1, h: 0.6, n: 8, mat: 'tent' }); };
      const bench = (x, z, flat) => { k.b(x, 0.6, z, flat ? 3 : 0.8, 0.6, flat ? 0.8 : 3, 'wood'); k.b(x + (flat ? 0 : 0.34), 1.15, z + (flat ? 0.34 : 0), flat ? 3 : 0.12, 0.6, flat ? 0.12 : 3, 'wood'); };
      const tub = (x, z, s = 1.8) => { k.b(x, 0.95, z, s, 1, s, 'stone'); k.d(x, 0.97, z, s - 0.3, 0.05, s - 0.3, 'rubber'); for (let i = 0; i < 5; i++) { const a = r() * 6.3, b = 0.3 + r() * 0.5; k.p('wire', 0, 0, 0, { pts: [[x, 0.9, z], [x + Math.cos(a) * b * 0.4, 1.5, z + Math.sin(a) * b * 0.4], [x + Math.cos(a) * b, 1.8 + r() * 0.7, z + Math.sin(a) * b]], t: 0.03, mat: 'rubber', n: 4 }); } };
      cart(-39.6, -4.6, 'hullred'); cart(-25, 5, 'container2'); bench(-33, 0.6, true); bench(-19, -7.4, true); bench(-60.4, 7, true); bench(-70.4, -7.4, false); tub(-13.6, 0); tub(-10.4, 10.6); tub(-10.4, -10.6); tub(-31, 7.6); tub(-43.4, 5.6, 1.6); tub(-60.6, -6.4, 1.6);
      // Lamp posts, and strings of bulbs over the path
      for (const [x, z, on] of [[-57.5, -8.6, 1], [-57.5, 8.6, 0], [-40.6, 8.6, 1], [-31.8, -8.6, 0], [-20, 9.4, 1], [-17, -14.6, 1], [-17.4, 16, 0]]) { k.p('tube', x, 2.6, z, { r: 0.09, r1: 0.06, h: 5.2, n: 6, mat: 'dark' }); k.b(x, 5.2, z, 0.2, 5.2, 0.2, null); k.p('ball', x, 5.35, z, { w: 0.5, h: 0.5, d: 0.5, n: 10, mat: on ? 'amber' : 'dim' }); k.p('tube', x, 5.62, z, { r: 0.36, r1: 0.05, h: 0.2, n: 8, mat: 'dark' }); }
      for (const x of [-61.8, -53.2, -36.4, -27]) bulbs(k, r, [x, 4.6, -10.7], [x + 1.4, 4.6, 10.7], 0.9); bulbs(k, r, [-27, 4.6, 10.7], [-9.4, 5.5, 3.2], 0.9); bulbs(k, r, [-27, 4.6, -10.7], [-9.4, 5.5, -3.2], 0.9);
      // The tower that dropped people, stuck halfway
      const X = -61.6, Z = 34.6, G = g(X, Z), T = 25; k.b(X, G + T, Z, 1.7, T + 1, 1.7, null); for (const a of [-0.75, 0.75]) for (const b of [-0.75, 0.75]) k.p('tube', X + a, G + T / 2, Z + b, { r: 0.13, h: T, n: 6, mat: 'steel' });
      for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const y = G + 0.6 + i * 2.04, q = i % 2 ? 1 : -1; k.p('wire', 0, 0, 0, { pts: [[X - 0.75 * q, y, Z + s * 0.75], [X + 0.75 * q, y + 2.04, Z + s * 0.75]], t: 0.05, mat: 'steel', n: 4 }); k.p('wire', 0, 0, 0, { pts: [[X + s * 0.75, y, Z - 0.75 * q], [X + s * 0.75, y + 2.04, Z + 0.75 * q]], t: 0.05, mat: 'steel', n: 4 }); }
      k.b(X, G + T + 0.6, Z, 3, 0.8, 3, 'hullred'); k.p('tube', X, G + T + 1.4, Z, { r: 2, r1: 0.1, h: 1.6, n: 8, mat: 'tent' }); k.p('tube', X, G + 8.7, Z, { r: 3, r1: 3.1, h: 0.6, n: 20, mat: 'hullred' }); disc(k, X, Z, 3.05, G + 9, 0.6); k.p('ring', X, G + 9, Z, { r: 3.1, t: 0.08, n: 28, rx: PI / 2, mat: 'gilt' });
      for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * PI * 2; k.d(X + Math.cos(a) * 3.2, G + 8.6, Z + Math.sin(a) * 3.2, 0.5, 1.1, 0.7, 'velvet', { ry: -a }); }
      k.p('tube', X, G + 0.3, Z, { r: 4.4, r1: 4.2, h: 1, n: 20, mat: 'concrete' }); disc(k, X, Z, 4.2, G + 0.8, 1.4); for (const e of [-1, 1]) k.s(left ? 'DROP DEAD' : 'LET GO', X, G + 21.4, Z + e * 0.95, e > 0 ? 0 : PI, 1.5, 'red');
      // Where the people who worked here lived
      const home = (x, z, flat, kind, open) => {
        const y = Math.max(g(x, z), g(x + 2, z + 2), g(x - 2, z - 2)) + 0.35, W = flat ? 7.4 : 2.9, L = flat ? 2.9 : 7.4, side = (e, a, b, y1, y0) => { const m = (a + b) / 2, l = b - a; if (flat) k.b(x + m, y1, z + e * 1.4, l, y1 - y0, 0.14, kind); else k.b(x + e * 1.4, y1, z + m, 0.14, y1 - y0, l, kind); };
        if (!open) k.b(x, y + 2.7, z, W, 2.7, L, kind);
        else { k.b(x, y + 0.1, z, W, 0.3, L, 'wood'); for (const e of [-1, 1]) { side(e, -3.7, -1.2, y + 2.6, y); side(e, 1.2, 3.7, y + 2.6, y); if (flat) k.b(x + e * 3.63, y + 2.6, z, 0.14, 2.6, 2.7, kind); else k.b(x, y + 2.6, z + e * 3.63, 2.7, 2.6, 0.14, kind); } k.d(x, y + 2.5, z, 0.9, 0.06, 0.9, 'amber'); }
        k.b(x, y + 2.86, z, W + 0.2, 0.22, L + 0.2, 'hullpale'); k.b(x, y, z, W - 0.8, 1.2, L - 0.8, 'rubber');
        for (const e of [-1, 1]) { const o = { r: 0.42, h: 0.24, n: 12, mat: 'rubber' }; if (flat) k.p('tube', x + e * 1.6, y - 0.05, z + 1.4, { ...o, rx: PI / 2 }); else k.p('tube', x + 1.4, y - 0.05, z + e * 1.6, { ...o, rz: PI / 2 }); if (!open) { if (flat) k.d(x + e * 1.9, y + 2, z - 1.47, 1.3, 0.8, 0.05, e > 0 ? 'amber' : 'dim'); else k.d(x + 1.47, y + 2, z + e * 1.9, 0.05, 0.8, 1.3, e > 0 ? 'dim' : 'amber'); } }
      };
      home(-69.4, 26.4, false, 'container2', true); home(-57.6, 47.6, true, 'hullpale', false); home(-53.8, 26.4, false, 'hullred', false);
      const table = (x, z) => { const y = g(x, z); k.b(x, y + 0.82, z, 2.6, 0.9, 1.1, 'wood'); for (const e of [-1, 1]) k.b(x, y + 0.48, z + e * 1.05, 2.6, 0.5, 0.4, 'wood'); };
      table(-66, 19.6); table(-66.4, 41.8); table(-53.4, 39.4); table(-60.4, 22.4);
      const crate = (x, z, h, s = 1.6, kind = 'wood') => k.b(x, g(x, z) + h, z, s, h + 0.8, s, kind);
      crate(-50.4, 47, 1.3); crate(-64.6, 49, 1.2); crate(-71.6, 35, 1.3); crate(-66.4, 31, 1.1); crate(-57.4, -17.4, 1.2); crate(-71, -18.6, 1.3); crate(-57, -46.4, 1.3, 1.8); crate(-66.6, -47.4, 1.2); crate(-19.6, -43.2, 1.5, 1.8); crate(-17.6, -44, 3, 1.8); crate(-39, -41.6, 1.2); crate(-17, 19, 1.2); crate(-43.4, 43.6, 1.2, 1.5); crate(-29, -16.6, 1.2); crate(-42.6, 16.8, 1.2);
      // The ditch: black water, and two of its boats
      k.b(CANAL, -1.36, -31.4, 4.2, 0.3, 27, 'water');
      for (const [z, a] of [[-23.6, 0.3], [-38, -0.5]]) { const c = Math.cos(a), s = Math.sin(a), y = -1.45; k.p('ball', CANAL, y + 0.55, z, { w: 2, h: 1.3, d: 3.4, ry: a, mat: 'hullpale' }); k.p('ball', CANAL, y + 0.95, z, { w: 1.5, h: 0.7, d: 2.3, ry: a, mat: 'rubber' }); k.p('wire', 0, 0, 0, { pts: [[CANAL + s * 1.4, y + 0.8, z + c * 1.4], [CANAL + s * 2, y + 1.6, z + c * 2], [CANAL + s * 1.6, y + 2.5, z + c * 1.6], [CANAL + s * 2.1, y + 2.7, z + c * 2.1]], t: 0.16, mat: 'hullpale', n: 7 }); k.p('tube', CANAL + s * 2.4, y + 2.62, z + c * 2.4, { r: 0.12, r1: 0, h: 0.5, n: 6, rx: PI / 2 - 0.2, ry: a, mat: 'stripe' }); k.b(CANAL, y + 1.2, z, 1.9, 1.4, 2.8, null); }
      fence(k, r);
    });
  }

  // Boards all round, some of them gone, and a dead wood behind
  function fence(k, r) {
    const [A, B, C] = ROOM, X = A + C, Z = B + C, tall = 2.5;
    const panel = (x, z, l, along) => { if (r() < 0.1) return; const y = height(x, z), h = tall - r() * 0.3; k.b(x, y + h, z, along ? l : 0.16, h + 0.7, along ? 0.16 : l, 'wood'); k.d(x, y + h * 0.75, z, along ? l : 0.3, 0.14, along ? 0.3 : l, 'dark'); };
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) panel(-(i + 0.5) * A / 8, s * Z, A / 8, true);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) panel(-X, s * (10 + (i + 0.5) * (B - 10) / 4), (B - 10) / 4, false);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * PI / 2, x = -A - Math.cos(a) * C, z = s * (B + Math.sin(a) * C), y = height(x, z); k.d(x, y + tall, z, 0.16, tall + 0.7, 3.2, 'wood', { ry: s * a }); for (const t of [-0.8, 0.8]) k.b(x + Math.sin(a) * t, y + tall, z + s * Math.cos(a) * t, 0.3 + Math.sin(a) * 1.3, tall + 0.7, 0.3 + Math.cos(a) * 1.3, null); }
    for (const [text, x, z, ry] of [['THEY SEE YOU', -30, -Z + 0.2, 0], ['THEY SEE YOU', -30, Z - 0.2, PI], ['STAY WITH US', -X + 0.2, 31, PI / 2], ['STAY WITH US', -X + 0.2, -31, PI / 2]]) { const y = height(x, z); if (Math.abs(x) < X - 1) k.b(x, y + 3.4, z, 8.4, 1.5, 0.14, 'dark'); else k.b(x, y + 3.4, z, 0.14, 1.5, 8.4, 'dark'); k.s(text, x + (ry === PI / 2 ? 0.1 : 0), y + 2.62, z + (ry === PI / 2 ? 0 : ry ? -0.1 : 0.1), ry, 0.9, 'red'); }
    for (let i = 0; i < 90; i++) {
      const a = PI / 2 + r() * PI, d = 4 + r() * 34, x = Math.cos(a) * (X + d), z = Math.sin(a) * (Z + d) * 1.05; if (out(x, z) < 4 || Math.abs(z) < 9 && x < -X) continue;
      const y = height(x, z), h = 9 + r() * 10; k.p('tube', x, y + h * 0.3, z, { r: 0.3, r1: 0.14, h: h * 0.7, n: 5, mat: 'rubber' }); for (let j = 0; j < 3; j++) k.p('tube', x, y + h * (0.32 + j * 0.24), z, { r: h * (0.17 - j * 0.045), r1: 0, h: h * 0.36, n: 7, ry: j, open: true, mat: 'rubber' });
    }
  }

  const spot = (x, z, yaw, y = height(x, z)) => at(x, Math.max(y, Math.abs(z) < 9.4 ? 0.05 : -9), z, yaw);
  const TEAM = [spot(-70, 0, EAST), spot(-69, 5.6, EAST), spot(-69, -5.6, EAST)];
  const FFA = [spot(-69.6, 14.6, EAST), spot(-68, -45, EAST - 0.7), spot(-69.4, 45.6, EAST + 0.7), spot(-31, -41.4, SOUTH), spot(-25, 43.4, NORTH), spot(-15.4, -17.4, SOUTH)];
  TV.World.add('ride', {
    name: 'Last Ride', note: 'Abandoned amusement park, open air', build, size: 1.45, edge: [80, 59, 42], past: (x, z) => out(x, z) > 2.5,
    land: { height, half: 128, paint: 'park', mat: 'turf', worn },
    teams: [TEAM, opposite(TEAM)], ffa: [...FFA, ...opposite(FFA)],
    lamps: [[0, 35, -35], [-46, 14.6, 41], [46, 14.6, 41], [0, 14.6, 20.6]],
    lights: [[0, 4.4, 0, AMBER, 120, 24], [-31, 6.6, 28.6, AMBER, 90, 22], [31, 6.6, 28.6, AMBER, 90, 22], [0, 2.9, 29, VIOLET, 70, 20], [0, 6, -26, COLD, 90, 26]],
    mood: { hemi: 4.6, sky: 0x8f8a9c, ground: 0x33291f, moon: 5.6, light: 0xf0dcc0, from: [0.14, 0.5, -0.86], fog: [26, 215], view: [70, 30, 4], zen: [0.004, 0.004, 0.009], mid: [0.026, 0.016, 0.022], hor: [0.088, 0.05, 0.036], stars: 0.5 },
  });
})();

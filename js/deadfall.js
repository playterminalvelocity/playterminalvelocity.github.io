// Deadfall: a snow forest at night, in a bowl of mountains. The only map with open ground (see world.js): drifts, a frozen
// stream that widens into a pond, and slopes you can run up all round. The slopes are past the edge, and the Vigil
// watches them, but whoever slides back down comes in fast.
// Everything here is in metres, and the same from both ends: turned by half a circle, the valley fits onto itself.
// Trees, rocks and the like are plain boxes to the rules. What they look like is in winter.js, which gets a list of `prop`s.
(() => {
  const PI = Math.PI, ICE = -1.5, HALF = 132; // how low the ice lies, and how far the ground goes each way
  const mix = (a, b, t) => a + (b - a) * t, soft = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
  const hash = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = soft(x - i), v = soft(z - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1; };
  const even = (x, z, s) => (noise(x / s + 40, z / s + 90) + noise(-x / s + 40, -z / s + 90)) * 0.7; // the same from both ends

  // ---------- The lie of the land ----------
  // Where the mountains begin, and how far past that a spot is
  const rim = (a) => 62 + 4 * Math.cos(2 * a + 0.9) + 2.5 * Math.cos(4 * a - 0.7);
  const past = (x, z) => Math.hypot(x, z) - rim(Math.atan2(z, x));
  // The stream winds from north to south. Less than 0 is on the ice
  const bend = (z) => 10 * Math.sin(z / 17), stream = (x, z) => Math.abs(x - bend(z)) - 3 - 6.5 * Math.exp(-((z / 12) ** 2));

  const TRUNK = { x: 11, z: 19, long: 38, thick: 2.8, top: 3.4 }; // the fallen giants: this one, and its double at the other end
  // Drifts to run up. [x, z, way (which side of the point it falls away to: 1 is +z), how long, half as wide, how high]
  const RAMPS = [[1, 20.2, 1, 8.5, 1.8, 3.3], [23, 17.8, -1, 8.5, 1.8, 3.3], [-8, 33, 1, 7.5, 1.6, 3.4]];
  const PADS = [[34, 31, 5.4, 4.4, 0.2]]; // level ground for the cabins: [x, z, half as wide, half as long, how high]
  function valley(x, z) {
    let h = even(x, z, 17) * 0.6 + even(x, z, 6.5) * 0.17;
    for (const s of [1, -1]) {
      const X = x * s, Z = z * s;
      h = Math.max(h, mix(-2, 0.75, soft(2.4 - Math.abs(Z - TRUNK.z)) * soft(TRUNK.long / 2 + 1 - Math.abs(X - TRUNK.x)))); // banked up under the fallen ones
      for (const [rx, rz, way, long, wide, high] of RAMPS) { const t = (Z - rz) * way; if (t > -2.5 && t < long) h = Math.max(h, mix(h, high * (1 - soft(t / long)), 1 - soft((Math.abs(X - rx) - wide) / 5))); }
      for (const [px, pz, w, d, y] of PADS) h = mix(h, y, 1 - soft((Math.hypot(Math.max(0, Math.abs(X - px) - w), Math.max(0, Math.abs(Z - pz) - d))) / 3.5));
    }
    return h;
  }
  function height(x, z) {
    const out = past(x, z), r = Math.hypot(x, z), w = Math.max(0, Math.min(1, stream(x, z) / 4.5)), bank = Math.max(w * (2 - w), soft((out + 1) / 6)); // steep down by the ice, rounded off above it
    let h = mix(ICE, valley(x, z), bank);
    h = Math.max(h, mix(ICE, -0.55, 1 - soft((r - 3.4) / 1.6))); // the island
    if (out <= 0) return h;
    // Up to the ridge, and down into the clouds behind it
    const ridge = 44 + 5 * noise(x / 22 + 9, z / 22), a = Math.atan2(z, x), big = 1 + 0.26 * noise(Math.cos(a) * 3.1 + 5, Math.sin(a) * 3.1);
    const climb = out < 8 ? 0.046 * out * out : out < 24 ? 2.94 + (out - 8) * 0.74 : 14.8 + (out - 24) * 1.12; // steeper the higher it gets
    const ribs = (1 - Math.abs(noise(Math.cos(a) * 9 + x / 90, Math.sin(a) * 9 + z / 90)) * 2) * 3.6 + (1 - Math.abs(noise(x / 9 + 3, z / 9)) * 2) * 1.7, rough = ribs * soft((out - 7) / 16) + noise(x / 5.5 + 7, z / 5.5) * 0.7 * soft(out / 14);
    const high = climb * big + rough, top = 37 * big + rough;
    return h + (out < ridge ? Math.min(high, top) : top - soft((out - ridge) / 9) * (out - ridge) * 1.9);
  }

  // ---------- What stands on it ----------
  // Ways through the trees. Nothing grows on these
  const TRAILS = [
    [[-42, 31], [-30, 21], [-17, 12], [-8, 4]], [[-42, 31], [-49, 12], [-47, -8], [-38, -22], [-34, -26]], [[-42, 31], [-28, 41], [-10, 46], [6, 46], [22, 40], [31, 36]],
    [[-49, -1], [-34, -1], [-20, 0], [-9, 0]], [[-34, -26], [-24, -26], [-1, -26]], [[-23, -16], [-15, -9], [-8, -5]],
  ];
  const near = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
  const trail = (x, z) => { let d = 99; for (const s of [1, -1]) for (const t of TRAILS) for (let i = 1; i < t.length; i++) d = Math.min(d, near(x * s, z * s, t[i - 1], t[i])); return d; };
  const ROCKS = [[-36, 9, 3.2, 4.8, 11], [-35, -11.5, 3.4, 5.4, 10], [-8, 31, 15, 4, 3.4], [-21, 27, 4, 2.6, 3.4], [-27, -15, 3, 3.2, 4], [-51, 21, 4, 3.4, 3], [-15, -39, 5.5, 2.4, 3.2], [-12, 54, 6, 5, 4], [-57, -16, 4, 6, 7]]; // [x, z, wide, high, deep]
  const LOGS = [[-48, 4, 12, 1.1, 1.25], [-16, -33, 9, 1, 0], [-25, 34.5, 8, 0.9, 0.05]]; // [x, z, long, thick, how far off the ground], all from west to east
  const STANDS = [[-22, -8], [-22, 8]], DECK = 7.4; // trees with a hunter's platform, and how high it is
  const SPAWNS = [[-42, 31], [-46, 27.5], [-38.5, 35], [-50, -4], [-29, -35], [-3, 42], [-25, 17.5], [-20, -26]];

  function build({ box, deco, sign, prop, hold, groundAt }) {
    let seed = 41;
    const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, some = (a, b) => a + R() * (b - a);
    const pair = (make) => { make(1); make(-1); }; // f: -1 is the one at the other end, turned round
    const low = (x, z, r) => Math.min(...[[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(([a, b]) => groundAt(x + a, z + b)));

    // A tree: a trunk to run into, kick off or grapple, and branches that catch a hook as well
    const trees = [];
    function tree(kind, x, z, r, h, bare, turn) {
      const y = low(x, z, r * 0.8), w = r * 1.76;
      trees.push([x, z]);
      if (Math.hypot(x, z) < 96) box(x, y + h * 0.9, z, w, h * 0.9 + 1, w);
      if (h - bare > 3) hold(x, z, y + bare, y + h * 0.85, kind === 'pine' ? 1.9 : 1.2, r);
      prop(kind, x, y, z, { r, h, bare, turn, seed: Math.floor(R() * 1e6) });
    }

    // The fallen giants, lying across the stream from bank to bank, torn up by the roots
    pair((f) => {
      const { x, z, long, thick, top } = TRUNK;
      box(f * x, top, f * z, long, thick, thick); prop('fallen', f * x, top - thick / 2, f * z, { long, r: thick / 2, f });
      box(f * (x + long / 2 + 0.7), 6.2, f * z, 1.7, 7, 6.6); prop('roots', f * (x + long / 2 + 0.6), 2.4, f * z, { r: 4.3, f });
    });
    for (const [x, z, long, thick, up] of LOGS) pair((f) => {
      const y = Math.max(...[-0.4, -0.2, 0, 0.2, 0.4].map((k) => groundAt(f * (x + k * long), f * z))) + (up > 0.2 ? up : up - 0.12);
      box(f * x, y + thick, f * z, long, thick, thick); prop('log', f * x, y + thick / 2, f * z, { long, r: thick / 2, f });
      if (up > 0.2) for (const e of [-1, 1]) { const X = f * x + e * (long / 2 - 0.9), g = groundAt(X, f * z); box(X, y + 0.06, f * z, 1.5, y + 0.06 - g + 0.6, 1.9); prop('rock', X, g, f * z, { w: 1.5, h: y + 0.06 - g, d: 1.9, seed: 7 + e }); } // propped up at both ends
    });
    for (const [x, z, w, h, d] of ROCKS) pair((f) => { const y = low(f * x, f * z, Math.min(w, d) / 2); box(f * x, y + h, f * z, w, h + 1, d); prop('rock', f * x, y, f * z, { w, h, d, seed: Math.round(x * 7 + z), f }); });

    // The ring of stones on the ice, and the one in the middle
    const stone = (x, z, w, h, d, lean, mark) => { const y = low(x, z, 0.5); box(x, y + h, z, w, h + 0.6, d); prop('stone', x, y, z, { w, h, d, lean, mark, seed: Math.round(x * 13 + z * 7) }); };
    stone(0, 0, 1.9, 7.4, 1.2, 0, 3);
    for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * PI * 2; stone(Math.cos(a) * 6.9, Math.sin(a) * 8.6, 1.35, 3 + (i % 3) * 0.75, 0.85, (i % 2 ? 1 : -1) * 0.05, 1 + i % 3); }

    // Hunters' platforms, with a rope bridge from one tree to the next
    for (const f of [1, -1]) {
      const y = DECK;
      for (const [x, z] of STANDS) {
        const X = f * x, Z = f * z;
        tree('pine', X, Z, 0.95, 29, 14.5, R() * 6);
        box(X, y, Z, 4.2, 0.24, 4.2, 'plank'); for (const e of [-1, 1]) { deco(X + e * 1.5, y - 0.24, Z, 0.2, 0.26, 4.5, 'dark'); deco(X, y - 0.5, Z + e * 1.2, 3.6, 0.22, 0.2, 'dark'); }
        for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) deco(X + a * 2, y + 1.05, Z + b * 2, 0.12, 1.05, 0.12, 'dark'); // rails, open where the bridge is
        for (const e of [-1, 1]) { deco(X + e * 2, y + 1.02, Z, 0.08, 0.08, 4, 'dark'); }
        deco(X, y + 1.02, Z + Math.sign(Z) * 2, 4, 0.08, 0.08, 'dark');
        prop('snow', X, y, Z, { w: 4.2, d: 4.2, h: 0.09, seed: 3 });
        prop('lantern', X + f * 1.7, y + 1.0, Z + Math.sign(Z) * 1.8);
      }
      const n = 13, from = -5.9, long = 11.8; // the bridge sags in the middle
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; box(f * -22, y - 0.62 * (1 - (2 * t - 1) ** 2), from + long * t, 1.5, 0.12, long / n * 0.86, 'plank'); }
      for (const e of [-1, 1]) { prop('rope', f * -22 + e * 0.78, y + 0.95, from, { to: [f * -22 + e * 0.78, y + 0.95, from + long], sag: 0.75 }); prop('rope', f * -22 + e * 0.72, y - 0.04, from, { to: [f * -22 + e * 0.72, y - 0.04, from + long], sag: 0.62 }); }
    }

    // Two cabins nobody came back to: open front and back, with a roof you can run over
    pair((f) => {
      const [px, pz, , , y] = PADS[0], X = (x) => f * (px + x), Z = (z) => f * (pz + z), b = (x, top, z, w, h, d, kind) => box(X(x), y + top, Z(z), w, h, d, kind), dec = (x, top, z, w, h, d, kind, o) => deco(X(x), y + top, Z(z), w, h, d, kind, o);
      b(0, 0.14, 0, 8.8, 0.8, 6.8, 'plank');
      for (const s of [-1, 1]) {
        for (const e of [-1, 1]) b(e * 2.75, 3, s * 3.2, 3.3, 3, 0.26, 'plank'); // front and back, a door in each
        b(0, 3, s * 3.2, 2.3, 0.55, 0.26, 'plank');
        b(s * 4.27, 1.2, 0, 0.26, 1.2, 6.4, 'plank'); b(s * 4.27, 3, 0, 0.26, 0.7, 6.4, 'plank'); // the sides, with a long window
        for (const z of [-2.7, 0, 2.7]) b(s * 4.27, 2.4, z, 0.26, 1.3, z ? 1 : 0.24, 'plank');
        for (let i = 0; i < 5; i++) b(0, 3.3 + i * 0.4, s * (3.86 - i * 0.78), 10, 0.5, 0.8, 'dark'); // the roof goes up in steps, under one sheet of snow
        for (const e of [-1, 1]) for (const c of [-1, 1]) dec(e * 4.4, 3.02, c * 3.34, 0.3, 3.1, 0.3, 'dark');
      }
      b(0, 5.2, 0, 10, 0.5, 1.2, 'dark'); b(-2.9, 6.4, -1.5, 0.9, 2.6, 0.9, 'stone');
      b(2.6, 1, -0.6, 2.2, 0.86, 1.1, 'plank'); b(-3.4, 1.5, -2.2, 1, 1.4, 1.1, 'dark'); dec(-3.4, 0.86, -1.63, 0.5, 0.3, 0.04, 'flame'); // a table, and a stove that is still warm
      prop('roof', X(0), y + 3.3, Z(0), { w: 10.3, d: 8.7, rise: 2, f }); prop('lantern', X(1.6), y + 2.5, Z(3.55));
    });

    // The line you shouldn't cross: stakes with a red band, and boards that say why. Then the lookouts up on the ridge
    for (let i = 0; i < 46; i++) { const a = (i + 0.5) / 46 * PI * 2, r = rim(a) + 1.5, x = Math.cos(a) * r, z = Math.sin(a) * r, y = groundAt(x, z); if (stream(x, z) < 1) continue; prop('stake', x, y, z, { turn: a, seed: i }); }
    for (const [deg, tone] of [[17, 'red'], [100, 'red'], [197, 'red'], [280, 'red']]) {
      const a = deg / 180 * PI, r = rim(a) + 5, x = Math.cos(a) * r, z = Math.sin(a) * r, ry = Math.abs(Math.cos(a)) > 0.7 ? (x > 0 ? -PI / 2 : PI / 2) : z > 0 ? PI : 0, n = [Math.sin(ry), Math.cos(ry)], y = low(x, z, 3);
      box(x, y + 5, z, n[0] ? 0.22 : 7.4, 1.7, n[0] ? 7.4 : 0.22, 'plank'); for (const e of [-1, 1]) box(x + (n[0] ? 0 : e * 3), y + 4.9, z + (n[0] ? e * 3 : 0), 0.26, 5.9, 0.26, 'dark');
      sign('THEY SEE YOU', x + n[0] * 0.13, y + 4.12, z + n[1] * 0.13, ry, 0.86, tone);
    }
    for (const [x, z] of NESTS) { const y = groundAt(x, z); box(x, y + 4.4, z, 3, 0.3, 3, 'dark'); box(x, y + 7, z, 3.4, 0.3, 3.4, 'dark'); for (const a of [-1, 1]) for (const b of [-1, 1]) box(x + a * 1.3, y + 6.8, z + b * 1.3, 0.24, 8.4, 0.24, 'dark'); }

    // The trees. In the valley each has its double, so neither side has better cover
    const rooms = [[TRUNK.x, TRUNK.z, TRUNK.long / 2 + 3, 3.2], [PADS[0][0], PADS[0][1], 7.6, 6.6], ...RAMPS.map(([x, z, way, long, wide]) => [x, z + way * long / 2, wide + 1.6, long / 2 + 1]), ...ROCKS.map(([x, z, w, , d]) => [x, z, w / 2 + 1, d / 2 + 1]), ...LOGS.map(([x, z, long]) => [x, z, long / 2 + 1, 1.6]), [-22, 0, 3.6, 12], ...SPAWNS.map(([x, z]) => [x, z, 2.6, 2.6])];
    const free = (x, z, r) => stream(x, z) > 1.6 + r && Math.hypot(x, z) > 13 && trail(x, z) > 2.2 + r && [1, -1].every((s) => rooms.every(([a, b, w, d]) => Math.abs(x * s - a) > w + r || Math.abs(z * s - b) > d + r));
    const apart = (x, z, d) => trees.every(([a, b]) => Math.hypot(a - x, b - z) > d);
    for (let i = 0; i < 2600; i++) {
      const a = R() * PI * 2, d = Math.sqrt(R()) * 68, x = Math.cos(a) * d, z = Math.sin(a) * d, old = i < 700; // the big ones first
      const r = old ? some(0.55, 0.9) : some(0.34, 0.52), gap = old ? 7.4 : 4.6 + 1.8 * noise(x / 15, z / 15);
      if (past(x, z) > 0 || !free(x, z, r) || !apart(x, z, gap) || Math.hypot(x * 2, z * 2) < gap) continue;
      const h = old ? some(24, 31) : some(17, 24), bare = old ? some(8.5, 12) : some(6.5, 9), turn = R() * 6.28;
      tree('pine', x, z, r, h, bare, turn); tree('pine', -x, -z, r, h, bare, turn + PI);
    }
    for (let i = 0; i < 500; i++) { // young ones, white to the ground
      const a = R() * PI * 2, d = Math.sqrt(R()) * 66, x = Math.cos(a) * d, z = Math.sin(a) * d, h = some(2.6, 6.5);
      if (past(x, z) > 0 || !free(x, z, 0.9 + h * 0.12) || !apart(x, z, 2.9)) continue;
      const turn = R() * 6.28;
      tree('fir', x, z, 0.05 + h * 0.02, h, 0.35, turn); tree('fir', -x, -z, 0.05 + h * 0.02, h, 0.35, turn + PI);
    }
    for (let i = 0; i < 2400; i++) { // and up the slopes, thinner towards the top
      const a = R() * PI * 2, d = rim(a) + 1 + R() * 40, x = Math.cos(a) * d, z = Math.sin(a) * d, out = past(x, z), h = some(9, 19) * (1 - out / 130);
      if (out < 1.5 || out > 36 || stream(x, z) < 6.5 && out < 12 || R() < out / 60 || !apart(x, z, 4.4 + out * 0.05) || NESTS.some(([p, q]) => Math.hypot(p - x, q - z) < 5) || ROCKS.some(([p, q, w, , e]) => [1, -1].some((s) => Math.abs(x * s - p) < w / 2 + 1.5 && Math.abs(z * s - q) < e / 2 + 1.5))) continue;
      if (Math.min(...SIGNS.map((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))))) < 0.11 && out < 9) continue;
      tree(R() < 0.3 && out < 12 ? 'pine' : 'fir', x, z, 0.18 + h * 0.018, h, R() < 0.3 ? 5 : some(0.5, 1.6), R() * 6.28);
    }
    for (let i = 0; i < 260; i++) { // dead twigs, sticking out of the snow
      const a = R() * PI * 2, d = Math.sqrt(R()) * 64, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (stream(x, z) > 0.5 && past(x, z) < 0 && trail(x, z) > 1.2 && apart(x, z, 1)) prop('twig', x, groundAt(x, z), z, { h: some(0.35, 1.1), turn: R() * 6.28, seed: i });
    }
    for (const s of [-1, 1]) { const [x, z] = LEDGE(s), h = 5.6; box(x, ICE + h, z + s * 3.6, 13.6, h + 1.5, 7.2, null); prop('rock', x, ICE - 0.6, z + s * 3.6, { w: 13.6, h: h + 0.6, d: 7.2, seed: 91, f: s }); prop('icefall', x, ICE, z, { s, h, seed: 5 + s }); } // where the stream comes in and goes out
  }

  const LEDGE = (s) => { const z = s * (rim(s * PI / 2) + 1.2); return [bend(z), z]; };
  const SIGNS = [17, 100, 197, 280].map((d) => d / 180 * PI);
  const NESTS = [35, 125, 215, 305].map((d) => { const a = d / 180 * PI, r = rim(a) + 40; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const at = ([x, z], f = 1) => ({ x: x * f, y: height(x * f, z * f) + 0.02, z: z * f, yaw: Math.atan2(x * f, z * f) }); // everyone starts out looking at the middle

  TV.World.add('deadfall', {
    name: 'Deadfall', note: 'Snow forest at night, open air', build, size: 1.26, edge: [HALF, HALF, 24], past: (x, z) => past(x, z) > 2.5,
    land: { height, half: HALF, ice: ICE, stream, trail, past, noise, roofs: [1, -1].map((f) => [f * PADS[0][0], f * PADS[0][1]]) }, // the last few are for winter.js
    teams: [SPAWNS.slice(0, 3).map((s) => at(s)), SPAWNS.slice(0, 3).map((s) => at(s, -1))],
    ffa: [1, -1].flatMap((f) => [0, 3, 4, 5, 6, 7].map((i) => at(SPAWNS[i], f))),
    lamps: NESTS.map(([x, z]) => [x, height(x, z) + 6.4, z]),
    lights: [[0, 3.4, 0, 0x7fa8ff, 60, 18], [34, 2.7, 31.6, 0xffa050, 46, 16], [-34, 2.7, -31.6, 0xffa050, 46, 16], [-22, 8.6, 0, 0xffa050, 26, 15], [22, 8.6, 0, 0xffa050, 26, 15]],
    mood: {
      hemi: 1.6, sky: 0x4f74c4, ground: 0x1d2b4c, moon: 3.3, light: 0xe2e6ff, from: [-0.5, 0.54, -0.66], fog: [4, 135], view: [74, 46, 0],
      zen: [0.005, 0.009, 0.026], mid: [0.02, 0.036, 0.09], hor: [0.056, 0.102, 0.215], stars: 1, winter: true,
    },
  });
})();

// The online arenas. Everything you can touch is an upright box, so stairs and escalators are
// small steps. `deco` adds scenery you can't touch.
//   box(centre x, top, centre z, width, height, depth, material)
// Maps are drawn small and built large: `box`, `deco`, `sign` and `steps` take plan sizes, which grow by K
// across the ground and V upwards (online.mapScale in config.js). `put` and `pair` place things that
// must keep their real size, such as cars and benches: the spot is on the plan, what you build there is in metres.
// Spawn yaw: 0 looks toward -z, -PI/2 toward +x, PI/2 toward -x, PI toward +z.
// edge: how far the map reaches from its middle, [across, along, and up if it matters], on the plan. The Vigil shoots anyone
// past it (see vigil.js), so whatever is built out there is for the brave: a way round, or somewhere to catch your breath.
(() => {
  const PI = Math.PI, EAST = -PI / 2, WEST = PI / 2, NORTH = 0, SOUTH = PI;
  const K = TV.C.online.mapScale, V = 1 + (K - 1) / 2;
  const LIP = 0.4 / V; // a kerb you can always step over
  const at = (x, y, z, yaw) => ({ x: x * K, y: y * V + 0.01, z: z * K, yaw });
  const RED = 0xff2236, COLD = 0xa9c4ff, VIOLET = 0x9a4dff, PALE = 0xdfe6ff;

  function kit(raw) {
    const box = (x, top, z, w, h, d, kind) => raw.box(x * K, top * V, z * K, w * K, h * V, d * K, kind);
    const deco = (x, top, z, w, h, d, kind, o) => raw.deco(x * K, top * V, z * K, w * K, h * V, d * K, kind, o);
    const sign = (text, x, y, z, ry, size, tone) => raw.sign(text, x * K, y * V, z * K, ry, size * V, tone);
    // Steps rising along an axis. (x, z) is the bottom edge, dir +1 or -1, thick is how deep each step is, in metres.
    const steps = (axis, dir, x, z, y0, y1, run, wide, kind, thick = 0.9) => {
      const up = (y1 - y0) * V, n = Math.ceil(up / 0.4), rise = up / n, tread = run * K / n;
      for (let i = 1; i <= n; i++) {
        const c = (i - 0.5) * tread * dir, h = Math.min(thick, i * rise + 0.4), top = y0 * V + i * rise;
        if (axis === 'x') raw.box(x * K + c, top, z * K, tread, h, wide * K, kind); else raw.box(x * K, top, z * K + c, wide * K, h, tread, kind);
      }
    };
    // f: -1 turns it round to face the other way
    const put = (x, y, z, make, f = 1) => make(
      (dx, top, dz, w, h, d, kind) => raw.box(x * K + dx * f, y * V + top, z * K + dz * f, w, h, d, kind),
      (dx, top, dz, w, h, d, kind, o) => raw.deco(x * K + dx * f, y * V + top, z * K + dz * f, w, h, d, kind, o));
    const pair = (x, y, z, make) => { put(x, y, z, make); put(-x, y, -z, make, -1); };
    const both = (x, top, z, w, h, d, kind) => { box(x, top, z, w, h, d, kind); box(-x, top, -z, w, h, d, kind); };
    const twice = (x, top, z, w, h, d, kind) => { deco(x, top, z, w, h, d, kind); deco(-x, top, -z, w, h, d, kind); };
    return { raw, box, deco, sign, steps, put, pair, both, twice };
  }

  // ---------- Dead Mall: two floors round an atrium, with escalators ----------
  function mall({ raw, box, deco, sign, steps, put, pair }) {
    const UP = 6, TOP = 12;
    box(0, 0, 0, 84, 1, 52, 'tile');
    // Upper floor, open in the middle, with a footbridge across
    for (const s of [-1, 1]) {
      box(0, UP, s * 16.5, 84, 0.6, 17, 'tile');
      box(s * 34, UP, 0, 16, 0.6, 16, 'tile');
      box(s * 42.5, 14, 0, 1, 15, 53, 'plaster');
      box(0, 14, s * 25.5, 84, 15, 1, 'plaster');
    }
    box(0, UP, 0, 7, 0.6, 16, 'tile');
    // Roof with a long skylight. The beams hold a grapple.
    for (const s of [-1, 1]) { box(0, 13, s * 15.5, 84, 1, 19, 'dark'); box(s * 33, 13, 0, 18, 1, 12, 'dark'); }
    for (let i = -3; i <= 3; i++) box(i * 7, 12.8, 0, 0.5, 0.7, 12, 'steel');
    box(0, 12.7, 0, 48, 0.5, 0.5, 'steel');
    deco(0, 13.1, 0, 48, 0.06, 12, 'glass');
    // Up there is past the edge
    pair(-20, 13, 14, (b) => { b(0, 2.4, 0, 7, 2.4, 4, 'steel'); b(1.5, 3.2, 0, 2, 0.8, 2, 'dark'); });
    pair(10, 13, 17, (b) => b(0, 1.3, 0, 9, 1.3, 1.2, 'steel')); pair(-35, 13, -3, (b) => b(0, 2.6, 0, 4, 2.6, 5, 'dark'));

    // Kerb and rail along the drop. You can step over it.
    const kerb = (x, z, w, d) => {
      box(x, UP + LIP, z, w, LIP, d, 'dark');
      deco(x, UP + 0.8, z, w, 0.05, d === 0.3 ? 0.06 : d, 'steel');
      const along = w > d, n = Math.max(1, Math.round((along ? w : d) * K / 2.5));
      for (let i = 0; i <= n; i++) { const k = (i / n - 0.5); deco(along ? x + k * w : x, UP + 0.8, along ? z : z + k * d, 0.04, 0.55, 0.04, 'steel'); }
      deco(x, UP + 0.75, z, w === 0.3 ? 0.03 : w, 0.44, d === 0.3 ? 0.03 : d, 'glass');
    };
    for (const s of [-1, 1]) {
      kerb(-14.75, s * 8.15, 22.5, 0.3); kerb(14.75, s * 8.15, 22.5, 0.3); // beside the bridge
      kerb(-3.35, s * 5.2, 0.3, 5.6); kerb(3.35, s * 5.2, 0.3, 5.6);
      kerb(s * 26.15, 6, 0.3, 4); kerb(s * 26.15, -6, 0.3, 4);
    }
    // Two pairs of escalators, up to the west and to the east
    for (const s of [-1, 1]) for (const z of [-2, 2]) {
      steps('x', s, s * 12, z, 0, UP, 14, 2.4, 'escalator', 1.2);
      const rise = UP * V, run = 14 * K, slope = Math.atan2(rise, run) * s, long = Math.hypot(rise, run);
      for (const e of [-1.28, 1.28]) {
        raw.deco(s * 19 * K, rise / 2 + 1.2, (z + e) * K, long, 0.9, 0.1, 'dark', { rz: slope });
        raw.deco(s * 19 * K, rise / 2 + 1.45, (z + e) * K, long, 0.12, 0.2, 'rubber', { rz: slope });
        raw.deco(s * 19 * K, rise / 2 + 0.42, (z + e) * K + Math.sign(e) * 0.07, long, 0.05, 0.05, 'red', { rz: slope });
      }
    }
    // Columns up to the roof
    for (const x of [-26, -13, 13, 26]) for (const s of [-1, 1]) { box(x, 12, s * 8.9, 1, 12, 1, 'plaster'); deco(x, 5.2, s * 8.9, 1.05, 0.04, 1.05, 'red'); }

    // Shops: five a side on each floor. open, half (slide under the shutter) or shut.
    const FRONT = 14.6, names = {
      '0,-1': ['HOLLOW', 'red', 'LAST CALL', 'violet', 'PULSE ARCADE', 'cold', 'GHOSTWEAR', 'red', 'VANTA', 'violet'],
      '0,1': ['NOIR NAILS', 'violet', 'STATIC RECORDS', 'red', 'MIDNIGHT NOODLE', 'cold', 'CLOSED', 'red', 'MOTH & RUST', 'violet'],
      '1,-1': ['TEETH', 'cold', 'AFTER HOURS', 'red', 'CINEMA 9', 'violet', 'NO REFUNDS', 'red', 'EDEN', 'cold'],
      '1,1': ['DOLLHOUSE', 'red', 'WIDOW', 'violet', 'FOOD COURT', 'red', 'BLACKLIGHT', 'violet', 'EXIT', 'red'],
    };
    const doors = { '0,-1': 'ohoso', '0,1': 'osoho', '1,-1': 'hosoo', '1,1': 'oohos' };
    for (const floor of [0, 1]) for (const s of [-1, 1]) {
      const y = floor * UP, H = floor ? TOP : UP - 0.6, key = `${floor},${s}`, wall = (x, top, z, w, h, d, k = 'plaster') => box(x, top, s * z, w, h, d, k);
      for (let i = 0; i <= 5; i++) wall(-40 + i * 16, H, 21.6, 0.6, H - y, 6.8); // party walls, open near the front
      for (let i = 0; i < 5; i++) {
        const cx = -32 + i * 16, kind = doors[key][i], head = y + 3.6, side = i % 2 ? -1 : 1;
        wall(cx - 6, H, FRONT, 4, H - y, 0.6); wall(cx + 6, H, FRONT, 4, H - y, 0.6);
        wall(cx, H, FRONT, 8, H - head, 0.6);
        if (kind === 's') wall(cx, head, FRONT, 8, 3.6, 0.3, 'shutter');
        if (kind === 'h') wall(cx, head, FRONT, 8, 3.6 - 1.25 / V, 0.3, 'shutter');
        const text = names[key][i * 2], tone = names[key][i * 2 + 1];
        sign(text, cx, head + (floor ? 1.0 : 0.85), s * (FRONT - 0.36), s < 0 ? 0 : PI, floor ? 1.2 : 1.05, kind === 's' ? 'dead' : tone);
        deco(cx, y + 0.02, s * (FRONT + 0.5), 7.6, 0.03, 0.04, tone);
        if (kind === 's') continue;
        // Bare fittings: a counter, and shelving to hide behind
        put(cx - side * 4, y, s * 22.8, (b) => b(0, 1.1, 0, 6.5, 1.1, 1, 'dark'));
        put(cx + side * 3, y, s * 19.4, (b) => b(0, 2.2, 0, 4.5, 2.2, 0.8, 'steel'));
        deco(cx, H - 0.12, s * 19.8, 5, 0.06, 0.25, i % 2 ? 'dim' : tone);
      }
    }
    // Atrium: a dry fountain, kiosks, planters and benches
    box(0, LIP, 0, 8, LIP, 8, 'stone'); box(0, 3.4, 0, 2, 3.4, 2, 'stone'); deco(0, LIP + 0.02, 0, 7, 0.02, 7, 'water');
    const kiosk = (w, d) => (b, dec) => { b(0, 2.5, 0, w, 2.5, d, 'dark'); dec(0, 2.38, 0, w + 0.04, 0.05, d + 0.04, 'red'); dec(0, 2.52, 0, w + 0.3, 0.1, d + 0.3, 'steel'); };
    pair(-8, 0, 10, kiosk(5, 2.6)); pair(-33, 0, 0, kiosk(2.8, 6));
    for (const [x, z] of [[-20, 11], [-20, -11.5], [7, 12]]) pair(x, 0, z, (b, dec) => { b(0, 0.95, 0, 4, 0.95, 1.7, 'stone'); dec(0, 1.7, 0, 0.12, 0.9, 0.12, 'rubber'); dec(0.7, 1.5, 0, 0.08, 0.7, 0.08, 'rubber'); });
    for (const [x, z] of [[-34, 11], [-30, -10.5]]) pair(x, UP, z, (b) => b(0, 1.1, 0, 4, 1.1, 1.3, 'dark')); // upstairs cover
    // Banners down the atrium
    for (const s of [-1, 1]) { deco(s * 10, 11.6, 0, 0.04, 4.4, 2.6, 'cloth'); sign('EVERYTHING MUST GO', s * 41.9, 9.6, 0, s < 0 ? PI / 2 : -PI / 2, 1.8, 'red'); }
    sign('LEVEL 2', 0, 5.7, 8.06, PI, 0.42, 'cold'); sign('LEVEL 2', 0, 5.7, -8.06, 0, 0.42, 'cold');
  }

  // ---------- Requiem: a ruined cathedral ----------
  function requiem({ box, deco, sign, steps, put, pair }) {
    box(0, 0, 0, 34, 1, 68, 'stone');
    for (const s of [-1, 1]) {
      box(s * 17.5, 22, 0, 1, 23, 68, 'stone'); box(0, 22, s * 34.5, 36, 23, 1, 'stone');
      box(s * 11, 21, 0, 12, 1, 68, 'dark'); box(0, 21, s * 21, 10, 1, 26, 'dark'); // roof, torn open over the crossing
    }
    // On the roof, past the edge: the stump of a spire, and what fell off it
    box(0, 28, 29, 5, 7, 5, 'stone');
    pair(11, 21, 15, (b) => { b(0, 1.3, 0, 5, 1.3, 2, 'stone'); b(3.4, 0.7, 2, 1.8, 0.7, 1.8, 'rubble'); }); pair(-10.5, 21, 3, (b) => b(0, 2.2, 0, 2.4, 2.2, 4, 'stone'));
    // Two rows of columns
    for (const z of [-26, -18, -10, 10, 18, 26]) for (const s of [-1, 1]) {
      box(s * 8, 20, z, 1.4, 20, 1.4, 'stone'); box(s * 8, 0.7, z, 2, 0.7, 2, 'stone');
      deco(s * 8, 8.2, z, 1.75, 0.5, 1.75, 'stone');
    }
    box(-8, 9, -2, 1.4, 9, 1.4, 'stone'); box(8, 5, 2, 1.4, 5, 1.4, 'stone'); // two that broke
    box(8.6, 1.05, 5.8, 1.4, 1.05, 5, 'stone'); // and where one landed
    // Side galleries. Each has a hole to jump.
    for (const s of [-1, 1]) {
      box(s * 13, 7, s * 16, 8, 0.7, 30, 'stone'); box(s * 13, 7, s * -21, 8, 0.7, 22, 'stone');
      for (const z of [-26, -18, -10, 10, 18, 26]) deco(s * 9.05, 7.75, z + 4 * Math.sign(-z), 0.07, 0.06, 6, 'steel');
      steps('z', s, s * 15.2, s * -9.5, 0, 7, 10, 3, 'stone', 1); // stairs up through the hole
    }
    // West door balcony and, opposite, the choir with its altar and organ
    box(0, 7, 31, 18, 0.7, 6, 'stone'); box(0, 7, -32, 18, 0.7, 4, 'stone');
    steps('z', -1, 0, -23.5, 0, 0.9, 1.5, 15, 'stone'); box(0, 0.9, -29.5, 15, 0.9, 9, 'stone');
    put(0, 0.9, -28.5, (b) => b(0, 1.2, 0, 7, 1.2, 2.2, 'marble'));
    for (let i = -7; i <= 7; i++) { const h = 11.5 - Math.abs(i) * 0.75; deco(i * 1.05, 7 + h, -33.6, 0.72, h, 0.72, i % 3 ? 'steel' : 'brass'); }
    put(-10.6, 0, 29, (b) => b(0, 2.8, 0, 3.4, 2.8, 2.4, 'wood')); put(10.6, 0, 27, (b) => b(0, 2.8, 0, 3.4, 2.8, 2.4, 'wood'));
    // Pews, some thrown about, and tombs in the aisles
    const pew = (b) => b(0, 0.95, 0, 7, 0.95, 0.9, 'wood');
    for (const [x, z] of [[-3.9, 12], [3.9, 12], [3.9, 15.2], [-3.9, 18.4], [-3.9, 21.6], [3.9, 21.6], [3.9, -12], [-3.9, -15.2], [3.9, -18.4], [-3.9, -18.4]]) put(x, 0, z, pew);
    put(-4.6, 0, 6, (b) => b(0, 0.95, 0, 0.9, 0.95, 7, 'wood'));
    for (const [x, z] of [[12.5, 14], [11.5, -6]]) pair(x, 0, z, (b) => { b(0, 1.1, 0, 2, 1.1, 4, 'marble'); b(0, 1.3, 0, 1.2, 0.2, 3, 'stone'); });
    // The bell came through the roof
    put(0, 0, 0, (b) => {
      b(0, 0.45, 0, 10, 0.45, 9, 'rubble'); b(0, 0.85, 0, 7.4, 0.4, 7, 'rubble'); b(0, 5, 0, 5, 4.2, 5, 'brass'); b(0, 6, 0, 3, 1, 3, 'brass');
      b(6.6, 0.8, -5.8, 2.8, 0.8, 2.2, 'rubble'); b(-6.2, 0.5, 5.6, 2.4, 0.5, 2.8, 'rubble');
    });
    // Tie beams, with chandeliers hanging from them
    for (const z of [-22, -11, 11, 22]) {
      box(0, 14, z, 17, 0.6, 0.4, 'wood');
      put(0, 13.4, z, (b, dec) => {
        dec(0, 0, 0, 0.08, 3.4, 0.08, 'steel'); dec(0, -3.3, 0, 4.4, 0.18, 0.18, 'steel'); dec(0, -3.3, 0, 0.18, 0.18, 4.4, 'steel');
        for (const [x, d] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, 0], [1, 0], [0, -1], [0, 1]]) dec(x, -3, d, 0.12, 0.3, 0.12, 'flame');
      });
    }
    // Tall windows: tinted panes in stone tracery
    for (const s of [-1, 1]) for (const z of [-26, -14, -2, 10, 22]) for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
      if ((r * 7 + c * 5 + Math.round(z) * 3 + (s > 0 ? 1 : 0)) % 6 === 0) continue; // missing panes
      deco(s * 16.97, 11.4 + r * 1.5, z + (c - 1) * 1.05, 0.03, 1.38, 0.94, ['paneR', 'paneV', 'paneD'][(r + c * 2 + (s > 0 ? 1 : 0)) % 3]);
    }
    put(0, 14.6, 34, (b, dec) => { // rose window
      for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2, q = 2 + r * 1.75; dec(Math.cos(a) * q, Math.sin(a) * q + 0.55, -0.05, 1.1, 1.1, 0.06, r === 1 ? 'paneV' : 'paneR', { rz: a }); }
    });
    for (const [x, z] of [[-3.2, -26.2], [3.2, -26.2], [-6.6, -30], [6.6, -30], [-15.6, 20], [15.6, -20]]) put(x, Math.abs(x) < 7 ? 0.9 : 0, z, (b, dec) => { // candles
      for (let i = 0; i < 7; i++) { const h = 0.2 + (i * 37 % 5) * 0.09, dx = (i - 3) * 0.2, dz = (i * 13 % 3) * 0.17; dec(dx, h, dz, 0.09, h, 0.09, 'wax'); dec(dx, h + 0.11, dz, 0.04, 0.1, 0.04, 'flame'); }
    });
    sign('NOTHING IS FORGIVEN', 0, 6.65, 27.96, PI, 0.6, 'dead');
  }

  // ---------- Last Stop: an abandoned underground station ----------
  const P = 1.2 / V; // platforms stay low enough to jump onto from the track
  function metro({ box, deco, sign, steps, pair }) {
    const TOP = 11;
    box(0, 0, 0, 92, 1, 36, 'ballast');
    for (const s of [-1, 1]) {
      box(0, TOP + 1, s * 18.5, 92, 13, 1, 'ceramic'); box(s * 45.5, TOP + 1, 0, 1, TOP - 4.4, 36, 'dark'); box(s * 45.5, 5.4, 0, 1, 6.4, 6, 'dark');
      box(0, P, s * 14.5, 76, P, 7, 'tile');   // side platforms
      for (const e of [3.95, 10.95]) deco(0, P + 0.012, s * e, 76, 0.02, 0.1, 'paint'); // edge lines
      box(s * 42, TOP, 0, 6, TOP, 6, 'ceramic'); // end wall between the tunnels
      for (const t of [-1, 1]) { // tunnel mouths
        box(s * 42, TOP, t * 14.5, 6, TOP, 7, 'ceramic'); box(s * 42, TOP, t * 7, 6, TOP - 5.4, 8, 'ceramic');
        box(s * 45.5, 5.4, t * 14.5, 1, 6.4, 7, 'dark');
        deco(s * 38.97, 5.5, t * 7, 0.04, 0.08, 8, 'red'); sign('TURN BACK', s * 38.94, 6.5, t * 7, s * -PI / 2, 0.8, 'red');
        // Past the edge the tunnels go on, and meet: a way round, for whoever is fast enough
        box(s * 56, 5.4, t * 11.5, 20, 6.4, 1, 'ceramic'); deco(s * 46, 5.3, t * 7, 0.05, 0.1, 8, 'red');
        for (const x of [49, 55, 61]) deco(s * x, 3.4, t * 10.97, 1.6, 0.07, 0.05, 'red');
        for (const e of [6.4, 7.6]) deco(s * 52, 0.13, t * e, 14, 0.13, 0.08, 'steel');
        for (let i = 0; i < 9; i++) deco(s * (46.4 + i * 1.4), 0.05, t * 7, 0.3, 0.06, 2.2, 'wood');
      }
      box(s * 56, 0, 0, 20, 1, 24, 'ballast'); box(s * 56, 6.4, 0, 20, 1, 24, 'dark'); box(s * 66.5, 6.4, 0, 1, 7.4, 24, 'dark'); box(s * 51.5, 5.4, 0, 11, 5.4, 6, 'ceramic');
      deco(s * 61.5, 5.38, 0, 4, 0.05, 0.25, 'cold'); sign('THEY SEE YOU', s * 65.95, 3, 0, s * -PI / 2, 1.1, 'dead');
      for (const e of [6.4, 7.6]) deco(0, 0.13, s * e, 90, 0.13, 0.08, 'steel'); // rails
      for (let i = -32; i <= 32; i++) deco(i * 1.4, 0.05, s * 7, 0.3, 0.06, 2.2, 'wood');
    }
    box(0, P, 0, 76, P, 8, 'tile'); // island platform
    box(0, TOP + 1, 0, 92, 1, 36, 'dark');
    // Mezzanine across the middle, stairs down to all three platforms
    const M = 6.2;
    box(0, M, 0, 14, 0.7, 36, 'tile');
    for (const s of [-1, 1]) {
      steps('x', -s, s * 18, 0, P, M, 11, 3.6, 'tile', 1);
      steps('x', -s, s * 18, s * 16, P, M, 11, 3, 'tile', 1);
      box(s * 6.85, M + LIP, 0, 0.3, LIP, 36, 'dark'); deco(s * 6.85, M + 0.8, 0, 0.05, 0.05, 36, 'steel');
      for (let z = -17.5; z <= 17.5; z += 1.4) deco(s * 6.85, M + 0.8, z, 0.04, 0.55, 0.04, 'steel');
      sign('LAST STOP', s * 7.02, 5.86, 0, s * PI / 2, 0.42, 'cold');
    }
    pair(2.4, M, 9, (b) => b(0, 1.2, 0, 0.8, 1.2, 6, 'steel')); // ticket gates
    pair(-3.2, M, 14, (b, dec) => { b(0, 2.8, 0, 3.6, 2.8, 3.6, 'dark'); dec(0, 2.4, -1.82, 2.8, 1, 0.04, 'cold'); });
    box(0, M + 2, 0, 3, 2, 0.6, 'ceramic');
    pair(-3.4, M, 5, (b) => b(0, 0.95, 0, 1.3, 0.95, 5, 'steel')); pair(3.6, M, 14.5, (b) => b(0, 1.4, 0, 2.6, 1.4, 1.2, 'rubber')); // benches and luggage
    // Columns along the island, vending machines, benches and shut kiosks
    for (const x of [-34, -26, 26, 34]) box(x, TOP, 0, 1.1, TOP - P, 1.1, 'ceramic');
    const vend = (tone) => (b, dec) => { b(0, 2.3, 0, 3, 2.3, 1.3, 'dark'); dec(0, 2, -0.67, 2.5, 1.2, 0.04, tone); };
    pair(-30, P, 17.6, vend('violet')); pair(-8, P, 17.6, vend('cold'));
    for (const [x, z] of [[-30, 0], [-14, -13.4], [-33, -13]]) pair(x, P, z, (b) => b(0, 0.95, 0, 5, 0.95, 1.3, 'steel'));
    pair(-24, P, 14, (b, dec) => { b(0, 2.6, 0, 3.6, 2.6, 2.8, 'dark'); dec(0, 2.45, 0, 3.64, 0.05, 2.84, 'red'); });
    // Two dead trains. Doors stand open and the glass is gone, so you can run through or over them.
    for (const s of [-1, 1]) {
      const z0 = s * 7, cx = s * -19, L = 32, WIDE = 4.6;
      box(cx, P, z0, L, 0.5, WIDE, 'train');
      box(cx, 4.7, z0, L, 0.3, WIDE, 'train');
      for (const e of [-1, 1]) {
        const z = z0 + e * (WIDE / 2 - 0.06);
        box(cx + e * (L / 2 - 0.06), 4.4, z0, 0.12, 4.4 - P, WIDE, 'train'); // ends
        for (let i = 0; i < 4; i++) {
          const x = cx - 12 + i * 8;
          box(x, P + 0.75, z, 5.4, 0.75, 0.12, 'train'); box(x, 4.4, z, 5.4, 0.6, 0.12, 'train');
          for (const q of [-2.64, 0, 2.64]) box(x + q, 4.4, z, 0.12, 4.4 - P, 0.12, 'train');
          deco(x, P + 0.6, z + e * 0.065, 5.4, 0.08, 0.015, 'red');
          if (i % 2) box(x, P + LIP, z - e * 0.4, 3.4, LIP, 0.6, 'rubber'); // seats
        }
        deco(cx + s * (L / 2 + 0.01), 2.0, z0 + e * 1.5, 0.04, 0.28, 0.5, e * s > 0 ? 'cold' : 'red');
      }
      for (let i = 0; i < 4; i++) deco(cx - 12 + i * 8, 4.36, z0, 3, 0.04, 0.16, i === 1 ? 'cold' : 'dim');
    }
    // Pipes, ceiling beams to grapple, strip lights
    for (const x of [-32, -20, 20, 32]) box(x, 10, 0, 0.6, 0.6, 36, 'steel');
    for (const s of [-1, 1]) { deco(0, 10.6, s * 4, 88, 0.3, 0.25, 'steel'); deco(0, 10.2, s * 10.6, 88, 0.2, 0.18, 'rubber'); }
    for (const x of [-36, -28, -16, 16, 24, 36]) for (const s of [-1, 1]) deco(x, 9.2, s * 13.5, 4, 0.06, 0.2, (x + s * 3) % 5 ? 'dim' : 'cold');
    for (const s of [-1, 1]) { sign('LAST STOP', s * -26, 4.6, s * -17.96, s > 0 ? 0 : PI, 1.9, 'cold'); sign('NO SERVICE', s * 26, 4.4, s * -17.96, s > 0 ? 0 : PI, 1.2, 'red'); }
  }

  // ---------- Skyline: rooftops above the clouds ----------
  function skyline({ box, deco, sign, steps, pair, both, twice }) {
    const roof = (x, y, z, w, d) => { // a building with a kerb round its roof
      box(x, y, z, w, 44, d, 'concrete');
      deco(x, y - 1.2, z, w + 0.16, 0.1, d + 0.16, 'red');
      for (const [cx, cz, cw, cd] of [[x, z - d / 2 + 0.15, w, 0.3], [x, z + d / 2 - 0.15, w, 0.3], [x - w / 2 + 0.15, z, 0.3, d], [x + w / 2 - 0.15, z, 0.3, d]]) box(cx, y + LIP, cz, cw, LIP, cd, 'dark');
      for (let f = 1; f < 9; f++) for (const s of [-1, 1]) { deco(x, y - 1.6 - f * 3.4, z + s * (d / 2 + 0.02), w * 0.86, 1.3, 0.04, 'windows'); deco(x + s * (w / 2 + 0.02), y - 1.6 - f * 3.4, z, 0.04, 1.3, d * 0.86, 'windows'); }
    };
    roof(0, 0, 0, 24, 22);
    roof(-33, 2, 0, 22, 26); roof(33, 2, 0, 22, 26);
    roof(4, 6, -29, 26, 18); roof(-4, 6, 29, 26, 18);
    roof(-28, 11, -31, 12, 12); roof(28, 11, 31, 12, 12);
    // Past the edge: four more, close enough to jump to
    for (const s of [-1, 1]) {
      roof(s * -57, 2, s * -18, 14, 14); roof(s * 22, 4, s * -50, 14, 12);
      sign('THEY SEE YOU', s * -49.86, -1.6, s * -18, s * PI / 2, 1.6, 'red');
      pair(s * -60, 2, s * -20, (b) => b(0, 2.6, 0, 4, 2.6, 6, 'dark')); pair(s * 24, 4, s * -52, (b) => b(0, 2.2, 0, 6, 2.2, 3, 'steel'));
    }
    // Ways across: stairs in the air, and long billboards to run along
    for (const s of [-1, 1]) {
      for (const [z, wide] of [[7, 2.6], [-4.4, 1.6]]) steps('x', s, s * 10.5, -s * z, 0, 2 + LIP, 12, wide, 'steel', 0.4);
      steps('z', -s, s * 6, s * -10.6, 0, 6 + LIP, 9.8, 3, 'steel', 0.5);
      steps('x', -s, s * -8.6, s * -29, 6, 11 + LIP, 13.8, 1.8, 'steel', 0.5);
    }
    both(-20, 12, -15, 0.7, 9, 17, 'dark'); both(-20, 3, -8, 0.4, 44, 0.4, 'steel'); both(-20, 3, -22, 0.4, 44, 0.4, 'steel');
    for (const s of [-1, 1]) for (const e of [-1, 1]) {
      sign(s < 0 ? 'STAY AWAKE' : 'VANTA', s * 20 + e * 0.38, 7.8, s * 15, e * PI / 2, s < 0 ? 3 : 4.2, s < 0 ? 'red' : 'violet');
    }
    // Plant rooms, air units, tanks
    box(0, 4.6, 0, 4, 4.6, 4, 'concrete'); deco(0, 4.5, 0, 4.06, 0.06, 4.06, 'red');
    const unit = (w, h, d, kind) => (b) => b(0, h, 0, w, h, d, kind);
    pair(-7, 0, 5, unit(4, 1.6, 2.4, 'steel')); pair(8, 0, 6, unit(2.4, 2.8, 5, 'dark')); pair(-3, 0, -8, unit(5, 1.2, 1.4, 'steel'));
    pair(-31, 2, -7, unit(6, 2.9, 4.6, 'dark')); pair(-29, 2, 6, unit(2.4, 1.5, 6, 'steel')); pair(-39, 2, 6, unit(5, 3.6, 5, 'concrete')); pair(-25.5, 2, 0, unit(1.4, 1.2, 5, 'steel'));
    pair(9, 6, -30, unit(5, 2.8, 5, 'dark')); pair(-3, 6, -26, unit(5, 1.4, 1.8, 'steel')); pair(2, 6, -34.5, unit(1.4, 3.2, 5, 'concrete'));
    pair(-30, 11, -33, unit(3.8, 2.3, 3.8, 'steel'));
    // Masts and a crane: high things to grapple
    both(-38.5, 24, -10, 0.8, 22, 0.8, 'steel'); both(12.5, 25, -35.5, 0.8, 19, 0.8, 'steel');
    box(0, 20, 0, 0.9, 1, 72, 'steel'); box(0, 20, 0, 70, 1, 0.9, 'steel');
    twice(38.5, 24.3, 10, 0.3, 0.3, 0.3, 'red'); twice(-12.5, 25.3, 35.5, 0.3, 0.3, 0.3, 'red');
    // The rest of the city
    let seed = 7;
    const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 44; i++) {
      const a = i / 44 * PI * 2 + R() * 0.1, r = 72 + R() * 58, w = 9 + R() * 10, d = 9 + R() * 10, top = -6 + R() * 42;
      deco(Math.cos(a) * r, top, Math.sin(a) * r, w, top + 60, d, 'city');
      if (i % 4 === 0) deco(Math.cos(a) * r, top + 5, Math.sin(a) * r, 0.25, 5, 0.25, 'red');
    }
  }

  // ---------- Black Mile: a broken motorway in the sky ----------
  function blackmile({ box, sign, steps, pair, both, twice }) {
    // The main road, snapped in the middle, with slabs still hanging in the gap
    both(0, 0, 30, 16, 1.4, 40, 'asphalt');
    both(-5, -0.5, 7, 5, 1.2, 5, 'asphalt'); both(4.6, -1, 5.2, 4, 1.2, 4, 'asphalt'); box(0, -0.7, 0, 5, 1.2, 4, 'asphalt');
    // Two high roads, linked by a flyover and by ramps
    both(20, 6, -8, 10, 1.2, 64, 'asphalt');
    box(0, 6, 0, 30, 1, 5, 'asphalt');
    for (const [dir, z] of [[1, 18], [-1, -18], [-1, 36], [1, -36]]) steps('x', dir, dir * 7.9, z, 0, 6, 7.2, 5, 'concrete', 1);
    // Past the edge: where the road went on, and a lane that never got finished
    both(0, -1, 63, 14, 1.4, 14, 'asphalt'); both(0, -2.4, 63, 6, 44, 3, 'concrete'); both(-4.5, 0.4, 61, 3, 1.4, 5, 'container2');
    both(36, 4, -14, 8, 1.2, 22, 'asphalt'); both(36, 2.8, -14, 3, 48, 3, 'concrete'); both(39.8, 4.7, -14, 0.3, 0.7, 16, 'concrete'); both(35, 5, -8, 3.4, 1, 0.5, 'concrete');
    // Piers down into the cloud
    both(0, -1.4, 18, 7, 44, 3, 'concrete'); both(0, -1.4, 42, 7, 44, 3, 'concrete');
    both(20, 4.8, -28, 4, 50, 3, 'concrete'); both(20, 4.8, 6, 4, 50, 3, 'concrete');
    // Crash barriers, with gaps
    for (const s of [-1, 1]) { both(s * 7.8, 0.7, 29.5, 0.3, 0.7, 10, 'concrete'); both(s * 7.8, 0.7, 46, 0.3, 0.7, 8, 'concrete'); }
    both(24.8, 6.7, -28, 0.3, 0.7, 22, 'concrete'); both(24.8, 6.7, 6, 0.3, 0.7, 30, 'concrete'); both(15.2, 6.7, -12, 0.3, 0.7, 12, 'concrete');
    for (const [x, y, z] of [[4.5, 0, 14], [-1.5, 0, 34], [18.5, 6, 2]]) pair(x, y, z, (b) => b(0, 1, 0, 6, 1, 0.7, 'concrete')); // blocks left across the lanes
    // Lorries: one across the lanes, one parked on the high road, one that lost its trailer
    const lorry = (kind, cab) => (b) => { b(0, 4.1, 0, 2.9, 2.95, 12, kind); b(0, 1.15, 0.6, 2.2, 1.15, 13, 'rubber'); if (cab) b(0, 3.1, 8.2, 2.8, 3.1, 2.8, 'dark'); };
    pair(3.6, 0, 24, lorry('container', true)); pair(17.8, 6, -22, lorry('container2', false));
    pair(-3.3, 0, 39, (b) => b(0, 2.9, 0, 16, 2.9, 2.9, 'container2')); // keeps the two spawns out of each other's sight
    // Burnt-out cars
    const car = (x, y, z, along) => pair(x, y, z, (b, dec) => { // along: 1 when it points down the road
      b(0, 0.85, 0, along ? 1.9 : 4.3, 0.65, along ? 4.3 : 1.9, 'rubber'); b(0, 1.45, 0, along ? 1.6 : 2.2, 0.6, along ? 2.2 : 1.6, 'dark');
      dec(along ? 0 : 2.16, 0.75, along ? 2.16 : 0, along ? 1.6 : 0.03, 0.09, along ? 0.03 : 1.6, 'red');
    });
    car(-4.2, 0, 21, 1); car(-4.8, 0, 30, 0); car(5, 0, 43, 1); car(22.4, 6, -8, 1); car(17.6, 6, 14, 1); car(21.5, 6, -34, 0);
    // Sign gantries, lamp posts
    for (const z of [22, 44]) { both(0, 12.4, z, 34, 0.5, 0.4, 'steel'); both(-8.6, 12, z, 0.4, 13, 0.4, 'steel'); both(8.6, 12, z, 0.4, 13, 0.4, 'steel'); }
    both(-3.6, 11.9, 22, 7, 3, 0.2, 'dark'); both(4.2, 11.9, 44, 6, 3, 0.2, 'dark');
    for (const s of [-1, 1]) {
      const turn = s > 0 ? 0 : PI;
      sign('EXIT 9', s * -3.6, 10.9, s * 22.12, turn, 1.2, 'red'); sign('NO WAY BACK', s * -3.6, 9.65, s * 22.12, turn, 0.75, 'cold');
      sign('ROAD ENDS', s * 4.2, 10.4, s * 44.12, turn, 1.1, 'red'); sign('ROAD ENDS', s * 4.2, 10.4, s * 43.88, turn + PI, 1.1, 'red');
    }
    for (const z of [-34, -18, 2, 18]) { both(25.3, 12, z, 0.16, 13, 0.16, 'steel'); twice(24.2, 12.1, z, 2.4, 0.1, 0.2, 'steel'); twice(23.4, 12, z, 0.9, 0.05, 0.16, z === 2 ? 'cold' : 'dim'); }
    // Lane paint
    for (const x of [-3.2, 3.2]) for (let z = 12; z < 50; z += 4) twice(x, 0.012, z, 0.1, 0.02, 1.7, 'paint');
    for (let z = -38; z < 24; z += 4) twice(20, 6.012, z, 0.1, 0.02, 1.7, 'paint');
  }

  const mirror = (a) => [...a, ...a.map((s) => ({ x: -s.x, y: s.y, z: -s.z, yaw: s.yaw + PI }))];
  // The rest of a map's plan, enlarged to match: lights reach further, and fog and the menu camera sit further off
  function add(name, m) {
    const M = m.mood, spot = ([x, y, z]) => [x * K, y * V, z * K];
    TV.World.add(name, {
      ...m, size: K, build: (raw) => m.build(kit(raw)), lamps: m.lamps.map(spot), edge: [m.edge[0] * K, m.edge[1] * K, (m.edge[2] || Infinity) * V],
      lights: m.lights.map(([x, y, z, tone, strength, reach]) => [...spot([x, y, z]), tone, strength * K * K, reach * K]),
      mood: { ...M, fog: [M.fog[0] * V, M.fog[1] * K], view: [M.view[0] * K, M.view[1] * V, M.view[2] * V] },
    });
  }

  add('mall', {
    name: 'Dead Mall', note: 'Two floors, escalators, indoors', build: mall, edge: [43.2, 26.2, 12.35],
    teams: [[at(-37, 0, 4.5, EAST), at(-37, 0, -4.5, EAST), at(-36, 0, 10, EAST)], [at(37, 0, -4.5, WEST), at(37, 0, 4.5, WEST), at(36, 0, -10, WEST)]],
    ffa: mirror([at(-37, 0, 4, EAST), at(-32, 0, -18, SOUTH), at(0, 0, -18, SOUTH), at(-37, 6, 0, EAST), at(-16, 6, -18, SOUTH), at(-30, 6, 17, NORTH)]),
    mood: { hemi: 4.6, ground: 0x343842, moon: 6.5, fog: [24, 120], view: [30, 9.2, 4] },
    lamps: [[-26, 5, 0], [26, 5, 0], [0, 10.4, -11], [0, 10.4, 11]],
    lights: [[-20, 4.4, -9, RED, 110, 30], [0, 10.8, 0, COLD, 200, 40], [20, 4.4, 9, VIOLET, 120, 30], [-30, 10, 12, VIOLET, 110, 30], [30, 10, -12, RED, 90, 30]],
  });
  add('requiem', {
    name: 'Requiem', note: 'Ruined cathedral, indoors', build: requiem, edge: [18.2, 35.2, 20.4],
    teams: [[at(0, 0, 28, NORTH), at(-4.5, 0, 28, NORTH), at(4.5, 0, 28, NORTH)], [at(0, 0.9, -31, SOUTH), at(-4.5, 0.9, -31, SOUTH), at(4.5, 0.9, -31, SOUTH)]],
    ffa: [at(0, 0, 28, NORTH), at(0, 0.9, -31, SOUTH), at(-13, 0, 24, NORTH), at(13, 0, -24, SOUTH), at(13, 7, 24, NORTH), at(-13, 7, -24, SOUTH), at(0, 7, 30, NORTH), at(-13, 0, -4, EAST), at(13, 0, 8, WEST), at(-13, 7, 18, NORTH), at(13, 7, -18, SOUTH)],
    mood: { hemi: 4.4, ground: 0x343740, moon: 8.5, fog: [20, 105], view: [15, 12, 5] },
    lamps: [[-15.5, 4, 14], [15.5, 4, -14], [0, 9.5, 31], [0, 5, -32]],
    lights: [[0, 10.6, 11, 0xffa05a, 110, 34], [0, 10.6, -11, 0xffa05a, 110, 34], [-14, 13, 0, VIOLET, 160, 34], [14, 13, 6, RED, 130, 34], [0, 4, -26, 0xff8a4a, 60, 20]],
  });
  add('metro', {
    name: 'Last Stop', note: 'Underground station, indoors', build: metro, edge: [46, 19],
    teams: [[at(-37, P, 1.8, EAST), at(-37, P, 14, EAST), at(-37, P, -14, EAST)], [at(37, P, -1.8, WEST), at(37, P, -14, WEST), at(37, P, 14, WEST)]],
    ffa: mirror([at(-37, P, 2, EAST), at(-37, P, 14, EAST), at(-20, P, -14, EAST), at(-30, 0, -7, EAST), at(-3, 6.2, -16, EAST), at(-20, 4.7, 7, EAST)]),
    mood: { hemi: 4.9, ground: 0x3a3e47, moon: 0, fog: [18, 95], view: [24, 8.5, 3] },
    lamps: [[-38.4, 4.6, 7], [38.4, 4.6, -7], [-38.4, 4.6, -7], [38.4, 4.6, 7]],
    lights: [[-26, 7.6, 12, COLD, 170, 36], [26, 7.6, -12, COLD, 170, 36], [0, 9.8, 0, PALE, 120, 28], [-26, 5, -13, VIOLET, 120, 30], [26, 7, 12, RED, 90, 30]],
  });
  add('skyline', {
    name: 'Skyline', note: 'Rooftops, open air', build: skyline, edge: [47, 41],
    teams: [[at(-41, 2, 0, EAST), at(-40, 2, -10, EAST), at(-36, 2, 10.5, EAST)], [at(41, 2, 0, WEST), at(40, 2, 10, WEST), at(36, 2, -10.5, WEST)]],
    ffa: mirror([at(-41, 2, 0, EAST), at(-35, 2, 10.5, NORTH), at(14, 6, -25, SOUTH), at(-5, 6, -34, SOUTH), at(-25, 11, -28, SOUTH), at(-9, 0, -8, EAST)]),
    mood: { hemi: 4, moon: 5.6, fog: [40, 210], view: [58, 24, 2] },
    lamps: [[-26, 13, -26], [26, 13, 26], [2.6, 5.4, 0], [-2.6, 5.4, 0]],
    lights: [[-17.5, 8, -15, RED, 60, 26], [17.5, 8, 15, VIOLET, 60, 26], [-33, 8, 0, COLD, 30, 22], [33, 8, 0, COLD, 30, 22]],
  });
  add('blackmile', {
    name: 'Black Mile', note: 'Broken motorway, open air', build: blackmile, edge: [28.5, 53],
    teams: [[at(0, 0, 47, NORTH), at(-5, 0, 47, NORTH), at(-2.5, 0, 48, NORTH)], [at(0, 0, -47, SOUTH), at(5, 0, -47, SOUTH), at(2.5, 0, -48, SOUTH)]],
    ffa: mirror([at(0, 0, 47, NORTH), at(-5.8, 0, 35, NORTH), at(20, 6, 20, NORTH), at(22.5, 6, -38, SOUTH), at(22.5, 6, -14, SOUTH), at(-1, 0, 13, SOUTH)]),
    mood: { hemi: 4.8, ground: 0x30333d, moon: 6.6, fog: [34, 185], view: [56, 22, 2] },
    lamps: [[7, 1.4, 12], [-7, 1.4, -12], [16, 7.4, -39], [-16, 7.4, 39]],
    lights: [[23, 11.5, 2, COLD, 60, 26], [-23, 11.5, -2, COLD, 60, 26], [0, 9, 26, RED, 34, 24], [0, 9, -26, RED, 34, 24]],
  });
})();

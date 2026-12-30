// Express: three enormous trains side by side at night, and nobody at the controls. You fight on the flat cars, through the coaches and
// along the roofs, and jump from one train to the next. The trains stand still and the land goes by, see rush.js. Under the wheels it
// is over at once. The red train and the blue one are the same, turned by half a circle, and so is the grey one between them, with a
// twin gun in the middle whose barrels you can run along.
(() => {
  const { both, kit, at, turned, dice, EAST, WEST, NORTH, SOUTH, COLD, RED, AMBER } = TV.Draft, PI = Math.PI;
  const BED = -4.6, IN = 10, NEAR = 15, FAR = 35, MID = (NEAR + FAR) / 2, END = 93; // the middle train reaches from -IN to IN, the others from NEAR to FAR
  const CARS = [[-93, -64], [-61.6, -32.6], [-30.2, -1.2], [1.2, 30.2], [32.6, 61.6], [64, 93]], MIDDLE = [[-93, -57.7], [-55.3, -20]];

  // The floor of one car with all that is under it
  function chassis(k, x0, x1, z0, z1, kind, holes) {
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    k.slab(x0, z0, x1, z1, 0, 0.4, kind, holes);
    k.b(x, -0.4, z, w - 0.6, 1, d - 0.8, 'dark'); k.d(x, -1.4, z, w - 3, 0.7, d - 5, 'rubber');
    for (const e of [-1, 1]) { k.d(x, 0.03, z + e * (d / 2 - 0.09), w, 0.05, 0.1, 'red'); k.d(x + e * (w / 2 - 0.09), 0.03, z, 0.1, 0.05, d, 'red'); k.d(x, -0.7, z + e * (d / 2 - 0.36), w - 1, 0.16, 0.1, 'steel'); }
    for (const e of [-1, 1]) { // the wheels, in fours
      const c = x + e * (w / 2 - 6);
      for (const s of [-1, 1]) { k.d(c, -1.9, z + s * (d / 2 - 1.3), 8.2, 0.7, 0.4, 'steel'); for (const t of [-1, 1]) { const o = { r: 1.35, h: 0.34, n: 16, rx: PI / 2, mat: 'steel' }; k.p('tube', c + t * 2.2, BED + 1.7, z + s * (d / 2 - 1.75), o); k.p('tube', c + t * 2.2, BED + 1.7, z + s * (d / 2 - 1.55), { ...o, r: 0.5, h: 0.3, mat: 'rubber' }); } }
      for (const t of [-1, 1]) k.d(c + t * 2.2, BED + 1.9, z, 0.4, 0.4, d - 3.4, 'dark');
      k.d(x + e * (w / 2 + 0.2), -0.6, z - 6, 0.7, 0.7, 0.7, 'rubber'); k.d(x + e * (w / 2 + 0.2), -0.6, z + 6, 0.7, 0.7, 0.7, 'rubber');
    }
  }
  // Between two cars
  const couple = (k, x0, x1, z, wide = 5) => { k.b((x0 + x1) / 2, 0, z, x1 - x0, 0.24, wide, 'plank'); k.d((x0 + x1) / 2, -0.7, z, x1 - x0 + 1, 0.7, 0.9, 'steel'); for (const e of [-1, 1]) { k.d((x0 + x1) / 2, 0.02, z + e * (wide / 2 - 0.08), x1 - x0, 0.05, 0.08, 'amber'); k.p('wire', 0, 0, 0, { pts: [[x0, -0.6, z + e * 3.4], [(x0 + x1) / 2, -1.5, z + e * 3.4], [x1, -0.6, z + e * 3.4]], t: 0.07, mat: 'rubber', seg: 8 }); } };
  // A container. open: without its ends, so that you can walk through
  const crate = (k, x, y, z, long, along, kind, open, W = 2.5, H = 2.6) => {
    const put = (a, top, b, w, h, d, m, f = k.b) => (along ? f(x + a, y + top, z + b, w, h, d, m) : f(x + b, y + top, z + a, d, h, w, m));
    if (!open) put(0, H, 0, long, H, W, kind);
    else { put(0, H, 0, long, 0.14, W, kind); for (const e of [-1, 1]) put(0, H - 0.14, e * (W / 2 - 0.06), long, H - 0.14, 0.12, kind); put(0, H - 0.16, 0, 2, 0.05, 0.14, 'amber', k.d); }
    for (const e of [-1, 1]) { put(e * (long / 2 - 0.05), H + 0.02, 0, 0.16, 0.14, W + 0.06, 'dark', k.d); for (const s of [-1, 1]) put(e * (long / 2 - 0.05), H, s * (W / 2 - 0.03), 0.16, H, 0.14, 'dark', k.d); if (!open) for (const s of [-0.7, -0.25, 0.25, 0.7]) put(e * (long / 2 + 0.05), H - 0.2, s, 0.05, H - 0.4, 0.05, 'steel', k.d); }
  };
  const box = (k, x, z, w, h, d, kind = 'wood', y = 0) => { k.b(x, y + h, z, w, h, d, kind); if (kind === 'wood') { k.d(x, y + h + 0.01, z, w + 0.04, 0.08, 0.14, 'dark'); k.d(x, y + h * 0.5, z, w + 0.05, 0.12, d + 0.05, 'dark'); } };

  function build(raw) {
    const c = kit(raw), R = dice(913);
    both(raw, (k) => {
      const red = k.fx > 0, paint = red ? 'container' : 'container2', hull = red ? 'hullred' : 'hull', r = dice(red ? 71 : 72);
      // ---------- The red train, or the blue one ----------
      CARS.forEach(([x0, x1], i) => { chassis(k, x0, x1, -FAR, -NEAR, ['plank', 'bridge', 'boards', 'bridge', 'plank', 'bridge'][i]); if (i) couple(k, CARS[i - 1][1], x0, -MID); if (i !== 2) k.rail('x', -FAR + 0.2, x0 + 0.3, x1 - 0.3, 0); });
      for (const e of [-1, 1]) k.rail('z', e * (END - 0.2), -FAR + 0.4, -NEAR - 0.4, 0);

      // The guard's van: a hall with wide doors on every side, where a team starts
      { const x0 = -91, x1 = -67, z0 = -32.4, z1 = -17.6, H = 5, mid = (x0 + x1) / 2;
        for (const z of [z0, z1]) k.wall('x', z, x0, x1, 0, H, paint, [[-85.5, 5, 0, 3.4], [-72.5, 5, 0, 3.4], [-79, 3, 1.1, 2.6]], 0.3);
        k.wall('z', x0, z0, z1, 0, H, paint, [[-MID, 4, 0, 3.4]], 0.3); k.wall('z', x1, z0, z1, 0, H, paint, [[-28.6, 4, 0, 3.4], [-20.6, 3.4, 0, 3.4]], 0.3);
        k.slab(x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3, H + 0.4, 0.4, 'bridge', [[-77.6, -32.2, -69, -29.6]]); k.stairs('x', 1, -78.4, -30.9, 0, H + 0.4, 9, 2.4, 'steel'); // up through the roof
        for (const z of [z0, z1]) { const e = z === z0 ? -1 : 1; for (const [a, s] of [[-85.5, -1], [-72.5, 1]]) { k.d(a + s * 3.4, 3.5, z + e * 0.28, 4.2, 3.5, 0.1, hull); k.d(a, 3.66, z + e * 0.3, 11, 0.14, 0.1, 'steel'); } k.d(mid, 1, z + e * 0.17, 23.6, 0.3, 0.03, 'stripe'); }
        k.s('VESPER LINE', -79, 3.4, z1 + 0.18, 0, 0.8, 'dead'); k.s('VESPER LINE', -79, 3.4, z0 - 0.18, PI, 0.8, 'dead');
        box(k, -80.4, -21, 1.6, 1.2, 1.6); box(k, -80.6, -22.8, 1.1, 0.8, 1.2); box(k, -70, -24.6, 2, 1.4, 2.6); box(k, -86.6, -20, 1.3, 1, 1.3); for (let i = 0; i < 4; i++) { k.b(-88.6 + i * 1.02, 2.1, -31.8, 0.96, 2.1, 0.7, 'steel'); k.d(-88.6 + i * 1.02, 1.8, -31.43, 0.5, 0.05, 0.02, 'dark'); }
        for (const x of [-85.5, -72.5]) { k.d(x, H - 0.12, -MID, 0.3, 0.08, 5, 'mains'); k.d(x, H, -MID, 0.6, 0.14, 5.4, 'dark'); }
        for (const x of [-88, -83]) k.b(x, H + 1.2, -21, 1.4, 0.8, 1.4, 'steel'); }

      // A flat car with containers
      crate(k, -54, 0, -31.8, 12.2, true, 'container2'); crate(k, -51, 2.6, -31.8, 6.1, true, 'container'); crate(k, -45.6, 0, -23.4, 9, true, paint, true, 3.6, 3); crate(k, -36, 0, -30, 6.1, false, 'hull');
      crate(k, -56.6, 0, -20.2, 6.1, false, 'hull'); box(k, -52.6, -18, 2.2, 1.1, 1.6); box(k, -35.4, -18.6, 1.6, 1.3, 2.4); box(k, -44, -31, 1.8, 1.3, 1.8); box(k, -41.8, -32.6, 1.3, 0.9, 1.3);
      k.b(-40, 0, -12.5, 3.6, 0.3, 5, 'plank'); for (const e of [-1, 1]) k.d(-40 + e * 1.72, 0.03, -12.5, 0.08, 0.05, 5, 'amber'); // a way across

      // The night saloon: every window gone, and the bar still lit
      { const x0 = -28, x1 = -3.4, z0 = -32.6, z1 = -17.4, H = 4.4, L = x1 - x0, wins = [], doors = [[-22, 3.4, 0, 3.2], [-9.4, 3.4, 0, 3.2]];
        for (let x = -26.4; x < x1 - 1; x += 2.6) if (doors.every(([a]) => Math.abs(x - a) > 2.8)) wins.push([x, 1.9, 1, 3.2]);
        for (const [z, e] of [[z0, -1], [z1, 1]]) { k.wall('x', z, x0, x1, 0, H, hull, [...doors, ...wins], 0.3); k.d((x0 + x1) / 2, 0.9, z + e * 0.17, L, 0.14, 0.03, 'gilt'); k.d((x0 + x1) / 2, H - 0.5, z + e * 0.17, L, 0.5, 0.03, 'rubber'); k.s('NIGHT SALOON', -15.7, H - 0.78, z + e * 0.22, e > 0 ? 0 : PI, 0.36, 'amber'); for (const [a] of doors) k.d(a, 3.34, z + e * 0.18, 3.8, 0.14, 0.06, 'gilt'); }
        for (const [x, e] of [[x0, -1], [x1, 1]]) { k.wall('z', x, z0, z1, 0, H, hull, [[-MID, 4, 0, 3.2]], 0.3); k.d(x + e * 0.17, 0.9, -MID, 0.03, 0.14, 15, 'gilt'); }
        k.slab(x0 - 0.4, z0 - 0.4, x1 + 0.4, z1 + 0.4, H + 0.4, 0.4, 'bridge', [[-27.6, -28.2, -24.8, -19.4]]); k.stairs('z', -1, -26.2, -19, 0, H + 0.4, 9.2, 2.6, 'wood'); // up to the roof
        k.b(-13, H + 1.3, -MID, 16, 0.9, 4.6, hull); for (const e of [-1, 1]) for (let x = -20; x <= -6; x += 2) k.d(x, H + 1.12, -MID + e * 2.31, 1.4, 0.5, 0.03, 'paneA');
        // Inside: the bar along one wall, booths along the other, tables between
        k.b(-15.6, 1.15, -29.4, 8.4, 1.15, 0.8, 'wood'); k.d(-15.6, 1.2, -29.4, 8.7, 0.08, 1.1, 'marble'); k.d(-15.6, 0.5, -28.98, 8.2, 0.06, 0.05, 'amber'); k.b(-15.6, 2.5, -32.1, 8, 2.5, 0.5, 'wood'); for (const y of [1.1, 1.7, 2.3]) { k.d(-15.6, y, -31.76, 7.8, 0.05, 0.3, 'gilt'); for (let i = 0; i < 17; i++) if (r() < 0.75) k.d(-19.2 + i * 0.45, y + 0.3 + r() * 0.12, -31.76, 0.1, 0.32, 0.1, r() < 0.3 ? 'paneR' : r() < 0.4 ? 'paneA' : 'rubber'); }
        for (const x of [-18.4, -16.2, -13.6]) { k.d(x, 0.78, -28.1, 0.42, 0.1, 0.42, 'velvet'); k.d(x, 0.7, -28.1, 0.09, 0.7, 0.09, 'steel'); }
        for (const x of [-18.6, -14.2, -4.9]) { k.b(x, 1.25, -18.5, 0.3, 1.25, 1.9, 'velvet'); k.b(x + 2.2 * (x < -6 ? 1 : -1), 1.25, -18.5, 0.3, 1.25, 1.9, 'velvet'); k.d(x + 1.1 * (x < -6 ? 1 : -1), 0.8, -18.5, 1, 0.08, 1.7, 'wood'); k.d(x + 1.1 * (x < -6 ? 1 : -1), 0.76, -18.5, 0.14, 0.76, 0.14, 'gilt'); k.d(x + 1.1 * (x < -6 ? 1 : -1), 1.02, -18.2, 0.16, 0.2, 0.16, 'amber'); }
        box(k, -9.6, -24.6, 1.5, 0.95, 1.5, 'wood'); k.b(-21.4, 0.95, -23.6, 1.5, 0.95, 1.5, 'wood'); k.d(-15.6, 0.02, -23.6, 14, 0.03, 4, 'velvet');
        for (const x of [-20, -11]) { k.d(x, H, -24.4, 0.05, 0.9, 0.05, 'gilt'); k.p('ring', x, H - 0.95, -24.4, { r: 0.8, t: 0.05, rx: PI / 2, n: 20, mat: 'gilt' }); for (let i = 0; i < 6; i++) k.d(x + Math.cos(i / 6 * 2 * PI) * 0.8, H - 0.76, -24.4 + Math.sin(i / 6 * 2 * PI) * 0.8, 0.1, 0.2, 0.1, 'amber'); } }

      // Two tanks, with a walk along the top
      for (const [a, b] of [[3.4, 13.2], [18.2, 28]]) {
        const x = (a + b) / 2, l = b - a, z = -28, y = 3.9, r0 = 3.3;
        k.p('tube', x, y, z, { r: r0, h: l - 1.6, n: 22, rz: PI / 2, mat: 'hullpale', open: true }); for (const e of [-1, 1]) k.p('ball', x + e * (l / 2 - 0.8), y, z, { w: 2, h: r0 * 2, d: r0 * 2, n: 18, m: 12, mat: 'hullpale' });
        for (const t of [-0.36, 0, 0.36]) k.p('ring', x + t * l, y, z, { r: r0 + 0.03, t: 0.09, ry: PI / 2, n: 26, mat: 'dark' });
        k.p('tube', x, y, z, { r: r0 + 0.02, h: 0.9, n: 22, rz: PI / 2, mat: 'stripe', open: true });
        for (const [w, h] of [[3.4, 6.5], [5, 5.3], [6.2, 3.4]]) k.b(x, y + h / 2, z, l - 0.5, h, w, null); // what stops you
        for (const e of [-1, 1]) { k.b(x + e * l * 0.3, 1.5, z, 1.2, 1.5, 5.4, 'dark'); k.p('tube', x + e * l * 0.2, y + r0 + 0.15, z + 1.1, { r: 0.34, h: 0.4, n: 10, mat: 'dark' }); }
        k.b(x, y + r0 + 0.12, z, l - 1, 0.16, 1.5, 'bridge'); k.s('FLAMMABLE', x, y + 0.5, z + r0 + 0.06, 0, 0.7, 'red');
      }
      k.b(15.7, 7.32, -28, 6.6, 0.16, 1.5, 'plank'); k.b(15.7, 4.9, -28, 2.6, 0.2, 2.6, 'bridge'); for (const e of [-1, 1]) k.b(15.7 + e * 1.2, 4.7, -28 + e * 1.2, 0.2, 4.7, 0.2, 'steel');
      k.stairs('x', 1, 3.4, -21.8, 0, 3.4, 5.6, 2, 'steel'); k.b(10.4, 3.4, -21.8, 2.9, 0.25, 2, 'bridge'); k.stairs('x', 1, 11.8, -21.8, 3.4, 4.9, 2.6, 2, 'steel'); k.b(15.45, 4.9, -24.2, 2.3, 0.2, 6.8, 'bridge'); // steps up beside it
      k.stairs('x', 1, 16.6, -21.8, 4.9, 7.32, 4.2, 2, 'steel', 0.4); k.b(22.2, 7.32, -24.7, 2.8, 0.2, 7.8, 'bridge'); for (const z of [-21, -24]) k.b(23.4, 7.12, z, 0.2, 7.12, 0.2, 'steel');
      box(k, 26, -18.4, 2, 1.3, 2); box(k, 23.6, -17.2, 1.2, 0.8, 1.2); box(k, 3, -17.6, 1.6, 1.2, 1.6); k.b(19, 1.1, -18, 4.4, 1.1, 0.7, 'concrete');

      // Timber
      const logs = (x, z, l, rows) => { for (let j = 0; j < rows.length; j++) { const n = rows[j], y = 0.62 + j * 1.02; for (let i = 0; i < n; i++) k.p('tube', x + (r() - 0.5) * 0.5, y, z + (i - (n - 1) / 2) * 1.2, { r: 0.6, h: l - r() * 0.7, n: 9, rz: PI / 2, mat: 'bark' }); k.b(x, y + 0.56, z, l - 0.4, 1.12, n * 1.2 - 0.2, null); } for (const e of [-0.36, 0.36]) for (const s of [-1, 1]) k.b(x + e * l, 2.6, z + s * (rows[0] * 0.6 + 0.16), 0.22, 2.6, 0.22, 'steel'); };
      logs(41, -29.4, 12, [6, 5, 4]); logs(54.4, -21.4, 9.6, [5, 4]); logs(56, -31.4, 8, [3, 2]); box(k, 45.4, -18.6, 2.4, 1.3, 1.5); box(k, 34.6, -20, 1.7, 1.2, 1.7); k.b(37.8, 1.3, -21.6, 0.9, 1.3, 4.4, 'rust');
      k.b(50, 0, -12.5, 3.6, 0.3, 5, 'plank'); for (const e of [-1, 1]) k.d(50 + e * 1.72, 0.03, -12.5, 0.08, 0.05, 5, 'amber');

      // The mail: a roof on posts, open all round
      { const x0 = 66.4, x1 = 90.6, z0 = -32.6, z1 = -17.4, H = 4.4;
        for (let x = x0 + 0.3; x < x1; x += 7.87) for (const z of [z0, -MID, z1]) { if (z === -MID && (x < 70 || x > 88)) continue; k.b(x, H, z, 0.44, H, 0.44, 'steel'); }
        k.slab(x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3, H + 0.4, 0.4, 'bridge', [[75.6, -28, 81.6, -22], [87.4, -28.4, 89.8, -22]]); for (const [z, e] of [[z0, -1], [z1, 1]]) { k.d((x0 + x1) / 2, H, z + e * 0.3, 24.6, 0.8, 0.12, hull); k.s('NIGHT MAIL', 78.5, H - 0.62, z + e * 0.4, e > 0 ? 0 : PI, 0.5, 'cold'); }
        for (const x of [72, 85]) { k.d(x, H - 0.09, -MID, 0.2, 0.06, 9, 'tube'); k.d(x, H, -MID, 0.44, 0.1, 9.4, 'dark'); }
        for (const [x, z] of [[71.4, -28.8], [85.8, -21.2]]) { k.b(x, 2.3, z, 0.5, 2.3, 4.6, 'steel'); for (let i = 0; i < 9; i++) k.d(x, 0.75 + (i % 3) * 0.72, z - 1.6 + Math.floor(i / 3) * 1.6, 0.6, 0.6, 1.4, i % 4 ? 'paper' : 'linen'); }
        k.b(78.6, 0.95, -19.6, 6, 0.95, 1.4, 'steel'); k.b(78.6, 0.95, -30.4, 6, 0.95, 1.4, 'steel'); for (let i = 0; i < 15; i++) { const x = 67.6 + r() * 21, z = r() < 0.5 ? -31.6 + r() * 3 : -18.4 - r() * 2.6, s = 0.7 + r() * 0.5; if (Math.abs(x - 78.6) > 4) k.p('ball', x, 0.32 * s, z, { w: 1.3 * s, h: 0.8 * s, d: 0.95 * s, ry: r() * 3, n: 8, m: 6, mat: 'linen' }); }
        k.b(78.6, 0.55, -MID, 5, 0.55, 5, 'wood'); k.b(78.6, 2, -MID, 2.8, 1.45, 2.8, 'wood'); k.b(76.8, 3.2, -MID, 0.8, 2.65, 1.6, 'wood'); k.stairs('z', 1, 88.6, -31, 0, H + 0.4, 9, 2.2, 'steel', 0.5); }

      // ---------- The grey train between them ----------
      MIDDLE.forEach(([x0, x1], i) => { chassis(k, x0, x1, -IN, IN, i ? 'bridge' : 'steel'); couple(k, x1, i ? -17.6 : MIDDLE[1][0], 0, 6); });
      // The engine
      { const x0 = -87, x1 = -62, S = 4.4, H = 5.6, mid = (x0 + x1) / 2, L = x1 - x0;
        for (const e of [-1, 1]) { k.wall('x', e * S, x0, x1, 0, H, 'hull', [[-80.6, 4, 0, 3.2], [-68, 4, 0, 3.2], ...[-85, -76.6, -74, -71.6, -64.4].map((x) => [x, 1.5, 1.5, 2.9])], 0.4); k.d(mid, 0.7, e * (S + 0.22), L, 0.5, 0.03, 'stripe'); for (let i = 0; i < 10; i++) k.d(-79 + i * 1.1, 5.4, e * (S + 0.22), 0.7, 0.9, 0.06, 'rubber'); }
        k.wall('z', x1, -S, S, 0, H, 'hull', [[0, 3.4, 0, 3.2]], 0.4); k.b(mid, H + 0.6, 0, L + 0.4, 0.6, S * 2 + 0.4, 'hull'); for (const e of [-1, 1]) k.d(mid, H + 0.5, e * (S + 0.1), L, 0.16, 0.9, 'dark', { rx: e * 0.7 });
        // Its nose, which you can climb
        for (const [i, h] of [1.3, 2.6, 3.9, 5.1].entries()) { k.b(-92.1 + i * 1.32, h, 0, 1.4, h, 8.4 + (i > 1 ? 0.6 : 0), i % 2 ? 'steel' : 'dark'); k.d(-92.84 + i * 1.32, h - 0.2, 0, 0.05, 0.12, 7.6, 'red'); }
        for (const z of [-3.2, 3.2]) { k.p('tube', -92.9, 0.85, z, { r: 0.46, h: 0.3, n: 14, rz: PI / 2, mat: 'dark' }); k.p('tube', -93.02, 0.85, z, { r: 0.36, h: 0.2, n: 14, rz: PI / 2, mat: red ? 'red' : 'mains' }); }
        // The engine room: two blocks, with room to pass on both sides
        for (const x of [-83.8, -73.4]) { k.b(x + 0.6, 1.9, 0, x < -80 ? 3 : 6, 1.9, 2.4, 'rust'); k.d(x + 0.6, 2.3, 0, x < -80 ? 2.4 : 5.2, 0.5, 1.6, 'steel'); for (const e of [-1, 1]) k.d(x + 0.6, 1.1, e * 1.22, x < -80 ? 2 : 4.6, 0.16, 0.04, 'amber'); k.p('tube', x + 0.6, 3.9, 0.3, { r: 0.4, h: 3.2, n: 10, mat: 'pipe' }); }
        for (const e of [-1, 1]) k.p('wire', 0, 0, 0, { pts: [[x0 + 1, 4.9, e * 3.9], [-74, 5, e * 3.9], [x1 - 1, 4.8, e * 3.9]], t: 0.16, mat: 'pipe', n: 7, seg: 6 });
        for (const x of [-84, -77, -70]) { k.b(x, H + 1.8, 0, 2.4, 1.2, 2.4, 'dark'); k.p('tube', x, H + 1.86, 0, { r: 0.9, h: 0.3, n: 14, mat: 'rubber' }); }
        for (const e of [-1, 1]) { k.stairs('x', e, e > 0 ? -76.4 : -65, e * 5.9, 0, H + 0.6, 9.4, 2.2, 'steel', 0.5); k.rail('x', e * (IN - 0.2), -92.6, -58.1, 0); }
        k.s('VESPER', -74, 3.72, S + 0.24, 0, 0.8, 'dead'); k.s('VESPER', -74, 3.72, -S - 0.24, PI, 0.8, 'dead');
        box(k, -60, -7.6, 1.8, 1.3, 1.8); box(k, -60.2, 7.4, 1.6, 1.1, 2.6); k.rail('z', -END + 0.2, -IN + 0.4, -4.6, 0); k.rail('z', -END + 0.2, 4.6, IN - 0.4, 0); }
      // The crane: its arm reaches over all three trains, and what hangs from it is somewhere to land
      k.b(-44, 0.6, 0, 5.6, 0.6, 5.6, 'dark'); k.b(-44, 12.6, 0, 1.8, 12, 1.8, 'stripe'); k.b(-44, 13.8, 0, 1.6, 1.2, 60, 'steel'); k.d(-44, 13.9, 0, 0.5, 0.2, 60, 'red'); for (const e of [-1, 1]) { k.d(-44, 15.6, e * 7, 0.3, 0.3, 15, 'steel', { rx: e * 0.24 }); k.d(-44, 11.2, e * 2.8, 0.5, 0.5, 6, 'stripe', { rx: e * -0.8 }); for (let i = 0; i < 9; i++) k.d(-44, 12.62, e * (4 + i * 3), 1.7, 0.1, 0.3, 'dark'); }
      k.b(-44, 17.4, 0, 0.7, 3.6, 0.7, 'steel'); k.b(-41.4, 5.2, 0, 3, 2.6, 3, 'stripe'); k.d(-39.88, 4.9, 0, 0.05, 1.3, 2.4, 'paneA'); k.b(-41.4, 2.6, 0, 1.6, 2.6, 1.6, 'steel');
      for (const e of [-1, 1]) { const z = e * 12.5; k.b(-50, 6.6, z, 7, 2.6, 2.5, e > 0 ? 'container2' : 'container'); k.d(-50, 6.62, z, 7.1, 0.12, 2.6, 'dark'); for (const [a, b] of [[-3.2, -1.1], [3.2, -1.1], [-3.2, 1.1], [3.2, 1.1]]) k.p('wire', 0, 0, 0, { pts: [[-50 + a, 6.6, z + b], [-49, 10.4, z]], t: 0.045, mat: 'rubber', n: 4 }); k.d(-49, 13.6, z, 0.1, 3.2, 0.1, 'rubber'); k.d(-49, 10.6, z, 0.6, 0.6, 0.6, 'stripe'); k.d(-46.5, 13.5, z, 6, 0.5, 0.5, 'steel'); }
      // What stands around on it
      k.b(-50.6, 2.3, -5.6, 5, 2.3, 2.6, 'rust'); k.d(-50.6, 2.5, -5.6, 3, 0.3, 1.4, 'dark'); k.d(-48.06, 1.6, -5.6, 0.05, 0.3, 1.2, 'amber'); k.b(-34, 2.3, 6, 5, 2.3, 2.6, 'hull'); k.d(-34, 2.5, 6, 3, 0.3, 1.4, 'dark');
      box(k, -51.4, 6.4, 2, 1.3, 2); box(k, -49.6, 7.4, 1.3, 0.9, 1.3); box(k, -35, -6.8, 2.8, 1.2, 1.6); box(k, -29.6, 6.8, 1.6, 1.4, 1.6); box(k, -24.8, -6.2, 2.4, 1.3, 1.5); box(k, -22.4, 7.6, 1.4, 1, 1.4); k.b(-29.4, 1.2, -3.6, 0.8, 1.2, 4, 'concrete');
      // A shell for the gun on its cradle
      for (const z of [2.6, 4.2]) { k.p('tube', -24.4, 1.1, z, { r: 0.62, h: 3, n: 14, rz: PI / 2, mat: 'brass' }); k.p('tube', -21.9, 1.1, z, { r: 0.62, r1: 0.05, h: 2, n: 14, rz: -PI / 2, mat: 'steel' }); } k.b(-23.6, 1.7, 3.4, 5.4, 1.7, 2.9, null); k.d(-24.4, 0.5, 3.4, 3.4, 0.5, 3, 'dark');

      // ---------- Half of the gun ----------
      k.p('tube', -18, 5.2, 0, { r: 0.82, r1: 0.64, h: 23, n: 18, rz: PI / 2, mat: 'steel' }); k.p('tube', -10, 5.2, 0, { r: 1.05, h: 7, n: 18, rz: PI / 2, mat: 'dark' }); k.p('tube', -29.2, 5.2, 0, { r: 0.9, h: 1.7, n: 18, rz: PI / 2, mat: 'dark' }); k.p('tube', -30.1, 5.2, 0, { r: 0.52, h: 0.1, n: 14, rz: PI / 2, mat: 'void' });
      k.b(-18.2, 5.98, 0, 23.6, 1.5, 1.5, null); k.b(-10, 6.2, 0, 7, 1.9, 1.9, null); k.d(-18, 5.99, 0, 22.6, 0.07, 1.1, 'bridge');
      for (const s of [-1, 1]) k.d(-14.6, 4.3, s * 1.1, 0.5, 4.6, 0.4, 'dark', { rx: s * -0.2, rz: 0.5 });
    });

    // ---------- The car in the middle, with the house of the gun ----------
    chassis(c, -17.6, 17.6, -IN, IN, 'steel');
    c.b(0, 0.45, 0, 17, 0.45, 13, 'dark'); c.p('tube', 0, 0.36, 0, { r: 7.9, h: 0.72, n: 36, mat: 'concrete' });
    for (const s of [-1, 1]) {
      c.wall('x', s * 5, -6.4, 6.4, 0.45, 4, 'hull', [[0, 4.4, 0.45, 3.5]], 0.5); c.wall('z', s * 6.4, -5, 5, 0.45, 4, 'hull', [[-s * 2.7, 2.8, 0.45, 3.5]], 0.5);
      c.d(0, 3.7, s * 5.3, 4.8, 0.14, 0.05, 'red'); c.d(s * 3.4, 5.2, s * 5.34, 5, 0.7, 0.03, 'stripe'); c.s('13', -s * 4.4, 4.7, s * 5.36, s > 0 ? 0 : PI, 1.4, 'dead');
      c.d(s * 6.9, 5.4, 0, 1.6, 2.6, 9.4, 'hull', { rz: s * 0.32 }); c.d(0, 5.4, s * 5.1, 12.4, 2.4, 0.7, 'hull', { rx: s * -0.12 });
      c.b(s * 3.4, 1.5, -s * 2.8, 2, 1.05, 1.5, 'steel'); c.d(s * 3.4, 1.8, -s * 2.8, 1.2, 0.4, 1, 'dark');
      for (let i = 0; i < 4; i++) c.p('tube', s * 5.7, 1.35, s * (2.6 + i * 0.62), { r: 0.26, h: 1.8, n: 10, mat: 'brass' }); c.b(s * 5.7, 2.2, s * 3.5, 0.7, 1.75, 2.6, null);
      c.stairs('x', s, -s * 16, -s * 7.6, 0, 6.4, 10.4, 2.4, 'steel', 0.5); c.b(-s * 4.2, 6.4, -s * 6.7, 2.8, 0.4, 3.6, 'bridge'); // up to the roof
      c.rail('x', s * (IN - 0.2), -17.2, 17.2, 0); c.b(s * 13, 1.2, s * 7, 3, 1.2, 1.4, 'wood'); c.b(s * 12.6, 1.3, -s * 3.4, 1.5, 1.3, 1.5, 'wood'); c.b(s * 14.8, 1, s * 2.6, 0.8, 1, 3, 'concrete');
      c.b(s * 2.6, 7.3, s * 2, 1.8, 0.9, 1.8, 'dark'); c.d(s * 2.6, 7.34, s * 2, 1.2, 0.1, 1.2, 'rubber');
    }
    c.b(0, 6.4, 0, 13, 2.4, 10.4, 'hull'); c.d(0, 3.96, 0, 5, 0.08, 0.3, 'red'); c.b(0, 11, -3.6, 0.24, 4.6, 0.24, 'steel'); c.d(0, 11.2, -3.6, 0.3, 0.3, 0.3, 'red');
    // The rails
    for (const z of [-32.6, -28, -22, -17.4, -8, -3, 3, 8, 17.4, 22, 28, 32.6]) c.d(0, BED + 0.26, z, 520, 0.24, 0.17, 'steel');
  }

  const TEAM = [at(-82, 0, -25, EAST), at(-83.4, 0, -28, EAST), at(-83.4, 0, -22.6, EAST)];
  const FFA = [at(-76, 0, -25.6, EAST), at(-48.4, 0, -27.6, EAST), at(-16, 0, -21, SOUTH), at(15.6, 0, -18.4, SOUTH), at(47.6, 0, -25.6, WEST), at(85.6, 0, -27.4, WEST), at(-57, 0, 0.2, EAST)];
  TV.World.add('express', {
    name: 'Express', note: 'Three trains at full speed. Don\'t fall off', build, size: 1.55, edge: [95.5, 37, 26], low: -3.3, deep: -1.3, fatal: true,
    teams: [TEAM, turned(TEAM)], ffa: [...FFA, ...turned(FFA)],
    lamps: [[-44, 17.8, 0], [44, 17.8, 0], [-79, 6, -25], [79, 6, 25]],
    lights: [[-15.6, 3.4, -24, AMBER, 90, 22], [15.6, 3.4, 24, AMBER, 90, 22], [0, 3.2, 0, RED, 40, 14], [0, 12, 38, AMBER, 4500, 85, 'pass'], [0, 12, 38, AMBER, 4500, 85, 'pass']],
    mood: { hemi: 5.9, sky: 0x93a0bc, ground: 0x3b3a42, moon: 6.6, light: 0xc4d4f4, from: [0.46, 0.56, -0.62], fog: [34, 235], view: [70, 34, 2], zen: [0.003, 0.004, 0.009], mid: [0.013, 0.018, 0.03], hor: [0.036, 0.046, 0.066], stars: 1, sea: -46, rush: 42 },
  });
})();

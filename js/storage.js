// Cold Storage: a hall full of machines that nobody switched off. High and low rows on the floor, for whoever likes it close, and catwalks
// above them, for whoever likes to see it coming. The tops of the racks are a third way through.
(() => {
  const { both, kit, stretch, sides, at, turned, EAST, NORTH, SOUTH, COLD, RED, VIOLET } = TV.Draft, PI = Math.PI;
  const X = 60, Z = 38, TOP = 15, WALK = 7.2, RACK = 4.5; // half the hall, its roof, the catwalks, the racks

  // Drawn small, then pulled apart: wider aisles, and room to see down them
  const S = stretch(sides([[11.4, 5], [20.6, 3], [27.5, 5], [31.3, 2], [41.6, 5]]), sides([[8.3, 4], [17.8, 3], [22.9, 5], [26.9, 2]]));

  function build(bare) {
    const raw = S.wrap(bare), c = kit(raw);
    c.b(0, 0, 0, X * 2 + 2, 1, Z * 2 + 2, 'frost'); c.b(0, TOP + 1, 0, X * 2 + 2, 1, Z * 2 + 2, 'dark');
    let n = 0;
    both(raw, (k) => {
      const { b, d, s, stairs, wall, slab, rail } = k, first = !n++;
      wall('x', Z + 0.5, -X - 1, X + 1, 0, TOP, 'concrete', [], 1); wall('z', -X - 0.5, -Z, Z, 0, TOP, 'concrete', [], 1);
      for (let x = -54; x <= 54; x += 12) { b(x, TOP, Z - 0.5, 1.2, TOP, 1, 'pipe'); d(x, 2.4, Z - 1.02, 0.9, 0.08, 0.04, 'red'); }
      for (const y of [9.6, 10.6, 11.8]) d(0, y, Z - 0.9, X * 2, 0.5, 0.5, y > 11 ? 'steel' : 'pipe');

      // Rows of machines. In one quarter they run along the hall, in the next across it
      const rack = (x, z, flat, long, low) => {
        const RACK = low ? 1.25 : 4.5; // half of them are only waist high, so that there is something to see
        b(x, RACK, z, flat ? long : 1.3, RACK, flat ? 1.3 : long, 'server'); d(x, RACK + 0.02, z, (flat ? long : 1.3) + 0.06, 0.12, (flat ? 1.3 : long) + 0.06, 'dark'); d(x, 0.14, z, (flat ? long : 1.3) + 0.08, 0.14, (flat ? 1.3 : long) + 0.08, 'dark');
        for (const e of [-1, 1]) d(x + (flat ? e * (long / 2 + 0.02) : 0), RACK - 0.6, z + (flat ? 0 : e * (long / 2 + 0.02)), flat ? 0.04 : 0.5, 0.1, flat ? 0.5 : 0.04, (Math.round(x + z) + (e > 0 ? 1 : 0)) % 4 ? 'cold' : 'red');
      };
      for (const z of [10.6, 14.8, 25.8, 30]) { const low = z === 10.6 || z === 30; rack(-35.4, z, true, 11.4, low); if (z !== 14.8) rack(-19.6, z, true, 11.4, !low); else rack(-21.8, z, true, 7); }
      for (const x of [13.6, 17.8, 22, 30.4, 34.6, 38.8]) { rack(x, 13, false, 8, x === 17.8 || x === 30.4 || x === 38.8); if (x !== 22 && x !== 34.6) rack(x, 28.6, false, 9, x === 13.6 || x === 30.4); else rack(x, 30.6, false, 5); }
      // One that fell against its neighbour's foot
      b(-14.6, 1.4, 14.8, 4.4, 1.4, 2, 'server'); d(-14.6, 1.46, 14.8, 4.5, 0.1, 2.1, 'dark');
      for (const [x, z, a, e] of [[-27.5, 12.7, 26, 0.24], [-27.5, 27.9, 26, 0.24], [26.2, 21, 0.24, 26]]) for (const o of [-0.3, 0, 0.3]) d(x + (a < 1 ? o : 0), 5.6 + o * 0.3, z + (a < 1 ? 0 : o), a, 0.12, e, o ? 'rubber' : 'steel'); // cables

      // Catwalks: one along each side, one across the middle, and a ring round the core
      slab(-46, 18.9, 46, 21.7, WALK, 0.3, 'steel'); slab(-1.4, 9.4, 1.4, 18.9, WALK, 0.3, 'steel'); slab(-9.4, 6.8, 9.4, 9.4, WALK, 0.3, 'steel'); slab(-9.4, -6.8, -6.8, 6.8, WALK, 0.3, 'steel'); slab(-48.6, -6, -46, 21.7, WALK, 0.3, 'steel'); slab(-46, -1.4, -9.4, 1.4, WALK, 0.3, 'steel');
      rail('x', 18.95, -43, -23, WALK); rail('x', 18.95, -18, -1.6, WALK); rail('x', 18.95, 1.6, 20, WALK); rail('x', 18.95, 26, 44, WALK); rail('x', 21.65, -40, -8, WALK); rail('x', 21.65, 8, 44, WALK);
      rail('x', 1.45, -45.6, -28, WALK); rail('x', 1.45, -23, -9.6, WALK); rail('x', -1.45, -45.6, -9.6, WALK); rail('z', -48.6, -5.6, 20, WALK); rail('x', 9.4, -9, -1.8, WALK); rail('x', 9.4, 1.8, 9, WALK);
      stairs('x', 1, -58.6, 20.3, 0, WALK, 12.6, 2.4, 'steel', 0.4); stairs('z', -1, 1, 35.4, 0, WALK, 13.7, 2.4, 'steel', 0.4); stairs('x', -1, -25.2, -4.6, 0, WALK, 13.4, 2.2, 'steel', 0.4); slab(-41, -5.7, -38.6, -1.4, WALK, 0.3, 'steel');
      for (const [x, z] of [[-40, 20.3], [-28, 20.3], [-12, 20.3], [12, 20.3], [26.2, 20.3], [42, 20.3], [-18, 0], [-32, 0]]) { b(x, WALK - 0.3, z, 0.5, WALK - 0.3, 0.5, 'steel'); d(x, TOP, z + 1.3, 0.07, TOP - WALK, 0.07, 'steel'); d(x, TOP, z - 1.3, 0.07, TOP - WALK, 0.07, 'steel'); }
      for (const x of [-34, -6, 20, 36]) d(x, WALK - 0.32, 20.3, 5, 0.06, 0.16, x === 20 ? 'red' : 'cold');

      // The control room at this end: glass gone, a roof to stand on
      const R = 5;
      wall('z', -45, -9, 9, 0, R, 'plaster', [[-6, 2.6, 0, 3], [6, 2.6, 0, 3], [0, 6.6, 1.2, 3.2]]); for (const e of [-9, 9]) wall('x', e, -X, -45, 0, R, 'plaster', [[-49.5, 2.8, 0, 3]]);
      slab(-X, -9.2, -44.8, 9.2, R + 0.3, 0.3, 'dark'); d(-44.6, R + 0.1, 0, 0.12, 0.12, 18.4, 'red');
      b(-47, 1.05, 0, 1.2, 1.05, 6, 'dark'); for (const z of [-2, 0, 2]) { d(-46.9, 1.62, z, 0.12, 0.56, 1.5, 'dark'); d(-46.97, 1.58, z, 0.03, 0.44, 1.36, 'paneV'); } b(-53.5, 1.05, -5.4, 4, 1.05, 1.2, 'dark'); d(-53.5, 1.55, -5.3, 3.4, 0.5, 0.08, 'violet'); b(-54, 2.2, 6.4, 5, 2.2, 1, 'server');
      for (const z of [-4, 4]) d(-52, R - 0.02, z, 6, 0.06, 0.2, 'dim'); b(-52, R + 1.5, 5.4, 4, 1.2, 2.4, 'pipe'); b(-54, R + 1.8, -4.8, 3, 1.5, 3, 'steel');
      s(first ? 'HALL 1' : 'HALL 2', -44.76, 4.1, -2.6, PI / 2, 0.7, 'cold'); s('DO NOT WAKE', -44.76, 4.1, 3.4, PI / 2, 0.5, 'red');

      // Coolers down the main aisle, and what somebody was unpacking when they left
      const cooler = (x, z) => { b(x, 3.1, z, 5, 3.1, 2.6, 'pipe'); for (const e of [-1.2, 1.2]) { d(x + e, 2.6, z - 1.33, 1.9, 1.9, 0.06, 'rubber'); d(x + e, 2.6, z + 1.33, 1.9, 1.9, 0.06, 'rubber'); for (const a of [0, 0.79, 1.57, 2.36]) for (const q of [-1, 1]) d(x + e, 1.74, z + q * 1.37, 1.7, 0.18, 0.03, 'steel', { rz: a }); } d(x, 3.14, z, 5.1, 0.1, 2.7, 'dark'); b(x, TOP, z, 0.9, TOP - 3.1, 0.9, 'pipe'); };
      cooler(-16, 5.4); cooler(-34, 5.2); cooler(16.6, 5.2); b(-24.6, 1.2, 6.2, 2.4, 1.2, 1.6, 'wood'); b(43.6, 1.3, 12, 2, 1.3, 4, 'wood'); b(-43.4, 1.2, 28.2, 3, 1.2, 2, 'wood'); b(-43.8, 2.2, 28.4, 1.6, 1, 1.4, 'wood'); b(44.4, 2.6, 31, 2.6, 2.6, 6, 'container2'); b(51, 1.2, 24.4, 5, 1.2, 1.4, 'dark'); b(52, 2.6, 14, 2.6, 2.6, 5, 'container'); b(-52.6, 2.6, 31, 6, 2.6, 2.6, 'container2');
      b(6, 1.1, 27.7, 5, 1.1, 1.2, 'dark'); b(-8, 2.4, 33, 2.4, 2.4, 3, 'pipe'); b(6.4, 2.4, 14.4, 2.4, 2.4, 3.4, 'pipe');
      // Beams under the roof
      for (const x of [-40, -20]) b(x, 13, 0, 0.7, 0.8, Z * 2, 'steel'); for (const z of [12.6, 28]) b(0, 12.1, z, X * 2, 0.35, 1, 'steel');
      for (let x = -50; x <= 50; x += 20) for (const z of [4, 24]) d(x, 13.9, z, 7, 0.08, 0.26, (x + z) % 3 ? 'dim' : 'cold');
      s('-40\u00b0', -30, 6.2, Z - 0.04, PI, 3, 'cold'); s('KEEP IT ASLEEP', 26, 7.4, Z - 0.04, PI, 1.7, 'red'); // on the long walls
    });
    // The core, from the floor to the roof
    c.b(0, TOP, 0, 8.4, TOP, 5.4, 'pipe'); c.b(0, TOP, 0, 5.4, TOP, 8.4, 'pipe'); for (const a of [-1, 1]) for (const e of [-1, 1]) c.d(a * 3.45, TOP, e * 3.45, 2.2, TOP, 0.3, 'pipe', { ry: a * e * PI / 4 });
    for (const y of [1.2, 4.2, 9.8, 12.6]) for (const [w, l] of [[8.56, 5.5], [5.5, 8.56]]) c.d(0, y, 0, w, 0.16, l, y === 4.2 ? 'red' : 'dark');
    for (const [x, z, ry] of [[0, 4.24, 0], [0, -4.24, PI], [4.24, 0, PI / 2], [-4.24, 0, -PI / 2]]) c.s('CORE', x, 2.7, z, ry, 1.1, 'red');
    for (const a of [-1, 1]) for (const e of [-1, 1]) { c.d(a * 1.9, TOP, e * 4.3, 0.26, TOP, 0.26, 'rubber'); c.d(a * 4.3, TOP, e * 1.9, 0.26, TOP, 0.26, 'rubber'); }
  }

  const TEAM = [at(-56, 0, 0, EAST), at(-56, 0, 3, EAST), at(-56, 0, -3, EAST)].map(S.start);
  const FFA = [at(-56, 0, 0, EAST), at(-56, 0, 34, EAST), at(-28, 0, 34.6, EAST), at(10, 0, 34.6, NORTH), at(-52, 5.3, 1, EAST), at(48, 0, 34, NORTH)].map(S.start);
  TV.World.add('storage', {
    name: 'Cold Storage', note: 'Server hall with catwalks, indoors', build, size: 1.5, edge: [80.2, 52.2],
    teams: [TEAM, turned(TEAM)], ffa: [...FFA, ...turned(FFA)],
    lamps: [[-44.3, 5.6, 9], [44.3, 5.6, -9], [-46.2, 8.2, 21.9], [46.2, 8.2, -21.9]].map(S.spot),
    lights: [[0, 5.6, 9.8, RED, 120, 32], [0, 5.6, -9.8, RED, 120, 32], [-28, 11, 22, COLD, 210, 44], [28, 11, -22, COLD, 210, 44], [0, 13, 0, VIOLET, 60, 26]].map(S.light),
    mood: { hemi: 5.2, sky: 0x86a2c8, ground: 0x36404e, moon: 0, fog: [22, 165], view: [40, 11, 3], mid: [0.014, 0.02, 0.03], hor: [0.034, 0.05, 0.072] },
  });
})();

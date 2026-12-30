// The Opera: a theatre that burned on its last night. Seats under a torn roof, balconies all round, a stage with its scenery still
// standing, and a maze of flats behind it. The same on both sides of the aisle, as in a mirror.
(() => {
  const { mirror, kit, stretch, sides, at, across, dice, EAST, NORTH, WEST, COLD, RED, VIOLET, AMBER } = TV.Draft, PI = Math.PI;
  const FOYER = 2.8, UP = 6.5, STAGE = 1.4, ROOF = 19;

  // Drawn small, then pulled apart: a deeper hall with room between the seats and under the balconies, a wider stage and foyer
  const S = stretch([[-42.5, 8], [-14.2, 10], [1.2, 4], [22.8, 8], [43.6, 6]], sides([[7.6, 7], [15.58, 4], [26.2, 6]]));

  function build(bare) {
    const raw = S.wrap(bare), R = dice(11), c = kit(raw);
    // The floor: foyer, the seats going down in steps, the pit in front of the stage, the stage itself
    c.slab(-51, -33, 51, 33, 0, 1, 'dark', [[9.6, -12, 14.6, 12]]); c.slab(9.6, -12, 14.6, 12, -1.7, 0.6, 'char'); c.slab(-50, -22, -30, 22, FOYER, 3, 'marble');
    for (let i = 0; i < 12; i++) c.slab(-30 + i * 3.2, -21.8, -26.8 + i * 3.2, 21.8, FOYER * (1 - (i + 0.4) / 11.6), 3, 'boards');
    c.slab(14.6, -21.8, 36, 21.8, STAGE, 1.8, 'boards');
    for (let i = 0; i < 10; i++) c.d(-28.4 + i * 3.2, FOYER * (1 - (i + 0.4) / 11.6) + 0.02, 0, 3.2, 0.03, 2.4, 'velvet'); // carpet down the aisle
    // The roof is open over the seats, with burnt beams across the hole
    c.slab(-51, -33, 14.8, 33, ROOF + 1, 1, 'dark', [[-22, -13, 4, 13]]); c.slab(14.8, -33, 51, 33, 24, 1, 'dark'); c.wall('z', 14.8, -33, 33, ROOF, 23, 'plaster', [], 0.8);
    for (const x of [-17, -11, -1.5]) c.b(x, ROOF + 0.4, 0, 0.8, 0.9, 27, 'char'); c.d(-6, ROOF - 0.6, -5, 0.7, 0.8, 17, 'char', { rx: 0.36 });
    // One chandelier still up, one that came down
    c.b(-8, 13.4, 0, 2.4, 1.6, 2.4, 'gilt'); c.d(-8, ROOF, 0, 0.12, 5.8, 0.12, 'steel');
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; c.d(-8 + Math.cos(a) * 2.4, 13, Math.sin(a) * 2.4, 2.6, 0.14, 0.14, 'gilt', { ry: -a }); c.d(-8 + Math.cos(a) * 3.6, 13.5, Math.sin(a) * 3.6, 0.13, 0.42, 0.13, i % 4 ? 'flame' : 'wax'); }
    c.b(3.4, 1.7, 0, 3, 1.8, 3, 'gilt'); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; c.d(3.4 + Math.cos(a) * 2, 1 + (i % 3) * 0.3, Math.sin(a) * 2, 2, 0.12, 0.12, 'gilt', { ry: -a, rz: 0.5 }); }
    // Grand stairs, from the foyer to the first balcony
    c.stairs('x', 1, -47, 0, FOYER, UP, 9.4, 7, 'marble', 1); c.slab(-37.6, -21.8, -30, 21.8, UP, 0.5, 'marble');
    c.d(35.9, 14.4, 0, 0.06, 8.4, 22.4, 'backdrop');
    c.s('TONIGHT ONLY', -49.96, 9.4, 0, PI / 2, 1.9, 'red'); c.s('NO ENCORE', 14.3, 15.2, 0, -PI / 2, 1.8, 'dead');

    mirror(raw, (k) => {
      const { b, d, s, stairs, wall, slab, rail } = k;
      // Outer walls, and the walls between the rooms
      wall('x', 32.5, -51, 51, 0, 24, 'plaster', [], 1); wall('z', -50.5, 0, 32, 0, ROOF, 'paper', [], 1); wall('z', 50.5, 0, 32, 0, 24, 'plaster', [], 1);
      wall('z', -30, 0, 22, FOYER, ROOF, 'paper', [[0, 4, FOYER, 6], [12, 3.4, FOYER, 6], [6, 3, UP, 9.8], [19.4, 3, UP, 9.8]], 0.6);
      wall('x', 22, -50, 14.6, 0, ROOF, 'paper', [[-40, 3.4, FOYER, 6], [-33.4, 3, UP, 9.8], [-17, 3.2, 0.4, 5], [4, 3.4, 0, 3.6], [-24, 2.6, UP, 9.6], [-8, 2.6, UP, 9.6], [6, 2.6, UP, 9.6]], 0.6);
      wall('x', 22, 14.6, 36, 0, 23, 'plaster', [[20, 3.4, STAGE, 5], [31.5, 3.4, STAGE, 5], [26, 3, 9.6, 12.4]], 0.6);
      wall('z', 14.8, 12.4, 22, 0, ROOF, 'gilt', [[17, 2.8, STAGE, 4.6]], 0.9); wall('z', 14.8, 22, 32, 0, ROOF, 'plaster', [[27, 3.4, 0, 3.4], [27, 2.6, UP, 9.4]], 0.6);
      wall('z', 14.8, 0, 12.4, 12, ROOF, 'gilt', [], 0.9);
      // Balconies: seats at the back and sides on the first, a narrow ledge above
      slab(-30, 0, -21.4, 21.7, UP, 0.5, 'boards'); slab(-21.4, 16.4, 9, 21.7, UP, 0.5, 'boards'); slab(-26, 18.6, 11, 21.7, 11.4, 0.4, 'boards'); slab(-29.7, 0, -26, 21.7, 11.4, 0.4, 'boards');
      for (const [y, x0, x1, z] of [[UP, -21.4, 9, 16.4], [11.4, -26, 11, 18.6]]) { b((x0 + x1) / 2, y + 0.4, z, x1 - x0, 0.95, 0.3, 'gilt'); d((x0 + x1) / 2, y + 0.46, z, x1 - x0, 0.1, 0.44, 'velvet'); }
      b(-21.4, UP + 0.4, 8.2, 0.3, 0.95, 16.4, 'gilt'); d(-21.4, UP + 0.46, 8.2, 0.44, 0.1, 16.4, 'velvet'); b(-26, 11.8, 9.3, 0.3, 0.95, 18.6, 'gilt');
      for (const x of [-20, -10, 0, 8]) { b(x, UP - 0.5, 17, 0.7, UP, 0.7, 'gilt'); d(x, 11, 19, 0.5, 4.2, 0.5, 'gilt'); d(x, UP + 0.1, 16.2, 0.12, 0.7, 0.12, 'flame'); } b(-22, UP - 0.5, 7, 0.8, UP, 0.8, 'gilt'); b(-22, UP - 0.5, 14, 0.8, UP, 0.8, 'gilt');
      for (const x of [-14, -4, 3]) { d(x, 11, 20.6, 0.1, 4.4, 2.2, 'velvet'); } // curtains between the boxes
      for (const [x, z] of [[-24.4, 4], [-24.4, 11], [-15, 19.4], [-1, 19.4]]) b(x, UP + 0.9, z, x < -20 ? 0.9 : 4, 0.9, x < -20 ? 4.6 : 0.8, 'velvet');
      // Rows of seats. Fire took some
      for (let i = 1; i < 11; i++) { const x = -28.6 + i * 3.2, y = FOYER * (1 - (i + 0.4) / 11.6); for (const [z, w] of [[4.2, 5], [11.6, 6]]) { if (R() < 0.2 || x > 0 && z < 5) { d(x, y + 0.26, z, 1.2, 0.26, w * 0.7, 'char', { ry: 0.2 }); continue; } b(x, y + 1, z, 0.35, 1, w, 'velvet'); b(x + 0.5, y + 0.46, z, 0.7, 0.4, w, 'velvet'); d(x, y + 1.03, z, 0.4, 0.05, w + 0.06, 'gilt'); } }
      // The pit, with steps up at the end, and the lip of the stage
      stairs('z', 1, 12.1, 8.2, -1.7, 0, 3.7, 4, 'char', 0.8); b(11.4, -0.6, 3.6, 1.6, 1.1, 3, 'wood'); for (let i = 0; i < 5; i++) d(14.5, STAGE + 0.25, 1.6 + i * 2.3, 0.4, 0.3, 0.7, i % 2 ? 'amber' : 'dark'); b(12.2, 0.7, 14.2, 4.2, 0.7, 2.6, 'boards');
      // Curtains, scenery on the stage, and the lines and bars above it
      b(15.9, 12, 10.6, 0.7, 12 - STAGE, 3.6, 'velvet'); d(15.6, 12.2, 5, 0.5, 1.9, 15, 'velvet');
      b(20.4, STAGE + 5.6, 4.4, 0.35, 5.6, 4, 'char'); d(20.2, STAGE + 5.4, 4.4, 0.04, 5, 3.6, 'scene'); b(26.8, STAGE + 6.4, 11, 0.35, 6.4, 6, 'char'); d(26.6, STAGE + 6.2, 11, 0.04, 5.6, 5.6, 'scene'); b(25.4, STAGE + 1.3, 3.4, 3.4, 1.3, 2.2, 'wood'); b(31, STAGE + 2.6, 5, 2.6, 2.6, 2.6, 'wood'); b(21, STAGE + 1.2, 13.4, 2.4, 1.2, 3, 'wood'); b(33.4, STAGE + 5, 17, 0.35, 5, 7, 'char');
      for (const x of [18.6, 24, 29.4, 34]) b(x, 13.6, 10.5, 0.35, 0.35, 21, 'steel'); slab(16, 18.4, 36, 21.7, 9.6, 0.3, 'steel'); rail('x', 18.45, 16, 36, 9.6); for (const x of [18, 25.5, 33]) for (const z of [4, 9]) d(x, 23, z, 0.05, 9.6, 0.05, 'rubber');
      for (const [x, z] of [[18.6, 5], [24, 12], [29.4, 3], [18.6, 14]]) { d(x, 13.3, z, 0.6, 0.6, 0.6, 'dark'); d(x + 0.1, 12.8, z, 0.4, 0.14, 0.4, 'amber'); }
      // Behind it: flats stacked into a maze, with props among them
      wall('z', 36.2, 0, 22, 0, 23, 'plaster', [[3.4, 3, STAGE, 4.8], [14.6, 3.4, STAGE, 4.8], [20, 2.6, 9.6, 12.4]], 0.5); slab(36.4, -0.01, 39.2, 21.8, STAGE, 1.4, 'boards', [[36, 6, 39.3, 11.6]]); b(39.7, 0.7, 14.6, 1, 0.7, 4, 'boards'); b(39.7, 0.7, 3, 1, 0.7, 5, 'boards');
      for (const [a, p, q, r, h] of [['z', 41.4, 0, 5, 4.6], ['x', 8.4, 40, 46, 4.6], ['z', 46.4, 3, 8.6, 4.2], ['z', 43, 11, 17.6, 5], ['x', 12, 46, 50, 4.4], ['x', 18.2, 45.6, 50, 4.6], ['x', 22, 36.4, 41.4, 4.8], ['x', 22, 44.4, 50, 4.8], ['z', 40.6, 24.6, 28.8, 4.6], ['z', 46, 25, 32, 4.4]]) { wall(a, p, q, r, 0, h, 'boards', [], 0.28); if (a === 'z') d(p - 0.16, h - 0.4, (q + r) / 2, 0.03, h - 0.8, (r - q) * 0.86, h > 4.5 ? 'paper' : 'scene'); else d((q + r) / 2, h - 0.4, p - 0.16, (r - q) * 0.86, h - 0.8, 0.03, h > 4.5 ? 'scene' : 'paper'); }
      b(48, 1.4, 5.4, 2, 1.4, 2, 'wood'); b(48, 2.4, 15, 1.4, 2.4, 2, 'gilt'); b(41.8, 1.3, 19.8, 1.8, 1.3, 1.6, 'wood'); slab(36.4, 18.4, 44.8, 21.7, 9.6, 0.3, 'steel'); rail('x', 18.45, 36.6, 44.8, 9.6); rail('z', 44.8, 18.5, 21.6, 9.6); s('PLACES, PLEASE', 49.96, 5.6, 9, -PI / 2, 0.8, 'red');
      // The corridor along the side: down from the foyer, up to the balcony, and on to the dressing rooms where people start
      stairs('x', -1, -29.6, 25, 0, FOYER, 8, 5.4, 'marble', 1); slab(-50, 22, -37.6, 32, FOYER, 3, 'marble'); slab(-50, 22, -31, 32, UP, 0.4, 'boards', [[-46, 26.6, -36, 31.8]]); stairs('x', -1, -36.4, 29.4, FOYER, UP, 9.4, 3.4, 'marble', 0.6);
      slab(-31, 22, 14.6, 32, UP, 0.4, 'boards', [[-15.4, 27.2, -5, 31.8]]); stairs('x', 1, -18, 29.6, 0, UP, 13, 3.6, 'char', 0.6); slab(14.6, 22.3, 36, 32, UP, 0.4, 'boards', [[17, 24.6, 22, 30]]);
      stairs('x', 1, -20.4, 23.6, 0, 1.3, 3, 2.4, 'marble', 0.9); b(-17, 1.3, 23.4, 3.4, 1.3, 2.2, 'marble'); b(20, 0.7, 23.2, 3.8, 0.7, 1.6, 'boards'); b(31.5, 0.7, 23.2, 3.8, 0.7, 1.6, 'boards');
      wall('z', 36.2, 22, 32, 0, 23, 'plaster', [[27, 3.4, 0, 3.4]], 0.5); b(24.4, 1, 31.3, 7, 1, 1, 'wood'); d(24.4, 2.9, 31.94, 6.6, 1.7, 0.05, 'paneD'); for (let i = 0; i < 7; i++) d(21.4 + i, 3.1, 31.9, 0.16, 0.16, 0.12, 'amber'); b(33.4, 2.1, 29.8, 0.9, 2.1, 3, 'cloth'); b(17.2, 2.2, 30.4, 2, 2.2, 2, 'wood');
      for (const x of [-25, -10, 2, 10]) { d(x, 4, 31.9, 0.5, 0.7, 0.12, 'gilt'); d(x, 4.5, 31.76, 0.14, 0.34, 0.14, 'flame'); d(x, UP + 3.4, 31.8, 0.14, 0.34, 0.14, 'flame'); } b(-1, 1, 30.8, 4, 1, 1.2, 'velvet'); b(-27, UP + 1, 30.6, 4, 1, 1.4, 'velvet'); b(8, UP + 2, 29.4, 1.2, 2, 3, 'wood'); b(9, 2.2, 23.6, 2.4, 2.2, 1.6, 'wood');
      stairs('x', -1, 35.8, 23.7, UP, 9.6, 9, 2.4, 'char', 0.5); slab(24.3, 22.3, 27.6, 24.6, 9.6, 0.4, 'boards'); // and up again, to the gallery over the stage
      d(35.86, 14.5, 5.6, 0.1, 0.24, 11.2, 'gilt'); for (const [x, z] of [[41.2, 2.4], [46.2, 5.8], [42.8, 14.4], [48, 18]]) { d(x, 4.2, z, 0.3, 0.3, 0.3, 'amber'); d(x, 23, z, 0.03, 18.8, 0.03, 'rubber'); } // painted sky, and bulbs on wires
      // The foyer: columns, a cloakroom counter, long mirrors gone dark
      for (const x of [-46, -39]) for (const z of [6.4, 15]) { b(x, ROOF, z, 1.1, ROOF - FOYER, 1.1, 'marble'); d(x, FOYER + 0.4, z, 1.5, 0.4, 1.5, 'gilt'); } b(-44, FOYER + 1.1, 19, 6, 1.1, 1, 'wood'); b(-34, FOYER + 0.9, 10, 1.2, 0.9, 4, 'velvet');
      for (const z of [6, 12, 18]) { d(-49.94, 9, z, 0.06, 5, 3.2, 'gilt'); d(-49.9, 8.8, z, 0.06, 4.6, 2.8, 'paneD'); } rail('z', -37.5, 3.6, 21.6, UP, 'gilt');
      for (let i = 0; i < 16; i++) { const x = -26 + R() * 34, z = R() * 14, y = FOYER * (1 - ((x + 30) / 3.2 + 0.4) / 11.6); d(x, Math.max(0, y) + 0.4, z, 0.4 + R() * 1.6, 0.4, 0.3 + R() * 0.5, 'char', { ry: R() * 3, rz: R() * 0.4 }); } // what fell from the roof
    });
    props(bare);
  }

  // What stands in the room that made, in real metres: low things to duck behind that leave the view open, and light in the dark corners
  function props(raw) {
    mirror(raw, ({ b, d }) => {
      const torch = (x, y, z, e) => { d(x, y, z, 0.5, 0.7, 0.12, 'gilt'); d(x, y + 0.5, z + e, 0.14, 0.34, 0.14, 'flame'); };
      // The foyer: round benches, and plinths whose statues went first
      for (const [x, z] of [[-48, 9], [-62, 22], [-46, 24]]) { b(x, FOYER + 0.7, z, 4, 0.7, 1.4, 'velvet'); b(x, FOYER + 1.2, z, 4, 0.6, 0.3, 'gilt'); }
      for (const [x, z] of [[-55, 12], [-44, 16.6], [-62, 28]]) { b(x, FOYER + 1.15, z, 1.5, 1.15, 1.5, 'marble'); d(x, FOYER + 1.25, z, 1.7, 0.16, 1.7, 'gilt'); d(x, FOYER + 2, z, 0.5, 0.75, 0.4, 'marble', { ry: x, rz: 0.12 }); }
      // Between the blocks of seats: beams from the roof
      for (const [x, z, w, l, h] of [[-32, 11, 4, 1, 0.9], [-20, 12, 1, 4, 1], [-8, 10.6, 4.6, 0.9, 0.9], [5, 12.4, 1, 4, 1]]) { const y = Math.max(0, FOYER * (1 - (x + 40) / 47)); b(x, y + h, z, w, h + 0.8, l, 'char'); d(x + 0.4, y + h + 0.3, z + 0.2, w * 0.7, 0.35, l * 0.7, 'char', { ry: 0.5, rz: 0.1 }); }
      for (const x of [-30, -12, 4]) { b(x, 1.2 + Math.max(0, FOYER * (1 - (x + 40) / 47)), 26.6, 3.4, 2, 0.9, 'velvet'); } // under the balcony
      // The stage: what was left standing after the last act
      for (const [x, z, w, l, h, m] of [[28, 14, 3, 1.2, 1.1, 'wood'], [38, 7, 1.2, 4, 1.1, 'boards'], [42, 14, 3.4, 1.2, 1.2, 'wood'], [27, 24, 1.2, 3, 1.2, 'cloth'], [38, 25, 4, 1.2, 1, 'velvet']]) b(x, STAGE + h, z, w, h, l, m);
      // The corridor along the side: trunks, racks of costumes, columns, and a few lamps still burning
      for (const [x, z, w, l, h, m] of [[-24, 39, 3.4, 1.3, 1.1, 'wood'], [-12, 36, 1.3, 3.4, 1.2, 'velvet'], [-2, 41.6, 3.4, 1.3, 1.1, 'wood'], [10, 37, 1.3, 3.6, 1.2, 'cloth'], [28, 40, 4, 1.2, 1.2, 'wood'], [42, 38, 1.2, 4, 1.2, 'cloth'], [36, 44, 3, 1.2, 1, 'velvet']]) b(x, h, z, w, h, l, m);
      for (const x of [-20, -4, 12]) { b(x, UP - 0.4, 38.4, 0.8, UP - 0.4, 0.8, 'gilt'); torch(x, 3.6, 37.94, -0.12); torch(x, 3.6, 38.86, 0.12); }
      for (const [x, z, w, l] of [[-34, 40, 3.4, 1.2], [-6, 37, 1.2, 3.4], [8, 38, 3.4, 1.2], [36, 38, 1.2, 4]]) b(x, UP + 1.1, z, w, 1.1, l, 'velvet');
      for (const x of [-30, -16, 0, 14, 26, 42]) { torch(x, 4, 48.9, -0.14); torch(x, UP + 3, 48.9, -0.14); torch(x, 4, 33.5, 0.14); }
      for (const [x, z] of [[54, 22], [60, 38], [54, 42]]) { b(x, 1.2, z, 3, 1.2, 1.4, 'wood'); d(x, 4.4, z, 0.3, 0.3, 0.3, 'amber'); d(x, 23, z, 0.03, 18.6, 0.03, 'rubber'); }
    });
  }

  const TEAM = [at(28, 0, 27.4, WEST), at(24, 0, 26, WEST), at(32, 0, 28, WEST)].map(S.start);
  const FFA = [at(28, 0, 27.4, WEST), at(-47, FOYER, 11, EAST), at(48, 0, 21, NORTH), at(-27.6, UP, 14, EAST), at(6, 0, 28, WEST), at(24, 9.6, 20.4, NORTH)].map(S.start);
  TV.World.add('opera', {
    name: 'The Opera', note: 'Burnt theatre with balconies, indoors', build, size: 1.4, edge: [68.2, 49.2, 19.4],
    teams: [TEAM, across(TEAM)], ffa: [...FFA, ...across(FFA)],
    lamps: [[36.6, 5.4, 14.6], [36.6, 5.4, -14.6], [-30.6, 6.4, 12], [-30.6, 6.4, -12]].map(S.spot),
    lights: [[-8, 11.6, 0, AMBER, 210, 40], [25, 11, 0, RED, 170, 34], [44, 8, 0, AMBER, 150, 34], [2, 4.4, 27, AMBER, 60, 30], [2, 4.4, -27, AMBER, 60, 30]].map(S.light),
    mood: { hemi: 6, sky: 0xa99ba8, ground: 0x4a3e42, moon: 7.5, light: 0xc4d2ff, from: [-0.3, 0.88, 0.12], fog: [24, 155], view: [32, 12, 5], mid: [0.015, 0.012, 0.02], hor: [0.04, 0.03, 0.04] },
  });
})();

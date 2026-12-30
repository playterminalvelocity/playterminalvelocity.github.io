// Ward Zero: a hospital shut in a hurry. Long corridors on two floors, rooms that lead into one another, and in the middle a hall
// where the upper floor came down. Some of the tubes are about to give up (mood.tubes, see ground.js).
(() => {
  const { both, kit, stretch, sides, at, turned, dice, pieces, EAST, NORTH, SOUTH, COLD, RED, PALE } = TV.Draft, PI = Math.PI;
  const X = 52, Z = 32, UP = 5.2, TOP = 10; // half the building, the upper floor, the ceiling

  // Drawn small, then pulled apart: wider corridors, deeper rooms, and a hall in the middle you can see across
  const S = stretch(sides([[8.7, 5], [16.7, 6], [26.1, 3], [38.3, 7]]), sides([[7.2, 7], [11.6, 3], [25.65, 6]]));

  function build(bare) {
    const raw = S.wrap(bare), R = dice(31), c = kit(raw);
    c.b(0, 0, 0, X * 2 + 2, 1, Z * 2 + 2, 'lino'); c.b(0, TOP + 0.6, 0, X * 2 + 2, 0.6, Z * 2 + 2, 'dark');
    // The upper floor, with what is missing: the hall, two stairwells, and a hole in two of the rooms
    c.slab(-X, -Z, X, Z, UP, 0.5, 'lino', [[-13, -8.6, 13, 8.6], [36, 27, 47.4, 31.4], [-47.4, -31.4, -36, -27], [-20, 19, -13.6, 25.4], [13.6, -25.4, 20, -19]]);
    let n = 0;
    both(raw, (k) => {
      const { b, d, s, stairs, wall, slab, rail } = k, first = !n++;
      wall('x', Z + 0.5, -X - 1, X + 1, 0, TOP, 'clinic', [], 1); wall('z', -X - 0.5, -Z, Z, 0, TOP, 'clinic', [], 1);
      for (const [y0, y1] of [[0, UP - 0.5], [UP, TOP]]) {
        const up = y0 > 0, D = y0 + 2.9, lo = y0 + 1.1, hi = y0 + 2.5, door = (at, w = 2.6) => [at, w, y0, D], pane = (at, w = 4) => [at, w, lo, hi];
        // The long corridor lies between z 9 and 14. Rooms behind it, and the middle in front
        const back = up ? [door(-44, 4), pane(-37), door(-20, 7), door(-3, 7), pane(3.6), door(15, 6), pane(21.6, 3), door(33, 4), pane(42, 5)] : [door(-36.4, 4), pane(-45, 5), door(-12, 5), pane(-20, 5), door(0, 7), door(20, 6), pane(13, 5), door(44, 4), pane(35)], left = up ? [door(-47), pane(-38, 5)] : [door(-34, 3), pane(-43, 6)], right = up ? [door(36), pane(44, 5)] : [door(48), pane(39, 6)];
        for (const [z, from, to, holes] of [[14, -X, X, back], [9, -X, -30, left], [9, 30, X, right]]) {
          wall('x', z, from, to, y0, y1, 'clinic', holes, 0.35);
          for (const [a0, , a1] of pieces([from, 0, to, 1], holes.filter((o) => o[2] === y0).map(([a, w]) => [a - w / 2, -1, a + w / 2, 2]))) d((a0 + a1) / 2, y0 + 1.06, z + (z > 9 ? -0.19 : 0.19), a1 - a0, 0.13, 0.03, 'stripe'); // a line to follow to the way out
        }
        // Rooms: walls between them, with a way through most
        wall('z', -30, 14, Z, y0, y1, 'clinic', [door(up ? 26 : 20, 5)], 0.35); wall('z', -8, 14, Z, y0, y1, 'clinic', up ? [door(27, 5)] : [door(20, 8)], 0.35); wall('z', 8, 14, Z, y0, y1, 'clinic', up ? [door(20, 7)] : [door(26, 6)], 0.35); wall('z', 25, 14, Z, y0, y1, 'clinic', [door(up ? 24 : 20, 6)], 0.35);
        // The end of the middle: the side corridor, between x -30 and -25, and the room behind it
        wall('z', -30, -9, 9, y0, y1, 'clinic', [door(up ? 5 : -5), pane(up ? -3 : 3, 5)], 0.35);
        if (!up) wall('z', -25, -9, 9, y0, y1, 'clinic', [door(-3.4, 3), door(5, 2.6)], 0.35);
        // Light: tubes down the corridors
        for (let x = -46; x <= 46; x += 11.5) d(x, y1 - 0.02, 11.5, 3.4, 0.07, 0.2, Math.round(x) % 3 ? 'mains' : 'tube');
        for (const z of [-5, 5]) d(-27.5, y1 - 0.02, z, 0.2, 0.07, 3, 'mains'); for (const [x, z] of [[-41, 22], [-19, 28], [0, 24], [16, 22], [38, 21]]) d(x, y1 - 0.02, z, 3, 0.07, 0.5, up || x === -41 ? 'tube' : 'dim');
        // Beds, screens and trolleys
        const bed = (x, z, flat, o = 0) => { const q = flat ? [2.3, 1.1] : [1.1, 2.3]; b(x, y0 + 0.85, z, q[0], 0.35, q[1], 'steel'); d(x, y0 + 0.98, z, q[0] - 0.1, 0.16, q[1] - 0.1, 'sheet', { ry: o }); d(x + (flat ? -0.8 : 0), y0 + 1.08, z + (flat ? 0 : 0.8), flat ? 0.45 : 0.8, 0.14, flat ? 0.8 : 0.45, 'linen'); for (const a of [-1, 1]) for (const e of [-1, 1]) d(x + a * (q[0] / 2 - 0.08), y0 + 0.5, z + e * (q[1] / 2 - 0.08), 0.06, 0.5, 0.06, 'steel'); };
        const screen = (x, z, flat, w = 2.6) => { d(x, y0 + 2.5, z, flat ? w : 0.04, 2, flat ? 0.04 : w, 'sheet'); d(x, y0 + 2.56, z, flat ? w : 0.05, 0.05, flat ? 0.05 : w, 'steel'); };
        if (up) { for (const x of [-48, -43.4, -39.4, -34.2]) { bed(x, 30, false); screen(x + 2.3, 29.6, false); } bed(-37, 18.4, true, 0.2); bed(-2, 30, false); screen(2, 29.4, false); bed(3.8, 30, false); bed(30, 30, false); bed(-34, 1.6, true); screen(-40, 0, false, 4); bed(-46, -5.4, false); }
        else { for (const x of [-27, -22.6, -11]) { bed(x, 30, false); screen(x + 2.2, 29.6, false); } bed(12, 30, false); screen(14.4, 29.6, false); bed(17.6, 30, false); bed(21.6, 30, false, 0.3); }
        for (const [x, z, h, w, l, m] of up ? [[-10.4, 17.4, 2.1, 1, 3, 'steel'], [22.8, 28, 2.1, 1, 4, 'steel'], [12, 21, 1.1, 1.2, 4, 'dark'], [33, 18.4, 1.1, 5, 1, 'dark'], [-44, 3, 1.1, 1.2, 5, 'dark']] : [[-33, 29.6, 2.1, 4, 1, 'steel'], [2.6, 22, 1.1, 1.2, 5, 'dark'], [-5, 29, 2.1, 1.2, 4, 'steel'], [28, 28.6, 2.1, 1, 4.6, 'steel'], [33.4, 17, 1.1, 4.4, 1, 'dark'], [-20, 17, 1.1, 4, 1, 'dark']]) b(x, y0 + h, z, w, h, l, m);
        for (const [x, z] of up ? [[-31, 12.6], [24, 10.4]] : [[-14, 12.8], [30, 10.3]]) { b(x, y0 + 0.95, z, 2.3, 0.4, 0.9, 'steel'); d(x, y0 + 1.05, z, 2.1, 0.1, 0.8, 'sheet'); for (const a of [-1, 1]) for (const e of [-0.35, 0.35]) d(x + a, y0 + 0.56, z + e, 0.06, 0.56, 0.06, 'steel'); } // left in the corridor
      }
      // Operating room: a table under a great lamp
      const op = (x, z, tone) => { b(x, 1.05, z, 2.6, 0.5, 1.1, 'steel'); d(x, 0.6, z, 0.5, 0.6, 0.5, 'steel'); d(x, 1.16, z, 2.4, 0.1, 0.9, 'sheet'); d(x + 0.4, 1.18, z, 0.9, 0.03, 0.6, 'cloth'); d(x, UP - 0.5, z, 0.12, 1.4, 0.12, 'steel'); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; d(x + Math.cos(a) * 0.62, 3.3, z + Math.sin(a) * 0.62, 0.36, 0.14, 0.36, tone, { ry: a }); } d(x, 3.42, z, 1.9, 0.12, 1.9, 'dark'); b(x + 3.4, 1.5, z + 2, 1, 1.5, 1.4, 'dark'); d(x + 2.88, 1.36, z + 2, 0.03, 0.5, 0.9, 'cold'); b(x - 3.4, 1.05, z - 1.6, 1, 1.05, 2.4, 'steel'); };
      op(-41, 22, 'tube'); op(15, 21, 'tube');
      // The hall in the middle: the floor that fell makes a way up
      stairs('x', 1, 0.6, 4.4, 0, UP, 12.4, 4, 'rubble', 1.1); b(3.4, 1.1, -0.2, 4, 1.1, 3, 'rubble'); b(10.8, 2.2, 0.4, 3.4, 2.2, 2.6, 'rubble'); for (let i = 0; i < 26; i++) { const x = R() * 13, z = R() * 8, q = 0.3 + R() * 0.8; d(x, q * 0.8 + (z > 2.4 && z < 6.4 ? x / 12.4 * UP : 0), z, q * 1.6, q * 0.6, q, i % 3 ? 'rubble' : 'lino', { ry: R() * 3, rx: R() * 0.6, rz: R() * 0.5 }); }
      d(13, UP + 0.1, 0, 0.7, 0.8, 17, 'rubble', { rx: 0.02 }); for (let i = 0; i < 8; i++) d(12.6 - R() * 1.6, UP - 0.2, -7.6 + i * 2.1, 2.2 + R(), 0.05, 0.05, 'steel', { rz: 0.3 + R() * 0.7, ry: R() - 0.5 }); // bent steel
      rail('x', 8.75, -24, -1, UP); rail('x', 8.75, 4, 12.6, UP); rail('z', -13.1, -8.4, 8.4, UP);
      for (const x of [-19, 19]) for (const [y0, y1] of [[0, UP - 0.5], [UP, TOP]]) b(x, y1, 8, 1, y1 - y0, 1, 'clinic'); b(-7, TOP, 8.4, 0.9, TOP, 0.9, 'clinic');
      b(-18.6, 1.15, -2, 1.3, 1.15, 8, 'dark'); d(-18.6, 1.19, -2, 1.4, 0.05, 8.1, 'steel'); d(-18.4, 1.7, -4, 0.1, 0.5, 0.8, 'dark'); d(-18.4, 1.7, 0.4, 0.1, 0.5, 0.8, 'dark'); b(-22, 1.6, -6.6, 3, 1.6, 0.9, 'steel'); b(-9, 0.8, 5.6, 5, 0.8, 1, 'steel'); b(-9, 0.8, -6.4, 5, 0.8, 1, 'steel'); b(-20, UP + 1.1, 0, 1.2, 1.1, 6, 'steel');
      d(-5.9, TOP - 0.7, 0, 0.14, 1.3, 9, 'dark'); for (const z of [-4, 4]) d(-5.9, TOP, z, 0.05, 0.8, 0.05, 'steel');
      for (const z of [-3, 3]) d(-6, TOP - 0.02, z * 1.4, 4, 0.07, 0.24, 'mains');
      // Stairwell
      stairs('x', 1, 35, 29.2, 0, UP, 12.6, 4, 'lino', 0.6); rail('x', 26.9, 37.2, 47.4, UP); b(42, 1.2, 24.6, 4, 1.2, 1, 'steel');
      // The ambulance bay, where people start: a van backed up to the doors
      wall('x', 0, -52, -47, 0, 4.7, 'shutter', [], 0.3); b(-46, 2.7, 5, 5.4, 2.3, 2.3, 'hullpale'); d(-46, 1.5, 5, 5.46, 0.3, 2.36, 'stripe'); b(-42.6, 1.9, 5, 1.5, 1.5, 2.2, 'hullpale'); d(-46, 2.94, 5, 0.5, 0.24, 1.8, 'red'); b(-37, 1.1, -5.4, 1.2, 1.1, 4, 'dark');
      b(-36, UP + 2.1, -6.6, 5, 2.1, 1, 'steel');
      // Signs
      s(first ? 'WARD ZERO' : 'QUIET PLEASE', first ? -5.8 : 5.8, TOP - 1.35, 0, PI / 2 * (first ? 1 : 1), 1, 'red'); s('SURGERY', -37, 3.5, 13.78, PI, 0.5, 'cold'); s('NO VISITORS', 21, 3.5, 13.78, PI, 0.5, 'red'); s('RECOVERY', -44, UP + 3.5, 13.78, PI, 0.5, 'cold'); s('SLEEP NOW', 12.6, UP + 3.5, 13.78, PI, 0.5, 'red');
      s('EXIT', 49.4, 3.9, 11.5, -PI / 2, 0.7, 'red'); s('EXIT', 49.4, UP + 3.7, 11.5, -PI / 2, 0.7, 'red'); d(49.5, 4.3, 11.5, 0.1, 1, 2.6, 'dark'); d(49.5, UP + 4.1, 11.5, 0.1, 1, 2.6, 'dark');
      for (const z of [10, 13.2]) { d(0, UP - 0.7, z, X * 2, 0.16, 0.16, 'pipe'); d(0, TOP - 0.2, z, X * 2, 0.16, 0.16, 'pipe'); }
      for (let i = 0; i < 14; i++) d(-48 + R() * 96, i % 2 ? 0.02 : UP + 0.02, 9.6 + R() * 4, 0.3 + R() * 0.3, 0.012, 0.4, 'linen', { ry: R() * 3 }); // papers
    });
    fittings(bare);
  }

  // What stands in the room that made, in real metres: low things to duck behind that leave the view open, and light in the new corners
  function fittings(raw) {
    both(raw, ({ b, d }) => {
      for (const y of [0, UP]) {
        const top = y ? TOP : UP - 0.5;
        const counter = (x, z, w, l) => { b(x, y + 1.1, z, w, 1.1, l, 'dark'); d(x, y + 1.15, z, w + 0.12, 0.06, l + 0.12, 'steel'); };
        const bed = (x, z, flat) => { const q = flat ? [2.3, 1.1] : [1.1, 2.3]; b(x, y + 0.85, z, q[0], 0.35, q[1], 'steel'); d(x, y + 0.98, z, q[0] - 0.1, 0.16, q[1] - 0.1, 'sheet'); for (const a of [-1, 1]) for (const e of [-1, 1]) d(x + a * (q[0] / 2 - 0.08), y + 0.5, z + e * (q[1] / 2 - 0.08), 0.06, 0.5, 0.06, 'steel'); };
        const tipped = (x, z, flat) => { b(x, y + 1.15, z, flat ? 2.3 : 0.4, 1.15, flat ? 0.4 : 2.3, 'steel'); d(x + (flat ? 0 : 0.22), y + 1.1, z + (flat ? 0.22 : 0), flat ? 2.2 : 0.12, 1, flat ? 0.12 : 2.2, 'sheet'); }; // somebody made a wall of them
        const post = (x, z) => { b(x, top, z, 0.9, top - y, 0.9, 'clinic'); d(x, y + 1.06, z, 0.94, 0.13, 0.94, 'stripe'); };
        const light = (x, z) => d(x, top - 0.02, z, 3, 0.07, 0.5, 'mains');
        // The corridor: trolleys pushed together
        for (const [x, z] of y ? [[-56, 19], [6, 21.4], [40, 18.6]] : [[-34, 20.8], [14, 19], [56, 20.6]]) { tipped(x, z, false); bed(x + 1.6, z + 0.4, true); }
        // The rooms, from one end to the other
        if (y) { counter(-60, 34, 5, 1.2); counter(-20, 40, 1.2, 5); tipped(-52, 28.6, true); tipped(-36, 31, false); bed(-30, 41.6, false); bed(-14, 30, true); counter(20, 38, 5, 1.2); tipped(28, 30, false); bed(0, 28.4, true); counter(46, 32, 1.2, 5); tipped(58, 35, true); post(-26, 38); post(-58, 39); post(20, 30); post(56, 29); }
        else { counter(-50, 40, 5, 1.2); tipped(-66, 38, false); counter(-28, 34, 1.2, 6); bed(-36, 31, true); tipped(-18, 31, true); tipped(-15, 40, false); counter(27, 39, 5, 1.2); tipped(14, 38, false); bed(30, 29, true); counter(50, 34, 6, 1.2); tipped(62, 30, false); post(-26, 41); post(-54, 30); post(18, 36); post(56, 38); }
        for (const [x, z] of [[-34, 38], [-58, 36], [0, 34], [22, 34], [52, 32], [-14, 34], [66, 36]]) light(x, z);
        // The end of the middle: behind the bay, and the side corridor
        tipped(-49, 9, false); tipped(-58, -9, true); if (y) { counter(-56, 6, 1.2, 5); post(-52, -8); } else { counter(-50, -10.5, 5, 1.2); post(-58, 12); }
      }
      // The hall: seats in rows, and screens knocked over
      for (const [x, z] of [[-26, 9.6], [-26, 12.6], [5, 11.4], [5, -11]]) { b(x, 0.8, z, 5, 0.8, 0.8, 'steel'); d(x, 0.84, z, 5, 0.05, 0.84, 'stripe'); } b(-30, 1.1, -9, 1.2, 1.1, 5, 'dark'); d(-30, 1.15, -9, 1.3, 0.06, 5.1, 'steel');
    });
  }

  const TEAM = [at(-39, 0, -1, EAST), at(-40, 0, 2, EAST), at(-40, 0, -4, EAST)].map(S.start);
  const FFA = [at(-39, 0, -1, EAST), at(-47, 0, 19, NORTH), at(-4, 0, 25, NORTH), at(34, 0, 22, NORTH), at(-24, UP, 22, NORTH), at(-46, UP, 1, EAST)].map(S.start);
  TV.World.add('ward', {
    name: 'Ward Zero', note: 'Abandoned hospital, two floors, indoors', build, size: 1.4, edge: [73.2, 48.2],
    teams: [TEAM, turned(TEAM)], ffa: [...FFA, ...turned(FFA)],
    lamps: [[-30.4, 4.2, -5], [30.4, 4.2, 5], [36, 4.2, 26.6], [-36, 4.2, -26.6]].map(S.spot),
    lights: [[-41, 3, 22, COLD, 60, 20, 'tube'], [41, 3, -22, COLD, 60, 20, 'tube'], [0, 8.4, 0, PALE, 150, 34], [-26, 3.6, 11.5, COLD, 70, 26], [26, 3.6, -11.5, RED, 70, 26]].map(S.light),
    mood: { hemi: 5, sky: 0x9fb4ac, ground: 0x3c4644, moon: 0, fog: [18, 140], view: [20, 7.6, 3], mid: [0.014, 0.019, 0.018], hor: [0.034, 0.044, 0.042], tubes: true },
  });
})();

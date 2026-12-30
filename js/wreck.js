// Dead Air: an airliner that came down across a canyon and snapped in two. Small, for one against one. You can fight through the
// cabin, over it, under the wings, or along the ledges down in the canyon.
(() => {
  const { both, kit, at, turned, dice, EAST, WEST, COLD, RED, AMBER } = TV.Draft, PI = Math.PI;
  const RIM = 7.5, FLOOR = 1.2, ROOF = 4.5; // where the canyon starts, and the cabin's floor and roof

  function build(raw) {
    const R = dice(77), c = kit(raw);
    const crag = (k, x, y, z, w, h, d) => { for (let i = 0; i < 3; i++) k.d(x + (R() - 0.5) * w * 0.5, y + h * (0.75 + R() * 0.3), z + (R() - 0.5) * d * 0.5, w * (0.45 + R() * 0.4), h, d * (0.45 + R() * 0.4), 'rock', { rx: (R() - 0.5) * 0.4, ry: R() * 3, rz: (R() - 0.5) * 0.4 }); };
    both(raw, (k) => {
      // The ground on one side, with a bite out of the rim, and the cliffs behind it
      k.slab(-34, -27, -RIM, 27, 0, 40, 'dust', [[-RIM - 3.5, -20, -RIM, -11.5]]);
      k.b(-37, 11, 0, 6, 52, 66, 'rock'); k.b(-21, 9, 30, 28, 50, 6, 'rock'); k.b(-21, 12, -30, 28, 53, 6, 'rock');
      k.b(-33, 7, 19, 4, 8, 16, 'rock'); k.b(-32.4, 4.4, -17.5, 5, 5, 11, 'rock'); k.b(-24, 3.4, 26, 9, 4, 4, 'rock'); k.b(-17, 1.4, 25.4, 6, 2, 5, 'rock');
      for (let i = 0; i < 9; i++) { crag(k, -34.6 + R(), 1 + R() * 9, -27 + i * 6.4 + R() * 3, 3, 2.5 + R() * 6, 5 + R() * 4); crag(k, -34 + i * 2.9 + R() * 2, R() * 10, 27.8, 4 + R() * 4, 2 + R() * 6, 2.6); crag(k, -34 + i * 2.9 + R() * 2, R() * 12, -27.8, 4 + R() * 4, 2 + R() * 6, 2.6); }
      for (let i = 0; i < 12; i++) k.d(-RIM - 0.15, -0.6 - R() * 1.5, -25 + i * 4.4, 1 + R() * 0.8, 3 + R() * 6, 3.4 + R() * 2, 'rock', { rz: (R() - 0.5) * 0.14, ry: (R() - 0.5) * 0.3 }); // the face of the cliff
      for (let i = 0; i < 46; i++) { const x = -9 - R() * 23, z = R() * 50 - 25, s = 0.15 + R() * 0.5; if (Math.abs(z) > 4) k.d(x, s * 0.6, z, s * 1.4, s, s, 'rock', { ry: R() * 3, rx: R() }); } // stones
      // Ways over: a rock bridge, and a ledge below the rim with steps back up
      k.b(-3.8, -0.4, 15.5, 7.6, 1.6, 3, 'rock'); k.d(-3.8, -1.6, 15.5, 7.6, 2.4, 2, 'rock', { rz: 0.12 });
      k.b(-RIM + 1.2, -3.6, -7.5, 2.6, 1.2, 25, 'rock'); k.stairs('z', -1, -RIM - 1.6, -11.6, -3.6, 0, 8.4, 3, 'rock', 2);

      // Half an aeroplane. The floor, then sides with the windows gone, then the roof
      const x0 = -29, x1 = -3.4, L = x1 - x0, mid = (x0 + x1) / 2, S = 2.35;
      k.b(mid, FLOOR, 0, L, 0.3, 4.7, 'cabin'); k.b(mid, FLOOR - 0.3, 0, L - 3, FLOOR - 0.3, 3.2, 'plane');
      const doors = [[-13, 2.4], [-24.4, 2.4]], open = [];
      for (let x = x0 + 1.5; x < x1 - 0.5; x += 1.5) if (doors.every(([a, w]) => Math.abs(x - a) > w / 2 + 0.9)) open.push([x, 0.85, FLOOR + 1.0, FLOOR + 1.85]);
      for (const s of [-1, 1]) k.wall('x', s * S, x0, x1, FLOOR - 0.3, FLOOR + 2.6, 'plane', [...doors.map(([a, w]) => [a, w, FLOOR, FLOOR + 2.3]), ...open], 0.16);
      k.b(mid, ROOF, 0, L, 0.2, 3.5, 'plane');
      for (const s of [-1, 1]) { k.d(mid, ROOF - 0.12, s * 2.08, L, 0.12, 1.02, 'plane', { rx: s * 0.82 }); k.d(mid, FLOOR - 0.35, s * 2.02, L - 1, 0.12, 1.2, 'plane', { rx: s * -0.86 }); k.d(mid, FLOOR + 0.72, s * (S + 0.09), L, 0.26, 0.02, 'stripe'); k.d(mid, ROOF - 0.26, s * 1.2, L - 1, 0.05, 0.1, 'dim'); }
      // Seats either side of the aisle, some torn out
      for (let i = 0; i < 15; i++) { const x = x0 + 2.4 + i * 1.5; for (const s of [-1, 1]) if ((i * 5 + (s > 0 ? 2 : 0)) % 7 > 1 && doors.every(([a, w]) => Math.abs(x - a) > w / 2 + 0.7)) { k.b(x, FLOOR + 1.05, s * 1.5, 0.28, 0.7, 1.3, 'seat'); k.b(x + 0.36, FLOOR + 0.48, s * 1.5, 0.6, 0.3, 1.3, 'seat'); k.d(x, FLOOR + 1.12, s * 1.5, 0.3, 0.2, 1.1, 'linen'); } }
      for (const [x, z, a] of [[-6.4, 0.3, 0.7], [-17.2, 0.2, -0.5]]) { k.d(x, 2.2, z, 0.05, 2.1, 0.05, 'rubber', { rz: a * 0.2 }); k.d(x, FLOOR + 1.2, z + 0.1, 0.24, 0.2, 0.24, 'amber', { ry: a }); } // oxygen masks and wires
      for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; k.d(x1 + 0.2 + R() * 0.7, 2.75 + Math.sin(a) * 1.75 + 0.6, Math.cos(a) * 2.2, 1.3 + R(), 0.08, 0.7, 'plane', { rx: -a + PI / 2, rz: (R() - 0.5) * 0.7 }); } // torn metal where it broke
      for (const [a] of doors) for (const s of [-1, 1]) { k.b(a, 0.8, s * 2.95, 2.6, 0.8, 0.8, 'dust'); k.b(a, 0.4, s * 3.7, 3, 0.4, 0.9, 'dust'); k.d(a, FLOOR + 2.38, s * (S + 0.1), 1.2, 0.16, 0.03, 'red'); }
      // A wing, one end in the ground, with its engine torn off beside it
      k.stairs('z', -1, -18.5, 19.6, 0, 2.5, 7, 6, 'plane', 0.4); k.b(-18, 2.5, 7.6, 7, 0.4, 10, 'plane'); k.b(-18, 2.1, 4, 5.4, 2.1, 2.4, 'plane'); k.d(-14.4, 2.5, 7.6, 0.5, 0.3, 10, 'stripe');
      k.b(-13, 2.3, 15.6, 5, 2.6, 2.6, 'plane'); k.d(-10.45, 2.1, 15.6, 0.16, 2.1, 2.1, 'rubber'); for (let i = 0; i < 6; i++) k.d(-10.36, 2.1, 15.6, 0.05, 2.1, 0.2, 'steel', { rx: i / 6 * PI }); k.d(-13, 2.6, 15.6, 4.6, 2.9, 2, 'plane', { rx: PI / 4 });
      // Luggage and slabs, for cover
      k.b(-25.5, 1.3, -11, 3.4, 1.6, 1.8, 'rock'); k.b(-14, 1.9, -9.8, 2, 2.2, 3.4, 'rock'); k.b(-12.5, 1, -22, 4.4, 1.2, 1.4, 'plane'); k.b(-27, 2.2, 9, 1.9, 2.4, 3.6, 'rock');
      for (const [x, z, h, m] of [[-11, -7.4, 0.7, 'cloth'], [-10.1, -6.7, 0.5, 'rubber'], [-21, -7.4, 0.6, 'container2'], [-22, 14.6, 0.55, 'rubber'], [-9.6, 8.4, 0.7, 'container']]) k.d(x, h, z, 0.8, h, 0.5, m, { ry: x });
      k.b(-27, 13, -21, 0.4, 13, 0.4, 'steel'); k.d(-27, 13.2, -21, 0.3, 0.3, 0.3, 'red'); // a mast the search party left
    });
    // The tail with its fin at one end, the nose at the other
    c.b(-26.6, 11.5, 0, 5.2, 7.1, 0.5, 'plane'); c.d(-28.4, 12.3, 0, 3.6, 6.4, 0.42, 'plane', { rz: -0.5 }); c.d(-27, 10.6, 0, 4.4, 1.3, 0.56, 'stripe'); c.b(-28.2, 5.2, 0, 3, 0.35, 11, 'plane');
    c.s('VESPER AIR', -10.5, 3.72, -2.46, PI, 0.56, 'dead'); c.s('VESPER AIR', 10.5, 3.72, 2.46, 0, 0.56, 'dead');
    c.b(29.6, 4.1, 0, 1.6, 3.2, 4.2, 'plane'); c.d(30.6, 3.7, 0, 2, 2.6, 3.4, 'plane', { rz: -0.4 }); c.d(29.9, 4.2, 0, 1, 0.7, 3.6, 'rubber', { rz: -0.5 }); c.b(26.6, 11.5, 0, 1.4, 7.1, 1.4, 'rock'); c.d(26.6, 11.9, 0, 1.9, 7.6, 1.6, 'rock', { ry: 0.5, rz: 0.06 }); c.b(28, 5.2, 0, 3, 0.7, 8, 'rock'); // the cliff it hit, which fell on it
    // The rock that stands in the canyon, and the galley that came to rest on it
    c.b(0, 0.9, 0, 4.4, 41, 8.4, 'rock'); c.b(0, 4.2, 0, 1.5, 3.3, 3.6, 'plane'); c.d(0, 4.35, 0, 1.8, 0.3, 3.9, 'stripe', { ry: 0.08 }); for (const s of [-1, 1]) { c.d(s * 0.77, 2.9, 0.6 * s, 0.03, 0.5, 1.1, 'red'); c.d(s * 2.1, 0.7, s * 3.4, 1.4, 6, 2.6, 'rock', { rz: s * 0.2, ry: 0.6 }); }
    // The river of dark at the bottom, and more canyon to both sides
    for (const s of [-1, 1]) { c.d(s * 26, 4, s * 62, 34, 50, 58, 'rock'); c.d(s * -27, 8, s * 66, 30, 54, 62, 'rock'); c.d(s * 60, 26, s * 10, 40, 60, 110, 'rock'); c.d(s * 40, 17, s * -30, 9, 40, 30, 'rock', { ry: 0.3 }); }
  }

  const TEAM = [[-30, 6.5], [-30.5, -11], [-28, 20]].map(([x, z]) => at(x, 0, z, EAST)), FFA = [at(-30, 0, 6.5, EAST), at(-10, 0, 21, EAST), at(-20, 0, -22, EAST), at(-26, FLOOR, 0, EAST)];
  TV.World.add('wreck', {
    name: 'Dead Air', note: 'Crashed airliner over a canyon, small', build, size: 0.9, edge: [34.5, 27.5, 19],
    teams: [TEAM, turned(TEAM)], ffa: [...FFA, ...turned(FFA)],
    lamps: [[-26.6, 12.2, 0], [26.6, 12.6, 0], [-9, 1.2, -24], [9, 1.2, 24]],
    lights: [[-9, 3.9, 0, RED, 26, 14], [9, 3.9, 0, RED, 26, 14], [-20, 3.9, 0, COLD, 20, 13], [20, 3.9, 0, COLD, 20, 13], [0, -6, 0, AMBER, 60, 26]],
    mood: { hemi: 3.6, sky: 0xa8949c, ground: 0x3a2a28, moon: 4.8, light: 0xffe6d4, from: [-0.35, 0.62, 0.6], fog: [26, 170], view: [38, 18, 1], zen: [0.004, 0.003, 0.007], mid: [0.02, 0.013, 0.019], hor: [0.062, 0.036, 0.036], stars: 1 },
  });
})();

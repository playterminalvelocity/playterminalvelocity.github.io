// Blackout: a wide neon street in the rain, with a square in the middle. Every so often the power fails: windows, lamps and tubes go dark, and only the signs and
// your blades still glow (mood.cut, done by render.js, and the same moment for everyone in a match).
(() => {
  const { both, kit, stretch, sides, at, turned, dice, EAST, NORTH, SOUTH, WEST, COLD, RED, VIOLET, PALE } = TV.Draft, PI = Math.PI;
  const FRONT = 8, BACK = 25, WALL = 31, END = 62, UP = 5, ROOF = 9.6; // half the street, the back of the houses, the wall behind the alley; floors

  // Drawn as a narrow street, then pulled apart: the street, the alleys, the houses and the arcades all get wider
  const S = stretch(sides([[4.2, 4], [9.4, 3], [22.6, 5], [38.3, 5], [47.1, 5]]), sides([[1.9, 5], [20.3, 3], [27.7, 5]]));

  function build(bare) {
    const raw = S.wrap(bare), R = dice(5), c = kit(raw);
    c.b(0, 0, 0, END * 2 + 2, 1, WALL * 2 + 2, 'wet');
    let side = 0;
    both(raw, (k) => {
      const { b, d, s, stairs, wall, slab, rail } = k, first = !side++;
      for (const [x0, x1] of [[-60, 60]]) { b((x0 + x1) / 2, 0.18, 6.7, x1 - x0, 0.6, 2.6, 'concrete'); d((x0 + x1) / 2, 0.19, 5.36, x1 - x0, 0.12, 0.12, 'paint'); }
      // What closes the street off: the wall behind the alley, and a flood barrier at the end
      wall('x', WALL + 0.5, -END - 1, END + 1, 0, 19, 'brick', [], 1); wall('z', -END - 0.5, -WALL, WALL, 0, 17, 'brick', [], 1);
      wall('z', -END + 0.2, -8, 8, 0, 6, 'shutter', [], 0.5); d(-END + 0.5, 6.2, 0, 0.3, 0.12, 16, 'red'); s('NO WAY OUT', -END + 0.52, 7.4, 0, PI / 2, 1.6, 'red');
      for (let i = 0; i < 9; i++) { const x = -56 + i * 14; d(x, 14, WALL - 0.02, 9, 3, 0.04, 'lit'); d(x, 8.6, WALL - 0.02, 9, 3, 0.04, 'lit'); }

      const windows = (x0, x1, z, dir, y0, y1) => { for (let y = y0; y < y1; y += 3.6) d((x0 + x1) / 2, y + 2, z + dir * 0.03, x1 - x0 - 2.4, 1.5, 0.04, 'lit'); };
      const cornice = (x0, x1, y) => { d((x0 + x1) / 2, y, FRONT - 0.18, x1 - x0 + 0.3, 0.3, 0.5, 'dark'); };

      // A house you can go through: a shop, a floor over it with a balcony, and stairs on up to the roof
      const house = (x0, x1, name, tone) => {
        const m = (x0 + x1) / 2, W = x1 - x0;
        slab(x0, FRONT, x1, BACK, 0.18, 0.5, 'tile');
        wall('x', FRONT + 0.2, x0, x1, 0.18, ROOF, 'brick', [[m - 5.2, 5, 0.18, 3.5], [m + 5.2, 5, 0.18, 3.5], [m, 2.4, UP, 8], [m - 6.4, 4, UP + 1, 8.2], [m + 6.4, 4, UP + 1, 8.2]]);
        wall('x', BACK - 0.2, x0, x1, 0.18, ROOF, 'brick', [[m + 1, 3, 0.18, 3.2], [m - 5, 3, UP + 1, 8]]);
        wall('z', x0 + 0.2, FRONT, BACK, 0.18, ROOF, 'brick', [[13, 2.8, 0.18, 3.2], [14, 3, UP + 1, 8]]); wall('z', x1 - 0.2, FRONT, BACK, 0.18, ROOF, 'brick', [[17.5, 2.8, 0.18, 3.2], [13, 3, UP + 1, 8]]);
        slab(x0 + 0.4, FRONT + 0.4, x1 - 0.4, BACK - 0.4, UP, 0.4, 'tile', [[x0 + 4.6, 21.9, x0 + 12.6, 24.4]]);
        slab(x0, FRONT, x1, BACK, ROOF, 0.4, 'concrete', [[x1 - 12.6, 21.9, x1 - 4.6, 24.4]]);
        stairs('x', 1, x0 + 1.8, 23.2, 0.18, UP, 10.8, 2.3, 'steel', 0.4); stairs('x', -1, x1 - 1.8, 23.2, UP, ROOF, 10.8, 2.3, 'steel', 0.4);
        b(m, UP, 7.1, W - 3, 0.3, 1.9, 'steel'); rail('x', 6.25, x0 + 1.5, x1 - 1.5, UP); // the balcony
        for (const e of [-1, 1]) d(m + e * (W / 2 - 2), UP - 0.3, 7.1, 0.16, 0.4, 1.9, 'dark');
        b(m - 4, 1.3, 14, 7, 1.12, 1, 'dark'); d(m - 4, 1.33, 14, 6.8, 0.04, 0.8, 'mains'); b(m + 5, 2.4, 15.5, 1, 2.2, 6, 'steel'); b(m + 1, UP + 1.1, 15, 5, 1.1, 1.2, 'wood'); b(m - 6.6, UP + 2.2, 17, 1, 2.2, 5, 'dark');
        for (const [y, z] of [[UP - 0.42, 12], [UP - 0.42, 18], [ROOF - 0.42, 14]]) d(m, y, z, 5, 0.06, 0.2, 'mains');
        for (const [x, y] of [[m, 4.35]]) s(name, x, y, FRONT - 0.03, PI, 0.95, tone);
        d(m, 3.62, FRONT - 0.04, W - 5, 0.05, 0.06, tone);
        b(m + 2, ROOF + 1.5, 14, 4, 1.5, 2.6, 'steel'); b(x0 + 3, ROOF + 2.4, 18, 3, 2.4, 3, 'concrete'); b(m - 3.6, ROOF + 1, 10.4, 5, 1, 0.8, 'brick');
        cornice(x0, x1, ROOF + 0.1);
      };
      // A tower: solid, with ledges to hook on to. way: a passage straight through it
      const tower = (x0, x1, H, way) => {
        const m = (x0 + x1) / 2;
        if (way) { for (const [a, e] of [[x0, m - 2], [m + 2, x1]]) b((a + e) / 2, 4.4, 16.5, e - a, 5, 17, 'brick'); b(m, H, 16.5, x1 - x0, H - 4.4, 17, 'brick'); for (const z of [10, 14, 18, 22]) d(m, 4.38, z, 2.4, 0.06, 0.2, 'mains'); for (const z of [FRONT - 0.05, BACK + 0.05]) d(m, 4.6, z, 4.4, 0.1, 0.08, 'violet'); b(m + 1.2, 1.1, 16.5, 1.5, 1.1, 2.6, 'container2'); }
        else b(m, H, 16.5, x1 - x0, H + 0.5, 17, 'brick');
        windows(x0, x1, FRONT, -1, 5.4, H - 3); windows(x0, x1, BACK, 1, 5.4, H - 3);
        for (const q of [-5.6, 5.6]) { b(m + q, UP, 7.1, 5, 0.3, 1.9, 'steel'); rail('x', 6.25, m + q - 2.5, m + q + 2.5, UP); b(m + q, ROOF, 7.4, 4, 0.3, 1.3, 'steel'); }
        d(m, 3.3, FRONT - 0.04, x1 - x0 - 6, 3, 0.06, 'shutter'); cornice(x0, x1, H + 0.1);
        b(m - 4, H + 6, 16, 0.5, 6, 0.5, 'steel'); d(m - 4, H + 6.2, 16, 0.3, 0.3, 0.3, 'red');
      };
      tower(-60, -39, 21, false); house(-35, -13, first ? 'MIDNIGHT PAWN' : 'SOFT TEETH', 'violet'); tower(13, 35, 17, true); house(39, 60, first ? 'HOTEL NEVER' : 'THE LAST BATH', 'red');
      // Between them: an arcade, open front and back, with a terrace on top. A footbridge joins the two
      slab(-9, FRONT, 9, BACK, 0.18, 0.5, 'tile'); slab(-9, FRONT, 9, BACK, 5.6, 0.5, 'concrete');
      wall('z', -8.8, FRONT, BACK, 0.18, 5.1, 'brick', [[19, 3, 0.18, 3.2]]); wall('z', 8.8, FRONT, BACK, 0.18, 5.1, 'brick', [[12.6, 3, 0.18, 3.2]]);
      for (const x of [-3.2, 3.2]) for (const z of [9, 24]) b(x, 5.1, z, 0.8, 5, 0.8, 'concrete');
      for (const [x, z, tone] of [[-6.6, 12, 'red'], [-6.6, 14.2, 'violet'], [6.8, 17, 'cold'], [6.8, 19.2, 'red'], [-1.2, 16.5, 'violet'], [1.2, 16.5, 'cold'], [-1.2, 19, 'cold'], [1.2, 19, 'violet']]) { b(x, 2.1, z, 1.1, 1.95, 1.6, 'dark'); const e = Math.abs(x) > 5 ? -Math.sign(x) : Math.sign(x); d(x + e * 0.56, 1.85, z, 0.03, 0.62, 1.2, tone); d(x + e * 0.62, 1.05, z, 0.3, 0.1, 1.3, 'steel'); }
      for (const z of [12, 21]) d(0, 5.08, z, 9, 0.06, 0.2, 'mains'); s(first ? 'GAME OVER' : 'ONE MORE', 0, 4.4, FRONT - 0.1, PI, 0.98, 'red'); d(0, 5.3, FRONT - 0.06, 17.6, 0.08, 0.08, 'violet'); d(0, 3.66, FRONT - 0.06, 17.6, 0.06, 0.08, 'red');
      rail('x', FRONT + 0.15, -9, -2.2, 5.6); rail('x', FRONT + 0.15, 2.2, 9, 5.6);
      b(0, 12.6, 21.5, 14, 5.6, 0.6, 'dark'); for (const x of [-6, 6]) b(x, 12.6, 22.3, 0.4, 7, 0.4, 'steel'); s(first ? 'STAY UP' : 'NO SIGNAL', 0, 9.8, 21.17, PI, 2.2, 'violet'); d(0, 12.3, 21.16, 13.4, 0.08, 0.04, 'cold'); d(0, 7.3, 21.16, 13.4, 0.08, 0.04, 'cold');
      b(-6, 7, 13, 2.6, 1.4, 2.6, 'steel'); b(6.6, 6.7, 16, 3.4, 1.1, 1.2, 'dark'); stairs('x', 1, -19.4, 26.4, 0, 5.6, 10.4, 2, 'steel', 0.4); slab(-9, BACK, -5.6, 27.4, 5.6, 0.4, 'steel'); // up from the alley

      // Signs that stick out over the street. They hold a hook
      for (const [x, y, text, tone] of [[-49.5, 11, 'NOIR', 'cold'], [-36, 8.4, 'PAWN', 'violet'], [-11, 9.4, '24 H', 'red'], [12, 8.2, 'RAMEN', 'red'], [24, 12.4, 'VEIL', 'violet'], [37, 8.8, 'HOTEL', 'cold']]) {
        b(x, y, 6, 0.4, 2.2, 3.7, 'dark'); d(x, y + 0.4, 7.6, 0.14, 0.4, 0.8, 'steel');
        for (const e of [-1, 1]) { s(text, x + e * 0.22, y - 1.08, 6, e * PI / 2, text.length > 4 ? 1.02 : 1.2, tone); d(x + e * 0.21, y - 0.05, 6, 0.03, 0.05, 3.5, tone); d(x + e * 0.21, y - 2.1, 6, 0.03, 0.05, 3.5, tone); }
        d(x, 0.012, 3, 1.8, 0.004, 5, { red: 'sheenR', violet: 'sheenV', cold: 'sheenC' }[tone]); // and shine in the wet
      }
      // Street lamps, wires and pipes over the street
      for (const x of [-42, -18, 6, 30, 54]) { b(x, 6.4, 5.7, 0.18, 6.4, 0.18, 'steel'); d(x, 6.5, 4.7, 0.14, 0.12, 2.2, 'steel'); d(x, 6.38, 3.9, 0.3, 0.07, 0.8, 'mains'); d(x, 0.012, 2.4, 1.1, 0.004, 4, 'sheenC'); }
      for (let i = 0; i < 7; i++) { const x = -52 + i * 16 + R() * 6, y = 9 + R() * 5; d(x, y, 0, 0.05, 0.05, 16.5, 'rubber', { ry: (R() - 0.5) * 0.5, rx: (R() - 0.5) * 0.16 }); }
      b(-24, 13, 0, 0.6, 0.6, 16.4, 'steel'); b(-44, 11.4, 0, 0.5, 0.5, 16.4, 'steel');
      // Things left in the street and the alley
      const car = (x, z, flat) => { b(x, 0.95, z, flat ? 4.3 : 1.9, 0.7, flat ? 1.9 : 4.3, 'rubber'); b(x, 1.55, z, flat ? 2.2 : 1.6, 0.6, flat ? 1.6 : 2.2, 'dark'); for (const e of [-0.6, 0.6]) d(x + (flat ? 2.16 : e), 0.8, z + (flat ? e : 2.16), flat ? 0.04 : 0.4, 0.12, flat ? 0.4 : 0.04, 'red'); };
      car(-46, 3.6, true); car(-20, -3.4, true);
      const stall = (x, z, tone) => { b(x, 1.1, z, 3.6, 1.1, 1.4, 'wood'); b(x, 2.9, z, 4.2, 0.2, 2.6, 'cloth'); for (const e of [-1.7, 1.7]) d(x + e, 2.7, z + 0.9, 0.08, 2.7, 0.08, 'steel'); d(x, 2.68, z - 0.4, 2.8, 0.06, 0.08, 'mains'); d(x, 2.72, z - 1.32, 4, 0.05, 0.05, tone); };
      stall(-7, 3.2, 'red'); stall(20, 3.8, 'violet');
      b(-13.6, 2.2, 6.9, 1.4, 2.05, 1, 'dark'); d(-13.6, 2, 6.38, 1.1, 1.3, 0.04, 'violet'); b(36.2, 2.2, 7.4, 1.4, 2.05, 1, 'dark'); d(36.2, 2, 6.88, 1.1, 1.3, 0.04, 'cold');
      for (const [x, z, w, l] of [[-50, 26.7, 4, 1.8], [-33, 29.4, 2, 3], [4, 29, 4, 2], [18, 26.6, 2, 2], [44, 29, 4, 1.8], [30, 29.6, 2.4, 1.6]]) { b(x, 1.35, z, w, 1.35, l, 'container2'); d(x, 1.42, z, w + 0.1, 0.1, l + 0.1, 'dark'); }
      for (const x of [-37, -11, 11, 37]) { b(x, 4.6, 21, 4, 0.3, 0.5, 'steel'); d(x, 3.4, BACK + 5.96, 3, 0.07, 0.05, 'mains'); d(x, 0.012, 16, 1.6, 0.004, 5, 'sheenV'); } // cross alleys
      for (let i = 0; i < 12; i++) d(-57 + i * 10.4, 12 - (i % 3) * 2, WALL - 0.3, 0.24, 12, 0.24, 'steel'); // drainpipes
    });
    c.b(0, 5.6, 0, 4.4, 0.5, 16.2, 'steel'); for (const s of [-1, 1]) c.rail('z', s * 2.05, -8, 8, 5.6); c.s('MIND THE DARK', 2.24, 5.3, 0, PI / 2, 0.42, 'cold'); c.s('MIND THE DARK', -2.24, 5.3, 0, -PI / 2, 0.42, 'cold');
    square(bare);  }

  // What stands in the room that made, in real metres: a tram that stopped when the power did, in two cars you can run through, and
  // low things to duck behind that leave the view open
  function square(raw) {
    const o = kit(raw);
    o.b(0, 2.6, 0, 3, 2.6, 5, 'container'); // keeps the two ends of the street out of each other's sight
    both(raw, ({ b, d, s, rail }) => {
      const X = -22, Z = -6.4, L = 15;
      b(X, 0.55, Z, L, 0.3, 2.9, 'dark'); b(X, 3.6, Z, L + 0.4, 0.3, 3.1, 'container2'); d(X, 3.72, Z, L - 2, 0.12, 1.2, 'steel');
      for (const e of [-1, 1]) for (const [x, w] of [[-6.4, 2.2], [0, 4.6], [6.4, 2.2]]) { b(X + x, 1.5, Z + e * 1.35, w, 0.95, 0.16, 'container2'); d(X + x, 1.56, Z + e * 1.36, w, 0.07, 0.2, 'red'); }
      for (const e of [-1, 1]) for (const x of [-7.4, -2.3, 2.3, 7.4]) b(X + x, 3.3, Z + e * 1.35, 0.2, 2.75, 0.16, 'steel');
      for (const x of [-4, 0, 4]) d(X + x, 3.28, Z, 2, 0.05, 0.3, 'mains'); for (const x of [-5, 0, 5]) d(X + x, 0.26, Z, 1.6, 0.5, 2.4, 'rubber'); s('NOT IN SERVICE', X - L / 2 - 0.03, 3.2, Z, -PI / 2, 0.3, 'red');
      d(X + 20, 0.02, Z - 0.7, 62, 0.03, 0.1, 'steel'); d(X + 20, 0.02, Z + 0.7, 62, 0.03, 0.1, 'steel'); // its rails
      for (const [x, z, w, l] of [[-9, 4.4, 5, 1], [-36, 3, 1.1, 5], [-50, -3.4, 5, 1], [-66, 1.6, 1.1, 4.4], [-42, 9, 4.6, 1], [-71, -7.6, 4.6, 1]]) { b(x, 0.95, z, w, 0.95, l, 'concrete'); d(x, 0.98, z, w + 0.06, 0.06, l + 0.06, 'paint'); } // concrete barriers
      const car = (x, z, flat) => { b(x, 0.95, z, flat ? 4.3 : 1.9, 0.7, flat ? 1.9 : 4.3, 'rubber'); b(x, 1.55, z, flat ? 2.2 : 1.6, 0.6, flat ? 1.6 : 2.2, 'dark'); for (const e of [-0.6, 0.6]) d(x + (flat ? 2.16 : e), 0.8, z + (flat ? e : 2.16), flat ? 0.04 : 0.4, 0.12, flat ? 0.4 : 0.04, 'red'); };
      car(-56, 3, false); car(52, 8, true);
      b(33, 2.8, 8.6, 5.4, 2.5, 2.2, 'container2'); b(36.4, 1.9, 8.6, 1.4, 1.6, 2, 'dark'); for (const e of [-0.7, 0.7]) d(30.28, 1, 8.6 + e, 0.04, 0.16, 0.3, 'red'); // a van
      for (const [x, z, w, l, h] of [[-30, 38, 3, 1.4, 1], [8, 37, 3, 1.4, 1], [60, 39, 3, 1.4, 1], [-52, 35.4, 1.4, 4, 1.1], [-14, 41, 5, 1.2, 1.2], [26, 41.6, 4, 1.6, 1.1], [42, 35.6, 1.4, 3.4, 1.3], [74, 36, 1.4, 4, 1.1], [-72, 40, 1.4, 4, 1.1]]) b(x, h, z, w, h, l, 'wood'); // crates in the alley
      for (const [x, tone] of [[-60, 'violet'], [-34, 'cold'], [-6, 'red'], [20, 'cold'], [48, 'violet'], [72, 'red']]) { d(x, 3.6, 43.94, 6, 0.09, 0.06, tone); d(x, 0.012, 40.4, 5, 0.004, 5.4, { red: 'sheenR', violet: 'sheenV', cold: 'sheenC' }[tone]); }
      // A second way over the street, from a balcony to the ledge across from it
      b(-41.6, 5, 0, 2.6, 0.3, 22.3, 'steel'); for (const e of [-1.2, 1.2]) rail('z', -41.6 + e, -10.8, 10.8, 5); for (const z of [-7, 0, 7]) d(-41.6, 4.68, z, 1.6, 0.06, 0.24, 'mains');
      // In the shops: shelves and tables, and a few machines in the arcades
      for (const [x, z, w, l, h, m] of [[-38, 26, 4.4, 1, 1.3, 'wood'], [-31, 21, 1, 4.6, 1.3, 'steel'], [-42.6, 17.4, 1, 3.6, 1.3, 'steel'], [-25, 27, 3.6, 1.2, 1, 'dark'], [64, 26, 4.4, 1, 1.3, 'wood'], [72, 20, 1, 4.6, 1.3, 'steel'], [61.6, 17, 1, 3.4, 1.3, 'steel'], [77, 27, 3, 1.2, 1, 'dark'], [-10, 27, 3.4, 1.1, 1, 'dark'], [9, 26, 3.4, 1.1, 1, 'dark']]) { b(x, 0.18 + h, z, w, h, l, m); d(x, 0.2 + h, z, w + 0.06, 0.05, l + 0.06, 'dark'); }
      for (const [x, z, w, l] of [[-40, 24, 1.2, 4], [-28, 19, 4, 1.2], [-24, 26, 1.2, 3], [62, 22, 4, 1.2], [76, 20, 1.2, 4]]) b(x, 6.1, z, w, 1.1, l, 'wood'); // and upstairs
    });
  }

  const TEAM = [at(-57, 0, 0, EAST), at(-56, 0, 1.8, EAST), at(-56, 0, -1.8, EAST)].map(S.start);
  const FFA = [at(-57, 0, 0, EAST), at(-37, 0, 28, EAST), at(-5, 5.6, 19, SOUTH), at(-24, UP, 18, NORTH), at(24, 0, 28, WEST), at(52, 0.18, 19, NORTH)].map(S.start);
  TV.World.add('blackout', {
    name: 'Blackout', note: 'Neon street in the rain, the power fails', build, size: 1.5, edge: [84.2, 44.2, 27],
    teams: [TEAM, turned(TEAM)], ffa: [...FFA, ...turned(FFA)],
    lamps: [[-28, 23.4, 16], [28, 23.4, -16], [-60.9, 6.4, 7], [60.9, 6.4, -7]].map(S.spot),
    // The last word says what the light hangs on: see roomLights in render.js
    lights: [[-24, 6.4, 0, VIOLET, 130, 34], [24, 6.4, 0, RED, 130, 34], [0, 4.4, 0, PALE, 110, 30, 'mains'], [-46, 7, 0, COLD, 130, 30, 'mains'], [46, 7, 0, COLD, 130, 30, 'mains']].map(S.light),
    mood: { hemi: 5.6, sky: 0x8c93b8, ground: 0x3a3348, moon: 1.6, light: 0xa9b6e0, from: [-0.3, 0.86, -0.4], fog: [20, 165], view: [58, 17, 5], zen: [0.004, 0.003, 0.008], mid: [0.016, 0.012, 0.027], hor: [0.046, 0.032, 0.066], rain: true, cut: { every: 42, out: 8 } },
  });
})();

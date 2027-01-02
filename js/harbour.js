// Low Tide: a graveyard of ships on black sand, at night, with the sea out. Two freighters lie split open, with decks to run over and
// holds to run through. The sand is open ground (see world.js), drawn by ground.js, and the water all round is past the edge.
(() => {
  const { both, kit, at, turned, even, noise, soft, mix, dice, EAST, NORTH, SOUTH, COLD, RED, AMBER } = TV.Draft, PI = Math.PI, W = TV.World;
  const SEA = -0.55, SHIP = [-10, 30]; // how high the water stands, and the middle of the first ship. The other lies at the far end, turned round
  const DECK = 8.4;

  // ---------- The beach ----------
  const POOLS = [[-28, -3, 7], [-68, 28, 7], [-8, 48, 8], [40, -42, 7], [22, 12, 5.5]]; // water the tide left: [x, z, how wide]
  const BARS = [[95, 18, 8], [24, 78, 8], [-52, 76, 6]]; // sandbanks out in the sea, for the brave
  const shore = (x, z) => { const u = Math.max(0, Math.abs(x) - 62), v = Math.max(0, Math.abs(z) - 43); return Math.hypot(u, v) - 16.5 + even(x, z, 11) * 1.2; }; // less than 0 is on the beach
  // The shortest way out to sea from a place, and how far the water is that way
  function seaward(x, z) {
    const u = Math.abs(x) - 62, v = Math.abs(z) - 43, a = Math.max(0, u), b = Math.max(0, v), l = Math.hypot(a, b), [i, j] = l > 0.5 ? [a / l, b / l] : u > v ? [1, 0] : [0, 1];
    return { x: x < 0 ? -i : i, z: z < 0 ? -j : j, far: 16.5 - (l > 0.5 ? l : Math.max(u, v)) };
  }
  function height(x, z) {
    let h = 0.42 + even(x, z, 19) * 0.75 + even(x, z, 6) * 0.14;
    const out = shore(x, z);
    for (const s of [1, -1]) {
      const X = x * s, Z = z * s;
      for (const [px, pz, r] of POOLS) h = mix(-1.05, h, soft((Math.hypot(X - px, (Z - pz) * 1.3) - r * 0.45) / (r * 0.75)));
      const u = Math.max(0, Math.abs(X - SHIP[0] + 1) - 31), v = Math.abs(Math.abs(Z - SHIP[1]) - 7.6); // level inside the hulls, and banked up against them
      const inside = Math.max(u, Math.abs(Z - SHIP[1]) - 6.5);
      h = mix(0.15, h, soft(inside / 4)); if (u < 1 && inside > 0) h = Math.max(h, 0.95 - v * 0.55);
    }
    h = mix(h, -1.7, soft((out + 4) / 11)); if (out > 7) h -= Math.min(4, (out - 7) * 0.12);
    for (const s of [1, -1]) for (const [px, pz, r] of BARS) h = Math.max(h, mix(-3, 0.35, soft((r - Math.hypot(x * s - px, z * s - pz)) / (r * 0.7))));
    return h;
  }

  // What the kraken can take (see kraken.js) gets a name: everything that `make` builds, or only what `which` says
  function part(name, make, which = () => true) {
    const lists = [W.boxes, W.decor, W.signs], from = lists.map((l) => l.length);
    make();
    lists.forEach((l, i) => { for (const o of l.slice(from[i])) if (which(o)) o.part = name; });
  }

  // ---------- A ship ----------
  // u runs along it from stern to bow, v across. It broke at 2 to 12
  const fore = (k) => (o) => { const u = (o.x === undefined ? (o.x0 + o.x1) / 2 : o.x) * k.fx - SHIP[0]; return u > 10.5 || Math.abs(u - 6.6) < 0.05; }; // the front of it, and the planks that lead there
  function ship(k, name) {
    const [cx, cz] = SHIP, b = (u, top, v, w, h, d, kind) => k.b(cx + u, top, cz + v, w, h, d, kind), d = (u, top, v, w, h, l, kind, o) => k.d(cx + u, top, cz + v, w, h, l, kind, o), TOP = 9.2;
    // Sides: red below where the water used to be, black above
    const side = (v, u0, u1, top, holes = []) => { for (const [y0, y1, kind] of [[-2, 2.7, 'hullred'], [2.7, top, 'hull']]) if (y1 > y0) k.wall('x', cz + v, cx + u0, cx + u1, y0, y1, kind, holes.map(([c, w, lo, hi]) => [cx + c, w, lo, hi]), 0.5); };
    side(6.5, -30, 2, TOP, [[-9.5, 5.5, -2, 3.7]]); side(-6.5, -30, 2, TOP, [[-22, 5, -2, 3.7], [-3.5, 3.4, 4.2, 6.6]]);
    side(6.5, 12, 24, TOP, [[20, 3.6, 4.4, 6.8]]); side(-6.5, 12, 24, TOP, [[17.5, 5, -2, 3.7]]);
    for (const v of [-6.5, 6.5]) { side(v, 2, 3.4, v > 0 ? 6.6 : 5.2); side(v, 3.4, 4.6, v > 0 ? 3.1 : 3.9); side(v, 10.8, 12, v > 0 ? 5 : 7.2); d(3.1, v > 0 ? 7.8 : 6.2, v, 1.5, 1.4, 0.2, 'hull', { rz: -0.5 }); d(11.3, 7.9, v, 1.3, 1.5, 0.2, 'hull', { rz: 0.6 }); }
    k.wall('z', cx - 30, cz - 6.5, cz + 6.5, -2, TOP, 'hull', [], 0.6);
    d(-30.35, 1.6, 0, 0.12, 3.6, 13, 'hullred'); d(-31.2, 4.2, 0, 1.8, 5, 0.4, 'rust'); // the rudder, and a propeller
    for (const a of [0.4, 1.97, 3.54, 5.11]) d(-30.9, 1.7 + Math.sin(a) * 1.1 + 1.1, Math.cos(a) * 1.1, 0.16, 2.2, 0.95, 'brass', { rx: PI / 2 - a });
    // The bow comes to a point. Steps to the rules, but plated smooth
    const wide = (i) => 6.5 * (1 - i / 6) ** 0.72;
    for (let i = 0; i < 6; i++) {
      const u0 = 24 + i * 1.7, w0 = wide(i), w1 = wide(i + 1), mid = (w0 + w1) / 2, long = Math.hypot(1.7, w0 - w1) + 0.06, a = Math.atan2(w0 - w1, 1.7);
      for (const s of [-1, 1]) {
        for (const [y0, y1, kind] of [[-2, 2.7, 'hullred'], [2.7, TOP + 0.4 + i * 0.16, 'hull']]) { b(u0 + 0.85, y1, s * Math.max(0.35, mid - 0.7), 1.7, y1 - y0, 1.1, kind); d(u0 + 0.85, y1, s * mid, long, y1 - y0, 0.22, kind, { ry: s * a }); }
      }
      b(u0 + 0.85, DECK, 0, 1.7, 0.4, Math.max(0.6, mid * 2 - 1.2), 'plank');
    }
    // Decks, with a hatch over the stairs
    k.slab(cx - 29.7, cz - 6.25, cx + 0.6, cz + 6.25, DECK, 0.4, 'plank', [[cx - 13.4, cz - 6.25, cx - 4.8, cz - 2.6], [cx - 14, cz - 0.6, cx - 6, cz + 4.4]]);
    k.slab(cx + 12.6, cz - 6.25, cx + 24, cz + 6.25, DECK, 0.4, 'plank', [[cx + 15.4, cz - 2.4, cx + 20.4, cz + 2.4]]);
    b(6.6, DECK + 0.12, 2.6, 13.4, 0.24, 1.7, 'plank'); // somebody laid planks across the break
    // Inside: a walkway round the stern, up from the sand, and on up to the deck
    b(-28.2, 4.3, 0, 3, 0.35, 12.5, 'steel'); b(-21.7, 4.3, -4.9, 10, 0.35, 2.7, 'steel');
    k.stairs('x', -1, cx - 14.6, cz + 4.9, 0.1, 4.3, 12.1, 2.2, 'steel', 0.4); k.stairs('x', 1, cx - 16.7, cz - 4.9, 4.3, DECK, 11.9, 2.2, 'steel', 0.4);
    b(-1.8, 4.3, -4.9, 5, 0.35, 2.7, 'steel'); b(16, 4.3, 4.9, 7.6, 0.35, 2.6, 'steel'); b(22.4, 4.3, 0, 2.8, 0.35, 12.4, 'steel'); // ledges you need a jump or a hook for
    for (const u of [-25, -17, -1, 14, 23]) { d(u, DECK - 0.4, 0, 0.3, 0.5, 12.6, 'rust'); for (const v of [-6.1, 6.1]) d(u, DECK - 0.4, v, 0.3, 8.6, 0.35, 'rust'); } // frames
    b(-20, 1.7, 0.4, 2.6, 2.4, 2.6, 'wood'); b(-3, 2.9, 2.4, 2.8, 3.4, 5.6, 'container'); b(19.8, 1.6, 2.4, 3, 2.4, 2.2, 'wood');
    // The wheelhouse, open fore and aft, and the funnel behind it
    const H = DECK + 3.7;
    k.wall('z', cx - 20.2, cz - 4.8, cz + 4.8, DECK, H, 'hullpale', [[cz - 2.6, 2.2, DECK, DECK + 2.6], [cz + 2, 3.8, DECK + 1.25, DECK + 2.6]], 0.3);
    k.wall('z', cx - 27.4, cz - 4.8, cz + 4.8, DECK, H, 'hullpale', [[cz + 2.6, 2.2, DECK, DECK + 2.6]], 0.3);
    for (const v of [-4.8, 4.8]) k.wall('x', cz + v, cx - 27.4, cx - 20.2, DECK, H, 'hullpale', [[cx - 23.4, 3.4, DECK + 1.25, DECK + 2.6]], 0.3);
    b(-23.8, H + 0.3, 0, 8.2, 0.3, 10.6, 'dark'); b(-25.4, H + 4.4, 0, 2.8, 4.1, 3, 'hullred'); d(-25.4, H + 3.6, 0, 2.86, 0.9, 3.06, 'dark'); b(-21.4, H + 6.6, -2.8, 0.3, 6.3, 0.3, 'steel'); d(-21.4, H + 5.4, -2.8, 0.14, 0.14, 4, 'steel'); d(-21.4, H + 6.8, -2.8, 0.22, 0.22, 0.22, 'red');
    b(-21, DECK + 1.1, 1.2, 0.9, 1.1, 3.4, 'dark'); d(-20.99, DECK + 1.13, 1.2, 0.7, 0.05, 3, 'amber'); d(-23.8, H - 0.02, 0, 0.3, 0.06, 3, 'amber');
    // On deck
    b(-3, DECK + 1.2, 4.7, 4, 1.2, 1.6, 'wood'); b(14, DECK + 1.3, -4.4, 1.8, 1.3, 2.4, 'steel'); b(22.6, DECK + 1, 0, 1.5, 1, 3.6, 'rust'); d(22.6, DECK + 1.3, 0, 0.5, 0.5, 4.4, 'steel');
    b(24.6, DECK + 9.4, 0, 0.4, 9.4, 0.4, 'steel'); d(18.7, DECK + 7.4, 0, 12.4, 0.12, 0.12, 'rubber', { rz: 0.26 }); // the forward mast and its stay
    // Portholes, a few still lit, and what is left of the name
    for (const s of [-1, 1]) for (const u of [-27, -24.5, -18, -15.5, -13, 14.5, 22.5]) { d(u, 6.9, s * 6.77, 0.72, 0.72, 0.06, 'rust'); d(u, 6.76, s * 6.79, 0.44, 0.44, 0.06, (Math.round(u * 2) + s) % 5 === 0 ? 'amber' : 'rubber'); }
    k.s(name, cx + 27.2, 7.4, cz - 5.42, PI + 0.34, 1.1, 'dead'); k.s(name, cx - 26.6, 5.4, cz - 6.79, PI, 1, 'dead');
    for (const [u, v, h] of [[-19, 6.8, 6], [-6, -6.8, 5], [13.5, 6.8, 5]]) d(u, DECK + 0.6, v, 0.12, h, 0.12, 'rubber'); // ropes over the side
  }

  function build(raw) {
    const R = dice(23), c = kit(raw), ground = raw.groundAt;
    let n = 0, crates = 0;
    both(raw, (k) => {
      part(`ship${n}`, () => ship(k, n ? 'MERCY' : 'ORPHEUS'), fore(k)); n++;
      // Containers that came off the decks. [x, z, long, along x?, top, material]
      const crate = (x, z, long, flat, top, kind) => { k.b(x, top, z, flat ? long : 2.6, top > 3 ? 2.6 : top + 1.6, flat ? 2.6 : long, kind); k.d(x, top + 0.02, z, flat ? long + 0.08 : 2.68, 0.14, flat ? 2.68 : long + 0.08, 'rust'); };
      const loose = (...o) => part(`crate${crates++}`, () => crate(...o)); // small enough, and near enough to the water, to be thrown
      crate(-60, 7, 12, false, 2.5, 'container'); loose(-60, 4.9, 6.2, false, 5.1, 'container2'); loose(-56.6, 9.9, 6.2, false, 2.3, 'container2');
      loose(-68, -19, 6.2, true, 2.4, 'container2'); crate(-38, -4.6, 6.2, true, 1.5, 'container'); crate(-60, -36, 12, true, 2.5, 'container'); loose(-58, -36, 6.2, true, 5.1, 'container2'); crate(-42, 48, 12, true, 2.3, 'container2'); loose(8, 47, 6.2, false, 2.2, 'container'); loose(46, 40, 6.2, true, 2.5, 'container'); crate(34, 17, 6.2, false, 1.5, 'container2');
      // The crane: four legs, a platform and an arm out over the middle
      const X = -46, Z = -17;
      for (const a of [-3, 3]) for (const e of [-3, 3]) { k.b(X + a, 19, Z + e, 0.8, 21, 0.8, 'rust'); }
      for (const y of [5.5, 11, 16.5]) for (const s of [-3, 3]) { k.d(X, y, Z + s, 6, 0.3, 0.3, 'rust'); k.d(X + s, y, Z, 0.3, 0.3, 6, 'rust'); k.d(X, y + 2.9, Z + s, 7.9, 0.2, 0.2, 'rust', { rz: 0.72 * Math.sign(s) }); }
      k.slab(X - 3.8, Z - 3.8, X + 3.8, Z + 3.8, 6.2, 0.35, 'steel', [[X - 1.4, Z - 1.4, X + 1.4, Z + 1.4]]);
      k.stairs('x', 1, X - 15.6, Z - 2.6, 0.2, 6.2, 11.8, 2, 'steel', 0.4);
      k.b(X, 20, Z, 8, 1, 8, 'rust'); k.b(X + 13, 21, Z + 2, 38, 1, 1.4, 'rust'); k.b(X - 7, 21.6, Z + 2, 4, 2.4, 3.2, 'dark'); k.b(X + 3, 23.4, Z - 1.8, 3, 3.4, 3, 'hullpale'); k.d(X + 4.52, 23, Z - 1.8, 0.05, 1.2, 2.4, 'dim'); // counterweight and cab
      for (let i = 0; i < 9; i++) k.d(X + 5 + i * 3, 22.7, Z + 2, 2.6, 0.16, 0.16, 'rust', { rz: i % 2 ? 0.72 : -0.72 }); k.d(X + 17, 23.6, Z + 2, 26, 0.2, 0.2, 'rust');
      k.d(X + 28, 20, Z + 2, 0.1, 9, 0.1, 'rubber'); k.b(X + 28, 11, Z + 2, 1.4, 1.6, 1.4, 'hullred'); k.d(X + 32, 21.2, Z + 2, 0.25, 0.25, 0.25, 'red'); // its hook
      // Nets, posts and an anchor
      for (let i = 0; i < 6; i++) k.b(-72 + i * 0.2, 1.9 - (i % 3) * 0.35, -4 - i * 3.4, 0.36, 3.4, 0.36, 'wood');
      k.b(38, 2.6, 6, 0.6, 4, 0.7, 'rust'); k.d(38, 1.2, 6, 0.5, 0.6, 3.6, 'rust', { rx: 0.18 }); k.d(38, 2.7, 6, 0.4, 0.4, 1.8, 'rust');
      for (let i = 0; i < 13; i++) k.d(37 - i * 0.62, ground(k.fx * (37 - i * 0.62), k.fz * (7 + i * 0.28)) + 0.16, 7 + i * 0.28, 0.56, 0.18, i % 2 ? 0.34 : 0.14, 'rust', { ry: -0.42 }); // its chain
      for (const [text, x, z, ry] of [['TIDE TURNS', -77, 14, PI / 2], ['THEY SEE YOU', -28, 59.5, PI]]) { const y = ground(x * k.fx, z * k.fz); k.b(x, 4.6, z, ry === PI ? 7.6 : 0.24, 1.6, ry === PI ? 0.24 : 7.6, 'wood'); for (const e of [-2.8, 2.8]) k.b(x + (ry === PI ? e : 0), 4.4, z + (ry === PI ? 0 : e), 0.3, 5 - y, 0.3, 'wood'); k.s(text, x + (ry === PI ? 0 : 0.14), 3.8, z - (ry === PI ? 0.14 : 0), ry, 0.86, 'red'); }
      // Rocks along the water, and a wreck too far out to reach
      for (let i = 0; i < 34; i++) { const a = R() * 6.28, x = Math.cos(a) * 79, z = Math.sin(a) * 61, h = 0.8 + R() * 1.6, w = 1.4 + R() * 2.4; if (shore(x, z) < 0.5) continue; const y = ground(x * k.fx, z * k.fz); k.d(x, y + h, z, w, h + 0.8, w * 0.8, 'rock', { ry: R() * 3, rx: R() * 0.3, rz: R() * 0.3 }); }
      k.d(-136, 9, 60, 14, 12, 46, 'dark', { rz: 0.12 }); k.d(-136, 16, 74, 9, 8, 9, 'dark', { rz: 0.12 }); k.d(-136, 24, 52, 0.8, 18, 0.8, 'dark', { rz: 0.12 });
      // Out on the open sand: lifeboats keel up, and plates off a hull. Low enough to shoot over, high enough to duck behind
      for (const [x, z, flat] of [[-26, 9, true], [-50, 14, false], [-17, -9, false], [-34, -27, true], [30, 27, false], [-70, 3, true], [56, 26, true]]) {
        const y = ground(x * k.fx, z * k.fz), long = 6.4; k.b(x, y + 0.9, z, flat ? long : 2.2, 1.5, flat ? 2.2 : long, 'wood'); k.b(x, y + 1.25, z, flat ? long * 0.8 : 1.3, 0.4, flat ? 1.3 : long * 0.8, 'hullpale'); k.d(x, y + 1.42, z, flat ? long * 0.9 : 0.2, 0.2, flat ? 0.2 : long * 0.9, 'rust');
      }
      for (const [x, z, w, l, h] of [[-38, 15, 0.5, 7, 2.4], [-22, -20, 7, 0.5, 2.1], [-56, -9, 0.5, 6, 2.3], [20, 24, 6, 0.5, 2]]) { const y = ground(x * k.fx, z * k.fz); k.b(x, y + h, z, w, h + 1, l, 'hullred'); k.d(x, y + h + 0.05, z, w + 0.1, 0.1, l + 0.1, 'rust'); }
    });
    // In the middle: the bones of a third ship. Ribs to run between, and the boiler nobody could carry off
    c.b(0, 0.9, 0, 46, 1.4, 0.9, 'rust');
    for (const x of [-21, -15, -9, -3, 3, 9, 15, 21]) for (const s of [-1, 1]) {
      const h = 8.2 - (Math.abs(x + s * 3) % 5) * 0.7;
      c.b(x, h, s * 5.4, 0.6, h + 1.4, 0.6, 'rust'); c.d(x, 1.75, s * 2.9, 0.5, 0.5, 5, 'rust', { rx: s * -0.16 }); c.d(x, h + 1.5, s * 5.75, 0.45, 2, 0.4, 'rust', { rx: s * 0.35 });
    }
    for (const s of [-1, 1]) { c.b(s * -11, 6.2, s * 5.4, 21, 0.4, 0.45, 'rust'); c.b(s * 13.5, 4.1, s * 5.4, 16, 0.4, 0.45, 'rust'); c.b(s * 15, 7, 0, 0.6, 0.5, 11, 'rust'); }
    c.b(0, 4.8, 0, 6.4, 5.4, 4.4, 'rust'); c.b(0, 5.7, 0, 5.2, 0.9, 2.6, 'rust'); for (const s of [-1, 1]) { c.d(s * 1.8, 4.9, 0, 0.35, 5, 4.56, 'dark'); c.d(s * 3.24, 2.9, 0, 0.1, 1.5, 1.5, 'dark'); c.d(s * 3.3, 2.5, 0, 0.05, 0.5, 0.8, 'red'); c.b(s * 1.2, 7.4, 0, 0.9, 1.8, 0.9, 'dark'); }
  }

  const FFA = [at(-74, height(-74, 11), 11, EAST), at(-24, height(-24, -49), -49, SOUTH), at(-48, height(-48, 53), 53, EAST), at(-66, height(-66, -27), -27, EAST), at(-12, DECK, 30, EAST), at(16, height(16, 53), 53, NORTH)];
  const TEAM = [[-75, 0], [-74, 5], [-74, -5]].map(([x, z]) => at(x, height(x, z), z, EAST));
  TV.World.add('harbour', {
    name: 'Low Tide', note: 'Ship graveyard on black sand, open air', build, size: 1.55, edge: [84, 65, 27], past: (x, z) => shore(x, z) > 5,
    land: { height, half: 128, paint: 'sand' },
    // mid: the middle of the first ship's front. hull: how far its skin is from there across, up and down. end: where that middle goes under.
    // arms: where each comes out of the water, where along the ship it takes hold, how far that slips along, to where round the hull, how thick
    // sea, pools: how high the water stands, and the pools on both halves of the island, for arms to come out of
    kraken: { seaward, sea: SEA, pools: POOLS.flatMap(([x, z]) => [[x, z], [-x, -z]]), mid: [13, 4.6, 30], hull: [7.3, 5.1, 6.7], end: [2, -15, 69], arms: [[-14, 80, -4.6, 3.4, 470, 2.1], [14, 86, 4.6, 2.2, 405, 1.9], [38, 80, 0, 0, 0, 2]] },
    teams: [TEAM, turned(TEAM)], ffa: [...FFA, ...turned(FFA)],
    lamps: [[-46, 21.4, -17], [46, 21.4, 17], [-35.4, 13.4, 32], [35.4, 13.4, -32]],
    lights: [[-33.8, 11.4, 30, AMBER, 40, 18], [33.8, 11.4, -30, AMBER, 40, 18], [-14, 6, 30, COLD, 60, 22], [14, 6, -30, COLD, 60, 22], [0, 3, 0, RED, 50, 18]],
    mood: { hemi: 4.6, sky: 0x86a3b2, ground: 0x2a3238, moon: 5.4, light: 0xcfe2ee, from: [-0.62, 0.5, 0.42], fog: [26, 205], view: [80, 28, 2], zen: [0.003, 0.006, 0.009], mid: [0.012, 0.022, 0.029], hor: [0.034, 0.054, 0.064], stars: 0.8, sea: SEA },
  });
})();

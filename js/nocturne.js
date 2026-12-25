// Two more kits, for the night. Seraph fell a long way and kept the wings (see wings.js for how those work), and Lullaby got up
// without waking.
// They use the tools of clothes.js, heads.js and crew.js.
(() => {
  const { PI, clamp, mix, rng, canvas, patch, ringAt, surface, loft, tube, ball, slab, both, flat, follow, MATS } = TV.Figures.kit;
  const K = TV.Clothes.cut, P = TV.Clothes.PIECES, TAU = 2 * PI, LR = [-1, 1];
  const { SIDES, V, ink, outlineAt, torso, layer, shell, front, upper, fore, cuff, sleeves, trunk, hem, waist, pants, shoes, laces, hang, feathers, ribbon, ring, print, pattern, on, knob, style, face, glow } = K;
  const { smooth, hill, around, body, inside, carve, drop, torn, seam, turn, claw, place, open, lapels } = K;
  const STEEL = 0xb4b6bf, DARK = 0x17181c;

  // ---------- Seraph: an angel, after the fall ----------
  P.hair.seraph = style(0xc6cad2, 131, (h) => { // past the waist, and over one eye
    const { R } = h, far = Math.max(0.19, h.back + 0.01);
    h.fine = 2;
    h.layers(0.46, 0, { each: () => ({ hold: 0.24, ease: 2 }) });
    for (let i = 0; i < 17; i++) h.loose(PI - 1.3 + i * 0.1625, 0.2 + R() * 0.55, 0.92 + R() * 0.28, 0.043, { steps: 14, layer: 0.012, hold: 0.05, back: far + R() * 0.03, ease: 3 });
    for (let i = 0; i < 15; i++) h.put(-0.3 + i * 0.075, 1.2 - i * 0.014, 0.33 + Math.sin(i / 14 * PI) * 0.07 + R() * 0.05, i % 4 === 3 ? 0.018 : 0.031, { sweep: 0.62 - i * 0.04 + (R() - 0.5) * 0.24, layer: 0.03 + i * 2 % 5 * 0.014 + (i % 4 === 3 ? 0.05 : 0), lift: 0.14, weight: 0.42, steps: 9 }); // the longer side of the parting
    for (let i = 0; i < 7; i++) h.put(-0.42 - i * 0.1, 1.14 - i * 0.03, 0.27 + i * 0.014 + R() * 0.03, 0.031, { sweep: -0.8 + i * 0.07, layer: 0.03 + (i % 2) * 0.02, lift: 0.13, steps: 8 });
    for (const [a, l, sweep, w] of [[-0.2, 0.24, -0.2, 0.017], [-0.3, 0.31, -0.42, 0.02], [-0.14, 0.33, 0.12, 0.014], [-0.46, 0.37, -0.36, 0.018]]) h.put(a, 1.08, l, w, { sweep, layer: 0.09, lift: 0.18, steps: 9 }); // strands that got away
    for (const s of LR) for (let i = 0; i < 7; i++) h.loose(s * (0.88 + i * 0.09), 0.78, 0.66 + R() * 0.3, 0.027, { layer: 0.05, steps: 14, back: 0, sweep: -s * 0.1, over: true, hold: 0.3, ease: 4 });
    h.wisps(4, 0);
  });

  face('seraph', { iris: 0xa4bab2, dark: 0x33423f, big: 1.04, h: 38, up: 0.8, tilt: -3, droop: 6, size: 30, white: '#dde1e1', lash: 13, lower: true, socket: 'rgba(24,20,32,.6)', frown: 5, lips: '#5d3f4a', mouth: [0, 0] });

  // The heads of two crosses, in the shape of the staff she no longer has. What light is left in them is the colour of your blade
  P.extra.seraph = { main: 0xa9aeb8, cut(f) {
    const { x } = K, b = f.on('head', 'steel'), g = f.on('head', `glow-${x.edge}`), col = ink(0xa9aeb8);
    for (const s of LR) {
      const o = V(s * 0.214, -0.082, 0.012), at = (y, z, q = 0) => V(o.x + s * (0.006 + q), o.y + y, o.z + z), side = V(0, 0, 1), up = V(0, 1, 0);
      ring(b, at(0, 0), 0.0075, 0.0018, col, side, up);
      seam(b, [at(-0.007, 0), at(-0.03, 0)], 0.0015, col);
      ring(b, at(-0.056, 0), 0.017, 0.0024, col, side, up);
      for (const [dy, dz, l] of [[1, 0, 0.026], [-1, 0, 0.075], [0, 1, 0.034], [0, -1, 0.034]]) claw(b, at(-0.056 + dy * 0.008, dz * 0.008), V(0, dy, dz), V(0, dy, dz), l, 0.0058, col, { flat: 0.5 });
      for (const [dy, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) claw(b, at(-0.056 + dy * 0.012, dz * 0.012), V(0, dy, dz), V(0, dy * 1.5, dz * 0.4), 0.02, 0.0032, col);
      ball(g, at(-0.056, 0).x, o.y - 0.056, o.z, 0.0055, 0.0095, 0.0075, 0xffffff, { seg: 6 });
    }
  } };

  // Black ribbon, thorns that point down, and the last piece of the crystal
  P.neck.seraph = { main: 0x26272d, cut(f) {
    const { B, x } = K, b = f.on('chest', 'gloss'), h = f.on('chest', 'hair'), col = ink(0x26272d), k = B.neck, R = rng(17), g = Math.max(0, x.bulk - 0.01);
    const at = around([[0.505, 0.047 * k, 0.0485, 0, 0.004], [0.45, 0.05 * k, 0.052, 0, 0.007], [0.418, 0.074 * k, 0.066, 0, 0.008], [0.385, 0.122 * k, 0.084 + g, 0, 0.008], [0.34, 0.158 * k, 0.1 + g, 0, 0.004]]);
    for (const [y, w, r] of [[0.489, 0.011, 0.004], [0.462, 0.016, 0.005], [0.43, 0.008, 0.005]]) carve(b, at, [y + w, y - w, 4], [-PI, PI, 32], (v, a, t) => r * Math.sin(t * PI) ** 0.4 + 0.0006, (v, a, t) => 0.8 + 0.5 * Math.sin(t * PI), col);
    for (let i = 0; i < 9; i++) for (const s of LR) { const a = (i - 4) * 0.42; seam(b, [at(0.482, a, 0.004), at(0.468, a + s * 0.12, 0.005), at(0.436, a + s * 0.2, 0.005)], 0.0021, col, { shade: () => 1.4 }); } // laced from one to the other
    for (let i = 0; i < 13; i++) { const a = (i - 6) * 0.27, d = V(Math.sin(a), 0, -Math.cos(a)), big = 1 - Math.abs(i - 6) * 0.07; claw(b, at(0.428, a, 0.003), d.clone().multiplyScalar(0.8).add(V(0, -0.8, 0)), d.clone().multiplyScalar(0.25).add(V(0, -1, 0)), (i % 2 ? 0.05 : 0.075) * big, 0.0072, col, { shade: (t) => 0.8 + t * 1.6 }); }
    if (!x.coat) for (let i = 0; i < 12; i++) { const a = (i - 5.5) * 0.36; if (Math.abs(a) > 0.5) feathers(h, at(0.415, a, 0.004), V(Math.sin(a) * 1.2, -0.15, -Math.cos(a)), 3, R, col, 0.85); }
    const p = at(0.4, 0, 0.012); seam(b, [at(0.43, 0, 0.006), p], 0.0022, STEEL);
    const y0 = p.y - 0.006, shard = (buf, r, l, c, o) => loft(buf, [[y0, 0.0006, 0.0006, p.x, p.z], [y0 - l * 0.3, r, r * 0.8, p.x, p.z], [y0 - l, 0.0006, 0.0006, p.x, p.z]], { seg: 6, sub: 1, color: c, uv: [0, 0], ...o });
    shard(f.on('chest', `glow-${x.edge}`), 0.0068, 0.043, 0xffffff);
    for (const s of LR) claw(b, V(p.x, y0, p.z), V(s, 0.1, -0.2), V(-s * 0.5, -1, -0.1), 0.034, 0.0032, STEEL);
  } };

  // Off the shoulder, laced shut, and cut open since
  P.top.seraph = { main: 0x2b2c33, cut(f) {
    const { x, B } = K, c = f.on('chest'), gl = f.on('chest', 'gloss'), h = f.on('chest', 'hair'), col = ink(0x2b2c33), dark = ink(DARK), R = rng(23), g = 0.007;
    trunk(f, x.skin, 0, { uv: [0, 0], wrinkle: null, shade: (t) => 0.86 + t * 0.14 });
    const at = body(0), top = (a) => 0.312 - 0.012 * hill(a / 0.16) - 0.02 * Math.sin(a) ** 2 - 0.045 * smooth((Math.abs(a) - 1.9) / 0.9); // straight across, lower at the back
    const bone = (a) => Math.max(...[0.3, 0.62, 1.0, 1.75, 2.35, 2.9].map((q) => hill((Math.abs(a) - q) / 0.022)));
    carve(c, at, [top, -0.13, 26], [-PI, PI, 84], (y, a) => g + 0.0022 * bone(a), (y, a) => (0.86 + 0.35 * bone(a) + 0.14 * Math.sin(y * 70 + Math.sin(a * 3) * 2)) * (1 - 0.35 * hill((Math.abs(a) - 1.57) / 0.3)), col, { uv: [6, 5] });
    seam(c, turn(-PI, PI, 64, (a) => at(top(a), a, g + 0.001)), 0.0042, dark, { centre: V(0, 0.29, 0) });
    x.bulk = Math.max(x.bulk, g);
    for (let i = 0; i < 9; i++) for (const s of LR) { const y = 0.262 - i * 0.034, e = 0.13 + 0.05 * hill((y - 0.2) / 0.12); if (i < 8) seam(gl, [at(y, s * e, g + 0.004), at(y - 0.017, 0, g + 0.008), at(y - 0.034, -s * e, g + 0.004)], 0.0024, 0x8b8e98); ball(gl, ...at(y, s * e, g + 0.003).toArray(), 0.0042, 0.0042, 0.003, STEEL, { seg: 6 }); }
    // Slashes, bound underneath
    for (const [y, a, w, tall, lean] of [[0.118, 0.98, 0.5, 0.0085, 0.05], [0.082, 0.84, 0.4, 0.007, 0.075], [0.05, 1.02, 0.54, 0.0095, 0.045], [0.012, 0.86, 0.42, 0.008, 0.02], [0.09, -0.98, 0.52, 0.0085, -0.06], [0.05, -0.84, 0.38, 0.007, -0.03], [0.016, -1.0, 0.5, 0.009, -0.05], [0.17, -1.2, 0.3, 0.007, 0.06], [0.07, 2.6, 0.5, 0.009, 0.04]]) {
      const lens = (q) => tall * Math.max(0, 1 - ((q - a) / w) ** 2), mid = (q) => y + (q - a) * lean + 0.004 * Math.sin((q - a) * 7);
      carve(c, at, [(q) => mid(q) + lens(q), (q) => mid(q) - lens(q), 3], [a - w, a + w, 16], g + 0.0032, (v, q, t) => 0.55 + 0.4 * t, 0xa09a9c, { uv: [2, 1] });
      for (const s of LR) seam(c, turn(a - w, a + w, 14, (q) => at(mid(q) + s * lens(q), q, g + 0.0035)), 0.0021, dark);
    }
    sleeves(f, x.skin, 0, { bare: true });
    if (x.coat) return;
    // What is left of the shoulders: a torn band, and feathers over the ends of it
    const low = torn(41, 44, 0.05), RUFF = [[0.35, 0.172, 0.112, 0, 0.004], [0.3, 0.182, 0.13, 0, 0], [0.24, 0.176, 0.138, 0, 0]].map(([y, w, d, q, z]) => [y, w * B.shoulder / 0.168, d, q, z]);
    drop(c, RUFF, { n: 13, amp: 0.05, drift: 0.8, pow: 0.7 }, [(a) => top(a) + 0.012, (a) => 0.262 - low(a) - 0.012 * Math.sin(a) ** 2, 6], [-PI, PI, 90], col, { shade: (y) => 1.15 - (0.32 - y) * 1.5 });
    for (const [n, s] of SIDES) {
      const a = f.on(`arm${n}`), p = f.on(`arm${n}`, 'hair'), arm = around(inside(`arm${n}`)), rag = torn(51 + s, 20, 0.05);
      drop(a, [[0.0, 0.062 * B.arm, 0.066 * B.arm], [-0.05, 0.078 * B.arm, 0.08 * B.arm], [-0.13, 0.082 * B.arm, 0.085 * B.arm]], { n: 7, amp: 0.07, pow: 0.7 }, [0.0, (q) => -0.055 - rag(q), 5], [-PI, PI, 40], col, { shade: (y) => 1.1 + y * 2 });
      cuff(f, `arm${n}`, 0.004, -0.012, 0.0085, { color: dark, sub: 1 });
      for (let i = 0; i < 11; i++) { const q = i / 11 * TAU; feathers(p, arm(0.004, q, 0.006), V(Math.sin(q) + s * 0.4, 0.42, -Math.cos(q)), 2, R, col, 1.15); }
    }
    for (let i = 0; i < 26; i++) { const a = -PI + (i + R()) / 26 * TAU; if (Math.abs(a) < 0.75) continue; feathers(h, at(top(a) + 0.004, a, 0.008), V(Math.sin(a), 0.3, -Math.cos(a)), 2, R, col, 1 + R() * 0.3); }
    const hemline = torn(61, 40, 0.06), [, w, d] = outlineAt(torso(g), -0.06);
    drop(c, [[-0.03, w + 0.004, d + 0.004], [-0.075, w + 0.03, d + 0.03], [-0.18, w + 0.062, d + 0.068]], { n: 9, amp: 0.05, drift: 1, pow: 0.8 }, [-0.03, (a) => -0.1 - hemline(a), 6], [-PI, PI, 90], col, {});
  } };

  // Black cloth wound round and round, gloves with the fingers gone, and plumes at the wrist
  P.arms.seraph = { main: 0x2b2c33, cut(f) {
    const { x, B } = K, col = ink(0x2b2c33), dark = ink(DARK), R = rng(29); x.palm = col;
    const wind = (joint, from, to, n, seed) => { // one turn overlapping the next, each a little crooked
      const at = around(inside(joint)), b = f.on(joint), h = (from - to) / n, Q = rng(seed);
      for (let i = 0; i < n; i++) { const y = from - i * h, lean = (i % 2 ? 1 : -1) * (0.012 + Q() * 0.016), turnd = Q() * 2, w = h * (1.15 + Q() * 0.35), up = 0.0025 + (i * 2 % 3) * 0.002, tone = 0.82 + Q() * 0.4; carve(b, (v, a, out) => at(v + lean * Math.sin(a + turnd), a, out), [y, y - w, 4], [-PI, PI, 18], (v, a, t) => up + 0.0034 * Math.min(1, t * 6, (1 - t) * 6), (v, a, t) => tone * (0.55 + 0.6 * Math.min(1, t * 3 + 0.2, (1 - t) * 3)), i % 4 === 2 ? dark : col, { uv: [3, 0.6] }); }
    };
    wind('elbowL', 0.01, -0.222, 9, 3); wind('armL', -0.165, -0.262, 4, 5); wind('elbowR', -0.045, -0.222, 7, 7);
    for (const [n, s] of SIDES) {
      const e = f.on(`elbow${n}`), low = around(inside(`elbow${n}`)), h = f.on(`elbow${n}`, 'hair'), hand = f.on(`hand${n}`);
      loft(e, [[-0.2, 0.037 * B.arm + x.puff, 0.04 * B.arm + x.puff], [-0.222, 0.036 * B.arm, 0.039 * B.arm], [-0.262, 0.031 * B.arm, 0.032 * B.arm]].map((r) => [r[0], r[1] + 0.004, r[2] + 0.004]), { color: dark, seg: 16 });
      for (let i = 0; i < 10; i++) { const q = i / 10 * TAU; feathers(h, low(-0.182, q, 0.009), V(Math.sin(q), -0.15, -Math.cos(q)), 3, R, col, 1.05); }
      cuff(f, `elbow${n}`, -0.172, -0.186, 0.012, { mat: 'gloss', color: dark, sub: 1, uv: [0, 0] });
      for (let i = 0; i < 4; i++) { const q = s * (0.6 + i * 0.75), p = low(-0.15 + i * 0.03, q, 0.008), d = V(Math.sin(q), 0, -Math.cos(q)), l = 0.07 + R() * 0.07; ribbon(e, [p, p.clone().addScaledVector(d, 0.014).add(V(0, -l * 0.35, 0)), p.clone().addScaledVector(d, 0.018).add(V(0, -l * 0.7, 0.006)), p.clone().addScaledVector(d, 0.012).add(V(0.004, -l, 0.01))].map((v) => v.toArray()), 0.0085, i % 2 ? dark : col, 0.35); } // loose ends
      const band = n === 'L' ? -0.13 : -0.205; cuff(f, `arm${n}`, band, band - 0.026, 0.0065, { mat: 'gloss', color: dark, sub: 1, uv: [0, 0] });
      const [, w] = outlineAt(upper(s, x.puff), band - 0.013); slab(f.on(`arm${n}`, 'gloss'), 0.008, 0.022, 0.026, 0.003, STEEL, s * (w + 0.008), band - 0.013, -0.006);
      slab(hand, 0.012, 0.03, 0.05, 0.006, dark, s * 0.036 * B.hand, 0.004, 0.004);
    }
  } };

  // A skirt torn open on one side and trailing on the other, over shorts and what is left of a pair of stockings
  P.legs.seraph = { main: 0x2b2c33, skirt: true, cut(f) {
    const { x, B } = K, col = ink(0x2b2c33), dark = ink(DARK), R = rng(37), bare = { uv: [0, 0], shade: () => 0.94 };
    pants(f, x.skin, 0, { thigh: bare, shin: bare });
    const leg = around(x.leg), shin = around(x.knee), j = B.leg;
    for (const [n] of SIDES) loft(f.on(`leg${n}`), [[0.034, 0.042, 0.052], [-0.01, 0.07, 0.084], [-0.06, 0.085, 0.099], [-0.13, 0.087, 0.1], [-0.19, 0.083, 0.093], [-0.196, 0.074, 0.084]].map((r) => [r[0], r[1] * j, r[2] * j]), { color: dark, seg: 16, wrinkle: { n: 12, amp: 0.03 } }); // shorts
    // Her right leg is covered, and her left is held together with straps
    const rip = torn(71, 18, 0.05), knit = { color: col, seg: 18, sub: 3, uv: [3, 3], shade: (t, a) => 0.9 + 0.12 * Math.sin(t * 24 + a * 2) }, over = (rings) => rings.map((r) => [r[0] + (r[0] > 0 ? 0.002 : -0.002), r[1] + 0.0024, r[2] + 0.0024, ...r.slice(3)]);
    carve(f.on('legR'), leg, [(a) => -0.225 - rip(a), -0.31, 4], [-PI, PI, 24], 0.0026, 0.95, col, { uv: [3, 1] }); loft(f.on('legR'), over([outlineAt(x.leg, -0.3), ...x.leg.filter((r) => r[0] < -0.35)]), knit);
    loft(f.on('kneeR'), over(x.knee), knit); loft(f.on('kneeL'), over([outlineAt(x.knee, -0.02), ...x.knee.filter((r) => r[0] < -0.05)]), knit);
    for (const [y, lean, w, c] of [[-0.215, 0.03, 0.011, col], [-0.262, -0.034, 0.013, dark], [-0.3, 0.02, 0.009, col], [-0.345, -0.028, 0.012, col], [-0.385, 0.03, 0.01, dark]]) carve(f.on('legL'), (v, a, out) => leg(v + lean * Math.sin(a + 0.6), a, out), [y + w, y - w, 3], [-PI, PI, 22], (v, a, t) => 0.0014 + 0.004 * Math.sin(t * PI) ** 0.5, (v, a, t) => 0.75 + 0.5 * Math.sin(t * PI), c, { uv: [4, 0.5] });
    { const p = leg(-0.262, -1.2, 0.006); slab(f.on('legL', 'gloss'), 0.024, 0.03, 0.008, 0.003, STEEL, p.x, p.y, p.z, 0, 1.2, 0.1); }
    waist(f, col, { band: dark });
    // The skirt itself. low: how long it is, all the way round
    f.joint('skirt', 'rig', 0, 0.9, 0).userData.long = true; // see drape() in figures.js
    const near = x.tails ? 0.62 : 1, long = (a) => { const q = ((a - 0.9) % TAU + TAU) % TAU; return near * (0.5 + 0.12 * Math.cos(q - 1.9) - 0.17 * hill((((a + 0.75) % TAU + TAU) % TAU) / 0.55) - 0.17 * hill((((a + 0.75) % TAU + TAU) % TAU - TAU) / 0.55)); };
    const S = [[0.02, 0.142, 0.113], [-0.05, 0.168, 0.14], [-0.2, 0.2, 0.18], [-0.42, 0.236, 0.226], [-0.7, 0.272, 0.27]].map(([y, w, d]) => [y, mix(0.15, w, x.tails ? 0.55 : 1), mix(0.121, d, x.tails ? 0.55 : 1)]), slit = [(t) => mix(-0.56, -0.36, smooth(t * 1.6)), (t) => TAU + mix(-0.56, -1.02, smooth(t * 1.6))];
    for (const [k, seed, c, short, rows, cols] of [[0, 81, col, 0, 11, 60], [-0.022, 91, dark, 0.05, 11, 40]]) { const rag = torn(seed, 58, 0.17), fine = torn(seed + 1, 150, 0.05); drop(f.on('skirt'), S, { n: 10, amp: 0.05, drift: 0.9, pow: 0.9 }, [0.02, (a, u) => { const q = mix(slit[0](1), slit[1](1), u); return -long(q) + short + (rag(q) + fine(q)) * near; }, rows], [slit[0], slit[1], cols], c, { out: k, shade: (y) => 1.12 + y * 0.7 }); }
    const at = around(S); // strips that hang on by a thread
    for (let i = 0; i < 7; i++) { const a = 0.1 + (i + R()) / 7 * (TAU - 1.6), y = -long(a) * (0.6 + R() * 0.15) + 0.03, l = (0.17 + R() * 0.1) * near, p = at(y, a, 0.004), d = V(Math.sin(a), 0, -Math.cos(a)), t = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar((R() - 0.5) * 0.05); ribbon(f.on('skirt'), [0, 0.35, 0.7, 1].map((k) => p.clone().addScaledVector(d, 0.05 * k * l / 0.2).addScaledVector(t, k * k).add(V(0, -l * k, 0)).toArray()), 0.013 + R() * 0.008, i % 3 ? col : dark, 0.12); }
  } };

  // Laced to the shin under a ruff of black plumes
  P.feet.seraph = { main: 0x232329, tall: -0.13, cut(f) {
    const { x } = K, col = ink(0x232329), dark = ink(0x121317), R = rng(43);
    shoes(f, col, { mat: 'gloss', top: -0.13, point: 0.8, thick: 0.03, sole: 0x0b0b0d, box: 2.1, more(b, shin, s, over, n) {
      laces(b, 3, 0x7f828c, [-0.03, -0.132], [0.012, -0.098], 0.028);
      for (const [y, z] of [[0.022, -0.016]]) loft(b, [[y + 0.011, 0.06 + over, 0.079 + over, 0, z], [y + 0.006, 0.065 + over, 0.086 + over, 0, z], [y - 0.006, 0.067 + over * 0.6, 0.091 + over * 0.6, 0, z], [y - 0.011, 0.062, 0.09, 0, z]], { color: dark, seg: 18, sub: 1, uv: [0, 0] });
      slab(b, 0.01, 0.024, 0.028, 0.004, STEEL, s * (0.066 + over), 0.022, -0.03);
      if (x.wide) return;
      const at = around([[-0.12, 0.064 + over, 0.07 + over, 0, 0.006], [-0.3, 0.062 + over, 0.067 + over, 0, 0.004], [-0.385, 0.058 + over, 0.068 + over * 0.8, 0, -0.002]]), g = f.on(`knee${n}`, 'gloss'), h = f.on(`knee${n}`, 'hair');
      carve(shin, at, [-0.15, -0.375, 9], [-0.4, 0.4, 8], 0.0022, (y, a) => 1 - 0.35 * hill(a / 0.14), dark, { uv: [0, 0] });
      const Y = (i) => -0.17 - i * 0.034, eye = (i, q) => at(Y(i), q * 0.36, 0.005);
      for (let i = 0; i < 7; i++) { for (const q of LR) ball(g, ...eye(i, q).toArray(), 0.0042, 0.0042, 0.0032, STEEL, { seg: 6 }); if (i < 6) for (const q of LR) seam(g, [eye(i, q), at((Y(i) + Y(i + 1)) / 2, 0, 0.009), eye(i + 1, -q)], 0.0023, 0x7f828c); }
      for (const [y, m, size, up] of [[-0.12, 16, 1.7, -0.05], [-0.14, 15, 1.5, -0.5]]) for (let i = 0; i < m; i++) { const q = (i + R() * 0.5) / m * TAU; feathers(h, at(y, q, 0.006), V(Math.sin(q), up, -Math.cos(q)), 2, R, i % 4 ? col : ink(0x34353c), size); }
      loft(shin, [[-0.112, 0.062 + over, 0.068 + over, 0, 0.006], [-0.118, 0.069 + over, 0.075 + over, 0, 0.006], [-0.134, 0.069 + over, 0.075 + over, 0, 0.006], [-0.14, 0.062 + over, 0.068 + over, 0, 0.006]], { color: dark, seg: 18, sub: 1, uv: [0, 0] });
    } });
  } };

  P.gear.seraph = { main: 0x5b606c, collar: 0.17, cut(f) {
    const { x } = K, col = ink(0x5b606c), light = K.dyed ? 2.2 : 1, back = (y) => { const r = outlineAt(torso(0), y, x.bulk); return r[2] + r[4]; };
    for (const s of LR) {
      TV.Wings.grow(f, s < 0 ? 'wingL' : 'wingR', [0.052, 0.285, back(0.285) + 0.012], s, { size: 1, many: 1, seed: 11 + s, color: col, light });
      TV.Wings.grow(f, s < 0 ? 'plumeL' : 'plumeR', [0.046, 0.15, back(0.15) + 0.008], s, { size: 0.66, many: 0.72, seed: 31 + s, color: col, light, lower: true });
    }
  } };

  // ---------- Lullaby: still in pyjamas, and never quite awake ----------
  const PLAID = 0x8c1626, NIGHT = 0x2d2c33, BONE = 0xc9c4b8, WOOL = 0xe2e0dc, CHECK = 0.125; // CHECK: how wide one repeat of the tartan is
  // Tartan, and the same in greys, for when it is dyed
  const woven = (base, band, thread) => (g) => {
    const R = rng(33);
    g.fillStyle = base; g.fillRect(0, 0, 128, 128);
    for (const [at, wide, c] of [[4, 52, band], [84, 9, band], [28, 3, thread], [106, 3, thread]]) { g.fillStyle = c; g.fillRect(at, 0, wide, 128); g.fillRect(0, at, 128, wide); }
    for (let y = 0; y < 128; y += 2) for (let q = 0; q < 128; q += 2) { g.fillStyle = `rgba(0,0,0,${((q + y) % 8 < 4 ? 0 : 0.14) + R() * 0.1})`; g.fillRect(q, y, 2, 2); }
  };
  pattern('tartan', 128, woven('#a81c2e', 'rgba(9,7,11,.66)', 'rgba(236,232,224,.72)')); pattern('flannel', 128, woven('#cdcdcd', 'rgba(9,9,11,.66)', '#ffffff'));
  const plaid = () => (K.dyed ? ['flannel', ink(PLAID)] : ['tartan', 0xffffff]);

  // Wool and fur: a stack of skins, each a little further out than the one before and with less of every hair left on it. They are all
  // in one picture, one below the other
  const SKINS = 8;
  let Fur;
  function furry(o) {
    Fur = Fur || class extends K.T.MeshLambertMaterial {
      onBeforeCompile(s) {
        s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', `
          float flank = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition)));
          diffuseColor.a *= 1. - .3 * flank * flank * flank; // thinner where the skins are seen from the side
          #include <alphatest_fragment>`).replace('#include <opaque_fragment>', 'outgoingLight += vec3(.34, .42, .56) * diffuseColor.rgb * flank * flank * flank * .45;\n          #include <opaque_fragment>');
      }
      customProgramCacheKey() { return 'tv-fur'; }
    };
    return flat(new Fur(o));
  }
  MATS.fur = () => furry({ ...both(), alphaTest: 0.5, alphaToCoverage: true, map: canvas(192, 192 * SKINS, (g, S) => {
    const R = rng(41), near = (d) => d - S * Math.round(d / S), locks = Array.from({ length: 54 }, () => [R() * S, R() * S]);
    const hairs = Array.from({ length: 640 }, () => { // each leans to the middle of its own lock
      const p = [R() * S, R() * S], to = locks.map((l) => [near(l[0] - p[0]), near(l[1] - p[1])]).reduce((a, b) => (Math.hypot(...a) < Math.hypot(...b) ? a : b));
      return [...p, ...to, 0.5 + R() * 0.5, Math.round(205 + R() * 50)];
    });
    for (let k = 0; k < SKINS; k++) {
      g.save(); g.beginPath(); g.rect(0, k * S, S, S); g.clip(); g.fillStyle = 'rgba(255,255,255,.01)'; g.fillRect(0, k * S, S, S);
      for (const [px, py, tx, ty, long, c] of hairs) {
        const q = k / (SKINS - 1) / long, r = 5 * (1 - q) ** 0.62;
        if (q >= 1) continue;
        g.fillStyle = `rgb(${c},${c},${c})`;
        for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) { const u = px + tx * 0.7 * q + a, w = py + ty * 0.7 * q + b; if (u > -r && u < S + r && w > -r && w < S + r) { g.beginPath(); g.arc(u, k * S + w, r, 0, 7); g.fill(); } }
      }
      g.restore();
    }
  }, true) });
  // at(u, v): a point on the skin and the way its hairs go, u: round it, v: from one end to the other. thick: how long they are,
  // round: how often the picture goes round, skins: how many to use, shade: how light the skin is at each point
  function plush(f, joint, at, [cols, rows], thick, color, o = {}) {
    const n = o.skins || SKINS, W = cols + 1, skin = [], mid = [], tone = [];
    for (let r = 0; r <= rows; r++) { const c = V(0, 0, 0); for (let i = 0; i <= cols; i++) { const q = at(i / cols, r / rows); skin.push(q); c.add(q[0]); tone.push(o.shade ? o.shade(i / cols, r / rows) : 1); } mid.push(c.divideScalar(W)); }
    for (let i = 0; i < n; i++) {
      const k = Math.round(i / (n - 1) * (SKINS - 1)), t = k / (SKINS - 1);
      patch(f.on(joint, i ? 'fur' : 'hair'), skin.map(([p, d]) => { const q = p.clone().addScaledVector(d, thick * t); q.y -= thick * 0.3 * t * t; return q; }), mid, cols, rows, o.closed !== false, tone.map((q) => q * (0.5 + 0.55 * t)), { color, uv: i ? [o.round || 2, 1] : [0, 0], v: i ? mid.map((_, r) => (k + r / rows) / SKINS) : undefined, m: o.m });
    }
  }
  // The same all over something round. way: which way its ends point, size: half as long, wide and high as it is
  function fuzz(f, joint, c, way, size, thick, color, o = {}) {
    const z = way.clone().normalize(), a = Math.abs(z.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0).cross(z).normalize(), b = z.clone().cross(a), span = o.span || PI;
    a.crossVectors(b, z);
    plush(f, joint, (u, v) => {
      const q = (u * 2 - 1) * span, w = 0.12 + v * (PI - 0.24), x = Math.sin(w) * Math.sin(q), y = Math.sin(w) * Math.cos(q), l = Math.cos(w), k = o.lump ? 1 + (o.lump(u, v) - 0.5) * 0.14 : 1;
      return [c.clone().addScaledVector(z, l * size[0] * k).addScaledVector(a, x * size[1] * k).addScaledVector(b, y * size[2] * k), V(0, 0, 0).addScaledVector(z, l / size[0]).addScaledVector(a, x / size[1]).addScaledVector(b, y / size[2]).normalize()];
    }, o.grid || [16, 10], thick, color, { closed: span === PI, ...o });
  }

  P.hair.lullaby = style(0x1c1a1f, 157, (h, x) => { // last combed the evening before last
    const { R } = h;
    h.layers((a) => 0.13 + 0.06 * Math.abs(Math.sin(a * 3)), 1, { each: () => ({ lift: 0.2 + R() * 0.4, weight: 0.32, hold: 0.14, sweep: (R() - 0.5) * 1.7, ease: 1 }) });
    for (let i = 0; i < 19; i++) { const a = -1.02 + i * 0.113; h.put(a, 1.02 + R() * 0.16, 0.215 + R() * 0.085 + Math.abs(a) * 0.04, 0.032, { layer: 0.03 + (i * 2 % 5) * 0.013, sweep: [0.95, -0.55, 0.3, -1][i % 4] * (0.5 + R() * 0.7), lift: 0.18, weight: 0.4, steps: 8, ease: 1 }); }
    h.frame(0.2, { hold: 0.2 }); h.wisps(24, 1);
    for (let i = 0; i < 26; i++) { // what sticks out below a cap, or on top without one
      const a = x.cap ? (i % 2 ? 1 : -1) * (1.5 + i / 26 * 1.65) : R() * TAU, y = x.cap ? -0.025 - R() * 0.075 - 0.03 * smooth(Math.abs(a) - 1.2) : 0.1 + R() * 0.1, p = on(y, a, 0.01), d = V(Math.sin(a), x.cap ? -0.75 : 0.8, -Math.cos(a)).add(V(R() - 0.5, (R() - 0.5) * 0.5, R() - 0.5)).normalize(), pts = [], l = 0.06 + R() * 0.06, up = x.cap ? 0.02 + R() * 0.17 : -0.14 - R() * 0.1, tone = 0.8 + R() * 0.4;
      for (let k = 0; k <= 6; k++) { pts.push(p.clone()); d.y += up; d.normalize(); p.addScaledVector(d, l / 6); }
      tube(h.b, pts, (t) => 0.021 * (t < 0.3 ? 0.6 + t * 1.3 : 1 - ((t - 0.3) / 0.7) ** 1.7) + 0.0006, { seg: 5, flat: 0.45, color: h.color, uv: [1, 1], centre: V(0, 0, 0), shade: (t) => tone * (0.62 + t * 0.55) });
    }
  });

  // The lids are down, and every now and then they shut (see drift in figures.js)
  face('lullaby', { iris: 0x6a4630, dark: 0x1a100b, big: 1.1, h: 46, up: 0.18, tilt: 7, droop: -7, size: 29, white: '#dcd5d1', lash: 15, socket: 'rgba(30,12,34,.5)', frown: -4, bold: true, mouth: [-4, 1, 0, 15],
    under(g) { for (const s of LR) { g.save(); g.scale(1, 0.55); glow(g, 256 + s * 116, 458, 74, 0x2c1030, 0.62); g.restore(); } },
    over(g) { for (const s of LR) for (const [y, w, a] of [[250, 4, 0.5], [262, 3, 0.32]]) { g.strokeStyle = `rgba(28,8,24,${a})`; g.lineWidth = w; g.beginPath(); g.moveTo(256 + s * 74, y - 12); g.quadraticCurveTo(256 + s * 112, y + 14, 256 + s * 160, y - 16); g.stroke(); } } });

  // A nightcap: one cone from the trim to the tip. It is pulled over the head as far as `hold`, and the rest of it hangs, see dangle in
  // figures.js. Each ring: height, half as wide as it is, half as deep, and where its middle is
  const LEAN = 0.16, CAP = [[0.03, 0.247, 0.251, 0, 0], [0.1, 0.245, 0.249, 0, 0.002], [0.17, 0.229, 0.235, 0, 0.008], [0.235, 0.196, 0.205, -0.006, 0.02], [0.288, 0.153, 0.168, -0.026, 0.036], [0.326, 0.114, 0.137, -0.07, 0.054], [0.34, 0.087, 0.115, -0.132, 0.07], [0.32, 0.069, 0.099, -0.196, 0.082],
    [0.264, 0.06, 0.087, -0.25, 0.09], [0.187, 0.055, 0.075, -0.29, 0.094], [0.098, 0.05, 0.064, -0.314, 0.094], [0.008, 0.043, 0.053, -0.328, 0.09], [-0.082, 0.035, 0.041, -0.333, 0.084], [-0.165, 0.025, 0.028, -0.331, 0.078], [-0.205, 0.012, 0.012, -0.329, 0.075]];
  const leant = () => new K.T.Matrix4().makeRotationX(LEAN);
  P.hat.lullaby = { main: PLAID, cap: true, cut(f) {
    const [mat, col] = plaid(), m = leant(), n = CAP.length, line = CAP.flatMap(([y, , , q, z]) => V(q, y, z).applyMatrix4(m).toArray()), fat = CAP.map(([, w, d], i) => Math.max(0.01, Math.min((w + d) * 0.42, Math.hypot(...line.slice(i * 3, i * 3 + 3)) - 0.267))), u = f.joint('droop', 'head', 0, 0, 0).userData;
    fat[n - 1] = 0.062; Object.assign(u, { line, fat, hold: 4 });
    const rows = (n - 1) * 4, cols = 30, along = Array.from({ length: rows + 1 }, (_, i) => i / 4), F = follow(line, along, new Float32Array(along.length * 12)), at = (r, q) => V(F[r * 12 + q], F[r * 12 + q + 1], F[r * 12 + q + 2]), b = f.on('droop', mat), pts = [], mid = [], shades = [], uv = [], back = [];
    let far = 0;
    along.forEach((s, r) => {
      const c = at(r, 0), out = at(r, 9), deep = at(r, 6), [, w, d] = ringAt(CAP, s), bent = hill((s - 6.4) / 2.2);
      if (r) far += c.distanceTo(mid[r - 1]) / CHECK;
      mid.push(c);
      for (let i = 0; i <= cols; i++) {
        const a = -PI + TAU * i / cols, crease = Math.sin(s * 5.4 + 1.5 * Math.sin(a + 0.7)) * (0.25 + 0.75 * bent) * smooth((s - 2) / 2.5) * (0.7 - 0.5 * Math.sin(a)), soft = Math.sin(a * 5 + s * 0.8) * 0.025 * smooth((s - 1) / 3), k = 1 + crease * 0.055 + soft; // it folds where it bends, most of all on the inside
        pts.push(c.clone().addScaledVector(out, Math.sin(a) * w * k).addScaledVector(deep, -Math.cos(a) * d * k)); shades.push((1 + crease * 0.2 + soft * 3) * (1 - 0.3 * bent * Math.max(0, -Math.sin(a)))); uv.push(a * (w + d) / 2 / CHECK, -far);
      }
      back.push(pts[pts.length - 1].clone().addScaledVector(deep, 0.001));
    });
    const from = b.u.length; patch(b, pts, mid, cols, rows, true, shades, { color: col }); uv.forEach((q, i) => { b.u[from + i] = q; });
    tube(b, back, () => 0.0035, { seg: 4, color: K.dyed ? ink(0x2a0a10) : 0x4a4a4a, uv: [0, 0] }); // sewn up at the back
    b.hung = { rows: [...along, ...along], per: along.map(() => cols + 1).concat(along.map(() => 5)) };
    // Trimmed with wool, and a ball of it at the end
    plush(f, 'head', (u, v) => { const a = u * TAU, w = -0.68 * PI + v * 1.3 * PI, r = 0.02, c = Math.cos(w); return [V(Math.sin(a) * (0.25 + c * r), 0.034 + Math.sin(w) * r * 1.35, -Math.cos(a) * (0.254 + c * r)), V(Math.sin(a) * c, Math.sin(w), -Math.cos(a) * c)]; }, [56, 6], 0.021, WOOL, { round: 11, skins: 7, m });
    fuzz(f, 'droop', at(rows, 0).addScaledVector(at(rows, 3), 0.046), at(rows, 3), [0.049, 0.049, 0.049], 0.028, WOOL, { round: 2, grid: [20, 12] });
    for (const q of ['hair', 'fur']) { const h = f.on('droop', q); h.hung = { rows: CAP.map((_, i) => i), per: CAP.map((_, i) => (i === n - 1 ? h.p.length / 3 : 0)) }; }
  } };

  // A sleep mask, pushed up, with eyes on it so that nobody can tell
  print('awake', 512, 192, (g) => {
    const R = rng(5);
    g.lineCap = 'round';
    for (const s of LR) {
      const x = 256 + s * 116, y = 92;
      g.strokeStyle = '#c9c4b8'; g.lineWidth = 7; for (let i = 0; i < 6; i++) { const a = -PI / 2 + (i - 2.5) * 0.33; g.beginPath(); g.moveTo(x + Math.cos(a) * 68, y + Math.sin(a) * 52); g.lineTo(x + Math.cos(a) * 92, y + Math.sin(a) * 74); g.stroke(); }
      g.fillStyle = '#dcd8cd'; g.beginPath(); g.ellipse(x, y, 66, 50, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(150,20,32,.75)'; for (let i = 0; i < 11; i++) { let a = i / 11 * TAU + R() * 0.4, r = 1; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x + Math.cos(a) * 64, y + Math.sin(a) * 48); for (let k = 0; k < 3; k++) { a += (R() - 0.5) * 0.4; r -= 0.13; g.lineTo(x + Math.cos(a) * 64 * r, y + Math.sin(a) * 48 * r); } g.stroke(); }
      g.fillStyle = '#7d1522'; g.beginPath(); g.arc(x - s * 3, y + 2, 25, 0, 7); g.fill(); g.fillStyle = '#0b090c'; g.beginPath(); g.arc(x - s * 3, y + 2, 12, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 9, y - 8, 6, 0, 7); g.fill();
      g.strokeStyle = '#141217'; g.lineWidth = 5; g.beginPath(); g.ellipse(x, y, 66, 50, 0, 0, 7); g.stroke();
    }
  });
  P.extra.lullaby = { main: 0x1d1b22, cut(f) {
    const { x } = K, mine = x.look.hat === 'lullaby', m = mine ? leant() : undefined, y0 = mine ? 0.142 : x.hood || x.cap ? 0.115 : 0.088, off = x.cap && !mine ? 0.062 : x.hood ? 0.045 : 0.052, crown = around(CAP.slice(0, 5)), at = mine ? crown : (y, a, out) => on(y, a, out + off), b = f.on('head', 'gloss'), col = ink(0x1d1b22), W = 0.72;
    const arch = (a) => Math.sqrt(Math.max(0, 1 - Math.abs(a / W) ** 3)), top = (a) => y0 + 0.049 * arch(a), low = (a) => y0 - 0.047 * arch(a) + 0.024 * hill(a / 0.11), puff = (y, a, t) => 0.006 + 0.013 * Math.sqrt(Math.max(0, 4 * t * (1 - t))) * (1 - Math.abs(a / W) ** 6);
    carve(b, at, [y0 + 0.011, y0 - 0.011, 2], [W * 0.95, TAU - W * 0.95, 44], 0.0055, (y, a) => 0.8 + 0.2 * Math.abs(Math.sin(a * 60)), ink(0x35323c), { m }); // elastic
    carve(b, at, [top, low, 8], [-W, W, 34], puff, (y, a, t) => 1.1 - t * 0.3, col, { m });
    for (const e of [top, low]) seam(b, turn(-W, W, 34, (a) => at(e(a), a, 0.0065)), 0.0034, ink(0x4a4552), { m, centre: V(0, y0, 0) });
    carve(f.on('head', 'awake'), at, [(a) => mix(y0, top(a), 0.94), (a) => mix(y0, low(a), 0.94), 8], [-W * 0.95, W * 0.95, 30], (y, a, t) => puff(y, a / 0.95, 0.03 + t * 0.94) + 0.0022, 1, 0xffffff, { m, uv: [1, 1] });
  } };

  // The T-shirt it slept in
  P.top.lullaby = { main: 0xb9b5ad, cut(f) {
    const { x, B } = K, col = ink(0xb9b5ad), g = trunk(f, col, 0.017, { tuck: !!x.coat }), c = f.on('chest'), at = body(g), line = (a) => 0.408 - 0.04 * ((1 + Math.cos(a)) / 2) ** 2;
    carve(c, at, [0, 0, 8], [-PI, PI, 44], (y, a, t) => (t ? 0.003 : -0.02), (y, a) => 0.94 - 0.16 * smooth((0.42 - y) / 0.05) * Math.max(0, Math.cos(a)), x.skin, { uv: [0, 0], row: (k, a) => (k ? mix(0.457, line(a), (k * 8 - 1) / 7) : 0.458) }); // the neck of whoever wears it
    carve(c, at, [(a) => line(a) + 0.004, (a) => line(a) - 0.017, 4], [-PI, PI, 60], (y, a, t) => 0.003 + 0.004 * Math.sin(t * PI) ** 0.6, (y, a) => 0.82 + 0.2 * Math.abs(Math.sin(a * 32)), ink(0xa5a198));
    if (x.coat) return;
    sleeves(f, x.skin, 0, { bare: true }); hem(f, col, g, -0.17, 0.012);
    for (const [n, s] of SIDES) {
      const R = [[0.061, 0.006, 0.006, -s * 0.034], [0.052, 0.037, 0.047, -s * 0.025], [0.016, 0.0605, 0.0695, -s * 0.008], [-0.06, 0.063, 0.07], [-0.13, 0.0675, 0.0745], [-0.15, 0.069, 0.076], [-0.158, 0.0675, 0.0745], [-0.157, 0.06, 0.066]].map(([y, w, d, q]) => [y, w * B.arm, d * B.arm, q]);
      ball(c, s * (B.shoulder - 0.052), 0.325, 0.002, 0.08 * B.arm ** 0.5 + 0.006, 0.066, 0.072, col, { uv: [2, 2] });
      loft(f.on(`arm${n}`), R, { color: col, seg: 18, sub: 4, wrinkle: { n: 14, amp: 0.03, at: s } }); loft(f.on(`arm${n}`), [[-0.1565, 0.061 * B.arm, 0.067 * B.arm], [-0.12, 0.05 * B.arm, 0.055 * B.arm]], { color: 0x101012, seg: 18, sub: 1 });
    }
    seam(c, turn(-PI, PI, 60, (a) => { const [, w, d] = outlineAt(torso(g), -0.06); return surface([-0.158, w + 0.021, d + 0.021], { box: 2.1 }, 0, a).p; }), 0.0018, ink(0x8d897f), { centre: V(0, -0.158, 0) });
  } };

  // The top half: buttoned wherever, and open at the neck. It hangs straight down from the chest, a size too big. all: made of the
  // same tartan as the bottoms, instead of only trimmed with it
  const pyjamas = (all) => ({ main: all ? PLAID : NIGHT, collar: 0.15, tails: true, cut(f) {
    const { x, B } = K, c = f.on('chest'), gl = f.on('chest', 'gloss'), check = plaid(), solid = ['body', ink(NIGHT)], [mat, col] = all ? check : solid, [mat2, col2] = all ? solid : check, own = all ? { tile: CHECK } : {}, own2 = all ? {} : { tile: CHECK }, wide = outlineAt(torso(0.006), 0.2, 0.019);
    const cut = (y, out = 0) => { const r = outlineAt(torso(0.006), y, 0.019), k = smooth((0.22 - y) / 0.12), g = Math.max(0, 0.2 - y) * 0.05; return [y, mix(r[1], Math.max(r[1], wide[1] + g), k) + out, mix(r[2], Math.max(r[2], wide[2] + g * 0.8), k) + out, 0, r[4]]; };
    const at = (y, a, out = 0) => surface(cut(y, out + 0.001), { box: 2.1 }, 0, a).p, edge = (y) => (y > 0.12 ? 0.03 + 0.6 * ((y - 0.12) / 0.29) ** 0.75 : 0.03);
    x.bulk = 0.025; x.shell = cut;
    loft(f.on('chest', mat), Array.from({ length: 9 }, (_, i) => cut(mix(0.41, -0.1, i / 8))), { ...own, ...open(edge, -0.1), color: col, seg: 36, sub: 4, box: 2.1, wrinkle: { n: 20, amp: 0.018, f: (t) => (0.3 + t * t * 0.8) * smooth((1 - t) / 0.16) }, shade: (t, a) => 1 - 0.28 * Math.exp(-(((Math.abs(PI - a) - 1.57) / 0.42) ** 2)) * (t > 0.2 ? 1 : 0.4) });
    lapels(f.on('chest', mat2), col2, BONE, edge, [0.405, 0.312, 0.13], 0.5, 0.0255, { ...own2, trim: c });
    loft(f.on('chest', mat2), [[0.36, 0.0255], [0.4, 0.026], [0.434, 0.03], [0.449, 0.027], [0.447, 0.02], [0.41, 0.016]].map(([y, q]) => outlineAt(torso(0), y, q)), { a0: 0.64, a1: TAU - 0.64, seg: 30, sub: 3, box: 2.1, color: col2, ...own2 });
    seam(c, turn(0.66, TAU - 0.66, 40, (a) => surface(outlineAt(torso(0), 0.45, 0.028), { box: 2.1 }, 0, a).p), 0.0028, BONE, { centre: V(0, 0.45, 0) });
    seam(c, turn(0, 1, 14, (t) => { const y = mix(0.125, -0.1, t); return at(y, -edge(y) + 0.004, 0.0015); }), 0.003, BONE); // one side goes over the other
    seam(c, turn(0, 1, 10, (t) => { const y = mix(0.11, -0.1, t); return at(y, -0.3, 0.0005); }), 0.0016, ink(0x141318));
    const button = (p, q = 0) => { ball(gl, p.x, p.y, p.z, 0.0125, 0.0125, 0.0045, BONE, { seg: 12 }); for (const s of LR) ball(gl, p.x + s * 0.0036 * Math.cos(q), p.y + s * 0.0036 * Math.sin(q), p.z - 0.0042, 0.0019, 0.0019, 0.0012, 0x17151a, { seg: 5 }); };
    button(at(0.082, -0.13, 0.004)); { const p = at(-0.028, -0.08, 0.012), o = at(-0.004, -0.13, 0.002); button(p, 0.9); seam(c, [o, o.clone().lerp(p, 0.5).add(V(0.004, 0.004, -0.004)), p], 0.0013, BONE); } // the second is hanging by a thread
    for (const s of LR) seam(c, turn(0.34, -0.1, 14, (y) => at(y, s * 1.62, 0.001)), 0.0028, ink(0x17161b));
    // A pocket, with a toothbrush in it
    const lid = (a) => 0.182 - (a + 0.8) * 0.05;
    carve(f.on('chest', mat2), at, [lid, 0.062, 6], [-1.06, -0.56, 9], (y, a, t) => 0.0035 + 0.003 * Math.sin(t * PI), 1, col2, { uv: [0.72, 0.92] });
    seam(c, turn(-1.07, -0.55, 8, (a) => at(lid(a), a, 0.005)), 0.0034, BONE); seam(c, [[-1.065, 0.17], [-1.065, 0.062], [-0.81, 0.055], [-0.555, 0.062], [-0.555, 0.166]].map(([a, y]) => at(y, a, 0.0032)), 0.002, ink(0x141318));
    { const o = at(0.15, -0.94, 0.0075), up = V(-0.2, 1, 0.16).normalize(), p = (l, q = 0) => o.clone().addScaledVector(up, l).add(V(0, 0, q)); seam(gl, [p(0), p(0.05), p(0.085)], 0.0042, 0x7f97a8, { flat: 0.6 }); seam(gl, [p(0.083), p(0.118)], 0.0055, 0x7f97a8, { flat: 0.5 }); seam(c, [p(0.088, -0.007), p(0.114, -0.007)], 0.0052, 0xdfe2e4); }
    // Sleeves made for somebody with longer arms
    sleeves(f, col, 0.015, { mat, cuff: null, arm: own, fore: own });
    if (all) x.sleeve = ink(0x641420);
    for (const [n] of SIDES) {
      const k = B.arm, r = (y, g) => [y, 0.043 * k + 0.015 + g, 0.046 * k + 0.015 + g], e = f.on(`elbow${n}`);
      loft(f.on(`elbow${n}`, mat), [r(-0.18, -0.004), r(-0.2, 0.001), r(-0.262, 0.003)], { color: col, seg: 20, ...own });
      loft(f.on(`elbow${n}`, mat2), [r(-0.206, 0.001), r(-0.209, 0.0075), r(-0.266, 0.0105), r(-0.272, 0.006), r(-0.262, -0.004)], { color: col2, seg: 22, wrinkle: { n: 5, amp: 0.02 }, ...own2 });
      const w = [...r(-0.2075, 0.0075), 0, 0]; seam(e, turn(-PI, PI, 22, (a) => surface(w, {}, 0, a).p), 0.0028, BONE, { centre: V(0, -0.2075, 0) });
      loft(e, [r(-0.268, 0.003), r(-0.24, -0.016)], { color: 0x0d0c0f, seg: 18, sub: 1 });
    }
    // The rest of it, over the hips and longer on one side
    hang(f, 'hem', 0.9); f.joints.hem.userData.sewn = 0.1; const h = f.on('hem', mat), e = f.on('hem'), J = cut(-0.088, 0.0018), z = J[4], g = x.skirt ? 0.03 : x.wide ? 0.018 : x.thick * 0.6, S = [[0.012, J[1], J[2], 0, z], [-0.05, J[1] + 0.005 + g * 0.35, J[2] + 0.006 + g * 0.4, 0, z], [-0.13, J[1] + 0.01 + g * 0.8, J[2] + 0.014 + g * 0.95, 0, z * 0.5], [-0.215, J[1] + 0.014 + g, J[2] + 0.02 + g * 1.2]];
    const low = (a) => -0.186 + 0.036 * Math.sin(a) ** 2 - 0.016 * Math.sin(a + 0.4), side = (t) => 0.03 + 0.4 * t ** 1.5, fold = { n: 6, amp: 0.02 }, p = around(S), t = (y) => clamp((0.012 - y) / 0.227, 0, 1);
    drop(h, S, fold, [0.012, low, 9], [side, (k) => TAU - side(k), 50], col, { shade: (y, a) => (1 + y * 0.4) * (1 - 0.28 * Math.exp(-(((Math.abs(PI - a) - 1.57) / 0.42) ** 2)) * (1 + y * 5)), more: { uv: all ? [9, 1.55] : [5, 1.7] } });
    seam(e, turn(side(1), TAU - side(1), 50, (a) => surface(outlineAt(S, low(a), 0.001), { fold }, t(low(a)), a).p), 0.0028, BONE, { centre: V(0, -0.18, 0) });
    seam(e, turn(0, 1, 12, (k) => p(mix(0.012, low(-side(1)), k), -side(k), 0.0015)), 0.003, BONE);
    button(at(-0.088, -0.12, 0.004), 0.4);
  } });
  P.coat.lullaby = pyjamas(false); P.coat.flannel = pyjamas(true);

  // It is meant to stand on a bedside table. It shines in the colour of your blade
  P.arms.lullaby = { main: 0x34323b, cut(f) {
    const { x } = K, b = f.on('elbowL', 'gloss'), g = f.on('elbowL', `glow-${x.edge}`), col = ink(0x34323b), y = -0.105, r = outlineAt(fore(x.puff), y, 0.004), o = V(-r[1], y, -0.004), at = (h, q, out) => V(o.x - out, o.y + h, o.z + q);
    cuff(f, 'elbowL', y + 0.013, y - 0.013, 0.006, { mat: 'gloss', color: ink(0x1b1a1f), sub: 1, uv: [0, 0] });
    knob(b, o, V(-1, 0, 0), [[-0.006, 0.02], [-0.004, 0.0385], [0.007, 0.0385], [0.012, 0.035], [0.012, 0.031], [0.009, 0.03], [0.009, 0.001]], col, { seg: 24 });
    tube(g, turn(0.75, TAU - 1.15, 20, (a) => at(Math.sin(a) * 0.0155, Math.cos(a) * 0.0155, 0.0115)), (t) => 0.0078 * Math.sin(t * PI) ** 0.7 + 0.0004, { seg: 6, flat: 0.5, color: 0xffffff, uv: [0, 0], normal: V(1, 0, 0) }); // a moon
    for (const [h, q, k] of [[0.006, 0.0125, 0.0026], [-0.008, 0.019, 0.0018]]) ball(g, ...at(h, q, 0.0115).toArray(), k, k, k, 0xffffff, { seg: 5 });
  } };

  P.legs.lullaby = { main: PLAID, wide: true, cut(f) {
    const { x } = K, [mat, col] = plaid(), dark = ink(0x232128), c = f.on('chest'), own = { tile: CHECK }, r = outlineAt(torso(0), -0.05), z = r[4] - r[2] - 0.013;
    loft(f.on('chest', mat), layer(0, 0.009, -0.05, -0.172, 5), { color: col, seg: 24, box: 2.1, wrinkle: { n: 9, amp: 0.016 }, ...own });
    loft(c, [[-0.024, 0.004], [-0.028, 0.0115], [-0.058, 0.0125], [-0.063, 0.008]].map(([y, q]) => outlineAt(torso(0), y, x.loose ? q * 0.4 : q)), { color: dark, seg: 44, sub: 2, box: 2.1, shade: (t, a) => 0.72 + 0.4 * Math.abs(Math.sin(a * 18)) });
    pants(f, col, 1, { mat, knee: 0.024, hem: 0.036, end: -0.44, thigh: { ...own, seg: 20 }, shin: { ...own, seg: 20, sub: 6, wrinkle: { n: 22, amp: 0.034, f: (t) => 0.2 + Math.max(0, t - 0.5) ** 1.2 * 2.6 } } });
    for (const [s, l] of [[-1, 0.13], [1, 0.19]]) { const p = [[s * 0.008, -0.045, z], [s * 0.019, -0.045 - l * 0.35, z - 0.002], [s * 0.014, -0.045 - l * 0.75, z - 0.003], [s * 0.021, -0.045 - l, z]]; ribbon(c, p, 0.0052, BONE, 1); ball(c, ...p[3], 0.0072, 0.01, 0.0072, BONE, { seg: 8 }); } // drawstring
    // A knee that has been mended once
    const shin = around(x.knee), l = f.on('kneeL'), [a0, a1, y0, y1] = [-0.7, 0.32, 0.016, -0.085], lean = (a) => (a + 0.2) * 0.022;
    carve(l, shin, [(a) => y0 + lean(a), (a) => y1 + lean(a), 6], [a0, a1, 12], (y, a, t) => 0.006 + 0.0025 * Math.sin(t * PI), 1, dark, { uv: [2, 2] });
    for (let i = 0; i < 7; i++) { const a = mix(a0 + 0.06, a1 - 0.06, i / 6); for (const y of [y0, y1]) seam(l, [shin(y + lean(a) + 0.007, a - 0.02, 0.0085), shin(y + lean(a) - 0.007, a + 0.02, 0.0095)], 0.0018, BONE); }
    for (let i = 0; i < 5; i++) { const y = mix(y0 - 0.012, y1 + 0.012, i / 4); for (const a of [a0, a1]) seam(l, [shin(y + lean(a), a - 0.09, 0.0085), shin(y + lean(a) - 0.004, a + 0.09, 0.0095)], 0.0018, BONE); }
  } };

  // Slippers with claws
  P.feet.lullaby = { main: 0x4a4654, cut(f) {
    const col = ink(0x4a4654), pale = ink(0x5d5868);
    shoes(f, ink(0x26242b), { low: true, wide: 1.08, thick: 0.018, sole: 0x17161a, box: 2.2, up: { a0: -1.1, a1: 1.1 }, more(b, shin, s, over, n) {
      const foot = `foot${n}`, gl = f.on(foot, 'gloss'), ahead = V(0, 0, -1);
      fuzz(f, foot, V(0, -0.07, -0.075), ahead, [0.112, 0.084, 0.07], 0.022, col, { span: 1.72, round: 2, grid: [18, 10], skins: 6 }); fuzz(f, foot, V(0, -0.087, 0.012), ahead, [0.084, 0.077, 0.087], 0.018, col, { span: 1.72, round: 2, grid: [16, 6], skins: 5 });
      plush(f, foot, (u, v) => { const a = u * TAU, w = -0.5 * PI + v * 1.25 * PI, r = 0.013, q = Math.cos(w); return [V(Math.sin(a) * (0.063 + q * r), 0.012 + Math.sin(w) * r, 0.004 - Math.cos(a) * (0.072 + q * r)), V(Math.sin(a) * q, Math.sin(w), -Math.cos(a) * q)]; }, [22, 4], 0.015, pale, { skins: 5, round: 4 }); // where the foot goes in
      for (let i = 0; i < 4; i++) { const q = (i - 1.5) / 1.5, o = V(q * 0.064, -0.068, -0.178 + q * q * 0.03); fuzz(f, foot, o, V(q * 0.3, 0, -1), [0.032, 0.021, 0.021], 0.0125, pale, { skins: 5, round: 1, grid: [9, 5] }); claw(gl, o.clone().add(V(q * 0.012, 0.004, -0.03)), V(q * 0.25, 0.35, -1).normalize(), V(q * 0.2, -1, -0.35).normalize(), 0.055, 0.0108, 0xc4bba6, { shade: (t) => 0.62 + t * 0.6 }); }
    } });
  } };

  // Never without a pillow, or the bear
  pattern('ticking', 64, (g) => { const R = rng(12); g.fillStyle = '#d9d5ca'; g.fillRect(0, 0, 64, 64); for (const [q, w, c] of [[8, 5, '#6d7488'], [18, 2, '#8d93a3'], [40, 2, '#8d93a3']]) { g.fillStyle = c; g.fillRect(q, 0, w, 64); } for (let y = 0; y < 64; y += 2) for (let q = 0; q < 64; q += 2) { g.fillStyle = `rgba(0,0,0,${R() * 0.12})`; g.fillRect(q, y, 2, 2); } });
  P.gear.lullaby = { main: 0xb7b2a6, collar: 0.27, cut(f) {
    const { x } = K, r = shell(0.15), W = 0.235, H = 0.155, D = 0.082, m = place(0, 0.135, r[2] + r[4] + D * 0.8, 0.04, 0, 0.46), c = f.on('chest', 'ticking'), b = f.on('chest'), gl = f.on('chest', 'gloss'), col = ink(0xb7b2a6), pipe = ink(0x5d6070), hide = 0x2a2220;
    // A cushion: pulled in along the sides, fat in the middle and tied down in two places
    const BELTS = [-0.44, 0.44], at = (u, v, s) => V(u * W * (1 - 0.09 * (1 - v * v)), v * H * (1 - 0.1 * (1 - u * u)), s * D * (Math.max(0, (1 - u ** 4) * (1 - v ** 4)) ** 0.55 * (1 - 0.32 * BELTS.reduce((a, q) => a + hill((u - q) / 0.12), 0)) * (1 + 0.05 * Math.sin(u * 13 + v * 5) * Math.abs(v) ** 2) + 0.004));
    for (const s of LR) { const pts = [], mid = [], shades = [], n = 24, rows = 16; for (let i = 0; i <= rows; i++) { const v = Math.sin((i / rows - 0.5) * PI); mid.push(V(0, v * H, 0)); for (let k = 0; k <= n; k++) { const u = Math.sin((k / n - 0.5) * PI); pts.push(at(u, v, s)); shades.push(1 - 0.35 * BELTS.reduce((a, q) => a + hill((u - q) / 0.09), 0) + 0.06 * Math.sin(u * 13 + v * 5)); } } patch(c, pts, mid, n, rows, false, shades, { color: K.dyed ? col : 0xffffff, uv: [7, 1], m }); }
    seam(b, [...turn(-1, 1, 14, (u) => at(u, 1, 0)), ...turn(1, -1, 12, (v) => at(1, v, 0)), ...turn(1, -1, 14, (u) => at(u, -1, 0)), ...turn(-1, 1, 12, (v) => at(-1, v, 0))], 0.0048, pipe, { m });
    for (const u of BELTS) { tube(b, turn(-1.06, 1.06, 16, (v) => (Math.abs(v) > 1 ? at(u, Math.sign(v), 0).add(V(0, Math.sign(v) * 0.006, 0)) : at(u, v, 1).add(V(0, 0, 0.004)))), () => 0.013, { seg: 6, flat: 0.25, color: hide, uv: [0, 0], normal: V(0, 0, 1), m }); const o = at(u, 0.15, 1).add(V(0, 0, 0.008)).applyMatrix4(m); slab(gl, 0.036, 0.026, 0.007, 0.003, STEEL, o.x, o.y, o.z, 0, 0, 0.46); }
    // Mended with what was left of the trousers
    { const [mat, tint] = plaid(), q = (u, v, out = 0.004) => at(0.02 + u * 0.21 - v * 0.03, 0.04 + v * 0.37 + u * 0.05, 1).add(V(0, 0, out)), pts = [], mid = [], n = 6; for (let i = 0; i <= n; i++) { mid.push(V(0, 0, 0)); for (let k = 0; k <= n; k++) pts.push(q(k / n * 2 - 1, i / n * 2 - 1)); } patch(f.on('chest', mat), pts, mid, n, n, false, pts.map(() => 1), { color: tint, uv: [0.8, 0.92], m }); for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 3 - 1; for (const e of LR) { seam(b, [q(t - 0.05, e * 0.86, 0.006), q(t + 0.05, e * 1.14, 0.005)], 0.0018, 0x1a1214, { m }); seam(b, [q(e * 0.86, t - 0.05, 0.006), q(e * 1.14, t + 0.05, 0.005)], 0.0018, 0x1a1214, { m }); } } }
    // The strap: over the left shoulder and round to the right hip
    const on = (y, a, out = 0.007) => surface(shell(y).map((q, i) => q + (i === 1 || i === 2 ? out : 0)), { box: 2.1 }, 0, a).p, top = shell(0.385)[1] - 0.022, corner = V(-W * 0.62, H * 0.55, -D * 0.4).applyMatrix4(m), other = V(W * 0.72, -H * 0.7, -D * 0.4).applyMatrix4(m);
    const strap = [corner, V(-top, 0.37, 0.085), V(-top, 0.408 + x.bulk * 0.35, 0.012), on(0.352, -0.86, 0.013), on(0.28, -0.5, 0.011), on(0.2, -0.1), on(0.12, 0.33), on(0.05, 0.76), on(0.0, 1.22), on(-0.02, 1.75), other], path = new K.T.CatmullRomCurve3(strap, false, 'centripetal'), n = 34;
    { const pts = [], mid = [], shades = []; for (let i = 0; i <= n; i++) { const p = path.getPoint(i / n), d = path.getTangent(i / n), c = V(p.x * 0.4, Math.min(p.y, 0.33), 0), e = d.clone().cross(p.clone().sub(c)).normalize(); mid.push(c); for (const w of [-1, -0.5, 0.5, 1]) { pts.push(p.clone().addScaledVector(e, w * 0.0165)); shades.push(Math.abs(w) === 1 ? 0.7 : 1.1); } } patch(b, pts, mid, 3, n, false, shades, { color: hide, uv: [0, 0] }); }
    { const p = on(0.2, -0.1, 0.0105); slab(gl, 0.04, 0.042, 0.009, 0.003, STEEL, p.x, p.y, p.z, 0, 0, 0.62); }

    // Tied to it by one arm, since the beginning
    const P0 = on(0.052, 0.74, 0.012), knot = V(P0.x, 1 + P0.y, P0.z), u = f.joint('gear', 'rig', knot.x, knot.y, knot.z), t = f.on('gear'), e = f.on('gear', 'gloss'), fur = 0x8b6a50, soft = 0xbfa583, o = place(-0.004, -0.047, -0.03, 0, 0, 0.16, 1), part = (c, way, size, color = fur, more = {}) => fuzz(f, 'gear', V(...c), V(...way), size, 0.0075, color, { skins: 5, round: 1, grid: [10, 7], m: o, ...more });
    u.rotation.y = -0.62; Object.assign(u.userData, { side: 1, on: P0, long: 0.27 });
    ring(e, V(0, 0, 0), 0.0105, 0.0022, STEEL, V(1, 0, 0), V(0, 0.8, -0.6)); seam(t, [V(0, -0.008, -0.003), V(-0.006, -0.022, -0.016), V(-0.011, -0.041, -0.023)], 0.0034, hide);
    part([0, -0.128, 0], [0, 1, 0], [0.05, 0.036, 0.03]); part([0, -0.132, -0.014], [0, 0, -1], [0.02, 0.025, 0.033], soft); part([0, -0.05, -0.002], [0, 0, -1], [0.036, 0.042, 0.037], fur, { grid: [14, 8], round: 2 });
    for (const q of LR) { part([q * 0.036, -0.016, 0.004], [0, 0, -1], [0.008, 0.014, 0.014], fur, { grid: [9, 5] }); part([q * 0.036, -0.017, -0.004], [0, 0, -1], [0.005, 0.008, 0.008], soft, { grid: [8, 4], skins: 4 }); part([q * 0.026, -0.19, -0.012], [q * 0.12, -1, -0.18], [0.036, 0.0145, 0.0145]); part([q * 0.03, -0.222, -0.021], [q * 0.1, -0.4, -1], [0.017, 0.013, 0.013], soft, { grid: [9, 5] }); }
    part([0, -0.063, -0.036], [0, 0, -1], [0.012, 0.016, 0.012], soft, { grid: [9, 5] }); ball(e, 0, -0.056, -0.0565, 0.0072, 0.005, 0.0045, 0x121013, { seg: 8, m: o });
    part([-0.03, -0.048, 0.004], [0.42, 1, 0.05], [0.062, 0.0125, 0.0125]); part([0.043, -0.13, -0.006], [0.42, -1, -0.16], [0.044, 0.0125, 0.0125]);
    ball(e, -0.018, -0.041, -0.0455, 0.008, 0.008, 0.005, 0x121013, { seg: 10, m: o }); for (const q of LR) seam(t, [V(0.0095, -0.041 + q * 0.008, -0.0475), V(0.0255, -0.041 - q * 0.008, -0.0445)], 0.0021, 0x121013, { m: o }); // one eye left
    const belly = (y) => -0.0445 + 0.014 * ((y + 0.132) / 0.033) ** 2; seam(t, turn(-0.102, -0.162, 8, (y) => V(0.002 * Math.sin(y * 90), y, belly(y))), 0.0018, 0x1a1214, { m: o }); for (let i = 0; i < 5; i++) { const y = -0.107 - i * 0.0125; seam(t, [V(-0.0085, y, belly(y) + 0.0002), V(0.0085, y - 0.003, belly(y) + 0.0002)], 0.0018, 0x1a1214, { m: o }); } // and sewn up again
  } };
})();

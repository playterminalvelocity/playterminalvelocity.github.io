// Four more kits, made after the avatars of friends: Ossuary, Sable, Eulogy and Whiteout. They use the tools of clothes.js
// and heads.js, and the same slots, plus two that came with them: extra, for glasses and earrings, and gear, for what
// hangs from the belt or goes over the shoulders.
(() => {
  const { PI, clamp, mix, rng, canvas, patch, surface, trim, loft, tube, ball, slab, MATS } = TV.Figures.kit;
  const K = TV.Clothes.cut, P = TV.Clothes.PIECES, TAU = 2 * PI, LR = [-1, 1];
  const { SIDES, V, ink, outlineAt, torso, layer, front, upper, fore, cuff, sleeves, trunk, collar, hem, jacket, pants, bind, waist, belt, shoes, laces, strap, hang, room, feathers, ribbon, ring, print, pattern, band, on, knob, rail, line, glow, face, style } = K;
  const STEEL = 0xb4b6bf, GOLD = 0xc9992c;

  const smooth = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); }, dome = (d) => Math.sqrt(Math.max(0, 1 - d * d)), hill = (d) => Math.exp(-d * d);
  const around = (R, o = {}) => (y, a, out = 0) => surface(outlineAt(R, y, out), o, 0, a).p; // points on, or just outside, something made of rings
  const body = (g) => around(torso(g), { box: 2.1 });
  const inside = (joint) => (joint.startsWith('arm') ? upper(joint.endsWith('L') ? -1 : 1, K.x.puff) : fore(K.x.puff)); // the sleeve on an arm

  // A surface with a shape carved into it. at(y, a, out): a point that far outside what it goes round, y0, y1: where it starts and
  // stops, which can change with the angle, out, shade: how far each place stands out, and how light it is. row: which height each
  // row is at, if not evenly from one to the other
  const at4 = (v, y, a, t) => (typeof v === 'function' ? v(y, a, t) : v), of = (v, q, u) => (typeof v === 'function' ? v(q, u) : v); // u: how far along the row, from 0 to 1
  function carve(b, at, [y0, y1, rows], [a0, a1, cols], out, shade, color, o = {}) {
    const pts = [], mid = [], shades = [];
    for (let r = 0; r <= rows; r++) {
      const k = r / rows, t = k ** (o.bias || 1), c = V(0, 0, 0), from = of(a0, k), to = of(a1, k);
      for (let i = 0; i <= cols; i++) { const a = mix(from, to, i / cols), y = o.row ? o.row(k, a) : mix(of(y0, a, i / cols), of(y1, a, i / cols), t), p = at(y, a, at4(out, y, a, t)); c.add(p); pts.push(p); shades.push(at4(shade, y, a, t)); }
      mid.push(o.mid ? o.mid(c.y / (cols + 1)) : c.divideScalar(cols + 1));
    }
    patch(b, pts, mid, cols, rows, a1 - a0 > 6.28, shades, { color, uv: [0, 0], ...o });
  }
  // Cloth hanging in folds, torn along the bottom. low(a): where it ends. Gives back a function for points on it
  function drop(b, R, fold, [top, low, rows], span, color, o = {}) {
    const t = (y) => clamp((y - R[0][0]) / (R[R.length - 1][0] - R[0][0]), 0, 1), at = (y, a, out) => surface(outlineAt(R, y, out), { fold }, t(y), a).p;
    carve(b, at, [top, low, rows], span, o.out || 0, (y, a, k) => (1 + 0.4 * Math.sin(a * fold.n + (fold.drift || 0) * Math.sin(a * 2.3 + t(y) * 2)) * t(y) ** (fold.pow || 1.3)) * at4(o.shade || 1, y, a, k), color, { uv: [5, 4], mid: (y) => V(0, y, 0), ...o.more });
    return at;
  }
  const torn = (seed, n, deep) => { const R = rng(seed), v = Array.from({ length: n }, () => R()); return (a) => { const u = ((a / TAU) % 1 + 1) % 1 * n, i = Math.floor(u); return deep * mix(v[i], v[(i + 1) % n], u - i); }; };
  // A line along an edge like that
  const seam = (b, pts, r, color, o = {}) => tube(b, pts, typeof r === 'function' ? r : () => r, { seg: 5, color, uv: [0, 0], ...o });
  const turn = (a0, a1, n, at) => Array.from({ length: n + 1 }, (_, i) => at(mix(a0, a1, i / n)));
  // Something sharp that bends on its way from one direction to another
  function claw(b, at, way, to, len, r, color, o = {}) {
    const p = at.clone(), pts = [], n = 6, nor = way.clone().cross(to);
    for (let i = 0; i <= n; i++) { pts.push(p.clone()); p.addScaledVector(way.clone().lerp(to, i / n).normalize(), len / n); }
    if (nor.lengthSq() < 1e-3) nor.set(way.y, way.z, way.x);
    tube(b, pts, (t) => r * (1 - t ** 1.5) + 0.0004, { seg: 6, color, uv: [0, 0], normal: nor, shade: (t) => 0.6 + t * 0.9, ...o });
  }
  const stud = (b, p, r, color) => loft(b, [[p.y + r, 0.0004, 0.0004, p.x, p.z], [p.y + r * 0.5, r * 0.87, r * 0.87, p.x, p.z], [p.y - r * 0.5, r * 0.87, r * 0.87, p.x, p.z], [p.y - r, 0.0004, 0.0004, p.x, p.z]], { seg: 6, sub: 1, color, uv: [0, 0] });
  const place = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1) => new K.T.Matrix4().compose(V(x, y, z), new K.T.Quaternion().setFromEuler(new K.T.Euler(rx, ry, rz)), V(sx, 1, 1));

  // A chain, one link after another
  function chain(b, pts, size, color) {
    const c = new K.T.CatmullRomCurve3(pts), n = Math.max(2, Math.round(c.getLength() / (size * 1.45)));
    for (let i = 0; i <= n; i++) {
      const p = c.getPointAt(i / n), d = c.getTangentAt(i / n), out = V(p.x * 0.5, 0, p.z).normalize(), u = i % 2 ? d.clone().cross(out).normalize() : out;
      tube(b, turn(0, TAU, 8, (a) => p.clone().addScaledVector(d, Math.cos(a) * size).addScaledVector(u, Math.sin(a) * size * 0.62)), () => size * 0.25, { seg: 4, color, uv: [0, 0], centre: p });
    }
  }
  // What shows between the edges of an open jacket is on the top, and everything else goes over the lot
  const inner = () => (K.x.coat && !K.x.closed ? K.x.under : K.x.bulk);
  // The front of a jacket, and its lapels, folded back along the edges. edge(y): how far those are from the middle
  const open = (edge, low) => ({ a0: (t) => edge(mix(0.41, low, t)), a1: (t) => TAU - edge(mix(0.41, low, t)) });
  function lapels(b, color, line, edge, [top, notch, low], wide, grow = 0.02, o = {}) { // o.trim: what the lines along them are drawn on
    const e = o.trim || b;
    for (const s of LR) for (const [y0, y1, w] of [[top, notch + 0.012, (t) => wide * (0.52 + 0.2 * t)], [notch, low, (t) => wide * (1 - t) ** 0.72 * (1 + 0.12 * Math.sin(t * PI))]]) {
      const R = layer(0.006, grow, y0, y1), y = (t) => mix(y0, y1, t), a0 = (t) => s * edge(y(t)), a1 = (t) => a0(t) + s * w(t);
      loft(b, R, { a0, a1, seg: 6, sub: 3, box: 2.1, color, ...o }); trim(e, R, { box: 2.1 }, a1, 0.0026, line);
      const end = y0 === top ? 1 : 0, r = outlineAt(torso(0.006), y(end), grow + 0.002); seam(e, turn(a0(end), a1(end), 6, (a) => surface(r, { box: 2.1 }, 0, a).p), 0.0026, line, { centre: V(0, y(end), 0) });
    }
  }
  // ---------- Ossuary: armour grown out of bones ----------
  const IRON = 0x4d4e55, DARK = 0x313238;
  MATS.steel = () => { const m = MATS.gloss(); m.specular.set(0x99a2b4); m.shininess = 46; return m; };
  MATS.mail = () => Object.assign(MATS.gloss(), { map: canvas(128, 128, (g) => { // rows of rings
    g.fillStyle = '#2b2b30'; g.fillRect(0, 0, 128, 128);
    for (let r = 0; r < 9; r++) for (let c = -1; c < 9; c++) for (const [w, s] of [[6, '#101013'], [3, r % 2 ? '#eceef5' : '#aeb1bb']]) { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.ellipse(c * 16 + r % 2 * 8, r * 16, 8.5, 9.5, 0, 0, 7); g.stroke(); }
  }, true) });

  // A helmet with a brow that dips between the eyes, open over the face, and a ring of thorns
  P.hat.ossuary = { main: IRON, hood: true, cap: true, shut: true, cut(f) {
    const b = f.on('head', 'steel'), col = ink(IRON), dark = ink(DARK);
    const at = around([[0.274, 0.004, 0.004, 0, 0.01], [0.264, 0.07, 0.072, 0, 0.01], [0.232, 0.148, 0.153, 0, 0.008], [0.172, 0.207, 0.213, 0, 0.005], [0.09, 0.235, 0.241, 0, 0.002], [0, 0.242, 0.248, 0, 0], [-0.1, 0.238, 0.238, 0, 0.004], [-0.2, 0.226, 0.214, 0, 0.01], [-0.27, 0.216, 0.2, 0, 0.012]]);
    const edge = (a) => { const q = Math.abs(a); return mix(0.05 - 0.036 * hill(a / 0.15), -0.225 + 0.022 * smooth((q - 1.1) / 0.5), smooth((q - 0.84) / 0.2)); };
    const crest = (a) => hill(a / 0.075) + hill((PI - Math.abs(a)) / 0.075), hoop = (y) => smooth((y - 0.098) / 0.008) * smooth((0.152 - y) / 0.008);
    carve(b, at, [0.274, edge, 28], [-PI, PI, 60], (y, a) => 0.011 * crest(a) + 0.008 * hoop(y), (y, a) => (0.62 + 0.3 * smooth((y + 0.15) / 0.3) + 0.35 * hill((y - edge(a)) / 0.012)) * (hoop(y) > 0.5 ? 0.62 : 1) * (1 + 0.3 * crest(a)), col, { row: (k, a) => (k < 0.65 ? mix(0.274, 0.06, (k / 0.65) ** 1.4) : mix(0.06, edge(a), (k - 0.65) / 0.35)) });
    loft(f.on('head'), band(0.06, -0.2, 8, 0.0055), { sub: 1, seg: 24, a0: 0.9, a1: TAU - 0.9, color: 0x19181a, uv: [3, 2] }); // padding
    seam(b, turn(-PI, PI, 72, (a) => at(edge(a), a, 0.001)), 0.0062, col, { centre: V(0, 0, 0), shade: () => 1.25 });
    for (let i = 0; i < 16; i++) { // the crown
      const a = (i + 0.5) / 16 * TAU, big = i % 2, d = V(Math.sin(a), 0, -Math.cos(a));
      claw(b, at(0.112, a, 0.006), d.clone().add(V(0, 0.25, 0)), d.clone().multiplyScalar(0.2).add(V(0, 1, 0)), big ? 0.115 : 0.075, big ? 0.0125 : 0.01, col);
      stud(b, at(0.125, a + PI / 16, 0.012), 0.0055, STEEL);
    }
    for (const s of LR) for (const [y, a, l] of [[-0.05, 1.32, 0.05], [-0.1, 1.42, 0.038]]) claw(b, at(y, s * a, 0), V(s, 0.1, 0.35), V(s * 0.5, 0.5, 1), l, 0.011, dark); // barbs over the ears
  } };

  // Sockets with a light in each, in the colour of your blade
  P.mask.ossuary = { main: 0xa89a80, cut(f) {
    const { x } = K, b = f.on('head', 'gloss'), col = ink(0xa89a80), EYE = 0.37, LOW = -0.036;
    const socket = (y, q) => { const u = (q - EYE) * 0.21, v = y - LOW; return (Math.abs((u * 0.96 + v * 0.28) / 0.045) ** 2.5 + Math.abs((v * 0.96 - u * 0.28) / 0.036) ** 2.5) ** 0.4; }; // the outer corners are higher
    const mouth = (y, q) => smooth((0.029 - Math.abs(y + 0.152 - q * q * 0.045)) / 0.006) * smooth((0.5 - q) / 0.05), ridge = (y, q) => hill((y - 0.006 - q * 0.032) / 0.015) * (1 - smooth((q - 0.68) / 0.25)), nose = (y, q) => (y < -0.05 && y > -0.106 ? smooth((clamp((-0.046 - y) / 0.045, 0, 1) * 0.115 - q) / 0.035 + 0.3) * smooth((y + 0.106) / 0.012 + (q < 0.02 ? -0.6 : 0)) : 0);
    const out = (y, a) => { const q = Math.abs(a); return Math.max(0.0068, 0.021 + 0.0135 * ridge(y, q) + 0.011 * hill((y + 0.092) / 0.02) * hill((q - 0.6) / 0.2) - 0.012 * hill((y + 0.142) / 0.026) * hill((q - 0.66) / 0.17) + 0.008 * hill(a / 0.34) * hill((y + 0.15) / 0.035) - 0.02 * smooth((1.2 - socket(y, q)) / 0.45) - 0.018 * nose(y, q) - 0.0125 * mouth(y, q) - 0.012 * smooth((q - 0.95) / 0.2)); };
    const crack = (y, a) => hill((a - 0.2 - (y - 0.04) * 1.6 - 0.03 * Math.sin(y * 160)) / 0.012) * smooth((y - 0.012) / 0.01);
    carve(b, on, [0.105, (a) => -0.216 + 0.05 * smooth((Math.abs(a) - 0.5) / 0.5), 48], [-1.18, 1.18, 64], out, (y, a) => {
      const q = Math.abs(a), e = socket(y, q);
      return (0.95 + 0.25 * ridge(y, q) + 0.2 * hill((y + 0.092) / 0.018) * hill((q - 0.6) / 0.2) - 0.5 * hill((y + 0.142) / 0.026) * hill((q - 0.66) / 0.17)) * mix(1, 0.05, smooth((1.12 - e) / 0.25)) * (1 - 0.93 * nose(y, q)) * (1 - 0.7 * crack(y, a)) * (1 - 0.88 * mouth(y, q)) * (1 - 0.6 * smooth((q - 0.72) / 0.3)) * (1 - 0.35 * hill((q - 0.52 - (y + 0.15) * 1.5) / 0.05) * smooth((-0.12 - y) / 0.03)) * (0.9 + 0.1 * Math.sin(a * 31 + y * 90));
    }, col);
    for (const [y, tall, up] of [[-0.1375, 0.0275, 1], [-0.1665, 0.023, 0]]) for (let i = 0; i < 10; i++) { const a = (i - 4.5) * (up ? 0.088 : 0.084), k = up && (i === 2 || i === 7) ? 0.004 : 0, p = on(y + a * a * 0.045 - k / 2, a, 0.0215 - a * a * 0.012); slab(b, up && Math.abs(a) < 0.1 ? 0.0165 : 0.0142, tall + k, 0.012, 0.0045, ink([0x8f8671, 0x9b917c, 0x837a66][(i * 7 + up) % 3]), p.x, p.y, p.z, up ? 0.12 : -0.1, -a); } // teeth
    for (const s of LR) { const p = on(LOW, s * EYE, 0.013); ball(f.on('head', `glow-${x.edge}`), p.x, p.y, p.z, 0.0078, 0.0078, 0.006, 0xffffff, { seg: 10 }); }
    if (!x.shut) rail(f.on('head'), (a) => -0.01 - (Math.abs(a) - 1.1) * 0.01, 0.01, 1.1, TAU - 1.1, 0.0125, 0x1a1819, { flat: 0.3 });
  } };

  face('ossuary', { iris: 0xd6d0be, dark: 0x57503f, h: 40, up: 0.8, tilt: -4, droop: 4, size: 25, white: '#aaa59a', lash: 13, frown: 10, mouth: [0, 0], under(g) { // a skull in black paint, a night old
    for (const s of LR) { const x = 256 + s * 112; g.fillStyle = 'rgba(8,7,9,.94)'; g.beginPath(); g.ellipse(x, 206, 82, 68, s * 0.12, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = 'rgba(8,7,9,.8)'; for (const [dx, l] of [[-34, 40], [6, 74], [38, 34]]) { g.beginPath(); g.moveTo(x + dx, 256); g.lineTo(x + dx + s * 2, 262 + l); g.stroke(); } }
  }, over(g) {
    g.fillStyle = 'rgba(8,7,9,.92)'; for (const s of LR) { g.beginPath(); g.moveTo(256 + s * 2, 258); g.quadraticCurveTo(256 + s * 21, 280, 256 + s * 15, 292); g.quadraticCurveTo(256 + s * 6, 294, 256 + s * 2, 280); g.fill(); }
    g.lineCap = 'round'; g.lineWidth = 6; g.strokeStyle = 'rgba(8,7,9,.9)'; g.beginPath(); g.moveTo(164, 316); g.quadraticCurveTo(256, 336, 348, 316); g.stroke();
    for (let i = -5; i < 6; i++) { const x = 256 + i * 15.5, y = 327 - i * i * 0.35; line(g, 5, 'rgba(8,7,9,.88)', [x, y - 19 + Math.abs(i)], [x, y + 19 - Math.abs(i)]); }
  } });

  // A high collar, riveted along the edge, and blades that stand up behind the shoulders
  P.neck.ossuary = { main: IRON, collar: 0.2, cut(f) {
    const { B, x } = K, b = f.on('chest', 'steel'), col = ink(IRON), k = B.neck ** 0.5, w = B.shoulder / 0.196, g = Math.max(0, x.bulk - 0.01);
    const at = around([[0.52, 0.192 * k, 0.186, 0, 0.012], [0.455, 0.148 * k, 0.138, 0, 0.012], [0.41, 0.126 * k, 0.112, 0, 0.01], [0.375, 0.142 * k, 0.106 + g * 0.6, 0, 0.008], [0.325, 0.176 * w, 0.12 + g, 0, 0.004]]);
    const top = (a) => 0.408 + 0.104 * smooth((Math.abs(a) - 0.22) / 0.95), low = (a) => 0.33 + 0.018 * Math.sin(a) ** 2 - 0.03 * hill(a / 0.3);
    carve(b, at, [top, low, 8], [-PI, PI, 44], (y, a) => 0.006 * hill(a / 0.1), (y, a, t) => 0.95 - 0.5 * hill((t - 0.6) / 0.22) + 0.2 * hill(a / 0.1), col);
    for (const e of [top, low]) seam(b, turn(-PI, PI, 40, (a) => at(e(a), a, 0.002)), 0.006, col, { centre: V(0, 0.4, 0.01), shade: () => 1.2 });
    for (let i = 0; i < 26; i++) { const a = (i - 12.5) * 0.15; stud(b, at(top(a) - 0.02, a, 0.002), 0.0058, STEEL); }
    for (const s of LR) for (const [px, tall, lean, z] of [[0.135, 0.4, 0.075, 0.115], [0.185, 0.47, 0.13, 0.085]]) {
      const o = V(s * px * w, 0.36, z + g * 0.7), pts = [[0, 0, 0], [0.12, 0.18, 0.045], [0.3, 0.38, 0.05], [0.42, 0.55, 0.035], [0.5, 0.66, 0.02], [0.8, 0.83, 0], [1, 1, -0.02]].map(([q, y, back]) => o.clone().add(V(s * q * lean, y * tall, back)));
      tube(b, pts, (t) => [0.02, 0.021, 0.018, 0.022, 0.036, 0.019, 0.0004][Math.round(t * 6)], { seg: 6, flat: 0.32, color: col, uv: [0, 0], normal: V(0, 0, 1), shade: (t) => 0.6 + t * 0.75 });
      slab(b, 0.046, 0.06, 0.024, 0.006, ink(DARK), o.x, o.y + 0.01, o.z - 0.004, 0.3);
    }
  } };

  P.top.ossuary = { main: 0x6a6c75, cut(f) {
    const m = 'mail', col = ink(0x6a6c75), g = trunk(f, col, 0.009, { mat: m, uv: [11, 9] });
    collar(f, 0x1d1b1c, 0.4, 0.1, 0.054, { shade: (t, a) => 0.75 + 0.4 * Math.abs(Math.sin(t * 12)) });
    if (K.x.coat) return;
    sleeves(f, col, 0.005, { mat: m, cuff: 0x1d1b1c, arm: { uv: [5, 6] }, fore: { uv: [5, 5] } }); K.x.sleeve = ink(0x3b3c43);
    hem(f, col, g, -0.2, 0.012, { mat: m, uv: [11, 3.4] });
    belt(f, -0.03, 0x1d1b1c, STEEL, g + 0.02);
  } };

  // Ribs, a breastbone and a spine, over plates that lie on each other like a tail
  P.coat.ossuary = { main: IRON, collar: 0.15, closed: true, cut(f) {
    const { x } = K, b = f.on('chest', 'steel'), col = ink(IRON), at = around(torso(0.006).map(([y, w, d, q, z]) => [y, w + 0.01, d + 0.01, q, z]), { box: 2.1 });
    const START = [0.07, 0.07, 0.07, 0.08, 0.1, 0.15, 0.26, 0.42]; // how far from the middle each rib begins
    const run = (i, q) => 0.318 - i * 0.031 - (0.006 + 0.002 * i * i) * Math.sin(Math.min(q, PI / 2)) ** 0.75 + Math.max(0, q - PI / 2) * (0.02 + 0.0016 * i * i); // how high it is on its way round to the spine
    const ribs = (y, q) => START.reduce((h, from, i) => Math.max(h, dome((y - run(i, q)) / (0.0125 + 0.0055 * Math.sin(q))) * smooth((q - from) / 0.07)), 0);
    const keel = (y, q) => (y > 0.1 && y < 0.35 ? dome(q / (0.065 + 0.1 * hill((y - 0.332) / 0.02) + 0.03 * hill((y - 0.15) / 0.025))) * smooth((y - 0.1) / 0.035) : 0), spine = (y, q) => dome((PI - q) / 0.13) * (0.45 + 0.55 * Math.abs(Math.cos(y * PI / 0.036)));
    const lap = (y, a) => (0.14 + 0.022 * Math.cos(a) - y) / 0.041 % 1, caged = (y, q) => y > run(7, q) - 0.017, yoke = (y, a) => smooth((y - 0.342 - 0.012 * Math.sin(a) ** 2) / 0.006);
    const bone = (y, a) => { const q = Math.abs(a); return Math.max(caged(y, q) ? ribs(y, q) : 0, keel(y, q), spine(y, q)); };
    carve(b, at, [0.405, -0.128, 84], [-PI, PI, 60], (y, a) => mix(Math.max(0.0165 * bone(y, a), caged(y, Math.abs(a)) ? 0 : 0.002 + 0.009 * lap(y, a)), 0.012, yoke(y, a)), (y, a) => mix(Math.max(0.16 + 1.15 * bone(y, a), caged(y, Math.abs(a)) ? 0 : 0.35 + 0.65 * lap(y, a)), 0.95, yoke(y, a)), col);
    for (const s of LR) seam(b, [[0.03, 0.334], [0.3, 0.345], [0.62, 0.358], [0.95, 0.374], [1.25, 0.384]].map(([a, y]) => at(y, s * a, 0.013)), (t) => 0.0105 + 0.004 * hill((t - 1) / 0.2) + 0.003 * hill(t / 0.2), col, { seg: 8, centre: V(0, 0.3, 0), shade: () => 1.1 }); // collarbones
    for (let i = 0; i < 9; i++) claw(b, at(0.324 - i * 0.036, PI, 0.013), V(0, 0.2, 1), V(0, 1.4, 1), 0.026 - i * 0.0012, 0.0085, col);
    x.bulk = 0.03;
    sleeves(f, ink(0x5c5e66), 0.006, { mat: 'mail', cuff: 0x1d1b1c, arm: { uv: [5, 6] }, fore: { uv: [5, 5] } }); x.sleeve = ink(IRON);
  } };

  P.arms.ossuary = { main: IRON, cut(f) {
    const { B, x } = K, col = ink(IRON), dark = ink(DARK), k = B.arm ** 0.6, puff = Math.max(0, x.puff - 0.006);
    x.glove = ink(0x33343a);
    for (const [n, s] of SIDES) {
      const a = f.on(`arm${n}`, 'steel'), e = f.on(`elbow${n}`, 'steel'), h = f.on(`hand${n}`, 'steel');
      const TOP = 0.09;
      // Shoulders: two shells with scalloped edges, and claws where they come to a point
      for (const [low, r, grow] of [[-0.09, 0.108, 0], [-0.03, 0.119, 0.002]]) {
        const shell = (y, q, out) => { const u = r * k + puff + grow + out, c = y > low + 0.035 ? dome((y - low - 0.035) / (TOP - low - 0.035)) : 1 + (low + 0.035 - y) * 3.4; return V(Math.sin(q) * u * c * 1.08 + s * 0.016, y, -Math.cos(q) * u * c); };
        const edge = (q) => low - 0.02 * Math.abs(Math.cos(q * 3)) ** 1.5, flute = (q) => Math.abs(Math.cos(q * 3)) ** 8;
        carve(a, shell, [TOP - 0.0002, edge, 9], [-PI, PI, 48], (y, q, t) => 0.009 * flute(q) * smooth(t * 2.5), (y, q, t) => 0.62 + 0.5 * flute(q) * smooth(t * 2.5) + 0.3 * smooth((t - 0.8) / 0.2) - 0.3 * hill((t - 0.75) / 0.1), grow ? col : dark, { bias: 1.4, mid: (y) => V(s * 0.012, y - 0.05, 0) });
        seam(a, turn(-PI, PI, 48, (q) => shell(edge(q), q, 0.001)), 0.0042, col, { centre: V(0, low, 0), shade: () => 1.2 });
        for (let i = 0; i < 6; i++) { const q = s * (i - 0.5) * PI / 3, d = V(Math.sin(q), 0, -Math.cos(q)); if (Math.sin(q) * s < -0.3) continue; claw(a, shell(edge(q) + 0.012, q, 0), d.clone().add(V(0, 0.15, 0)), d.clone().add(V(0, grow ? 0.5 : -0.9, 0)), grow ? 0.088 : 0.064, 0.0145, col); }
      }
      // Cords twisted round the upper arm
      const arm = around(inside(`arm${n}`)), twist = (y, q) => { const u = (q * 9 + s * y * 62) / TAU; return dome(2 * (u - Math.floor(u)) - 1); };
      carve(a, arm, [-0.115, -0.205, 6], [-PI, PI, 45], (y, q) => 0.003 + 0.0095 * twist(y, q), (y, q) => 0.2 + 1.05 * twist(y, q), col);
      for (const y of [-0.108, -0.2]) cuff(f, `arm${n}`, y, y - 0.013, 0.0125, { mat: 'steel', color: dark, sub: 1, uv: [0, 0] });
      // Elbow, bones along the forearm, knuckles
      const r = 0.058 * k + puff;
      ball(e, 0, 0.002, 0.012, r, 0.05, r * 1.02, col, { seg: 16 }); claw(e, V(0, 0.004, 0.05 + puff), V(0, 0.1, 1), V(0, 0.9, 1), 0.105, 0.019, col);
      const low = around(inside(`elbow${n}`));
      cuff(f, `elbow${n}`, -0.05, -0.205, 0.006, { mat: 'steel', color: ink(0x25262b), uv: [0, 0] });
      for (const q of [0.1, 0.85, 1.6, 2.35, 3.05]) { const pts = [-0.056, -0.09, -0.125, -0.165, -0.198].map((y) => low(y, s * q, 0.011)); seam(e, pts, (t) => 0.0085 + 0.004 * Math.abs(2 * t - 1) ** 3, col, { seg: 7, centre: V(0, -0.12, 0), shade: (t) => 0.95 + 0.35 * Math.abs(2 * t - 1) }); }
      for (const y of [-0.05, -0.202]) cuff(f, `elbow${n}`, y, y - 0.012, 0.019, { mat: 'steel', color: dark, sub: 1, uv: [0, 0] });
      const m = new K.T.Matrix4().makeRotationX(-PI / 2).scale(V(s, 1, 1)), q = B.hand; // see fist() in clothes.js
      for (let i = 0; i < 4; i++) claw(h, V(0.041, 0.028 - i * 0.0185, -0.014).multiplyScalar(q), V(1, 0, -0.5), V(0.5, 0, -1), 0.026, 0.0085, col, { m });
    }
  } };

  // Hip plates, knees with a point, torn cloth between the legs, and a dagger with red stones
  P.legs.ossuary = { main: IRON, skirt: true, cut(f) {
    const { B, x } = K, col = ink(IRON), dark = ink(DARK), c = f.on('chest', 'steel'), R = rng(14), under = ink(0x201f23);
    waist(f, under); pants(f, under, 0.35); belt(f, -0.045, 0x171618, 0, 0.02);
    f.joint('skirt', 'rig', 0, 0.9, 0);
    const cloth = around([[0.02, 0.15, 0.122], [-0.05, 0.168, 0.14], [-0.2, 0.185, 0.166], [-0.42, 0.2, 0.196]]), tear = Array.from({ length: 40 }, () => R());
    for (const [a0, a1] of [[-0.62, 0.62], [PI - 0.85, PI + 0.85]]) carve(f.on('skirt'), cloth, [0.02, (a) => -0.33 + 0.09 * tear[Math.floor((a + 1) * 9) % 40] + 0.05 * Math.abs(Math.sin(a * 11)), 12], [a0, a1, 30], (y, a) => Math.sin(a * 13) * 0.05 * Math.max(0, -y), (y, a) => (1 + 0.45 * Math.sin(a * 13 + 0.8)) * (1 + y * 0.8), ink(0x2a282d), { uv: [2, 4] });
    for (const [n, s] of SIDES) {
      const l = f.on(`leg${n}`, 'steel'), k = f.on(`knee${n}`, 'steel'), thigh = around(x.leg), mid = s * 1.3;
      const flat = x.tails ? 0.35 : 1; // pressed down by a coat
      for (let i = 2; i >= 0; i--) { // each lies on the one below
        const top = (x.tails ? -0.03 : 0.008) - i * 0.058, w = 0.78 - i * 0.05, edge = (a) => top - 0.07 - 0.03 * (1 - Math.abs(a - mid) / w), at = (y, a, out) => { const p = thigh(Math.min(y, -0.06), a, out); p.y = y; return p; };
        carve(l, at, [top, edge, 8], [mid - w, mid + w, 18], (y, a, t) => (0.024 - i * 0.004 + 0.009 * t + 0.006 * hill((a - mid) / 0.09)) * flat, (y, a, t) => 0.6 + 0.45 * t + 0.3 * hill((a - mid) / 0.09), i % 2 ? dark : col);
        seam(l, turn(mid - w, mid + w, 16, (a) => at(edge(a), a, (0.034 - i * 0.004) * flat)), 0.0036, col, { centre: V(0, top, 0), shade: () => 1.25 });
        if (!i && !x.tails) for (const d of LR) stud(l, at(top - 0.02, mid + d * w * 0.8, 0.026 * flat), 0.007, STEEL);
      }
      if (!x.tails) claw(l, thigh(-0.2, mid, 0.024), V(s * 0.6, -0.6, 0), V(s, 0.4, 0), 0.06, 0.012, col);
      const knee = around([[0.075, 0.024, 0.026, 0, -0.03], [0.05, 0.058, 0.064, 0, -0.018], [0, 0.076, 0.084, 0, -0.012], [-0.06, 0.07, 0.08, 0, -0.006], [-0.095, 0.052, 0.062, 0, -0.004]].map((r) => [r[0], r[1] * B.leg, r[2] * B.leg, 0, r[4]]));
      carve(k, knee, [0.074, (a) => -0.055 - 0.035 * hill(a / 0.45), 12], [-1.25, 1.25, 20], (y, a) => 0.007 * hill(a / 0.12), (y, a, t) => 0.7 + 0.3 * Math.sin(t * PI) + 0.35 * hill(a / 0.12), col);
      claw(k, knee(0.005, 0, 0.004), V(0, 0.1, -1), V(0, 1, -0.8), 0.07, 0.0155, col);
    }
    if (x.look.gear === 'eulogy') return; // the book goes there
    const hilt = [V(-0.105, -0.05, -0.17), V(-0.13, -0.064, -0.215), V(-0.15, -0.075, -0.255)], S = 0x8f0f1c;
    seam(c, [V(-0.235, -0.13, 0.12), V(-0.205, -0.1, 0.0), V(-0.15, -0.075, -0.11), hilt[0]].reverse(), (t) => 0.0165 * (1 - t * 0.55), ink(0x1b1b1f), { seg: 8, flat: 0.6, normal: V(1, 0, 0) }); // sheath
    seam(c, hilt, 0.0095, STEEL, { seg: 8, normal: V(1, 0, 0), shade: (t) => 0.55 + 0.4 * Math.abs(Math.sin(t * 22)) });
    claw(c, hilt[0], V(0.1, 1, 0), V(-0.4, 1, -0.3), 0.085, 0.0105, col); claw(c, hilt[0], V(-0.1, -1, 0), V(-0.5, -1, -0.3), 0.085, 0.0105, col);
    ball(c, hilt[2].x - 0.004, hilt[2].y - 0.002, hilt[2].z - 0.008, 0.0155, 0.0155, 0.0155, S, { seg: 10 }); ball(c, hilt[0].x - 0.004, hilt[0].y, hilt[0].z - 0.006, 0.0135, 0.0135, 0.0135, S, { seg: 10 });
  } };

  P.feet.ossuary = { main: IRON, tall: -0.1, cut(f) {
    const col = ink(IRON), dark = ink(DARK);
    shoes(f, dark, { mat: 'steel', top: -0.1, point: 1.5, thick: 0.018, sole: 0x0b0b0d, box: 1.9, more(b, shin, s, over) {
      for (let i = 0; i < 5; i++) { const z = -0.03 - i * 0.033, y = 0.026 - i * 0.0135, w = 0.063 - Math.max(0, i - 2) * 0.007; seam(b, turn(-1.5, 1.5, 10, (a) => V(Math.sin(a) * w, y - 0.045 + Math.cos(a) * 0.052, z - Math.cos(a) * 0.016)), 0.0085, col, { flat: 0.55, centre: V(0, y - 0.05, z + 0.02), shade: (t) => 0.8 + 0.4 * Math.sin(t * PI) }); } // plates over the foot
      claw(b, V(0, -0.062, -0.185), V(0, 0.25, -1), V(0, 1, -0.6), 0.05, 0.0125, col); claw(b, V(0, 0.03, 0.062 + over), V(0, 0.1, 1), V(0, 1, 1), 0.062, 0.011, col); // toe and spur
      if (K.x.wide) return;
      const at = around([[-0.09, 0.056, 0.068, 0, 0], [-0.12, 0.071, 0.08, 0, 0.003], [-0.23, 0.071, 0.08, 0, 0.004], [-0.35, 0.065, 0.075, 0, 0], [-0.385, 0.056, 0.068, 0, -0.002]].map((r) => [r[0], r[1] + over, r[2] + over, 0, r[4]]));
      carve(shin, at, [(a) => -0.1 + 0.03 * hill(a / 0.3), (a) => -0.36 - 0.02 * hill(a / 0.4), 16], [-1.5, 1.5, 30], (y, a) => 0.013 * hill(a / 0.15) + 0.008 * hill((Math.abs(a) - 0.95) / 0.16) + 0.004 * hill((y + 0.345) / 0.014), (y, a) => 0.42 + 0.75 * hill(a / 0.15) + 0.6 * hill((Math.abs(a) - 0.95) / 0.16) + 0.3 * hill((y + 0.345) / 0.014), col); // shin bones
      for (const y of [-0.17, -0.3]) { strap(shin, y, 0.064 + over, 0x141315); for (const q of LR) stud(shin, at(y, q * 1.42, 0.004), 0.007, STEEL); }
    } });
  } };

  // The head of a wooden horse, cut from its ride, hung on the belt by the bridle
  P.gear.ossuary = { main: 0x9c7a56, cut(f) {
    const { x } = K, z = -front(-0.09) - 0.05, g = hang(f, 'gear', 0.93, z), u = f.joints.gear, hide = ink(0x9c7a56), pale = ink(0xc4a988), mane = 0x2b211c, tack = 0x1c1614, R = rng(6);
    u.position.x = 0.112; u.scale.setScalar(1.24); u.userData.side = 1;
    const m = place(0, -0.045, 0, 0.42, -0.62), n = place(0, -0.05, 0.004, -0.55, -0.62), shade = (t, a) => 0.86 + 0.16 * Math.sin(t * 40 + Math.sin(a * 2) * 2) + 0.12 * Math.sin(t * 90); // wood grain
    loft(g, [[0.03, 0.003, 0.003, 0, 0.004], [0.022, 0.03, 0.034, 0, 0.004], [-0.015, 0.046, 0.056, 0, 0.004], [-0.055, 0.047, 0.06, 0, 0.006], [-0.095, 0.036, 0.044, 0, -0.006], [-0.145, 0.028, 0.033, 0, -0.016], [-0.18, 0.031, 0.036, 0, -0.018], [-0.2, 0.027, 0.03, 0, -0.016], [-0.21, 0.004, 0.004, 0, -0.016]], { color: hide, seg: 18, m, uv: [0, 0], shade });
    loft(g, [[0.03, 0.003, 0.003, 0, 0], [0.018, 0.032, 0.042, 0, 0], [-0.03, 0.042, 0.06, 0, 0], [-0.075, 0.045, 0.07, 0, 0.004], [-0.1, 0.044, 0.07, 0, 0.006], [-0.101, 0.004, 0.004, 0, 0.006]], { color: hide, seg: 16, m: n, uv: [0, 0], shade });
    const at = (a, b, c) => V(a, b, c).applyMatrix4(m);
    loft(g, [[-0.045, 0.004, 0.003, 0, -0.054], [-0.07, 0.013, 0.006, 0, -0.049], [-0.12, 0.011, 0.006, 0, -0.045], [-0.16, 0.003, 0.003, 0, -0.049]], { color: pale, seg: 8, m, uv: [0, 0] }); // blaze
    for (const s of LR) {
      const ear = at(s * 0.026, 0.015, 0.006); claw(g, ear, V(s * 0.25, 1, 0.1), V(s * 0.1, 1, -0.5), 0.062, 0.0155, hide, { flat: 0.6 });
      let p = at(s * 0.043, -0.022, -0.022); ball(g, p.x, p.y, p.z, 0.0135, 0.0135, 0.0135, 0xcfcabf, { seg: 10 }); p = at(s * 0.0515, -0.025, -0.029); ball(g, p.x, p.y, p.z, 0.0068, 0.0068, 0.0068, 0x0c0b0d, { seg: 8 });
      p = at(s * 0.017, -0.185, -0.045); ball(g, p.x, p.y, p.z, 0.006, 0.006, 0.006, 0x120d0b, { seg: 7 }); // nostril
      p = at(s * 0.036, -0.13, -0.008); ring(f.on('gear', 'gloss'), p, 0.0115, 0.0026, STEEL, V(0, 1, 0), V(0, 0, 1));
      seam(g, [at(s * 0.036, -0.13, -0.008), at(s * 0.049, -0.075, 0.012), at(s * 0.05, -0.02, 0.012), at(s * 0.032, 0.024, 0.01)], 0.0055, tack, { flat: 0.5, centre: at(0, -0.06, 0) });
    }
    for (const [y, r, d, o] of [[-0.13, 0.0325, 0.0395, -0.011], [0.0, 0.0435, 0.052, 0.004]]) loft(g, [[y + 0.006, r, d, 0, o], [y + 0.005, r + 0.004, d + 0.004, 0, o], [y - 0.005, r + 0.004, d + 0.004, 0, o], [y - 0.006, r, d, 0, o]], { color: tack, seg: 16, sub: 1, m, uv: [0, 0] });
    ribbon(g, [[-0.008, -0.03, 0.03], [0, 0.03, 0.045], [0.0, 0.05, 0.05]], 0.012, tack, 1);
    { const a = at(0.004, -0.196, 0.012), q = at(0.02, -0.24, 0.012); seam(g, [a, a.clone().lerp(q, 0.5).add(V(0.006, 0, -0.006)), q], (t) => 0.0105 * (1 - t * 0.35), 0xa4505f, { flat: 0.4, seg: 6 }); } // tongue
    for (let i = 0; i < 13; i++) { // what is left of the mane
      const q = i / 12, p = V((R() - 0.5) * 0.012, 0.03 - q * 0.115, 0.045 + q * 0.03).applyMatrix4(n), pts = [], d = V(R() < 0.7 ? 0.8 : -0.6, 0.25, 0.5).normalize();
      for (let j = 0; j <= 4; j++) { pts.push(p.clone()); d.y -= 0.42; d.normalize(); p.addScaledVector(d, 0.016 + R() * 0.007); }
      tube(f.on('gear', 'hair'), pts, (t) => 0.0125 * (1 - t ** 2) + 0.0006, { seg: 4, flat: 0.4, color: mane, uv: [1, 1], shade: (t) => 0.7 + t * 0.5 });
    }
    const tuft = at(0, 0.03, -0.006); for (let i = 0; i < 4; i++) claw(f.on('gear', 'hair'), tuft, V((i - 1.5) * 0.25, 0.5, -1), at((i - 1.5) * 0.012, -0.06, -0.07).sub(tuft), 0.062, 0.0115, mane, { flat: 0.5 });
  } };

  // ---------- Sable: black on black, and gold ----------
  P.hair.sable = style(0x2b282b, 83, (h) => { // thick, and falling into the eyes
    const { R } = h, rope = { rope: true, knots: 0.24, back: h.back };
    for (let row = 0; row < 4; row++) for (let i = 0, n = [13, 14, 12, 8][row]; i < n; i++) h.loose(0.98 + (i + R() * 0.5) / n * (TAU - 1.96), [0.12, 0.5, 0.86, 1.2][row], 0.16 + row * 0.07 + R() * 0.07, 0.0225 + R() * 0.004, { ...rope, steps: 9, layer: 0.02 + row * 0.03, lift: 0.22, hold: 0.22, sweep: (R() - 0.5) * 0.35 });
    for (let i = 0; i < 12; i++) { const a = -0.95 + i * 0.173; h.put(a, 1.02 + R() * 0.16, 0.17 + Math.abs(a) ** 3 * 0.17 + R() * 0.04, 0.0215, { ...rope, steps: 7, layer: 0.05 + (i % 2) * 0.03, lift: 0.16, sweep: (R() - 0.5) * 0.4 }); }
  }, { front(h) { for (const s of LR) for (let i = 0; i < 4; i++) h.loose(s * (0.84 + i * 0.13), 0.55, 0.3 + h.R() * 0.1, 0.0215, { rope: true, knots: 0.24, steps: 9, back: 0, sweep: s * 0.1 }); } });

  // One dark lens right across, and a cut on the cheek under it
  P.extra.sable = { main: 0x1a1a1e, cut(f) {
    const b = f.on('head', 'gloss'), col = ink(0x1a1a1e), rim = ink(0x2c2c32), top = (a) => 0.008 + 0.004 * Math.abs(a), low = (a) => { const q = Math.abs(a); return -0.073 + 0.053 * hill(q / 0.11) + 0.052 * smooth((q - 0.6) / 0.4); };
    carve(b, on, [top, low, 10], [-1.02, 1.02, 60], (y, a) => 0.026 - 0.007 * hill((y - low(a)) / 0.012), (y, a) => 0.8 + 3.6 * hill((y + 0.018 - Math.abs(a - 0.02) * 0.05) / 0.011) * smooth((0.75 - Math.abs(Math.abs(a) - 0.42) / 0.28) * 2) + 0.5 * smooth((y - low(a)) / 0.07), col);
    seam(b, turn(-1.04, 1.04, 40, (a) => on(top(a), a, 0.0265)), 0.0048, rim);
    for (const s of LR) { rail(b, (a) => 0.006 - (Math.abs(a) - 1) * 0.018, (a) => 0.026 - (Math.abs(a) - 1) * 0.03, s * 1.0, s * 1.52, 0.0058, rim, { flat: 0.6 }); stud(b, on(-0.007, s * 0.05, 0.028), 0.0036, STEEL); }
  } };
  face('sable', { iris: 0x7a5230, dark: 0x22130b, h: 36, up: 0.8, tilt: -3, droop: 3, size: 30, white: '#dcd7d0', lash: 12, socket: 'rgba(16,8,8,.45)', frown: 8, bold: true, mouth: [-7, -1, 13, 32], over(g) {
    for (const [w, c, d] of [[7, 'rgba(255,196,170,.4)', 4], [6, 'rgba(30,8,8,.95)', 0]]) { line(g, w, c, [98 + d, 228], [112 + d, 262], [120 + d, 296], [142 + d, 330]); for (const [px, py] of [[103, 252], [112, 280], [125, 308]]) line(g, w * 0.6, c, [px - 9 + d, py + 6], [px + 15 + d, py - 7]); }
  } });

  // A line of gold across the chest, and another down to the belt
  P.neck.sable = { main: GOLD, cut(f) {
    const { B } = K, b = f.on('chest', 'steel'), col = ink(GOLD), at = body(inner()), k = B.neck, z = (y) => at(y, 0, 0.009), J = z(0.236), S = 0.0088;
    for (const s of LR) chain(b, [J, at(0.25, s * 0.3, 0.009), at(0.288, s * 0.58, 0.009), at(0.35, s * 0.82, 0.01), V(s * 0.079 * k, 0.43, -0.012), V(s * 0.062 * k, 0.446, 0.045), V(0, 0.442, 0.075)], S, col);
    chain(b, [J, z(0.17), z(0.1), z(0.02), z(-0.04).add(V(0.006, 0, -0.008))], S, col);
    ring(b, J.clone().add(V(0, 0, -0.003)), 0.0145, 0.004, col, V(1, 0, 0), V(0, 1, 0));
  } };

  P.top.sable = { main: 0x36353a, cut(f) {
    const col = ink(0x36353a), g = trunk(f, col, 0.007), c = f.on('chest'), h = f.on('chest', 'hair'), R = rng(31), at = body(g);
    collar(f, ink(0x222125), 0.426, 0.034, 0.066);
    if (!K.x.closed) for (let i = 0; i < 60; i++) { const a = (R() - 0.5) * 1.7, y = 0.398 - R() * 0.1 * (1 - Math.abs(a) * 0.55); feathers(h, at(y, a, 0.002), V(Math.sin(a) + (R() - 0.5) * 0.8, -0.5, -Math.cos(a)), 3, R, ink(0x232226), 0.95); } // fur, or whatever that is
    seam(c, [0.28, 0.2, 0.12, 0.04, -0.03].map((y) => at(y, 0.02, 0.001)), 0.0024, ink(0x1b1a1d)); for (const [y, l] of [[0.255, 0.5], [0.235, -0.42]]) seam(c, turn(0.05 * Math.sign(l), l, 6, (a) => at(y - Math.abs(a) * 0.03, a, 0.001)), 0.0022, ink(0x1b1a1d));
    if (K.x.coat) return;
    hem(f, col, g, -0.15, 0.002); sleeves(f, col, 0.004, { cuff: ink(0x222125) });
  } };

  // Open all the way down, with a collar torn to splinters
  P.coat.sable = { main: 0x3a393f, collar: 0.2, tails: true, cut(f) {
    const { x, B } = K, c = f.on('chest'), col = ink(0x3a393f), dark = ink(0x1b1a1e), rows = x.hood ? 1 : 3, fold = ink(0x514f57), pale = 0xd2d0ca, R = rng(9), n = B.neck ** 0.6;
    const edge = (y) => 0.4 + 0.2 * smooth((y - 0.16) / 0.24);
    jacket(f, col, 0.016, 0, -0.125, { ...open(edge, -0.125), seg: 32 });
    lapels(c, fold, dark, edge, [0.405, 0.3, 0.05], 0.56);
    for (const s of LR) { trim(c, layer(0.006, 0.0165, 0.3, -0.125), { box: 2.1 }, s * 0.4, 0.0036, dark); trim(c, layer(0.006, 0.0165, 0.33, -0.12), { box: 2.1 }, s * 1.62, 0.003, dark); }
    loft(c, [[0.375, 0.13 * n, 0.094, 0, 0.012], [0.43, 0.116 * n, 0.1, 0, 0.016], [0.49, 0.14 * n, 0.128, 0, 0.024]], { a0: 0.72, a1: TAU - 0.72, seg: 28, color: fold });
    for (let row = 0; row < rows; row++) for (let i = 0, m = [11, 10, 7][row]; i < m; i++) { // splinters. A hood takes the place of most
      const a = mix(0.7, TAU - 0.7, (i + 0.5 + (R() - 0.5) * 0.5) / m), d = V(Math.sin(a), 0, -Math.cos(a)), r = 0.125 - row * 0.006, o = V(d.x * r * n, 0.395 + row * 0.02, 0.014 + d.z * r * 0.92), far = (0.17 + row * 0.055 + R() * 0.07) * (0.55 + 0.45 * smooth((Math.abs(Math.atan2(d.x, -d.z)) - 0.8) / 1)), out = (x.hood ? 1.15 : 0.92) - row * 0.2, turned = (R() - 0.5) * 0.35;
      tube(c, [[0, 0], [0.42, 0.5], [0.72, 0.78], [1, 1]].map(([q, y]) => o.clone().addScaledVector(d, q * far * out).add(V(-d.z * turned * far * q, y * far, d.x * turned * far * q))), (t) => [0.036, 0.054, 0.043, 0.001][Math.round(t * 3)], { seg: 4, flat: 0.1, color: row % 2 ? fold : col, uv: [1, 2], normal: d, shade: (t) => 0.75 + t * 0.55 });
    }
    sleeves(f, col, 0.01, { cuff: dark });
    for (const [q, s] of SIDES) {
      for (const y of [-0.055, -0.105, -0.155]) cuff(f, `elbow${q}`, y, y - 0.03, 0.0065, { color: fold, seg: 20, sub: 2 });
      loft(f.on(`arm${q}`), upper(s, x.puff).slice(1, 7).map((r) => [r[0], r[1] + 0.003, r[2] + 0.003, r[3], 0]), { a0: s * PI / 2 - 0.27, a1: s * PI / 2 + 0.27, seg: 5, sub: 4, color: pale }); // a white stripe over the shoulder and down the arm
      tube(c, [V(s * 0.108 * n, 0.4, 0.004), V(s * (B.shoulder - 0.06), 0.395, 0.002), V(s * (B.shoulder - 0.026), 0.392, 0)], () => 0.0165, { seg: 6, flat: 0.2, color: pale, uv: [1, 2], normal: V(0, 1, 0) });
    }
    const t = hang(f, 'coat', 0.885), tail = room([[0.01, 0.168, 0.138], [-0.05, 0.183, 0.153], [-0.16, 0.2, 0.174], [-0.42, 0.245, 0.228]]), hemline = torn(5, 46, 0.055);
    drop(t, tail, { n: 11, amp: 0.05, drift: 0.8 }, [0.01, (a) => -0.4 + hemline(a), 14], [0.4, TAU - 0.4, 80], col, { shade: (y, a) => (1 + y * 0.25) * (1 - 0.6 * hill((a - PI) / 0.05) * smooth(-y * 9)) });
    for (const s of LR) { const p = around(tail); seam(t, [[0.62, -0.13], [0.95, -0.13], [0.95, -0.25], [0.62, -0.25], [0.62, -0.13]].map(([a, y]) => p(y, s * a, 0.008)), 0.003, dark); }
  } };

  // Bands at the knee, and shins laced like a corset
  P.legs.sable = { main: 0x323137, cut(f) {
    const { x } = K, col = ink(0x323137), dark = ink(0x1c1b1f), band = ink(0x3e3d44);
    waist(f, col); belt(f, -0.045, 0x141316, 0xc0c2cb, 0.019, { w: 0.052 }); pants(f, col, 0.55, { hem: -0.01 });
    const shin = around(x.knee), thigh = around(x.leg);
    for (const [n] of SIDES) {
      const k = f.on(`knee${n}`), g = f.on(`knee${n}`, 'gloss'), l = f.on(`leg${n}`);
      for (const y of [-0.27, -0.325]) cuff(f, `leg${n}`, y, y - 0.034, 0.0065, { color: band, seg: 20, sub: 2 });
      cuff(f, `knee${n}`, -0.03, -0.066, 0.006, { color: band, seg: 20, sub: 2 });
      seam(l, turn(-0.5, 0.5, 8, (a) => thigh(-0.13 - 0.03 * hill(a / 0.3), a, 0.001)), 0.0024, dark);
      carve(k, shin, [-0.085, -0.365, 12], [-0.42, 0.42, 8], 0.0035, (y, a) => 1 - 0.3 * hill(a / 0.16), dark, { uv: [1, 3] });
      const Y = (i) => -0.105 - i * 0.041, eye = (i, s) => shin(Y(i), s * 0.36, 0.0075);
      for (const s of LR) { seam(k, turn(0, 1, 10, (t) => shin(mix(-0.085, -0.365, t), s * 0.42, 0.004)), 0.0044, col); for (let i = 0; i < 7; i++) ring(g, eye(i, s), 0.0062, 0.0022, STEEL, V(1, 0, 0), V(0, 1, 0)); }
      for (let i = 0; i < 7; i++) { const mid = shin(Y(i), 0, 0.011); seam(g, [eye(i, -1), mid, eye(i, 1)], 0.0027, 0x8d8e96); if (i < 6) for (const s of LR) seam(g, [eye(i, s), shin((Y(i) + Y(i + 1)) / 2, 0, 0.0115), eye(i + 1, -s)], 0.0022, 0x6f7078); }
    }
    bind(0.007);
  } };

  P.feet.sable = { main: 0x232226, cut(f) {
    shoes(f, ink(0x232226), { mat: 'gloss', top: -0.335, point: 0.5, thick: 0.034, sole: 0x0c0b0d, box: 2.3, more(b, shin, s, over) {
      loft(b, [[0.03, 0.06 + over, 0.076 + over, 0, -0.012], [0.024, 0.066 + over, 0.083 + over, 0, -0.013], [0.002, 0.067 + over * 0.6, 0.091 + over * 0.6, 0, -0.02], [-0.004, 0.062, 0.09, 0, -0.022]], { color: ink(0x151417), seg: 18, sub: 1, uv: [0, 0] }); slab(b, 0.01, 0.026, 0.028, 0.004, STEEL, s * (0.068 + over), 0.013, -0.028);
      seam(b, turn(-1.25, 1.25, 12, (a) => V(Math.sin(a) * 0.069, -0.046 + 0.016 * Math.cos(a), -0.115 - Math.cos(a) * 0.02)), 0.003, ink(0x3a393f));
    } });
  } };

  // A second coat over the shoulders, with nobody's arms in it
  P.gear.sable = { main: 0x5a5960, collar: 0.21, cut(f) {
    const { x, B } = K, w = B.shoulder / 0.196, g = Math.max(0, x.bulk - 0.022), q = x.coat ? 0.03 : 0, deep = x.tails ? 0.03 : 0, col = ink(0x5a5960), dark = ink(0x2a292d), c = hang(f, 'cape', 0.37, 0.05, 'chest'), rag = torn(12, 30, 0.1);
    const R = [[0.054, 0.095 + q * 0.7, 0.07 + q, 0, -0.035], [0.04, 0.16 * w, 0.1 + g + q * 0.6, 0, -0.035], [-0.005, 0.232 * w + g, 0.124 + g, 0, -0.035], [-0.12, 0.238 * w + g, 0.134 + g, 0, -0.022], [-0.42, 0.25 * w + g, 0.165 + g + deep, 0, 0], [-0.8, 0.29 * w + g, 0.27 + g + deep, 0, 0.02]], fold = { n: 9, amp: 0.075, drift: 1.1, pow: 0.8 };
    const from = (t) => PI - mix(1.72, 1.12, smooth(t * 2.4));
    const [back] = [[0, col, 0.05], [-0.007, dark, -0.04]].map(([out, color, top]) => drop(c, R, fold, [top, (a) => -0.66 - 0.12 * Math.cos(a - PI) + rag(a), 18], [from, (t) => TAU - from(t), 56], color, { out, shade: (y, a) => (1.05 + y * 0.3) * (1 - 0.5 * hill((a - PI) / 0.035)) }));
    const slash = (t) => back(mix(-0.1, -0.53, t), PI + 0.52 - t * 0.95 + 0.05 * Math.sin(t * 9), 0.0025); // cut open once, and sewn up again
    seam(c, turn(0, 1, 16, slash), (t) => 0.0085 * Math.sin(t * PI) ** 0.5 + 0.001, 0x141316, { flat: 0.3 });
    for (let i = 0; i < 11; i++) { const t = (i + 0.5) / 11, p = slash(t), d = slash(Math.min(1, t + 0.04)).sub(slash(Math.max(0, t - 0.04))).normalize(), side = V(-d.y, d.x, 0).multiplyScalar(0.03 + (i * 7 % 4) * 0.004), lean = d.multiplyScalar(((i * 5) % 3 - 1) * 0.007), up = V(0, 0, 0.0045); seam(c, [p.clone().sub(side).sub(lean), p.clone().add(up), p.clone().add(side).add(lean)], 0.0036, 0xd2d0ca); }
    for (const s of LR) { // empty sleeves
      const pts = [[0.205, 0.012, -0.03], [0.255, -0.05, 0.012], [0.277, -0.16, 0.055], [0.283, -0.29, 0.092], [0.272, -0.41, 0.125], [0.256, -0.5, 0.155]].map(([q, y, z]) => V(s * (q * w + g), y, z + g + deep * 0.6));
      tube(c, pts, (t) => [0.03, 0.054, 0.058, 0.056, 0.059, 0.062][Math.round(t * 5)], { seg: 12, flat: 0.55, color: col, uv: [2, 4], normal: V(s * 0.7, 0, 0.7), shade: (t) => 0.82 + 0.3 * Math.abs(Math.sin(t * 9)) });
      tube(c, [pts[4].clone().lerp(pts[5], 0.45), pts[5].clone().add(V(0, -0.002, 0))], () => 0.066, { seg: 12, flat: 0.55, color: dark, uv: [2, 1], normal: V(s * 0.7, 0, 0.7) });
      seam(c, pts.slice(0, 5).map((p) => p.clone().add(V(s * 0.03, 0, 0.026))), (t) => 0.011 * (1 - t * 0.2), 0xd2d0ca, { flat: 0.4, normal: V(s * 0.7, 0, 0.7) });
    }
  } };

  // ---------- Eulogy: dressed for somebody's funeral ----------
  P.hair.eulogy = style(0x1b1a1f, 97, (h) => { // parted in the middle, ending in points
    const { R } = h;
    h.layers((a) => 0.1 + 0.05 * Math.max(0, Math.cos(a)), 0, { each: () => ({ sweep: (R() - 0.5) * 0.35, lift: 0.08 }) });
    for (const s of LR) {
      for (let i = 0; i < 13; i++) { const q = i / 12; h.put(s * (0.16 + q * 0.9), 1.24 - q * 0.36, 0.25 + q * 0.07 + (i % 3 === 1 ? 0.045 : 0) + R() * 0.03, 0.034, { sweep: s * (0.42 - q * 0.35), layer: 0.045 + (i % 3) * 0.022, lift: 0.22, hold: 0.32, steps: 9 }); }
      for (let i = 0; i < 6; i++) h.loose(s * (0.98 + i * 0.13), 0.62, 0.27 + R() * 0.07, 0.031, { layer: 0.05 + (i % 2) * 0.02, back: 0, sweep: s * (R() - 0.6) * 0.3, lift: 0.16, steps: 8 });
      }
    if (!K.x.cap) for (const [a, e, l, sweep] of [[-0.5, 1.36, 0.21, -1.4], [-0.9, 1.3, 0.13, -1.1], [1.25, 0.72, 0.14, 0.5]]) h.put(a, e, l, 0.0115, { lift: 0.72, weight: 0.2, sweep, layer: 0.055, steps: 9 }); // some never lie down
  });

  // Tied tight, under the fringe and over the rest
  P.hat.eulogy = { main: 0xc9c3b6, cut(f) {
    const b = f.on('head'), col = ink(0xc9c3b6), far = { buzz: 0.018, crop: 0.018, road: 0.018, slip: 0.018, static: 0.056, vesper: 0.056, marrow: 0.058 }[K.x.look.hair] || 0.043, over = (a) => mix(0.0115, far, smooth((Math.abs(a) - 0.75) / 0.5)), tie = on(0.052, PI, far + 0.01), top = (a) => 0.106 - 0.012 * (1 - Math.cos(a)), low = (a) => 0.024 - 0.006 * (1 - Math.cos(a)), lap = (y, a) => { const u = (y - low(a)) / 0.021 + 0.55 * Math.sin(a * 1.5 + 0.6); return u - Math.floor(u); };
    carve(b, on, [top, low, 22], [-PI, PI, 56], (y, a) => over(a) + 0.0035 * (1 - lap(y, a)), (y, a) => 1.08 - 0.42 * lap(y, a) ** 4 - 0.1 * Math.abs(Math.sin(a * 17 + y * 90)), col, { uv: [9, 2] });
    ball(b, 0, tie.y, tie.z, 0.0175, 0.024, 0.015, col, { uv: [2, 1] });
    for (const [s, l] of [[-1, 0.22], [1, 0.15]]) ribbon(b, [[0, 0, -0.002], [0.012, -0.12, 0.008], [0.026, -0.3, 0.006], [0.022, -0.52, 0.001], [0.034, -0.76, 0.006], [0.046, -1, 0.012]].map(([q, y, z]) => [s * q, tie.y + y * l, tie.z + z]), 0.0135, col, 1.4);
  } };
  P.extra.eulogy = { main: 0x1f7d4d, cut(f) {
    const b = f.on('head', 'steel');
    for (const s of LR) { ball(b, s * 0.219, -0.1, 0.012, 0.0175, 0.0175, 0.0175, ink(0x1f7d4d), { seg: 14, shade: (t) => 1.25 - t * 0.6 }); ball(b, s * 0.216, -0.081, 0.012, 0.0062, 0.0062, 0.0062, GOLD, { seg: 8 }); }
  } };
  face('eulogy', { iris: 0xb3205f, dark: 0x4d0c2b, big: 1.22, h: 60, up: 0.14, tilt: -1, droop: -17, size: 29, white: '#ebe8ea', lash: 15, socket: 'rgba(24,8,16,.35)', frown: -5, bold: true, mouth: [0, 0, 0, 13] });

  // What a tie lies on. Under a closed jacket only the knot shows
  P.neck.eulogy = { main: 0x201f24, cut(f) {
    const { x } = K, c = f.on('chest'), col = ink(0x201f24), g = inner(), at = body(g), k = at(0.4, 0, 0.012);
    loft(c, [[0.436, 0.012, 0.007, 0.006], [0.43, 0.02, 0.013, 0.004], [0.394, 0.0135, 0.0115, -0.004], [0.387, 0.009, 0.006, -0.008]].map(([y, w, d, z]) => [y, w, d, 0, k.z + z]), { color: col, seg: 12, sub: 2, box: 2.6 });
    if (x.closed) return;
    const pts = [], mid = [], shades = [], W = (t) => (t > 0.9 ? 0.033 * (1 - t) / 0.1 : mix(0.0105, 0.033, t / 0.9));
    for (let r = 0; r <= 20; r++) { const t = r / 20, y = mix(0.394, -0.005, t); mid.push(V(0, y, 0)); for (let i = 0; i <= 4; i++) { const q = (i / 2 - 1) * W(t), p = K.chestAt(q, y, g + 0.0095); p.z -= 0.003 * dome(i / 2 - 1); pts.push(p); shades.push((0.85 + t * 0.25) * (1 + 0.16 * Math.sin((y * 9 + q) * 60))); } }
    patch(c, pts, mid, 4, 20, false, shades, { color: col, uv: [1, 6] });
  } };

  P.top.eulogy = { main: 0xd3d0c8, cut(f) {
    const { B, x } = K, col = ink(0xd3d0c8), g = trunk(f, col, 0.012, { tuck: true }), c = f.on('chest'), k = B.neck, at = body(g);
    collar(f, col, 0.415, 0.052, 0.064, { shade: () => 1, seg: 24 });
    for (const s of LR) { // points of the collar
      const top = turn(0.09, 1.75, 12, (a) => V(Math.sin(a) * 0.0685 * k, 0.47 - 0.012 * Math.cos(a), 0.008 - Math.cos(a) * 0.069 * k)), low = turn(0, 1, 12, (t) => at(t < 0.25 ? mix(0.452, 0.345, t * 4) : mix(0.345, 0.43, smooth((t - 0.25) / 0.45)), mix(0.1, 1.75, t), 0.0085));
      const pts = [0, 0.3, 0.55, 0.78, 1].flatMap((q) => top.map((p, i) => (q === 0 ? p : q === 1 ? low[i] : at(mix(p.y, low[i].y, q), mix(0.1, 1.75, i / 12), 0.0085 + 0.004 * Math.sin(q * PI) * smooth((7 - i) / 3))))).map((p) => V(p.x * s, p.y, p.z)); // following the slope of the shoulders
      patch(c, pts, [0.46, 0.44, 0.42, 0.4, 0.38].map((y) => V(0, y, 0.01)), 12, 4, false, pts.map((_, i) => 1.06 - Math.floor(i / 13) * 0.015), { color: col, uv: [2, 1] });
      seam(c, low.map((p) => V(p.x * s, p.y, p.z - 0.001)), 0.0019, ink(0x9d9a94), { centre: V(0, 0.4, 0) });
    }
    if (!x.closed) { for (const s of LR) seam(c, [0.34, 0.24, 0.14, 0.04, -0.03].map((y) => at(y, s * 0.11, 0.001)), 0.0018, ink(0x9d9a94)); for (let i = 0; i < 5; i++) { const p = at(0.3 - i * 0.075, 0, 0.003); ball(c, p.x, p.y, p.z, 0.0055, 0.0055, 0.0025, 0x8d8a84, { seg: 8 }); } }
    sleeves(f, col, 0.01, { cuff: null });
    if (!x.coat) for (const [n, s] of SIDES) { cuff(f, `elbow${n}`, -0.19, -0.24, 0.004, { color: col, uv: [2, 1] }); const r = outlineAt(fore(x.puff), -0.205, 0.006); ball(f.on(`elbow${n}`, 'gloss'), s * r[1], -0.214, 0, 0.004, 0.006, 0.006, 0x1a191d, { seg: 8 }); }
  } };

  // Two buttons, one of them done up
  P.coat.eulogy = { main: 0x2c2b31, tails: true, cut(f) {
    const { x } = K, c = f.on('chest'), col = ink(0x2c2b31), line = ink(0x131216), satin = ink(0x38373e), at = (y, a, out = 0) => body(0.006)(y, a, 0.015 + out);
    x.buttoned = true;
    const edge = (y) => (y > 0.1 ? 0.025 + 0.6 * ((y - 0.1) / 0.31) ** 0.8 : 0.025 + 0.05 * smooth((0.03 - y) / 0.13));
    jacket(f, col, 0.014, 0, -0.1, { ...open(edge, -0.1), wrinkle: { n: 14, amp: 0.012, f: (t) => 0.3 + t * t } });
    lapels(c, satin, line, edge, [0.405, 0.312, 0.105], 0.5, 0.019);
    loft(c, [[0.365, 0.02], [0.4, 0.02], [0.432, 0.024], [0.446, 0.021], [0.444, 0.016], [0.41, 0.013]].map(([y, q]) => outlineAt(torso(0), y, q)), { a0: 0.66, a1: TAU - 0.66, seg: 30, sub: 3, box: 2.1, color: satin });
    for (const s of LR) { seam(c, turn(0, 1, 12, (t) => at(mix(0.1, -0.1, t), s * edge(mix(0.1, -0.1, t)), 0.001)), 0.0026, line); trim(c, layer(0.006, 0.0145, 0.33, -0.1), { box: 2.1 }, s * 1.62, 0.0026, line); seam(c, turn(0, 1, 8, (t) => at(mix(0.25, -0.08, t), s * mix(0.95, 0.8, t), 0.0005)), 0.0016, line); }
    seam(c, turn(-1.02, -0.62, 6, (a) => at(0.228 + a * 0.012, a, 0.002)), 0.0052, satin, { flat: 0.6 }); // breast pocket
    for (const y of [0.075, -0.01]) { const p = at(y, 0, 0.004); ball(f.on('chest', 'gloss'), p.x, p.y, p.z, 0.0098, 0.0098, 0.0045, line, { seg: 12 }); }
    sleeves(f, col, 0.006, { cuff: null });
    for (const [n, s] of SIDES) { cuff(f, `elbow${n}`, -0.2, -0.226, 0.003, { color: col }); cuff(f, `elbow${n}`, -0.224, -0.238, 0.0005, { color: 0xd3d0c8, sub: 1 }); for (let i = 0; i < 3; i++) { const r = outlineAt(fore(x.puff), -0.17 - i * 0.017, 0.004); ball(f.on(`elbow${n}`, 'gloss'), s * r[1] * 0.75, r[0], r[2] * 0.7, 0.005, 0.005, 0.005, line, { seg: 7 }); } }
    const h = hang(f, 'hem', 0.9), J = outlineAt(torso(0.006), -0.09, 0.015), z = J[4], R = room([[0.012, J[1], J[2], 0, z], [-0.05, J[1] + 0.014, J[2] + 0.014, 0, z], [-0.13, J[1] + 0.022, J[2] + 0.028, 0, z * 0.5], [-0.165, J[1] + 0.024, J[2] + 0.034]]), low = (a) => -0.16 + 0.045 * hill(a / 0.5), side = (t) => 0.072 + 0.36 * t ** 1.7;
    drop(h, R, { n: 5, amp: 0.012 }, [0.012, (a) => low(((a + PI) % TAU) - PI), 9], [side, (t) => TAU - side(t), 44], col, { shade: (y, a) => 1 - 0.65 * hill((a - PI) / 0.03) * smooth((-0.02 - y) * 30) });
    for (const s of LR) { const p = around(R); seam(h, turn(0.62, 1.12, 6, (a) => p(-0.028 - a * 0.008, s * a, 0.004)), 0.0032, line); seam(h, [[0.62, -0.033], [0.63, -0.078], [1.11, -0.082], [1.12, -0.037]].map(([a, y]) => p(y, s * a, 0.003)), 0.0018, line); } // flaps over the pockets
  } };

  P.legs.eulogy = { main: 0x2a292f, cut(f) {
    const { x } = K, col = ink(0x2a292f);
    waist(f, col); belt(f, -0.045, 0x111013, 0xb9bbc4, 0.016); pants(f, col, 0.75, { knee: 0.004, hem: 0.012, end: -0.445 });
    const leg = around(x.leg), shin = around(x.knee);
    for (const [n] of SIDES) for (const a of [0, PI]) { seam(f.on(`leg${n}`), [-0.08, -0.16, -0.26, -0.36, -0.43].map((y) => leg(y, a, 0.0015)), 0.0026, ink(0x3a3940)); seam(f.on(`knee${n}`), [0.0, -0.1, -0.2, -0.3, -0.43].filter((y) => y > (x.tall || -1)).map((y) => shin(y, a, 0.0015)), 0.0026, ink(0x3a3940)); } // ironed
  } };

  P.feet.eulogy = { main: 0x1a191d, cut(f) {
    const col = ink(0x1a191d), seamed = ink(0x34333a);
    shoes(f, col, { mat: 'steel', low: true, wide: 1.12, thick: 0.024, sole: 0x0a090b, box: 2.05, more(b) {
      ball(b, 0, -0.04, -0.118, 0.076, 0.04, 0.075, col, { seg: 18 }); // round toes, polished
      seam(b, turn(-1.35, 1.35, 14, (a) => V(Math.sin(a) * 0.075, -0.048 + 0.05 * Math.cos(a), -0.1 - Math.cos(a) * 0.012)), 0.0026, seamed); laces(b, 4, 0x2b2a30, [0.004, -0.092], [0.044, -0.054], 0.022);
    } });
  } };

  // Everyone who is in it, so far. Two straps hold it shut
  P.gear.eulogy = { main: 0x6b625c, cut(f) {
    const z = -front(-0.09) - 0.045, g = hang(f, 'gear', 0.925, z), u = f.joints.gear, gl = f.on('gear', 'gloss'), cover = ink(0x6b625c), edge = ink(0x4b443f), strapped = 0x1b1614, W = 0.148, H = 0.196, D = 0.056, cy = -0.128, page = 0xc2b592;
    u.position.x = -0.132; u.rotation.y = 0.5; u.userData.side = -1;
    for (const s of LR) slab(g, W, H, 0.0075, 0.003, cover, 0, cy, s * D / 2); // boards
    slab(g, W - 0.016, H - 0.014, D - 0.006, 0.002, page, 0.004, cy, 0); for (let i = 0; i < 6; i++) { const q = (i - 2.5) * 0.0082; slab(g, W - 0.0145, H - 0.013, 0.0012, 0.0004, 0x8e8264, 0.004, cy, q); } // pages
    loft(g, [[cy + H / 2, 0.013, D / 2 + 0.003], [cy - H / 2, 0.013, D / 2 + 0.003]].map((r) => [...r, -W / 2 + 0.004, 0]), { color: cover, seg: 14, sub: 1, a0: PI, a1: TAU, uv: [1, 2] }); // spine
    for (const y of [0.075, 0.038, -0.045, -0.078]) loft(g, [[0.004, 0.013, D / 2 + 0.003], [0.002, 0.017, D / 2 + 0.007], [-0.002, 0.017, D / 2 + 0.007], [-0.004, 0.013, D / 2 + 0.003]].map((r) => [cy + y + r[0], r[1], r[2], -W / 2 + 0.004, 0]), { color: edge, seg: 14, sub: 1, a0: PI, a1: TAU, uv: [0, 0] });
    loft(g, [[cy + 0.034, 0.0142, D / 2 + 0.0042], [cy - 0.04, 0.0142, D / 2 + 0.0042]].map((r) => [...r, -W / 2 + 0.004, 0]), { color: 0x7c1622, seg: 14, sub: 1, a0: PI, a1: TAU, uv: [0, 0] });
    const F = -D / 2 - 0.0045, gold = 0xb58c37;
    slab(g, 0.092, 0.036, 0.0025, 0.001, 0x7c1622, 0.004, cy + 0.056, F); for (const [w, y] of [[0.062, 0.063], [0.044, 0.05]]) slab(gl, w, 0.0042, 0.003, 0.0008, gold, 0.004, cy + y, F - 0.001); // no name on it
    ring(gl, V(0.004, cy - 0.022, F), 0.03, 0.002, gold, V(1, 0, 0), V(0, 1, 0)); { const p = (px, py) => V(0.004 + px * 0.0125, cy - 0.022 + py * 0.017, F - 0.001); seam(gl, [p(-1, 1), p(1, 1), p(0, 0), p(-1, -1), p(1, -1), p(0, 0), p(-1, 1)], 0.0019, gold, { normal: V(0, 0, 1) }); } // an hourglass
    for (const q of [[W / 2, 1], [W / 2, -1]]) for (const s of LR) slab(gl, 0.02, 0.02, 0.0045, 0.001, gold, q[0] - 0.009, cy + q[1] * (H / 2 - 0.009), s * (D / 2 + 0.003));
    for (const q of [-0.035, 0.05]) { for (const s of LR) slab(g, 0.015, H + 0.006, 0.004, 0.001, strapped, q, cy, s * (D / 2 + 0.006)); slab(g, 0.015, 0.004, D + 0.016, 0.001, strapped, q, cy - H / 2 - 0.002, 0); ribbon(g, [[q, cy + H / 2, -D / 2 - 0.006], [q * 0.9, -0.012, -0.012], [q * 0.8, 0.036, 0.034], [q * 0.8, 0.045, 0.045]], 0.0078, strapped, 1); ribbon(g, [[q, cy + H / 2, D / 2 + 0.006], [q * 0.9, -0.008, 0.026], [q * 0.8, 0.03, 0.04]], 0.0078, strapped, 1); slab(gl, 0.02, 0.018, 0.005, 0.002, STEEL, q, cy + 0.012, -D / 2 - 0.009); }
  } };

  // ---------- Whiteout: lost in the snow, and enjoying it ----------
  const SNOW = 0xc4c6ca, COBALT = 0x213f80, SKY = 0x7089b0;
  pattern('frost', 64, (g) => { const R = rng(9); g.fillStyle = '#c9ccd2'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#22437a'; g.fillRect(0, 0, 64, 32); for (let y = 0; y < 64; y += 4) for (let q = 0; q < 64; q += 4) { g.fillStyle = `rgba(0,0,0,${R() * 0.14 + ((q / 4 + y / 4) % 2 ? 0.1 : 0)})`; g.fillRect(q, y, 4, 4); } });
  print('scrawl', 320, 320, (g) => { // written with whatever was at hand
    const R = rng(4), L = { w: [[[0, 0], [7, 40], [18, 12], [28, 41], [38, -2]]], h: [[[0, -30], [3, 40]], [[2, 16], [12, 5], [20, 12], [21, 42]]], i: [[[2, 4], [3, 40]], [[0, -14], [2, -9]]], t: [[[7, -26], [8, 32], [17, 40]], [[-6, 3], [21, -3]]], e: [[[2, 23], [22, 16], [17, 2], [6, 4], [0, 20], [6, 38], [24, 33]]], o: [[[15, 1], [2, 13], [3, 34], [17, 40], [26, 21], [16, 2], [10, 0]]], u: [[[0, 1], [2, 31], [12, 41], [22, 30], [24, 1], [27, 41]]] };
    g.lineCap = g.lineJoin = 'round';
    const write = (word, x, y, k) => { for (const c of word) { for (const s of L[c]) for (const [w, a] of [[8, 0.86], [4, 0.6]]) { g.strokeStyle = `rgba(158,18,30,${a})`; g.lineWidth = w; g.beginPath(); s.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](x + p[0] * k + (R() - 0.5) * 2, y + p[1] * k + (R() - 0.5) * 2)); g.stroke(); } if (R() < 0.62) { const q = x + (8 + R() * 14) * k, l = 16 + R() * 34; g.strokeStyle = 'rgba(158,18,30,.7)'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(q, y + 36 * k); g.lineTo(q + 1, y + 36 * k + l); g.stroke(); } x += (Math.max(...L[c].flat().map((p) => p[0])) + 11) * k; } };
    write('white', 146, 62, 0.98); write('out', 34, 232, 1.12);
    for (const [r, w] of [[0.62, 92], [-0.7, 84]]) { g.save(); g.translate(86, 142); g.rotate(r); g.fillStyle = '#17171a'; g.fillRect(-w / 2, -13, w, 26); g.fillStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i < 9; i++) g.fillRect(-w / 2 + i * 11, -13, 3, 26); g.restore(); } // tape over a hole
  });

  // A ring of sheepskin round something. w: how thick
  function fluff(b, [y, rx, rz, x = 0, z = 0], w, R, o = {}) {
    const n = o.n || 40, m = 10, lump = Array.from({ length: n * m }, () => R()), pts = [], mid = [], shades = [];
    for (let r = 0; r <= m; r++) { const v = r / m * TAU, c = Math.cos(v), h = Math.sin(v); mid.push(V(x, y, z)); for (let i = 0; i <= n; i++) { const a = i / n * TAU, l = lump[r % m * n + i % n], k = w * (0.82 + l * 0.42); pts.push(V(x + Math.sin(a) * (rx + c * k), y + h * k * 1.15, z - Math.cos(a) * (rz + c * k))); shades.push(0.7 + l * 0.42 + h * 0.12); } }
    patch(b, pts, mid, n, m, true, shades, { color: SNOW, uv: [14, 1], ...o });
  }

  // Six panels, a stiff peak, and muffs over the ears
  P.hat.whiteout = { main: COBALT, cap: true, cut(f) {
    const b = f.on('head'), gl = f.on('head', 'gloss'), cobalt = ink(COBALT), colors = [SNOW, ink(SKY), cobalt, SNOW, ink(SKY), cobalt], black = 0x19191c, tilt = new K.T.Matrix4().makeRotationX(0.05);
    const at = around([[0.268, 0.003, 0.003, 0, 0.014], [0.258, 0.08, 0.083, 0, 0.012], [0.218, 0.172, 0.178, 0, 0.008], [0.15, 0.226, 0.233, 0, 0.003], [0.08, 0.2415, 0.248, 0, 0], [0.03, 0.2415, 0.248, 0, 0]]), low = (a) => 0.05 - 0.016 * (1 - Math.cos(a)) / 2;
    colors.forEach((c, i) => { const a = i * PI / 3; carve(b, at, [0.268, low, 16], [a, a + PI / 3, 10], (y, q) => -0.004 * Math.abs(Math.cos(q * 3)) ** 14, (y, q) => 1 - 0.45 * Math.abs(Math.cos(q * 3)) ** 30, c, { uv: [2, 2], bias: 1.3, m: tilt }); });
    seam(b, turn(-PI, PI, 60, (a) => at(low(a), a, 0)), 0.0052, black, { m: tilt, centre: V(0, 0.05, 0) }); ball(b, 0, 0.268, 0.014, 0.017, 0.01, 0.017, black, { m: tilt });
    for (const [y, color] of [[0, black], [-0.006, 0x232327]]) carve(gl, (t, a, out) => { const p = at(0.052, a, 0.002), k = dome(a / 1.12); return p.add(V(Math.sin(a) * 0.012 * t, -0.052 * t * (0.35 + 0.65 * Math.sin(a) ** 2) - 0.02 * Math.sin(a) ** 2 + y, -0.125 * t * k)); }, [0, 1, 6], [-1.1, 1.1, 30], 0, (t) => 0.9 + t * 0.35, color, { m: tilt, mid: () => V(0, -0.4, 0) });
    seam(gl, turn(-1.1, 1.1, 40, (a) => { const p = at(0.052, a, 0.002); return p.add(V(Math.sin(a) * 0.012, -0.052 * (0.35 + 0.65 * Math.sin(a) ** 2) - 0.02 * Math.sin(a) ** 2 - 0.003, -0.125 * dome(a / 1.12))); }), 0.0056, black, { m: tilt });
    for (const s of LR) { // muffs, with a band round the back
      const o = V(s * 0.226, -0.052, 0.014); ball(f.on('head', 'hair'), o.x, o.y, o.z, 0.044, 0.076, 0.066, ink(0x2a55b4), { seg: 24, uv: [5, 1], shade: (t, a) => (1.15 - t * 0.35) * (0.9 + 0.12 * Math.sin(a * 7 + t * 22)) });
      knob(gl, V(s * 0.262, -0.052, 0.014), V(s, 0, 0), [[0, 0.03], [0.007, 0.03], [0.009, 0.026], [0.009, 0.001]], black, { seg: 18 });
    }
    rail(gl, -0.045, (a) => 0.034 + 0.006 * Math.sin(a) ** 2, 1.75, TAU - 1.75, 0.0095, black, { flat: 0.5 });
  } };

  MATS.lens = () => { const m = MATS.visor(); m.opacity = 0.14; return m; };
  P.extra.whiteout = { main: 0x18181b, cut(f) {
    const b = f.on('head', 'gloss'), col = ink(0x18181b), EYE = 0.37, W = 0.262, at = (s, u, k = 1) => { const c = Math.cos(u), n = Math.sin(u), q = Math.sign(c) * Math.abs(c) ** 0.62; return on(-0.008 + (n > 0 ? 0.017 * n ** 0.4 : -0.071 * (-n) ** 0.88) * k, s * (EYE + q * W * k), 0.0235); };
    for (const s of LR) {
      seam(b, turn(0, TAU, 40, (u) => at(s, u)), 0.0052, col, { seg: 6, centre: on(-0.035, s * EYE, 0) });
      seam(b, turn(EYE - W * 1.02, EYE + W * 1.08, 14, (q) => on(0.0085, s * q, 0.0245)), 0.0088, col, { seg: 6 }); // flat along the top
      carve(f.on('head', 'lens'), (t, u) => at(s, u, t), [0.02, 0.97, 4], [0, TAU, 24], 0, (t, u) => 1 + 2 * hill((Math.sin(u + 0.8) * t - 0.45) / 0.12), 0x7f9fc4, { mid: () => V(0, 0, 0) });
      rail(b, (a) => 0.004 - (Math.abs(a) - 0.6) * 0.02, (a) => 0.0235 - (Math.abs(a) - 0.6) * 0.004, s * 0.62, s * 1.66, 0.0062, col, { flat: 0.6 });
    }
    seam(b, turn(-0.13, 0.13, 8, (a) => on(-0.008 + 0.008 * Math.cos(a * 11), a, 0.026)), 0.0058, col);
  } };
  face('whiteout', { iris: 0x4f8fd8, dark: 0x153055, h: 48, tilt: 1, droop: 4, size: 32, white: '#e8eaee', lash: 11, socket: 'rgba(36,34,64,.42)', frown: -4, bold: true, mouth: [-20, 13, 13, 38], under(g) { // the cold does that
    for (const s of LR) glow(g, 256 + s * 138, 292, 62, 0xd23f58, 0.5); g.save(); g.scale(1, 0.72); glow(g, 256, 366, 52, 0xd23f58, 0.5); g.restore();
  } });

  P.neck.whiteout = { main: 0xe8e8ea, swatch: 0x27518f, collar: 0.16, cut(f) {
    const { B, dyed } = K, m = dyed ? 'stripe' : 'frost', col = dyed ? ink(0xe8e8ea) : 0xffffff, k = B.neck ** 0.6, c = f.on('chest', m);
    for (const [y, r, w, d] of [[0.424, 0.106, 0.045, 0.08], [0.472, 0.092, 0.04, -0.1]]) tube(c, turn(0, TAU, 24, (a) => V(Math.sin(a) * r * k, y - Math.cos(a) * d * 0.22 + Math.sin(a * 3) * 0.005, 0.006 - Math.cos(a) * r * k)), (t) => w * (1 + 0.07 * Math.sin(t * 38)), { seg: 10, flat: 0.8, color: col, uv: [2, 13], centre: V(0, y, 0), shade: (t) => 0.88 + 0.14 * Math.sin(t * 38) });
    const z = -Math.max(0, front(0.24) - 0.127), t = hang(f, 'tail', 0.41, -0.1 + z, 'chest'), n = f.on('tail', m); // one end, with a fringe
    ribbon(n, [[0.045, 0.01, 0], [0.066, -0.075, -0.048], [0.074, -0.16, -0.052], [0.07, -0.265, -0.046]], 0.05, col, 1); ball(n, 0.05, 0.004, -0.018, 0.045, 0.034, 0.036, col, { uv: [2, 1] });
    for (let i = 0; i < 9; i++) { const q = 0.07 + (i - 4) * 0.0112; seam(t, [V(q, -0.262, -0.046), V(q + 0.002, -0.285, -0.048), V(q + (i % 2 ? 0.004 : -0.003), -0.308, -0.046)], (e) => 0.0045 * (1 - e * 0.4), i % 2 ? SNOW : dyed ? col : 0x27518f, { seg: 4 }); }
  } };

  P.top.whiteout = { main: SNOW, cut(f) {
    const { B, x } = K, col = ink(SNOW), rib = ink(0xb3b7bf), g = trunk(f, col, 0.019);
    loft(f.on('chest', 'scrawl'), layer(g, 0.0035, 0.355, -0.05), { seg: 18, a0: 0.98, a1: -0.98, box: 2.1, uv: [1, 1] }); // this way round, so it can be read
    collar(f, rib, 0.424, 0.034, 0.067);
    if (x.coat) return;
    sleeves(f, col, 0.013, { cuff: rib }); hem(f, col, g, -0.13, 0.008);
    loft(f.on('chest'), [[-0.115, 0.008], [-0.123, 0.02], [-0.156, 0.02], [-0.163, 0.01]].map(([y, q]) => { const [, w, d] = outlineAt(torso(g), -0.06); return [y, w + q, d + q]; }), { color: rib, seg: 90, sub: 2, box: 2.1, shade: (t, a) => 0.72 + 0.36 * Math.abs(Math.sin(a * 24)) });
    for (const [n, s] of SIDES) for (const y of [-0.155, -0.185]) cuff(f, `arm${n}`, y, y - 0.018, 0.003, { color: ink(COBALT), sub: 1 });
  } };

  P.arms.whiteout = { main: COBALT, cut(f) {
    const { x, B } = K, col = ink(COBALT), R = rng(8); x.glove = col;
    for (const [n] of SIDES) {
      cuff(f, `elbow${n}`, -0.15, -0.222, 0.012, { color: col, uv: [2, 1], wrinkle: { n: 6, amp: 0.02 } }); cuff(f, `elbow${n}`, -0.19, -0.202, 0.0155, { mat: 'gloss', color: 0x17171a, sub: 1, uv: [0, 0] });
      fluff(f.on(`elbow${n}`, 'hair'), outlineAt(fore(x.puff), -0.142, 0.013), 0.017, R);
      slab(f.on(`hand${n}`, 'gloss'), 0.012, 0.05, 0.034, 0.006, 0x17171a, (n === 'L' ? -1 : 1) * 0.034 * B.hand, 0.006, 0.0);
    }
  } };

  P.legs.whiteout = { main: SNOW, thick: 0.024, cut(f) {
    const { x } = K, col = ink(SNOW), side = ink(COBALT);
    waist(f, col, { band: 0x1b1b1f }); belt(f, -0.045, 0x1b1b1f, 0, 0.018);
    const quilt = (t) => (1.02 - 0.26 * Math.abs(Math.cos(t * 17)) ** 10) * (1 - t * 0.14);
    pants(f, col, 1, { knee: 0.017, hem: 0.0, thigh: { wrinkle: { n: 17, amp: 0.02 }, shade: quilt }, shin: { wrinkle: { n: 17, amp: 0.022, f: (t) => 0.4 + t }, shade: (t) => quilt(t) * (1 - 0.3 * t * t) } });
    const leg = around(x.leg), shin = around(x.knee);
    for (const [n, s] of SIDES) {
      const l = f.on(`leg${n}`), k = f.on(`knee${n}`), o = s * PI / 2;
      carve(l, leg, [-0.02, -0.42, 12], [o - 0.24, o + 0.24, 6], x.tails ? 0.0035 : 0.0065, 1, side, { uv: [1, 4] }); carve(k, shin, [0.03, x.tall ? x.tall + 0.024 : -0.34, 10], [o - 0.26, o + 0.26, 6], 0.0065, 1, side, { uv: [1, 4] });
      if (s < 0) for (const [y, q] of [[0.004, 0.085], [-0.028, -0.066]]) carve(k, shin, [(a) => y + a * q, (a) => y - 0.034 + a * q, 3], [-0.8, 0.8, 14], 0.0075, 1, 0x17171a); // mended with tape
    }
  } };

  // Each has a face, and neither of them made it
  P.feet.whiteout = { main: SNOW, tall: -0.17, cut(f) {
    const { x } = K, col = ink(SNOW), R = rng(3);
    shoes(f, col, { top: -0.2, wide: 1.12, thick: 0.036, sole: 0x3b4a63, box: 2.35, tread: true, more(b, shin, s, over) {
      ball(b, 0, -0.03, -0.108, 0.075, 0.044, 0.075, col, { seg: 18, uv: [2, 1] });
      const P0 = (px, py) => { const u = px / 0.075, v = (py + 0.03) / 0.044; return V(px, py, -0.108 - 0.075 * Math.sqrt(Math.max(0, 1 - u * u - v * v)) - 0.002); };
      for (const q of LR) for (const r of LR) seam(b, [P0(q * 0.03 - 0.0085, -0.018 - r * 0.0085), P0(q * 0.03, -0.018), P0(q * 0.03 + 0.0085, -0.018 + r * 0.0085)], 0.0026, 0x141417);
      const n = P0(0, -0.032); ball(b, n.x, n.y, n.z, 0.0068, 0.005, 0.004, 0xc8586e, { seg: 8 }); seam(b, [P0(-0.012, -0.041), P0(-0.004, -0.046), P0(0.004, -0.041), P0(0.012, -0.046)], 0.0018, 0x141417);
      laces(b, 3, ink(COBALT), [0.0, -0.088], [0.046, -0.062], 0.03);
      if (x.wide) return;
      loft(shin, [[-0.27, 0.066 + over, 0.073 + over, 0, 0.004], [-0.275, 0.071 + over, 0.078 + over, 0, 0.004], [-0.295, 0.071 + over, 0.078 + over, 0, 0.004], [-0.3, 0.066 + over, 0.073 + over, 0, 0.004]], { color: ink(COBALT), seg: 18, sub: 1 });
      for (const [y, w] of [[-0.19, 0.0245], [-0.226, 0.022]]) fluff(f.on(s < 0 ? 'kneeL' : 'kneeR', 'hair'), [y, 0.066 + over, 0.072 + over, 0, 0.005], w, R);
    } });
  } };

  // It throws snowballs. Hard
  P.gear.whiteout = { main: 0x10404f, cut(f) {
    const { x, B } = K, c = f.on('chest'), gl = f.on('chest', 'gloss'), tubeC = ink(0x10404f), rim = ink(0x2787b8), core = ink(0x2450b0), back = outlineAt(torso(0), 0.2, x.bulk), z = back[2] + back[4] + 0.088, R = rng(6);
    const dir = V(-0.62, 0.78, 0).normalize(), side = V(0.78, 0.62, 0).normalize(), up = V(0, 0, 1), o = V(0.0, 0.14, z), at = (l, q = 0, h = 0) => o.clone().addScaledVector(dir, l).addScaledVector(side, q).addScaledVector(up, h), part = (l, rings, color, e) => knob(gl, at(l), dir, rings, color, { seg: 22, ...e });
    part(-0.3, [[0, 0.04], [0, 0.063], [0.3, 0.063], [0.302, 0.066], [0.312, 0.066], [0.314, 0.063], [0.6, 0.063], [0.6, 0.04]], tubeC);
    for (const [l, s] of [[-0.34, 1], [0.275, -1]]) { part(l, [[0, 0.046], [0, 0.083], [0.012, 0.09], [0.053, 0.09], [0.065, 0.083], [0.065, 0.05]], rim, { seg: 12 }); const m = l + (s > 0 ? -0.022 : 0.03); part(m, [[0, 0.036], [0, 0.05], [0.057, 0.05], [0.057, 0.036], [0, 0.036]], core, { seg: 6 }); part(s > 0 ? m + 0.03 : m + 0.027, [[0, 0.04], [0.001, 0.001]], 0x08080a, { seg: 6 }); }
    for (let i = 0; i < 26; i++) { const l = R() < 0.5 ? -0.31 : 0.31, a = R() * TAU, r = 0.086 + R() * 0.006, p = at(l + (R() - 0.5) * 0.06, Math.cos(a) * r, Math.sin(a) * r), k = 0.007 + R() * 0.012; ball(c, p.x, p.y, p.z, k, k * 0.7, k, 0xe4e8ee, { seg: 7 }); } // frozen on
    for (const s of LR) seam(gl, [at(-0.17, s * 0.03, 0.055), at(-0.17, s * 0.034, 0.088), at(-0.13, s * 0.036, 0.094), at(0.16, s * 0.036, 0.094), at(0.21, s * 0.04, 0.11), at(0.25, s * 0.042, 0.15)], 0.0062, rim); // a rack of them
    for (const [l, r] of [[-0.1, 0.032], [-0.038, 0.034], [0.03, 0.036], [0.098, 0.033], [0.165, 0.037]]) { const p = at(l, (R() - 0.5) * 0.008, 0.088 + r * 0.72); ball(c, p.x, p.y, p.z, r, r, r, 0xdfe3ea, { seg: 14, uv: [2, 2], shade: (t) => 1.08 - t * 0.25 }); }
    for (let i = 0; i < 6; i++) { const p = at(-0.06 + i * 0.002, -0.068 - i * 0.0155, 0.0); ball(gl, p.x, p.y, p.z, 0.0165, 0.0165, 0.0165, i % 2 ? core : ink(0x1f3f9c), { seg: 10 }); }
    const s = x.build === 'f' ? 0.95 : 1, w = B.shoulder / 0.196, zf = (y) => -front(y) - 0.006; // and a strap to carry it by
    ribbon(c, [[-0.1 * w, 0.4, 0.075], [-0.108 * w, 0.412, 0.0], [-0.1 * w, 0.37, -0.08 - x.bulk * 0.8], [-0.06, 0.28, zf(0.28)], [0.01, 0.17, zf(0.17)], [0.085 * s, 0.07, zf(0.07) * 0.93], [0.145 * s + x.bulk * 0.6, -0.005, -0.045]], 0.0185, 0x1b1d24, 1);
    const p = V(0.01, 0.17, zf(0.17) - 0.004); slab(gl, 0.044, 0.05, 0.01, 0.004, rim, p.x, p.y, p.z, 0, 0, 0.62);
  } };

  Object.assign(K, { smooth, dome, hill, around, body, inside, carve, drop, torn, seam, turn, claw, stud, place, chain, inner, open, lapels, fluff }); // for nocturne.js
})();

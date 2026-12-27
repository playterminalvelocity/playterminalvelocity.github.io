// The two bodies, and what goes on them below the head. Every piece is generated here and cut to whoever puts it
// on, so any of them can be worn together. Faces, hair and headwear are in heads.js, names and colours in looks.js.
(() => {
  const { PI, clamp, mix, rng, canvas, patch, ringAt, surface, trim, loft, tube, ball, slab, both, flat, MATS, Fig } = TV.Figures.kit;
  const SIDES = [['L', -1], ['R', 1]], TAU = 2 * PI;
  let T, B, x, dye = null, main = 0; // B: the body being dressed. x: what else it has on. dye, main: the colour of the piece being made
  const V = (a, b, c) => new T.Vector3(a, b, c);

  // ---------- Bodies ----------
  // Both stand on the same bones, so everybody moves alike, takes up the same space and is hit in the same places.
  // chest: heights are above 1.0. [height, half width, half depth, forward or back, how much loose cloth adds to each]
  const BUILDS = {
    f: {
      shoulder: 0.168, arm: 0.94, leg: 0.985, neck: 0.93, hand: 1.06,
      chest: [[-0.17, 0.104, 0.093, 0, 0, 0], [-0.13, 0.147, 0.115, 0, 0.6, 0.6], [-0.06, 0.139, 0.108, 0, 1, 1], [0.05, 0.119, 0.095, 0, 1, 1], [0.17, 0.14, 0.115, -0.008, 0.8, 0.8], [0.27, 0.159, 0.11, -0.003, 0.5, 0.6], [0.34, 0.157, 0.096, 0.004, 0.3, 0.4], [0.385, 0.12, 0.08, 0.008, 0, 0], [0.42, 0.078, 0.064, 0.008, 0, 0], [0.455, 0.053, 0.052, 0.008, 0, 0]],
    },
    m: {
      shoulder: 0.196, arm: 1.12, leg: 1.03, neck: 1.16, hand: 1.2,
      chest: [[-0.17, 0.1, 0.09, 0, 0, 0], [-0.13, 0.143, 0.113, 0, 0.6, 0.6], [-0.06, 0.143, 0.11, 0, 1, 1], [0.05, 0.143, 0.106, 0, 1, 1], [0.17, 0.167, 0.12, -0.005, 0.8, 0.8], [0.27, 0.189, 0.12, -0.002, 0.5, 0.6], [0.34, 0.187, 0.107, 0.004, 0.3, 0.4], [0.385, 0.146, 0.09, 0.008, 0, 0], [0.42, 0.096, 0.074, 0.008, 0, 0], [0.455, 0.067, 0.063, 0.008, 0, 0]],
    },
  };
  // The outline that belts, collars and hems below are drawn for. fit() cuts them to the body wearing them.
  const PATTERN = [[-0.17, 0.1, 0.09], [-0.13, 0.142, 0.112], [-0.06, 0.138, 0.108], [0.05, 0.128, 0.1], [0.17, 0.148, 0.112], [0.27, 0.168, 0.112], [0.34, 0.166, 0.1], [0.385, 0.128, 0.084], [0.42, 0.084, 0.068], [0.455, 0.058, 0.056]];

  // The outline at any height of something made of rings
  function outlineAt(R, y, grow = 0) {
    const up = R[R.length - 1][0] > R[0][0];
    let i = 0;
    while (i < R.length - 2 && (up ? y > R[i + 1][0] : y < R[i + 1][0])) i++;
    const r = ringAt(R, i + clamp((y - R[i][0]) / (R[i + 1][0] - R[i][0]), 0, 1));
    return [y, r[1] + grow, r[2] + grow, r[3], r[4]];
  }
  const torso = (g) => B.chest.map(([y, w, d, z, k, q]) => [y, w + g * k, d + g * q, 0, z]); // the chest in a top g loose
  const layer = (g, grow, top, low, n = 6) => Array.from({ length: n + 1 }, (_, i) => outlineAt(torso(g), mix(top, low, i / n), grow)); // another layer over that, from one height to another
  const fit = (rings) => rings.map(([y, w, d, sx = 0, z = 0]) => { const a = outlineAt(torso(0), y), p = outlineAt(PATTERN, y), k = a[1] / p[1]; return [y, w * k, d * a[2] / p[2], sx * k, z]; });
  const chestAt = (px, y, grow, back) => { // on the front or back of it, so far from the middle
    const r = outlineAt(torso(0), y, grow), a = Math.asin(Math.min(1, (Math.abs(px) / r[1]) ** 1.05));
    return surface(r, { box: 2.1 }, 0, Math.sign(px) * (back ? PI - a : a)).p;
  };
  const shell = (y) => (x.shell ? x.shell(y) : outlineAt(torso(0), y, x.bulk)); // the outline of all they have on. A coat that keeps a shape of its own brings x.shell
  const front = (y) => { const r = shell(y); return r[2] - r[4]; }; // how far their front sticks out, clothes included

  // Colours are given as the piece comes. Dyed, each keeps its lightness next to the main one.
  const light = (h) => (h >> 16 & 255) * 0.3 + (h >> 8 & 255) * 0.59 + (h & 255) * 0.11 + 4;
  function ink(h) {
    if (dye === null) return h;
    const k = light(h) / light(main);
    return [16, 8, 0].reduce((a, s) => a | clamp(Math.round((dye >> s & 255) * k), 0, 255) << s, 0);
  }

  // Sleeves in rings, by height on their joints. p: how puffy
  const upper = (s, p) => [[0.052, 0.004, 0.004, -s * 0.034], [0.044, 0.032, 0.042, -s * 0.026], [0.016, 0.054, 0.062, -s * 0.008], [-0.05, 0.054, 0.06], [-0.14, 0.046, 0.051], [-0.24, 0.041, 0.045], [-0.29, 0.039, 0.042], [-0.315, 0.026, 0.028], [-0.324, 0.003, 0.003]]
    .map(([y, w, d, q = 0], i) => { const g = p * [0, 0, 0.65, 1, 1, 1, 1, 0.3, 0][i]; return [y, w * B.arm + g, d * B.arm + g, q, 0]; });
  const fore = (p) => [[0.05, 0.003, 0.003], [0.04, 0.026, 0.028], [0.012, 0.042, 0.045], [-0.07, 0.042, 0.046], [-0.15, 0.038, 0.041], [-0.2, 0.037, 0.04], [-0.216, 0.034, 0.036]]
    .map(([y, w, d], i) => { const g = p * [0, 0, 1, 1.1, 1.5, 1.8, 0.6][i]; return [y, w * B.arm + g, d * B.arm + g, 0, 0]; });
  // Round a sleeve or trouser leg, between two heights on one of its joints
  const cuff = (f, joint, y0, y1, grow, o) => { const R = x[joint.slice(0, -1)] || (joint.startsWith('arm') ? upper(joint.endsWith('L') ? -1 : 1, x.puff) : fore(x.puff)), at = (y, g) => outlineAt(R, y, g), e = Math.min(0.012, (y0 - y1) * 0.3); loft(f.on(joint, o.mat), [at(y0, grow * 0.4), at(y0 - e, grow), at(y1 + e, grow), at(y1, grow * 0.4)], { seg: 18, ...o }); };

  function sleeves(f, color, puff, o = {}) {
    if (x.sleeve !== null) return; // whatever is worn over this has them already
    x.sleeve = color; x.puff = puff; x.bare = !!o.bare;
    const plain = o.bare ? { uv: [0, 0] } : null;
    for (const [n, s] of SIDES) { // the shoulder rolls into the chest, sleeves crease at the elbow and gather at the wrist
      loft(f.on(`arm${n}`, o.mat), upper(s, puff), { color, seg: 16, sub: 4, wrinkle: plain ? null : { n: 34, amp: 0.05, at: s, f: (t) => t ** 1.6 }, ...plain, ...o.arm });
      loft(f.on(`elbow${n}`, o.mat), fore(puff), { color, seg: 16, sub: 5, wrinkle: plain ? null : { n: 44, amp: 0.055, at: s * 2, f: (t) => 0.35 + Math.abs(t - 0.4) * 1.3 }, shade: (t) => 1 - t * 0.1, ...plain, ...o.fore });
      ball(f.on('chest', o.mat), s * (B.shoulder - 0.052), 0.325, 0.002, 0.08 * B.arm ** 0.5, 0.06, 0.066 + (o.pad || 0), color, plain || { uv: [2, 2] });
      if (plain || o.cuff === null) continue;
      const k = B.arm, p = puff * 0.35;
      loft(f.on(`elbow${n}`), [[-0.208, 0.034 * k, 0.036 * k], [-0.212, 0.036 * k + p, 0.038 * k + p], [-0.236, 0.035 * k + p, 0.037 * k + p], [-0.24, 0.027 * k, 0.029 * k]], { color: o.cuff || color, seg: 32, sub: 2, shade: (t, a) => 0.75 + 0.3 * Math.abs(Math.sin(a * 8)) }); // ribbed
    }
  }
  // The body of a top. It comes out slimmer under a jacket. tuck: gathered in at the waist, so the bottoms go over it
  function trunk(f, color, loose, o = {}) {
    const g = x.coat ? Math.min(loose, 0.005) : loose, R = torso(g);
    if (o.tuck) R.forEach((r, i) => { const k = [0, -0.6, -1, 0.35][i]; if (k) { r[1] += g * k; r[2] += g * k; } });
    loft(f.on('chest', o.mat), R, { color, seg: 26, sub: 4, box: 2.1, wrinkle: { n: 26, amp: 0.022, f: (t) => 0.25 + (1 - t) ** 2 * 1.1 }, shade: (t, a) => (0.8 + t * 0.26) * (1 - 0.3 * Math.exp(-(((Math.abs(a) - 1.57) / 0.4) ** 2)) * (t > 0.3 ? 1 : 0.4)), ...o }); // darker under the arms
    if (!x.coat) x.bulk = g;
    x.under = g;
    return g;
  }
  const collar = (f, color, y, h, r, o = {}) => loft(f.on('chest'), [[y, r + 0.004, r + 0.003, 0, 0.008], [y + 0.006, r + 0.009, r + 0.008, 0, 0.008], [y + h - 0.006, r + 0.006, r + 0.006, 0, 0.007], [y + h, r, r, 0, 0.007]].map(([a, w, d, q, z]) => [a, w * B.neck, d * B.neck, q, z]), { color, seg: 40, sub: 2, shade: (t, a) => 0.78 + 0.25 * Math.abs(Math.sin(a * 14)), ...o });
  // The bottom edge of a top worn loose over the trousers
  function hem(f, color, g, low, flare = 0, o = {}) {
    const [, w, d] = outlineAt(torso(g), -0.06), e = (y, k) => [y, w + k, d + k];
    x.loose = true;
    loft(f.on('chest', o.mat), [e(-0.03, 0.001), e(-0.08, 0.008 + flare * 0.4), e(low + 0.008, 0.013 + flare), e(low, 0.008 + flare)], { color, seg: 26, sub: 4, box: 2.1, wrinkle: { n: 10, amp: 0.02 }, ...o });
  }

  // ---------- Below the waist ----------
  // Trousers. w: 0 is skin tight and 1 is loose. knee, hem: how much wider still, further down
  function pants(f, color, w, o = {}) {
    const k = o.knee || 0, h = o.hem || 0, j = B.leg, m = (t) => mix(k, h, t), tight = w < 0.15, end = o.end || -0.4, tuck = x.tall && !x.wide;
    // The thigh is rounded off, for when the knee is bent double. Kept, for whatever goes round them.
    x.leg = [[0.042, 0.004, 0.004], [0.03, 0.04 * j, 0.05 * j], [-0.01, 0.066 * j, 0.08 * j], [-0.06, 0.08 * j + k * 0.12, 0.094 * j + k * 0.12], [-0.14, 0.081 * j + w * 0.01 + k * 0.38, 0.094 * j + w * 0.008 + k * 0.38], [-0.28, 0.07 * j + w * 0.014 + k * 0.78, 0.077 * j + w * 0.014 + k * 0.78], [-0.4, 0.06 * j + w * 0.015 + k, 0.064 * j + w * 0.016 + k], [-0.445 - k * 0.1, 0.05 + k * 0.9, 0.052 + k * 0.9], [-0.466 - k * 0.3, 0.032 + k * 0.6, 0.034 + k * 0.6], [-0.474 - k * 0.5, 0.003, 0.003]];
    x.knee = [[0.064 + k * 0.5, 0.003, 0.003], [0.056 + k * 0.4, 0.034 + k * 0.6, 0.036 + k * 0.6], [0.034, 0.053 * j + w * 0.006 + k * 0.95, 0.056 * j + w * 0.006 + k * 0.95], [0, 0.06 * j + w * 0.012 + k, 0.064 * j + w * 0.012 + k], [-0.1, 0.06 * j + w * 0.012 + m(0.25), 0.07 * j + w * 0.01 + m(0.25), 0, 0.012], [-0.24, 0.048 * j + w * 0.02 + m(0.6), 0.054 * j + w * 0.02 + m(0.6), 0, 0.008], [end, 0.042 * j + w * 0.032 + h, 0.046 * j + w * 0.034 + h]];
    if (tuck) { // into the boots, bunched up over the edge
      const top = x.tall, r = outlineAt(x.knee, top + 0.024);
      x.knee = [...x.knee.filter((q) => q[0] > top + 0.032), r, [top + 0.006, Math.min(r[1], 0.066), Math.min(r[2], 0.072), 0, Math.min(r[4], 0.005)], [top - 0.02, 0.049 * j, 0.052 * j, 0, 0.004], [-0.37, 0.044 * j, 0.049 * j]];
    }
    for (const [n, s] of SIDES) {
      loft(f.on(`leg${n}`, o.mat), x.leg, { color, sub: 4, seg: 16, shade: (t) => 1 - t * 0.12, wrinkle: tight ? null : { n: 34, amp: 0.035, at: s, f: (t) => 0.3 + (t - 0.45) ** 2 * 3 }, ...o.thigh });
      loft(f.on(`knee${n}`, o.mat), x.knee, { color, sub: 5, seg: 16, wrinkle: tight ? null : { n: 40, amp: 0.05, at: -s, f: (t) => 0.25 + t ** 2 }, ...o.shin });
    }
  }
  const bind = (g) => { x.knee = x.knee.map((r) => [r[0], r[1] + g, r[2] + g, ...r.slice(3)]); }; // something goes round the shins, that shoes have to fit over
  // Over the hips, up to the waistband. A long top covers it.
  function waist(f, color, o = {}) {
    loft(f.on('chest', o.mat), layer(0, 0.0085, -0.05, -0.172, 5), { color, seg: 24, box: 2.1, wrinkle: { n: 9, amp: 0.012 }, shade: (t) => 1.02 - t * 0.12, ...o });
    loft(f.on('chest', o.mat), [outlineAt(torso(0), -0.026, 0.004), outlineAt(torso(0), -0.03, 0.011), outlineAt(torso(0), -0.056, 0.012), outlineAt(torso(0), -0.06, 0.008)], { color: o.band || color, seg: 40, sub: 2, box: 2.1, shade: (t, a) => (o.elastic ? 0.72 + 0.34 * Math.abs(Math.sin(a * 18)) : 1.12) });
  }
  function belt(f, y, color, metal, grow = 0.016, o = {}) {
    if (x.buttoned) grow = Math.min(grow, 0.008);
    const at = (h, g) => outlineAt(torso(0), h, g), c = f.on('chest', 'gloss');
    loft(c, [at(y + 0.02, grow - 0.007), at(y + 0.016, grow), at(y - 0.016, grow), at(y - 0.02, grow - 0.007)], { color, seg: 28, sub: 1, box: 2.1, uv: [0, 0] });
    if (!metal || x.buttoned) return;
    const z = -(at(y, grow)[2] - at(y, 0)[4]) - 0.003, w = o.w || 0.045;
    slab(c, w, 0.038, 0.01, 0.004, metal, 0, y, z); slab(c, w * 0.6, 0.02, 0.012, 0.003, 0x141416, 0, y, z - 0.001); slab(c, 0.006, 0.024, 0.014, 0.002, metal, w * 0.1, y, z - 0.001);
  }

  // Shoes. A shaft on the shin, then ankle, instep and toe on a joint of their own. They all stand at the same height.
  //   top: how far up the shin they reach, point: how pointed, sole: its colour and how thick, heel: a raised one, cap: toe cap
  function shoes(f, color, o = {}) {
    const p = o.point || 0, k = o.wide || 1, need = Math.max(...[[o.top - 0.01, 0.064], [-0.2, 0.063], [-0.3, 0.062], [-0.36, 0.058]].map(([y, r]) => (y < o.top ? outlineAt(x.knee, y)[1] + 0.003 - r : 0)), 0);
    const under = x.wide || (o.top <= -0.3 && need > 0.005), over = under ? 0 : Math.min(need, 0.022); // trousers go inside tall boots, and over ankle boots unless they are slim
    const thick = o.thick || 0.022, box = o.box || 2.2 - p * 0.6;
    for (const [n, s] of SIDES) {
      const shin = f.on(`knee${n}`, o.mat), foot = f.on(`foot${n}`, o.mat), up = { color, seg: 18, uv: o.mat ? [0, 0] : [2, 2], ...o.up };
      if (o.top !== undefined && !under) loft(shin, [[o.top, 0.064 + over, 0.07 + over, 0, 0.006], [Math.min(o.top - 0.03, -0.3), 0.062 + over, 0.067 + over, 0, 0.004], [-0.365, 0.058 + over, 0.068 + over * 0.8, 0, -0.002], [-0.41, 0.048, 0.054, 0, 0]], { box: 2.2, shade: (t) => 0.85 + t * 0.2, wrinkle: { n: 11, amp: 0.02 }, ...up });
      const y = -0.1 + thick, q = p * 0.014;
      loft(foot, o.low ? [[0.05, 0.036, 0.042, 0, 0], [0.04, 0.056, 0.064, 0, 0], [0.018, 0.062 * k, 0.08, 0, -0.01], [-0.018, 0.067 * k, 0.112, 0, -0.035], [y + 0.01, 0.07 * k, 0.131 + q, 0, -0.05 - q], [y - 0.006, 0.069 * k, 0.133 + q, 0, -0.052 - q]]
        : [[0.07, 0.03, 0.036, 0, 0], [0.05, 0.052 + over, 0.062 + over * 0.8, 0, 0], [0.025, 0.058 + over, 0.072 + over * 0.8, 0, -0.006], [-0.015, 0.062 * k, 0.102 + q * 0.5, 0, -0.03 - q * 0.5], [Math.max(-0.052, y + 0.012), 0.067 * k, 0.128 + q, 0, -0.05 - q], [y - 0.004, 0.068 * k, 0.134 + q, 0, -0.053 - q]], { box, shade: (t) => 1 + t * 0.2, wrinkle: { n: 9, amp: 0.02 }, ...up });
      const col = o.sole || 0x08080a, tread = o.tread ? { fold: { n: 20, amp: 0.035, pow: 0.01 }, seg: 80 } : { seg: 20 };
      if (o.heel) { // daylight under the arch
        loft(foot, [[y, 0.068, 0.134 + q, 0, -0.053 - q], [y - 0.007, 0.069, 0.136 + q, 0, -0.054 - q], [y - 0.01, 0.06, 0.12 + q, 0, -0.054 - q]], { color: col, seg: 20, sub: 1, box, uv: [0, 0] });
        loft(foot, [[y, 0.062, 0.08 + q, 0, -0.112 - q], [-0.099, 0.06, 0.076 + q, 0, -0.112 - q], [-0.1, 0.004, 0.004, 0, -0.112]], { color: col, seg: 18, sub: 1, box, uv: [0, 0] });
        slab(foot, 0.076, 0.1 + y, 0.06, 0.006, col, 0, (y - 0.1) / 2, 0.047);
      } else loft(foot, [[y + 0.004, 0.072 * k, 0.138 + q, 0, -0.053 - q], [y - 0.006, 0.075 * k, 0.142 + q, 0, -0.054 - q], [-0.094, 0.075 * k, 0.142 + q, 0, -0.054 - q], [-0.099, 0.071 * k, 0.137 + q, 0, -0.053 - q], [-0.1, 0.004, 0.004, 0, -0.053]], { color: col, sub: 1, box, uv: [0, 0], ...tread });
      if (o.more) o.more(foot, shin, s, over, n);
    }
  }
  // Laces up the front of a foot, from the toe end to the ankle
  const laces = (b, n, color, from = [-0.015, -0.118], to = [0.052, -0.066], w = 0.03) => { for (let i = 0; i < n; i++) { const k = i / (n - 1), y = mix(from[0], to[0], k), z = mix(from[1], to[1], k); tube(b, [V(-w, y - 0.004, z + 0.012), V(-w * 0.5, y + 0.003, z - 0.002), V(w * 0.5, y + 0.003, z - 0.002), V(w, y - 0.004, z + 0.012)], () => 0.0042, { seg: 5, color, uv: [0, 0], normal: V(0, 1, 0) }); } };
  const strap = (b, y, r, color, metal, s, o = {}) => { // round a boot, with a buckle on the outside
    loft(b, [[y + 0.013, r + 0.001, r + 0.006, 0, 0.005], [y + 0.009, r + 0.005, r + 0.01, 0, 0.005], [y - 0.009, r + 0.005, r + 0.01, 0, 0.005], [y - 0.013, r + 0.001, r + 0.006, 0, 0.005]], { color, seg: 18, sub: 1, uv: [0, 0], ...o });
    if (metal) slab(b, 0.03, 0.032, 0.012, 0.004, metal, s * r * 0.72, y, -r * 0.8, 0, -s * 0.75);
  };

  // ---------- Hands ----------
  // Closed round a grip that runs along Y, fingers wrapping across the front (-Z)
  function fist(b, m, color, k = 1, palm = color) {
    T = window.THREE;
    const at = (q, y, z) => V(q * k, y * k, z * k);
    ball(b, 0.014 * k, 0, 0.012 * k, 0.026 * k, 0.041 * k, 0.03 * k, palm, { m });
    for (let i = 0; i < 4; i++) {
      const y = 0.028 - i * 0.0185, r = [0.0098, 0.0104, 0.01, 0.0088][i] * k;
      tube(b, [at(0.036, y, 0.008), at(0.034, y - 0.001, -0.02), at(0.014, y - 0.002, -0.037), at(-0.012, y - 0.003, -0.034), at(-0.025, y - 0.003, -0.014), at(-0.02, y - 0.003, 0.004)], (t) => r * (t > 0.9 ? 0.55 : 1.05 - t * 0.15), { seg: 6, color, uv: [0, 0], m, normal: V(0, 1, 0) });
    }
    tube(b, [at(0.012, 0.016, 0.034), at(-0.012, 0.028, 0.026), at(-0.026, 0.034, 0.004), at(-0.026, 0.034, -0.02)], (t) => (t > 0.9 ? 0.006 : 0.0118 - t * 0.002) * k, { seg: 6, color, uv: [0, 0], m, normal: V(0, 1, 0) });
  }

  // An open one with its fingers spread, as when someone is thrown off balance, or dances. They point down the arm (-Y), the thumb
  // is in front (-Z) and the back of it outwards. side: -1 for the left hand, 1 for the right
  function spread(b, side, color, k = 1, palm = color) {
    const at = (q, y, z) => V(side * q * k, y * k, z * k), finger = (pts, r) => { const last = pts.length - 1; tube(b, pts, (t) => { const i = Math.round(t * last); return r * k * (i === last ? 0.1 : i === last - 1 ? 0.72 : 1.06 - t * 0.22); }, { seg: 7, color, uv: [0, 0], normal: V(1, 0, 0) }); };
    loft(b, [[0.014, 0.017, 0.019, 0], [-0.012, 0.0175, 0.025, 0.001], [-0.045, 0.0165, 0.035, 0], [-0.075, 0.0135, 0.036, -0.001], [-0.09, 0.009, 0.031, -0.001], [-0.097, 0.001, 0.018, -0.001]].map(([y, w, d, z]) => [y * k, w * k, d * k, 0, z * k]), { color: palm, seg: 14, sub: 2, box: 2.3, uv: [0, 0] });
    for (let i = 0; i < 4; i++) {
      const out = [-0.3, -0.09, 0.12, 0.36][i], long = [0.076, 0.086, 0.079, 0.061][i], pts = [];
      let q = 0.001, y = -0.076 - [0.004, 0.008, 0.005, -0.002][i], z = -0.0275 + i * 0.0182, curl = [0.02, 0.08, 0.1, 0.06][i];
      for (const step of [0, 0.3, 0.27, 0.25, 0.15, 0.03]) { q -= Math.sin(curl) * long * step; y -= Math.cos(curl) * Math.cos(out) * long * step; z += Math.cos(curl) * Math.sin(out) * long * step; curl += 0.17; pts.push(at(q, y, z)); }
      finger(pts, [0.0098, 0.0104, 0.01, 0.0088][i]);
    }
    finger([at(-0.003, -0.008, -0.01), at(-0.007, -0.026, -0.037), at(-0.009, -0.041, -0.059), at(-0.012, -0.054, -0.076), at(-0.0145, -0.062, -0.088), at(-0.015, -0.064, -0.091)], 0.0124);
  }

  // ---------- Bits and pieces ----------
  // Cloth hanging from the waist or neck, on its own joint so it can stream behind
  const hang = (f, name, y, z = 0, parent = 'rig') => { f.joint(name, parent, 0, y, z); return f.on(name); };
  // The tails of a coat, let out for a skirt or thick trousers under them
  const room = (R) => { const k = x.skirt ? 0.03 : x.wide ? 0.026 : x.thick; return R.map(([y, w, d, ...r]) => { const g = k * clamp((0.03 - y) / 0.12, 0, 1); return [y, w + g * 0.8, d + g, ...r]; }); };
  // A loop round the neck: [height, radius, thickness, how far the front drops]
  const loop = (b, [y, r, w, drop], color, k = 1) => tube(b, Array.from({ length: 21 }, (_, i) => { const a = i / 20 * TAU; return V(Math.sin(a) * r * k, y - Math.cos(a) * drop * 0.22 + Math.sin(a * 3) * 0.006, 0.006 - Math.cos(a) * r * k); }), (t) => w * (1 + 0.1 * Math.sin(t * 40)), { seg: 8, flat: 0.8, color, uv: [2, 5], centre: V(0, y, 0), shade: (t) => 0.85 + 0.2 * Math.sin(t * 40) });
  const scarf = (f, color, k = 1) => { for (const l of [[0.425, 0.104, 0.043, 0.1], [0.475, 0.09, 0.04, -0.12]]) loop(f.on('chest'), l, color, k * B.neck ** 0.6); };
  const ribbon = (b, pts, w, color, tip = 0.8) => tube(b, pts.map((p) => V(...p)), (t) => w * (1 - (1 - tip) * t), { seg: 6, flat: 0.17, color, uv: [1, 4], centre: V(0, pts[0][1], 0), shade: (t) => 1.05 - 0.25 * Math.sin(t * 9) ** 2 }); // flat strip of cloth
  const ring = (b, at, r, w, color, side, up) => tube(b, Array.from({ length: 17 }, (_, i) => { const a = i / 16 * TAU; return at.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r); }), () => w, { seg: 6, color, uv: [0, 0], centre: at });
  const spike = (b, at, out, len, r, color) => tube(b, [at, at.clone().addScaledVector(out, len * 0.5), at.clone().addScaledVector(out, len)], (t) => r * (1 - t) + 0.0004, { seg: 7, color, uv: [0, 0], normal: Math.abs(out.y) > 0.8 ? V(1, 0, 0) : V(0, 1, 0) });
  function feathers(b, at, out, n, R, color, size = 1) {
    for (let i = 0; i < n; i++) {
      const p = at.clone().add(V((R() - 0.5) * 0.03, (R() - 0.5) * 0.04, (R() - 0.5) * 0.03)), d = out.clone().add(V((R() - 0.5) * 1.3, (R() - 0.6) * 0.9, (R() - 0.5) * 1.1)).normalize(), pts = [];
      for (let k = 0; k <= 3; k++) { pts.push(p.clone()); d.y -= 0.22; d.normalize(); p.addScaledVector(d, (0.018 + R() * 0.012) * size); }
      tube(b, pts, (t) => 0.0125 * size * (1 - t ** 1.5) + 0.0005, { seg: 4, flat: 0.35, color, uv: [1, 1], normal: out, shade: (t) => (0.5 + t * 0.62) * (0.85 + R() * 0.25) });
    }
  }

  // ---------- Prints ----------
  const print = (key, w, h, draw) => { MATS[key] = () => flat(TV.Figures.cloth({ ...both(), map: canvas(w, h, draw), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); };
  const pattern = (key, size, draw) => { MATS[key] = () => { const m = TV.Figures.cloth({ ...both(), map: canvas(size, size, draw, true) }); m.userData.own = true; return m; }; };
  pattern('plaid', 128, (g) => {
    g.fillStyle = '#4b515b'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(14,16,20,.6)';
    for (const p of [0, 64]) { g.fillRect(p + 10, 0, 20, 128); g.fillRect(0, p + 10, 128, 20); }
    g.fillStyle = 'rgba(190,196,208,.4)';
    for (const p of [0, 64]) { g.fillRect(p + 46, 0, 3, 128); g.fillRect(0, p + 46, 128, 3); }
  });
  pattern('stripe', 128, (g) => { // knitted, one dark band and one light
    const R = rng(21);
    g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#1d1d20'; g.fillRect(0, 0, 128, 62);
    for (let y = 0; y < 128; y += 4) for (let q = 0; q < 128; q += 4) { g.fillStyle = `rgba(0,0,0,${R() * 0.16 + ((q / 4 + y / 4) % 2 ? 0.12 : 0)})`; g.fillRect(q, y, 4, 4); }
  });
  print('ribs', 256, 320, (g) => {
    g.strokeStyle = g.fillStyle = '#e4e2dc'; g.lineCap = 'round';
    g.lineWidth = 9; g.beginPath(); g.moveTo(128, 34); g.lineTo(128, 196); g.stroke();
    g.lineWidth = 8;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128, 36); g.quadraticCurveTo(128 + s * 40, 20, 128 + s * 86, 40); g.stroke(); }
    for (let i = 0; i < 7; i++) {
      const y = 56 + i * 23, span = 84 - Math.abs(i - 3) * 6;
      g.lineWidth = 8 - i * 0.5;
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128, y); g.bezierCurveTo(128 + s * span * 0.6, y - 16, 128 + s * span, y - 4, 128 + s * (span - 14), y + 24); g.stroke(); }
    }
    for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(128, 218 + i * 18, 9, 6, 0, 0, 7); g.fill(); }
  });
  print('channel', 256, 256, (g) => { // an old television tuned to nothing
    const R = rng(77);
    g.strokeStyle = g.fillStyle = '#dcdad4'; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(92, 26); g.lineTo(126, 62); g.lineTo(172, 14); g.stroke();
    g.beginPath(); g.roundRect(38, 62, 180, 126, 16); g.stroke();
    g.save(); g.beginPath(); g.roundRect(54, 77, 116, 96, 14); g.clip();
    for (let y = 76; y < 174; y += 4) for (let q = 54; q < 170; q += 4) if (R() < 0.62) { g.globalAlpha = 0.35 + R() * 0.65; g.fillRect(q + (y > 112 && y < 124 ? 9 : 0), y, 4, 4); }
    g.globalAlpha = 1; g.fillStyle = 'rgba(20,20,22,.92)'; g.fillRect(54, 128, 116, 14); g.restore();
    g.fillStyle = '#dcdad4';
    for (const y of [92, 116]) { g.beginPath(); g.arc(195, y, 8, 0, 7); g.fill(); }
    for (let i = 0; i < 4; i++) g.fillRect(186, 140 + i * 9, 18, 4);
    g.fillRect(70, 190, 10, 10); g.fillRect(176, 190, 10, 10);
    g.font = '700 27px "Chakra Petch", Consolas, monospace'; g.textAlign = 'center'; g.fillText('TERMINAL', 128, 232);
    g.globalCompositeOperation = 'destination-out'; // cracked and washed out
    for (let i = 0; i < 420; i++) { g.globalAlpha = R() * 0.8; g.fillRect(R() * 256, R() * 256, 1 + R() * 5, 1 + R() * 2); }
  });

  // ---------- Tops ----------
  const TOP = {
    // An oversized tee, faded and cracked, over striped sleeves
    static: { main: 0x4a494f, cut(f) {
      const g = trunk(f, ink(0x4a494f), 0.021), c = f.on('chest');
      loft(f.on('chest', 'channel'), layer(g, 0.0035, 0.315, 0.02), { seg: 14, a0: 0.8, a1: -0.8, box: 2.1, uv: [1, 1] }); // this way round, so it can be read
      collar(f, ink(0x3c3b41), 0.395, 0.03, 0.062);
      if (x.coat) return;
      sleeves(f, 0xffffff, 0.002, { mat: 'stripe', cuff: 0x1b1b1e, arm: { uv: [1, 4] }, fore: { uv: [1, 4] } }); x.sleeve = 0x3a3a40;
      hem(f, ink(0x4a494f), g, -0.17, 0.012);
      for (const [n, s] of SIDES) {
        const R = [[0.056, 0.006, 0.006, -s * 0.036], [0.047, 0.042, 0.052, -s * 0.026], [0.015, 0.07, 0.077, -s * 0.008], [-0.06, 0.078, 0.082], [-0.125, 0.087, 0.09], [-0.142, 0.086, 0.089]].map(([y, w, d, q]) => [y, w * B.arm, d * B.arm, q]);
        loft(f.on(`arm${n}`), R, { color: ink(0x4a494f), seg: 18, sub: 4, wrinkle: { n: 14, amp: 0.035, at: s } });
        loft(f.on(`arm${n}`), [[-0.141, 0.085 * B.arm, 0.088 * B.arm], [-0.12, 0.05 * B.arm, 0.055 * B.arm]], { color: 0x101012, seg: 18, sub: 1 }); // inside of the sleeve
      }
    } },
    // Skin-tight, high at the neck, with flat seams
    slip: { main: 0x272b31, cut(f) {
      trunk(f, ink(0x272b31), 0, { wrinkle: { n: 20, amp: 0.008 } });
      const R = layer(0, 0.0008, 0.36, -0.13);
      for (const a of [0.55, 1.15, 2.3]) for (const s of [-1, 1]) trim(f.on('chest'), R, { box: 2.1 }, (t) => s * (a + Math.sin(t * 3) * 0.12), 0.0024, ink(0x59616c));
      collar(f, ink(0x272b31), 0.4, 0.13, 0.048, { shade: () => 0.95 });
      if (!x.coat) for (const y of [0.09, 0.05]) for (const s of [-1, 1]) loft(f.on('chest'), layer(0, 0.0012, y, y - 0.02, 1), { a0: s * 0.12, a1: s * 0.42, seg: 5, sub: 1, color: ink(0x353b43), box: 2.1 });
      sleeves(f, ink(0x272b31), 0.0005, { cuff: null });
      for (const [n, s] of SIDES) if (!x.coat) trim(f.on(`arm${n}`), upper(s, 0.001).slice(2, 7), {}, s * 1.5, 0.0024, ink(0x59616c));
    } },
    // Bone cotton with a cascade of ruffles and full sleeves
    vesper: { main: 0xb4ab9e, collar: 0.12, cut(f) {
      trunk(f, ink(0xb4ab9e), 0.014, { tuck: true });
      const c = f.on('chest');
      collar(f, ink(0xb4ab9e), 0.405, 0.085, 0.052, { shade: (t, a) => 0.8 + 0.2 * Math.abs(Math.sin(a * 9)) });
      collar(f, 0x17161a, 0.44, 0.022, 0.056, { shade: () => 1 });
      if (!x.closed) for (let i = 0; i < 5; i++) { const y = 0.375 - i * 0.062, z = -front(y - 0.04) + 0.012; loft(c, [[y, 0.013, 0.008, 0, z + 0.008], [y - 0.03, 0.036 - i * 0.002, 0.018, 0, z], [y - 0.068, 0.05 - i * 0.004, 0.026, 0, z]], { color: ink(0xc4bcb0), a0: -1.7, a1: 1.7, seg: 36, fold: { n: 9, amp: 0.2, pow: 0.7 } }); }
      sleeves(f, ink(0xb4ab9e), 0.017, { cuff: 0x17161a });
      for (const [n] of SIDES) loft(f.on(`elbow${n}`), [[-0.228, 0.034 * B.arm, 0.034 * B.arm], [-0.245, 0.05 * B.arm, 0.05 * B.arm], [-0.268, 0.062 * B.arm, 0.062 * B.arm]], { color: ink(0xc4bcb0), seg: 60, fold: { n: 11, amp: 0.12, pow: 0.6 } }); // frills over the hands
    } },
    // Ribbed, faded, no sleeves
    road: { main: 0x8d8a85, cut(f) {
      trunk(f, x.skin, 0, { uv: [0, 0], wrinkle: null, shade: (t) => 0.86 + t * 0.14 });
      const c = f.on('chest'), rib = { box: 2.1, seg: 104, shade: (t, a) => 0.74 + 0.3 * Math.abs(Math.sin(a * 26)) };
      const NECKLINE = [[0, 0.292], [0.34, 0.302], [0.58, 0.372], [0.92, 0.38], [1.2, 0.29], [1.57, 0.262], [1.95, 0.285], [2.25, 0.378], [2.55, 0.38], [2.85, 0.345], [PI, 0.338]]; // low at the front, high over the shoulders, cut away under the arms
      const top = (a) => { const q = Math.abs(a), i = Math.max(1, NECKLINE.findIndex((p) => q <= p[0] + 1e-6)), [p, r] = [NECKLINE[i - 1], NECKLINE[i]], k = clamp((q - p[0]) / (r[0] - p[0]), 0, 1); return mix(p[1], r[1], k * k * (3 - 2 * k)); };
      const P = [], mid = [], shades = [], seg = rib.seg, rows = 14, edge = [];
      for (let r = 0; r <= rows; r++) {
        mid.push(V(0, mix(0.3, -0.13, r / rows), 0));
        for (let i = 0; i <= seg; i++) { const a = -PI + TAU * i / seg, p = surface(outlineAt(torso(0), mix(top(a), -0.13, r / rows), 0.005), { box: 2.1 }, 0, a).p; P.push(p); shades.push(rib.shade(0, a)); if (!r) edge.push(p.clone()); }
      }
      patch(c, P, mid, seg, rows, true, shades, { color: ink(0x8d8a85), uv: [5, 4] });
      tube(c, edge, () => 0.0042, { seg: 5, color: ink(0x5f5d59), uv: [0, 0], centre: V(0, 0.25, 0) });
      for (const s of [-1, 1]) { const w = s * B.shoulder * 0.46; tube(c, [...[0.27, 0.305, 0.34, 0.375].map((y) => chestAt(w, y, 0.0055)), V(w, B.neck > 1 ? 0.428 : 0.41, 0.004), ...[0.375, 0.34, 0.305, 0.27].map((y) => chestAt(w, y, 0.0055, true))], () => 0.0245, { seg: 8, flat: 0.16, color: ink(0x8d8a85), uv: [1, 6], centre: V(w * 0.6, 0.31, 0.004) }); }
      sleeves(f, x.skin, 0, { bare: true });
    } },
    blank: { main: 0x74757c, cut(f) {
      const g = trunk(f, ink(0x74757c), 0.009);
      collar(f, ink(0x5b5c62), 0.398, 0.03, 0.058);
      if (x.coat) return;
      hem(f, ink(0x74757c), g, -0.152, 0.002);
      sleeves(f, ink(0x74757c), 0.006, { cuff: ink(0x5b5c62) });
    } },
    // Too big, too old, and coming apart at the bottom
    knit: { main: 0x9a2434, cut(f) {
      const g = trunk(f, ink(0x9a2434), 0.02, { mat: 'stripe', uv: [3, 5] }), c = f.on('chest'), R = rng(12);
      loft(c, [[0.385, 0.1 * B.neck, 0.078], [0.4, 0.106 * B.neck, 0.086], [0.42, 0.088 * B.neck, 0.076], [0.424, 0.076 * B.neck, 0.066]].map((r) => [...r, 0, 0.008]), { color: ink(0x6d1825), seg: 60, shade: (t, a) => 0.7 + 0.36 * Math.abs(Math.sin(a * 16)) });
      if (x.coat) return;
      hem(f, ink(0x9a2434), g, -0.16, 0.006, { mat: 'stripe', uv: [3, 1.6] });
      const [, w, d] = outlineAt(torso(g), -0.06);
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + R() * 0.15, l = 0.014 + R() * 0.04, p = [Math.sin(a) * (w + 0.013), 0, -Math.cos(a) * (d + 0.013)]; tube(c, [V(p[0], -0.152, p[2]), V(p[0] * 1.02, -0.156 - l * 0.6, p[2] * 1.02), V(p[0] * (1 + (R() - 0.5) * 0.06), -0.158 - l, p[2] * 1.02)], (t) => 0.0032 * (1.1 - t), { seg: 4, color: R() < 0.5 ? ink(0x9a2434) : 0x1d1d20, uv: [0, 0] }); }
      sleeves(f, ink(0x9a2434), 0.014, { mat: 'stripe', cuff: null, arm: { uv: [2, 4] }, fore: { uv: [2, 3] } }); x.sleeve = ink(0x6d1825);
      for (const [n] of SIDES) loft(f.on(`elbow${n}`), [[-0.2, 0.045 * B.arm + 0.006, 0.048 * B.arm + 0.006], [-0.232, 0.046 * B.arm + 0.004, 0.049 * B.arm + 0.004], [-0.262, 0.044 * B.arm, 0.047 * B.arm], [-0.266, 0.036 * B.arm, 0.04 * B.arm]], { color: ink(0x6d1825), seg: 48, shade: (t, a) => 0.7 + 0.36 * Math.abs(Math.sin(a * 12)) }); // down over the hands
    } },
    stray: { main: 0x2c2b2c, collar: 0.15, cut(f) {
      const g = trunk(f, ink(0x2c2b2c), 0.018), c = f.on('chest');
      sleeves(f, ink(0x2c2b2c), 0.013);
      if (!x.high) loft(c, fit([[0.36, 0.13, 0.05, 0, 0.1], [0.4, 0.15, 0.075, 0, 0.115], [0.46, 0.13, 0.07, 0, 0.12], [0.49, 0.07, 0.03, 0, 0.115]]), { color: ink(0x272627), seg: 16, wrinkle: { n: 9, amp: 0.05 } }); // hood lying on the back
      if (x.coat) { collar(f, ink(0x272627), 0.395, 0.05, 0.066, { shade: () => 1 }); return; }
      loft(c, fit([[-0.03, 0.15, 0.121], [-0.07, 0.166, 0.138], [-0.1, 0.17, 0.142], [-0.118, 0.158, 0.13]]), { color: ink(0x2c2b2c), seg: 24, sub: 4, wrinkle: { n: 12, amp: 0.03 } }); // bags over the hem
      loft(c, fit([[-0.105, 0.16, 0.13], [-0.113, 0.17, 0.141], [-0.146, 0.172, 0.144], [-0.152, 0.162, 0.134]]), { color: ink(0x252425), seg: 96, shade: (t, a) => 0.65 + 0.45 * Math.abs(Math.sin(a * 24)) }); // ribbed hem
      const pocket = layer(g, 0.007, 0.06, -0.06);
      loft(c, pocket, { a0: -0.72, a1: 0.72, color: ink(0x353436), seg: 14 });
      for (const s of [-1, 1]) {
        const at = (y, k = 0.008) => -front(y) - k;
        trim(c, pocket, {}, s * 0.72, 0.0035, ink(0x1a191a));
        ribbon(c, [[s * 0.034, 0.36, at(0.36, 0.022)], [s * 0.04, 0.29, at(0.29)], [s * 0.037, 0.21, at(0.21)], [s * 0.041, 0.15, at(0.15)]], 0.0055, 0xa79c8e, 1); // drawstrings
        ball(c, s * 0.041, 0.145, at(0.15), 0.006, 0.011, 0.006, 0x8f9096);
        trim(c, layer(g, 0.001, 0.33, -0.06), {}, s * 1.57, 0.003, ink(0x1c1b1c)); // side seams
      }
    } },
    marrow: { main: 0x232223, cut(f) {
      const g = trunk(f, ink(0x232223), 0.004);
      loft(f.on('chest', 'ribs'), layer(g, 0.0035, 0.4, -0.08), { seg: 14, a0: -0.62, a1: 0.62, box: 2.1, uv: [1, 1] });
      collar(f, ink(0x1a191b), 0.4, 0.028, 0.056);
      if (x.coat) return;
      hem(f, ink(0x232223), g, -0.135, 0);
      sleeves(f, ink(0x2b2a2b), 0.004, { cuff: ink(0x1a191b) });
    } },
    // Bound tight round the middle, crossed over at the neck
    hush: { main: 0x343534, cut(f) {
      const g = trunk(f, ink(0x343534), 0.008), c = f.on('chest'), R = rng(4);
      collar(f, ink(0x2a2b2a), 0.4, 0.09, 0.053, { shade: (t) => 0.8 + 0.3 * Math.abs(Math.sin(t * 7)) });
      if (!x.closed) { const w = layer(g, x.coat ? 0.003 : 0.006, 0.4, 0.1), e = (t) => 0.1 - t * 0.75; loft(c, w, { a0: e, a1: () => 1.35, seg: 12, box: 2.1, color: ink(0x3f413f), wrinkle: { n: 14, amp: 0.02 } }); trim(c, w, { box: 2.1 }, e, x.coat ? 0.003 : 0.0045, ink(0x1d1e1d)); }
      for (let i = 0; i < 6; i++) { const y = 0.13 - i * 0.038, k = (R() - 0.5) * 0.06, r = outlineAt(torso(g), y, x.coat ? 0.001 : 0.006); tube(c, Array.from({ length: 33 }, (_, q) => { const a = q / 32 * TAU; return surface([y + Math.sin(a + i * 2) * k * 0.5, r[1], r[2], 0, r[4]], { box: 2.1 }, 0, a).p; }), () => 0.023, { seg: 6, flat: 0.2, color: ink(i % 2 ? 0x55564f : 0x4b4c46), uv: [1, 10], centre: V(0, y, 0) }); }
      if (x.coat) return;
      hem(f, ink(0x343534), g, -0.158, 0.01);
      sleeves(f, ink(0x343534), 0.011);
    } },
    kestrel: { main: 0x262526, cut(f) {
      trunk(f, ink(0x262526), 0.001, { wrinkle: { n: 22, amp: 0.012 } });
      const c = f.on('chest'), R = layer(0.001, 0.0015, 0.36, -0.13);
      collar(f, ink(0x262526), 0.4, 0.1, 0.05, { shade: () => 1 }); collar(f, 0x8a1424, 0.492, 0.012, 0.05, { shade: () => 1 });
      for (const s of [-1, 1]) { trim(c, R, { box: 2.1 }, (t) => s * (0.75 - Math.sin(t * PI) * 0.42), 0.0032, 0x8a1424); trim(c, R, { box: 2.1 }, s * 1.62, 0.003, ink(0x151415)); }
      if (!x.coat) loft(c, layer(0.001, 0.005, 0.12, -0.02), { color: ink(0x333133), seg: 26, sub: 3, box: 2.1, uv: [0, 0], shade: (t) => 0.7 + 0.4 * Math.abs(Math.sin(t * 13)) });
      sleeves(f, ink(0x262526), 0.003);
    } },
  };

  // ---------- Jackets ----------
  // The body of one: from the neck down to low, open by the angle `gap` either side of the middle
  function jacket(f, color, grow, gap, low, o = {}) {
    const R = layer(0.006, grow, 0.41, low);
    loft(f.on('chest', o.mat), R, { seg: 32, sub: 4, a0: gap, a1: TAU - gap, color, box: 2.1, wrinkle: { n: 26, amp: 0.022, f: (t) => 0.3 + t * t }, ...o });
    x.bulk = Math.max(x.bulk, 0.006 + grow);
    return R;
  }
  const COAT = {
    // Cropped, quilted, and shiny as a bin bag
    static: { main: 0x6d717b, collar: 0.19, cut(f) {
      const m = 'gloss', c = f.on('chest', m), R = [], col = ink(0x6d717b), at = (y, g) => outlineAt(torso(0.006), y, g);
      for (let i = 0; i < 5; i++) { const y = 0.405 - i * 0.088, k = i ? 1 : 0.7; R.push(at(y, 0.016), at(y - 0.022, 0.04 * k), at(y - 0.062, 0.043 * k)); }
      R.push(at(-0.036, 0.016));
      loft(c, R, { color: col, seg: 34, sub: 3, box: 2.1, a0: 0.34, a1: TAU - 0.34, wrinkle: { n: 5, amp: 0.012 }, uv: [0, 0], shade: (t) => 0.72 + 0.34 * Math.sin(((t * 15) % 3) / 3 * PI) });
      loft(f.on('chest'), [at(-0.03, 0.018), at(-0.036, 0.026), at(-0.074, 0.026), at(-0.08, 0.016)], { color: 0x1c1c20, seg: 80, a0: 0.32, a1: TAU - 0.32, box: 2.1, shade: (t, a) => 0.7 + 0.4 * Math.abs(Math.sin(a * 20)) });
      for (const s of [-1, 1]) { trim(c, R, { box: 2.1 }, s * 0.34, 0.006, 0x1a1a1d); trim(c, R, { box: 2.1 }, s * 0.31, 0.0035, 0xa9acb5); }
      for (const [y, r, w] of [[0.43, 0.118, 0.04], [0.487, 0.108, 0.036]]) tube(c, Array.from({ length: 21 }, (_, i) => { const a = 0.42 + i / 20 * (TAU - 0.84); return V(Math.sin(a) * r * B.neck ** 0.7, y - Math.cos(a) * 0.012, 0.008 - Math.cos(a) * r); }), (t) => w * Math.min(1, 0.3 + Math.sin(t * PI) * 3), { seg: 10, flat: 0.85, color: col, uv: [0, 0], centre: V(0, y, 0), shade: (t) => 0.86 + 0.18 * Math.sin(t * 50) });
      x.sleeve = col; x.puff = 0.03; x.bulk = 0.046;
      const bulge = (rows, k) => rows.flatMap(([y, h, r]) => [[y, r * B.arm - 0.012, r * B.arm - 0.01], [y - h * 0.3, (r + k) * B.arm, (r + k) * B.arm + 0.003], [y - h * 0.7, (r + k) * B.arm, (r + k) * B.arm + 0.003]]), puffy = { color: col, seg: 18, sub: 3, uv: [0, 0], wrinkle: { n: 4, amp: 0.015 } };
      for (const [n, s] of SIDES) {
        loft(f.on(`arm${n}`, m), [[0.07, 0.006, 0.006, -s * 0.035], [0.055, 0.05, 0.06, -s * 0.02], ...bulge([[0.03, 0.09, 0.078], [-0.06, 0.09, 0.077], [-0.15, 0.09, 0.072], [-0.24, 0.075, 0.066]], 0.009), [-0.318, 0.05, 0.05], [-0.34, 0.004, 0.004]], puffy);
        loft(f.on(`elbow${n}`, m), [[0.062, 0.004, 0.004], [0.045, 0.05, 0.052], ...bulge([[0.02, 0.08, 0.07], [-0.06, 0.08, 0.067], [-0.14, 0.07, 0.062]], 0.007), [-0.212, 0.042 * B.arm, 0.044 * B.arm]], puffy);
        loft(f.on(`elbow${n}`), [[-0.2, 0.038 * B.arm, 0.04 * B.arm], [-0.205, 0.043 * B.arm, 0.045 * B.arm], [-0.236, 0.041 * B.arm, 0.043 * B.arm], [-0.24, 0.03 * B.arm, 0.032 * B.arm]], { color: 0x1c1c20, seg: 32, sub: 2, shade: (t, a) => 0.7 + 0.35 * Math.abs(Math.sin(a * 8)) });
        ball(c, s * (B.shoulder - 0.045), 0.33, 0.002, 0.09 * B.arm ** 0.5, 0.07, 0.085, col, { uv: [0, 0] });
      }
    } },
    // A storm shell: funnel collar up to the chin, one zip slanting across, tabs flying behind
    slip: { main: 0x4a525d, collar: 0.16, high: true, closed: true, tails: true, cut(f) {
      const col = ink(0x4a525d), dark = ink(0x1d2025), c = f.on('chest'), R = jacket(f, col, 0.02, 0, -0.1, { wrinkle: { n: 16, amp: 0.02, f: (t) => 0.25 + t * t } }), glow = f.on('chest', `glow-${x.edge}`);
      const at = (y, g) => outlineAt(torso(0.006), y, g), zip = (t) => -0.42 + t * 0.62;
      loft(c, [at(-0.092, 0.018), at(-0.098, 0.026), at(-0.122, 0.026), at(-0.128, 0.017)], { color: dark, seg: 28, sub: 2, box: 2.1 });
      const neck = [[0.385, 0.13, 0.1, 0, 0.006], [0.42, 0.116, 0.108, 0, 0.004], [0.48, 0.115, 0.118, 0, 0], [0.535, 0.122, 0.126, 0, -0.004], [0.55, 0.12, 0.124, 0, -0.004], [0.545, 0.108, 0.112, 0, -0.003], [0.46, 0.09, 0.09, 0, 0]].map((r) => [r[0], r[1] * B.neck ** 0.5, ...r.slice(2)]); // over the top and down inside
      loft(c, neck, { color: col, seg: 28, sub: 3, shade: (t) => (t > 0.72 ? 0.5 : 1.05 - t * 0.1), wrinkle: { n: 7, amp: 0.012 } });
      loft(c, layer(0.006, 0.0225, 0.4, 0.2), { a0: 1.0, a1: TAU - 1.0, seg: 22, box: 2.1, color: dark }); // yoke over the shoulders
      loft(c, R.map((r) => [r[0], r[1] + 0.003, r[2] + 0.003, 0, r[4]]), { a0: (t) => zip(t) - 0.09, a1: (t) => zip(t) + 0.05, seg: 4, box: 2.1, color: dark }); // storm flap
      trim(c, R, { box: 2.1 }, (t) => zip(t) + 0.055, 0.0036, 0x8c1a26, 0.004);
      for (const s of [-1, 1]) { trim(c, layer(0.006, 0.0205, 0.33, -0.09), { box: 2.1 }, s * 1.75, 0.0028, dark); trim(c, layer(0.006, 0.0205, 0.2, -0.09), { box: 2.1 }, (t) => s * (1.0 + t * 0.35), 0.0026, dark); }
      const p = surface(at(0.235, 0.0245), { box: 2.1 }, 0, 0.62).p; slab(glow, 0.036, 0.007, 0.004, 0.001, 0xffffff, p.x, p.y, p.z, 0, -0.55); // a lit tag
      sleeves(f, col, 0.012, { cuff: dark });
      for (const [n, s] of SIDES) { cuff(f, `elbow${n}`, -0.15, -0.2, 0.004, { color: dark }); slab(f.on(`elbow${n}`), 0.012, 0.022, 0.04, 0.004, 0x8c1a26, s * (0.05 * B.arm + 0.02), -0.176, 0); }
      const t = hang(f, 'coat', 0.885); // straps and a short tail from the back of the hem
      loft(t, room([[0.01, 0.168, 0.138], [-0.06, 0.18, 0.152], [-0.14, 0.188, 0.164], [-0.15, 0.186, 0.162]]), { a0: PI - 1.05, a1: PI + 1.05, seg: 26, color: col, wrinkle: { n: 6, amp: 0.012 }, fold: { n: 5, amp: 0.03 } });
      for (const [a, l] of [[2.5, 0.3], [3.75, 0.38]]) { const e = x.skirt || x.wide ? 1.16 : 1, q = [Math.sin(a) * 0.17 * e, -Math.cos(a) * 0.15 * e]; ribbon(t, [[q[0], 0, q[1]], [q[0] * 1.08, -l * 0.35, q[1] * 1.18], [q[0] * 1.12, -l * 0.7, q[1] * 1.28], [q[0] * 1.16, -l, q[1] * 1.34]], 0.013, dark, 1); slab(t, 0.028, 0.03, 0.008, 0.002, 0x8c1a26, q[0] * 1.16, -l - 0.008, q[1] * 1.34, 0.1, Math.PI - a); }
    } },
    // Cut close, two rows of buttons, a collar like wings and tails to the knee
    vesper: { main: 0x232127, collar: 0.2, high: true, tails: true, cut(f) {
      const col = ink(0x232127), trimmed = 0xa89f92, c = f.on('chest'), R = jacket(f, col, 0.012, 0.02, -0.12, { a0: (t) => 0.62 - Math.min(1, t * 1.9) * 0.6 + Math.max(0, t - 0.72) * 1.5, a1: (t) => TAU - 0.62 + Math.min(1, t * 1.9) * 0.6 - Math.max(0, t - 0.72) * 1.5, wrinkle: { n: 14, amp: 0.012, f: (t) => 0.3 + t * t } });
      const edge = (t) => 0.62 - Math.min(1, t * 1.9) * 0.6 + Math.max(0, t - 0.72) * 1.5;
      for (const s of [-1, 1]) {
        trim(c, R, { box: 2.1 }, (t) => s * edge(t), 0.0034, trimmed);
        loft(c, layer(0.006, 0.017, 0.4, 0.17), { a0: (t) => s * mix(0.6, 0.06, t), a1: (t) => s * (mix(0.6, 0.06, t) + Math.sin(Math.min(1, t * 1.25) * PI) * 0.42), seg: 7, box: 2.1, color: ink(0x3a343f) }); // satin lapels
        for (let i = 0; i < 4; i++) { const q = surface(outlineAt(torso(0.006), 0.13 - i * 0.052, 0.015), { box: 2.1 }, 0, s * (0.3 - i * 0.02)).p; ball(f.on('chest', 'gloss'), q.x, q.y, q.z, 0.0085, 0.0085, 0.005, 0xb9b9c2, { seg: 8 }); }
        trim(c, layer(0.006, 0.0125, 0.34, -0.11), { box: 2.1 }, s * 1.62, 0.0026, ink(0x121115));
      }
      loft(c, [[0.375, 0.125, 0.092, 0, 0.008], [0.42, 0.108, 0.096, 0, 0.012], [0.49, 0.13, 0.126, 0, 0.018], [0.56, 0.165, 0.16, 0, 0.026]].map((r) => [r[0], r[1] * B.neck ** 0.7, ...r.slice(2)]), { a0: (t) => 0.75 + t * 0.35, a1: (t) => TAU - 0.75 - t * 0.35, seg: 30, sub: 4, color: col, shade: (t) => 0.95 + t * 0.15 });
      loft(c, [[0.4, 0.1, 0.086, 0, 0.012], [0.49, 0.124, 0.12, 0, 0.018], [0.557, 0.16, 0.155, 0, 0.026]].map((r) => [r[0], r[1] * B.neck ** 0.7, ...r.slice(2)]), { a0: (t) => 0.78 + t * 0.35, a1: (t) => TAU - 0.78 - t * 0.35, seg: 30, sub: 4, color: 0x5a2236 }); // lining
      sleeves(f, col, 0.004, { cuff: col });
      for (const [n, s] of SIDES) { cuff(f, `elbow${n}`, -0.13, -0.2, 0.01, { color: ink(0x3a343f) }); for (let i = 0; i < 3; i++) ball(f.on(`elbow${n}`, 'gloss'), s * (0.05 * B.arm + 0.006), -0.145 - i * 0.02, -0.012, 0.005, 0.0065, 0.0065, 0xb9b9c2, { seg: 8 }); }
      const t = hang(f, 'coat', 0.89), tail = room([[0.02, 0.158, 0.13], [-0.05, 0.176, 0.148], [-0.2, 0.196, 0.178], [-0.42, 0.226, 0.222], [-0.62, 0.244, 0.252]]);
      for (const s of [-1, 1]) {
        const half = { a0: (k) => PI + s * 0.015, a1: (k) => PI + s * (1.62 - k * 1.05 - Math.max(0, k - 0.85) * 2.4) };
        loft(t, tail, { ...half, seg: 14, sub: 6, color: col, fold: { n: 7, amp: 0.05 }, shade: (k) => 1 - k * 0.1 });
        loft(t, tail.map((r) => [r[0], r[1] - 0.006, r[2] - 0.006]), { ...half, seg: 14, sub: 6, color: 0x5a2236, fold: { n: 7, amp: 0.05 } });
        trim(t, tail, { fold: { n: 7, amp: 0.05 } }, half.a1, 0.003, trimmed);
      }
    } },
    // Cropped, belted leather with a crooked zip
    road: { main: 0x2b2627, collar: 0.15, cut(f) {
      const m = 'gloss', col = ink(0x2b2627), dark = ink(0x181516), c = f.on('chest', m), at = (y, g) => outlineAt(torso(0.006), y, g), steel = 0xa6a8b0, bone = 0xb3a792;
      const R = jacket(f, col, 0.019, 0.2, -0.055, { mat: m, uv: [0, 0], a0: (t) => 0.62 - t * 0.75, a1: (t) => TAU - 0.42 - t * 0.15 });
      trim(c, R, { box: 2.1 }, (t) => 0.62 - t * 0.75, 0.0045, steel); trim(c, R, { box: 2.1 }, (t) => -0.42 - t * 0.15, 0.0045, steel);
      loft(c, [at(-0.045, 0.014), at(-0.05, 0.026), at(-0.088, 0.026), at(-0.094, 0.014)], { color: dark, seg: 30, sub: 1, box: 2.1, uv: [0, 0] }); slab(c, 0.045, 0.034, 0.012, 0.004, steel, -0.05, -0.069, -(at(-0.069, 0.03)[2]), 0, 0.3);
      for (const s of [-1, 1]) loft(c, layer(0.006, 0.026, 0.395, 0.18), { a0: (t) => s * mix(0.5, 0.42, t), a1: (t) => s * (mix(0.5, 0.42, t) + Math.sin(Math.min(1, 0.25 + t * 0.85) * PI) * 0.62), seg: 8, box: 2.1, color: ink(0x363031), uv: [0, 0] }); // lapels
      loft(c, [[0.385, 0.128, 0.09, 0, 0.012], [0.43, 0.11, 0.094, 0, 0.014], [0.47, 0.12, 0.112, 0, 0.018], [0.44, 0.142, 0.13, 0, 0.02]].map((r) => [r[0], r[1] * B.neck ** 0.7, ...r.slice(2)]), { a0: 0.72, a1: TAU - 0.72, seg: 28, sub: 3, color: col, uv: [0, 0] }); // folded collar
      for (const [a, y0, y1] of [[0.95, 0.1, 0.03], [-1.0, 0.12, 0.05]]) trim(c, [at(y0, 0.021), at((y0 + y1) / 2, 0.021), at(y1, 0.021)], { box: 2.1 }, (t) => a + (a > 0 ? t : -t) * 0.12, 0.004, steel); // pocket zips
      loft(c, layer(0.006, 0.0215, 0.3, 0.1), { a0: PI - 0.75, a1: PI + 0.75, seg: 14, box: 2.1, color: dark, uv: [0, 0], shade: (t) => 0.8 + 0.3 * Math.abs(Math.sin(t * 12)) }); // quilting on the back
      sleeves(f, col, 0.007, { mat: m, cuff: dark, arm: { uv: [0, 0] }, fore: { uv: [0, 0] } });
      for (const [n, s] of SIDES) {
        cuff(f, `arm${n}`, 0.012, -0.085, 0.006, { mat: m, color: dark, uv: [0, 0], sub: 8, shade: (t) => 0.75 + 0.4 * Math.abs(Math.sin(t * 14)) }); // padded shoulders
        for (const y of [-0.125, -0.16]) cuff(f, `arm${n}`, y, y - 0.022, 0.003, { color: bone, seg: 16, sub: 1 });
        trim(f.on(`elbow${n}`, m), fore(0.0075).slice(3, 6), {}, s * 2.2, 0.0035, steel);
      }
    } },
    // Long, black, and open over whatever is under it. Feathers down the front and round the wrists.
    marrow: { main: 0x333234, tails: true, cut(f) {
      const c = f.on('chest'), R = rng(5), h = f.on('chest', 'hair');
      jacket(f, ink(0x333234), 0.016, 0.52, -0.125, { seg: 30, wrinkle: { n: 26, amp: 0.024, f: (t) => 0.3 + t * t } });
      for (const s of [-1, 1]) { // stitched front edges, buttons and side seams
        const edge = layer(0.006, 0.018, 0.3, -0.125);
        loft(c, edge, { seg: 4, a0: s * 0.5, a1: s * 0.76, color: ink(0x3d3b3e), box: 2.1 });
        trim(c, edge, { box: 2.1 }, s * 0.5, 0.004, ink(0x151415)); trim(c, layer(0.006, 0.016, 0.34, -0.12), { box: 2.1 }, s * 1.62, 0.003, ink(0x171617));
        for (let i = 0; i < 4; i++) { const q = surface(outlineAt(torso(0.006), 0.17 - i * 0.075, 0.021), { box: 2.1 }, 0, s * 0.63).p; ball(c, q.x, q.y, q.z, 0.008, 0.008, 0.005, 0xa9a9b2); }
        for (let i = 0; i < 14; i++) { const y = 0.39 - i * 0.034; feathers(h, V(s * (0.118 - i * 0.0012) * B.shoulder / 0.176, y, -front(y) + 0.006 - (i < 2 ? 0.012 : 0)), V(s * 0.5, -0.2, -0.8), 5, R, 0xbcb7ae, 1.15); }
      }
      sleeves(f, ink(0x2f2e30), 0.007);
      for (const [n] of SIDES) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; feathers(f.on(`elbow${n}`, 'hair'), V(Math.sin(a) * 0.045 * B.arm, -0.215, Math.cos(a) * 0.045 * B.arm), V(Math.sin(a), 0, Math.cos(a)), 3, R, 0x8f8b84, 0.9); }
      const t = hang(f, 'coat', 0.88);
      loft(t, room([[0, 0.17, 0.139], [-0.05, 0.183, 0.153], [-0.14, 0.194, 0.168], [-0.32, 0.228, 0.208], [-0.5, 0.27, 0.256]]), { seg: 72, sub: 5, a0: 0.42, a1: TAU - 0.42, color: ink(0x313032), fold: { n: 11, amp: 0.085, drift: 0.8 }, shade: (k, a) => (1 - k * 0.12) * (1 - 0.7 * k * Math.exp(-(((a - PI) / 0.05) ** 2))) });
      belt(f, -0.115, 0x161517, 0xb8b8c0, 0.028);
    } },
    // Wrapped across the front, belted, with a sling and pouches
    hush: { main: 0x343634, tails: true, closed: true, cut(f) {
      const c = f.on('chest'), t = hang(f, 'coat', 0.9), wrap = layer(0.006, 0.02, 0.4, -0.09), tails = room([[0.03, 0.162, 0.133], [-0.06, 0.182, 0.152], [-0.16, 0.2, 0.172], [-0.4, 0.246, 0.224], [-0.64, 0.284, 0.27]]), fold = { fold: { n: 12, amp: 0.08, drift: 0.9 } };
      jacket(f, ink(0x2f302f), 0.014, 0, -0.11);
      sleeves(f, ink(0x2f302f), 0.011);
      loft(t, tails, { ...fold, seg: 76, sub: 5, a0: 0.34, a1: TAU - 0.34, color: ink(0x343634), shade: (k) => 1 - k * 0.18 });
      for (const a of [0.34, TAU - 0.34]) trim(t, tails, fold, a, 0.0045, ink(0x1a1b1a));
      loft(c, wrap, { a0: -0.3, a1: 0.75, seg: 10, box: 2.1, color: ink(0x3a3c3a) }); trim(c, wrap, { box: 2.1 }, -0.3, 0.0035, ink(0x161716));
      loft(c, [[0.385, 0.126, 0.088, 0, 0.01], [0.43, 0.1, 0.086, 0, 0.012], [0.485, 0.094, 0.09, 0, 0.012], [0.49, 0.086, 0.083, 0, 0.012]].map((r) => [r[0], r[1] * B.neck ** 0.7, ...r.slice(2)]), { a0: 0.3, a1: TAU - 0.3, seg: 26, color: ink(0x3a3c3a) }); // standing collar
      for (let i = 0; i < 4; i++) { const q = surface(outlineAt(torso(0.006), 0.25 - i * 0.085, 0.024), { box: 2.1 }, 0, -0.18).p; ball(c, q.x, q.y, q.z, 0.0075, 0.0075, 0.005, 0x6f747a); }
      for (const s of [-1, 1]) trim(c, layer(0.006, 0.015, 0.3, -0.08), { box: 2.1 }, s * 1.62, 0.003, ink(0x191a19));
      belt(f, -0.1, 0x101011, 0, 0.03);
      const z = -front(-0.1);
      for (const s of [-1, 1]) slab(c, 0.055, 0.065, 0.035, 0.01, 0x2c2c2c, s * 0.09, -0.1, z - 0.01, 0, -s * 0.35); // pouches
      ribbon(c, [[0.15, 0.36, -0.1], [0.07, 0.22, -front(0.22) - 0.012], [-0.03, 0.08, -front(0.08) - 0.012], [-0.13, -0.06, -0.115]], 0.018, 0x3a3a3a, 1); // sling
    } },
    // Red piping, steel buckles, red lining. Tails to the calf.
    kestrel: { main: 0x343235, tails: true, cut(f) {
      const c = f.on('chest'), t = hang(f, 'coat', 0.88), R = jacket(f, ink(0x343235), 0.013, 0.3, -0.12);
      for (const s of [-1, 1]) { trim(c, R, { box: 2.1 }, s * 0.3, 0.0045, 0xa01527); trim(c, layer(0.006, 0.013, 0.34, -0.11), { box: 2.1 }, s * 1.62, 0.003, ink(0x171617)); }
      for (let i = 0; i < 4; i++) { const y = 0.24 - i * 0.075, z = -front(y) - 0.001; slab(c, 0.13, 0.014, 0.006, 0.002, 0x17161a, 0, y, z - 0.002); slab(f.on('chest', 'gloss'), 0.02, 0.022, 0.009, 0.002, 0xb4b7c0, 0.036, y, z - 0.005); } // straps
      loft(c, [[0.38, 0.13, 0.092, 0, 0.01], [0.43, 0.112, 0.098, 0, 0.012], [0.5, 0.122, 0.116, 0, 0.018], [0.505, 0.114, 0.108, 0, 0.018]].map((r) => [r[0], r[1] * B.neck ** 0.7, ...r.slice(2)]), { a0: 0.7, a1: TAU - 0.7, seg: 26, color: ink(0x343235) });
      loft(t, room([[0, 0.17, 0.14], [-0.05, 0.184, 0.156], [-0.18, 0.206, 0.186], [-0.42, 0.258, 0.25], [-0.68, 0.312, 0.318]]), { seg: 72, sub: 5, a0: 0.75, a1: TAU - 0.75, color: ink(0x333134), fold: { n: 11, amp: 0.085, drift: 0.7 }, shade: (k) => 1 - k * 0.1 });
      loft(t, room([[-0.01, 0.164, 0.134], [-0.05, 0.176, 0.148], [-0.18, 0.198, 0.178], [-0.42, 0.249, 0.241], [-0.67, 0.302, 0.308]]), { seg: 72, sub: 5, a0: 0.77, a1: TAU - 0.77, color: 0x7c1020, fold: { n: 11, amp: 0.085, drift: 0.7 } }); // red lining
      sleeves(f, ink(0x2c2a2d), 0.005);
      belt(f, -0.115, 0x3c3d3c, 0xc3c5ce, 0.026, { w: 0.06 });
    } },
  };

  // ---------- Neck ----------
  const NECK = {
    // A heavy ball chain and a padlock nobody has the key to
    static: { cut(f) {
      const b = f.on('chest', 'gloss'), low = 0.255, at = (a) => { const k = ((1 + Math.cos(a)) / 2) ** 1.4, y = 0.43 - (0.43 - low) * k, c = Math.cos(a); return V(Math.sin(a) * (0.066 + 0.03 * Math.sin(k * PI)) * B.neck, y, -c * (c > 0 ? front(y) + 0.008 : 0.075 + x.bulk)); };
      for (let i = 0; i < 46; i++) { const p = at(i / 46 * TAU); ball(b, p.x, p.y, p.z, 0.0068, 0.0068, 0.0068, 0xaeb0b9, { seg: 6 }); }
      const p = at(0); slab(b, 0.042, 0.036, 0.016, 0.005, 0x9a9ca5, 0, p.y - 0.044, p.z - 0.004); slab(b, 0.008, 0.012, 0.018, 0.002, 0x17171a, 0, p.y - 0.045, p.z - 0.005);
      tube(b, [V(-0.013, p.y - 0.028, p.z - 0.004), V(-0.013, p.y - 0.01, p.z - 0.004), V(0, p.y + 0.002, p.z - 0.004), V(0.013, p.y - 0.01, p.z - 0.004), V(0.013, p.y - 0.028, p.z - 0.004)], () => 0.0042, { seg: 6, color: 0xc3c5ce, uv: [0, 0], normal: V(0, 0, 1) });
    } },
    // A gaiter, bunched up
    slip: { main: 0x3b4149, collar: 0.15, cut(f) {
      for (const l of [[0.41, 0.114, 0.036, 0.34], [0.448, 0.103, 0.036, 0.16], [0.488, 0.09, 0.031, -0.04]]) loop(f.on('chest'), l, ink(l[1] === 0.103 ? 0x343a41 : 0x3b4149), B.neck ** 0.6);
      slab(f.on('chest', `glow-${x.edge}`), 0.022, 0.006, 0.004, 0.001, 0xffffff, 0.034, 0.372, -0.142 * B.neck ** 0.6, 0.35, -0.3);
    } },
    // Two rows of starched pleats and a velvet bow
    vesper: { main: 0x2a2730, collar: 0.19, cut(f) {
      const c = f.on('chest'), k = B.neck ** 0.7;
      for (const [y, r, h] of [[0.41, 0.168, 0.042], [0.452, 0.138, 0.05]]) for (const inner of [0, 1]) loft(c, [[y, 0.058 * k, 0.056, 0, 0.008], [y + h * 0.5, r * 0.72 * k, r * 0.68, 0, 0.004], [y + h - inner * 0.006, r * k, r * 0.95, 0, 0]], { color: ink(inner ? 0x1b191f : 0x2a2730), seg: 104, sub: 2, fold: { n: 23, amp: 0.085, pow: 0.5 } });
      loft(c, [[0.447, 0.05, 0.05, 0, 0.008], [0.452, 0.058, 0.058, 0, 0.008], [0.474, 0.056, 0.056, 0, 0.008], [0.478, 0.048, 0.048, 0, 0.008]].map((r) => [r[0], r[1] * k * 1.08, r[2] * 1.08, 0, 0.007]), { color: 0x5a2236, seg: 20, sub: 1 });
      const t = hang(f, 'tail', 0.4, -front(0.36) - 0.022, 'chest');
      for (const s of [-1, 1]) { ribbon(t, [[0, 0, 0], [s * 0.03, 0.012, -0.012], [s * 0.052, 0.002, -0.006], [s * 0.03, -0.014, -0.008], [0, -0.002, -0.002]], 0.017, 0x5a2236, 1); ribbon(t, [[0, 0, -0.002], [s * 0.022, -0.07, -0.012], [s * 0.03, -0.15, -0.016], [s * 0.036, -0.22, -0.014]], 0.014, 0x5a2236, 1); }
      ball(t, 0, 0, -0.008, 0.011, 0.012, 0.009, 0x6d2b42);
    } },
    road: { main: 0x1d1a1b, cut(f) {
      const b = f.on('chest', 'gloss'), k = B.neck, at = V(0, 0.474, 0.006);
      loft(b, [[0.456, 0.05, 0.051], [0.459, 0.057, 0.058], [0.489, 0.055, 0.056], [0.492, 0.048, 0.049]].map((r) => [r[0], r[1] * k * 1.02, r[2] * k * 1.02, 0, 0.006]), { color: ink(0x1d1a1b), seg: 22, sub: 1, uv: [0, 0] });
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.26, d = V(Math.sin(a), 0, -Math.cos(a)); spike(b, at.clone().addScaledVector(d, 0.055 * k), d, 0.021, 0.0075, 0xb4b6bf); }
      ring(b, V(0, 0.452, -0.056 * k), 0.0125, 0.0028, 0xb4b6bf, V(1, 0, 0), V(0, 1, 0));
    } },
    stray: { main: 0x7a5140, collar: 0.13, cut(f) {
      scarf(f, ink(0x7a5140));
      const z = -Math.max(0, front(0.24) - 0.127), t = hang(f, 'tail', 0.41, -0.1 + z, 'chest');
      ribbon(t, [[-0.05, 0, 0], [-0.07, -0.08, -0.045], [-0.075, -0.18, -0.05], [-0.07, -0.29, -0.044]], 0.05, ink(0x7a5140), 0.95);
      ribbon(t, [[-0.015, 0, -0.008], [-0.012, -0.07, -0.052], [-0.004, -0.15, -0.054], [0.0, -0.21, -0.05]], 0.046, ink(0x684334), 0.95);
    } },
    marrow: { main: 0xc6c1b8, collar: 0.17, cut(f) {
      const h = f.on('chest', 'hair'), R = rng(5), k = B.shoulder / 0.176;
      for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; feathers(h, V(Math.sin(a) * 0.125 * k, 0.43, -Math.cos(a) * 0.1), V(Math.sin(a), 0.35, -Math.cos(a)), 6, R, ink(0xc6c1b8), 1.35); }
    } },
    kestrel: { main: 0x9c1426, collar: 0.16, cut(f) {
      scarf(f, ink(0x9c1426), 1.05);
      const t = hang(f, 'tail', 0.44, 0.11 + Math.max(0, x.bulk - 0.019), 'chest');
      for (const k of [-1, 1]) ribbon(t, [[k * 0.035, 0, -0.01], [k * 0.06, -0.12, 0.1], [k * 0.1, -0.33, 0.15], [k * 0.12, -0.56, 0.19], [k * 0.17, -0.8, 0.2]], 0.062, ink(0x92121f), 0.6);
    } },
  };

  // ---------- Arms ----------
  const ARMS = {
    static: { main: 0x8a1424, cut(f) {
      for (const [y, c] of [[-0.155, ink(0x8a1424)], [-0.176, 0x1a1a1d], [-0.197, 0x9a9ba2]]) cuff(f, 'elbowL', y, y - 0.019, 0.008, { color: c, sub: 2 });
      cuff(f, 'elbowR', -0.15, -0.205, 0.007, { mat: 'gloss', color: 0x1b191b, uv: [0, 0] });
      const b = f.on('elbowR', 'gloss'); for (const y of [-0.165, -0.19]) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, q = outlineAt(fore(x.puff), y, 0.007); slab(b, 0.011, 0.011, 0.008, 0.002, 0xb4b6bf, Math.sin(a) * q[1], y, -Math.cos(a) * q[2], 0, -a); }
    } },
    // A grapple rig strapped to one arm, a guard on the other
    slip: { main: 0x24282e, cut(f) {
      const b = f.on('elbowL'), g = f.on('elbowL', 'gloss'), w = outlineAt(fore(x.puff), -0.1, 0)[1] + 0.012;
      for (const y of [-0.045, -0.165]) cuff(f, 'elbowL', y, y - 0.022, 0.006, { color: 0x111214, sub: 1 });
      slab(g, 0.026, 0.15, 0.062, 0.01, ink(0x24282e), -w, -0.105, 0); slab(g, 0.02, 0.07, 0.04, 0.006, ink(0x3a4048), -w - 0.012, -0.12, 0);
      slab(f.on('elbowL', `glow-${x.edge}`), 0.004, 0.046, 0.006, 0.001, 0xffffff, -w - 0.022, -0.12, 0.008);
      tube(b, [V(-w - 0.008, -0.035, 0.012), V(-w - 0.022, 0.02, 0.02), V(-w * 0.6, 0.07, 0.03)], () => 0.0055, { seg: 6, color: 0x8c1a26, uv: [0, 0] });
      cuff(f, 'elbowR', -0.02, -0.15, 0.007, { mat: 'gloss', color: ink(0x24282e), uv: [0, 0] }); cuff(f, 'elbowR', -0.06, -0.075, 0.0095, { color: 0x111214, sub: 1 });
    } },
    // Long, black and buttoned
    vesper: { main: 0x1b191e, cut(f) {
      x.glove = ink(0x1b191e);
      for (const [n, s] of SIDES) { const R = [[-0.145, x.puff + 0.012], [-0.16, x.puff * 0.8 + 0.008], [-0.21, 0.006], [-0.245, 0.002]].map(([y, g]) => outlineAt(fore(0), y, g)); loft(f.on(`elbow${n}`, 'gloss'), R, { color: ink(0x1b191e), seg: 18, uv: [0, 0], wrinkle: { n: 12, amp: 0.03 } }); for (let i = 0; i < 3; i++) ball(f.on(`elbow${n}`, 'gloss'), s * 0.045 * B.arm, -0.18 - i * 0.02, 0.012, 0.004, 0.0055, 0.0055, 0xb9b9c2, { seg: 6 }); }
    } },
    // One shoulder of leather and steel
    road: { main: 0x231f20, cut(f) {
      const b = f.on('armL', 'gloss'), p = Math.max(0, x.puff - 0.007), k = B.arm ** 0.7, steel = 0xb4b6bf;
      loft(b, [[0.095, 0.012, 0.012, 0.012], [0.082, 0.06 * k + p, 0.066 * k + p, 0.004], [0.03, 0.088 * k + p, 0.092 * k + p, -0.004], [-0.025, 0.092 * k + p, 0.095 * k + p, -0.004], [-0.034, 0.086 * k + p, 0.089 * k + p, -0.004]], { color: ink(0x231f20), seg: 22, uv: [0, 0] });
      for (const [e, n] of [[0.95, 4], [0.35, 7]]) for (let i = 0; i < n; i++) { const a = -PI / 2 + (i - (n - 1) / 2) * (e > 0.6 ? 0.75 : 0.44), d = V(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize(); spike(b, V(d.x * (0.086 * k + p), 0.02 + d.y * 0.066, d.z * (0.09 * k + p)), d, e > 0.6 ? 0.046 : 0.034, 0.011, steel); }
      const c = f.on('chest', 'gloss'), z = front(0.2) + 0.008; // held on by a strap across the chest
      ribbon(c, [[-B.shoulder * 0.8, 0.375, -0.075 - x.bulk], [-0.07, 0.29, -front(0.29) - 0.006], [0.02, 0.2, -z], [0.1, 0.1, -front(0.1) * 0.86 - 0.006], [B.chest[3][1] + x.bulk + 0.004, 0.02, -0.03]], 0.015, ink(0x231f20), 1);
      slab(c, 0.036, 0.034, 0.01, 0.003, steel, 0.02, 0.2, -z - 0.004, 0, 0, 0.75);
    } },
    // Bandaged from the knuckles up, not very well
    wraps: { main: 0xb7ad9e, cut(f) {
      x.palm = ink(0xb7ad9e);
      const wind = (joint, from, to, n) => { const R = []; for (let i = 0; i < n; i++) { const y = mix(from, to, i / n), h = (from - to) / n, q = joint.startsWith('arm') ? upper(joint.endsWith('L') ? -1 : 1, x.puff) : fore(x.puff); R.push(outlineAt(q, y, 0.0075), outlineAt(q, y - h * 0.94, 0.0035)); } loft(f.on(joint), R, { color: ink(0xb7ad9e), seg: 18, sub: 1, shade: (t) => 0.5 + 0.5 * (1 - (t * n) % 1), uv: [2, 5] }); };
      wind('elbowL', 0.0, -0.245, 9); wind('elbowR', -0.07, -0.245, 7); wind('armR', -0.1, -0.2, 4);
      ribbon(f.on('elbowL'), [[-0.05 * B.arm - x.puff, -0.03, 0.01], [-0.07, -0.08, 0.025], [-0.068, -0.14, 0.03], [-0.078, -0.19, 0.04]], 0.011, ink(0xa79d8e), 0.8);
    } },
    hush: { main: 0x8d1420, cut(f) { cuff(f, 'armL', -0.09, -0.17, 0.009, { color: ink(0x8d1420), wrinkle: { n: 7, amp: 0.02 } }); } },
    // Layered plates on the sword arm, a guard below it, and a red band on the other
    kestrel: { main: 0x3b3c3b, cut(f) {
      const a = f.on('armR', 'gloss'), p = Math.max(0, x.puff - 0.006), k = B.arm ** 0.6;
      for (let i = 0; i < 3; i++) loft(a, [[0.085 - i * 0.05, 0.02, 0.02, 0.006], [0.07 - i * 0.05, 0.07 + i * 0.004, 0.075 + i * 0.004, 0.006], [0.02 - i * 0.05, 0.09 - i * 0.002, 0.092 - i * 0.002, 0.008], [0.005 - i * 0.05, 0.088 - i * 0.002, 0.09 - i * 0.002, 0.008]].map((r) => [r[0], r[1] * k + p, r[2] * k + p, r[3]]), { seg: 18, color: ink(i % 2 ? 0x2c2d2c : 0x3b3c3b), shade: (q) => 0.8 + q * 0.5, uv: [0, 0] });
      cuff(f, 'elbowR', -0.05, -0.19, 0.012, { mat: 'gloss', color: ink(0x353635), uv: [0, 0] });
      cuff(f, 'armL', -0.12, -0.18, 0.009, { color: 0x9c1426 });
    } },
  };

  // ---------- Bottoms ----------
  const LEGS = {
    // Enough denim for two people, and a chain
    static: { main: 0x4b525e, wide: true, cut(f) {
      const col = ink(0x4b525e), c = f.on('chest', 'gloss');
      waist(f, col); belt(f, -0.045, 0x1a191b, 0xa9abb4, 0.017);
      pants(f, col, 1, { knee: 0.036, hem: 0.06, end: -0.462, thigh: { shade: (t, a) => (0.92 + 0.32 * Math.exp(-((a / 0.7) ** 2)) * Math.sin(t * PI)) }, shin: { shade: (t, a) => (0.95 + 0.3 * Math.exp(-((a / 0.7) ** 2)) * (1 - t)) * (t > 0.95 ? 1.35 : 1), wrinkle: { n: 26, amp: 0.05, f: (t) => 0.15 + Math.max(0, t - 0.55) ** 1.2 * 3 } } }); // faded at the front, piled up on the shoes
      const pts = Array.from({ length: 15 }, (_, i) => { const t = i / 14, a = 0.55 + t * 1.95, q = outlineAt(torso(0), -0.07, 0.03); return V(Math.sin(a) * (q[1] + Math.sin(t * PI) * 0.022), -0.06 - Math.sin(t * PI) * 0.13, -Math.cos(a) * (q[2] + 0.004)); });
      pts.forEach((p, i) => ball(c, p.x, p.y, p.z, 0.0058, i % 2 ? 0.0058 : 0.0085, i % 2 ? 0.0085 : 0.0058, 0xaeb0b9, { seg: 6 }));
      for (const [n, s] of SIDES) trim(f.on(`leg${n}`), [[-0.03, 0.078, 0.09], [-0.2, 0.1, 0.106], [-0.42, 0.112, 0.116]], {}, s * 1.5, 0.003, ink(0x353b45));
    } },
    // Tapered, strapped, with more pockets than hands
    slip: { main: 0x2d3137, cut(f) {
      const col = ink(0x2d3137), dark = ink(0x1b1e22);
      waist(f, col, { band: dark, elastic: true });
      pants(f, col, 0.95, { knee: 0.013, hem: -0.012, shin: { wrinkle: { n: 30, amp: 0.05, f: (t) => 0.3 + t } } });
      for (const [n, s] of SIDES) {
        const l = f.on(`leg${n}`), k = f.on(`knee${n}`), g = f.on(`leg${n}`, `glow-${x.edge}`);
        slab(l, 0.036, 0.13, 0.115, 0.014, ink(0x343940), s * 0.094, -0.235, 0.004); slab(l, 0.04, 0.038, 0.12, 0.008, dark, s * 0.095, -0.18, 0.004); slab(l, 0.006, 0.02, 0.016, 0.002, 0x8c1a26, s * 0.117, -0.2, -0.03);
        for (const y of [-0.13, -0.315]) cuff(f, `leg${n}`, y, y - 0.02, 0.006, { color: 0x101113, seg: 20, sub: 1, uv: [0, 0] });
        if (n === 'R') slab(g, 0.004, 0.006, 0.03, 0.001, 0xffffff, s * 0.1145, -0.262, 0.012);
        ribbon(l, [[s * 0.098, -0.15, 0.045], [s * 0.112, -0.22, 0.066], [s * 0.112, -0.3, 0.07], [s * 0.106, -0.36, 0.074]], 0.0095, dark, 1);
        loft(k, [[0.034, 0.002], [0.02, 0.008], [-0.05, 0.009], [-0.08, 0.002]].map(([y, g]) => outlineAt(x.knee, y, g)), { color: dark, a0: -1.1, a1: 1.1, seg: 12, sub: 4, shade: (t) => 0.8 + 0.4 * Math.abs(Math.sin(t * 10)) }); // knee panels
        cuff(f, `knee${n}`, -0.342, -0.402, 0.004, { color: dark, seg: 40, sub: 2, shade: (t, a) => 0.7 + 0.4 * Math.abs(Math.sin(a * 10)) });
      }
      bind(0.004);
    } },
    // Trousers as wide as a skirt, in knife pleats
    vesper: { main: 0x26242b, wide: true, cut(f) {
      const col = ink(0x26242b), pl = { fold: { n: 11, amp: 0.075, pow: 0.35 }, seg: 66, wrinkle: null };
      waist(f, col, { band: 0x5a2236, shade: (t, a) => 0.85 + 0.25 * Math.abs(Math.sin(a * 9)) });
      pants(f, col, 0.8, { knee: 0.046, hem: 0.092, end: -0.44, thigh: { ...pl, sub: 2, fold: { n: 11, amp: 0.075, pow: 0.8 } }, shin: { ...pl, sub: 3, shade: (t) => 1 - t * 0.1 } });
      for (const s of [-1, 1]) ribbon(f.on('chest'), [[s * 0.004, -0.045, -0.126], [s * 0.02, -0.1, -0.142], [s * 0.026, -0.17, -0.15], [s * 0.034, -0.25, -0.152]], 0.013, 0x5a2236, 1);
    } },
    // Padded at the knee and laced down the side
    road: { main: 0x272324, cut(f) {
      const m = 'gloss', col = ink(0x272324), pad = ink(0x393334);
      waist(f, col, { mat: m, uv: [0, 0] }); belt(f, -0.045, 0x171415, 0xa6a8b0, 0.019);
      pants(f, col, 0.4, { mat: m, thigh: { uv: [0, 0] }, shin: { uv: [0, 0] } });
      for (const [n, s] of SIDES) {
        const l = f.on(`leg${n}`, m), k = f.on(`knee${n}`, m);
        loft(l, [[-0.24, 0.062, 0.07], [-0.26, 0.079, 0.086], [-0.38, 0.072, 0.079], [-0.4, 0.06, 0.066]].map((r) => [r[0], r[1] * B.leg, r[2] * B.leg]), { color: pad, a0: -1.0, a1: 1.0, seg: 12, sub: 6, uv: [0, 0], shade: (t) => 0.72 + 0.42 * Math.abs(Math.sin(t * 16)) }); // ribbed panels
        loft(k, [[0.062, 0.03, 0.032, 0, -0.02], [0.045, 0.062, 0.066, 0, -0.014], [-0.03, 0.073, 0.083, 0, -0.008], [-0.085, 0.066, 0.076, 0, 0], [-0.095, 0.058, 0.066, 0, 0]].map((r) => [r[0], r[1] * B.leg, r[2] * B.leg, 0, r[4]]), { color: pad, a0: -1.2, a1: 1.2, seg: 14, sub: 4, uv: [0, 0], shade: (t) => 0.85 + 0.3 * Math.sin(t * PI) }); // knee guards
        for (let i = 0; i < 6; i++) { const y = -0.08 - i * 0.045; tube(l, [V(s * 0.081 * B.leg, y, -0.024), V(s * (0.092 * B.leg - i * 0.0015), y - 0.018, 0), V(s * 0.081 * B.leg, y - 0.036, 0.026)], () => 0.0032, { seg: 5, color: 0x8b8070, uv: [0, 0] }); }
      }
    } },
    blank: { main: 0x35363b, cut(f) {
      const col = ink(0x35363b);
      waist(f, col, { band: ink(0x2a2b2f), elastic: true });
      pants(f, col, 1, { knee: 0.008, hem: -0.014, shin: { wrinkle: { n: 30, amp: 0.055, f: (t) => 0.3 + t } } });
      for (const s of [-1, 1]) ribbon(f.on('chest'), [[s * 0.012, -0.04, -0.128], [s * 0.017, -0.09, -0.138], [s * 0.015, -0.14, -0.135]], 0.0045, 0x9b958c, 1);
      for (const [n] of SIDES) cuff(f, `knee${n}`, -0.342, -0.402, 0.004, { color: ink(0x2a2b2f), seg: 40, sub: 2, shade: (t, a) => 0.7 + 0.4 * Math.abs(Math.sin(a * 10)) });
      bind(0.004);
    } },
    // Wide basketball shorts past the knee, over leggings
    shorts: { main: 0x2b2c31, cut(f) {
      const col = ink(0x2b2c31), line = 0x8a1424;
      waist(f, col, { band: ink(0x3a3b41), elastic: true });
      pants(f, 0x1b1b1e, 0.05);
      for (const [n, s] of SIDES) {
        const R = [[0.036, 0.04, 0.05], [-0.01, 0.074, 0.086], [-0.07, 0.092, 0.104], [-0.2, 0.106, 0.114], [-0.36, 0.116, 0.122], [-0.43, 0.12, 0.126], [-0.436, 0.117, 0.123]];
        loft(f.on(`leg${n}`), R, { color: col, seg: 24, sub: 5, wrinkle: { n: 20, amp: 0.022 }, fold: { n: 6, amp: 0.035 } });
        loft(f.on(`leg${n}`), R.slice(2, 6).map((r) => [r[0], r[1] + 0.003, r[2] + 0.003]), { color: line, a0: s * PI / 2 - 0.16, a1: s * PI / 2 + 0.16, seg: 4, sub: 5, fold: { n: 6, amp: 0.035 } });
        loft(f.on(`leg${n}`), [[-0.432, 0.118, 0.124], [-0.3, 0.09, 0.096]], { color: 0x0f0f11, seg: 24, sub: 1 }); // inside of the hem
      }
    } },
    // Pleated plaid over shorts and tights
    stray: { skirt: true, main: 0xffffff, swatch: 0x4b515b, cut(f) {
      pants(f, 0x6b5142, 0);
      f.joint('skirt', 'rig', 0, 0.9, 0).userData.row = 73; // one more than seg below
      const R = x.tails ? [[0.02, 0.15, 0.12], [-0.045, 0.163, 0.134], [-0.13, 0.183, 0.158], [-0.2, 0.198, 0.176]] : [[0.02, 0.15, 0.12], [-0.045, 0.176, 0.146], [-0.13, 0.204, 0.182], [-0.2, 0.23, 0.212]]; // hangs closer under a coat
      loft(f.on('skirt', 'plaid'), R, { seg: 72, fold: { n: 18, amp: x.tails ? 0.035 : 0.05, pow: 0.8 }, uv: [6, 1.4], color: ink(0xffffff), shade: dye === null ? null : () => 2.6 });
      loft(f.on('chest'), [outlineAt(torso(0), -0.05, 0.006), outlineAt(torso(0), -0.054, 0.014), outlineAt(torso(0), -0.086, 0.017), outlineAt(torso(0), -0.09, 0.008)], { color: 0x1a191b, seg: 30, sub: 1, box: 2.1 }); // waistband
      for (const [n] of SIDES) loft(f.on(`leg${n}`), [[0.034, 0.042, 0.052], [-0.01, 0.07, 0.084], [-0.06, 0.085, 0.099], [-0.13, 0.087, 0.1], [-0.185, 0.084, 0.094], [-0.19, 0.074, 0.084]], { color: 0x1d1c1e, seg: 16, wrinkle: { n: 12, amp: 0.03 } }); // shorts
    } },
    // Slim, ripped at both knees and pinned back together
    marrow: { main: 0x262527, cut(f) {
      const col = ink(0x262527);
      waist(f, col); belt(f, -0.045, 0x141315, 0xb8b8c0, 0.017);
      pants(f, col, 0.45);
      for (const [n, s] of SIDES) {
        const k = f.on(`knee${n}`), l = f.on(`leg${n}`);
        for (const [y, w, a] of [[0.012, 0.6, 0], [-0.02, 0.8, 0.1], [-0.055, 0.5, -0.12]]) { const r = (h, g) => [h, 0.06 * B.leg + 0.0055 + g, 0.065 * B.leg + 0.005 + g + (y - h) * 0.02, 0, 0.004]; loft(k, [r(y + 0.007, 0.002), r(y, 0.0035), r(y - 0.007, 0.002)], { a0: s * a - w, a1: s * a + w, seg: 10, sub: 2, color: x.skin, uv: [0, 0], shade: (t, q) => 0.62 + 0.3 * Math.abs(Math.sin(q * 23)) }); }
        for (const [y, a] of [[-0.16, 0.5], [-0.27, -0.3]]) loft(l, [[y + 0.006, 0.0795 * B.leg + 0.004, 0.089 * B.leg + 0.004], [y - 0.006, 0.0785 * B.leg + 0.004, 0.088 * B.leg + 0.004]].map((q) => (y < -0.2 ? [q[0], q[1] - 0.008, q[2] - 0.012] : q)), { a0: s * a - 0.35, a1: s * a + 0.35, seg: 8, sub: 1, color: x.skin, uv: [0, 0], shade: (t, q) => 0.6 + 0.3 * Math.abs(Math.sin(q * 25)) });
        for (let i = 0; i < 3; i++) slab(f.on(`leg${n}`, 'gloss'), 0.005, 0.022, 0.005, 0.002, 0xb8b8c0, s * 0.052, -0.3 - i * 0.03, -0.064 * B.leg, 0, 0, s * 0.5); // pins
      }
    } },
    // Bound from knee to ankle, with a holster
    hush: { main: 0x2b2a2b, cut(f) {
      const col = ink(0x2b2a2b);
      waist(f, col); pants(f, col, 1, { hem: -0.018 });
      for (const [n] of SIDES) { const R = []; for (let i = 0; i < 8; i++) { const y = -0.085 - i * 0.04; R.push(outlineAt(x.knee, y, 0.0075), outlineAt(x.knee, y - 0.036, 0.0035)); } loft(f.on(`knee${n}`), R, { color: ink(0x65645a), seg: 20, sub: 1, shade: (t) => 0.62 + 0.42 * (1 - (t * 8) % 1) }); }
      const g = f.on('legR', 'gloss');
      for (const y of [-0.118, -0.228]) cuff(f, 'legR', y, y - 0.024, 0.006, { color: 0x131314, seg: 20, sub: 1, uv: [0, 0] });
      slab(g, 0.034, 0.15, 0.07, 0.012, 0x242424, 0.108, -0.19, -0.006); slab(g, 0.04, 0.03, 0.076, 0.006, 0x161617, 0.109, -0.14, -0.006); slab(g, 0.024, 0.045, 0.03, 0.008, 0x111112, 0.106, -0.1, 0.012, 0.35);
      bind(0.0075);
    } },
    // Fitted, piped in red, plated at the hip and knee
    kestrel: { main: 0x242325, cut(f) {
      const col = ink(0x242325), plate = 0x3b3c3b;
      waist(f, col); belt(f, -0.045, 0x3c3d3c, 0xc3c5ce, 0.018, { w: 0.055 });
      pants(f, col, 0.6);
      for (const [n, s] of SIDES) {
        const l = f.on(`leg${n}`), g = f.on(`leg${n}`, 'gloss'), k = f.on(`knee${n}`, 'gloss');
        trim(l, [[-0.02, 0.076, 0.088], [-0.14, 0.09, 0.1], [-0.28, 0.081, 0.087], [-0.43, 0.066, 0.07]].map((r) => [r[0], r[1] * B.leg, r[2] * B.leg]), {}, s * 1.45, 0.0038, 0x9c1426);
        for (let i = 0; i < 3; i++) loft(g, [[0.0 - i * 0.055, 0.088 - i * 0.003, 0.1 - i * 0.004], [-0.012 - i * 0.055, 0.1 - i * 0.003, 0.112 - i * 0.004], [-0.066 - i * 0.055, 0.102 - i * 0.003, 0.113 - i * 0.004], [-0.074 - i * 0.055, 0.097 - i * 0.003, 0.108 - i * 0.004]], { a0: s * 1.25 - 0.62, a1: s * 1.25 + 0.62, seg: 9, sub: 2, color: i % 2 ? 0x2c2d2c : plate, uv: [0, 0], shade: (t) => 0.8 + t * 0.45 });
        loft(k, [[0.07, 0.024, 0.026, 0, -0.03], [0.05, 0.056, 0.062, 0, -0.018], [0.0, 0.074, 0.082, 0, -0.01], [-0.06, 0.068, 0.078, 0, -0.004], [-0.08, 0.052, 0.062, 0, -0.004]], { a0: -1.15, a1: 1.15, seg: 14, sub: 3, color: plate, uv: [0, 0], shade: (t) => 0.8 + 0.4 * Math.sin(t * PI) });
      }
    } },
  };

  // ---------- Shoes ----------
  const FEET = {
    // Fat tongues, fatter soles
    static: { main: 0x2c2c31, cut(f) {
      shoes(f, ink(0x2c2c31), { low: true, wide: 1.13, thick: 0.034, sole: 0x9d9a93, box: 2.5, more(b, shin, s) {
        loft(b, [[-0.076, 0.0862, 0.1445, 0, -0.054], [-0.082, 0.0862, 0.1445, 0, -0.054]], { color: 0x8a1424, seg: 20, sub: 1, box: 2.5, uv: [0, 0] });
        slab(b, 0.074, 0.088, 0.026, 0.011, ink(0x3b3b41), 0, 0.045, -0.068, -0.42); laces(b, 4, 0xc9c5bb, [-0.022, -0.125], [0.032, -0.094], 0.033);
        for (const k of [-1, 1]) tube(b, [V(k * 0.076, -0.05, -0.07), V(k * 0.079, -0.032, -0.03), V(k * 0.076, -0.006, 0.0), V(k * 0.07, -0.02, 0.045)], () => 0.007, { seg: 6, flat: 0.5, color: 0x9d9a93, uv: [0, 0] });
      } });
    } },
    // Soft soles, the big toe on its own
    slip: { main: 0x2a2e34, tall: -0.2, cut(f) {
      const dark = ink(0x15171a), g = `glow-${x.edge}`;
      shoes(f, ink(0x2a2e34), { top: -0.2, thick: 0.026, sole: 0x14161a, box: 2.3, more(b, shin, s, over, n) {
        slab(b, 0.0065, 0.056, 0.085, 0.002, 0x050506, -s * 0.016, -0.05, -0.158); // the split
        for (const [y, w] of [[0.03, 0.062], [-0.004, 0.066]]) loft(b, [[y + 0.012, w + over, 0.08 + over, 0, -0.012 + (y - 0.03) * 0.5], [y, w + 0.003 + over, 0.088 + over, 0, -0.016 + (y - 0.03) * 0.5], [y - 0.012, w + 0.002, 0.096, 0, -0.022 + (y - 0.03) * 0.5]], { color: dark, seg: 18, sub: 2, box: 2.3 });
        if (!x.wide) for (let i = 0; i < 4; i++) { const y = -0.225 - i * 0.034; slab(shin, 0.03, 0.008, 0.01, 0.002, 0x8f949d, 0, y, -0.066 - over, 0.05); }
        slab(f.on(`foot${n}`, g), 0.03, 0.007, 0.006, 0.002, 0xffffff, 0, -0.062, 0.088); slab(b, 0.02, 0.034, 0.008, 0.002, 0x8c1a26, 0, 0.045, 0.072 + over);
      } });
    } },
    // Laced to the shin, pointed at the toe and raised at the heel
    vesper: { main: 0x1f1c22, tall: -0.17, cut(f) {
      shoes(f, ink(0x1f1c22), { mat: 'gloss', top: -0.17, point: 1, heel: true, thick: 0.036, sole: 0x121014, more(b, shin, s, over, n) {
        laces(b, 4, 0x8b8494, [-0.012, -0.118], [0.05, -0.068], 0.02);
        if (!x.wide) for (let i = 0; i < 6; i++) { const y = -0.2 - i * 0.03, z = -0.072 - over; tube(shin, [V(-0.018, y, z + 0.004), V(0, y - 0.008, z - 0.002), V(0.018, y - 0.016, z + 0.004)], () => 0.003, { seg: 5, color: 0x8b8494, uv: [0, 0] }); tube(shin, [V(0.018, y, z + 0.004), V(0, y - 0.008, z - 0.002), V(-0.018, y - 0.016, z + 0.004)], () => 0.003, { seg: 5, color: 0x8b8494, uv: [0, 0] }); }
        slab(f.on(`foot${n}`, 'gloss'), 0.026, 0.02, 0.008, 0.003, 0xb9b9c2, s * 0.058, 0.0, -0.045, 0, -s * 1.2);
      } });
    } },
    // Steel in the toe, tread like a tractor
    road: { main: 0x2a2223, tall: -0.15, cut(f) {
      shoes(f, ink(0x2a2223), { mat: 'gloss', top: -0.15, wide: 1.1, thick: 0.044, sole: 0x0d0c0d, box: 2.4, tread: true, more(b, shin, s, over) {
        ball(b, 0, -0.045, -0.128, 0.07, 0.038, 0.062, 0x8d8f98, { seg: 14 });
        if (!x.wide) for (const y of [-0.19, -0.26, -0.33]) strap(shin, y, 0.064 + over, 0x151213, 0xa6a8b0, s);
        loft(b, [[0.036, 0.062 + over, 0.078 + over, 0, -0.012], [0.028, 0.068 + over, 0.085 + over, 0, -0.014], [0.006, 0.07 + over * 0.6, 0.094 + over * 0.6, 0, -0.022], [-0.004, 0.066, 0.094, 0, -0.026]], { color: 0x151213, seg: 18, sub: 1, uv: [0, 0] }); slab(b, 0.012, 0.03, 0.03, 0.004, 0xa6a8b0, s * (0.071 + over), 0.016, -0.02);
      } });
    } },
    // Canvas and rubber
    blank: { main: 0x37383d, cut(f) {
      shoes(f, ink(0x37383d), { top: -0.33, thick: 0.03, sole: 0xb5b1a7, more(b, shin, s, over) {
        loft(b, [[-0.03, 0.062, 0.05, 0, -0.136], [-0.045, 0.069, 0.057, 0, -0.136], [-0.07, 0.071, 0.06, 0, -0.136]], { color: 0xb5b1a7, seg: 16, a0: -1.75, a1: 1.75, sub: 2, uv: [0, 0] });
        laces(b, 5, 0xc9c5bb, [-0.012, -0.112], [0.05, -0.068], 0.024);
        ball(b, s * -0.058, 0.012, 0.0, 0.006, 0.017, 0.017, 0xb5b1a7, { seg: 10 });
      } });
    } },
    // Knitted socks folded over tall buckled boots
    stray: { main: 0x4b2a1c, tall: -0.07, cut(f) {
      shoes(f, ink(0x4b2a1c), { top: -0.12, more(b, shin, s, over) {
        if (x.wide) return;
        loft(shin, [[-0.06, 0.062, 0.07, 0, 0.01], [-0.075, 0.07, 0.078, 0, 0.01], [-0.105, 0.07, 0.078, 0, 0.01], [-0.13, 0.064, 0.072, 0, 0.008]].map((r) => [r[0], r[1] + over, r[2] + over, 0, r[4]]), { color: 0x9a9ba0, seg: 16, wrinkle: { n: 14, amp: 0.02 } });
        for (const y of [-0.17, -0.3]) strap(shin, y, 0.064 + over, ink(0x2c1810), 0xb9b2a4, s);
      } });
    } },
    // Sharp toes and bone buckles
    marrow: { main: 0x201e20, cut(f) {
      shoes(f, ink(0x201e20), { mat: 'gloss', top: -0.31, point: 1, heel: true, thick: 0.03, sole: 0x0d0c0d, more(b, shin, s, over) {
        for (const [y, z] of [[0.014, -0.02], [-0.014, -0.032]]) loft(b, [[y + 0.009, 0.061 + over, 0.082 + over, 0, z], [y + 0.005, 0.066 + over, 0.089 + over, 0, z], [y - 0.005, 0.068 + over * 0.6, 0.095 + over * 0.6, 0, z], [y - 0.009, 0.063, 0.094, 0, z]], { color: 0x131213, seg: 18, sub: 1, uv: [0, 0] });
        for (const y of [0.014, -0.014]) { const q = s * (0.067 + over); slab(b, 0.012, 0.01, 0.034, 0.004, 0xcfcabf, q, y, -0.034); for (const k of [-1, 1]) ball(b, q, y + 0.004, -0.034 + k * 0.018, 0.007, 0.006, 0.006, 0xcfcabf, { seg: 7 }); }
      } });
    } },
    // Quiet ones: soft, wrapped at the ankle
    hush: { main: 0x232223, tall: -0.24, cut(f) {
      shoes(f, ink(0x232223), { top: -0.24, thick: 0.02, sole: 0x111112, more(b, shin, s, over) {
        for (let i = 0; i < 3; i++) { const y = 0.036 - i * 0.022, z = -0.006 - i * 0.007; loft(b, [[y + 0.012, 0.06 + over, 0.074 + over + i * 0.008, 0, z], [y + 0.007, 0.065 + over, 0.08 + over + i * 0.008, 0, z], [y - 0.01, 0.063 + over * 0.7, 0.083 + over * 0.7 + i * 0.009, 0, z]], { color: ink(i % 2 ? 0x55544b : 0x65645a), seg: 18, sub: 1 }); }
        laces(b, 3, 0x6b6b62, [-0.03, -0.142], [-0.012, -0.118], 0.026);
      } });
    } },
    // Riding boots the colour of dried blood, plated down the shin
    kestrel: { main: 0x2c0e15, tall: -0.08, cut(f) {
      shoes(f, ink(0x2c0e15), { mat: 'gloss', top: -0.08, thick: 0.03, sole: 0x0a0809, more(b, shin, s, over, n) {
        ball(b, 0, -0.05, -0.13, 0.064, 0.032, 0.058, 0x3b3c3b, { seg: 14 });
        if (x.wide) return;
        loft(f.on(`knee${n}`, 'gloss'), [[-0.095, 0.05, 0.062, 0, 0.0], [-0.11, 0.07, 0.078, 0, 0.004], [-0.22, 0.069, 0.077, 0, 0.004], [-0.345, 0.063, 0.073, 0, 0.0], [-0.36, 0.05, 0.062, 0, 0]].map((r) => [r[0], r[1] + over, r[2] + over, 0, r[4]]), { a0: -0.85, a1: 0.85, seg: 12, sub: 3, color: 0x3b3c3b, uv: [0, 0], shade: (t, a) => 0.85 + 0.4 * Math.exp(-((a / 0.1) ** 2)) });
        for (const y of [-0.135, -0.225, -0.315]) strap(shin, y, 0.067 + over, 0x120608, 0xb4b7c0, s);
      } });
    } },
  };

  // ---------- Getting dressed ----------
  // main: the colour a dye replaces (without one it can't be dyed). collar: how far hair has to go round it. high: covers the
  // neck. closed: nothing shows under it. tails: a long coat. wide: hides the top of the shoes. tall: where on the shin they start, if trousers go in them. thick: how
  // much further out a coat has to hang to clear them. hood, cap, shut: see heads.js
  // More of them are in crew.js, with everything for extra and gear.
  const PIECES = { top: TOP, coat: COAT, neck: NECK, arms: ARMS, legs: LEGS, feet: FEET, extra: {}, gear: {} };

  function build(l) {
    T = window.THREE; B = BUILDS[l.build];
    const f = new Fig(), piece = (s) => PIECES[s][l[s]] || {}, all = Object.keys(TV.Looks.SLOTS).map(piece), coat = piece('coat'), hat = piece('hat');
    x = { build: l.build, edge: l.edge, skin: TV.Looks.TONES[l.tone], look: l, coat: !!coat.cut, tails: !!coat.tails, high: !!coat.high, closed: !!coat.closed, wide: !!piece('legs').wide, tall: piece('feet').tall || 0, skirt: !!piece('legs').skirt, thick: piece('legs').thick || 0, hood: !!hat.hood, cap: !!hat.cap, shut: !!hat.shut, collar: Math.max(0, ...all.map((p) => p.collar || 0)),
      bulk: 0, under: 0, loose: false, buttoned: false, leg: null, knee: null, sleeve: null, puff: 0, bare: false, glove: null, palm: null, hair: 0 };
    f.joint('rig', null, 0, 0, 0); f.joint('chest', 'rig', 0, 1.0, 0); f.joint('head', 'chest', 0, 0.69, 0);
    for (const [n, s] of SIDES) {
      f.joint(`leg${n}`, 'rig', s * 0.088, 0.9, 0); f.joint(`knee${n}`, `leg${n}`, 0, -0.41, 0);
      f.joint(`foot${n}`, `knee${n}`, 0, -0.4, 0).userData.sole = [0.08, -0.185, 0.1, 0.045]; // see under() in stance.js
      f.joint(`arm${n}`, 'chest', s * B.shoulder, 0.35, 0); f.joint(`elbow${n}`, `arm${n}`, 0, -0.27, 0); f.joint(`hand${n}`, `elbow${n}`, 0, -0.275, 0);
    }
    for (const s of ['coat', 'top', 'arms', 'legs', 'feet', 'neck', 'hair', 'hat', 'mask', 'face', 'extra', 'gear']) { // outside in, as jackets decide what shows of the rest
      const p = piece(s), d = p.main !== undefined && l.dye[s];
      if (!p.cut) continue;
      main = p.main; dye = d ? TV.Looks.dyes(s)[d][1] : null;
      p.cut(f);
    }
    dye = null;
    // The parts nobody covers up: neck, head and hands
    const n = B.neck, bare = { color: x.skin, uv: [0, 0], sub: 1 };
    loft(f.on('chest'), [[0.4, 0.056 * n, 0.056 * n, 0, 0.008], [0.46, 0.047 * n, 0.048 * n, 0, 0.006], [0.55, 0.045 * n, 0.046 * n, 0, 0]], { ...bare, seg: 12, shade: () => 0.8 });
    PIECES.skull(f);
    for (const [q, s] of SIDES) {
      loft(f.on(`elbow${q}`), [[-0.2, 0.026 * B.arm, 0.024 * B.arm], [-0.25, 0.024 * B.arm, 0.022 * B.arm], [-0.28, 0.02 * B.arm, 0.02 * B.arm]], { ...bare, color: x.glove === null ? x.skin : x.glove, seg: 10 });
      const hand = [x.glove === null ? x.skin : x.glove, B.hand, x.palm === null ? undefined : x.palm], mat = x.glove === null ? 'body' : 'gloss', own = (n) => { f.joint(n, `hand${q}`, 0, 0, 0); return f.on(n, mat); };
      fist(own(`fist${q}`), new T.Matrix4().makeRotationX(-PI / 2).scale(V(s, 1, 1)), ...hand);
      spread(own(`palm${q}`), s, ...hand); f.joints[`palm${q}`].visible = false; // shown instead of the fist, see move() in figures.js
    }
    f.root.userData.arms = { skin: x.skin, sleeve: x.palm === null ? x.sleeve : x.palm, bare: x.bare && x.palm === null, glove: x.glove }; // for your own hands, see setLook in render.js
    return f.done();
  }

  // What heads.js and crew.js need: whoever is being dressed, and the tools above
  const cut = {
    get T() { return T; }, get B() { return B; }, get x() { return x; }, get dyed() { return dye !== null; }, SIDES, V, ink, outlineAt, torso, layer, fit, chestAt, shell, front, upper, fore, cuff, sleeves, trunk, collar, hem,
    jacket, pants, bind, waist, belt, shoes, laces, strap, hang, room, feathers, ribbon, ring, spike, print, pattern,
  };
  TV.Clothes = { build, fist, PIECES, cut };
})();

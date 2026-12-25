// What goes on the head: faces, hair, headwear and masks, added to the pieces in clothes.js.
(() => {
  const { PI, clamp, mix, rng, canvas, patch, surface, loft, tube, ball, slab, both, own, flat, MATS } = TV.Figures.kit;
  const K = TV.Clothes.cut, { V, ink, outlineAt, spike, ring, ribbon, fit, print } = K, { PIECES } = TV.Clothes, TAU = 2 * PI, SIDES = [-1, 1];

  // ---------- Skull ----------
  // By height: [y, half width, half depth, -, z]. Full cheeks and a small chin, or a squarer jaw. The rest is the same
  // on both, so all hair and headwear fits either.
  const CROWN = [[0.02, 0.205, 0.2, 0, 0], [0.11, 0.196, 0.197, 0, 0.005], [0.18, 0.136, 0.142, 0, 0.007], [0.222, 0.004, 0.004, 0, 0.008]];
  const HEAD = {
    f: [[-0.21, 0.004, 0.004, 0, -0.06], [-0.196, 0.074, 0.068, 0, -0.05], [-0.152, 0.139, 0.13, 0, -0.03], [-0.08, 0.186, 0.178, 0, -0.01], ...CROWN],
    m: [[-0.214, 0.004, 0.004, 0, -0.058], [-0.203, 0.096, 0.08, 0, -0.05], [-0.152, 0.158, 0.139, 0, -0.03], [-0.08, 0.191, 0.18, 0, -0.01], ...CROWN],
  };
  const headAt = (y, grow = 0) => outlineAt(HEAD[K.x.build], y, grow);
  const band = (top, low, n, grow) => Array.from({ length: n + 1 }, (_, i) => headAt(mix(top, low, i / n), typeof grow === 'function' ? grow(i / n) : grow));
  const on = (y, a, grow) => surface(headAt(y, grow), {}, 0, a).p; // a point on the head
  // Something round, standing out from a point: rings of [how far out, radius]
  const knob = (b, at, out, rings, color, o = {}) => loft(b, rings.map(([y, r]) => [y, r, r]), { color, seg: 20, sub: 1, uv: [0, 0], m: new K.T.Matrix4().compose(at, new K.T.Quaternion().setFromUnitVectors(V(0, 1, 0), out.clone().normalize()), V(1, 1, 1)), ...o });
  // A line round the head between two angles. How high it is and how far out can change with the angle.
  const rail = (b, y, grow, a0, a1, r, color, o = {}) => { const of = (v, a) => (typeof v === 'function' ? v(a) : v); tube(b, Array.from({ length: 29 }, (_, i) => { const a = mix(a0, a1, i / 28); return on(of(y, a), a, of(grow, a)); }), () => r, { seg: 6, color, uv: [0, 0], ...o }); };

  PIECES.skull = (f) => {
    const x = K.x, h = f.on('head'), k = x.build === 'm' ? 1.17 : 1;
    loft(h, band(0.222, -0.214, 20, 0), { sub: 1, seg: 28, color: x.skin, uv: [0, 0], shade: (t) => 1 - Math.max(0, t - 0.88) * 2.2 });
    for (const s of SIDES) ball(h, s * 0.2, -0.045, 0.016, 0.016, 0.036, 0.024, x.skin, { shade: () => 0.92 });
    ball(h, 0, -0.077, -0.176, 0.0105 * k, 0.017 * k, 0.0125 * k, x.skin, { seg: 10, shade: () => 1.04 }); // nose
    loft(f.on('head', 'eyes'), band(0.1, -0.17, 14, 0.005), { sub: 1, seg: 18, a0: -0.82, a1: 0.82, uv: [1, 1] });
  };

  // ---------- Faces: 512 x 420, eyes at y 206 ----------
  const EY = 206, GAP = 112, css = (h, a = 1, k = 1) => `rgba(${[16, 8, 0].map((s) => Math.round((h >> s & 255) * k)).join()},${a})`;
  function eye(g, s, o, mood) {
    const tight = mood === 'hurt', m = o.male, up = o.up || 1;
    if (m) o = { ...o, h: o.h * 0.87, lash: o.lash * 0.88 };
    if (mood === 'angry') o = { ...o, h: o.h * 0.8, size: o.size * 0.9, droop: o.droop + 6, tilt: o.tilt - 5, frown: o.frown + 22 };
    if (tight) o = { ...o, h: o.h * 1.12, size: o.size * 0.78, frown: -14 };
    if (mood === 'strain') o = { ...o, h: o.h * 0.96, size: o.size * 0.8, tilt: o.tilt - 2, frown: o.frown + 17 };
    const brow = (y, bend, dip = 0) => { g.strokeStyle = o.brow; g.lineWidth = m ? 13 : 8; g.beginPath(); g.moveTo(-38, y + bend + (m ? 8 : 0)); g.quadraticCurveTo(10, y - (m ? 9 : 20) + dip, 50, y - bend * 0.3 + (m ? 4 : -2)); g.stroke(); };
    const socket = () => { if (!o.socket) return; const h = g.createRadialGradient(0, 8, 10, 0, 8, 84); h.addColorStop(0, o.socket); h.addColorStop(1, o.socket.replace(/[\d.]+\)$/, '0)')); g.fillStyle = h; g.fillRect(-90, -80, 180, 180); };
    g.save(); g.translate(256 + s * GAP, EY); g.scale(s * (o.big || 1), o.big || 1); // draw the right eye, mirror it for the left
    g.lineCap = 'round';
    if (mood === 'shut' || tight && s < 0) { // closed lid, squeezed when hurt
      socket();
      g.strokeStyle = '#0c090b'; g.lineWidth = o.lash;
      g.beginPath(); g.moveTo(-46, 12); g.quadraticCurveTo(4, tight ? -6 : 34, 54, 6); g.stroke();
      if (tight) { g.beginPath(); g.moveTo(54, 6); g.quadraticCurveTo(10, 14, -30, 34); g.stroke(); }
      if (!m) { g.lineWidth = o.lash * 0.6; for (const [x, y] of [[66, 12], [60, 22]]) { g.beginPath(); g.moveTo(48, 10); g.lineTo(x, y); g.stroke(); } }
      brow(-58, tight ? 24 : 0, tight ? 20 : 0);
      g.restore(); return;
    }
    g.strokeStyle = 'rgba(70,36,40,.35)'; g.lineWidth = 4; g.beginPath(); g.moveTo(-34, -o.h * up * 0.62 - 6); g.quadraticCurveTo(12, -o.h * up - 16, 52, -o.h * up * 0.55 - 8 + o.tilt); g.stroke(); // fold of the lid
    socket();
    const lid = new Path2D(); // almond, higher at the outer corner
    lid.moveTo(-46, 10 + o.droop); lid.bezierCurveTo(-34, -o.h * up, 26, (-o.h - 8) * up, 54, -8 + o.tilt); lid.bezierCurveTo(50, o.h * 0.8, -26, o.h, -46, 10 + o.droop);
    g.fillStyle = o.white; g.fill(lid);
    g.save(); g.clip(lid);
    const i = g.createLinearGradient(0, -o.h, 0, o.h); i.addColorStop(0, o.dark); i.addColorStop(1, o.iris);
    g.fillStyle = i; g.beginPath(); g.ellipse(2, 0, o.size, o.size * 1.25, 0, 0, 7); g.fill();
    g.fillStyle = '#08070a'; g.beginPath(); g.ellipse(2, 0, o.size * 0.42 * (o.slit || 1), o.size * 0.62, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(-60, -70, 130, 70 - o.h * up * 0.35); // shadow from the lid
    g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.ellipse(-10 * s, -o.h * up * 0.38, 8, 11 * (0.4 + up * 0.6), 0.3, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(13 * s, o.h * 0.36, 5, 6, 0, 0, 7); g.fill();
    if (!o.plain) { // fibres in the iris, and a dark edge
      for (let k = 0; k < 26; k++) { const a = k / 26 * TAU, r = o.size; g.strokeStyle = k % 2 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.2)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(2 + Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.62); g.lineTo(2 + Math.cos(a) * r * 0.92, Math.sin(a) * r * 1.15); g.stroke(); }
      g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 4; g.beginPath(); g.ellipse(2, 0, o.size, o.size * 1.25, 0, 0, 7); g.stroke();
    }
    g.restore();
    g.strokeStyle = '#0c090b'; // lashes
    g.lineWidth = o.lash; g.beginPath(); g.moveTo(-46, 10 + o.droop); g.bezierCurveTo(-34, -o.h * up, 26, (-o.h - 8) * up, 54, -8 + o.tilt); g.stroke();
    g.lineWidth = o.lash * 0.6; for (const [x, y] of m ? [[60, -13]] : [[66, -22], [62, -36]]) { g.beginPath(); g.moveTo(50, -10 + o.tilt); g.lineTo(x, y + o.tilt); g.stroke(); }
    g.lineWidth = m ? 2 : 3; g.beginPath(); g.moveTo(44, 14); g.quadraticCurveTo(14, o.h * 0.86, -16, o.h * 0.72); g.stroke();
    if (o.lower && !m) { g.lineWidth = 3.4; for (const [x, k] of [[34, 0.62], [20, 0.78], [6, 0.84]]) { g.beginPath(); g.moveTo(x, o.h * k); g.lineTo(x + 5, o.h * k + 15); g.stroke(); } }
    brow(-o.h * up - 26, o.frown);
    g.restore();
  }
  const glow = (g, x, y, r, color, a) => { const h = g.createRadialGradient(x, y, 4, x, y, r); h.addColorStop(0, css(color, a)); h.addColorStop(1, css(color, 0)); g.fillStyle = h; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const line = (g, w, color, ...pts) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); };

  // big: scale of the eyes, h: how open they are, up: how much of that is above the middle, size: of the iris, tilt, droop: outer and inner corners, frown: how low the brows come.
  // mouth: how far the middle, one corner and the other corner curl up, and half its width, bold: drawn heavily. under, over: what is painted before and after the eyes
  const FACE = {
    // Mascara, two days old
    static: { iris: 0xaeb4c0, dark: 0x3c404b, h: 47, tilt: 4, droop: 4, size: 33, white: '#dedee3', lash: 13, socket: 'rgba(10,8,12,.92)', frown: 2, mouth: [8, 0], over(g) {
      for (const s of SIDES) for (const [dx, long, w] of [[-20, 74, 8], [4, 128, 13], [28, 92, 9]]) {
        const x = 256 + s * (GAP + dx), y = EY + 24, q = g.createLinearGradient(0, y, 0, y + long);
        q.addColorStop(0, 'rgba(9,7,11,.95)'); q.addColorStop(0.7, 'rgba(9,7,11,.8)'); q.addColorStop(1, 'rgba(9,7,11,0)');
        g.strokeStyle = q; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * 7, y + long * 0.5, x + s * 2, y + long); g.stroke();
      }
    } },
    // Three marks under one eye, one for each delivery that went wrong
    slip: { iris: 0xd99a3a, dark: 0x5a3410, h: 40, tilt: -3, droop: 3, size: 31, white: '#e2e0de', lash: 12, socket: 'rgba(24,14,16,.4)', frown: 9, mouth: [2, 0], over(g) { for (let i = 0; i < 3; i++) line(g, 9, 'rgba(196,34,52,.92)', [344 + i * 21, 258 + i * 3], [338 + i * 21, 292 + i * 3]); } },
    // A doll that has been dropped
    vesper: { iris: 0x9a86bd, dark: 0x352748, h: 49, tilt: -3, droop: 5, size: 35, white: '#e9e6ec', lash: 13, lower: true, socket: 'rgba(86,14,44,.62)', frown: 0, lips: '#4a0f22', mouth: [0, 0], over(g) {
      g.lineJoin = 'round';
      for (const [d, c, w] of [[2, 'rgba(255,255,255,.35)', 3], [0, 'rgba(26,16,22,.9)', 4]]) {
        const p = (x, y) => [x + d, y + d];
        line(g, w, c, p(470, 40), p(446, 74), p(456, 102), p(424, 138), p(430, 168)); line(g, w * 0.8, c, p(446, 74), p(420, 66), p(404, 76)); line(g, w * 0.8, c, p(456, 102), p(480, 128));
        line(g, w, c, p(426, 238), p(406, 268), p(414, 290), p(392, 322)); line(g, w * 0.7, c, p(406, 268), p(384, 272), p(374, 288)); line(g, w * 0.7, c, p(414, 290), p(434, 306));
      }
    } },
    // Lost the fight before this one
    road: { iris: 0x7fa65a, dark: 0x2c3f1e, h: 40, tilt: 1, droop: 4, size: 30, white: '#dfdcd6', lash: 12, socket: 'rgba(30,16,22,.5)', frown: 11, mouth: [-3, 9],
      under(g, o) { glow(g, 256 - GAP + 8, EY + 24, 88, 0x5c1e52, 0.5); if (o.male) { g.save(); g.scale(1, 0.62); glow(g, 256, 560, 170, 0x1a1214, 0.34); g.restore(); } },
      over(g) { line(g, 6, 'rgba(150,34,44,.9)', [272, 316], [277, 334]); line(g, 9, 'rgba(168,60,66,.75)', [394, 128], [384, 160]); },
      extra(f) { const h = f.on('head'); ribbon(h, [[-0.072, -0.058, -0.168], [-0.036, -0.06, -0.187], [0, -0.062, -0.1945], [0.036, -0.064, -0.187], [0.072, -0.066, -0.168]], 0.0155, 0xbf9f82, 1); ribbon(h, [[-0.02, -0.061, -0.1955], [0, -0.062, -0.1985], [0.02, -0.063, -0.1955]], 0.012, 0xd9c3a8, 1); } },
    stray: { iris: 0x241a1c, dark: 0x060507, h: 58, tilt: 2, droop: 6, size: 60, white: '#0b090b', plain: true, lash: 11, frown: 0, mouth: [-7, 0], under(g) { for (const s of SIDES) glow(g, 256 + s * 148, 296, 50, 0xe25468, 0.62); } },
    marrow: { iris: 0xa4a8b4, dark: 0x3b3e48, h: 46, tilt: 6, droop: 2, size: 32, white: '#dcdce1', lash: 11, socket: 'rgba(38,26,40,.62)', frown: 10, mouth: [7, 0] },
    hush: { iris: 0x9fc0d4, dark: 0x33434f, h: 32, tilt: -6, droop: 4, size: 27, white: '#d5d8de', lash: 12, socket: 'rgba(20,20,30,.6)', frown: 12, mouth: [7, 0] },
    kestrel: { iris: 0xff3a4c, dark: 0x6d0716, h: 38, tilt: -8, droop: 6, size: 31, slit: 0.55, white: '#efe8ea', lash: 13, socket: 'rgba(60,10,24,.5)', frown: 16, mouth: [7, 7], over(g) { line(g, 6, 'rgba(158,48,62,.8)', [396, 116], [346, 300]); } },
  };
  function mouth(g, o, mood) {
    const [mid, end, start = 0, half = 20] = o.mouth;
    g.strokeStyle = 'rgba(120,64,62,.55)'; g.lineWidth = 4; g.beginPath(); g.moveTo(254, 272); g.lineTo(259, 280); g.stroke(); // nose
    g.strokeStyle = o.lips || (o.bold ? 'rgba(28,10,12,.92)' : 'rgba(110,42,48,.85)'); g.lineWidth = o.bold ? 7 : 5;
    if (mood === 'strain') { // teeth clenched, one side of the mouth pulled further than the other
      g.translate(256, 324); g.scale(1.24, 1.12); g.translate(-256, -324);
      const m = new Path2D(); m.moveTo(226, 319); m.quadraticCurveTo(252, 308, 284, 314); m.quadraticCurveTo(288, 330, 270, 337); m.quadraticCurveTo(246, 342, 230, 333); m.quadraticCurveTo(222, 327, 226, 319);
      g.save(); g.clip(m); g.fillStyle = '#2a0a10'; g.fillRect(216, 300, 80, 48); g.fillStyle = '#e9e4e0'; g.fillRect(216, 304, 80, 19); g.fillRect(216, 330, 80, 14);
      g.strokeStyle = 'rgba(60,20,26,.55)'; g.lineWidth = 2; for (let x = 233; x < 288; x += 10) { g.beginPath(); g.moveTo(x, 304); g.lineTo(x, 323); g.moveTo(x + 4, 330); g.lineTo(x + 4, 344); g.stroke(); } g.restore();
      g.strokeStyle = o.lips || 'rgba(110,42,48,.85)'; g.lineWidth = o.lips ? 7 : 4; g.stroke(m);
      g.strokeStyle = 'rgba(90,44,46,.45)'; g.lineWidth = 4; g.beginPath(); g.moveTo(300, 300); g.quadraticCurveTo(309, 314, 303, 330); g.moveTo(212, 304); g.quadraticCurveTo(204, 316, 209, 330); g.stroke(); // creases beside it
    } else if (mood === 'angry' || mood === 'hurt') { // bared teeth, or an open mouth
      const w = mood === 'angry' ? 30 : 15, h = mood === 'angry' ? 13 : 17, m = new Path2D();
      m.moveTo(256 - w, 322); m.quadraticCurveTo(256, 322 - h * (mood === 'angry' ? 0.7 : 1.1), 256 + w, 322); m.quadraticCurveTo(256 + w * 0.8, 322 + h, 256, 322 + h); m.quadraticCurveTo(256 - w * 0.8, 322 + h, 256 - w, 322);
      g.fillStyle = '#2a0a10'; g.fill(m);
      if (mood === 'angry') { g.save(); g.clip(m); g.fillStyle = '#e9e4e0'; g.fillRect(220, 308, 72, 10); g.fillRect(220, 326, 72, 12); g.strokeStyle = 'rgba(60,20,26,.6)'; g.lineWidth = 2; for (let x = 228; x < 290; x += 9) { g.beginPath(); g.moveTo(x, 306); g.lineTo(x, 340); g.stroke(); } g.restore(); }
      g.strokeStyle = o.lips || 'rgba(110,42,48,.85)'; g.lineWidth = o.lips ? 7 : 4; g.stroke(m);
    } else if (o.lips) {
      g.fillStyle = o.lips; g.beginPath(); g.moveTo(231, 325); g.quadraticCurveTo(244, 311, 256, 318); g.quadraticCurveTo(268, 311, 281, 325); g.quadraticCurveTo(256, 345, 231, 325); g.fill();
      line(g, 3, 'rgba(18,4,10,.85)', [234, 325], [256, 327], [278, 325]);
    } else { g.beginPath(); g.moveTo(256 - half, 326 - start); g.quadraticCurveTo(256, 326 - mid, 256 + half, 326 - end); g.stroke(); }
  }
  // Drawn when first needed: one for each mood of each face, with its eye and brow colours
  MATS.face = (key) => {
    const [id, build, iris, hair, mood] = key.split('.'), F = FACE[id], c = iris === 'own' ? null : parseInt(iris, 16), h = parseInt(hair, 16), k = 0.48 + (h >> 8 & 255) / 255 * 0.28;
    const o = { ...F, male: build === 'm', brow: css(h, 0.9, k), iris: css(c === null ? F.iris : c), dark: c === null ? css(F.dark) : css(c, 1, 0.3), plain: F.plain && c === null };
    const map = canvas(512, 420, (g) => {
      g.lineCap = 'round';
      if (F.under) F.under(g, o);
      for (const s of SIDES) eye(g, s, o, mood);
      g.lineCap = 'round';
      if (F.over) F.over(g, o);
      mouth(g, o, mood);
    });
    return flat(new K.T.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  };
  // Eyes that light up before an attack
  MATS.eyes = () => {
    const m = new K.T.MeshBasicMaterial({ map: canvas(512, 420, (g) => {
      for (const s of SIDES) { const x = 256 + s * GAP, h = g.createRadialGradient(x, EY, 8, x, EY, 46); h.addColorStop(0, '#fff'); h.addColorStop(0.55, 'rgba(255,255,255,.95)'); h.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = h; g.beginPath(); g.ellipse(x, EY, 46, 38, 0, 0, 7); g.fill(); }
    }), transparent: true, depthWrite: false });
    m.color.setRGB(4, 0.18, 0.25);
    return own(flat(m));
  };
  PIECES.face = {};
  const face = (id, o) => { FACE[id] = o; PIECES.face[id] = { main: o.iris, cut(f) {
    const x = K.x;
    loft(f.on('head', `face-${id}.${x.build}.${K.dyed ? ink(o.iris).toString(16) : 'own'}.${x.hair.toString(16)}.calm`), band(0.1, -0.17, 14, 0.0022), { sub: 1, seg: 18, a0: -0.82, a1: 0.82, uv: [1, 1] });
    if (o.extra) o.extra(f);
  } }; };
  for (const [id, o] of Object.entries(FACE)) face(id, o);

  // ---------- Hair ----------
  // Loose hair hangs on three joints so it can swing: down the back and on each side
  const TIES = { hairB: [0, 0.12, 0.05], hairL: [-0.16, 0.12, -0.02], hairR: [0.16, 0.12, -0.02] };
  const RIM = { hairB: [0, -0.03, 0.19], hairL: [-0.19, -0.03, 0], hairR: [0.19, -0.03, 0] }; // from the edge of a cap instead, so that none of it swings out through the top
  // Where it starts, as a height at each angle round the head
  const LINE = [[0, 0.11], [0.5, 0.117], [0.85, 0.098], [1.05, 0.03], [1.2, -0.035], [1.4, -0.035], [1.5, 0.02], [1.72, 0.01], [1.95, -0.08], [2.3, -0.14], [PI, -0.17]];
  const hairline = (a) => { const q = Math.abs(a); let i = 0; while (i < LINE.length - 2 && q > LINE[i + 1][0]) i++; const [p, r] = LINE.slice(i, i + 2); return mix(p[1], r[1], clamp((q - p[0]) / (r[0] - p[0]), 0, 1)); };
  const away = (a, y) => { const p = on(y, a, 0); return V(p.x / 0.2, p.y / 0.214, p.z / 0.198).normalize(); }; // which way a place on the head faces

  // One lock, falling from the scalp and draping over the head. a: angle round it, e: height on it (1.57 is the crown)
  //   layer: how far out it lies, lift: how much it stands up, sweep: sideways, hold: how much it hangs in toward the neck,
  //   weight: how fast it falls, back: how far it stays off the back, over: falls down the chest and not through it,
  //   blunt: cut straight across, rope: round and even, like a loc, knots: thicker and thinner along the way,
  //   fine: how fine the strands in it are, ease: how often its bends are rounded off
  function lock(b, a, e, len, w, o) {
    const x = K.x, n = V(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)), down = V(0, -1, 0), lift = x.cap ? 0 : o.lift || 0;
    const p = n.clone().multiply(V(0.2, 0.214, 0.198)), dir = down.clone().addScaledVector(n, n.y).normalize();
    if (n.y > 0.97) dir.set(Math.sin(a), 0, -Math.cos(a));
    dir.multiplyScalar(1 - lift).addScaledVector(n, lift);
    dir.addScaledVector(V(Math.cos(a), 0, Math.sin(a)), o.sweep || 0).normalize();
    const steps = o.steps || 6, pts = [], q = V(0, 0, 0), hug = 1.03 + (x.cap ? 0 : o.layer || 0);
    for (let i = 0; i <= steps; i++) {
      pts.push(p.clone());
      const out = Math.hypot(p.x, p.z) || 1, hold = o.hold === undefined ? 0.42 : o.hold;
      dir.addScaledVector(down, o.weight === undefined ? 0.55 : o.weight);
      if (p.y < 0.13 && p.y > -0.25) { dir.x -= p.x / out * hold; dir.z -= p.z / out * hold; }
      dir.normalize();
      p.addScaledVector(dir, len / steps);
      q.set(p.x / 0.206, p.y / 0.222, p.z / 0.202);
      const l = q.length();
      if (l < hug) p.multiplyScalar(hug / l);
      if (p.y < -0.06 && p.z > 0.03) p.z = Math.max(p.z, (o.back || 0.1) * clamp((-0.06 - p.y) / 0.22, 0, 1)); // over the collar, not through it
      if (o.over && p.y < -0.22) p.z = Math.min(p.z, -(K.front(p.y + 0.69) + 0.02) * clamp((-0.22 - p.y) / 0.14, 0, 1));
    }
    for (let k = 0; k < (o.ease || 0); k++) for (let i = 2; i < steps; i++) pts[i].multiplyScalar(0.5).addScaledVector(pts[i - 1], 0.25).addScaledVector(pts[i + 1], 0.25);
    const base = o.tone === undefined ? 1 : o.tone, shine = Math.max(0.035, len / steps * 0.95);
    tube(b, pts, o.rope ? (t) => w * (t > 0.98 ? 0.45 : o.knots && Math.round(t * steps) % 2 ? 1 - o.knots : 1) : (t) => w * (t < 0.35 ? 0.62 + t * 1.1 : o.blunt ? (t > 0.99 ? 0.4 : 1) : 1.005 * (1 - ((t - 0.35) / 0.65) ** 1.9)) + 0.0006, {
      seg: 5, flat: o.rope ? 1 : 0.42, color: o.color, uv: o.rope ? [1, 9] : [o.fine || 1, 1], m: o.m,
      shade: o.rope ? (t) => base * (0.75 + (Math.round(t * steps) % 2) * 0.4) : (t) => { const y = pts[Math.round(t * steps)].y; return base * (0.62 + t * 0.5) * (1 + 0.55 * Math.min(1, 0.05 / shine) * Math.exp(-(((y - 0.1) / shine) ** 2))); }, // dark roots, a band of light
    });
    return pts;
  }

  // Somebody's hair, while it is being made
  class Hair {
    constructor(f, seed, color, ties) { Object.assign(this, { f, color, R: rng(seed), b: f.on('head', 'hair'), ties: { ...(K.x.cap ? RIM : TIES), ...ties }, back: Math.max(0.13, K.x.collar) }); }
    on(name) { if (!this.f.joints[name]) this.f.joint(name, 'head', ...this.ties[name]); return this.f.on(name, 'hair'); }
    put(a, e, len, w, o = {}) { return lock(this.b, a, e, len, w, { color: this.color, tone: 0.82 + this.R() * 0.36, fine: this.fine, ...o }); }
    loose(a, e, len, w, o = {}) { // the same, on whichever joint is nearest
      const name = Math.cos(a) > -0.1 ? (Math.sin(a) < 0 ? 'hairL' : 'hairR') : 'hairB', q = this.ties[name];
      return lock(this.on(name), a, e, len, w, { color: this.color, tone: 0.82 + this.R() * 0.36, fine: this.fine, m: new K.T.Matrix4().makeTranslation(-q[0], -q[1], -q[2]), ...o });
    }
    scalp(o = {}) { // the whole of it, from the crown (where rows are closer together) to the hairline
      const P = [], mid = [], shades = [], seg = 48, rows = 14;
      for (let r = 0; r <= rows; r++) {
        mid.push(V(0, mix(0.15, -0.1, r / rows), 0));
        for (let s = 0; s <= seg; s++) { const a = -PI + TAU * s / seg, y = mix(0.2215, hairline(a), 1 - Math.cos(r / rows * PI / 2)); P.push(on(y, a, o.grow || 0.007)); shades.push(o.shade ? o.shade(r / rows, a, y) : 0.62 - r / rows * 0.1); }
      }
      patch(this.b, P, mid, seg, rows, true, shades, { color: this.color, uv: o.uv || [8, 1] });
    }
    // Layers from the nape up. wild: 0 is sleek and 1 a mess
    layers(fall, wild, o = {}) {
      const { R } = this;
      for (let row = 0; row < 4; row++) {
        const n = [13, 14, 14, 12][row], e = [0.05, 0.42, 0.8, 1.15][row];
        for (let i = 0; i < n; i++) {
          const a = 1.12 + (i + R() * 0.7) / n * (TAU - 2.24), len = (typeof fall === 'function' ? fall(a) : fall) + row * 0.075 + R() * (wild ? 0.1 : 0.05);
          this[row < 3 ? 'loose' : 'put'](a, e, len, wild ? 0.036 : 0.046, { layer: row * 0.02, sweep: (R() - 0.5) * (wild ? 1 : 0.35), lift: wild ? R() * 0.4 : 0.04, back: this.back, weight: wild ? 0.42 : 0.55, hold: wild ? 0.22 : 0.42, ...(o.each ? o.each(row, i, a) : null) });
        }
      }
    }
    fringe(n, wild) { // swept from the crown and stopping at the eyes
      const { R } = this;
      for (let i = 0; i < n; i++) {
        const a = -1.05 + i * 2.1 / (n - 1) + (R() - 0.5) * 0.08, edge = Math.abs(a);
        this.put(a, 1.02 + R() * 0.12, 0.2 + edge * 0.05 + R() * (wild ? 0.075 : 0.035), wild ? 0.03 : 0.038, { layer: 0.03 + (i % 2) * 0.022, sweep: (wild ? 0.7 : 0.4) * (R() - 0.4), lift: 0.08 });
      }
    }
    frame(len, o = {}) { // locks either side of the face
      for (const s of SIDES) for (let i = 0; i < 5; i++) this.loose(s * (0.98 + i * 0.12), 0.72, len + this.R() * 0.08 - i * 0.012, 0.034, { layer: 0.045, steps: 8, back: 0, sweep: -s * 0.12, over: len > 0.5, ...o });
    }
    wisps(n, wild) {
      const { R } = this;
      if (!K.x.cap) for (let i = 0; i < n; i++) this.put(R() * TAU, 0.85 + R() * 0.6, 0.12 + R() * 0.12, 0.015, { layer: 0.07, lift: wild ? 0.35 + R() * 0.4 : 0.2, weight: wild ? 0.24 : 0.4, sweep: (R() - 0.5) * 1.2 });
    }
    // Combed flat over the head, from one direction to another. out: how far it stands off on the way
    comb(from, to, w, o = {}) {
      const a = from.clone().normalize(), c = to.clone().normalize(), g = Math.max(0.01, a.angleTo(c)), pts = [], tone = 0.8 + this.R() * 0.36, n = 8;
      for (let i = 0; i <= n; i++) { const t = i / n; pts.push(a.clone().multiplyScalar(Math.sin((1 - t) * g) / Math.sin(g)).addScaledVector(c, Math.sin(t * g) / Math.sin(g)).multiply(V(0.2, 0.214, 0.198)).multiplyScalar(1.035 + (K.x.cap ? 0 : (o.out || 0) * Math.sin(t * PI)))); }
      tube(this.b, pts, (t) => w * (0.35 + 0.65 * Math.sin(Math.min(1, t * 1.5 + 0.1) * PI / 2)) * (1 - t * (o.narrow || 0)), { seg: 5, flat: 0.4, color: o.color || this.color, uv: [1, 1], shade: (t) => tone * (0.62 + 0.42 * Math.sin(Math.min(1, t * 1.25) * PI)) });
    }
    // A tail from wherever it is tied, held by a band
    tail(name, out, n, len, w, o = {}) {
      const { R } = this, b = this.on(name), at = V(...this.ties[name]), in_ = at.clone().multiplyScalar(-0.6);
      for (let i = 0; i < n; i++) {
        const d = out.clone().normalize().add(V((R() - 0.5) * 0.9, (R() - 0.5) * 0.6, (R() - 0.5) * 0.9)).normalize(), p = V((R() - 0.5) * 0.03, (R() - 0.5) * 0.03, (R() - 0.5) * 0.03), pts = [], l = len * (0.78 + R() * 0.3), steps = 9, tone = 0.8 + R() * 0.4;
        for (let k = 0; k <= steps; k++) {
          pts.push(p.clone());
          d.y -= o.weight || 0.42; d.x += (R() - 0.5) * (o.curl || 0.12); d.z += (R() - 0.5) * (o.curl || 0.12); d.normalize(); p.addScaledVector(d, l / steps);
          const y = p.y + at.y, far = V((p.x + at.x) / 0.206, y / 0.222, (p.z + at.z) / 0.202).length();
          if (far < 1.12) p.add(at).multiplyScalar(1.12 / far).sub(at); // off the head and the back
          if (at.z > 0.1 && y < -0.06) p.z = Math.max(p.z, (this.back + 0.02) * clamp((-0.06 - y) / 0.18, 0, 1) - at.z);
        }
        tube(b, pts, (t) => w * (t < 0.25 ? 0.5 + t * 2 : 1.003 * (1 - ((t - 0.25) / 0.75) ** 2.2)) + 0.0006, { seg: 5, flat: 0.5, color: o.color && i % 3 === 0 ? o.color : this.color, uv: [1, 1], centre: in_, shade: (t) => tone * (0.66 + 0.5 * Math.exp(-(((t - 0.22) / 0.16) ** 2)) + t * 0.25) });
      }
      const u = V(0, 1, 0).cross(out).normalize(), v = out.clone().normalize().cross(u);
      ring(this.f.on(name, 'gloss'), out.clone().normalize().multiplyScalar(0.012), 0.027, 0.011, 0x17161a, u, v);
      return { u, v };
    }
  }

  // full: how it looks, front: what still shows under a hood. A helmet is shut and lets none of it out
  const strands = (h) => {
    for (let i = 0; i < 11; i++) h.put(-0.95 + i * 0.19 + h.R() * 0.06, 0.95, 0.15 + h.R() * 0.07, 0.026, { sweep: (h.R() - 0.5) * 0.7 });
    for (const s of SIDES) for (let i = 0; i < 4; i++) h.loose(s * (0.95 + i * 0.1), 0.5, 0.36 + h.R() * 0.16, 0.026, { back: 0 });
  };
  const wisp = (h) => { for (const [a, l] of [[-0.42, 0.24], [0.3, 0.17], [0.52, 0.27]]) h.put(a, 0.85, l, 0.014, { layer: 0.03, lift: 0.25, sweep: a * 0.5 }); };
  const style = (main, seed, full, o = {}) => ({ main, cut(f) {
    const x = K.x, h = new Hair(f, seed, ink(main), o.ties && o.ties(x));
    x.hair = h.color;
    h.scalp(o.scalp);
    if (x.shut) return;
    if (x.hood) (o.front || strands)(h, x); else full(h, x);
  } });

  PIECES.hair = {
    // Ironed flat over one eye, hacked short at the back, red where it was dyed
    static: style(0x232127, 17, (h) => {
      const { R } = h, red = 0x9a1a2c;
      h.layers((a) => 0.13 + 0.1 * Math.max(0, Math.cos(a)), 1, { each: (row, i) => ({ lift: 0.12 + R() * 0.3, sweep: (R() - 0.5) * 0.5, ...(row === 0 || row === 2 && i % 5 === 2 ? { color: red } : null) }) });
      for (let i = 0; i < 6; i++) h.put(0.72 + i * 0.1, 1.1, 0.25 + R() * 0.05, 0.034, { sweep: 0.5, layer: 0.03 + (i % 2) * 0.02, lift: 0.1 }); // the short side of the parting
      for (let i = 0; i < 17; i++) h.put(0.62 - i * 0.105, 1.2 - i * 0.012, 0.27 + Math.sin(i / 16 * PI) * 0.075 + R() * 0.03, 0.037, { sweep: -1.15 + i * 0.05, layer: 0.028 + (i % 3) * 0.019, lift: 0.13, weight: 0.42, steps: 7, color: [4, 5, 11].includes(i) ? red : h.color });
      h.frame(0.36, { hold: 0.3 }); h.wisps(9, 1);
    }),
    // Tied high, out of the way
    slip: style(0x2a2321, 37, (h) => {
      const to = V(h.ties.hairB[0] / 0.2, h.ties.hairB[1] / 0.214, h.ties.hairB[2] / 0.198);
      for (let i = 0; i < 40; i++) { const a = -PI + (i + h.R() * 0.5) / 40 * TAU; h.comb(away(a, hairline(a) - 0.004), to, 0.031, { out: 0.03, narrow: 0.35 }); }
      h.tail('hairB', V(0, K.x.cap ? -0.3 : 0.75, 0.7), 24, 0.66, 0.036);
      for (const s of SIDES) for (let i = 0; i < 2; i++) h.loose(s * (0.66 + i * 0.22), 0.62, 0.4 - i * 0.12, 0.013, { back: 0, layer: 0.05, sweep: s * 0.12, steps: 8 });
    }, { ties: (x) => ({ hairB: x.cap ? [0, -0.075, 0.185] : [0, 0.165, 0.16] }), front: wisp }),
    // Straight to the hips, cut like a curtain
    vesper: style(0x29212b, 53, (h) => {
      const { R } = h, far = Math.max(0.18, h.back + 0.02);
      h.layers(0.42, 0, { each: () => ({ sweep: 0, hold: 0.2 }) });
      for (let i = 0; i < 19; i++) h.loose(PI - 1.35 + i * 0.15, 0.2 + R() * 0.5, 0.9 + R() * 0.12, 0.05, { steps: 12, layer: 0.014, hold: 0.05, back: far + R() * 0.03, blunt: true });
      for (let i = 0; i < 17; i++) { const a = -0.88 + i * 0.11; h.put(a, 1.0, 0.205 + Math.abs(a) * 0.012, 0.03, { layer: 0.032 + (i % 2) * 0.014, lift: 0.06, steps: 7, blunt: true }); }
      for (const s of SIDES) for (let i = 0; i < 6; i++) h.loose(s * (0.92 + i * 0.075), 0.7, 0.35 + (i > 3 ? 0.32 : 0), 0.031, { layer: 0.05, steps: 8, back: 0, blunt: true, hold: 0.3, over: true });
    }, { front(h) { for (let i = 0; i < 13; i++) h.put(-0.84 + i * 0.14, 1.0, 0.2, 0.032, { steps: 7, blunt: true }); for (const s of SIDES) for (let i = 0; i < 4; i++) h.loose(s * (0.92 + i * 0.07), 0.6, 0.34, 0.03, { back: 0, blunt: true, steps: 7 }); } }),
    // Grease, a comb and shaved sides
    road: style(0x2e2420, 61, (h) => {
      const { R } = h;
      for (let i = 0; i < 25; i++) { // front to back over the top
        const s = -0.72 + i * 0.06, pts = [], tone = 0.8 + R() * 0.36, tip = 3.3 + R() * 0.35, rise = (K.x.cap ? 0 : 0.17) * (1 - Math.abs(s) * 0.8);
        for (let k = 0; k <= 11; k++) { const t = k / 11, q = mix(0.56 + Math.abs(s) * 0.15, tip, t); pts.push(V(s * (0.92 - 0.35 * t), Math.sin(q), -Math.cos(q)).normalize().multiply(V(0.2, 0.214, 0.198)).multiplyScalar(1.03 + rise * Math.sin(Math.min(1, t * 1.5 + 0.08) * PI) ** 1.2 + (t > 0.9 ? 0.03 : 0))); }
        tube(h.b, pts, (t) => 0.027 * (0.5 + 0.5 * Math.min(1, t * 5)) * (1 - Math.max(0, t - 0.7) ** 1.4 * 5.2), { seg: 5, flat: 0.45, color: h.color, uv: [1, 1], shade: (t) => tone * (0.6 + 0.55 * Math.exp(-(((t - 0.2) / 0.13) ** 2)) + 0.2 * t) });
      }
      if (!K.x.cap) wisp(h);
    }, { scalp: { grow: 0.005, uv: [14, 3], shade: (t, a, y) => 0.5 + 0.12 * Math.sin(a * 40) * Math.sin(y * 300) }, front: wisp }),
    // Clippers, and two lines cut into the side
    buzz: style(0x3a322e, 3, (h) => {
      for (const y of [0.06, 0.035]) rail(h.b, (a) => y + (a - 1.1) * 0.03, 0.0062, 1.02, 1.95, 0.0032, K.x.skin, { flat: 0.5, shade: () => 0.95 });
    }, { scalp: { grow: 0.0055, uv: [22, 6], shade: (t, a, y) => 0.8 + 0.16 * Math.sin(a * 53 + y * 200) * Math.sin(y * 420) - Math.max(0, t - 0.75) * 0.7 }, front() {} }),
    // Short, rough and pushed forward
    crop: style(0x2c2522, 19, (h) => {
      const { R } = h;
      for (let row = 0; row < 5; row++) for (let i = 0, n = [22, 19, 15, 10, 6][row]; i < n; i++) h.put((i + R()) / n * TAU, [0.62, 0.85, 1.08, 1.3, 1.5][row], 0.07 + R() * 0.035, 0.024, { lift: 0.3 + R() * 0.3, layer: 0.02 + row * 0.012, sweep: (R() - 0.5) * 1.1, weight: 0.3, steps: 4 });
      for (let i = 0; i < 15; i++) h.put(-0.84 + i * 0.12, 0.92, 0.115 + R() * 0.03, 0.024, { layer: 0.03 + (i % 2) * 0.018, lift: 0.2, sweep: (R() - 0.5) * 0.7, steps: 5 });
    }, { scalp: { grow: 0.0055, uv: [16, 4], shade: (t, a, y) => 0.62 + 0.12 * Math.sin(a * 47 + y * 160) }, front(h) { for (let i = 0; i < 9; i++) h.put(-0.72 + i * 0.18, 0.8, 0.09, 0.022, { lift: 0.15, sweep: (h.R() - 0.5) * 0.6 }); } }),
    // Down to the shoulders, a few with steel on
    locs: style(0x2b2324, 23, (h) => {
      const { R } = h, steel = h.f.on('head', 'gloss');
      for (let row = 0; row < 4; row++) for (let i = 0, n = [14, 15, 13, 9][row]; i < n; i++) {
        const a = 1.0 + (i + R() * 0.5) / n * (TAU - 2.0);
        h.loose(a, [0.1, 0.5, 0.88, 1.22][row], 0.3 + row * 0.075 + R() * 0.07, 0.0145, { rope: true, steps: 11, layer: 0.012 + row * 0.024, lift: 0.1, hold: 0.2, sweep: (R() - 0.5) * 0.2, back: h.back });
      }
      for (const s of SIDES) for (let i = 0; i < 6; i++) { // parted in the middle and pushed off the face
        const p = h.put(s * (0.14 + i * 0.16), 1.0 - i * 0.05, 0.42 + R() * 0.06, 0.0145, { rope: true, steps: 13, layer: 0.075, lift: 0.16, sweep: s * (1.5 - i * 0.18), hold: 0.16, weight: 0.4 })[7 + i];
        if (i % 2 === 0) { const d = V(0, 1, 0); knob(steel, p.clone().addScaledVector(d, -0.012), d, [[0, 0.013], [0.002, 0.0175], [0.02, 0.0175], [0.022, 0.013]], 0x85868f, { seg: 10 }); }
      }
    }, { front(h) { for (const s of SIDES) for (let i = 0; i < 4; i++) h.loose(s * (0.86 + i * 0.13), 0.55, 0.36 + h.R() * 0.12, 0.0145, { rope: true, steps: 12, back: 0, sweep: s * 0.1 }); } }),
    // Tied with spikes
    twin: style(0x6b4d70, 71, (h) => {
      const low = K.x.cap;
      for (const s of SIDES) {
        const name = s < 0 ? 'hairL' : 'hairR', t = h.ties[name], to = V(t[0] / 0.2, t[1] / 0.214, t[2] / 0.198), out = V(s, low ? -0.2 : 0.42, 0.3);
        for (let i = 0; i < 15; i++) { const q = 0.52 + i / 14 * 3.05; h.comb(V(s * 0.05, Math.sin(q), -Math.cos(q)), to, 0.034, { out: 0.035, narrow: 0.3 }); } // from the parting
        for (let i = 0; i < 7; i++) { const a = s * (0.55 + i * 0.12); h.comb(away(a, hairline(a) - 0.004), to, 0.028, { out: 0.02, narrow: 0.3 }); }
        const { u, v } = h.tail(name, out, 19, 0.68, 0.036, { curl: 0.3, weight: 0.36 });
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); spike(h.f.on(name, 'gloss'), out.clone().normalize().multiplyScalar(0.012).addScaledVector(d, 0.034), d, 0.024, 0.0075, 0xb4b6bf); }
        for (let i = 0; i < 2; i++) h.loose(s * (0.86 + i * 0.14), 0.7, 0.42 - i * 0.1, 0.022, { back: 0, layer: 0.05, steps: 8 });
      }
      for (let i = 0; i < 13; i++) { const a = -0.78 + i * 0.13; h.put(a, 0.98, 0.17 + Math.abs(a) * 0.09 + h.R() * 0.03, 0.028, { layer: 0.045 + (i % 2) * 0.018, lift: 0.1, sweep: a * 0.35 }); }
    }, { ties: (x) => (x.cap ? { hairL: [-0.165, -0.1, 0.08], hairR: [0.165, -0.1, 0.08] } : { hairL: [-0.185, 0.105, 0.055], hairR: [0.185, 0.105, 0.055] }) }),
    // A knot that is losing the argument
    stray: style(0x6d4a37, 7, (h, x) => {
      h.layers(0.17, 0); h.fringe(14, 0); h.frame(0.42); h.wisps(7, 0);
      if (x.cap) return;
      const { R, b, color } = h;
      ball(b, 0, 0.245, 0.055, 0.085, 0.07, 0.085, color, { uv: [5, 1], shade: () => 0.8 });
      for (let i = 0; i < 24; i++) {
        const a = R() * TAU, e = 0.1 + R() * 1.3, n = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), at = V(0, 0.24, 0.055).addScaledVector(n, 0.055), pts = [], d = n.clone(), l = 0.1 + R() * 0.13;
        for (let k = 0; k <= 5; k++) { pts.push(at.clone()); d.y -= 0.16 + R() * 0.12; d.x += (R() - 0.5) * 0.35; d.normalize(); at.addScaledVector(d, l / 5); }
        tube(b, pts, (t) => 0.014 * (1 - t ** 1.6) + 0.0006, { seg: 5, flat: 0.5, color, uv: [1, 1], centre: V(0, 0.2, 0.05), shade: (t) => 0.7 + t * 0.5 });
      }
    }),
    // Slept in
    marrow: style(0x252425, 13, (h) => { h.layers(0.24, 1); h.fringe(17, 1); h.frame(0.3); h.wisps(26, 1); }),
    // Short at the nape and long at the front
    hush: style(0xd2d3da, 29, (h) => {
      h.layers((a) => 0.09 + 0.2 * Math.max(0, 0.35 + Math.cos(a)), 0, { each: () => ({ sweep: 0, blunt: true }) });
      for (let i = 0; i < 15; i++) { const a = -0.98 + i * 0.14; h.put(a, 1.08, 0.215 + Math.abs(a - 0.25) * 0.045, 0.034, { layer: 0.03 + (i % 2) * 0.02, sweep: (a - 0.25) * 0.35, lift: 0.07 }); }
      h.frame(0.5, { blunt: true, sweep: 0, hold: 0.32, over: true });
    }),
    // White, and to the waist
    kestrel: style(0xe6e5ea, 41, (h) => {
      const { R } = h, far = Math.max(0.19, h.back + 0.01);
      h.layers(0.5, 0);
      for (let i = 0; i < 15; i++) h.loose(PI - 1.15 + i * 0.165, 0.2 + R() * 0.5, 0.85 + R() * 0.24, 0.052, { steps: 12, layer: 0.012, hold: 0.06, back: far + R() * 0.03 });
      h.fringe(14, 0); h.frame(0.62); h.wisps(7, 0);
    }),
  };

  // ---------- Headwear ----------
  MATS.visor = () => { const m = flat(MATS.gloss()); Object.assign(m, { transparent: true, opacity: 0.66, depthWrite: false, shininess: 90 }); m.userData.late = true; return m; };
  MATS.clip = () => flat(TV.Figures.cloth({ ...both(), transparent: true, map: canvas(256, 128, (g) => {
    g.scale(2, 2);
    g.strokeStyle = g.fillStyle = '#f2f0ea'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(18, 32); g.lineTo(100, 32); g.stroke();
    g.beginPath(); g.moveTo(100, 32); g.lineTo(122, 14); g.lineTo(122, 50); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(18, 32, 14, 12, 0, 0, 7); g.fill();
    for (let i = 0; i < 5; i++) { const x = 40 + i * 13; g.beginPath(); g.moveTo(x, 16); g.lineTo(x + 5, 32); g.lineTo(x, 48); g.stroke(); }
    g.fillStyle = '#111'; g.beginPath(); g.arc(14, 29, 3, 0, 7); g.fill();
  }) }));

  PIECES.hat = {
    // Big, loud, and lit in the colour of your blade
    static: { main: 0x34353b, cut(f) {
      const b = f.on('head', 'gloss'), soft = f.on('head'), lit = f.on('head', `glow-${K.x.edge}`), col = ink(0x34353b);
      const arc = (r, y) => Array.from({ length: 21 }, (_, i) => { const a = (i / 20 - 0.5) * PI * 1.04; return V(Math.sin(a) * r, 0.0 + Math.cos(a) * y, 0.006); });
      tube(b, arc(0.252, 0.268), () => 0.02, { seg: 8, flat: 0.36, color: col, uv: [0, 0] }); tube(soft, arc(0.243, 0.256), (t) => 0.017 * (Math.abs(t - 0.5) < 0.34 ? 1 : 0.5), { seg: 8, flat: 0.5, color: 0x141416 });
      for (const s of SIDES) {
        const at = V(s * 0.214, -0.04, 0.01), out = V(s, 0, 0);
        knob(soft, at, out, [[0, 0.05], [0.001, 0.064], [0.01, 0.07], [0.02, 0.066], [0.022, 0.05]], 0x141416, { seg: 22 });
        knob(b, at, out, [[0.019, 0.05], [0.021, 0.063], [0.038, 0.062], [0.047, 0.054], [0.048, 0.04], [0.045, 0.036], [0.045, 0.001]], col, { seg: 24 });
        knob(lit, at, out, [[0.044, 0.0405], [0.0495, 0.0405], [0.0495, 0.0345], [0.044, 0.0345]], 0xffffff, { seg: 24 });
        slab(b, 0.012, 0.08, 0.03, 0.004, 0x9a9ca5, s * 0.254, 0.028, 0.008);
      }
      tube(soft, [V(-0.235, -0.1, 0.0), V(-0.235, -0.17, -0.02), V(-0.2, -0.25, -0.05), V(-0.17, -0.31, -0.07)], () => 0.004, { seg: 5, color: 0x141416, uv: [0, 0] });
    } },
    // Wraps right round. One line of light along the bottom
    slip: { main: 0x2b3038, cut(f) {
      const b = f.on('head', 'gloss'), col = ink(0x2b3038), edge = TV.Looks.EDGES[K.x.edge].css, low = (a) => -0.064 + 0.02 * Math.exp(-((a / 0.2) ** 2)) + Math.abs(a) * 0.012;
      const P = [], mid = [], shades = [], seg = 30, rows = 6;
      for (let r = 0; r <= rows; r++) { const t = r / rows; mid.push(V(0, 0, 0.05)); for (let s = 0; s <= seg; s++) { const a = -1.2 + 2.4 * s / seg; P.push(on(mix(0.038, low(a), t), a, 0.036 - 0.004 * t)); shades.push(0.75 + 0.5 * t); } }
      patch(f.on('head', 'visor'), P, mid, seg, rows, false, shades, { color: new K.T.Color(edge).lerp(new K.T.Color(0x0a0d12), 0.86).getHex(), uv: [0, 0] });
      rail(b, 0.041, 0.037, -1.24, 1.24, 0.0085, col, { flat: 0.8 }); rail(f.on('head', `glow-${K.x.edge}`), low, 0.0335, -1.16, 1.16, 0.0034, 0xffffff);
      for (const s of SIDES) { slab(b, 0.02, 0.05, 0.075, 0.006, col, s * 0.232, 0.002, -0.036, 0, s * 0.12); rail(b, (a) => 0.01 - (Math.abs(a) - 1.5) * 0.02, 0.022, s * 1.5, s * 3.14, 0.009, 0x131417, { flat: 0.4 }); }
    } },
    // An iron halo, more thorns than light
    vesper: { main: 0x6c6d76, cut(f) {
      const b = f.on('head', 'gloss'), col = ink(0x6c6d76), at = V(0, 0.075, 0.215), X = V(1, 0, 0), Y = V(0, 1, 0);
      ring(b, at, 0.262, 0.0075, col, X, Y); ring(b, at, 0.225, 0.004, col, X, Y);
      for (let i = 0; i < 19; i++) {
        const a = (i - 9) * 0.232, d = V(Math.sin(a), Math.cos(a), 0), long = i % 2 ? 0.125 - Math.abs(i - 9) * 0.003 : 0.062;
        spike(b, at.clone().addScaledVector(d, 0.26), d, long, i % 2 ? 0.0115 : 0.0085, col);
        tube(b, [at.clone().addScaledVector(d, 0.225), at.clone().addScaledVector(d, 0.262)], () => 0.003, { seg: 5, color: col, uv: [0, 0], normal: V(0, 0, 1) });
      }
      for (const s of SIDES) tube(b, [V(s * 0.09, 0.1, 0.17), V(s * 0.14, 0.1, 0.21), at.clone().add(V(s * 0.225, 0.02, 0))], () => 0.005, { seg: 6, color: col, uv: [0, 0] });
    } },
    // Pushed up out of the way
    road: { main: 0x2a2122, cut(f) {
      const b = f.on('head', 'gloss'), col = ink(0x2a2122), y = (a) => 0.128 - 0.055 * (1 - Math.cos(a)), brass = 0x8b7a56;
      rail(f.on('head'), y, (a) => 0.021 + 0.01 * Math.cos(a), -PI, PI, 0.0165, col, { flat: 0.3, seg: 8, uv: [2, 14] });
      for (const s of SIDES) {
        const p = on(0.122, s * 0.345, 0.03), out = V(s * 0.26, 0.42, -0.9);
        knob(b, p, out, [[-0.012, 0.05], [0.004, 0.058], [0.02, 0.056], [0.024, 0.05]], col, { seg: 24 }); knob(b, p, out, [[0.018, 0.05], [0.03, 0.052], [0.034, 0.047], [0.03, 0.041], [0.022, 0.041]], brass, { seg: 24 });
        knob(b, p, out, [[0.022, 0.042], [0.029, 0.032], [0.032, 0.016], [0.033, 0.001]], 0x7a1420, { seg: 24 });
      }
      tube(b, [on(0.13, -0.09, 0.055), on(0.135, 0, 0.062), on(0.13, 0.09, 0.055)], () => 0.008, { seg: 6, color: brass, uv: [0, 0] });
    } },
    // Pulled down to the eyebrows
    beanie: { main: 0x3a3135, cap: true, cut(f) {
      const h = f.on('head'), col = ink(0x3a3135), m = new K.T.Matrix4().makeRotationX(0.2), rib = (t, a) => 0.68 + 0.42 * Math.abs(Math.sin(a * 24));
      loft(h, [[0.322, 0.004, 0.004, 0, 0.09], [0.31, 0.072, 0.07, 0, 0.085], [0.262, 0.166, 0.168, 0, 0.055], [0.19, 0.226, 0.232, 0, 0.022], [0.1, 0.242, 0.247, 0, 0.005], [0.04, 0.244, 0.248, 0, 0.002]], { color: col, seg: 96, sub: 4, m, uv: [4, 3], shade: rib, wrinkle: { n: 9, amp: 0.014, f: (t) => 1 - t } });
      loft(h, [[0.102, 0.243, 0.247], [0.098, 0.256, 0.26], [0.045, 0.257, 0.261], [0.03, 0.25, 0.254], [0.028, 0.236, 0.24]], { color: col, seg: 96, sub: 2, m, uv: [4, 1], shade: (t, a) => rib(t, a) * 1.12 });
      const p = V(0.09, 0.066, -0.246).applyMatrix4(m); slab(h, 0.044, 0.026, 0.006, 0.002, 0xb3a792, p.x, p.y, p.z, 0.2, -0.36); slab(h, 0.026, 0.004, 0.008, 0.001, 0x1a191b, p.x, p.y, p.z, 0.2, -0.36);
    } },
    horns: { main: 0x4a4042, cut(f) {
      const b = f.on('head', 'gloss'), col = ink(0x4a4042);
      for (const s of SIDES) {
        const p = [[0.088, 0.175, -0.085], [0.112, 0.225, -0.108], [0.137, 0.27, -0.106], [0.152, 0.312, -0.08], [0.153, 0.35, -0.038], [0.141, 0.376, 0.006], [0.122, 0.39, 0.046]].map(([x, y, z]) => V(s * x, y, z)), pts = [];
        for (let i = 0; i <= 24; i++) { const k = i / 4, j = Math.min(5, Math.floor(k)); pts.push(p[j].clone().lerp(p[j + 1], k - j)); }
        tube(b, pts, (t) => 0.0275 * (1 - t ** 1.25) * (1 + 0.1 * Math.abs(Math.sin(t * 34))) + 0.0006, { seg: 9, color: col, uv: [0, 0], shade: (t) => (0.55 + t * 1.15) * (0.82 + 0.25 * Math.abs(Math.sin(t * 34))) });
      }
    } },
    stray: { cut(f) { // a fishbone over the ear
      const m = new K.T.Matrix4().makeRotationFromEuler(new K.T.Euler(0, 1.05, 0.35)).setPosition(-0.174, 0.07, -0.1), P = [];
      for (const [y, x] of [[0.04, -0.08], [0.04, 0.08], [-0.04, -0.08], [-0.04, 0.08]]) P.push(V(x, y, -0.03));
      patch(f.on('head', 'clip'), P, [V(0, 0.04, 0), V(0, -0.04, 0)], 1, 1, false, [1, 1, 1, 1], { uv: [1, 1], m });
    } },
    hush: { main: 0x343534, hood: true, cut(f) {
      const h = f.on('head');
      loft(h, [[0.262, 0.01, 0.01, 0, 0.05], [0.245, 0.12, 0.14, 0, 0.03], [0.16, 0.226, 0.236, 0, 0.014], [0.02, 0.254, 0.262, 0, 0.018], [-0.13, 0.242, 0.246, 0, 0.026], [-0.24, 0.2, 0.19, 0, 0.03]],
        { seg: 34, a0: 0.8, a1: TAU - 0.8, color: ink(0x343534), fold: { n: 7, amp: 0.03, pow: 0.7 }, wrinkle: { n: 20, amp: 0.016, f: (t) => t }, shade: (t, a) => (1.05 - t * 0.15) * (1 - 0.6 * Math.exp(-(((a - PI) / 0.03) ** 2))) }); // seam down the back
      loft(h, [[0.266, 0.01, 0.01, 0, 0.02], [0.25, 0.13, 0.16, 0, 0.0], [0.2, 0.2, 0.225, 0, 0.0], [0.13, 0.238, 0.262, 0, 0.004]], { seg: 20, a0: -0.95, a1: 0.95, color: ink(0x313231), uv: [2, 1] }); // peak over the brow
      const g = K.x.bulk, wide = fit([[0.52, 0.16, 0.145, 0, 0.022], [0.47, 0.196, 0.165, 0, 0.016], [0.4, 0.218, 0.16, 0, 0.006], [0.34, 0.206, 0.15, 0, 0.001], [0.305, 0.19, 0.135], [0.3, 0.17, 0.12]].map(([y, w, d, x, z]) => [y, w + Math.max(0, g - 0.02), d + Math.max(0, g - 0.02), x, z]));
      loft(f.on('chest'), wide, { seg: 48, sub: 5, color: ink(0x363836), wrinkle: { n: 22, amp: 0.045 }, fold: { n: 7, amp: 0.03, drift: 1 } }); // cowl
    } },
  };

  // ---------- Masks ----------
  MATS.veil = () => { const m = flat(TV.Figures.cloth({ ...both(), transparent: true, depthWrite: false, map: canvas(64, 64, (g) => {
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 3; g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(0, 0, 64, 64);
    for (const k of [-64, 0, 64]) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 64, 64); g.moveTo(k + 64, 0); g.lineTo(k, 64); g.stroke(); }
    g.fillStyle = '#fff'; for (const [x, y] of [[32, 32], [0, 0], [64, 0], [0, 64], [64, 64]]) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  }, true) })); m.userData.late = true; return m; };
  print('grin', 256, 128, (g) => { // drawn on in bleach
    const y = (x) => 62 + ((x - 128) / 104) ** 2 * -30;
    g.fillStyle = '#d6d1c6'; g.strokeStyle = '#121012'; g.lineWidth = 5; g.lineJoin = 'round';
    g.beginPath(); for (let x = 20; x <= 236; x += 6) g[x === 20 ? 'moveTo' : 'lineTo'](x, y(x) - 26 * Math.sqrt(Math.max(0, 1 - ((x - 128) / 112) ** 2)) - 3); for (let x = 236; x >= 20; x -= 6) g.lineTo(x, y(x) + 30 * Math.sqrt(Math.max(0, 1 - ((x - 128) / 112) ** 2)) + 3); g.closePath(); g.fill();
    g.beginPath(); for (let x = 20, i = 0; x <= 236; x += 12, i++) g[i ? 'lineTo' : 'moveTo'](x, y(x) + (i % 2 ? 7 : -7)); g.stroke();
    g.lineWidth = 4; for (let x = 44; x <= 212; x += 24) { g.beginPath(); g.moveTo(x, y(x) - 40); g.lineTo(x, y(x) - 6); g.moveTo(x + 12, y(x + 12) + 6); g.lineTo(x + 12, y(x + 12) + 42); g.stroke(); }
    for (const [x, s] of [[14, 1], [242, -1]]) { g.strokeStyle = '#d6d1c6'; g.lineWidth = 7; g.beginPath(); g.moveTo(x - s * 6, y(x) - 22); g.lineTo(x + s * 10, y(x) + 6); g.stroke(); }
  });

  PIECES.mask = {
    // Two filters and a purge valve
    slip: { main: 0x2b3037, cut(f) {
      const b = f.on('head', 'gloss'), soft = f.on('head'), col = ink(0x2b3037), top = (a) => -0.056 - 0.016 * Math.min(1, Math.abs(a));
      loft(soft, band(-0.052, -0.205, 9, 0.009), { sub: 1, seg: 24, a0: (t) => -1.16 + t * 0.2, a1: (t) => 1.16 - t * 0.2, color: 0x15171a, uv: [0, 0] });
      loft(b, [headAt(-0.066, 0.006), headAt(-0.076, 0.024), headAt(-0.13, 0.034), headAt(-0.178, 0.028), headAt(-0.196, 0.01)], { sub: 3, seg: 20, a0: -0.62, a1: 0.62, color: col, uv: [0, 0], box: 2.3 });
      knob(b, V(0, -0.132, -0.182), V(0, -0.12, -1), [[-0.01, 0.034], [0.012, 0.034], [0.017, 0.03], [0.017, 0.022], [0.012, 0.02], [0.012, 0.001]], 0x4c535d); for (let i = -1; i < 2; i++) slab(b, 0.034, 0.0045, 0.006, 0.001, 0x101114, 0, -0.134 + i * 0.011, -0.1965);
      for (const s of SIDES) {
        const p = on(-0.135, s * 0.72, 0.004), out = V(s * 0.82, -0.28, -0.6);
        knob(b, p, out, [[0, 0.03], [0.012, 0.032], [0.014, 0.043], [0.036, 0.043], [0.041, 0.038], [0.041, 0.001]], col, { seg: 22 }); knob(soft, p, out, [[0.019, 0.0435], [0.0195, 0.0455], [0.0275, 0.0455], [0.028, 0.0435]], 0x8c1a26, { seg: 22 });
        rail(soft, (a) => top(a) - 0.012 + (Math.abs(a) - 1.1) * 0.012, 0.013, s * 1.08, s * PI, 0.0095, 0x15171a, { flat: 0.35 });
      }
      slab(f.on('head', `glow-${K.x.edge}`), 0.016, 0.004, 0.004, 0.001, 0xffffff, 0, -0.088, -0.1975);
    } },
    // Mourning lace
    vesper: { main: 0x1c191f, cut(f) {
      const h = f.on('head'), rings = band(0.142, -0.118, 7, (t) => 0.034 + t * 0.03), col = ink(0x1c191f), fold = { n: 13, amp: 0.014, pow: 0.6 };
      loft(f.on('head', 'veil'), rings, { sub: 2, seg: 60, a0: -1.3, a1: 1.3, color: col, uv: [17, 5], fold });
      tube(h, Array.from({ length: 61 }, (_, i) => surface(rings[7], { fold }, 1, -1.3 + 2.6 * i / 60).p), () => 0.0036, { seg: 5, color: col, uv: [0, 0] });
      rail(h, 0.142, 0.032, -1.32, 1.32, 0.009, col, { flat: 0.6 });
      for (const [a, k] of [[1.0, 1], [1.16, 0.8], [0.86, 0.72]]) { const p = on(0.138, -a, 0.046); for (let i = 0; i < 5; i++) { const q = i / 5 * TAU; ball(h, p.x + Math.sin(q) * 0.012 * k, p.y + Math.cos(q) * 0.012 * k, p.z - 0.004, 0.012 * k, 0.012 * k, 0.009 * k, 0x5a2236, { seg: 8 }); } ball(h, p.x, p.y, p.z - 0.01, 0.009 * k, 0.009 * k, 0.009 * k, 0x7a2f49, { seg: 8 }); } // dried roses
    } },
    // Knotted at the back, grinning at the front
    road: { main: 0x231e20, cut(f) {
      const h = f.on('head'), col = ink(0x231e20), tie = on(-0.1, PI, 0.018);
      loft(h, [headAt(-0.034, 0.006), headAt(-0.04, 0.014), headAt(-0.09, 0.0165), headAt(-0.15, 0.0165), headAt(-0.2, 0.012)], { sub: 4, seg: 34, color: col, wrinkle: { n: 12, amp: 0.012 }, shade: (t) => 1.25 - t * 0.35 });
      loft(h, [[-0.15, 0.162, 0.156, 0, -0.03], [-0.21, 0.13, 0.14, 0, -0.045], [-0.27, 0.07, 0.115, 0, -0.06], [-0.315, 0.03, 0.095, 0, -0.07]], { sub: 4, seg: 18, a0: (t) => -1.25 * (1 - t * 0.75), a1: (t) => 1.25 * (1 - t * 0.75), color: col, wrinkle: { n: 9, amp: 0.03 }, shade: () => 0.9 });
      loft(f.on('head', 'grin'), band(-0.07, -0.18, 8, 0.0215), { sub: 1, seg: 18, a0: -0.66, a1: 0.66, uv: [1, 1], color: 0xffffff });
      ball(h, 0, tie.y, tie.z, 0.022, 0.017, 0.015, col);
      for (const [s, l] of [[-1, 0.15], [1, 0.19]]) ribbon(h, [[0, tie.y, tie.z], [s * 0.03, tie.y - l * 0.3, tie.z + 0.03], [s * 0.045, tie.y - l * 0.7, tie.z + 0.034], [s * 0.065, tie.y - l, tie.z + 0.05]], 0.021, col, 0.4);
    } },
    hush: { main: 0x1a191a, cut(f) { loft(f.on('head'), band(-0.05, -0.205, 8, 0.008), { sub: 1, seg: 26, color: ink(0x1a191a), wrinkle: { n: 9, amp: 0.01 }, shade: (t) => 1.1 - t * 0.45 }); } },
  };

  Object.assign(K, { headAt, band, on, knob, rail, css, line, glow, face, style }); // for crew.js
})();

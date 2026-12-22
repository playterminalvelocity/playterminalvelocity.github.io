// The sculpted characters: smooth bodies with elbows and knees, draped hair and cloth with folds.
// Everything is generated here. Each joint ends up as one mesh per material, so a whole
// character costs fewer draw calls than the blocky ones in avatars.js.
(() => {
  let T, RB, Cloth;
  const PI = Math.PI, cache = {}, shared = new Map();
  const once = (key, make) => { if (!shared.has(key)) shared.set(key, make()); return shared.get(key); };
  const sgn = (v, p) => Math.sign(v) * Math.abs(v) ** p;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;

  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- Geometry ----------
  const buffer = () => ({ p: [], n: [], u: [], c: [], i: [] });

  // A grid of points becomes a smooth surface facing away from the centre of each row
  function patch(b, P, mid, cols, rows, closed, shades, o) {
    const base = b.p.length / 3, N = P.map(() => new T.Vector3()), tris = [];
    const e1 = new T.Vector3(), e2 = new T.Vector3(), W = cols + 1;
    const tri = (x, y, z) => {
      e1.subVectors(P[y], P[x]); e2.subVectors(P[z], P[x]); e1.cross(e2);
      N[x].add(e1); N[y].add(e1); N[z].add(e1); tris.push(x, y, z);
    };
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const a = r * W + c, d = a + W;
      tri(a, d, a + 1); tri(a + 1, d, d + 1);
    }
    let out = 0;
    for (let r = 0; r <= rows; r++) {
      if (closed) { const a = r * W, z = a + cols; N[a].add(N[z]); N[z].copy(N[a]); }
      for (let c = 0; c <= cols; c++) out += N[r * W + c].dot(e1.subVectors(P[r * W + c], mid[r]));
    }
    const flip = out < 0 ? -1 : 1, col = new T.Color(o.color === undefined ? 0xffffff : o.color), uv = o.uv || [5, 4];
    if (uv[0] && Math.max(col.r, col.g, col.b) < 0.06) col.multiplyScalar(1.7); // black cloth, light enough to show its folds
    const turn = o.m && new T.Matrix3().getNormalMatrix(o.m);
    P.forEach((p, i) => {
      const n = N[i].multiplyScalar(flip);
      if (n.lengthSq() < 1e-14) n.subVectors(p, mid[Math.floor(i / W)]);
      if (o.m) { p.applyMatrix4(o.m); n.applyMatrix3(turn); }
      n.normalize();
      const s = shades[i];
      b.p.push(p.x, p.y, p.z); b.n.push(n.x, n.y, n.z); b.c.push(col.r * s, col.g * s, col.b * s);
      b.u.push((i % W) / cols * uv[0], 1 - Math.floor(i / W) / rows * uv[1]);
    });
    // a mirrored matrix turns triangles inside out
    if ((o.m ? o.m.determinant() : 1) * flip < 0) for (let i = 0; i < tris.length; i += 3) b.i.push(base + tris[i], base + tris[i + 2], base + tris[i + 1]);
    else for (const t of tris) b.i.push(base + t);
  }

  const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  function ringAt(rings, k) {
    const i = Math.min(rings.length - 2, Math.floor(k)), f = k - i, at = (j) => rings[clamp(j, 0, rings.length - 1)];
    const out = [0, 0, 0, 0, 0].map((_, q) => spline(at(i - 1)[q] || 0, at(i)[q] || 0, at(i + 1)[q] || 0, at(i + 2)[q] || 0, f));
    out[1] = Math.max(0, out[1]); out[2] = Math.max(0, out[2]);
    return out;
  }

  // A smooth skin over rings of [height, half width, half depth, x, z]. Angle 0 is the front.
  //   box: how square the outline is, fold: { n, amp } pleats that open toward the end,
  //   wrinkle: { n, amp } creases across, a0/a1: only part of the way round
  function surface(ring, o, t, a) {
    const [y, rx, rz, x, z] = ring, pw = 2 / (o.box || 2), f = o.fold, w = o.wrinkle;
    const pleat = f ? Math.sin(a * f.n + (f.at || 0) + (f.drift || 0) * Math.sin(a * 2.3 + t * 2)) * t ** (f.pow || 1.3) : 0;
    const crease = w ? (2 * Math.abs(Math.sin(t * w.n / 2 + Math.sin(a * 2 + (w.at || 0) + t * 3) * 0.8)) - 1.25) * (w.f ? w.f(t) : 1) * 1.5 : 0; // soft folds with sharp valleys
    const k = 1 + (f ? pleat * f.amp : 0) + (w ? crease * w.amp : 0);
    return { p: new T.Vector3(x + sgn(Math.sin(a), pw) * rx * k, y, z - sgn(Math.cos(a), pw) * rz * k), shade: (o.shade ? o.shade(t, a) : 1) * (1 + pleat * 0.4 + crease * 0.38) };
  }
  // Piping along an open edge, or any line down a surface
  function trim(b, rings, o, a, r, color, lift = 0.002) {
    const pts = [], n = 18;
    for (let i = 0; i <= n; i++) { const k = i / n * (rings.length - 1), q = ringAt(rings, k); q[1] += lift; q[2] += lift; pts.push(surface(q, { ...o, shade: null }, i / n, a).p); }
    tube(b, pts, () => r, { seg: 5, color, uv: [1, 6], centre: new T.Vector3(0, pts[0].y, 0) });
  }
  function loft(b, rings, o = {}) {
    const seg = o.seg || 14, sub = o.sub || 3, a0 = o.a0 === undefined ? -PI : o.a0, a1 = o.a1 === undefined ? PI : o.a1;
    const rows = (rings.length - 1) * sub, P = [], mid = [], shades = [];
    for (let r = 0; r <= rows; r++) {
      const ring = ringAt(rings, r / sub), t = r / rows;
      mid.push(new T.Vector3(ring[3], ring[0], ring[4]));
      for (let s = 0; s <= seg; s++) {
        const q = surface(ring, o, t, a0 + (a1 - a0) * s / seg);
        P.push(q.p); shades.push(q.shade);
      }
    }
    patch(b, P, mid, seg, rows, a1 - a0 > 6.28, shades, o);
  }

  // A tapering tube through points. rad(t) is its half width, flat squashes it toward `centre`.
  function tube(b, pts, rad, o = {}) {
    const seg = o.seg || 6, P = [], mid = [], shades = [], tan = new T.Vector3(), nor = new T.Vector3(), side = new T.Vector3();
    pts.forEach((c, i) => {
      const t = i / (pts.length - 1), r = rad(t);
      tan.subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
      nor.copy(o.normal || c).sub(o.centre || new T.Vector3());
      if (nor.lengthSq() < 1e-8) nor.set(0, 0, 1);
      side.crossVectors(tan, nor).normalize(); nor.crossVectors(side, tan).normalize();
      mid.push(c.clone());
      for (let s = 0; s <= seg; s++) {
        const a = s / seg * 2 * PI;
        P.push(c.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(nor, Math.sin(a) * r * (o.flat || 1)));
        shades.push((o.shade ? o.shade(t) : 1) * (0.9 + 0.1 * Math.sin(a)));
      }
    });
    patch(b, P, mid, seg, pts.length - 1, true, shades, o);
  }

  function ball(b, x, y, z, rx, ry, rz, color, o = {}) {
    const rings = [];
    for (let i = 0; i <= 8; i++) { const a = i / 8 * PI; rings.push([y + Math.cos(a) * ry, Math.sin(a) * rx, Math.sin(a) * rz, x, z]); }
    loft(b, rings, { sub: 1, seg: 12, color, uv: [0, 0], ...o });
  }

  // Rounded box, for buckles, soles and armour
  function slab(b, w, h, d, r, color, x, y, z, rx = 0, ry = 0, rz = 0) {
    const g = once(`rb${w},${h},${d},${r}`, () => new RB(w, h, d, 2, r)), base = b.p.length / 3, col = new T.Color(color);
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
    const v = new T.Vector3(), P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); b.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).transformDirection(m); b.n.push(v.x, v.y, v.z);
      b.u.push(0, 0); b.c.push(col.r, col.g, col.b);
      if (!g.index) b.i.push(base + i);
    }
    if (g.index) for (const i of g.index.array) b.i.push(base + i);
  }

  function toGeometry(b) {
    const g = new T.BufferGeometry();
    for (const [name, a, n] of [['position', b.p, 3], ['normal', b.n, 3], ['uv', b.u, 2], ['color', b.c, 3]]) g.setAttribute(name, new T.Float32BufferAttribute(a, n));
    g.setIndex(b.i);
    return g;
  }

  // ---------- Textures ----------
  function canvas(w, h, draw, repeat) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; }
    return t;
  }
  const weave = () => once('weave', () => canvas(128, 128, (g) => { // fine twill
    const R = rng(3);
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) for (let x = 0; x < 128; x += 2) { g.fillStyle = `rgba(0,0,0,${((x + y) % 8 < 4 ? 0.02 : 0.15) + R() * 0.09})`; g.fillRect(x, y, 2, 2); }
    g.fillStyle = '#fff'; g.fillRect(0, 122, 6, 6); g.fillRect(0, 0, 6, 6); // skin and metal use this plain corner
  }, true));
  const strands = () => once('strands', () => canvas(64, 64, (g) => {
    const R = rng(8);
    g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x++) { g.fillStyle = R() < 0.5 ? `rgba(0,0,0,${R() * 0.5})` : `rgba(255,255,255,${R() * 0.6})`; g.fillRect(x, 0, 1, 64); }
  }, true));
  const plaid = () => once('plaid', () => canvas(128, 128, (g) => {
    g.fillStyle = '#4b515b'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(14,16,20,.6)';
    for (const p of [0, 64]) { g.fillRect(p + 10, 0, 20, 128); g.fillRect(0, p + 10, 128, 20); }
    g.fillStyle = 'rgba(190,196,208,.4)';
    for (const p of [0, 64]) { g.fillRect(p + 46, 0, 3, 128); g.fillRect(0, p + 46, 128, 3); }
  }, true));
  const ribs = () => once('ribs', () => canvas(256, 320, (g) => {
    g.fillStyle = '#17171a'; g.fillRect(0, 0, 256, 320);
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
  }));
  const fishbone = () => once('fishbone', () => canvas(256, 128, (g) => {
    g.scale(2, 2);
    g.strokeStyle = g.fillStyle = '#f2f0ea'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(18, 32); g.lineTo(100, 32); g.stroke();
    g.beginPath(); g.moveTo(100, 32); g.lineTo(122, 14); g.lineTo(122, 50); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(18, 32, 14, 12, 0, 0, 7); g.fill();
    for (let i = 0; i < 5; i++) { const x = 40 + i * 13; g.beginPath(); g.moveTo(x, 16); g.lineTo(x + 5, 32); g.lineTo(x, 48); g.stroke(); }
    g.fillStyle = '#111'; g.beginPath(); g.arc(14, 29, 3, 0, 7); g.fill();
  }));

  // ---------- Faces: 512 x 420, eyes at y 206 ----------
  const EY = 206, GAP = 112;
  function eye(g, s, o, mood) {
    if (mood === 'angry') o = { ...o, h: o.h * 0.8, size: o.size * 0.9, droop: o.droop + 6, tilt: o.tilt - 5, frown: o.frown + 22 };
    if (mood === 'hurt') o = { ...o, h: o.h * 1.12, size: o.size * 0.78, frown: -14 };
    g.save(); g.translate(256 + s * GAP, EY); g.scale(s, 1); // draw the right eye, mirror it for the left
    if (mood === 'shut' || mood === 'hurt' && s < 0) { // closed lid, squeezed when hurt
      const tight = mood === 'hurt';
      if (o.socket) { const h = g.createRadialGradient(0, 8, 10, 0, 8, 84); h.addColorStop(0, o.socket); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = h; g.fillRect(-90, -80, 180, 180); }
      g.strokeStyle = '#0c090b'; g.lineCap = 'round'; g.lineWidth = o.lash;
      g.beginPath(); g.moveTo(-46, 12); g.quadraticCurveTo(4, tight ? -6 : 34, 54, 6); g.stroke();
      if (tight) { g.beginPath(); g.moveTo(54, 6); g.quadraticCurveTo(10, 14, -30, 34); g.stroke(); }
      g.lineWidth = o.lash * 0.6; for (const [x, y] of [[66, 12], [60, 22]]) { g.beginPath(); g.moveTo(48, 10); g.lineTo(x, y); g.stroke(); }
      if (o.brow) { g.strokeStyle = o.brow; g.lineWidth = 8; g.beginPath(); g.moveTo(-38, -58 + (tight ? 24 : 0)); g.quadraticCurveTo(10, -78 + (tight ? 20 : 0), 50, -60); g.stroke(); }
      g.restore(); return;
    }
    g.strokeStyle = 'rgba(70,36,40,.35)'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-34, -o.h * 0.62 - 6); g.quadraticCurveTo(12, -o.h - 16, 52, -o.h * 0.55 - 8 + o.tilt); g.stroke(); // fold of the lid
    if (o.socket) { const h = g.createRadialGradient(0, 8, 10, 0, 8, 84); h.addColorStop(0, o.socket); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = h; g.fillRect(-90, -80, 180, 180); }
    const lid = new Path2D(); // almond, higher at the outer corner
    lid.moveTo(-46, 10 + o.droop); lid.bezierCurveTo(-34, -o.h, 26, -o.h - 8, 54, -8 + o.tilt); lid.bezierCurveTo(50, o.h * 0.8, -26, o.h, -46, 10 + o.droop);
    g.fillStyle = o.white; g.fill(lid);
    g.save(); g.clip(lid);
    const i = g.createLinearGradient(0, -o.h, 0, o.h); i.addColorStop(0, o.dark); i.addColorStop(1, o.iris);
    g.fillStyle = i; g.beginPath(); g.ellipse(2, 0, o.size, o.size * 1.25, 0, 0, 7); g.fill();
    g.fillStyle = o.pupil; g.beginPath(); g.ellipse(2, 0, o.size * 0.42 * (o.slit || 1), o.size * 0.62, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(-60, -70, 130, 70 - o.h * 0.35); // shadow from the lid
    g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.ellipse(-10 * s, -o.h * 0.38, 8, 11, 0.3, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(13 * s, o.h * 0.36, 5, 6, 0, 0, 7); g.fill();
    g.restore();
    if (!o.plain) { // fibres in the iris, and a lit lower edge
      g.save(); g.clip(lid);
      for (let k = 0; k < 26; k++) { const a = k / 26 * 6.283, r = o.size; g.strokeStyle = k % 2 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.2)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(2 + Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.62); g.lineTo(2 + Math.cos(a) * r * 0.92, Math.sin(a) * r * 1.15); g.stroke(); }
      g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 4; g.beginPath(); g.ellipse(2, 0, o.size, o.size * 1.25, 0, 0, 7); g.stroke();
      g.restore();
    }
    g.strokeStyle = g.fillStyle = '#0c090b'; g.lineCap = 'round'; // lashes
    g.lineWidth = o.lash; g.beginPath(); g.moveTo(-46, 10 + o.droop); g.bezierCurveTo(-34, -o.h, 26, -o.h - 8, 54, -8 + o.tilt); g.stroke();
    g.lineWidth = o.lash * 0.6; for (const [x, y] of [[66, -22], [62, -36]]) { g.beginPath(); g.moveTo(50, -10 + o.tilt); g.lineTo(x, y + o.tilt); g.stroke(); }
    g.lineWidth = 3; g.beginPath(); g.moveTo(44, 14); g.quadraticCurveTo(14, o.h * 0.86, -16, o.h * 0.72); g.stroke();
    if (o.brow) { g.strokeStyle = o.brow; g.lineWidth = 8; g.beginPath(); g.moveTo(-38, -o.h - 26 + o.frown); g.quadraticCurveTo(10, -o.h - 46, 50, -o.h - 28 - o.frown * 0.3); g.stroke(); }
    g.restore();
  }
  const face = (key) => once(`face-${key}`, () => canvas(512, 420, (g) => {
    const [kind, mood] = key.split('.'), both = (o) => { eye(g, -1, o, mood); eye(g, 1, o, mood); };
    if (kind === 'doll') {
      for (const s of [-1, 1]) { const x = 256 + s * 148, h = g.createRadialGradient(x, 296, 4, x, 296, 50); h.addColorStop(0, 'rgba(226,84,104,.62)'); h.addColorStop(1, 'rgba(226,84,104,0)'); g.fillStyle = h; g.fillRect(x - 60, 240, 120, 110); }
      both({ h: 58, tilt: 2, droop: 6, size: 60, iris: '#241a1c', dark: '#060507', pupil: '#000', white: '#0b090b', plain: true, lash: 11, brow: 'rgba(58,36,28,.8)', frown: 0 });
    } else if (kind === 'tired') {
      both({ h: 46, tilt: 6, droop: 2, size: 32, iris: '#a4a8b4', dark: '#3b3e48', pupil: '#0b0b0f', white: '#dcdce1', lash: 11, socket: 'rgba(38,26,40,.62)', brow: 'rgba(14,14,18,.9)', frown: 10 });
    } else if (kind === 'kestrel') {
      both({ h: 38, tilt: -8, droop: 6, size: 31, iris: '#ff3a4c', dark: '#6d0716', pupil: '#120206', slit: 0.55, white: '#efe8ea', lash: 13, socket: 'rgba(60,10,24,.5)', brow: 'rgba(170,164,172,.9)', frown: 16 });
      g.strokeStyle = 'rgba(158,48,62,.8)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(396, 116); g.lineTo(346, 300); g.stroke();
    } else {
      both({ h: 32, tilt: -6, droop: 4, size: 27, iris: '#9fc0d4', dark: '#33434f', pupil: '#07090c', white: '#d5d8de', lash: 12, socket: 'rgba(20,20,30,.6)', brow: 'rgba(150,150,160,.9)', frown: 12 });
    }
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(120,64,62,.55)'; g.lineWidth = 4; g.beginPath(); g.moveTo(254, 272); g.lineTo(259, 280); g.stroke();
    g.strokeStyle = 'rgba(110,42,48,.85)'; g.lineWidth = 5;
    if (mood === 'angry' || mood === 'hurt') { // bared teeth, or an open mouth
      const w = mood === 'angry' ? 30 : 15, h = mood === 'angry' ? 13 : 17, m = new Path2D();
      m.moveTo(256 - w, 322); m.quadraticCurveTo(256, 322 - h * (mood === 'angry' ? 0.7 : 1.1), 256 + w, 322); m.quadraticCurveTo(256 + w * 0.8, 322 + h, 256, 322 + h); m.quadraticCurveTo(256 - w * 0.8, 322 + h, 256 - w, 322);
      g.fillStyle = '#2a0a10'; g.fill(m);
      if (mood === 'angry') { g.save(); g.clip(m); g.fillStyle = '#e9e4e0'; g.fillRect(220, 308, 72, 10); g.fillRect(220, 326, 72, 12); g.strokeStyle = 'rgba(60,20,26,.6)'; g.lineWidth = 2; for (let x = 228; x < 290; x += 9) { g.beginPath(); g.moveTo(x, 306); g.lineTo(x, 340); g.stroke(); } g.restore(); }
      g.lineWidth = 4; g.stroke(m);
    } else { g.beginPath(); g.moveTo(236, 326); g.quadraticCurveTo(256, kind === 'doll' ? 333 : 319, 276, 326 - (kind === 'kestrel' ? 7 : 0)); g.stroke(); }
  }));
  const glowEyes = () => once('glow-eyes', () => canvas(512, 420, (g) => {
    for (const s of [-1, 1]) { const x = 256 + s * GAP, h = g.createRadialGradient(x, EY, 8, x, EY, 46); h.addColorStop(0, '#fff'); h.addColorStop(0.55, 'rgba(255,255,255,.95)'); h.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = h; g.beginPath(); g.ellipse(x, EY, 46, 38, 0, 0, 7); g.fill(); }
  }));

  // ---------- Materials ----------
  function material(key) {
    return once(`mat-${key}`, () => {
      const both = { side: T.DoubleSide, vertexColors: true };
      if (key === 'body') { const m = new Cloth({ ...both, map: weave() }); m.userData.own = true; return m; }
      if (key === 'hair') return new Cloth({ ...both, map: strands() });
      if (key === 'plaid') return new Cloth({ ...both, map: plaid() });
      if (key === 'ribs') return new Cloth({ map: ribs() });
      if (key === 'clip') return new Cloth({ map: fishbone(), transparent: true, side: T.DoubleSide });
      if (key === 'eyes') { const m = new T.MeshBasicMaterial({ map: glowEyes(), transparent: true, depthWrite: false }); m.color.setRGB(4, 0.18, 0.25); m.userData.own = true; return m; }
      return new T.MeshLambertMaterial({ map: face(key.slice(5)), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    });
  }

  // ---------- Assembly ----------
  class Fig {
    constructor() { this.root = new T.Group(); this.joints = {}; this.bufs = []; }
    joint(name, parent, x, y, z) {
      const g = new T.Group();
      g.name = name; g.position.set(x, y, z);
      (parent ? this.joints[parent] : this.root).add(g);
      this.joints[name] = g;
      return g;
    }
    on(name, mat = 'body') {
      let e = this.bufs.find((q) => q.name === name && q.mat === mat);
      if (!e) this.bufs.push((e = { name, mat, b: buffer() }));
      return e.b;
    }
    done() {
      for (const { name, mat, b } of this.bufs) {
        if (!b.i.length) continue;
        const m = new T.Mesh(toGeometry(b), material(mat));
        m.castShadow = !/^(face|eyes|clip|ribs)/.test(mat);
        if (mat === 'eyes') { m.name = 'eyes'; m.visible = false; }
        if (mat.startsWith('face-')) { m.name = 'face'; this.root.userData.face = mat.slice(5).split('.')[0]; }
        this.joints[name].add(m);
      }
      return this.root;
    }
  }

  const skinTone = { uv: [0, 0] };
  // Head outline by height: [y, half width, half depth, -, z]. Full cheeks and a small chin.
  const HEAD = [[-0.21, 0.004, 0.004, 0, -0.06], [-0.196, 0.074, 0.068, 0, -0.05], [-0.152, 0.139, 0.13, 0, -0.03], [-0.08, 0.186, 0.178, 0, -0.01], [0.02, 0.205, 0.2, 0, 0], [0.11, 0.196, 0.197, 0, 0.005], [0.18, 0.136, 0.142, 0, 0.007], [0.222, 0.004, 0.004, 0, 0.008]];
  function outlineAt(R, y, grow = 0) {
    let i = 0;
    while (i < R.length - 2 && y > R[i + 1][0]) i++;
    const r = ringAt(R, i + clamp((y - R[i][0]) / (R[i + 1][0] - R[i][0]), 0, 1));
    return [y, r[1] + grow, r[2] + grow, 0, r[4]];
  }
  const headAt = (y, grow) => outlineAt(HEAD, y, grow);
  // The chest by height above 1.0, g looser than the body. Shoulders slope down from the neck.
  const torso = (g) => [[-0.17, 0.1, 0.09, 0, 0], [-0.13, 0.142 + g * 0.6, 0.112 + g * 0.6, 0, 0], [-0.06, 0.138 + g, 0.108 + g, 0, 0], [0.05, 0.128 + g, 0.1 + g, 0, 0], [0.17, 0.148 + g * 0.8, 0.112 + g * 0.8, 0, -0.005], [0.27, 0.168 + g * 0.5, 0.112 + g * 0.6, 0, -0.002], [0.34, 0.166 + g * 0.3, 0.1 + g * 0.4, 0, 0.004], [0.385, 0.128, 0.084, 0, 0.008], [0.42, 0.084, 0.068, 0, 0.008], [0.455, 0.058, 0.056, 0, 0.008]];
  // A layer of clothing over it, from one height to another
  const layer = (g, grow, top, low, n = 6) => Array.from({ length: n + 1 }, (_, i) => outlineAt(torso(g), mix(top, low, i / n), grow));
  const headBand = (top, low, n, grow) => Array.from({ length: n + 1 }, (_, i) => headAt(mix(top, low, i / n), grow));

  // One lock of hair, falling from the scalp and draping over the head.
  // a = angle round the head, e = height on it (1.57 = crown)
  // Loose hair hangs on three joints so it can swing: down the back and on each side
  const HAIR = { hairB: [0, 0.12, 0.05], hairL: [-0.16, 0.12, -0.02], hairR: [0.16, 0.12, -0.02] };

  function lock(b, a, e, len, w, o) {
    const n = new T.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)), down = new T.Vector3(0, -1, 0);
    const p = n.clone().multiply(new T.Vector3(0.2, 0.214, 0.198)), dir = down.clone().addScaledVector(n, n.y).normalize();
    if (o.at) p.copy(o.at);
    if (n.y > 0.97) dir.set(Math.sin(a), 0, -Math.cos(a));
    dir.multiplyScalar(1 - (o.lift || 0)).addScaledVector(n, o.lift || 0);
    dir.addScaledVector(new T.Vector3(Math.cos(a), 0, Math.sin(a)), o.sweep || 0).normalize();
    const steps = o.steps || 6, pts = [], q = new T.Vector3(), hug = 1.03 + (o.layer || 0);
    for (let i = 0; i <= steps; i++) {
      pts.push(p.clone());
      const out = Math.hypot(p.x, p.z) || 1, hold = o.hold === undefined ? 0.42 : o.hold; // hangs in toward the neck
      dir.addScaledVector(down, o.weight === undefined ? 0.55 : o.weight);
      if (p.y < 0.13 && p.y > -0.25) { dir.x -= p.x / out * hold; dir.z -= p.z / out * hold; }
      dir.normalize();
      p.addScaledVector(dir, len / steps);
      q.set(p.x / 0.206, p.y / 0.222, p.z / 0.202);
      const l = q.length();
      if (l < hug) p.multiplyScalar(hug / l);
      if (p.y < -0.06 && p.z > 0.03) p.z = Math.max(p.z, (o.back || 0.1) * clamp((-0.06 - p.y) / 0.22, 0, 1)); // over the collar, not through it
    }
    const base = o.tone === undefined ? 1 : o.tone, band = Math.max(0.035, len / steps * 0.95);
    tube(b, pts, (t) => w * (t < 0.35 ? 0.62 + t * 1.1 : 1.005 * (1 - ((t - 0.35) / 0.65) ** 1.9)) + 0.0006, {
      seg: 5, flat: 0.42, color: o.color, uv: [1, 1], m: o.m,
      shade: (t) => { const y = pts[Math.round(t * steps)].y; return base * (0.62 + t * 0.5) * (1 + 0.55 * Math.min(1, 0.05 / band) * Math.exp(-(((y - 0.1) / band) ** 2))); }, // dark roots, a band of light
    });
  }

  function hair(f, style, color) {
    const b = f.on('head', 'hair'), R = rng({ bun: 7, shaggy: 13, long: 41, hooded: 29 }[style]);
    const put = (a, e, len, w, o = {}) => lock(b, a, e, len, w, { color, tone: 0.82 + R() * 0.36, ...o });
    const loose = (a, e, len, w, o = {}) => { // the same, on whichever joint is nearest
      const s = Math.sin(a), name = Math.cos(a) > -0.1 ? (s < 0 ? 'hairL' : 'hairR') : 'hairB', at = HAIR[name];
      if (!f.joints[name]) f.joint(name, 'head', ...at);
      lock(f.on(name, 'hair'), a, e, len, w, { color, tone: 0.82 + R() * 0.36, m: new T.Matrix4().makeTranslation(-at[0], -at[1], -at[2]), ...o });
    };
    // Scalp: all round on top, the back and sides lower down
    loft(b, headBand(0.2215, 0.1, 6, 0.007), { sub: 1, seg: 24, color, shade: () => 0.6, uv: [6, 1] });
    loft(b, headBand(0.1, -0.05, 5, 0.007), { sub: 1, seg: 20, a0: 1.28, a1: 2 * PI - 1.28, color, shade: () => 0.55, uv: [5, 1] });
    loft(b, headBand(-0.05, -0.17, 5, 0.006), { sub: 1, seg: 14, a0: 1.95, a1: 2 * PI - 1.95, color, shade: () => 0.5, uv: [4, 1] }); // under the hair at the back, for when it flies up

    if (style === 'hooded') {
      for (let i = 0; i < 11; i++) put(-0.95 + i * 0.19 + R() * 0.06, 0.95, 0.15 + R() * 0.07, 0.026, { sweep: (R() - 0.5) * 0.7 });
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) loose(s * (0.95 + i * 0.1), 0.5, 0.36 + R() * 0.16, 0.026, { back: 0 });
      return;
    }
    const shag = style === 'shaggy';
    const fall = { bun: 0.17, shaggy: 0.24, long: 0.5 }[style];
    for (let row = 0; row < 4; row++) { // back and sides, from the lowest layer up
      const n = [13, 14, 14, 12][row], e = [0.05, 0.42, 0.8, 1.15][row];
      for (let i = 0; i < n; i++) {
        const a = 1.12 + (i + R() * 0.7) / n * (2 * PI - 2.24);
        const len = fall + row * 0.075 + R() * (shag ? 0.1 : 0.05);
        (row < 3 ? loose : put)(a, e, len, shag ? 0.036 : 0.046, { layer: row * 0.02, sweep: (R() - 0.5) * (shag ? 1 : 0.35), lift: shag ? R() * 0.4 : 0.04, back: 0.13, weight: shag ? 0.42 : 0.55, hold: shag ? 0.22 : 0.42 });
      }
    }
    if (style === 'long') for (let i = 0; i < 15; i++) loose(PI - 1.15 + i * 0.165, 0.2 + R() * 0.5, 0.85 + R() * 0.24, 0.052, { steps: 12, layer: 0.012, hold: 0.06, back: 0.19 + R() * 0.03 });
    // Fringe, swept from the crown and stopping at the eyes
    const n = shag ? 17 : 14;
    for (let i = 0; i < n; i++) {
      const a = -1.05 + i * 2.1 / (n - 1) + (R() - 0.5) * 0.08, edge = Math.abs(a);
      put(a, 1.02 + R() * 0.12, 0.2 + edge * 0.05 + R() * (shag ? 0.075 : 0.035), shag ? 0.03 : 0.038, { layer: 0.03 + (i % 2) * 0.022, sweep: (shag ? 0.7 : 0.4) * (R() - 0.4), lift: 0.08 });
    }
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { // locks framing the face
      loose(s * (0.98 + i * 0.12), 0.72, { bun: 0.42, shaggy: 0.3, long: 0.62 }[style] + R() * 0.08 - i * 0.012, 0.034, { layer: 0.045, steps: 8, back: 0, sweep: -s * 0.12 });
    }
    for (let i = 0; i < (shag ? 26 : 7); i++) { // flyaways
      put(R() * 2 * PI, 0.85 + R() * 0.6, 0.12 + R() * 0.12, 0.015, { layer: 0.07, lift: shag ? 0.35 + R() * 0.4 : 0.2, weight: shag ? 0.24 : 0.4, sweep: (R() - 0.5) * 1.2 });
    }
    if (style === 'bun') {
      ball(b, 0, 0.245, 0.055, 0.085, 0.07, 0.085, color, { uv: [5, 1], shade: () => 0.8 });
      for (let i = 0; i < 24; i++) {
        const a = R() * 2 * PI, e = 0.1 + R() * 1.3, n = new T.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
        const at = new T.Vector3(0, 0.24, 0.055).addScaledVector(n, 0.055), pts = [], d = n.clone(), l = 0.1 + R() * 0.13;
        for (let k = 0; k <= 5; k++) { pts.push(at.clone()); d.y -= 0.16 + R() * 0.12; d.x += (R() - 0.5) * 0.35; d.normalize(); at.addScaledVector(d, l / 5); }
        tube(b, pts, (t) => 0.014 * (1 - t ** 1.6) + 0.0006, { seg: 5, flat: 0.5, color, uv: [1, 1], centre: new T.Vector3(0, 0.2, 0.05), shade: (t) => 0.7 + t * 0.5 });
      }
      const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(0, 1.05, 0.35)).setPosition(-0.174, 0.07, -0.1);
      const P = [], q = f.on('head', 'clip'); // fishbone clip over the ear
      for (const [y, x] of [[0.04, -0.08], [0.04, 0.08], [-0.04, -0.08], [-0.04, 0.08]]) P.push(new T.Vector3(x, y, -0.03));
      patch(q, P, [new T.Vector3(0, 0.04, 0), new T.Vector3(0, -0.04, 0)], 1, 1, false, [1, 1, 1, 1], { uv: [1, 1], m });
    }
  }

  // A closed hand round a grip that runs along Y, fingers wrapping across the front (-Z)
  function fist(b, m, color, k = 1) {
    const at = (x, y, z) => new T.Vector3(x * k, y * k, z * k);
    ball(b, 0.014 * k, 0, 0.012 * k, 0.026 * k, 0.041 * k, 0.03 * k, color, { m });
    for (let i = 0; i < 4; i++) {
      const y = 0.028 - i * 0.0185, r = [0.0098, 0.0104, 0.01, 0.0088][i] * k;
      tube(b, [at(0.036, y, 0.008), at(0.034, y - 0.001, -0.02), at(0.014, y - 0.002, -0.037), at(-0.012, y - 0.003, -0.034), at(-0.025, y - 0.003, -0.014), at(-0.02, y - 0.003, 0.004)], (t) => r * (t > 0.9 ? 0.55 : 1.05 - t * 0.15), { seg: 6, color, uv: [0, 0], m, normal: new T.Vector3(0, 1, 0) });
    }
    tube(b, [at(0.012, 0.016, 0.034), at(-0.012, 0.028, 0.026), at(-0.026, 0.034, 0.004), at(-0.026, 0.034, -0.02)], (t) => (t > 0.9 ? 0.006 : 0.0118 - t * 0.002) * k, { seg: 6, color, uv: [0, 0], m, normal: new T.Vector3(0, 1, 0) });
  }

  // Shared body. Feet at 0, eyes about 1.66, and the head stays inside the headshot zone.
  function body(o) {
    const f = new Fig();
    f.joint('rig', null, 0, 0, 0);
    f.joint('chest', 'rig', 0, 1.0, 0);
    f.joint('head', 'chest', 0, 0.69, 0);
    for (const [n, s] of [['L', -1], ['R', 1]]) {
      f.joint(`leg${n}`, 'rig', s * 0.088, 0.9, 0); f.joint(`knee${n}`, `leg${n}`, 0, -0.41, 0);
      f.joint(`foot${n}`, `knee${n}`, 0, -0.4, 0).userData.sole = [0.08, -0.185, 0.1, 0.045]; // see under() in stance.js
      f.joint(`arm${n}`, 'chest', s * 0.176, 0.35, 0); f.joint(`elbow${n}`, `arm${n}`, 0, -0.27, 0); f.joint(`hand${n}`, `elbow${n}`, 0, -0.275, 0);

      const leg = f.on(`leg${n}`), shin = f.on(`knee${n}`), arm = f.on(`arm${n}`), fore = f.on(`elbow${n}`), w = o.trousers ? 1 : 0;
      loft(leg, [[0.042, 0.004, 0.004], [0.03, 0.04, 0.05], [-0.01, 0.066, 0.08], [-0.06, 0.08, 0.094], [-0.14, 0.081 + w * 0.01, 0.094 + w * 0.008], [-0.28, 0.07 + w * 0.014, 0.077 + w * 0.014], [-0.4, 0.06 + w * 0.015, 0.064 + w * 0.016], [-0.445, 0.05, 0.052], [-0.466, 0.032, 0.034], [-0.474, 0.003, 0.003]], // rounded off, for when the knee is bent double
        { color: o.legs, sub: 4, shade: (t) => 1 - t * 0.12, wrinkle: o.trousers ? { n: 34, amp: 0.035, at: s, f: (t) => 0.3 + (t - 0.45) ** 2 * 3 } : null });
      loft(shin, [[0.064, 0.003, 0.003], [0.056, 0.034, 0.036], [0.034, 0.053 + w * 0.006, 0.056 + w * 0.006], [0.0, 0.06 + w * 0.012, 0.064 + w * 0.012], [-0.1, 0.06 + w * 0.012, 0.07 + w * 0.01, 0, 0.012], [-0.24, 0.048 + w * 0.02, 0.054 + w * 0.02, 0, 0.008], [-0.4, 0.042 + w * 0.032, 0.046 + w * 0.034]],
        { color: o.legs, sub: 5, wrinkle: o.trousers ? { n: 40, amp: 0.05, at: -s, f: (t) => 0.25 + t ** 2 } : null });
      // Boot: the shaft on the shin, then ankle, instep and toe on a joint of their own
      const top = o.bootTop || -0.27, over = w && top > -0.3 ? 0.017 : 0, foot = f.on(`foot${n}`); // tall boots go over the trousers
      const boot = { color: o.boots, seg: 16, box: 2.2, uv: [0, 0] };
      loft(shin, [[top, 0.064 + over, 0.07 + over, 0, 0.006], [Math.min(top - 0.03, -0.3), 0.062 + over, 0.067 + over, 0, 0.004], [-0.365, 0.058 + over, 0.068 + over * 0.8, 0, -0.002], [-0.41, 0.048, 0.054, 0, 0]], { ...boot, shade: (t) => 0.85 + t * 0.2, wrinkle: { n: 11, amp: 0.02 } });
      loft(foot, [[0.07, 0.03, 0.036, 0, 0], [0.05, 0.052 + over, 0.062 + over * 0.8, 0, 0], [0.025, 0.058 + over, 0.072 + over * 0.8, 0, -0.006], [-0.015, 0.062, 0.102, 0, -0.03], [-0.052, 0.067, 0.128, 0, -0.05], [-0.078, 0.068, 0.134, 0, -0.053]], { ...boot, shade: (t) => 1 + t * 0.2, wrinkle: { n: 9, amp: 0.02 } });
      loft(foot, [[-0.074, 0.072, 0.138, 0, -0.053], [-0.092, 0.074, 0.141, 0, -0.054], [-0.099, 0.07, 0.136, 0, -0.053], [-0.1, 0.004, 0.004, 0, -0.053]], { color: 0x08080a, seg: 16, sub: 1, box: 2.3, uv: [0, 0] });

      const puff = o.puff || 0;
      // Shoulder rolls into the chest; sleeves crease at the elbow and gather at the wrist
      loft(arm, [[0.052, 0.004, 0.004, -s * 0.034], [0.044, 0.032, 0.042, -s * 0.026], [0.016, 0.054 + puff * 0.6, 0.062 + puff * 0.7, -s * 0.008], [-0.05, 0.054 + puff, 0.06 + puff], [-0.14, 0.046 + puff, 0.051 + puff], [-0.24, 0.041 + puff, 0.045 + puff], [-0.29, 0.039 + puff, 0.042 + puff], [-0.315, 0.026, 0.028], [-0.324, 0.003, 0.003]],
        { color: o.sleeve || o.top, seg: 16, sub: 4, wrinkle: { n: 34, amp: 0.05, at: s, f: (t) => t ** 1.6 } });
      loft(fore, [[0.05, 0.003, 0.003], [0.04, 0.026, 0.028], [0.012, 0.042 + puff, 0.045 + puff], [-0.07, 0.042 + puff * 1.1, 0.046 + puff * 1.1], [-0.15, 0.038 + puff * 1.5, 0.041 + puff * 1.5], [-0.2, 0.037 + puff * 1.8, 0.04 + puff * 1.8], [-0.216, 0.034 + puff * 0.6, 0.036 + puff * 0.6]],
        { color: o.sleeve || o.top, seg: 16, sub: 5, wrinkle: { n: 44, amp: 0.055, at: s * 2, f: (t) => 0.35 + Math.abs(t - 0.4) * 1.3 }, shade: (t) => 1 - t * 0.1 });
      loft(fore, [[-0.208, 0.034, 0.036], [-0.212, 0.036 + puff * 0.35, 0.038 + puff * 0.35], [-0.236, 0.035 + puff * 0.3, 0.037 + puff * 0.3], [-0.24, 0.027, 0.029]],
        { color: o.cuff || o.sleeve || o.top, seg: 32, sub: 2, shade: (t, a) => 0.75 + 0.3 * Math.abs(Math.sin(a * 8)) }); // ribbed cuff
      loft(fore, [[-0.2, 0.026, 0.024], [-0.25, 0.024, 0.022], [-0.28, 0.02, 0.02]], { color: o.skin, seg: 10, sub: 1, ...skinTone });
      fist(f.on(`hand${n}`), new T.Matrix4().makeRotationX(-PI / 2).scale(new T.Vector3(s, 1, 1)), o.skin, 1.12);
    }
    const c = f.on('chest'), g = o.loose || 0; // heights here are above 1.0
    loft(c, torso(g),
      { color: o.top, seg: 26, sub: 4, box: 2.1, wrinkle: { n: 26, amp: 0.022, f: (t) => 0.25 + (1 - t) ** 2 * 1.1 }, shade: (t, a) => (0.8 + t * 0.26) * (1 - 0.3 * Math.exp(-(((Math.abs(a) - 1.57) / 0.4) ** 2)) * (t > 0.3 ? 1 : 0.4)) }); // darker under the arms
    for (const s of [-1, 1]) ball(c, s * 0.124, 0.325, 0.002, 0.08, 0.06, 0.066 + g * 0.4, o.sleeve || o.top, { uv: [2, 2] }); // shoulders, bridging chest and sleeve
    loft(c, [[0.4, 0.056, 0.056, 0, 0.008], [0.46, 0.047, 0.048, 0, 0.006], [0.55, 0.045, 0.046, 0, 0]], { color: o.skin, seg: 12, sub: 1, shade: () => 0.8, ...skinTone });

    const h = f.on('head');
    loft(h, headBand(0.222, -0.21, 20, 0), { sub: 1, seg: 28, color: o.skin, shade: (t) => 1 - Math.max(0, t - 0.88) * 2.2, ...skinTone });
    for (const s of [-1, 1]) ball(h, s * 0.2, -0.045, 0.016, 0.016, 0.036, 0.024, o.skin, { shade: () => 0.92 });
    loft(f.on('head', `face-${o.face}.calm`), headBand(0.1, -0.17, 14, 0.0022), { sub: 1, seg: 18, a0: -0.82, a1: 0.82, uv: [1, 1] });
    ball(h, 0, -0.077, -0.176, 0.0105, 0.017, 0.0125, o.skin, { seg: 10, shade: () => 1.04 }); // nose
    loft(f.on('head', 'eyes'), headBand(0.1, -0.17, 14, 0.005), { sub: 1, seg: 18, a0: -0.82, a1: 0.82, uv: [1, 1] });
    return f;
  }

  // Cloth hanging from the waist or neck, on its own joint so it can stream behind
  const hang = (f, name, y, z = 0, parent = 'rig') => { f.joint(name, parent, 0, y, z); return f.on(name); };

  function scarf(f, color, k = 1) {
    const b = f.on('chest');
    for (const [y, r, w, tilt] of [[0.425, 0.104, 0.043, 0.1], [0.475, 0.09, 0.04, -0.12]]) {
      const pts = Array.from({ length: 21 }, (_, i) => { const a = i / 20 * 2 * PI; return new T.Vector3(Math.sin(a) * r * k, y - Math.cos(a) * tilt * 0.22 + Math.sin(a * 3) * 0.006, 0.006 - Math.cos(a) * r * k); });
      tube(b, pts, (t) => w * (1 + 0.1 * Math.sin(t * 40)), { seg: 8, flat: 0.8, color, uv: [2, 5], centre: new T.Vector3(0, y, 0), shade: (t) => 0.85 + 0.2 * Math.sin(t * 40) });
    }
  }
  function ribbon(b, pts, w, color, tip = 0.8) { // flat strip of cloth
    tube(b, pts.map((p) => new T.Vector3(...p)), (t) => w * (1 - (1 - tip) * t), { seg: 6, flat: 0.17, color, uv: [1, 4], centre: new T.Vector3(0, pts[0][1], 0), shade: (t) => 1.05 - 0.25 * Math.sin(t * 9) ** 2 });
  }
  function feathers(b, at, out, n, R, color, size = 1) {
    for (let i = 0; i < n; i++) {
      const p = at.clone().add(new T.Vector3((R() - 0.5) * 0.03, (R() - 0.5) * 0.04, (R() - 0.5) * 0.03)), d = out.clone().add(new T.Vector3((R() - 0.5) * 1.3, (R() - 0.6) * 0.9, (R() - 0.5) * 1.1)).normalize(), pts = [];
      for (let k = 0; k <= 3; k++) { pts.push(p.clone()); d.y -= 0.22; d.normalize(); p.addScaledVector(d, (0.018 + R() * 0.012) * size); }
      tube(b, pts, (t) => 0.0125 * size * (1 - t ** 1.5) + 0.0005, { seg: 4, flat: 0.35, color, uv: [1, 1], normal: out, shade: (t) => (0.5 + t * 0.62) * (0.85 + R() * 0.25) });
    }
  }

  // ---------- The cast ----------
  const CAST = {
    // Stray: hoodie, wool scarf, pleated skirt over shorts, tights and tall buckled boots
    gunner() {
      const f = body({ skin: 0xe8c4b2, top: 0x2c2b2c, legs: 0x6b5142, boots: 0x4b2a1c, face: 'doll', puff: 0.013, loose: 0.018, bootTop: -0.12 });
      const c = f.on('chest');
      loft(c, [[-0.03, 0.15, 0.121], [-0.07, 0.166, 0.138], [-0.1, 0.17, 0.142], [-0.118, 0.158, 0.13]], { color: 0x2c2b2c, seg: 24, sub: 4, wrinkle: { n: 12, amp: 0.03 } }); // bags over the hem
      loft(c, [[-0.105, 0.16, 0.13], [-0.113, 0.17, 0.141], [-0.146, 0.172, 0.144], [-0.152, 0.162, 0.134]], { color: 0x252425, seg: 96, shade: (t, a) => 0.65 + 0.45 * Math.abs(Math.sin(a * 24)) }); // ribbed hem
      loft(c, [[0.36, 0.13, 0.05, 0, 0.1], [0.4, 0.15, 0.075, 0, 0.115], [0.46, 0.13, 0.07, 0, 0.12], [0.49, 0.07, 0.03, 0, 0.115]], { color: 0x272627, seg: 16, wrinkle: { n: 9, amp: 0.05 } }); // hood lying on the back
      const pocket = layer(0.018, 0.007, 0.06, -0.06), wide = { a0: -0.72, a1: 0.72 }; // front pocket with stitched edges
      loft(c, pocket, { ...wide, color: 0x353436, seg: 14 });
      for (const s of [-1, 1]) {
        trim(c, pocket, {}, s * 0.72, 0.0035, 0x1a191a);
        ribbon(c, [[s * 0.034, 0.36, -0.13], [s * 0.04, 0.29, -0.142], [s * 0.037, 0.21, -0.146], [s * 0.041, 0.15, -0.142]], 0.0055, 0xa79c8e, 1); // drawstrings
        ball(c, s * 0.041, 0.145, -0.142, 0.006, 0.011, 0.006, 0x8f9096);
        trim(c, layer(0.018, 0.001, 0.33, -0.06), {}, s * 1.57, 0.003, 0x1c1b1c); // side seams
      }
      scarf(f, 0x7a5140);
      const tail = hang(f, 'tail', 0.41, -0.1, 'chest');
      ribbon(tail, [[-0.05, 0, 0], [-0.07, -0.08, -0.045], [-0.075, -0.18, -0.05], [-0.07, -0.29, -0.044]], 0.05, 0x7a5140, 0.95);
      ribbon(tail, [[-0.015, 0, -0.008], [-0.012, -0.07, -0.052], [-0.004, -0.15, -0.054], [0.0, -0.21, -0.05]], 0.046, 0x684334, 0.95);
      f.joint('skirt', 'rig', 0, 0.9, 0).userData.row = 73; // one more than seg below
      loft(f.on('skirt', 'plaid'), [[0.02, 0.15, 0.12], [-0.045, 0.176, 0.146], [-0.13, 0.204, 0.182], [-0.2, 0.23, 0.212]], { seg: 72, fold: { n: 18, amp: 0.05, pow: 0.8 }, uv: [6, 1.4] });
      for (const n of ['L', 'R']) {
        loft(f.on(`leg${n}`), [[0.034, 0.042, 0.052], [-0.01, 0.07, 0.084], [-0.06, 0.085, 0.099], [-0.13, 0.087, 0.1], [-0.185, 0.084, 0.094], [-0.19, 0.074, 0.084]], { color: 0x1d1c1e, seg: 16, wrinkle: { n: 12, amp: 0.03 } }); // shorts
        const s = f.on(`knee${n}`);
        loft(s, [[-0.06, 0.062, 0.07, 0, 0.01], [-0.075, 0.07, 0.078, 0, 0.01], [-0.105, 0.07, 0.078, 0, 0.01], [-0.13, 0.064, 0.072, 0, 0.008]], { color: 0x9a9ba0, seg: 16, wrinkle: { n: 14, amp: 0.02 } }); // sock over the boot top
        for (const y of [-0.17, -0.3]) {
          loft(s, [[y + 0.014, 0.066, 0.071, 0, 0.005], [y, 0.069, 0.074, 0, 0.005], [y - 0.014, 0.066, 0.071, 0, 0.005]], { color: 0x2c1810, seg: 16, sub: 2, uv: [0, 0] });
          slab(s, 0.03, 0.034, 0.012, 0.004, 0xb9b2a4, (n === 'L' ? -1 : 1) * 0.045, y, -0.056, 0, n === 'L' ? 0.75 : -0.75);
        }
      }
      hair(f, 'bun', 0x6d4a37);
      return f;
    },

    // Marrow: long black coat open over a ribcage print, feathered collar
    duelist() {
      const f = body({ skin: 0xddccc6, top: 0x232223, sleeve: 0x2b2a2b, legs: 0x222122, boots: 0x191819, face: 'tired', trousers: true, puff: 0.007, loose: 0.004, bootTop: -0.34 });
      const c = f.on('chest'), R = rng(5), h = f.on('chest', 'hair'), V = (x, y, z) => new T.Vector3(x, y, z);
      loft(f.on('chest', 'ribs'), layer(0.004, 0.006, 0.4, -0.08), { seg: 14, a0: -0.62, a1: 0.62, box: 2.1, uv: [1, 1] });
      loft(c, layer(0.004, 0.016, 0.41, -0.125), { seg: 30, sub: 4, a0: 0.52, a1: 2 * PI - 0.52, color: 0x333234, box: 2.1, wrinkle: { n: 26, amp: 0.024, f: (t) => 0.3 + t * t } });
      for (const s of [-1, 1]) { // stitched front edges, buttons and side seams
        const edge = layer(0.004, 0.018, 0.3, -0.125);
        loft(c, edge, { seg: 4, a0: s * 0.5, a1: s * 0.76, color: 0x3d3b3e, box: 2.1 });
        trim(c, edge, { box: 2.1 }, s * 0.5, 0.004, 0x151415); trim(c, layer(0.004, 0.016, 0.34, -0.12), { box: 2.1 }, s * 1.62, 0.003, 0x171617);
        for (let i = 0; i < 4; i++) { const q = surface(outlineAt(torso(0.004), 0.17 - i * 0.075, 0.021), { box: 2.1 }, 0, s * 0.63).p; ball(c, q.x, q.y, q.z, 0.008, 0.008, 0.005, 0xa9a9b2); }
      }
      const t = hang(f, 'coat', 0.88);
      loft(t, [[0, 0.17, 0.139], [-0.05, 0.183, 0.153], [-0.14, 0.194, 0.168], [-0.32, 0.228, 0.208], [-0.5, 0.27, 0.256]], { seg: 72, sub: 5, a0: 0.42, a1: 2 * PI - 0.42, color: 0x313032, fold: { n: 11, amp: 0.085, drift: 0.8 }, shade: (k, a) => (1 - k * 0.12) * (1 - 0.7 * k * Math.exp(-(((a - PI) / 0.05) ** 2))) });
      loft(c, [[-0.094, 0.162, 0.134], [-0.099, 0.17, 0.142], [-0.13, 0.171, 0.143], [-0.135, 0.163, 0.135]], { seg: 28, sub: 1, color: 0x121113, uv: [0, 0] }); // belt
      slab(c, 0.045, 0.036, 0.012, 0.004, 0xb8b8c0, 0, -0.115, -0.144);
      for (let i = 0; i < 20; i++) { const a = 0.5 + i / 19 * (2 * PI - 1); feathers(h, V(Math.sin(a) * 0.125, 0.43, -Math.cos(a) * 0.1), V(Math.sin(a), 0.35, -Math.cos(a)), 6, R, 0xc6c1b8, 1.35); }
      for (const s of [-1, 1]) for (let i = 0; i < 14; i++) feathers(h, V(s * (0.118 - i * 0.0012), 0.39 - i * 0.034, -0.105 - Math.sin(i / 13 * 2.6) * 0.022), V(s * 0.5, -0.2, -0.8), 5, R, 0xbcb7ae, 1.15);
      for (const n of ['L', 'R']) for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI; feathers(f.on(`elbow${n}`, 'hair'), V(Math.sin(a) * 0.045, -0.215, Math.cos(a) * 0.045), V(Math.sin(a), 0, Math.cos(a)), 3, R, 0x8f8b84, 0.9); }
      hair(f, 'shaggy', 0x252425);
      return f;
    },

    // Hush: deep hood, half mask, long coat with straps
    sniper() {
      const f = body({ skin: 0xdcc8bf, top: 0x2f302f, legs: 0x252425, boots: 0x1b1a1b, face: 'mask', trousers: true, puff: 0.011, loose: 0.012, bootTop: -0.2 });
      const c = f.on('chest'), h = f.on('head');
      loft(h, headBand(-0.05, -0.2, 8, 0.008), { sub: 1, seg: 26, color: 0x131213, wrinkle: { n: 9, amp: 0.01 }, shade: (t) => 1.3 - t * 0.5 }); // mask
      loft(h, [[0.262, 0.01, 0.01, 0, 0.05], [0.245, 0.12, 0.14, 0, 0.03], [0.16, 0.226, 0.236, 0, 0.014], [0.02, 0.254, 0.262, 0, 0.018], [-0.13, 0.242, 0.246, 0, 0.026], [-0.24, 0.2, 0.19, 0, 0.03]],
        { seg: 34, a0: 0.8, a1: 2 * PI - 0.8, color: 0x343534, fold: { n: 7, amp: 0.03, pow: 0.7 }, wrinkle: { n: 20, amp: 0.016, f: (t) => t }, shade: (t, a) => (1.05 - t * 0.15) * (1 - 0.6 * Math.exp(-(((a - PI) / 0.03) ** 2))) }); // seam down the back
      loft(h, [[0.266, 0.01, 0.01, 0, 0.02], [0.25, 0.13, 0.16, 0, 0.0], [0.2, 0.2, 0.225, 0, 0.0], [0.13, 0.238, 0.262, 0, 0.004]], { seg: 20, a0: -0.95, a1: 0.95, color: 0x313231, uv: [2, 1] }); // peak over the brow
      loft(c, [[0.52, 0.16, 0.145, 0, 0.022], [0.47, 0.196, 0.165, 0, 0.016], [0.4, 0.218, 0.16, 0, 0.006], [0.34, 0.206, 0.15, 0, 0.001], [0.305, 0.19, 0.135], [0.3, 0.17, 0.12]], { seg: 48, sub: 5, color: 0x363836, wrinkle: { n: 22, amp: 0.045 }, fold: { n: 7, amp: 0.03, drift: 1 } }); // cowl
      const t = hang(f, 'coat', 0.9), front = layer(0.012, 0.006, 0.34, -0.09), tails = [[0.03, 0.162, 0.133], [-0.06, 0.182, 0.152], [-0.16, 0.2, 0.172], [-0.4, 0.246, 0.224], [-0.64, 0.284, 0.27]];
      const drape = { fold: { n: 12, amp: 0.08, drift: 0.9 } };
      loft(t, tails, { ...drape, seg: 76, sub: 5, a0: 0.34, a1: 2 * PI - 0.34, color: 0x343634, shade: (k) => 1 - k * 0.18 });
      for (const a of [0.34, 2 * PI - 0.34]) trim(t, tails, drape, a, 0.0045, 0x1a1b1a);
      loft(c, front, { a0: -0.3, a1: 0.75, seg: 10, box: 2.1, color: 0x3a3c3a }); trim(c, front, { box: 2.1 }, -0.3, 0.0035, 0x161716); // wrapped front
      for (let i = 0; i < 4; i++) { const q = surface(outlineAt(torso(0.012), 0.25 - i * 0.085, 0.01), { box: 2.1 }, 0, -0.18).p; ball(c, q.x, q.y, q.z, 0.0075, 0.0075, 0.005, 0x6f747a); }
      for (const s of [-1, 1]) trim(c, layer(0.012, 0.001, 0.3, -0.08), { box: 2.1 }, s * 1.62, 0.003, 0x191a19);
      loft(c, [[-0.08, 0.166, 0.136], [-0.1, 0.171, 0.141], [-0.125, 0.166, 0.136]], { color: 0x0c0b0c, seg: 24, sub: 2 });
      for (const s of [-1, 1]) slab(c, 0.055, 0.065, 0.035, 0.01, 0x2c2c2c, s * 0.09, -0.1, -0.14, 0, -s * 0.35); // pouches
      ribbon(c, [[0.15, 0.36, -0.1], [0.07, 0.22, -0.142], [-0.03, 0.08, -0.138], [-0.13, -0.06, -0.11]], 0.018, 0x343434, 1); // sling
      loft(f.on('armL'), [[-0.09, 0.07, 0.074], [-0.11, 0.074, 0.078], [-0.15, 0.073, 0.077], [-0.17, 0.068, 0.072]], { color: 0x8d1420, seg: 14, wrinkle: { n: 7, amp: 0.02 } });
      hair(f, 'hooded', 0xd2d3da);
      return f;
    },

    // Kestrel: white hair to the waist, red scarf, one armoured shoulder
    rival() {
      const f = body({ skin: 0xe0cfca, top: 0x262526, legs: 0x201f20, boots: 0x220b11, face: 'kestrel', trousers: true, puff: 0.005, loose: 0, bootTop: -0.08 });
      const c = f.on('chest'), t = hang(f, 'coat', 0.88);
      const coat = layer(0, 0.013, 0.41, -0.12);
      loft(c, coat, { seg: 32, sub: 4, a0: 0.3, a1: 2 * PI - 0.3, color: 0x343235, box: 2.1, wrinkle: { n: 26, amp: 0.022, f: (t) => 0.3 + t * t } });
      for (const s of [-1, 1]) { trim(c, coat, { box: 2.1 }, s * 0.3, 0.0045, 0xa01527); trim(c, layer(0, 0.013, 0.34, -0.11), { box: 2.1 }, s * 1.62, 0.003, 0x171617); }
      for (let i = 0; i < 4; i++) { const y = 0.24 - i * 0.075, q = surface(outlineAt(torso(0), y, 0.018), { box: 2.1 }, 0, 0.36).p; slab(c, 0.13, 0.014, 0.006, 0.002, 0x17161a, 0, y, q.z - 0.004); slab(c, 0.02, 0.022, 0.009, 0.002, 0xb4b7c0, 0.036, y, q.z - 0.007); } // straps
      loft(t, [[0, 0.17, 0.14], [-0.05, 0.184, 0.156], [-0.18, 0.206, 0.186], [-0.42, 0.258, 0.25], [-0.68, 0.312, 0.318]], { seg: 72, sub: 5, a0: 0.75, a1: 2 * PI - 0.75, color: 0x333134, fold: { n: 11, amp: 0.085, drift: 0.7 }, shade: (k) => 1 - k * 0.1 });
      loft(t, [[-0.01, 0.164, 0.134], [-0.05, 0.176, 0.148], [-0.18, 0.198, 0.178], [-0.42, 0.249, 0.241], [-0.67, 0.302, 0.308]], { seg: 72, sub: 5, a0: 0.77, a1: 2 * PI - 0.77, color: 0x7c1020, fold: { n: 11, amp: 0.085, drift: 0.7 } }); // red lining
      loft(c, [[-0.09, 0.164, 0.132], [-0.11, 0.17, 0.138], [-0.14, 0.165, 0.133]], { color: 0x3c3d3c, seg: 24, sub: 2, uv: [0, 0] });
      slab(c, 0.06, 0.05, 0.014, 0.005, 0xc3c5ce, 0, -0.115, -0.136);
      scarf(f, 0x9c1426, 1.05);
      const s = hang(f, 'tail', 0.44, 0.11, 'chest');
      for (const k of [-1, 1]) ribbon(s, [[k * 0.035, 0, -0.01], [k * 0.06, -0.12, 0.1], [k * 0.1, -0.33, 0.15], [k * 0.12, -0.56, 0.19], [k * 0.17, -0.8, 0.2]], 0.062, 0x92121f, 0.6);
      const a = f.on('armR'); // layered plates
      for (let i = 0; i < 3; i++) loft(a, [[0.085 - i * 0.05, 0.02, 0.02, 0.006], [0.07 - i * 0.05, 0.07 + i * 0.004, 0.075 + i * 0.004, 0.006], [0.02 - i * 0.05, 0.09 - i * 0.002, 0.092 - i * 0.002, 0.008], [0.005 - i * 0.05, 0.088 - i * 0.002, 0.09 - i * 0.002, 0.008]], { seg: 18, color: i % 2 ? 0x2c2d2c : 0x3b3c3b, shade: (q) => 0.8 + q * 0.5, uv: [0, 0] });
      loft(f.on('elbowR'), [[-0.05, 0.058, 0.061], [-0.07, 0.064, 0.067], [-0.17, 0.058, 0.061], [-0.19, 0.052, 0.055]], { seg: 16, color: 0x353635, uv: [0, 0] });
      loft(f.on('armL'), [[-0.12, 0.062, 0.066], [-0.135, 0.066, 0.07], [-0.165, 0.065, 0.069], [-0.18, 0.06, 0.064]], { color: 0x9c1426, seg: 14 });
      hair(f, 'long', 0xe6e5ea);
      return f;
    },
  };

  const JOINTS = ['rig', 'chest', 'head', 'armL', 'armR', 'elbowL', 'elbowR', 'handL', 'handR', 'legL', 'legR', 'kneeL', 'kneeR', 'footL', 'footR'], SWAY = ['coat', 'skirt', 'tail', 'hairB', 'hairL', 'hairR'];

  function make(type) {
    if (!cache[type]) cache[type] = CAST[type]().done();
    const root = cache[type].clone(true);
    return { root, face: root.getObjectByName('face'), ...parts(root) };
  }
  // The joints and loose pieces of any figure that uses these names
  function parts(root) {
    const v = { joints: Object.fromEntries(JOINTS.map((n) => [n, root.getObjectByName(n)])), sway: SWAY.map((n) => root.getObjectByName(n)).filter(Boolean) };
    const skirt = v.sway.find((g) => g.name === 'skirt');
    if (skirt) root.userData.pose = v.pose = drape(skirt, v.joints);
    return v;
  }

  // A skirt bends with the legs in it: whichever part a thigh swings towards goes with it, settling onto the
  // thigh as it rises, and the rest hangs
  function drape(g, j) {
    const mesh = g.children[0], rest = mesh.geometry, P = rest.attributes.position, row = g.userData.row;
    mesh.geometry = rest.clone(); mesh.geometry.userData = { own: true }; // freed with the body, see vrm.js
    const p = mesh.geometry.attributes.position, n = mesh.geometry.attributes.normal, y0 = mesh.position.y;
    const legs = [j.legL, j.legR].map((leg) => ({ leg, m: new T.Matrix4(), x: 0, z: 0, up: 0 })), thigh = g.userData.thigh || 0.118, soft = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
    return () => {
      for (const l of legs) {
        const e = l.m.makeRotationFromQuaternion(l.leg.quaternion).elements, r = Math.hypot(e[4], e[6]) || 1;
        l.x = -e[4] / r; l.z = -e[6] / r; l.up = soft(Math.acos(clamp(e[5], -1, 1)) - 0.35); // which way the thigh has swung, and how far
      }
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i) + y0, z = P.getZ(i), r = Math.hypot(x, z) || 1, low = soft((0.015 - y) * 16), left = soft(0.5 - x * 5.5);
        const gap = soft(1.25 - Math.abs(x) * 11) * 0.75; // sags between raised legs
        let px = 0, py = 0, pz = 0, all = 0;
        for (let k = 0; k < 2; k++) {
          const l = legs[k], w = low * (k ? 1 - left : left) * (0.1 + 0.9 * soft(((x * l.x + z * l.z) / r + 0.55) / 1.1)) * (1 - gap * l.up);
          if (w < 0.001) continue;
          const e = l.m.elements, hx = l.leg.position.x, far = Math.hypot(x - hx, z);
          const near = far > thigh ? mix(1, thigh / far, l.up) : 1, dx = (x - hx) * near, dy = y * (1 + l.up * 0.5), dz = z * near;
          px += w * (e[0] * dx + e[4] * dy + e[8] * dz + hx); py += w * (e[1] * dx + e[5] * dy + e[9] * dz); pz += w * (e[2] * dx + e[6] * dy + e[10] * dz);
          all += w;
        }
        p.setXYZ(i, px + x * (1 - all), py + y * (1 - all) - y0, pz + z * (1 - all));
      }
      p.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      if (row) for (let i = 0; i < P.count; i += row) { // where the ends of the cloth meet
        const k = i + row - 1, x = n.getX(i) + n.getX(k), y = n.getY(i) + n.getY(k), z = n.getZ(i) + n.getZ(k), s = 1 / (Math.hypot(x, y, z) || 1);
        n.setXYZ(i, x * s, y * s, z * s); n.setXYZ(k, x * s, y * s, z * s);
      }
    };
  }

  // ---------- Movement ----------
  // Bending an elbow by 2k while the upper arm drops by k keeps the hand pointing where the pose
  // wants it, so aim and sword angles match the blocky models exactly.
  function arm(j, n, x, z, bend, ease, wx = 0, wz = 0) {
    const a = j[`arm${n}`].rotation, e = j[`elbow${n}`].rotation, h = j[`hand${n}`].rotation;
    a.x = mix(a.x, x - bend, ease); a.z = mix(a.z, z, ease);
    e.x = mix(e.x, bend * 2, ease); h.x = mix(h.x, wx - bend, ease); h.y = mix(h.y, -wz, ease);
  }

  // p: the pose render.js picked, as arm angles (0 = hanging, PI/2 = straight ahead)
  function move(v, b, p) {
    const own = parseInt(String(b.id).replace(/\D/g, ''), 10) % 97 || 0; // online opponents have ids like r3
    const j = v.joints, { sp, ease, dt, clock } = p, go = v.low, soft = Math.min(1, dt * 14);
    const gun = b.type === 'remote' ? b.weapon === 0 && !b.reloading && !(b.parryAge < b.guardEnd) : b.type !== 'duelist' && b.type !== 'rival';
    const aim = gun && (b.type === 'remote' || b.attacking), cut = p.cut; // see cutPose in render.js
    const pump = Math.min(1, sp / 8) * (1 - p.low) * (1 - go.fly) * go.run; // nobody pumps their arms in a slide or a jump
    const swing = Math.sin(v.walk + 0.8) * pump, ahead = -swing * go.z, across = -swing * go.x; // a little early, as arms take a moment to follow
    let r = 0.42, l = 0.5;
    if (aim) { r = 0.14; l = b.type === 'remote' ? 0.5 : 0.24; }
    else if (cut) r = cut[4];
    else if (b.state === 'windup') r = 0.5;
    else if (b.state === 'lunge') r = 0.04;
    else if (b.state === 'guard') { r = 0.55; l = 0.6; }
    if (b.rope || b.state === 'zip') l = 0.45;
    else if (b.state === 'burst') l = 0.05;
    const free = !aim && !b.rope && !['windup', 'burst', 'zip', 'guard', 'lunge', 'stagger'].includes(b.state), loose = free || aim && b.type === 'remote' && !b.rope; // pump both arms when running, or the one without a gun
    arm(j, 'R', p.rx - (free && !cut ? ahead * 0.3 : 0), -p.rz, r, ease, p.wx, p.wz);
    if (loose) arm(j, 'L', mix(p.lx, 0.3, pump) - ahead * 0.8, p.lz * 0.8 + across * 0.4, mix(l, 0.62, pump), ease);
    else arm(j, 'L', p.lx, p.lz * 0.8, l, ease);

    let hl = 0.05, hr = 0.05, kl = -0.1, kr = -0.1; // standing. Everything else on foot comes from stance.js
    if (b.state === 'windup' || b.state === 'guard') { hl = 0.4; kl = -0.65; hr = -0.25; kr = -0.45; } // braced
    else if (b.state === 'lunge') { hl = 1.05; kl = -0.7; hr = -0.75; kr = -0.2; }
    else if (b.state === 'stagger') { hl = 0.15; kl = -0.5; hr = 0.4; kr = -0.6; }
    j.legL.rotation.x = mix(j.legL.rotation.x, hl, soft); j.legR.rotation.x = mix(j.legR.rotation.x, hr, soft);
    j.kneeL.rotation.x = mix(j.kneeL.rotation.x, kl, soft); j.kneeR.rotation.x = mix(j.kneeR.rotation.x, kr, soft);
    // The hips come down until one foot is flat on the floor, and the other goes up on its toes. A lunge leaves the ground.
    go.plant = mix(go.plant, b.state === 'lunge' ? 0 : 1, soft);
    const [, toe, deep] = j.footL.userData.sole, feet = ['L', 'R'].map((n) => { const h = j[`leg${n}`].rotation.x, tip = h + j[`knee${n}`].rotation.x; return { n, tip, y: Math.cos(h) * j[`knee${n}`].position.y + Math.cos(tip) * j[`foot${n}`].position.y - deep }; });
    const floor = Math.min(feet[0].y, feet[1].y);
    for (const f of feet) j[`foot${f.n}`].rotation.x = go.plant * -(f.tip + Math.asin(clamp((f.y - floor) / -toe, 0, 0.9)) + v.root.rotation.x);
    j.rig.position.y = -go.plant * (j.legL.position.y + floor);

    const second = b.type === 'rival' && b.step === 1;
    let twist = free ? -ahead * 0.22 : 0; // shoulders follow the blade
    if (cut) twist = cut[5];
    else if (b.state === 'windup' && !gun) twist = second ? 0.45 : -0.45;
    if (b.state === 'lunge') twist = second ? -0.4 : 0.4;
    j.chest.rotation.y = mix(j.chest.rotation.y, twist, Math.min(1, dt * (cut ? 40 : 18)));
    j.chest.rotation.x = Math.sin(clock * 2.1 + own) * 0.012;
    if (b.type !== 'remote') j.head.rotation.x = mix(j.head.rotation.x, -(p.lean || 0) * 0.6, soft);
    j.head.rotation.y = -j.chest.rotation.y * 0.8;
    TV.Stance.pose(v, b);
    v.sore = b.hurtT > 0 || b.state === 'stagger' ? 0.3 : Math.max(0, (v.sore || 0) - dt);
    const mood = v.sore ? 'hurt' : aim && b.attacking || cut || ['windup', 'burst', 'lunge', 'roar', 'zip'].includes(b.state) ? 'angry' : null;
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw);
    drift(v, -b.vel.x * s - b.vel.z * c, b.vel.z * s - b.vel.x * c, b.vel.y, clock, dt, mood, own);
  }

  // Which face to wear. Calm ones blink, each to their own rhythm.
  function look(v, mood) {
    if (!v.face || v.mood === mood) return;
    v.mood = mood;
    v.face.material = material(`face-${v.root.userData.face}.${mood}`);
  }

  // Coats, skirts and scarves trail behind and lift in a fall. ahead, side: speed forward and to the left.
  function drift(v, ahead, side, vy, clock, dt, mood, id) {
    const beat = (clock + 1 + (id || 0) * 1.7) % 3.9;
    look(v, mood || (beat < 0.11 || beat > 0.28 && beat < 0.36 && (id || 0) % 2 ? 'shut' : 'calm'));
    const yaw = v.root.rotation.y, turn = dt > 0 && v.yaw !== undefined ? clamp(Math.atan2(Math.sin(yaw - v.yaw), Math.cos(yaw - v.yaw)) / dt, -9, 9) : 0;
    v.yaw = yaw;
    const low = v.low ? v.low.w : 0, sp = Math.hypot(ahead, side), soft = Math.min(1, dt * 9);
    const own = (q) => { const h = q ? 2 * Math.atan2(q.y, q.w) : 0, c = Math.cos(h), s = Math.sin(h); return [ahead * c + side * s, side * c - ahead * s]; }; // the same speeds, as seen from the hips or chest
    const hips = own(v.low && v.low.pelvis), chest = own(v.low && v.low.chest);
    for (const g of v.sway) {
      if (g.name.startsWith('hair')) { swing(g, ahead, side, vy, turn, clock, dt, low && v.low.nape * low); continue; }
      const skirt = g.name === 'skirt', k = skirt ? 0.02 : 0.05, front = g.position.z < 0 ? 0.3 : 1, u = g.userData, wave = Math.sin(clock * (3 + sp * 0.6)) * (0.015 + sp * 0.005) * front;
      const [f, l] = g.name === 'tail' ? chest : hips, back = g.name === 'coat' && f < 0; // backing off, their heels kick a coat out behind them
      let x = -clamp((back ? f * -0.024 : f * k * front) + Math.abs(vy) * 0.02, -0.25, 0.8), z = clamp(l * k * front, -0.4, 0.4), sx = 1, sz = 1;
      if (g.name === 'coat' && v.low && v.low.wall) { const p = TV.Stance.plumb(v); x += p.x * v.low.wall; z += p.z * v.low.wall; } // not into the wall they are leaning out from
      if (low && !skirt) { const h = TV.Stance.hang(v, g, ahead, side); x = mix(x, h.x, low); z = mix(z, h.z, low); sx = mix(sx, h.sx, low); sz = mix(sz, h.sz, low); }
      g.rotation.x = mix(g.rotation.x, x - wave, soft); u.z = mix(u.z || 0, z, soft);
      g.rotation.z = u.z + Math.sin(clock * 2.3 + 1) * 0.015 + (g.name === 'coat' ? Math.sin(v.walk || 0) * Math.min(0.06, sp * 0.008) * (1 - low) : 0);
      g.scale.set(sx, 1, sz);
    }
  }

  // Hair is a damped spring: blown back by speed, up by a fall and outward by a turn, and it overshoots.
  // nape: the angle of the back, which it lies on when they lean forward
  function swing(g, ahead, side, vy, turn, clock, dt, nape) {
    const s = g.userData.spring || (g.userData.spring = { x: 0, z: 0, vx: 0, vz: 0 }), back = g.name === 'hairB', on = g.name === 'hairL' ? -1 : 1, sp = Math.hypot(ahead, side);
    const breeze = Math.sin(clock * (2.2 + sp * 0.5) + on) * (0.012 + sp * 0.004);
    const x = Math.min(back ? nape * 0.9 : 1, -clamp(ahead * (back ? 0.034 : 0.02) + Math.max(0, -vy) * 0.03 - Math.max(0, vy) * 0.012, -0.08, back ? 0.75 : 0.4)) + breeze;
    let z = clamp(side * 0.03 - turn * 0.045, -0.4, 0.4) + breeze * 0.6;
    if (!back) z = Math.max(0, z * on) * on + on * Math.min(0.12, Math.max(0, -vy) * 0.01); // side locks swing out, never into the face
    for (let left = Math.min(dt, 0.1); left > 0; left -= 0.017) {
      const h = Math.min(left, 0.017);
      s.vx += ((x - s.x) * 130 - s.vx * 11) * h; s.vz += ((z - s.z) * 130 - s.vz * 11) * h;
      s.x += s.vx * h; s.z += s.vz * h;
    }
    g.rotation.set(Math.min(0.1, s.x), 0, back ? s.z : Math.max(-0.02, s.z * on) * on);
  }

  // Relaxed pose for the figure in the menu
  function stand(v) {
    const j = v.joints;
    j.armR.rotation.set(0.05, 0, 0.26); j.elbowR.rotation.x = 0.5; j.handR.rotation.x = -0.25;
    j.armL.rotation.set(-0.05, 0, -0.2); j.elbowL.rotation.x = 0.6; j.handL.rotation.x = -0.3;
    j.legL.rotation.set(0.1, 0, -0.05); j.kneeL.rotation.x = -0.16; j.legR.rotation.set(-0.05, 0, 0.06); j.kneeR.rotation.x = -0.05;
    j.chest.rotation.y = -0.08;
  }

  // First-person hand and sleeve, in the same space as render.js's blocky ones
  function viewLimb(skin, sleeve, left, rx, ry) {
    const g = new T.Group(), h = buffer(), s = buffer(), side = left ? -1 : 1;
    fist(h, new T.Matrix4().makeScale(side, 1, 1), 0xffffff, 1.08);
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, 0)).multiply(new T.Matrix4().makeRotationX(PI / 2)); // +Y now runs back along the arm
    loft(h, [[0, 0.024, 0.022], [0.05, 0.027, 0.024], [0.1, 0.032, 0.03]], { color: 0xffffff, seg: 14, m, uv: [0, 0], shade: (t) => 1 - t * 0.3 });
    loft(s, [[0.058, 0.03, 0.028], [0.05, 0.043, 0.04], [0.062, 0.049, 0.046], [0.095, 0.049, 0.046], [0.11, 0.046, 0.043]], { color: 0x9a9a9a, seg: 20, m, sub: 3 }); // cuff
    loft(s, [[0.1, 0.045, 0.042], [0.14, 0.056, 0.053], [0.24, 0.058, 0.056], [0.38, 0.064, 0.062], [0.54, 0.07, 0.068]], { color: 0xffffff, seg: 22, sub: 7, m, wrinkle: { n: 30, amp: 0.035 }, uv: [3, 4] });
    g.add(new T.Mesh(toGeometry(h), skin), new T.Mesh(toGeometry(s), sleeve));
    return g;
  }

  function init() {
    if (T) return;
    T = window.THREE; RB = window.THREEX.RoundedBoxGeometry;
    // Cloth-like shading plus a cold rim of light, so dark clothes stand out from dark walls.
    // A subclass, because cloning a material drops onBeforeCompile.
    Cloth = class extends T.MeshLambertMaterial {
      onBeforeCompile(s) {
        s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
          float rim = 1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.);
          outgoingLight += vec3(.34, .42, .56) * (.06 + diffuseColor.rgb) * rim * rim * rim * 1.5;
          #include <opaque_fragment>`);
      }
      customProgramCacheKey() { return 'tv-cloth'; }
    };
  }

  TV.Figures = { init, kit: { buffer, loft, tube, toGeometry }, make, parts, move, stand, drift, viewLimb, look, cloth: (o) => (init(), new Cloth(o)), weave: () => (init(), weave()) };
})();

// The tools the sculpted characters are made with, and how characters move. Everything is generated: smooth
// skins over rings, tubes along curves and cloth with folds. Each joint ends up as one mesh per material, so a
// whole character costs fewer draw calls than the blocky ones in avatars.js.
// The bodies and everything they wear are in clothes.js and heads.js.
(() => {
  let T, RB, Cloth, Gloss, aim, turned, frame, turnedOff;
  const PI = Math.PI, shared = new Map();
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
      b.u.push((i % W) / cols * uv[0], 1 - (o.v ? o.v[Math.floor(i / W)] : Math.floor(i / W) / rows * uv[1]));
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
  //   wrinkle: { n, amp } creases across, a0/a1: only part of the way round. As functions they can
  //   change on the way down (t: 0 to 1), for lapels, tails and slanted edges, tile: how wide one repeat of its pattern is, so
  //   that checks stay square however far apart the rings are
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
    for (let i = 0; i <= n; i++) { const k = i / n * (rings.length - 1), q = ringAt(rings, k); q[1] += lift; q[2] += lift; pts.push(surface(q, { ...o, shade: null }, i / n, typeof a === 'function' ? a(i / n) : a).p); }
    tube(b, pts, () => r, { seg: 5, color, uv: [1, 6], centre: new T.Vector3(0, pts[0].y, 0) });
  }
  function loft(b, rings, o = {}) {
    const seg = o.seg || 14, sub = o.sub || 3, slant = typeof o.a0 === 'function' || typeof o.a1 === 'function', at = (v, t, or) => (v === undefined ? or : typeof v === 'function' ? v(t) : v);
    const rows = (rings.length - 1) * sub, P = [], mid = [], shades = [], v = [0];
    let last = null, round = 0;
    for (let r = 0; r <= rows; r++) {
      const ring = ringAt(rings, r / sub), t = r / rows, a0 = at(o.a0, t, -PI), a1 = at(o.a1, t, PI);
      if (o.tile) { const wide = (ring[1] + ring[2]) / 2; if (last) v.push(v[r - 1] + Math.hypot(ring[0] - last[0], wide - last[1]) / o.tile); last = [ring[0], wide]; round = Math.max(round, Math.abs(wide * (a1 - a0) / o.tile)); }
      mid.push(new T.Vector3(ring[3], ring[0], ring[4]));
      for (let s = 0; s <= seg; s++) {
        const q = surface(ring, o, t, a0 + (a1 - a0) * s / seg);
        P.push(q.p); shades.push(q.shade);
      }
    }
    const closed = !slant && at(o.a1, 0, PI) - at(o.a0, 0, -PI) > 6.28;
    patch(b, P, mid, seg, rows, closed, shades, o.tile ? { ...o, v, uv: [closed ? Math.round(round) : round, 1] } : o);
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
    const g = once(`rb${w},${h},${d},${r}`, () => new RB(w, h, d, Math.max(w, h, d) < 0.07 || r <= 0.001 ? 1 : 2, r)), base = b.p.length / 3, col = new T.Color(color);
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

  // ---------- Materials ----------
  // By the first word of a key like "glow-red". clothes.js and heads.js add theirs. Those marked `own` are copied for
  // each character, so one can flash when hurt.
  const both = () => ({ side: T.DoubleSide, vertexColors: true }), own = (m) => { m.userData.own = true; return m; }, flat = (m) => { m.userData.flat = true; return m; }; // flat: casts no shadow
  const MATS = {
    body: () => own(new Cloth({ ...both(), map: weave() })),
    gloss: () => own(new Gloss({ ...both(), specular: 0x525a68, shininess: 38 })), // leather, nylon and metal
    hair: () => new Cloth({ ...both(), map: strands() }),
    glow: (edge) => { const m = new T.MeshBasicMaterial({ side: T.DoubleSide }); m.color.setRGB(...TV.Looks.EDGES[edge].rgb).multiplyScalar(0.8); return flat(m); },
  };
  const faces = new Map(), FACES = 72; // each is a drawing of its own, so only the latest are kept
  function material(key) {
    const [kind, rest] = key.split(/-(.*)/);
    if (kind !== 'face') return once(`mat-${key}`, () => MATS[kind](rest));
    const m = faces.get(key) || MATS.face(rest);
    faces.delete(key); faces.set(key, m);
    if (faces.size > FACES) { const [old, q] = faces.entries().next().value; faces.delete(old); q.map.dispose(); q.dispose(); }
    return m;
  }

  // ---------- Assembly ----------
  // A figure being made: joints, and one shape for each material on each joint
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
        const skin = material(mat), m = new T.Mesh(toGeometry(b), skin);
        if (b.quills) m.geometry.userData.quills = b.quills; // see wings.js
        if (b.hung) m.geometry.userData.hung = b.hung; // see hangs() below
        m.castShadow = !skin.userData.flat;
        if (skin.userData.late) m.renderOrder = 1; // glass and lace, over the face behind them
        if (mat === 'eyes') { m.name = 'eyes'; m.visible = false; }
        if (mat.startsWith('face-')) { m.name = 'face'; this.root.userData.face = mat.slice(5, mat.lastIndexOf('.')); } // without the mood
        this.joints[name].add(m);
      }
      return this.root;
    }
  }

  const JOINTS = ['rig', 'chest', 'head', 'armL', 'armR', 'elbowL', 'elbowR', 'handL', 'handR', 'legL', 'legR', 'kneeL', 'kneeR', 'footL', 'footR'], SWAY = ['coat', 'skirt', 'hem', 'tail', 'cape', 'gear', 'hairB', 'hairL', 'hairR', 'droop'], DRAPED = ['skirt', 'hem'];

  // l: a look, see looks.js. The latest outfits are kept, so making the same one again is cheap.
  // always: this one is never thrown out
  const made = new Map(), stays = new Set(), KEEP = 20;
  function make(l, always) {
    const key = JSON.stringify([l.build, l.tone, l.edge, ...Object.keys(TV.Looks.SLOTS).map((s) => [l[s], l.dye[s] || 0])]);
    const first = made.get(key) || TV.Clothes.build(l);
    made.delete(key); made.set(key, first);
    if (always) stays.add(key);
    if (made.size > KEEP + stays.size) { const [old, q] = [...made].find(([k]) => !stays.has(k)); made.delete(old); q.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); }
    const root = first.clone(true);
    return { root, face: root.getObjectByName('face'), ...parts(root) };
  }
  // The joints and loose pieces of any figure that uses these names
  function parts(root) {
    const v = { joints: Object.fromEntries(JOINTS.map((n) => [n, root.getObjectByName(n)])), sway: SWAY.map((n) => root.getObjectByName(n)).filter(Boolean), hands: Object.fromEntries(['L', 'R'].map((n) => [n, { fist: root.getObjectByName(`fist${n}`), palm: root.getObjectByName(`palm${n}`) }])) };
    const cloth = v.sway.flatMap((g) => (DRAPED.includes(g.name) ? g.children.map((mesh) => drape(g, mesh, v.joints)) : g.name === 'cape' ? g.children.map((mesh) => flow(g, mesh)) : g.name.startsWith('hair') ? g.children.map((mesh) => settle(g, mesh)) : g.name === 'droop' ? g.children.map((mesh) => hangs(g, mesh)) : [])).filter(Boolean);
    v.wings = TV.Wings.NAMES.map((n) => root.getObjectByName(n)).filter(Boolean);
    for (const g of v.wings) for (const mesh of g.children) if (mesh.geometry.userData.quills) cloth.push(TV.Wings.fit(g, mesh));
    if (cloth.length) root.userData.pose = v.pose = (limp) => { for (const fall of cloth) fall(limp); }; // limp: how far a body has let go, from 0 to 1
    return v;
  }

  // The same as three.js's computeVertexNormals, several times as fast
  function smoothen(geo) {
    const p = geo.attributes.position.array, n = geo.attributes.normal.array, I = geo.index.array;
    n.fill(0);
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, X = p[b], Y = p[b + 1], Z = p[b + 2], x = p[c] - X, y = p[c + 1] - Y, z = p[c + 2] - Z, u = p[a] - X, v = p[a + 1] - Y, w = p[a + 2] - Z;
      const nx = y * w - z * v, ny = z * u - x * w, nz = x * v - y * u;
      n[a] += nx; n[a + 1] += ny; n[a + 2] += nz; n[b] += nx; n[b + 1] += ny; n[b + 2] += nz; n[c] += nx; n[c + 1] += ny; n[c + 2] += nz;
    }
    for (let i = 0; i < n.length; i += 3) { const x = n[i], y = n[i + 1], z = n[i + 2], k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); n[i] = x * k; n[i + 1] = y * k; n[i + 2] = z * k; }
    geo.attributes.normal.needsUpdate = true;
  }

  // A skirt, or the hem of a jacket, bends with the legs in it: whichever part a thigh swings towards goes with it, settling onto the
  // thigh as it rises, and the rest hangs. A long one hangs from the knee, unless the shin is in the way, and lies on the floor. One
  // that is sewn to a jacket (sewn: how far down it takes after that) stays on it when they bend over
  function drape(g, mesh, j) {
    const rest = mesh.geometry, P = rest.attributes.position, row = g.userData.row;
    mesh.geometry = rest.clone(); mesh.geometry.userData = { own: true }; // freed with the body, see vrm.js
    const p = mesh.geometry.attributes.position, n = mesh.geometry.attributes.normal, y0 = mesh.position.y, from = P.array, to = p.array;
    const long = g.userData.long, legs = [j.legL, j.legR].map((leg, i) => ({ leg, knee: i ? j.kneeR : j.kneeL, m: new T.Matrix4(), shin: new T.Vector3(), x: 0, z: 0, up: 0 })), hang = new T.Vector3(), turned = new T.Quaternion(), thigh = g.userData.thigh || 0.118, sewn = g.userData.sewn, edge = new T.Matrix4(), own = new T.Matrix4(), one = new T.Vector3(1, 1, 1), soft = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
    return () => {
      for (const l of legs) {
        const e = l.m.makeRotationFromQuaternion(l.leg.quaternion).elements, r = Math.hypot(e[4], e[6]) || 1;
        l.x = -e[4] / r; l.z = -e[6] / r; l.up = soft(Math.acos(clamp(e[5], -1, 1)) - 0.35); // which way the thigh has swung, and how far
        if (long) l.shin.set(0, -1, 0).applyQuaternion(l.knee.quaternion).applyQuaternion(l.leg.quaternion);
      }
      if (long) hang.set(0, -1, 0).applyQuaternion(turned.copy(j.rig.quaternion).multiply(g.quaternion).invert());
      const planes = long && g.userData.planes || [], walls = planes.length, E = edge.elements;
      if (sewn) edge.compose(j.chest.position, j.chest.quaternion, one).premultiply(own.compose(g.position, g.quaternion, g.scale).invert());
      for (let i = 0; i < P.count; i++) {
        const o = i * 3, x = from[o], full = from[o + 1] + y0, y = long ? Math.max(full, -0.4) : full, over = y - full, z = from[o + 2], r = Math.sqrt(x * x + z * z) || 1, low = soft((0.015 - y) * 16), left = soft(0.5 - x * 5.5);
        const gap = soft(1.25 - Math.abs(x) * 11) * 0.75; // sags between raised legs
        let px = 0, py = 0, pz = 0, all = 0, fx = hang.x, fy = hang.y, fz = hang.z; // f: which way what is below the knee falls
        for (let k = 0; k < 2; k++) {
          const l = legs[k], w = low * (k ? 1 - left : left) * (0.1 + 0.9 * soft(((x * l.x + z * l.z) / r + 0.55) / 1.1)) * (1 - gap * l.up);
          if (w < 0.001) continue;
          const e = l.m.elements, hx = l.leg.position.x, far = Math.sqrt((x - hx) * (x - hx) + z * z);
          const near = far > thigh ? mix(1, thigh / far, l.up) : 1, dx = (x - hx) * near, dy = y * (1 + l.up * (long ? 0.06 : 0.5)), dz = z * near;
          px += w * (e[0] * dx + e[4] * dy + e[8] * dz + hx); py += w * (e[1] * dx + e[5] * dy + e[9] * dz); pz += w * (e[2] * dx + e[6] * dy + e[10] * dz);
          all += w;
          if (over) { const k = w * soft(0.35 + z * 5) * 0.9, s = l.shin; fx += (s.x - hang.x) * k; fy += (s.y - hang.y) * k; fz += (s.z - hang.z) * k; }
        }
        let X = px + x * (1 - all), Y = py + y * (1 - all), Z = pz + z * (1 - all);
        if (over) { X += fx * over; Y += fy * over; Z += fz * over; }
        for (let k = 0; k < walls; k++) { const e = planes[k], far = e[0] * X + e[1] * Y + e[2] * Z + e[3]; if (far < 0) { X -= e[0] * far; Y -= e[1] * far; Z -= e[2] * far; } }
        const s = sewn ? soft(1 + full / sewn) : 0;
        if (s) { const up = full - 0.1; X += (E[0] * x + E[4] * up + E[8] * z + E[12] - X) * s; Y += (E[1] * x + E[5] * up + E[9] * z + E[13] - Y) * s; Z += (E[2] * x + E[6] * up + E[10] * z + E[14] - Z) * s; }
        to[o] = X; to[o + 1] = Y - y0; to[o + 2] = Z;
      }
      p.needsUpdate = true;
      smoothen(mesh.geometry);
      if (row) for (let i = 0; i < P.count; i += row) { // where the ends of the cloth meet
        const k = i + row - 1, x = n.getX(i) + n.getX(k), y = n.getY(i) + n.getY(k), z = n.getZ(i) + n.getZ(k), s = 1 / (Math.hypot(x, y, z) || 1);
        n.setXYZ(i, x * s, y * s, z * s); n.setXYZ(k, x * s, y * s, z * s);
      }
    };
  }

  // Hair long enough to reach the floor, when they are down there, lies on it
  function settle(g, mesh) {
    const rest = mesh.geometry, P = rest.attributes.position.array;
    if (rest.boundingBox === null) rest.computeBoundingBox();
    if (rest.boundingBox.min.y > -0.62) return null;
    mesh.geometry = rest.clone(); mesh.geometry.userData = { own: true }; g.userData.long = true;
    const { position } = mesh.geometry.attributes, p = position.array;
    let bent = false;
    return (limp) => {
      const planes = !limp && g.userData.planes || [];
      if (!planes.length && !bent) return;
      p.set(P); bent = planes.length > 0;
      for (const e of planes) for (let i = 0; i < p.length; i += 3) { const far = e[0] * p[i] + e[1] * p[i + 1] + e[2] * p[i + 2] + e[3]; if (far < 0) { p[i] -= e[0] * far; p[i + 1] -= e[1] * far; p[i + 2] -= e[2] * far; } }
      position.needsUpdate = true;
    };
  }

  // A cape lies on the shoulders, streams out further the lower it hangs, and ripples run down it. See drift
  function flow(g, mesh) {
    const rest = mesh.geometry, P = rest.attributes.position.array, N = rest.attributes.normal.array, STEPS = 16, ys = [], zs = [], cs = [], sn = [];
    mesh.geometry = rest.clone(); mesh.geometry.userData = { own: true };
    const { position, normal } = mesh.geometry.attributes, p = position.array, n = normal.array;
    let long = 0.01; for (let o = 1; o < P.length; o += 3) long = Math.max(long, -P[o]);
    const down = Float32Array.from({ length: P.length / 3 }, (_, i) => clamp(-P[i * 3 + 1] / long, 0, 1) * STEPS); // how far down each point is
    return () => {
      const { bend = 0, gust = 0, beat = 0 } = g.userData;
      for (let i = 0, y = 0, z = 0; i <= STEPS; i++) { const t = i / STEPS, a = bend * t ** 1.2 + gust * t * Math.sin(beat - t * 5.5); ys[i] = y; zs[i] = z; cs[i] = Math.cos(a); sn[i] = Math.sin(a); y -= cs[i] * long / STEPS; z += sn[i] * long / STEPS; }
      for (let i = 0, o = 0; i < down.length; i++, o += 3) {
        const k = Math.min(STEPS - 1, Math.floor(down[i])), f = down[i] - k, c = mix(cs[k], cs[k + 1], f), s = mix(sn[k], sn[k + 1], f), z = P[o + 2];
        p[o + 1] = mix(ys[k], ys[k + 1], f) + z * s + Math.max(0, P[o + 1]); p[o + 2] = mix(zs[k], zs[k + 1], f) + z * c;
        n[o + 1] = N[o + 1] * c + N[o + 2] * s; n[o + 2] = N[o + 2] * c - N[o + 1] * s;
      }
      position.needsUpdate = normal.needsUpdate = true;
    };
  }

  // The tail of a nightcap: a skin over a line of points, that bends as they swing (see dangle). follow() finds where each row of it
  // is: the middle, and three directions of its own, turned no more than the line itself. line: x, y, z, x, y, z ... rows: how far
  // along the line each one is, counted in points. There can be several lots, one after the other
  function follow(line, rows, out) {
    const n = line.length / 3 - 1, at = (k, q) => line[clamp(k, 0, n) * 3 + q];
    let bx = 0, by = 0, bz = 1;
    for (let r = 0, o = 0; r < rows.length; r++, o += 12) {
      const k = Math.min(n - 1, Math.floor(rows[r])), f = rows[r] - k;
      if (r && rows[r] < rows[r - 1]) { bx = by = 0; bz = 1; }
      for (let q = 0; q < 3; q++) { const a = at(k - 1, q), b = at(k, q), c = at(k + 1, q), d = at(k + 2, q); out[o + q] = spline(a, b, c, d, f); out[o + 3 + q] = c - a + 2 * (2 * a - 5 * b + 4 * c - d) * f + 3 * (3 * b - a - 3 * c + d) * f * f; }
      let x = out[o + 3], y = out[o + 4], z = out[o + 5], l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      l = bx * x + by * y + bz * z; bx -= l * x; by -= l * y; bz -= l * z; l = Math.hypot(bx, by, bz) || 1; bx /= l; by /= l; bz /= l;
      out[o + 3] = x; out[o + 4] = y; out[o + 5] = z; out[o + 6] = bx; out[o + 7] = by; out[o + 8] = bz;
      out[o + 9] = y * bz - z * by; out[o + 10] = z * bx - x * bz; out[o + 11] = x * by - y * bx;
    }
    return out;
  }
  function hangs(g, mesh) {
    const rest = mesh.geometry, h = rest.userData.hung;
    if (!h) return null;
    const { rows, per } = h, P = rest.attributes.position.array, N = rest.attributes.normal.array, from = h.from || (h.from = follow(g.userData.line, rows, new Float32Array(rows.length * 12))), to = new Float32Array(from.length), m = new Float32Array(9);
    mesh.geometry = rest.clone(); mesh.geometry.userData = { own: true };
    const { position, normal } = mesh.geometry.attributes, p = position.array, n = normal.array;
    return () => {
      const { now, hold } = g.userData;
      if (!now) return;
      follow(now, rows, to);
      for (let r = 0, i = 0, o = 0; r < rows.length; r++, o += 12) {
        const end = i + per[r] * 3;
        if (rows[r] <= hold - 1) { i = end; continue; } // the part that is pulled over the head
        for (let c = 0; c < 3; c++) for (let d = 0; d < 3; d++) m[c * 3 + d] = to[o + 3 + c] * from[o + 3 + d] + to[o + 6 + c] * from[o + 6 + d] + to[o + 9 + c] * from[o + 9 + d];
        for (; i < end; i += 3) {
          const x = P[i] - from[o], y = P[i + 1] - from[o + 1], z = P[i + 2] - from[o + 2], a = N[i], b = N[i + 1], c = N[i + 2];
          p[i] = to[o] + m[0] * x + m[1] * y + m[2] * z; p[i + 1] = to[o + 1] + m[3] * x + m[4] * y + m[5] * z; p[i + 2] = to[o + 2] + m[6] * x + m[7] * y + m[8] * z;
          n[i] = m[0] * a + m[1] * b + m[2] * c; n[i + 1] = m[3] * a + m[4] * b + m[5] * c; n[i + 2] = m[6] * a + m[7] * b + m[8] * c;
        }
      }
      position.needsUpdate = normal.needsUpdate = true;
    };
  }

  // ---------- Movement ----------
  // Bending an elbow by 2k while the upper arm drops by k keeps the hand pointing where the pose
  // wants it, so aim and sword angles match the blocky models exactly.
  function arm(j, n, x, z, bend, ease, wx = 0, wz = 0, roll = 0) {
    const a = j[`arm${n}`].rotation, e = j[`elbow${n}`].rotation, h = j[`hand${n}`].rotation;
    a.x = mix(a.x, x - bend, ease); a.z = mix(a.z, z, ease);
    e.x = mix(e.x, bend * 2, ease); h.x = mix(h.x, wx - bend, ease); h.y = mix(h.y, -wz, ease); h.z = mix(h.z, roll, ease);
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
    const free = !aim && !b.rope && !b.reeling && !['windup', 'burst', 'zip', 'guard', 'lunge'].includes(b.state), loose = free || aim && b.type === 'remote' && !b.rope; // pump both arms when running, or the one without a gun
    arm(j, 'R', p.rx - (free && !cut ? ahead * 0.3 : 0), -p.rz, r, ease, p.wx, p.wz, cut && cut[6] || 0);
    if (loose) arm(j, 'L', mix(p.lx, 0.3, pump) - ahead * 0.8, p.lz * 0.8 + across * 0.4, mix(l, 0.62, pump), ease);
    else arm(j, 'L', p.lx, p.lz * 0.8, l, ease);

    let hl = 0.05, hr = 0.05, kl = -0.1, kr = -0.1; // standing. Everything else on foot comes from stance.js
    if (b.state === 'windup' || b.state === 'guard') { hl = 0.4; kl = -0.65; hr = -0.25; kr = -0.45; } // braced
    else if (b.state === 'lunge') { hl = 1.05; kl = -0.7; hr = -0.75; kr = -0.2; }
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
    twist = mix(twist, -0.6, go.both); // side on to a rifle, or the left hand can't get to the front of it
    j.chest.rotation.y = mix(j.chest.rotation.y, twist, Math.min(1, dt * (cut ? 40 : 18)));
    v.arch = mix(v.arch || 0, p.arch || 0, soft);
    j.chest.rotation.x = Math.sin(clock * 2.1 + own) * 0.012 + v.arch + go.bow;
    if (b.type !== 'remote') j.head.rotation.x = mix(j.head.rotation.x, -((p.lean || 0) + v.arch) * 0.6, soft); else j.head.rotation.x -= go.bow;
    j.head.rotation.y = -j.chest.rotation.y * mix(0.8, 0.95, go.both);
    const armed = (n) => j[`hand${n}`].children.some((q) => q.name === 'weapon');
    go.grips.R = v.weapons ? v.weapons[0].visible : false; if (go.grips.L === undefined) go.grips.L = armed('L'); // a gun in that hand
    TV.Stance.pose(v, b);
    if (v.hands && v.hands.L.palm) for (const n of ['L', 'R']) { const { fist, palm } = v.hands[n]; palm.visible = go.jig > 0.3 && !go.dance.fists[n] || n === 'L' && go.flung > 0.3 && !go.grips.L && !b.rope; fist.visible = !palm.visible; }
    v.sore = b.hurtT > 0 ? 0.3 : Math.max(0, (v.sore || 0) - dt);
    const mood = v.sore ? 'hurt' : b.state === 'stagger' || go.flung > 0.3 ? 'strain' : aim && b.attacking || cut || ['windup', 'burst', 'lunge', 'roar', 'zip'].includes(b.state) ? 'angry' : null;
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
    if (v.nap === undefined) v.nap = String(v.root.userData.face).startsWith('lullaby'); // some keep nodding off
    look(v, mood || (beat < (v.nap ? 1.2 : 0.11) || beat > 0.28 && beat < 0.36 && (id || 0) % 2 ? 'shut' : 'calm'));
    const yaw = v.root.rotation.y, turn = dt > 0 && v.yaw !== undefined ? clamp(Math.atan2(Math.sin(yaw - v.yaw), Math.cos(yaw - v.yaw)) / dt, -9, 9) : 0;
    v.yaw = yaw;
    const low = v.low ? v.low.w : 0, reel = v.low ? v.low.flung : 0, sp = Math.hypot(ahead, side), soft = Math.min(1, dt * 9);
    const own = (q) => { const h = q ? 2 * Math.atan2(q.y, q.w) : 0, c = Math.cos(h), s = Math.sin(h); return [ahead * c + side * s, side * c - ahead * s]; }; // the same speeds, as seen from the hips or chest
    const hips = own(v.low && v.low.pelvis), chest = own(v.low && v.low.chest);
    for (const g of v.sway) {
      if (g.name === 'droop') { dangle(v, g, ahead, side, vy, clock + (id || 0), dt); continue; }
      if (g.name.startsWith('hair')) { swing(g, ahead, side, vy, turn, clock, dt, low && v.low.nape * low); if (g.userData.long && v.low) g.userData.planes = TV.Stance.against(v, g); continue; }
      const skirt = DRAPED.includes(g.name), heavy = g.name === 'gear', k = skirt || heavy ? 0.02 : 0.05, front = g.position.z < 0 ? 0.3 : 1, u = g.userData, wave = Math.sin(clock * (3 + sp * 0.6)) * (0.015 + sp * 0.005) * front;
      const [f, l] = g.name === 'tail' || g.name === 'cape' ? chest : hips, back = g.name === 'coat' && f < 0; // backing off, their heels kick a coat out behind them
      let x = -clamp((back ? f * -0.024 : f * k * front) + Math.abs(vy) * 0.02, -0.25, 0.8), z = clamp(l * k * front, -0.4, 0.4), sx = 1, sz = 1;
      if (g.name === 'coat' && v.low && v.low.wall) { const p = TV.Stance.plumb(v); x += p.x * v.low.wall; z += p.z * v.low.wall; } // not into the wall they are leaning out from
      if (u.on) g.position.copy(u.on).applyQuaternion(v.joints.chest.quaternion).add(v.joints.chest.position); // tied to something on the chest
      if (heavy && v.low) { const p = TV.Stance.plumb(v); x += p.x; z += p.z; }
      let hung = 0; // whatever hangs behind someone who leans back hangs straight down, but a coat lies over the leg they have thrown back
      if (reel && !skirt && !heavy && g.position.z >= 0) {
        const coat = g.name === 'coat', p = TV.Stance.plumb(v, coat ? v.low.pelvis : v.low.chest);
        hung = (p.x - (coat ? 0.46 : 0)) * reel; z += (p.z + (coat ? 0.2 : 0)) * reel;
        if (g.name !== 'cape') x += hung;
        if (coat) { sx = 1 + 0.16 * reel; sz = 1 + 0.12 * reel; }
      }
      if (low && !skirt) { const h = TV.Stance.hang(v, g, ahead, side); x = mix(x, h.x, low); z = mix(z, h.z, low); sx = mix(sx, h.sx, low); sz = mix(sz, h.sz, low); }
      if (heavy) { // the leg behind it pushes it along
        const leg = v.joints[`leg${u.side > 0 ? 'R' : 'L'}`], a = aim.set(0, 1, 0).applyQuaternion(leg.quaternion), way = Math.atan2(a.z, a.y);
        x = Math.max(x, way - (u.on ? Math.asin(clamp((a.set(0, 0, -1).applyQuaternion(leg.quaternion).dot(turnedOff.subVectors(g.position, leg.position)) - 0.075) / u.long, -0.4, 1)) : 0.1)); z = Math.max(0, z * u.side) * u.side;
      }
      if (g.name === 'cape') { // the rest of it is up to flow()
        x = Math.min(x, 0.03); u.bend = mix(u.bend || 0, -x * 0.95 * (1 - low) - hung * 0.3, soft); x = x * mix(0.55, 1, low) + hung * 0.75;
        u.gust = mix(u.gust || 0, (0.05 + Math.min(sp, 16) * 0.016 + Math.min(0.12, Math.abs(vy) * 0.01)) * (1 - low * 0.8), soft); u.beat = (u.beat || id || 0) + dt * (2 + Math.min(sp, 16) * 0.8);
      }
      g.rotation.x = mix(g.rotation.x, x - wave, soft); u.z = mix(u.z || 0, z, soft);
      g.rotation.z = u.z + Math.sin(clock * 2.3 + 1) * 0.015 + (g.name === 'coat' ? Math.sin(v.walk || 0) * Math.min(0.06, sp * 0.008) * (1 - low) : 0);
      g.scale.set(sx, g.name === 'coat' && v.low && v.low.jig ? mix(1, TV.Stance.gathered(v, g), v.low.jig) : 1, sz);
      if (u.long && v.low) u.planes = TV.Stance.against(v, g);
    }
    if (v.wings && v.wings.length) TV.Wings.move(v, chest[0], chest[1], vy, turn, clock, dt, id || 0);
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

  // How the shape a cap was sewn in holds up its weight: worked out from the tip, for when they stand up straight
  function carried(R, first) {
    const n = R.length, out = new Float64Array(n);
    let x = 0, y = 0, z = 0; // the pull of everything below
    for (let i = n - 3; i >= first; i -= 3) {
      const dx = R[i] - R[i - 3], dy = R[i + 1] - R[i - 2], dz = R[i + 2] - R[i - 1], l = Math.hypot(dx, dy, dz) || 1;
      y -= WEIGHT;
      const k = Math.max(0, x * dx + y * dy + z * dz) / l / l;
      out[i] = dx * k - x; out[i + 1] = dy * k - y; out[i + 2] = dz * k - z;
      x = dx * k; y = dy * k; z = dz * k;
    }
    return out;
  }
  // A line of points that hangs from the head: the first few (hold) stay where they were sewn, and each one after that is freer. It is
  // worked out with the head in the middle and the directions of the world, so it stays behind when the head turns, falls whichever
  // way down is and streams out in the wind of a run. fat: how thick it is at each point, to keep it out of the head and shoulders
  const BUMPS = [[0, 0, 0, 0.265], [0.18, -0.35, 0, 0.08], [-0.18, -0.35, 0, 0.08], [0, -0.52, 0, 0.17]], WEIGHT = 12;
  function dangle(v, g, ahead, side, vy, clock, dt) {
    const u = g.userData, R = u.line, n = R.length, { fat, hold } = u, j = v.joints, yaw = v.root.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw), first = hold * 3;
    const e = frame.makeRotationFromQuaternion(turned.copy(v.root.quaternion).multiply(j.rig.quaternion).multiply(j.chest.quaternion).multiply(j.head.quaternion)).elements;
    const V = [-s * ahead - c * side, vy, s * side - c * ahead], sp = Math.hypot(...V), gust = Math.min(sp, 30) / (sp || 1) * 1.05;
    const w = [Math.sin(clock * (6 + sp * 0.35)) * (0.35 + sp * 0.2) * c, Math.sin(clock * (5 + sp * 0.4) + 2) * sp * 0.12, -Math.sin(clock * (6 + sp * 0.35)) * (0.35 + sp * 0.2) * s]; // it flutters
    let q = v.tassel;
    const fresh = !q || !Number.isFinite(q.p[n - 1]);
    if (fresh) { q = v.tassel = { p: new Float64Array(n), v: new Float64Array(n), at: new Float64Array(n), was: new Float64Array(n), V, long: [], wide: [], held: carried(R, first) }; u.now = R.slice(); const far = (i, k) => Math.hypot(R[i] - R[k], R[i + 1] - R[k + 1], R[i + 2] - R[k + 2]); for (let i = 3; i < n; i += 3) { q.long[i / 3] = far(i, i - 3); if (i > 3) q.wide[i / 3] = Math.min(far(i, i - 6) * 0.97, (far(i, i - 3) + far(i - 3, i - 6)) * 0.93); } }
    const { p, at, was, long, wide, held } = q; // long: from one point to the next, wide: how near each may come to the one before that, so that it bends without a kink
    for (let i = 0; i < n; i += 3) for (let k = 0; k < 3; k++) { at[i + k] = e[k] * R[i] + e[k + 4] * R[i + 1] + e[k + 8] * R[i + 2]; if (fresh || i < first) p[i + k] = at[i + k]; }
    const free = (i) => (i - first + 3) / (n - first), jolt = V.map((x, k) => clamp((x - q.V[k]) * 0.2, -2.5, 2.5));
    for (let i = first; i < n; i += 3) for (let k = 0; k < 3; k++) q.v[i + k] -= jolt[k] * free(i); // thrown back by a dash, and forward by a stop
    q.V = V;
    for (let left = Math.min(dt, 0.1); left > 1e-4; left -= 0.0125) {
      const h = Math.min(left, 0.0125), drag = Math.exp(-h * 3.4);
      was.set(p);
      for (let i = first; i < n; i += 3) {
        const f = free(i), stiff = 260 * (1 - f) ** 3 + 5, own = 1 - f ** 4;
        for (let k = 0; k < 3; k++) { q.v[i + k] = (q.v[i + k] + ((at[i + k] - p[i + k]) * stiff + (e[k] * held[i] + e[k + 4] * held[i + 1] + e[k + 8] * held[i + 2]) * own - (k === 1 ? WEIGHT : 0) - V[k] * gust * (0.5 + 0.5 * f) + w[k] * f) * h) * drag; p[i + k] += q.v[i + k] * h; }
      }
      for (let pass = 0; pass < 4; pass++) {
        for (let i = first; i < n; i += 3) {
          const x = p[i] - p[i - 3], y = p[i + 1] - p[i - 2], z = p[i + 2] - p[i - 1], l = Math.hypot(x, y, z) || 1, k = (l - long[i / 3]) / l, half = i > first ? 0.5 : 1;
          p[i] -= x * k * half; p[i + 1] -= y * k * half; p[i + 2] -= z * k * half;
          if (i > first) { p[i - 3] += x * k * 0.5; p[i - 2] += y * k * 0.5; p[i - 1] += z * k * 0.5; }
        }
        for (let i = first; i < n; i += 3) {
          const x = p[i] - p[i - 6], y = p[i + 1] - p[i - 5], z = p[i + 2] - p[i - 4], l = Math.hypot(x, y, z) || 1, k = (wide[i / 3] - l) / l, half = i - 6 >= first ? 0.5 : 1;
          if (k <= 0) continue;
          p[i] += x * k * half; p[i + 1] += y * k * half; p[i + 2] += z * k * half;
          if (half < 1) { p[i - 6] -= x * k * 0.5; p[i - 5] -= y * k * 0.5; p[i - 4] -= z * k * 0.5; }
        }
        for (const [bx, by, bz, r] of BUMPS) {
          const X = e[0] * bx + e[4] * by + e[8] * bz, Y = e[1] * bx + e[5] * by + e[9] * bz, Z = e[2] * bx + e[6] * by + e[10] * bz;
          for (let i = first; i < n; i += 3) { const x = p[i] - X, y = p[i + 1] - Y, z = p[i + 2] - Z, l = Math.hypot(x, y, z) || 1, k = (r + fat[i / 3]) / l; if (k > 1) { p[i] = X + x * k; p[i + 1] = Y + y * k; p[i + 2] = Z + z * k; } }
        }
      }
      for (let i = first; i < n; i++) q.v[i] = clamp((p[i] - was[i]) / h, -14, 14);
    }
    const planes = v.low ? TV.Stance.against(v, g) : [], now = u.now;
    for (let i = first; i < n; i += 3) {
      let x = e[0] * p[i] + e[1] * p[i + 1] + e[2] * p[i + 2], y = e[4] * p[i] + e[5] * p[i + 1] + e[6] * p[i + 2], z = e[8] * p[i] + e[9] * p[i + 1] + e[10] * p[i + 2];
      for (const o of planes) { const far = o[0] * x + o[1] * y + o[2] * z + o[3] - fat[i / 3]; if (far < 0) { x -= o[0] * far; y -= o[1] * far; z -= o[2] * far; } } // off the floor and the wall beside them
      now[i] = x; now[i + 1] = y; now[i + 2] = z;
    }
  }

  // Relaxed pose for the figure in the menu
  function stand(v) {
    const j = v.joints;
    j.armR.rotation.set(0.05, 0, 0.26); j.elbowR.rotation.x = 0.5; j.handR.rotation.x = -0.25;
    j.armL.rotation.set(-0.05, 0, -0.2); j.elbowL.rotation.x = 0.6; j.handL.rotation.x = -0.3;
    j.legL.rotation.set(0.1, 0, -0.05); j.kneeL.rotation.x = -0.16; j.legR.rotation.set(-0.05, 0, 0.06); j.kneeR.rotation.x = -0.05;
    j.chest.rotation.y = -0.08;
  }

  // First-person hand, sleeve and bare arm, in the same space as render.js's blocky ones.
  // apart: the fist is a mesh of its own, so the wrist can bend, and the arm is longer
  function viewLimb(hand, sleeve, skin, left, rx, ry, apart) {
    const g = new T.Group(), h = buffer(), s = buffer(), a = buffer(), fist = apart ? buffer() : h, side = left ? -1 : 1, more = (...rings) => (apart ? rings : []);
    TV.Clothes.fist(fist, new T.Matrix4().makeScale(side, 1, 1), 0xffffff, 1.08);
    if (apart) g.userData.fist = new T.Mesh(toGeometry(fist), hand);
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, 0)).multiply(new T.Matrix4().makeRotationX(PI / 2)); // +Y now runs back along the arm
    loft(h, [[0, 0.024, 0.022], [0.05, 0.027, 0.024], [0.1, 0.032, 0.03]], { color: 0xffffff, seg: 14, m, uv: [0, 0], shade: (t) => 1 - t * 0.3 });
    loft(a, [[0.05, 0.026, 0.023], [0.1, 0.034, 0.031], [0.2, 0.046, 0.043], [0.34, 0.05, 0.048], [0.54, 0.055, 0.053], ...more([0.75, 0.06, 0.058], [1, 0.066, 0.064])], { color: 0xffffff, seg: 18, sub: 4, m, uv: [0, 0], shade: (t) => 1 - t * 0.25 });
    loft(s, [[0.058, 0.03, 0.028], [0.05, 0.043, 0.04], [0.062, 0.049, 0.046], [0.095, 0.049, 0.046], [0.11, 0.046, 0.043]], { color: 0x9a9a9a, seg: 20, m, sub: 3 }); // cuff
    loft(s, [[0.1, 0.045, 0.042], [0.14, 0.056, 0.053], [0.24, 0.058, 0.056], [0.38, 0.064, 0.062], [0.54, 0.07, 0.068], ...more([0.75, 0.076, 0.074], [1, 0.082, 0.08])], { color: 0xffffff, seg: 22, sub: 7, m, wrinkle: { n: apart ? 45 : 30, amp: 0.035 }, uv: [3, apart ? 6 : 4] });
    g.add(new T.Mesh(toGeometry(h), hand), new T.Mesh(toGeometry(s), sleeve), new T.Mesh(toGeometry(a), skin));
    g.children[2].visible = false;
    return g;
  }

  function init() {
    if (T) return;
    T = window.THREE; RB = window.THREEX.RoundedBoxGeometry; aim = new T.Vector3(); turned = new T.Quaternion(); frame = new T.Matrix4(); turnedOff = new T.Vector3();
    // Cloth-like shading plus a cold rim of light, so dark clothes stand out from dark walls.
    // A subclass, because cloning a material drops onBeforeCompile.
    const rim = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
        float rim = 1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.);
        outgoingLight += vec3(.34, .42, .56) * (.06 + diffuseColor.rgb) * rim * rim * rim * 1.5;
        #include <opaque_fragment>`);
    };
    Cloth = class extends T.MeshLambertMaterial { onBeforeCompile(s) { rim(s); } customProgramCacheKey() { return 'tv-cloth'; } };
    Gloss = class extends T.MeshPhongMaterial { onBeforeCompile(s) { rim(s); } customProgramCacheKey() { return 'tv-gloss'; } }; // the same, with a shine
  }

  TV.Figures = {
    init, make, parts, move, stand, drift, viewLimb, look, cloth: (o) => (init(), new Cloth(o)), weave: () => (init(), weave()),
    kit: { PI, clamp, mix, rng, once, canvas, buffer, patch, ringAt, surface, trim, loft, tube, ball, slab, toGeometry, both, own, flat, follow, MATS, Fig },
  };
})();

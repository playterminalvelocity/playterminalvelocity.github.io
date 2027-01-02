// Draws the kraken of kraken.js: its arms, the water or the sand they come out of, the rings on the ground, and whatever it has taken hold of.
// An arm is one mesh that bends along a row of joints. Where the joints are follows from the time alone, so the kill cam can show the
// same attack again. What it takes away is cut out of the map's own meshes, and put back for the next match.
(() => {
  const K = TV.C.kraken, W = TV.World, PI = Math.PI, { stage, JOINTS: N, STRIDE: S, BUILD, LONG, WIDE, HALF } = TV.Kraken;
  const soft = (a, b, t) => { const k = TV.clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const PALE = [0.62, 0.86, 1.1]; // of every warning. Red has a meaning of its own
  const DROPS = [0.32, 0.42, 0.47], FOAM = [0.62, 0.74, 0.8], SAND = [0.05, 0.056, 0.062], DIRT = [0.062, 0.052, 0.045], RUST = [0.24, 0.085, 0.035], DUST = [0.16, 0.18, 0.2], INK = [0.004, 0.006, 0.008], SPARK = [3.2, 1.9, 0.8], COLD = [1.2, 1.9, 3];
  let T, scene, mats, tools, skin, cups, inks = null, small = false, root, clock = 0, seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const arms = { hand: [], giant: [] }, shapes = {}, foams = [], heaps = [], rings = [], cuts = {}, fronts = [], boxes = []; // cuts: where each piece that can go sits in the meshes of the map
  let built = -1, home = '', fresh = 0; // which state of the map is drawn, and of which map. fresh: how many pictures ago that map was loaded, see sync

  // ---------- Skin ----------
  const canvas = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
  function blotch(g, n, count, lo, hi, col) {
    for (let i = 0; i < count; i++) {
      const x = rnd() * n, y = rnd() * n, r = lo + rnd() * (hi - lo);
      for (const a of [-n, 0, n]) for (const b of [-n, 0, n]) {
        if (x + a + r < 0 || x + a - r > n || y + b + r < 0 || y + b - r > n) continue;
        const q = g.createRadialGradient(x + a, y + b, 0, x + a, y + b, r);
        q.addColorStop(0, col(i)); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x + a - r, y + b - r, r * 2, r * 2);
      }
    }
  }
  // Only painted once somebody goes to a map that has a kraken
  function paint() {
    if (!inks || inks.done) return;
    inks.done = true;
    const { map, bump, foam } = inks;
    let g = map.image.getContext('2d'), n = map.image.width;
    g.fillStyle = '#8f9a9a'; g.fillRect(0, 0, n, n);
    blotch(g, n, 90, n * 0.035, n * 0.16, (i) => (i % 3 ? 'rgba(14,20,24,.38)' : 'rgba(190,205,200,.2)')); blotch(g, n, 500, n * 0.006, n * 0.018, (i) => (i % 2 ? 'rgba(8,12,14,.5)' : 'rgba(200,215,210,.28)'));
    if (bump) {
      g = bump.image.getContext('2d'); n = bump.image.width; g.fillStyle = '#808080'; g.fillRect(0, 0, n, n);
      for (let y = 0; y < n; y += 11) { g.strokeStyle = `rgba(0,0,0,${0.12 + rnd() * 0.3})`; g.lineWidth = 2 + rnd() * 3; g.beginPath(); for (let x = 0; x <= n; x += 8) g.lineTo(x, y + Math.sin(x / n * 4 * PI + y) * 4 + Math.sin(x / n * 10 * PI + y * 3) * 2); g.stroke(); }
      blotch(g, n, 700, 3, 8, (i) => (i % 2 ? 'rgba(0,0,0,.5)' : 'rgba(255,255,255,.5)')); bump.needsUpdate = true;
    }
    g = foam.image.getContext('2d'); n = foam.image.width;
    for (let i = 0; i < 1500; i++) { const a = rnd() * PI * 2, k = rnd(), r = (0.2 + 0.28 * k ** 0.7 * (0.8 + 0.3 * Math.sin(a * 5) + 0.12 * Math.sin(a * 11))) * n, s = n * (0.004 + rnd() * 0.018 * (1 - k)); g.fillStyle = `rgba(225,238,245,${(1 - k) * 0.4})`; g.beginPath(); g.arc(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r, s, 0, 7); g.fill(); }
    map.needsUpdate = foam.needsUpdate = true;
  }

  // ---------- An arm ----------
  // How much each of the four nearest joints counts at f, a place between two of them. It makes a smooth curve of them
  function weigh(f) {
    const i = Math.min(N - 1, Math.floor(f)), x = f - i, c = (j) => TV.clamp(j, 0, N);
    return [[c(i - 1), i, c(i + 1), c(i + 2)], [(1 - x) ** 3 / 6, (3 * x ** 3 - 6 * x * x + 4) / 6, (-3 * x ** 3 + 3 * x * x + 3 * x + 1) / 6, x ** 3 / 6]];
  }
  // One of size 1: every joint stretches it to how thick the arm is there. Suckers in two rows inside the curl, smaller towards the tip
  function shape(kind) {
    if (shapes[kind]) return shapes[kind];
    const b = BUILD[kind], size = kind === 'giant' ? 2 : 1.5, pos = [], nor = [], col = [], uv = [], si = [], sw = [], idx = [], steps = N * (small ? 1.5 : 3), round = small ? 10 : 18;
    const far = (f) => { const m = N - f, k = Math.min(N - 1, Math.floor(m)); return b.at[k] + (b.at[k + 1] - b.at[k]) * (m - k); }; // metres from the tip
    const put = (x, y, z, nx, ny, nz, c, u, v, w) => { pos.push(x, y, z); nor.push(nx, ny, nz); col.push(...c); uv.push(u, v); si.push(...w[0]); sw.push(...w[1]); };
    for (let i = 0; i <= steps; i++) {
      const f = i / steps * N, w = weigh(f), along = far(f), end = i === steps ? 0.25 : 1;
      for (let j = 0; j <= round; j++) {
        const a = j / round * PI * 2, c = Math.cos(a), q = Math.sin(a), belly = soft(0.25, 0.85, c), k = (1 - 0.13 * belly) * (1 + 0.02 * Math.sin(along * 3.1 / size + Math.sin(a * 3) * 1.4) * (1 - belly)) * end;
        const spot = 0.82 + 0.18 * Math.sin(along * 0.9 + Math.sin(a * 2 + along * 0.35) * 2), back = [0.15 * spot, 0.205 * spot, 0.225 * spot], under = [0.5, 0.47, 0.46];
        put(c * k, q * k, 0, c, q, 0, back.map((v, n) => v + (under[n] - v) * belly), j / round * 3, along / (size * 3.4), w);
      }
      if (i < steps) for (let j = 0; j < round; j++) { const k = i * (round + 1) + j; idx.push(k, k + 1, k + round + 1, k + 1, k + round + 2, k + round + 1); }
    }
    const tube = idx.length;
    const WAYS = { fine: [12, [[0.001, -0.02], [0.3, 0], [0.5, 0.12], [0.66, 0.34], [0.84, 0.4], [0.98, 0.26], [1, -0.2]]], plain: [9, [[0.001, 0], [0.46, 0.06], [0.72, 0.38], [0.98, 0.2], [1, -0.2]]], rough: [6, [[0.001, 0.02], [0.72, 0.36], [1, -0.15]]] };
    for (const side of [-1, 1]) for (let l = side > 0 ? 0.16 : 0.21; l < (kind === 'giant' ? 92 : 40);) {
      const r = b.thick(l) * size, [n, line] = WAYS[small || r < 0.27 ? 'rough' : r < 0.68 ? 'plain' : 'fine'];
      let m = 0; while (m < N - 1 && b.at[m + 1] < l) m++;
      const w = weigh(N - m - (l - b.at[m]) / (b.at[m + 1] - b.at[m])), a = side * 0.46, c = Math.cos(a), s = Math.sin(a), base = pos.length / 3, Z = 0.37;
      line.forEach(([d, h], i) => {
        const [e, g] = line[Math.min(line.length - 1, i + 1)], [d0, h0] = line[Math.max(0, i - 1)], tl = Math.hypot(e - d0, g - h0) || 1, up = (e - d0) / tl, out = -(g - h0) / tl, shade = 0.16 + 0.84 * soft(0.35, 0.8, d);
        for (let j = 0; j <= n; j++) {
          const q = j / n * PI * 2, x = Math.cos(q), y = Math.sin(q); // in the plane of the sucker: along the arm, and across
          put(c * (0.87 + h * Z) - s * y * d * Z, s * (0.87 + h * Z) + c * y * d * Z, x * d * Z, c * up - s * y * out, s * up + c * y * out, x * out, [0.62 * shade, 0.56 * shade, 0.53 * shade], 0, 0, w);
          if (i && j < n) { const k = base + (i - 1) * (n + 1) + j; idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); }
        }
      });
      l += r * Z * (small ? 3.4 : 2.25);
    }
    const geo = new T.BufferGeometry(), set = (name, l, n) => geo.setAttribute(name, new T.Float32BufferAttribute(l, n));
    set('position', pos, 3); set('normal', nor, 3); set('color', col, 3); set('uv', uv, 2); set('skinWeight', sw, 4); geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); geo.setIndex(idx);
    geo.addGroup(0, tube, 0); geo.addGroup(tube, idx.length - tube, 1);
    return (shapes[kind] = geo);
  }
  function make(geo) {
    const m = new T.SkinnedMesh(geo, [skin, cups]), bones = Array.from({ length: N + 1 }, () => { const b = new T.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
    m.bind(new T.Skeleton(bones, bones.map(() => new T.Matrix4())), new T.Matrix4());
    m.frustumCulled = false; m.castShadow = !small; m.receiveShadow = true; m.visible = false;
    return m;
  }
  // Bends a mesh along the joints of an arm
  function bend(m, J) {
    for (let j = 0; j <= N; j++) {
      const i = j * S, p = Math.max(0, j - 1) * S, q = Math.min(N, j + 1) * S, r = J[i + 3], e = m.skeleton.bones[j].matrixWorld.elements;
      let x = J[q] - J[p], y = J[q + 1] - J[p + 1], z = J[q + 2] - J[p + 2], l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; // the way it runs
      let ux = J[i + 5] * z - J[i + 6] * y, uy = J[i + 6] * x - J[i + 4] * z, uz = J[i + 4] * y - J[i + 5] * x; l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l; // the inside of the curl
      e[0] = ux * r; e[1] = uy * r; e[2] = uz * r; e[4] = (y * uz - z * uy) * r; e[5] = (z * ux - x * uz) * r; e[6] = (x * uy - y * ux) * r; e[8] = x * r; e[9] = y * r; e[10] = z * r; e[12] = J[i]; e[13] = J[i + 1]; e[14] = J[i + 2];
    }
    m.visible = true;
  }

  // ---------- Sand ----------
  // Where one comes up through the beach: a heap with clods on it, that swells, lets the arm through, and sinks again
  const TIERS = 7, TURN = 28, CLODS = 16;
  function heap() {
    const g = new T.BufferGeometry(), idx = [], at = []; // at: for each corner how far out and which way round, from where that is measured, and which clod
    for (let k = 0; k <= TIERS; k++) for (let i = 0; i <= TURN; i++) { at.push([k / TIERS, i / TURN * PI * 2, 0, 0, 0, -1]); if (k && i < TURN) { const s = (k - 1) * (TURN + 1) + i; idx.push(s, s + 1, s + TURN + 1, s + 1, s + TURN + 2, s + TURN + 1); } }
    for (let c = 0; c < CLODS; c++) {
      const d = 0.3 + rnd() * 0.72, a = (c + rnd() * 0.8) / CLODS * PI * 2, r = (0.09 + rnd() * 0.17) * (1.25 - d * 0.5), P = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((v) => v.map((q) => (q + (rnd() - 0.5) * 0.7) * r));
      for (const f of [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]]) for (const q of f) { idx.push(at.length); at.push([d, a, ...P[q], c]); }
    }
    for (const [name, n] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2]]) g.setAttribute(name, new T.BufferAttribute(new Float32Array(at.length * n), n));
    g.setIndex(idx); g.userData.at = at;
    const m = new T.Mesh(g, mats.sand); m.castShadow = !small; m.receiveShadow = true; m.frustumCulled = false; m.visible = false; root.add(m);
    return m;
  }
  // b: where it is. k: how high it has come, out of 1. wide: how far out it goes. open: has the arm come through?
  function pile(m, b, seed, k, wide, open) {
    const g = m.geometry, { at } = g.userData, p = g.attributes.position, c = g.attributes.color, u = g.attributes.uv, n = g.attributes.normal;
    for (let i = 0; i < at.length; i++) {
      const [d, a, x0, y0, z0, clod] = at[i], turn = a + (clod < 0 ? 0 : seed * 6), r = wide * d * (1 + 0.14 * Math.sin(turn * 2 + seed * 9) + 0.08 * Math.sin(turn * 5 + seed * 4)), x = b.x + Math.cos(turn) * r, z = b.z + Math.sin(turn) * r, y = W.groundAt(x, z);
      const lump = 1 + (0.2 * Math.sin(turn * 3 + seed * 7 + d * 2.5) + 0.2 * Math.sin(turn * 5 + seed * 3 - d * 6) + 0.13 * Math.sin(turn * 11 + d * 9)) * soft(0, 0.75, d), h = Math.max(0, 1 - d * d) ** 1.6 * (open ? 0.6 + 0.4 * soft(0.05, 0.4, d) : 1) * lump * wide * 0.34 * k;
      p.setXYZ(i, x + x0, y + h + y0 - (clod < 0 ? 0.05 * soft(0.8, 1, d) + (1 - k) * 0.04 : (1 - k) * 0.5), z + z0);
      const wet = TV.clamp((0.35 - y) / 0.9, 0, 1), far = soft(0.45, 1, d), tone = clod < 0 ? 1.02 * (1 - wet * 0.55) * (0.44 + 0.56 * far) * (1 - (1 - far) * 0.12 * Math.sin(turn * 9 + d * 14)) : 0.55; // what was deep down is wet, and dark
      c.setXYZ(i, tone, tone * 1.01, tone * 1.03); u.setXY(i, (x + x0) / 6 + y0 * 0.2, (z + z0) / 6);
    }
    for (const q of [p, c, u]) q.needsUpdate = true;
    g.computeVertexNormals();
    for (let t = 1; t <= TIERS; t++) { const i = t * (TURN + 1), j = i + TURN, x = n.getX(i) + n.getX(j), y = n.getY(i) + n.getY(j), z = n.getZ(i) + n.getZ(j), l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); n.setXYZ(j, x / l, y / l, z / l); } // no seam where it closes
    m.visible = true;
  }

  // ---------- Rings ----------
  // Lies on the sand, or on a deck, and fills up as the time runs out
  const RINGS = 7, ROUND = 72;
  function ring() {
    const g = new T.BufferGeometry(), idx = [], d = [];
    for (let k = 0; k < RINGS; k++) for (let i = 0; i <= ROUND; i++) { d.push([0, 0.25, 0.5, 0.75, 0.92, 1, 1.07][k]); if (k && i < ROUND) { const s = (k - 1) * (ROUND + 1) + i; idx.push(s, s + 1, s + ROUND + 1, s + 1, s + ROUND + 2, s + ROUND + 1); } }
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(d.length * 3), 3)); g.setAttribute('d', new T.Float32BufferAttribute(d, 1)); g.setIndex(idx);
    const m = new T.Mesh(g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { k: { value: 0 }, tone: { value: new T.Color(...PALE) } },
      vertexShader: 'attribute float d; varying float v; void main(){ v = d; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying float v; uniform float k; uniform vec3 tone;
        void main(){
          float edge = smoothstep(.925, .955, v) * (1. - smoothstep(1., 1.03, v)), glow = smoothstep(.6, .95, v) * (1. - smoothstep(.95, 1.07, v)) * .22;
          float full = (1. - smoothstep(k - .015, k, v)) * .07 + smoothstep(k - .16, k, v) * (1. - step(k, v)) * .26;
          gl_FragColor = vec4(tone, max(edge * .9, .03 * (1. - step(1., v)) + glow * .7 + full * (1. - step(.96, v))));
        }`,
    }));
    m.frustumCulled = false; m.renderOrder = 2; m.visible = false;
    return m;
  }
  function drape(m, r) {
    const p = m.geometry.attributes.position, d = m.geometry.attributes.d;
    for (let i = 0; i < p.count; i++) { const a = (i % (ROUND + 1)) / ROUND * PI * 2, x = r.x + Math.cos(a) * d.getX(i) * r.r, z = r.z + Math.sin(a) * d.getX(i) * r.r, g = W.groundAt(x, z); p.setXYZ(i, x, (Math.abs(g - r.y) < 1.6 ? Math.max(g, W.mood.sea || -9) : r.y) + 0.06, z); }
    p.needsUpdate = true; m.userData.at = `${r.x} ${r.z}`;
  }

  // ---------- What it takes ----------
  // While the map is being built: remembers where the pieces that can go are in its meshes
  function note(mesh, list) { list.forEach((b, k) => { if (b.part) (cuts[b.part] = cuts[b.part] || { out: false, at: [] }).at.push([mesh, k]); }); return mesh; }
  // Takes a piece out of the map's meshes, or puts it back
  function carve(id, out) {
    const c = cuts[id];
    if (!c || c.out === out) return;
    c.out = out;
    for (const [mesh, k] of c.at) {
      const index = mesh.geometry && mesh.geometry.index;
      if (mesh.userData.whole) { mesh.visible = !out; continue; } // lettering is a mesh of its own
      if (!mesh.userData.was) mesh.userData.was = index.array.slice();
      for (let i = k * 36; i < k * 36 + 36; i++) index.array[i] = out ? 0 : mesh.userData.was[i];
      index.needsUpdate = true;
    }
  }
  const asBox = (b) => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: (b.z0 + b.z1) / 2, w: b.x1 - b.x0, h: b.y1 - b.y0, d: b.z1 - b.z0, kind: b.kind });
  // Boxes, one mesh to a material, hung up by the point (x, y, z)
  function bundle(list, x, y, z) {
    const g = new T.Group(), by = new Map();
    for (const b of list) { if (!by.has(b.kind)) by.set(b.kind, []); by.get(b.kind).push(b); }
    for (const [kind, l] of by) { const m = tools.merge(l, mats[kind], true); m.position.set(-x, -y, -z); m.castShadow = m.castShadow && !small; g.add(m); }
    g.visible = false; root.add(g);
    return g;
  }
  // The edges of a container. l: half its length
  function frame(x, y, z, flat, l) {
    const list = [], post = (a, h, c, w, t, d) => list.push({ x: x + (flat ? c : a), y: y + h, z: z + (flat ? a : c), w: flat ? d : w, h: t, d: flat ? w : d, kind: 'rust' });
    for (const a of [-1, 1]) for (const b of [-1, 1]) { post(a * 1.28, b * 1.28, 0, 0.14, 0.14, l * 2 + 0.06); post(a * 1.28, 0, b * (l - 0.02), 0.14, 2.7, 0.14); post(0, a * 1.28, b * (l - 0.02), 2.7, 0.14, 0.14); }
    return list;
  }
  function pieces() {
    for (const g of [...fronts, ...boxes.flatMap((b) => [b.whole, ...(b.halves || [])])]) { root.remove(g); g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    fronts.length = boxes.length = 0;
    const [mx, my, mz] = W.maps[stage.map].kraken.mid;
    stage.ships.forEach((s, i) => {
      const k = i ? -1 : 1, x = mx * k, z = mz * k;
      // A bottom, which nobody sees until it is off the ground
      const keel = [[-5, 11.9, 12.8], ...[0, 1, 2, 3, 4, 5].map((n) => [1.85 + n * 1.7, 1.74, 13 * (1 - (n + 0.5) / 6) ** 0.72])].map(([u, w, d]) => ({ x: x + u * k, y: -1.75, z, w, h: 0.4, d, kind: 'hullred' }));
      const g = bundle([...s.boxes.filter((b) => b.kind).map(asBox), ...s.decor, ...keel], x, my, z);
      for (const q of s.signs) { const m = tools.lettering(q); m.position.x -= x; m.position.y -= my; m.position.z -= z; g.add(m); }
      fronts.push(g);
    });
    stage.crates.forEach((c) => { boxes.push({ c, whole: bundle([{ x: c.x, y: c.y, z: c.z, w: c.flat ? LONG * 2 : WIDE * 2, h: WIDE * 2, d: c.flat ? WIDE * 2 : LONG * 2, kind: c.kind }, ...frame(c.x, c.y, c.z, c.flat, LONG)], c.x, c.y, c.z), halves: null }); });
  }
  // Two halves, each with its long side along z and the cut end towards the other
  function halved(b) {
    if (b.halves) return b.halves;
    return (b.halves = [-1, 1].map((s) => bundle([{ x: b.c.x, y: b.c.y, z: b.c.z, w: WIDE * 2, h: WIDE * 2, d: HALF * 2, kind: b.c.kind }, { x: b.c.x, y: b.c.y, z: b.c.z - s * HALF, w: 2.3, h: 2.3, d: 0.06, kind: 'dark' }, ...frame(b.c.x, b.c.y, b.c.z, false, HALF)], b.c.x, b.c.y, b.c.z)));
  }

  // ---------- Every frame ----------
  function syncPieces(list, time) {
    const rip = list.find((a) => a.kind === 'rip'), up = rip ? time - rip.t0 : stage.torn ? 99 : -1, out = stage.torn || !!rip && up > 0;
    fronts.forEach((g, i) => {
      carve(`ship${i}`, out); g.visible = out && up < K.rip.gone + 0.2 && !!rip;
      if (!g.visible) return;
      const f = rip.front(Math.max(0, up)), k = i ? -1 : 1;
      g.position.set(f.x * k, f.y, f.z * k); g.rotation.set(f.rx * k, f.ry, f.rz * k);
    });
    boxes.forEach((b, i) => {
      const a = list.find((q) => q.kind === 'hurl' && q.i === i), m = stage.moved.find((q) => q.i === i), t = a ? time - a.t0 : 99, own = !!m || !!a && t > 0;
      carve(`crate${i}`, own);
      b.whole.visible = false; if (b.halves) b.halves[0].visible = b.halves[1].visible = false;
      if (!own) return;
      if (a && (a.cut === null || t < a.cut) && (t < K.hurl.land + 0.5 || !m || !m.at.length)) { const p = a.spot(t); b.whole.visible = true; b.whole.position.set(p.x, p.y, p.z); b.whole.rotation.set(p.tilt, p.yaw - (b.c.flat ? PI / 2 : 0), 0, 'YXZ'); if (p.roll) spin(b.whole, p, b.c.flat); return; }
      const at = m ? m.at : [];
      if (at.length === 1) { const q = at[0]; b.whole.visible = true; b.whole.position.set(q.x, q.y, q.z); b.whole.rotation.set(0, q.flat === b.c.flat ? 0 : PI / 2, 0, 'YXZ'); }
      else if (at.length === 2) halved(b).forEach((g, k) => {
        const q = at[k], s = k ? 1 : -1, e = a && a.cut !== null ? soft(0, 0.38, t - a.cut) : 1, o = a ? a.to : q; // from where it was cut, apart
        g.visible = true; g.rotation.set(0, q.flat ? PI / 2 : 0, 0, 'YXZ');
        g.position.set(q.x + (o.x + (q.flat ? s * HALF : 0) - q.x) * (1 - e), q.y + Math.sin(e * PI) * 0.9 + (o.y + 0.4 - q.y) * (1 - e), q.z + (o.z + (q.flat ? 0 : s * HALF) - q.z) * (1 - e));
        if (e < 1) g.rotateZ(s * (1 - e) * 0.9);
      });
    });
  }
  // Rolls it over its long side
  const turnQ = { a: null, v: null };
  function spin(g, p, flat) { turnQ.a = turnQ.a || new T.Quaternion(); turnQ.v = turnQ.v || new T.Vector3(); g.quaternion.multiply(turnQ.a.setFromAxisAngle(flat ? turnQ.v.set(1, 0, 0) : turnQ.v.set(0, 0, 1), p.roll)); }

  // kr: the match's kraken. time: in match time, an old one in the kill cam. where(id): where somebody is drawn, or null
  function sync(kr, time, dt, where) {
    clock += dt;
    if (home !== W.map || !root.visible) return;
    const list = kr ? kr.list.filter((a) => a.stop === undefined || time < a.stop) : [], used = { hand: 0, giant: 0 };
    let foam = 0, marks = 0, sand = 0;
    for (const a of list) {
      const t = time - a.t0;
      if (t < 0 || t > a.end) continue;
      for (const arm of a.arms) {
        if (small && arm.turn && arm.i % 3 === 2) continue; // phones do without the one that only watches
        arm.shown = a.kind === 'grab' && arm.who !== null && !arm.mine && t >= arm.got && t < a.off(arm) ? where(arm.who) : null;
        const pool = arms[arm.build], m = pool[used[arm.build]++] || pool[pool.push(make(shape(arm.build))) - 1];
        if (!m.parent) root.add(m);
        const J = arm.shape(t); bend(m, J);
        if (arm.b.dry) {
          const u = t - arm.from, off = a.off(arm), up = soft(-K.grab.stir, 0.3, u), k = (up + (u < 0 ? Math.sin(clock * 34) * 0.05 * up : 0)) * (1 - soft(off + 0.9, off + 2, t));
          if (k <= 0.01) continue;
          pile(heaps[sand] || (heaps[sand] = heap()), arm.b, arm.seed, k, arm.size * (small ? 1.9 : 2), u > 0.25); sand++;
          if (u < 0.5 && (arm.drip = (arm.drip || 0) - dt) < 0) { arm.drip = 0.06; const q = rnd() * 6.28, r = rnd() * 1.6; tools.burst(arm.b.x + Math.cos(q) * r, arm.b.y + 0.4 * k, arm.b.z + Math.sin(q) * r, rnd() < 0.5 ? SAND : DIRT, small ? 1 : 3, 3.4, 0.6, 0.09, 12); }
          continue;
        }
        // Where it breaks the surface
        let j = 0; while (j < N && J[j * S + 1] < -0.6) j++;
        if (j >= N) continue;
        const i = j * S, r = J[i + 3], f = foams[foam] || (foams[foam] = water()); foam++;
        f.visible = true; f.position.set(J[i], -0.47, J[i + 2]); f.rotation.z = clock * 0.25 + arm.seed * 6; f.scale.setScalar((r * 8 + 1.5) * (1 + Math.sin(clock * 3 + arm.seed * 9) * 0.05)); f.material.opacity = 0.85;
        if (!small && (arm.drip = (arm.drip || 0) - dt) < 0) { arm.drip = 0.07; const q = (8 + Math.floor(rnd() * (N - 12))) * S; if (J[q + 1] > 1) tools.burst(J[q] + (rnd() - 0.5) * J[q + 3], J[q + 1] - J[q + 3], J[q + 2] + (rnd() - 0.5) * J[q + 3], DROPS, 1, 0.5, 0.9, 0.06, 16); }
      }
      if (a.stop === undefined) for (const r of a.rings(t)) { const m = rings[marks] || (rings[marks] = ring()); if (!m.parent) root.add(m); marks++; if (m.userData.at !== `${r.x} ${r.z}`) drape(m, r); m.visible = true; m.material.uniforms.k.value = TV.clamp(r.k, 0.02, 1); }
    }
    for (const kind of ['hand', 'giant']) for (let i = used[kind]; i < arms[kind].length; i++) arms[kind][i].visible = false;
    for (let i = sand; i < heaps.length; i++) heaps[i].visible = false;
    if (fresh > 0) { fresh--; for (const m of heaps) m.visible = true; for (const m of [...arms.hand, ...arms.giant]) if (!m.visible) { for (const b of m.skeleton.bones) b.matrixWorld.makeTranslation(0, -90, 0); m.visible = true; } } // all of them, out of sight, or the first time they come up would hold up the picture
    for (let i = foam; i < foams.length; i++) foams[i].visible = false;
    for (let i = marks; i < rings.length; i++) { rings[i].visible = false; rings[i].userData.at = ''; }
    syncPieces(list, time);
  }
  function water() { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshLambertMaterial({ map: inks.foam, transparent: true, depthWrite: false })); m.rotation.x = -PI / 2; m.renderOrder = 3; root.add(m); return m; }

  // ---------- What flies about ----------
  TV.on('kraken', ({ what, x, y, z, of }) => {
    if (!root || home !== W.map) return;
    const { burst, jolt } = tools, n = small ? 0.5 : 1, B = (...a) => { a[4] = Math.round(a[4] * n); burst(...a); };
    if (what === 'stir') B(x, y, z, SAND, 12, 3, 0.6, 0.09, 12);
    else if (what === 'rise' && of.b.dry) { B(x, y + 0.5, z, SAND, 46, 9, 1, 0.17, 15); B(x, y + 0.5, z, DIRT, 30, 6, 1.1, 0.24, 14); B(x, y + 0.4, z, DUST, 24, 4, 1.1, 0.16, 5); }
    else if (what === 'sink' && of.b.dry) { B(x, y + 0.3, z, SAND, 22, 4, 0.8, 0.12, 13); B(x, y + 0.3, z, DUST, 14, 3, 1, 0.14, 4); }
    else if (what === 'rise') { const big = of.build === 'giant' ? 2 : 1; B(x, -0.4, z, DROPS, 34 * big, 7 * big, 1.1, 0.16 * big, 13); B(x, -0.3, z, FOAM, 20 * big, 4, 0.8, 0.1, 9); }
    else if (what === 'reach') B(x, y, z, DROPS, 26, 6, 0.9, 0.1, 13);
    else if (what === 'sink') { B(x, -0.4, z, DROPS, 22, 5, 0.9, 0.13, 13); B(x, -0.3, z, FOAM, 14, 3, 0.8, 0.1, 9); }
    else if (what === 'caught') { B(x, y + 0.3, z, SAND, 16, 6, 0.6, 0.1, 15); B(x, y + 1, z, DROPS, 14, 6, 0.6, 0.09, 14); }
    else if (what === 'severed') B(x, y, z, INK, 46, 7, 0.9, 0.13, 14);
    else if (what === 'wound') { B(x, y, z, of ? INK : DROPS, of ? 12 : 7, 5, 0.5, 0.08, 13); }
    else if (what === 'free') B(x, y + 1, z, DROPS, 16, 5, 0.6, 0.09, 14);
    else if (what === 'toss') B(x, y + 1, z, FOAM, 20, 9, 0.6, 0.09, 10);
    else if (what === 'lift') { B(x, y - 1, z, DIRT, 40, 6, 0.9, 0.16, 14); B(x, y, z, RUST, 16, 6, 0.6, 0.08, 14); }
    else if (what === 'land') { B(x, y - 1, z, DIRT, 60, 10, 0.9, 0.2, 15); B(x, y - 0.8, z, DUST, 26, 7, 1, 0.14, 8); }
    else if (what === 'cut') { B(x, y, z, SPARK, 34, 13, 0.45, 0.06, 10); B(x, y, z, COLD, 18, 9, 0.4, 0.05, 6); }
    else if (what === 'clamp') { for (const u of [-5, 0, 5]) B(x + u, y, z, DIRT, 18, 7, 0.8, 0.14, 14); }
    else if (what === 'tear') { for (const u of [-5, -2, 1, 4]) { B(x + 1, y + u, z + u * 0.6, SPARK, 20, 10, 0.5, 0.07, 14); B(x, y + u, z - u, DIRT, 26, 8, 1.3, 0.3, 12); } B(x + 8, 0.6, z, DUST, 50, 9, 1.4, 0.34, 5); }
    else if (what === 'sunk') for (const u of [-8, -3, 3, 8]) { B(x + u, -0.3, z, DROPS, 44, 13, 1.6, 0.34, 13); B(x + u, -0.2, z, FOAM, 30, 8, 1.2, 0.18, 9); }
    jolt(what, x, y, z);
  });

  // ---------- Set up ----------
  function init(three, into, worldMats, more) {
    T = three; scene = into; mats = worldMats; tools = more; small = !!TV.Touch.on;
    root = new T.Group(); scene.add(root);
    const tex = (n, color) => { const t = new T.CanvasTexture(canvas(n)); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = small ? 2 : 8; if (color) t.colorSpace = T.SRGBColorSpace; return t; };
    inks = { map: tex(small ? 256 : 512, true), bump: small ? null : tex(512, false), foam: tex(256, true), done: false };
    skin = small ? new T.MeshLambertMaterial({ map: inks.map, vertexColors: true }) : new T.MeshPhongMaterial({ map: inks.map, bumpMap: inks.bump, bumpScale: 2.2, vertexColors: true, specular: 0x28343b, shininess: 34 });
    cups = small ? new T.MeshLambertMaterial({ vertexColors: true }) : new T.MeshPhongMaterial({ vertexColors: true, specular: 0x242a2e, shininess: 40 });
  }
  // Another map. mood: as in world.js
  function show() {
    const has = stage.map === W.map && !!W.maps[W.map].kraken;
    home = has ? W.map : ''; root.visible = has;
    if (!has) return;
    paint();
    if (built !== stage.map) { built = stage.map; pieces(); }
    for (const [kind, n] of [['hand', 3], ['giant', small ? 4 : 6]]) while (arms[kind].length < n) { const m = make(shape(kind)); arms[kind].push(m); root.add(m); }
    while (heaps.length < 3) heaps.push(heap());
    fresh = 2;
  }
  // For the warm-up: one of everything, so no shader has to be built in a match
  function samples() {
    const g = new T.BufferGeometry(), f = (l, n) => new T.Float32BufferAttribute(l, n);
    g.setAttribute('position', f([0, 0, 0, 0.1, 0, 0, 0, 0.1, 0], 3)); g.setAttribute('normal', f([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('color', f(new Array(9).fill(1), 3)); g.setAttribute('uv', f([0, 0, 1, 0, 0, 1], 2));
    g.setAttribute('skinWeight', f([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(new Array(12).fill(0), 4)); g.setIndex([0, 1, 2, 0, 1, 2]); g.addGroup(0, 3, 0); g.addGroup(3, 3, 1);
    const arm = make(g), r = ring(), f2 = water(); root.remove(f2);
    for (const b of arm.skeleton.bones) b.matrixWorld.makeTranslation(0, -20, 0);
    arm.visible = r.visible = true;
    return [arm, r, f2];
  }

  TV.Tentacles = { init, show, sync, note, samples, get list() { return { arms, rings, foams, heaps, fronts, boxes, cuts }; } };
})();

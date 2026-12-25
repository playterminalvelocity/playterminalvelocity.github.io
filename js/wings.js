// Wings, made of feathers that each turn about their own root, so a wing folds up and fans out the way a bird's does. What shape
// one is in comes down to three numbers: how far it is open, how high it is raised and how far it is swept back. They follow
// whatever the wearer is doing, on springs, so a jump beats them down and a fall throws them up.
// They are worn with the kit in nocturne.js.
(() => {
  const { PI, clamp, mix, rng, canvas, buffer, toGeometry, MATS } = TV.Figures.kit;
  const RAD = PI / 180, smooth = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); }, ease = (a, b, rate, dt) => b + (a - b) * Math.exp(-dt * rate);
  const table = (rows) => (t) => { let i = 0; while (i < rows.length - 2 && t > rows[i + 1][0]) i++; const [[p, a], [q, b]] = rows.slice(i, i + 2); return mix(a, b, clamp((t - p) / (q - p), 0, 1)); };

  // ---------- Shape ----------
  // In the plane of the wing: out to the side, up, and towards their back. Three bones reach the elbow, the wrist and the tip.
  // Where each points when the wing is shut and when it is open, in degrees up from straight out
  const BONES = [0.19, 0.3, 0.23], SHUT = [46, 76, -68], OPEN = [22, 40, 10];
  // The long feathers, by where they grow: 0 is the shoulder, 1 the elbow, 2 the wrist and 3 the tip
  const CLOSED = table([[0, -101], [1, -96], [2, -91], [3, -80]]), FANNED = table([[0, -106], [0.6, -101], [1.2, -93], [1.6, -84], [2, -69], [2.35, -48], [2.7, -23], [3, 4]]);
  const LONG = table([[0, 0.33], [0.6, 0.41], [1.2, 0.52], [1.7, 0.64], [2, 0.75], [2.35, 0.92], [2.7, 1.0], [3, 0.92]]), WIDE = table([[0, 0.04], [1.6, 0.047], [2.3, 0.05], [2.8, 0.043], [3, 0.036]]);
  // How wide a feather is on its way from root to tip
  const FLIGHT = [[0, 0.24], [0.1, 0.68], [0.32, 1], [0.7, 1], [0.89, 0.8], [0.97, 0.42], [1, 0]], COVER = [[0, 0.5], [0.45, 1], [0.86, 0.8], [1, 0]], SCALE = [[0, 0.62], [0.62, 1], [1, 0]];

  MATS.feather = () => { const m = MATS.gloss(); m.specular.set(0x20232b); m.shininess = 26; m.map = canvas(64, 256, (g) => { // a shaft, and barbs that run out from it towards the tip
    const R = rng(5), rim = g.createLinearGradient(0, 0, 64, 0);
    for (const [at, c] of [[0, '#54565c'], [0.05, '#e6e7eb'], [0.16, '#b4b6bc'], [0.46, '#8e9097'], [0.54, '#888a91'], [0.84, '#aeb0b7'], [0.95, '#e8e9ed'], [1, '#54565c']]) rim.addColorStop(at, c);
    g.fillStyle = rim; g.fillRect(0, 0, 64, 256);
    for (const s of [-1, 1]) for (let y = -40; y < 300; y += 2.5) { g.strokeStyle = `rgba(10,11,16,${0.05 + R() * 0.2})`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(32, y); g.quadraticCurveTo(32 + s * 18, y - 9, 32 + s * 32, y - 30); g.stroke(); }
    for (let i = 0; i < 5; i++) { const s = R() < 0.5 ? -1 : 1, y = 20 + R() * 200; g.strokeStyle = 'rgba(6,6,10,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(32 + s * 12, y - 5); g.lineTo(32 + s * 32, y - 30); g.stroke(); } // where it has split
    g.fillStyle = '#d9dce4'; g.fillRect(31, 0, 2, 256);
  }); return m; };

  // Adds a feather to a buffer. Points are kept as distances along it, across it and out of the wing, and shape() below puts them
  // where they belong
  function feather(b, side, long, wide, rows, color, tone, bow = 0, root = 0.68) { // root: how dark it is where the feathers above lie on it
    let last = 0, had = 0;
    for (const [k, w] of rows) {
      const first = b.p.length / 3, cells = w ? [-1, 0, 1] : [0], s = tone * (root + (1.14 - root) * k);
      for (const c of cells) { const half = wide * w * (c > 0 ? 0.78 : 1), n = Math.hypot(c * 0.38, 1); b.p.push(k * long, c * half - bow * k * k * long, -Math.abs(c) * half * 0.2); b.n.push(0, c * 0.38 / n, 1 / n); b.u.push(0.5 + c * 0.5, 1 - k); b.c.push(color.r * s, color.g * s, color.b * s); }
      const tri = (x, y, z) => (side > 0 ? b.i.push(x, y, z) : b.i.push(x, z, y));
      for (let c = 0; c < had - 1; c++) if (cells.length > 1) { tri(last + c, first + c, first + c + 1); tri(last + c, first + c + 1, last + c + 1); } else tri(last + c, first, last + c + 1);
      last = first; had = cells.length;
    }
  }

  // side: -1 is the left one. o: size, how many feathers, and the seed for what sets them apart
  function grow(f, name, [x, y, z], side, o) {
    const g = f.joint(name, 'chest', x * side, y, z), b = f.on(name, 'feather'), R = rng(o.seed), S = o.size, Q = b.quills = [], col = new window.THREE.Color(o.color).multiplyScalar(o.light || 1), many = (n) => Math.round(n * o.many);
    Object.assign(g.userData, { side, size: S, lower: !!o.lower, tint: [col.r, col.g, col.b] });
    // rel: its angles are measured from the bone it is on. flex: how much the air bends it
    const add = (t, off, shut, open, lift, flex, rel, draw) => { const at = b.p.length / 3; draw(); Q.push(t, off * S, shut * RAD, open * RAD, lift * S, flex, rel, at, b.p.length / 3); };
    const row = (n, from, to, each) => { for (let i = 0; i < n; i++) each(mix(from, to, i / (n - 1)), i / (n - 1), i); };

    row(12, -0.2, 3.12, (t, q, i) => add(t, 0, 0, 0, 0, 0, 1, () => { // the arm under it all
      const r = S * mix(0.034, 0.011, q ** 1.3) * (i === 11 ? 0.2 : 1), first = b.p.length / 3;
      for (let s = 0; s <= 8; s++) { const a = s / 8 * 2 * PI; b.p.push(0, Math.cos(a) * r, Math.sin(a) * r * 0.72); b.n.push(0, Math.cos(a), Math.sin(a)); b.u.push(0.1, 0.5); b.c.push(col.r * 0.5, col.g * 0.5, col.b * 0.5); }
      if (i) for (let s = 0; s < 8; s++) { const p = first - 9 + s, r = first + s; for (const [x, y, z] of [[p, p + 1, r], [p + 1, r + 1, r]]) if (side > 0) b.i.push(x, y, z); else b.i.push(x, z, y); }
    }));
    row(many(23), 0, 1, (q) => { const t = 0.3 + 2.7 * q ** 0.9, j = (R() - 0.5) * 3; add(t, -0.006, CLOSED(t) + j * 0.5, FANNED(t) + j, (q - 0.5) * 0.045, 1, 0, () => feather(b, side, LONG(t) * S * (0.97 + R() * 0.06), WIDE(t) * S, FLIGHT, col, 0.78 + R() * 0.2, 0.05 + 0.05 * q)); });
    for (const face of [1, -1]) { // their back, then their front
      const less = face > 0 ? 1 : 0.8;
      row(many(17 * less), 0.25, 2.92, (t) => add(t, -0.002, CLOSED(t) + (R() - 0.5) * 4, FANNED(t) + (R() - 0.5) * 5, face * 0.0285, 0.4, 0, () => feather(b, side, LONG(t) * S * (0.43 + R() * 0.04), 0.04 * S, COVER, col, 0.92 + R() * 0.2, 0.05, 0.3)));
      row(many(16 * less), 0.12, 2.86, (t) => add(t, 0.004, CLOSED(t) + (R() - 0.5) * 6, FANNED(t) + (R() - 0.5) * 7, face * 0.0345, 0.2, 0, () => feather(b, side, (LONG(t) * 0.21 + 0.045) * S * (0.94 + R() * 0.12), 0.036 * S, COVER, col, 1.04 + R() * 0.2, 0.04, 0.24)));
      for (const [off, long, lift] of face > 0 ? [[-0.004, 0.105, 0.0395], [0.014, 0.09, 0.042]] : [[0.008, 0.1, 0.0395]]) row(many(19 * less), 0.05, 2.9, (t) => add(t, off, CLOSED(t) + (R() - 0.5) * 12, FANNED(t) + (R() - 0.5) * 12, face * lift, 0, 0, () => feather(b, side, long * S * (0.88 + R() * 0.24), 0.029 * S, SCALE, col, 1.12 + R() * 0.24, 0, 0.2)));
    }
    row(many(17), 0.1, 2.95, (t) => add(t, 0.02, -15 - R() * 9, -13 - R() * 9, (R() - 0.5) * 0.02, 0, 1, () => feather(b, side, 0.1 * S * (0.85 + R() * 0.3), 0.024 * S, SCALE, col, 1.05 + R() * 0.24))); // along the leading edge
    for (let i = 0; i < 3; i++) add(2.02 + i * 0.04, 0.012, -62 - i * 9, 14 - i * 12, 0.036, 0.2, 0, () => feather(b, side, (0.23 - i * 0.03) * S, 0.021 * S, COVER, col, 1.1)); // and the thumb
    b.quills = Float32Array.from(Q);
    return g;
  }

  // ---------- Bending it ----------
  const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), slope = (a, b, c, d, t) => 0.5 * ((c - a) + 2 * (2 * a - 5 * b + 4 * c - d) * t + 3 * (3 * b - a - 3 * c + d) * t * t);
  const REST = [0.5, 0.05, 0.7], SPENT = [0.82, -0.3, 0.16]; // open, raised, swept back: worn by nobody, and by somebody dead
  function fit(g, mesh) {
    const T = window.THREE, rest = mesh.geometry, Q = rest.userData.quills, P = rest.attributes.position.array, N = rest.attributes.normal.array, { side, size } = g.userData;
    const geo = mesh.geometry = rest.clone(); geo.userData = { own: true }; geo.boundingSphere = new T.Sphere(new T.Vector3(), 1.9 * size); // the clone is freed with the body, see vrm.js
    const p = geo.attributes.position.array, n = geo.attributes.normal.array, K = new Float64Array(12);
    // limp: 1 once whoever wore it is dead
    const shape = (limp = 0) => {
      const u = g.userData, at = u.at || REST, open = mix(at[0], SPENT[0], limp), raise = mix(at[1], SPENT[1], limp), sweep = mix(at[2], SPENT[2], limp), alive = 1 - limp;
      const bend = (u.bend || 0) * alive, lag = (u.lag || 0) * alive, wave = (u.wave || 0) * alive, beat = u.beat || 0, planes = limp ? [] : u.planes || [], walls = planes.length, cup = mix(0.16, -0.2, open) / size, tilt = -0.15 * alive;
      const cs = Math.cos(sweep), ss = Math.sin(sweep), ct = Math.cos(tilt), st = Math.sin(tilt);
      let x = 0, y = 0;
      for (let i = 0; i < 3; i++) { const a = mix(SHUT[i], OPEN[i], open) * RAD + raise, l = BONES[i] * size; x += Math.cos(a) * l; y += Math.sin(a) * l; K[i * 2 + 4] = x; K[i * 2 + 5] = y; }
      K[2] = K[3] = 0; K[0] = -K[4] * 0.6; K[1] = -K[5] * 0.6; K[10] = K[8] + (K[8] - K[6]) * 0.6; K[11] = K[9] + (K[9] - K[7]) * 0.6;
      for (let q = 0; q < Q.length; q += 9) {
        const t = Q[q], s = clamp(Math.floor(t), 0, 2), k = t - s, o = s * 2, tx = slope(K[o], K[o + 2], K[o + 4], K[o + 6], k), ty = slope(K[o + 1], K[o + 3], K[o + 5], K[o + 7], k), l = Math.hypot(tx, ty) || 1, off = Q[q + 1] / l;
        const rx = spline(K[o], K[o + 2], K[o + 4], K[o + 6], k) - ty * off, ry = spline(K[o + 1], K[o + 3], K[o + 5], K[o + 7], k) + tx * off;
        const flex = Q[q + 5], a = mix(Q[q + 2], Q[q + 3], open) + (Q[q + 6] ? Math.atan2(ty, tx) : raise + lag * flex * (0.4 + t * 0.2)), c = Math.cos(a), d = Math.sin(a), lift = Q[q + 4], curl = flex * (bend + wave * Math.sin(beat + t * 2.4)) / size;
        for (let i = Q[q + 7] * 3, end = Q[q + 8] * 3; i < end; i += 3) {
          const f = P[i], w = P[i + 1], U = rx + c * f - d * w, W = ry + d * f + c * w, Z = lift + P[i + 2] + curl * f * f + cup * U * Math.abs(U), V = W * ct - Z * st, B = W * st + Z * ct;
          let X = (U * cs - B * ss) * side, Y = V, D = U * ss + B * cs;
          for (let j = 0; j < walls; j++) { const e = planes[j], far = e[0] * X + e[1] * Y + e[2] * D + e[3]; if (far < 0) { X -= e[0] * far; Y -= e[1] * far; D -= e[2] * far; } } // it lies along the floor, or a wall, and not in it
          p[i] = X; p[i + 1] = Y; p[i + 2] = D;
          const nf = N[i] - 2 * curl * f * N[i + 2], nw = N[i + 1], nu = c * nf - d * nw - 2 * cup * Math.abs(U) * N[i + 2], nv = d * nf + c * nw, nz = N[i + 2], v = nv * ct - nz * st, z = nv * st + nz * ct;
          n[i] = (nu * cs - z * ss) * side; n[i + 1] = v; n[i + 2] = nu * ss + z * cs;
        }
      }
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
    };
    shape();
    return shape;
  }

  // ---------- Movement ----------
  // How open, how raised and how far swept back: in the menu, on their feet, running, in a dash, in the air, on a wall, crouched, in a slide and thrown back
  const SHOW = [0.9, 0.46, 0.46], STAND = [0.46, 0.04, 0.72], RUN = [0.2, -0.02, 1.04], DASH = [0.04, -0.1, 1.32], AIR = [0.94, 0.1, 0.34], WALL = [0.2, 0.1, 1.08], LOW = [0.03, 0.12, 0.96], SLIDE = [0.12, 0, 1.04], THROWN = [0.62, -0.46, 0.4];

  // f, l: how fast they are going forward and to their left, as their chest sees it. turn: how fast they are turning
  function move(v, f, l, vy, turn, clock, dt, id) {
    const go = v.low, s = v.flight || (v.flight = { at: {}, by: {}, far: { '-1': 1.3, 1: 1.3 }, beat: id * 1.3, look: 1 }), sp = Math.hypot(f, l), goal = [0, 0, 0];
    const to = (pose, k) => { if (k > 0.001) for (let i = 0; i < 3; i++) goal[i] += (pose[i] - goal[i]) * k; };
    to(go ? STAND : SHOW, 1);
    if (go) {
      const air = go.fly * (1 - go.wall);
      to(RUN, smooth(sp / 9) * (1 - go.fly)); to(DASH, go.dash);
      const fast = smooth((sp - 7) / 18); // the faster they fly, the more they fold
      to([mix(AIR[0], 0.3, fast), AIR[1] + clamp(-vy * 0.05, -0.5, 0.62) * (1 - fast * 0.5), mix(AIR[2], 1.0, fast)], air);
      if (go.rope) to([0.35, 0.05, 1.02], air * 0.8);
      const q = go.chest, back = 2 * (q.y * q.z + q.w * q.x); // how far they lean back: the higher the wings have to be to clear the floor
      to(WALL, go.wall); to(LOW, go.w * (1 - go.wall)); to([SLIDE[0], clamp(1.25 * back, -0.2, 0.7), SLIDE[2]], go.w * go.slide); to(THROWN, go.flung);
      if (go.kick && go.flung) { goal[0] += 0.3 * go.kick * go.flung; goal[1] += 0.9 * go.kick * go.flung; }
      room(v, s, go);
      const lost = (go.dash > 0.5 && !(s.dash > 0.5) ? 2 : 0) + (go.fly < 0.5 && s.fly >= 0.5 && s.sink < -9 ? 3 : 0) + (go.flung > 0.4 && !(s.flung > 0.4) ? 4 : 0) + ((v.sore || 0) > (s.sore || 0) ? 2 : 0) + (Math.random() < dt * Math.min(sp, 20) * 0.012 ? 1 : 0);
      if (lost) { const yaw = v.root.rotation.y, c = Math.cos(yaw), n = Math.sin(yaw); shed(v.root, lost, -f * n - l * c, vy, l * n - f * c); }
      if (go.fly >= 0.5) s.sink = vy;
      s.dash = go.dash; s.fly = go.fly; s.flung = go.flung; s.sore = v.sore || 0;
    }
    const breath = Math.sin(clock * 1.25 + id), stride = go ? smooth(sp / 6) * (1 - go.fly) * (1 - go.w) * Math.sin((v.walk || 0) * 2) : 0;
    s.beat += dt * (2.2 + Math.min(sp, 20) * 0.7);
    for (const g of v.wings) {
      const u = g.userData, k = u.side, at = s.at[g.name] || (s.at[g.name] = [...goal]), by = s.by[g.name] || (s.by[g.name] = [0, 0, 0]), near = go ? smooth((s.far[k] - 0.38) / 0.85) : 1;
      const lead = u.lower && s.at[k < 0 ? 'wingL' : 'wingR'], want = lead ? [lead[0] * 0.96, lead[1] - mix(0.34, 0.74, lead[0]), lead[2] + 0.1] : [...goal]; // the lower pair follow the upper one
      if (!lead) {
        want[0] = Math.min(want[0], near) + (go ? 0.02 : 0.03) * breath; want[1] += 0.018 * breath + 0.05 * stride + clamp(turn * k * 0.05, -0.3, 0.3) * (go ? 1 : 0); want[2] = Math.max(want[2] + clamp(-k * l * 0.04, -0.4, 0.35), (1 - near) * 1.1);
      }
      for (let left = Math.min(dt, 0.1); left > 0; left -= 0.017) { const h = Math.min(left, 0.017); for (let i = 0; i < 3; i++) { by[i] += ((want[i] - at[i]) * (lead ? 150 : 105) - by[i] * (lead ? 17 : 13)) * h; at[i] += by[i] * h; } }
      at[0] = clamp(at[0], 0, 1.08); at[2] = clamp(at[2], 0, 1.5);
      u.at = at; u.beat = s.beat + (u.lower ? 1.5 : 0) + k;
      u.bend = ease(u.bend || 0, clamp(f * 0.012, -0.05, 0.16) * at[0] - clamp(by[2] * 0.02, -0.15, 0.15), 16, dt); u.lag = ease(u.lag || 0, clamp(-by[1] * 0.045, -0.4, 0.4) + clamp(-vy * 0.012, -0.08, 0.2) * at[0], 18, dt);
      u.wave = 0.006 + Math.min(sp, 20) * 0.0022;
      u.planes = go ? TV.Stance.against(v, g) : null;
    }
  }
  // They fold when there is something beside or behind them. One side a frame is enough
  function room(v, s, go) {
    s.look = -s.look; const k = s.look, yaw = v.root.rotation.y, c = Math.cos(yaw), n = Math.sin(yaw), x = k * 0.82, z = 0.57, p = v.root.position;
    const hit = TV.World.raycast({ x: p.x, y: p.y + 1.3 - go.w * 0.55, z: p.z }, { x: x * c + z * n, y: 0, z: z * c - x * n }, 1.3);
    s.far[k] = hit ? hit.t : 1.3;
  }

  // ---------- Loose feathers ----------
  // They come off in a dash, a hard landing or a hit, and more of them when whoever wore them falls. They sink from side to
  // side, lie on the floor for a while and shrink away
  const NAMES = ['wingL', 'wingR', 'plumeL', 'plumeR'], MOST = 64, LYING = 2.2;
  let sheet = null, at, turned, tilt, flat, size, axis, into, tint;
  const loose = [];
  function init(T, scene) {
    const b = buffer();
    feather(b, 1, 0.3, 0.036, FLIGHT, new T.Color(1, 1, 1), 1, 0.07, 0.8);
    for (let i = 0; i < b.p.length; i += 3) b.p[i] -= 0.15; // held by the middle
    sheet = new T.InstancedMesh(toGeometry(b), MATS.feather(), MOST); sheet.count = 0; sheet.frustumCulled = false;
    at = new T.Vector3(); turned = new T.Quaternion(); tilt = new T.Quaternion(); size = new T.Vector3(); axis = new T.Vector3(); into = new T.Matrix4(); tint = new T.Color();
    flat = new T.Quaternion().setFromEuler(new T.Euler(-PI / 2, 0, 0));
    sheet.setColorAt(0, tint); scene.add(sheet);
  }
  // One to draw before a match, so its shader is ready
  function samples() { const T = window.THREE, m = new T.InstancedMesh(sheet.geometry, sheet.material, 1); m.setMatrixAt(0, new T.Matrix4()); m.setColorAt(0, tint); return [m]; }
  // n of them, off whoever this is, who was moving this fast
  function shed(root, n, vx, vy, vz, far = 1) {
    const wings = sheet ? NAMES.map((k) => root.getObjectByName(k)).filter(Boolean) : [], some = (k) => (Math.random() - 0.5) * 2 * k;
    for (let i = 0; i < n && wings.length; i++) {
      const g = wings[Math.floor(Math.random() * wings.length)], out = 0.25 + Math.random() * 0.5; g.updateWorldMatrix(true, false);
      at.set(g.userData.side * out * g.userData.size, some(0.3), 0.12 + Math.random() * 0.25).applyMatrix4(g.matrixWorld);
      const floor = TV.World.groundBelow(at.x, at.y + 0.2, at.z, 40);
      loose.push({ x: at.x, y: at.y, z: at.z, vx: vx * 0.22 + some(1.2) * far, vy: Math.max(-2, vy * 0.2) + (0.4 + Math.random() * 1.2) * far, vz: vz * 0.22 + some(1.2) * far, yaw: Math.random() * 2 * PI, spin: some(1.6), beat: Math.random() * 6, pace: 2.6 + Math.random() * 1.6, floor: floor ? floor.y : -1e3, size: 0.55 + Math.random() * 0.5, tint: g.userData.tint, age: 0, down: 0 });
      if (loose.length > MOST) loose.shift();
    }
  }
  function tick(dt) {
    if (!sheet || !loose.length && !sheet.count) return;
    let n = 0;
    for (let i = loose.length - 1; i >= 0; i--) {
      const q = loose[i]; q.age += dt;
      if (q.age > 12 || q.down && q.age - q.down > LYING + 0.6) { loose.splice(i, 1); continue; }
      if (!q.down) {
        const drag = Math.exp(-dt * 2.6), sway = Math.cos(q.beat) * Math.min(1, q.age * 1.5); // the more it leans, the further it slips that way
        q.beat += dt * q.pace; q.yaw += q.spin * dt; q.vx *= drag; q.vz *= drag; q.vy = mix(-0.85, q.vy, drag);
        q.x += (q.vx + Math.sin(q.yaw) * sway * 0.9) * dt; q.z += (q.vz + Math.cos(q.yaw) * sway * 0.9) * dt; q.y += (q.vy + 0.35 * Math.sin(q.beat) ** 2) * dt;
        if (q.y < q.floor + 0.02) { q.y = q.floor + 0.02; q.down = q.age; }
      }
      const lie = q.down ? Math.exp((q.down - q.age) * 9) : 1, end = q.down ? clamp((LYING + 0.6 - q.age + q.down) / 0.6, 0, 1) : 1;
      turned.setFromAxisAngle(axis.set(0, 1, 0), q.yaw).multiply(flat); tilt.setFromAxisAngle(axis.set(Math.cos(q.yaw), 0, -Math.sin(q.yaw)), Math.cos(q.beat) * 0.75 * lie);
      into.compose(at.set(q.x, q.y, q.z), turned.premultiply(tilt), size.setScalar(q.size * end));
      sheet.setMatrixAt(n, into); sheet.setColorAt(n++, tint.setRGB(...q.tint));
    }
    sheet.count = n; sheet.instanceMatrix.needsUpdate = true; if (sheet.instanceColor) sheet.instanceColor.needsUpdate = true;
  }
  function clear() { loose.length = 0; if (sheet) sheet.count = 0; }

  TV.Wings = { NAMES, grow, fit, move, init, samples, shed, tick, clear, get loose() { return loose.length; } };
})();

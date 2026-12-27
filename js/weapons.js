// Pistol, rifles, katana and dagger. Guns are cut out as side profiles with bevelled edges that catch
// the light. Barrels point along -Z with the grip at the origin; blades point along +Y.
// Any of them can be painted with one of the drawings in finishes.js.
(() => {
  let T, K, Metal, Finish, BLIND;
  const PI = Math.PI, shared = new Map();
  const once = (key, make) => { if (!shared.has(key)) shared.set(key, make()); return shared.get(key); };
  const GUN = 0x3a3d44, DARK = 0x1c1d21, GRIP = 0x292a2f, STEEL = 0x787d87;

  // One flat face with its own corners, turned to look along `out`. past: see lay()
  function flat(b, pts, out, col, k, past) {
    const base = b.p.length / 3;
    if (past && b.past) pts.forEach((p, i) => { b.past[base + i] = past(p); });
    const n = new T.Vector3().subVectors(pts[1], pts[0]).cross(new T.Vector3().subVectors(pts[2], pts[0]));
    const flip = n.dot(out) < 0;
    n.multiplyScalar(flip ? -1 : 1).normalize();
    for (const p of pts) { b.p.push(p.x, p.y, p.z); b.n.push(n.x, n.y, n.z); b.u.push(0, 0); b.c.push(col.r * k, col.g * k, col.b * k); }
    for (let i = 1; i < pts.length - 1; i++) if (flip) b.i.push(base, base + i + 1, base + i); else b.i.push(base, base + i, base + i + 1);
  }

  // A side profile [[z, y], ...] cut from a sheet w thick, with worn, lighter edges
  function plate(b, outline, w, color, bevel = 0.003, x = 0) {
    let area = 0;
    outline.forEach((p, i) => { const q = outline[(i + 1) % outline.length]; area += p[0] * q[1] - q[0] * p[1]; });
    const P = area < 0 ? outline.slice().reverse() : outline, n = P.length, col = new T.Color(color), h = w / 2, e = Math.min(bevel, h * 0.8);
    const normal = P.map((p, i) => { const q = P[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; });
    const inset = P.map((p, i) => {
      const a = normal[(i + n - 1) % n], c = normal[i], k = e / Math.max(0.35, 1 + a[0] * c[0] + a[1] * c[1]);
      return [p[0] - (a[0] + c[0]) * k, p[1] - (a[1] + c[1]) * k];
    });
    const at = (p, side) => new T.Vector3(x + side, p[1], p[0]);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, out = new T.Vector3(0, normal[i][1], normal[i][0]), over = (p) => { const k = h - e - Math.abs(p.x - x); return [normal[i][0] * k, normal[i][1] * k]; };
      for (const s of [-1, 1]) flat(b, [at(P[i], s * (h - e)), at(P[j], s * (h - e)), at(P[j], 0), at(P[i], 0)], out, col, 1.1, over);
      for (const s of [-1, 1]) flat(b, [at(P[i], s * (h - e)), at(P[j], s * (h - e)), at(inset[j], s * h), at(inset[i], s * h)], out.clone().setX(s), col, 2.1);
    }
    for (const t of T.ShapeUtils.triangulateShape(inset.map((p) => new T.Vector2(p[0], p[1])), [])) {
      for (const s of [-1, 1]) flat(b, t.map((i) => at(inset[i], s * h)), new T.Vector3(s, 0, 0), col, 1);
    }
  }
  const bar = (b, z0, z1, y0, y1, w, color, bevel, x) => plate(b, [[z0, y0], [z1, y0], [z1, y1], [z0, y1]], w, color, bevel, x);

  // Round parts along the barrel: rings of [z, radius]
  function turned(b, y, rings, color, seg = 14) {
    const m = new T.Matrix4().makeRotationX(PI / 2).setPosition(0, y, 0);
    K.loft(b, rings.map(([z, r]) => [z, r, r]), { sub: 1, seg, color, uv: [0, 0], m });
  }
  const bent = (b, pts, r, color) => K.tube(b, pts.map(([z, y]) => new T.Vector3(0, y, z)), () => r, { seg: 6, color, uv: [0, 0], normal: new T.Vector3(1, 0, 0) });

  // Where every corner is on the drawings, which show a weapon from the side. The top, the underside and the ends carry on from
  // the nearest edge, as if the drawing were folded over: b.past is how far past that edge a corner is. up, back: where the part goes
  function lay(b, sheet, up, back) {
    const [x0, y0, x1, y1] = TV.Finishes.SHEETS[sheet], sharp = !!TV.C.blades[sheet];
    for (let i = 0; i < b.p.length / 3; i++) {
      const over = b.past[i] || [0, 0], y = b.p[i * 3 + 1] + over[1] + up, z = b.p[i * 3 + 2] + over[0] + back, [across, down] = sharp ? [y, z] : [-z, -y];
      b.u[i * 2] = (across * 1000 - x0) / (x1 - x0); b.u[i * 2 + 1] = 1 - (down * 1000 - y0) / (y1 - y0);
    }
  }

  const METAL = () => ({ vertexColors: true, side: T.DoubleSide, specular: 0x30353e, shininess: 30 });
  function part(key, sheet, draw, up = 0, back = 0) {
    const g = once(key, () => { const b = K.buffer(); b.past = []; draw(b); lay(b, sheet, up, back); return K.toGeometry(b); });
    const m = new T.Mesh(g, metal());
    m.castShadow = true; m.userData.metal = true;
    return m;
  }
  const metal = () => once('metal', () => new Metal(METAL()));
  // Puts a finish on a weapon. Without one it goes back to bare metal
  function paint(weapon, id) {
    const coat = () => { const m = new Finish(METAL()); m.coat = TV.Finishes.coat(id); return m; }, { eyes, pulse } = TV.Finishes.LIST[id] || {}, mat = !id ? metal() : eyes || pulse ? coat() : once(`coat-${id}`, coat);
    if (eyes || pulse) mat.wake = { value: new T.Vector2(99, Math.random() * 1000) }; // eyes open and hearts race for whoever carries them, and no two weapons blink or beat together
    weapon.traverse((o) => { if (o.userData.metal) o.material = mat; });
    return weapon;
  }
  // Whoever carries this has just eliminated somebody
  function alert(weapon) { const { wake, coat } = weapon.children[0].material; if (wake) TV.Finishes.wake(wake, coat.coatPulse.value.w); }
  function light(key, mat, draw) {
    const m = new T.Mesh(once(key, () => { const b = K.buffer(); draw(b); return K.toGeometry(b); }), mat);
    m.castShadow = false;
    return m;
  }

  // The slide is its own mesh, 0.06 forward of the grip, so it can kick back
  function pistol(red) {
    const g = new T.Group();
    g.add(part('pistol', 'pistol', (b) => {
      plate(b, [[-0.142, 0.024], [-0.142, 0.009], [-0.132, 0.002], [-0.032, -0.001], [-0.023, -0.02], [-0.008, -0.098], [0.045, -0.104], [0.052, -0.095], [0.035, -0.032], [0.037, -0.004], [0.049, 0.012], [0.046, 0.021], [0.03, 0.024]], 0.03, GRIP, 0.005);
      plate(b, [[-0.016, -0.024], [-0.003, -0.087], [0.04, -0.092], [0.026, -0.026]], 0.0335, DARK, 0.002); // grip panels
      for (let i = 0; i < 5; i++) plate(b, [[-0.0125 + i * 0.0026, -0.033 - i * 0.011], [0.026 + i * 0.0028, -0.036 - i * 0.011], [0.0268 + i * 0.0028, -0.04 - i * 0.011], [-0.0117 + i * 0.0026, -0.037 - i * 0.011]], 0.0352, GRIP, 0.001);
      plate(b, [[-0.011, -0.099], [-0.014, -0.11], [0.05, -0.118], [0.052, -0.106]], 0.033, DARK, 0.003); // magazine base
      bent(b, [[-0.074, 0.001], [-0.073, -0.022], [-0.064, -0.034], [-0.045, -0.037], [-0.028, -0.034], [-0.02, -0.022]], 0.0036, GRIP);
      bent(b, [[-0.044, 0], [-0.041, -0.011], [-0.046, -0.024]], 0.003, STEEL);
      for (let i = 0; i < 3; i++) bar(b, -0.132 + i * 0.017, -0.122 + i * 0.017, -0.004, 0.004, 0.022, DARK, 0.001); // rail
      plate(b, [[0.034, 0.02], [0.038, 0.044], [0.05, 0.048], [0.048, 0.02]], 0.009, STEEL, 0.001); // hammer
    }));
    const slide = part('slide', 'pistol', (b) => {
      plate(b, [[-0.097, -0.021], [-0.097, 0.007], [-0.086, 0.021], [0.087, 0.021], [0.096, 0.011], [0.094, -0.021]], 0.036, GUN, 0.0045);
      for (let i = 0; i < 6; i++) plate(b, [[0.05 + i * 0.0068, -0.015], [0.0525 + i * 0.0068, -0.015], [0.0555 + i * 0.0068, 0.014], [0.053 + i * 0.0068, 0.014]], 0.0366, DARK, 0.0004);
      for (let i = 0; i < 4; i++) plate(b, [[-0.084 + i * 0.0068, -0.006], [-0.0815 + i * 0.0068, -0.006], [-0.079 + i * 0.0068, 0.013], [-0.0815 + i * 0.0068, 0.013]], 0.0366, DARK, 0.0004);
      bar(b, -0.022, 0.024, 0.004, 0.0222, 0.0352, STEEL, 0.002); // chamber, seen through the ejection port
      bar(b, 0.078, 0.09, 0.02, 0.03, 0.022, DARK, 0.002); bar(b, -0.088, -0.08, 0.02, 0.03, 0.005, DARK, 0.001);
      turned(b, 0.002, [[-0.108, 0.0055], [-0.108, 0.0092], [-0.09, 0.0092]], STEEL); turned(b, 0.002, [[-0.1075, 0.0001], [-0.1075, 0.0055], [-0.1, 0.0055]], 0x030303);
    }, 0.045, -0.06);
    slide.name = 'slide'; slide.position.set(0, 0.045, -0.06);
    slide.add(light('pistol-line', red, (b) => { bar(b, -0.052, 0.044, -0.0125, -0.0095, 0.0374, 0xffffff, 0.0003); for (const x of [-0.0075, 0.0075]) bar(b, 0.0895, 0.0912, 0.023, 0.0265, 0.003, 0xffffff, 0.0003, x); }));
    g.add(slide);
    return g;
  }

  function rifle(long, red) {
    const g = new T.Group(), end = long ? -1.12 : -0.7;
    g.add(part(`rifle${long}`, 'rifle', (b) => {
      plate(b, [[-0.262, 0.05], [-0.262, 0], [0.1, 0], [0.104, 0.034], [0.086, 0.05]], 0.056, GUN, 0.006);           // upper receiver
      plate(b, [[-0.2, 0.004], [-0.2, -0.018], [-0.104, -0.052], [-0.004, -0.052], [0.016, -0.036], [0.1, -0.036], [0.1, 0.004]], 0.05, GRIP, 0.005); // lower, with the magazine well
      plate(b, [[-0.086, -0.046], [-0.103, -0.11], [-0.128, -0.172], [-0.066, -0.19], [-0.038, -0.122], [-0.016, -0.046]], 0.032, DARK, 0.004); // curved magazine
      for (let i = 0; i < 3; i++) plate(b, [[-0.096 - i * 0.01, -0.08 - i * 0.032], [-0.0275 - i * 0.012, -0.086 - i * 0.034], [-0.029 - i * 0.012, -0.093 - i * 0.034], [-0.098 - i * 0.01, -0.087 - i * 0.032]], 0.036, GRIP, 0.001);
      plate(b, [[0.04, -0.034], [0.05, -0.066], [0.068, -0.134], [0.11, -0.13], [0.1, -0.08], [0.094, -0.034]], 0.034, GRIP, 0.007); // grip
      bent(b, [[-0.004, -0.046], [0.002, -0.068], [0.022, -0.076], [0.044, -0.068]], 0.0038, DARK); bent(b, [[0.02, -0.036], [0.024, -0.05], [0.018, -0.062]], 0.0032, STEEL);
      bar(b, -0.125, -0.05, 0.012, 0.037, 0.0574, STEEL, 0.002); bar(b, 0.06, 0.082, 0.026, 0.04, 0.068, DARK, 0.003); // port, charging handle
      plate(b, [[-0.49, 0.036], [-0.49, -0.014], [-0.474, -0.034], [-0.262, -0.034], [-0.262, 0.046], [-0.48, 0.046]], 0.058, GRIP, 0.009); // handguard
      for (let i = 0; i < 5; i++) plate(b, [[-0.462 + i * 0.039, -0.012], [-0.442 + i * 0.039, -0.012], [-0.43 + i * 0.039, 0.022], [-0.45 + i * 0.039, 0.022]], 0.0588, 0x060607, 0.0006); // vents
      bar(b, -0.48, 0.076, 0.046, 0.054, 0.018, DARK, 0.001);
      for (let i = 0; i < 25; i++) bar(b, -0.476 + i * 0.022, -0.464 + i * 0.022, 0.052, 0.061, 0.023, GUN, 0.0016); // rail
      turned(b, 0.01, [[end + 0.02, 0.0125], [-0.49, long ? 0.016 : 0.0135]], GUN);
      turned(b, 0.01, [[-0.56, 0.0135], [-0.56, 0.02], [-0.53, 0.02], [-0.53, 0.0135]], DARK); // gas block
      const brake = []; for (let i = 0; i < 4; i++) brake.push([end + i * 0.018, 0.0205], [end + i * 0.018 + 0.011, 0.0205], [end + i * 0.018 + 0.012, 0.014], [end + i * 0.018 + 0.017, 0.014]);
      turned(b, 0.01, [[end, 0.009], ...brake], DARK); turned(b, 0.01, [[end + 0.0005, 0.0001], [end + 0.0005, 0.009]], 0x030303);
      // Stock with a cut-out under the tube
      const s = long ? 0.06 : 0;
      turned(b, 0.02, [[0.1, 0.017], [0.22 + s, 0.017]], DARK);
      plate(b, [[0.18, 0.04], [0.18, 0], [0.206, -0.012], [0.226, -0.056], [0.292 + s, -0.078], [0.3 + s, 0.044], [0.2, 0.046]], 0.04, GRIP, 0.006);
      plate(b, [[0.292 + s, -0.082], [0.298 + s, 0.047], [0.314 + s, 0.043], [0.31 + s, -0.077]], 0.044, DARK, 0.004);
      if (long) { bar(b, 0.2, 0.32, 0.044, 0.062, 0.03, DARK, 0.005); bent(b, [[-0.47, -0.034], [-0.44, -0.12], [-0.415, -0.2]], 0.007, GUN); // cheek rest, folded leg
        turned(b, 0.1, [[-0.3, 0.026], [-0.3, 0.034], [-0.235, 0.034], [-0.2, 0.021], [-0.02, 0.021], [0.01, 0.029], [0.06, 0.029], [0.06, 0.02]], DARK, 18);
        turned(b, 0.1, [[-0.13, 0.021], [-0.13, 0.026], [-0.09, 0.026], [-0.09, 0.021]], GUN, 18);
        for (const z of [-0.18, -0.045]) bar(b, z - 0.012, z + 0.012, 0.054, 0.09, 0.024, GUN, 0.003);
        bar(b, -0.12, -0.1, 0.1, 0.136, 0.018, GUN, 0.004);
      } else { // front grip and holographic sight
        plate(b, [[-0.325, -0.03], [-0.317, -0.05], [-0.313, -0.118], [-0.287, -0.118], [-0.283, -0.05], [-0.275, -0.03]], 0.028, DARK, 0.006);
        bar(b, -0.175, -0.07, 0.056, 0.07, 0.036, DARK, 0.003);
        for (const x of [-0.0165, 0.0165]) plate(b, [[-0.164, 0.066], [-0.158, 0.108], [-0.112, 0.108], [-0.092, 0.066]], 0.004, GUN, 0.001, x);
        plate(b, [[-0.162, 0.104], [-0.158, 0.112], [-0.112, 0.112], [-0.108, 0.104]], 0.037, GUN, 0.002);
      }
    }));
    g.add(light(`rifle-line${long}`, red, (b) => {
      bar(b, -0.235, -0.145, 0.02, 0.0235, 0.0574, 0xffffff, 0.0003);
      if (long) turned(b, 0.1, [[-0.298, 0.0001], [-0.298, 0.025]], 0xffffff, 18); else bar(b, -0.137, -0.133, 0.084, 0.088, 0.004, 0xffffff, 0.0005);
    }));
    return g;
  }

  // ---------- Blades ----------
  // Single-edged. The cutting edge glows and faces -Z. userData.span: the stretch of the blade that leaves light behind in a slash
  const cord = (b, rings, sub, turns) => K.loft(b, rings, { seg: 20, sub, color: 0x26262b, uv: [0, 0], shade: (t, a) => (Math.sin(t * turns + a * 2) * Math.sin(t * turns - a * 2) > 0.12 ? 0.35 : 1.6) }); // crossed
  // The steel, straight from root to top and then back to the tip. k: how broad and thick it is
  function steel(b, root, top, tip, k = 1) {
    const V = (x, y, z) => new T.Vector3(x * k, y, z * k), dark = new T.Color(0x3c4049), pale = new T.Color(0xa2a9b5);
    for (const s of [-1, 1]) {
      const o = V(s, 0, 0);
      flat(b, [V(0, root, -0.03), V(0, top, -0.03), V(s * 0.0062, top, -0.004), V(s * 0.0072, root, -0.004)], o, pale, 1);       // ground edge
      flat(b, [V(s * 0.0072, root, -0.004), V(s * 0.0062, top, -0.004), V(s * 0.004, top, 0.0275), V(s * 0.0048, root, 0.0275)], o, dark, 1); // flat
      flat(b, [V(0, top, -0.03), V(0, tip, 0.024), V(s * 0.0062, top, -0.004)], o, pale, 1.15);                                          // tip
      flat(b, [V(s * 0.0062, top, -0.004), V(0, tip, 0.024), V(s * 0.004, top, 0.0275)], o, dark, 1.3);
    }
    flat(b, [V(-0.0048, root, 0.0275), V(0.0048, root, 0.0275), V(0.004, top, 0.0275), V(-0.004, top, 0.0275)], V(0, 0, 1), pale, 0.8);
    flat(b, [V(-0.004, top, 0.0275), V(0.004, top, 0.0275), V(0, tip, 0.024)], V(0, 0, 1), pale, 0.8);
  }
  // And its light, which starts at `root`
  function shine(key, edge, root, top, tip, k = 1) {
    const line = light(key, edge, (b) => {
      const V = (x, y, z) => new T.Vector3(x, y, z * k), c = new T.Color(1, 1, 1), run = [[root, -0.0315], [top, -0.0315], [tip + 0.002, 0.0235]];
      for (let i = 0; i < 2; i++) for (const s of [-1, 1]) {
        const [y0, z0] = run[i], [y1, z1] = run[i + 1];
        flat(b, [V(0, y0, z0 - 0.0035), V(0, y1, z1 - (i ? 0 : 0.0035)), V(s * (i ? 0.0008 : 0.0036), y1 - i * 0.008, z1 + (i ? 0.001 : 0.009)), V(s * 0.0036, y0, z0 + 0.009)], V(s, 0, -0.3), c, 1);
      }
      flat(b, [V(-0.0005, root + 0.01, 0.0285), V(0.0005, root + 0.01, 0.0285), V(0.0004, top, 0.0285), V(-0.0004, top, 0.0285)], V(0, 0, 1), c, 1); // seen from behind, as when guarding
    });
    line.name = 'edge';
    return line;
  }

  function katana(edge) {
    const g = new T.Group(), top = 0.98, tip = 1.09;
    g.add(part('katana', 'katana', (b) => {
      cord(b, [[-0.11, 0.0195, 0.023], [0, 0.018, 0.0215], [0.108, 0.02, 0.0235]], 14, 26);
      K.loft(b, [[-0.13, 0.002, 0.002], [-0.13, 0.017, 0.02], [-0.122, 0.0225, 0.026], [-0.104, 0.0225, 0.026], [-0.1, 0.019, 0.022]], { seg: 16, sub: 1, color: STEEL, uv: [0, 0] });
      K.loft(b, [[0.106, 0.012, 0.016], [0.106, 0.03, 0.047], [0.11, 0.034, 0.052], [0.122, 0.034, 0.052], [0.126, 0.03, 0.047], [0.126, 0.01, 0.014]], { seg: 24, sub: 1, box: 3.4, color: 0x5c616b, uv: [0, 0] }); // guard
      K.loft(b, [[0.124, 0.0125, 0.034], [0.16, 0.0105, 0.0325], [0.163, 0.006, 0.028], [0.1635, 0.001, 0.001]], { seg: 16, sub: 1, box: 4, color: STEEL, uv: [0, 0] });
      steel(b, 0.13, top, tip);
    }), shine('katana-line', edge, 0.16, top, tip));
    g.userData.span = [0.68, tip];
    return g;
  }

  // What a gunner carries: the same steel cut short, with teeth along the back and a ring to spin it by
  function dagger(edge) {
    const g = new T.Group(), root = 0.072, top = 0.3, tip = 0.4;
    g.add(part('dagger', 'dagger', (b) => {
      const V = (x, y, z) => new T.Vector3(x, y, z), black = new T.Color(0x08080a);
      cord(b, [[-0.056, 0.0185, 0.022], [0, 0.0175, 0.021], [0.056, 0.019, 0.0225]], 8, 14);
      K.loft(b, [[-0.07, 0.002, 0.002], [-0.07, 0.0135, 0.0165], [-0.064, 0.0205, 0.0245], [-0.054, 0.0205, 0.0245], [-0.05, 0.0175, 0.021]], { seg: 16, sub: 1, color: STEEL, uv: [0, 0] });
      bent(b, Array.from({ length: 17 }, (_, i) => [Math.sin(i * PI / 8) * 0.0205, Math.cos(i * PI / 8) * 0.0205 - 0.087]), 0.0046, STEEL);
      K.loft(b, [[0.054, 0.012, 0.016], [0.054, 0.023, 0.039], [0.058, 0.026, 0.043], [0.068, 0.026, 0.043], [root, 0.023, 0.039], [root, 0.01, 0.014]], { seg: 24, sub: 1, box: 3.4, color: 0x5c616b, uv: [0, 0] }); // guard
      steel(b, root, top, tip, 0.9);
      for (let i = 0; i < 4; i++) plate(b, [[0.0235, 0.09 + i * 0.02], [0.0315, 0.099 + i * 0.02], [0.0315, 0.104 + i * 0.02], [0.0235, 0.107 + i * 0.02]], 0.0076, STEEL, 0.0012);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const y = 0.2 + i * 0.03; flat(b, [V(s * 0.0066, y, 0.003), V(s * 0.0066, y + 0.015, 0.003), V(s * 0.0055, y + 0.023, 0.017), V(s * 0.0055, y + 0.008, 0.017)], V(s, 0, 0), black, 1); }
    }), shine('dagger-line', edge, 0.088, top, tip, 0.9));
    g.userData.span = [0.26, tip];
    return g;
  }

  function init() {
    if (T) return;
    T = window.THREE; TV.Figures.init(); K = TV.Figures.kit;
    BLIND = { value: new T.Vector2(-1, 0) }; // no eyes
    Metal = class extends T.MeshPhongMaterial {
      onBeforeCompile(s) {
        s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
          float rim = 1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.);
          outgoingLight += vec3(.34, .42, .56) * (.08 + diffuseColor.rgb) * rim * rim * rim * 1.6;
          #include <opaque_fragment>`);
      }
      customProgramCacheKey() { return 'tv-metal'; }
    };
    // Every finish is the same shader with other drawings and numbers, so none has to be built the first time it turns up.
    // What the numbers mean is in finishes.js. Lighter and darker parts of a weapon stay so under the paint.
    Finish = class extends Metal {
      copy(m) { super.copy(m); this.coat = m.coat; this.wake = m.wake; return this; }
      onBeforeCompile(s) {
        super.onBeforeCompile(s);
        Object.assign(s.uniforms, this.coat || TV.Finishes.coat('blank'), { coatWake: this.wake || BLIND });
        s.vertexShader = `varying vec2 vCoat;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vCoat = uv;')}`;
        s.fragmentShader = `
          uniform sampler2D coatMap, coatLight, coatShut, coatLids; uniform vec3 coatFx; uniform vec4 coatFlow, coatPulse; uniform float coatTime; uniform vec2 coatWake; varying vec2 vCoat;
          float coatRnd(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
          float coatNoise(vec2 v) { vec2 i = floor(v), f = fract(v); f = f * f * (3. - 2. * f); return mix(mix(coatRnd(i), coatRnd(i + vec2(1, 0)), f.x), mix(coatRnd(i + vec2(0, 1)), coatRnd(i + vec2(1, 1)), f.x), f.y); }
          float coatWink(float x) { return smoothstep(0., .07, x) * (1. - smoothstep(.1, .24, x)); }
          // How an eye is doing. x: how far its lids are down. y: how startled it is, see wake() in finishes.js. n: its number, see lids()
          // Its life goes in rounds, and in every round it does one thing, at a moment nobody can guess. The clock starts again after
          // 1000 seconds, so that is a whole number of rounds
          vec2 coatEye(float n) {
            float dozy = step(127.5, n), a = coatRnd(vec2(n, 3.));
            if (coatTime == 0.) return vec2(dozy, 0.);
            float rounds = n < .5 ? 100. : floor(mix(60. + a * 40., 10. + a * 10., dozy)), each = 1000. / rounds, at = mod(coatTime + coatWake.y, 1000.) / each + a, nth = mod(floor(at), rounds);
            float x = fract(at) * each, when = coatRnd(vec2(n + 1., nth + 11.)), how = coatRnd(vec2(nth, n + 5.)), lid;
            if (n < .5) { x -= 2. + when * 5.; lid = smoothstep(0., .42, x) * (1. - smoothstep(.75, 1.55, x)); } // the big one: slow and heavy
            else if (dozy < .5) { x -= when * (each - .7); lid = max(coatWink(x), coatWink(x - .32) * step(.8, how)); } // one in five blinks twice
            else { x -= when * (each - 6.); float shut = 2. + how * 2.6; lid = 1. - smoothstep(0., .8, x) * (1. - smoothstep(shut, shut + .4, x)); } // looks out for a while
            float up = smoothstep(0., .06, coatWake.x) * (1. - smoothstep(0., .4, coatWake.x - 1. - a));
            return vec2(lid * (1. - up), up);
          }
          float coatThump(float x) { return smoothstep(0., .05, x) * exp(-7. * max(0., x)); }
          // How brightly it glows with a heart in it. A beat sets out from the hand and gets to the tip a little later. The beats that
          // wake() adds after an elimination are a whole number of them, so it ends up in step again
          float coatHeart(float along) {
            if (coatTime == 0.) return .45;
            float rush = exp(-coatWake.x / 1.6), x = fract(coatTime * coatPulse.x + coatWake.y + coatPulse.w * (1. - rush) - along * coatPulse.y);
            return (coatPulse.z + coatThump(x) + .62 * coatThump(x - .23)) * (1. + .5 * rush);
          }
          ${s.fragmentShader}`.replace('#include <color_fragment>', `
          vec3 paint = texture2D(coatMap, vCoat).rgb, stare = vec3(0.);
          float seen = 1.; // how much of the light gets past the lids
          if (coatPulse.x > 0.) seen = coatHeart(vCoat.x);
          else if (coatWake.x >= 0.) {
            vec4 spot = texture2D(coatLids, vCoat);
            float n = floor(spot.g * 255. + .5), edge = .07;
            vec2 big = coatEye(0.), eye = n < .5 ? big : coatEye(n); // worked out once: the same sum done twice can come out differently, and chance makes much of that
            float past = eye.x * (1. + 2. * edge) - edge - spot.r, over = smoothstep(-edge, edge, past), moving = spot.b * smoothstep(0., .12, eye.x) * (1. - smoothstep(.86, 1., eye.x));
            stare = vec3(1., .07, .13) * max(0., paint.r - paint.g * 2.) * eye.y * spot.b * step(.5, n) * (1. - over) * (1. - spot.a);
            paint *= 1. - .6 * moving * (1. - smoothstep(0., .5, -past)); // the lid throws a shadow, and has a pale rim
            paint = mix(paint, texture2D(coatShut, vCoat).rgb, over) + .34 * moving * smoothstep(-.02, .05, past) * (1. - smoothstep(.1, .22, past));
            float dark = smoothstep(.25, .95, big.x); // the big one sees nothing, so its line of sight goes out as well
            paint *= 1. - .8 * dark * spot.a;
            seen = mix(1. - dark, 1. - over, spot.b * step(n, .5)) * (1. + .3 * big.y);
          }
          diffuseColor.rgb *= paint * clamp(pow(max(0., dot(vColor, vec3(.2126, .7152, .0722))) / .047, .36), .3, 1.7);`).replace('#include <opaque_fragment>', `
          vec3 look = normalize(vViewPosition), face = normalize(normal), back = reflect(-look, face);
          float bare = clamp(dot(vColor, vec3(3.4)), .25, 1.), up = back.y + (coatNoise(vCoat * vec2(26., 5.)) - .5) * .22;
          float room = smoothstep(.3, .95, up) * .5 + smoothstep(.07, 0., abs(up - .3)) * .8 + smoothstep(-.25, -.9, up) * .14 + .05;
          float still = 1. - clamp(totalEmissiveRadiance.g * 1.7, 0., 1.), oil = coatFx.y * smoothstep(.02, .06, paint.g) * still; // a guard that goes up turns the blade white: no paint may hide that
          vec3 film = .5 + .5 * cos(6.2832 * (paint.g * 2.2 + (1. - clamp(dot(face, look), 0., 1.)) * 1.1 + back.x * .35 + vec3(0., .33, .67)));
          outgoingLight = mix(outgoingLight, outgoingLight * film * 1.3, oil) + mix(vec3(.8, .88, 1.), film * 1.5, oil) * diffuse * room * bare * coatFx.x * (.55 - .4 * (coatFx.y - oil)) * still;
          float t = coatTime * coatFlow.y, row = floor(vCoat.y * coatFlow.w), jump = floor(t);
          float push = coatFlow.z < 0. ? (coatRnd(vec2(row, jump)) - .5) * step(.86, coatRnd(vec2(jump, floor(row / 5.)))) : coatNoise(vec2(vCoat.x * coatFlow.z + t, vCoat.y * coatFlow.w)) - .5;
          outgoingLight += (texture2D(coatLight, vCoat + vec2(push * coatFlow.x, 0.)).rgb * seen + stare * 9.) * coatFx.z * (1. + push * coatFlow.x * 6.) * still;
          #include <opaque_fragment>`);
      }
      customProgramCacheKey() { return 'tv-finish'; }
    };
  }

  TV.Weapons = { init, pistol, rifle, katana, dagger, paint, alert, metal };
})();

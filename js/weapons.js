// Pistol, rifles and blade. Guns are cut out as side profiles with bevelled edges that catch
// the light. Barrels point along -Z with the grip at the origin; the blade points along +Y.
(() => {
  let T, K, Metal;
  const PI = Math.PI, shared = new Map();
  const once = (key, make) => { if (!shared.has(key)) shared.set(key, make()); return shared.get(key); };
  const GUN = 0x3a3d44, DARK = 0x1c1d21, GRIP = 0x292a2f, STEEL = 0x787d87;

  // One flat face with its own corners, turned to look along `out`
  function flat(b, pts, out, col, k) {
    const base = b.p.length / 3;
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
      const j = (i + 1) % n, out = new T.Vector3(0, normal[i][1], normal[i][0]);
      flat(b, [at(P[i], h - e), at(P[j], h - e), at(P[j], e - h), at(P[i], e - h)], out, col, 1.1);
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

  function part(key, draw) {
    const g = once(key, () => { const b = K.buffer(); draw(b); return K.toGeometry(b); });
    const m = new T.Mesh(g, once('metal', () => new Metal({ vertexColors: true, side: T.DoubleSide, specular: 0x30353e, shininess: 30 })));
    m.castShadow = true;
    return m;
  }
  function light(key, mat, draw) {
    const m = new T.Mesh(once(key, () => { const b = K.buffer(); draw(b); return K.toGeometry(b); }), mat);
    m.castShadow = false;
    return m;
  }

  // The slide is its own mesh, 0.06 forward of the grip, so it can kick back
  function pistol(red) {
    const g = new T.Group();
    g.add(part('pistol', (b) => {
      plate(b, [[-0.142, 0.024], [-0.142, 0.009], [-0.132, 0.002], [-0.032, -0.001], [-0.023, -0.02], [-0.008, -0.098], [0.045, -0.104], [0.052, -0.095], [0.035, -0.032], [0.037, -0.004], [0.049, 0.012], [0.046, 0.021], [0.03, 0.024]], 0.03, GRIP, 0.005);
      plate(b, [[-0.016, -0.024], [-0.003, -0.087], [0.04, -0.092], [0.026, -0.026]], 0.0335, DARK, 0.002); // grip panels
      for (let i = 0; i < 5; i++) plate(b, [[-0.0125 + i * 0.0026, -0.033 - i * 0.011], [0.026 + i * 0.0028, -0.036 - i * 0.011], [0.0268 + i * 0.0028, -0.04 - i * 0.011], [-0.0117 + i * 0.0026, -0.037 - i * 0.011]], 0.0352, GRIP, 0.001);
      plate(b, [[-0.011, -0.099], [-0.014, -0.11], [0.05, -0.118], [0.052, -0.106]], 0.033, DARK, 0.003); // magazine base
      bent(b, [[-0.074, 0.001], [-0.073, -0.022], [-0.064, -0.034], [-0.045, -0.037], [-0.028, -0.034], [-0.02, -0.022]], 0.0036, GRIP);
      bent(b, [[-0.044, 0], [-0.041, -0.011], [-0.046, -0.024]], 0.003, STEEL);
      for (let i = 0; i < 3; i++) bar(b, -0.132 + i * 0.017, -0.122 + i * 0.017, -0.004, 0.004, 0.022, DARK, 0.001); // rail
      plate(b, [[0.034, 0.02], [0.038, 0.044], [0.05, 0.048], [0.048, 0.02]], 0.009, STEEL, 0.001); // hammer
    }));
    const slide = part('slide', (b) => {
      plate(b, [[-0.097, -0.021], [-0.097, 0.007], [-0.086, 0.021], [0.087, 0.021], [0.096, 0.011], [0.094, -0.021]], 0.036, GUN, 0.0045);
      for (let i = 0; i < 6; i++) plate(b, [[0.05 + i * 0.0068, -0.015], [0.0525 + i * 0.0068, -0.015], [0.0555 + i * 0.0068, 0.014], [0.053 + i * 0.0068, 0.014]], 0.0366, DARK, 0.0004);
      for (let i = 0; i < 4; i++) plate(b, [[-0.084 + i * 0.0068, -0.006], [-0.0815 + i * 0.0068, -0.006], [-0.079 + i * 0.0068, 0.013], [-0.0815 + i * 0.0068, 0.013]], 0.0366, DARK, 0.0004);
      bar(b, -0.022, 0.024, 0.004, 0.0222, 0.0352, STEEL, 0.002); // chamber, seen through the ejection port
      bar(b, 0.078, 0.09, 0.02, 0.03, 0.022, DARK, 0.002); bar(b, -0.088, -0.08, 0.02, 0.03, 0.005, DARK, 0.001);
      turned(b, 0.002, [[-0.108, 0.0055], [-0.108, 0.0092], [-0.09, 0.0092]], STEEL); turned(b, 0.002, [[-0.1075, 0.0001], [-0.1075, 0.0055], [-0.1, 0.0055]], 0x030303);
    });
    slide.name = 'slide'; slide.position.set(0, 0.045, -0.06);
    slide.add(light('pistol-line', red, (b) => { bar(b, -0.052, 0.044, -0.0125, -0.0095, 0.0374, 0xffffff, 0.0003); for (const x of [-0.0075, 0.0075]) bar(b, 0.0895, 0.0912, 0.023, 0.0265, 0.003, 0xffffff, 0.0003, x); }));
    g.add(slide);
    return g;
  }

  function rifle(long, red) {
    const g = new T.Group(), end = long ? -1.12 : -0.7;
    g.add(part(`rifle${long}`, (b) => {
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

  // Straight single-edged sword. The cutting edge glows and faces -Z.
  function blade(edge) {
    const g = new T.Group(), top = 0.98, tip = 1.09;
    g.add(part('blade', (b) => {
      const wrap = (t, a) => (Math.sin(t * 26 + a * 2) * Math.sin(t * 26 - a * 2) > 0.12 ? 0.35 : 1.6); // crossed cord
      K.loft(b, [[-0.11, 0.0195, 0.023], [0, 0.018, 0.0215], [0.108, 0.02, 0.0235]], { seg: 20, sub: 14, color: 0x26262b, uv: [0, 0], shade: wrap });
      K.loft(b, [[-0.13, 0.002, 0.002], [-0.13, 0.017, 0.02], [-0.122, 0.0225, 0.026], [-0.104, 0.0225, 0.026], [-0.1, 0.019, 0.022]], { seg: 16, sub: 1, color: STEEL, uv: [0, 0] });
      K.loft(b, [[0.106, 0.012, 0.016], [0.106, 0.03, 0.047], [0.11, 0.034, 0.052], [0.122, 0.034, 0.052], [0.126, 0.03, 0.047], [0.126, 0.01, 0.014]], { seg: 24, sub: 1, box: 3.4, color: 0x5c616b, uv: [0, 0] }); // guard
      K.loft(b, [[0.124, 0.0125, 0.034], [0.16, 0.0105, 0.0325], [0.163, 0.006, 0.028], [0.1635, 0.001, 0.001]], { seg: 16, sub: 1, box: 4, color: STEEL, uv: [0, 0] });
      const V = (x, y, z) => new T.Vector3(x, y, z), dark = new T.Color(0x3c4049), pale = new T.Color(0xa2a9b5);
      for (const s of [-1, 1]) {
        const o = V(s, 0, 0);
        flat(b, [V(0, 0.13, -0.03), V(0, top, -0.03), V(s * 0.0062, top, -0.004), V(s * 0.0072, 0.13, -0.004)], o, pale, 1);       // ground edge
        flat(b, [V(s * 0.0072, 0.13, -0.004), V(s * 0.0062, top, -0.004), V(s * 0.004, top, 0.0275), V(s * 0.0048, 0.13, 0.0275)], o, dark, 1); // flat
        flat(b, [V(0, top, -0.03), V(0, tip, 0.024), V(s * 0.0062, top, -0.004)], o, pale, 1.15);                                          // tip
        flat(b, [V(s * 0.0062, top, -0.004), V(0, tip, 0.024), V(s * 0.004, top, 0.0275)], o, dark, 1.3);
      }
      flat(b, [V(-0.0048, 0.13, 0.0275), V(0.0048, 0.13, 0.0275), V(0.004, top, 0.0275), V(-0.004, top, 0.0275)], V(0, 0, 1), pale, 0.8);
      flat(b, [V(-0.004, top, 0.0275), V(0.004, top, 0.0275), V(0, tip, 0.024)], V(0, 0, 1), pale, 0.8);
    }));
    const line = light('edge', edge, (b) => {
      const V = (x, y, z) => new T.Vector3(x, y, z), c = new T.Color(1, 1, 1), run = [[0.16, -0.0315], [top, -0.0315], [tip + 0.002, 0.0235]];
      for (let i = 0; i < 2; i++) for (const s of [-1, 1]) {
        const [y0, z0] = run[i], [y1, z1] = run[i + 1];
        flat(b, [V(0, y0, z0 - 0.0035), V(0, y1, z1 - (i ? 0 : 0.0035)), V(s * (i ? 0.0008 : 0.0036), y1 - i * 0.008, z1 + (i ? 0.001 : 0.009)), V(s * 0.0036, y0, z0 + 0.009)], V(s, 0, -0.3), c, 1);
      }
      flat(b, [V(-0.0005, 0.17, 0.0285), V(0.0005, 0.17, 0.0285), V(0.0004, top, 0.0285), V(-0.0004, top, 0.0285)], V(0, 0, 1), c, 1); // seen from behind, as when guarding
    });
    line.name = 'edge';
    g.add(line);
    return g;
  }

  function init() {
    if (T) return;
    T = window.THREE; TV.Figures.init(); K = TV.Figures.kit;
    Metal = class extends T.MeshPhongMaterial {
      onBeforeCompile(s) {
        s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
          float rim = 1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.);
          outgoingLight += vec3(.34, .42, .56) * (.08 + diffuseColor.rgb) * rim * rim * rim * 1.6;
          #include <opaque_fragment>`);
      }
      customProgramCacheKey() { return 'tv-metal'; }
    };
  }

  TV.Weapons = { init, pistol, rifle, blade };
})();

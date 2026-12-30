// Round things for maps that are otherwise boxes: wheels, domes, posts, cables. Only for show: what stops you is a box without a
// material in the same place (see world.js). A map asks for one with `prop(kind, x, y, z, o)`, or k.p in draft.js. o.mat is the material.
//   tube  a cylinder, or a cone. r: how wide at the foot, r1: at the top, h: how high, n: how many sides, open: without its ends
//   ring  a hoop, standing up and facing +z. r: how wide, t: how thick, arc: how much of it
//   ball  w, h, d: how big each way
//   wire  a bent pipe or a rope through o.pts, a list of [x, y, z]. t: how thick
// (x, y, z) is the middle. rx, ry and rz turn it, and fx, fz of -1 mirror it (draft.js fills those in).
(() => {
  const make = {
    tube: (T, o) => { const g = new T.CylinderGeometry(o.r1 === undefined ? o.r : o.r1, o.r, o.h, o.n || 14, 1, !!o.open); return [g, Math.max(1, Math.round(o.r * 1.57)), o.h / 4]; },
    ring: (T, o) => [new T.TorusGeometry(o.r, o.t, o.m || 5, o.n || 40, o.arc || Math.PI * 2), Math.max(1, Math.round(o.r * 1.57)), 1],
    ball: (T, o) => { const g = new T.SphereGeometry(0.5, o.n || 12, o.m || 8); g.scale(o.w, o.h, o.d); g.computeVertexNormals(); return [g, Math.max(1, Math.round(o.w * 0.8)), o.h / 4]; },
    wire: (T, o) => { const p = o.pts.map((q) => new T.Vector3(...q)); return [new T.TubeGeometry(p.length < 3 ? new T.LineCurve3(p[0], p[p.length - 1]) : new T.CatmullRomCurve3(p), o.seg || Math.max(1, (p.length - 1) * 2), o.t, o.n || 5), 0, 0, true]; },
  };

  // One mesh for each material, however many there are
  function build(T, props, mats) {
    const all = new Map(), v = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler();
    for (const o of props) {
      if (!make[o.kind]) continue;
      if (!all.has(o.mat)) all.set(o.mat, { p: [], n: [], u: [], i: [] });
      const to = all.get(o.mat), [g, su, sv, pipe] = make[o.kind](T, o), { position: P, normal: N, uv: U } = g.attributes, from = to.p.length / 3, fx = o.fx || 1, fz = o.fz || 1;
      q.setFromEuler(e.set(o.rx || 0, o.ry || 0, o.rz || 0));
      for (let k = 0; k < P.count; k++) {
        v.fromBufferAttribute(P, k).applyQuaternion(q); to.p.push(v.x * fx + o.x, v.y + o.y, v.z * fz + o.z);
        v.fromBufferAttribute(N, k).applyQuaternion(q); to.n.push(v.x * fx, v.y, v.z * fz);
        if (pipe) to.u.push(U.getX(k) * 4, U.getY(k)); else to.u.push(U.getX(k) * su, U.getY(k) * sv);
      }
      for (let k = 0; k < g.index.count; k += 3) { const a = g.index.getX(k) + from, b = g.index.getX(k + 1) + from, c = g.index.getX(k + 2) + from; if (fx * fz < 0) to.i.push(a, c, b); else to.i.push(a, b, c); }
      g.dispose();
    }
    return [...all].map(([kind, d]) => {
      const g = new T.BufferGeometry(), mat = mats[kind];
      for (const [name, a, size] of [['position', d.p, 3], ['normal', d.n, 3], ['uv', d.u, 2]]) g.setAttribute(name, new T.Float32BufferAttribute(a, size));
      g.setIndex(d.i);
      const m = new T.Mesh(g, mat); m.receiveShadow = !mat.isMeshBasicMaterial; m.castShadow = m.receiveShadow && !mat.transparent;
      return m;
    });
  }

  TV.Shapes = { build };
})();

// What is left of the defeated: bodies that drop where they were hit, or come apart along
// the line of the slash, then burn away. Visual only.
(() => {
  const MAX = 12, LIFE = 2.6, BURN = 0.8, GRAVITY = 20;
  const HOT = [2.6, 0.12, 0.16], ASH = [0.05, 0.05, 0.06];
  const list = [];
  let T, scene, burst;

  function init(three, into, sparks) { T = three; scene = into; burst = sparks; }

  // Every piece needs its own materials, because each is clipped by its own planes.
  function dress(root, planes) {
    const swap = new Map();
    root.traverse((o) => {
      if (!o.isMesh) return;
      let m = swap.get(o.material);
      if (!m) {
        m = o.material.clone();
        m.clippingPlanes = planes;
        m.side = T.DoubleSide;
        if (m.emissive) m.emissive.setScalar(0);
        swap.set(o.material, m);
      }
      o.material = m;
      o.castShadow = false;
    });
    return [...swap.values()];
  }

  // In the figure's own space: com = centre of mass, along = the way its length runs, half = how far off the floor that
  // holds it when upright. more: cap, the glowing cut; limp, joints that let go; fall, the way to go over.
  function piece(root, cut, com, along, half, at, yaw, vel, spin, more) {
    const planes = [new T.Plane(), new T.Plane()];
    const g = new T.Group();
    root.position.set(-com.x, -com.y, -com.z);
    root.rotation.set(0, 0, 0);
    root.scale.set(1, 1, 1);
    g.add(root);
    g.rotation.y = yaw;
    g.position.copy(com).applyAxisAngle(new T.Vector3(0, 1, 0), yaw).add(at);
    const mats = dress(root, planes);
    if (more.cap) root.add(more.cap);
    scene.add(g);
    list.push({ g, root, cut, planes, mats, along, half: Math.max(0.05, half), vel, spin, ...more, age: 0, contact: 0, down: false });
    if (list.length > MAX) remove(0);
  }

  // up: which way the torso points, for a cut along it
  function capFor(normal, centre, w, h, up) {
    const m = new T.MeshBasicMaterial({ side: T.DoubleSide });
    m.color.setRGB(3.4, 0.25, 0.2);
    const c = new T.Mesh(new T.CircleGeometry(1, 18), m);
    c.scale.set(w, h, 1);
    c.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), normal);
    if (up) { const y = up.clone().addScaledVector(normal, -up.dot(normal)).normalize(); c.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(y.clone().cross(normal), y, normal)); }
    c.position.copy(centre);
    return c;
  }

  // info: { dir, melee, blade, step, finisher }, vel = how the body was moving. A dagger is too short to cut anyone in two
  function add(root, info, vel) {
    const at = root.position.clone(), yaw = root.rotation.y;
    const d = info.dir || { x: 0, y: 0, z: 0 }, side = new T.Vector3(-d.z, 0, d.x);
    const push = (k, up) => new T.Vector3(vel.x * 0.35 + d.x * k, up + Math.max(0, vel.y * 0.3), vel.z * 0.35 + d.z * k);
    const axis = (k) => new T.Vector3(d.z, 0, -d.x).multiplyScalar(k); // topple the way they were hit
    // Places on the body, wherever a crouch or slide has put it
    root.updateMatrixWorld(true);
    const spot = (n, x, y, z) => root.worldToLocal(root.getObjectByName(n).localToWorld(new T.Vector3(x, y, z)));
    TV.Wings.shed(root, 9, vel.x * 0.6 + d.x * 5, 2, vel.z * 0.6 + d.z * 5, 1.5);
    const waist = spot('chest', 0, -0.05, 0), up = spot('chest', 0, 1, 0).sub(spot('chest', 0, 0, 0)).normalize();

    if (!info.melee || info.blade === 'dagger') {
      // Someone low stays curled up, unless they are going over onto their knees
      const low = waist.y < 0.7, curl = low && d.x * Math.sin(yaw) + d.z * Math.cos(yaw) > -0.5, limp = [], some = (a, b) => a + Math.random() * (b - a);
      const loose = (n, x, z) => { const j = root.getObjectByName(n); if (j) limp.push([j, j.quaternion.clone(), new T.Quaternion().setFromEuler(new T.Euler(x, 0, z))]); };
      for (const [n, k] of [['L', -1], ['R', 1]]) {
        loose(`arm${n}`, some(-0.3, 0.4), k * some(0.5, 1.4)); loose(`elbow${n}`, some(0, 1.1), 0);
        loose(`leg${n}`, curl ? some(1, 1.6) : some(-0.2, 0.5), low ? k * some(0, 0.3) : 0); loose(`knee${n}`, low ? some(-2, -0.9) : some(-1.1, 0), 0);
      }
      piece(root, null, waist, up, waist.y - 0.2, at, yaw, push(info.reflected ? 9 : 4.5, 2.4), axis(info.reflected ? 7 : 3), { limp, fall: new T.Vector3(d.x, 0, d.z) });
      return;
    }

    // Cut in two. The finisher comes straight down; the combo cuts across, left to right and then back.
    const top = root.userData.skinned ? window.THREEX.cloneSkinned(root) : root.clone(true), down = !!info.finisher;
    const n = (down ? new T.Vector3(1, 0.12, 0) : new T.Vector3(info.step === 1 ? 0.45 : -0.45, 1, 0.1)).normalize();
    const mid = spot('chest', 0, down ? 0.4 : 0.12, 0), feet = spot('footL', 0, 0, 0).add(spot('footR', 0, 0, 0)).multiplyScalar(0.5);
    const above = new T.Plane().setFromNormalAndCoplanarPoint(n, mid), below = above.clone().negate();
    const slim = TV.Avatars.style === 'blocky' ? 1 : 0.72; // the other models are slimmer
    const cap = () => (down ? capFor(n, mid, 0.13 * slim, 0.46 * slim, up) : capFor(n, mid, 0.29 * slim, 0.16 * slim / Math.max(0.55, up.y)));
    const comA = down ? spot('chest', 0.2, 0, 0) : spot('chest', 0, 0.5, 0);
    const comB = down ? spot('chest', -0.2, 0, 0) : mid.clone().add(feet).multiplyScalar(0.5);
    const s = info.step === 1 ? -1 : 1; // the first cut goes to the right, the second comes back
    const slide = side.clone().multiplyScalar(down ? 2.6 : s * 2.2);
    piece(top, above, comA, up, down ? comA.y - 0.25 : 0.35, at, yaw, push(3, 3.2).add(slide), axis(down ? 1 : 4).addScaledVector(d, s * 3), { cap: cap() });
    piece(root, below, comB, down ? up : mid.clone().sub(feet).normalize(), comB.y - (down ? 0.25 : 0.15), at, yaw, push(1.2, 0.8).addScaledVector(slide, down ? -1 : -0.3), axis(down ? 1 : 1.2), { cap: cap() });
  }

  function remove(i) {
    const c = list[i];
    scene.remove(c.g);
    for (const m of c.mats) m.dispose();
    TV.Vrm.free(c.root);
    if (c.cap) { c.cap.geometry.dispose(); c.cap.material.dispose(); }
    list.splice(i, 1);
  }

  function tick(dt) {
    const up = new T.Vector3(), flat = new T.Vector3(), q = new T.Quaternion(), W = TV.World;
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i], p = c.g.position, v = c.vel;
      c.age += dt;
      if (c.age > LIFE + BURN || p.y < -40) { remove(i); continue; }

      v.y -= GRAVITY * dt;
      const x = p.x + v.x * dt, z = p.z + v.z * dt;
      if (W.mood.rush && p.y < W.low - 0.6) { p.x -= W.mood.rush * dt; p.y = W.low - 0.6; v.y = 0; if (p.x < -230) { remove(i); continue; } } // left behind on the track
      else if (W.overlap(x, p.y, z, 0.15, 0.2)) { v.x *= -0.2; v.z *= -0.2; } else { p.x = x; p.z = z; }
      p.y += v.y * dt;
      const spin = c.spin.length();
      if (spin > 0.01 && dt > 0) c.g.quaternion.premultiply(q.setFromAxisAngle(up.copy(c.spin).divideScalar(spin), spin * dt));

      if (c.limp) {
        const t = Math.min(1, c.age / 0.3), k = t * t * (3 - 2 * t);
        for (const [j, from, to] of c.limp) j.quaternion.slerpQuaternions(from, to, k);
        if (c.root.userData.pose) c.root.userData.pose(k);
        if (t === 1) c.limp = null;
      }

      up.copy(c.along).applyQuaternion(c.g.quaternion);
      const floor = W.groundBelow(p.x, p.y + 0.6, p.z, 60), rest = 0.17 + Math.abs(up.y) * c.half;
      if (floor && p.y <= floor.y + rest) { // touching: slow down and lie flat
        p.y = floor.y + rest;
        if (!c.down && v.y < -4) { c.down = true; burst(p.x, floor.y + 0.1, p.z, ASH, 10, 3, 0.6, 0.12, 5); }
        v.y = v.y < -5 ? -v.y * 0.22 : 0;
        const drag = Math.max(0, 1 - dt * 5);
        v.x *= drag; v.z *= drag; c.spin.multiplyScalar(Math.max(0, 1 - dt * 7));
        c.contact += dt;
        flat.copy(up).setY(0);
        if (c.fall) flat.addScaledVector(c.fall, 0.8);
        if (flat.length() < 0.05) flat.set(c.spin.z || 0.3, 0, -c.spin.x || 0.2);
        q.setFromUnitVectors(up, flat.normalize());
        c.g.quaternion.premultiply(new T.Quaternion().slerp(q, Math.min(1, dt * (1.5 + c.contact * 14))));
      }

      // Planes live in world space, so they follow the piece
      c.g.updateMatrixWorld(true);
      if (c.cut) c.planes[0].copy(c.cut).applyMatrix4(c.root.matrixWorld); else c.planes[0].set(up.set(0, 1, 0), 1e4);
      const burn = (c.age - LIFE) / BURN;
      up.copy(c.along).applyQuaternion(c.g.quaternion);
      const edge = burn > 0 ? 1.15 - burn * 2.3 : 1e4;
      c.planes[1].set(up.clone(), edge - up.dot(p));
      if (burn > 0 && dt > 0) {
        if (c.cap) c.cap.visible = false;
        const s = -edge;
        if (Math.abs(s) < c.half + 0.3) burst(p.x + up.x * s, p.y + up.y * s, p.z + up.z * s, HOT, 2, 1.8, 0.7, 0.07, -3);
      }
      if (c.cap) { const k = Math.max(0.12, 1 - c.age / 1.4); c.cap.material.color.setRGB(3.4 * k, 0.25 * k, 0.2 * k); }
    }
  }

  function clear() { while (list.length) remove(0); }

  TV.Corpses = { init, add, tick, clear, get count() { return list.length; } };
})();

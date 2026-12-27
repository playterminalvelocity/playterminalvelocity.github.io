// The blocky characters, and the way into every set of models: rounded, layered avatar figures rather than robots.
//   gunner  - messy brown bun with a fishbone clip, black hoodie, scarf, plaid skirt, boots
//   duelist - shaggy black hair, fur-trimmed black coat over a ribcage print
//   sniper  - hooded long coat, face mask, silver hair
//   rival   - the boss: long white hair, red eyes, red scarf tails, half-cape
// Each type is built once and cloned. Only the materials that flash or glow are per bot.
(() => {
  let T, RB;
  const cache = {};
  const shared = new Map();
  const RED = [4, 0.18, 0.25]; // brighter than white, so the glow pass picks it up

  const once = (key, make) => { if (!shared.has(key)) shared.set(key, make()); return shared.get(key); };
  const rbox = (w, h, d, r) => once(`rb${w},${h},${d},${r}`, () => new RB(w, h, d, 3, r));
  const lam = (color, o = {}) => new T.MeshLambertMaterial({ color, ...o });
  const glow = (rgb, o = {}) => { const m = new T.MeshBasicMaterial(o); m.color.setRGB(...rgb); return m; };
  const own = (m) => { m.userData.own = true; return m; };

  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  // ---------- Faces ----------
  // Drawn on a patch of sphere over the front of the head (1.4 rad wide, 1.1 rad tall).
  const EYES = { y: 108, gap: 46, rx: 21, ry: 27 };
  function eyeShapes(g, fill, scale = 1) {
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(128 + s * EYES.gap, EYES.y, EYES.rx * scale, EYES.ry * scale, 0, 0, 7);
      g.fillStyle = fill; g.fill();
    }
  }
  function faceTex(kind) {
    return once(`face-${kind}`, () => canvasTex(256, 200, (g) => {
      if (kind === 'doll') { // big black eyes and blush
        eyeShapes(g, '#0b0b0d');
        g.fillStyle = 'rgba(255,255,255,.85)';
        for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * EYES.gap - 6, EYES.y - 10, 5, 7, 0, 0, 7); g.fill(); }
        g.fillStyle = 'rgba(214,92,110,.5)';
        for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 66, 146, 20, 9, 0, 0, 7); g.fill(); }
      } else if (kind === 'tired') { // grey eyes in dark sockets
        for (const s of [-1, 1]) {
          const x = 128 + s * EYES.gap;
          g.fillStyle = 'rgba(25,22,30,.55)'; g.beginPath(); g.ellipse(x, EYES.y + 4, 30, 34, 0, 0, 7); g.fill();
          g.fillStyle = '#d9d9dc'; g.beginPath(); g.ellipse(x, EYES.y, 19, 22, 0, 0, 7); g.fill();
          g.fillStyle = '#6f727b'; g.beginPath(); g.ellipse(x, EYES.y + 2, 13, 16, 0, 0, 7); g.fill();
          g.fillStyle = '#121216'; g.beginPath(); g.ellipse(x, EYES.y + 3, 6, 8, 0, 0, 7); g.fill();
          g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(x - 5, EYES.y - 5, 3, 0, 7); g.fill();
        }
        g.strokeStyle = 'rgba(60,40,45,.7)'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(116, 160); g.quadraticCurveTo(128, 155, 140, 160); g.stroke();
      } else if (kind === 'kestrel') { // half-lidded red eyes, a scar across one
        for (const s of [-1, 1]) {
          const x = 128 + s * EYES.gap;
          g.fillStyle = 'rgba(30,14,20,.5)'; g.beginPath(); g.ellipse(x, EYES.y + 3, 29, 25, 0, 0, 7); g.fill();
          g.save(); g.beginPath(); g.rect(0, EYES.y - 7, 256, 60); g.clip();
          g.fillStyle = '#e6e2e4'; g.beginPath(); g.ellipse(x, EYES.y, 20, 19, 0, 0, 7); g.fill();
          g.fillStyle = '#b3142a'; g.beginPath(); g.ellipse(x, EYES.y + 1, 12, 15, 0, 0, 7); g.fill();
          g.fillStyle = '#120508'; g.beginPath(); g.ellipse(x, EYES.y + 1, 4, 10, 0, 0, 7); g.fill();
          g.restore();
          g.strokeStyle = '#1b1014'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 23, EYES.y - 5 + s * 2); g.lineTo(x + 23, EYES.y - 5 - s * 2); g.stroke();
        }
        g.strokeStyle = 'rgba(150,60,70,.75)'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(186, 70); g.lineTo(166, 150); g.stroke();
      } else { // narrow eyes above a mask
        for (const s of [-1, 1]) {
          const x = 128 + s * EYES.gap;
          g.fillStyle = 'rgba(15,15,20,.6)'; g.beginPath(); g.ellipse(x, EYES.y, 32, 20, 0, 0, 7); g.fill();
          g.fillStyle = '#0a0a0c'; g.beginPath(); g.ellipse(x, EYES.y + 2, 19, 9, s * 0.15, 0, 7); g.fill();
        }
      }
    }));
  }
  const glowEyesTex = () => once('glow-eyes', () => canvasTex(256, 200, (g) => eyeShapes(g, '#fff', 0.8)));
  const faceGeo = (r) => once(`faceGeo${r}`, () => new T.SphereGeometry(r, 24, 16, Math.PI * 1.5 - 0.7, 1.4, Math.PI / 2 - 0.5, 1.1));

  // ---------- Clothing prints ----------
  const ribsTex = () => once('ribs', () => canvasTex(128, 192, (g, w, h) => {
    g.strokeStyle = '#e9e7e2'; g.fillStyle = '#e9e7e2'; g.lineCap = 'round';
    g.lineWidth = 6; g.beginPath(); g.moveTo(64, 14); g.lineTo(64, 120); g.stroke();
    for (let i = 0; i < 6; i++) {
      const y = 24 + i * 17, span = 50 - Math.abs(i - 2) * 4;
      g.lineWidth = 5 - i * 0.4;
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(64, y); g.quadraticCurveTo(64 + s * span, y - 6, 64 + s * (span - 8), y + 14); g.stroke(); }
    }
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(40, 150); g.quadraticCurveTo(64, 132, 88, 150); g.stroke();
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(64, 136 + i * 11, 4, 0, 7); g.fill(); }
  }));
  const plaidTex = () => once('plaid', () => {
    const t = canvasTex(128, 128, (g) => {
      g.fillStyle = '#33373e'; g.fillRect(0, 0, 128, 128);
      g.fillStyle = 'rgba(16,18,22,.55)';
      for (const p of [0, 64]) { g.fillRect(p + 10, 0, 18, 128); g.fillRect(0, p + 10, 128, 18); }
      g.fillStyle = 'rgba(150,155,165,.35)';
      for (const p of [0, 64]) { g.fillRect(p + 44, 0, 3, 128); g.fillRect(0, p + 44, 128, 3); }
    });
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(3, 1);
    return t;
  });
  const fishboneTex = () => once('fishbone', () => canvasTex(128, 64, (g) => {
    g.strokeStyle = '#f2f0ea'; g.fillStyle = '#f2f0ea'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(18, 32); g.lineTo(100, 32); g.stroke();
    g.beginPath(); g.moveTo(100, 32); g.lineTo(122, 14); g.lineTo(122, 50); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(18, 32, 14, 12, 0, 0, 7); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(14, 29, 3, 0, 7); g.fill();
    for (let i = 0; i < 5; i++) { const x = 40 + i * 13; g.beginPath(); g.moveTo(x, 16); g.lineTo(x + 5, 32); g.lineTo(x, 48); g.stroke(); }
  }));

  // ---------- Hair ----------
  function cone(r, len) {
    return once(`cone${r.toFixed(3)},${len.toFixed(3)}`, () => {
      const g = new T.ConeGeometry(r, len, 5);
      g.translate(0, len / 2, 0);
      return g;
    });
  }
  const UP = { x: 0, y: 1, z: 0 };
  // A clump of hair rooted on the scalp. a = angle round the head (0 = front), e = height (0 = ears, 1.57 = crown).
  function strand(group, mat, a, e, len, r, droop, R = 0.225) {
    const n = new T.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
    const dir = n.clone().multiplyScalar(1 - Math.abs(droop)).add(new T.Vector3(0, -Math.sign(droop) || 0, 0).multiplyScalar(Math.abs(droop))).normalize();
    const m = add(group, cone(r, len), mat);
    m.castShadow = false; // the scalp already casts the hair's shadow
    m.position.copy(n.multiplyScalar(R * 0.9));
    m.quaternion.setFromUnitVectors(new T.Vector3(UP.x, UP.y, UP.z), dir);
    return m;
  }

  function hair(head, style, color) {
    const mat = lam(color, { flatShading: true });
    const R = rng(style === 'bun' ? 7 : style === 'shaggy' ? 13 : style === 'long' ? 41 : 29);
    const g = new T.Group();
    head.add(g);
    const cap = add(g, once('cap', () => new T.SphereGeometry(0.236, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6)), mat, 0, 0.025, 0.012, 0.12);
    cap.castShadow = true;
    if (style === 'hooded') { // a few strands escaping the hood
      for (let i = 0; i < 5; i++) strand(g, mat, -0.5 + i * 0.25 + R() * 0.08, 0.42, 0.17 + R() * 0.05, 0.045, 0.85);
      return g;
    }
    const long = style === 'shaggy' ? 1.45 : style === 'long' ? 1.3 : 1;
    for (let i = 0; i < 8; i++) { // fringe over the forehead
      strand(g, mat, -0.82 + i * 0.235 + R() * 0.06, 0.58 + R() * 0.12, (0.085 + R() * 0.05) * long, 0.05, 0.9);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { // sides
      strand(g, mat, s * (1.2 + i * 0.22 + R() * 0.1), 0.2 + R() * 0.25, (0.16 + R() * 0.08) * long, 0.06, style === 'shaggy' ? 0.65 : 0.88);
    }
    for (let i = 0; i < 9; i++) { // back
      strand(g, mat, 2.1 + i * 0.26 + R() * 0.1, R() * 0.45, (0.2 + R() * 0.13) * long, 0.065, 0.85);
    }
    if (style === 'long') { // down to the waist
      for (let i = 0; i < 9; i++) strand(g, mat, 2.2 + i * 0.235, -0.1 + R() * 0.3, 0.62 + R() * 0.22, 0.075, 0.96);
    }
    for (let i = 0; i < (style === 'shaggy' ? 14 : 9); i++) { // messy crown
      strand(g, mat, R() * 6.28, 0.75 + R() * 0.7, 0.1 + R() * 0.11, 0.05, -0.25 - R() * 0.4);
    }
    if (style === 'bun') { // spiky bun on top, with a fishbone clip on the side
      const bun = add(g, once('bun', () => new T.IcosahedronGeometry(0.1, 1)), mat, 0, 0.23, 0.06);
      for (let i = 0; i < 10; i++) {
        const sp = add(bun, cone(0.035, 0.1 + R() * 0.12), mat);
        const a = R() * 6.28, e = 0.2 + R() * 1.2;
        const d = new T.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
        sp.position.copy(d.clone().multiplyScalar(0.07));
        sp.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d);
      }
      const clip = add(g, once('clipGeo', () => new T.PlaneGeometry(0.15, 0.075)),
        once('clipMat', () => new T.MeshLambertMaterial({ map: fishboneTex(), transparent: true, side: T.DoubleSide })), 0.2, 0.13, 0.05, 0, Math.PI / 2, 0.5);
      clip.castShadow = false;
    }
    return g;
  }

  // ---------- Weapons (shapes in weapons.js) ----------
  const red = () => once('pGlow', () => glow([1.5, 0.08, 0.12]));
  const painted = (weapon, finish) => (finish ? TV.Weapons.paint(weapon, finish) : weapon);
  const rifle = (long, finish) => painted(TV.Weapons.rifle(long, red()), finish);
  const pistol = (finish) => painted(TV.Weapons.pistol(red()), finish);
  function blade(edge, finish, kind = 'katana') {
    const rgb = finish ? edge.map((v) => v * 0.35) : edge; // a painted one glows less, or nobody could see the paint
    return painted(TV.Weapons[kind](once(`edge${rgb}`, () => glow(rgb))), finish);
  }

  // ---------- Bodies ----------
  // On the same joints as the sculpted ones, so figures.js can move both
  const joint = (parent, name, x, y, z) => { const g = new T.Group(); g.name = name; g.position.set(x, y, z); parent.add(g); return g; };
  function body(o) {
    const root = new T.Group();
    const skin = lam(o.skin);
    const top = own(lam(o.top)), sleeve = top, legs = lam(o.legs), boots = lam(o.boots);
    const rig = joint(root, 'rig', 0, 0, 0), chest = joint(rig, 'chest', 0, 1, 0); // heights on the chest are above 1.0
    for (const [n, s] of [['L', -1], ['R', 1]]) {
      const leg = joint(rig, `leg${n}`, s * 0.11, 0.9, 0), knee = joint(leg, `knee${n}`, 0, -0.41, 0), foot = joint(knee, `foot${n}`, 0, -0.36, 0);
      add(leg, rbox(0.19, 0.48, 0.21, 0.07), legs, 0, -0.26, 0);
      add(knee, rbox(0.185, 0.46, 0.205, 0.07), legs, 0, -0.15, 0);
      add(foot, rbox(0.22, 0.28, 0.31, 0.08), boots, 0, 0.01, -0.035);
      foot.userData.sole = [0.1, -0.17, 0.13, 0.08]; // see under() in stance.js
    }
    add(chest, rbox(0.52, 0.6, 0.3, 0.11), top, 0, 0.16, 0);
    for (const [n, s] of [['L', -1], ['R', 1]]) {
      const arm = joint(chest, `arm${n}`, s * 0.335, 0.38, 0), elbow = joint(arm, `elbow${n}`, 0, -0.27, 0);
      add(arm, rbox(0.17, 0.36, 0.19, 0.075), sleeve, 0, -0.15, 0);
      add(elbow, rbox(0.165, 0.33, 0.185, 0.075), sleeve, 0, -0.1, 0);
      add(elbow, rbox(0.13, 0.14, 0.14, 0.05), skin, 0, -0.31, 0);
      joint(elbow, `hand${n}`, 0, -0.33, 0);
    }
    add(chest, once('neck', () => new T.CylinderGeometry(0.065, 0.07, 0.1, 10)), skin, 0, 0.47, 0);
    const head = joint(chest, 'head', 0, 0.69, 0);
    add(head, once('skull', () => new T.SphereGeometry(0.22, 24, 16)), skin, 0, 0, 0).scale.set(1, 1.03, 0.96);
    const face = add(head, faceGeo(0.223), lam(0xffffff, { map: faceTex(o.face), transparent: true, depthWrite: false }));
    face.castShadow = false;
    const eyes = add(head, faceGeo(0.225), own(glow(RED, { map: glowEyesTex(), transparent: true, depthWrite: false })));
    eyes.name = 'eyes'; eyes.visible = false; eyes.castShadow = false;
    return { root, chest, head, hang: (name, y, z = 0) => joint(rig, name, 0, y, z), foot: (n) => root.getObjectByName(`foot${n}`) };
  }

  function furRing(parent, mat, y, r, n, size, z = 0) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283;
      const f = add(parent, once('fur', () => new T.IcosahedronGeometry(1, 0)), mat, Math.cos(a) * r, y, Math.sin(a) * r + z);
      f.scale.setScalar(size * (0.8 + ((i * 37) % 10) / 25));
      f.castShadow = false;
    }
  }

  function gunner() {
    const { root, chest, head, hang, foot } = body({ skin: 0xf3ddd2, top: 0x151518, legs: 0x3b2a20, boots: 0x4a2a1b, face: 'doll' });
    add(chest, rbox(0.38, 0.15, 0.17, 0.06), lam(0x101013), 0, 0.47, 0.13); // bunched hood
    add(chest, rbox(0.54, 0.08, 0.32, 0.03), lam(0x0d0d0f), 0, -0.12, 0);   // hoodie hem
    const scarf = lam(0x5b3a28, { flatShading: true });
    add(chest, once('scarf', () => new T.TorusGeometry(0.15, 0.06, 8, 18)), scarf, 0, 0.46, 0, Math.PI / 2);
    add(chest, rbox(0.11, 0.36, 0.05, 0.02), scarf, -0.13, 0.27, -0.18, 0.05, 0, 0.12);
    add(chest, rbox(0.1, 0.24, 0.05, 0.02), scarf, 0.04, 0.34, 0.19, -0.1);
    const skirt = new T.MeshLambertMaterial({ map: plaidTex(), side: T.DoubleSide, flatShading: true });
    const drape = hang('skirt', 0.9);
    drape.userData.thigh = 0.15;
    add(drape, once('skirt', () => new T.CylinderGeometry(0.245, 0.32, 0.25, 14, 1, true)), skirt, 0, -0.09, 0);
    for (const n of ['L', 'R']) {
      add(foot(n), rbox(0.25, 0.07, 0.33, 0.03), lam(0x2c1a11), 0, 0.16, -0.035);
      add(foot(n), rbox(0.235, 0.03, 0.325, 0.01), lam(0x777b82), 0, 0.03, -0.035);
    }
    hair(head, 'bun', 0x4a3123);
    const gun = rifle(false);
    gun.name = 'weapon';
    gun.rotation.x = -Math.PI / 2;
    root.getObjectByName('handR').add(gun);
    return root;
  }

  function duelist() {
    const { root, chest, head, hang } = body({ skin: 0xf2e4dc, top: 0x121214, legs: 0x0f0f11, boots: 0x0a0a0b, face: 'tired' });
    add(hang('coat', 0.9), once('coatTail', () => new T.CylinderGeometry(0.275, 0.34, 0.52, 14, 1, true)), new T.MeshLambertMaterial({ color: 0x121214, side: T.DoubleSide }), 0, -0.24, 0);
    const fur = lam(0xa9a59e, { flatShading: true });
    furRing(chest, fur, 0.45, 0.19, 14, 0.048);
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
      add(chest, once('fur', () => new T.IcosahedronGeometry(1, 0)), fur, s * (0.13 - i * 0.004), 0.38 - i * 0.07, -0.15).scale.setScalar(0.03 + (i % 3) * 0.006);
    }
    const ribs = add(chest, once('ribsGeo', () => new T.PlaneGeometry(0.17, 0.42)), lam(0xffffff, { map: ribsTex(), transparent: true }), 0, 0.15, -0.152, 0, Math.PI);
    ribs.castShadow = false;
    for (const n of ['elbowL', 'elbowR']) furRing(root.getObjectByName(n), fur, -0.21, 0.09, 8, 0.04);
    hair(head, 'shaggy', 0x0e0e11);
    const sword = blade(RED);
    sword.rotation.x = -Math.PI / 2; sword.name = 'weapon';
    root.getObjectByName('handR').add(sword);
    return root;
  }

  function sniper() {
    const { root, head, hang } = body({ skin: 0xe9dcd5, top: 0x1a1b1f, legs: 0x141416, boots: 0x0c0c0e, face: 'mask' });
    add(hang('coat', 0.92), once('longCoat', () => new T.CylinderGeometry(0.275, 0.37, 0.74, 14, 1, true)), new T.MeshLambertMaterial({ color: 0x18191c, side: T.DoubleSide }), 0, -0.36, 0);
    hair(head, 'hooded', 0xc9c9cf);
    const hood = lam(0x141518, { side: T.DoubleSide, flatShading: true });
    add(head, once('hood', () => new T.SphereGeometry(0.262, 18, 12, Math.PI * 1.5 + 1.0, Math.PI * 2 - 2.0, 0, Math.PI * 0.64)), hood, 0, 0.035, 0.03).scale.set(1.06, 1.08, 1.1);
    add(head, rbox(0.42, 0.06, 0.12, 0.025), hood, 0, 0.215, -0.15, 0.35); // peak of the hood
    add(head, once('mask', () => new T.CylinderGeometry(0.228, 0.21, 0.13, 18, 1, true)), lam(0x0c0c0e, { side: T.DoubleSide }), 0, -0.095, 0);
    add(root.getObjectByName('armL'), rbox(0.18, 0.07, 0.2, 0.03), lam(0x6d1019), 0, -0.12, 0);
    const gun = rifle(true);
    gun.name = 'weapon';
    gun.rotation.x = -Math.PI / 2;
    root.getObjectByName('handR').add(gun);
    return root;
  }

  function rival() {
    const { root, chest, head, hang } = body({ skin: 0xeee0dc, top: 0x101013, legs: 0x0d0d10, boots: 0x18090c, face: 'kestrel' });
    const cloth = (c) => new T.MeshLambertMaterial({ color: c, side: T.DoubleSide, flatShading: true });
    const red = cloth(0x7a0f1d);
    add(hang('coat', 0.94), once('rivalCoat', () => new T.CylinderGeometry(0.28, 0.42, 0.78, 16, 1, true, Math.PI * 0.22, Math.PI * 1.56)), cloth(0x0e0e11), 0, -0.38, 0, 0, Math.PI);
    add(chest, rbox(0.55, 0.07, 0.33, 0.03), lam(0x3a3c42), 0, -0.1, 0); // belt
    add(chest, rbox(0.1, 0.09, 0.03, 0.01), lam(0x9a9ca4), 0, -0.1, -0.17);
    add(chest, once('rivalScarf', () => new T.TorusGeometry(0.155, 0.065, 8, 18)), red, 0, 0.46, 0, Math.PI / 2);
    const tails = joint(chest, 'tail', 0, 0.5, 0.12);
    for (const s of [-1, 1]) { // two scarf tails streaming behind
      add(tails, rbox(0.13, 0.75, 0.025, 0.01), red, s * 0.1, -0.35, 0.12, -0.32, 0, s * 0.14);
    }
    add(chest, rbox(0.24, 0.1, 0.24, 0.05), lam(0x2a2c31), 0.335, 0.45, 0); // one armoured shoulder
    add(root.getObjectByName('armL'), rbox(0.185, 0.05, 0.205, 0.02), red, 0, -0.2, 0);
    hair(head, 'long', 0xd9d8de);
    const sword = blade(RED);
    sword.rotation.x = -Math.PI / 2; sword.name = 'weapon';
    root.getObjectByName('handR').add(sword);
    const gun = pistol();
    gun.rotation.x = -Math.PI / 2; gun.scale.setScalar(1.5); gun.name = 'weapon';
    root.getObjectByName('handL').add(gun);
    return root;
  }

  function init() {
    T = window.THREE;
    RB = window.THREEX.RoundedBoxGeometry;
    TV.Figures.init(); TV.Weapons.init();
  }

  // Which set of models is in use: blocky (this file), sculpted (figures.js) or vroid (vrm.js). Chosen in config.js.
  let style = 'sculpted';
  const use = (s) => { style = ['blocky', 'vroid'].includes(s) ? s : 'sculpted'; };

  // What each enemy carries
  function equip(root, type) {
    const give = (hand, w) => { w.rotation.x = -Math.PI / 2; w.name = 'weapon'; root.getObjectByName(hand).add(w); return w; };
    give('handR', type === 'gunner' ? rifle(false) : type === 'sniper' ? rifle(true) : blade(RED));
    if (type === 'rival') give('handL', pistol()).scale.setScalar(1.5);
  }

  // A fresh, animatable copy of a character. With a look, they wear it and carry the player's weapons instead.
  // The blocky and VRoid models only come as the four enemies, so those show whoever the look is closest to.
  function make(type, look) {
    const l = look || TV.Looks.enemy(type);
    let v = null;
    if (style !== 'blocky') {
      v = style === 'vroid' && TV.Vrm.ready(type) && TV.Looks.kitOf(l) === TV.Looks.FOES[type] ? TV.Vrm.make(type) : TV.Figures.make(l, !look);
      if (!look) equip(v.root, type);
    } else if (!cache[type]) cache[type] = { gunner, duelist, sniper, rival }[type]();
    const root = v ? v.root : cache[type].clone(true);
    if (!v) v = TV.Figures.parts(root);
    const kits = new Map(); // what a player can carry: [gun, blade] for each loadout
    if (look) {
      for (const h of ['handL', 'handR']) {
        const hand = root.getObjectByName(h);
        for (const w of hand.children.filter((c) => c.name === 'weapon')) hand.remove(w);
      }
      const on = (w) => TV.Looks.finishOf(look, w);
      for (const has of Object.values(TV.C.loadouts)) {
        const gun = has.gun === 'rifle' ? rifle(false, on('rifle')) : pistol(on('pistol')), sword = blade(TV.Looks.EDGES[look.edge].rgb, on('blade'), has.blade);
        if (has.gun !== 'rifle') gun.scale.setScalar(1.5); else { gun.scale.setScalar(0.9); gun.position.set(0, -0.063, -0.063); } // its grip is behind the middle of it
        for (const w of [gun, sword]) { w.rotation.x = -Math.PI / 2; root.getObjectByName('handR').add(w); }
        kits.set(has, [gun, sword]);
      }
    }
    const owned = [];
    root.traverse((o) => {
      if (o.isMesh && !Array.isArray(o.material) && o.material.userData.own) {
        const seen = owned.find((p) => p[0] === o.material);
        if (seen) o.material = seen[1];
        else { const m = o.material.clone(); owned.push([o.material, m]); o.material = m; }
      }
    });
    const mats = owned.map((p) => p[1]), eyes = root.getObjectByName('eyes'), flash = mats.filter((m) => m !== eyes.material);
    // Blades that can parry have metal and an edge of their own, so they can turn white without the others
    const blades = look ? [...kits.values()].map(([, q]) => q) : type === 'rival' ? root.getObjectByName('handR').children.filter((c) => c.name === 'weapon') : [];
    let sword = null;
    if (blades.length) {
      const metal = blades[0].children[0].material.clone(), edge = blades[0].getObjectByName('edge').material.clone();
      for (const q of blades) { q.children[0].material = metal; q.getObjectByName('edge').material = edge; }
      sword = { metal, edge, tone: edge.color.toArray() };
      mats.push(metal, edge);
    }
    for (const [gun] of kits.values()) if (gun.children[0].material.wake) mats.push(gun.children[0].material); // a gun with eyes has one of its own as well, see paint() in weapons.js
    const made = { ...v, root, eyes, kits, weapons: null, sword, head: root.getObjectByName('head'), flash, owned: mats };
    if (look) hold(made, TV.Looks.loadoutOf(look));
    return made;
  }
  // Puts one of the loadouts in a player's hands. They have both on them, because they can change in the middle of a match
  function hold(v, loadout) {
    v.loadout = loadout; v.weapons = v.kits.get(loadout);
    for (const pair of v.kits.values()) for (const w of pair) w.visible = pair === v.weapons;
  }

  // rifle() is what the gunners and snipers carry; the player's sidearm is pistol().
  TV.Avatars = { init, make, hold, use, get style() { return style; }, rifle: (long, finish) => (init(), rifle(long, finish)), pistol: (finish) => (init(), pistol(finish)), blade: (edge, finish, kind) => (init(), blade(edge, finish, kind)), RED };
})();

// The freight dock where the Dead Drop comes down: a small scene of its own, drawn in place of the map while the crate screen
// is open. It shows a finish on its weapon, drops the crate through the roof and blows it open. When is up to crate.js.
(() => {
  const PI = Math.PI, { sin, cos, min, max, abs, exp } = Math;
  const lerp = (a, b, t) => a + (b - a) * t, sat = (t) => min(1, max(0, t)), ease = (t) => t * t * (3 - 2 * t);
  const back = (t) => { const q = t - 1; return 1 + 2.2 * q * q * q + 1.2 * q * q; }; // a little too far, then into place
  // What has to fit in the space the screen leaves free, in metres: the middle, and how much is seen around it
  const FOCUS = [0, 1.18, 0], SPAN = [2.5, 2.3], EYE = [0, 1.75, 5.6];
  const HANG = 1.58, FROM = 15, FALL = 0.42; // how high a weapon floats, where the crate comes from and how long it takes, in seconds
  const W = 1.9, D = 0.95, MOTES = 150, SPARKS = 150, PUFFS = 14;
  const NEAR = 2.6; // as close as you can get
  // How each weapon is held up: size, then where its middle is
  const HOLD = { pistol: [5.4, -0.058, 0.021], rifle: [2.3, -0.19, 0.039], katana: [2.15, -0.48, 0], dagger: [4.2, -0.144, 0] };
  // The light of each rank, stronger in colour than its name on the screen, because bright light fades to white
  const LIGHT = { drift: 0xb4c4ec, surge: 0x1c90ff, sever: 0x7420ff, mach: 0xff8a0a, terminal: 0xff0818 };

  let T, K, scene, cam, crate, lid, seam, core, turn, weapon, shaft, rays, motes, sparks, puffs, crack, lamps, key, red;
  let on = false, phase = 'rest', t = 0, clock = 0, shake = 0, power = 0, wide = 0, look = 0, spin = 0, drag = 0, pop = 1, slammed = null, left = 0, area = null, near = 1, nearTo = 1; // near: how far it is zoomed in, on its way to `nearTo`. area: where the weapon goes on the screen, on its way to `free`
  const tone = { now: null, to: null }; // the colour of whatever is inside

  // ---------- Building it ----------
  const mesh = (geo, mat, x = 0, y = 0, z = 0, into = scene) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); into.add(m); return m; };
  const solid = (m) => { m.castShadow = m.receiveShadow = true; return m; };

  function build(tools) {
    ({ T } = tools); K = TV.Figures.kit;
    const { grime, slats, hot } = tools, lam = (map, o) => new T.MeshLambertMaterial({ map, ...o }), box = (w, h, d) => new T.BoxGeometry(w, h, d);
    const tiled = (map, x, y) => { map.repeat.set(x, y); return map; };
    scene = new T.Scene(); scene.background = new T.Color(0x040507); scene.fog = new T.Fog(0x040507, 6.5, 15);
    cam = new T.PerspectiveCamera(30, 1, 0.1, 60);
    tone.now = new T.Color(0xffffff); tone.to = new T.Color(0xffffff);

    // As many lights of each kind as the maps have, so the shaders that are ready for those fit here too
    scene.add(new T.HemisphereLight(0x8d9dbd, 0x17181d, 0.62));
    key = new T.DirectionalLight(0xd2def5, 1.7); key.position.set(-1.6, 6, 3.6); key.target.position.set(0, 0.8, 0); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = 0.02; Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 14 });
    scene.add(key, key.target);
    lamps = [[-2, 2, -1.7, 7], [2.1, 1.3, -1.6, 7], [0, 0.6, 0, 5], [-3.3, 3.4, -2.6, 7], [3.3, 3.4, -2.6, 7], [1.4, 2, 3.6, 8], [0, 3.6, 0.5, 6.5], [-1.7, 1.7, 2.6, 6], [0, -50, 0, 1]].map(([x, y, z, reach]) => { const l = new T.PointLight(0xffffff, 0, reach, 2); l.position.set(x, y, z); scene.add(l); return l; });
    lamps[3].color.setHex(0xff2236); lamps[4].color.setHex(0xff2236); lamps[3].intensity = lamps[4].intensity = 14; lamps[5].color.setHex(0xc9d6ee); lamps[5].intensity = 16; lamps[6].color.setHex(0xb9c9ea); lamps[6].intensity = 19; lamps[7].color.setHex(0xe4ebf8); lamps[7].intensity = 22; // the pool of light from the roof, and one for the weapon

    // The dock: a shutter in a concrete wall, containers to both sides
    const floor = mesh(new T.PlaneGeometry(24, 24), lam(tiled(grime('#54565c'), 6, 6))); floor.rotation.x = -PI / 2; floor.receiveShadow = true;
    const steel = lam(grime('#34373d', true)), wall = lam(tiled(grime('#3a3c41'), 5, 2));
    solid(mesh(new T.PlaneGeometry(24, 10), wall, 0, 5, -3.6));
    solid(mesh(new T.PlaneGeometry(6, 4.2), lam(tiled(slats('#373a41', 24, false, 0.5), 2, 1)), 0, 2.1, -3.5));
    for (const s of [-1, 1]) {
      solid(mesh(box(0.42, 4.5, 0.6), steel, s * 3.2, 2.25, -3.4));
      mesh(box(0.045, 3.7, 0.045), hot(3.2, 0.12, 0.19), s * 2.94, 2.05, -3.12); // the red lines of our maps
      const stack = new T.Group(); stack.position.set(s * 5.4, 0, -1.3); stack.rotation.y = -s * 0.32; scene.add(stack);
      for (let i = 0; i < 3; i++) { const c = solid(mesh(box(2.3, 1.5, 4), lam(slats(i === (s < 0 ? 0 : 1) ? '#5a1a20' : '#2c343d', 14, true, 0.35)), s * i * 0.12, 0.76 + i * 1.52, 0, stack)); c.rotation.y = (i - 1) * 0.03 * s; }
    }
    solid(mesh(box(7.2, 0.55, 0.7), steel, 0, 4.5, -3.35));
    const R = K.rng(5), bits = K.buffer();
    for (let i = 0; i < 46; i++) { const a = R() * 2 * PI, r = 1.35 + R() * R() * 2.6, q = 0.03 + R() * R() * 0.13; K.slab(bits, q * (1 + R()), q * 0.7, q * (0.7 + R()), q * 0.15, [0x4c4e54, 0x3a3c41, 0x5b5d63][i % 3], cos(a) * r * 1.25, q * 0.3, sin(a) * r * 0.75, R() * 0.6, R() * 3, R() * 0.6); }
    solid(mesh(K.toGeometry(bits), new T.MeshLambertMaterial({ vertexColors: true }))); // what came down with it

    buildCrate(hot);
    buildAir();
    turn = new T.Group(); scene.add(turn);
    tint('drift', true);
  }

  function buildCrate(hot) {
    const DARK = 0x1b1c20, PANEL = 0x2c2f35, STEEL = 0x474b54, STRAP = 0x4d0c15, body = K.buffer(), top = K.buffer(), z = D / 2, x = W / 2;
    for (const s of [-1, 1]) {
      K.slab(body, W - 0.12, 0.56, 0.06, 0.012, PANEL, 0, 0.4, s * (z - 0.07)); K.slab(body, 0.06, 0.56, D - 0.14, 0.012, PANEL, s * (x - 0.07), 0.4, 0); // walls round an open middle
      for (const y of [0.13, 0.67]) { K.slab(body, W - 0.2, 0.075, 0.1, 0.014, DARK, 0, y, s * (z - 0.05)); K.slab(body, 0.1, 0.075, D - 0.2, 0.014, DARK, s * (x - 0.05), y, 0); }
      for (const q of [-0.72, -0.5, 0.5, 0.72]) K.slab(body, 0.05, 0.48, 0.05, 0.012, DARK, q, 0.4, s * (z - 0.035));
      for (const q of [-0.2, 0, 0.2]) K.slab(body, 0.05, 0.48, 0.05, 0.012, DARK, s * (x - 0.035), 0.4, q);
      for (const q of [-1, 1]) { K.slab(body, 0.14, 0.7, 0.14, 0.022, STEEL, s * (x - 0.05), 0.4, q * (z - 0.05)); K.slab(top, 0.17, 0.17, 0.17, 0.024, STEEL, s * (x - 0.05), 0.795, q * (z - 0.05)); }
      K.slab(body, W + 0.02, 0.07, 0.16, 0.014, DARK, 0, 0.035, s * 0.28);
      for (const q of [-0.6, 0.6]) { // straps, with a buckle on the seam
        K.slab(body, 0.1, 0.62, 0.02, 0.005, STRAP, q, 0.4, s * (z + 0.012)); K.slab(top, 0.1, 0.16, 0.02, 0.005, STRAP, q, 0.79, s * (z + 0.012));
        K.slab(top, 0.13, 0.08, 0.035, 0.008, STEEL, q, 0.76, s * (z + 0.022));
      }
      K.slab(top, 0.16, 0.1, 0.05, 0.01, STEEL, s * 0.24, 0.765, z); K.slab(top, 0.09, 0.05, 0.07, 0.01, DARK, s * 0.24, 0.75, z + 0.01);
      const cord = [[0.8 * s, 0.86, 0.36], [0.92 * s, 0.9, 0.45], [1.02 * s, 0.62, 0.56], [1.07 * s, 0.24, 0.62], [1.2 * s, 0.03, 0.74], [1.45 * s, 0.02, 0.7], [1.62 * s, 0.02, 0.86]].map((p) => new T.Vector3(...p)); // snapped lines: nothing slowed it down
      K.tube(body, new T.CatmullRomCurve3(cord).getPoints(26), () => 0.012, { seg: 5, color: 0x8b1a26, uv: [0, 0], normal: new T.Vector3(0, 1, 0) });
    }
    K.slab(body, W - 0.14, 0.05, D - 0.14, 0.01, 0x0a0a0c, 0, 0.12, 0);
    K.slab(top, W - 0.06, 0.11, D - 0.06, 0.02, PANEL, 0, 0.79, 0);
    for (const q of [-0.6, 0.6]) K.slab(top, 0.1, 0.02, D + 0.03, 0.005, STRAP, q, 0.85, 0);
    for (const q of [-0.36, -0.12, 0.12, 0.36]) K.slab(top, 0.06, 0.03, D - 0.2, 0.01, DARK, q, 0.85, 0);
    const metal = TV.Weapons.metal();
    crate = new T.Group(); lid = new T.Group(); scene.add(crate); crate.add(lid);
    solid(mesh(K.toGeometry(body), metal, 0, 0, 0, crate)); solid(mesh(K.toGeometry(top), metal, 0, 0, 0, lid));
    // The light in the seam, and what shines out of it once it is open
    seam = hot(1, 1, 1); core = hot(1, 1, 1);
    for (const s of [-1, 1]) { mesh(new T.BoxGeometry(W - 0.16, 0.022, 0.03), seam, 0, 0.717, s * (z - 0.02), crate); mesh(new T.BoxGeometry(0.03, 0.022, D - 0.16), seam, s * (x - 0.02), 0.717, 0, crate); }
    const bed = mesh(new T.PlaneGeometry(W - 0.2, D - 0.2), core, 0, 0.16, 0, crate); bed.rotation.x = -PI / 2;
    // Stencilled on the front. The font may arrive after the crate
    const c = document.createElement('canvas'), g = c.getContext('2d'), map = new T.CanvasTexture(c); c.width = 640; c.height = 360; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const stencil = () => {
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, 640, 360); g.fillStyle = 'rgba(214,216,224,.8)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 132px "Chakra Petch", Consolas, monospace'; g.fillText('DEAD', 320, 118, 600); g.fillText('DROP', 320, 236, 600);
      for (const q of [-1, 0, 1]) { g.fillStyle = 'rgba(214,30,50,.95)'; g.beginPath(); g.moveTo(294 + q * 66, 306); g.lineTo(346 + q * 66, 306); g.lineTo(320 + q * 66, 338); g.fill(); }
      g.globalCompositeOperation = 'destination-out'; const N = K.rng(9);
      for (let i = 0; i < 900; i++) { g.globalAlpha = 0.3 + N() * 0.7; g.fillRect(N() * 640, N() * 360, 1 + N() * 6, 1 + N() * 3); }
      g.globalAlpha = 1; map.needsUpdate = true;
    };
    stencil(); if (document.fonts && document.fonts.load) document.fonts.load('700 132px "Chakra Petch"').then(stencil, () => {});
    const print = mesh(new T.PlaneGeometry(0.82, 0.46), new T.MeshLambertMaterial({ map, transparent: true, depthWrite: false }), 0, 0.4, z - 0.038, crate); print.receiveShadow = true;
    // The floor where it hit
    const q = document.createElement('canvas'), h = q.getContext('2d'), Q = K.rng(21); q.width = q.height = 512;
    const dent = h.createRadialGradient(256, 256, 60, 256, 256, 250); dent.addColorStop(0, 'rgba(0,0,0,.75)'); dent.addColorStop(0.5, 'rgba(0,0,0,.35)'); dent.addColorStop(1, 'rgba(0,0,0,0)'); h.fillStyle = dent; h.fillRect(0, 0, 512, 512);
    h.strokeStyle = 'rgba(0,0,0,.9)'; h.lineJoin = 'round';
    for (let i = 0; i < 26; i++) { let a = i / 26 * 2 * PI + Q() * 0.2, r = 70; const far = 130 + Q() * 120; h.lineWidth = 1 + Q() * 3.2; h.beginPath(); h.moveTo(256 + cos(a) * r, 256 + sin(a) * r); while (r < far) { r += 8 + Q() * 22; a += (Q() - 0.5) * 0.24; h.lineTo(256 + cos(a) * r, 256 + sin(a) * r); } h.stroke(); }
    const mark = new T.CanvasTexture(q); mark.colorSpace = T.SRGBColorSpace;
    crack = mesh(new T.PlaneGeometry(4.6, 3.2), new T.MeshLambertMaterial({ map: mark, transparent: true, depthWrite: false }), 0, 0.006, 0); crack.rotation.x = -PI / 2;
  }

  // Light you can see: the shaft from the roof and the rays out of the crate. Then ash, dust and sparks
  function buildAir() {
    const beam = (frag, uniforms) => new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms,
      vertexShader: 'varying vec3 n, v; varying vec2 u; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: `varying vec3 n, v; varying vec2 u; uniform vec3 color; uniform float time; void main(){ ${frag} }` });
    shaft = mesh(new T.CylinderGeometry(0.85, 1.75, 8, 40, 1, true), beam('float e = abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(color * e * e * (.35 + .65 * u.y) * smoothstep(0., .35, u.y), 1.);', { color: { value: new T.Color(0.045, 0.054, 0.075) }, time: { value: 0 } }), 0, 4, -0.3);
    const p = [], uv = [], nor = [], idx = [], R = K.rng(3);
    for (let i = 0; i < 13; i++) {
      const a = (i / 12 - 0.5) * 2.3 + (R() - 0.5) * 0.16, at = a / 1.15 * 0.7, w = 0.05 + R() * 0.07, far = 3.4 + R() * 1.6, spread = 0.18 + R() * 0.3, z = (R() - 0.5) * 0.4, base = i * 4, top = [at + sin(a) * far, 0.6 + cos(a) * far];
      for (const [x, y, s, r] of [[at - w, 0.6, 0, 0], [at + w, 0.6, 1, 0], [top[0] + cos(a) * spread, top[1] - sin(a) * spread, 1, 1], [top[0] - cos(a) * spread, top[1] + sin(a) * spread, 0, 1]]) { p.push(x, y, z); uv.push(s, r); nor.push(i, 0, 1); }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    rays = mesh(geo, beam('float e = sin(u.x * 3.1416); gl_FragColor = vec4(color * e * e * pow(max(0., 1. - u.y), 1.7) * (.7 + .3 * sin(time * 3. + n.x * 9.)), 1.);', { color: { value: new T.Color(0, 0, 0) }, time: { value: 0 } })); rays.frustumCulled = false;

    const cloud = (n, o) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); const m = new T.Points(g, new T.PointsMaterial({ transparent: true, depthWrite: false, ...o })); m.frustumCulled = false; scene.add(m); return m; };
    motes = cloud(MOTES, { color: 0x9aa0ad, size: 0.022, opacity: 0.7 });
    motes.at = Array.from({ length: MOTES }, () => [(R() - 0.5) * 7, R() * 5, -3 + R() * 6.5, 0.08 + R() * 0.2, R() * 7]);
    sparks = cloud(SPARKS, { color: 0xffffff, size: 0.045, blending: T.AdditiveBlending });
    sparks.at = Array.from({ length: SPARKS }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, left: 0 }));
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128;
    for (let i = 0; i < 26; i++) { const a = R() * 7, q = R() * 30, r = 16 + R() * 22, s = g.createRadialGradient(64 + cos(a) * q, 64 + sin(a) * q, 0, 64 + cos(a) * q, 64 + sin(a) * q, r); s.addColorStop(0, 'rgba(255,255,255,.13)'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(0, 0, 128, 128); }
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
    puffs = Array.from({ length: PUFFS }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, color: 0x8b8f99, opacity: 0 })); s.age = 9; scene.add(s); return s; });
  }

  // ---------- What it can do ----------
  function put(id) {
    if (weapon) { turn.remove(weapon); weapon = null; }
    if (!id) return;
    const kind = TV.Finishes.LIST[id].weapon, [size, x, y] = HOLD[kind], sharp = !!TV.C.blades[kind], w = sharp ? TV.Avatars.blade(TV.Looks.EDGES[TV.settings.look.edge].rgb.map((v) => v * 0.45), id, kind) : kind === 'rifle' ? TV.Avatars.rifle(false, id) : TV.Avatars.pistol(id);
    weapon = new T.Group(); weapon.id2 = id; // the edge of a blade shines less than in a match: in here it is about the paint
    if (sharp) { const flat = new T.Group(); w.rotation.z = -PI / 2; w.position.x = x; flat.add(w); flat.rotation.x = PI / 2; weapon.rotation.z = 0.17; weapon.add(flat); } else { w.rotation.y = -PI / 2; w.position.set(x, y, 0); weapon.rotation.z = kind === 'rifle' ? 0.1 : 0.05; weapon.add(w); }
    weapon.scale.setScalar(size); turn.add(weapon);
    w.traverse((o) => { if (o.isMesh) o.castShadow = o.name !== 'edge'; });
    TV.Weapons.alert(w); // if there are eyes on it or a heart in it, it shows what they do after an elimination
  }
  function tint(rank, now) { tone.to.setHex(LIGHT[rank]); if (now) tone.now.copy(tone.to); }
  const go = (p) => { phase = p; t = 0; };

  // A finish on its weapon, floating over the closed crate
  function show(id) {
    if (phase !== 'rest' && phase !== 'open') { crate.visible = lid.visible = crack.visible = true; go('rest'); }
    if (!weapon || weapon.id2 !== id) { put(id); pop = 0; spin = 0; drag = 0; }
    if (id) tint(TV.Finishes.LIST[id].rank);
  }
  // Close it again
  function shut() { crate.position.y = 0; crate.rotation.z = 0; lid.position.set(0, 0, 0); lid.rotation.set(0, 0, 0); lid.visible = crate.visible = crack.visible = true; power = 0; go('rest'); }
  // Through the roof. then: called when it hits the floor
  function drop(then) {
    shut(); put(null); tint('drift'); crate.visible = crack.visible = false; crate.position.y = FROM; slammed = then; go('fall'); t = -0.28; // a moment of nothing first
  }
  function slam() {
    crate.position.y = 0; crate.visible = crack.visible = true; shake = 1; go('down'); dustUp(1);
    if (slammed) { const f = slammed; slammed = null; f(); }
  }
  // Off comes the lid. Whatever is inside rises out of it
  function burst(id, calm) {
    if (phase !== 'down') { crate.position.y = 0; crate.visible = crack.visible = true; slammed = null; }
    put(id); tint(TV.Finishes.LIST[id].rank, true); pop = 1; spin = calm ? 0 : -9.4; drag = 0; go('burst'); left = 1;
    if (calm) { t = 9; power = 0.45; lid.visible = false; return; }
    const rank = Object.keys(TV.Finishes.RANKS).indexOf(TV.Finishes.LIST[id].rank);
    power = 1.25 + rank * 0.3; shake = 0.55 + rank * 0.1; dustUp(0.6);
    const c = tone.now; sparks.material.color.copy(c).multiplyScalar(2.6).addScalar(0.35);
    sparks.at.forEach((s, i) => { if (i > 45 + rank * 26) return; const a = Math.random() * 7, v = 1 + Math.random() * 2.6; Object.assign(s, { x: (Math.random() - 0.5) * 1.5, y: 0.75, z: (Math.random() - 0.5) * 0.6, vx: cos(a) * v, vz: sin(a) * v, vy: 3 + Math.random() * 6, left: 0.6 + Math.random() * 1.3 }); });
  }
  function dustUp(k) {
    puffs.forEach((s, i) => { const a = i / PUFFS * 2 * PI + Math.random() * 0.4; s.age = 0; s.life = 1 + Math.random() * 1.1; s.k = k; s.position.set(cos(a) * 1.0, 0.12 + Math.random() * 0.15, sin(a) * 0.55 + 0.1); s.v = [cos(a) * (3.4 + Math.random() * 2.6) * k, 0.35 + Math.random() * 0.5, sin(a) * (1.8 + Math.random() * 1.4) * k]; s.material.rotation = Math.random() * 7; });
  }

  // ---------- Every picture ----------
  // free: the part of the window the screen leaves empty, as [x, y, width, height]
  function tick(dt, calm, free) {
    clock += dt; t += dt;
    const k = 1 - exp(-dt * 9), still = calm || !dt;
    tone.now.lerp(tone.to, 1 - exp(-dt * 16));
    shake = max(0, shake - dt * 2.4); pop = min(1, pop + dt * 3.6); spin *= exp(-dt * 5.2);
    power = lerp(power, phase === 'burst' || phase === 'open' ? 0.45 : 0, 1 - exp(-dt * (phase === 'burst' ? 2.2 : 8)));

    if (phase === 'fall' && t >= 0) { crate.visible = true; crate.position.y = lerp(FROM, 0, sat(t / FALL)); if (t >= FALL) slam(); }
    if (phase === 'down') { const e = exp(-t * 7); crate.position.y = calm ? 0 : abs(sin(t * 17)) * 0.07 * e; crate.rotation.z = calm ? 0 : sin(t * 23) * 0.02 * e; }
    if (phase === 'burst') {
      const f = min(t, 1.4); lid.position.set(f * 1.5, f * 9.5 - f * f * 3, -f * 1.9); lid.rotation.set(-f * 5, f * 1.3, -f * 3.4); lid.visible = lid.visible && t < 1.2;
      if (t > 1.6) go('open');
    }
    const up = phase === 'burst' ? back(sat((t - 0.06) / 0.75)) : 1, size = phase === 'burst' ? lerp(0.35, 1, ease(sat(t / 0.45))) : lerp(0.86, 1, back(pop));
    turn.position.set(0, lerp(0.35, HANG, up) + (still ? 0 : sin(clock * 0.9) * 0.018), 0.05); turn.scale.setScalar(size);
    if (!still) left += dt; // how long this one has been turning
    turn.rotation.set(0.1 + (calm ? 0 : sin(clock * 0.6) * 0.05), -0.28 + (calm ? 0 : sin(left * 0.45) * 0.42) + spin + drag + (1 - pop) * -1.5, 0, 'YXZ');

    // Light in the colour of what is inside
    const c = tone.now, beat = phase === 'down' ? 1.3 + sin(clock * 21) * 0.25 : 1, glow = weapon ? 1 : phase === 'down' ? 0.7 : 0.15;
    seam.color.copy(c).multiplyScalar(phase === 'down' ? 3.4 * beat : 1.7); core.color.copy(c).multiplyScalar(0.6 + power * 5);
    lamps[0].color.copy(c); lamps[1].color.copy(c); lamps[2].color.copy(c);
    lamps[0].intensity = 24 * glow * (1 + power); lamps[1].intensity = 18 * glow * (1 + power); lamps[2].intensity = (lid.visible && phase !== 'burst' ? 1.2 : 0) + power * 16;
    lamps[3].intensity = lamps[4].intensity = 14 * (calm ? 1 : 0.8 + 0.2 * sin(clock * 1.3));
    rays.material.uniforms.color.value.copy(c).addScalar(0.06).multiplyScalar(power * 0.9); rays.material.uniforms.time.value = calm ? 0 : clock; rays.visible = power > 0.01;

    // Ash, sparks and dust
    const m = motes.geometry.attributes.position; motes.at.forEach((q, i) => { if (!still) { q[1] -= q[3] * dt; q[0] += sin(clock * 0.5 + q[4]) * 0.05 * dt; if (q[1] < 0) q[1] = 5; } m.setXYZ(i, q[0], q[1], q[2]); }); m.needsUpdate = true;
    const p = sparks.geometry.attributes.position; let any = false;
    sparks.at.forEach((s, i) => { if (s.left > 0) { any = true; s.left -= dt; s.vy -= 9.5 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.y < 0.02) { s.y = 0.02; s.vy *= -0.35; s.vx *= 0.6; s.vz *= 0.6; } if (s.left <= 0) s.y = -9; } p.setXYZ(i, s.x, s.y, s.z); }); p.needsUpdate = true; sparks.visible = any;
    for (const s of puffs) { s.age += dt; const q = s.age / (s.life || 1); s.visible = q < 1; if (!s.visible) continue; const slow = exp(-s.age * 3.2); s.position.x += s.v[0] * slow * dt; s.position.y += s.v[1] * dt; s.position.z += s.v[2] * slow * dt; s.scale.setScalar((0.7 + q * 2.1) * (0.6 + 0.4 * s.k)); s.material.opacity = 0.85 * s.k * (1 - q) * (1 - q); }

    // The camera. The middle of the scene goes to the middle of the free space, and grows or shrinks to fit it
    wide = lerp(wide, phase === 'fall' || phase === 'down' || (phase === 'burst' && t < 0.5) ? 1 : 0, k);
    look = lerp(look, phase === 'fall' ? 0.75 * (1 - ease(sat(t / FALL))) : 0, phase === 'fall' ? 1 : k);
    const goal = free || [0, 0, innerWidth, innerHeight]; area = area && !calm ? area.map((v, i) => lerp(v, goal[i], k)) : [...goal];
    const [fx, fy, fw, fh] = area, x = lerp(fx + fw / 2, innerWidth / 2, wide), y = lerp(fy + fh / 2, innerHeight * 0.52, wide);
    const metre = 1 / lerp(max(SPAN[0] / fw, SPAN[1] / fh), max(3.1 / innerWidth, 3.1 / innerHeight), wide) * (1 + (calm ? 0 : shake * shake * 0.05));
    const away = EYE[2], jolt = calm ? 0 : shake * shake * 0.09, sway = calm ? 0 : 0.05;
    cam.position.set(EYE[0] + sin(clock * 0.31) * sway + sin(clock * 91) * jolt, EYE[1] + sin(clock * 0.23) * sway * 0.6 + sin(clock * 77) * jolt, away);
    cam.lookAt(FOCUS[0], FOCUS[1] + look, FOCUS[2]);
    cam.fov = 2 * Math.atan(innerHeight / metre / 2 / cam.position.distanceTo(key.target.position)) * 180 / PI; cam.aspect = innerWidth / innerHeight;
    cam.setViewOffset(innerWidth, innerHeight, innerWidth / 2 - x, innerHeight / 2 - y, innerWidth, innerHeight); // this also updates its projection

    // Zoomed in: only a part of that picture, and the weapon goes to the middle of the window
    near = calm || abs(nearTo - near) < 0.001 ? nearTo : lerp(near, nearTo, 1 - exp(-dt * 12));
    if (near > 1) {
      cam.updateMatrixWorld();
      const at = new T.Vector3(0, HANG, 0.05).project(cam), px = (at.x + 1) / 2 * innerWidth, py = (1 - at.y) / 2 * innerHeight, s = sat((near - 1) / 0.6);
      cam.setViewOffset(innerWidth, innerHeight, innerWidth / 2 - x + px - lerp(px, innerWidth / 2, s) / near, innerHeight / 2 - y + py - lerp(py, innerHeight / 2, s) / near, innerWidth / near, innerHeight / near);
    }
  }
  // Closer, or back. by: 1 is one notch of the wheel. Says how close it is going to be, 1 is not at all
  function zoom(by) { nearTo = min(NEAR, nearTo * 1.18 ** by); if (nearTo < 1.02) nearTo = 1; return nearTo; }

  TV.Vault = {
    build, tick, show, drop, burst, shut, tint, zoom, turnBy: (a) => { drag += a; },
    get built() { return !!scene; }, get scene() { return scene; }, get cam() { return cam; }, get phase() { return phase; },
    get on() { return on; }, set on(v) { on = v; if (v && scene) { shut(); put(null); wide = look = shake = 0; near = nearTo = 1; area = null; } },
    free: null, // where the weapon goes on the screen, see tick()
  };
})();

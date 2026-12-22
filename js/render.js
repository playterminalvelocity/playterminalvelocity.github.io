// Three.js view of a match. Reads simulation state, never changes it.
// Look: a storm at night above the clouds. Cold light, weathered concrete, red signal lights.
(() => {
  const C = TV.C;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  let T, X, renderer, composer, handPass, bloom, grade, scene, cam, hands, handCam, hemi, moon, sky, clouds, ash, ashPos;
  let rope, bolts, glows, sparks, muzzle, gunRig, slide, hookRig, hookTip, bladeRig, trail, hook;
  let skinMat, sleeveMat, fineHand, fineSkin, fineSleeve, bladeEdge, pistol, rifle, foreHand, showcase, worldMats, lampBulbs, look;
  const places = {}; // one group of scenery per map
  let mapNow = null, baseHemi = 2.3, view = [50, 22, 3];
  const beacons = [], roomLights = [];
  const views = new Map();
  const parts = [];
  const trailPts = [];
  const MAX_PARTS = 700, MAX_BOLTS = 160, TRAIL = 14, ASH = 700;
  let shake = 0, kick = 0, roll = 0, landDip = 0, lift = 0, fovNow = 100, orbit = 0, clock = 0, guardKick = 0, hookW = 0, hookPunch = 0;
  let flash = 0, nextBolt = 5, hurtTint = 0, cut = 0, punch = 0, warm = 0;

  // ---------- Surfaces ----------
  function grime(base, metal) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3200; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.09)';
      const s = 1 + Math.random() * 3;
      g.fillRect(Math.random() * 256, Math.random() * 256, s, s);
    }
    for (let i = 0; i < 16; i++) { // rain streaks
      const x = Math.random() * 256, len = 40 + Math.random() * 180, gr = g.createLinearGradient(0, 0, 0, len);
      gr.addColorStop(0, 'rgba(0,0,0,.32)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x, 0, 2 + Math.random() * 5, len);
    }
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1;
    for (let i = 0; i < 18; i++) { // scratches
      const x = Math.random() * 256, y = Math.random() * 256, a = Math.random() * 6.28, l = 8 + Math.random() * 30;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    if (metal) {
      for (let i = 0; i < 7; i++) { // rust
        const x = Math.random() * 256, y = Math.random() * 256, r = 8 + Math.random() * 26, gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(96,38,22,.38)'); gr.addColorStop(1, 'rgba(96,38,22,0)');
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    g.fillStyle = 'rgba(0,0,0,.45)'; // panel joints, 4 m apart
    g.fillRect(0, 0, 256, 3); g.fillRect(0, 0, 3, 256);
    g.fillStyle = 'rgba(0,0,0,.5)';
    for (const [x, y] of [[14, 14], [242, 14], [14, 242], [242, 242]]) { g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  // Tiles: floors and walls in regular pieces, some cracked or missing their glaze
  function tiled(base, across, gap, broken) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d'), s = 256 / across;
    g.fillStyle = gap; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < across; y++) for (let x = 0; x < across; x++) {
      const bad = Math.random() < broken;
      g.fillStyle = base; g.fillRect(x * s + 1, y * s + 1, s - 2, s - 2);
      g.fillStyle = bad ? 'rgba(0,0,0,.4)' : `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.07})`; g.fillRect(x * s + 1, y * s + 1, s - 2, s - 2);
      if (Math.random() < broken * 1.5) { g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo((x + Math.random()) * s, y * s); g.lineTo((x + Math.random()) * s, (y + Math.random()) * s); g.lineTo((x + Math.random()) * s, (y + 1) * s); g.stroke(); }
    }
    for (let i = 0; i < 14; i++) { // stains
      const x = Math.random() * 256, y = Math.random() * 256, r = 20 + Math.random() * 50, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(0,0,0,.2)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    return canvasTex(c);
  }
  // Slats: shutters, escalator treads, planks, container sides
  function slats(base, n, upright, dark = 0.5) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d'), s = 256 / n;
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < n; i++) {
      const box = (at, w, col) => { g.fillStyle = col; if (upright) g.fillRect(at, 0, w, 256); else g.fillRect(0, at, 256, w); };
      box(i * s, s * 0.25, `rgba(0,0,0,${dark})`); box(i * s + s * 0.3, s * 0.12, 'rgba(255,255,255,.08)'); box(i * s, s, `rgba(0,0,0,${Math.random() * 0.14})`);
    }
    for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.14})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 5); }
    return canvasTex(c);
  }
  // Lit windows in a dark wall
  function windows(cols, rows, lit) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d'), w = 256 / cols, h = 256 / rows;
    g.fillStyle = '#07080a'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const on = Math.random() < lit, k = 0.35 + Math.random() * 0.65;
      g.fillStyle = on ? (Math.random() < 0.16 ? `rgba(255,60,80,${k})` : `rgba(150,170,205,${k * 0.6})`) : '#0c0d11';
      g.fillRect((x + 0.2) * w, (y + 0.2) * h, w * 0.6, h * 0.55);
    }
    return canvasTex(c);
  }
  function canvasTex(c) {
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  // Every box of one material becomes a single mesh, so a detailed map costs about as much as a plain one
  const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  function merge(list, mat, solid) {
    const pos = [], nor = [], uv = [], idx = [], v = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler();
    const glow = mat.isMeshBasicMaterial;
    for (const b of list) {
      const turned = b.rx || b.ry || b.rz;
      if (turned) q.setFromEuler(e.set(b.rx || 0, b.ry || 0, b.rz || 0));
      for (const n of FACES) {
        const a = n[0] ? 0 : n[1] ? 1 : 2, u = a === 0 ? 2 : 0, w = a === 1 ? 2 : 1, half = [b.w / 2, b.h / 2, b.d / 2], c = [b.x, b.y, b.z], base = pos.length / 3;
        const s = n[a], flip = (a === 0 ? -s : a === 1 ? -s : s) < 0;
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const p = [0, 0, 0];
          p[a] = half[a] * s; p[u] = half[u] * i; p[w] = half[w] * j;
          uv.push((p[u] + (turned ? 0 : c[u])) / 4, (p[w] + (turned ? 0 : c[w])) / 4);
          v.set(...p); if (turned) v.applyQuaternion(q);
          pos.push(v.x + c[0], v.y + c[1], v.z + c[2]);
          v.set(...n); if (turned) v.applyQuaternion(q);
          nor.push(v.x, v.y, v.z);
        }
        if (flip) idx.push(base, base + 2, base + 1, base, base + 3, base + 2); else idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const m = new T.Mesh(geo, mat);
    m.castShadow = !glow && !mat.transparent; m.receiveShadow = !glow;
    if (solid === false && !glow) m.castShadow = !mat.transparent;
    return m;
  }
  const asBox = (b) => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: (b.z0 + b.z1) / 2, w: b.x1 - b.x0, h: b.y1 - b.y0, d: b.z1 - b.z0, kind: b.kind });

  const hot = (r, g, b) => { const m = new T.MeshBasicMaterial(); m.color.setRGB(r, g, b); return m; };

  function buildWorld() {
    const lam = (base, metal) => new T.MeshLambertMaterial({ map: grime(base, metal) });
    const skin = (map, o) => new T.MeshLambertMaterial({ map, ...o }), flat = (color, o) => new T.MeshLambertMaterial({ color, ...o });
    worldMats = {
      deck: lam('#3d4147'), bridge: lam('#33363b', true), tower: lam('#484b51'),
      block: lam('#55575d'), gantry: lam('#2c2e33', true), pylon: lam('#24262a', true),
    };
    worldMats.strip = hot(2.4, 0.09, 0.14);
    Object.assign(worldMats, {
      tile: skin(tiled('#53555c', 4, '#1b1c20', 0.09)), ceramic: skin(tiled('#666a72', 12, '#24262b', 0.05)), plaster: lam('#4a4b52'), stone: lam('#504f52'), marble: lam('#7a7880'),
      concrete: lam('#46484d'), asphalt: lam('#25272b'), ballast: skin(tiled('#26262a', 20, '#121214', 0.4)), rubble: lam('#3c3b3d'),
      dark: lam('#1e1f24', true), steel: lam('#3a3d44', true), brass: lam('#5b4a30', true), rubber: flat(0x0c0c0f), void: new T.MeshBasicMaterial({ color: 0x000000 }),
      wood: skin(slats('#33271f', 8, false, 0.35)), shutter: skin(slats('#4b4d54', 22, false, 0.4)), escalator: skin(slats('#30323a', 40, true, 0.55)),
      train: skin(slats('#474b55', 10, false, 0.22)), container: skin(slats('#5a1a20', 14, true, 0.35)), container2: skin(slats('#2c343d', 14, true, 0.35)), cloth: flat(0x5c0d18, { side: T.DoubleSide }),
      glass: new T.MeshLambertMaterial({ color: 0x8fa3c4, transparent: true, opacity: 0.1, depthWrite: false }), water: new T.MeshPhongMaterial({ color: 0x050608, specular: 0x8896b4, shininess: 90 }),
      paint: flat(0x9a9890), wax: flat(0xb8ac98), red: worldMats.strip, violet: hot(1.0, 0.24, 2.3), cold: hot(0.95, 1.12, 1.6), dim: hot(0.13, 0.15, 0.19), flame: hot(4.2, 1.7, 0.5),
      paneR: hot(0.62, 0.035, 0.06), paneV: hot(0.2, 0.05, 0.5), paneD: hot(0.05, 0.07, 0.14), windows: new T.MeshBasicMaterial({ map: windows(16, 8, 0.25) }), city: new T.MeshBasicMaterial({ map: windows(5, 5, 0.3), color: 0x9a9fb0 }),
    });
    for (let i = 0; i < 5; i++) { const l = new T.PointLight(0xffffff, 0, 20, 2); scene.add(l); roomLights.push(l); }
    // A red beacon near each corner, pulsing slowly
    const lamp = hot(5, 0.2, 0.3);
    lampBulbs = [];
    for (let i = 0; i < 4; i++) {
      const light = new T.PointLight(0xff2236, 40, 26, 2), bulb = new T.Mesh(new T.BoxGeometry(0.3, 0.3, 0.3), lamp);
      scene.add(light, bulb);
      beacons.push(light); lampBulbs.push(bulb);
    }
    showMap();
  }

  // Match the scenery to the map the rules are using
  function showMap() {
    const W = TV.World;
    if (mapNow === W.map) return;
    mapNow = W.map;
    if (!places[mapNow]) scene.add((places[mapNow] = buildMap()));
    for (const k in places) places[k].visible = k === mapNow;
    beacons.forEach((b, i) => { const l = W.lamps[i]; b.visible = lampBulbs[i].visible = true; b.position.set(...(l ? l.light : [0, -200, 0])); lampBulbs[i].position.set(...(l ? l.bulb : [0, -200, 0])); });
    roomLights.forEach((b, i) => { // [x, y, z, colour, strength, reach]. Unused ones stay on at zero, so nothing has to recompile.
      const l = W.lights[i];
      b.intensity = l ? l[4] : 0;
      if (l) { b.position.set(l[0], l[1], l[2]); b.color.setHex(l[3]); b.distance = l[5]; }
    });
    const mood = { hemi: 2.3, moon: 3.4, fog: [30, 175], view: [50, 22, 3], ...W.mood };
    [scene.fog.near, scene.fog.far] = mood.fog;
    hemi.groundColor.setHex(mood.ground || 0x1c1e24);
    // Bigger maps need a wider moon shadow
    const c = moon.shadow.camera, half = 62 * W.size;
    moon.position.setLength(110 * W.size); moon.shadow.normalBias = 0.05 * W.size;
    Object.assign(c, { left: -half, right: half, top: half, bottom: -half, near: 20 * W.size, far: 230 * W.size }); c.updateProjectionMatrix();
    moon.intensity = mood.moon; baseHemi = mood.hemi; view = mood.view;
  }

  function buildMap() {
    const place = new T.Group(), mats = worldMats, strip = mats.strip;
    const stripGeo = new T.BoxGeometry(1, 1, 1);
    const groups = new Map(), put = (b, solid) => { const key = `${b.kind}${solid ? '' : '+'}`; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(b); };
    for (const b of TV.World.boxes) put(asBox(b), true);
    for (const b of TV.World.decor) put(b, false);
    for (const [key, list] of groups) place.add(merge(list, mats[list[0].kind], !key.endsWith('+')));
    for (const s of TV.World.signs) place.add(lettering(s));
    for (const b of TV.World.boxes) {
      if (b.kind !== 'deck') continue;
      // Thin red light lines along every deck edge
      const w = b.x1 - b.x0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, e = 0.12, y = b.y1 + 0.01;
      for (const [x, z, sx, sz] of [[cx, b.z0 + e, w, 0.06], [cx, b.z1 - e, w, 0.06], [b.x0 + e, cz, 0.06, d], [b.x1 - e, cz, 0.06, d]]) {
        const s = new T.Mesh(stripGeo, strip);
        s.scale.set(sx, 0.02, sz); s.position.set(x, y, z);
        place.add(s);
      }
    }
    // Deck markings, stencilled and worn
    for (const [text, x, y, z, rot] of TV.World.marks) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 192;
      const g = c.getContext('2d');
      g.fillStyle = 'rgba(205,205,210,.42)';
      g.font = '700 190px "Chakra Petch", Consolas, monospace';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, 128, 102);
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 900; i++) g.fillRect(Math.random() * 256, Math.random() * 192, 1 + Math.random() * 4, 1 + Math.random() * 3);
      const tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
      const m = new T.Mesh(new T.PlaneGeometry(6.4, 4.8), new T.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false }));
      m.rotation.set(-Math.PI / 2, 0, rot);
      m.position.set(x, y + 0.03, z); m.receiveShadow = true;
      place.add(m);
    }
    return place;
  }

  // Neon letters. Dead ones are only just readable, and live ones may have lost a letter.
  const TONES = { red: [3.1, 0.14, 0.24], violet: [1.5, 0.35, 3.3], cold: [0.62, 0.74, 1.1], dead: [0.1, 0.1, 0.115] };
  function lettering({ text, x, y, z, ry, size, tone }) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), font = '700 96px "Chakra Petch", Consolas, monospace';
    g.font = font;
    const wide = Math.ceil(g.measureText(text).width) + 24;
    c.width = wide; c.height = 128;
    g.font = font; g.textBaseline = 'middle';
    let at = 12;
    const off = tone === 'dead' || text.length < 5 ? -1 : (text.length * 7 + text.charCodeAt(1)) % (text.length + 3);
    [...text].forEach((ch, i) => { g.fillStyle = i === off ? 'rgba(255,255,255,.07)' : '#fff'; g.fillText(ch, at, 68); at += g.measureText(ch).width; });
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    const mat = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
    mat.color.setRGB(...TONES[tone]);
    const m = new T.Mesh(new T.PlaneGeometry(size * 1.4 * wide / 128, size * 1.4), mat);
    m.position.set(x, y, z); m.rotation.y = ry;
    return m;
  }

  function buildSky(moonDir) {
    sky = new T.Mesh(new T.SphereGeometry(400, 32, 20), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { moon: { value: moonDir }, flash: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 moon; uniform float flash;
        void main(){
          vec3 n = normalize(d); float h = n.y;
          vec3 zen = vec3(.002,.0025,.004), mid = vec3(.011,.013,.019), hor = vec3(.035,.04,.05);
          vec3 c = mix(hor, mid, smoothstep(-.05,.25,h));
          c = mix(c, zen, smoothstep(.2,.85,h));
          float s = max(dot(n, moon), 0.);
          c += vec3(.75,.8,.9) * (smoothstep(.99955,.99975,s) * 1.4 + pow(s, 60.) * .05);
          c += vec3(.22,.25,.33) * flash * (.35 + .65 * smoothstep(-.1,.4,h));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }));
    sky.renderOrder = -2;
    scene.add(sky);

    clouds = new T.Mesh(new T.PlaneGeometry(800, 800), new T.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { time: { value: 0 }, flash: { value: 0 } },
      vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float time, flash;
        float h(vec2 v){ return fract(sin(dot(v, vec2(127.1,311.7))) * 43758.5453); }
        float n(vec2 v){ vec2 i=floor(v), f=fract(v); f=f*f*(3.-2.*f);
          return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec2 q = p * .02 + vec2(time * .02, time * .008); float a = .5, s = 0.;
          for(int i=0;i<5;i++){ s += a*n(q); q = q*2.03 + 7.; a *= .5; }
          float far = smoothstep(60., 380., length(p));
          vec3 c = mix(vec3(.006,.007,.009), vec3(.05,.055,.065), smoothstep(.3,.75,s));
          c += vec3(.3,.34,.45) * flash * smoothstep(.35,.8,s);
          c = mix(c, vec3(.035,.04,.05), far);
          gl_FragColor = vec4(c, 1. - smoothstep(330., 400., length(p)));
          #include <colorspace_fragment>
        }`,
    }));
    clouds.rotation.x = -Math.PI / 2;
    clouds.position.y = -34;
    clouds.renderOrder = -1;
    scene.add(clouds);

    // Ash drifting through the arena
    const geo = new T.BufferGeometry();
    ashPos = new Float32Array(ASH * 3);
    for (let i = 0; i < ASH; i++) { ashPos[i * 3] = Math.random() * 60 - 30; ashPos[i * 3 + 1] = Math.random() * 30 - 10; ashPos[i * 3 + 2] = Math.random() * 60 - 30; }
    geo.setAttribute('position', new T.BufferAttribute(ashPos, 3));
    ash = new T.Points(geo, new T.PointsMaterial({ color: 0x7c7f88, size: 0.07, transparent: true, opacity: 0.55, depthWrite: false }));
    ash.frustumCulled = false;
    scene.add(ash);
  }

  // ---------- Characters ----------
  function ringTex() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.strokeStyle = '#fff'; g.lineWidth = 9;
    g.beginPath(); g.arc(64, 64, 54, 0, 7); g.stroke();
    return new T.CanvasTexture(c);
  }
  let ring, grip;

  function buildBot(b) {
    const type = b.type, v = b.look ? TV.Avatars.make(b.look.skin, b.look) : TV.Avatars.make(type);
    if (type === 'rival' || b.look) {
      v.rope = new T.Mesh(new T.BoxGeometry(1, 1, 1), type === 'rival' ? hot(2.4, 0.12, 0.18) : hot(0.6, 0.62, 0.7));
      v.rope.frustumCulled = false;
      scene.add(v.rope);
    }
    v.flare = new T.Sprite(new T.SpriteMaterial({ map: ring || (ring = ringTex()), transparent: true, depthWrite: false, depthTest: false }));
    v.flare.position.y = 1.7;
    v.root.add(v.flare);
    if (type === 'sniper') {
      v.laser = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ transparent: true, opacity: 0.7, depthWrite: false }));
      v.laser.material.color.setRGB(3, 0.1, 0.15);
      scene.add(v.laser);
    }
    v.walk = 0;
    if (!grip) grip = new T.Vector3();
    v.handL = v.root.getObjectByName('handL'); v.handR = v.root.getObjectByName('handR');
    scene.add(v.root);
    return v;
  }

  // Figures nobody sees, one for everyone who can turn up. As long as they are around, the shaders for their clothes
  // stay ready, so nothing stutters when someone comes into view.
  const spare = new Map();
  function getReady(v, where, eye) {
    if (!composer) return;
    renderer.setRenderTarget(composer.readBuffer); // shaders depend on what is drawn into
    renderer.compile(v.root, eye, where);
    renderer.setRenderTarget(null);
  }
  function addSpare(id, ...who) { const v = TV.Avatars.make(...who); getReady(v, scene, cam); spare.set(id, v); }
  function dropSpare(id) { const v = spare.get(id); for (const m of v.owned) m.dispose(); TV.Vrm.free(v.root); spare.delete(id); }

  function dropView(id, v) {
    scene.remove(v.root);
    if (v.rope) { scene.remove(v.rope); v.rope.geometry.dispose(); v.rope.material.dispose(); }
    if (v.laser) { scene.remove(v.laser); v.laser.geometry.dispose(); v.laser.material.dispose(); }
    v.flare.material.dispose();
    for (const m of v.owned) m.dispose(); // the rest is shared between bots, apart from what free() looks after
    TV.Vrm.free(v.root);
    views.delete(id);
  }

  // How others swing: sideways cuts at chest height, then a chop from the shoulder for the finisher.
  // [arm raise, arm out to the right, wrist up, blade out to the right, elbow bend, shoulder twist].
  // An arm raise of PI/2 is level. The blade is level when the wrist cancels out the arm.
  const CARRY = [1.0, -0.4, 0, 0, 0.42, 0];
  const CUTS = [
    [[1.2, 0.95, -0.75, 0.9, 0.4, -0.45], [0.85, -0.95, -1.0, -0.6, 0.08, 0.4]],  // right to left
    [[1.0, -0.85, -0.9, -0.9, 0.45, 0.45], [1.25, 0.85, -1.05, 0.6, 0.08, -0.4]],  // left to right
    [[1.6, 0.35, 0.4, 0, 0.5, -0.3], [0.7, -0.3, -1.05, 0, 0.06, 0.3]],           // finisher
  ];
  function cutPose(step, s) {
    const heavy = step === 2, [from, to] = CUTS[step], [up, over, rest, end] = heavy ? [0.1, 0.18, 0.3, C.finisher.length] : [0.055, 0.15, 0.2, C.sword.slash];
    if (s < up) return mix6(CARRY, from, smooth(s / up));
    if (s < over) return mix6(from, to, smooth((s - up) / (over - up)));
    return s < rest ? to : mix6(to, CARRY, smooth((s - rest) / (end - rest)));
  }
  // The rope arm points towards the anchor with a bent elbow, and the hand stays at or below the shoulder
  function ropeArm(b, at, up = 1.35) {
    const dx = b.rope.x - at.x, dy = b.rope.y - at.y - up, dz = b.rope.z - at.z, side = Math.atan2(-dx, -dz) - b.yaw;
    return [1.3 + TV.clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 1.2) * 0.2, TV.clamp(-Math.atan2(Math.sin(side), Math.cos(side)), -0.7, 0.5)];
  }

  function syncBots(match, a, dt) {
    const seen = new Set(), cast = match.cast || [], next = cast.find((b) => !spare.has(b.id));
    if (next) addSpare(next.id, next.look.skin, next.look); // one at a time
    for (const id of spare.keys()) if (!TV.Looks.FOES[id] && !cast.some((b) => b.id === id)) dropSpare(id);
    for (const b of match.everyone) {
      if (b.dead) continue;
      seen.add(b.id);
      let v = views.get(b.id);
      if (!v) views.set(b.id, (v = buildBot(b)));
      v.root.position.set(lerp(b.prev.x, b.pos.x, a), lerp(b.prev.y, b.pos.y, a), lerp(b.prev.z, b.pos.z, a));
      v.root.rotation.y = b.yaw;
      const sp = Math.hypot(b.vel.x, b.vel.z);
      const low = TV.Stance.track(v, b, dt); // how far down they are. Only players crouch and slide

      const winding = b.state === 'windup', k = winding ? 1 - b.t / (b.windFor || b.k.windup) : 0;
      const hurt = b.hurtT > 0 ? 0.7 : 0;
      for (const m of v.flash) m.emissive.setScalar(hurt);
      v.eyes.visible = b.attacking && Math.sin(clock * 40) > -0.3 || b.state === 'lunge' || b.state === 'roar';
      v.flare.visible = winding;
      if (winding) { const s = lerp(2.6, 0.5, k); v.flare.scale.set(s, s, 1); v.flare.material.opacity = 0.3 + k * 0.7; v.flare.material.color.setRGB(3, 0.15, 0.22); }
      if (b.type === 'rival') {
        if (b.state === 'guard') { v.flare.visible = true; v.flare.scale.set(1.1, 1.1, 1); v.flare.material.opacity = 0.3; v.flare.material.color.setRGB(1.1, 1.1, 1.3); }
        if (b.phase === 2 && Math.random() < dt * 14) burst(v.root.position.x, v.root.position.y + 1, v.root.position.z, EMBER, 1, 2.5, 0.7, 0.07, -2);
      }

      // Arms: rotation.x of PI/2 points an arm straight ahead
      let rx = 0.45, rz = 0, lx = 0.5, lz = 0.4, lean = 0, arch = 0, fast = 16, wx = 0, wz = 0, cut = null;
      if (b.type === 'remote') {
        const guard = b.parryAge < b.guardEnd;
        v.weapons[0].visible = b.weapon === 0; v.weapons[1].visible = b.weapon === 1 || guard;
        if (guard) { [rx, rz, lx, lz] = [1.7, 0.9, 0.9, 0.5]; v.weapons[0].visible = false; }
        else if (b.weapon === 1 && b.slashAge < (b.slash === 2 ? C.finisher.length : C.sword.slash)) { cut = cutPose(b.slash, b.slashAge); [rx, rz, wx, wz] = cut; rz = -rz; fast = 45; }
        else if (b.weapon === 1) { rx = 1.0; rz = 0.4; }
        else if (b.reloading) { rx = 0.9; rz = 0.4; lx = 0.9; lz = 0.5; }
        else { rx = Math.PI / 2 + (b.rope ? Math.min(b.pitch, 0.15) : b.pitch); rz = 0; } // looking up a rope doesn't drag the gun up too
        if (b.rope) [lx, lz] = ropeArm(b, v.root.position, 1.35 - low * 0.65);
        if (b.state === 'stagger') { rx = -0.5; lx = -0.3; }
        v.head.rotation.x = b.pitch * 0.7 - lean;
      } else if (b.type === 'rival') {
        const second = b.step === 1;
        [rx, rz, lx, lz] = {
          move: [0.95, 0.55, 0.35, 0.25], roar: [0.5, -0.9, 0.5, -0.9], dodge: [0.4, -0.4, 0.3, 0.2], guard: [1.75, 0.95, 1.1, 0.7],
          windup: b.next === 'slash' ? (second ? [1.3, 1.1, 0.4, 0.2] : [1.6, -0.35, 0.4, 0.2]) : b.next === 'zip' ? [0.4, 0, 1.45, 0] : [0.5, 0.1, 1.57, 0],
          burst: [0.5, 0.1, Math.PI / 2 + Math.asin(TV.clamp(b.aim.y, -1, 1)), 0], lunge: second ? [1.5, -1.1, 0.2, 0.1] : [0.6, 0.5, 0.2, 0.1],
          zip: [0.3, -0.3, 1.45, 0], recover: [0.35, 0, 0.25, 0.1], stagger: [-0.5, 0.2, -0.3, 0.3],
        }[b.state] || [0.5, 0, 0.3, 0.2];
        if (b.rope) [lx, lz] = ropeArm(b, v.root.position);
        if (winding && b.next === 'slash' && !second) wx = 0.5; // blade up by the shoulder
        if (b.state === 'lunge') { lean = -0.3; fast = 40; wx = -0.9; }
        if (b.state === 'roar') arch = 0.3; // back from the waist, feet planted
      } else if (b.type === 'duelist') {
        const pose = {
          move: [1.15, 0.75, 0.6, 0.3], windup: [1.6, -0.35, 0.4, 0.2], lunge: [0.7, -0.1, 0.2, 0.1],
          recover: [0.35, 0, 0.25, 0.1], stagger: [-0.5, 0.2, -0.3, 0.3],
        }[b.state] || [0.4, 0, 0.3, 0.2];
        [rx, rz, lx, lz] = pose;
        if (winding) wx = 0.5; // blade up by the shoulder
        if (b.state === 'lunge') { lean = -0.3; wx = -0.9; }
      } else if (b.attacking) {
        const pitch = Math.asin(TV.clamp(b.aim.y, -1, 1));
        rx = Math.PI / 2 + pitch; rz = -0.12; lx = Math.PI / 2 + pitch - 0.1; lz = 0.5;
      }
      const ease = Math.min(1, dt * fast);
      TV.Figures.move(v, b, { rx, rz, lx, lz, wx, wz, cut, lean, arch, low, sp, ease, dt, clock });
      if (v.pose) v.pose();
      v.root.rotation.x = lerp(v.root.rotation.x, b.state === 'stagger' ? 0.25 : lean, ease);
      if (v.rope) {
        v.rope.visible = !!b.rope;
        if (b.rope) beam(v.rope, v.handL.getWorldPosition(grip), b.rope, 0.03);
      }

      if (v.laser) {
        v.laser.visible = winding;
        if (winding) {
          const e = b.eye(), hit = TV.World.raycast(e, b.aim, 90), l = hit ? hit.t : 90, w = b.t < b.k.lock ? 0.07 : 0.025;
          beam(v.laser, e, { x: e.x + b.aim.x * l, y: e.y + b.aim.y * l, z: e.z + b.aim.z * l }, w);
        }
      }
    }
    for (const [id, v] of views) if (!seen.has(id)) dropView(id, v);
  }

  function beam(m, a, b, w) {
    m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    m.lookAt(b.x, b.y, b.z);
    m.scale.set(w, w, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
  }

  // ---------- First-person view ----------
  const limbs = []; // [blocky, sculpted] pairs
  function limb(into, skin, sleeve, hx, hy, hz, rx, ry, left) {
    // A hand at (hx,hy,hz) with a sleeve running back toward the camera
    const parent = new T.Group(), fine = TV.Figures.viewLimb(fineHand, fineSleeve, fineSkin, left, rx, ry);
    fine.position.set(hx, hy, hz);
    into.add(parent, fine);
    limbs.push([parent, fine]);
    const RB = X.RoundedBoxGeometry;
    const hand = new T.Mesh(new RB(0.075, 0.085, 0.1, 2, 0.03), skin);
    hand.position.set(hx, hy, hz);
    parent.add(hand);
    const arm = new T.Mesh(new RB(0.11, 0.11, 0.5, 2, 0.04), sleeve);
    arm.position.set(hx, hy, hz);
    arm.rotation.set(rx, ry, 0);
    arm.translateZ(0.28);
    parent.add(arm);
    const cuff = new T.Mesh(new RB(0.118, 0.118, 0.05, 2, 0.02), new T.MeshLambertMaterial({ color: 0x08080a }));
    cuff.position.set(hx, hy, hz); cuff.rotation.set(rx, ry, 0); cuff.translateZ(0.05);
    parent.add(cuff);
  }

  function buildHands() {
    hands = new T.Scene();
    handCam = new T.PerspectiveCamera(58, 1, 0.01, 10);
    hands.add(new T.HemisphereLight(0x8a96ab, 0x0c0d10, 1.6));
    const l = new T.DirectionalLight(0xd6e0f0, 2.2);
    l.position.set(-1, 2, 1);
    hands.add(l);
    const skin = skinMat = new T.MeshLambertMaterial({ color: 0xf0dcd2 }), sleeve = sleeveMat = new T.MeshLambertMaterial({ color: 0x151518 });
    fineHand = TV.Figures.cloth({ vertexColors: true }); fineSkin = TV.Figures.cloth({ vertexColors: true }); fineSleeve = TV.Figures.cloth({ vertexColors: true, map: TV.Figures.weave() });
    const spark = hot(4, 3.4, 2.6);

    // Pistol in the right hand only, so the left hand is free for the grapple
    gunRig = new T.Group();
    pistol = new T.Group();
    const side = TV.Avatars.pistol();
    pistol.add(side);
    slide = side.getObjectByName('slide');
    limb(pistol, skin, sleeve, 0, -0.05, 0.015, 0.42, 0.32);
    pistol.muzzle = new T.Mesh(new T.OctahedronGeometry(0.045), spark);
    pistol.muzzle.position.set(0, 0.04, -0.2);
    pistol.add(pistol.muzzle);

    // Rifle in both, but the front hand lets go to fire the grapple
    rifle = new T.Group();
    const long = TV.Avatars.rifle(false);
    long.scale.setScalar(0.85);
    rifle.add(long);
    limb(rifle, skin, sleeve, 0.01, -0.09, 0.05, 0.75, 0.15);
    foreHand = new T.Group();
    limb(foreHand, skin, sleeve, 0, -0.078, -0.3, 0.75, -0.75, true);
    rifle.add(foreHand);
    rifle.muzzle = new T.Mesh(new T.OctahedronGeometry(0.06), spark);
    rifle.muzzle.position.set(0, 0.008, -0.62);
    rifle.add(rifle.muzzle);
    gunRig.add(pistol, rifle);
    hands.add(gunRig);

    // Left hand with a wrist launcher: it comes up when you grapple
    hookRig = new T.Group();
    limb(hookRig, skin, sleeve, 0, 0, 0, 0.35, -0.4, true);
    const RB = X.RoundedBoxGeometry;
    const launcher = new T.Mesh(new RB(0.06, 0.05, 0.16, 2, 0.015), new T.MeshLambertMaterial({ color: 0x1a1b1f }));
    launcher.position.set(0, 0.06, 0.07);
    hookRig.add(launcher);
    const tip = new T.Mesh(new T.BoxGeometry(0.03, 0.012, 0.012), hot(4, 0.18, 0.25));
    tip.position.set(0, 0.06, -0.012);
    hookRig.add(tip);
    hookTip = tip;
    hookRig.visible = false;
    hands.add(hookRig);

    bladeRig = new T.Group();
    bladeRig.add(TV.Avatars.blade([3, 3, 3.4]));
    bladeEdge = bladeRig.getObjectByName('edge');
    bladeRig.scale.setScalar(0.6);
    limb(bladeRig, skin, sleeve, 0, -0.02, 0, 1.9, 0);
    hands.add(bladeRig);

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    geo.setAttribute('color', new T.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    const idx = [];
    for (let i = 0; i < TRAIL - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setIndex(idx);
    trail = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    trail.material.color.setRGB(1.3, 1.3, 1.5);
    trail.frustumCulled = false;
    hands.add(trail);
    hook = new T.Object3D();
    setLook(TV.Looks.clean(look));
  }

  // Swap every character for another set of models
  function setStyle(s) {
    TV.Avatars.use(s);
    if (!hands) return;
    TV.Corpses.clear();
    for (const [id, v] of [...views]) dropView(id, v);
    for (const id of [...spare.keys()]) dropSpare(id);
    setLook(look);
    warmUp();
  }

  // Your hands and blade, and the figure beside the menu
  function setLook(l) {
    look = l;
    if (!hands) return;
    const rgb = TV.Looks.EDGES[l.edge].rgb, plain = TV.Avatars.style === 'blocky';
    bladeEdge.material = hot(...rgb);
    trail.material.color.setRGB(...rgb.map((c) => c * 0.44));
    const old = showcase;
    showcase = TV.Avatars.make(l.skin, l);
    // Hands, skin and sleeves to match. The light is close, so pale skin is toned down.
    const a = showcase.root.userData.arms || TV.Figures.make(l).root.userData.arms, tone = (m, hex) => { const c = m.color.setHex(hex); c.multiplyScalar(0.78 - 0.42 * Math.min(1, Math.max(c.r, c.g, c.b) * 1.6)); };
    tone(fineHand, a.glove === null ? a.skin : a.glove); tone(fineSkin, a.skin); fineSleeve.color.setHex(a.sleeve).multiplyScalar(0.8);
    skinMat.color.setHex(a.skin); sleeveMat.color.setHex(0x151518);
    for (const [blocky, fine] of limbs) { blocky.visible = plain; fine.visible = !plain; fine.children[1].visible = !a.bare; fine.children[2].visible = a.bare; }
    const [gun, sword] = showcase.weapons;
    showcase.root.getObjectByName('handL').add(gun);
    sword.rotation.x = -2.5; sword.rotateY(Math.PI * 0.8); // turn the glowing edge to the camera
    gun.rotation.x = -2.2;
    TV.Figures.stand(showcase);
    hands.add(showcase.root);
    getReady(showcase, hands, handCam);
    if (old) { hands.remove(old.root); for (const m of old.owned) m.dispose(); TV.Vrm.free(old.root); }
  }

  // In the wardrobe the figure comes closer and can be turned round. left: it stands in the middle of what is right of this
  const AFAR = 3.7, NEAR = 2.3, stage = { open: false, near: 0, turn: 0, left: 0 };
  let facing = 0; // stage.turn, smoothed
  const panelTo = (k) => lerp(Math.min(512, innerWidth), stage.left, k), floorAt = (k) => lerp(-1.12, -1, k);
  // Where it stands, in pixels: its middle, its feet and the size of a metre. k: 0 beside the menu, 1 in the wardrobe
  function spot(k = 1) {
    const m = innerHeight / (2 * Math.tan(handCam.fov * Math.PI / 360) * lerp(AFAR, NEAR, k));
    return { x: (panelTo(k) + innerWidth) / 2, feet: innerHeight / 2 - floorAt(k) * m, metre: m };
  }
  function poseShowcase(dt) {
    stage.near = calm.matches ? +stage.open : lerp(stage.near, +stage.open, Math.min(1, dt * 8));
    if (!stage.open && stage.turn) { stage.turn = 0; facing = Math.atan2(Math.sin(facing), Math.cos(facing)); } // back the short way
    facing = calm.matches ? stage.turn : lerp(facing, stage.turn, Math.min(1, dt * 12));
    const w = innerWidth, k = stage.near, on = w > 820 || stage.open, far = lerp(AFAR, NEAR, k);
    showcase.root.visible = on;
    gunRig.visible = bladeRig.visible = hookRig.visible = trail.visible = false;
    if (!on) return false;
    const panel = panelTo(k), half = Math.tan(handCam.fov * Math.PI / 360) * far;
    showcase.root.position.set((panel + (w - panel) / 2) / w * 2 * half * handCam.aspect - half * handCam.aspect, floorAt(k), -far);
    showcase.root.rotation.y = Math.PI - lerp(0.35, 0.2, k) + (calm.matches ? 0 : Math.sin(clock * 0.35) * lerp(0.4, 0.06, k)) + facing;
    const j = showcase.joints;
    j.head.rotation.y = calm.matches ? 0 : Math.sin(clock * 0.5 + 1) * 0.2; j.chest.rotation.x = calm.matches ? 0 : Math.sin(clock * 1.6) * 0.014;
    TV.Figures.drift(showcase, 0.6, 0, 0, calm.matches ? 0 : clock, 0.016);
    if (showcase.pose) showcase.pose();
    return true;
  }

  //            x      y      z     rx     ry     rz
  const IDLE   = [0.26, -0.27, -0.5, -0.55, 0.05, 0.38];
  const AWAY   = [-0.2, -0.85, -0.45, -1.2, 0, 1.2];
  const FINISH = [[0.12, 0.1, -0.46, 0.75, 0, 0.12], [0.04, -0.42, -0.5, -2.1, 0, 0.05]]; // straight down
  const GUARD  = [0.16, -0.12, -0.46, -0.3, 0.15, 1.32];
  const SLASH = [
    [[0.44, -0.02, -0.52, -0.5, 0.25, -0.95], [-0.3, -0.24, -0.48, -1.3, -0.2, 2.1]],   // right to left
    [[-0.36, -0.08, -0.52, -0.7, -0.25, 1.3], [0.42, -0.22, -0.48, -1.3, 0.25, -2.05]],  // left to right
  ];
  const mix6 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const setPose = (o, p) => { o.position.set(p[0], p[1], p[2]); o.rotation.set(p[3], p[4], p[5]); };

  // Where the rope leaves the screen: the launcher on the left hand, carried over from the hands camera
  let tmpV, tmpW;
  function ropeStart(x, y, z, right, p) {
    if (!tmpV) { tmpV = new T.Vector3(); tmpW = new T.Vector3(); }
    if (!hookRig.visible) return { x: x - right.x * 0.3 - Math.sin(p.yaw) * 0.4, y: y - 0.35, z: z - right.z * 0.3 - Math.cos(p.yaw) * 0.4 };
    hookTip.getWorldPosition(tmpV).project(handCam);
    cam.updateMatrixWorld();
    tmpW.set(tmpV.x, tmpV.y, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(1.1).add(cam.position);
    return { x: tmpW.x, y: tmpW.y, z: tmpW.z };
  }

  function poseHands(p, dt) {
    const bob = p.grounded && !p.sliding ? Math.min(1, p.flatSpeed / 9.5) : 0;
    const bx = Math.sin(clock * 11) * 0.008 * bob, by = Math.abs(Math.cos(clock * 11)) * 0.009 * bob;
    kick = Math.max(0, kick - dt * 7);
    guardKick = Math.max(0, guardKick - dt * 6);
    lift = lerp(lift, TV.clamp(-p.vel.y * 0.003, -0.04, 0.05), Math.min(1, dt * 10));
    const swap = Math.max(0, p.switchT) / C.weapons.switch;
    const dip = swap * swap * 0.55 + TV.clamp(p.stunT * 2, 0, 1) * 0.16; // lowered while switching or stunned

    // The parry is the newest action until a slash replaces it
    const P = C.parry, parrying = p.parryAge < p.guardEnd + 0.16 && p.parryAge <= p.slashAge;
    const guardW = parrying ? smooth(Math.min(1, p.parryAge / 0.06)) * (1 - smooth(TV.clamp((p.parryAge - p.guardEnd) / 0.16, 0, 1))) : 0;

    gunRig.visible = p.weapon === 0;
    if (gunRig.visible) {
      const rl = p.reloadT > 0 ? Math.sin(Math.PI * (1 - p.reloadT / p.gun.reload)) : 0, long = p.gunKind === 'rifle';
      pistol.visible = !long; rifle.visible = long;
      muzzle = long ? rifle.muzzle : pistol.muzzle;
      if (long) {
        gunRig.position.set(0.2 + bx, -0.2 + by + lift - rl * 0.1 - dip - guardW * 0.4, -0.5 + kick * 0.05);
        gunRig.rotation.set(kick * 0.09 - rl * 0.9 - guardW * 0.5, 0.1, rl * 0.5);
        foreHand.visible = hookW < 0.15;
      } else {
        gunRig.position.set(0.16 + bx, -0.15 + by + lift - rl * 0.05 - dip - guardW * 0.4, -0.36 + kick * 0.04);
        gunRig.rotation.set(kick * 0.38 + rl * 0.5 - guardW * 0.5, 0.2 - rl * 0.3, 0.14 + rl * 0.9);
        slide.position.z = -0.06 + Math.min(1, kick * 1.6) * 0.035;
      }
      muzzle.visible = kick > 0.72;
      muzzle.rotation.z = clock * 40;
    }

    bladeRig.visible = p.weapon === 1 || guardW > 0.01;
    let pose = p.weapon === 1 ? IDLE : AWAY;
    let swinging = false;
    if (guardW > 0) {
      pose = mix6(pose, GUARD, guardW);
      pose[5] += Math.sin(clock * 70) * guardKick * 0.08;
    } else if (p.weapon === 1 && p.slashAge < (p.slash === 2 ? C.finisher.length : C.sword.slash)) {
      const heavy = p.slash === 2, [from, to] = heavy ? FINISH : SLASH[p.slash], s = p.slashAge;
      const [up, over, rest, end] = heavy ? [0.1, 0.17, 0.3, C.finisher.length] : [0.045, 0.13, 0.19, C.sword.slash];
      if (s < up) pose = mix6(IDLE, from, smooth(s / up));
      else if (s < over) { pose = mix6(from, to, easeOut((s - up) / (over - up))); swinging = true; }
      else if (s < rest) pose = to;
      else pose = mix6(to, IDLE, smooth((s - rest) / (end - rest)));
    }
    if (bladeRig.visible) {
      setPose(bladeRig, pose);
      bladeRig.position.x -= bx; bladeRig.position.y += by + lift - (p.weapon === 1 ? dip : 0);
    }
    updateTrail(swinging);

    // Left hand: up and pointing at the anchor while the grapple is attached
    hookW = lerp(hookW, p.grapple && !p.dead ? 1 : 0, Math.min(1, dt * (p.grapple ? 16 : 7)));
    hookPunch = Math.max(0, hookPunch - dt * 5);
    hookRig.visible = hookW > 0.02;
    if (hookRig.visible) {
      const e = smooth(hookW);
      hookRig.position.set(-0.2 - bx, lerp(-0.6, -0.16, e) + by + lift, -0.5 - hookPunch * 0.08);
      hookRig.rotation.set(lerp(-0.6, 0.06, e) + hookPunch * 0.15, 0.08, lerp(-0.5, -0.12, e));
    }
  }

  function updateTrail(on) {
    if (on) {
      bladeRig.updateMatrixWorld(true);
      trailPts.push([bladeRig.localToWorld(new T.Vector3(0, 0.88, 0)), bladeRig.localToWorld(new T.Vector3(0, 1.08, 0))]);
      if (trailPts.length > TRAIL) trailPts.shift();
    } else if (trailPts.length) trailPts.shift();
    const pos = trail.geometry.attributes.position, col = trail.geometry.attributes.color, n = trailPts.length;
    trail.visible = n > 1;
    for (let i = 0; i < n; i++) {
      const [a, b] = trailPts[i], f = (i / Math.max(1, n - 1)) ** 1.5;
      pos.setXYZ(i * 2, a.x, a.y, a.z); pos.setXYZ(i * 2 + 1, b.x, b.y, b.z);
      col.setXYZ(i * 2, 0, 0, 0); col.setXYZ(i * 2 + 1, f, f, f * 1.1);
    }
    trail.geometry.setDrawRange(0, Math.max(0, n - 1) * 6);
    pos.needsUpdate = col.needsUpdate = true;
  }

  // ---------- Particles and bolts ----------
  function burst(x, y, z, color, count, speed, life = 0.45, size = 0.09, fall = 14) {
    for (let i = 0; i < count; i++) {
      if (parts.length >= MAX_PARTS) parts.shift();
      const a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), s = speed * (0.3 + Math.random() * 0.7);
      parts.push({
        x, y, z, vx: Math.cos(a) * r * s, vy: u * s + speed * 0.25, vz: Math.sin(a) * r * s,
        life: life * (0.5 + Math.random() * 0.5), age: 0, size: size * (0.5 + Math.random()), color, fall,
      });
    }
  }

  function syncEffects(match, a, dt) {
    const o = hook, col = new T.Color();
    let n = 0;
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      q.age += dt;
      if (q.age >= q.life) { parts.splice(i, 1); continue; }
      q.vy -= q.fall * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      o.position.set(q.x, q.y, q.z);
      o.rotation.set(q.age * 9, q.age * 7, 0);
      o.scale.setScalar(q.size * (1 - q.age / q.life));
      o.updateMatrix();
      sparks.setMatrixAt(n, o.matrix);
      sparks.setColorAt(n++, col.setRGB(...q.color));
    }
    sparks.count = n;
    sparks.instanceMatrix.needsUpdate = true;
    if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;

    n = 0;
    const p = match.player, sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
    for (const b of match.bullets.list) {
      if (n >= MAX_BOLTS) break;
      let x = lerp(b.prev.x, b.pos.x, a), y = lerp(b.prev.y, b.pos.y, a), z = lerp(b.prev.z, b.pos.z, a);
      const mine = b.owner === 'player';
      if (mine && !b.parried) { // start the tracer at the gun, converge on the true line
        const k = Math.max(0, 1 - b.age * b.speed / 14) * 0.24;
        x += cs * k; z -= sn * k; y -= k * 0.8;
      }
      const w = b.parried ? 0.14 : mine ? 0.04 : 0.12;
      const l = b.parried ? 2.6 : mine ? 2.2 : b.damage > 20 ? 3 : 0.9;
      o.position.set(x, y, z);
      o.lookAt(x + b.dir.x, y + b.dir.y, z + b.dir.z);
      const len = Math.min(l, 0.3 + b.age * b.speed);
      o.scale.set(w, w, len); o.updateMatrix();
      bolts.setMatrixAt(n, o.matrix);
      bolts.setColorAt(n, mine ? col.setRGB(1, 1, 1.1) : col.setRGB(1, 0.5, 0.5));
      o.scale.set(w * 2.6, w * 2.6, len * 1.25); o.updateMatrix();
      glows.setMatrixAt(n, o.matrix);
      glows.setColorAt(n++, mine ? col.setRGB(0.9, 0.95, 1.3) : col.setRGB(2.4, 0.08, 0.14));
    }
    o.rotation.set(0, 0, 0);
    for (const m of [bolts, glows]) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    rope.visible = !!p.grapple;
  }

  function instanced(count, mat) {
    const m = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mat, count);
    m.frustumCulled = false; m.count = 0;
    scene.add(m);
    return m;
  }

  function weather(dt) {
    const quiet = calm.matches;
    nextBolt -= dt;
    if (nextBolt <= 0) { // distant lightning: one soft flash, never a strobe
      nextBolt = TV.rand(8, 20);
      flash = quiet ? 0.2 : 0.8;
      TV.emit('thunder', { delay: TV.rand(0.4, 1.6) });
    }
    flash = Math.max(0, flash - dt * 1.8);
    sky.material.uniforms.flash.value = flash;
    clouds.material.uniforms.flash.value = flash;
    hemi.intensity = baseHemi + flash * (baseHemi < 2 ? 0.6 : 2);
    beacons.forEach((b, i) => { b.intensity = 26 + 18 * Math.sin(clock * 2.2 + i * 1.7); });

    const c = cam.position;
    for (let i = 0; i < ASH; i++) {
      const j = i * 3;
      ashPos[j] += (0.5 + (i % 5) * 0.08) * dt;
      ashPos[j + 1] -= (0.25 + (i % 7) * 0.05) * dt;
      ashPos[j + 2] += Math.sin(clock * 0.5 + i) * 0.15 * dt;
      for (const [k, half] of [[0, 30], [1, 15], [2, 30]]) {
        const rel = ashPos[j + k] - c.getComponent(k);
        if (rel > half) ashPos[j + k] -= half * 2; else if (rel < -half) ashPos[j + k] += half * 2;
      }
    }
    ash.geometry.attributes.position.needsUpdate = true;
  }

  // ---------- Public ----------
  const GRADE = {
    uniforms: { tDiffuse: { value: null }, time: { value: 0 }, hurt: { value: 0 }, cut: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float time, hurt, cut; varying vec2 vUv;
      void main(){
        vec2 d = vUv - .5; float r2 = dot(d, d);
        vec3 c = vec3(texture2D(tDiffuse, vUv - d * r2 * .025).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + d * r2 * .025).b);
        float l = dot(c, vec3(.2126,.7152,.0722));
        c = mix(vec3(l), c, .8);
        c *= mix(.42, 1., smoothstep(.78, .22, length(d * vec2(1., .82))));
        c = mix(c, c * vec3(1.6,.5,.5), hurt * smoothstep(.15,.65,length(d)));
        c = mix(c, vec3(smoothstep(.01, .3, l)) * vec3(1., .94, .95) * .8, cut); // the instant of a kill: stark black and white
        float g = fract(sin(dot(vUv * vec2(1271.,947.) + fract(time) * 91., vec2(12.9898,78.233))) * 43758.5453);
        c += (g - .5) * .03 * (.35 + l);
        gl_FragColor = vec4(max(c, 0.), 1.);
      }`,
  };

  function init(canvas) {
    T = window.THREE; X = window.THREEX;
    TV.Avatars.init();
    renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.5;
    renderer.localClippingEnabled = true; // for bodies cut in two
    scene = new T.Scene();
    scene.fog = new T.Fog(new T.Color(0.035, 0.04, 0.05), 30, 175);
    cam = new T.PerspectiveCamera(60, 1, 0.05, 900);
    const moonDir = new T.Vector3(-0.45, 0.62, -0.55).normalize();
    buildSky(moonDir);
    hemi = new T.HemisphereLight(0x7d8aa6, 0x1c1e24, 2.3);
    scene.add(hemi);
    moon = new T.DirectionalLight(0xb4c3dc, 3.4);
    moon.position.copy(moonDir).multiplyScalar(110);
    moon.castShadow = true;
    moon.shadow.mapSize.set(4096, 4096);
    Object.assign(moon.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 20, far: 230 });
    moon.shadow.normalBias = 0.05;
    scene.add(moon);
    buildWorld();
    buildHands();
    bolts = instanced(MAX_BOLTS, hot(3, 3, 3));
    glows = instanced(MAX_BOLTS, new T.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false, blending: T.AdditiveBlending }));
    sparks = instanced(MAX_PARTS, hot(2, 2, 2));
    rope = new T.Mesh(new T.BoxGeometry(1, 1, 1), hot(0.6, 0.62, 0.7));
    rope.frustumCulled = false;
    scene.add(rope);

    TV.Corpses.init(T, scene, burst);
    warmUp();

    const target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 });
    composer = new X.EffectComposer(renderer, target);
    composer.addPass(new X.RenderPass(scene, cam));
    handPass = new X.RenderPass(hands, handCam);
    handPass.clear = false; handPass.clearDepth = true;
    composer.addPass(handPass);
    bloom = new X.UnrealBloomPass(new T.Vector2(256, 256), 0.6, 0.45, 0.92);
    composer.addPass(bloom);
    grade = new X.ShaderPass(GRADE);
    composer.addPass(grade);
    composer.addPass(new X.OutputPass());
    addEventListener('resize', resize);
    resize();
  }

  // Draw every character and a cut body once, out of sight, so the first kill doesn't stutter
  function warmUp() {
    for (const [i, type] of Object.keys(TV.Looks.FOES).entries()) {
      const v = TV.Avatars.make(type);
      v.root.position.set(i * 3, -20, 0);
      v.root.traverse((o) => { o.frustumCulled = false; });
      TV.Corpses.add(v.root, { melee: true, step: 0, dir: { x: 0, y: 0, z: -1 } }, { x: 0, y: 0, z: 0 });
    }
    warm = 3;
  }

  function resize() {
    const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(r);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(r);
    composer.setSize(w, h);
    cam.aspect = handCam.aspect = w / h;
    cam.updateProjectionMatrix();
    handCam.updateProjectionMatrix();
  }

  function reset() {
    parts.length = 0; trailPts.length = 0;
    shake = kick = roll = landDip = hurtTint = cut = punch = hookW = 0;
    TV.Corpses.clear();
    showMap();
    for (const [id, v] of [...views]) dropView(id, v);
  }

  // Out of the round: look over a team-mate's shoulder
  function follow(b, a) {
    const c = Math.cos(b.pitch * 0.6), d = { x: -Math.sin(b.yaw) * c, y: Math.sin(b.pitch * 0.6), z: -Math.cos(b.yaw) * c };
    const v = views.get(b.id), low = v && v.low ? v.low.w : 0; // down with them when they crouch or slide
    const e = { x: lerp(b.prev.x, b.pos.x, a) - d.z * 0.5, y: lerp(b.prev.y, b.pos.y, a) + 1.75 - low * 0.65, z: lerp(b.prev.z, b.pos.z, a) + d.x * 0.5 };
    const back = { x: -d.x, y: -d.y, z: -d.z }, hit = TV.World.raycast(e, back, 3.8), far = hit ? Math.max(0.2, hit.t - 0.25) : 3.6;
    cam.position.set(e.x + back.x * far, e.y + back.y * far, e.z + back.z * far);
    cam.rotation.set(b.pitch * 0.6, b.yaw, 0, 'YXZ');
  }

  // scale: how fast the match is running, so freeze frames hold the whole scene
  function frame(match, a, dt, live, scale = 1) {
    clock += dt;
    const wdt = dt * scale;
    cut = Math.max(0, cut - dt * 5.5); punch = Math.max(0, punch - dt * 5);
    if (warm > 0 && --warm === 0) { for (const type of Object.keys(TV.Looks.FOES)) addSpare(type, type); TV.Corpses.clear(); }
    const p = match.player, quiet = calm.matches;
    clouds.material.uniforms.time.value = clock;

    if (live) {
      const x = lerp(p.prev.x, p.pos.x, a), z = lerp(p.prev.z, p.pos.z, a);
      let y = lerp(p.prev.y, p.pos.y, a) + lerp(p.prevEye, p.eye, a);
      landDip = Math.max(0, landDip - dt * 1.6);
      if (p.dead) y -= 1.0;
      if (!quiet) y -= landDip * 0.8;
      cam.position.set(x, y, z);
      const right = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) };
      const side = p.vel.x * right.x + p.vel.z * right.z;
      let want = p.dead ? 0.5 : -TV.clamp(side * 0.0022, -0.05, 0.05) + (p.sliding ? 0.045 : 0);
      if (p.wallRun) want = -(p.wallRun.nx * right.x + p.wallRun.nz * right.z) * 0.14; // lean away from the wall
      roll = lerp(roll, quiet ? 0 : want, Math.min(1, dt * 9));
      shake = Math.max(0, shake - dt * 3.2);
      const sh = quiet ? 0 : shake * shake * 0.035;
      cam.rotation.set(p.pitch + Math.sin(clock * 71) * sh, p.yaw + Math.sin(clock * 83) * sh, roll, 'YXZ');
      const wantFov = TV.settings.fov + (quiet ? 0 : TV.clamp((p.speed - 10) * 0.6, 0, 13));
      fovNow = lerp(fovNow, wantFov, Math.min(1, dt * 8));
      if (match.watch) follow(match.watch.bot, a);
      if (p.grapple) beam(rope, ropeStart(x, y, z, right, p), p.grapple, 0.018);
    } else { // slow fly-round behind the menu
      if (!quiet) orbit += dt * 0.04;
      cam.position.set(Math.sin(orbit + 0.6) * view[0], view[1], Math.cos(orbit + 0.6) * view[0]);
      cam.lookAt(0, view[2], 0);
      cam.rotateY(innerWidth > 820 ? 0.22 : 0);
      fovNow = 80;
    }
    // The setting is horizontal at 16:9; Three.js wants vertical.
    const zoom = quiet || !live ? 0 : punch * punch * 7;
    cam.fov = 2 * Math.atan(Math.tan((fovNow - zoom) * Math.PI / 360) / (16 / 9)) * 180 / Math.PI;
    cam.updateProjectionMatrix();
    sky.position.copy(cam.position);
    clouds.position.x = cam.position.x * 0.5; clouds.position.z = cam.position.z * 0.5;

    weather(dt);
    syncBots(match, a, wdt);
    syncEffects(match, a, wdt);
    TV.Corpses.tick(wdt);
    if (!live) rope.visible = false;
    const showHands = live && !p.dead;
    if (showHands) { showcase.root.visible = false; poseHands(p, dt); }
    handPass.enabled = showHands || (!live && poseShowcase(dt));
    hurtTint = Math.max(0, hurtTint - dt * 2.5);
    grade.uniforms.time.value = clock;
    grade.uniforms.hurt.value = hurtTint;
    grade.uniforms.cut.value = quiet ? 0 : cut;
    composer.render(dt);
  }

  // Screen position of a world point; used by the HUD for threat markers.
  function project(x, y, z) {
    const v = new T.Vector3(x, y, z).applyMatrix4(cam.matrixWorldInverse);
    const behind = v.z > 0, dx = v.x, dy = v.y;
    v.applyMatrix4(cam.projectionMatrix);
    return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, on: !behind && Math.abs(v.x) < 1 && Math.abs(v.y) < 1, angle: Math.atan2(-dy, dx) };
  }

  const ASHEN = [0.05, 0.05, 0.06], EMBER = [2.6, 0.12, 0.16], WHITE = [1.4, 1.4, 1.5];
  const jolt = (n) => { shake = Math.min(1.2, Math.max(shake, n)); };
  TV.on('shot', (e) => { if (e.player) { kick = 1; jolt(0.25); } });
  TV.on('parry', (e) => {
    jolt(e.perfect ? 1 : 0.6);
    if (e.perfect) { cut = 0.5; punch = 0.7; }
    guardKick = 1;
    burst(e.x, e.y, e.z, WHITE, e.perfect ? 40 : 18, e.perfect ? 14 : 9, 0.35, 0.06);
    burst(e.x, e.y, e.z, EMBER, e.perfect ? 22 : 8, 8, 0.5, 0.05);
  });
  TV.on('hit', (e) => {
    burst(e.x, e.y, e.z, EMBER, e.kill ? 14 : 7, 7, 0.4, 0.07);
    if (e.kill) {
      const p = e.bot.pos;
      jolt(e.finisher ? 1 : 0.45);
      if (e.melee) { cut = e.finisher ? 0.95 : 0.6; punch = e.finisher ? 1.4 : 0.8; }
      burst(p.x, p.y + 1, p.z, ASHEN, 16, 5, 0.9, 0.16, 4);
      burst(p.x, p.y + 1, p.z, EMBER, e.melee ? 44 : 20, e.melee ? 13 : 9, 0.6, 0.07);
      fall(e);
    } else if (e.finisher) { cut = 0.7; punch = 1.2; jolt(1); }
  });

  // Someone else's kill, online
  TV.on('cutdown', (e) => {
    burst(e.x, e.y, e.z, EMBER, e.melee ? 40 : 20, e.melee ? 12 : 9, 0.6, 0.07);
    fall(e);
  });
  TV.on('newMap', reset);

  // Hand the character over to become a body
  function fall(e) {
    const v = views.get(e.bot.id);
    if (!v) return;
    views.delete(e.bot.id);
    for (const m of [v.rope, v.laser]) if (m) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
    v.root.remove(v.flare); v.flare.material.dispose();
    v.eyes.removeFromParent();
    TV.Figures.look(v, 'hurt');
    scene.remove(v.root);
    if (v.weapons) for (const w of v.weapons) if (!w.visible) w.removeFromParent();
    TV.Corpses.add(v.root, e, e.bot.vel);
    for (const m of v.owned) m.dispose();
  }

  TV.on('graze', (e) => burst(e.x, e.y, e.z, EMBER, 5, 6, 0.3, 0.05));
  TV.on('deflect', (e) => { burst(e.x, e.y, e.z, WHITE, 14, 10, 0.3, 0.05); });
  TV.on('clash', (e) => { jolt(0.8); guardKick = 1; burst(e.x, e.y, e.z, WHITE, 26, 12, 0.35, 0.05); burst(e.x, e.y, e.z, EMBER, 10, 8, 0.4, 0.05); });
  TV.on('rage', (e) => { jolt(1); burst(e.x, e.y + 1, e.z, EMBER, 70, 15, 0.9, 0.09, 2); });
  TV.on('staggered', (e) => { const p = e.bot.pos; burst(p.x, p.y + 1.4, p.z, WHITE, 30, 10, 0.5, 0.06); });
  TV.on('round', () => { TV.Corpses.clear(); hurtTint = 0; });
  TV.on('block', (e) => burst(e.x, e.y, e.z, WHITE, 8, 7, 0.25, 0.04));
  TV.on('impact', (e) => burst(e.x, e.y, e.z, e.owner === 'bot' ? EMBER : [0.5, 0.5, 0.55], 5, 4, 0.35, 0.06));
  TV.on('botLand', (e) => burst(e.x, e.y + 0.1, e.z, [0.12, 0.12, 0.13], 18, 7, 0.6, 0.12));
  TV.on('hurt', (e) => { jolt(0.5 + e.damage * 0.015); hurtTint = Math.min(1, hurtTint + 0.6); });
  TV.on('dash', () => jolt(0.3));
  TV.on('grapple', () => { hookPunch = 1; });
  TV.on('land', (e) => { landDip = Math.min(0.28, e.force * 0.012); });

  TV.Render = { init, reset, frame, spare, project, stage, spot, setStyle, setLook: (l) => setLook(TV.Looks.clean(l)), debug: () => ({ renderer, scene, hemi, moon, bloom, gunRig, bladeRig, cam, handCam }) };
})();

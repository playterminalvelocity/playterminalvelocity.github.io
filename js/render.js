// Three.js view of a match. Reads simulation state, never changes it.
// Look: a storm at night above the clouds. Cold light, weathered concrete, red signal lights.
(() => {
  const C = TV.C;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const mix6 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

  let T, X, renderer, composer, handPass, bloom, grade, scene, cam, hands, handCam, hemi, moon, moonDir, sky, clouds, ash, ashPos;
  let rope, bolts, glows, sparks, muzzle, gunRig, slide, hookRig, hookTip, trail, hook;
  let swordRig, bladeRig, armRig, fist; // the blade, and the arm that holds it
  const mine = { metal: null, edge: null, tone: [1, 1, 1], steel: {} }; // what it is made of, see whiten(). steel: the metal of each blade
  let skinMat, sleeveMat, fineHand, fineSkin, fineSleeve, pistol, rifle, foreHand, showcase, worldMats, lampBulbs, look, held; // held: the weapons in your own hands
  const places = {}; // one group of scenery per map
  // How a map is lit, unless it says otherwise in its `mood`. The storm: hemi, sky and ground are the light from all round, moon,
  // light and from the moonlight, then the colours overhead, half way down and along the horizon, which is the fog as well.
  // winter: falling snow in place of ash, and no lightning
  const NIGHT = {
    hemi: 2.3, sky: 0x7d8aa6, ground: 0x1c1e24, moon: 3.4, light: 0xb4c3dc, from: [-0.45, 0.62, -0.55], fog: [30, 175], view: [50, 22, 3],
    zen: [0.002, 0.0025, 0.004], mid: [0.011, 0.013, 0.019], hor: [0.035, 0.04, 0.05], stars: 0, winter: false,
  };
  let mapNow = null, mood = NIGHT, steady = {}; // steady: the colours of lamps that can fail, at full power
  const beacons = [], roomLights = [];
  const views = new Map();
  const parts = [];
  const MAX_PARTS = 700, MAX_BOLTS = 160, TRAIL = 18, ASH = 700;
  let shake = 0, kick = 0, roll = 0, landDip = 0, lift = 0, fovNow = 100, orbit = 0, clock = 0, guardKick = 0, hookW = 0, hookPunch = 0;
  let flash = 0, nextBolt = 5, hurtTint = 0, cut = 0, punch = 0, warm = 0, samples = null, lost = false;
  let slack = 0, daze = 0, met = null; // destabilized: how limp your arm is and how much colour is gone. met: where blades just met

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
  function windows(cols, rows, lit, warm) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d'), w = 256 / cols, h = 256 / rows;
    g.fillStyle = '#07080a'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const on = Math.random() < lit, k = 0.35 + Math.random() * 0.65;
      g.fillStyle = on ? (warm ? (Math.random() < 0.7 ? `rgba(255,186,108,${k * 0.85})` : `rgba(170,190,225,${k * 0.7})`) : Math.random() < 0.16 ? `rgba(255,60,80,${k})` : `rgba(150,170,205,${k * 0.6})`) : '#0c0d11';
      g.fillRect((x + 0.2) * w, (y + 0.2) * h, w * 0.6, h * 0.55);
    }
    return canvasTex(c);
  }
  // Sand and earth: grain without joints. ripple: how much the wind or the water has combed it
  function grit(base, ripple = 0) {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    const soft = (x, y, r, col) => { for (const a of [-512, 0, 512]) for (const b of [-512, 0, 512]) { if (x + a + r < 0 || x + a - r > 512 || y + b + r < 0 || y + b - r > 512) continue; const q = g.createRadialGradient(x + a, y + b, 0, x + a, y + b, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x + a - r, y + b - r, r * 2, r * 2); } };
    for (let i = 0; i < 60; i++) soft(Math.random() * 512, Math.random() * 512, 30 + Math.random() * 90, i % 2 ? 'rgba(0,0,0,.13)' : 'rgba(255,255,255,.035)');
    if (ripple) for (let y = 0; y < 512; y += 16) { g.strokeStyle = `rgba(0,0,0,${ripple})`; g.lineWidth = 5; g.beginPath(); for (let x = 0; x <= 512; x += 8) g.lineTo(x, y + Math.sin(x / 512 * 12.566 + y * 0.05) * 5 + Math.sin(x / 512 * 37.7 + y) * 2); g.stroke(); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.16)'; const s = 1 + Math.random() * 1.8; g.fillRect(Math.random() * 512, Math.random() * 512, s, s); }
    return canvasTex(c);
  }
  // Rock in layers, none of them straight or alike, with cracks across
  function strata(base) {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512;) {
      const h = 10 + Math.random() * 46, a = Math.random() * 6.28, line = (x) => Math.sin(x / 512 * 6.283 + a) * 7 + Math.sin(x / 512 * 18.85 + a * 3) * 3 + Math.sin(x / 512 * 56.5 + a * 5) * 1.5;
      g.fillStyle = Math.random() < 0.55 ? `rgba(0,0,0,${0.06 + Math.random() * 0.26})` : `rgba(255,225,205,${Math.random() * 0.07})`;
      g.beginPath(); for (let x = 0; x <= 512; x += 8) g.lineTo(x, y + line(x)); for (let x = 512; x >= 0; x -= 8) g.lineTo(x, y + h + line(x) * 0.7); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1 + Math.random() * 1.6; g.beginPath(); for (let x = 0; x <= 512; x += 8) g.lineTo(x, y + line(x)); g.stroke();
      y += h;
    }
    g.lineWidth = 1.3;
    for (let i = 0; i < 26; i++) { let x = Math.random() * 512, y = Math.random() * 512; g.strokeStyle = 'rgba(0,0,0,.36)'; g.beginPath(); g.moveTo(x, y); for (let n = 0; n < 6; n++) g.lineTo(x += Math.random() * 16 - 8, y += 7 + Math.random() * 14); g.stroke(); }
    for (let i = 0; i < 7000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,240,230,.045)' : 'rgba(0,0,0,.13)'; const s = 1 + Math.random() * 3; g.fillRect(Math.random() * 512, Math.random() * 512, s, s); }
    return canvasTex(c);
  }
  // Bricks, 4 m of wall to a picture
  function bricks(base, gap) {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d'), H = 16, L = 512 / 12; g.fillStyle = gap; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 32; y++) for (let x = -1; x < 12; x++) { const X = (x + (y % 2) / 2) * L; g.fillStyle = base; g.fillRect(X + 1, y * H + 1, L - 2, H - 2); g.fillStyle = `rgba(${Math.random() < 0.6 ? '0,0,0' : '255,235,225'},${Math.random() * 0.12})`; g.fillRect(X + 1, y * H + 1, L - 2, H - 2); }
    for (let i = 0; i < 22; i++) { const x = Math.random() * 512, l = 60 + Math.random() * 300, q = g.createLinearGradient(0, 0, 0, l); q.addColorStop(0, 'rgba(0,0,0,.3)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x, 0, 4 + Math.random() * 16, l); }
    return canvasTex(c);
  }
  // Painted scenery: a dead wood under a big moon, 4 m to a picture, cracked where the heat got at it
  function backdrop(W = 512, stretch = null) {
    const c = document.createElement('canvas'); c.width = W; c.height = 512;
    const g = c.getContext('2d'), k = W / 512, sky = g.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, '#1b1a30'); sky.addColorStop(0.65, '#5b3a4c'); sky.addColorStop(1, '#8a5a4a'); g.fillStyle = sky; g.fillRect(0, 0, W, 512);
    g.fillStyle = '#b8a88c'; g.beginPath(); g.arc(330, 170, 62, 0, 7); g.fill(); g.fillStyle = 'rgba(70,50,60,.35)'; for (const [x, y, r] of [[310, 150, 16], [352, 186, 22], [340, 140, 9]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    for (const [tone, n, low] of [['#3a2838', Math.round(9 * k), 410], ['#1a121d', Math.round(7 * k), 460], ['#0a070c', Math.round(5 * k), 512]]) {
      g.strokeStyle = g.fillStyle = tone; g.fillRect(0, low, W, 512 - low);
      for (let i = 0; i < n; i++) {
        const grow = (x, y, a, l, w) => { if (w < 1) return; const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); for (const s of [-1, 1]) grow(X, Y, a + s * (0.25 + Math.random() * 0.5), l * (0.62 + Math.random() * 0.2), w * 0.62); };
        grow((i + 0.2 + Math.random() * 0.6) / n * W, low + 6, -1.57 + Math.random() * 0.2 - 0.1, 70 + Math.random() * 60, 7 + (low - 400) / 14);
      }
    }
    for (let i = 0; i < 16 * k; i++) { const x = Math.random() * W, y = Math.random() * 512, r = 14 + Math.random() * 60, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(6,4,3,.75)'); q.addColorStop(0.6, 'rgba(12,7,4,.4)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
    const t = canvasTex(c); if (stretch) { t.repeat.set(4 / stretch[0], 4 / stretch[1]); t.offset.set(0.5, -stretch[2] / stretch[1]); } // as wide and high as this, in metres, from this height up
    return t;
  }
  // Tent canvas: wide stripes, faded and dirty towards the bottom
  function canvas() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.fillStyle = '#8b8171'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#5b1219'; for (const x of [0, 128]) g.fillRect(x, 0, 64, 256);
    for (let x = 0; x < 256; x += 64) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, 0, 2, 256); }
    for (let i = 0; i < 26; i++) { const x = Math.random() * 256, l = 60 + Math.random() * 190, q = g.createLinearGradient(0, 256 - l, 0, 256); q.addColorStop(0, 'rgba(14,10,8,0)'); q.addColorStop(1, 'rgba(14,10,8,.32)'); g.fillStyle = q; g.fillRect(x, 256 - l, 6 + Math.random() * 26, l); }
    for (let i = 0; i < 1600; i++) { g.fillStyle = Math.random() < 0.4 ? 'rgba(255,240,220,.05)' : 'rgba(0,0,0,.12)'; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 4); }
    return canvasTex(c);
  }
  // Old mirrors. They reflect nothing in particular: a dark room, streaks of light, cracks
  function mirrors() {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, '#2c313c'); sky.addColorStop(0.55, '#59606e'); sky.addColorStop(1, '#1d2028'); g.fillStyle = sky; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 7; i++) { const x = Math.random() * 512, w = 12 + Math.random() * 50; g.fillStyle = `rgba(200,212,235,${0.05 + Math.random() * 0.13})`; for (const o of [-512, 0, 512]) { g.beginPath(); g.moveTo(x + o, 512); g.lineTo(x + o + w, 512); g.lineTo(x + o + w + 190, 0); g.lineTo(x + o + 190, 0); g.fill(); } }
    for (let n = 0; n < 3; n++) { const x = 60 + Math.random() * 390, y = 60 + Math.random() * 390; for (let i = 0; i < 9; i++) { let a = i / 9 * 6.28 + Math.random() * 0.5, X = x, Y = y; g.strokeStyle = 'rgba(8,9,12,.75)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(X, Y); for (let k = 0; k < 4; k++) { a += Math.random() * 0.5 - 0.25; X += Math.cos(a) * 26; Y += Math.sin(a) * 26; g.lineTo(X, Y); } g.stroke(); } }
    for (const x of [0, 256]) { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x, 0, 4, 512); }
    return canvasTex(c);
  }
  // Light lying on wet ground, soft at the edges
  function pools(list, mat) {
    const geo = new T.BufferGeometry(), p = [], u = [], idx = [];
    for (const b of list) { const k = p.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(b.x + i * b.w, b.y, b.z + j * b.d); u.push((i + 1) / 2, (j + 1) / 2); } idx.push(k, k + 2, k + 1, k, k + 3, k + 2); }
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); geo.setIndex(idx);
    const m = new T.Mesh(geo, mat); m.renderOrder = 1;
    return m;
  }
  function blur() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 8; i++) q.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 2})`); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }
  // Boulders: a ball of 80 faces, dented at every corner. They fill the box they are given
  function boulders(list, mat) {
    const ico = new T.IcosahedronGeometry(1, 1).attributes.position, p = [], nor = [], uv = [], q = new T.Quaternion(), e = new T.Euler(), v = [0, 1, 2].map(() => new T.Vector3()), n = new T.Vector3(), s = new T.Vector3();
    const dent = (x, y, z, i) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + i * 19.19) * 43758.5453; return 0.8 + (h - Math.floor(h)) * 0.42; };
    list.forEach((b, i) => {
      q.setFromEuler(e.set(b.rx || 0, b.ry || 0, b.rz || 0));
      for (let k = 0; k < ico.count; k += 3) {
        for (let a = 0; a < 3; a++) { v[a].fromBufferAttribute(ico, k + a); const r = dent(...['x', 'y', 'z'].map((w) => Math.round(v[a][w] * 100) / 100), i); v[a].multiplyScalar(r); for (const [w, h] of [['x', b.w], ['y', b.h], ['z', b.d]]) v[a][w] = TV.clamp(v[a][w] * 1.25, -1, 1) * h * 0.54; v[a].applyQuaternion(q); }
        n.subVectors(v[1], v[0]).cross(s.subVectors(v[2], v[0])).normalize();
        for (const w of v) { p.push(w.x + b.x, w.y + b.y, w.z + b.z); nor.push(n.x, n.y, n.z); uv.push((Math.abs(n.x) > Math.abs(n.z) ? w.z + b.z : w.x + b.x) / 6, (w.y + b.y) / 6); }
      }
    });
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true;
    return m;
  }
  // Shelves of machines with small lights on them. Two pictures: what the moon shows, and what glows by itself
  function racks() {
    const [a, b] = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = 512; return c; }), g = a.getContext('2d'), l = b.getContext('2d');
    g.fillStyle = '#17191d'; g.fillRect(0, 0, 512, 512); l.fillStyle = '#000'; l.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 128) {
      for (let y = 4; y < 508; y += 18) {
        const k = Math.random();
        g.fillStyle = k < 0.12 ? '#08090b' : `rgb(${26 + k * 14},${28 + k * 14},${33 + k * 16})`; g.fillRect(x + 7, y, 114, 15);
        g.fillStyle = 'rgba(0,0,0,.5)'; for (let i = 0; i < 12; i++) g.fillRect(x + 46 + i * 6, y + 4, 3, 7);
        if (k < 0.12) continue;
        for (let i = 0; i < 4; i++) if (Math.random() < 0.55) { l.fillStyle = Math.random() < 0.2 ? '#ff2a3c' : Math.random() < 0.22 ? '#8a4dff' : '#9fc4ff'; l.fillRect(x + 12 + i * 7, y + 5, 3, 3); }
      }
      g.fillStyle = '#060708'; g.fillRect(x, 0, 5, 512); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x + 5, 0, 1, 512);
    }
    return { map: canvasTex(a), emissiveMap: canvasTex(b) };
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
  const asBox = (b) => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: (b.z0 + b.z1) / 2, w: b.x1 - b.x0, h: b.y1 - b.y0, d: b.z1 - b.z0, kind: b.kind, part: b.part });

  const hot = (r, g, b) => { const m = new T.MeshBasicMaterial(); m.color.setRGB(r, g, b); return m; };

  function buildWorld() {
    const lam = (base, metal) => new T.MeshLambertMaterial({ map: grime(base, metal) });
    const skin = (map, o) => new T.MeshLambertMaterial({ map, ...o }), flat = (color, o) => new T.MeshLambertMaterial({ color, ...o });
    worldMats = {
      deck: lam('#3d4147'), bridge: lam('#33363b', true), tower: lam('#484b51'),
      block: lam('#55575d'), gantry: lam('#2c2e33', true), pylon: lam('#24262a', true),
    };
    worldMats.strip = hot(2.4, 0.09, 0.14);
    const glowing = blur();
    Object.assign(worldMats, {
      tile: skin(tiled('#53555c', 4, '#1b1c20', 0.09)), ceramic: skin(tiled('#666a72', 12, '#24262b', 0.05)), plaster: lam('#4a4b52'), stone: lam('#504f52'), marble: lam('#7a7880'),
      concrete: lam('#46484d'), asphalt: lam('#25272b'), ballast: skin(tiled('#26262a', 20, '#121214', 0.4)), rubble: lam('#3c3b3d'),
      dark: lam('#1e1f24', true), steel: lam('#3a3d44', true), brass: lam('#5b4a30', true), rubber: flat(0x0c0c0f), void: new T.MeshBasicMaterial({ color: 0x000000 }),
      wood: skin(slats('#33271f', 8, false, 0.35)), plank: skin(slats('#6d625d', 9, false, 0.45)), shutter: skin(slats('#4b4d54', 22, false, 0.4)), escalator: skin(slats('#30323a', 40, true, 0.55)),
      train: skin(slats('#474b55', 10, false, 0.22)), container: skin(slats('#5a1a20', 14, true, 0.35)), container2: skin(slats('#2c343d', 14, true, 0.35)), cloth: flat(0x5c0d18, { side: T.DoubleSide }),
      glass: new T.MeshLambertMaterial({ color: 0x8fa3c4, transparent: true, opacity: 0.1, depthWrite: false }), water: new T.MeshPhongMaterial({ color: 0x050608, specular: 0x8896b4, shininess: 90 }),
      paint: flat(0x9a9890), wax: flat(0xb8ac98), red: worldMats.strip, violet: hot(1.0, 0.24, 2.3), cold: hot(0.95, 1.12, 1.6), dim: hot(0.13, 0.15, 0.19), flame: hot(4.2, 1.7, 0.5),
      paneR: hot(0.62, 0.035, 0.06), paneV: hot(0.2, 0.05, 0.5), paneD: hot(0.05, 0.07, 0.14), windows: new T.MeshBasicMaterial({ map: windows(16, 8, 0.25) }), city: new T.MeshBasicMaterial({ map: windows(5, 5, 0.3), color: 0x9a9fb0 }),
      // Ships, sand and rock
      hull: skin(slats('#3a3e45', 3, false, 0.3)), hullred: skin(slats('#5c1f1d', 3, false, 0.3)), hullpale: lam('#6b6a66', true), rust: lam('#5a3a2e', true), sand: skin(grit('#55575c', 0.1), { vertexColors: true }),
      rock: skin(strata('#5b4844')), dust: skin(grit('#5a4a45')), plane: skin(tiled('#777a80', 5, '#54565b', 0)), cabin: flat(0x26272c), stripe: flat(0x7a1420), seat: flat(0x2b2f42), linen: flat(0x8d8f92), amber: hot(2.3, 1.05, 0.32),
      // The street in the rain. mains and lit go out when the power does, tube flickers; the sheens are neon in wet asphalt
      wet: new T.MeshPhongMaterial({ map: grime('#24262c'), specular: 0x55607c, shininess: 60 }), brick: skin(bricks('#544c55', '#1d1b21')), mains: hot(1.15, 1.25, 1.55), tube: hot(1.15, 1.3, 1.4), lit: new T.MeshBasicMaterial({ map: windows(6, 3, 0.42) }),
      ...Object.fromEntries([['sheenR', 0.9, 0.05, 0.1], ['sheenV', 0.42, 0.1, 0.95], ['sheenC', 0.3, 0.38, 0.6]].map(([k, r, g, b]) => { const m = hot(r, g, b); Object.assign(m, { transparent: true, map: glowing, opacity: 0.3, depthWrite: false, blending: T.AdditiveBlending }); return [k, m]; })),
      // The cold halls, the burnt theatre, the hospital
      server: skin(null, { ...racks(), emissive: 0xffffff, emissiveIntensity: 2.6 }), frost: skin(tiled('#5a616b', 3, '#2a2e35', 0.05)), pipe: lam('#5d646e', true),
      velvet: flat(0x4a0b14), scene: skin(backdrop()), backdrop: skin(backdrop(1350, [22.4, 8.4, 6])), char: skin(slats('#2d2520', 9, false, 0.45)), boards: skin(slats('#5a4030', 14, false, 0.4)), gilt: lam('#6d5630', true), paper: lam('#47262b'),
      clinic: skin(tiled('#66706d', 8, '#39403e', 0.07)), lino: skin(tiled('#4b5452', 4, '#343b39', 0.08)), sheet: flat(0x7f8a88, { side: T.DoubleSide }),
      // The fairground
      paneA: hot(0.95, 0.42, 0.13), tent: skin(canvas(), { side: T.DoubleSide }), velvet2: flat(0x4a0b14, { side: T.DoubleSide }), mirror: new T.MeshPhongMaterial({ map: mirrors(), specular: 0x9aa8c8, shininess: 70 }), turf: skin(grit('#5b5b57'), { vertexColors: true }),
      pine: skin(slats('#1a2422', 5, true, 0.5)), bark: skin(slats('#46352a', 11, true, 0.55)), homes: new T.MeshBasicMaterial({ map: windows(6, 3, 0.3, true) }),
    });
    steady = Object.fromEntries(['mains', 'lit', 'tube'].map((k) => [k, worldMats[k].color.clone()]));
    for (let i = 0; i < 5; i++) { const l = new T.PointLight(0xffffff, 0, 20, 2); scene.add(l); roomLights.push(l); }
    // A red beacon near each corner, pulsing slowly
    const lamp = hot(5, 0.2, 0.3);
    lampBulbs = [];
    for (let i = 0; i < 4; i++) {
      const light = new T.PointLight(0xff2236, 40, 26, 2), bulb = new T.Mesh(new T.BoxGeometry(0.3, 0.3, 0.3), lamp);
      scene.add(light, bulb);
      beacons.push(light); lampBulbs.push(bulb);
    }
    TV.Ground.init(T, scene, worldMats, moonDir); TV.Rush.init(T, scene, worldMats, { merge, boulders, lettering }); TV.Tentacles.init(T, scene, worldMats, { merge, lettering, burst, jolt: rumble });
    showMap();
  }

  // Match the scenery to the map the rules are using
  function showMap() {
    const W = TV.World;
    if (mapNow === W.map) return;
    mapNow = W.map; mood = { ...NIGHT, ...W.mood };
    moonDir.set(...mood.from).normalize();
    if (!places[mapNow]) scene.add((places[mapNow] = buildMap()));
    for (const k in places) places[k].visible = k === mapNow;
    beacons.forEach((b, i) => { const l = W.lamps[i]; b.visible = lampBulbs[i].visible = true; b.position.set(...(l ? l.light : [0, -200, 0])); lampBulbs[i].position.set(...(l ? l.bulb : [0, -200, 0])); });
    TV.Tentacles.show();
    roomLights.forEach((b, i) => { // [x, y, z, colour, strength, reach, and 'mains' or 'tube' if it can fail]. Unused ones stay on at zero, so nothing has to recompile.
      const l = W.lights[i];
      b.intensity = l ? l[4] : 0;
      if (l) { b.position.set(l[0], l[1], l[2]); b.color.setHex(l[3]); b.distance = l[5]; }
    });
    [scene.fog.near, scene.fog.far] = mood.fog; scene.fog.color.setRGB(...mood.hor);
    hemi.color.setHex(mood.sky); hemi.groundColor.setHex(mood.ground); moon.color.setHex(mood.light);
    const s = sky.material.uniforms; for (const k of ['zen', 'mid', 'hor']) s[k].value.setRGB(...mood[k]); s.stars.value = mood.stars;
    clouds.material.uniforms.hor.value.setRGB(...mood.hor);
    ash.visible = !mood.winter && !mood.rain; TV.Winter.flakes.visible = mood.winter; TV.Ground.show(mood); TV.Rush.show(mood); clouds.visible = mood.sea === undefined; ash.material.opacity = 0.55;
    // Bigger maps need a wider moon shadow
    const c = moon.shadow.camera, half = 62 * W.size;
    moon.position.copy(moonDir).setLength(110 * W.size); moon.shadow.normalBias = 0.05 * W.size;
    Object.assign(c, { left: -half, right: half, top: half, bottom: -half, near: 20 * W.size, far: 230 * W.size }); c.updateProjectionMatrix();
    moon.intensity = mood.moon;
  }

  function buildMap() {
    const place = new T.Group(), mats = worldMats, strip = mats.strip, whole = TV.Kraken.stage.map === TV.World.map ? TV.Kraken.stage : TV.World; // as it was built, even if the kraken has had some of it since
    const stripGeo = new T.BoxGeometry(1, 1, 1);
    const groups = new Map(), put = (b, solid) => { const key = `${b.kind}${solid ? '' : '+'}`; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(b); };
    for (const b of whole.boxes) if (b.kind) put(asBox(b), true); // the others have a shape of their own
    if (TV.World.land) place.add(mood.winter ? TV.Winter.build(moonDir, mood.hor, mats) : TV.Ground.build());
    if (!mood.winter && TV.World.props.length) for (const m of TV.Shapes.build(T, TV.World.props, mats)) place.add(m);
    for (const b of whole.decor) put(b, false);
    for (const [key, list] of groups) place.add(key.startsWith('sheen') ? pools(list, mats[list[0].kind]) : key === 'rock+' ? boulders(list, mats.rock) : TV.Tentacles.note(merge(list, mats[list[0].kind], !key.endsWith('+')), list));
    for (const s of whole.signs) { const m = lettering(s); m.userData.whole = true; place.add(TV.Tentacles.note(m, [s])); }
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
  const TONES = { red: [3.1, 0.14, 0.24], violet: [1.5, 0.35, 3.3], cold: [0.62, 0.74, 1.1], amber: [2.3, 1.05, 0.32], dead: [0.1, 0.1, 0.115] };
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

  function buildSky() {
    const tint = (k) => ({ value: new T.Color(...NIGHT[k]) });
    sky = new T.Mesh(new T.SphereGeometry(400, 32, 20), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { moon: { value: moonDir }, flash: { value: 0 }, zen: tint('zen'), mid: tint('mid'), hor: tint('hor'), stars: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 moon, zen, mid, hor; uniform float flash, stars;
        float rnd(vec3 v){ return fract(sin(dot(v, vec3(127.1,311.7,74.7))) * 43758.5453); }
        void main(){
          vec3 n = normalize(d); float h = n.y;
          vec3 c = mix(hor, mid, smoothstep(-.05,.25,h));
          c = mix(c, zen, smoothstep(.2,.85,h));
          if (stars > 0.) {
            vec3 q = n * 95., i = floor(q); float s = rnd(i);
            c += vec3(.75,.85,1.) * stars * smoothstep(.975, 1., s) * smoothstep(.13, .02, length(q - i - .5 + (vec3(rnd(i + 1.), rnd(i + 2.), rnd(i + 3.)) - .5) * .5)) * smoothstep(.08, .5, h);
          }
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
      uniforms: { time: { value: 0 }, flash: { value: 0 }, hor: tint('hor') },
      vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float time, flash; uniform vec3 hor;
        float h(vec2 v){ return fract(sin(dot(v, vec2(127.1,311.7))) * 43758.5453); }
        float n(vec2 v){ vec2 i=floor(v), f=fract(v); f=f*f*(3.-2.*f);
          return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec2 q = p * .02 + vec2(time * .02, time * .008); float a = .5, s = 0.;
          for(int i=0;i<5;i++){ s += a*n(q); q = q*2.03 + 7.; a *= .5; }
          float far = smoothstep(60., 380., length(p));
          vec3 c = mix(vec3(.006,.007,.009), vec3(.05,.055,.065), smoothstep(.3,.75,s));
          c += vec3(.3,.34,.45) * flash * smoothstep(.35,.8,s);
          c = mix(c, hor, far);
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
  let ring, grip, alongQ, alongUp, alongN;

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
    v.walk = v.turns = 0; v.nth = views.size; // so they don't all have theirs worked out in the same picture
    if (!grip) { grip = new T.Vector3(); alongQ = new T.Quaternion(); alongUp = new T.Vector3(0, 1, 0); alongN = new T.Vector3(); }
    v.handL = v.root.getObjectByName('handL'); v.handR = v.root.getObjectByName('handR');
    scene.add(v.root);
    return v;
  }

  // Figures nobody sees, one for everyone who can turn up. As long as they are around, the shaders for their clothes
  // stay ready, so nothing stutters when someone comes into view.
  const spare = new Map();
  function getReady(v, where, eye) {
    if (!composer || lost) return;
    renderer.setRenderTarget(composer.readBuffer); // shaders depend on what is drawn into
    renderer.compile(v.root, eye, where);
    renderer.setRenderTarget(null);
  }
  function addSpare(id, ...who) { const v = TV.Avatars.make(...who); getReady(v, scene, cam); spare.set(id, v); }
  function dropSpare(id) { const v = spare.get(id); for (const m of v.owned) m.dispose(); TV.Vrm.free(v.root); spare.delete(id); }

  // You, as the others see you, for when the camera comes out: while you dance. A figure like any other, made ahead of time and out of
  // sight until then
  const ME = 'me', NOTHING = { type: 'remote', id: ME, k: {}, hurtT: 0, t: 0, shotAge: 9, brokenT: 9, dead: false };
  let self = null, out = 0, room = 0, round = 0; // out: how far the camera has come, 0 to 1. room: how far it can go. round: how far it has gone round you, and which way, see player.js
  function mirror(p) {
    const w = p.wallRun;
    return Object.assign(self || (self = { ...NOTHING }), {
      look, loadout: p.loadout, blade: p.blade, pos: p.pos, prev: p.prev, vel: p.vel, yaw: p.bodyYaw, pitch: p.emote ? 0 : p.viewPitch, h: p.h, grounded: p.grounded, sliding: p.sliding,
      weapon: p.weapon, reloading: p.reloadT > 0, slash: p.slash, slashAge: p.slashAge, parryAge: p.parryAge, guardEnd: p.guardEnd, turn: p.turn, turnAge: p.turnAge, state: p.helpless ? 'stagger' : 'move', rope: null, wall: w ? [w.nx, w.nz] : null, emote: p.emote,
    });
  }
  // Away from you, as far as there is room. Apart from going round, it looks the way you do, so nothing jumps when it returns
  function stepBack(p, dt) {
    const E = C.emote, k = smooth(out), at = cam.position;
    cam.rotation.x = TV.clamp(lerp(cam.rotation.x, E.level, Math.abs(round) * k) - E.tilt * k, -1.55, 1.55); cam.rotation.y += E.front * round * k; cam.rotation.z *= 1 - k;
    const c = Math.cos(cam.rotation.x), back = { x: Math.sin(cam.rotation.y) * c, y: -Math.sin(cam.rotation.x), z: Math.cos(cam.rotation.y) * c };
    const from = { x: at.x, y: at.y - E.drop * k, z: at.z }, far = TV.World.backOff(from, cam.rotation.y, cam.rotation.x, E.away);
    room = far < room || out < 0.1 ? far : lerp(room, far, Math.min(1, dt * 5)); // in at once, and out again gently
    at.set(from.x + back.x * room * k, from.y + back.y * room * k, from.z + back.z * room * k);
  }

  function dropView(id, v) {
    scene.remove(v.root);
    if (v.rope) { scene.remove(v.rope); v.rope.geometry.dispose(); v.rope.material.dispose(); }
    if (v.laser) { scene.remove(v.laser); v.laser.geometry.dispose(); v.laser.material.dispose(); }
    v.flare.material.dispose();
    for (const m of v.owned) m.dispose(); // the rest is shared between bots, apart from what free() looks after
    TV.Vrm.free(v.root);
    views.delete(id);
  }

  // The same moves as "Your blade" further down, as others see them. A katana is held flat across the body and cuts at chest
  // height, with a chop from the shoulder for the finisher and a guard across the chest.
  // [arm raise, arm out to the right, wrist up, blade out to the right, elbow bend, shoulder twist, blade rolled about its length].
  // An arm raise of PI/2 is level. The blade is level when the wrist cancels out the arm.
  const SLASHES = [ // the same two with either blade
    [[1.0, -0.85, -0.9, -0.9, 0.45, 0.45], [0.85, 0.85, -0.7, 0.6, 0.08, -0.4]], // left to right
    [[1.2, 0.95, -0.75, 0.9, 0.4, -0.45], [0.85, -0.95, -1.0, -0.6, 0.08, 0.4]], // and back again
  ];
  const HOLD = {
    katana: {
      carry: [0.8, 0.05, -0.65, -1.15, 0.42, 0], ward: [1.25, -0.7, -1.2, 1.2, 0.5, 0.35, 0],
      cuts: [...SLASHES, [[1.6, 0.35, 0.4, 0, 0.5, -0.3], [0.7, -0.3, -1.05, 0, 0.06, 0.3]]], // and the finisher
      // Turning a bullet: out to the left, a post in front of the right shoulder, and across from it below the chin. The last two with the wide side to whoever is shooting
      turns: [[1.15, -0.8, -0.15, -0.45, 0.6, 0.45, 0], [0.7, 0.8, 0.6, 0.86, 0.79, 0.24, -1.07], [1.48, 0.65, 0.4, -1.15, 0.81, 0.06, 1.2]],
    },
    dagger: { // closer in, with the point ahead. The finisher is a stab, and it guards upright
      carry: [0.72, 0.1, 0.1, -0.35, 0.62, 0], ward: [1.45, -0.3, 0.3, -0.9, 0.55, 0.2, 0],
      cuts: [...SLASHES, [[0.95, 0.5, -0.5, 0, 0.95, -0.5], [1.4, -0.12, -1.3, 0, 0.04, 0.5]]],
      turns: [[1.3, -0.65, 0.1, -0.6, 0.75, 0.35, 0], [0.79, 0.78, 0.56, 0.83, 0.87, 0.37, -1.11], [1.53, 0.1, 1.49, -1.64, 0.79, -0.01, 0.12]],
    },
  };
  // Thrown back by another blade, and with no strength left to lift anything
  const THROWN = [1.15, 1.05, 0.1, 0.9, 0.55, -0.5], LIMP = [0.12, 0.24, -0.75, 0.35, 0.2, 0];
  const DIM = 0.4; // how bright the edge is while a sword is only carried. It lights up to cut, and turns white to guard
  const SEEN = 0.5; // how long a cut lasts to look at. The next one can start sooner, and carries on from wherever the arm is
  function cutPose({ cuts, carry }, step, s) {
    const [from, to] = cuts[step], [up, over, rest, end] = step === 2 ? [0.1, 0.18, 0.3, C.finisher.length] : [0.045, 0.14, 0.26, SEEN];
    if (s < up) return from;
    if (s < over) return mix6(from, to, smooth((s - up) / (over - up)));
    return s < rest ? to : mix6(to, carry, smooth((s - rest) / (end - rest)));
  }
  // Turning a bullet: there at once. The first eases back towards the guard, and after that they stay put for the next one, with
  // the arm giving way a little
  function turnPose({ turns, ward }, n, s) {
    const pose = mix6(turns[n], ward, 0.5 * smooth(TV.clamp((s - (n ? 0.17 : 0.07)) / 0.16, 0, 1)));
    if (n) pose[4] += 0.16 * Math.exp(-s * 18);
    return pose;
  }
  // The rope arm points towards the anchor with a bent elbow, and the hand stays at or below the shoulder
  function ropeArm(b, at, up = 1.35) {
    const dx = b.rope.x - at.x, dy = b.rope.y - at.y - up, dz = b.rope.z - at.z, side = Math.atan2(-dx, -dz) - b.yaw;
    return [1.3 + TV.clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 1.2) * 0.2, TV.clamp(-Math.atan2(Math.sin(side), Math.cos(side)), -0.7, 0.5)];
  }

  // A thin red line round everyone you are up against, so that you can make them out from far away. It is the same at any distance and
  // is drawn behind the body and in front of the world: only the edge of it ever shows, and nothing of it through a wall
  let edging = null, dark = 0; // dark: how far the power is out, on maps where it fails
  function edge(v, on) {
    if (!edging) {
      const E = C.outline, u = { px: { value: new T.Vector2() }, tone: { value: new T.Color().setRGB(...E.color) }, full: { value: E.strength } };
      edging = new T.ShaderMaterial({
        side: T.DoubleSide, depthWrite: false, fog: false, uniforms: u,
        // Every spot of the picture is lit once: the first layer uses up its alpha, and the layers after it add nothing. Otherwise hair, collar and coat add up, the more so the further off somebody is
        blending: T.CustomBlending, blendSrc: T.DstAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.ZeroFactor,
        vertexShader: `uniform vec2 px;
          void main(){
            vec4 p = modelViewMatrix * vec4(position, 1.); vec3 n = normalMatrix * normal;
            gl_Position = projectionMatrix * p; gl_Position.xy += n.xy / max(length(n.xy), 1e-4) * px * clamp(14. / -p.z, 1., 2.2) * gl_Position.w; // wider up close, where the body is bigger too
          }`,
        fragmentShader: 'uniform vec3 tone; uniform float full; void main(){ gl_FragColor = vec4(tone * full, 1.); }',
      });
    }
    if (!v.edges) {
      v.edges = []; if (!on) return;
      const arms = new Set((v.weapons || []).concat([...v.kits.values()].flat())), look = (o) => { // the body and what it wears, without what it holds
        if (arms.has(o) || o === v.flare || o === v.eyes) return;
        for (const q of [...o.children]) look(q);
        if (!o.isMesh || !o.castShadow || o.material.transparent) return;
        const m = new T.Mesh(o.geometry, edging); m.renderOrder = 0.4; m.frustumCulled = o.frustumCulled; v.edges.push([m, o, o.renderOrder]); o.add(m);
      };
      look(v.root);
    }
    for (const [m, o, was] of v.edges) { m.visible = on; o.renderOrder = on ? Math.max(0.5, was) : was; }
    v.edged = on;
  }
  function unedge(v) { for (const [m, o, was] of v.edges || []) { m.removeFromParent(); o.renderOrder = was; } v.edges = null; v.edged = false; }

  // Destabilized: whatever they wear goes blood red, and glows. Then back to its own colours. Someone whose slash was parried
  // is open to a finisher as well, but keeps theirs
  function redden(v, on) {
    if (on) v.dye = v.flash.map((m) => m.color.clone());
    v.flash.forEach((m, i) => { m.color.copy(v.dye[i]); if (on) { m.color.r *= 0.6; m.color.g *= 0.04; m.color.b *= 0.06; } });
    if (!on) v.dye = null;
  }

  // Cloth and feathers are the most work of all, so they follow every picture up close, every second one further away and every
  // fourth behind you, where nobody can tell
  function often(p) {
    const x = p.x - cam.position.x, y = p.y - cam.position.y, z = p.z - cam.position.z, far = Math.hypot(x, y, z), e = cam.matrixWorld.elements;
    return far > 3 && x * e[8] + y * e[9] + z * e[10] > 0 ? 4 : far < 11 ? 1 : 2;
  }

  function syncBots(match, a, dt, live) {
    const me = live ? match.self || mirror(match.player) : null, seen = new Set(me ? [ME] : []), cast = me ? [...(match.cast || []), me] : match.cast || [], next = cast.find((b) => !spare.has(b.id));
    if (next) addSpare(next.id, next.look.skin, next.look); // one at a time
    else if (me && !views.has(ME)) { const v = buildBot(me); v.root.visible = false; views.set(ME, v); }
    for (const id of spare.keys()) if (!TV.Looks.FOES[id] && !cast.some((b) => b.id === id)) dropSpare(id);
    const foes = !live || TV.Replay.on ? null : match.online ? new Set(match.enemies.map((p) => p.bot)) : new Set(match.everyone); // whoever gets a red edge
    if (edging) { const E = C.outline, u = edging.uniforms; u.px.value.set(2 * E.width / innerHeight / cam.aspect, 2 * E.width / innerHeight); u.full.value = E.strength; u.tone.value.setRGB(...E.color).multiplyScalar(1 - dark * E.dark); }
    for (const b of me && views.has(ME) ? [...match.everyone, me] : match.everyone) {
      if (b.dead) continue;
      if (b === me && match.self) views.get(ME).root.visible = true; // in the kill cam you are one of them
      else if (b === me) { const v = views.get(ME); v.root.visible = room * smooth(out) > 0.7; if (!out) { if (v.low) { TV.Stance.rest(v); v.path = []; } continue; } }
      seen.add(b.id);
      let v = views.get(b.id);
      if (!v) views.set(b.id, (v = buildBot(b)));
      v.root.position.set(lerp(b.prev.x, b.pos.x, a), lerp(b.prev.y, b.pos.y, a), lerp(b.prev.z, b.pos.z, a));
      v.root.rotation.set(v.tip || 0, b.yaw, 0);
      const sp = Math.hypot(b.vel.x, b.vel.z);
      const low = TV.Stance.track(v, b, dt); // how far down they are. Only players crouch and slide

      const winding = b.state === 'windup', k = winding ? 1 - b.t / (b.windFor || b.k.windup) : 0;
      const hurt = b.hurtT > 0 ? 0.7 : 0, red = b.destabilized && !hurt ? 0.2 + (calm.matches ? 0 : 0.07 * Math.sin(clock * 9)) : 0;
      if (!!red !== !!v.dye) redden(v, red);
      const edged = !!foes && foes.has(b) && !red && C.outline.strength > 0; // all red already says more
      if (edged !== !!v.edged) edge(v, edged);
      for (const m of v.flash) if (red) m.emissive.setRGB(red, 0, red * 0.04); else m.emissive.setScalar(hurt);
      v.eyes.visible = b.attacking && Math.sin(clock * 40) > -0.3 || b.state === 'lunge' || b.state === 'roar';
      v.flare.visible = winding;
      if (winding) { const s = lerp(2.6, 0.5, k); v.flare.scale.set(s, s, 1); v.flare.material.opacity = 0.3 + k * 0.7; v.flare.material.color.setRGB(3, 0.15, 0.22); }
      if (b.type === 'rival') {
        if (b.state === 'guard') { v.flare.visible = true; v.flare.scale.set(1.1, 1.1, 1); v.flare.material.opacity = 0.3; v.flare.material.color.setRGB(1.1, 1.1, 1.3); }
        if (b.phase === 2 && Math.random() < dt * 14) burst(v.root.position.x, v.root.position.y + 1, v.root.position.z, EMBER, 1, 2.5, 0.7, 0.07, -2);
      }

      // Arms: rotation.x of PI/2 points an arm straight ahead
      let rx = 0.45, rz = 0, lx = 0.5, lz = 0.4, lean = 0, arch = 0, fast = 16, wx = 0, wz = 0, cut = null, swings = false;
      if (b.type === 'remote') {
        const guard = b.parryAge < guardOf(b).end, blade = b.weapon === 1 || guard, H = HOLD[b.loadout.blade];
        if (v.loadout !== b.loadout) TV.Avatars.hold(v, b.loadout);
        const empty = v.low.jig > 0.3; // dancing, with both hands open
        v.weapons[0].visible = !blade && !empty; v.weapons[1].visible = blade && !empty;
        if (guard) { cut = turnedOne(b) ? turnPose(H, b.turn, b.turnAge) : H.ward; lx = 0.7; lz = 0.35; }
        else if (blade && b.slashAge < (b.slash === 2 ? C.finisher.length : SEEN)) cut = cutPose(H, b.slash, b.slashAge);
        if (blade) { [rx, rz, wx, wz] = cut || H.carry; rz = -rz; if (cut) fast = 45; whiten(v.sword, whiteOf(b), 0.5, cut && !guard ? lerp(1, DIM, TV.clamp((b.slashAge - 0.22) * 5, 0, 1)) : DIM); }
        else if (b.reloading) { rx = 0.9; rz = 0.4; lx = 0.9; lz = 0.5; }
        else { rx = Math.PI / 2 + (b.rope ? Math.min(b.pitch, 0.15) : b.pitch) - v.low.nose; rz = 0; } // looking up a rope doesn't drag the gun up too
        swings = blade && !guard && (b.slash === 2 ? b.slashAge > 0.09 && b.slashAge < 0.24 : b.slashAge > 0.03 && b.slashAge < 0.19);
        if (b === me && !match.self) swings = false; // your own is in front of your eyes
        if (b.rope) [lx, lz] = ropeArm(b, v.root.position, 1.35 - low * 0.65);
        if (b.reeling) { cut = null; swings = false; } // the pose is in stance.js
        else if (b.state === 'stagger') { // they can still run, but that is all
          [rx, rz, wx, wz] = LIMP; rz = -rz; cut = null; swings = false; fast = 10; lean = -0.14;
          if (!b.rope) { lx = 0.08; lz = 0.12; }
        }
        v.head.rotation.x = b.state === 'stagger' && !b.reeling ? -0.3 : b.pitch * 0.7 - lean;
      } else if (b.type === 'rival') {
        const second = b.step === 1;
        [rx, rz, lx, lz] = {
          move: [0.95, 0.55, 0.35, 0.25], roar: [0.5, -0.9, 0.5, -0.9], dodge: [0.4, -0.4, 0.3, 0.2], guard: [1.75, 0.95, 1.1, 0.7],
          windup: b.next === 'slash' ? (second ? [1.3, 1.1, 0.4, 0.2] : [1.6, -0.35, 0.4, 0.2]) : b.next === 'zip' ? [0.4, 0, 1.45, 0] : [0.5, 0.1, 1.57, 0],
          burst: [0.5, 0.1, Math.PI / 2 + Math.asin(TV.clamp(b.aim.y, -1, 1)), 0], lunge: second ? [1.5, -1.1, 0.2, 0.1] : [0.6, 0.5, 0.2, 0.1],
          zip: [0.3, -0.3, 1.45, 0], recover: [0.35, 0, 0.25, 0.1],
        }[b.state] || [0.5, 0, 0.3, 0.2];
        whiten(v.sword, b.state === 'guard' ? 1 : 0, 0.5, b.state === 'lunge' || (winding && b.next === 'slash') ? 1 : DIM);
        if (b.state === 'guard') { cut = HOLD.katana.ward; [rx, rz, wx, wz] = cut; rz = -rz; lx = 0.7; lz = 0.35; fast = 45; }
        if (b.rope) [lx, lz] = ropeArm(b, v.root.position);
        if (winding && b.next === 'slash' && !second) wx = 0.5; // blade up by the shoulder
        if ((swings = b.state === 'lunge')) { lean = -0.3; fast = 40; wx = -0.9; }
        if (b.state === 'roar') arch = 0.3; // back from the waist, feet planted
      } else if (b.type === 'duelist') {
        const pose = {
          move: [1.15, 0.75, 0.6, 0.3], windup: [1.6, -0.35, 0.4, 0.2], lunge: [0.7, -0.1, 0.2, 0.1],
          recover: [0.35, 0, 0.25, 0.1],
        }[b.state] || [0.4, 0, 0.3, 0.2];
        [rx, rz, lx, lz] = pose;
        if (winding) wx = 0.5; // blade up by the shoulder
        if ((swings = b.state === 'lunge')) { lean = -0.3; wx = -0.9; }
      } else if (b.attacking) {
        const pitch = Math.asin(TV.clamp(b.aim.y, -1, 1));
        rx = Math.PI / 2 + pitch; rz = -0.12; lx = Math.PI / 2 + pitch - 0.1; lz = 0.5;
      }
      if (v.thrown > 0) { // blades met: the arm flies back, and the steel is still ringing
        v.thrown -= dt;
        if (v.sword) whiten(v.sword, Math.max(0, v.thrown * 6 - 0.8), 0.5, 1);
        if (b.state !== 'stagger' && b.state !== 'guard' && v.thrown > 0.06) { cut = THROWN; [rx, rz, wx, wz] = cut; rz = -rz; lx = 0.35; lz = 0.9; fast = 38; lean = 0.24; swings = false; }
      }
      const ease = Math.min(1, dt * fast);
      TV.Figures.move(v, b, { rx, rz, lx, lz, wx, wz, cut, lean, arch, low, sp, ease, dt, clock });
      if (v.pose && (!v.turns || (v.turns + v.nth) % often(v.root.position) === 0)) v.pose();
      v.turns++;
      v.root.rotation.x = v.tip = lerp(v.root.rotation.x, lean, ease);
      const { gx, gz, lie } = v.low; // sliding on a hillside they lie along it
      if ((v.along = lie * Math.hypot(gx, gz) > 0.01)) v.root.quaternion.premultiply(alongQ.setFromUnitVectors(alongUp, alongN.set(-gx * lie, 1, -gz * lie).normalize()));
      follows(v, swings, dt);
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

  // The light a blade leaves behind when someone else cuts, drawn as a smooth line through where it has just been. It moves
  // along with whoever holds it, or a lunge would drag it out into a sheet
  const LINGER = 0.13, FINE = 4, SMEAR = 600; // how long it stays, steps drawn from one frame to the next, and most of them at once
  let smears = null;
  function buildSmears() {
    const geo = new T.BufferGeometry();
    for (const name of ['position', 'color']) geo.setAttribute(name, new T.BufferAttribute(new Float32Array(SMEAR * 18), 3).setUsage(T.DynamicDrawUsage));
    smears = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, fog: false, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    smears.frustumCulled = false;
    scene.add(smears);
  }
  function follows(v, on, dt) { // on: the blade is cutting right now
    const path = v.path || (v.path = []);
    for (const q of path) q.age += dt;
    while (path.length && path[0].age > LINGER) path.shift();
    if (!on) return;
    const blade = v.weapons ? v.weapons[1] : v.handR.getObjectByName('weapon');
    blade.updateWorldMatrix(true, false);
    path.push({ age: 0, at: blade.userData.span.flatMap((up) => blade.localToWorld(grip.set(0, up, 0)).sub(v.root.position).toArray()) });
  }
  function syncSmears() {
    const pos = smears.geometry.attributes.position, col = smears.geometry.attributes.color;
    let n = 0;
    for (const v of views.values()) {
      const p = v.path || [], tone = v.sword ? v.sword.tone : TV.Avatars.RED, o = v.root.position, top = Math.max(...tone);
      let last = null;
      for (let i = 0; i < p.length - 1; i++) for (let k = i ? 1 : 0; k <= FINE; k++) {
        const t = k / FINE, b = p[i], c = p[i + 1], a = p[i - 1] || b, d = p[i + 2] || c;
        const now = { f: 1.05 / top * Math.max(0, 1 - lerp(b.age, c.age, t) / LINGER) ** 1.5 * smooth((i + t) / (p.length - 1)), at: b.at.map((q, j) => q + ((c.at[j] - a.at[j]) * t + (2 * a.at[j] - 5 * q + 4 * c.at[j] - d.at[j]) * t * t + (3 * q - a.at[j] - 3 * c.at[j] + d.at[j]) * t * t * t) / 2) };
        if (last && n < SMEAR * 6) for (const [e, tip] of [[last, 0], [last, 1], [now, 0], [last, 1], [now, 1], [now, 0]]) {
          pos.setXYZ(n, e.at[tip * 3] + o.x, e.at[tip * 3 + 1] + o.y, e.at[tip * 3 + 2] + o.z);
          col.setXYZ(n++, ...tone.map((q) => q * e.f * tip)); // brightest along the tip, nothing further in
        }
        last = now;
      }
    }
    smears.visible = n > 0 || warm > 0;
    smears.geometry.setDrawRange(0, Math.max(3, n));
    if (n) pos.needsUpdate = col.needsUpdate = true;
  }

  function beam(m, a, b, w) {
    m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    m.lookAt(b.x, b.y, b.z);
    m.scale.set(w, w, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
  }

  // ---------- First-person view ----------
  const limbs = []; // [blocky, sculpted] pairs
  function limb(into, skin, sleeve, hx, hy, hz, rx, ry, left, apart) {
    // A hand at (hx,hy,hz) with a sleeve running back toward the camera. apart: see viewLimb in figures.js
    const parent = new T.Group(), fine = TV.Figures.viewLimb(fineHand, fineSleeve, fineSkin, left, rx, ry, apart);
    fine.position.set(hx, hy, hz);
    into.add(parent, fine);
    limbs.push([parent, fine]);
    const RB = X.RoundedBoxGeometry;
    const hand = new T.Mesh(new RB(0.075, 0.085, 0.1, 2, 0.03), skin);
    hand.position.set(hx, hy, hz);
    parent.add(hand);
    const arm = new T.Mesh(new RB(0.11, 0.11, apart ? 1 : 0.5, 2, 0.04), sleeve);
    arm.position.set(hx, hy, hz);
    arm.rotation.set(rx, ry, 0);
    arm.translateZ(apart ? 0.53 : 0.28);
    parent.add(arm);
    const cuff = new T.Mesh(new RB(0.118, 0.118, 0.05, 2, 0.02), new T.MeshLambertMaterial({ color: 0x08080a }));
    cuff.position.set(hx, hy, hz); cuff.rotation.set(rx, ry, 0); cuff.translateZ(0.05);
    parent.add(cuff);
    return fine;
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

    // The sword and its arm turn separately, so the wrist can bend
    swordRig = new T.Group(); bladeRig = new T.Group(); armRig = new T.Group();
    mine.edge = hot(1, 1, 1);
    held = { pistol: side, rifle: long };
    for (const kind of Object.keys(C.blades)) {
      held[kind] = TV.Avatars.blade([3, 3, 3.4], '', kind); held[kind].getObjectByName('edge').material = mine.edge;
      bladeRig.add(held[kind]);
    }
    fist = limb(armRig, skin, sleeve, 0, 0, 0, 0, 0, false, true).userData.fist;
    bladeRig.add(fist);
    for (const g of [bladeRig, armRig]) { g.scale.setScalar(SIZE); swordRig.add(g); }
    hands.add(swordRig);

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    geo.setAttribute('color', new T.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    const idx = [];
    for (let i = 0; i < TRAIL - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setIndex(idx);
    trail = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    trail.material.color.setRGB(1.3, 1.3, 1.5);
    trail.frustumCulled = false;
    swordRig.add(trail);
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

  // The finishes on the weapons in your hands, those of the other loadout included
  function setPaint(l) {
    for (const w of Object.keys(held)) TV.Weapons.paint(held[w], TV.Looks.finishOf(l, w));
    for (const w of Object.keys(C.blades)) {
      const steel = held[w].children[0];
      if (mine.steel[w]) mine.steel[w].dispose();
      mine.steel[w] = steel.material = steel.material.clone(); // its own, so it can flash
      steel.material.color.setScalar(0.5); // darker than the ones across the room
    }
    takeBlade(TV.Looks.loadoutOf(l).blade);
  }
  // Which blade you have. That can change in the middle of a match
  function takeBlade(blade) {
    for (const w of Object.keys(C.blades)) held[w].visible = w === blade;
    moves = movesWith(blade); mine.metal = mine.steel[blade];
    shown = blend = null;
  }

  // Your hands and blade, and the figure beside the menu
  function setLook(l) {
    look = l;
    if (!hands) return;
    setPaint(l);
    const rgb = TV.Looks.EDGES[l.edge].rgb, plain = TV.Avatars.style === 'blocky';
    const pure = 1 - Math.min(...rgb) / Math.max(...rgb);
    mine.tone = rgb.map((c) => c * (0.32 - pure * 0.17)); // this close to your eyes, a strong colour washes out to pink or grey
    trail.material.color.setRGB(...rgb.map((c) => c * 0.3));
    const old = showcase;
    showcase = TV.Avatars.make(l.skin, l);
    // Hands, skin and sleeves to match. The light is close, so pale skin is toned down.
    const a = showcase.root.userData.arms || TV.Figures.make(l).root.userData.arms, tone = (m, hex) => { const c = m.color.setHex(hex); c.multiplyScalar(0.78 - 0.42 * Math.min(1, Math.max(c.r, c.g, c.b) * 1.6)); };
    tone(fineHand, a.glove === null ? a.skin : a.glove); tone(fineSkin, a.skin); fineSleeve.color.setHex(a.sleeve).multiplyScalar(0.8);
    skinMat.color.setHex(a.skin); sleeveMat.color.setHex(0x151518);
    fist.visible = !plain;
    for (const [blocky, fine] of limbs) { blocky.visible = plain; fine.visible = !plain; fine.children[1].visible = !a.bare; fine.children[2].visible = a.bare; }
    const [gun, sword] = showcase.weapons;
    showcase.root.getObjectByName('handL').add(gun);
    sword.rotation.x = -2.5; sword.rotateY(Math.PI * (TV.Looks.finishOf(l, TV.Looks.loadoutOf(l).blade) ? 0.4 : 0.8)); // turn the glowing edge to the camera, or the side if there is something painted on it
    if (TV.Looks.loadoutOf(l).gun === 'rifle') gun.rotation.set(-2, 0.5, 0.5); else gun.rotation.x = -2.2; // a rifle points outward, or all you see is its edge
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
    gunRig.visible = swordRig.visible = hookRig.visible = false;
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

  // Somebody on a small canvas of its own: head and shoulders for the lobby, or down to the knees for the Locker. Every look is only
  // drawn once. Each: the size, how far they are turned, where the eye is and what it looks at
  const faces = new Map(), SHOTS = { face: [[272, 136], 0.55, [-0.17, 1.72, 2.05], [-0.17, 1.655, 0]], half: [[288, 288], 0.35, [0, 1.5, 6.1], [0, 1.31, 0]] };
  function shoot(l, shot) {
    const [[w, h], turned, from, to] = SHOTS[shot], v = TV.Avatars.make(l.skin, l), place = new T.Scene(), eye = new T.PerspectiveCamera(13, w / h, 0.1, 10), sun = new T.DirectionalLight(0xe6ecf6, 3), was = renderer.getClearColor(new T.Color()), alpha = renderer.getClearAlpha();
    const target = new T.WebGLRenderTarget(w, h, { samples: 4, colorSpace: T.SRGBColorSpace }), px = new Uint8ClampedArray(w * h * 4), out = document.createElement('canvas');
    for (const q of v.weapons || []) q.visible = false;
    TV.Figures.stand(v); v.root.rotation.y = Math.PI + turned;
    for (let i = 0; i < 40; i++) TV.Figures.drift(v, 0.6, 0, 0, i / 60, 1 / 60); // hair and cloth come to rest
    if (v.pose) v.pose();
    sun.position.set(-1, 1.4, 1.6); eye.position.set(...from); eye.lookAt(...to);
    place.add(v.root, new T.HemisphereLight(0x9aa4b6, 0x1a1214, 2.2), sun);
    renderer.setRenderTarget(target); renderer.setClearColor(0x17171b, 1); renderer.clear();
    renderer.render(place, eye);
    renderer.readRenderTargetPixels(target, 0, 0, w, h, px);
    renderer.setRenderTarget(null); renderer.setClearColor(was, alpha); keepShaders();
    target.dispose(); for (const m of v.owned) m.dispose(); TV.Vrm.free(v.root);
    out.width = w; out.height = h;
    for (let y = 0; y < h; y++) out.getContext('2d').putImageData(new ImageData(px.slice(y * w * 4, (y + 1) * w * 4), w, 1), 0, h - 1 - y); // the card counts from the bottom
    return out;
  }
  function portrait(l, shot = 'face') {
    const look = TV.Looks.clean(l), key = shot + JSON.stringify(look), c = document.createElement('canvas');
    if (!faces.has(key) && !lost) { faces.set(key, shoot(look, shot)); if (faces.size > 40) faces.delete(faces.keys().next().value); }
    [c.width, c.height] = SHOTS[shot][0];
    if (faces.has(key)) c.getContext('2d').drawImage(faces.get(key), 0, 0);
    return c;
  }

  // ---------- Your blade ----------
  // Moves are drawn the way they look on a 16:9 screen. Each line is one moment: [seconds, hand across, hand down, metres from
  // the eye, tip across, tip down, then which way the forearm runs: right, up, back]. 0 is the left or top edge of the screen
  // and 1 the right or bottom one. The glowing edge is on top, unless a tenth number says how far to the right it faces. An
  // eleventh is how far it has spun round in the hand by then, in turns.
  const SIZE = 0.75, KEPT = [0.75, 0.88, 0.46, 0.63, 0.5, 0.42, -0.6, 0.65, -0.6], LOOSE = [0.8, 1.04, 0.46, 0.73, 0.86, 0.42, -0.6, 0.65, -0.6]; // the dagger, in your hand and in a weak one

  const HELD = [0.67, 0.75, 0.46, 0.15, 0.7, 0.5, -0.5, 0.6], SLACK = [0.74, 0.92, 0.46, 0.27, 1.02, 0.5, -0.5, 0.6];
  const MOVES = {
    katana: {
      held: [[0, ...HELD], [1, ...HELD]], // flat across the bottom of the screen, where every move starts and ends
      cut0: [ // left to right, dragged by the hand with the tip trailing
        [0, -0.12, 0.5, 0.42, -0.7, 0.42, 0.6, -0.5, 0.6], [0.02, 0, 0.54, 0.42, -0.6, 0.42, 0.6, -0.48, 0.6], [0.035, 0.13, 0.58, 0.43, -0.42, 0.4, 0.62, -0.42, 0.6],
        [0.05, 0.26, 0.6, 0.44, -0.24, 0.37, 0.66, -0.36, 0.6], [0.07, 0.4, 0.63, 0.45, -0.08, 0.34, 0.7, -0.3, 0.6], [0.09, 0.52, 0.67, 0.45, 0.02, 0.35, 0.74, -0.28, 0.58],
        [0.11, 0.63, 0.74, 0.45, 0.18, 0.42, 0.76, -0.28, 0.56], [0.13, 0.82, 0.87, 0.45, 0.4, 0.52, 0.76, -0.3, 0.56], [0.15, 1.08, 1.06, 0.45, 0.58, 0.64, 0.76, -0.3, 0.56], [0.175, 1.45, 1.35, 0.45, 0.9, 0.95, 0.76, -0.3, 0.56],
      ],
      cut1: [ // and back again, right to left
        [0, 1.1, 0.5, 0.42, 1.75, 0.4, 0.4, -0.7, 0.55], [0.015, 0.95, 0.52, 0.42, 1.6, 0.36, 0.32, -0.74, 0.55], [0.032, 0.8, 0.55, 0.43, 1.4, 0.34, 0.2, -0.8, 0.5], [0.05, 0.66, 0.58, 0.44, 1.2, 0.33, 0.08, -0.85, 0.5],
        [0.067, 0.5, 0.64, 0.45, 1.01, 0.33, 0, -0.86, 0.5], [0.083, 0.34, 0.7, 0.45, 0.83, 0.38, -0.05, -0.86, 0.5], [0.1, 0.14, 0.76, 0.45, 0.65, 0.45, -0.12, -0.85, 0.5], [0.117, -0.04, 0.8, 0.45, 0.54, 0.51, -0.2, -0.82, 0.5],
        [0.14, -0.2, 0.82, 0.45, 0.42, 0.53, -0.3, -0.8, 0.5], [0.165, -0.38, 0.84, 0.45, 0.27, 0.57, -0.4, -0.75, 0.5], [0.19, -0.65, 0.9, 0.45, -0.05, 0.68, -0.4, -0.75, 0.5],
      ],
      cut2: [ // the finisher: straight down
        [0, 0.64, 0.5, 0.44, 0.45, -0.3, 0.4, -0.75, 0.5], [0.05, 0.62, 0.36, 0.42, 0.52, -0.8, 0.35, -0.8, 0.45], [0.1, 0.59, 0.34, 0.42, 0.5, -0.7, 0.32, -0.8, 0.45], [0.13, 0.56, 0.5, 0.44, 0.49, 0.02, 0.3, -0.75, 0.55],
        [0.155, 0.53, 0.74, 0.45, 0.49, 0.5, 0.35, -0.6, 0.65], [0.185, 0.52, 0.92, 0.45, 0.5, 0.78, 0.4, -0.5, 0.7], [0.23, 0.52, 0.97, 0.45, 0.5, 0.86, 0.4, -0.5, 0.7], [0.32, 0.53, 0.96, 0.45, 0.48, 0.85, 0.42, -0.5, 0.68], [0.45, ...HELD],
      ],
      // Up across the face, hilt first, with the blade turned back along the forearm. It overshoots, settles and sinks a little
      parry0: [
        [0, 0.6, 0.6, 0.42, 1.0, 1.1, 0.5, -0.6, 0.55], [0.02, 0.47, 0.42, 0.42, 1.05, 0.88, 0.52, -0.58, 0.55], [0.036, 0.37, 0.42, 0.42, 0.93, 0.67, 0.55, -0.55, 0.55], [0.052, 0.29, 0.42, 0.42, 0.78, 0.57, 0.57, -0.52, 0.55],
        [0.075, 0.23, 0.395, 0.42, 0.69, 0.55, 0.6, -0.5, 0.55], [0.1, 0.22, 0.39, 0.42, 0.67, 0.565, 0.6, -0.5, 0.55], [0.13, 0.245, 0.405, 0.42, 0.68, 0.61, 0.6, -0.5, 0.55], [0.165, 0.26, 0.44, 0.42, 0.72, 0.655, 0.59, -0.5, 0.55],
        [0.21, 0.255, 0.475, 0.42, 0.77, 0.675, 0.58, -0.5, 0.55], [0.28, 0.25, 0.485, 0.42, 0.775, 0.67, 0.58, -0.5, 0.55], [0.36, 0.245, 0.5, 0.42, 0.76, 0.655, 0.58, -0.5, 0.55], [0.45, 0.24, 0.53, 0.42, 0.73, 0.645, 0.58, -0.5, 0.55], [1.2, 0.24, 0.54, 0.42, 0.73, 0.65, 0.58, -0.5, 0.55],
      ],
      // Now and then the blade hangs point down in front of you instead, then tips over
      parry1: [
        [0, 0.6, 0.6, 0.42, 1.0, 1.1, 0.5, -0.6, 0.55], [0.02, 0.5, 0.45, 0.42, 0.9, 1.0, 0.4, -0.7, 0.5, 0.6], [0.05, 0.49, 0.43, 0.42, 0.6, 1.25, 0.22, -0.82, 0.45, 1], [0.08, 0.485, 0.41, 0.42, 0.57, 1.3, 0.2, -0.84, 0.45, 1],
        [0.2, 0.48, 0.42, 0.42, 0.58, 1.25, 0.2, -0.84, 0.45, 1], [0.27, 0.45, 0.43, 0.42, 0.64, 1.1, 0.28, -0.78, 0.48, 0.8], [0.34, 0.38, 0.45, 0.42, 0.71, 0.85, 0.42, -0.66, 0.52, 0.4], [0.42, 0.29, 0.5, 0.42, 0.75, 0.69, 0.55, -0.53, 0.55], [1.2, 0.24, 0.54, 0.42, 0.73, 0.65, 0.58, -0.5, 0.55],
      ],
      // One of these for each bullet it turns. The first goes out to the left. The ones after it block instead of cut: the blade lies
      // flat across the view, snaps from one side to another and stays there, clear of what you are aiming at. On the right, high
      // across, and on the left
      turn0: [
        [0, 0.48, 0.86, 0.42, 0.48, 0.76, 0.5, -0.65, 0.55, -0.4], [0.02, 0.44, 0.85, 0.42, 0.38, 0.66, 0.52, -0.62, 0.55, -0.7], [0.042, 0.37, 0.81, 0.42, 0.2, 0.32, 0.56, -0.58, 0.55, -1], [0.062, 0.33, 0.78, 0.42, 0.11, 0.14, 0.58, -0.56, 0.55, -1],
        [0.095, 0.335, 0.79, 0.42, 0.14, 0.2, 0.58, -0.56, 0.55, -1], [0.14, 0.33, 0.77, 0.42, 0.16, 0.26, 0.58, -0.56, 0.55, -1], [0.2, 0.29, 0.66, 0.42, 0.3, 0.6, 0.58, -0.53, 0.55, -0.5], [0.3, 0.25, 0.54, 0.42, 0.72, 0.66, 0.58, -0.5, 0.55],
      ],
      turn1: [
        [0, 0.735, 0.95, 0.4, 0.726, -0.505, 0.35, -0.75, 0.55, -1], [0.05, 0.7, 0.85, 0.4, 0.532, -0.704, 0.35, -0.75, 0.55, -1], [0.08, 0.715, 0.885, 0.385, 0.609, -0.868, 0.35, -0.75, 0.55, -1], [0.12, 0.712, 0.875, 0.39, 0.57, -0.764, 0.35, -0.75, 0.55, -1],
        [0.2, 0.718, 0.885, 0.39, 0.558, -0.712, 0.35, -0.75, 0.55, -1], [0.3, 0.722, 0.9, 0.39, 0.546, -0.695, 0.35, -0.75, 0.55, -1],
      ],
      turn2: [
        [0, 0.8, 0.32, 0.4, -0.032, 0.367, 0.22, -0.88, 0.42, -2], [0.05, 0.795, 0.13, 0.4, -0.098, 0.405, 0.22, -0.88, 0.42, -2], [0.08, 0.805, 0.175, 0.385, -0.165, 0.624, 0.22, -0.88, 0.42, -2], [0.12, 0.803, 0.16, 0.39, -0.123, 0.516, 0.22, -0.88, 0.42, -2],
        [0.2, 0.807, 0.168, 0.39, -0.097, 0.548, 0.22, -0.88, 0.42, -2], [0.3, 0.81, 0.18, 0.39, -0.091, 0.584, 0.22, -0.88, 0.42, -2],
      ],
      turn3: [
        [0, 0.2, 0.95, 0.4, 0.357, -0.5, 0.75, -0.4, 0.53, -1], [0.05, 0.245, 0.85, 0.4, 0.552, -0.648, 0.75, -0.4, 0.53, -1], [0.08, 0.23, 0.885, 0.385, 0.475, -0.831, 0.75, -0.4, 0.53, -1], [0.12, 0.235, 0.875, 0.39, 0.508, -0.721, 0.75, -0.4, 0.53, -1],
        [0.2, 0.23, 0.885, 0.39, 0.518, -0.667, 0.75, -0.4, 0.53, -1], [0.3, 0.225, 0.9, 0.39, 0.528, -0.647, 0.75, -0.4, 0.53, -1],
      ],
      fall0: [[0, 0.335, 0.79, 0.42, 0.14, 0.2, 0.58, -0.56, 0.55, -1], [0.05, 0.36, 0.92, 0.42, 0.2, 0.36, 0.54, -0.6, 0.55, -1], [0.11, 0.42, 1.18, 0.42, 0.32, 0.7, 0.48, -0.64, 0.55, -1], [0.17, 0.47, 1.5, 0.43, 0.42, 1.15, 0.44, -0.68, 0.55, -1]], // and away again, for a gun
      fall1: [[0, 0.718, 0.885, 0.39, 0.558, -0.712, 0.35, -0.75, 0.55, -1], [0.05, 0.725, 0.98, 0.4, 0.675, -0.548, 0.35, -0.75, 0.55, -1], [0.11, 0.74, 1.3, 0.41, 0.857, -0.182, 0.35, -0.75, 0.55, -1], [0.17, 0.75, 2, 0.42, 0.979, 0.469, 0.35, -0.75, 0.55, -1]],
      fall2: [
        [0, 0.805, 0.165, 0.39, -0.098, 0.546, 0.22, -0.88, 0.42, -2], [0.045, 0.82, 0.3, 0.4, 0.048, -0.193, 0.22, -0.88, 0.42, -2], [0.09, 0.83, 0.66, 0.41, 0.427, -0.505, 0.35, -0.75, 0.55, -1.4], [0.13, 0.825, 1.15, 0.42, 0.679, -0.235, 0.35, -0.75, 0.55, -1],
        [0.18, 0.815, 1.95, 0.42, 0.835, 0.337, 0.35, -0.75, 0.55, -1],
      ],
      fall3: [[0, 0.23, 0.885, 0.39, 0.518, -0.667, 0.75, -0.4, 0.53, -1], [0.05, 0.225, 0.98, 0.4, 0.383, -0.537, 0.75, -0.4, 0.53, -1], [0.11, 0.22, 1.3, 0.41, 0.176, -0.205, 0.75, -0.4, 0.53, -1], [0.17, 0.22, 2, 0.42, 0.021, 0.451, 0.75, -0.4, 0.53, -1]],
      drop: [ // nothing came: the guard falls away
        [0, 0.24, 0.53, 0.42, 0.73, 0.645, 0.58, -0.5, 0.55], [0.04, 0.245, 0.62, 0.42, 0.7, 0.625, 0.56, -0.52, 0.55], [0.08, 0.28, 0.73, 0.42, 0.67, 0.61, 0.52, -0.56, 0.55], [0.12, 0.33, 0.84, 0.42, 0.645, 0.62, 0.48, -0.6, 0.55],
        [0.155, 0.41, 0.97, 0.42, 0.625, 0.7, 0.42, -0.65, 0.55], [0.19, 0.49, 1.14, 0.42, 0.6, 0.86, 0.4, -0.7, 0.55], [0.24, 0.55, 1.45, 0.43, 0.6, 1.2, 0.4, -0.7, 0.55],
      ],
      back: [ // and comes up again from below, hilt first
        [0, 0.52, 1.45, 0.46, 0.2, 2.3, 0.35, -0.7, 0.55], [0.08, 0.54, 1.1, 0.46, 0.25, 1.8, 0.35, -0.7, 0.55], [0.15, 0.58, 0.93, 0.46, 0.22, 1.4, 0.4, -0.65, 0.57], [0.2, 0.63, 0.82, 0.46, 0.17, 1.08, 0.45, -0.58, 0.6],
        [0.25, 0.665, 0.755, 0.46, 0.135, 0.8, 0.49, -0.52, 0.6], [0.3, ...HELD], [0.34, ...HELD],
      ],
      // Another blade threw it back the way it came
      thrown0: [
        [0, 0.42, 0.62, 0.45, -0.05, 0.3, 0.7, -0.3, 0.6], [0.025, 0.34, 0.54, 0.42, -0.02, 0, 0.66, -0.36, 0.6], [0.06, 0.28, 0.5, 0.4, 0.06, -0.3, 0.62, -0.42, 0.6], [0.11, 0.29, 0.52, 0.4, 0.1, -0.34, 0.6, -0.44, 0.6],
        [0.17, 0.36, 0.58, 0.42, 0.06, -0.05, 0.58, -0.46, 0.6], [0.25, 0.53, 0.69, 0.45, 0.08, 0.42, 0.53, -0.49, 0.6], [0.33, ...HELD], [0.38, ...HELD],
      ],
      thrown1: [
        [0, 0.52, 0.63, 0.45, 1.02, 0.32, 0.02, -0.86, 0.5], [0.025, 0.62, 0.55, 0.42, 1.06, 0.02, 0.1, -0.84, 0.5], [0.06, 0.71, 0.51, 0.4, 1.02, -0.3, 0.2, -0.8, 0.52], [0.11, 0.72, 0.53, 0.4, 0.9, -0.42, 0.26, -0.76, 0.54],
        [0.17, 0.71, 0.6, 0.42, 0.66, -0.3, 0.34, -0.68, 0.56], [0.25, 0.69, 0.7, 0.45, 0.32, 0.25, 0.44, -0.57, 0.58], [0.33, ...HELD], [0.38, ...HELD],
      ],
      slack: [[0, ...SLACK], [1, ...SLACK]], // staggered or destabilized: it hangs from your hand
      regain: [[0, ...SLACK], [0.08, 0.7, 0.86, 0.46, 0.2, 0.9, 0.5, -0.5, 0.6], [0.2, 0.66, 0.73, 0.46, 0.14, 0.64, 0.5, -0.5, 0.6], [0.3, ...HELD], [0.36, ...HELD]],
      twirl: [ // turned one: a quick spin through the bottom, straight back to the start. Then the same from each of the blocks
        [0, 0.25, 0.48, 0.42, 0.77, 0.67, 0.58, -0.5, 0.55], [0.035, 0.38, 0.44, 0.42, 0.74, 1.0, 0.35, -0.75, 0.5], [0.065, 0.48, 0.45, 0.42, 0.56, 1.3, 0.25, -0.8, 0.45], [0.095, 0.56, 0.5, 0.43, 0.38, 1.25, 0.3, -0.75, 0.5],
        [0.125, 0.62, 0.58, 0.44, 0.24, 1.05, 0.4, -0.65, 0.55], [0.155, 0.67, 0.68, 0.45, 0.14, 0.86, 0.46, -0.56, 0.58], [0.19, ...HELD], [0.23, ...HELD],
      ],
      twirl1: [
        [0, 0.718, 0.885, 0.39, 0.558, -0.712, 0.35, -0.75, 0.55, -1], [0.03, 0.72, 0.83, 0.4, 1.039, -0.417, 0.35, -0.75, 0.55, -0.7], [0.065, 0.71, 0.75, 0.42, 1.294, 0.67, 0.35, -0.75, 0.55], [0.095, 0.69, 0.7, 0.44, 1.011, 1.448, 0.5, -0.5, 0.6],
        [0.125, 0.67, 0.69, 0.45, 0.531, 1.61, 0.5, -0.5, 0.6], [0.155, 0.662, 0.705, 0.455, 0.221, 1.224, 0.5, -0.5, 0.6], [0.185, 0.665, 0.735, 0.46, 0.151, 0.828, 0.5, -0.5, 0.6], [0.215, ...HELD],
        [0.25, ...HELD],
      ],
      twirl2: [
        [0, 0.805, 0.165, 0.39, -0.098, 0.546, 0.22, -0.88, 0.42, -2], [0.03, 0.815, 0.2, 0.4, 0.039, -0.401, 0.22, -0.88, 0.42, -2], [0.06, 0.82, 0.33, 0.41, 0.635, -0.929, 0.22, -0.88, 0.42, -1], [0.09, 0.8, 0.5, 0.42, 1.24, -0.286, 0.35, -0.75, 0.55, -0.5],
        [0.12, 0.76, 0.63, 0.43, 1.297, 0.884, 0.35, -0.75, 0.55], [0.15, 0.71, 0.69, 0.445, 0.835, 1.592, 0.5, -0.5, 0.6], [0.18, 0.68, 0.705, 0.455, 0.335, 1.405, 0.5, -0.5, 0.6], [0.21, 0.67, 0.735, 0.46, 0.167, 0.909, 0.5, -0.5, 0.6],
        [0.24, ...HELD], [0.275, ...HELD],
      ],
      twirl3: [
        [0, 0.23, 0.885, 0.39, 0.518, -0.667, 0.75, -0.4, 0.53, -1], [0.035, 0.3, 0.83, 0.4, 0.992, 0.033, 0.75, -0.4, 0.53, -0.4], [0.07, 0.42, 0.76, 0.42, 1.065, 1.035, 0.75, -0.4, 0.53], [0.1, 0.52, 0.71, 0.435, 0.815, 1.568, 0.5, -0.5, 0.6],
        [0.13, 0.6, 0.695, 0.445, 0.446, 1.608, 0.5, -0.5, 0.6], [0.16, 0.645, 0.705, 0.455, 0.2, 1.2, 0.5, -0.5, 0.6], [0.19, 0.662, 0.735, 0.46, 0.149, 0.828, 0.5, -0.5, 0.6], [0.22, ...HELD],
        [0.255, ...HELD],
      ],
    },
    dagger: {
      held: [[0, ...KEPT], [1, ...KEPT]], // upright on the right
      cut0: [ // the hand and the blade go the way they do with the katana, and all of it stays below eye level
        [0, -0.12, 0.5, 0.42, -0.37, 0.465, 0.6, -0.5, 0.6], [0.02, 0, 0.54, 0.42, -0.26, 0.488, 0.6, -0.48, 0.6], [0.035, 0.13, 0.58, 0.43, -0.12, 0.499, 0.62, -0.42, 0.6],
        [0.05, 0.26, 0.6, 0.44, 0.025, 0.492, 0.66, -0.36, 0.6], [0.07, 0.4, 0.63, 0.45, 0.17, 0.49, 0.7, -0.3, 0.6], [0.09, 0.52, 0.67, 0.45, 0.275, 0.512, 0.74, -0.28, 0.58],
        [0.11, 0.63, 0.74, 0.45, 0.39, 0.57, 0.76, -0.28, 0.56], [0.13, 0.82, 0.87, 0.45, 0.575, 0.666, 0.76, -0.3, 0.56], [0.15, 1.08, 1.06, 0.45, 0.78, 0.81, 0.76, -0.3, 0.56], [0.175, 1.45, 1.35, 0.45, 1.11, 1.1, 0.76, -0.3, 0.56],
      ],
      cut1: [
        [0, 1.1, 0.5, 0.42, 1.375, 0.458, 0.4, -0.7, 0.55], [0.015, 0.95, 0.52, 0.42, 1.23, 0.452, 0.32, -0.74, 0.55], [0.032, 0.8, 0.55, 0.43, 1.065, 0.457, 0.2, -0.8, 0.5], [0.05, 0.66, 0.58, 0.44, 0.91, 0.464, 0.08, -0.85, 0.5],
        [0.067, 0.5, 0.64, 0.45, 0.75, 0.489, 0, -0.86, 0.5], [0.083, 0.34, 0.7, 0.45, 0.595, 0.534, -0.05, -0.86, 0.5], [0.1, 0.14, 0.76, 0.45, 0.425, 0.588, -0.12, -0.85, 0.5], [0.117, -0.04, 0.8, 0.45, 0.29, 0.635, -0.2, -0.82, 0.5],
        [0.14, -0.2, 0.82, 0.45, 0.165, 0.648, -0.3, -0.8, 0.5], [0.165, -0.38, 0.84, 0.45, 0.02, 0.674, -0.4, -0.75, 0.5], [0.19, -0.65, 0.9, 0.45, -0.285, 0.766, -0.4, -0.75, 0.5],
      ],
      cut2: [ // the finisher: drawn back, then straight in
        [0, 0.78, 0.62, 0.4, 0.66, 0.4, 0.42, -0.6, 0.65, -0.6], [0.05, 0.84, 0.66, 0.34, 0.6, 0.44, 0.42, -0.55, 0.7, -0.6], [0.095, 0.82, 0.66, 0.33, 0.585, 0.45, 0.42, -0.55, 0.7, -0.6], [0.13, 0.62, 0.68, 0.57, 0.505, 0.475, 0.38, -0.46, 0.8, -0.8],
        [0.155, 0.605, 0.665, 0.62, 0.5, 0.475, 0.37, -0.45, 0.81, -0.8], [0.24, 0.61, 0.67, 0.6, 0.5, 0.48, 0.37, -0.45, 0.81, -0.8], [0.34, 0.68, 0.78, 0.51, 0.565, 0.49, 0.4, -0.54, 0.72, -0.7], [0.42, ...KEPT], [0.45, ...KEPT],
      ],
      // The blade upright, left of the middle. It is only there for a moment, so it comes up at once
      parry0: [
        [0, 0.62, 0.8, 0.42, 0.74, 0.35, 0.5, -0.6, 0.55, -1], [0.018, 0.46, 0.69, 0.42, 0.6, 0.2, 0.55, -0.56, 0.55, -1], [0.036, 0.365, 0.64, 0.42, 0.5, 0.17, 0.6, -0.52, 0.55, -1], [0.06, 0.335, 0.635, 0.42, 0.47, 0.18, 0.6, -0.52, 0.55, -1],
        [0.1, 0.34, 0.65, 0.42, 0.475, 0.2, 0.6, -0.52, 0.55, -1], [0.2, 0.345, 0.67, 0.42, 0.48, 0.22, 0.59, -0.53, 0.55, -1], [0.3, 0.35, 0.69, 0.42, 0.485, 0.25, 0.58, -0.54, 0.55, -1], [1.2, 0.35, 0.69, 0.42, 0.485, 0.25, 0.58, -0.54, 0.55, -1],
      ],
      // Now and then it leans the other way
      parry1: [
        [0, 0.64, 0.8, 0.42, 0.6, 0.35, 0.5, -0.6, 0.55, -1], [0.018, 0.52, 0.7, 0.42, 0.4, 0.22, 0.54, -0.57, 0.55, -1], [0.036, 0.45, 0.66, 0.42, 0.3, 0.2, 0.58, -0.54, 0.55, -1], [0.06, 0.43, 0.65, 0.42, 0.275, 0.21, 0.58, -0.54, 0.55, -1],
        [0.1, 0.43, 0.66, 0.42, 0.28, 0.22, 0.58, -0.54, 0.55, -1], [0.2, 0.425, 0.68, 0.42, 0.285, 0.24, 0.57, -0.55, 0.55, -1], [0.3, 0.42, 0.7, 0.42, 0.29, 0.27, 0.57, -0.55, 0.55, -1], [1.2, 0.42, 0.7, 0.42, 0.29, 0.27, 0.57, -0.55, 0.55, -1],
      ],
      turn0: [ // the same four, closer in
        [0, 0.5, 0.86, 0.42, 0.5, 0.68, 0.5, -0.64, 0.55, -0.6], [0.018, 0.46, 0.83, 0.42, 0.42, 0.58, 0.54, -0.6, 0.55, -0.8], [0.038, 0.39, 0.76, 0.42, 0.28, 0.36, 0.58, -0.55, 0.55, -1], [0.056, 0.36, 0.73, 0.42, 0.22, 0.29, 0.6, -0.53, 0.55, -1],
        [0.09, 0.365, 0.745, 0.42, 0.245, 0.32, 0.6, -0.53, 0.55, -1], [0.14, 0.365, 0.74, 0.42, 0.26, 0.33, 0.6, -0.53, 0.55, -1], [0.2, 0.355, 0.71, 0.42, 0.38, 0.29, 0.59, -0.54, 0.55, -1], [0.3, 0.35, 0.69, 0.42, 0.485, 0.25, 0.58, -0.54, 0.55, -1],
      ],
      turn1: [
        [0, 0.7, 0.9, 0.4, 0.712, 0.268, 0.35, -0.75, 0.55, -1], [0.05, 0.665, 0.77, 0.39, 0.604, 0.112, 0.35, -0.75, 0.55, -1], [0.08, 0.68, 0.805, 0.375, 0.654, 0.096, 0.35, -0.75, 0.55, -1], [0.12, 0.677, 0.795, 0.38, 0.635, 0.109, 0.35, -0.75, 0.55, -1],
        [0.2, 0.682, 0.805, 0.38, 0.631, 0.125, 0.35, -0.75, 0.55, -1], [0.3, 0.688, 0.82, 0.385, 0.63, 0.154, 0.35, -0.75, 0.55, -1],
      ],
      turn2: [
        [0, 0.71, 0.36, 0.4, 0.354, 0.356, 0.22, -0.88, 0.42, -2], [0.05, 0.7, 0.18, 0.39, 0.326, 0.279, 0.22, -0.88, 0.42, -2], [0.08, 0.712, 0.225, 0.375, 0.322, 0.39, 0.22, -0.88, 0.42, -2], [0.12, 0.71, 0.21, 0.38, 0.326, 0.342, 0.22, -0.88, 0.42, -2],
        [0.2, 0.714, 0.22, 0.38, 0.334, 0.365, 0.22, -0.88, 0.42, -2], [0.3, 0.72, 0.235, 0.385, 0.348, 0.389, 0.22, -0.88, 0.42, -2],
      ],
      turn3: [
        [0, 0.26, 0.9, 0.4, 0.311, 0.266, 0.75, -0.4, 0.53, -1], [0.05, 0.31, 0.77, 0.39, 0.422, 0.13, 0.75, -0.4, 0.53, -1], [0.08, 0.295, 0.805, 0.375, 0.376, 0.108, 0.75, -0.4, 0.53, -1], [0.12, 0.3, 0.795, 0.38, 0.396, 0.124, 0.75, -0.4, 0.53, -1],
        [0.2, 0.297, 0.805, 0.38, 0.4, 0.141, 0.75, -0.4, 0.53, -1], [0.3, 0.295, 0.82, 0.385, 0.405, 0.172, 0.75, -0.4, 0.53, -1],
      ],
      fall0: [[0, 0.365, 0.745, 0.42, 0.245, 0.32, 0.6, -0.53, 0.55, -1], [0.04, 0.38, 0.86, 0.42, 0.28, 0.44, 0.57, -0.56, 0.55, -1], [0.09, 0.43, 1.08, 0.42, 0.36, 0.7, 0.5, -0.62, 0.55, -1], [0.14, 0.48, 1.4, 0.43, 0.46, 1.1, 0.44, -0.68, 0.55, -1]],
      fall1: [[0, 0.682, 0.805, 0.38, 0.631, 0.125, 0.35, -0.75, 0.55, -1], [0.04, 0.687, 0.92, 0.39, 0.671, 0.254, 0.35, -0.75, 0.55, -1], [0.09, 0.695, 1.2, 0.4, 0.727, 0.536, 0.35, -0.75, 0.55, -1], [0.14, 0.7, 1.7, 0.41, 0.774, 1.012, 0.35, -0.75, 0.55, -1]],
      fall2: [
        [0, 0.714, 0.22, 0.38, 0.334, 0.365, 0.22, -0.88, 0.42, -2], [0.04, 0.735, 0.34, 0.39, 0.389, 0.123, 0.22, -0.88, 0.42, -2], [0.085, 0.75, 0.7, 0.4, 0.566, 0.156, 0.35, -0.75, 0.55, -1.4], [0.13, 0.75, 1.2, 0.41, 0.686, 0.549, 0.35, -0.75, 0.55, -1],
        [0.165, 0.745, 1.7, 0.41, 0.748, 0.988, 0.35, -0.75, 0.55, -1],
      ],
      fall3: [[0, 0.297, 0.805, 0.38, 0.4, 0.141, 0.75, -0.4, 0.53, -1], [0.04, 0.293, 0.92, 0.39, 0.354, 0.259, 0.75, -0.4, 0.53, -1], [0.09, 0.288, 1.2, 0.4, 0.281, 0.531, 0.75, -0.4, 0.53, -1], [0.14, 0.285, 1.7, 0.41, 0.223, 1.006, 0.75, -0.4, 0.53, -1]],
      drop: [
        [0, 0.35, 0.69, 0.42, 0.485, 0.25, 0.58, -0.54, 0.55, -1], [0.04, 0.37, 0.78, 0.42, 0.49, 0.36, 0.55, -0.58, 0.55, -1], [0.08, 0.42, 0.94, 0.42, 0.52, 0.56, 0.5, -0.62, 0.55, -1], [0.12, 0.48, 1.15, 0.42, 0.56, 0.86, 0.45, -0.66, 0.55, -1], [0.16, 0.54, 1.45, 0.43, 0.6, 1.25, 0.42, -0.7, 0.55, -1],
      ],
      back: [
        [0, 0.7, 1.5, 0.46, 0.66, 1.2, 0.42, -0.65, 0.6, -0.6], [0.05, 0.73, 1.16, 0.46, 0.65, 0.82, 0.42, -0.63, 0.62, -0.6], [0.1, 0.745, 0.95, 0.46, 0.635, 0.58, 0.42, -0.61, 0.64, -0.6], [0.15, ...KEPT], [0.19, ...KEPT],
      ],
      thrown0: [
        [0, 0.42, 0.62, 0.45, 0.19, 0.465, 0.7, -0.3, 0.6], [0.025, 0.34, 0.54, 0.42, 0.16, 0.27, 0.66, -0.36, 0.6], [0.06, 0.28, 0.5, 0.4, 0.17, 0.1, 0.62, -0.42, 0.6], [0.11, 0.3, 0.54, 0.4, 0.21, 0.12, 0.6, -0.46, 0.6],
        [0.17, 0.42, 0.67, 0.42, 0.3, 0.27, 0.54, -0.52, 0.6, -0.2], [0.25, 0.63, 0.83, 0.45, 0.5, 0.43, 0.47, -0.59, 0.63, -0.45], [0.32, ...KEPT], [0.37, ...KEPT],
      ],
      thrown1: [
        [0, 0.52, 0.63, 0.45, 0.765, 0.48, 0.02, -0.86, 0.5], [0.025, 0.62, 0.55, 0.42, 0.835, 0.29, 0.1, -0.84, 0.5], [0.06, 0.71, 0.51, 0.4, 0.86, 0.115, 0.2, -0.8, 0.52], [0.11, 0.73, 0.54, 0.4, 0.83, 0.11, 0.28, -0.74, 0.55],
        [0.17, 0.75, 0.66, 0.42, 0.74, 0.21, 0.36, -0.67, 0.6, -0.25], [0.25, 0.755, 0.81, 0.45, 0.66, 0.41, 0.41, -0.62, 0.64, -0.5], [0.32, ...KEPT], [0.37, ...KEPT],
      ],
      slack: [[0, ...LOOSE], [1, ...LOOSE]],
      regain: [[0, ...LOOSE], [0.08, 0.77, 0.96, 0.46, 0.68, 0.7, 0.42, -0.6, 0.65, -0.6], [0.2, 0.74, 0.86, 0.46, 0.62, 0.46, 0.42, -0.6, 0.65, -0.6], [0.3, ...KEPT], [0.36, ...KEPT]],
      twirl: [ // turned one: it spins once in the hand on the way back
        [0, 0.35, 0.68, 0.42, 0.485, 0.24, 0.58, -0.54, 0.55, -1, 0], [0.04, 0.42, 0.7, 0.42, 0.52, 0.26, 0.55, -0.56, 0.57, -0.95, 0.08], [0.1, 0.57, 0.76, 0.43, 0.57, 0.34, 0.5, -0.58, 0.6, -0.8, 0.45], [0.16, 0.69, 0.83, 0.45, 0.61, 0.44, 0.45, -0.6, 0.63, -0.7, 0.85],
        [0.21, ...KEPT, 1], [0.26, ...KEPT, 1],
      ],
      twirl1: [
        [0, 0.682, 0.805, 0.38, 0.631, 0.125, 0.35, -0.75, 0.55, -1, 0], [0.05, 0.692, 0.8, 0.395, 0.621, 0.208, 0.35, -0.75, 0.55, -0.95, 0.12], [0.1, 0.71, 0.825, 0.42, 0.62, 0.323, 0.4, -0.66, 0.6, -0.85, 0.48], [0.15, 0.735, 0.86, 0.445, 0.626, 0.433, 0.42, -0.62, 0.63, -0.7, 0.85],
        [0.2, ...KEPT, 1], [0.25, ...KEPT, 1],
      ],
      twirl2: [
        [0, 0.714, 0.22, 0.38, 0.334, 0.365, 0.22, -0.88, 0.42, -2, 0], [0.04, 0.728, 0.27, 0.39, 0.374, 0.1, 0.22, -0.88, 0.42, -2, 0.06], [0.09, 0.745, 0.47, 0.41, 0.513, 0.071, 0.28, -0.82, 0.48, -1.5, 0.35], [0.14, 0.752, 0.7, 0.43, 0.602, 0.274, 0.35, -0.72, 0.56, -1, 0.72],
        [0.185, 0.753, 0.84, 0.45, 0.627, 0.443, 0.4, -0.64, 0.62, -0.7, 0.94], [0.225, ...KEPT, 1], [0.27, ...KEPT, 1],
      ],
      twirl3: [
        [0, 0.297, 0.805, 0.38, 0.4, 0.141, 0.75, -0.4, 0.53, -1, 0], [0.045, 0.38, 0.77, 0.4, 0.474, 0.189, 0.68, -0.46, 0.55, -0.95, 0.08], [0.1, 0.55, 0.775, 0.425, 0.564, 0.275, 0.55, -0.55, 0.59, -0.85, 0.45], [0.16, 0.69, 0.83, 0.45, 0.608, 0.401, 0.46, -0.59, 0.63, -0.7, 0.85],
        [0.21, ...KEPT, 1], [0.26, ...KEPT, 1],
      ],
    },
  };
  const OUT = { katana: 0.36, dagger: 0.28 }; // when it comes back after a slash
  const LIGHT = { katana: [[0.02, 1], [0.02, 1], [0.1, 0.2]], dagger: [[0.02, 1], [0.02, 1], [0, 0]] }; // from when until when each slash leaves light behind
  const until = (name) => moves[name][moves[name].length - 1].t;
  let moves = null, kind = '', reach = 0; // the same for the blade you carry, as places and turns. reach: from your hand to its tip
  const sets = {};
  function movesWith(blade) {
    kind = blade; reach = held[blade].userData.span[1] * SIZE;
    return sets[blade] || (sets[blade] = Object.fromEntries(Object.entries(MOVES[blade]).map(([name, list]) => [name, readMove(list)])));
  }

  // One moment, as plain numbers: where the hand is, how the sword is turned (a quaternion), which way the forearm runs, and the spin
  function readMove(list) {
    const wide = Math.tan(29 * Math.PI / 180) * 16 / 9, high = Math.tan(29 * Math.PI / 180), at = (x, y) => new T.Vector3((2 * x - 1) * wide, (1 - 2 * y) * high, -1);
    let last = null;
    return list.map(([t, x, y, d, tx, ty, ax, ay, az, side = 0, spin = 0]) => {
      const h = at(x, y).multiplyScalar(d), ray = at(tx, ty), k = ray.dot(h), n = ray.lengthSq();
      const far = (k + Math.sqrt(Math.max(0, k * k - n * (h.lengthSq() - reach * reach)))) / n; // how far off the tip has to be for the blade to reach it
      const along = ray.multiplyScalar(far).sub(h).normalize(), edge = new T.Vector3(side, 1 - Math.abs(side), 0);
      edge.addScaledVector(along, -edge.dot(along)).normalize();
      const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(edge.clone().cross(along), along, edge.clone().negate()));
      if (last && last.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); // the short way round
      last = q;
      return { t, v: [h.x, h.y, h.z, q.x, q.y, q.z, q.w, ax, ay, az, spin] };
    });
  }

  // A smooth path through those moments
  function poseAt(name, t) {
    const m = moves[name], end = m.length - 1;
    let i = 0;
    while (i < end - 1 && t > m[i + 1].t) i++;
    const a = m[i], b = m[i + 1], h = b.t - a.t, s = TV.clamp((t - a.t) / h, 0, 1), s2 = s * s, s3 = s2 * s;
    const slope = (j, k) => { const p = m[Math.max(0, j - 1)], n = m[Math.min(end, j + 1)]; return (n.v[k] - p.v[k]) / (n.t - p.t) * h; };
    return a.v.map((v, k) => (2 * s3 - 3 * s2 + 1) * v + (s3 - 2 * s2 + s) * slope(i, k) + (3 * s2 - 2 * s3) * b.v[k] + (s3 - s2) * slope(i + 1, k));
  }

  // The latest move and how far into it you are, or nothing when the sword is out of view
  let guard = 0, dropAt = 9, fired = false, lastParry = 9;
  function swordMove(p) {
    const held = p.weapon === 1, back = (t) => (!held || t < 0 ? null : t < until('back') ? ['back', t] : ['held', 0]);
    const thrown = held && p.slash < 2 && p.clashAge < p.slashAge && p.clashAge < p.parryAge;
    if (thrown && p.clashAge < until(`thrown${p.slash}`)) return [`thrown${p.slash}`, p.clashAge];
    if (held && p.helpless) return ['slack', 0];
    if (held && -p.loose < Math.min(until('regain'), p.slashAge, p.parryAge)) return ['regain', -p.loose];
    if (thrown) return ['held', 0]; // that slash is over
    if (p.parryAge <= p.slashAge) {
      const { won, end } = guardOf(p), t = p.parryAge - Math.min(end, dropAt), turned = turnedOne(p), way = p.turn || (p.turns > 1 ? 3 : 0), away = turned ? `fall${way}` : 'drop', spin = `twirl${turned && way || ''}`;
      if (t < 0) return turned ? [`turn${way}`, p.turnAge] : [`parry${guard}`, p.parryAge];
      if (won && held) return t < until(spin) ? [spin, t] : ['held', 0];
      return t < until(away) ? [away, t] : back(t - until(away));
    }
    if (!held) return null;
    const cut = `cut${p.slash}`;
    if (p.slashAge < until(cut)) return [cut, p.slashAge];
    return p.slash === 2 ? ['held', 0] : back(p.slashAge - OUT[kind]);
  }
  // A guard turns bullets until `open`, and is held up a moment longer unless it turned one. Works for anyone who can parry
  function guardOf(p) {
    const open = p.guardEnd - C.parry.hold, turned = turnedOne(p), won = turned || open > p.blade.window + 0.001;
    return { open, won, end: won ? Math.max(open, turned ? p.parryAge - p.turnAge + 0.1 : 0) : p.guardEnd }; // the last bullet still gets its move
  }
  // Has it turned a bullet since it went up? Online, the news of that and of the guard don't always arrive together
  function turnedOne(p) { return p.turnAge <= p.parryAge + (p.type === 'remote' ? 0.1 : 0); }
  // How white a guarding blade is: solid while it can turn something, then fading
  const whiteOf = (p) => { const { open } = guardOf(p); return p.parryAge < 0.03 || p.parryAge > open + 0.13 ? 0 : p.parryAge < open ? 1 : 1 - (p.parryAge - open) / 0.13; };
  function whiten(sword, w, bright = 0.86, lit = 1) { // the steel, then the edge, which has a colour of its own the rest of the time
    sword.metal.emissive.setRGB(bright * w, bright * w, bright * w * 1.05);
    sword.edge.color.setRGB(...sword.tone.map((c) => lerp(c * lit, 1, w)));
  }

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
    if (kind !== p.loadout.blade) takeBlade(p.loadout.blade);
    const bob = p.grounded && !p.sliding ? Math.min(1, p.flatSpeed / 9.5) : 0;
    const bx = Math.sin(clock * 11) * 0.008 * bob, by = Math.abs(Math.cos(clock * 11)) * 0.009 * bob;
    kick = Math.max(0, kick - dt * 7);
    guardKick = Math.max(0, guardKick - dt * 6);
    lift = lerp(lift, TV.clamp(-p.vel.y * 0.003, -0.04, 0.05), Math.min(1, dt * 10));
    const swap = Math.max(0, p.switchT) / C.weapons.switch;
    const dip = swap * swap * 0.55; // lowered while switching
    slack = lerp(slack, p.loose > 0.2 ? 1 : 0, 1 - Math.exp(-dt * 10));
    const weak = Math.sin(clock * 27) * 0.0035 * slack; // it trembles

    // A gun makes way for the parry, and comes back sooner if you fire it
    if (p.parryAge < lastParry) { dropAt = 9; guard = !guard && Math.random() < 0.25 ? 1 : 0; }
    if (fired) { dropAt = Math.min(dropAt, p.parryAge); fired = false; }
    lastParry = p.parryAge;
    const lowerAt = Math.min(guardOf(p).end, dropAt), guardW = p.parryAge <= p.slashAge ? smooth(Math.min(1, p.parryAge / 0.06)) * (1 - smooth(TV.clamp((p.parryAge - lowerAt) / (dropAt < 9 ? 0.07 : 0.16), 0, 1))) : 0;

    gunRig.visible = p.weapon === 0;
    if (gunRig.visible) {
      const rl = p.reloadT > 0 ? Math.sin(Math.PI * (1 - p.reloadT / p.gun.reload)) : 0, long = p.loadout.gun === 'rifle';
      pistol.visible = !long; rifle.visible = long;
      muzzle = long ? rifle.muzzle : pistol.muzzle;
      if (long) {
        gunRig.position.set(0.2 + bx + weak, -0.2 + by + lift - rl * 0.1 - dip - guardW * 0.4 - slack * 0.07, -0.5 + kick * 0.05);
        gunRig.rotation.set(kick * 0.09 - rl * 0.9 - guardW * 0.5 - slack * 0.4, 0.1, rl * 0.5);
        foreHand.visible = hookW < 0.15;
      } else {
        gunRig.position.set(0.16 + bx + weak, -0.15 + by + lift - rl * 0.05 - dip - guardW * 0.4 - slack * 0.05, -0.36 + kick * 0.04);
        gunRig.rotation.set(kick * 0.38 + rl * 0.5 - guardW * 0.5 - slack * 0.6, 0.2 - rl * 0.3, 0.14 + rl * 0.9);
        slide.position.z = -0.06 + Math.min(1, kick * 1.6) * 0.035;
      }
      muzzle.visible = kick > 0.72;
      muzzle.rotation.z = clock * 40;
    }

    poseSword(p, dt, -bx + weak, by + lift - (p.weapon === 1 ? dip : 0));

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

  // A new move starts from wherever the sword is on screen, so nothing jumps
  const FADE = 0.035;
  let shown = null, now = ['', 0], blend = null;
  function poseSword(p, dt, dx, dy) {
    const m = swordMove(p);
    swordRig.visible = true;
    swordRig.position.set(dx, dy, 0); swordRig.rotation.z = dx * 1.6 - lift * 0.5;
    bladeRig.visible = armRig.visible = !!m;
    whiten(mine, whiteOf(p));
    if (m) {
      const [name, t] = m;
      const next = name.startsWith('turn') && name !== 'turn0'; // from one guard to another
      if (name !== now[0] || t < now[1]) blend = shown && { from: shown, t: 0, time: next || name.startsWith('twirl') && now[0].startsWith('turn') ? 0.06 : FADE };
      now = m;
      let pose = poseAt(name, t), under = 0;
      if (blend) {
        blend.t += dt;
        const way = Math.min(1, blend.t / blend.time), k = next ? 1 - (1 - way) ** 3 : smooth(way), f = blend.from, same = f[3] * pose[3] + f[4] * pose[4] + f[5] * pose[5] + f[6] * pose[6] < 0 ? -1 : 1; // two ways to write one turn
        pose = pose.map((v, i) => lerp(f[i] * (i > 2 && i < 7 ? same : 1), v, k));
        if (name === 'turn0') under = Math.sin(Math.PI * k); // to the first bullet it goes round below what you are aiming at, point ahead
        else if (next) { // after that the hand goes round it, below and to the right, and the blade never points at anything
          const near = Math.sin(Math.PI * k) * TV.clamp(1 - Math.hypot(f[0] + pose[0], f[1] + pose[1]) / 0.4, 0, 1);
          pose[0] += near * 0.16; pose[1] -= near * 0.12;
        }
        if (k === 1) blend = null;
      }
      const [x, y, z, qx, qy, qz, qw, ax, ay, az, spin] = pose, shudder = Math.sin(clock * 70) * Math.max(guardKick, p.fatigueT > 0 ? 0.22 : 0);
      if (!tmpV) { tmpV = new T.Vector3(); tmpW = new T.Vector3(); }
      bladeRig.position.set(x + shudder * 0.006, y - under * 0.075, z + guardKick * 0.03);
      bladeRig.quaternion.set(qx, qy, qz, qw).normalize();
      if (under) bladeRig.quaternion.premultiply(alongQ.setFromAxisAngle(tmpV.set(1, 0, 0), -0.7 * under));
      held[kind].rotation.x = spin * 2 * Math.PI;
      shown = pose; shown[10] %= 1; // once round is where it was
      armRig.position.copy(bladeRig.position);
      armRig.quaternion.setFromUnitVectors(tmpW.set(0, 0, 1), tmpV.set(ax, ay, az).normalize());
      // The fist turns on the grip to meet the forearm, and takes hold the other way up when the blade lies back along it
      tmpV.applyQuaternion(bladeRig.quaternion.clone().invert());
      fist.rotation.set(0, Math.atan2(tmpV.x, tmpV.z), tmpV.y > 0.15 ? Math.PI : 0);
    } else { shown = blend = null; now = ['', 0]; }
    updateTrail(p);
  }

  // The light the tip leaves behind. It is worked out from the slash itself, so it is just as smooth at a low frame rate
  function updateTrail(p) {
    const pos = trail.geometry.attributes.position, col = trail.geometry.attributes.color, name = `cut${p.slash}`, on = p.weapon === 1 && p.slashAge < p.parryAge, [first, last] = LIGHT[kind][p.slash], root = held[kind].userData.span[0] * SIZE;
    let n = 0;
    for (let i = TRAIL - 1; on && i >= 0; i--) {
      const t = p.slashAge - i * 0.006;
      if (t < first || t > Math.min(until(name), last, p.clashAge < p.slashAge ? p.slashAge - p.clashAge : 1)) continue; // up to where it was thrown back
      const [x, y, z, a, b, c, d] = poseAt(name, t), s = 1 / (a * a + b * b + c * c + d * d), f = (1 - i / TRAIL) ** 1.5;
      const ux = 2 * (a * b - c * d) * s, uy = 1 - 2 * (a * a + c * c) * s, uz = 2 * (b * c + a * d) * s; // along the blade
      pos.setXYZ(n * 2, x + ux * root, y + uy * root, z + uz * root); pos.setXYZ(n * 2 + 1, x + ux * reach, y + uy * reach, z + uz * reach);
      col.setXYZ(n * 2, 0, 0, 0); col.setXYZ(n * 2 + 1, f, f, f * 1.1);
      n++;
    }
    trail.visible = n > 1;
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

  // ---------- Snow ----------
  const POWDER = [0.3, 0.35, 0.48];
  const onSnow = (p, near = 0.35) => mood.winter && p.y - TV.World.groundAt(p.x, p.z) < near && !TV.World.icy(p);
  // Thrown up by whoever slides, dashes or runs through it, and shaken from a tree by a hook
  function kickUp(match, dt) {
    if (!mood.winter) return;
    for (const e of [match.player, ...match.everyone]) {
      const fast = e.dead ? 0 : Math.hypot(e.vel.x, e.vel.z);
      if (fast < 6 || !onSnow(e.pos)) continue;
      for (let n = (e.sliding ? 170 : e.dashT > 0 ? 220 : 26) * dt; n > 0; n--) if (Math.random() < n) burst(e.pos.x - e.vel.x * 0.03 + Math.random() * 0.5 - 0.25, e.pos.y + 0.06, e.pos.z - e.vel.z * 0.03 + Math.random() * 0.5 - 0.25, POWDER, 1, 1.2 + fast * 0.13, 0.7, 0.035, 6);
    }
    const g = match.player.grapple;
    if (!g || g.shaken || g.bot) return;
    g.shaken = true;
    if (TV.World.holds.some((h) => g.y > h.y0 - 0.1 && Math.hypot(g.x - h.x, g.z - h.z) < h.r + 0.2)) for (let i = 0; i < 9; i++) burst(g.x + Math.random() * 4 - 2, g.y + Math.random() * 3 - 0.5, g.z + Math.random() * 4 - 2, POWDER, 12, 0.9, 1.7, 0.045, 5);
  }

  // Sparks off steel: long and thin, along the way they fly
  function shower(e, count, speed, long, life = 0.5) {
    const from = parts.length;
    burst(e.x, e.y, e.z, GOLD, count, speed, life, 0.009, 16);
    for (const q of parts.slice(Math.min(from, parts.length - count))) { q.long = long * (0.4 + Math.random()); if (Math.random() < 0.3) q.color = HOT; }
  }

  // A ring of light that races out from where a blade turned something. size: how far across it gets, in metres
  const rings = [];
  let shockTex = null;
  function shock(e, size, strength, through) {
    if (calm.matches) return;
    if (!shockTex) {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = c.height = 256;
      const gr = g.createRadialGradient(128, 128, 0, 128, 128, 127);
      for (const [at, k] of [[0, 0], [0.6, 0], [0.8, 0.16], [0.9, 0.5], [0.945, 1], [0.97, 0.7], [1, 0]]) gr.addColorStop(at, `rgba(255,255,255,${k})`);
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      shockTex = new T.CanvasTexture(c);
    }
    const s = new T.Sprite(new T.SpriteMaterial({ map: shockTex, transparent: true, depthWrite: false, depthTest: !through, blending: T.AdditiveBlending }));
    s.position.set(e.x, e.y, e.z); s.scale.setScalar(0.01);
    scene.add(s); rings.push({ s, size, strength, t: 0 });
  }
  // The flash where two blades meet: at its largest at once, then gone
  function glare(e, size, strength) {
    const s = starSprite(true);
    s.position.set(e.x, e.y, e.z); s.scale.setScalar(size); s.material.color.setScalar(strength); s.material.rotation = Math.random();
    scene.add(s); rings.push({ s, size, strength, t: 0, star: true });
  }
  function syncRings(dt) {
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i], k = (r.t += dt) / (r.star ? 0.13 : 0.2);
      if (k < 1) { r.s.scale.setScalar(r.size * (r.star ? 1 - k * 0.6 : 1 - (1 - k) ** 2)); r.s.material.color.setScalar(r.strength * (1 - k) ** 1.2); continue; }
      scene.remove(r.s); r.s.material.dispose(); rings.splice(i, 1);
    }
  }

  // The Vigil, seen from where they aim: a glint far off, the line of their sights on your chest, and the shot
  let star = null, glint = null, sight = null;
  const streaks = [];
  function starTex() {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = 128;
    const soft = g.createRadialGradient(64, 64, 0, 64, 64, 60);
    for (const [at, k] of [[0, 1], [0.08, 0.8], [0.2, 0.2], [0.5, 0.05], [1, 0]]) soft.addColorStop(at, `rgba(255,255,255,${k})`);
    g.fillStyle = soft; g.fillRect(0, 0, 128, 128);
    for (const [turn, long, wide] of [[0, 62, 3.2], [Math.PI / 2, 62, 3.2], [Math.PI / 4, 34, 2], [-Math.PI / 4, 34, 2]]) { // spikes, thin at the ends
      g.save(); g.translate(64, 64); g.rotate(turn);
      const f = g.createLinearGradient(-long, 0, long, 0);
      f.addColorStop(0, 'rgba(255,255,255,0)'); f.addColorStop(0.5, '#fff'); f.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = f; g.beginPath(); g.moveTo(-long, 0); g.lineTo(0, -wide); g.lineTo(long, 0); g.lineTo(0, wide); g.fill();
      g.restore();
    }
    return new T.CanvasTexture(c);
  }
  const starSprite = (through) => new T.Sprite(new T.SpriteMaterial({ map: star, transparent: true, depthWrite: false, depthTest: !through, fog: false, blending: T.AdditiveBlending }));
  let taper = null; // a beam that is thin where it reaches you, so it looks equally wide all the way from the horizon
  const lightBeam = () => { const m = new T.Mesh(taper, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending })); m.frustumCulled = false; return m; };
  function buildVigil() {
    taper = new T.BoxGeometry(1, 1, 1);
    for (let i = 0, q = taper.attributes.position; i < q.count; i++) if (q.getZ(i) > 0) q.setXY(i, q.getX(i) * 0.014, q.getY(i) * 0.014);
    star = starTex(); glint = starSprite(true); sight = lightBeam();
    glint.position.set(0, -300, 0); sight.position.set(0, -300, 0); glint.frustumCulled = false; // drawn once down there, so the first one doesn't stutter
    scene.add(glint, sight);
  }
  // The kraken of Low Tide, see tentacles.js. In the kill cam, as it was then
  function syncKraken(match, a, dt) {
    const m = TV.Game && TV.Game.match || match, film = TV.Replay.on, k = film ? 1 : a;
    const who = (id) => (film ? [...match.everyone, match.self].find((b) => b && b.seat === id) : (m.cast || []).find((b) => b.who === id));
    TV.Tentacles.sync(m.kraken, film ? TV.Replay.at : m.time - C.STEP * (1 - a), dt, (id) => { const b = who(id); return b && !b.dead ? { x: lerp(b.prev.x, b.pos.x, k), y: lerp(b.prev.y, b.pos.y, k), z: lerp(b.prev.z, b.pos.z, k) } : null; });
  }
  // What it does goes through the ground: how hard, and how far away it can still be felt
  const QUAKE = { stir: [0.22, 20], rise: [0.3, 26], caught: [0.7, 16], lift: [0.5, 24], land: [1.1, 28], clamp: [0.9, 80], tear: [1.2, 110], sunk: [0.6, 80] };
  function rumble(what, x, y, z) { const q = QUAKE[what], n = q ? 1 - Math.hypot(x - cam.position.x, z - cam.position.z) / q[1] : 0; if (n > 0) shake = Math.min(1.2, Math.max(shake, q[0] * Math.sqrt(n))); }

  function syncVigil(match, dt, live) {
    const v = match.vigil, from = live && !match.player.dead ? v.from : null;
    if (!warm) glint.visible = sight.visible = !!from;
    if (from) {
      const k = TV.clamp(1 - v.left / v.aim, 0, 1), c = cam.position, far = Math.hypot(from.x - c.x, from.y - c.y, from.z - c.z);
      const waver = calm.matches || k > 0.45 ? 1 : 0.35 + 0.65 * Math.abs(Math.sin(clock * 34) * Math.sin(clock * 21)); // it settles as they do
      glint.position.set(from.x, from.y, from.z);
      glint.scale.setScalar(far * (v.fired ? 0.3 : lerp(0.02, 0.075, k * k)));
      if (v.fired) glint.material.color.setRGB(3, 2.7, 2.6); else glint.material.color.setRGB(2.2, lerp(0.5, 1.5, k), lerp(0.6, 1.6, k));
      beam(sight, from, { x: c.x, y: c.y - 0.55, z: c.z }, far * lerp(0.0016, 0.003, k));
      sight.material.color.setRGB(1.5 * waver, 0.03 * waver, 0.07 * waver);
    }
    for (let i = streaks.length - 1; i >= 0; i--) {
      const s = streaks[i], k = (s.t += dt) / 0.28;
      if (k < 1) {
        const e = (1 - k) ** 2;
        beam(s.line, s.from, s.to, s.wide * (0.25 + e)); s.line.material.color.setRGB(2.6 * e, 2.2 * e, 2.3 * e);
        s.flare.material.color.setScalar(3 * e);
        continue;
      }
      for (const m of [s.line, s.flare]) { scene.remove(m); m.material.dispose(); }
      streaks.splice(i, 1);
    }
  }
  TV.on('vigilShot', (e) => {
    const c = cam.position, line = lightBeam(), flare = starSprite(false);
    flare.position.set(e.from.x, e.from.y, e.from.z); flare.scale.setScalar(calm.matches ? 9 : 30);
    scene.add(line, flare);
    streaks.push({ line, flare, from: { ...e.from }, to: e.mine ? { x: c.x, y: c.y - 0.2, z: c.z } : { ...e.to }, wide: e.mine ? 1.1 : 0.6, t: 0 });
    if (e.mine) jolt(1.1);
  });

  function syncEffects(match, a, dt) {
    const o = hook, col = new T.Color();
    let n = 0;
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      q.age += dt;
      if (q.age >= q.life) { parts.splice(i, 1); continue; }
      q.vy -= q.fall * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      const left = q.size * (1 - q.age / q.life);
      o.position.set(q.x, q.y, q.z);
      if (q.long) { o.lookAt(q.x + q.vx, q.y + q.vy, q.z + q.vz); o.scale.set(left, left, q.long * (1 - q.age / q.life) * Math.min(1, q.age * 30 + 0.1)); } else { o.rotation.set(q.age * 9, q.age * 7, 0); o.scale.setScalar(left); }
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
      const l = b.vigil ? 14 : b.parried ? 2.6 : mine ? 2.2 : b.damage > 20 ? 3 : 0.9;
      const gone = 0.3 + b.age * b.speed, len = Math.min(l, b.vigil ? Math.max(0.3, (gone - 1.8) / 1.3) : gone);
      if (b.vigil) { x -= b.dir.x * len * 0.6; y -= b.dir.y * len * 0.6; z -= b.dir.z * len * 0.6; } // a streak this long has to trail behind, and start a step in front of whoever sent it
      o.position.set(x, y, z);
      o.lookAt(x + b.dir.x, y + b.dir.y, z + b.dir.z);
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
    for (const m of warm ? [sparks, bolts, glows] : []) { // one of each, far below, for the same reason
      if (m.count) continue;
      o.position.set(0, -300, 0); o.updateMatrix();
      m.setMatrixAt(0, o.matrix); m.setColorAt(0, col.setRGB(1, 1, 1)); m.count = 1;
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
    rope.visible = !!p.grapple;
  }

  function instanced(count, mat, geo = new T.BoxGeometry(1, 1, 1)) {
    const m = new T.InstancedMesh(geo, mat, count);
    m.frustumCulled = false; m.count = 0;
    scene.add(m);
    return m;
  }

  function weather(dt, match, live) {
    const quiet = calm.matches;
    if (!mood.winter) nextBolt -= dt;
    if (nextBolt <= 0) { // distant lightning: one soft flash, never a strobe
      nextBolt = TV.rand(8, 20);
      flash = quiet ? 0.2 : 0.8;
      TV.emit('thunder', { delay: TV.rand(0.4, 1.6) });
    }
    flash = Math.max(0, flash - dt * 1.8);
    sky.material.uniforms.flash.value = flash;
    clouds.material.uniforms.flash.value = flash;
    const power = TV.Ground.mains(mood, match, clock, dt, live), tube = quiet ? 1 : TV.Ground.tube(clock);
    dark = 1 - power;
    hemi.intensity = mood.hemi * lerp(0.42, 1, power) + flash * (mood.hemi < 2 ? 0.6 : 2);
    if (mood.cut || mood.tubes) {
      for (const [k, v] of [['mains', power], ['lit', power], ['tube', tube]]) worldMats[k].color.copy(steady[k]).multiplyScalar(0.02 + 0.98 * v);
      roomLights.forEach((b, i) => { const l = TV.World.lights[i]; if (l && l[6]) b.intensity = l[4] * (l[6] === 'tube' ? tube : power); });
    }
    beacons.forEach((b, i) => { b.intensity = 26 + 18 * Math.sin(clock * 2.2 + i * 1.7); });

    const c = cam.position;
    if (mood.winter) { TV.Winter.tick(dt, clock, c); return; }
    TV.Ground.tick(dt, clock, c);
    const rush = TV.Rush.on;
    if (rush) { // the land goes by, and with it the light
      TV.Rush.tick(dt, clock, c, roomLights);
      const { day } = TV.Rush;
      hemi.intensity *= lerp(0.8, 1, day); moon.intensity = mood.moon * day; scene.fog.color.copy(TV.Rush.haze); ash.material.opacity = 0.55 * TV.Rush.open;
    }
    if (!ash.visible) return;
    for (let i = 0; i < ASH; i++) {
      const j = i * 3;
      ashPos[j] += (rush ? -22 - (i % 7) * 2 : 0.5 + (i % 5) * 0.08) * dt;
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
    uniforms: { tDiffuse: { value: null }, time: { value: 0 }, hurt: { value: 0 }, cut: { value: 0 }, daze: { value: 0 }, wide: { value: 1 }, met: { value: null } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    // daze: destabilized. All colour goes, except red. met: where on the screen blades met, how much of the flash is left, and a
    // number that makes every flash its own
    fragmentShader: `uniform sampler2D tDiffuse; uniform float time, hurt, cut, daze, wide; uniform vec4 met; varying vec2 vUv;
      void main(){
        vec2 d = vUv - .5; float r2 = dot(d, d), split = .025 + daze * .05;
        vec3 c = vec3(texture2D(tDiffuse, vUv - d * r2 * split).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + d * r2 * split).b);
        float l = dot(c, vec3(.2126,.7152,.0722)), red = smoothstep(.45, .8, (c.r - max(c.g, c.b)) / max(c.r, .001));
        c = mix(vec3(l), c, .8);
        c = mix(c, mix(vec3(l) * vec3(.94, .98, 1.06), c, red), daze);
        c *= mix(.42, 1., smoothstep(.78, .22, length(d * vec2(1., .82))));
        c = mix(c, c * vec3(1.6,.5,.5), hurt * smoothstep(.15,.65,length(d)));
        c = mix(c, vec3(smoothstep(.01, .3, l)) * vec3(1., .94, .95) * .8, cut); // the instant of a kill: stark black and white
        if (met.z > 0.) { // a dark instant with the light where they met, then rays from there, then a warm haze
          vec2 q = (vUv - met.xy) * vec2(wide, 1.); float far = length(q), a = atan(q.y, q.x), s = met.w, now = smoothstep(.76, .9, met.z);
          float ray = max(0., sin(a * 11. + s) * .6 + sin(a * 23. - s * 2.3) * .5 + sin(a * 41. + s * 4.1) * .35 - .25);
          c = mix(c, vec3(l) * .16, now);
          c += vec3(1., .96, .9) * (exp(-far * 26.) * 3. * now + ray * smoothstep(.02, .2, far) * exp(-far * 1.9) * .55 * met.z * met.z);
          c += vec3(1., .7, .36) * exp(-far * 4.5) * .3 * met.z;
        }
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
    scene.fog = new T.Fog(new T.Color(...NIGHT.hor), ...NIGHT.fog);
    cam = new T.PerspectiveCamera(60, 1, 0.05, 900);
    moonDir = new T.Vector3(...NIGHT.from).normalize();
    buildSky(); scene.add(TV.Winter.flakes);
    hemi = new T.HemisphereLight(NIGHT.sky, NIGHT.ground, NIGHT.hemi);
    scene.add(hemi);
    moon = new T.DirectionalLight(NIGHT.light, NIGHT.moon);
    moon.position.copy(moonDir).multiplyScalar(110);
    moon.castShadow = true;
    moon.shadow.mapSize.set(4096, 4096);
    Object.assign(moon.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 20, far: 230 });
    moon.shadow.normalBias = 0.05;
    scene.add(moon);
    buildWorld();
    buildHands();
    const bolt = new T.SphereGeometry(0.56, 16, 8); // round when it comes straight at you, and thin at both ends
    bolts = instanced(MAX_BOLTS, hot(3, 3, 3), bolt);
    glows = instanced(MAX_BOLTS, new T.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false, blending: T.AdditiveBlending }), bolt);
    sparks = instanced(MAX_PARTS, hot(2, 2, 2));
    rope = new T.Mesh(new T.BoxGeometry(1, 1, 1), hot(0.6, 0.62, 0.7));
    rope.frustumCulled = false;
    scene.add(rope);

    buildVigil(); buildSmears();
    TV.Corpses.init(T, scene, burst); TV.Wings.init(T, scene);
    const target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 }); // no stencil: asking for one made every frame 17 ms slower
    composer = new X.EffectComposer(renderer, target);
    composer.addPass(new X.RenderPass(scene, cam));
    handPass = new X.RenderPass(hands, handCam);
    handPass.clear = false; handPass.clearDepth = true;
    composer.addPass(handPass);
    bloom = new X.UnrealBloomPass(new T.Vector2(256, 256), 0.6, 0.45, 0.92);
    composer.addPass(bloom);
    GRADE.uniforms.met.value = new T.Vector4();
    grade = new X.ShaderPass(GRADE);
    composer.addPass(grade);
    composer.addPass(new X.OutputPass());
    addEventListener('resize', resize);
    resize();
    setLight(TV.settings.light);
    // The graphics card can give up on a page: a driver restart, or too much to do at once. Three.js sets everything up again
    // when it comes back. game.js tells the player.
    canvas.addEventListener('webglcontextlost', () => { lost = true; TV.emit('pictureLost'); });
    canvas.addEventListener('webglcontextrestored', () => { lost = false; warmUp(); TV.emit('pictureBack'); });
    warmUp();
  }

  // What the graphics card is called, for the problem report
  function card() { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return String((x && gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) || 'unknown'); }

  // Lighter graphics: fewer pixels, softer edges and a coarser shadow
  let light = false;
  // A phone has steps of its own: how many pixels, how smooth the edges, how fine the shadow, how often it is drawn, and the glow. It
  // starts high, and when it can't keep up it goes down one. If that didn't help, something else sets the pace, such as a phone that
  // saves its battery: then it goes back up and stays there
  const STEPS = [
    { r: 1.5, soft: 2, shadow: 2048, every: 2, glow: true }, { r: 1.25, soft: 2, shadow: 1024, every: 2, glow: true },
    { r: 1, soft: 2, shadow: 1024, every: 3, glow: false }, { r: 0.8, soft: 0, shadow: 1024, every: 6, glow: false },
  ];
  const pace = { step: 0, t: 0, n: 0, skip: 1, was: 0, done: false, fps: 0, count: 0 }; // was: seconds for one frame before it went down
  const pocket = () => (TV.Touch.on ? STEPS[pace.step] : null);
  function goTo(step) {
    const s = STEPS[pace.step = step];
    if (moon.shadow.mapSize.x !== s.shadow) { moon.shadow.mapSize.setScalar(s.shadow); if (moon.shadow.map) { moon.shadow.map.dispose(); moon.shadow.map = null; } }
    for (const t of [composer.renderTarget1, composer.renderTarget2]) { t.dispose(); t.samples = s.soft; }
    bloom.enabled = s.glow; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
    Object.assign(pace, { t: 0, n: 0, skip: 1 });
    resize();
  }
  function keepPace(dt, live) {
    if (++pace.count % STEPS[pace.step].every === 0) renderer.shadowMap.needsUpdate = true;
    if (!live || dt <= 0) return; // only what they see in a match
    if (pace.skip > 0) { pace.skip -= dt; return; } // it takes a moment to settle
    pace.t += dt; pace.n++;
    if (pace.t < 2) return;
    const one = pace.t / pace.n;
    pace.t = pace.n = 0; pace.fps = Math.round(1 / one);
    if (pace.done) return;
    if (pace.was && one > pace.was * 0.93) { pace.done = true; goTo(pace.step - 1); return; } // no better: that wasn't it
    pace.was = 0;
    if (one > 1 / 50 && pace.step < STEPS.length - 1) { pace.was = one; goTo(pace.step + 1); }
  }
  function setLight(on) {
    if (TV.Touch.on) { light = !!on; Object.assign(pace, { was: 0, done: false }); goTo(on ? 2 : 0); return; }
    if (light === !!on) return;
    light = !!on;
    moon.shadow.mapSize.setScalar(light ? 2048 : 4096);
    if (moon.shadow.map) { moon.shadow.map.dispose(); moon.shadow.map = null; }
    for (const t of [composer.renderTarget1, composer.renderTarget2]) { t.dispose(); t.samples = light ? 2 : 4; }
    resize();
  }

  // Draw one of everything once, out of sight, so every shader is built before a match and none has to be during one: the
  // characters, whole and as cut bodies, with the kits that have materials of their own, and what only turns up in a fight
  const RARE = ['slip', 'vesper', 'ossuary', 'whiteout', 'seraph', 'lullaby'];
  function warmUp() {
    if (samples) scene.remove(samples);
    scene.add((samples = new T.Group()));
    const show = (o) => { samples.add(o); o.position.y = -20; o.traverse((q) => { q.frustumCulled = false; }); };
    const looks = RARE.map((k) => TV.Looks.wear(TV.Looks.clean({}), k)), who = [...Object.keys(TV.Looks.FOES).map((type) => [type]), ...looks.map((l) => [l.skin, l])];
    const dress = (w) => { const v = TV.Avatars.make(...w); if (w[1] === looks[0]) TV.Weapons.paint(v.weapons[0], 'blank'); return v; }; // one of them has a painted gun
    who.forEach((w, i) => {
      const v = dress(w);
      v.root.position.set(i * 3, -20, 0);
      v.root.traverse((o) => { o.frustumCulled = false; });
      TV.Corpses.add(v.root, { melee: !i, step: 0, dir: { x: 0, y: 0, z: -1 } }, { x: 0, y: 0, z: 0 }); // the first cut in two, the rest in one piece: there is only room for 12
    });
    for (const w of who.slice(-RARE.length)) show(dress(w).root);
    const box = new T.BoxGeometry(0.1, 0.1, 0.1);
    show(new T.Mesh(box, new T.MeshBasicMaterial({ transparent: true, depthWrite: false }))); show(new T.Mesh(box, hot(1, 1, 1)));
    show(new T.Sprite(new T.SpriteMaterial({ map: ring || (ring = ringTex()), transparent: true, depthWrite: false })));
    if (!edging) edge({}, false);
    show(new T.Mesh(box, edging));
    for (const o of [...TV.Winter.samples(), ...TV.Ground.samples(), ...TV.Wings.samples(), ...TV.Tentacles.samples()]) show(o);
    for (const k of ['sand', 'server', 'wet', 'glass', 'sheet', 'tent', 'steel', 'sheenR']) { const g = new T.PlaneGeometry(0.1, 0.1); g.setAttribute('color', new T.Float32BufferAttribute(new Array(12).fill(1), 3)); const m = new T.Mesh(g, worldMats[k]); m.receiveShadow = true; show(m); }
    const painted = TV.Weapons.paint(TV.Avatars.pistol(), 'blank');
    hands.add(painted); for (const root of [gunRig, hookRig, swordRig, painted]) getReady({ root }, hands, handCam); hands.remove(painted);
    warm = 3;
  }

  function resize() {
    const w = innerWidth, h = innerHeight, r = pocket() ? Math.min(devicePixelRatio || 1, pocket().r) : light ? Math.min(devicePixelRatio || 1, 1) * 0.8 : Math.min(devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(r);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(r);
    composer.setSize(w, h);
    cam.aspect = handCam.aspect = w / h;
    cam.updateProjectionMatrix();
    handCam.updateProjectionMatrix();
  }

  function reset() {
    parts.length = 0; shown = blend = met = null;
    slack = daze = shake = kick = roll = landDip = hurtTint = cut = punch = hookW = lift = out = room = round = 0; fovNow = TV.settings.fov;
    TV.Corpses.clear(); TV.Wings.clear();
    showMap();
    for (const [id, v] of [...views]) dropView(id, v);
  }

  // The kill cam comes or goes: nothing that lies about belongs in it
  function scrub() { TV.Corpses.clear(); TV.Wings.clear(); parts.length = 0; for (const v of views.values()) v.path = []; }

  // Out of the round: look over a team-mate's shoulder
  let ledge = null; // where the camera stays when somebody falls out of the map in the kill cam
  function follow(b, a, falls) {
    const c = Math.cos(b.pitch * 0.6), d = { x: -Math.sin(b.yaw) * c, y: Math.sin(b.pitch * 0.6), z: -Math.cos(b.yaw) * c };
    const v = views.get(b.id), low = v && v.low ? v.low.w : 0; // down with them when they crouch or slide
    const e = { x: lerp(b.prev.x, b.pos.x, a) - d.z * 0.5, y: lerp(b.prev.y, b.pos.y, a) + 1.75 - low * 0.65, z: lerp(b.prev.z, b.pos.z, a) + d.x * 0.5 };
    const back = { x: -d.x, y: -d.y, z: -d.z }, hit = TV.World.raycast(e, back, 3.8), far = hit ? Math.max(0.2, hit.t - 0.25) : 3.6;
    cam.position.set(e.x + back.x * far, e.y + back.y * far, e.z + back.z * far);
    cam.rotation.set(b.pitch * 0.6, b.yaw, 0, 'YXZ');
    const y = lerp(b.prev.y, b.pos.y, a), { deep } = TV.World;
    if (!falls || y > deep) { ledge = null; return; }
    if (!ledge) ledge = cam.position.clone();
    cam.position.copy(ledge);
    const before = cam.quaternion.clone();
    cam.lookAt(b.pos.x, y + 1, b.pos.z);
    cam.quaternion.copy(before.slerp(cam.quaternion.clone(), smooth(TV.clamp((deep - y) / 5, 0, 1))));
  }

  // scale: how fast the match is running, so freeze frames hold the whole scene
  function frame(match, a, dt, live, scale = 1) {
    if (lost) return;
    clock += dt;
    if (TV.Vault.on) { dock(dt); return; }
    if (TV.Touch.on) keepPace(dt, live);
    const wdt = dt * scale;
    cut = Math.max(0, cut - dt * 5.5); punch = Math.max(0, punch - dt * 5);
    if (warm > 0 && --warm === 0) { for (const type of Object.keys(TV.Looks.FOES)) if (!spare.has(type)) addSpare(type, type); TV.Corpses.clear(); TV.Wings.clear(); scene.remove(samples); samples = null; }
    const p = match.player, quiet = calm.matches;
    clouds.material.uniforms.time.value = clock; TV.Finishes.tick(clock, quiet);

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
      if (p.stunT > 0) want += Math.sin(clock * 2.6) * 0.035 * p.stunT / C.instability.broken; // unsteady on your feet
      roll = lerp(roll, quiet ? 0 : want, Math.min(1, dt * 9));
      shake = Math.max(0, shake - dt * 3.2);
      const sh = quiet ? 0 : shake * shake * 0.035;
      cam.rotation.set(p.viewPitch + Math.sin(clock * 71) * sh, p.viewYaw + Math.sin(clock * 83) * sh, roll, 'YXZ');
      const wantFov = TV.settings.fov + (quiet ? 0 : TV.clamp((p.speed - 10) * 0.6, 0, 13));
      const dances = !!p.emote && !p.dead;
      if (dances) { if (quiet) p.emote.to = p.emote.from; round = p.round; } else if (Math.abs(round) > 0.15) out = round = 0; // too far to come back from: straight to your own eyes
      out = quiet ? +dances : p.dead ? 0 : TV.clamp(out + (dances ? dt / 0.45 : -dt / 0.24), 0, 1);
      fovNow = lerp(fovNow, lerp(wantFov, Math.min(wantFov, 84), out), Math.min(1, dt * 8));
      if (match.watch) follow(match.watch.bot, a, match.watch.falls); else if (out) stepBack(p, quiet ? 1 : dt);
      if (p.grapple) beam(rope, ropeStart(x, y, z, right, p), p.grapple, 0.018);
    } else { // slow fly-round behind the menu
      out = 0;
      if (!quiet) orbit += dt * 0.04;
      cam.position.set(Math.sin(orbit + 0.6) * mood.view[0], mood.view[1], Math.cos(orbit + 0.6) * mood.view[0]);
      cam.lookAt(0, mood.view[2], 0);
      cam.rotateY(innerWidth > 820 ? 0.22 : 0);
      fovNow = 80;
    }
    // The setting is horizontal at 16:9; Three.js wants vertical.
    const zoom = quiet || !live ? 0 : punch * punch * 7;
    cam.fov = 2 * Math.atan(Math.tan((fovNow - zoom) * Math.PI / 360) / (16 / 9)) * 180 / Math.PI;
    cam.updateProjectionMatrix();
    sky.position.copy(cam.position);
    clouds.position.x = cam.position.x * 0.5; clouds.position.z = cam.position.z * 0.5;

    weather(dt, TV.Game && TV.Game.match || match, live);
    syncBots(match, a, wdt, live); syncSmears();
    kickUp(match, wdt); syncEffects(match, a, wdt);
    syncRings(dt); // these keep going through a freeze frame
    syncVigil(match, dt, live); syncKraken(match, a, wdt);
    TV.Corpses.tick(wdt); TV.Wings.tick(wdt);
    if (!live) rope.visible = false;
    const showHands = live && !p.dead && room * smooth(out) < 0.35;
    if (showHands) { showcase.root.visible = false; poseHands(p, dt); }
    handPass.enabled = showHands || (!live && poseShowcase(dt));
    hurtTint = Math.max(0, hurtTint - dt * 2.5);
    grade.uniforms.time.value = clock;
    grade.uniforms.hurt.value = hurtTint;
    grade.uniforms.cut.value = quiet ? 0 : cut;
    daze = lerp(daze, live && p.stunT > 0 && !p.dead ? 0.94 : 0, 1 - Math.exp(-dt * (p.stunT > 0 ? 30 : 7)));
    grade.uniforms.daze.value = daze; grade.uniforms.wide.value = cam.aspect;
    const spot = grade.uniforms.met.value;
    spot.z = 0;
    if (met && (met.t += dt) > 0.36) met = null;
    if (met) {
      cam.updateMatrixWorld();
      const at = new T.Vector3(met.x, met.y, met.z).applyMatrix4(cam.matrixWorldInverse), ahead = at.z < -0.05;
      at.applyMatrix4(cam.projectionMatrix);
      if (ahead) spot.set((at.x + 1) / 2, (at.y + 1) / 2, (1 - met.t / 0.36) * (quiet ? 0.5 : 1), met.seed);
    }
    composer.render(dt);
    keepShaders();
  }

  // The crate screen: the freight dock in place of the map, see vault.js
  function dock(dt) {
    const V = TV.Vault, quiet = calm.matches, view = composer.passes[0], u = grade.uniforms;
    TV.Finishes.tick(clock, quiet); V.tick(dt, quiet, V.free);
    view.scene = V.scene; view.camera = V.cam; handPass.enabled = false;
    u.time.value = clock; u.hurt.value = u.cut.value = u.daze.value = u.met.value.z = 0;
    composer.render(dt); keepShaders();
    view.scene = scene; view.camera = cam;
  }
  // Goes to the dock and back. The first time it has to be built, and its last few shaders with it
  function openDock(on) {
    if (on && !TV.Vault.built) TV.Vault.build({ T, grime, slats, hot });
    TV.Vault.on = on;
    if (!on) TV.Finishes.rest(Object.values(look.finish)); // nothing else needs to stay on the graphics card
  }

  // Three.js throws a shader away once nothing drawn needs it. The next body or blade to need it would have to build it again,
  // and everything stops while that happens: a moment on a fast computer, far longer on a slow one. So each one is held on to.
  function keepShaders() {
    for (const p of renderer.info.programs) if (!p.kept) { p.kept = true; p.usedTimes++; }
  }

  // Screen position of a world point; used by the HUD for threat markers.
  function project(x, y, z) {
    const v = new T.Vector3(x, y, z).applyMatrix4(cam.matrixWorldInverse);
    const behind = v.z > 0, dx = v.x, dy = v.y;
    v.applyMatrix4(cam.projectionMatrix);
    return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, on: !behind && Math.abs(v.x) < 1 && Math.abs(v.y) < 1, angle: Math.atan2(-dy, dx) };
  }

  const ASHEN = [0.05, 0.05, 0.06], EMBER = [2.6, 0.12, 0.16], WHITE = [1.4, 1.4, 1.5], GOLD = [1.9, 1.15, 0.4], HOT = [1.7, 1.6, 1.4];
  const jolt = (n) => { shake = Math.min(1.2, Math.max(shake, n)); };
  TV.on('shot', (e) => { if (e.player) { kick = 1; fired = true; jolt(0.25); } });
  let turnedAt = -9;
  TV.on('parry', (e) => {
    const again = clock - turnedAt < 0.25; turnedAt = clock;
    if (again) { jolt(0.3); guardKick = 1; shock(e, 1.8, 0.35, true); burst(e.x, e.y, e.z, WHITE, 5, 9, 0.2, 0.025); burst(e.x, e.y, e.z, EMBER, 3, 8, 0.25, 0.025); return; }
    jolt(e.perfect ? 1 : 0.6);
    if (e.perfect) { cut = 0.5; punch = 0.7; }
    guardKick = 1;
    shock(e, e.perfect ? 6 : 4, e.perfect ? 1.5 : 0.9, true);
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
  // If there are eyes on the weapon of whoever did it, they all snap open, and a heart in it races. hand: that person, when it isn't you
  TV.on('slain', (e) => {
    const v = views.get(e.hand), list = e.by === 'you' ? e.who !== 'you' && held && Object.values(held) : v && v.weapons;
    for (const w of list || []) TV.Weapons.alert(w);
  });
  TV.on('newMap', reset);

  // Hand the character over to become a body
  function fall(e) {
    const v = views.get(e.bot.id);
    if (!v || TV.Replay.on && !e.replay) return;
    views.delete(e.bot.id);
    for (const m of [v.rope, v.laser]) if (m) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
    v.root.remove(v.flare); v.flare.material.dispose();
    v.eyes.removeFromParent();
    if (v.along) v.root.rotation.set(v.tip, e.bot.yaw, 0);
    TV.Figures.look(v, 'hurt');
    scene.remove(v.root);
    for (const pair of v.kits.values()) for (const w of pair) if (!w.visible) w.removeFromParent();
    if (v.dye) redden(v, false);
    unedge(v);
    TV.Corpses.add(v.root, e, e.bot.vel);
    for (const m of v.owned) m.dispose();
  }

  TV.on('graze', (e) => burst(e.x, e.y, e.z, EMBER, 5, 6, 0.3, 0.05));
  TV.on('deflect', (e) => { shock(e, 3, 0.9); burst(e.x, e.y, e.z, WHITE, 14, 10, 0.3, 0.05); });
  TV.on('clash', (e) => {
    for (const b of e.both || [e.bot]) { const v = views.get(b.id); if (v) v.thrown = 0.3; }
    glare(e, e.far ? 2.4 : 0.6, (e.far ? 2.2 : 1.2) * (calm.matches ? 0.4 : 1)); shower(e, e.far ? 40 : 26, 14, 0.55); burst(e.x, e.y, e.z, HOT, 10, 6, 0.3, 0.018);
    if (e.far) return;
    jolt(1); punch = 0.8; guardKick = 1;
    shock(e, 4.5, 0.5, true);
    met = { x: e.x, y: e.y, z: e.z, t: 0, seed: Math.random() * 40 };
  });
  TV.on('destabilized', () => { jolt(1.2); cut = 1; punch = 1.5; });
  TV.on('parriedBack', () => { jolt(0.8); punch = 0.9; });
  TV.on('steadied', () => { punch = 0.6; });
  TV.on('refused', () => { guardKick = Math.max(guardKick, 0.7); });
  TV.on('broken', (e) => { const p = e.bot.pos; burst(p.x, p.y + 1.2, p.z, WHITE, 26, 11, 0.45, 0.05); burst(p.x, p.y + 1.2, p.z, EMBER, 30, 8, 0.6, 0.06); });
  TV.on('rage', (e) => { jolt(1); burst(e.x, e.y + 1, e.z, EMBER, 70, 15, 0.9, 0.09, 2); });
  TV.on('staggered', (e) => { const p = e.bot.pos; burst(p.x, p.y + 1.4, p.z, WHITE, 30, 10, 0.5, 0.06); });
  TV.on('round', () => { TV.Corpses.clear(); TV.Wings.clear(); hurtTint = 0; });
  TV.on('block', (e) => burst(e.x, e.y, e.z, WHITE, 8, 7, 0.25, 0.04));
  TV.on('impact', (e) => { if (onSnow(e)) burst(e.x, e.y, e.z, POWDER, 26, 4, 0.7, 0.035, 7); else burst(e.x, e.y, e.z, e.owner === 'bot' ? EMBER : [0.5, 0.5, 0.55], 5, 4, 0.35, 0.06); });
  TV.on('botLand', (e) => burst(e.x, e.y + 0.1, e.z, onSnow(e) ? POWDER : [0.12, 0.12, 0.13], 18, 7, 0.6, 0.12));
  TV.on('hurt', (e) => { jolt(0.5 + e.damage * 0.015); hurtTint = Math.min(1, hurtTint + 0.6); });
  TV.on('dash', () => jolt(0.3));
  TV.on('grapple', () => { hookPunch = 1; });
  TV.on('land', (e) => { landDip = Math.min(0.28, e.force * 0.012); const p = TV.Game.match && TV.Game.match.player.pos; if (p && onSnow(p)) burst(p.x, p.y + 0.1, p.z, POWDER, 40, 2 + e.force * 0.25, 0.7, 0.04, 6); });

  TV.Render = { get lost() { return lost; }, get pace() { return pace; }, get worn() { return look; }, init, reset, scrub, frame, setLight, card, spare, project, stage, spot, portrait, setStyle, openDock, setLook: (l) => setLook(TV.Looks.clean(l)), debug: () => ({ renderer, scene, hemi, moon, bloom, gunRig, bladeRig, cam, handCam }) };
})();

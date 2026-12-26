// Weapon finishes: what is painted on the pistol, the rifle and the blade. They come out of the Dead Drop, see crate.js.
// Each one is drawn on a flat side view of its weapon, in millimetres, with the barrel or the blade pointing right.
// weapons.js wraps the drawing around the real thing. A second drawing, on black, is what glows.
(() => {
  // From common to rare. They are named after the style ranks. odds: in a hundred crates. back: coins for one you already have
  const RANKS = {
    drift: { name: 'Drift', css: '#aeb9ca', odds: 50, back: 75 }, surge: { name: 'Surge', css: '#58c4ff', odds: 28, back: 100 }, sever: { name: 'Sever', css: '#b26bff', odds: 13.5, back: 150 },
    mach: { name: 'Mach', css: '#f2b33d', odds: 6, back: 300 }, terminal: { name: 'Terminal', css: '#ff3a4d', odds: 2.5, back: 750 },
  };
  const WEAPONS = { pistol: 'Pistol', rifle: 'Rifle', blade: 'Blade' };
  // The part of the drawing that is used: left, top, right, bottom, and dots for every millimetre
  const SHEETS = { pistol: [-72, -95, 188, 137, 4], rifle: [-344, -142, 730, 220, 1.9], blade: [-140, -70, 1100, 70, 1.65] };

  // fx: how much it mirrors what is around it, how much its colour turns with the light like oil on water, how strong the glow is.
  // flow: how far the glow is pushed about, how fast that runs, how fine it is along and across. Below 0 along: it jumps in rows,
  // like a bad signal. beat: the glow over time. eyes: it is covered in them, and they blink, see lids()
  const LIST = {
    hazard: { weapon: 'pistol', rank: 'drift', name: 'Mind the Drop', text: 'Warning paint from The Shaft. Nobody has read it in years.', fx: [0.12, 0, 0] },
    plaid: { weapon: 'pistol', rank: 'drift', name: 'Past Bedtime', text: 'Flannel, a moon and a few stars. Somebody should be asleep.', fx: [0, 0, 0.9] },
    tarmac: { weapon: 'rifle', rank: 'drift', name: 'Hard Shoulder', text: 'Tarmac and lane paint, lifted off the Black Mile.', fx: [0, 0, 1.6] },
    snow: { weapon: 'rifle', rank: 'drift', name: 'First Snow', text: 'Deadfall, before anybody has run through it.', fx: [0, 0, 0] },
    gauze: { weapon: 'blade', rank: 'drift', name: 'Field Dressing', text: 'Hush\'s bandages. They have been used before.', fx: [0.25, 0, 0] },
    carpet: { weapon: 'pistol', rank: 'surge', name: 'Closing Time', text: 'The carpet of the Dead Mall, as loud as the day it shut.', fx: [0, 0, 0.55] },
    signal: { weapon: 'rifle', rank: 'surge', name: 'No Signal', text: 'The last thing the screen showed.', fx: [0.1, 0, 1.1], flow: [0.09, 9, -1, 60], beat: (t) => (Math.sin(t * 1.7) * Math.sin(t * 4.3) > 0.9 ? 0.25 : 0.85 + 0.15 * Math.sin(t * 31)) },
    windows: { weapon: 'blade', rank: 'surge', name: 'Insomnia', text: 'Every window on the Skyline with somebody still awake.', fx: [0.18, 0, 1.7] },
    petrol: { weapon: 'blade', rank: 'surge', name: 'Petrol', text: 'Rain on spilt fuel. The colour depends on where you stand.', fx: [0.85, 1, 0] },
    bones: { weapon: 'pistol', rank: 'sever', name: 'Bare Bones', text: 'Marrow painted this one. The fingers fit over yours.', fx: [0.05, 0, 0] },
    feathers: { weapon: 'rifle', rank: 'sever', name: 'Bird of Prey', text: 'Barred like a kestrel, from the beak to the tail.', fx: [0.16, 0, 0] },
    glass: { weapon: 'blade', rank: 'sever', name: 'Stained', text: 'The windows of Requiem, leaded back together.', fx: [0.35, 0, 1.7], flow: [0.004, 0.25, 9, 3], beat: (t) => 0.82 + 0.18 * Math.sin(t * 0.9) },
    storm: { weapon: 'pistol', rank: 'mach', name: 'Thunderhead', text: 'A storm front, with the lightning still in it.', fx: [0.1, 0, 1.5], beat: (t) => { const n = Math.floor(t / 1.9), at = t - n * 1.9 - (n * 7919 % 100) / 130, hit = (s) => (at > s ? Math.exp(-(at - s) * 9) : 0); return 0.2 + 0.8 * Math.max(hit(0), hit(0.11), hit(0.42) * 0.7); } },
    vigil: { weapon: 'rifle', rank: 'mach', name: 'Long Stare', text: 'The Vigil have been watching this one. Now it watches back.', fx: [0.12, 0, 2.1], beat: (t) => 0.62 + 0.38 * Math.sin(t * 1.6), eyes: true },
    reentry: { weapon: 'blade', rank: 'terminal', name: 'Re-entry', text: 'What a blade looks like after falling all the way down.', fx: [0.12, 0, 3], flow: [0.17, 1.9, 7, 1.6], beat: (t) => 0.93 + 0.07 * Math.sin(t * 17) * Math.sin(t * 7.3) },
  };
  const has = (weapon, id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(LIST, id) && LIST[id].weapon === weapon;
  const of = (weapon) => Object.keys(LIST).filter((id) => LIST[id].weapon === weapon);

  // ---------- Things to paint with ----------
  const { PI, sin, cos, min, max, floor } = Math;
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
  function random(seed) {
    return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // Soft clouds in grey that can be laid side by side, and fine grain
  let clouds = null, grain = null;
  function tiles() {
    if (clouds) return;
    const N = 256, R = random(11), sum = new Float32Array(N * N);
    for (let cells = 4, loud = 0.5; cells <= 64; cells *= 2, loud *= 0.55) {
      const v = Float32Array.from({ length: cells * cells }, R), size = N / cells, ease = (t) => t * t * (3 - 2 * t);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = floor(x / size), j = floor(y / size), f = ease(x / size - i), k = ease(y / size - j), a = v[j * cells + i], b = v[j * cells + (i + 1) % cells], c = v[(j + 1) % cells * cells + i], d = v[(j + 1) % cells * cells + (i + 1) % cells];
        sum[y * N + x] += loud * (a + (b - a) * f + (c - a) * k + (a - b - c + d) * f * k);
      }
    }
    const tile = (value) => { const c = canvas(N, N), g = c.getContext('2d'), im = g.createImageData(N, N); for (let i = 0; i < N * N; i++) { im.data.fill(value(i), i * 4, i * 4 + 3); im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); return c; };
    clouds = tile((i) => 255 * min(1, max(0, (sum[i] / 1.06 - 0.5) * 2.1 + 0.5))); grain = tile(() => 255 * R());
  }
  // Lays a tile over everything. size: how many millimetres one is wide. wide: stretched along the weapon
  function cover(g, tile, size, how, alpha, wide = 1) {
    tiles();
    g.save(); g.globalCompositeOperation = how; g.globalAlpha = alpha;
    const p = g.createPattern(tile === 'grain' ? grain : clouds, 'repeat'); p.setTransform(new DOMMatrix().scale(size * wide / 256, size / 256));
    g.fillStyle = p; g.fillRect(-400, -200, 1700, 500); g.restore();
  }
  const fill = (g, color) => { g.fillStyle = color; g.fillRect(-400, -200, 1700, 500); };
  const down = (g, y0, y1, ...stops) => { const q = g.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => q.addColorStop(i / (stops.length - 1), c)); return q; };
  const line = (g, pts, width, color) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const shape = (g, pts, color) => { g.fillStyle = color; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const dot = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  // Where it has been carried and dropped: fine scratches, and chips along a line where the paint is gone
  function scuffs(g, R, n, [x0, y0, x1, y1], color = 'rgba(200,205,215,.16)') {
    for (let i = 0; i < n; i++) { const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0), a = R() * 0.7 - 0.35 + (R() < 0.2 ? 1.2 : 0), l = 3 + R() * R() * 26; line(g, [[x, y], [x + cos(a) * l, y + sin(a) * l]], 0.15 + R() * 0.3, color); }
  }
  function chips(g, R, n, x0, x1, y, color = '#8d929c') {
    for (let i = 0; i < n; i++) { const x = x0 + R() * (x1 - x0), w = 0.6 + R() * R() * 6, h = 0.5 + R() * R() * 3; shape(g, [[x, y - h], [x + w * 0.4, y - h * (0.4 + R() * 0.8)], [x + w, y - h * 0.3], [x + w * (0.6 + R() * 0.6), y + h * (0.4 + R())], [x + w * 0.2, y + h * R()]], color); }
  }

  // ---------- The paintings ----------
  // g: the paint. l: the light, already black. R: chance, the same every time. Everything that isn't painted is as g was left.
  // With eyes, g has all of them open. s: the same again with all of them shut. eyes: to be filled with where they are
  const PAINT = {
    hazard(g, l, R) {
      fill(g, '#26282d');
      g.save(); g.beginPath(); g.rect(-80, -100, 280, 77.5); g.clip();
      fill(g, '#cf9310');
      for (let x = -150; x < 260; x += 31) shape(g, [[x, 0], [x + 15.5, 0], [x + 115.5, -100], [x + 100, -100]], '#101012');
      g.restore();
      g.fillStyle = '#0b0b0c'; g.fillRect(-80, -23.5, 280, 2.4);
      for (let i = 0; i < 3; i++) shape(g, [[64 + i * 22, -17], [80 + i * 22, -17], [72 + i * 22, -5]], '#cf9310');
      cover(g, 'clouds', 70, 'multiply', 0.55); cover(g, 'clouds', 22, 'overlay', 0.4); cover(g, 'grain', 60, 'overlay', 0.16);
      chips(g, R, 46, -40, 172, -73); chips(g, R, 26, -40, 170, -25); chips(g, R, 14, 152, 172, -48); chips(g, R, 16, -48, 20, 20);
      scuffs(g, R, 60, [-50, -80, 175, 110]);
    },

    plaid(g, l, R) {
      fill(g, '#a01f31');
      const bands = [[0, 8.5, '#131c3a', 0.74], [11, 1.2, '#d8cbab', 0.8], [15, 3.4, '#0d1020', 0.55], [24, 1.2, '#cf9a30', 0.75]];
      for (const [at, w, color, a] of bands) { g.globalAlpha = a; g.fillStyle = color; for (let k = -7; k < 10; k++) { g.fillRect(-400, k * 32 + at, 1700, w); g.fillRect(k * 32 + at + 4, -200, w, 500); } }
      g.globalAlpha = 0.16;
      for (let x = -330; x < 330; x += 1.5) line(g, [[x, -100], [x + 240, 140]], 0.6, '#000');
      g.globalAlpha = 1;
      g.fillStyle = down(g, -95, -23, '#0a1024', '#1b2750'); g.fillRect(-80, -100, 280, 77);
      g.fillStyle = '#e6d9ba'; g.fillRect(-80, -23.4, 280, 1.2);
      const moon = (c, color) => { c.save(); c.beginPath(); c.rect(-80, -100, 280, 77); c.moveTo(119, -51); c.arc(107, -51, 12.5, 0, 7, true); c.clip('evenodd'); dot(c, 101, -48, 14, color); c.restore(); };
      moon(g, '#f1e3b4'); moon(l, '#5c5232');
      const star = (c, x, y, r, color) => { c.fillStyle = color; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2, q = i % 2 ? r * 0.45 : r; c.lineTo(x + cos(a) * q, y + sin(a) * q); } c.fill(); };
      for (const [x, y, r] of [[136, -59, 4.2], [66, -62, 3.4], [80, -36, 2.6], [36, -45, 4.4], [8, -63, 3], [-18, -40, 3.6], [150, -36, 2.8], [52, -32, 1.8], [122, -34, 1.6], [-4, -34, 1.6], [20, -69, 1.6]]) { star(g, x, y, r, '#f1e3b4'); star(l, x, y, r, '#4a4228'); }
      cover(g, 'clouds', 60, 'soft-light', 0.5); cover(g, 'grain', 50, 'overlay', 0.2);
    },

    tarmac(g, l, R) {
      fill(g, '#2b2c30');
      for (let i = 0; i < 5200; i++) { const v = 30 + R() * 85; g.fillStyle = `rgba(${v},${v},${v + 5},.75)`; g.fillRect(-344 + R() * 1074, -142 + R() * 362, 0.5 + R() * 1.6, 0.5 + R() * 1.3); }
      cover(g, 'clouds', 150, 'multiply', 0.5);
      const worn = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); for (let i = 0; i < w * h / 7; i++) { g.fillStyle = `rgba(38,39,43,${0.4 + R() * 0.6})`; g.fillRect(x + R() * w, y + R() * h, 0.4 + R() * 1.8, 0.4 + R() * 1.1); } };
      worn(-344, -45, 1074, 5, '#d8d8d2');
      for (let x = -320; x < 730; x += 96) {
        worn(x, -14, 58, 9, '#d8d8d2');
        g.fillStyle = '#5b5d63'; g.fillRect(x + 69, -14.5, 16, 9.5); // a cat's eye in every gap
        for (const q of [73.5, 80.5]) { dot(g, x + q, -9.8, 2.6, '#ffb347'); dot(l, x + q, -9.8, 2.6, '#ff8a1e'); dot(l, x + q, -9.8, 1.2, '#ffe0a0'); }
      }
      worn(-344, 24, 1074, 2.8, '#c98d14'); worn(-344, 30, 1074, 2.8, '#c98d14');
      for (const [x, y, k] of [[-250, 20, 1], [60, 120, 0.7], [360, 30, 1.2]]) { // skid marks, and cracks filled with tar
        g.globalAlpha = 0.6; for (const o of [0, 11]) { g.beginPath(); g.strokeStyle = '#0a0a0b'; g.lineWidth = 5.5; g.ellipse(x, y + o - 80 * k, 170 * k, 86 * k, 0.12, 0.25, 1.5); g.stroke(); }
        g.globalAlpha = 1;
      }
      for (let i = 0; i < 9; i++) { let x = -330 + i * 122 + R() * 40, y = -60; const pts = [[x, y]]; while (y < 200) { x += R() * 16 - 8; y += 5 + R() * 9; pts.push([x, y]); } g.lineJoin = 'round'; line(g, pts, 1.7, '#08080a'); }
      cover(g, 'grain', 110, 'overlay', 0.2);
    },

    snow(g, l, R) {
      g.fillStyle = down(g, -60, 200, '#27496d', '#0c1626'); g.fillRect(-400, -200, 1700, 500);
      const pine = (x, foot, tall, dark, light) => {
        const tiers = 6;
        for (let i = 0; i < tiers; i++) {
          const y = foot - tall * (1 - (i + 1.2) / (tiers + 0.4)), w = tall * 0.06 + tall * 0.3 * (i + 0.6) / tiers, h = tall * 0.24;
          for (const s of [-1, 1]) shape(g, [[x, y - h], [x + s * w * 0.5, y - h * 0.3], [x + s * w, y + R()], [x + s * w * 0.55, y - h * 0.1], [x + s * w * 0.3, y + h * 0.12], [x, y]], dark);
          if (light) for (const s of [-1, 1]) shape(g, [[x + s * w * 0.1, y - h * 0.78], [x + s * w * 0.55, y - h * 0.36], [x + s * w, y], [x + s * w * 0.55, y - h * 0.14], [x + s * w * 0.2, y - h * 0.3]], light);
        }
        g.fillStyle = dark; g.fillRect(x - tall * 0.03, foot - tall * 0.06, tall * 0.06, tall * 0.1);
      };
      for (let x = -340; x < 730; x += 12 + R() * 9) pine(x, 12 + R() * 4, 27 + R() * 14, '#3a6288');
      for (let x = -346; x < 730; x += 25 + R() * 24) pine(x, 27 + R() * 5, 38 + R() * 20, '#070c14', '#cad6e3');
      // Snow lies on top of the gun, under the trees, and thick at the bottom of the grip and the magazine
      const cap = (y, amp, color, low) => { const wave = (x) => y + (sin(x * 0.05) * 0.5 + sin(x * 0.021 + 1.3) + sin(x * 0.13) * 0.3) * amp + (!low && sin(x * 0.37) > 0.72 ? 5 : 0); g.fillStyle = color; g.beginPath(); g.moveTo(-360, low || -150); for (let x = -360; x <= 740; x += 5) g.lineTo(x, wave(x)); g.lineTo(740, low || -150); g.fill(); };
      cap(-34, 3, '#7391b2'); cap(-37, 3, '#a4b4c6');
      cap(25, 2, '#b9c8d8', 44); cap(31, 2, '#7f9dbd', 48); cap(37, 3, '#1d3552', 210); cap(118, 5, '#7f9dbd', 260); cap(122, 5, '#aab9c9', 260);
      for (let i = 0; i < 480; i++) dot(g, -340 + R() * 1070, -32 + R() * 160, 0.35 + R() * R() * 1.7, `rgba(235,243,252,${0.35 + R() * 0.6})`);
      cover(g, 'clouds', 90, 'soft-light', 0.35); cover(g, 'grain', 90, 'overlay', 0.1);
    },
    gauze(g, l, R) {
      fill(g, '#8c939e');
      for (let i = 0; i < 620; i++) { const y = -70 + R() * 140; line(g, [[-140, y], [1100, y]], 0.12 + R() * 0.5, R() < 0.5 ? 'rgba(20,22,28,.22)' : 'rgba(235,240,250,.14)'); }
      cover(g, 'clouds', 240, 'multiply', 0.65); scuffs(g, R, 110, [500, -32, 1090, 30], 'rgba(15,16,20,.4)');
      const strip = (x, w, lean, tone) => {
        const a = [[x, 60], [x + w, 60], [x + w + lean, -60], [x + lean, -60]];
        shape(g, a.map(([p, q]) => [p + 2.4, q]), 'rgba(0,0,0,.6)'); shape(g, a, tone);
        g.save(); g.beginPath(); a.forEach(([p, q], i) => (i ? g.lineTo(p, q) : g.moveTo(p, q))); g.clip();
        for (let i = 0; i <= w / 1.7; i++) line(g, [[x + i * 1.7, 60], [x + i * 1.7 + lean, -60]], 0.4, 'rgba(70,58,44,.42)');
        for (let y = -60; y < 60; y += 1.7) line(g, [[x - 20, y], [x + w + lean + 20, y]], 0.4, 'rgba(70,58,44,.32)');
        line(g, [[x + w - 1, 60], [x + w + lean - 1, -60]], 1.3, 'rgba(255,250,235,.45)'); line(g, [[x + 0.8, 60], [x + lean + 0.8, -60]], 1.5, 'rgba(60,48,38,.5)');
        g.restore();
      };
      for (let x = -150, i = 0; x < 555; x += 21 + R() * 5, i++) strip(x, 25 + R() * 3, i % 5 === 3 ? -10 : 13 + R() * 6, ['#cfc6b3', '#c4bba7', '#d8d0bf', '#bcb29d'][i % 4]);
      for (let i = 0; i < 26; i++) { let x = 575 + R() * 8, y = -26 + R() * 50; const pts = [[x, y]]; for (let k = 0; k < 5; k++) { x += 3 + R() * 6; y += R() * 5 - 2.5; pts.push([x, y]); } line(g, pts, 0.45, '#cfc6b3'); }
      // It has soaked through in places. Every stain is a lot of small ones that ran together
      g.globalCompositeOperation = 'multiply';
      for (const [x, y, r] of [[205, -6, 24], [232, 9, 13], [384, 2, 30], [414, -12, 14], [500, 10, 19], [52, 4, 9], [543, -8, 25]]) {
        const blots = Array.from({ length: 34 }, () => { const a = R() * 2 * PI, q = R() ** 0.7 * r; return [x + cos(a) * q * 1.5, y + sin(a) * q * 0.8, r * (0.16 + R() * 0.3) * (1.15 - q / r * 0.7)]; });
        for (const [k, color] of [[1.3, 'rgba(196,120,104,.2)'], [1, 'rgba(142,30,34,.17)'], [0.66, 'rgba(96,10,20,.2)']]) for (const [a, b, q] of blots) dot(g, a, b, q * k, color);
      }
      g.globalCompositeOperation = 'source-over';
      g.save(); g.globalAlpha = 0.85; g.fillStyle = '#5e0a14'; g.beginPath(); g.moveTo(590, -36); // and it has run down from the edge
      for (let x = 590; x < 1010; x += 2) { const n = sin(x * 0.071) + sin(x * 0.163 + 2) + sin(x * 0.029 + 1); g.lineTo(x, -26 + sin(x * 0.013) * 3 + max(0, n - 0.9) ** 1.6 * 13 - max(0, x - 860) * 0.05); }
      g.lineTo(1010, -36); g.fill(); g.restore();
      for (let i = 0; i < 26; i++) { const x = 600 + R() * 440; dot(g, x, -20 + R() * R() * 40, 0.4 + R() * R() * 2, 'rgba(94,10,20,.85)'); }
      cover(g, 'grain', 120, 'overlay', 0.16);
    },

    carpet(g, l, R) {
      fill(g, '#1a1238');
      for (let i = 0; i < 2600; i++) { g.fillStyle = ['rgba(120,90,220,.4)', 'rgba(10,6,24,.6)', 'rgba(60,40,140,.55)'][i % 3]; g.fillRect(-72 + R() * 260, -95 + R() * 232, 0.7, 0.7); }
      const INK = ['#ff3d8f', '#22d9cb', '#ffd036', '#7d63ff', '#ff7430'], spots = [];
      for (let y = -92, r = 0; y < 140; y += 19, r++) for (let x = -76 + (r % 2) * 13; x < 195; x += 26) spots.push([x + R() * 8 - 4, y + R() * 6 - 3]);
      g.lineCap = l.lineCap = 'round'; g.lineJoin = l.lineJoin = 'round';
      spots.forEach(([x, y], i) => {
        const color = INK[floor(R() * 5)], turn = R() * 6.28, kind = i % 6, size = 0.8 + R() * 0.35;
        for (const c of [g, l]) {
          c.save(); c.translate(x, y); c.rotate(turn); c.scale(size, size); c.strokeStyle = c.fillStyle = color; c.lineWidth = 2.5; c.beginPath();
          if (kind === 0) { for (let k = 0; k <= 24; k++) c.lineTo(-11 + k * 0.92, sin(k * 0.8) * 3.6); c.stroke(); } // squiggle
          else if (kind === 1) { c.moveTo(-7, 6); c.lineTo(7, 6); c.lineTo(0, -7); c.closePath(); c.stroke(); }
          else if (kind === 2) { for (let k = 0; k < 6; k++) c.lineTo(-10 + k * 4, k % 2 ? -4 : 4); c.stroke(); }
          else if (kind === 3) { c.arc(0, 0, 6.5, 0, PI); c.fill(); }
          else if (kind === 4) { c.arc(0, 0, 5.2, 0, 7); c.stroke(); }
          else { c.moveTo(-2, -9); c.lineTo(5, -9); c.lineTo(1.4, -2); c.lineTo(6, -2); c.lineTo(-4, 10); c.lineTo(-1, 1.4); c.lineTo(-5.400, 1.4); c.fill(); }
          c.restore();
        }
      });
      for (let i = 0; i < 230; i++) { const x = -72 + R() * 260, y = -95 + R() * 232, color = INK[i % 5]; for (const c of [g, l]) dot(c, x, y, 0.5 + (i % 4) * 0.22, color); }
      cover(g, 'grain', 40, 'overlay', 0.3); cover(g, 'clouds', 80, 'multiply', 0.3);
    },

    signal(g, l, R) {
      fill(g, '#0a0a0e');
      const BARS = ['#c9c9cc', '#c4c21a', '#18bfc4', '#17b52c', '#bd1fc0', '#c21a22', '#1f2bd0'];
      for (let y = -142; y < 220;) {
        const h = 1.5 + R() * R() * 17, slip = (R() - 0.5) * (R() < 0.35 ? 340 : 26), on = R();
        for (const c of [g, l]) {
          c.globalAlpha = c === l ? 0.42 : 1;
          if (on < 0.66) for (let i = -4; i < 24; i++) { c.fillStyle = BARS[((i % 7) + 7) % 7]; c.fillRect(-344 + i * 52 + slip, y, 52.5, h); } // the test picture, torn sideways
          else if (on < 0.74) { c.fillStyle = '#e8ecff'; c.fillRect(-344 + R() * 500, y, 120 + R() * 500, min(h, 3)); }
          c.globalAlpha = 1;
        }
        if (on >= 0.66) for (let i = 0; i < h * 90; i++) { const x = -344 + R() * 1074, v = floor(60 + R() * 195), w = 0.8 + R() * 5; for (const c of [g, l]) { c.fillStyle = `rgba(${v},${v},${v + 10},${c === l ? 0.4 : 0.85})`; c.fillRect(x, y + R() * h, w, 0.8); } }
        y += h + (R() < 0.3 ? 1.2 : 0);
      }
      for (const c of [g, l]) { c.fillStyle = 'rgba(0,0,4,.5)'; for (let y = -142; y < 220; y += 2.6) c.fillRect(-400, y, 1700, 1.15); }
      const dark = (x0, x1, y0, y1) => { for (const c of [g, l]) { c.fillStyle = 'rgba(6,6,9,.86)'; c.fillRect(x0, y0, x1 - x0, y1 - y0); } }; // parts of the screen are dead
      dark(-344, -180, -142, 220); dark(-100, 14, -4, 220); dark(196, 262, -60, 60); dark(490, 730, -142, 220); dark(80, 180, -142, -51);
      cover(g, 'clouds', 200, 'multiply', 0.35);
    },

    windows(g, l, R) {
      g.fillStyle = down(g, -34, 30, '#050712', '#141b40', '#5a3560'); g.fillRect(-400, -200, 1700, 500);
      for (let i = 0; i < 150; i++) dot(g, 130 + R() * 970, -34 + R() * 24, 0.25 + R() * 0.55, `rgba(220,228,255,${0.3 + R() * 0.7})`);
      const LIT = [['#ffce7a', '#d98a2c'], ['#ffce7a', '#d98a2c'], ['#ffe2a8', '#c9973f'], ['#fff0cf', '#c9a469'], ['#a7dcff', '#3f86c4']];
      const tower = (x, w, top, color, lit, size, bright) => {
        g.fillStyle = color; g.fillRect(x, top, w, 90);
        if (bright) { g.fillStyle = 'rgba(150,170,235,.4)'; g.fillRect(x, top, w, 0.7); g.fillRect(x, top, 0.7, 90); }
        const n = max(1, floor((w - size * 0.6) / (size * 1.75))), pad = (w - n * size * 1.75 + size * 0.75) / 2;
        for (let y = top + size * 1.1; y < 34; y += size * 2) for (let i = 0; i < n; i++) {
          const q = x + pad + i * size * 1.75;
          if (R() > lit) { if (bright) { g.fillStyle = 'rgba(120,140,210,.16)'; g.fillRect(q, y, size, size * 1.25); } continue; }
          const [paint, glow] = R() < 0.03 ? ['#ff5d6c', '#e01c36'] : LIT[floor(R() * LIT.length)];
          g.fillStyle = paint; g.fillRect(q, y, size, size * 1.25); l.globalAlpha = (bright ? 0.6 : 0.3) + R() * 0.4; l.fillStyle = glow; l.fillRect(q - 0.3, y - 0.3, size + 0.6, size * 1.25 + 0.6); l.globalAlpha = 1;
        }
      };
      for (let x = 126; x < 1100;) { const w = 15 + R() * 16; tower(x, w, -6 - R() * 17, '#1a2148', 0.13, 1.4); x += w + 1; }
      l.fillStyle = 'rgba(0,0,0,.35)'; l.fillRect(-140, -70, 1240, 140);
      const tall = [];
      for (let x = 132; x < 1100;) { const w = 17 + R() * 20, top = 12 - R() ** 0.8 * 33; tower(x, w, top, '#04050b', 0.36, 2.7, true); if (top < -13) tall.push([x + w * (0.3 + R() * 0.4), top]); x += w + 2 + R() * 9; }
      for (const [x, y] of tall) { g.fillStyle = '#04050b'; g.fillRect(x - 0.4, y - 7, 0.8, 7); dot(g, x, y - 7.5, 1.1, '#ff5264'); dot(l, x, y - 7.5, 1.5, '#ff2036'); } // the lights that keep aircraft away
      fill2(g, -140, 128, '#15161c'); g.fillStyle = '#ffce7a'; g.fillRect(108.5, -60, 1.6, 120); fill2(l, -140, 128, '#000');
      cover(g, 'grain', 70, 'overlay', 0.1);
    },
    petrol(g, l, R) { // here light and dark are how thick the film is, see the shader. The dark grip has none
      fill(g, '#8a8a8e'); cover(g, 'clouds', 420, 'overlay', 0.9, 2.2); cover(g, 'clouds', 150, 'overlay', 0.45, 2.6);
      for (let i = 0; i < 22; i++) { g.beginPath(); const y0 = -40 + R() * 80, a = 3 + R() * 9, f = 0.003 + R() * 0.007, p = R() * 7; for (let x = 120; x < 1110; x += 8) g.lineTo(x, y0 + sin(x * f + p) * a + sin(x * f * 2.7 + p) * a * 0.3); g.strokeStyle = R() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.08)'; g.lineWidth = 1 + R() * 7; g.stroke(); }
      for (let i = 0; i < 30; i++) { const x = 140 + R() * 950, y = -30 + R() * 58, r = 1.5 + R() * R() * 9; g.beginPath(); g.ellipse(x, y, r * 1.6, r, 0, 0, 7); g.fillStyle = 'rgba(0,0,0,.1)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 0.8; g.stroke(); }
      fill2(g, -140, 128, '#1b1c21');
    },
    bones(g, l, R) {
      fill(g, '#111114'); cover(g, 'clouds', 80, 'overlay', 0.5); cover(g, 'grain', 40, 'overlay', 0.18);
      const IVORY = '#cdc1a5', SHADE = 'rgba(104,82,52,.75)';
      g.lineCap = 'round'; g.lineJoin = 'round';
      const inked = (draw) => { for (const [w, c] of [[2.6, '#000'], [0, IVORY]]) draw(w, c); };
      const bone = (x0, y0, x1, y1, r) => { // a shaft with a knuckle at both ends
        const a = Math.atan2(y1 - y0, x1 - x0), nx = -sin(a) * r * 0.62, ny = cos(a) * r * 0.62;
        inked((w, c) => { line(g, [[x0, y0], [x1, y1]], r * 1.25 + w, c); for (const [x, y] of [[x0, y0], [x1, y1]]) for (const s of [-1, 1]) dot(g, x + nx * s, y + ny * s, r * 0.72 + w / 2, c); });
        line(g, [[x0 + nx * 0.7, y0 + ny * 0.7], [x1 + nx * 0.7, y1 + ny * 0.7]], r * 0.3, SHADE);
      };
      // Ribs along the slide, hung from a spine
      for (let x = 158; x > 14; x -= 14.5) {
        inked((w, c) => { g.strokeStyle = c; g.lineWidth = 3.1 + w; g.beginPath(); g.moveTo(x, -61); g.bezierCurveTo(x + 10, -57, x + 9, -37, x - 5, -25.5); g.stroke(); });
        g.strokeStyle = SHADE; g.lineWidth = 0.7; g.beginPath(); g.moveTo(x - 0.6, -58); g.bezierCurveTo(x + 7.4, -54, x + 6.600, -38, x - 5.500, -27); g.stroke();
      }
      for (let x = 163; x > 14; x -= 14.5) {
        inked((w, c) => { shape(g, [[x - 5 - w / 2, -66 - w / 2], [x + 5 + w / 2, -66 - w / 2], [x + 4 + w / 2, -58 + w / 2], [x - 4 - w / 2, -58 + w / 2]], c); shape(g, [[x - 2 - w / 2, -65], [x + 2.6 + w / 2, -65], [x - 5, -75 - w / 2]], c); });
        line(g, [[x - 3.600, -59.600], [x + 3.600, -59.600]], 0.9, SHADE);
      }
      // A skull at the back of it, looking at whoever holds it
      inked((w, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(-9, -53, 17 + w / 2, 14.5 + w / 2, 0, 0, 7); g.fill(); shape(g, [[-22 - w / 2, -46], [3 + w / 2, -46], [0 + w / 2, -27 + w / 2], [-18 - w / 2, -27 + w / 2]], c); });
      for (const [x, y, a, b, t] of [[-17, -49.500, 4.600, 5, 0.2], [-2.500, -49.500, 4.600, 5, -0.2]]) { g.fillStyle = '#0a0a0c'; g.beginPath(); g.ellipse(x, y, a, b, t, 0, 7); g.fill(); }
      shape(g, [[-9.800, -44], [-12.200, -39], [-7.400, -39]], '#0a0a0c'); for (let i = 0; i < 6; i++) line(g, [[-17 + i * 3.200, -35.500], [-17 + i * 3.200, -28.500]], 0.7, '#0a0a0c'); line(g, [[-19, -32], [1, -32]], 0.6, '#0a0a0c');
      g.strokeStyle = SHADE; g.lineWidth = 0.8; g.beginPath(); g.arc(-9, -53, 13.500, 0.5, 2.4); g.stroke(); line(g, [[-3, -66], [-5, -61], [-2, -58]], 0.5, SHADE);
      // Three fingers round the grip, and one on the frame along the trigger
      for (let k = 0; k < 4; k++) { const y = 25 + k * 21, x = 15 - k * 3; bone(x, y, x - 14, y - 1, 5.200); bone(x - 18, y - 1, x - 32, y + 2, 5.600); bone(x - 36, y + 2.500, x - 52, y + 6, 6.200); }
      bone(134, -10, 112, -11, 5); bone(107, -11, 82, -11, 5.400); bone(77, -11, 46, -10, 5.800); bone(41, -10, 6, -9, 6.200);
    },

    feathers(g, l, R) {
      fill(g, '#1b120d');
      const mixed = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join()})`;
      // One feather, its tip to the left. kind: slate for the head, rust for the back, tail for the stock
      const feather = (x, y, long, wide, kind) => {
        const t = R(), base = kind === 'rust' ? mixed([138, 66, 28], [176, 96, 44], t) : mixed([70, 84, 102], [108, 126, 146], t), tip = -long * 0.62;
        g.save(); g.translate(x, y); g.rotate((R() - 0.5) * 0.14);
        const outline = () => { g.beginPath(); g.moveTo(long * 0.5, -wide * 0.2); g.bezierCurveTo(long * 0.2, -wide * 0.56, tip * 0.6, -wide * 0.56, tip, -wide * 0.06); g.quadraticCurveTo(tip * 1.02, 0, tip, wide * 0.06); g.bezierCurveTo(tip * 0.6, wide * 0.56, long * 0.2, wide * 0.56, long * 0.5, wide * 0.2); g.closePath(); };
        outline(); g.lineWidth = 7; g.strokeStyle = 'rgba(10,6,4,.32)'; g.stroke(); g.lineWidth = 3.4; g.strokeStyle = 'rgba(10,6,4,.6)'; g.stroke(); // what it throws on the ones beneath
        g.fillStyle = base; g.fill(); g.clip();
        const edge = g.createLinearGradient(tip, 0, tip * 0.55, 0); edge.addColorStop(0, '#efdfc0'); edge.addColorStop(0.24, '#e3cda6'); edge.addColorStop(0.32, 'rgba(227,205,166,0)'); g.fillStyle = edge; g.fillRect(tip * 1.1, -wide, long, wide * 2);
        g.fillStyle = '#130d0b';
        if (kind === 'tail') g.fillRect(tip * 0.74, -wide, long * 0.24, wide * 2);
        else for (const q of kind === 'rust' ? [-0.34, -0.06] : [-0.36]) { g.beginPath(); g.moveTo((q - 0.075) * long, 0); g.quadraticCurveTo(q * long, -wide * 0.24, (q + 0.12) * long, -wide * 0.6); g.lineTo((q + 0.2) * long, -wide * 0.6); g.quadraticCurveTo((q + 0.1) * long, -wide * 0.14, (q + 0.05) * long, 0); g.quadraticCurveTo((q + 0.1) * long, wide * 0.14, (q + 0.2) * long, wide * 0.6); g.lineTo((q + 0.12) * long, wide * 0.6); g.quadraticCurveTo(q * long, wide * 0.24, (q - 0.075) * long, 0); g.fill(); }
        g.lineWidth = 0.45; for (let q = -0.62; q < 0.5; q += 0.035) { g.strokeStyle = R() < 0.5 ? 'rgba(255,240,215,.16)' : 'rgba(10,5,2,.24)'; g.beginPath(); g.moveTo(q * long + long * 0.2, -wide * 0.6); g.quadraticCurveTo(q * long + long * 0.05, -wide * 0.15, q * long, 0); g.quadraticCurveTo(q * long + long * 0.05, wide * 0.15, q * long + long * 0.2, wide * 0.6); g.stroke(); }
        line(g, [[tip * 0.96, 0], [long * 0.5, 0]], 1.1, '#e9d6ae');
        g.restore();
      };
      // Laid from the tail forward, so that each covers the root of the one behind it
      for (let x = -372, r = 0; x < 780; x += 31, r++) for (let y = -160 + (r % 2) * 17; y < 225; y += 34) { const at = x + (R() - 0.5) * 26; feather(x + R() * 5, y + R() * 3, 84, 40, at > 268 ? 'slate' : at < -196 ? 'tail' : 'rust'); }
      cover(g, 'clouds', 160, 'soft-light', 0.5);
    },
    glass(g, l, R) {
      fill(g, '#0b0b0e');
      const PANES = ['#a3122a', '#a3122a', '#1d3fc0', '#1d3fc0', '#d0861a', '#14724c', '#5e2a96', '#9fc6d6'];
      const pane = (pts, color) => { shape(g, pts, color); l.globalAlpha = 0.42 + R() * 0.4; shape(l, pts, color); l.globalAlpha = 1; };
      const LEAD = 1.5;
      for (let x = 132, n = 0; x < 1100; x += 106, n++) { // pointed windows, one after another up the blade
        const w = 98, half = 33, top = (t) => half * (t < 0.52 ? 1 : Math.sqrt(max(0, 1 - ((t - 0.52) / 0.48) ** 1.7)));
        const cols = 9, rows = 6, at = (i, j) => { const t = i / cols, y = (j / rows * 2 - 1) * top(t); return [x + t * w + (j % 2 && i > 0 && i < cols ? 3.6 : 0), y]; };
        const main = PANES[n % 2 ? 0 : 2], edge = PANES[n % 2 ? 4 : 0];
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
          const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], mx = q.reduce((s, p) => s + p[0], 0) / 4, my = q.reduce((s, p) => s + p[1], 0) / 4;
          const inward = q.map(([a, b]) => { const dx = mx - a, dy = my - b, d = Math.hypot(dx, dy) || 1; return [a + dx / d * LEAD * 0.75, b + dy / d * LEAD * 0.75]; });
          pane(inward, j === 0 || j === rows - 1 ? edge : R() < 0.5 ? main : PANES[floor(R() * PANES.length)]);
        }
        const cx = x + 32, r = 15.5; // a rose in the middle of each
        for (const c of [g, l]) dot(c, cx, 0, r + LEAD, c === g ? '#0b0b0e' : '#000');
        for (let k = 0; k < 8; k++) { const a = k * PI / 4, b = a + PI / 4 - 0.1, q = [[cx + cos(a + 0.05) * 5.4, sin(a + 0.05) * 5.4]]; for (let s = 0; s <= 4; s++) { const u = a + 0.03 + (b - a) * s / 4; q.push([cx + cos(u) * r, sin(u) * r]); } q.push([cx + cos(b) * 5.4, sin(b) * 5.4]); pane(q, k % 2 ? '#d0861a' : main === PANES[0] ? '#1d3fc0' : '#a3122a'); }
        for (const c of [g, l]) dot(c, cx, 0, 4.1, '#ffd98a');
      }
      fill2(g, -140, 128, '#17171c'); g.fillStyle = '#8a6a2c'; g.fillRect(106, -60, 2.4, 120); g.fillRect(122, -60, 2.4, 120); fill2(l, -140, 128, '#000');
      cover(g, 'clouds', 60, 'soft-light', 0.7); cover(g, 'grain', 80, 'overlay', 0.12);
    },

    storm(g, l, R) {
      g.fillStyle = down(g, -95, 130, '#46536f', '#1b2133', '#0a0c14'); g.fillRect(-400, -200, 1700, 500);
      cover(g, 'clouds', 150, 'overlay', 1); cover(g, 'clouds', 62, 'overlay', 0.9);
      for (let i = 0; i < 90; i++) { const x = -72 + R() * 260, y = -92 + R() * R() * 105, r = 7 + R() * 17, q = g.createRadialGradient(x - r * 0.25, y - r * 0.4, 0, x, y, r); q.addColorStop(0, `rgba(${128 + R() * 40},${142 + R() * 34},178,.3)`); q.addColorStop(0.55, 'rgba(52,62,88,.22)'); q.addColorStop(1, 'rgba(12,14,24,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      for (let i = 0; i < 260; i++) { const x = -90 + R() * 290, y = -10 + R() * 140, s = 5 + R() * 13; line(g, [[x, y], [x - s * 0.3, y + s]], 0.3, 'rgba(150,170,215,.28)'); } // rain, below
      for (const c of [g, l]) { c.lineCap = 'round'; c.lineJoin = 'round'; }
      const bolt = (x, y, a, long, w) => {
        const pts = [[x, y]], arms = [];
        for (let left = long; left > 0;) { const s = 5 + R() * 8, q = a + (R() - 0.5) * 1.5; x += cos(q) * s; y += sin(q) * s; left -= s; pts.push([x, y]); if (w > 0.7 && R() < 0.42) arms.push([x, y, a + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.6), left * (0.35 + R() * 0.4), w * 0.52]); }
        l.save(); l.shadowColor = '#4b6bff'; l.shadowBlur = 11; line(l, pts, w * 1.5, '#3f55d8'); l.restore();
        line(l, pts, w, '#dfe6ff'); line(g, pts, w * 1.25, '#eef2ff');
        for (const arm of arms) bolt(...arm);
      };
      bolt(150, -92, 2.2, 88, 2.1); bolt(104, -92, 1.9, 128, 2.4); bolt(40, -92, 1.75, 150, 2.6); bolt(-8, -92, 1.62, 215, 2.6); bolt(176, -60, 2.9, 90, 1.5);
      cover(g, 'grain', 40, 'overlay', 0.14);
    },

    vigil(g, l, R, s, eyes) {
      fill(g, '#101013'); cover(g, 'clouds', 120, 'overlay', 0.45);
      s.save(); s.resetTransform(); s.drawImage(g.canvas, 0, 0); s.restore();
      const almond = (c, x, y, w, h) => { c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y - h * 1.9, x + w, y); c.quadraticCurveTo(x, y + h * 1.9, x - w, y); };
      const eye = (x, y, w, turn, awake) => {
        const h = w * 0.5;
        for (const c of [g, s]) {
          const open = c === g;
          c.save(); c.translate(x, y); c.rotate(turn); c.strokeStyle = '#a7a5a4'; c.lineCap = 'round';
          if (open) {
            almond(c, 0, 0, w, h); c.fillStyle = '#d9d4cb'; c.fill(); c.save(); c.clip(); dot(c, w * 0.1, 0, h * 0.86, '#4d0a12'); dot(c, w * 0.1, 0, h * 0.4, '#060607'); dot(c, w * 0.26, -h * 0.3, h * 0.16, '#fff'); c.restore();
            c.lineWidth = w * 0.075; c.strokeStyle = '#050506'; almond(c, 0, 0, w, h); c.stroke(); c.strokeStyle = '#a7a5a4';
          }
          c.lineWidth = w * 0.05; c.beginPath(); c.moveTo(-w * 1.04, open ? -h * 0.3 : 0); c.quadraticCurveTo(0, open ? -h * 2.35 : h * 1.4, w * 1.04, open ? -h * 0.3 : 0); c.stroke();
          for (let i = -3; i <= 3; i++) { const q = i / 3.5, y0 = open ? -h * (1.3 - q * q) : h * (0.72 - q * q * 0.72); line(c, [[q * w, y0], [q * w * 1.24, y0 + (open ? -1 : 1) * h * 0.55]], w * 0.04, '#a7a5a4'); }
          c.restore();
        }
        eyes.push({ x, y, w, h: h * 0.95, shut: h * 0.7, turn, awake });
      };
      for (let y = -132, r = 0; y < 220; y += 29, r++) for (let x = -340 + (r % 2) * 24; x < 730; x += 48) if (Math.hypot((x - 42) / 78, (y + 22) / 34) > 1) eye(x + R() * 10 - 5, y + R() * 8 - 4, 14 + R() * 5, (R() - 0.5) * 0.7, R() < 0.46);
      // The one that is awake, on the receiver, and its line of sight to the muzzle
      const X = 42, Y = -22;
      g.save(); almond(g, X, Y, 60, 15); g.fillStyle = '#e4ded3'; g.shadowColor = '#000'; g.shadowBlur = 20; g.fill(); g.shadowBlur = 0; g.clip();
      dot(g, X, Y, 17.500, '#22050a'); for (let i = 0; i < 64; i++) { const a = i / 64 * 2 * PI, q = 13 + R() * 4; line(g, [[X + cos(a) * 6, Y + sin(a) * 6], [X + cos(a) * q, Y + sin(a) * q]], 0.8, i % 3 ? '#d3152b' : '#ff6a4d'); }
      for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1; let x = X + s * 58, y = Y + R() * 6 - 3; const pts = [[x, y]]; for (let k = 0; k < 5; k++) { x -= s * (4 + R() * 4); y += R() * 6 - 3; pts.push([x, y]); } line(g, pts, 0.45, 'rgba(170,30,40,.7)'); }
      dot(g, X, Y, 6.500, '#040405'); dot(g, X + 6, Y - 6, 2.200, '#fff'); g.restore();
      const lid = (c, low, width, color) => { c.lineWidth = width; c.strokeStyle = color; c.beginPath(); c.moveTo(X - 60, Y); c.quadraticCurveTo(X, Y + low * 2, X + 60, Y); c.stroke(); };
      s.save(); almond(s, X, Y, 60, 15); s.fillStyle = '#1c1a1e'; s.shadowColor = '#000'; s.shadowBlur = 20; s.fill(); s.shadowBlur = 0; s.clip();
      s.fillStyle = down(s, Y - 15, Y + 15, '#0c0b0e', '#3a353a', '#4a4347', '#19171a'); s.fillRect(X - 60, Y - 15, 120, 30);
      for (const [low, a] of [[-9, 0.5], [-4.5, 0.35], [0.5, 0.22], [5, 0.16]]) lid(s, low, 1, `rgba(0,0,0,${a})`);
      lid(s, 11.8, 2.6, '#050506'); lid(s, 10, 1.3, '#c9c4bb'); s.restore();
      for (const c of [g, s]) { c.lineWidth = 3; c.strokeStyle = '#050506'; almond(c, X, Y, 60, 15); c.stroke(); c.lineWidth = 1.2; c.strokeStyle = '#c9c4bb'; almond(c, X, Y, 64, 17.500); c.stroke(); }
      eyes.push({ x: X, y: Y, w: 60, h: 14.25, shut: 10, turn: 0, big: true });
      l.save(); almond(l, X, Y, 60, 15); l.clip(); for (let i = 0; i < 64; i++) { const a = i / 64 * 2 * PI, q = 13 + (i * 37 % 10) * 0.4; line(l, [[X + cos(a) * 6.800, Y + sin(a) * 6.800], [X + cos(a) * q, Y + sin(a) * q]], 1, i % 3 ? '#e0142c' : '#ff5a3a'); } l.restore();
      l.fillStyle = '#ff1c36'; l.fillRect(104, -11.200, 640, 2.100);
      for (const c of [g, s]) { c.fillStyle = '#ff4256'; c.fillRect(104, -11, 640, 1.700); cover(c, 'grain', 90, 'overlay', 0.16); }
      eyes.sight = [104, -11.2, 730, -9.1];
    },

    reentry(g, l, R) {
      const heat = (stops) => { const q = g.createLinearGradient(130, 0, 1090, 0); for (const [t, c] of stops) q.addColorStop(t, c); return q; };
      g.fillStyle = heat([[0, '#3c4048'], [0.12, '#6f665a'], [0.18, '#8a6230'], [0.24, '#6d2f4a'], [0.3, '#2f3560'], [0.37, '#17171c'], [0.6, '#0e0908'], [1, '#1a0906']]); g.fillRect(-400, -200, 1700, 500);
      cover(g, 'clouds', 110, 'overlay', 0.8, 3); cover(g, 'grain', 120, 'overlay', 0.2, 4);
      // It burns from the tip and the cutting edge inwards, and has gone out nearer the hand
      l.fillStyle = heat([[0, '#000'], [0.24, '#000'], [0.4, '#160100'], [0.56, '#520702'], [0.72, '#a81e03'], [0.86, '#ef5a08'], [0.95, '#ffa838'], [1, '#ffe2a4']]); l.fillRect(-400, -200, 1700, 500);
      const cool = l.createLinearGradient(0, -34, 0, 30); cool.addColorStop(0, 'rgba(255,255,255,0)'); cool.addColorStop(0.35, 'rgba(0,0,0,.1)'); cool.addColorStop(1, 'rgba(0,0,0,.62)'); l.fillStyle = cool; l.fillRect(-140, -70, 1180, 140);
      for (let i = 0; i < 230; i++) { // streaks torn back by the air
        const y = -36 + R() * 68, x = 330 + R() * 560, end = min(1100, x + 90 + R() * 430), q = l.createLinearGradient(x, 0, end, 0), hot = R();
        q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, hot < 0.42 ? 'rgba(0,0,0,.8)' : hot < 0.8 ? 'rgba(255,92,14,.6)' : 'rgba(255,196,96,.75)'); l.fillStyle = q; l.fillRect(x, y, end - x, 0.5 + R() * 2);
      }
      for (let i = 0; i < 70; i++) { // crust that has already cooled, cracked where it still glows
        const t = R(), x = 440 + t * 580, y = -30 + R() * 58, w = 7 + R() * 24 * (1 - t * 0.6), h = 1.8 + R() * 6, pts = Array.from({ length: 8 }, (_, k) => { const a = k / 8 * 2 * PI; return [x + cos(a) * w * (0.6 + R() * 0.5), y + sin(a) * h * (0.6 + R() * 0.5)]; });
        shape(g, pts, 'rgba(9,7,7,.92)'); shape(l, pts, `rgba(0,0,0,${0.9 - t * 0.4})`); l.lineWidth = 0.7; l.strokeStyle = `rgba(255,${110 + t * 90},30,${0.25 + t * 0.4})`; l.beginPath(); pts.forEach(([a, b], k) => (k ? l.lineTo(a, b) : l.moveTo(a, b))); l.closePath(); l.stroke();
      }
      fill2(g, -140, 128, '#1c1a1b'); fill2(l, -140, 128, '#000');
    },
  };
  function fill2(g, x0, x1, color) { g.fillStyle = color; g.fillRect(x0, -80, x1 - x0, 160); } // the grip and guard of a blade

  // ---------- Eyes ----------
  // What the shader has to know about every millimetre of a drawing with eyes. Red: how far the lids have to come down before they
  // cover it. Green: the number of the eye it belongs to, 0 for the big one, from 128 up for those that are shut most of the time.
  // Blue: whether it is on the eyeball. The rest: whether it is on the line of sight of the big one
  function lids(eyes, [x0, y0, x1, y1]) {
    const W = x1 - x0, H = y1 - y0, out = new Uint8Array(W * H * 4), near = new Float32Array(W * H).fill(1.3), count = { true: 0, false: 0 }, [a, b, c, d] = eyes.sight;
    for (let i = 0; i < out.length; i += 4) out[i + 1] = 255;
    for (let j = floor(b - y0); j < d - y0; j++) for (let i = floor(a - x0); i < c - x0; i++) out[((H - 1 - j) * W + i) * 4 + 3] = 255;
    for (const { x, y, w, h, shut, turn, awake, big } of eyes) {
      const q = cos(turn), s = sin(turn), n = big ? 0 : 1 + (awake ? 0 : 127) + count[awake]++ % 127;
      for (let j = floor(max(0, y - y0 - h * 2.2)); j < min(H, y - y0 + h * 1.6); j++) for (let i = floor(max(0, x - x0 - w * 1.2)); i < min(W, x - x0 + w * 1.2); i++) {
        const dx = i + 0.5 + x0 - x, dy = j + 0.5 + y0 - y, u = (dx * q + dy * s) / w, v = dy * q - dx * s, arch = max(0, 1 - u * u), top = -h * arch, low = shut * arch, k = (H - 1 - j) * W + i;
        const far = big ? (Math.abs(v) < h * arch + 2 ? 0 : 9) : (u / 1.15) ** 2 + ((v / h + 0.3) / 1.7) ** 2; // lashes go up from an open eye, further than they hang from a shut one
        if (far >= near[k]) continue;
        near[k] = far;
        out[k * 4] = 255 * (v < top ? min(0.5, 0.1 + (top - v) / h * 0.4) : v < low ? (v - top) / (low - top) : 1);
        out[k * 4 + 1] = n; out[k * 4 + 2] = 255 * min(1, max(0, 0.5 + h * arch - Math.abs(v)));
      }
    }
    return out;
  }
  // When whoever carries it eliminates somebody, every eye on it is wide open for a moment. w: the seconds since then, for that weapon
  const startled = new Set();
  let before = 0, quiet = false;
  function wake(w) { if (!quiet) { w.value.x = w.value.x < 2.5 ? 0.06 : 0; startled.add(w); } }

  // ---------- Ready to use ----------
  const made = new Map(), time = { value: 0 };
  function draw(id) {
    const { weapon, eyes } = LIST[id], [x0, y0, x1, y1, dots] = SHEETS[weapon], sheet = (k) => { const g = canvas((x1 - x0) * dots * k, (y1 - y0) * dots * k).getContext('2d'); g.setTransform(dots * k, 0, 0, dots * k, -x0 * dots * k, -y0 * dots * k); return g; };
    const g = sheet(1), l = sheet(0.5), s = eyes && sheet(1), list = [];
    fill(l, '#000'); PAINT[id](g, l, random(id.length * 131 + id.charCodeAt(0)), s, list);
    return eyes ? [g.canvas, l.canvas, s.canvas, lids(list, SHEETS[weapon])] : [g.canvas, l.canvas];
  }
  // What the shader in weapons.js needs. Painted the first time somebody uses it. Without a name it is an empty one, to get the shader ready with
  function coat(id) {
    if (made.has(id)) return made.get(id);
    const T = window.THREE, [paint, light, shut, map] = LIST[id] ? draw(id) : [canvas(4, 4), canvas(4, 4)], { weapon, fx, flow = [0, 0, 1, 1] } = LIST[id] || { fx: [0, 0, 0] };
    const sheet = (c) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
    const numbers = (data, [x0, y0, x1, y1]) => { const t = new T.DataTexture(data, x1 - x0, y1 - y0); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; };
    const c = { coatMap: { value: sheet(paint) }, coatLight: { value: sheet(light) }, coatShut: { value: shut ? sheet(shut) : null }, coatLids: { value: map ? numbers(map, SHEETS[weapon]) : null }, coatFx: { value: new T.Vector3(...fx) }, coatFlow: { value: new T.Vector4(...flow) }, coatTime: time };
    made.set(id, c);
    return c;
  }
  // Once for every picture. still: for anyone who prefers no movement
  function tick(t, still) {
    time.value = still ? 0 : t % 1000 || 0.001; // 0 stands for no movement at all
    for (const w of startled) if (still || (w.value.x += max(0, t - before)) > 3) { w.value.x = 99; startled.delete(w); }
    before = t; quiet = still;
    for (const [id, c] of made) if (LIST[id]) c.coatFx.value.z = LIST[id].fx[2] * (still || !LIST[id].beat ? 1 : LIST[id].beat(t));
  }
  // Give back the graphics memory of all but these. Whatever is needed again goes back there by itself
  function rest(keep = []) { for (const [id, c] of made) if (!keep.includes(id)) for (const m of [c.coatMap, c.coatLight, c.coatShut, c.coatLids]) if (m.value) m.value.dispose(); }

  TV.Finishes = { RANKS, WEAPONS, SHEETS, LIST, has, of, draw, coat, tick, rest, wake };
})();

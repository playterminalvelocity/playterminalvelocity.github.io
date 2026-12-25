// What the forest map looks like: snow, trees, rock, ice, and the mountains far behind them. deadfall.js decides where
// everything stands and hands over a list of `prop`s. All of it is generated, like the rest of the game. Only for show.
(() => {
  let T, K, mats = null, flakes = null, flakePos = null, roofs = [];
  const PI = Math.PI, W = TV.World, SNOW = [0.8, 0.86, 0.98], FLAKES = 1100, BOX = [26, 13, 26]; // the snow falls in a box around you
  const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), soft = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
  const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  const WIND = [-0.55, 0.835]; // which side of a trunk the snow sticks to

  // ---------- Textures ----------
  // Seamless noise from 0 to 1. list: [cells across, cells down, how much]
  function grain(size, list, seed) {
    const R = K.rng(seed), out = new Float32Array(size * size), total = list.reduce((a, [, , k]) => a + k, 0);
    for (const [nx, ny, k] of list) {
      const g = Float32Array.from({ length: nx * ny }, R);
      for (let y = 0, o = 0; y < size; y++) {
        const v = y / size * ny, j = Math.floor(v), b = soft(v - j), r0 = j % ny * nx, r1 = (j + 1) % ny * nx;
        for (let x = 0; x < size; x++, o++) { const u = x / size * nx, i = Math.floor(u), a = soft(u - i), i0 = i % nx, i1 = (i + 1) % nx; out[o] += k / total * mix(mix(g[r0 + i0], g[r0 + i1], a), mix(g[r1 + i0], g[r1 + i1], a), b); }
      }
    }
    return out;
  }
  // Plates with gaps between them, like bark or split rock: for each point how far it is from the nearest gap, and which plate it is on
  function plates(size, nx, ny, seed, warp) {
    const R = K.rng(seed), px = Float32Array.from({ length: nx * ny }, R), py = Float32Array.from({ length: nx * ny }, R), gap = new Float32Array(size * size), own = new Float32Array(size * size);
    for (let y = 0, o = 0; y < size; y++) for (let x = 0; x < size; x++, o++) {
      const u = x / size * nx + (warp ? (warp[o] - 0.5) * 1.3 : 0), v = y / size * ny + (warp ? (warp[(o * 7 + 31) % warp.length] - 0.5) * 0.12 : 0), i = Math.floor(u), j = Math.floor(v);
      let a = 9, b = 9, who = 0;
      for (let q = -1; q < 2; q++) for (let w = -1; w < 2; w++) { const k = ((j + q) % ny + ny) % ny * nx + ((i + w) % nx + nx) % nx, d = Math.hypot(i + w + px[k] - u, j + q + py[k] - v); if (d < a) { b = a; a = d; who = k; } else if (d < b) b = d; }
      gap[o] = b - a; own[o] = px[who] * 0.6 + py[who] * 0.4;
    }
    return { gap, own };
  }
  // tone(i, x, y) gives red, green and blue from 0 to 255
  function picture(size, tone, plain) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = size;
    const im = g.createImageData(size, size), d = im.data;
    for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) { const q = tone(i, x, y); d[i * 4] = q[0]; d[i * 4 + 1] = q[1]; d[i * 4 + 2] = q[2]; d[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0);
    return finish(c, plain);
  }
  function finish(c, plain) {
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
    if (!plain) t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  // Which way a bumpy surface faces at each point
  function relief(h, size, deep) {
    const at = (x, y) => h[((y + size) % size) * size + (x + size) % size];
    return picture(size, (i, x, y) => { const a = (at(x - 1, y) - at(x + 1, y)) * deep, b = (at(x, y + 1) - at(x, y - 1)) * deep, l = Math.hypot(a, b, 1); return [(a / l * 0.5 + 0.5) * 255, (b / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255]; }, true);
  }

  // Branches, seen from above, and dead twigs. Four pictures side by side: three branches, then the twigs
  function branches() {
    const c = document.createElement('canvas'), g = c.getContext('2d'), w = 256, h = 512; c.width = w * 4; c.height = h;
    const R = K.rng(12), line = (x, y, a, l, wide, col) => { g.strokeStyle = col; g.lineWidth = wide; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); };
    g.lineCap = 'round';
    for (let n = 0; n < 3; n++) {
      const mid = (n + 0.5) * w, cover = [0.95, 0.82, 0.6][n], twigs = [], bow = (t) => mid + Math.sin(t * 5 + n * 2) * 7;
      g.save(); g.beginPath(); g.rect(n * w + 2, 0, w - 4, h); g.clip();
      for (let i = 0; i < 27; i++) for (const s of [-1, 1]) { // side twigs, all leaning towards the tip, with gaps between them
        const t = (i + (s > 0 ? 0.5 : 0) + R() * 0.6) / 28, y = h * (0.99 - t * 0.95), l = w * 0.56 * Math.min(1, t * 2.8 + 0.4) * (1.04 - t) ** 0.72 * (0.5 + R() * 0.6);
        let x = bow(t), Y = y, a = -PI / 2 + s * (1.05 - t * 0.45 + (R() - 0.5) * 0.42); const path = [[x, Y, a]];
        for (let k = 0; k < 6; k++) { x += Math.cos(a) * l / 6; Y += Math.sin(a) * l / 6; a -= s * 0.055; path.push([x, Y, a]); } // they curl forward
        twigs.push([path, l, t]);
      }
      const along = (path, q) => { const k = Math.min(5, Math.floor(q * 6)), f = q * 6 - k, a = path[k], b = path[k + 1]; return [mix(a[0], b[0], f), mix(a[1], b[1], f), a[2]]; };
      for (const [path, l] of twigs) {
        for (let q = 0.04; q <= 1; q += 2.6 / l) { const [x, y, a] = along(path, Math.min(0.999, q)); for (const e of [-1, 1]) line(x, y, a + e * (0.62 + R() * 0.4), (7 + R() * 7) * (1.1 - q * 0.4), 1.5, ['#0c1517', '#13211f', '#1d2f2d', '#0a1012'][Math.floor(R() * 4)]); }
        g.strokeStyle = '#14100f'; g.lineWidth = 2.2; g.beginPath(); path.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
      }
      line(mid, h, -PI / 2, h * 0.93, 4, '#120f10');
      const drifts = []; // snow lies along the twigs in long lumps
      for (const [path, l, t] of twigs) for (let q = 0.02; q < 0.9;) { const long = (0.1 + R() * 0.3), end = Math.min(0.93, q + long); if (R() < cover) drifts.push([path, q, end, (5.6 + R() * 5) * (1.12 - q * 0.6) * (1.05 - t * 0.35)]); q = end + 0.03 + R() * 0.1 * (1.6 - cover); }
      const stem = Array.from({ length: 7 }, (_, k) => [bow(k / 6 * 0.93), h * (0.99 - k / 6 * 0.93), -PI / 2]);
      for (let q = 0; q < 0.96; q += 0.1) drifts.push([stem, q, Math.min(0.99, q + 0.09), 8.5 * (1.15 - q * 0.75)]);
      for (const [dx, dy, k, col] of [[1.6, 2.6, 1.12, '#4f638f'], [0.4, 0.8, 1, '#a9bbe0'], [-0.4, -0.6, 0.72, '#dbe5f8'], [-1.1, -1.5, 0.36, '#f8fbff']]) for (const [path, q0, q1, r] of drifts) { // from its shaded side to the lit one
        g.strokeStyle = col; g.lineWidth = r * k * (path === stem ? 1.7 : 1.5); g.beginPath();
        for (let j = 0; j <= 5; j++) { const [x, y] = along(path, Math.min(0.999, mix(q0, q1, j / 5))); if (j) g.lineTo(x + dx, y + dy); else g.moveTo(x + dx, y + dy); }
        g.stroke();
      }
      g.restore();
    }
    const grow = (x, y, a, l, wide, deep) => { // twigs that fork, white on top with frost
      const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l;
      line(x, y, a, l, wide + 1, deep > 3 ? '#3a3f52' : '#8fa3cf'); line(x - 0.7, y - 0.9, a, l, wide * 0.7, deep > 3 ? '#aebddd' : '#e6eeff');
      if (deep) for (let i = 0; i < 2 + (R() < 0.5); i++) grow(mix(x, X, 0.45 + R() * 0.5), mix(y, Y, 0.45 + R() * 0.5), a + (R() - 0.5) * 1.5, l * (0.5 + R() * 0.3), Math.max(1.5, wide * 0.72), deep - 1);
    };
    g.save(); g.beginPath(); g.rect(w * 3 + 2, 2, w - 4, h); g.clip();
    for (let i = 0; i < 6; i++) grow(w * 3.5 + (R() - 0.5) * 70, h, -PI / 2 + (R() - 0.5) * 0.9, 110 + R() * 120, 4.2, 4);
    g.restore();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  const CELL = (n) => [n / 4 + 0.004, (n + 1) / 4 - 0.004];
  // Streaks down a far mountainside
  function gullies() { const h = grain(256, [[7, 3, 3], [22, 7, 3], [58, 18, 2], [128, 60, 1.2]], 31); return picture(256, (i) => { const k = 118 + soft(h[i] * 2.2 - 0.6) * 137; return [k, k, k]; }); }

  function crack(g, x, y, a, l, R, wide) {
    g.beginPath(); g.moveTo(x, y);
    for (let i = 0; i < 9; i++) { a += (R() - 0.5) * 0.7; x += Math.cos(a) * l / 9; y += Math.sin(a) * l / 9; g.lineTo(x, y); if (wide > 0.8 && R() < 0.22) crack.more.push([x, y, a + (R() < 0.5 ? 1 : -1) * (0.6 + R()), l * 0.55, wide * 0.6]); }
    g.lineWidth = wide; g.stroke();
  }
  function iceTex() {
    const S = 512, h = grain(S, [[3, 3, 5], [7, 7, 3], [19, 19, 1.6], [70, 70, 0.9], [180, 180, 0.7]], 5), R = K.rng(77);
    const t = picture(S, (i) => { const f = soft((h[i] - 0.54) * 5.5) * 0.62, k = 0.8 + h[i] * 0.4; return [mix(7 * k, 128, f), mix(15 * k, 152, f), mix(30 * k, 200, f)]; }); // black ice, with snow blown over it
    const g = t.image.getContext('2d'); crack.more = []; g.strokeStyle = 'rgba(190,214,255,.5)';
    for (let i = 0; i < 11; i++) crack(g, R() * S, R() * S, R() * 6.28, 220 + R() * 200, R, 1.7);
    for (let n = 0; crack.more.length && n < 60; n++) { const [x, y, a, l, wide] = crack.more.shift(); crack(g, x, y, a, l, R, wide); }
    return t;
  }

  // ---------- Materials ----------
  function init() {
    if (mats) return;
    T = window.THREE; K = TV.Figures.kit;
    const drift = grain(512, [[5, 5, 5], [11, 13, 3], [9, 46, 1.6], [40, 44, 1], [110, 110, 0.55]], 3), S = 512; // soft drifts, wind ripples, and grains
    const bark = (() => { const wave = grain(256, [[5, 4, 3], [15, 9, 2], [50, 30, 1]], 9), fine = grain(256, [[60, 12, 2], [128, 40, 1.4]], 10), P = plates(256, 13, 4, 14, wave), Q = plates(256, 26, 11, 15, wave); return (i) => { const k = soft(P.gap[i] * 3.6 - 0.12) * (0.62 + 0.38 * soft(Q.gap[i] * 4)) * (0.5 + P.own[i] * 0.7) * (0.45 + fine[i]); return [6 + 50 * k, 6 + 46 * k, 8 + 46 * k]; }; })();
    const stony = (() => { const a = grain(256, [[4, 7, 3], [9, 18, 3], [26, 44, 2.4], [70, 90, 2], [128, 128, 1.4]], 21), b = grain(256, [[4, 4, 2], [13, 13, 1]], 22), P = plates(256, 3, 4, 23, b); return (i) => { const k = (0.12 + soft(a[i] * 1.9 - 0.42) * 0.8) * (0.72 + P.own[i] * 0.4) * (0.55 + 0.45 * soft(P.gap[i] * 9)), ice = soft((a[i] * 0.6 + b[i] * 0.5 - 0.68) * 9) * 0.5; return [mix(12 + 78 * k, 140, ice), mix(13 + 82 * k, 156, ice), mix(17 + 95 * k, 190, ice)]; }; })();
    const coat = (o) => new T.MeshLambertMaterial({ vertexColors: true, ...o });
    const patched = (m, key, change) => { m.onBeforeCompile = change; m.customProgramCacheKey = () => key; return m; };
    mats = {
      snow: coat({ map: picture(S, (i) => { const k = 222 + drift[i] * 33; return [k, k, Math.min(255, k + 3)]; }), normalMap: relief(drift, S, 15), normalScale: new T.Vector2(0.55, 0.55) }),
      bark: coat({ map: picture(256, bark) }),
      rock: coat({ map: picture(256, stony) }),
      // Snow lies on top of a branch. From below it is dark
      bough: patched(coat({ map: branches(), alphaTest: 0.42, alphaToCoverage: true, side: T.DoubleSide }), 'tv-bough', (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n        if (!gl_FrontFacing) diffuseColor.rgb *= vec3(.26, .32, .44);'); }),
      ice: patched(new T.MeshPhongMaterial({ map: iceTex(), specular: 0x1c2233, shininess: 46 }), 'tv-ice', (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float low = 1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.);\n        outgoingLight += vec3(.05, .1, .24) * low * low * low * low;\n        #include <opaque_fragment>'); }), // shines with the sky at the far end
      icicle: new T.MeshPhongMaterial({ vertexColors: true, specular: 0x2c3a5c, shininess: 34 }),
      peaks: new T.MeshBasicMaterial({ map: gullies(), vertexColors: true, fog: false, side: T.DoubleSide }),
      rune: new T.MeshBasicMaterial({ map: runes(), transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
      halo: new T.SpriteMaterial({ map: glow(), color: 0xffa050, transparent: true, opacity: 0.34, depthWrite: false, blending: T.AdditiveBlending }),
    };
    mats.shade = mats.bough; // the same branches, for those that throw no shadow
    mats.rune.color.setRGB(0.1, 0.24, 0.72);
    buildFlakes();
  }
  function glow(stops = [[0, 1], [0.12, 0.6], [0.4, 0.16], [1, 0]]) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [at, k] of stops) r.addColorStop(at, `rgba(255,255,255,${k})`);
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  }
  // Marks cut into the stones: three columns of them, drawn from arcs, bars and dots
  function runes() {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 384; c.height = 512;
    g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = 3.4; g.shadowColor = '#fff'; g.shadowBlur = 7;
    const arc = (x, y, r, a, b) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); }, bar = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); }, dot = (x, y) => { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); };
    bar(64, 60, 64, 452); arc(64, 150, 30, 0, 7); bar(34, 250, 64, 280, 94, 250); bar(34, 330, 94, 330); arc(64, 402, 24, PI, PI * 2); dot(64, 150);
    bar(192, 60, 192, 200); bar(192, 290, 192, 452); arc(192, 245, 34, 0, 7); dot(192, 245); bar(162, 100, 192, 70, 222, 100); bar(162, 410, 192, 440, 222, 410); bar(166, 350, 218, 350);
    arc(320, 130, 36, PI * 0.15, PI * 1.85); dot(320, 130); bar(320, 190, 320, 452); bar(288, 230, 352, 262); bar(288, 294, 352, 326); bar(288, 358, 352, 390);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  // ---------- Shapes ----------
  const put = (b, x, y, z, nx, ny, nz, u, v, c) => { b.p.push(x, y, z); b.n.push(nx, ny, nz); b.u.push(u, v); b.c.push(c[0], c[1], c[2]); return b.p.length / 3 - 1; };

  // A branch: a sheet with its sides hanging, that bends down under the snow. a: which way it points, up: how steeply it starts out
  function bough(b, x, y, z, a, long, up, droop, wide, cell, tone, segs = 3) {
    const ca = Math.cos(a), sa = Math.sin(a), [u0, u1] = CELL(cell), base = b.p.length / 3, d = long / segs;
    for (let i = 0, f = 0, h = 0, e = up; i <= segs; i++) {
      const s = Math.sin(e), c = Math.cos(e), k = tone * (0.72 + 0.28 * i / segs);
      for (const q of [-1, 0, 1]) {
        const o = q * wide, n = [-s * ca * 0.7 - q * sa * 0.75, c, -s * sa * 0.7 + q * ca * 0.75], l = Math.hypot(...n);
        put(b, x + ca * f - sa * o, y + h - Math.abs(q) * wide * 0.62, z + sa * f + ca * o, n[0] / l, n[1] / l, n[2] / l, mix(u0, u1, (q + 1) / 2), i / segs, [k, k, k]);
      }
      f += c * d; h += s * d; e -= droop / segs;
    }
    for (let i = 0; i < segs; i++) for (let q = 0; q < 2; q++) { const k = base + i * 3 + q; b.i.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); }
  }
  // A thin dead branch with snow along the top
  function spike(b, x, y, z, a, e, long, r) {
    const c = Math.cos(e), dx = Math.cos(a) * c, dy = Math.sin(e), dz = Math.sin(a) * c, sx = -Math.sin(a), sz = Math.cos(a), base = b.p.length / 3, dark = [1.1, 1.1, 1.3], white = [11, 13, 17];
    for (const [f, k] of [[0, 1], [0.55, 0.72], [1, 0.12]]) {
      const X = x + dx * long * f, Y = y + dy * long * f - f * f * long * 0.12, Z = z + dz * long * f, q = r * k;
      put(b, X, Y + q, Z, 0, 1, 0, 0, f, white); put(b, X + sx * q, Y - q * 0.5, Z + sz * q, sx * 0.8, -0.4, sz * 0.8, 0.1, f, dark); put(b, X - sx * q, Y - q * 0.5, Z - sz * q, -sx * 0.8, -0.4, -sz * 0.8, 0.2, f, dark);
    }
    for (let i = 0; i < 2; i++) for (let q = 0; q < 3; q++) { const k = base + i * 3 + q, m = base + i * 3 + (q + 1) % 3; b.i.push(k, k + 3, m, m, k + 3, m + 3); }
  }

  function trunk(o, on, R, n) {
    const { x, y, z, r, h } = o, b = on('bark', x, z), base = b.p.length / 3, tilt = (R() - 0.5) * 0.09 * h, way = R() * 6.28, far = n < 7;
    const list = far ? [[-0.5, 1.5], [0.9, 1.05], [h * 0.5, 0.62], [h, 0.08]] : [[-0.5, 1.62], [0.16, 1.4], [0.55, 1.16], [1.4, 1.02], [4, 0.95], [8, 0.86], [h * 0.45, 0.72], [h * 0.75, 0.4], [h, 0.07]];
    const lumpy = Array.from({ length: n }, () => 1 + (R() - 0.5) * 0.16), cling = R() * 0.5 + 0.6, turn = R();
    const mid = (up) => { const t = Math.max(0, up / h); return [x + Math.cos(way) * tilt * t * t, z + Math.sin(way) * tilt * t * t]; };
    list.forEach(([up, k]) => {
      const [cx, cz] = mid(up);
      for (let s = 0; s <= n; s++) {
        const a = s / n * PI * 2 + turn, nx = Math.cos(a), nz = Math.sin(a), wide = r * k * (up < 1 ? 1 + (lumpy[s % n] - 1) * 2.4 : lumpy[s % n]);
        const white = clamp(soft((nx * WIND[0] + nz * WIND[1] - 0.1) * 1.3) * cling * (0.6 + 0.4 * Math.sin(up * 2.3 + s * 1.9)) * (up < 11 ? 1 : 0.4) + soft(0.7 - up) * 0.55, 0, 1);
        put(b, cx + nx * wide, y + up, cz + nz * wide, nx, 0.05, nz, s / n * Math.max(1, Math.round(r * 5)), up / 2.6, blend([1.7, 1.65, 1.75], [24, 28, 36], white * 0.8));
      }
    });
    for (let i = 0; i < list.length - 1; i++) for (let s = 0; s < n; s++) { const k = base + i * (n + 1) + s, m = k + n + 1; b.i.push(k, m, k + 1, k + 1, m, m + 1); }
    return mid;
  }
  // Snow heaped up round a trunk or a stake
  function heap(on, x, z, r, wide, high, n = 9) {
    const b = on('snow', x, z), base = b.p.length / 3;
    for (const [k, up] of [[0, high], [0.4, high * 0.62], [1, -0.12]]) for (let s = 0; s <= n; s++) {
      const a = s / n * PI * 2, q = r * 0.8 + (wide - r * 0.8) * k * (1 + 0.16 * Math.sin(a * 3 + x)), X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, l = Math.hypot(0.5, 1);
      put(b, X, W.groundAt(X, Z) + up, Z, Math.cos(a) * 0.5 / l * (k ? 1 : 0.6), 1 / l, Math.sin(a) * 0.5 / l * (k ? 1 : 0.6), X / 5, Z / 5, SNOW);
    }
    for (let i = 0; i < 2; i++) for (let s = 0; s < n; s++) { const k = base + i * (n + 1) + s, m = k + n + 1; b.i.push(k, k + 1, m, k + 1, m + 1, m); }
  }

  const DRAW = {
    pine(o, on) {
      const R = K.rng(o.seed), { x, y, z, r, h, bare } = o, away = Math.hypot(x, z) > 74, mid = trunk(o, on, R, away ? 6 : r > 0.5 ? 11 : 9), n = away ? 28 : Math.round(48 + r * 18), wide = clamp((h - bare) * 0.21, 1.7, 3.8);
      if (!away) heap(on, x, z, r, r + 1 + R() * 0.7, 0.2 + r * 0.32);
      let a = R() * 6.28;
      for (let i = 0; i < n; i++) {
        const t = (i + R() * 0.6) / n, up = bare + (h - bare) * t, [cx, cz] = mid(up), long = wide * (t < 0.2 ? 0.72 + t * 1.4 : 1 - (t - 0.2) * 1.08) * (0.8 + R() * 0.4) + 0.25;
        a += 2.4 + (R() - 0.5) * 0.7;
        bough(on(i % 2 ? 'bough' : 'shade', x, z), cx, y + up, cz, a, long, mix(0.1, 0.62, t) + (R() - 0.5) * 0.24, mix(1.3, 0.75, t) + R() * 0.35, long * (0.33 + R() * 0.08), Math.floor(R() * 3), 0.78 + R() * 0.3, away ? 2 : 3);
      }
      if (!away) for (let i = 0; i < 5 + R() * 5; i++) { const up = 2.4 + R() * (bare - 2), e = R() * 6.28, [cx, cz] = mid(up); spike(on('bark', x, z), cx + Math.cos(e) * r * 0.7, y + up, cz + Math.sin(e) * r * 0.7, e, -0.1 + R() * 0.3, 0.5 + R() * R() * 2.2, 0.035 + R() * 0.03); }
    },
    fir(o, on) {
      const R = K.rng(o.seed), { x, y, z, r, h, bare } = o, away = Math.hypot(x, z) > 84, mid = trunk(o, on, R, away ? 4 : 6), n = away ? 28 : Math.round(clamp(24 + h * 2.4, 28, 54)), wide = h < 8 ? 0.25 + h * 0.31 : 1 + h * 0.19;
      if (!away) heap(on, x, z, r, 0.5 + h * 0.12, 0.2 + h * 0.02, 7);
      let a = R() * 6.28;
      for (let i = 0; i < n; i++) {
        const t = ((i + R() * 0.5) / n) ** 1.12, up = bare + (h - bare) * t * 0.985, [cx, cz] = mid(up), long = wide * (1 - t) ** 0.86 * (0.84 + R() * 0.3) + 0.16;
        a += 2.4 + (R() - 0.5) * 0.5;
        bough(on(i % 3 ? 'bough' : 'shade', x, z), cx, y + up + long * 0.16, cz, a, long, mix(0.02, 0.8, t * t), mix(1.1, 0.5, t), long * (0.38 + R() * 0.08), Math.floor(R() * 2.4), 0.8 + R() * 0.3, away ? 2 : 3);
      }
    },
    twig(o, on) {
      const b = on('bough', o.x, o.z), [u0, u1] = CELL(3), h = o.h, w = h * 0.42;
      for (let i = 0; i < 2; i++) { const a = o.turn + i * PI / 2, c = Math.cos(a) * w, s = Math.sin(a) * w, k = b.p.length / 3, n = [-Math.sin(a) * 0.3, 0.95, Math.cos(a) * 0.3]; for (const [q, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) put(b, o.x + c * q, o.y - 0.06 + v * h, o.z + s * q, ...n, q < 0 ? u0 : u1, v, [0.9, 0.95, 1.1]); b.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    },
    // Rock: a box with its edges and corners struck off, bare on the sides and white on top
    rock(o, on, extra) {
      const { w, h, d, seed } = o, R = K.rng(Math.abs(seed) * 977 + 5), off = [R() * 90, R() * 90, R() * 90], half = [w / 2, (h + 0.8) / 2, d / 2], mid = [o.x, o.y + h - half[1], o.z], round = Math.min(0.4, Math.min(w, h, d) * 0.15), f = o.f || 1, small = Math.min(w, h, d);
      const chips = Array.from({ length: 16 }, (_, i) => { // flat cuts, each across an edge or a corner
        const n = [0, 1, 2].map((a) => (R() - 0.5) * 2 * (a === 1 ? 0.8 : 1)); if (i < 12) n[Math.floor(R() * 2) * 2] *= 0.15; if (n[1] < -0.3) n[1] *= -1;
        const l = Math.hypot(...n); return { n: n.map((v) => v / l), far: n.reduce((a, v, k) => a + Math.abs(v) / l * half[k], 0) - small * (0.1 + R() * 0.2) };
      });
      const bump = (x, y, z) => { const s = (a, b, c) => Math.sin(a * 1.7 + off[0]) * Math.sin(b * 1.9 + off[1]) * Math.sin(c * 1.6 + off[2]); return s(x, y, z) * 0.5 + s(x * 2.3 + 1, y * 2.1, z * 2.5) * 0.36 + s(x * 5, y * 4.4, z * 5.2) * 0.2; };
      const shape = (p) => { // p is on the box
        const q = p.map((v, i) => clamp(v, -half[i] + round, half[i] - round)), n = p.map((v, i) => v - q[i]), l = Math.hypot(...n) || 1, u = n.map((v) => v / l), k = round + bump(p[0], p[1], p[2]) * 0.2 - 0.05 + (u[1] > 0.6 ? 0.08 : 0);
        const v = q.map((c, i) => c + u[i] * k);
        for (const c of chips) { const over = v[0] * c.n[0] + v[1] * c.n[1] + v[2] * c.n[2] - c.far; if (over > 0) for (let i = 0; i < 3; i++) v[i] -= c.n[i] * over; }
        if (o.lean) { v[0] += v[1] * o.lean; }
        return v;
      };
      const quads = [], cut = (len) => Math.max(2, Math.round(len / (extra || 0.55)));
      for (const [a, s] of [[0, 1], [0, -1], [2, 1], [2, -1], [1, 1]]) {
        const u = a === 0 ? 2 : 0, v = a === 1 ? 2 : 1, nu = cut(half[u] * 2), nv = cut(half[v] * 2), g = [];
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = [0, 0, 0]; p[a] = half[a] * s; p[u] = (i / nu * 2 - 1) * half[u]; p[v] = (j / nv * 2 - 1) * half[v]; g.push(shape(p)); }
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; const q = [g[k], g[k + 1], g[k + nu + 2], g[k + nu + 1]]; q.top = a === 1; quads.push(q); }
      }
      const A = new T.Vector3(), B = new T.Vector3(), rock = on('rock', o.x, o.z), snow = on('snow', o.x, o.z);
      for (const q of quads) for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) {
        const [p, m, n] = [q[i], q[j], q[k]], c = [0, 1, 2].map((e) => (p[e] + m[e] + n[e]) / 3);
        A.set(m[0] - p[0], m[1] - p[1], m[2] - p[2]).cross(B.set(n[0] - p[0], n[1] - p[1], n[2] - p[2])).normalize();
        const out = A.x * c[0] / half[0] + A.y * c[1] / half[1] + A.z * c[2] / half[2] < 0; if (out) A.negate();
        const white = q.top && A.y > 0.3 || A.y > 0.56 + bump(c[0] * 2, c[1], c[2] * 2) * 0.35, b = white ? snow : rock, tone = white ? SNOW : [1, 1, 1].map((v) => v * (0.75 + 0.35 * clamp(c[1] / h + 0.5, 0, 1) + bump(c[0], c[1] * 3, c[2]) * 0.2));
        const at = (v) => { const X = mid[0] + v[0] * f, Y = mid[1] + v[1], Z = mid[2] + v[2] * f, N = white ? [A.x * 0.45, A.y + 0.4, A.z * 0.45] : [A.x, A.y, A.z], l = Math.hypot(...N); return put(b, X, Y, Z, N[0] / l * f, N[1] / l, N[2] / l * f, white ? X / 5 : (Math.abs(A.x) > Math.abs(A.z) ? Z : X) / 3.2, white ? Z / 5 : Y / 3.2, tone); };
        const t = [at(p), at(m), at(n)]; if (out) b.i.push(t[0], t[2], t[1]); else b.i.push(...t);
      }
    },
    stone(o, on, _, more) {
      DRAW.rock({ ...o, w: o.w + 0.06, d: o.d + 0.06, lean: o.lean }, on, 0.6);
      for (const s of [1, -1]) { // what is cut into it, on both sides
        const m = new T.Mesh(new T.PlaneGeometry(o.w * 0.62, o.h * 0.66), mats.rune), uv = m.geometry.attributes.uv, wide = o.w > o.d;
        for (let i = 0; i < 4; i++) uv.setX(i, (uv.getX(i) + (o.mark - 1) % 3) / 3);
        m.position.set(o.x + (wide ? o.h * 0.05 * (o.lean || 0) * 4 : s * (o.w / 2 + 0.14)), o.y + o.h * 0.55, o.z + (wide ? s * (o.d / 2 + 0.14) : 0)); m.rotation.y = (wide ? 0 : PI / 2) + (s < 0 ? PI : 0); m.rotation.order = 'YXZ'; m.rotation.z = -(o.lean || 0) * s;
        more.push(m);
      }
    },
    log(o, on) { fallen(o, on, 0.4, o.r < 0.5 ? 9 : 11, 2.4); },
    fallen(o, on) {
      fallen(o, on, 0.16, 18, 3.2);
      const R = K.rng(o.f * 7 + 60), b = on('bark', o.x, o.z);
      for (let i = 0; i < 9; i++) { // what is left of its branches, all on the upper half
        const x = o.x - o.f * o.long * (0.5 - (i + R()) / 11), s = R() < 0.5 ? -1 : 1, long = 1.2 + R() * 2.6, e = 0.75 + R() * 0.5;
        const pts = [0, 0.4, 0.75, 1].map((t) => new T.Vector3(x - o.f * t * long * 0.35, o.y + o.r * 0.72 + Math.sin(e) * t * long, o.z + s * (o.r * 0.55 + Math.cos(e) * t * long)));
        K.tube(b, pts, (t) => mix(0.17, 0.03, t), { seg: 6, color: 0xffffff, uv: [2, long], shade: (t) => 1.3 + t * 3, centre: new T.Vector3(x, o.y, o.z) });
      }
    },
    // Torn out of the ground: a plate of earth with roots reaching every way
    roots(o, on) {
      const R = K.rng(o.f * 3 + 40), b = on('bark', o.x, o.z), f = o.f, at = (x, y, z) => new T.Vector3(o.x + x * f, o.y + y, o.z + z);
      DRAW.rock({ x: o.x, y: o.y - 2.5, z: o.z, w: 1.5, h: 5.2, d: 5.2, seed: 33, f }, (k, x, z) => (k === 'rock' ? b : on(k, x, z)), 0.8);
      for (let i = 0; i < 30; i++) {
        const a = i / 30 * PI * 2 + R() * 0.3, long = 2.2 + R() * 2.4, out = R() * 1.5 - 0.3, bend = (R() - 0.5) * 1.6, r = 0.12 + R() * 0.2;
        const pts = Array.from({ length: 7 }, (_, k) => { const t = k / 6, q = 1.1 + long * t, w = a + bend * t * t; return at(0.3 + out * t + Math.sin(t * 5 + i) * 0.16, Math.max(-o.y - 0.3 + W.groundAt(o.x, o.z), Math.cos(w) * q - t * t * 0.5), Math.sin(w) * q); });
        K.tube(b, pts, (t) => r * (1 - t * 0.88), { seg: 5, color: 0xffffff, uv: [1, long], shade: (t) => 1 + t * 1.5, centre: at(0, 0, 0) });
      }
    },
    roof(o, on) {
      const R = K.rng(9), { w, d, rise } = o, b = on('snow', o.x, o.z), wood = on('rock', o.x, o.z), nx = 14, zs = [-1.02, -1.015, -0.97, -0.8, -0.5, -0.2, 0, 0.2, 0.5, 0.8, 0.97, 1.015, 1.02], base = b.p.length / 3;
      const lump = Array.from({ length: nx + 1 }, () => R());
      const top = (q) => { const k = Math.abs(q); return k > 1.01 ? -0.32 : k > 0.96 ? 0.06 : 0.2 + (1 - Math.sqrt(k * k + 0.012)) * rise * 1.04; };
      for (let i = 0; i <= nx; i++) for (const q of zs) {
        const e = i === 0 || i === nx, X = o.x + (i / nx - 0.5) * (w + 0.1), y = o.y + top(q) - (e ? 0.12 : 0) + (Math.abs(q) > 1.01 ? -lump[i] * 0.22 : (lump[i] - 0.5) * 0.08), s = q < 0 ? -1 : 1, steep = Math.abs(q) > 0.96 ? 3 : 0.5;
        const n = new T.Vector3(e ? (i ? 0.7 : -0.7) : 0, 1, Math.abs(q) < 0.1 ? 0 : s * steep).normalize();
        put(b, X, y, o.z + q * d / 2, n.x, n.y, n.z, X / 5, q * d / 10, SNOW);
      }
      const m = zs.length; for (let i = 0; i < nx; i++) for (let j = 0; j < m - 1; j++) { const k = base + i * m + j; b.i.push(k, k + 1, k + m, k + 1, k + m + 1, k + m); }
      for (const s of [-1, 1]) { // the gable ends, and icicles along the eaves
        const X = o.x + s * (w / 2 - 0.72), k = wood.p.length / 3; for (const [y, z] of [[-0.35, -3.5], [-0.35, 3.5], [1.62, 0]]) put(wood, X, o.y + y, o.z + z, s, 0, 0, z / 2, y / 2, [0.55, 0.45, 0.4]);
        if (s > 0) wood.i.push(k, k + 2, k + 1); else wood.i.push(k, k + 1, k + 2);
        const q = wood.p.length / 3; for (const [y, z] of [[-0.35, -3.5], [-0.35, 3.5], [1.62, 0]]) put(wood, X - s * 0.02, o.y + y, o.z + z, -s, 0, 0, z / 2, y / 2, [0.4, 0.33, 0.3]); // and from the inside
        if (s > 0) wood.i.push(q, q + 1, q + 2); else wood.i.push(q, q + 2, q + 1);
        const ice = on('icicle', o.x, o.z);
        for (let i = 0; i < 34; i++) { const x = o.x + (R() - 0.5) * w * 0.98, long = 0.14 + R() * R() * 0.75, z = o.z + s * d * 0.507, y = o.y - 0.28; K.tube(ice, [0, 0.5, 1].map((t) => new T.Vector3(x, y - t * long, z)), (t) => 0.035 * (1 - t * 0.94) + long * 0.012, { seg: 5, color: 0x9db8e8, normal: new T.Vector3(x + 1, y, z), uv: [0, 0] }); }
      }
    },
    snow(o, on) { // a thin cover on something flat
      const b = on('snow', o.x, o.z), base = b.p.length / 3, n = 20, R = K.rng(o.seed + Math.round(o.x));
      put(b, o.x, o.y + o.h, o.z, 0, 1, 0, o.x / 5, o.z / 5, SNOW);
      for (const [k, up] of [[0.8, 1], [0.97, 0]]) for (let i = 0; i <= n; i++) { const a = i % n / n * PI * 2, c = Math.cos(a), s = Math.sin(a), q = 1 / Math.max(Math.abs(c), Math.abs(s)) * (k - (up ? 0 : R() * 0.09)), X = o.x + c * q * o.w / 2, Z = o.z + s * q * o.d / 2; put(b, X, o.y + o.h * up + 0.004, Z, up ? 0 : c * 0.6, 0.9, up ? 0 : s * 0.6, X / 5, Z / 5, SNOW); }
      for (let i = 0; i < n; i++) { const k = base + 1 + i; b.i.push(base, k + 1, k, k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); }
    },
    rope(o, on) {
      const [x, y, z] = o.to, pts = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return new T.Vector3(mix(o.x, x, t), mix(o.y, y, t) - o.sag * (1 - (2 * t - 1) ** 2), mix(o.z, z, t)); });
      K.tube(on('bark', o.x, o.z), pts, () => 0.028, { seg: 5, color: 0xffffff, uv: [1, 12], shade: () => 3, normal: new T.Vector3(1e3, 0, 0) });
      if (o.sag > 0.7) for (let i = 1; i < 8; i++) K.tube(on('bark', o.x, o.z), [pts[i], pts[i].clone().setY(pts[i].y - 0.95 + (o.sag - 0.62) * (1 - (i / 4 - 1) ** 2))], () => 0.016, { seg: 4, color: 0xffffff, uv: [1, 1], shade: () => 2.4, normal: new T.Vector3(1e3, 0, 0) });
    },
    stake(o, on, _, more, red) {
      const R = K.rng(o.seed + 3), lx = (R() - 0.5) * 0.24, lz = (R() - 0.5) * 0.24, h = 1.45 + R() * 0.3, b = on('bark', o.x, o.z);
      K.tube(b, [-0.3, 0.6, 1].map((t) => new T.Vector3(o.x + lx * t, o.y + h * t, o.z + lz * t)), (t) => 0.055 - t * 0.012, { seg: 5, color: 0xffffff, uv: [1, 1], shade: () => 1.4, normal: new T.Vector3(o.x + 9, o.y, o.z) });
      red.push({ x: o.x + lx * 0.8, y: o.y + h * 0.84, z: o.z + lz * 0.8, w: 0.13, h: 0.1, d: 0.13, ry: o.turn }); heap(on, o.x, o.z, 0.05, 0.4, 0.14, 6);
    },
    lantern(o, on, _, more, red, flame) {
      const b = on('bark', o.x, o.z), bar = (x, y, z, w, h, d) => K.slab(b, w, h, d, 0.004, 0x9a9a9a, o.x + x, o.y + y, o.z + z);
      bar(0, 0.17, 0, 0.2, 0.03, 0.2); bar(0, -0.17, 0, 0.2, 0.03, 0.2); bar(0, 0.23, 0, 0.09, 0.09, 0.09); for (const i of [-1, 1]) for (const j of [-1, 1]) bar(i * 0.085, 0, j * 0.085, 0.018, 0.34, 0.018);
      flame.push({ x: o.x, y: o.y - 0.03, z: o.z, w: 0.075, h: 0.17, d: 0.075 });
      const s = new T.Sprite(mats.halo); s.position.set(o.x, o.y, o.z); s.scale.setScalar(2.6); more.push(s);
    },
    // Where the stream came over a ledge, and froze as it fell. y: the ice below, h: how far it is down
    icefall(o, on) {
      const R = K.rng(o.seed), b = on('icicle', o.x, o.z), wide = 4.4, lip = Array.from({ length: 12 }, () => R());
      for (let i = 0; i < 74; i++) {
        const back = i % 3 === 0, u = (i / 73) * 2 - 1 + (R() - 0.5) * 0.12, x = o.x + u * wide, mid = 1 - u * u, whole = R() < 0.3 + mid * 0.62, r = (back ? 0.2 : 0.09) + R() * (whole ? 0.2 : 0.07), off = R() * 6;
        const down = whole ? o.h + 0.1 : o.h * (0.18 + R() * 0.55), fat = 0.12 + lip[clamp(Math.floor((u + 1) * 6), 0, 11)] * 0.3, far = (back ? 0.02 : 0.2 + R() * 0.2) * (0.5 + mid * 0.8);
        const pts = [[1.4, 0.05], [0.3, 0.12], [-fat, -0.12], ...Array.from({ length: 8 }, (_, k) => [-fat - far * Math.sqrt((k + 1) / 8) - (whole && k > 5 ? (k - 5) * 0.12 : 0), -0.12 - (k + 1) / 8 * (down - 0.12)])].map(([out, up], k) => new T.Vector3(x + Math.sin(k * 0.9 + off) * 0.05, o.y + o.h + up, o.z + o.s * out));
        K.tube(b, pts, (t) => r * (t < 0.15 ? 0.8 : 1) * (0.82 + 0.26 * Math.sin(t * 19 + off) + 0.14 * Math.sin(t * 41 + off * 3)) * (whole ? 1 + soft((t - 0.86) * 7) * 0.9 : Math.max(0.05, 1 - soft((t - 0.3) / 0.7))), { seg: 7, color: [0x54709f, 0x7d97c6, 0x34497a][i % 3], uv: [0, 0], shade: (t) => 0.45 + 0.4 * t + 0.35 * Math.abs(Math.sin(t * 9 + off)), centre: new T.Vector3(x, o.y, o.z + o.s * 9) });
      }
    },
  };
  // A trunk lying from west to east, squarer than a real one so that its top holds you up, with snow along it
  function fallen(o, on, rough, n, square) {
    const b = on('bark', o.x, o.z), s = on('snow', o.x, o.z), R = K.rng(Math.round(o.x * 3 + o.z)), rings = Math.max(6, Math.round(o.long / 1.5)), base = b.p.length / 3, pw = 2 / square, sg = (v) => Math.sign(v) * Math.abs(v) ** pw, wob = Array.from({ length: n }, () => 1 + (R() - 0.5) * rough * 0.5), slim = (t) => 1 - 0.1 * t;
    for (let i = 0; i <= rings; i++) for (let k = 0; k <= n; k++) {
      const t = i / rings, a = k / n * PI * 2, q = o.r * wob[k % n] * slim(t) * (1 + (R() - 0.5) * 0.03), y = sg(Math.cos(a)) * q, z = sg(Math.sin(a)) * q, white = soft(Math.cos(a) * 2 - 0.9) * 0.6;
      put(b, o.x + o.f * (0.5 - t) * o.long, o.y + Math.min(y, o.r - 0.04), o.z + z, 0, Math.cos(a), Math.sin(a), k / n * Math.max(2, Math.round(o.r * 5)), t * o.long / 2.6, blend([1.15, 1.12, 1.2], [9, 11, 15], white));
    }
    const face = (list, k, m, turn) => (turn > 0 ? list.push(k, k + 1, m, k + 1, m + 1, m) : list.push(k, m, k + 1, k + 1, m, m + 1));
    for (let i = 0; i < rings; i++) for (let k = 0; k < n; k++) { const q = base + i * (n + 1) + k; face(b.i, q, q + n + 1, o.f); }
    for (const e of [0, 1]) { // the ends, pale where it broke
      const c = put(b, o.x + o.f * (0.5 - e) * o.long, o.y, o.z, e ? -o.f : o.f, 0, 0, 0.5, 0.5, [3, 2.6, 2.4]);
      for (let k = 0; k <= n; k++) { const a = k / n * PI * 2, q = o.r * wob[k % n] * slim(e) * 0.98; put(b, o.x + o.f * (0.5 - e) * (o.long + (R() - 0.3) * o.r * 0.5), o.y + sg(Math.cos(a)) * q, o.z + sg(Math.sin(a)) * q, e ? -o.f : o.f, 0, 0, 0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5, [2.2, 2, 2]); }
      for (let k = 0; k < n; k++) if ((e ? -1 : 1) * o.f > 0) b.i.push(c, c + 1 + k, c + 2 + k); else b.i.push(c, c + 2 + k, c + 1 + k);
    }
    const sb = s.p.length / 3, m = 6, thick = Math.min(0.2, o.r * 0.22);
    for (let i = 0; i <= rings; i++) for (let k = 0; k <= m; k++) {
      const t = i / rings, u = k / m * 2 - 1, wide = o.r * slim(t) * (0.86 + 0.13 * Math.sin(i * 1.7 + (u > 0 ? 2 : 0))), end = i === 0 || i === rings ? 0.4 : 1, X = o.x + o.f * (0.5 - t) * o.long * 0.995;
      put(s, X, o.y + o.r * slim(t) - o.r * (1 - slim(t)) * 0 + thick * end * (1 - u ** 4) - (Math.abs(u) > 0.99 ? o.r * 0.3 : 0), o.z + u * wide, 0, 1, Math.abs(u) > 0.99 ? u * 1.6 : u * 0.35, X / 5, (o.z + u) / 5, SNOW);
    }
    for (let i = 0; i < rings; i++) for (let k = 0; k < m; k++) { const q = sb + i * (m + 1) + k; face(s.i, q, q + m + 1, -o.f); }
  }

  // ---------- The land ----------
  function ground(place) {
    const L = W.land, D = W.maps[W.map].land, N = L.n + 1, count = N * N, p = new Float32Array(count * 3), n = new Float32Array(count * 3), c = new Float32Array(count * 3), u = new Float32Array(count * 2), h = L.h;
    const nz = K.rng(4), speck = Float32Array.from({ length: 997 }, nz), geo = new T.BufferGeometry();
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
      const x = i * L.step - L.half, z = j * L.step - L.half, y = h[k], gx = (h[k + (i < L.n ? 1 : 0)] - h[k - (i ? 1 : 0)]) / 2, gz = (h[k + (j < L.n ? N : 0)] - h[k - (j ? N : 0)]) / 2, l = Math.hypot(gx, gz, 1), s = Math.hypot(gx, gz);
      p[k * 3] = x; p[k * 3 + 1] = y; p[k * 3 + 2] = z; n[k * 3] = -gx / l; n[k * 3 + 1] = 1 / l; n[k * 3 + 2] = -gz / l; u[k * 2] = x / 5; u[k * 2 + 1] = z / 5;
      const r = Math.hypot(x, z), out = D.past(x, z), rag = speck[k % 997] - 0.5;
      let tone = SNOW;
      if (out > 3) tone = blend(tone, [0.1, 0.115, 0.155], soft((s - 0.92 + rag * 0.3) * 3.4) * soft((out - 3) / 6)); // bare rock where it is too steep for snow
      if (r < 70) { const t = D.trail(x, z), w = D.stream(x, z); tone = blend(tone, [0.6, 0.67, 0.84], soft((2.6 - t) / 1.6) * 0.55); if (w < 2.6 && out < 0) tone = blend(tone, [0.5, 0.62, 0.86], soft((2.6 - w) / 2.6) * 0.8); }
      const k0 = 1 + rag * 0.05; c[k * 3] = tone[0] * k0; c[k * 3 + 1] = tone[1] * k0; c[k * 3 + 2] = tone[2] * k0;
    }
    for (const [name, a, size] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['uv', u, 2]]) geo.setAttribute(name, new T.BufferAttribute(a, size));
    const parts = 6, each = L.n / parts;
    for (let a = 0; a < parts; a++) for (let b = 0; b < parts; b++) { // in squares, so the ones behind you needn't be drawn
      const idx = [];
      for (let j = Math.round(a * each); j < Math.round((a + 1) * each); j++) for (let i = Math.round(b * each); i < Math.round((b + 1) * each); i++) { const k = j * N + i; idx.push(k, k + N, k + 1, k + 1, k + N, k + N + 1); }
      const g = new T.BufferGeometry(); for (const name in geo.attributes) g.setAttribute(name, geo.attributes[name]);
      g.setIndex(idx); g.boundingSphere = new T.Sphere(new T.Vector3((b + 0.5) * each * L.step - L.half, 0, (a + 0.5) * each * L.step - L.half), each * L.step * 0.71 + 46); g.boundingBox = new T.Box3(new T.Vector3(-L.half, -200, -L.half), new T.Vector3(L.half, 60, L.half));
      const m = new T.Mesh(g, mats.snow); m.receiveShadow = true; place.add(m);
    }
    const ice = new T.PlaneGeometry(46, 138), uv = ice.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 46 / 15, uv.getY(i) * 138 / 15);
    const m = new T.Mesh(ice, mats.ice); m.rotation.x = -PI / 2; m.position.y = D.ice + 0.03; m.receiveShadow = true; place.add(m);
  }

  // The mountains behind the mountains: too far off to reach, lit by the same moon and drowned in the mist
  function peaks(place, moon, mist) {
    const seg = 640, rows = 28, N = seg + 1, b = K.buffer(), noise = W.maps[W.map].land.noise, g = [];
    const crag = (x, z) => { let h = 0, k = 1, s = 84, high = 58; for (let i = 0; i < 6; i++) { const r = (1 - Math.abs(noise(x / s + i * 7.3 + 3, z / s - i * 3.1))) ** 2.3 * k; h += r * high; k = clamp(r * 1.8, 0, 1); s *= 0.46; high *= 0.52; } return h; }; // sharp ridges, with smaller ones on their backs
    for (let j = 0; j <= rows; j++) for (let i = 0; i < N; i++) {
      const t = j / rows, a = (i % seg) / seg * PI * 2, r = 186 + t * 112, x = Math.cos(a) * r, z = Math.sin(a) * r, up = soft(t / 0.74) * (t > 0.86 ? 1 - (t - 0.86) * 1.4 : 1);
      g.push(new T.Vector3(x, -38 + up * (46 + crag(x, z)), z));
    }
    const at = (i, j) => g[clamp(j, 0, rows) * N + (i + seg) % seg], A = new T.Vector3(), B = new T.Vector3();
    for (let j = 0; j <= rows; j++) for (let i = 0; i < N; i++) {
      A.subVectors(at(i + 1, j), at(i - 1, j)).cross(B.subVectors(at(i, j + 1), at(i, j - 1))).normalize(); if (A.y < 0) A.negate();
      const q = g[j * N + i], lit = soft(A.dot(moon) * 1.7 - 0.12), white = soft((A.y - 0.36 + noise(q.x / 5, q.z / 5) * 0.12) * 5.5);
      const tone = blend(blend([0.006, 0.01, 0.026], [0.02, 0.037, 0.095], white), blend([0.026, 0.037, 0.072], [0.17, 0.22, 0.36], white), lit);
      put(b, q.x, q.y, q.z, A.x, A.y, A.z, i / seg * 60, q.y / 26, blend(tone, mist, 0.12 + 0.88 * soft(1 - (q.y - 4) / 62)));
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const k = j * N + i; b.i.push(k, k + 1, k + N, k + 1, k + N + 1, k + N); }
    const m = new T.Mesh(K.toGeometry(b), mats.peaks); m.frustumCulled = false; m.renderOrder = -1; place.add(m);
  }
  // Everything on the map, as few meshes as possible: one for each material in each square of the map
  function build(moon, mist, worldMats) {
    init(); roofs = W.maps[W.map].land.roofs;
    const place = new T.Group(), cells = new Map(), more = [], red = [], flame = [], SIZE = 46, band = new T.MeshBasicMaterial(); band.color.setRGB(1.5, 0.04, 0.07);
    const on = (mat, x, z) => { const key = `${mat} ${Math.floor((x + 115) / SIZE)} ${Math.floor((z + 115) / SIZE)}`; let b = cells.get(key); if (!b) cells.set(key, (b = K.buffer())); return b; };
    ground(place); peaks(place, moon, mist);
    for (const o of W.props) DRAW[o.kind](o, on, 0, more, red, flame);
    for (const [key, b] of cells) {
      const name = key.split(' ')[0], m = new T.Mesh(K.toGeometry(b), mats[name]);
      m.castShadow = name !== 'shade' && name !== 'icicle'; m.receiveShadow = name !== 'icicle';
      place.add(m);
    }
    for (const m of more) place.add(m);
    for (const [list, mat] of [[red, band], [flame, worldMats.flame]]) for (const o of list) { const m = new T.Mesh(new T.BoxGeometry(o.w, o.h, o.d), mat); m.position.set(o.x, o.y, o.z); m.rotation.y = o.ry || 0; place.add(m); }
    return place;
  }

  // ---------- Falling snow ----------
  function buildFlakes() {
    const geo = new T.BufferGeometry();
    flakePos = Float32Array.from({ length: FLAKES * 3 }, (_, i) => (Math.random() * 2 - 1) * BOX[i % 3]);
    geo.setAttribute('position', new T.BufferAttribute(flakePos, 3).setUsage(T.DynamicDrawUsage));
    const m = new T.PointsMaterial({ map: glow([[0, 1], [0.35, 0.72], [1, 0]]), color: 0xe4ecff, size: 0.14, transparent: true, opacity: 0.9, depthWrite: false });
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', 'gl_PointSize = clamp(gl_PointSize, scale * .0075, scale * .026);\n#include <fog_vertex>'); }; // the far ones can still be seen, and the near ones are never a blob in front of your eyes
    flakes = new T.Points(geo, m);
    flakes.frustumCulled = false; flakes.visible = false;
  }
  function tick(dt, clock, eye) {
    const gust = 0.5 + 0.5 * Math.sin(clock * 0.23) * Math.sin(clock * 0.11 + 2);
    for (let i = 0; i < FLAKES; i++) {
      const j = i * 3, own = i % 17 / 17;
      flakePos[j] += (0.5 + gust * 1.4 + Math.sin(clock * 0.9 + i) * 0.35) * dt; flakePos[j + 1] -= (0.75 + own * 0.75) * dt; flakePos[j + 2] += (-0.35 - gust * 0.5 + Math.cos(clock * 0.8 + i * 1.7) * 0.35) * dt;
      for (let k = 0; k < 3; k++) { const rel = flakePos[j + k] - eye.getComponent(k), half = BOX[k]; if (rel > half || rel < -half) flakePos[j + k] = eye.getComponent(k) + ((rel + half) % (half * 2) + half * 2) % (half * 2) - half; }
      for (const [x, z] of roofs) if (Math.abs(flakePos[j] - x) < 5.1 && Math.abs(flakePos[j + 2] - z) < 4.4 && flakePos[j + 1] > -0.5 && flakePos[j + 1] < 5) flakePos[j + 1] -= 7; // none indoors
    }
    flakes.geometry.attributes.position.needsUpdate = true;
  }

  // One small piece of everything, so render.js can have the shaders built while the menu is up
  function samples() {
    init();
    const b = K.buffer(); for (const [x, z] of [[0, 0], [0.1, 0], [0, 0.1]]) put(b, x, 0, z, 0, 1, 0, x, z, [1, 1, 1]); b.i.push(0, 2, 1);
    const geo = K.toGeometry(b), list = Object.entries(mats).filter(([k]) => k !== 'halo' && k !== 'shade').map(([, m]) => { const q = new T.Mesh(geo, m); q.castShadow = q.receiveShadow = true; return q; });
    const snow = new T.Points(flakes.geometry, flakes.material); snow.frustumCulled = false; // its own points: with any that have a uv, three.js makes a shader the real ones can't be seen with
    return [...list, new T.Sprite(mats.halo), snow];
  }

  TV.Winter = { init, build, tick, samples, get flakes() { init(); return flakes; } };
})();

// The kraken: something under the water of Low Tide, and under its sand. It reaches for people, throws containers, and once in a match
// it takes the front off both ships. Only rules and shapes in here, tentacles.js draws them.
// The host decides when it attacks, and whom. From there on every browser works out the same arms from the same few numbers, and judges
// only its own player, like the Vigil (see vigil.js). So whether you get away never depends on the connection.
(() => {
  const C = TV.C, K = C.kraken, W = TV.World, PI = Math.PI, { clamp, rand } = TV;
  const mix = (a, b, k) => a + (b - a) * k, any = (l) => l[Math.floor(Math.random() * l.length)];
  const part = (a, b, t) => clamp((t - a) / (b - a), 0, 1), soft = (a, b, t) => { const k = part(a, b, t); return k * k * (3 - 2 * k); }; // from 0 at a to 1 at b
  const noise = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }; // the same in every browser
  const num = (v, lo, hi, or = 0) => (Number.isFinite(v) ? clamp(v, lo, hi) : or), cut = (n) => Math.round(n * 100) / 100;
  const home = () => { const m = W.maps[W.map]; return (m && m.kraken) || null; }; // the numbers of a map that has one, see harbour.js
  const LONG = 3.1, WIDE = 1.3, HALF = 1.55; // half the length, and half the width and height, of a container. Cut in two, each is half as long

  // ---------- What it has done to the map ----------
  // There is one map for the page. Bots play on it in the host's page, each with a match of their own: they may look, but not touch (see
  // quietly() in crowd.js). What was taken away is only left out, so it can all be put back for the next match.
  const stage = {
    map: '', locked: false, n: 0, // n: goes up with every change
    boxes: [], decor: [], signs: [], ships: [], crates: [], // everything as it was built, and the pieces it can take
    torn: false, moved: [], added: [], // are the fronts of the ships gone? Containers that were thrown: { i, at: where they or their halves lie }
    take(name) {
      this.map = name; this.torn = false; this.moved = []; this.added = []; this.n++;
      for (const k of ['boxes', 'decor', 'signs']) this[k] = [...W[k]];
      const piece = (id) => ({ id, boxes: this.boxes.filter((b) => b.part === id), decor: this.decor.filter((b) => b.part === id), signs: this.signs.filter((b) => b.part === id) });
      this.ships = ['ship0', 'ship1'].map(piece); this.crates = [];
      for (let i = 0, c; (c = piece(`crate${i}`)).boxes.length; i++) {
        const b = c.boxes[0];
        this.crates.push({ ...c, x: (b.x0 + b.x1) / 2, y: b.y1 - WIDE, z: (b.z0 + b.z1) / 2, flat: b.x1 - b.x0 > b.z1 - b.z0, kind: b.kind });
      }
    },
    set(torn, moved) {
      if (this.locked || this.map !== W.map) return;
      const gone = new Set();
      this.torn = torn; this.moved = moved; this.added = [];
      if (torn) for (const s of this.ships) for (const b of s.boxes) gone.add(b);
      for (const m of moved) {
        for (const b of this.crates[m.i].boxes) gone.add(b);
        for (const q of m.at) { const l = q.half ? HALF : LONG, x = q.flat ? l : WIDE, z = q.flat ? WIDE : l; this.added.push({ x0: q.x - x, x1: q.x + x, y0: q.y - WIDE - 0.7, y1: q.y + WIDE, z0: q.z - z, z1: q.z + z, kind: this.crates[m.i].kind }); }
      }
      W.boxes.length = 0;
      for (const b of this.boxes) if (!gone.has(b)) W.boxes.push(b);
      W.boxes.push(...this.added); this.n++;
    },
    tear() { this.set(true, this.moved); },
    put(i, at) { this.set(this.torn, [...this.moved.filter((m) => m.i !== i), { i, at }]); }, // at: nowhere, while it is in the air
    mend() { if (this.torn || this.moved.length) this.set(false, []); },
    // For somebody who joins later
    get state() { return { t: +this.torn, m: this.moved.map((m) => [m.i, ...m.at.flatMap((q) => [cut(q.x), cut(q.y), cut(q.z), +q.flat, +q.half])]) }; },
    read(s) {
      const moved = [];
      for (const l of (s && Array.isArray(s.m) ? s.m : []).slice(0, 24)) {
        if (!Array.isArray(l) || !this.crates[l[0]] || moved.some((m) => m.i === l[0])) continue;
        const at = [];
        for (let k = 1; k + 4 < l.length && at.length < 2; k += 5) at.push({ x: num(l[k], -120, 120), y: num(l[k + 1], -5, 30), z: num(l[k + 2], -120, 120), flat: !!l[k + 3], half: !!l[k + 4] });
        moved.push({ i: l[0], at });
      }
      return { torn: !!(s && s.t), moved };
    },
  };

  // ---------- An arm ----------
  // A row of joints, each with a place, a thickness, and what it bends around there: x, y, z, r, ax, ay, az. They sit at fixed distances from the tip, closer
  // together where it is thin. So an arm keeps its shape however it moves, and comes up out of the water tip first.
  const N = 56, S = 7;
  const BUILD = {
    hand: { gap: (m) => 0.17 * m + 0.0004 * m ** 3, thick: (l) => 0.05 + 0.95 * Math.min(1, l / 46) ** 0.95 },
    giant: { gap: (m) => 1.2 * m + 0.03 * m * m, thick: (l) => 0.07 + 0.93 * Math.min(1, l / 105) ** 0.62 },
  };
  for (const b of Object.values(BUILD)) { b.at = Float64Array.from({ length: N + 1 }, (_, m) => b.gap(m)); b.r = b.at.map((l) => b.thick(l)); }

  // A line for an arm to lie along
  class Path {
    constructor() { this.n = 0; this.p = new Float64Array(S * 96); }
    get long() { return this.p[this.n * S - 1]; }
    clear() { this.n = 0; return this; }
    to(x, y, z, a) {
      const p = this.p, i = this.n++ * S;
      p[i] = x; p[i + 1] = y; p[i + 2] = z; p[i + 3] = a.x; p[i + 4] = a.y; p[i + 5] = a.z;
      p[i + 6] = i ? p[i - 1] + Math.hypot(x - p[i - S], y - p[i - S + 1], z - p[i - S + 2]) : 0;
    }
    // Puts the joints on it, with the tip `tip` metres from the start. What is left over goes on straight down
    lay(J, tip, build, size) {
      const p = this.p;
      let k = this.n - 2;
      for (let j = N; j >= 0; j--) {
        const m = N - j, s = tip - build.at[m], o = j * S;
        while (k > 0 && p[k * S + 6] > s) k--;
        const i = k * S, f = (s - p[i + 6]) / Math.max(1e-6, p[i + S + 6] - p[i + 6]), g = clamp(f, 0, 1);
        for (let c = 0; c < 3; c++) { J[o + c] = p[i + c] + (p[i + S + c] - p[i + c]) * f; J[o + 4 + c] = p[i + 3 + c] + (p[i + S + 3 + c] - p[i + 3 + c]) * g; }
        J[o + 3] = build.r[m] * size;
      }
    }
  }
  const path = new Path(), A = new Float64Array(S * (N + 1)), B = new Float64Array(S * (N + 1)), DOWN = { x: 0, y: -1, z: 0 }, o3 = { x: 0, y: 0, z: 0 }, e3 = { x: 0, y: 0, z: 0 };
  const DEEP = -50, UNDER = 47; // every line starts that far down. This far along it, the tip is still out of sight

  // Up out of the water at b, looking towards d, with its end rolled up. curl: how tightly. big: how much larger the roll is
  function loom(b, d, high, t, seed, curl, big = 1) {
    const a = { x: d.z, y: 0, z: -d.x };
    path.clear(); path.to(b.x, DEEP, b.z, a); path.to(b.x, -6, b.z, a);
    let f = 0, side = 0, y = 0, head = 0.25;
    for (let i = 1; i <= 9; i++) {
      const s = i / 9;
      y = -6 + (high + 6) * s;
      f = (1.4 * s * s - 1.9 * Math.sin(PI * s) * s + Math.sin(t * 1.3 + seed * 5 + s * 2.2) * 0.6 * s) * big; side = Math.sin(t * 1.7 + seed * 9 + s * 2.6) * 1.1 * s ** 1.5 * big;
      path.to(b.x + d.x * f - d.z * side, y, b.z + d.z * f + d.x * side, a);
    }
    for (let i = 0; i < 20; i++) {
      head += (0.05 + i * 0.021 + Math.sin(t * 2.3 + seed * 3 - i * 0.2) * 0.04) * curl;
      f += Math.sin(head) * 0.42 * big; y += Math.cos(head) * 0.42 * big;
      path.to(b.x + d.x * f - d.z * side, y, b.z + d.z * f + d.x * side, a);
    }
  }
  // Up out of the water at b, over in an arch as high as top, and straight down on e
  function arch(b, e, d, top, t, seed) {
    const a = { x: d.z, y: 0, z: -d.x }, low = Math.min(Math.max(1.5, e.y), top - 1);
    path.clear(); path.to(b.x, DEEP, b.z, a); path.to(b.x, -6, b.z, a); path.to(b.x, Math.min(0, low), b.z, a);
    for (let i = 0; i <= 12; i++) {
      const q = i / 12, k = (1 - Math.cos(q * PI)) / 2, s = Math.sin(q * PI), w = Math.sin(t * 2.1 + seed * 7 + q * 4) * 0.5 * s;
      path.to(mix(b.x, e.x, k) - d.z * w, low + s * (top - low), mix(b.z, e.z, k) + d.x * w, a);
    }
  }
  // Up out of the water at b, over in a low bow, and out to s, where it runs the way it looks. The very end is raised a little, and feels about
  function stretch(b, s, t, seed) {
    const d = towards(b, s), far = Math.hypot(s.x - b.x, s.z - b.z), a = { x: d.z, y: 0, z: -d.x }, top = Math.max((s.y + 1) * 1.25, 4 + far * 0.3), l = 1.5 + far * 0.42, g = s.g * 0.55, c = Math.cos(g);
    const x1 = b.x - d.x * 1.2, z1 = b.z - d.z * 1.2, x2 = s.x - Math.sin(s.h) * c * l, y2 = s.y - Math.sin(g) * l + far * 0.05, z2 = s.z - Math.cos(s.h) * c * l;
    path.clear(); path.to(b.x, DEEP, b.z, a); path.to(b.x, -6, b.z, a);
    for (let i = 0; i <= 18; i++) {
      const f = i / 18, e = 1 - f, p0 = e ** 3, p1 = 3 * e * e * f, p2 = 3 * e * f * f, p3 = f ** 3, w = Math.sin(t * 2.6 + seed * 7 - f * 4.5) * 0.6 * Math.sin(f * PI);
      path.to(p0 * b.x + p1 * x1 + p2 * x2 + p3 * s.x - d.z * w, p1 * top + p2 * y2 + p3 * s.y + Math.sin(t * 3.3 + seed * 5 - f * 6) * 0.3 * Math.sin(f * PI), p0 * b.z + p1 * z1 + p2 * z2 + p3 * s.z + d.x * w, a);
    }
    for (let i = 1, e = g, r = s.h, x = s.x, y = s.y, z = s.z; i <= 6; i++) { e += 0.17; r += Math.sin(t * 4.1 + seed * 11) * 0.07; x += Math.sin(r) * Math.cos(e) * 0.24; y += Math.sin(e) * 0.24; z += Math.cos(r) * Math.cos(e) * 0.24; path.to(x, y, z, a); }
  }
  const chest = (p) => ({ x: p.pos.x, y: p.pos.y + p.h * 0.62, z: p.pos.z });
  const towards = (a, b) => { const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l }; };
  // A place where an arm comes up. y: of the water or the sand there. dry: is it sand? roof: how much room there is above, inside a ship. inland: is it on
  // the island? long: how far an arm gets from there
  const above = (x, y, z, most) => { const hit = W.raycast({ x, y, z }, { x: 0, y: 1, z: 0 }, most); return hit ? hit.t : 99; };
  function spot(x, z) {
    const { sea, seaward } = home(), g = W.groundAt(x, z), y = Math.max(g, sea), inland = seaward(x, z).far > 0;
    return { x, z, y, dry: g > sea, roof: above(x, y + 0.5, z, 17) + 0.5, inland, long: inland ? K.grab.short : K.grab.long };
  }
  // Out at sea, straight out from (x, z), and a little to one side
  function offshore(x, z, aside) { const o = home().seaward(x, z); return spot(x + o.x * (o.far + 9) - o.z * aside, z + o.z * (o.far + 9) + o.x * aside); }
  // How near a stretch of line comes to the arm between two joints, squared. nearAt: how far along that stretch
  let nearAt = 0;
  function nearest(px, py, pz, dx, dy, dz, J, i) {
    const ex = J[i + S] - J[i], ey = J[i + S + 1] - J[i + 1], ez = J[i + S + 2] - J[i + 2], rx = px - J[i], ry = py - J[i + 1], rz = pz - J[i + 2];
    const a = dx * dx + dy * dy + dz * dz || 1e-9, e = ex * ex + ey * ey + ez * ez || 1e-9, f = ex * rx + ey * ry + ez * rz, c = dx * rx + dy * ry + dz * rz, b = dx * ex + dy * ey + dz * ez, q = a * e - b * b;
    let s = q > 1e-9 ? clamp((b * f - c * e) / q, 0, 1) : 0, t = (b * s + f) / e;
    if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
    nearAt = s;
    return (rx + dx * s - ex * t) ** 2 + (ry + dy * s - ey * t) ** 2 + (rz + dz * s - ez * t) ** 2;
  }

  class Arm {
    constructor(of, build, size, b, seed) { this.of = of; this.build = build; this.size = size; this.b = b; this.seed = seed; this.J = new Float64Array(S * (N + 1)); this.at = NaN; this.freed = null; this.shown = null; }
    // Its joints at a moment of the attack
    shape(t) { if (t !== this.at || this.shown) { this.at = this.shown ? NaN : t; this.of.pose(this, t); } return this.J; }
    lay(J, tip) { path.lay(J, tip, BUILD[this.build], this.size); }
    // Between two shapes, each joint by as much as w(how far along it is) says
    blend(w) { const { J } = this; for (let j = 0, i = 0; j <= N; j++) { const k = w(j / N); for (let c = 0; c < S; c++, i++) J[i] = A[i] + (B[i] - A[i]) * k; } }
    // And from there towards a third one
    mingle(H, w) { const { J } = this; for (let j = 0, i = 0; j <= N; j++) { const k = w(j / N); for (let c = 0; c < S; c++, i++) J[i] += (H[i] - J[i]) * k; } }
  }

  // ---------- It grabs ----------
  // Arms that come up one after the other, look round, and reach for whoever is nearest. They follow them for a while, and give up if they get away.
  // Shots and slashes send them back into the water. Whoever is caught is lifted up and thrown across the map. The host says whom an arm goes for. Where
  // its end is, every browser works out for itself, from where it knows that person to be: what counts is what the one it is after sees
  const LATE = 1e9, F = 8, O = { h: 0, g: 0, k: 0, c: 0, x: 0, y: 0, z: 0 }; // LATE: not yet. F: how many numbers of an arm are kept for each moment, see keep
  const HOLD = new Float64Array(S * (N + 1)), turnTo = (h, to, most) => h + clamp(Math.atan2(Math.sin(to - h), Math.cos(to - h)), -most, most), step = (v, to, most) => v + clamp(to - v, -most, most);
  class Grab {
    // list: [x and z of where it comes up, which way it looks, x and z of where it throws you, how long it waits before it comes up, how high up somebody is]
    constructor(n, t0, list) {
      this.kind = 'grab'; this.n = n; this.t0 = t0;
      this.arms = list.map(([x, z, face, tx, tz, from, high], i) => {
        const b = spot(x, z), big = clamp(b.roof / 16, 0.45, 1), seed = noise(n * 1.7 + i), up = from + (b.dry ? K.grab.stir : 0), arm = new Arm(this, 'hand', mix(1.3, 1.7, noise(n + i * 3.1)) * mix(0.65, 1, part(6, 15, b.roof)), b, seed);
        return Object.assign(arm, {
          i, from: up, tx, tz, x, y: 0, z, face, hp: K.grab.nerve, stirred: false, up: false, under: false, film: [],
          big, tall: b.y + Math.min(Math.max(11 + seed * 2, high + 3) + seed, b.roof - 0.7 - 4.6 * big), lift: K.grab.high, // smaller under a roof. lift: how far up it takes somebody
          goal: null, seen: 0, next: up + K.grab.rise + rand(...K.grab.look), peekT: 0, over: false, // whom it is after, since when, and is there something in between?
          who: null, mine: null, got: null, gone: null, crushT: 0, // whom it has, if that is you, and since when. gone: when it gave up
          q: { h: face, g: 0, k: 0, c: 0.5, x: b.x, y: 12, z: b.z, vx: 0, vy: 0, vz: 0 }, // see keep
        });
      });
    }
    get end() { return Math.max(...this.arms.map((a) => this.off(a))) + 2; }
    // When an arm lets go, or gives up
    off(a) { return a.freed !== null ? a.freed : a.who !== null ? a.got + K.grab.hold : a.gone !== null ? a.gone : LATE; }
    rings() { return []; }

    // How it holds its end: the way that looks (h round, g up or down), how far it is stretched out towards somebody (k, 0 to 1), how much it is
    // rolled up (c), and where it is. All of it is kept, for the kill cam
    keep(a, t) { const { q } = a; a.film.push(t, q.h, q.g, q.k, q.c, q.x, q.y, q.z); }
    at(a, t) {
      const f = a.film, n = f.length / F;
      if (!n) return a.q;
      let lo = 0, hi = n - 1;
      if (t >= f[hi * F]) lo = hi; else if (n > 1 && t >= f[(hi - 1) * F]) lo = hi - 1;
      else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (f[m * F] <= t) lo = m; else hi = m; }
      const i = lo * F, j = hi * F, k = lo === hi ? 0 : clamp((t - f[i]) / (f[j] - f[i] || 1), 0, 1);
      O.h = mix(f[i + 1], f[j + 1], k); O.g = mix(f[i + 2], f[j + 2], k); O.k = mix(f[i + 3], f[j + 3], k); O.c = mix(f[i + 4], f[j + 4], k); O.x = mix(f[i + 5], f[j + 5], k); O.y = mix(f[i + 6], f[j + 6], k); O.z = mix(f[i + 7], f[j + 7], k);
      return O;
    }
    // Where the feet are of whoever it has
    hand(a, t, o) {
      const g = K.grab, s = a.got === null ? 0 : t - a.got;
      o.x = a.x; o.y = a.y; o.z = a.z;
      if (s <= 0) return o;
      const d = towards(a, { x: a.tx, z: a.tz }), up = soft(0, 0.8, s), k = part(g.hold - 0.3, g.hold, s), by = k * k * 4.5 - soft(g.hold - 0.75, g.hold - 0.3, s) * 4; // back, and then over your head and away
      o.x += d.x * by + Math.sin(s * 3.1 + a.seed * 6) * 1.1 * up; o.y += (a.lift + Math.sin(s * 4.3) * 0.5) * up + Math.abs(by) * 0.35 * a.lift / g.high; o.z += d.z * by + Math.cos(s * 2.7 + a.seed * 4) * 1.1 * up;
      return o;
    }
    pose(a, t) {
      const g = K.grab, off = this.off(a), q = this.at(a, t), k = q.k * q.k * (3 - 2 * q.k);
      loom(a.b, { x: Math.sin(q.h), z: Math.cos(q.h) }, a.tall, t, a.seed, q.c, a.big);
      a.lay(A, mix(mix(UNDER, path.long, soft(0.1, g.rise, t - a.from)), UNDER, soft(off + 0.4, off + 1.6, t)));
      if (k > 0) { stretch(a.b, q, t, a.seed); a.lay(B, path.long); }
      a.blend(() => k);
      if (a.got === null || t < a.got) return;
      // Round them, the end first. The loops end a little above the hips, the tip sticks out. Yourself you would hardly see them there, so for your own eyes they are wider, and higher
      const h = a.shown || this.hand(a, Math.min(t, off), o3), d = towards(a.b, h), own = a.mine && !a.shown, shut = soft(0, 0.2, t - a.got) * (1 - soft(off, off + 0.2, t));
      const r = mix(1.8, own ? 0.72 : 0.46, shut), turns = mix(0.7, 1.7, shut), a0 = Math.atan2(-d.x, d.z), y = h.y + (own ? C.move.eyeStand - 0.26 : 1.22);
      e3.x = h.x + Math.cos(a0) * r - d.x * 0.35; e3.y = y + 1.5; e3.z = h.z + Math.sin(a0) * r - d.z * 0.35;
      arch(a.b, e3, d, Math.min(Math.max(13, h.y + 8), a.b.y + a.b.roof - 0.8), t, a.seed);
      for (let i = 0; i <= 26; i++) { const f = i / 26, w = a0 + f * turns * 2 * PI, R = r + Math.max(0, f - 0.86) * 1.6; path.to(h.x + Math.cos(w) * R, y - f * 0.5 + Math.max(0, f - 0.86) * 2.2, h.z + Math.sin(w) * R, DOWN); }
      a.lay(HOLD, path.long);
      a.mingle(HOLD, (u) => soft(0, mix(0.6, 0.2, u), t - a.got) * (1 - soft(off + 0.1, off + 0.75, t)));
    }

    tick(kr, t, dt) {
      const g = K.grab;
      for (const a of this.arms) {
        const u = t - a.from;
        if (a.b.dry && !a.stirred && u > -g.stir) { a.stirred = true; kr.emit('stir', a.b, a); }
        if (u < 0) continue;
        if (!a.up) { a.up = true; kr.emit('rise', a.b, a); }
        if (this.off(a) === LATE && u > g.rise + g.stay + 6) a.gone = t; // it doesn't stay for ever, whatever went wrong
        if (kr.host) this.seek(kr, a, t, u);
        if (a.mine) this.carry(kr, a, t, dt);
        this.move(kr, a, t, dt); this.keep(a, t);
        if (!a.under && t > this.off(a) + 1.1) { a.under = true; kr.emit('sink', a.b, a); }
      }
    }
    // The host: whom does it go for now? The nearest one it can see, and nobody who has another one after them, or just got rid of one
    seek(kr, a, t, u) {
      const g = K.grab, far = (p) => Math.hypot(p.pos.x - a.b.x, p.pos.z - a.b.z);
      if (!kr.playing || u < g.rise || a.who !== null || t >= this.off(a)) return;
      if (a.goal !== null) {
        const p = kr.person(a.goal);
        if (p && !p.dead && !p.held && !(p.safeT > 0) && t - a.seen < g.notice + g.chase && kr.gets(a.b, p.pos, 5)) return;
        a.next = t + 0.5; kr.order({ a: 'goal', n: this.n, i: a.i, w: null }); // got away
        return;
      }
      if (t < a.next) return;
      a.next = t + 0.1;
      const J = a.shape(t), [e, low] = [N, 36].map((j) => ({ x: J[j * S], y: J[j * S + 1], z: J[j * S + 2] })); // its end, and a place further down
      const best = kr.people.filter(([id, p]) => kr.gets(a.b, p.pos) && !this.arms.some((o) => o !== a && o.goal === id && o.who === null && t < this.off(o) + g.rest)).sort((p, o) => far(p[1]) - far(o[1])).find(([, p]) => W.canSee(e, chest(p)) || W.canSee(low, chest(p)));
      if (best) kr.order({ a: 'goal', n: this.n, i: a.i, w: best[0] }); else if (u > g.rise + g.stay) kr.order({ a: 'back', n: this.n, i: a.i });
    }
    // It has seen somebody, or lost them
    aim(kr, a, id, t) {
      if (a.who !== null || t >= this.off(a)) return;
      a.goal = id;
      if (id === null) return;
      if (a.q.k < 0.02) { const J = a.shape(t); Object.assign(a.q, { x: J[N * S], y: J[N * S + 1], z: J[N * S + 2], vx: 0, vy: 0, vz: 0 }); } // from where its end is now
      a.seen = t; a.went = false; a.peekT = 0; a.over = false; kr.emit('seen', a.q, a, id === kr.me);
    }
    // What its end does
    move(kr, a, t, dt) {
      const g = K.grab, { q } = a, off = this.off(a), p = a.goal === null || a.who !== null || t >= off ? null : kr.person(a.goal);
      if (p && !p.dead) {
        const to = chest(p), x = to.x - q.x, y = to.y - q.y, z = to.z - q.z, far = Math.hypot(x, y, z) || 1, w = t - a.seen;
        q.h = turnTo(q.h, Math.atan2(x, z), 7 * dt); q.g = step(q.g, Math.atan2(y, Math.hypot(x, z)), 4 * dt); q.c = step(q.c, 0.22, 2 * dt);
        if (w < g.notice) { q.k = step(q.k, 0.4, 1.2 * dt); this.push(q, -x, 9, -z, 3.4, 30 * dt); } // draws back first, like anything that is about to reach out
        else {
          if (!a.went) { a.went = true; kr.emit('reach', q, a, p === kr.game.player); }
          if ((a.peekT -= dt) <= 0) { a.peekT = 0.06; a.over = far > 1 && !W.canSee(q, to); } // something in the way? Over the top of it
          q.k = step(q.k, 1, 2.4 * dt); this.push(q, x, y + (a.over ? 5 : 0), z, g.speed, g.push * dt);
        }
        this.go(a, dt);
        if (p === kr.game.player && w >= g.notice && !a.over && far < g.near && kr.reaches(p)) this.take(kr, a, t);
      } else if (t >= off) { // back into the water: with a start if it was hurt, and after a throw its end follows through first
        const hurt = a.freed !== null;
        if (!a.last) {
          a.last = true;
          if (a.who !== null) { const J = a.shape(t), d = towards(a, { x: a.tx, z: a.tz }); Object.assign(q, { h: hurt ? q.h : Math.atan2(d.x, d.z), g: 0, k: 1, x: J[N * S], y: J[N * S + 1], z: J[N * S + 2] }); } // its end was round somebody
          const v = hurt ? -10 : a.who !== null ? 13 : 0;
          q.vx = Math.sin(q.h) * v; q.vy = hurt ? 9 : 2; q.vz = Math.cos(q.h) * v;
        }
        q.k = step(q.k, 0, 1.5 * dt); q.c = step(q.c, hurt ? 1.05 : 0.75, (hurt ? 5 : 1.5) * dt); this.push(q, 0, 0, 0, 0, 16 * dt); this.go(a, dt);
      } else if (a.who === null) { // looks round: a turn of the head, a moment of rest, another one
        const n = Math.floor((t - a.from) / 0.7 + a.seed * 3);
        q.h = turnTo(q.h, a.face + (noise(a.seed * 31 + n * 7.7) - 0.5) * 2.3, 3 * dt); q.g = step(q.g, 0, 2 * dt); q.k = step(q.k, 0, 1.6 * dt); q.c = step(q.c, 0.26 + 0.2 * noise(a.seed * 17 + n * 3.3), 0.6 * dt);
      }
    }
    // Faster towards (x, y, z), up to that speed. most: how much can change
    push(q, x, y, z, speed, most) {
      const l = Math.hypot(x, y, z) || 1, ax = x / l * speed - q.vx, ay = y / l * speed - q.vy, az = z / l * speed - q.vz, n = Math.hypot(ax, ay, az), f = n > most ? most / n : 1;
      q.vx += ax * f; q.vy += ay * f; q.vz += az * f;
    }
    // On it goes, but not into the sand, and not through anything: up and over it, or along it under a roof
    go({ q, b }, dt) {
      const x = q.x + q.vx * dt, y = q.y + q.vy * dt, z = q.z + q.vz * dt, shut = () => W.overlap(q.x, q.y - 0.3, q.z, 0.3, 0.6);
      if (!W.overlap(x, y - 0.3, z, 0.3, 0.6)) { q.x = x; q.y = y; q.z = z; }
      else if (b.roof > 16) { q.vx *= 0.6; q.vz *= 0.6; q.vy = Math.max(q.vy, 7); q.y += q.vy * dt; }
      else for (const [k, v, to] of [['x', 'vx', x], ['z', 'vz', z], ['y', 'vy', y]]) { const was = q[k]; q[k] = to; if (shut()) { q[k] = was; q[v] *= 0.5; } }
      q.y = Math.max(q.y, Math.max(W.groundAt(q.x, q.z), -0.5) + 0.5);
    }
    // It is close enough to you. A parry turned towards it sends it back, anything else and it has you
    take(kr, a, t) {
      const g = K.grab, p = kr.game.player, d = towards(a.b, p.pos);
      if (p.canParry({ x: d.x, y: 0, z: d.z })) { kr.game.onParry(p.parried(), { x: a.q.x, y: a.q.y, z: a.q.z }); kr.wound(this, a, g.strong); return; }
      this.hold(a, kr.me, p, t); a.mine = p; a.crushT = 0;
      p.seize(a); kr.tell({ a: 'caught', n: this.n, i: a.i }); kr.emit('caught', p.pos, a, true); kr.hurt(g.hurt, a.b);
    }
    hold(a, who, p, t) {
      a.who = a.goal = who; a.got = t; a.gone = a.freed = null; a.hp = K.grab.strong;
      if (!p) return;
      a.x = p.pos.x; a.y = p.pos.y; a.z = p.pos.z; a.lift = clamp(Math.min(above(a.x, a.y + 1, a.z, 12) - 1.6, W.edge[2] - 2 - a.y), 0.6, K.grab.high);
    }
    // It has you
    carry(kr, a, t, dt) {
      const g = K.grab, p = a.mine, now = kr.game.player;
      if (now !== p || p.dead) { a.mine = null; p.held = null; a.freed = a.freed ?? t; kr.tell({ a: 'free', n: this.n, i: a.i }); return; }
      if (a.freed !== null || a.hp <= 0) { // somebody cut it
        a.freed = a.freed ?? t; a.mine = null; p.release(p.vel.x * 0.2, 3, p.vel.z * 0.2, 1.6); kr.clear(p);
        kr.tell({ a: 'free', n: this.n, i: a.i }); kr.emit('free', p.pos, a, true); return;
      }
      let { x, y, z } = this.hand(a, t, o3);
      const fits = (x, y, z) => !W.overlap(x, y, z, p.hw, p.h);
      if (!fits(x, y, z)) { if (fits(p.pos.x, y, p.pos.z)) { x = p.pos.x; z = p.pos.z; } else if (fits(x, p.pos.y, z)) y = p.pos.y; else ({ x, y, z } = p.pos); } // not through a wall
      p.vel.x = (x - p.pos.x) / dt; p.vel.y = (y - p.pos.y) / dt; p.vel.z = (z - p.pos.z) / dt;
      p.pos.x = x; p.pos.y = y; p.pos.z = z; p.grounded = p.onLand = false;
      if ((a.crushT += dt) > 0.5) { a.crushT = 0; kr.hurt(g.crush, a.b); }
      if (t < a.got + g.hold || p.dead) return;
      const dx = a.tx - x, dz = a.tz - z, T = clamp(Math.hypot(dx, dz) / g.fly, mix(0.5, 1.4, part(2, g.high, a.lift)), 2.3); // in the air for that long, if nothing is in the way. Flat under a roof
      a.mine = null; p.release(dx / T, (1 - y) / T + C.move.gravity * T / 2, dz / T, T + 1.2); kr.clear(p);
      kr.emit('toss', p.pos, a, true); kr.hurt(g.toss, a.b);
    }
    // The round is over: you are taken off it, with nothing more to it, and the others go back
    calm(t) { for (const a of this.arms) { if (a.mine) { a.mine.release(0, 0, 0, 1.6); a.mine = null; a.freed = a.freed ?? t; } else if (this.off(a) === LATE) a.gone = t; } }
  }
  // ---------- It throws ----------
  // Takes one of the containers, and throws it at a ring. Parry it just as it lands, and it comes down in two halves beside you
  const lies = (o, halved) => (!halved ? [{ x: o.x, y: o.y, z: o.z, flat: o.flat, half: false }]
    : [-1, 1].map((s) => { const x = o.x + (o.flat ? s * 2.9 : 0) + o.dir.x * 1.4, z = o.z + (o.flat ? 0 : s * 2.9) + o.dir.z * 1.4; return { x, y: o.deck ? o.y : Math.max(W.groundAt(x, z), -1) + WIDE - 0.15, z, flat: o.flat, half: true }; }));
  class Hurl {
    constructor(n, t0, i) {
      const c = stage.crates[i], seed = noise(n * 1.7);
      this.kind = 'hurl'; this.n = n; this.t0 = t0; this.i = i; this.c = c; this.to = null; this.cut = null; this.up = this.held = this.asked = this.gone = this.down = false;
      this.arms = [Object.assign(new Arm(this, 'hand', 1.75, offshore(c.x, c.z, (seed < 0.5 ? -1 : 1) * (6 + seed * 3)), seed), { i: 0, x: c.x, y: c.y, z: c.z, hp: Infinity })];
      this.p = { x: c.x, y: c.y, z: c.z, yaw: 0, roll: 0, tilt: 0 };
    }
    get end() { return K.hurl.land + 1.2; }
    off() { return K.hurl.go; }
    rings(t) { const h = K.hurl, o = this.to; return o && t < h.land ? [{ n: this.n, x: o.x, y: o.y - WIDE, z: o.z, r: h.size, k: clamp((t - this.seen) / (h.land - this.seen), 0, 1), left: h.land - t, kind: 'hurl', dir: { x: o.dir.x, y: 0, z: o.dir.z } }] : []; }
    // Where the container is: its middle, which way it points, and how far it has rolled over that way
    spot(t) {
      const h = K.hurl, { c, p, to } = this, up = soft(h.lift, h.lift + 0.85, t), s = home().seaward(c.x, c.z), d = to ? to.dir : { x: -s.x, z: -s.z }, was = c.flat ? PI / 2 : 0;
      const k = part(h.go - 0.2, h.go, t), by = k * k * 6 - soft(h.go - 0.55, h.go - 0.2, t) * 4;
      p.x = c.x + s.x * 2.5 * up + d.x * by + Math.sin(t * 2.7) * 0.4 * up; p.y = c.y + 8.5 * up + Math.max(0, k) * 1.5 + Math.sin(t * 3.3) * 0.3 * up; p.z = c.z + s.z * 2.5 * up + d.z * by + Math.cos(t * 2.3) * 0.4 * up;
      p.yaw = was + Math.sin(t * 2.1) * 0.12 * up; p.roll = 0; p.tilt = Math.sin(t * 2.9 + 1) * 0.1 * up;
      if (!to) return p;
      let end = to.flat ? PI / 2 : 0; if (end - was > PI / 2) end -= PI; // it looks the same the other way round
      p.yaw += (end - was) * soft(h.go - 0.4, h.land - 0.1, t);
      if (t <= h.go) return p;
      const F = h.land - h.go, q = Math.min(t, h.land) - h.go, G = 24, e = q / F, x = p.x, y = p.y, z = p.z;
      // The long side is across the way it flies, so it rolls over and over, and comes to rest flat
      const roll = Math.sign(Math.sin(end) * d.z - Math.cos(end) * d.x) || 1;
      p.x = mix(x, to.x, e); p.z = mix(z, to.z, e); p.y = y + ((to.y - y) / F + G * F / 2) * q - G * q * q / 2;
      p.yaw = mix(p.yaw, end, e); p.roll = -roll * e * PI * 2.5; p.tilt = mix(p.tilt, 0, e) + Math.sin(e * PI) * 0.35;
      if (t > h.land) { const s2 = t - h.land; p.y += Math.exp(-9 * s2) * Math.cos(s2 * 42) * 0.1; p.roll = 0; p.tilt = 0; p.yaw = end; }
      return p;
    }
    pose(a, t) {
      const h = K.hurl, g = this.spot(Math.min(t, h.go)), d = towards(a.b, g), open = soft(h.go - 0.03, h.go + 0.2, t), sy = Math.sin(g.yaw), cy = Math.cos(g.yaw);
      loom(a.b, d, 12.5, t, a.seed, 0.9);
      a.lay(A, mix(mix(UNDER, path.long, soft(0.2, 1.05, t)), UNDER, soft(h.go + 0.6, h.go + 1.9, t)));
      // Round its middle, once and a half: over the top first, and down the far side. across: level, and away from us
      const way = cy * d.x - sy * d.z < 0 ? -1 : 1, ax = cy * way, az = -sy * way, out = WIDE + 0.42 + open * 1.5, turns = mix(0.35, 1.5, soft(h.grip - 0.1, h.grip + 0.12, t)) * (1 - open * 0.6), flat = (v) => Math.sign(v) * Math.abs(v) ** 0.62, axis = { x: az, y: 0, z: -ax };
      const at = (q, k) => { const u = flat(Math.cos(q)) * out, v = flat(Math.sin(q)) * out, l = (k - 0.5) * 1.7; o3.x = g.x + ax * u + sy * l; o3.y = g.y + v; o3.z = g.z + az * u + cy * l; return o3; };
      const s = at(2.1, 0); e3.x = s.x - d.x * 0.5; e3.y = s.y + 1.4; e3.z = s.z - d.z * 0.5;
      arch(a.b, e3, d, Math.max(14, g.y + 7), t, a.seed);
      for (let i = 0; i <= 28; i++) { const k = i / 28; at(2.1 - k * turns * 2 * PI, k); path.to(o3.x, o3.y, o3.z, axis); }
      a.lay(B, path.long);
      a.blend((u) => { const k = part(0, 0.22, t - h.grip + 0.32 - u * 0.1); return k * k * (1.5 - 0.5 * k) * (1 - soft(h.go + 0.12, h.go + 0.8, t)); });
    }

    tick(kr, t, dt) {
      const h = K.hurl;
      if (!this.up && t >= 0.05) { this.up = true; kr.emit('rise', this.arms[0].b, this.arms[0]); }
      if (!this.held && t >= h.lift) { this.held = true; stage.put(this.i, []); kr.emit('lift', this.c, this); }
      if (!this.asked && t >= h.aim) { this.asked = true; if (kr.host) kr.mark(this); }
      if (!this.to) { if (t > h.go - 0.1) this.t0 += dt; return; } // it holds on until we hear where to
      if (!this.gone && t >= h.go) { this.gone = true; kr.emit('hurl', this.spot(t), this); }
      if (!this.down && t >= h.land) this.land(kr, t); else if (this.down && t < h.land + 0.4) kr.clear(kr.game.player); // a bot can hear of it a moment late
    }
    aim(o, t) { this.to = o; this.seen = t; }
    land(kr, t) {
      const h = K.hurl, o = this.to, p = kr.game.player, x = p.pos.x - o.x, z = p.pos.z - o.z, d = Math.hypot(x, z), up = p.pos.y - o.y;
      this.down = true;
      if (kr.reaches(p) && d < h.size + 2.5 && up > -3 && up < 3) {
        const w = d > 0.2 ? { x: x / d, z: z / d } : { x: o.dir.x, z: o.dir.z };
        if (d < h.size && this.cut === null && p.canParry({ x: o.dir.x, y: 0, z: o.dir.z })) { this.slice(t); kr.game.onParry(p.parried(), { x: p.pos.x - o.dir.x * 0.8, y: p.pos.y + 1.5, z: p.pos.z - o.dir.z * 0.8 }); kr.tell({ a: 'cut', n: this.n }); kr.emit('cut', { x: o.x - o.dir.x * 2.4, y: o.y + 1, z: o.z - o.dir.z * 2.4 }, this, true); }
        else if (d >= h.size || this.cut !== null) p.knock(w.x, w.z, 4, 3);
        else { p.knock(w.x, w.z, h.push, 6); kr.hurt(h.damage, { x: o.x - o.dir.x * 5, z: o.z - o.dir.z * 5 }, o.dir); }
      }
      stage.put(this.i, lies(o, this.cut !== null)); kr.clear(p); kr.emit('land', o, this);
    }
    // In two. When somebody else did it, it may have landed whole here already
    slice(t) { this.cut = this.cut ?? t; if (this.down) stage.put(this.i, lies(this.to, true)); }
    // Down at once, or back where it was if nobody knows where to
    finish() { if (!this.down) stage.put(this.i, this.to ? lies(this.to, this.cut !== null) : lies({ ...this.c }, false)); this.down = true; }
    calm() {}
  }

  // ---------- It tears the ships apart ----------
  // Three arms to a ship: two go round its front and drag it into the sea, and one only watches. The far ship is the same, turned round
  const ROT = new Float64Array(9);
  class Rip {
    constructor(n, t0) {
      this.kind = 'rip'; this.n = n; this.t0 = t0; this.up = this.struck = this.torn = this.wet = false; this.f = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
      this.arms = [1, -1].flatMap((s, k) => home().arms.map(([x, z, at, slip, to, size], i) => Object.assign(new Arm(this, 'giant', size, { x: x * s, z: z * s }, noise(n + k * 5 + i * 2.3)), { i: k * 3 + i, turn: s, at, slip, to, hp: Infinity })));
    }
    get end() { return K.rip.gone + 0.6; }
    off() { return K.rip.out; }
    rings() { return []; }
    // Where the front of the first ship is, and how it is turned
    front(t) {
      const r = K.rip, [x, y, z] = home().mid, e = home().end, { f } = this, up = soft(r.tear, r.lifted, t), go = soft(r.lifted - 0.6, r.out, t), down = part(r.out - 0.7, r.gone, t) ** 1.6, shake = soft(r.wrapped - 0.5, r.tear, t) * (1 - soft(r.tear, r.tear + 0.9, t));
      f.x = mix(x + 2 * up, e[0], go) + Math.sin(t * 43) * 0.07 * shake; f.y = mix(y + 6.6 * up + Math.sin(go * PI) * 1.5, e[1], down) + Math.sin(t * 37) * 0.06 * shake; f.z = mix(z + up, e[2], go) + Math.sin(t * 47) * 0.07 * shake;
      f.rx = 0.16 * up + 0.22 * go + 0.35 * down; f.ry = 0.06 * up + 0.2 * go; f.rz = 0.34 * up - 0.16 * go + 0.5 * down + Math.sin(t * 31) * 0.006 * shake;
      return f;
    }
    pose(a, t) {
      const r = K.rip, f = this.front(t), b = { x: a.b.x * a.turn, z: a.b.z * a.turn }, d = towards(b, { x: f.x + a.at, z: f.z }), { J } = a, hull = home().hull;
      loom(b, d, 19 + a.seed * 5, t * 0.75, a.seed, a.to ? 0.85 : 0.95, 2);
      a.lay(A, mix(mix(UNDER, path.long, soft(0.35, 2, t)), UNDER, soft(r.out - 0.4, r.gone + 0.3, t)));
      if (!a.to) J.set(A);
      else {
        // Round the hull: over the rail on our side, across the deck, down the far side and under. In the ship's own frame first
        const [sx, cx, sy, cy, sz, cz] = [f.rx, f.ry, f.rz].flatMap((q) => [Math.sin(q), Math.cos(q)]), m = ROT, out = a.size * 0.42, flat = (v) => Math.sign(v) * Math.abs(v) ** 0.56, from = -42;
        m[0] = cy * cz; m[1] = -cy * sz; m[2] = sy; m[3] = cx * sz + sx * cz * sy; m[4] = cx * cz - sx * sz * sy; m[5] = -sx * cy; m[6] = sx * sz - cx * cz * sy; m[7] = sx * cz + cx * sz * sy; m[8] = cx * cy;
        const axis = { x: -m[0], y: -m[3], z: -m[6] };
        const at = (q) => { const c = Math.cos(q * PI / 180), s = Math.sin(q * PI / 180), x = a.at + a.slip * (q - from) / 360, y = flat(c) * ((c > 0 ? hull[1] : hull[2]) + out), z = -flat(s) * (hull[0] + out); o3.x = f.x + m[0] * x + m[1] * y + m[2] * z; o3.y = f.y + m[3] * x + m[4] * y + m[5] * z; o3.z = f.z + m[6] * x + m[7] * y + m[8] * z; return o3; };
        const s = at(from); e3.x = s.x; e3.y = s.y + 2; e3.z = s.z + 1;
        arch(b, e3, d, mix(Math.max(24, e3.y + 10), -8, soft(r.out - 0.3, r.gone, t)), t * 0.7, a.seed);
        const start = path.long;
        for (let q = from; q <= a.to; q += 15) { at(q); path.to(o3.x, o3.y, o3.z, axis); }
        a.lay(B, mix(start + 9, path.long, soft(r.strike, r.wrapped, t)));
        a.blend((u) => { const k = part(0, 0.45, t - r.strike + 0.65 - u * 0.2); return k * k * (1.5 - 0.5 * k); });
      }
      if (a.turn < 0) for (let i = 0; i < J.length; i += S) { J[i] = -J[i]; J[i + 2] = -J[i + 2]; J[i + 4] = -J[i + 4]; J[i + 6] = -J[i + 6]; }
    }

    tick(kr, t) {
      const r = K.rip, at = (x, y, z) => [1, -1].map((s) => ({ x: x * s, y, z: z * s })), [x, y, z] = home().mid;
      if (!this.up && t >= 0.05) { this.up = true; kr.emit('ships', { x: 0, y: 0, z: 0 }, this); for (const a of this.arms) kr.emit('rise', a.b, a); }
      if (!this.struck && t >= r.strike) { this.struck = true; for (const q of at(x, y + 4, z)) kr.emit('clamp', q, this); }
      if (!this.torn && t >= r.tear) { this.torn = true; stage.tear(); for (const q of at(x - 10, y, z)) kr.emit('tear', q, this); }
      if (!this.wet && t >= r.out + 0.35) { this.wet = true; const e = home().end; for (const q of at(e[0], 0, e[2])) kr.emit('sunk', q, this); }
    }
    finish() { if (!this.torn) stage.tear(); this.torn = true; }
    calm() {}
  }

  // ---------- One match's kraken ----------
  class Kraken {
    constructor(game) { this.game = game; this.list = []; this.n = 0; this.send = null; this.host = false; this.allowed = false; this.wait = rand(...K.first); }
    get on() { return this.allowed && !!home(); }
    get me() { return this.game.me ? this.game.me.id : 0; }
    get others() { return this.game.cast || []; }
    age(a) { return this.game.time - a.t0; }
    now(n) { return this.list.find((a) => a.n === n && a.stop === undefined); }
    get playing() { return this.game.phase === undefined || this.game.phase === 'live'; }
    // Everybody it could go for, with their numbers
    get people() { return [[this.me, this.game.player], ...this.others.map((b) => [b.who, b])].filter(([, p]) => !p.dead && !(p.safeT > 0) && !p.held); }
    person(id) { return id === this.me ? this.game.player : this.others.find((b) => b.who === id) || null; }
    // Can an arm that comes up at b get at somebody there? Those out at sea only reach so far over the beach, and none of them very high. more: once it is
    // after somebody, they have to get further away than that
    gets(b, q, more = 0) { const { far } = home().seaward(q.x, q.z); return far > -3 && (b.inland || far < K.grab.reach + more) && Math.hypot(q.x - b.x, q.z - b.z) < b.long + more && q.y - W.groundAt(q.x, q.z) < K.grab.above + more; }
    // The arm that is after you, if there is one: { a, arm, far: how far its end is from you }
    get hunter() {
      let best = null;
      for (const a of this.list) if (a.kind === 'grab' && a.stop === undefined) for (const arm of a.arms) {
        if (arm.goal !== this.me || arm.who !== null || this.age(a) >= a.off(arm)) continue;
        const p = this.game.player.pos, far = Math.hypot(arm.q.x - p.x, arm.q.y - p.y - 1.1, arm.q.z - p.z);
        if (!best || far < best.far) best = { a, arm, far };
      }
      return best;
    }
    // Somewhere in the thick of an arm, to shoot at. c: what hunter says
    thick({ a, arm }) { const J = arm.shape(this.age(a)), i = S * 26; return { x: J[i], y: J[i + 1], z: J[i + 2] }; }
    // mine: it has to do with you. near: 1 right here, half of that 22 m away
    emit(what, at, of, mine = false) { const q = this.game.player.pos; TV.emit('kraken', { what, x: at.x, y: at.y || 0, z: at.z, of, mine, near: 1 / (1 + Math.hypot(at.x - q.x, at.z - q.z) / 22) }); }
    tell(m) { if (this.send) this.send(m); }
    // Can it do anything to them right now?
    reaches(p) { return !p.dead && !(p.safeT > 0) && !p.finish && !p.held && this.playing; }
    hurt(damage, from, dir) {
      const p = this.game.player, d = dir || towards(from, p.pos);
      if (this.playing) this.game.hurtPlayer(damage, { x: from.x, z: from.z }, { by: 'kraken', d: [cut(d.x), 0.3, cut(d.z)], ...(dir ? { c: 1 } : {}) }); // c: with a container
    }
    // Nobody is left inside a container: out on the nearest side, or up on top
    clear(p) {
      for (let n = 0; n < 4; n++) {
        const b = W.overlap(p.pos.x, p.pos.y + 0.01, p.pos.z, p.hw, p.h);
        if (!b) return;
        const w = p.hw + 0.02, ways = [[b.x0 - w, p.pos.z], [b.x1 + w, p.pos.z], [p.pos.x, b.z0 - w], [p.pos.x, b.z1 + w]].filter(([x, z]) => !W.overlap(x, Math.max(p.pos.y, W.groundAt(x, z)) + 0.01, z, p.hw, p.h)).sort((q, r) => Math.hypot(q[0] - p.pos.x, q[1] - p.pos.z) - Math.hypot(r[0] - p.pos.x, r[1] - p.pos.z));
        if (ways[0] && Math.hypot(ways[0][0] - p.pos.x, ways[0][1] - p.pos.z) < 5) { [p.pos.x, p.pos.z] = ways[0]; p.pos.y = Math.max(p.pos.y, W.groundAt(p.pos.x, p.pos.z)); } else p.pos.y = b.y1 + 0.01;
      }
    }

    // A rope on something that isn't there any more
    loosen(p) { const g = p.grapple; if (g && !g.bot && !W.overlap(g.x, g.y - 0.25, g.z, 0.25, 0.5) && Math.abs(g.y - W.groundAt(g.x, g.z)) > 0.4) p.endGrapple(false); }

    tick(dt) {
      if (this.seen !== stage.n) { this.seen = stage.n; this.loosen(this.game.player); }
      if (!this.list.length) return;
      for (const a of this.list) if (a.stop === undefined) a.tick(this, this.age(a), dt);
      this.list = this.list.filter((a) => this.age(a) < a.end + K.keep);
    }
    // The round is over: it lets go of you, and nothing it does hurts any more
    calm() { for (const a of this.list) a.calm(this.age(a)); }
    // The next one begins: whatever was in the air is down
    settle() {
      for (const a of this.list) if (a.stop === undefined) { a.calm(this.age(a)); if (a.finish) a.finish(); a.stop = this.game.time; }
      this.wait = rand(...K.first);
    }
    get busy() { return this.list.some((a) => a.stop === undefined && this.age(a) < a.end - 0.5); }
    // Rings on the ground that somebody had better leave: { x, y, z, r, k: how full, left: seconds, kind }
    get rings() { return this.list.length ? this.list.flatMap((a) => (a.stop === undefined ? a.rings(this.age(a)) : [])) : []; }
    ringAt(q, more = 0) { return this.rings.find((r) => Math.hypot(r.x - q.x, r.z - q.z) < r.r + more && Math.abs(q.y - r.y) < 3) || null; }

    // ---------- Fighting back ----------
    // The first arm in the way of a line, and how far along: { a, arm, s }. mine: your own shot, which doesn't stop at the loops round yourself
    struck(o, d, long, wide = 0, mine = null) {
      let best = null;
      for (const a of this.list) {
        const t = this.age(a);
        if (a.stop !== undefined || t > a.end) continue;
        for (const arm of a.arms) {
          const J = arm.shape(t), to = arm.mine && arm.mine === mine ? N - 17 : N;
          for (let j = 0; j < to; j++) {
            const i = j * S, r = (J[i + 3] + J[i + S + 3]) / 2 + wide;
            if (J[i + 1] < -1.5 && J[i + S + 1] < -1.5) continue;
            if (nearest(o.x, o.y, o.z, d.x * long, d.y * long, d.z * long, J, i) < r * r && (!best || nearAt * long < best.s)) best = { a, arm, s: nearAt * long };
          }
        }
      }
      return best;
    }
    // Somebody cuts or shoots one. Everyone keeps count
    wound(a, arm, damage, told = false) {
      const t = this.age(a);
      if (!Number.isFinite(arm.hp) || arm.freed !== null || t > a.off(arm)) return false;
      const q = a.kind === 'grab' && arm.who === null && arm.q, yours = q && (!told || arm.goal === this.me);
      arm.hp -= damage;
      if (q) { q.vx *= 0.6; q.vy = q.vy * 0.6 + 1.5; q.vz *= 0.6; q.c = Math.min(1, q.c + 0.15); } // it flinches
      if (!told) this.tell({ a: 'arm', n: a.n, i: arm.i, d: cut(damage) });
      if (arm.hp <= 0) { if (!arm.mine) arm.freed = t; this.emit('severed', { x: arm.J[S * 40], y: arm.J[S * 40 + 1], z: arm.J[S * 40 + 2] }, arm, yours); }
      return true;
    }
    // A shot, or a slash, of yours. An arm that has you can't be missed with a blade
    shot(hit, b) { const k = this.wound(hit.a, hit.arm, b.damage); this.emit('wound', { x: b.pos.x + b.dir.x * hit.s, y: b.pos.y + b.dir.y * hit.s, z: b.pos.z + b.dir.z * hit.s }, k ? hit.arm : null, true); }
    slashed(o, d, range) {
      if (!this.list.length) return;
      let hit = null;
      for (const a of this.list) for (const arm of a.arms) if (arm.mine && arm.mine === this.game.player) hit = { a, arm, s: 0.8 };
      hit = hit || this.struck(o, d, range, 0.8);
      if (!hit) return;
      const k = this.wound(hit.a, hit.arm, hit.arm.who === null ? K.grab.nerve : K.grab.slash); // one is enough, as long as it has nobody
      this.emit('wound', { x: o.x + d.x * hit.s, y: o.y + d.y * hit.s - 0.3, z: o.z + d.z * hit.s }, k ? hit.arm : null, true);
    }

    // ---------- What everyone hears ----------
    // from: 0 is the host, who alone decides about attacks
    hear(m, from) {
      if (!m || typeof m !== 'object' || !home()) return;
      const a = this.now(m.n), t = this.game.time, arm = a && a.arms[m.i];
      if (!from) {
        if (m.a === 'grab' && Array.isArray(m.r) && m.r.length) { const l = m.r.slice(0, 4).map((r) => (Array.isArray(r) ? [num(r[0], -110, 110), num(r[1], -110, 110), num(r[2], -7, 7), num(r[3], -110, 110), num(r[4], -110, 110), num(r[5], 0, 6), num(r[6], 0, 30)] : [0, 0, 0, 0, 0, 0, 0])); this.list.push(new Grab(m.n, t, l)); return; }
        if (m.a === 'goal' && a && a.kind === 'grab' && arm) { a.aim(this, arm, Number.isInteger(m.w) ? m.w : null, this.age(a)); return; }
        if (m.a === 'back' && a && a.kind === 'grab' && arm) { if (arm.who === null && arm.gone === null) arm.gone = this.age(a); return; }
        if (m.a === 'hurl' && stage.crates[m.c]) { this.list.push(new Hurl(m.n, t, m.c)); return; }
        if (m.a === 'rip') { this.list.push(new Rip(m.n, t)); return; }
        if (m.a === 'aim' && stage.crates[m.c]) {
          const q = num(m.q, -7, 7), o = { x: num(m.x, -120, 120), y: num(m.y, -5, 30), z: num(m.z, -120, 120), flat: !!m.f, deck: !!m.u, dir: { x: Math.sin(q), z: Math.cos(q) } };
          if (a && a.kind === 'hurl') a.aim(o, this.age(a)); else stage.put(m.c, lies(o, false)); // joined while it was in the air
          return;
        }
      }
      if (!a) return;
      if (m.a === 'cut' && a.kind === 'hurl' && a.to) { if (a.cut === null) { const o = a.to; a.slice(this.age(a)); this.emit('cut', { x: o.x - o.dir.x * 2.4, y: o.y + 1, z: o.z - o.dir.z * 2.4 }, a); } return; }
      if (a.kind !== 'grab' || !arm) return;
      if (m.a === 'caught' && arm.who === null) { a.hold(arm, from, this.person(from), this.age(a)); this.emit('caught', arm, arm); }
      else if (m.a === 'free' && arm.who === from && !arm.mine) { if (arm.freed === null) { arm.freed = this.age(a); this.emit('free', arm, arm); } }
      else if (m.a === 'arm') this.wound(a, arm, num(m.d, 0, 150), true);
    }

    // ---------- The host decides ----------
    order(m) { this.tell(m); this.hear(m, 0); }
    // progress: how far into the match we are, { time, round }
    plan(dt, { time, round }) {
      if (!this.on) return;
      this.wait -= dt;
      if (this.wait > 0 || this.busy) return;
      const r = K.rip, rip = !stage.torn && (round ? round >= r.round : time > r.after), people = this.people.map(([, p]) => p), left = stage.crates.map((c, i) => i).filter((i) => !stage.moved.some((m) => m.i === i));
      const hands = !rip && (Math.random() < K.hand || !left.length) ? this.hands(people) : [];
      this.wait = rand(...K.every); this.n++;
      if (rip) { this.order({ a: 'rip', n: this.n }); this.wait += 6; }
      else if (hands.length) this.order({ a: 'grab', n: this.n, r: hands });
      else if (left.length && people.length) {
        const p = any(people).pos, far = (i) => Math.hypot(stage.crates[i].x - p.x, stage.crates[i].z - p.z);
        left.sort((i, j) => Math.abs(far(i) - 30) - Math.abs(far(j) - 30)); // from not too near, and not too far
        this.order({ a: 'hurl', n: this.n, c: any(left.slice(0, 4)) });
      } else this.wait = 2; // nobody it can get at. It looks again soon
    }
    // Where they come up, one after the other, one more than there are people, up to three: in the sea off somebody who is near it, and for the others in a
    // pool or in the sand, not far from where they are or where they are running to. Each is as Grab wants it
    hands(people) {
      const g = K.grab, { seaward, pools, sea } = home(), out = [], most = Math.min(g.arms, people.length + 1);
      const them = [...people].sort(() => Math.random() - 0.5).map((p) => {
        const x = p.pos.x + clamp(p.vel.x, -12, 12) * 1.3, z = p.pos.z + clamp(p.vel.z, -12, 12) * 1.3, { far } = seaward(x, z);
        return { p, x, z, shore: far > -3 && far < g.reach, under: above(p.pos.x, p.pos.y + 1, p.pos.z, 14) < 14 }; // under: in a ship
      });
      const room = (b) => out.every((o) => Math.hypot(o.b.x - b.x, o.b.z - b.z) >= g.apart) && people.every((p) => Math.hypot(p.pos.x - b.x, p.pos.z - b.z) > 5.5);
      const fits = (b, q) => seaward(b.x, b.z).far > 5 && Math.abs(W.groundAt(b.x, b.z) - sea) > 0.3 && !W.overlap(b.x, b.y + 0.1, b.z, 1.7, 2.5) && b.roof > (q.under ? 5.5 : 15) && W.canSee({ x: b.x, y: b.y + Math.min(Math.max(10, q.p.pos.y - b.y + 3), b.roof * 0.55), z: b.z }, chest(q.p));
      const place = (q, more) => {
        if (q.shore) { for (let i = 0; i < 6; i++) { const b = offshore(q.x, q.z, more || i ? (i % 2 ? 1 : -1) * rand(g.apart, g.apart + 5) : rand(-3, 3)); if (room(b)) return b; } return null; }
        for (const [x, z] of pools) { const l = Math.hypot(x - q.x, z - q.z), b = l > 6 && l < 17 && spot(x + rand(-1.5, 1.5), z + rand(-1.5, 1.5)); if (b && room(b) && fits(b, q)) return b; }
        for (let i = 0; i < 60; i++) { const a = rand(0, 2 * PI), l = q.under ? rand(6, 12) : rand(8, 14), b = spot(q.x + Math.sin(a) * l, q.z + Math.cos(a) * l); if (room(b) && fits(b, q) && (!q.under || b.roof < 15 || i > 35)) return b; } // in there with them, if that can be done
        return null;
      };
      // From the sea to the other side of the middle. From anywhere else some way off, where there is the most room
      const away = (q, b) => {
        const s = seaward(q.x, q.z);
        if (!b.inland) return Math.abs(s.x) > Math.abs(s.z) ? [-s.x * rand(4, 20), q.z * 0.4 + rand(-12, 12)] : [q.x * 0.4 + rand(-12, 12), -s.z * rand(0, 14)];
        let best = null, most = -1;
        for (let i = 0; i < 12; i++) {
          const a = rand(0, 2 * PI), l = q.under ? rand(7, 10) : rand(18, 30), d = { x: Math.sin(a), y: 0, z: Math.cos(a) }, to = [q.x + d.x * l, q.z + d.z * l], hit = W.raycast({ x: q.x, y: q.p.pos.y + (q.under ? 1.5 : 6), z: q.z }, d, l), free = hit ? hit.t : l;
          if (seaward(to[0], to[1]).far > 9 && free > most) { best = to; most = free; }
        }
        return best || [q.x * 0.4, q.z * 0.4];
      };
      for (let i = 0; i < most * 3 && out.length < most; i++) {
        const q = them[i % them.length], b = place(q, i >= them.length), last = out[out.length - 1];
        if (b) out.push({ b, r: [b.x, b.z, Math.atan2(q.x - b.x, q.z - b.z), ...away(q, b), last ? last.r[5] + rand(...g.gap) : 0, Math.max(0, q.p.pos.y - b.y)] });
      }
      return out.map((o) => o.r.map(cut));
    }
    // Where the container goes: at somebody, where it can lie flat and is in nobody's way
    mark(a) {
      const starts = [...(W.ffa || []), ...(W.teams || []).flat()], { mid } = home();
      const fits = (x, z, y, flat) => {
        const hit = W.groundBelow(x, y + 1.6, z, 30);
        if (!hit || home().seaward(x, z).far < 4 || W.outside({ x, y: hit.y, z })) return null;
        if (!stage.torn && [1, -1].some((s) => Math.abs(x * s - mid[0]) < 14.5 && Math.abs(z * s - mid[2]) < 10)) return null; // that goes into the sea one day
        if (starts.some((s) => Math.hypot(s.x - x, s.z - z) < 5 && Math.abs(s.y - hit.y) < 4) || W.raycast({ x, y: hit.y + 2.8, z }, { x: 0, y: 1, z: 0 }, 30)) return null;
        const l = flat ? LONG : WIDE, w = flat ? WIDE : LONG;
        for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const q = W.groundBelow(x + i * l, hit.y + 1.2, z + j * w, 3); if (!q || Math.abs(q.y - hit.y) > 0.6) return null; }
        for (const b of W.boxes) if (b.x1 > x - l - 0.3 && b.x0 < x + l + 0.3 && b.z1 > z - w - 0.3 && b.z0 < z + w + 0.3 && b.y1 > hit.y + 0.7 && b.y0 < hit.y + 2.6) return null;
        return { y: hit.y + WIDE - (hit.land ? 0.15 : 0), deck: !hit.land };
      };
      const people = [this.game.player, ...this.others].filter((p) => !p.dead && !p.held && !(p.safeT > 0)).sort(() => Math.random() - 0.5), c = a.c, tries = [];
      for (const p of people) for (let i = 0; i < 12; i++) { const q = rand(0, 6.28), r = i * 0.32; tries.push([p.pos.x + clamp(p.vel.x, -12, 12) * 0.55 + Math.cos(q) * r, p.pos.z + clamp(p.vel.z, -12, 12) * 0.55 + Math.sin(q) * r, p.pos.y]); }
      for (let i = 0; i < 60; i++) tries.push([rand(-55, 55), rand(-46, 46), 2]);
      for (const [x, z, y] of tries) {
        const d = towards(c, { x, z }), flat = Math.abs(d.z) > Math.abs(d.x), far = Math.hypot(c.x - x, c.z - z), o = far > 9 && fits(x, z, y, flat);
        if (!o) continue;
        this.order({ a: 'aim', n: a.n, c: a.i, x: cut(x), y: cut(o.y), z: cut(z), f: +flat, u: +o.deck, q: cut(Math.atan2(d.x, d.z)) });
        return;
      }
      this.order({ a: 'aim', n: a.n, c: a.i, x: cut(c.x - Math.sign(c.x) * 12), y: cut(W.groundAt(c.x - Math.sign(c.x) * 12, c.z) + WIDE), z: cut(c.z), f: 0, u: 0, q: c.x > 0 ? -1.57 : 1.57 });
    }
    // The map as it will be once everything that is going on is over, for somebody who comes in now
    get state() {
      const s = stage.state;
      for (const a of this.list) if (a.stop === undefined) { if (a.kind === 'rip') s.t = 1; if (a.kind === 'hurl' && !a.down && a.to) s.m = [...s.m.filter((l) => l[0] !== a.i), [a.i, ...lies(a.to, a.cut !== null).flatMap((q) => [cut(q.x), cut(q.y), cut(q.z), +q.flat, +q.half])]]; }
      return s;
    }
  }

  TV.Kraken = Kraken;
  Object.assign(Kraken, { stage, JOINTS: N, STRIDE: S, BUILD, LONG, WIDE, HALF });
})();

// What the maps in harbour.js, wreck.js, blackout.js, storage.js, opera.js, ward.js, ride.js and express.js are drawn with. Those are in metres, unlike maps.js,
// and most are the same from both ends, so that neither side has it easier. A map is written once and built twice:
//   both(raw, make)    turned by half a circle: (x, z) also stands at (-x, -z)
//   mirror(raw, make)  as in a mirror: (x, z) also stands at (x, -z)
//   facing(raw, make)  the same, the other way: (x, z) also stands at (-x, z)
// `make` gets a kit k, with everything as (centre x, top, centre z, width, height, depth, material).
(() => {
  const PI = Math.PI;
  const soft = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); }, mix = (a, b, t) => a + (b - a) * t;
  const hash = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = soft(x - i), v = soft(z - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1; };
  const even = (x, z, s) => (noise(x / s + 40, z / s + 90) + noise(-x / s + 40, -z / s + 90)) * 0.7; // the same from both ends
  const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // What is left of the rectangle [a0, b0, a1, b1] once the holes are out of it
  function pieces(rect, holes) {
    let left = [rect];
    for (const [p0, q0, p1, q1] of holes) {
      left = left.flatMap(([a0, b0, a1, b1]) => {
        const c0 = Math.max(a0, p0), c1 = Math.min(a1, p1), d0 = Math.max(b0, q0), d1 = Math.min(b1, q1);
        if (c0 >= c1 || d0 >= d1) return [[a0, b0, a1, b1]];
        return [[a0, b0, c0, b1], [c1, b0, a1, b1], [c0, b0, c1, d0], [c0, d1, c1, b1]].filter(([m, n, o, p]) => o - m > 0.01 && p - n > 0.01);
      });
    }
    return left;
  }

  function kit(raw, fx = 1, fz = 1) {
    const b = (x, top, z, w, h, d, kind) => raw.box(x * fx, top, z * fz, w, h, d, kind);
    const d = (x, top, z, w, h, l, kind, o = {}) => raw.deco(x * fx, top, z * fz, w, h, l, kind, { rx: (o.rx || 0) * fz, ry: (o.ry || 0) * fx * fz, rz: (o.rz || 0) * fx });
    const s = (text, x, y, z, ry, size, tone) => raw.sign(text, x * fx, y, z * fz, fz > 0 ? ry * fx : fx < 0 ? ry + PI : PI - ry, size, tone);
    const p = (kind, x, y, z, o) => raw.prop(kind, x * fx, y, z * fz, { ...o, fx, fz }); // round things, see shapes.js
    // Steps rising along an axis. (x, z) is the bottom edge, dir +1 or -1, thick is how deep each step is
    const stairs = (axis, dir, x, z, y0, y1, run, wide, kind, thick = 0.9) => {
      const n = Math.ceil((y1 - y0) / 0.4), rise = (y1 - y0) / n, tread = run / n;
      for (let i = 1; i <= n; i++) { const c = (i - 0.5) * tread * dir, h = Math.min(thick, i * rise + 0.4); if (axis === 'x') b(x + c, y0 + i * rise, z, tread, h, wide, kind); else b(x, y0 + i * rise, z + c, wide, h, tread, kind); }
    };
    // A wall along an axis, `at` being where it is on the other one. holes: [centre, width, bottom, top]
    const wall = (axis, at, from, to, y0, y1, kind, holes = [], thick = 0.4) => {
      for (const [a0, p0, a1, p1] of pieces([from, y0, to, y1], holes.map(([c, w, lo, hi]) => [c - w / 2, lo, c + w / 2, hi]))) if (axis === 'x') b((a0 + a1) / 2, p1, at, a1 - a0, p1 - p0, thick, kind); else b(at, p1, (a0 + a1) / 2, thick, p1 - p0, a1 - a0, kind);
    };
    // A floor. holes: [x0, z0, x1, z1]
    const slab = (x0, z0, x1, z1, top, thick, kind, holes = []) => { for (const [a, c, e, f] of pieces([x0, z0, x1, z1], holes)) b((a + e) / 2, top, (c + f) / 2, e - a, thick, f - c, kind); };
    // A low kerb with a railing over it. You can step over it
    const rail = (axis, at, from, to, y, kind = 'dark') => {
      const c = (from + to) / 2, l = to - from, n = Math.max(1, Math.round(l / 2.4)), put = (f, a, top, len, h, t, m) => (axis === 'x' ? f(a, top, at, len, h, t, m) : f(at, top, a, t, h, len, m));
      put(b, c, y + 0.35, l, 0.35, 0.28, kind); put(d, c, y + 1.02, l, 0.06, 0.07, 'steel'); put(d, c, y + 0.7, l, 0.03, 0.03, 'steel');
      for (let i = 0; i <= n; i++) put(d, from + i / n * l, y + 1, 0.05, 0.66, 0.05, 'steel');
    };
    return { b, d, s, p, stairs, wall, slab, rail, fx, fz };
  }

  // Makes a finished drawing roomier without making the things in it any bigger. It is cut along lines and the parts are moved
  // away from the middle: whatever a line goes through (a floor, a wall, a doorway) gets longer, and everything else keeps its size.
  // X, Z: the lines, as [where, how many metres to put in]. At -10 it moves what lies below -10 further down, at 10 what lies above it further up
  function stretch(X, Z) {
    const move = (lines) => (v) => lines.reduce((s, [a, w]) => s + (a > 0 ? (v > a ? w : 0) : v < a ? -w : 0), v), fx = move(X), fz = move(Z);
    const span = (f, c, w) => { const a = f(c - w / 2), b = f(c + w / 2); return [(a + b) / 2, b - a]; };
    const wrap = (raw) => ({
      ...raw,
      box: (x, top, z, w, h, d, kind) => { const [cx, W] = span(fx, x, w), [cz, D] = span(fz, z, d); raw.box(cx, top, cz, W, h, D, kind); },
      deco: (x, top, z, w, h, d, kind, o) => { // trinkets and whatever stands at an angle only move
        const askew = o && (Math.abs(o.rx || 0) > 0.35 || Math.abs(o.ry || 0) > 0.35 || Math.abs(o.rz || 0) > 0.35), [cx, W] = askew || w < 0.8 ? [fx(x), w] : span(fx, x, w), [cz, D] = askew || d < 0.8 ? [fz(z), d] : span(fz, z, d);
        raw.deco(cx, top, cz, W, h, D, kind, o);
      },
      sign: (text, x, y, z, ...more) => raw.sign(text, fx(x), y, fz(z), ...more),
    });
    const spot = ([x, y, z, ...more]) => [fx(x), y, fz(z), ...more];
    return { fx, fz, wrap, spot, start: (p) => ({ ...p, x: fx(p.x), z: fz(p.z) }), light: ([x, y, z, tone, power, reach, ...more]) => [fx(x), y, fz(z), tone, power * 1.7, reach * 1.35, ...more] };
  }
  const sides = (l) => [...l, ...l.map(([a, w]) => [-a, w])]; // the same lines on both sides of the middle

  const both = (raw, make) => { make(kit(raw)); make(kit(raw, -1, -1)); };
  const mirror = (raw, make) => { make(kit(raw)); make(kit(raw, 1, -1)); }, facing = (raw, make) => { make(kit(raw)); make(kit(raw, -1, 1)); };
  // Where people start, each looking the way it says. Spawn yaw: 0 looks toward -z, -PI/2 toward +x, PI/2 toward -x, PI toward +z
  const at = (x, y, z, yaw) => ({ x, y: y + 0.02, z, yaw });
  const turned = (l) => l.map((p) => ({ ...p, x: -p.x, z: -p.z, yaw: p.yaw + PI })), across = (l) => l.map((p) => ({ ...p, z: -p.z, yaw: PI - p.yaw })), opposite = (l) => l.map((p) => ({ ...p, x: -p.x, yaw: -p.yaw }));

  TV.Draft = { kit, both, mirror, facing, stretch, sides, at, turned, across, opposite, pieces, noise, even, soft, mix, dice, EAST: -PI / 2, WEST: PI / 2, NORTH: 0, SOUTH: PI, RED: 0xff2236, COLD: 0xa9c4ff, VIOLET: 0x9a4dff, PALE: 0xdfe6ff, AMBER: 0xffa050 };
})();

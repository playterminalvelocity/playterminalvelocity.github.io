// Walking routes for bots. One flood fill outward from the player gives every
// 1 m cell its distance to them, and all bots share it.
(() => {
  const W = TV.World, R = 46, N = R * 2, STEP_UP = TV.C.move.stepUp;
  const height = new Float32Array(N * N).fill(NaN);
  const idx = (i, j) => j * N + i;
  const cell = (v) => Math.floor(v + R);
  const mid = (i) => i - R + 0.5;

  // A cell is walkable if a bot fits there with floor under all four corners.
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = mid(i), z = mid(j), g = W.groundBelow(x, 7.5, z, 9);
    if (!g || W.overlap(x, 7.49, z, 0.02, 0.02)) continue;
    const y = 7.5 - g.t;
    if (W.overlap(x, y + STEP_UP + 0.02, z, 0.46, 1.3)) continue;
    const firm = [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => W.groundBelow(x + a * 0.45, y + 0.6, z + b * 0.45, 1.3));
    if (firm) height[idx(i, j)] = y;
  }

  const ok = (i, j) => i >= 0 && j >= 0 && i < N && j < N && !Number.isNaN(height[idx(i, j)]);
  const joined = (a, b) => Math.abs(height[a] - height[b]) <= STEP_UP;
  const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

  function canStep(i, j, dx, dz) {
    const a = idx(i, j);
    if (!ok(i + dx, j + dz) || !joined(a, idx(i + dx, j + dz))) return false;
    if (!dx || !dz) return true;
    return ok(i + dx, j) && ok(i, j + dz) && joined(a, idx(i + dx, j)) && joined(a, idx(i, j + dz));
  }

  // Closest walkable cell at roughly this height
  function nearest(x, y, z) {
    const ci = cell(x), cj = cell(z);
    let best = null, bd = 1e9;
    for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) {
      if (!ok(i, j) || Math.abs(height[idx(i, j)] - y) > 0.8) continue;
      const d = Math.hypot(mid(i) - x, mid(j) - z);
      if (d < bd) { bd = d; best = [i, j]; }
    }
    return best;
  }

  class Nav {
    constructor() { this.dist = new Float32Array(N * N).fill(Infinity); this.t = 0; }

    update(p, dt) {
      this.t -= dt;
      if (this.t > 0) return;
      this.t = 0.3;
      const under = W.groundBelow(p.pos.x, p.pos.y + 0.5, p.pos.z, 30);
      const from = under && nearest(p.pos.x, under.y, p.pos.z);
      if (!from) return; // player is over open air: keep the last route
      this.dist.fill(Infinity);
      this.dist[idx(...from)] = 0;
      const queue = [from];
      for (let q = 0; q < queue.length; q++) {
        const [i, j] = queue[q], d = this.dist[idx(i, j)];
        for (const [dx, dz] of AROUND) {
          const nd = d + (dx && dz ? 1.414 : 1);
          if (canStep(i, j, dx, dz) && nd < this.dist[idx(i + dx, j + dz)] - 0.01) {
            this.dist[idx(i + dx, j + dz)] = nd;
            queue.push([i + dx, j + dz]);
          }
        }
      }
    }

    // Direction to walk from here and the remaining distance, or null if there is no route.
    route(pos) {
      let c = nearest(pos.x, pos.y, pos.z);
      if (!c || this.dist[idx(...c)] === Infinity) return null;
      const left = this.dist[idx(...c)];
      const off = Math.hypot(mid(c[0]) - pos.x, mid(c[1]) - pos.z);
      if (off < 0.8) {
        let best = left, to = c;
        for (const [dx, dz] of AROUND) {
          if (!canStep(c[0], c[1], dx, dz)) continue;
          const d = this.dist[idx(c[0] + dx, c[1] + dz)];
          if (d < best) { best = d; to = [c[0] + dx, c[1] + dz]; }
        }
        c = to;
      }
      return { x: mid(c[0]) - pos.x, z: mid(c[1]) - pos.z, left };
    }
  }

  TV.Nav = Nav;
})();

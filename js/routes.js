// Ways around the online maps, for the bots in private matches (crowd.js). Any floor of any map: every place you can stand is a
// spot, with links to the spots you can walk, jump or drop to from there. Made once for each map, the first time a bot needs it, and always
// for the map as it was built. What the kraken has done to it since is taken care of in adapt().
(() => {
  const W = TV.World, M = TV.C.move;
  const WALK = 0, HOP = 1, LEAP = 2; // kinds of link: step across, jump up, jump over a gap
  const SHUT = 1e4; // what it costs to go where there is no way any more
  const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const made = {};

  class Routes {
    constructor() {
      const [ex, ez] = W.edge.map((v) => Math.min(v, 140)), { stage } = TV.Kraken;
      this.boxes = stage.map === W.map ? stage.boxes : W.boxes; this.state = 0; this.gone = []; // gone: the links that lead nowhere now
      this.k = ex * ez > 6000 ? 2 : 1; // metres between spots, wider on open ground
      this.ex = ex; this.ez = ez;
      this.nx = Math.ceil(ex * 2 / this.k); this.nz = Math.ceil(ez * 2 / this.k);
      this.fields = new Map();
      this.sort(); this.stand(); this.link();
      this.shut = new Uint8Array(this.n); // the spots you can't be in any more
      this.close = null; // only needed while building
    }
    mid(i, e) { return (i + 0.5) * this.k - e; }
    column(x, z) {
      const i = Math.floor((x + this.ex) / this.k), j = Math.floor((z + this.ez) / this.k);
      return i >= 0 && j >= 0 && i < this.nx && j < this.nz ? j * this.nx + i : -1;
    }

    // Which boxes are anywhere near each column
    sort() {
      const { k, nx, nz, ex, ez } = this;
      this.close = Array.from({ length: nx * nz }, () => []);
      const at = (v, e, n) => TV.clamp(Math.floor((v + e) / k), 0, n - 1);
      for (const b of this.boxes) {
        if (b.x1 + 1 < -ex || b.x0 - 1 > ex || b.z1 + 1 < -ez || b.z0 - 1 > ez) continue;
        const i1 = at(b.x1 + 1, ex, nx), j1 = at(b.z1 + 1, ez, nz);
        for (let j = at(b.z0 - 1, ez, nz); j <= j1; j++) for (let i = at(b.x0 - 1, ex, nx); i <= i1; i++) this.close[j * nx + i].push(b);
      }
    }
    free(c, x, y, z, hw, h) {
      if (c < 0) return false;
      for (const b of this.close[c]) if (x + hw > b.x0 && x - hw < b.x1 && z + hw > b.z0 && z - hw < b.z1 && y + h > b.y0 && y < b.y1) return false;
      return true;
    }
    // Is there a floor at about this height?
    floor(c, x, z, y) {
      const g = W.groundAt(x, z);
      if (g > y - 1.2 && g < y + 1.2) return true;
      return this.close[c].some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 > y - 1 && b.y1 < y + 0.7);
    }

    stand() {
      const xs = [], ys = [], zs = [], land = [];
      this.first = new Int32Array(this.nx * this.nz + 1);
      for (let j = 0, c = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++, c++) {
        this.first[c] = xs.length;
        const x = this.mid(i, this.ex), z = this.mid(j, this.ez), g = W.groundAt(x, z);
        const tops = new Set(this.close[c].filter((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 > g + 0.05).map((b) => b.y1));
        if (g > -99) tops.add(g);
        for (const y of [...tops].sort((a, b) => a - b)) {
          if (y < -15 || [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].some(([a, b]) => W.outside({ x: x + a, y, z: z + b }))) continue;
          if (!this.free(c, x, y + M.stepUp + 0.02, z, 0.42, 1.25)) continue;
          if (![[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].every(([a, b]) => this.floor(c, x + a, z + b, y))) continue;
          xs.push(x); ys.push(y); zs.push(z); land.push(y === g);
        }
      }
      this.first[this.nx * this.nz] = xs.length;
      this.x = Float32Array.from(xs); this.y = Float32Array.from(ys); this.z = Float32Array.from(zs); this.land = land; this.n = xs.length;
    }

    link() {
      const { k, x, y, z, nx, nz, first } = this, from = [], to = [], cost = [], kind = [];
      const add = (a, b, c, t) => { from.push(a); to.push(b); cost.push(c); kind.push(t); };
      const reach = Math.floor(6.5 / k), BLOCK = 8, blocks = new Map();
      const around = (px, pz) => { // the boxes a jump from here could meet
        const u = Math.floor(px / BLOCK), v = Math.floor(pz / BLOCK), id = u * 1000 + v;
        if (!blocks.has(id)) blocks.set(id, this.boxes.filter((b) => b.x1 > u * BLOCK - 7 && b.x0 < (u + 1) * BLOCK + 7 && b.z1 > v * BLOCK - 7 && b.z0 < (v + 1) * BLOCK + 7));
        return blocks.get(id);
      };
      for (let j = 0, c = 0; j < nz; j++) for (let i = 0; i < nx; i++, c++) for (let a = first[c]; a < first[c + 1]; a++) {
        for (const [dx, dz] of AROUND) {
          const i2 = i + dx, j2 = j + dz, long = Math.hypot(dx, dz) * k;
          if (i2 < 0 || j2 < 0 || i2 >= nx || j2 >= nz) continue;
          const c2 = j2 * nx + i2;
          let any = false;
          for (let b = first[c2]; b < first[c2 + 1]; b++) {
            const up = y[b] - y[a], top = Math.max(y[a], y[b]), hill = this.land[a] && this.land[b];
            if (up > (hill ? 1.3 * k : 1.4) || up < -12) continue;
            const mx = (x[a] + x[b]) / 2, mz = (z[a] + z[b]) / 2;
            if (!hill && (!this.free(c, x[a], top + 0.57, z[a], 0.4, 1.1) || !this.free(c2, x[b], y[b] + 0.57, z[b], 0.35, top - y[b] + 1.1))) continue;
            if (!this.free(this.column(mx, mz), mx, top + 0.57, mz, 0.4, 1.1)) continue;
            any = true;
            add(a, b, long + (up > 0.6 && !hill ? 1 : up < -1 ? 0.5 : 0) + Math.max(0, up) * 0.4, up > 0.6 && !hill ? HOP : WALK);
          }
          if (any) continue;
          for (let n = 2; n <= reach; n++) { // a gap: is there anything on the far side?
            const i3 = i + dx * n, j3 = j + dz * n, far = long * n;
            if (far > 6.5 || i3 < 0 || j3 < 0 || i3 >= nx || j3 >= nz) break;
            const c3 = j3 * nx + i3;
            let b = -1;
            for (let q = first[c3]; q < first[c3 + 1]; q++) {
              const up = y[q] - y[a];
              if (up > 0.9 || up < -9 || (b >= 0 && y[q] < y[b])) continue;
              const air = (M.jump + Math.sqrt(M.jump * M.jump - 2 * M.gravity * up)) / M.gravity;
              if (far <= M.runSpeed * air - 0.6) b = q;
            }
            if (b < 0) continue;
            const see = (h) => W.canSee({ x: x[a], y: y[a] + h, z: z[a] }, { x: x[b], y: Math.max(y[a], y[b]) + h, z: z[b] }, around(x[a], z[a]));
            if (see(1) && see(2.4)) add(a, b, far + 3, LEAP);
            break;
          }
        }
      }
      // Two lists: the links out of each spot, and the links into it
      const pack = (key, other) => {
        const at = new Int32Array(this.n + 1), list = new Int32Array(key.length), fill = new Int32Array(this.n);
        for (const v of key) at[v + 1]++;
        for (let i = 0; i < this.n; i++) at[i + 1] += at[i];
        key.forEach((v, i) => { list[at[v] + fill[v]++] = i; });
        return { at, list, other };
      };
      this.to = Int32Array.from(to); this.from = Int32Array.from(from); this.cost = Float32Array.from(cost); this.kind = Uint8Array.from(kind);
      this.out = pack(from); this.into = pack(to);
    }

    // The spot somebody is on, or above. -1 if there is none around
    at(p) {
      const i = Math.floor((p.x + this.ex) / this.k), j = Math.floor((p.z + this.ez) / this.k);
      for (const r of [1, 3, 8]) {
        let best = -1, least = 1e9;
        for (let b = Math.max(0, j - r); b <= Math.min(this.nz - 1, j + r); b++) for (let a = Math.max(0, i - r); a <= Math.min(this.nx - 1, i + r); a++) {
          const c = b * this.nx + a;
          for (let n = this.first[c]; n < this.first[c + 1]; n++) {
            if (this.shut[n]) continue;
            const dy = this.y[n] - p.y, d = Math.hypot(this.x[n] - p.x, this.z[n] - p.z) + (dy > 0.9 ? 6 + dy * 3 : dy > 0 ? dy : -dy * 0.6);
            if (d < least) { least = d; best = n; }
          }
        }
        if (best >= 0) return best;
      }
      return -1;
    }

    // How far every spot is from this one. Shared by all the bots, and kept for a while
    field(goal, now) {
      let f = this.fields.get(goal);
      if (f) { f.used = now; return f.d; }
      if (this.fields.size >= 16) { let old = null; for (const [g, q] of this.fields) if (!old || q.used < old[1].used) old = [g, q]; this.fields.delete(old[0]); f = old[1]; }
      f = f || { d: new Float32Array(this.n), used: 0 };
      f.used = now;
      const { d } = f, { at, list } = this.into, { from, cost } = this, line = [goal], inLine = new Uint8Array(this.n);
      d.fill(Infinity); d[goal] = 0;
      for (let q = 0; q < line.length; q++) {
        const b = line[q], here = d[b];
        inLine[b] = 0;
        for (let i = at[b]; i < at[b + 1]; i++) {
          const e = list[i], a = from[e], v = here + cost[e];
          if (v < d[a] - 0.01) { d[a] = v; if (!inLine[a]) { inLine[a] = 1; line.push(a); } }
        }
      }
      this.fields.set(goal, f);
      return d;
    }

    // Where to go next from p: { x, y, z, leap, left }. Null if there is no way, or we are there
    next(p, d) {
      let a = this.at(p);
      if (a < 0) return null;
      if (d[a] === Infinity || Math.hypot(this.x[a] - p.x, this.z[a] - p.z) > this.k * 1.5) return { x: this.x[a], y: this.y[a], z: this.z[a], leap: false, left: d[a] };
      const left = d[a], step = (n) => {
        let best = -1, least = d[n] + 0.02;
        for (let i = this.out.at[n]; i < this.out.at[n + 1]; i++) { const e = this.out.list[i], v = d[this.to[e]] + this.cost[e]; if (v < least) { least = v; best = e; } }
        return best;
      };
      const e = step(a);
      if (e < 0) return null;
      let to = this.to[e];
      if (this.kind[e] === WALK) { // cut corners as far as we can see over flat ground
        a = to;
        for (let n = 0; n < 3; n++) {
          const more = step(a);
          if (more < 0 || this.kind[more] !== WALK || Math.abs(this.y[this.to[more]] - p.y) > 0.7) break;
          a = this.to[more];
        }
        if (a !== to && W.canSee({ x: p.x, y: p.y + 0.7, z: p.z }, { x: this.x[a], y: this.y[a] + 0.7, z: this.z[a] }) && W.groundBelow((p.x + this.x[a]) / 2, p.y + 0.7, (p.z + this.z[a]) / 2, 2)) to = a;
      }
      return { x: this.x[to], y: this.y[to], z: this.z[to], leap: this.kind[e] === LEAP, left, link: e };
    }
    // The kraken took some of the map away, and put containers down elsewhere. Spots that have lost their floor, or have something in them
    // now, are shut, and so are the ways to them and through them. Nobody is shown over what has become free: they go round it, as before
    adapt(stage) {
      const { x, y, z, shut, out, to, from, cost, kind } = this, added = stage.added, was = [...(stage.torn ? stage.ships : []), ...stage.moved.map((m) => stage.crates[m.i])];
      this.state = stage.n; this.fields.clear();
      for (const e of this.gone) cost[e] -= SHUT;
      this.gone = []; shut.fill(0);
      const near = (b, m, f) => { // the spots near a box
        const i0 = Math.max(0, Math.floor((b.x0 - m + this.ex) / this.k)), i1 = Math.min(this.nx - 1, Math.floor((b.x1 + m + this.ex) / this.k)), j0 = Math.max(0, Math.floor((b.z0 - m + this.ez) / this.k)), j1 = Math.min(this.nz - 1, Math.floor((b.z1 + m + this.ez) / this.k));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = j * this.nx + i; for (let n = this.first[c]; n < this.first[c + 1]; n++) f(n); }
      };
      for (const p of was) for (const b of p.boxes) near(b, 0, (n) => { if (!shut[n] && Math.abs(y[n] - b.y1) < 0.02 && !W.groundBelow(x[n], y[n] + 0.5, z[n], 1.2)) shut[n] = 1; });
      for (const b of added) near(b, 0.45, (n) => { if (y[n] < b.y1 - 0.1 && y[n] + 1.2 > b.y0) shut[n] = 1; });
      const ways = new Set(), through = (e) => { // does it go through one of the containers?
        const a = from[e], c = to[e], h = Math.max(y[a], y[c]) + 0.7;
        return !W.canSee({ x: x[a], y: h, z: z[a] }, { x: x[c], y: h, z: z[c] }, added);
      };
      for (let n = 0; n < this.n; n++) if (shut[n]) for (const l of [out, this.into]) for (let i = l.at[n]; i < l.at[n + 1]; i++) ways.add(l.list[i]);
      for (const b of added) near(b, 7, (n) => { for (let i = out.at[n]; i < out.at[n + 1]; i++) { const e = out.list[i]; if (!ways.has(e) && (kind[e] === LEAP || Math.abs(x[n] - (b.x0 + b.x1) / 2) < (b.x1 - b.x0) / 2 + 3 && Math.abs(z[n] - (b.z0 + b.z1) / 2) < (b.z1 - b.z0) / 2 + 3) && through(e)) ways.add(e); } });
      for (const e of ways) { cost[e] += SHUT; this.gone.push(e); }
    }

    // That jump didn't work out. Think twice next time
    avoid(link) { this.cost[link] += 12; this.fields.clear(); }
  }

  // The routes of the map we are on
  TV.Routes = { get here() {
    const r = made[W.map] || (made[W.map] = new Routes()), { stage } = TV.Kraken;
    if (stage.map === W.map && r.state !== stage.n && (r.gone.length || stage.torn || stage.moved.length)) r.adapt(stage);
    return r;
  }, made };
})();

// The Vigil: marksmen nobody ever sees, who guard the edge of every map. Step outside and you are warned, then one of
// them takes aim. The shot always kills, unless you parry it. Then the next one comes, a little sooner each time.
// Every browser runs this for its own player, like falling, so a parry never depends on the connection.
(() => {
  const C = TV.C, V = C.vigil, W = TV.World, FULL = V.warn + V.aim;
  const BY = { type: 'vigil', dead: true }; // who fires, as far as a bullet is concerned: nobody you could hit back

  class Vigil {
    constructor() { this.who = null; this.reset(); }

    reset() {
      this.out = 0;         // how long you have been outside
      this.warned = false;
      this.left = FULL;     // seconds until the next shot lands, if you stay out there
      this.aim = V.aim;     // how much of that is spent aiming
      this.from = null;     // where the shot comes from, while someone aims
      this.beat = 0;        // four even beats, then the shot lands on the fifth
      this.fired = false;
      this.turned = 0;      // shots parried since you last had your full time back
    }

    tick(p, dt, game) {
      if (p !== this.who) { this.who = p; this.reset(); } // back from the dead
      const falling = p.pos.y < V.deep && p.vel.y < 0; // already lost, or about to climb back
      if ((!W.outside(p.pos) || falling) && !this.fired) { this.rest(dt); return; }
      if (!this.out) this.left = Math.max(this.left, V.aim); // hopping in and out only gets you a full aim, not a full warning
      this.out += dt; this.left -= dt;
      if (!this.warned && this.out > V.notice) { this.warned = true; TV.emit('vigilWarn'); }
      if (this.left <= this.aim) this.takeAim(p);
      if (this.left <= V.flight && !this.fired) { this.fired = true; TV.emit('vigilFire', { from: this.from }); }
      if (this.left <= 0) this.land(p, game);
    }

    // Back inside: they lower their sights, and your time slowly comes back
    rest(dt) {
      this.out = 0; this.warned = false; this.from = null; this.beat = 0;
      this.left = Math.min(FULL, this.left + dt * V.ease);
      if (this.left === FULL) { this.turned = 0; this.aim = V.aim; }
    }

    takeAim(p) {
      const beat = Math.ceil(this.left / this.aim * 4);
      if (!this.from) { this.from = this.pick(p); TV.emit('vigilAim', { from: this.from }); }
      if (beat === this.beat || beat < 1) return;
      this.beat = beat;
      if (beat > 1 && beat < 4 && !W.canSee(this.from, p.chest())) this.from = this.pick(p); // someone else has a better view
      TV.emit('vigilBeat', { n: beat });
    }

    // Somewhere far off with a clear line. The first one is mostly in front of you; after that they come from any side.
    // Under a roof, it is as far away as the walls allow.
    pick(p) {
      const c = p.chest(), l = p.look(), flat = Math.hypot(l.x, l.z) || 1, front = Math.max(0, 0.6 - this.turned * 0.3);
      let best = c, top = -9;
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * 6.283, up = i % 4 ? TV.rand(0.05, 0.45) : 0.02, s = Math.cos(up);
        const d = { x: Math.cos(a) * s, y: Math.sin(up), z: Math.sin(a) * s };
        const hit = W.raycast(c, d, V.far), t = hit ? Math.max(1, hit.t - 0.5) : V.far;
        const score = t / V.far * 2 + (d.x * l.x + d.z * l.z) / flat * front + Math.random() * 0.8;
        if (score > top) { top = score; best = { x: c.x + d.x * t, y: c.y + d.y * t, z: c.z + d.z * t }; }
      }
      return best;
    }

    // Which way the shot travels
    line(p) {
      const c = p.chest(), f = this.from, x = c.x - f.x, y = c.y - f.y, z = c.z - f.z, l = Math.hypot(x, y, z) || 1;
      return { x: x / l, y: y / l, z: z / l };
    }

    land(p, game) {
      const dir = this.line(p), to = p.chest(), from = this.from, parry = p.canParry(dir);
      this.from = null; this.fired = false; this.beat = 0;
      this.left = Math.max(V.least, V.again * V.haste ** this.turned);
      this.aim = Math.min(V.aim, this.left);
      TV.emit('vigilShot', { from, to, mine: true, parry });
      if (!parry) { game.shotDown(dir); return; }
      this.turned++;
      const b = game.bullets.spawn(p.eyePos(), dir, V.speed, V.damage, 'bot', BY);
      b.vigil = dir;
      game.bullets.reflect(b, p, game); // it is yours now, and goes where you look
    }
  }

  TV.Vigil = Vigil;
})();

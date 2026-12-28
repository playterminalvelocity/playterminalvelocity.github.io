// Regular opponents (the boss is in rival.js):
//   gunner  - strafes, telegraphs, fires a three-round burst
//   sniper  - holds a tower, paints you with a laser, fires one fast shot
//   duelist - rushes and leaps, blocks frontal gunfire, lunges with a blade
(() => {
  const C = TV.C, W = TV.World, K = C.clash;
  let nextId = 1;

  class Bot {
    constructor(type, at) {
      this.id = nextId++;
      this.type = type;
      this.k = C.bots[type];
      this.pos = { x: at.x, y: at.y + 32, z: at.z }; // they drop in from above
      this.prev = { ...this.pos };
      this.vel = { x: 0, y: -22, z: 0 };
      this.hw = 0.45; this.h = 1.9;
      this.hp = this.k.hp;
      this.yaw = 0;
      this.dead = false; this.landed = false; this.grounded = false; this.hitWall = null;
      this.state = 'move'; this.t = 0;
      this.cooldown = TV.rand(0.5, 1.4);
      this.strafe = Math.random() < 0.5 ? -1 : 1; this.strafeT = 1;
      this.sees = false; this.seeT = 0; this.blind = 0;
      this.shots = 0; this.leapCd = 0; this.hurtT = 0; this.struck = false;
      this.instability = 0; this.full = false; // from clashes, like yours. full: that is why they stagger
      this.aim = { x: 0, y: 0, z: -1 };
    }

    eye() { return { x: this.pos.x, y: this.pos.y + 1.55, z: this.pos.z }; }
    get attacking() { return this.state === 'windup' || this.state === 'burst'; }

    // How squarely it faces something that comes along dir: 1 is head on
    facing(dir) { return dir.x * Math.sin(this.yaw) + dir.z * Math.cos(this.yaw); }

    // Duelists stop bullets from the front while their guard is up.
    blocks(dir) { return this.type === 'duelist' && this.state === 'move' && this.facing(dir) > this.k.guard; }

    // Only the rival does this: turns away anything from the front.
    guards() { return false; }

    // Is its own slash in the way of yours?
    meets(dir) { return this.state === 'lunge' && !this.struck && this.facing(dir) > C.parry.facing; }

    // Blades met: thrown along (x, z), and shaken. edge: how much more force there was behind yours
    clashed(x, z, edge) {
      this.struck = true;
      this.vel = { x: x * K.push, y: K.up, z: z * K.push };
      if (this.shake(this.k.clash * TV.clamp(edge, 0.6, 1.5))) this.stagger(this.k.broken, true); else this.set('recover', 0.6);
    }

    // True if that was more than it could take
    shake(by) { this.instability += by; return this.instability >= 1; }

    // full: their own bar overflowed, so they are destabilized. A parried slash only throws them off balance for a moment
    stagger(t, full = false) {
      if (full) this.instability = 0;
      this.full = full;
      this.set('stagger', t);
      TV.emit('staggered', { bot: this, full });
      if (full) TV.emit('broken', { bot: this });
    }

    // Open to a finisher
    get open() { return this.state === 'stagger' && this.t > 0.05; }
    get reeling() { return this.state === 'stagger'; }
    get destabilized() { return this.state === 'stagger' && this.full; } // these turn red

    set(state, t) { this.state = state; this.t = t; }

    tick(dt, game) {
      this.prev = { ...this.pos };
      this.instability = Math.max(0, this.instability - (this.k.steady || C.instability.drain) * dt);
      this.t -= dt; this.cooldown -= dt; this.leapCd -= dt; this.hurtT -= dt; this.strafeT -= dt;
      const p = game.player, to = { x: p.pos.x - this.pos.x, y: p.pos.y - this.pos.y, z: p.pos.z - this.pos.z };
      const flat = Math.hypot(to.x, to.z) || 0.001, dir = { x: to.x / flat, z: to.z / flat };

      this.seeT -= dt;
      if (this.seeT <= 0) {
        this.seeT = 0.12;
        this.sees = !p.dead && W.canSee(this.eye(), p.chest());
      }
      this.blind = this.sees ? 0 : this.blind + dt;

      if (this.landed && !p.dead) this[this.type](dt, game, dir, flat, to);
      else if (this.grounded) { this.vel.x = this.vel.z = 0; }

      this.vel.y -= C.move.gravity * dt;
      if (!this.landed) this.vel.y = Math.max(this.vel.y, -34);
      W.move(this, dt);
      if (!this.landed && this.grounded) { this.landed = true; TV.emit('botLand', { ...this.pos }); }
      if (this.pos.y < C.player.killY) { this.dead = true; this.fell = true; }
    }

    face(dir, dt, rate = 9) {
      const want = Math.atan2(-dir.x, -dir.z);
      const diff = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
      this.yaw += diff * Math.min(1, dt * rate);
    }

    floorAt(x, z, depth = 2) { return W.groundBelow(x, this.pos.y + 0.7, z, depth); }

    // Walk without stepping off an edge. Returns false if the way is blocked by a drop.
    walk(x, z, speed, dt, routed = false) {
      const l = Math.hypot(x, z);
      if (l < 0.01 || !this.grounded) { if (this.grounded) this.vel.x = this.vel.z = 0; return true; }
      x /= l; z /= l;
      const safe = routed || this.floorAt(this.pos.x + x * 1.1, this.pos.z + z * 1.1);
      const k = Math.min(1, dt * (routed ? 16 : 10)), s = safe ? speed : 0;
      this.vel.x += (x * s - this.vel.x) * k;
      this.vel.z += (z * s - this.vel.z) * k;
      return !!safe;
    }

    aimAt(p, speed, lead) {
      const e = this.eye(), c = p.chest();
      const time = Math.hypot(c.x - e.x, c.y - e.y, c.z - e.z) / speed * lead;
      const d = { x: c.x + p.vel.x * time - e.x, y: c.y + p.vel.y * time * 0.5 - e.y, z: c.z + p.vel.z * time - e.z };
      const l = Math.hypot(d.x, d.y, d.z) || 1;
      this.aim = { x: d.x / l, y: d.y / l, z: d.z / l };
    }

    shoot(game, spread) {
      const e = this.eye(), a = this.aim;
      const d = { x: a.x + TV.rand(-spread, spread), y: a.y + TV.rand(-spread, spread), z: a.z + TV.rand(-spread, spread) };
      const l = Math.hypot(d.x, d.y, d.z);
      d.x /= l; d.y /= l; d.z /= l;
      const m = { x: e.x + d.x * 0.7, y: e.y - 0.15, z: e.z + d.z * 0.7 };
      game.bullets.spawn(m, d, this.k.bullet, this.k.shotDamage || this.k.damage, 'bot', this);
      TV.emit('shot', { ...m, sniper: this.type === 'sniper' });
    }

    wind(t) { this.set('windup', t); TV.emit('telegraph', { bot: this }); }

    gunner(dt, game, dir, flat) {
      const k = this.k;
      this.face(dir, dt);
      if (this.strafeT <= 0) { this.strafe *= -1; this.strafeT = TV.rand(0.9, 2.2); }
      const way = this.state === 'move' && this.blind > 1.5 && game.nav.route(this.pos);
      if (way) { this.walk(way.x, way.z, k.speed, dt, true); return; } // go and find them
      const push = flat > k.far ? 1 : flat < k.near ? -1 : 0;
      const slow = this.attacking ? 0.35 : 1;
      const ok = this.walk(dir.x * push - dir.z * this.strafe, dir.z * push + dir.x * this.strafe, k.speed * slow, dt);
      if (!ok || this.hitWall) { if (this.strafeT < 0.7) { this.strafe *= -1; this.strafeT = 1.2; } }

      if (this.state === 'move') {
        if (this.sees && this.cooldown <= 0 && game.mayAttack()) this.wind(k.windup);
      } else if (this.state === 'windup') {
        if (this.t <= 0) { this.shots = k.shots; this.set('burst', 0); }
      } else if (this.state === 'burst' && this.t <= 0) {
        this.aimAt(game.player, k.bullet, k.lead);
        this.shoot(game, 0.012);
        this.t = k.gap;
        if (--this.shots <= 0) { this.set('move', 0); this.cooldown = TV.rand(...k.cooldown); }
      } else if (this.state === 'stagger' && this.t <= 0) this.set('move', 0);
    }

    sniper(dt, game, dir) {
      const k = this.k;
      this.face(dir, dt);
      this.vel.x = this.vel.z = 0;
      if (this.state === 'windup') {
        if (this.t > k.lock) this.aimAt(game.player, k.bullet, k.lead);
        if (this.t <= 0) { this.shoot(game, 0); this.set('move', 0); this.cooldown = TV.rand(...k.cooldown); }
        else if (this.blind > 0.5) { this.set('move', 0); this.cooldown = 0.6; }
      } else if (this.sees && this.cooldown <= 0 && game.mayAttack()) this.wind(k.windup);
    }

    leapTo(x, y, z) {
      const g = C.move.gravity, dy = y - this.pos.y, d = Math.hypot(x - this.pos.x, z - this.pos.z);
      if (dy > 14) return false;
      const vy = Math.max(10.5, Math.sqrt(2 * g * Math.max(0, dy + 1.2)));
      const time = (vy + Math.sqrt(vy * vy - 2 * g * dy)) / g, sp = d / time;
      if (sp > 18) return false;
      const vx = (x - this.pos.x) / time, vz = (z - this.pos.z) / time;
      for (let i = 1; i < 40; i++) { // refuse if the arc clips anything
        const t = time * i / 40, h = this.pos.y + vy * t - g * t * t / 2;
        if (W.overlap(this.pos.x + vx * t, h + 0.05, this.pos.z + vz * t, this.hw, this.h)) return false;
      }
      this.vel.y = vy;
      this.vel.x = vx; this.vel.z = vz;
      this.grounded = false; this.leapCd = 1.4;
      TV.emit('leap', { ...this.pos });
      return true;
    }

    duelist(dt, game, dir, flat, to) {
      const k = this.k, p = game.player;
      if (this.state === 'stagger' || this.state === 'recover') {
        if (this.grounded) { this.vel.x *= 1 - Math.min(1, dt * 8); this.vel.z *= 1 - Math.min(1, dt * 8); }
        if (this.t <= 0) this.set('move', 0);
        return;
      }
      if (this.state === 'windup') {
        this.face(dir, dt, 14);
        if (this.grounded) this.vel.x = this.vel.z = 0;
        if (this.t <= 0) {
          this.struck = false;
          this.vel.x = dir.x * k.lungeSpeed; this.vel.z = dir.z * k.lungeSpeed;
          this.set('lunge', k.lunge);
          TV.emit('lunge', { ...this.pos });
        }
        return;
      }
      if (this.state === 'lunge') {
        if (!this.struck && this.sees && flat < 2.3 && Math.abs(to.y) < 2.2) {
          this.struck = true;
          const hit = { x: dir.x, y: 0, z: dir.z };
          if (p.canParry(hit)) {
            const perfect = p.parried();
            game.onParry(perfect, { x: p.pos.x - dir.x * 0.8, y: p.pos.y + 1.3, z: p.pos.z - dir.z * 0.8 });
            this.vel.x = -dir.x * 9; this.vel.z = -dir.z * 9; this.vel.y = 4;
            this.stagger(C.parry.stagger);
            return;
          }
          if (p.meets(hit)) { game.clash(this); return; }
          game.hurtPlayer(k.damage, this.pos, { by: this.type, way: 'blade' });
        }
        if (this.t <= 0 || (this.grounded && !this.floorAt(this.pos.x + this.vel.x * 0.06, this.pos.z + this.vel.z * 0.06))) {
          this.vel.x *= 0.2; this.vel.z *= 0.2;
          this.set('recover', k.recover);
        }
        return;
      }

      this.face(dir, dt, 7);
      if (!this.grounded) return;
      if (this.sees && flat < k.reach && Math.abs(to.y) < 2.2) {
        this.vel.x = this.vel.z = 0;
        if (this.cooldown <= 0) { this.cooldown = 0.4; this.wind(k.windup); }
        return;
      }
      this.chase(dt, game, dir, flat, to);
    }

    chase(dt, game, dir, flat, to) {
      const k = this.k, p = game.player;
      // Follow the shared route. Leap when the player is above, across a gap,
      // or much closer in a straight line than on foot.
      const way = game.nav.route(this.pos);
      if (this.leapCd <= 0 && flat < 17 && (to.y > 1.6 || !way || way.left > flat * 1.8 + 3)) {
        for (const short of [1.6, 0.7]) {
          const lx = p.pos.x - dir.x * short, lz = p.pos.z - dir.z * short;
          const under = W.groundBelow(lx, p.pos.y + 0.5, lz, 7);
          if (under && this.leapTo(lx, under.y, lz)) return;
        }
        this.leapCd = 0.25;
      }
      if (way) this.walk(way.x, way.z, k.speed, dt, true);
      else if (!this.walk(dir.x, dir.z, k.speed, dt) && this.leapCd <= 0.2) this.leapToDeck(dir);
    }

    // Marooned on a tower or crate: hop to any floor in the player's direction.
    leapToDeck(dir) {
      for (const d of [6, 9, 12, 15]) {
        for (const turn of [0, 0.5, -0.5, 1, -1]) {
          const c = Math.cos(turn), s = Math.sin(turn);
          const x = this.pos.x + (dir.x * c - dir.z * s) * d, z = this.pos.z + (dir.x * s + dir.z * c) * d;
          const g = W.groundBelow(x, this.pos.y + 1, z, 16);
          if (g && this.leapTo(x, g.y, z)) return;
        }
      }
    }
  }

  TV.Bot = Bot;
})();

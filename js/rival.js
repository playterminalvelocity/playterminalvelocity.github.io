// KESTREL, the boss. Has the player's own tools: dash, grapple, pistol, two-hit combo and parry.
//   - Blade raised with a white flash: guarding. Shots come back at you and slashes bounce off.
//   - Its own instability is the bar under its health. Parries fill about half of it, a perfect one all of it, and
//     clashes some. Full: destabilized. Then finish.
(() => {
  const C = TV.C, W = TV.World, K = C.clash;

  class Rival extends TV.Bot {
    constructor(at, level = 1) {
      super('rival', at);
      this.maxHp = this.hp = this.k.hp + (level - 1) * this.k.hpPer;
      this.phase = 1; this.step = 0; this.next = 'slash'; this.windFor = this.k.windup;
      this.guardCd = 1.5; this.dodgeCd = 1; this.rope = null; this.zip = null; this.slashAge = 9;
      this.dodge = { x: 0, z: 0 };
      this.seen = new WeakSet();
    }

    guards(dir) { return this.state === 'guard' && this.facing(dir) > this.k.guard; }

    // Behind its guard it holds its ground. Otherwise it is thrown back, and carries on with the combo
    clashed(x, z, edge) {
      this.struck = true;
      if (this.state !== 'guard') { this.vel.x = x * K.push; this.vel.z = z * K.push; }
      if (this.shake(this.k.clash * TV.clamp(edge, 0.6, 1.5))) { this.vel.y = 4; this.stagger(this.k.stagger, true); }
    }

    prepare(next, t) { this.next = next; this.windFor = t; this.wind(t); }

    stagger(t, full) {
      this.rope = null; this.zip = null;
      super.stagger(t, full);
    }

    // Survived a finisher: thrown clear, back on their feet shortly
    finished(dir) {
      this.vel.x = dir.x * 13; this.vel.z = dir.z * 13; this.vel.y = 6;
      this.set('recover', 0.9);
    }

    tick(dt, game) {
      this.guardCd -= dt; this.dodgeCd -= dt; this.slashAge += dt;
      if (this.pos.y < -14) this.comeBack(game.player.pos);
      super.tick(dt, game);
    }

    // Too good to die by falling: drops back in, a little hurt
    comeBack(p) {
      this.hp = Math.max(1, this.hp - this.k.fallDamage);
      const near = (s) => Math.hypot(s.x - p.x, s.z - p.z);
      const s = W.groundSpawns.filter((q) => near(q) > 8).sort((a, b) => near(a) - near(b))[0];
      this.pos = { x: s.x, y: s.y + 32, z: s.z }; this.prev = { ...this.pos };
      this.vel = { x: 0, y: -22, z: 0 };
      this.landed = false; this.rope = null; this.zip = null;
      this.set('move', 0);
    }

    brake(rate, dt) {
      if (!this.grounded) return;
      const f = 1 - Math.min(1, dt * rate);
      this.vel.x *= f; this.vel.z *= f;
    }

    rival(dt, game, dir, flat, to) {
      const k = this.k, p = game.player, quick = this.phase === 2 ? 0.8 : 1;
      if (this.phase === 1 && this.hp < this.maxHp / 2 && this.state !== 'stagger') {
        this.phase = 2; this.rope = null; this.zip = null; this.instability = 0;
        this.set('roar', 0.9);
        TV.emit('rage', { ...this.pos });
      }

      switch (this.state) {
        case 'roar': case 'stagger': case 'recover':
          this.brake(8, dt);
          if (this.t <= 0) {
            this.cooldown = this.state === 'recover' ? TV.rand(...k.cooldown) * quick : 0.35;
            this.set('move', 0);
          }
          return;
        case 'guard':
          this.face(dir, dt, 14); this.brake(9, dt);
          if (this.t <= 0) { this.cooldown = Math.min(this.cooldown, 0.25); this.set('move', 0); }
          return;
        case 'dodge': this.dodgeTick(flat); return;
        case 'zip': this.flyTick(flat); return;
        case 'lunge': this.lungeTick(game, p, dir, flat, to); return;
        case 'windup':
          this.face(dir, dt, 15); this.brake(11, dt);
          if (this.t <= 0) this.act(dir, flat);
          return;
        case 'burst':
          this.face(dir, dt); this.brake(6, dt);
          if (this.t > 0) return;
          this.aimAt(p, k.bullet, k.lead);
          this.shoot(game, 0.012);
          this.t = k.gap;
          if (--this.shots <= 0) { this.set('move', 0); this.cooldown = TV.rand(...k.cooldown) * quick; }
          return;
      }

      // Free to act
      this.face(dir, dt, 10);
      if (this.react(game, dir, flat) || !this.grounded) return;
      const lost = !this.sees || Math.abs(to.y) > 3;
      if (this.cooldown <= 0 && this.decide(p, dir, flat, lost || flat > 20, quick)) return;
      if (lost) { this.chase(dt, game, dir, flat, to); return; }
      if (this.strafeT <= 0) { this.strafe *= -1; this.strafeT = TV.rand(0.6, 1.5); }
      const push = flat > k.far ? 1 : flat < k.near ? -0.7 : 0.15;
      const ok = this.walk(dir.x * push - dir.z * this.strafe, dir.z * push + dir.x * this.strafe, k.speed, dt);
      if (!ok || this.hitWall) { this.strafe *= -1; this.strafeT = 0.8; }
    }

    decide(p, dir, flat, far, quick) {
      const k = this.k, roll = Math.random();
      if (far) {
        if (this.leapCd > 0) return false;
        this.leapCd = 0.5;
        return this.startZip(p, dir);
      }
      if (flat < k.reach) this.slashAt();
      else if (roll < 0.36) this.prepare('shots', k.shotWind * quick);
      else if (roll < 0.72 && flat < 13) this.dashTo(dir, Math.min(0.32, (flat - 2.5) / k.dash));
      else return this.startZip(p, dir);
      return true;
    }

    // The wind-up is over: do what it promised
    act(dir, flat) {
      const k = this.k;
      if (this.next === 'slash') {
        const sp = TV.clamp(flat / k.lunge, 12, k.lungeSpeed);
        this.struck = false; this.slashAge = 0;
        this.vel.x = dir.x * sp; this.vel.z = dir.z * sp;
        this.set('lunge', k.lunge);
        TV.emit('lunge', { ...this.pos });
      } else if (this.next === 'zip') {
        this.set('zip', 1.2);
        TV.emit('leap', { ...this.pos });
      } else { this.shots = k.shots + (this.phase === 2 ? 2 : 0); this.set('burst', 0); }
    }

    slashAt() { this.step = 0; this.prepare('slash', this.k.windup * (this.phase === 2 ? 0.85 : 1)); }

    dashTo(d, t) {
      this.dodge = { x: d.x, z: d.z };
      this.set('dodge', t);
      TV.emit('rivalDash', { ...this.pos });
    }

    dodgeTick(flat) {
      const d = this.dodge, sp = this.k.dash;
      this.vel.x = d.x * sp; this.vel.z = d.z * sp; this.vel.y = Math.max(this.vel.y, 0);
      if (this.grounded && !this.floorAt(this.pos.x + d.x * 1.4, this.pos.z + d.z * 1.4)) { this.vel.x = this.vel.z = 0; this.t = 0; }
      if (this.t > 0) return;
      this.vel.x *= 0.3; this.vel.z *= 0.3;
      this.set('move', 0);
      if (this.sees && flat < this.k.reach + 1) this.slashAt();
    }

    // Sees your shots and slashes coming, but can't always answer them.
    react(game, dir, flat) {
      const p = game.player;
      let threat = false;
      for (const b of game.bullets.list) {
        if (b.owner !== 'player' || this.seen.has(b)) continue;
        const dx = this.pos.x - b.pos.x, dy = this.pos.y + 1 - b.pos.y, dz = this.pos.z - b.pos.z;
        const along = dx * b.dir.x + dy * b.dir.y + dz * b.dir.z;
        if (along < 0 || along > 16) continue;
        if (Math.hypot(dx - b.dir.x * along, dy - b.dir.y * along, dz - b.dir.z * along) > 1.3) continue;
        this.seen.add(b);
        threat = true;
      }
      if (p.weapon === 1 && p.slashAge > 0 && p.slashAge < 0.012 && flat < 6) threat = true;
      if (!threat) return false;
      if (this.guardCd <= 0 && Math.random() < 0.5) {
        this.guardCd = this.k.guardCd;
        this.set('guard', this.k.guardTime);
        TV.emit('rivalGuard', { ...this.pos });
        return true;
      }
      if (this.dodgeCd <= 0 && this.grounded && Math.random() < 0.5) {
        this.dodgeCd = this.k.dodgeCd;
        const s = Math.random() < 0.5 ? 1 : -1;
        this.dashTo({ x: -dir.z * s, z: dir.x * s }, 0.17);
        return true;
      }
      return false;
    }

    // Grapple to a spot beside the player
    startZip(p, dir) {
      for (const [side, back] of [[0, 2.2], [2, 1.5], [-2, 1.5], [0, -2.5]]) {
        const x = p.pos.x - dir.x * back - dir.z * side, z = p.pos.z - dir.z * back + dir.x * side;
        const g = W.groundBelow(x, p.pos.y + 1.5, z, 14);
        if (!g || W.overlap(x, g.y + 0.1, z, this.hw, this.h) || !W.canSee(this.eye(), { x, y: g.y + 1.6, z })) continue;
        this.zip = { x, y: g.y + 0.9, z };
        this.rope = { x, y: g.y, z };
        this.prepare('zip', this.k.zipWind);
        return true;
      }
      return false;
    }

    flyTick(flat) {
      const z = this.zip, dx = z.x - this.pos.x, dy = z.y - this.pos.y, dz = z.z - this.pos.z, l = Math.hypot(dx, dy, dz) || 1;
      const s = this.k.zipSpeed;
      if (l > 1.6 && this.t > 0 && !(this.hitWall && this.t < 0.9)) {
        this.vel.x = dx / l * s; this.vel.y = dy / l * s; this.vel.z = dz / l * s;
        return;
      }
      this.rope = null; this.zip = null;
      this.vel.x *= 0.25; this.vel.z *= 0.25; this.vel.y = Math.min(this.vel.y, 3);
      this.set('move', 0);
      if (this.sees && flat < this.k.reach + 1.5) this.slashAt();
    }

    lungeTick(game, p, dir, flat, to) {
      const k = this.k;
      if (!this.struck && this.sees && flat < 2.5 && Math.abs(to.y) < 2.3) {
        const hit = { x: dir.x, y: 0, z: dir.z };
        this.struck = true;
        if (p.canParry(hit)) {
          const perfect = p.parried();
          game.onParry(perfect, { x: p.pos.x - dir.x * 0.8, y: p.pos.y + 1.3, z: p.pos.z - dir.z * 0.8 });
          this.vel.x = -dir.x * 8; this.vel.z = -dir.z * 8;
          if (this.shake(perfect ? 1 : k.parried)) { this.vel.y = 4; this.stagger(k.stagger * (perfect ? 1.25 : 1), true); }
        } else if (p.meets(hit)) game.clash(this);
        else game.hurtPlayer(k.damage, this.pos, { by: this.type, way: 'blade' });
        if (this.state !== 'lunge') return;
      }
      const edge = this.grounded && !this.floorAt(this.pos.x + this.vel.x * 0.06, this.pos.z + this.vel.z * 0.06);
      if (this.t > 0 && !edge) return;
      this.vel.x *= 0.2; this.vel.z *= 0.2;
      if (this.step === 0) { this.step = 1; this.prepare('slash', k.second); }
      else this.set('recover', k.recover);
    }
  }

  TV.Rival = Rival;
  TV.makeBot = (type, at, level) => (type === 'rival' ? new Rival(at, level) : new TV.Bot(type, at));
})();

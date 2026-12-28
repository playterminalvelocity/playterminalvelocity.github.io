// Every shot is a travelling projectile, which is what makes parrying possible.
(() => {
  const C = TV.C, W = TV.World;

  class Bullets {
    constructor() { this.list = []; this.next = 1; }

    spawn(from, dir, speed, damage, owner, shooter, head = 2) {
      const b = {
        id: this.next++, pos: { ...from }, prev: { ...from }, dir: { ...dir }, speed, damage, owner, shooter, head,
        age: 0, parried: false, dead: false,
      };
      this.list.push(b);
      return b;
    }

    tick(dt, game) {
      for (const b of this.list) this.step(b, dt, game);
      this.list = this.list.filter((b) => !b.dead);
    }

    step(b, dt, game) {
      b.prev = { ...b.pos };
      b.age += dt;
      if (b.age > 4) { b.dead = true; return; }
      const len = b.speed * dt;
      const wall = W.raycast(b.pos, b.dir, len);
      const reach = wall ? wall.t : len;

      if (b.owner === 'bot') {
        const p = game.player;
        if (!p.dead) {
          if (this.tryParry(b, reach, p, game)) return;
          const t = W.rayBox(b.pos, b.dir, W.entityBox(p), reach, 0.05);
          if (t >= 0) {
            b.dead = true;
            if (b.net) return; // online, the shooter's report decides (see online.js)
            game.hurtPlayer(b.damage, { x: b.pos.x - b.dir.x * 5, z: b.pos.z - b.dir.z * 5 },
              { by: b.shooter.type, way: b.returned ? 'parry' : b.shooter.type === 'rival' ? 'pistol' : 'rifle' });
            return;
          }
        }
        if (b.net && this.stopped(b, reach, game)) return;
      } else if (b.owner === 'ally') {
        if (this.stopped(b, reach, game)) return;
      } else {
        let best = reach, target = null;
        for (const bot of game.bots) {
          const t = W.rayBox(b.pos, b.dir, W.entityBox(bot), best, b.parried ? 0.25 : 0.08);
          if (t >= 0 && t <= best) { best = t; target = bot; }
        }
        if (target) {
          b.dead = true;
          const at = { x: b.pos.x + b.dir.x * best, y: b.pos.y + b.dir.y * best, z: b.pos.z + b.dir.z * best };
          if (target.guards(b.dir)) { this.deflect(b, target, game); return; }
          if (!b.parried && target.blocks(b.dir)) { TV.emit('block', at); return; }
          const head = at.y > target.pos.y + (target.emote ? TV.Emotes.chin(target.emote.id, target.emote.t) : 1.5); // they duck as they dance
          game.hurtBot(target, b.damage * (head ? b.head : 1), { head, reflected: b.parried, dir: { ...b.dir }, bullet: b, ...at });
          return;
        }
      }

      if (wall) { b.dead = true; TV.emit('impact', { x: wall.x, y: wall.y, z: wall.z, owner: b.owner }); return; }
      b.pos.x += b.dir.x * len; b.pos.y += b.dir.y * len; b.pos.z += b.dir.z * len;
    }

    // Online: somebody else's bullet ends when it reaches another player
    stopped(b, reach, game) {
      for (const o of game.everyone) if (o !== b.shooter && W.rayBox(b.pos, b.dir, W.entityBox(o), reach, 0) >= 0) { b.dead = true; return true; }
      return false;
    }

    tryParry(b, reach, p, game) {
      if (!p.canParry(b.dir)) return false;
      const c = p.chest();
      const dx = c.x - b.pos.x, dy = c.y - b.pos.y, dz = c.z - b.pos.z;
      const along = dx * b.dir.x + dy * b.dir.y + dz * b.dir.z;
      if (along < -0.3) return false; // already past
      const t = TV.clamp(along, 0, reach);
      if (Math.hypot(dx - b.dir.x * t, dy - b.dir.y * t, dz - b.dir.z * t) > C.parry.radius) return false;

      this.reflect(b, p, game);
      return true;
    }

    // The rival sends your own shots back. They can be parried again.
    deflect(b, bot, game) {
      const e = bot.eye(), c = game.player.chest(), l = Math.hypot(c.x - e.x, c.y - e.y, c.z - e.z) || 1;
      const dir = { x: (c.x - e.x) / l, y: (c.y - e.y) / l, z: (c.z - e.z) / l };
      const from = { x: e.x + dir.x * 0.9, y: e.y - 0.1, z: e.z + dir.z * 0.9 };
      this.spawn(from, dir, C.bots.rival.bullet, C.bots.rival.shotDamage, 'bot', bot).returned = true;
      TV.emit('deflect', { ...from, bot });
    }

    // Turns bullet b into the player's own.
    reflect(b, p, game) {
      const R = p.duel, perfect = p.parried(true);
      const from = p.eyePos();
      let dir = p.look();
      const s = b.shooter;
      if (s && !s.dead && (perfect || !R)) { // snap back to the shooter if roughly aimed at them
        const tx = s.pos.x - from.x, ty = s.pos.y + 1.2 - from.y, tz = s.pos.z - from.z, l = Math.hypot(tx, ty, tz) || 1;
        if ((tx * dir.x + ty * dir.y + tz * dir.z) / l > (R ? R.aim : C.parry.aimAssist)) dir = { x: tx / l, y: ty / l, z: tz / l };
      }
      b.pos = { x: from.x + dir.x * 0.8, y: from.y + dir.y * 0.8, z: from.z + dir.z * 0.8 };
      if (W.overlap(b.pos.x, b.pos.y, b.pos.z, 0.02, 0.02)) b.pos = { ...from };
      b.prev = { ...b.pos };
      b.dir = dir;
      b.owner = 'player';
      b.parried = true;
      b.age = 0;
      b.speed = Math.max(C.parry.minSpeed, b.speed * C.parry.speedMult);
      b.damage *= R ? R.damage : (perfect ? C.parry.perfectMult : C.parry.damageMult) * p.mult;
      b.shooter = null;
      game.onParry(perfect, b.pos, b);
    }
  }

  TV.Bullets = Bullets;
})();

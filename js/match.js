// Rules of a match: waves, bosses, scoring, damage. No input, menus or graphics in here.
(() => {
  const C = TV.C, W = TV.World, VIGIL = { name: 'The Vigil' }, OTHERS = { vigil: VIGIL, kraken: { name: 'The Kraken' } }; // who can take you out without being a player
  const IDLE = { f: 0, s: 0, jump: false, jumpP: false, slide: false, dashP: false, grapple: false, grappleP: false, fire: false, fireP: false, parryP: false, emoteP: false }; // hands off

  class Match {
    constructor(mode, look = {}, map = 'runway') {
      this.mode = mode; // 'waves', 'practice' or 'online'
      this.online = false;
      this.look = look;
      W.load(map);
      this.player = new TV.Player(look);
      this.bots = [];
      this.bullets = new TV.Bullets();
      this.nav = mode === 'online' ? null : new TV.Nav();
      this.style = new TV.Style();
      this.vigil = new TV.Vigil(); // who shoots you if you leave the map
      this.kraken = new TV.Kraken(this); // what reaches for you out of the sea. Online, on Low Tide
      this.killer = null; // { name } of whoever finished you, if anyone did
      this.queue = [];
      this.spawnT = 0; this.breakT = 2; this.wave = 0; this.waveAt = -99; // waveAt: when this one began
      this.score = 0; this.kills = 0; this.parries = 0; this.perfects = 0; this.finishers = 0; this.topSpeed = 0;
      this.tally = { gunner: 0, duelist: 0, sniper: 0, rival: 0 }; // kills by enemy type
      this.practiceType = 'gunner'; this.respawnT = 1;
      this.time = 0;
      this.askT = mode === 'online' ? 0 : C.pick; // time left to choose a loadout. On your own nothing starts until then, see pick.js
      this.player.switchT = Math.min(C.weapons.swap, this.askT); // so your hands are empty
      if (mode === 'practice') { this.player.pos.x = 4; this.player.prev.x = 4; } // clear lane to the bot
    }

    get hostiles() { return this.bots.length + this.queue.length; }
    get boss() { return this.bots.find((b) => b.type === 'rival') || null; }

    // Caps simultaneous attackers so incoming fire stays readable.
    mayAttack() {
      const busy = this.bots.filter((b) => b.attacking).length;
      return busy < (this.boss ? 2 : 2 + Math.floor(this.wave / 3));
    }

    // Everyone to draw, whether or not you can hit them
    get everyone() { return this.bots; }

    onShot() { /* the online match reports shots from here */ }

    // Another loadout, named by its gun. Your hands change it as soon as they are free, see change() in player.js
    choose(gun) {
      this.look = { ...this.look, gun };
      this.player.wish = TV.Looks.loadoutOf(this.look);
      this.askT = 0;
    }
    // Not in the middle of a fight: between waves, and as one begins. In practice whenever you like
    get choosable() { return !this.player.dead && (this.mode !== 'waves' || this.holding || !this.hostiles || this.time - this.waveAt < C.grace); }
    get locked() { return 'LOADOUT LOCKED UNTIL THE NEXT WAVE'; } // what Q says the rest of the time
    get holding() { return this.askT > 0; } // does everything wait for that?

    get counts() { return this.mode !== 'practice'; } // can you die?
    get watched() { return true; } // is the Vigil on duty?

    tick(input, dt) {
      this.time += dt;
      const p = this.player, wait = this.holding;
      this.askT = Math.max(0, this.askT - dt);
      if (wait) p.switchT = Math.min(C.weapons.swap, this.askT) + dt; // empty hands, until you have chosen or the time is up
      if (!p.dead) p.tick(wait ? { ...input, ...IDLE } : input, dt, this);
      this.kraken.tick(dt);
      if (p.dead || !this.watched) this.vigil.reset(); else if (p.held || p.flung > 0) { this.vigil.rest(dt); this.vigil.fired = false; } else this.vigil.tick(p, dt, this); // they don't shoot at what it throws
      this.topSpeed = Math.max(this.topSpeed, p.speed);
      if (this.nav) this.nav.update(p, dt);
      for (const b of this.everyone) b.tick(dt, this);
      if (this.nav) this.separate();
      this.bullets.tick(dt, this);
      for (const b of this.bots) if (b.dead && b.fell) { TV.emit('botFell', b); TV.emit('slain', { who: b.type, way: 'fall' }); }
      this.bots = this.bots.filter((b) => !b.dead);
      if (wait) return;
      if (this.mode === 'waves') this.runWaves(dt);
      else if (this.mode === 'practice') this.runPractice(dt);
      if (this.nav && !p.dead) this.style.tick(dt, p, this.bots.length > 0);
    }

    separate() {
      const n = this.bots.length;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const a = this.bots[i], b = this.bots[j];
        if (!a.landed || !b.landed || a.type === 'sniper' || b.type === 'sniper') continue;
        const dx = a.pos.x - b.pos.x, dz = a.pos.z - b.pos.z, d = Math.hypot(dx, dz);
        if (d > 1.4 || d < 0.001 || Math.abs(a.pos.y - b.pos.y) > 1.5) continue;
        const k = (1.4 - d) * 0.6;
        a.vel.x += dx / d * k; a.vel.z += dz / d * k;
        b.vel.x -= dx / d * k; b.vel.z -= dz / d * k;
      }
    }

    spawn(type) {
      const taken = (s) => this.bots.some((b) => Math.hypot(b.pos.x - s.x, b.pos.z - s.z) < 3);
      let spots = (type === 'sniper' ? W.perches : W.groundSpawns).filter((s) => !taken(s));
      if (!spots.length) return false;
      const p = this.player.pos, far = (s) => Math.hypot(s.x - p.x, s.z - p.z);
      if (type === 'rival') { // onto the plaza if there is room
        const plaza = spots.filter((s) => Math.abs(s.x) < 15 && Math.abs(s.z) < 15 && far(s) > 8);
        if (plaza.length) spots = plaza;
      } else if (type !== 'sniper') spots = spots.sort((a, b) => far(b) - far(a)).slice(0, 6); // never on top of the player
      const level = Math.max(1, Math.floor(this.wave / C.bossEvery));
      const bot = TV.makeBot(type, spots[Math.floor(Math.random() * spots.length)], level);
      this.bots.push(bot);
      if (type === 'rival') TV.emit('boss', { bot });
      return true;
    }

    runWaves(dt) {
      if (this.player.dead) return;
      if (!this.hostiles) {
        if (this.breakT <= 0) this.breakT = 3;
        const before = this.breakT;
        this.breakT -= dt;
        if (before > 0 && this.breakT <= 0) this.startWave();
        return;
      }
      this.spawnT -= dt;
      if (this.queue.length && this.spawnT <= 0 && this.bots.length < 10) {
        if (this.spawn(this.queue[0])) this.queue.shift(); else this.queue.push(this.queue.shift());
        this.spawnT = 0.55;
      }
    }

    startWave() {
      const n = ++this.wave, boss = n % C.bossEvery === 0;
      if (n > 1) this.player.hp = Math.min(C.player.hp, this.player.hp + (boss ? C.player.hp : C.player.waveHeal));
      const add = (type, count) => { for (let i = 0; i < count; i++) this.queue.push(type); };
      if (boss) {
        this.queue.push('rival');
        add('gunner', Math.floor(n / C.bossEvery) - 1); // the first fight is one on one
      } else {
        add('gunner', 2 + Math.floor(n * 0.8));
        add('duelist', Math.floor(n / 2));
        add('sniper', Math.min(4, Math.floor(n / 3)));
        this.queue.sort(() => Math.random() - 0.5);
      }
      this.spawnT = 0; this.waveAt = this.time;
      TV.emit('wave', { n, boss });
    }

    runPractice(dt) {
      if (this.bots.length) { this.respawnT = 1; return; }
      this.respawnT -= dt;
      if (this.respawnT <= 0) this.bots.push(TV.makeBot(this.practiceType, { x: 4, y: 0, z: this.practiceType === 'sniper' ? -14 : -3 }));
    }

    setPractice(type) {
      this.practiceType = type;
      this.bots = []; this.respawnT = 0.2;
      TV.emit('callout', { text: type.toUpperCase(), tone: 'plain' });
    }

    hurtBot(b, damage, info) {
      if (b.dead) return;
      b.hp -= damage; b.hurtT = 0.12;
      const kill = b.hp <= 0;
      if (info.finisher) this.finishers++;
      TV.emit('hit', { ...info, damage, kill, bot: b });
      if (!kill) {
        this.style.hit(info.finisher ? 40 : 2);
        if (info.melee) this.player.steady(C.instability.hit);
        if (info.finisher && b.finished) b.finished(info.dir);
        return;
      }
      b.dead = true;
      this.kills++; this.tally[b.type]++;
      TV.emit('slain', { who: b.type, by: 'you', way: info.melee ? 'blade' : info.reflected ? 'parry' : this.player.loadout.gun, blade: info.blade, head: !!info.head, finisher: !!info.finisher });
      this.style.kill(info, this.player);
      const boss = b.type === 'rival';
      this.score += Math.round((boss ? 1500 : 100) * this.player.mult * this.style.mult);
      this.player.hp = Math.min(C.player.hp, this.player.hp + (boss ? C.player.hp : C.player.killHeal));
      this.player.recover();
      if (boss) TV.emit('bossDown', { practice: this.mode === 'practice' });
    }

    // Your slash and theirs met: nobody is cut, and you are thrown apart
    clash(b) {
      const p = this.player, dx = b.pos.x - p.pos.x, dz = b.pos.z - p.pos.z, l = Math.hypot(dx, dz), v = b.vel;
      const x = l > 0.3 ? dx / l : -Math.sin(p.yaw), z = l > 0.3 ? dz / l : -Math.cos(p.yaw); // towards them
      const theirs = TV.Player.force(Math.hypot(v.x, v.y, v.z)) * (b.blade || C.blades.katana).weight, far = TV.clamp(l / 2, 1.1, 1.8);
      const guarded = b.state === 'guard';
      if (!guarded) this.style.clash();
      TV.emit('clash', { x: p.pos.x + x * far, y: (p.pos.y + p.eye + b.eye().y) / 2 - 0.2, z: p.pos.z + z * far, bot: b, guarded });
      b.clashed(x, z, p.force / theirs);
      p.clash(theirs, -x, -z);
    }

    // source: who did it and with what, for the kill feed
    hurtPlayer(damage, from, source = { way: 'fall' }) {
      const p = this.player;
      if (p.dead || p.safeT > 0) return;
      p.endEmote(); TV.emit('hurt', { damage, from });
      if (this.mode === 'practice') return;
      this.style.hurt();
      p.hp = Math.max(0, p.hp - damage);
      if (p.hp <= 0) { p.dead = true; p.grapple = null; this.killer = source.by === 'vigil' ? VIGIL : null; TV.emit('slain', { who: 'you', ...source }); TV.emit('died'); }
    }

    onParry(perfect, at, bullet) {
      this.parries++;
      if (perfect) this.perfects++;
      if (!bullet || !bullet.vigil) this.score += Math.round((perfect ? 50 : 25) * this.style.mult); // no farming points out there
      this.style.parry(perfect);
      TV.emit('parry', { perfect, x: at.x, y: at.y, z: at.z });
    }

    // Back to the start
    sendBack(why) {
      const p = this.player, s = this.home || W.spawns[0];
      p.endGrapple(false); p.endEmote(); p.finish = null; p.safeT = 0;
      p.pos = { x: s.x, y: s.y, z: s.z }; p.prev = { ...p.pos };
      p.vel = { x: 0, y: 0, z: 0 }; p.dashT = 0; p.yaw = s.yaw; p.pitch = 0;
      if (why) TV.emit('callout', { text: why, tone: 'warn' });
    }

    playerFell() {
      const fatal = W.fatal && this.counts && this.player.safeT <= 0; // under a train
      if (!fatal) this.sendBack();
      this.hurtPlayer(fatal ? this.player.hp : C.player.fallDamage, null);
      if (!this.player.dead) TV.emit('callout', { text: 'FELL OUT', tone: 'warn' });
    }

    // The Vigil got you. dir: which way the shot was going
    shotDown(dir) {
      const p = this.player, from = { x: p.pos.x - dir.x * 5, z: p.pos.z - dir.z * 5 };
      if (p.safeT > 0) return;
      if (this.counts) { this.hurtPlayer(p.hp, from, { by: 'vigil', way: 'rifle', d: [dir.x, dir.y, dir.z] }); return; }
      TV.emit('hurt', { damage: 50, from });
      this.sendBack('SHOT DOWN');
    }
  }

  TV.Match = Match;
  Match.OTHERS = OTHERS; Match.IDLE = IDLE;
})();

// Bots for private and competitive matches. Each one is a player like any other: it joins the host's match over a connection that never leaves the
// host's own browser, runs the same rules as everybody (js/online.js, js/player.js), and only its hands are different. think() below
// decides which keys to press and where to look, and that is all it can do. So they can't break a rule a person couldn't.
// The numbers that make them good or bad are in config.js, under crowd.
(() => {
  const C = TV.C, B = C.crowd, W = TV.World, { IDLE } = TV.Match, AI = Symbol('bot'); // a stranger's message can't have this in it
  const { rand, clamp } = TV, any = (l) => l[Math.floor(Math.random() * l.length)], chance = (perSec, dt) => Math.random() < perSec * dt;
  const near = (a) => Math.atan2(Math.sin(a), Math.cos(a)); // an angle, the short way round
  const bell = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.155 * 1.73; // mostly small, sometimes big. About 1 on average
  const GUN = 0, BLADE = 1;

  // What a bot's game does is not for our screen, speakers or purse. The match itself tells us what we should see of it.
  // And it never gets to change the map: that is the host's, and already done
  function quietly(f) {
    const { emit } = TV, { load } = W, { stage } = TV.Kraken;
    TV.emit = (name, data) => { if (name === 'fault') emit(name, data); };
    W.load = () => {}; stage.locked = true;
    try { f(); } catch (e) { TV.fault('bot', e); } finally { TV.emit = emit; W.load = load; stage.locked = false; }
  }

  // ---------- One bot ----------
  class Bot {
    constructor(crowd, name, look) {
      this.crowd = crowd; this.name = name; this.look = look; this.o = null; this.joinT = rand(0.2, 0.9);
      this.reset();
    }
    // Back on their feet
    reset() {
      this.t = 0; this.life = -1;
      this.foe = null; this.seenT = 0; this.sees = false; this.lookT = 0; // who they are after, and for how long they have had them in sight
      this.off = { x: 0, y: 0 }; this.offTo = { x: 0, y: 0 }; this.offT = 0; this.high = false; // how far off their aim is, and whether they go for the head
      this.shots = 0; this.restT = 0; this.tapT = 0; this.cutT = 0;
      this.way = null; this.wayT = 0; this.goal = -1; this.side = Math.random() < 0.5 ? -1 : 1; this.sideT = 0; this.leap = null;
      this.stuckT = 0; this.floor = 0; this.wild = null; this.wildT = 0; this.slideT = 0; this.hookT = 0; this.hooking = false; this.dodgeT = 0;
      this.shotT = 0; this.turns = false; this.wasSlash = 9; this.guardIn = -1;
      this.ring = ''; this.ringT = 0; this.hunt = ''; this.flees = this.splits = this.fights = false; this.heldT = 0; // the kraken: which ring they are in, or which arm is after them, and what they will do about it
    }
    get skill() { return B.levels[this.crowd.o.fill] || B.levels.medium; }

    step(dt) {
      if (this.o && !this.o.lost) this.o.tick(this.think(dt), dt);
    }

    think(dt) {
      const o = this.o, p = o.player, i = { ...IDLE, slot: -1, cycle: false, reloadP: false };
      if (!o.me.in) { // ready as soon as the host is
        if (this.crowd.o.me.in && (this.joinT -= dt) <= 0) { this.joinT = 0.6; o.enterArena(); }
        return i;
      }
      if (o.askT > 0) o.choose(any(Object.keys(C.guns)));
      if (o.life !== this.life) { this.reset(); this.life = o.life; }
      if (p.dead || o.phase === 'over' || o.phase === 'end') return i;
      this.t += dt;
      const k = this.skill;
      this.watch(o, p, k, dt);
      const b = this.foe;
      if (p.held) return this.struggle(p, i, k, dt);
      this.heldT = 0;
      const out = this.beware(o, p, i, k, dt) || this.shun(o, p, i, k, dt);
      if (out) { this.steer(p, this.mind(p, out, i), i); return i; }
      if (!b) { const to = this.mind(p, this.travel(o, p, null, i, dt), i); this.face(p, this.heading(p, to), 0, k, dt); this.steer(p, to, i); return i; }
      const e = p.eyePos(), gap = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z), rise = b.pos.y - p.pos.y, far = Math.hypot(gap, rise);
      const main = this.arms(p, gap, rise, i);
      const want = this.mind(p, this.move(o, p, b, gap, rise, main, i, k, dt), i);
      if (this.sees || gap < 6) this.aim(p, b, e, far, k, dt); else this.face(p, this.heading(p, want), 0, k, dt);
      this.steer(p, want, i);
      if (o.phase === 'count') return i;
      this.fight(o, p, b, e, far, i, k, dt);
      this.defend(o, p, b, far, i, k, dt);
      this.hook(p, b, far, i, k, dt);
      return i;
    }

    // Who to go after: whoever is close, sooner if in sight, and not somebody else every moment
    watch(o, p, k, dt) {
      this.lookT -= dt;
      if (this.foe && this.foe.dead) { this.foe = null; this.lookT = 0; }
      if (this.lookT <= 0) {
        this.lookT = rand(0.15, 0.25);
        const e = p.eyePos(), was = this.foe;
        let best = null, least = 1e9, seen = false;
        for (const b of o.enemies.map((q) => q.bot)) {
          if (b.dead || b.life < 0) continue;
          const d = Math.hypot(b.pos.x - e.x, b.pos.y - e.y, b.pos.z - e.z), s = W.canSee(e, b.eye()) || W.canSee(e, { x: b.pos.x, y: b.pos.y + 0.6, z: b.pos.z });
          const v = d + (s ? 0 : 30) - (b === was ? 8 : 0) - (b.open && d < 9 ? 10 : 0);
          if (v < least) { least = v; best = b; seen = s; }
        }
        this.foe = best;
        if (best !== was) this.seenT = 0;
        this.sees = seen;
      }
      this.seenT = this.sees ? this.seenT + dt : Math.max(0, this.seenT - dt * 2);
    }

    // The right thing in their hands. Returns whether they fight with a blade for now
    arms(p, gap, rise, i) {
      const blader = p.first === BLADE, held = p.weapon === BLADE, up = Math.abs(rise) > 2.5;
      const blade = blader ? !this.sees || (gap < (held ? 13 : 9) && !up) || (p.ammo <= 0 && gap < 20) : gap < (held ? 4.5 : 2.8) && !up;
      if (blade !== held && p.switchT <= 0 && !p.guarding) i.slot = (blade ? BLADE : GUN) === p.first ? 0 : 1;
      return blade;
    }

    // ---------- Feet ----------
    // Is there ground that way, and is it inside the map?
    safe(p, x, z, d) {
      const at = { x: p.pos.x + x * d, y: p.pos.y, z: p.pos.z + z * d };
      return !!W.groundBelow(at.x, at.y + 0.7, at.z, 4) && !W.outside(at);
    }

    // Which way to go, as a flat direction
    move(o, p, b, gap, rise, blade, i, k, dt) {
      const x = (b.pos.x - p.pos.x) / (gap || 1), z = (b.pos.z - p.pos.z) / (gap || 1), blader = p.first === BLADE;
      if (this.wildT > 0) { this.wildT -= dt; return this.wild; } // getting unstuck
      if ((this.sideT -= dt) <= 0) { this.sideT = rand(0.5, 1.5); this.side = -this.side; }
      const level = Math.abs(rise) < 1.6 && this.sees && !this.leap;
      const round = (toward) => { // sideways, and a little closer or further
        for (const s of [this.side, -this.side]) {
          const l = Math.hypot(1, toward), wx = (-z * s + x * toward) / l, wz = (x * s + z * toward) / l;
          if (this.safe(p, wx, wz, 1.3)) { if (s !== this.side) { this.side = s; this.sideT = rand(0.5, 1.2); } return { x: wx, z: wz }; }
        }
        return null;
      };
      let to = null;
      if (level && p.helpless && gap < 14) to = round(-1.5);
      else if (level && blade && gap < 7) to = gap < 2 ? round(0.1) : this.safe(p, x, z, 1.3) ? { x, z } : null;
      else if (this.sees && !blader && !blade && gap < k.far && !this.leap) to = round(gap < k.near ? -0.9 : gap > k.far * 0.8 ? 0.5 : 0);
      if (to) {
        this.way = null;
        if (p.grounded && chance(k.hop, dt)) i.jumpP = true;
        if (p.dashCharges >= 1 && p.grounded && chance(k.dash, dt) && this.safe(p, to.x, to.z, 5.5)) i.dashP = true;
        this.press(p, i, dt, to);
        return to;
      }
      return this.travel(o, p, b, i, dt);
    }

    // Follow the way there, over gaps and up and down floors
    travel(o, p, b, i, dt) {
      const k = this.skill, R = TV.Routes.here;
      if ((this.wayT -= dt) <= 0 && !this.leap) {
        this.wayT = rand(0.09, 0.14);
        if (b) this.goal = R.at(b.pos); else if (!(this.goal >= 0) || Math.hypot(R.x[this.goal] - p.pos.x, R.z[this.goal] - p.pos.z) < 4) this.goal = Math.floor(Math.random() * R.n); // nobody to be seen: wander
        this.way = this.goal >= 0 && this.goal < R.n ? R.next(p.pos, R.field(this.goal, o.time)) : null;
        if (this.way && this.way.leap && W.fatal && !p.grounded) this.way = null; // not from the air
        if (this.way && this.way.leap) this.leap = { ...this.way, t: 0, held: 0, x0: p.pos.x, z0: p.pos.z, dx: this.way.x - p.pos.x, dz: this.way.z - p.pos.z };
      }
      const w = this.leap || this.way;
      if (!w) return b ? { x: b.pos.x - p.pos.x, z: b.pos.z - p.pos.z } : null;
      const past = this.leap && Math.hypot(w.x - p.pos.x, w.z - p.pos.z) < 0.8 && p.pos.y > w.y + 1; // right above it, on a railing say: on over the edge
      const x = past ? w.dx : w.x - p.pos.x, z = past ? w.dz : w.z - p.pos.z, l = Math.hypot(x, z) || 1, to = { x: x / l, z: z / l };
      if (this.leap) { // up to the edge, over it, and on until they land
        const along = p.vel.x * to.x + p.vel.z * to.z, ax = p.vel.x - to.x * along, az = p.vel.z - to.z * along; // how fast that way, and what is left to the side
        this.leap.sure = !W.fatal || Math.hypot(ax, az) < 2.5 && (along > 6.5 || p.dashCharges >= 1);
        if (!this.leap.sure && !this.leap.up) { to.x = to.x * 5 - ax; to.z = to.z * 5 - az; }
        this.leap.t += dt; this.leap.held = p.grounded && Math.hypot(p.vel.x, p.vel.z) < 2 ? this.leap.held + dt : 0;
        if (this.leap.t > 1.2 && p.grounded && !this.leap.up) { R.avoid(this.leap.link); this.leap = null; this.wayT = 0; return to; }
        if (p.grounded && this.leap.up && this.leap.t > 0.25 || this.leap.t > 2.5) { if (Math.hypot(p.pos.x - this.leap.x0, p.pos.z - this.leap.z0) < 1) R.avoid(this.leap.link); this.leap = null; this.wayT = 0; }
        else if (p.grounded && !this.leap.up && this.leap.sure && (this.leap.held > 0.12 || !W.groundBelow(p.pos.x + to.x * 0.75, p.pos.y + 0.6, p.pos.z + to.z * 0.75, 1.5))) { i.jumpP = true; this.leap.up = true; this.leap.t = 0; }
        else if (!p.grounded) { this.leap.up = true; if (p.pos.y < w.y + (W.fatal ? 0.4 : -0.5) && p.vel.y < 0 && l > 1 && p.dashCharges >= 1) i.dashP = true; } // coming up short
        return to;
      }
      if (p.grounded && w.y > p.pos.y + 0.6 && l < 2.6) i.jumpP = true;
      const run = w.left > 10 && p.grounded && p.flatSpeed > 7;
      if (run && p.dashCharges >= 1 && chance(k.dash, dt) && this.safe(p, to.x, to.z, 5.5)) i.dashP = true;
      if (run && this.slideT <= 0 && chance(k.slide, dt)) this.slideT = rand(0.35, 0.7);
      if (this.slideT > 0) { this.slideT -= dt; i.slide = true; if (this.slideT <= 0 && p.grounded && this.safe(p, to.x, to.z, 5)) i.jumpP = true; }
      this.press(p, i, dt, to);
      return to;
    }

    // Where a fall kills they mind the edge: no dash, slide or hop that ends beside it, a step back when they get too close,
    // and back to the nearest floor when they are over it already. Returns which way to go
    mind(p, to, i) {
      if (p.grounded) this.floor = p.pos.y;
      if (!W.fatal || p.grapple || p.dashT > 0) return to;
      const v = p.vel, s = Math.hypot(v.x, v.z), depth = p.pos.y + 0.7 - W.deep;
      const on = (x, z) => !!W.groundBelow(p.pos.x + x, p.pos.y + 0.7, p.pos.z + z, depth), after = (t) => on(v.x * t, v.z * t);
      if (p.grounded) {
        const l = to ? Math.hypot(to.x, to.z) || 1 : 1, x = to ? to.x / l : 0, z = to ? to.z / l : 0;
        if (i.dashP && !(to && [1.5, 3, 4.5, 6, 7.5].every((d) => on(x * d, z * d)))) i.dashP = false;
        if (i.slide && ![0.2, 0.4, 0.6].every(after)) { i.slide = false; this.slideT = 0; }
        if (this.leap) { // over the edge only the way they mean to go
          if (this.leap.up || after(0.1) && (this.leap.sure || on(x * 0.8, z * 0.8))) return to;
          if (this.leap.sure && s > 2 && (v.x * x + v.z * z) / s > 0.85) { i.jumpP = true; this.leap.up = true; this.leap.t = 0; return to; }
          return s > 1 ? { x: -v.x, z: -v.z } : null;
        }
        if (i.jumpP && !after(0.74)) i.jumpP = false;
        if (s > 2 && !after(0.15)) { i.jumpP = false; return { x: -v.x, z: -v.z }; }
        return to && !on(x * 0.8, z * 0.8) ? null : to;
      }
      const up = p.pos.y - this.floor, t = up > -0.3 ? (v.y + Math.sqrt(Math.max(0, v.y * v.y + 2 * C.move.gravity * up))) / C.move.gravity : 0.1;
      if (this.leap) { // over floor again is over the gap, however far from the spot they meant
        if (after(t)) i.dashP = false;
        if (v.y <= 0 && on(0, 0)) this.leap = null;
        return to;
      }
      if (after(t)) return to;
      let best = null, least = 9;
      for (let a = 0; a < 12; a++) { const x = Math.cos(a * Math.PI / 6), z = Math.sin(a * Math.PI / 6); for (let d = 1; d < 7 && d - (x * v.x + z * v.z) * 0.08 < least; d += 1) if (on(x * d, z * d)) { least = d - (x * v.x + z * v.z) * 0.08; best = { x, z }; } }
      if (best && up < 0.4 && v.y < 0 && p.dashCharges >= 1) i.dashP = true;
      return best || to;
    }

    // ---------- The kraken, see kraken.js ----------
    // It has them: out with the blade, and cut
    struggle(p, i, k, dt) {
      this.heldT += dt; this.way = this.leap = null; this.wayT = 0;
      if (this.heldT < k.react + 0.2) return i;
      if (p.weapon !== BLADE) { if (p.switchT <= 0) i.slot = p.first === BLADE ? 0 : 1; } else if ((this.cutT -= dt) <= 0) { i.fireP = true; this.cutT = rand(k.cut[0], k.cut[1]) * 0.7; }
      return i;
    }
    // A ring round their feet. Whether they see to it in time is decided once for each. Returns which way to run, or null
    beware(o, p, i, k, dt) {
      const r = o.kraken.ringAt(p.pos, 0.7);
      if (!r) { if (this.ring && !o.kraken.rings.length) this.ring = ''; return null; }
      const id = `${r.n}.${r.kind}.${Math.round(r.x)}`;
      if (id !== this.ring) { this.ring = id; this.ringT = rand(k.lag[0], k.lag[1]); this.flees = Math.random() < k.flee; this.splits = r.kind === 'hurl' && Math.random() < k.split; }
      if ((this.ringT -= dt) > 0) return null;
      if (this.splits && p.weapon === BLADE && !p.helpless && p.fatigueT <= 0) { // turn to it, and parry as it lands
        if (r.left > 0.6) return null;
        p.yaw += clamp(near(Math.atan2(r.dir.x, r.dir.z) - p.yaw), -k.turn * dt * 1.5, k.turn * dt * 1.5); p.pitch *= 0.8;
        if (r.left < p.blade.window * 0.75 && p.parryCd <= 0) i.parryP = true;
        return { x: 0, z: 0 };
      }
      if (!this.flees) return null;
      let x = p.pos.x - r.x, z = p.pos.z - r.z, l = Math.hypot(x, z);
      if (l < 0.5) { x = Math.sin(p.yaw + this.side * 1.57); z = Math.cos(p.yaw + this.side * 1.57); l = 1; }
      for (const a of [0, 0.7, -0.7, 1.4, -1.4, 2.4, -2.4]) { // straight out, or as near to that as there is room
        const c = Math.cos(a), s = Math.sin(a), to = { x: (x * c - z * s) / l, z: (x * s + z * c) / l }, e = { x: p.pos.x, y: p.pos.y + 0.7, z: p.pos.z };
        if (!this.safe(p, to.x, to.z, 2) || W.raycast(e, { x: to.x, y: 0, z: to.z }, 2)) continue;
        this.way = this.leap = null; this.wayT = 0;
        if (p.grounded && p.dashCharges >= 1 && r.left < 0.55 && r.r - l > 1 && Math.random() < k.dash) i.dashP = true;
        this.face(p, Math.atan2(-to.x, -to.z), 0, k, dt);
        return to;
      }
      return null;
    }

    // An arm is after them. They notice sooner or later, and then stand and fight it, or run from it, or neither. Returns which way to go, or null
    shun(o, p, i, k, dt) {
      const c = o.kraken.hunter;
      if (!c) return null;
      const id = `${c.a.n}.${c.arm.i}.${c.arm.seen.toFixed(1)}`;
      if (id !== this.hunt) { this.hunt = id; this.ringT = rand(k.lag[0], k.lag[1]); this.fights = Math.random() < k.fight; this.flees = !this.fights && Math.random() < k.flee; this.tapT = this.cutT = 0; }
      if ((this.ringT -= dt) > 0 || !(this.flees || this.fights)) return null;
      const b = c.arm.b, l = Math.hypot(b.x - p.pos.x, b.z - p.pos.z) || 1, sea = b.inland ? { x: (b.x - p.pos.x) / l, z: (b.z - p.pos.z) / l } : W.maps[W.map].kraken.seaward(p.pos.x, p.pos.z); // where it comes from
      this.way = this.leap = null; this.wayT = 0;
      if (this.fights) {
        const slash = p.weapon === BLADE, e = p.eyePos(), q = slash ? c.arm.q : o.kraken.thick(c), x = q.x - e.x, y = q.y - e.y, z = q.z - e.z, yaw = Math.atan2(-x, -z), pitch = Math.atan2(y, Math.hypot(x, z));
        this.face(p, yaw, pitch, k, dt);
        const on = Math.hypot(near(yaw - p.yaw), pitch - p.pitch) < (slash ? 0.3 : 0.06);
        if (slash) { if (on && c.far < p.blade.range + 1.2 && (this.cutT -= dt) <= 0) { i.fireP = true; this.cutT = rand(k.cut[0], k.cut[1]); } }
        else if (p.ammo <= 0 || c.far < 8 && c.arm.hp > 30) { if (p.switchT <= 0) i.slot = p.first === BLADE ? 0 : 1; }
        else if (on && W.canSee(e, q)) { if (!p.gun.tap) i.fire = true; else if ((this.tapT -= dt) <= 0) { i.fireP = true; this.tapT = p.gun.interval + rand(k.tap[0], k.tap[1]); } }
        const s = Math.sin(o.time * 4.5 + c.arm.seen) > 0 ? 1 : -1, to = { x: -sea.z * s, z: sea.x * s }; // from side to side
        return (!slash || c.far > 7) && this.safe(p, to.x, to.z, 1.5) ? to : { x: 0, z: 0 };
      }
      this.face(p, Math.atan2(sea.x, sea.z), 0, k, dt);
      for (const a of [0, 0.8, -0.8, 1.5, -1.5]) {
        const u = Math.cos(a), v = Math.sin(a), to = { x: -sea.x * u + sea.z * v, z: -sea.x * v - sea.z * u };
        if (!this.safe(p, to.x, to.z, 2) || W.raycast({ x: p.pos.x, y: p.pos.y + 0.7, z: p.pos.z }, { x: to.x, y: 0, z: to.z }, 2)) continue;
        if (p.grounded && p.dashCharges >= 1 && c.far < 6 && Math.random() < k.dash * dt * 4) i.dashP = true;
        return to;
      }
      return { x: 0, z: 0 };
    }

    // Against a wall and getting nowhere: hop, then try somewhere else for a moment
    press(p, i, dt, to) {
      this.stuckT = to && !p.grapple && !p.helpless && Math.hypot(p.vel.x, p.vel.z) < 2 ? this.stuckT + dt : 0;
      if (this.stuckT > 0.25 && p.grounded) i.jumpP = true;
      if (this.stuckT > 0.8) {
        this.stuckT = 0; this.wildT = rand(0.3, 0.6);
        const a = Math.random() * 6.28, x = Math.cos(a), z = Math.sin(a);
        this.wild = this.safe(p, x, z, 2.5) ? { x, z } : null;
      }
    }

    // From a direction to the keys for it, whichever way they are looking
    steer(p, to, i) {
      if (!to) return;
      const l = Math.hypot(to.x, to.z) || 1, sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
      i.f = (-sn * to.x - cs * to.z) / l; i.s = (cs * to.x - sn * to.z) / l;
    }
    heading(p, to = this.way && { x: this.way.x - p.pos.x, z: this.way.z - p.pos.z }) { return to && Math.hypot(to.x, to.z) > 0.2 ? Math.atan2(-to.x, -to.z) : p.yaw; }

    // ---------- Eyes and hands ----------
    face(p, yaw, pitch, k, dt) {
      const f = 1 - Math.exp(-k.track * dt), most = k.turn * dt;
      p.yaw += clamp(near(yaw - p.yaw) * f, -most, most);
      p.pitch = clamp(p.pitch + clamp((pitch - p.pitch) * f, -most, most), -1.5, 1.5);
    }

    aim(p, b, e, far, k, dt) {
      const deg = Math.PI / 180;
      if ((this.offT -= dt) <= 0) { this.offT = rand(0.18, 0.45); this.offTo = { x: bell() * k.miss * deg, y: bell() * k.miss * 0.6 * deg }; }
      const s = 1 - Math.exp(-9 * dt), wide = 1 + 1.5 * Math.max(0, 1 - this.seenT / 0.8); // worse in the first moment
      this.off.x += (this.offTo.x * wide - this.off.x) * s; this.off.y += (this.offTo.y * wide - this.off.y) * s;
      const ahead = (p.weapon === GUN ? far / this.o.bulletSpeed * k.lead : 0) + k.lead / k.track;
      const x = b.pos.x + b.vel.x * ahead - e.x, z = b.pos.z + b.vel.z * ahead - e.z;
      const y = b.pos.y + b.h * (this.high && p.weapon === GUN ? 0.92 : 0.62) + clamp(b.vel.y, -12, 12) * ahead * 0.6 - e.y;
      const back = p.weapon === GUN ? k.recoil : 0; // pulling down against the recoil
      this.face(p, Math.atan2(-x, -z) + this.off.x - p.aim.x * back, Math.atan2(y, Math.hypot(x, z)) + this.off.y - p.aim.y * back, k, dt);
    }

    fight(o, p, b, e, far, i, k, dt) {
      this.restT -= dt; this.tapT -= dt; this.cutT -= dt;
      if (!this.sees || this.seenT < k.react || p.guarding || p.helpless || p.switchT > 0) return;
      const l = p.look(), x = b.pos.x - e.x, y = b.pos.y + 1.1 - e.y, z = b.pos.z - e.z, d = Math.hypot(x, y, z) || 1, on = (x * l.x + y * l.y + z * l.z) / d;
      if (p.weapon === BLADE) {
        const S = p.blade, reach = b.open ? S.reach : S.range + 0.4;
        if (d > reach || on < 0.75 || this.cutT > 0) return;
        if (b.parryAge < b.blade.window && !b.open && Math.random() < k.wary) { this.cutT = 0.12; return; } // their guard is up: wait for it
        i.fireP = true; this.cutT = rand(k.cut[0], k.cut[1]);
        return;
      }
      if (this.restT > 0) return;
      if (on < Math.cos(Math.min(0.5, 0.9 / d + 0.05))) return;
      if (p.gun.tap) { if (this.tapT > 0) return; this.tapT = p.gun.interval + rand(k.tap[0], k.tap[1]); i.fireP = true; this.shots++; } else { i.fire = true; if (p.fireCd <= 0) this.shots++; }
      if (this.shots >= k.burst) { this.shots = 0; this.restT = rand(k.rest[0], k.rest[1]); this.high = Math.random() < k.head; }
    }

    // Parries. Whether they get one is decided once for each attack, and then it still has to be timed
    defend(o, p, b, far, i, k, dt) {
      this.shotT -= dt;
      const c = p.chest(), can = p.parryCd <= 0 && !p.helpless && !p.finish && p.fatigueT <= 0 && !(p.tiring && Math.random() < 0.9);
      let coming = null;
      for (const q of o.bullets.list) {
        if (q.owner !== 'bot' || q.dead) continue;
        const x = c.x - q.pos.x, y = c.y - q.pos.y, z = c.z - q.pos.z, along = x * q.dir.x + y * q.dir.y + z * q.dir.z;
        if (along < 0 || along / q.speed > 0.1 || Math.hypot(x - q.dir.x * along, y - q.dir.y * along, z - q.dir.z * along) > 1) continue;
        coming = q; break;
      }
      if (coming) {
        if (this.shotT <= 0) this.turns = Math.random() < k.parry;
        this.shotT = 0.6;
        if (this.turns && can && p.faces(coming.dir)) { i.parryP = true; i.fire = i.fireP = false; this.turns = false; }
      }
      const age = b.slash < 2 && b.weapon === BLADE ? b.slashAge : 9;
      if (age < this.wasSlash - 0.02 && age < 0.1 && far < b.blade.range + 1.2 && Math.random() < k.turnBlade) this.guardIn = rand(0, k.slow);
      this.wasSlash = age;
      if (this.guardIn >= 0 && (this.guardIn -= dt) < 0 && can) { i.parryP = true; i.fire = i.fireP = false; }
    }

    // The grapple, thrown at whoever they are after
    hook(p, b, far, i, k, dt) {
      if (this.hooking) {
        this.hookT += dt;
        if (!p.grapple || far < 5 || this.hookT > 1.4) this.hooking = false; else i.grapple = true;
        return;
      }
      const l = p.look(), e = p.eyePos(), on = ((b.pos.x - e.x) * l.x + (b.pos.y + 1.1 - e.y) * l.y + (b.pos.z - e.z) * l.z) / (far || 1);
      if (!this.sees || p.first !== BLADE || far < 11 || far > 42 || on < 0.995 || p.grapple || p.grappleCd > 0 || p.helpless || !chance(k.hook, dt)) return;
      i.grappleP = i.grapple = true; this.hooking = true; this.hookT = 0;
    }
  }

  // ---------- All of them ----------
  class Crowd {
    // o: the host's match
    constructor(o) { this.o = o; this.bots = []; this.post = []; this.n = 0; }

    // Two ends of a connection within this page. What goes in at one end comes out at the other a step later
    wire() {
      const { post } = this;
      const end = () => ({ open: true, heard: {}, on(name, f) { this.heard[name] = f; }, send(m) { post.push([this.far, m]); }, close() { if (!this.open) return; this.open = this.far.open = false; for (const e of [this, this.far]) if (e.heard.close) e.heard.close(); } });
      const a = end(), b = end();
      a.far = b; b.far = a; a.bot = true;
      return [a, b];
    }

    add() {
      const taken = new Set([...this.o.people.values()].map((p) => p.name).concat(this.bots.map((b) => b.name)));
      const L = TV.Looks, kits = Object.keys(L.KITS).filter((k) => !L.LOCKED[k]), used = this.bots.map((b) => b.kit).concat([...this.o.people.values()].map((p) => L.closest(p.look))), fresh = kits.filter((k) => !used.includes(k));
      const kit = any(fresh.length ? fresh : kits), { build, tone } = L.KITS[kit];
      const look = { ...L.wear(L.clean({ build, tone }), kit), edge: any(Object.keys(L.EDGES)), gun: any(Object.keys(C.guns)) };
      const bot = new Bot(this, any(B.names.filter((q) => !taken.has(q))), look), [mine, theirs] = this.wire();
      bot.kit = kit; this.bots.push(bot);
      this.o.room.accept(theirs);
      const link = new TV.Net.Link(mine);
      link.onClose = () => this.gone(bot);
      link.onMessage = (m) => {
        if (m.k !== 'welcome') { this.gone(bot); return; }
        const room = new TV.Net.Room(false);
        room.use(link, m.you);
        bot.id = m.you;
        bot.o = new TV.Online({ mode: this.o.kind, map: 'random', name: bot.name, look, comp: this.o.comp }, room, { ...m, map: W.map });
        room.onClose = () => this.gone(bot);
      };
      link.event({ k: 'hi', v: TV.Online.VERSION, mode: '', name: bot.name, look, ai: AI });
    }
    gone(bot) { if (bot.o) bot.o.lost = 'quit'; this.bots = this.bots.filter((b) => b !== bot); }

    // One of them leaves, so that a person can have the place. False if there is none
    spare() {
      const bot = [...this.bots].reverse().find((b) => b.id);
      if (!bot) return false;
      this.gone(bot); this.o.room.drop(bot.id);
      return true;
    }
    // Send away as many as it takes to have this many in the match at most
    trim(most) { while (this.o.people.size > most && this.spare()); }

    tick(dt) {
      const { o } = this;
      if (!o.fill) this.trim(0); else for (let n = o.people.size + this.bots.filter((b) => !b.id).length; n < o.seats; n++) this.add();
      if (o.people.size > o.seats) this.spare(); // a person came in, and one of them makes room
      for (const [to, m] of this.post.splice(0)) {
        if (!to.open || !to.heard.data) continue;
        if (to.bot) quietly(() => to.heard.data(m)); else to.heard.data(m);
      }
      // They take turns, each a longer step now and then, which is a lot less work
      this.n++;
      this.bots.forEach((b, i) => { if ((this.n + i) % B.every === 0) quietly(() => b.step(dt * B.every)); });
    }
  }

  TV.Crowd = Crowd;
  Crowd.AI = AI;
})();

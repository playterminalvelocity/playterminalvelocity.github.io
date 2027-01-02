// Player movement and weapons. Driven only by an input object and a timestep.
(() => {
  const C = TV.C, W = TV.World, M = C.move, WR = C.wallRun, P = C.parry, F = C.finisher, K = C.clash, I = C.instability, E = C.emote;
  const GUN = 0, BLADE = 1;
  // What speed is worth: 1 when slow, up to speedDamage.max
  const force = (speed) => { const s = C.speedDamage; return 1 + TV.clamp((speed - s.from) / (s.to - s.from), 0, 1) * (s.max - 1); };

  class Player {
    constructor(look = {}, spawn = W.spawns[0]) {
      this.loadout = TV.Looks.loadoutOf(look);
      this.wish = null; this.mags = {}; // the loadout to change to once your hands are free, and what you left in the guns you put away
      this.pos = { x: spawn.x, y: spawn.y, z: spawn.z };
      this.prev = { ...this.pos };
      this.vel = { x: 0, y: 0, z: 0 };
      this.hw = 0.4; this.h = M.standH;
      this.yaw = spawn.yaw || 0; this.pitch = 0;
      this.eye = M.eyeStand; this.prevEye = this.eye;
      this.hp = C.player.hp;
      this.dead = false;
      this.grounded = false; this.hitWall = null;
      this.coyote = 0; this.jumpBuf = 0; this.wall = { x: 0, z: 0, t: 0 };
      this.wallRun = null; this.wallRunCd = 0;
      this.crouched = false; this.sliding = false; this.slideCd = 0;
      this.dashT = 0; this.dashDir = { x: 0, z: 0 }; this.dashFrom = 0;
      this.dashCharges = C.dash.charges; this.dashRe = 0;
      this.grapple = null; this.grappleCd = 0; this.swungT = 9; // time since the grapple let go
      this.weapon = this.first; this.switchT = 0;
      this.ammo = this.gun.mag; this.fireCd = 0; this.reloadT = 0; this.shotBuf = 0;
      this.spray = 0; this.side = 1;    // shots in a row, and the side this spray swings to first
      this.aim = { x: 0, y: 0 };        // where recoil sends the bullets, off from where you point, in radians
      this.climb = { x: 0, y: 0 };      // and how far it has moved the camera
      this.unsteady = 0;                // 1 in the air
      this.slash = 0; this.slashStep = 0; this.slashAge = 9; this.slashCd = 0; this.slashBuf = 0; this.comboT = 0; this.struck = true;
      this.swungAge = 9; // since the last slash began. slashAge forgets when you switch weapons
      this.parryAge = 9; this.parryT = 0; this.parryCd = 0; this.guardEnd = 0;
      this.turn = 0; this.turnAge = 9; this.turns = 0; // the last bullet turned: with which of the three moves, how long ago, and how many moves this press has had. Only for looks, see render.js
      this.finish = null; this.safeT = 0; // finisher in progress, and the protection it gives
      this.instability = 0;               // 0 to 1, see config.js
      this.wasted = 0; this.caught = true; // parries in a row that caught nothing, and whether the latest one did
      this.fatigueT = 0;                  // can't parry
      this.stunT = -9;                    // destabilized: can't attack or parry
      this.reelT = -9;                    // staggered, because somebody parried your slash: the same, but short
      this.clashAge = 9;                  // since something threw your blade back
      this.held = null; this.flung = 0;   // the arm of the kraken that has you, and for how long you still fly after it threw you. See kraken.js
      this.emote = null;                  // dancing: { id, t: for how long, out: how long the camera has been out, yaw: which way your body faces, from, to: how far round you the camera goes by itself, held: until the mouse turned it }
      this.emoteBuf = 0; this.wanted = ''; this.spin = 0; // the key was pressed a moment ago, for which dance, and how far your body still has to turn to where you look, after one
    }

    get first() { return this.loadout.first === 'gun' ? GUN : BLADE; }
    get gun() { return C.guns[this.loadout.gun]; }
    get blade() { return C.blades[this.loadout.blade]; }

    get speed() { return Math.hypot(this.vel.x, this.vel.y, this.vel.z); }
    get flatSpeed() { return Math.hypot(this.vel.x, this.vel.z); }
    get mult() { return force(this.speed); }
    get force() { return this.mult * this.blade.weight; } // in a clash
    // While the parry window is open you can't attack. The pose itself lingers a little longer.
    get guarding() { return this.parryT > 0; }
    // The middle of the screen
    get viewYaw() { return this.yaw + this.climb.x; }
    get viewPitch() { return TV.clamp(this.pitch + this.climb.y, -1.55, 1.55); }
    // Which way the others see you facing
    get bodyYaw() { return this.emote ? this.emote.yaw : this.viewYaw + this.spin; }
    look() { return this.along(this.viewYaw, this.viewPitch); }
    along(yaw, pitch) {
      const c = Math.cos(pitch);
      return { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c };
    }
    eyePos() { return { x: this.pos.x, y: this.pos.y + this.eye, z: this.pos.z }; }
    chest() { return { x: this.pos.x, y: this.pos.y + this.h * 0.65, z: this.pos.z }; }

    accelerate(wish, target, accel, dt) {
      const add = target - (this.vel.x * wish.x + this.vel.z * wish.z);
      if (add <= 0) return;
      const a = Math.min(accel * target * dt, add);
      this.vel.x += wish.x * a;
      this.vel.z += wish.z * a;
    }

    scaleFlat(to) {
      const s = this.flatSpeed;
      if (s > 0.0001) { this.vel.x *= to / s; this.vel.z *= to / s; }
    }

    tick(input, dt, game) {
      this.prev = { ...this.pos };
      this.prevEye = this.eye;
      const v = this.vel;
      if (this.held) input = { ...input, f: 0, s: 0, jump: false, jumpP: false, slide: false, dashP: false, grapple: false, grappleP: false, emoteP: '' }; // your hands are all you have
      if (this.flung > 0) this.flung = this.grounded ? 0 : this.flung - dt;

      this.coyote -= dt; this.jumpBuf -= dt; this.wall.t -= dt; this.slideCd -= dt; this.grappleCd -= dt; this.wallRunCd -= dt;
      this.swungT += dt; this.safeT -= dt;
      this.updateBalance(input, dt);
      if (this.grounded) this.coyote = M.coyote;
      this.updateEmote(input, dt);
      if (input.jumpP) this.jumpBuf = M.jumpBuffer;
      if (this.dashCharges < C.dash.charges) {
        this.dashRe += dt;
        if (this.dashRe >= C.dash.recharge) { this.dashRe = 0; this.dashCharges++; TV.emit('dashReady'); }
      }

      const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw);
      const wish = { x: -sn * input.f + cs * input.s, z: -cs * input.f - sn * input.s };
      const wl = Math.hypot(wish.x, wish.z);
      if (wl > 0) { wish.x /= wl; wish.z /= wl; }

      this.updateWeapon(input, dt);
      this.updateCrouch(input);
      this.updateDash(input, wish, wl);
      this.updateWallRun(input, dt);
      this.updateJump(input);
      this.updateGrapple(input, dt, game);

      if (this.held) { /* it moves you */ } else if (this.finish) {
        this.rushToFinish(dt);
      } else if (this.dashT > 0) {
        v.x = this.dashDir.x * C.dash.speed; v.z = this.dashDir.z * C.dash.speed; v.y = 0;
        this.dashT -= dt;
        if (this.dashT <= 0) this.scaleFlat(Math.max(C.dash.exitMin, this.dashFrom + C.dash.exitBonus));
      } else if (this.wallRun) {
        this.runAlongWall(input, dt);
      } else {
        if (this.grounded) {
          const fr = this.sliding ? C.slide.friction * (W.icy(this.pos) ? C.slide.ice : 1) : M.friction;
          const sp = this.flatSpeed;
          this.scaleFlat(Math.max(0, sp - Math.max(sp, 3) * fr * dt));
          if (this.sliding && this.onLand) { // downhill a slide gathers speed, uphill it loses it
            const g = W.slope(this.pos.x, this.pos.z), k = M.gravity * C.slide.downhill / (1 + g.x * g.x + g.z * g.z) * dt;
            v.x -= g.x * k; v.z -= g.z * k;
          }
          if (wl > 0) {
            if (this.sliding) {
              const keep = this.flatSpeed;
              this.accelerate(wish, M.runSpeed, 1.6, dt);
              if (this.flatSpeed > keep) this.scaleFlat(keep); // steer only
            } else this.accelerate(wish, this.crouched ? M.crouchSpeed : M.runSpeed, M.groundAccel, dt);
          }
        } else if (wl > 0) {
          const before = this.flatSpeed;
          this.accelerate(wish, M.runSpeed, M.airAccel, dt);
          if (this.flatSpeed > before && this.flatSpeed > M.airGainCap) {
            this.scaleFlat(Math.max(M.airGainCap, before + M.airGain * dt));
          }
        }
        v.y -= (this.grapple ? C.grapple.gravity : M.gravity) * dt;
        const s = this.flatSpeed;
        if (s > M.softCap) this.scaleFlat(s - (s - M.softCap) * M.softDrag * dt);
      }

      const falling = v.y, wasGrounded = this.coyote >= M.coyote;
      if (!this.held) W.move(this, dt);
      if (this.grounded && !wasGrounded && falling < -7) TV.emit('land', { force: -falling });
      if (this.hitWall) this.wall = { ...this.hitWall, t: M.wallGrace };

      const eyeTo = this.crouched ? M.eyeCrouch : M.eyeStand;
      this.eye += (eyeTo - this.eye) * Math.min(1, dt * 16);

      this.updateParry(input, dt);
      this.updateGun(input, dt, game);
      this.updateBlade(input, dt, game);
      if (this.pos.y < W.low) game.playerFell();
    }

    // ---------- Movement ----------

    updateCrouch(input) {
      const room = () => !W.overlap(this.pos.x, this.pos.y, this.pos.z, this.hw, M.standH);
      if (input.slide) this.crouched = true;
      else if (this.crouched && room()) this.crouched = false;
      this.h = this.crouched ? M.crouchH : M.standH;

      const was = this.sliding;
      this.sliding = this.crouched && this.grounded && this.flatSpeed > C.slide.minSpeed;
      if (this.sliding && !was) {
        if (this.slideCd <= 0 && this.flatSpeed < C.slide.boostMax) {
          this.scaleFlat(Math.min(C.slide.boostMax, this.flatSpeed + C.slide.boost));
          this.slideCd = C.slide.boostCd;
        }
        TV.emit('slide');
      }
    }

    updateDash(input, wish, wl) {
      if (!input.dashP || this.dashCharges < 1 || this.dashT > 0 || this.finish || this.stunT > I.broken - I.reel || this.reelT > P.stagger - I.reel) return;
      this.dashDir = wl > 0 ? { ...wish } : { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
      this.dashFrom = this.flatSpeed;
      this.dashT = C.dash.time;
      this.dashCharges--;
      this.endGrapple(false);
      this.endWallRun();
      TV.emit('dash');
    }

    // Is there a wall on the side that faces direction n (the wall's outward normal)?
    wallAt(nx, nz) {
      return !!W.overlap(this.pos.x - nx * 0.25, this.pos.y + 0.4, this.pos.z - nz * 0.25, this.hw, 1.0);
    }

    updateWallRun(input, dt) {
      const v = this.vel, r = this.wallRun;
      if (r) {
        r.t += dt;
        if (!input.jump) { // letting go of Space kicks you off the wall
          this.endWallRun();
          v.y = WR.jumpUp;
          v.x += r.nx * WR.jumpOut; v.z += r.nz * WR.jumpOut;
          TV.emit('jump', { wall: true });
        } else if (this.grounded || this.grapple || r.t > WR.maxTime || !this.wallAt(r.nx, r.nz)) {
          this.endWallRun();
        }
        return;
      }
      if (this.grounded || !input.jump || this.wallRunCd > 0 || this.dashT > 0 || this.grapple) return;
      for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!this.wallAt(nx, nz)) continue;
        const into = v.x * nx + v.z * nz; // negative means moving toward the wall
        const ax = v.x - nx * into, az = v.z - nz * into, along = Math.hypot(ax, az);
        if (along < WR.minSpeed || into > 2) continue;
        this.wallRun = { nx, nz, dx: ax / along, dz: az / along, t: 0 };
        v.y = Math.max(v.y, WR.lift);
        this.jumpBuf = 0;
        TV.emit('wallrun');
        return;
      }
    }

    runAlongWall(input, dt) {
      const r = this.wallRun, v = this.vel;
      let s = Math.max(v.x * r.dx + v.z * r.dz, 0);
      if (s < WR.maxSpeed) s = Math.min(WR.maxSpeed, s + WR.accel * dt * Math.max(0.3, input.f));
      if (s < 4) { this.endWallRun(); return; }
      v.x = r.dx * s - r.nx * WR.stick;
      v.z = r.dz * s - r.nz * WR.stick;
      v.y = Math.max(-3, v.y - WR.gravity * dt);
    }

    endWallRun() {
      if (!this.wallRun) return;
      this.wallRun = null;
      this.wallRunCd = WR.cooldown;
    }

    updateJump() {
      if (this.jumpBuf <= 0 || this.wallRun) return;
      const v = this.vel;
      const endDash = () => {
        if (this.dashT > 0) { this.dashT = 0; this.scaleFlat(Math.max(C.dash.exitMin, this.dashFrom + C.dash.exitBonus)); }
      };
      if (this.grounded || this.coyote > 0) {
        endDash();
        v.y = M.jump;
        if (this.sliding) this.scaleFlat(this.flatSpeed + C.slide.jumpBonus);
        this.grounded = false; this.sliding = false;
        this.coyote = 0; this.jumpBuf = 0;
        TV.emit('jump');
      } else if (this.wall.t > 0) { // too slow to wall run: a plain kick off the wall
        endDash();
        v.y = M.wallJumpUp;
        v.x += this.wall.x * M.wallJumpOut;
        v.z += this.wall.z * M.wallJumpOut;
        this.wall.t = 0; this.jumpBuf = 0;
        TV.emit('jump', { wall: true });
      }
    }

    // What the grapple would hit right now: a surface, a tree or a bot.
    grappleTarget(game) {
      const o = this.eyePos(), d = this.look();
      const hit = W.reach(o, d, C.grapple.range);
      let best = hit ? hit.t : C.grapple.range, bot = null;
      for (const b of game.bots) {
        const t = W.rayBox(o, d, W.entityBox(b), best, 0.35);
        if (t >= 0 && t < best) { best = t; bot = b; }
      }
      if (bot) return { x: o.x + d.x * best, y: o.y + d.y * best, z: o.z + d.z * best, bot };
      return hit && { x: hit.x, y: hit.y, z: hit.z, bot };
    }

    updateGrapple(input, dt, game) {
      if (input.grappleP && !this.grapple && this.grappleCd <= 0) {
        const t = this.grappleTarget(game);
        if (t) {
          const e = this.eyePos();
          this.grapple = { ...t, t: 0, len: Math.hypot(t.x - e.x, t.y - e.y, t.z - e.z) };
          this.dashT = 0;
          this.endWallRun();
          TV.emit('grapple');
        } else TV.emit('grappleMiss');
      }
      const g = this.grapple;
      if (!g) return;
      if (g.bot) {
        if (g.bot.dead) return this.endGrapple(true);
        g.x = g.bot.pos.x; g.y = g.bot.pos.y + 1.2; g.z = g.bot.pos.z;
      }
      g.t += dt;
      const e = this.eyePos(), v = this.vel;
      const dx = g.x - e.x, dy = g.y - e.y, dz = g.z - e.z, dist = Math.hypot(dx, dy, dz);
      if (!input.grapple || dist < C.grapple.detach || g.t > C.grapple.maxTime) return this.endGrapple(true);
      const nx = dx / dist, ny = dy / dist, nz = dz / dist, a = C.grapple.pull * dt;
      v.x += nx * a; v.y += ny * a; v.z += nz * a;
      // Flying past the anchor lets go, so you keep the momentum
      if (g.t > 0.15 && dist < 9 && v.x * nx + v.y * ny + v.z * nz < 0) return this.endGrapple(true);
      if (dist > g.len) { // rope is taut: cancel movement away from the anchor
        const out = v.x * nx + v.y * ny + v.z * nz;
        if (out < 0) { v.x -= nx * out; v.y -= ny * out; v.z -= nz * out; }
      }
      g.len = Math.min(g.len, dist);
      const s = this.speed;
      if (s > C.grapple.maxSpeed) { const k = C.grapple.maxSpeed / s; v.x *= k; v.y *= k; v.z *= k; }
    }

    endGrapple(boost) {
      if (!this.grapple) return;
      this.grapple = null;
      this.swungT = 0;
      this.grappleCd = C.grapple.cooldown;
      if (boost) this.vel.y += C.grapple.releaseUp;
    }

    // ---------- Instability ----------

    updateBalance(input, dt) {
      const tired = this.fatigueT > 0, stunned = this.stunT > 0;
      this.fatigueT -= dt; this.stunT -= dt; this.reelT -= dt; this.clashAge += dt;
      this.instability = Math.max(0, this.instability - I.drain * dt);
      if (!this.instability) this.wasted = 0;
      if (stunned && this.stunT <= 0) TV.emit('steadied');
      else if (tired && this.fatigueT <= 0) TV.emit('rested');
      if (this.helpless && input.fireP || (this.helpless || this.fatigueT > 0) && input.parryP) TV.emit('refused');
    }

    // Staggered or destabilized: no attacking or parrying. loose: how much longer, or how long ago that was, below zero
    get loose() { return Math.max(this.stunT, this.reelT); }
    get helpless() { return this.loose > 0; }

    // What the next parry costs if it catches nothing, and whether there is no room for that
    get missCost() { return I.miss * (1 + I.rise * this.wasted); }
    get tiring() { return this.instability + this.missCost > 1; }

    // The guard came down without catching anything
    waste() {
      const cost = this.missCost;
      this.wasted++;
      if (this.instability + cost <= 1) { this.instability += cost; TV.emit('wasted', { v: this.instability }); return; }
      this.instability = 1; this.fatigueT = I.fatigue;
      TV.emit('fatigued');
    }

    // Takes some of it off
    steady(by) { this.instability = Math.max(0, this.instability - by); }

    // An elimination, or the worst is over: steady again, and free to attack and parry
    recover() {
      const had = this.stunT > 0 || this.fatigueT > 0 ? 1 : this.instability;
      this.calm();
      if (had > 0.02) TV.emit('recovered', { had });
    }
    calm() { this.instability = this.wasted = 0; this.fatigueT = Math.min(this.fatigueT, 0); this.stunT = Math.min(this.stunT, 0); this.reelT = Math.min(this.reelT, 0); }

    // Blades met. theirs: what their speed and their blade are worth, (x, z): the way from them to you. The slower one is shaken more, and with no
    // room left, or no strength to hold on, you are destabilized
    clash(theirs, x, z) {
      const shaken = TV.clamp(I.clash[1] * theirs / this.force, I.clash[0], I.clash[2]);
      this.knock(x, z, K.push, K.up);
      if (this.clashAge < K.same) return; // the same slash met a second blade
      this.struck = true; this.comboT = 0; this.slashBuf = 0; this.slashCd = Math.max(0, this.slashCd) + K.rest;
      this.clashAge = 0;
      if (this.fatigueT > 0 || this.instability >= I.brink) this.destabilize();
      else this.instability = Math.min(1, this.instability + shaken);
    }

    destabilize() {
      this.calm();
      this.stunT = I.broken; this.drop();
      TV.emit('destabilized');
    }

    // Somebody parried your slash. The bar stays as it is
    stagger() {
      this.reelT = P.stagger; this.clashAge = 0; this.drop();
      TV.emit('parriedBack');
    }

    // Whatever you were doing ends here
    drop() {
      this.endEmote();
      this.parryT = 0; this.caught = true; this.guardEnd = Math.min(this.guardEnd, this.parryAge);
      this.finish = null; this.safeT = 0; this.slashBuf = 0; this.struck = true;
    }

    // Thrown along (x, z), whatever you were doing. Speed across that line stays
    knock(x, z, by, up) {
      const v = this.vel, now = v.x * x + v.z * z;
      if (now < by) { v.x += x * (by - now); v.z += z * (by - now); }
      v.y = Math.max(v.y, up);
      this.grounded = false; this.coyote = 0;
      this.dashT = 0; this.endWallRun();
      if (this.grapple && this.grapple.bot) this.endGrapple(false);
    }

    // ---------- The kraken ----------
    // An arm has you, and decides where you are from now on. You can still look round, shoot, slash and parry
    seize(arm) { this.drop(); this.endGrapple(false); this.endWallRun(); this.dashT = 0; this.held = arm; this.flung = 0; this.grounded = false; this.coyote = 0; }
    // It lets go, or throws you. flung: how long the Vigil look the other way
    release(x, y, z, flung) { this.held = null; this.flung = flung; this.vel.x = x; this.vel.y = y; this.vel.z = z; this.grounded = false; this.coyote = 0; }

    // ---------- Emotes ----------
    // One comes from the wheel, see wheel.js, and another goes straight over to that one. 'stop' ends it, and so does anything else you do,
    // and so does anything done to you. You have to stand still, with nothing in progress. If you are still running, it waits a moment
    // for you to stop
    updateEmote(input, dt) {
      const e = this.emote, acts = ['f', 's', 'jump', 'jumpP', 'slide', 'dashP', 'grapple', 'grappleP', 'fire', 'fireP', 'parryP', 'reloadP', 'cycle'].some((k) => input[k]) || input.slot >= 0 || !!this.wish;
      const able = this.coyote > 0 && !this.crouched && !this.helpless && !this.finish && !this.grapple && this.dashT <= 0;
      this.emoteBuf -= dt; this.spin *= Math.exp(-dt * 18);
      if (e) {
        e.t += dt; e.out += dt; this.switchT = C.weapons.switch; // both hands are empty, and your weapon comes up again afterwards
        if (!acts && able && input.emoteP !== 'stop') {
          if (input.emoteP && input.emoteP !== e.id) { e.id = input.emoteP; e.t = 0; TV.emit('emote', { id: e.id }); }
          return;
        }
        this.endEmote();
        if (input.fireP) this.slashBuf = this.shotBuf = C.weapons.switch + 0.06; // that click still counts
        return;
      }
      if (input.emoteP && input.emoteP !== 'stop') { this.emoteBuf = E.wait; this.wanted = input.emoteP; }
      if (this.emoteBuf <= 0 || acts || !able || this.flatSpeed > E.speed || this.guarding || this.slashAge < 0.3) return;
      this.emoteBuf = 0; this.reloadT = 0; this.comboT = 0; this.struck = true;
      this.emote = { id: this.wanted, t: 0, out: 0, yaw: this.viewYaw, from: 0, to: 0, held: false }; this.planRound();
      TV.emit('emote', { id: this.emote.id });
    }

    // The camera goes from behind you round to your front, on the side where it gets further without losing sight of you. If there is
    // no room behind you, it starts where there is
    planRound() {
      const e = this.emote, eye = this.eyePos(), at = { x: eye.x, y: eye.y - E.drop, z: eye.z };
      const sees = (k) => W.backOff(at, this.viewYaw + E.front * k, this.viewPitch + (E.level - this.viewPitch) * Math.abs(k) - E.tilt, E.away) >= E.room;
      let best = 0;
      for (const side of [1, -1]) {
        let from = 0; while (from <= 1 && !sees(side * from)) from += 0.05;
        let to = from; while (to < 1 && sees(side * (to + 0.05))) to += 0.05;
        if (from <= 1 && to - from / 2 > best + 0.1) { best = to - from / 2; e.from = side * from; e.to = side * to; }
      }
    }
    // How far round it is now, and which way
    get round() { const e = this.emote; if (!e || e.held) return 0; const k = TV.clamp((e.out - E.behind) / E.glide, 0, 1); return e.from + (e.to - e.from) * k * k * (3 - 2 * k); }
    // From now on you turn it, starting from wherever it is
    hold() { const k = this.round; this.yaw += E.front * k; this.pitch += (E.level - this.pitch) * Math.abs(k); this.emote.held = true; }
    endEmote() {
      if (!this.emote) return;
      const turn = this.emote.yaw - this.viewYaw;
      this.spin = Math.atan2(Math.sin(turn), Math.cos(turn)); this.emote = null; this.emoteBuf = 0;
    }

    // ---------- Weapons ----------

    // Something else in your hands. It takes this long until you can use it
    draw(weapon, secs) {
      this.weapon = weapon; this.switchT = secs; this.reloadT = 0;
      this.slashAge = 9; this.struck = true; this.comboT = 0;
    }

    // The other loadout, starting with its first weapon. Not in the middle of a parry or a finisher, or while you are staggered or destabilized
    change() {
      const to = this.wish;
      if (this.guarding || this.finish || this.helpless) return;
      this.wish = null;
      if (to === this.loadout) return;
      this.mags[this.loadout.gun] = this.ammo; // so it is no quick way to reload
      this.loadout = to;
      this.ammo = this.mags[to.gun] ?? this.gun.mag;
      this.draw(this.first, C.weapons.swap);
      this.slashBuf = this.shotBuf = this.spray = 0; this.parryAge = 9; this.guardEnd = 0;
      TV.emit('swap', { loadout: to });
    }

    updateWeapon(input, dt) {
      this.switchT -= dt;
      if (this.wish) this.change();
      let want = this.weapon;
      if (input.slot === 0) want = this.first; else if (input.slot === 1) want = 1 - this.first;
      if (input.cycle) want = 1 - this.weapon;
      if (want === this.weapon) return;
      this.draw(want, C.weapons.switch);
      TV.emit('switch', { weapon: want });
    }

    get ready() { return this.switchT <= 0 && !this.guarding && !this.helpless && !this.finish; }

    // How far off the next shot can land by chance, in degrees
    get stray() { const r = this.gun.recoil; return r.air * this.unsteady + (this.spray >= r.steady ? r.loose : 0); }

    updateRecoil(dt) {
      const r = this.gun.recoil, R = C.recoil, a = this.aim, v = this.climb;
      const flying = !!this.grapple || !this.grounded && this.coyote <= 0;
      this.unsteady = flying ? 1 : Math.max(0, this.unsteady - dt / R.land);
      if (this.fireCd < this.gun.interval - r.rest) { // no shot for a while
        const k = Math.exp(-dt * R.settle);
        this.spray = Math.max(0, this.spray - r.back * dt);
        a.x *= k; a.y *= k;
      }
      const k = 1 - Math.exp(-dt * R.follow);
      v.x += (a.x * R.view - v.x) * k; v.y += (a.y * R.view - v.y) * k;
    }

    // Which way the next shot goes: straight, then up, then up and from side to side
    recoil() {
      const r = this.gun.recoil, deg = Math.PI / 180, n = Math.floor(this.spray) - r.steady + 1;
      if (this.spray < 1) this.side = Math.random() < 0.5 ? -1 : 1;
      if (n > 0) {
        const swing = Math.max(0, n - 3);
        this.aim.y = r.top * (1 - Math.exp(-r.climb * n / r.top)) * deg;
        this.aim.x = this.side * r.sway * Math.sin(swing / r.every * 2 * Math.PI) * deg;
      }
      const off = this.stray * Math.sqrt(Math.random()) * deg, way = Math.random() * 2 * Math.PI;
      this.spray++;
      const pitch = TV.clamp(this.pitch + this.aim.y + Math.sin(way) * off, -1.55, 1.55);
      return this.along(this.yaw + this.aim.x + Math.cos(way) * off / Math.max(0.2, Math.cos(pitch)), pitch);
    }

    updateGun(input, dt, game) {
      this.fireCd -= dt; this.shotBuf -= dt;
      this.updateRecoil(dt);
      if (this.weapon !== GUN) { this.shotBuf = 0; return; }
      if (input.fireP) this.shotBuf = Math.max(this.shotBuf, 0.12); // a click a moment too early still counts
      if (this.reloadT > 0) {
        this.reloadT -= dt;
        if (this.reloadT <= 0) { this.ammo = this.gun.mag; TV.emit('reloaded'); }
      }
      if ((input.reloadP && this.ammo < this.gun.mag || this.ammo <= 0) && this.reloadT <= 0 && this.switchT <= 0) {
        this.reloadT = this.gun.reload;
        TV.emit('reload');
      }
      const G = this.gun;
      if (!(this.shotBuf > 0 || input.fire && !G.tap) || !this.ready || this.fireCd > 0 || this.reloadT > 0 || this.ammo <= 0) return;
      this.fireCd = G.interval; this.shotBuf = 0;
      this.ammo--;
      game.onShot(game.bullets.spawn(this.eyePos(), this.recoil(), game.bulletSpeed || G.speed, G.damage * this.mult, 'player', null, G.head));
      TV.emit('shot', { player: true });
    }

    // A staggered enemy you are looking at, close enough to finish
    finishTarget(game) {
      const e = this.eyePos(), d = this.look();
      let best = null, bl = this.blade.reach;
      for (const b of game.bots) {
        if (!b.open || b.dead) continue;
        const dx = b.pos.x - e.x, dy = b.pos.y + 1.1 - e.y, dz = b.pos.z - e.z, l = Math.hypot(dx, dy, dz) || 1;
        if (l > bl || (dx * d.x + dy * d.y + dz * d.z) / l < F.cone || !W.canSee(e, b.eye())) continue;
        bl = l; best = b;
      }
      return best;
    }

    startFinish(b) {
      const dx = b.pos.x - this.pos.x, dy = b.pos.y - this.pos.y, dz = b.pos.z - this.pos.z, flat = Math.hypot(dx, dz) || 1;
      const go = Math.max(0, flat - 1.5) / flat;
      this.finish = { bot: b, t: 0, vx: dx * go / F.travel, vy: dy / F.travel, vz: dz * go / F.travel };
      this.endGrapple(false); this.endWallRun(); this.dashT = 0;
      this.slash = 2; this.slashStep = 0; this.comboT = 0;
      this.slashAge = this.swungAge = 0; this.struck = false; this.slashBuf = 0;
      this.slashCd = F.length;
      this.safeT = F.safe;
      TV.emit('finish', { bot: b });
    }

    rushToFinish(dt) {
      const f = this.finish, b = f.bot, v = this.vel;
      f.t += dt;
      const moving = f.t < F.travel;
      v.x = moving ? f.vx : 0; v.y = moving ? f.vy : 0; v.z = moving ? f.vz : 0;
      // Turn to face them
      const e = this.eyePos(), dx = b.pos.x - e.x, dy = b.pos.y + 1.2 - e.y, dz = b.pos.z - e.z, k = Math.min(1, dt * 22);
      const turn = Math.atan2(-dx, -dz) - this.yaw;
      this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
      this.pitch += (Math.atan2(dy, Math.hypot(dx, dz)) - this.pitch) * k;
      if (f.t >= F.strikeAt + 0.06) this.finish = null;
    }

    updateBlade(input, dt, game) {
      this.slashAge += dt; this.swungAge += dt; this.slashCd -= dt; this.slashBuf -= dt; this.comboT -= dt;
      if (this.weapon !== BLADE) return;
      const S = this.blade, kind = this.loadout.blade;
      if (input.fireP) this.slashBuf = Math.max(this.slashBuf, 0.15);
      if ((this.slashBuf > 0 || input.fire) && this.slashCd <= 0 && this.ready) {
        const open = this.finishTarget(game);
        if (open) { this.startFinish(open); return; }
        if (this.comboT <= 0) this.slashStep = 0; // combo dropped: start again from the first slash
        this.slash = this.slashStep;
        this.slashStep = 1 - this.slashStep;
        this.slashAge = this.swungAge = 0; this.struck = false; this.slashBuf = 0;
        this.slashCd = S.slash;
        this.comboT = S.slash + S.gap;
        if (this.grounded && this.flatSpeed < M.runSpeed) {
          this.vel.x -= Math.sin(this.yaw) * S.lunge; this.vel.z -= Math.cos(this.yaw) * S.lunge;
        }
        TV.emit('slash', { step: this.slash, blade: kind });
      }
      if (this.struck || this.slashAge < (this.slash === 2 ? F.strikeAt : S.strike)) return;
      this.struck = true;
      const e = this.eyePos(), d = this.look();
      if (this.slash === 2) {
        const b = this.finish && this.finish.bot;
        if (!b || b.dead || !game.bots.includes(b)) return;
        this.vel.y = 3;
        game.hurtBot(b, b.k.finisher ? b.k.finisher * S.blow : b.hp + 1, { melee: true, blade: kind, finisher: true, dir: d, step: 2, x: b.pos.x, y: b.pos.y + 1.2, z: b.pos.z });
        return;
      }
      for (const b of game.bots) {
        const dx = b.pos.x - e.x, dy = b.pos.y + 1.1 - e.y, dz = b.pos.z - e.z, l = Math.hypot(dx, dy, dz);
        if (l > S.range || (dx * d.x + dy * d.y + dz * d.z) / (l || 1) < S.cone) continue;
        if (b.guards(d) || b.meets(d)) { game.clash(b); if (this.stunT > 0) return; continue; }
        game.hurtBot(b, S.damage[this.slash] * this.mult, { melee: true, blade: kind, dir: d, step: this.slash, x: b.pos.x, y: b.pos.y + 1.2, z: b.pos.z });
      }
      game.kraken.slashed(e, d, S.range);
    }

    // Is your own slash in the way of a blade that comes along dir? late: how long ago that was
    meets(dir, late = 0) {
      return this.weapon === BLADE && this.slash < 2 && this.slashAge < this.blade.live + late && !this.guarding && !this.helpless && this.faces(dir);
    }

    updateParry(input, dt) {
      const open = this.guarding;
      this.parryAge += dt; this.turnAge += dt; this.parryT -= dt; this.parryCd -= dt;
      if (open && !this.guarding && !this.caught) this.waste();
      if (!input.parryP || this.parryCd > 0 || this.finish || this.helpless || this.fatigueT > 0) return;
      this.caught = false;
      this.parryAge = 0;
      this.parryT = this.blade.window;
      this.parryCd = P.cooldown;
      this.guardEnd = this.blade.window + P.hold;
      TV.emit('guard');
    }

    // True if you look towards something travelling along dir
    faces(dir) { const l = this.look(); return -(l.x * dir.x + l.y * dir.y + l.z * dir.z) > P.facing; }
    // And if the guard is up as well
    canParry(dir) { return this.guarding && this.faces(dir); }

    // It turned something. bullet: a shot, not a blade. A shot gives less, see parry.shot in config.js
    parried(bullet) {
      const S = this.blade, perfect = this.parryAge <= S.perfect, R = bullet && P.shot;
      if (!this.caught) { this.caught = true; this.wasted = 0; this.steady(R && !perfect ? R.steady : I.parry); } // once for each press, however many bullets it turns
      this.parryT = Math.max(this.parryT, R ? Math.min(S.window, S.guard - this.parryAge) : S.window); // one good parry carries through a burst
      this.parryCd = R ? this.parryT + R.gap : Math.min(this.parryCd, 0.08);
      this.guardEnd = Math.max(this.guardEnd, this.parryAge + this.parryT + P.hold);
      this.ammo = perfect ? this.gun.mag : Math.min(this.gun.mag, this.ammo + Math.ceil(this.gun.mag * (R ? R.ammo : P.ammo)));
      if (this.ammo > 0) this.reloadT = 0;
      if (bullet) this.deflect();
      return perfect;
    }
    // A move for each bullet: always the same one first, then either of the other two. Two at almost the same moment share one, or nobody could see either
    deflect() {
      const first = this.turnAge > this.parryAge;
      if (!first && this.turnAge < 0.07) return;
      this.turn = first ? 0 : (this.turn + (Math.random() < 0.5 ? 1 : 2)) % 3;
      this.turnAge = 0; this.turns = first ? 1 : this.turns + 1;
    }
  }

  TV.Player = Player;
  Player.force = force;
})();

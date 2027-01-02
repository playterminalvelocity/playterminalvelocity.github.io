// Online matches: free-for-all, 1v1, 2v2 and 3v3. Each browser runs its own player and tells the others where they are.
//   Hits:    the attacker reports them, so what you hit on your screen counts...
//   Parries: ...unless the defender had their guard up. The report arrives just as the bullet
//            does on the defender's screen, so parry timing never depends on the connection.
//   Clashes: two slashes that meet. Whoever sees it first says so, and both are thrown back.
// The host is the referee: who is in, on which team, when rounds start and who won.
// Everything received is range-checked.
(() => {
  const C = TV.C, D = C.online, W = TV.World, VERSION = `26-${D.mapScale}`;
  const num = (v, lo, hi, or = 0) => (Number.isFinite(v) ? TV.clamp(v, lo, hi) : or);
  const whole = (v, lo, hi) => Math.floor(num(v, lo, hi, lo));
  const vec = (a, lim) => {
    const q = Array.isArray(a) ? a : [];
    return { x: num(q[0], -lim, lim), y: num(q[1], -lim, lim), z: num(q[2], -lim, lim) };
  };
  const unit = (a) => {
    const v = vec(a, 1), l = Math.hypot(v.x, v.y, v.z);
    return l > 0.01 ? { x: v.x / l, y: v.y / l, z: v.z / l } : { x: 0, y: 0, z: -1 };
  };
  const arr = (v) => [v.x, v.y, v.z].map((n) => Math.round(n * 1000) / 1000);
  const cut = (n, k = 100) => Math.round(n * k) / k;
  const levelOf = (v) => (typeof v === 'string' && Object.prototype.hasOwnProperty.call(C.crowd.levels, v) ? v : ''); // of the bots, or none
  const cleanName = (s) => (typeof s === 'string' ? s : '').normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Nameless';
  const { IDLE } = TV.Match, KITS = Object.values(C.loadouts), EMOTES = Object.keys(TV.Emotes.LIST);
  const OPEN = ['wait', 'soon', 'over']; // phases when you can join in without waiting for the next round
  const FACING = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // the ways a wall can face
  const NOBODY = { host: true, me: 0, links: new Map(), event() {}, send() {}, state() {}, drop() {}, close() {} };
  let nextId = 1;

  // Another player, played back a moment behind what we last heard
  class Remote {
    constructor(who, look) {
      this.id = `r${nextId++}`; this.type = 'remote'; this.who = who; this.look = look; this.loadout = TV.Looks.loadoutOf(look); this.life = -1;
      this.pos = { x: 0, y: -99, z: 0 }; this.prev = { ...this.pos }; this.vel = { x: 0, y: 0, z: 0 };
      this.hw = 0.4; this.h = 1.8; this.hp = D.hp; this.yaw = 0; this.pitch = 0;
      this.dead = true; // until we hear where they are
      this.landed = true; this.grounded = true; this.sliding = false; this.reloading = false;
      this.state = 'move'; this.t = 0; this.hurtT = 0; this.k = { finisher: D.finisher };
      this.weapon = 0; this.slash = 0; this.slashAge = 9; this.parryAge = 9; this.guardEnd = 0; this.turn = 0; this.turnAge = 9; this.shotAge = 9; this.rope = null;
      this.wall = null; // the way the wall they are running along faces
      this.full = false; this.brokenT = 9; this.slowest = 9; this.running = false; // staggered, and full: destabilized. For how long, the slowest they have gone since, and whether they are on the move
      this.held = false; this.emote = null; this.dance = null; // dancing: { id, t: for how long }, and the same with from, when it began by their own clock
      this.buf = []; this.off = null; this.last = -1; this.aim = { x: 0, y: 0, z: -1 };
    }
    get blade() { return C.blades[this.loadout.blade]; }
    get attacking() { return false; }
    get open() { return this.state === 'stagger' && !this.dead; }
    get destabilized() { return this.state === 'stagger' && this.full; }
    get reeling() { return this.state === 'stagger' && !this.running; }
    eye() { return { x: this.pos.x, y: this.pos.y + this.h * 0.86, z: this.pos.z }; }
    blocks() { return false; }
    guards() { return false; }
    // Is their slash in the way of ours? If their guard is up they will answer for themselves
    meets(dir) {
      if (this.weapon !== 1 || this.slash > 1 || this.slashAge > this.blade.live || this.parryAge < this.blade.window || this.state === 'stagger') return false;
      const c = Math.cos(this.pitch);
      return (dir.x * Math.sin(this.yaw) + dir.z * Math.cos(this.yaw)) * c - dir.y * Math.sin(this.pitch) > C.parry.facing;
    }
    clashed() { /* their own browser throws them back */ }
    // They turned a bullet, with this one of the three moves
    deflect(n) { if (n !== this.turn || this.turnAge > 0.06) { this.turn = n; this.turnAge = 0; } }

    // d: see sendState
    hear(d, now) {
      if (!Array.isArray(d)) return;
      const n = num(d[0], 0, 1e9), life = whole(d[1], 0, 1e9), t = num(d[2], 0, 1e7);
      if (n <= this.last || life < this.life || (life === this.life && this.dead)) return; // overtaken by a newer one
      const back = this.dead || life !== this.life;
      if (back) { this.buf = []; this.life = life; this.dead = false; }
      this.last = n;
      const off = now - t; // clock difference plus travel time
      this.off = this.off === null || Math.abs(off - this.off) > 0.5 ? off : this.off + (off - this.off) * 0.08;
      this.buf.push({ t, p: vec(d.slice(3, 6), 200), v: vec(d.slice(6, 9), 120), yaw: num(d[9], -1e6, 1e6), pitch: num(d[10], -1.6, 1.6) });
      if (this.buf.length > 40) this.buf.shift();
      if (back) { this.pos = { ...this.buf[0].p }; this.prev = { ...this.pos }; }
      const f = whole(d[11], 0, 2047);
      this.held = !!(f & 1024); // by the kraken
      this.grounded = !!(f & 1); this.sliding = !!(f & 2); this.h = f & 4 ? C.move.crouchH : C.move.standH;
      const fazed = f & 520; // 8: destabilized, 512: only staggered
      if (fazed && this.state !== 'stagger') { this.brokenT = 0; this.slowest = 99; this.running = false; }
      this.state = fazed ? 'stagger' : 'move'; this.full = !!(f & 8); this.reloading = !!(f & 16);
      this.wall = f & 32 ? FACING[f >> 6 & 3] : null;
      this.loadout = KITS[f >> 8 & 1] || this.loadout; this.weapon = d[12] === 1 ? 1 : 0;
      this.slash = whole(d[13], 0, 2); this.slashAge = num(d[14], 0, 9, 9);
      this.parryAge = num(d[15], 0, 9, 9); this.guardEnd = num(d[16], 0, 9);
      this.hp = num(d[17], 0, D.hp);
      this.rope = d.length > 20 ? vec(d.slice(18, 21), 200) : null;
      const id = d.length === 20 ? EMOTES[whole(d[18], 0, EMOTES.length - 1)] : null, from = t - num(d[19], 0, 1e5);
      if (!id) this.dance = null; else if (!this.dance || this.dance.id !== id || Math.abs(this.dance.from - from) > 0.1) this.dance = { id, from };
    }

    tick(dt, game) {
      this.prev = { ...this.pos };
      this.slashAge += dt; this.parryAge += dt; this.turnAge += dt; this.shotAge += dt; this.brokenT += dt; this.hurtT -= dt; this.t = this.state === 'stagger' ? 1 : 0;
      const b = this.buf;
      if (!b.length) return;
      const at = game.time - this.off - game.delay;
      while (b.length > 2 && b[1].t <= at) b.shift();
      const a = b[0], c = b[1] || a;
      const k = c === a ? 0 : TV.clamp((at - a.t) / Math.max(0.001, c.t - a.t), 0, 1);
      for (const q of ['x', 'y', 'z']) {
        this.pos[q] = a.p[q] + (c.p[q] - a.p[q]) * k;
        this.vel[q] = a.v[q] + (c.v[q] - a.v[q]) * k;
      }
      if (this.state === 'stagger') { // the blow throws them back first. After that they can run, and they reel whenever they don't
        const sp = Math.hypot(this.vel.x, this.vel.z), off = !this.grounded || this.h < C.move.standH;
        if (this.brokenT > 0.3) this.slowest = Math.min(this.slowest, sp);
        this.running = this.running ? sp > 1 || off : this.brokenT > 0.5 && sp > this.slowest + 1.5 || this.brokenT > 1 && (sp > 2.5 || off);
      }
      const ahead = TV.clamp(at - c.t, 0, 0.12); // an update is late: carry on briefly
      this.pos.x += c.v.x * ahead; this.pos.z += c.v.z * ahead;
      const turn = c.yaw - a.yaw;
      this.yaw = a.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
      this.pitch = a.pitch + (c.pitch - a.pitch) * k;
      this.emote = this.dance && at >= this.dance.from ? { id: this.dance.id, t: at - this.dance.from } : null;
      if (Math.hypot(this.pos.x - this.prev.x, this.pos.y - this.prev.y, this.pos.z - this.prev.z) > 4) this.prev = { ...this.pos }; // respawned
    }
  }

  const pool = (mode, map) => (map && map !== 'random' ? [map] : D.modes[mode].maps);
  const any = (l) => l[Math.floor(Math.random() * l.length)];
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  class Online extends TV.Match {
    // o: { mode, pub, map ('random' or a name), name, look, code, comp (competitive), rp (our rank points), wait (seconds left in the queue) }. welcome: what the host told us, if we joined someone.
    constructor(o, room = NOBODY, welcome = null) {
      const mode = welcome && D.modes[welcome.mode] ? welcome.mode : o.mode, pick = (welcome ? welcome.pick : o.map) || 'random';
      const map = welcome && W.maps[welcome.map] && W.maps[welcome.map].teams ? welcome.map : any(pool(mode, o.map));
      super('online', o.look, map);
      this.online = true; this.kind = mode; this.rules = D.modes[mode]; this.pub = !!o.pub; this.pick = D.modes[mode].maps.includes(pick) ? pick : 'random'; this.code = o.code || '';
      this.looking = o.pub && room === NOBODY; // still searching
      this.comp = !!o.comp; this.rp = TV.Ranks.clean(o.rp); this.stands = this.comp || this.pub && TV.Touch.on; this.stake = null; this.mock = false; // stands: bots stand in for whoever doesn't turn up. stake: what this match is worth to us. mock: it began with bots in it
      this.queueT = welcome ? num(welcome.q, 0, C.ranked.wait) : o.wait ?? C.ranked.wait; // if they do: how long until bots fill the empty places
      this.phase = 'wait'; // wait, soon, count, live, end, over
      this.t = 0; this.round = 0; this.points = [0, 0]; this.winner = -1;
      this.people = new Map(); // everyone in the room by number, us included
      this.life = 0; this.lost = null; this.judgeT = 0; this.downT = 0; this.killer = null; this.watchN = 0;
      this.sendT = 0; this.sent = 0; this.heard = new Map(); this.pingT = 0; this.ping = null;
      this.picked = new Set(); // who has chosen what to fight with, before the first round
      this.recap = false; this.watching = new Map(); // recap: our kill cam is on or about to be, see replay.js. watching: for the host, who has one and when it is over at the latest
      this.thumbs = !welcome || welcome.au !== 0; // may guns fire by themselves on phones? In a private match the host decides
      this.beast = !welcome || welcome.kx !== 0; // and does the kraken attack, on a map that has one? See kraken.js
      this.kraken.host = !welcome; this.kraken.send = (m) => this.room.event({ k: 'kr', ...m });
      TV.Kraken.stage.mend(); // whatever it did to this map in another match
      if (welcome) { const was = TV.Kraken.stage.read(welcome.ks); TV.Kraken.stage.set(was.torn, was.moved); }
      this.bulletSpeed = D.bullet;
      this.turned = new Set(); // bullets we have parried
      this.crossed = new Map(); // when two players last clashed
      this.fill = welcome ? levelOf(welcome.b) : ''; this.crowd = null; // how good the bots are that fill the empty places, or '' for none, and the host's bots, see crowd.js
      if (welcome) {
        this.meId = whole(welcome.you, 1, 7);
        this.phase = ['wait', 'soon', 'count', 'live', 'end', 'over'].includes(welcome.phase) ? welcome.phase : 'wait';
        this.t = num(welcome.t, 0, 3600); this.round = whole(welcome.round, 0, 999); this.points = this.pair(welcome.s); this.winner = whole(welcome.w, -1, 7);
        this.people.set(this.meId, this.person(this.meId, o.name, o.look, this.rp));
        this.takeList(welcome.l);
      } else {
        this.meId = 0;
        this.people.set(0, this.person(0, o.name, o.look, this.rp));
        this.me.in = this.me.alive = this.pub;
      }
      this.place();
      this.attach(room);
      if (welcome && this.pub) this.enterArena();
    }

    person(id, name, look, rp = 0) {
      const l = TV.Looks.clean(look);
      return { id, name: cleanName(name), look: l, team: this.rules.size ? 0 : id, in: false, alive: false, kills: 0, deaths: 0, st: [0, 0, 0, 0], ping: null, ai: '', rp, ph: id === this.meId && TV.Touch.on, bot: id === this.meId ? null : new Remote(id, l) };
    }
    pair(a) { return [0, 1].map((i) => whole(Array.isArray(a) ? a[i] : 0, 0, 99)); }

    attach(room) {
      this.room = room; this.looking = false;
      if (room === NOBODY) { this.looking = this.pub; return; }
      if (room.host && (!this.pub || this.stands)) this.crowd = new TV.Crowd(this);
      room.admit = (m) => this.admit(m);
      room.onJoin = (id) => this.arrived(id);
      room.onLeave = (id) => this.left(id);
      room.onMessage = (from, m) => this.handle(from, m);
      room.onClose = () => this.gone('The host left, so the match ended.');
      for (const [from, m] of (room.early || []).splice(0)) this.handle(from, m);
    }

    get me() { return this.people.get(this.meId); }
    get teams() { return this.rules.size > 0; }
    get botted() { return this.comp ? this.mock : [...this.people.values()].some((p) => p.ai); } // then it pays no coins and counts for nothing
    get delay() { return D.delay + (this.people.size > 2 ? D.relayDelay : 0); }
    get here() { return [...this.people.values()].filter((p) => p.in); }
    against(a, b) { return this.teams ? a.team !== b.team : a.id !== b.id; }
    enemy(p) { return !!p && this.against(p, this.me); }
    side(team) { return this.here.filter((p) => p.team === team); }
    get enemies() { return [...this.people.values()].filter((p) => p.bot && p.in && this.enemy(p)); }
    get allies() { return [...this.people.values()].filter((p) => p.bot && p.in && !this.enemy(p)); }
    get everyone() { return [...this.people.values()].filter((p) => p.bot && p.in && !p.bot.dead).map((p) => p.bot); }
    get cast() { return [...this.people.values()].filter((p) => p.bot).map((p) => p.bot); } // the others in the room, in the arena or not
    get fighting() { return this.phase === 'live'; }
    get playing() { return ['count', 'live', 'end'].includes(this.phase); }
    get level() { const l = [...this.people.values()].filter((p) => !p.ai); return Math.round(l.reduce((a, p) => a + p.rp, 0) / l.length); } // rank points of the people here, on average
    get counts() { return this.fighting; }
    get watched() { return this.me.in && ['wait', 'soon', 'live'].includes(this.phase); }
    get matchPoint() { return this.teams ? Math.max(...this.points) >= this.rules.wins - 1 : this.leader().kills >= this.rules.kills - 3; }
    get heat() { return this.phase === 'wait' || this.phase === 'soon' ? 1 : this.phase === 'over' ? 2 : this.matchPoint ? 4 : 3; }
    ranked() { return this.here.sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || a.id - b.id); }
    leader() { return this.ranked()[0] || this.me; }
    get host() { return this.room.host; }

    // The ally whose eyes you follow once you are out of the round
    get watch() {
      if (!this.player.dead || !this.teams || this.downT < 1.3) return null;
      const live = this.allies.filter((p) => !p.bot.dead);
      return live.length ? live[this.watchN % live.length] : null;
    }

    // Places in a match with bots
    get seats() { return !this.teams && TV.Touch.on ? Math.min(this.rules.max, D.pocket.seats) : this.rules.max; }

    // ---------- Coming and going ----------
    admit(m) {
      if (m.v !== VERSION) return { no: 'version' };
      if (m.mode && m.mode !== this.kind) return { no: 'closed' };
      const ai = m.ai === TV.Crowd.AI, rp = ai ? this.level : TV.Ranks.clean(m.rp);
      if (this.pub && !ai && !!m.ph !== TV.Touch.on) return { no: 'closed' }; // phones play phones, computers play computers
      if (this.comp && !ai) { // nobody drops in on a match that counts, and only people of about the same rank meet
        if (!m.comp || !['wait', 'soon'].includes(this.phase)) return { no: 'closed' };
        if (Math.abs(rp - this.level) > (this.queueT > C.ranked.loosen ? C.ranked.close : C.ranked.wide)) return { no: 'rank' };
      }
      if (this.lost || (this.people.size >= this.rules.max && (ai || !this.crowd || !this.crowd.spare()))) return { no: 'full' }; // a bot makes room for a person
      let id = 1;
      while (this.people.has(id)) id++;
      const p = this.person(id, m.name, m.look, rp), n = (t) => [...this.people.values()].filter((q) => q.team === t).length;
      if (this.teams) p.team = n(1) < n(0) ? 1 : 0;
      if (ai) p.ai = this.fill; else p.ph = !!m.ph;
      this.people.set(id, p); this.heard.set(id, 0);
      if (!ai) TV.emit('callout', { text: `${p.name.toUpperCase()} JOINED`, tone: 'plain' });
      return { you: id, welcome: { v: VERSION, mode: this.kind, map: W.map, pick: this.pick, phase: this.phase, t: Math.max(0, this.t), round: this.round, s: this.points, w: this.winner, b: this.fill, au: +this.thumbs, kx: +this.beast, ks: this.kraken.state, q: Math.max(0, this.queueT), l: this.list() } };
    }

    list() { return [...this.people.values()].map((p) => [p.id, p.name, p.look, p.team, p.in ? 1 : 0, p.alive ? 1 : 0, p.kills, p.deaths, p.ai, p.rp, +p.ph]); }
    arrived(id) {
      this.tellList();
      if (this.pub && !this.comp && this.rules.size === 1 && this.playing && !this.people.get(id).ai) this.setPhase('wait'); // they took a bot's place: nobody walks into a duel half lost
    }
    tellList() { if (this.host) this.room.event({ k: 'list', b: this.fill, au: +this.thumbs, kx: +this.beast, l: this.list() }); TV.emit('roster'); }

    takeList(l) {
      if (!Array.isArray(l)) return;
      const keep = new Set([this.meId]);
      for (const q of l.slice(0, 8)) {
        if (!Array.isArray(q)) continue;
        const id = whole(q[0], 0, 7);
        keep.add(id);
        let p = this.people.get(id);
        const other = !p || p.name !== cleanName(q[1]); // somebody else than before
        if (!p || (p.bot && (other || !same(p.look, TV.Looks.clean(q[2]))))) {
          const known = this.people.size > 1;
          this.people.set(id, (p = this.person(id, q[1], q[2])));
          p.ai = levelOf(q[8]);
          if (known && other && !p.ai) TV.emit('callout', { text: `${p.name.toUpperCase()} JOINED`, tone: 'plain' });
        }
        if (q.length > 10) p.ph = !!q[10];
        p.ai = levelOf(q[8]); p.rp = TV.Ranks.clean(q[9]); p.team = this.teams ? whole(q[3], 0, 1) : id; p.in = !!q[4]; p.alive = !!q[5]; p.kills = whole(q[6], 0, 999); p.deaths = whole(q[7], 0, 999);
      }
      for (const [id, p] of this.people) if (!keep.has(id)) { this.people.delete(id); if (!p.ai) TV.emit('callout', { text: `${p.name.toUpperCase()} LEFT`, tone: 'plain' }); }
      TV.emit('roster');
    }

    left(id) {
      const p = this.people.get(id);
      if (!p) return;
      this.people.delete(id); this.heard.delete(id); this.watching.delete(id);
      if (!p.ai) TV.emit('callout', { text: `${p.name.toUpperCase()} LEFT`, tone: 'plain' });
      if (this.stands && !p.ai && this.playing) this.callBots(); // their team is not left one short
      this.tellList();
    }

    // Step out of the lobby and into the arena
    enterArena() {
      if (this.me.in) return;
      if (this.host) this.letIn(this.me); else this.room.event({ k: 'in', on: this.kind + this.pick }, 0); // on: what they said yes to
    }
    letIn(p) {
      if (p.in) return;
      p.in = true;
      p.alive = !this.teams || OPEN.includes(this.phase);
      if (p.id === this.meId) this.join();
      this.tellList();
    }
    // We are in: take a place now, or watch until the next round
    join() {
      if (this.me.alive) this.place(); else { this.player.dead = true; this.downT = 9; this.killer = null; }
      if (!OPEN.includes(this.phase)) this.askT = this.phase === 'count' && this.round === 1 ? Math.min(C.pick, this.t) : C.pick; // the others have chosen, or are at it
    }

    // ---------- What you fight with ----------
    // Everyone chooses at the start of a match, and it begins once the time is over. Whoever comes in later only turns up among the
    // others when they have chosen
    get outside() { return this.holding && this.fighting && this.me.in && this.me.alive; }
    choose(gun) {
      if (!this.choosable) return;
      const { outside } = this;
      super.choose(gun);
      if (outside) this.place();
      if (this.phase === 'count' && this.round === 1 && !this.picked.has(this.meId)) { this.picked.add(this.meId); this.room.event({ k: 'picked' }); }
    }
    // Not in the middle of a fight: while you are down, between rounds, and back in Battlegrounds until your protection is over
    get choosable() {
      if (!this.me.in || this.lost || this.phase === 'over') return false;
      return !this.fighting || this.player.dead || this.holding || this.player.safeT > 0 && this.time - this.bornAt < D.safe;
    }
    get locked() { return this.me.in && this.fighting ? 'LOADOUT LOCKED UNTIL YOU ARE DOWN' : ''; }

    switchTeam() { if (this.host) this.moveTeam(this.me); else this.room.event({ k: 'team' }, 0); }
    moveTeam(p) {
      if (!this.teams || !['wait', 'soon'].includes(this.phase)) return;
      const to = 1 - p.team;
      const there = [...this.people.values()].filter((q) => q.team === to);
      if (there.length >= this.rules.size) { const bot = there.find((q) => q.ai); if (!bot) return; bot.team = p.team; } // a bot trades places
      p.team = to;
      if (p.id === this.meId && p.in) this.place();
      this.tellList();
    }

    // ---------- In the lobby of a private match ----------
    // The host can change the mode and the map until they are in the arena themselves. Whoever was ready has to say so again
    get tunable() { return this.host && !this.pub && !this.lost && this.phase === 'wait' && !this.me.in; }
    // The host can also bring everyone back here, at any time
    get canReturn() { return this.host && !this.pub && !this.lost && this.me.in; }
    toLobby(why = 'host') {
      this.room.event({ k: 'lobby', w: why });
      this.backToLobby(why);
      this.tellList();
    }
    // why: 'host' brought us back, or the 'rules' changed
    backToLobby(why) {
      this.phase = 'wait'; this.t = this.round = this.askT = this.judgeT = 0; this.points = [0, 0]; this.winner = -1;
      this.bullets.list = []; this.turned.clear(); this.crossed.clear(); this.kraken.settle(); TV.Kraken.stage.mend();
      for (const p of this.people.values()) {
        p.in = p.alive = false; p.kills = p.deaths = 0; p.st = [0, 0, 0, 0];
        if (p.bot) { p.bot.dead = true; p.bot.buf = []; } // until they are ready again
      }
      this.place();
      TV.emit('toLobby', { why });
    }
    // The modes with room for everybody here
    get fits() { return Object.keys(D.modes).filter((k) => D.modes[k].max >= [...this.people.values()].filter((p) => !p.ai).length); }
    tune(mode, pick) {
      if (!this.tunable || !this.fits.includes(mode)) return;
      const { maps } = D.modes[mode], want = maps.includes(pick) ? pick : 'random', map = want !== 'random' ? want : maps.includes(W.map) ? W.map : any(maps);
      if (this.here.length) this.toLobby('rules');
      this.setRules(mode, map, want);
      if (this.crowd) this.crowd.trim(this.rules.max);
      [...this.people.values()].sort((a, b) => !!a.ai - !!b.ai).forEach((p, i) => { p.team = this.teams ? i % 2 : p.id; });
      this.room.event({ k: 'rules', mode, map, pick: want });
      this.tellList();
    }
    setRules(mode, map, pick) {
      this.kind = mode; this.rules = D.modes[mode]; this.pick = pick;
      if (W.map !== map) { W.load(map); TV.emit('newMap'); }
      this.place();
    }
    // Bots for the empty places, this good, or '' for none
    setFill(level) {
      if (!this.tunable) return;
      this.fill = levelOf(level);
      for (const p of this.people.values()) if (p.ai) p.ai = this.fill || p.ai;
      if (!this.fill && this.crowd) this.crowd.trim(0);
      this.tellList();
    }
    setThumbs(on) { if (this.tunable) { this.thumbs = on; this.tellList(); } }
    setBeast(on) { if (this.tunable) { this.beast = on; this.tellList(); } }
    // We changed clothes
    dress(look) {
      const l = TV.Looks.clean(look);
      if (this.me.in || same(l, this.me.look)) return;
      this.look = this.me.look = l;
      this.place();
      if (this.host) this.tellList(); else this.room.event({ k: 'look', look: l }, 0);
    }

    gone(why) {
      if (this.lost) return;
      this.lost = why;
      this.room.close();
      TV.emit('onlineLost', { why, pub: this.pub, mode: this.kind });
    }
    quit() {
      if (this.comp && this.playing && this.stake && !this.lost) { // walking out is a loss, and a win for the others
        if (this.host) this.room.event({ k: 'bye' });
        TV.emit('forfeit', { stake: this.stake });
      }
      this.lost = 'quit'; this.room.close();
    }
    // Bots for the empty places from now on, in Competitive of about this rank
    callBots() { this.fill = this.fill || (this.comp ? TV.Ranks.of(this.level).tier.bots : D.pocket.bots); }

    // ---------- Places ----------
    spot() {
      if (this.teams) {
        const mates = this.side(this.me.team).map((p) => p.id).sort(), i = Math.max(0, mates.indexOf(this.meId));
        return W.teams[(this.me.team + this.round) % 2][i % 3]; // ends swap every round
      }
      if (this.phase !== 'live') return W.ffa[Math.max(0, this.here.map((p) => p.id).sort().indexOf(this.meId)) % W.ffa.length];
      // Back in the fight: somewhere away from everyone else
      const foes = this.enemies.filter((p) => !p.bot.dead).map((p) => p.bot.pos);
      const room = (s) => Math.min(99, ...foes.map((q) => Math.hypot(q.x - s.x, (q.y - s.y) * 1.5, q.z - s.z)));
      const best = [...W.ffa].sort((a, b) => room(b) - room(a)).slice(0, 3);
      return best[Math.floor(Math.random() * best.length)];
    }

    place() {
      this.home = this.spot();
      const { weapon, loadout } = this.player;
      this.player = new TV.Player(this.look, this.home);
      if (this.player.loadout === loadout) this.player.weapon = weapon; // whichever you were holding
      this.life++; this.bornAt = this.time; this.downT = 0; this.killer = null;
      if (this.fighting) this.player.safeT = D.safe;
    }

    playerFell() {
      if (!this.teams && this.fighting) this.home = this.spot();
      super.playerFell();
    }

    // ---------- Phases ----------
    setPhase(phase, t = 0) {
      const was = this.phase;
      this.phase = phase; this.t = t; this.askT = 0;
      if (this.host) this.room.event({ k: 'phase', p: phase, t });
      if (phase === 'wait' && was !== 'soon') { // back to warming up
        this.round = 0; this.points = [0, 0];
        for (const p of this.here) p.alive = true;
        if (this.me.in) this.place();
      }
      if (phase === 'soon') TV.emit('callout', { text: 'MATCH FOUND', tone: 'good' });
    }

    startRound(n, map, points) {
      this.round = n; this.points = points; this.phase = 'count'; this.t = D.countdown; this.judgeT = 0; this.winner = -1; this.watching.clear();
      if (n === 1) {
        this.picked.clear();
        this.t = C.pick || D.countdown; this.askT = this.me.in ? C.pick : 0;
        this.parries = this.perfects = this.finishers = this.topSpeed = 0;
        for (const p of this.people.values()) { p.kills = p.deaths = 0; p.st = [0, 0, 0, 0]; }
        if (this.comp) {
          const foes = [...this.people.values()].filter((p) => this.enemy(p));
          this.stake = TV.Ranks.stake(this.rp, foes.reduce((a, p) => a + p.rp, 0) / (foes.length || 1));
          this.mock = [...this.people.values()].some((p) => p.ai);
        }
      }
      for (const p of this.people.values()) p.alive = p.in;
      this.kraken.settle(); if (n === 1) TV.Kraken.stage.mend(); // in a new match everything is back in its place
      if (W.map !== map) { W.load(map); TV.emit('newMap'); }
      this.bullets.list = []; this.turned.clear();
      if (this.me.in) this.place();
      if (n === 1) this.player.weapon = this.player.first;
      TV.emit('round', { n, point: this.teams && this.matchPoint, title: this.teams ? '' : this.rules.name, sub: n === 1 ? W.maps[map].name : '' });
    }

    endRound(winner, points) {
      this.phase = 'end'; this.t = D.endTime; this.points = points; this.kraken.calm();
      TV.emit('roundEnd', { won: winner < 0 ? null : winner === this.me.team });
    }

    finishMatch(winner, points) {
      this.phase = 'over'; this.t = this.comp ? C.ranked.over : D.overTime; this.winner = winner; this.points = points; this.askT = 0;
      this.player.finish = null; this.player.grapple = null; this.player.calm(); this.kraken.calm();
      TV.emit('matchOver', { won: winner === this.me.team });
    }

    // Host only
    get enough() {
      const all = [...this.people.values()], here = this.here;
      if (!this.pub && here.length < all.length) return false; // someone is still in the lobby
      if (this.teams) return this.pub ? here.length === this.rules.max : this.side(0).length > 0 && this.side(1).length > 0;
      return here.length >= 2;
    }

    newRound(n, map, points) {
      this.room.event({ k: 'list', b: this.fill, au: +this.thumbs, kx: +this.beast, l: this.list().map((q) => (n === 1 ? [...q.slice(0, 6), 0, 0, ...q.slice(8)] : q)) });
      if (n > 1) this.kraken.settle();
      this.room.event({ k: 'round', n, map, s: points, ...(n > 1 && this.kraken.on ? { ks: this.kraken.state } : {}) });
      this.startRound(n, map, points);
    }

    referee(dt) {
      for (const [id, t] of this.heard) { this.heard.set(id, t + dt); if (t > D.timeout) this.room.drop(id); }
      if (this.playing && (this.teams ? !this.side(0).length || !this.side(1).length : this.here.length < 2)) {
        if (this.comp) this.callOver(this.side(0).length ? 0 : 1); else this.setPhase('wait'); // a whole side has left
        return;
      }
      switch (this.phase) {
        case 'wait':
          if (this.stands && this.crowd && this.queueT <= 0 && !this.fill) { this.callBots(); this.tellList(); }
          if (this.enough) this.setPhase('soon', this.pub ? D.soon : 3); break;
        case 'soon':
          if (!this.enough) this.setPhase('wait');
          else if (this.t <= 0) { this.evenUp(); this.newRound(1, W.map, [0, 0]); }
          break;
        case 'count': // nobody left to wait for
          if (this.round === 1 && this.t > C.lead && this.here.every((p) => this.picked.has(p.id))) { this.t = C.lead; this.room.event({ k: 'go', t: C.lead }); }
          break;
        case 'live': this.judge(dt); this.kraken.allowed = this.beast && !this.comp; this.kraken.plan(dt, { time: this.rules.time - this.t, round: this.teams ? this.round : 0 }); break;
        case 'end':
          for (const [id, t] of this.watching) if (this.time > t) this.watching.delete(id);
          if (this.t > 0 || this.watching.size) break; // the next round waits for the kill cams
          if (Math.max(...this.points) >= this.rules.wins) this.callOver(this.points[0] > this.points[1] ? 0 : 1);
          else this.newRound(this.round + 1, W.map, this.points);
          break;
        case 'over':
          if (this.t > 0 || this.comp) break; // a competitive match is over for good
          if (!this.enough) { this.setPhase('wait'); break; }
          this.evenUp();
          this.newRound(1, this.nextMap(), [0, 0]);
          break;
      }
    }

    judge(dt) {
      if (!this.teams) {
        const top = this.leader();
        if (top.kills >= this.rules.kills || this.t <= 0) this.callOver(top.id);
        return;
      }
      const alive = [0, 1].map((t) => this.side(t).filter((p) => p.alive));
      let winner = -1;
      if (this.t <= 0) { // out of time: more players standing wins, then more health
        const hp = (l) => l.reduce((a, p) => a + (p.bot ? p.bot.hp : this.player.hp), 0), d = alive[0].length - alive[1].length || Math.round(hp(alive[0]) - hp(alive[1]));
        winner = d > 0 ? 0 : d < 0 ? 1 : -1;
      } else {
        if (alive[0].length && alive[1].length) { this.judgeT = 0; return; }
        this.judgeT += dt;
        if (this.judgeT < D.tradeTime) return; // a trade is possible
        winner = alive[0].length ? 0 : alive[1].length ? 1 : -1;
      }
      const s = [...this.points];
      if (winner >= 0) s[winner]++;
      this.room.event({ k: 'end', w: winner, s });
      this.endRound(winner, s);
    }

    callOver(winner) {
      this.room.event({ k: 'over', w: winner, s: this.points });
      this.finishMatch(winner, this.points);
    }

    nextMap() {
      const l = pool(this.kind, this.pick).filter((m) => m !== W.map);
      return l.length ? any(l) : W.map;
    }

    // People come and go between matches, so keep the teams level in public ones
    evenUp() {
      if (!this.teams || !this.pub) return;
      if (this.comp) { // best against second best and so on down, and the bots after that
        [...this.here].sort((a, b) => !!a.ai - !!b.ai || b.rp - a.rp || a.id - b.id).forEach((p, i) => { p.team = [0, 1, 1, 0][i % 4]; });
        return;
      }
      for (const t of [0, 1]) while (this.side(t).length > this.rules.size) this.side(t).pop().team = 1 - t;
    }

    tick(input, dt) {
      if (this.lost) return;
      this.t -= dt; this.pingT -= dt; this.sendT -= dt;
      if (this.phase === 'wait') this.queueT -= dt;
      if (this.stands && this.looking && this.queueT <= 0) { TV.Net.cancel(); this.attach(new TV.Net.Room(true)); } // the search is still at it: play here, with bots
      if (!this.host) {
        this.quiet = (this.quiet || 0) + dt;
        if (this.quiet > D.timeout) { this.gone('Lost the connection to the host.'); return; }
      }
      if (this.phase === 'count' && this.t <= 0) { this.phase = 'live'; this.t = this.rules.time; this.askT = 0; TV.emit('fight'); }
      if (this.crowd) this.crowd.tick(dt);
      if (this.host) this.referee(dt);
      const p = this.player, still = !this.me.in || this.phase === 'count' || this.phase === 'over', { outside } = this;
      if (p.dead) {
        this.downT += dt;
        if (input.fireP) this.watchN++;
        if (!this.teams && this.me.in && this.fighting && this.downT >= this.rules.respawn && !(this.recap && this.downT < 9)) { this.me.alive = true; this.place(); }
      }
      this.bots = this.enemies.filter((q) => !q.bot.dead).map((q) => q.bot);
      super.tick(still ? { ...input, ...IDLE, emoteP: input.emoteP } : input, dt); // nothing to be won by dancing, so that is always allowed
      if (outside && !this.askT) this.place(); // out of time
      if (this.sendT <= 0) { this.sendT = D.sendRate; if (this.me.in && !this.player.dead && !this.outside) this.sendState(); }
      if (this.pingT <= 0) {
        this.pingT = 1;
        this.me.st = [this.parries, this.perfects, this.finishers, Math.round(this.topSpeed)]; this.me.ping = this.ping;
        if (!this.host) this.room.send({ k: 'ping', t: this.time }, 0);
        this.room.send({ k: 'st', st: this.me.st, pg: this.ping === null ? -1 : this.ping });
      }
    }

    sendState() {
      const p = this.player, g = p.grapple, r = p.wallRun, e = p.emote;
      const f = (p.grounded ? 1 : 0) | (p.sliding ? 2 : 0) | (p.crouched ? 4 : 0) | (p.stunT > 0 ? 8 : p.reelT > 0 ? 512 : 0) | (p.reloadT > 0 ? 16 : 0)
        | (r ? 32 | FACING.findIndex(([x, z]) => x === r.nx && z === r.nz) << 6 : 0) | KITS.indexOf(p.loadout) << 8 | (p.held ? 1024 : 0);
      this.room.state([
        this.sent++, this.life, cut(this.time, 1000), cut(p.pos.x), cut(p.pos.y), cut(p.pos.z), cut(p.vel.x, 10), cut(p.vel.y, 10), cut(p.vel.z, 10),
        cut(p.bodyYaw, 1000), e ? 0 : cut(p.viewPitch, 1000), f, p.weapon, p.slash, cut(Math.min(9, p.slashAge)), cut(Math.min(9, p.parryAge)), cut(p.guardEnd), Math.ceil(p.hp),
        ...(g ? [cut(g.x, 10), cut(g.y, 10), cut(g.z, 10)] : e ? [EMOTES.indexOf(e.id), cut(e.t, 1000)] : []), // never both
      ]);
    }

    // ---------- Things we did ----------
    onShot(b) {
      this.player.safeT = 0; // attacking ends your protection
      this.room.event({ k: 'shot', id: b.id, p: arr(b.pos), d: arr(b.dir), sp: b.speed, dm: b.damage });
    }

    // On our screen this hit. They have the last word, because they may have parried it.
    hurtBot(b, damage, info) {
      TV.emit('graze', { x: info.x, y: info.y, z: info.z });
      if (b.dead || !this.fighting) return;
      if (!info.finisher) this.player.safeT = 0;
      const q = info.bullet;
      this.room.event({
        k: 'hit', lf: b.life, id: q ? q.id : 0, dm: damage, d: arr(info.dir), sp: q ? q.speed : 0, base: q ? q.damage : 0,
        m: info.melee ? 1 : 0, h: info.head ? 1 : 0, rf: info.reflected ? 1 : 0, fin: info.finisher ? 1 : 0, st: info.step || 0, vg: q && q.vigil ? 1 : 0,
      }, b.who);
    }

    // Our slash met theirs. Everyone hears of it: they are thrown back too, and the others see the sparks
    clash(b) {
      this.player.safeT = 0;
      this.room.event({ k: 'clash', on: b.who, lf: b.life });
      this.cross(this.meId, b.who);
      super.clash(b);
    }

    // Did these two clash just now? Both of them tell everyone about the same clash. late: how much longer to allow for that
    met(a, b, late = 0.05) { return this.time - (this.crossed.get(Math.min(a, b) * 8 + Math.max(a, b)) ?? -9) < C.clash.same + late; }
    cross(a, b) { this.crossed.set(Math.min(a, b) * 8 + Math.max(a, b), this.time); }

    // Roughly how old the news from someone is, in seconds
    lag(who) { return Math.min(0.12, ((this.ping || 0) + (who.ping || 0)) / 2000); }

    // How loud something over there is: 1 right here, half of that 9 m away
    near(at) { const q = this.player.pos; return 1 / (1 + Math.hypot(at.x - q.x, at.y - q.y, at.z - q.z) / 9); }

    // The way from someone to us
    wayFrom(b) {
      const e = this.player.eyePos(), q = b.eye(), x = e.x - q.x, y = e.y - q.y, z = e.z - q.z, l = Math.hypot(x, y, z) || 1;
      return { x: x / l, y: y / l, z: z / l };
    }

    // We turned somebody's slash, and that staggers them. dir: the way it came
    parryBlade(dir, who) {
      const p = this.player;
      this.onParry(p.parried(), { x: p.pos.x - dir.x * 0.8, y: p.pos.y + 1.3, z: p.pos.z - dir.z * 0.8 });
      this.room.event({ k: 'parried' }, who.id);
    }

    onParry(perfect, at, bullet) {
      this.parries++;
      if (perfect) this.perfects++;
      TV.emit('parry', { perfect, x: at.x, y: at.y, z: at.z });
      if (!bullet) return;
      if (bullet.net) this.turned.add(bullet.net);
      this.room.event({ k: 'reflect', old: bullet.net || 0, id: bullet.id, p: arr(bullet.pos), d: arr(bullet.dir), sp: bullet.speed, dm: bullet.damage, tn: this.player.turn, ...(bullet.vigil ? { vg: arr(bullet.vigil) } : {}) });
      bullet.net = 0;
    }

    // by: the person who did it. Nobody for a fall, or for the Vigil and the kraken, who sign themselves in `how`
    hurtPlayer(damage, from, how = {}, by = null) {
      const p = this.player;
      if (p.dead || p.safeT > 0 || this.phase === 'over') return;
      p.endEmote(); TV.emit('hurt', { damage, from });
      if (!this.fighting) return; // warm-up
      p.hp = Math.max(0, p.hp - damage);
      if (p.hp > 0) {
        if (by) this.room.event({ k: 'ow', dm: damage, ...how }, by.id);
        if (how.fin) { if (p.stunT > 0) p.recover(); else p.reelT = Math.min(p.reelT, 0); } // one execution for each mistake
        return;
      }
      p.dead = true; p.grapple = null; p.finish = null; this.downT = 0; this.killer = by || TV.Match.OTHERS[how.by] || null;
      this.room.event({ k: 'died', lf: this.life, by: by ? by.id : -1, dm: damage, ...how });
      this.record(this.me, by, how);
      TV.emit('died', { by: by && by.bot, how });
    }
    // Our kill cam is over, or skipped
    recapped() {
      this.recap = false;
      if (this.host) this.watching.delete(this.meId); else if (this.teams) this.room.event({ k: 'seen' }, 0);
    }

    // Everyone keeps count of who killed whom; the host's list settles any difference
    record(who, by, how) {
      who.alive = false; who.deaths++;
      if (by) by.kills++;
      if (this.host && this.teams && !who.ai && C.killCam.time) this.watching.set(who.id, this.time + C.killCam.wait + C.killCam.time + 0.5);
      const tag = (q) => (q.id === this.meId ? 'you' : { name: q.name.toUpperCase(), ally: !this.enemy(q) }), kit = by && (by.bot || this.player).loadout;
      TV.emit('slain', by
        ? { who: tag(who), by: tag(by), hand: by.bot && by.bot.id, way: how.m ? 'blade' : how.rf ? 'parry' : kit.gun, blade: how.m && kit.blade, head: !!how.h, finisher: !!how.fin }
        : how.by === 'vigil' ? { who: tag(who), by: 'vigil', way: 'rifle' } : how.by === 'kraken' ? { who: tag(who), by: 'kraken', way: 'kraken' } : { who: tag(who), way: 'fall' });
    }

    // ---------- Things we were told ----------
    handle(from, m) {
      if (this.lost) return;
      if (this.host) this.heard.set(from, 0); else this.quiet = 0;
      const p = this.player, who = this.people.get(from), foe = who && who.in && this.enemy(who) ? who.bot : null;
      if (!who || from === this.meId) return;
      switch (m.k) {
        // From the host only
        case 'list': if (!from) { const was = this.me.in, team = this.me.team; this.fill = levelOf(m.b); this.thumbs = m.au !== 0; this.beast = m.kx !== 0; this.takeList(m.l); if (this.me.in && !was) this.join(); else if (this.me.in && team !== this.me.team && !this.fighting) this.place(); } return;
        case 'phase': if (!from && ['wait', 'soon'].includes(m.p)) this.setPhase(m.p, num(m.t, 0, 60)); return;
        case 'round': if (!from && W.maps[m.map] && W.maps[m.map].teams) { this.startRound(whole(m.n, 1, 999), m.map, this.pair(m.s)); if (m.ks) { const was = TV.Kraken.stage.read(m.ks); TV.Kraken.stage.set(was.torn, was.moved); } } return;
        case 'kr': this.kraken.hear(m, from); return;
        case 'lobby': if (!from && !this.pub) this.backToLobby(m.w === 'rules' ? 'rules' : 'host'); return;
        case 'end': if (!from) this.endRound(whole(m.w, -1, 1), this.pair(m.s)); return;
        case 'rules': if (!from && D.modes[m.mode] && D.modes[m.mode].maps.includes(m.map) && !this.me.in) this.setRules(m.mode, m.map, D.modes[m.mode].maps.includes(m.pick) ? m.pick : 'random'); return;
        case 'over': if (!from) this.finishMatch(whole(m.w, -1, 7), this.pair(m.s)); return;
        case 'bye': if (!from && this.comp && this.playing && this.enemy(who)) this.finishMatch(this.me.team, this.points); return; // the host walked out on us
        case 'pong': if (!from) { const ms = (this.time - num(m.t, 0, 1e7)) * 1000; if (ms >= 0) this.ping = Math.round(this.ping === null ? ms : this.ping * 0.7 + ms * 0.3); } return;
        case 'go': if (!from && this.phase === 'count') { this.t = num(m.t, 0, C.lead); this.askT = Math.min(this.askT, this.t); } return;
        // To the host only
        case 'seen': this.watching.delete(from); return;
        case 'in': if (!this.host) return; if (this.pub || m.on === this.kind + this.pick) this.letIn(who); else this.room.event({ k: 'lobby', w: 'rules' }, from); return; // it changed in the meantime
        case 'team': if (this.host) this.moveTeam(who); return;
        case 'look': if (this.host && !who.in) { who.look = TV.Looks.clean(m.look); who.bot = new Remote(from, who.look); this.tellList(); } return;
        case 'ping': if (this.host) this.room.send({ k: 'pong', t: num(m.t, 0, 1e7) }, from); return;
        // From anyone
        case 'picked': this.picked.add(from); return;
        case 'say': TV.Chat.hear(this, who, m.t); return;
        case 's': {
          const b = who.bot, was = b.state === 'stagger', full = b.destabilized, fine = !b.dead;
          b.hear(m.d, this.time);
          if (!fine || b.state !== 'stagger') return;
          if (b.destabilized && !full) TV.emit('broken', { bot: b, near: this.near(b.pos) }); else if (!was) TV.emit('staggered', { bot: b, near: this.near(b.pos) });
          return;
        }
        case 'st': if (Array.isArray(m.st)) who.st = [0, 1, 2, 3].map((i) => whole(m.st[i], 0, 9999)); who.ping = m.pg >= 0 ? whole(m.pg, 0, 9999) : null; return;
        case 'shot': if (who.in) { who.bot.shotAge = 0; TV.emit('shot', { ...this.incoming(m, who).pos }); } return;
        case 'reflect': { // they parried someone's bullet: it is theirs now
          if (!who.in) return;
          const [owner, id] = String(m.old).split(':').map(Number);
          for (const b of this.bullets.list) if (b.net ? b.net === m.old : owner === this.meId && b.id === id && b.owner === 'player') b.dead = true;
          const b = this.incoming(m, who);
          b.parried = true;
          who.bot.deflect(whole(m.tn, 0, 2));
          if (Array.isArray(m.vg)) { b.vigil = unit(m.vg); this.seenShot(b.vigil, b.pos); }
          TV.emit('deflect', { ...b.pos, bot: who.bot });
          return;
        }
        case 'hit': if (foe) this.takeHit(m, p, who); return;
        case 'clash': { // their slash met someone's
          const on = this.people.get(m.on);
          if (!who.in || !on || !on.in || !this.against(who, on)) return;
          if (on !== this.me) {
            if (this.met(from, on.id)) return;
            const a = who.bot.pos, b = on.bot.pos, at = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 1.3, z: (a.z + b.z) / 2 };
            this.cross(from, on.id);
            TV.emit('clash', { ...at, far: true, near: this.near(at) * 0.8, both: [who.bot, on.bot] });
            return;
          }
          if (p.dead || m.lf !== this.life || p.swungAge > 1.5 || this.phase === 'over') return;
          const dir = this.wayFrom(foe);
          if (p.canParry(dir)) this.parryBlade(dir, who); // our guard was up by the time it came
          else if (!this.met(this.meId, from, this.lag(who) * 2)) { this.cross(this.meId, from); super.clash(foe); }
          return;
        }
        case 'parried': { // they turned our slash
          if (!foe || p.dead || p.helpless || p.swungAge > 1.5 || this.phase === 'over') return;
          const d = this.wayFrom(foe), flat = Math.hypot(d.x, d.z) || 1;
          p.knock(d.x / flat, d.z / flat, C.clash.push, C.clash.up);
          p.stagger();
          return;
        }
        case 'ow': if (foe) { foe.hurtT = 0.12; this.landed(m, foe, false); } return;
        case 'died': {
          const b = who.bot, life = whole(m.lf, 0, 1e9);
          if (!who.alive || life < b.life || (life === b.life && b.dead)) return;
          const by = Number.isInteger(m.by) ? this.people.get(m.by) : null, fair = by && by !== who && (!this.teams || by.team !== who.team) ? by : null;
          this.record(who, fair, m);
          if (fair && fair.id === this.meId) { this.landed(m, b, true); if (!p.dead && !this.teams) p.hp = Math.min(D.hp, p.hp + D.killHeal); } else if (fair) {
            const yaw = fair.bot.yaw;
            TV.emit('cutdown', { bot: b, melee: !!m.m, blade: fair.bot.loadout.blade, finisher: !!m.fin, step: whole(m.st, 0, 2), head: !!m.h, dir: { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) }, x: b.pos.x, y: b.pos.y + 1.2, z: b.pos.z });
          }
          if (!fair && (m.by === 'vigil' || m.by === 'kraken') && !b.dead) {
            const d = unit(m.d), at = { x: b.pos.x, y: b.pos.y + 1.2, z: b.pos.z };
            if (m.by === 'vigil') this.seenShot(d, at);
            TV.emit('cutdown', { bot: b, melee: false, finisher: false, step: 0, head: false, dir: d, ...at });
          }
          b.dead = true; b.life = Math.max(b.life, life); b.buf = [];
          if (!this.teams) who.alive = true; // free-for-all: they will be back
        }
      }
    }

    // A bullet somebody else fired. Allies' bullets are only for show.
    incoming(m, who) {
      const b = this.bullets.spawn(vec(m.p, 200), unit(m.d), num(m.sp, 20, 400, D.bullet), num(m.dm, 0, 160), this.enemy(who) ? 'bot' : 'ally', who.bot);
      b.net = `${who.id}:${whole(m.id, 0, 1e9)}`;
      return b;
    }

    // The Vigil fired at someone else
    seenShot(d, to) {
      const far = C.vigil.far;
      TV.emit('vigilShot', { from: { x: to.x - d.x * far, y: to.y - d.y * far, z: to.z - d.z * far }, to, mine: false });
    }

    // They confirmed our hit
    landed(m, foe, kill) {
      if (kill) this.kills++;
      if (m.fin) this.finishers++;
      if (kill && !this.player.dead) this.player.recover(); else if (m.m) this.player.steady(C.instability.hit);
      TV.emit('hit', {
        kill, bot: foe, damage: num(m.dm, 0, 200), head: !!m.h, melee: !!m.m, blade: this.player.loadout.blade, finisher: !!m.fin, reflected: !!m.rf, stolen: !!m.vg, step: whole(m.st, 0, 2),
        dir: this.player.look(), x: foe.pos.x, y: foe.pos.y + 1.2, z: foe.pos.z,
      });
    }

    takeHit(m, p, who) {
      if (p.dead || m.lf !== this.life || !this.fighting) return;
      const foe = who.bot, id = `${who.id}:${whole(m.id, 0, 1e9)}`, dir = unit(m.d);
      if (m.m) {
        if (!m.fin && p.canParry(dir)) { this.parryBlade(dir, who); return; }
        if (!m.fin && this.met(this.meId, who.id)) return; // on its way when our blades met
        if (!m.fin && p.meets(dir, this.lag(who))) { this.clash(foe); return; }
      } else {
        if (this.turned.has(id)) return; // already parried that one
        let b = this.bullets.list.find((q) => q.net === id && q.owner === 'bot' && !q.dead);
        if (p.canParry(dir)) { // the guard went up at the last moment
          if (!b) b = this.incoming({ id: m.id, p: arr(p.eyePos()), d: m.d, sp: m.sp, dm: m.base }, who);
          this.bullets.reflect(b, p, this);
          return;
        }
        if (b) b.dead = true;
      }
      this.hurtPlayer(num(m.dm, 0, 160), { x: foe.pos.x, z: foe.pos.z },
        { m: m.m ? 1 : 0, h: m.h ? 1 : 0, fin: m.fin ? 1 : 0, rf: m.rf ? 1 : 0, st: whole(m.st, 0, 2), vg: m.vg ? 1 : 0 }, who);
    }
  }

  TV.Online = Online;
  TV.Online.VERSION = VERSION;
  TV.Online.cleanName = cleanName;
})();

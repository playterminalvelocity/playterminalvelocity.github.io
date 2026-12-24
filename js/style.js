// Style: rewards mixing things up. Kills and parries fill it; standing around and getting hit drain it.
(() => {
  const S = TV.C.style, TOP = S.ranks.length - 1, FULL = S.ranks.length * 100 - 1;

  class Style {
    constructor() { this.v = 0; this.rank = 0; this.best = 0; this.recent = []; this.chain = 0; this.chainT = 0; }

    get mult() { return S.score[this.rank]; }
    get fill() { return TV.clamp(this.v / 100 - this.rank, 0, 1); }

    add(key, label, points) {
      // The same trick again and again is worth less each time
      const stale = this.recent.filter((k) => k === key).length;
      const got = points * [1, 0.65, 0.4, 0.25, 0.25][stale];
      this.recent = [key, ...this.recent].slice(0, 4);
      this.v = Math.min(FULL, this.v + got);
      TV.emit('style', { label, points: Math.round(got), stale: stale > 1 });
      this.settle();
    }

    // Move to the rank the total calls for, with some slack so it doesn't flicker
    settle() {
      const r = TV.clamp(Math.floor(this.v / 100), 0, TOP);
      if (r > this.rank) { this.rank = r; this.v = Math.max(this.v, r * 100 + 30); TV.emit('rank', { rank: r, up: true }); }
      else if (r < this.rank) { this.rank = r; this.v = Math.min(this.v, r * 100 + 75); TV.emit('rank', { rank: r, up: false }); }
      this.best = Math.max(this.best, this.rank);
    }

    kill(info, p) {
      const swing = p.grapple || p.swungT < 0.8;
      let t;
      if (info.finisher) t = ['finish', 'EXECUTION', 60];
      else if (info.reflected) t = info.bullet && info.bullet.vigil ? ['stolen', 'STOLEN SHOT', 70] : ['return', 'RETURNED', 55];
      else if (swing && info.melee) t = ['swingcut', 'GRAPPLE SLASH', 52];
      else if (p.wallRun) t = info.head ? ['wallhead', 'WALL RUN HEADSHOT', 58] : ['wall', 'WALL RUN KILL', 44];
      else if (swing) t = ['swing', 'SWING SHOT', 44];
      else if (p.dashT > 0) t = ['dash', 'DASH KILL', 40];
      else if (p.sliding) t = ['slide', 'SLIDE KILL', 38];
      else if (!p.grounded) t = info.head ? ['airhead', 'AIR HEADSHOT', 44] : ['air', 'AIR KILL', 32];
      else if (info.head) t = ['head', 'HEADSHOT', 30];
      else if (info.melee) t = ['cut', 'CUT DOWN', 26];
      else t = ['kill', 'KILL', 18];
      this.add(t[0], t[1], t[2] + (p.mult - 1) * 15);
      this.chain = this.chainT > 0 ? this.chain + 1 : 1;
      this.chainT = 2.5;
      if (this.chain > 1) this.add(`chain${this.chain}`, `CHAIN X${this.chain}`, 8 + this.chain * 4);
    }

    parry(perfect) { this.add(perfect ? 'perfect' : 'parry', perfect ? 'PERFECT PARRY' : 'PARRY', perfect ? 24 : 10); }
    clash() { this.add('clash', 'CLASH', 8); }
    hit(points) { this.v = Math.min(FULL, this.v + points); this.settle(); }
    hurt() { this.v = Math.max(0, this.v - S.hurt - this.rank * 8); this.settle(); }

    tick(dt, p, fighting) {
      this.chainT -= dt;
      const k = !fighting ? S.breakDrain : p.speed < S.idleSpeed ? S.idleDrain : 1;
      this.v = Math.max(0, this.v - S.drain[this.rank] * k * dt);
      this.settle();
    }
  }

  TV.Style = Style;
})();

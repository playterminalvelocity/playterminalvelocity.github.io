// Heads-up display, drawn on a 2D canvas above the 3D view.
// Airspeed tape on the left, because speed is damage.
(() => {
  const C = TV.C;
  const INK = '#ececf0', DIM = 'rgba(236,236,240,.45)', RED = '#ff3347', EDGE = 'rgba(0,0,0,.7)';
  const FONT = '"Chakra Petch", Consolas, monospace';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let canvas, g, w, h;
  let hit, hurts, callout, title, parryT, missT, feed, rankT, bossFill, clock = 0, song = { t: 0 }, kills = [];
  let sides, beat, burn; // for the Vigil: the red at both sides, the pulse of the ring, and the white when a shot gets you

  function reset() {
    hit = { t: 0 }; hurts = []; callout = { t: 0 }; title = { t: 0 }; parryT = 0; missT = 0; feed = []; rankT = 0; bossFill = 0; kills = [];
    sides = beat = burn = 0;
  }
  reset();

  function init(c) {
    canvas = c; g = c.getContext('2d');
    addEventListener('resize', resize);
    resize();
  }
  function resize() {
    const r = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * r; canvas.height = h * r;
    g.setTransform(r, 0, 0, r, 0, 0);
  }

  function text(s, x, y, size, color = INK, align = 'left', weight = 600) {
    g.font = `${weight} ${size}px ${FONT}`;
    g.textAlign = align; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = Math.max(3, size * 0.16);
    g.strokeStyle = EDGE; g.strokeText(s, x, y);
    g.fillStyle = color; g.fillText(s, x, y);
  }
  function line(x1, y1, x2, y2, color = INK, width = 2) {
    g.lineCap = 'butt';
    for (const [c, k] of [[EDGE, width + 2], [color, width]]) {
      g.strokeStyle = c; g.lineWidth = k;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
  }
  function arc(x, y, r, a0, a1, color, width) {
    for (const [c, k] of [[EDGE, width + 2], [color, width]]) {
      g.strokeStyle = c; g.lineWidth = k;
      g.beginPath(); g.arc(x, y, r, a0, a1); g.stroke();
    }
  }
  function bar(x, y, wd, ht, fill, color) {
    g.fillStyle = EDGE; g.fillRect(x - 1, y - 1, wd + 2, ht + 2);
    g.fillStyle = 'rgba(236,236,240,.14)'; g.fillRect(x, y, wd, ht);
    g.fillStyle = color; g.fillRect(x, y, wd * TV.clamp(fill, 0, 1), ht);
  }

  function speedLines(p) {
    const k = TV.clamp((p.speed - 16) / 18, 0, 1);
    if (!k || calm.matches) return;
    const cx = w / 2, cy = h / 2, far = Math.hypot(cx, cy);
    g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const seed = Math.sin(i * 91.7) * 43758.5, a = (seed - Math.floor(seed)) * 6.283;
      const t = (clock * (1.6 + (i % 5) * 0.3) + i * 0.37) % 1;
      const r0 = far * (0.55 + t * 0.5), r1 = r0 + 40 + 90 * k;
      g.strokeStyle = `rgba(220,222,230,${0.22 * k * t})`;
      g.lineWidth = 1 + (i % 3) * 0.7;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      g.stroke();
    }
  }

  function speedTape(p) {
    const x = Math.max(74, w / 2 - Math.min(300, w * 0.27)), y = h / 2, half = 92, px = 9;
    const s = p.speed, boosted = p.mult > 1.02;
    g.save();
    g.beginPath(); g.rect(x - 70, y - half, 100, half * 2); g.clip();
    for (let v = Math.floor((s - 11) / 5) * 5; v <= s + 11; v += 5) {
      if (v < 0) continue;
      const ty = y - (v - s) * px;
      if (Math.abs(ty - y) < 20) continue;
      g.globalAlpha = 1 - Math.abs(ty - y) / half * 0.75;
      line(x + 14, ty, x + 26, ty, v >= C.speedDamage.from ? RED : INK, 2);
      text(String(v), x + 6, ty, 13, DIM, 'right', 500);
    }
    g.restore();
    line(x + 27, y - half, x + 27, y + half, DIM, 1);
    g.fillStyle = boosted ? RED : 'rgba(10,10,12,.85)';
    g.beginPath();
    g.moveTo(x - 46, y - 17); g.lineTo(x + 16, y - 17); g.lineTo(x + 26, y); g.lineTo(x + 16, y + 17); g.lineTo(x - 46, y + 17);
    g.fill();
    g.font = `700 24px ${FONT}`;
    g.textAlign = 'right'; g.textBaseline = 'middle';
    g.fillStyle = INK;
    g.fillText(String(Math.round(s)), x + 9, y + 1);
    text('M/S', x + 27, y + half + 16, 12, DIM, 'right', 500);
    text(`DMG x${p.mult.toFixed(1)}`, x + 27, y - half - 16, 14, boosted ? RED : INK, 'right', 700);
  }

  function crosshair(p, match) {
    const x = w / 2, y = h / 2;
    if (p.weapon === 0) {
      const gap = 6 + Math.max(0, p.fireCd) * 40;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) line(x + dx * gap, y + dy * gap, x + dx * (gap + 7), y + dy * (gap + 7));
    } else { // blade: a short arc showing reach
      arc(x, y, 12, Math.PI * 0.15, Math.PI * 0.85, INK, 2);
    }
    g.fillStyle = INK; g.fillRect(x - 1, y - 1, 2, 2);

    // Brackets: the grapple will reach what you are looking at
    if (p.grapple || (p.grappleCd <= 0 && p.grappleTarget(match))) {
      const r = p.grapple ? 17 : 22, c = p.grapple ? RED : INK;
      for (const s of [-1, 1]) {
        line(x + s * r, y - 7, x + s * r, y + 7, c);
        line(x + s * r, y - 7, x + s * (r - 5), y - 7, c);
        line(x + s * r, y + 7, x + s * (r - 5), y + 7, c);
      }
    } else if (missT > 0) text('OUT OF RANGE', x, y + 78, 12, DIM, 'center');

    // Parry window ring. Thick while the timing would still be perfect.
    if (p.parryT > 0) {
      const k = p.parryT / C.parry.window, perfect = p.parryAge <= C.parry.perfect;
      arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + k * 6.283, INK, perfect ? 6 : 3);
    }
    if (parryT > 0) arc(x, y, 34 + (0.3 - parryT) * 160, 0, 6.283, `rgba(255,255,255,${parryT / 0.3})`, 2);

    // Under the crosshair: parry ready, then dash charges
    const ready = p.parryCd <= 0, by = y + 50;
    g.save();
    g.translate(x - 42, by + 2); g.rotate(Math.PI / 4);
    g.fillStyle = EDGE; g.fillRect(-5, -5, 10, 10);
    g.fillStyle = ready ? INK : 'rgba(236,236,240,.25)'; g.fillRect(-4, -4, 8, 8);
    g.restore();
    for (let i = 0; i < C.dash.charges; i++) {
      const fill = i < p.dashCharges ? 1 : i === p.dashCharges ? p.dashRe / C.dash.recharge : 0;
      bar(x - 28 + i * 30, by, 26, 4, fill, fill === 1 ? INK : DIM);
    }

    if (hit.t > 0) {
      const r = 9 + (hit.kill ? 5 : 0), c = hit.kill ? RED : INK;
      for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) line(x + sx * r, y + sy * r, x + sx * (r + 9), y + sy * (r + 9), c, hit.kill ? 3 : 2);
    }
  }

  function threats(match) {
    const cx = w / 2, cy = h / 2;
    for (const b of match.bots) {
      if (!b.attacking) continue;
      const s = TV.Render.project(b.pos.x, b.pos.y + 1.4, b.pos.z);
      if (s.on) continue;
      g.save();
      g.translate(cx + Math.cos(s.angle) * 128, cy + Math.sin(s.angle) * 128);
      g.rotate(s.angle);
      g.fillStyle = RED; g.strokeStyle = EDGE; g.lineWidth = 3;
      g.beginPath(); g.moveTo(16, 0); g.lineTo(-6, 12); g.lineTo(0, 0); g.lineTo(-6, -12); g.closePath();
      g.stroke(); g.fill();
      g.restore();
    }
    for (const q of hurts) {
      const p = match.player, dx = q.from.x - p.pos.x, dz = q.from.z - p.pos.z;
      const right = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw), fwd = -dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw);
      const a = Math.atan2(-fwd, right);
      g.globalAlpha = Math.min(1, q.t * 2);
      arc(cx, cy, 96, a - 0.35, a + 0.35, RED, 6);
      g.globalAlpha = 1;
    }
  }

  // Past the edge of the map. A marksman's sights close in on you: the ring meets the parry ring as the shot lands, and is
  // white from when a parry would turn it. The mark outside it shows where the shot comes from, white if you face it.
  function vigil(match, dt) {
    const v = match.vigil, p = match.player, cx = w / 2, cy = h / 2, out = TV.clamp(cy - 172, 84, 160); // out: how far from the middle their direction is marked, less in a low window
    sides = v.warned ? Math.max(sides - dt * 1.6, v.from ? 0.5 : 0.28) : Math.max(0, sides - dt * 3);
    beat = Math.max(0, beat - dt * 6);
    if (sides > 0.01) {
      const wide = w * 0.2, red = (a) => `rgba(255,24,46,${a * sides})`;
      for (const [x0, x1] of [[0, wide], [w, w - wide]]) {
        const f = g.createLinearGradient(x0, 0, x1, 0);
        f.addColorStop(0, red(0.8)); f.addColorStop(0.3, red(0.3)); f.addColorStop(1, red(0));
        g.fillStyle = f; g.fillRect(Math.min(x0, x1), 0, wide, h);
      }
    }
    if (!v.warned) return;
    let say = 'The Vigil shoots anyone out here';
    if (v.from) {
      const d = v.line(p), l = p.look(), faced = -(d.x * l.x + d.y * l.y + d.z * l.z) > C.parry.facing, now = v.left <= C.parry.window;
      const r = 34 + Math.max(0, v.left) * (out - 50), tone = now ? '#fff' : RED;
      say = faced ? 'Parry as the ring closes' : 'Turn to face the shot';
      g.globalAlpha = 0.75;
      for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        line(cx + x * (r + 6), cy + y * (r + 6), cx + x * w, cy + y * h, tone, 1);
        for (let i = 1; i < 5; i++) { const at = r + 6 + i * 34; line(cx + x * at - y * 4, cy + y * at - x * 4, cx + x * at + y * 4, cy + y * at + x * 4, tone, 1); }
      }
      g.globalAlpha = 1;
      arc(cx, cy, r, 0, 6.283, tone, (now ? 4 : 2) + beat * 3);
      const right = -d.x * Math.cos(p.yaw) + d.z * Math.sin(p.yaw), fwd = d.x * Math.sin(p.yaw) + d.z * Math.cos(p.yaw), a = Math.atan2(-fwd, right), mark = faced ? INK : RED;
      arc(cx, cy, out, a - 0.28, a + 0.28, mark, 5);
      g.save(); g.translate(cx + Math.cos(a) * (out + 10), cy + Math.sin(a) * (out + 10)); g.rotate(a);
      g.fillStyle = mark; shape([[0, -9], [13, 0], [0, 9]]);
      g.restore();
    }
    const y = Math.min(Math.max(h * 0.17, 168), cy - out - 78);
    text('TURN BACK', cx, y, 34, RED, 'center', 700);
    text(say, cx, y + 30, 16, INK, 'center', 600);
  }
  // They got you: everything goes white, with their sights still burnt in
  function burnt(dt) {
    burn = Math.max(0, burn - dt * 2.4);
    if (!burn) return;
    const r = 34, cx = w / 2, cy = h / 2;
    g.globalAlpha = burn ** 1.5 * (calm.matches ? 0.3 : 1);
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#0a0a0d'; g.lineWidth = 3;
    g.beginPath(); g.arc(cx, cy, r, 0, 6.283);
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(cx + x * r * 0.4, cy + y * r * 0.4); g.lineTo(cx + x * w, cy + y * h); }
    g.stroke();
    g.globalAlpha = 1;
  }

  // A staggered enemy you could finish right now
  function openings(p, match) {
    const target = p.finishTarget(match);
    for (const b of match.bots) {
      if (!b.open) continue;
      const s = TV.Render.project(b.pos.x, b.pos.y + 1.2, b.pos.z);
      if (!s.on) continue;
      const x = s.x * w, y = s.y * h, on = b === target, r = 26 + Math.sin(clock * 12) * 3;
      g.save(); g.translate(x, y); g.rotate(Math.PI / 4);
      for (const [c, k] of [[EDGE, 5], [RED, 3]]) { g.strokeStyle = c; g.lineWidth = k; g.strokeRect(-r / 1.4, -r / 1.4, r * 1.42, r * 1.42); }
      g.restore();
      if (on) text(p.weapon === 1 ? 'FINISH' : 'DRAW BLADE', x, y + r + 20, 16, RED, 'center', 700);
    }
  }

  // ---------- Kill feed, top right. Newest at the bottom. ----------
  // Online, a name is { name, ally } instead of one of these.
  const NAMES = { you: 'YOU', gunner: 'GUNNER', duelist: 'DUELIST', sniper: 'SNIPER', rival: 'KESTREL', vigil: 'VIGIL' };
  const FOE = '#ff9aa5', ALLY = '#a9c6ff', KEEP = 5;
  const called = (n) => (typeof n === 'object' ? n.name : NAMES[n]), hue = (n) => (n === 'you' ? INK : n.ally ? ALLY : FOE);
  const shape = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const stroke = (...pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const sword = (s) => { stroke([-9 * s, 7], [9 * s, -7]); stroke([-7 * s, 1], [-3 * s, 7]); };
  // Each icon: [width, how to draw it around its centre]
  const ICONS = {
    pistol: [20, () => shape([[-9, -5], [9, -5], [9, -1], [-2, -1], [-4, 7], [-9, 7], [-7, -1], [-9, -1]])],
    rifle: [34, () => shape([[-16, -3], [-7, -4], [5, -4], [5, -3], [16, -3], [16, -1], [5, -1], [3, 1], [0, 1], [2, 7], [-2, 7], [-4, 1], [-8, 1], [-16, 4]])],
    blade: [22, () => sword(1)],
    finisher: [22, () => { sword(1); sword(-1); }], // crossed blades
    parry: [20, () => { stroke([8, 5], [8, -3], [-6, -3]); shape([[-10, -3], [-4, -8], [-4, 2]]); }], // sent back
    head: [18, () => { g.beginPath(); g.arc(0, 0, 5, 0, 6.283); g.stroke(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) stroke([x * 3, y * 3], [x * 8, y * 8]); }],
  };

  function killFeed(m) {
    const size = 15, row = 28, gap = 8;
    kills.forEach((k, i) => {
      const y = m + i * (row + 4), mine = k.who === 'you';
      const icons = k.way === 'fall' ? [] : [k.finisher ? 'finisher' : k.way, ...(k.head ? ['head'] : [])].filter((n) => ICONS[n]);
      const parts = [
        ...(k.by ? [{ name: k.by }] : []), ...icons.map((icon) => ({ icon })), { name: k.who }, ...(k.way === 'fall' ? [{ plain: 'FELL' }] : []),
      ];
      g.font = `700 ${size}px ${FONT}`;
      for (const q of parts) q.w = q.icon ? ICONS[q.icon][0] : g.measureText(q.plain || called(q.name)).width;
      const wide = parts.reduce((a, q) => a + q.w + gap, 20 - gap);
      const slide = calm.matches ? 0 : Math.max(0, 1 - k.age / 0.14) * 40;
      let x = w - m - wide + slide;
      g.globalAlpha = Math.min(1, (C.killFeed - k.age) * 2, k.age / 0.08);
      g.fillStyle = mine ? 'rgba(92,8,20,.85)' : 'rgba(8,8,11,.72)'; g.fillRect(x, y, wide, row);
      if (mine || k.by === 'you') { g.fillStyle = mine ? RED : INK; g.fillRect(x + wide - 3, y, 3, row); }
      x += 10;
      for (const q of parts) {
        if (q.icon) {
          g.save(); g.translate(x + q.w / 2, y + row / 2);
          g.fillStyle = g.strokeStyle = INK; g.lineWidth = 2; g.lineCap = 'round';
          ICONS[q.icon][1]();
          g.restore();
        } else text(q.plain || called(q.name), x, y + row / 2 + 1, size, q.plain ? INK : hue(q.name), 'left', 700);
        x += q.w + gap;
      }
      g.globalAlpha = 1;
    });
  }

  function stylePanel(match, left, top) {
    const s = match.style, S = C.style, hot = s.rank === S.ranks.length - 1;
    if (s.v < 1 && !feed.length) return;
    const grow = calm.matches ? 0 : Math.max(0, rankT) * 26;
    text(S.ranks[s.rank], left, top + 14, 30 + s.rank * 3 + grow, s.rank >= 2 ? RED : INK, 'left', 700);
    bar(left, top + 38, 150, 4, s.fill, hot ? RED : INK);
    text(`SCORE X${s.mult}`, left, top + 56, 12, DIM, 'left', 600);
    feed.forEach((f, i) => {
      g.globalAlpha = Math.min(1, f.t * 2);
      text(f.stale ? `${f.label}  (REPEAT)` : `${f.label}  +${f.points}`, left, top + 80 + i * 20, 14, i === 0 ? INK : DIM, 'left', 600);
      g.globalAlpha = 1;
    });
  }

  function bossBar(b, m) {
    const wd = Math.min(520, w * 0.42), x = (w - wd) / 2, y = m + 76;
    bossFill += (b.hp / b.maxHp - bossFill) * 0.12;
    text('KESTREL', w / 2, y - 14, 18, b.phase === 2 ? RED : INK, 'center', 700);
    bar(x, y, wd, 8, bossFill, '#7a3a42');
    g.fillStyle = RED; g.fillRect(x, y, wd * TV.clamp(b.hp / b.maxHp, 0, 1), 8);
    g.fillStyle = EDGE; g.fillRect(x + wd / 2 - 1, y - 2, 2, 12);
    if (b.posture > 0 && b.state !== 'stagger') text('ONE MORE PARRY', w / 2, y + 24, 12, INK, 'center', 600);
  }

  const clockText = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

  function onlineHead(match, m) {
    const R = match.rules, cx = w / 2, me = match.me, playing = ['count', 'live', 'end'].includes(match.phase);
    if (match.ping !== null) text(`${match.ping} MS`, m, m + 4, 13, match.ping > 120 ? RED : DIM, 'left', 600);
    if (match.phase === 'count') text(String(Math.max(1, Math.ceil(match.t))), cx, h * 0.41, 72, INK, 'center', 700);
    if (match.phase === 'wait' || match.phase === 'soon') {
      const n = match.people.size, missing = [...match.people.values()].filter((p) => !p.in);
      const need = match.teams && match.pub ? R.max : Math.max(2, n);
      const say = match.phase === 'soon' ? `STARTING IN ${Math.max(1, Math.ceil(match.t))}` : match.looking ? 'LOOKING FOR A MATCH' : 'WAITING FOR PLAYERS';
      text(R.name.toUpperCase(), cx, m + 4, 18, INK, 'center', 700);
      text(match.code ? `CODE ${match.code}` : `${n} OF ${match.pub ? need : R.max} PLAYERS`, cx, m + 28, 13, DIM, 'center', 600);
      if (title.t <= 0) {
        text(say, cx, h * 0.25, 28, INK, 'center', 700);
        text(match.phase === 'wait' && missing.length ? `Not ready: ${missing.map((p) => p.name).join(', ')}` : 'Warm up. Nothing counts yet.', cx, h * 0.25 + 32, 15, DIM, 'center', 500);
      }
      return;
    }
    if (!playing) return;
    const late = match.phase === 'live' && match.t < 15;
    if (match.teams) {
      const us = me.team, foes = match.enemies;
      for (const [side, x, dir, tone] of [[us, cx - 48, -1, INK], [1 - us, cx + 48, 1, RED]]) {
        text(String(match.points[side]), x, m + 12, 38, tone, dir < 0 ? 'right' : 'left', 700);
        if (R.size > 1) match.side(side).forEach((p, i) => { // one mark per player, hollow once they are out
          const px = x + dir * (56 + i * 16);
          g.fillStyle = EDGE; g.fillRect(px - 6, m + 2, 12, 20);
          g.fillStyle = p.alive ? tone : 'rgba(236,236,240,.16)'; g.fillRect(px - 4, m + 4, 8, 16);
        });
      }
      text(match.phase === 'live' ? clockText(match.t) : `ROUND ${match.round}`, cx, m + 6, 15, late ? RED : INK, 'center', 700);
      text(`FIRST TO ${R.wins}`, cx, m + 25, 11, DIM, 'center', 600);
      if (foes.length === 1 && !foes[0].bot.dead) bar(cx - 90, m + 44, 180, 5, foes[0].bot.hp / C.online.hp, RED);
    } else {
      const order = match.ranked(), place = order.indexOf(me) + 1, top = order[0] === me ? order[1] : order[0];
      text(String(me.kills), cx - 48, m + 12, 38, INK, 'right', 700);
      if (top) { text(String(top.kills), cx + 48, m + 12, 38, RED, 'left', 700); text(top.name.toUpperCase(), cx + 48, m + 40, 12, FOE, 'left', 600); }
      text(place ? `${place}${['', 'ST', 'ND', 'RD'][place] || 'TH'}` : '', cx - 48, m + 40, 12, DIM, 'right', 600);
      text(match.phase === 'live' ? clockText(match.t) : '', cx, m + 6, 15, late ? RED : INK, 'center', 700);
      text(`FIRST TO ${R.kills}`, cx, m + 25, 11, DIM, 'center', 600);
    }
  }

  // Names: always over team-mates, and over an enemy only when you look right at them
  function tags(match) {
    const eye = match.player.eyePos();
    for (const q of [...match.allies, ...match.enemies]) {
      const b = q.bot, ally = !match.enemy(q);
      if (b.dead || match.watch === q) continue;
      const s = TV.Render.project(b.pos.x, b.pos.y + b.h + 0.42, b.pos.z);
      if (!s.on) continue;
      const x = s.x * w, y = s.y * h;
      if (!ally) {
        const c = TV.Render.project(b.pos.x, b.pos.y + 1.1, b.pos.z);
        if (Math.hypot(c.x * w - w / 2, c.y * h - h / 2) > 90 || !TV.World.canSee(eye, b.eye())) continue;
      }
      text(q.name.toUpperCase(), x, y, 14, ally ? ALLY : FOE, 'center', 700);
      if (ally) bar(x - 24, y + 11, 48, 3, b.hp / C.online.hp, ALLY);
    }
  }

  function downNote(match, m) {
    const by = match.killer, watch = match.watch;
    if (watch) {
      text(`WATCHING ${watch.name.toUpperCase()}`, w / 2, h - m - 40, 18, ALLY, 'center', 700);
      text(match.allies.filter((p) => !p.bot.dead).length > 1 ? 'Click for the next team-mate' : 'You are back next round', w / 2, h - m - 14, 14, DIM, 'center', 500);
      return;
    }
    if (match.phase === 'live' || by) text('DOWN', w / 2, h / 2, 64, RED, 'center', 700);
    if (by) text(`${by.name.toUpperCase()} GOT YOU`, w / 2, h / 2 + 48, 17, INK, 'center', 600);
    const left = match.rules.respawn - match.downT;
    if (match.phase === 'live') text(match.teams ? 'You are back next round' : `Back in ${Math.max(1, Math.ceil(left))}`, w / 2, h / 2 + 76, 15, DIM, 'center', 500);
  }

  function gauges(p, match) {
    const m = Math.max(20, Math.min(44, w * 0.03)), by = h - m;
    const practice = match.mode === 'practice', low = p.hp <= 30;
    if (practice) text('NO DAMAGE', m, by - 18, 20, DIM, 'left', 700);
    else {
      text(String(Math.ceil(p.hp)), m, by - 34, 46, low ? RED : INK, 'left', 700);
      bar(m, by - 6, 200, 5, p.hp / C.player.hp, low ? RED : INK);
    }

    // Weapon: slot list above, then ammo or combo
    const right = w - m;
    const names = [p.gun.name, 'BLADE'];
    let sx = right;
    for (let i = names.length - 1; i >= 0; i--) {
      const on = p.weapon === i, label = `${i + 1} ${names[i]}`;
      g.font = `600 13px ${FONT}`;
      const tw = g.measureText(label).width;
      text(label, sx, by - 76, 13, on ? INK : DIM, 'right', on ? 700 : 500);
      if (on) { g.fillStyle = RED; g.fillRect(sx - tw, by - 66, tw, 2); }
      sx -= tw + 18;
    }
    if (p.weapon === 0) {
      text(p.reloadT > 0 ? 'RELOAD' : String(p.ammo), right, by - 34, p.reloadT > 0 ? 24 : 46, p.ammo <= 3 ? RED : INK, 'right', 700);
      const fill = p.reloadT > 0 ? 1 - p.reloadT / p.gun.reload : 1, mag = p.gun.mag, pip = mag > 12 ? 7 : 12;
      for (let i = 0; i < mag; i++) {
        const on = p.reloadT > 0 ? i < fill * mag : i < p.ammo, x = right - (i + 1) * pip;
        g.fillStyle = EDGE; g.fillRect(x, by - 11, pip - 2, 12);
        if (on) { g.fillStyle = INK; g.fillRect(x + 1, by - 10, pip - 4, 10); }
      }
    } else {
      // Which slash comes next: the combo resets if you wait too long
      const next = p.comboT > 0 ? p.slashStep : 0;
      text(next === 0 ? 'SLASH I' : 'SLASH II', right, by - 34, 30, INK, 'right', 700);
      for (let i = 0; i < 2; i++) bar(right - 56 + i * 30, by - 8, 26, 5, i === next ? 1 : 0, RED);
    }

    if (practice) {
      text(`PARRIES ${match.parries}`, w / 2, m + 4, 18, INK, 'center', 700);
      text(`${match.perfects} perfect`, w / 2, m + 28, 13, DIM, 'center', 500);
      text(`B  change target (${match.practiceType})`, w / 2, h - m - 4, 13, DIM, 'center', 500);
      text('Leave the arena to practise against the Vigil', w / 2, h - m - 26, 13, DIM, 'center', 500);
      if (match.boss) bossBar(match.boss, m);
    } else if (match.online) onlineHead(match, m);
    else {
      text(match.wave ? `WAVE ${match.wave}` : 'STAND BY', w / 2, m + 4, 18, INK, 'center', 700);
      const n = match.hostiles;
      const sub = n ? `${n} hostile${n === 1 ? '' : 's'} left` : `Next wave in ${Math.max(1, Math.ceil(match.breakT))}`;
      text(sub, w / 2, m + 28, 13, DIM, 'center', 500);
      text(match.score.toLocaleString(), m, m + 4, 22, INK, 'left', 700);
      stylePanel(match, m, m + 34);
      if (match.boss) bossBar(match.boss, m);
    }
  }

  // ---------- Scoreboard, shown while Tab is held ----------
  const FOES = [['gunner', 'GUNNERS'], ['duelist', 'DUELISTS'], ['sniper', 'SNIPERS'], ['rival', 'KESTREL']];
  const BW = 640, PAD = 32;

  // cols: [heading, x, align]. Each row: { cells, mark }
  function table(cols, rows, y) {
    for (const [name, x, align] of cols) text(name, x, y, 12, DIM, align, 600);
    rows.forEach((r, i) => {
      const ry = y + 30 + i * 32;
      if (r.mark) {
        g.fillStyle = 'rgba(255,51,71,.16)'; g.fillRect(PAD - 12, ry - 16, BW - PAD * 2 + 24, 32);
        g.fillStyle = RED; g.fillRect(PAD - 12, ry - 16, 3, 32);
      }
      r.cells.forEach((c, k) => text(String(c), cols[k][1], ry, 18, INK, cols[k][2], r.mark ? 700 : 500));
    });
  }

  function onlineBoard(match) {
    const R = match.rules, over = match.phase === 'over', order = match.ranked();
    let head = match.phase === 'wait' || match.phase === 'soon' ? 'WARM-UP' : match.teams ? `ROUND ${match.round}` : R.name.toUpperCase(), right = match.teams ? `FIRST TO ${R.wins}` : `FIRST TO ${R.kills}`;
    if (over) {
      const top = match.people.get(match.winner), us = match.me.team;
      if (match.teams) head = `${match.winner === us ? 'YOU WIN' : 'YOU LOSE'} ${match.points[us]}\u2013${match.points[1 - us]}`;
      else head = match.winner === match.meId ? 'YOU WIN' : top ? `${top.name.toUpperCase()} WINS` : 'MATCH OVER';
      right = `NEXT MATCH IN ${Math.max(0, Math.ceil(match.t))}`;
    }
    text(head, PAD, 40, 28, over && head.startsWith('YOU WIN') ? RED : INK, 'left', 700);
    text(right, BW - PAD, 40, 16, DIM, 'right', 600);
    const cols = [['PLAYER', PAD, 'left'], ['KILLS', 262, 'right'], ['DEATHS', 332, 'right'], ['PARRIES', 406, 'right'], ['FINISH', 474, 'right'], ['TOP M/S', 546, 'right'], ['PING', BW - PAD, 'right']];
    const row = (p) => ({ mark: p.id === match.meId, cells: [p.name.toUpperCase(), p.kills, p.deaths, p.st[0], p.st[2], p.st[3], p.id === 0 ? 'HOST' : p.ping === null ? '-' : p.ping] });
    if (!match.teams) { table(cols, order.map(row), 88); return; }
    const us = order.filter((p) => !match.enemy(p)), them = order.filter((p) => match.enemy(p));
    table(cols, us.map(row), 88);
    const y = 88 + 30 + us.length * 32 - 16 + 5;
    if (them.length) { g.fillStyle = 'rgba(255,51,71,.5)'; g.fillRect(PAD, y, BW - PAD * 2, 1); }
    table(cols.map(([, x, a]) => ['', x, a]), them.map(row), 98 + us.length * 32);
  }

  function soloBoard(match, runs) {
    const waves = match.mode === 'waves';
    text(!waves ? 'PRACTICE' : match.wave ? `WAVE ${match.wave}` : 'STAND BY', PAD, 40, 28, INK, 'left', 700);
    text(waves ? match.score.toLocaleString() : 'NOT SCORED', BW - PAD, 40, waves ? 28 : 16, waves ? INK : DIM, 'right', 700);

    [['KILLS', match.kills], ...FOES.map(([type, name]) => [name, match.tally[type]])].forEach(([name, n], i) => {
      const x = PAD + i * 118;
      text(String(n), x, 98, i ? 30 : 44, i ? INK : RED, 'left', 700);
      text(name, x, 130, 12, DIM, 'left', 600);
    });

    const facts = [['PARRIES', `${match.parries} (${match.perfects} perfect)`], ['FINISHERS', match.finishers], ['TOP SPEED', `${Math.round(match.topSpeed)} m/s`]];
    if (waves) facts.push(['BEST STYLE', C.style.ranks[match.style.best]]);
    facts.forEach(([name, v], i) => {
      const x = PAD + [0, 180, 300, 440][i];
      text(String(v), x, 172, 18, INK, 'left', 600);
      text(name, x, 194, 12, DIM, 'left', 600);
    });
    if (!waves) return;

    // This run takes its live place among the best ones
    const now = { score: match.score, wave: match.wave, kills: match.kills, now: true };
    const place = runs.filter((r) => r.score >= now.score).length;
    const list = [...runs.slice(0, place), now, ...runs.slice(place)].slice(0, 5);
    if (place >= 5) list.push(now);
    text('BEST RUNS', PAD, 238, 16, INK, 'left', 700);
    table([['RANK', PAD, 'left'], ['RUN', 110, 'left'], ['WAVE', 330, 'right'], ['KILLS', 440, 'right'], ['SCORE', BW - PAD, 'right']],
      list.map((r, i) => ({ mark: r.now, cells: [i < 5 ? i + 1 : '-', r.now ? 'This run' : 'Past run', r.wave, r.kills === null ? '-' : r.kills, r.score.toLocaleString()] })), 268);
  }

  function scoreboard(match, runs) {
    const tall = match.online ? 112 + Math.max(1, match.here.length) * 32 + (match.teams ? 10 : 0) : match.mode === 'waves' ? 298 + Math.min(6, runs.length + 1) * 32 : 224;
    const k = Math.min(1, (w - 24) / BW, (h - 24) / tall);
    g.save();
    g.translate((w - BW * k) / 2, (h - tall * k) / 2); g.scale(k, k);
    g.fillStyle = 'rgba(8,8,11,.92)'; g.fillRect(0, 0, BW, tall);
    g.fillStyle = RED; g.fillRect(0, 0, BW, 3);
    if (match.online) onlineBoard(match); else soloBoard(match, runs);
    g.restore();
  }

  // runs: the best runs so far, passed only while the scoreboard is open
  function frame(match, dt, live, runs = null) {
    clock += dt;
    g.clearRect(0, 0, w, h);
    if (!live) return;
    draw(match, dt, runs);
    burnt(dt);
  }
  function draw(match, dt, runs) {
    const p = match.player;
    hit.t -= dt; callout.t -= dt; title.t -= dt; parryT -= dt; missT -= dt; rankT -= dt;
    for (const f of feed) f.t -= dt;
    feed = feed.filter((f) => f.t > 0);
    for (const q of hurts) q.t -= dt;
    hurts = hurts.filter((q) => q.t > 0);

    for (const k of kills) k.age += dt;
    kills = kills.filter((k) => k.age < C.killFeed);

    speedLines(p);
    if (match.mode !== 'practice' && p.hp <= 30 && !p.dead) {
      const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.38, w / 2, h / 2, Math.hypot(w, h) / 2);
      v.addColorStop(0, 'rgba(160,10,25,0)'); v.addColorStop(1, `rgba(160,10,25,${0.22 + Math.sin(clock * 5) * 0.06})`);
      g.fillStyle = v; g.fillRect(0, 0, w, h);
    }
    killFeed(Math.max(20, Math.min(44, w * 0.03)));
    if (p.dead) {
      const m = Math.max(20, Math.min(44, w * 0.03));
      if (!match.online) {
        text('DOWN', w / 2, h / 2, 64, RED, 'center', 700);
        if (match.killer) text(`${match.killer.name.toUpperCase()} GOT YOU`, w / 2, h / 2 + 48, 17, INK, 'center', 600);
        if (runs) scoreboard(match, runs);
        return;
      }
      if (match.watch) tags(match);
      if (!runs && match.phase !== 'over') downNote(match, m);
      onlineHead(match, m);
      if (runs || match.phase === 'over') scoreboard(match, runs); else banners();
      return;
    }
    if (match.online && match.phase === 'over') { onlineHead(match, Math.max(20, Math.min(44, w * 0.03))); scoreboard(match, runs); return; }
    if (match.online) tags(match);
    vigil(match, dt);
    threats(match);
    openings(p, match);
    if (!runs) { crosshair(p, match); speedTape(p); }
    gauges(p, match);
    if (song.t > 0) {
      song.t -= dt;
      const m = Math.max(20, Math.min(44, w * 0.03));
      g.globalAlpha = Math.min(1, song.t * 2);
      text(`NOW PLAYING  ${song.name}`, m, h - m - 76, 13, INK, 'left', 600);
      g.globalAlpha = 1;
    }
    if (runs) { scoreboard(match, runs); return; }
    banners();
  }

  function banners() {
    if (title.t > 0) {
      g.globalAlpha = Math.min(1, title.t * 2);
      text(title.text, w / 2, h * 0.27, title.size || 52, title.red ? RED : INK, 'center', 700);
      if (title.sub) text(title.sub, w / 2, h * 0.27 + 42, 17, INK, 'center', 600);
      g.globalAlpha = 1;
    }
    if (callout.t > 0) {
      g.globalAlpha = Math.min(1, callout.t * 4);
      const big = callout.tone === 'perfect';
      text(callout.text, w / 2, h / 2 + 104, big ? 28 : 18, callout.tone === 'warn' || big ? RED : INK, 'center', 700);
      g.globalAlpha = 1;
    }
  }

  const say = (t, tone, time = 0.7) => { callout = { text: t, tone, t: time }; };
  TV.on('hit', (e) => {
    hit = { t: e.kill ? 0.28 : 0.12, kill: e.kill, head: e.head };
    if (e.kill && e.reflected) say(e.stolen || (e.bullet && e.bullet.vigil) ? 'STOLEN SHOT' : 'RETURNED TO SENDER', 'perfect', 0.9);
    if (e.finisher) say(e.kill ? 'EXECUTED' : 'HEAVY HIT', 'perfect', 0.9);
  });
  TV.on('parry', (e) => { parryT = 0.3; say(e.perfect ? 'PERFECT PARRY' : 'PARRY', e.perfect ? 'perfect' : 'good'); });
  TV.on('block', () => say('BLOCKED', 'plain', 0.4));
  TV.on('vigilWarn', () => { sides = 1; });
  TV.on('vigilBeat', () => { beat = 1; });
  TV.on('vigilShot', (e) => { if (e.mine && !e.parry) burn = 1; });
  TV.on('hurt', (e) => { if (e.from) hurts.push({ from: { ...e.from }, t: 0.9 }); });
  TV.on('callout', (e) => say(e.text, e.tone, 2));
  TV.on('grappleMiss', () => { missT = 0.5; });
  const banner = (text, sub, t = 1.8, red = false, size = 52) => { title = { text, sub, t, red, size }; };
  TV.on('song', (e) => { song = { t: 4, name: (e.by ? `${e.title} by ${e.by}` : e.title).toUpperCase() }; });
  TV.on('wave', (e) => { if (!e.boss) banner(`WAVE ${e.n}`); });
  TV.on('boss', () => { bossFill = 0; banner('KESTREL', 'Has everything you have. Parry the combo, then finish.', 3.4, true, 72); });
  TV.on('rage', () => say('ENRAGED', 'warn', 1.2));
  TV.on('staggered', () => say('STAGGERED', 'perfect', 1));
  TV.on('clash', (e) => say(e.stunned ? 'PARRIED' : 'GUARDED', e.stunned ? 'warn' : 'plain', 0.7));
  TV.on('bossDown', (e) => { if (!e.practice) banner('KESTREL DOWN', '', 2.6, true, 64); });
  TV.on('slain', (e) => { kills = [...kills, { ...e, age: 0 }].slice(-KEEP); });
  TV.on('style', (e) => { feed.unshift({ ...e, t: 2.4 }); feed.length = Math.min(feed.length, 4); });
  TV.on('rank', (e) => { if (e.up) rankT = 0.35; });
  TV.on('round', (e) => banner(e.point ? 'MATCH POINT' : (e.title || `ROUND ${e.n}`).toUpperCase(), e.sub, 2.4, e.point));
  TV.on('fight', () => { title = { t: 0 }; say('FIGHT', 'perfect', 0.8); });
  TV.on('roundEnd', (e) => banner(e.won === null ? 'DRAW' : e.won ? 'ROUND WON' : 'ROUND LOST', '', 1.8, e.won === false));

  TV.Hud = { init, reset, frame };
})();

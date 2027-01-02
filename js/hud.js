// Heads-up display, drawn on a 2D canvas above the 3D view.
// Airspeed tape on the left, because speed is damage.
(() => {
  const C = TV.C;
  const INK = '#ececf0', DIM = 'rgba(236,236,240,.45)', RED = '#ff3347', EDGE = 'rgba(0,0,0,.7)';
  const FONT = '"Chakra Petch", Consolas, monospace';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let canvas, g, w, h, inset = 0; // inset: what the notch of a phone takes off both sides
  const thumbs = () => TV.Touch.on && !TV.Pad.on; // no keys to speak of
  let zoom = 1; // see size()
  const corner = (m) => (TV.Touch.on ? 58 / zoom : m); // top left, under the buttons that are there on a phone
  const margin = () => Math.max(TV.Touch.on ? 14 : 20, Math.min(44, w * 0.03));
  let hit, hurts, callout, title, parryT, missT, feed, rankT, bossFill, clock = 0, song = { t: 0 }, kills = [], marks = [];
  let sides, beat, burn; // for the Vigil: the red at both sides, the pulse of the ring, and the white when a shot gets you
  let turnY = 0, warned = false; // where TURN BACK is, or what the kraken has you do, and whether that is there now
  let danceT = 0, dance = null; // while you dance: how much of its name shows, and which it is, see emotes.js
  let bal; // the instability bar. v: what it shows, tail: what was just taken off, glow, kick and nudge: how it reacts, free: just cleared
  const STILL = { v: 0, tail: 0, seen: 0, glow: 0, kick: 0, nudge: 0, free: 0 };

  function reset() {
    hit = { t: 0 }; hurts = []; callout = { t: 0 }; title = { t: 0 }; parryT = 0; missT = 0; feed = []; rankT = 0; bossFill = 0; kills = []; marks = [];
    sides = beat = burn = 0;
    bal = { ...STILL };
  }
  reset();

  function init(c) {
    canvas = c; g = c.getContext('2d');
    addEventListener('resize', resize);
    resize();
  }
  function resize() {
    const r = Math.min(devicePixelRatio || 1, 2);
    const k = TV.Touch.on ? TV.clamp(innerHeight / 460, 0.72, 1) : 1; // on a phone everything is drawn a little smaller
    zoom = k; w = innerWidth / k; h = innerHeight / k; inset = TV.Touch.inset / k;
    canvas.width = innerWidth * r; canvas.height = innerHeight * r;
    g.setTransform(r * k, 0, 0, r * k, 0, 0);
  }

  function text(s, x, y, size, color = INK, align = 'left', weight = 600) {
    g.font = `${weight} ${size}px ${FONT}`;
    g.textAlign = align; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = Math.max(3, size * 0.16);
    g.strokeStyle = EDGE; g.strokeText(s, x, y);
    g.fillStyle = color; g.fillText(s, x, y);
  }
  // Words with buttons in between, see glyphs.js: { do: 'kit' } is whatever changes your loadout now. Says how wide it is
  const parted = (parts, size, weight) => { g.font = `${weight} ${size}px ${FONT}`; return parts.map((p) => (p.do ? { gl: TV.Glyphs.now(p.do) } : { s: p, wd: g.measureText(p).width })).map((p) => (p.gl ? { ...p, wd: TV.Glyphs.wide(p.gl, size * 1.5) } : p)); };
  function cue(parts, x, y, size, color = INK, align = 'left', weight = 600) {
    const gap = size * 0.4, all = parted(parts, size, weight), total = all.reduce((n, p) => n + p.wd + gap, -gap);
    let at = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x;
    for (const p of all) {
      if (p.gl) TV.Glyphs.paint(g, p.gl, at, y - size * 0.05, size * 1.5, color === DIM ? 0.72 : 1); else text(p.s, at, y, size, color, 'left', weight);
      at += p.wd + gap;
    }
    return total;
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
    const x = TV.Touch.on ? w / 2 - 165 : Math.max(74, w / 2 - Math.min(300, w * 0.27)), y = h / 2, half = 92, px = 9;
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
    const x = w / 2, y = h / 2, stunned = p.stunT > 0, reeling = p.reelT > 0, tired = p.fatigueT > 0;
    if (stunned) shattered(p, x, y);
    else if (p.weapon === 0) {
      // As wide as the next shot could stray
      const gap = 6 + Math.max(0, p.fireCd) * 40 + Math.tan(p.stray * Math.PI / 180) * h * (8 / 9) / Math.tan(TV.settings.fov * Math.PI / 360);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) line(x + dx * gap, y + dy * gap, x + dx * (gap + 7), y + dy * (gap + 7));
    } else { // blade: a short arc showing reach
      arc(x, y, 12, Math.PI * 0.15, Math.PI * 0.85, INK, 2);
    }
    g.fillStyle = INK; g.fillRect(x - 1, y - 1, 2, 2);

    // Brackets: the grapple will reach what you are looking at. That is nearly always so, and often it is somebody you are shooting at,
    // so they are only a hint: thin, see-through and without the dark edge everything else has
    if (p.grapple || (p.grappleCd <= 0 && p.grappleTarget(match))) {
      const r = p.grapple ? 17 : 22;
      g.save();
      g.globalAlpha = p.grapple ? 0.5 : 0.28; g.strokeStyle = p.grapple ? RED : INK; g.lineWidth = 1.5;
      g.beginPath();
      for (const s of [-1, 1]) { g.moveTo(x + s * (r - 5), y - 7); g.lineTo(x + s * r, y - 7); g.lineTo(x + s * r, y + 7); g.lineTo(x + s * (r - 5), y + 7); }
      g.stroke(); g.restore();
    } else if (missT > 0) text('OUT OF RANGE', x, y + 78 + under(p), 12, DIM, 'center');

    // Parry window ring. Thick while the timing would still be perfect.
    if (p.parryT > 0) {
      const k = p.parryT / p.blade.window, perfect = p.parryAge <= p.blade.perfect;
      arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + k * 6.283, INK, perfect ? 6 : 3);
    }
    if (parryT > 0) arc(x, y, 34 + (0.3 - parryT) * 160, 0, 6.283, `rgba(255,255,255,${parryT / 0.3})`, 2);

    // Under the crosshair: parry ready, then dash charges. Red: one more that catches nothing would tire you out. Hollow: you can't
    const ready = p.parryCd <= 0, by = y + 50, able = !p.helpless && !tired;
    g.save();
    g.translate(x - 42, by + 2); g.rotate(Math.PI / 4);
    g.fillStyle = EDGE; g.fillRect(-5, -5, 10, 10);
    g.fillStyle = stunned || tired || p.tiring ? RED : INK; g.globalAlpha = ready || !able ? 1 : 0.3; g.fillRect(-4, -4, 8, 8);
    g.globalAlpha = 1;
    if (!able) { g.fillStyle = '#0a0a0d'; g.fillRect(-2.5, -2.5, 5, 5); }
    g.restore();
    if (reeling) { // your slash was parried. Short, so no more than this
      bar(x - 60, by + 16, 120, 6, p.reelT / C.parry.stagger, INK);
      text('PARRIED', x, by + 35, 14, bal.nudge > 0.3 ? DIM : INK, 'center', 700);
    } else if (tired) {
      const n = calm.matches ? 0 : Math.sin(clock * 90) * bal.nudge * 4;
      bar(x - 60 + n, by + 16, 120, 6, 1 - p.fatigueT / C.instability.fatigue, bal.nudge > 0.3 ? INK : RED);
      text('PARRY FATIGUE', x + n, by + 35, 14, bal.nudge > 0.3 ? RED : INK, 'center', 700);
    }
    for (let i = 0; i < C.dash.charges; i++) {
      const fill = i < p.dashCharges ? 1 : i === p.dashCharges ? p.dashRe / C.dash.recharge : 0;
      bar(x - 28 + i * 30, by, 26, 4, fill, fill === 1 ? INK : DIM);
    }

    if (hit.t > 0) {
      const r = 9 + (hit.kill ? 5 : 0), c = hit.head ? RED : INK; // red is for the head only, a kill is larger
      for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) line(x + sx * r, y + sy * r, x + sx * (r + 9), y + sy * (r + 9), c, hit.kill ? 3 : 2);
    }
  }

  // ---------- Instability ----------
  const under = (p) => (p.helpless || p.fatigueT > 0 ? 34 : 0); // how much lower other words go, to make room for what this adds under the crosshair
  const hue3 = (k) => `rgb(${[[236, 255], [236, 51], [240, 71]].map(([a, b]) => Math.round(a + (b - a) * k)).join()})`; // from white to red
  const soft = (v, a, b) => { const k = TV.clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  // A bar that grows from its middle, both ways
  function middleBar(cx, y, half, ht, v, color, back = true) {
    if (back) { g.fillStyle = EDGE; g.fillRect(cx - half - 1, y - 1, half * 2 + 2, ht + 2); g.fillStyle = 'rgba(236,236,240,.14)'; g.fillRect(cx - half, y, half * 2, ht); }
    g.fillStyle = color; g.fillRect(cx - half * v, y, half * 2 * v, ht);
  }

  // Yours, along the top. Once you are destabilized it is the time left instead
  function balance(p, match, m, dt) {
    if (bal.who !== p) bal = { ...STILL, who: p }; // back in the fight
    const I = C.instability, stunned = p.stunT > 0, v = stunned ? p.stunT / I.broken : p.instability, hot = stunned || p.fatigueT > 0 || v >= I.brink;
    bal.v += (v - bal.v) * (1 - Math.exp(-dt * 13));
    bal.tail = Math.max(bal.v, bal.tail - dt * 0.5);
    bal.glow = Math.max(0, bal.glow - dt * 3.5); bal.kick = Math.max(0, bal.kick - dt * 4); bal.nudge = Math.max(0, bal.nudge - dt * 4); bal.free = Math.max(0, bal.free - dt * 1.5);
    bal.seen = TV.clamp(bal.seen + (v > 0.004 || hot || bal.free > 0 ? dt * 9 : -dt * 3), 0, 1);
    const y = m + (match.boss ? 132 : 78);
    if (!bal.seen || ((match.vigil.warned || warned) && y + 46 > turnY)) return; // out there, the shot matters more
    const half = Math.min(260, w * 0.21), quiet = calm.matches, cx = w / 2 + (quiet ? 0 : Math.sin(clock * 83) * (bal.kick * 6 + bal.nudge * 4 + (hot && !stunned ? 0.8 : 0)));
    const red = stunned ? 1 : soft(bal.v, 0.35, 0.95), tone = hue3(Math.max(0, red - bal.glow * 0.9)), fat = bal.glow * 3, ht = 7 + fat, top = y - fat / 2;
    g.globalAlpha = bal.seen;
    middleBar(cx, top, half, ht, 0, INK);
    if (bal.tail > bal.v + 0.004) middleBar(cx, top, half, ht, bal.tail, 'rgba(255,255,255,.5)', false);
    middleBar(cx, top, half, ht, bal.v, tone, false);
    for (const s of [-1, 1]) {
      line(cx + s * half, y - 5, cx + s * half, y + 12, hot ? RED : DIM, 2);
      if (bal.v > 0.01) line(cx + s * half * bal.v, y - 4, cx + s * half * bal.v, y + 11, bal.glow > 0.05 ? '#fff' : tone, 2);
    }
    if (bal.free > 0) { // an elimination: it flies apart
      const k = 1 - bal.free, a = bal.free * bal.seen;
      g.globalAlpha = a; g.fillStyle = '#fff';
      for (const s of [-1, 1]) g.fillRect(cx + s * half * k - 20 * bal.free, y - 1, 40 * bal.free, 9);
      text('STEADY', cx, y + 23, 16, INK, 'center', 700);
    } else {
      const pulse = hot && !quiet ? 0.8 + 0.2 * Math.sin(clock * 11) : 1;
      g.globalAlpha = bal.seen * pulse;
      if (!stunned || y + 40 < h / 2 - 170 || p.stunT < I.broken - 1.9) text(stunned ? 'DESTABILIZED' : 'INSTABILITY', cx, y + 23, 14, hot ? RED : INK, 'center', hot ? 700 : 600); // in a small window the big one is in its place
    }
    g.globalAlpha = 1;
  }

  // Destabilized: the crosshair is in pieces, which drift back together as the time runs out
  function shattered(p, x, y) {
    const left = p.stunT / C.instability.broken, k = left ** 1.4, n = 7, r = 44, first = TV.clamp((left - 0.93) / 0.07, 0, 1), still = calm.matches;
    const tone = hue3(soft(left, 0, 0.25));
    for (let i = 0; i < n; i++) {
      const seed = Math.sin(i * 41.3 + 2) * 0.5 + 0.5, a = (i + 0.5) / n * 6.283 + (still ? 0 : (seed - 0.5) * k * 0.7 + Math.sin(clock * 0.9 + i) * 0.05 * k), out = k * (10 + seed * 34), half = Math.PI / n;
      g.save();
      g.translate(x + Math.cos(a) * (r + out), y + Math.sin(a) * (r + out)); g.rotate(a + (seed - 0.5) * 2.6 * k);
      arc(-r, 0, r, -half, half, tone, 3);
      g.restore();
    }
    text(p.stunT.toFixed(1), x, y + 80, 22, tone, 'center', 700);
    // What happened, for long enough to read it. After that the view is yours: you have to get away
    const s = still ? 0 : first * 9, up = y - 132, say = soft(p.stunT, C.instability.broken - 1.9, C.instability.broken - 1.5);
    if (!say) return;
    if (s) { g.globalAlpha = 0.7; text('DESTABILIZED', x - s, up + s * 0.3, 34, '#fff', 'center', 700); }
    g.globalAlpha = say;
    text('DESTABILIZED', x + s, up, 34, RED, 'center', 700);
    text('No room left for that clash', x, up + 31, 16, INK, 'center', 600);
    text('Can\'t attack or parry', x, up + 52, 16, INK, 'center', 600);
    g.globalAlpha = 1;
  }

  // And the edges of the view crack. Each crack is a path from a point on the edge towards the middle, in shares of the smaller side
  const CRACKS = (() => {
    let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647, wander = (d, side, n, step, turn) => { const l = [[d, side]]; for (let i = 0; i < n; i++) { d += step * (0.4 + r()); side += (r() - 0.5 + turn) * step * 1.1; l.push([d, side]); } return l; };
    return Array.from({ length: 13 }, (_, i) => {
      const main = wander(0, 0, 6, 0.045, (r() - 0.5) * 0.7), at = main[2 + Math.floor(r() * 2)];
      return { at: (i + r() * 0.7) / 13, lines: [main, wander(at[0], at[1], 3, 0.035, r() < 0.5 ? 1.1 : -1.1)] };
    });
  })();
  function cracks(p) {
    if (p.stunT <= 0) return;
    const left = p.stunT / C.instability.broken, small = Math.min(w, h), reach = Math.min(1, (1 - left) * 40) * (0.25 + 0.75 * left ** 0.7);
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const c of CRACKS) {
      let q = c.at * 2 * (w + h), x, y; // once round the edge
      if (q < w) { x = q; y = 0; } else if ((q -= w) < h) { x = w; y = q; } else if ((q -= h) < w) { x = w - q; y = h; } else { x = 0; y = h - (q - w); }
      const l = Math.hypot(w / 2 - x, h / 2 - y), ux = (w / 2 - x) / l, uy = (h / 2 - y) / l;
      for (const path of c.lines) for (const [tone, off, wide] of [['rgba(0,0,0,.55)', 1.5, 2], [`rgba(232,238,248,${0.3 + 0.45 * left})`, 0, 1.2]]) {
        g.strokeStyle = tone; g.lineWidth = wide; g.beginPath();
        path.forEach(([d, side], i) => { const e = Math.min(d, reach * 0.34), px = x + (ux * e - uy * side) * small + off, py = y + (uy * e + ux * side) * small + off; if (i) g.lineTo(px, py); else g.moveTo(px, py); });
        g.stroke();
      }
    }
  }

  // Duelists you have shaken: once this is full they are wide open
  function shaken(match) {
    for (const b of match.bots) {
      if (!(b.instability > 0.02) || b.type === 'rival') continue;
      const s = TV.Render.project(b.pos.x, b.pos.y + b.h + 0.35, b.pos.z);
      if (s.on) middleBar(s.x * w, s.y * h, 24, 4, Math.min(1, b.instability), hue3(soft(b.instability, 0.2, 0.9)));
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
      const d = v.line(p), l = p.look(), faced = -(d.x * l.x + d.y * l.y + d.z * l.z) > C.parry.facing, now = v.left <= p.blade.window;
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
    const y = turnY = Math.min(Math.max(h * 0.17, 168), cy - out - 78);
    text('TURN BACK', cx, y, 34, RED, 'center', 700);
    text(say, cx, y + 30, 16, INK, 'center', 600);
  }
  // The kraken, see kraken.js. Pale, because red means other things already. It has you: cut yourself free. Or something is about to come down where
  // you stand. What it throws can be parried, and the ring closes for that as it does for a shot from the Vigil
  const SEA = '#bfe6ee';
  function kraken(match) {
    const p = match.player, arm = p.held, cx = w / 2, cy = h / 2, y = Math.max(Math.min(Math.max(h * 0.17, 168), cy - 150), margin() + 72), keys = !thumbs(), off = arm || match.vigil.warned || match.holding, hunter = off ? null : match.kraken.hunter, r = off ? null : match.kraken.ringAt(p.pos);
    warned = !!(arm || hunter || r);
    if (!warned) return;
    turnY = y;
    if (arm) {
      const wide = Math.min(240, w * 0.34), blade = p.blade.name.toLowerCase();
      text('IT HAS YOU', cx, y, 34, SEA, 'center', 700);
      if (p.weapon === 1) cue([...(keys ? [{ do: 'fire' }] : []), 'Cut yourself free'], cx, y + 30, 16, INK, 'center', 600);
      else cue([...(keys ? [{ do: TV.Pad.on ? 'swap' : p.first === 1 ? 'first' : 'second' }] : []), `Draw your ${blade} and cut yourself free`], cx, y + 30, 16, INK, 'center', 600);
      bar(cx - wide / 2, y + 50, wide, 6, arm.hp / C.kraken.grab.strong, SEA);
      return;
    }
    if (!r) {
      // Where its end is, seen from you, and how much of it is left
      const { q, hp } = hunter.arm, x = q.x - p.pos.x, z = q.z - p.pos.z, a = Math.atan2(x * Math.sin(p.yaw) + z * Math.cos(p.yaw), x * Math.cos(p.yaw) - z * Math.sin(p.yaw)), k = TV.clamp(1 - hunter.far / 22, 0, 1), wide = Math.min(200, w * 0.3);
      text(`IT'S REACHING FOR YOU`, cx, y, 34, SEA, 'center', 700);
      text('Shoot it, slash it, or outrun it', cx, y + 30, 16, INK, 'center', 600);
      bar(cx - wide / 2, y + 50, wide, 6, hp / C.kraken.grab.nerve, SEA);
      arc(cx, cy, Math.min(74, cy - y - 72), a - 0.3 - k * 0.3, a + 0.3 + k * 0.3, SEA, 3 + k * 5);
      return;
    }
    text('GET OUT OF THE RING', cx, y, 34, SEA, 'center', 700);
    const faced = p.faces(r.dir), now = r.left <= p.blade.window;
    cue(faced ? ['or', ...(keys ? [{ do: 'parry' }] : []), 'parry it as it lands'] : ['or face it, and parry it as it lands'], cx, y + 30, 16, INK, 'center', 600);
    if (faced) arc(cx, cy, 34 + Math.max(0, r.left) * Math.min(66, (cy - y - 84) / 1.65), 0, 6.283, now ? '#fff' : SEA, now ? 4 : 2);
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
      if (on) text(p.weapon === 1 ? 'FINISH' : `DRAW ${p.blade.name}`, x, y + r + 20, 16, RED, 'center', 700);
    }
  }

  // ---------- Kill feed, top right. Newest at the bottom. ----------
  // Online, a name is { name, ally } instead of one of these.
  const NAMES = { you: 'YOU', gunner: 'GUNNER', duelist: 'DUELIST', sniper: 'SNIPER', rival: 'KESTREL', vigil: 'VIGIL', kraken: 'KRAKEN' };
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
    dagger: [17, () => { stroke([-6, 6], [-2, 1.5]); stroke([-5, -1], [1, 4]); shape([[-3.5, -0.5], [7, -7], [0.5, 3.5]]); }],
    finisher: [22, () => { sword(1); sword(-1); }], // crossed blades
    kraken: [22, () => { for (const [wide, a, b] of [[4, 0, 0.45], [3, 0.4, 0.75], [2, 0.7, 1]]) { g.lineWidth = wide; stroke(...Array.from({ length: 12 }, (_, i) => { const q = a + (b - a) * i / 11; if (q < 0.5) return [-9 + q * 14, 8 - q * 2 - Math.sin(q * 3.14) * 9]; const t = (q - 0.5) * 2, r = 6.5 - t * 4.2, n = 2.6 + t * 5.4; return [4 + Math.cos(n) * r, -2 + Math.sin(n) * r]; })); } }], // an arm with its end rolled up
    parry: [20, () => { stroke([8, 5], [8, -3], [-6, -3]); shape([[-10, -3], [-4, -8], [-4, 2]]); }], // sent back
    head: [18, () => { g.beginPath(); g.arc(0, 0, 5, 0, 6.283); g.stroke(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) stroke([x * 3, y * 3], [x * 8, y * 8]); }],
  };

  function killFeed(m, top = m) {
    const size = 15, row = 28, gap = 8, room = Math.max(2, Math.floor((h / 2 - 140 - top) / (row + 4))); // in a low window it stays above killMarks
    kills.slice(-room).forEach((k, i) => {
      const y = top + i * (row + 4), mine = k.who === 'you';
      const icons = k.way === 'fall' ? [] : [k.finisher ? 'finisher' : k.blade === 'dagger' ? 'dagger' : k.way, ...(k.head ? ['head'] : [])].filter((n) => ICONS[n]);
      const parts = [
        ...(k.by ? [{ name: k.by }] : []), ...icons.map((icon) => ({ icon })), { name: k.who }, ...(k.way === 'fall' ? [{ plain: 'FELL' }] : []),
      ];
      g.font = `700 ${size}px ${FONT}`;
      for (const q of parts) q.w = q.icon ? ICONS[q.icon][0] : g.measureText(q.plain || called(q.name)).width;
      const wide = parts.reduce((a, q) => a + q.w + gap, 20 - gap);
      const slide = calm.matches ? 0 : Math.max(0, 1 - k.age / 0.14) * 40;
      let x = w - m - inset - wide + slide;
      g.globalAlpha = Math.min(1, (C.killFeed - k.age) * 2, k.age / 0.08);
      g.fillStyle = mine ? 'rgba(92,8,20,.85)' : 'rgba(8,8,11,.72)'; g.fillRect(x, y, wide, row);
      if (mine || k.by === 'you') { g.fillStyle = mine ? RED : INK; g.fillRect(x + wide - 3, y, 3, row); }
      x += 10;
      for (const q of parts) {
        if (q.icon) {
          g.save(); g.translate(x + q.w / 2, y + row / 2);
          g.fillStyle = g.strokeStyle = q.icon === 'head' ? RED : INK; g.lineWidth = 2; g.lineCap = 'round'; // red for the head, as everywhere
          ICONS[q.icon][1]();
          g.restore();
        } else text(q.plain || called(q.name), x, y + row / 2 + 1, size, q.plain ? INK : hue(q.name), 'left', 700);
        x += q.w + gap;
      }
      g.globalAlpha = 1;
    });
  }

  // Your own kills, up and to the right of the crosshair: a skull and who it was, both red for the head as the hit marker is. The
  // newest is always in the same place and pushes the ones before it up
  const SKULL = [[-6, -10], [6, -10], [10, -5], [10, 1], [7, 5], [6, 10], [-6, 10], [-7, 5], [-10, 1], [-10, -5]], ROW = 28, MARKS = 3;
  function skull(color) {
    g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = EDGE;
    g.beginPath(); SKULL.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke();
    g.fillStyle = color; g.fill();
    g.fillStyle = '#0a0a0c';
    for (const k of [-1, 1]) shape([[k * 7, -3], [k * 1.8, -1], [k * 2.6, 3], [k * 6.4, 2.4]]);
    shape([[0, 2.6], [1.5, 5.4], [-1.5, 5.4]]);
    for (const x of [-3, 0, 3]) g.fillRect(x - 0.5, 7, 1, 3);
  }
  function killMarks(dt) {
    const x = w / 2 + Math.min(74, w * 0.11), y = h / 2 - 50;
    const seen = h < 460 ? marks.slice(-1) : marks;
    seen.forEach((k, i) => {
      const old = seen.length - 1 - i, pop = calm.matches ? 0 : Math.max(0, 1 - k.age / 0.12);
      k.up += (old * ROW - k.up) * (calm.matches ? 1 : 1 - Math.exp(-dt * 22));
      g.font = `700 19px ${FONT}`;
      const fit = Math.min(1, (w - 10 - x) / (g.measureText(k.name).width + 20)); // a long name on a narrow screen
      g.save();
      g.globalAlpha = Math.min(1, k.age / 0.05, (C.killMark - k.age) / 0.35) * (old ? 0.55 : 1);
      g.translate(x, y - k.up); g.scale(fit * (1 + pop * 0.5), fit * (1 + pop * 0.5));
      g.save(); g.scale(1.15, 1.15); skull(k.head ? RED : INK); g.restore();
      text(k.name, 20, 1, 19, k.head ? RED : INK, 'left', 700);
      g.restore();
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
    if (b.state === 'stagger') return;
    if (b.instability > 0.02) middleBar(w / 2, y + 13, wd / 2, 4, Math.min(1, b.instability), hue3(soft(b.instability, 0.2, 0.9)));
    if (b.instability + b.k.clash >= 1) text('ALMOST DESTABILIZED', w / 2, y + 29, 12, INK, 'center', 600);
  }

  const clockText = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

  function onlineHead(match, m) {
    const R = match.rules, cx = w / 2, me = match.me, playing = ['count', 'live', 'end'].includes(match.phase);
    if (match.ping !== null) text(`${match.ping} MS`, m + inset, corner(m) + 4, 13, match.ping > 120 ? RED : DIM, 'left', 600);
    if (match.phase === 'count' && match.t > C.lead) { // you have chosen, the others are still at it
      const n = match.here.filter((p) => !match.picked.has(p.id)).length;
      if (!match.holding && n) text(`WAITING FOR ${n} MORE TO CHOOSE`, cx, h * 0.41, 20, INK, 'center', 700);
    } else if (match.phase === 'count' && !match.holding) text(String(Math.max(1, Math.ceil(match.t))), cx, h * 0.41, 72, INK, 'center', 700);
    if (match.phase === 'wait' || match.phase === 'soon') {
      const n = match.people.size, missing = [...match.people.values()].filter((p) => !p.in);
      const need = match.teams && match.pub ? R.max : Math.max(2, n);
      const left = Math.ceil(match.queueT), comp = match.stands && match.phase === 'wait' && !match.fill;
      const say = comp ? (left > 0 ? `SEARCHING ${clockText(left)}` : 'BOTS ARE JOINING') : match.phase === 'soon' ? `STARTING IN ${Math.max(1, Math.ceil(match.t))}` : match.looking ? 'LOOKING FOR A MATCH' : 'WAITING FOR PLAYERS';
      text(match.comp ? `COMPETITIVE ${R.name.toUpperCase()}` : R.name.toUpperCase(), cx, m + 4, 18, INK, 'center', 700);
      text(match.code ? `CODE ${match.code}` : `${n} OF ${match.pub ? need : R.max} PLAYERS`, cx, m + 28, 13, DIM, 'center', 600);
      if (title.t <= 0) {
        text(say, cx, h * 0.25, 28, INK, 'center', 700);
        text(comp ? `${match.comp ? 'Players of about your rank' : 'Other players on phones'}. Bots fill the empty places when the time is up.` : match.phase === 'wait' && missing.length ? `Not ready: ${missing.map((p) => p.name).join(', ')}` : 'Warm up. Nothing counts yet.', cx, h * 0.25 + 32, 15, DIM, 'center', 500);
      }
      return;
    }
    if (match.phase === 'over' && match.canReturn && !thumbs()) cue(['Press', { do: 'lobby' }, 'to return everyone to the lobby'], cx, h - m - 14, 16, INK, 'center', 600);
    if (!playing) return;
    if (match.phase === 'end' && match.t < 0 && !match.player.dead) text('Next round after the kill cam', cx, h * 0.27, 17, INK, 'center', 600);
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

  // ---------- The kill cam, see replay.js ----------
  const WAYS = { pistol: 'WITH A PISTOL', rifle: 'WITH A RIFLE', parry: 'WITH YOUR OWN SHOT', katana: 'WITH A KATANA', dagger: 'WITH A DAGGER', finisher: 'WITH A FINISHER' };
  function killCam(match, m) {
    const R = TV.Replay, { by, you } = R, strip = Math.max(64, h * 0.1), y = h - strip / 2, wide = w > 700;
    g.fillStyle = 'rgba(6,6,9,.94)'; g.fillRect(0, 0, w, strip); g.fillRect(0, h - strip, w, strip);
    g.fillStyle = 'rgba(236,236,240,.14)'; g.fillRect(0, h - strip, w, 3); g.fillStyle = RED; g.fillRect(0, h - strip, w * R.done, 3);
    if (you && !by.alone) { const s = TV.Render.project(you.pos.x, you.pos.y + you.h + 0.4, you.pos.z); if (s.on) text('YOU', s.x * w, s.y * h, 15, INK, 'center', 700); }
    const way = by.how.fin ? 'finisher' : by.how.m ? by.kit.blade : by.how.rf ? 'parry' : by.kit.gun;
    const alone = { fall: ['YOU FELL', TV.World.fatal ? 'UNDER THE TRAIN' : 'OUT OF THE MAP'], vigil: ['THE VIGIL', 'GOT YOU OUT OF BOUNDS'], kraken: ['THE KRAKEN', by.how.c ? 'HIT YOU WITH A CONTAINER' : 'GOT HOLD OF YOU'] }[by.alone];
    text(alone ? alone[0] : by.name.toUpperCase(), w / 2, y - 9, 24, FOE, 'center', 700);
    text(alone ? alone[1] : `GOT YOU ${WAYS[way] || ''}${by.how.h ? ', TO THE HEAD' : ''}`.trim(), w / 2, y + 15, 13, INK, 'center', 600);
    if (wide) text('KILL CAM', m + inset, y, 18, RED, 'left', 700);
    if (thumbs()) text('TAP TO SKIP', w - m - inset, y, 15, INK, 'right', 700); else if (!TV.Pick.open) { cue([{ do: TV.Pad.on ? 'jump' : 'fire' }, ...(wide && !TV.Pad.on ? ['OR', { do: 'jump' }] : []), 'TO SKIP'], w - m, wide ? y - 12 : h - strip - 16, 14, INK, 'right', 600); if (wide) cue([{ do: 'kit' }, 'TO CHANGE LOADOUT'], w - m, y + 13, 13, DIM, 'right', 600); }
  }

  function downNote(match, m) {
    const by = match.killer, watch = match.watch;
    if (watch) {
      text(`WATCHING ${watch.name.toUpperCase()}`, w / 2, h - m - 40, 18, ALLY, 'center', 700);
      cue(match.allies.filter((p) => !p.bot.dead).length > 1 ? (thumbs() ? ['Tap for the next team-mate'] : [{ do: 'fire' }, 'for the next team-mate']) : ['You are back next round'], w / 2, h - m - 14, 14, DIM, 'center', 500);
      return;
    }
    if (match.phase === 'live' || by) text('DOWN', w / 2, h / 2, 64, RED, 'center', 700);
    if (by) text(`${by.name.toUpperCase()} GOT YOU`, w / 2, h / 2 + 48, 17, INK, 'center', 600);
    const left = match.rules.respawn - match.downT;
    if (match.phase === 'live' && !match.recap) text(match.teams ? 'You are back next round' : `Back in ${Math.max(1, Math.ceil(left))}`, w / 2, h / 2 + 76, 15, DIM, 'center', 500);
  }

  // Bottom right: what you carry, with the keys for it, then ammo or combo
  function arms(p, right, by, free) { // free: can you change your loadout now?
    const pad = TV.Pad.on, keys = pad || !TV.Touch.on;
    const carried = [p.first, 1 - p.first], other = Object.values(C.loadouts).find((k) => k !== p.loadout);
    let sx = right;
    for (let i = 1; i >= 0; i--) {
      const on = p.weapon === carried[i], name = carried[i] ? p.blade.name : p.gun.name, what = pad ? (on ? '' : 'swap') : keys ? ['first', 'second'][i] : '';
      const tw = cue([...(what && TV.Keys.of(pad ? 'pad' : 'key', what).length ? [{ do: what }] : []), name], sx, by - 78, 13, on ? INK : DIM, 'right', on ? 700 : 500);
      if (on) { g.fillStyle = RED; g.fillRect(sx - tw, by - 66, tw, 2); }
      sx -= tw + 18;
    }
    if (free && keys) cue([{ do: 'kit' }, other.name.toUpperCase()], sx - 8, by - 78, 13, DIM, 'right', 500);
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
  }

  function gauges(p, match) {
    const m = margin(), by = h - m;
    const practice = match.mode === 'practice', low = p.hp <= 30;
    if (practice) { if (!TV.Touch.on) text('NO DAMAGE', m, by - 18, 20, DIM, 'left', 700); } else { // on a phone the thumb is there, so it is at the top instead
      const x = TV.Touch.on ? w / 2 - 216 : m; // out from under the left thumb
      text(String(Math.ceil(p.hp)), x, by - 34, 46, low ? RED : INK, 'left', 700);
      bar(x, by - 6, TV.Touch.on ? 116 : 200, 5, p.hp / C.player.hp, low ? RED : INK);
    }

    if (!match.holding) arms(p, TV.Touch.on ? w / 2 + 88 : w - m, by, match.choosable); // nothing in your hands yet

    if (practice) {
      text(`PARRIES ${match.parries}`, w / 2, m + 4, 18, INK, 'center', 700);
      text(`${match.perfects} perfect${TV.Touch.on ? ', nothing hurts you here' : ''}`, w / 2, m + 28, 13, DIM, 'center', 500);
      if (!danceT && !TV.Touch.on) {
        cue([{ do: 'foe' }, `change target (${match.practiceType})`], w / 2, h - m - 4, 13, DIM, 'center', 500);
        text('Leave the arena to practise against the Vigil', w / 2, h - m - 30, 13, DIM, 'center', 500);
      }
      if (match.boss) bossBar(match.boss, m);
    } else if (match.online) onlineHead(match, m);
    else {
      text(match.wave ? `WAVE ${match.wave}` : 'STAND BY', w / 2, m + 4, 18, INK, 'center', 700);
      const n = match.hostiles;
      const sub = n ? `${n} hostile${n === 1 ? '' : 's'} left` : match.holding ? '' : `Next wave in ${Math.max(1, Math.ceil(match.breakT))}`;
      text(sub, w / 2, m + 28, 13, DIM, 'center', 500);
      const y = corner(m), x = m + inset;
      text(match.score.toLocaleString(), x, y + 4, 22, INK, 'left', 700);
      stylePanel(match, x, y + 34);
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
      right = match.comp ? 'COMPETITIVE' : `NEXT MATCH IN ${Math.max(0, Math.ceil(match.t))}`;
    }
    text(head, PAD, 40, 28, over && head.startsWith('YOU WIN') ? RED : INK, 'left', 700);
    text(right, BW - PAD, 40, 16, DIM, 'right', 600);
    const cols = [['PLAYER', PAD, 'left'], ['KILLS', 262, 'right'], ['DEATHS', 332, 'right'], ['PARRIES', 406, 'right'], [match.comp ? 'RANK' : 'FINISH', 474, 'right'], ['TOP M/S', 546, 'right'], ['PING', BW - PAD, 'right']];
    const row = (p) => ({ mark: p.id === match.meId, cells: [p.name.toUpperCase(), p.kills, p.deaths, p.st[0], match.comp ? TV.Ranks.of(p.rp).short : p.st[2], p.st[3], p.id === 0 ? 'HOST' : p.ai ? 'BOT' : p.ping === null ? '-' : p.ping] });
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
    for (const k of marks) k.age += dt;
    marks = marks.filter((k) => k.age < C.killMark);

    speedLines(p); if (!p.dead && match.phase !== 'over') cracks(p);
    if (match.mode !== 'practice' && p.hp <= 30 && !p.dead) {
      const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.38, w / 2, h / 2, Math.hypot(w, h) / 2);
      v.addColorStop(0, 'rgba(160,10,25,0)'); v.addColorStop(1, `rgba(160,10,25,${0.22 + Math.sin(clock * 5) * 0.06})`);
      g.fillStyle = v; g.fillRect(0, 0, w, h);
    }
    const cam = p.dead && TV.Replay.on && !runs;
    if (cam) killCam(match, margin());
    killFeed(margin(), cam ? Math.max(64, h * 0.1) + 16 : undefined);
    if (p.dead) {
      const m = margin();
      if (!match.online) {
        text('DOWN', w / 2, h / 2, 64, RED, 'center', 700);
        if (match.killer) text(`${match.killer.name.toUpperCase()} GOT YOU`, w / 2, h / 2 + 48, 17, INK, 'center', 600);
        if (runs) scoreboard(match, runs);
        return;
      }
      if (cam) { onlineHead(match, Math.min(m, 20)); return; }
      if (match.watch) tags(match);
      if (!runs && !match.holding && match.phase !== 'over') downNote(match, m);
      onlineHead(match, m);
      if (runs || match.phase === 'over') scoreboard(match, runs); else if (!match.holding) banners();
      return;
    }
    if (match.online && match.phase === 'over') { onlineHead(match, margin()); scoreboard(match, runs); return; }
    if (match.online) tags(match);
    vigil(match, dt);
    kraken(match);
    shaken(match);
    threats(match);
    openings(p, match);
    if (!runs && !match.holding && !p.emote && !TV.Wheel.open) { crosshair(p, match); speedTape(p); killMarks(dt); }
    danceT = p.emote ? Math.min(1, danceT + dt * 5) : Math.max(0, danceT - dt * 8);
    if (danceT > 0 && !runs && !TV.Wheel.open) dancing(p);
    gauges(p, match);
    balance(p, match, margin(), dt);
    if (song.t > 0 && !TV.Pick.open) { // the cards would hide half of it
      song.t -= dt;
      const m = margin();
      g.globalAlpha = Math.min(1, song.t * 2);
      if (!TV.Touch.on) text(`NOW PLAYING  ${song.name}`, m, h - m - 76, 13, INK, 'left', 600);
      else if (!kills.length) text(`NOW PLAYING  ${song.name}`, w - m - inset, m + 4, 12, INK, 'right', 600);
      g.globalAlpha = 1;
    }
    if (runs) { scoreboard(match, runs); return; }
    if (!match.holding && !TV.Wheel.open) banners(under(p)); // the pop-up says it all, see pick.js
  }

  // What you are dancing, and how to stop. The rest of the time there is only you
  function dancing(p) {
    if (p.emote) dance = TV.Emotes.LIST[p.emote.id];
    const y = h - (TV.Touch.on ? 178 : Math.max(64, h * 0.12)); // on a phone health and ammunition are close together
    g.save();
    g.globalAlpha = danceT;
    text(dance.name.toUpperCase(), w / 2, y, 30, INK, 'center', 700);
    cue(thumbs() ? ['DRAG TO LOOK AROUND, MOVE TO STOP'] : [TV.Pad.on ? 'RIGHT STICK TO LOOK AROUND,' : 'MOUSE TO LOOK AROUND,', { do: 'emotes' }, 'TO STOP'], w / 2, y + 27, 13, DIM, 'center', 600);
    g.restore();
  }

  function banners(low = 0) {
    if (title.t > 0) {
      g.globalAlpha = Math.min(1, title.t * 2);
      text(title.text, w / 2, h * 0.27, title.size || 52, title.red ? RED : INK, 'center', 700);
      if (title.sub) text(title.sub, w / 2, h * 0.27 + 42, 17, INK, 'center', 600);
      g.globalAlpha = 1;
    }
    if (callout.t > 0) {
      g.globalAlpha = Math.min(1, callout.t * 4);
      const big = callout.tone === 'perfect';
      text(callout.text, w / 2, h / 2 + (TV.Touch.on ? 82 : 104) + low, big ? 28 : 18, callout.tone === 'warn' || big ? RED : INK, 'center', 700);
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
  TV.on('kraken', (e) => {
    if (e.what === 'wound' && e.of) hit = { t: 0.12 };
    else if (e.what === 'ships') say('IT HAS THE SHIPS', 'plain', 2.6);
    else if (e.mine && e.what === 'free') say('CUT LOOSE', 'good', 1.2);
    else if (e.mine && e.what === 'cut') say('CUT IN TWO', 'good', 1.2);
    else if (e.mine && e.what === 'severed') say('DRIVEN BACK', 'good', 1.2);
  });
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
  TV.on('staggered', (e) => { if (e.full) say(`${NAMES[e.bot.type]} DESTABILIZED`, 'perfect', 1); }); // otherwise your parry is the news
  TV.on('clash', (e) => { if (e.far) return; bal.glow = 1; bal.kick = 0.8; say(e.guarded ? 'GUARDED' : 'CLASH', 'plain', 0.6); });
  TV.on('wasted', () => { bal.glow = 1; });
  TV.on('fatigued', () => { bal.glow = 2; bal.kick = 1; });
  TV.on('refused', () => { bal.nudge = 1; });
  TV.on('destabilized', () => { bal.glow = 2; bal.kick = 1; callout.t = 0; });
  TV.on('parriedBack', () => { callout.t = 0; });
  TV.on('recovered', () => { bal.free = 1; });
  TV.on('bossDown', (e) => { if (!e.practice) banner('KESTREL DOWN', '', 2.6, true, 64); });
  TV.on('slain', (e) => { kills = [...kills, { ...e, age: 0 }].slice(-KEEP); if (e.by === 'you' && e.who !== 'you') marks = [...marks, { name: called(e.who), head: e.head, age: 0, up: 0 }].slice(-MARKS); });
  TV.on('style', (e) => { feed.unshift({ ...e, t: 2.4 }); feed.length = Math.min(feed.length, 4); });
  TV.on('rank', (e) => { if (e.up) rankT = 0.35; });
  TV.on('round', (e) => banner(e.point ? 'MATCH POINT' : (e.title || `ROUND ${e.n}`).toUpperCase(), e.sub, 2.4, e.point));
  TV.on('fight', () => { title = { t: 0 }; say('FIGHT', 'perfect', 0.8); });
  TV.on('roundEnd', (e) => banner(e.won === null ? 'DRAW' : e.won ? 'ROUND WON' : 'ROUND LOST', '', 1.8, e.won === false));

  TV.Hud = { init, reset, frame };
})();

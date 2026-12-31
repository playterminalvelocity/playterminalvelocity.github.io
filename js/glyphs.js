// Buttons as you see them: the shape of each one on Xbox, PlayStation and Nintendo controllers, keys, and a mouse with the part that you
// press lit up. Each is a list of outlines in a box 24 high, drawn from here into the page as well as onto the canvas of hud.js.
(() => {
  const NS = 'http://www.w3.org/2000/svg', FONT = '"Chakra Petch", Consolas, monospace';
  const TONE = { body: '#ececf0', dim: '#74747f', ink: '#0d0d11' }, EDGE = 'rgba(0,0,0,.7)';

  // d: an outline. f: filled with, s: or drawn as a line this thick in c. flip: the other way round, turn: by this many degrees. t: a letter, at x, y
  const fill = (d, f = 'body', o) => ({ d, f, ...o }), draw = (d, c = 'ink', s = 1.9) => ({ d, c, s }), word = (t, x, y, size) => ({ t, x, y, size });
  const ROUND = 'M12 1.500a10.500 10.500 0 1 0 0 21a10.500 10.500 0 1 0 0-21Z', PILL = 'M12 9.500a3 3 0 0 1 3 3v6.500a3 3 0 0 1-6 0v-6.500a3 3 0 0 1 3-3Z';
  const face = (...on) => ({ w: 24, on: [fill(ROUND), ...on] }), letter = (t) => face(word(t, 12, 12.700, 14));
  const bumper = (t, flip) => ({ w: 34, on: [fill('M2 17V15.500Q2.500 5.500 14 5.500H29Q32 5.500 32 8.500V16Q32 19 29 19H4Q2 19 2 17Z', 'body', { flip }), word(t, flip ? 16 : 18, 12.900, 11.500)] });
  const trigger = (t, flip) => ({ w: 27, on: [fill('M2.500 1.500H22Q25 1.500 25 4.500V16.500Q25 22.500 19 22.500H14Q7.500 22.500 6.800 15Q6.200 7 2.500 1.500Z', 'body', { flip }), word(t, flip ? 11.400 : 15.600, 11.500, 11.500)] });
  const click = (t) => ({ w: 24, on: [fill('M12 6L8 .800h8Z'), fill('M4.500 7.800H19.500Q22.200 7.800 21.600 10.300L20.900 12.700Q20.400 14.300 18.500 14.300H17V20.500Q17 22.800 14.700 22.800H9.300Q7 22.800 7 20.500V14.300H5.500Q3.600 14.300 3.100 12.700L2.400 10.300Q1.800 7.800 4.500 7.800Z'), word(t, 12, 15.200, 11.500)] });
  const stick = (t) => ({ w: 24, on: [fill(ROUND, 'dim'), fill('M12 4.800a7.200 7.200 0 1 0 0 14.400a7.200 7.200 0 1 0 0-14.400Z'), word(t, 12, 12.600, 11)] });
  const cross = (turn) => ({ w: 24, on: [fill('M8 1.500h8v6.500h6.500v8h-6.500v6.500h-8v-6.500h-6.500v-8h6.500Z', 'dim'), fill('M8 1.500h8v6.500L12 12L8 8Z', 'body', { turn })] });
  const REST = [click('L'), click('R'), cross(0), cross(180), cross(270), cross(90)];
  const VIEW = face(draw('M10 13.800H7.200V7.200H13.800V10M10.400 10.400h6.600v6.600h-6.600Z', 'ink', 1.700)), MENU = face(draw('M7.200 8.200h9.600M7.200 12h9.600M7.200 15.800h9.600'));
  const PADS = {
    xbox: [letter('A'), letter('B'), letter('X'), letter('Y'), bumper('LB'), bumper('RB', true), trigger('LT'), trigger('RT', true), VIEW, MENU, ...REST],
    play: [face(draw('M7.800 7.800l8.400 8.400M16.200 7.800l-8.400 8.400')), face(draw('M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10Z')), face(draw('M7.700 7.700h8.600v8.600h-8.600Z')), face(draw('M12 6.200l5.400 9.300h-10.800Z')),
      bumper('L1'), bumper('R1', true), trigger('L2'), trigger('R2', true),
      { w: 24, on: [fill(PILL), draw('M12 6.800V2.200M7.800 7.800L4.800 4.200M16.200 7.800L19.200 4.200', 'body', 2)] }, { w: 24, on: [fill(PILL), draw('M7 2h10M7 4.600h10M7 7.200h10', 'body', 1.400)] }, ...REST],
    nin: [letter('B'), letter('A'), letter('Y'), letter('X'), bumper('L'), bumper('R', true), trigger('ZL'), trigger('ZR', true), face(draw('M7 12h10', 'ink', 2.400)), face(draw('M7 12h10M12 7v10', 'ink', 2.400)), ...REST],
  };
  // What is printed on them, for sentences
  const SIDE = ['Left stick', 'Right stick', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'];
  const NAMES = {
    xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', ...SIDE],
    play: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', ...SIDE],
    nin: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', 'Minus', 'Plus', ...SIDE],
  };
  const STICKS = { left: stick('L'), right: stick('R') };

  const HALF = 'M11.300 1.500V10.500H3.500V9.500Q3.500 1.500 11.300 1.500Z', REAR = 'M3.500 12H20.500V14Q20.500 22.500 12 22.500Q3.500 22.500 3.500 14Z', WHOLE = 'M12 1.500Q20.500 1.500 20.500 10V14Q20.500 22.500 12 22.500Q3.500 22.500 3.500 14V10Q3.500 1.500 12 1.500Z';
  const mouse = (l, r, ...more) => ({ w: 24, on: [fill(HALF, l ? 'body' : 'dim'), fill(HALF, r ? 'body' : 'dim', { flip: true }), fill(REAR, 'dim'), ...more] });
  const badge = (t) => ({ w: 24, on: [fill(WHOLE, 'dim'), { ...fill('M1 9.500h10v12h-10Z'), c: 'ink', s: 1.400 }, word(t, 6, 15.900, 11)] });
  const up = 'M12 3.200L7.300 9h9.400Z', scroll = (...on) => ({ w: 24, on: [fill(WHOLE, 'dim'), ...on] });
  const MICE = {
    Mouse0: mouse(true, false), Mouse2: mouse(false, true), Mouse1: mouse(false, false, { ...fill('M9.500 4h5v8.500h-5Z'), c: 'ink', s: 1.400 }), Mouse3: badge('4'), Mouse4: badge('5'),
    WheelUp: scroll(fill(up), fill('M10.300 10.500h3.400v7h-3.400Z')), WheelDown: scroll(fill(up, 'body', { turn: 180 }), fill('M10.300 6.500h3.400v7h-3.400Z')), Wheel: scroll(fill(up), fill(up, 'body', { turn: 180 }), fill('M10.300 10.500h3.400v3h-3.400Z')),
  };
  const WAYS = { ArrowUp: 0, ArrowRight: 90, ArrowDown: 180, ArrowLeft: 270 };
  const box = (x, y, w, h) => `M${x + 2.500} ${y}H${x + w - 2.500}Q${x + w} ${y} ${x + w} ${y + 2.500}V${y + h - 2.500}Q${x + w} ${y + h} ${x + w - 2.500} ${y + h}H${x + 2.500}Q${x} ${y + h} ${x} ${y + h - 2.500}V${y + 2.500}Q${x} ${y} ${x + 2.500} ${y}Z`;
  const made = new Map();
  function cap(code) {
    const name = code === null ? '?' : TV.Keys.nameOf(code), id = code in WAYS ? code : name;
    if (!made.has(id)) {
      const w = name.length < 2 || code in WAYS ? 24 : name.length * 7.200 + 13, on = [fill(box(1.500, 3.500, w - 3, 19), 'dim'), fill(box(1.500, 1.500, w - 3, 18))];
      on.push(code in WAYS ? { ...draw('M12 15V6M8 9.800L12 5.800L16 9.800'), turn: WAYS[code], about: 10.500 } : word(name, w / 2, 11.200, name.length < 2 ? 14 : 12));
      made.set(id, { w, on });
    }
    return made.get(id);
  }

  // The drawing of one: dev is 'key', 'pad' or 'stick'
  const find = (dev, code) => (dev === 'stick' ? STICKS[code] : dev === 'pad' && code !== null ? PADS[TV.Pad.kind][code] : MICE[code] || cap(code));
  const nameOf = (dev, code) => (dev === 'stick' ? (code === 'left' ? SIDE[0] : SIDE[1]) : dev === 'pad' ? NAMES[TV.Pad.kind][code] : TV.Keys.nameOf(code));
  // What to press for something right now, on whatever they are using
  function now(what) {
    if (TV.Pad.on) { const l = TV.Keys.of('pad', what === 'lobby' ? 'foe' : what); return find('pad', l.length ? l[0] : null); }
    const l = TV.Keys.shown(what); return find('key', l.length ? l[0] : null);
  }

  // ---------- In the page ----------
  const make = (tag, o, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in o) if (o[k] !== undefined) e.setAttribute(k, o[k]); e.append(...kids); return e; };
  function el(dev, code) {
    const { w, on } = find(dev, code), name = code === null ? 'Not set' : nameOf(dev, code);
    return make('svg', { viewBox: `0 0 ${w} 24`, class: 'glyph', role: 'img', 'aria-label': name, style: `--w:${(w / 24).toFixed(3)}` }, ...on.map((p) => {
      if (p.t) { const t = make('text', { x: p.x, y: p.y, 'font-size': p.size, fill: TONE.ink, 'text-anchor': 'middle', 'dominant-baseline': 'central' }); t.textContent = p.t; return t; }
      const how = p.flip ? `translate(${w} 0) scale(-1 1)` : p.turn ? `rotate(${p.turn} 12 ${p.about || 12})` : undefined;
      return make('path', { d: p.d, fill: p.f ? TONE[p.f] : 'none', stroke: p.s ? TONE[p.c] : undefined, 'stroke-width': p.s, transform: how });
    }));
  }
  // Words with buttons in between: a string, or { do: 'kit' } for what does that now, or { pad: 0 } for a certain button
  function write(e, ...parts) {
    e.replaceChildren(...parts.flatMap((p) => {
      if (typeof p === 'string') return [p];
      if ('pad' in p) return [el('pad', p.pad)];
      const on = TV.Pad.on, l = on ? TV.Keys.of('pad', p.do) : TV.Keys.shown(p.do);
      return [el(on ? 'pad' : 'key', l.length ? l[0] : null)];
    }));
  }

  // ---------- On the canvas ----------
  const paths = new Map(), path = (d) => { let p = paths.get(d); if (!p) paths.set(d, p = new Path2D(d)); return p; };
  // Its left edge at x, its middle at y, this high. Says how wide it is
  const wide = (gl, high) => gl.w / 24 * high;
  function paint(g, gl, x, y, high, alpha = 1) {
    const k = high / 24;
    g.save(); g.translate(x, y - high / 2); g.scale(k, k); g.lineJoin = 'round'; g.lineCap = 'butt'; g.globalAlpha *= alpha;
    for (const edge of [true, false]) { // a dark rim first, for bright skies
      for (const p of gl.on) {
        if (p.t) { if (!edge) { g.font = `700 ${p.size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = TONE.ink; g.fillText(p.t, p.x, p.y); } continue; }
        g.save();
        if (p.flip) { g.translate(gl.w, 0); g.scale(-1, 1); } else if (p.turn) { g.translate(12, p.about || 12); g.rotate(p.turn * Math.PI / 180); g.translate(-12, -(p.about || 12)); }
        const d = path(p.d);
        if (edge) { if (p.f || p.c === 'body') { g.strokeStyle = EDGE; g.lineWidth = (p.f ? 0 : p.s) + 3; g.stroke(d); } } else {
          if (p.f) { g.fillStyle = TONE[p.f]; g.fill(d); }
          if (p.s) { g.strokeStyle = TONE[p.c]; g.lineWidth = p.s; g.stroke(d); }
        }
        g.restore();
      }
    }
    g.restore();
    return wide(gl, high);
  }

  TV.Glyphs = { NAMES, el, write, now, nameOf, wide, paint };
})();

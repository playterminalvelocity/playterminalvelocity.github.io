// The emote wheel. Hold G and it comes up over the game: push the mouse towards an emote, let go of G and you do it. What is on it is
// chosen in the Locker, on the same wheel. The pictures are art/emote-<id>.webp, made by tools/posters.js.
(() => {
  const PLACES = 8, OUT = 100, IN = 55, NS = 'http://www.w3.org/2000/svg', { sin, cos, PI } = Math, $ = (id) => document.getElementById(id);
  const PUSH = 26, FAR = 70; // how far the mouse has to go from the middle before a place lights up, and how far it counts at most, in pixels
  const LIST = TV.Emotes.LIST, IDS = Object.keys(LIST);
  let game, over, set, open = false, lit = -1, x = 0, y = 0; // lit: the place you point at, or none. x, y: where the mouse has gone
  let chosen = 0; // the place you are filling in the Locker

  // Eight places, clockwise from the top: an emote in each, or nothing. Each emote is on it once at most. New players get them all, and
  // whoever has set their own gets the ones that have come since then, in places that are empty. knew: how many there were at that time
  function clean(list, knew) {
    if (!Array.isArray(list)) return Array.from({ length: PLACES }, (_, i) => IDS[i] || '');
    const w = Array.from({ length: PLACES }, (_, i) => (IDS.includes(list[i]) && list.indexOf(list[i]) === i ? list[i] : ''));
    for (const id of IDS.slice(knew)) if (!w.includes(id) && w.includes('')) w[w.indexOf('')] = id;
    return w;
  }
  const nameOf = (id) => (id ? LIST[id].name : 'Empty');

  // ---------- Drawing one ----------
  const svg = (tag, o, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in o) e.setAttribute(k, o[k]); e.append(...kids); return e; };
  const at = (r, a) => `${(r * sin(a)).toFixed(2)} ${(-r * cos(a)).toFixed(2)}`;
  const slice = (from, to, a, b) => `M${at(to, a)}A${to} ${to} 0 0 1 ${at(to, b)}L${at(from, b)}A${from} ${from} 0 0 0 ${at(from, a)}Z`;
  function wheel() {
    const half = PI / PLACES, places = [], root = svg('svg', { viewBox: '-112 -112 224 224', class: 'wheel' });
    for (let i = 0; i < PLACES; i++) {
      const a = i * half * 2, [cx, cy] = at((OUT + IN) / 2, a).split(' ').map(Number), pic = svg('image', { x: cx - 21, y: cy - 21, width: 42, height: 42 });
      const p = svg('g', {}, svg('path', { d: slice(IN, OUT, a - half + 0.012, a + half - 0.012) }), svg('path', { class: 'rim', d: slice(OUT + 2, OUT + 5, a - half + 0.012, a + half - 0.012) }), pic);
      places.push({ p, pic }); root.append(p);
    }
    return { root, places };
  }
  function fill(w, on) {
    game.wheel().forEach((id, i) => {
      const { p, pic } = w.places[i];
      if (id) pic.setAttribute('href', `art/emote-${id}.webp`); else pic.removeAttribute('href');
      p.classList.toggle('none', !id); p.classList.toggle('lit', i === on);
    });
  }

  // ---------- In a match ----------
  function light(i) {
    if (i === lit) return;
    lit = i; fill(over, lit);
    $('wheel-name').textContent = lit < 0 ? '' : nameOf(game.wheel()[lit]);
    if (lit >= 0) TV.emit('browse', {});
  }
  function turn(to, dancing) {
    if (open === to) return;
    open = to; x = y = 0; lit = -1;
    $('wheel').hidden = !to;
    if (!to) return;
    fill(over, -1); $('wheel-name').textContent = '';
    TV.Glyphs.write($('wheel-keys'), ...(TV.Touch.on && !TV.Pad.on ? ['Tap an emote'] : dancing ? ['Let go of ', { do: 'emotes' }, ' in the middle to stop'] : [TV.Pad.on ? 'Point with the right stick, then let go of ' : 'Move the mouse, then let go of ', { do: 'emotes' }]));
    TV.emit('pickOpen', {});
  }
  // The mouse is captured, so there is no pointer. Back in the middle, nothing is chosen
  function move(dx, dy) {
    x += dx; y += dy;
    const d = Math.hypot(x, y), k = Math.min(1, FAR / (d || 1));
    x *= k; y *= k;
    light(d < PUSH ? -1 : Math.round(Math.atan2(x, -y) / (2 * PI) * PLACES + PLACES) % PLACES);
  }
  // A stick says where it is, not how far it went: from -1 to 1
  function point(sx, sy) { x = sx * FAR; y = sy * FAR; light(Math.hypot(x, y) < PUSH ? -1 : Math.round(Math.atan2(x, -y) / (2 * PI) * PLACES + PLACES) % PLACES); }
  function step(by) { // the mouse wheel goes round what is there
    const w = game.wheel(), n = by > 0 ? 1 : PLACES - 1;
    if (!w.some(Boolean)) return;
    let i = lit < 0 ? (by > 0 ? PLACES - 1 : 0) : lit;
    do i = (i + n) % PLACES; while (!w[i]);
    x = sin(i / PLACES * 2 * PI) * FAR; y = -cos(i / PLACES * 2 * PI) * FAR; light(i);
  }
  // Closes it, and says what to do: an emote, 'stop' if you let go in the middle, or nothing
  function take() {
    if (!open) return '';
    const id = lit < 0 ? 'stop' : game.wheel()[lit];
    turn(false);
    return id;
  }

  // ---------- In the Locker ----------
  // Pick a place, then what goes there. An emote that is somewhere else already changes places with what was here
  function choose(i) { chosen = i; paint(); }
  function put(id) {
    const w = [...game.wheel()], was = id ? w.indexOf(id) : -1;
    if (was >= 0) w[was] = w[chosen];
    w[chosen] = id;
    game.keep(w); TV.emit('wear', {});
    paint();
  }
  function paint() {
    const w = game.wheel();
    fill(set, chosen);
    set.places.forEach(({ p }, i) => { p.setAttribute('aria-checked', i === chosen); p.setAttribute('tabindex', i === chosen ? 0 : -1); p.setAttribute('aria-label', `Place ${i + 1}: ${nameOf(w[i])}`); });
    $('set-name').textContent = nameOf(w[chosen]);
    for (const b of $('set-list').children) b.setAttribute('aria-pressed', b.dataset.id === w[chosen]);
  }
  function build() {
    set = wheel(); set.root.setAttribute('role', 'radiogroup'); set.root.setAttribute('aria-label', 'Places on the wheel');
    set.places.forEach(({ p }, i) => {
      p.setAttribute('role', 'radio');
      p.addEventListener('click', () => choose(i));
      p.addEventListener('keydown', (e) => {
        const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: PLACES - 1, ArrowUp: PLACES - 1 }[e.key];
        if (by) { e.preventDefault(); choose((i + by) % PLACES); set.places[chosen].p.focus(); }
      });
    });
    $('set-wheel').prepend(set.root);
    $('set-list').append(...['', ...IDS].map((id) => {
      const b = Object.assign(document.createElement('button'), { type: 'button' });
      b.dataset.id = id;
      if (id) b.append(Object.assign(new Image(), { src: `art/emote-${id}.webp`, alt: '', draggable: false }));
      b.append(id ? LIST[id].name : 'Empty');
      b.addEventListener('click', () => put(id));
      return b;
    }));
  }

  // game: what game.js lends us. wheel: what is on it, keep: puts something else on it
  function init(g) {
    game = g; over = wheel(); $('wheel').prepend(over.root);
    if (TV.Touch.on) { // a finger can point at them. Beside the wheel puts it away
      over.places.forEach(({ p }, i) => p.addEventListener('pointerdown', (e) => { e.stopPropagation(); light(i); game.dance(take()); }));
      $('wheel').addEventListener('pointerdown', () => turn(false));
    }
    build();
  }

  TV.Wheel = { init, clean, paint, move, point, step, take, choose, put, hold: (dancing) => turn(true, dancing), close: () => turn(false), get open() { return open; }, get lit() { return lit; } };
})();

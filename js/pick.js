// Choosing what you fight with. Two cards, Gunner on the left and Blader on the right: they come up by themselves when a match
// starts, for as long as C.pick says, and with Q after that whenever you are not in a fight, see choosable in match.js and online.js. The mouse stays captured, so there is no pointer.
// Pushing it towards a card lights that one up, and a click takes it. The pictures are made by tools/posters.js.
(() => {
  const C = TV.C, KITS = Object.entries(C.loadouts).reverse(), $ = (id) => document.getElementById(id);
  const PUSH = 50, LAST = 3; // how far the mouse has to go before a card lights up, in pixels. The clock ticks for this many seconds at the end
  let choose, box, cards, match = null;
  let when = ''; // 'start' as a match begins, 'fight' when you asked for it, and nothing while it is closed
  let called = false, lit = -1, push = 0, left = 0; // called: Q opened it. lit: the card a click takes, or none. push: where the mouse has gone

  const make = (tag, o, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
  function weapons({ gun, blade, first }) {
    const both = [C.guns[gun].name, C.blades[blade].name].map((n) => n[0] + n.slice(1).toLowerCase());
    return (first === 'gun' ? both : both.reverse()).join(' + ');
  }
  function card([id, kit], i) {
    const c = make('button', { type: 'button', tabIndex: -1, className: 'card' }, make('img', { src: `art/${id}.webp`, alt: '', draggable: false }), make('span', { textContent: i + 1 }), make('em', { textContent: 'In use' }),
      make('strong', { textContent: kit.name }), make('small', { textContent: weapons(kit) }), make('small', { textContent: kit.note }));
    c.addEventListener('pointerenter', () => { if (!document.pointerLockElement && !TV.Touch.on && !TV.Pad.on) light(i); });
    if (TV.Touch.on) c.addEventListener('click', () => take(i)); // a finger can point at it
    return c;
  }

  function light(i, quiet) {
    push = i < 0 ? 0 : i ? PUSH : -PUSH;
    if (i === lit) return;
    lit = i;
    cards.forEach((c, k) => c.setAttribute('aria-pressed', k === i));
    if (!quiet) TV.emit('browse', {});
  }
  function move(dx) {
    push = TV.clamp(push + dx, -PUSH, PUSH);
    if (Math.abs(push) === PUSH) light(push > 0 ? 1 : 0);
  }
  const step = (by) => light(lit < 0 ? +(by > 0) : 1 - lit); // the wheel

  // What to press, which changes when they take up a controller
  function hint() {
    const start = when === 'start', say = (...parts) => TV.Glyphs.write($('pick-keys'), ...parts);
    if (TV.Pad.on) { if (start) say('Left or right, then press ', { pad: 0 }); else say({ pad: 0 }, ' to change, ', { pad: 1 }, ' to close'); }
    else if (TV.Touch.on) say('Tap a card'); else if (start) say('Move the mouse and click, or press 1 or 2'); else say('Click to change, ', { do: 'kit' }, ' to close');
  }
  function turn(to) {
    when = to; left = 0;
    box.hidden = !to;
    if (!to) return;
    const now = KITS.findIndex(([, k]) => k.gun === match.look.gun), start = to === 'start';
    box.dataset.when = to;
    light(start ? -1 : 1 - now, true); // nothing is chosen for you at the start. After that there is only one thing to change to
    cards.forEach((c, i) => c.classList.toggle('mine', !start && i === now));
    $('pick-match').textContent = match.online ? `${match.rules.name}, ${TV.World.maps[TV.World.map].name}` : match.mode === 'waves' ? 'Solo waves' : 'Practice';
    hint();
    $('pick-late').textContent = `If time runs out, you play ${KITS[now][1].name}`;
    TV.emit('pickOpen', {});
  }

  // Every frame. playing: the game has the mouse and the keyboard
  function frame(m, playing) {
    if (m !== match) { match = m; called = false; }
    const can = playing && m.choosable;
    if (!can || m.holding) called = false;
    const to = !can ? '' : m.holding ? 'start' : called ? 'fight' : '';
    if (to !== when) turn(to);
    if (to !== 'start' || Math.ceil(m.askT) === left) return;
    left = Math.ceil(m.askT);
    $('pick-left').textContent = left; $('pick-left').classList.toggle('late', left <= LAST);
    if (left <= LAST) TV.emit('pickTick', {});
  }

  // Q. At the start it stays until you have chosen
  function toggle(m) {
    if (when === 'start') return;
    if (!m.choosable) { if (m.locked) TV.emit('callout', { text: m.locked, tone: 'plain' }); return; }
    called = !called;
    frame(m, true);
  }
  function take(i = lit) {
    if (!when || i < 0) return;
    called = false;
    TV.emit('pick', {});
    choose(KITS[i][1].gun);
    frame(match, true);
  }

  function init(g) {
    ({ choose } = g);
    box = $('pick'); cards = KITS.map(card);
    box.prepend(cards[0]); box.append(cards[1]);
    for (const c of cards) c.setAttribute('aria-pressed', 'false');
    for (const type of ['hands', 'pad']) TV.on(type, () => { if (when) hint(); });
  }

  TV.Pick = { init, frame, toggle, take, light, move, step, get open() { return !!when; }, get lit() { return lit; } };
})();

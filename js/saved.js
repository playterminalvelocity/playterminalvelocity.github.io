// Saved characters, in the Locker. Each card holds a whole look with a name of its own: body, skin, clothes, colours, blade and finishes.
// Not the weapon, which is chosen in a match, see pick.js, and not the emote wheel. They are kept in this browser only.
(() => {
  const L = TV.Looks, KEY = 'tv.saved', LONG = 16, $ = (id) => document.getElementById(id);
  let game, list = [], rest = [], cards = [], asking = null, askedAt = 0, kept = true, turn = 0; // asking: [which card, 'swap' or 'drop'], while it waits for a yes, since askedAt. kept: the browser lets us save. rest: saved when there were more places than now, and waiting for an empty one. turn: counts the times the pictures were asked for

  const make = (tag, o, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
  const pure = (l) => L.clean({ ...l, gun: '' }); // without what they fight with
  const same = (a, b) => JSON.stringify(pure(a)) === JSON.stringify(pure(b));
  const title = (name, i) => (typeof name === 'string' && name.trim().slice(0, LONG)) || `Loadout ${i + 1}`;

  // Read again before every change, so that two windows of the game don't undo each other's
  function read() {
    let all = null;
    try { all = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { if (!kept) return; /* storage blocked: what we have lasts until the page closes */ }
    if (!kept) return;
    const good = (Array.isArray(all) ? all : []).map((q, i) => (q && typeof q === 'object' && q.look ? { name: title(q.name, i), look: pure(q.look) } : null)), n = TV.C.saves;
    rest = good.slice(n).filter(Boolean);
    list = Array.from({ length: n }, (_, i) => good[i] || rest.shift() || null);
  }
  function write(i, q) {
    read(); list[i] = q;
    try { localStorage.setItem(KEY, JSON.stringify([...list, ...rest])); kept = true; } catch (e) { kept = false; }
  }
  const say = (text) => { $('kept-note').textContent = text; $('kept-note').hidden = !text; };

  // ---------- What the buttons do ----------
  function store(i) {
    const look = game.look(), part = !same(look, game.shown()), name = list[i] ? list[i].name : title('', i);
    write(i, { name, look: pure(look) });
    say(kept ? `Saved as ${name}.${part ? ' The pieces you\'re only trying on were left out.' : ''}` : 'This browser doesn\'t let the game save anything, so this is gone once you close the page.');
    TV.emit('wear', {});
  }
  function wear(i) {
    const { name, look } = list[i];
    if (!same(look, game.shown())) game.put({ ...L.earned(look, game.unlocked(), game.look()), gun: game.look().gun });
    say(`You're wearing ${name}.`);
  }
  function main(i) {
    asking = null; read();
    if (list[i]) wear(i); else store(i);
    paint();
  }
  // The two small buttons. The first press asks. The same one again, which stays where it was, is a yes, and the other one is a no
  function small(i, what) {
    const mine = asking && asking[0] === i ? asking[1] : '';
    if (!mine) { asking = [i, what]; askedAt = performance.now(); say(''); }
    else if (performance.now() - askedAt < 350) return; // a double click is not an answer
    else {
      asking = null;
      if (what === mine && mine === 'swap') store(i);
      else if (what === mine) { const { name } = list[i]; write(i, null); say(`${name} is deleted.`); }
    }
    paint();
    if (!list[i]) cards[i].face.focus({ preventScroll: true });
  }
  function rename(i) {
    const { name } = cards[i];
    if (!list[i] || title(name.value, i) === list[i].name) { paint(); return; }
    write(i, { ...list[i], name: title(name.value, i) });
    paint();
  }

  // ---------- Randomize ----------
  // A match is about to start, or its lobby: put on one of them, and not the same one twice in a row. What they had on that isn't
  // saved anywhere is laid aside, and comes back when this is switched off
  function roll() {
    if (!game.random()) return;
    read();
    const now = game.look(), all = list.filter(Boolean), others = all.filter((q) => !same(q.look, now));
    if (!others.length) return;
    if (others.length === all.length) game.aside(now);
    const { look } = others[Math.floor(Math.random() * others.length)];
    game.wear({ ...L.earned(look, game.unlocked(), now), gun: now.gun });
    TV.Render.setLook(game.look());
  }
  function toggle() {
    const on = !game.random(), n = list.filter(Boolean).length, old = game.laid();
    asking = null; game.setRandom(on);
    if (on) say(n > 1 ? `Every match starts with one of your ${n} saved characters.` : n ? 'You only have one saved, so that is the one you get. Save more to mix it up.' : 'Save a character first. Until then you keep the one you have on.');
    else if (old && list.some((q) => q && same(q.look, game.look()))) { game.put({ ...L.earned(old, game.unlocked(), game.look()), gun: game.look().gun }); say('You have your own character back, from before Randomize.'); }
    else say('You keep the character you have on.');
    if (!on) game.aside(null);
    paint();
  }

  // ---------- The cards ----------
  function card(i) {
    const face = make('button', { type: 'button', className: 'face' }), name = make('input', { type: 'text', maxLength: LONG, autocomplete: 'off', spellcheck: false }), ask = make('p', {});
    const a = make('button', { type: 'button' }), b = make('button', { type: 'button' }), box = make('article', { className: 'keep' }, face, name, ask, make('div', {}, a, b));
    face.addEventListener('click', () => main(i));
    a.addEventListener('click', () => small(i, 'swap')); b.addEventListener('click', () => small(i, 'drop'));
    name.addEventListener('change', () => rename(i));
    name.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && list[i]) name.value = list[i].name;
      if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); name.blur(); }
      e.stopPropagation(); // what is typed here is for the name only
    });
    return { box, face, name, ask, a, b, key: null };
  }
  function paint() {
    const shown = game.shown(), on = game.random();
    $('kept-count').textContent = `${list.filter(Boolean).length} / ${cards.length}`;
    $('kept-random').querySelector('strong').textContent = on ? 'On' : 'Off'; $('kept-random').setAttribute('aria-pressed', on);
    cards.forEach((c, i) => {
      const q = list[i], on = !!q && same(q.look, shown), mine = q && asking && asking[0] === i ? asking[1] : '', key = q ? JSON.stringify(q.look) : '';
      c.box.classList.toggle('on', on); c.box.classList.toggle('empty', !q); c.box.classList.toggle('asking', !!mine);
      if (c.key !== key) { c.key = key; c.face.replaceChildren(...(q ? [] : [make('b', { textContent: '+' }), 'Save here'])); c.drawn = !q; }
      c.face.setAttribute('aria-label', q ? `${on ? 'Wearing' : 'Wear'}: ${q.name}` : `Save your character here, place ${i + 1} of ${cards.length}`);
      if (q) c.face.setAttribute('aria-pressed', on); else c.face.removeAttribute('aria-pressed');
      if (q && document.activeElement !== c.name) c.name.value = q.name;
      c.name.setAttribute('aria-label', `Name of loadout ${i + 1}`);
      c.ask.textContent = mine === 'swap' ? 'Save your current look over this one?' : mine === 'drop' ? 'Delete this one for good?' : '';
      c.a.textContent = mine === 'drop' ? 'Keep' : 'Replace'; c.b.textContent = mine === 'swap' ? 'Keep' : 'Delete';
      c.a.classList.toggle('yes', mine === 'swap'); c.b.classList.toggle('yes', mine === 'drop');
      c.a.disabled = !mine && !!q && same(q.look, game.look()); // nothing to change
      for (const e of [c.a, c.b]) e.setAttribute('aria-label', `${e.textContent}: ${q ? q.name : ''}`);
    });
    draw(++turn);
  }
  // One picture in a frame, so opening the tab never hangs
  function draw(n) {
    const i = cards.findIndex((c) => !c.drawn);
    if (i < 0 || n !== turn || $('kept').offsetParent === null) return;
    const c = cards[i];
    c.drawn = true; c.face.replaceChildren(TV.Render.portrait(list[i].look, 'half'));
    requestAnimationFrame(() => draw(n));
  }

  function open() { asking = null; read(); say(''); paint(); }
  // game: what the Locker lends us. look: what they have on, shown: with what they are only trying on, put: change it, so that it can be undone,
  // wear: change it for a match. random, setRandom: the switch. aside, laid: what they had on before it
  function init(g) {
    game = g; cards = Array.from({ length: TV.C.saves }, (_, i) => card(i));
    $('kept-random').after(...cards.map((c) => c.box)); $('kept-random').addEventListener('click', toggle);
    $('kept').addEventListener('keydown', (e) => { if (e.key === 'Escape' && asking) { e.preventDefault(); e.stopPropagation(); asking = null; paint(); } });
  }

  TV.Saved = { init, open, paint, roll, get list() { return list; } };
})();

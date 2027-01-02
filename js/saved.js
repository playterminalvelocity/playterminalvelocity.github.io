// Saved characters, in the Locker. Each card holds a whole look with a name of its own: body, skin, clothes, colours, blade and finishes.
// Not the weapon, which is chosen in a match, see pick.js, and not the emote wheel. They are kept in this browser only.
(() => {
  const L = TV.Looks, KEY = 'tv.saved', LONG = 16, $ = (id) => document.getElementById(id);
  let game, list = [], cards = [], asking = null, kept = true, turn = 0; // asking: [which card, 'swap' or 'drop'], while it waits for a yes. kept: the browser lets us save. turn: counts the times the pictures were asked for

  const make = (tag, o, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
  const pure = (l) => L.clean({ ...l, gun: '' }); // without what they fight with
  const same = (a, b) => JSON.stringify(pure(a)) === JSON.stringify(pure(b));
  const title = (name, i) => (typeof name === 'string' && name.trim().slice(0, LONG)) || `Loadout ${i + 1}`;

  // Read again before every change, so that two windows of the game don't undo each other's
  function read() {
    let all = null;
    try { all = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { if (!kept) return; /* storage blocked: what we have lasts until the page closes */ }
    if (!kept) return;
    list = Array.from({ length: TV.C.saves }, (_, i) => { const q = Array.isArray(all) && all[i]; return q && typeof q === 'object' && q.look ? { name: title(q.name, i), look: pure(q.look) } : null; });
  }
  function write(i, q) {
    read(); list[i] = q;
    try { localStorage.setItem(KEY, JSON.stringify(list)); kept = true; } catch (e) { kept = false; }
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
  // The two small buttons. The first press asks, and then they are the answer
  function small(i, yes) {
    const mine = asking && asking[0] === i ? asking[1] : '';
    if (!mine) { asking = [i, yes ? 'swap' : 'drop']; say(''); }
    else {
      asking = null;
      if (yes && mine === 'swap') store(i);
      else if (yes) { const { name } = list[i]; write(i, null); say(`${name} is deleted.`); }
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

  // ---------- The cards ----------
  function card(i) {
    const face = make('button', { type: 'button', className: 'face' }), name = make('input', { type: 'text', maxLength: LONG, autocomplete: 'off', spellcheck: false }), ask = make('p', {});
    const a = make('button', { type: 'button' }), b = make('button', { type: 'button' }), box = make('article', { className: 'keep' }, face, name, ask, make('div', {}, a, b));
    face.addEventListener('click', () => main(i));
    a.addEventListener('click', () => small(i, true)); b.addEventListener('click', () => small(i, false));
    name.addEventListener('change', () => rename(i));
    name.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && list[i]) name.value = list[i].name;
      if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); name.blur(); }
      e.stopPropagation(); // what is typed here is for the name only
    });
    return { box, face, name, ask, a, b, key: null };
  }
  function paint() {
    const shown = game.shown();
    cards.forEach((c, i) => {
      const q = list[i], on = !!q && same(q.look, shown), mine = q && asking && asking[0] === i ? asking[1] : '', key = q ? JSON.stringify(q.look) : '';
      c.box.classList.toggle('on', on); c.box.classList.toggle('empty', !q); c.box.classList.toggle('asking', !!mine);
      if (c.key !== key) { c.key = key; c.face.replaceChildren(...(q ? [] : [make('b', { textContent: '+' }), 'Save here'])); c.drawn = !q; }
      c.face.setAttribute('aria-label', q ? `${on ? 'Wearing' : 'Wear'}: ${q.name}` : `Save your character here, place ${i + 1} of ${cards.length}`);
      if (q) c.face.setAttribute('aria-pressed', on); else c.face.removeAttribute('aria-pressed');
      if (q && document.activeElement !== c.name) c.name.value = q.name;
      c.name.setAttribute('aria-label', `Name of loadout ${i + 1}`);
      c.ask.textContent = mine === 'swap' ? 'Save your current look over this one?' : mine === 'drop' ? 'Delete this one for good?' : '';
      c.a.textContent = mine === 'drop' ? 'Delete' : 'Replace'; c.b.textContent = mine ? 'Keep' : 'Delete';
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
  // game: what the Locker lends us. look: what they have on, shown: with what they are only trying on, put: change it, so that it can be undone
  function init(g) {
    game = g; cards = Array.from({ length: TV.C.saves }, (_, i) => card(i));
    $('kept').prepend(...cards.map((c) => c.box));
    $('kept').addEventListener('keydown', (e) => { if (e.key === 'Escape' && asking) { e.preventDefault(); e.stopPropagation(); asking = null; paint(); } });
  }

  TV.Saved = { init, open, paint, get list() { return list; } };
})();

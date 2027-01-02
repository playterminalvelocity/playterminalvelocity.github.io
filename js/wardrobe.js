// The wardrobe: your character, with an arrow either side of everything they wear.
(() => {
  const L = TV.Looks, SLOTS = Object.keys(L.SLOTS), $ = (id) => document.getElementById(id);
  // A row for each slot from the top down, and how high on the body it points, in metres
  const ROWS = { hat: 1.95, hair: 1.82, face: 1.67, extra: 1.62, mask: 1.56, neck: 1.43, coat: 1.28, top: 1.12, arms: 0.95, gear: 0.8, legs: 0.58, feet: 0.08 }, ORDER = Object.keys(ROWS);
  const LEAST = 48, GAP = [0.4, 0.58]; // the room a row needs in pixels, and how far its arrows stand from the middle at the top and at the bottom
  const SIDES = ['fit', 'set', 'kept'];
  const NAMES = 184, DYES = 190; // room for the names, and for the colours beside one
  const CHEVRON = '<svg viewBox="0 0 24 44" aria-hidden="true"><path d="M18 3 6 22l12 19"/></svg>', LOCK = '<svg class="lock" viewBox="0 0 12 14" aria-hidden="true"><path d="M1 6h10v7H1zM3.2 6V4a2.8 2.8 0 0 1 5.6 0v2"/></svg>';
  // game: what game.js lends us, see there. shown: the look on the figure, which can have pieces you are only trying on
  let game, shown, active = 'hair', past = [];
  const rows = {}, groups = [];

  const make = (tag, o, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
  const isOpen = () => !$('wardrobe').hidden;
  const options = (s) => [...(L.SLOTS[s].none ? ['none'] : []), ...Object.keys(L.ITEMS[s])];
  const locked = (id) => !!L.LOCKED[id] && !game.unlocked().includes(id);

  // ---------- Changing clothes ----------
  // Anything can be tried on, but only what is yours is kept
  function put(l, back, trying) { // trying: a whole kit that isn't yours, which leaves what you had on alone
    if (!back) { past.push(shown); if (past.length > 60) past.shift(); }
    shown = L.clean(l);
    if (!trying) game.wear({ ...L.earned(shown, game.unlocked(), game.look()), gun: game.look().gun }); // what they fight with is chosen in a match, see pick.js
    TV.Render.setLook(shown);
    TV.emit('wear', {});
    paint();
  }
  // Clothes (fit), what is on the emote wheel (set), see wheel.js, or the characters they saved (kept), see saved.js
  function side(to) {
    $('wardrobe').classList.toggle('emoting', to === 'set'); $('wardrobe').classList.toggle('keeping', to === 'kept'); $('wardrobe').scrollTop = 0;
    for (const k of SIDES) $(`side-${k}`).setAttribute('aria-pressed', k === to);
    if (to === 'set') TV.Wheel.paint(); else if (to === 'kept') TV.Saved.open(); else layout();
  }
  const undo = () => { if (past.length) put(past.pop(), true); };
  function step(s, by) {
    const all = options(s), dye = { ...shown.dye };
    if (s !== 'hair' && s !== 'face') delete dye[s]; // hair and eyes keep their colour from one to the next
    active = s;
    put({ ...shown, [s]: all[(all.indexOf(shown[s]) + by + all.length) % all.length], dye });
  }
  const pick = (s) => { active = s; paint(); };
  // Something new out of what is yours: pieces of a few kits, some left off, and one colour here and there
  function shuffle() {
    const any = (a) => a[Math.floor(Math.random() * a.length)], maybe = (p) => Math.random() < p;
    const from = [0, 0, 0].map(() => any(Object.keys(L.KITS).filter((k) => !locked(k)))), l = { ...shown, dye: {} }, cloth = any(Object.keys(L.dyes('top')));
    for (const s of SLOTS) {
      const good = from.filter((k) => L.ITEMS[s][k]);
      l[s] = maybe(0.7) && good.length ? any(good) : any(options(s).filter((id) => !locked(id)));
      if (L.SLOTS[s].none && maybe(s === 'coat' ? 0.3 : 0.45)) l[s] = 'none';
      if (s === 'hair' ? maybe(0.5) : s !== 'face' && maybe(0.2)) l.dye[s] = s === 'hair' ? any(Object.keys(L.dyes(s))) : cloth;
    }
    put(l);
  }

  // ---------- The screen ----------
  function arrow(s, by) {
    const b = make('button', { type: 'button', className: `arrow ${by < 0 ? 'back' : 'next'}`, innerHTML: CHEVRON });
    b.setAttribute('aria-label', `${by < 0 ? 'Previous' : 'Next'}: ${L.SLOTS[s].name}`);
    b.addEventListener('click', () => step(s, by));
    return b;
  }
  function row(s) {
    const item = make('strong'), hint = make('small'), name = make('button', { type: 'button', className: 'piece' }, make('span', { textContent: L.SLOTS[s].name }), item, hint), dyes = make('div', { className: 'dyes' });
    dyes.setAttribute('role', 'radiogroup'); dyes.setAttribute('aria-label', `${L.SLOTS[s].name} colour`);
    name.addEventListener('click', () => pick(s));
    const box = make('div', { className: 'slot' }, arrow(s, -1), arrow(s, 1), make('div', { className: 'tag' }, name, dyes));
    rows[s] = { box, item, hint, name, dyes, key: '' };
    return box;
  }
  // The colours the piece in the chosen row comes in. The first is its own.
  function swatches(s) {
    const r = rows[s], p = TV.Clothes.PIECES[s][shown[s]], on = s === active && p && p.main !== undefined, key = on ? shown[s] : '';
    if (key !== r.key) {
      r.key = key;
      r.dyes.replaceChildren(...(on ? [['', 'As it comes', p.swatch || p.main], ...Object.entries(L.dyes(s)).map(([id, [name, hex]]) => [id, name, hex])] : []).map(([id, name, hex]) => {
        const i = make('input', { type: 'radio', name: `dye-${s}`, value: id }), dot = make('span', { className: id ? '' : 'own' });
        i.setAttribute('aria-label', name); dot.style.setProperty('--dye', `#${hex.toString(16).padStart(6, '0')}`);
        i.addEventListener('change', () => { const dye = { ...shown.dye }; if (id) dye[s] = id; else delete dye[s]; put({ ...shown, dye }); });
        return make('label', { title: name }, i, dot);
      }));
    }
    for (const i of r.dyes.querySelectorAll('input')) i.checked = i.value === (shown.dye[s] || '');
  }

  // Choices in the panel, as a row of buttons, swatches or pictures
  function group(title, items, now, choose, kind = '') {
    const all = items.map(([value, name, css, picture]) => {
      const i = make('input', { type: 'radio', name: `fit-${title}`, value }), t = make('span', { textContent: css || picture ? '' : name });
      if (css) t.style.setProperty('--swatch', css);
      if (picture) t.append(picture);
      if (css || picture) i.setAttribute('aria-label', name);
      i.addEventListener('click', () => choose(value));
      return { value, i, t, name, box: make('label', { title: css || picture ? name : '' }, i, t) };
    });
    groups.push(() => { const v = now(); for (const o of all) o.i.checked = o.value === v; });
    $('fit').append(make('fieldset', { className: kind }, make('legend', { textContent: title }), ...all.map((o) => o.box)));
    return all;
  }

  // What is painted on a weapon, see finishes.js. One they aren't holding goes into their hand, so you can see it
  function finishes(weapon, title) {
    const { LIST, RANKS, of } = TV.Finishes, all = group(title, [['', 'Plain', '', make('i', { className: 'bare' })], ...of(weapon).map((id) => [id, `${LIST[id].name}, ${RANKS[LIST[id].rank].name}`, '', TV.Crate.picture(id)])], () => L.finishOf(shown, weapon), (id) => put({ ...L.painted(shown, weapon, id), gun: L.carrier(weapon).gun }), `finishes ${weapon}`);
    const row = all[0].box.parentElement, now = make('b');
    row.querySelector('legend').append(now);
    for (const o of all) if (o.value) { o.t.style.setProperty('--rank', RANKS[LIST[o.value].rank].css); o.t.insertAdjacentHTML('beforeend', LOCK); }
    groups.push(() => {
      const id = L.finishOf(shown, weapon), mine = game.unlocked();
      now.textContent = id ? LIST[id].name : 'Plain';
      for (const o of all) if (o.value) { const shut = !mine.includes(o.value); o.box.classList.toggle('locked', shut); o.t.querySelector('.lock').style.display = shut ? '' : 'none'; }
    });
  }

  function paint() {
    for (const s of SLOTS) {
      const r = rows[s], id = shown[s], shut = locked(id);
      r.box.classList.toggle('on', s === active); r.box.classList.toggle('off', id === 'none');
      r.item.setAttribute('aria-live', s === active ? 'polite' : 'off');
      r.item.textContent = id === 'none' ? 'None' : L.ITEMS[s][id];
      if (shut) r.item.insertAdjacentHTML('beforeend', LOCK);
      r.hint.textContent = shut && s === active ? L.LOCKED[id].how : '';
      swatches(s);
    }
    for (const g of groups) g();
    if ($('wardrobe').classList.contains('keeping')) TV.Saved.paint();
    const shut = [...new Set(SLOTS.map((s) => shown[s]).filter(locked))].map((k) => L.LOCKED[k]);
    const paint = Object.values(shown.finish).filter((id) => !game.unlocked().includes(id)).map((id) => TV.Finishes.LIST[id].name);
    $('fit-note').textContent = [...shut.map(({ name, how }) => `You're only trying on the ${name} pieces. ${how}.`), ...(paint.length ? [`You're only trying out ${paint.join(' and ')}. Finishes come out of the Dead Drop.`] : [])].join(' ');
    $('fit-note').hidden = !shut.length && !paint.length;
    $('undo').disabled = !past.length;
  }

  // Put each row next to what it changes, as far as there is room. In a small window they are a list in the panel instead.
  function layout() {
    if (!isOpen()) return;
    const el = $('wardrobe'), { stage } = TV.Render, panel = Math.min(352, innerWidth), { feet, metre } = TV.Render.spot(), far = GAP[1] * metre;
    const right = innerWidth - far - 48 - NAMES - DYES - 16, x = Math.min((panel + innerWidth) / 2 - 40, right), n = ORDER.length - 1, lo = 70, hi = innerHeight - 92, d = Math.min(LEAST, (hi - lo) / n);
    const small = x - far - 52 < panel || d < LEAST - 4; // lo leaves the corner to the coins
    el.classList.toggle('list', small);
    stage.left = small ? el.offsetWidth : 2 * x - innerWidth;
    if (small) return;
    const runs = []; // rows that would overlap share their places evenly
    ORDER.forEach((s, i) => {
      runs.push([feet - ROWS[s] * metre - i * d, 1]);
      while (runs.length > 1 && runs[runs.length - 2][0] > runs[runs.length - 1][0]) { const [b, m] = runs.pop(), [a, k] = runs.pop(); runs.push([(a * k + b * m) / (k + m), k + m]); }
    });
    const at = runs.flatMap(([v, k]) => Array(k).fill(v)).map((v, i) => TV.clamp(v, lo, hi - n * d) + i * d);
    $('slots').style.setProperty('--x', `${Math.round(x - panel)}px`);
    ORDER.forEach((s, i) => {
      const { style } = rows[s].box, t = (at[i] - at[0]) / (at[n] - at[0]);
      style.setProperty('--y', `${Math.round(at[i])}px`); style.setProperty('--gap', `${Math.round((GAP[0] + (GAP[1] - GAP[0]) * t) * metre)}px`);
    });
  }

  // Drag anywhere beside the panel to turn them round
  function turning(view) {
    let from = null;
    const end = () => { from = null; document.body.classList.remove('turning'); };
    view.addEventListener('pointerdown', (e) => { if (!isOpen() || e.button !== 0) return; from = e.clientX; view.setPointerCapture(e.pointerId); document.body.classList.add('turning'); });
    view.addEventListener('pointermove', (e) => { if (from === null) return; TV.Render.stage.turn += (e.clientX - from) * 0.011; from = e.clientX; });
    view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
    $('turn').addEventListener('click', () => { TV.Render.stage.turn += Math.PI; });
  }

  addEventListener('keydown', (e) => {
    if (!game || !isOpen()) return;
    const by = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (e.key === 'Escape') { e.preventDefault(); game.leave(); }
    else if ($('wardrobe').classList.contains('emoting')) return;
    else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); undo(); }
    else if (by && !e.target.closest('input') && !$('wardrobe').classList.contains('keeping')) { // up and down for the row, left and right for what is in it
      e.preventDefault();
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') step(active, by);
      else { pick(ORDER[(ORDER.indexOf(active) + by + ORDER.length) % ORDER.length]); rows[active].name.focus({ preventScroll: !$('wardrobe').classList.contains('list') }); }
    }
  });

  function init(g) {
    game = g; shown = game.look();
    group('Body', Object.entries(L.BUILDS), () => shown.build, (build) => put({ ...shown, build }));
    group('Blade', Object.entries(L.EDGES).map(([id, { name, css }]) => [id, name, css]), () => shown.edge, (edge) => put({ ...shown, edge }), 'tones blades'); // some clothes have lights in the same colour
    for (const [w, name] of Object.entries(TV.Finishes.WEAPONS)) finishes(w, `${name} finish`);
    group('Skin', L.TONES.map((hex, i) => [i, `Skin tone ${i + 1} of ${L.TONES.length}`, `#${hex.toString(16)}`]), () => shown.tone, (tone) => put({ ...shown, tone }), 'tones');
    const kits = group('Kits', Object.entries(L.KITS).map(([k, { name }]) => [k, name]), () => L.kitOf(shown), (k) => put(L.wear(shown, k), false, locked(k)));
    groups.push(() => {
      for (const { value, t, name, box } of kits) {
        const shut = locked(value), fresh = !shut && game.fresh() === value;
        t.innerHTML = shut ? `${name}${LOCK}` : fresh ? `${name}<em>New</em>` : name;
        box.title = shut ? L.LOCKED[value].how : '';
      }
    });
    $('slots').prepend(...ORDER.map(row));
    for (const k of SIDES) $(`side-${k}`).addEventListener('click', () => side(k));
    TV.Saved.init({ ...game.saved, look: game.look, wear: game.wear, shown: () => shown, unlocked: game.unlocked, put });
    $('shuffle').addEventListener('click', shuffle);
    $('undo').addEventListener('click', undo);
    turning($('view'));
    addEventListener('resize', layout);
  }
  function open() {
    shown = game.look(); past = [];
    side('fit'); paint();
    rows[active].box.querySelector('.next').focus({ preventScroll: true });
  }
  // Take off whatever was only being tried on
  const close = () => { shown = game.look(); TV.Render.setLook(shown); };

  TV.Wardrobe = { init, open, close, layout, step, put, shuffle, undo, get shown() { return shown; }, get active() { return active; } };
})();

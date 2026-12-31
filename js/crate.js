// The Dead Drop: a crate that falls through the roof with one weapon finish in it. Coins you earn by playing pay for it.
// What can be in it is in finishes.js, the price in config.js, the dock it falls into in vault.js and the look of the screen in
// css/crate.css. The screen shows the same chances the crate is drawn with.
(() => {
  const F = TV.Finishes, LIST = F.LIST, IDS = Object.keys(LIST), R = F.RANKS, RANKS = Object.keys(R), K = TV.C.store.crate, L = TV.Looks, $ = (id) => document.getElementById(id);
  const n = (v) => v.toLocaleString(), rankOf = (id) => LIST[id].rank, level = (id) => RANKS.indexOf(rankOf(id));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- The rules ----------
  // bag: what the store keeps for you. finishes: the ones you have. opened: how many crates. dry: crates since the last good one
  const price = (bag) => (bag.opened < K.free ? 0 : K.price), full = (bag) => IDS.every((id) => bag.finishes.includes(id)), good = (r) => RANKS.indexOf(r) >= RANKS.indexOf(K.least);
  const sure = (bag) => Math.max(1, K.sure - bag.dry); // within this many crates there has to be a good one

  // What the next crate can hold, as [id, chance]. Together they make 1. The rank comes first, and then one of that rank that you
  // don't have yet. Only when you have all of a rank can one of them come again
  function chances(bag) {
    const odds = RANKS.map((r) => (sure(bag) === 1 && !good(r) ? 0 : R[r].odds)), all = odds.reduce((a, b) => a + b);
    return RANKS.flatMap((r, i) => {
      const ids = IDS.filter((id) => rankOf(id) === r), left = ids.filter((id) => !bag.finishes.includes(id)), from = left.length ? left : ids;
      return ids.map((id) => [id, from.includes(id) ? odds[i] / all / from.length : 0]);
    });
  }
  // at: anywhere from 0 to 1
  function draw(list, at = Math.random()) {
    const some = list.filter(([, p]) => p > 0);
    return (some.find(([, p]) => (at -= p) < 0) || some[some.length - 1])[0];
  }
  // Pays for a crate and puts what is in it in the bag. odds: what the chances were
  const deal = () => TV.Store.trade((bag) => {
    if (full(bag) || bag.coins < price(bag)) return null;
    const odds = chances(bag), id = draw(odds), fresh = !bag.finishes.includes(id), back = fresh ? 0 : R[rankOf(id)].back;
    bag.coins += back - price(bag); bag.opened++; bag.dry = good(rankOf(id)) ? 0 : bag.dry + 1;
    if (fresh) bag.finishes.push(id);
    return { id, fresh, back, odds };
  });

  // ---------- The screen ----------
  // view: contents (choosing), fall, roll and burst (a crate is being opened), or prize (what was in it)
  let game, view = '', chosen = IDS[IDS.length - 1], won = '', run = 0, since = 0, cut = false, hurry = null; // run: goes up with every crate, and when the screen closes. since: when this view began
  const busy = () => ['fall', 'roll', 'burst'].includes(view);
  const make = (tag, o, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
  const percent = (p) => `${+(p * 100).toFixed(1)}%`, coins = (v) => make('span', { className: 'coins', textContent: n(v) });
  // Its picture. They are all on one sheet, five in a row, in the order of the list. See tools/posters.js
  function picture(id) {
    const i = IDS.indexOf(id), rows = Math.ceil(IDS.length / 5), e = make('i', { className: `finish ${LIST[id].weapon}` });
    e.style.backgroundSize = `500% ${rows * 100}%`; e.style.backgroundPosition = `${i % 5 * 25}% ${Math.floor(i / 5) / Math.max(1, rows - 1) * 100}%`;
    return e;
  }
  const toned = (e, rank) => { e.style.setProperty('--rank', R[rank].css); return e; };

  function turn(to) {
    view = to; since = performance.now();
    $('crate').dataset.view = to;
    zoom(-99); place();
  }
  // The weapon up close. Everything else gets out of its way
  const near = () => $('crate').classList.contains('near');
  function zoom(by) { $('crate').classList.toggle('near', TV.Vault.zoom(by) > 1); }
  function wheel(e) {
    if (e.ctrlKey || !e.deltaY) return; // that one zooms the whole page
    if (busy()) { e.preventDefault(); return; }
    if (!near() && (e.deltaY > 0 || (view === 'contents' && e.target.id !== 'drop-free' && $('crate').scrollHeight > $('crate').clientHeight + 1))) return; // on a small screen the wheel scrolls the page as well
    e.preventDefault();
    zoom(-Math.max(-1, Math.min(1, e.deltaY * [0.01, 0.34, 1][e.deltaMode]))); // a touchpad goes in small steps
  }
  // The weapon goes wherever the screen is empty
  function place() {
    if ($('crate').hidden) return;
    const r = $('drop-free').getBoundingClientRect(), top = $('drop-prize').getBoundingClientRect().top, [x, y, w, h] = view === 'contents' ? [r.x, r.y, r.width, r.height] : [0, innerHeight * 0.05, innerWidth, top - innerHeight * 0.07];
    const edge = Math.max(0, w - innerWidth * 0.86) / 2; // never right up to the edge of the window
    TV.Vault.free = [x + edge, y, w - 2 * edge, h];
  }

  const worn = (id) => L.finishOf(game.look(), LIST[id].weapon) === id;
  function use(id) {
    game.wear(L.painted(game.look(), LIST[id].weapon, id));
    TV.Render.setLook(game.look()); TV.emit('wear', {});
  }
  // The button that puts it on
  function paintUse(b, id) {
    const on = worn(id), { weapon } = LIST[id], has = L.carrier(weapon);
    b.disabled = on; b.textContent = on ? 'In use' : 'Use it';
    b.setAttribute('aria-label', `${b.textContent}: ${LIST[id].name}`);
    return on && L.loadoutOf(game.look()) !== has ? `Only a ${has.name} carries the ${weapon}. ${TV.Touch.on && !TV.Pad.on ? 'Tap Loadout' : `Press ${TV.Pad.say('kit')}`} in a match to change your loadout.` : '';
  }
  // The button that opens a crate, with what it costs. word: what it says
  function paintOpen(b, word) {
    const { bag } = TV.Store, cost = price(bag), all = full(bag);
    b.disabled = all || bag.coins < cost;
    b.replaceChildren(all ? 'You have them all' : word, ...(all ? [] : [cost ? coins(cost) : make('em', { textContent: 'Free' })]));
    return !all && bag.coins < cost ? `${n(cost - bag.coins)} more coin${cost - bag.coins === 1 ? '' : 's'} to go. Play solo waves or online, or finish contracts.` : '';
  }

  function describe(id) {
    const { weapon, rank, name, text } = LIST[id], mine = TV.Store.bag.finishes.includes(id), p = chances(TV.Store.bag).find(([q]) => q === id)[1];
    chosen = id;
    toned($('drop-about'), rank);
    $('drop-kind').textContent = `${F.WEAPONS[weapon]} finish`; $('drop-name').textContent = name;
    $('drop-rank').replaceChildren(make('strong', { textContent: R[rank].name }), mine ? 'Yours' : `${percent(p)} chance`);
    const hint = mine ? paintUse($('drop-use'), id) : '';
    $('drop-text').textContent = hint || text; $('drop-use').hidden = !mine;
    for (const b of $('drop-finds').querySelectorAll('button')) { const on = b.dataset.id === id; b.setAttribute('aria-pressed', on); b.tabIndex = on ? 0 : -1; }
    TV.Vault.show(id);
  }
  function paint() {
    const { bag } = TV.Store, odds = chances(bag), at = document.activeElement && document.activeElement.closest('#drop-finds');
    $('drop-finds').replaceChildren(...RANKS.map((r) => {
      const all = odds.filter(([id]) => rankOf(id) === r);
      return toned(make('section', {}, make('header', {}, make('h3', { textContent: R[r].name }), make('p', { textContent: full(bag) ? (all.length > 1 ? `All ${all.length}` : 'Yours') : percent(all.reduce((a, [, p]) => a + p, 0)) })), make('div', {}, ...all.map(([id, p]) => {
        const mine = bag.finishes.includes(id), b = make('button', { type: 'button', className: `find${mine ? ' mine' : ''}` }, picture(id), make('span', { textContent: mine ? 'Yours' : percent(p) }));
        b.dataset.id = id; b.setAttribute('aria-label', `${LIST[id].name}, ${F.WEAPONS[LIST[id].weapon].toLowerCase()}, ${mine ? 'yours' : `${percent(p)} chance`}`);
        b.addEventListener('click', () => { if (chosen !== id) TV.emit('browse', {}); describe(id); });
        return b;
      }))), r);
    }));
    const short = paintOpen($('drop-open'), 'Open a crate'), left = sure(bag), least = R[K.least].name;
    $('drop-short').textContent = short; $('drop-short').hidden = !short;
    $('drop-rules').replaceChildren(...(full(bag) ? [`All ${IDS.length} are yours. There is nothing left to find.`] : [
      left === 1 ? `The next one is ${least} or better for sure.` : `${least} or better within ${left} crates, for sure.`,
      'Nothing comes twice until you have everything of its rank. Then you get coins back.',
      'Coins come from playing. Real money can\'t buy any.',
    ]).map((textContent) => make('li', { textContent })));
    describe(chosen);
    if (at) $('drop-finds').querySelector('[aria-pressed=true]').focus({ preventScroll: true }); // the cards are new
  }
  function contents() { turn('contents'); paint(); place(); } // the cards take up room

  // ---------- Opening one ----------
  // Waits for p, but no longer than this, and not at all once they have pressed to skip
  const until = (ms, p) => (cut ? Promise.resolve() : new Promise((done) => { const t = setTimeout(done, ms); hurry = () => { clearTimeout(t); done(); }; if (p) p.then(hurry); }));
  const skip = () => { if (performance.now() - since < 350 && view !== 'roll') return; cut = true; if (hurry) hurry(); }; // not with the second click of a double click

  async function open() {
    if (busy() || performance.now() - since < 350) return;
    const got = deal(), me = ++run, gone = () => me !== run;
    if (!got) return;
    cut = false; fillPrize(got);
    if (!calm.matches) {
      turn('fall'); TV.emit('crateFall', {});
      await until(1700, new Promise((done) => TV.Vault.drop(done))); // it still goes on if there is no picture
      if (gone()) return;
      if (!cut) TV.emit('crateSlam', {});
      await until(240);
      if (gone()) return;
      if (!cut) await roll(got);
      if (gone()) return;
    }
    cut = false; turn('burst');
    TV.Vault.burst(got.id, calm.matches); TV.emit('crateOpen', { level: level(got.id) });
    if (!calm.matches) flash(rankOf(got.id));
    await until(calm.matches ? 1 : 640);
    if (gone()) return;
    won = got.id; TV.Store.settle(); TV.emit(got.fresh ? 'crateNew' : 'crateBack', { level: level(got.id) });
    turn('prize');
    ($('prize-use').disabled ? $('prize-again').disabled ? $('prize-back') : $('prize-again') : $('prize-use')).focus({ preventScroll: true });
  }

  // Everything it could have been goes past, and stops at what it is. What goes past is drawn with the real chances as well, so
  // it never pretends that you just missed something
  const FROM = 6, STOP = 31, CARDS = 38, TIME = 3.17;
  function roll(got) {
    const track = $('drop-strip').firstElementChild, ids = Array.from({ length: CARDS }, (_, i) => (i === STOP ? got.id : draw(got.odds)));
    track.replaceChildren(...ids.map((id) => toned(make('div', {}, picture(id)), rankOf(id))));
    track.style.transform = ''; $('drop-strip').classList.remove('stopped');
    turn('roll');
    const step = track.children[1].offsetLeft - track.children[0].offsetLeft, end = STOP + (Math.random() - 0.5) * 0.7, me = run;
    return new Promise((done) => {
      let from = 0, at = -1;
      requestAnimationFrame(function move(now) {
        if (cut || me !== run) { done(); return; }
        from = from || now;
        const t = Math.min(1, (now - from) / 1000 / TIME), pos = FROM + (end - FROM) * Math.sin(t * Math.PI / 2), i = Math.round(pos);
        track.style.transform = `translate3d(${-pos * step}px, 0, 0)`;
        if (i !== at) { at = i; TV.Vault.tint(rankOf(ids[i])); TV.emit('crateTick', { level: level(ids[i]) }); }
        if (t < 1) requestAnimationFrame(move); else done();
      });
    }).then(async () => {
      if (cut || me !== run) return;
      const last = track.children[STOP];
      last.classList.add('it'); $('drop-strip').classList.add('stopped'); TV.emit('crateStop', { level: level(got.id) });
      await until(420);
      if (cut || me !== run) return;
      last.animate([{ opacity: 1 }, { opacity: 1, offset: 0.85 }, { opacity: 0, transform: 'translateY(36vh) scale(.4)' }], { duration: 330, easing: 'cubic-bezier(.6, 0, .95, .5)', fill: 'forwards' }); // into the crate
      await until(320);
    });
  }
  function flash(rank) { toned($('drop-flash'), rank).animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.2, .6, .4, 1)' }); }

  function fillPrize({ id, fresh, back }) {
    const { weapon, rank, name } = LIST[id];
    toned($('drop-prize'), rank);
    $('prize-rank').replaceChildren(make('strong', { textContent: R[rank].name }), `${F.WEAPONS[weapon]} finish`); $('prize-name').textContent = name;
    $('prize-note').replaceChildren(...(fresh ? [make('em', { textContent: 'New' }), LIST[id].text] : ['You already have this one.', coins(back), 'back.']));
    paintPrize(id);
  }
  function paintPrize(id) {
    const hint = paintUse($('prize-use'), id);
    $('prize-use').className = worn(id) ? '' : 'primary';
    if (hint) $('prize-note').textContent = hint;
    paintOpen($('prize-again'), 'Open another');
  }

  // Left and right walk along the cards. Drag the weapon to turn it, and scroll to see it up close
  function keys(e) {
    if (!game || $('crate').hidden) return;
    const press = e.key === 'Enter' || e.key === ' ', by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (busy()) { if (press || e.key === 'Escape') { e.preventDefault(); if (!e.repeat) skip(); } }
    else if (press && e.repeat) e.preventDefault(); // held down since before
    else if (e.key === 'Escape') { e.preventDefault(); if (near()) zoom(-99); else if (view === 'prize') back(); else game.leave(); }
    else if (by && view === 'contents') { e.preventDefault(); const all = [...$('drop-finds').querySelectorAll('button')], b = all[(all.findIndex((q) => q.dataset.id === chosen) + by + all.length) % all.length]; b.click(); b.focus(); }
  }
  function back() { if (busy()) return; chosen = won || chosen; contents(); $('drop-open').focus({ preventScroll: true }); }
  function dragging() {
    let from = null;
    const end = () => { from = null; $('crate').classList.remove('turning'); };
    $('crate').addEventListener('pointerdown', (e) => {
      if (busy()) { skip(); return; }
      if (e.button !== 0 || e.target.closest('button') || (view === 'contents' && !near() && e.target.id !== 'drop-free')) return;
      from = e.clientX; $('crate').setPointerCapture(e.pointerId); $('crate').classList.add('turning');
    });
    $('crate').addEventListener('pointermove', (e) => { if (from === null) return; TV.Vault.turnBy((e.clientX - from) * 0.011); from = e.clientX; });
    $('crate').addEventListener('pointerup', end); $('crate').addEventListener('pointercancel', end);
  }

  // g: what game.js lends us, see there
  function init(g) {
    game = g;
    addEventListener('keydown', keys);
    dragging(); $('crate').addEventListener('wheel', wheel, { passive: false });
    addEventListener('resize', place); $('crate').addEventListener('scroll', place, { passive: true });
    $('drop-open').addEventListener('click', open); $('prize-again').addEventListener('click', open); $('prize-back').addEventListener('click', back);
    $('drop-use').addEventListener('click', () => { use(chosen); describe(chosen); });
    $('prize-use').addEventListener('click', () => { use(won); paintPrize(won); $('prize-again').focus({ preventScroll: true }); });
  }
  // The game has already put the screen up
  function show() {
    TV.Render.openDock(true);
    won = ''; since = 0;
    contents(); since = 0;
    $('crate').scrollTop = 0; $('drop-open').focus({ preventScroll: true });
  }
  function close() { run++; view = ''; if (hurry) hurry(); TV.Store.settle(); TV.Render.openDock(false); }

  TV.Crate = { init, show, close, chances, draw, deal, picture, price: () => price(TV.Store.bag), get full() { return full(TV.Store.bag); }, get free() { return !full(TV.Store.bag) && price(TV.Store.bag) === 0; }, get view() { return view; } };
})();

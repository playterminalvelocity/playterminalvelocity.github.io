// The store: coins you earn by playing, the kits they buy, and the way to the Dead Drop, see crate.js. Prices, pay and the
// closing date are in config.js. Coins and what you own are kept in this browser only. There is no real money anywhere in here.
(() => {
  const L = TV.Looks, S = TV.C.store, $ = (id) => document.getElementById(id);
  const KITS = Object.keys(S.kits), ends = new Date(`${S.until}T23:59:59`), open = () => Date.now() <= ends;
  const n = (v) => v.toLocaleString(), day = ends.toLocaleDateString('en', { day: 'numeric', month: 'long' });
  let bag = null, game, picked = '', asking = '', run = 0, late = 0; // picked: the kit on the figure. asking: the one waiting for a yes. run: coins since the match began. late: coins back from a crate that is still being opened

  const make = (tag, o, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
  const count = (v) => (Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0), some = (all, had) => (Array.isArray(had) ? all.filter((k) => had.includes(k)) : []);
  const save = () => { try { localStorage.setItem('tv.store', JSON.stringify(bag)); } catch (e) { /* storage blocked: it lasts until the page closes */ } };

  // look: what they had on last time. Anyone already wearing a kit from before it was sold keeps it.
  function load(look) {
    let kept = null;
    try { kept = JSON.parse(localStorage.getItem('tv.store') || 'null'); } catch (e) { /* unreadable: start again */ }
    if (kept && typeof kept === 'object') {
      bag = { coins: count(kept.coins), owned: some(KITS, kept.owned), finishes: some(Object.keys(TV.Finishes.LIST), kept.finishes), opened: count(kept.opened), dry: count(kept.dry) };
      return;
    }
    const worn = look && typeof look === 'object' ? look : {};
    bag = { coins: 0, owned: KITS.filter((k) => !L.LOCKED[k].boss && Object.keys(L.SLOTS).some((s) => worn[s] === k)), finishes: [], opened: 0, dry: 0 }; // opened, dry: see crate.js
    save();
  }

  function pay(coins) {
    if (!(coins > 0)) return;
    bag.coins += coins; run += coins;
    save(); paintCoins();
  }
  // Opening a crate. f changes the bag and says what came out. All of it is saved before anything is shown, so closing the page
  // halfway loses nothing. Coins that come back are only shown once settle() is called
  function trade(f) {
    const got = f(bag);
    if (got) { late = got.back; save(); paintCoins(); }
    return got;
  }
  const settle = () => { late = 0; paintCoins(); };

  // Coins for whatever just happened in the match. Practice, warming up and matches with bots pay nothing.
  function earn(match) {
    const waves = () => match().mode === 'waves', live = () => match().online && match().phase === 'live' && !match().botted;
    TV.on('slain', (e) => { if (e.by === 'you' && e.who !== 'you') pay(waves() ? S.pay.kill : live() ? S.pay.player : 0); });
    TV.on('bossDown', (e) => { if (!e.practice) pay(S.pay.boss); });
    TV.on('wave', (e) => { if (e.n > 1) pay(S.pay.wave); });
    TV.on('matchOver', (e) => { if (!match().botted) pay(e.won ? S.pay.win : S.pay.played); });
    TV.on('round', (e) => { if (e.n === 1) run = 0; });
  }

  // ---------- The screen ----------
  const have = (k) => game.unlocked().includes(k);
  function buy(k) {
    const price = S.kits[k].price;
    if (have(k) || !open() || bag.coins < price) return;
    bag.coins -= price; bag.owned.push(k); asking = '';
    save();
    wear(k);
    say(`${L.KITS[k].name} is yours, and you're wearing it. Mix the pieces in the Locker.`);
  }
  function wear(k) { picked = k; game.wear(L.wear(game.look(), k)); TV.Render.setLook(game.look()); TV.emit('wear', {}); }
  function preview(k) {
    picked = picked === k ? '' : k;
    TV.Render.setLook(picked ? L.wear(game.look(), k) : game.look());
    TV.emit('wear', {});
  }
  const say = (text) => { $('store-note').textContent = text; $('store-note').hidden = !text; };

  function card(k) {
    const { price, note } = S.kits[k], name = L.KITS[k].name, mine = have(k), worn = L.kitOf(game.look()) === k, short = price - bag.coins, sold = open();
    const button = (key, text, f, o = {}) => {
      const b = make('button', { type: 'button', textContent: text, ...o });
      b.dataset.key = `${k}-${key}`;
      b.addEventListener('click', () => { say(''); f(); paint(); });
      return b;
    };
    const acts = make('div', { className: 'actions' });
    if (mine) acts.append(button('main', worn ? 'Wearing it' : 'Wear it', () => { wear(k); say(`You're wearing ${name}.`); }, { disabled: worn }));
    else {
      if (sold) {
        acts.append(short > 0 ? button('main', `${n(short)} to go`, () => {}, { disabled: true })
          : asking === k ? button('main', `Spend ${n(price)} coins`, () => buy(k), { className: 'primary' })
            : button('main', 'Buy', () => { asking = k; if (picked !== k) preview(k); }, { className: 'primary' }));
      }
      if (asking === k && short <= 0) acts.append(button('cancel', 'Cancel', () => { asking = ''; }));
      else {
        const b = button('try', picked === k ? 'Take it off' : 'Try it on', () => { asking = ''; preview(k); }, { className: 'try' });
        b.setAttribute('aria-pressed', picked === k);
        acts.append(b);
      }
    }
    for (const b of acts.children) b.setAttribute('aria-label', `${b.textContent}: ${name}`);
    const boss = L.LOCKED[k].boss, shot = make('img', { src: `art/kit-${k}.webp`, alt: '', draggable: false }); // made by tools/posters.js
    shot.addEventListener('error', () => shot.remove());
    return make('article', { className: `ware${picked === k ? ' on' : ''}` }, shot, make('div', {},
      make('header', {}, make('h3', { textContent: name }), mine ? make('span', { className: 'mine', textContent: 'Yours' }) : make('span', { className: 'coins', textContent: n(price) })),
      make('p', { textContent: note }), ...(boss && !mine ? [make('p', { className: 'quiet', textContent: `Or ${boss} to get it for free.` })] : []), acts));
  }
  function paint() {
    const at = document.activeElement && document.activeElement.dataset.key;
    paintCoins();
    $('store-ends').textContent = open() ? `Limited kits. They leave the store after ${day}, but whatever you buy is yours to keep.` : 'The limited kits have left the store. Whatever you bought is still yours.';
    $('wares').replaceChildren(...KITS.map(card));
    const cost = TV.Crate.price(), tag = $('crate-price'); // the way to the Dead Drop
    tag.className = cost && !TV.Crate.full ? 'coins' : ''; tag.textContent = TV.Crate.full ? 'All yours' : cost ? n(cost) : 'Free';
    if (at) { // the buttons are new: keep the keyboard where it was
      const same = $('wares').querySelector(`[data-key="${at}"]:not(:disabled)`) || $('wares').querySelector(`[data-key="${at.split('-')[0]}-main"]:not(:disabled)`) || $('store').querySelector('button:not(:disabled)');
      if (same) same.focus({ preventScroll: true });
    }
  }
  // The balance stays in the top right corner in the menus. It is hidden during a game
  const paintCoins = () => { $('purse').hidden = false; for (const e of document.querySelectorAll('[data-coins]')) e.textContent = n(bag.coins - late); };

  addEventListener('keydown', (e) => { if (game && e.key === 'Escape' && !$('store').hidden) { e.preventDefault(); game.leave(); } });

  // g: what game.js lends us, see there
  function init(g) { game = g; earn(g.match); paintCoins(); }
  function show() { picked = asking = ''; say(''); paint(); }
  // Take off whatever was only being tried on
  const close = () => { picked = asking = ''; TV.Render.setLook(game.look()); };

  TV.Store = {
    load, init, pay, trade, settle, show, close, paintCoins, newRun: () => { run = 0; }, get run() { return run; }, get coins() { return bag.coins; }, get open() { return open(); },
    get bag() { return bag; }, get owned() { return [...bag.owned, ...bag.finishes]; }, // the kits and the finishes that are yours
  };
})();

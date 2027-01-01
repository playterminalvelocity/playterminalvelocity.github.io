// Which key, mouse button or controller button does what. Players change it under Controls in the settings, see controls.js, and
// game.js and pad.js ask here. A key goes by its place on the keyboard ('KeyF'), a mouse button is 'Mouse0' and up, scrolling is
// 'WheelUp' and 'WheelDown', and a controller button is its number in the order browsers give them.
(() => {
  // in: the heading it is under. hold: it works for as long as you hold it, so scrolling can't do it. key, pad: up to two each, as they
  // are for a new player. Without one of them it can't be changed there: a stick does it, or another button
  const LIST = {
    fwd: { in: 'Move', name: 'Forward', hold: true, key: ['KeyW', 'ArrowUp'] },
    back: { in: 'Move', name: 'Backward', hold: true, key: ['KeyS', 'ArrowDown'] },
    left: { in: 'Move', name: 'Left', hold: true, key: ['KeyA', 'ArrowLeft'] },
    right: { in: 'Move', name: 'Right', hold: true, key: ['KeyD', 'ArrowRight'] },
    jump: { in: 'Move', name: 'Jump, wall run', key: ['Space'], pad: [0] },
    dash: { in: 'Move', name: 'Dash', key: ['Shift'], pad: [4] },
    slide: { in: 'Move', name: 'Slide, crouch', hold: true, key: ['Control', 'KeyC'], pad: [1, 11] },
    grapple: { in: 'Move', name: 'Grapple', hold: true, key: ['Mouse2'], pad: [6] },
    fire: { in: 'Fight', name: 'Shoot, slash', hold: true, key: ['Mouse0'], pad: [7] },
    parry: { in: 'Fight', name: 'Parry', key: ['KeyF'], pad: [5] },
    reload: { in: 'Fight', name: 'Reload', key: ['KeyR'], pad: [2] },
    swap: { in: 'Fight', name: 'Switch weapon', key: ['WheelUp', 'WheelDown'], pad: [3] },
    first: { in: 'Fight', name: 'First weapon', key: ['Digit1'] },
    second: { in: 'Fight', name: 'Second weapon', key: ['Digit2'] },
    kit: { in: 'Match', name: 'Change loadout', key: ['KeyQ'], pad: [13] },
    emotes: { in: 'Match', name: 'Emote wheel', hold: true, key: ['KeyG'], pad: [12] },
    board: { in: 'Match', name: 'Scoreboard', hold: true, key: ['Tab'], pad: [8] },
    chat: { in: 'Match', name: 'Chat, online', key: ['Enter', 'KeyT'] },
    foe: { in: 'Match', name: 'Next enemy, in practice', padName: 'Next enemy, or back to the lobby', key: ['KeyB'], pad: [15] },
    lobby: { in: 'Match', name: 'Everyone back to the lobby', key: ['KeyL'] },
  };
  const ALL = Object.keys(LIST), PAUSE = { key: 'Escape', pad: 9 }; // these two always pause, so there is always a way out
  const BANNED = ['Escape', 'F5', 'F11', 'F12', 'MetaLeft', 'MetaRight', 'ContextMenu', 'PrintScreen', 'Unidentified']; // the browser or Windows wants them

  let game = null, now = {}; // now: { key: { jump: ['Space', null], ... }, pad: ... }
  let map = null; // what is printed on the keys of this keyboard, where the browser says so

  const pair = (l) => [l[0] ?? null, l[1] ?? null], same = (a, b) => a[0] === b[0] && a[1] === b[1];
  const has = (dev, what) => !!LIST[what][dev];
  const norm = (code) => code.replace(/^(Shift|Control|Alt)(Left|Right)$/, '$1'); // the left and the right one are the same
  const known = (dev, code) => (dev === 'pad' ? Number.isInteger(code) && code >= 0 && code < 16 && code !== PAUSE.pad : typeof code === 'string' && /^[A-Z][A-Za-z0-9]{1,24}$/.test(code) && !BANNED.includes(code));
  const fits = (what, code) => !(LIST[what].hold && /^Wheel/.test(code));

  // What the player changed goes first, and the rest is as for a new player as far as it is still free
  function build(dev, saved) {
    const mine = saved && typeof saved === 'object' ? saved : {}, taken = new Set(), t = {};
    const put = (what, list) => { t[what] = pair(list).map((c) => { if (c === null || !known(dev, c) || !fits(what, c) || taken.has(c)) return null; taken.add(c); return c; }); };
    const all = ALL.filter((w) => has(dev, w)), set = all.filter((w) => Array.isArray(mine[w]) && (mine[w].every((c) => c === null) || mine[w].some((c) => known(dev, c) && fits(w, c))));
    for (const w of set) put(w, mine[w]);
    for (const w of all) if (!set.includes(w)) put(w, LIST[w][dev]);
    now[dev] = t;
  }
  function keep() {
    const out = {};
    for (const dev of ['key', 'pad']) { out[dev] = {}; for (const w in now[dev]) if (!same(now[dev][w], pair(LIST[w][dev]))) out[dev][w] = now[dev][w]; }
    if (game) game.keep(out);
    TV.emit('keys', {});
  }
  function load(saved) { const s = saved && typeof saved === 'object' ? saved : {}; build('key', s.key); build('pad', s.pad); }
  load(null);

  const slots = (dev, what) => now[dev][what] || [null, null];
  const of = (dev, what) => slots(dev, what).filter((c) => c !== null);
  const is = (what, code) => slots('key', what).includes(code);
  const owner = (dev, code) => Object.keys(now[dev]).find((w) => now[dev][w].includes(code));

  // Puts code in one of the two places. If something else had it, the two change places. Says who that was, and what they have now
  function set(dev, what, i, code) {
    const t = now[dev], was = t[what][i], from = owner(dev, code);
    if (from) { const k = t[from].indexOf(code); t[from][k] = was !== null && fits(from, was) ? was : null; }
    t[what][i] = code;
    keep();
    return from && from !== what ? { from, left: of(dev, from) } : null;
  }
  function wipe(dev, what, i) { now[dev][what][i] = null; keep(); }
  function reset(dev) { build(dev, null); keep(); }
  const changed = (dev) => Object.keys(now[dev]).some((w) => !same(now[dev][w], pair(LIST[w][dev])));

  // ---------- Names ----------
  const NAMES = {
    Control: 'Ctrl', Backspace: 'Back', CapsLock: 'Caps', Delete: 'Del', Insert: 'Ins', PageUp: 'PgUp', PageDown: 'PgDn', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
    Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: '\'', Comma: ',', Period: '.', Slash: '/', Backslash: '\\', IntlBackslash: '\\', Backquote: '`',
    NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .', NumpadEnter: 'Num Enter',
    Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5', WheelUp: 'Scroll up', WheelDown: 'Scroll down', Wheel: 'Scroll', Escape: 'Esc',
  };
  function nameOf(code) {
    const print = map && /^(Key|Digit|Minus|Equal|Bracket|Semicolon|Quote|Comma|Period|Slash|Back(slash|quote)|Intl)/.test(code) && map.get(code);
    if (print && print.trim()) return print.toUpperCase();
    return NAMES[code] || code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
  }
  // Scrolling either way is one thing to look at
  const shown = (what) => { const l = of('key', what); return l.includes('WheelUp') && l.includes('WheelDown') ? ['Wheel'] : l; };
  const say = (what) => { const l = shown(what); return l.length ? nameOf(l[0]) : 'its key'; };

  // game: what game.js lends us. binds: what was saved, keep: saves it
  function init(g) {
    game = g; load(g.binds());
    const k = navigator.keyboard;
    if (k && k.getLayoutMap) k.getLayoutMap().then((m) => { map = m; TV.emit('keys', {}); }).catch(() => {});
  }

  TV.Keys = { LIST, PAUSE, init, norm, known, fits, has, slots, of, is, owner, set, wipe, reset, changed, nameOf, shown, say };
})();

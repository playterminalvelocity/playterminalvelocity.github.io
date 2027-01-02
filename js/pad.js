// Playing with a controller, on a computer or a phone. It fills the same `input` as the keyboard and mouse, see game.js, so the rules
// know nothing about it. It takes over when you press something on it, and hands back when you touch the mouse, the keys or the screen.
// Its looks are in css/pad.css, its numbers are `pad` in config.js.
(() => {
  const C = TV.C, N = C.pad, html = document.documentElement, $ = (id) => document.getElementById(id);
  // A button is its number in the order browsers give them. What each one does in a match is up to the player, see keys.js. In the menus
  // they always do the same, and so does the one that pauses
  const OK = 0, BACK = 1, CLEAR = 2, PAUSE = TV.Keys.PAUSE.pad, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15, COUNT = 16, { NAMES } = TV.Glyphs;

  let game, on = false, seen = false, kind = 'xbox', index = -1, warned = false; // on: the controller is what they are using. index: which one, there can be several
  let down = Array(COUNT).fill(false), hits = [], where = ''; // down: held now. hits: pressed since the last frame. where: menu, pick or play
  const stale = new Set(); // held since something else was on the screen, so not meant for this
  let left = { x: 0, y: 0, m: 0 }, right = left;
  let edgeT = 0, point = null, pointT = 0; // edgeT: how long the right stick has been all the way over. point: where it was on the emote wheel
  let way = '', wayT = 0, checkT = 0; // the direction held in a menu, and when it counts again
  let lamp = null, asked = false; // keeps the screen from going dark: no one touches it while they play

  // ---------- Reading it ----------
  function pads() { try { return [...navigator.getGamepads()].filter((g) => g && g.connected); } catch (e) { return []; } }
  const push = (g, i) => { const b = g.buttons[i]; return b ? Math.max(b.value, b.pressed ? 1 : 0) : 0; };
  const busy = (g) => g.buttons.some((b, i) => i < COUNT && push(g, i) > 0.5) || g.axes.slice(0, 4).some((v) => Math.abs(v) > 0.6);
  // Nothing in the middle, everything a little before the edge, and even in between
  function stick(x = 0, y = 0, dead) {
    const d = Math.hypot(x, y), m = TV.clamp((d - dead) / (N.edge - dead), 0, 1);
    return m ? { x: x / d * m, y: y / d * m, m } : { x: 0, y: 0, m: 0 };
  }
  function brand(id) {
    if (/054c|dualsense|dualshock|playstation|sony/i.test(id)) { NAMES.play[8] = /dualshock|05c4|09cc|0ba0/i.test(id) ? 'Share' : 'Create'; return 'play'; }
    return /057e|nintendo|joy-?con|switch/i.test(id) ? 'nin' : 'xbox';
  }

  // ---------- Whose turn it is ----------
  function release() { Object.assign(game.input, { f: 0, s: 0, jump: false, slide: false, grapple: false, fire: false }); TV.Aid.clear(); }
  function use(to) {
    if (to === on) return;
    on = to; release(); edgeT = 0; checkT = 0;
    html.classList.toggle('pad-on', on);
    label(); game.hands(on);
    TV.emit('hands', { on });
  }
  // What to press for something, in words: the button if they are on the controller, or else the key
  function say(what) {
    if (!on) return TV.Keys.say(what);
    const l = TV.Keys.of('pad', what === 'lobby' ? 'foe' : what);
    return l.length ? NAMES[kind][l[0]] : 'its button';
  }
  const label = () => TV.emit('pad', {}); // the names and drawings on the screen are for another controller now, or for none
  function meet(g) {
    const was = seen, k = brand(g.id);
    index = g.index; seen = true;
    html.classList.add('has-pad');
    kind = k; label();
    if (!was) tell('Controller connected', 'How to play lists the buttons');
  }
  function tell(title, text) {
    const t = document.createElement('div'), s = document.createElement('strong'), p = document.createElement('small');
    t.className = 'toast'; s.textContent = title; p.textContent = text; t.append(s, p);
    $('toasts').append(t); setTimeout(() => t.remove(), 5000);
  }

  // ---------- In a match ----------
  const held = (i) => down[i] && !stale.has(i);
  const hit = (i) => hits.includes(i);
  const holds = (what) => TV.Keys.of('pad', what).some(held), does = (what) => TV.Keys.of('pad', what).some(hit); // the same by what it does
  function look(dt, match) {
    const p = match.player;
    if (p.dead || !right.m) { edgeT = 0; return; }
    if (p.emote && !p.emote.held) p.hold();
    const near = TV.Aid.near, k = right.m * TV.settings.stick * (near ? C.touch.slow : 1); // the further, the faster: small moves stay small
    edgeT = right.m > 0.97 && !near ? edgeT + dt : 0;
    const more = 1 + (N.boost - 1) * TV.clamp((edgeT - N.wait) / N.rise, 0, 1); // held all the way over it speeds up, to turn round
    p.yaw -= right.x * k * N.turn * more * dt;
    p.pitch = TV.clamp(p.pitch - right.y * k * N.tilt * (TV.settings.flip ? -1 : 1) * dt, -1.55, 1.55);
  }
  function wheel(dt, input) {
    // The stick is back in the middle a moment before the other thumb lets go: what it pointed at still counts
    if (right.m > 0.35) { point = right; pointT = N.keep; } else if ((pointT -= dt) <= 0) point = null;
    TV.Wheel.point(point ? point.x : 0, point ? point.y : 0);
    if (!holds('emotes') || does('fire')) input.emoteP = TV.Wheel.take() || input.emoteP;
  }
  function play(dt, match) {
    const { input } = game, p = match.player;
    input.f = -left.y; input.s = left.x;
    if (hit(PAUSE)) { game.pause(); return; }
    if (does('jump')) TV.Aid.jump(p, input);
    if (does('dash')) input.dashP = true;
    if (does('parry')) input.parryP = true;
    if (does('reload')) input.reloadP = true;
    if (does('swap')) input.cycle = true;
    if (does('grapple')) input.grappleP = true;
    if (does('fire') && !TV.Wheel.open) input.fireP = true;
    input.slide = holds('slide'); input.grapple = holds('grapple'); input.fire = holds('fire') && !TV.Wheel.open;
    if (does('foe')) game.next();
    if (does('kit')) { TV.Wheel.close(); game.kit(); return; }
    if (does('emotes') && !p.dead) { point = null; TV.Wheel.hold(!!p.emote); }
    if (TV.Wheel.open) wheel(dt, input); else look(dt, match);
  }
  // The two loadout cards
  function choose(match) {
    const { input } = game, s = match.holding && left.m > right.m ? left : right;
    if (hit(PAUSE)) { game.pause(); return; }
    Object.assign(input, { f: match.holding ? 0 : -left.y, s: match.holding ? 0 : left.x, slide: false, grapple: false, fire: false });
    if (hit(LEFT) || s.x < -0.5) TV.Pick.light(0); else if (hit(RIGHT) || s.x > 0.5) TV.Pick.light(1);
    if (hit(OK)) TV.Pick.take(); else if (hit(BACK) || does('kit')) { if (!match.holding) game.kit(); }
  }

  // ---------- In the menus ----------
  const root = () => [...document.querySelectorAll('dialog[open]')].pop() || document.querySelector('.screen:not([hidden])');
  const shows = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[inert]'); };
  const things = (r) => [...r.querySelectorAll('button, input, [role=radio]')].filter((e) => !e.disabled && !e.matches('.wipe') && shows(e));
  const first = (all) => all.find((e) => e.matches('.card[aria-pressed=true]')) || all.find((e) => e.matches('.card')) || all.find((e) => e.matches('.primary')) || all[0];
  function go(e) { if (!e) return; e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }

  // The nearest thing that way, by where it is on the screen
  function step(all, at, dir) {
    const a = at.getBoundingClientRect(), flat = dir === 'left' || dir === 'right', sign = dir === 'right' || dir === 'down' ? 1 : -1;
    const span = (r, x) => (x ? [r.left, r.right] : [r.top, r.bottom]), mid = ([p, q]) => (p + q) / 2;
    const a1 = span(a, flat), a2 = span(a, !flat);
    let best = null, least = Infinity;
    for (const e of all) {
      if (e === at) continue;
      const r = e.getBoundingClientRect(), b1 = span(r, flat), b2 = span(r, !flat);
      const ahead = sign > 0 ? b1[0] - a1[1] : a1[0] - b1[1];
      if ((mid(b1) - mid(a1)) * sign < 3 || ahead < -Math.min(a1[1] - a1[0], b1[1] - b1[0]) / 2) continue;
      const aside = Math.max(0, b2[0] - a2[1], a2[0] - b2[1]), score = Math.max(0, ahead) + aside * (flat ? 6 : 2.5) + Math.abs(mid(b2) - mid(a2)) * 0.12;
      if (score < least) { least = score; best = e; }
    }
    return best;
  }
  function press(e) {
    if (e.matches('input[type=text]')) return; // that needs a keyboard
    if (e.click) e.click(); else e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); // a place on the emote wheel is a drawing
  }
  const key = (name) => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: name, code: name, bubbles: true, cancelable: true }));
  function back(r) {
    const click = (sel) => { const b = [...r.querySelectorAll(sel)].find((e) => !e.disabled && shows(e)); if (b) b.click(); };
    if (r.tagName === 'DIALOG') r.close();
    else if (['wardrobe', 'store', 'crate'].includes(r.id)) key('Escape');
    else if (r.id === 'pause') click('[data-act=resume]');
    else if (r.id === 'online') { if (r.dataset.view === 'lobby') go(r.querySelector('.stack [data-act=leave]')); else click('.shut, [data-act=cancel]'); } // never out of a lobby by accident
  }
  function menu(dt) {
    const r = root();
    if (!r) return;
    const crate = r.id === 'crate', opening = crate && !['contents', 'prize'].includes(TV.Crate.view);
    if (opening) { if (hit(OK) || hit(BACK)) key('Escape'); return; } // see it at once
    if (hit(BACK)) { back(r); return; }
    if (hit(PAUSE) && r.id === 'pause') { back(r); return; }
    if (hit(4) || hit(5)) {
      const t = [...r.querySelectorAll('#ways button, .sides button')], tabs = [...r.querySelectorAll('[role=tab]')].filter(shows);
      const now = t.findIndex((e) => e.getAttribute('aria-pressed') === 'true');
      if (t.length) t[now < 0 ? +hit(5) : TV.clamp(now + (hit(5) ? 1 : -1), 0, t.length - 1)].click();
      if (tabs.length) { const b = tabs[TV.clamp(tabs.findIndex((e) => e.getAttribute('aria-selected') === 'true') + (hit(5) ? 1 : -1), 0, tabs.length - 1)]; b.click(); go(b); }
    }

    let at = document.activeElement;
    const lost = !at || !r.contains(at) || !at.matches('button, input, [role=radio]') || at.disabled || !shows(at);
    const found = lost && (hits.length > 0 || (checkT -= dt) <= 0);
    if (found) { checkT = 0.2; go(first(things(r))); if (hit(OK)) return; at = document.activeElement; } // always something to press

    const s = left.m > 0.55 ? left : null, flat = s && Math.abs(s.x) > Math.abs(s.y);
    const to = held(UP) ? 'up' : held(DOWN) ? 'down' : held(LEFT) ? 'left' : held(RIGHT) ? 'right' : !s ? '' : flat ? (s.x > 0 ? 'right' : 'left') : s.y > 0 ? 'down' : 'up';
    if (found) { way = to; wayT = N.hold; } else if (to !== way) { way = to; wayT = 0; } else // the first push only shows where you are
      wayT -= dt;
    if (way && wayT <= 0 && at && r.contains(at)) {
      wayT = wayT === 0 ? N.hold : N.again;
      const by = way === 'right' ? 1 : way === 'left' ? -1 : 0;
      if (by && at.type === 'range') { if (by > 0) at.stepUp(); else at.stepDown(); at.dispatchEvent(new Event('input', { bubbles: true })); }
      else go(step(things(r), at, way));
    }
    if (hit(OK) && at && r.contains(at)) press(at);
    if (hit(CLEAR) && at && at.matches('.bind')) TV.Controls.wipe(at);

    if (!right.m) return;
    if (r.id === 'wardrobe') TV.Render.stage.turn += right.x * 3.2 * dt; else if (crate) TV.Vault.turnBy(right.x * 3.2 * dt);
    if (Math.abs(right.y) > 0.3) {
      const long = [r, ...r.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY));
      if (long) long.scrollTop += right.y * 1100 * dt;
    }
  }

  // ---------- Every frame, before the rules ----------
  function frame(dt) {
    if (!game) return;
    const all = pads(), good = all.filter((g) => g.mapping === 'standard');
    if (all.length && !good.length && !warned) { warned = true; tell('Controller not recognised', 'This browser doesn\'t know its buttons. Try Chrome or Edge'); }
    const now = good.find((g) => g.index !== index && busy(g)), g = now || good.find((q) => q.index === index) || good[0];
    if (!g) {
      if (index >= 0) { index = -1; seen = false; down = down.map(() => false); stale.clear(); label(); if (on) { use(false); game.pause(); tell('Controller disconnected', 'Connect it again to carry on'); } }
      awake(false);
      return;
    }
    if (g.index !== index) meet(g);
    left = stick(g.axes[0], g.axes[1], N.dead); right = stick(g.axes[2], g.axes[3], N.dead);
    hits = [];
    for (let i = 0; i < COUNT; i++) {
      const v = push(g, i), to = v > (down[i] ? 0.25 : 0.4); // a trigger is let go of a little lower than it is pressed
      if (to && !down[i]) hits.push(i);
      if (!to) stale.delete(i);
      down[i] = to;
    }
    if (!on && (hits.length || left.m > 0.6 || right.m > 0.6)) use(true);
    awake(on && game.state() === 'playing');
    if (TV.Controls.waiting) { // this one is to be put somewhere, it does nothing yet
      if (hits.length) { TV.Controls.hear('pad', hits[0]); down.forEach((v, i) => { if (v) stale.add(i); }); }
      return;
    }
    if (!on) return;
    const match = game.match(), at = game.state() !== 'playing' ? 'menu' : TV.Pick.open ? 'pick' : 'play';
    if (at !== where) { // whatever is still held was for what was there before
      const was = where;
      where = at; way = ''; wayT = 0; checkT = 0;
      if (was) { down.forEach((v, i) => { if (v && !hits.includes(i)) stale.add(i); }); }
    }
    if (at === 'menu') menu(dt); else if (at === 'pick') choose(match); else play(dt, match);
    // What that press opened or closed is no business of the same press
    const after = game.state() !== 'playing' ? 'menu' : TV.Pick.open ? 'pick' : 'play';
    if (after !== at) down.forEach((v, i) => { if (v) stale.add(i); });
  }
  // Before every step of the rules
  function tick(input, match) {
    TV.Aid.walls(match.player, input);
    if (TV.settings.ease && !match.comp && !match.player.dead) TV.Aid.sight(match); else TV.Aid.near = false; // never in Competitive
  }
  // Everything is let go of: the game was paused, or has just begun
  function clear() { TV.Aid.clear(); down.forEach((v, i) => { if (v) stale.add(i); }); edgeT = 0; point = null; }

  function awake(want) {
    if (want === asked) return;
    asked = want;
    if (!want) { if (lamp) lamp.release().catch(() => {}); lamp = null; return; }
    if (!navigator.wakeLock) return;
    navigator.wakeLock.request('screen').then((l) => { if (asked) lamp = l; else l.release().catch(() => {}); }).catch(() => {}); // a low battery says no
  }

  // game: what game.js lends us. hands: the controller was taken up or put down
  function init(g) {
    game = g; label();
    const other = (e) => { if (e.isTrusted) use(false); };
    addEventListener('keydown', other, true); addEventListener('pointerdown', other, true);
    let far = 0, last = 0;
    addEventListener('mousemove', (e) => { // a knock against the table is not the mouse
      if (!on || !e.isTrusted || game.loose()) return; // without a captured mouse only a click can say so
      const t = performance.now(); far = (t - last < 200 ? far : 0) + Math.abs(e.movementX) + Math.abs(e.movementY); last = t;
      if (far > 40) { far = 0; use(false); }
    });
  }

  TV.Pad = { init, frame, tick, clear, say, get on() { return on; }, get kind() { return kind; }, get seen() { return seen; }, get board() { return on && where !== 'menu' && holds('board'); } };
})();

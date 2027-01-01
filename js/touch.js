// Playing on a phone or tablet. The left thumb moves, the right one looks around and has the buttons. All of it ends up in the same
// `input` the keyboard and mouse fill, see game.js, so the rules know nothing about it. In public matches phones only meet phones, see online.js.
// Its looks are in css/touch.css, its numbers are `touch` in config.js.
(() => {
  const C = TV.C, N = C.touch, $ = (id) => document.getElementById(id);
  // A finger and nothing better. A laptop with a touch screen still has its mouse
  const on = matchMedia('(hover: none) and (pointer: coarse)').matches;
  document.documentElement.classList.toggle('touch', on);
  // An iPhone only fills the screen when the game is opened from the Home Screen
  const bound = on && !document.documentElement.requestFullscreen, homed = !!navigator.standalone;
  document.documentElement.classList.toggle('tabbed', bound && !homed); document.documentElement.classList.toggle('homed', bound && homed);
  if (on && location.protocol.startsWith('http')) document.head.append(Object.assign(document.createElement('link'), { rel: 'manifest', href: 'app.webmanifest' }));

  let game, box, stick, knob, buttons = {}, shown = false;
  const fingers = new Map(); // by pointer id: { role, x, y } and where the stick was put down
  let watching = false, nudge = 0, lamp = null, asked = false; // watching: you are down or the match is over, so a tap is all there is. lamp: keeps the screen from going dark
  let onT = 0, rest = false; // for the gun that fires by itself

  const PADS = [
    ['fire', 'Fire'], ['parry', 'Parry'], ['jump', 'Jump'], ['slide', 'Slide'], ['dash', 'Dash'], ['grapple', 'Grapple'], ['swap', ''], ['reload', 'Reload'],
  ];
  const TOPS = [
    ['pause', 'Pause', 'M8 4v16M16 4v16'], ['scores', 'Scoreboard, while you hold it', 'M4 20v-7h4v7zM10 20V4h4v16zM16 20v-10h4v10z'], ['emote', 'Emotes', 'M12 2.500a9.500 9.500 0 1 0 0 19 9.500 9.500 0 1 0 0-19M8.500 8.500v2M15.500 8.500v2M7.500 14.500q4.500 4 9 0'],
    ['chat', 'Chat', 'M3.5 4.500h17v11.500h-10l-4.500 4v-4h-2.500zM7.500 8.500h9M7.500 12h6'], ['kit', 'Loadout'], ['foe', 'Next enemy'], ['lobby', 'Return to lobby'],
  ];

  // ---------- Fingers ----------
  function press(role, input) {
    const p = game.match().player;
    if (role === 'fire') input.fireP = true;
    else if (role === 'parry') input.parryP = true;
    else if (role === 'jump') TV.Aid.jump(p, input);
    else if (role === 'slide') input.slide = true;
    else if (role === 'dash') input.dashP = true;
    else if (role === 'grapple') input.grapple = input.grappleP = true;
    else if (role === 'swap') input.cycle = true;
    else if (role === 'reload') input.reloadP = true;
    else if (role === 'kit') game.kit();
    else if (role === 'foe') game.foe();
    else if (role === 'pause') game.pause();
    else if (role === 'lobby') game.lobby();
    else if (role === 'emote') { if (p.emote) input.emoteP = 'stop'; else TV.Wheel.hold(false); }
  }
  const holds = (role) => [...fingers.values()].some((f) => f.role === role);

  function down(e) {
    if (!shown) return;
    e.preventDefault();
    const b = e.target.closest('button'), left = e.clientX < innerWidth * N.split && !holds('stick');
    const role = b ? b.dataset.pad : watching ? 'tap' : left ? 'stick' : 'look';
    fingers.set(e.pointerId, { role, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY });
    if (b) { b.classList.add('down'); press(role, game.input); }
    if (role === 'stick') steer(fingers.get(e.pointerId)); else if (role === 'tap') game.input.fireP = true; // on to the next team-mate, or past the kill cam
    nudge = 0;
  }
  function move(e) {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    e.preventDefault();
    const dx = e.clientX - f.x, dy = e.clientY - f.y;
    f.x = e.clientX; f.y = e.clientY;
    if (f.role === 'stick') steer(f); else look(dx, dy); // a thumb on a button can aim as well
  }
  function up(e) {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId);
    if (buttons[f.role] && !holds(f.role)) buttons[f.role].classList.remove('down');
    const { input } = game;
    if (f.role === 'stick') { input.f = input.s = 0; stick.classList.remove('down'); place(null); }
    if (f.role === 'slide') input.slide = holds('slide');
    if (f.role === 'grapple') input.grapple = holds('grapple');
  }
  // The stick is wherever the thumb comes down. Past its edge it follows along, so turning round never needs a long way back
  function steer(f) {
    let dx = f.x - f.ox, dy = f.y - f.oy;
    const d = Math.hypot(dx, dy);
    if (d > N.reach) { f.ox = f.x - dx / d * N.reach; f.oy = f.y - dy / d * N.reach; dx = f.x - f.ox; dy = f.y - f.oy; }
    const go = d > N.dead, { input } = game;
    input.f = go ? -dy / N.reach : 0; input.s = go ? dx / N.reach : 0;
    stick.classList.add('down'); place(f, dx, dy);
  }
  function place(f, dx = 0, dy = 0) {
    stick.style.transform = f ? `translate(${f.ox}px, ${f.oy}px)` : '';
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  function look(dx, dy) {
    const p = game.match().player;
    if (p.dead) return;
    if (p.emote && !p.emote.held) { nudge += Math.abs(dx) + Math.abs(dy); if (nudge < 14) return; p.hold(); } // round yourself while you dance
    const k = N.look * TV.settings.sens * (TV.Aid.near ? N.slow : 1);
    p.yaw -= dx * k; p.pitch = TV.clamp(p.pitch - dy * k, -1.55, 1.55);
  }

  // ---------- Every step of the rules ----------
  function tick(input, match, dt) {
    const p = match.player, g = p.gun;
    TV.Aid.walls(p, input);
    const aimed = TV.Aid.sight(match), own = holds('fire');
    onT = aimed ? onT + dt : 0;
    // It stops while its shots would still go straight, and waits until they do again. Holding the button goes on for as long as you like
    if (p.spray >= g.recoil.steady) rest = true; else if (p.spray < g.recoil.steady * 0.35) rest = false;
    const auto = TV.settings.autofire && !TV.Chat.open && match.thumbs !== false && onT > N.delay && !rest && p.weapon === 0 && p.ready && p.ammo > 0 && p.reloadT <= 0 && !p.emote && !match.holding;
    input.fire = own || auto && !g.tap;
    if (auto && g.tap && p.fireCd <= 0) input.fireP = true;
  }

  // ---------- Every frame ----------
  function clear() {
    fingers.clear(); TV.Aid.clear(); onT = 0;
    if (!box) return;
    for (const b of Object.values(buttons)) b.classList.remove('down');
    stick.classList.remove('down'); place(null);
  }
  const put = (b, text) => { if (b.textContent !== text) b.textContent = text; };
  function frame(match, playing) {
    if (!on) return;
    awake(playing || match.online && !match.lost);
    const p = match.player, show = playing && !TV.Pad.on && !TV.Chat.open, picking = TV.Pick.open, over = match.phase === 'over', idle = p.dead || over, wheel = TV.Wheel.open;
    if (show !== shown) { shown = show; box.hidden = !show; if (!show) clear(); }
    if (!show) return;
    for (const [name, v] of [['picking', picking], ['watching', idle], ['wheeling', wheel]]) {
      if (v === box.classList.contains(name)) continue;
      box.classList.toggle(name, v); clear(); Object.assign(game.input, { f: 0, s: 0, slide: false, grapple: false, fire: false });
    }
    watching = idle;
    const b = buttons, gun = p.weapon === 0, set = (k, name, v) => b[k].classList.toggle(name, !!v);
    put(b.fire, gun ? 'Fire' : p.finishTarget(match) ? 'Finish' : 'Slash');
    put(b.swap, (gun ? p.blade : p.gun).name);
    b.reload.hidden = !gun; b.kit.hidden = match.holding || !match.choosable; b.foe.hidden = match.mode !== 'practice' || picking;
    b.scores.hidden = match.mode === 'practice' || over || picking; b.emote.hidden = p.dead || picking; b.chat.hidden = !TV.Chat.can || picking; b.lobby.hidden = !over || !match.canReturn;
    set('parry', 'spent', p.parryCd > 0 || p.helpless || p.fatigueT > 0); set('fire', 'spent', p.helpless);
    set('dash', 'spent', p.dashCharges < 1); set('jump', 'lit', p.wallRun);
    set('grapple', 'lit', p.grapple || p.grappleCd <= 0 && p.grappleTarget(match));
  }

  // A lobby or a team-mate's fight is watched without a touch, and the phone would go to sleep
  function awake(want) {
    want = want && !document.hidden;
    if (want === asked) return;
    asked = want;
    if (!want) { if (lamp) lamp.release().catch(() => {}); lamp = null; return; }
    if (!navigator.wakeLock) return;
    navigator.wakeLock.request('screen').then((l) => { if (asked) lamp = l; else l.release().catch(() => {}); }).catch(() => {}); // a low battery says no
  }

  // game: what game.js lends us
  function init(g) {
    game = g;
    if (!on) return;
    const make = (tag, o, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
    const button = ([id, name, icon]) => {
      const e = make('button', { type: 'button', tabIndex: -1, textContent: icon ? '' : name, className: `pad ${id}` });
      if (icon) { e.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>`; e.setAttribute('aria-label', name); }
      e.dataset.pad = id; buttons[id] = e; return e;
    };
    box = $('touch'); knob = make('i', {}); stick = make('div', { id: 'stick' }, knob);
    box.append(stick, make('div', { className: 'tops' }, ...TOPS.map(button)), make('div', { className: 'pads' }, ...PADS.map(button)));
    box.addEventListener('pointerdown', down); box.addEventListener('pointermove', move);
    for (const type of ['pointerup', 'pointercancel']) box.addEventListener(type, up);
    for (const type of ['touchstart', 'touchmove', 'touchend']) box.addEventListener(type, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // no made-up clicks, no scrolling
    buttons.chat.addEventListener('touchend', () => TV.Chat.start()); // an iPhone only brings up its keyboard when a finger is lifted
    document.addEventListener('gesturestart', (e) => e.preventDefault()); // pinching, on an iPhone
    document.addEventListener('visibilitychange', () => { if (document.hidden) { asked = false; lamp = null; game.pause(); } });
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) game.pause(); }); // the way back on Android
  }

  // Sideways, where the browser lets us. An iPhone doesn't, so there the player has to turn it, see #sideways in index.html
  function turn() { const o = screen.orientation; if (on && o && o.lock) o.lock('landscape').catch(() => {}); }

  TV.Touch = { on, init, tick, frame, clear, turn, get board() { return shown && holds('scores'); }, get tall() { return on && innerHeight > innerWidth; }, get inset() { return on ? parseFloat(getComputedStyle($('touch')).paddingLeft) || 0 : 0; } };
})();

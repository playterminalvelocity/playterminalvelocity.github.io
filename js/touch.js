// Playing on a phone or tablet. The left thumb moves, the right one looks around and has the buttons. All of it ends up in the same
// `input` the keyboard and mouse fill, see game.js, so the rules know nothing about it. A first test: practice only, no online play.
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
  let hug = false, kick = false; // hug: you jumped, so the next wall is run along. kick: the next step lets go of it
  let onT = 0, rest = false, near = false; // for the gun that fires by itself, and for the slower aim beside an enemy

  const PADS = [
    ['fire', 'Fire'], ['parry', 'Parry'], ['jump', 'Jump'], ['slide', 'Slide'], ['dash', 'Dash'], ['grapple', 'Grapple'], ['swap', ''], ['reload', 'Reload'],
  ];
  const TOPS = [['pause', 'Pause'], ['kit', 'Loadout'], ['foe', 'Next enemy']];

  // ---------- Fingers ----------
  function press(role, input) {
    const p = game.match().player;
    if (role === 'fire') input.fireP = true;
    else if (role === 'parry') input.parryP = true;
    else if (role === 'jump') { if (p.wallRun) kick = true; else input.jumpP = hug = true; }
    else if (role === 'slide') input.slide = true;
    else if (role === 'dash') input.dashP = true;
    else if (role === 'grapple') input.grapple = input.grappleP = true;
    else if (role === 'swap') input.cycle = true;
    else if (role === 'reload') input.reloadP = true;
    else if (role === 'kit') game.kit();
    else if (role === 'foe') game.foe();
    else if (role === 'pause') game.pause();
  }
  const holds = (role) => [...fingers.values()].some((f) => f.role === role);

  function down(e) {
    if (!shown) return;
    e.preventDefault();
    const b = e.target.closest('button'), left = e.clientX < innerWidth * N.split && !holds('stick');
    const role = b ? b.dataset.pad : left ? 'stick' : 'look';
    fingers.set(e.pointerId, { role, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY });
    if (b) { b.classList.add('down'); press(role, game.input); }
    if (role === 'stick') steer(fingers.get(e.pointerId));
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
    const k = N.look * TV.settings.sens * (near ? N.slow : 1);
    p.yaw -= dx * k; p.pitch = TV.clamp(p.pitch - dy * k, -1.55, 1.55);
  }

  // ---------- Every step of the rules ----------
  // Whoever you point at, and whether anyone is close beside it. Nothing here ever turns the view
  function sight(match) {
    const p = match.player, W = TV.World, o = p.eyePos(), d = p.look();
    let aimed = false; near = false;
    for (const b of match.bots) {
      if (b.dead) continue;
      const e = b.eye(), x = b.pos.x - o.x, y = (b.pos.y + e.y) / 2 - o.y, z = b.pos.z - o.z, l = Math.hypot(x, y, z) || 1;
      if (l > N.range) continue;
      const hit = W.rayBox(o, d, W.entityBox(b), N.range, N.pad) >= 0;
      if (!hit && (x * d.x + y * d.y + z * d.z) / l < Math.cos(N.near * Math.PI / 180) || !W.canSee(o, e)) continue;
      near = true; aimed = aimed || hit;
    }
    return aimed;
  }
  function tick(input, match, dt) {
    const p = match.player, g = p.gun;
    // Jump once and every wall you come along is run along, until you land. Jump again to kick off it
    if (p.grounded && !input.jumpP && p.jumpBuf <= 0) hug = false;
    input.jump = hug && !kick; kick = false;

    const aimed = sight(match), own = holds('fire');
    onT = aimed ? onT + dt : 0;
    // It stops while its shots would still go straight, and waits until they do again. Holding the button goes on for as long as you like
    if (p.spray >= g.recoil.steady) rest = true; else if (p.spray < g.recoil.steady * 0.35) rest = false;
    const auto = TV.settings.autofire && onT > N.delay && !rest && p.weapon === 0 && p.ready && p.ammo > 0 && p.reloadT <= 0 && !p.emote && !match.holding;
    input.fire = own || auto && !g.tap;
    if (auto && g.tap && p.fireCd <= 0) input.fireP = true;
  }

  // ---------- Every frame ----------
  function clear() {
    fingers.clear(); hug = kick = near = false; onT = 0;
    if (!box) return;
    for (const b of Object.values(buttons)) b.classList.remove('down');
    stick.classList.remove('down'); place(null);
  }
  const put = (b, text) => { if (b.textContent !== text) b.textContent = text; };
  function frame(match, playing) {
    if (!on) return;
    const p = match.player, show = playing && !p.dead, picking = TV.Pick.open;
    if (show !== shown) { shown = show; box.hidden = !show; if (!show) clear(); }
    if (!show) return;
    if (picking !== box.classList.contains('picking')) { box.classList.toggle('picking', picking); clear(); Object.assign(game.input, { f: 0, s: 0, slide: false, grapple: false, fire: false }); }
    const b = buttons, gun = p.weapon === 0, set = (k, name, v) => b[k].classList.toggle(name, !!v);
    put(b.fire, gun ? 'Fire' : p.finishTarget(match) ? 'Finish' : 'Slash');
    put(b.swap, (gun ? p.blade : p.gun).name);
    b.reload.hidden = !gun; b.kit.hidden = match.holding || !match.choosable; b.foe.hidden = match.mode !== 'practice' || picking;
    set('parry', 'spent', p.parryCd > 0 || p.helpless || p.fatigueT > 0); set('fire', 'spent', p.helpless);
    set('dash', 'spent', p.dashCharges < 1); set('jump', 'lit', p.wallRun);
    set('grapple', 'lit', p.grapple || p.grappleCd <= 0 && p.grappleTarget(match));
  }

  // game: what game.js lends us
  function init(g) {
    game = g;
    if (!on) return;
    const make = (tag, o, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
    const button = ([id, name]) => { const e = make('button', { type: 'button', tabIndex: -1, textContent: name, className: `pad ${id}` }); e.dataset.pad = id; buttons[id] = e; return e; };
    box = $('touch'); knob = make('i', {}); stick = make('div', { id: 'stick' }, knob);
    box.append(stick, make('div', { className: 'tops' }, ...TOPS.map(button)), make('div', { className: 'pads' }, ...PADS.map(button)));
    box.addEventListener('pointerdown', down); box.addEventListener('pointermove', move);
    for (const type of ['pointerup', 'pointercancel']) box.addEventListener(type, up);
    for (const type of ['touchstart', 'touchmove', 'touchend']) box.addEventListener(type, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // no made-up clicks, no scrolling
    document.addEventListener('gesturestart', (e) => e.preventDefault()); // pinching, on an iPhone
    document.addEventListener('visibilitychange', () => { if (document.hidden) game.pause(); });
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) game.pause(); }); // the way back on Android
  }

  // Sideways, where the browser lets us. An iPhone doesn't, so there the player has to turn it, see #sideways in index.html
  function turn() { const o = screen.orientation; if (on && o && o.lock) o.lock('landscape').catch(() => {}); }

  TV.Touch = { on, init, tick, frame, clear, turn, get tall() { return on && innerHeight > innerWidth; }, get inset() { return on ? parseFloat(getComputedStyle($('touch')).paddingLeft) || 0 : 0; } };
})();

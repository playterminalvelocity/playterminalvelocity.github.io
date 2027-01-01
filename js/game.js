// Input, menus and the main loop.
(() => {
  const C = TV.C;
  const $ = (id) => document.getElementById(id);

  // ---------- Settings ----------
  const settings = { sens: 1, fov: 100, vol: 0.6, music: 0.5, fullscreen: true, look: null, name: '', mode: 'ffa', comp: false, map: 'random', light: false, wheel: null, emotes: 2, autofire: true, stick: 1, flip: false, ease: true, chat: true, binds: null }; // emotes: how many there were when the wheel was last set
  const best = { wave: 0, score: 0, boss: false, fresh: '' }; // fresh: a kit that has been won and not looked at yet
  try {
    Object.assign(settings, JSON.parse(localStorage.getItem('tv.settings') || '{}'));
    Object.assign(best, JSON.parse(localStorage.getItem('tv.best') || '{}'));
  } catch (e) { /* storage blocked: defaults are fine */ }
  const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ } };
  TV.Store.load(settings.look);
  const unlocked = () => [...(best.boss ? ['kestrel'] : []), ...TV.Store.owned]; // kits you have won or bought, and finishes
  settings.look = TV.Looks.earned(TV.Looks.clean(settings.look), unlocked());
  TV.settings = settings;

  // Best runs on this computer, highest score first
  const RUNS = 5;
  let runs = [];
  try {
    const kept = JSON.parse(localStorage.getItem('tv.runs') || '[]');
    if (Array.isArray(kept)) runs = kept.filter((r) => r && [r.score, r.wave, r.kills === null ? 0 : r.kills].every(Number.isFinite));
  } catch (e) { /* unreadable: start a new list */ }
  if (!runs.length && best.score) runs = [{ score: best.score, wave: best.wave, kills: null }]; // from before runs were listed
  function saveRun(m) {
    if (!m.score) return;
    runs = [...runs, { score: m.score, wave: m.wave, kills: m.kills }].sort((a, b) => b.score - a.score).slice(0, RUNS);
    save('tv.runs', runs);
  }

  // ---------- Input ----------
  const input = {}, K = TV.Keys;
  const held = new Set(); // the keys and mouse buttons that are down, by the names keys.js has for them
  const EDGES = ['jumpP', 'dashP', 'grappleP', 'fireP', 'parryP', 'reloadP', 'cycle', 'emoteP'];
  function clearInput() {
    Object.assign(input, { f: 0, s: 0, jump: false, slide: false, grapple: false, fire: false, slot: -1 });
    for (const k of EDGES) input[k] = false;
    held.clear(); TV.Wheel.close(); TV.Touch.clear(); TV.Pad.clear();
  }
  clearInput();
  const axes = () => {
    const on = (what) => (K.of('key', what).some((c) => held.has(c)) ? 1 : 0);
    input.f = on('fwd') - on('back');
    input.s = on('right') - on('left');
    for (const what of ['jump', 'slide', 'grapple', 'fire']) input[what] = !!on(what);
  };
  const PRACTICE = ['gunner', 'sniper', 'duelist', 'rival'], nextFoe = () => match.setPractice(PRACTICE[(PRACTICE.indexOf(match.practiceType) + 1) % PRACTICE.length]);

  // Started with a controller, so the mouse isn't captured: a page may only ask for that in a click
  let loose = false;
  const freeMouse = () => loose && !document.pointerLockElement && !TV.Touch.on;
  // Sound also needs a first click, tap or key
  const mute = () => { const g = TV.Audio.graph(); return !!g && g.ctx.state !== 'running'; };

  // A key, a mouse button or a notch of the mouse wheel. What it does is up to the player, see keys.js
  function press(code) {
    const on = (what) => K.is(what, code), click = code === 'Mouse0' || on('fire');
    if (TV.Wheel.open && (click || /^Mouse/.test(code))) { if (click) input.emoteP = TV.Wheel.take(); else TV.Wheel.close(); return; } // a click does as well as letting go, another button puts it away
    if (TV.Pick.open) {
      const n = ['Digit1', 'Digit2'].indexOf(code); // as it says on the cards
      if (n >= 0 || click) { TV.Pick.take(n >= 0 ? n : undefined); return; }
    }
    if (on('chat') && TV.Chat.can) { clearInput(); TV.Chat.start(); return; }
    held.add(code); axes();
    if (on('lobby') && match.phase === 'over' && match.canReturn) { match.toLobby(); return; }
    if (on('jump')) input.jumpP = true;
    if (on('dash')) input.dashP = true;
    if (on('grapple')) input.grappleP = true;
    if (on('fire')) input.fireP = true;
    if (on('parry')) input.parryP = true;
    if (on('reload')) input.reloadP = true;
    if (on('swap')) input.cycle = true;
    if (on('first')) input.slot = 0;
    if (on('second')) input.slot = 1;
    if (on('emotes') && !TV.Pick.open && !match.player.dead) TV.Wheel.hold(!!match.player.emote);
    if (on('kit')) { TV.Wheel.close(); TV.Pick.toggle(match); for (const c of K.of('key', 'fire')) held.delete(c); input.fire = false; }
    if (on('foe') && match.mode === 'practice') nextFoe();
  }
  function release(code) {
    if (held.delete(code)) axes();
    if (K.is('emotes', code)) input.emoteP = TV.Wheel.take() || input.emoteP;
  }

  addEventListener('keydown', (e) => {
    if (state !== 'playing') return;
    if (e.code === 'Escape') { pause(); return; }
    const code = K.norm(e.code);
    // Stop Ctrl+S, Ctrl+D and friends while sliding. Ctrl+W can only be caught in fullscreen.
    if (e.ctrlKey || e.altKey || K.owner('key', code) || ['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
    if (!e.repeat) press(code);
  });
  addEventListener('keyup', (e) => { const code = K.norm(e.code); if (state === 'playing' && code === 'Alt') e.preventDefault(); release(code); }); // Alt on its own opens a menu in some browsers
  addEventListener('mousedown', (e) => {
    if (state !== 'playing' || TV.Touch.on) return; // a finger is not a mouse, see touch.js
    if (TV.Chat.open) { if (!e.target.closest('#chat')) { e.preventDefault(); TV.Chat.stop(); } return; } // back to the fight
    if (e.button) e.preventDefault(); // no round scroll cursor, and no going back a page
    if (freeMouse()) { lockMouse().catch(() => {}); return; } // they have gone back to the mouse
    press(`Mouse${e.button}`);
  });
  addEventListener('mouseup', (e) => { if (e.button > 2 && state !== 'menu') e.preventDefault(); if (!TV.Touch.on) release(`Mouse${e.button}`); });
  let wheelAt = 0, nudge = 0, nudgeAt = 0;
  addEventListener('wheel', (e) => {
    if (state !== 'playing' || Math.abs(e.deltaY) < 1 || TV.Chat.open) return;
    e.preventDefault();
    const now = performance.now();
    if (now - wheelAt < 140) return; // one notch per switch, even on touchpads
    wheelAt = now;
    if (TV.Pick.open) TV.Pick.step(e.deltaY); else if (TV.Wheel.open) TV.Wheel.step(e.deltaY); else { const code = e.deltaY < 0 ? 'WheelUp' : 'WheelDown'; press(code); release(code); }
  }, { passive: false });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('mousemove', (e) => {
    if (state !== 'playing' || !document.pointerLockElement) return;
    if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; // browser glitch spikes
    if (TV.Pick.open) { TV.Pick.move(e.movementX); return; }
    if (TV.Wheel.open) { TV.Wheel.move(e.movementX, e.movementY); return; }
    if (match.player.dead) return;
    const k = 0.0022 * settings.sens, p = match.player;
    if (p.emote && !p.emote.held) { // a knock against the table doesn't count
      const now = performance.now();
      nudge = (now - nudgeAt < 200 ? nudge : 0) + Math.abs(e.movementX) + Math.abs(e.movementY); nudgeAt = now;
      if (nudge < 14) return;
      p.hold();
    }
    p.yaw -= e.movementX * k;
    p.pitch = TV.clamp(p.pitch - e.movementY * k, -1.55, 1.55);
  });
  addEventListener('blur', () => { if (state === 'playing') pause(); });
  // Safety net for Ctrl+W where fullscreen keyboard capture isn't available (Firefox)
  let leaving = false;
  addEventListener('beforeunload', (e) => {
    if (!leaving && (state === 'playing' || state === 'paused')) { e.preventDefault(); e.returnValue = ''; }
  });
  // ---------- State and menus ----------
  let state = 'menu', match = new TV.Match('practice', settings.look);
  let hitstop = 0, slow = 0, deadT = 0, scale = 1, won = false; // won: a boss fell for the first time in this run

  function show(id) {
    if (id !== 'wardrobe' && !$('wardrobe').hidden) {
      TV.Wardrobe.close();
      if (best.fresh) { best.fresh = ''; save('tv.best', best); } // they have seen it now
    }
    if (id !== 'store' && !$('store').hidden) TV.Store.close();
    if (id !== 'crate' && !$('crate').hidden) TV.Crate.close();
    for (const el of document.querySelectorAll('dialog[open]')) el.close();
    for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== id;
    document.body.classList.toggle('playing', !id); document.body.classList.toggle('dressing', id === 'wardrobe');
    $('view').style.cursor = '';
    TV.Render.stage.open = id === 'wardrobe';
    const first = id && $(id).querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }

  async function lockMouse() {
    const c = $('view');
    try { await c.requestPointerLock({ unadjustedMovement: true }); }
    catch (e) { if (e && e.name === 'NotSupportedError') await c.requestPointerLock(); else throw e; }
  }

  // Fullscreen lets Chrome and Edge hand us Ctrl+W, so sliding forward can't close the tab.
  function goFullscreen() {
    if (!settings.fullscreen || document.fullscreenElement || !document.documentElement.requestFullscreen) return null;
    return document.documentElement.requestFullscreen({ navigationUI: 'hide' })
      .then(() => { TV.Touch.turn(); return navigator.keyboard && navigator.keyboard.lock && navigator.keyboard.lock(); })
      .catch(() => {});
  }

  function leaveFullscreen() {
    if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }

  async function enter(noLock) {
    if (TV.Render.lost) { // nothing to see yet
      if (state !== 'paused') { state = 'paused'; showPause(); say('The graphics card has stopped. If the picture doesn\'t come back in a few seconds, reload the page.', true); }
      return;
    }
    TV.Audio.start(); TV.Music.start();
    $('lock-note').hidden = $('reload').hidden = true;
    clearInput();
    loose = TV.Pad.on && !TV.Touch.on;
    if (TV.Touch.on || loose) goFullscreen(); // there is no mouse to capture
    else if (!noLock) {
      const fs = goFullscreen(); // both requests must start inside the same click
      try { await lockMouse(); await fs; } catch (e) {
        // Chrome refuses to re-capture for about a second after Esc.
        state = 'paused'; showPause();
        $('lock-note').textContent = e && e.name === 'WrongDocumentError'
          ? 'This window can\'t capture the mouse. Open the game in Chrome, Edge or Firefox instead.'
          : 'The browser needs a second before it can capture the mouse again. Press Resume once more.';
        $('lock-note').hidden = false;
        return;
      }
    }
    state = 'playing';
    last = came = performance.now(); acc = 0;
    show(null);
    if (TV.Pad.on) setTimeout(() => { if (state === 'playing' && mute()) TV.emit('callout', { text: TV.Touch.on ? 'TAP THE SCREEN ONCE FOR SOUND' : 'CLICK ONCE FOR SOUND', tone: 'plain' }); }, 900);
  }

  function start(mode, noLock) {
    TV.Net.cancel();
    leaveOnline();
    match = new TV.Match(mode, settings.look);
    hitstop = slow = deadT = 0; won = false; TV.Store.newRun();
    TV.Render.reset(); TV.Hud.reset();
    return enter(noLock);
  }

  function showPause() {
    $('pause-mode').textContent = match.online ? `The match keeps running while you are here. Main menu leaves it${match.comp && match.playing ? ', and leaving counts as a loss' : ''}.${match.pub ? '' : match.host ? ' Return to lobby takes everyone with you.' : ' The host can take everyone back to the lobby.'}`
      : match.mode === 'waves' ? `Wave ${match.wave}, score ${match.score.toLocaleString()}, ${TV.Store.run.toLocaleString()} coins earned` : 'Parry practice';
    if (TV.Touch.on && TV.Render.pace.fps) $('pause-mode').textContent += `${/\.$/.test($('pause-mode').textContent) ? ' ' : '. '}${TV.Render.pace.fps} frames a second.`;
    $('restart').hidden = match.online; $('to-lobby').hidden = !match.canReturn;
    TV.Chat.paintMutes();
    show('pause');
  }

  function pause() {
    if (state !== 'playing') return;
    state = 'paused';
    TV.Chat.stop(); clearInput();
    if (document.pointerLockElement) document.exitPointerLock();
    showPause();
  }

  function showMenu() {
    backOut();
    $('best').textContent = best.wave ? `Best run: wave ${best.wave}, ${best.score.toLocaleString()} points` : 'No runs yet';
    paintName(); TV.Store.paintCoins();
    show('menu');
    $('dress').classList.toggle('fresh', !!best.fresh); $('to-store').classList.toggle('fresh', TV.Crate.free);
  }
  function openWardrobe() {
    if (state !== 'menu') showMenu();
    show('wardrobe');
    TV.Wardrobe.open();
  }

  function openStore() {
    if (state !== 'menu') showMenu();
    TV.Store.show();
    show('store');
  }
  function openCrate() {
    if (state !== 'menu') showMenu();
    show('crate');
    TV.Crate.show();
  }

  function fillStats(rows) {
    $('stats').replaceChildren(...rows.flatMap(([k, v]) => {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k; dd.textContent = v;
      return [dt, dd];
    }));
  }

  // ---------- Online ----------
  const joinUrl = (code) => `${location.origin}${location.pathname}#join=${code}`;
  const hosted = location.protocol.startsWith('http') && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const O = C.online;
  const guest = Math.floor(100 + Math.random() * 900);
  const myName = () => settings.name || `${TV.Looks.KITS[TV.Looks.closest(settings.look)].name} ${guest}`;
  // The name box is on the main page and on the online one
  const nameBoxes = document.querySelectorAll('[data-name]');
  const paintName = () => { for (const i of nameBoxes) { i.value = settings.name; i.placeholder = myName(); } };
  const who = () => ({ name: myName(), look: settings.look });
  const hello = (kind, comp = false) => ({ v: TV.Online.VERSION, mode: kind, name: myName(), look: settings.look, ...(TV.Touch.on ? { ph: 1 } : {}), ...(comp ? { comp: 1, rp: TV.Ranks.points } : {}) });

  // The private match screen has three faces: start (get in with a code), busy and lobby
  function onlineView(name, text = '', bad = false) {
    for (const el of document.querySelectorAll('[data-online]')) el.hidden = el.dataset.online !== name;
    $('online').dataset.view = name;
    tell(text, bad);
  }
  // The line under the title. bad: something went wrong
  function tell(text, bad = false) { $('online-status').textContent = text; $('online-status').classList.toggle('bad', bad); }
  // Out of any match, with the mouse free
  function backOut() {
    state = 'menu';
    if (TV.Render.worn && TV.Render.worn.gun !== settings.look.gun) TV.Render.setLook(settings.look); // they changed loadout in the match
    TV.Net.cancel();
    leaveOnline();
    clearInput();
    if (document.pointerLockElement) document.exitPointerLock();
    leaveFullscreen();
  }
  function showOnline(text = '', bad = !!text) {
    backOut();
    paintName();
    onlineView('start', text, bad);
    show('online');
    if (!TV.Touch.on) $('join-code').focus({ preventScroll: true }); // that would bring up the keyboard
  }
  // The board that Play opens. text: why they are back there
  function showBoard(text = '') {
    showMenu();
    TV.Board.open(text);
  }
  // The mode to use from now on, and a map that suits it
  function prefer(mode, map = settings.map) {
    settings.mode = O.modes[mode] ? mode : 'ffa';
    settings.map = O.modes[settings.mode].maps.includes(map) ? map : 'random';
    save('tv.settings', settings);
  }

  // Switch to another match: the one we found, or the one we go back to
  function swap(next) {
    const old = match;
    match = next;
    if (old.online && !old.lost) old.quit();
    hitstop = slow = deadT = 0;
    TV.Render.reset(); TV.Hud.reset();
  }
  function leaveOnline() {
    if (match.online) swap(new TV.Match('practice', settings.look));
  }

  // Public: straight into an arena to warm up while we look
  // Competitive if that is the side of the Play board they are on
  function findMatch(noLock) {
    TV.Net.cancel();
    seek(settings.mode, settings.comp && C.ranked.modes.includes(settings.mode));
    return enter(noLock);
  }
  // wait: seconds left in the queue, if they were in one already
  function seek(kind, comp = false, wait = C.ranked.wait) {
    const o = { mode: kind, pub: true, comp, rp: TV.Ranks.points, wait, ...who() };
    swap(new TV.Online(o));
    TV.Net.search(kind, hello(kind, comp), {
      room: (room, welcome) => {
        if (!match.online || !match.pub) { room.close(); return; }
        if (welcome) swap(new TV.Online({ ...o, ...who() }, room, welcome)); else match.attach(room); // they may have changed loadout in the warm-up
      },
      settled: () => match.stands && match.phase !== 'wait',
      fail: (text) => { if (match.stands && match.looking) match.attach(new TV.Net.Room(true)); else showBoard(text); }, // no way to reach anyone, but the bots are always there
    });
  }

  // The lobby is there at once. The code follows as soon as the connection service has given us one
  function hostPrivate() {
    backOut();
    enterLobby(new TV.Online({ mode: settings.mode, map: settings.map, ...who() }));
    TV.Net.host({ room: (room, _, code) => { match.code = code; match.attach(room); paintLobby(); }, fail: (text) => showOnline(text) });
  }
  function joinPrivate(box = $('join-code')) {
    const code = TV.Net.cleanCode(box.value), inside = inLobby(), short = `Codes are ${TV.Net.SIZE} letters and numbers.`;
    for (const i of document.querySelectorAll('[data-code]')) i.value = code;
    if (code.length !== TV.Net.SIZE) { if (inside) tell(short, true); else onlineView('start', short, true); box.focus(); return; }
    if (inside && match.code === code) { tell('That is the code of this match. Give it to a friend.'); return; }
    leaveOnline(); // one lobby at a time
    onlineView('busy', 'Connecting.');
    TV.Net.join(code, { ...hello(''), mode: '' }, { room: (room, welcome) => enterLobby(new TV.Online({ mode: settings.mode, map: 'random', code, ...who() }, room, welcome)), fail: (text) => showOnline(text) });
  }
  function enterLobby(m) {
    swap(m);
    showLobby();
  }
  const inLobby = () => state === 'menu' && match.online && !match.pub;
  function showLobby() {
    $('copy').textContent = hosted ? 'Copy link' : 'Copy code';
    $('other-code').value = '';
    onlineView('lobby');
    show('online');
    paintLobby();
    $('ready').focus({ preventScroll: true });
  }
  function paintLobby() {
    if (!inLobby()) return;
    const people = [...match.people.values()], going = !['wait', 'soon'].includes(match.phase);
    tell(performance.now() < newsT ? news : !match.code ? 'Setting up the match' : going ? 'The match has started, and you can still join in'
      : people.length < 2 ? `Waiting for friends to join. ${TV.Touch.on ? 'Stay in the game: other apps stop it' : 'Keep this page open'}` : 'Starts when everyone is ready');
    $('copy').dataset.text = match.code && hosted ? joinUrl(match.code) : match.code;
    TV.Board.room({ mode: match.kind, map: match.pick, people, me: match.meId, team: match.me.team, bots: match.fill, thumbs: match.thumbs, tune: match.tunable, mute: settings.chat ? (p) => TV.Chat.muteButton(match, p) : null, going, code: match.code });
  }
  TV.on('roster', () => setTimeout(paintLobby, 0));
  // The match is off and everyone is back in the lobby. news: why, for long enough to read it
  let news = '', newsT = 0;
  TV.on('toLobby', (e) => setTimeout(() => { // after the current step has finished
    if (!match.online || match.pub || match.lost) return;
    news = match.host ? 'Everyone is back in the lobby. Press Ready to play again' : e.why === 'rules' ? 'The host changed the match. Press Ready again' : 'The host took everyone back to the lobby';
    newsT = e.why === 'rules' && match.host ? 0 : performance.now() + 6000; setTimeout(paintLobby, 6050);
    if (state === 'menu') { if ($('wardrobe').hidden) paintLobby(); return; } // they never left it, or they are in the locker
    state = 'menu'; hitstop = slow = deadT = 0;
    if (TV.Render.worn && TV.Render.worn.gun !== settings.look.gun) TV.Render.setLook(settings.look); // they changed loadout in the match
    clearInput(); TV.Hud.reset();
    if (document.pointerLockElement) document.exitPointerLock();
    leaveFullscreen();
    match.dress(settings.look);
    showLobby();
    $('online').inert = true; setTimeout(() => { $('online').inert = false; }, 700); // whatever they were still pressing is not for the buttons
  }, 0));
  // The arrows beside the mode and the map
  function tune(what, by) {
    if (!inLobby() || !match.tunable) return;
    const step = (list, now) => list[(list.indexOf(now) + by + list.length) % list.length];
    if (what === 'thumbs') match.setThumbs(!match.thumbs); else if (what === 'bots') match.setFill(step(['', ...Object.keys(C.crowd.levels)], match.fill)); else if (what === 'mode') match.tune(step(match.fits, match.kind), match.pick); else match.tune(match.kind, step(['random', ...match.rules.maps], match.pick));
    prefer(match.kind, match.pick);
  }

  // From the button beside the code, or from an empty place in the list
  async function copyInvite(b) {
    const { text } = $('copy').dataset, label = b.textContent;
    if (!text || b.dataset.busy) return;
    b.dataset.busy = 'yes';
    try { await navigator.clipboard.writeText(text); b.textContent = hosted ? 'Link copied' : 'Code copied'; } catch (e) { b.textContent = 'Couldn\'t copy it'; }
    setTimeout(() => { b.textContent = label; delete b.dataset.busy; }, 1400);
  }
  // Done in the locker. It opens from the lobby as well, and then that is where they go back to
  function leaveLocker() {
    if (!inLobby()) { showMenu(); return; }
    match.dress(settings.look);
    showLobby();
  }

  async function readyUp(noLock) {
    if (!match.online || match.lost) return;
    await enter(noLock);
    if (match.online && !match.lost) match.enterArena();
  }

  TV.on('onlineLost', (e) => setTimeout(() => { // after the current step has finished
    if (!match.online || !match.lost || match.lost === 'quit') return;
    if (match.comp && match.phase === 'over') { showVerdict(); return; }
    if (match.comp && match.playing) { showBoard('The match lost its host, so it ended. Your rank stays the same.'); return; }
    if (e.pub) { // stay in, and look for another
      seek(e.mode, match.comp, match.comp ? match.queueT : Math.max(15, match.queueT));
      TV.emit('callout', { text: 'THE HOST LEFT', tone: 'warn' });
    } else showOnline(e.why);
  }, 0));
  function showResults() {
    state = 'over';
    if (document.pointerLockElement) document.exitPointerLock();
    const record = match.score > best.score;
    saveRun(match);
    verdict.hidden = true;
    if (record) { best.score = match.score; best.wave = match.wave; save('tv.best', best); }
    $('over-title').textContent = record ? 'New best run' : `Down on wave ${match.wave}`;
    fillStats([
      ['Wave', match.wave], ['Score', match.score.toLocaleString()], ['Coins earned', TV.Store.run.toLocaleString()], ['Kills', match.kills],
      ['Best style', C.style.ranks[match.style.best]], ['Finishers', match.finishers],
      ['Parries', `${match.parries} (${match.perfects} perfect)`], ['Top speed', `${Math.round(match.topSpeed)} m/s`],
    ]);
    $('again').textContent = 'Play again';
    $('prize').hidden = $('try').hidden = !won;
    $('prize').textContent = won ? 'You beat Kestrel. The whole kit is yours: hair, jacket, boots and everything between.' : '';
    show('over');
  }

  // A competitive match is over: what it did to your rank
  function showVerdict() {
    state = 'over';
    clearInput();
    if (document.pointerLockElement) document.exitPointerLock();
    match.quit();
    const { won } = TV.Ranks.last, me = match.me, us = me.team;
    $('over-title').textContent = won ? 'Victory' : 'Defeat';
    $('verdict').replaceChildren(TV.Ranks.plate(true)); $('verdict').hidden = false;
    fillStats([['Mode', `Competitive ${match.rules.name}`], ['Rounds', `${match.points[us]} to ${match.points[1 - us]}`], ['Kills', me.kills], ['Deaths', me.deaths], ['Parries', `${match.parries} (${match.perfects} perfect)`], ['Top speed', `${Math.round(match.topSpeed)} m/s`]]);
    $('again').textContent = 'Find another match';
    $('prize').hidden = $('try').hidden = true;
    show('over');
  }

  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && state === 'playing' && freeMouse()) pause(); }); // Esc, with nothing captured
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pause(); });
  TV.on('died', () => { if (!match.online) deadT = 1.4; });
  // Freeze frames. Online play can't stop the clock, so there it is only the camera that reacts.
  const freeze = (t) => { hitstop = Math.max(hitstop, t); };
  TV.on('parry', (e) => freeze(e.perfect ? C.stop.perfect : C.stop.parry));
  TV.on('clash', (e) => { if (!e.far) freeze(C.stop.clash); });
  TV.on('destabilized', () => freeze(C.stop.broken));
  TV.on('parriedBack', () => freeze(C.stop.clash));
  TV.on('hit', (e) => {
    if (e.finisher) { freeze(C.stop.finisher); slow = C.stop.slow; } else if (e.kill && e.melee) freeze(C.stop.cut);
  });
  TV.on('bossDown', (e) => {
    slow = 1.2;
    if (e.practice || best.boss) return;
    const bought = unlocked().includes('kestrel');
    best.boss = true; save('tv.best', best);
    if (bought) return; // nothing new to give them
    won = true; best.fresh = 'kestrel'; save('tv.best', best);
    setTimeout(() => TV.emit('callout', { text: 'KESTREL\'S KIT UNLOCKED', tone: 'good' }), 2600);
  });

  // ---------- When something goes wrong ----------
  // Kept on this computer only, and shown to nobody unless the player copies it from the menu
  let trouble = [], backT = 0;
  try { const kept = JSON.parse(localStorage.getItem('tv.trouble') || '[]'); if (Array.isArray(kept)) trouble = kept.filter((q) => q && typeof q.text === 'string'); } catch (e) { /* unreadable: start again */ }
  const paintReport = () => { for (const b of document.querySelectorAll('[data-act=report]')) b.hidden = !trouble.length; };
  function note(text, at = '') {
    trouble = [...trouble, { when: new Date().toISOString().slice(0, 19), text, at, playing: `${state}, ${match.kind || match.mode}, ${TV.World.map}` }].slice(-20);
    save('tv.trouble', trouble); paintReport();
  }
  TV.on('fault', (e) => note(e.text, e.at));
  addEventListener('error', (e) => { if (e.message) TV.fault('page', e.error || e.message); });
  addEventListener('unhandledrejection', (e) => TV.fault('page', e.reason));
  async function copyReport(b) {
    const lines = trouble.map((q) => `${q.when}  ${q.text}  (${q.playing})${q.at ? `\n    ${q.at}` : ''}`);
    const text = ['Terminal Velocity problem report', navigator.userAgent, `Graphics: ${TV.Render.card()}, ${innerWidth} x ${innerHeight}${settings.light ? ', lighter' : ''}`, ...lines].join('\n'), label = 'Copy problem report';
    try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch (e) { b.textContent = 'Couldn\'t copy it'; }
    setTimeout(() => { b.textContent = label; }, 1400);
  }

  // The graphics card gave up on the page. The browser usually hands it back within a second or two; go easier on it from then on
  function say(text, reload) { $('lock-note').textContent = text; $('lock-note').hidden = false; $('reload').hidden = !reload; }
  TV.on('pictureLost', () => {
    note('the graphics card stopped');
    settings.light = true; save('tv.settings', settings); paintSettings(); // saved now, in case they have to reload
    pause();
    say('The graphics card stopped for a moment. Getting the picture back.');
    clearTimeout(backT);
    backT = setTimeout(() => say('The picture isn\'t coming back by itself. Reload the page to carry on.', true), 6000);
  });
  TV.on('pictureBack', () => {
    clearTimeout(backT);
    TV.Render.setLight(settings.light);
    say('The picture is back, with lighter graphics so it doesn\'t happen again. You can change that below.');
  });
  function reload() { leaving = true; location.reload(); }

  // One part failing must not stop the rest, or the picture would freeze for good
  function attempt(part, f) { try { f(); } catch (e) { TV.fault(part, e); return false; } return true; }

  // ---------- Loop ----------
  let last = performance.now(), acc = 0, came = 0; // came: when they last started or resumed

  function advance(dt) {
    scale = 1;
    if (!match.online) {
      if (match.player.dead) scale = 0.35;
      if (slow > 0) { slow -= dt; scale = Math.min(scale, 0.4); }
      if (hitstop > 0) { hitstop -= dt; scale = 0.02; }
    }
    if (TV.Replay.on && !TV.Pick.open && (input.fireP || input.jumpP)) { TV.Replay.skip(); input.fireP = input.jumpP = false; }
    acc += dt * scale;
    while (acc >= C.STEP) {
      acc -= C.STEP;
      if (TV.Pad.on) attempt('controller', () => TV.Pad.tick(input, match)); else if (TV.Touch.on) attempt('touch', () => TV.Touch.tick(input, match, C.STEP));
      if (!attempt('rules', () => TV.Replay.step(() => match.tick(input, C.STEP)))) acc = 0;
      attempt('replay', () => TV.Replay.tick(C.STEP));
      for (const k of EDGES) input[k] = false;
      input.slot = -1;
    }
    const p = match.player;
    if (![p.pos.x, p.pos.y, p.pos.z, p.vel.x, p.vel.y, p.vel.z, p.yaw, p.pitch].every(Number.isFinite)) { // nowhere to be found: put them back
      TV.fault('rules', 'the player was lost'); match.sendBack(); TV.Render.reset();
    }
    if (deadT > 0) { deadT -= dt; if (deadT <= 0) showResults(); }
    if (match.comp && match.phase === 'over' && match.t <= 0 && state !== 'over' && state !== 'menu') showVerdict();
  }

  const board = () => K.of('key', 'board').some((c) => held.has(c)) || TV.Pad.board || TV.Touch.board; // the scoreboard
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = TV.clamp((now - last) / 1000, 0, 0.1);
    if (state === 'playing' && now - last > 1000 && now - came > 3000) note(`everything stopped for ${((now - last) / 1000).toFixed(1)} s`);
    last = now;
    attempt('controller', () => TV.Pad.frame(dt));
    const running = state === 'playing' && !TV.Touch.tall || match.online; // a phone held upright: wait until it is turned
    if (running) advance(dt);
    const live = state !== 'menu';
    attempt('picture', () => TV.Render.frame(TV.Replay.on ? TV.Replay.view : match, acc / C.STEP, state === 'paused' && !match.online ? 0 : dt, live, running ? scale : 1));
    attempt('pick', () => TV.Pick.frame(match, state === 'playing' && !board()));
    attempt('touch', () => TV.Touch.frame(match, state === 'playing'));
    if (TV.Wheel.open && (state !== 'playing' || TV.Pick.open || match.player.dead || board())) TV.Wheel.close();
    attempt('chat', () => TV.Chat.frame(match, state === 'playing' ? 'play' : inLobby() && !$('online').hidden && $('online').dataset.view === 'lobby' ? 'lobby' : '', board() || TV.Pick.open));
    attempt('hud', () => TV.Hud.frame(match, dt, live && state !== 'over', state === 'playing' && board() ? runs : null));
    attempt('sound', () => { TV.Audio.air(state === 'playing' && !match.player.dead ? match.player.speed : 0, live && match.player.stunT > 0 && !match.player.dead, state === 'playing' && TV.World.mood.winter, state === 'playing' ? TV.Ground.wet : 0, state === 'playing' ? TV.Rush.roar : null); TV.Beat.hear(state === 'menu' ? null : match, state !== 'playing' && !match.online, state !== 'playing'); TV.Music.set(heat(live), state !== 'playing', state === 'menu' || !match.online && match.holding); }); // on your own, the song starts with the fight
  }

  // How heavy the music should be, 0 to 4
  function heat(live) {
    if (match.online) return live ? match.heat : 0;
    if (!live || match.player.dead) return 0;
    if (match.mode === 'practice') return match.boss ? 3 : 1;
    if (match.boss) return match.boss.phase === 2 ? 4 : 3;
    return match.hostiles ? Math.min(4, 1 + match.style.rank) : 1;
  }

  // Browsers stop drawing hidden tabs. Keep an online match alive so the other player isn't dropped.
  setInterval(() => {
    const now = performance.now();
    if (!match.online || now - last < 400) return;
    advance(Math.min(1.5, (now - last) / 1000));
    last = now;
  }, 250);

  // Browsers only allow sound after a click or key press, so the menu music waits for the first one
  for (const type of ['click', 'keydown']) {
    addEventListener(type, () => { if (state === 'menu') { TV.Audio.start(); TV.Music.start(); } });
  }
  for (const type of ['touchend', 'pointerup', 'keydown']) addEventListener(type, () => { if (state !== 'menu' && mute()) TV.Audio.start(); });

  const painters = [], paintSettings = () => painters.forEach((f) => f());
  function boot() {
    if (!window.THREE) { $('load-error').hidden = false; $('menu').hidden = true; return; }
    TV.Avatars.use(C.models);
    try { TV.Render.init($('view')); } catch (e) {
      $('load-error').querySelector('h2').textContent = 'The 3D view couldn\'t start';
      $('load-error').querySelector('p').textContent = 'The browser isn\'t giving the game a graphics card. Close the browser completely, open it again and come back.';
      $('load-error').hidden = false; $('menu').hidden = true;
      throw e;
    }
    if (C.models === 'vroid') { TV.on('character', () => TV.Render.setStyle('vroid')); TV.Vrm.load(); }
    K.init({ binds: () => settings.binds, keep: (b) => { settings.binds = b; save('tv.settings', settings); } });
    TV.Touch.init({ input, match: () => match, pause, kit: () => TV.Pick.toggle(match), foe: nextFoe, lobby: () => match.canReturn && match.toLobby() });
    TV.Pad.init({
      input, match: () => match, state: () => state, pause, kit: () => TV.Pick.toggle(match), loose: freeMouse,
      next: () => { if (match.phase === 'over' && match.canReturn) match.toLobby(); else if (match.mode === 'practice') nextFoe(); },
      hands: (on) => { if (!on && state === 'playing' && freeMouse()) TV.emit('callout', { text: 'CLICK TO USE THE MOUSE', tone: 'plain' }); },
    });
    TV.Controls.init();
    TV.Hud.init($('hud')); TV.Chat.init({ match: () => match });
    for (const el of document.querySelectorAll('[data-set]')) {
      const key = el.dataset.set, outs = document.querySelectorAll(`[data-out="${key}"]`);
      const text = () => (key === 'vol' || key === 'music' ? `${Math.round(settings[key] * 100)}%` : key === 'fov' ? `${settings.fov}°` : key === 'sens' || key === 'stick' ? settings[key].toFixed(2) : '');
      const paint = () => {
        outs.forEach((o) => { o.textContent = text(); });
        document.querySelectorAll(`[data-set="${key}"]`).forEach((i) => {
          if (i.type === 'checkbox') i.checked = !!settings[key]; else i.value = settings[key];
        });
      };
      el.addEventListener('input', () => {
        settings[key] = el.type === 'checkbox' ? el.checked : Number(el.value);
        paint(); save('tv.settings', settings);
        if (key === 'fullscreen' && !el.checked) leaveFullscreen();
        if (key === 'light') TV.Render.setLight(el.checked);
        if (key === 'chat') TV.Chat.paintMutes();
      });
      paint(); painters.push(paint);
    }
    paintReport();
    document.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.closest('#play') && act.dataset.act !== 'help') $('play').close(); // before the game asks for the mouse
      ({
        go: () => TV.Board.go(), practice: () => start('practice'),
        resume: () => enter(), restart: () => (match.comp ? findMatch() : start(match.mode)), quit: () => ($('wardrobe').hidden ? showMenu() : leaveLocker()),
        host: hostPrivate, join: () => joinPrivate(act.closest('div, p').querySelector('[data-code]')), cancel: () => showOnline(), leave: () => showBoard(), copy: () => copyInvite(act), ready: () => readyUp(),
        swap: () => match.online && match.switchTeam(), wardrobe: openWardrobe, store: openStore, crate: openCrate, report: () => copyReport(act), reload, lobby: () => match.canReturn && match.toLobby(),
        play: () => TV.Board.open('', !e.detail), help: () => $('help').showModal(), settings: () => $('settings').showModal(), controls: () => TV.Controls.open(), contracts: TV.Goals.openContracts, achievements: TV.Goals.openFeats, close: () => act.closest('dialog').close(),
      })[act.dataset.act]();
    });
    for (const el of document.querySelectorAll('.popup')) el.addEventListener('click', (e) => { if (e.target === el) el.close(); }); // beside it
    for (const i of document.querySelectorAll('[data-code]')) i.addEventListener('keydown', (e) => { if (e.key === 'Enter') joinPrivate(i); });
    for (const b of document.querySelectorAll('[data-tune]')) b.addEventListener('click', () => tune(b.dataset.tune, Number(b.dataset.by)));
    settings.name = typeof settings.name === 'string' && settings.name ? TV.Online.cleanName(settings.name) : '';
    for (const i of nameBoxes) i.addEventListener('input', () => { settings.name = i.value.trim() ? TV.Online.cleanName(i.value) : ''; save('tv.settings', settings); });
    nameBoxes[0].addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); TV.Board.open('', true); } });
    if (settings.wheel) settings.wheel = TV.Wheel.clean(settings.wheel, settings.emotes);
    prefer(settings.mode);
    TV.Render.setLook(settings.look);
    const wear = (l) => { settings.look = l; save('tv.settings', settings); };
    TV.Pick.init({ choose: (gun) => { wear({ ...settings.look, gun }); match.choose(gun); } });
    TV.Wheel.init({ dance: (id) => { input.emoteP = id; }, wheel: () => settings.wheel || TV.Wheel.clean(), keep: (w) => { settings.wheel = w; settings.emotes = Object.keys(TV.Emotes.LIST).length; save('tv.settings', settings); } });
    TV.Ranks.init(() => match); TV.Replay.init(() => match);
    addEventListener('pagehide', () => { if (match.comp) match.quit(); }); // closing the page is leaving too
    TV.Board.init({ best: () => best, prefer, comp: () => settings.comp, setComp: (on) => { settings.comp = on; save('tv.settings', settings); }, waves: () => start('waves'), find: () => findMatch() });
    TV.Store.init({ look: () => settings.look, wear, unlocked, match: () => match, leave: showMenu });
    TV.Crate.init({ look: () => settings.look, wear, leave: openStore });
    TV.Goals.init({ match: () => match, best: () => best });
    TV.Wardrobe.init({ look: () => settings.look, wear, unlocked, fresh: () => best.fresh, leave: leaveLocker });
    // The figure beside the menu is a way in too
    const view = $('view'), over = (e) => { if (TV.Touch.on || $('menu').hidden || innerWidth <= 820) return false; const { x, feet, metre } = TV.Render.spot(0); return Math.abs(e.clientX - x) < metre * 0.4 && e.clientY < feet && e.clientY > feet - metre * 2; };
    view.addEventListener('pointermove', (e) => { if (!$('menu').hidden) view.style.cursor = over(e) ? 'pointer' : ''; });
    view.addEventListener('click', (e) => { if (over(e)) openWardrobe(); });
    showMenu();
    const invite = location.hash.match(/^#(?:join|duel)=([A-Za-z0-9]+)/); // opened from an invite link
    if (invite) {
      $('join-code').value = TV.Net.cleanCode(invite[1]);
      history.replaceState(null, '', location.pathname + location.search);
      showOnline('You have been invited to a match. Press Join to connect.', false);
    }
    requestAnimationFrame(frame);
  }

  TV.Game = { start, pause, showOnline, showBoard, findMatch, hostPrivate, joinPrivate, readyUp, tune, input, advance, get match() { return match; }, get state() { return state; } };
  boot();
})();

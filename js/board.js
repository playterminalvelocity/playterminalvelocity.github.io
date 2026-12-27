// The Play screen: a board of game modes that drops down over the menu. Also paints the lobby of a private match.
// Their looks are in css/board.css. The pictures in the art folder are our own characters, made by tools/posters.js.
(() => {
  const C = TV.C, O = C.online, $ = (id) => document.getElementById(id);
  // From left to right. tone: the colour of the group, see board.css
  const GROUPS = [
    { name: 'Free for all', note: 'No teams', tone: 'white', modes: ['ffa'] },
    { name: 'Duel', note: 'One on one', tone: 'amber', modes: ['1v1'] },
    { name: 'Teams', note: 'Last side standing wins the round', tone: 'ice', modes: ['2v2', '3v3'] },
    { name: 'Solo', note: 'Offline', tone: 'red', modes: ['waves'] },
  ];
  const STRANGERS = 'You connect straight to the other players. Whoever runs the match can see your IP address, and if that is you, everyone who joins can.';
  let game, picked = '', shown = '', last = ''; // picked: the mode the big button starts. shown: the one the About panel is on. last: the card that was clicked last

  const make = (tag, o, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
  const span = (secs) => (secs >= 120 ? `${Math.round(secs / 60)} min` : `${secs} s`);
  const fit = (name, most, room) => Math.min(most, Math.round(room / name.length * 10) / 10); // long names in smaller letters
  const carried = (kit) => { const both = [C.guns[kit.gun].name, C.blades[kit.blade].name].map((n) => n[0] + n.slice(1).toLowerCase()); return kit.first === 'gun' ? both : both.reverse(); };
  const goal = (m) => (m.size ? `First to ${m.wins} rounds` : `First to ${m.kills} kills`);

  // Everything the board says about a mode or a loadout. facts: a few rows. box: the small print, or your best run
  function about(id) {
    const m = O.modes[id], best = game.best(), kit = C.loadouts[id];
    if (kit) {
      const blade = C.blades[kit.blade], [first, second] = carried(kit);
      return { name: kit.name, note: 'Loadout', text: kit.note, facts: [['First weapon', first], ['Second weapon', second], ['Blade reach', `${blade.range} m`], ['Time to parry', `${blade.window} s`]] };
    }
    if (m) {
      return {
        name: m.name, tag: m.size ? `${m.max} players` : `Up to ${m.max}`, line: goal(m), text: m.note, start: 'Find a match', box: ['Online', STRANGERS],
        facts: [['Players', m.size ? `${m.size} against ${m.size}` : `2 to ${m.max}`], ['To win', m.size ? `${m.wins} rounds` : `${m.kills} kills`], [m.size ? 'Round limit' : 'Time limit', span(m.time)]],
      };
    }
    return {
      waves: {
        name: 'Solo waves', tag: '1 player', line: best.wave ? `Your best: wave ${best.wave}` : 'Endless', start: 'Start',
        text: 'Survive wave after wave on your own. The faster you move and the better you parry, the higher you score.',
        facts: [['Players', 'Just you'], ['Boss', `Every ${C.bossEvery} waves`], ['Connection', 'Not needed']], box: ['Your best run', best.wave ? `Wave ${best.wave}, ${best.score.toLocaleString()} points` : 'No runs yet'],
      },
      practice: {
        name: 'Practice', group: 'Solo', note: 'Offline', text: 'Train your parries for as long as you like. Enemies attack, but nothing hurts you.',
        facts: [['Players', 'Just you'], ['Damage taken', 'None'], ['Change enemy', 'Press B']],
      },
      help: { name: 'How to play', group: 'Solo', note: 'Start here', text: 'Every key on one page, the two loadouts, and how parries and the instability bar work.', facts: [] },
    }[id];
  }

  // ---------- The board ----------
  function describe(id) {
    if (!id || id === shown) return;
    const a = about(id), g = GROUPS.find((q) => q.modes.includes(id));
    shown = id;
    $('about').dataset.tone = g ? g.tone : 'white';
    $('about-name').textContent = a.name; $('about-name').style.setProperty('--fit', fit(a.name, 35, 400));
    $('about-group').textContent = g ? `${g.name}, ${g.tone === 'red' ? 'offline' : 'online'}` : a.note;
    $('about-text').textContent = a.text;
    $('about-facts').replaceChildren(...a.facts.map(([k, v]) => make('div', {}, make('dt', { textContent: k }), make('dd', { textContent: v }))));
    $('about-box').hidden = !a.box;
    if (a.box) $('about-box').replaceChildren(make('strong', { textContent: a.box[0] }), a.box[1]);
  }

  function pick(id) {
    picked = id;
    for (const c of cards()) c.setAttribute('aria-pressed', c.dataset.mode === id);
    const a = id && about(id);
    $('chosen').textContent = a ? a.name : 'Nothing yet';
    $('chosen').classList.toggle('set', !!a);
    $('go').disabled = !a;
    $('go').textContent = a ? a.start : 'Select a mode';
    if (O.modes[id]) game.prefer(id);
    if (a) describe(id);
  }

  function card(id, i) {
    const a = about(id), c = make('button', { type: 'button', className: 'card' }, make('img', { src: `art/${id}.webp`, alt: '', draggable: false }), make('span', { textContent: a.tag }), make('strong', { textContent: a.name }), make('small', { textContent: a.line }));
    c.dataset.mode = id; c.setAttribute('aria-pressed', 'false');
    c.style.setProperty('--i', i); c.style.setProperty('--fit', fit(a.name, 46, 290));
    c.addEventListener('click', (e) => {
      const twice = e.detail === 2 && last === id, stray = e.detail > 1 && !last; // a double click starts it, but one that began on the Play button underneath does nothing
      last = id;
      if (stray) return;
      pick(id);
      if (twice) $('go').click(); else if (!e.detail) $('go').focus(); // chosen with the keyboard: Enter again starts it
    });
    return c;
  }

  // Blader or Gunner: under the cards, and in the lobby
  function kits() {
    const { gun } = game.look();
    for (const b of document.querySelectorAll('.kit button')) b.setAttribute('aria-pressed', b.value === gun);
  }

  function fill() {
    let i = 0;
    for (const box of document.querySelectorAll('.kit')) {
      box.replaceChildren(...Object.entries(C.loadouts).map(([id, k]) => {
        const b = make('button', { type: 'button', value: k.gun, title: box.closest('#play') ? '' : k.note }, make('b', { textContent: k.name }), make('small', { textContent: carried(k).join(' + ') }));
        b.dataset.about = id;
        b.addEventListener('click', () => { if (game.look().gun !== k.gun) game.carry(k.gun); kits(); });
        return b;
      }));
    }
    $('groups').replaceChildren(...GROUPS.map((g) => {
      const box = make('section', { className: 'group' }, make('header', {}, make('h3', { textContent: g.name }), make('p', { textContent: g.note })), make('div', { className: 'row' }, ...g.modes.map((id) => card(id, i++))));
      box.dataset.tone = g.tone;
      return box;
    }));
  }

  const cards = () => [...$('groups').querySelectorAll('.card')], mine = () => cards().find((c) => c.dataset.mode === picked) || cards()[0];

  // note: something to tell them in place of the usual line, such as why a search ended. byKey: opened without the mouse
  function open(note = '', byKey = false) {
    shown = last = '';
    pick(picked); describe(picked || GROUPS[0].modes[0]); kits();
    cards().find((c) => c.dataset.mode === 'waves').querySelector('small').textContent = about('waves').line; // they may have done better since
    $('play-note').textContent = note || 'Choose a mode'; $('play-note').classList.toggle('bad', !!note);
    if (!$('play').open) $('play').showModal();
    if (byKey) mine().focus({ preventScroll: true });
    for (const id of Object.keys(O.modes)) new Image().src = `art/${id}-wide.webp`; // the lobby is one click away
  }
  const go = () => { if (picked === 'waves') game.waves(); else if (O.modes[picked]) game.find(); };

  // Left and right walk along the cards. Enter starts the chosen mode, unless a button has the keyboard
  function walk(e) {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key], at = e.target.closest('.card'), free = !e.target.closest('button');
    if (by && (at || free)) { e.preventDefault(); (at ? cards()[cards().indexOf(at) + by] || at : mine()).focus(); }
    else if (e.key === 'Enter' && free && picked) { e.preventDefault(); $('go').click(); }
  }

  // ---------- The lobby ----------
  // r: { mode, map (a name, or random), people, me, team (ours), tune (can we still change things), going, code }
  function room(r) {
    const m = O.modes[r.mode], map = r.map === 'random' ? 'Random map' : TV.World.maps[r.map].name;
    const src = `art/${r.mode}-wide.webp`;
    if (!$('banner').src.endsWith(src)) $('banner').src = src;
    $('room-mode').textContent = m.name; $('room-mode').style.setProperty('--fit', fit(m.name, 58, 640)); $('room-map').textContent = map;
    $('mode-now').textContent = `Mode: ${m.name}`; $('map-now').textContent = r.map === 'random' ? 'Map: Random' : `Map: ${map}`;
    for (const b of $('online').querySelectorAll('[data-tune]')) b.disabled = !r.tune;
    const at = document.activeElement, was = at && at.closest('#players') ? [...$('players').querySelectorAll('button')].indexOf(at) : -1;
    const row = (p) => {
      const li = make('li', { className: `person${p.id === r.me ? ' me' : ''}` }, make('strong', { textContent: p.name }), make('span', { textContent: `${TV.Looks.loadoutOf(p.look).name}${p.id === r.me ? ' (you)' : ''}, ${p.in ? 'ready' : 'in the lobby'}` }));
      li.classList.toggle('ready', !!p.in);
      li.append(TV.Render.portrait(p.look));
      return li;
    };
    const empty = () => { const b = make('button', { type: 'button', textContent: 'Invite +' }); b.dataset.act = 'copy'; b.disabled = !r.code; return make('li', { className: 'spare' }, b); };
    const list = (title, people, places, foes) => make('div', { className: foes ? 'foes' : '' }, make('h3', { textContent: title }), make('ul', {}, ...people.map(row), ...Array.from({ length: Math.max(0, places - people.length) }, empty)));
    $('players').className = `players ${m.size > 1 ? 'sides' : m.size ? 'duel' : 'many'}`;
    $('players').replaceChildren(...(m.size > 1 ? [r.team, 1 - r.team].map((t, i) => list(i ? 'Other team' : 'Your team', r.people.filter((p) => p.team === t), m.size, i)) : [list(`Players, ${r.people.length} of ${m.max}`, r.people, m.max)]));
    if (was >= 0) { const b = $('players').querySelectorAll('button'); if (b.length) b[Math.min(was, b.length - 1)].focus(); }
    $('swap').hidden = m.size < 2 || r.going;
    $('code').textContent = r.code || '······';
    $('ready').disabled = $('copy').disabled = !r.code;
    kits();
  }

  // g: what game.js lends us, see there
  function init(g) {
    game = g;
    fill();
    $('play').addEventListener('keydown', walk);
    // The About panel follows the mouse and the keyboard, and stays on the last one
    for (const type of ['pointerover', 'focusin']) {
      $('play').addEventListener(type, (e) => {
        const at = e.target.closest('[data-mode], [data-about]');
        if (at && (type !== 'focusin' || at.matches(':focus-visible'))) describe(at.dataset.mode || at.dataset.about);
      });
    }
    // Have the pictures ready, so that the board never opens half empty
    setTimeout(() => { for (const i of $('play').querySelectorAll('img')) if (i.decode) i.decode().catch(() => {}); }, 1200);
  }

  TV.Board = { init, open, pick, go, room, get picked() { return picked; } };
})();

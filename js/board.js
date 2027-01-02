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
  const RANKED = GROUPS.filter((g) => g.modes.every((id) => C.ranked.modes.includes(id))); // what there is on the Competitive side
  const STRANGERS = 'Everything goes through a relay, so other players can\'t see your IP address. One player\'s device runs the match.';
  let game, picked = '', shown = '', last = ''; // picked: the mode the big button starts. shown: the one the About panel is on. last: the card that was clicked last

  const make = (tag, o, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
  const span = (secs) => (secs >= 120 ? `${Math.round(secs / 60)} min` : `${secs} s`);
  const fit = (name, most, room) => Math.min(most, Math.round(room / name.length * 10) / 10); // long names in smaller letters
  const goal = (m) => (m.size ? `First to ${m.wins} rounds` : `First to ${m.kills} kills`);

  // Everything the board says about a mode. facts: a few rows. box: the small print, or your best run
  function about(id) {
    const m = O.modes[id], best = game.best(), queue = [...(TV.Touch.on ? [['Opponents', 'Other phones']] : []), ...(game.comp() || TV.Touch.on ? [['Queue', `${C.ranked.wait} s, then bots`]] : [])];
    if (m) {
      return {
        name: m.name, tag: m.size ? `${m.max} players` : `Up to ${m.max}`, line: goal(m), text: m.note, start: 'Find a match', box: ['Online', STRANGERS],
        facts: [['Players', m.size ? `${m.size} against ${m.size}` : `2 to ${m.max}`], ['To win', m.size ? `${m.wins} rounds` : `${m.kills} kills`], [m.size ? 'Round limit' : 'Time limit', span(m.time)], ...queue],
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
        facts: [['Players', 'Just you'], ['Damage taken', 'None'], ['Change enemy', TV.Touch.on && !TV.Pad.on ? 'Tap Next' : `Press ${TV.Pad.say('foe')}`]],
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
    $('about-group').textContent = g ? `${game.comp() ? 'Competitive' : g.name},${g.tone === 'red' ? 'offline' : 'online'}` : a.note;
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

  function fill() {
    const comp = game.comp(), rank = comp ? [make('section', { className: 'group mine' }, make('header', {}, make('h3', { textContent: 'Your rank' }), make('p', { textContent: 'The same in every mode' })), TV.Ranks.panel())] : [];
    let i = 0;
    for (const b of $('ways').children) b.setAttribute('aria-pressed', (b.dataset.way === 'comp') === comp);
    $('groups').replaceChildren(...rank, ...(comp ? RANKED : GROUPS).map((g) => {
      const box = make('section', { className: 'group' }, make('header', {}, make('h3', { textContent: g.name }), make('p', { textContent: g.note })), make('div', { className: 'row' }, ...g.modes.map((id) => card(id, i++))));
      box.dataset.tone = g.tone;
      return box;
    }));
  }

  const cards = () => [...$('groups').querySelectorAll('.card')], mine = () => cards().find((c) => c.dataset.mode === picked) || cards()[0];

  // Quick Play or Competitive
  function side(comp) {
    if (comp === game.comp()) return;
    game.setComp(comp); shown = last = '';
    fill(); refresh();
  }
  // The mode they chose stays chosen if this side has it
  function refresh() {
    if (!cards().some((c) => c.dataset.mode === picked)) picked = '';
    pick(picked); describe(picked || cards()[0].dataset.mode);
  }

  // note: something to tell them, such as why a search ended. byKey: opened without the mouse
  function open(note = '', byKey = false) {
    shown = last = '';
    fill(); refresh(); // their rank or their best run may have changed since
    $('play-note').textContent = note; $('play-note').hidden = !note;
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
  // What they play on, beside their name
  function device(ph) {
    const e = make('i', { className: 'on-what', title: ph ? 'On a phone' : 'On a computer' });
    e.innerHTML = `<svg viewBox="0 0 24 24" role="img" aria-label="${ph ? 'On a phone' : 'On a computer'}"><path d="${ph ? 'M7 2h10v20H7zM10.500 18.500h3' : 'M2 4h20v13H2zM8 21h8M12 17v4'}"/></svg>`;
    return e;
  }
  // r: { mode, map (a name, or random), people, me, team (ours), bots (how good, or '' for none), thumbs (do guns fire by themselves on phones), beast (are the hazards of a map on: does the kraken attack), tune (can we still change things), mute (makes the button for it), going, code }
  function room(r) {
    const m = O.modes[r.mode], map = r.map === 'random' ? 'Random map' : TV.World.maps[r.map].name;
    const src = `art/${r.mode}-wide.webp`;
    if (!$('banner').src.endsWith(src)) $('banner').src = src;
    $('room-mode').textContent = m.name; $('room-mode').style.setProperty('--fit', fit(m.name, 58, 640)); $('room-map').textContent = map;
    $('mode-now').textContent = `Mode: ${m.name}`; $('map-now').textContent = r.map === 'random' ? 'Map: Random' : `Map: ${map}`;
    $('bots-now').textContent = `Bots: ${r.bots ? C.crowd.levels[r.bots].name : 'None'}`;
    $('thumbs-now').textContent = `Phone auto fire: ${r.thumbs ? 'On' : 'Off'}`; $('thumbs-row').hidden = !r.people.some((p) => p.ph);
    $('hazards-now').textContent = `Hazards: ${r.beast ? 'On' : 'Off'}`; $('hazards-row').hidden = !(r.map === 'random' ? m.maps : [r.map]).some((k) => TV.World.maps[k].kraken); // only where there is one
    for (const b of $('online').querySelectorAll('[data-tune]')) b.disabled = !r.tune;
    const at = document.activeElement, was = at && at.closest('#players') ? [...$('players').querySelectorAll('button')].indexOf(at) : -1;
    const row = (p) => {
      const li = make('li', { className: `person${p.id === r.me ? ' me' : ''}` }, make('strong', {}, p.name, ...(p.ai ? [] : [device(p.ph)])), make('span', { textContent: p.ai ? `${C.crowd.levels[p.ai].name} bot` : (p.id === r.me ? ['You, in the lobby', 'You, ready'] : ['In the lobby', 'Ready'])[+p.in] }));
      li.classList.toggle('ready', !!p.in || !!p.ai);
      li.append(TV.Render.portrait(p.look));
      if (r.mute && !p.ai && p.id !== r.me) li.append(r.mute(p));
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
  }

  // g: what game.js lends us, see there
  function init(g) {
    game = g;
    fill();
    for (const b of $('ways').children) b.addEventListener('click', () => side(b.dataset.way === 'comp'));
    $('play').addEventListener('keydown', walk);
    // The About panel follows the mouse and the keyboard, and stays on the last one
    for (const type of ['pointerover', 'focusin']) {
      $('play').addEventListener(type, (e) => {
        const at = e.target.closest('[data-mode], [data-about]');
        if (at && (type !== 'focusin' || TV.Pad.on || at.matches(':focus-visible'))) describe(at.dataset.mode || at.dataset.about);
      });
    }
    // Have the pictures ready, so that the board never opens half empty
    setTimeout(() => { for (const i of $('play').querySelectorAll('img')) if (i.decode) i.decode().catch(() => {}); }, 1200);
  }

  TV.Board = { init, open, pick, go, room, get picked() { return picked; } };
})();

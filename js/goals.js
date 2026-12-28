// Contracts (daily and weekly missions) and achievements: what they ask for, how far you are, and their two screens.
// Their looks are in css/goals.css. Progress is kept in this browser only, like coins. Practice never counts.
(() => {
  const $ = (id) => document.getElementById(id);

  // ---------- What there is to do ----------
  // [what is counted, how many, the text]. `stats` below says what counts. Everyone gets the same ones on the same day.
  // From each list the game picks three that work in any mode or on your own, and one from `online`
  const DAILY = {
    pay: 75, bonus: 100, need: 3,
    any: [
      ['kill', 30, 'Take out 30 opponents'], ['blade', 15, 'Take out 15 opponents with the blade'], ['gun', 15, 'Take out 15 opponents with a gun'], ['head', 10, 'Take out 10 opponents with a headshot'],
      ['parry', 15, 'Parry 15 attacks'], ['perfect', 5, 'Land 5 perfect parries'], ['finisher', 4, 'Land 4 finishers'], ['returned', 4, 'Take out 4 opponents with their own bullets'],
      ['wallrun', 25, 'Run along 25 walls'], ['grapple', 50, 'Hook your grapple 50 times'], ['wave', 8, 'Clear 8 waves'],
    ],
    online: [['match', 2, 'Play 2 online matches to the end'], ['player', 12, 'Eliminate 12 players online'], ['win', 1, 'Win an online match']],
  };
  const WEEKLY = {
    pay: 250, bonus: 400, need: 3,
    any: [
      ['kill', 200, 'Take out 200 opponents'], ['blade', 90, 'Take out 90 opponents with the blade'], ['head', 60, 'Take out 60 opponents with a headshot'], ['parry', 100, 'Parry 100 attacks'],
      ['perfect', 30, 'Land 30 perfect parries'], ['finisher', 25, 'Land 25 finishers'], ['returned', 25, 'Take out 25 opponents with their own bullets'], ['wave', 40, 'Clear 40 waves'], ['boss', 3, 'Beat Kestrel 3 times'],
    ],
    online: [['match', 10, 'Play 10 online matches to the end'], ['player', 80, 'Eliminate 80 players online'], ['win', 5, 'Win 5 online matches']],
  };
  // id: [name, what is counted, how many, coins, the text]. Names can change; an id must not, or everybody loses that one
  const FEATS = {
    first: ['Breaking In', 'kill', 1, 50, 'Take out your first opponent.'],
    kills250: ['Body of Work', 'kill', 250, 200, 'Take out 250 opponents.'],
    kills1000: ['No Vacancy', 'kill', 1000, 500, 'Take out 1,000 opponents.'],
    blade100: ['Paper Cuts', 'blade', 100, 150, 'Take out 100 opponents with the blade.'],
    head100: ['Above the Collar', 'head', 100, 150, 'Take out 100 opponents with a headshot.'],
    perfect50: ['Right on Time', 'perfect', 50, 150, 'Land 50 perfect parries.'],
    returned25: ['Return Address', 'returned', 25, 150, 'Take out 25 opponents with bullets you parried.'],
    finisher25: ['Closing Argument', 'finisher', 25, 150, 'Land 25 finishers.'],
    wall200: ['Off the Floor', 'wallrun', 200, 100, 'Run along 200 walls.'],
    fast: ['No Brakes', 'fast', 1, 200, 'Take out an opponent while moving at 30 m/s or more.'],
    chain5: ['Domino', 'chain', 5, 200, 'Take out 5 opponents in a row, never more than 2.5 seconds apart.'],
    terminal: ['Top of the Dial', 'terminal', 1, 200, 'Reach the Terminal style rank in Solo waves.'],
    untouched: ['Clean Shirt', 'untouched', 1, 200, 'Clear wave 3 or a later one without taking any damage.'],
    wave10: ['Night Shift', 'bestWave', 10, 250, 'Reach wave 10 in Solo waves.'],
    boss: ['Birdwatching', 'boss', 1, 150, 'Beat Kestrel, who arrives on wave 5.'],
    boss5: ['Clipped Wings', 'boss', 5, 300, 'Beat Kestrel 5 times.'],
    caught: ['Caught It', 'caught', 1, 100, 'Leave the map and parry a shot from the Vigil.'],
    stolen: ['Finders Keepers', 'stolen', 1, 300, 'Take out an opponent with a shot from the Vigil.'],
    win1: ['On the Board', 'win', 1, 100, 'Win an online match.'],
    win25: ['Regular', 'win', 25, 400, 'Win 25 online matches.'],
    clutch: ['Bad Odds', 'clutch', 1, 300, 'Win a round of 2v2 or 3v3 as the last of your team, against two or more.'],
    contracts25: ['Good Standing', 'contract', 25, 300, 'Finish 25 contracts.'],
  };

  // ---------- Keeping count ----------
  // done: achievements reached, and when. got: the ones they have claimed. owed: contracts finished but not claimed before their time was up
  let log = { total: {}, done: {}, got: [], owed: [], daily: null, weekly: null }, match = null, saveT = 0, chosen = '', clockT = 0;
  const num = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0), n = (v) => v.toLocaleString(), plain = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
  function save() { clearTimeout(saveT); saveT = 0; try { localStorage.setItem('tv.goals', JSON.stringify(log)); } catch (e) { /* storage blocked: it lasts until the page closes */ } }

  const stamp = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  // The day or the week we are in, on this computer's clock. Weeks begin on Monday
  function span(weekly) {
    const t = new Date(), day = t.getDate() - (weekly ? (t.getDay() + 6) % 7 : 0), at = (d) => new Date(t.getFullYear(), t.getMonth(), d);
    return { key: stamp(at(day)), end: at(day + (weekly ? 7 : 1)) };
  }
  // The same shuffle for everyone, from the date
  function draw(set, key) {
    let h = 2166136261;
    for (const c of `${key}/${set.pay}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    const any = (k) => { h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5 | 0; return ((h ^ (h >>> 13)) >>> 0) % k; };
    const left = [...set.any], out = [];
    while (out.length < 3) out.push(left.splice(any(left.length), 1)[0]);
    return [...out, set.online[any(set.online.length)]];
  }
  // One set as it stands now. When its time is up a new one starts from nothing, and what wasn't claimed is kept for them
  function board(which) {
    const set = which === 'daily' ? DAILY : WEEKLY, { key, end } = span(which === 'weekly'), old = log[which], extra = `Finish any ${set.need} ${which} contracts`;
    if (!old || old.key !== key) {
      if (old) for (const [id, , text] of [...draw(set, old.key), ['bonus', 0, extra]]) if (old.done.includes(id) && !old.paid.includes(id)) log.owed.push({ text, pay: id === 'bonus' ? set.bonus : set.pay });
      log[which] = { key, have: {}, done: [], paid: [] };
    }
    const at = log[which], jobs = draw(set, key).map(([stat, goal, text]) => ({ id: stat, goal, text, pay: set.pay, have: Math.min(goal, num(at.have[stat])) }));
    const done = jobs.filter((j) => j.have >= j.goal).length;
    return { at, end, jobs, bonus: { id: 'bonus', goal: set.need, text: extra, pay: set.bonus, have: Math.min(set.need, done) } };
  }
  const feats = () => Object.entries(FEATS).map(([id, [name, stat, goal, pay, text]]) => ({ id, name, goal, pay, text, have: log.done[id] ? goal : Math.min(goal, num(log.total[stat])) }));

  // Notes whatever has just been completed. The coins wait until they are claimed
  function settle() {
    let fresh = false;
    const tell = (kind, text, pay) => { fresh = true; toast(kind, text, pay); };
    for (const which of ['daily', 'weekly']) {
      const b = board(which);
      for (const j of [...b.jobs, b.bonus]) {
        if (j.have < j.goal || b.at.done.includes(j.id)) continue;
        b.at.done.push(j.id);
        if (j.id !== 'bonus') log.total.contract = num(log.total.contract) + 1;
        tell('Contract complete', j.text, j.pay);
      }
    }
    for (const f of feats()) if (f.have >= f.goal && !log.done[f.id]) { log.done[f.id] = stamp(new Date()); tell('Achievement', f.name, f.pay); }
    if (fresh) { save(); paintBadge(); } else if (!saveT) saveT = setTimeout(save, 1000);
  }
  const readyFeat = (id) => !!log.done[id] && !log.got.includes(id);
  // Hands over the coins, once. Saved before anything else can happen
  function claim(kind, id) {
    let pay = 0;
    if (kind === 'feat') { if (readyFeat(id)) { log.got.push(id); pay = FEATS[id][3]; } }
    else if (kind === 'owed') { const [o] = log.owed.splice(id, 1); if (o) pay = o.pay; }
    else {
      const b = board(kind), j = [...b.jobs, b.bonus].find((q) => q.id === id);
      if (j && b.at.done.includes(id) && !b.at.paid.includes(id)) { b.at.paid.push(id); pay = j.pay; }
    }
    if (!pay) return;
    save(); TV.Store.pay(pay); paintBadge();
  }
  function add(stat, by = 1) {
    log.total[stat] = num(log.total[stat]) + by;
    for (const which of ['daily', 'weekly']) { const { have } = board(which).at; have[stat] = num(have[stat]) + by; }
  }
  const reach = (stat, v) => { log.total[stat] = Math.max(num(log.total[stat]), v); };

  // What counts, and when
  function listen() {
    const live = () => match().online && match().phase === 'live' && !match().botted, on = () => match().mode === 'waves' || live();
    let hurt = false, alone = false, lastAt = 0, lastIn = null, row = 0;
    const when = (name, f) => TV.on(name, (e) => { if (on()) { f(e); settle(); } });
    when('slain', (e) => {
      const m = match();
      if (e.by === 'you' && e.who !== 'you') {
        add('kill');
        if (m.online) add('player');
        if (e.way === 'blade') add('blade'); else if (e.way === 'parry') add('returned'); else add('gun');
        if (e.head) add('head');
        if (m.player.speed >= 30) add('fast');
        row = lastIn === m && m.time - lastAt <= 2.5 ? row + 1 : 1; lastIn = m; lastAt = m.time;
        reach('chain', row);
      }
      if (m.online && m.teams) { // are we the last one left?
        const up = [...m.people.values()].filter((p) => p.in && p.alive), side = [...m.people.values()].filter((p) => p.in && p.team === m.me.team);
        if (m.me.alive && side.length > 1 && up.filter((p) => p.team === m.me.team).length === 1 && up.length >= 3) alone = true;
      }
    });
    when('hit', (e) => { if (e.finisher) add('finisher'); if (e.kill && (e.stolen || (e.bullet && e.bullet.vigil))) add('stolen'); });
    when('parry', (e) => { add('parry'); if (e.perfect) add('perfect'); });
    when('vigilShot', (e) => { if (e.mine && e.parry) add('caught'); });
    when('wallrun', () => add('wallrun'));
    when('grapple', () => add('grapple'));
    when('hurt', () => { hurt = true; });
    when('rank', (e) => { if (e.up && e.rank === TV.C.style.ranks.length - 1) add('terminal'); });
    when('bossDown', (e) => { if (!e.practice) add('boss'); });
    when('wave', (e) => { if (e.n > 1) { add('wave'); if (e.n > 3 && !hurt) add('untouched'); } hurt = false; reach('bestWave', e.n); });
    TV.on('round', () => { alone = false; });
    TV.on('roundEnd', (e) => { if (e.won && alone && match().me.alive && !match().botted) { add('clutch'); settle(); } });
    TV.on('matchOver', (e) => { if (!match().me.in || match().botted) return; add('match'); if (e.won) add('win'); settle(); });
  }

  // ---------- On the screen ----------
  const make = (tag, o, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
  const coins = (v) => make('span', { className: 'coins', textContent: n(v) });
  const bar = (j) => { const b = make('span', { className: 'bar' }, make('i')); b.firstChild.style.width = `${j.have / j.goal * 100}%`; return b; };
  const count = (j) => make('span', { className: 'count', textContent: `${n(j.have)}/${n(j.goal)}` });

  function toast(kind, text, pay) {
    const t = make('div', { className: 'toast' }, make('small', { textContent: kind }), make('strong', { textContent: text }), coins(pay));
    waiting.push(t); nextToast();
  }
  const waiting = [];
  function nextToast() { // three at a time, clear of your health
    while (waiting.length && $('toasts').children.length < 3) {
      const t = waiting.shift();
      $('toasts').append(t);
      setTimeout(() => { t.remove(); nextToast(); }, 5000);
    }
  }
  // A dot on each icon that has coins waiting behind it
  function paintBadge() {
    const mark = (id, name, on) => { $(id).classList.toggle('news', on); $(id).setAttribute('aria-label', on ? `${name}, reward to claim` : name); };
    mark('to-contracts', 'Contracts', log.owed.length > 0 || ['daily', 'weekly'].some((w) => { const { at } = board(w); return at.done.some((id) => !at.paid.includes(id)); }));
    mark('to-feats', 'Achievements', Object.keys(log.done).some(readyFeat));
  }
  function claimer(f, pay, text, after) {
    const b = make('button', { type: 'button', className: 'primary claim', textContent: 'Claim' });
    b.setAttribute('aria-label', `Claim ${n(pay)} coins: ${text}`);
    b.addEventListener('click', () => { f(); after(); });
    return b;
  }

  function left(end) {
    const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)), two = (v) => String(v).padStart(2, '0'), days = Math.floor(s / 86400);
    return days ? `${days} day${days > 1 ? 's' : ''} ${Math.floor(s % 86400 / 3600)} h` : `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
  }
  let drawn = '';
  function paintContracts() {
    const sets = ['daily', 'weekly'].map((w) => [w, board(w)]), key = JSON.stringify([log.owed, ...sets.map(([, b]) => [b.at.key, b.at.done, b.at.paid])]);
    if (drawn !== key) { // just opened, claimed something, or a new day began while they were looking
      drawn = key;
      const again = () => { paintContracts(); ($('jobs').querySelector('.claim') || $('contracts').querySelector('.sheet')).focus({ preventScroll: true }); }; // the buttons are new
      const late = log.owed.length ? [make('section', {}, make('header', {}, make('h3', { textContent: 'Unclaimed' }), make('p', { textContent: 'From earlier' })), make('ul', {}, ...log.owed.map((o, i) => make('li', { className: 'job ready' }, make('strong', { textContent: o.text }), coins(o.pay), claimer(() => claim('owed', i), o.pay, o.text, again)))))] : [];
      $('jobs').replaceChildren(...late, ...sets.map(([w, b]) => {
        const job = (j) => {
          const got = b.at.paid.includes(j.id), ready = !got && b.at.done.includes(j.id);
          return make('li', { className: `job${got ? ' done' : ready ? ' ready' : ''}` }, make('strong', { textContent: j.text }), bar(j), count(j), coins(j.pay), ready ? claimer(() => claim(w, j.id), j.pay, j.text, again) : make('em', { textContent: got ? 'Claimed' : '' }));
        };
        return make('section', {}, make('header', {}, make('h3', { textContent: w === 'daily' ? 'Daily' : 'Weekly' }), make('p', { id: `${w}-left` })), make('ul', {}, ...[...b.jobs, b.bonus].map(job)));
      }));
    }
    for (const [w, b] of sets) $(`${w}-left`).textContent = `New ones in ${left(b.end)}`;
  }
  function openContracts() {
    drawn = ''; paintContracts();
    $('contracts').showModal();
    clearInterval(clockT); clockT = setInterval(paintContracts, 1000);
  }

  function describe(id) {
    const f = feats().find((q) => q.id === id), done = !!log.done[id], ready = readyFeat(id);
    chosen = id;
    for (const b of $('feats').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.id === id);
    $('feat-name').textContent = f.name; $('feat-text').textContent = f.text;
    $('feat-bar').replaceChildren(bar(f), count(f));
    $('feat-pay').replaceChildren(...(ready ? [claimer(() => claim('feat', id), f.pay, f.name, () => { drawFeats(); $('feats').querySelector(`[data-id="${id}"]`).focus({ preventScroll: true }); })] : []), make('div', {}, coins(f.pay), make('small', { textContent: ready || !done ? 'Reward' : 'Claimed' })));
    $('feat-done').textContent = done ? `Completed on ${new Date(...log.done[id].split('-').map((v, i) => v - (i === 1))).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' })}` : '';
  }
  function drawFeats() {
    const at = $('feats').scrollTop, all = feats(), done = all.filter((f) => log.done[f.id]).length;
    $('feats-sum').textContent = `${done} of ${all.length} completed, ${Math.round(done / all.length * 100)}%`;
    $('feats').replaceChildren(...all.map((f) => {
      const b = make('button', { type: 'button', className: `feat${log.done[f.id] ? ' done' : ''}${readyFeat(f.id) ? ' ready' : ''}` }, make('strong', { textContent: f.name }), make('span', { className: 'what', textContent: f.text }), bar(f), readyFeat(f.id) ? make('span', { className: 'count', textContent: 'Claim' }) : count(f), coins(f.pay));
      b.dataset.id = f.id;
      b.addEventListener('click', () => describe(f.id));
      return make('li', {}, b, ...(readyFeat(f.id) ? [claimer(() => claim('feat', f.id), f.pay, f.name, () => { drawFeats(); ($('feats').querySelector('.claim') || $('achievements').querySelector('.frame')).focus({ preventScroll: true }); })] : [])); // that one is for small screens, where there is no panel
    }));
    $('feats').scrollTop = at;
    describe(chosen);
  }
  function openFeats() {
    const all = feats();
    chosen = (all.find((f) => readyFeat(f.id)) || all.find((f) => f.id === chosen) || all.find((f) => !log.done[f.id]) || all[0]).id;
    drawFeats();
    $('achievements').showModal();
    $('feats').querySelector('[aria-pressed=true]').scrollIntoView({ block: 'nearest' });
  }

  // g: { match(), best() } from game.js. What they did before there were achievements still counts where the game knows of it
  function init(g) {
    match = g.match;
    try {
      const kept = plain(JSON.parse(localStorage.getItem('tv.goals') || '{}'));
      log = { ...log, ...kept, got: Array.isArray(kept.got) ? kept.got : Object.keys(plain(kept.done)) }; // before there was a Claim button, everything was paid at once
    } catch (e) { /* unreadable: start again */ }
    log.total = plain(log.total); log.done = plain(log.done); delete log.news;
    log.owed = Array.isArray(log.owed) ? log.owed.filter((o) => o && typeof o.text === 'string' && num(o.pay)) : [];
    for (const id of Object.keys(log.done)) if (!FEATS[id] || !/^\d+-\d+-\d+$/.test(log.done[id])) delete log.done[id];
    for (const w of ['daily', 'weekly']) { const q = log[w]; log[w] = q && typeof q.key === 'string' && Array.isArray(q.paid) ? { key: q.key, have: plain(q.have), done: Array.isArray(q.done) ? q.done : [...q.paid], paid: q.paid } : null; }
    reach('bestWave', num(g.best().wave)); if (g.best().boss) reach('boss', 1);
    listen(); settle(); paintBadge();
    $('contracts').addEventListener('close', () => clearInterval(clockT));
    addEventListener('pagehide', () => { if (saveT) save(); });
  }

  TV.Goals = { init, openContracts, openFeats, board, feats };
})();

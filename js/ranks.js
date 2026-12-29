// Ranks for Competitive: which there are, what a match is worth, and how they look. The numbers are in config.js, under ranked.
// Your points are kept in this browser only, like coins, so for now a rank is for fun and proves nothing.
(() => {
  const R = TV.C.ranked, STEP = 100, STEPS = 3; // points in a step, and steps in a rank: Silver 1, 2 and 3
  // From the bottom up. The last one has no steps and no end. bots: how good the bots are in a match of that rank
  const TIERS = [
    { name: 'Bronze', tone: '#b9774a', bots: 'easy' }, { name: 'Silver', tone: '#b4bcc8', bots: 'easy' }, { name: 'Gold', tone: '#e6b347', bots: 'medium' },
    { name: 'Platinum', tone: '#5cc5bd', bots: 'medium' }, { name: 'Diamond', tone: '#7f9dff', bots: 'hard' }, { name: 'Terminal', tone: '#ff3347', bots: 'hard' },
  ];
  const TOP = TIERS.length - 1, SUMMIT = TOP * STEPS * STEP, MOST = 9999;
  const clean = (v) => (Number.isFinite(v) ? TV.clamp(Math.round(v), 0, MOST) : 0);

  let log = { points: 0, wins: 0, losses: 0 }, last = null; // last: what the latest match did, { won, from, to }
  try {
    const kept = JSON.parse(localStorage.getItem('tv.rank') || '{}') || {};
    log = { points: clean(kept.points), wins: clean(kept.wins), losses: clean(kept.losses) };
  } catch (e) { /* unreadable: start again */ }

  // What a number of points means. into: how far into the step, out of 100
  function of(points) {
    const p = clean(points), n = Math.min(TOP, Math.floor(p / (STEP * STEPS))), tier = TIERS[n], top = n === TOP, step = top ? 0 : Math.floor(p / STEP) % STEPS + 1;
    return { n, tier, top, step, name: top ? tier.name : `${tier.name} ${step}`, short: top ? 'T' : `${tier.name[0]}${step}`, into: top ? p - SUMMIT : p % STEP };
  }

  // What a match is worth before it starts. Beating someone above you pays more, and losing to them costs less
  function stake(mine, theirs) {
    const odds = 1 / (1 + 10 ** ((theirs - mine) / R.scale));
    return { win: Math.max(R.least, Math.round(R.win * 2 * (1 - odds))), lose: Math.max(R.least, Math.round(R.lose * 2 * odds)) };
  }

  function settle(won, worth) {
    const from = log.points;
    log.points = clean(from + (won ? worth.win : -worth.lose)); log[won ? 'wins' : 'losses']++;
    last = { won, from, to: log.points };
    try { localStorage.setItem('tv.rank', JSON.stringify(log)); } catch (e) { /* storage blocked: it lasts until the page closes */ }
  }

  // ---------- On the screen ----------
  const make = (tag, o, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
  // A falling blade. Every rank has one more chevron on it, and from Platinum on it has wings
  function badge(n) {
    const box = make('span', { className: 'badge' }), wings = n >= 3 ? `<path d="M21 26L${n >= 4 ? 1 : 6} 14l5 17 16 13zM59 26L${n >= 4 ? 79 : 74} 14l-5 17-16 13z" fill-opacity=".45"/>` : '';
    const marks = n === TOP ? '<path d="M40 22l8 20-8 26-8-26z" fill="#fff" stroke="none"/>' : Array.from({ length: Math.min(3, n + 1) }, (_, i) => `<path d="M29 ${28 + i * 12}l11 9 11-9" fill="none" stroke-width="4"/>`).join('');
    box.innerHTML = `<svg viewBox="0 0 80 92" aria-hidden="true"><g fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="miter">${wings}<path d="M40 3l20 13v40L40 89 20 56V16z" fill="#0c0c0f" stroke-width="4"/>${n >= 4 ? '<path d="M40 11l13 8.500v34L40 75 27 53.500v-34z" fill-opacity=".22" stroke="none"/>' : ''}${marks}</g></svg>`;
    box.style.color = TIERS[n].tone;
    return box;
  }
  // Your rank with its bar. change: also show what the last match did to it
  function plate(change = false) {
    const r = of(log.points), bar = make('span', { className: 'rank-bar' }, make('i')), by = change && last ? last.to - last.from : 0;
    bar.firstChild.style.width = `${r.top ? 100 : r.into}%`; bar.style.color = r.tier.tone;
    const was = change && last && of(last.from), moved = was && was.name !== r.name ? (last.to > last.from ? `Up from ${was.name}` : `Down from ${was.name}`) : '';
    return make('div', { className: 'plate' }, badge(r.n), make('div', {},
      make('strong', { textContent: r.name }), bar,
      make('span', { textContent: r.top ? `${r.into} points above the line` : `${r.into} of ${STEP} points` }),
      ...(change && last ? [make('em', { className: last.won ? 'up' : 'down', textContent: `${by < 0 ? '−' : '+'}${Math.abs(by)} points${moved ? `. ${moved}` : ''}` })] : [])));
  }
  // The panel on the Play board: your rank, your record and all the ranks there are
  function panel() {
    const here = of(log.points).n;
    return make('div', { className: 'standing' }, plate(),
      make('p', { textContent: log.wins + log.losses ? `${log.wins} won, ${log.losses} lost` : 'Win matches to climb' }),
      make('ol', {}, ...TIERS.map((t, n) => { const li = make('li', { className: n === here ? 'here' : '' }, badge(n), t.name); if (n === here) li.setAttribute('aria-current', 'true'); return li; })),
      make('p', { className: 'small', textContent: `If nobody of your rank turns up in ${R.wait} seconds, bots fill the empty places. Leaving a match counts as a loss.` }));
  }

  // match(): the one being played, from game.js
  function init(match) {
    TV.on('matchOver', (e) => { const m = match(); if (m.comp && m.stake) settle(e.won, m.stake); });
    TV.on('forfeit', (e) => settle(false, e.stake));
  }

  TV.Ranks = { TIERS, of, stake, clean, plate, panel, init, get points() { return log.points; }, get last() { return last; } };
})();

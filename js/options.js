// The settings: one screen with a tab for each kind, from the menu and from the pause screen. A new setting needs a line in ROWS and its
// normal value at the top of game.js. The keys and buttons under two of the tabs are from controls.js. Its looks are in css/controls.css.
(() => {
  const $ = (id) => document.getElementById(id), make = (tag, o, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
  const touch = TV.Touch.on, percent = (v) => `${Math.round(v * 100)}%`, two = (v) => v.toFixed(2);
  const TABS = { display: 'Display', audio: 'Audio', key: touch ? 'Touch' : 'Keyboard & Mouse', pad: 'Controller', social: 'Social' };
  // range: from, to and step. Without it, it is a switch. css: who gets to see it, see touch.css
  const ROWS = {
    display: [
      { key: 'fov', name: 'Field of view', note: 'Higher shows more at the sides', range: [80, 120, 1], say: (v) => `${v}°` },
      { key: 'fullscreen', name: 'Play fullscreen', note: touch ? '' : 'Stops Ctrl+W from closing the tab in Chrome and Edge', css: 'full' },
      { key: 'light', name: 'Lighter graphics', note: 'Try this if the game stutters or stops' },
    ],
    audio: [
      { key: 'vol', name: 'Overall volume', note: 'Everything except the music', range: [0, 1, 0.05], say: percent },
      { key: 'music', name: 'Music', range: [0, 1, 0.05], say: percent },
      { key: 'arms', name: 'Weapons', note: 'Shots, slashes and reloading', range: [0, 1.5, 0.05], say: percent },
      { key: 'hits', name: 'Hits and kills', note: 'Parries, clashes and getting hurt too', range: [0, 1.5, 0.05], say: percent },
      { key: 'songs', name: 'Emote songs', note: 'Yours and everyone else\'s', range: [0, 1.5, 0.05], say: percent },
      { key: 'world', name: 'Background', note: 'Rain, wind, thunder and trains', range: [0, 1.5, 0.05], say: percent },
    ],
    key: [
      { key: 'sens', name: touch ? 'Aim sensitivity' : 'Mouse sensitivity', range: [0.1, 3, 0.05], say: two },
      { key: 'autofire', name: 'Guns fire by themselves', note: 'When you point at an enemy', css: 'phone' },
    ],
    pad: [
      { key: 'stick', name: 'Sensitivity', range: [0.2, 2.5, 0.05], say: two },
      { key: 'flip', name: 'Look up when you push down' },
      { key: 'ease', name: 'Aim slower beside an enemy', note: 'Never in Competitive' },
    ],
    social: [{ key: 'chat', name: 'Chat in online matches', note: 'Curse words and links are always hidden' }],
  };
  const binds = (t) => (t === 'pad' || t === 'key' && !touch ? t : ''); // whose keys or buttons are under this tab

  let game, tab = 'display', sampleT = 0;
  const painters = {}, paint = () => { for (const k in painters) painters[k](); reset(); };

  function row({ key, name, note, range, say, css }) {
    const i = make('input', { type: range ? 'range' : 'checkbox' }), out = make('output', {}); i.dataset.set = key;
    const text = make('span', { className: 'what' }, name, ...(note ? [make('small', { textContent: note })] : []));
    let control = i;
    if (range) {
      [i.min, i.max, i.step] = range;
      const mark = make('i', { title: 'Normal' }); mark.style.setProperty('--at', (game.normal[key] - range[0]) / (range[1] - range[0]));
      control = make('span', { className: 'slide-bar' }, i, mark);
    }
    i.addEventListener('input', () => { set(key, range ? Number(i.value) : i.checked); if (tab === 'audio') { clearTimeout(sampleT); sampleT = setTimeout(() => TV.Audio.sample(key), 140); } });
    painters[key] = () => { const v = game.settings[key]; if (range) { i.value = v; out.textContent = say(v); } else i.checked = !!v; };
    return make('label', { className: `option${range ? ' ranged' : ''} ${css || ''}` }, text, ...(range ? [out] : []), control);
  }
  function set(key, v) { game.settings[key] = v; game.save(); painters[key](); reset(); game.changed(key); }

  // ---------- Back to normal ----------
  const off = () => ROWS[tab].filter((r) => game.settings[r.key] !== game.normal[r.key]);
  function reset() { $('settings-reset').disabled = !off().length && !(binds(tab) && TV.Keys.changed(tab)); }
  function restore() {
    for (const r of off()) set(r.key, game.normal[r.key]);
    if (binds(tab)) TV.Controls.reset();
    reset();
  }

  // ---------- Tabs ----------
  const tabs = () => [...$('settings-tabs').children];
  function turn(to) {
    tab = to;
    for (const b of tabs()) { const on = b.dataset.tab === to; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on && $('settings').open) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    for (const p of $('settings-panels').children) p.hidden = p.dataset.panel !== to;
    $('settings').scrollTop = 0;
    TV.Controls.show(binds(to)); TV.Chat.paintMutes(); reset();
  }
  // to: a tab, or the one they were on last
  function open(to = tab) {
    const box = $('settings');
    if (!box.open) box.showModal();
    paint(); turn(to);
    if (TV.Pad.on) tabs().find((b) => b.dataset.tab === to).focus({ preventScroll: true });
  }

  // g: what game.js lends us. settings, normal: what they are for a new player. save, and changed(key): something has to react to it
  function init(g) {
    game = g;
    for (const t in TABS) {
      const b = make('button', { type: 'button', id: `tab-${t}`, textContent: TABS[t] }); b.dataset.tab = t; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', `panel-${t}`);
      b.addEventListener('click', () => turn(t)); $('settings-tabs').append(b);
      const p = make('section', { id: `panel-${t}` }, ...ROWS[t].map(row)); p.dataset.panel = t; p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', `tab-${t}`);
      $('settings-panels').append(p);
    }
    const report = make('button', { type: 'button', hidden: true, textContent: 'Copy problem report' }); report.dataset.act = 'report'; $('panel-display').append(report);
    $('panel-social').append($('muting'));
    $('settings-tabs').addEventListener('keydown', (e) => {
      const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key], l = tabs().filter((b) => b.offsetWidth);
      if (!by || TV.Pad.on) return;
      e.preventDefault();
      const b = l[(l.indexOf(e.target) + by + l.length) % l.length]; turn(b.dataset.tab); b.focus();
    });
    $('settings-reset').addEventListener('click', restore);
    TV.on('keys', reset);
    TV.on('pad', () => { if (touch && tab === 'pad' && !TV.Pad.seen) turn('key'); }); // that tab is gone
    paint(); turn(tab);
  }

  TV.Options = { init, open, paint };
})();

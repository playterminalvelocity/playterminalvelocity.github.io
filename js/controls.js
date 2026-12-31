// The Controls screen: every key, mouse button and controller button, two for each thing you can do. Choose one, then press what you want
// there. What does what is kept in keys.js, and the drawings are from glyphs.js. Its looks are in css/controls.css.
(() => {
  const K = TV.Keys, $ = (id) => document.getElementById(id), TABS = { key: 'tab-key', pad: 'tab-pad' };
  let dev = 'key', wait = null; // dev: which half you see. wait: { what, i } while the next press is going to be the new one

  const make = (tag, o, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
  const title = (what) => (dev === 'pad' && K.LIST[what].padName) || K.LIST[what].name;
  const thing = () => (dev === 'pad' ? 'button' : 'key');
  const slot = (what, i) => $('binds').querySelector(`.bind[data-what="${what}"][data-i="${i}"]`);
  function tell(text, bad) { $('binds-note').textContent = text; $('binds-note').classList.toggle('bad', !!bad); }
  const idle = () => (dev === 'pad' && !TV.Pad.seen ? 'Connect a controller and press a button on it to change these.' : TV.Pad.on ? `${TV.Glyphs.nameOf('pad', 0)} to change one, ${TV.Glyphs.nameOf('pad', 2)} to clear it.` : `${TV.Touch.on ? 'Tap' : 'Click'} a ${thing()}, then press the new one.`);

  // ---------- The list ----------
  function bind(what, i, code, none) {
    const b = make('button', { type: 'button', className: 'bind', disabled: dev === 'pad' && !TV.Pad.seen }), box = make('span', { className: 'cell' }, b);
    b.dataset.what = what; b.dataset.i = i;
    b.setAttribute('aria-label', `${title(what)}, ${i ? 'second' : 'first'}: ${code === null ? 'none' : TV.Glyphs.nameOf(dev, code)}`);
    if (code !== null) {
      b.append(TV.Glyphs.el(dev, code));
      const x = make('button', { type: 'button', className: 'wipe', tabIndex: -1, disabled: b.disabled }); x.setAttribute('aria-label', `Clear ${title(what)}`); x.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"/></svg>';
      x.addEventListener('click', () => wipe(b)); box.append(x);
    } else b.append(make('i', { textContent: none && !i ? 'Not set' : 'None', className: none && !i ? 'bad' : '' }));
    if (wait && wait.what === what && wait.i === i) { b.classList.add('waiting'); b.replaceChildren(make('i', { textContent: `Press a ${thing()}` })); }
    b.addEventListener('click', () => listen(what, i));
    return box;
  }
  const row = (name, ...cells) => make('div', { className: 'bind-row' }, make('b', { textContent: name }), ...cells);
  const fixed = (name, how, code) => row(name, make('span', { className: 'cell fixed' }, TV.Glyphs.el(how, code)));
  function paint() {
    if (!$('controls').open) return;
    const at = document.activeElement && document.activeElement.closest('.bind'), was = at && [at.dataset.what, at.dataset.i];
    for (const d in TABS) $(TABS[d]).setAttribute('aria-pressed', d === dev);
    $('binds-reset').disabled = !K.changed(dev);
    const groups = {};
    for (const what in K.LIST) {
      if (!K.has(dev, what)) continue;
      const two = K.slots(dev, what), none = two.every((c) => c === null);
      (groups[K.LIST[what].in] = groups[K.LIST[what].in] || []).push(row(title(what), ...two.map((c, i) => bind(what, i, c, none))));
    }
    if (dev === 'pad') { groups.Move.unshift(fixed('Run', 'stick', 'left')); groups.Fight.unshift(fixed('Look around', 'stick', 'right')); }
    groups.Match.push(fixed('Pause', dev, K.PAUSE[dev]));
    $('binds').replaceChildren(...Object.entries(groups).map(([name, rows]) => make('section', {}, make('h3', { textContent: name }), ...rows)));
    if (was) { const b = slot(...was); if (b) b.focus({ preventScroll: true }); }
  }
  function turn(to) { stop(); dev = to; paint(); tell(idle()); }

  // ---------- Waiting for the new one ----------
  function listen(what, i) {
    wait = { what, i }; paint(); slot(what, i).focus({ preventScroll: true });
    tell(`Press a ${dev === 'pad' ? 'button' : 'key or mouse button, or scroll,'} for ${title(what)}. ${TV.Glyphs.nameOf(dev, K.PAUSE[dev])} cancels.`);
  }
  function stop() { if (!wait) return; wait = null; paint(); tell(idle()); }
  // Something was pressed on from: 'key' or 'pad'
  function hear(from, code) {
    if (!wait) return;
    const { what, i } = wait;
    if (from !== dev || code === K.PAUSE[dev]) { stop(); return; }
    if (!K.known(dev, code)) { tell(`The browser needs ${K.nameOf(code)} for itself. Press another key.`, true); return; }
    if (!K.fits(what, code)) { tell(`${title(what)} has to be held down, and scrolling can't be. Press something else.`, true); return; }
    wait = null;
    const other = K.set(dev, what, i, code), name = TV.Glyphs.nameOf(dev, code); // paints again
    paint();
    tell(!other ? `${title(what)}: ${name}` : other.left.length ? `${name} is now ${title(what)}. ${title(other.from)}: ${other.left.map((c) => TV.Glyphs.nameOf(dev, c)).join(', ')}` : `${name} was ${title(other.from)}, which has no ${thing()} now.`, other && !other.left.length);
  }
  function wipe(b) {
    const { what, i } = b.dataset;
    if (K.slots(dev, what)[i] === null) return;
    stop(); K.wipe(dev, what, Number(i));
    const none = !K.of(dev, what).length;
    tell(none ? `${title(what)} has no ${thing()} now.` : `Cleared. ${title(what)}: ${TV.Glyphs.nameOf(dev, K.of(dev, what)[0])}`, none);
  }

  function open() {
    dev = TV.Pad.on || TV.Touch.on ? 'pad' : 'key'; wait = null;
    $('controls').showModal(); paint(); tell(idle());
    if (TV.Pad.on) $('binds').querySelector('.bind:not(:disabled)').focus({ preventScroll: true }); // not on what puts everything back
    $('controls').scrollTop = 0;
  }

  // Everything in the help and elsewhere that names a button: data-key="jump" for keys, data-pad-key="jump" for a controller
  function label() {
    for (const [name, d] of [['key', 'key'], ['padKey', 'pad']]) {
      for (const e of document.querySelectorAll(d === 'key' ? '[data-key]' : '[data-pad-key]')) {
        const what = e.dataset[name];
        if (what === 'pause' || /^stick/.test(what)) { e.replaceChildren(what === 'pause' ? TV.Glyphs.el(d, K.PAUSE[d]) : TV.Glyphs.el('stick', what.slice(6))); continue; }
        let l = d === 'pad' ? K.of('pad', what) : K.shown(what);
        if (e.hasAttribute('data-one') || ['fwd', 'back', 'left', 'right'].includes(what)) l = l.slice(0, 1); // the arrow keys go without saying
        e.replaceChildren(...(l.length ? l : [null]).map((c) => TV.Glyphs.el(d, c)));
      }
    }
  }

  function init() {
    for (const d in TABS) $(TABS[d]).addEventListener('click', () => turn(d));
    $('binds-reset').addEventListener('click', () => { stop(); K.reset(dev); paint(); tell(dev === 'pad' ? 'The controller is back to how it was at first.' : 'Keyboard and mouse are back to how they were at first.'); });
    const box = $('controls');
    box.addEventListener('close', () => { wait = null; });
    box.addEventListener('cancel', (e) => { if (wait) { e.preventDefault(); stop(); } });
    box.addEventListener('keydown', (e) => { const b = e.target.closest('.bind'); if (b && !wait && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); wipe(b); } });

    // While it waits, nothing else gets to see what is pressed, and letting go of it does nothing either. A left click anywhere else means
    // they have changed their mind: it would be too easy to give away the trigger that way
    let key = '', button = -1, gone = -1e4; // what was pressed and is still down, and when that mouse button came up
    const eat = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
    addEventListener('keydown', (e) => { if (e.isTrusted && key === e.code && e.repeat) eat(e); else if (wait && e.isTrusted) { eat(e); if (!e.repeat) { key = e.code; hear('key', K.norm(e.code || 'Unidentified')); } } }, true);
    addEventListener('keyup', (e) => { if (e.isTrusted && key && e.code === key) { eat(e); key = ''; } }, true);
    addEventListener('mousedown', (e) => { button = -1; gone = -1e4; if (wait && !e.button && !e.target.closest('.waiting')) { const b = e.target.closest('.bind:not(:disabled)'); stop(); if (b) { eat(e); button = 0; listen(b.dataset.what, Number(b.dataset.i)); } } else if (wait && e.isTrusted) { eat(e); button = e.button; hear('key', `Mouse${e.button}`); } }, true);
    addEventListener('mouseup', (e) => { if (e.button === button) { eat(e); button = -1; gone = performance.now(); } }, true);
    for (const type of ['click', 'auxclick', 'contextmenu']) addEventListener(type, (e) => { if (e.isTrusted && (button >= 0 || performance.now() - gone < 60)) eat(e); }, true);
    addEventListener('wheel', (e) => { if (wait && Math.abs(e.deltaY) >= 1) { eat(e); hear('key', e.deltaY < 0 ? 'WheelUp' : 'WheelDown'); } }, { capture: true, passive: false });

    TV.on('keys', () => { label(); paint(); });
    TV.on('pad', () => { if (wait && dev === 'pad' && !TV.Pad.seen) stop(); label(); paint(); if (!wait && box.open) tell(idle()); });
    label();
  }

  TV.Controls = { init, open, hear, wipe, get waiting() { return !!wait; } };
})();

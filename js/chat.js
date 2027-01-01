// Typing to the others in an online match and in the lobby of a private one. Its looks are in css/chat.css.
// Everyone's browser cleans what it sends and, as nobody can be trusted to, also what it hears: curse words, links and long numbers.
(() => {
  const $ = (id) => document.getElementById(id);
  const MAX = 120, KEEP = 40, SHOWN = TV.Touch.on ? 3 : 6, STAY = 9, BURST = 5, WITHIN = 8; // letters in a line, lines kept, lines seen in a fight and for how many seconds, and no more than so many lines from one player in so many seconds
  let game, box, log, form, line, open = false, where = '', match = null, lines = [], met = false;
  let sent = new Map(); // when each player last said something

  // ---------- Cleaning ----------
  // Scrambled, so nobody reading the code has to read them. part: covered wherever they are in a word. whole: only as a word, one of it or more. fine: words that only look like one
  const list = (s) => atob(s).split(' ');
  const PART = list('ZnVjayBwaHVjayBmY2sgc2hpdCBiaXRjaCBjdW50IG5pZ2dlciBuaWdnYSBmYWdnb3QgbW90aGVyZiBhc3Nob2xlIGR1bWJhc3MgamFja2FzcyBhcnNlaG9sZSBkaWNraGVhZCBjb2Nrc3VjayBwdXNzeSBwdXNzaWVzIHdob3JlIHNsdXQgYmFzdGFyZCByZXRhcmQgcG9ybiBkaWxkbyBwZW5pcyB2YWdpbmEgYmxvd2pvYiBjdW1taW5nIGNhcmFsaG8gYnVjZXRhIHBlbmRlam8gbWllcmRh'), WHOLE = list('YXNzIGFzc2VzIGFyc2UgZnVrIGZ1a2luZyBjb2NrIGRpY2sgcHJpY2sgdGl0IHRpdHRpZXMgY3VtIHR3YXQgd2FuayB3YW5rZXIgd2Fua2luZyByYXBlIHJhcGVkIHJhcGluZyByYXBpc3QgZmFnIGtpa2Ugc3BpYyBjaGluayBjb29uIGR5a2UgdHJhbm55IHBha2kga3lzIGJ0Y2ggcHV0YSBwdXRvIHBvcnJhIG1lcmRh'), FINE = /^(snigg|scunthorpe|retardant|shiitake|shitake)/;
  // However often a letter is repeated, but never fewer times than in the word itself
  const loose = (w) => w.replace(/(.)\1*/g, (run, c) => `${c}{${run.length},}`);
  const BAD = new RegExp(`${PART.map(loose).join('|')}|^(?:${WHOLE.map(loose).join('|')})s?$`);
  const LOOKS = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '|': 'i' };
  function bare(word) {
    const w = word.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '');
    if (!/\p{L}/u.test(w)) return ''; // only digits and signs
    return w.replace(/[!.?,]+$/, '').replace(/[0134578@$!|]/g, (c) => LOOKS[c] || c).replace(/[^\p{L}]/gu, '');
  }
  const bad = (word) => { const b = bare(word); return !!b && !FINE.test(b) && BAD.test(b); };
  const LINK = /(?:https?:\/\/|www\.)\S+|\S+@\S+\.\S+|\S+\.(?:com|net|org|io|tv|xyz|ru|link|ly)(?![\p{L}\p{N}])\S*|\S+\.gg\/\S*/giu;

  function clean(text) {
    if (typeof text !== 'string') return '';
    const s = text.slice(0, 400).normalize('NFC').replace(/\p{Cf}/gu, '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim().slice(0, MAX)
      .replace(LINK, '[link]').replace(/\+?\d(?:[ ().-]?\d){6,}/g, '[number]');
    const words = s.split(' ');
    for (let i = 0; i < words.length; i++) {
      if (bad(words[i])) { words[i] = '****'; continue; }
      let n = i; // l i k e  t h i s
      while (n < words.length && [...words[n]].length === 1) n++;
      for (let from = i; n - from > 2; from++) if (bad(words.slice(from, n).join(''))) { words.splice(from, n - from, '****'); break; }
    }
    return words.join(' ');
  }

  // ---------- Lines ----------
  const now = () => performance.now() / 1000;
  function tooMany(id) {
    const l = (sent.get(id) || []).filter((t) => now() - t < WITHIN);
    sent.set(id, l);
    if (l.length >= BURST) return true;
    l.push(now());
    return false;
  }
  function put(who, text, tone) {
    const li = document.createElement('li');
    li.className = tone;
    if (who) { const b = document.createElement('b'); b.textContent = `${who}: `; li.append(b); }
    li.append(text);
    const down = log.scrollHeight - log.scrollTop - log.clientHeight < 30;
    log.append(li); lines.push({ li, t: now() });
    while (lines.length > KEEP) lines.shift().li.remove();
    if (down || tone === 'me') log.scrollTop = log.scrollHeight;
  }
  const note = (text) => put('', text, 'hint');
  function of(m) { // another match is another conversation
    if (m === match) return;
    match = m; lines = []; sent = new Map(); met = false; log.replaceChildren(); line.value = '';
  }
  const others = (m) => [...m.people.values()].filter((p) => p.id !== m.meId && !p.ai);

  // Someone said something
  function hear(m, who, text) {
    if (!TV.settings.chat || who.ai || muted(m, who) || tooMany(who.id)) return;
    of(m);
    const t = clean(text);
    if (t) put(who.name, t, m.teams && !m.enemy(who) ? 'ally' : 'foe');
  }
  function send() {
    const t = clean(line.value);
    if (!t || !match) return;
    if (!others(match).length) { note('Nobody else is here yet'); return; }
    if (tooMany(match.meId)) { note('That was a lot at once. Wait a few seconds'); return; }
    line.value = '';
    match.room.event({ k: 'say', t });
    put(match.me.name, t, 'me');
  }

  // ---------- Not listening to someone ----------
  const muted = (m, p) => !!m.muted && m.muted.get(p.id) === p.name; // a place can go to somebody else
  function muteButton(m, p) {
    const b = document.createElement('button'), off = muted(m, p);
    b.type = 'button'; b.className = 'mute'; b.textContent = off ? 'Unmute' : 'Mute'; b.setAttribute('aria-label', `${b.textContent} ${p.name} in the chat`);
    b.addEventListener('click', () => {
      m.muted = m.muted || new Map();
      if (muted(m, p)) m.muted.delete(p.id); else m.muted.set(p.id, p.name);
      TV.emit('roster'); paintMutes();
    });
    return b;
  }
  // The list on the pause screen
  function paintMutes() {
    const m = game.match(), list = m.online && TV.settings.chat ? others(m) : [], ul = $('mutes');
    const at = ul.contains(document.activeElement) ? [...ul.querySelectorAll('button')].indexOf(document.activeElement) : -1;
    ul.replaceChildren(...list.map((p) => { const li = document.createElement('li'), s = document.createElement('span'); s.textContent = p.name; li.append(s, muteButton(m, p)); return li; }));
    $('mutes-title').hidden = ul.hidden = !list.length;
    if (at >= 0 && ul.children[at]) ul.children[at].querySelector('button').focus();
  }

  // ---------- On the screen ----------
  function start() {
    if (open || where !== 'play') return;
    open = true; box.classList.add('open');
    line.focus({ preventScroll: true });
    log.scrollTop = log.scrollHeight;
  }
  function stop() {
    if (!open) return;
    open = false; box.classList.remove('open'); line.value = '';
    line.blur();
    if (where === 'play') $('view').focus({ preventScroll: true });
    log.scrollTop = log.scrollHeight;
  }
  // Every frame. to: 'play' in a match, 'lobby' in the lobby of a private one, or ''. busy: something else needs the room
  function frame(m, to, busy) {
    if (!TV.settings.chat || !m.online || m.lost) to = '';
    if (to) of(m);
    if (to !== where) {
      if (open) stop();
      where = to; box.hidden = !to; box.className = to;
      if (to) { (to === 'lobby' ? document.querySelector('#online .frame') : document.body).append(box); log.scrollTop = log.scrollHeight; }
      line.placeholder = to === 'lobby' ? 'Say something' : TV.Touch.on ? 'Say something' : 'Enter sends it';
    }
    if (to !== 'play') return;
    box.classList.toggle('busy', !!busy && !open);
    if (!met && others(m).length) { met = true; if (TV.Touch.on) note('Tap the speech bubble to chat'); else if (!TV.Pad.on) note(`Press ${TV.Keys.say('chat')} to chat`); }
    const t = now();
    lines.forEach((l, i) => { const old = i < lines.length - SHOWN ? 'gone' : t - l.t > STAY ? 'old' : ''; if (old !== l.old) { l.old = old; for (const c of ['old', 'gone']) l.li.classList.toggle(c, c === old); } });
  }

  // game: what game.js lends us
  function init(g) {
    game = g; box = $('chat'); log = $('chat-log'); form = $('chat-form'); line = $('chat-line');
    line.maxLength = MAX;
    form.addEventListener('submit', (e) => { e.preventDefault(); const was = open; send(); if (was) stop(); });
    // What is typed here is not for the game
    for (const type of ['keydown', 'keyup']) line.addEventListener(type, (e) => {
      e.stopPropagation();
      if (!open || type === 'keyup') return;
      if (e.code === 'Escape') { e.preventDefault(); stop(); } else if (e.code === 'Tab') e.preventDefault();
    });
    line.addEventListener('blur', () => setTimeout(() => { if (open && document.activeElement !== line && !box.contains(document.activeElement)) stop(); }, 0));
    addEventListener('pointerdown', (e) => { if (open && TV.Touch.on && !box.contains(e.target)) stop(); }, true);
    TV.on('roster', () => { if (!$('pause').hidden) paintMutes(); });
  }

  TV.Chat = { init, frame, start, stop, hear, clean, muteButton, paintMutes, get open() { return open; }, get can() { return where === 'play'; } };
})();

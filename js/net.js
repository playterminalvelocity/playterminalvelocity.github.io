// Rooms for online play. One player's browser hosts; everyone else connects to it, and it passes
// messages on. So players only ever connect to the host, never to each other.
//   Private: the room's address is a random code that you give to your friends.
//   Public:  each mode has a short list of well-known addresses, one for computers and one for phones, so those never meet. Look down the list and join the
//            first room with space, or open a new one at the first free address.
// PeerJS makes the introductions through its free public service. Nothing loads until you go online.
// In public matches everything goes through a relay, so nobody learns a stranger's IP address. In private ones only if there is no direct way.
(() => {
  const LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
  const PRIVATE = 'terminal-velocity-room-', PUBLIC = `terminal-velocity-open12-${Math.round(TV.C.online.mapScale * 100)}-`; // only finds matches on the same maps
  const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no look-alikes
  const SIZE = 6, SLOTS = 12, FLOOD = 900; // most messages a second from one player
  const STATE_GAP = 24; // milliseconds between bundles of positions
  let loading = null, attempt = 0, lookT = 0;
  const pending = new Set(); // connections being set up, dropped if you cancel

  function library() {
    if (window.Peer) return Promise.resolve();
    if (!loading) {
      loading = new Promise((ok, fail) => {
        const s = document.createElement('script');
        s.src = LIB; s.onload = ok;
        s.onerror = () => { loading = null; s.remove(); fail(new Error('offline')); };
        document.head.append(s);
      });
    }
    return loading;
  }

  // A pass for the relay, good for some hours and used again until then. null: there is none
  const AGAIN = 2 * 3600e3, LOCAL = location.protocol === 'file:'; // a copy of the game on a disk gets none
  let ticket = null, asking = null;
  function pass() {
    const url = TV.C.online.relay;
    if (!url || LOCAL) return Promise.resolve(null);
    if (ticket && Date.now() - ticket.at < AGAIN) return Promise.resolve(ticket.servers);
    if (!asking) {
      const stop = new AbortController(), t = setTimeout(() => stop.abort(), 7000);
      asking = fetch(url, { method: 'POST', signal: stop.signal }).then((r) => (r.ok ? r.json() : null)).then((m) => {
        if (!m || !Array.isArray(m.iceServers) || !m.iceServers.length) return null;
        ticket = { at: Date.now(), servers: m.iceServers };
        return ticket.servers;
      }).catch(() => null).finally(() => { clearTimeout(t); asking = null; });
    }
    return asking;
  }
  // How a browser may connect. Without a pass a private match goes directly, as PeerJS does by itself; a public one doesn't start
  async function ways(pub) {
    const iceServers = await pass();
    if (pub && TV.C.online.relay && !iceServers) throw { type: LOCAL ? 'copy' : 'relay' };
    return iceServers && { iceServers, iceTransportPolicy: pub ? 'relay' : 'all' };
  }

  const newCode = () => [...crypto.getRandomValues(new Uint32Array(SIZE))].map((n) => LETTERS[n % LETTERS.length]).join('');
  const cleanCode = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, SIZE);

  // Wraps a connection. Messages can overtake each other on the wire, which keeps position
  // updates fresh; anything sent with `event` is numbered and handed over in order.
  class Link {
    constructor(conn) {
      this.conn = conn; this.closed = false;
      this.out = 0; this.want = 0; this.held = new Map(); this.count = 0; this.since = 0;
      this.onMessage = () => {}; this.onClose = () => {};
      conn.on('data', (m) => this.receive(m));
      conn.on('close', () => this.close());
      conn.on('error', () => this.close());
    }
    send(m) { if (!this.closed && this.conn.open) { try { this.conn.send(m); } catch (e) { /* closing */ } } }
    event(m) { this.send({ ...m, e: this.out++ }); }
    receive(m) {
      if (this.closed || !m || typeof m !== 'object' || Array.isArray(m)) return;
      const now = performance.now();
      if (now - this.since > 1000) { this.since = now; this.count = 0; }
      if (++this.count > FLOOD) { this.close(); return; }
      if (!Number.isInteger(m.e)) { this.onMessage(m, false); return; }
      if (m.e < this.want || m.e > this.want + 500) return;
      this.held.set(m.e, m);
      while (!this.closed && this.held.has(this.want)) {
        const next = this.held.get(this.want);
        this.held.delete(this.want++);
        this.onMessage(next, true);
      }
    }
    close() {
      if (this.closed) return;
      this.closed = true;
      setTimeout(() => this.conn.close(), 200); // let a last message out
      this.onClose();
    }
  }

  // What players may say to each other through the host. Everything else stops at the host.
  const RELAY = new Set(['shot', 'reflect', 'hit', 'ow', 'clash', 'parried', 'died', 'st', 'say', 'kr']);

  // The match sets: admit(hello) -> { no } or { you, welcome }, onJoin(id), onMessage(from, message), onLeave(id), onClose()
  class Room {
    constructor(host, peer = null) {
      this.host = host; this.peer = peer; this.me = host ? 0 : -1; this.closed = false;
      this.links = new Map(); // host: every guest by number. guest: only the host, as 0
      this.fresh = new Map(); this.flushed = 0; this.knocking = 0;
      this.admit = () => ({ no: 'closed' });
      this.onJoin = this.onLeave = this.onClose = () => {};
      this.early = []; // whatever arrives before the match is ready to listen
      this.onMessage = (from, m) => { if (this.early.length < 200) this.early.push([from, m]); };
    }

    // Host: someone connected. They introduce themselves before anything else.
    accept(conn) {
      if (this.closed || this.knocking > 12) { conn.close(); return; }
      this.knocking++;
      const link = new Link(conn);
      let id = -1, waiting = true;
      const settled = () => { if (waiting) { waiting = false; this.knocking--; } };
      const t = setTimeout(() => { if (id < 0) link.close(); }, 8000);
      link.onClose = () => {
        clearTimeout(t); settled();
        if (id >= 0 && this.links.get(id) === link) { this.links.delete(id); this.fresh.delete(id); if (!this.closed) this.onLeave(id); }
      };
      link.onMessage = (m, ordered) => {
        if (id >= 0) { this.route(id, m, ordered); return; }
        if (m.k !== 'hi') { link.close(); return; }
        clearTimeout(t); settled();
        const answer = this.admit(m);
        if (answer.no) { link.event({ k: 'no', why: answer.no }); setTimeout(() => link.close(), 400); link.onMessage = () => {}; return; }
        id = answer.you;
        this.links.set(id, link);
        link.event({ k: 'welcome', you: id, ...answer.welcome });
        this.onJoin(id);
      };
    }

    route(from, m, ordered) {
      if (m.k === 's') { this.fresh.set(from, m.d); this.onMessage(from, m); this.flush(); return; }
      const to = Number.isInteger(m.to) ? m.to : null;
      if (RELAY.has(m.k) && to !== 0) {
        const pass = { ...m, from };
        delete pass.e;
        for (const [id, link] of this.links) if (id !== from && (to === null || to === id)) { if (ordered) link.event(pass); else link.send(pass); }
      }
      if (to === null || to === 0) this.onMessage(from, m);
    }

    // Guest: use the connection to the host
    use(link, me) {
      this.me = me; this.links.set(0, link);
      link.onClose = () => { this.links.delete(0); if (!this.closed) { this.close(); this.onClose(); } };
      link.onMessage = (m) => {
        if (m.k === 'ss') { if (Array.isArray(m.l)) for (const q of m.l.slice(0, 8)) if (Array.isArray(q)) this.onMessage(q[0], { k: 's', d: q[1] }); return; }
        this.onMessage(Number.isInteger(m.from) ? m.from : 0, m);
      };
    }

    // to: one player's number, or leave it out for everyone
    event(m, to) { this.each(m, to, 'event'); }
    send(m, to) { this.each(m, to, 'send'); }
    each(m, to, how) {
      if (!this.host) { const l = this.links.get(0); if (l) l[how](to === undefined ? m : { ...m, to }); return; }
      for (const [id, link] of this.links) if (to === undefined || to === id) link[how]({ ...m, from: 0 });
    }

    // Positions. The host bundles everyone's into one message each, which saves a lot of traffic.
    state(d) {
      if (!this.host) { this.send({ k: 's', d }); return; }
      this.fresh.set(0, d);
      this.flush();
    }
    flush() {
      const now = performance.now();
      if (now - this.flushed < STATE_GAP || !this.fresh.size) return;
      this.flushed = now;
      const all = [...this.fresh];
      this.fresh.clear();
      for (const [id, link] of this.links) {
        const l = all.filter((q) => q[0] !== id);
        if (l.length) link.send({ k: 'ss', l });
      }
    }

    drop(id) { const l = this.links.get(id); if (l) l.close(); }

    close() {
      if (this.closed) return;
      this.closed = true;
      for (const l of [...this.links.values()]) l.close();
      if (this.peer) { const p = this.peer; setTimeout(() => p.destroy(), 500); }
    }
  }

  // ---------- Finding each other ----------
  const REASONS = {
    'peer-unavailable': 'No match with that code. Check the code, and that your friend still has the match open.',
    'browser-incompatible': 'This browser can\'t make direct connections. Try Chrome, Edge or Firefox.',
    offline: 'Couldn\'t reach the connection service. Check your internet connection and try again.',
    network: 'Couldn\'t reach the connection service. Check your internet connection and try again.',
    'server-error': 'The connection service isn\'t answering. Try again in a minute.',
    full: 'That match is full.',
    version: 'You and the host have different versions of the game. Use the same copy and try again.',
    closed: 'That match has ended.',
    relay: 'The relay that hides your IP address isn\'t answering. Try again in a minute, or start a private match.',
    copy: 'Public matches only work on the website. In this copy you can play private ones.',
  };
  const explain = (err) => REASONS[err && (err.type || err.message || err)] || 'The connection failed. Try again, or try from a different network.';

  function cancel() {
    attempt++;
    clearTimeout(lookT);
    for (const p of pending) p.destroy();
    pending.clear();
  }

  // Resolves once the connection service has given us this address (or any, without one). config: see ways()
  function open(id, config) {
    return new Promise((ok, fail) => {
      const p = new window.Peer(id, config ? { config } : {});
      pending.add(p);
      const t = setTimeout(() => stop({ type: 'server-error' }), 15000);
      const stop = (err) => { clearTimeout(t); pending.delete(p); fail(err); p.destroy(); }; // destroying it reports 'close', so say why first
      p.on('open', () => { clearTimeout(t); ok(p); });
      p.on('error', (err) => { if (!p.settled) stop(err); });
      p.on('close', () => { clearTimeout(t); fail({ type: 'closed' }); });
    }).then((p) => { p.settled = true; return p; });
  }

  // Connect to a host and introduce ourselves. Resolves to { room, welcome }, or fails with the reason.
  function knock(p, id, hello, wait = 12000) {
    return new Promise((ok, fail) => {
      const conn = p.connect(id, { reliable: false, serialization: 'json' });
      const done = (f, v) => { clearTimeout(t); p.off('error', missing); f(v); };
      const missing = (err) => { if (!err || err.type !== 'peer-unavailable' || String(err.message || '').endsWith(id)) done(fail, err); };
      const t = setTimeout(() => { conn.close(); done(fail, { type: 'timeout' }); }, wait);
      p.on('error', missing);
      const link = new Link(conn);
      conn.on('open', () => link.event({ k: 'hi', ...hello }));
      link.onClose = () => done(fail, 'closed');
      link.onMessage = (m) => {
        if (m.k !== 'welcome') { link.onClose = () => {}; link.close(); done(fail, m.k === 'no' ? m.why : null); return; }
        const room = new Room(false, p);
        room.use(link, m.you);
        done(ok, { room, welcome: m });
      };
    });
  }

  function hosting(p, pub) {
    const room = new Room(true, p);
    const t = setInterval(async () => { // a pass runs out while you host, and whoever comes next needs a good one
      if (room.closed || p.destroyed) { clearInterval(t); return; }
      const config = await ways(pub).catch(() => null);
      if (config) p.options.config = config;
    }, 10 * 60e3);
    pending.delete(p);
    p.on('connection', (conn) => conn.on('open', () => room.accept(conn)));
    p.on('disconnected', () => { if (!room.closed && !p.destroyed) setTimeout(() => { if (!room.closed && !p.destroyed && p.disconnected) p.reconnect(); }, 2000); });
    return room;
  }

  // on: { code(code), room(room, welcome), fail(text) }. welcome is null when we are the host.
  async function host(on) {
    cancel();
    const mine = attempt;
    try {
      await library();
      const config = await ways(false);
      for (let i = 0; i < 4 && mine === attempt; i++) {
        const code = newCode();
        try {
          const p = await open(PRIVATE + code, config);
          if (mine !== attempt) { p.destroy(); return; }
          on.room(hosting(p, false), null, code);
          return;
        } catch (e) { if (!e || e.type !== 'unavailable-id') throw e; } // taken: roll another
      }
    } catch (e) { if (mine === attempt) { cancel(); on.fail(explain(e)); } }
  }

  async function join(code, hello, on) {
    cancel();
    const mine = attempt;
    try {
      await library();
      const config = await ways(false);
      if (mine !== attempt) return;
      const p = await open(undefined, config);
      const { room, welcome } = await knock(p, PRIVATE + cleanCode(code), hello, 15000);
      if (mine !== attempt) { room.close(); return; }
      pending.delete(p);
      on.room(room, welcome);
    } catch (e) { if (mine === attempt) { cancel(); on.fail(explain(e)); } }
  }

  // Public match in this mode: join one with space, or open one and wait
  // on.settled, if given: true once the match we opened no longer wants to move
  async function search(mode, hello, on) {
    cancel();
    const mine = attempt, at = (n) => `${PUBLIC}${hello.ph ? 'pocket-' : ''}${hello.comp ? 'ranked-' : ''}${mode}-${n}`, settled = () => !!on.settled && on.settled();
    try {
      await library();
      const config = await ways(true);
      if (mine !== attempt) return;
      let guest = null;
      for (let n = 1; n <= SLOTS; n++) {
        let p = null;
        try { p = await open(at(n), config); } catch (e) { if (mine !== attempt) return; if (!e || e.type !== 'unavailable-id') throw e; }
        if (mine !== attempt) { if (p) p.destroy(); return; }
        if (p) {
          if (guest) { pending.delete(guest); guest.destroy(); }
          const room = hosting(p, true);
          on.room(room, null);
          lookLower(n, room);
          return;
        }
        try { // someone is hosting here
          if (!guest) guest = await open(undefined, config);
          const { room, welcome } = await knock(guest, at(n), hello);
          if (mine !== attempt) { room.close(); return; }
          pending.delete(guest);
          on.room(room, welcome);
          return;
        } catch (e) { if (mine !== attempt) return; } // full, or gone: try the next
      }
      cancel();
      on.fail('Every public match is full right now. Try again in a minute, or start a private one.');
    } catch (e) { if (mine === attempt) { cancel(); on.fail(explain(e)); } }

    // Two people can end up waiting alone in different rooms. The one further down the list moves up.
    function lookLower(n, room) {
      if (n < 2) return;
      lookT = setTimeout(async () => {
        if (mine !== attempt || room.closed || settled()) return;
        for (let m = 1; m < n && !room.links.size && !settled(); m++) {
          let p = null;
          try {
            p = await open(undefined, await ways(true));
            const found = await knock(p, at(m), hello);
            if (mine !== attempt || room.closed || room.links.size || room.knocking || settled()) { found.room.close(); if (mine !== attempt) return; continue; }
            pending.delete(p);
            on.room(found.room, found.welcome);
            room.close();
            return;
          } catch (e) { if (p) { pending.delete(p); p.destroy(); } if (mine !== attempt) return; }
        }
        lookLower(n, room);
      }, 7000 + Math.random() * 5000);
    }
  }

  TV.Net = { host, join, search, cancel, cleanCode, SIZE, Link, Room };
})();

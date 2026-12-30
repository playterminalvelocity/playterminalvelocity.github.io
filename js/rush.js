// What goes by outside when a map is on the move. Nothing you can touch moves: the trains of Express stand still, and the land goes
// past them instead. It comes in pieces 160 m long, in the order of PLAN, over and over: woods, fields, a town, a river, a tunnel.
// A map asks for it with `rush` in its mood, in metres a second. How far along it is goes by the clock of the computer, so everybody
// in a match is in the tunnel at about the same time.
(() => {
  const PI = Math.PI, L = 160, BED = -4.6, DEEP = -46, WALL = 43, SPRING = 8, TOP = 29; // the bed of the track, the river, and how wide and high the tunnel is
  const PLAN = ['pine', 'farm', 'pine2', 'town', 'halt', 'town2', 'farm', 'pine', 'river', 'river', 'river', 'pine2', 'pine', 'farm', 'in', 'tube', 'tube', 'out', 'pine', 'farm', 'pine2', 'pine', 'town2', 'farm'];
  const LONG = PLAN.length * L, MEET = 11 * L, DARK = [PLAN.indexOf('in') * L, PLAN.indexOf('out') * L + L]; // MEET: where another train comes the other way
  const TUNNEL = [0.016, 0.011, 0.009];
  let T, H, mats, scene, all = null, slots = {}, other, lit, hor = [0, 0, 0], speed = 0, run = 0, day = 1, roof = 1, look = 0, near = 0, under = false, skip = 0; // skip: how far from the clock, for looking at a certain place
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const wrap = (v, n) => ((v % n) + n) % n, soft = (t) => { const k = TV.clamp(t, 0, 1); return k * k * (3 - 2 * k); };

  // Grass and gravel, or the wall of the tunnel, smeared along the way it goes. No sharp detail: at this speed it would only flicker
  const FRAG = `varying vec2 p; varying vec3 w; varying float far; uniform vec3 hor, haze; uniform vec2 fog; uniform float day, lamp, wall;
    float h(vec2 v){ return fract(sin(dot(v, vec2(127.1,311.7))) * 43758.5453); }
    float n(vec2 v){ vec2 i=floor(v), f=fract(v); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
    void main(){
      float s = n(vec2(p.x * .07, p.y * 2.3)) * .6 + n(vec2(p.x * .16 + 9., p.y * 6.)) * .4, q = n(p * .045 + 3.);
      vec3 c;
      if (wall > .5) c = vec3(.05,.045,.043) * (.55 + s * .8) * .5;
      else {
        float z = abs(p.y), bed = smoothstep(41., 37., z);
        c = mix(vec3(.036,.046,.043) * (.6 + q * .9), vec3(.058,.058,.066), bed) * (.5 + s);
        float under = max(smoothstep(11.5, 8.5, z), smoothstep(10.8, 8., abs(z - 25.))) * smoothstep(96., 90., abs(w.x)); // it is dark under a train
        c *= (1. - under * .8) * day;
        float side = w.x * sign(w.z), away = min(abs(z - 38.), abs(z - 12.5)); // what falls from the windows of the coaches
        c += (vec3(1.,.45,.15) * exp(-pow((side - 15.6) / 9., 4.)) + vec3(.35,.45,.7) * exp(-pow((abs(side) - 78.5) / 9., 4.)) * .5) * .2 * exp(-away * away / 7.) * (.5 + s);
      }
      float a = mod(p.x, 20.); a = min(a, 20. - a); float e = wall > .5 ? p.y - 9. : abs(abs(p.y) - 42.) + 9.;
      c += vec3(1.,.47,.17) * lamp * .34 * exp(-(a * a + e * e) / 62.) * (.6 + s * .6);
      gl_FragColor = vec4(mix(c, haze, smoothstep(fog.x, fog.y, far)), 1.);
      #include <colorspace_fragment>
    }`;
  const paint = (lamp, wall) => new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { hor: lit.hor, haze: lit.haze, fog: lit.fog, day: lit.day, lamp: { value: lamp }, wall: { value: wall } }, fragmentShader: FRAG,
    vertexShader: 'attribute vec2 at; varying vec2 p; varying vec3 w; varying float far; void main(){ p = at; vec4 a = modelMatrix * vec4(position,1.); w = a.xyz; vec4 m = viewMatrix * a; far = -m.z; gl_Position = projectionMatrix * m; }' });
  function sheet(pos, at, mat) {
    const g = new T.BufferGeometry(), i = []; for (let k = 0; k < pos.length / 3; k += 4) i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('at', new T.Float32BufferAttribute(at, 2)); g.setIndex(i);
    return new T.Mesh(g, mat);
  }
  const ARCH = [[WALL, BED], [WALL, SPRING], ...Array.from({ length: 13 }, (_, i) => { const a = (i + 1) / 14 * PI; return [Math.cos(a) * WALL, SPRING + Math.sin(a) * (TOP - SPRING)]; }), [-WALL, SPRING], [-WALL, BED]];

  // One piece of land. d and p put things in it, as in draft.js
  function piece(kind, seed) {
    const g = new T.Group(), boxes = new Map(), round = [], R = TV.Draft.dice(seed), into = (list, x, top, z, w, h, l, m, o) => { if (!list.has(m)) list.set(m, []); list.get(m).push({ x, y: top - h / 2, z, w, h, d: l, ...o }); };
    const d = (x, top, z, w, h, l, m, o = {}) => into(boxes, x, top, z, w, h, l, m, o), p = (k, x, y, z, o) => round.push({ kind: k, x, y, z, ...o });
    const pole = (x, z, h, bulb) => { d(x, BED + h, z, 0.22, h, 0.22, 'dark'); if (bulb) { d(x, BED + h, z - Math.sign(z) * 1, 0.16, 0.12, 2.2, 'dark'); d(x, BED + h - 0.14, z - Math.sign(z) * 1.9, 0.5, 0.1, 0.9, bulb); } };
    const pines = (count, from, to) => { for (let i = 0; i < count; i++) for (const s of [-1, 1]) { const x = (i + R()) / count * L - L / 2, z = s * (from + R() * R() * (to - from)), h = 9 + R() * 11; p('tube', x, BED + h * 0.14, z, { r: 0.35, r1: 0.25, h: h * 0.3, n: 4, open: true, mat: 'rubber' }); for (let j = 0; j < 5; j++) p('tube', x + (R() - 0.5) * 0.3, BED + h * (0.24 + j * 0.165), z + (R() - 0.5) * 0.3, { r: h * (0.165 - j * 0.029) * (0.8 + R() * 0.4), r1: h * 0.012 * (4 - j), h: h * 0.2, n: 7, ry: R() * 3, rx: (R() - 0.5) * 0.16, rz: (R() - 0.5) * 0.16, mat: 'pine' }); } };
    const bank = (e) => { for (let i = 0; i < 70; i++) { const y = R(), z = -175 + (i % 35) * 10 + R() * 8, s = 13 + R() * 13; d(e * (L / 2 + 5 + (i < 35 ? y * 4 : 5 + R() * 6)), i < 35 ? BED - 0.4 - y * 2.5 : BED - 8 - y * 22, z, s, 18 + R() * 20, s, 'rock', { ry: R() * 3 }); } };
    const gantry = (x) => { for (const s of [-1, 1]) { d(x, 27.6, s * 41, 0.7, 32.2, 0.7, 'dark'); d(x, 26.6, s * 37, 0.4, 0.4, 9, 'dark', { rx: s * -0.6 }); } d(x, 28.4, 0, 0.8, 1, 83, 'dark'); for (const z of [-25, 0, 25]) { d(x, 27.6, z, 0.5, 2.4, 1.1, 'rubber'); d(x - 0.28, 27.3, z, 0.06, 0.5, 0.5, 'red'); } };
    const rails = () => { for (const z of [-44.6, -47.4]) d(0, BED + 0.24, z, L, 0.2, 0.16, 'steel'); };
    const floor = (lamp) => { const y = BED, S = 260, x = L / 2; g.add(sheet([-x, y, -S, -x, y, S, x, y, S, x, y, -S], [-x, -S, -x, S, x, S, x, -S], lamp ? all.glow : all.land)); };
    const town = (far) => { // in two sizes, so that the windows of the near houses are not those of dolls
      const list = [], S = 1.7; for (let i = 0; i < 26; i++) for (const s of [-1, 1]) { const x = (i + R()) / 26 * L - L / 2, z = s * (far + 6 + R() * 74), w = 9 + R() * 12, h = (Math.abs(z) > 90 ? 14 : 7) + R() * R() * 26, l = 9 + R() * 12; list.push({ x: x / S, y: (BED + h / 2) / S, z: z / S, w: w / S, h: h / S, d: l / S }); d(x, BED + h + 0.5, z, w + 0.5, 0.6, l + 0.5, 'rubber'); if (R() < 0.3) d(x, BED + h + 4, z, 0.2, 4, 0.2, 'dark'); }
      const m = H.merge(list, mats.homes, true); m.scale.setScalar(S); g.add(m); for (let x = -60; x <= 60; x += 40) for (const s of [-1, 1]) pole(x, s * 51, 11, 'amber');
    };
    if (kind !== 'river') floor(['in', 'tube', 'out'].includes(kind));
    if (kind === 'pine' || kind === 'pine2') { pines(74, 53, 130); gantry(kind === 'pine' ? 20 : -40); rails(); for (let x = -60; x <= 60; x += 40) pole(x, 50, 8); }
    if (kind === 'farm') {
      rails(); pines(9, 70, 150); for (let x = -75; x < 80; x += 10) for (const s of [-1, 1]) { d(x, BED + 1.4, s * 51, 0.16, 1.4, 0.16, 'wood'); d(x, BED + 1.2, s * 51, 10, 0.1, 0.06, 'wood'); }
      for (const [x, s] of [[-40, 1], [40, 1]]) { const z = s * 78, h = 30; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) d(x + a * 1.9, BED + h, z + b * 1.9, 0.24, h, 0.24, 'dark', { rz: a * 0.1, rx: b * -0.1 }); for (const y of [16, 22, 28]) { d(x, BED + y, z, 0.3, 0.3, 15 - (y - 16) * 0.5, 'dark'); d(x, BED + y - 6, z, 4, 0.16, 4, 'dark'); } d(x, BED + h + 0.6, z, 0.5, 0.5, 0.5, 'red'); }
      d(10, BED + 6, -84, 14, 6, 9, 'wood'); d(10, BED + 9.6, -86.2, 15, 0.4, 7, 'rubber', { rx: -0.75 }); d(10, BED + 9.6, -81.8, 15, 0.4, 7, 'rubber', { rx: 0.75 }); for (const x of [6, 13]) d(x, BED + 4, -79.4, 1.6, 1.6, 0.1, 'amber'); // somebody is still up
    }
    if (kind === 'town' || kind === 'town2') { town(56); if (kind === 'town2') gantry(0); }
    if (kind === 'halt') { // a station where it doesn't stop
      town(82); for (const s of [-1, 1]) {
        d(0, -1, s * 58, 150, 3.7, 14, 'concrete'); d(0, -0.97, s * 51.6, 150, 0.05, 0.5, 'paint'); d(0, 4.6, s * 59, 130, 0.3, 9, 'dark');
        for (let x = -60; x <= 60; x += 15) { d(x, 4.4, s * 59, 0.35, 5.4, 0.35, 'steel'); d(x + 7, 4.26, s * 57, 7, 0.1, 0.25, 'mains'); if (x % 30) { d(x + 5, -0.4, s * 61, 2.6, 0.14, 0.7, 'wood'); d(x + 5, -0.5, s * 61, 2, 0.5, 0.2, 'dark'); } }
        for (const x of [-45, 0, 45]) { d(x, 3.3, s * 56, 9.4, 1.5, 0.16, 'dark'); for (const e of [-1, 1]) g.add(H.lettering({ text: 'VESPER HALT', x, y: 2.55, z: s * 56 + e * 0.1, ry: e > 0 ? 0 : PI, size: 0.95, tone: 'cold' })); }
      }
    }
    if (kind === 'river') { // a long bridge of steel, a long way up
      for (const s of [-1, 1]) {
        d(0, 14, s * 39.5, L, 1, 0.9, 'dark'); d(0, BED + 1.4, s * 39.5, L, 1.6, 0.9, 'dark');
        for (let x = -80; x < 80; x += 20) { d(x, 13.6, s * 39.5, 0.8, 18, 0.7, 'dark'); d(x + 10, 13, s * 39.5, 0.5, 25, 0.4, 'dark', { rz: (x / 20 + 8) % 2 ? 0.86 : -0.86 }); d(x, 14.7, s * 39.5, 0.4, 0.4, 0.4, 'red'); }
      }
      for (let x = -75; x < 80; x += 10) d(x, BED - 0.1, 0, 0.7, 1.4, 80, 'dark'); for (const z of [-30, -20, -5, 5, 20, 30]) d(0, BED - 0.6, z, L, 1.8, 0.6, 'dark');
      for (const z of [-30, 0, 30]) d(0, BED - 1.6, z, 6, 42, 9, 'concrete');
      for (let i = 0; i < 14; i++) d((R() - 0.5) * L, DEEP + 0.8, (R() - 0.5) * 300, 4 + R() * 8, 3, 4 + R() * 8, 'rock', { ry: R() * 3 });
      bank(-1); bank(1);
    }
    if (['in', 'tube', 'out'].includes(kind)) {
      const pos = [], at = []; let s = 0;
      ARCH.slice(1).forEach(([z, y], i) => { const [a, b] = ARCH[i], x = L / 2; pos.push(-x, b, a, x, b, a, x, y, z, -x, y, z); at.push(-x, b, x, b, x, y, -x, y); s++; });
      g.add(sheet(pos, at, all.wall));
      for (let x = -80; x < 80; x += 20) { for (const e of [-1, 1]) { d(x, 9.3, e * (WALL - 0.4), 2.2, 0.5, 0.5, 'amber'); d(x + 10, SPRING, e * (WALL - 0.3), 1.2, SPRING - BED, 1, 'rubber'); } ARCH.slice(2, -1).forEach(([z, y], i) => { const [a, b] = ARCH[i + 1]; d(x + 10, (y + b) / 2 + 0.4, (z + a) / 2, 1.2, 0.8, Math.hypot(z - a, y - b) + 0.4, 'rubber', { rx: Math.atan2(b - y, z - a) }); }); }
      for (const e of kind === 'in' ? [-1] : kind === 'out' ? [1] : []) { // the mountain it goes through
        const f = new T.Shape([[-260, -60], [260, -60], [260, 110], [-260, 110]].map((q) => new T.Vector2(...q))); f.holes.push(new T.Path(ARCH.map((q) => new T.Vector2(...q))));
        const geo = new T.ShapeGeometry(f), u = geo.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 9, u.getY(i) / 9);
        const m = new T.Mesh(geo, mats.rock); m.rotation.y = e * PI / 2; m.position.x = e * L / 2; g.add(m);
        ARCH.slice(1).forEach(([z, y], i) => { const [a, b] = ARCH[i]; d(e * (L / 2 + 0.6), (y + b) / 2 + 1, (z + a) / 2 * 1.02, 2, 2, Math.hypot(z - a, y - b) + 1, 'concrete', { rx: Math.atan2(b - y, z - a) }); });
        for (let i = 0; i < 80; i++) { const z = (R() - 0.5) * 320, y = BED + 4 + R() * 86, s = 20 + R() * 20; if (Math.abs(z) < WALL + s * 0.55 && y < TOP + s * 0.9) continue; d(e * (L / 2 - 3), y, z, 14 + R() * 8, s * 0.9, s, 'rock', { rx: R() * 0.6 }); }
      }
    }
    for (const [m, list] of boxes) g.add(m === 'rock' ? H.boulders(list, mats.rock) : H.merge(list, mats[m], true));
    for (const m of TV.Shapes.build(T, round, mats)) g.add(m);
    return g;
  }

  // The one that comes the other way, all lit up, with nobody at the windows
  function express() {
    const g = new T.Group(), body = [], glow = [], roofs = [];
    for (let i = 0; i < 8; i++) { const x = i * 26 + 13; body.push({ x, y: BED + 3.1, z: 0, w: 24.6, h: 3.9, d: 4.4 }); roofs.push({ x, y: BED + 5.3, z: 0, w: 24, h: 0.6, d: 3.6 }, { x, y: BED + 0.8, z: 0, w: 22, h: 0.8, d: 3 }); for (let j = 0; j < 9; j++) glow.push({ x: x - 10.4 + j * 2.6, y: BED + 3.7, z: 0, w: 1.7, h: 1.1, d: 4.5 }); }
    for (const [list, m] of [[body, 'hullred'], [roofs, 'rubber'], [glow, 'paneA']]) g.add(H.merge(list, mats[m], true));
    g.add(H.merge([-1.3, 1.3].map((z) => ({ x: 0.7, y: BED + 2.2, z, w: 0.3, h: 0.5, d: 0.6 })), mats.amber, true));
    g.position.z = -46;
    return g;
  }

  function init(three, s, m, helpers) { T = three; scene = s; mats = m; H = helpers; lit = { hor: { value: new T.Color() }, haze: { value: new T.Color() }, fog: { value: new T.Vector2(30, 230) }, day: { value: 1 } }; }

  // A new map is on. The land is made the first time a map asks for it
  function show(mood) {
    speed = mood.rush || 0; day = roof = 1;
    if (all) all.group.visible = !!speed;
    if (!speed) return;
    hor = mood.hor; lit.hor.value.setRGB(...hor); lit.haze.value.setRGB(...hor); lit.fog.value.set(...mood.fog);
    if (!all) {
      all = { group: new T.Group(), land: paint(0, 0), glow: paint(1, 0), wall: paint(1, 1) };
      [...new Set(PLAN)].forEach((kind, i) => { // as many of each as can be in sight at once
        const g = piece(kind, 31 + i * 97), copies = [g, g.clone(), g.clone(), g.clone()].slice(0, kind === 'river' ? 3 : 2);
        slots[kind] = copies; for (const c of copies) { c.visible = false; c.traverse((o) => { o.castShadow = o.receiveShadow = false; }); all.group.add(c); }
      });
      other = express(); other.traverse((o) => { o.castShadow = o.receiveShadow = false; }); all.group.add(other); scene.add(all.group);
    }
    run = wrap(Date.now() / 1000 * speed + skip, LONG); move(0);
  }

  function move(x) {
    for (const k in slots) for (const c of slots[k]) c.visible = false;
    const used = {}, first = Math.floor((run + x - 250) / L);
    for (let i = first; i * L < run + x + 250; i++) { const kind = PLAN[wrap(i, PLAN.length)], n = used[kind] = (used[kind] || 0) + 1, c = slots[kind][n - 1]; if (c) { c.visible = true; c.position.x = i * L + L / 2 - run; } }
    const since = wrap(run - MEET, LONG), at = 300 - since * 2; other.visible = at > -470; other.position.x = at; near = other.visible ? soft(1 - Math.abs(at + 104) / 150) : 0;
  }

  // lights: those for the rooms of a map. The ones it calls 'pass' hang along the tunnel, and sweep over the train
  function tick(dt, clock, eye, lights) {
    const to = Date.now() / 1000 * speed + skip, off = wrap(to - run - speed * dt + LONG / 2, LONG) - LONG / 2;
    run = wrap(run + speed * dt + (Math.abs(off) > 12 ? off : off * Math.min(1, dt * 0.4)), LONG); // smooth, and never far from the clock
    move(eye.x);
    const here = wrap(run + eye.x, LONG), inside = Math.min(here - DARK[0], DARK[1] - here); // how far in we are, in metres
    day = 1 - soft(inside / 60 + 0.4);
    lit.day.value = 0.12 + 0.88 * day; lit.haze.value.setRGB(...hor.map((v, i) => v * day + TUNNEL[i] * (1 - day)));
    if ((look -= dt) <= 0) { look = 0.12; under = !!TV.World.raycast(eye, { x: 0, y: 1, z: 0 }, 9); }
    roof += ((under ? 0 : 1) - roof) * (1 - Math.exp(-dt * 6));
    let n = 0;
    TV.World.lights.forEach((l, i) => {
      if (l[6] !== 'pass') return;
      const side = n % 2 ? 1 : -1, half = 40, x = wrap(n * 40 - run - eye.x + half, half * 2) - half; n++;
      lights[i].position.set(eye.x + (calm.matches ? 0 : x), l[1], side * Math.abs(l[2])); lights[i].intensity = l[4] * (1 - day) * (calm.matches ? 0.3 : soft((half - Math.abs(x)) / 26));
    });
  }

  TV.Rush = { init, show, tick, get on() { return speed > 0; }, get speed() { return speed; }, get run() { return run; }, set run(v) { run = wrap(v, LONG); skip = v - Date.now() / 1000 * speed; },
    get day() { return day; },         // 1 out in the open, 0 in the tunnel
    get haze() { return lit.haze.value; },
    get open() { return roof; },       // 0 under a roof
    // How loud the train is, and how much of that is the echo of the tunnel or the other train
    get roar() { return speed ? { loud: 0.65 + 0.35 * roof, echo: Math.max(1 - day, near * 0.8), run } : null; } };
})();

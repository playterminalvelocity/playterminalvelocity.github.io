// What some maps have besides boxes: bare open ground, the sea, rain, and lights that fail. A map asks for them in its `land` and
// `mood`, and render.js calls in here. Only for show: the shape of the ground is in world.js. Snow has a file of its own, winter.js.
(() => {
  const W = TV.World, PI = Math.PI, DROPS = 1300, BOX = [20, 13, 20];
  let T, mats, sea, rain, pos, roofs = null, power = 1, out = false, open = 0;

  function init(three, scene, m, moonDir) {
    T = three; mats = m;
    sea = new T.Mesh(new T.PlaneGeometry(1400, 1400), new T.ShaderMaterial({
      transparent: true, fog: false,
      uniforms: { time: { value: 0 }, run: { value: 0 }, eye: { value: new T.Vector3() }, moon: { value: moonDir }, hor: { value: new T.Color() }, mid: { value: new T.Color() }, far: { value: 160 } },
      vertexShader: 'varying vec3 p; void main(){ vec4 w = modelMatrix * vec4(position,1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 p; uniform float time, far, run; uniform vec3 eye, moon, hor, mid;
        float h(vec2 v){ return fract(sin(dot(v, vec2(127.1,311.7))) * 43758.5453); }
        float n(vec2 v){ vec2 i=floor(v), f=fract(v); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float wave(vec2 q){ return n(q * .35 + vec2(time * .16, time * .1)) * .9 + n(q * .9 - vec2(time * .22, time * .3)) * .32 + n(q * 2.6 + time * .5) * .1; }
        void main(){
          vec3 v = eye - p; vec2 at = p.xz + vec2(run, 0.); float d = length(v); v /= d;
          float e = .06 + d * .004, a = wave(at), k = .55 / (1. + d * .012);
          vec3 nn = normalize(vec3((a - wave(at + vec2(e, 0.))) / e * k, 1., (a - wave(at + vec2(0., e))) / e * k));
          float f = .03 + .97 * pow(1. - max(dot(nn, v), 0.), 5.);
          vec3 r = reflect(-v, nn), c = mix(vec3(.0025,.005,.006), mix(hor * 1.15, mid, smoothstep(0., .5, r.y)), f);
          c += vec3(.8,.92,1.) * (pow(max(dot(r, moon), 0.), 220.) * 2.6 + pow(max(dot(r, moon), 0.), 26.) * .05);
          gl_FragColor = vec4(mix(c, hor, smoothstep(far * .35, far * 1.1, d)), .9);
          #include <colorspace_fragment>
        }`,
    }));
    sea.rotation.x = -PI / 2; sea.frustumCulled = false; sea.visible = false; scene.add(sea);

    pos = Float32Array.from({ length: DROPS * 6 }, (_, i) => (Math.random() * 2 - 1) * BOX[i % 3]);
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
    rain = new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0x9aa6cc, transparent: true, opacity: 0.22, depthWrite: false }));
    rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  }

  // How each kind of ground looks. y: height, s: how steep, r: from 0 to 1, by chance. x, z: where, and D: what the map says about it
  const PAINT = {
    sand: (y, s, r) => { const wet = TV.clamp((0.35 - y) / 0.9, 0, 1), k = (0.95 + r * 0.14) * (1 - wet * 0.55) * (1 - Math.min(0.35, s * 0.4)); return [k, k * 1.01, k * (1.02 + wet * 0.12)]; },
    park: (y, s, r, x, z, D) => { const m = D.worn(x, z), wet = TV.clamp((-0.5 - y) / 0.9, 0, 1), k = (0.82 + r * 0.3) * (1 - wet * 0.6) * (1 - Math.min(0.3, s * 0.4)); return [k * (0.5 + m * 0.33), k * (0.56 + m * 0.13), k * (0.34 + m * 0.25)]; }, // dead grass, and mud where people walked
  };
  function build() {
    const L = W.land, D = W.maps[W.map].land, paint = PAINT[D.paint], N = L.n + 1, h = L.h, p = new Float32Array(N * N * 3), n = new Float32Array(N * N * 3), c = new Float32Array(N * N * 3), u = new Float32Array(N * N * 2), idx = [];
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
      const x = i * L.step - L.half, z = j * L.step - L.half, gx = (h[k + (i < L.n ? 1 : 0)] - h[k - (i ? 1 : 0)]) / 2, gz = (h[k + (j < L.n ? N : 0)] - h[k - (j ? N : 0)]) / 2, l = Math.hypot(gx, gz, 1);
      p.set([x, h[k], z], k * 3); n.set([-gx / l, 1 / l, -gz / l], k * 3); u.set([x / 6, z / 6], k * 2); c.set(paint(h[k], Math.hypot(gx, gz), Math.random(), x, z, D), k * 3);
      if (i < L.n && j < L.n) idx.push(k, k + N, k + 1, k + 1, k + N, k + N + 1);
    }
    const g = new T.BufferGeometry();
    for (const [name, a, size] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['uv', u, 2]]) g.setAttribute(name, new T.BufferAttribute(a, size));
    g.setIndex(idx);
    const m = new T.Mesh(g, mats[D.mat || 'sand']); m.receiveShadow = true;
    return m;
  }

  // A new map is on: which of these does it have?
  function show(mood) {
    sea.visible = mood.sea !== undefined; rain.visible = !!mood.rain; power = 1; out = false; roofs = null; open = 0;
    if (sea.visible) { const s = sea.material.uniforms; sea.position.y = mood.sea; s.hor.value.setRGB(...mood.hor); s.mid.value.setRGB(...mood.mid); s.far.value = mood.fog[1]; }
    if (!mood.rain) return;
    // How high the highest thing over each square metre is, so that it never rains indoors
    const [ex, ez] = W.edge.map((v) => Math.min(200, Math.ceil(v) + 2)), w = ex * 2, a = new Float32Array(w * ez * 2).fill(-99);
    for (const b of W.boxes) for (let j = Math.max(0, Math.floor(b.z0 + ez)); j < Math.min(ez * 2, b.z1 + ez); j++) for (let i = Math.max(0, Math.floor(b.x0 + ex)); i < Math.min(w, b.x1 + ex); i++) a[j * w + i] = Math.max(a[j * w + i], b.y1);
    roofs = { ex, ez, w, a };
  }
  const over = (x, z) => { const i = Math.floor(x + roofs.ex), j = Math.floor(z + roofs.ez); return i >= 0 && j >= 0 && i < roofs.w && j < roofs.ez * 2 ? roofs.a[j * roofs.w + i] : -99; };

  function pour(dt, eye) {
    for (let i = 0; i < DROPS; i++) {
      const j = i * 6, fall = 21 + i % 7, long = 0.34 + (i % 5) * 0.07;
      pos[j] += 1.6 * dt; pos[j + 1] -= fall * dt;
      for (let k = 0; k < 3; k++) { const e = [eye.x, eye.y, eye.z][k], rel = pos[j + k] - e, half = BOX[k]; if (rel > half || rel < -half) pos[j + k] = e + ((rel + half) % (half * 2) + half * 2) % (half * 2) - half; }
      const dry = pos[j + 1] < over(pos[j], pos[j + 2]);
      pos[j + 3] = pos[j] - (dry ? 0 : long * 0.07); pos[j + 4] = pos[j + 1] + (dry ? 0 : long); pos[j + 5] = pos[j + 2];
    }
    rain.geometry.attributes.position.needsUpdate = true;
  }

  // cut: { every, out }: how often the power fails and for how long, in seconds. In a match it goes by the clock of the round, which
  // is the same for everyone. Returns how much of it there is, from 0 to 1. It fades, and never flashes
  function mains(mood, match, clock, dt, live) {
    if (!mood.cut) return 1;
    const { every, out: long } = mood.cut, on = match.online && match.phase === 'live', t = on ? match.rules.time - match.t : clock, off = (!match.online || on) && t % every > every - long;
    if (off !== out) { out = off; if (live) TV.emit('power', { on: !off }); }
    power += ((off ? 0 : 1) - power) * (1 - Math.exp(-dt * (off ? 7 : 3.5)));
    return power;
  }
  // A tube that is about to give up: it dips now and then, slowly
  const tube = (clock) => 1 - 0.8 * TV.clamp((Math.sin(clock * 2.1) * Math.sin(clock * 0.83 + 1) * Math.sin(clock * 0.37 + 2) - 0.3) * 4, 0, 1);

  function tick(dt, clock, eye) {
    if (sea.visible) { const s = sea.material.uniforms; s.time.value = clock; s.run.value = TV.Rush.on ? TV.Rush.run : 0; s.eye.value.copy(eye); sea.position.x = eye.x; sea.position.z = eye.z; }
    if (!rain.visible) return;
    pour(Math.min(dt, 0.1), eye);
    let n = 0; for (const [x, z] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) if (eye.y > over(eye.x + x, eye.z + z)) n++; // near a door you hear more of it than at the back of a shop
    open += (n / 5 - open) * (1 - Math.exp(-dt * 5));
  }

  TV.Ground = { get wet() { return rain && rain.visible ? 0.3 + 0.7 * open : 0; }, // how much of the rain there is to hear: 1 out in it, less under a roof, 0 without any
    init, build, show, tick, mains, tube, samples: () => [sea, rain].map((m) => { const q = m.clone(); q.visible = true; return q; }) };
})();

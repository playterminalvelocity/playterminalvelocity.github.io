// Emotes: dances and gestures, done with G. An emote is a loop of moves in time with its own beat. Each part of the body has a
// line of poses of its own, and a smooth curve runs through them, so everything here can be read as a list of what is where when.
// stance.js bends a figure into it, render.js shows it and beat.js has the music.
//
// Times are counted in steps, two to each beat. Directions are [right, up, back] as the dancer sees it, forward being -1 on the last.
(() => {
  // A smooth line through [when, ...numbers], round and round. Gives a function that fills `out` with the numbers at any moment
  function curve(keys, loop) {
    const n = keys.length, at = (i) => keys[((i % n) + n) % n], when = (i) => at(i)[0] + Math.floor(i / n) * loop, size = keys[0].length - 1;
    const slope = keys.map((_, i) => at(i).slice(1).map((v, k) => (at(i + 1)[k + 1] - at(i - 1)[k + 1]) / (when(i + 1) - when(i - 1))));
    return (t, out = []) => {
      let i = n - 1;
      while (i >= 0 && keys[i][0] > t) i--; // before the first one, it is still on its way from the last
      const t0 = when(i), h = when(i + 1) - t0, k = (t - t0) / h, k2 = k * k, k3 = k2 * k, a = at(i), b = at(i + 1), m = slope[(i + n) % n], q = slope[(i + 1) % n];
      for (let c = 0; c < size; c++) out[c] = (2 * k3 - 3 * k2 + 1) * a[c + 1] + (k3 - 2 * k2 + k) * h * m[c] + (3 * k2 - 2 * k3) * b[c + 1] + (k3 - k2) * h * q[c];
      return out;
    };
  }
  const arm = (keys, loop) => curve(keys.map(([t, ...four]) => [t, ...four.flat()]), loop);

  // ---------- Jiggy ----------
  // A wide, low stance with the right foot ahead, and the left hand waving up past the face and down across the chest, ten times
  // over. Then a break: the arm swings out to the right as the knees drop, both hands cross at the belt, the right one comes up to
  // the cheek, and round it goes again.
  const JIGGY = 12, WAVES = 9; // steps in the loop, and how many of them are the wave. The tenth goes into the break
  const again = (keys) => Array.from({ length: WAVES }, (_, n) => keys.map(([t, ...rest]) => [n + t, ...rest])).flat();
  // [when, upper arm, forearm, fingers, where the palm faces]
  const WAVE = [
    [0, [0.4, -0.2, -0.9], [0.1, 0.95, 0], [0.1, 0.98, 0.08], [0, 0.05, 1]],
    [0.1, [0.1, -0.02, -1], [0.62, 0.62, 0.35], [0.6, 0.7, 0.35], [-0.2, -0.1, 1]],
    [0.2, [0.02, 0.2, -0.98], [0.88, 0.24, 0.35], [0.9, 0.1, 0.3], [-0.2, -0.35, 0.9]],
    [0.32, [0.02, 0.12, -0.99], [0.97, 0, 0.15], [0.9, -0.35, 0], [0, -0.35, 0.94]],
    [0.44, [0.05, -0.08, -0.99], [0.92, -0.06, -0.35], [0.8, -0.3, -0.5], [0.1, -0.2, 0.97]],
    [0.56, [0.15, -0.32, -0.93], [0.78, 0.3, -0.55], [0.65, 0.2, -0.73], [0.3, 0.45, 0.84]],
    [0.68, [0.38, -0.38, -0.84], [0.5, 0.62, -0.6], [0.4, 0.5, -0.77], [0.3, 0.65, 0.7]],
    [0.8, [0.5, -0.3, -0.81], [0.17, 0.86, -0.48], [0.15, 0.7, -0.7], [0.1, 0.45, 0.88]],
    [0.92, [0.5, -0.2, -0.84], [0.07, 0.97, -0.2], [0.08, 0.95, -0.3], [0, 0.2, 0.98]],
  ];
  const HANGS = [[0.3, -0.93, 0.12], [-0.05, -0.82, -0.55], [-0.05, -0.95, -0.3], [-1, 0, 0]]; // the right arm, by the hip
  const jiggy = {
    left: arm([...again(WAVE), [9, ...WAVE[0].slice(1)],
      [9.13, [0.52, 0, -0.85], [0.42, 0.78, -0.46], [0.45, 0.72, -0.53], [-0.1, 0.3, 0.95]],
      [9.25, [0.52, 0.18, -0.84], [0.68, 0.5, -0.54], [0.74, 0.42, -0.53], [0.1, -0.3, 0.95]],
      [9.38, [0.6, 0.18, -0.78], [0.82, 0.27, -0.5], [0.82, -0.08, -0.56], [0.2, -0.75, 0.6]],
      [9.5, [0.68, 0.13, -0.72], [0.9, 0.07, -0.43], [0.75, -0.45, -0.48], [-0.1, -0.85, 0.5]],
      [9.75, [0.77, -0.03, -0.64], [0.91, -0.22, -0.35], [0.68, -0.65, -0.35], [-0.3, -0.6, 0.75]],
      [10, [0.6, -0.34, -0.72], [0.84, -0.48, -0.25], [0.72, -0.62, -0.3], [-0.2, -0.5, 0.85]],
      [10.25, [0.1, -0.76, -0.64], [0.82, -0.42, -0.39], [0.8, -0.45, -0.38], [0.1, -0.3, 0.95]],
      [10.5, [-0.25, -0.86, -0.44], [0.36, -0.52, -0.78], [0.3, -0.85, -0.42], [0.5, -0.2, 0.84]],
      [10.75, [-0.35, -0.9, -0.26], [0.06, -0.48, -0.88], [0.05, -0.86, -0.5], [0.7, -0.3, 0.65]],
      [11, [-0.33, -0.82, -0.46], [0.7, 0, -0.71], [0.4, -0.72, -0.56], [0.5, -0.3, 0.8]],
      [11.25, [-0.15, -0.88, -0.45], [0.8, 0.2, -0.56], [0.8, 0.05, -0.6], [0.2, 0.3, 0.93]],
      [11.42, [0.08, -0.85, -0.52], [0.7, 0.42, -0.58], [0.75, 0.35, -0.56], [0.1, 0.75, 0.65]],
      [11.6, [0.3, -0.65, -0.7], [0.45, 0.72, -0.52], [0.5, 0.55, -0.67], [0.15, 0.7, 0.7]],
      [11.8, [0.45, -0.4, -0.8], [0.22, 0.88, -0.42], [0.2, 0.75, -0.63], [0.1, 0.45, 0.88]]], JIGGY),
    right: arm([...Array.from({ length: 10 }, (_, n) => [n, ...HANGS]),
      [9.5, [0.3, -0.85, 0.42], [0.1, -0.95, -0.25], [0.05, -0.98, -0.1], [-1, 0, 0.1]],
      [9.8, [0.25, -0.9, 0.3], [0, -0.92, -0.38], [0, -0.95, -0.3], [-1, 0, 0.1]],
      [10, [0.12, -0.97, -0.1], [-0.15, -0.6, -0.78], [-0.2, -0.5, -0.84], [-0.9, 0.1, 0.1]],
      [10.13, [0.1, -0.93, -0.35], [-0.3, 0, -0.95], [-0.35, 0.15, -0.92], [-0.5, 0.8, 0.3]],
      [10.25, [0.12, -0.72, -0.68], [-0.42, 0.55, -0.72], [-0.38, 0.72, -0.58], [-0.2, 0.4, 0.9]],
      [10.38, [0.15, -0.4, -0.9], [-0.58, 0.74, -0.34], [-0.48, 0.86, -0.1], [-0.1, 0.1, 1]],
      [10.5, [0.12, -0.08, -0.99], [-0.7, 0.72, -0.1], [-0.55, 0.82, 0.1], [0.1, 0.1, 1]],
      [10.75, [0.08, -0.06, -1], [-0.74, 0.68, -0.05], [-0.62, 0.76, 0.12], [0.15, -0.1, 1]],
      [10.88, [0.18, -0.22, -0.96], [-0.87, 0.45, -0.16], [-0.85, 0.45, 0.1], [0.1, -0.2, 1]],
      [11, [0.38, -0.36, -0.85], [-0.93, 0.15, -0.34], [-0.92, -0.2, -0.2], [0, -0.3, 0.95]],
      [11.13, [0.5, -0.66, -0.56], [-0.66, -0.1, -0.74], [-0.5, -0.65, -0.57], [-0.5, -0.2, 0.8]],
      [11.25, [0.42, -0.85, -0.3], [-0.15, -0.5, -0.84], [-0.1, -0.85, -0.5], [-0.9, 0, 0.3]],
      [11.42, [0.38, -0.9, -0.12], [0.02, -0.74, -0.66], [0, -0.9, -0.4], [-1, 0, 0]]], JIGGY),
    // How far the hips are down, forward of the feet and turned to the left, and the same turn for the chest
    hips: curve([...again([[0.06, 0.1, 0, -0.38, -0.34], [0.56, 0.165, 0, -0.4, -0.42]]), [9.06, 0.1, 0, -0.39, -0.4], [9.38, 0.16, 0.01, -0.46, -0.6], [9.68, 0.215, 0.03, -0.48, -0.64], [10, 0.175, 0.02, -0.38, -0.32], [10.25, 0.11, 0, -0.24, 0.02],
      [10.55, 0.082, 0, -0.18, 0.14], [10.9, 0.06, 0, -0.2, 0.06], [11.13, 0.08, 0, -0.26, -0.1], [11.5, 0.15, 0, -0.32, -0.28]], JIGGY),
    // The head: turned to the left, chin up, tipped to the right. And how far the chest leans forward
    head: curve([[0, 0, 0, 0, 0.14], [4.4, 0, 0, 0, 0.14], [5.1, -0.58, 0.03, 0, 0.14], [6.3, -0.58, 0.03, 0, 0.14], [7, 0, 0, 0, 0.14], [9, 0, 0, 0, 0.14], [9.38, -0.52, -0.04, 0.13, 0.12], [9.7, -0.14, -0.03, 0.04, 0.12],
      [10.05, 0.42, 0.1, -0.12, 0.06], [10.35, 0.4, 0.12, -0.1, 0.02], [10.8, 0.14, 0.04, -0.02, 0.03], [11.2, 0, 0, 0, 0.1]], JIGGY),
  };

  const LIST = {
    jiggy: { name: 'Jiggy', step: 0.30536, loop: JIGGY, from: 11.17, parts: jiggy, // from: where in the loop it begins, with the arm on its way up
      feet: { L: { x: -0.4, z: 0.08, turn: 0.5, out: 0.5 }, R: { x: 0.27, z: -0.1, turn: -0.3, out: 0.3 } } },
  };

  const got = { hips: [], head: [], left: [], right: [] };
  const foot = (f, size) => ({ x: f.x * size, z: f.z * size, up: 0, turn: f.turn, tx: 0, tz: 0, flat: 1, out: f.out });
  TV.Emotes = {
    LIST,
    // Where in its loop an emote is, this many seconds after it began
    step(id, secs) { const e = LIST[id]; return (e.from + secs / e.step) % e.loop; },
    // The whole pose, for stance.js. tall: how high their hips are when they stand, size: how long their legs are, next to the usual
    pose(id, secs, tall, size) {
      const e = LIST[id], t = this.step(id, secs), [down, fore, turn, face] = e.parts.hips(t, got.hips), [yaw, chin, tip, lean] = e.parts.head(t, got.head);
      return {
        body: { hips: { x: 0.01, y: tall - down * size, z: -fore }, turn, tilt: { x: 0, z: -lean * 0.4 }, face, lean: { x: 0, z: -lean }, L: foot(e.feet.L, size), R: foot(e.feet.R, size) },
        yaw, chin, tip, L: e.parts.left(t, got.left), R: e.parts.right(t, got.right),
      };
    },
  };
})();

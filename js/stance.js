// Running, jumping, crouching, sliding and wall running, as other people see it. Characters face where they aim
// but can travel any way, so every pose is built around the travel. Someone running sideways turns their hips part
// of the way towards it, and someone backing off steps back; in a slide one leg reaches out along it, the body
// leans away and a hand drags behind. Feet are placed on the floor, or the wall, and the knees and elbows follow
// from that, so any mix of poses stays on it.
//
// Everything is in the character's own space: forward is -Z, right is +X and the floor is 0.
// "way" is the direction of travel: 0 is forward, PI/2 is to their left and PI is backwards.
(() => {
  const PI = Math.PI;
  const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (a, b, rate, dt) => b + (a - b) * Math.exp(-dt * rate);
  const smooth = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
  function blend(a, b, t) {
    if (typeof a === 'number') return mix(a, b, t);
    const o = {};
    for (const k in a) o[k] = blend(a[k], b[k], t);
    return o;
  }

  // ---------- Poses ----------
  // hips: where they are. turn: how far they turn left. tilt: which way they lean, and by how much.
  // face, lean: the same for the chest. hand: the free hand, sideways and forward of the shoulder, y above the floor.
  // Feet: x, z on the floor, up above it, turn: where the toes point, tx, tz: which way the top of the foot leans,
  // flat: 1 holds it like that and 0 keeps it in line with the shin, out: how far the knee falls outwards.

  // What a foot does from leaving the ground (0) until it is down again (1): how far round it has come, from behind (0)
  // to ahead (1), its height, how far the toes point down, and flat, as above. The rows at either end are the ground
  // it came from and lands on, so it leaves and arrives at the right speed. One set for running, one for backing off.
  const ROUND = [-0.1, 0, 0.18, 0.4, 0.62, 0.85, 1, 1.1];
  const AHEAD = [[0.33, 0, 0.6, 1], [0, 0, 0.85, 1], [-0.05, 0.17, 1.8, 0.5], [0.33, 0.3, 2, 0.35], [0.83, 0.19, 0.8, 0.4], [1.18, 0.13, -0.1, 0.9], [1, 0, -0.05, 1], [0.67, 0, 0, 1]];
  const BACK = [[0.33, 0, 0.1, 1], [0, 0, 0.2, 1], [0, 0.07, 0.45, 0.8], [0.33, 0.14, 0.7, 0.6], [0.78, 0.15, 0.95, 0.6], [1.1, 0.08, 0.8, 0.8], [1, 0, 0.6, 1], [0.67, 0, 0.5, 1]];
  // at: how far through a pair of steps, from this foot coming down. down: how much of that it stays there.
  function footfall(at, down, back) {
    const t = ((at / (2 * PI)) % 1 + 1) % 1, row = (i, n) => mix(AHEAD[i][n], BACK[i][n], back);
    if (t < down) { const k = t / down; return [1 - k, 0, row(6, 2) * (1 - smooth(k * 2)) + row(1, 2) * smooth((k - 0.35) / 0.65), 1]; }
    const q = (t - down) / (1 - down);
    let i = 2;
    while (ROUND[i] < q) i++;
    const h = ROUND[i] - ROUND[i - 1], k = (q - ROUND[i - 1]) / h, k2 = k * k, k3 = k2 * k;
    return [0, 1, 2, 3].map((n) => { // a smooth curve through the rows
      const a = row(i - 1, n), b = row(i, n), m = (b - row(i - 2, n)) / (ROUND[i] - ROUND[i - 2]) * h, o = (row(i + 1, n) - a) / (ROUND[i + 1] - ROUND[i - 1]) * h;
      return (2 * k3 - 3 * k2 + 1) * a + (k3 - 2 * k2 + k) * m + (3 * k2 - 2 * k3) * b + (k3 - k2) * o;
    });
  }

  // The next few are for someone on their feet. s: how they are moving, see track(). size: how long their legs are, next to
  // the usual. tall: how high their hips are when they stand.
  const by = (d, f, side, b) => f * Math.max(0, -d.z) ** 2 + side * d.x * d.x + b * Math.max(0, d.z) ** 2; // a number for each: forward, sideways, backwards
  const LONG = 0.76, reach = (sp, d) => LONG * (1 - Math.exp(-sp / 1.2)) * by(d, 1, 0.85, 0.78); // how far the body travels over a foot
  const contact = (sp) => 0.23 + 0.37 * Math.exp(-Math.max(0, sp - 1.2) / 2); // the faster they go, the less of each stride a foot stays down
  function plantAt(s, k, wide, x, z, up, toes, flat) { // k: -1 for the left foot, 1 for the right. (x, z): how far along their way it is
    const c = Math.cos(s.turn), n = Math.sin(s.turn), a = s.turn * 1.2;
    return { x: k * wide * c + x, z: z - k * wide * n, up, turn: a - k * 0.08, tx: -toes * Math.sin(a), tz: -toes * Math.cos(a), flat, out: 0.06 - k * s.turn * 0.2 };
  }

  function running(s, tall, size) {
    const { back } = s, fast = smooth((s.speed - 1.2) / 7.3), go = Math.min(1, s.speed / 8) / LONG, down = contact(s.speed);
    const high = mix(0.3, 1, fast) * by(s, 1, 0.85, 1) * size, wide = 0.075 + 0.025 * back + 0.05 * s.brace;
    const behind = mix(mix(0.5, 0.63, fast) - 0.08 * s.x * s.x, 0.42, back); // how much of the stride is behind them
    const foot = (k, at) => {
      const [u, up, toes, flat] = footfall(at, down, back), a = (u - behind) * size;
      return plantAt(s, k, wide, s.tx * a, s.tz * a, up * high, toes * mix(0.45, 1, fast), flat);
    };
    const bob = Math.cos(2 * (s.step - PI * down)) * mix(-0.01, 0.028, fast), sway = Math.cos(s.step + 0.4) * (1 - 2 * back);
    const tilt = by(s, 0.09, 0.06, -0.02) * go, lean = by(s, 0.17, 0.11, -0.05) * go, off = by(s, -0.03, -0.02, 0.03) * go;
    return {
      hips: { x: s.tx * off, y: tall - (0.058 + 0.05 * s.brace + s.dip + bob) * size, z: s.tz * off },
      turn: s.turn - sway * 0.08 * go, tilt: { x: s.tx * tilt + s.px * 0.5, z: s.tz * tilt - 0.02 - s.dip + s.pz * 0.5 },
      face: s.turn * 0.3, lean: { x: s.tx * lean + s.px, z: s.tz * lean - 0.03 - s.dip * 2 + s.pz },
      L: foot(-1, s.step), R: foot(1, s.step + PI),
    };
  }

  // One leg in front and one behind, along the line they are travelling. front, rear: [how far, up, toes, flat]
  function split(s, front, rear) {
    const go = Math.min(1, s.far / 0.5), k = (1 - 2 * s.back) * go / (s.far || 1), ax = s.tx * k - Math.sin(s.turn) * (1 - go), az = s.tz * k - Math.cos(s.turn) * (1 - go), left = (1 + s.hop) / 2;
    const foot = (side, [far, ...rest]) => plantAt(s, side, 0.085, ax * far, az * far, ...rest);
    return { L: blend(foot(-1, rear), foot(-1, front), left), R: blend(foot(1, front), foot(1, rear), left) };
  }

  // Off the ground. The legs come down again on the way to landing.
  function leaping(s, tall, size) {
    const go = s.far / LONG, lean = Math.min(0.4, 0.02 + s.speed * 0.0115) * by(s, 1, 0.9, 0.5) / LONG, f = s.fall, x = s.tx * lean, z = s.tz * lean;
    return {
      hips: { x: s.tx * -0.04, y: tall - 0.03, z: s.tz * -0.04 }, turn: s.turn, tilt: { x: x * 0.5, z: z * 0.5 - 0.03 }, face: s.turn * 0.3, lean: { x: x + s.px * 0.5, z: z - 0.04 + s.pz * 0.5 },
      ...split(s, [mix(0.14, 0.2, go) * size, mix(0.3, 0.13, f) * size, 0.35, 0.5], [-mix(0.14, 0.3, go) * size, mix(0.15, 0.05, f) * size, 1.1, 0.5]),
    };
  }

  // A dash: one long, low stride
  function dashing(s, tall, size) {
    const lean = by(s, 0.36, 0.32, 0.16) / LONG, x = s.tx * lean, z = s.tz * lean;
    return {
      hips: { x: 0, y: tall - 0.17 * size, z: 0 }, turn: s.turn, tilt: { x: x * 0.5, z: z * 0.5 }, face: s.turn * 0.35, lean: { x, z: z - 0.05 },
      ...split(s, [0.42 * size, 0, -0.1, 1], [-0.55 * size, 0, 1, 1]),
    };
  }

  // Running along a wall: the same steps, taken against it. The body leans out, the leg on the far side comes round
  // the other one, and the free hand brushes along the wall or stays out for balance. Crouched, all of it is lower.
  const GAP = 0.395, ROLL = 1.1; // how far the wall is from the middle of them, and how far a boot rolls over to meet it
  function walling(s, tall, size) {
    const { wx, wz, back, w: low } = s, on = s.z * wx < s.x * wz ? -1 : 1, dx = -wz * on, dz = wx * on; // (wx, wz): towards the wall. (dx, dz): the way they are going along it
    const down = contact(s.speed), c = Math.cos(s.turn), n = Math.sin(s.turn), a = s.turn * 1.5;
    const foot = (k, at) => {
      const [u, up, toes, flat] = footfall(at, down, back), near = k * (wx * c - wz * n); // 1 for the leg by the wall, -1 for the other
      const along = (u - 0.55) * s.far * mix(0.85, 0.7, low) * size, lift = up * size * mix(1, 0.3, low), off = GAP - lift * (0.7 - 0.25 * near);
      return {
        x: wx * off + dx * along, z: wz * off + dz * along, up: mix(0.24, 0.12, low) * size + near * 0.05 + lift * (0.6 + 0.2 * near) + s.climb * along,
        turn: a, tx: -toes * Math.sin(a), tz: -toes * Math.cos(a), flat, out: 0.06 - k * s.turn * 0.2 - 0.35 * Math.max(0, near) * low,
      };
    };
    const out = mix(0.07, 0.11, low), bob = Math.cos(2 * (s.step - PI * down)) * 0.02, by = smooth((0.3 - wx) / 0.8); // by: 1 with the wall on their left, where the free hand is
    return {
      hips: { x: -wx * out, y: mix(tall + 0.03 * size, 0.46 * size, low) - bob * size, z: -wz * out + 0.16 * low },
      turn: s.turn, tilt: { x: -wx * 0.3 + dx * 0.08, z: -wz * 0.3 + dz * 0.08 - 0.2 * low }, face: s.turn * 0.3,
      lean: { x: -wx * 0.24 + dx * mix(0.16, 0.05, low) + s.px * 0.5, z: -wz * 0.24 + dz * mix(0.16, 0.05, low) - 0.9 * low + s.pz * 0.5 },
      L: foot(-1, s.step), R: foot(1, s.step + PI),
      hand: blend({ x: -0.36, y: mix(0.95, 0.55, low), z: -0.1 }, { x: wx * 0.33 - dx * 0.12, y: mix(0.97, 0.58, low), z: wz * 0.33 - dz * 0.12 }, by),
    };
  }

  // lead: 1 with the left leg ahead, -1 with the right
  function sliding(way, lead) {
    const c = Math.cos(way), s = Math.sin(way), ahead = c > 0 ? c * c : 0, back = c < 0 ? c * c : 0;
    const by = (f, side, b) => f * ahead + side * s * s + b * back; // a number for each: forward, sideways, backwards
    const x = -s, z = -c, hip = by(0.16, 0.08, 0.16), hx = x * hip, hz = z * hip;
    const reach = by(0.68, 0.7, 0.66), toes = by(0.9, 0.55, 0.95), tuck = by(0.2, -0.08, -0.34);
    const drag = 1 - smooth((s - 0.15) / 0.55); // the left hand can't get to the floor on their right
    const tilt = by(0.5, 0.3, 0.45), lean = by(0.66, 0.5, 0.92);
    const out = (k) => ({ x: hx + x * reach + k * by(0.04, 0, 0.16), z: hz + z * reach - by(0, 0.05, 0), up: 0, turn: -k * by(0.1, 0.95, 0.7), tx: -x * toes, tz: -z * toes, flat: 1, out: by(0.1, 0.25, 0.2) });
    const under = (k) => ({ x: hx + x * tuck + k * by(-0.02, 0.06, 0.1), z: hz + z * tuck - by(0, 0.14, 0), up: 0, turn: -k * by(0.5, 0.35, 0.2), tx: 0, tz: -by(0, 0.45, 0), flat: by(0.15, 1, 1), out: by(1.25, 0.5, 0.35) });
    const left = (1 + lead) / 2;
    return {
      hips: { x: hx, y: by(0.2, 0.29, 0.36), z: hz }, turn: lead * by(-0.2, 0.85, 0.5), tilt: { x: -x * tilt - drag * 0.1, z: -z * tilt },
      face: by(0.25, 0.1, -0.15), lean: { x: -x * lean - drag * by(0.16, 0.06, 0.12), z: -z * lean },
      L: blend(under(-1), out(-1), left), R: blend(out(1), under(1), left),
      hand: { x: mix(-0.36, -x * 0.16 - 0.07, drag), y: mix(0.6, 0.05, drag), z: mix(-0.3, -z * 0.16, drag) },
    };
  }

  const stride = (go) => 0.14 + 0.24 * go; // half a step
  // go: 0 when still, 1 at full crouching speed. step: how far through a pair of steps, in radians.
  function crouching(way, go, step) {
    const x = -Math.sin(way), z = -Math.cos(way), hz = mix(0.2, 0.21, go), y = mix(0.34, 0.39, go), turn = Math.sin(2 * way) * 0.4;
    const heel = (at) => -clamp((at - hz) * 2 + 0.3, 0, 0.75); // the further back the foot, the higher its heel
    const walk = (k, at) => { // planted while the body passes over it, then lifted and brought round
      const p = ((at / (2 * PI)) % 1 + 1) % 1, down = p < 0.5, a = stride(go) * (down ? 1 - 4 * p : -Math.cos((p - 0.5) * 2 * PI)), lift = down ? 0 : Math.sin((p - 0.5) * 2 * PI);
      const fz = 0.03 + k * 0.07 * x * x + z * a;
      return { x: k * 0.11 + x * a, z: fz, up: lift * 0.05, turn: -k * 0.12 + turn * 0.8, tx: 0, tz: heel(fz) - lift * 0.1, flat: 1, out: 0.25 };
    };
    const still = {
      hips: { x: 0, y, z: hz }, turn: -0.25, tilt: { x: 0, z: -0.42 }, face: -0.1, lean: { x: -0.06, z: -0.84 },
      L: { x: -0.15, z: -0.12, up: 0, turn: 0.2, tx: 0, tz: 0, flat: 1, out: 0.45 }, R: { x: 0.15, z: 0.24, up: 0, turn: -0.4, tx: 0, tz: -0.7, flat: 1, out: 0.55 },
      hand: { x: 0.1, y: 0.05, z: -0.16 },
    };
    if (go < 0.001) return still;
    return blend(still, {
      hips: { x: 0, y: y + Math.cos(step * 2) * 0.012, z: hz }, turn, tilt: { x: x * 0.08, z: -0.42 }, face: 0.05, lean: { x: x * 0.12, z: -0.92 + z * 0.06 },
      L: walk(-1, step), R: walk(1, step + PI), hand: { x: -0.05, y: 0.36 + Math.sin(step) * 0.03, z: -0.3 },
    }, smooth(go * 1.6));
  }

  // Staggered: flung back from the waist, with the hips still over feet that have been knocked far apart, left one first.
  // The arms are in ARMS below. s.kick is 1 as it hits them and soon dies away, and they rock a little while they fight for balance
  function reeling(s, tall, size) {
    const { kick, fly, rock } = s, slow = Math.sin(rock * 2.3), late = Math.sin(rock * 2.3 - 0.9);
    return {
      hips: { x: -0.055 + slow * 0.018, y: tall - (0.13 + s.dip * 0.5 + 0.02 * kick) * size + 0.05 * fly, z: -0.06 },
      turn: 0.11, tilt: { x: 0.02 + slow * 0.015, z: 0.28 + 0.06 * kick }, face: 0.03, lean: { x: 0.085 + late * 0.05, z: 0.61 + 0.2 * kick + 0.035 * Math.sin(rock * 3.1) },
      L: { x: -0.232 * size, z: -0.314 * size, up: 0.12 * fly, turn: 0.04, tx: 0, tz: 0.25 * fly, flat: 1, out: 0.29 },
      R: { x: 0.267 * size, z: 0.29 * size, up: 0.03 * fly, turn: -0.22, tx: 0, tz: -0.5 * fly, flat: 1, out: 0.64 },
    };
  }

  // In the grip of the kraken, with its arm round their hips: bent back over it, legs kicking at nothing, the free hand pushing at the coils
  function dangling(s, tall, size) {
    const t = s.rock * 6.1, a = Math.sin(t), b = Math.sin(t * 0.63 + 1.2), c = Math.sin(t * 0.37);
    const foot = (k, q) => ({ x: k * (0.13 + 0.03 * b) * size, z: (0.06 - q * 0.27) * size, up: (0.1 + 0.16 * (1 - q)) * size, turn: -k * 0.12, tx: 0, tz: -0.75, flat: 0.55, out: 0.28 });
    return {
      hips: { x: c * 0.03, y: tall - 0.01, z: 0.02 * b }, turn: c * 0.14, tilt: { x: c * 0.06, z: 0.1 + b * 0.05 }, face: -c * 0.16, lean: { x: -c * 0.1, z: 0.24 + a * 0.05 },
      L: foot(-1, a), R: foot(1, -a), hand: { x: -0.25 * size, y: tall + (0.06 + 0.02 * a) * size, z: -0.3 * size },
    };
  }

  // Off the floor: both knees pulled up, one foot reaching for the landing
  function tucked(way, go, lead) {
    const x = -Math.sin(way), z = -Math.cos(way), left = (1 + lead) / 2;
    const out = (k) => ({ x: x * 0.36 * go + k * 0.1, z: -0.04 + z * mix(0.06, 0.38, go), up: 0.14, turn: 0, tx: 0, tz: 0.2 * -z, flat: 0.5, out: 0.25 });
    const under = (k) => ({ x: k * 0.11 - x * 0.05, z: -0.01, up: 0.09, turn: -k * 0.2, tx: 0, tz: -0.35, flat: 0.6, out: 0.35 }); // not behind the hips, or the knee would have to swing right over to land
    return {
      hips: { x: 0, y: 0.42, z: 0.15 }, turn: 0, tilt: { x: 0, z: -0.25 }, face: 0, lean: { x: -x * 0.1 * go, z: -0.7 },
      L: blend(under(-1), out(-1), left), R: blend(out(1), under(1), left), hand: { x: -0.2, y: 0.42, z: -0.3 },
    };
  }

  // ---------- Fitting a body to a pose ----------
  let T, soft = 1, DOWN, UP, X, ARMS, a, c, d, e, hips, ankle, dir, line, spare, pelvis, inverse, chest, chestWas, headWas, armL, armR, sole, shin, plant, roll;
  function init() {
    T = window.THREE;
    [a, c, d, e, hips, ankle, dir] = Array.from({ length: 7 }, () => new T.Vector3());
    [line, spare, pelvis, inverse, chest, chestWas, headWas, armL, armR, sole, shin, plant, roll] = Array.from({ length: 13 }, () => new T.Quaternion());
    DOWN = new T.Vector3(0, -1, 0); UP = new T.Vector3(0, 1, 0); X = new T.Vector3(1, 0, 0);
    // Someone staggered: which way each part of their arms points, as [right, up, back]. The sword trails, and the other hand is open, thumb down
    ARMS = { R: armOf([0.57, -0.81, 0.14], [0.55, -0.83, -0.08], null, [0.5, -0.565, 0.655]), L: armOf([-0.84, -0.51, -0.18], [-0.75, -0.4, -0.53], [-0.91, -0.06, -0.4], [-0.19, -0.89, -0.41]) };
  }
  // An arm out of that: upper half, lower half, fingers (or nothing, for a fist) and whatever is at the thumb's end of it
  function armOf(upper, lower, fingers, thumb) {
    const v = (q) => new T.Vector3(...q).normalize(), u = v(upper), f = v(lower), turned = (x, y) => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y)));
    const side = u.clone().cross(f).normalize(), arm = turned(side, u.clone().negate()), elbow = new T.Quaternion().setFromAxisAngle(X, u.angleTo(f)), back = v(thumb).negate();
    const y = v(fingers || lower).negate(); // a fist turns as little as it can
    if (fingers) back.addScaledVector(y, -back.dot(y)).normalize(); else y.addScaledVector(back, -y.dot(back)).normalize();
    return { arm, elbow, hand: arm.clone().multiply(elbow).invert().multiply(turned(y.clone().cross(back), y)) };
  }
  // Where the thumb of an open hand points, from its fingers (6 to 8) and the way its palm faces (9 to 11)
  const facing = (q, n) => { const k = n === 'L' ? 1 : -1, [x, y, z] = [q[6], q[7], q[8]], [u, v, w] = [q[9], q[10], q[11]]; return [k * (v * z - w * y), k * (w * x - u * z), k * (u * y - v * x)]; };
  const KEEP = ['rig', 'chest', 'head', 'armL', 'armR', 'elbowL', 'elbowR', 'handL', 'handR', 'legL', 'legR', 'kneeL', 'kneeR', 'footL', 'footR'];

  // Leaning towards (x, z) by the length of that, after turning left by `turn`
  function lean(q, x, z, turn) {
    const by = Math.hypot(x, z);
    q.setFromAxisAngle(a.set(z, 0, -x).divideScalar(by || 1), by);
    return q.multiply(spare.setFromAxisAngle(UP, turn));
  }

  // Bend a limb so it ends at `to`, measured from its joint in the space that joint is in. way: 1 for knees,
  // -1 for elbows. turn swings the bend round. A knee also needs clear, how high the hip is, to stay off the floor by
  // falling to the side, and was, how far round it is already. Returns how far round it went.
  function bend(upper, lower, l2, to, way, turn, clear, was) {
    const l1 = -lower.position.y, far = clamp(to.length(), Math.abs(l1 - l2) + 0.03, l1 + l2 - 0.003);
    const p = Math.acos(clamp((l1 * l1 + far * far - l2 * l2) / (2 * l1 * far), -1, 1)), r = Math.acos(clamp((l2 * l2 + far * far - l1 * l1) / (2 * l2 * far), -1, 1));
    line.setFromUnitVectors(DOWN, dir.copy(to).normalize());
    if (clear !== undefined) {
      const f = d.set(0, 0, -1).applyQuaternion(line).applyQuaternion(pelvis).y, s = d.set(-1, 0, 0).applyQuaternion(line).applyQuaternion(pelvis).y;
      const need = (0.075 - clear - d.copy(dir).applyQuaternion(pelvis).y * l1 * Math.cos(p)) / Math.max(1e-4, l1 * Math.sin(p)), most = Math.hypot(f, s) || 1e-4, mid = Math.atan2(s, f);
      if (Math.cos(turn - mid) * most < need) { // to whichever side is closer to where it was, so it can't flip over
        const w = Math.acos(clamp(need / most, -1, 1)), one = mid + w, two = mid - w;
        turn += wrap((Math.abs(wrap(one - was)) < Math.abs(wrap(two - was)) ? one : two) - turn) * smooth(most * 3 - 0.4); // straight above the foot, turning it makes no difference
      }
      turn = was + wrap(turn - was) * soft;
    }
    upper.quaternion.copy(line).multiply(spare.setFromAxisAngle(UP, turn)).multiply(spare.setFromAxisAngle(X, way * p));
    lower.quaternion.setFromAxisAngle(X, -way * (p + r));
    return turn;
  }

  // How far a boot reaches from the ankle: down, or towards (x, y, z). s: heel, toe, depth, half width
  function reaches(q, s, x = 0, y = -1, z = 0) {
    d.set(x, y, z).applyQuaternion(spare.copy(q).invert());
    return Math.abs(d.x) * s[3] - d.y * s[2] + Math.max(d.z * s[0], d.z * s[1]);
  }

  // Move from the standing pose the figure is in to pose P, w of the way
  function fit(v, b, P, w, free) {
    const j = v.joints, low = v.low, tall = j.legL.position.y, twist = j.chest.rotation.y;
    chestWas.copy(j.chest.quaternion); headWas.copy(chestWas).multiply(j.head.quaternion);
    armL.copy(chestWas).multiply(j.armL.quaternion); armR.copy(chestWas).multiply(j.armR.quaternion);
    const drop = j.rig.position.y;

    hips.set(P.hips.x * w, mix(tall + drop, P.hips.y, w) - Math.min(0.13, Math.hypot(low.rx, low.rz) * 0.17) * w, P.hips.z * w); // deeper in the knees on a hill, for the foot further down
    lean(pelvis, P.tilt.x, P.tilt.z, P.turn); pelvis.slerp(spare.identity(), 1 - w);
    j.rig.quaternion.copy(pelvis);
    j.rig.position.copy(hips).sub(d.set(0, tall, 0).applyQuaternion(pelvis));
    inverse.copy(pelvis).invert();

    for (const n of ['L', 'R']) {
      const f = P[n], leg = j[`leg${n}`], knee = j[`knee${n}`], foot = j[`foot${n}`], s = foot.userData.sole, l1 = -knee.position.y, l2 = -foot.position.y;
      const swing = leg.rotation.x, shinWas = swing + knee.rotation.x, soleWas = shinWas + foot.rotation.x; // where the standing pose has this foot
      const wy = tall + drop - Math.cos(swing) * l1 - Math.cos(shinWas) * l2, wz = -Math.sin(swing) * l1 - Math.sin(shinWas) * l2;
      a.set(leg.position.x, 0, 0).applyQuaternion(pelvis).add(hips); // the hip joint
      const hx = a.x, hy = a.y, hz = a.z, want = (n === 'L' ? f.out : -f.out) * w;
      let out = 0;
      lean(plant, f.tx, f.tz, f.turn);
      if (low.wall) plant.premultiply(lean(roll, -low.wx * ROLL * low.wall, -low.wz * ROLL * low.wall, 0));
      for (let pass = 0; pass < 2; pass++) { // the second knows which way the shin ended up
        sole.copy(plant);
        if (pass) sole.slerp(shin, 1 - f.flat);
        const hill = (f.x * low.rx + f.z * low.rz) * w, rest = f.up + hill + reaches(sole, s);
        sole.slerp(spare.setFromAxisAngle(X, soleWas), 1 - w);
        ankle.set(mix(leg.position.x, f.x, w), mix(wy, rest, w), mix(wz, f.z, w));
        if (b.grounded) ankle.y = Math.max(ankle.y, hill + reaches(sole, s));
        if (low.wall) { const r = reaches(sole, s, low.wx, 0, low.wz) * low.wall; ankle.x -= low.wx * r; ankle.z -= low.wz * r; } // the boot touches the wall, not the ankle
        ankle.x -= hx; ankle.y -= hy; ankle.z -= hz;
        out = bend(leg, knee, l2, ankle.applyQuaternion(inverse), 1, want, hy + low.wall, low.knee[n]); // no floor to keep off on a wall
        shin.copy(pelvis).multiply(leg.quaternion).multiply(knee.quaternion);
      }
      foot.quaternion.copy(shin).invert().multiply(sole);
      low.knee[n] = out;
    }

    lean(chest, P.lean.x, P.lean.z + low.bow, P.face + twist); chest.slerp(chestWas, 1 - w);
    j.chest.quaternion.copy(inverse).multiply(chest);
    c.copy(j.chest.position).applyQuaternion(pelvis).add(j.rig.position); // the waist
    inverse.copy(chest).invert(); // from here on, into the chest's space

    // The head stays level, and the neck takes half the bend
    headWas.slerp(spare.setFromAxisAngle(X, (b.pitch || 0) * 0.7 - low.nose), w);
    if (low.jig > 0.001) { const { yaw, chin, tip } = low.dance; headWas.slerp(line.setFromAxisAngle(UP, yaw).multiply(spare.setFromAxisAngle(X, chin)).multiply(spare.setFromAxisAngle(d.set(0, 0, 1), -tip)), low.jig); }
    j.head.quaternion.copy(inverse).multiply(headWas);
    const up = j.head.position.y;
    j.head.position.lerp(d.set(0, 0.22, 0).applyQuaternion(spare.identity().slerp(j.head.quaternion, 0.5)).add(e.set(0, up - 0.22, 0)), w);

    // Weapons keep pointing where they were, however the body leans
    j.armR.quaternion.copy(inverse).multiply(armR);
    j.armL.quaternion.copy(inverse).multiply(armL);
    if (free > 0.001) {
      const arm = j.armL, elbow = j.elbowL, hand = j.handL;
      armL.copy(arm.quaternion); armR.copy(elbow.quaternion);
      a.copy(arm.position).applyQuaternion(chest).add(c); // the shoulder
      e.set(P.hand.x, P.hand.y - a.y, P.hand.z);
      const past = Math.max(0, (a.x + e.x) * low.wx + (a.z + e.z) * low.wz - GAP + 0.09) * low.wall; // not into a wall, however wide their shoulders are
      e.x -= low.wx * past; e.z -= low.wz * past;
      bend(arm, elbow, -hand.position.y, e.applyQuaternion(inverse), -1, -0.5 + Math.max(0, -low.wx) * low.wall);
      arm.quaternion.slerp(armL, 1 - free); elbow.quaternion.slerp(armR, 1 - free);
      hand.quaternion.slerp(spare.identity(), free);
    }
    if (low.flung > 0.001) for (const [n, k] of [['R', 1], ['L', -1]]) {
      if (n === 'L' && b.rope) continue; // holding on to it
      const A = ARMS[n], w = low.flung, lift = k * (0.32 * low.kick + 0.065 * Math.sin(low.rock * 2.3 + k)); // flies up, and sinks back
      j[`arm${n}`].quaternion.slerp(line.copy(inverse).multiply(spare.setFromAxisAngle(d.set(0, 0, 1), lift)).multiply(A.arm), w);
      j[`elbow${n}`].quaternion.slerp(A.elbow, w); j[`hand${n}`].quaternion.slerp(low.grips[n] ? spare.identity() : A.hand, w); // a gun stays in line with the arm
    }
    if (low.jig > 0.001) for (const n of ['R', 'L']) { // dancing: see emotes.js
      if (n === 'L' && b.rope) continue;
      const { [n]: q, arms, old, over } = low.dance, A = arms[n] = armOf(q.slice(0, 3), q.slice(3, 6), q.slice(6, 9), facing(q, n));
      if (old && old.arms[n]) { // straight from another dance: as far off as the arm was at that moment, and then less and less
        if (!old.off[n]) { old.off[n] = {}; for (const k in A) old.off[n][k] = A[k].clone().invert().multiply(old.arms[n][k]); }
        for (const k in A) A[k].multiply(spare.identity().slerp(old.off[n][k], 1 - over));
      }
      j[`arm${n}`].quaternion.slerp(line.copy(inverse).multiply(A.arm), low.jig);
      j[`elbow${n}`].quaternion.slerp(A.elbow, low.jig); j[`hand${n}`].quaternion.slerp(A.hand, low.jig);
    }
    low.hips.copy(hips); low.pelvis.copy(pelvis); low.chest.copy(chest);
    a.copy(DOWN).applyQuaternion(chest).applyQuaternion(spare.copy(headWas).invert()); // the line of the back, as the head sees it
    low.nape = Math.min(0, Math.atan2(-a.z, -a.y));
  }

  // ---------- A rifle in both hands ----------
  // The stock goes to the right shoulder and the barrel along the aim, however the body leans, and the arms follow from that.
  // Seen from the hand on the grip, for a rifle of full size: how far up and back the end of the stock is, the other grip and the magazine
  const STOCK = [0.055, 0.244], FRONT = [-0.008, -0.37], MAG = [-0.1, -0.16];
  // Puts a hand somewhere. at, q: where and how it is turned, as the chest sees it. turn: which way the elbow falls. w: how much of the way
  function grasp(j, n, at, q, turn, w) {
    const arm = j[`arm${n}`], elbow = j[`elbow${n}`], hand = j[`hand${n}`];
    armL.copy(arm.quaternion); armR.copy(elbow.quaternion);
    bend(arm, elbow, -hand.position.y, e.copy(at).sub(arm.position), -1, turn);
    plant.copy(arm.quaternion).multiply(elbow.quaternion).invert().multiply(q);
    arm.quaternion.slerp(armL, 1 - w); elbow.quaternion.slerp(armR, 1 - w); hand.quaternion.slerp(plant, w);
  }
  // aim: how far up it points. w: how much of all this. left: the same for the left hand, which lets go for the rope. mag: how far
  // that hand has gone to the magazine, with the rifle tipped towards it, and pull: how far it has drawn it out. sag: how far the
  // barrel has dropped, and swung aside, with only one hand on it
  function shoulder(v, aim, w, left, mag = 0, pull = 0, sag = 0) {
    const j = v.joints, size = v.weapons[0].scale.x;
    sole.copy(j.rig.quaternion).multiply(j.chest.quaternion).invert().multiply(spare.setFromAxisAngle(UP, -0.22 * sag)).multiply(spare.setFromAxisAngle(X, aim - 0.3 * mag - clamp(aim + 0.35, 0, 0.45) * sag)).multiply(spare.setFromAxisAngle(d.set(0, 0, 1), -0.35 * mag)); // the way it points, as the chest sees it
    a.set(0, -STOCK[0], -STOCK[1]).multiplyScalar(size).applyQuaternion(sole).add(d.set(j.armR.position.x - 0.05, 0.33, -0.07)); // from the hollow of the shoulder
    c.set(0, mix(FRONT[0], MAG[0], mag) - 0.2 * pull, mix(FRONT[1], MAG[1], mag) + 0.12 * pull).multiplyScalar(size).applyQuaternion(sole).add(a);
    const far = d.copy(c).sub(j.armL.position).length() + j.elbowL.position.y + j.handL.position.y + 0.01; // more than the left arm is long: all of it comes closer
    if (far > 0) { d.setLength(far * left); a.sub(d); c.sub(d); }
    grasp(j, 'R', a, shin.copy(sole).multiply(spare.setFromAxisAngle(X, PI / 2)), 0.7, w);
    if (left < w) j.armL.quaternion.premultiply(spare.setFromAxisAngle(UP, -v.low.kept.chest.y * (w - left))); // they stand side on, so the arm on the rope has to come round to it
    if (left > 0) grasp(j, 'L', c, shin.copy(sole).multiply(spare.setFromAxisAngle(UP, -0.5)).multiply(spare.setFromAxisAngle(X, PI / 2)), -0.5, left);
  }
  // What they are doing with it, worked out before the pose
  function carry(s, v, b, dt) {
    const on = b.type === 'remote' && !!v.loadout && v.loadout.gun === 'rifle' && b.weapon === 0 && !(b.parryAge < b.guardEnd) && b.state !== 'stagger' && !b.reeling && !b.emote;
    if (!on && s.both < 0.001) { s.both = s.fore = s.bow = s.clip = s.mag = s.pull = s.sag = 0; return false; }
    const up = Math.min(b.pitch || 0, b.rope ? 0.15 : 2) - s.nose; // looking up a rope doesn't drag it up too
    s.aim = on && s.both > 0.01 ? ease(s.aim, up, 30, dt) : up;
    s.both = ease(s.both, on ? 1 : 0, on ? 14 : 40, dt); s.fore = ease(s.fore, on && !b.rope ? 1 : 0, b.rope ? 22 : 12, dt);
    s.bow = clamp(s.aim, -1, 1) * 0.25 * s.both * (1 - s.w); // their back goes some of the way
      s.sag = ease(s.sag, on && b.rope && !(b.shotAge < 0.5) ? 1 : 0, b.rope && b.shotAge < 0.5 ? 30 : 10, dt); // too heavy for one hand, unless they are firing it
    s.clip = on && b.reloading && !b.rope ? Math.min(1, s.clip + dt / TV.C.guns.rifle.reload) : 0;
    s.mag = ease(s.mag, s.clip > 0 && s.clip < 0.8 ? 1 : 0, 15, dt); s.pull = ease(s.pull, s.clip > 0.2 && s.clip < 0.52 ? 1 : 0, 13, dt);
    return on;
  }

  // ---------- Loose clothes ----------
  // What cloth and feathers could sink into: the floor, and the wall they are on. Planes in their own space: which way each faces, and how far it is from between their feet
  function solid(s) {
    s.planes.length = 0;
    if (s.fly < 0.5 && (s.w > 0.02 || s.flung > 0.02 || s.jig > 0.02 || Math.abs(s.rx) + Math.abs(s.rz) > 0.2)) s.planes.push([-s.rx, 1, -s.rz, -0.015]);
    if (s.wall > 0.3) s.planes.push([-s.wx, 0, -s.wz, GAP - 0.03]);
  }
  // The same planes, as something hanging on one of their joints sees them
  function against(v, g) {
    if (!v.low || !v.low.planes.length) return v.low ? v.low.planes : [];
    spare.copy(g.quaternion); a.copy(g.position);
    for (let o = g.parent; o && o !== v.root; o = o.parent) { spare.premultiply(o.quaternion); a.applyQuaternion(o.quaternion).add(o.position); }
    spare.invert();
    return v.low.planes.map(([x, y, z, off]) => { d.set(x, y, z).normalize(); const far = d.dot(a) + off; d.applyQuaternion(spare); return [d.x, d.y, d.z, far]; });
  }
  const length = (g) => { // how far a piece hangs down
    if (!g.userData.len) { let y = 0.1; for (const m of g.children) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); y = Math.max(y, -m.geometry.boundingBox.min.y); } g.userData.len = y; }
    return g.userData.len;
  };
  // Where a coat or scarf goes in a low pose: angles for its joint, and how flat it lies. It trails behind
  // the way they are moving (ahead and side are speeds forward and to the left) and along the floor, not through it.
  function hang(v, g, ahead, side) {
    const s = v.low, coat = g.name === 'coat', hip = coat || g.name === 'gear', from = g.userData.on ? a.copy(g.position).setY(g.position.y - 0.9).applyQuaternion(s.pelvis).add(s.hips).y : hip ? s.hips.y : a.copy(g.position).applyQuaternion(s.chest).add(s.hips).y + 0.09;
    d.set(side, 0, Math.max(ahead, 0) + 2).normalize();
    const up = Math.max(Math.acos(clamp((from - 0.1) / length(g), 0, 1)), Math.min(1.2, Math.hypot(ahead, side) * 0.06));
    d.multiplyScalar(Math.sin(up)); d.y = -Math.cos(up);
    d.applyQuaternion(spare.copy(hip ? s.pelvis : s.chest).invert());
    const k = coat ? 0.6 * Math.sin(up) / (d.x * d.x + d.z * d.z || 1) : 0, sx = 1 - k * d.x * d.x, sz = 1 - k * d.z * d.z;
    let x = Math.atan2(-d.z, -d.y);
    if (!hip) x = g.position.z < 0 ? clamp(x, 0, 1.3) : clamp(x, -1.4, 0.12); // lies on the chest or the back, not in it
    return { x, z: Math.asin(clamp(d.x, -1, 1)), sx, sz };
  }

  // How short the tails of a coat have to be to stay off the floor when somebody dips on their feet
  const gathered = (v, g) => clamp((v.low.hips.y - 0.02) / length(g), 0.85, 1);

  // Angles that let something hang straight down when the hips lean, or the chest
  function plumb(v, from = v.low.pelvis) {
    d.copy(DOWN).applyQuaternion(spare.copy(from).invert());
    return { x: Math.atan2(-d.z, -d.y), z: Math.atan2(d.x, -d.y) };
  }

  // ---------- Every frame ----------
  function unbend(s, j) {
    if (!s.kept) return;
    for (const n of KEEP) j[n].rotation.copy(s.kept[n]);
    j.rig.position.set(0, s.kept.y, 0); j.head.position.copy(s.kept.at);
    s.kept = null;
  }
  // Forget what somebody was up to, for a figure nobody sees for a while
  function rest(v) { unbend(v.low, v.joints); v.low = null; }
  // Before the standing pose: put back what it left last time, and see what they are up to now
  function track(v, b, dt) {
    if (!T) init();
    const s = v.low || (v.low = {
      w: 0, slide: 0, air: 0, wall: 0, nx: 1, nz: 0, wx: -1, wz: 0, climb: 0, at: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], held: 0, go: 0, way: 0, lead: -1, side: -1, step: 0, free: 1, kept: null, nape: 0, knee: { L: 0, R: 0 }, hips: new T.Vector3(), pelvis: new T.Quaternion(), chest: new T.Quaternion(),
      run: 0, plant: 1, fly: 0, dash: 0, fall: 0, dip: 0, vy: 0, hop: 1, brace: 0, speed: 0, tx: 0, tz: 0, far: 0, x: 0, z: -1, rev: 0, back: 0, turn: 0, sx: 0, sz: 0, px: 0, pz: 0,
      reel: 0, flung: 0, kick: 0, rock: 0, jig: 0, emote: null, beat: 0, old: null, over: 0, dance: null, grips: {}, planes: [], rope: false, gx: 0, gz: 0, rx: 0, rz: 0, lie: 0, nose: 0,
      both: 0, fore: 0, aim: 0, bow: 0, clip: 0, mag: 0, pull: 0, sag: 0,
    }), j = v.joints;
    unbend(s, j);
    const down = b.h < 1.5, vx = b.vel.x, vz = b.vel.z, sp = Math.hypot(vx, vz), cos = Math.cos(b.yaw), sin = Math.sin(b.yaw);
    const fresh = s.w < 0.03, still = s.run < 0.03;
    if (fresh && still && !s.jig) s.knee.L = s.knee.R = 0;
    soft = 1 - Math.exp(-dt * 24);
    if (sp > 0.4) { const to = Math.atan2(vz * sin - vx * cos, -vx * sin - vz * cos); s.way = fresh ? to : wrap(s.way + wrap(to - s.way) * (1 - Math.exp(-dt * 15))); }
    const left = Math.sin(s.way);
    if (left > (s.side > 0 ? 0.05 : 0.35)) s.side = 1; else s.side = -1; // the right leg leads unless they go left
    s.lead = fresh ? s.side : ease(s.lead, s.side, 13, dt);
    const ramp = (i, on, secs, snap) => { s.at[i] = snap ? +!!on : clamp(s.at[i] + (on ? dt : -dt) / secs, 0, 1); return smooth(s.at[i]); };
    s.w = ramp(0, down, down ? 0.15 : 0.18); s.slide = ramp(1, b.sliding, 0.17, fresh); s.air = ramp(2, !b.grounded, 0.17, fresh);
    s.go = ease(s.go, clamp(sp / 4.5, 0, 1), 10, dt);
    // The hill they are on: how much it rises, in the world and in their own space. In a slide they lie along it (see syncBots in
    // render.js), and on their feet each foot finds the ground where it is
    const W = TV.World, hill = W.land && b.grounded && Math.abs(b.pos.y - W.groundAt(b.pos.x, b.pos.z)) < 0.3 ? W.slope(b.pos.x, b.pos.z) : FLAT;
    s.gx = ease(s.gx, clamp(hill.x, -1.2, 1.2), 12, dt); s.gz = ease(s.gz, clamp(hill.z, -1.2, 1.2), 12, dt); s.lie = s.slide * s.w;
    s.rx = (s.gx * cos - s.gz * sin) * (1 - s.lie); s.rz = (s.gx * sin + s.gz * cos) * (1 - s.lie);
    s.nose = Math.atan(-(s.gx * sin + s.gz * cos)) * s.lie; // how far that tips them back. Head and gun make up for it
    const reel = b.reeling && !b.wall; // somebody on a wall keeps running along it
    s.rope = !!b.rope;
    const rifle = carry(s, v, b, dt);
    s.free = ease(s.free, rifle || b.rope || b.reloading || b.parryAge < b.guardEnd || reel ? 0 : 1, 14, dt);

    // On their feet: the stride they are taking, as a direction and a length in their own space. Turning back on themselves
    // brings their feet together first, and then out the other way.
    const to = { x: (vx * cos - vz * sin) / (sp || 1), z: (vx * sin + vz * cos) / (sp || 1) }, long = reach(sp, to);
    s.tx = ease(s.tx, to.x * long, 14, dt); s.tz = ease(s.tz, to.z * long, 14, dt); s.far = Math.hypot(s.tx, s.tz); s.speed = ease(s.speed, sp, 14, dt);
    if (s.far > 0.02) { s.x = s.tx / s.far; s.z = s.tz / s.far; }
    const way = Math.atan2(-s.x, -s.z), braced = b.state === 'windup' || b.state === 'guard';
    if (Math.abs(way) > 1.95) s.rev = 1; else if (Math.abs(way) < 1.7) s.rev = 0; // backing off. The gap stops it dithering when they go sideways
    const turn = (s.rev ? wrap(way - PI) : way) * mix(0.35, 0.65, smooth((s.speed - 1.5) / 4));
    s.back = still ? s.rev : ease(s.back, s.rev, 11, dt); s.turn = still ? turn : ease(s.turn, turn, 12, dt);
    s.brace = ease(s.brace, braced ? 1 : 0, 14, dt);
    if (s.fly < 0.02 && s.dash < 0.02 || s.wall > 0.98) s.hop = Math.cos(s.step + 0.4) * (1 - 2 * s.rev) > 0 ? 1 : -1; // whichever leg is in front as they take off
    const first = s.hop * (1 - 2 * s.rev) > 0 ? 0 : PI; // and comes down first
    if (!b.grounded) s.vy = b.vel.y;
    else if (s.vy) { // their knees give as they land, on the leg that is ahead
      s.dip = clamp(-s.vy * 0.011, 0, 0.15); s.vy = 0;
      if (s.fly > 0.98 && s.wall < 0.02) s.step = first;
    }
    if (b.wall) { [s.nx, s.nz] = b.wall; if (s.fly > 0.5 && s.wall < 0.02) s.step = first; }
    s.wx = s.nz * sin - s.nx * cos; s.wz = -s.nx * sin - s.nz * cos;
    s.wall = ramp(6, b.wall, b.wall ? 0.13 : 0.16, still); s.climb = ease(s.climb, clamp(b.vel.y / Math.max(sp, 4), -0.4, 0.4), 12, dt);
    s.dip = ease(s.dip, 0, 9, dt); s.fall = ease(s.fall, smooth((-b.vel.y - 1) / 7), 10, dt);
    s.fly = ramp(3, !b.grounded, b.grounded ? 0.12 : 0.14, still); s.dash = ramp(4, b.grounded && sp > 18, 0.09, still);
    if (reel) { if (!s.at[7]) { s.kick = b.brokenT > 0.3 ? 0 : 1; s.rock = 0; } s.kick *= Math.exp(-dt / 0.17); }
    s.rock += dt; s.reel = ramp(7, reel, reel ? 0.1 : 0.24); s.held = ramp(9, b.held, b.held ? 0.13 : 0.22);
    if (b.emote) {
      const { id, t } = b.emote;
      if (s.jig && (id !== s.emote || Math.abs(t - s.beat) > 0.5)) { s.old = { id: s.emote, t: s.beat, arms: (s.dance || {}).arms || {}, off: {} }; s.over = 0; } // straight from one dance into another
      s.emote = id; s.beat = t;
    } else s.beat += dt; // it goes on in time while they are getting out of it
    if (s.old) { s.old.t += dt; s.over += dt / 0.25; if (s.over >= 1 || !s.jig) s.old = null; }
    s.jig = ramp(8, b.emote, b.emote ? 0.22 : 0.2);
    if (s.jig) soft = 1; // a dance is smooth as it is, and anything slower would be out of time
    const want = b.state === 'lunge' || reel ? 0 : b.grounded ? Math.max(smooth(s.speed / 1.3), smooth(s.dip * 20)) : 1;
    s.at[5] += clamp(want - s.at[5], -dt / 0.16, dt / 0.13); s.run = smooth(s.at[5]);
    // Leaning into it as they speed up, and back as they stop
    s.sx = ease(s.sx, vx, 6, dt); s.sz = ease(s.sz, vz, 6, dt);
    const dx = vx - s.sx, dz = vz - s.sz, push = 0.011 * Math.min(1, 18 / (Math.hypot(dx, dz) || 1));
    s.px = ease(s.px, (dx * cos - dz * sin) * push, 16, dt); s.pz = ease(s.pz, (dx * sin + dz * cos) * push, 16, dt);

    const pace = 2 * PI * Math.min(3, sp * contact(sp) / Math.max(0.12, long) / legs(j));
    s.step = (s.step + dt * mix(pace, PI * 0.5 * sp / stride(s.go), s.w * (1 - s.wall))) % (2 * PI);
    v.walk = s.step + PI / 2 + 0.4; // its sine is how far ahead the left leg is
    return s.w;
  }
  const FLAT = { x: 0, z: 0 };
  const legs = (j) => (-j.kneeL.position.y - j.footL.position.y) / 0.81;

  // After it: bend that into whatever they are doing
  function pose(v, b) {
    const s = v.low, j = v.joints, feet = s.w + (1 - s.w) * s.run, up = 1 - (1 - feet) * (1 - (s.flung = s.reel * (1 - s.w))) * (1 - s.held), all = 1 - (1 - up) * (1 - s.jig);
    solid(s);
    if (all < 0.001) { s.pelvis.identity(); s.chest.identity(); }
    if (all < 0.001 && s.both < 0.001) return;
    s.kept = { y: j.rig.position.y, at: j.head.position.clone() };
    for (const n of KEEP) s.kept[n] = j[n].rotation.clone();
    if (all >= 0.001) whole(v, b, all, up, feet);
    if (s.both >= 0.001) shoulder(v, s.aim, s.both, Math.min(s.both, s.fore), s.mag, s.pull, s.sag);
  }
  function whole(v, b, all, up, feet) {
    const s = v.low, j = v.joints;
    const run = s.w > 0.999 || s.run < 0.001 ? null : upright(s, j.legL.position.y, legs(j));
    let P = s.w < 0.001 ? run : s.slide > 0.995 ? null : crouching(s.way, s.go, s.step);
    if (s.w >= 0.001) {
      if (P && s.air > 0.005) P = blend(P, tucked(s.way, s.go, s.lead), s.air);
      if (s.slide > 0.005) { const S = sliding(s.way, s.lead); P = P ? blend(P, S, s.slide) : S; }
      if (run) P = { ...blend(run, P, s.w / feet), hand: P.hand };
    }
    if (s.wall > 0.005) { const W = walling(s, j.legL.position.y, legs(j)); P = !P || s.wall > 0.995 ? W : { ...blend(P, W, s.wall), hand: P.hand ? blend(P.hand, W.hand, s.wall) : W.hand }; }
    if (s.held > 0.001) { const D = dangling(s, j.legL.position.y, legs(j)); P = P ? { ...blend(P, D, Math.max(s.held, 1 - feet)), hand: D.hand } : D; }
    if (!P && s.jig <= 0.001 || s.flung > 0.001) { const R = reeling(s, j.legL.position.y, legs(j)); P = P ? { ...blend(R, P, 1 - s.flung / up), hand: P.hand } : R; }
    if (s.jig > 0.001) { const D = s.dance = dancing(s, j.legL.position.y, legs(j)); P = P ? { ...blend(D.body, P, 1 - s.jig / all), hand: P.hand } : D.body; }
    fit(v, b, P, all, P.hand ? s.free * Math.max(s.w, s.wall, s.held) : 0); // on their feet the free hand has nowhere to be
  }
  // Where a dance has them by now, or somewhere between that and the one they were doing before
  function dancing(s, tall, size) {
    const { L, R, fists, ...now } = TV.Emotes.pose(s.emote, s.beat, tall, size); if (!s.old) return { ...now, L, R, fists, arms: {} };
    const arms = { L: [...L], R: [...R], arms: {}, old: s.old, over: smooth(s.over) }, old = TV.Emotes.pose(s.old.id, s.old.t, tall, size);
    return { ...blend(now, old, 1 - arms.over), ...arms, fists: arms.over < 0.5 ? old.fists : fists }; // the arms go over in fit()
  }
  function upright(s, tall, size) {
    let P = s.fly > 0.995 ? null : running(s, tall, size);
    if (P && s.dash > 0.005) P = blend(P, dashing(s, tall, size), s.dash);
    if (s.fly > 0.005) { const F = leaping(s, tall, size); P = P ? blend(P, F, s.fly) : F; }
    return P;
  }

  TV.Stance = { track, rest, pose, shoulder, hang, gathered, plumb, against };
})();

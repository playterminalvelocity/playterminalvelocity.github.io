// Characters exported from VRoid Studio (.vrm). tools/add-character.ps1 turns a .vrm into a script
// in models/, because pages opened straight from a folder can't read other kinds of file.
// The game animates a plain stand-in skeleton, and the character's own bones follow it.
(() => {
  let T;
  const cast = {}, HEIGHT = 1.88;
  const RIG = { // stand-in joint: [VRM bone, parent joint]
    rig: ['hips', null], chest: ['spine', 'rig'], head: ['head', 'chest'],
    armL: ['leftUpperArm', 'chest'], elbowL: ['leftLowerArm', 'armL'], handL: ['leftHand', 'elbowL'],
    armR: ['rightUpperArm', 'chest'], elbowR: ['rightLowerArm', 'armR'], handR: ['rightHand', 'elbowR'],
    legL: ['leftUpperLeg', 'rig'], kneeL: ['leftLowerLeg', 'legL'], footL: ['leftFoot', 'kneeL'],
    legR: ['rightUpperLeg', 'rig'], kneeR: ['rightLowerLeg', 'legR'], footR: ['rightFoot', 'kneeR'],
  };
  const ORDER = Object.keys(RIG), DOWN = [0, -1, 0];

  // Standard materials become the game's cloth shading, so these characters are lit like the others
  function dress(root) {
    const swap = new Map();
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.frustumCulled = false;
      o.geometry.morphAttributes = {}; o.morphTargetInfluences = undefined; o.morphTargetDictionary = undefined; // facial expressions aren't used
      const one = (m) => {
        if (!swap.has(m)) {
          const c = TV.Figures.cloth({ map: m.map, color: m.color.clone().multiplyScalar(0.72), transparent: m.transparent, alphaTest: m.alphaTest, side: m.side, depthWrite: m.depthWrite });
          c.name = m.name; c.userData.own = true;
          swap.set(m, c);
        }
        return swap.get(m);
      };
      o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
    });
  }

  function prepare(gltf) {
    const ext = gltf.parser.json.extensions || {}, old = ext.VRM, now = ext.VRMC_vrm;
    if (!old && !now) throw new Error('not a VRM character');
    const list = old ? Object.fromEntries(old.humanoid.humanBones.map((b) => [b.bone, b.node])) : Object.fromEntries(Object.entries(now.humanoid.humanBones).map(([k, b]) => [k, b.node]));
    const nodes = {};
    gltf.parser.associations.forEach((v, o) => { if (o.isObject3D && v.nodes !== undefined && !(o.isMesh && nodes[v.nodes])) nodes[v.nodes] = nodes[v.nodes] || o; });
    const bone = (n) => nodes[list[n]];
    for (const n of ORDER) if (!bone(RIG[n][0])) throw new Error(`missing bone ${RIG[n][0]}`);

    const root = new T.Group(), body = gltf.scene;
    root.add(body);
    if (now) body.rotation.y = Math.PI; // newer files face the other way
    dress(body);
    root.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(body), size = HEIGHT / (box.max.y - box.min.y);
    body.scale.multiplyScalar(size); body.position.y = -box.min.y * size;
    root.updateMatrixWorld(true);

    const at = (o) => o.getWorldPosition(new T.Vector3()), turn = (o) => o.getWorldQuaternion(new T.Quaternion());
    const rest = {}, keys = {}, place = { rig: [0, 0, 0] };
    // The stand-in has this character's proportions, so feet meet the floor however the knees bend. Its limbs hang straight down.
    for (const n of ORDER.slice(1)) {
      const p = at(bone(RIG[n][0])), up = RIG[n][1], from = up === 'rig' ? new T.Vector3() : at(bone(RIG[up][0]));
      place[n] = /^(elbow|hand|knee|foot)/.test(n) ? [0, -p.distanceTo(from), 0] : p.sub(from).toArray();
    }
    const sole = [0.07, -0.17, at(bone('leftFoot')).y, 0.04]; // see under() in stance.js
    // Fists: curl each finger joint down from the flat T-pose
    for (const [side, s] of [['left', 1], ['right', -1]]) for (const f of ['Index', 'Middle', 'Ring', 'Little']) for (const j of ['Proximal', 'Intermediate', 'Distal']) {
      const o = bone(side + f + j);
      if (!o) continue;
      const p = turn(o.parent), q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), s * (j === 'Distal' ? 0.8 : 1.25));
      keys[o.name] = p.clone().invert().multiply(q).multiply(p).multiply(o.quaternion);
    }
    // Rest directions with the arms hanging, as the stand-in's do
    for (const n of ORDER) rest[n] = turn(bone(RIG[n][0]));
    for (const s of ['L', 'R']) {
      const [a, e, h] = ['arm', 'elbow', 'hand'].map((k) => at(bone(RIG[k + s][0])));
      const down = (from, to) => new T.Quaternion().setFromUnitVectors(to.clone().sub(from).normalize(), new T.Vector3(...DOWN));
      const upper = down(a, e), fore = down(e, h);
      rest[`arm${s}`].premultiply(upper); rest[`elbow${s}`].premultiply(fore); rest[`hand${s}`].premultiply(fore);
    }
    // Helper bones that steer sleeves and joints: "aim" follows a limb's direction, "roll" shares its twist
    const helpers = [];
    gltf.parser.json.nodes.forEach((n, i) => {
      const c = n.extensions && n.extensions.VRMC_node_constraint && n.extensions.VRMC_node_constraint.constraint;
      if (!c || !nodes[i]) return;
      const o = nodes[i], kind = c.aim ? 'aim' : c.roll ? 'roll' : null, k = kind && c[kind], src = k && nodes[k.source];
      if (!src || kind === 'aim' && !(src.parent && src.parent.parent === o.parent)) return;
      const name = k.aimAxis || `Positive${k.rollAxis}`, axis = new T.Vector3(+name.endsWith('X'), +name.endsWith('Y'), +name.endsWith('Z')).multiplyScalar(name[0] === 'N' ? -1 : 1);
      helpers.push({ kind, bone: o.name, src: src.name, axis, weight: k.weight === undefined ? 1 : k.weight, rest: o.quaternion.clone(), srcRest: src.quaternion.clone().invert() });
    });
    helpers.sort((a, b) => (a.kind > b.kind ? 1 : -1));

    // How each bone's parent sits relative to the nearest bone we drive
    const link = {};
    const driven = new Map(ORDER.map((n) => [bone(RIG[n][0]), n]));
    for (const n of ORDER) {
      const parent = bone(RIG[n][0]).parent;
      let up = parent;
      while (up && !driven.has(up)) up = up.parent;
      const raw = up ? turn(up) : new T.Quaternion();
      link[n] = { from: up ? driven.get(up) : null, q: raw.invert().multiply(turn(parent)) };
    }
    for (const o of Object.keys(keys)) root.getObjectByName(o).quaternion.copy(keys[o]);

    // Things carried: a holder on each hand that turns exactly as the stand-in's hand does
    for (const s of ['L', 'R']) {
      const hand = bone(RIG[`hand${s}`][0]), mid = bone(`${s === 'L' ? 'left' : 'right'}MiddleProximal`), hold = new T.Group();
      hold.name = `hand${s}`;
      hold.quaternion.copy(rest[`hand${s}`]).invert();
      hold.scale.setScalar(1 / hand.getWorldScale(new T.Vector3()).x);
      if (mid) hold.position.copy(mid.position).multiplyScalar(0.9);
      hand.add(hold);
    }
    // The red eyes that warn of an attack
    const head = bone('head'), eyes = [bone('leftEye'), bone('rightEye')], pos = [];
    const spots = eyes[0] && eyes[1] ? eyes.map(at) : [-1, 1].map((s) => at(head).add(new T.Vector3(s * 0.035, 0.08, 0)));
    for (const p of spots) pos.push(p.add(new T.Vector3(0, 0, -0.035 * size)));
    const glow = new T.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, depthTest: true });
    glow.color.setRGB(4, 0.18, 0.25); glow.userData.own = true;
    const shape = new T.PlaneGeometry(0.05, 0.022).rotateY(Math.PI), P = [], I = [];
    pos.forEach((p, k) => {
      const q = shape.attributes.position;
      for (let i = 0; i < 4; i++) { const v = head.worldToLocal(new T.Vector3(q.getX(i) + p.x, q.getY(i) + p.y, q.getZ(i) + p.z)); P.push(v.x, v.y, v.z); }
      for (const i of shape.index.array) I.push(i + k * 4);
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I);
    const mark = new T.Mesh(g, glow);
    mark.name = 'eyes'; mark.visible = false; mark.renderOrder = 5;
    head.add(mark);

    root.userData.skinned = true;
    return { root, rest, link, helpers, bones: Object.fromEntries(ORDER.map((n) => [n, bone(RIG[n][0]).name])), place, sole, hips: at(bone('hips')), into: bone('hips').parent.matrixWorld.clone().invert() };
  }

  // Called by the scripts in models/
  function add(type, text) {
    cast[type] = { state: 'loading' };
    const raw = atob(text), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return parse(type, bytes.buffer);
  }
  async function parse(type, data) {
    T = window.THREE; TV.Figures.init();
    try {
      cast[type] = { ...prepare(await new window.THREEX.GLTFLoader().parseAsync(data, '')), state: 'ready' };
      TV.emit('character', { type });
    } catch (e) {
      cast[type] = { state: 'failed', why: String(e && e.message || e) };
      console.warn(`Could not load the VRoid character for ${type}: ${cast[type].why}`);
    }
    return cast[type].state;
  }
  function load() {
    for (const [type, file] of Object.entries(TV.C.characters)) {
      const s = document.createElement('script');
      s.src = file; s.async = true;
      s.onerror = () => { cast[type] = { state: 'failed', why: `${file} is missing` }; };
      document.head.append(s);
    }
  }

  function make(type) {
    const c = cast[type], root = window.THREEX.cloneSkinned(c.root), joints = {};
    for (const n of ORDER) {
      const parent = RIG[n][1];
      joints[n] = new T.Object3D();
      joints[n].name = /^hand/.test(n) ? '' : n; // "handL" is the holder on the real hand
      joints[n].position.set(...c.place[n]);
      if (/^foot/.test(n)) joints[n].userData.sole = c.sole;
      (parent ? joints[parent] : root).add(joints[n]);
    }
    const bones = Object.fromEntries(ORDER.map((n) => [n, root.getObjectByName(c.bones[n])]));
    const helpers = c.helpers.map((h) => ({ ...h, bone: root.getObjectByName(h.bone), src: root.getObjectByName(h.src) }));
    const want = {}, now = {}, q = new T.Quaternion(), d = new T.Vector3(), e = new T.Vector3();
    for (const n of ORDER) { want[n] = new T.Quaternion(); now[n] = new T.Quaternion(); }
    // Turn each real bone so it faces the way its stand-in does
    const pose = () => {
      for (const n of ORDER) {
        const parent = RIG[n][1], l = c.link[n];
        want[n].copy(joints[n].quaternion);
        if (parent) want[n].premultiply(want[parent]);
        now[n].copy(want[n]).multiply(c.rest[n]);
        q.copy(l.q);
        if (l.from) q.premultiply(now[l.from]);
        bones[n].quaternion.copy(q.invert()).multiply(now[n]);
      }
      for (const h of helpers) {
        if (h.kind === 'aim') {
          const limb = h.src.parent;
          d.copy(h.src.position).applyQuaternion(limb.quaternion).add(limb.position).sub(h.bone.position).normalize();
          q.setFromUnitVectors(e.copy(h.axis).applyQuaternion(h.rest), d).multiply(h.rest);
        } else {
          q.copy(h.srcRest).multiply(h.src.quaternion);
          const twist = e.set(q.x, q.y, q.z).dot(h.axis);
          q.set(h.axis.x * twist, h.axis.y * twist, h.axis.z * twist, q.w);
          if (q.lengthSq() < 1e-9) q.identity(); else q.normalize();
          q.premultiply(h.rest);
        }
        h.bone.quaternion.copy(h.rest).slerp(q, h.weight);
      }
      bones.rig.position.copy(c.hips).applyQuaternion(joints.rig.quaternion).add(joints.rig.position).applyMatrix4(c.into);
    };
    root.userData.pose = pose;
    pose();
    return { root, joints, sway: [], pose };
  }

  // Skeletons hold a texture each and some clothes have a shape of their own, so they need freeing with the body
  const free = (root) => root.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); if (o.isMesh && o.geometry.userData.own) o.geometry.dispose(); });

  TV.Vrm = { add, parse, load, make, free, ready: (type) => !!cast[type] && cast[type].state === 'ready', any: () => Object.values(cast).some((c) => c.state === 'ready') };
})();

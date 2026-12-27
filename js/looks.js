// What you can wear and carry: names, colours, kits and what has to be earned.
// The shapes themselves are in clothes.js, heads.js, crew.js and nocturne.js, under the same slots and ids.
(() => {
  // From head to toe. Slots with `none` can be left empty.
  const SLOTS = {
    hair: { name: 'Hair' }, hat: { name: 'Headwear', none: true }, face: { name: 'Face' }, extra: { name: 'Accessory', none: true }, mask: { name: 'Mask', none: true }, neck: { name: 'Neck', none: true },
    top: { name: 'Top' }, coat: { name: 'Jacket', none: true }, arms: { name: 'Arms', none: true }, legs: { name: 'Bottoms' }, feet: { name: 'Shoes' }, gear: { name: 'Gear', none: true },
  };
  const ITEMS = {
    hair: { static: 'Static Fringe', slip: 'Slipstream Ponytail', vesper: 'Vesper Lengths', road: 'Roadburn Slick-Back', buzz: 'Buzz Cut', crop: 'Crop', locs: 'Locs', twin: 'Twin Tails', sable: 'Sable Dreads', eulogy: 'Eulogy Curtains', seraph: 'Seraph Silver', lullaby: 'Lullaby Bedhead', stray: 'Stray\'s Hair', marrow: 'Marrow\'s Hair', hush: 'Hush\'s Hair', kestrel: 'Kestrel\'s Hair' },
    hat: { static: 'Static Headphones', slip: 'Slipstream Visor', vesper: 'Vesper Crown', road: 'Roadburn Goggles', beanie: 'Beanie', horns: 'Horns', ossuary: 'Ossuary Crown', eulogy: 'Eulogy Bandage', whiteout: 'Whiteout Cap', lullaby: 'Lullaby Nightcap', stray: 'Stray\'s Clip', hush: 'Hush\'s Hood' },
    face: { static: 'Black Tears', slip: 'Clear-Eyed', vesper: 'Porcelain', road: 'Patched Up', ossuary: 'Ossuary Paint', sable: 'Sable Smirk', eulogy: 'Eulogy Stare', whiteout: 'Whiteout Grin', seraph: 'Seraph Gaze', lullaby: 'Lullaby Half-Asleep', stray: 'Stray\'s Eyes', marrow: 'Marrow\'s Eyes', hush: 'Hush\'s Eyes', kestrel: 'Kestrel\'s Scar' },
    extra: { sable: 'Sable Shades', eulogy: 'Eulogy Earrings', whiteout: 'Whiteout Glasses', seraph: 'Seraph Crosses', lullaby: 'Lullaby Sleep Mask' },
    mask: { slip: 'Slipstream Respirator', vesper: 'Vesper Veil', road: 'Roadburn Bandana', ossuary: 'Ossuary Skull', hush: 'Hush\'s Mask' },
    neck: { static: 'Static Padlock', slip: 'Slipstream Snood', vesper: 'Vesper Ruff', road: 'Roadburn Collar', ossuary: 'Ossuary Gorget', sable: 'Sable Chain', eulogy: 'Eulogy Tie', whiteout: 'Whiteout Scarf', seraph: 'Seraph Thorns', stray: 'Stray\'s Scarf', marrow: 'Marrow\'s Feathers', kestrel: 'Kestrel\'s Scarf' },
    top: { static: 'Static Tee', slip: 'Slipstream Base Layer', vesper: 'Vesper Blouse', road: 'Roadburn Tank', blank: 'Blank Longsleeve', knit: 'Ragged Knit', ossuary: 'Ossuary Mail', sable: 'Sable Henley', eulogy: 'Eulogy Shirt', whiteout: 'Whiteout Sweatshirt', seraph: 'Seraph Bodice', lullaby: 'Lullaby Tee', stray: 'Stray\'s Hoodie', marrow: 'Marrow\'s Ribs', hush: 'Hush\'s Wraps', kestrel: 'Kestrel\'s Undersuit' },
    coat: { static: 'Static Puffer', slip: 'Slipstream Shell', vesper: 'Vesper Tailcoat', road: 'Roadburn Leather', ossuary: 'Ossuary Ribcage', sable: 'Sable Coat', eulogy: 'Eulogy Suit', lullaby: 'Lullaby PJ Top', flannel: 'Plaid PJ Top', marrow: 'Marrow\'s Coat', hush: 'Hush\'s Coat', kestrel: 'Kestrel\'s Jacket' },
    arms: { static: 'Static Wristbands', slip: 'Slipstream Rig', vesper: 'Vesper Gloves', road: 'Roadburn Spikes', wraps: 'Bandages', ossuary: 'Ossuary Claws', whiteout: 'Whiteout Gloves', seraph: 'Seraph Bindings', lullaby: 'Lullaby Night-Light', hush: 'Hush\'s Armband', kestrel: 'Kestrel\'s Plate' },
    legs: { static: 'Static Baggies', slip: 'Slipstream Cargos', vesper: 'Vesper Pleats', road: 'Roadburn Leathers', blank: 'Blank Joggers', shorts: 'Court Shorts', ossuary: 'Ossuary Tassets', sable: 'Sable Lace-Ups', eulogy: 'Eulogy Trousers', whiteout: 'Whiteout Snow Pants', seraph: 'Seraph Tatters', lullaby: 'Lullaby PJ Pants', stray: 'Stray\'s Skirt', marrow: 'Marrow\'s Trousers', hush: 'Hush\'s Trousers', kestrel: 'Kestrel\'s Trousers' },
    feet: { static: 'Static Skate Shoes', slip: 'Slipstream Split-Toes', vesper: 'Vesper Heels', road: 'Roadburn Stompers', blank: 'Blank High-Tops', ossuary: 'Ossuary Sabatons', sable: 'Sable Boots', eulogy: 'Eulogy Dress Shoes', whiteout: 'Whiteout Snow Boots', seraph: 'Seraph Plumed Boots', lullaby: 'Lullaby Claw Slippers', stray: 'Stray\'s Boots', marrow: 'Marrow\'s Boots', hush: 'Hush\'s Boots', kestrel: 'Kestrel\'s Boots' },
    gear: { ossuary: 'Ossuary Steed', sable: 'Sable Mantle', eulogy: 'Eulogy Book', whiteout: 'Whiteout Launcher', seraph: 'Seraph Wings', lullaby: 'Lullaby Pillow and Bear' },
  };
  // A kit is every piece with its id, on the body and skin tone it was made for. wear fills any gaps.
  const KITS = {
    static:  { name: 'Static', build: 'f', tone: 2 },
    slip:    { name: 'Slipstream', build: 'm', tone: 5 },
    vesper:  { name: 'Vesper', build: 'f', tone: 0 },
    road:    { name: 'Roadburn', build: 'm', tone: 3 },
    ossuary: { name: 'Ossuary', build: 'm', tone: 0, wear: { hair: 'buzz' } },
    sable:   { name: 'Sable', build: 'm', tone: 3 },
    eulogy:  { name: 'Eulogy', build: 'm', tone: 2 },
    whiteout: { name: 'Whiteout', build: 'm', tone: 1, wear: { hair: 'crop' } },
    seraph:  { name: 'Seraph', build: 'f', tone: 0 },
    lullaby: { name: 'Lullaby', build: 'm', tone: 5 },
    blank:   { name: 'Blank', build: 'm', tone: 4, wear: { hair: 'crop', face: 'road', hat: 'beanie' } },
    stray:   { name: 'Stray', build: 'f', tone: 1 },
    marrow:  { name: 'Marrow', build: 'm', tone: 0 },
    hush:    { name: 'Hush', build: 'f', tone: 0 },
    kestrel: { name: 'Kestrel', build: 'm', tone: 0 },
  };
  // Pieces with one of these ids are not yours from the start. The store sells the kits, see store.js, and some also come
  // from beating a boss. how: what the wardrobe says about getting one
  const sold = () => TV.Store && TV.Store.open;
  const LOCKED = {
    kestrel: { name: 'Kestrel', boss: 'beat Kestrel, the wave 5 boss,', get how() { return sold() ? 'Beat Kestrel or visit the Store' : 'Beat Kestrel, the wave 5 boss'; } },
    seraph: { name: 'Seraph', get how() { return sold() ? 'Buy the kit in the Store' : 'No longer in the Store'; } },
    lullaby: { name: 'Lullaby', get how() { return sold() ? 'Buy the kit in the Store' : 'No longer in the Store'; } },
  };
  // The enemies, and the kit each one wears
  const FOES = { gunner: 'stray', duelist: 'marrow', sniper: 'hush', rival: 'kestrel' };

  const BUILDS = { f: 'Female', m: 'Male' };
  const TONES = [0xdcd0d2, 0xe8c4b2, 0xdcae92, 0xc58d69, 0xa06e4c, 0x7b4f36, 0x583827, 0x3f281d];
  const CLOTH = { coal: ['Coal', 0x26262a], ash: ['Ash', 0x73747b], bone: ['Bone', 0xc6bfb1], blood: ['Blood', 0x8a1424], rust: ['Rust', 0x80472a], sulphur: ['Sulphur', 0xb8a03a], moss: ['Moss', 0x475539], midnight: ['Midnight', 0x26365c], plum: ['Plum', 0x563a70] };
  const HAIR = { ink: ['Ink', 0x26242a], umber: ['Umber', 0x5a3c2c], copper: ['Copper', 0x8f4a28], straw: ['Straw', 0xbf9f6c], silver: ['Silver', 0xc4c6cf], bone: ['Bone', 0xe6e5ea], blood: ['Blood', 0x941a2c], plum: ['Plum', 0x6a4596], ice: ['Ice', 0x8db4d2], moss: ['Moss', 0x5d7347] };
  const EYES = { ink: ['Black', 0x1c1a20], ash: ['Grey', 0xa4a8b4], ice: ['Ice', 0x8fc4e4], amber: ['Amber', 0xd99a3a], moss: ['Green', 0x7fa65a], plum: ['Violet', 0xa87be0], blood: ['Red', 0xff3a4c] };
  const dyes = (slot) => (slot === 'hair' ? HAIR : slot === 'face' ? EYES : CLOTH);

  // Blade colours. Above 1 glows.
  const EDGES = {
    white:  { name: 'White', rgb: [3, 3, 3.4], css: '#f4f4ff' },
    red:    { name: 'Red', rgb: [4, 0.18, 0.25], css: '#ff3347' },
    violet: { name: 'Violet', rgb: [1.9, 0.35, 4.2], css: '#a45cff' },
    ice:    { name: 'Ice', rgb: [0.4, 2.3, 4], css: '#5cc8ff' },
  };
  // What a finish can go on, see finishes.js. Bare metal isn't written down. Looks are saved and sent with the katana's under the
  // name blade, which it had before the dagger got finishes of its own
  const keyOf = (weapon) => (weapon === 'katana' ? 'blade' : weapon);
  const finishOf = (l, weapon) => (l.finish || {})[keyOf(weapon)] || '', painted = (l, weapon, id) => ({ ...l, finish: { ...l.finish, [keyOf(weapon)]: id } });
  // What somebody fights with, see config.js. Each gun belongs to one of the loadouts, so that is all a look has to say
  const loadoutOf = (l) => Object.values(TV.C.loadouts).find((q) => q.gun === l.gun) || TV.C.loadouts.blader;
  const carrier = (weapon) => Object.values(TV.C.loadouts).find((q) => q.gun === weapon || q.blade === weapon);
  const finishes = (f) => { const out = {}; if (f && typeof f === 'object') for (const w of Object.keys(TV.Finishes.WEAPONS)) if (TV.Finishes.has(w, f[keyOf(w)])) out[keyOf(w)] = f[keyOf(w)]; return out; };
  const own = (table, key) => Object.prototype.hasOwnProperty.call(table, key), has = (table, key) => (typeof key === 'string' && own(table, key) ? key : null);

  // Everything in a kit, slot by slot
  const wearing = (kit) => Object.fromEntries(Object.keys(SLOTS).map((s) => [s, own(ITEMS[s], kit) ? kit : (KITS[kit].wear || {})[s] || 'none']));
  // The kit most of somebody's clothes come from, out of some of them
  function closest(l, kits = Object.keys(KITS)) {
    let best = null, most = 0;
    for (const k of kits) { const n = Object.keys(SLOTS).filter((s) => l[s] === k).length; if (n > most) { best = k; most = n; } }
    return best;
  }
  // The enemy somebody looks most like: what older versions of the game and the blocky models show instead
  const nearest = (l) => { const kit = closest(l, Object.values(FOES)); return Object.keys(FOES).find((k) => FOES[k] === kit) || (l.build === 'm' ? 'duelist' : 'gunner'); };

  // A look anyone can be shown in, whatever we were given: saved by an older version, or sent by somebody online.
  // Older ones only name an enemy (skin), and get that whole kit.
  function clean(l) {
    const q = l && typeof l === 'object' ? l : {}, base = own(FOES, q.skin) ? FOES[q.skin] : 'static', kit = wearing(base), d = q.dye && typeof q.dye === 'object' ? q.dye : {};
    const out = { skin: '', edge: has(EDGES, q.edge) || 'white', gun: has(TV.C.guns, q.gun) || 'pistol', build: has(BUILDS, q.build) || KITS[base].build, tone: Number.isInteger(q.tone) && q.tone >= 0 && q.tone < TONES.length ? q.tone : KITS[base].tone, dye: {}, finish: finishes(q.finish) };
    for (const s of Object.keys(SLOTS)) {
      out[s] = has(ITEMS[s], q[s]) || (q[s] === 'none' && SLOTS[s].none ? 'none' : kit[s]);
      if (has(dyes(s), d[s])) out.dye[s] = d[s];
    }
    out.skin = nearest(out);
    return out;
  }
  const foe = Object.fromEntries(Object.keys(FOES).map((k) => [k, null]));
  const enemy = (type) => foe[type] || (foe[type] = clean({ skin: type, edge: 'red' }));

  // Put on a whole kit, keeping the body, skin and weapons
  const wear = (l, kit) => clean({ ...l, ...wearing(kit), dye: {} });
  // The kit somebody has all of, dyed or not
  const kitOf = (l) => Object.keys(KITS).find((k) => { const w = wearing(k); return Object.keys(SLOTS).every((s) => l[s] === w[s]); }) || null;
  // Swap anything still to be earned for the piece in `safe`: what they had on before, or a kit anybody can wear.
  // yours: the kits and finishes that are
  function earned(l, yours, safe = wearing('static')) {
    const out = { ...l, dye: { ...l.dye }, finish: { ...l.finish } }, had = safe.dye || {};
    for (const w of Object.keys(out.finish)) if (!yours.includes(out.finish[w])) out.finish[w] = yours.includes(finishOf(safe, w)) ? finishOf(safe, w) : '';
    for (const s of Object.keys(SLOTS)) if (own(LOCKED, l[s]) && !yours.includes(l[s])) { out[s] = safe[s]; delete out.dye[s]; if (had[s]) out.dye[s] = had[s]; }
    return clean(out);
  }

  TV.Looks = { SLOTS, ITEMS, KITS, LOCKED, FOES, BUILDS, TONES, EDGES, dyes, wearing, closest, clean, enemy, wear, kitOf, earned, finishOf, painted, loadoutOf, carrier };
})();

// What you can wear and carry.
(() => {
  const SKINS = {
    gunner:  { name: 'Stray', skin: 0xf3ddd2, sleeve: 0x151518 },
    duelist: { name: 'Marrow', skin: 0xf2e4dc, sleeve: 0x121214 },
    sniper:  { name: 'Hush', skin: 0xe9dcd5, sleeve: 0x1a1b1f },
    rival:   { name: 'Kestrel', skin: 0xeee0dc, sleeve: 0x5c0e18, locked: 'Beat the wave 5 boss' },
  };
  // Colours above 1 glow
  const EDGES = {
    white:  { name: 'White', rgb: [3, 3, 3.4], css: '#f4f4ff' },
    red:    { name: 'Red', rgb: [4, 0.18, 0.25], css: '#ff3347' },
    violet: { name: 'Violet', rgb: [1.9, 0.35, 4.2], css: '#a45cff' },
    ice:    { name: 'Ice', rgb: [0.4, 2.3, 4], css: '#5cc8ff' },
  };
  const has = (table, key) => (Object.prototype.hasOwnProperty.call(table, key) ? key : null);

  // Falls back to the defaults for anything it doesn't recognise
  const clean = (l) => {
    const q = l && typeof l === 'object' ? l : {};
    return { skin: has(SKINS, q.skin) || 'gunner', edge: has(EDGES, q.edge) || 'white', gun: has(TV.C.guns, q.gun) || 'pistol' };
  };

  TV.Looks = { SKINS, EDGES, clean };
})();

// Every number that affects game feel lives here. Units: metres, seconds.
window.TV = window.TV || {};

TV.C = {
  STEP: 1 / 120, // fixed simulation step

  move: {
    runSpeed: 9.5, crouchSpeed: 4.5, groundAccel: 12, friction: 7,
    airAccel: 2.2, airGainCap: 14, airGain: 3,
    gravity: 25, jump: 9.2, coyote: 0.1, jumpBuffer: 0.12, stepUp: 0.55,
    wallJumpUp: 8.6, wallJumpOut: 8, wallGrace: 0.15,
    softCap: 30, softDrag: 1.5,
    standH: 1.8, crouchH: 1.0, eyeStand: 1.62, eyeCrouch: 0.85,
  },
  slide: { minSpeed: 5, boost: 4.5, boostMax: 20, boostCd: 1.0, friction: 0.55, jumpBonus: 1.5, downhill: 1, ice: 0.25 }, // downhill: how much a slope pulls at you, 1 is real gravity. ice: how much of the friction is left on it
  dash: { speed: 32, time: 0.14, exitMin: 15, exitBonus: 3, charges: 2, recharge: 1.4 },
  grapple: { range: 48, pull: 44, gravity: 9, maxSpeed: 36, detach: 2.4, maxTime: 3, cooldown: 0.5, releaseUp: 2.5 },
  // Hold Space against a wall while moving along it
  wallRun: { minSpeed: 7, maxTime: 1.8, gravity: 5, lift: 2, stick: 1.5, accel: 8, maxSpeed: 15, jumpUp: 8.4, jumpOut: 7, cooldown: 0.3 },

  // The twist: damage scales with how fast you are moving.
  speedDamage: { from: 9.5, to: 30, max: 2.5 },

  // What you fight with: a gun and a blade, and which of them comes first. That one is in your hands at the start and on key 1.
  // You choose in the match, see pick.js. A look only says which gun, and the rest goes with it, see loadoutOf in looks.js
  loadouts: {
    blader: { name: 'Blader', gun: 'pistol', blade: 'katana', first: 'blade', note: 'A long reach and time to parry' },
    gunner: { name: 'Gunner', gun: 'rifle', blade: 'dagger', first: 'gun', note: 'Steady fire but a short blade' },
  },
  pick: 10, // how long you have to choose one when a match starts, in seconds. 0 starts at once with the one used last
  lead: 5, // once everyone has chosen, the rest of that is skipped and it counts down from here
  grace: 5, // solo waves: a loadout can be changed between waves, and for this long into one. Online it is while you are down and between rounds
  weapons: { switch: 0.28, swap: 0.6 }, // how long your hands are busy: drawing the other weapon, and changing to the other loadout
  // tap: one shot for each click. The rest of what recoil does, in degrees:
  //   steady        this many shots in a row go exactly where you aim, with your feet on the ground
  //   climb, top    after those, how much the next one rises, and where it levels off
  //   sway, every   then it swings from side to side: how far, and how many shots there and back
  //   loose, air    how far a shot can stray by chance: once it climbs, and in the air or on the grapple, from the first shot on
  //   rest, back    seconds without a shot before it settles, and how many shots a second it forgets then
  guns: {
    pistol: { name: 'PISTOL', damage: 18, speed: 150, interval: 0.15, mag: 10, reload: 0.8, head: 2, tap: true, // fewer, heavier shots
      recoil: { steady: 3, climb: 1.4, top: 6.5, sway: 1.4, every: 7, loose: 0.4, air: 4, rest: 0.24, back: 9 } },
    rifle:  { name: 'RIFLE', damage: 12, speed: 150, interval: 0.1, mag: 24, reload: 1.25, head: 2, // steady fire, slow reload
      recoil: { steady: 10, climb: 1.3, top: 6.5, sway: 2.4, every: 9, loose: 0.35, air: 5, rest: 0.16, back: 25 } },
  },
  // view: how much of the climb the camera shows, the bullets go all the way. follow, settle: how fast it gets there and back.
  // land: how long after landing until shots are steady again
  recoil: { view: 0.5, follow: 26, settle: 9, land: 0.12 },
  // The blades. Each has two slashes that loop. The dagger is a little quicker, and worse at everything else.
  //   damage, range, cone   of the two slashes, how far they reach, and how far to the side: the cosine of that angle
  //   slash, gap            how long one takes, and how soon after it the next has to come to be the second one
  //   strike, lunge         when it cuts, and the push forward it gives you
  //   live, weight          how far into a slash it can still meet another blade, and how well it holds its own against one
  //   reach, blow           how far away it can finish somebody, and how much of a finisher's damage it does
  //   window, perfect       how long a parry turns things away, and how long that is a perfect one
  //   guard                 once it has turned a bullet, it goes on turning them until this long after the press
  blades: {
    katana: { name: 'KATANA', damage: [30, 38], range: 5, cone: 0.35, slash: 0.32, gap: 0.45, strike: 0.07, lunge: 3, live: 0.24, weight: 1, reach: 7, blow: 1, window: 0.2, perfect: 0.09, guard: 0.4 },
    dagger: { name: 'DAGGER', damage: [18, 22], range: 3.2, cone: 0.5, slash: 0.27, gap: 0.4, strike: 0.06, lunge: 3, live: 0.12, weight: 0.6, reach: 5.5, blow: 0.7, window: 0.1, perfect: 0.045, guard: 0.3 },
  },
  // A slash at a staggered enemy pulls you in for a finishing blow
  finisher: { cone: 0.6, travel: 0.12, strikeAt: 0.13, length: 0.45, safe: 0.5 },
  // hold: how long the guard stays up after it stops turning anything.
  // ammo: how much of a magazine turning a blade gives back. A perfect parry always fills it
  // stagger: anyone whose slash is parried, you or them, can't attack or parry for this long. It has nothing to do with the instability bar
  // shot: turning bullets, the same in every mode. damage: next to what it would have done to you, however fast you are and however good
  //   the parry. How long one press turns them is guard, under blades. gap: then this long before you can parry again. ammo, steady: what one
  //   that isn't perfect gives back, of a magazine and of the instability bar. Every one goes where you look,
  //   and does no more to a head than to a body
  parry: {
    hold: 0.2, cooldown: 0.5, radius: 2.4, facing: 0.2,
    speedMult: 1.7, minSpeed: 75, ammo: 0.3, stagger: 1.2,
    shot: { damage: 1, gap: 0.4, ammo: 0.15, steady: 0.1 },
  },
  // Two slashes that meet cut nobody. push, up: how hard both are thrown apart. rest: added to the wait before the next slash.
  // same: online, reports this close together are about one clash
  clash: { push: 9, up: 3, rest: 0.15, same: 0.3 },
  // Instability, from 0 to 1. Clashes fill it, and so does a parry that catches nothing. It drains by itself, faster if you land
  // hits and parries, and an elimination clears it.
  instability: {
    drain: 0.024,             // a second, always
    miss: 0.2, rise: 0.4,     // a wasted parry, and how much dearer each one after it gets, until the bar has been empty
    clash: [0.1, 0.18, 0.27], // the least, what both take when they are equally fast, and the most. The slower one takes more, and so does the lighter blade
    hit: 0.15, parry: 0.25,   // what cutting someone and a good parry take off
    fatigue: 3,               // a wasted parry there is no room for: this long before you can parry again
    brink: 0.95,              // a clash with the bar this full, or while fatigued, destabilizes you
    broken: 5, reel: 0.4,     // destabilized: this long without attacking or parrying. You can still move, but not dash in the first moment
  },
  player: { hp: 100, killHeal: 15, waveHeal: 30, fallDamage: 25, killY: -28 },
  // Emotes, see emotes.js. speed: the fastest you can still be going to start one. wait: how long the key counts while you come to a stop.
  // away, drop, tilt: the camera comes out behind you, this far, this much lower than your eyes, and tipped down a little.
  // behind, glide: after that long it goes round by itself, and takes this long over it. front, level: it ends up that many radians
  // further, nearly in front of you. room: how far away it has to be to see all of you. Move the mouse, and it is yours
  emote: { speed: 1.5, wait: 0.45, away: 3.3, drop: 0.6, tilt: 0.1, behind: 1.4, glide: 3.6, front: 2.95, level: -0.05, room: 2.2 },
  // The Vigil, who shoot anyone outside a map's edge. warn: how long before one of them aims. aim: from then until the shot lands.
  // flight: how long before that it is fired. Parry it, and the next one lands `again` later, times `haste` for each one parried,
  // but never sooner than `least`. ease: how fast your time comes back inside. The shot always kills. damage is what it does
  // to whoever you send it into, before the usual parry bonus.
  vigil: { warn: 2, aim: 1, flight: 0.12, again: 1.6, haste: 0.88, least: 0.5, ease: 1, notice: 0.15, deep: -6, far: 120, speed: 200, damage: 45 },
  // The kraken of Low Tide, see kraken.js. first, every: seconds into a round until it attacks, and between two attacks. hand: how often it
  // reaches for somebody rather than throws something. keep: how long an attack is remembered, for the kill cam.
  // grab: hold, high: for how long, and how high up, it has you. hurt, crush, toss: what being caught costs, each half second of it, and the
  //   throw. fly: how fast you go across the map. The rest is explained below
  // hurl: when it has the container, lifts it, the ring shows, lets go of it, and it lands. size, damage: of the ring, and in it
  // rip: after, round: not before that many seconds of a Battlegrounds match, or that round. strike, wrapped, tear, lifted, out, gone: the ships
  kraken: {
    first: [10, 16], every: [16, 24], hand: 0.6, keep: 8,
    // How many arms come up at most, how far apart, and how many seconds after one another. Out of the sea for somebody up to reach metres from it. For
    // everybody else out of a pool, or up through the sand, which swells for stir seconds first. They look for people long metres from where they came up, or
    // short ones on the island, and up to above metres off the ground, which is the top of the crane. rise, look, stay: seconds to come up, to look round
    // before the first try, and to keep looking if there is nobody. notice: the warning before one reaches out, then it follows you at that speed for chase
    // seconds. near: this close, and it has you. nerve: the damage that sends it back before it has anybody (one slash is always enough), and then the others
    // leave you alone for rest seconds. strong, slash: how much it takes to cut somebody free, and what a slash does then
    grab: { arms: 3, apart: 7, gap: [0.5, 1.1], reach: 18, above: 24, long: 32, short: 26, stir: 0.9, rise: 1.1, look: [0.5, 1.1], stay: 5.5, notice: 0.5, speed: 15, push: 36, chase: 2.5, near: 1.3, nerve: 72, rest: 0.9, hold: 2.4, high: 6.5, strong: 100, slash: 34, hurt: 10, crush: 3, toss: 12, fly: 26 },
    hurl: { grip: 1.35, lift: 1.4, aim: 1.9, go: 2.55, land: 3.6, size: 3.4, damage: 65, push: 9 },
    rip: { after: 120, round: 3, strike: 2.5, wrapped: 3.7, tear: 4.3, lifted: 6.1, out: 8.9, gone: 11 },
  },

  // broken: how long they are destabilized once clashes have filled their bar
  // The gunner's gap is short enough for one perfect parry to turn all three shots
  bots: {
    gunner:  { hp: 60, speed: 4.5, near: 11, far: 22, windup: 0.5, shots: 3, gap: 0.1, cooldown: [1.5, 2.6], bullet: 34, damage: 11, lead: 0.7 },
    sniper:  { hp: 45, speed: 0, windup: 1.25, lock: 0.25, cooldown: [2.6, 3.8], bullet: 95, damage: 38, lead: 0.5 },
    duelist: { hp: 90, speed: 8.2, reach: 3.4, windup: 0.4, lunge: 0.2, lungeSpeed: 19, recover: 0.8, damage: 28, broken: 1.7, guard: 0.35, clash: 0.7 },
    // The boss. Turns up every fifth wave with more health each time.
    rival: {
      hp: 420, hpPer: 140, speed: 8.6, near: 7, far: 12, reach: 4.6, cooldown: [0.7, 1.3],
      windup: 0.38, second: 0.28, lunge: 0.2, lungeSpeed: 23, damage: 22, recover: 0.8, broken: 2,
      shotWind: 0.42, shots: 4, gap: 0.13, bullet: 58, shotDamage: 9, lead: 0.7,
      zipSpeed: 30, zipWind: 0.32, dash: 26, guardTime: 0.65, guardCd: 2.8, dodgeCd: 1.7, guard: 0.2,
      finisher: 140, fallDamage: 40,
      clash: 0.3, steady: 0.05, // instability: from a clash, and how fast it drains. broken: how long they are destabilized once it is full
    },
  },
  // Bots in private and competitive matches, see crowd.js. They have the same health, weapons and rules as a person. Only how well they play differs.
  //   react               seconds in sight before they attack
  //   miss, track, turn   how far their aim wanders, in degrees; how quickly it follows somebody, and the fastest it turns
  //   lead, recoil        how much of your movement and of their gun's climb they allow for, 1 is all of it
  //   head                how often a burst goes for the head
  //   burst, rest, tap    shots in a row, the pause after them, and between the clicks of a pistol
  //   cut, wary           the pause between slashes, and how often they wait while your guard is up
  //   parry, turnBlade    how often they try to parry shots, and a slash. slow: how late that can come, in seconds
  //   near, far           how close they like to be with a rifle
  //   hop, dash, slide, hook   how many times a second, at most, they do that while it is any use
  //   flee, lag, split    the kraken: how often they get out of its ring, how long it takes them to see one, and how often they try to parry a container
  //   fight               how often they stand and fight an arm that reaches for them. Otherwise they may still run
  // every: they think once in this many steps, taking turns
  crowd: {
    every: 2,
    names: ['Cinder', 'Dirge', 'Vex', 'Hollow', 'Rook', 'Nox', 'Thorn', 'Omen', 'Husk', 'Grim', 'Ashen', 'Wraith'],
    levels: {
      easy: { name: 'Easy', react: 0.75, miss: 5.5, track: 4.5, turn: 5, lead: 0.2, recoil: 0, head: 0, burst: 4, rest: [0.8, 1.6], tap: [0.3, 0.55], cut: [0.9, 1.7], wary: 0, parry: 0.08, turnBlade: 0.1, slow: 0.1, near: 6, far: 18, hop: 0.15, dash: 0.05, slide: 0, hook: 0, flee: 0.45, lag: [0.5, 0.9], split: 0.05, fight: 0.25 },
      medium: { name: 'Medium', react: 0.35, miss: 2.3, track: 9, turn: 8, lead: 0.6, recoil: 0.5, head: 0.1, burst: 8, rest: [0.45, 0.9], tap: [0.12, 0.28], cut: [0.4, 0.7], wary: 0.4, parry: 0.25, turnBlade: 0.25, slow: 0.07, near: 8, far: 22, hop: 0.4, dash: 0.35, slide: 0.25, hook: 0.25, flee: 0.75, lag: [0.3, 0.65], split: 0.15, fight: 0.45 },
      hard: { name: 'Hard', react: 0.2, miss: 1.7, track: 15, turn: 13, lead: 0.9, recoil: 0.85, head: 0.25, burst: 12, rest: [0.25, 0.55], tap: [0.04, 0.14], cut: [0.32, 0.5], wary: 0.7, parry: 0.5, turnBlade: 0.45, slow: 0.05, near: 9, far: 26, hop: 0.7, dash: 0.8, slide: 0.5, hook: 0.7, flee: 0.95, lag: [0.2, 0.45], split: 0.35, fight: 0.6 },
    },
  },
  bossEvery: 5,

  // Competitive, see ranks.js and online.js. wait: seconds in the queue before bots fill the empty places. close: how many points
  // apart two players can be at first, and wide: once less than `loosen` seconds are left. A rank is 300 points.
  // win, lose: points for a match against equals, never less than `least`. scale: how much a difference in rank changes that
  // over: how long the result stays up before your rank is shown
  ranked: { modes: ['1v1', '2v2', '3v3'], wait: 30, close: 300, wide: 600, loosen: 15, win: 25, lose: 20, least: 5, scale: 600, over: 5 },

  saves: 10, // how many characters the Locker keeps, see saved.js. More is fine, but with fewer the last ones are lost

  // The store. until: the last day the kits are sold. pay: coins for an enemy, a wave cleared, Kestrel, and online for
  // eliminating a player, winning a match, and playing one to the end without winning
  store: {
    until: '2027-01-31',
    kits: {
      kestrel: { price: 2000, note: 'The boss\'s own jacket, scarf, armour plate and scar.' },
      seraph: { price: 1500, note: 'Four black wings that open when you jump, silver hair, torn skirts.' },
      lullaby: { price: 1200, note: 'Drooping nightcap, plaid pyjamas, claw slippers, a pillow and a bear.' },
    },
    pay: { kill: 5, wave: 20, boss: 150, player: 15, win: 100, played: 40 },
    // The Dead Drop: a crate with one weapon finish in it, see crate.js. free: how many cost nothing at first. sure: one in this
    // many is always of the rank `least` or better. The chances of each rank, and what a repeat pays back, are in finishes.js
    crate: { price: 250, free: 1, sure: 10, least: 'sever' },
  },
  killFeed: 5, // seconds each line stays up
  killMark: 1.6, // seconds the skull and the name stay next to your crosshair after a kill of yours
  // The kill cam online, see replay.js. time: how long it is, in seconds, and 0 for none. after: how much of that comes after the blow. wait: from the blow
  // until it starts. steady: clicks this soon after that don't skip it, they are left over from the fight
  killCam: { time: 5, after: 0.8, wait: 0.9, steady: 0.35 },

  // Which characters everyone sees: sculpted, or one of the older sets, blocky and vroid. Only sculpted ones can change clothes.
  models: 'sculpted',
  // Characters from VRoid Studio, by who they replace. Made by tools/add-character.ps1.
  characters: {
  },
  // Fight music, played in order from a random starting song. To add a song, put the file in the
  // music folder and add a line. from and to are optional: which part to play, in seconds.
  songs: [
    { file: 'music/free pink pantheress uk garage dnb type beat afterglow.mp3', title: 'Afterglow', by: 'motionBBY', from: 42.2, to: 243 }, // the drop is at 44.2, as wave 1 begins
    // Original tracks, made by tools/songs.cs
    { file: 'music/Night Transit.mp3', title: 'Night Transit', by: 'Terminal Velocity', from: 9.17, to: 137 },
    { file: 'music/Platform Rain.mp3', title: 'Platform Rain', by: 'Terminal Velocity', from: 9.44, to: 140 },
    { file: 'music/Concrete Canopy.mp3', title: 'Concrete Canopy', by: 'Terminal Velocity', from: 9.58, to: 142 },
    { file: 'music/Dial-Up Heart.mp3', title: 'Dial-Up Heart', by: 'Terminal Velocity', from: 9.05, to: 135 },
    { file: 'music/Chrome Moth.mp3', title: 'Chrome Moth', by: 'Terminal Velocity', from: 9.31, to: 138.5 },
  ],

  // Phones and tablets, see touch.js. look: how far the view turns for each pixel a thumb moves, in radians. split: how much of the screen
  // is for the left thumb. dead, reach: how far the stick moves before it counts, and to its edge, in pixels.
  // near, slow: within this many degrees of an enemy the view turns this much slower. It never turns by itself.
  // range, pad, delay: the gun fires by itself at an enemy this near and this close to the middle, in metres, after this long on them, in seconds
  touch: { look: 0.0065, split: 0.42, dead: 9, reach: 52, near: 5, slow: 0.6, range: 80, pad: 0.12, delay: 0.1 },

  // Controllers, see pad.js. dead, edge: how far a stick moves before it counts, and where it counts in full, out of 1.
  // turn, tilt: how fast the view turns with the stick all the way over, in radians a second. Held there it speeds up by boost, after
  // wait and over rise, in seconds. keep: the emote wheel remembers where the stick was for this long. hold, again: a direction held in a menu repeats
  pad: { dead: 0.14, edge: 0.95, turn: 3.6, tilt: 2.4, boost: 1.7, wait: 0.12, rise: 0.3, keep: 0.18, hold: 0.36, again: 0.11 },

  // Freeze frames, in seconds
  stop: { parry: 0.04, perfect: 0.11, clash: 0.07, broken: 0.14, cut: 0.1, finisher: 0.18, slow: 0.45 },

  // Style: one rank per 100 points. Drains over time, faster at high ranks and when you stand around.
  style: {
    ranks: ['DRIFT', 'SURGE', 'SEVER', 'MACH', 'TERMINAL'],
    score: [1, 1.5, 2, 3, 4],
    drain: [4, 6, 9, 13, 17], idleSpeed: 6, idleDrain: 1.8, breakDrain: 0.3, hurt: 35,
  },

  // The thin red line round enemies, the same at any distance.
  // width: in pixels. strength: 0 turns it off, 1 is the full color. Up close the line is up to 2.2 times as wide, in step with the body. dark: how much of it goes when the power fails on Blackout.
  outline: { width: 1.4, strength: 0.3, dark: 0.7, color: [0.4, 0.008, 0.022] },

  // Online play. bullet: how fast shots fly. safe: protection after you respawn, until you attack.
  // mapScale: how large the maps in maps.js are built, along each side. 1.75 gives about 3x the floor space of 1.
  // Everyone in a match needs the same value.
  online: {
    mapScale: 1.75,
    relay: 'https://terminal-velocity-relay.pages.dev/', // the address of tools/relay-worker.js, which hands out passes for the relay. Empty: everyone connects directly
    // Phones only meet phones in public matches. After ranked.wait seconds bots fill the empty places in Quick Play as well, this good.
    // seats: most players in a Battlegrounds match with bots when a phone runs it, as every bot is work for it
    pocket: { bots: 'medium', seats: 5 },
    hp: 100, bullet: 95, countdown: 2.5, endTime: 2.4, overTime: 12, soon: 5, tradeTime: 0.5, finisher: 70, safe: 1.5, killHeal: 35,
    sendRate: 1 / 40, delay: 0.06, relayDelay: 0.03, timeout: 9,
    // size: players on each side, 0 for free-for-all. time: longest round (or whole free-for-all), in seconds.
    modes: {
      ffa: { name: 'Battlegrounds', note: 'Everyone for themselves, up to 8 players. First to 20 kills.', max: 8, size: 0, kills: 20, time: 480, respawn: 2.5, maps: ['express', 'ride', 'harbour', 'blackout', 'opera', 'ward', 'storage', 'deadfall', 'mall', 'requiem', 'metro', 'skyline', 'blackmile'] },
      '1v1': { name: '1v1', note: 'One against one. First to 5 rounds.', max: 2, size: 1, wins: 5, time: 90, maps: ['wreck', 'blackout', 'opera', 'ward', 'deadfall', 'shaft', 'requiem', 'metro', 'skyline', 'blackmile', 'mall'] },
      '2v2': { name: '2v2', note: 'Two teams of two. Win a round by taking out the other team. First to 5.', max: 4, size: 2, wins: 5, time: 110, maps: ['express', 'ride', 'harbour', 'blackout', 'opera', 'ward', 'storage', 'deadfall', 'mall', 'requiem', 'metro', 'skyline', 'blackmile'] },
      '3v3': { name: '3v3', note: 'Two teams of three. Win a round by taking out the other team. First to 5.', max: 6, size: 3, wins: 5, time: 130, maps: ['express', 'ride', 'harbour', 'blackout', 'opera', 'ward', 'storage', 'deadfall', 'mall', 'requiem', 'metro', 'skyline', 'blackmile'] },
    },
  },
};

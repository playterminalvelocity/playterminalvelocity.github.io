# Terminal Velocity

A fast browser FPS. The faster you move, the harder you hit.

**To play:** open `index.html` in Chrome, Edge or Firefox. There is nothing to install. It needs an internet connection because it loads Three.js and its font from the web.

| Key | Action |
| --- | --- |
| WASD | Move |
| Space | Jump. Hold it against a wall to wall run; let go to kick off. |
| Shift | Dash (two charges) |
| Ctrl (hold) | Slide, or crouch when you are slow or still. C works too. |
| Left click | Attack: the gun fires, the blade slashes in a two-hit combo |
| Left click on a staggered or destabilized enemy, blade out | Finisher: rush in and execute |
| Right click (hold) | Grapple, fired from the left hand |
| F | Parry. Sends bullets back and refills ammo. Parrying a blade staggers its owner. Missing makes you unstable, see below. |
| Scroll, Q, 1, 2 | Switch between gun and blade |
| R | Reload |
| Tab (hold) | Scoreboard: kills and your five best runs, or everyone in an online match |
| Esc | Pause |

In practice mode, B changes which enemy you practise against, including the boss. Leave the arena to practise against the Vigil.

**Waves:** Kestrel, the boss, arrives every fifth wave. Beat Kestrel once and the whole kit is yours in the locker, or buy it in the store. Your style rank (Drift, Surge, Sever, Mach, Terminal) multiplies your score. Repeating the same trick earns less.

**Ctrl+W:** browsers close the tab on Ctrl+W, which is easy to hit while sliding. With "Play fullscreen" on (the default), Chrome and Edge hand those keys to the game instead. In Firefox the browser asks before closing. Outside fullscreen, Ctrl+Tab also switches browser tabs, so let go of the slide before opening the scoreboard.

## Instability

The bar at the top of the screen shows how close you are to losing your balance. It appears once there is something in it, and it is always draining, by about 2.4% a second.

| What happens | The bar |
| --- | --- |
| A parry that catches nothing | Up 20%, and more for each one after it in a row |
| Two swords meet: a clash | Up 10 to 27% for both of you, and more for whoever is slower |
| Your sword hits | Down 15% |
| A good parry | Down 25%, and the next miss costs 20% again |
| An elimination | Empty at once. It also ends both of the states below |

**Parry fatigue:** when there is no room left for a missed parry, you can't parry for 3 seconds. You can still attack. The diamond under the crosshair is red whenever the next miss would do this.

**Destabilized:** when someone parries your slash, or swords clash while your bar is full or you are fatigued, you can't attack or parry for 5 seconds. You can still run, slide, dash and grapple, so get away: others see you in red and can finish you off. Surviving a finisher ends it early.

Duelists and Kestrel have a bar too. Clashes fill it, and so does every slash of Kestrel's that you parry. Once it is full they are destabilized as well. Parry a duelist and you only stagger it: it reels, open to a finisher, but keeps its own colours. Red always means destabilized.

To change any of this, edit `clash` and `instability` in `js/config.js`.

## Out of bounds

Every map has an edge, with ground past it. Nothing stops you from going there, but the Vigil, marksmen nobody ever sees, shoot anyone who does.

1. The sides of the screen turn red and an alarm sounds. You have three seconds to turn back.
2. In the last second they take aim. A red line shows where the shot will come from, and a ring closes around your crosshair.
3. The shot lands as the ring closes, and it kills.

You can parry it: face the shot and press F at the last moment. It becomes your bullet and flies wherever you are looking. A perfect parry makes it strong enough to take out another player in one hit. The next shot follows 1.6 seconds later, and each one after that comes sooner, until they are half a second apart.

In practice mode a shot only sends you back to the middle, so that is the place to learn the timing. To change the timings, edit `vigil` in `js/config.js`. Where a map ends is its `edge`, in `js/maps.js`, or in `js/world.js` for The Runway and The Shaft. On Deadfall it is where the mountains begin: `rim` in `js/deadfall.js`.

## Playing online

Press **Play**, choose **Online**, pick a mode, then find a public match or start a private one.

| Mode | Players | How to win |
| --- | --- | --- |
| Battlegrounds | 2 to 8, everyone for themselves | First to 20 kills, or the most after 8 minutes. You respawn. |
| 1v1 | 2 | First to 5 rounds |
| 2v2, 3v3 | 4, 6 | Take out the other team to win a round. First to 5. When you are down you watch a team-mate; click for the next one. |

- **Public:** you warm up in an arena while the game looks for people. Battlegrounds starts with two players and others can drop in. Team modes start when they are full.
- **Private:** choose the map, press **Create a private match** and send the six-character code. The match starts when everyone has pressed **Ready**. Teams can be uneven, such as 1 against 2. If you host the folder on a website, the button copies an invite link instead.
- When a match ends the next one starts by itself. In public, and in private with the map set to Random, it moves to another map.

Good to know:

- Everyone needs the same version of the game.
- One player's browser runs the match and passes messages on. That player can see the IP address of everyone who joins, and everyone who joins can see theirs. Players who only join can't see each other's. In public matches these are strangers.
- If that player leaves, the match ends. In public matches the game then looks for another.
- The free public [PeerJS](https://peerjs.com) service introduces the browsers and keeps the list of open matches. If it is down, nobody can connect. Some office, school and mobile networks block direct connections.
- Your hits are judged on your screen, and parries on the defender's screen. A sword clash counts for both of you as soon as either screen shows it. There is no cheat protection, ranking or reporting.

### Maps

| Map | |
| --- | --- |
| Deadfall | A snow forest at night, in a bowl of mountains. Open air. |
| Dead Mall | Two floors round an atrium, with escalators, a footbridge and gutted shops. Indoors. |
| Requiem | A ruined cathedral with side galleries. Indoors. |
| Last Stop | An underground station with two dead trains you can run through. Indoors. |
| Skyline | Rooftops above the clouds. Open air. |
| Black Mile | A motorway that snapped in the middle. Open air. |
| The Shaft | Small, over a drop. 1v1 only. |

Waves and practice stay on The Runway.

To look around a map on your own, start a private match on it and press **Ready**. Until somebody joins, nothing counts.

Dead Mall, Requiem, Last Stop, Skyline and Black Mile are built large so there is room to move fast: Dead Mall is about 147 by 91 metres. To change their size, edit `mapScale` under `online` in `js/config.js`. It works along each side, so 1.75 gives about three times the floor space of 1. Copies with different sizes can't join each other.

**Deadfall** is about 125 metres across and always the same size. It is the only map with open ground, and that plays differently:

- A slide gathers speed downhill and loses less of it on ice. A frozen stream runs right through the valley.
- A grapple catches branches as well as trunks. Two pairs of hunters' platforms stand in the trees, joined by rope bridges.
- The mountains all round are out of bounds. You can run up them, but red-banded stakes mark where the Vigil starts to watch. Slide back down in time and you come in fast.

The numbers for slopes and ice are `downhill` and `ice` under `slide` in `js/config.js`.

## Music

Fights play the songs in the `music` folder. To add one, put the file there and add a line to `songs` in `js/config.js`. Set `by` to credit the artist on screen.

Before sharing or hosting the game, check that you have permission to use each song **in a game**. The files are part of the folder, so anyone who gets the game gets them too.

| Song | Artist | Permission |
| --- | --- | --- |
| Night Transit, Platform Rain, Concrete Canopy, Dial-Up Heart, Chrome Moth | Terminal Velocity | Original, made for this game by `tools/songs.cs` |

## The store

Solo waves and online matches pay coins; practice doesn't. Coins buy whole kits, and nothing in the store makes anyone stronger. There is no real money in it. Your balance stays in the top right corner of the menus, and is hidden during a game.

| What you do | Coins |
| --- | --- |
| Take out an enemy | 5 |
| Clear a wave | 20 |
| Beat Kestrel | 150 more |
| Eliminate a player online | 15 |
| Win an online match, or play one to the end | 100, or 40 |

Kestrel (2,000), Seraph (1,500) and Lullaby (1,200) are limited: they leave the store after 31 January 2027, and buyers keep them. Anyone who already had Seraph or Lullaby pieces on when the store opened keeps that kit. To change the date, prices or pay, edit `store` in `js/config.js`.

Coins and kits are saved in the browser, like settings and best runs. They don't follow a player to another browser or computer, clearing the site's data removes them, and somebody who knows how could give themselves more.

## Characters

Press **Locker** in the menu, or click your character, to build your own. Start from a female or male body and a skin tone, pick a blade colour and a pistol or rifle, then use the arrows beside the figure to change each piece: headwear, hair, face, accessory, mask, neck, jacket, top, arms, gear, bottoms and shoes. Accessories are glasses and earrings. Gear is what hangs from your belt or goes over your shoulders. Most pieces come in other colours, and lit parts match your blade. Drag the figure to turn it. With the arrow keys, up and down pick a row, left and right change it. It saves as you go, and everyone online sees what you wear.

A kit puts on a whole outfit at once. Mix pieces from any of them:

| Kit | |
| --- | --- |
| Static | Puffer jacket, baggy jeans, headphones, black tears |
| Slipstream | Techwear: visor, respirator, cargos, split-toe shoes |
| Vesper | Gothic formal: tailcoat, veil, spiked crown |
| Roadburn | Biker leathers: goggles, shoulder spikes, a grinning bandana |
| Ossuary | Armour grown out of bones: thorned helm, skull, and the head of a wooden horse on the belt |
| Sable | Black on black and gold: a coat with a splintered collar, one dark lens, and a second coat over the shoulders |
| Eulogy | Dressed for a funeral: suit and tie, bandaged brow, green earrings, and a book strapped shut |
| Whiteout | Lost in the snow: patchwork cap with ear muffs, thick glasses, taped-up snow suit, and a snowball launcher |
| Seraph | An angel after the fall: four black wings that open when you jump, long silver hair, a laced bodice, torn skirts and plumed boots |
| Lullaby | Never quite awake: nightcap with a bobble, plaid pyjamas open over a T-shirt, sleep mask, claw slippers, and a pillow and bear on a strap. It nods off now and then. |
| Blank | Plain basics to build on |
| Stray, Marrow, Hush | The clothes of the enemies you fight |
| Kestrel | Beat Kestrel, the wave 5 boss, or buy it in the store. You can try it on before then. |

To add a piece, name it in `ITEMS` in `js/looks.js`, then shape it under the same name in `js/clothes.js`, or in `js/heads.js` for hair, faces, headwear and masks. `js/crew.js` has Ossuary, Sable, Eulogy and Whiteout from head to toe, and `js/nocturne.js` has Seraph and Lullaby, which makes them good examples of a whole kit.

### Older character sets

Everyone in the game is sculpted, the set you can dress. Two other sets are still in the code but switched off. To use one, change `models` in `js/config.js`. Neither can change clothes.

- `blocky`: the first set. It only comes as Stray, Marrow, Hush and Kestrel, so it shows whoever your outfit is closest to.
- `vroid`: characters made in [VRoid Studio](https://vroid.com/en/studio), for anyone wearing the matching kit unchanged. Everyone else stays sculpted.

To add a VRoid character, export it as a `.vrm` file and run this from the game folder:

```powershell
powershell -ExecutionPolicy Bypass -File tools\add-character.ps1 -Vrm "C:\path\to\character.vrm" -As Stray
```

`-As` is who it replaces: Stray, Marrow, Hush or Kestrel. To remove one, delete its line from `characters` in `js/config.js`.

## Code

| File | What it does |
| --- | --- |
| `js/config.js` | Every number that affects game feel. Start here to tune. |
| `js/looks.js` | Everything there is to wear: pieces, kits, colours and what has to be earned. Blade colours too. |
| `js/world.js` | The Runway and The Shaft, collision, raycasts, open ground |
| `js/maps.js` | The five larger online maps. Add one here, then list it under `online` in `js/config.js`. |
| `js/deadfall.js`, `js/winter.js` | The snow forest: the lie of the land and what stands on it; what all of it looks like, and the falling snow |
| `js/nav.js` | Enemy pathfinding |
| `js/player.js` | Movement, wall running, guns, blade combo, finisher, parry, instability |
| `js/bullets.js` | Projectiles and parrying |
| `js/vigil.js` | The marksmen who shoot anyone out of bounds |
| `js/bots.js`, `js/rival.js` | The three enemy types, and the boss |
| `js/style.js` | Style meter |
| `js/match.js` | Waves, practice and scoring |
| `js/online.js`, `js/net.js` | Online modes, teams and scoring; connections, codes and public matchmaking |
| `js/game.js` | Input, menus, main loop |
| `js/wardrobe.js` | The locker screen |
| `js/store.js` | The store: coins, what you own, and its screen |
| `js/figures.js` | How the sculpted characters are put together, and how everyone moves |
| `js/clothes.js`, `js/heads.js` | The two bodies and most clothes; faces, hair, headwear and masks |
| `js/crew.js`, `js/nocturne.js` | Six more kits, with their accessories and gear |
| `js/wings.js` | How wings are made, how they move, and loose feathers |
| `js/stance.js` | How others look on the move: running any way or along a wall, jumping, dashing, crouching, sliding and staggering |
| `js/weapons.js` | The pistol, rifles and blade |
| `js/avatars.js`, `js/corpses.js` | Every character with what they carry, and the older blocky set; what is left of anyone defeated |
| `js/vrm.js` | Loads characters made in VRoid Studio (switched off) |
| `js/render.js`, `js/hud.js` | Graphics, HUD |
| `js/audio.js`, `js/music.js` | Sound effects; menu music (generated live) and fight songs |

The rules files don't touch the page or the graphics, and run on a fixed 120 Hz step. That keeps the door open for running the same rules on a server, which ranked play would need.

`tools/serve.ps1` is an optional local server for development. `tools/make-songs.ps1` renders the original tracks again if you change `tools/songs.cs`.

## If the game stutters or stops

- Tick **Lighter graphics** under **Settings** in the menu. It draws fewer pixels and a coarser shadow. The game turns it on by itself if the graphics card gives up during play, and the picture normally comes back within a second or two.
- **Copy problem report** shows up in the menus once something has gone wrong. It copies what failed, the browser and the graphics card. It stays on that computer unless the player pastes it somewhere.

One part failing doesn't stop the others: `TV.fault` in `js/world.js` notes it and the game carries on. Shaders are all built in the menu (`warmUp` in `js/render.js`) and never thrown away, so nothing has to be built during a fight. If you add a new kind of material, add a kit that uses it to `RARE` there.

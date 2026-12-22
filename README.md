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
| Left click on a staggered enemy, blade out | Finisher: rush in and execute |
| Right click (hold) | Grapple, fired from the left hand |
| F | Parry. Sends bullets back and refills ammo. Parrying a blade staggers its owner. |
| Scroll, Q, 1, 2 | Switch between gun and blade |
| R | Reload |
| Tab (hold) | Scoreboard: kills and your five best runs, or everyone in an online match |
| Esc | Pause |

In practice mode, B changes which enemy you practise against, including the boss.

**Waves:** Kestrel, the boss, arrives every fifth wave. Beat him once to unlock his look. Your style rank (Drift, Surge, Sever, Mach, Terminal) multiplies your score. Repeating the same trick earns less.

**Ctrl+W:** browsers close the tab on Ctrl+W, which is easy to hit while sliding. With "Play fullscreen" on (the default), Chrome and Edge hand those keys to the game instead. In Firefox the browser asks before closing. Outside fullscreen, Ctrl+Tab also switches browser tabs, so let go of the slide before opening the scoreboard.

## Playing online

Press **Play online**, pick a mode, then find a public match or start a private one.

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
- Your hits are judged on your screen, and parries on the defender's screen. There is no cheat protection, ranking or reporting.

### Maps

| Map | |
| --- | --- |
| Dead Mall | Two floors round an atrium, with escalators, a footbridge and gutted shops. Indoors. |
| Requiem | A ruined cathedral with side galleries. Indoors. |
| Last Stop | An underground station with two dead trains you can run through. Indoors. |
| Skyline | Rooftops above the clouds. Open air. |
| Black Mile | A motorway that snapped in the middle. Open air. |
| The Shaft | Small, over a drop. 1v1 only. |

Waves and practice stay on The Runway.

The first five are built large so there is room to move fast: Dead Mall is about 147 by 91 metres. To change their size, edit `mapScale` under `online` in `js/config.js`. It works along each side, so 1.75 gives about three times the floor space of 1. Copies with different sizes can't join each other.

## Music

Fights play the songs in the `music` folder. To add one, put the file there and add a line to `songs` in `js/config.js`. Set `by` to credit the artist on screen.

Before sharing or hosting the game, check that you have permission to use each song **in a game**. The files are part of the folder, so anyone who gets the game gets them too.

| Song | Artist | Permission |
| --- | --- | --- |
| Night Transit, Platform Rain, Concrete Canopy, Dial-Up Heart, Chrome Moth | Terminal Velocity | Original, made for this game by `tools/songs.cs` |

## Characters

The menu has a Models switch. Blocky is the first set, Sculpted is the second, and VRoid appears once you add a character made in [VRoid Studio](https://vroid.com/en/studio). To add one, export it as a `.vrm` file and run this from the game folder:

```powershell
powershell -ExecutionPolicy Bypass -File tools\add-character.ps1 -Vrm "C:\path\to\character.vrm" -As Stray
```

`-As` is who it replaces: Stray, Marrow, Hush or Kestrel. Anyone without a VRoid model stays sculpted. To remove one, delete its line from `characters` in `js/config.js`.

## Code

| File | What it does |
| --- | --- |
| `js/config.js` | Every number that affects game feel. Start here to tune. |
| `js/looks.js` | Characters, blade colours and guns you can pick |
| `js/world.js` | The Runway and The Shaft, collision, raycasts |
| `js/maps.js` | The five larger online maps. Add one here, then list it under `online` in `js/config.js`. |
| `js/nav.js` | Enemy pathfinding |
| `js/player.js` | Movement, wall running, guns, blade combo, finisher, parry |
| `js/bullets.js` | Projectiles and parrying |
| `js/bots.js`, `js/rival.js` | The three enemy types, and the boss |
| `js/style.js` | Style meter |
| `js/match.js` | Waves, practice and scoring |
| `js/online.js`, `js/net.js` | Online modes, teams and scoring; connections, codes and public matchmaking |
| `js/game.js` | Input, menus, main loop |
| `js/figures.js` | The sculpted characters: bodies, faces, hair and cloth. Also how both sets of characters move. |
| `js/stance.js` | How others look on the move: running any way or along a wall, jumping, dashing, crouching and sliding |
| `js/weapons.js` | The pistol, rifles and blade |
| `js/avatars.js`, `js/corpses.js` | The blocky characters, and what is left of anyone defeated |
| `js/vrm.js` | Loads characters made in VRoid Studio |
| `js/render.js`, `js/hud.js` | Graphics, HUD |
| `js/audio.js`, `js/music.js` | Sound effects; menu music (generated live) and fight songs |

The rules files don't touch the page or the graphics, and run on a fixed 120 Hz step. That keeps the door open for running the same rules on a server, which ranked play would need.

`tools/serve.ps1` is an optional local server for development. `tools/make-songs.ps1` renders the original tracks again if you change `tools/songs.cs`.

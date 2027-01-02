# Terminal Velocity

A fast browser FPS. The faster you move, the harder you hit.

**To play:** open `index.html` in Chrome, Edge or Firefox. There is nothing to install. It needs an internet connection because it loads Three.js and its font from the web.

**Play** opens a board of modes. Point at a card to read about it, click it, then press the red button, or double-click the card. With the keyboard, the left and right arrows walk along the cards, and Enter chooses and starts. **Practice**, under the cards, starts at once.

| Key | Action |
| --- | --- |
| WASD | Move |
| Space | Jump. Hold it against a wall to wall run; let go to kick off. |
| Shift | Dash (two charges) |
| Ctrl (hold) | Slide, or crouch when you are slow or still. C works too. |
| Left click | Attack: the rifle fires while you hold it, the pistol once for each click, the blade slashes in a two-hit combo |
| Left click on a staggered or destabilized enemy, blade out | Finisher: rush in and execute |
| Right click (hold) | Grapple, fired from the left hand |
| F | Parry. Sends bullets back and refills ammo. Parrying a blade staggers its owner. Missing makes you unstable, see below. |
| Scroll, 1, 2 | Switch weapon. 1 is your first, 2 your second. |
| Q | Change your loadout, Blader or Gunner, when you are not in a fight |
| R | Reload |
| G (hold) | Emote wheel: point with the mouse, let go to do it. Stand still for it. Tap G, or do anything else, to end it. |
| Enter or T | Chat, in online matches. Enter sends it, Esc or an empty line closes it |
| Tab (hold) | Scoreboard: kills and your five best runs, or everyone in an online match |
| Esc | Pause |

**Settings** has five tabs: Display, Audio, Keyboard & Mouse (Touch on a phone), Controller and Social. It opens from the gear in the menu and from the pause screen. Under Audio, weapons, hits, emote songs and the background each have a slider of their own. The small arrow above a slider is where it normally is, and **Reset this tab** puts one tab back.

**Keyboard & Mouse**, in the settings, or **Change controls** in How to play, puts any of this on other keys or mouse buttons, two for each. Click a place and press what you want there; to use the left button, click the same place again. If something else had that key, the two change places. The small cross or Delete clears a place, and **Reset this tab** puts everything back. Esc always pauses. What you hold down, such as the slide, can't go on the mouse wheel. The game shows your own keys everywhere.

In practice mode, B changes which enemy you practise against, including the boss. Leave the arena to practise against the Vigil.

**Waves:** Kestrel, the boss, arrives every fifth wave. Beat Kestrel once and the whole kit is yours in the locker, or buy it in the store. Your style rank (Drift, Surge, Sever, Mach, Terminal) multiplies your score. Repeating the same trick earns less.

**Ctrl+W:** browsers close the tab on Ctrl+W, which is easy to hit while sliding. With "Play fullscreen" on (the default), Chrome and Edge hand those keys to the game instead. In Firefox the browser asks before closing. Outside fullscreen, Ctrl+Tab also switches browser tabs, so let go of the slide before opening the scoreboard.

## With a controller

Works on a PC and on a phone, in every mode. Pair it with the computer or phone by Bluetooth, or plug it in, open the game and press any button. The buttons are drawn as on the controller you hold. Xbox, PlayStation and Nintendo controllers are known. The table has Xbox names, and on the others it is the button in the same place.

| Button | Action |
| --- | --- |
| Left stick | Move |
| Right stick | Look. Kept all the way over it turns faster. |
| A | Jump. Jump once to run along the next wall, again to kick off. |
| B, or the right stick pressed down (hold) | Slide or crouch |
| X, Y | Reload, switch weapon |
| LT (hold), RT | Grapple, attack |
| LB, RB | Dash, parry |
| D-pad up (hold) | Emote wheel, point with the right stick |
| D-pad down | Change your loadout |
| D-pad right | Next enemy in practice. After a private match, the host takes everyone back to the lobby. |
| View (hold), Menu | Scoreboard, pause |

**Controller**, in the settings, moves these to other buttons, two for each. A chooses a place, the next button you press goes there, and X clears one. The sticks and Menu stay as they are. In the menus the buttons always do the same:

The left stick or the D-pad moves, A presses, B goes back, LB and RB switch tabs, and the right stick scrolls or turns what you look at. Names and match codes need a keyboard.

**Aiming is slower beside an enemy**, as on a phone, but never in Competitive, and it can be turned off in the settings. The view never turns by itself, and on a controller guns never fire by themselves. The settings also have the controller's sensitivity, and looking up by pushing down.

Mouse, keyboard or a finger on the screen take over again as soon as they are used. A browser may want one click or tap before it plays sound or goes fullscreen. Controllers a browser has no button layout for, such as some in Firefox, are not recognised: use Chrome or Edge.

The controls are in `js/pad.js`, their numbers are `pad` in `js/config.js`. What each key and button does for a new player is the list at the top of `js/keys.js`, the screen to change it is `js/controls.js` with `css/controls.css`, and the drawings of buttons are in `js/glyphs.js`.

## On a phone

The whole game, held sideways. The menus also work upright. The left thumb moves, the right one looks around and has the buttons, and a thumb on a button can aim as well. Three things make up for having only two thumbs:

- **Wall runs:** jump once and you run along the next wall you come to. Jump again to kick off.
- **Guns fire by themselves** when you point at an enemy, in short bursts that stay steady. Hold the button to go on for longer. It can be turned off in the settings.
- **Aiming is slower beside an enemy.** The view never turns by itself.

The buttons at the top left are pause, the scoreboard (hold it), the emotes (tap one on the wheel), the chat in online matches, and the loadout when you can change it. While you are down, a tap skips the kill cam or goes to the next team-mate.

**Who you meet:** in Quick Play and Competitive phones only meet phones, and computers only computers. Everybody can play together in a private match: a small picture beside each name says who is on what, and the host can turn off the guns that fire by themselves with **Phone auto fire**. A phone with a controller counts as a phone. After 30 seconds bots fill the empty places in Quick Play too, Medium ones, up to 5 players in Battlegrounds. That is `pocket` under `online` in `js/config.js`. The player who runs the match should stay in the game: a phone stops it when you open another app, and then the match ends for everyone.

The graphics start high and step down until it runs smoothly. The pause screen says how many frames a second it gets. To try it without publishing, run `tools/phone.ps1` and open the address it shows on a phone on the same Wi-Fi.

An iPhone can't show a page fullscreen. Share, then Add to Home Screen, puts the game there, and opened from there it has no tabs or address bar. Its picture is `art/icon-*.png`, drawn from `tools/icon.svg`, and the one on a browser tab from `tools/icon-tab.svg`.

The controls are in `js/touch.js`, their numbers are `touch` in `js/config.js`, and the steps of the graphics are `STEPS` in `js/render.js`.

## Loadouts

When a match begins, two cards come up and everyone has 10 seconds to choose. On your own it starts as soon as you have chosen. Online it starts for everyone at the same moment, and nobody can move before that. Once everyone has chosen, the rest of the 10 seconds is skipped and it counts down from 5. If you don't choose, you play the one you used last.

To change later, press **Q**, then click, or press 1 or 2. Q again closes the cards. You can't change in the middle of a fight:

- **Online:** while you are down and between rounds. In Battlegrounds also in the first moment back, while you are still protected and have not attacked.
- **Solo waves:** between waves, and in the first 5 seconds of one (`grace` in `js/config.js`).
- **Practice, and warming up online:** whenever you like.

- Changing takes 0.6 seconds. It has to wait while you parry, finish somebody or are destabilized.
- Each gun keeps the bullets it had, so changing is not a free reload.
- While you are down you can change as well, and come back with the other one.
- Everyone online sees what you carry. Whoever drops in on a running match chooses first, and only then turns up among the others.

| | Blader | Gunner |
| --- | --- | --- |
| First weapon, in your hand at the start | Katana | Rifle |
| Second weapon | Pistol | Dagger |
| The two slashes | 30 and 38 damage, one every 0.33 seconds | 18 and 22 damage, one every 0.28 seconds |
| Reach | 5 metres | 3.2 metres |
| Finisher | From up to 7 metres away | From up to 5.5 metres away, with 70% of the damage |
| A parry works for | 0.2 seconds, perfect in the first 0.09 | 0.1 seconds, perfect in the first 0.045 |
| Against a burst of bullets, up to | 0.4 seconds | 0.3 seconds |
| When katana and dagger clash at the same speed | The instability bar goes up 11% | It goes up 27% |

You always parry with your blade, so a Gunner has 0.1 seconds with the rifle in hand as well. A finisher still executes anything but Kestrel and other players in one blow. To change any of this, edit `loadouts` and `blades` in `js/config.js`. The time to choose is `pick` in the same file, and 0 starts a match at once with the loadout used last. How long a change takes is `swap`, under `weapons`.

**Damage:** everyone has 100 health. A rifle bullet does 12 and a pistol bullet 18, and one to the head does double, so at running speed the rifle needs 9 to the body or 5 to the head. Going faster than you can run makes everything you do hit harder, up to 2.5 times. The hit marker is red for the head only, and larger for a kill. A kill of yours also puts a skull and the name next to the crosshair, both red for the head too, and so is the headshot sign in the kill feed. How long it stays is `killMark` in `js/config.js`.

**Parrying bullets:** a bullet you send back does what it would have done to you, however well you timed it. One press turns bullets for 0.4 seconds at most with the katana and 0.3 with the dagger, and then you can't parry for 0.4. It always goes where you look, so you have to aim it yourself, and one to the head doesn't do double. A normal parry gives back a little ammo and takes 10% off your instability bar. A perfect one fills your ammo and takes off 25%. Each bullet gets its own move. The first always goes out to the left. After that you block instead of cut: the blade lies flat across the view, snaps to the right, high across or to the left, and stays there until the next bullet. Which one is random, but never the same twice in a row. Everyone sees the same ones, in the kill cam too, and they change nothing about the timing. It works the same in every mode. The numbers are `shot` under `parry` in `js/config.js`, and how long one press lasts is `guard` under `blades`.

## Recoil

| | Rifle | Pistol |
| --- | --- | --- |
| Steady, with your feet on the ground, even running or sliding | The first 10 shots, about a second | The first 3 quick shots |
| After that | Climbs about 5 degrees, then swings from side to side, first left or first right by chance | Climbs with every quick shot, and swings a little |
| Steady again after a full spray | Under a second without firing | About a second |
| In the air, on a wall or on the grapple | Up to 5 degrees off, from the first shot | Up to 4 degrees off, from the first shot |

The camera shows half of the climb and the bullets go all the way, so pull down further than it looks. The crosshair opens as wide as the next shot could stray. Shots are steady again a moment after landing. Enemies in solo waves aim as before.

To change any of this, edit `recoil` in `js/config.js`, once for each gun and once for how the camera moves.

## Instability

The bar at the top of the screen shows how close you are to losing your balance. It appears once there is something in it, and it is always draining, by about 2.4% a second.

| What happens | The bar |
| --- | --- |
| A parry that catches nothing | Up 20%, and more for each one after it in a row |
| Two blades meet: a clash | Up 10 to 27% for both of you, and more for whoever is slower or holds the dagger |
| Your sword hits | Down 15% |
| A good parry | Down 25%, or 10% for a bullet unless the parry is perfect, and the next miss costs 20% again |
| An elimination | Empty at once. It also ends both of the states below |

**Parry fatigue:** when there is no room left for a missed parry, you can't parry for 3 seconds. You can still attack. The diamond under the crosshair is red whenever the next miss would do this.

**Staggered:** when someone parries your slash, you reel for 1.2 seconds. You can't attack or parry, and they can finish you off, but you keep your own colours and your bar stays as it is. It is the same for everyone: you, other players, duelists and Kestrel, whether or not the parry was perfect.

**Destabilized:** when blades clash while your bar is full or you are fatigued, you can't attack or parry for 5 seconds. You can still run, slide, dash and grapple, so get away: others see you in red and can finish you off. Surviving a finisher ends it early.

Duelists and Kestrel have a bar too. Clashes fill it, and once it is full they are destabilized as well, for about 2 seconds. Red always means destabilized.

To change any of this, edit `clash`, `instability` and `stagger` under `parry` in `js/config.js`.

## Out of bounds

Every map has an edge, with ground past it. Nothing stops you from going there, but the Vigil, marksmen nobody ever sees, shoot anyone who does.

1. The sides of the screen turn red and an alarm sounds. You have three seconds to turn back.
2. In the last second they take aim. A red line shows where the shot will come from, and a ring closes around your crosshair.
3. The shot lands as the ring closes, and it kills.

You can parry it: face the shot and press F at the last moment. It becomes your bullet and flies wherever you are looking. It does 45 damage to another player, or 90 to the head. The next shot follows 1.6 seconds later, and each one after that comes sooner, until they are half a second apart.

In practice mode a shot only sends you back to the middle, so that is the place to learn the timing. To change the timings, edit `vigil` in `js/config.js`. Where a map ends is its `edge`, in `js/maps.js`, or in `js/world.js` for The Runway and The Shaft. On Deadfall it is where the mountains begin: `rim` in `js/deadfall.js`. On Low Tide it is the sea.

## Playing online

Press **Play**. At the top, choose **Quick Play** or **Competitive**. To meet strangers, pick a mode and press **Find a match**. To play with friends, press **Private match**.

| Mode | Players | How to win |
| --- | --- | --- |
| Battlegrounds | 2 to 8, everyone for themselves | First to 20 kills, or the most after 8 minutes. You respawn. |
| 1v1 | 2 | First to 5 rounds |
| 2v2, 3v3 | 4, 6 | Take out the other team to win a round. First to 5. When you are down you watch a team-mate; click for the next one. |

- **Quick Play:** computers and phones each have their own matches, see [On a phone](#on-a-phone). You warm up in an arena while the game looks for people. Battlegrounds starts with two players and others can drop in. Team modes start when they are full.
- **Private:** you get a lobby with a six-character code. Send it to your friends: they press **Private match** too and type it in under **Got a code?** Whoever made the lobby sets the mode and the map with the arrows. If somebody was **Ready** already, they have to press it again. The match starts when everyone has. Teams can be uneven, such as 1 against 2. If you host the folder on a website, the button copies an invite link instead.
- **Bots:** in a private match the host can fill the empty places with bots: **None**, **Easy**, **Medium** or **Hard**, with the third pair of arrows. They have the same health, weapons and rules as you, choose their own loadout, and only differ in how well they aim, react, parry and move. A friend who joins takes the place of one, and if somebody leaves a bot steps in. A match with bots in it pays no coins and doesn't count towards contracts or achievements. The host's computer or phone plays them. How good each level is stands under `crowd` in `js/config.js`.
- **Kill cam:** when another player or a bot takes you out, you see the last 5 seconds again over their shoulder. Click or press Space to skip it. The next round waits for it, and in Battlegrounds you come back when it is over. If you fall to your death or the Vigil get you, you see yourself instead, and how it happened. Solo waves and practice have none. Each browser keeps the last seconds itself, so nothing extra is sent. The numbers are `killCam` in `js/config.js`, and a `time` of 0 turns it off.
- **Return to lobby:** in a private match the host can press Esc and **Return to lobby**, or L once a match is over. Everyone goes back together, with the same code, and the host can pick another mode. You keep the coins you earned, but a match that was not finished pays nothing for winning or playing it to the end.
- When a match ends the next one starts by itself, and everyone chooses a loadout again. In public, and in private with the map set to Random, it moves to another map.

**Enemies have a faint, thin red edge**, the same at any distance, so that you can make them out in the dark. It never shows through walls, team-mates have none, and it is much fainter while the power is out on Blackout. Somebody destabilized is still red all over. The numbers are `outline` in `js/config.js`, and a `strength` of 0 turns it off.

Good to know:

- Everyone needs the same version of the game.
- One player's browser runs the match and passes messages on.
- In **public matches** everything goes through a relay, so players can't see each other's IP addresses. If the relay can't be reached, no public match starts. In a **private match** browsers connect directly if they can, which is faster, and use the relay only if they can't. There the host can see the IP address of everyone who joins, and they can see the host's.
- If that player leaves, the match ends. In public matches the game then looks for another.
- The free public [PeerJS](https://peerjs.com) service introduces the browsers and keeps the list of open matches. If it is down, nobody can connect. Some office, school and mobile networks block direct connections, and the relay gets through most of them.
- Your hits are judged on your screen, and parries on the defender's screen. A clash counts for both of you as soon as either screen shows it. There is no cheat protection or reporting.

### The relay

It is Cloudflare's Realtime TURN service. 1,000 GB a month are free, then it costs $0.05 for each GB. There is no spending limit, so look at the usage in the Cloudflare dashboard now and then.

The game gets a pass from a small program on Cloudflare, `tools/relay-worker.js`, which keeps the key and only answers the game's own site. A pass works for 6 hours. Its address is `relay` under `online` in `js/config.js`, and with an empty one everyone connects directly, strangers as well. If the game moves to another address, add it to `ALLOWED` at the top of the program. To stop the relay, delete its key in the dashboard: public matches stop working, private ones connect directly.

### Competitive

1v1, 2v2 and 3v3 for rank points. The ranks are Bronze, Silver, Gold, Platinum and Diamond, each in three steps of 100 points, and Terminal at the top. Everybody starts at Bronze 1, and the rank is the same in every mode.

- **Queue:** 30 seconds to find players of about your rank. Then bots take the empty places and the match starts. Bronze and Silver get Easy bots, Gold and Platinum Medium, Diamond and Terminal Hard.
- **Points:** about 25 for a win and 20 off for a loss. Beating a higher rank pays more, and losing to one costs less. Matches with bots count in full for now.
- **Leaving** a match before it is over counts as a loss, and so does closing the page. In 1v1 the other player wins. In teams a bot takes the place. If the player who runs the match loses the connection, nobody's rank changes; if they walk out, their opponents win.
- A match that began with bots in it pays no coins and doesn't count towards contracts or achievements.
- Your points are kept in your own browser, so for now a rank proves nothing. There are no levels yet, so everyone can play it.

The numbers are under `ranked` in `js/config.js`, the ranks in `js/ranks.js`, their looks in `css/ranks.css`.

### Maps

| Map | |
| --- | --- |
| Express | Three freight trains side by side at full speed, at night. Fall off and you are dead. Open air. Not in 1v1. |
| Last Ride | An abandoned amusement park: a carousel, a big wheel, a mirror maze, and a coaster track you can run along. Open air. Not in 1v1. |
| Low Tide | Two wrecked cargo ships on black sand at night, with cranes over them. Open air, and something lives in the water. Not in 1v1. |
| Blackout | A wide neon street in the rain, with a square, a stalled tram, bridges, shops and alleys. The power fails now and then. Open air. |
| The Opera | A burnt-out theatre: seats, balconies, a stage and a maze behind it. Indoors. |
| Ward Zero | An abandoned hospital on two floors, joined where the upper one fell in. Indoors. |
| Cold Storage | A server hall: wide aisles between high and low rows, catwalks above. Indoors. Not in 1v1. |
| Dead Air | An airliner that broke in two over a canyon. Small, 1v1 only. |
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

**Deadfall** is about 125 metres across and always the same size. Its ground is open and uneven, and that plays differently:

- A slide gathers speed downhill and loses less of it on ice. A frozen stream runs right through the valley.
- A grapple catches branches as well as trunks. Two pairs of hunters' platforms stand in the trees, joined by rope bridges.
- The mountains all round are out of bounds. You can run up them, but red-banded stakes mark where the Vigil starts to watch. Slide back down in time and you come in fast.

The numbers for slopes and ice are `downhill` and `ice` under `slide` in `js/config.js`.

The eight newest maps are written in metres and always the same size too:

- **How big:** Low Tide, Blackout, The Opera, Ward Zero and Cold Storage each have about 14,000 to 16,500 square metres to fight on, all floors counted. All but Low Tide are drawn small and then pulled apart along lines, which are the numbers in `stretch` at the top of each map's file: [where, how many metres to put in].
- **Express:** about 15,500 square metres on three trains, 186 metres long. The red and the blue train are the same, turned round. The trains stand still and the land goes by: forest, fields, towns, a station, a river, a tunnel with another train coming the other way before it. It goes by the computer's clock, so everyone in a match sees about the same. The gaps between the trains are 5 metres. You can jump them with a run-up, and there are planks at four places. Falling on the tracks kills, except in the lobby and during your spawn protection, when you are put back. Bots mind the edge. A grapple catches the crane and what hangs from it. The land and its order are `PLAN` in `js/rush.js`, the speed is `rush` in `js/express.js`, and `RAIL` in `js/audio.js` is how loud the train is.
- **Last Ride:** about 17,800 square metres. The left and right half are the same. The coaster track goes all the way round and is broken over the path at both ends of the park, so you have to jump there; stairs beside the path lead up to it. A grapple catches the wheel, its cabins, the tents and the two drop towers. Past the fence the Vigil watches.
- **Low Tide:** the sea all round is out of bounds. Hulls are long enough to run along, and a grapple catches the cranes. Keep an eye on the water, see **The kraken** below.
- **Blackout:** every 42 seconds the power goes for 8 seconds. Only the signs and the blades still glow. It goes by the clock of the round, so it is dark for everyone at once. You hear the rain, and it gets quieter and duller under a roof; `RAIN` in `js/audio.js` is how loud it is. The numbers are `cut` in `js/blackout.js`.
- **The Opera:** the chandelier and the bars above the stage hold a grapple. Stairs behind the side doors lead up to the balconies and the gallery over the stage.
- **Cold Storage:** the tops of the racks are a third way through, between the floor and the catwalks.
- **Dead Air:** you can fight through the cabin, on its roof, or on the ledges down in the canyon. Falling to the bottom kills.

### The kraken

Something lives in the sea around Low Tide, and under its sand. In Battlegrounds, 2v2 and 3v3 it attacks about every 20 seconds, and everyone in the match sees the same attack:

- **It grabs you:** its tentacles come up one after the other, look round, and reach for whoever is nearest. They come out of the sea for people up to 18 m from the water, and everywhere else out of the tide pools or up through the sand, which swells just before. The decks, the holds and the crane are within reach too. You are warned half a second before one comes for you. Send it back into the water with one slash, 4 pistol or 6 rifle hits, or a parry just as it touches you. A teammate can do that for you. Or outrun it, or get behind something. If it catches you, slash the arm three times to get free, or a teammate can shoot it. Otherwise it throws you across the map. You can still grapple in the air.
- **It throws a container:** the ring shows where that comes down. Get out, or face it and parry as it lands: then it is cut in two and does nothing to you. Whatever lands stays there as cover until the match is over.
- **It takes the ships:** once per match it tears the front off both ships and drags them into the sea. In Battlegrounds after 2 minutes, in the team modes from round 3.

It never kills anyone from full health: being thrown costs about a third of it, a container about two thirds. Its warnings are pale, because red already has a meaning. For the next match the map is whole again.

It isn't in Competitive, Solo waves or practice. In a private match the host can turn it off with **Hazards** in the lobby, which is only there while the map is Low Tide or Random. Bots fight it or run from it, the easy ones not very well. Phones draw its arms with less detail.

The host's game decides when and where it attacks. Whether somebody was caught or hit is up to their own game, as with bullets. Its numbers are `kraken` in `js/config.js`.

## Emotes

Hold **G** for the emote wheel, push the mouse towards one, and let go. A click does the same, and a right click puts the wheel away. The mouse wheel goes round it too. There are five so far: the Jiggy, the Pharaoh, the Scuba, the Brazilian and the Dab. What goes where on the wheel is under Emotes in the Locker. Stand still on the ground for them, with nothing else going on. Your weapon goes away until you stop, and anything you do ends it. So does being hit. While you do one, you can go straight over to another from the wheel, and a tap of G stops.

- The camera comes out behind you and then goes round to your front by itself. Move the mouse to turn it yourself.
- Everyone online sees you dance, and within 60 metres they hear the song as well, from where you are. The fight music steps back while it plays. While you dance yourself you hear only your own song: no fight music, and nobody else's.
- It works before a round begins and after it is over, too.

The Pharaoh is after the dance by Hugo Hilaire, to "prince of egypt" by Mofe. It goes round every 32 beats, about 16 seconds.

The Scuba is after the dance to "SCUBA JUKE (IT STANKKK)" by h5wk, and goes round every 4 beats. The Brazilian is after the dance to "BREGA DO SCUBA" by prodbydxm and DJ Portu, and goes round every 8 beats, about 5 seconds. The Scuba's song plays from its beginning, the Brazilian's from just before the drop.

The Dab lands on every "dab" of its sound, two to a round, and goes round every 1.7 seconds. There was a word in that sound that isn't for everybody. The tape runs down in its place, and only that version is in the game.

The moves are lists of what is where when, in `js/emotes.js`. The wheel is in `js/wheel.js`, and its pictures are `art/emote-<name>.webp`, made by `tools/posters.js`. The songs are in `js/jiggy.js`, `js/pharaoh.js`, `js/scuba.js`, `js/brazilian.js` and `js/dab.js`, and where they loop is in `js/beat.js`. How the camera moves is `emote` in `js/config.js`. An online match sends the place of an emote in the list, so add new ones at the end.

## Music

Fights play the songs in the `music` folder. To add one, put the file there and add a line to `songs` in `js/config.js`. Set `by` to credit the artist on screen.

Before sharing or hosting the game, check that you have permission to use each song **in a game**. The files are part of the folder, so anyone who gets the game gets them too.

| Song | Artist | Permission |
| --- | --- | --- |
| Night Transit, Platform Rain, Concrete Canopy, Dial-Up Heart, Chrome Moth | Terminal Velocity | Original, made for this game by `tools/songs.cs` |
| [Afterglow](https://www.youtube.com/watch?v=R5fxL8KawDc) | motionBBY | Credited on screen when it plays. For the producer's terms see the link |

## The store

Solo waves and online matches pay coins; practice doesn't. Coins buy whole kits, and crates with a weapon finish in them. Nothing in the store makes anyone stronger, and there is no real money in it. Your balance stays in the top right corner of the menus, and is hidden during a game.

| What you do | Coins |
| --- | --- |
| Take out an enemy | 5 |
| Clear a wave | 20 |
| Beat Kestrel | 150 more |
| Eliminate a player online | 15 |
| Win an online match, or play one to the end | 100, or 40 |

Contracts and achievements pay coins too, see below.

Kestrel (2,000), Seraph (1,500) and Lullaby (1,200) are limited: they leave the store after 31 January 2027, and buyers keep them. Anyone who already had Seraph or Lullaby pieces on when the store opened keeps that kit. To change the date, prices or pay, edit `store` in `js/config.js`.

Coins, kits and finishes are saved in the browser, like settings and best runs. They don't follow a player to another browser or computer, clearing the site's data removes them, and somebody who knows how could give themselves more.

### The Dead Drop

A crate for 250 coins with one weapon finish in it. The first one is free. There are 20 finishes, five each for the pistol, the rifle, the katana and the dagger, and they only change how a weapon looks. A crate can hold any of them, whichever loadout you play. Drag a weapon in the Dead Drop to turn it, and scroll up to see it up close. Put them on in the locker, where you can also try on the ones you don't have. Everyone online sees them.

| Rank | Finishes | Chance | Coins back for a repeat |
| --- | --- | --- | --- |
| Drift | 7 | 50% | 75 |
| Surge | 5 | 28% | 100 |
| Sever | 4 | 13.5% | 150 |
| Mach | 3 | 6% | 300 |
| Terminal | 1 | 2.5% | 750 |

- Nothing comes twice until you have everything of its rank. After that, a repeat pays coins back.
- At least one crate in every ten is Sever or better.
- The chances on the screen are the ones the crate is drawn with, and the strip of finishes is never arranged to look like a near miss.
- The result is decided and saved the moment a crate is opened, so closing the page loses nothing. A click, Space, Enter or Esc skips to it.
- All 20 take about 60 crates on average. Whoever has them all can't open any more, so nobody pays for nothing.

Long Stare, for the rifle, is alive. Every eye on it blinks on its own, some that are shut look out for a few seconds now and then, and the big one blinks slowly about every ten seconds, which puts its red line out as well. When its owner eliminates somebody, every eye snaps open and glows, then they drift shut again one by one.

Still Beating, for the dagger, has a heart in it. Its veins light up in a slow double beat that runs from the hand to the tip, and race for a few seconds when its owner eliminates somebody.

Everyone else sees both of these too. With less movement switched on in the system settings the eyes and the light stay still.

Coins can only be earned. Think twice before ever selling them: in some countries, crates bought with real money count as gambling.

To change the price or the guarantee, edit `crate` under `store` in `js/config.js`. The chances and the coins back are in `RANKS` at the top of `js/finishes.js`. To add a finish, add a line to `LIST` there and draw it under the same name in `PAINT`. One with eyes needs `eyes: true` and is drawn twice, with all of them open and with all of them shut: `lids()` in the same file and `coatEye` in `js/weapons.js` do the rest. One with a heartbeat needs `pulse`, and its light is what beats: see `coatHeart` in `js/weapons.js`. Then make `art/finishes.webp` again with `tools/posters.js`: the cards cut their pictures out of that one sheet, in the order of the list.

## Contracts and achievements

The three icons at the bottom left of the menu open the settings, the contracts and the achievements. Progress counts in Solo waves and online, never in practice. The coins wait until the player presses **Claim**, and a red dot on the icon says there are some. Contracts finished but not claimed when their time is up move to an Unclaimed list, so nothing is lost.

- **Contracts**: four daily ones (75 coins each) and four weekly ones (250 each), with 100 or 400 more for finishing any three. New daily ones come at midnight and new weekly ones on Monday, by the player's own clock. The date decides which ones, so everyone gets the same. One of the four is always online only.
- **Achievements**: 22, worth 50 to 500 coins each, once.

Progress is kept in the browser, like coins. To change or add any, edit the lists at the top of `js/goals.js`.

## Characters

Press **Locker** in the menu, or click your character, to build your own. Under **Saved** you can keep 10 of them: click an empty place to save what you have on, and click a saved one to put it on. Each holds the body, skin, clothes, colours, blade and weapon finishes, and can be renamed, replaced or deleted. They are kept in this browser only. The first card is **Randomize**: with it on, every match starts with one of them, never the same one twice in a row, and switching it off brings back what you wore before if that wasn't saved. Rematches in the same public match keep the one you have. Start from a female or male body and a skin tone, choose a blade colour and a finish for each weapon, then use the arrows beside the figure to change each piece: headwear, hair, face, accessory, mask, neck, jacket, top, arms, gear, bottoms and shoes. Accessories are glasses and earrings. Gear is what hangs from your belt or goes over your shoulders. Most pieces come in other colours, and lit parts match your blade. Drag the figure to turn it. With the arrow keys, up and down pick a row, left and right change it. It saves as you go, and everyone online sees what you wear.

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
| `js/harbour.js`, `js/wreck.js`, `js/blackout.js`, `js/storage.js`, `js/opera.js`, `js/ward.js` | Low Tide, Dead Air, Blackout, Cold Storage, The Opera and Ward Zero, one file each |
| `js/ride.js` | Last Ride |
| `js/express.js`, `js/rush.js` | Express: the trains; the land, the tunnel and the other train that go by |
| `js/shapes.js` | Round things for maps: wheels, tents, posts, pipes and ropes. Only what you see; what stops you is always a box |
| `js/draft.js` | What those eight are drawn with: walls with doors, floors with holes, stairs, railings, and building one half twice |
| `js/ground.js` | Sand, sea, rain, the power cut and the failing tubes |
| `js/nav.js` | Enemy pathfinding |
| `js/player.js` | Movement, wall running, guns, blade combo, finisher, parry, instability |
| `js/bullets.js` | Projectiles and parrying |
| `js/vigil.js` | The marksmen who shoot anyone out of bounds |
| `js/kraken.js`, `js/tentacles.js` | The kraken on Low Tide. The first holds its rules, the shape of its arms and what it has done to the map, the second how it all looks |
| `js/bots.js`, `js/rival.js` | The three enemy types, and the boss |
| `js/style.js` | Style meter |
| `js/match.js` | Waves, practice and scoring |
| `js/online.js`, `js/net.js` | Online modes, teams and scoring; connections, codes and public matchmaking |
| `js/crowd.js`, `js/routes.js` | The bots in private and Competitive matches, and in Quick Play on phones: what they decide to do, and how they find their way around the online maps |
| `js/game.js` | Input, menus, main loop |
| `js/board.js` | The board that Play opens, and the lobby of a private match. Their looks are in `css/board.css`, their pictures in `art`. |
| `js/replay.js` | The kill cam: keeps the last seconds of an online match and shows them again. |
| `js/pick.js` | The two cards for choosing a loadout, at the start of a match and with Q. Their looks are in `css/pick.css`, their pictures in `art`. |
| `js/wardrobe.js` | The locker screen |
| `js/saved.js` | Saved characters in the Locker. How many is `saves` in `js/config.js`, the looks are in `css/saved.css`. |
| `js/store.js` | The store: coins, what you own, and its screen |
| `js/crate.js`, `js/vault.js` | The Dead Drop: its rules and its screen; the dock it falls into. Their looks are in `css/crate.css`. |
| `js/finishes.js` | Weapon finishes: the list, the chances of each rank, and what is painted on the weapons |
| `js/goals.js` | Contracts and achievements: the lists, what counts, and their screens. Their looks are in `css/goals.css`. |
| `js/emotes.js`, `js/beat.js`, `js/jiggy.js`, `js/pharaoh.js`, `js/scuba.js`, `js/brazilian.js`, `js/dab.js` | Emotes: the moves, how their music is played, and the five songs |
| `js/wheel.js` | The emote wheel, in a match and in the Locker. Its looks are in `css/wheel.css`, its pictures in `art`. |
| `js/chat.js` | The chat, in online matches and the lobby. It hides curse words, links and long numbers, both in what you send and in what you hear. Its looks are in `css/chat.css`. |
| `js/touch.js` | Playing on a phone: the stick, the buttons and the gun that fires by itself. Its looks are in `css/touch.css`. |
| `js/pad.js` | Playing with a controller, in a match and in the menus. Its looks are in `css/pad.css`. |
| `js/keys.js` | Which key, mouse button or controller button does what, and what the player changed |
| `js/controls.js` | The lists to change that, in the settings. |
| `js/options.js` | The settings and their tabs. A new setting needs a line in `ROWS` there and its normal value in `NORMAL` in `js/game.js`. Its looks are in `css/controls.css`. |
| `js/glyphs.js` | Drawings of keys, the mouse and the buttons of each kind of controller, for the page and the game screen |
| `js/aid.js` | What phones and controllers share: wall runs without holding jump, and noticing an enemy beside the crosshair |
| `js/figures.js` | How the sculpted characters are put together, and how everyone moves |
| `js/clothes.js`, `js/heads.js` | The two bodies and most clothes; faces, hair, headwear and masks |
| `js/crew.js`, `js/nocturne.js` | Six more kits, with their accessories and gear |
| `js/wings.js` | How wings are made, how they move, and loose feathers |
| `js/stance.js` | How others look on the move: running any way or along a wall, jumping, dashing, crouching, sliding and staggering, and how they hold a rifle |
| `js/weapons.js` | The pistol, rifles, katana and dagger, and how a finish is wrapped around them |
| `js/avatars.js`, `js/corpses.js` | Every character with what they carry, and the older blocky set; what is left of anyone defeated |
| `js/vrm.js` | Loads characters made in VRoid Studio (switched off) |
| `js/render.js`, `js/hud.js` | Graphics, HUD |
| `js/audio.js`, `js/music.js` | Sound effects; menu music (generated live) and fight songs |

The rules files don't touch the page or the graphics, and run on a fixed 120 Hz step. That keeps the door open for running the same rules on a server, which ranked play would need.

`tools/serve.ps1` is an optional local server for development, and `tools/phone.ps1` one that a phone on the same Wi-Fi can reach. `tools/make-songs.ps1` renders the original tracks again if you change `tools/songs.cs`. `tools/posters.js` draws the pictures in `art` again, for when a character changes, or a mode, a loadout, a kit for the store or a finish is added: how to use it is at the top of the file.

## If the game stutters or stops

- Switch on **Lighter graphics** in the settings, under Display. It draws fewer pixels and a coarser shadow. The game turns it on by itself if the graphics card gives up during play, and the picture normally comes back within a second or two.
- **Copy problem report** shows up in the menus once something has gone wrong. It copies what failed, the browser and the graphics card. It stays on that computer unless the player pastes it somewhere.

One part failing doesn't stop the others: `TV.fault` in `js/world.js` notes it and the game carries on. Shaders are all built in the menu (`warmUp` in `js/render.js`) and never thrown away, so nothing has to be built during a fight. If you add a new kind of material, add a kit that uses it to `RARE` there.

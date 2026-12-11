# Personal Portfolio Website

My personal portfolio website, built for the SITE 1101 class project. It introduces me, my education and qualifications, and the projects I have worked on.

- **Live site:** https://cpismayilmmdv.github.io
- **Repository:** https://github.com/cpismayilmmdv/cpismayilmmdv.github.io

## Pages

| Page | File | Content |
| --- | --- | --- |
| Home | `index.html` | Short introduction, three focus areas (Computer Science & AI, Competitive Programming, Other hobbies) and competitive programming profiles (Codeforces, AtCoder, CSES, Eolymp, oj.uz, USACO) |
| About | `about.html` | Background, Education, Qualifications (NOI, IELTS, olympiad preparation camps), ICPC (semifinal, summer camp and a gallery of six certificates that open in a lightbox), Skills and Activities |
| Projects | `projects.html` | Team project cards: Logic Gates, Hour of Code, Robotics, each with an image, description and video link |
| RoadMap | `roadmap.html` | The portfolio as a small game: Bit the robot runs along a track through six stages, all open: Boot (introduction), Memory (background), Workshop (projects), Toolbox (skills), Arena (NOI medals, ICPC and competitive programming profiles) and Finish (links and a replay button). The start screen also offers a 3D parkour game with the same six stages as islands |

Every page has the same navigation bar (Home, About, Projects, RoadMap, and a light/dark theme switch) and the same footer, which has icon links to this repository, my LinkedIn profile and my email.

## Folder structure

```
.
├── index.html            # Home page
├── about.html            # About page
├── projects.html         # Projects page
├── roadmap.html          # RoadMap page (game view of the portfolio)
├── css/
│   └── style.css         # Shared styles (color variables at the top)
├── js/
│   ├── main.js           # Shared behavior: mobile menu, active nav link, footer year
│   ├── theme.js          # Light/dark theme switch, loaded in <head> on every page
│   ├── effects.js        # Section reveal on scroll and theme button animation (every page)
│   ├── cursor.js         # Pointer effect: mouse trail and click/tap ripples (every page)
│   ├── lightbox.js       # Certificate lightbox, loaded only on about.html
│   ├── roadmap.js        # RoadMap stage view (Classic view) and game loader, only on roadmap.html
│   ├── game/             # RoadMap 3D game, loaded only when "Play the game" is pressed
│   │   ├── level-data.js # The level as data: islands, platforms, moving platforms, checkpoints, terminals, hints
│   │   ├── world.js      # Builds the 3D scene (islands, platforms, sky, lights, terminals)
│   │   ├── player.js     # Bit: model, poses, movement and parkour physics (tuning values at the top)
│   │   ├── camera.js     # Third-person follow camera
│   │   ├── ui.js         # HUD, toasts, hints, pause menu, terminal panel, touch controls
│   │   ├── autorun.js    # "Hold to skip": Bit runs the course by itself
│   │   └── game.js       # Main loop; the only global is RoadmapGame
│   └── vendor/
│       └── three.min.js  # Three.js 0.149.0 (MIT license, see below)
├── images/
│   ├── profile.jpg       # My profile photo (Home hero and RoadMap Stage 1)
│   ├── profile-placeholder.svg  # Old placeholder, no longer used
│   ├── icpc/             # ICPC certificate images (Azerbaijan Qualification and Regional Contest)
│   └── projects/         # Project images (project1.jpg, project2.jpg, project3.jpg)
│       └── project-placeholder.svg
└── README.md
```

## Technologies

- HTML5
- CSS3 (Flexbox, Grid, custom properties, media queries for the responsive layout)
- JavaScript (no frameworks; the RoadMap 3D game uses Three.js, stored in `js/vendor/`)
- GitHub Pages for hosting

## Run locally

1. Clone the repository:
   ```
   git clone https://github.com/cpismayilmmdv/cpismayilmmdv.github.io.git
   ```
2. Open `index.html` in a browser, or open the folder in VS Code and use the Live Server extension.

No build step or installation is needed.

## Light/dark theme

The theme button in the navigation bar switches between a light and a dark color scheme. `js/theme.js` follows the visitor's system setting until they choose a theme, then remembers the choice in `localStorage`. It runs in `<head>`, so the theme is applied before the page is drawn. The dark colors are set in `css/style.css` by overriding the color variables under `[data-theme="dark"]`.

The two themes have their own style: the light theme is a warm "notebook" look (paper-white background with a faint grid, indigo and coral accents, round cards), and the dark theme is a "terminal" look (near-black background with a dot grid, cyan and green accents, monospace labels and section titles, sharper cards).

## Interaction effects

Navigation links get an animated underline, cards lift with a warm shadow (light) or a cyan glow (dark), buttons have a small press effect, and the theme button spins when clicked. `js/effects.js` fades headings and cards in as they scroll into view; without JavaScript everything is shown normally. All movement is turned off for visitors who prefer reduced motion.

`js/cursor.js` adds a subtle pointer effect on a full-screen canvas that never blocks clicks: with a mouse, a short fading trail and a ripple on each click (and a slow ripple when the pointer pauses); on touch devices, one ripple per tap. Its colors follow the theme, and it is off for visitors who prefer reduced motion.

## ICPC certificate lightbox

On the About page, each certificate in the ICPC section is a link to its full-size image in `images/icpc/`. `js/lightbox.js` opens it in a lightbox instead, with previous/next buttons, a close button, the arrow keys, Escape, a click on the dark background, and swiping on touch screens. Without JavaScript, the links still open the images.

## RoadMap

All six stages are open:

1. **Boot:** my name, the introduction from the Home page and the profile photo
2. **Memory:** the three Background paragraphs from the About page
3. **Workshop:** the three project cards from the Projects page
4. **Toolbox:** the Skills groups (Languages, Tools, Core skills) from the About page
5. **Arena:** the NOI medals, the ICPC intro and summer camp (with a link to the certificates on the About page) and the six competitive programming profile cards from the Home page
6. **Finish:** links to the GitHub repository, my LinkedIn profile and my email ("Email me"), the Home, About and Projects pages, and a "Replay from the start" button

Each stage is written in `roadmap.html` as a normal `<section>` with these attributes:

- `data-stage`: the stage number (1, 2, 3, ...)
- `data-title`: the short name shown on the track and in the progress bar
- `data-achievement`: the text of the achievement shown on the first visit (optional)
- `data-locked="true"`: shows the stage as a locked "Coming soon" marker (no stage uses it now)

The start screen has two buttons: **Play the game** opens the 3D game below, and **Classic view** opens the stage view described here. The Classic view (and the list) also has a **Play the game** button next to "Show everything as a list", so the visitor can switch to the 3D game at any moment without reloading. Choosing Classic view in the game returns to the Classic view at the stage it was showing, and Quit returns focus to the "Play the game" button that started the game.

`js/roadmap.js` reads every `[data-stage]` section and builds the Classic view around them: a start screen, a progress bar, the track with one marker per stage and Bit the robot. It then shows one stage at a time. You can move with the Previous/Next buttons, the arrow keys, the number keys, a click on a marker, or a swipe on the track. Each stage shows an achievement pop-up on the first visit, and one more ("All stages cleared") appears once all six have been reached. A button with the class `rm-replay` returns the game to Stage 1; it stays hidden without JavaScript. To lock a stage again, add `data-locked="true"`. The page keeps no saved state. Without JavaScript, or after choosing "Show everything as a list", all stages are shown one after another.

## RoadMap 3D game

"Play the game" turns the portfolio into a 3D world: Bit runs and jumps across six floating low-poly islands, one for each stage, and a terminal on each island shows that part of the portfolio. The islands are joined by parkour courses with checkpoints:

1. **Boot to Memory:** a small practice area, an easy hop, a higher step (hold Space), a 6 m gap that needs a sprint-jump and a low block to vault.
2. **Memory to Workshop:** a narrow beam, a low beam to slide under and a ledge to grab and climb.
3. **Workshop to Toolbox:** a short wall-jump shaft between two walls, then a narrow beam onto Toolbox.
4. **Toolbox to Arena:** moderately hard: a 6 m sprint-jump gap, a moving platform and a ledge to climb onto Arena.
5. **Arena to Finish:** a short, easy victory walk over a bridge with two small hops, ending under a glowing arch on the Finish island.

The moves are introduced one after another, each with a hint the first time it is needed, and there is a checkpoint between sections. The game is short: it is meant to take about two minutes to play by hand (each course about 20 to 30 seconds, the walk to Finish a little less). Holding "Hold to skip" from the start reaches the Finish terminal in about half a minute.

- **Loading:** Three.js and the game files load only when one of the "Play the game" buttons is pressed, one after another, and only once per visit, however often the visitor switches between the game and the Classic view. Each new game starts fresh from Boot. The game needs WebGL; without it, or if the files cannot be loaded, a short message under the pressed button offers the Classic view instead. While the game is open, the page behind it is inert (it cannot be focused or read by screen readers).
- **Full screen:** the game opens in full screen (or fills the window where the Fullscreen API is not available, as on some phones). On a computer, click the game to control the camera with the mouse.
- **Pause menu (Esc):** Resume, Restart from the last checkpoint, Skip to the next terminal (starts the auto-run described below, for anyone who finds a move too hard), Classic view and Quit. Leaving full screen or switching tabs also pauses the game, except while a terminal panel is open: the game is already halted then, and the panel stays open exactly as it was.
- **Terminals:** near a terminal, press E to open a panel with a copy of that stage's section from `roadmap.html`, so the text is written only once. Close it with the Close button or Esc. Every link in a panel opens in a new tab (with `rel="noopener noreferrer"`), even those that open in the same tab in the Classic view, so the game and its progress are never left behind. The "Replay from the start" button of Stage 6 is left out of the panel; the result block has "Play again" instead.
- **End of the game:** opening the Finish terminal for the first time ends the run: the timer stops and an "All stages cleared" achievement appears. The Finish panel then shows the result at the top, above the copy of Stage 6: "All stages cleared", the total time, the number of falls and, if it was used, the "Auto-run used" mark, with the buttons **Play again** (a new run from Boot: timer, falls and checkpoints reset), **Classic view** and **Quit**. The Stage 6 links stay below it in the same panel. Closing the panel returns to the game next to the terminal; reopening it shows the same result. There is no separate end screen.
- **Finish celebration:** a glowing arch over the path onto Finish, with a few lights floating up around it in the theme colors. With reduced motion, the lights are not shown.
- **HUD:** the current stage (for example "Stage 5 / 6: Arena"), a timer, a falls counter, achievement pop-ups for each terminal and for the first time each move is used, and hints the first time a move is needed.
- **Themes:** the light theme is a day with a sun; the dark theme is a night with stars and glowing traces. The scene follows the site's theme.
- **Reduced motion:** no camera shake, no bobbing and no fade; the game stays playable.

### Controls

| Action | Keyboard and mouse | Touch screen |
| --- | --- | --- |
| Move | W A S D or arrow keys | Joystick on the left |
| Look around | Mouse (after a click) | Drag on the right side |
| Jump | Space (tap for a hop, hold for a higher jump) | Jump button |
| Sprint | Shift | Sprint button (on/off) |
| Slide | C while sprinting | Slide button |
| Use a terminal | E | Use button |
| Back to the last checkpoint | R | Pause menu |
| Hold to skip (auto-run) | Hold N, or hold the "Hold to skip" button, for 1.5 seconds | Hold the "Hold to skip" button for 1.5 seconds |
| Pause | Esc | Pause button |

### Parkour moves

- **Sprint-jump:** sprinting builds up a higher speed, and the speed at takeoff is kept in the air, so a sprint-jump goes much farther. The two 6 m gaps need it; a running jump without sprint clears the short gaps.
- **Variable jump:** a short tap gives a low hop, holding Space a higher jump.
- **Wall jump:** jump between two facing walls and keep pressing Space: each press kicks Bit up and over to the other wall, without careful steering. Being close to a wall counts as touching it, a press just before touching a wall still counts, and so does one just after leaving it. Sliding down a wall is slowed.
- **Ledge grab:** jump at a high ledge: Bit grabs it whenever its hands come near the top edge, rising or falling. Press Space, W or push toward the ledge to climb up at once (a Space press just before the grab also counts); after half a second Bit climbs up by itself. C lets go.
- **Vault:** running into a knee-high block hops over it automatically.
- **Slide:** press C while sprinting to slide under low beams.
- **Landing roll:** after a high fall, Bit rolls and keeps most of its speed.
- **Moving platforms:** they slide back and forth on a fixed path. Standing on one carries Bit along, and jumping off keeps the platform's speed. Wait for it to come close, then jump on.

Jumps also work for a moment after running off an edge, and a jump pressed just before landing still counts. Falling off the course returns Bit to the last checkpoint and adds 1 to the falls counter.

### Hold to skip

Holding the "Hold to skip" button (or the N key) for 1.5 seconds makes Bit run the course by itself to the terminal of the next island it has not reached yet (once every island has been reached, to the Finish terminal). A bar on the button fills while it is held; letting go earlier does nothing. The hold time is the constant `HOLD_SECONDS` at the top of `js/game/autorun.js`. Bit runs about 1.5 times faster than a sprint, jumps the gaps, vaults, slides, climbs the ledges, wall-jumps up the shafts and waits for a moving platform before riding it, starting from wherever it is (also right after a fall). Any movement key, the jump key, the joystick or the Stop button gives control back at once. When Bit arrives, a checkpoint is saved next to the terminal. The auto-run does not count falls and does not unlock the move achievements; the timer keeps running, and an "Auto-run used" mark appears next to it.

### Changing the level

The level is data only, in `js/game/level-data.js`. An island with `open: false` is shown as a dark, unreachable silhouette (all six are open now). To open an island, set `open: true` on it and add its platforms, checkpoints, a terminal (with the number of the stage whose section it shows), hints and an entry in `autoRoutes` (the waypoints of a safe route to it, each with how Bit gets there: run, jump, vault, slide, climb, walljump, or board and ride for a moving platform). Moving platforms are listed in `movers`, each with a start, an end, a size and a speed. `celebration` places the finish arch. The terminal of the last stage (`totalStages`) is the one that ends the run. The engine files do not need to change. The main movement values (speeds, jump height, wall and ledge tolerances, input buffers and the automatic climb time) are named constants at the top of `js/game/player.js`. Only `wall` boxes can be wall-jumped, and only `ledge` and `wall` boxes can be grabbed.

### Three.js license

`js/vendor/three.min.js` is the unchanged classic build of [Three.js](https://threejs.org) version 0.149.0 (from the npm package `three@0.149.0`). It is copyright 2010-2023 Three.js Authors and released under the MIT license; the license header is kept at the top of the file. It is stored in this repository (no CDN), and the game uses classic scripts only, so `roadmap.html` also works when opened directly from the file system.

## Adding a project

In `projects.html`, copy one `<article class="card project-card">` block and paste it at the end of the grid. Change the title, description, links and image (put it in `images/projects/` with a lowercase name and no spaces; if the file is missing, the placeholder is shown instead). The `details` list is optional, and the `card-actions` area can hold any buttons, for example "View live site" and "View repository".

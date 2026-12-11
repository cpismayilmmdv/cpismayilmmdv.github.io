// RoadMap 3D game: the level, as data only.
// Units are meters; y is up. The course runs from Boot (z = 0) toward -z.
// pos = center of a box, size = full width (x), height (y) and depth (z).
// To add an island later: set "open: true" on it and add its platforms,
// checkpoints, a terminal and hints below. No engine code needs to change.

window.RoadmapGame = window.RoadmapGame || {};

window.RoadmapGame.levelData = {
  totalStages: 6,
  killY: -20, // falling below this height respawns Bit at the last checkpoint

  spawn: { pos: [0, 0, 5], yaw: 0 }, // yaw 0 looks toward -z

  // Islands: big floating ground pieces. "open: false" islands are distant,
  // unreachable silhouettes (no collision) until their content is added.
  islands: [
    { id: "boot", name: "Boot", stage: 1, pos: [0, -1, 0], size: [16, 2, 16], open: true },
    { id: "memory", name: "Memory", stage: 2, pos: [0, 0.4, -59], size: [16, 2, 16], open: true },
    { id: "workshop", name: "Workshop", stage: 3, pos: [0, 2, -106], size: [18, 2, 18], open: true },
    { id: "toolbox", name: "Toolbox", stage: 4, pos: [0, 6.5, -147], size: [18, 2, 18], open: true },
    { id: "arena", name: "Arena", stage: 5, pos: [-6, 9.4, -208], size: [20, 2, 20], open: true },
    { id: "finish", name: "Finish", stage: 6, pos: [18, 11.4, -233], size: [18, 2, 18], open: true },
  ],

  // Platform types: normal, narrow (beam), wall, low (knee-high obstacle to vault),
  // lowbeam (overhead beam to slide under), ledge (tall block to grab and climb)
  platforms: [
    // Boot: a small, safe practice area
    { type: "low", pos: [-4, 0.275, 1], size: [3, 0.55, 0.6] },
    { type: "normal", pos: [-4.5, 0.5, -4], size: [2, 1, 2] },

    // ---- Boot to Memory: jump, high jump, sprint-jump, vault ----
    // a) An easy hop, then a 1.4 m step that needs a held jump
    { type: "normal", pos: [0, -0.5, -11.5], size: [3, 1, 3] },
    // b) The step is also the runway for a 6 m gap that needs a sprint-jump
    { type: "normal", pos: [0, 0.4, -20.5], size: [4, 2, 12] },
    // c) A low block to vault, then a short hop onto Memory
    { type: "normal", pos: [0, 0.4, -40.7], size: [5, 2, 16.4] },
    { type: "low", pos: [0, 1.675, -42], size: [5, 0.55, 0.6] },

    // ---- Memory to Workshop: narrow beam, slide, ledge ----
    // a) A narrow beam from the edge of Memory
    { type: "narrow", pos: [0, 1.1, -71.5], size: [0.6, 0.6, 9] },
    // b) A low beam to slide under
    { type: "normal", pos: [0, 0.4, -83], size: [5, 2, 14] },
    { type: "lowbeam", pos: [0, 3.6, -80.5], size: [5, 3, 1.2] },
    // c) A 2.9 m ledge to grab and climb, then a short drop to Workshop
    { type: "ledge", pos: [0, 1.3, -92.5], size: [6, 6, 5] },

    // ---- Workshop to Toolbox: wall jump, then a beam ----
    // a) A short shaft: two facing walls 2 m apart, closed by a 4.5 m ledge
    { type: "normal", pos: [0, 2, -119], size: [9, 2, 8] },
    { type: "wall", pos: [-2.75, 5.25, -120.5], size: [3.5, 4.5, 5] },
    { type: "wall", pos: [2.75, 5.25, -120.5], size: [3.5, 4.5, 5] },
    { type: "ledge", pos: [0, 4.5, -126], size: [9, 6, 6] },
    // b) A narrow beam onto Toolbox
    { type: "narrow", pos: [0, 7.2, -133.5], size: [0.6, 0.6, 9] },

    // ---- Toolbox to Arena: sprint-jump, moving platform (see "movers"), ledge ----
    // a) A 6 m sprint-jump gap from the far edge of Toolbox
    { type: "normal", pos: [3, 6.5, -167.2], size: [5, 2, 10.4] },
    // b) After the moving platform: a landing, then
    { type: "normal", pos: [3, 6.5, -189.9], size: [6, 2, 6] },
    // c) a ledge to grab and climb, level with Arena
    { type: "ledge", pos: [3, 7.4, -195.4], size: [6, 6, 5] },

    // ---- Arena to Finish: a short, easy victory walk with two small hops ----
    { type: "normal", pos: [-2, 9.4, -224], size: [4, 2, 12] },
    { type: "normal", pos: [-2, 10.4, -233], size: [6, 2, 6] },
    { type: "normal", pos: [5, 11.4, -233], size: [8, 2, 3] },
  ],

  // Moving platforms: slide back and forth between "pos" and "to" (centers),
  // easing at both ends; "speed" is the average speed in m/s. Bit is carried
  // while standing on one and keeps its speed when jumping off.
  movers: [
    { id: "mp1", pos: [3, 7.2, -175.4], to: [3, 7.2, -183.4], size: [3, 0.6, 3], speed: 3 },
  ],

  // Glowing pads; touching one saves it as the respawn point
  checkpoints: [
    { id: "cp1", pos: [0, 1.4, -16.5], yaw: 0 },
    { id: "cp2", pos: [0, 1.4, -35], yaw: 0 },
    { id: "cp3", pos: [0, 1.4, -54], yaw: 0 },
    { id: "cp4", pos: [0, 1.4, -77.6], yaw: 0 },
    { id: "cp5", pos: [0, 1.4, -87.3], yaw: 0 },
    { id: "cp6", pos: [0, 3, -99.5], yaw: 0 },
    { id: "cp7", pos: [0, 7.5, -126], yaw: 0 },
    { id: "cp8", pos: [0, 7.5, -140.5], yaw: 0 },
    { id: "cp9", pos: [3, 7.5, -165], yaw: 0 },
    { id: "cp10", pos: [3, 7.5, -189.9], yaw: 0 },
    { id: "cp11", pos: [1, 10.4, -201], yaw: 0 },
    { id: "cp12", pos: [-2, 11.4, -233], yaw: -Math.PI / 2 },
  ],

  // Terminals show a copy of that stage's section from roadmap.html.
  // yaw: the direction the screen faces; stand: where "Skip to the next terminal" places Bit
  terminals: [
    { island: "boot", stage: 1, pos: [3.5, 0, 1], yaw: -0.7, stand: [2.4, 0, 2.3], checkpoint: null },
    { island: "memory", stage: 2, pos: [0, 1.4, -63], yaw: 0, stand: [0, 1.4, -61.2], checkpoint: "cp3" },
    { island: "workshop", stage: 3, pos: [0, 3, -110], yaw: 0, stand: [0, 3, -108.2], checkpoint: "cp6" },
    { island: "toolbox", stage: 4, pos: [0, 7.5, -151], yaw: 0, stand: [0, 7.5, -149.2], checkpoint: "cp8" },
    { island: "arena", stage: 5, pos: [-2, 10.4, -210], yaw: 0, stand: [-2, 10.4, -208.2], checkpoint: "cp11" },
    { island: "finish", stage: 6, pos: [21, 12.4, -233], yaw: -Math.PI / 2, stand: [19.2, 12.4, -233], checkpoint: null },
  ],

  // The finish arch: a glowing half ring over the path onto Finish, with a few
  // floating lights around it (the lights are off with reduced motion)
  celebration: { island: "finish", pos: [5, 12.4, -233], radius: 2.6, particles: 36 },

  // Auto-run ("Hold to skip"): one safe route to each island, as waypoints.
  // "via" says how Bit gets to that point from the one before:
  //   run, jump (arc over a gap), vault, slide, climb (grab a ledge and climb up),
  //   walljump (kick from wall to wall). Points are Bit's feet positions.
  // The route ends next to the terminal of island "to" (its "stand" point is added by the engine).
  autoRoutes: [
    {
      to: "memory",
      points: [
        { via: "run", pos: [0, 0, -6.5] },          // Boot, at the edge
        { via: "jump", pos: [0, 0, -11.5] },        // a) easy hop
        { via: "jump", pos: [0, 1.4, -16] },        //    high step
        { via: "run", pos: [0, 1.4, -25.8] },       // b) runway
        { via: "jump", pos: [0, 1.4, -33.6] },      //    wide gap
        { via: "run", pos: [0, 1.4, -41.1] },       // c) low block
        { via: "vault", pos: [0, 1.4, -42.9] },
        { via: "run", pos: [0, 1.4, -48.2] },
        { via: "jump", pos: [0, 1.4, -53] },        //    onto Memory
      ],
    },
    {
      to: "workshop",
      points: [
        { via: "run", pos: [1.5, 1.4, -61.5] },     // around the Memory terminal
        { via: "run", pos: [1.5, 1.4, -65] },
        { via: "run", pos: [0, 1.4, -66.6] },
        { via: "run", pos: [0, 1.4, -75.7] },       // a) narrow beam
        { via: "run", pos: [0, 1.4, -79.1] },       // b) low beam
        { via: "slide", pos: [0, 1.4, -82.1] },
        { via: "run", pos: [0, 1.4, -89.4] },       // c) ledge
        { via: "climb", pos: [0, 4.3, -90.5] },
        { via: "run", pos: [0, 4.3, -94.4] },
        { via: "jump", pos: [0, 3, -99] },          //    down to Workshop
      ],
    },
    {
      to: "toolbox",
      points: [
        { via: "run", pos: [1.5, 3, -108.5] },      // around the Workshop terminal
        { via: "run", pos: [1.5, 3, -112] },
        { via: "run", pos: [0, 3, -113.6] },
        { via: "run", pos: [0, 3, -120.5] },        // a) into the shaft
        { via: "walljump", pos: [-0.6, 4.6, -121] },
        { via: "walljump", pos: [0.6, 6.2, -121.5] },
        { via: "climb", pos: [0.6, 7.5, -123.6] },  //    over the ledge at its end
        { via: "run", pos: [0, 7.5, -128.6] },
        { via: "run", pos: [0, 7.5, -138.4] },      // b) narrow beam
        { via: "run", pos: [0, 7.5, -141] },        //    onto Toolbox
      ],
    },
    {
      to: "arena",
      points: [
        { via: "run", pos: [2, 7.5, -149.5] },      // around the Toolbox terminal
        { via: "run", pos: [3, 7.5, -155] },
        { via: "jump", pos: [3, 7.5, -163.1] },     // a) wide gap
        { via: "run", pos: [3, 7.5, -171.8] },
        { via: "board", mover: "mp1", pos: [3, 7.5, -175.4] }, // b) wait for the platform, jump on
        { via: "ride", mover: "mp1", pos: [3, 7.5, -183.4] },  //    ride it to the far end
        { via: "jump", pos: [3, 7.5, -188] },
        { via: "run", pos: [3, 7.5, -192.3] },      // c) ledge
        { via: "climb", pos: [3, 10.4, -193.4] },
        { via: "run", pos: [3, 10.4, -199] },       //    onto Arena
      ],
    },
    {
      to: "finish",
      points: [
        { via: "run", pos: [-0.5, 10.4, -208.5] },  // around the Arena terminal
        { via: "run", pos: [-0.5, 10.4, -212] },
        { via: "run", pos: [-2, 10.4, -213.5] },
        { via: "run", pos: [-2, 10.4, -229.4] },    // bridge
        { via: "jump", pos: [-2, 11.4, -232] },     // first small hop
        { via: "run", pos: [-2, 11.4, -233] },
        { via: "run", pos: [0.4, 11.4, -233] },
        { via: "jump", pos: [2, 12.4, -233] },      // second small hop
        { via: "run", pos: [5, 12.4, -233] },       // under the finish arch
      ],
    },
  ],

  // Contextual hints: shown the first time Bit comes within "radius" of "at",
  // hidden after a few seconds or when the "doneOn" move is performed
  hints: [
    {
      at: [0, 0, 5], radius: 3, doneOn: "jump",
      text: "Move with W A S D, look with the mouse, jump with Space",
      touchText: "Move with the left stick, drag on the right to look, tap Jump",
    },
    {
      at: [0, 0, -11.5], radius: 2.5, doneOn: "highJump",
      text: "Tap Space for a small hop, hold it for a higher jump",
      touchText: "Tap Jump for a small hop, hold it for a higher jump",
    },
    {
      at: [0, 1.4, -16.5], radius: 3, doneOn: "sprintJump",
      text: "Hold Shift to sprint, then jump",
      touchText: "Turn on Sprint, then jump",
    },
    {
      at: [0, 1.4, -38], radius: 2.5, doneOn: "vault",
      text: "Run into the low block to vault over it",
      touchText: "Run into the low block to vault over it",
    },
    {
      at: [0, 1.4, -66], radius: 3, doneOn: null,
      text: "Walk carefully along the narrow beam",
      touchText: "Walk carefully along the narrow beam",
    },
    {
      at: [0, 1.4, -77.6], radius: 2.5, doneOn: "slide",
      text: "Press C while sprinting to slide",
      touchText: "Hold Slide while sprinting",
    },
    {
      at: [0, 1.4, -87.3], radius: 2.5, doneOn: "mantle",
      text: "Jump at the ledge to grab it, then press W or Space to climb",
      touchText: "Jump at the ledge to grab it, then tap Jump to climb",
    },
    {
      at: [0, 3, -117.5], radius: 2.5, doneOn: "wallJump",
      text: "Jump between the walls and keep pressing Space",
      touchText: "Jump between the walls and keep tapping Jump",
    },
    {
      at: [3, 7.5, -170], radius: 3, doneOn: "mover",
      text: "Moving platforms carry you: wait for one, jump on and ride it",
      touchText: "Moving platforms carry you: wait for one, jump on and ride it",
    },
  ],
};

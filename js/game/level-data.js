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
    { id: "memory", name: "Memory", stage: 2, pos: [0, 7, -127], size: [16, 2, 16], open: true },
    { id: "workshop", name: "Workshop", stage: 3, pos: [0, 8, -203.1], size: [18, 2, 18], open: true },
    { id: "toolbox", name: "Toolbox", stage: 4, pos: [0, 26.5, -294.4], size: [18, 2, 18], open: true },
    { id: "arena", name: "Arena", stage: 5, pos: [-32, 38, -350], size: [20, 2, 20], open: true },
    { id: "finish", name: "Finish", stage: 6, pos: [10, 40, -377], size: [18, 2, 18], open: true },
  ],

  // Platform types: normal, narrow (beam), wall, low (knee-high obstacle to vault),
  // lowbeam (overhead beam to slide under), ledge (tall block to grab and climb)
  platforms: [
    // Boot: a small, safe practice area
    { type: "low", pos: [-4, 0.275, 1], size: [3, 0.55, 0.6] },
    { type: "normal", pos: [-4.5, 0.5, -4], size: [2, 1, 2] },

    // a) Easy hops (jump, then a higher step that needs a held jump)
    { type: "normal", pos: [0, -0.5, -11.5], size: [3, 1, 3] },
    { type: "normal", pos: [1.2, -0.5, -16.5], size: [3, 1, 3] },
    { type: "normal", pos: [0, 0.4, -22], size: [3, 2, 3] },

    // b) Runway, then a wide gap that needs a sprint-jump
    { type: "normal", pos: [0, 0.4, -30.5], size: [4, 2, 10] },
    { type: "normal", pos: [0, 0.4, -52.5], size: [5, 2, 20] },

    // c) Low obstacle to vault, low beam to slide under
    { type: "low", pos: [0, 1.675, -49], size: [5, 0.55, 0.6] },
    { type: "lowbeam", pos: [0, 3.6, -56], size: [5, 3, 1.2] },

    // d) High ledge to grab and climb
    { type: "ledge", pos: [0, 1.35, -69.75], size: [9, 5.9, 14.5] },

    // e) Two facing walls to wall-jump up between (2.6 m apart; their tops are wide enough to land on)
    { type: "wall", pos: [-2.8, 7.3, -73], size: [3, 6, 6] },
    { type: "wall", pos: [2.8, 7.3, -73], size: [3, 6, 6] },

    // f) Final chain: beam, sprint-jump, vault, slide, ledge, drop to Memory
    { type: "narrow", pos: [1.8, 10, -80], size: [0.7, 0.6, 8] },
    { type: "normal", pos: [1.8, 9.3, -90], size: [4, 2, 8] },
    { type: "normal", pos: [1.8, 8.6, -106.85], size: [5, 2, 11.3] },
    { type: "low", pos: [1.8, 9.875, -104], size: [5, 0.55, 0.6] },
    { type: "lowbeam", pos: [1.8, 11.8, -108.5], size: [5, 3, 1.2] },
    { type: "ledge", pos: [1.8, 9.4, -114.5], size: [5, 6, 4] },

    // ---- Memory to Workshop: the moves mixed ----
    // a) A narrow beam from the edge of Memory, then a runway
    { type: "narrow", pos: [0, 7.7, -141.5], size: [0.6, 0.6, 13] },
    { type: "normal", pos: [0, 7, -153], size: [4, 2, 10] },
    // b) A sprint-jump gap a little wider than before (7.6 m)
    { type: "normal", pos: [0, 7, -175.6], size: [5, 2, 20] },
    // c) A vault followed directly by a slide
    { type: "low", pos: [0, 8.275, -172.5], size: [5, 0.55, 0.6] },
    { type: "lowbeam", pos: [0, 10.2, -180], size: [5, 3, 1.2] },
    // d) A ledge to grab and climb, then a short drop to Workshop
    { type: "ledge", pos: [0, 7.9, -188.6], size: [5, 6, 6] },

    // ---- Workshop to Toolbox: harder ----
    // e) A long wall-jump climb between two sets of walls
    { type: "normal", pos: [0, 8, -220.1], size: [9, 2, 12] },
    { type: "wall", pos: [-2.8, 12, -222], size: [3, 6, 6] },
    { type: "wall", pos: [2.8, 12, -222], size: [3, 6, 6] },
    { type: "ledge", pos: [0, 12, -229], size: [9, 6, 8] },
    { type: "wall", pos: [-2.8, 19, -230.5], size: [3, 8, 5] },
    { type: "wall", pos: [2.8, 19, -230.5], size: [3, 8, 5] },
    { type: "normal", pos: [0, 22, -235.5], size: [8.6, 2, 5] },
    // f) After the moving platform (see "movers"): sprint-jump to a small pillar
    //    (precise landing), a wall jump in a short shaft, a ledge grab, then Toolbox
    { type: "normal", pos: [0, 22, -258.5], size: [4, 2, 8] },
    { type: "narrow", pos: [0, 21.5, -270.1], size: [1.6, 3, 2.6] },
    { type: "normal", pos: [0, 22, -276.4], size: [9, 2, 6] },
    { type: "wall", pos: [-2.8, 25.25, -277.6], size: [3, 4.5, 3.6] },
    { type: "wall", pos: [2.8, 25.25, -277.6], size: [3, 4.5, 3.6] },
    { type: "ledge", pos: [0, 24.25, -281.4], size: [9, 6.5, 4] },

    // ---- Toolbox to Arena: the hardest course, every move mixed ----
    // a) A 7.6 m sprint-jump gap from the far edge of Toolbox
    { type: "normal", pos: [3, 26.5, -322.5], size: [4, 2, 23] },
    // b) A vault followed closely by a slide (long runout, so a held slide stays on)
    { type: "low", pos: [3, 27.775, -316.5], size: [4, 0.55, 0.6] },
    { type: "lowbeam", pos: [3, 29.7, -322], size: [4, 3, 1.2] },
    // c) After the moving platform (see "movers"): a landing, then
    // d) a narrow beam toward Arena
    { type: "normal", pos: [3, 26.5, -353], size: [6, 2, 6] },
    { type: "narrow", pos: [-4, 27.2, -353], size: [8, 0.6, 0.6] },
    // e) A tall wall-jump shaft (walls on both sides of the path)
    { type: "normal", pos: [-11.5, 26.5, -353], size: [7, 2, 9] },
    { type: "wall", pos: [-13, 31.75, -350.2], size: [4, 8.5, 3] },
    { type: "wall", pos: [-13, 31.75, -355.8], size: [4, 8.5, 3] },
    { type: "normal", pos: [-16.5, 35, -353], size: [3, 2, 8] },
    // f) A ledge to grab and climb, level with Arena
    { type: "ledge", pos: [-20, 36, -353], size: [4, 6, 6] },

    // ---- Arena to Finish: a short, easy victory walk with two small hops ----
    { type: "normal", pos: [-26, 38, -366], size: [4, 2, 12] },
    { type: "normal", pos: [-26, 39, -377], size: [6, 2, 6] },
    { type: "normal", pos: [-10.25, 40, -377], size: [22.5, 2, 3] },
  ],

  // Moving platforms: slide back and forth between "pos" and "to" (centers),
  // easing at both ends; "speed" is the average speed in m/s. Bit is carried
  // while standing on one and keeps its speed when jumping off.
  movers: [
    { id: "mp1", pos: [0, 22.7, -241], to: [0, 22.7, -251], size: [3, 0.6, 3], speed: 3 },
    { id: "mp2", pos: [3, 27.2, -337], to: [3, 27.2, -347], size: [3, 0.6, 3], speed: 3 },
  ],

  // Glowing pads; touching one saves it as the respawn point
  checkpoints: [
    { id: "cp1", pos: [0, 1.4, -27], yaw: 0 },
    { id: "cp2", pos: [0, 1.4, -45], yaw: 0 },
    { id: "cp3", pos: [0, 1.4, -60], yaw: 0 },
    { id: "cp4", pos: [0, 4.3, -65], yaw: 0 },
    { id: "cp5", pos: [1.8, 10.3, -87.5], yaw: 0 },
    { id: "cp6", pos: [1.8, 8, -122], yaw: 0 },
    { id: "cp7", pos: [0, 8, -149.5], yaw: 0 },
    { id: "cp8", pos: [0, 8, -168], yaw: 0 },
    { id: "cp9", pos: [0, 8, -183.5], yaw: 0 },
    { id: "cp10", pos: [0, 9, -197], yaw: 0 },
    { id: "cp11", pos: [0, 9, -216], yaw: 0 },
    { id: "cp12", pos: [0, 15, -226.5], yaw: 0 },
    { id: "cp13", pos: [0, 23, -235.5], yaw: 0 },
    { id: "cp14", pos: [0, 23, -256], yaw: 0 },
    { id: "cp15", pos: [0, 23, -274.4], yaw: 0 },
    { id: "cp16", pos: [0, 27.5, -288.8], yaw: 0 },
    { id: "cp17", pos: [3, 27.5, -313.5], yaw: 0 },
    { id: "cp18", pos: [3, 27.5, -331.5], yaw: 0 },
    { id: "cp19", pos: [3, 27.5, -353], yaw: Math.PI / 2 },
    { id: "cp20", pos: [-9.6, 27.5, -353], yaw: Math.PI / 2 },
    { id: "cp21", pos: [-16.5, 36, -353], yaw: Math.PI / 2 },
    { id: "cp22", pos: [-24.5, 39, -353], yaw: Math.PI / 2 },
    { id: "cp23", pos: [-26, 40, -377], yaw: -Math.PI / 2 },
  ],

  // Terminals show a copy of that stage's section from roadmap.html.
  // yaw: the direction the screen faces; stand: where "Skip to the next terminal" places Bit
  terminals: [
    { island: "boot", stage: 1, pos: [3.5, 0, 1], yaw: -0.7, stand: [2.4, 0, 2.3], checkpoint: null },
    { island: "memory", stage: 2, pos: [0, 8, -131], yaw: 0, stand: [0, 8, -129.2], checkpoint: "cp6" },
    { island: "workshop", stage: 3, pos: [0, 9, -207], yaw: 0, stand: [0, 9, -205.2], checkpoint: "cp10" },
    { island: "toolbox", stage: 4, pos: [0, 27.5, -298.8], yaw: 0, stand: [0, 27.5, -297], checkpoint: "cp16" },
    { island: "arena", stage: 5, pos: [-29, 39, -353], yaw: Math.PI / 2, stand: [-27.2, 39, -353], checkpoint: "cp22" },
    { island: "finish", stage: 6, pos: [13, 41, -377], yaw: -Math.PI / 2, stand: [11.2, 41, -377], checkpoint: null },
  ],

  // The finish arch: a glowing half ring over the path onto Finish, with a few
  // floating lights around it (the lights are off with reduced motion)
  celebration: { island: "finish", pos: [4, 41, -377], radius: 2.6, particles: 36 },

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
        { via: "jump", pos: [0, 0, -11.5] },        // a) easy hops
        { via: "jump", pos: [1.2, 0, -16.5] },
        { via: "jump", pos: [0, 1.4, -22] },
        { via: "jump", pos: [0, 1.4, -27] },
        { via: "run", pos: [0, 1.4, -34.8] },       // b) runway
        { via: "jump", pos: [0, 1.4, -44] },        //    wide gap
        { via: "run", pos: [0, 1.4, -48.1] },       // c) low block
        { via: "vault", pos: [0, 1.4, -49.9] },
        { via: "run", pos: [0, 1.4, -54.6] },       //    low beam
        { via: "slide", pos: [0, 1.4, -57.6] },
        { via: "run", pos: [0, 1.4, -61.9] },       // d) high ledge
        { via: "climb", pos: [0, 4.3, -63] },
        { via: "run", pos: [0, 4.3, -73] },         // e) between the two walls
        { via: "walljump", pos: [-1, 5.8, -73] },
        { via: "walljump", pos: [1, 7.5, -73] },
        { via: "walljump", pos: [-1, 9.2, -73] },
        { via: "jump", pos: [2, 10.3, -73] },       //    onto the right wall
        { via: "run", pos: [1.8, 10.3, -75.6] },
        { via: "run", pos: [1.8, 10.3, -83.7] },    // f) narrow beam
        { via: "jump", pos: [1.8, 10.3, -88] },
        { via: "run", pos: [1.8, 10.3, -93.7] },
        { via: "jump", pos: [1.8, 9.6, -102.5] },   //    second wide gap
        { via: "run", pos: [1.8, 9.6, -103.1] },
        { via: "vault", pos: [1.8, 9.6, -104.9] },
        { via: "run", pos: [1.8, 9.6, -107.2] },
        { via: "slide", pos: [1.8, 9.6, -110] },
        { via: "run", pos: [1.8, 9.6, -112.1] },
        { via: "climb", pos: [1.8, 12.4, -113.1] },
        { via: "run", pos: [1.8, 12.4, -116.2] },
        { via: "jump", pos: [1.8, 8, -121.5] },     //    down to Memory
      ],
    },
    {
      to: "workshop",
      points: [
        { via: "run", pos: [1.5, 8, -129.5] },      // around the Memory terminal
        { via: "run", pos: [1.5, 8, -133] },
        { via: "run", pos: [0, 8, -134.6] },
        { via: "run", pos: [0, 8, -145.7] },        // a) narrow beam
        { via: "run", pos: [0, 8, -149.5] },
        { via: "run", pos: [0, 8, -157.7] },        // b) runway
        { via: "jump", pos: [0, 8, -167] },         //    wide gap
        { via: "run", pos: [0, 8, -171.6] },        // c) vault, then slide
        { via: "vault", pos: [0, 8, -173.6] },
        { via: "run", pos: [0, 8, -178.7] },
        { via: "slide", pos: [0, 8, -181.7] },
        { via: "run", pos: [0, 8, -185.3] },        // d) ledge
        { via: "climb", pos: [0, 10.9, -186.4] },
        { via: "run", pos: [0, 10.9, -191.3] },
        { via: "jump", pos: [0, 9, -196] },         //    down to Workshop
      ],
    },
    {
      to: "toolbox",
      points: [
        { via: "run", pos: [1.5, 9, -205.5] },      // around the Workshop terminal
        { via: "run", pos: [1.5, 9, -211.7] },
        { via: "jump", pos: [0, 9, -216] },
        { via: "run", pos: [0, 9, -222] },          // e) first set of walls
        { via: "walljump", pos: [-1, 10.5, -222] },
        { via: "walljump", pos: [1, 12.2, -222] },
        { via: "walljump", pos: [-1, 13.9, -222] },
        { via: "jump", pos: [2, 15, -222] },
        { via: "run", pos: [2, 15, -224.6] },
        { via: "run", pos: [0, 15, -227] },
        { via: "run", pos: [0, 15, -230.5] },       //    second set of walls
        { via: "walljump", pos: [-1, 16.5, -230.5] },
        { via: "walljump", pos: [1, 18.2, -230.5] },
        { via: "walljump", pos: [-1, 19.9, -230.5] },
        { via: "walljump", pos: [1, 21.6, -230.5] },
        { via: "jump", pos: [-2, 23, -230.5] },
        { via: "run", pos: [-2, 23, -232.7] },
        { via: "run", pos: [0, 23, -237.6] },
        { via: "board", mover: "mp1", pos: [0, 23, -241] },  // wait for the platform, jump on
        { via: "ride", mover: "mp1", pos: [0, 23, -251] },   // ride it to the far end
        { via: "jump", pos: [0, 23, -256] },
        { via: "run", pos: [0, 23, -262.2] },       // f) final chain
        { via: "jump", pos: [0, 23, -270.1] },      //    small pillar
        { via: "jump", pos: [0, 23, -274.6] },
        { via: "run", pos: [0, 23, -277.6] },       //    short shaft
        { via: "walljump", pos: [-1, 24.5, -277.6] },
        { via: "walljump", pos: [1, 26.2, -277.6] },
        { via: "jump", pos: [0, 27.5, -280.4] },
        { via: "run", pos: [0, 27.5, -283.1] },
        { via: "jump", pos: [0, 27.5, -287.3] },    //    to Toolbox
      ],
    },
    {
      to: "arena",
      points: [
        { via: "run", pos: [2, 27.5, -297.5] },     // around the Toolbox terminal
        { via: "run", pos: [3, 27.5, -303.1] },
        { via: "jump", pos: [3, 27.5, -312.5] },    // a) wide gap
        { via: "run", pos: [3, 27.5, -315.6] },     // b) vault, then slide
        { via: "vault", pos: [3, 27.5, -317.4] },
        { via: "run", pos: [3, 27.5, -320.6] },
        { via: "slide", pos: [3, 27.5, -323.6] },
        { via: "run", pos: [3, 27.5, -333.6] },
        { via: "board", mover: "mp2", pos: [3, 27.5, -337] }, // c) moving platform
        { via: "ride", mover: "mp2", pos: [3, 27.5, -347] },
        { via: "jump", pos: [3, 27.5, -352] },
        { via: "run", pos: [3, 27.5, -353] },
        { via: "run", pos: [-9.6, 27.5, -353] },    // d) narrow beam
        { via: "run", pos: [-13, 27.5, -353] },     // e) wall-jump shaft
        { via: "walljump", pos: [-13, 29, -352] },
        { via: "walljump", pos: [-13, 30.7, -354] },
        { via: "walljump", pos: [-13, 32.4, -352] },
        { via: "walljump", pos: [-13, 34.1, -354] },
        { via: "jump", pos: [-13, 36, -350.6] },    //    onto a wall top
        { via: "run", pos: [-14.8, 36, -350.6] },
        { via: "run", pos: [-17.4, 36, -353] },     // f) ledge
        { via: "climb", pos: [-18.5, 39, -353] },
        { via: "run", pos: [-24.5, 39, -353] },     //    onto Arena
      ],
    },
    {
      to: "finish",
      points: [
        { via: "run", pos: [-26, 39, -359.5] },     // past the Arena terminal
        { via: "run", pos: [-26, 39, -371.6] },     // bridge
        { via: "jump", pos: [-26, 40, -376] },      // first small hop
        { via: "run", pos: [-23.4, 40, -377] },
        { via: "jump", pos: [-20.5, 41, -377] },    // second small hop
        { via: "run", pos: [4, 41, -377] },         // under the finish arch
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
      at: [1.2, 0, -16.5], radius: 2.5, doneOn: "highJump",
      text: "Tap Space for a small hop, hold it for a higher jump",
      touchText: "Tap Jump for a small hop, hold it for a higher jump",
    },
    {
      at: [0, 1.4, -27], radius: 3, doneOn: "sprintJump",
      text: "Hold Shift to sprint, then jump",
      touchText: "Turn on Sprint, then jump",
    },
    {
      at: [0, 1.4, -46], radius: 2.5, doneOn: "vault",
      text: "Run into the low block to vault over it",
      touchText: "Run into the low block to vault over it",
    },
    {
      at: [0, 1.4, -51.5], radius: 2.5, doneOn: "slide",
      text: "Press C while sprinting to slide",
      touchText: "Hold Slide while sprinting",
    },
    {
      at: [0, 1.4, -60.5], radius: 2.5, doneOn: "mantle",
      text: "Jump at the ledge to grab it, then press W or Space to climb",
      touchText: "Jump at the ledge to grab it, then tap Jump to climb",
    },
    {
      at: [0, 4.3, -68], radius: 2.5, doneOn: "wallJump",
      text: "Jump toward a wall and press Space again",
      touchText: "Jump toward a wall and tap Jump again",
    },
    {
      at: [1.8, 10.3, -79], radius: 3, doneOn: null,
      text: "Mix the moves to reach Memory",
      touchText: "Mix the moves to reach Memory",
    },
    {
      at: [0, 23, -236], radius: 3, doneOn: "mover",
      text: "Moving platforms carry you: wait for one, jump on and ride it",
      touchText: "Moving platforms carry you: wait for one, jump on and ride it",
    },
    {
      at: [0, 23, -257], radius: 2.5, doneOn: null,
      text: "Sprint-jump and land on the small pillar",
      touchText: "Turn on Sprint, jump and land on the small pillar",
    },
  ],
};

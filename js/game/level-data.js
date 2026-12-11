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
    { id: "workshop", name: "Workshop", stage: 3, pos: [-34, 14, -178], size: [18, 2, 18], open: false },
    { id: "toolbox", name: "Toolbox", stage: 4, pos: [30, 20, -220], size: [18, 2, 18], open: false },
    { id: "arena", name: "Arena", stage: 5, pos: [-24, 27, -262], size: [20, 2, 20], open: false },
    { id: "finish", name: "Finish", stage: 6, pos: [12, 34, -305], size: [18, 2, 18], open: false },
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
  ],

  // Glowing pads; touching one saves it as the respawn point
  checkpoints: [
    { id: "cp1", pos: [0, 1.4, -27], yaw: 0 },
    { id: "cp2", pos: [0, 1.4, -45], yaw: 0 },
    { id: "cp3", pos: [0, 1.4, -60], yaw: 0 },
    { id: "cp4", pos: [0, 4.3, -65], yaw: 0 },
    { id: "cp5", pos: [1.8, 10.3, -87.5], yaw: 0 },
    { id: "cp6", pos: [1.8, 8, -122], yaw: 0 },
  ],

  // Terminals show a copy of that stage's section from roadmap.html.
  // yaw: the direction the screen faces; stand: where "Skip to the next terminal" places Bit
  terminals: [
    { island: "boot", stage: 1, pos: [3.5, 0, 1], yaw: -0.7, stand: [2.4, 0, 2.3], checkpoint: null },
    { island: "memory", stage: 2, pos: [0, 8, -131], yaw: 0, stand: [0, 8, -129.2], checkpoint: "cp6" },
  ],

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
  ],
};

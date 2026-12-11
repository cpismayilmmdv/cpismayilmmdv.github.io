// RoadMap 3D game: auto-run ("Hold to skip").
// Moves Bit along the waypoint routes from level-data.js to the terminal of the
// next island not reached yet: running, jump arcs over gaps, vaults, slides,
// ledge climbs, wall-to-wall jumps and rides on moving platforms. It sets Bit's position and pose directly
// (no physics, so no move events, no falls) and can hand control back at any moment.

(function () {
  const RG = window.RoadmapGame;

  const HOLD_SECONDS = 1.5;    // how long "Hold to skip" (or N) must be held to start the auto-run
  const SPEED_FACTOR = 1.5;    // auto-run speed = sprint speed x 1.5
  const ARC_HEIGHT = 1.2;      // extra height of a jump arc (lower with reduced motion)
  const ON_ROUTE = 1.2;        // m: closer than this to a run/slide segment = already on the route
  const SAMPLE = 0.25;         // m between ground samples when planning a run
  const ARC_SAMPLE = 0.05;     // m between collision samples along a jump arc

  function v(a) {
    return new THREE.Vector3(a[0], a[1], a[2]);
  }

  // Distance from point p to segment a-b, and the position along it (0..1)
  function toSegment(p, a, b) {
    const ab = b.clone().sub(a);
    const len2 = ab.lengthSq();
    const t = len2 ? Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / len2)) : 0;
    return { t, d: p.distanceTo(a.clone().addScaledVector(ab, t)) };
  }

  const BOARD_TIME = 0.5;       // s: the hop onto a moving platform
  const NEAR_END = 0.3;        // m: a moving platform this close to a route point counts as there

  function AutoRun(level, colliders, reduceMotion, movers) {
    this.level = level;
    this.colliders = colliders;
    this.movers = movers || [];
    this.reduceMotion = reduceMotion;
    this.speed = RG.Player.TUNING.SPRINT_SPEED * SPEED_FACTOR;
    this.legs = null;
  }

  // ---- Planning ----

  // The routes up to the first island not reached yet, joined into one list of points
  AutoRun.prototype.chain = function (visited) {
    const routes = this.level.autoRoutes || [];
    const open = routes.filter((r) => {
      const island = this.level.islands.find((i) => i.id === r.to);
      return island && island.open;
    });
    if (!open.length) return null;
    let last = open.findIndex((r) => !visited.has(r.to));
    if (last === -1) last = open.length - 1; // all reached: go to the last island's terminal
    const points = [];
    for (let i = 0; i <= last; i++) {
      const r = open[i];
      r.points.forEach((p) => points.push({ via: p.via, pos: v(p.pos), mover: p.mover }));
      const terminal = this.level.terminals.find((t) => t.island === r.to);
      if (terminal) points.push({ via: "run", pos: v(terminal.stand), terminal });
    }
    const target = open[last];
    return {
      points,
      island: this.level.islands.find((i) => i.id === target.to),
      terminal: this.level.terminals.find((t) => t.island === target.to) || null,
    };
  };

  // Does Bit's box at these feet positions touch any box?
  AutoRun.prototype.hits = function (x, y, z, h, margin) {
    const r = RG.Player.TUNING.HALF_WIDTH + (margin || -0.02);
    for (const c of this.colliders) {
      if (c.mover) continue; // moving platforms are handled by the board and ride legs
      if (x + r > c.min.x && x - r < c.max.x && y + h > c.min.y + 0.02 && y < c.max.y - 0.02 &&
          z + r > c.min.z && z - r < c.max.z) return true;
    }
    return false;
  };

  // Is there ground right under these feet?
  AutoRun.prototype.groundAt = function (x, y, z) {
    const r = RG.Player.TUNING.HALF_WIDTH - 0.05;
    for (const c of this.colliders) {
      if (c.mover) continue;
      if (Math.abs(c.max.y - y) < 0.12 && x + r > c.min.x && x - r < c.max.x && z + r > c.min.z && z - r < c.max.z) return c;
    }
    return null;
  };

  // Height of a jump arc: the normal height, raised until the arc clears every box
  AutoRun.prototype.arcHeight = function (from, to, base) {
    const h = RG.Player.TUNING.HEIGHT;
    const n = Math.max(8, Math.ceil(from.distanceTo(to) / ARC_SAMPLE));
    for (let H = base; H <= base + 3; H += 0.1) {
      let clear = true;
      for (let i = 1; i < n && clear; i++) {
        const s = i / n;
        const y = from.y + (to.y - from.y) * s + 4 * H * s * (1 - s);
        if (this.hits(from.x + (to.x - from.x) * s, y - 0.03, from.z + (to.z - from.z) * s, h, 0.02)) clear = false;
      }
      if (clear) return H;
    }
    return base + 3;
  };

  // Can Bit simply run in a straight line here (ground all the way, nothing in the way)?
  AutoRun.prototype.canRun = function (from, to) {
    if (Math.abs(from.y - to.y) > 0.15) return false;
    const n = Math.max(1, Math.ceil(from.distanceTo(to) / SAMPLE));
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const x = from.x + (to.x - from.x) * s, z = from.z + (to.z - from.z) * s;
      const y = from.y + (to.y - from.y) * s;
      if (!this.groundAt(x, y, z) || this.hits(x, y + 0.05, z, RG.Player.TUNING.HEIGHT)) return false;
    }
    return true;
  };

  // Top centre of a moving platform, where Bit stands on it
  AutoRun.prototype.moverTop = function (m, out) {
    return (out || new THREE.Vector3()).set(m.pos.x, m.pos.y + m.size[1] / 2, m.pos.z);
  };

  AutoRun.prototype.makeLeg = function (via, from, to, point) {
    const hd = Math.hypot(to.x - from.x, to.z - from.z);
    const leg = { via, from: from.clone(), to: to.clone(), t: 0 };
    const low = this.reduceMotion;
    if (point && point.mover) leg.mover = this.movers.find((m) => m.id === point.mover) || null;
    switch (via) {
      case "board":
        // Wait at the edge until the platform is at its start, then hop on
        leg.waiting = true;
        leg.duration = BOARD_TIME;
        leg.height = low ? 0.4 : 0.9;
        break;
      case "ride":
        leg.duration = Infinity; // ends when the platform reaches the far end
        break;
      case "jump":
        leg.duration = Math.max(0.45, hd / this.speed);
        leg.height = this.arcHeight(from, to, low ? 0.5 : ARC_HEIGHT);
        break;
      case "vault":
        leg.duration = Math.max(0.3, hd / this.speed);
        leg.height = this.arcHeight(from, to, 0.5);
        break;
      case "walljump":
        leg.duration = 0.32;
        leg.height = this.arcHeight(from, to, low ? 0.2 : 0.5);
        break;
      case "climb": {
        leg.duration = 0.6;
        // Hang point: as close to the ledge face as Bit fits, at hanging height
        const hangY = to.y - RG.Player.TUNING.HEIGHT + 0.05;
        const dir = new THREE.Vector3(to.x - from.x, 0, to.z - from.z).normalize();
        const hang = new THREE.Vector3(from.x, hangY, from.z);
        for (let d = 0; d < hd; d += 0.02) {
          const x = from.x + dir.x * d, z = from.z + dir.z * d;
          if (this.hits(x, hangY, z, RG.Player.TUNING.HEIGHT, 0.01)) break;
          hang.set(x, hangY, z);
        }
        leg.hang = hang;
        break;
      }
      case "slide":
        leg.duration = Math.max(0.05, hd / (this.speed * 0.8));
        break;
      default:
        leg.duration = Math.max(0.05, hd / this.speed);
    }
    return leg;
  };

  // Plan the legs from Bit's position: join the route at the closest point
  AutoRun.prototype.plan = function (player, visited) {
    const chain = this.chain(visited);
    if (!chain || chain.points.length < 2) return null;
    const pts = chain.points;
    const pos = player.pos.clone();
    const legs = [];
    const rest = (from) => {
      for (let i = from; i < pts.length; i++) legs.push(this.makeLeg(pts[i].via, pts[i - 1].pos, pts[i].pos, pts[i]));
      return legs.length ? { legs, island: chain.island, terminal: chain.terminal } : null;
    };

    // Standing on a moving platform: ride it from here
    const on = player.grounded && player.groundBox && player.groundBox.mover;
    if (on) {
      const r = pts.findIndex((p) => p.via === "ride" && p.mover === on.id);
      if (r !== -1) {
        legs.push(this.makeLeg("ride", pos, pts[r].pos, pts[r]));
        return rest(r + 1);
      }
    }

    // Closest route segment
    let best = { i: 0, d: Infinity, t: 0 };
    for (let i = 0; i < pts.length - 1; i++) {
      const s = toSegment(pos, pts[i].pos, pts[i + 1].pos);
      if (s.d < best.d) best = { i, d: s.d, t: s.t };
    }
    let next;
    const seg = pts[best.i + 1];
    if (best.d < ON_ROUTE && (seg.via === "run" || seg.via === "slide")) {
      // Already on a running or sliding part: continue along it
      legs.push(this.makeLeg(seg.via, pos, seg.pos));
      next = best.i + 2;
    } else {
      // Join at the nearest section point: run there if possible, otherwise hop there
      let join = best.t < 0.5 ? best.i : best.i + 1;
      // Never join on a moving platform: go to the point before it and wait there
      while (join > 0 && (pts[join].via === "board" || pts[join].via === "ride")) join -= 1;
      const target = pts[join].pos;
      if (pos.distanceTo(target) > 0.05) {
        legs.push(this.makeLeg(this.canRun(pos, target) ? "run" : "jump", pos, target));
      }
      next = join + 1;
    }
    return rest(next);
  };

  // ---- Running ----

  AutoRun.prototype.start = function (player, visited) {
    const plan = this.plan(player, visited);
    if (!plan) return null;
    this.legs = plan.legs;
    this.index = 0;
    this.current = plan;
    player.hang = null;
    player.mantle = null;
    return plan;
  };

  AutoRun.prototype.active = function () {
    return !!this.legs;
  };

  // Position on a leg at s (0..1), and the pose to show
  AutoRun.prototype.sample = function (leg, s) {
    const a = leg.from, b = leg.to;
    const out = new THREE.Vector3();
    let pose = "run";
    if (leg.via === "climb") {
      // Jump up to hang at the ledge face, hang a moment, then climb over
      const hang = leg.hang;
      if (s < 0.45) {
        const k = s / 0.45;
        out.lerpVectors(a, hang, k);
        out.y = a.y + (hang.y - a.y) * (1 - (1 - k) * (1 - k));
        pose = "jump";
      } else if (s < 0.6) {
        out.copy(hang);
        pose = "hang";
      } else {
        const k = (s - 0.6) / 0.4;
        const up = Math.min(1, k / 0.5);          // first up to the top...
        const over = Math.max(0, (k - 0.5) / 0.5); // ...then over the edge
        out.set(hang.x + (b.x - hang.x) * over, hang.y + (b.y - hang.y) * (1 - (1 - up) * (1 - up)), hang.z + (b.z - hang.z) * over);
        pose = "hang";
      }
      return { pos: out, pose };
    }
    if (leg.via === "board") {
      if (leg.waiting) return { pos: out.copy(a), pose: "idle" };
      this.moverTop(leg.mover, leg.to); // land where the platform is now
    } else if (leg.via === "ride") {
      // Stand on the platform; any offset from its centre fades out
      this.moverTop(leg.mover, out);
      const k = Math.max(0, 1 - leg.t / 0.5);
      out.x += leg.offset.x * k;
      out.z += leg.offset.z * k;
      return { pos: out, pose: "idle" };
    }
    out.lerpVectors(a, b, s);
    if (leg.via === "jump" || leg.via === "board" || leg.via === "vault" || leg.via === "walljump") {
      out.y += 4 * leg.height * s * (1 - s);
      const rising = (b.y - a.y) + 4 * leg.height * (1 - 2 * s) > 0;
      pose = rising ? "jump" : "fall";
    } else if (leg.via === "slide") {
      pose = "slide";
    }
    return { pos: out, pose };
  };

  // Is a leg on a moving platform done?
  AutoRun.prototype.moverLegDone = function (leg) {
    const m = leg.mover;
    if (!m) return true;
    if (leg.via === "ride") return leg.t > 0.2 && m.pos.distanceTo(m.end) < NEAR_END;
    return false;
  };

  // Advance; returns true when Bit has arrived
  AutoRun.prototype.update = function (dt, player) {
    const T = RG.Player.TUNING;
    let leg = this.legs[this.index];
    leg.t += dt;
    if (leg.via === "board" && leg.waiting) {
      // Hop on when the platform is at its start (it moves slowly there)
      const m = leg.mover;
      if (!m || m.pos.distanceTo(m.start) < NEAR_END) leg.waiting = false;
      leg.t = 0;
    }
    while (leg.t >= leg.duration || (leg.via === "ride" && this.moverLegDone(leg))) {
      const extra = leg.via === "ride" ? 0 : leg.t - leg.duration;
      const prev = leg;
      this.index += 1;
      if (this.index >= this.legs.length) {
        this.finish(player);
        return true;
      }
      leg = this.legs[this.index];
      if (prev.via === "board" || prev.via === "ride") {
        // Start the next leg from where Bit really is (the platform moves)
        const fresh = this.makeLeg(leg.via, player.pos, leg.to, { mover: leg.mover && leg.mover.id });
        this.legs[this.index] = leg = fresh;
        if (leg.via === "ride") leg.offset = player.pos.clone().sub(this.moverTop(leg.mover));
      }
      leg.t = extra;
    }
    if (leg.via === "ride" && !leg.offset) leg.offset = player.pos.clone().sub(this.moverTop(leg.mover));
    const s = leg.via === "ride" ? 0 : leg.t / leg.duration;
    const { pos, pose } = this.sample(leg, s);

    // Velocity (for the run animation and for handing control back)
    const prev = player.pos.clone();
    player.vel.copy(pos).sub(prev).divideScalar(Math.max(dt, 1e-4));
    player.pos.copy(pos);
    player.height = pose === "slide" ? T.SLIDE_HEIGHT : T.HEIGHT;

    // Ground under Bit (so islands and checkpoints are noticed as usual)
    const riding = leg.via === "ride";
    const onGround = leg.via === "run" || leg.via === "slide" || riding || (leg.via === "board" && leg.waiting);
    const ground = riding ? leg.mover.box : onGround ? this.groundAt(pos.x, pos.y, pos.z) : null;
    player.grounded = !!ground;
    player.groundBox = ground;
    player.state = onGround ? (pose === "slide" ? "slide" : "ground") : "air";

    // Face the direction of travel
    const dx = riding ? leg.mover.end.x - leg.mover.start.x : leg.to.x - leg.from.x;
    const dz = riding ? leg.mover.end.z - leg.mover.start.z : leg.to.z - leg.from.z;
    player.forcedPose = pose;
    if (Math.hypot(dx, dz) > 0.05) player.forcedYaw = Math.atan2(dx, dz);
    player.animate(dt);
    this.direction = Math.hypot(dx, dz) > 0.05 ? Math.atan2(dx, dz) : null;
    return false;
  };

  // Arrived: Bit stands next to the terminal, facing it
  AutoRun.prototype.finish = function (player) {
    const last = this.legs[this.legs.length - 1];
    player.pos.copy(last.to);
    player.vel.set(0, 0, 0);
    this.release(player);
    player.state = "ground";
    player.grounded = true;
    player.groundBox = this.groundAt(player.pos.x, player.pos.y, player.pos.z);
    const t = this.current.terminal;
    if (t) player.facing = Math.atan2(t.pos[0] - player.pos.x, t.pos[2] - player.pos.z);
    player.animate(0);
    this.legs = null;
  };

  AutoRun.prototype.release = function (player) {
    player.forcedPose = null;
    player.forcedYaw = null;
    player.height = RG.Player.TUNING.HEIGHT;
    player.jumpBuffer = 0;
    player.coyote = 0;
    player.lastWallNormal = null;
  };

  // The player takes over: continue with normal physics from where Bit is
  AutoRun.prototype.stop = function (player) {
    if (!this.legs) return;
    const T = RG.Player.TUNING;
    const leg = this.legs[this.index];
    this.release(player);

    // Keep a sensible speed, never faster than a sprint
    const hs = Math.hypot(player.vel.x, player.vel.z);
    if (hs > T.SPRINT_SPEED) {
      player.vel.x *= T.SPRINT_SPEED / hs;
      player.vel.z *= T.SPRINT_SPEED / hs;
    }

    if (leg.via === "climb") {
      // Finish the climb first, so Bit is not left inside a ledge
      player.pos.copy(leg.to);
      player.vel.set(0, 0, 0);
      player.state = "ground";
      player.grounded = true;
    } else if (leg.via === "slide") {
      const dir = new THREE.Vector3(leg.to.x - leg.from.x, 0, leg.to.z - leg.from.z).normalize();
      player.state = "slide";
      player.height = T.SLIDE_HEIGHT;
      player.slideDir.copy(dir);
      player.slideSpeed = T.SPRINT_SPEED;
    } else if (leg.via === "ride" || (leg.via === "board" && leg.waiting)) {
      // On a moving platform (it keeps carrying Bit) or waiting at the edge: stand still
      player.state = "ground";
      player.grounded = true;
      player.vel.set(0, 0, 0);
    } else if (leg.via === "run" && player.grounded) {
      // On the ground, hand back at running speed, so Bit does not shoot off an edge
      player.state = "ground";
      player.vel.y = 0;
      const gs = Math.hypot(player.vel.x, player.vel.z);
      if (gs > T.RUN_SPEED) {
        player.vel.x *= T.RUN_SPEED / gs;
        player.vel.z *= T.RUN_SPEED / gs;
      }
    } else {
      player.state = "air";
      player.grounded = false;
      player.jumpUsed = true;
      player.jumpCutReady = false;
      player.vel.y = Math.max(-T.MAX_FALL_SPEED, Math.min(T.JUMP_VELOCITY, player.vel.y));
      // Mid-jump: aim the rest of the jump, under normal gravity, at this jump's landing point
      const dy = leg.to.y - player.pos.y;
      const disc = player.vel.y * player.vel.y - 2 * T.GRAVITY * dy;
      if (leg.via !== "run" && disc >= 0) {
        const tLand = (player.vel.y + Math.sqrt(disc)) / T.GRAVITY;
        if (tLand > 0.05) {
          const vx = (leg.to.x - player.pos.x) / tLand, vz = (leg.to.z - player.pos.z) / tLand;
          const need = Math.hypot(vx, vz);
          const k = need > this.speed ? this.speed / need : 1;
          player.vel.x = vx * k;
          player.vel.z = vz * k;
          player.stopOnLand = true; // land on the spot instead of sliding on (small platforms)
        }
      }
      player.takeoffSpeed = Math.max(T.RUN_SPEED, Math.hypot(player.vel.x, player.vel.z));
    }

    // Never leave Bit inside a box: lift it out if needed
    for (let i = 0; i < 40 && player.blocked(player.pos.x, player.pos.y, player.pos.z, player.height, this.colliders); i++) {
      player.pos.y += 0.05;
    }
    this.legs = null;
  };

  AutoRun.HOLD_SECONDS = HOLD_SECONDS;
  RG.AutoRun = AutoRun;
})();

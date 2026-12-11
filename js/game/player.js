// RoadMap 3D game: Bit, the player robot.
// Bit is built from Three.js primitives and posed in code (idle, run, jump,
// fall, slide, ledge hang, wall slide, roll). The movement uses custom
// physics: gravity, axis-aligned box collisions, acceleration, coyote time,
// jump buffering and the parkour moves.

(function () {
  const RG = window.RoadmapGame;

  // ---- Tuning: the main feel of the game ----
  const TUNING = {
    GRAVITY: 30,             // m/s² downward
    MAX_FALL_SPEED: 40,

    RUN_SPEED: 6,            // top speed without sprint (m/s)
    SPRINT_SPEED: 10.5,      // top speed while sprinting
    GROUND_ACCEL: 45,        // how fast Bit reaches running speed
    SPRINT_ACCEL: 11,        // slower build-up from run to sprint speed (momentum)
    GROUND_DECEL: 35,        // how fast Bit stops on the ground
    TURN_RATE: 40,           // how fast sideways speed is removed when turning
    AIR_ACCEL: 14,           // steering in the air
    AIR_LOCK_AFTER_WALL_JUMP: 0.2, // s of no steering right after a wall jump

    JUMP_VELOCITY: 11,       // full jump reaches about 2 m
    JUMP_CUT: 0.45,          // releasing Space early multiplies the upward speed (low hop)
    COYOTE_TIME: 0.12,       // s to still jump after leaving an edge
    JUMP_BUFFER: 0.15,       // s a jump pressed before landing still counts

    WALL_TOLERANCE: 0.75,    // m: how close counts as touching a wall (walls are the "wall" boxes)
    WALL_SLIDE_SPEED: 3,     // m/s: slowest fall speed while sliding down a wall
    WALL_JUMP_UP: 12.5,      // m/s upward from a wall jump
    WALL_JUMP_PUSH: 4.5,     // m/s away from the wall
    WALL_JUMP_BUFFER: 0.3,   // s a Space press just before touching a wall still wall-jumps
    WALL_GRACE: 0.15,        // s after leaving a wall that a wall jump still works

    LEDGE_REACH: 0.9,        // m above Bit's head that a ledge top can still be grabbed
    LEDGE_MIN_HEIGHT: 0.5,   // m: a ledge top must be at least this far above Bit's feet
    LEDGE_TOLERANCE: 0.7,    // m: how far from the ledge face a grab still works
    LEDGE_MAX_RISE: 8,       // m/s: grabbing works when not rising faster than this
    LEDGE_CLEAR_MARGIN: 0.15, // m: no grab when the jump will clear the top by more than this anyway
    LEDGE_BUFFER: 0.3,       // s a Space press before a grab still climbs up at once
    HANG_SNAP: 25,           // how fast Bit is pulled to the hanging height after a grab
    HANG_AUTO_CLIMB: 0.5,    // s of hanging before Bit pulls itself up by itself
    MANTLE_TIME: 0.32,       // s to climb up from a hang
    GRAB_COOLDOWN: 0.4,      // s after letting go before grabbing again

    VAULT_MIN_SPEED: 3,      // m/s needed to vault automatically
    VAULT_MAX_HEIGHT: 0.8,   // m: obstacles up to this height are vaulted
    VAULT_REACH: 0.45,       // m ahead to look for an obstacle

    SLIDE_MIN_SPEED: 4.8,    // m/s needed to start a slide
    SLIDE_BOOST: 11.5,       // m/s at the start of a slide
    SLIDE_FRICTION: 5.5,     // m/s² slowdown while sliding
    SLIDE_END_SPEED: 3.5,    // the slide ends below this speed
    SLIDE_STEER: 1.6,        // rad/s of steering while sliding

    ROLL_IMPACT: 15,         // m/s downward at landing that triggers a roll
    ROLL_TIME: 0.42,
    ROLL_KEEP: 0.85,         // part of the horizontal speed kept by a roll

    HALF_WIDTH: 0.3,         // hitbox: 0.6 m wide
    HEIGHT: 1.2,             // standing hitbox height
    SLIDE_HEIGHT: 0.55,      // hitbox height while sliding
  };

  const EPS = 0.001;
  const v3 = () => new THREE.Vector3();

  // ---- Bit's model ----
  function buildBit() {
    const body = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    const dark = new THREE.MeshLambertMaterial({ color: 0x0f172a, flatShading: true });
    const glow = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const accent = new THREE.MeshBasicMaterial({ color: 0xf97316 });

    const root = new THREE.Group();   // at the feet; turns to face the direction of travel
    const rig = new THREE.Group();    // pivot at the hips, used for whole-body poses
    rig.position.y = 0.42;
    root.add(rig);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.2, 3, 8), body);
    torso.position.y = 0.2;
    torso.scale.set(1.1, 1, 0.9);
    const chestLight = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), accent);
    chestLight.position.set(0, 0.24, 0.18);

    const headPivot = new THREE.Group();
    headPivot.position.y = 0.52;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8), body);
    head.scale.set(1.2, 0.85, 1);
    head.position.y = 0.12;
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), dark);
    face.scale.set(1.1, 0.62, 0.5);
    face.position.set(0, 0.12, 0.15);
    const eyeGeo = new THREE.SphereGeometry(0.04, 8, 6);
    const eyeL = new THREE.Mesh(eyeGeo, glow);
    const eyeR = new THREE.Mesh(eyeGeo, glow);
    eyeL.position.set(-0.08, 0.13, 0.25);
    eyeR.position.set(0.08, 0.13, 0.25);
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 5), dark);
    stalk.position.y = 0.4;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), accent);
    tip.position.y = 0.49;
    headPivot.add(head, face, eyeL, eyeR, stalk, tip);

    // Limbs pivot at the shoulder or hip, hanging down
    function limb(length, radius, x, y) {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, 0);
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 2, 6), body);
      m.position.y = -length / 2 - radius * 0.5;
      pivot.add(m);
      rig.add(pivot);
      return pivot;
    }
    rig.add(torso, chestLight, headPivot);
    const armL = limb(0.22, 0.06, -0.3, 0.35);
    const armR = limb(0.22, 0.06, 0.3, 0.35);
    const legL = limb(0.2, 0.075, -0.11, 0.02);
    const legR = limb(0.2, 0.075, 0.11, 0.02);

    return { root, rig, headPivot, armL, armR, legL, legR, materials: { body, dark, glow, accent } };
  }

  // Smoothly move a number toward a target
  const approach = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---- Player ----
  function Player(scene, reduceMotion) {
    this.T = TUNING;
    this.reduceMotion = reduceMotion;
    this.bit = buildBit();
    scene.add(this.bit.root);

    this.pos = v3();
    this.vel = v3();
    this.height = TUNING.HEIGHT;
    this.facing = 0;          // yaw of the model
    this.phase = 0;           // run cycle
    this.box = new THREE.Box3();
    this.reset([0, 0, 0], 0);
  }

  Player.prototype.reset = function (pos, yaw) {
    this.pos.set(pos[0], pos[1] + 0.02, pos[2]);
    this.vel.set(0, 0, 0);
    this.state = "air";       // ground | air | slide | hang | mantle | roll
    this.grounded = false;
    this.groundBox = null;
    this.height = TUNING.HEIGHT;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.wallBuffer = 0;
    this.ledgeBuffer = 0;
    this.recentWall = null;  // the last wall touched, for a short grace time
    this.jumpCutReady = false;
    this.jumpUsed = false;
    this.wasRising = false;
    this.takeoffSpeed = TUNING.RUN_SPEED;
    this.airLock = 0;
    this.lastWallNormal = null;
    this.wall = null;
    this.grabCooldown = 0;
    this.hang = null;
    this.mantle = null;
    this.rollTime = 0;
    this.vaulting = false;
    this.forcedPose = null;   // set by the auto-run, which moves Bit without physics
    this.forcedYaw = null;
    this.stopOnLand = false; // set when the auto-run hands over mid-jump
    this.slideDir = v3();
    this.slideSpeed = 0;
    this.facing = yaw + Math.PI; // the model faces +z; yaw 0 looks toward -z
    this.bit.root.rotation.set(0, this.facing, 0);
  };

  // ---- Collision helpers ----
  Player.prototype.boxAt = function (x, y, z, h, out) {
    const r = TUNING.HALF_WIDTH;
    out = out || this.box;
    out.min.set(x - r, y, z - r);
    out.max.set(x + r, y + (h || this.height), z + r);
    return out;
  };

  function overlaps(a, b) {
    return a.min.x < b.max.x - EPS && a.max.x > b.min.x + EPS &&
           a.min.y < b.max.y - EPS && a.max.y > b.min.y + EPS &&
           a.min.z < b.max.z - EPS && a.max.z > b.min.z + EPS;
  }

  const probe = new THREE.Box3();
  const vaultProbe = new THREE.Box3();
  Player.prototype.blocked = function (x, y, z, h, colliders) {
    this.boxAt(x, y, z, h, probe);
    for (let i = 0; i < colliders.length; i++) if (overlaps(probe, colliders[i])) return colliders[i];
    return null;
  };

  // Move along one axis and stop at the first box hit; returns the box or null
  Player.prototype.moveAxis = function (axis, delta, colliders) {
    if (delta === 0) return null;
    this.pos[axis] += delta;
    this.boxAt(this.pos.x, this.pos.y, this.pos.z);
    let hit = null;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!overlaps(this.box, c)) continue;
      const half = axis === "y" ? 0 : TUNING.HALF_WIDTH;
      if (delta > 0) this.pos[axis] = c.min[axis] - (axis === "y" ? this.height : half) - EPS;
      else this.pos[axis] = c.max[axis] + half + EPS;
      this.boxAt(this.pos.x, this.pos.y, this.pos.z);
      hit = c;
    }
    return hit;
  };

  // A wall next to Bit (within the tolerance), or null: { box, normal }.
  // Only "wall" boxes count. A wall Bit has not just kicked off is preferred.
  Player.prototype.findWall = function (colliders) {
    const r = TUNING.HALF_WIDTH;
    const tol = TUNING.WALL_TOLERANCE;
    const y0 = this.pos.y + 0.2;
    const y1 = this.pos.y + this.height - 0.1;
    let best = null;
    let fresh = null;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.type !== "wall") continue;
      if (c.max.y < y0 || c.min.y > y1) continue;
      const inZ = this.pos.z + r > c.min.z && this.pos.z - r < c.max.z;
      const inX = this.pos.x + r > c.min.x && this.pos.x - r < c.max.x;
      const tests = [];
      if (inZ) {
        tests.push([c.min.x - (this.pos.x + r), -1, 0]); // wall on +x side, normal -x
        tests.push([(this.pos.x - r) - c.max.x, 1, 0]);  // wall on -x side, normal +x
      }
      if (inX) {
        tests.push([c.min.z - (this.pos.z + r), 0, -1]);
        tests.push([(this.pos.z - r) - c.max.z, 0, 1]);
      }
      for (const [gap, nx, nz] of tests) {
        if (gap <= -0.05 || gap >= tol) continue;
        const wall = { gap, box: c, normal: new THREE.Vector3(nx, 0, nz) };
        if (!best || gap < best.gap) best = wall;
        if (this.isFreshWall(wall) && (!fresh || gap < fresh.gap)) fresh = wall;
      }
    }
    return fresh || best;
  };

  // A wall jump must be from a different wall than the last one
  Player.prototype.isFreshWall = function (wall) {
    return !this.lastWallNormal || wall.normal.dot(this.lastWallNormal) < 0.5;
  };

  // A ledge Bit can grab right now, or null
  Player.prototype.findLedge = function (colliders, wish) {
    const T = TUNING;
    const r = T.HALF_WIDTH;
    const feet = this.pos.y;
    let best = null;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      // Only ledges and wall tops can be grabbed (not gaps between platforms, so a
      // sprint-jump stays needed, and not moving platforms, which would slide away)
      if (c.type !== "ledge" && c.type !== "wall") continue;
      const top = c.max.y;
      if (top < feet + T.LEDGE_MIN_HEIGHT || top > feet + T.HEIGHT + T.LEDGE_REACH) continue;
      const faces = [
        { gap: c.min.x - (this.pos.x + r), n: [-1, 0], along: "z" },
        { gap: (this.pos.x - r) - c.max.x, n: [1, 0], along: "z" },
        { gap: c.min.z - (this.pos.z + r), n: [0, -1], along: "x" },
        { gap: (this.pos.z - r) - c.max.z, n: [0, 1], along: "x" },
      ];
      for (const f of faces) {
        if (f.gap < -0.05 || f.gap > T.LEDGE_TOLERANCE) continue;
        // Bit's center must be in front of the face, not past a corner
        const a = f.along;
        if (this.pos[a] < c.min[a] + 0.1 || this.pos[a] > c.max[a] - 0.1) continue;
        // Bit must not be moving or pushing away from the face
        const toward = -(wish.x * f.n[0] + wish.z * f.n[1]);
        const moving = -(this.vel.x * f.n[0] + this.vel.z * f.n[1]);
        if (toward < -0.3 || moving < -0.5) continue;
        // There must be room to stand on top
        const nx = f.n[0], nz = f.n[1];
        const faceX = nx > 0 ? c.max.x : nx < 0 ? c.min.x : this.pos.x;
        const faceZ = nz > 0 ? c.max.z : nz < 0 ? c.min.z : this.pos.z;
        const standX = nx ? faceX - nx * (r + 0.15) : this.pos.x;
        const standZ = nz ? faceZ - nz * (r + 0.15) : this.pos.z;
        if (this.blocked(standX, top + 0.02, standZ, T.HEIGHT, colliders)) continue;
        if (!best || f.gap < best.gap) {
          best = { gap: f.gap, box: c, top, normal: new THREE.Vector3(nx, 0, nz), faceX, faceZ, standX, standZ };
        }
      }
    }
    return best;
  };

  // ---- Update: input is { wish: Vector3 (world, length ≤ 1), sprint, jumpPressed,
  // jumpHeld, slideHeld, slidePressed, forward (W or the stick held forward) }.
  // Returns a list of event names.
  Player.prototype.update = function (dt, input, colliders) {
    const T = TUNING;
    const events = [];
    const wish = input.wish;
    const hspeed = Math.hypot(this.vel.x, this.vel.z);

    if (input.jumpPressed) {
      this.jumpBuffer = T.JUMP_BUFFER;
      this.wallBuffer = T.WALL_JUMP_BUFFER;
      this.ledgeBuffer = T.LEDGE_BUFFER;
    } else {
      this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
      this.wallBuffer = Math.max(0, this.wallBuffer - dt);
      this.ledgeBuffer = Math.max(0, this.ledgeBuffer - dt);
    }
    this.grabCooldown = Math.max(0, this.grabCooldown - dt);
    this.airLock = Math.max(0, this.airLock - dt);

    // ---- Moving platforms: carry Bit while standing on one; push Bit if one moves into it ----
    const mover = this.grounded && this.groundBox && this.groundBox.mover ? this.groundBox.mover : null;
    if (mover) {
      this.pos.x += mover.delta.x;
      this.pos.z += mover.delta.z;
    }
    this.boxAt(this.pos.x, this.pos.y, this.pos.z);
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.mover && c.mover !== mover && overlaps(this.box, c)) {
        this.pos.x += c.mover.delta.x;
        this.pos.z += c.mover.delta.z;
      }
    }

    // ---- Hanging on a ledge: Space, W or pushing toward the ledge climbs up; Bit also
    // climbs up by itself after a moment; C lets go ----
    if (this.state === "hang") {
      const h = this.hang;
      h.time += dt;
      this.pos.y = approach(this.pos.y, h.hangY, T.HANG_SNAP, dt);
      const toward = -(wish.x * h.normal.x + wish.z * h.normal.z);
      if (input.slidePressed) {
        // Let go: drop down, pushed slightly away from the wall
        this.state = "air";
        this.vel.set(h.normal.x * 1.5, 0, h.normal.z * 1.5);
        this.grabCooldown = T.GRAB_COOLDOWN;
        this.hang = null;
      } else if (this.jumpBuffer > 0 || this.ledgeBuffer > 0 || input.forward || toward > 0.3 ||
                 h.time >= T.HANG_AUTO_CLIMB) {
        this.jumpBuffer = 0;
        this.wallBuffer = 0;
        this.ledgeBuffer = 0;
        this.state = "mantle";
        this.mantle = { t: 0, from: this.pos.clone(), to: new THREE.Vector3(h.standX, h.top + 0.01, h.standZ) };
        this.hang = null;
      }
      this.animate(dt, events);
      return events;
    }

    // ---- Climbing up from a hang ----
    if (this.state === "mantle") {
      const m = this.mantle;
      m.t += dt / T.MANTLE_TIME;
      const t = Math.min(1, m.t);
      // First up, then over the edge
      const up = Math.min(1, t / 0.6);
      const over = Math.max(0, (t - 0.4) / 0.6);
      this.pos.y = m.from.y + (m.to.y - m.from.y) * (1 - Math.pow(1 - up, 2));
      this.pos.x = m.from.x + (m.to.x - m.from.x) * over;
      this.pos.z = m.from.z + (m.to.z - m.from.z) * over;
      if (t >= 1) {
        this.pos.copy(m.to);
        this.state = "ground";
        this.grounded = true;
        this.vel.set(0, 0, 0);
        this.mantle = null;
        events.push("mantle");
      }
      this.animate(dt, events);
      return events;
    }

    // ---- Horizontal movement ----
    if (this.state === "slide") {
      // Slide: keep going in the slide direction, slow down, steer a little
      this.slideSpeed -= T.SLIDE_FRICTION * dt;
      if (wish.lengthSq() > 0.01) {
        const target = Math.atan2(wish.x, wish.z);
        let cur = Math.atan2(this.slideDir.x, this.slideDir.z);
        let diff = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
        if (Math.abs(diff) < 2) cur += Math.max(-T.SLIDE_STEER * dt, Math.min(T.SLIDE_STEER * dt, diff));
        this.slideDir.set(Math.sin(cur), 0, Math.cos(cur));
      }
      const canStand = !this.blocked(this.pos.x, this.pos.y + 0.02, this.pos.z, T.HEIGHT, colliders);
      if ((this.slideSpeed < T.SLIDE_END_SPEED || !input.slideHeld) && canStand) {
        this.endSlide();
      } else {
        if (!canStand) this.slideSpeed = Math.max(this.slideSpeed, T.SLIDE_END_SPEED); // keep moving out from under a beam
        this.vel.x = this.slideDir.x * this.slideSpeed;
        this.vel.z = this.slideDir.z * this.slideSpeed;
      }
    }

    if (this.state === "ground" || this.state === "roll") {
      // Accelerate toward the wished velocity; split into "along" and "sideways"
      const top = input.sprint ? T.SPRINT_SPEED : T.RUN_SPEED;
      const wishLen = Math.min(1, wish.length());
      if (wishLen > 0.01) {
        const dir = wish.clone().divideScalar(wish.length());
        const along = this.vel.x * dir.x + this.vel.z * dir.z;
        const sideX = this.vel.x - dir.x * along;
        const sideZ = this.vel.z - dir.z * along;
        const target = top * wishLen;
        let newAlong;
        if (along < target) {
          const rate = along >= T.RUN_SPEED * 0.95 ? T.SPRINT_ACCEL : T.GROUND_ACCEL;
          newAlong = Math.min(target, along + rate * dt);
        } else {
          newAlong = Math.max(target, along - T.GROUND_DECEL * dt);
        }
        const sideLen = Math.hypot(sideX, sideZ);
        const keep = sideLen > 0 ? Math.max(0, sideLen - T.TURN_RATE * dt) / sideLen : 0;
        this.vel.x = dir.x * newAlong + sideX * keep;
        this.vel.z = dir.z * newAlong + sideZ * keep;
      } else {
        const keep = hspeed > 0 ? Math.max(0, hspeed - T.GROUND_DECEL * dt) / hspeed : 0;
        this.vel.x *= keep;
        this.vel.z *= keep;
      }
    } else if (this.state === "air") {
      // Air: steer, but never faster than the speed at takeoff (momentum is kept)
      if (this.airLock <= 0 && wish.lengthSq() > 0.0001) {
        this.vel.x += wish.x * T.AIR_ACCEL * dt;
        this.vel.z += wish.z * T.AIR_ACCEL * dt;
      }
      const max = Math.max(T.RUN_SPEED, this.takeoffSpeed);
      const hs = Math.hypot(this.vel.x, this.vel.z);
      if (hs > max) {
        this.vel.x *= max / hs;
        this.vel.z *= max / hs;
      }
    }

    // ---- Starting a slide (sprinting on the ground) ----
    if (this.state === "ground" && input.slidePressed && input.sprint && hspeed >= T.SLIDE_MIN_SPEED) {
      this.state = "slide";
      this.height = T.SLIDE_HEIGHT;
      this.slideDir.set(this.vel.x / hspeed, 0, this.vel.z / hspeed);
      this.slideSpeed = Math.max(hspeed, T.SLIDE_BOOST);
      events.push("slide");
    }

    // ---- Vault: running into a knee-high obstacle hops over it ----
    if (this.state === "ground" && hspeed >= T.VAULT_MIN_SPEED) {
      const dx = this.vel.x / hspeed, dz = this.vel.z / hspeed;
      const px = this.pos.x + dx * T.VAULT_REACH, pz = this.pos.z + dz * T.VAULT_REACH;
      this.boxAt(px, this.pos.y + 0.1, pz, T.HEIGHT - 0.1, vaultProbe);
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        const h = c.max.y - this.pos.y;
        if (h <= 0.12 || h > T.VAULT_MAX_HEIGHT || !overlaps(vaultProbe, c)) continue;
        if (this.blocked(px, c.max.y + 0.05, pz, T.HEIGHT, colliders)) continue;
        this.vel.y = Math.sqrt(2 * T.GRAVITY * (h + 0.3));
        this.takeoffSpeed = Math.max(hspeed, T.RUN_SPEED);
        this.state = "air";
        this.grounded = false;
        this.coyote = 0;
        this.vaulting = true;
        this.jumpCutReady = false;
        events.push("vault");
        break;
      }
    }

    // ---- Jumping (with coyote time and jump buffering) ----
    if (this.grounded || this.state === "ground" || this.state === "roll" || (this.state === "slide" && this.grounded)) {
      this.coyote = T.COYOTE_TIME;
    } else {
      this.coyote = Math.max(0, this.coyote - dt);
    }
    if (this.jumpBuffer > 0 && this.coyote > 0 && !this.jumpUsed) {
      const canStand = !this.blocked(this.pos.x, this.pos.y + 0.02, this.pos.z, T.HEIGHT, colliders);
      if (canStand) {
        if (this.state === "slide") this.endSlide();
        if (mover) {
          // Jumping off a moving platform keeps its speed
          this.vel.x += mover.vel.x;
          this.vel.z += mover.vel.z;
        }
        const hs = Math.hypot(this.vel.x, this.vel.z);
        this.vel.y = T.JUMP_VELOCITY;
        this.takeoffSpeed = Math.max(hs, T.RUN_SPEED);
        this.state = "air";
        this.grounded = false;
        this.coyote = 0;
        this.jumpBuffer = 0;
        this.wallBuffer = 0; // this press was the jump; the next one can wall-jump
        this.jumpCutReady = true;
        this.jumpUsed = true;
        this.vaulting = false;
        events.push("jump");
        if (input.sprint && hs > T.RUN_SPEED + 1) events.push("sprintJump");
      }
    }

    // ---- In the air: variable jump height, walls and ledges ----
    this.wall = null;
    if (this.state === "air") {
      if (this.jumpCutReady && !input.jumpHeld && this.vel.y > 0) {
        this.vel.y *= T.JUMP_CUT;
        this.jumpCutReady = false;
      }
      if (this.vel.y <= 0 && this.wasRising && this.jumpCutReady) events.push("highJump");
      if (this.vel.y <= 0) this.jumpCutReady = false;
      this.wasRising = this.vel.y > 0;

      // Ledge grab: whenever Bit's hands are near the top edge, rising or falling,
      // unless the jump clears the top anyway
      const apex = this.pos.y + (this.vel.y > 0 ? (this.vel.y * this.vel.y) / (2 * T.GRAVITY) : 0);
      if (this.grabCooldown <= 0 && this.vel.y < T.LEDGE_MAX_RISE && !this.vaulting) {
        const ledge = this.findLedge(colliders, wish);
        if (ledge && apex < ledge.top + T.LEDGE_CLEAR_MARGIN) {
          this.state = "hang";
          this.hang = ledge;
          ledge.time = 0;
          ledge.hangY = ledge.top - T.HEIGHT + 0.05;
          this.vel.set(0, 0, 0);
          const r = T.HALF_WIDTH + 0.02;
          if (ledge.normal.x) this.pos.x = ledge.faceX + ledge.normal.x * r;
          if (ledge.normal.z) this.pos.z = ledge.faceZ + ledge.normal.z * r;
          this.pos.y = Math.min(this.pos.y, ledge.hangY); // then pulled up to hanging height
          this.facing = Math.atan2(-ledge.normal.x, -ledge.normal.z);
          this.lastWallNormal = null;
          this.recentWall = null;
          this.vaulting = false;
          this.stopOnLand = false;
          events.push("ledgeGrab");
          this.animate(dt, events);
          return events;
        }
      }

      // Walls: touching one (or having just left one) and pressing Space kicks off it
      const wall = this.findWall(colliders);
      if (wall) {
        this.wall = wall;
        this.recentWall = { wall, time: T.WALL_GRACE };
      } else if (this.recentWall) {
        this.recentWall.time -= dt;
        if (this.recentWall.time <= 0) this.recentWall = null;
      }
      const kick = wall && this.isFreshWall(wall) ? wall
        : this.recentWall && this.isFreshWall(this.recentWall.wall) ? this.recentWall.wall : null;
      if (kick || wall) {
        if (kick && this.wallBuffer > 0) {
          // Wall jump: kick off up and away; the next one must be from a different wall
          const wall = kick;
          this.vel.x = wall.normal.x * T.WALL_JUMP_PUSH;
          this.vel.z = wall.normal.z * T.WALL_JUMP_PUSH;
          this.vel.y = T.WALL_JUMP_UP;
          this.takeoffSpeed = Math.max(T.RUN_SPEED, T.WALL_JUMP_PUSH);
          this.airLock = T.AIR_LOCK_AFTER_WALL_JUMP;
          this.lastWallNormal = wall.normal.clone();
          this.recentWall = null;
          this.jumpBuffer = 0;
          this.wallBuffer = 0;
          this.jumpCutReady = false;
          this.vaulting = false;
          this.wall = null;
          this.facing = Math.atan2(wall.normal.x, wall.normal.z);
          events.push("wallJump");
          this.stopOnLand = false;
        } else if (wall && this.vel.y < -T.WALL_SLIDE_SPEED) {
          // Sliding down a wall is slowed
          this.vel.y = approach(this.vel.y, -T.WALL_SLIDE_SPEED, 18, dt);
        }
      }
    } else {
      this.recentWall = null;
    }

    // ---- Gravity (on the ground it just keeps Bit pressed down, so the ground is detected) ----
    this.vel.y = Math.max(-T.MAX_FALL_SPEED, this.vel.y - T.GRAVITY * dt);

    // ---- Move and collide, in small steps so fast moves never pass through boxes ----
    const impactVy = this.vel.y;
    const dist = Math.max(Math.abs(this.vel.x), Math.abs(this.vel.y), Math.abs(this.vel.z)) * dt;
    const steps = Math.max(1, Math.ceil(dist / 0.2));
    const sdt = dt / steps;
    let landed = false;
    let groundHit = null;
    for (let s = 0; s < steps; s++) {
      if (this.moveAxis("x", this.vel.x * sdt, colliders)) {
        if (this.state === "slide") this.slideSpeed = Math.abs(this.vel.z);
        this.vel.x = 0;
      }
      if (this.moveAxis("z", this.vel.z * sdt, colliders)) {
        if (this.state === "slide") this.slideSpeed = Math.abs(this.vel.x);
        this.vel.z = 0;
      }
      const vy = this.vel.y;
      const hitY = this.moveAxis("y", vy * sdt, colliders);
      if (hitY) {
        if (vy < 0) { landed = true; groundHit = hitY; }
        this.vel.y = 0;
        this.jumpCutReady = false;
      }
    }

    const wasAirborne = this.state === "air";
    this.grounded = landed;
    this.groundBox = groundHit;

    if (landed && groundHit.mover && !mover) events.push("mover"); // landed on a moving platform

    if (landed && wasAirborne) {
      this.lastWallNormal = null;
      this.recentWall = null;
      const stop = this.stopOnLand;
      this.stopOnLand = false;
      if (stop) {
        this.vel.x = 0;
        this.vel.z = 0;
      }
      this.jumpUsed = false;
      this.vaulting = false;
      if (!stop && impactVy < -T.ROLL_IMPACT) {
        // Landing roll: keep most of the speed, no stun
        this.state = "roll";
        this.rollTime = T.ROLL_TIME;
        this.vel.x *= T.ROLL_KEEP;
        this.vel.z *= T.ROLL_KEEP;
        if (Math.hypot(this.vel.x, this.vel.z) < 2) {
          this.vel.x = Math.sin(this.facing) * 3;
          this.vel.z = Math.cos(this.facing) * 3;
        }
        events.push("roll");
      } else {
        this.state = "ground";
        events.push("land");
      }
    } else if (!landed && (this.state === "ground" || this.state === "roll")) {
      // Walked off an edge: keep the current speed (and a moving platform's speed) as takeoff speed
      if (mover) {
        this.vel.x += mover.vel.x;
        this.vel.z += mover.vel.z;
      }
      this.state = "air";
      this.takeoffSpeed = Math.max(T.RUN_SPEED, Math.hypot(this.vel.x, this.vel.z));
      this.jumpCutReady = false;
      this.jumpUsed = false;
      this.vel.y = Math.max(this.vel.y, 0);
    } else if (!landed && this.state === "slide") {
      // Slid off an edge
      if (!this.blocked(this.pos.x, this.pos.y + 0.02, this.pos.z, T.HEIGHT, colliders)) {
        if (mover) {
          this.vel.x += mover.vel.x;
          this.vel.z += mover.vel.z;
        }
        this.endSlide();
        this.state = "air";
        this.takeoffSpeed = Math.max(T.RUN_SPEED, Math.hypot(this.vel.x, this.vel.z));
        this.jumpUsed = false;
      }
    }

    if (this.state === "roll") {
      this.rollTime -= dt;
      if (this.rollTime <= 0) this.state = "ground";
    }

    this.animate(dt, events);
    return events;
  };

  Player.prototype.endSlide = function () {
    this.state = this.grounded ? "ground" : "air";
    this.height = TUNING.HEIGHT;
  };

  // The current pose name
  Player.prototype.pose = function () {
    if (this.forcedPose) return this.forcedPose;
    switch (this.state) {
      case "hang": return "hang";
      case "mantle": return "hang";
      case "slide": return "slide";
      case "roll": return "roll";
      case "air":
        if (this.wall && this.vel.y < 0) return "wallSlide";
        return this.vel.y > 0 ? "jump" : "fall";
      default:
        return Math.hypot(this.vel.x, this.vel.z) > 0.6 ? "run" : "idle";
    }
  };

  // ---- Poses ----
  Player.prototype.animate = function (dt) {
    const b = this.bit;
    const pose = this.pose();
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.currentPose = pose;

    // Face the direction of travel; face the wall when hanging or wall sliding
    let targetYaw = null;
    if (this.forcedPose && this.forcedYaw !== null) targetYaw = this.forcedYaw;
    else if (pose === "hang" && (this.hang || this.mantle)) targetYaw = this.facing;
    else if (pose === "wallSlide" && this.wall) targetYaw = Math.atan2(-this.wall.normal.x, -this.wall.normal.z);
    else if (hs > 0.8) targetYaw = Math.atan2(this.vel.x, this.vel.z);
    if (targetYaw !== null) {
      const diff = Math.atan2(Math.sin(targetYaw - this.facing), Math.cos(targetYaw - this.facing));
      this.facing += diff * (1 - Math.exp(-14 * dt));
    }

    // Target joint angles for each pose (x = swing forward/back, z = sideways)
    const t = {
      armLx: 0, armRx: 0, armLz: 0.15, armRz: -0.15,
      legLx: 0, legRx: 0, rigX: 0, rigY: 0.42, rigRoll: 0, headX: 0, lean: 0,
    };
    this.phase += dt * (pose === "run" ? hs * 1.7 : 2);
    const swing = Math.sin(this.phase);

    switch (pose) {
      case "idle":
        if (!this.reduceMotion) t.rigY = 0.42 + Math.sin(this.phase * 1.2) * 0.012;
        break;
      case "run": {
        const amount = Math.min(1, hs / TUNING.RUN_SPEED) * (hs > TUNING.RUN_SPEED + 0.5 ? 1.15 : 0.9);
        t.legLx = swing * amount;
        t.legRx = -swing * amount;
        t.armLx = -swing * amount * 0.9;
        t.armRx = swing * amount * 0.9;
        t.lean = Math.min(0.35, hs * 0.025);
        if (!this.reduceMotion) t.rigY = 0.42 + Math.abs(Math.cos(this.phase)) * 0.04;
        break;
      }
      case "jump":
        t.armLx = -2.6; t.armRx = -2.6; t.armLz = 0.35; t.armRz = -0.35;
        t.legLx = -0.9; t.legRx = 0.35; t.lean = 0.15;
        break;
      case "fall":
        t.armLz = 1.4; t.armRz = -1.4; t.armLx = -0.4; t.armRx = -0.4;
        t.legLx = 0.25; t.legRx = -0.25;
        break;
      case "slide":
        t.rigX = -1.05; t.rigY = 0.2;
        t.legLx = -1.2; t.legRx = -1.0;
        t.armLx = -0.3; t.armRx = 0.6; t.armLz = 0.9; t.armRz = -0.5; t.headX = 0.7;
        break;
      case "hang":
        t.armLx = -3.0; t.armRx = -3.0; t.armLz = 0.15; t.armRz = -0.15;
        t.legLx = 0.25; t.legRx = -0.05; t.headX = -0.3;
        break;
      case "wallSlide":
        t.armLx = -2.4; t.armRx = -0.5; t.armRz = -1.1;
        t.legLx = -0.6; t.legRx = 0.3; t.lean = -0.25;
        break;
      case "roll": {
        // One full forward roll over the roll time
        const p = 1 - Math.max(0, this.rollTime) / TUNING.ROLL_TIME;
        t.rigRoll = p * Math.PI * 2;
        t.rigY = 0.32;
        t.legLx = -1.4; t.legRx = -1.4; t.armLx = -1.2; t.armRx = -1.2; t.headX = 0.6;
        break;
      }
    }

    const k = pose === "roll" ? 1 : 1 - Math.exp(-18 * dt);
    const lerp = (a, bb) => a + (bb - a) * k;
    b.armL.rotation.x = lerp(b.armL.rotation.x, t.armLx);
    b.armR.rotation.x = lerp(b.armR.rotation.x, t.armRx);
    b.armL.rotation.z = lerp(b.armL.rotation.z, t.armLz);
    b.armR.rotation.z = lerp(b.armR.rotation.z, t.armRz);
    b.legL.rotation.x = lerp(b.legL.rotation.x, t.legLx);
    b.legR.rotation.x = lerp(b.legR.rotation.x, t.legRx);
    b.headPivot.rotation.x = lerp(b.headPivot.rotation.x, t.headX);
    b.rig.position.y = lerp(b.rig.position.y, t.rigY);
    b.rig.rotation.x = pose === "roll" ? t.rigRoll : lerp(b.rig.rotation.x, t.rigX + t.lean);

    b.root.position.copy(this.pos);
    b.root.rotation.y = this.facing;
  };

  // Bit's colors follow the theme
  Player.prototype.setTheme = function (theme) {
    const m = this.bit.materials;
    const dark = theme === "dark";
    m.body.color.setHex(dark ? 0xdbe4f0 : 0xf8fafc);
    m.body.emissive.setHex(dark ? 0x1b2a44 : 0x000000); // stays visible at night
    m.dark.color.setHex(dark ? 0x04121a : 0x1e1b4b);
    m.glow.color.setHex(dark ? 0x22d3ee : 0x818cf8);
    m.accent.color.setHex(dark ? 0x4ade80 : 0xf97316);
  };

  Player.TUNING = TUNING;
  RG.Player = Player;
})();

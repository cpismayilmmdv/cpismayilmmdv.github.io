// RoadMap 3D game: third-person follow camera.
// It orbits behind Bit (yaw and a limited pitch), follows smoothly and is pulled
// in front of any box between Bit and the camera, so it never looks through walls.

(function () {
  const RG = window.RoadmapGame;

  const DISTANCE = 6.2;       // normal distance behind Bit
  const MIN_DISTANCE = 0.9;
  const TARGET_HEIGHT = 1.35; // look at a point above Bit's feet
  const PITCH_MIN = -0.35;    // looking up a little
  const PITCH_MAX = 1.05;     // looking down
  const FOLLOW = 12;          // follow smoothness (higher = tighter)
  const WALL_MARGIN = 0.3;

  function FollowCamera(camera, reduceMotion) {
    this.camera = camera;
    this.reduceMotion = reduceMotion;
    this.yaw = 0;
    this.pitch = 0.32;
    this.target = new THREE.Vector3();
    this.distance = DISTANCE;
    this.shake = 0;
    this.ray = new THREE.Ray();
    this.hit = new THREE.Vector3();
  }

  FollowCamera.prototype.rotate = function (dx, dy) {
    this.yaw -= dx;
    this.pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, this.pitch + dy));
  };

  // Look from behind, in the direction "yaw"
  FollowCamera.prototype.snap = function (pos, yaw) {
    this.yaw = yaw;
    this.pitch = 0.32;
    this.target.set(pos.x, pos.y + TARGET_HEIGHT, pos.z);
    this.distance = DISTANCE;
  };

  FollowCamera.prototype.addShake = function (amount) {
    if (!this.reduceMotion) this.shake = Math.max(this.shake, amount);
  };

  FollowCamera.prototype.update = function (dt, playerPos, colliders) {
    // Smoothly follow Bit (a bit faster vertically when falling far)
    const k = 1 - Math.exp(-FOLLOW * dt);
    this.target.x += (playerPos.x - this.target.x) * k;
    this.target.z += (playerPos.z - this.target.z) * k;
    this.target.y += (playerPos.y + TARGET_HEIGHT - this.target.y) * (1 - Math.exp(-FOLLOW * 0.8 * dt));

    // Direction from Bit back to the camera
    const cp = Math.cos(this.pitch);
    const dir = new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);

    // Pull the camera in front of the closest box in the way
    let allowed = DISTANCE;
    this.ray.origin.copy(this.target);
    this.ray.direction.copy(dir);
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.containsPoint(this.target)) continue;
      if (this.ray.intersectBox(c, this.hit)) {
        const d = this.hit.distanceTo(this.target) - WALL_MARGIN;
        if (d < allowed) allowed = d;
      }
    }
    allowed = Math.max(MIN_DISTANCE, allowed);
    // Move in instantly (no clipping), move back out smoothly
    this.distance = allowed < this.distance ? allowed : this.distance + (allowed - this.distance) * (1 - Math.exp(-4 * dt));

    this.camera.position.copy(this.target).addScaledVector(dir, this.distance);

    // Small shake after a hard landing (never with reduced motion)
    if (this.shake > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.exp(-10 * dt);
    }
    this.camera.lookAt(this.target);
  };

  // Unit vectors on the ground for "forward" and "right" as seen by the camera
  FollowCamera.prototype.basis = function (forward, right) {
    forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
  };

  RG.FollowCamera = FollowCamera;
})();

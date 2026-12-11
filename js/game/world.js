// RoadMap 3D game: builds the Three.js scene from the level data.
// Floating low-poly islands and platforms with circuit traces drawn on
// generated canvas textures (no image files), glowing edge lines, fog,
// simple lights and a day or night sky. No shadows.

(function () {
  const RG = window.RoadmapGame;

  // Colors for the two themes (day = light theme, night = dark theme)
  const PALETTES = {
    light: {
      skyTop: 0x7cc4f2, skyHorizon: 0xfde8cf, fog: 0xf4e4d0, fogNear: 70, fogFar: 300,
      hemiSky: 0xfff8ee, hemiGround: 0xc9b393, hemiIntensity: 0.62,
      sun: 0xffe9c9, sunIntensity: 0.55,
      top: 0xf3e9d8, side: 0xd2bc9f, rock: 0xb39a7e, trim: 0xf1e7d8,
      trace: 0x4f46e5, traceGlow: 0.22, edge: 0x6366f1,
      low: 0xf97316, beam: 0xf97316, wall: 0xe9e1d4,
      screen: 0x4f46e5, pad: 0xf97316, padActive: 0x4f46e5,
      silhouette: 0x8a94a8, stars: false, mover: 0x818cf8,
    },
    dark: {
      skyTop: 0x01030c, skyHorizon: 0x0b2147, fog: 0x081733, fogNear: 60, fogFar: 260,
      hemiSky: 0x8fb4ff, hemiGround: 0x0b1020, hemiIntensity: 0.45,
      sun: 0xa9c4ff, sunIntensity: 0.45,
      top: 0x1c2638, side: 0x111a2a, rock: 0x0d1422, trim: 0x22304a,
      trace: 0x22d3ee, traceGlow: 0.6, edge: 0x22d3ee,
      low: 0x4ade80, beam: 0x4ade80, wall: 0x1a2436,
      screen: 0x22d3ee, pad: 0x4ade80, padActive: 0x22d3ee,
      silhouette: 0x050a16, stars: true, mover: 0x0e7490,
    },
  };

  const TEX_SCALE = 1 / 2.5; // one texture tile per 2.5 meters

  // ---- Generated textures ----

  // Circuit-trace pattern: "base" is light gray with darker traces (tinted by the
  // material color); "glow" has only the traces, white on black (emissive map)
  function circuitCanvases(seed) {
    const size = 256;
    const base = document.createElement("canvas");
    const glow = document.createElement("canvas");
    base.width = base.height = glow.width = glow.height = size;
    const b = base.getContext("2d");
    const g = glow.getContext("2d");
    b.fillStyle = "#e6e6e6";
    b.fillRect(0, 0, size, size);
    g.fillStyle = "#000";
    g.fillRect(0, 0, size, size);

    let s = seed;
    const rand = () => ((s = (s * 9301 + 49297) % 233280) / 233280);

    const grid = 32;
    const traces = [];
    for (let i = 0; i < 9; i++) {
      // A trace: start on the grid, go straight, take one 45° jog, go straight again
      let x = Math.floor(rand() * 8) * grid + grid / 2;
      let y = Math.floor(rand() * 8) * grid + grid / 2;
      const pts = [[x, y]];
      const horizontal = rand() > 0.5;
      const len1 = (1 + Math.floor(rand() * 3)) * grid;
      const jog = (rand() > 0.5 ? 1 : -1) * grid;
      const len2 = (1 + Math.floor(rand() * 3)) * grid;
      if (horizontal) {
        x += len1; pts.push([x, y]);
        x += Math.abs(jog); y += jog; pts.push([x, y]);
        x += len2; pts.push([x, y]);
      } else {
        y += len1; pts.push([x, y]);
        y += Math.abs(jog); x += jog; pts.push([x, y]);
        y += len2; pts.push([x, y]);
      }
      traces.push(pts);
    }

    // Draw each trace three times (wrapped), so the tile repeats seamlessly
    function draw(ctx, color, width) {
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      for (const pts of traces) {
        for (const ox of [-size, 0, size]) {
          for (const oy of [-size, 0, size]) {
            ctx.beginPath();
            pts.forEach(([px, py], i) => (i ? ctx.lineTo(px + ox, py + oy) : ctx.moveTo(px + ox, py + oy)));
            ctx.stroke();
            const [ex, ey] = pts[pts.length - 1];
            ctx.beginPath();
            ctx.arc(ex + ox, ey + oy, width * 1.8, 0, Math.PI * 2);
            ctx.fill();
            const [sx, sy] = pts[0];
            ctx.beginPath();
            ctx.arc(sx + ox, sy + oy, width * 1.4, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
    }
    draw(b, "#a9a9a9", 4);
    draw(g, "#ffffff", 3);

    // Thin panel seams on the base
    b.strokeStyle = "rgba(0,0,0,0.08)";
    b.lineWidth = 2;
    b.strokeRect(1, 1, size - 2, size - 2);
    return { base, glow };
  }

  function makeTexture(canvas) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }

  // A soft round glow (for the sun and terminal halos)
  function glowTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d");
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.35, "rgba(255,255,255,0.45)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  // A terminal screen: stage number and name in a monospace font
  function screenTexture(stage, name) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 160;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 236, 140);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 30px ui-monospace, Menlo, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("STAGE " + stage, 128, 70);
    ctx.font = "bold 26px ui-monospace, Menlo, Consolas, monospace";
    ctx.fillText(name.toUpperCase(), 128, 112);
    return new THREE.CanvasTexture(c);
  }

  // Scale a BoxGeometry's UVs to its real size, so the pattern keeps one scale
  function boxGeometry(sx, sy, sz) {
    const geo = new THREE.BoxGeometry(sx, sy, sz);
    const uv = geo.attributes.uv;
    // Face order: +x, -x, +y, -y, +z, -z (4 vertices each)
    const faceSize = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
    for (let f = 0; f < 6; f++) {
      for (let v = 0; v < 4; v++) {
        const i = f * 4 + v;
        uv.setXY(i, uv.getX(i) * faceSize[f][0] * TEX_SCALE, uv.getY(i) * faceSize[f][1] * TEX_SCALE);
      }
    }
    return geo;
  }

  // ---- World ----

  function World(scene, level, theme, reduceMotion) {
    this.scene = scene;
    this.level = level;
    this.reduceMotion = reduceMotion;
    this.colliders = [];        // THREE.Box3 with .type and .island (stage) for physics
    this.checkpointMeshes = {}; // id -> pad mesh
    this.terminalMeshes = [];
    this.time = 0;

    const pattern = circuitCanvases(7);
    const patternB = circuitCanvases(31);
    this.textures = {
      base: makeTexture(pattern.base),
      glow: makeTexture(pattern.glow),
      baseB: makeTexture(patternB.base),
      glowB: makeTexture(patternB.glow),
      halo: glowTexture(),
    };

    // Shared materials; their colors change with the theme
    const T = this.textures;
    this.mats = {
      top: new THREE.MeshLambertMaterial({ map: T.base, emissiveMap: T.glow, emissive: 0xffffff }),
      side: new THREE.MeshLambertMaterial({ map: T.baseB, emissiveMap: T.glowB, emissive: 0xffffff }),
      wall: new THREE.MeshLambertMaterial({ map: T.baseB, emissiveMap: T.glowB, emissive: 0xffffff }),
      low: new THREE.MeshLambertMaterial({ emissive: 0x000000 }),
      beam: new THREE.MeshLambertMaterial({ emissive: 0x000000 }),
      rock: new THREE.MeshLambertMaterial({ flatShading: true }),
      edge: new THREE.LineBasicMaterial({ transparent: true, opacity: 0.9 }),
      silhouette: new THREE.MeshBasicMaterial({ fog: false }),
      silhouetteEdge: new THREE.LineBasicMaterial({ fog: false, transparent: true, opacity: 0.35 }),
      screen: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      kiosk: new THREE.MeshLambertMaterial({ flatShading: true }),
      pad: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9 }),
      ring: new THREE.MeshBasicMaterial(),
      mover: new THREE.MeshLambertMaterial({ flatShading: true }),
      rail: new THREE.LineDashedMaterial({ dashSize: 0.6, gapSize: 0.4, transparent: true, opacity: 0.6 }),
      halo: new THREE.SpriteMaterial({ map: T.halo, transparent: true, depthWrite: false, opacity: 0.55 }),
      arch: new THREE.MeshBasicMaterial(),
      sparks: new THREE.PointsMaterial({ map: T.halo, size: 0.35, vertexColors: true, transparent: true, depthWrite: false }),
    };

    this.buildSky();
    this.buildLights();
    level.islands.forEach((island) => this.buildIsland(island));
    level.platforms.forEach((p) => this.buildPlatform(p));
    this.movers = [];
    (level.movers || []).forEach((m) => this.buildMover(m));
    level.checkpoints.forEach((cp) => this.buildCheckpoint(cp));
    level.terminals.forEach((t) => this.buildTerminal(t));
    if (level.celebration) this.buildCelebration(level.celebration);
    this.setTheme(theme);
  }

  World.prototype.buildSky = function () {
    // Gradient sky dome, drawn behind everything
    this.skyUniforms = {
      top: { value: new THREE.Color() },
      horizon: { value: new THREE.Color() },
    };
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(600, 24, 12),
      new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader:
          "varying float vH; void main(){ vH = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader:
          "uniform vec3 top; uniform vec3 horizon; varying float vH; void main(){ float t = smoothstep(-0.15, 0.55, vH); gl_FragColor = vec4(mix(horizon, top, t), 1.0); }",
      })
    );
    sky.renderOrder = -10;
    sky.frustumCulled = false;
    this.sky = sky;
    this.scene.add(sky);

    // Stars (night only)
    const starCount = 700;
    const pos = new Float32Array(starCount * 3);
    let s = 3;
    const rand = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < starCount; i++) {
      const theta = rand() * Math.PI * 2;
      const y = 0.05 + rand() * 0.95;
      const r = Math.sqrt(1 - y * y);
      pos.set([Math.cos(theta) * r * 550, y * 550, Math.sin(theta) * r * 550], i * 3);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 })
    );
    this.stars.frustumCulled = false;
    this.scene.add(this.stars);

    // Sun by day, moon by night: a disc with a soft halo, far away
    this.sunGroup = new THREE.Group();
    this.sunDisc = new THREE.Mesh(new THREE.CircleGeometry(18, 32), new THREE.MeshBasicMaterial({ fog: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.textures.halo, fog: false, transparent: true, depthWrite: false }));
    this.sunHalo.scale.set(150, 150, 1);
    this.sunGroup.add(this.sunHalo, this.sunDisc);
    this.sunGroup.position.set(-180, 170, -420);
    this.sunDisc.lookAt(0, 0, 0);
    this.scene.add(this.sunGroup);
  };

  World.prototype.buildLights = function () {
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
    this.sunLight = new THREE.DirectionalLight(0xffffff, 1);
    this.sunLight.position.set(-0.4, 1, 0.5);
    this.scene.add(this.hemi, this.sunLight);
    this.scene.fog = new THREE.Fog(0xffffff, 60, 260);
  };

  // Glowing outline along all edges of a box
  World.prototype.addEdges = function (mesh, material) {
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), material || this.mats.edge);
    mesh.add(lines);
  };

  World.prototype.addCollider = function (pos, size, type, island) {
    const box = new THREE.Box3(
      new THREE.Vector3(pos[0] - size[0] / 2, pos[1] - size[1] / 2, pos[2] - size[2] / 2),
      new THREE.Vector3(pos[0] + size[0] / 2, pos[1] + size[1] / 2, pos[2] + size[2] / 2)
    );
    box.type = type;
    box.island = island || null;
    this.colliders.push(box);
    return box;
  };

  // Low-poly rock hanging under a floating piece
  World.prototype.addRock = function (pos, size, depth, material, seed) {
    const radius = Math.min(size[0], size[2]) * 0.62;
    const geo = new THREE.ConeGeometry(radius, depth, 7, 2);
    // Nudge the vertices a little for a natural, uneven shape
    const p = geo.attributes.position;
    let s = seed;
    const rand = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) < depth / 2 - 0.01) {
        p.setX(i, p.getX(i) * (0.85 + rand() * 0.3));
        p.setZ(i, p.getZ(i) * (0.85 + rand() * 0.3));
      }
    }
    geo.computeVertexNormals();
    const rock = new THREE.Mesh(geo, material);
    rock.rotation.x = Math.PI; // point down
    rock.scale.set(size[0] / (radius * 2) * 1.2, 1, size[2] / (radius * 2) * 1.2);
    rock.position.set(pos[0], pos[1] - size[1] / 2 - depth / 2 + 0.01, pos[2]);
    this.scene.add(rock);
    return rock;
  };

  World.prototype.buildIsland = function (island) {
    const { pos, size } = island;
    if (!island.open) {
      // Distant, unreachable silhouette: dark shapes with faint outlines, no collision
      const top = new THREE.Mesh(boxGeometry(size[0], size[1], size[2]), this.mats.silhouette);
      top.position.set(pos[0], pos[1], pos[2]);
      this.addEdges(top, this.mats.silhouetteEdge);
      this.scene.add(top);
      this.addRock(pos, size, size[0] * 0.9, this.mats.silhouette, island.stage * 17);
      // A dark pylon so the shape reads as a place, not a rock
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, 6, 6), this.mats.silhouette);
      pylon.position.set(pos[0], pos[1] + size[1] / 2 + 3, pos[2]);
      this.scene.add(pylon);
      return;
    }
    const mesh = new THREE.Mesh(boxGeometry(size[0], size[1], size[2]), [
      this.mats.side, this.mats.side, this.mats.top, this.mats.side, this.mats.side, this.mats.side,
    ]);
    mesh.position.set(pos[0], pos[1], pos[2]);
    this.addEdges(mesh);
    this.scene.add(mesh);
    this.addRock(pos, size, size[0] * 0.75, this.mats.rock, island.stage * 13);
    this.addCollider(pos, size, "island", island);
  };

  World.prototype.buildPlatform = function (p) {
    const { pos, size, type } = p;
    let material;
    if (type === "low") material = this.mats.low;
    else if (type === "lowbeam") material = this.mats.beam;
    else if (type === "wall") material = this.mats.wall;
    else material = [this.mats.side, this.mats.side, this.mats.top, this.mats.side, this.mats.side, this.mats.side];

    const mesh = new THREE.Mesh(boxGeometry(size[0], size[1], size[2]), material);
    mesh.position.set(pos[0], pos[1], pos[2]);
    this.addEdges(mesh);
    this.scene.add(mesh);

    if (type === "normal" || type === "ledge") {
      this.addRock(pos, size, Math.max(1.5, Math.min(size[0], size[2]) * 0.9), this.mats.rock, Math.round(pos[2] * 7 + 500));
    }
    this.addCollider(pos, size, type);
  };

  // A moving platform: a mesh, a faint dashed rail along its path and a collider that moves with it
  World.prototype.buildMover = function (m) {
    const start = new THREE.Vector3(m.pos[0], m.pos[1], m.pos[2]);
    const end = new THREE.Vector3(m.to[0], m.to[1], m.to[2]);
    const mesh = new THREE.Mesh(boxGeometry(m.size[0], m.size[1], m.size[2]), this.mats.mover);
    mesh.position.copy(start);
    this.addEdges(mesh);
    this.scene.add(mesh);

    const railY = start.y - m.size[1] / 2 - 0.05;
    const railGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(start.x, railY, start.z), new THREE.Vector3(end.x, railY, end.z),
    ]);
    const rail = new THREE.Line(railGeo, this.mats.rail);
    rail.computeLineDistances();
    this.scene.add(rail);

    const box = this.addCollider(m.pos, m.size, "mover");
    const mover = {
      id: m.id, start, end, size: m.size, mesh, box,
      length: start.distanceTo(end), speed: m.speed,
      t: 0, pos: start.clone(), delta: new THREE.Vector3(), vel: new THREE.Vector3(),
    };
    box.mover = mover;
    this.movers.push(mover);
  };

  // Where a mover is at time t: back and forth, easing at both ends
  World.prototype.moverPosition = function (m, t, out) {
    const phase = (t * Math.PI * m.speed) / Math.max(0.01, m.length); // average speed = m.speed
    const s = 0.5 - 0.5 * Math.cos(phase);
    return out.lerpVectors(m.start, m.end, s);
  };

  // Move the platforms; delta and vel are used to carry Bit (always runs, also with reduced motion)
  World.prototype.updateMovers = function (dt) {
    const next = new THREE.Vector3();
    this.movers.forEach((m) => {
      m.t += dt;
      this.moverPosition(m, m.t, next);
      m.delta.subVectors(next, m.pos);
      m.vel.copy(m.delta).divideScalar(Math.max(dt, 1e-4));
      m.pos.copy(next);
      m.mesh.position.copy(next);
      const hx = m.size[0] / 2, hy = m.size[1] / 2, hz = m.size[2] / 2;
      m.box.min.set(next.x - hx, next.y - hy, next.z - hz);
      m.box.max.set(next.x + hx, next.y + hy, next.z + hz);
    });
  };

  World.prototype.buildCheckpoint = function (cp) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1, 0.1, 20), this.mats.pad.clone());
    pad.position.set(cp.pos[0], cp.pos[1] + 0.05, cp.pos[2]);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.04, 6, 32), pad.material);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.06;
    pad.add(ring);
    this.scene.add(pad);
    this.checkpointMeshes[cp.id] = pad;
  };

  World.prototype.buildTerminal = function (t) {
    const island = this.level.islands.find((i) => i.id === t.island);
    const group = new THREE.Group();
    group.position.set(t.pos[0], t.pos[1], t.pos[2]);
    group.rotation.y = t.yaw;

    // Kiosk: a base, a post and a tilted screen, all low-poly
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.25, 6), this.mats.kiosk);
    base.position.y = 0.125;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.1, 6), this.mats.kiosk);
    post.position.y = 0.75;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 0.12), this.mats.kiosk);
    frame.position.set(0, 1.45, 0);
    frame.rotation.x = -0.35;
    const screenMat = new THREE.MeshBasicMaterial({ map: screenTexture(t.stage, island ? island.name : "") });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.7), screenMat);
    screen.position.set(0, 0, 0.065);
    frame.add(screen);
    this.addEdges(frame);

    // Halo and a floating ring above the screen
    const halo = new THREE.Sprite(this.mats.halo);
    halo.scale.set(3, 3, 1);
    halo.position.set(0, 1.5, -0.1);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 6, 24), this.mats.ring);
    ring.position.set(0, 2.35, 0);

    group.add(base, post, frame, halo, ring);
    this.scene.add(group);
    this.terminalMeshes.push({ data: t, group, ring, screenMat });

    // Bit cannot walk through the kiosk
    this.addCollider([t.pos[0], t.pos[1] + 0.9, t.pos[2]], [0.9, 1.8, 0.9], "terminal");
  };

  // The finish arch: a glowing half ring on two posts, and a few lights that
  // float up around it (not built with reduced motion)
  World.prototype.buildCelebration = function (c) {
    const group = new THREE.Group();
    group.position.set(c.pos[0], c.pos[1], c.pos[2]);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(c.radius, 0.14, 6, 28, Math.PI), this.mats.arch);
    arch.rotation.y = Math.PI / 2; // across the path, which runs along x
    arch.position.y = 0.6;
    group.add(arch);
    [-1, 1].forEach((side) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.6, 6), this.mats.kiosk);
      post.position.set(0, 0.3, side * c.radius);
      group.add(post);
      this.addCollider([c.pos[0], c.pos[1] + 0.3, c.pos[2] + side * c.radius], [0.5, 0.6, 0.5], "post");
    });
    const halo = new THREE.Sprite(this.mats.halo);
    halo.scale.set(4, 4, 1);
    halo.position.y = c.radius + 0.6;
    group.add(halo);
    this.scene.add(group);
    this.celebration = { group, sparks: null };
    if (this.reduceMotion || !c.particles) return;

    // Each light rises slowly from the ground to "height", then starts again
    const n = c.particles;
    const height = c.radius + 2.5;
    const pos = new Float32Array(n * 3);
    const colors = new Float32Array(n * 3);
    const seeds = [];
    let s = 11;
    const rand = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < n; i++) {
      seeds.push({
        x: (rand() - 0.5) * 7, z: (rand() - 0.5) * (c.radius * 2 + 3),
        phase: rand() * height, speed: 0.35 + rand() * 0.4, sway: rand() * Math.PI * 2,
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const sparks = new THREE.Points(geo, this.mats.sparks);
    sparks.frustumCulled = false;
    group.add(sparks);
    this.celebration.sparks = { points: sparks, seeds, height };
    this.updateCelebration();
  };

  World.prototype.updateCelebration = function () {
    const sp = this.celebration && this.celebration.sparks;
    if (!sp) return;
    const attr = sp.points.geometry.attributes.position;
    sp.seeds.forEach((p, i) => {
      const y = (p.phase + this.time * p.speed) % sp.height;
      attr.setXYZ(i, p.x + Math.sin(this.time * 0.8 + p.sway) * 0.3, y, p.z + Math.cos(this.time * 0.7 + p.sway) * 0.3);
    });
    attr.needsUpdate = true;
  };

  World.prototype.setTheme = function (theme) {
    const P = PALETTES[theme] || PALETTES.light;
    this.palette = P;
    this.skyUniforms.top.value.setHex(P.skyTop);
    this.skyUniforms.horizon.value.setHex(P.skyHorizon);
    this.scene.fog.color.setHex(P.fog);
    this.scene.fog.near = P.fogNear;
    this.scene.fog.far = P.fogFar;
    this.stars.visible = P.stars;

    this.hemi.color.setHex(P.hemiSky);
    this.hemi.groundColor.setHex(P.hemiGround);
    this.hemi.intensity = P.hemiIntensity;
    this.sunLight.color.setHex(P.sun);
    this.sunLight.intensity = P.sunIntensity;

    // Sun by day, small pale moon by night
    if (P.stars) {
      this.sunDisc.material.color.setHex(0xdbe7ff);
      this.sunDisc.scale.setScalar(0.55);
      this.sunHalo.material.color.setHex(0x6b8cff);
      this.sunHalo.material.opacity = 0.35;
      this.sunHalo.scale.set(90, 90, 1);
    } else {
      this.sunDisc.material.color.setHex(0xfff4d6);
      this.sunDisc.scale.setScalar(1);
      this.sunHalo.material.color.setHex(0xffc98a);
      this.sunHalo.material.opacity = 0.8;
      this.sunHalo.scale.set(150, 150, 1);
    }

    const M = this.mats;
    M.top.color.setHex(P.top);
    M.side.color.setHex(P.side);
    M.wall.color.setHex(P.wall);
    // Traces glow at night and are a soft tint by day
    const traceColor = new THREE.Color(P.trace).multiplyScalar(P.traceGlow);
    M.top.emissive.copy(traceColor);
    M.side.emissive.copy(traceColor).multiplyScalar(0.6);
    M.wall.emissive.copy(traceColor).multiplyScalar(0.6);
    M.low.color.setHex(P.low);
    M.low.emissive.setHex(P.stars ? P.low : 0x000000).multiplyScalar(P.stars ? 0.35 : 0);
    M.beam.color.setHex(P.beam);
    M.beam.emissive.setHex(P.stars ? P.beam : 0x000000).multiplyScalar(P.stars ? 0.35 : 0);
    M.rock.color.setHex(P.rock);
    M.edge.color.setHex(P.edge);
    M.edge.opacity = P.stars ? 0.95 : 0.55;
    M.silhouette.color.setHex(P.silhouette);
    M.silhouetteEdge.color.setHex(P.edge);
    M.kiosk.color.setHex(P.trim);
    M.halo.color.setHex(P.screen);
    M.ring.color.setHex(P.stars ? P.screen : P.pad);
    M.mover.color.setHex(P.mover);
    M.mover.emissive.setHex(P.stars ? P.edge : 0x000000).multiplyScalar(P.stars ? 0.25 : 0);
    M.rail.color.setHex(P.edge);
    M.halo.opacity = P.stars ? 0.6 : 0.3;
    this.terminalMeshes.forEach((t) => t.screenMat.color.setHex(P.screen));
    M.arch.color.setHex(P.stars ? P.screen : P.pad);
    // Floating lights in the two accent colors of the theme
    const sparks = this.celebration && this.celebration.sparks;
    if (sparks) {
      const colors = sparks.points.geometry.attributes.color;
      const a = new THREE.Color(P.stars ? P.screen : P.trace);
      const b = new THREE.Color(P.pad);
      for (let i = 0; i < colors.count; i++) colors.setXYZ(i, ...(i % 2 ? b : a).toArray());
      colors.needsUpdate = true;
      M.sparks.opacity = P.stars ? 0.9 : 0.8;
    }
    this.refreshCheckpoints(this.activeCheckpoint);
  };

  // Show which checkpoint pad is the current respawn point
  World.prototype.refreshCheckpoints = function (activeId) {
    this.activeCheckpoint = activeId;
    const P = this.palette;
    Object.keys(this.checkpointMeshes).forEach((id) => {
      const pad = this.checkpointMeshes[id];
      pad.material.color.setHex(id === activeId ? P.padActive : P.pad);
      pad.material.opacity = id === activeId ? 1 : 0.75;
    });
  };

  // Small idle animations (off with reduced motion)
  World.prototype.update = function (dt) {
    this.time += dt;
    if (this.reduceMotion) return;
    this.updateCelebration();
    this.terminalMeshes.forEach((t, i) => {
      t.ring.position.y = 2.35 + Math.sin(this.time * 2 + i) * 0.08;
      t.ring.rotation.y += dt * 1.2;
    });
  };

  RG.World = World;
})();

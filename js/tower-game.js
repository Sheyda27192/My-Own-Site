/* ==========================================================================
   Resume Tower: a 3D game at the bottom of the About page.

   Story, one Space press (or tap) per step:
     0. (on Start) a girl with glasses and a suitcase turns round and waves
     1. she walks across a sunny plaza to a modern glass hotel named
        "Sheyda's Resume"; the doorman greets her
     2. she goes inside; the receptionist, the guests and the bellboy turn to
        her, wave and say hello
     3. she checks in at the reception and gets her room key
     4. the bellboy takes her suitcase and puts it on the luggage cart
     5. she walks to the elevator      6. gets in and turns to the button panel
        (each floor = one resume section)
     7. every press rides one floor up, the doors open and the floor's name
        and content appear; on the top floor fireworks start over the roof.

   Uses Three.js r128 (loaded from a CDN in about.html). Section content comes
   from SITE (components.js), RESUME (resume-data.js) and PROJECTS (projects.js).
   Everything is wrapped in a function so nothing leaks into the global scope.
   ========================================================================== */

(function () {
  "use strict";

  /* ---- Settings: edit these ---- */
  const SIGN_TEXT = "Sheyda's Resume";

  // Floor 1 is the lobby; floors 2+ are the resume sections
  const FLOORS = [
    { floor: 1, id: "lobby", name: "Lobby", color: "#c9a96e" },
    { floor: 2, id: "whoami", name: "Who am I", color: "#ff7a59" },
    { floor: 3, id: "skills", name: "Skills", color: "#3fa34d" },
    { floor: 4, id: "hobbies", name: "Hobbies", color: "#f0883e" },
    { floor: 5, id: "languages", name: "Languages", color: "#1f9e9e" },
    { floor: 6, id: "experience", name: "Activities", color: "#2f6fdf" },
    { floor: 7, id: "projects", name: "Projects", color: "#8e5bd8" },
    { floor: 8, id: "certs", name: "Certifications", color: "#e0a100" },
    { floor: 9, id: "contact", name: "Contact", color: "#e0487a" },
  ];
  const TOP_FLOOR = FLOORS.length;
  const ROOM_NUMBER = `${TOP_FLOOR}01`; // written on her room key

  const root = document.getElementById("tower-game");
  if (!root) return;

  const ui = {
    start: root.querySelector(".tower-start"),
    startBtn: root.querySelector(".tower-start-btn"),
    hud: root.querySelector(".tower-hud"),
    prompt: root.querySelector(".tower-prompt"),
    card: root.querySelector(".tower-card"),
    fade: root.querySelector(".tower-fade"),
    restart: root.querySelector(".tower-restart"),
  };

  /* ---- Can we run at all? ---- */
  function showUnsupported() {
    root.classList.add("tower-unsupported");
    ui.start.replaceChildren();
    const msg = document.createElement("p");
    msg.textContent =
      "The 3D game could not start: it needs WebGL and an internet connection to load. " +
      "You can still read my resume in the sections below.";
    ui.start.append(msg);
  }

  if (typeof THREE === "undefined") {
    showUnsupported();
    return;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch (err) {
    showUnsupported();
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = "tower-canvas";
  root.prepend(renderer.domElement);

  // Speech bubbles are HTML, positioned over the 3D people every frame
  const bubbleLayer = document.createElement("div");
  bubbleLayer.className = "tower-bubbles";
  bubbleLayer.setAttribute("aria-live", "polite");
  renderer.domElement.after(bubbleLayer);

  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.05, 1200);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isTouch = window.matchMedia("(pointer: coarse)").matches;

  /* ======================================================================
     Small helpers
     ====================================================================== */

  // Colors are written as normal hex; convert to linear for correct lighting
  const C = (hex) => new THREE.Color(hex).convertSRGBToLinear();

  function std(color, extra = {}) {
    const opts = Object.assign({ color: C(color), roughness: 0.8, metalness: 0 }, extra);
    if (typeof opts.emissive === "string") opts.emissive = C(opts.emissive);
    return new THREE.MeshStandardMaterial(opts);
  }

  // Unlit material: signs, screens, lamps (shown exactly in the given color)
  function basic(color, extra = {}) {
    return new THREE.MeshBasicMaterial(Object.assign({ color: C(color), toneMapped: false }, extra));
  }

  function addBox(parent, w, h, d, material, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function addPlane(parent, w, h, material, x, y, z, rotX = 0, rotY = 0) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rotX, rotY, 0);
    parent.add(mesh);
    return mesh;
  }

  function addCyl(parent, rTop, rBottom, h, material, x, y, z, segments = 16) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  // Box with soft, rounded edges (furniture, suitcases); r = corner radius
  function roundedBoxGeometry(w, h, d, r) {
    const x = w / 2 - r;
    const y = h / 2 - r;
    const c = Math.min(r * 0.6, x, y);
    const shape = new THREE.Shape();
    shape.moveTo(-x + c, -y);
    shape.lineTo(x - c, -y);
    shape.quadraticCurveTo(x, -y, x, -y + c);
    shape.lineTo(x, y - c);
    shape.quadraticCurveTo(x, y, x - c, y);
    shape.lineTo(-x + c, y);
    shape.quadraticCurveTo(-x, y, -x, y - c);
    shape.lineTo(-x, -y + c);
    shape.quadraticCurveTo(-x, -y, -x + c, -y);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 4, curveSegments: 4,
    });
    geo.center();
    return geo;
  }

  function addRounded(parent, w, h, d, r, material, x, y, z) {
    const mesh = new THREE.Mesh(roundedBoxGeometry(w, h, d, r), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function shadows(object, cast = true, receive = false) {
    object.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = cast;
        o.receiveShadow = receive;
      }
    });
    return object;
  }

  function makeCanvas(w, h) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const texture = new THREE.CanvasTexture(canvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return { canvas, ctx: canvas.getContext("2d"), texture };
  }

  // A tiling texture drawn on a canvas
  function pattern(size, draw, repeatX = 1, repeatY = 1) {
    const { ctx, texture } = makeCanvas(size, size);
    draw(ctx, size);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.needsUpdate = true;
    return texture;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // Shrinks the font until the text fits in maxWidth
  function fitFont(ctx, text, weight, startSize, maxWidth) {
    let size = startSize;
    do {
      ctx.font = `${weight} ${size}px system-ui, "Segoe UI", Roboto, sans-serif`;
      size -= 4;
    } while (ctx.measureText(text).width > maxWidth && size > 12);
  }

  function shortestAngle(from, to) {
    let diff = (to - from) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  // Seeded random numbers, so the scenery looks the same on every visit
  function seeded(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rand = seeded(1101);
  const pick = (list) => list[Math.floor(rand() * list.length)];

  /* ---- Textures ---- */
  function drawNoise(ctx, s, count, colors, maxSize = 2) {
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * maxSize, 1 + Math.random() * maxSize);
    }
  }

  function drawGrass(ctx, s) {
    ctx.fillStyle = "#5a983c";
    ctx.fillRect(0, 0, s, s);
    const shades = ["#6aa848", "#4c8a33", "#77b955", "#538f37", "#629f42"];
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 9000; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      ctx.strokeStyle = shades[i % shades.length];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 3, y - 3 - Math.random() * 6);
      ctx.stroke();
    }
  }

  function drawPaving(ctx, s) {
    const n = 4;
    const t = s / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const v = 200 + Math.floor(Math.random() * 22);
        ctx.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
        ctx.fillRect(i * t, j * t, t, t);
      }
    }
    drawNoise(ctx, s, 2500, ["rgba(0,0,0,0.06)", "rgba(255,255,255,0.08)"]);
    ctx.strokeStyle = "rgba(110,104,95,0.7)";
    ctx.lineWidth = 2;
    for (let i = 0; i <= n; i++) {
      ctx.beginPath();
      ctx.moveTo(i * t, 0);
      ctx.lineTo(i * t, s);
      ctx.moveTo(0, i * t);
      ctx.lineTo(s, i * t);
      ctx.stroke();
    }
  }

  function drawMarble(ctx, s) {
    ctx.fillStyle = "#efe9df";
    ctx.fillRect(0, 0, s, s);
    [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([i, j]) => {
      ctx.fillStyle = `rgba(${Math.random() < 0.5 ? "255,250,240" : "220,210,195"},0.35)`;
      ctx.fillRect(i * s / 2, j * s / 2, s / 2, s / 2);
    });
    for (let i = 0; i < 16; i++) {
      ctx.strokeStyle = `rgba(140,128,115,${0.1 + Math.random() * 0.22})`;
      ctx.lineWidth = 0.5 + Math.random() * 2;
      ctx.beginPath();
      let x = Math.random() * s;
      let y = 0;
      ctx.moveTo(x, y);
      for (let k = 0; k < 8; k++) {
        x += (Math.random() - 0.5) * s * 0.18;
        y += s / 8;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(170,158,140,0.8)";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, s / 2, s / 2);
    ctx.strokeRect(s / 2, s / 2, s / 2, s / 2);
    ctx.strokeRect(s / 2, 0, s / 2, s / 2);
    ctx.strokeRect(0, s / 2, s / 2, s / 2);
  }

  function drawWood(ctx, s) {
    const planks = 6;
    const w = s / planks;
    for (let i = 0; i < planks; i++) {
      const l = 30 + Math.random() * 10;
      ctx.fillStyle = `hsl(28, 45%, ${l}%)`;
      ctx.fillRect(i * w, 0, w, s);
      for (let g = 0; g < 14; g++) {
        ctx.strokeStyle = `hsla(25, 50%, ${l - 10}%, 0.35)`;
        ctx.lineWidth = 0.6 + Math.random();
        ctx.beginPath();
        const x = i * w + Math.random() * w;
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + 4, s * 0.3, x - 4, s * 0.6, x + 2, s);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(i * w, 0, 2, s);
    }
  }

  function drawCarpet(ctx, s) {
    ctx.fillStyle = "#c4c4c4";
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = "#9c9c9c";
    ctx.lineWidth = 6;
    const n = 4;
    const t = s / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const cx = i * t + t / 2;
        const cy = j * t + t / 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - t / 2.6);
        ctx.lineTo(cx + t / 2.6, cy);
        ctx.lineTo(cx, cy + t / 2.6);
        ctx.lineTo(cx - t / 2.6, cy);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = "#e6e6e6";
        ctx.fillRect(cx - 3, cy - 3, 6, 6);
      }
    }
    drawNoise(ctx, s, 3000, ["rgba(0,0,0,0.07)", "rgba(255,255,255,0.07)"]);
  }

  function drawBark(ctx, s) {
    ctx.fillStyle = "#8d7a68";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 170; i++) {
      ctx.strokeStyle = pick(["rgba(50,36,26,0.5)", "rgba(190,170,150,0.35)", "rgba(80,60,45,0.5)"]);
      ctx.lineWidth = 1 + rand() * 2;
      const x = rand() * s;
      const y = rand() * s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 6, y + 10 + rand() * 30);
      ctx.stroke();
    }
  }

  function drawAsphalt(ctx, s) {
    ctx.fillStyle = "#3b3d41";
    ctx.fillRect(0, 0, s, s);
    drawNoise(ctx, s, 5000, ["#45474c", "#323438", "#505257"]);
  }

  function drawWallpaper(ctx, s) {
    ctx.fillStyle = "#f4f1ec";
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = "#e9e4da";
    for (let x = 0; x < s; x += 64) ctx.fillRect(x, 0, 32, s);
    drawNoise(ctx, s, 2600, ["rgba(0,0,0,0.03)", "rgba(255,255,255,0.12)"]);
  }

  function drawWindows(ctx, s) {
    ctx.fillStyle = "#8f9aa6";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = Math.random() < 0.3 ? "#5d6b7b" : "#c8d6e4";
        ctx.fillRect(i * 16 + 3, j * 16 + 4, 10, 9);
      }
    }
  }

  // Soft round dot, used for the sun glow and firework sparks
  const glowTexture = (() => {
    const { canvas, ctx, texture } = makeCanvas(128, 128);
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,0.8)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    texture.needsUpdate = true;
    return texture;
  })();

  // Soft dark patch under furniture, where little light reaches the floor
  function contactShadow(parent, x, z, w, d, opacity = 0.5) {
    const mat = new THREE.MeshBasicMaterial({ map: glowTexture, color: 0x000000, transparent: true, opacity, depthWrite: false });
    const mesh = addPlane(parent, w, d, mat, x, 0.011, z, -Math.PI / 2);
    mesh.userData.noShadow = true;
    return mesh;
  }

  /* ---- Leaves: thousands of small leaf cards drawn in one call ---- */
  const leafTexture = (() => {
    const { ctx, texture } = makeCanvas(128, 128);
    for (let i = 0; i < 34; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * 46;
      const light = 165 + Math.floor(rand() * 90);
      ctx.save();
      ctx.translate(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
      ctx.rotate(rand() * Math.PI * 2);
      ctx.fillStyle = `rgb(${light},${light},${light})`;
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.quadraticCurveTo(0, -9, 13, 0);
      ctx.quadraticCurveTo(0, 9, -13, 0);
      ctx.fill();
      ctx.strokeStyle = "rgba(90,90,90,0.5)";
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(12, 0);
      ctx.stroke();
      ctx.restore();
    }
    texture.needsUpdate = true;
    return texture;
  })();
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTexture, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75 });
  const LEAF_AMOUNT = isTouch ? 0.45 : 1; // fewer (but larger) leaves on phones

  // Adds leaf cards on the surface of an ellipsoid; "matrix" moves them with their tree
  function addLeaves(list, center, radius, count, size, color, matrix) {
    const base = C(color);
    for (let i = 0; i < count * LEAF_AMOUNT; i++) {
      const y = rand() * 2 - 1;
      const a = rand() * Math.PI * 2;
      const s = Math.sqrt(1 - y * y);
      const dir = V(Math.cos(a) * s, y, Math.sin(a) * s);
      const position = dir.clone().multiply(radius).multiplyScalar(0.82 + rand() * 0.3).add(center);
      if (matrix) position.applyMatrix4(matrix);
      dir.add(V(rand() - 0.5, rand() - 0.2, rand() - 0.5).multiplyScalar(1.1));
      // lower leaves are darker, as if shaded by the ones above
      const shade = (0.72 + 0.3 * y) * (0.8 + rand() * 0.4);
      list.push({
        position, dir,
        size: (size * (0.75 + rand() * 0.5)) / Math.sqrt(LEAF_AMOUNT),
        color: base.clone().multiplyScalar(shade),
      });
    }
  }

  function buildLeaves(list, parent) {
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), leafMat, list.length);
    const dummy = new THREE.Object3D();
    list.forEach((leaf, i) => {
      dummy.position.copy(leaf.position);
      dummy.lookAt(leaf.position.clone().add(leaf.dir));
      dummy.rotateZ(rand() * Math.PI * 2);
      dummy.scale.setScalar(leaf.size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, leaf.color);
    });
    mesh.frustumCulled = false;
    mesh.userData.noShadow = true;
    parent.add(mesh);
  }

  /* ======================================================================
     Animation: tweens (promise-based) so each story step reads top to bottom
     ====================================================================== */
  const tweens = [];
  const easeInOut = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
  const linear = (p) => p;

  function tween(duration, update, ease = easeInOut) {
    return new Promise((resolve) => {
      tweens.push({ time: 0, duration: Math.max(duration, 0.001), update, ease, resolve });
    });
  }
  const wait = (seconds) => tween(seconds, null);

  function updateTweens(dt) {
    tweens.slice().forEach((tw) => {
      tw.time += dt;
      const p = Math.min(tw.time / tw.duration, 1);
      if (tw.update) tw.update(tw.ease(p), p);
      if (p >= 1) {
        const index = tweens.indexOf(tw);
        if (index >= 0) tweens.splice(index, 1);
        tw.resolve();
      }
    });
  }

  /* ======================================================================
     People (the girl, hotel staff, guests, passers-by)
     ====================================================================== */
  const people = [];
  const blobMat = new THREE.MeshBasicMaterial({ map: glowTexture, color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false });
  const blobGeo = new THREE.CircleGeometry(0.5, 24);

  function makePerson(o) {
    o = Object.assign(
      {
        skin: "#f1c7a1", hair: "#3b2418", hairStyle: "short", top: "#3d6fb6", bottom: "#2f3440",
        outfit: "pants", shoes: "#232326", sleeves: "short", scale: 1, female: false, hat: null, bow: null, glasses: null,
      },
      o
    );
    const group = new THREE.Group(); // position + facing
    const rig = new THREE.Group(); // body (bobs while walking, lowers when seated)
    group.add(rig);

    const skin = std(o.skin, { roughness: 0.65 });
    const top = std(o.top, { roughness: 0.85 });
    const bottom = std(o.bottom, { roughness: 0.9 });
    const hair = std(o.hair, { roughness: 0.55 });
    const shoe = std(o.shoes, { roughness: 0.45 });
    const dark = std("#1b1b1f", { roughness: 0.4 });
    const dress = o.outfit === "dress";
    const legMat = dress ? skin : bottom;

    function leg(x) {
      const hip = new THREE.Group();
      hip.position.set(x, 0.82, 0);
      addCyl(hip, 0.075, 0.064, 0.42, legMat, 0, -0.21, 0, 10);
      const knee = new THREE.Group();
      knee.position.y = -0.42;
      hip.add(knee);
      addCyl(knee, 0.062, 0.05, 0.38, legMat, 0, -0.19, 0, 10);
      addBox(knee, 0.11, 0.08, 0.25, shoe, 0, -0.38, 0.045);
      rig.add(hip);
      return { hip, knee };
    }
    const legL = leg(0.09);
    const legR = leg(-0.09);

    if (dress) {
      addCyl(rig, 0.16, 0.37, 0.52, top, 0, 0.81, 0, 24); // skirt
      addCyl(rig, 0.14, 0.165, 0.37, top, 0, 1.25, 0, 18); // bodice
      addCyl(rig, 0.168, 0.168, 0.045, std("#ffffff"), 0, 1.075, 0, 20); // belt
    } else {
      addCyl(rig, 0.165, 0.17, 0.2, bottom, 0, 0.9, 0, 16); // hips
      addCyl(rig, o.female ? 0.15 : 0.175, 0.155, 0.44, top, 0, 1.2, 0, 16); // torso
    }

    function arm(x, side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(x, 1.39, 0);
      shoulder.rotation.z = side * 0.12;
      const upperMat = o.sleeves === "long" ? top : skin;
      addCyl(shoulder, 0.048, 0.042, 0.3, upperMat, 0, -0.15, 0, 10);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), top);
      cap.position.y = -0.03;
      shoulder.add(cap);
      const elbow = new THREE.Group();
      elbow.position.y = -0.3;
      elbow.rotation.x = -0.15;
      shoulder.add(elbow);
      addCyl(elbow, 0.04, 0.034, 0.26, o.sleeves === "long" ? top : skin, 0, -0.13, 0, 10);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.043, 10, 8), skin);
      hand.position.y = -0.29;
      hand.scale.set(0.8, 1.1, 1);
      elbow.add(hand);
      rig.add(shoulder);
      return { shoulder, elbow, side };
    }
    const armL = arm(o.female || dress ? 0.205 : 0.225, 1);
    const armR = arm(o.female || dress ? -0.205 : -0.225, -1);

    addCyl(rig, 0.05, 0.055, 0.1, skin, 0, 1.47, 0, 10); // neck

    // Head (its own pivot so seated people can turn only the head)
    const head = new THREE.Group();
    head.position.y = 1.6;
    rig.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.12, 22, 18), skin);
    skull.scale.set(0.93, 1.08, 1);
    head.add(skull);
    [0.115, -0.115].forEach((x) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), skin);
      ear.position.set(x, -0.005, 0);
      head.add(ear);
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), skin);
    nose.position.set(0, -0.015, 0.118);
    head.add(nose);
    [0.04, -0.04].forEach((x) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), dark);
      eye.position.set(x, 0.015, 0.104);
      head.add(eye);
      const brow = addBox(head, 0.04, 0.008, 0.01, hair, x, 0.045, 0.108);
      brow.rotation.z = x > 0 ? -0.1 : 0.1;
    });
    addBox(head, 0.04, 0.009, 0.01, std(o.female || dress ? "#c0505f" : "#a0605a"), 0, -0.055, 0.108);

    // Hair styles
    const capGeo = new THREE.SphereGeometry(0.13, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.45);
    const hairCap = new THREE.Mesh(capGeo, hair);
    hairCap.position.set(0, 0.01, -0.005);
    hairCap.scale.set(0.95, 1.08, 1.02);
    head.add(hairCap);
    // back of the head (phi 1.1π..1.9π faces -z)
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 12, Math.PI * 1.1, Math.PI * 0.8), hair);
    back.position.set(0, -0.005, -0.01);
    back.scale.set(0.97, 1.05, 1.02);
    head.add(back);
    if (o.hairStyle === "long") {
      const long = addCyl(head, 0.12, 0.16, 0.5, hair, 0, -0.18, -0.06, 18);
      long.scale.z = 0.6;
    } else if (o.hairStyle === "bun") {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), hair);
      bun.position.set(0, 0.08, -0.11);
      head.add(bun);
    }
    if (o.bow) {
      const bow = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), std(o.bow));
      bow.position.set(0, 0.11, -0.1);
      bow.scale.set(1.8, 0.8, 0.8);
      head.add(bow);
    }
    if (o.hat) {
      const hatMat = std(o.hat, { roughness: 0.6 });
      addCyl(head, 0.1, 0.108, 0.09, hatMat, 0, 0.13, 0, 18);
      addCyl(head, 0.13, 0.13, 0.015, hatMat, 0, 0.09, 0.02, 18);
      addCyl(head, 0.102, 0.102, 0.02, std("#d4af37", { metalness: 0.9, roughness: 0.3 }), 0, 0.1, 0, 18);
    }
    if (o.glasses) {
      const frame = std(o.glasses, { roughness: 0.3, metalness: 0.3 });
      const lens = std("#dfeffa", { transparent: true, opacity: 0.22, roughness: 0.05 });
      [1, -1].forEach((side) => {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.0052, 8, 28), frame);
        rim.position.set(side * 0.044, 0.014, 0.124);
        const glass = new THREE.Mesh(new THREE.CircleGeometry(0.032, 24), lens);
        glass.position.copy(rim.position);
        const temple = addBox(head, 0.006, 0.008, 0.135, frame, side * 0.098, 0.02, 0.06); // arm to the ear
        temple.rotation.y = side * -0.28;
        head.add(rim, glass);
      });
      addBox(head, 0.024, 0.007, 0.007, frame, 0, 0.02, 0.128); // bridge
    }
    if (o.collar) addBox(rig, 0.12, 0.06, 0.04, std("#ffffff"), 0, 1.41, 0.13);

    shadows(group);
    const blob = new THREE.Mesh(blobGeo, blobMat);
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.012;
    blob.castShadow = false;
    group.add(blob);
    group.scale.setScalar(o.scale);

    const person = {
      group, rig, head, legL, legR, armL, armR, blob,
      scale: o.scale, walking: false, phase: rand() * 6, idle: rand() * 6, targetRot: 0,
      wave: 0, watch: false, headOnly: false, seated: false, scene: null,
      carry: null, carryAngle: dress ? 0.5 : 0.32, // suitcase in the left hand, held clear of the skirt or leg
      reach: false, typing: false,
    };
    people.push(person);
    return person;
  }

  function place(person, scene, x, z, rotation, blob = true) {
    scene.add(person.group);
    person.scene = scene;
    person.group.position.set(x, 0, z);
    person.group.rotation.y = rotation;
    person.targetRot = rotation;
    person.blob.visible = blob;
    return person;
  }

  function updatePerson(p, dt, t) {
    const g = p.group;
    if (p.watch && girl.scene === p.scene && p !== girl) {
      const angle = Math.atan2(girl.group.position.x - g.position.x, girl.group.position.z - g.position.z);
      if (p.headOnly) {
        const local = Math.max(-1.1, Math.min(1.1, shortestAngle(g.rotation.y, angle)));
        p.head.rotation.y += (local - p.head.rotation.y) * Math.min(1, dt * 5);
      } else {
        p.targetRot = angle;
      }
    } else {
      p.head.rotation.y += (0 - p.head.rotation.y) * Math.min(1, dt * 5);
    }
    g.rotation.y += shortestAngle(g.rotation.y, p.targetRot) * Math.min(1, dt * 6);

    if (p.walking) p.phase += dt * 8.5;
    const swing = p.walking ? Math.sin(p.phase) : 0;
    const k = Math.min(1, dt * 10);
    const ease = (obj, prop, target) => {
      obj[prop] += (target - obj[prop]) * k;
    };

    if (p.seated) {
      ease(p.legL.hip.rotation, "x", -1.5);
      ease(p.legR.hip.rotation, "x", -1.5);
      ease(p.legL.knee.rotation, "x", 1.5);
      ease(p.legR.knee.rotation, "x", 1.5);
    } else {
      ease(p.legL.hip.rotation, "x", swing * 0.5);
      ease(p.legR.hip.rotation, "x", -swing * 0.5);
      ease(p.legL.knee.rotation, "x", p.walking ? Math.max(0, -Math.cos(p.phase)) * 0.7 : 0);
      ease(p.legR.knee.rotation, "x", p.walking ? Math.max(0, Math.cos(p.phase)) * 0.7 : 0);
    }

    // Left arm: swings while walking, rests on the lap when seated
    // or hangs straight with a suitcase
    const typing = p.typing ? Math.sin(t * 17) * 0.06 : 0;
    if (p.typing) {
      ease(p.armL.shoulder.rotation, "x", -0.75 + typing);
      ease(p.armL.shoulder.rotation, "z", 0);
      ease(p.armL.elbow.rotation, "x", -0.85 - typing);
    } else {
      ease(p.armL.shoulder.rotation, "x", p.seated ? -0.5 : -swing * (p.carry ? 0.06 : 0.4));
      ease(p.armL.shoulder.rotation, "z", p.carry ? p.carryAngle : 0.12);
      ease(p.armL.elbow.rotation, "x", p.seated ? -0.7 : p.carry ? 0 : -0.15);
    }
    if (p.carry) {
      // keep the suitcase upright, whatever the arm does
      p.carry.rotation.set(-p.armL.shoulder.rotation.x - p.armL.elbow.rotation.x, 0, -p.armL.shoulder.rotation.z);
    }

    // Right arm: waves when greeting, reaches out to give or take something
    if (p.wave > 0) {
      p.wave -= dt;
      ease(p.armR.shoulder.rotation, "x", -0.2);
      ease(p.armR.shoulder.rotation, "z", -2.5);
      p.armR.elbow.rotation.z = -0.3 + Math.sin(t * 11) * 0.35;
      ease(p.armR.elbow.rotation, "x", 0);
    } else if (p.reach || p.typing) {
      ease(p.armR.shoulder.rotation, "x", p.reach ? -1.15 : -0.75 - typing);
      ease(p.armR.shoulder.rotation, "z", 0);
      ease(p.armR.elbow.rotation, "z", 0);
      ease(p.armR.elbow.rotation, "x", p.reach ? -0.2 : -0.85 + typing);
    } else {
      ease(p.armR.shoulder.rotation, "x", p.seated ? -0.5 : swing * 0.4);
      ease(p.armR.shoulder.rotation, "z", -0.12);
      ease(p.armR.elbow.rotation, "z", 0);
      ease(p.armR.elbow.rotation, "x", p.seated ? -0.7 : -0.15);
    }

    p.rig.position.y = (p.seated ? -0.37 : 0) + (p.walking ? Math.abs(Math.sin(p.phase)) * 0.035 : 0);
    p.rig.rotation.z = p.walking ? 0 : Math.sin(t * 1.3 + p.idle) * 0.012; // idle sway
  }

  /* ---- Speech bubbles ---- */
  const bubbles = [];
  function say(person, text, seconds = 3) {
    const el = document.createElement("div");
    el.className = "tower-bubble";
    el.textContent = text;
    bubbleLayer.append(el);
    requestAnimationFrame(() => el.classList.add("show"));
    bubbles.push({ person, el, life: seconds });
  }

  function clearBubbles() {
    bubbles.forEach((b) => b.el.remove());
    bubbles.length = 0;
  }

  const bubblePos = V(0, 0, 0);
  function updateBubbles(dt) {
    const w = root.clientWidth;
    const h = root.clientHeight;
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.life -= dt;
      if (b.life < 0.35) b.el.classList.remove("show");
      if (b.life <= 0) {
        b.el.remove();
        bubbles.splice(i, 1);
        continue;
      }
      bubblePos.copy(b.person.group.position);
      bubblePos.y += (b.person.seated ? 1.45 : 1.85) * b.person.scale;
      bubblePos.project(camera);
      const visible = b.person.scene === activeScene && bubblePos.z < 1 && Math.abs(bubblePos.x) < 1.1;
      b.el.hidden = !visible;
      if (visible) {
        const x = ((bubblePos.x + 1) / 2) * w;
        const y = ((1 - bubblePos.y) / 2) * h;
        b.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      }
    }
  }

  /* ---- The girl ---- */
  const girl = makePerson({
    outfit: "dress", top: "#ec5f8f", hairStyle: "long", hair: "#3b2418", bow: "#ec5f8f",
    female: true, scale: 0.95, shoes: "#2f2f3a", glasses: "#23202b",
  });

  function setGirl(scene, position, rotation) {
    place(girl, scene, position.x, position.z, rotation, scene === inside);
    girl.walking = false;
  }

  /* ---- Her suitcase and her room key ---- */
  const HAND = V(0, -0.3, 0); // inside the hand, measured from the elbow

  // The origin is the handle, so the suitcase simply hangs from the hand
  const suitcase = new THREE.Group();
  (function buildSuitcase() {
    const shell = std("#e0a02e", { roughness: 0.38 });
    const ridge = std("#c98a1f", { roughness: 0.45 });
    const metal = std("#d5dae0", { metalness: 0.85, roughness: 0.3 });
    const rubber = std("#26262b", { roughness: 0.7 });
    addRounded(suitcase, 0.2, 0.42, 0.58, 0.04, shell, 0, -0.29, 0);
    for (let i = -2; i <= 2; i++) addRounded(suitcase, 0.212, 0.34, 0.03, 0.01, ridge, 0, -0.29, i * 0.095);
    addRounded(suitcase, 0.018, 0.428, 0.588, 0.006, metal, 0, -0.29, 0); // the zip band
    [-0.09, 0.09].forEach((z) => addBox(suitcase, 0.025, 0.08, 0.025, rubber, 0, -0.045, z));
    addRounded(suitcase, 0.032, 0.03, 0.21, 0.012, rubber, 0, 0, 0);
    [[-0.07, -0.23], [0.07, -0.23], [-0.07, 0.23], [0.07, 0.23]].forEach(([x, z]) => {
      addCyl(suitcase, 0.025, 0.025, 0.025, rubber, x, -0.515, z, 12).rotation.z = Math.PI / 2;
    });
    shadows(suitcase);
  })();
  const SUITCASE_BOTTOM = 0.54;

  function giveSuitcase(person) {
    person.armL.elbow.add(suitcase);
    suitcase.position.copy(HAND);
    suitcase.quaternion.identity();
    person.carry = suitcase;
  }

  // Gold key with a red tag; the origin is the ring she holds it by
  const roomKey = new THREE.Group();
  (function buildKey() {
    const metal = std("#e3b53a", { metalness: 0.9, roughness: 0.25 });
    roomKey.add(new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 8, 20), metal));
    addCyl(roomKey, 0.008, 0.008, 0.12, metal, 0.012, -0.09, 0, 8);
    addBox(roomKey, 0.03, 0.012, 0.008, metal, 0.028, -0.125, 0);
    addBox(roomKey, 0.024, 0.012, 0.008, metal, 0.025, -0.145, 0);
    const { ctx, texture } = makeCanvas(64, 96);
    ctx.fillStyle = "#a92336";
    ctx.fillRect(0, 0, 64, 96);
    ctx.fillStyle = "#fff";
    ctx.font = "800 30px system-ui, 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(ROOM_NUMBER, 32, 60);
    texture.needsUpdate = true;
    const tag = addBox(roomKey, 0.07, 0.105, 0.01, std("#ffffff", { map: texture, roughness: 0.5 }), -0.035, -0.085, 0.004);
    tag.rotation.z = -0.25;
    shadows(roomKey);
  })();

  // Moves an object smoothly from wherever it is to a place on "parent" (a hand, the luggage cart)
  function handOver(object, parent, position, turn, seconds) {
    inside.attach(object);
    const fromPos = object.position.clone();
    const fromTurn = object.quaternion.clone();
    const localTurn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0));
    const toPos = V(0, 0, 0);
    const toTurn = new THREE.Quaternion();
    return tween(seconds, (e) => {
      parent.updateWorldMatrix(true, false);
      toPos.copy(position).applyMatrix4(parent.matrixWorld);
      parent.getWorldQuaternion(toTurn).multiply(localTurn);
      object.position.lerpVectors(fromPos, toPos, e);
      object.quaternion.copy(fromTurn).slerp(toTurn, e);
    }).then(() => {
      parent.add(object);
      object.position.copy(position);
      object.quaternion.copy(localTurn);
      object.scale.setScalar(1);
    });
  }

  function turnTo(angle, seconds = 0.6) {
    girl.targetRot = angle;
    return wait(seconds);
  }

  function walkPerson(person, target, speed = 1.4) {
    const start = person.group.position.clone();
    person.targetRot = Math.atan2(target.x - start.x, target.z - start.z);
    person.walking = true;
    return tween(start.distanceTo(target) / speed, (e, p) => {
      person.group.position.lerpVectors(start, target, p);
    }, linear).then(() => {
      person.walking = false;
    });
  }
  const walkTo = (target, speed) => walkPerson(girl, target, speed);

  /* ======================================================================
     Outside: sunny sky, birds, park, street and a modern glass hotel
     ====================================================================== */
  const outside = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);

  const DAY = { top: new THREE.Color("#3a86db"), bottom: new THREE.Color("#d6ecff"), sunY: 95 };
  const DUSK = { top: new THREE.Color("#1a1640"), bottom: new THREE.Color("#ff9a6b"), sunY: 18 };

  const skyMaterial = new THREE.ShaderMaterial({
    uniforms: {
      topColor: { value: DAY.top.clone() },
      bottomColor: { value: DAY.bottom.clone() },
      offset: { value: 25 },
      exponent: { value: 0.6 },
    },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      uniform float offset;
      uniform float exponent;
      varying vec3 vWorld;
      void main() {
        float h = normalize(vWorld + vec3(0.0, offset, 0.0)).y;
        gl_FragColor = vec4(mix(bottomColor, topColor, pow(max(h, 0.0), exponent)), 1.0);
      }`,
  });
  const skyUniforms = skyMaterial.uniforms;
  outside.add(new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), skyMaterial));
  outside.fog = new THREE.Fog(DAY.bottom.clone().convertSRGBToLinear(), 150, 560);

  // Reflections for glass and metal: a blurred picture of the sky
  function skyEnvironment(top, bottomColor, sunY) {
    const envScene = new THREE.Scene();
    // Sky gradient as vertex colors (plain material, no custom shader)
    const skyGeo = new THREE.SphereGeometry(50, 32, 16);
    const pos = skyGeo.attributes.position;
    const colors = [];
    const topLinear = top.clone().convertSRGBToLinear();
    const bottomLinear = bottomColor.clone().convertSRGBToLinear();
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const h = Math.max(0, pos.getY(i) / 50 + 0.06);
      c.copy(bottomLinear).lerp(topLinear, Math.min(1, Math.pow(h, 0.6)));
      colors.push(c.r, c.g, c.b);
    }
    skyGeo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    envScene.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const sunBall = new THREE.Mesh(new THREE.SphereGeometry(3, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5.4, 4) }));
    sunBall.position.set(-20, (sunY / 95) * 18 + 2, -40).setLength(42);
    envScene.add(sunBall);
    const groundDisc = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: C("#85837a") }));
    groundDisc.rotation.x = -Math.PI / 2;
    groundDisc.position.y = -4;
    envScene.add(groundDisc);
    return pmrem.fromScene(envScene, 0.02).texture;
  }
  const dayEnv = skyEnvironment(DAY.top, DAY.bottom, DAY.sunY);
  let duskEnv = null;
  outside.environment = dayEnv;

  const hemi = new THREE.HemisphereLight(C("#cfe6ff"), C("#6d7358"), 0.4);
  const sunLight = new THREE.DirectionalLight(C("#fff1d6"), 1.6);
  sunLight.position.set(-30, 50, 40);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
  Object.assign(sunLight.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 170 });
  sunLight.shadow.camera.updateProjectionMatrix();
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.02;
  outside.add(hemi, sunLight);

  // The sun itself, with a soft glow
  const sun = new THREE.Mesh(new THREE.SphereGeometry(11, 24, 16), basic("#fff6c8", { fog: false }));
  const sunGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture, color: 0xffe9a0, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, fog: false, toneMapped: false,
    })
  );
  sunGlow.scale.set(100, 100, 1);
  function setSunHeight(y) {
    sun.position.set(-110, y, -260);
    sunGlow.position.copy(sun.position);
  }
  setSunHeight(DAY.sunY);
  outside.add(sun, sunGlow);

  /* ---- Ground: grass, plaza, paths, street ---- */
  const ground = addPlane(outside, 1000, 1000, std("#b4c4a4", { map: pattern(512, drawGrass, 140, 140), roughness: 1 }), 0, 0, 0, -Math.PI / 2);
  ground.receiveShadow = true;

  function paving(w, d, x, z, tile = 2) {
    const map = pattern(512, drawPaving, w / tile, d / tile);
    const mat = std("#c9c3b8", { map, bumpMap: map, bumpScale: 0.02, roughness: 0.85 });
    const mesh = addPlane(outside, w, d, mat, x, 0.02, z, -Math.PI / 2);
    mesh.receiveShadow = true;
    return mesh;
  }
  paving(34, 9, 0, -10.5); // plaza in front of the hotel
  paving(3, 18, 0, 3); // main path to the street
  paving(36, 2, 0, 2); // cross path
  paving(2, 18, -9, 3); // side path
  paving(60, 2.4, 0, 13.2); // sidewalk
  paving(60, 2.4, 0, 23.2); // far sidewalk

  const road = addPlane(outside, 60, 7.6, std("#ffffff", { map: pattern(256, drawAsphalt, 20, 3), roughness: 0.95 }), 0, 0.015, 18.2, -Math.PI / 2);
  road.receiveShadow = true;
  const lineMat = std("#f2f2f2", { roughness: 0.8 });
  for (let x = -28; x < 30; x += 4) addPlane(outside, 2, 0.15, lineMat, x, 0.03, 18.2, -Math.PI / 2);
  const curbMat = std("#b9b6ae", { roughness: 0.9 });
  addBox(outside, 60, 0.15, 0.2, curbMat, 0, 0.075, 14.4).receiveShadow = true;
  addBox(outside, 60, 0.15, 0.2, curbMat, 0, 0.075, 22.0).receiveShadow = true;

  // Distant hills
  [[-160, -330, 90], [40, -380, 130], [230, -320, 85], [-300, -200, 100]].forEach(([x, z, r]) => {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12), std("#5f9a48", { roughness: 1 }));
    hill.position.set(x, -r * 0.55, z);
    hill.scale.y = 0.6;
    outside.add(hill);
  });

  // City skyline in the distance
  const skyline = [
    [-120, -150, 18, 55, 16], [-95, -170, 14, 38, 14], [-70, -140, 20, 70, 18], [-45, -180, 16, 46, 16],
    [-20, -160, 22, 82, 20], [10, -190, 18, 60, 18], [35, -150, 16, 50, 14], [60, -175, 24, 90, 20],
    [88, -150, 15, 42, 15], [115, -170, 20, 65, 18], [140, -140, 16, 36, 14], [-150, -110, 14, 30, 14],
    [160, -110, 18, 44, 16], [-180, -60, 16, 34, 16], [185, -60, 15, 40, 15],
  ];
  const skylineColors = ["#a8b8c9", "#c3ccd6", "#93a6ba", "#d3d9df", "#8597ab"];
  skyline.forEach(([x, z, w, h, d], i) => {
    const map = pattern(64, drawWindows, w / 4, h / 4);
    x *= 1.9; // push the city further back
    z *= 1.9;
    const tower = addBox(outside, w, h, d, std(skylineColors[i % skylineColors.length], { map, roughness: 0.5, metalness: 0.3 }), x, h / 2, z);
    tower.rotation.y = (rand() - 0.5) * 0.3;
  });

  /* ---- Trees, bushes, hedges ---- */
  function blobGeometry(radius, seed) {
    const geo = new THREE.IcosahedronGeometry(radius, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      // same input position -> same offset, so the faces stay joined
      const n = Math.sin(x * 3.1 + seed) * Math.cos(y * 2.7 + seed * 1.3) * Math.sin(z * 3.7 + seed * 0.7);
      const k = 1 + n * 0.22;
      pos.setXYZ(i, x * k, y * k * 0.9, z * k);
      geo.attributes.normal.setXYZ(i, x / radius, y / radius, z / radius); // smooth, no visible facets
    }
    return geo;
  }
  const foliageGeos = [blobGeometry(1, 1), blobGeometry(1, 2.3), blobGeometry(1, 4.1)];
  const leafMats = ["#3f7a2e", "#4a8636", "#356b29", "#5a913e", "#668f35"].map((c) => {
    const mat = std(c, { roughness: 1 });
    mat.color.multiplyScalar(0.3); // dark inside of the crown, behind the leaf cards
    mat.userData.leaf = c;
    return mat;
  });
  const pineMat = std("#1f4426", { roughness: 1 });
  const barkMap = pattern(128, drawBark, 2, 3);
  const barkMat = std("#8a6a50", { map: barkMap, bumpMap: barkMap, bumpScale: 0.03, roughness: 1 });
  const outsideLeaves = [];

  function addTree(x, z, s) {
    const tree = new THREE.Group();
    addCyl(tree, 0.16 * s, 0.28 * s, 2.6 * s, barkMat, 0, 1.3 * s, 0, 8);
    [-0.7, 0.8].forEach((angle) => {
      const branch = addCyl(tree, 0.05 * s, 0.09 * s, 1.3 * s, barkMat, angle * 0.4 * s, 2.5 * s, 0, 6);
      branch.rotation.z = angle;
    });
    const clusters = 6 + Math.floor(rand() * 3);
    const leaves = pick(leafMats);
    tree.position.set(x, 0, z);
    tree.rotation.y = rand() * Math.PI * 2;
    tree.updateMatrix();
    for (let i = 0; i < clusters; i++) {
      const blob = new THREE.Mesh(pick(foliageGeos), rand() < 0.7 ? leaves : pick(leafMats));
      const a = (i / clusters) * Math.PI * 2;
      const r = i === 0 ? 0 : 0.9 * s;
      blob.position.set(Math.cos(a) * r, (3.4 + (i === 0 ? 0.8 : rand() * 0.8 - 0.2)) * s, Math.sin(a) * r);
      const size = (1.0 + rand() * 0.5) * s;
      blob.scale.setScalar(size * 0.86);
      blob.rotation.set(rand() * 3, rand() * 3, 0);
      tree.add(blob);
      addLeaves(outsideLeaves, blob.position, V(size, size * 0.9, size), 95, 0.64 * s, blob.material.userData.leaf, tree.matrix);
    }
    outside.add(shadows(tree));
  }

  function addPine(x, z, s) {
    const tree = new THREE.Group();
    addCyl(tree, 0.12 * s, 0.2 * s, 1.6 * s, barkMat, 0, 0.8 * s, 0, 7);
    for (let i = 0; i < 4; i++) {
      const radius = (1.7 - i * 0.35) * s;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.85, 1.9 * s, 14), pineMat);
      cone.position.y = (1.6 + i * 1.05) * s;
      tree.add(cone);
      // needles: leaf cards all over the cone
      const green = C("#3d7a41");
      for (let n = 0; n < 70 * LEAF_AMOUNT; n++) {
        const up = rand();
        const a = rand() * Math.PI * 2;
        const r = radius * (1 - up) * (0.85 + rand() * 0.2);
        outsideLeaves.push({
          position: V(x + Math.cos(a) * r, cone.position.y + (up - 0.5) * 1.9 * s, z + Math.sin(a) * r),
          dir: V(Math.cos(a), 0.9 + rand() * 0.5, Math.sin(a)),
          size: ((0.42 + rand() * 0.25) * s) / Math.sqrt(LEAF_AMOUNT),
          color: green.clone().multiplyScalar(0.55 + rand() * 0.5),
        });
      }
    }
    tree.position.set(x, 0, z);
    outside.add(shadows(tree));
  }

  [[-7.5, 9, 1], [-14, 7.5, 1.15], [-6.5, -3.2, 0.85], [-12.5, -3.5, 1], [-19, 4.5, 1.2], [-24, 9.5, 1.3],
    [8, 9, 1.05], [14, 7.5, 1.2], [6.8, -3.2, 0.85], [12.5, -3.5, 1], [20, 4.5, 1.15], [25, 9.5, 1.25],
    [-12, -18, 1.2], [-20, -12, 1.3], [21, -12.5, 1.2], [-30, 16, 1.4], [30, 16, 1.4], [-34, -6, 1.5],
    [34, -4, 1.4], [-28, -30, 1.6], [30, -32, 1.5], [-5, 27, 1.2], [8, 28, 1.3], [-18, 28, 1.4]]
    .forEach(([x, z, s]) => addTree(x, z, s));
  [[-10.8, 10.5, 1], [10.8, 11, 1.05], [-17, -8.5, 1.1], [18, -8, 1.1], [-22, -21, 1.3], [24, -19, 1.2],
    [-9, -19, 1], [-26, 3, 1.2], [27, 2, 1.2], [15, 27, 1.1]]
    .forEach(([x, z, s]) => addPine(x, z, s));

  const bushGeo = blobGeometry(0.5, 7);
  for (let z = 10.5; z > 3.5; z -= 1.6) {
    [-2.1, 2.1].forEach((x) => {
      const bush = new THREE.Mesh(bushGeo, pick(leafMats));
      bush.position.set(x, 0.32, z);
      bush.scale.set(0.9, 0.68, 0.9);
      bush.castShadow = true;
      outside.add(bush);
      addLeaves(outsideLeaves, bush.position, V(0.5, 0.38, 0.5), 70, 0.24, bush.material.userData.leaf);
    });
  }

  // Low hedges around the plaza
  const hedgeMat = std("#3f7c32", { roughness: 1 });
  [[-11, -6, 10], [11, -6, 10]].forEach(([x, z, w]) => {
    const hedge = addBox(outside, w, 0.7, 0.8, hedgeMat, x, 0.35, z);
    hedge.castShadow = hedge.receiveShadow = true;
    for (let i = 0; i < w * 60 * LEAF_AMOUNT; i++) {
      const onTop = rand() < 0.45;
      const side = rand() < 0.5 ? -1 : 1;
      outsideLeaves.push({
        position: V(x + (rand() - 0.5) * w, onTop ? 0.7 : rand() * 0.7, z + (onTop ? (rand() - 0.5) * 0.8 : side * 0.41)),
        dir: V(rand() - 0.5, onTop ? 1 : rand() * 0.6, onTop ? rand() - 0.5 : side),
        size: (0.2 + rand() * 0.1) / Math.sqrt(LEAF_AMOUNT),
        color: C("#4b8a3a").multiplyScalar(0.65 + rand() * 0.5),
      });
    }
  });

  /* ---- Grass tufts close to the paths (further away the grass texture is enough) ---- */
  (function addGrass() {
    const { ctx, texture } = makeCanvas(64, 64);
    for (let i = 0; i < 26; i++) {
      const x = 6 + rand() * 52;
      const v = 150 + Math.floor(rand() * 105);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.beginPath();
      ctx.moveTo(x - 2, 64);
      ctx.quadraticCurveTo(x, 34, x + (rand() - 0.5) * 22, 6 + rand() * 26);
      ctx.quadraticCurveTo(x + 2, 40, x + 2, 64);
      ctx.fill();
    }
    texture.needsUpdate = true;
    // two crossed cards, each with a front and a back; normals point up so they are lit like the ground
    const corners = [];
    const uvs = [];
    const normals = [];
    [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach((a) => {
      const dx = Math.cos(a) / 2;
      const dz = Math.sin(a) / 2;
      [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]].forEach(([side, y]) => {
        corners.push(dx * side, y, dz * side);
        uvs.push((side + 1) / 2, y);
        normals.push(0, 1, 0);
      });
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));

    const paved = (x, z) =>
      (Math.abs(x) < 1.7 && z > -6.2) || (Math.abs(x) < 18.2 && Math.abs(z - 2) < 1.2) ||
      (Math.abs(x + 9) < 1.2 && z > -6.2) || z > 11.8;
    const count = isTouch ? 2500 : 9000;
    const grass = new THREE.InstancedMesh(
      geo, new THREE.MeshStandardMaterial({ map: texture, alphaTest: 0.4, roughness: 1 }), count
    );
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    for (let i = 0; i < count; i++) {
      let x;
      let z;
      do {
        x = (rand() - 0.5) * 44;
        z = -5.9 + rand() * 17.7;
      } while (paved(x, z));
      dummy.position.set(x, 0, z);
      dummy.rotation.y = rand() * Math.PI;
      dummy.scale.set(0.3 + rand() * 0.2, 0.1 + rand() * 0.14, 0.3 + rand() * 0.2);
      dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix);
      grass.setColorAt(i, color.copy(C("#5f9a40")).multiplyScalar(0.7 + rand() * 0.45));
    }
    grass.frustumCulled = false;
    grass.receiveShadow = true;
    outside.add(grass);
  })();

  /* ---- Street furniture: planters, benches, lamps, flags, fountain, cars ---- */
  const concrete = std("#c9c5bd", { roughness: 0.95 });
  const darkMetal = std("#3a3f46", { metalness: 0.7, roughness: 0.4 });
  const steel = std("#c7ccd2", { metalness: 0.85, roughness: 0.3 });
  const flowerColors = ["#e8485c", "#f7c948", "#ffffff", "#c86dd7", "#ff8a3d"].map((c) => std(c, { roughness: 0.7 }));
  const flowerGeo = new THREE.SphereGeometry(0.07, 6, 5);

  function addPlanter(x, z, w, d) {
    const planter = addBox(outside, w, 0.55, d, concrete, x, 0.275, z);
    planter.castShadow = planter.receiveShadow = true;
    addBox(outside, w - 0.15, 0.05, d - 0.15, std("#4a3526"), x, 0.56, z);
    for (let i = 0; i < w * d * 14; i++) {
      const flower = new THREE.Mesh(flowerGeo, pick(flowerColors));
      flower.position.set(x + (rand() - 0.5) * (w - 0.3), 0.62 + rand() * 0.12, z + (rand() - 0.5) * (d - 0.3));
      outside.add(flower);
    }
    for (let i = 0; i < w; i++) {
      const bush = new THREE.Mesh(bushGeo, pick(leafMats));
      bush.position.set(x - w / 2 + 0.5 + i, 0.75, z);
      bush.scale.setScalar(0.5);
      outside.add(bush);
      addLeaves(outsideLeaves, bush.position, V(0.28, 0.28, 0.28), 40, 0.17, bush.material.userData.leaf);
    }
  }
  addPlanter(-4.8, -7.5, 3, 1);
  addPlanter(4.8, -7.5, 3, 1);
  addPlanter(-13, -12, 3, 1);

  const benchWood = std("#9a6b43", { roughness: 0.7 });
  function addBench(x, z, rotY) {
    const bench = new THREE.Group();
    for (let i = 0; i < 3; i++) addBox(bench, 1.8, 0.05, 0.12, benchWood, 0, 0.45, -0.15 + i * 0.15);
    for (let i = 0; i < 2; i++) addBox(bench, 1.8, 0.1, 0.04, benchWood, 0, 0.62 + i * 0.14, -0.27).rotation.x = -0.15;
    [-0.75, 0.75].forEach((lx) => {
      addBox(bench, 0.06, 0.45, 0.45, darkMetal, lx, 0.225, 0);
      addBox(bench, 0.06, 0.4, 0.05, darkMetal, lx, 0.65, -0.28);
    });
    bench.position.set(x, 0, z);
    bench.rotation.y = rotY;
    outside.add(shadows(bench));
  }
  addBench(-4.8, -8.6, Math.PI);
  addBench(4.8, -8.6, Math.PI);
  addBench(-6, 3.4, Math.PI);
  addBench(6, 3.4, Math.PI);

  const lampHeads = [];
  const lampMat = basic("#fff3d6");
  function addLamp(x, z) {
    addCyl(outside, 0.06, 0.09, 4.2, darkMetal, x, 2.1, z, 10).castShadow = true;
    addBox(outside, 0.7, 0.08, 0.2, darkMetal, x, 4.2, z);
    const head = addBox(outside, 0.5, 0.05, 0.16, lampMat, x, 4.15, z);
    lampHeads.push(head);
  }
  [[-5, 6], [5, 6], [-4.5, -3], [4.5, -3], [-8, -13], [8, -13], [-15, 2.9], [15, 2.9]].forEach(([x, z]) => addLamp(x, z));
  function setLampGlow(k) {
    lampMat.color.copy(C("#9a9a9a")).lerp(C("#fff3d6").multiplyScalar(1.6), k);
  }

  // Flags next to the entrance
  const flags = [];
  ["#2f6fdf", "#e0487a", "#f5c451"].forEach((color, i) => {
    const x = 4.6 + i * 0.9;
    addCyl(outside, 0.04, 0.05, 7, steel, x, 3.5, -12.6, 8).castShadow = true;
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6, 8, 1), std(color, { side: THREE.DoubleSide, roughness: 0.8 }));
    flag.position.set(x + 0.47, 6.6, -12.6);
    flag.castShadow = true;
    flag.userData.base = flag.geometry.attributes.position.array.slice();
    outside.add(flag);
    flags.push(flag);
  });
  function updateFlags(t) {
    flags.forEach((flag, f) => {
      const pos = flag.geometry.attributes.position;
      const base = flag.userData.base;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3] + 0.45; // 0 at the pole
        pos.setZ(i, Math.sin(x * 5 - t * 5 + f) * 0.08 * x);
      }
      pos.needsUpdate = true;
    });
  }

  // Fountain on the left of the plaza
  const water = std("#5fa8d8", { roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.85 });
  addCyl(outside, 2.2, 2.3, 0.6, concrete, -9.5, 0.3, -10.2, 32).receiveShadow = true;
  addCyl(outside, 2.0, 2.0, 0.05, water, -9.5, 0.55, -10.2, 32);
  addCyl(outside, 0.25, 0.35, 1.3, concrete, -9.5, 0.9, -10.2, 16);
  addCyl(outside, 0.8, 0.6, 0.15, concrete, -9.5, 1.55, -10.2, 24);
  const spray = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 16, 1, true), std("#d8eefc", { transparent: true, opacity: 0.45, roughness: 0.1 }));
  spray.position.set(-9.5, 2.2, -10.2);
  spray.rotation.x = Math.PI;
  outside.add(spray);

  function addCar(x, z, color, flip) {
    const car = new THREE.Group();
    const paint = std(color, { metalness: 0.6, roughness: 0.3 });
    const glass = std("#1c2530", { metalness: 0.9, roughness: 0.1 });
    // side profiles, pulled out to the width of the car
    function profile(points, width, material) {
      const shape = new THREE.Shape();
      shape.moveTo(points[0][0], points[0][1]);
      shape.splineThru(points.slice(1).map(([px, py]) => new THREE.Vector2(px, py)));
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: width - 0.16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3, curveSegments: 20,
      });
      geo.translate(0, 0, -(width - 0.16) / 2);
      car.add(new THREE.Mesh(geo, material));
    }
    profile([[-2.05, 0.36], [-2.1, 0.75], [-1.9, 0.92], [-0.9, 0.97], [0.9, 0.95], [1.7, 0.85], [2.05, 0.68], [2.05, 0.36]], 1.8, paint);
    profile([[-1.55, 0.92], [-1.05, 1.36], [-0.5, 1.48], [0.2, 1.46], [0.65, 1.28], [1.15, 0.92]], 1.5, glass);
    addRounded(car, 1.25, 0.06, 1.3, 0.025, paint, -0.25, 1.54, 0);
    [[1.3, 0.92], [-1.3, 0.92], [1.3, -0.92], [-1.3, -0.92]].forEach(([wx, wz]) => {
      const wheel = addCyl(car, 0.36, 0.36, 0.25, std("#1a1a1a", { roughness: 0.9 }), wx, 0.36, wz, 24);
      wheel.rotation.x = Math.PI / 2;
      addCyl(car, 0.2, 0.2, 0.26, steel, wx, 0.36, wz, 10).rotation.x = Math.PI / 2; // rim
    });
    [-0.6, 0.6].forEach((lz) => {
      addBox(car, 0.04, 0.12, 0.35, basic("#fffbe8"), 2.12, 0.66, lz);
      addBox(car, 0.04, 0.12, 0.35, basic("#c0262c"), -2.15, 0.72, lz);
    });
    car.position.set(x, 0, z);
    if (flip) car.rotation.y = Math.PI;
    outside.add(shadows(car));
  }
  addCar(-10, 15.4, "#b3262c", false);
  addCar(6, 15.4, "#f1f1f1", false);
  addCar(-2, 21, "#2b5fa6", true);
  addCar(16, 21, "#2e2e33", true);

  /* ---- The hotel: glass tower + white wing ---- */
  const FLOOR_H = 3.2;
  const TOWER_H = FLOOR_H * TOP_FLOOR;
  const FRONT_Z = -14;
  const ROOF_Y = TOWER_H + 0.4;
  const hotel = new THREE.Group();
  outside.add(hotel);

  const coreMat = std("#1b2129", { roughness: 0.6 });
  // Rooms behind the glass: ceiling lights, curtains (1) or blinds (2), a hint of furniture
  function roomTexture(kind) {
    const w = 128;
    const h = 192;
    const { ctx, texture } = makeCanvas(w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#e4e7ea");
    g.addColorStop(0.5, "#a9b2ba");
    g.addColorStop(1, "#6f7a84");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(w * 0.2, 12, w * 0.22, 5);
    ctx.fillRect(w * 0.6, 12, w * 0.22, 5);
    ctx.fillStyle = "#59636d";
    ctx.fillRect(w * 0.12, h * 0.74, w * 0.5, h * 0.26); // bed or desk
    ctx.fillRect(w * 0.76, h * 0.45, 4, h * 0.55); // floor lamp
    ctx.fillRect(w * 0.7, h * 0.4, w * 0.15, h * 0.09);
    if (kind === 1) {
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? "#f2f2f0" : "#cfd2d4"; // curtain folds
        ctx.fillRect(i * 6, 0, 6, h);
        ctx.fillRect(w - 6 - i * 6, 0, 6, h);
      }
    } else if (kind === 2) {
      ctx.fillStyle = "#eceeee";
      for (let y = 0; y < h * 0.55; y += 7) ctx.fillRect(0, y, w, 4);
    }
    ctx.strokeStyle = "#3c444c";
    ctx.lineWidth = 5;
    ctx.strokeRect(0, 0, w, h);
    texture.needsUpdate = true;
    return texture;
  }
  const roomMaps = [0, 1, 2].map(roomTexture);
  const roomGlass = (map, extra) => std("#8fb0c4", Object.assign({ map, metalness: 0.9, roughness: 0.07, envMapIntensity: 1.15 }, extra));
  const glassMats = roomMaps.map((map) => roomGlass(map));
  const glassLits = roomMaps.map((map) => roomGlass(map, { emissiveMap: map, emissive: "#000000" })); // these light up at dusk
  const pickGlass = () => pick(rand() < 0.45 ? glassLits : glassMats);
  const glassMat = std("#5b7d95", { metalness: 0.95, roughness: 0.06, envMapIntensity: 1.2 });

  // The warm lobby seen through the ground floor glass
  const lobbyView = (() => {
    const { ctx, texture } = makeCanvas(256, 384);
    const g = ctx.createLinearGradient(0, 0, 0, 384);
    g.addColorStop(0, "#ffedc9");
    g.addColorStop(0.55, "#d9ae72");
    g.addColorStop(0.74, "#b0834f");
    g.addColorStop(0.75, "#cdb491");
    g.addColorStop(1, "#8d7352");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 384);
    ctx.fillStyle = "#efe2cb"; // column
    ctx.fillRect(176, 0, 30, 300);
    [50, 128].forEach((x) => {
      ctx.fillStyle = "#6d5433";
      ctx.fillRect(x - 1, 0, 2, 70);
      const glow = ctx.createRadialGradient(x, 84, 4, x, 84, 46);
      glow.addColorStop(0, "rgba(255,255,235,1)");
      glow.addColorStop(1, "rgba(255,240,200,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - 46, 38, 92, 92);
    });
    ctx.fillStyle = "#3a4a5e"; // sofa
    roundRect(ctx, 22, 250, 124, 62, 12);
    ctx.fill();
    ctx.fillStyle = "#4b5f78";
    roundRect(ctx, 32, 272, 104, 24, 8);
    ctx.fill();
    ctx.fillStyle = "#e9e2d5"; // plant
    ctx.fillRect(214, 286, 26, 32);
    ctx.fillStyle = "#466f3a";
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.ellipse(227 + Math.cos(i) * 15, 250 + Math.sin(i * 2.3) * 28, 6, 17, i, 0, Math.PI * 2);
      ctx.fill();
    }
    texture.needsUpdate = true;
    return texture;
  })();
  const lobbyGlass = std("#8d8d8d", {
    map: lobbyView, emissiveMap: lobbyView, emissive: "#ffffff", emissiveIntensity: 0.42, roughness: 0.06, metalness: 0.35,
  });
  const slabMat = std("#d6d2ca", { roughness: 0.7, envMapIntensity: 0.5 });
  const finMat = std("#d9dde2", { metalness: 0.8, roughness: 0.35 });

  const core = addBox(hotel, 13.8, TOWER_H, 11.8, coreMat, 0, TOWER_H / 2, FRONT_Z - 6);
  core.castShadow = core.receiveShadow = true;

  // Curtain wall: front (7 bays) and both sides (6 bays)
  const BAY = 2;
  for (let f = 0; f < TOP_FLOOR; f++) {
    const y = f * FLOOR_H + FLOOR_H / 2 + 0.08;
    for (let b = 0; b < 7; b++) {
      const x = -7 + BAY * (b + 0.5);
      if (f === 0 && b === 3) continue; // entrance bay
      const mat = f === 0 ? lobbyGlass : pickGlass();
      addPlane(hotel, BAY - 0.04, FLOOR_H - 0.3, mat, x, y, FRONT_Z + 0.01);
    }
    for (let b = 0; b < 6; b++) {
      const z = FRONT_Z - BAY * (b + 0.5);
      addPlane(hotel, BAY - 0.04, FLOOR_H - 0.3, pickGlass(), 7.01, y, z, 0, Math.PI / 2);
      addPlane(hotel, BAY - 0.04, FLOOR_H - 0.3, pickGlass(), -7.01, y, z, 0, -Math.PI / 2);
    }
  }
  // White floor slabs and aluminium fins
  for (let f = 0; f <= TOP_FLOOR; f++) {
    const slab = addBox(hotel, 14.4, f === 0 ? 0.12 : 0.3, 12.4, slabMat, 0, f * FLOOR_H + (f === 0 ? 0.06 : 0), FRONT_Z - 6);
    slab.castShadow = slab.receiveShadow = true;
  }
  // Fins start above the glass lobby, so the sliding doors have room
  for (let b = 0; b <= 7; b++) {
    const fin = addBox(hotel, 0.1, TOWER_H - FLOOR_H, 0.45, finMat, -7 + BAY * b, (TOWER_H + FLOOR_H) / 2, FRONT_Z + 0.15);
    fin.castShadow = true;
  }
  for (let b = 1; b < 6; b++) {
    [-7.15, 7.15].forEach((x) => addBox(hotel, 0.4, TOWER_H, 0.1, finMat, x, TOWER_H / 2, FRONT_Z - BAY * b));
  }
  // Parapet, glass penthouse and rooftop equipment
  addBox(hotel, 14.4, 0.5, 12.4, slabMat, 0, TOWER_H + 0.25, FRONT_Z - 6).castShadow = true;
  addBox(hotel, 8.5, 2.6, 6.5, glassMat, 0, ROOF_Y + 1.3, FRONT_Z - 7.5).castShadow = true;
  addBox(hotel, 8.9, 0.2, 6.9, slabMat, 0, ROOF_Y + 2.7, FRONT_Z - 7.5);
  addBox(hotel, 2, 1.2, 1.6, std("#9aa1a9", { metalness: 0.5, roughness: 0.5 }), 4.8, ROOF_Y + 0.6, FRONT_Z - 10);

  // White wing on the right, with ribbon windows and a roof terrace
  const WING_H = 3.6 * 3;
  const wing = addBox(hotel, 8, WING_H, 9, std("#cfcac0", { roughness: 0.9 }), 11, WING_H / 2, FRONT_Z - 6.5);
  wing.castShadow = wing.receiveShadow = true;
  for (let f = 0; f < 3; f++) {
    const y = f * 3.6 + 2.0;
    addBox(hotel, 7.2, 1.5, 0.08, glassMat, 11, y, FRONT_Z - 1.98);
    addBox(hotel, 0.08, 1.5, 8.2, glassMat, 15.02, y, FRONT_Z - 6.5);
    addBox(hotel, 8.1, 0.12, 0.3, slabMat, 11, y + 0.82, FRONT_Z - 1.9);
  }
  const railGlass = std("#bcd8e8", { transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.5 });
  addBox(hotel, 8, 1, 0.05, railGlass, 11, WING_H + 0.5, FRONT_Z - 2.05);
  for (let i = 0; i < 3; i++) {
    const potX = 8.5 + i * 2.5;
    addBox(hotel, 0.9, 0.6, 0.9, concrete, potX, WING_H + 0.3, FRONT_Z - 3.5);
    const shrub = new THREE.Mesh(pick(foliageGeos), pick(leafMats));
    shrub.position.set(potX, WING_H + 1.1, FRONT_Z - 3.5);
    shrub.scale.setScalar(0.6);
    hotel.add(shrub);
    addLeaves(outsideLeaves, shrub.position, V(0.68, 0.62, 0.68), 70, 0.35, shrub.material.userData.leaf);
  }

  // Entrance: canopy with downlights, sliding glass doors, warm lobby behind
  const canopy = addBox(hotel, 7, 0.28, 3.4, slabMat, 0, 3.05, FRONT_Z + 1.7);
  canopy.castShadow = true;
  [-3.3, 3.3].forEach((x) => addCyl(hotel, 0.07, 0.07, 2.95, steel, x, 1.47, FRONT_Z + 3.2, 10).castShadow = true);
  for (let x = -2.4; x <= 2.4; x += 1.2) {
    const light = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), basic("#fff4dc"));
    light.rotation.x = Math.PI / 2;
    light.position.set(x, 2.9, FRONT_Z + 1.8);
    hotel.add(light);
  }
  const fasciaTex = makeCanvas(1024, 64);
  (function drawFascia() {
    const { ctx, canvas } = fasciaTex;
    ctx.fillStyle = "#f4f3ef";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#2a2f36";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 40px system-ui, 'Segoe UI', sans-serif";
    ctx.fillText(SIGN_TEXT.toUpperCase() + "  ·  HOTEL", canvas.width / 2, 34);
    fasciaTex.texture.needsUpdate = true;
  })();
  addPlane(hotel, 7, 0.28, new THREE.MeshStandardMaterial({ map: fasciaTex.texture, roughness: 0.6 }), 0, 3.05, FRONT_Z + 3.41);

  addBox(hotel, 2.3, 2.9, 0.2, darkMetal, 0, 1.45, FRONT_Z + 0.02);
  addPlane(hotel, 2.0, 2.65, basic("#f6dcb0"), 0, 1.33, FRONT_Z + 0.13);
  const doorGlass = std("#a9d4e8", { transparent: true, opacity: 0.4, roughness: 0.05, metalness: 0.3 });
  const outerDoors = [-1, 1].map((side) => {
    const door = new THREE.Group();
    addBox(door, 1.0, 2.6, 0.04, doorGlass, 0, 1.3, 0);
    addBox(door, 0.04, 2.6, 0.06, steel, side * -0.48, 1.3, 0);
    addBox(door, 0.04, 0.6, 0.08, steel, side * -0.38, 1.2, 0.03);
    door.position.set(side * 0.5, 0, FRONT_Z + 0.22);
    door.userData.side = side;
    hotel.add(door);
    return door;
  });

  // Sign on the roof: black glass board with glowing letters
  const signTex = makeCanvas(1280, 256);
  (function drawSign() {
    const { ctx, canvas } = signTex;
    const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
    g.addColorStop(0, "#161c2e");
    g.addColorStop(1, "#0b0f1c");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#f5c451";
    ctx.lineWidth = 8;
    roundRect(ctx, 12, 12, canvas.width - 24, canvas.height - 24, 22);
    ctx.stroke();
    fitFont(ctx, SIGN_TEXT, 800, 150, canvas.width - 120);
    ctx.fillStyle = "#ffe08a";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(255, 200, 80, 0.9)";
    ctx.shadowBlur = 26;
    ctx.fillText(SIGN_TEXT, canvas.width / 2, canvas.height / 2 + 6);
    signTex.texture.needsUpdate = true;
  })();
  const signBack = std("#0b0f1c", { roughness: 0.3, metalness: 0.6 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(12, 2.2, 0.25), [
    signBack, signBack, signBack, signBack,
    new THREE.MeshBasicMaterial({ map: signTex.texture, toneMapped: false }),
    signBack,
  ]);
  sign.position.set(0, ROOF_Y + 2.6, FRONT_Z - 0.6);
  sign.castShadow = true;
  [-4.5, 4.5].forEach((x) => addBox(hotel, 0.18, 1.8, 0.18, darkMetal, x, ROOF_Y + 0.8, FRONT_Z - 0.6));
  hotel.add(sign);

  buildLeaves(outsideLeaves, outside);

  /* ---- Clouds ---- */
  // Each cloud is a picture: many soft white puffs with a slightly grey underside
  const cloudMats = [0, 1, 2].map(() => {
    const { ctx, texture } = makeCanvas(512, 256);
    for (let i = 0; i < 90; i++) {
      const x = 256 + (rand() + rand() - 1) * 170;
      const rise = 1 - Math.abs(x - 256) / 200;
      const y = 175 - rand() * 95 * rise;
      const r = 18 + rand() * 42 * (0.4 + rise * 0.6);
      const v = Math.round(255 - Math.max(0, y - 130) * 0.6);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${v},${v},${Math.min(255, v + 5)},0.5)`);
      g.addColorStop(1, `rgba(${v},${v},${Math.min(255, v + 5)},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    texture.needsUpdate = true;
    return new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, fog: false, toneMapped: false });
  });
  const clouds = [];
  [[-120, 70, -200, 1.4], [-20, 85, -260, 1.8], [90, 65, -210, 1.2], [170, 80, -280, 1.6],
    [-200, 90, -300, 2], [40, 60, -150, 1], [-60, 95, -320, 2.2]].forEach(([x, y, z, s], i) => {
    const cloud = new THREE.Sprite(cloudMats[i % cloudMats.length]);
    cloud.position.set(x, y, z);
    cloud.scale.set(62 * s, 31 * s, 1);
    cloud.userData.speed = 1.5 + rand() * 2;
    outside.add(cloud);
    clouds.push(cloud);
  });

  /* ---- Birds ---- */
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x2b2b35, side: THREE.DoubleSide });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.25, 0, 0, -0.2, 0.9, 0, -0.05], 3));
  wingGeo.computeVertexNormals();
  const birds = [];
  for (let i = 0; i < 12; i++) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), birdMat);
    body.scale.set(1, 0.8, 2.2);
    const left = new THREE.Mesh(wingGeo, birdMat);
    const right = new THREE.Mesh(wingGeo, birdMat);
    right.scale.x = -1;
    group.add(body, left, right);
    group.scale.setScalar(1.3);
    outside.add(group);
    birds.push({
      group, left, right,
      cx: (rand() - 0.5) * 20, cz: -6 + (rand() - 0.5) * 12, y: 14 + rand() * 18, r: 14 + rand() * 20,
      speed: (0.12 + rand() * 0.14) * (rand() < 0.5 ? -1 : 1), phase: rand() * Math.PI * 2, flap: 8 + rand() * 4,
    });
  }

  function updateBirds(t) {
    birds.forEach((b) => {
      const a = b.phase + t * b.speed;
      b.group.position.set(b.cx + Math.cos(a) * b.r, b.y + Math.sin(t * 0.7 + b.phase) * 1.5, b.cz + Math.sin(a) * b.r);
      const dir = Math.sign(b.speed);
      b.group.rotation.y = Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir);
      const flap = Math.sin(t * b.flap + b.phase) * 0.6;
      b.left.rotation.z = flap;
      b.right.rotation.z = -flap;
    });
  }

  function updateClouds(dt) {
    clouds.forEach((cloud) => {
      cloud.position.x += cloud.userData.speed * dt;
      if (cloud.position.x > 280) cloud.position.x = -280;
    });
  }

  /* ---- People outside: doorman and passers-by ---- */
  const doorman = place(
    makePerson({ top: "#1f2b4d", bottom: "#1b1f2a", sleeves: "long", hat: "#1f2b4d", collar: true, skin: "#d9a77f", hair: "#1e1410" }),
    outside, 2.0, FRONT_Z + 1.1, 0, false
  );
  doorman.watch = true;

  const walkers = [
    { person: makePerson({ top: "#e3e0d6", bottom: "#3a4c6b", hair: "#5a3a22", sleeves: "long" }), a: V(-15, 0, 2), b: V(15, 0, 2), speed: 1.25 },
    { person: makePerson({ outfit: "dress", top: "#f0a23a", hairStyle: "long", hair: "#2a1a10", female: true, skin: "#c98e62", scale: 0.96 }), a: V(-9, 0, 11), b: V(-9, 0, -5), speed: 1.1 },
    { person: makePerson({ top: "#4b8a5a", bottom: "#2b2b30", hair: "#999", hairStyle: "short", sleeves: "long", skin: "#e8b995" }), a: V(18, 0, 23.2), b: V(-18, 0, 23.2), speed: 1.0 },
  ];
  walkers.forEach((w, i) => {
    w.t = i * 0.37; // spread them out along their routes
    place(w.person, outside, w.a.x, w.a.z, 0, false);
  });
  function updateWalkers(dt) {
    walkers.forEach((w) => {
      const length = w.a.distanceTo(w.b);
      w.t += (dt * w.speed) / length;
      const leg = w.t % 2; // 0..1 a->b, 1..2 b->a
      const from = leg < 1 ? w.a : w.b;
      const to = leg < 1 ? w.b : w.a;
      const p = leg < 1 ? leg : leg - 1;
      w.person.group.position.lerpVectors(from, to, p);
      w.person.targetRot = Math.atan2(to.x - from.x, to.z - from.z);
      w.person.walking = true;
    });
  }

  /* ---- Day to dusk (for the fireworks) ---- */
  const fogDay = DAY.bottom.clone().convertSRGBToLinear();
  const fogDusk = DUSK.bottom.clone().convertSRGBToLinear();
  function setDusk(k) {
    skyUniforms.topColor.value.copy(DAY.top).lerp(DUSK.top, k);
    skyUniforms.bottomColor.value.copy(DAY.bottom).lerp(DUSK.bottom, k);
    outside.fog.color.copy(fogDay).lerp(fogDusk, k);
    hemi.intensity = 0.4 - 0.2 * k;
    sunLight.intensity = 1.6 - 1.2 * k;
    sunLight.color.copy(C("#fff1d6")).lerp(C("#ff9a5a"), k);
    setSunHeight(DAY.sunY + (DUSK.sunY - DAY.sunY) * k);
    sunGlow.material.color.setRGB(1, 0.91 - 0.35 * k, 0.63 - 0.4 * k);
    glassLits.forEach((mat) => mat.emissive.copy(C("#ffcf80")).multiplyScalar(k * 1.1));
    cloudMats.forEach((mat) => mat.color.copy(C("#ffffff")).lerp(C("#d98f86"), k));
    setLampGlow(k);
    if (k > 0.6 && duskEnv) outside.environment = duskEnv;
    if (k === 0) outside.environment = dayEnv;
  }

  /* ---- Fireworks over the roof ---- */
  const rockets = [];
  const bursts = [];
  const rocketGeo = new THREE.SphereGeometry(0.18, 8, 6);
  let fireworksOn = false;
  let nextLaunch = 0;

  function launchRocket() {
    const color = new THREE.Color().setHSL(rand(), 0.9, 0.62);
    const mesh = new THREE.Mesh(rocketGeo, new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false }));
    mesh.position.set((rand() - 0.5) * 12, ROOF_Y + 3, FRONT_Z - 6 + (rand() - 0.5) * 6);
    outside.add(mesh);
    rockets.push({ mesh, color, peak: ROOF_Y + 11 + rand() * 10, speed: 16 + rand() * 6 });
  }

  function explode(position, color) {
    const count = 180;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const speed = 7 + Math.random() * 4;
    for (let i = 0; i < count; i++) {
      const u = Math.random() * 2 - 1; // random direction on a sphere
      const theta = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const v = speed * (0.75 + Math.random() * 0.25);
      velocities.set([s * Math.cos(theta) * v, u * v, s * Math.sin(theta) * v], i * 3);
      positions.set([position.x, position.y, position.z], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color, size: 0.9, map: glowTexture, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, fog: false, toneMapped: false,
    });
    const points = new THREE.Points(geometry, material);
    outside.add(points);
    bursts.push({ points, velocities, age: 0, life: 2 });
  }

  function updateFireworks(dt) {
    if (fireworksOn) {
      nextLaunch -= dt;
      if (nextLaunch <= 0) {
        launchRocket();
        if (Math.random() < 0.35) launchRocket();
        nextLaunch = 0.35 + Math.random() * 0.6;
      }
    }

    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.mesh.position.y += r.speed * dt;
      if (r.mesh.position.y >= r.peak) {
        explode(r.mesh.position, r.color);
        outside.remove(r.mesh);
        r.mesh.material.dispose();
        rockets.splice(i, 1);
      }
    }

    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.age += dt;
      const pos = b.points.geometry.attributes.position.array;
      const drag = 1 - Math.min(1, 1.3 * dt);
      for (let j = 0; j < pos.length; j += 3) {
        b.velocities[j + 1] -= 4 * dt; // gravity
        b.velocities[j] *= drag;
        b.velocities[j + 1] *= drag;
        b.velocities[j + 2] *= drag;
        pos[j] += b.velocities[j] * dt;
        pos[j + 1] += b.velocities[j + 1] * dt;
        pos[j + 2] += b.velocities[j + 2] * dt;
      }
      b.points.geometry.attributes.position.needsUpdate = true;
      b.points.material.opacity = Math.max(0, 1 - b.age / b.life);
      if (b.age >= b.life) {
        outside.remove(b.points);
        b.points.geometry.dispose();
        b.points.material.dispose();
        bursts.splice(i, 1);
      }
    }
  }

  function clearFireworks() {
    fireworksOn = false;
    rockets.forEach((r) => outside.remove(r.mesh));
    bursts.forEach((b) => outside.remove(b.points));
    rockets.length = 0;
    bursts.length = 0;
  }

  /* ======================================================================
     Inside: hotel lobby, elevator and the floor corridors
     ====================================================================== */
  const inside = new THREE.Scene();
  inside.background = new THREE.Color("#141418");

  // Reflections indoors: a blurred warm room with bright ceiling lights and windows
  inside.environment = (() => {
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.BoxGeometry(16, 5, 16), new THREE.MeshBasicMaterial({ color: C("#7d6d5b"), side: THREE.BackSide })));
    const bright = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.6, 3.1) });
    [[-4, -4], [4, -4], [-4, 4], [4, 4], [0, 0]].forEach(([x, z]) => addPlane(envScene, 2, 2, bright, x, 2.45, z, Math.PI / 2));
    const windowLight = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 2.2, 2.8) });
    addPlane(envScene, 6, 3, windowLight, -7.9, 1.8, 0, 0, Math.PI / 2);
    addPlane(envScene, 6, 3, windowLight, 7.9, 1.8, 0, 0, -Math.PI / 2);
    return pmrem.fromScene(envScene, 0.04).texture;
  })();

  inside.add(new THREE.HemisphereLight(C("#fff1df"), C("#6b5a4a"), 0.28));
  inside.add(new THREE.AmbientLight(0xffffff, 0.08));
  // One light from above gives the furniture and the people real shadows
  const lobbyLight = new THREE.DirectionalLight(C("#fff0d8"), 1.0);
  lobbyLight.position.set(3.5, 12, 4);
  lobbyLight.target.position.set(0, 0, -1.2);
  lobbyLight.castShadow = true;
  lobbyLight.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
  Object.assign(lobbyLight.shadow.camera, { left: -10, right: 10, top: 10.5, bottom: -10.5, near: 1, far: 24 });
  lobbyLight.shadow.camera.updateProjectionMatrix();
  lobbyLight.shadow.bias = -0.0006;
  lobbyLight.shadow.normalBias = 0.025;
  lobbyLight.shadow.radius = 5;
  inside.add(lobbyLight, lobbyLight.target);
  // Lights live at the scene root (not in the hidden groups) so the shaders don't need recompiling
  [[0, 3.3, 0.5, 1.1, 14], [0, 4.0, 5.5, 0.5, 10], [-5.5, 3.8, -1, 0.7, 8], [5.5, 3.8, 2.5, 0.6, 8],
    [0, 4.0, -5.5, 0.6, 8], [0, 2.95, -9.3, 0.8, 5], [0, 3.1, -5.8, 0.6, 7]].forEach(([x, y, z, intensity, distance]) => {
    const light = new THREE.PointLight(C("#ffe2b8"), intensity * 0.55, distance, 1.5);
    light.position.set(x, y, z);
    inside.add(light);
  });

  const marbleFloor = std("#cdc3b4", { map: pattern(512, drawMarble, 8, 8), roughness: 0.18, envMapIntensity: 0.8 });
  const wallpaper = pattern(256, drawWallpaper, 10, 3);
  const wallMat = std("#e6d8c2", { map: wallpaper, bumpMap: wallpaper, bumpScale: 0.004, roughness: 0.9, side: THREE.DoubleSide });
  const ceilingMat = std("#f6f2ea", { roughness: 0.95 });
  const woodPanel = std("#ffffff", { map: pattern(512, drawWood, 2, 1), roughness: 0.55 });
  const gold = std("#c9a227", { metalness: 1, roughness: 0.28 });
  const stone = std("#e6dfd2", { roughness: 0.3, envMapIntensity: 0.6 });
  const fabric = std("#34445a", { roughness: 1 });
  const fabricLight = std("#4a5d78", { roughness: 1 });
  const downlightMat = basic("#fff6e3");
  const windowView = basic("#cfe6fb");

  /* ---- Polished floor: the lobby is drawn a second time from below the floor, and the marble
     shows that picture as a soft reflection (skipped on phones) ---- */
  const mirror = isTouch
    ? null
    : {
        target: new THREE.WebGLRenderTarget(512, 288, { encoding: THREE.sRGBEncoding }),
        camera: new THREE.PerspectiveCamera(),
        matrix: { value: new THREE.Matrix4() },
      };
  if (mirror) {
    marbleFloor.onBeforeCompile = (shader) => {
      shader.uniforms.mirrorMap = { value: mirror.target.texture };
      shader.uniforms.mirrorMatrix = mirror.matrix;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform mat4 mirrorMatrix;\nvarying vec4 vMirror;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvMirror = mirrorMatrix * modelMatrix * vec4(transformed, 1.0);");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform sampler2D mirrorMap;\nvarying vec4 vMirror;")
        .replace(
          "#include <tonemapping_fragment>",
          `vec2 mirrorUv = vMirror.xy / vMirror.w * 0.5 + 0.5;
          vec3 mirrored = vec3(0.0);
          for (int i = -2; i <= 2; i++) {
            for (int j = -2; j <= 2; j++) mirrored += texture2D(mirrorMap, mirrorUv + vec2(float(i), float(j)) * vec2(0.0016, 0.0032)).rgb;
          }
          mirrored = pow(mirrored / 25.0, vec3(2.2));
          float grazing = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.0);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, mirrored, 0.2 + 0.45 * grazing);
          #include <tonemapping_fragment>`
        );
    };
  }

  function renderMirror() {
    if (!mirror || activeScene !== inside || !lobby.visible) return;
    const m = mirror.camera;
    m.fov = camera.fov;
    m.aspect = camera.aspect;
    m.near = camera.near;
    m.far = 60;
    m.updateProjectionMatrix();
    m.position.set(camera.position.x, -camera.position.y, camera.position.z);
    m.lookAt(cam.look.x, -cam.look.y, cam.look.z);
    m.updateMatrixWorld();
    mirror.matrix.value.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse);
    lobbyFloor.visible = false;
    renderer.setRenderTarget(mirror.target);
    renderer.render(inside, m);
    renderer.setRenderTarget(null);
    lobbyFloor.visible = true;
    renderer.shadowMap.autoUpdate = false; // the shadows were just drawn, reuse them
  }

  /* ---- Lobby (floor 1 only) ---- */
  const lobby = new THREE.Group();
  inside.add(lobby);
  const lobbyFloor = addPlane(lobby, 16, 16, marbleFloor, 0, 0, 0, -Math.PI / 2);
  addPlane(lobby, 16, 16, ceilingMat, 0, 4.5, 0, Math.PI / 2);
  addPlane(lobby, 16, 4.5, wallMat, -8, 2.25, 0, 0, Math.PI / 2);
  addPlane(lobby, 16, 4.5, wallMat, 8, 2.25, 0, 0, -Math.PI / 2);
  addPlane(lobby, 16, 4.5, wallMat, 0, 2.25, 8, 0, Math.PI);
  // Skirting boards
  [[-7.98, 0, Math.PI / 2], [7.98, 0, -Math.PI / 2]].forEach(([x, z, r]) => {
    const skirt = addBox(lobby, 16, 0.12, 0.03, std("#6b5442"), x, 0.06, z);
    skirt.rotation.y = r;
  });

  // Wall panelling, crown moulding and ceiling beams
  const trimMat = std("#f3ece0", { roughness: 0.6 });
  [-7.97, 7.97].forEach((x) => {
    addBox(lobby, 0.05, 0.56, 16, trimMat, x, 0.3, 0);
    addBox(lobby, 0.09, 0.05, 16, trimMat, x, 0.6, 0);
    addBox(lobby, 0.16, 0.2, 16, trimMat, x * 0.993, 4.4, 0);
  });
  addBox(lobby, 16, 0.2, 0.16, trimMat, 0, 4.4, -7.9);
  [-4.5, -1.6, 2.6, 5.4].forEach((z) => addBox(lobby, 16, 0.14, 0.26, trimMat, 0, 4.43, z));
  [-2.5, 2.5].forEach((x) => addBox(lobby, 0.26, 0.14, 16, trimMat, x, 4.425, 0));

  // Runner carpet from the door to the elevator
  addPlane(lobby, 2.2, 13.6, std("#8f2b40", { map: pattern(256, drawCarpet, 2, 12), roughness: 1 }), 0, 0.006, 0.4, -Math.PI / 2);

  // Ceiling downlights and a chandelier
  for (let x = -5; x <= 5; x += 5) {
    for (let z = -6; z <= 6; z += 3) {
      if (x === 0 && Math.abs(z) < 2) continue;
      const light = new THREE.Mesh(new THREE.CircleGeometry(0.12, 14), downlightMat);
      light.rotation.x = Math.PI / 2;
      light.position.set(x, 4.49, z);
      lobby.add(light);
    }
  }
  const chandelier = new THREE.Group();
  addCyl(chandelier, 0.02, 0.02, 1.0, gold, 0, 0.5, 0, 6);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.035, 8, 40), gold);
  ring.rotation.x = Math.PI / 2;
  chandelier.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 8, 32), gold);
  ring2.rotation.x = Math.PI / 2;
  ring2.position.y = -0.3;
  chandelier.add(ring2);
  const bulbGeo = new THREE.SphereGeometry(0.06, 10, 8);
  const bulbMat = basic("#fff1d0");
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(Math.cos(a) * 0.9, 0.06, Math.sin(a) * 0.9);
    chandelier.add(bulb);
    if (i % 2 === 0) {
      const inner = new THREE.Mesh(bulbGeo, bulbMat);
      inner.position.set(Math.cos(a) * 0.5, -0.24, Math.sin(a) * 0.5);
      chandelier.add(inner);
    }
  }
  chandelier.position.set(0, 3.5, 0.5);
  lobby.add(chandelier);

  // Columns
  [[-3, 4.5], [3, 4.5], [-3, -3.5], [3, -3.5]].forEach(([x, z]) => {
    addCyl(lobby, 0.3, 0.3, 4.5, stone, x, 2.25, z, 24);
    addCyl(lobby, 0.38, 0.38, 0.18, gold, x, 0.09, z, 24);
    addCyl(lobby, 0.38, 0.38, 0.14, gold, x, 4.43, z, 24);
  });

  // Windows on both side walls, near the entrance
  [-7.97, 7.97].forEach((x) => {
    [4.2, 6.4].forEach((z) => {
      const rot = x < 0 ? Math.PI / 2 : -Math.PI / 2;
      addPlane(lobby, 1.8, 2.8, windowView, x, 2.1, z, 0, rot);
      addBox(lobby, 0.06, 2.9, 0.08, darkMetal, x, 2.1, z - 0.95);
      addBox(lobby, 0.06, 2.9, 0.08, darkMetal, x, 2.1, z + 0.95);
      addBox(lobby, 0.06, 0.08, 1.98, darkMetal, x, 3.53, z);
      addBox(lobby, 0.06, 0.08, 1.98, darkMetal, x, 0.67, z);
    });
  });

  // Reception: wood feature wall with signs, marble-topped desk
  addBox(lobby, 0.08, 3.6, 5.6, woodPanel, -7.94, 1.8, -1);
  const receptionTex = makeCanvas(1024, 256);
  (function drawReceptionSign() {
    const { ctx, canvas } = receptionTex;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#e9c46a";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    fitFont(ctx, SIGN_TEXT, 800, 110, canvas.width - 80);
    ctx.fillText(SIGN_TEXT, canvas.width / 2, 95);
    ctx.font = "600 52px system-ui, 'Segoe UI', sans-serif";
    ctx.fillStyle = "#f6efe0";
    ctx.fillText("R E C E P T I O N", canvas.width / 2, 200);
    receptionTex.texture.needsUpdate = true;
  })();
  addPlane(lobby, 3.6, 0.9, new THREE.MeshBasicMaterial({ map: receptionTex.texture, transparent: true, toneMapped: false }), -7.88, 2.95, -1, 0, Math.PI / 2);
  // Key rack
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 2; j++) {
      addBox(lobby, 0.05, 0.08, 0.08, gold, -7.88, 1.75 + j * 0.25, -2.3 + i * 0.26);
    }
  }
  const deskFront = std("#ffffff", { map: pattern(512, drawWood, 3, 1), roughness: 0.5 });
  addBox(lobby, 0.8, 1.05, 4, deskFront, -5.0, 0.525, -1);
  addBox(lobby, 1.0, 0.07, 4.2, stone, -5.0, 1.085, -1);
  addBox(lobby, 0.02, 0.04, 3.9, basic("#ffd9a0"), -4.585, 0.06, -1); // cove light
  addBox(lobby, 0.06, 0.36, 0.55, std("#16181c", { roughness: 0.3 }), -5.25, 1.36, -1.7); // monitor
  addBox(lobby, 0.02, 0.3, 0.5, basic("#5b8fd8"), -5.22, 1.37, -1.7);
  addCyl(lobby, 0.04, 0.06, 0.18, darkMetal, -5.25, 1.2, -1.7, 8);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), gold);
  bell.position.set(-4.75, 1.12, -0.1);
  lobby.add(bell);
  addCyl(lobby, 0.12, 0.12, 0.01, std("#f0f0f0"), -4.75, 1.125, 0.4, 16); // a cup of tea
  addCyl(lobby, 0.045, 0.04, 0.09, std("#ffffff"), -4.75, 1.17, 0.4, 12);

  // Lounge: rug, sofa, armchairs, coffee table, floor lamp
  addPlane(lobby, 3.8, 4.2, std("#b9a68a", { map: pattern(256, drawCarpet, 3, 3), roughness: 1 }), 5.6, 0.008, 2.2, -Math.PI / 2);
  function addSofa(x, z, rotY, length) {
    const sofa = new THREE.Group();
    addRounded(sofa, 0.9, 0.36, length, 0.05, fabric, 0, 0.25, 0);
    addRounded(sofa, 0.26, 0.82, length, 0.09, fabric, 0.33, 0.6, 0);
    const seats = Math.max(1, Math.round(length / 0.95));
    const seatWidth = (length - 0.36) / seats;
    for (let i = 0; i < seats; i++) {
      const seatZ = -length / 2 + 0.18 + seatWidth * (i + 0.5);
      addRounded(sofa, 0.68, 0.17, seatWidth - 0.015, 0.06, fabricLight, -0.08, 0.49, seatZ);
      const pillow = addRounded(sofa, 0.15, 0.4, 0.4, 0.07, std(i % 2 ? "#d9a441" : "#e8e1d4", { roughness: 1 }), 0.12, 0.75, seatZ);
      pillow.rotation.z = -0.25;
    }
    [-1, 1].forEach((s) => {
      addRounded(sofa, 0.92, 0.6, 0.2, 0.08, fabric, 0, 0.35, s * (length / 2 - 0.1));
      [-0.36, 0.36].forEach((fx) => addCyl(sofa, 0.025, 0.02, 0.1, darkMetal, fx, 0.05, s * (length / 2 - 0.12), 8));
    });
    contactShadow(lobby, x, z, 1.7, length + 0.8, 0.55);
    sofa.position.set(x, 0, z);
    sofa.rotation.y = rotY;
    lobby.add(sofa);
  }
  addSofa(7.25, 2.2, 0, 3);
  addSofa(4.0, 1.3, Math.PI, 1.0);
  addSofa(4.0, 3.1, Math.PI, 1.0);
  addBox(lobby, 1.0, 0.05, 1.6, std("#f5f3ee", { roughness: 0.15, metalness: 0.1 }), 5.6, 0.42, 2.2);
  [[-0.4, -0.7], [0.4, -0.7], [-0.4, 0.7], [0.4, 0.7]].forEach(([dx, dz]) => addCyl(lobby, 0.025, 0.025, 0.4, gold, 5.6 + dx, 0.2, 2.2 + dz, 6));
  addCyl(lobby, 0.07, 0.09, 0.25, std("#2f6b8f", { roughness: 0.2 }), 5.6, 0.57, 2.0, 12);
  for (let i = 0; i < 7; i++) {
    const f = new THREE.Mesh(flowerGeo, pick(flowerColors));
    f.position.set(5.6 + (rand() - 0.5) * 0.18, 0.75 + rand() * 0.1, 2.0 + (rand() - 0.5) * 0.18);
    lobby.add(f);
  }
  addBox(lobby, 0.22, 0.03, 0.3, std("#c0392b"), 5.4, 0.46, 2.6); // a magazine
  addCyl(lobby, 0.02, 0.02, 1.6, darkMetal, 7.3, 0.8, 4.4, 8);
  addCyl(lobby, 0.18, 0.25, 0.3, std("#f3e6cc", { emissive: "#ffcf8a", emissiveIntensity: 0.7 }), 7.3, 1.7, 4.4, 16);
  addCyl(lobby, 0.2, 0.22, 0.04, darkMetal, 7.3, 0.02, 4.4, 16);

  contactShadow(lobby, -5.0, -1, 2.0, 5.2, 0.5); // under the reception desk
  contactShadow(lobby, 5.6, 2.2, 1.6, 2.2, 0.4);

  // Plants
  const lobbyLeaves = [];
  const landingLeaves = [];
  function addPlant(parent, x, z, tall = true) {
    const list = parent === lobby ? lobbyLeaves : landingLeaves;
    contactShadow(parent, x, z, 1.1, 1.1, 0.55);
    addCyl(parent, 0.3, 0.22, 0.6, std("#e8e3d9", { roughness: 0.4 }), x, 0.3, z, 16);
    const leaves = new THREE.Mesh(pick(foliageGeos), pick(leafMats));
    leaves.position.set(x, tall ? 1.35 : 1.0, z);
    leaves.scale.set(0.42, tall ? 0.74 : 0.42, 0.42);
    parent.add(leaves);
    addLeaves(list, leaves.position, V(0.52, tall ? 0.85 : 0.52, 0.52), tall ? 130 : 90, 0.3, leaves.material.userData.leaf);
    if (tall) {
      const top = new THREE.Mesh(pick(foliageGeos), pick(leafMats));
      top.position.set(x + 0.1, 1.95, z - 0.05);
      top.scale.setScalar(0.3);
      parent.add(top);
      addLeaves(list, top.position, V(0.4, 0.4, 0.4), 60, 0.26, top.material.userData.leaf);
    }
  }
  addPlant(lobby, -7.2, -7.2);
  addPlant(lobby, 7.2, -7.2);
  addPlant(lobby, -7.2, 7.2);
  addPlant(lobby, 7.2, 7.2);
  addPlant(lobby, -2.2, -7.3, false);

  // Abstract paintings on the right wall
  function paintingTexture(colors) {
    const { ctx, canvas, texture } = makeCanvas(256, 192);
    ctx.fillStyle = "#f3eee4";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    colors.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(60 + i * 70, 90 + (i % 2 ? -25 : 25), 45 + i * 6, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    texture.needsUpdate = true;
    return texture;
  }
  [[2.2, ["#ff7a59", "#f5c451", "#2f6fdf"]], [-1.8, ["#3fa34d", "#2f6fdf", "#e0487a"]]].forEach(([z, colors]) => {
    addBox(lobby, 0.05, 1.1, 1.5, gold, 7.96, 2.45, z);
    addPlane(lobby, 1.35, 0.95, std("#ffffff", { map: paintingTexture(colors), roughness: 0.9 }), 7.93, 2.45, z, 0, -Math.PI / 2);
  });

  // Floor directory on the right wall, near the elevator
  const directoryTex = makeCanvas(512, 640);
  (function drawDirectory() {
    const { ctx, canvas } = directoryTex;
    ctx.fillStyle = "#1f2433";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#f5c451";
    ctx.font = "800 48px system-ui, 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("DIRECTORY", canvas.width / 2, 80);
    const rowH = Math.min(66, (canvas.height - 130) / FLOORS.length);
    FLOORS.slice().reverse().forEach((f, i) => {
      const y = 115 + rowH * (i + 0.75);
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(70, y - 14, rowH * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "700 30px system-ui, 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(f.floor), 70, y - 3);
      ctx.textAlign = "left";
      ctx.font = "600 34px system-ui, 'Segoe UI', sans-serif";
      ctx.fillText(f.name, 120, y - 2);
    });
    directoryTex.texture.needsUpdate = true;
  })();
  addBox(lobby, 0.05, 2.1, 1.7, gold, 7.97, 2.1, -5.2);
  addPlane(lobby, 1.6, 2, new THREE.MeshBasicMaterial({ map: directoryTex.texture, toneMapped: false }), 7.94, 2.1, -5.2, 0, -Math.PI / 2);

  // Luggage cart next to the bellboy
  const cart = new THREE.Group();
  addBox(cart, 1.2, 0.06, 0.7, std("#8a1f2b", { roughness: 0.8 }), 0, 0.2, 0);
  [-0.55, 0.55].forEach((x) => {
    addCyl(cart, 0.02, 0.02, 1.6, gold, x, 1.0, 0, 8);
    const wheel = addCyl(cart, 0.08, 0.08, 0.04, std("#222"), x, 0.08, 0.3, 12);
    wheel.rotation.x = Math.PI / 2;
    const wheel2 = addCyl(cart, 0.08, 0.08, 0.04, std("#222"), x, 0.08, -0.3, 12);
    wheel2.rotation.x = Math.PI / 2;
  });
  const bar = addCyl(cart, 0.025, 0.025, 1.14, gold, 0, 1.8, 0, 8);
  bar.rotation.z = Math.PI / 2;
  addRounded(cart, 0.95, 0.34, 0.5, 0.05, std("#2f4f6f", { roughness: 0.6 }), 0, 0.4, 0);
  contactShadow(lobby, 3.7, -6.7, 1.9, 1.4, 0.5);
  const CART_TOP = 0.57; // her suitcase goes on top of the blue one
  cart.position.set(3.7, 0, -6.7);
  cart.rotation.y = 0.3;
  lobby.add(cart);

  /* ---- Elevator wall (always visible): opening 2.2 m wide, 2.9 m high at z = -8 ---- */
  const DOOR_Z = -8;
  const elevatorWall = std("#d8cfc1", { roughness: 0.5, side: THREE.DoubleSide });
  addPlane(inside, 6.9, 4.5, elevatorWall, -4.55, 2.25, DOOR_Z);
  addPlane(inside, 6.9, 4.5, elevatorWall, 4.55, 2.25, DOOR_Z);
  addPlane(inside, 2.2, 1.6, elevatorWall, 0, 3.7, DOOR_Z);
  addBox(inside, 0.14, 3.0, 0.14, gold, -1.17, 1.5, DOOR_Z + 0.03);
  addBox(inside, 0.14, 3.0, 0.14, gold, 1.17, 1.5, DOOR_Z + 0.03);
  addBox(inside, 2.48, 0.14, 0.14, gold, 0, 2.97, DOOR_Z + 0.03);
  addBox(inside, 0.18, 0.3, 0.05, steel, 1.6, 1.25, DOOR_Z + 0.03);
  const callButton = addBox(inside, 0.08, 0.08, 0.04, basic("#777777"), 1.6, 1.25, DOOR_Z + 0.06);
  const liftSignTex = makeCanvas(256, 64);
  (function drawLiftSign() {
    const { ctx, canvas } = liftSignTex;
    ctx.fillStyle = "#111";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ffb347";
    ctx.font = "700 34px system-ui, 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("▲  ELEVATOR", canvas.width / 2, 34);
    liftSignTex.texture.needsUpdate = true;
  })();
  addPlane(inside, 1.2, 0.3, new THREE.MeshBasicMaterial({ map: liftSignTex.texture, toneMapped: false }), 0, 3.35, DOOR_Z + 0.02);

  /* ---- Elevator car: x -1.3..1.3, z -8..-10.6, height 3.1 ---- */
  const CAR_BACK = -10.6;
  const carSteel = std("#c9ced4", { metalness: 0.85, roughness: 0.32 });
  addPlane(inside, 2.6, 2.6, std("#ffffff", { map: pattern(512, drawWood, 2, 2), roughness: 0.4 }), 0, 0.005, -9.3, -Math.PI / 2);
  addPlane(inside, 2.6, 2.6, ceilingMat, 0, 3.1, -9.3, Math.PI / 2);
  addPlane(inside, 1.6, 1.6, basic("#fff8e6"), 0, 3.09, -9.3, Math.PI / 2);
  addPlane(inside, 2.6, 3.1, carSteel, 0, 1.55, CAR_BACK);
  addPlane(inside, 2.6, 3.1, carSteel, -1.3, 1.55, -9.3, 0, Math.PI / 2);
  addPlane(inside, 2.6, 3.1, carSteel, 1.3, 1.55, -9.3, 0, -Math.PI / 2);
  addPlane(inside, 2.2, 1.4, std("#e9edf2", { metalness: 1, roughness: 0.05 }), 0, 1.85, CAR_BACK + 0.01); // mirror
  addBox(inside, 2.4, 0.05, 0.05, gold, 0, 0.95, CAR_BACK + 0.08);
  addBox(inside, 0.05, 0.05, 2.2, gold, -1.22, 0.95, -9.4);

  const carDoorMat = std("#bfc5cc", { metalness: 0.85, roughness: 0.3 });
  const carDoors = [-1, 1].map((side) => {
    const door = addBox(inside, 1.1, 2.9, 0.04, carDoorMat, side * 0.55, 1.45, DOOR_Z - 0.06);
    door.userData.side = side;
    return door;
  });

  /* ---- Button panel inside the car (right wall, next to the doors) ---- */
  const panelTex = makeCanvas(512, 1024);
  const panel = { current: 1, lit: 0, moving: false, visited: new Set() };

  function drawPanel() {
    const { ctx, canvas } = panelTex;
    const w = canvas.width;
    const h = canvas.height;
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, "#c3c8cf");
    g.addColorStop(0.5, "#e1e4e8");
    g.addColorStop(1, "#b3b9c1");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#7d848e";
    ctx.lineWidth = 6;
    roundRect(ctx, 10, 10, w - 20, h - 20, 22);
    ctx.stroke();

    // Display
    ctx.fillStyle = "#111";
    roundRect(ctx, 40, 40, w - 80, 170, 16);
    ctx.fill();
    const current = FLOORS[panel.current - 1];
    ctx.fillStyle = "#ffb347";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = "800 104px ui-monospace, Consolas, monospace";
    ctx.fillText(`${panel.moving ? "▲" : " "}${panel.current}`, 66, 128);
    fitFont(ctx, current.name, 700, 40, 230);
    ctx.fillText(current.name, 230, 128);

    // Buttons, top floor first
    const top = 260;
    const rowH = (h - top - 90) / FLOORS.length;
    FLOORS.slice().reverse().forEach((f, i) => {
      const y = top + i * rowH + rowH / 2;
      const lit = f.floor === panel.lit || (f.floor === panel.current && !panel.lit);
      if (lit) {
        ctx.shadowColor = "#ffb347";
        ctx.shadowBlur = 30;
      }
      ctx.fillStyle = lit ? "#ffb347" : "#eef0f2";
      ctx.beginPath();
      ctx.arc(100, y, Math.min(36, rowH * 0.43), 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#7d848e";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = "#1e2229";
      ctx.textAlign = "center";
      ctx.font = "800 34px system-ui, 'Segoe UI', sans-serif";
      ctx.fillText(String(f.floor), 100, y + 2);

      ctx.textAlign = "left";
      fitFont(ctx, f.name, f.floor === panel.current ? 800 : 600, 40, 270);
      ctx.fillText(f.name, 160, y + 2);
      if (panel.visited.has(f.floor)) {
        ctx.fillStyle = "#2e9e4f";
        ctx.font = "800 40px system-ui, 'Segoe UI', sans-serif";
        ctx.fillText("✓", w - 70, y + 2);
      }
    });

    ctx.fillStyle = "#5b6470";
    ctx.textAlign = "center";
    ctx.font = "700 28px system-ui, 'Segoe UI', sans-serif";
    ctx.fillText("RESUME TOWER", w / 2, h - 50);
    panelTex.texture.needsUpdate = true;
  }

  const PANEL_Z = -8.6;
  addBox(inside, 0.04, 1.33, 0.7, carSteel, 1.3, 1.35, PANEL_Z);
  addPlane(inside, 0.62, 1.25, new THREE.MeshBasicMaterial({ map: panelTex.texture, toneMapped: false }), 1.275, 1.35, PANEL_Z, 0, -Math.PI / 2);

  /* ---- Hotel corridor in front of the elevator (floors 2+) ---- */
  const landing = new THREE.Group();
  inside.add(landing);
  const landingWallMat = std("#ffffff", { roughness: 0.9, side: THREE.DoubleSide });
  const landingCarpet = std("#ffffff", { map: pattern(256, drawCarpet, 3, 3), roughness: 1 });
  const wainscot = std("#ffffff", { roughness: 0.7 });
  const LANDING_FAR = -3.6;
  addPlane(landing, 5.2, 4.4, landingCarpet, 0, 0.003, -5.8, -Math.PI / 2);
  addPlane(landing, 5.2, 4.4, ceilingMat, 0, 3.4, -5.8, Math.PI / 2);
  addPlane(landing, 4.4, 3.4, landingWallMat, -2.6, 1.7, -5.8, 0, Math.PI / 2);
  addPlane(landing, 4.4, 3.4, landingWallMat, 2.6, 1.7, -5.8, 0, -Math.PI / 2);
  addPlane(landing, 5.2, 3.4, landingWallMat, 0, 1.7, LANDING_FAR, 0, Math.PI);
  addBox(landing, 0.04, 0.95, 4.4, wainscot, -2.58, 0.475, -5.8);
  addBox(landing, 0.04, 0.95, 4.4, wainscot, 2.58, 0.475, -5.8);
  addBox(landing, 5.2, 0.95, 0.04, wainscot, 0, 0.475, LANDING_FAR - 0.02);
  [[-2.56, -5.45], [2.56, -5.45]].forEach(([x, z]) => {
    addBox(landing, 0.08, 0.25, 0.16, basic("#ffe2b0"), x, 2.15, z); // wall lights
  });
  for (let z = -7; z <= -4.5; z += 1.25) {
    const light = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), downlightMat);
    light.rotation.x = Math.PI / 2;
    light.position.set(0, 3.39, z);
    landing.add(light);
  }
  addPlant(landing, -2.0, -4.2);
  addPlant(landing, 2.0, -4.2);

  buildLeaves(lobbyLeaves, lobby);
  buildLeaves(landingLeaves, landing);

  // Guest room doors with number plates
  const roomDoor = std("#ffffff", { map: pattern(512, drawWood, 1, 1), roughness: 0.5 });
  const doorPlates = [];
  [[-2.57, -6.6, Math.PI / 2], [-2.57, -4.75, Math.PI / 2], [2.57, -6.6, -Math.PI / 2], [2.57, -4.75, -Math.PI / 2]].forEach(([x, z, rot]) => {
    const door = addBox(landing, 0.06, 2.15, 0.95, roomDoor, x, 1.075, z);
    const frameX = x + (x < 0 ? 0.01 : -0.01);
    addBox(landing, 0.07, 2.25, 0.06, wainscot, frameX, 1.125, z - 0.5);
    addBox(landing, 0.07, 2.25, 0.06, wainscot, frameX, 1.125, z + 0.5);
    addBox(landing, 0.07, 0.06, 1.06, wainscot, frameX, 2.25, z);
    const handleX = x + (x < 0 ? 0.06 : -0.06);
    addBox(landing, 0.03, 0.03, 0.14, gold, handleX, 1.0, z + 0.33);
    const plate = makeCanvas(128, 64);
    doorPlates.push(plate);
    addPlane(landing, 0.24, 0.12, new THREE.MeshBasicMaterial({ map: plate.texture, toneMapped: false }), handleX, 1.6, z, 0, rot);
    door.receiveShadow = true;
  });

  const landingTex = makeCanvas(1024, 512);
  function drawLandingSign(f) {
    const { ctx, canvas } = landingTex;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = f.color;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(0,0,0,0.12)";
    ctx.fillRect(0, h - 90, w, 90);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 14;
    roundRect(ctx, 18, 18, w - 36, h - 36, 30);
    ctx.stroke();

    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(190, 220, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = f.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 150px system-ui, 'Segoe UI', sans-serif";
    ctx.fillText(String(f.floor), 190, 230);

    ctx.fillStyle = "#fff";
    ctx.textAlign = "left";
    ctx.font = "700 46px system-ui, 'Segoe UI', sans-serif";
    ctx.fillText(`FLOOR ${f.floor}`, 350, 150);
    fitFont(ctx, f.name, 900, 120, w - 400);
    ctx.fillText(f.name, 350, 255);
    ctx.font = "600 38px system-ui, 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(SIGN_TEXT, w / 2, h - 50);
    landingTex.texture.needsUpdate = true;

    doorPlates.forEach((plate, i) => {
      plate.ctx.fillStyle = "#1f2433";
      plate.ctx.fillRect(0, 0, 128, 64);
      plate.ctx.fillStyle = "#e9c46a";
      plate.ctx.font = "700 40px system-ui, 'Segoe UI', sans-serif";
      plate.ctx.textAlign = "center";
      plate.ctx.textBaseline = "middle";
      plate.ctx.fillText(`${f.floor}0${i + 1}`, 64, 34);
      plate.texture.needsUpdate = true;
    });
  }
  addBox(landing, 3.32, 1.72, 0.04, gold, 0, 1.75, LANDING_FAR - 0.01);
  addPlane(landing, 3.2, 1.6, new THREE.MeshBasicMaterial({ map: landingTex.texture, toneMapped: false }), 0, 1.75, LANDING_FAR - 0.04, 0, Math.PI);

  // Furniture casts shadows; floors, walls and trim only receive them
  [lobby, landing].forEach((group) =>
    group.traverse((o) => {
      if (!o.isMesh || o.userData.noShadow || o.material.isMeshBasicMaterial) return;
      o.receiveShadow = true;
      o.castShadow = o.geometry.type !== "PlaneGeometry" && o.material !== trimMat;
    })
  );

  function showFloor(n) {
    const f = FLOORS[n - 1];
    lobby.visible = n === 1;
    landing.visible = n > 1;
    lobbyPeople.forEach((p) => (p.group.visible = n === 1));
    if (n > 1) {
      drawLandingSign(f);
      const tint = new THREE.Color("#ffffff").lerp(new THREE.Color(f.color), 0.22);
      landingWallMat.color.copy(tint).convertSRGBToLinear();
      wainscot.color.copy(new THREE.Color("#ffffff").lerp(new THREE.Color(f.color), 0.5)).convertSRGBToLinear();
      landingCarpet.color.copy(new THREE.Color(f.color).lerp(new THREE.Color("#3a3a3a"), 0.45)).convertSRGBToLinear();
    }
  }

  /* ---- People in the lobby ---- */
  const BELLBOY_SPOT = V(2.4, 0, -6.1);
  const receptionist = place(
    makePerson({ female: true, hairStyle: "bun", hair: "#2b1a12", top: "#1f2b4d", bottom: "#1f2b4d", sleeves: "long", collar: true, skin: "#e9bb96", scale: 0.97 }),
    inside, -5.9, -1, Math.PI / 2
  );
  receptionist.headOnly = true;
  const guestMan = place(
    makePerson({ top: "#4a78b5", bottom: "#c8b48f", hair: "#4a2e1c", skin: "#e0a982" }),
    inside, -3.85, 0.25, -Math.PI / 2
  );
  shadows(addRounded(lobby, 0.42, 0.6, 0.24, 0.05, std("#1f6f74", { roughness: 0.45 }), -3.6, 0.36, 0.85)); // his suitcase
  [-0.08, 0.08].forEach((dx) => addCyl(lobby, 0.01, 0.01, 0.36, darkMetal, -3.6 + dx, 0.82, 0.85, 6));
  addBox(lobby, 0.2, 0.025, 0.03, darkMetal, -3.6, 1.0, 0.85);
  const guestWoman = place(
    makePerson({ outfit: "dress", top: "#2f8f6f", hairStyle: "long", hair: "#d9b26f", female: true, scale: 0.96 }),
    inside, 4.35, -0.7, -Math.PI / 2
  );
  const seatedMan = place(
    makePerson({ top: "#7a5a3c", bottom: "#3b3b44", hair: "#b8b8b8", sleeves: "long", skin: "#eab896" }),
    inside, 6.8, 2.6, -Math.PI / 2
  );
  seatedMan.seated = true;
  seatedMan.headOnly = true;
  const bellboy = place(
    makePerson({ top: "#b3242c", bottom: "#1d1d24", sleeves: "long", hat: "#b3242c", skin: "#c68b5e", hair: "#1a1009" }),
    inside, BELLBOY_SPOT.x, BELLBOY_SPOT.z, -Math.PI / 2
  );
  const lobbyPeople = [receptionist, guestMan, guestWoman, seatedMan, bellboy];

  /* ---- Doors ---- */
  let carDoorsOpen = false;
  function slideDoors(doors, closedX, openX, open, seconds) {
    const from = doors.map((d) => d.position.x);
    return tween(seconds, (e) => {
      doors.forEach((d, i) => {
        const to = d.userData.side * (open ? openX : closedX);
        d.position.x = from[i] + (to - from[i]) * e;
      });
    });
  }
  const moveOuterDoors = (open, seconds = 0.9) => slideDoors(outerDoors, 0.5, 1.45, open, seconds);
  function moveCarDoors(open, seconds = 1) {
    carDoorsOpen = open;
    return slideDoors(carDoors, 0.55, 1.62, open, seconds);
  }

  /* ======================================================================
     Camera: either follows the girl or glides between fixed shots
     ====================================================================== */
  const cam = { pos: V(0, 0, 0), look: V(0, 0, 0), follow: null, shake: 0 };

  const SHOTS = {
    intro: { pos: V(1.6, 2.2, 14), look: V(0, 15, -14) },
    meet: { pos: V(0.75, 1.55, -2.75), look: V(0.1, 1.12, -5) },
    reception: { pos: V(-1.95, 1.85, -3.1), look: V(-4.75, 1.12, -1.0) },
    porter: { pos: V(-0.3, 1.9, 1.5), look: V(-3.4, 0.95, -1.7) },
    cart: { pos: V(-0.2, 1.9, -2.6), look: V(3.1, 0.95, -6.5) },
    lobby: { pos: V(0, 2.5, 7.6), look: V(0, 1.4, -8) },
    panel: { pos: V(-0.9, 1.6, -9.3), look: V(1.29, 1.3, -8.6) },
    doors: { pos: V(-0.3, 1.65, -9.95), look: V(0.1, 1.55, LANDING_FAR) },
    finale: { pos: V(0, 9, 37), look: V(2, 20, -14) },
    finaleEnd: { pos: V(8, 13, 35), look: V(2, 22, -14) },
  };

  const START_SPOT = V(0, 0, -5);
  const CAR_SPOT = V(0.35, 0, -9.75);
  const FACE_PANEL = Math.atan2(1.29 - CAR_SPOT.x, PANEL_Z - CAR_SPOT.z);
  const FACE_DOORS = Math.atan2(0 - CAR_SPOT.x, DOOR_Z - CAR_SPOT.z);

  function setShot(shot) {
    cam.follow = null;
    cam.pos.copy(shot.pos);
    cam.look.copy(shot.look);
  }

  function cameraTo(shot, seconds) {
    cam.follow = null;
    const fromPos = cam.pos.clone();
    const fromLook = cam.look.clone();
    return tween(seconds, (e) => {
      cam.pos.lerpVectors(fromPos, shot.pos, e);
      cam.look.lerpVectors(fromLook, shot.look, e);
    });
  }

  function follow(offset, lookOffset, stiffness = 4) {
    cam.follow = { offset, lookOffset, stiffness };
  }

  const tmp = V(0, 0, 0);
  function updateCamera(dt) {
    if (cam.follow) {
      const k = 1 - Math.exp(-dt * cam.follow.stiffness);
      tmp.copy(girl.group.position).add(cam.follow.offset);
      cam.pos.lerp(tmp, k);
      tmp.copy(girl.group.position).add(cam.follow.lookOffset);
      cam.look.lerp(tmp, k);
    }
    // Indoors, never let the camera slip behind the lobby's front wall (z = 8)
    if (activeScene === inside) cam.pos.z = Math.min(cam.pos.z, 7.6);
    camera.position.copy(cam.pos);
    if (cam.shake > 0 && !reducedMotion) {
      camera.position.x += (Math.random() - 0.5) * 0.012 * cam.shake;
      camera.position.y += (Math.random() - 0.5) * 0.012 * cam.shake;
    }
    camera.lookAt(cam.look);
  }

  function fadeTo(opacity, seconds) {
    const from = parseFloat(ui.fade.style.opacity) || 0;
    return tween(seconds, (e) => {
      ui.fade.style.opacity = String(from + (opacity - from) * e);
    });
  }

  /* ======================================================================
     Overlay UI: prompt, floor label, section card
     ====================================================================== */
  const KEY_LABEL = isTouch ? "Tap" : "Space";

  function setPrompt(text) {
    ui.prompt.replaceChildren();
    ui.prompt.hidden = !text;
    if (!text) return;
    const key = document.createElement("kbd");
    key.textContent = KEY_LABEL;
    ui.prompt.append(key, ` ${text}`);
  }

  let where = "outside";
  function updateHud() {
    const seen = panel.visited.size;
    const total = TOP_FLOOR - 1;
    const label = where === "outside" ? SIGN_TEXT : `Floor ${panel.current} · ${FLOORS[panel.current - 1].name}`;
    ui.hud.textContent = `${label}  ·  ${seen}/${total} floors visited`;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function addLink(parent, label, url) {
    const li = el("li");
    const a = el("a", null, label);
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    li.append(a);
    parent.append(li);
  }

  function chips(items) {
    const list = el("ul", "tower-chips");
    items.forEach((item) => list.append(el("li", null, item)));
    return list;
  }

  const resume = typeof RESUME !== "undefined" ? RESUME : null;
  const site = typeof SITE !== "undefined" ? SITE : null;
  const projects = typeof PROJECTS !== "undefined" ? PROJECTS : [];

  // What each floor shows in the card
  const FLOOR_CONTENT = {
    whoami(body) {
      if (site) body.append(el("p", "tower-card-strong", site.name));
      if (resume) {
        body.append(el("p", "tower-card-accent", resume.title));
        resume.whoami.forEach((line) => body.append(el("p", null, line)));
      }
    },
    skills(body) {
      if (!resume) return;
      resume.skills.forEach((group) => {
        body.append(el("p", "tower-card-sub", group.group));
        body.append(chips(group.items));
      });
    },
    hobbies(body) {
      if (resume) body.append(chips(resume.hobbies));
    },
    languages(body) {
      if (resume) body.append(chips(resume.languages));
    },
    experience(body) {
      if (!resume) return;
      const list = el("ul", "tower-list");
      resume.experience.forEach((job) => {
        const li = el("li");
        li.append(el("span", "tower-card-accent", job.years), el("strong", null, job.role), el("span", null, job.place));
        list.append(li);
      });
      body.append(list);
    },
    projects(body) {
      const list = el("ul", "tower-list");
      projects.forEach((p) => {
        const li = el("li");
        li.append(el("strong", null, p.title), el("span", null, p.summary));
        list.append(li);
      });
      body.append(list);
      const more = el("a", "tower-card-more", "See all projects →");
      more.href = "projects.html";
      body.append(more);
    },
    certs(body) {
      if (!resume) return;
      const list = el("ul", "tower-list");
      resume.certifications.forEach((c) => {
        const li = el("li");
        li.append(el("strong", null, c.name), el("span", null, c.issuer));
        list.append(li);
      });
      body.append(list);
    },
    contact(body) {
      if (!site) return;
      const list = el("ul", "tower-list");
      addLink(list, "LinkedIn", site.linkedin);
      addLink(list, "GitHub (this website's code)", site.githubRepo);
      body.append(list);
    },
  };

  function showCard(f) {
    ui.card.replaceChildren();
    ui.card.style.setProperty("--floor-color", f.color);
    ui.card.append(el("p", "tower-card-floor", `Floor ${f.floor}`), el("h3", "tower-card-title", f.name));
    const body = el("div", "tower-card-body");
    if (FLOOR_CONTENT[f.id]) FLOOR_CONTENT[f.id](body);
    ui.card.append(body);
    ui.card.hidden = false;
    ui.card.scrollTop = 0;
  }

  function showFinalCard() {
    ui.card.replaceChildren();
    ui.card.style.setProperty("--floor-color", "#f5c451");
    ui.card.append(
      el("p", "tower-card-floor", "Top floor reached"),
      el("h3", "tower-card-title", "You've seen the whole resume! 🎆"),
      el("p", null, "Thanks for riding all the way up. Want to talk? Find me on LinkedIn, or take the tour again.")
    );
    const actions = el("div", "tower-card-actions");
    if (site) {
      const linkedin = el("a", "btn btn-secondary", "LinkedIn");
      linkedin.href = site.linkedin;
      linkedin.target = "_blank";
      linkedin.rel = "noopener noreferrer";
      actions.append(linkedin);
    }
    const again = el("button", "btn btn-primary", "Play again");
    again.type = "button";
    again.addEventListener("click", () => {
      reset();
      root.focus({ preventScroll: true });
    });
    actions.append(again);
    ui.card.append(actions);
    ui.card.hidden = false;
  }

  /* ======================================================================
     The story, one function per Space press
     ====================================================================== */
  async function meetGirl() {
    const camMove = cameraTo(SHOTS.meet, 2.4);
    await wait(1.5);
    girl.wave = 2;
    say(girl, "Hi! Let's check in!", 2.6);
    await camMove;
    await wait(1.2);
  }

  async function walkToBuilding() {
    follow(V(0, 2.4, 5.2), V(0, 1.6, -6), 2.5);
    await walkTo(V(0, 0, -12.2), 1.4);
    // The doorman greets her
    doorman.wave = 2.4;
    say(doorman, "Welcome! Come on in.", 2.8);
    await wait(0.6);
    girl.wave = 1.6;
    await wait(1.0);
  }

  async function enterBuilding() {
    await moveOuterDoors(true);
    follow(V(0, 2.2, 4), V(0, 1.5, -5));
    const walking = walkTo(V(0, 0, -13.6), 1.2);
    await wait(0.4);
    await fadeTo(1, 0.6);
    await walking;

    // Swap to the inside scene while the screen is black
    clearBubbles();
    where = "inside";
    activeScene = inside;
    setGirl(inside, V(0, 0, 4.3), Math.PI);
    setShot(SHOTS.lobby);
    moveOuterDoors(false, 0.01);
    updateHud();
    await fadeTo(0, 0.6);

    // Everyone in the lobby turns to her and says hello
    lobbyPeople.forEach((p) => (p.watch = true));
    const greetings = [
      [receptionist, `Welcome to ${SIGN_TEXT}! 😊`],
      [guestMan, "Hello!"],
      [guestWoman, "Hi there! 👋"],
      [seatedMan, "Good morning!"],
      [bellboy, "Hi! The elevator is this way."],
    ];
    for (const [person, text] of greetings) {
      person.wave = 2.6;
      say(person, text, 3.2);
      await wait(0.35);
    }
    girl.wave = 1.8;
    say(girl, "Hello everyone!", 2.4);
    await wait(1.6);
  }

  async function checkIn() {
    clearBubbles();
    follow(V(0.9, 2.1, 3.6), V(-0.8, 1.2, -3));
    await walkTo(V(-1.6, 0, -0.9), 1.9);
    const camMove = cameraTo(SHOTS.reception, 2.2);
    await walkTo(V(-3.95, 0, -1.25), 1.3);
    await camMove;

    say(receptionist, "Hi! Are you checking in?", 2);
    await wait(1.6);
    say(girl, "Yes, please!", 1.6);
    await wait(1.4);

    // The receptionist turns to the computer and registers her
    receptionist.watch = false;
    receptionist.targetRot = Math.atan2(0.65, -0.7);
    receptionist.typing = true;
    say(receptionist, "One moment, I'll register you…", 2.4);
    await wait(2.6);
    receptionist.typing = false;
    receptionist.targetRot = Math.PI / 2;
    receptionist.watch = true;

    // ...and hands over the key
    roomKey.visible = true;
    receptionist.reach = true;
    say(receptionist, `All done! Room ${ROOM_NUMBER}. Here is your key.`, 3);
    await wait(1.1);
    girl.reach = true;
    await wait(0.4);
    await handOver(roomKey, girl.armR.elbow, HAND, 0, 0.8);
    receptionist.reach = false;
    await wait(0.5);
    girl.reach = false;
    say(girl, "Thank you! 🔑", 1.8);
    await wait(1.2);
  }

  async function giveLuggage() {
    clearBubbles();
    const camMove = cameraTo(SHOTS.porter, 1.8);
    bellboy.watch = false;
    const coming = walkPerson(bellboy, V(-2.95, 0, -1.8), 2);
    await wait(1.4);
    girl.targetRot = Math.atan2(1, -0.55);
    await coming;
    await camMove;
    say(bellboy, "Let me take your suitcase.", 2.2);
    await wait(1.3);
    girl.carry = null;
    await handOver(suitcase, bellboy.armL.elbow, HAND, 0, 0.8);
    giveSuitcase(bellboy);
    say(girl, "That's very kind!", 1.8);
    await wait(1.1);

    // He takes it to the luggage cart
    const toCart = cameraTo(SHOTS.cart, 2.6);
    await walkPerson(bellboy, V(2.85, 0, -6.0), 2);
    await toCart;
    bellboy.targetRot = Math.atan2(cart.position.x - 2.85, cart.position.z + 6.0);
    await wait(0.4);
    bellboy.carry = null;
    await handOver(suitcase, cart, V(0, CART_TOP + SUITCASE_BOTTOM, 0), Math.PI / 2, 0.8);
    await walkPerson(bellboy, BELLBOY_SPOT, 1.2);
    bellboy.watch = true;
    await wait(0.3);
  }

  async function walkToElevator() {
    clearBubbles();
    follow(V(0, 1.9, 3.4), V(0, 1.2, -4));
    await walkTo(V(-1.6, 0, -2.2), 1.6); // around the column
    await walkTo(V(0, 0, -6.6), 1.5);
    callButton.material.color.copy(C("#ffb347"));
    bellboy.wave = 1.8;
    say(bellboy, "Going up? Enjoy the tour!", 2.6);
    await wait(0.8);
  }

  async function enterElevator() {
    await moveCarDoors(true);
    clearBubbles();
    const camMove = cameraTo(SHOTS.panel, 2.4);
    await walkTo(CAR_SPOT, 1.3);
    await turnTo(FACE_PANEL);
    await camMove;
    callButton.material.color.copy(C("#777777"));
    await moveCarDoors(false);
  }

  async function rideTo(n) {
    ui.card.hidden = true;
    if (carDoorsOpen) {
      girl.targetRot = FACE_PANEL;
      await Promise.all([moveCarDoors(false), cameraTo(SHOTS.panel, 1)]);
    }

    // Press the button
    panel.lit = n;
    drawPanel();
    await wait(0.5);

    // Ride one floor up
    panel.moving = true;
    drawPanel();
    cam.shake = 1;
    await wait(0.9);
    panel.current = n;
    showFloor(n);
    drawPanel();
    updateHud();
    await wait(0.9);
    cam.shake = 0;
    panel.moving = false;
    panel.lit = 0;
    panel.visited.add(n);
    drawPanel();
    updateHud();

    // Turn to the doors, open them, show the section
    girl.targetRot = FACE_DOORS;
    await cameraTo(SHOTS.doors, 1.1);
    await moveCarDoors(true, 1.1);
    showCard(FLOORS[n - 1]);

    if (n === TOP_FLOOR) {
      await wait(3.5);
      await finale();
    }
  }

  async function finale() {
    if (!duskEnv) duskEnv = skyEnvironment(DUSK.top, DUSK.bottom, DUSK.sunY);
    await fadeTo(1, 0.8);
    ui.card.hidden = true;
    where = "outside";
    activeScene = outside;
    setShot(SHOTS.finale);
    updateHud();
    fireworksOn = true;
    nextLaunch = 0.2;
    tween(3, (e) => setDusk(e));
    await fadeTo(0, 0.8);
    cameraTo(SHOTS.finaleEnd, 16);
    showFinalCard();
  }

  const STEPS = [
    { run: walkToBuilding, prompt: "Walk to the hotel" },
    { run: enterBuilding, prompt: "Go inside" },
    { run: checkIn, prompt: "Go to the reception" },
    { run: giveLuggage, prompt: "Give your suitcase to the bellboy" },
    { run: walkToElevator, prompt: "Walk to the elevator" },
    { run: enterElevator, prompt: "Get in the elevator" },
    ...FLOORS.slice(1).map((f) => ({
      run: () => rideTo(f.floor),
      prompt: f.floor === 2 ? `Ride to floor 2 · ${f.name}` : `Next floor: ${f.floor} · ${f.name}`,
    })),
  ];

  let started = false;
  let busy = false;
  let step = 0;
  let activeScene = outside;
  let resetCount = 0;

  async function advance() {
    if (!started) {
      startGame();
      return;
    }
    if (busy || step >= STEPS.length) return;
    busy = true;
    setPrompt(null);
    const runId = resetCount;
    await STEPS[step].run();
    if (runId !== resetCount) return; // the game was restarted meanwhile
    step++;
    busy = false;
    setPrompt(step < STEPS.length ? STEPS[step].prompt : null);
  }

  // The opening shot plays once after Start and after every restart
  async function playOpening() {
    const runId = resetCount;
    busy = true;
    setPrompt(null);
    await meetGirl();
    if (runId !== resetCount) return;
    busy = false;
    setPrompt(STEPS[0].prompt);
  }

  function reset() {
    resetCount++;
    tweens.length = 0; // unfinished story steps simply stop
    busy = false;
    step = 0;

    clearFireworks();
    clearBubbles();
    setDusk(0);
    where = "outside";
    activeScene = outside;
    setGirl(outside, START_SPOT, 0.2);
    giveSuitcase(girl);
    bellboy.carry = null;
    bellboy.group.position.copy(BELLBOY_SPOT);
    bellboy.walking = false;
    receptionist.armR.elbow.add(roomKey);
    roomKey.position.copy(HAND);
    roomKey.quaternion.identity();
    roomKey.visible = false;
    people.forEach((p) => {
      p.wave = 0;
      p.reach = p.typing = false;
      p.head.rotation.y = 0;
    });
    lobbyPeople.forEach((p) => {
      p.watch = false;
      p.targetRot = p.group.rotation.y = p === receptionist ? Math.PI / 2 : -Math.PI / 2;
    });
    outerDoors.forEach((d) => (d.position.x = d.userData.side * 0.5));
    carDoors.forEach((d) => (d.position.x = d.userData.side * 0.55));
    carDoorsOpen = false;
    callButton.material.color.copy(C("#777777"));

    panel.current = 1;
    panel.lit = 0;
    panel.moving = false;
    panel.visited.clear();
    drawPanel();
    showFloor(1);

    setShot(SHOTS.intro);
    cam.shake = 0;
    ui.fade.style.opacity = "0";
    ui.card.hidden = true;
    updateHud();
    setPrompt(null);
    if (started) playOpening();
  }

  function startGame() {
    started = true;
    ui.start.hidden = true;
    ui.hud.hidden = false;
    ui.restart.hidden = false;
    root.focus({ preventScroll: true });
    playOpening();
  }

  /* ======================================================================
     Input
     ====================================================================== */
  root.addEventListener("keydown", (e) => {
    if (e.code !== "Space" && e.key !== " " && e.key !== "Enter") return;
    if (e.target !== root && e.target.closest("button, a")) return; // let buttons/links work normally
    e.preventDefault(); // don't scroll the page
    advance();
  });

  root.addEventListener("click", (e) => {
    if (e.target.closest("button, a, .tower-card")) return;
    root.focus({ preventScroll: true });
    advance();
  });

  ui.startBtn.addEventListener("click", () => startGame());
  ui.restart.addEventListener("click", () => {
    reset();
    root.focus({ preventScroll: true });
  });

  /* ======================================================================
     Size, visibility and the render loop
     ====================================================================== */
  function resize() {
    const w = root.clientWidth;
    const h = root.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(root);
  resize();

  // Only animate while the game is on screen
  let onScreen = true;
  new IntersectionObserver((entries) => {
    onScreen = entries[0].isIntersecting;
  }).observe(root);

  // Slow computer? Draw fewer pixels until the animation is smooth again
  let slowTime = 0;
  let slowFrames = 0;
  function adaptQuality(realDt) {
    if (realDt > 0.25) return; // a hiccup or a background tab, not a slow computer
    slowTime += realDt;
    if (++slowFrames < 50) return;
    const ratio = renderer.getPixelRatio();
    if (slowTime / slowFrames > 1 / 26 && ratio > 0.8) {
      renderer.setPixelRatio(Math.max(0.8, ratio * 0.85));
      resize();
    }
    slowTime = slowFrames = 0;
  }

  // The graphics card needs a few seconds to prepare the hotel's inside. Doing it one material
  // per frame, while the start screen is already visible, keeps the page from freezing.
  const toPrepare = [];
  const insidePart = Object.create(inside); // same lights and reflections, but only one object to prepare
  function prepareInside() {
    const object = toPrepare.pop();
    insidePart.traverse = (callback) => callback(object);
    renderer.compile(insidePart, camera);
  }

  const clock = new THREE.Clock();
  let elapsed = 0;
  function frame() {
    requestAnimationFrame(frame);
    const realDt = clock.getDelta();
    const dt = Math.min(realDt, 0.05);
    if (!onScreen || document.hidden) return;
    if (toPrepare.length) prepareInside();
    else adaptQuality(realDt);
    elapsed += dt;

    updateTweens(dt);
    if (activeScene === outside) {
      updateWalkers(dt);
      updateBirds(elapsed);
      updateClouds(dt);
      updateFlags(elapsed);
      updateFireworks(dt);
    }
    people.forEach((p) => {
      if (p.scene === activeScene) updatePerson(p, dt, elapsed);
    });
    updateCamera(dt);
    renderMirror();
    renderer.render(activeScene, camera);
    renderer.shadowMap.autoUpdate = true;
    updateBubbles(dt);
  }

  reset();
  const seenMaterials = new Set();
  inside.traverse((object) => {
    if (!object.material || seenMaterials.has(object.material)) return;
    seenMaterials.add(object.material);
    toPrepare.push(object);
  });
  ui.hud.hidden = true;
  ui.restart.hidden = true;
  frame();
})();

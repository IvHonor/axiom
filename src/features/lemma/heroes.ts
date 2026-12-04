// Trials of the Heroes: Goals' rewards, each from a hero whose trial fits the
// achievement that earns it, from Greek, Persian, Old English and Chinese epic. Local
// geometry, canvas and shaders, nothing downloaded. The Club of Hercules is the
// centrepiece: the Nemean Lion, and the sky held up on Lemma's head.
import * as THREE from "three";
import type { Shell } from "./look";
import { add, lathe, matte, metal, tubeOf, type Point, type Ticker } from "./greatLibrary";
import { seeded, starSprites, TOWARD_CAMERA } from "./cosmos";
import { ribbonAlong, ribbonEdge, windRound } from "./wrap";

const TAU = Math.PI * 2;
const additive = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
const PASS_UV = "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";

/** A soft round glow on a plane; `rays` adds a sunburst. */
function burstDisc(color: string, size: number, rays = 0) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { tint: { value: new THREE.Color(color) }, strength: { value: 0 }, rays: { value: rays }, turn: { value: 0 } },
    vertexShader: PASS_UV,
    fragmentShader: `uniform vec3 tint; uniform float strength; uniform float rays; uniform float turn; varying vec2 vUv;
      void main() { vec2 d = vUv - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard;
        float glow = pow(1.0 - r, 2.6) + exp(-r * r * 30.0) * 0.8;
        float beams = pow(max(0.0, sin(atan(d.y, d.x) * 9.0 + turn)), 10.0) * pow(1.0 - r, 1.4) * rays;
        gl_FragColor = vec4(tint, (glow + beams) * strength); }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  mesh.rotation.x = TOWARD_CAMERA;
  return { mesh, material };
}

/** A path along a polyline at constant speed: `at(0..1)` gives a point on it. */
function walker(points: THREE.Vector3[]) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  const total = lengths[lengths.length - 1] || 1;
  return (t: number, out = new THREE.Vector3()) => {
    const want = Math.max(0, Math.min(1, t)) * total;
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < want) i++;
    const span = lengths[i] - lengths[i - 1] || 1;
    return out.lerpVectors(points[i - 1], points[i], (want - lengths[i - 1]) / span);
  };
}

/** A spark and its fading trail, riding a path. */
function spark(parent: THREE.Object3D, colour: string, size: number, trail = 4) {
  const sprites = starSprites(trail + 1, { twinkle: 0 });
  sprites.mesh.userData.keepColor = true;
  parent.add(sprites.mesh);
  for (let i = 0; i <= trail; i++) { sprites.paint(i, colour, 0); sprites.place(i, 0, 0, 0, 0); }
  sprites.commit();
  const at = new THREE.Vector3();
  return {
    /** Puts the spark at `t` along `path` (trail behind it), at `light` brightness. */
    show(path: (t: number, out?: THREE.Vector3) => THREE.Vector3, t: number, light: number, lag = 0.02) {
      for (let i = 0; i <= trail; i++) {
        path(t - i * lag, at);
        sprites.place(i, at.x, at.y, at.z + 0.004, size * (1 - i / (trail + 1.5)));
        sprites.paint(i, colour, light * (i ? 0.55 * (1 - i / (trail + 1)) : 1.4));
      }
      sprites.commit();
    },
    hide() { for (let i = 0; i <= trail; i++) sprites.place(i, 0, 0, 0, 0); sprites.commit(); },
  };
}

// ---------- The Gorgon Mask (Thought It Through) ----------

/** Snake scales, for the mask. */
function scalesTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128; canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#c9d8b8"; ctx.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 9; row++) for (let col = -1; col < 9; col++) {
    const x = col * 16 + (row % 2) * 8, y = row * 16;
    const g = ctx.createRadialGradient(x + 8, y + 4, 1, x + 8, y + 8, 11);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.7, "#b8c9a4"); g.addColorStop(1, "#5d6e4c");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 8, y + 22, x + 16, y); ctx.quadraticCurveTo(x + 8, y + 6, x, y); ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 5);
  return texture;
}

/** The gorgon mask's sculpted surface: curved round the face (gently, so the visor never shows through), brows, and Medusa's little face carved at the top. */
function gorgonRelief(x: number, y: number, carving: (x: number, y: number) => number) {
  const g = (v: number, w: number) => Math.exp(-((v / w) ** 2));
  const ax = Math.abs(x);
  const base = 0.04 - 0.58 * x * x - 0.2 * Math.max(0, -y - 0.1) ** 2;
  const brow = 0.02 * g(y - 0.17, 0.05) * g(ax - 0.2, 0.14);
  // Medusa, at the top in the middle: a little oval face, its brow, eye hollows, nose and lips.
  const mx = x / 1.45, my = (y - 0.27) / 1.45;
  const head = 0.07 * g(mx, 0.07) * g(my, 0.09);
  const hollows = -0.016 * (g(Math.abs(mx) - 0.028, 0.014) * g(my - 0.02, 0.012));
  const nose = 0.02 * g(mx, 0.01) * (my < 0.02 && my > -0.04 ? 1 : 0) * g(my + 0.01, 0.03);
  const lips = 0.009 * g(mx, 0.025) * g(my + 0.055, 0.008);
  return base + brow + head + hollows + nose + lips + carving(x, y) * 0.014;
}

/** A tube whose thickness tapers from `from` to `to` along its length, for a snake's body. */
function taperTube(curve: THREE.Curve<THREE.Vector3>, from: number, to: number, segments = 64, radial = 10) {
  const frames = curve.computeFrenetFrames(segments, false);
  const positions: number[] = [], uvs: number[] = [], index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, p = curve.getPointAt(t), r = from + (to - from) * Math.pow(t, 1.4);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * TAU, n = frames.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a));
      positions.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
      uvs.push(t * 4, j / radial);
    }
  }
  for (let i = 0; i < segments; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    index.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Medusa's mask, the trophy Perseus won by planning his way to her: a dark bronze half-mask
 * over the eyes, carved with curling scrollwork, Medusa's own face sculpted small at its
 * top, and snakes coiled all round its edges: along the brow, into spirals at the cheeks,
 * their heads rearing up at the top and the sides, swaying and flicking their tongues.
 * Every few seconds Medusa's eyes flash green and the snakes rear. The bronze takes the
 * facewear colour.
 */
export function gorgonMask(face: THREE.Object3D) {
  const BOX = { x0: -0.56, x1: 0.56, y0: -0.34, y1: 0.46 };
  const W = 512, H = Math.round(W * (BOX.y1 - BOX.y0) / (BOX.x1 - BOX.x0)), k = W / (BOX.x1 - BOX.x0);
  const px = (x: number, y: number) => [((x - BOX.x0) / (BOX.x1 - BOX.x0)) * W, ((BOX.y1 - y) / (BOX.y1 - BOX.y0)) * H] as const;
  const EYE = { x: 0.22, y: 0.045, rx: 0.11, ry: 0.105 };
  // The outline: a broad half-mask, rising to a crest at the top for Medusa, points down over the cheeks.
  const half: [number, number][] = [[0, 0.42], [0.1, 0.4], [0.22, 0.3], [0.38, 0.26], [0.5, 0.18], [0.53, 0.02], [0.48, -0.12], [0.4, -0.26], [0.32, -0.18], [0.2, -0.12], [0.1, -0.1], [0.04, -0.03], [0, -0.02]];
  const outlinePath = (ctx: CanvasRenderingContext2D) => {
    const points = [...half, ...[...half].reverse().slice(1, -1).map(([x, y]) => [-x, y] as [number, number])];
    const curve = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)).concat([new THREE.Vector2(half[0][0], half[0][1])]));
    ctx.beginPath();
    curve.getPoints(120).forEach((v, i) => { const [x, y] = px(v.x, v.y); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.closePath();
  };
  const eyes = (ctx: CanvasRenderingContext2D) => { for (const side of [-1, 1]) { const [x, y] = px(side * EYE.x, EYE.y); ctx.beginPath(); ctx.ellipse(x, y, EYE.rx * k, EYE.ry * k, side * 0.2, 0, TAU); ctx.fill(); } };
  const canvas = (draw: (ctx: CanvasRenderingContext2D) => void) => { const c = document.createElement("canvas"); c.width = W; c.height = H; draw(c.getContext("2d")!); return c; };
  // The cut-out: the mask, less the eyes.
  const cutCanvas = canvas(ctx => { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); ctx.fillStyle = "#fff"; outlinePath(ctx); ctx.fill(); ctx.fillStyle = "#000"; eyes(ctx); });
  const cut = new THREE.CanvasTexture(cutCanvas);
  // The carving: curling scrolls round the eyes and over the cheeks, and a rim round the edge.
  const carvingCanvas = canvas(ctx => {
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#fff"; ctx.lineCap = "round"; ctx.lineWidth = 0.016 * k;
    outlinePath(ctx); ctx.stroke();
    const scroll = (cx: number, cy: number, r: number, turns: number, dir: number, start: number) => {
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) { const t = i / 60, a = start + dir * t * turns * TAU, rr = r * (1 - t * 0.85); const [x, y] = px(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    };
    for (const side of [-1, 1]) {
      ctx.lineWidth = 0.012 * k;
      scroll(side * 0.36, -0.12, 0.07, 1.4, side, 0.5);
      scroll(side * 0.12, -0.06, 0.04, 1.2, -side, 2.0);
      scroll(side * 0.44, 0.12, 0.05, 1.3, -side, 4.0);
      scroll(side * 0.12, 0.22, 0.045, 1.2, side, 1.0);
      ctx.lineWidth = 0.01 * k;
      const [ex, ey] = px(side * EYE.x, EYE.y);
      ctx.beginPath(); ctx.ellipse(ex, ey, (EYE.rx + 0.025) * k, (EYE.ry + 0.025) * k, side * 0.2, 0, TAU); ctx.stroke();
    }
    ctx.filter = "blur(3px)"; ctx.drawImage(ctx.canvas, 0, 0); ctx.filter = "none";
  });
  const carvingData = carvingCanvas.getContext("2d")!.getImageData(0, 0, W, H).data;
  const carving = (x: number, y: number) => {
    const [cx, cy] = px(x, y), i = Math.min(H - 1, Math.max(0, Math.round(cy))) * W + Math.min(W - 1, Math.max(0, Math.round(cx)));
    return carvingData[i * 4] / 255;
  };
  const relief = (x: number, y: number) => gorgonRelief(x, y, carving);
  const geometry = new THREE.PlaneGeometry(BOX.x1 - BOX.x0, BOX.y1 - BOX.y0, 140, 110);
  geometry.translate((BOX.x0 + BOX.x1) / 2, (BOX.y0 + BOX.y1) / 2, 0);
  const pos = geometry.getAttribute("position");
  for (let i = 0; i < pos.count; i++) pos.setZ(i, relief(pos.getX(i), pos.getY(i)));
  geometry.computeVertexNormals();
  // The bronze: darker in the hollows of the carving, so it reads.
  const shade = new THREE.CanvasTexture(canvas(ctx => {
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.45; ctx.filter = "invert(1) blur(2px)"; ctx.drawImage(carvingCanvas, 0, 0);
  }));
  shade.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.MeshStandardMaterial({ color: "#5a554a", map: shade, alphaMap: cut, alphaTest: 0.5, metalness: 0.45, roughness: 0.42, emissive: "#14120e", emissiveIntensity: 0.4, side: THREE.DoubleSide });
  add(face, geometry, plate);
  add(face, geometry, plate, 0, 0, -0.016).scale.set(1.004, 1.004, 1);
  // Medusa's eyes, which glow with her gaze, and a flash round Lemma's.
  const gaze = new THREE.MeshBasicMaterial({ color: "#3dff7a", transparent: true, opacity: 0 });
  for (const side of [-1, 1]) add(face, new THREE.SphereGeometry(0.012, 8, 6), gaze, side * 0.04, 0.3, relief(side * 0.04, 0.3) + 0.004).userData.keepColor = true;
  const stares: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const stare = add(face, new THREE.CircleGeometry(0.17, 24), additive("#5dff9a", 0), side * EYE.x, EYE.y, relief(side * EYE.x, EYE.y + 0.12) + 0.04);
    stare.userData.keepColor = true;
    stares.push(stare);
  }
  // The snakes, coiled round the mask: their bodies laid just proud of its surface.
  const skin = new THREE.MeshStandardMaterial({ color: "#5a554a", map: scalesTexture(), metalness: 0.4, roughness: 0.45, emissive: "#14120e", emissiveIntensity: 0.4 });
  const on = (x: number, y: number, lift: number) => new THREE.Vector3(x, y, relief(x, y) + lift);
  const paths: { points: THREE.Vector3[]; head: boolean; rear: number; thick: number }[] = [];
  /** A tight coil, as a list of points: round `turns` times, shrinking inwards. */
  const spiral = (cx: number, cy: number, r: number, turns: number, start: number, dir: number, lift: number) => Array.from({ length: 16 }, (_, i) => {
    const t = i / 15, a = start + dir * t * turns * TAU, rr = r * (1 - t * 0.7);
    return on(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.9, lift + t * 0.015);
  });
  for (const side of [-1, 1]) {
    // A crown of snakes weaving over the top: up from the brow, over, down, and up again to a rearing head.
    paths.push({ points: [on(side * 0.1, 0.36, 0.02), on(side * 0.16, 0.5, 0.05), on(side * 0.26, 0.54, 0.05), on(side * 0.32, 0.42, 0.04), on(side * 0.4, 0.4, 0.04), on(side * 0.46, 0.5, 0.07), on(side * 0.43, 0.6, 0.11)], head: true, rear: 0.8, thick: 1 });
    paths.push({ points: [on(side * 0.2, 0.32, 0.02), on(side * 0.3, 0.38, 0.06), on(side * 0.38, 0.3, 0.05), on(side * 0.47, 0.3, 0.05), on(side * 0.55, 0.38, 0.08), on(side * 0.6, 0.45, 0.12)], head: true, rear: 0.6, thick: 0.85 });
    // Down the outer edge, its head rearing out at the side.
    paths.push({ points: [on(side * 0.5, 0.22, 0.03), on(side * 0.56, 0.1, 0.04), on(side * 0.55, -0.02, 0.04), on(side * 0.6, -0.08, 0.07), on(side * 0.67, -0.02, 0.11)], head: true, rear: 0.5, thick: 0.95 });
    // A tail coiled tight on the cheek point.
    paths.push({ points: [on(side * 0.5, -0.08, 0.03), on(side * 0.46, -0.16, 0.03), ...spiral(side * 0.37, -0.2, 0.07, 1.6, side > 0 ? 0 : Math.PI, -side, 0.035)], head: false, rear: 0, thick: 0.9 });
    // A small one curling round Medusa, its head turned in to her.
    paths.push({ points: [on(side * 0.12, 0.26, 0.03), on(side * 0.16, 0.38, 0.04), on(side * 0.1, 0.46, 0.06), on(side * 0.04, 0.44, 0.08)], head: true, rear: 0.3, thick: 0.6 });
  }
  // The big one rearing up from behind Medusa's head.
  paths.push({ points: [on(0, 0.36, -0.01), on(0.05, 0.48, 0.05), on(-0.03, 0.58, 0.1), on(0.02, 0.66, 0.16)], head: true, rear: 1, thick: 1.15 });
  const eyeGlint = new THREE.MeshBasicMaterial({ color: "#ffd84a" }), tongue = new THREE.MeshBasicMaterial({ color: "#d1203a" });
  const heads = paths.flatMap(({ points, head: hasHead, rear, thick }, i) => {
    const curve = new THREE.CatmullRomCurve3(points);
    add(face, taperTube(curve, 0.048 * thick, (hasHead ? 0.026 : 0.006) * thick, 80), skin);
    if (!hasHead) return [];
    // The head at the end of the body, looking on along it and a little out.
    const end = curve.getPointAt(1), tangent = curve.getTangentAt(1);
    const pivot = new THREE.Group();
    pivot.position.copy(end);
    pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent.clone().add(new THREE.Vector3(0, 0, 0.6)).normalize());
    face.add(pivot);
    const head = new THREE.Group();
    pivot.add(head);
    head.scale.setScalar(1.35 * thick);
    const skull = add(head, new THREE.SphereGeometry(1, 16, 12), skin, 0, 0, 0.02);
    skull.scale.set(0.036, 0.026, 0.05);
    const jaw = add(head, new THREE.SphereGeometry(1, 12, 8), skin, 0, -0.014, 0.025);
    jaw.scale.set(0.028, 0.012, 0.042);
    for (const s of [-1, 1]) add(head, new THREE.SphereGeometry(0.0075, 8, 6), eyeGlint, s * 0.024, 0.012, 0.036).userData.keepColor = true;
    const fork = add(head, new THREE.ConeGeometry(0.004, 0.05, 4), tongue, 0, -0.008, 0.08);
    fork.rotation.x = Math.PI / 2;
    fork.userData.keepColor = true;
    return [{ head, jaw, fork, phase: i * 1.7, rear }];
  });
  return {
    skin,
    plate,
    tickers: [(time: number) => {
      // The gaze: every seven seconds Medusa's eyes flash green, and the snakes rear up.
      const k = time % 7, flash = k > 5.6 && k < 6.4 ? Math.sin(((k - 5.6) / 0.8) * Math.PI) : 0;
      gaze.opacity = 0.15 + flash * 0.85;
      stares.forEach(stare => { (stare.material as THREE.MeshBasicMaterial).opacity = flash * 0.45; stare.scale.setScalar(0.6 + flash * 0.5); });
      for (const { head, jaw, fork, phase, rear } of heads) {
        head.rotation.set(Math.sin(time * 1.3 + phase) * 0.18 - flash * 0.5 * rear, Math.sin(time * 0.9 + phase) * 0.3, 0);
        head.position.z = flash * 0.03 * rear;
        jaw.rotation.x = 0.1 + flash * 0.5;
        const flick = (time * 1.1 + phase) % 2.2;
        fork.visible = flick < 0.35 || flash > 0.3;
        fork.scale.y = 0.6 + Math.sin(time * 30) * 0.4;
      }
    }] as Ticker[],
  };
}

// ---------- Crown of Jamshid (Well Rounded) ----------

function starGlobeTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const sky = ctx.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, "#162a6e"); sky.addColorStop(0.5, "#1f3c94"); sky.addColorStop(1, "#14245c");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 256, 128);
  const random = seeded(17);
  ctx.fillStyle = "#ffd77a";
  for (let i = 0; i < 46; i++) {
    const x = random() * 256, y = 12 + random() * 104, r = 1 + random() * 2.2;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, rr = k % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.fill();
  }
  ctx.strokeStyle = "#e6b955"; ctx.lineWidth = 2;
  for (const y of [40, 88]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * The crown of Jamshid, who mastered every craft: a Persian crown of gold with stepped
 * battlements and rows of pearls, great wings rising either side, a starry globe in a
 * crescent moon above, and diadem ribbons streaming behind. `plate` takes the headwear colour.
 */
export function jamshidCrown(hat: THREE.Object3D, plate: THREE.Material): Ticker[] {
  const RADIUS = 0.52;
  const pearl = new THREE.MeshStandardMaterial({ color: "#f6efe2", roughness: 0.25, metalness: 0.1 });
  const ruby = new THREE.MeshStandardMaterial({ color: "#b8142e", emissive: "#5a0612", emissiveIntensity: 0.6, roughness: 0.18, metalness: 0.2 });
  const emerald = new THREE.MeshStandardMaterial({ color: "#11916a", emissive: "#04402c", emissiveIntensity: 0.6, roughness: 0.18, metalness: 0.2 });
  const velvet = matte("#7a1730", 0.9);
  add(hat, lathe([[0.505, -0.035], [0.535, -0.035], [0.548, 0.0], [0.548, 0.11], [0.535, 0.145], [0.512, 0.145]], 64), plate);
  // The velvet cap inside, rising to a dome.
  const cap = add(hat, new THREE.SphereGeometry(0.5, 32, 14, 0, TAU, 0, Math.PI / 2), velvet, 0, 0.08, 0);
  cap.scale.y = 0.58;
  cap.userData.keepColor = true;
  const bead = new THREE.SphereGeometry(0.014, 8, 6);
  for (const [y, count] of [[-0.03, 44], [0.14, 44]] as const) for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU;
    add(hat, bead, pearl, Math.sin(a) * 0.552, y, Math.cos(a) * 0.552).userData.keepColor = true;
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const gem = add(hat, new THREE.OctahedronGeometry(0.034), i % 2 ? emerald : ruby, Math.sin(a) * 0.556, 0.055, Math.cos(a) * 0.556);
    gem.rotation.y = a; gem.scale.set(0.8, 1, 0.45);
    gem.userData.keepColor = true;
  }
  // Stepped battlements, three tiers each, round the top of the band.
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    const merlon = new THREE.Group();
    merlon.position.set(Math.sin(a) * RADIUS * 1.04, 0.145, Math.cos(a) * RADIUS * 1.04);
    merlon.rotation.y = a;
    hat.add(merlon);
    [[0.22, 0.05], [0.15, 0.05], [0.08, 0.055]].forEach(([w, h], tier) => add(merlon, new THREE.BoxGeometry(w, h, 0.03), plate, 0, tier * 0.05 + h / 2, 0));
  }
  // The great wings, rising either side, each feather catching the light in turn.
  const featherMaterials: THREE.MeshStandardMaterial[] = [];
  const feather = new THREE.Shape();
  feather.moveTo(-0.025, 0); feather.quadraticCurveTo(-0.04, 0.2, 0, 0.34); feather.quadraticCurveTo(0.04, 0.2, 0.025, 0); feather.closePath();
  const featherGeometry = new THREE.ExtrudeGeometry(feather, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1, curveSegments: 10 });
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(side * 0.5, 0.1, -0.02);
    wing.rotation.y = side * 0.45;
    hat.add(wing);
    for (let i = 0; i < 7; i++) {
      const material = new THREE.MeshStandardMaterial({ color: "#f0cc6a", emissive: "#a8741c", emissiveIntensity: 0.25, metalness: 0.6, roughness: 0.28 });
      featherMaterials.push(material);
      const piece = add(wing, featherGeometry, material, 0, 0, -i * 0.004);
      piece.rotation.z = -side * (0.12 + i * 0.2);
      piece.position.x = side * i * 0.012;
      piece.scale.setScalar(1.15 - i * 0.07);
      piece.userData.keepColor = true;
    }
  }
  // The starry globe in its crescent moon.
  const globe = add(hat, new THREE.SphereGeometry(0.11, 28, 18), new THREE.MeshStandardMaterial({ map: starGlobeTexture(), roughness: 0.45, emissive: "#0b1640", emissiveIntensity: 0.6 }), 0, 0.52, 0);
  globe.userData.keepColor = true;
  const crescent = add(hat, new THREE.TorusGeometry(0.125, 0.022, 10, 40, Math.PI), plate, 0, 0.52, 0);
  crescent.rotation.z = Math.PI;
  add(hat, new THREE.CylinderGeometry(0.012, 0.02, 0.1, 10), plate, 0, 0.38, 0);
  // Diadem ribbons, streaming behind.
  const silk = new THREE.MeshStandardMaterial({ color: "#2a46a0", roughness: 0.45, side: THREE.DoubleSide });
  const ribbons = [-1, 1].map((side) => {
    const geometry = new THREE.PlaneGeometry(0.055, 0.5, 1, 16);
    const ribbon = add(hat, geometry, silk, side * 0.05, 0.06, -0.55);
    ribbon.userData.keepColor = true;
    return { geometry, side };
  });
  const flutter = (time: number) => {
    for (const { geometry, side } of ribbons) {
      const at = geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < at.count; i++) {
        const s = Math.floor(i / 2) / 16, edge = (i % 2) - 0.5;
        const wave = Math.sin(time * 3.2 - s * 7 + side) * 0.05 * s;
        at.setXYZ(i, edge * 0.055 + side * s * 0.08, -s * 0.4 + wave * 0.4, -s * 0.22 + wave);
      }
      at.needsUpdate = true;
      geometry.computeVertexNormals();
    }
  };
  flutter(0);
  return [(time) => {
    globe.rotation.y = time * 0.35;
    flutter(time);
    const sweep = (time * 0.45) % 1.6;
    featherMaterials.forEach((material, i) => { material.emissiveIntensity = 0.22 + Math.exp(-Math.pow(((i % 7) / 6 - sweep + 0.3) * 5, 2)) * 0.9; });
  }];
}

// ---------- Ariadne's Thread (Stepping Stones) ----------

/**
 * How the thread winds round each body: how low it crosses the front (clear of the face),
 * how high it rises behind, how far apart its turns are, and how many turns it makes (whole
 * ones, starting and ending behind, so no end shows).
 */
const WRAP_FIT: Record<Shell, { front: number; back: number; spread: number; turns: number }> = {
  orb: { front: -0.56, back: 0.08, spread: 0.06, turns: 3 },
  prism: { front: -0.57, back: 0.02, spread: 0.06, turns: 3 },
  pyramid: { front: -0.76, back: -0.42, spread: 0.036, turns: 3 },
  drop: { front: -0.47, back: 0.06, spread: 0.052, turns: 3 },
};

/**
 * The thread Ariadne gave Theseus to find his way out of the Labyrinth, spun from gold:
 * wound round Lemma in loose turns, glowing, with light running along it and glints
 * catching here and there. Both its ends are tucked away behind. `cloth` (the thread)
 * takes the neckwear colour.
 */
export function ariadneThread(neck: THREE.Object3D, cloth: THREE.Material, shape: Shell, shell: THREE.BufferGeometry): Ticker[] {
  const fit = WRAP_FIT[shape], mid = (fit.front + fit.back) / 2, swing = (fit.back - fit.front) / 2;
  const offset = neck.position.clone();
  // From behind, round and round, back to behind: each turn a little lower, and tipped a little differently.
  const end = fit.turns * TAU - Math.PI;
  const height = (a: number) => mid - swing * Math.cos(a - 0.35 * Math.sin(a / fit.turns)) - fit.spread * ((a + Math.PI) / TAU - fit.turns / 2);
  const wound = windRound(shell, height, -Math.PI, end, 0.018, Math.round(fit.turns * 110));
  const points = wound.map(p => p.point.clone().sub(offset));
  const curve = new THREE.CatmullRomCurve3(points);
  add(neck, new THREE.TubeGeometry(curve, points.length * 2, 0.0075, 6, false), cloth);
  // The glow round it, with light running along it.
  const glowMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, tint: { value: new THREE.Color("#ffc65a") } },
    vertexShader: `varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vNormal = normalize(normalMatrix * normal); vView = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float time; uniform vec3 tint; varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      void main() { float facing = pow(abs(dot(normalize(vNormal), normalize(vView))), 1.5);
        float run = exp(-pow((fract(vUv.x * 5.0 - time * 0.3) - 0.5) * 12.0, 2.0));
        gl_FragColor = vec4(mix(tint, vec3(1.0, 0.96, 0.85), run * 0.6), facing * (0.28 + run * 0.85)); }`,
  });
  const glow = add(neck, new THREE.TubeGeometry(curve, points.length * 2, 0.022, 8, false), glowMaterial);
  glow.userData.keepColor = true;
  // Glints catching the light along it.
  const GLINTS = 16, glints = starSprites(GLINTS, { twinkle: 0.9, billboard: true });
  glints.mesh.userData.keepColor = true;
  neck.add(glints.mesh);
  const random = seeded(29);
  for (let i = 0; i < GLINTS; i++) {
    const p = curve.getPointAt(0.03 + random() * 0.94);
    glints.place(i, p.x, p.y, p.z + 0.01, 0.05 + random() * 0.04);
    glints.paint(i, "#fff1c4", 0.9);
  }
  glints.commit();
  const thread = cloth as THREE.MeshStandardMaterial, warm = new THREE.Color("#ffb347");
  return [(time) => {
    glowMaterial.uniforms.time.value = time;
    glowMaterial.uniforms.tint.value.copy(thread.color).lerp(warm, 0.35);
    glints.material.uniforms.time.value = time;
  }];
}

// ---------- Beowulf's Boar Helm (Checking In) ----------

/** The stamped gold panels round the brow band: warriors, dancers, a rider and a boar, framed and riveted. */
function panelTexture() {
  const W = 1024, H = 128;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const gold = ctx.createLinearGradient(0, 0, 0, H);
  gold.addColorStop(0, "#f3d58a"); gold.addColorStop(0.5, "#d7a94e"); gold.addColorStop(1, "#b98a35");
  ctx.fillStyle = gold; ctx.fillRect(0, 0, W, H);
  const line = "#6b4a1a";
  ctx.strokeStyle = line; ctx.fillStyle = line; ctx.lineCap = "round"; ctx.lineJoin = "round";
  const person = (x: number, h: number, pose: number) => {
    const base = H - 22;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, base - h, h * 0.12, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, base - h * 0.88); ctx.lineTo(x, base - h * 0.42); ctx.moveTo(x, base - h * 0.42); ctx.lineTo(x - h * 0.16, base); ctx.moveTo(x, base - h * 0.42); ctx.lineTo(x + h * 0.16, base); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - h * 0.28, base - h * (0.5 + pose)); ctx.lineTo(x, base - h * 0.75); ctx.lineTo(x + h * 0.28, base - h * (0.5 - pose)); ctx.stroke();
  };
  for (let i = 0; i < 6; i++) {
    const x0 = i * (W / 6) + 8, w = W / 6 - 16;
    // The frame, its rivets, and hatching for texture.
    ctx.lineWidth = 4; ctx.strokeRect(x0, 10, w, H - 20);
    ctx.lineWidth = 1.5; ctx.strokeRect(x0 + 7, 17, w - 14, H - 34);
    for (const [rx, ry] of [[x0 + 4, 14], [x0 + w - 4, 14], [x0 + 4, H - 14], [x0 + w - 4, H - 14]]) { ctx.beginPath(); ctx.arc(rx, ry, 4, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 0.25; ctx.lineWidth = 1;
    for (let k = 0; k < 10; k++) { ctx.beginPath(); ctx.moveTo(x0 + 10 + k * 3, H - 24); ctx.lineTo(x0 + 18 + k * 3, H - 32); ctx.stroke(); }
    ctx.globalAlpha = 1;
    const cx = x0 + w / 2;
    if (i % 3 === 0) {
      // Two warriors with spears.
      person(cx - 22, 70, 0.1); person(cx + 22, 70, -0.1);
      ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(cx - 36, H - 22); ctx.lineTo(cx - 30, 22); ctx.moveTo(cx + 36, H - 22); ctx.lineTo(cx + 30, 22); ctx.stroke();
    } else if (i % 3 === 1) {
      // A dancer in a horned helm.
      person(cx, 74, 0.25);
      ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(cx - 4, H - 104); ctx.quadraticCurveTo(cx - 22, H - 118, cx - 14, H - 96); ctx.moveTo(cx + 4, H - 104); ctx.quadraticCurveTo(cx + 22, H - 118, cx + 14, H - 96); ctx.stroke();
    } else {
      // A rider, and the boar.
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, H - 50, 34, 14, 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 30, H - 56); ctx.lineTo(cx + 44, H - 72); ctx.stroke();
      for (const lx of [-22, -10, 12, 24]) { ctx.beginPath(); ctx.moveTo(cx + lx, H - 40); ctx.lineTo(cx + lx, H - 22); ctx.stroke(); }
      person(cx - 2, 46, 0.2);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/** Long black horsehair, frayed at the ends. */
function horsehairTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64; canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const random = seeded(5);
  for (let i = 0; i < 140; i++) {
    const x = random() * 64, end = 150 + random() * 106, shade = 40 + Math.floor(random() * 110);
    ctx.strokeStyle = `rgba(${shade},${shade},${shade + 4},${0.6 + random() * 0.4})`;
    ctx.lineWidth = 0.8 + random() * 1.4;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + (random() - 0.5) * 10, end / 2, x + (random() - 0.5) * 16, end); ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Where the cheek guards hang on each body, so they sit just outside it. */
const CHEEK_FIT: Record<Shell, { radius: number; flare: number } | null> = {
  orb: { radius: 0.63, flare: 0.42 },
  prism: null,
  pyramid: null,
  drop: { radius: 0.62, flare: 0.3 },
};

/**
 * An Old English helm like the ones in Beowulf, whose boars "kept watch" over the warriors
 * who wore them, after the great helms found at Sutton Hoo and Pioneer: an iron dome bound
 * by a gold crest studded in white, with a bronze boar at its brow that turns to look about,
 * garnet eyes glowing as it watches; a black horsehair plume streaming back from the crest;
 * a brow band of stamped gold panels (warriors, a dancer in a horned helm, a rider); gold
 * straps, gold brows ending in beasts' heads, and riveted cheek guards. `plate` (the iron)
 * takes the headwear colour.
 */
export function boarHelm(hat: THREE.Object3D, plate: THREE.Material, shape: Shell): Ticker[] {
  const gold = metal("#e2b65c", "#6a4a14", 0.3), bronze = metal("#d2a253", "#5a3a12", 0.25), dark = matte("#2a1a10", 0.6);
  const garnet = new THREE.MeshStandardMaterial({ color: "#a3122a", emissive: "#ff2236", emissiveIntensity: 0.5, roughness: 0.15, metalness: 0.2 });
  const pearl = new THREE.MeshStandardMaterial({ color: "#f4efe6", roughness: 0.3 }), tusk = matte("#f2ead6", 0.4);
  const profile = [[0.6, 0.0], [0.606, 0.1], [0.57, 0.3], [0.46, 0.48], [0.27, 0.6], [0, 0.645]];
  add(hat, lathe(profile, 56), plate);
  const dome = new THREE.SplineCurve(profile.map(([x, y]) => new THREE.Vector2(x, y)));
  const along = (a: number, u: number, lift: number): Point => { const p = dome.getPoint(u); return [Math.sin(a) * (p.x + lift), p.y + lift * 0.6, Math.cos(a) * (p.x + lift)]; };
  const rivet = new THREE.SphereGeometry(0.012, 8, 6);

  // The brow band of stamped panels, with gold rims.
  const panels = new THREE.MeshStandardMaterial({ map: panelTexture(), metalness: 0.65, roughness: 0.32, emissive: "#3a2808", emissiveIntensity: 0.3 });
  const band = add(hat, new THREE.CylinderGeometry(0.614, 0.616, 0.17, 72, 1, true), panels, 0, 0.12, 0);
  band.userData.keepColor = true;
  for (const y of [0.035, 0.205]) add(hat, new THREE.TorusGeometry(0.618, 0.016, 8, 80), gold, 0, y, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; add(hat, rivet, gold, Math.sin(a) * 0.632, 0.035, Math.cos(a) * 0.632); }
  // The crest from brow to nape, studded in white, and straps down each side.
  const crestPoints = [...Array.from({ length: 10 }, (_, j) => along(0, 0.3 + (j / 9) * 0.7, 0.03)), ...Array.from({ length: 10 }, (_, j) => along(Math.PI, 1 - (j / 9) * 0.7, 0.03))];
  add(hat, tubeOf(crestPoints, 0.032, 80), gold);
  crestPoints.forEach((p, j) => { if (j % 2 === 0 && j > 1 && j < 18) add(hat, new THREE.SphereGeometry(0.014, 10, 8), pearl, p[0], p[1] + 0.03, p[2]); });
  for (const a of [Math.PI / 2, -Math.PI / 2]) {
    add(hat, tubeOf(Array.from({ length: 10 }, (_, j) => along(a, 0.3 + (j / 9) * 0.7, 0.012)), 0.024, 40), gold);
    for (let j = 0; j < 4; j++) add(hat, rivet, gold, ...along(a, 0.36 + j * 0.17, 0.034));
  }
  // Gold brows over the face, each ending in a curled beast's head, a garnet where they meet.
  for (const side of [-1, 1]) {
    const brow: Point[] = [[side * 0.03, 0.03, 0.62], [side * 0.18, 0.01, 0.6], [side * 0.34, -0.01, 0.52], [side * 0.43, 0.0, 0.44]];
    add(hat, tubeOf(brow, 0.02, 24), gold);
    const curl = add(hat, new THREE.TorusGeometry(0.032, 0.012, 8, 20, Math.PI * 1.5), gold, side * 0.45, 0.03, 0.43);
    curl.rotation.y = side * 0.9;
    add(hat, new THREE.SphereGeometry(0.008, 6, 5), garnet, side * 0.47, 0.05, 0.45);
  }
  add(hat, new THREE.OctahedronGeometry(0.024), garnet, 0, 0.035, 0.64).scale.z = 0.5;
  // Cheek guards, riveted and gold-edged, where the body leaves room for them.
  const cheek = CHEEK_FIT[shape];
  if (cheek) for (const side of [-1, 1]) {
    const guard = new THREE.Group();
    const a = side * 1.2;
    guard.position.set(Math.sin(a) * cheek.radius, 0.03, Math.cos(a) * cheek.radius);
    guard.rotation.set(0, a, 0, "YXZ");
    guard.rotateX(-cheek.flare);
    hat.add(guard);
    const outline = new THREE.Shape();
    outline.moveTo(-0.1, 0); outline.lineTo(0.1, 0); outline.quadraticCurveTo(0.1, -0.22, 0.03, -0.3); outline.lineTo(-0.07, -0.26); outline.quadraticCurveTo(-0.1, -0.12, -0.1, 0);
    add(guard, new THREE.ExtrudeGeometry(outline, { depth: 0.012, bevelEnabled: false, curveSegments: 10 }), plate);
    const edge = outline.getPoints(24).map(p => [p.x, p.y, 0.014] as Point);
    add(guard, tubeOf(edge, 0.01, 60, true), gold);
    for (const [x, y] of [[-0.06, -0.04], [0.06, -0.04], [0.02, -0.24]]) add(guard, rivet, gold, x, y, 0.018);
    const knot = add(guard, new THREE.TorusGeometry(0.035, 0.008, 6, 24), gold, 0, -0.13, 0.016);
    knot.scale.y = 1.4;
  }
  // The boar at the brow of the crest.
  const boar = new THREE.Group();
  boar.position.set(...along(0, 0.62, 0.05));
  hat.add(boar);
  const torso = add(boar, new THREE.SphereGeometry(1, 18, 12), bronze, 0, 0.06, -0.04);
  torso.scale.set(0.075, 0.065, 0.14);
  const head = new THREE.Group();
  head.position.set(0, 0.07, 0.1);
  boar.add(head);
  add(head, new THREE.SphereGeometry(0.058, 14, 10), bronze).scale.set(0.9, 0.95, 1.1);
  const snout = add(head, new THREE.ConeGeometry(0.045, 0.1, 10), bronze, 0, -0.012, 0.07);
  snout.rotation.x = Math.PI / 2;
  add(head, new THREE.CylinderGeometry(0.024, 0.024, 0.012, 12), dark, 0, -0.012, 0.12).rotation.x = Math.PI / 2;
  const eyes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    eyes.push(add(head, new THREE.SphereGeometry(0.011, 8, 6), garnet, side * 0.034, 0.02, 0.04));
    const ear = add(head, new THREE.ConeGeometry(0.018, 0.045, 6), bronze, side * 0.032, 0.058, -0.01);
    ear.rotation.z = side * -0.4;
    // Great tusks, sweeping up past the snout.
    const fang = add(head, tubeOf([[side * 0.03, -0.02, 0.09], [side * 0.05, 0.0, 0.12], [side * 0.045, 0.05, 0.13]], 0.007, 10), tusk);
    fang.userData.keepColor = true;
  }
  for (let i = 0; i < 8; i++) add(boar, new THREE.ConeGeometry(0.01, 0.045, 5), bronze, 0, 0.13 - Math.abs(i - 2) * 0.004, 0.05 - i * 0.025).rotation.x = -0.3;
  boar.scale.setScalar(1.65);
  // The plume: a tall brush of horsehair standing along the crest, sweeping back, and
  // streaming on down the back of the helm, swaying.
  const hair = new THREE.MeshStandardMaterial({ map: horsehairTexture(), transparent: true, alphaTest: 0.12, side: THREE.DoubleSide, roughness: 0.45, color: "#9496a4", emissive: "#15161c", emissiveIntensity: 0.6 });
  const RIDGE = 22, UP = 8;
  const brush = new THREE.PlaneGeometry(1, 1, RIDGE, UP);
  const brushMesh = add(hat, brush, hair);
  brushMesh.userData.keepColor = true;
  const ridge = Array.from({ length: RIDGE + 1 }, (_, i) => {
    // From just behind the boar, over the top, to the nape.
    const t = i / RIDGE, a = t < 0.35 ? 0 : Math.PI, u = t < 0.35 ? 0.62 + (t / 0.35) * 0.38 : 1 - ((t - 0.35) / 0.65) * 0.62;
    return { root: new THREE.Vector3(...along(a, u, 0.05)), height: 0.28 * Math.sin(Math.min(1, t * 1.6 + 0.15) * Math.PI * 0.5) * (1 - t * 0.35) };
  });
  const tails = Array.from({ length: 7 }, (_, i) => {
    const u = 0.62 - i * 0.05, root = new THREE.Vector3(...along(Math.PI, u, 0.05));
    const geometry = new THREE.PlaneGeometry(0.2, 1, 1, 14);
    add(hat, geometry, hair).userData.keepColor = true;
    return { geometry, root, length: 0.42 + (i % 3) * 0.08, lean: ((i % 3) - 1) * 0.05, phase: i * 0.8 };
  });
  const flow = (time: number) => {
    const p = brush.getAttribute("position") as THREE.BufferAttribute;
    for (let j = 0; j <= UP; j++) for (let i = 0; i <= RIDGE; i++) {
      const { root, height } = ridge[i], up = 1 - j / UP, sway = Math.sin(time * 1.8 - i * 0.3) * 0.02 * up;
      p.setXYZ(j * (RIDGE + 1) + i, root.x + sway, root.y + up * height, root.z - up * height * 0.55 - up * up * 0.05);
    }
    p.needsUpdate = true;
    for (const { geometry, root, length, lean, phase } of tails) {
      const q = geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < q.count; i++) {
        const s = Math.floor(i / 2) / 14, edge = (i % 2) - 0.5;
        const wave = Math.sin(time * 2.2 - s * 4 + phase) * 0.035 * s;
        q.setXYZ(i, root.x + edge * (0.2 - s * 0.08) + lean * s + wave * 0.6, root.y - s * length * 0.9, root.z - 0.06 - s * length * 0.45 + wave - s * s * 0.06);
      }
      q.needsUpdate = true;
    }
  };
  flow(0);
  // It looks left, holds, looks right, holds, and faces front, eyes glowing as it watches.
  const look = (t: number) => {
    const k = t % 9;
    const s = (a: number, b: number) => THREE.MathUtils.smoothstep(k, a, b);
    return 0.55 * s(0.5, 1.4) - 0.55 * s(3, 3.8) - 0.55 * s(4.5, 5.5) + 0.55 * s(7, 7.8);
  };
  return [(time) => {
    head.rotation.y = look(time);
    head.rotation.x = Math.sin(time * 0.9) * 0.05;
    const watch = Math.max(0, 1 - Math.abs(head.rotation.y) / 0.2);
    garnet.emissiveIntensity = 0.45 + watch * (0.8 + Math.sin(time * 6) * 0.25);
    eyes.forEach(eye => eye.scale.setScalar(1 + watch * 0.3));
    flow(time);
  }];
}

// ---------- Gawain's Green Girdle (Right on Time) ----------

/**
 * How the sash winds round each body, as a tilted loop: its middle height, how much
 * higher it rides on the right than the left, and how much lower in front than behind
 * (keeping it under the face).
 */
const GIRDLE_FIT: Record<Shell, { mid: number; tilt: number; dip: number }> = {
  orb: { mid: -0.4, tilt: 0.3, dip: 0.13 },
  prism: { mid: -0.42, tilt: 0.3, dip: 0.13 },
  pyramid: { mid: -0.66, tilt: 0.17, dip: 0.12 },
  drop: { mid: -0.3, tilt: 0.25, dip: 0.11 },
};

/**
 * The green silk girdle Sir Gawain wore as a sash after keeping his appointment with
 * the Green Knight, a year and a day later, to the hour: worn all the way round,
 * gold-edged, with the gold pentangle of his shield on a red badge (a spark tracing its
 * endless knot), a light sliding along the silk, and a knot at the hip with its ends
 * swaying. `cloth` takes the neckwear colour.
 */
export function greenGirdle(neck: THREE.Object3D, cloth: THREE.Material, shape: Shell, shell: THREE.BufferGeometry): Ticker[] {
  const fit = GIRDLE_FIT[shape];
  const offset = neck.position.clone();
  const height = (a: number) => fit.mid + fit.tilt * Math.sin(a) - fit.dip * Math.cos(a);
  const path = windRound(shell, height, -Math.PI, Math.PI + 0.02, 0.016, 180);
  const sash = ribbonAlong(path, 0.11, offset);
  add(neck, sash, cloth);
  const gold = metal("#ecc66e", "#7a5418", 0.4);
  for (const s of [-1, 1]) add(neck, tubeOf(ribbonEdge(path, s * 0.05, offset).map(p => [p.x, p.y, p.z] as Point), 0.0055, 240), gold).userData.keepColor = true;
  const nearest = (angle: number) => path[Math.round(((angle + Math.PI) / (TAU + 0.02)) * (path.length - 1))];
  // A light sliding along the silk.
  const sheen = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader: PASS_UV,
    fragmentShader: `uniform float time; varying vec2 vUv;
      void main() { float sweep = fract(time * 0.16) * 1.6 - 0.3;
        float a = exp(-pow((vUv.x - sweep - (vUv.y - 0.5) * 0.15) * 9.0, 2.0)) * 0.32;
        gl_FragColor = vec4(vec3(0.85, 1.0, 0.8), a); }`,
  });
  const shine = add(neck, sash, sheen);
  shine.userData.keepColor = true;
  shine.renderOrder = 2;
  // The pentangle badge, at the front.
  const at = nearest(0.28);
  const badge = new THREE.Group();
  badge.position.copy(at.point).sub(offset).addScaledVector(at.normal, 0.012);
  badge.lookAt(badge.position.clone().add(at.normal));
  neck.add(badge);
  const field = add(badge, new THREE.CylinderGeometry(0.064, 0.064, 0.012, 36), new THREE.MeshStandardMaterial({ color: "#a01822", emissive: "#3a0508", emissiveIntensity: 0.4, roughness: 0.35 }));
  field.rotation.x = Math.PI / 2;
  field.userData.keepColor = true;
  add(badge, new THREE.TorusGeometry(0.064, 0.006, 8, 40), gold).userData.keepColor = true;
  const corners = Array.from({ length: 5 }, (_, i) => { const a = Math.PI / 2 + (i * TAU) / 5; return new THREE.Vector3(Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.009); });
  const knot = [0, 2, 4, 1, 3, 0].map(i => corners[i]);
  for (let i = 0; i < 5; i++) add(badge, tubeOf([knot[i], knot[i + 1]].map(p => [p.x, p.y, p.z] as Point), 0.0045, 2), gold).userData.keepColor = true;
  const tracer = spark(badge, "#fff2b8", 0.032, 5), endless = walker(knot);
  // The knot at the left hip, and its two ends.
  const end = nearest(-0.95);
  const tie = new THREE.Group();
  tie.position.copy(end.point).sub(offset).addScaledVector(end.normal, 0.01);
  neck.add(tie);
  add(tie, new THREE.SphereGeometry(0.05, 14, 10), cloth).scale.set(1.1, 0.8, 0.6);
  const tails = [-1, 1].map((side) => {
    const geometry = new THREE.PlaneGeometry(0.06, 0.26, 1, 10);
    add(tie, geometry, cloth).position.z = 0.01;
    return { geometry, side };
  });
  const sway = (time: number) => {
    for (const { geometry, side } of tails) {
      const p = geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const s = Math.floor(i / 2) / 10, edge = (i % 2) - 0.5;
        p.setXYZ(i, edge * 0.06 + side * (0.02 + s * 0.05) + Math.sin(time * 1.8 + s * 3 + side) * 0.025 * s, -s * 0.26, 0.02 + s * 0.06);
      }
      p.needsUpdate = true;
      geometry.computeVertexNormals();
    }
  };
  sway(0);
  return [(time) => {
    sheen.uniforms.time.value = time;
    tracer.show(endless, (time * 0.28) % 1, 1, 0.012);
    sway(time);
  }];
}

// ---------- Farr, the Light of Destiny (Goal Getter) ----------

/** A starburst of light: a bright core and many rays of different lengths, each shimmering. */
const STARBURST_GLSL = `uniform float time; uniform float strength; uniform float turn; uniform float reach; varying vec2 vUv;
  float h(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  void main() { vec2 d = vUv - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard;
    float a = atan(d.y, d.x) + turn;
    float k = a / 6.2831853 * 46.0, id = floor(k), f = fract(k) - 0.5;
    float len = (0.3 + 0.7 * h(id)) * reach, width = 0.05 + 0.1 * h(id + 7.0);
    float rays = exp(-pow(f / width, 2.0)) * smoothstep(len, 0.0, r) * (0.45 + 0.55 * h(id + 3.0)) * (0.7 + 0.3 * sin(time * 2.6 + id * 1.9));
    float k2 = (a * 0.7 - turn * 1.6) / 6.2831853 * 18.0, id2 = floor(k2), f2 = fract(k2) - 0.5;
    rays += exp(-pow(f2 / 0.2, 2.0)) * smoothstep((0.35 + 0.4 * h(id2 + 11.0)) * reach, 0.0, r) * 0.45;
    float core = exp(-r * r * 70.0) * 1.6 + exp(-r * 7.0) * 0.55;
    vec3 c = mix(vec3(1.0, 0.58, 0.14), vec3(1.0, 0.95, 0.8), clamp(core * 1.2 + rays * 0.2, 0.0, 1.0));
    gl_FragColor = vec4(c, (rays * 0.85 + core) * strength); }`;

/**
 * The farr: in Persian epic, the radiance of destiny that rests on the one fated for
 * greatness. Divine light shines out from behind Lemma in a great starburst, its rays
 * slowly turning and shimmering; a soft shaft of gold falls on it, with a warm pool at
 * its feet and motes drifting up; and now and then a glint of that light flashes on
 * Lemma itself.
 */
export function farrGlow(group: THREE.Object3D) {
  const beamMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, strength: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vNormal = normalize(normalMatrix * normal); vView = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float time; uniform float strength; varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      void main() { float facing = pow(abs(dot(normalize(vNormal), normalize(vView))), 1.6);
        float fall = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float streaks = 0.7 + 0.3 * sin(vUv.x * 44.0 + time * 0.8) * sin(vUv.x * 19.0 - time * 0.5);
        gl_FragColor = vec4(vec3(1.0, 0.84, 0.52), facing * fall * streaks * strength * 0.5); }`,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.52, 5.2, 40, 1, true), beamMaterial);
  beam.position.y = 1.35;
  const burst = (size: number) => {
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { time: { value: 0 }, strength: { value: 0 }, turn: { value: 0 }, reach: { value: 1 } },
      vertexShader: PASS_UV, fragmentShader: STARBURST_GLSL,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
    mesh.rotation.x = TOWARD_CAMERA;
    return { mesh, material };
  };
  // The radiance behind Lemma, centred just above its head.
  const aura = burst(3.9);
  aura.mesh.position.set(0, 0.45, -0.9);
  // Glints that flash on Lemma's front, one at a time.
  const GLINTS = 3;
  const glints = Array.from({ length: GLINTS }, () => { const g = burst(0.6); g.mesh.position.z = 1.05; g.mesh.renderOrder = 4; return g; });
  const poolMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { pool: { value: 0 } },
    vertexShader: PASS_UV,
    fragmentShader: `uniform float pool; varying vec2 vUv;
      void main() { float r = length(vUv - 0.5) * 2.0; if (r > 1.0) discard;
        gl_FragColor = vec4(1.0, 0.82, 0.45, pow(max(0.0, 1.0 - r), 2.0) * pool); }`,
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), poolMaterial);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = -1.22;
  const MOTES = 14;
  const motes = starSprites(MOTES, { twinkle: 0.4, billboard: true });
  const light = new THREE.PointLight("#ffcf7a", 0, 4);
  light.position.set(-0.4, 1.2, 1.2);
  group.add(beam, aura.mesh, ...glints.map(g => g.mesh), pool, motes.mesh, light);
  for (const part of [beam, aura.mesh, pool, ...glints.map(g => g.mesh)]) part.scale.setScalar(0);
  for (let i = 0; i < MOTES; i++) { motes.place(i, 0, 0, 0, 0); motes.paint(i, "#ffe2a0", 0); }
  motes.commit();
  const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  /** Where glints can catch: round the upper front of Lemma, where light would. */
  const SPOTS = [[-0.42, 0.5], [0.38, 0.52], [0.05, 0.72], [-0.64, 0.4], [0.62, 0.36], [-0.3, -0.56], [0.32, -0.55]];
  return (time: number) => {
    const breathe = 0.5 + 0.5 * Math.sin(time * 0.9);
    beam.scale.setScalar(1);
    beamMaterial.uniforms.time.value = time;
    beamMaterial.uniforms.strength.value = 0.2 + breathe * 0.05;
    aura.mesh.scale.setScalar(0.95 + breathe * 0.05);
    aura.material.uniforms.time.value = time;
    aura.material.uniforms.turn.value = time * 0.06;
    aura.material.uniforms.strength.value = 0.62 + breathe * 0.12;
    pool.scale.setScalar(1);
    poolMaterial.uniforms.pool.value = 0.22 + breathe * 0.05;
    light.intensity = 0.45 + breathe * 0.15;
    // Each glint flashes in its turn: a quick bright flare and a slower fade, somewhere new each time.
    glints.forEach(({ mesh, material }, i) => {
      const period = 3.2, local = time + i * (period / GLINTS) + 0.7, round = Math.floor(local / period), age = (local % period) / period;
      const flash = age < 0.32 ? Math.pow(Math.sin((age / 0.32) * Math.PI), 1.5) : 0;
      const [x, y] = SPOTS[Math.floor(hash(round * 3 + i) * SPOTS.length)];
      mesh.position.set(x, y, 1.0);
      mesh.scale.setScalar(flash > 0.001 ? 0.5 + flash * 0.5 : 0);
      material.uniforms.time.value = time;
      material.uniforms.turn.value = round * 0.7 + age * 0.6;
      material.uniforms.strength.value = flash * 0.6;
    });
    for (let i = 0; i < MOTES; i++) {
      const u = (time * (0.05 + hash(i) * 0.05) + hash(i + 9)) % 1, m = hash(i + 3) * TAU + time * 0.1, r = 0.2 + hash(i + 5) * 0.4;
      motes.place(i, Math.cos(m) * r, -1.15 + u * 3.2, Math.sin(m) * r * 0.6 + 0.2, 0.03 + hash(i + 7) * 0.03);
      motes.paint(i, "#ffe2a0", Math.sin(u * Math.PI) * 0.45);
    }
    motes.material.uniforms.time.value = time;
    motes.commit();
  };
}

// ---------- The Somersault Cloud (Ahead of Schedule) ----------

/** Where the cloud floats inside each body, and how big it is. */
const CLOUD_FIT: Record<Shell, { y: number; size: number }> = {
  orb: { y: 0.36, size: 0.6 },
  prism: { y: 0.38, size: 0.54 },
  pyramid: { y: 0.06, size: 0.36 },
  drop: { y: 0.42, size: 0.46 },
};

/** The cloud's soft puffs: x, y, z and radius, its length running along x. */
const PUFFS: [number, number, number, number][] = [
  [-0.32, 0, 0, 0.17], [-0.12, 0.05, 0.02, 0.21], [0.1, 0.04, 0, 0.2], [0.3, 0, 0.01, 0.16], [-0.22, -0.06, 0.08, 0.14], [0.02, -0.07, 0.09, 0.16],
  [0.22, -0.06, 0.07, 0.13], [0, 0.1, -0.05, 0.17], [-0.05, -0.02, -0.1, 0.16], [0.18, 0.02, -0.09, 0.14], [-0.42, -0.05, 0, 0.11], [0.42, -0.04, 0, 0.1],
];

/**
 * Sun Wukong's somersault cloud, from Journey to the West (one somersault on it carries
 * him 108,000 li), drawn the way Chinese art paints auspicious clouds: a soft golden cloud
 * with spiral scrolls curling at its ends and a wisp trailing behind. On it lies his
 * staff, the Ruyi Jingu Bang, red with gold bands at each end, which now and then grows
 * long in a burst of sparkles and shrinks back, as it does in the story. All inside a
 * glass globe of dawn sky, wisps drifting past and golden motes in the air.
 */
export function cloudInterior(body: THREE.Object3D, shell: THREE.BufferGeometry, shape: Shell) {
  const fit = CLOUD_FIT[shape];
  const group = new THREE.Group();
  body.add(group);
  const clock = { value: 0 };
  // The dawn sky, on the inside of the far wall, wisps of cloud drifting across it.
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { time: clock },
    vertexShader: "varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time; varying vec3 vP;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * n2(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
      void main() { float y = clamp(vP.y * 0.6 + 0.5, 0.0, 1.0);
        vec3 c = mix(vec3(1.0, 0.72, 0.45), vec3(0.98, 0.55, 0.55), smoothstep(0.25, 0.55, y));
        c = mix(c, vec3(0.5, 0.42, 0.78), smoothstep(0.55, 1.0, y));
        vec2 q = vec2(vP.x * 1.3 + vP.z * 0.8 + time * 0.04, vP.y * 2.2 + vP.z * 0.3);
        float wisps = smoothstep(0.5, 0.78, fbm(q * vec2(1.5, 3.0)));
        c = mix(c, vec3(1.0, 0.95, 0.88), wisps * 0.55);
        c += vec3(1.0, 0.85, 0.5) * exp(-pow((y - 0.32) * 5.0, 2.0)) * 0.25;
        gl_FragColor = vec4(c, 1.0); }`,
  });
  add(group, shell, skyMaterial).scale.setScalar(0.972);

  const ride = new THREE.Group();
  ride.position.y = fit.y;
  ride.scale.setScalar(fit.size / 0.66);
  group.add(ride);
  // The cloud: puffs, two spiral scrolls, and a wisp trailing behind.
  const cloud = new THREE.Group();
  ride.add(cloud);
  const fluff = new THREE.MeshStandardMaterial({ color: "#ffdd94", emissive: "#ffa83a", emissiveIntensity: 0.5, roughness: 0.95 });
  const blush = new THREE.MeshStandardMaterial({ color: "#ffd2a8", emissive: "#ff9a5a", emissiveIntensity: 0.45, roughness: 0.95 });
  const ball = new THREE.SphereGeometry(1, 20, 14);
  const puffs = PUFFS.map(([x, y, z, r], i) => {
    const puff = add(cloud, ball, i % 4 === 3 ? blush : fluff, x, y, z);
    puff.scale.set(r, r * 0.82, r);
    return { puff, r, phase: i * 1.7 };
  });
  const scrolls = [-1, 1].map((side) => {
    const curl = new THREE.Group();
    curl.position.set(side * 0.5, -0.02, 0.02);
    cloud.add(curl);
    for (let k = 0; k < 14; k++) {
      const t = k / 13, a = t * Math.PI * 1.7, r = 0.13 * (1 - t * 0.85);
      const bead = add(curl, ball, k % 5 === 4 ? blush : fluff, side * Math.cos(a) * r, Math.sin(a) * r, 0);
      bead.scale.setScalar(0.07 * (1 - t * 0.65));
    }
    return curl;
  });
  const tail = new THREE.Group();
  cloud.add(tail);
  for (let k = 0; k < 9; k++) {
    const t = k / 8;
    const bead = add(tail, ball, fluff, 0.5 + t * 0.32, -0.08 - t * 0.06 + Math.sin(t * 5) * 0.025, -0.04);
    bead.scale.setScalar(0.065 * (1 - t * 0.8));
  }
  const underGlow = burstDisc("#ffc46a", 1.3);
  underGlow.mesh.position.set(0, -0.05, -0.15);
  ride.add(underGlow.mesh);

  // The staff, lying across the top of the cloud.
  const staff = new THREE.Group();
  staff.position.set(0, 0.2, 0.04);
  staff.rotation.set(0.15, 0.3, 0.06);
  ride.add(staff);
  const lacquer = new THREE.MeshStandardMaterial({ color: "#b3261e", emissive: "#4a0a06", emissiveIntensity: 0.35, metalness: 0.2, roughness: 0.35 });
  const goldBand = new THREE.MeshStandardMaterial({ color: "#f2c45a", emissive: "#a8741c", emissiveIntensity: 0.35, metalness: 0.75, roughness: 0.25 });
  const rod = add(staff, new THREE.CylinderGeometry(0.026, 0.026, 0.8, 16), lacquer);
  rod.rotation.z = Math.PI / 2;
  const ends = [-1, 1].map((side) => {
    const end = new THREE.Group();
    staff.add(end);
    add(end, new THREE.CylinderGeometry(0.034, 0.034, 0.12, 16), goldBand).rotation.z = Math.PI / 2;
    for (const dx of [-0.05, 0.05]) add(end, new THREE.TorusGeometry(0.035, 0.007, 6, 18), goldBand, dx, 0, 0).rotation.y = Math.PI / 2;
    add(end, new THREE.SphereGeometry(0.034, 14, 10), goldBand, side * 0.06, 0, 0).scale.set(0.5, 1, 1);
    return { end, side };
  });
  // Golden motes in the air, and sparkles when the staff grows.
  const MOTES = 16, SPARKLES = 12;
  const motes = starSprites(MOTES + SPARKLES, { twinkle: 0.7, billboard: true });
  group.add(motes.mesh);
  const random = seeded(67);
  const drift = Array.from({ length: MOTES }, () => ({ a: random() * TAU, r: 0.2 + random() * 0.45, y: random() - 0.5, speed: 0.1 + random() * 0.2 }));
  const hash = (n: number) => { const x = Math.sin(n * 57.3 + 9.1) * 43758.5453; return x - Math.floor(x); };
  const grow = (t: number) => {
    const k = (t % 9) / 9;
    const smooth = (a: number, b: number) => THREE.MathUtils.smoothstep(k, a, b);
    return smooth(0.68, 0.76) * (1 - smooth(0.84, 0.94));
  };
  const tick: Ticker = (t) => {
    clock.value = t;
    // It bobs and sways as it rides, its puffs breathing and its scrolls slowly turning.
    ride.position.y = fit.y + Math.sin(t * 1.1) * 0.025 * (fit.size / 0.66);
    ride.rotation.set(Math.sin(t * 0.7) * 0.05, Math.sin(t * 0.35) * 0.35, Math.sin(t * 0.9) * 0.04);
    puffs.forEach(({ puff, r, phase }) => { const b = 1 + Math.sin(t * 1.4 + phase) * 0.05; puff.scale.set(r * b, r * 0.82 * b, r * b); });
    scrolls.forEach((curl, i) => { curl.rotation.z = (i ? -1 : 1) * Math.sin(t * 0.8 + i) * 0.25; });
    tail.position.y = Math.sin(t * 2.3) * 0.012;
    tail.rotation.z = Math.sin(t * 1.6) * 0.06;
    underGlow.material.uniforms.strength.value = 0.42 + Math.sin(t * 1.3) * 0.08;
    // The staff: resting, and now and then growing long.
    const g = grow(t), length = 1 + g * 0.45;
    rod.scale.y = length;
    ends.forEach(({ end, side }) => end.position.x = side * 0.4 * length);
    staff.position.y = 0.2 + Math.sin(t * 1.1 + 0.6) * 0.012 + g * 0.04;
    goldBand.emissiveIntensity = 0.35 + g * 0.9 + Math.max(0, Math.sin(t * 2.2)) ** 8 * 0.4;
    staff.updateMatrix(); ride.updateMatrix();
    for (let i = 0; i < MOTES; i++) {
      const d = drift[i], a = d.a + t * d.speed;
      motes.place(i, Math.cos(a) * d.r * (fit.size / 0.66), fit.y + d.y * 0.6 * (fit.size / 0.66) + Math.sin(t * 0.8 + i) * 0.03, Math.sin(a) * d.r * 0.6, 0.026);
      motes.paint(i, i % 3 ? "#ffe2a0" : "#ffffff", 0.55 + 0.35 * Math.sin(t * 1.7 + i));
    }
    const burst = g > 0.01 && g < 0.999 ? Math.sin(g * Math.PI) : 0;
    for (let i = 0; i < SPARKLES; i++) {
      const side = i % 2 ? 1 : -1, a = hash(i) * TAU, r = 0.03 + burst * 0.12 * hash(i + 3);
      const at = new THREE.Vector3(side * 0.4 * length + Math.cos(a) * r, Math.sin(a) * r, 0).applyMatrix4(staff.matrix).applyMatrix4(ride.matrix);
      motes.place(MOTES + i, at.x, at.y, at.z, 0.05 * burst);
      motes.paint(MOTES + i, "#fff1c4", 1.4 * burst);
    }
    motes.material.uniforms.time.value = t;
    motes.commit();
  };
  tick(3, 0);
  return { group, tick };
}

// ---------- The Club of Hercules (The Long Game) ----------

/** The Nemean Lion, facing -x (towards Lemma), standing on y = 0. */
function nemeanLion() {
  const lion = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: "#d9a441", emissive: "#5a3a10", emissiveIntensity: 0.25, roughness: 0.75 });
  const mane = new THREE.MeshStandardMaterial({ color: "#a2521c", emissive: "#3a1606", emissiveIntensity: 0.3, roughness: 0.85 });
  const dark = matte("#24140a", 0.6);
  const body = add(lion, new THREE.SphereGeometry(1, 20, 14), fur, 0, 0.36, 0);
  body.scale.set(0.38, 0.19, 0.18);
  const head = new THREE.Group();
  head.position.set(-0.4, 0.48, 0);
  lion.add(head);
  add(head, new THREE.SphereGeometry(0.13, 16, 12), fur);
  add(head, new THREE.SphereGeometry(0.075, 12, 10), fur, -0.11, -0.04, 0).scale.set(1, 0.8, 1.05);
  add(head, new THREE.SphereGeometry(0.025, 8, 6), dark, -0.18, -0.02, 0);
  for (const side of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshBasicMaterial({ color: "#ffcf3a" }), -0.1, 0.04, side * 0.06);
    add(head, new THREE.SphereGeometry(0.035, 8, 6), fur, 0.02, 0.12, side * 0.08);
  }
  const tuft = new THREE.ConeGeometry(0.085, 0.28, 6);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU, dir = new THREE.Vector3(0.3 + (i % 2) * 0.25, Math.cos(a), Math.sin(a)).normalize();
    const piece = add(head, tuft, mane, 0.05 + dir.x * 0.12, dir.y * 0.15, dir.z * 0.15);
    piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  }
  const legs = [[-0.24, 0.06], [-0.24, -0.06], [0.24, 0.07], [0.24, -0.07]].map(([x, z]) => {
    const hip = new THREE.Group();
    hip.position.set(x, 0.32, z);
    lion.add(hip);
    add(hip, new THREE.CapsuleGeometry(0.045, 0.2, 4, 8), fur, 0, -0.15, 0);
    add(hip, new THREE.SphereGeometry(0.05, 8, 6), fur, 0, -0.29, 0).scale.set(1.2, 0.6, 1);
    return hip;
  });
  const tail = add(lion, tubeOf([[0.36, 0.4, 0], [0.5, 0.42, 0], [0.6, 0.55, 0], [0.62, 0.66, 0]], 0.016, 16), fur);
  add(lion, new THREE.SphereGeometry(0.045, 8, 6), mane, 0.62, 0.68, 0);
  lion.scale.setScalar(1.35);
  return { lion, legs, head, tail };
}

/** The lion's pelt, worn as a hood the way Hercules wore it. */
function peltHood() {
  const pelt = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: "#d9a441", emissive: "#5a3a10", emissiveIntensity: 0.25, roughness: 0.8, side: THREE.DoubleSide });
  const mane = new THREE.MeshStandardMaterial({ color: "#a2521c", emissive: "#3a1606", emissiveIntensity: 0.3, roughness: 0.85 });
  const dark = matte("#24140a", 0.6), fang = matte("#f4ecd8", 0.4);
  add(pelt, new THREE.SphereGeometry(0.26, 20, 14), fur, 0, 0.1, 0.08).scale.set(1, 0.7, 1.15);
  add(pelt, new THREE.SphereGeometry(0.13, 14, 10), fur, 0, 0.06, 0.34).scale.set(1, 0.75, 1);
  add(pelt, new THREE.SphereGeometry(0.035, 8, 6), dark, 0, 0.1, 0.46);
  for (const side of [-1, 1]) {
    add(pelt, new THREE.BoxGeometry(0.07, 0.012, 0.01), dark, side * 0.1, 0.19, 0.36).rotation.z = side * 0.25;
    add(pelt, new THREE.SphereGeometry(0.05, 8, 6), fur, side * 0.17, 0.26, 0.02);
    add(pelt, new THREE.ConeGeometry(0.014, 0.06, 5), fang, side * 0.06, -0.02, 0.4).rotation.x = Math.PI;
  }
  const tuft = new THREE.ConeGeometry(0.09, 0.26, 6);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU, dir = new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.8 + 0.2, -0.45).normalize();
    const piece = add(pelt, tuft, mane, dir.x * 0.26, 0.08 + dir.y * 0.2, -0.02 + dir.z * 0.1);
    piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  }
  pelt.visible = false;
  const hood = new THREE.Group();
  hood.add(pelt);
  pelt.visible = true;
  pelt.scale.setScalar(1.45);
  pelt.position.y = 0.04;
  hood.visible = false;
  return hood;
}

/** The heavens, as a globe: deep blue, ruled in gold, with stars. */
function skyGlobe() {
  const globe = new THREE.Group();
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: "varying vec3 vN; void main() { vN = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time; varying vec3 vN;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() { float lat = asin(clamp(vN.y, -1.0, 1.0)), lon = atan(vN.x, vN.z);
        vec3 c = mix(vec3(0.03, 0.06, 0.2), vec3(0.08, 0.16, 0.45), 0.5 + 0.5 * vN.y);
        float grid = max(smoothstep(0.465, 0.49, abs(fract(lon / 6.2831853 * 12.0) - 0.5)), smoothstep(0.465, 0.49, abs(fract(lat / 3.14159 * 8.0) - 0.5)));
        c = mix(c, vec3(0.9, 0.7, 0.3), grid * 0.35);
        vec2 cell = vec2(lon * 9.0, lat * 9.0); vec2 g = floor(cell), f = fract(cell) - 0.5;
        float star = step(0.7, h(g)) * smoothstep(0.12, 0.0, length(f - (vec2(h(g + 1.3), h(g + 4.1)) - 0.5) * 0.6));
        c += vec3(1.0, 0.9, 0.6) * star * (0.7 + 0.3 * sin(time * 2.0 + h(g) * 30.0));
        float rim = pow(1.0 - abs(dot(normalize(vN), vec3(0.0, 0.0, 1.0))), 2.0);
        c += vec3(0.2, 0.3, 0.8) * rim * 0.2;
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const ball = add(globe, new THREE.SphereGeometry(0.58, 40, 28), material);
  const gold = metal("#ecc66e", "#7a5418", 0.45);
  add(globe, new THREE.TorusGeometry(0.6, 0.018, 8, 80), gold).rotation.x = Math.PI / 2;
  const ecliptic = add(globe, new THREE.TorusGeometry(0.61, 0.014, 8, 80), gold);
  ecliptic.rotation.set(Math.PI / 2 - 0.41, 0, 0);
  const meridian = add(globe, new THREE.TorusGeometry(0.63, 0.012, 8, 80), gold);
  meridian.rotation.y = 0.3;
  globe.visible = false;
  return { globe, ball, material };
}

/**
 * The Club of Hercules, and two of his Twelve Labours: the Nemean Lion leaps, the club
 * swings, and the lion's golden pelt lands on Lemma as a hood; then the sky darkens and
 * the heavens come down on Lemma's head, as they did on Hercules' when he held them for
 * Atlas, until Lemma heaves them back up where they belong.
 */
export function herculesClub(prop: THREE.Object3D, body: THREE.Object3D, root: THREE.Object3D) {
  const wood = new THREE.MeshStandardMaterial({ color: "#7a4e28", roughness: 0.78 });
  const knot = matte("#4a2c14", 0.85), leather = matte("#2b1a10", 0.9), band = metal("#d2a253", "#5a3a12", 0.3);
  const club = new THREE.Group();
  club.position.set(0, -0.14, 0);
  club.rotation.z = -0.22;
  club.scale.setScalar(1.15);
  prop.add(club);
  const random = seeded(7);
  const profile: number[][] = [[0, -0.02], [0.032, -0.02]];
  for (let i = 0; i <= 24; i++) { const y = (i / 24) * 0.7; profile.push([0.032 + Math.pow(y / 0.7, 1.7) * 0.078 + (random() - 0.5) * 0.008, y]); }
  profile.push([0.07, 0.74], [0, 0.77]);
  add(club, lathe(profile, 14), wood);
  for (let i = 0; i < 11; i++) {
    const y = 0.25 + random() * 0.45, a = random() * TAU, r = 0.032 + Math.pow(y / 0.7, 1.7) * 0.078;
    add(club, new THREE.SphereGeometry(0.018 + random() * 0.016, 8, 6), knot, Math.cos(a) * r, y, Math.sin(a) * r);
  }
  for (let i = 0; i < 4; i++) add(club, new THREE.TorusGeometry(0.038, 0.009, 6, 18), leather, 0, 0.03 + i * 0.035, 0).rotation.x = Math.PI / 2;
  add(club, new THREE.TorusGeometry(0.046, 0.009, 6, 20), band, 0, 0.18, 0).rotation.x = Math.PI / 2;

  const { lion, legs, head } = nemeanLion();
  lion.visible = false;
  root.add(lion);
  const pelt = peltHood();
  body.add(pelt);
  const sky = skyGlobe();
  root.add(sky.globe);
  // The darkening sky behind Lemma: a round patch of night that fades away to nothing well
  // before the edge of the view, so it melts into whatever is behind the companion.
  const nightMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { strength: { value: 0 }, time: { value: 0 } },
    vertexShader: "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float strength; uniform float time; varying vec2 vP;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() { float r = length(vP * vec2(1.0, 0.9)) / 1.5; if (r > 1.0) discard;
        vec3 c = mix(vec3(0.08, 0.05, 0.2), vec3(0.02, 0.03, 0.1), smoothstep(0.0, 0.8, r));
        vec2 g = floor(vP * 22.0), f = fract(vP * 22.0) - 0.5;
        c += vec3(1.0, 0.95, 0.85) * step(0.9, h(g)) * smoothstep(0.25, 0.0, length(f)) * (0.6 + 0.4 * sin(time * 2.0 + h(g) * 40.0));
        float fade = 1.0 - smoothstep(0.3, 1.0, r);
        gl_FragColor = vec4(c, strength * 0.9 * fade * fade); }`,
  });
  const night = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), nightMaterial);
  night.position.set(0, 0.35, -3.5);
  night.renderOrder = -1;
  night.visible = false;
  root.add(night);
  const flash = burstDisc("#ffe3a0", 1.6, 1);
  const rays = burstDisc("#fff1c4", 3, 1.4);
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 64), additive("#ffd27a", 0));
  shock.rotation.x = TOWARD_CAMERA;
  const SPARKS = 26;
  const sparks = starSprites(SPARKS, { twinkle: 0.3 });
  const sparkDirs = Array.from({ length: SPARKS }, (_, i) => { const a = (i / SPARKS) * TAU + random() * 0.3; return { x: Math.cos(a), y: Math.sin(a), speed: 0.6 + random() * 0.8, size: 0.05 + random() * 0.06 }; });
  for (const part of [flash.mesh, rays.mesh, shock, sparks.mesh]) { part.visible = false; root.add(part); }
  return { club, lion, legs, lionHead: head, pelt, globe: sky.globe, globeMaterial: sky.material, night, nightMaterial, flash, rays, shock, sparks, sparkDirs };
}

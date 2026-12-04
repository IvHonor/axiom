// Scribes of Thoth: Notes' rewards, from ancient Egypt, where Thoth was the god of writing.
// Everything is local geometry, canvas and shaders, nothing downloaded. The Sarcophagus is
// the centrepiece: a very friendly mummy, a loose bandage, and Lemma wrapped up in it.
import * as THREE from "three";
import type { Shell } from "./look";
import { add, matte, metal, tubeOf, type Point, type Ticker } from "./greatLibrary";
import { seeded, starSprites, TOWARD_CAMERA } from "./cosmos";
import { collarLoop, loopFrames, ribbonAlong, windRound } from "./wrap";

const TAU = Math.PI * 2;
const PASS_UV = "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const LAPIS = "#1f3f8f", TURQUOISE = "#2fb3a6", CARNELIAN = "#c0452a", GOLD = "#e3b64a";
const canvasTexture = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};
const gold = (glow = 0.35) => metal(GOLD, "#7a5214", glow);
const keep = (o: THREE.Object3D) => { o.traverse(c => { c.userData.keepColor = true; }); return o; };

/** A soft round glow, with rays if asked, on a plane. */
function glowDisc(color: string, size: number, rays = 0) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { tint: { value: new THREE.Color(color) }, strength: { value: 0 }, rays: { value: rays }, turn: { value: 0 } },
    vertexShader: PASS_UV,
    fragmentShader: `uniform vec3 tint; uniform float strength; uniform float rays; uniform float turn; varying vec2 vUv;
      void main() { vec2 d = vUv - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard;
        float glow = pow(1.0 - r, 2.6) + exp(-r * r * 30.0) * 0.8;
        float beams = pow(max(0.0, sin(atan(d.y, d.x) * 8.0 + turn)), 10.0) * pow(1.0 - r, 1.4) * rays;
        gl_FragColor = vec4(tint, (glow + beams) * strength); }`,
  });
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(size, size), material), material };
}

/** A curve of points, z following the face's curve, for strokes painted on the visor. */
const onFace = (points: [number, number][], lift = 0): Point[] => points.map(([x, y]) => [x, y, 0.035 - 0.95 * x * x + lift]);

// ---------- Eye of Horus (First Pages) ----------

/**
 * Kohl round Lemma's eyes the Egyptian way: a heavy line round each eye drawn out into a
 * long wing, a bold brow above, and under one eye the marks of the Eye of Horus, the
 * falling line and the spiral. Every so often the lines trace themselves in glowing gold.
 * `trim` (the facewear colour) is the gold edging.
 */
export function eyeOfHorus(face: THREE.Object3D, trim: THREE.Material): Ticker[] {
  const kohl = matte("#0b0b0e", 0.4), lapis = new THREE.MeshStandardMaterial({ color: "#3a6ad8", emissive: "#1f3f8f", emissiveIntensity: 0.6, roughness: 0.3 });
  const strokes: Point[][] = [];
  for (const side of [-1, 1]) {
    const cx = side * 0.22, o = (x: number) => cx + side * x;
    // Round the eye, and out into the wing.
    strokes.push(onFace([[o(-0.13), 0.03], [o(-0.08), 0.12], [o(0.02), 0.155], [o(0.12), 0.11], [o(0.17), 0.06], [o(0.26), 0.05], [o(0.33), 0.035]]));
    strokes.push(onFace([[o(-0.13), 0.03], [o(-0.06), -0.06], [o(0.04), -0.08], [o(0.13), -0.03], [o(0.17), 0.06]]));
    // The brow.
    strokes.push(onFace([[o(-0.12), 0.2], [o(-0.02), 0.25], [o(0.12), 0.245], [o(0.27), 0.2], [o(0.33), 0.17]]));
  }
  // The marks of the Eye of Horus, under Lemma's right eye (on the viewer's left).
  const cx = -0.22;
  strokes.push(onFace([[cx + 0.02, -0.08], [cx + 0.025, -0.16], [cx + 0.02, -0.25]]));
  strokes.push(onFace([[cx - 0.08, -0.07], [cx - 0.13, -0.14], [cx - 0.17, -0.22], [cx - 0.13, -0.27], [cx - 0.09, -0.25], [cx - 0.1, -0.21], [cx - 0.125, -0.215]]));
  const tracers: THREE.Mesh[] = [];
  const trace = new THREE.MeshBasicMaterial({ color: "#ffd66a", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  strokes.forEach((points, i) => {
    // Gold lines (they'd be lost in black on Lemma's dark face), edged in kohl and lapis.
    add(face, tubeOf(points, i % 3 === 2 && i < 6 ? 0.018 : 0.015, 48), trim);
    add(face, tubeOf(points.map(([x, y, z]) => [x, y - 0.018, z - 0.002] as Point), 0.006, 48), lapis).userData.keepColor = true;
    add(face, tubeOf(points.map(([x, y, z]) => [x, y + 0.018, z - 0.002] as Point), 0.005, 48), kohl).userData.keepColor = true;
    const tracer = add(face, tubeOf(points.map(([x, y, z]) => [x, y, z + 0.006] as Point), 0.02, 48), trace);
    tracer.userData.keepColor = true;
    tracers.push(tracer);
  });
  const glint = glowDisc("#ffd66a", 0.5, 1);
  glint.mesh.position.set(-0.22, 0.03, 0.06);
  glint.mesh.userData.keepColor = true;
  face.add(glint.mesh);
  return [(time) => {
    // Every seven seconds the lines trace themselves in gold, one after another, then fade.
    const k = time % 7, drawn = Math.min(1, k / 1.3), fade = k < 1.3 ? 1 : Math.max(0, 1 - (k - 1.3) / 1.2);
    tracers.forEach((tracer, i) => {
      const geometry = tracer.geometry as THREE.BufferGeometry, count = geometry.index!.count;
      const own = Math.min(1, Math.max(0, drawn * tracers.length - i * 0.6) / 1.4);
      geometry.setDrawRange(0, Math.floor((own * count) / 6) * 6);
    });
    trace.opacity = fade * 0.75;
    glint.material.uniforms.strength.value = k > 1.1 && k < 2.2 ? Math.sin(((k - 1.1) / 1.1) * Math.PI) * 0.8 : 0;
    glint.material.uniforms.turn.value = time * 2;
  }];
}

// ---------- The Mask of Anubis (Connected) ----------

// The mask's sculpted surface, in face space: how far forward it stands at each point.
const ANUBIS_BOX = { x0: -0.62, x1: 0.62, y0: -0.62, y1: 0.52 };
const smoothstep = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The snout: where it starts under the eyes, where it ends, and how far it reaches forward. */
const SNOUT = { top: -0.03, bottom: -0.33, reach: 0.3 };
/** A smooth maximum, so the snout grows out of the head rather than meeting it at a crease. */
const smax = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + (h * h * k) / 4; };

/**
 * The head, a cartoon jackal's: a domed brow, a hollow round each eye, the sides turning
 * back; and under the eyes a short, rounded snout that sticks straight out, level, like a
 * dog's, a little narrower at its tip than its root, its top sloping gently up to meet the
 * brow. The nose sits on the end.
 */
function anubisHead(x: number, y: number) {
  const g = (v: number, w: number) => Math.exp(-((v / w) ** 2));
  const ax = Math.abs(x);
  const head = 0.05 - 0.55 * x * x - 1.4 * Math.max(0, ax - 0.36) ** 2 - 0.3 * Math.max(0, -y - 0.2) ** 2
    + 0.045 * g(x, 0.28) * smoothstep(0.05, 0.38, y)
    - 0.02 * g(ax - 0.22, 0.09) * g(y - 0.06, 0.07);
  // Level: a rounded box standing out from the face, with a soft brow above (the "stop") and the jaw below.
  const middle = (SNOUT.top + SNOUT.bottom) / 2, half = (SNOUT.top - SNOUT.bottom) / 2;
  const down = Math.abs(y - middle) / half;
  const tall = Math.max(0, 1 - down ** 5) + 0.35 * smoothstep(SNOUT.top + 0.14, SNOUT.top, y) * (y > middle ? 1 : 0);
  const width = 0.17 - 0.02 * smoothstep(SNOUT.top, SNOUT.bottom, y);
  const across = Math.max(0, 1 - Math.pow(ax / width, 3));
  const snout = head + SNOUT.reach * Math.min(1, tall) * Math.sqrt(across) * (0.92 + 0.08 * (y - SNOUT.bottom) / (SNOUT.top - SNOUT.bottom));
  return smax(head, snout, 0.05);
}

/** One eye opening: an almond, tilted up towards its outer corner. */
function almondPoints(mirror: number, grow: number): THREE.Vector2[] {
  const cx = 0.225, cy = 0.05;
  const shape = new THREE.Shape();
  const p = (x: number, y: number) => new THREE.Vector2((cx + (x - cx) * grow) * mirror, cy + (y - cy) * grow);
  const a = p(0.1, 0.0), b = p(0.37, 0.12);
  shape.moveTo(a.x, a.y);
  const c1 = p(0.14, 0.15), c2 = p(0.3, 0.2), c3 = p(0.33, 0.0), c4 = p(0.16, -0.08);
  shape.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, b.x, b.y);
  shape.bezierCurveTo(c3.x, c3.y, c4.x, c4.y, a.x, a.y);
  return shape.getPoints(24);
}

/** The head's outline, seen from the front: ears' roots at the top, widest at the eyes, then narrowing to the muzzle. */
function headOutline(): THREE.Vector2[] {
  const half: [number, number][] = [[0, 0.44], [0.18, 0.45], [0.36, 0.4], [0.48, 0.26], [0.53, 0.08], [0.5, -0.12], [0.4, -0.28], [0.26, -0.38], [0.14, -0.42], [0, -0.43]];
  const right = new THREE.SplineCurve(half.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(40);
  return [...right, ...[...right].reverse().slice(1, -1).map(v => new THREE.Vector2(-v.x, v.y))];
}

/** The gold painted on the mask: round the eyes, an ankh and glyphs over the brow and temples, and a framed panel on the cheek. */
function anubisPaint() {
  const { x0, x1, y0, y1 } = ANUBIS_BOX, W = 1024, H = Math.round(W * (y1 - y0) / (x1 - x0)), k = W / (x1 - x0);
  const px = (x: number, y: number) => [((x - x0) / (x1 - x0)) * W, ((y1 - y) / (y1 - y0)) * H] as const;
  const glyphs = (glyphSheet().image as HTMLCanvasElement);
  return canvasTexture(W, H, (ctx) => {
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#fff"; ctx.fillStyle = "#fff"; ctx.lineJoin = "round"; ctx.lineCap = "round";
    // Round each eye, the line drawn out at the outer corner and down the cheek.
    for (const side of [-1, 1]) {
      ctx.lineWidth = 0.024 * k;
      ctx.beginPath(); almondPoints(side, 1.12).forEach((v, i) => { const [x, y] = px(v.x, v.y); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath(); ctx.stroke();
      ctx.lineWidth = 0.018 * k;
      ctx.beginPath(); ctx.moveTo(...px(side * 0.38, 0.1)); ctx.quadraticCurveTo(...px(side * 0.47, 0.02), ...px(side * 0.46, -0.1)); ctx.stroke();
    }
    // Glyphs: an ankh on the left temple, a cluster over the brow, a reed and feather on the right.
    const stamp = (glyph: number, x: number, y: number, size: number) => {
      const [dx, dy] = px(x - size / 2, y + size / 2);
      ctx.filter = "blur(0.6px)";
      ctx.drawImage(glyphs, (glyph % 4) * 128, Math.floor(glyph / 4) * 128, 128, 128, dx, dy, size * k, size * k);
    };
    stamp(0, -0.37, 0.25, 0.23);
    stamp(2, -0.17, 0.36, 0.16); stamp(3, -0.04, 0.41, 0.13); stamp(1, 0.1, 0.37, 0.16); stamp(5, 0.24, 0.39, 0.1);
    stamp(7, 0.38, 0.24, 0.2); stamp(13, 0.48, 0.1, 0.13);
    // A framed panel low on the right cheek, with glyphs in it; a smaller one on the left.
    for (const [side, w] of [[1, 0.2], [-1, 0.14]] as const) {
      const [fx, fy] = px(side > 0 ? 0.27 : -0.27 - w, -0.13);
      ctx.lineWidth = 0.016 * k; ctx.strokeRect(fx, fy, w * k, 0.11 * k);
      stamp(side > 0 ? 6 : 9, side * (0.27 + w * 0.3), -0.185, 0.09);
      if (side > 0) stamp(4, 0.42, -0.185, 0.09);
    }
  });
}

/**
 * The jackal head of Anubis, guardian of the dead, as a cartoon: glossy black, a domed
 * brow, a short rounded snout sticking straight out with a round nose on its tip, angled
 * almond eyes outlined in gold that Lemma looks out through, tall ears with smooth gold
 * insides that twitch and swivel, and gold glyphs painted over the brow and temples, an
 * ankh among them. The black takes the facewear colour.
 */
export function anubisMask(face: THREE.Object3D) {
  const { x0, x1, y0, y1 } = ANUBIS_BOX;
  const geometry = new THREE.PlaneGeometry(x1 - x0, y1 - y0, 160, 150);
  geometry.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  const pos = geometry.getAttribute("position");
  for (let i = 0; i < pos.count; i++) pos.setZ(i, anubisHead(pos.getX(i), pos.getY(i)));
  geometry.computeVertexNormals();
  // Where the mask is: the head's outline, less the eyes.
  const W = 512, H = Math.round(W * (y1 - y0) / (x1 - x0));
  const cut = canvasTexture(W, H, (ctx) => {
    const trace = (points: THREE.Vector2[]) => { ctx.beginPath(); points.forEach((v, i) => { const x = ((v.x - x0) / (x1 - x0)) * W, y = ((y1 - v.y) / (y1 - y0)) * H; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath(); ctx.fill(); };
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#fff"; trace(headOutline());
    ctx.fillStyle = "#000"; for (const side of [-1, 1]) trace(almondPoints(side, 1));
  });
  cut.colorSpace = THREE.NoColorSpace;
  const skin = new THREE.MeshStandardMaterial({ color: "#121016", emissive: "#040306", emissiveIntensity: 0.3, metalness: 0.4, roughness: 0.22, side: THREE.DoubleSide });
  const plate = skin.clone();
  plate.alphaMap = cut;
  plate.alphaTest = 0.5;
  add(face, geometry, plate);
  add(face, geometry, plate, 0, 0, -0.016).scale.set(1.004, 1.004, 1);
  // The gold paint, on the same surface just in front.
  const paint = new THREE.MeshStandardMaterial({ color: GOLD, emissive: "#7a5214", emissiveIntensity: 0.45, metalness: 0.65, roughness: 0.28, alphaMap: anubisPaint(), alphaTest: 0.45, polygonOffset: true, polygonOffsetFactor: -2 });
  add(face, geometry, paint, 0, 0, 0.002).userData.keepColor = true;
  // The nose: glossy, blunt, at the end of the snout.
  const noseY = SNOUT.top - 0.06, noseZ = anubisHead(0, noseY);
  const nose = add(face, new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ color: "#050506", roughness: 0.1, metalness: 0.2 }), 0, noseY, noseZ + 0.01);
  nose.scale.set(0.075, 0.05, 0.05);
  nose.userData.keepColor = true;
  // The ears: tall and pointed, smooth gold inside. Each on its own pivot, to twitch.
  const earShape = new THREE.Shape();
  earShape.moveTo(-0.12, 0); earShape.quadraticCurveTo(-0.11, 0.42, 0.01, 0.7); earShape.quadraticCurveTo(0.12, 0.4, 0.12, 0); earShape.closePath();
  const innerShape = new THREE.Shape();
  innerShape.moveTo(-0.08, 0.05); innerShape.quadraticCurveTo(-0.075, 0.4, 0.008, 0.62); innerShape.quadraticCurveTo(0.08, 0.38, 0.08, 0.05); innerShape.closePath();
  const earGeometry = new THREE.ExtrudeGeometry(earShape, { depth: 0.03, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 3, curveSegments: 20 });
  const innerGeometry = new THREE.ShapeGeometry(innerShape, 20);
  const goldInside = gold(0.5);
  goldInside.side = THREE.DoubleSide;
  const ears: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(side * 0.26, 0.39, anubisHead(side * 0.26, 0.39) - 0.05);
    face.add(ear);
    add(ear, earGeometry, skin);
    add(ear, innerGeometry, goldInside, 0, 0.0, 0.046).userData.keepColor = true;
    ears.push(ear);
  }
  const gleam = glowDisc("#ffffff", 0.14, 1);
  gleam.mesh.position.set(0.02, noseY + 0.02, noseZ + 0.06);
  gleam.mesh.userData.keepColor = true;
  face.add(gleam.mesh);
  const tickers: Ticker[] = [(time) => {
    // Listening: now one ear swivels, now the other, now both twitch.
    ears.forEach((ear, i) => {
      const side = i ? 1 : -1, k = (time + i * 2.3) % 5.5;
      const swivel = k < 0.6 ? Math.sin((k / 0.6) * Math.PI) : 0, twitch = (time % 4.1) < 0.25 ? Math.sin(((time % 4.1) / 0.25) * Math.PI * 2) : 0;
      ear.rotation.set(-0.12 - swivel * 0.2 + twitch * 0.06, side * (0.2 + swivel * 0.45), -side * (0.1 + twitch * 0.08));
    });
    gleam.material.uniforms.strength.value = 0.3 + 0.2 * Math.sin(time * 1.7);
  }];
  // The plate's material carries the cut-out; it takes the facewear colour too (see `model.ts`).
  return { skin, plate, tickers };
}

// ---------- Pharaoh's Headdress (Full Spectrum) ----------

/**
 * Rows of a headcloth over the body, cast out from its middle: from its lower edge (which
 * `lowAt` gives for each direction, so it can rise towards the back) up over the top,
 * leaving the face open below the brow. `lift` keeps it off the body, so it lies over
 * anything else worn there rather than through it.
 */
function headcloth(shell: THREE.BufferGeometry, lowAt: (az: number) => number, brow: number, open: number, flare: (rise: number) => number, lift: number) {
  const probe = new THREE.Mesh(shell, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  probe.updateMatrixWorld();
  const ray = new THREE.Raycaster(), origin = new THREE.Vector3(), dir = new THREE.Vector3();
  const ROWS = 26, COLS = 64, TOP = Math.PI / 2 - 0.03, frontLow = lowAt(0);
  const grid: { at: THREE.Vector3; out: THREE.Vector3 }[][] = [];
  for (let j = 0; j <= ROWS; j++) {
    const t = j / ROWS;
    // Below the brow (judged at the front) the face is left open; above it, the cloth goes all the way round.
    const w = frontLow + (TOP - frontLow) * t < brow ? open : 0;
    const row = [];
    for (let i = 0; i <= COLS; i++) {
      const az = w + ((TAU - 2 * w) * i) / COLS, low = lowAt(az), e = low + (TOP - low) * t;
      dir.set(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e));
      ray.set(origin, dir);
      const hit = ray.intersectObject(probe, false)[0];
      const at = hit ? hit.point.clone() : dir.clone().multiplyScalar(0.8);
      const rise = Math.max(0, Math.min(1, (e - low) / Math.max(0.01, brow - frontLow)));
      // Pushed out from the body: a little more at the sides of the lower edge, where the cloth flares.
      const side = Math.abs(Math.sin(az));
      row.push({ at: at.addScaledVector(dir, lift + flare(rise) * (0.4 + 0.6 * side)), out: dir.clone() });
    }
    grid.push(row);
  }
  (probe.material as THREE.Material).dispose();
  return { grid, ROWS, COLS, TOP, frontLow };
}

/** The headcloth's stripes: lapis bands on transparent, laid over the gold. */
function stripeTexture(count: number) {
  const texture = canvasTexture(16, 512, (ctx) => {
    ctx.clearRect(0, 0, 16, 512);
    const band = 512 / count;
    for (let i = 0; i < count; i++) { ctx.fillStyle = LAPIS; ctx.fillRect(0, i * band + band * 0.08, 16, band * 0.42); }
  });
  return texture;
}

/**
 * The pharaoh's nemes: a striped headcloth of gold and lapis over the top of Lemma, its
 * sides flaring out wide behind the face and falling in lappets at the front, a gold band
 * at the brow, a plaited tail behind, and the royal cobra rising at the forehead, which
 * now and then rears up and flicks its tongue. The gold takes the headwear colour.
 */
export function nemes(hat: THREE.Object3D, plate: THREE.Material, shape: Shell, shell: THREE.BufferGeometry, faceY: number): Ticker[] {
  const toHat = (v: THREE.Vector3) => v.clone().sub(hat.position).divideScalar(hat.scale.x);
  // It comes down to about the mouth at the sides and rises towards the back, like a real headcloth,
  // so it stays clear of whatever is worn round the neck; on the pyramid, whose face sits low, a little higher.
  const pyramid = shape === "pyramid";
  const brow = Math.atan2(faceY + 0.33, 0.8), edge = Math.atan2(faceY + (pyramid ? 0.06 : -0.13), 0.8);
  const lowAt = (az: number) => edge + (pyramid ? 0.25 : 0.4) * (1 - Math.cos(az)) / 2;
  const open = shape === "prism" ? 0.62 : pyramid ? 0.66 : 0.72;
  const { grid, ROWS, COLS, TOP, frontLow } = headcloth(shell, lowAt, brow, open, (rise) => (pyramid ? 0.03 : 0.08) * (1 - rise) ** 1.5, pyramid ? 0.05 : 0.07);
  const positions: number[] = [], uvs: number[] = [], index: number[] = [];
  grid.forEach((row, j) => row.forEach((p, i) => { const v = toHat(p.at); positions.push(v.x, v.y, v.z); uvs.push(i / COLS, j / ROWS); }));
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
    const a = j * (COLS + 1) + i, b = a + COLS + 1;
    index.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  cloth.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  cloth.setIndex(index);
  cloth.computeVertexNormals();
  if (plate instanceof THREE.MeshStandardMaterial) plate.side = THREE.DoubleSide;
  add(hat, cloth, plate);
  const stripes = new THREE.MeshStandardMaterial({ map: stripeTexture(16), transparent: true, roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  add(hat, cloth, stripes).userData.keepColor = true;
  // The gold band at the brow, and the edges of the opening.
  const browRow = grid.findIndex((_, j) => frontLow + ((TOP - frontLow) * j) / ROWS >= brow);
  const bandRow = grid[Math.max(0, browRow)];
  add(hat, tubeOf(bandRow.map(p => { const v = toHat(p.at.clone().addScaledVector(p.out, 0.02)); return [v.x, v.y, v.z] as Point; }), 0.03, 120, true), plate);
  for (const column of [0, COLS]) {
    const edge = grid.slice(0, browRow + 1).map(row => { const v = toHat(row[column].at.clone().addScaledVector(row[column].out, 0.015)); return [v.x, v.y, v.z] as Point; });
    if (edge.length > 1) add(hat, tubeOf(edge, 0.022, 40), plate);
  }
  // The plaited tail behind, bound in gold.
  const back = grid[0][Math.round(COLS / 2)], tailTop = toHat(back.at);
  const tail: Point[] = [[tailTop.x, tailTop.y + 0.1, tailTop.z], [tailTop.x, tailTop.y - 0.02, tailTop.z - 0.04], [tailTop.x, tailTop.y - 0.12, tailTop.z - 0.03]];
  add(hat, tubeOf(tail, 0.05, 20), plate);
  for (let i = 0; i < 3; i++) add(hat, new THREE.TorusGeometry(0.052, 0.011, 6, 20), new THREE.MeshStandardMaterial({ color: LAPIS, roughness: 0.4 }), tailTop.x, tailTop.y + 0.05 - i * 0.07, tailTop.z - 0.035).rotation.x = Math.PI / 2;
  // The cobra at the brow.
  const front = toHat(bandRow[0].at.clone().addScaledVector(bandRow[0].out, 0.04));
  const cobra = new THREE.Group();
  cobra.position.copy(front);
  hat.add(cobra);
  const rear = new THREE.Group();
  cobra.add(rear);
  const scales = gold(0.45);
  add(rear, tubeOf([[0, -0.02, 0], [0, 0.04, 0.03], [0, 0.1, 0.02], [0, 0.15, 0.03]], 0.022, 20), scales);
  const hood = add(rear, new THREE.SphereGeometry(1, 20, 14), scales, 0, 0.14, 0.03);
  hood.scale.set(0.06, 0.075, 0.018);
  add(rear, new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: LAPIS, roughness: 0.3 }), 0, 0.13, 0.048).scale.set(0.035, 0.05, 0.006);
  const head = new THREE.Group();
  head.position.set(0, 0.2, 0.05);
  rear.add(head);
  add(head, new THREE.SphereGeometry(1, 14, 10), scales).scale.set(0.028, 0.022, 0.038);
  for (const side of [-1, 1]) add(head, new THREE.SphereGeometry(0.007, 8, 6), new THREE.MeshBasicMaterial({ color: "#ff3a2a" }), side * 0.016, 0.008, 0.02);
  const tongue = add(head, tubeOf([[0, -0.006, 0.035], [0, -0.008, 0.06], [-0.008, -0.01, 0.075], [0, -0.008, 0.06], [0.008, -0.01, 0.075]], 0.0025, 10), new THREE.MeshBasicMaterial({ color: "#d81f2a" }));
  keep(cobra);
  return [(time) => {
    // Every six seconds the cobra rears up, sways, flicks its tongue, and settles.
    const k = time % 6, up = k < 2 ? Math.sin(Math.min(1, k / 0.4) * Math.PI / 2) * (k < 1.6 ? 1 : 1 - (k - 1.6) / 0.4) : 0;
    rear.scale.set(1, 1 + up * 0.25, 1);
    rear.rotation.x = -up * 0.25;
    head.rotation.z = Math.sin(time * 3) * 0.15 * up;
    tongue.visible = up > 0.5 && Math.sin(time * 18) > 0;
  }];
}

// ---------- Scarab Crown (Filed Away) ----------

/** A wing of the winged scarab: rows of turquoise, lapis and gold feathers. */
function featherTexture() {
  return canvasTexture(256, 128, (ctx) => {
    ctx.clearRect(0, 0, 256, 128);
    const rows = [[GOLD, 18], [TURQUOISE, 30], [LAPIS, 34], [CARNELIAN, 22], [TURQUOISE, 24]] as const;
    let y = 0;
    rows.forEach(([colour, h], r) => {
      for (let x = 0; x < 256; x += 16) {
        ctx.fillStyle = colour; ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x + 14, y); ctx.lineTo(x + 14, y + h - 6); ctx.quadraticCurveTo(x + 7, y + h + 2 + r, x, y + h - 6); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#8a5e18"; ctx.lineWidth = 1.5; ctx.stroke();
      }
      y += h - 4;
    });
  });
}

/** The diadem's inlay: cells of lapis, turquoise and carnelian, feathered, with gold showing between them. */
function cloisonne() {
  const texture = canvasTexture(512, 64, (ctx) => {
    ctx.clearRect(0, 0, 512, 64);
    const colours = [LAPIS, TURQUOISE, CARNELIAN, TURQUOISE];
    // A row of feathers, and under it a row of little squares.
    for (let i = 0; i < 32; i++) {
      ctx.fillStyle = colours[i % 4];
      const x = i * 16;
      ctx.beginPath(); ctx.moveTo(x + 2, 8); ctx.lineTo(x + 14, 8); ctx.lineTo(x + 14, 34); ctx.quadraticCurveTo(x + 8, 42, x + 2, 34); ctx.closePath(); ctx.fill();
      ctx.fillStyle = colours[(i + 2) % 4];
      ctx.fillRect(x + 3, 46, 10, 10);
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(3, 1);
  return texture;
}

/** A cabochon jewel in a gold setting, facing out along +z. */
function jewel(colour: string, size: number, setting: THREE.Material) {
  const group = new THREE.Group();
  const stone = new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.08, clearcoat: 1, emissive: colour, emissiveIntensity: 0.15 });
  add(group, new THREE.SphereGeometry(size, 18, 12, 0, TAU, 0, Math.PI / 2), stone).rotation.x = Math.PI / 2;
  add(group, new THREE.TorusGeometry(size * 1.05, size * 0.22, 8, 24), setting);
  group.traverse(o => { if ((o as THREE.Mesh).material === stone) o.userData.keepColor = true; });
  return group;
}

/** A little royal cobra standing up, its hood spread, facing out along +z. */
function uraeus(scales: THREE.Material) {
  const group = new THREE.Group();
  add(group, tubeOf([[0, -0.02, 0], [0, 0.03, 0.02], [0, 0.08, 0.01], [0, 0.11, 0.02]], 0.016, 16), scales);
  add(group, new THREE.SphereGeometry(1, 16, 12), scales, 0, 0.1, 0.02).scale.set(0.045, 0.055, 0.014);
  add(group, new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: CARNELIAN, roughness: 0.3 }), 0, 0.1, 0.035).scale.set(0.022, 0.03, 0.005);
  add(group, new THREE.SphereGeometry(1, 12, 8), scales, 0, 0.145, 0.035).scale.set(0.02, 0.016, 0.028);
  return group;
}

/**
 * An Egyptian royal diadem: a broad gold band inlaid with lapis, turquoise and carnelian
 * in cloisonné, gold rims, big cabochon jewels set all the way round, and at the front a
 * raised jewelled plaque flanked by two royal cobras. On the plaque, Khepri's scarab, the
 * beetle that rolls the sun, holds up a glowing carnelian sun; every so often its wing
 * cases lift and it spreads jewelled wings, shimmering, then folds them away. The gold
 * takes the headwear colour.
 */
export function scarabCrown(hat: THREE.Object3D, plate: THREE.Material): Ticker[] {
  const R = 0.6, BAND = 0.15, Y = -0.04;
  if (plate instanceof THREE.MeshStandardMaterial) plate.side = THREE.DoubleSide;
  // The band, flaring a little upwards, with its inlay over the gold and a rim top and bottom.
  const band = new THREE.CylinderGeometry(R * 1.03, R, BAND, 72, 1, true);
  add(hat, band, plate, 0, Y, 0);
  add(hat, band, new THREE.MeshStandardMaterial({ map: cloisonne(), transparent: true, roughness: 0.3, metalness: 0.15, polygonOffset: true, polygonOffsetFactor: -2 }), 0, Y, 0).scale.set(1.003, 1, 1.003);
  hat.children[hat.children.length - 1].userData.keepColor = true;
  for (const [y, r] of [[Y - BAND / 2, R], [Y + BAND / 2, R * 1.03]]) add(hat, new THREE.TorusGeometry(r, 0.018, 8, 72), plate, 0, y, 0).rotation.x = Math.PI / 2;
  // Jewels all the way round, leaving the front for the plaque.
  const stones = [CARNELIAN, LAPIS, TURQUOISE];
  for (let i = 1; i < 10; i++) {
    const a = (i / 10) * TAU, big = i % 2 === 0;
    const set = jewel(stones[i % 3], big ? 0.04 : 0.026, plate);
    set.position.set(Math.sin(a) * (R * 1.015 + 0.012), Y, Math.cos(a) * (R * 1.015 + 0.012));
    set.rotation.y = a;
    hat.add(set);
  }
  // The plaque at the front: an arch of gold with a carnelian at its foot.
  const arch = new THREE.Shape();
  arch.moveTo(-0.15, 0); arch.lineTo(-0.15, 0.2); arch.quadraticCurveTo(-0.15, 0.36, 0, 0.4); arch.quadraticCurveTo(0.15, 0.36, 0.15, 0.2); arch.lineTo(0.15, 0); arch.closePath();
  const plaque = new THREE.Group();
  plaque.position.set(0, Y - BAND / 2, R * 1.02);
  plaque.rotation.x = -0.12;
  hat.add(plaque);
  add(plaque, new THREE.ExtrudeGeometry(arch, { depth: 0.025, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 20 }), plate);
  const inner = new THREE.Shape();
  inner.moveTo(-0.11, 0.03); inner.lineTo(-0.11, 0.2); inner.quadraticCurveTo(-0.11, 0.32, 0, 0.35); inner.quadraticCurveTo(0.11, 0.32, 0.11, 0.2); inner.lineTo(0.11, 0.03); inner.closePath();
  add(plaque, new THREE.ShapeGeometry(inner, 16), new THREE.MeshStandardMaterial({ color: LAPIS, roughness: 0.3, metalness: 0.2 }), 0, 0, 0.037).userData.keepColor = true;
  const foot = jewel(CARNELIAN, 0.03, plate);
  foot.position.set(0, 0.05, 0.045);
  plaque.add(foot);
  // The two cobras either side of it.
  const scales = gold(0.45);
  for (const side of [-1, 1]) {
    const a = side * 0.36, cobra = uraeus(scales);
    cobra.position.set(Math.sin(a) * (R * 1.03), Y + BAND / 2 - 0.01, Math.cos(a) * (R * 1.03));
    cobra.rotation.y = a;
    hat.add(cobra);
  }
  // The scarab, upright on the plaque, its back to the world and its head (and the sun) up.
  const beetle = new THREE.Group();
  beetle.position.set(0, 0.19, 0.075);
  beetle.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)));
  beetle.scale.setScalar(0.62);
  plaque.add(beetle);
  // The body: the back, the thorax, and the head with its toothed edge.
  const thorax = add(beetle, new THREE.SphereGeometry(1, 28, 16, 0, TAU, 0, Math.PI / 2), plate, 0, 0.0, 0.12);
  thorax.scale.set(0.17, 0.1, 0.1);
  const head = add(beetle, new THREE.SphereGeometry(1, 20, 12, 0, TAU, 0, Math.PI / 2), plate, 0, 0, 0.25);
  head.scale.set(0.12, 0.06, 0.07);
  for (let i = -2; i <= 2; i++) add(beetle, new THREE.ConeGeometry(0.014, 0.04, 6), plate, i * 0.035, 0.01, 0.31).rotation.x = Math.PI / 2;
  // The wing cases, which lift.
  const cases: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.set(side * 0.004, 0.02, 0.05);
    beetle.add(hinge);
    const shell = add(hinge, new THREE.SphereGeometry(1, 20, 14, side > 0 ? 0 : Math.PI, Math.PI, 0, Math.PI / 2), plate, 0, 0, -0.14);
    shell.scale.set(0.17, 0.14, 0.2);
    add(hinge, tubeOf([[0, 0.14, -0.04], [0, 0.11, -0.2], [0, 0.02, -0.33]], 0.006, 12), new THREE.MeshStandardMaterial({ color: LAPIS, roughness: 0.3 })).userData.keepColor = true;
    cases.push(hinge);
  }
  // The legs, gripping the circlet.
  const leg = gold(0.3);
  for (const side of [-1, 1]) for (const [z, reach] of [[0.16, 0.26], [0.04, 0.3], [-0.12, 0.27]] as const) {
    add(beetle, tubeOf([[side * 0.12, 0.01, z], [side * reach, 0.04, z + 0.02], [side * (reach + 0.08), -0.14, z + 0.04]], 0.012, 12), leg).userData.keepColor = true;
  }
  // The sun it holds up, glowing.
  const sun = new THREE.Group();
  sun.position.set(0, 0.2, 0.36);
  beetle.add(sun);
  const carnelian = new THREE.MeshStandardMaterial({ color: "#ff6a2a", emissive: "#d8401a", emissiveIntensity: 0.9, roughness: 0.2 });
  add(sun, new THREE.CylinderGeometry(0.11, 0.11, 0.03, 32), carnelian).rotation.x = Math.PI / 2;
  add(sun, new THREE.TorusGeometry(0.11, 0.012, 8, 32), plate);
  for (const side of [-1, 1]) add(beetle, tubeOf([[side * 0.08, 0.04, 0.27], [side * 0.11, 0.12, 0.33], [side * 0.08, 0.2, 0.36]], 0.012, 12), leg).userData.keepColor = true;
  const sunGlow = glowDisc("#ff8a3a", 0.6, 1);
  sunGlow.mesh.position.z = 0.02;
  sun.add(sunGlow.mesh);
  // The great wings, folded away until spread.
  const feathers = new THREE.MeshStandardMaterial({ map: featherTexture(), transparent: true, side: THREE.DoubleSide, roughness: 0.35, metalness: 0.25, emissive: "#14303a", emissiveIntensity: 0.4 });
  const wings: THREE.Group[] = [];
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.08); wingShape.quadraticCurveTo(0.3, 0.22, 0.58, 0.14); wingShape.lineTo(0.56, -0.02); wingShape.quadraticCurveTo(0.3, -0.16, 0, -0.1); wingShape.closePath();
  const wingGeometry = new THREE.ShapeGeometry(wingShape, 16);
  const box = new THREE.Box3().setFromBufferAttribute(wingGeometry.getAttribute("position") as THREE.BufferAttribute);
  const uv = wingGeometry.getAttribute("uv"), wp = wingGeometry.getAttribute("position");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (wp.getX(i) - box.min.x) / (box.max.x - box.min.x), 1 - (box.max.y - wp.getY(i)) / (box.max.y - box.min.y));
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(side * 0.1, 0.06, 0.02);
    beetle.add(wing);
    const blade = add(wing, wingGeometry, feathers);
    blade.scale.x = side;
    wings.push(wing);
  }
  keep(sun); sun.children.forEach(c => { if ((c as THREE.Mesh).material === plate) c.userData.keepColor = false; });
  for (const wing of wings) keep(wing);
  const glints = starSprites(8, { twinkle: 0, billboard: true });
  glints.mesh.userData.keepColor = true;
  beetle.add(glints.mesh);
  return [(time) => {
    // Every eight seconds: the cases lift, the wings sweep open and shimmer, and fold away.
    const k = time % 8, open = k < 3.2 ? Math.sin(Math.min(1, k / 0.7) * Math.PI / 2) * (k < 2.5 ? 1 : 1 - (k - 2.5) / 0.7) : 0;
    cases.forEach((c, i) => { c.rotation.z = (i ? -1 : 1) * open * 0.5; c.rotation.x = -open * 0.2; });
    wings.forEach((wing, i) => {
      const side = i ? 1 : -1;
      wing.scale.setScalar(Math.max(0.001, open));
      wing.rotation.set(-0.15, -side * (1 - open) * 1.2, side * (0.35 + Math.sin(time * 6) * 0.06 * open));
    });
    feathers.emissiveIntensity = 0.3 + open * 0.4 * (0.6 + 0.4 * Math.sin(time * 5));
    carnelian.emissiveIntensity = 0.8 + 0.25 * Math.sin(time * 2);
    sunGlow.material.uniforms.strength.value = 0.45 + 0.15 * Math.sin(time * 2) + open * 0.3;
    sunGlow.material.uniforms.turn.value = time * 0.6;
    for (let i = 0; i < 8; i++) {
      const on = open * Math.pow(Math.max(0, Math.sin(time * 4 + i * 1.7)), 12);
      glints.place(i, (i % 2 ? 1 : -1) * (0.2 + (i >> 1) * 0.12), 0.08 + (i % 3) * 0.03, 0.03, 0.07 * on);
      glints.paint(i, i % 3 ? "#bff7ef" : "#fff3c8", 1.5 * on);
    }
    glints.commit();
  }];
}

// ---------- Crook and Flail (Tagged) ----------

/** A royal staff in bands of gold and lapis. */
function bandedShaft(length: number, radius: number, metalBand: THREE.Material) {
  const shaft = new THREE.Group();
  const lapis = new THREE.MeshStandardMaterial({ color: LAPIS, roughness: 0.3, metalness: 0.2 });
  const BANDS = 9;
  for (let i = 0; i < BANDS; i++) {
    const band = add(shaft, new THREE.CylinderGeometry(radius, radius, length / BANDS, 14), i % 2 ? lapis : metalBand, 0, (i + 0.5) * (length / BANDS), 0);
    if (i % 2) band.userData.keepColor = true;
  }
  return shaft;
}

/**
 * The pharaoh's crook and flail, crossed low on Lemma's front under the face, with a gold
 * clasp where they meet; bands of gold and lapis down each staff, and the flail's beaded
 * strands swaying. `plate` (the neckwear colour) is the gold.
 */
export function crookFlail(neck: THREE.Object3D, plate: THREE.Material, shape: Shell, shell: THREE.BufferGeometry): Ticker[] {
  const offset = neck.position.clone();
  // Where the front of Lemma is, just under the face.
  const frames = loopFrames(collarLoop(shell, shape, 0.014));
  const front = frames.reduce((low, f) => (f.point.y < low.point.y ? f : low));
  const across = new THREE.Vector3(front.tangent.x, 0, front.tangent.z).normalize(), upright = new THREE.Vector3(0, 1, 0);
  const forward = new THREE.Vector3().crossVectors(across, upright);
  const probe = new THREE.Mesh(shell, new THREE.MeshBasicMaterial());
  probe.updateMatrixWorld();
  const hit = new THREE.Raycaster(new THREE.Vector3(0, front.point.y + 0.05, 4), new THREE.Vector3(0, 0, -1)).intersectObject(probe, false)[0];
  (probe.material as THREE.Material).dispose();
  const chest = hit ? hit.point.clone() : front.point.clone().add(new THREE.Vector3(0, 0.05, 0.1));
  const cross = new THREE.Group();
  cross.matrixAutoUpdate = false;
  cross.matrix.makeBasis(across, upright, forward).setPosition(chest.sub(offset).addScaledVector(forward, 0.07));
  neck.add(cross);
  // The crook, leaning out to one side, its hook curling over at the top.
  const crook = new THREE.Group();
  crook.rotation.z = 0.78;
  crook.position.set(0.1, -0.13, 0);
  cross.add(crook);
  crook.add(bandedShaft(0.46, 0.022, plate));
  const hook: Point[] = Array.from({ length: 14 }, (_, i) => { const a = (i / 13) * Math.PI * 1.15; return [-0.07 + Math.cos(a) * 0.07, 0.46 + Math.sin(a) * 0.08, 0]; });
  add(crook, tubeOf([[0, 0.44, 0], ...hook], 0.022, 30), plate);
  // The flail, leaning the other way, with three beaded strands.
  const flail = new THREE.Group();
  flail.rotation.z = -0.78;
  flail.position.set(-0.1, -0.13, 0.02);
  cross.add(flail);
  flail.add(bandedShaft(0.4, 0.02, plate));
  add(flail, new THREE.SphereGeometry(0.03, 12, 10), plate, 0, 0.41, 0);
  const strands: THREE.Group[] = [];
  const bead = new THREE.CylinderGeometry(0.017, 0.021, 0.052, 10), cap = new THREE.ConeGeometry(0.026, 0.056, 10);
  const colours = [GOLD, TURQUOISE, LAPIS, CARNELIAN].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.3, metalness: c === GOLD ? 0.5 : 0.15 }));
  for (let s = 0; s < 3; s++) {
    const strand = new THREE.Group();
    strand.position.set(0, 0.42, 0);
    strand.rotation.z = (s - 1) * 0.45 - 0.9;
    flail.add(strand);
    for (let b = 0; b < 5; b++) add(strand, bead, colours[(b + s) % 4], 0, 0.035 + b * 0.057, 0).userData.keepColor = true;
    add(strand, cap, colours[0], 0, 0.33, 0).userData.keepColor = true;
    strands.push(strand);
  }
  // A gold clasp where they cross.
  add(cross, new THREE.SphereGeometry(0.035, 14, 10), plate, 0, -0.03, 0.03);
  const shine = glowDisc("#fff3c8", 0.22, 1);
  shine.mesh.userData.keepColor = true;
  shine.mesh.position.set(-0.07, 0.5, 0.03);
  crook.add(shine.mesh);
  return [(time) => {
    strands.forEach((strand, s) => { strand.rotation.z = (s - 1) * 0.45 - 0.9 + Math.sin(time * 1.6 + s) * 0.08; });
    const k = time % 5;
    shine.material.uniforms.strength.value = k < 0.5 ? Math.sin((k / 0.5) * Math.PI) * 0.8 : 0;
  }];
}

// ---------- Hieroglyphs (Second Draft) ----------

const GLYPHS = 16;

/** Sixteen hieroglyphs in gold on a 4×4 sheet: ankh, eye, ibis, feather, water, sun, scarab, reed, owl, hand, snake, loaf, cartouche, djed, lotus, mouth. */
function glyphSheet() {
  return canvasTexture(512, 512, (ctx) => {
    ctx.clearRect(0, 0, 512, 512);
    ctx.strokeStyle = "#ffffff"; ctx.fillStyle = "#ffffff"; ctx.lineWidth = 9; ctx.lineCap = "round"; ctx.lineJoin = "round";
    const draw: ((c: CanvasRenderingContext2D) => void)[] = [
      c => { c.beginPath(); c.ellipse(64, 40, 18, 24, 0, 0, TAU); c.moveTo(64, 64); c.lineTo(64, 112); c.moveTo(36, 72); c.lineTo(92, 72); c.stroke(); },
      c => { c.beginPath(); c.moveTo(24, 60); c.quadraticCurveTo(64, 30, 104, 60); c.quadraticCurveTo(64, 82, 24, 60); c.moveTo(30, 38); c.quadraticCurveTo(64, 22, 100, 40); c.moveTo(56, 76); c.lineTo(52, 108); c.moveTo(72, 74); c.quadraticCurveTo(96, 92, 84, 108); c.stroke(); c.beginPath(); c.arc(64, 60, 9, 0, TAU); c.fill(); },
      c => { c.beginPath(); c.moveTo(30, 40); c.quadraticCurveTo(26, 20, 44, 26); c.quadraticCurveTo(54, 30, 52, 46); c.quadraticCurveTo(90, 50, 104, 82); c.lineTo(60, 84); c.quadraticCurveTo(46, 70, 52, 46); c.moveTo(66, 84); c.lineTo(62, 112); c.moveTo(82, 84); c.lineTo(88, 112); c.stroke(); },
      c => { c.beginPath(); c.moveTo(64, 112); c.quadraticCurveTo(58, 60, 72, 16); c.quadraticCurveTo(92, 50, 64, 112); c.stroke(); },
      c => { c.beginPath(); for (let r = 0; r < 3; r++) { c.moveTo(18, 40 + r * 24); for (let x = 18; x <= 110; x += 12) c.lineTo(x, 40 + r * 24 + ((x / 12) % 2 ? -8 : 8)); } c.stroke(); },
      c => { c.beginPath(); c.arc(64, 64, 34, 0, TAU); c.stroke(); c.beginPath(); c.arc(64, 64, 8, 0, TAU); c.fill(); },
      c => { c.beginPath(); c.ellipse(64, 72, 24, 32, 0, 0, TAU); c.moveTo(40, 58); c.lineTo(88, 58); c.moveTo(64, 58); c.lineTo(64, 104); c.moveTo(42, 50); c.lineTo(22, 30); c.moveTo(86, 50); c.lineTo(106, 30); c.moveTo(42, 90); c.lineTo(22, 112); c.moveTo(86, 90); c.lineTo(106, 112); c.stroke(); c.beginPath(); c.arc(64, 30, 12, 0, TAU); c.stroke(); },
      c => { c.beginPath(); c.moveTo(60, 112); c.quadraticCurveTo(56, 60, 70, 18); c.quadraticCurveTo(84, 30, 74, 50); c.moveTo(62, 70); c.quadraticCurveTo(84, 66, 88, 46); c.stroke(); },
      c => { c.beginPath(); c.arc(64, 44, 22, 0, TAU); c.moveTo(42, 56); c.quadraticCurveTo(40, 100, 64, 104); c.quadraticCurveTo(88, 100, 86, 56); c.moveTo(56, 104); c.lineTo(50, 116); c.moveTo(72, 104); c.lineTo(78, 116); c.stroke(); c.beginPath(); c.arc(56, 42, 5, 0, TAU); c.arc(72, 42, 5, 0, TAU); c.fill(); },
      c => { c.beginPath(); c.moveTo(20, 84); c.lineTo(84, 84); c.quadraticCurveTo(108, 84, 108, 66); c.lineTo(60, 66); c.moveTo(60, 66); c.lineTo(100, 52); c.moveTo(84, 84); c.lineTo(100, 100); c.stroke(); },
      c => { c.beginPath(); c.moveTo(16, 96); c.quadraticCurveTo(40, 60, 64, 90); c.quadraticCurveTo(88, 116, 104, 72); c.quadraticCurveTo(110, 52, 96, 46); c.stroke(); c.beginPath(); c.arc(98, 52, 5, 0, TAU); c.fill(); },
      c => { c.beginPath(); c.moveTo(30, 90); c.quadraticCurveTo(28, 44, 64, 40); c.quadraticCurveTo(100, 44, 98, 90); c.closePath(); c.stroke(); },
      c => { c.beginPath(); c.roundRect(30, 14, 68, 92, 30); c.moveTo(30, 112); c.lineTo(98, 112); c.stroke(); c.beginPath(); c.arc(64, 44, 8, 0, TAU); c.fill(); c.fillRect(52, 66, 24, 8); },
      c => { c.beginPath(); c.moveTo(64, 112); c.lineTo(64, 24); for (let y = 28; y <= 52; y += 12) { c.moveTo(38, y); c.lineTo(90, y); } c.stroke(); },
      c => { c.beginPath(); c.moveTo(64, 112); c.lineTo(64, 70); c.moveTo(64, 70); c.quadraticCurveTo(40, 60, 38, 30); c.quadraticCurveTo(56, 40, 64, 70); c.quadraticCurveTo(72, 40, 90, 30); c.quadraticCurveTo(88, 60, 64, 70); c.moveTo(64, 70); c.lineTo(64, 20); c.stroke(); },
      c => { c.beginPath(); c.moveTo(22, 64); c.quadraticCurveTo(64, 30, 106, 64); c.quadraticCurveTo(64, 92, 22, 64); c.closePath(); c.stroke(); },
    ];
    draw.forEach((d, i) => { ctx.save(); ctx.translate((i % 4) * 128, Math.floor(i / 4) * 128); ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 8; d(ctx); ctx.restore(); });
  });
}

/**
 * Hieroglyphs drifting round Lemma in gold, each one writing itself stroke by stroke out
 * of the air, glowing a while, then fading as another is written somewhere else. A cheer
 * lights them all at once.
 */
export function hieroglyphsGlow(group: THREE.Object3D) {
  const sheet = glyphSheet();
  const COUNT = 12;
  const random = seeded(171);
  const glyphs = Array.from({ length: COUNT }, (_, i) => {
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { sheet: { value: sheet }, cell: { value: new THREE.Vector2() }, written: { value: 0 }, strength: { value: 0 } },
      vertexShader: PASS_UV,
      fragmentShader: `uniform sampler2D sheet; uniform vec2 cell; uniform float written; uniform float strength; varying vec2 vUv;
        void main() { vec4 ink = texture2D(sheet, (cell + vUv) / 4.0);
          // Written from the top down and left to right, with a bright nib at the edge.
          float along = (1.0 - vUv.y) * 0.75 + vUv.x * 0.25;
          float shown = 1.0 - smoothstep(written - 0.08, written - 0.04, along);
          float nib = exp(-pow((along - written + 0.06) * 30.0, 2.0)) * step(written, 0.999);
          vec3 c = mix(vec3(1.0, 0.78, 0.32), vec3(1.0, 0.95, 0.75), nib);
          gl_FragColor = vec4(c * 0.8, ink.a * min(1.0, shown + nib * 1.5) * strength); }`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), material);
    mesh.rotation.x = TOWARD_CAMERA;
    mesh.scale.setScalar(0);
    group.add(mesh);
    return { mesh, material, phase: i / COUNT + random() * 0.04, speed: 0.11 + random() * 0.04 };
  });
  const hash = (n: number) => { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
  // Where each glyph is written each time round: spread round Lemma, a different glyph each time.
  const place = (i: number, round: number) => ({ a: (i / COUNT) * TAU + (hash(i * 7.1 + round * 3.3) - 0.5) * 0.9, y: -0.75 + hash(i * 3.7 + round * 5.9) * 1.5, glyph: Math.floor(hash(i * 1.3 + round * 9.7) * GLYPHS) });
  let cheerAt = -Infinity;
  return (time: number, cheer = false) => {
    if (cheer && time - cheerAt > 1.5) cheerAt = time;
    const since = time - cheerAt, flare = since >= 0 && since < 1.4 ? Math.sin((since / 1.4) * Math.PI) : 0;
    glyphs.forEach(({ mesh, material, phase, speed }, i) => {
      const t = time * speed + phase, round = Math.floor(t), u = t - round;
      const { a, y, glyph } = place(i, round);
      const angle = a + time * 0.08;
      mesh.position.set(Math.sin(angle) * 1.15, y + Math.sin(time * 0.7 + i) * 0.04 + u * 0.1, Math.cos(angle) * 0.7);
      mesh.scale.setScalar(1);
      material.uniforms.cell.value.set(glyph % 4, 3 - Math.floor(glyph / 4));
      // Written in the first fifth, held, and faded in the last quarter.
      material.uniforms.written.value = Math.min(1.08, u / 0.2);
      const fade = u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1;
      material.uniforms.strength.value = (0.85 * fade + flare * 0.8) * (0.55 + 0.45 * Math.max(0, Math.cos(angle)));
    });
  };
}

// ---------- Desert Sands (Prolific) ----------

/** How high the sand lies in each body: a little under half full. */
const SAND_LEVEL: Record<Shell, number> = { orb: -0.24, prism: -0.3, pyramid: -0.46, drop: -0.26 };
/** How steep the sand can stand before it slides: its angle of repose, as a slope. */
const REPOSE = 0.07;

/**
 * Desert Sands: a dark glass globe half full of golden sand. It behaves like sand, not
 * liquid: turning Lemma heaps it up one side, and it holds that slope until it's too
 * steep, then slides down in a slump without bouncing back. Its top is lumpy and grainy,
 * reshaping as it shifts; where it slid away, it leaves sand clinging to the glass that
 * trickles back down in thin streams; and a little always trickles, grains running down
 * the inside of the glass.
 */
export function sandGlobe(body: THREE.Object3D, shell: THREE.BufferGeometry, shape: Shell) {
  const group = new THREE.Group();
  body.add(group);
  const level = SAND_LEVEL[shape];
  const uniforms = {
    time: { value: 0 }, level: { value: level }, tiltX: { value: 0 }, tiltZ: { value: 0 }, rise: { value: 0 },
    shift: { value: new THREE.Vector2() }, coatX: { value: 0 }, coatZ: { value: 0 }, sliding: { value: 0 },
  };
  // The dark above the sand.
  const sky = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: "varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec3 vP; void main() { gl_FragColor = vec4(mix(vec3(0.05, 0.035, 0.02), vec3(0.01, 0.01, 0.016), smoothstep(-0.5, 0.6, vP.y)), 1.0); }",
  });
  add(group, shell, sky).scale.setScalar(0.975);
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms,
    // Relative to the body's middle and size but not its rotation, as Living Ink does, so the sand stays upright.
    vertexShader: `varying vec3 vRel; varying vec3 vNormal;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vRel = (world.xyz - modelMatrix[3].xyz) / max(length(modelMatrix[0].xyz), 0.0001);
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * viewMatrix * world; }`,
    fragmentShader: `uniform float time; uniform float level; uniform float tiltX; uniform float tiltZ; uniform float rise;
      uniform vec2 shift; uniform float coatX; uniform float coatZ; uniform float sliding;
      varying vec3 vRel; varying vec3 vNormal;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y); }
      // Lumps and hollows, not waves; they move with the sand as it shifts.
      float lumps(vec2 p) { p += shift; return (noise(p * 3.2) - 0.5) * 0.07 + (noise(p * 7.5 + 3.0) - 0.5) * 0.025; }
      float surfaceAt(vec3 p) { return mix(level + lumps(p.xz) + tiltX * p.x + tiltZ * p.z, 1.5, rise); }
      void main() {
        float top = surfaceAt(vRel), depth = top - vRel.y;
        float grains = hash(floor(vRel * 170.0));
        vec3 sand = vec3(0.78, 0.56, 0.28);
        vec3 normal = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
        float light = 0.6 + 0.4 * max(dot(normal, normalize(vec3(-0.35, 0.65, 0.68))), 0.0);
        if (depth < 0.0) {
          // Above the sand: what clings to the glass where it slid away, running down in thin trickles.
          if (!gl_FrontFacing) discard;
          float coatTop = level + coatX * vRel.x + coatZ * vRel.z + 0.05;
          float above = -depth, reach = max(coatTop - top, 0.0) + 0.06;
          float column = atan(vRel.z, vRel.x) * 38.0;
          float strand = step(0.78, hash2(vec2(floor(column), 7.0))) * smoothstep(0.5, 0.15, abs(fract(column) - 0.5));
          float run = step(0.45, fract(vRel.y * 9.0 + time * (0.6 + hash2(vec2(floor(column), 3.0)))));
          float film = smoothstep(reach, reach * 0.3, above) * (0.35 + 0.65 * step(0.55, grains));
          float trickle = strand * run * smoothstep(reach + 0.25, reach * 0.5, above);
          if (max(film * step(0.12, reach), trickle) < 0.5) discard;
          gl_FragColor = vec4(sand * (0.5 + 0.3 * grains) * light, 1.0);
          return;
        }
        vec3 colour;
        if (gl_FrontFacing) {
          // Against the glass: layers, darker the deeper, every grain just visible.
          float layers = 0.5 + 0.5 * sin((vRel.y - tiltX * vRel.x - tiltZ * vRel.z) * 55.0 + noise(vRel.xz * 6.0) * 4.0);
          colour = sand * (0.5 + 0.16 * layers + 0.22 * grains) * mix(1.0, 0.45, clamp(depth * 1.6, 0.0, 1.0)) * light;
        } else {
          // The top, seen past the edge: dry, grainy, shaded by its lumps; streaked downhill while it slides.
          vec2 e = vec2(0.02, 0.0);
          float slope = (lumps(vRel.xz + e.xy) - lumps(vRel.xz - e.xy)) * 12.0;
          float streak = sliding * step(0.6, hash2(floor(vec2(vRel.x * tiltZ - vRel.z * tiltX, 0.0) * 90.0 + time * 2.0)));
          colour = sand * (0.66 + 0.25 * grains - slope * 0.3 + streak * 0.12);
        }
        // Where the sand meets the glass, a slightly paler line.
        colour += vec3(0.12, 0.09, 0.05) * smoothstep(0.025, 0.0, depth) * (1.0 - rise);
        gl_FragColor = vec4(colour, 1.0); }`,
  });
  add(group, shell, material).scale.setScalar(0.965);
  // Grains trickling down the inside of the glass: how far the glass is from the middle, by height and direction.
  const probe = new THREE.Mesh(shell, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  probe.updateMatrixWorld();
  const box = new THREE.Box3().setFromBufferAttribute(shell.getAttribute("position") as THREE.BufferAttribute);
  const ROWS = 14, TURNS = 16, ray = new THREE.Raycaster(), room: number[][] = [];
  for (let j = 0; j < ROWS; j++) {
    const y = box.min.y + ((j + 0.5) / ROWS) * (box.max.y - box.min.y);
    room.push(Array.from({ length: TURNS }, (_, i) => { const a = (i / TURNS) * TAU; ray.set(new THREE.Vector3(0, y, 0), new THREE.Vector3(Math.cos(a), 0, Math.sin(a))); return ray.intersectObject(probe, false)[0]?.distance ?? 0; }));
  }
  (probe.material as THREE.Material).dispose();
  const roomAt = (y: number, a: number) => {
    const j = Math.max(0, Math.min(ROWS - 1, Math.floor(((y - box.min.y) / (box.max.y - box.min.y)) * ROWS)));
    return room[j][((Math.round((a / TAU) * TURNS) % TURNS) + TURNS) % TURNS];
  };
  const GRAINS = 260;
  const random = seeded(219);
  const grains = Array.from({ length: GRAINS }, () => ({ a: random() * TAU, phase: random(), speed: 0.5 + random() * 0.7, height: random() }));
  const positions = new Float32Array(GRAINS * 3);
  const trickle = new THREE.BufferGeometry();
  trickle.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const dots = new THREE.PointsMaterial({ color: "#c89a58", size: 0.018, transparent: true, opacity: 0.85, depthWrite: false });
  const falling = new THREE.Points(trickle, dots);
  falling.frustumCulled = false;
  group.add(falling);
  let tiltX = 0, tiltZ = 0, coatX = 0, coatZ = 0, lastYaw: number | null = null, lastPitch = 0, slide = 0;
  const shift = uniforms.shift.value;
  /** Sand moves toward where it's pushed, but only once the difference is steeper than it can stand, and never overshoots. */
  const settle = (tilt: number, target: number, dt: number) => {
    const diff = target - tilt;
    if (Math.abs(diff) <= REPOSE) return 0;
    return Math.sign(diff) * Math.min(Math.abs(diff) - REPOSE, 0.9 * dt);
  };
  return {
    mesh: group, material,
    /** As Living Ink's: `dt` is 0 when nothing should move. */
    tick(dt: number, time: number, yaw: number, pitch: number) {
      uniforms.time.value = time;
      let moved = 0;
      if (lastYaw !== null && dt > 0) {
        const clamp = (n: number) => Math.max(-6, Math.min(6, n));
        const pushX = Math.max(-0.32, Math.min(0.32, clamp((yaw - lastYaw) / dt) * 0.14));
        const pushZ = Math.max(-0.32, Math.min(0.32, clamp((pitch - lastPitch) / dt) * 0.14));
        const dx = settle(tiltX, pushX, dt), dz = settle(tiltZ, pushZ, dt);
        tiltX += dx; tiltZ += dz;
        moved = Math.abs(dx) + Math.abs(dz);
        shift.x += dx * 2.5; shift.y += dz * 2.5;
        // Where the sand stood higher, some clings to the glass and drains away slowly.
        const higher = (coat: number, tilt: number) => (Math.abs(tilt) > Math.abs(coat) || Math.sign(tilt) !== Math.sign(coat) ? tilt : coat + (tilt - coat) * Math.min(1, dt * 0.35));
        coatX = higher(coatX, tiltX); coatZ = higher(coatZ, tiltZ);
      }
      slide += (Math.min(1, (moved / Math.max(dt, 1e-3)) * 2) - slide) * Math.min(1, (dt || 0) * 4);
      lastYaw = yaw; lastPitch = pitch;
      uniforms.tiltX.value = tiltX; uniforms.tiltZ.value = tiltZ;
      uniforms.coatX.value = coatX; uniforms.coatZ.value = coatZ;
      uniforms.sliding.value = slide;
      // The trickling grains: down the glass from where sand clings, to the sand below; more of them after a slide.
      const busy = 0.25 + Math.min(0.75, Math.abs(coatX - tiltX) * 5 + Math.abs(coatZ - tiltZ) * 5 + slide);
      falling.quaternion.copy(body.quaternion).invert();
      grains.forEach((g, i) => {
        const shown = g.height < busy;
        const x = Math.cos(g.a), z = Math.sin(g.a);
        const r0 = 0.8;
        const floor = level + (tiltX * x + tiltZ * z) * r0, top = level + (coatX * x + coatZ * z) * r0 + 0.08 + g.height * 0.3;
        const u = (g.phase + time * g.speed * 0.35) % 1, y = top - (top - floor) * u * u;
        const r = roomAt(y, g.a) * 0.95;
        positions[i * 3] = shown ? x * r : 0;
        positions[i * 3 + 1] = shown ? y : -10;
        positions[i * 3 + 2] = shown ? z * r : 0;
      });
      trickle.attributes.position.needsUpdate = true;
    },
  };
}

// ---------- The Sarcophagus (Note Habit) ----------

/** The painted lid: a gold face in a striped headcloth, a broad collar, crossed arms with crook and flail, and rows of glyphs. */
function lidTexture() {
  return canvasTexture(128, 320, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, "#b8862a"); g.addColorStop(0.5, "#f2cd6a"); g.addColorStop(1, "#b8862a");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 320);
    // The headcloth, striped, round the face.
    for (let y = 8; y < 120; y += 12) { ctx.fillStyle = "#1f3f8f"; ctx.fillRect(4, y, 22, 6); ctx.fillRect(102, y, 22, 6); }
    ctx.fillStyle = "#f6d98a"; ctx.beginPath(); ctx.ellipse(64, 62, 30, 38, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = "#14141a"; ctx.beginPath(); ctx.ellipse(52, 56, 7, 4, 0, 0, TAU); ctx.ellipse(76, 56, 7, 4, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = "#14141a"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(42, 50); ctx.lineTo(60, 48); ctx.moveTo(68, 48); ctx.lineTo(86, 50); ctx.moveTo(56, 82); ctx.quadraticCurveTo(64, 86, 72, 82); ctx.stroke();
    ctx.fillStyle = "#1f3f8f"; ctx.fillRect(58, 98, 12, 22);
    // The broad collar.
    ["#2fb3a6", "#1f3f8f", "#c0452a", "#2fb3a6"].forEach((c, i) => { ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(64, 112, 36 + i * 8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); });
    // Crossed arms holding the crook and flail.
    ctx.strokeStyle = "#1f3f8f"; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(40, 150); ctx.lineTo(90, 190); ctx.moveTo(88, 150); ctx.lineTo(38, 190); ctx.stroke();
    ctx.fillStyle = "#f6d98a"; ctx.beginPath(); ctx.arc(52, 168, 8, 0, TAU); ctx.arc(76, 168, 8, 0, TAU); ctx.fill();
    // Columns of glyphs down the legs.
    ctx.fillStyle = "#1f3f8f"; ctx.fillRect(56, 205, 16, 108);
    ctx.strokeStyle = "#f2cd6a"; ctx.lineWidth = 2;
    for (let y = 212; y < 306; y += 16) { ctx.beginPath(); ctx.arc(64, y + 4, 4, 0, TAU); ctx.stroke(); }
    for (const x of [30, 98]) for (let y = 210; y < 310; y += 14) { ctx.strokeStyle = "#7a5214"; ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x + 10, y); ctx.stroke(); }
  });
}

/** The coffin's shape seen from the front: a head, shoulders, and tapering to the feet. */
function coffinShape(w: number, h: number) {
  const shape = new THREE.Shape();
  shape.moveTo(0, h / 2);
  shape.bezierCurveTo(w * 0.42, h / 2, w * 0.42, h * 0.32, w * 0.4, h * 0.26);
  shape.quadraticCurveTo(w * 0.5, h * 0.18, w * 0.47, h * 0.05);
  shape.lineTo(w * 0.32, -h / 2);
  shape.lineTo(-w * 0.32, -h / 2);
  shape.lineTo(-w * 0.47, h * 0.05);
  shape.quadraticCurveTo(-w * 0.5, h * 0.18, -w * 0.4, h * 0.26);
  shape.bezierCurveTo(-w * 0.42, h * 0.32, -w * 0.42, h / 2, 0, h / 2);
  return shape;
}

/** UVs for a shape's front face, from its bounding box. */
function frontUVs(geometry: THREE.BufferGeometry) {
  geometry.computeBoundingBox();
  const b = geometry.boundingBox!, pos = geometry.getAttribute("position"), uv = geometry.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - b.min.x) / (b.max.x - b.min.x), (pos.getY(i) - b.min.y) / (b.max.y - b.min.y));
  return geometry;
}

/** A coffin: its gold trough and its painted lid, hinged on the left. */
function coffin(w: number, h: number, d: number) {
  const group = new THREE.Group();
  const shape = coffinShape(w, h);
  const goldBody = new THREE.MeshStandardMaterial({ color: "#c99a3a", emissive: "#4a3010", emissiveIntensity: 0.35, metalness: 0.5, roughness: 0.35 });
  const trough = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 24 });
  add(group, trough, goldBody, 0, 0, -d);
  // Inside, the dark hollow.
  const hollow = add(group, new THREE.ShapeGeometry(coffinShape(w * 0.86, h * 0.92), 24), matte("#120c06", 0.9), 0, 0, 0.004);
  hollow.userData.keepColor = true;
  const hinge = new THREE.Group();
  hinge.position.set(-w * 0.47, 0, 0.02);
  group.add(hinge);
  const lidGeometry = frontUVs(new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 24 }));
  const painted = new THREE.MeshStandardMaterial({ map: lidTexture(), metalness: 0.35, roughness: 0.4, emissive: "#3a2408", emissiveIntensity: 0.3 });
  add(hinge, lidGeometry, painted, w * 0.47, 0, 0);
  keep(group);
  return { group, hinge, hollow };
}

/** Linen bandage, cream, woven, with darker edges. */
function linenTexture(repeat: number) {
  const texture = canvasTexture(64, 64, (ctx) => {
    ctx.fillStyle = "#e9dcc0"; ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 4) { ctx.fillStyle = y % 8 ? "rgba(120,96,60,0.12)" : "rgba(255,255,255,0.18)"; ctx.fillRect(0, y, 64, 2); }
    ctx.fillStyle = "rgba(110,84,50,0.35)"; ctx.fillRect(0, 0, 64, 5); ctx.fillRect(0, 59, 64, 5);
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, 1);
  return texture;
}

/** A cartoon mummy: a bandaged body and head, two glowing eyes peeping out, and an arm to wave with. */
function mummy() {
  const group = new THREE.Group();
  const linen = new THREE.MeshStandardMaterial({ map: linenTexture(1), roughness: 0.9 });
  linen.map!.repeat.set(1, 6);
  const wrapped = new THREE.Group();
  group.add(wrapped);
  add(wrapped, new THREE.CapsuleGeometry(0.17, 0.42, 8, 20), linen, 0, -0.1, 0);
  add(wrapped, new THREE.SphereGeometry(0.15, 24, 18), linen, 0, 0.32, 0.01);
  // Loose turns of bandage round the body.
  for (let i = 0; i < 5; i++) add(wrapped, new THREE.TorusGeometry(0.175, 0.012, 6, 32), linen, 0, -0.3 + i * 0.12, 0).rotation.set(Math.PI / 2 + (i % 2 ? 0.2 : -0.2), 0, 0);
  const arm = new THREE.Group();
  arm.position.set(0.18, 0.08, 0.02);
  wrapped.add(arm);
  add(arm, new THREE.CapsuleGeometry(0.05, 0.22, 6, 12), linen, 0.0, 0.14, 0);
  // The other arm, on its own shoulder too, for dancing.
  const otherArm = new THREE.Group();
  otherArm.position.set(-0.18, 0.08, 0.02);
  wrapped.add(otherArm);
  add(otherArm, new THREE.CapsuleGeometry(0.05, 0.22, 6, 12), linen, 0.0, 0.14, 0);
  // The eyes, which stay when everything else unwinds.
  const eyeGlow = new THREE.MeshBasicMaterial({ color: "#fff27a" });
  const eyes = new THREE.Group();
  eyes.position.set(0, 0.34, 0.13);
  group.add(eyes);
  for (const side of [-1, 1]) add(eyes, new THREE.SphereGeometry(0.026, 12, 10), eyeGlow, side * 0.055, 0, 0).scale.set(1, 1.3, 0.6);
  add(eyes, new THREE.PlaneGeometry(0.2, 0.05), matte("#1a1410", 0.9), 0, 0, -0.012);
  keep(group);
  return { group, wrapped, arm, otherArm, eyes, eyeGlow };
}

/** A spiral of bandage wound round the body, bottom to top, leaving a slit for the eyes; revealed as it's wound. */
function bodyWrap(shell: THREE.BufferGeometry, eyeY: number) {
  const box = new THREE.Box3().setFromBufferAttribute(shell.getAttribute("position") as THREE.BufferAttribute);
  const linen = new THREE.MeshStandardMaterial({ map: linenTexture(24), roughness: 0.9, side: THREE.DoubleSide });
  const parts: THREE.Mesh[] = [];
  const turns = (from: number, to: number, count: number) => {
    const span = count * TAU;
    const points = windRound(shell, (a) => from + ((to - from) * a) / span, 0, span, 0.025, Math.round(count * 60));
    const mesh = new THREE.Mesh(ribbonAlong(points, 0.2, new THREE.Vector3()), linen);
    parts.push(mesh);
    return mesh;
  };
  const lower = turns(box.min.y + 0.1, eyeY - 0.17, 6.5), upper = turns(eyeY + 0.17, box.max.y - 0.08, 4);
  const group = new THREE.Group();
  group.add(lower, upper);
  // A loose end, fluttering.
  keep(group);
  return { group, parts };
}

/**
 * The Sarcophagus: a little painted coffin to hold. Its animation (see `performItem`) is a
 * dance-off: a mummy steps out of a great sarcophagus and challenges Lemma, the tomb wall
 * lights up in hieroglyphs to the beat, they take turns at the Egyptian side-step, the
 * mummy's bandage wraps Lemma mid-spin, Lemma dances on regardless, and the bandages burst
 * off in a shower of gold glyphs.
 */
export function sarcophagus(prop: THREE.Object3D, root: THREE.Object3D, body: THREE.Object3D, shell: THREE.BufferGeometry, eyeY: number) {
  const mini = coffin(0.2, 0.42, 0.08);
  mini.group.rotation.y = 0.2;
  mini.group.scale.setScalar(1.45);
  prop.add(mini.group);
  // The torchlit dark that falls.
  const darkMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { strength: { value: 0 }, flicker: { value: 0 } },
    vertexShader: "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float strength; uniform float flicker; varying vec2 vP;
      void main() { float r = length(vP * vec2(0.85, 1.0)) / 1.7; if (r > 1.0) discard;
        vec3 c = mix(vec3(0.03, 0.02, 0.01), vec3(0.16, 0.08, 0.02), (1.0 - r) * (0.6 + 0.4 * flicker));
        float fade = 1.0 - smoothstep(0.3, 1.0, r);
        gl_FragColor = vec4(c, strength * 0.88 * fade * fade); }`,
  });
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), darkMaterial);
  dark.position.set(0, 0.1, -3.2);
  dark.renderOrder = -1;
  dark.visible = false;
  root.add(dark);
  // The great sarcophagus, with the mummy inside and a green glow.
  const big = coffin(0.62, 1.45, 0.34);
  big.group.position.set(-1.25, -0.25, -0.1);
  big.group.rotation.y = 0.45;
  big.group.visible = false;
  root.add(big.group);
  const eerie = glowDisc("#7dff9a", 1.3);
  eerie.mesh.position.set(0, 0.1, 0.05);
  big.group.add(eerie.mesh);
  const who = mummy();
  big.group.add(who.group);
  // The bandage stretched from the mummy's hand to Lemma.
  const strand = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.07), new THREE.MeshStandardMaterial({ map: linenTexture(8), roughness: 0.9, side: THREE.DoubleSide }));
  strand.visible = false;
  root.add(keep(strand));
  // Lemma's wrapping, and the strips that fly off it.
  const wrap = bodyWrap(shell, eyeY);
  wrap.group.visible = false;
  body.add(wrap.group);
  const random = seeded(313);
  const stripGeometry = new THREE.PlaneGeometry(0.22, 0.06);
  const stripMaterial = new THREE.MeshStandardMaterial({ map: linenTexture(2), roughness: 0.9, side: THREE.DoubleSide });
  const strips = Array.from({ length: 22 }, () => {
    const mesh = add(root, stripGeometry, stripMaterial);
    mesh.visible = false;
    mesh.userData.keepColor = true;
    const a = random() * TAU, up = (random() - 0.3) * 1.4;
    return { mesh, dir: new THREE.Vector3(Math.cos(a), up, Math.sin(a) * 0.6 + 0.4).normalize(), speed: 1.4 + random() * 1.2, spin: new THREE.Vector3(random() * 9, random() * 9, random() * 9) };
  });
  // Dust when the lid moves or Lemma bonks, and stars round a dizzy head.
  const dust = starSprites(14, { twinkle: 0, billboard: true });
  dust.mesh.visible = false;
  root.add(dust.mesh);
  const stars = starSprites(5, { twinkle: 0, billboard: true });
  stars.mesh.visible = false;
  root.add(stars.mesh);
  const bonk = glowDisc("#fff2b0", 1.2, 1);
  bonk.mesh.rotation.x = TOWARD_CAMERA;
  root.add(bonk.mesh);
  // The dance floor's wall: hieroglyph panels behind, lighting up to the beat, fading out softly at the edges.
  const sheet = glyphSheet();
  const wall = new THREE.Group();
  wall.position.set(0, 0.1, -1.7);
  wall.visible = false;
  root.add(wall);
  const tiles: { mesh: THREE.Mesh; material: THREE.ShaderMaterial; col: number; row: number }[] = [];
  const COLS = 7, ROWS = 4, SIZE = 0.48;
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
    const glyph = (row * 5 + col * 3) % GLYPHS;
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { sheet: { value: sheet }, cell: { value: new THREE.Vector2(glyph % 4, 3 - Math.floor(glyph / 4)) }, strength: { value: 0 }, tint: { value: new THREE.Color("#ffb84a") } },
      vertexShader: PASS_UV,
      fragmentShader: `uniform sampler2D sheet; uniform vec2 cell; uniform float strength; uniform vec3 tint; varying vec2 vUv;
        void main() { vec2 d = abs(vUv - 0.5);
          float frame = smoothstep(0.5, 0.44, max(d.x, d.y)) - smoothstep(0.42, 0.36, max(d.x, d.y));
          float glow = (1.0 - smoothstep(0.0, 0.7, length(vUv - 0.5))) * 0.25;
          float ink = texture2D(sheet, (cell + (vUv - 0.5) * 1.3 + 0.5) / 4.0).a;
          gl_FragColor = vec4(tint, (frame * 0.7 + ink + glow) * strength); }`,
    });
    const mesh = add(wall, new THREE.PlaneGeometry(SIZE * 0.94, SIZE * 0.94), material, (col - (COLS - 1) / 2) * SIZE, (row - (ROWS - 1) / 2) * SIZE, 0);
    tiles.push({ mesh, material, col, row });
  }
  // A torch on each side, flaring on the beat.
  const torches = [-1, 1].map(side => {
    // A bracket on the wall, a bowl, and the flame: tall and soft, flickering.
    const torch = new THREE.Group();
    torch.position.set(side * 1.45, 0.75, -1.5);
    root.add(torch);
    const bronze = metal("#8a6a3a", "#3a2a10", 0.3);
    add(torch, new THREE.CylinderGeometry(0.025, 0.035, 0.32, 10), bronze, 0, -0.16, 0);
    add(torch, new THREE.CylinderGeometry(0.09, 0.05, 0.08, 14), bronze, 0, 0.02, 0);
    const flame = glowDisc("#ff9a3a", 0.7, 0);
    flame.mesh.position.set(0, 0.24, 0.02);
    flame.mesh.scale.set(0.55, 1, 1);
    torch.add(flame.mesh);
    keep(torch);
    torch.visible = false;
    return { ...flame, torch };
  });
  // The finale: gold glyphs bursting off Lemma with the bandages.
  const shower = Array.from({ length: 18 }, (_, i) => {
    const glyph = (i * 7) % GLYPHS;
    const material = new THREE.MeshBasicMaterial({ map: sheet, color: "#ffc85a", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const plane = new THREE.PlaneGeometry(0.2, 0.2);
    const uv = plane.getAttribute("uv");
    for (let k = 0; k < uv.count; k++) uv.setXY(k, ((glyph % 4) + uv.getX(k)) / 4, (3 - Math.floor(glyph / 4) + uv.getY(k)) / 4);
    const mesh = add(root, plane, material);
    mesh.visible = false;
    const a = (i / 18) * TAU + random() * 0.3;
    return { mesh, material, dir: new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.8 + 0.3, 0.3 + random() * 0.4).normalize(), speed: 1.1 + random() * 0.8 };
  });
  return { mini: mini.group, dark, darkMaterial, big: big.group, lid: big.hinge, eerie, who, strand, wrap, strips, dust, stars, bonk, wall, tiles, torches, shower };
}

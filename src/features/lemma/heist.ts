// The Heist: Finance's rewards, for a cartoon break-in at Lemma's own vault (which is why
// it's allowed). Everything is local geometry, canvas and shaders, nothing downloaded. The
// Loot Bag is the centrepiece: a drop in on a rope, a vault door, an avalanche of money.
import * as THREE from "three";
import type { Shell } from "./look";
import { add, lathe, matte, metal, tubeOf, type Point, type Ticker } from "./greatLibrary";
import { seeded, starSprites, TOWARD_CAMERA } from "./cosmos";
import { collarLoop, frontPath, loopFrames, ribbonAlong, ribbonEdge, windRound, type OnBody } from "./wrap";

const TAU = Math.PI * 2;
const PASS_UV = "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const additive = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
const canvasTexture = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

/** A soft round glow, with rays if asked, on a plane facing the camera. */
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
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  mesh.rotation.x = TOWARD_CAMERA;
  return { mesh, material };
}

// ---------- Night-Vision Rig (Paper Trail) ----------

/** The green of a night-vision lens: a sweeping scan line, fizzing noise and soft rings. */
function nightLens() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, power: { value: 1 } },
    vertexShader: PASS_UV,
    fragmentShader: `uniform float time; uniform float power; varying vec2 vUv;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() { vec2 p = vUv - 0.5; float r = length(p) * 2.0; if (r > 1.0) discard;
        float scan = exp(-pow((vUv.y - fract(time * 0.6)) * 18.0, 2.0));
        float noise = h(floor(vUv * 60.0) + floor(time * 20.0)) * 0.25;
        float rings = 0.5 + 0.5 * sin(r * 30.0 - time * 3.0);
        vec3 c = vec3(0.15, 1.0, 0.35) * (0.45 + scan * 0.9 + noise + rings * 0.08) * (1.0 - r * 0.45);
        c += vec3(0.8, 1.0, 0.8) * exp(-pow((r - 0.92) * 20.0, 2.0)) * 0.4;
        gl_FragColor = vec4(c * (0.25 + 0.75 * power), 0.95); }`,
  });
}

/**
 * A night-vision helmet: a rounded tactical shell with a rim, rails down each side with
 * their slots, a battery pack at the back with a cable running over the top to the front
 * mount, and a strobe on the crown blinking. From the mount a hinged arm carries four-tube
 * goggles that flip down over Lemma's eyes (green scan, a glow on the face) and back up.
 * `plate` takes the headwear colour; `eyes` is where the eyes are, in the hat's space.
 */
export function nightVisionRig(hat: THREE.Object3D, plate: THREE.Material, eyes: THREE.Vector3): Ticker[] {
  const dark = matte("#121410", 0.5), rubber = matte("#1c1f1a", 0.85), steel = metal("#8a9098", "#2a2e33", 0.3);
  // The shell: a dome over the head, and its rim.
  const R = 0.66, BASE = -0.13, SQUASH = 0.8;
  const shell = add(hat, new THREE.SphereGeometry(R, 48, 24, 0, TAU, 0, Math.PI / 2), plate, 0, BASE, 0);
  shell.scale.set(1, SQUASH, 1.03);
  const rim = add(hat, new THREE.TorusGeometry(R, 0.03, 10, 72), rubber, 0, BASE, 0);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1, 1.03, 1);
  rim.userData.keepColor = true;
  /** A point on the shell, `lift` off it: `a` round from the front, `e` up from the rim. */
  const on = (a: number, e: number, lift = 0) => new THREE.Vector3(Math.sin(a) * Math.cos(e) * (R + lift), BASE + Math.sin(e) * (R + lift) * SQUASH, Math.cos(a) * Math.cos(e) * (R + lift) * 1.03);
  // The rails down each side, with slots.
  for (const side of [-1, 1]) {
    const rail = new THREE.Group();
    rail.position.copy(on(side * Math.PI / 2, 0.22, 0.02));
    rail.rotation.set(0, 0, -side * 0.22);
    hat.add(rail);
    add(rail, new THREE.BoxGeometry(0.045, 0.07, 0.46), rubber).userData.keepColor = true;
    for (let i = 0; i < 6; i++) add(rail, new THREE.BoxGeometry(0.05, 0.035, 0.03), dark, 0, 0, -0.19 + i * 0.076).userData.keepColor = true;
  }
  // The battery pack at the back, and its light.
  const pack = new THREE.Group();
  pack.position.copy(on(Math.PI, 0.32, 0.04));
  pack.rotation.x = -0.45;
  hat.add(pack);
  add(pack, new THREE.BoxGeometry(0.28, 0.16, 0.1), plate);
  add(pack, new THREE.BoxGeometry(0.29, 0.03, 0.11), rubber, 0, 0.05, 0).userData.keepColor = true;
  const led = new THREE.MeshBasicMaterial({ color: "#ff3a3a" });
  add(pack, new THREE.SphereGeometry(0.016, 8, 6), led, 0.09, -0.02, -0.055).userData.keepColor = true;
  // The strobe on the crown.
  const crown = on(0, Math.PI / 2 - 0.05, 0.02);
  add(hat, new THREE.BoxGeometry(0.1, 0.05, 0.08), rubber, crown.x, crown.y, crown.z - 0.05).userData.keepColor = true;
  const strobe = new THREE.MeshBasicMaterial({ color: "#5a1414" });
  add(hat, new THREE.SphereGeometry(0.022, 10, 8, 0, TAU, 0, Math.PI / 2), strobe, crown.x, crown.y + 0.025, crown.z - 0.05).userData.keepColor = true;
  const flare = glowDisc("#ff5a5a", 0.35);
  flare.mesh.rotation.x = 0;
  flare.mesh.position.set(crown.x, crown.y + 0.05, crown.z - 0.05);
  flare.mesh.userData.keepColor = true;
  hat.add(flare.mesh);
  // The front mount, and the cable over the top from the pack to it.
  const mountAt = on(0, 0.12, 0.03);
  add(hat, new THREE.BoxGeometry(0.2, 0.13, 0.06), plate, mountAt.x, mountAt.y, mountAt.z);
  add(hat, new THREE.BoxGeometry(0.12, 0.05, 0.04), steel, mountAt.x, mountAt.y - 0.02, mountAt.z + 0.035).userData.keepColor = true;
  const cable: Point[] = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map(t => { const a = Math.PI * (1 - t), v = on(a * 0.98 + 0.22, 0.35 + Math.sin(t * Math.PI) * 0.75, 0.025); return [v.x, v.y, v.z]; });
  add(hat, tubeOf(cable, 0.013, 40), rubber).userData.keepColor = true;
  const hinge = new THREE.Group();
  hinge.position.set(mountAt.x, mountAt.y + 0.02, mountAt.z + 0.06);
  hat.add(hinge);
  add(hinge, new THREE.CylinderGeometry(0.03, 0.03, 0.16, 14), steel).rotation.z = Math.PI / 2;
  const reach = new THREE.Vector3().subVectors(eyes, hinge.position), long = reach.length();
  const down = Math.atan2(-reach.z, -reach.y), up = down - 2.5;
  // The arm telescopes: long when down over the eyes, short when flipped up.
  const arm = add(hinge, new THREE.BoxGeometry(0.05, 1, 0.03), plate);
  const goggles = new THREE.Group();
  goggles.scale.setScalar(1.3);
  hinge.add(goggles);
  add(goggles, new THREE.BoxGeometry(0.36, 0.09, 0.1), plate, 0, 0.0, -0.03);
  add(goggles, new THREE.BoxGeometry(0.1, 0.07, 0.06), rubber, 0, 0.05, -0.04).userData.keepColor = true;
  const lens = nightLens();
  // Four tubes: two looking straight ahead over the eyes, two angled out to the sides.
  for (const [x, r, turn] of [[-0.1, 0.06, 0], [0.1, 0.06, 0], [-0.25, 0.05, -0.38], [0.25, 0.05, 0.38]] as const) {
    const tube = new THREE.Group();
    tube.position.set(x, 0, 0.03);
    tube.rotation.y = turn;
    goggles.add(tube);
    add(tube, new THREE.CylinderGeometry(r, r * 0.9, 0.2, 22), plate).rotation.x = Math.PI / 2;
    add(tube, new THREE.CylinderGeometry(r * 1.1, r * 1.1, 0.04, 22), dark, 0, 0, 0.09).rotation.x = Math.PI / 2;
    add(tube, new THREE.TorusGeometry(r * 1.02, 0.009, 6, 24), steel, 0, 0, 0.112).userData.keepColor = true;
    add(tube, new THREE.CircleGeometry(r * 0.92, 28), lens, 0, 0, 0.111).userData.keepColor = true;
  }
  const glow = glowDisc("#4dff7a", 1.0);
  glow.mesh.rotation.x = 0;
  glow.mesh.position.set(0, 0, 0.14);
  glow.mesh.userData.keepColor = true;
  goggles.add(glow.mesh);
  return [(time) => {
    lens.uniforms.time.value = time;
    // Up on the helmet for five seconds, then down over the eyes for four.
    const k = time % 9, lowered = k < 5 ? 0 : k < 5.4 ? (k - 5) / 0.4 : k < 8.6 ? 1 : 1 - (k - 8.6) / 0.4;
    const flip = lowered * lowered * (3 - 2 * lowered);
    hinge.rotation.x = up + (down - up) * flip;
    const length = 0.14 + (long - 0.14) * flip;
    arm.scale.y = length;
    arm.position.y = -length / 2;
    goggles.position.y = -length;
    goggles.rotation.x = -hinge.rotation.x;
    lens.uniforms.power.value = 0.2 + flip * 0.8;
    glow.material.uniforms.strength.value = flip * 0.45;
    led.color.set(Math.floor(time * 1.5) % 2 ? "#5dff8a" : "#1a3a22");
    // The strobe: two quick flashes every two seconds.
    const s = time % 2, on2 = s < 0.08 || (s > 0.2 && s < 0.28);
    strobe.color.set(on2 ? "#ff6a6a" : "#5a1414");
    flare.material.uniforms.strength.value = on2 ? 0.8 : 0;
  }];
}

// ---------- Red Jumpsuit Hood (Autopilot) ----------

/** A heavy cotton twill, white so the jumpsuit colour tints it, with a stitched seam near the top. */
function twillTexture() {
  const texture = canvasTexture(256, 64, (ctx) => {
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 256, 64);
    for (let x = -64; x < 256; x += 5) { ctx.strokeStyle = "rgba(0,0,0,0.08)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 64); ctx.lineTo(x + 64, 0); ctx.stroke(); }
    ctx.strokeStyle = "rgba(0,0,0,0.3)"; ctx.setLineDash([6, 4]); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(256, 12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 54); ctx.lineTo(256, 54); ctx.stroke();
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 1);
  return texture;
}

/** A band standing up off a loop round the body, flaring outwards, like a collar. */
function standingBand(loop: OnBody[], height: number, flare: number, offset: THREE.Vector3) {
  const frames = loopFrames(loop);
  const positions: number[] = [], uvs: number[] = [], index: number[] = [];
  const tops: THREE.Vector3[] = [];
  frames.forEach((f, i) => {
    const foot = f.point.clone().addScaledVector(f.normal, 0.006).sub(offset);
    const top = f.point.clone().addScaledVector(f.normal, 0.006 + flare).addScaledVector(f.up, height).sub(offset);
    tops.push(top);
    positions.push(foot.x, foot.y, foot.z, top.x, top.y, top.z);
    uvs.push(i / (frames.length - 1), 0, i / (frames.length - 1), 1);
    if (i) { const a = (i - 1) * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return { geometry, tops, frames };
}

/**
 * A hood over the back of the head, laid on the body by casting rays out from its middle:
 * from the collar behind (`from`, an angle of elevation) up over the top, wide at the
 * bottom and reaching forward over the head above the face, pushed out a little and
 * rippled into soft folds. Also gives the line round its opening, for a rolled edge.
 */
function hoodFrom(shell: THREE.BufferGeometry, from: number, offset: THREE.Vector3) {
  const probe = new THREE.Mesh(shell, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  probe.updateMatrixWorld();
  const ray = new THREE.Raycaster(), origin = new THREE.Vector3(0, 0, 0), dir = new THREE.Vector3();
  const ROWS = 22, COLS = 44, CLOSE = 1.05;
  const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
  const halfWidth = (e: number) => 1.75 + (Math.PI - 1.75) * smooth((e - from) / (CLOSE - from));
  const grid: THREE.Vector3[][] = [];
  for (let j = 0; j <= ROWS; j++) {
    const e = from + ((Math.PI / 2 - 0.02 - from) * j) / ROWS, w = Math.min(Math.PI - 0.01, halfWidth(e));
    const row: THREE.Vector3[] = [];
    for (let i = 0; i <= COLS; i++) {
      const az = Math.PI - w + (2 * w * i) / COLS;
      dir.set(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e));
      ray.set(origin, dir);
      const hit = ray.intersectObject(probe, false)[0];
      const at = hit ? hit.point.clone() : dir.clone().multiplyScalar(0.8);
      const fold = 0.055 + 0.016 * Math.sin(az * 9 + e * 3) * Math.min(1, (e - from) * 3);
      row.push(at.addScaledVector(dir, fold).sub(offset));
    }
    grid.push(row);
  }
  (probe.material as THREE.Material).dispose();
  const positions: number[] = [], index: number[] = [], uvs: number[] = [];
  grid.forEach((row, j) => row.forEach((v, i) => { positions.push(v.x, v.y, v.z); uvs.push(i / COLS, j / ROWS); }));
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
    const a = j * (COLS + 1) + i, b = a + COLS + 1;
    index.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // The opening: up one side, over the head where the two sides meet, and down the other.
  const meet = grid.findIndex((_, j) => halfWidth(from + ((Math.PI / 2 - 0.02 - from) * j) / ROWS) >= Math.PI - 0.02);
  const top = meet < 0 ? ROWS : meet;
  const rim = [...grid.slice(0, top + 1).map(row => row[0]), ...grid.slice(0, top + 1).reverse().map(row => row[COLS])];
  return { geometry, rim };
}

/**
 * The heist crew's red jumpsuit: a thick standing collar all the way round with a rolled
 * edge, the hood pulled up over the back of the head, a zip down the front with its pull, and drawstrings
 * lying either side. The hood breathes a little as Lemma moves; the zip pull glints.
 * `fabric` takes the jumpsuit colour.
 */
export function jumpsuitHood(neck: THREE.Object3D, fabric: THREE.Material, shape: Shell, shell: THREE.BufferGeometry): Ticker[] {
  if (fabric instanceof THREE.MeshStandardMaterial) { fabric.map = twillTexture(); fabric.needsUpdate = true; }
  const offset = neck.position.clone();
  const loop = collarLoop(shell, shape, 0.012);
  const { geometry, tops, frames } = standingBand(loop, 0.13, 0.025, offset);
  add(neck, geometry, fabric);
  add(neck, tubeOf(tops.map(p => [p.x, p.y, p.z] as Point), 0.022, 200, true), fabric);
  add(neck, tubeOf(loop.map(p => { const q = p.point.clone().addScaledVector(p.normal, 0.012).sub(offset); return [q.x, q.y, q.z] as Point; }), 0.012, 200, true), fabric);
  // The hood, pulled up over the back of the head: the body's own shell, behind and above
  // the collar, a little larger, in soft folds, with a rolled edge round its opening.
  const back = frames.reduce((far, f) => (f.point.z < far.point.z ? f : far));
  const hoodGeometry = hoodFrom(shell, Math.atan2(back.point.y, Math.hypot(back.point.x, back.point.z)) + 0.02, offset);
  const hood = add(neck, hoodGeometry.geometry, fabric);
  add(neck, tubeOf(hoodGeometry.rim.map(v => [v.x, v.y, v.z] as Point), 0.03, 120), fabric);
  const breathe = hood;
  // The zip down the front, and its pull.
  const front = frames.reduce((low, f) => (f.point.y < low.point.y ? f : low));
  const top = front.point;
  const zipLine = frontPath(shell, [[top.x, top.y + 0.08], [top.x, top.y - 0.12], [top.x, top.y - 0.32]], 0.01, 40);
  const silver = metal("#d7dce2", "#2a2e33", 0.25);
  const teeth = new THREE.InstancedMesh(new THREE.BoxGeometry(0.028, 0.008, 0.01), silver, zipLine.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1);
  zipLine.forEach((p, i) => {
    q.setFromUnitVectors(zAxis, p.normal);
    m4.compose(p.point.clone().sub(offset).addScaledVector(p.normal, 0.004).add(new THREE.Vector3(i % 2 ? 0.004 : -0.004, 0, 0)), q, new THREE.Vector3(1, 1, 1));
    teeth.setMatrixAt(i, m4);
  });
  teeth.userData.keepColor = true;
  neck.add(teeth);
  const pullAt = zipLine[Math.min(zipLine.length - 1, 6)] ?? { point: top, normal: front.normal };
  const pull = new THREE.Group();
  pull.position.copy(pullAt.point).sub(offset).addScaledVector(pullAt.normal, 0.014);
  pull.quaternion.setFromUnitVectors(zAxis, pullAt.normal);
  neck.add(pull);
  add(pull, new THREE.BoxGeometry(0.045, 0.03, 0.016), silver).userData.keepColor = true;
  const tab = add(pull, new THREE.BoxGeometry(0.03, 0.065, 0.008), silver, 0, -0.045, 0.006);
  tab.userData.keepColor = true;
  const glint = glowDisc("#ffffff", 0.12, 1);
  glint.mesh.rotation.x = 0;
  glint.mesh.position.set(0, -0.05, 0.02);
  glint.mesh.userData.keepColor = true;
  pull.add(glint.mesh);
  // Drawstrings either side of the zip, lying down the front with metal tips.
  for (const side of [-1, 1]) {
    const x = top.x + side * 0.09;
    const cord = frontPath(shell, [[x, top.y + 0.06], [x + side * 0.01, top.y - 0.1], [x + side * 0.03, top.y - 0.22]], 0.012, 20);
    if (cord.length < 2) continue;
    add(neck, tubeOf(cord.map(p => { const v = p.point.clone().sub(offset); return [v.x, v.y, v.z] as Point; }), 0.009, 24), matte("#f2f2f2", 0.7)).userData.keepColor = true;
    const end = cord[cord.length - 1];
    const tip = add(neck, new THREE.CylinderGeometry(0.012, 0.012, 0.04, 10), silver);
    tip.position.copy(end.point).sub(offset);
    tip.userData.keepColor = true;
  }
  return [(time) => {
    const b = Math.sin(time * 1.6);
    breathe.scale.setScalar(1 + b * 0.006);
    tab.rotation.x = Math.sin(time * 2.3) * 0.25;
    const k = time % 5;
    glint.material.uniforms.strength.value = k < 0.4 ? Math.sin((k / 0.4) * Math.PI) * 0.9 : 0;
    glint.material.uniforms.turn.value = time * 2;
  }];
}

// ---------- Stack of Gold Bars (Categorised) ----------

/** An ingot: a long tapered block, wider at the bottom than the top. */
function ingot(length: number, width: number, height: number) {
  const geometry = new THREE.CylinderGeometry(0.4 * Math.SQRT2, 0.5 * Math.SQRT2, 1, 4, 1);
  geometry.rotateY(Math.PI / 4);
  geometry.scale(length, height, width);
  return geometry;
}

/** "999.9 FINE GOLD", stamped on each bar's top. */
function stampTexture() {
  return canvasTexture(256, 96, (ctx) => {
    ctx.clearRect(0, 0, 256, 96);
    ctx.strokeStyle = "rgba(90,58,10,0.85)"; ctx.lineWidth = 4; ctx.strokeRect(14, 12, 228, 72);
    ctx.fillStyle = "rgba(90,58,10,0.9)"; ctx.textAlign = "center";
    ctx.font = "bold 30px Georgia, serif"; ctx.fillText("999.9", 128, 46);
    ctx.font = "bold 18px Georgia, serif"; ctx.fillText("FINE GOLD", 128, 72);
  });
}

/**
 * Five gold ingots stacked crosswise on Lemma's head, stamped 999.9, glinting as light
 * catches their edges. The stack sways; now and then the top bar slides out, teeters on
 * the edge, and scoots back into place. `plate` takes the headwear colour.
 */
export function goldBars(hat: THREE.Object3D, plate: THREE.Material): Ticker[] {
  const L = 0.5, W = 0.22, H = 0.13, BASE = 0.15;
  const stack = new THREE.Group();
  stack.position.y = BASE;
  hat.add(stack);
  const bar = ingot(L, W, H);
  const stamp = new THREE.MeshBasicMaterial({ map: stampTexture(), transparent: true, depthWrite: false });
  const stampGeometry = new THREE.PlaneGeometry(L * 0.7, W * 0.62);
  const place = (parent: THREE.Object3D, x: number, y: number, z: number, along: "x" | "z") => {
    const piece = new THREE.Group();
    piece.position.set(x, y, z);
    if (along === "z") piece.rotation.y = Math.PI / 2;
    parent.add(piece);
    add(piece, bar, plate);
    const mark = add(piece, stampGeometry, stamp, 0, H / 2 + 0.002, 0);
    mark.rotation.x = -Math.PI / 2;
    mark.userData.keepColor = true;
    return piece;
  };
  for (const z of [-0.12, 0.12]) place(stack, 0, H / 2, z, "x");
  for (const x of [-0.14, 0.14]) place(stack, x, H * 1.5, 0, "z");
  const slider = new THREE.Group();
  slider.position.y = H * 2.5;
  stack.add(slider);
  place(slider, 0, 0, 0, "x");
  const SPARKS = 6, sparks = starSprites(SPARKS, { twinkle: 0, billboard: true });
  sparks.mesh.userData.keepColor = true;
  stack.add(sparks.mesh);
  const corners = [[L / 2, H * 3, 0.08], [-L * 0.4, H * 2, 0.14], [0.17, H * 2, -0.14], [-0.22, H, 0.12], [0.22, H, -0.12], [0, H * 3, -0.1]];
  return [(time) => {
    stack.rotation.z = Math.sin(time * 1.3) * 0.025;
    stack.rotation.x = Math.sin(time * 0.9 + 1) * 0.02;
    // Every eight seconds: the top bar slides out, teeters, and scoots back with a bounce.
    const k = time % 8;
    const out = k < 1.2 ? Math.sin(Math.min(1, k / 0.8) * Math.PI / 2) : k < 2 ? 1 : k < 2.4 ? 1 - (k - 2) / 0.4 : 0;
    const settle = k > 2.4 && k < 3 ? Math.sin(((k - 2.4) / 0.6) * Math.PI * 3) * (1 - (k - 2.4) / 0.6) : 0;
    slider.position.x = out * 0.24 - settle * 0.03;
    slider.rotation.z = -out * (0.18 + Math.sin(time * 14) * 0.05 * (k > 1 && k < 2 ? 1 : 0));
    slider.position.y = H * 2.5 - out * 0.015;
    for (let i = 0; i < SPARKS; i++) {
      const on = Math.pow(Math.max(0, Math.sin(time * 1.7 + i * 2.1)), 24);
      const [x, y, z] = corners[i];
      sparks.place(i, x, y, z, 0.09 * on);
      sparks.paint(i, "#fff6c8", 1.6 * on);
    }
    sparks.commit();
  }];
}

// ---------- Cash Bandolier (Bills Sorted) ----------

/** A bundle of notes: the money's edge on the sides, a note's face on front and back. */
function bundleMaterials() {
  const edge = canvasTexture(64, 64, (ctx) => {
    ctx.fillStyle = "#cfe8c8"; ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 3) { ctx.fillStyle = y % 6 ? "#8fc893" : "#5aa86a"; ctx.fillRect(0, y, 64, 1); }
  });
  const face = new THREE.MeshStandardMaterial({ map: noteTexture(false), roughness: 0.75 });
  const side = new THREE.MeshStandardMaterial({ map: edge, roughness: 0.85 });
  return [side, side, side, side, face, face];
}

/**
 * A leather bandolier slung across Lemma and round the back, with a gold buckle, and
 * bundles of banknotes tucked into its loops all along the front instead of cartridges.
 * The top notes flutter; every few seconds one slips loose and drifts away.
 * `leather` takes the belt colour.
 */
export function cashBandolier(neck: THREE.Object3D, leather: THREE.Material, shape: Shell, shell: THREE.BufferGeometry): Ticker[] {
  const offset = neck.position.clone();
  const [mid, tilt] = { orb: [-0.42, 0.34], prism: [-0.5, 0.32], pyramid: [-0.66, 0.14], drop: [-0.38, 0.24] }[shape];
  const loop = windRound(shell, (a) => mid + tilt * Math.sin(a), -Math.PI, Math.PI, 0.014, 180);
  add(neck, ribbonAlong(loop, 0.17, offset), leather);
  const thread = matte("#d9b26a", 0.6);
  for (const across of [-0.072, 0.072]) add(neck, tubeOf(ribbonEdge(loop, across, offset, 0.004).map(p => [p.x, p.y, p.z] as Point), 0.0035, 180, true), thread).userData.keepColor = true;
  const frames = loopFrames(loop);
  const angleOf = (f: { point: THREE.Vector3 }) => Math.atan2(f.point.x, f.point.z);
  const bundle = new THREE.BoxGeometry(0.12, 0.27, 0.05);
  const materials = bundleMaterials() as unknown as THREE.Material;
  const flaps: { note: THREE.Object3D; phase: number }[] = [];
  const tops: THREE.Object3D[] = [];
  const noteFront = new THREE.MeshStandardMaterial({ map: noteTexture(false), roughness: 0.7, side: THREE.DoubleSide });
  const noteGeometry = new THREE.PlaneGeometry(0.12, 0.13);
  noteGeometry.translate(0, 0.065, 0);
  const lay = (f: ReturnType<typeof loopFrames>[number], lift: number) => {
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    group.matrix.makeBasis(f.tangent, f.up, f.normal).setPosition(f.point.clone().sub(offset).addScaledVector(f.normal, lift));
    neck.add(group);
    return group;
  };
  [-1.25, -0.82, -0.4, 0.4, 0.82, 1.25].forEach((at, i) => {
    const f = frames.reduce((best, g) => (Math.abs(angleOf(g) - at) < Math.abs(angleOf(best) - at) ? g : best));
    const holder = lay(f, 0.02);
    add(holder, bundle, materials).userData.keepColor = true;
    add(holder, new THREE.BoxGeometry(0.136, 0.09, 0.064), leather);
    add(holder, new THREE.SphereGeometry(0.011, 8, 6), metal("#e0b14a", "#6a4410", 0.3), 0, 0, 0.034).userData.keepColor = true;
    const note = new THREE.Group();
    note.position.set(0, 0.115, 0.026);
    holder.add(note);
    add(note, noteGeometry, noteFront).userData.keepColor = true;
    flaps.push({ note, phase: i * 1.3 });
    tops.push(note);
  });
  // The buckle, in front.
  const buckleAt = frames.reduce((best, g) => (Math.abs(angleOf(g)) < Math.abs(angleOf(best)) ? g : best));
  const buckle = lay(buckleAt, 0.02);
  const brass = metal("#e8bf5a", "#6a4410", 0.3);
  for (const [w, h, x, y] of [[0.17, 0.026, 0, 0.1], [0.17, 0.026, 0, -0.1], [0.026, 0.226, 0.072, 0], [0.026, 0.226, -0.072, 0]]) add(buckle, new THREE.BoxGeometry(w, h, 0.014), brass, x, y, 0).userData.keepColor = true;
  add(buckle, new THREE.BoxGeometry(0.016, 0.16, 0.012), brass, 0, 0, 0.01).userData.keepColor = true;
  // The note that gets away.
  const loose = new THREE.Group();
  neck.add(loose);
  add(loose, noteGeometry, noteFront).userData.keepColor = true;
  const from = new THREE.Vector3(), worldish = new THREE.Vector3();
  return [(time) => {
    flaps.forEach(({ note, phase }) => { note.rotation.x = -0.05 - Math.max(0, Math.sin(time * 3.1 + phase)) * 0.3 * (0.5 + 0.5 * Math.sin(time * 0.7 + phase)); });
    // One slips free every five seconds and drifts up and away, spinning.
    const k = time % 5, which = Math.floor(time / 5) % tops.length, u = k / 2.6;
    loose.visible = u < 1;
    if (loose.visible) {
      tops[which].updateWorldMatrix(true, false);
      from.setFromMatrixPosition(tops[which].matrixWorld);
      neck.worldToLocal(worldish.copy(from));
      loose.position.set(worldish.x + Math.sin(u * 5) * 0.12 + u * 0.35, worldish.y + u * 0.9, worldish.z + u * 0.4);
      loose.rotation.set(u * 6, u * 4, Math.sin(u * 8) * 0.8);
      loose.scale.setScalar(Math.max(0.001, 1 - Math.max(0, u - 0.7) / 0.3));
    }
  }];
}

// ---------- The Heist Mask (Bookkeeper) ----------

const HEIST_MASK = { x0: -0.47, x1: 0.47, y0: -0.45, y1: 0.39 };
const MASK_EYES = { x: 0.22, y: 0.045, rx: 0.1, ry: 0.082 };

/** The mask's sculpted surface, in front of the face. */
function heistRelief(x: number, y: number) {
  const g = (v: number, w: number) => Math.exp(-(v / w) * (v / w));
  const ax = Math.abs(x);
  const curve = -0.95 * x * x - 0.25 * Math.max(0, -y - 0.2) ** 2;
  const forehead = 0.03 * g(x, 0.22) * g(y - 0.27, 0.1);
  const brow = 0.022 * g(ax - 0.21, 0.1) * g(y - 0.16, 0.035);
  const cheek = 0.055 * g(ax - 0.25, 0.09) * g(y + 0.1, 0.075);
  const nose = 0.09 * g(x, 0.032 + Math.max(0, 0.1 - y) * 0.15) * (y < 0.12 && y > -0.14 ? Math.min(1, (0.12 - y) / 0.14) * Math.min(1, (y + 0.14) / 0.03) : 0);
  const chin = 0.035 * g(x, 0.12) * g(y + 0.37, 0.06);
  const grin = -0.012 * g(y - (-0.27 + 0.9 * x * x), 0.012) * (ax < 0.24 ? 1 : 0);
  return 0.035 + curve + forehead + brow + cheek + nose + chin + grin;
}

/** The face of the mask, painted on white so the facewear colour tints the porcelain, and its cut-out. */
function heistPaint() {
  const { x0, x1, y0, y1 } = HEIST_MASK, W = 512, H = Math.round(W * (y1 - y0) / (x1 - x0));
  const px = (x: number) => ((x - x0) / (x1 - x0)) * W, py = (y: number) => ((y1 - y) / (y1 - y0)) * H, k = W / (x1 - x0);
  const outline = (ctx: CanvasRenderingContext2D) => {
    ctx.beginPath();
    ctx.moveTo(px(0), py(0.38));
    ctx.bezierCurveTo(px(0.3), py(0.38), px(0.46), py(0.24), px(0.45), py(0.04));
    ctx.bezierCurveTo(px(0.44), py(-0.2), px(0.28), py(-0.42), px(0), py(-0.44));
    ctx.bezierCurveTo(px(-0.28), py(-0.42), px(-0.44), py(-0.2), px(-0.45), py(0.04));
    ctx.bezierCurveTo(px(-0.46), py(0.24), px(-0.3), py(0.38), px(0), py(0.38));
    ctx.closePath();
  };
  const eyes = (ctx: CanvasRenderingContext2D) => { for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(px(side * MASK_EYES.x), py(MASK_EYES.y), MASK_EYES.rx * k, MASK_EYES.ry * k, side * -0.12, 0, TAU); ctx.fill(); } };
  const cut = canvasTexture(W, H, (ctx) => { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); ctx.fillStyle = "#fff"; outline(ctx); ctx.fill(); ctx.fillStyle = "#000"; eyes(ctx); });
  cut.colorSpace = THREE.NoColorSpace;
  const map = canvasTexture(W, H, (ctx) => {
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
    const shade = ctx.createRadialGradient(px(0), py(0), 0.1 * k, px(0), py(0), 0.5 * k);
    shade.addColorStop(0, "rgba(0,0,0,0)"); shade.addColorStop(1, "rgba(80,60,40,0.22)");
    ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);
    for (const side of [-1, 1]) {
      // Rosy cheeks.
      const blush = ctx.createRadialGradient(px(side * 0.27), py(-0.12), 0, px(side * 0.27), py(-0.12), 0.11 * k);
      blush.addColorStop(0, "rgba(255,110,110,0.55)"); blush.addColorStop(1, "rgba(255,110,110,0)");
      ctx.fillStyle = blush; ctx.fillRect(0, 0, W, H);
      // A shadow round each eye, and a high, sly arched brow.
      ctx.strokeStyle = "rgba(60,40,30,0.35)"; ctx.lineWidth = 0.014 * k;
      ctx.beginPath(); ctx.ellipse(px(side * MASK_EYES.x), py(MASK_EYES.y), (MASK_EYES.rx + 0.008) * k, (MASK_EYES.ry + 0.008) * k, side * -0.12, 0, TAU); ctx.stroke();
      ctx.strokeStyle = "#1a1410"; ctx.lineWidth = 0.013 * k; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(px(side * 0.09), py(0.17)); ctx.quadraticCurveTo(px(side * 0.24), py(0.27), px(side * 0.36), py(0.17)); ctx.stroke();
      // Dimples at the ends of the grin.
      ctx.lineWidth = 0.008 * k;
      ctx.beginPath(); ctx.moveTo(px(side * 0.215), py(-0.2)); ctx.quadraticCurveTo(px(side * 0.24), py(-0.23), px(side * 0.225), py(-0.26)); ctx.stroke();
    }
    // The grin: wide, closed and very pleased with itself.
    ctx.fillStyle = "#c2414a";
    ctx.beginPath(); ctx.moveTo(px(-0.2), py(-0.215)); ctx.quadraticCurveTo(px(0), py(-0.36), px(0.2), py(-0.215)); ctx.quadraticCurveTo(px(0), py(-0.3), px(-0.2), py(-0.215)); ctx.fill();
    ctx.strokeStyle = "#5a1014"; ctx.lineWidth = 0.011 * k;
    ctx.beginPath(); ctx.moveTo(px(-0.2), py(-0.215)); ctx.quadraticCurveTo(px(0), py(-0.33), px(0.2), py(-0.215)); ctx.stroke();
    // A touch of shadow under the nose.
    const nose = ctx.createRadialGradient(px(0), py(-0.13), 0, px(0), py(-0.13), 0.05 * k);
    nose.addColorStop(0, "rgba(80,50,40,0.3)"); nose.addColorStop(1, "rgba(80,50,40,0)");
    ctx.fillStyle = nose; ctx.fillRect(0, 0, W, H);
  });
  return { map, cut };
}

/**
 * The heist mask: white porcelain sculpted into a smug, grinning face, with rosy cheeks,
 * sly arched brows and a black moustache curled up at both ends. Lemma's eyes look out
 * through it. Every few seconds the moustache gives a twirl; light glides over the glaze.
 * The porcelain takes the facewear colour.
 */
export function heistMask(face: THREE.Object3D) {
  const { x0, x1, y0, y1 } = HEIST_MASK;
  const geometry = new THREE.PlaneGeometry(x1 - x0, y1 - y0, 90, 80);
  geometry.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  const pos = geometry.getAttribute("position");
  for (let i = 0; i < pos.count; i++) pos.setZ(i, heistRelief(pos.getX(i), pos.getY(i)));
  geometry.computeVertexNormals();
  const { map, cut } = heistPaint();
  const porcelain = new THREE.MeshStandardMaterial({ color: "#f4efe6", map, alphaMap: cut, alphaTest: 0.5, roughness: 0.28, metalness: 0.04, side: THREE.DoubleSide });
  add(face, geometry, porcelain);
  const back = add(face, geometry, porcelain, 0, 0, -0.012);
  back.scale.set(1.004, 1.004, 1);
  // Elastic round the back.
  const elastic = matte("#18181c", 0.8);
  for (const side of [-1, 1]) add(face, tubeOf([[side * 0.44, 0.06, heistRelief(side * 0.44, 0.06) - 0.01], [side * 0.52, 0.07, -0.12], [side * 0.55, 0.05, -0.24]], 0.012, 12), elastic).userData.keepColor = true;
  // The moustache: thick under the nose, thinning into a curl that turns up at each end.
  const hair = matte("#1a1410", 0.55);
  const curls: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.02, -0.15, heistRelief(side * 0.02, -0.15) + 0.012);
    face.add(pivot);
    const z = (x: number, y: number) => heistRelief(side * 0.02 + x, -0.15 + y) - pivot.position.z + 0.014;
    const thick: [number, number][] = [[0, 0.01], [0.06, -0.005], [0.13, -0.008], [0.2, 0.01]];
    add(pivot, tubeOf(thick.map(([x, y]) => [side * x, y, z(side * x, y)] as Point), 0.019, 16), hair).userData.keepColor = true;
    const curl = new THREE.Group();
    curl.position.set(side * 0.2, 0.01, z(side * 0.2, 0.01));
    pivot.add(curl);
    const spiral: Point[] = [[0, 0, 0], [side * 0.05, 0.035, 0], [side * 0.075, 0.09, 0.005], [side * 0.06, 0.13, 0.01], [side * 0.03, 0.125, 0.012], [side * 0.025, 0.1, 0.014], [side * 0.042, 0.095, 0.015]];
    add(curl, tubeOf(spiral, 0.01, 30), hair).userData.keepColor = true;
    add(curl, new THREE.SphereGeometry(0.011, 8, 6), hair, side * 0.042, 0.095, 0.015).userData.keepColor = true;
    curls.push(curl);
  }
  const shine = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, cut: { value: cut } },
    vertexShader: "varying vec3 vP; varying vec2 vUv; void main() { vP = position; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time; uniform sampler2D cut; varying vec3 vP; varying vec2 vUv;
      void main() { if (texture2D(cut, vUv).r < 0.5) discard;
        float sweep = fract(time * 0.12) * 2.4 - 1.2;
        gl_FragColor = vec4(1.0, 1.0, 1.0, exp(-pow((vP.x + vP.y * 0.6 - sweep) * 9.0, 2.0)) * 0.35); }`,
  });
  add(face, geometry, shine, 0, 0, 0.003).userData.keepColor = true;
  const tickers: Ticker[] = [(time) => {
    shine.uniforms.time.value = time;
    // A twirl every six seconds: the curls wind up, and spring back.
    const k = time % 6, twirl = k < 0.9 ? Math.sin((k / 0.9) * Math.PI * 2) * (1 - k / 0.9) : 0;
    curls.forEach((curl, i) => { const side = i ? 1 : -1; curl.rotation.z = side * twirl * 0.5; curl.scale.setScalar(1 + Math.abs(twirl) * 0.12); });
  }];
  return { porcelain, tickers };
}

// ---------- Security Lasers (for the Loot Bag's heist) ----------

/** Red laser beams criss-crossing a space, sweeping slowly, with their emitters glowing. */
function laserGrid(parent: THREE.Object3D, count: number, span: number) {
  const core = additive("#ff2a2a", 0.95), haze = additive("#ff3a3a", 0.25), emitter = additive("#ff6a6a", 0.9);
  const random = seeded(29);
  const beams = Array.from({ length: count }, (_, i) => {
    const pivot = new THREE.Group();
    parent.add(pivot);
    const line = add(pivot, new THREE.CylinderGeometry(0.005, 0.005, span, 6), core);
    const glow = add(pivot, new THREE.CylinderGeometry(0.02, 0.02, span, 8), haze);
    for (const end of [-1, 1]) add(pivot, new THREE.SphereGeometry(0.02, 8, 6), emitter, 0, end * span / 2, 0);
    line.rotation.z = glow.rotation.z = 0;
    pivot.rotation.order = "YXZ";
    return { pivot, y: -0.85 + (i / Math.max(1, count - 1)) * 1.7, spin: (i % 2 ? -1 : 1) * (0.12 + random() * 0.12), tilt: (i % 2 ? -1 : 1) * (0.12 + random() * 0.18), phase: random() * TAU };
  });
  return {
    beams,
    /** `strength` fades them, `alarm` (0 to 1) flares them. */
    update(time: number, strength: number, alarm = 0) {
      core.opacity = 0.95 * strength * (1 + alarm * 0.3);
      haze.opacity = 0.25 * strength + alarm * 0.35;
      emitter.opacity = 0.9 * strength;
      beams.forEach((b) => {
        // Nearly level, criss-crossing, each turning slowly round Lemma and drifting up and down.
        b.pivot.position.set(0, b.y + Math.sin(time * 0.5 + b.phase) * 0.1, 0);
        b.pivot.rotation.set(0, b.phase + time * b.spin, Math.PI / 2 + b.tilt + Math.sin(time * 0.4 + b.phase) * 0.08);
        b.pivot.visible = strength > 0.01;
      });
    },
  };
}

// ---------- Cash Storm (Money Diary) ----------

/** A banknote, front and back, drawn rather than downloaded. */
function noteTexture(back: boolean) {
  return canvasTexture(128, 64, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 128, 64);
    g.addColorStop(0, "#9fd6a0"); g.addColorStop(1, "#5aa86a");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = "#2f6b3c"; ctx.lineWidth = 3; ctx.strokeRect(4, 4, 120, 56);
    ctx.fillStyle = "#2f6b3c"; ctx.font = "bold 16px Georgia, serif";
    ctx.fillText("100", 9, 22); ctx.fillText("100", 88, 56);
    if (back) { ctx.beginPath(); ctx.arc(64, 32, 13, 0, TAU); ctx.lineWidth = 2; ctx.stroke(); ctx.font = "bold 18px Georgia, serif"; ctx.fillText("$", 58, 39); }
    else { ctx.fillStyle = "#cfe8c8"; ctx.beginPath(); ctx.ellipse(64, 32, 15, 18, 0, 0, TAU); ctx.fill(); ctx.fillStyle = "#2f6b3c"; ctx.beginPath(); ctx.arc(64, 28, 6, 0, TAU); ctx.fill(); ctx.fillRect(56, 36, 16, 10); }
  });
}

/**
 * A glass globe full of money in a whirlwind: banknotes flying round in a swirling
 * cyclone, flapping and flipping as they go, gold coins spinning among them, and now and
 * then a gust that throws them all up higher.
 */
export function cashStorm(body: THREE.Object3D, shell: THREE.BufferGeometry) {
  const group = new THREE.Group();
  body.add(group);
  const box = new THREE.Box3().setFromBufferAttribute(shell.getAttribute("position") as THREE.BufferAttribute);
  // How much room there is at each height, so nothing flies out through the glass.
  const probe = new THREE.Mesh(shell, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  probe.updateMatrixWorld();
  const ray = new THREE.Raycaster();
  const BINS = 12, room = Array.from({ length: BINS }, (_, i) => {
    const y = box.min.y + ((i + 0.5) / BINS) * (box.max.y - box.min.y);
    let least = Infinity;
    for (const dir of [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1)]) {
      ray.set(new THREE.Vector3(0, y, 0), dir);
      const hit = ray.intersectObject(probe, false)[0];
      least = Math.min(least, hit ? hit.distance : 0);
    }
    return least;
  });
  (probe.material as THREE.Material).dispose();
  const roomAt = (y: number) => room[Math.max(0, Math.min(BINS - 1, Math.floor(((y - box.min.y) / (box.max.y - box.min.y)) * BINS)))];
  const sky = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {},
    vertexShader: "varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vP;
      void main() { float up = clamp(vP.y * 0.6 + 0.5, 0.0, 1.0);
        vec3 c = mix(vec3(0.02, 0.07, 0.04), vec3(0.08, 0.2, 0.12), up);
        c += vec3(0.45, 0.35, 0.1) * pow(1.0 - abs(vP.y), 6.0) * 0.25;
        gl_FragColor = vec4(c, 1.0); }`,
  });
  add(group, shell, sky).scale.setScalar(0.972);
  const front = new THREE.MeshStandardMaterial({ map: noteTexture(false), roughness: 0.7, side: THREE.FrontSide });
  const backFace = new THREE.MeshStandardMaterial({ map: noteTexture(true), roughness: 0.7, side: THREE.BackSide });
  const noteGeometry = new THREE.PlaneGeometry(0.15, 0.075, 4, 1);
  const random = seeded(61);
  const height = box.max.y - box.min.y;
  const notes = Array.from({ length: 40 }, () => {
    const note = new THREE.Group();
    group.add(note);
    add(note, noteGeometry, front);
    add(note, noteGeometry, backFace);
    return { note, a: random() * TAU, r: 0.35 + random() * 0.6, y: random(), speed: 0.8 + random() * 0.9, flap: random() * TAU, rise: 0.08 + random() * 0.12 };
  });
  const gold = new THREE.MeshStandardMaterial({ color: "#f0c45a", emissive: "#8a5e18", emissiveIntensity: 0.5, metalness: 0.7, roughness: 0.25 });
  const coinGeometry = new THREE.CylinderGeometry(0.03, 0.03, 0.006, 20);
  const coins = Array.from({ length: 14 }, () => ({ coin: add(group, coinGeometry, gold), a: random() * TAU, r: 0.25 + random() * 0.6, y: random(), speed: 1.2 + random() * 0.8 }));
  const glints = starSprites(14, { twinkle: 0, billboard: true });
  group.add(glints.mesh);
  const tick: Ticker = (t) => {
    const gust = Math.max(0, Math.sin(t * 0.6)) ** 6;
    notes.forEach((n, i) => {
      const u = (n.y + t * n.rise * (1 + gust * 2)) % 1, y = box.min.y + height * (0.12 + u * 0.76);
      const reach = roomAt(y) * 0.82 * n.r, a = n.a + t * n.speed * (1.2 - n.r * 0.5);
      n.note.position.set(Math.cos(a) * reach, y + Math.sin(t * 3 + i) * 0.02, Math.sin(a) * reach);
      n.note.rotation.set(Math.sin(t * 4 + n.flap) * 0.9, -a + Math.PI / 2, Math.sin(t * 2.6 + n.flap) * 0.6 + t * 1.5 * (i % 2 ? 1 : -1));
    });
    coins.forEach((c, i) => {
      const u = (c.y + t * 0.1) % 1, y = box.min.y + height * (0.15 + u * 0.7);
      const reach = roomAt(y) * 0.8 * c.r, a = c.a + t * c.speed;
      c.coin.position.set(Math.cos(a) * reach, y, Math.sin(a) * reach);
      c.coin.rotation.set(t * 5 + i, t * 3, 0);
      const flash = Math.pow(Math.max(0, Math.sin(t * 2 + i * 1.7)), 30);
      glints.place(i, c.coin.position.x, c.coin.position.y, c.coin.position.z + 0.02, 0.07 * flash);
      glints.paint(i, "#fff3c8", 1.4 * flash);
    });
    glints.commit();
  };
  tick(3, 0);
  return { group, tick };
}

// ---------- Money Glow (Nest Egg) ----------

/** A gold "$", soft-edged, for the sparkles that pop up now and then. */
function dollarTexture() {
  return canvasTexture(64, 64, (ctx) => {
    ctx.clearRect(0, 0, 64, 64);
    ctx.textAlign = "center"; ctx.font = "bold 50px Georgia, serif";
    ctx.shadowColor = "rgba(255,200,80,0.9)"; ctx.shadowBlur = 10;
    ctx.fillStyle = "#ffe08a"; ctx.fillText("$", 32, 49);
  });
}

/**
 * The glow of money: a warm gold aura behind Lemma, gold coins circling on a tilted ring
 * and flipping as they go, catching the light, a few banknotes drifting up round the sides,
 * and now and then a gold "$" that pops up and fades. A cheer throws the coins out wide,
 * with a shower of glints, and lets them settle back.
 */
export function moneyGlow(group: THREE.Object3D) {
  const aura = glowDisc("#ffc94a", 3.4);
  aura.mesh.rotation.x = 0;
  aura.mesh.position.set(0, 0.05, -0.9);
  aura.mesh.renderOrder = -1;
  aura.mesh.scale.setScalar(0);
  group.add(aura.mesh);
  const gold = new THREE.MeshStandardMaterial({ color: "#f5c94e", emissive: "#b07a1a", emissiveIntensity: 0.6, metalness: 0.55, roughness: 0.25 });
  const rim = new THREE.MeshStandardMaterial({ color: "#d9a632", emissive: "#7a5214", emissiveIntensity: 0.5, metalness: 0.6, roughness: 0.3 });
  const coinGeometry = new THREE.CylinderGeometry(0.078, 0.078, 0.016, 28);
  const COINS = 10;
  const coins = Array.from({ length: COINS }, (_, i) => {
    const coin = new THREE.Group();
    add(coin, coinGeometry, gold).rotation.x = Math.PI / 2;
    add(coin, new THREE.TorusGeometry(0.066, 0.007, 6, 28), rim, 0, 0, 0.009);
    coin.scale.setScalar(0);
    group.add(coin);
    // Each coin glows softly gold.
    const halo = glowDisc("#ffcf5a", 0.42);
    halo.mesh.scale.setScalar(0);
    group.add(halo.mesh);
    return { coin, halo, offset: (i / COINS) * TAU, flip: 1.5 + (i % 4) * 0.5 };
  });
  const noteMaterial = new THREE.MeshStandardMaterial({ map: noteTexture(false), roughness: 0.7, side: THREE.DoubleSide, transparent: true });
  const noteGeometry = new THREE.PlaneGeometry(0.27, 0.135);
  const NOTES = 6;
  const notes = Array.from({ length: NOTES }, (_, i) => {
    const note = add(group, noteGeometry, noteMaterial);
    note.scale.setScalar(0);
    return { note, side: i % 2 ? 1 : -1, phase: i / NOTES, sway: i * 1.9 };
  });
  const dollar = new THREE.MeshBasicMaterial({ map: dollarTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const SIGNS = 3;
  const signs = Array.from({ length: SIGNS }, (_, i) => { const sign = add(group, new THREE.PlaneGeometry(0.34, 0.34), dollar.clone()); sign.rotation.x = TOWARD_CAMERA; sign.scale.setScalar(0); return { sign, phase: i / SIGNS }; });
  const GLINTS = COINS + 10, glints = starSprites(GLINTS, { twinkle: 0, billboard: true });
  group.add(glints.mesh);
  const at = new THREE.Vector3();
  let cheerAt = -Infinity;
  return (time: number, cheer = false) => {
    if (cheer && time - cheerAt > 1.5) cheerAt = time;
    const since = time - cheerAt, burst = since >= 0 && since < 1.4 ? Math.sin((since / 1.4) * Math.PI) : 0;
    aura.mesh.scale.setScalar(1);
    aura.material.uniforms.strength.value = 0.42 + 0.08 * Math.sin(time * 1.3) + burst * 0.3;
    // The coins: round a tilted ring, flipping, thrown wide by a cheer.
    coins.forEach(({ coin, halo, offset, flip }, i) => {
      const a = offset + time * 0.45, r = 1.12 + burst * 0.45;
      at.set(Math.cos(a) * r, 0.05 + Math.sin(a) * 0.32 + Math.sin(time * 1.5 + i) * 0.04 + burst * Math.sin(i * 2.3) * 0.3, Math.sin(a) * r * 0.55);
      coin.position.copy(at);
      coin.rotation.set(0, time * flip + i, 0.25);
      coin.scale.setScalar(1);
      halo.mesh.position.copy(at).z -= 0.04;
      halo.mesh.scale.setScalar(1);
      halo.material.uniforms.strength.value = 0.35 + 0.15 * Math.sin(time * 2 + i) + burst * 0.3;
      // A glint when a coin turns its face to the light.
      const face = Math.pow(Math.max(0, Math.cos(time * flip + i)), 30);
      glints.place(i, at.x, at.y, at.z + 0.03, 0.16 * face);
      glints.paint(i, "#fff3c8", 1.6 * face);
    });
    // The banknotes: drifting up round the sides, flapping, fading at each end.
    notes.forEach(({ note, side, phase, sway }) => {
      const u = (time * 0.09 + phase) % 1, fade = Math.sin(u * Math.PI);
      note.position.set(side * (1.0 + Math.sin(time * 0.8 + sway) * 0.12), -0.95 + u * 2.0, 0.1 + Math.sin(sway) * 0.3);
      note.rotation.set(Math.sin(time * 2.4 + sway) * 0.6, side * 0.4 + Math.sin(time * 0.7 + sway) * 0.5, Math.sin(time * 1.9 + sway) * 0.4);
      note.scale.setScalar(Math.max(0.001, 0.4 + fade * 0.6));
    });
    noteMaterial.opacity = 0.9;
    // Now and then a "$" pops up beside Lemma, and floats away.
    signs.forEach(({ sign, phase }, i) => {
      const u = (time * 0.16 + phase) % 1, on = u < 0.3 ? Math.sin((u / 0.3) * Math.PI) : 0;
      sign.position.set((i - 1) * 0.75 + Math.sin(i * 4.1) * 0.2, 0.55 + u * 1.2, 0.5);
      sign.scale.setScalar(Math.max(0.001, on * (0.8 + u)));
      (sign.material as THREE.MeshBasicMaterial).opacity = on;
    });
    // A cheer: a shower of glints from the coins.
    for (let i = COINS; i < GLINTS; i++) {
      const k = i - COINS, a = k * 2.5 + since * 2;
      glints.place(i, Math.cos(a) * (0.6 + since * 0.9), 0.1 + Math.sin(a) * 0.5 + since * 0.3, 0.6, 0.09 * burst);
      glints.paint(i, k % 2 ? "#ffe08a" : "#ffffff", 1.6 * burst);
    }
    glints.commit();
  };
}

// ---------- The Loot Bag (On Budget) ----------

/** A cartoon money sack: lumpy cloth, a rope tie, a big $, and coins peeking out. */
function moneySack() {
  const sack = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: "#c9a874", roughness: 0.9 });
  add(sack, lathe([[0, -0.15], [0.12, -0.14], [0.16, -0.07], [0.155, 0.03], [0.1, 0.1], [0.045, 0.125], [0.05, 0.14], [0.085, 0.18], [0.06, 0.2], [0, 0.19]], 24), cloth);
  add(sack, new THREE.TorusGeometry(0.05, 0.012, 8, 20), matte("#6b4a2b"), 0, 0.13, 0).rotation.x = Math.PI / 2;
  const sign = canvasTexture(64, 64, (ctx) => { ctx.fillStyle = "#2f6b3c"; ctx.font = "bold 54px Georgia, serif"; ctx.textAlign = "center"; ctx.fillText("$", 32, 52); });
  add(sack, new THREE.PlaneGeometry(0.13, 0.13), new THREE.MeshBasicMaterial({ map: sign, transparent: true, depthWrite: false }), 0, -0.03, 0.158);
  const gold = metal("#f0c45a", "#8a5e18", 0.45);
  for (let i = 0; i < 4; i++) add(sack, new THREE.CylinderGeometry(0.025, 0.025, 0.005, 16), gold, -0.03 + i * 0.02, 0.2 + (i % 2) * 0.008, (i % 2) * 0.01).rotation.set(0.4 + i, 0, 0.3 * i);
  sack.traverse(o => { o.userData.keepColor = true; });
  return sack;
}

/** "LEMMA'S VAULT", on a brass plate: it's Lemma's own, which is the joke. */
function vaultPlate() {
  return canvasTexture(256, 64, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, "#f2d07a"); g.addColorStop(1, "#b88a2e");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = "#6a4410"; ctx.lineWidth = 4; ctx.strokeRect(5, 5, 246, 54);
    ctx.fillStyle = "#4a2e08"; ctx.font = "bold 30px Georgia, serif"; ctx.textAlign = "center"; ctx.fillText("LEMMA'S VAULT", 128, 43);
  });
}

/**
 * A great round bank-vault door in its frame: a thick steel disc with locking bolts all
 * round, a spoked wheel, a dial, the brass plate, and an alarm beacon on top. Behind it,
 * a glow of gold.
 */
function vaultDoor() {
  const vault = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: "#7a8494", emissive: "#14181e", emissiveIntensity: 0.35, metalness: 0.7, roughness: 0.32 });
  const shine = metal("#d2d8de", "#2a2e33", 0.25), dark = matte("#0c0e12", 0.8);
  const R = 0.5;
  // The frame and the dark mouth behind the door.
  add(vault, new THREE.TorusGeometry(R + 0.06, 0.07, 14, 64), steel);
  add(vault, new THREE.CircleGeometry(R + 0.02, 48), dark, 0, 0, -0.05);
  const inside = glowDisc("#ffcf6a", 1.5, 1);
  inside.mesh.rotation.x = 0;
  inside.mesh.position.z = -0.03;
  vault.add(inside.mesh);
  const gold = new THREE.MeshStandardMaterial({ color: "#f0c45a", emissive: "#a8741c", emissiveIntensity: 0.7, metalness: 0.6, roughness: 0.25 });
  const bar = ingot(0.16, 0.08, 0.06);
  for (let row = 0; row < 3; row++) for (let k = 0; k < 4 - row; k++) add(vault, bar, gold, -0.25 + k * 0.17 + row * 0.085, -0.3 + row * 0.065, -0.04);
  // The door, hinged on its left.
  const hinge = new THREE.Group();
  hinge.position.set(-R - 0.02, 0, 0.06);
  vault.add(hinge);
  const door = new THREE.Group();
  door.position.x = R + 0.02;
  hinge.add(door);
  add(door, new THREE.CylinderGeometry(R, R, 0.14, 56), steel).rotation.x = Math.PI / 2;
  add(door, new THREE.TorusGeometry(R * 0.82, 0.018, 8, 56), shine, 0, 0, 0.072);
  add(door, new THREE.TorusGeometry(R * 0.5, 0.012, 8, 48), shine, 0, 0, 0.072);
  const bolts: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU, bolt = add(door, new THREE.CylinderGeometry(0.035, 0.035, 0.14, 12), shine);
    bolt.rotation.z = a - Math.PI / 2;
    bolt.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);
    bolt.userData.angle = a;
    bolts.push(bolt);
  }
  const wheel = new THREE.Group();
  wheel.position.z = 0.1;
  door.add(wheel);
  add(wheel, new THREE.TorusGeometry(0.17, 0.02, 10, 32), shine);
  for (let i = 0; i < 3; i++) add(wheel, new THREE.BoxGeometry(0.36, 0.022, 0.022), shine).rotation.z = (i * Math.PI) / 3;
  add(wheel, new THREE.CylinderGeometry(0.045, 0.045, 0.04, 16), shine).rotation.x = Math.PI / 2;
  const dialHot = new THREE.MeshStandardMaterial({ color: "#2a2e33", emissive: "#ff5a1a", emissiveIntensity: 0, metalness: 0.5, roughness: 0.3 });
  const dial = add(door, new THREE.CylinderGeometry(0.06, 0.06, 0.04, 24), dialHot, 0.3, 0.12, 0.08);
  dial.rotation.x = Math.PI / 2;
  add(door, new THREE.PlaneGeometry(0.4, 0.1), new THREE.MeshBasicMaterial({ map: vaultPlate() }), 0, 0.3, 0.075);
  // The alarm beacon on top of the frame.
  const beaconLight = new THREE.MeshBasicMaterial({ color: "#5a1010" });
  add(vault, new THREE.CylinderGeometry(0.06, 0.07, 0.04, 16), shine, 0, R + 0.14, 0);
  add(vault, new THREE.SphereGeometry(0.06, 16, 10, 0, TAU, 0, Math.PI / 2), beaconLight, 0, R + 0.16, 0);
  const beacon = glowDisc("#ff2a2a", 1.6, 1);
  beacon.mesh.rotation.x = 0;
  beacon.mesh.position.set(0, R + 0.2, 0.1);
  vault.add(beacon.mesh);
  vault.traverse(o => { o.userData.keepColor = true; });
  return { vault, hinge, wheel, bolts, dial, dialHot, inside, beacon, beaconLight, R };
}

/** A cartoon power drill: orange body, black grip and battery, a chuck and a long bit. */
function powerDrill() {
  const drill = new THREE.Group();
  const orange = new THREE.MeshStandardMaterial({ color: "#f07a22", emissive: "#5a2408", emissiveIntensity: 0.3, roughness: 0.45 });
  const black = matte("#1a1a1e", 0.6), steel = metal("#c9ced4", "#2a2e33", 0.2);
  add(drill, new THREE.CapsuleGeometry(0.06, 0.2, 6, 14), orange).rotation.z = Math.PI / 2;
  const grip = add(drill, new THREE.BoxGeometry(0.07, 0.2, 0.08), black, -0.05, -0.12, 0);
  grip.rotation.z = -0.25;
  add(drill, new THREE.BoxGeometry(0.13, 0.06, 0.11), orange, -0.08, -0.24, 0);
  add(drill, new THREE.CylinderGeometry(0.035, 0.045, 0.07, 14), black, 0.17, 0, 0).rotation.z = Math.PI / 2;
  const bit = new THREE.Group();
  bit.position.x = 0.2;
  drill.add(bit);
  add(bit, new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), steel, 0.08, 0, 0).rotation.z = Math.PI / 2;
  for (let i = 0; i < 5; i++) add(bit, new THREE.BoxGeometry(0.012, 0.03, 0.008), steel, 0.03 + i * 0.026, 0, 0).rotation.x = i * 0.9;
  drill.traverse(o => { o.userData.keepColor = true; });
  return { drill, bit, tip: new THREE.Vector3(0.36, 0, 0) };
}

/** A heap of gold coins, its surface paved with them. */
function coinPile(radius: number, height: number) {
  const pile = new THREE.Group();
  const coinsTexture = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = "#b8862a"; ctx.fillRect(0, 0, 256, 256);
    const random = seeded(77);
    for (let i = 0; i < 260; i++) {
      const x = random() * 256, y = random() * 256, r = 9 + random() * 7;
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
      g.addColorStop(0, "#fff0b0"); g.addColorStop(0.6, "#f0c45a"); g.addColorStop(1, "#8a5e18");
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r, r * (0.6 + random() * 0.4), random() * 3, 0, TAU); ctx.fill();
    }
  });
  coinsTexture.wrapS = coinsTexture.wrapT = THREE.RepeatWrapping;
  coinsTexture.repeat.set(3, 2);
  const gold = new THREE.MeshStandardMaterial({ map: coinsTexture, emissive: "#6a4410", emissiveIntensity: 0.45, metalness: 0.55, roughness: 0.35, side: THREE.DoubleSide });
  const profile: [number, number][] = Array.from({ length: 14 }, (_, i) => { const t = i / 13; return [radius * Math.sin((t * Math.PI) / 2) * (1 + 0.04 * Math.sin(i * 2.3)), height * Math.cos((t * Math.PI) / 2) ** 1.4]; });
  const mound = new THREE.LatheGeometry(profile.reverse().map(([x, y]) => new THREE.Vector2(x, y)), 40);
  const pos = mound.getAttribute("position");
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i); pos.setY(i, y + 0.03 * Math.sin(x * 17) * Math.cos(z * 13) * (y > 0.01 ? 1 : 0)); }
  mound.computeVertexNormals();
  add(pile, mound, gold);
  // Coins and notes lying on top, so it isn't just a texture.
  const random = seeded(78);
  const coin = new THREE.CylinderGeometry(0.035, 0.035, 0.008, 18), shiny = metal("#f0c45a", "#8a5e18", 0.4);
  for (let i = 0; i < 46; i++) {
    const a = random() * TAU, r = Math.sqrt(random()) * radius * 0.95, t = r / radius;
    const y = height * Math.cos((t * Math.PI) / 2) ** 1.4;
    const piece = add(pile, coin, shiny, Math.cos(a) * r, y + 0.005, Math.sin(a) * r);
    piece.rotation.set((random() - 0.5) * 0.9, random() * 3, (random() - 0.5) * 0.9);
  }
  pile.traverse(o => { o.userData.keepColor = true; });
  return pile;
}

/**
 * The Loot Bag: a cartoon money sack to hold. Its animation (see `performItem`) is a heist
 * on Lemma's own vault: a drop in on a rope past the lasers, a sneeze held in, a drilled
 * vault door, an avalanche of money, the alarm, and a yank back up as the sack bursts.
 * `masked` adds a heist mask for the job, unless Lemma is already wearing one.
 */
export function lootBag(prop: THREE.Object3D, root: THREE.Object3D, face: THREE.Object3D, masked: boolean) {
  const sack = moneySack();
  sack.scale.setScalar(1.05);
  prop.add(sack);
  // The mask for the job.
  const mask = new THREE.Group();
  mask.position.z = 0.17;
  mask.visible = false;
  face.add(mask);
  const maskTickers = masked ? heistMask(mask).tickers : [];
  mask.traverse(o => { o.userData.keepColor = true; });
  // The darkness that falls, tinting red when the alarm goes off.
  const darkMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { strength: { value: 0 }, alarm: { value: 0 } },
    vertexShader: "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float strength; uniform float alarm; varying vec2 vP;
      void main() { float r = length(vP * vec2(0.85, 1.0)) / 1.7; if (r > 1.0) discard;
        vec3 c = mix(vec3(0.02, 0.03, 0.06), vec3(0.45, 0.02, 0.02), alarm);
        float fade = 1.0 - smoothstep(0.3, 1.0, r);
        gl_FragColor = vec4(c, strength * 0.85 * fade * fade); }`,
  });
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), darkMaterial);
  dark.position.set(0, 0.1, -3.2);
  dark.renderOrder = -1;
  dark.visible = false;
  root.add(dark);
  const lasers = new THREE.Group();
  root.add(lasers);
  const grid = laserGrid(lasers, 5, 2.8);
  // The rope Lemma comes down on, and its clip.
  const ropeGeometry = new THREE.CylinderGeometry(0.016, 0.016, 1, 8);
  ropeGeometry.translate(0, 0.5, 0);
  const rope = new THREE.Mesh(ropeGeometry, matte("#d8c9a3", 0.85));
  rope.visible = false;
  root.add(rope);
  const clip = add(root, new THREE.TorusGeometry(0.045, 0.012, 8, 20), metal("#c9ced4", "#2a2e33", 0.2));
  clip.visible = false;
  // The banknote that tickles, and the tears from not sneezing.
  const noteFront = new THREE.MeshStandardMaterial({ map: noteTexture(false), roughness: 0.7, side: THREE.DoubleSide });
  const noteGeometry = new THREE.PlaneGeometry(0.34, 0.17);
  const tickle = add(root, noteGeometry, noteFront);
  tickle.visible = false;
  const tearMaterial = new THREE.MeshStandardMaterial({ color: "#9ad8ff", emissive: "#3a8ad0", emissiveIntensity: 0.6, roughness: 0.1, transparent: true, opacity: 0.9 });
  const tears = [-1, 1].map(side => { const tear = add(face, new THREE.SphereGeometry(0.025, 10, 8), tearMaterial, side * 0.36, -0.01, 0.3); tear.scale.set(0.8, 1.2, 0.8); tear.visible = false; return tear; });
  // The note that ends up stuck to Lemma's face.
  const stuck = add(face, noteGeometry, noteFront, 0.04, -0.06, 0.4);
  stuck.rotation.z = 0.35;
  stuck.visible = false;
  // The vault, the drill (held in place of the sack), and the sparks.
  const door = vaultDoor();
  door.vault.position.set(1.32, -0.25, -0.6);
  door.vault.rotation.y = -0.75;
  door.vault.scale.setScalar(0.9);
  door.vault.visible = false;
  root.add(door.vault);
  const drill = powerDrill();
  drill.drill.visible = false;
  prop.add(drill.drill);
  const sparks = starSprites(16, { twinkle: 0, billboard: true });
  sparks.mesh.visible = false;
  root.add(sparks.mesh);
  // The heap of money, and everything flying.
  const pile = coinPile(1.25, 0.62);
  pile.position.set(0, -1.25, 0.75);
  pile.visible = false;
  root.add(pile);
  const COINS = 80, NOTES = 30;
  const coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 0.008, 16), metal("#f0c45a", "#8a5e18", 0.45), COINS);
  const notes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.08), noteFront, NOTES);
  for (const mesh of [coins, notes]) { mesh.visible = false; mesh.frustumCulled = false; root.add(mesh); }
  const random = seeded(91);
  const flyers = Array.from({ length: COINS + NOTES }, () => {
    const a = random() * TAU, r = Math.sqrt(random()) * 1.1;
    return { start: random(), land: new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r), rain: new THREE.Vector2((random() - 0.5) * 3.2, -0.2 + random() * 1.0), spin: new THREE.Vector3(random() * 8, random() * 8, random() * 8), phase: random() * TAU };
  });
  const burst = glowDisc("#ffd27a", 2.2, 1);
  burst.mesh.position.set(0, 1.55, 0.6);
  root.add(burst.mesh);
  return { sack, mask, maskTickers, dark, darkMaterial, lasers, grid, rope, clip, tickle, tears, stuck, door, drill, sparks, pile, coins, notes, flyers, burst };
}

// Party Animal: Birthdays' rewards, for a birthday party. Everything is local geometry,
// canvas and shaders, nothing downloaded. The Birthday Cake is the centrepiece: a wish,
// some candles that won't stay out, and a face full of frosting.
import * as THREE from "three";
import type { Shell } from "./look";
import { add, tubeOf, type Point, type Ticker } from "./greatLibrary";
import { seeded, starSprites, TOWARD_CAMERA } from "./cosmos";
import { collarLoop, loopFrames } from "./wrap";

const TAU = Math.PI * 2;
const PASS_UV = "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
/** Party colours, for balloons, confetti and sprinkles. */
const PARTY = ["#ff4f6d", "#ffc23a", "#3ab8ff", "#5ad46a", "#c46aff", "#ff8a3a", "#ff5fb8"];
const canvasTexture = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};
const keep = (o: THREE.Object3D) => { o.traverse(c => { c.userData.keepColor = true; }); return o; };
const shiny = (color: string) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.15 });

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

/** A five-pointed star. */
function star(outer: number, inner: number) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i / 10) * TAU, r = i % 2 ? inner : outer;
    if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  return shape;
}

// ---------- Party Glasses (Never Forget) ----------

/**
 * Big star-shaped party glasses: chunky glittery frames, tinted lenses, arms back to the
 * sides, and sparkles winking at the points of the stars. Every so often they give a
 * little hop. `frame` takes the facewear colour.
 */
export function partyGlasses(face: THREE.Object3D, frame: THREE.Material): Ticker[] {
  const glasses = new THREE.Group();
  face.add(glasses);
  const tints = ["#ff8ac8", "#8ad8ff"];
  for (const side of [-1, 1]) {
    const lens = new THREE.Group();
    lens.position.set(side * 0.225, 0.05, -0.005);
    lens.rotation.set(0, side * 0.22, side * -0.12);
    glasses.add(lens);
    const ring = star(0.2, 0.1);
    ring.holes.push(star(0.155, 0.075) as unknown as THREE.Path);
    add(lens, new THREE.ExtrudeGeometry(ring, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }), frame);
    const glass = new THREE.MeshPhysicalMaterial({ color: tints[side > 0 ? 1 : 0], transparent: true, opacity: 0.32, roughness: 0.05, clearcoat: 1 });
    add(lens, new THREE.ShapeGeometry(star(0.16, 0.078)), glass, 0, 0, 0.015).userData.keepColor = true;
  }
  add(glasses, tubeOf([[-0.09, 0.07, 0.03], [0, 0.1, 0.05], [0.09, 0.07, 0.03]], 0.016, 12), frame);
  for (const side of [-1, 1]) add(glasses, tubeOf([[side * 0.4, 0.08, -0.04], [side * 0.5, 0.08, -0.12], [side * 0.54, 0.05, -0.24]], 0.015, 12), frame);
  const SPARKS = 10, sparks = starSprites(SPARKS, { twinkle: 0, billboard: true });
  sparks.mesh.userData.keepColor = true;
  glasses.add(sparks.mesh);
  const tips: [number, number][] = [];
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (i / 5) * TAU; tips.push([side * 0.225 + Math.cos(a) * 0.21, 0.05 + Math.sin(a) * 0.21]); }
  return [(time) => {
    const k = time % 5, hop = k < 0.35 ? Math.sin((k / 0.35) * Math.PI) : 0;
    glasses.position.y = hop * 0.04;
    glasses.rotation.z = hop * 0.05 * Math.sin(time * 20);
    tips.forEach(([x, y], i) => {
      const on = Math.pow(Math.max(0, Math.sin(time * 2.3 + i * 1.9)), 16);
      sparks.place(i, x, y + hop * 0.04, 0.06, 0.09 * on);
      sparks.paint(i, i % 3 ? "#ffffff" : "#fff3a8", 1.6 * on);
    });
    sparks.commit();
  }];
}

// ---------- Party Hat (Little Details) ----------

/** The hat's pattern: white spiral stripes and gold dots, on transparent, over its colour. */
function hatPattern() {
  const texture = canvasTexture(256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    for (let i = -4; i < 8; i++) { ctx.beginPath(); ctx.moveTo(i * 48, 256); ctx.lineTo(i * 48 + 22, 256); ctx.lineTo(i * 48 + 22 + 180, 0); ctx.lineTo(i * 48 + 180, 0); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = "#ffd23a";
    for (let y = 20; y < 256; y += 46) for (let x = (y / 46) % 2 ? 10 : 34; x < 256; x += 48) { ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill(); }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 1);
  return texture;
}

/**
 * A cone party hat worn at a jaunty angle: striped and spotted, a ruffle round its brim,
 * a fluffy pom-pom on top that bobs about, and now and then a puff of confetti from the
 * tip. `plate` takes the headwear colour.
 */
export function partyHat(hat: THREE.Object3D, plate: THREE.Material): Ticker[] {
  const cone = new THREE.Group();
  cone.position.set(0.06, 0.08, 0.02);
  cone.rotation.z = -0.18;
  hat.add(cone);
  const shell = new THREE.ConeGeometry(0.3, 0.64, 48, 1, true);
  shell.translate(0, 0.32, 0);
  if (plate instanceof THREE.MeshStandardMaterial) plate.side = THREE.DoubleSide;
  add(cone, shell, plate);
  add(cone, shell, new THREE.MeshStandardMaterial({ map: hatPattern(), transparent: true, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })).userData.keepColor = true;
  // The ruffle round the brim.
  const frill = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.7 });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    const puff = add(cone, new THREE.SphereGeometry(0.045, 10, 8), frill, Math.cos(a) * 0.3, 0.01, Math.sin(a) * 0.3);
    puff.scale.set(1, 0.7, 1);
    puff.userData.keepColor = true;
  }
  // The pom-pom, on a spring.
  const spring = new THREE.Group();
  spring.position.y = 0.62;
  cone.add(spring);
  const fluff = new THREE.SphereGeometry(0.085, 24, 18);
  const fp = fluff.getAttribute("position");
  for (let i = 0; i < fp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(fp, i); const n = 1 + 0.18 * Math.sin(v.x * 90) * Math.sin(v.y * 80) * Math.sin(v.z * 70); v.multiplyScalar(n); fp.setXYZ(i, v.x, v.y, v.z); }
  fluff.computeVertexNormals();
  add(spring, fluff, new THREE.MeshStandardMaterial({ color: "#ffe066", emissive: "#5a4410", emissiveIntensity: 0.3, roughness: 0.95 }), 0, 0.06, 0).userData.keepColor = true;
  const PUFF = 12, puff = starSprites(PUFF, { twinkle: 0, billboard: true });
  puff.mesh.userData.keepColor = true;
  cone.add(puff.mesh);
  return [(time, dt) => {
    spring.rotation.z = Math.sin(time * 3.1) * 0.18;
    spring.rotation.x = Math.sin(time * 2.3 + 1) * 0.12;
    // Every six seconds, a pop of confetti from the tip.
    const k = time % 6, u = k / 1.2;
    for (let i = 0; i < PUFF; i++) {
      const a = (i / PUFF) * TAU, on = u < 1 ? 1 - u : 0;
      puff.place(i, Math.cos(a) * u * 0.35, 0.7 + u * 0.3 - u * u * 0.25, Math.sin(a) * u * 0.2 + 0.05, 0.05 * on);
      puff.paint(i, PARTY[i % PARTY.length], 1.5 * on);
    }
    puff.commit();
    void dt;
  }];
}

// ---------- Balloon Garland (Heads Up) ----------

/**
 * A garland of shiny balloons in every colour, tied along a ribbon all the way round
 * Lemma, each bobbing on its own, catching the light. `ribbon` takes the neckwear colour.
 */
export function balloonGarland(neck: THREE.Object3D, ribbon: THREE.Material, shape: Shell, shell: THREE.BufferGeometry): Ticker[] {
  const offset = neck.position.clone();
  const loop = collarLoop(shell, shape, 0.015);
  add(neck, tubeOf(loop.map(p => { const v = p.point.clone().sub(offset); return [v.x, v.y, v.z] as Point; }), 0.014, 200, true), ribbon);
  const frames = loopFrames(loop);
  const COUNT = 13;
  const balloon = new THREE.SphereGeometry(1, 24, 18);
  const bp = balloon.getAttribute("position");
  // Balloon-shaped: a little narrower at the bottom, where it's tied.
  for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); const squeeze = y < 0 ? 1 - 0.25 * y * y : 1; bp.setX(i, bp.getX(i) * squeeze); bp.setZ(i, bp.getZ(i) * squeeze); }
  balloon.computeVertexNormals();
  const knot = new THREE.ConeGeometry(0.018, 0.03, 8);
  const bobs: { pivot: THREE.Group; phase: number }[] = [];
  for (let i = 0; i < COUNT; i++) {
    const f = frames[Math.floor((i / COUNT) * frames.length)];
    const pivot = new THREE.Group();
    pivot.position.copy(f.point).sub(offset);
    pivot.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.tangent, f.up, f.normal));
    neck.add(pivot);
    const colour = shiny(PARTY[i % PARTY.length]);
    const body = add(pivot, balloon, colour, 0, 0.07, 0.11);
    body.scale.set(0.095, 0.115, 0.095);
    add(pivot, knot, colour, 0, -0.04, 0.11).rotation.x = Math.PI;
    keep(pivot);
    bobs.push({ pivot, phase: i * 1.7 });
  }
  return [(time) => {
    bobs.forEach(({ pivot, phase }) => {
      const k = pivot.children[0];
      k.position.y = 0.07 + Math.sin(time * 2.2 + phase) * 0.014;
      k.rotation.z = Math.sin(time * 1.7 + phase) * 0.15;
    });
  }];
}

// ---------- Confetti (Full Circle) ----------

/**
 * Confetti drifting down round Lemma: little papers in every colour, fluttering and
 * flipping as they fall, with a few curls of streamer twirling among them. A cheer is a
 * party popper: a burst of confetti shooting up and out, then floating down.
 */
export function confettiGlow(group: THREE.Object3D) {
  const COUNT = 100;
  const random = seeded(311);
  const paper = new THREE.PlaneGeometry(0.065, 0.04);
  const pieces = Array.from({ length: COUNT }, (_, i) => {
    const material = new THREE.MeshBasicMaterial({ color: PARTY[i % PARTY.length], side: THREE.DoubleSide, transparent: true });
    const mesh = new THREE.Mesh(paper, material);
    mesh.scale.setScalar(0);
    group.add(mesh);
    return { mesh, material, a: random() * TAU, r: 0.95 + random() * 0.35, phase: random(), fall: 0.07 + random() * 0.05, spin: new THREE.Vector3(1 + random() * 3, 1 + random() * 3, random() * 2) };
  });
  // Streamers: curly ribbons, twirling as they fall.
  const curls = Array.from({ length: 4 }, (_, i) => {
    const points: Point[] = Array.from({ length: 30 }, (_, k) => { const t = k / 29, a = t * TAU * 2.5; return [Math.cos(a) * 0.04, -t * 0.32, Math.sin(a) * 0.04]; });
    const mesh = add(group, tubeOf(points, 0.008, 80), new THREE.MeshBasicMaterial({ color: PARTY[(i * 2) % PARTY.length] }));
    mesh.scale.setScalar(0);
    return { mesh, a: (i / 4) * TAU + 0.4, phase: i / 4 };
  });
  let cheerAt = -Infinity;
  return (time: number, cheer = false) => {
    if (cheer && time - cheerAt > 1.5) cheerAt = time;
    const since = time - cheerAt, popping = since >= 0 && since < 2;
    pieces.forEach(({ mesh, material, a, r, phase, fall, spin }, i) => {
      mesh.scale.setScalar(1);
      if (popping) {
        // The popper: up and out from below, then floating down.
        const u = since / 2, angle = a, reach = 0.4 + u * 1.1;
        mesh.position.set(Math.cos(angle) * reach, -0.6 + u * 2.2 - u * u * 1.8, Math.sin(angle) * reach * 0.6 + 0.2);
        material.opacity = 1 - Math.max(0, u - 0.7) / 0.3;
      } else {
        const u = (phase + time * fall) % 1, angle = a + time * 0.15 + Math.sin(time * 0.8 + i) * 0.1;
        mesh.position.set(Math.cos(angle) * r, 1.0 - u * 2.1, Math.sin(angle) * r * 0.65 - 0.05);
        material.opacity = Math.min(1, Math.sin(u * Math.PI) * 2.5);
      }
      mesh.rotation.set(time * spin.x + i, time * spin.y, time * spin.z);
    });
    curls.forEach(({ mesh, a, phase }) => {
      const u = (phase + time * 0.06) % 1;
      mesh.scale.setScalar(Math.min(1, Math.sin(u * Math.PI) * 3));
      mesh.position.set(Math.cos(a + time * 0.1) * 1.1, 1.05 - u * 2.1, Math.sin(a + time * 0.1) * 0.7);
      mesh.rotation.y = time * 2;
    });
  };
}

/** The cake's side: layers of sponge, jam and cream. */
function layersTexture() {
  return canvasTexture(64, 256, (ctx) => {
    const bands: [string, number][] = [["#f4e2c4", 28], ["#e8b878", 40], ["#ff6f91", 10], ["#fff4ec", 16], ["#e8b878", 40], ["#ff6f91", 10], ["#fff4ec", 16], ["#e8b878", 40], ["#fff4ec", 56]];
    let y = 256;
    for (const [colour, h] of bands) { ctx.fillStyle = colour; ctx.fillRect(0, y - h, 64, h); y -= h; }
  });
}

// ---------- Disco Ball (Every Month) ----------

/** How far it is from `from` to the shell in each of many directions: the nearest, and the way straight up. */
function roomAround(probe: THREE.Mesh, from: THREE.Vector3) {
  const ray = new THREE.Raycaster(), dir = new THREE.Vector3();
  let nearest = Infinity;
  const N = 160;
  for (let i = 0; i < N; i++) {
    // Spread evenly over a sphere (a Fibonacci spiral).
    const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    ray.set(from, dir.set(Math.cos(a) * r, y, Math.sin(a) * r));
    const hit = ray.intersectObject(probe, false)[0];
    nearest = Math.min(nearest, hit ? hit.distance : 0);
  }
  ray.set(from, dir.set(0, 1, 0));
  const up = ray.intersectObject(probe, false)[0]?.distance ?? nearest;
  return { nearest, up };
}

/**
 * A disco ball hanging inside the glass, high up above the face: hundreds of little mirror
 * tiles, turning slowly, each catching a colour from the room, some flashing white as they
 * catch the light; soft coloured beams reaching out from it, and spots of light sweeping
 * round the inside of the glass. It's measured to fit each body: the ball, its chain and
 * its beams all stay inside, and the spots are painted on the glass itself.
 */
export function discoBall(body: THREE.Object3D, shell: THREE.BufferGeometry, faceTop: number) {
  const group = new THREE.Group();
  body.add(group);
  const probe = new THREE.Mesh(shell, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  probe.updateMatrixWorld();
  const box = new THREE.Box3().setFromBufferAttribute(shell.getAttribute("position") as THREE.BufferAttribute);
  // Where it hangs: as high and as big as fits, its bottom not far below the top of the face.
  let best = { y: 0, radius: 0, up: 0 };
  for (let k = 0; k <= 24; k++) {
    const y = faceTop - 0.1 + ((box.max.y - (faceTop - 0.1)) * k) / 24;
    const { nearest, up } = roomAround(probe, new THREE.Vector3(0, y, 0));
    const radius = Math.min(nearest * 0.62, y - (faceTop - 0.18), 0.36);
    if (radius > best.radius) best = { y, radius, up };
  }
  (probe.material as THREE.Material).dispose();
  const { y: centreY, radius, up } = best;
  const centre = new THREE.Vector3(0, centreY, 0);
  const uniforms = { time: { value: 0 }, centre: { value: centre }, turn: { value: 0 } };
  // The spots: directions out from the ball, each a colour, turning with it.
  const SPOTS = 22;
  const random = seeded(613);
  const spotDirs: THREE.Vector3[] = [], spotColours: THREE.Color[] = [];
  for (let i = 0; i < SPOTS; i++) {
    const y = 1 - (2 * (i + 0.5)) / SPOTS, r = Math.sqrt(1 - y * y), a = i * 2.39996 + random();
    spotDirs.push(new THREE.Vector3(Math.cos(a) * r, y * 0.8, Math.sin(a) * r).normalize());
    spotColours.push(new THREE.Color(PARTY[i % PARTY.length]));
  }
  const spotsGlsl = `uniform vec3 spotDirs[${SPOTS}]; uniform vec3 spotColours[${SPOTS}]; uniform float turn; uniform vec3 centre;
    vec3 spots(vec3 p) {
      vec3 d = normalize(p - centre);
      float c = cos(-turn), s = sin(-turn);
      d = vec3(c * d.x - s * d.z, d.y, s * d.x + c * d.z);
      vec3 light = vec3(0.0);
      for (int i = 0; i < ${SPOTS}; i++) light += spotColours[i] * smoothstep(0.985, 0.997, dot(d, spotDirs[i]));
      return light; }`;
  const spotUniforms = { ...uniforms, spotDirs: { value: spotDirs }, spotColours: { value: spotColours } };
  // The dark room inside, with the spots sweeping over its far walls.
  const room = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: spotUniforms,
    vertexShader: "varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vP; ${spotsGlsl}
      void main() { vec3 c = mix(vec3(0.07, 0.03, 0.1), vec3(0.02, 0.015, 0.05), smoothstep(-0.8, 0.8, vP.y));
        gl_FragColor = vec4(c + spots(vP) * 0.75, 1.0); }`,
  });
  add(group, shell, room).scale.setScalar(0.975);
  // The same spots, faintly, on the near glass, as they pass in front.
  const near = new THREE.ShaderMaterial({
    side: THREE.FrontSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: spotUniforms,
    vertexShader: "varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vP; ${spotsGlsl}
      void main() { gl_FragColor = vec4(spots(vP), 0.3); }`,
  });
  add(group, shell, near).scale.setScalar(0.972);
  // The ball: mirror tiles, each reflecting a colour, some flashing.
  const ball = new THREE.Group();
  ball.position.copy(centre);
  group.add(ball);
  const mirror = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 vN; varying vec3 vWorldN; varying vec3 vView;
      void main() { vN = normal; vWorldN = normalize(mat3(modelMatrix) * normal);
        vec4 world = modelMatrix * vec4(position, 1.0); vView = normalize(cameraPosition - world.xyz);
        gl_Position = projectionMatrix * viewMatrix * world; }`,
    fragmentShader: `uniform float time; varying vec3 vN; varying vec3 vWorldN; varying vec3 vView;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 n = normalize(vN);
        float lat = asin(clamp(n.y, -1.0, 1.0)), rows = 16.0;
        float row = floor((lat / 3.14159 + 0.5) * rows);
        float across = max(4.0, floor(rows * 2.0 * cos((row + 0.5) / rows * 3.14159 - 1.5708)));
        float lon = atan(n.z, n.x) / 6.28318 + 0.5;
        vec2 cell = vec2(floor(lon * across), row);
        vec2 f = vec2(fract(lon * across), fract((lat / 3.14159 + 0.5) * rows));
        float grout = smoothstep(0.0, 0.08, f.x) * smoothstep(1.0, 0.92, f.x) * smoothstep(0.0, 0.1, f.y) * smoothstep(1.0, 0.9, f.y);
        // Each tile reflects a colour from the room, which shifts as the ball turns.
        vec3 r = reflect(-normalize(vView), normalize(vWorldN));
        float hue = h(cell) + atan(r.z, r.x) * 0.15 + time * 0.05;
        vec3 colour = 0.5 + 0.5 * cos(6.28318 * (hue + vec3(0.0, 0.33, 0.67)));
        float silver = 0.45 + 0.4 * h(cell + 5.0) + 0.3 * pow(max(r.y, 0.0), 3.0);
        float flash = step(0.985, h(cell + floor(time * 3.0)));
        // Mostly silver; now and then a tile catches a coloured light.
        float tinted = step(0.72, h(cell + floor(time * 0.7 + h(cell) * 3.0)));
        vec3 c = mix(vec3(silver) * vec3(0.9, 0.92, 1.0), colour, 0.15 + 0.6 * tinted) * (0.6 + 0.4 * h(cell + 9.0));
        c = mix(c, vec3(1.0), flash);
        gl_FragColor = vec4(c * grout + vec3(0.05) * (1.0 - grout), 1.0); }`,
  });
  add(ball, new THREE.SphereGeometry(radius, 48, 32), mirror);
  // The chain it hangs from, up to the top of the glass, and its cap.
  const chainLength = Math.max(0, up - radius - 0.02);
  if (chainLength > 0.01) {
    const steel = new THREE.MeshStandardMaterial({ color: "#b8bcc6", metalness: 0.8, roughness: 0.3 });
    add(group, new THREE.CylinderGeometry(0.008, 0.008, chainLength, 6), steel, 0, centreY + radius + chainLength / 2, 0);
    add(group, new THREE.CylinderGeometry(radius * 0.18, radius * 0.22, radius * 0.12, 16), steel, 0, centreY + radius * 0.98, 0);
  }
  // Soft beams reaching out from the ball, no further than the nearest glass.
  const reach = Math.max(0.05, roomAround(new THREE.Mesh(shell, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), centre).nearest * 0.92 - radius);
  const beams = new THREE.Group();
  ball.add(beams);
  const beamMaterials: THREE.ShaderMaterial[] = [];
  for (let i = 0; i < 6; i++) {
    const cone = new THREE.ConeGeometry(reach * 0.22, reach, 16, 1, true);
    cone.translate(0, -reach / 2 - radius, 0);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { tint: { value: new THREE.Color(PARTY[(i * 2) % PARTY.length]) }, strength: { value: 0.3 } },
      vertexShader: PASS_UV,
      fragmentShader: "uniform vec3 tint; uniform float strength; varying vec2 vUv; void main() { gl_FragColor = vec4(tint, strength * pow(vUv.y, 1.5)); }",
    });
    const beam = add(beams, cone, material);
    beam.rotation.set(2.2 + (i % 2) * 0.5, (i / 6) * TAU, 0);
    beamMaterials.push(material);
  }
  const tick: Ticker = (t) => {
    uniforms.time.value = t;
    uniforms.turn.value = t * 0.5;
    ball.rotation.y = t * 0.5;
    beamMaterials.forEach((material, i) => { material.uniforms.strength.value = 0.18 + 0.14 * Math.max(0, Math.sin(t * 1.3 + i * 1.1)); });
  };
  tick(3, 0);
  return { group, tick, ball, radius, centre };
}

// ---------- The Birthday Cake (Remembered) ----------

/** A round cake: layered sides, pink frosting dripping over the top, sprinkles, and candles with flames. */
function cake(radius: number, tall: number, candles: number) {
  const group = new THREE.Group();
  const side = new THREE.MeshStandardMaterial({ map: layersTexture(), roughness: 0.8 });
  const cream = new THREE.MeshStandardMaterial({ color: "#fff4ec", roughness: 0.5 });
  add(group, new THREE.CylinderGeometry(radius, radius, tall, 40), [side, cream, cream] as unknown as THREE.Material, 0, tall / 2, 0);
  const frosting = new THREE.MeshStandardMaterial({ color: "#ff9ec4", roughness: 0.35 });
  add(group, new THREE.CylinderGeometry(radius * 1.02, radius * 1.02, tall * 0.12, 40), frosting, 0, tall, 0);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU, drip = tall * (0.15 + ((i * 37) % 5) * 0.05);
    const d = add(group, new THREE.CapsuleGeometry(radius * 0.05, drip, 4, 8), frosting, Math.cos(a) * radius * 1.01, tall - drip / 2, Math.sin(a) * radius * 1.01);
    d.scale.z = 0.6;
    d.rotation.y = -a;
  }
  const random = seeded(Math.round(radius * 1000));
  const sprinkle = new THREE.CapsuleGeometry(radius * 0.016, radius * 0.05, 3, 6);
  for (let i = 0; i < 40; i++) {
    const a = random() * TAU, r = Math.sqrt(random()) * radius * 0.88;
    add(group, sprinkle, new THREE.MeshStandardMaterial({ color: PARTY[i % PARTY.length], roughness: 0.4 }), Math.cos(a) * r, tall * 1.07, Math.sin(a) * r).rotation.set(Math.PI / 2, 0, random() * TAU);
  }
  const stripes = canvasTexture(16, 64, (ctx) => { for (let y = 0; y < 64; y += 8) { ctx.fillStyle = (y / 8) % 2 ? "#ffffff" : "#3ab8ff"; ctx.fillRect(0, y, 16, 8); } });
  const wax = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.6 });
  const lights: { candle: THREE.Group; flame: ReturnType<typeof glowDisc>; tip: THREE.Vector3 }[] = [];
  for (let i = 0; i < candles; i++) {
    const a = candles === 1 ? 0 : (i / candles) * TAU + 0.3, r = candles === 1 ? 0 : radius * 0.5;
    const candle = new THREE.Group();
    candle.position.set(Math.cos(a) * r, tall * 1.06, Math.sin(a) * r);
    group.add(candle);
    const h = radius * 0.45;
    add(candle, new THREE.CylinderGeometry(radius * 0.045, radius * 0.045, h, 10), wax, 0, h / 2, 0);
    const flame = glowDisc("#ffb43a", radius * 0.45);
    flame.mesh.position.set(0, h + radius * 0.09, 0.01);
    flame.mesh.rotation.x = TOWARD_CAMERA;
    flame.mesh.scale.set(0.6, 1, 1);
    candle.add(flame.mesh);
    lights.push({ candle, flame, tip: new THREE.Vector3(0, h + radius * 0.09, 0) });
  }
  keep(group);
  return { group, lights };
}

/** The frosting all over Lemma's face after the faceplant: a glossy dollop of pink icing over the lower face and cheeks, drips running off it, sprinkles stuck in it. */
function splat() {
  const shape = new THREE.Shape();
  const N = 64;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU;
    // A soft lumpy outline, and rounded drips hanging from the bottom edge.
    const lump = 1 + 0.06 * Math.sin(a * 3 + 0.5) + 0.04 * Math.sin(a * 5);
    const drip = Math.sin(a) < 0 ? 0.1 * Math.pow(Math.max(0, Math.cos(a * 4)), 6) : 0;
    const x = Math.cos(a) * 0.4 * lump, y = Math.sin(a) * 0.2 * lump - 0.08 - drip;
    if (i) shape.lineTo(x, y); else shape.moveTo(x, y);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.04, bevelSegments: 6, curveSegments: 48 });
  const pos = geometry.getAttribute("position");
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) + 0.03 - 0.8 * pos.getX(i) ** 2);
  geometry.computeVertexNormals();
  const group = new THREE.Group();
  add(group, geometry, new THREE.MeshPhysicalMaterial({ color: "#ffb3d0", roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.2 }));
  const random = seeded(77);
  const sprinkle = new THREE.CapsuleGeometry(0.008, 0.026, 3, 6);
  for (let i = 0; i < 22; i++) {
    const a = random() * TAU, r = Math.sqrt(random());
    const x = Math.cos(a) * 0.34 * r, y = Math.sin(a) * 0.15 * r - 0.08;
    add(group, sprinkle, new THREE.MeshStandardMaterial({ color: PARTY[i % PARTY.length] }), x, y, 0.1 - 0.8 * x * x).rotation.set(0, 0, random() * TAU);
  }
  keep(group);
  group.visible = false;
  return group;
}

/** A party horn: a mouthpiece and a paper tube that shoots out straight, with a tassel on the end. */
function partyHorn() {
  const group = new THREE.Group();
  add(group, new THREE.ConeGeometry(0.03, 0.08, 12), shiny("#ffc23a"), 0, 0, 0.04).rotation.x = Math.PI / 2;
  const tube = new THREE.Group();
  tube.position.z = 0.08;
  group.add(tube);
  const stripes = canvasTexture(64, 16, (ctx) => { for (let x = 0; x < 64; x += 8) { ctx.fillStyle = (x / 8) % 2 ? "#ffffff" : "#ff4f6d"; ctx.fillRect(x, 0, 8, 16); } });
  const paper = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.7, side: THREE.DoubleSide });
  const length = new THREE.CylinderGeometry(0.026, 0.034, 1, 16, 1, true);
  length.rotateX(Math.PI / 2);
  length.translate(0, 0, 0.5);
  const unrolled = add(tube, length, paper);
  const tassel = new THREE.Group();
  tube.add(tassel);
  for (let i = 0; i < 5; i++) add(tassel, new THREE.CylinderGeometry(0.004, 0.004, 0.08, 4), new THREE.MeshBasicMaterial({ color: PARTY[i % PARTY.length] }), (i - 2) * 0.01, -0.03, 0).rotation.z = (i - 2) * 0.3;
  keep(group);
  group.visible = false;
  return { group, unrolled, tassel };
}

/**
 * The Birthday Cake: a little cake with a candle to hold. Its animation (see
 * `performItem`): a big cake rises in front of Lemma, Lemma makes a wish and blows out
 * the candles, which relight, twice; it takes an enormous breath, leans in, and
 * faceplants into the cake. Up it comes, frosted, a candle stuck on its head, shakes the
 * frosting off, and toots a party horn in a burst of confetti.
 */
export function birthdayCake(prop: THREE.Object3D, root: THREE.Object3D, body: THREE.Object3D, face: THREE.Object3D, top: number) {
  const mini = cake(0.13, 0.1, 1);
  mini.group.position.y = -0.08;
  mini.group.scale.setScalar(1.3);
  prop.add(mini.group);
  // The party backdrop: warm dark, with soft coloured lights.
  const darkMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { strength: { value: 0 }, time: { value: 0 } },
    vertexShader: "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float strength; uniform float time; varying vec2 vP;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() { float r = length(vP * vec2(0.85, 1.0)) / 1.7; if (r > 1.0) discard;
        vec3 c = vec3(0.08, 0.03, 0.07);
        vec2 g = vP * 3.0; vec2 cell = floor(g), f = fract(g) - 0.5;
        float on = step(0.6, h(cell)) * (0.6 + 0.4 * sin(time * 2.0 + h(cell + 7.0) * 20.0));
        vec3 hue = 0.6 + 0.4 * cos(6.2831 * (h(cell + 3.0) + vec3(0.0, 0.33, 0.67)));
        c += hue * smoothstep(0.38, 0.05, length(f)) * on * 0.35;
        float fade = 1.0 - smoothstep(0.3, 1.0, r);
        gl_FragColor = vec4(c, strength * 0.88 * fade * fade); }`,
  });
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), darkMaterial);
  dark.position.set(0, 0.1, -3.2);
  dark.renderOrder = -1;
  dark.visible = false;
  root.add(dark);
  // The big cake, on a stand, in front of Lemma.
  const table = new THREE.Group();
  table.visible = false;
  root.add(table);
  const stand = new THREE.MeshStandardMaterial({ color: "#f2f2f6", roughness: 0.3, metalness: 0.25 });
  add(table, new THREE.CylinderGeometry(0.5, 0.5, 0.025, 40), stand, 0, 0.1, 0);
  add(table, new THREE.CylinderGeometry(0.06, 0.12, 0.1, 20), stand, 0, 0.05, 0);
  const big = cake(0.42, 0.28, 3);
  big.group.position.y = 0.115;
  table.add(big.group);
  // The dent Lemma leaves.
  const dent = add(big.group, new THREE.CircleGeometry(0.22, 32), new THREE.MeshStandardMaterial({ color: "#e88aa8", roughness: 0.6 }), 0, 0.316, 0.05);
  dent.rotation.x = -Math.PI / 2;
  dent.scale.set(1.2, 0.8, 1);
  dent.visible = false;
  keep(table);
  // Frosting on Lemma's face, a candle stuck on its head, the party horn, and every kind of sparkle and puff.
  const frosted = splat();
  frosted.position.z = 0.17;
  face.add(frosted);
  const stuck = cake(0.46, 0.001, 1);
  stuck.group.children.slice(0, -1).forEach(c => { c.visible = false; });
  stuck.group.position.set(0.08, top + 0.08, 0.12);
  stuck.group.rotation.z = -0.35;
  stuck.group.visible = false;
  body.add(stuck.group);
  const horn = partyHorn();
  horn.group.position.set(0.05, -0.15, 0.26);
  horn.group.rotation.y = 0.25;
  horn.group.scale.setScalar(1.8);
  face.add(horn.group);
  const wish = starSprites(10, { twinkle: 0, billboard: true });
  const breath = starSprites(12, { twinkle: 0, billboard: true });
  const smoke = starSprites(12, { twinkle: 0, billboard: true });
  const sparks = starSprites(12, { twinkle: 0, billboard: true });
  const splatter = starSprites(16, { twinkle: 0, billboard: true });
  for (const s of [wish, breath, smoke, sparks, splatter]) { s.mesh.visible = false; root.add(s.mesh); }
  const random = seeded(511);
  const paper = new THREE.PlaneGeometry(0.08, 0.05);
  const confetti = Array.from({ length: 50 }, (_, i) => {
    const mesh = add(root, paper, new THREE.MeshBasicMaterial({ color: PARTY[i % PARTY.length], side: THREE.DoubleSide }));
    mesh.visible = false;
    const a = random() * TAU;
    return { mesh, dir: new THREE.Vector3(Math.cos(a), 0.6 + random() * 0.9, Math.sin(a) * 0.5 + 0.3).normalize(), speed: 1.2 + random(), spin: new THREE.Vector3(random() * 9, random() * 9, random() * 9) };
  });
  const flash = glowDisc("#fff2b0", 1.2, 1);
  flash.mesh.rotation.x = TOWARD_CAMERA;
  root.add(flash.mesh);
  const tick: Ticker = (t) => {
    for (const { flame } of mini.lights) { flame.material.uniforms.strength.value = 0.85 + 0.15 * Math.sin(t * 13) + 0.08 * Math.sin(t * 31); flame.mesh.scale.set(0.6, 1 + 0.12 * Math.sin(t * 9), 1); }
  };
  return { mini: mini.group, tick, dark, darkMaterial, table, big, dent, frosted, stuck, horn, wish, breath, smoke, sparks, splatter, confetti, flash };
}

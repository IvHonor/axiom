// The Cosmos: Learning's rewards, following the life of a star from stardust to
// a black hole. Everything is local geometry and shaders, nothing downloaded.
// Event Horizon is the centrepiece: a star swells, goes supernova, and leaves a
// black hole that tries to swallow Lemma whole.
import * as THREE from "three";
import type { Shell } from "./look";
import { add, metal, tubeOf, type Point, type Ticker } from "./greatLibrary";
import { ease, pulse } from "./itemIdle";

const TAU = Math.PI * 2;
/** The scene's camera looks down at Lemma from a little above. */
export const TOWARD_CAMERA = -Math.atan2(1.25, 7);

const glowing = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
/** The same numbers every time, so each Lemma's sky is the same sky. */
export function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const NOISE_GLSL = `
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * n2(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
  float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float fbm3(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n3(p); p = p * 2.02 + 3.1; a *= 0.5; } return v; }`;

// ---------- Starlight ----------

/** Soft round stars with a faint cross of light, all drawn by one instanced mesh. */
/** `billboard` keeps each star facing the camera however its parent turns (and drops `angle`). */
export function starSprites(count: number, options: { stretch?: boolean; twinkle?: number; billboard?: boolean } = {}) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const colours = new Float32Array(count * 3), phases = new Float32Array(count), brightness = new Float32Array(count).fill(1);
  const random = seeded(count * 97 + 13);
  for (let i = 0; i < count; i++) phases[i] = random();
  geometry.setAttribute("aColor", new THREE.InstancedBufferAttribute(colours, 3));
  geometry.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phases, 1));
  geometry.setAttribute("aLight", new THREE.InstancedBufferAttribute(brightness, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, opacity: { value: 1 }, twinkle: { value: options.twinkle ?? 0.6 } },
    vertexShader: `attribute vec3 aColor; attribute float aPhase; attribute float aLight; uniform float time; uniform float twinkle;
      varying vec2 vUv; varying vec3 vColor; varying float vLight;
      void main() { vUv = uv; vColor = aColor;
        vLight = aLight * (1.0 - twinkle + twinkle * (0.55 + 0.45 * sin(time * (1.1 + aPhase * 2.6) + aPhase * 37.0)));
        ${options.billboard
          ? "mat4 m = modelViewMatrix * instanceMatrix; vec4 c = m * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy * vec2(length(m[0].xyz), length(m[1].xyz)); gl_Position = projectionMatrix * c;"
          : "gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);"} }`,
    fragmentShader: options.stretch
      // A streak: bright at its head (the right), fading back along its tail.
      ? `uniform float opacity; varying vec2 vUv; varying vec3 vColor; varying float vLight;
        void main() { float across = 1.0 - abs(vUv.y - 0.5) * 2.0; float along = pow(vUv.x, 2.2);
          float a = pow(max(across, 0.0), 2.5) * along + exp(-pow((vUv.x - 0.93) * 14.0, 2.0) - pow((vUv.y - 0.5) * 6.0, 2.0)) * 0.9;
          gl_FragColor = vec4(vColor, a * vLight * opacity); }`
      : `uniform float opacity; varying vec2 vUv; varying vec3 vColor; varying float vLight;
        void main() { vec2 d = vUv - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard;
          float core = exp(-r * r * 22.0), halo = exp(-r * 5.0) * 0.32;
          float cross = (max(0.0, 1.0 - abs(d.x) * 34.0) + max(0.0, 1.0 - abs(d.y) * 34.0)) * pow(1.0 - r, 2.0) * 0.45;
          gl_FragColor = vec4(vColor, (core + halo + cross) * vLight * opacity); }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D(), colour = new THREE.Color();
  return {
    mesh, material,
    /** Puts star `i` at a place and size, turned by `angle` (for streaks, the way it's flying). */
    place(i: number, x: number, y: number, z: number, size: number, angle = 0, length = 1) {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, angle);
      dummy.scale.set(size * length, size, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    },
    paint(i: number, hex: string | THREE.Color, light = 1) {
      colour.set(hex);
      colours.set([colour.r, colour.g, colour.b], i * 3);
      brightness[i] = light;
    },
    /** After moving or painting stars. */
    commit() {
      mesh.instanceMatrix.needsUpdate = true;
      geometry.getAttribute("aColor").needsUpdate = true;
      geometry.getAttribute("aLight").needsUpdate = true;
    },
  };
}

/** A soft round glow on a plane facing the camera. */
function glowDisc(color: string, size: number, opacity = 1) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { tint: { value: new THREE.Color(color) }, strength: { value: opacity }, falloff: { value: 3.2 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 tint; uniform float strength; uniform float falloff; varying vec2 vUv;
      void main() { float r = length(vUv - 0.5) * 2.0; if (r > 1.0) discard;
        float a = pow(1.0 - r, falloff) * strength; gl_FragColor = vec4(tint, a); }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  mesh.rotation.x = TOWARD_CAMERA;
  return { mesh, material };
}

/** Colour-banded planets, drawn rather than downloaded. */
function planetTexture(bands: string[], seed: number, storms = 0) {
  const canvas = document.createElement("canvas");
  canvas.width = 128; canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const random = seeded(seed);
  for (let y = 0; y < 64; y++) {
    const wave = Math.sin(y * 0.55 + random() * 0.6) * 0.5 + 0.5;
    ctx.fillStyle = bands[Math.floor((y / 64 * bands.length + wave * 0.9)) % bands.length];
    ctx.fillRect(0, y, 128, 1);
  }
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(255,255,255,${random() * 0.08})`;
    ctx.fillRect(random() * 128, random() * 64, 6 + random() * 18, 1);
  }
  for (let i = 0; i < storms; i++) {
    ctx.fillStyle = "rgba(255,236,214,0.75)";
    ctx.beginPath(); ctx.ellipse(30 + random() * 70, 24 + random() * 16, 7, 3.5, 0, 0, TAU); ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// ---------- Stardust Lenses (Deep Dive) ----------

/** A crescent moon, gently rounded: outer arc on the left, the inner arc cut back from it. */
function crescent(radius: number) {
  const shape = new THREE.Shape();
  for (let i = 0; i <= 24; i++) { const a = Math.PI / 2 + (i / 24) * Math.PI; const x = radius * Math.cos(a), y = radius * Math.sin(a); if (i) shape.lineTo(x, y); else shape.moveTo(x, y); }
  for (let i = 24; i >= 0; i--) { const a = Math.PI / 2 + (i / 24) * Math.PI; shape.lineTo(radius * 0.35 * Math.cos(a), radius * 0.92 * Math.sin(a)); }
  return new THREE.ExtrudeGeometry(shape, { depth: 0.01, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 4, curveSegments: 4 });
}

/**
 * Stardust lenses: each a little galaxy turning slowly, dust drifting round it and now and
 * then a shooting star across it. Gold rims studded with stars that twinkle in turn, a
 * crescent moon at each outer corner, a tiny world going round each lens (the right one
 * ringed), and a comet on the bridge, its tail streaming. `frame` takes the facewear colour.
 */
export function stardustLenses(face: THREE.Object3D, frame: THREE.Material): Ticker[] {
  const lensMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE_GLSL} uniform float time; varying vec2 vUv;
      void main() { vec2 p = vUv - 0.5; float r = length(p) * 2.0, a = atan(p.y, p.x);
        float arms = fbm2(vec2(a * 1.6 + r * 4.2 - time * 0.12, r * 3.0 - time * 0.04) * 1.8);
        vec3 c = mix(vec3(0.015, 0.01, 0.05), vec3(0.16, 0.05, 0.3), (1.0 - r) * 0.85);
        c += vec3(0.42, 0.16, 0.62) * pow(arms, 3.0) * 0.9 * (1.0 - r * 0.7);
        c += vec3(0.25, 0.45, 0.85) * pow(fbm2(p * 7.0 + time * 0.03), 5.0) * 1.4;
        c += vec3(1.0, 0.85, 0.95) * pow(max(0.0, 1.0 - r * 3.2), 3.0) * 0.7;
        c += vec3(0.9, 0.8, 1.0) * pow(max(0.0, 1.0 - length(p - vec2(-0.16, 0.18)) * 6.0), 3.0) * 0.35;
        // A shooting star every few seconds, from top left to bottom right.
        float k = mod(time, 5.0) - 3.6, head = k / 0.6;
        if (head > 0.0 && head < 1.0) { vec2 s = vec2(-0.45 + head * 0.9, 0.3 - head * 0.55); vec2 d = normalize(vec2(0.9, -0.55));
          vec2 q = p - s; float along = dot(q, d), across = abs(dot(q, vec2(-d.y, d.x)));
          c += vec3(1.0, 0.95, 0.85) * smoothstep(0.006, 0.0, across) * smoothstep(-0.22, 0.0, along) * step(along, 0.01) * (1.0 + along * 4.0) * 2.0; }
        gl_FragColor = vec4(c, 0.92); }`,
  });
  const dust = starSprites(44, { twinkle: 0.75 });
  const random = seeded(7);
  const grains = Array.from({ length: 44 }, (_, i) => ({ side: i % 2 ? 1 : -1, r: Math.sqrt(random()) * 0.118, a: random() * TAU, speed: 0.12 + random() * 0.25, size: 0.012 + random() ** 3 * 0.03 }));
  grains.forEach((_, i) => dust.paint(i, ["#ffffff", "#d8c8ff", "#9fd2ff", "#ffd9f2"][i % 4], 0.8 + random() * 0.4));
  face.add(dust.mesh);
  dust.mesh.userData.keepColor = true;
  const gold = metal("#f1d58e", "#7c5a1a", 0.5), studGlow = metal("#fff1c2", "#ffcf6a", 0.6);
  const studs: THREE.Mesh[] = [];
  const worlds: { body: THREE.Object3D; side: number; speed: number }[] = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(side * 0.22, 0.035, 0);
    face.add(eye);
    add(eye, new THREE.TorusGeometry(0.15, 0.02, 12, 48), frame);
    add(eye, new THREE.TorusGeometry(0.128, 0.005, 6, 48), gold, 0, 0, 0.012).userData.keepColor = true;
    add(eye, new THREE.TorusGeometry(0.172, 0.004, 6, 48), gold, 0, 0, 0.004).userData.keepColor = true;
    add(eye, new THREE.CircleGeometry(0.135, 40), lensMaterial, 0, 0, 0.004).userData.keepColor = true;
    // Star studs round the rim, twinkling in turn.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + 0.45, stud = add(eye, new THREE.OctahedronGeometry(0.019, 0), studGlow, Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.022);
      stud.scale.set(0.5, 1, 0.4);
      stud.userData.keepColor = true;
      const cross = add(stud, new THREE.OctahedronGeometry(0.019, 0), studGlow);
      cross.scale.set(2, 0.5, 1);
      cross.userData.keepColor = true;
      studs.push(stud);
    }
    // A crescent moon at the outer top corner, horns towards the lens.
    const moon = add(eye, crescent(0.07), gold, side * 0.16, 0.14, 0.004);
    moon.rotation.z = side > 0 ? 0.6 : Math.PI - 0.6;
    moon.userData.keepColor = true;
    // A tiny world going round the lens.
    const body = new THREE.Group();
    eye.add(body);
    const ball = add(body, new THREE.SphereGeometry(side > 0 ? 0.026 : 0.022, 18, 12), new THREE.MeshStandardMaterial({ map: planetTexture(side > 0 ? ["#e8d6a6", "#cbb27a", "#f4e9c9"] : ["#a5452e", "#c66a46", "#7b3020", "#d98b5f"], side > 0 ? 11 : 3), roughness: 0.7, emissive: "#ffffff", emissiveIntensity: 0.15 }));
    ball.userData.keepColor = true;
    if (side > 0) {
      const ring = add(ball, new THREE.RingGeometry(0.034, 0.05, 32), new THREE.MeshBasicMaterial({ color: "#e8d6a6", transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
      ring.rotation.x = Math.PI / 2 - 0.5;
      ring.userData.keepColor = true;
    }
    worlds.push({ body, side, speed: side > 0 ? 0.55 : -0.75 });
    add(eye, tubeOf([[side * 0.15, 0.03, 0], [side * 0.27, 0.05, -0.08], [side * 0.31, 0.03, -0.2]], 0.016), frame);
  }
  // The bridge, and a comet on it with its tail streaming back.
  add(face, tubeOf([[-0.075, 0.06, 0.005], [0, 0.088, 0.02], [0.075, 0.06, 0.005]], 0.014), frame);
  const comet = new THREE.Group();
  comet.position.set(0, 0.1, 0.03);
  face.add(comet);
  add(comet, new THREE.IcosahedronGeometry(0.02, 2), new THREE.MeshBasicMaterial({ color: "#f4fbff" })).userData.keepColor = true;
  const halo = glowDisc("#9fd8ff", 0.09, 0.9);
  halo.mesh.rotation.x = 0;
  halo.mesh.userData.keepColor = true;
  comet.add(halo.mesh);
  const tail = add(comet, new THREE.ConeGeometry(0.018, 0.16, 12, 1, true), glowing("#8fd0ff", 0.55), 0.085, 0.02, 0);
  tail.rotation.z = Math.PI / 2 + 0.25;
  tail.userData.keepColor = true;
  return [(time) => {
    lensMaterial.uniforms.time.value = time;
    dust.material.uniforms.time.value = time;
    grains.forEach((g, i) => {
      // Inner grains go round faster, like a little galaxy.
      const a = g.a + time * g.speed * (0.6 + 0.08 / (g.r + 0.04));
      dust.place(i, g.side * 0.22 + Math.cos(a) * g.r, 0.035 + Math.sin(a) * g.r * 0.92, 0.012, g.size);
    });
    dust.commit();
    studs.forEach((stud, i) => { const k = Math.max(0, Math.sin(time * 2.2 - i * 0.9)) ** 8; stud.scale.set(0.5 + k * 0.5, 1 + k * 0.7, 0.4); stud.rotation.z = k * 0.6; });
    for (const w of worlds) {
      // Round the lens on a tilted orbit, passing in front of the rim and just behind it.
      const a = time * w.speed + (w.side > 0 ? 0 : 2);
      w.body.position.set(Math.cos(a) * 0.19, Math.sin(a) * 0.17, 0.012 + Math.sin(a + 0.6) * 0.035);
      w.body.rotation.y = time * 1.2;
    }
    tail.scale.x = 1 + Math.sin(time * 9) * 0.12;
    halo.mesh.scale.setScalar(1 + Math.sin(time * 5) * 0.1);
  }];
}

// ---------- Planetary Halo (Polymath) ----------

/** Four small worlds circling over Lemma's head, one for each skill. `plate` takes the headwear colour. */
export function planetaryHalo(hat: THREE.Object3D, plate: THREE.Material): Ticker[] {
  const system = new THREE.Group();
  system.position.y = 0.36;
  system.rotation.set(0.22, 0, -0.12);
  hat.add(system);
  const sun = new THREE.Group();
  system.add(sun);
  add(sun, new THREE.SphereGeometry(0.045, 20, 14), new THREE.MeshBasicMaterial({ color: "#fff2c4" })).userData.keepColor = true;
  const sunGlow = glowDisc("#ffb54a", 0.36, 0.9);
  sunGlow.mesh.rotation.x = TOWARD_CAMERA - system.rotation.x;
  sunGlow.mesh.userData.keepColor = true;
  sun.add(sunGlow.mesh);
  const worlds = [
    { radius: 0.24, size: 0.042, speed: 1.15, map: planetTexture(["#a5452e", "#c66a46", "#7b3020", "#d98b5f"], 3), tilt: 0.1 },
    { radius: 0.35, size: 0.056, speed: 0.8, map: planetTexture(["#1e5f9c", "#2f86c4", "#e9f4ff", "#2a73a8", "#3fa06c"], 5), tilt: -0.15 },
    { radius: 0.47, size: 0.085, speed: 0.52, map: planetTexture(["#d6b48a", "#b98a5a", "#f1dcc0", "#9c6b42", "#e6c79e"], 9, 1), tilt: 0.05 },
    { radius: 0.6, size: 0.066, speed: 0.36, map: planetTexture(["#e8d6a6", "#cbb27a", "#f4e9c9", "#b89a62"], 11), tilt: 0.2, rings: true },
  ];
  const planets = worlds.map((w, i) => {
    add(system, new THREE.TorusGeometry(w.radius, 0.0028, 6, 140), plate).rotation.x = Math.PI / 2;
    const pivot = new THREE.Group();
    system.add(pivot);
    const body = add(pivot, new THREE.SphereGeometry(w.size, 28, 18), new THREE.MeshStandardMaterial({ map: w.map, roughness: 0.75, emissive: "#ffffff", emissiveMap: w.map, emissiveIntensity: 0.22 }), w.radius, 0, 0);
    body.rotation.z = w.tilt;
    body.userData.keepColor = true;
    if (w.rings) {
      const ringMaterial = new THREE.ShaderMaterial({
        transparent: true, side: THREE.DoubleSide, depthWrite: false,
        vertexShader: "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `varying vec2 vP; void main() { float r = length(vP) / ${(w.size * 2.3).toFixed(3)};
          float bands = 0.55 + 0.45 * sin(r * 70.0) * sin(r * 23.0); float gap = smoothstep(0.78, 0.8, r) * (1.0 - smoothstep(0.83, 0.85, r));
          gl_FragColor = vec4(vec3(0.93, 0.85, 0.66) * bands, (0.75 * bands) * (1.0 - gap * 0.9)); }`,
      });
      const ring = add(body, new THREE.RingGeometry(w.size * 1.35, w.size * 2.3, 64), ringMaterial);
      ring.rotation.x = Math.PI / 2 - 0.45;
      ring.userData.keepColor = true;
    }
    if (i === 1) {
      // The blue world has a moon.
      const moon = add(body, new THREE.SphereGeometry(0.012, 12, 8), new THREE.MeshStandardMaterial({ color: "#d9dce4", roughness: 0.9 }), 0.085, 0, 0);
      moon.userData.keepColor = true;
    }
    return { pivot, body, w, phase: i * 1.9 };
  });
  return [(time) => {
    for (const { pivot, body, w, phase } of planets) {
      pivot.rotation.y = phase + time * w.speed;
      body.rotation.y = time * 1.6;
      body.children.forEach((child) => { if ((child as THREE.Mesh).geometry instanceof THREE.SphereGeometry) child.position.set(Math.cos(time * 2.4) * 0.085, 0, Math.sin(time * 2.4) * 0.085); });
    }
    system.rotation.y = Math.sin(time * 0.15) * 0.25;
    sunGlow.material.uniforms.strength.value = 0.8 + Math.sin(time * 2.3) * 0.12;
  }];
}

// ---------- Zodiac Collar (Margin Notes) ----------

/** How the collar lies on each body: tipped to follow its surface, and wrapped round it. */
const COLLAR_FIT: Record<Shell, { tilt: number; bend: number; y: number; z: number }> = {
  orb: { tilt: 0.76, bend: 0.6, y: 0.04, z: 0.0 },
  prism: { tilt: 0, bend: 8, y: 0.1, z: -0.03 },
  pyramid: { tilt: -0.42, bend: 8, y: 0.12, z: -0.02 },
  drop: { tilt: 0.55, bend: 0.5, y: 0.02, z: 0.0 },
};
/**
 * The constellations it cycles through, each with its place on the zodiac wheel.
 * Stars are placed along the crescent (u, 0 at the left tip to 1 at the right)
 * and across it (v, 0 at the outer edge to 1 at the inner), clear of the wheel.
 */
const ZODIAC: { sign: number; stars: [number, number][]; lines: [number, number][] }[] = [
  // Aries: a bent line of four.
  { sign: 0, stars: [[0.1, 0.5], [0.27, 0.32], [0.37, 0.45], [0.66, 0.62], [0.86, 0.45]], lines: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  // Taurus: the V of the face and the long horns.
  { sign: 1, stars: [[0.06, 0.3], [0.22, 0.5], [0.33, 0.35], [0.43, 0.7], [0.57, 0.72], [0.68, 0.35], [0.8, 0.55], [0.94, 0.3]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [3, 1]] },
  // Gemini: two parallel figures, joined at the heads.
  { sign: 2, stars: [[0.12, 0.25], [0.2, 0.6], [0.34, 0.3], [0.38, 0.72], [0.62, 0.72], [0.66, 0.3], [0.8, 0.6], [0.88, 0.25]], lines: [[0, 1], [1, 3], [2, 3], [3, 4], [4, 5], [4, 6], [6, 7]] },
  // Leo: the sickle, and the lion's back.
  { sign: 4, stars: [[0.08, 0.6], [0.14, 0.32], [0.26, 0.24], [0.33, 0.5], [0.42, 0.75], [0.62, 0.68], [0.8, 0.4], [0.92, 0.58]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [5, 7]] },
  // Scorpius: a long curve ending in the sting.
  { sign: 7, stars: [[0.06, 0.42], [0.14, 0.62], [0.24, 0.45], [0.36, 0.38], [0.44, 0.68], [0.58, 0.7], [0.7, 0.4], [0.82, 0.3], [0.92, 0.48], [0.88, 0.7]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9]] },
  // Sagittarius: the teapot.
  { sign: 8, stars: [[0.1, 0.4], [0.24, 0.62], [0.32, 0.3], [0.42, 0.66], [0.6, 0.66], [0.7, 0.32], [0.78, 0.6], [0.92, 0.42]], lines: [[0, 1], [1, 3], [0, 2], [2, 3], [3, 4], [4, 6], [5, 6], [4, 5], [6, 7]] },
];
/** One constellation's turn: its stars flash in one by one, the lines draw between them, it holds, flares, and fades. */
const ZODIAC_TURN = 4.4;

/** A crescent of night-blue enamel that keeps drawing the zodiac in gold, one sign at a time, with its wheel turning to match. `cloth` takes the neckwear colour. */
export function zodiacCollar(neck: THREE.Object3D, cloth: THREE.Material, shape: Shell): Ticker[] {
  const fit = COLLAR_FIT[shape];
  const group = new THREE.Group();
  group.position.set(0, fit.y, fit.z);
  group.rotation.x = fit.tilt;
  neck.add(group);
  const DEPTH = 0.016;
  const bendPoint = (x: number, y: number, z: number): Point => {
    const turn = x / fit.bend;
    return [Math.sin(turn) * (fit.bend + z), y, (fit.bend + z) * Math.cos(turn) - fit.bend];
  };
  // The crescent: a wide outer arc below a shallower inner one.
  const crescent = new THREE.Shape();
  const outer = (a: number) => new THREE.Vector2(Math.cos(a) * 0.46, 0.14 + Math.sin(a) * 0.29);
  const inner = (a: number) => new THREE.Vector2(Math.cos(a) * 0.34, 0.16 + Math.sin(a) * 0.15);
  const from = Math.PI * 1.08, to = Math.PI * 1.92;
  crescent.moveTo(outer(from).x, outer(from).y);
  for (let i = 1; i <= 40; i++) { const p = outer(from + (to - from) * i / 40); crescent.lineTo(p.x, p.y); }
  crescent.quadraticCurveTo(0.47, 0.1, inner(to).x, inner(to).y);
  for (let i = 1; i <= 40; i++) { const p = inner(to - (to - from) * i / 40); crescent.lineTo(p.x, p.y); }
  crescent.quadraticCurveTo(-0.47, 0.1, outer(from).x, outer(from).y);
  const plate = new THREE.ExtrudeGeometry(crescent, { depth: DEPTH, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 24 });
  const at = plate.getAttribute("position"), facing = plate.getAttribute("normal");
  for (let i = 0; i < at.count; i++) {
    const turn = at.getX(i) / fit.bend, nx = facing.getX(i), nz = facing.getZ(i);
    facing.setXYZ(i, nx * Math.cos(turn) + nz * Math.sin(turn), facing.getY(i), nz * Math.cos(turn) - nx * Math.sin(turn));
    at.setXYZ(i, ...bendPoint(at.getX(i), at.getY(i), at.getZ(i)));
  }
  add(group, plate, cloth);
  const gold = metal("#ecc66e", "#7a5418", 0.45);
  const top = DEPTH + 0.008;
  const rim = (edge: (a: number) => THREE.Vector2) => add(group, tubeOf(Array.from({ length: 33 }, (_, i) => { const p = edge(from + (to - from) * i / 32); return bendPoint(p.x, p.y, top); }), 0.0055, 90), gold);
  rim(outer).userData.keepColor = true;
  rim(inner).userData.keepColor = true;
  /** A point on the enamel, from its place along and across the crescent. */
  const onCollar = (u: number, v: number, lift = 0): Point => {
    const a = from + (to - from) * u, p = outer(a).lerp(inner(a), v);
    return bendPoint(p.x, p.y, top + lift);
  };

  // Faint stars always scattered over the enamel, and the constellation stars on top.
  const BACKGROUND = 22, total = ZODIAC.reduce((n, c) => n + c.stars.length, 0);
  const stars = starSprites(BACKGROUND + total + 1, { twinkle: 0.5 });
  stars.mesh.userData.keepColor = true;
  group.add(stars.mesh);
  const random = seeded(23);
  for (let i = 0; i < BACKGROUND; i++) {
    let u = random(), v = 0.15 + random() * 0.7;
    if (Math.abs(u - 0.5) < 0.12 && v < 0.6) u += 0.25;
    stars.place(i, ...onCollar(u % 1, v, 0.003), 0.016 + random() * 0.014);
    stars.paint(i, random() > 0.5 ? "#cfd8ff" : "#ffe9c4", 0.4 + random() * 0.25);
  }
  // Each sign: its stars (as sprite slots) and its lines, drawn as rods that grow from one star to the next.
  const lineMaterials: THREE.MeshBasicMaterial[] = [];
  let slot = BACKGROUND;
  const signs = ZODIAC.map((sign) => {
    const material = glowing("#ffe3a1", 0);
    lineMaterials.push(material);
    const points = sign.stars.map(([u, v]) => new THREE.Vector3(...onCollar(u, v, 0.004)));
    const first = slot;
    slot += sign.stars.length;
    const rods = sign.lines.map(([a, b]) => {
      const length = points[a].distanceTo(points[b]);
      const geometry = new THREE.CylinderGeometry(0.0045, 0.0045, 1, 5);
      geometry.translate(0, 0.5, 0);
      const rod = add(group, geometry, material);
      rod.position.copy(points[a]);
      rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), points[b].clone().sub(points[a]).normalize());
      rod.scale.set(1, 0.001, 1);
      rod.userData.keepColor = true;
      return { rod, length, after: Math.max(a, b) };
    });
    return { sign, points, first, rods };
  });
  // A shooting star crosses the enamel between signs.
  const meteor = slot;
  const meteorPath = (t: number) => onCollar(0.05 + t * 0.9, 0.25 + Math.sin(t * Math.PI) * 0.45, 0.006);

  // The zodiac wheel at the bottom of the crescent: twelve signs round a sun, turning to the sign being drawn.
  const wheel = new THREE.Group();
  wheel.position.set(...bendPoint(0, -0.16, top + 0.012));
  group.add(wheel);
  add(wheel, new THREE.CylinderGeometry(0.078, 0.078, 0.014, 40), cloth).rotation.x = Math.PI / 2;
  add(wheel, new THREE.TorusGeometry(0.078, 0.0085, 8, 48), gold).userData.keepColor = true;
  add(wheel, new THREE.TorusGeometry(0.052, 0.003, 6, 40), gold, 0, 0, 0.008).userData.keepColor = true;
  const dial = new THREE.Group();
  dial.position.z = 0.009;
  wheel.add(dial);
  const marks = Array.from({ length: 12 }, (_, i) => {
    const a = Math.PI / 2 - i / 12 * TAU;
    const tick = add(dial, new THREE.BoxGeometry(0.004, 0.014, 0.004), gold, Math.cos(a) * 0.065, Math.sin(a) * 0.065, 0);
    tick.rotation.z = a + Math.PI / 2;
    tick.userData.keepColor = true;
    const gem = add(dial, new THREE.OctahedronGeometry(0.0075), new THREE.MeshStandardMaterial({ color: "#ffe3a1", emissive: "#ffb83a", emissiveIntensity: 0.2 }), Math.cos(a + 0.26) * 0.065, Math.sin(a + 0.26) * 0.065, 0);
    gem.userData.keepColor = true;
    return gem.material as THREE.MeshStandardMaterial;
  });
  // A fixed gold pointer at the top of the wheel.
  const pointer = add(wheel, new THREE.ConeGeometry(0.011, 0.024, 3), gold, 0, 0.092, 0.012);
  pointer.rotation.z = Math.PI;
  pointer.userData.keepColor = true;
  add(wheel, new THREE.SphereGeometry(0.018, 14, 10), new THREE.MeshBasicMaterial({ color: "#ffe9a8" }), 0, 0, 0.01).userData.keepColor = true;
  const sunGlow = glowDisc("#ffc04d", 0.11, 0.85);
  sunGlow.mesh.position.z = 0.016;
  sunGlow.mesh.rotation.x = 0;
  sunGlow.mesh.userData.keepColor = true;
  wheel.add(sunGlow.mesh);

  let turned = 0;
  return [(time, dt) => {
    stars.material.uniforms.time.value = time;
    const round = Math.floor(time / ZODIAC_TURN), phase = (time % ZODIAC_TURN) / ZODIAC_TURN;
    const active = round % signs.length;
    signs.forEach(({ sign, points, first, rods }, which) => {
      const on = which === active;
      const count = sign.stars.length;
      // Stars flash in one after another over the first 40%, then all flare at 70%, and fade out by 88%.
      const fade = on ? 1 - ease(0.78, 0.88, phase) : 0, flare = on ? pulse(0.66, 0.7, 0.72, 0.78, phase) : 0;
      points.forEach((p, i) => {
        const appear = 0.03 + (i / count) * 0.37;
        const shown = on ? ease(appear, appear + 0.025, phase) * fade : 0;
        const flash = on ? Math.exp(-Math.pow((phase - appear - 0.02) * 40, 2)) : 0;
        stars.place(first + i, p.x, p.y, p.z, 0.062 * shown + 0.16 * flash + 0.06 * flare * shown + (shown > 0 ? 0.004 * Math.sin(time * 6 + i) : 0));
        stars.paint(first + i, flash > 0.3 ? "#ffffff" : "#fff1c8", 0.9 + flash * 2 + flare * 1.5);
      });
      lineMaterials[which].opacity = on ? 0.95 * fade : 0;
      rods.forEach(({ rod, length, after }) => {
        // Each line draws once both its stars are lit.
        const from = 0.03 + (after / count) * 0.37 + 0.02;
        rod.scale.y = Math.max(0.001, length * (on ? ease(from, from + 0.06, phase) : 0));
      });
    });
    // Between signs, a shooting star.
    const flight = (phase - 0.88) / 0.1;
    if (flight > 0 && flight < 1) {
      const [x, y, z] = meteorPath(flight), [nx, ny] = meteorPath(Math.min(1, flight + 0.02));
      stars.place(meteor, x, y, z, 0.05, Math.atan2(ny - y, nx - x));
      stars.paint(meteor, "#ffffff", Math.sin(flight * Math.PI) * 1.6);
    } else stars.place(meteor, 0, 0, 0, 0);
    stars.commit();
    // The wheel turns to the sign being drawn, and its gem lights up.
    const target = (ZODIAC[active].sign / 12) * TAU;
    const gap = ((target - turned) % TAU + TAU * 1.5) % TAU - TAU / 2;
    turned += gap * Math.min(1, dt * 3);
    dial.rotation.z = turned;
    marks.forEach((material, i) => { material.emissiveIntensity = i === ZODIAC[active].sign ? 1.4 + Math.sin(time * 5) * 0.3 : 0.15; });
    sunGlow.material.uniforms.strength.value = 0.7 + Math.sin(time * 1.7) * 0.15;
  }];
}

// ---------- Galactic Crown (Chapter Chaser) ----------

/** Where the crown sits on each head: its height, and its width across and front to back. */
const CROWN_FIT: Record<Shell, { y: number; x: number; z: number }> = {
  orb: { y: -0.2, x: 0.78, z: 0.78 },
  prism: { y: -0.07, x: 0.8, z: 0.57 },
  pyramid: { y: -0.2, x: 0.4, z: 0.4 },
  drop: { y: -0.18, x: 0.6, z: 0.6 },
};
const SPIRES = 8;

/**
 * A silver coronet of eight spires with a spiral galaxy turning at its brow inside two
 * gyroscope rings, lights chasing round the spire tips, a ring of stars orbiting above,
 * and a comet circling the whole of it. `plate` takes the headwear colour.
 */
export function galacticCrown(hat: THREE.Object3D, plate: THREE.Material, shape: Shell): Ticker[] {
  const fit = CROWN_FIT[shape];
  const crown = new THREE.Group();
  crown.position.y = fit.y;
  crown.rotation.x = -0.12;
  hat.add(crown);
  // The coronet: one continuous band rising into sharp spires, tallest at the front.
  const segments = 192, height = (a: number) => {
    const spike = 1 - Math.abs(((a / TAU) * SPIRES % 1) * 2 - 1);
    const front = Math.exp(-Math.pow(Math.atan2(Math.sin(a), Math.cos(a)) * 3, 2));
    return 0.07 + Math.pow(spike, 2.4) * (0.15 + front * 0.12);
  };
  const vertices: number[] = [], indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * TAU, top = height(a);
    for (const [r, y] of [[1, -0.03], [1.03, top], [0.97, -0.03], [0.985, top]]) vertices.push(Math.sin(a) * fit.x * r, y, Math.cos(a) * fit.z * r);
    if (i < segments) {
      const s = i * 4, n = s + 4;
      for (const [u, v] of [[0, 1], [3, 2], [1, 3], [2, 0]]) indices.push(s + u, n + u, s + v, n + u, n + v, s + v);
    }
  }
  const coronet = new THREE.BufferGeometry();
  coronet.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  coronet.setIndex(indices);
  coronet.computeVertexNormals();
  add(crown, coronet, plate);
  const gold = metal("#ecc66e", "#7a5418", 0.4);
  const rim = add(crown, new THREE.TorusGeometry(1, 0.016 / fit.x, 8, 120), gold, 0, -0.025, 0);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(fit.x * 1.02, fit.z * 1.02, fit.x);
  rim.userData.keepColor = true;
  // Sapphires round the band.
  const sapphire = new THREE.MeshStandardMaterial({ color: "#3d6dff", emissive: "#2747c9", emissiveIntensity: 0.8, metalness: 0.3, roughness: 0.15 });
  for (let i = 0; i < SPIRES; i++) {
    const a = ((i + 0.5) / SPIRES) * TAU;
    const gem = add(crown, new THREE.OctahedronGeometry(0.018), sapphire, Math.sin(a) * fit.x * 1.04, 0.025, Math.cos(a) * fit.z * 1.04);
    gem.scale.set(1, 1.3, 0.5);
    gem.lookAt(0, 0.025, 0);
    gem.userData.keepColor = true;
  }
  // A star on every spire tip, with lights chasing round them.
  const tips = starSprites(SPIRES + 16, { twinkle: 0 });
  tips.mesh.userData.keepColor = true;
  crown.add(tips.mesh);
  const tipAt = Array.from({ length: SPIRES }, (_, i) => {
    const a = (i / SPIRES) * TAU;
    return new THREE.Vector3(Math.sin(a) * fit.x * 1.02, height(a) + 0.012, Math.cos(a) * fit.z * 1.02);
  });

  // The galaxy at the brow, turning, held in two gyroscope rings that turn on their own axes.
  const front = new THREE.Group();
  front.position.set(0, height(0) + 0.1, fit.z * 1.02 + 0.05);
  front.rotation.x = TOWARD_CAMERA * 0.6;
  crown.add(front);
  const galaxyMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE_GLSL} uniform float time; varying vec2 vUv;
      void main() { vec2 p = (vUv - 0.5) * 2.0; float r = length(p); if (r > 1.0) discard;
        float a = atan(p.y, p.x);
        float arms = pow(0.5 + 0.5 * cos(2.0 * (a - log(r + 0.04) * 2.4 + time * 0.9)), 3.0);
        float dust = fbm2(p * 5.0 + time * 0.08);
        float core = exp(-r * r * 20.0);
        vec3 c = mix(vec3(0.55, 0.35, 1.0), vec3(1.0, 0.5, 0.82), r) * arms * (1.0 - r) * (0.55 + dust * 0.9) + vec3(1.0, 0.93, 0.82) * core * 1.6;
        gl_FragColor = vec4(c, clamp(arms * (1.0 - r) * 1.3 + core, 0.0, 1.0)); }`,
  });
  const galaxy = add(front, new THREE.CircleGeometry(0.17, 56), galaxyMaterial);
  galaxy.userData.keepColor = true;
  const gyros = [0.19, 0.215].map((r) => {
    const ring = add(front, new THREE.TorusGeometry(r, 0.0075, 8, 72), gold);
    ring.userData.keepColor = true;
    return ring;
  });
  const halo = glowDisc("#b89bff", 0.62, 0.55);
  halo.mesh.rotation.x = 0;
  halo.mesh.position.z = -0.01;
  halo.mesh.userData.keepColor = true;
  front.add(halo.mesh);
  // The orbiting ring of stars uses the spare sprites after the spire tips.
  const orbitY = height(0) * 0.6 + 0.14;

  // The comet, as before: an icy head, a curved dust tail, and a blue ion tail pointing away from Lemma.
  const TAIL = 30;
  const tail = starSprites(TAIL + 1, { twinkle: 0 });
  tail.mesh.userData.keepColor = true;
  hat.add(tail.mesh);
  const ion = starSprites(1, { stretch: true, twinkle: 0 });
  ion.mesh.userData.keepColor = true;
  ion.paint(0, "#6fb7ff", 0.85);
  hat.add(ion.mesh);
  const head = add(hat, new THREE.IcosahedronGeometry(0.026, 1), new THREE.MeshStandardMaterial({ color: "#f2fbff", emissive: "#bfe6ff", emissiveIntensity: 1.3, roughness: 0.5 }));
  head.userData.keepColor = true;
  const reach = Math.max(fit.x, fit.z) * 1.2;
  const orbit = (a: number, out = new THREE.Vector3()) => out.set(Math.cos(a) * reach, 0.2 + Math.sin(a + 0.6) * 0.18, Math.sin(a) * reach * 0.75);
  for (let i = 0; i <= TAIL; i++) {
    const t = i / TAIL;
    tail.paint(i, new THREE.Color("#ffffff").lerp(new THREE.Color("#86c9ff"), Math.min(1, t * 1.6)).lerp(new THREE.Color("#a77bff"), Math.max(0, t * 1.4 - 0.4)), (1 - t) ** 1.6 * 1.2);
  }
  const here = new THREE.Vector3(), before = new THREE.Vector3();
  return [(time) => {
    galaxyMaterial.uniforms.time.value = time;
    galaxy.rotation.z = -time * 0.35;
    gyros[0].rotation.set(time * 0.9, time * 0.4, 0);
    gyros[1].rotation.set(-time * 0.5, 0, time * 0.7);
    halo.material.uniforms.strength.value = 0.45 + Math.sin(time * 2.2) * 0.12;
    // A light runs round the spire tips, a full lap every few seconds.
    tipAt.forEach((p, i) => {
      const chase = Math.pow(Math.max(0, Math.cos(time * 1.6 - (i / SPIRES) * TAU)), 6);
      tips.place(i, p.x, p.y, p.z, 0.08 + chase * 0.16);
      tips.paint(i, chase > 0.5 ? "#ffffff" : "#bcd2ff", 0.6 + chase * 1.6);
    });
    // Sixteen small stars orbit above the crown, the other way round.
    for (let i = 0; i < 16; i++) {
      const a = -time * 0.45 + (i / 16) * TAU;
      tips.place(SPIRES + i, Math.sin(a) * fit.x * 0.86, orbitY + Math.sin(a * 3 + time) * 0.015, Math.cos(a) * fit.z * 0.86, 0.034 + (i % 4 === 0 ? 0.024 : 0));
      tips.paint(SPIRES + i, i % 4 === 0 ? "#ffe3a1" : "#d6e2ff", 0.85);
    }
    tips.commit();
    const a = time * 1.05;
    orbit(a, here);
    head.position.copy(here);
    head.rotation.set(time * 2, time * 1.3, 0);
    for (let i = 0; i <= TAIL; i++) {
      const t = i / TAIL;
      orbit(a - t * 1.15, before).multiplyScalar(1 + t * 0.12);
      tail.place(i, before.x, before.y, before.z, (i === 0 ? 0.2 : 0.13) * (1 - t * 0.75));
    }
    tail.commit();
    const away = Math.atan2(here.y - 0.05, here.x), length = 0.55;
    ion.place(0, here.x + Math.cos(away) * length * 0.42, here.y + Math.sin(away) * length * 0.42, here.z, 0.05, away + Math.PI, length / 0.05);
    ion.commit();
  }];
}

// ---------- Eclipse Shades (Study Hall) ----------

/** The printed card the viewers are cut from: white, so the facewear colour tints it, with grey print on top. */
function eclipseCard() {
  const canvas = document.createElement("canvas");
  canvas.width = 512; canvas.height = 180;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 512, 180);
  const random = seeded(61);
  // Little stars over all of it.
  ctx.fillStyle = "#c9c9c9";
  for (let i = 0; i < 70; i++) { ctx.beginPath(); ctx.arc(random() * 512, random() * 180, 0.8 + random() * 1.6, 0, TAU); ctx.fill(); }
  // The phases of an eclipse across the top: the moon sliding over the sun.
  for (let i = 0; i < 9; i++) {
    const x = 40 + i * 54, y = 26, phase = (i - 4) / 4;
    ctx.fillStyle = "#8a8a8a";
    ctx.beginPath(); ctx.arc(x, y, 13, 0, TAU); ctx.fill();
    ctx.fillStyle = i === 4 ? "#2b2b2b" : "#ffffff";
    ctx.beginPath(); ctx.arc(x + phase * 22, y, 13, 0, TAU); ctx.fill();
    if (i === 4) { ctx.strokeStyle = "#9b9b9b"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 17, 0, TAU); ctx.stroke(); }
  }
  // A printed border and the words on the side panels.
  ctx.strokeStyle = "#7b7b7b"; ctx.lineWidth = 4; ctx.strokeRect(6, 6, 500, 168);
  ctx.fillStyle = "#6f6f6f"; ctx.font = "700 17px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText("SOLAR", 30, 112); ctx.fillText("SOLAR", 482, 112);
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.fillText("VIEWER", 30, 128); ctx.fillText("VIEWER", 482, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Splits a flat triangle soup until no edge is longer than `most`, so it can be bent smoothly. */
function tessellate(geometry: THREE.BufferGeometry, most: number) {
  const src = geometry.getAttribute("position");
  const tris: THREE.Vector3[][] = [];
  for (let i = 0; i < src.count; i += 3) tris.push([0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(src, i + k)));
  const out: number[] = [];
  const split = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, depth: number) => {
    const ab = a.distanceTo(b), bc = b.distanceTo(c), ca = c.distanceTo(a), long = Math.max(ab, bc, ca);
    if (long <= most || depth > 8) { out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); return; }
    if (long === ab) { const m = a.clone().lerp(b, 0.5); split(a, m, c, depth + 1); split(m, b, c, depth + 1); }
    else if (long === bc) { const m = b.clone().lerp(c, 0.5); split(a, b, m, depth + 1); split(a, m, c, depth + 1); }
    else { const m = c.clone().lerp(a, 0.5); split(a, b, m, depth + 1); split(m, b, c, depth + 1); }
  };
  for (const [a, b, c] of tris) split(a, b, c, 0);
  const result = new THREE.BufferGeometry();
  result.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  result.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((out.length / 3) * 2), 2));
  return result;
}

/** How far forward the card sits at each point: bent round the face, so it never cuts into it. */
const cardBend = (x: number) => 0.03 - 0.55 * x * x;

/**
 * Cardboard eclipse viewers, like the ones handed out for an eclipse: a printed card
 * front bent round the face, mirrored black filter film, and short card arms curving
 * round the sides of the face (not back into the body). Through the film the eclipse plays
 * out: the moon slides across the sun, totality, the corona flaring out round the black
 * disc and a diamond-ring flash as the sun returns; then it slides away and begins again.
 * A sheen crosses the film now and then.
 */
export function eclipseShades(face: THREE.Object3D) {
  const W = 0.4, TOP = 0.2, BOTTOM = -0.085;
  const outline = new THREE.Shape();
  const r = 0.03;
  outline.moveTo(-W + r, TOP);
  outline.lineTo(W - r, TOP);
  outline.quadraticCurveTo(W, TOP, W, TOP - r);
  outline.lineTo(W, BOTTOM + r);
  outline.quadraticCurveTo(W, BOTTOM, W - r, BOTTOM);
  // The nose cut-out.
  outline.lineTo(0.085, BOTTOM);
  outline.bezierCurveTo(0.06, -0.02, 0.03, 0.0, 0, 0.0);
  outline.bezierCurveTo(-0.03, 0.0, -0.06, -0.02, -0.085, BOTTOM);
  outline.lineTo(-W + r, BOTTOM);
  outline.quadraticCurveTo(-W, BOTTOM, -W, BOTTOM + r);
  outline.lineTo(-W, TOP - r);
  outline.quadraticCurveTo(-W, TOP, -W + r, TOP);
  const opening = (cx: number) => {
    const hole = new THREE.Path(), w = 0.105, h = 0.07, c = 0.035, cy = 0.045;
    hole.moveTo(cx - w + c, cy + h);
    hole.lineTo(cx + w - c, cy + h); hole.quadraticCurveTo(cx + w, cy + h, cx + w, cy + h - c);
    hole.lineTo(cx + w, cy - h + c); hole.quadraticCurveTo(cx + w, cy - h, cx + w - c, cy - h);
    hole.lineTo(cx - w + c, cy - h); hole.quadraticCurveTo(cx - w, cy - h, cx - w, cy - h + c);
    hole.lineTo(cx - w, cy + h - c); hole.quadraticCurveTo(cx - w, cy + h, cx - w + c, cy + h);
    return hole;
  };
  outline.holes.push(opening(-0.21), opening(0.21));
  // The card, bent round the face: plenty of segments across it, so it curves smoothly.
  const front = new THREE.ShapeGeometry(outline, 24);
  const flat = front.toNonIndexed();
  front.dispose();
  const bent = tessellate(flat, 0.03);
  const uv = bent.getAttribute("uv"), pos = bent.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    uv.setXY(i, (x + W) / (2 * W), (y - BOTTOM) / (TOP - BOTTOM));
    pos.setZ(i, cardBend(x));
  }
  bent.computeVertexNormals();
  const card = new THREE.MeshStandardMaterial({ color: "#f4b13a", map: eclipseCard(), roughness: 0.92, side: THREE.DoubleSide });
  add(face, bent, card, 0, 0, 0.008);
  // A thin card edge, so it doesn't read as paper-thin.
  add(face, bent, card, 0, 0, 0.002).userData.edge = true;
  // The filter film: mirrored black, the eclipse playing out behind it, and a passing sheen.
  const film = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time; varying vec2 vUv;
      void main() { vec2 p = (vUv - 0.5) * vec2(2.0, 1.33);
        vec3 c = mix(vec3(0.05, 0.05, 0.06), vec3(0.015, 0.015, 0.02), vUv.y);
        // Every twelve seconds: the moon crosses the sun.
        float k = mod(time, 12.0) / 12.0, slide = (k - 0.5) * 1.6;
        vec2 sunAt = vec2(0.0, 0.02), moonAt = vec2(slide, 0.03 + slide * 0.08);
        float sun = smoothstep(0.34, 0.31, length(p - sunAt));
        float moon = smoothstep(0.33, 0.3, length(p - moonAt));
        float total = smoothstep(0.06, 0.0, abs(slide));
        c += vec3(1.0, 0.5, 0.1) * max(0.0, sun - moon) * 0.8 * (1.0 - total * 0.8);
        // The corona at totality: soft streamers round the black disc.
        float d = length(p - sunAt), ang = atan(p.y - sunAt.y, p.x - sunAt.x);
        float streamers = 0.6 + 0.4 * sin(ang * 7.0 + time * 0.5) * sin(ang * 3.0 - time * 0.3);
        c += vec3(1.0, 0.85, 0.6) * exp(-pow((d - 0.33) * 6.0, 2.0)) * streamers * total * 0.9;
        // The diamond ring, just as the sun comes back.
        float ring = smoothstep(0.1, 0.06, abs(slide - 0.08)) * smoothstep(0.0, 0.06, slide);
        c += vec3(1.0, 0.95, 0.85) * exp(-length(p - (sunAt + vec2(-0.25, 0.2))) * 14.0) * ring * 3.0;
        c += vec3(1.0, 0.55, 0.15) * exp(-pow((d - 0.34) * 20.0, 2.0)) * 0.1;
        float sweep = fract(time * 0.12);
        float sheen = exp(-pow((vUv.x + vUv.y * 0.7 - sweep * 3.0 + 0.6) * 9.0, 2.0));
        c += vec3(0.75, 0.78, 0.85) * sheen * 0.45 + vec3(0.18) * pow(1.0 - vUv.y, 6.0);
        gl_FragColor = vec4(c, 0.97); }`,
  });
  for (const side of [-1, 1]) {
    const lensGeometry = new THREE.PlaneGeometry(0.22, 0.15, 12, 2);
    const lp = lensGeometry.getAttribute("position");
    for (let i = 0; i < lp.count; i++) lp.setZ(i, cardBend(lp.getX(i) + side * 0.21) - 0.002);
    const lens = add(face, lensGeometry, film, side * 0.21, 0.045, 0.006);
    lens.userData.keepColor = true;
  }
  // Short card arms from the hinges, curving round the sides of the face, clear of the body.
  for (const side of [-1, 1]) {
    const hinge = new THREE.Vector3(side * W, 0.09, cardBend(W) + 0.006);
    const arm = new THREE.Group();
    arm.position.copy(hinge);
    arm.rotation.y = side * 1.05;
    face.add(arm);
    const strip = add(arm, new THREE.BoxGeometry(0.005, 0.055, 0.13), card, 0, 0, -0.065);
    strip.userData.cardArm = true;
  }
  return { card, tickers: [(time: number) => { film.uniforms.time.value = time; }] as Ticker[] };
}

// ---------- Meteor Shower (Graduate) ----------

/** Shooting stars, all streaming from one radiant up and to the left, over a few faint stars. */
export function meteorShower(group: THREE.Object3D) {
  const COUNT = 9, BACK = 22;
  const streaks = starSprites(COUNT, { stretch: true, twinkle: 0 });
  const heads = starSprites(COUNT + BACK, { twinkle: 0.7 });
  group.add(streaks.mesh, heads.mesh);
  const random = seeded(31);
  for (let i = 0; i < BACK; i++) {
    const a = random() * TAU, r = 1.05 + random() * 0.55;
    heads.place(COUNT + i, Math.cos(a) * r, Math.sin(a) * r * 0.8 + 0.1, -0.6 - random() * 0.4, 0.03 + random() * 0.035);
    heads.paint(COUNT + i, random() > 0.7 ? "#ffd9a8" : "#cfe0ff", 0.55);
  }
  const RADIANT = new THREE.Vector2(-1.7, 1.75);
  const hash = (n: number) => { const x = Math.sin(n * 91.345 + 47.2) * 43758.5453; return x - Math.floor(x); };
  return (time: number) => {
    streaks.material.uniforms.time.value = time;
    heads.material.uniforms.time.value = time;
    for (let i = 0; i < COUNT; i++) {
      const period = 2.4 + hash(i) * 2.2, local = time + hash(i + 40) * period, round = Math.floor(local / period), age = (local % period) / period;
      const life = 0.32 + hash(round * 13 + i) * 0.12;
      if (age > life) { streaks.place(i, 0, 0, 0, 0); heads.place(i, 0, 0, 0, 0); continue; }
      const t = age / life, seed = round * 7.3 + i * 3.1;
      // Out from the radiant, in a slightly different direction each time.
      const spread = -0.62 + (hash(seed) - 0.5) * 0.9, start = 0.9 + hash(seed + 1) * 0.9, length = 0.55 + hash(seed + 2) * 0.5;
      const dx = Math.cos(spread), dy = Math.sin(spread), travel = start + t * 1.6;
      const x = RADIANT.x + dx * travel, y = RADIANT.y + dy * travel, z = 0.5 + (hash(seed + 3) - 0.5) * 1.4;
      const fade = Math.sin(t * Math.PI), fireball = hash(seed + 4) > 0.86;
      const colour = fireball ? (hash(seed + 5) > 0.5 ? "#a8ffcf" : "#ffb3e6") : "#f4f8ff";
      streaks.place(i, x - dx * length * 0.5 * fade, y - dy * length * 0.5 * fade, z, fireball ? 0.05 : 0.032, spread, (length * fade) / (fireball ? 0.05 : 0.032));
      streaks.paint(i, colour, fade * (fireball ? 1.5 : 1.1));
      heads.place(i, x, y, z, (fireball ? 0.16 : 0.1) * fade);
      heads.paint(i, colour, fade * 1.4);
    }
    streaks.commit();
    heads.commit();
  };
}

// ---------- Event Horizon (Long Memory) ----------

const DISK_GLSL = `${NOISE_GLSL} uniform float time; uniform float inner; uniform float outer; uniform float strength; uniform float lensed; varying vec2 vP;
  void main() { float r = length(vP), t = (r - inner) / (outer - inner); if (t < 0.0 || t > 1.0) discard;
    float a = atan(vP.y, vP.x);
    float spin = a + time * (1.6 / (0.25 + t));
    float bands = fbm2(vec2(spin * 1.6, t * 5.0 - time * 0.4));
    float streaks = 0.72 + 0.28 * sin(spin * 3.0 + t * 9.0 + bands * 3.0);
    vec3 col = mix(vec3(1.0, 0.98, 0.94), vec3(1.0, 0.64, 0.24), smoothstep(0.0, 0.32, t));
    col = mix(col, vec3(0.78, 0.2, 0.08), smoothstep(0.32, 1.0, t));
    float doppler = mix(1.0 + 0.7 * cos(a - 0.3), 0.55 + 0.75 * pow(abs(sin(a)), 1.5), lensed);
    float fade = smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.45, 1.0, t));
    float I = (0.35 + bands) * streaks * doppler * fade * strength;
    gl_FragColor = vec4(col, clamp(I, 0.0, 1.0)); }`;

// ---------- Spiral Galaxy (Steady Scholar) ----------

/** Where the galaxy sits inside each body: its centre (above the face, so the core shows), size, and how far its depth is squeezed to fit. */
const GALAXY_FIT: Record<Shell, { y: number; size: number; depth: number }> = {
  orb: { y: 0.3, size: 0.74, depth: 0.95 },
  prism: { y: 0.32, size: 0.68, depth: 0.72 },
  pyramid: { y: 0.1, size: 0.44, depth: 0.8 },
  drop: { y: 0.44, size: 0.44, depth: 0.9 },
};

/**
 * The galaxy's stars. Each keeps (radius, angle, height) in the disc and goes round at its own
 * speed, inner stars faster, as in a real galaxy; the arms are a pattern turning slower than the
 * stars, so stars flow through them, young ones lighting up as they pass.
 * Kinds: 0 bulge, 1 old disc star, 2 young star, 3 star-forming knot, 4 gas, 5 field star, 6 the heart.
 */
const GALAXY_STARS_GLSL = `attribute vec2 aKind; uniform float time; uniform float size; uniform float viewHeight;
  varying vec3 vColor; varying float vLight; varying float vSoft;
  void main() {
    float kind = aKind.x, seed = aKind.y, r = position.x;
    vec3 p = position;
    float light = 1.0, world = 0.016; vSoft = 0.0;
    if (kind < 4.5) {
      float phi = position.y + time * 0.24 / (r + 0.22);
      float pattern = log(r + 0.05) * 2.7 + time * 0.07;
      float off = abs(mod(phi - pattern + 1.5708, 3.14159) - 1.5708), arm = exp(-off * off / pow(0.32 + r * 0.25, 2.0));
      p = vec3(cos(phi) * r, sin(phi) * r, position.z) * size;
      float edge = smoothstep(1.02, 0.7, r);
      if (kind < 0.5) { vColor = mix(vec3(1.0, 0.86, 0.6), vec3(1.0, 0.95, 0.85), seed); light = 0.5; world = 0.02; }
      else if (kind < 1.5) { vColor = vec3(1.0, 0.92, 0.8); light = (0.22 + 0.4 * arm) * edge; world = 0.014; }
      else if (kind < 2.5) { vColor = mix(vec3(0.62, 0.74, 1.0), vec3(0.85, 0.92, 1.0), seed); light = (0.06 + 1.3 * arm * arm) * edge; world = 0.017 + seed * seed * 0.016; }
      else if (kind < 3.5) { vColor = vec3(1.0, 0.45, 0.75); light = pow(arm, 3.0) * 1.1 * edge; world = 0.045; vSoft = 0.6; }
      else { vColor = mix(vec3(0.42, 0.3, 0.85), vec3(0.3, 0.5, 1.0), seed); light = 0.12 * arm * edge; world = 0.17; vSoft = 1.0; }
    } else if (kind < 5.5) { vColor = mix(vec3(0.8, 0.86, 1.0), vec3(1.0, 0.9, 0.8), seed); light = 0.5 + 0.4 * sin(time * (1.0 + seed * 2.0) + seed * 40.0); world = 0.012 + seed * 0.01; }
    else { vColor = vec3(1.0, 0.88, 0.66); light = 0.5 + 0.06 * sin(time * 0.9); world = 0.5 * size; vSoft = 1.0; }
    if (kind < 5.5 && kind > 0.5 && kind < 3.5) light *= 0.85 + 0.15 * sin(time * (1.5 + seed * 3.0) + seed * 50.0);
    vLight = light;
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    float scale = length(modelViewMatrix[0].xyz);
    gl_PointSize = max(1.0, world * (kind > 5.5 || kind > 3.5 && kind < 4.5 ? 1.0 : size / 0.74) * scale * projectionMatrix[1][1] * viewHeight * 0.5 / gl_Position.w);
  }`;

/**
 * A clear globe holding a whole spiral galaxy, turning slowly against deep space:
 * a golden core, blue and violet arms with dark dust lanes and pink knots where stars
 * are being born, stars riding round on the arms, and a fainter gas layer turning
 * at its own pace so it has depth as Lemma moves.
 */
export function galaxyInterior(body: THREE.Object3D, shell: THREE.BufferGeometry, shape: Shell) {
  const fit = GALAXY_FIT[shape];
  const group = new THREE.Group();
  body.add(group);
  const clock = { value: 0 };
  // Deep space, painted on the inside of the far wall, with a few faraway galaxies.
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { time: clock },
    vertexShader: "varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE_GLSL} uniform float time; varying vec3 vP;
      float star(vec2 p, float seed) { vec2 g = floor(p), f = fract(p) - 0.5; float h = h2(g + seed);
        vec2 o = vec2(h2(g + 3.1 + seed), h2(g + 7.7 + seed)) - 0.5; float d = length(f - o * 0.7);
        return smoothstep(0.09, 0.0, d) * step(0.82, h) * (0.55 + 0.45 * sin(time * 1.5 + h * 40.0)); }
      void main() { vec2 q = vP.xy + vP.z * 0.3;
        vec3 c = mix(vec3(0.01, 0.008, 0.035), vec3(0.03, 0.015, 0.07), fbm2(q * 1.5));
        c += vec3(0.25, 0.1, 0.4) * pow(fbm2(q * 2.4 + 9.0), 3.0) * 0.6;
        c += vec3(1.0, 0.96, 0.9) * (star(q * 15.0, 0.0) + star(q * 27.0, 5.0) * 0.6);
        vec2 far = fract(q * 2.3) - 0.5; float smudge = exp(-dot(far * vec2(1.0, 2.4), far * vec2(1.0, 2.4)) * 90.0) * step(0.86, h2(floor(q * 2.3)));
        c += vec3(0.85, 0.75, 1.0) * smudge * 0.6;
        gl_FragColor = vec4(c, 1.0); }`,
  });
  add(group, shell, skyMaterial).scale.setScalar(0.972);

  // The galaxy, tipped back so it's seen at an angle, its depth squeezed to fit the body: thousands
  // of stars in a real disc, with a puffed-up core, so from the side it's a disc and not a picture.
  const tilt = new THREE.Group();
  tilt.position.y = fit.y;
  tilt.scale.set(1, 1, fit.depth);
  group.add(tilt);
  const plane = new THREE.Group();
  plane.rotation.set(-0.82, 0, 0.2);
  tilt.add(plane);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: clock, size: { value: fit.size }, viewHeight: { value: 600 } },
    vertexShader: GALAXY_STARS_GLSL,
    fragmentShader: `varying vec3 vColor; varying float vLight; varying float vSoft;
      void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
        float a = mix(exp(-r * r * 9.0) + exp(-r * 4.0) * 0.25, exp(-r * r * 2.6) * (1.0 - r), vSoft);
        gl_FragColor = vec4(vColor, a * vLight); }`,
  });
  const random = seeded(83);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - random() * 0.999)) * Math.cos(TAU * random());
  const stars = (count: number, kind: number, make: () => [number, number, number]) => {
    const data = new Float32Array(count * 3), extra = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) { data.set(make(), i * 3); extra.set([kind, random()], i * 2); }
    return { data, extra };
  };
  // Where the arms run at radius r: two logarithmic spirals.
  const armAt = (r: number) => Math.log(r + 0.05) * 2.7;
  const nearArm = (r: number, spread: number) => armAt(r) + (random() < 0.5 ? 0 : Math.PI) + gauss() * spread;
  const parts = [
    // The bulge: old yellow stars, a squashed ball round the core.
    stars(1500, 0, () => { const r = Math.abs(gauss()) * 0.13; return [r, random() * TAU, gauss() * 0.075]; }),
    // Old disc stars, everywhere, thickest in the middle.
    stars(3000, 1, () => { const r = Math.min(1, -Math.log(1 - random() * 0.96) * 0.3 + 0.03); return [r, random() < 0.5 ? random() * TAU : nearArm(r, 0.6), gauss() * 0.028 * (1.1 - r)]; }),
    // Young blue stars, which shine where the arms are.
    stars(2600, 2, () => { const r = 0.12 + Math.sqrt(random()) * 0.88; return [r, nearArm(r, 0.45), gauss() * 0.014]; }),
    // Pink knots where new stars are being born.
    stars(220, 3, () => { const r = 0.25 + random() * 0.7; return [r, nearArm(r, 0.2), gauss() * 0.01]; }),
    // Glowing gas along the arms.
    stars(520, 4, () => { const r = 0.1 + Math.sqrt(random()) * 0.85; return [r, nearArm(r, 0.35), gauss() * 0.02]; }),
    // The bright heart.
    stars(3, 6, () => [0, 0, 0]),
  ];
  const total = parts.reduce((n, p) => n + p.data.length / 3, 0);
  const position = new Float32Array(total * 3), extra = new Float32Array(total * 2);
  let at = 0;
  for (const p of parts) { position.set(p.data, at * 3); extra.set(p.extra, at * 2); at += p.data.length / 3; }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("aKind", new THREE.BufferAttribute(extra, 2));
  const galaxy = new THREE.Points(geometry, material);
  galaxy.frustumCulled = false;
  plane.add(galaxy);
  // Faraway stars all through the globe, in front of the galaxy and behind it.
  const field = stars(420, 5, () => { const u = gauss(), v = gauss(), w = gauss(), k = Math.cbrt(random()) / Math.hypot(u, v, w); return [u * k * fit.size * 1.05, v * k * fit.size * 0.95, w * k * fit.size * 0.75]; });
  const fieldGeometry = new THREE.BufferGeometry();
  fieldGeometry.setAttribute("position", new THREE.BufferAttribute(field.data, 3));
  fieldGeometry.setAttribute("aKind", new THREE.BufferAttribute(field.extra, 2));
  const sky = new THREE.Points(fieldGeometry, material);
  sky.frustumCulled = false;
  tilt.add(sky);
  const drawing = new THREE.Vector2();
  galaxy.onBeforeRender = (renderer) => { material.uniforms.viewHeight.value = renderer.getDrawingBufferSize(drawing).y; };
  const tick: Ticker = (t) => {
    clock.value = t;
    plane.rotation.x = -0.82 + Math.sin(t * 0.21) * 0.06;
  };
  tick(3, 0);
  return { group, tick };
}

/** A burning star in an armillary cradle, and everything it takes to become a black hole. */
export function eventHorizon(prop: THREE.Object3D, body: THREE.Object3D) {
  // The cradle: an obsidian stand with three gold rings that turn round the star.
  const goldRing = metal("#e3bd6c", "#6b4812", 0.4);
  const obsidian = new THREE.MeshPhysicalMaterial({ color: "#120f1d", roughness: 0.15, metalness: 0.3, clearcoat: 1 });
  add(prop, new THREE.CylinderGeometry(0.1, 0.13, 0.05, 32), obsidian, 0, -0.2, 0);
  add(prop, new THREE.CylinderGeometry(0.03, 0.045, 0.07, 16), goldRing, 0, -0.145, 0);
  add(prop, new THREE.TorusGeometry(0.115, 0.008, 6, 40), goldRing, 0, -0.176, 0).rotation.x = Math.PI / 2;
  const gimbal = new THREE.Group();
  gimbal.position.y = 0.02;
  prop.add(gimbal);
  const rings = [0.165, 0.145, 0.125].map((r, i) => {
    const ring = add(gimbal, new THREE.TorusGeometry(r, 0.0065, 8, 64), goldRing);
    ring.rotation.set(i === 0 ? Math.PI / 2 : 0.4 * i, i * 1.1, 0);
    return ring;
  });
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU;
    add(gimbal, new THREE.OctahedronGeometry(0.008), goldRing, Math.cos(a) * 0.165, 0, Math.sin(a) * 0.165);
  }

  const everything = new THREE.Group();
  body.add(everything);
  // The star itself, which lives on the body so it can fly.
  const star = new THREE.Group();
  everything.add(star);
  const coreMaterial = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, hot: { value: new THREE.Color("#dff1ff") }, cool: { value: new THREE.Color("#7cc4ff") } },
    vertexShader: "varying vec3 vN; varying vec3 vP; void main() { vN = normalize(normalMatrix * normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE_GLSL} uniform float time; uniform vec3 hot; uniform vec3 cool; varying vec3 vN; varying vec3 vP;
      void main() { float boil = fbm3(vP * 22.0 + vec3(time * 0.6, -time * 0.4, time * 0.3));
        float limb = pow(max(dot(normalize(vN), vec3(0.0, 0.0, 1.0)), 0.0), 0.5);
        gl_FragColor = vec4(mix(cool, hot, limb) * (0.75 + boil * 0.6), 1.0); }`,
  });
  const core = add(star, new THREE.SphereGeometry(0.062, 32, 20), coreMaterial);
  const corona = glowDisc("#9fd4ff", 0.55, 0.95);
  star.add(corona.mesh);
  const flare = glowDisc("#ffffff", 0.24, 0.9);
  flare.material.uniforms.falloff.value = 1.6;
  star.add(flare.mesh);
  const light = new THREE.PointLight("#bfe0ff", 0.4, 3.2, 1.2);
  everything.add(light);

  // The space it opens: a dark sky behind everything, scattered with stars.
  const sky = new THREE.Group();
  sky.position.z = -1.6;
  sky.rotation.x = TOWARD_CAMERA;
  everything.add(sky);
  const voidMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { strength: { value: 0 }, centre: { value: new THREE.Vector2(0.75, 0.3) } },
    vertexShader: "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float strength; uniform vec2 centre; varying vec2 vP;
      void main() { float r = length(vP) / 1.55, near = length(vP - centre);
        float fade = 1.0 - smoothstep(0.3, 1.0, r), a = fade * fade * strength;
        vec3 c = mix(vec3(0.012, 0.008, 0.035), vec3(0.09, 0.03, 0.14), exp(-near * 1.6) * 0.8);
        gl_FragColor = vec4(c, a * 0.92); }`,
  });
  add(sky, new THREE.PlaneGeometry(5, 5), voidMaterial);
  const skyStars = starSprites(46, { twinkle: 0.6 });
  sky.add(skyStars.mesh);
  const random = seeded(53);
  const skyPlaces = Array.from({ length: 46 }, (_, i) => {
    const a = random() * TAU, r = 0.3 + Math.sqrt(random()) * 1.1;
    skyStars.paint(i, ["#ffffff", "#cfe0ff", "#ffd9b0", "#e4ccff"][i % 4], 0.6 + random() * 0.7);
    return { x: Math.cos(a) * r, y: Math.sin(a) * r, size: 0.025 + random() ** 3 * 0.07 };
  });

  // The supernova: a flash, two shock rings, flying debris and the coloured shell of gas it leaves.
  const flash = glowDisc("#ffffff", 1, 0);
  flash.material.uniforms.falloff.value = 1.4;
  everything.add(flash.mesh);
  const shockMaterials = [glowing("#e9f3ff", 0), glowing("#ff9ad5", 0)];
  const shocks = shockMaterials.map((m, i) => {
    const ring = add(everything, new THREE.TorusGeometry(1, 0.012 + i * 0.006, 8, 120), m);
    ring.rotation.set(TOWARD_CAMERA + (i ? 0.9 : 0), i ? 0.3 : 0, 0);
    return ring;
  });
  const DEBRIS = 140;
  const debris = starSprites(DEBRIS, { stretch: true, twinkle: 0 });
  everything.add(debris.mesh);
  const shards = Array.from({ length: DEBRIS }, (_, i) => {
    const a = random() * TAU, tilt = (random() - 0.5) * 1.6;
    debris.paint(i, ["#ffffff", "#ffb3e0", "#9fe4ff", "#ffd27a", "#c49bff"][i % 5]);
    return { dir: new THREE.Vector3(Math.cos(a) * Math.cos(tilt), Math.sin(a) * Math.cos(tilt) * 0.85, Math.sin(tilt) * 0.6).normalize(), speed: 0.7 + random() * 1.5, size: 0.025 + random() * 0.04 };
  });
  const remnantMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, strength: { value: 0 }, swirl: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE_GLSL} uniform float time; uniform float strength; uniform float swirl; varying vec2 vUv;
      void main() { vec2 p = (vUv - 0.5) * 2.0; float r = length(p); if (r > 1.0) discard;
        float a = atan(p.y, p.x) + swirl * (1.0 - r) * 6.0;
        vec2 q = vec2(cos(a), sin(a)) * r;
        float shell = exp(-pow((r - 0.62) * 3.2, 2.0));
        float gas = fbm2(q * 3.0 + time * 0.08) * shell + fbm2(q * 6.0 - time * 0.05) * 0.35 * (1.0 - r);
        vec3 c = mix(vec3(0.95, 0.25, 0.6), vec3(0.3, 0.75, 1.0), smoothstep(0.3, 0.75, fbm2(q * 2.0 + 5.0)));
        c = mix(c, vec3(1.0, 0.85, 0.55), smoothstep(0.65, 0.9, gas));
        gl_FragColor = vec4(c, gas * strength * (1.0 - smoothstep(0.85, 1.0, r))); }`,
  });
  const remnant = add(everything, new THREE.PlaneGeometry(2.6, 2.6), remnantMaterial);
  remnant.rotation.x = TOWARD_CAMERA;

  // The black hole: the horizon, its photon ring, the accretion disk seen almost edge on,
  // and the far side of the disk bent up over the top and under the bottom by its gravity.
  const hole = new THREE.Group();
  everything.add(hole);
  add(hole, new THREE.SphereGeometry(1, 40, 28), new THREE.MeshBasicMaterial({ color: "#000000" }));
  const diskUniforms = (inner: number, outer: number, lensed: number) => ({ time: { value: 0 }, inner: { value: inner }, outer: { value: outer }, strength: { value: 0 }, lensed: { value: lensed } });
  const diskMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: diskUniforms(1.35, 3.6, 0),
    vertexShader: "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: DISK_GLSL,
  });
  const disk = add(hole, new THREE.RingGeometry(1.35, 3.6, 160, 4), diskMaterial);
  disk.rotation.set(-Math.PI / 2 + 0.26, 0, 0.12);
  const lensMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: diskUniforms(1.08, 1.75, 1),
    vertexShader: "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: DISK_GLSL,
  });
  const lensed = add(hole, new THREE.RingGeometry(1.08, 1.75, 160, 2), lensMaterial);
  lensed.rotation.set(TOWARD_CAMERA, 0, 0.12);
  const photonMaterial = glowing("#fff3dc", 0);
  const photon = add(hole, new THREE.TorusGeometry(1.03, 0.025, 8, 120), photonMaterial);
  photon.rotation.set(TOWARD_CAMERA, 0, 0);
  const einstein = glowDisc("#ffcf8a", 9, 0);
  einstein.material.uniforms.falloff.value = 2.4;
  hole.add(einstein.mesh);
  hole.scale.setScalar(0.001);

  // Ripples in spacetime: rings of bent light rushing in towards the hole, or out of it.
  const rippleMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { phase: { value: 0 }, strength: { value: 0 }, outward: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float phase; uniform float strength; uniform float outward; varying vec2 vUv;
      void main() { float r = length(vUv - 0.5) * 2.0; if (r > 1.0) discard;
        vec3 c = vec3(0.0); float a = 0.0;
        for (int i = 0; i < 5; i++) {
          float f = fract(phase + float(i) / 5.0), at = mix(1.0 - f, f, outward);
          float w = 1.0 - abs(at - 0.5) * 2.0;
          float bright = exp(-pow((r - at) * 26.0, 2.0)), fringe = exp(-pow((r - at - 0.02) * 30.0, 2.0)), dark = exp(-pow((r - at + 0.04) * 18.0, 2.0));
          c += (vec3(0.7, 0.86, 1.0) * bright + vec3(1.0, 0.45, 0.85) * fringe * 0.6) * w;
          a += (bright + fringe * 0.5) * w - dark * 0.15 * w;
        }
        gl_FragColor = vec4(c, clamp(a, 0.0, 1.0) * strength * smoothstep(0.08, 0.25, r)); }`,
  });
  const ripple = add(everything, new THREE.PlaneGeometry(3.4, 3.4), rippleMaterial);
  ripple.rotation.x = TOWARD_CAMERA;
  ripple.visible = false;

  // What falls in: stars and gas streaking round and down into the dark.
  const INFLOW = 120;
  const inflow = starSprites(INFLOW, { stretch: true, twinkle: 0 });
  everything.add(inflow.mesh);
  const fallers = Array.from({ length: INFLOW }, (_, i) => {
    inflow.paint(i, i % 3 ? "#ffd7a3" : i % 2 ? "#ffffff" : "#b9d9ff");
    return { r0: 0.9 + random() * 2.2, a0: random() * TAU, speed: 0.35 + random() * 0.55, seed: random(), z: (random() - 0.5) * 0.5, size: 0.02 + random() * 0.03 };
  });
  return { gimbal, rings, everything, star, core, coreMaterial, corona, flare, light, sky, voidMaterial, skyStars, skyPlaces, flash, shocks, shockMaterials, debris, shards, remnant, remnantMaterial,
    hole, disk, diskMaterial, lensed, lensMaterial, photon, photonMaterial, einstein, inflow, fallers, ripple, rippleMaterial,
    /** Where the swallowed things are, between being taken and given back. */
    taken: { hat: 0, neck: 0, face: 0 } };
}

// Eureka!: University's rewards, from the great moments of discovery: Tesla, Curie,
// Watson and Crick, Newton. Everything is local geometry, canvas and shaders, nothing
// downloaded. Newton's Apple is the centrepiece: a tree, an apple on the head, and an idea.
import * as THREE from "three";
import type { Shell } from "./look";
import { add, lathe, matte, metal, tubeOf, type Ticker } from "./greatLibrary";
import { seeded, starSprites, TOWARD_CAMERA } from "./cosmos";
import { collarLoop, loopFrames } from "./wrap";

const TAU = Math.PI * 2;
const PASS_UV = "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const additive = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });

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

/** Jagged electric arcs between points, redrawn as they flicker. */
function arcs(parent: THREE.Object3D, count: number, colour = "#cfe2ff") {
  const core = additive("#ffffff", 0.95), haze = additive(colour, 0.4);
  const list = Array.from({ length: count }, () => {
    const line = new THREE.Mesh(new THREE.BufferGeometry(), core), glow = new THREE.Mesh(new THREE.BufferGeometry(), haze);
    line.userData.keepColor = glow.userData.keepColor = true;
    parent.add(line, glow);
    return { line, glow };
  });
  return {
    /** Redraws arc `i` from `a` to `b`, jagged by `seed`, `thick` times as thick. */
    draw(i: number, a: THREE.Vector3, b: THREE.Vector3, seed: number, thick = 1) {
      const rnd = seeded(seed), points: THREE.Vector3[] = [], length = a.distanceTo(b);
      for (let k = 0; k <= 8; k++) {
        const u = k / 8, jag = Math.sin(u * Math.PI) * length * 0.25;
        points.push(a.clone().lerp(b, u).add(new THREE.Vector3((rnd() - 0.5) * jag, (rnd() - 0.5) * jag + Math.sin(u * Math.PI) * length * 0.15, (rnd() - 0.5) * jag)));
      }
      const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.1);
      const { line, glow } = list[i];
      line.geometry.dispose(); glow.geometry.dispose();
      line.geometry = new THREE.TubeGeometry(curve, 24, 0.0035 * thick, 4, false);
      glow.geometry = new THREE.TubeGeometry(curve, 24, 0.013 * thick, 5, false);
    },
    show(i: number, on: boolean) { list[i].line.visible = list[i].glow.visible = on; },
  };
}

/** The formulas of science, chalked on little cards of light. */
const FORMULAS = ["E = mc²", "F = ma", "a² + b² = c²", "π", "∫ f(x) dx", "Σ", "√2", "e^iπ + 1 = 0", "H₂O", "ΔS ≥ 0", "λ = h/p", "∇·E = ρ/ε₀"];
function formulaTexture(text: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "italic 700 38px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(160,220,255,0.9)"; ctx.shadowBlur = 10;
  ctx.fillStyle = "#f2fbff"; ctx.fillText(text, 128, 34);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
function formulaCards(parent: THREE.Object3D, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const material = new THREE.MeshBasicMaterial({ map: formulaTexture(FORMULAS[i % FORMULAS.length]), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.16), material);
    mesh.rotation.x = TOWARD_CAMERA;
    mesh.scale.setScalar(0);
    parent.add(mesh);
    return { mesh, material };
  });
}

// ---------- Lab Goggles (Note Taker) ----------

/**
 * Brass-rimmed laboratory goggles: deep vented rubber cups, a double rim screwed down, each
 * lens half full of a glowing green liquid that sloshes as Lemma moves, bubbles rising
 * through it; valves at the sides, a rubber strap with buckles, and on the right a brass
 * magnifier that flips down now and then. `frame` takes the facewear colour.
 */
export function labGoggles(face: THREE.Object3D, frame: THREE.Material): Ticker[] {
  const rubber = matte("#2a2f33", 0.7);
  const liquid = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, tilt: { value: 0 } },
    vertexShader: PASS_UV,
    fragmentShader: `uniform float time; uniform float tilt; varying vec2 vUv;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() { vec2 p = vUv - 0.5; float r = length(p) * 2.0; if (r > 1.0) discard;
        float level = -0.02 + sin(time * 2.1 + p.x * 5.0) * 0.035 + p.x * tilt;
        float wet = smoothstep(level + 0.01, level - 0.01, p.y);
        vec3 c = mix(vec3(0.75, 0.9, 1.0), vec3(0.25, 0.95, 0.45), wet);
        float a = mix(0.18, 0.72, wet);
        // Bubbles rising in the liquid.
        for (int i = 0; i < 5; i++) { float f = float(i); vec2 b = vec2(fract(h(vec2(f, 3.0)) + 0.1) - 0.5, fract(time * (0.25 + f * 0.05) + f * 0.37) - 0.5);
          b.x *= 0.7; float d = length(p - b * vec2(0.9, 1.0)); float ring = smoothstep(0.045, 0.03, d) - smoothstep(0.03, 0.015, d);
          c += vec3(0.8, 1.0, 0.85) * ring * wet; a = max(a, ring * wet); }
        c += vec3(1.0) * pow(1.0 - r, 8.0) * 0.0 + vec3(0.9, 1.0, 1.0) * smoothstep(0.85, 1.0, r) * 0.3;
        gl_FragColor = vec4(c, a); }`,
  });
  const brass = metal("#d9a94e", "#6a4a14", 0.35), screw = metal("#b9bec4", "#2a2e33", 0.2);
  let flap: THREE.Group | null = null;
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(side * 0.22, 0.035, 0);
    face.add(eye);
    // A deep rubber cup, vented round its side.
    add(eye, lathe([[0.13, -0.02], [0.17, -0.02], [0.178, 0.06], [0.158, 0.1], [0.13, 0.1], [0.13, -0.02]], 40).rotateX(Math.PI / 2), rubber).userData.keepColor = true;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3, vent = add(eye, new THREE.BoxGeometry(0.03, 0.012, 0.02), matte("#0e1012", 0.9), Math.cos(a) * 0.176, Math.sin(a) * 0.176, 0.035);
      vent.rotation.z = a;
      vent.userData.keepColor = true;
    }
    // A double rim, screwed down.
    add(eye, new THREE.TorusGeometry(0.15, 0.017, 8, 40), frame, 0, 0, 0.1);
    add(eye, new THREE.TorusGeometry(0.128, 0.008, 6, 40), brass, 0, 0, 0.106).userData.keepColor = true;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; add(eye, new THREE.CylinderGeometry(0.009, 0.009, 0.01, 8), screw, Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.116).rotation.x = Math.PI / 2; }
    add(eye, new THREE.CircleGeometry(0.13, 40), liquid, 0, 0, 0.094).userData.keepColor = true;
    // Little valves on the sides.
    add(eye, new THREE.CylinderGeometry(0.02, 0.02, 0.05, 10), brass, side * 0.18, 0.02, 0.03).rotation.z = Math.PI / 2;
    add(eye, new THREE.CylinderGeometry(0.028, 0.028, 0.012, 12), screw, side * 0.208, 0.02, 0.03).rotation.z = Math.PI / 2;
    if (side > 0) {
      // A magnifier on a hinge at the top of the right cup, which flips down now and then.
      const hinge = new THREE.Group();
      hinge.position.set(0, 0.165, 0.12);
      eye.add(hinge);
      add(hinge, new THREE.CylinderGeometry(0.012, 0.012, 0.07, 8), brass).rotation.z = Math.PI / 2;
      flap = new THREE.Group();
      hinge.add(flap);
      add(flap, new THREE.TorusGeometry(0.1, 0.014, 8, 32), brass, 0, -0.17, 0.02);
      add(flap, new THREE.CircleGeometry(0.095, 32), new THREE.MeshPhysicalMaterial({ color: "#e8f8ff", transparent: true, opacity: 0.2, roughness: 0.02, clearcoat: 1, depthWrite: false }), 0, -0.17, 0.021);
      add(flap, new THREE.BoxGeometry(0.02, 0.07, 0.01), brass, 0, -0.04, 0.015);
      flap.traverse(o => { o.userData.keepColor = true; });
    }
  }
  // The bridge, with its adjusting screw.
  add(face, tubeOf([[-0.08, 0.06, 0.08], [0, 0.08, 0.1], [0.08, 0.06, 0.08]], 0.016), frame);
  add(face, new THREE.CylinderGeometry(0.012, 0.012, 0.04, 8), screw, 0, 0.09, 0.1).userData.keepColor = true;
  // A rubber strap back to each side, with a buckle.
  for (const side of [-1, 1]) {
    add(face, tubeOf([[side * 0.39, 0.04, 0.02], [side * 0.5, 0.06, -0.08], [side * 0.56, 0.05, -0.22]], 0.026), rubber).userData.keepColor = true;
    const buckle = add(face, new THREE.TorusGeometry(0.03, 0.007, 6, 4), brass, side * 0.47, 0.055, -0.04);
    buckle.rotation.set(0, side * 0.9, Math.PI / 4);
    buckle.userData.keepColor = true;
  }
  const magnifier = flap as THREE.Group | null;
  return [(time) => {
    liquid.uniforms.time.value = time;
    liquid.uniforms.tilt.value = Math.sin(time * 0.7) * 0.15;
    if (magnifier) {
      const k = time % 7, down = k > 4 && k < 6.2 ? Math.min(1, (k - 4) / 0.3, (6.2 - k) / 0.3) : 0;
      magnifier.rotation.x = -1.7 * (1 - down * down * (3 - 2 * down));
    }
  }];
}

// ---------- The Professor's Mortarboard (Front Row) ----------

/** A graduation cap: a black skullcap and square board, its gold tassel swinging from the button. `plate` takes the headwear colour. */
export function mortarboard(hat: THREE.Object3D, plate: THREE.Material): Ticker[] {
  const gold = metal("#e8bf5a", "#7a5414", 0.4);
  const cap = add(hat, new THREE.SphereGeometry(0.55, 32, 14, 0, TAU, 0, Math.PI / 2), plate, 0, -0.05, 0);
  cap.scale.y = 0.55;
  add(hat, new THREE.CylinderGeometry(0.56, 0.56, 0.06, 40, 1, true), plate, 0, -0.03, 0);
  const board = add(hat, new THREE.BoxGeometry(0.95, 0.03, 0.95), plate, 0, 0.27, 0);
  board.rotation.set(-0.08, Math.PI / 4, 0);
  const button = add(hat, new THREE.CylinderGeometry(0.035, 0.035, 0.025, 16), gold, 0, 0.3, 0);
  button.userData.keepColor = true;
  // The tassel: a cord to the corner, and a gold bunch swinging from it.
  const swing = new THREE.Group();
  swing.position.set(0.47, 0.25, 0.47 * 0.15);
  hat.add(swing);
  add(hat, tubeOf([[0, 0.31, 0], [0.24, 0.31, 0.04], [0.47, 0.27, 0.07]], 0.008, 12), gold).userData.keepColor = true;
  add(swing, new THREE.CylinderGeometry(0.004, 0.004, 0.12, 6), gold, 0, -0.06, 0).userData.keepColor = true;
  add(swing, new THREE.SphereGeometry(0.02, 10, 8), gold, 0, -0.12, 0).userData.keepColor = true;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const thread = add(swing, new THREE.CylinderGeometry(0.004, 0.002, 0.14, 4), gold, Math.cos(a) * 0.012, -0.2, Math.sin(a) * 0.012);
    thread.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12);
    thread.userData.keepColor = true;
  }
  return [(time) => {
    swing.rotation.z = Math.sin(time * 2.2) * 0.3;
    swing.rotation.x = Math.sin(time * 1.6 + 1) * 0.15;
  }];
}

// ---------- Tesla's Collar (Hands On) ----------

/**
 * A copper collar all the way round Lemma, set with little Tesla coils, each a copper
 * winding under a silver ring. Sparks crackle on their tops and arcs of electricity
 * keep leaping from coil to coil, now and then all at once. `copper` takes the neckwear colour.
 */
export function teslaCollar(neck: THREE.Object3D, copper: THREE.Material, shape: Shell, shell: THREE.BufferGeometry): Ticker[] {
  const offset = neck.position.clone();
  const loop = loopFrames(collarLoop(shell, shape, 0.014));
  add(neck, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop.map(f => f.point.clone().sub(offset)), true), 220, 0.02, 8, true), copper).scale.set(1, 0.7, 1);
  const silver = metal("#e4e8ee", "#3a4048", 0.25), dark = matte("#202428", 0.6);
  const COILS = 9, tops: THREE.Vector3[] = [];
  for (let k = 0; k < COILS; k++) {
    const f = loop[Math.floor((k / COILS) * loop.length)];
    const coil = new THREE.Group();
    coil.matrixAutoUpdate = false;
    // Standing out from the body, tipped up a little.
    const out = f.normal.clone().multiplyScalar(0.7).add(f.up.clone().multiplyScalar(0.7)).normalize();
    const side = new THREE.Vector3().crossVectors(out, f.tangent).normalize();
    coil.matrix.makeBasis(f.tangent, out, side.negate()).scale(new THREE.Vector3(1.9, 1.9, 1.9)).setPosition(f.point.clone().sub(offset));
    neck.add(coil);
    add(coil, new THREE.CylinderGeometry(0.02, 0.026, 0.02, 12), dark, 0, 0.01, 0).userData.keepColor = true;
    add(coil, new THREE.CylinderGeometry(0.011, 0.011, 0.1, 8), dark, 0, 0.06, 0).userData.keepColor = true;
    for (let r = 0; r < 7; r++) add(coil, new THREE.TorusGeometry(0.015, 0.0035, 5, 14), copper, 0, 0.025 + r * 0.011, 0).rotation.x = Math.PI / 2;
    const cap = add(coil, new THREE.TorusGeometry(0.022, 0.009, 8, 18), silver, 0, 0.115, 0);
    cap.rotation.x = Math.PI / 2;
    cap.userData.keepColor = true;
    tops.push(new THREE.Vector3(0, 0.12, 0).applyMatrix4(coil.matrix));
  }
  const electric = arcs(neck, COILS);
  const sparks = starSprites(COILS, { twinkle: 0.2, billboard: true });
  sparks.mesh.userData.keepColor = true;
  neck.add(sparks.mesh);
  let drawn = -1;
  return [(time) => {
    const surge = (time % 5) < 0.4;
    const step = Math.floor(time * 12);
    if (step !== drawn) {
      drawn = step;
      for (let k = 0; k < COILS; k++) {
        const on = surge || seeded(step * 31 + k)() > 0.6;
        electric.show(k, on);
        if (on) electric.draw(k, tops[k], tops[(k + 1) % COILS], step * 7 + k, surge ? 1.6 : 1);
      }
    }
    tops.forEach((top, k) => {
      const flick = 0.6 + 0.4 * Math.sin(time * 37 + k * 4);
      sparks.place(k, top.x, top.y, top.z, (surge ? 0.07 : 0.04) * flick);
      sparks.paint(k, "#e6f0ff", 1.3 * flick);
    });
    sparks.material.uniforms.time.value = time;
    sparks.commit();
  }];
}

// ---------- The Chemist's Cap (Second Chance) ----------

/** The potion's colours, in turn: each time the cork pops, it changes to the next. */
const POTIONS = ["#5aff7a", "#c46aff", "#ff9a3a", "#3ab8ff"];

/** Leather grain, pale so the headwear colour tints it, with a stitched line near the edge. */
function leatherTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 128, 128);
  const random = seeded(29);
  for (let i = 0; i < 900; i++) { ctx.fillStyle = `rgba(0,0,0,${0.03 + random() * 0.06})`; ctx.fillRect(random() * 128, random() * 128, 1 + random() * 2, 1 + random() * 2); }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 2);
  return texture;
}

/**
 * A chemist's cap: a stitched leather skullcap with ear flaps and a riveted brass band,
 * and on top, in a brass clamp, a round-bottomed flask of glowing potion, bubbling away.
 * Two glass tubes curl down from the flask's neck into the cap, the potion pulsing through
 * them. Every few seconds it boils up, the cork pops out spinning, a puff of coloured smoke
 * bursts from the neck, the cork drops back in, and the potion turns a new colour.
 * `leather` takes the headwear colour.
 */
export function chemistsCap(hat: THREE.Object3D, leather: THREE.Material): Ticker[] {
  if (leather instanceof THREE.MeshStandardMaterial) { leather.map = leatherTexture(); leather.roughness = 0.75; leather.needsUpdate = true; }
  const R = 0.64, BASE = -0.13, SQUASH = 0.86;
  const brass = metal("#d9a94e", "#6a4a14", 0.35), seam = matte("#2a1a10", 0.8);
  // The cap: a dome over the head, seams down it, a brass band and rivets round the rim.
  const dome = add(hat, new THREE.SphereGeometry(R, 48, 24, 0, TAU, 0, Math.PI / 2 + 0.05), leather, 0, BASE, 0);
  dome.scale.set(1, SQUASH, 1.02);
  const onCap = (a: number, e: number, lift = 0.006) => new THREE.Vector3(Math.sin(a) * Math.cos(e) * (R + lift), BASE + Math.sin(e) * (R + lift) * SQUASH, Math.cos(a) * Math.cos(e) * (R + lift) * 1.02);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + Math.PI / 6;
    const line = Array.from({ length: 12 }, (_, i) => onCap(a, (i / 11) * (Math.PI / 2 - 0.12)));
    add(hat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 24, 0.007, 5, false), seam).userData.keepColor = true;
  }
  const band = add(hat, new THREE.TorusGeometry(R + 0.012, 0.03, 10, 72), brass, 0, BASE + 0.015, 0);
  band.rotation.x = Math.PI / 2;
  band.scale.set(1, 1.02, 1);
  band.userData.keepColor = true;
  for (let i = 0; i < 20; i++) { const v = onCap((i / 20) * TAU, 0.025, 0.04); add(hat, new THREE.SphereGeometry(0.014, 8, 6), brass, v.x, v.y, v.z).userData.keepColor = true; }
  // The ear flaps, flaring out a little from the rim at each side, with a brass buckle.
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-0.12, 0); flapShape.lineTo(0.12, 0); flapShape.lineTo(0.11, -0.13); flapShape.quadraticCurveTo(0, -0.23, -0.11, -0.13); flapShape.closePath();
  const flapGeometry = new THREE.ExtrudeGeometry(flapShape, { depth: 0.02, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 16 });
  for (const side of [-1, 1]) {
    const flap = new THREE.Group();
    flap.position.set(side * (R + 0.01), BASE + 0.03, 0.02);
    // Turned to face out to the side, then swung out at the bottom so it flares clear of the body.
    flap.rotation.order = "ZYX";
    flap.rotation.set(0, side * Math.PI / 2, side * 0.62);
    hat.add(flap);
    add(flap, flapGeometry, leather);
    add(flap, new THREE.TorusGeometry(0.026, 0.008, 6, 16), brass, 0, -0.14, 0.035).userData.keepColor = true;
  }
  // The brass mount on top, and the flask in it.
  const crown = BASE + R * SQUASH;
  add(hat, new THREE.CylinderGeometry(0.12, 0.16, 0.05, 24), brass, 0, crown - 0.005, 0).userData.keepColor = true;
  const flask = new THREE.Group();
  flask.position.set(0, crown - 0.02, 0);
  hat.add(flask);
  // The cork ring it sits in.
  const cork = matte("#b7864e", 0.95);
  add(flask, new THREE.TorusGeometry(0.11, 0.035, 10, 28), cork, 0, 0.03, 0).rotation.x = Math.PI / 2;
  // The glass: a round bulb, a long neck, a lip at the top.
  const glass = new THREE.MeshPhysicalMaterial({ color: "#e8f6ff", transparent: true, opacity: 0.22, roughness: 0.04, metalness: 0, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  const profile = [[0.0, 0.05], [0.09, 0.07], [0.15, 0.13], [0.175, 0.22], [0.16, 0.31], [0.11, 0.37], [0.05, 0.41], [0.045, 0.46], [0.045, 0.6], [0.056, 0.62], [0.05, 0.635]];
  add(flask, lathe(profile, 40), glass).renderOrder = 2;
  // The potion, filling the bulb about two-thirds, glowing.
  const potion = new THREE.MeshStandardMaterial({ color: POTIONS[0], emissive: POTIONS[0], emissiveIntensity: 0.65, roughness: 0.2, transparent: true, opacity: 0.85 });
  const liquid = new THREE.Group();
  flask.add(liquid);
  add(liquid, lathe([[0.0, 0.058], [0.085, 0.075], [0.14, 0.13], [0.162, 0.22], [0.155, 0.27], [0, 0.27]], 32), potion);
  const glow = glowDisc(POTIONS[0], 0.6);
  glow.mesh.position.set(0, 0.2, 0.05);
  glow.mesh.rotation.x = TOWARD_CAMERA;
  flask.add(glow.mesh);
  // The bubbles, rising through it and up the neck.
  const bubbleMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", transparent: true, opacity: 0.65, roughness: 0.1 });
  const random = seeded(733);
  const bubbles = Array.from({ length: 16 }, () => ({ mesh: add(flask, new THREE.SphereGeometry(0.012 + random() * 0.012, 10, 8), bubbleMaterial), x: (random() - 0.5) * 0.18, z: (random() - 0.5) * 0.14, phase: random(), speed: 0.5 + random() * 0.6 }));
  // The clamp round the neck, on a post up from the mount.
  add(flask, new THREE.TorusGeometry(0.06, 0.012, 8, 24), brass, 0, 0.5, 0).rotation.x = Math.PI / 2;
  add(flask, new THREE.BoxGeometry(0.15, 0.02, 0.02), brass, -0.09, 0.5, 0);
  add(flask, new THREE.CylinderGeometry(0.012, 0.012, 0.5, 8), brass, -0.165, 0.26, 0);
  // Two glass tubes from the neck, curling down into the cap at each side, potion pulsing through them.
  const flow = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, tint: { value: new THREE.Color(POTIONS[0]) } },
    vertexShader: PASS_UV,
    fragmentShader: `uniform float time; uniform vec3 tint; varying vec2 vUv;
      void main() { float slug = smoothstep(0.35, 0.5, fract(vUv.x * 7.0 - time * 1.2)) * smoothstep(0.95, 0.8, fract(vUv.x * 7.0 - time * 1.2));
        gl_FragColor = vec4(tint * (0.7 + 0.5 * slug), 0.25 + 0.65 * slug); }`,
  });
  const tubeGlass = new THREE.MeshPhysicalMaterial({ color: "#e8f6ff", transparent: true, opacity: 0.25, roughness: 0.05, clearcoat: 1, depthWrite: false });
  for (const side of [-1, 1]) {
    const top = flask.position.clone().add(new THREE.Vector3(side * 0.04, 0.56, 0));
    const into = onCap(side * 1.15, 0.45, 0.01);
    const path = new THREE.CatmullRomCurve3([top, top.clone().add(new THREE.Vector3(side * 0.14, 0.05, 0.04)), new THREE.Vector3(side * 0.36, crown + 0.08, 0.2), into.clone().add(new THREE.Vector3(side * 0.04, 0.04, 0.03)), into]);
    add(hat, new THREE.TubeGeometry(path, 48, 0.022, 10, false), tubeGlass).userData.keepColor = true;
    add(hat, new THREE.TubeGeometry(path, 48, 0.013, 8, false), flow).userData.keepColor = true;
    add(hat, new THREE.TorusGeometry(0.03, 0.01, 6, 16), brass, into.x, into.y, into.z).lookAt(0, BASE, 0);
  }
  // The cork stopper, which pops.
  const stopper = new THREE.Group();
  flask.add(stopper);
  add(stopper, new THREE.CylinderGeometry(0.05, 0.04, 0.06, 16), cork, 0, 0.03, 0);
  const SMOKE = 8, smoke = starSprites(SMOKE, { twinkle: 0, billboard: true });
  smoke.mesh.userData.keepColor = true;
  flask.add(smoke.mesh);
  flask.traverse(o => { o.userData.keepColor = true; });
  const colour = new THREE.Color();
  return [(time) => {
    // Every six seconds: it boils up, the cork pops and spins, a puff of smoke, and the potion changes colour.
    const cycle = Math.floor(time / 6), k = time % 6;
    const boil = k > 4.6 ? (k - 4.6) / 0.8 : 0, pop = k > 5.4 ? (k - 5.4) / 0.6 : -1;
    const was = POTIONS[(cycle + POTIONS.length - 1) % POTIONS.length], now = POTIONS[cycle % POTIONS.length];
    colour.set(was).lerp(new THREE.Color(now), Math.min(1, k / 0.6));
    potion.color.copy(colour); potion.emissive.copy(colour);
    glow.material.uniforms.tint.value.copy(colour);
    flow.uniforms.tint.value.copy(colour);
    flow.uniforms.time.value = time;
    glow.material.uniforms.strength.value = 0.35 + 0.1 * Math.sin(time * 3) + boil * 0.4;
    liquid.rotation.z = Math.sin(time * 1.7) * 0.04 + Math.sin(time * 23) * 0.015 * boil;
    bubbles.forEach(({ mesh, x, z, phase, speed }) => {
      const u = (phase + time * speed * (1 + boil * 2)) % 1;
      // Up through the potion; the bigger ones go on up the neck.
      const y = 0.07 + u * 0.22;
      mesh.position.set(x * (1 - u * 0.4) + Math.sin(time * 5 + phase * 9) * 0.006, y, z * (1 - u * 0.4));
      mesh.visible = y < 0.27 || boil > 0;
    });
    // The cork: in the neck, then popping up, spinning, and dropping back.
    const flight = pop >= 0 ? Math.sin(Math.min(1, pop) * Math.PI) : 0;
    stopper.position.set(flight * 0.04, 0.6 + flight * 0.32 + (boil > 0 && pop < 0 ? Math.sin(time * 40) * 0.008 : 0), 0);
    stopper.rotation.set(flight * 3, 0, flight * 5);
    for (let i = 0; i < SMOKE; i++) {
      const u = pop >= 0 ? Math.min(1, pop * 1.2 + i * 0.04) : 0, a = (i / SMOKE) * TAU;
      smoke.place(i, Math.cos(a) * u * 0.14, 0.66 + u * 0.3 + Math.sin(a) * u * 0.05, 0.02, (0.06 + u * 0.12) * (pop >= 0 ? 1 : 0));
      smoke.paint(i, i % 2 ? now : "#ffffff", 0.9 * (1 - u) * (pop >= 0 ? 1 : 0));
    }
    smoke.commit();
  }];
}

// ---------- Curie's Vials (Revision) ----------

/**
 * A fine chain all the way round Lemma, hung with little glass vials of glowing liquid,
 * as in Marie Curie's laboratory. A wave of light runs round them, each vial brightening as
 * it passes, and bubbles rise inside. `chain` takes the neckwear colour.
 */
export function curieVials(neck: THREE.Object3D, chain: THREE.Material, shape: Shell, shell: THREE.BufferGeometry): Ticker[] {
  const offset = neck.position.clone();
  const loop = loopFrames(collarLoop(shell, shape, 0.014));
  add(neck, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop.map(f => f.point.clone().sub(offset)), true), 220, 0.006, 6, true), chain);
  const glass = new THREE.MeshPhysicalMaterial({ color: "#eaf6ff", transparent: true, opacity: 0.32, roughness: 0.05, clearcoat: 1, depthWrite: false });
  const cork = matte("#8a6038", 0.8);
  const VIALS = 14;
  const vials = Array.from({ length: VIALS }, (_, k) => {
    const f = loop[Math.floor((k / VIALS) * loop.length)];
    const hang = new THREE.Group();
    hang.matrixAutoUpdate = false;
    hang.matrix.makeBasis(f.tangent, f.up, f.normal).scale(new THREE.Vector3(1.7, 1.7, 1.7)).setPosition(f.point.clone().sub(offset).addScaledVector(f.normal, 0.02));
    neck.add(hang);
    const swing = new THREE.Group();
    hang.add(swing);
    add(swing, new THREE.TorusGeometry(0.008, 0.002, 4, 10), chain);
    add(swing, new THREE.CylinderGeometry(0.014, 0.014, 0.018, 10), cork, 0, -0.016, 0).userData.keepColor = true;
    add(swing, new THREE.CylinderGeometry(0.019, 0.019, 0.08, 14, 1, true), glass, 0, -0.065, 0).userData.keepColor = true;
    add(swing, new THREE.SphereGeometry(0.019, 14, 8, 0, TAU, Math.PI / 2, Math.PI / 2), glass, 0, -0.105, 0).userData.keepColor = true;
    const hue = ["#6ff7d0", "#7fd8ff", "#c6a8ff"][k % 3];
    const liquid = new THREE.MeshStandardMaterial({ color: hue, emissive: hue, emissiveIntensity: 0.6, transparent: true, opacity: 0.9, roughness: 0.2 });
    add(swing, new THREE.CylinderGeometry(0.015, 0.015, 0.05, 12), liquid, 0, -0.08, 0).userData.keepColor = true;
    add(swing, new THREE.SphereGeometry(0.015, 12, 6, 0, TAU, Math.PI / 2, Math.PI / 2), liquid, 0, -0.105, 0).userData.keepColor = true;
    return { swing, liquid, at: k / VIALS, point: f.point.clone().sub(offset).addScaledVector(f.normal, 0.05).addScaledVector(f.up, -0.14) };
  });
  const glows = starSprites(VIALS * 2, { twinkle: 0.3, billboard: true });
  glows.mesh.userData.keepColor = true;
  neck.add(glows.mesh);
  return [(time) => {
    const wave = (time / 5) % 1;
    vials.forEach(({ swing, liquid, at, point }, k) => {
      const near = Math.max(0, 1 - Math.abs(((wave - at + 1.5) % 1) - 0.5) * 9);
      liquid.emissiveIntensity = 0.5 + near * 1.6;
      swing.rotation.z = Math.sin(time * 1.6 + k) * 0.06;
      glows.place(k, point.x, point.y, point.z + 0.01, 0.05 + near * 0.08);
      glows.paint(k, ["#6ff7d0", "#7fd8ff", "#c6a8ff"][k % 3], 0.4 + near * 1.2);
      const rise = (time * 0.6 + k * 0.37) % 1;
      glows.place(VIALS + k, point.x + Math.sin(k) * 0.004, point.y - 0.02 + rise * 0.04, point.z + 0.02, 0.012 * Math.sin(rise * Math.PI));
      glows.paint(VIALS + k, "#ffffff", 1);
    });
    glows.material.uniforms.time.value = time;
    glows.commit();
  }];
}

// ---------- Equations (Got It) ----------

/** The formulas of science, chalked in light, drifting round Lemma and fading in and out. */
export function equationsGlow(group: THREE.Object3D) {
  const cards = formulaCards(group, 10);
  const random = seeded(23);
  const paths = cards.map(() => ({ a: random() * TAU, r: 1.05 + random() * 0.35, y: (random() - 0.5) * 1.6, speed: 0.06 + random() * 0.06, life: 6 + random() * 4, offset: random() * 10 }));
  return (time: number) => {
    cards.forEach(({ mesh, material }, i) => {
      const p = paths[i], u = ((time + p.offset) % p.life) / p.life, a = p.a + time * p.speed;
      mesh.position.set(Math.cos(a) * p.r, p.y + Math.sin(time * 0.4 + i) * 0.08, Math.sin(a) * p.r * 0.5 + 0.25);
      mesh.scale.setScalar(0.85 + Math.sin(u * Math.PI) * 0.15);
      material.opacity = Math.min(1, Math.sin(u * Math.PI) * 1.3);
    });
  };
}

// ---------- The Double Helix (Triple Tick) ----------

/** How the helix fits each body: its radius and how much of the body's height it spans. */
const HELIX_FIT: Record<Shell, { radius: number; span: number }> = {
  orb: { radius: 0.3, span: 0.72 }, prism: { radius: 0.3, span: 0.75 }, pyramid: { radius: 0.18, span: 0.6 }, drop: { radius: 0.2, span: 0.7 },
};

/**
 * DNA, as a globe: the double helix turning slowly in a glass sphere of deep blue, its two
 * strands of glowing beads joined by coloured rungs, a pulse of light running up it, and
 * motes drifting round.
 */
export function dnaInterior(body: THREE.Object3D, shell: THREE.BufferGeometry, shape: Shell) {
  const fit = HELIX_FIT[shape];
  const group = new THREE.Group();
  body.add(group);
  const box = new THREE.Box3().setFromBufferAttribute(shell.getAttribute("position") as THREE.BufferAttribute);
  const clock = { value: 0 };
  const sky = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { time: clock },
    vertexShader: "varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time; varying vec3 vP;
      void main() { vec2 q = vec2(atan(vP.x, vP.z) * 3.0, vP.y * 7.0);
        vec2 g = abs(fract(q * vec2(1.0, 0.577)) - 0.5);
        float grid = smoothstep(0.47, 0.5, max(g.x, g.y));
        vec3 c = mix(vec3(0.02, 0.06, 0.14), vec3(0.04, 0.16, 0.28), 0.5 + 0.5 * vP.y);
        c += vec3(0.2, 0.6, 0.9) * grid * 0.12;
        gl_FragColor = vec4(c, 1.0); }`,
  });
  add(group, shell, sky).scale.setScalar(0.972);
  const helix = new THREE.Group();
  helix.position.y = (box.max.y + box.min.y) / 2;
  group.add(helix);
  const height = (box.max.y - box.min.y) * fit.span, LEVELS = 22;
  const strandA = new THREE.MeshStandardMaterial({ color: "#7fd8ff", emissive: "#2a8fd0", emissiveIntensity: 0.8, roughness: 0.3 });
  const strandB = new THREE.MeshStandardMaterial({ color: "#ff9ed2", emissive: "#d03a8a", emissiveIntensity: 0.8, roughness: 0.3 });
  const pairs = ["#ffd24a", "#5ff59a", "#ff7a5a", "#8a7bff"].map(c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.5, roughness: 0.4 }));
  const bead = new THREE.SphereGeometry(0.028, 12, 8), rung = new THREE.CylinderGeometry(0.009, 0.009, 1, 6);
  const rungs: { mesh: THREE.Mesh; material: THREE.MeshStandardMaterial; level: number }[] = [];
  for (let i = 0; i < LEVELS; i++) {
    const y = -height / 2 + (i / (LEVELS - 1)) * height, a = i * 0.55;
    const pa = new THREE.Vector3(Math.cos(a) * fit.radius, y, Math.sin(a) * fit.radius), pb = new THREE.Vector3(Math.cos(a + Math.PI) * fit.radius, y, Math.sin(a + Math.PI) * fit.radius);
    add(helix, bead, strandA, pa.x, pa.y, pa.z);
    add(helix, bead, strandB, pb.x, pb.y, pb.z);
    const material = pairs[i % 4].clone();
    const mesh = add(helix, rung, material, 0, y, 0);
    mesh.scale.y = fit.radius * 2 * 0.86;
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pb.clone().sub(pa).normalize());
    rungs.push({ mesh, material, level: i });
    if (i < LEVELS - 1) {
      const b = (i + 1) * 0.55, ny = -height / 2 + ((i + 1) / (LEVELS - 1)) * height;
      add(helix, tubeOf([[pa.x, pa.y, pa.z], [Math.cos(a + 0.27) * fit.radius, (y + ny) / 2, Math.sin(a + 0.27) * fit.radius], [Math.cos(b) * fit.radius, ny, Math.sin(b) * fit.radius]], 0.008, 6), strandA);
      add(helix, tubeOf([[pb.x, pb.y, pb.z], [Math.cos(a + 0.27 + Math.PI) * fit.radius, (y + ny) / 2, Math.sin(a + 0.27 + Math.PI) * fit.radius], [Math.cos(b + Math.PI) * fit.radius, ny, Math.sin(b + Math.PI) * fit.radius]], 0.008, 6), strandB);
    }
  }
  const MOTES = 18, motes = starSprites(MOTES, { twinkle: 0.6, billboard: true });
  group.add(motes.mesh);
  const random = seeded(41);
  const places = Array.from({ length: MOTES }, () => ({ a: random() * TAU, r: 0.3 + random() * 0.35, y: (random() - 0.5) * height, speed: 0.1 + random() * 0.2 }));
  const tick: Ticker = (t) => {
    clock.value = t;
    helix.rotation.y = t * 0.45;
    const pulse = ((t * 0.35) % 1.3) - 0.15;
    rungs.forEach(({ material, level }) => { const near = Math.max(0, 1 - Math.abs(level / (LEVELS - 1) - pulse) * 8); material.emissiveIntensity = 0.45 + near * 1.6; });
    places.forEach((p, i) => {
      const a = p.a + t * p.speed;
      motes.place(i, Math.cos(a) * p.r * (fit.radius / 0.3), helix.position.y + p.y + Math.sin(t + i) * 0.03, Math.sin(a) * p.r * (fit.radius / 0.3), 0.025);
      motes.paint(i, i % 2 ? "#9fe4ff" : "#ffffff", 0.5 + 0.3 * Math.sin(t * 2 + i));
    });
    motes.material.uniforms.time.value = t;
    motes.commit();
  };
  tick(3, 0);
  return { group, tick };
}

// ---------- Newton's Apple (Perfect Attendance) ----------

/** A shiny red apple, with its stem, a leaf, and (for the end) a bite. */
function apple(size = 1) {
  const group = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: "#d42a2a", emissive: "#4a0808", emissiveIntensity: 0.35, roughness: 0.32, metalness: 0.05 });
  const body = add(group, lathe(Array.from({ length: 17 }, (_, i) => { const t = i / 16, a = t * Math.PI; return [Math.sin(a) * (0.12 + 0.02 * Math.sin(a)) * (1 - 0.15 * Math.pow(Math.cos(a), 8)), -Math.cos(a) * 0.11 - 0.012 * Math.sin(a * 2)]; }), 32), red);
  body.userData.keepColor = true;
  add(group, tubeOf([[0, 0.09, 0], [0.008, 0.13, 0], [0.02, 0.16, 0]], 0.007, 8), matte("#5a3a1a")).userData.keepColor = true;
  const leaf = add(group, new THREE.SphereGeometry(1, 10, 6), new THREE.MeshStandardMaterial({ color: "#4caf50", roughness: 0.5 }), 0.05, 0.14, 0);
  leaf.scale.set(0.045, 0.006, 0.02);
  leaf.rotation.z = 0.5;
  leaf.userData.keepColor = true;
  const bite = new THREE.Group();
  bite.visible = false;
  group.add(bite);
  const flesh = new THREE.MeshStandardMaterial({ color: "#fff3d6", roughness: 0.8 });
  const chunk = add(bite, new THREE.CircleGeometry(0.07, 20), flesh, -0.04, 0.01, 0.115);
  chunk.rotation.y = -0.35;
  add(bite, new THREE.TorusGeometry(0.07, 0.008, 6, 20), new THREE.MeshStandardMaterial({ color: "#b81f1f" }), -0.04, 0.01, 0.112).rotation.y = -0.35;
  chunk.userData.keepColor = true;
  group.scale.setScalar(size);
  return { group, bite };
}

/** A gold five-pointed star, for seeing stars. */
function goldStar() {
  const shape = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.02 : 0.045; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); }));
  return new THREE.ExtrudeGeometry(shape, { depth: 0.01, bevelEnabled: false });
}

/**
 * Newton's Apple: a shiny red apple to hold. Its animation (see `performItem`) is Newton's
 * moment: an apple tree grows behind Lemma, Lemma nods off under it, an apple falls on its
 * head, it sees stars, a light bulb pops on over its head, equations swirl round it, apples
 * go into orbit round it like planets, and it takes a bite.
 */
export function newtonsApple(prop: THREE.Object3D, root: THREE.Object3D) {
  const held = apple(1.1);
  held.group.position.y = 0.02;
  prop.add(held.group);
  // The tree, behind Lemma to the left, its branch reaching over.
  const tree = new THREE.Group();
  tree.position.set(-0.95, -1.22, -0.6);
  tree.scale.setScalar(0.001);
  tree.visible = false;
  root.add(tree);
  const bark = new THREE.MeshStandardMaterial({ color: "#6b4a2b", roughness: 0.9 });
  add(tree, new THREE.CylinderGeometry(0.06, 0.11, 2.2, 10).translate(0, 1.1, 0), bark);
  add(tree, tubeOf([[0, 1.95, 0], [0.35, 2.3, 0.1], [0.8, 2.5, 0.35]], 0.04, 16), bark);
  const leaves = [new THREE.MeshStandardMaterial({ color: "#3f9a45", roughness: 0.7 }), new THREE.MeshStandardMaterial({ color: "#58b85a", roughness: 0.7 })];
  const random = seeded(13);
  const canopy = new THREE.Group();
  canopy.position.set(0.6, 2.55, 0.3);
  tree.add(canopy);
  for (let i = 0; i < 16; i++) add(canopy, new THREE.SphereGeometry(0.16 + random() * 0.1, 12, 10), leaves[i % 2], (random() - 0.5) * 0.9, (random() - 0.3) * 0.4, (random() - 0.5) * 0.5);
  const hanging = Array.from({ length: 4 }, (_, i) => {
    const a = apple(0.6);
    a.group.position.set(-0.3 + i * 0.22, -0.18 + (i % 2) * 0.08, 0.28);
    canopy.add(a.group);
    return a.group;
  });
  // The one that falls, the stars, the light bulb, the equations, and the orbiting apples.
  const falling = apple(0.7);
  falling.group.visible = false;
  root.add(falling.group);
  const starGeometry = goldStar(), gold = new THREE.MeshStandardMaterial({ color: "#ffd24a", emissive: "#ffb21a", emissiveIntensity: 0.9, roughness: 0.3 });
  const stars = Array.from({ length: 5 }, () => { const s = add(root, starGeometry, gold); s.visible = false; return s; });
  const bulb = new THREE.Group();
  bulb.visible = false;
  root.add(bulb);
  const glass = new THREE.MeshPhysicalMaterial({ color: "#fffbe8", transparent: true, opacity: 0.45, roughness: 0.05, emissive: "#ffd36a", emissiveIntensity: 1.5, depthWrite: false });
  add(bulb, new THREE.SphereGeometry(0.13, 20, 16), glass, 0, 0.1, 0);
  add(bulb, new THREE.CylinderGeometry(0.055, 0.05, 0.08, 14), metal("#d9a94e", "#6a4a14", 0.35), 0, -0.02, 0);
  const beam = glowDisc("#ffe08a", 1.1, 1.2);
  beam.mesh.position.set(0, 0.1, 0.05);
  bulb.add(beam.mesh);
  const cards = formulaCards(root, 10);
  const orbiters = Array.from({ length: 3 }, (_, i) => {
    const a = apple(0.95 - i * 0.12);
    a.group.visible = false;
    root.add(a.group);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.006, 4, 96), additive("#ffe8b0", 0));
    ring.visible = false;
    root.add(ring);
    return { group: a.group, ring, radius: 1.0 + i * 0.24, tilt: 0.95 + i * 0.15, speed: 2.4 - i * 0.5, phase: i * 2.1 };
  });
  const crumbs = starSprites(8, { twinkle: 0, billboard: true });
  crumbs.mesh.visible = false;
  root.add(crumbs.mesh);
  return { held, tree, hanging, falling, stars, bulb, beam, glass, cards, orbiters, crumbs };
}

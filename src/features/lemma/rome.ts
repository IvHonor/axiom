// Rome Wasn't Built in a Day: the Project Board's rewards, all from ancient Rome,
// up to the Eagle Standard, whose eagle takes flight and catches Jupiter's lightning.
// Everything is local geometry, canvas and shaders, nothing downloaded.
import * as THREE from "three";
import type { Shell } from "./look";
import { add, lathe, matte, metal, tubeOf, type Point, type Ticker } from "./greatLibrary";
import { seeded, starSprites, TOWARD_CAMERA } from "./cosmos";
import { windRound, type OnBody } from "./wrap";

const TAU = Math.PI * 2;
const PASS_UV = "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const canvasTexture = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

/** A soft round glow (with rays, if asked) on a plane facing the camera. */
function glowDisc(color: string, size: number, rays = 0) {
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

/** How a collar runs round each body: how low it crosses the front (under the face), and how high behind. */
const NECK_FIT: Record<Shell, { front: number; back: number }> = {
  orb: { front: -0.56, back: -0.2 },
  prism: { front: -0.58, back: -0.26 },
  pyramid: { front: -0.76, back: -0.52 },
  drop: { front: -0.5, back: -0.16 },
};
/** A loop all the way round the body, lowest at the front, starting and ending behind. */
const collarLoop = (shell: THREE.BufferGeometry, shape: Shell, lift: number, drop = 0) => {
  const fit = NECK_FIT[shape];
  return windRound(shell, (a) => fit.front - drop + (fit.back - fit.front) * (1 - Math.cos(a)) / 2, -Math.PI, Math.PI, lift, 180);
};
/** Along a loop: point, the way the surface faces, and the way it runs. */
const frames = (loop: OnBody[]) => loop.map((p, i) => {
  const tangent = loop[(i + 1) % loop.length].point.clone().sub(loop[(i - 1 + loop.length) % loop.length].point).normalize();
  const up = new THREE.Vector3().crossVectors(p.normal, tangent).normalize();
  if (up.y < 0) { up.negate(); tangent.negate(); }
  return { point: p.point, normal: p.normal, tangent, up };
});

// ---------- Gladiator's Mask (Templated) ----------

/** The mask's outline, in its own units (x across, y up), as a filled shape with the eye openings cut out. */
const MASK = {
  outline: [[0, 0.34], [0.2, 0.3], [0.36, 0.24], [0.45, 0.13], [0.47, -0.02], [0.41, -0.13], [0.35, -0.2], [0.33, -0.46], [0.2, -0.48], [0.19, -0.22], [0.09, -0.15], [0, -0.13]] as [number, number][],
  eye: [[0.06, 0.12], [0.2, 0.135], [0.37, 0.115], [0.39, 0.06], [0.33, -0.02], [0.2, -0.05], [0.09, -0.02], [0.055, 0.04]] as [number, number][],
  box: { x0: -0.5, x1: 0.5, y0: -0.5, y1: 0.36 },
};

/** Where the steel is (white) and isn't (black), drawn once for the mask's alpha. */
function maskCutout() {
  const W = 512, H = Math.round(W * (MASK.box.y1 - MASK.box.y0) / (MASK.box.x1 - MASK.box.x0));
  const to = ([x, y]: [number, number]): [number, number] => [((x - MASK.box.x0) / (MASK.box.x1 - MASK.box.x0)) * W, ((MASK.box.y1 - y) / (MASK.box.y1 - MASK.box.y0)) * H];
  const texture = canvasTexture(W, H, (ctx) => {
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    const trace = (points: [number, number][], mirror: boolean) => points.forEach((p, i) => { const [x, y] = to(mirror ? [-p[0], p[1]] : p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.fillStyle = "#fff";
    ctx.beginPath(); trace(MASK.outline, false); trace([...MASK.outline].reverse(), true); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#000";
    for (const mirror of [false, true]) { ctx.beginPath(); trace(MASK.eye, mirror); ctx.closePath(); ctx.fill(); }
  });
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

/**
 * A gladiator's face mask of polished steel, sculpted rather than flat: a pointed forehead,
 * heavy brows dipping to a crease between the eyes, slanted eye openings, cheekbones, a
 * nose standing proud down the middle, and two long bars running down the cheeks past the
 * mouth. Riveted straps at the temples; light slides across the steel now and then.
 * `steel` takes the facewear colour.
 */
export function gladiatorMask(face: THREE.Object3D) {
  const { x0, x1, y0, y1 } = MASK.box, FRONT = 0.035;
  const geometry = new THREE.PlaneGeometry(x1 - x0, y1 - y0, 90, 80);
  geometry.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  const gauss = (v: number, w: number) => Math.exp(-(v / w) * (v / w));
  // The shape of the steel, in front of the face: curved round it, with the features raised.
  const relief = (x: number, y: number) => {
    const ax = Math.abs(x);
    const curve = -0.95 * x * x;
    const browLine = 0.165 + 0.06 * Math.min(1, ax / 0.2) - 0.05 * Math.max(0, (ax - 0.25) / 0.2);
    const brow = 0.05 * gauss(y - browLine, 0.045) * (0.4 + 0.6 * Math.min(1, ax / 0.08)) * (1 - Math.max(0, (ax - 0.4) / 0.1));
    const crease = -0.02 * gauss(x, 0.02) * gauss(y - 0.2, 0.07);
    const forehead = 0.025 * gauss(x, 0.12) * gauss(y - 0.28, 0.06);
    const nose = 0.085 * gauss(x, 0.03 + Math.max(0, 0.09 - y) * 0.12) * (y < 0.14 && y > -0.16 ? Math.min(1, (0.14 - y) / 0.12) * Math.min(1, (y + 0.16) / 0.03) : 0);
    const cheek = 0.03 * gauss(ax - 0.29, 0.08) * gauss(y + 0.1, 0.07);
    const bar = 0.022 * gauss(ax - 0.26, 0.045) * (y < -0.18 ? 1 : gauss(y + 0.18, 0.05));
    return FRONT + curve + brow + crease + forehead + nose + cheek + bar;
  };
  const pos = geometry.getAttribute("position");
  for (let i = 0; i < pos.count; i++) pos.setZ(i, relief(pos.getX(i), pos.getY(i)));
  geometry.computeVertexNormals();
  const cutout = maskCutout();
  const steel = new THREE.MeshStandardMaterial({ color: "#d4d9de", emissive: "#20242a", emissiveIntensity: 0.12, metalness: 0.6, roughness: 0.24, alphaMap: cutout, alphaTest: 0.5, side: THREE.DoubleSide });
  add(face, geometry, steel);
  // A second skin just behind, so the steel has some thickness at its edges.
  const back = add(face, geometry, steel, 0, 0, -0.012);
  back.scale.set(1.004, 1.004, 1);
  // Nostrils, rivets and the straps.
  const dark = new THREE.MeshBasicMaterial({ color: "#121418" });
  for (const side of [-1, 1]) add(face, new THREE.SphereGeometry(0.009, 6, 4), dark, side * 0.018, -0.135, relief(side * 0.018, -0.135) + 0.004).userData.keepColor = true;
  const leather = matte("#2a1d14", 0.8), rivet = metal("#b7bcc2", "#2a2e33", 0.2);
  for (const side of [-1, 1]) {
    for (const y of [0.1, -0.06]) add(face, new THREE.SphereGeometry(0.014, 10, 8), rivet, side * 0.44, y, relief(side * 0.44, y) + 0.008).userData.keepColor = true;
    add(face, tubeOf([[side * 0.46, 0.02, relief(side * 0.46, 0.02) - 0.01], [side * 0.53, 0.04, -0.12], [side * 0.56, 0.03, -0.24]], 0.018, 12), leather).userData.keepColor = true;
  }
  // A gleam sliding across the steel.
  const shine = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, cut: { value: cutout } },
    vertexShader: "varying vec3 vP; varying vec2 vUv; void main() { vP = position; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time; uniform sampler2D cut; varying vec3 vP; varying vec2 vUv;
      void main() { if (texture2D(cut, vUv).r < 0.5) discard;
        float sweep = fract(time * 0.12) * 2.4 - 1.2;
        float a = exp(-pow((vP.x + vP.y * 0.6 - sweep) * 9.0, 2.0)) * 0.4;
        gl_FragColor = vec4(1.0, 1.0, 1.0, a); }`,
  });
  const gleam = add(face, geometry, shine, 0, 0, 0.003);
  gleam.userData.keepColor = true;
  return { steel, tickers: [(time: number) => { shine.uniforms.time.value = time; }] as Ticker[] };
}

// ---------- Laurel Wreath (Well Labelled) ----------

/**
 * A victor's wreath of gold laurel: two branches from the back, their leaves pointing
 * forward to meet over the brow, tied behind with ribbons that stream. The leaves stir,
 * and a glint runs round them. `plate` takes the headwear colour.
 */
export function laurelWreath(hat: THREE.Object3D, plate: THREE.Material): Ticker[] {
  const R = 0.56, Y = 0.02;
  const leaf = new THREE.SphereGeometry(1, 10, 6);
  const leaves: { mesh: THREE.Mesh; base: THREE.Euler; phase: number }[] = [];
  const point = (a: number, lift = 0) => new THREE.Vector3(Math.sin(a) * (R + lift), Y, Math.cos(a) * (R + lift));
  for (const side of [-1, 1]) {
    // Each branch runs from behind (angle π) round to just short of the front.
    const from = Math.PI, to = 0.16;
    const stem: Point[] = Array.from({ length: 17 }, (_, i) => { const p = point(side * (from + (to - from) * (i / 16))); return [p.x, p.y, p.z]; });
    add(hat, tubeOf(stem, 0.008, 40), plate);
    for (let i = 0; i < 15; i++) {
      for (const up of [-1, 1]) {
        const t = (i + 0.5) / 15, a = side * (from + (to - from) * t);
        const mesh = add(hat, leaf, plate);
        mesh.position.copy(point(a, 0.012)).add(new THREE.Vector3(0, up * 0.035, 0));
        // Pointing forward along the branch, tipped up or down, flat against the head.
        const base = new THREE.Euler(-up * 0.5 * side, a + (side > 0 ? -Math.PI / 2 : Math.PI / 2), Math.PI / 2, "YXZ");
        mesh.rotation.copy(base);
        const size = 0.7 + 0.3 * Math.sin(t * Math.PI);
        mesh.scale.set(0.018 * size, 0.006, 0.05 * size);
        leaves.push({ mesh, base, phase: i * 0.7 + (side > 0 ? 0 : 3) });
      }
    }
  }
  // The ribbons, tied behind.
  const silk = new THREE.MeshStandardMaterial({ color: "#a01d2a", roughness: 0.45, side: THREE.DoubleSide });
  const ribbons = [-1, 1].map((side) => {
    const geometry = new THREE.PlaneGeometry(0.05, 0.36, 1, 12);
    add(hat, geometry, silk, side * 0.04, Y, -R).userData.keepColor = true;
    return { geometry, side };
  });
  add(hat, new THREE.SphereGeometry(0.03, 10, 8), silk, 0, Y, -R - 0.01).userData.keepColor = true;
  const glint = starSprites(1, { twinkle: 0, billboard: true });
  glint.mesh.userData.keepColor = true;
  hat.add(glint.mesh);
  return [(time) => {
    leaves.forEach(({ mesh, base, phase }) => { mesh.rotation.set(base.x + Math.sin(time * 1.4 + phase) * 0.08, base.y, base.z); });
    for (const { geometry, side } of ribbons) {
      const p = geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const s = Math.floor(i / 2) / 12, edge = (i % 2) - 0.5, wave = Math.sin(time * 3 - s * 6 + side) * 0.04 * s;
        p.setXYZ(i, edge * 0.05 + side * s * 0.06, -s * 0.32, -s * 0.12 + wave);
      }
      p.needsUpdate = true;
    }
    const a = ((time * 0.5) % 2) * Math.PI - Math.PI, at = point(a, 0.04);
    glint.place(0, at.x, at.y + 0.02, at.z, 0.07 * Math.abs(Math.sin(time * 2.5)));
    glint.paint(0, "#fff4c8", 1.2);
    glint.commit();
  }];
}

// ---------- Phalerae Harness (Ticked Off) ----------

/** A medal's face, embossed: a lion, a Medusa, Jupiter's eagle or a wreath, lit from the top left. */
function medalTexture(kind: number, silver: boolean) {
  return canvasTexture(128, 128, (ctx) => {
    const light = silver ? ["#ffffff", "#c9ced6", "#6e7680"] : ["#fff1b0", "#e0b14a", "#8a5e18"];
    const g = ctx.createRadialGradient(48, 44, 6, 64, 64, 64);
    g.addColorStop(0, light[0]); g.addColorStop(0.65, light[1]); g.addColorStop(1, light[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    // Everything is drawn twice: a dark edge below-right, then a highlight above-left, so it looks raised.
    const raised = (draw: () => void) => {
      ctx.save(); ctx.translate(2.5, 2.5); ctx.fillStyle = ctx.strokeStyle = "rgba(60,40,10,0.55)"; draw(); ctx.restore();
      ctx.save(); ctx.fillStyle = ctx.strokeStyle = silver ? "rgba(255,255,255,0.75)" : "rgba(255,245,200,0.75)"; draw(); ctx.restore();
    };
    ctx.lineWidth = 5;
    raised(() => { ctx.beginPath(); ctx.arc(64, 64, 54, 0, TAU); ctx.stroke(); });
    ctx.lineWidth = 4;
    if (kind === 0) raised(() => {
      // A lion's head: mane, face and jaw.
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; ctx.beginPath(); ctx.moveTo(64 + Math.cos(a) * 22, 64 + Math.sin(a) * 22); ctx.lineTo(64 + Math.cos(a) * 36, 64 + Math.sin(a) * 36); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(64, 64, 18, 0, TAU); ctx.fill();
    });
    else if (kind === 1) raised(() => {
      // Medusa: a face ringed by snakes.
      ctx.beginPath(); ctx.arc(64, 64, 17, 0, TAU); ctx.fill();
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; ctx.beginPath(); ctx.moveTo(64 + Math.cos(a) * 20, 64 + Math.sin(a) * 20); ctx.quadraticCurveTo(64 + Math.cos(a + 0.4) * 30, 64 + Math.sin(a + 0.4) * 30, 64 + Math.cos(a) * 38, 64 + Math.sin(a) * 38); ctx.stroke(); }
    });
    else if (kind === 2) raised(() => {
      // Jupiter's eagle, wings spread.
      ctx.beginPath(); ctx.ellipse(64, 70, 9, 16, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(64, 50, 7, 0, TAU); ctx.fill();
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(64, 64); ctx.quadraticCurveTo(64 + s * 28, 38, 64 + s * 38, 50); ctx.quadraticCurveTo(64 + s * 24, 60, 64 + s * 10, 78); ctx.fill(); }
    });
    else raised(() => {
      // A victor's wreath.
      for (let i = 0; i < 16; i++) { const a = Math.PI * 0.6 + (i / 15) * Math.PI * 1.8; ctx.beginPath(); ctx.ellipse(64 + Math.cos(a) * 30, 64 + Math.sin(a) * 30, 8, 3.5, a + 0.8, 0, TAU); ctx.fill(); }
    });
  });
}

/**
 * Rome's medals for bravery, worn as soldiers wore them: a harness of leather straps right
 * round Lemma, two bands joined at the front, set with embossed medallions of gold and
 * silver (lions, Medusas, Jupiter's eagle, wreaths). The light catches them one after
 * another, and they sway and clink as Lemma moves. `strap` takes the neckwear colour.
 */
export function phalerae(neck: THREE.Object3D, strap: THREE.Material, shape: Shell, shell: THREE.BufferGeometry): Ticker[] {
  const offset = neck.position.clone();
  const upper = frames(collarLoop(shell, shape, 0.014)), lower = frames(collarLoop(shell, shape, 0.014, 0.2));
  const ribbon = (loop: ReturnType<typeof frames>) => {
    const points = loop.map(f => f.point.clone().sub(offset));
    add(neck, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 220, 0.016, 6, true), strap).scale.set(1, 0.55, 1);
    const rivet = new THREE.SphereGeometry(0.008, 6, 4), brass = metal("#e0b45a", "#6a4a14", 0.3);
    loop.forEach((f, i) => { if (i % 6 === 0) add(neck, rivet, brass, f.point.x - offset.x + f.normal.x * 0.01, f.point.y - offset.y + f.normal.y * 0.01, f.point.z - offset.z + f.normal.z * 0.01).userData.keepColor = true; });
  };
  ribbon(upper); ribbon(lower);
  // Short straps joining the bands, at the front and sides.
  const near = (loop: ReturnType<typeof frames>, angle: number) => loop.reduce((best, f) => (Math.abs(Math.atan2(f.point.x, f.point.z) - angle) < Math.abs(Math.atan2(best.point.x, best.point.z) - angle) ? f : best));
  for (const angle of [-0.55, 0.55, -1.5, 1.5]) {
    const a = near(upper, angle).point.clone().sub(offset), b = near(lower, angle).point.clone().sub(offset);
    add(neck, tubeOf([[a.x, a.y, a.z], [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2 + 0.01], [b.x, b.y, b.z]], 0.014, 8), strap);
  }
  // The medallions: a row on each band, gold and silver in turn, larger at the front.
  const gold = metal("#e8bf5a", "#7a5414", 0.35), silver = metal("#e4e8ee", "#3a4048", 0.25);
  const faces = [0, 1, 2, 3].flatMap(kind => [false, true].map(isSilver => new THREE.MeshStandardMaterial({ map: medalTexture(kind, isSilver), metalness: 0.5, roughness: 0.3, emissive: isSilver ? "#2a2e33" : "#4a3008", emissiveIntensity: 0.35 })));
  const medals: { swing: THREE.Group; glintAt: THREE.Object3D; phase: number }[] = [];
  [[upper, [-2.2, -1.3, -0.6, 0, 0.6, 1.3, 2.2, Math.PI], 0.068], [lower, [-1.0, -0.32, 0.32, 1.0], 0.06]].forEach(([loop, angles, size], row) => {
    (angles as number[]).forEach((angle, i) => {
      const f = near(loop as ReturnType<typeof frames>, angle);
      const hang = new THREE.Group();
      hang.matrixAutoUpdate = false;
      hang.matrix.makeBasis(f.tangent, f.up, f.normal).setPosition(f.point.clone().sub(offset).addScaledVector(f.normal, 0.018));
      neck.add(hang);
      const swing = new THREE.Group();
      hang.add(swing);
      const r = (size as number) * (Math.abs(angle) < 0.7 ? 1.15 : 1);
      const isSilver = (i + row) % 2 === 1, rim = isSilver ? silver : gold;
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.012, 32), [rim, faces[((i + row * 2) % 4) * 2 + (isSilver ? 1 : 0)], rim]);
      disc.rotation.x = Math.PI / 2;
      disc.position.y = -r * 0.55;
      disc.userData.keepColor = true;
      swing.add(disc);
      const edge = add(swing, new THREE.TorusGeometry(r, 0.008, 6, 32), rim, 0, -r * 0.55, 0.004);
      edge.userData.keepColor = true;
      const glintAt = new THREE.Object3D();
      glintAt.position.set(-r * 0.35, -r * 0.2, 0.012);
      swing.add(glintAt);
      medals.push({ swing, glintAt, phase: i * 0.9 + row * 2.3 });
    });
  });
  const glints = starSprites(medals.length, { twinkle: 0, billboard: true });
  glints.mesh.userData.keepColor = true;
  neck.add(glints.mesh);
  const at = new THREE.Vector3();
  return [(time) => {
    medals.forEach(({ swing, glintAt, phase }, i) => {
      // A small clinking sway, and the light passing from medal to medal.
      swing.rotation.z = Math.sin(time * 2.2 + phase) * 0.05 + Math.sin(time * 5.3 + phase * 2) * 0.015;
      swing.rotation.x = Math.sin(time * 1.6 + phase) * 0.04;
      const flash = Math.pow(Math.max(0, Math.cos(((time * 0.8 - i * 0.35) % (medals.length * 0.35)) * 4)), 30) * (((time * 0.8 - i * 0.35) % (medals.length * 0.35)) < 0.4 ? 1 : 0);
      glintAt.updateWorldMatrix(true, false);
      at.setFromMatrixPosition(glintAt.matrixWorld);
      neck.worldToLocal(at);
      glints.place(i, at.x, at.y, at.z + 0.01, 0.09 * flash);
      glints.paint(i, "#fff6d8", 1.5 * flash);
    });
    glints.commit();
  }];
}

// ---------- The General's Cloak (Broken Down) ----------

/** Wool cloth, with a gold border along its hem and edges. */
function cloakTexture() {
  return canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 256, 256);
    const random = seeded(3);
    for (let i = 0; i < 2400; i++) { ctx.fillStyle = `rgba(0,0,0,${random() * 0.06})`; ctx.fillRect(random() * 256, random() * 256, 2, 1); }
    // The gold border: the hem at the bottom, and both front edges.
    ctx.fillStyle = "#f0c45a";
    ctx.fillRect(0, 232, 256, 14); ctx.fillRect(0, 0, 10, 256); ctx.fillRect(246, 0, 10, 256);
    ctx.fillStyle = "#b8862a";
    for (let x = 4; x < 256; x += 16) { ctx.beginPath(); ctx.moveTo(x, 239); ctx.lineTo(x + 6, 234); ctx.lineTo(x + 12, 239); ctx.lineTo(x + 6, 244); ctx.fill(); }
  });
}

/** Where the cloak sits on each body: how high its top edge rides at the back and the sides, and how low the chain across the front dips. */
const CLOAK_FIT: Record<Shell, { back: number; side: number; dip: number }> = {
  orb: { back: 0.5, side: 0.0, dip: -0.52 },
  prism: { back: 0.5, side: 0.02, dip: -0.55 },
  pyramid: { back: 0.15, side: -0.3, dip: -0.78 },
  drop: { back: 0.5, side: 0.08, dip: -0.46 },
};

/**
 * A Roman general's cloak, the paludamentum: deep red wool with a gold hem, hung round the
 * back from shoulder to shoulder and falling past Lemma, rippling as if in a wind. At the
 * front it's held by a gold chain, with a great round brooch at the right shoulder set with
 * a garnet. `cloth` takes the neckwear colour.
 */
export function generalsCloak(neck: THREE.Object3D, cloth: THREE.Material, shape: Shell, shell: THREE.BufferGeometry): Ticker[] {
  const fit = CLOAK_FIT[shape], offset = neck.position.clone();
  if (cloth instanceof THREE.MeshStandardMaterial) { cloth.map = cloakTexture(); cloth.side = THREE.DoubleSide; cloth.needsUpdate = true; }
  // How far out the body reaches, round each angle at each height: the cloak hangs just clear of it.
  const probe = new THREE.Mesh(shell, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  probe.updateMatrixWorld();
  const ray = new THREE.Raycaster(), from = new THREE.Vector3(), inward = new THREE.Vector3();
  const reach = (a: number, y: number) => {
    ray.set(from.set(Math.sin(a) * 3, y, Math.cos(a) * 3), inward.set(-Math.sin(a), 0, -Math.cos(a)));
    const hit = ray.intersectObject(probe, false)[0];
    return hit ? 3 - hit.distance : 0;
  };
  const COLS = 40, ROWS = 18, START = 1.05, BOTTOM = -1.2;
  const topY = (a: number) => fit.side + (fit.back - fit.side) * Math.min(1, Math.max(0, (Math.abs(a) - START) / (Math.PI - START)) ** 0.6);
  // The resting shape: each column falls from its top, out over the widest part of the body below it.
  const rest: THREE.Vector3[][] = [];
  for (let i = 0; i <= COLS; i++) {
    const a = START + (i / COLS) * (TAU - 2 * START), top = topY(a > Math.PI ? a - TAU : a);
    let widest = 0;
    const column: THREE.Vector3[] = [];
    for (let j = 0; j <= ROWS; j++) {
      const v = j / ROWS, y = top + (BOTTOM - top) * v;
      widest = Math.max(widest, reach(a, y));
      // Gathered at the top, falling in deep folds that open out towards the hem.
      const folds = Math.sin(i * 1.4) * (0.012 + v * 0.05);
      const r = widest + 0.035 + v * v * 0.28 + folds;
      column.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r).sub(offset));
    }
    rest.push(column);
  }
  (probe.material as THREE.Material).dispose();
  const geometry = new THREE.PlaneGeometry(1, 1, COLS, ROWS);
  const mesh = add(neck, geometry, cloth);
  mesh.frustumCulled = false;
  const outward = new THREE.Vector3();
  const flow = (time: number) => {
    const p = geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) {
      const base = rest[i][j], v = j / ROWS, u = i / COLS;
      outward.set(base.x + offset.x, 0, base.z + offset.z).normalize();
      // Waves running down and across, growing towards the hem; the folds sway with them.
      // Billows running down and across, growing towards the hem, and the whole cloak lifting and settling in the wind.
      const gust = 0.6 + 0.4 * Math.sin(time * 0.45);
      const wave = (Math.sin(time * 2.4 - v * 6 + u * 11) * 0.05 + Math.sin(time * 1.5 + u * 19 - v * 3) * 0.025) * v * v * gust;
      const lift = (0.05 + 0.04 * Math.sin(time * 0.8 + u * 4)) * v * v * gust;
      const sway = Math.sin(time * 0.9 + u * 3) * 0.025 * v;
      p.setXYZ(j * (COLS + 1) + i, base.x + outward.x * (wave + lift) + sway, base.y + lift * 0.8 + Math.abs(wave) * 0.3, base.z + outward.z * (wave + lift));
    }
    p.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  flow(0);
  // The gold chain across the front, and the brooch.
  const gold = metal("#f0c45a", "#8a5e18", 0.4);
  const left = rest[COLS][0], right = rest[0][0];
  const chain = new THREE.CatmullRomCurve3([right, new THREE.Vector3(right.x * 0.5, fit.dip - offset.y + 0.06, 0.05), new THREE.Vector3(0, fit.dip - offset.y, 0.06), new THREE.Vector3(left.x * 0.5, fit.dip - offset.y + 0.06, 0.05), left]);
  for (let k = 0; k <= 40; k++) {
    const link = add(neck, new THREE.TorusGeometry(0.012, 0.004, 6, 12), gold);
    link.position.copy(chain.getPointAt(k / 40));
    link.rotation.y = k % 2 ? Math.PI / 2 : 0;
    link.userData.keepColor = true;
  }
  const brooch = new THREE.Group();
  brooch.position.copy(right).add(new THREE.Vector3(0, -0.02, 0.04));
  brooch.lookAt(brooch.position.clone().add(new THREE.Vector3(right.x, 0, right.z + offset.z).normalize().add(new THREE.Vector3(0, 0, 0.8))));
  neck.add(brooch);
  add(brooch, new THREE.CylinderGeometry(0.075, 0.075, 0.02, 32), gold).rotation.x = Math.PI / 2;
  add(brooch, new THREE.TorusGeometry(0.075, 0.01, 8, 36), gold, 0, 0, 0.012);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; add(brooch, new THREE.SphereGeometry(0.008, 6, 4), gold, Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0.014); }
  const garnet = new THREE.MeshStandardMaterial({ color: "#a3122a", emissive: "#ff2236", emissiveIntensity: 0.5, roughness: 0.15, metalness: 0.2 });
  add(brooch, new THREE.SphereGeometry(0.028, 16, 12), garnet, 0, 0, 0.02).scale.z = 0.6;
  brooch.traverse(o => { o.userData.keepColor = true; });
  return [(time) => {
    flow(time);
    garnet.emissiveIntensity = 0.4 + Math.pow(Math.max(0, Math.sin(time * 1.1)), 12) * 1.2;
  }];
}

// ---------- Centurion's Helm (Shipping Dock) ----------

/** Long red horsehair, for the crest. */
function crestTexture() {
  return canvasTexture(256, 128, (ctx) => {
    const random = seeded(9);
    ctx.fillStyle = "rgba(150,22,18,0.92)";
    ctx.fillRect(0, 40, 256, 88);
    for (let i = 0; i < 900; i++) {
      const x = random() * 256, len = 70 + random() * 58, r = 130 + Math.floor(random() * 100);
      ctx.strokeStyle = `rgba(${r},${Math.floor(r * 0.12)},${Math.floor(r * 0.1)},${0.6 + random() * 0.4})`;
      ctx.lineWidth = 0.8 + random() * 1.6;
      ctx.beginPath(); ctx.moveTo(x, 128); ctx.quadraticCurveTo(x + (random() - 0.5) * 8, 128 - len / 2, x + (random() - 0.5) * 14, 128 - len); ctx.stroke();
    }
  });
}

/** Where the cheek guards hang on each body, so they sit just outside it. */
const CHEEK_GUARDS: Record<Shell, { radius: number; flare: number } | null> = {
  orb: { radius: 0.6, flare: 0.42 }, prism: null, pyramid: null, drop: { radius: 0.6, flare: 0.3 },
};

/**
 * A centurion's helmet: a polished steel bowl with embossed brows, a ribbed brass band
 * and rosettes, a flared guard at the neck and brass-edged cheek guards; and across the
 * top, on its steel holder, the centurion's red horsehair crest, fanned from side to side
 * and stirring. `plate` (the steel) takes the headwear colour.
 */
export function centurionHelm(hat: THREE.Object3D, plate: THREE.Material, shape: Shell): Ticker[] {
  const brass = metal("#e0b45a", "#6a4a14", 0.35);
  const profile = [[0.6, 0.0], [0.605, 0.09], [0.57, 0.27], [0.47, 0.43], [0.3, 0.54], [0, 0.575]];
  add(hat, lathe(profile, 56), plate);
  const dome = new THREE.SplineCurve(profile.map(([x, y]) => new THREE.Vector2(x, y)));
  const on = (a: number, u: number, lift: number): Point => { const p = dome.getPoint(u); return [Math.sin(a) * (p.x + lift), p.y + lift * 0.6, Math.cos(a) * (p.x + lift)]; };
  // The embossed brows on the front of the bowl.
  for (const side of [-1, 1]) add(hat, tubeOf([0.04, 0.2, 0.42, 0.62].map((t, i) => on(side * (0.08 + t * 0.9), 0.36 + Math.sin(t * Math.PI) * 0.14 - i * 0.01, 0.008)), 0.022, 30), plate);
  // The ribbed brass band, and its rosettes.
  for (const y of [0.06, 0.09, 0.12]) add(hat, new THREE.TorusGeometry(0.612, 0.011, 6, 80), brass, 0, y, 0).rotation.x = Math.PI / 2;
  const rosette = (parent: THREE.Object3D, x: number, y: number, z: number, faceTo: THREE.Vector3, size = 1) => {
    const r = new THREE.Group();
    r.position.set(x, y, z);
    r.lookAt(faceTo);
    r.scale.setScalar(size);
    parent.add(r);
    add(r, new THREE.CylinderGeometry(0.03, 0.03, 0.008, 16), brass).rotation.x = Math.PI / 2;
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; add(r, new THREE.SphereGeometry(0.007, 6, 4), brass, Math.cos(a) * 0.02, Math.sin(a) * 0.02, 0.006); }
    add(r, new THREE.SphereGeometry(0.009, 8, 6), brass, 0, 0, 0.008);
  };
  for (const a of [1.15, -1.15, 1.45, -1.45]) { const p = on(a, 0.18, 0.012); rosette(hat, p[0], p[1], p[2], new THREE.Vector3(p[0] * 3, p[1], p[2] * 3)); }
  // The flared guard over the nape.
  add(hat, lathe([[0.6, 0.02], [0.66, -0.04], [0.76, -0.1], [0.78, -0.09]], 32, Math.PI * 0.65, Math.PI * 0.7), plate);
  // Cheek guards, where the body leaves room.
  const cheek = CHEEK_GUARDS[shape];
  if (cheek) for (const side of [-1, 1]) {
    const guard = new THREE.Group();
    const a = side * 1.25;
    guard.position.set(Math.sin(a) * cheek.radius, 0.04, Math.cos(a) * cheek.radius);
    guard.rotation.set(0, a, 0, "YXZ");
    guard.rotateX(-cheek.flare);
    hat.add(guard);
    const outline = new THREE.Shape();
    outline.moveTo(-0.11, 0); outline.lineTo(0.1, 0); outline.bezierCurveTo(0.12, -0.12, 0.04, -0.14, 0.08, -0.24); outline.bezierCurveTo(0.1, -0.3, 0.02, -0.34, -0.04, -0.32);
    outline.bezierCurveTo(-0.08, -0.22, -0.02, -0.14, -0.11, -0.06); outline.closePath();
    add(guard, new THREE.ExtrudeGeometry(outline, { depth: 0.012, bevelEnabled: false, curveSegments: 12 }), plate);
    add(guard, tubeOf(outline.getPoints(30).map(p => [p.x, p.y, 0.014] as Point), 0.008, 80, true), brass);
    rosette(guard, 0.0, -0.1, 0.02, new THREE.Vector3(0, -0.1, 1), 0.7);
    rosette(guard, 0.01, -0.25, 0.02, new THREE.Vector3(0.01, -0.25, 1), 0.7);
  }
  // The crest holder, an arch of steel from side to side, and the crest fanned along it.
  const ARC = 0.42, BASE = 0.5;
  const band = new THREE.Shape();
  band.absarc(0, 0, ARC + 0.03, 0, Math.PI, false);
  band.absarc(0, 0, ARC - 0.03, Math.PI, 0, true);
  const holder = add(hat, new THREE.ExtrudeGeometry(band, { depth: 0.03, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 1, curveSegments: 32 }), plate, 0, BASE, -0.015);
  for (let k = 1; k < 6; k++) { const a = (k / 6) * Math.PI; add(hat, new THREE.SphereGeometry(0.008, 6, 4), plate, Math.cos(a) * ARC, BASE + Math.sin(a) * ARC, 0.02); }
  holder.userData.crestHolder = true;
  add(hat, new THREE.BoxGeometry(0.02, 0.12, 0.02), brass, 0, 0.56, 0);
  const SEG = 40, ROWS = 6;
  const hair = new THREE.MeshStandardMaterial({ map: crestTexture(), transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, roughness: 0.55, color: "#ffffff", emissive: "#5a0808", emissiveIntensity: 0.45 });
  // Two layers, one just behind the other, so the crest has some depth.
  const layers = [0.022, -0.022].map((z, n) => {
    const plume = new THREE.PlaneGeometry(1, 1, SEG, ROWS);
    const crest = add(hat, plume, hair, 0, BASE, z);
    crest.userData.keepColor = true;
    return { plume, phase: n * 1.3, reach: n ? 0.92 : 1 };
  });
  const fan = (time: number) => layers.forEach(({ plume, phase, reach }) => {
    const p = plume.getAttribute("position") as THREE.BufferAttribute;
    for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= SEG; i++) {
      // Each column of hair grows outward from the holder; the plane's bottom row is its root.
      const t = i / SEG, a = Math.PI * (1 - t), out = 1 - j / ROWS;
      const length = 0.36 * reach * (0.7 + 0.3 * Math.sin(t * Math.PI)), r = ARC + 0.02 + out * length;
      const stir = Math.sin(time * 1.7 + t * 6 + phase) * 0.018 * out;
      p.setXYZ(j * (SEG + 1) + i, Math.cos(a) * r + stir, Math.sin(a) * r, stir * 1.5 + Math.sin(t * 9 + time + phase) * 0.006);
    }
    p.needsUpdate = true;
    plume.computeVertexNormals();
  });
  fan(0);
  return [fan];
}

// ---------- Triumph (On the Dot) ----------

/** A Roman triumph: rose petals and flecks of gold drifting down round Lemma, turning as they fall. */
export function triumphGlow(group: THREE.Object3D) {
  const petal = new THREE.Shape();
  petal.moveTo(0, -0.055); petal.bezierCurveTo(0.055, -0.035, 0.055, 0.045, 0, 0.058); petal.bezierCurveTo(-0.055, 0.045, -0.055, -0.035, 0, -0.055);
  const petalGeometry = new THREE.ShapeGeometry(petal, 8);
  const reds = ["#c8102e", "#e0405a", "#a50d24", "#f06a80"].map(color => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, roughness: 0.6, side: THREE.DoubleSide }));
  const gold = new THREE.MeshStandardMaterial({ color: "#f2c45a", emissive: "#a8741c", emissiveIntensity: 0.6, metalness: 0.7, roughness: 0.25, side: THREE.DoubleSide });
  const fleck = new THREE.PlaneGeometry(0.04, 0.04);
  const random = seeded(19);
  const falling = Array.from({ length: 42 }, (_, i) => {
    const mesh = new THREE.Mesh(i % 3 === 2 ? fleck : petalGeometry, i % 3 === 2 ? gold : reds[i % 4]);
    mesh.scale.setScalar(0);
    group.add(mesh);
    return { mesh, x: (random() - 0.5) * 2.6, z: (random() - 0.5) * 1.4 + 0.1, speed: 0.12 + random() * 0.1, offset: random(), spin: 1 + random() * 2 };
  });
  return (time: number) => {
    for (const { mesh, x, z, speed, offset, spin } of falling) {
      const u = (time * speed + offset) % 1;
      mesh.position.set(x + Math.sin(time * 1.3 + offset * 9) * 0.12, 1.4 - u * 2.7, z + Math.cos(time * 1.1 + offset * 7) * 0.08);
      mesh.rotation.set(time * spin + offset * 6, time * spin * 0.7, Math.sin(time * 2 + offset * 5) * 0.8);
      mesh.scale.setScalar(Math.min(1, Math.sin(u * Math.PI) * 3));
    }
  };
}

// ---------- Jupiter's Thunderbolt (Big Rocks) ----------

/** Jupiter's thunderbolt, the fulmen: a gold spindle with forked bolts at each end and little wings. */
function fulmen(gold: THREE.Material) {
  const bolt = new THREE.Group();
  add(bolt, new THREE.CylinderGeometry(0.035, 0.035, 0.16, 12), gold).rotation.z = Math.PI / 2;
  add(bolt, new THREE.SphereGeometry(0.05, 14, 10), gold).scale.set(1.3, 0.8, 0.8);
  for (const end of [-1, 1]) {
    add(bolt, new THREE.ConeGeometry(0.04, 0.08, 10), gold, end * 0.11, 0, 0).rotation.z = -end * Math.PI / 2;
    for (const [dy, dz] of [[0.05, 0], [-0.05, 0], [0, 0.05]]) {
      const zig: Point[] = [[end * 0.1, 0, 0], [end * 0.16, dy * 0.6 + 0.02, dz * 0.6], [end * 0.2, dy * 0.4 - 0.02, dz * 0.4], [end * 0.27, dy, dz]];
      add(bolt, tubeOf(zig, 0.009, 12), gold);
      add(bolt, new THREE.ConeGeometry(0.014, 0.04, 6), gold, end * 0.285, dy * 1.05, dz * 1.05).rotation.z = -end * Math.PI / 2;
    }
  }
  const wing = new THREE.Shape();
  wing.moveTo(0, 0); wing.quadraticCurveTo(0.03, 0.06, 0.08, 0.09); wing.lineTo(0.07, 0.06); wing.lineTo(0.09, 0.06); wing.lineTo(0.06, 0.02); wing.closePath();
  const wingGeometry = new THREE.ExtrudeGeometry(wing, { depth: 0.006, bevelEnabled: false });
  for (const side of [-1, 1]) { const w = add(bolt, wingGeometry, gold, side * 0.02, 0.03, 0); w.scale.x = side; }
  return bolt;
}

/**
 * Jupiter's thunderbolt, as a globe: the god's gold thunderbolt hanging in the middle of a
 * glass sphere of stormy dark, crackling, with forks of lightning arcing from it to the
 * glass and crawling round it, like a plasma globe, sparks where they touch. Now and then
 * a great strike lights the whole globe.
 */
export function thunderboltInterior(body: THREE.Object3D, shell: THREE.BufferGeometry) {
  const group = new THREE.Group();
  body.add(group);
  const box = new THREE.Box3().setFromBufferAttribute(shell.getAttribute("position") as THREE.BufferAttribute);
  // Up above the face, but only as high as there's room: the bolt must fit inside the glass.
  const probe = new THREE.Mesh(shell, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  probe.updateMatrixWorld();
  const ray = new THREE.Raycaster();
  const roomAt = (y: number) => {
    ray.set(new THREE.Vector3(0, y, -0.1), new THREE.Vector3(1, 0, 0));
    const hit = ray.intersectObject(probe, false)[0];
    return hit ? hit.distance : 0;
  };
  const height = box.max.y - box.min.y;
  let y = (box.max.y + box.min.y) / 2 + height * 0.27;
  // The bolt reaches about 0.3 to each side at full size; move it down until it fits at 80% of the room.
  while (y > box.min.y + height * 0.5 && roomAt(y) * 0.8 < 0.3 * 0.7) y -= 0.02;
  const centre = new THREE.Vector3(0, y, -0.1);
  const clock = { value: 0 }, flash = { value: 0 };
  const sky = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { time: clock, flash },
    vertexShader: "varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time; uniform float flash; varying vec3 vP;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * n2(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
      void main() { vec2 q = vec2(vP.x * 1.6 + vP.z * 0.9 + time * 0.05, vP.y * 1.8 - time * 0.03);
        float cloud = fbm(q * 1.4);
        vec3 c = mix(vec3(0.03, 0.02, 0.09), vec3(0.16, 0.1, 0.3), cloud);
        c += vec3(0.55, 0.45, 1.0) * flash * (0.5 + cloud);
        gl_FragColor = vec4(c, 1.0); }`,
  });
  add(group, shell, sky).scale.setScalar(0.972);
  const gold = new THREE.MeshStandardMaterial({ color: "#f2c45a", emissive: "#ffb43a", emissiveIntensity: 0.8, metalness: 0.6, roughness: 0.25 });
  const bolt = fulmen(gold);
  bolt.position.copy(centre);
  bolt.scale.setScalar(Math.min(1.15, (roomAt(y) * 0.8) / 0.3, (box.max.y - y) * 0.8 / 0.12));
  group.add(bolt);
  const aura = glowDisc("#b9a6ff", 0.9);
  aura.mesh.position.copy(centre);
  group.add(aura.mesh);
  // The forks of lightning: rebuilt as they strike, their ends crawling round the glass.
  probe.scale.setScalar(0.95);
  probe.updateMatrixWorld();
  const core = new THREE.MeshBasicMaterial({ color: "#f4f0ff", transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  const haze = new THREE.MeshBasicMaterial({ color: "#9d86ff", transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const FORKS = 7;
  const random = seeded(71);
  const forks = Array.from({ length: FORKS }, (_, i) => {
    const line = new THREE.Mesh(new THREE.BufferGeometry(), core), glow = new THREE.Mesh(new THREE.BufferGeometry(), haze);
    group.add(line, glow);
    return { line, glow, heading: random() * TAU, tilt: (random() - 0.5) * 2.4, speed: 0.2 + random() * 0.35, next: 0, seed: i * 17 };
  });
  const touches = starSprites(FORKS, { twinkle: 0.4, billboard: true });
  group.add(touches.mesh);
  const toGlass = (heading: number, tilt: number) => {
    const dir = new THREE.Vector3(Math.cos(tilt) * Math.sin(heading), Math.sin(tilt), Math.cos(tilt) * Math.cos(heading)).normalize();
    ray.set(centre, dir);
    const hit = ray.intersectObject(probe, false)[0];
    return hit ? hit.point.clone() : centre.clone().addScaledVector(dir, 0.6);
  };
  const strike = (fork: typeof forks[number], end: THREE.Vector3, t: number, thick: number) => {
    const rnd = seeded(Math.floor(t * 40) + fork.seed);
    const points: THREE.Vector3[] = [];
    const STEPS = 12, start = centre.clone();
    const side = new THREE.Vector3().subVectors(end, start).cross(new THREE.Vector3(0, 1, 0.3)).normalize();
    const lift = new THREE.Vector3().subVectors(end, start).cross(side).normalize();
    const length = start.distanceTo(end);
    for (let k = 0; k <= STEPS; k++) {
      const u = k / STEPS, jag = Math.sin(u * Math.PI) * length * 0.12;
      points.push(start.clone().lerp(end, u).addScaledVector(side, (rnd() - 0.5) * jag).addScaledVector(lift, (rnd() - 0.5) * jag));
    }
    const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.1);
    fork.line.geometry.dispose(); fork.glow.geometry.dispose();
    fork.line.geometry = new THREE.TubeGeometry(curve, 36, 0.004 * thick, 4, false);
    fork.glow.geometry = new THREE.TubeGeometry(curve, 36, 0.016 * thick, 5, false);
  };
  let big = -1;
  const tick: Ticker = (t) => {
    clock.value = t;
    // A great strike every six seconds or so.
    const k = t % 6.3, surge = k < 0.35 ? Math.sin((k / 0.35) * Math.PI) : 0;
    flash.value = surge * 0.7;
    if (surge > 0 && big !== Math.floor(t / 6.3)) { big = Math.floor(t / 6.3); forks.forEach(f => { f.next = 0; }); }
    gold.emissiveIntensity = 0.75 + Math.sin(t * 9) * 0.1 + surge * 1.5;
    aura.material.uniforms.strength.value = 0.55 + Math.sin(t * 11) * 0.1 + surge * 0.8;
    forks.forEach((fork, i) => {
      const heading = fork.heading + t * fork.speed, tilt = fork.tilt + Math.sin(t * 0.7 + i) * 0.4;
      const end = toGlass(heading, tilt);
      if (t >= fork.next || t < fork.next - 1) {
        strike(fork, end, t, 1 + surge * 1.8);
        fork.next = t + 0.08 + seeded(Math.floor(t * 30) + i)() * 0.18;
      }
      const on = 0.75 + 0.25 * Math.sin(t * 37 + i * 5);
      core.opacity = 0.9; haze.opacity = 0.3 + surge * 0.4;
      fork.line.visible = fork.glow.visible = on > 0.55;
      touches.place(i, end.x, end.y, end.z, 0.07 + surge * 0.06);
      touches.paint(i, "#d9ccff", 1.2 * on);
    });
    touches.material.uniforms.time.value = t;
    touches.commit();
  };
  tick(3, 0);
  return { group, tick };
}

// ---------- The Eagle Standard (Shipped It) ----------

/** The banner under the eagle: red, fringed, lettered SPQR in gold. */
function bannerTexture() {
  return canvasTexture(128, 160, (ctx) => {
    ctx.fillStyle = "#a3161f"; ctx.fillRect(0, 0, 128, 160);
    ctx.strokeStyle = "#e8bf5a"; ctx.lineWidth = 6; ctx.strokeRect(8, 8, 112, 132);
    ctx.fillStyle = "#f2cf6a"; ctx.font = "bold 34px serif"; ctx.textAlign = "center";
    ctx.fillText("SPQR", 64, 92);
    for (let x = 4; x < 128; x += 8) ctx.fillRect(x, 146, 4, 14);
  });
}

/** A gold eagle, wings raised, gripping a thunderbolt. */
function goldEagle(gold: THREE.Material) {
  const eagle = new THREE.Group();
  const ball = new THREE.SphereGeometry(1, 16, 12);
  add(eagle, ball, gold, 0, 0.06, 0).scale.set(0.05, 0.075, 0.05);
  const head = new THREE.Group();
  head.position.set(0, 0.15, 0.015);
  eagle.add(head);
  add(head, ball, gold).scale.setScalar(0.034);
  const beak = add(head, new THREE.ConeGeometry(0.012, 0.04, 8), gold, 0, -0.005, 0.04);
  beak.rotation.x = Math.PI / 2 + 0.4;
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0); wingShape.quadraticCurveTo(0.06, 0.1, 0.12, 0.2); wingShape.lineTo(0.13, 0.14); wingShape.lineTo(0.15, 0.16); wingShape.lineTo(0.14, 0.09);
  wingShape.lineTo(0.16, 0.1); wingShape.lineTo(0.13, 0.03); wingShape.quadraticCurveTo(0.06, 0.0, 0, -0.02);
  const wingGeometry = new THREE.ExtrudeGeometry(wingShape, { depth: 0.01, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1, curveSegments: 8 });
  const wings = [-1, 1].map((side) => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.03, 0.08, -0.005);
    eagle.add(wing);
    const mesh = add(wing, wingGeometry, gold);
    mesh.scale.x = side;
    return wing;
  });
  const tail = add(eagle, new THREE.ConeGeometry(0.03, 0.07, 6), gold, 0, 0.0, -0.035);
  tail.rotation.x = -2.6;
  // The thunderbolt in its talons.
  const bolt = new THREE.Group();
  eagle.add(bolt);
  add(bolt, new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8), gold, 0, -0.03, 0).rotation.z = Math.PI / 2;
  for (const side of [-1, 1]) add(bolt, new THREE.ConeGeometry(0.012, 0.05, 6), gold, side * 0.09, -0.03, 0).rotation.z = -side * Math.PI / 2;
  return { eagle, head, wings, bolt };
}

/**
 * The Eagle Standard: a legion's golden eagle on its pole, over a red banner lettered
 * SPQR, with a laurel ring beneath. In its animation the eagle comes alive and flies
 * (see `performItem`): `flyer` is the eagle in flight, with its trail, the lightning it
 * catches and the flash.
 */
/** `hatTop`: how high whatever Lemma wears on its head reaches, so the thunderbolt lands on top of it; null without one. */
export function eagleStandard(prop: THREE.Object3D, root: THREE.Object3D, body: THREE.Object3D, shell: THREE.BufferGeometry, hatY: number, hatTop: number | null) {
  const gold = new THREE.MeshStandardMaterial({ color: "#f0c45a", emissive: "#a8741c", emissiveIntensity: 0.4, metalness: 0.7, roughness: 0.25 });
  const wood = matte("#5a3a20", 0.7);
  const standard = new THREE.Group();
  standard.position.y = -0.05;
  prop.add(standard);
  add(standard, new THREE.CylinderGeometry(0.018, 0.02, 1.5, 12), wood, 0, 0.1, 0);
  add(standard, new THREE.ConeGeometry(0.024, 0.08, 10), gold, 0, -0.69, 0).rotation.x = Math.PI;
  for (const y of [0.3, 0.42]) add(standard, new THREE.TorusGeometry(0.024, 0.008, 6, 16), gold, 0, y, 0).rotation.x = Math.PI / 2;
  add(standard, new THREE.CylinderGeometry(0.008, 0.008, 0.3, 8), gold, 0, 0.62, 0.02).rotation.z = Math.PI / 2;
  const bannerGeometry = new THREE.PlaneGeometry(0.26, 0.32, 6, 8);
  bannerGeometry.translate(0, -0.16, 0);
  const banner = add(standard, bannerGeometry, new THREE.MeshStandardMaterial({ map: bannerTexture(), roughness: 0.6, side: THREE.DoubleSide }), 0, 0.615, 0.03);
  banner.userData.keepColor = true;
  const wreath = add(standard, new THREE.TorusGeometry(0.06, 0.012, 8, 24), gold, 0, 0.72, 0.01);
  wreath.userData.keepColor = true;
  const perched = goldEagle(gold);
  perched.eagle.position.set(0, 0.86, 0);
  perched.eagle.scale.setScalar(1.15);
  standard.add(perched.eagle);
  /** How hard the banner is blowing: 1 at rest, more when the eagle comes home. */
  const wind = { value: 1 };
  const flutter = (time: number) => {
    const p = bannerGeometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const y = -p.getY(i); p.setZ(i, Math.sin(time * (2.2 + wind.value) + y * 9 + p.getX(i) * 6) * 0.012 * wind.value * (y / 0.32)); }
    p.needsUpdate = true;
  };

  // The eagle in flight, its trail, the lightning it catches, and the flash.
  const flyer = goldEagle(gold);
  flyer.eagle.visible = false;
  root.add(flyer.eagle);
  const trail = starSprites(28, { twinkle: 0, billboard: true });
  trail.mesh.visible = false;
  root.add(trail.mesh);
  const core = new THREE.MeshBasicMaterial({ color: "#fbf7ff", transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  const haze = new THREE.MeshBasicMaterial({ color: "#a98cff", transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false });
  const lightning = new THREE.Group();
  lightning.visible = false;
  root.add(lightning);
  const bolt = new THREE.Mesh(new THREE.BufferGeometry(), core), boltGlow = new THREE.Mesh(new THREE.BufferGeometry(), haze);
  lightning.add(bolt, boltGlow);
  /** Redraws the lightning from the sky down to `to`, jagged differently for each `seed`. */
  const strike = (to: THREE.Vector3, seed: number) => {
    const rnd = seeded(seed), from = new THREE.Vector3(to.x + 0.35, 2.6, to.z - 0.2);
    const points = Array.from({ length: 11 }, (_, k) => {
      const u = k / 10, jag = Math.sin(u * Math.PI) * 0.22;
      return from.clone().lerp(to, u).add(new THREE.Vector3((rnd() - 0.5) * jag, 0, (rnd() - 0.5) * jag * 0.5));
    });
    const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.1);
    bolt.geometry.dispose(); boltGlow.geometry.dispose();
    bolt.geometry = new THREE.TubeGeometry(curve, 40, 0.012, 5, false);
    boltGlow.geometry = new THREE.TubeGeometry(curve, 40, 0.045, 6, false);
  };
  const flash = glowDisc("#e9dcff", 1.6, 1);
  flash.mesh.visible = false;
  root.add(flash.mesh);
  const landing = glowDisc("#ffe6a0", 1.1, 1);
  landing.mesh.visible = false;
  root.add(landing.mesh);
  const zap = zapped(body, shell, hatTop === null ? hatY + 0.32 : hatTop + 0.18);
  // The thunderbolt the eagle carries home.
  const carry = zigzagBolt();
  carry.position.set(0, -0.06, 0.02);
  carry.rotation.set(0, 0, -1.2);
  carry.scale.setScalar(0.16);
  carry.visible = false;
  flyer.eagle.add(carry);
  flyer.bolt.visible = false;
  // The storm that gathers overhead.
  const stormMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { strength: { value: 0 }, flicker: { value: 0 }, time: { value: 0 } },
    vertexShader: "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float strength; uniform float flicker; uniform float time; varying vec2 vP;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n2(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
      void main() { float r = length(vP * vec2(0.85, 1.2)) / 1.6; if (r > 1.0) discard;
        float swirl = fbm(vP * 2.2 + vec2(time * 0.15, -time * 0.05) + fbm(vP * 1.3 - time * 0.1));
        vec3 c = mix(vec3(0.05, 0.05, 0.1), vec3(0.28, 0.27, 0.38), swirl);
        c += vec3(0.75, 0.7, 1.0) * flicker * smoothstep(0.45, 0.8, swirl);
        float fade = 1.0 - smoothstep(0.3, 1.0, r);
        gl_FragColor = vec4(c, strength * 0.92 * fade * fade); }`,
  });
  const storm = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.6), stormMaterial);
  storm.position.set(0, 1.05, -3.2);
  storm.renderOrder = -1;
  storm.visible = false;
  root.add(storm);
  return { standard, perched, flyer, carry, storm, stormMaterial, trail, lightning, strike, flash, landing, wreath, gold, wind, flutter, ...zap };
}

/** The classic zigzag thunderbolt, in glowing gold, point downward, with an electric halo. */
function zigzagBolt() {
  const shape = new THREE.Shape();
  const outline: [number, number][] = [[-0.05, 0.5], [0.2, 0.5], [0.07, 0.14], [0.22, 0.14], [-0.1, -0.5], [0.0, -0.04], [-0.14, -0.04]];
  shape.moveTo(...outline[0]);
  outline.slice(1).forEach(([x, y]) => shape.lineTo(x, y));
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 2 });
  geometry.translate(0, 0, -0.03);
  const bolt = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: "#ffd24a", emissive: "#ffb21a", emissiveIntensity: 1.1, metalness: 0.4, roughness: 0.3 });
  add(bolt, geometry, gold);
  const halo = add(bolt, geometry, new THREE.MeshBasicMaterial({ color: "#d9ccff", transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.set(1.18, 1.08, 1.6);
  return bolt;
}

/** Smoke, in soft grey puffs. */
function puffMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { opacity: { value: 0 }, shade: { value: 0.35 } },
    vertexShader: PASS_UV,
    fragmentShader: `uniform float opacity; uniform float shade; varying vec2 vUv;
      void main() { float r = length(vUv - 0.5) * 2.0; if (r > 1.0) discard;
        gl_FragColor = vec4(vec3(shade), pow(1.0 - r, 1.6) * opacity); }`,
  });
}

/**
 * Everything for Lemma being struck by lightning, cartoon style: an X-ray (its body gone
 * dark blue and a glowing skeleton showing through: a skull round its face, a spine, ribs
 * and a pelvis), a coat of soot that leaves only its eyes showing, smoke puffing out and
 * sparks crackling, flakes of soot shaken off afterwards, and the thunderbolt left stuck
 * smoking on top of its head.
 */
function zapped(body: THREE.Object3D, shell: THREE.BufferGeometry, boltY: number) {
  const box = new THREE.Box3().setFromBufferAttribute(shell.getAttribute("position") as THREE.BufferAttribute);
  const width = (box.max.x - box.min.x) / 2, bottom = box.min.y;
  // The X-ray: a dark blue skin over the body, and bones drawn through it.
  const xray = new THREE.Group();
  xray.visible = false;
  body.add(xray);
  const film = new THREE.MeshBasicMaterial({ color: "#0b2a5a", transparent: true, opacity: 0.92, depthWrite: false });
  const skin = add(xray, shell, film);
  skin.scale.setScalar(1.03);
  skin.renderOrder = 8;
  const bone = new THREE.MeshBasicMaterial({ color: "#e8f6ff", depthTest: false, transparent: true });
  const boneTube = (points: Point[], r: number) => { const m = add(xray, tubeOf(points, r, 24), bone); m.renderOrder = 9; return m; };
  const knob = (x: number, y: number, z: number, r: number) => { const m = add(xray, new THREE.SphereGeometry(r, 10, 8), bone, x, y, z); m.renderOrder = 9; return m; };
  // The skull: round the face, with its sockets and a jaw.
  const face = { y: (box.max.y + box.min.y) / 2 + 0.08, w: width * 0.62 };
  boneTube(Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * TAU; return [Math.cos(a) * face.w, face.y + Math.sin(a) * face.w * 0.85, 0.3] as Point; }), 0.02);
  for (const side of [-1, 1]) boneTube(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * TAU; return [side * face.w * 0.4 + Math.cos(a) * face.w * 0.22, face.y + 0.04 + Math.sin(a) * face.w * 0.26, 0.32] as Point; }), 0.014);
  for (let k = -2; k <= 2; k++) boneTube([[k * face.w * 0.14, face.y - face.w * 0.48, 0.32], [k * face.w * 0.14, face.y - face.w * 0.62, 0.32]], 0.01);
  // The spine, ribs and pelvis.
  const top = face.y - face.w * 0.85, low = bottom + (box.max.y - bottom) * 0.12;
  for (let k = 0; k < 7; k++) knob(0, top - ((top - low) * k) / 6, 0.15, 0.035);
  for (let k = 0; k < 4; k++) {
    const y = top - 0.05 - k * (top - low) * 0.13, reach = width * (0.62 - k * 0.07);
    for (const side of [-1, 1]) boneTube([[0, y, 0.15], [side * reach * 0.6, y + 0.03, 0.28], [side * reach, y - 0.06, 0.16]], 0.016);
  }
  boneTube([[-width * 0.32, low + 0.06, 0.15], [-width * 0.18, low - 0.05, 0.2], [0, low, 0.18], [width * 0.18, low - 0.05, 0.2], [width * 0.32, low + 0.06, 0.15]], 0.026);
  // The soot: a charred coat over everything but the eyes.
  const soot = new THREE.MeshStandardMaterial({ color: "#141110", roughness: 1, transparent: true, opacity: 0, depthWrite: false });
  const char = add(body, shell, soot);
  char.scale.setScalar(1.02);
  char.visible = false;
  char.renderOrder = 7;
  // Smoke, sparks and flakes.
  const PUFFS = 14;
  const puffs = Array.from({ length: PUFFS }, (_, i) => {
    const material = puffMaterial();
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), material);
    mesh.rotation.x = TOWARD_CAMERA;
    mesh.visible = false;
    mesh.renderOrder = 10;
    body.add(mesh);
    return { mesh, material, x: ((i * 0.37) % 1 - 0.5) * width * 1.6, phase: (i * 0.29) % 1 };
  });
  const sparks = starSprites(16, { twinkle: 0.2, billboard: true });
  sparks.mesh.visible = false;
  sparks.mesh.renderOrder = 10;
  body.add(sparks.mesh);
  const flakeMaterial = new THREE.MeshBasicMaterial({ color: "#1a1614", side: THREE.DoubleSide });
  const flakes = Array.from({ length: 18 }, (_, i) => {
    const mesh = add(body, new THREE.PlaneGeometry(0.05, 0.035), flakeMaterial);
    mesh.visible = false;
    return { mesh, x: ((i * 0.61) % 1 - 0.5) * width * 1.8, y: box.min.y + ((i * 0.43) % 1) * (box.max.y - box.min.y) * 0.8, spin: 2 + (i % 4) };
  });
  // The thunderbolt, left stuck point-first in the top of the head.
  const stuck = zigzagBolt();
  // Over a tall hat it would be out of sight: then it strikes the front of the hat instead.
  const ceiling = box.max.y + 0.32, tall = boltY > ceiling;
  stuck.position.set(0.04, Math.min(boltY, ceiling), tall ? 0.42 : 0.05);
  stuck.rotation.set(0.15, 0.3, -0.3);
  stuck.scale.setScalar(0.5);
  stuck.visible = false;
  stuck.userData.rest = { position: stuck.position.clone(), rotation: stuck.rotation.clone() };
  body.add(stuck);
  return { xray, film, char, soot, puffs, sparks, flakes, stuck, shellTop: box.max.y };
}

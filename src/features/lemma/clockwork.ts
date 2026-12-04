// The clockwork set: the Daily Plan's reward items, all local geometry. Gears
// that touch really mesh: each is driven by its neighbour at the ratio of their
// teeth, and starts with a tooth in the other's gap.
import * as THREE from "three";
import type { Shell } from "./look";
import { windRound } from "./wrap";

/** Something that turns with the clock: `phase + rate * clockTurn(time)`, about its own axis. */
export interface Spinner {
  object: THREE.Object3D;
  teeth: number;
  phase: number;
  rate: number;
}

const TAU = Math.PI * 2;

/** Clock time, in ticks: it holds still, then snaps forward, about twice a second. */
export function clockTurn(seconds: number) {
  const ticks = seconds * 2, whole = Math.floor(ticks), step = Math.min(1, (ticks - whole) / 0.22);
  return whole + 1 - (1 - step) ** 3;
}

function brassParts() {
  return {
    // Only moderately metallic: with no reflections to catch, full metal renders nearly black.
    brass: new THREE.MeshStandardMaterial({ color: "#d3a554", emissive: "#6e4a16", emissiveIntensity: 0.42, metalness: 0.42, roughness: 0.38 }),
    pale: new THREE.MeshStandardMaterial({ color: "#efd08c", emissive: "#7a5a22", emissiveIntensity: 0.36, metalness: 0.36, roughness: 0.34 }),
    steel: new THREE.MeshStandardMaterial({ color: "#59606a", metalness: 0.85, roughness: 0.34 }),
    jewel: new THREE.MeshStandardMaterial({ color: "#c52e58", emissive: "#6d1230", emissiveIntensity: 0.45, metalness: 0.2, roughness: 0.18 }),
  };
}

function add(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

/** A gear facing +z, centred on it. `radius` is its pitch circle: two gears mesh at the sum of theirs. */
export function gearGeometry(radius: number, teeth: number, depth = 0.035, hole = radius * 0.28, windows = teeth >= 14) {
  const tip = radius * 1.09, root = radius * 0.89, step = TAU / teeth;
  const shape = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const at = i * step;
    ([[-0.31, root], [-0.15, tip], [0.15, tip], [0.31, root]] as const).forEach(([offset, r], corner) => {
      const x = Math.cos(at + offset * step) * r, y = Math.sin(at + offset * step) * r;
      if (i === 0 && corner === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
    });
  }
  shape.closePath();
  const bore = new THREE.Path();
  bore.absarc(0, 0, hole, 0, TAU, true);
  shape.holes.push(bore);
  if (windows) for (let i = 0; i < 4; i++) {
    const middle = i * TAU / 4 + Math.PI / 4, spread = 0.52, inner = radius * 0.42, outer = radius * 0.72;
    const opening = new THREE.Path();
    opening.absarc(0, 0, outer, middle + spread, middle - spread, true);
    opening.absarc(0, 0, inner, middle - spread, middle + spread, false);
    opening.closePath();
    shape.holes.push(opening);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 1, curveSegments: 10, steps: 1 });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

/** A gear turned by `driver`, set at (dx, dy) from it, so their teeth interlock. */
function meshed(driver: Spinner, object: THREE.Object3D, teeth: number, dx: number, dy: number): Spinner {
  const contact = Math.atan2(dy, dx);
  const pitch = driver.teeth * (contact - driver.phase) / TAU;
  const phase = contact + Math.PI - TAU * (0.5 - (pitch - Math.floor(pitch))) / teeth;
  object.rotation.z = phase;
  return { object, teeth, phase, rate: -driver.rate * driver.teeth / teeth };
}

/** Radii come from teeth, so any two gears of a train share the same tooth size. */
const pitchOf = (teeth: number) => teeth * 0.02;

/** A small gear train fixed in `parent`: each entry is [teeth, direction from the gear before it]. */
function train(parent: THREE.Object3D, material: THREE.Material, start: [x: number, y: number], rate: number, links: [teeth: number, degrees: number, from?: number][], depth = 0.03, hubs?: THREE.Material) {
  const spinners: Spinner[] = [];
  const places: [number, number][] = [];
  links.forEach(([teeth, degrees, from], i) => {
    const radius = pitchOf(teeth);
    const gear = new THREE.Group();
    add(gear, gearGeometry(radius, teeth, depth), material);
    if (i === 0) {
      gear.position.set(start[0], start[1], 0);
      places.push(start);
      spinners.push({ object: gear, teeth, phase: 0, rate });
    } else {
      const source = from ?? i - 1, at = degrees * Math.PI / 180, reach = pitchOf(links[source][0]) + radius;
      const dx = Math.cos(at) * reach, dy = Math.sin(at) * reach;
      const place: [number, number] = [places[source][0] + dx, places[source][1] + dy];
      gear.position.set(place[0], place[1], 0);
      places.push(place);
      spinners.push(meshed(spinners[source], gear, teeth, dx, dy));
    }
    parent.add(gear);
    if (hubs) add(parent, new THREE.SphereGeometry(Math.max(0.018, radius * 0.16), 12, 8), hubs, places[i][0], places[i][1], depth * 0.6);
  });
  return spinners;
}

/** How the works sit inside each body, clear of its walls. */
const WORKS: Record<Shell, { y: number; z: number; scale: number }> = {
  orb: { y: 0, z: -0.12, scale: 1 },
  prism: { y: 0, z: -0.12, scale: 1.05 },
  pyramid: { y: -0.3, z: -0.1, scale: 0.72 },
  drop: { y: 0.12, z: -0.08, scale: 0.72 },
};

/** The Skeleton material's insides: a gear train seen through a clear shell. */
export function skeletonWorks(body: THREE.Object3D, shape: Shell) {
  const { brass, pale, steel, jewel } = brassParts();
  // Seen through a shell, often on a dark theme, so they carry some light of their own.
  brass.emissiveIntensity = 0.8;
  pale.emissiveIntensity = 0.7;
  steel.color.set("#8c95a1");
  const { y, z, scale } = WORKS[shape];
  const works = new THREE.Group();
  works.position.set(0, y, z);
  works.scale.setScalar(scale);
  body.add(works);
  const plate = add(works, new THREE.TorusGeometry(0.68, 0.014, 8, 72), steel, 0, 0, -0.07);
  plate.scale.y = 0.98;
  for (const angle of [0.5, 2.3, 4.1]) {
    const bar = add(works, new THREE.BoxGeometry(0.66, 0.018, 0.012), steel, Math.cos(angle) * 0.33, Math.sin(angle) * 0.33, -0.07);
    bar.rotation.z = angle;
  }
  // 18 teeth drive 12, which drives 9; a second 9 runs off the big gear.
  const spinners = train(works, brass, [-0.22, 0.24], 0.1, [[18, -25], [12, -25], [9, -110], [9, -120, 0]], 0.04, jewel);
  spinners.forEach((spinner, i) => { if (i % 2) (spinner.object.children[0] as THREE.Mesh).material = pale; });
  return { group: works, spinners };
}

/** The gauge's face: a white dial, ticks round it, and a red zone at the top of its range. */
function gaugeFace() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f4ecd8"; ctx.beginPath(); ctx.arc(64, 64, 62, 0, TAU); ctx.fill();
  ctx.strokeStyle = "#c0303a"; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(64, 64, 48, -0.35, 0.55); ctx.stroke();
  ctx.strokeStyle = "#2a2018"; ctx.lineWidth = 3;
  for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5; ctx.beginPath(); ctx.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); ctx.lineTo(64 + Math.cos(a) * (i % 5 ? 52 : 56), 64 + Math.sin(a) * (i % 5 ? 52 : 56)); ctx.stroke(); }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * The Gearwright's hat, steam-powered: a tall top hat (its felt takes the headwear colour)
 * with a riveted brass band, brass goggles resting on the front, and machinery all round.
 * On one side a train of meshing gears turns, a crank on the big one pumping a little piston
 * up and down; on the other a pressure gauge, its needle trembling. A copper pipe runs
 * round the back to a chimney that puffs steam on a rhythm, and on top a flyball governor
 * spins, its brass balls swinging out as it speeds up with each puff.
 */
export function gearwrightHat(hat: THREE.Object3D, felt: THREE.Material) {
  const { brass, pale, steel, jewel } = brassParts();
  const copper = new THREE.MeshStandardMaterial({ color: "#c47a42", emissive: "#4a2410", emissiveIntensity: 0.35, metalness: 0.5, roughness: 0.35 });
  // The hat: brim and crown.
  add(hat, new THREE.LatheGeometry([[0, 0.01], [0.6, 0.01], [0.76, 0.03], [0.78, 0.055], [0.6, 0.065], [0, 0.065]].map(([x, y]) => new THREE.Vector2(x, y)), 48), felt);
  add(hat, new THREE.LatheGeometry([[0.49, 0.04], [0.455, 0.14], [0.47, 0.42], [0.51, 0.66], [0.49, 0.7], [0, 0.7]].map(([x, y]) => new THREE.Vector2(x, y)), 48), felt);
  // The band, riveted top and bottom.
  add(hat, new THREE.CylinderGeometry(0.464, 0.458, 0.13, 48, 1, true), brass, 0, 0.16);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    for (const y of [0.11, 0.21]) add(hat, new THREE.SphereGeometry(0.012, 8, 6), pale, Math.sin(a) * 0.468, y, Math.cos(a) * 0.468);
  }
  /** A fitting on the side of the crown, facing out: `a` round from the front, at height `y`. */
  const mount = (a: number, y: number, out = 0.49) => {
    const group = new THREE.Group();
    group.position.set(Math.sin(a) * out, y, Math.cos(a) * out);
    group.rotation.y = a;
    hat.add(group);
    return group;
  };
  // The goggles, resting on the band at the front.
  const goggles = mount(0, 0.19, 0.48);
  const amber = new THREE.MeshPhysicalMaterial({ color: "#ffb347", transparent: true, opacity: 0.55, roughness: 0.05, clearcoat: 1, emissive: "#a35a10", emissiveIntensity: 0.25 });
  for (const side of [-1, 1]) {
    add(goggles, new THREE.CylinderGeometry(0.075, 0.08, 0.06, 24), brass, side * 0.1, 0, 0.03).rotation.x = Math.PI / 2;
    const rim = add(goggles, new THREE.TorusGeometry(0.072, 0.016, 8, 28), pale, side * 0.1, 0, 0.062);
    rim.rotation.z = 0.3;
    add(goggles, new THREE.CircleGeometry(0.062, 28), amber, side * 0.1, 0, 0.064);
  }
  add(goggles, new THREE.BoxGeometry(0.06, 0.025, 0.03), brass, 0, 0, 0.04);
  // The gears on the right side: a big one with a crank, driving two more.
  const works = mount(1.15, 0.33, 0.475);
  works.scale.setScalar(0.5);
  const spinners = train(works, brass, [0, 0], 0.09, [[16, 0], [10, 145], [12, 30, 0]], 0.04, jewel);
  (spinners[1].object.children[0] as THREE.Mesh).material = pale;
  const big = spinners[0].object;
  // The piston: a cylinder above the big gear, its rod linked to a pin on the gear.
  add(works, new THREE.CylinderGeometry(0.07, 0.07, 0.22, 16), steel, 0, 0.62, 0.02);
  add(works, new THREE.CylinderGeometry(0.085, 0.085, 0.03, 16), brass, 0, 0.73, 0.02);
  const head = add(works, new THREE.CylinderGeometry(0.055, 0.055, 0.08, 14), pale, 0, 0.45, 0.02);
  const rodGeometry = new THREE.CylinderGeometry(0.02, 0.02, 1, 8);
  rodGeometry.translate(0, 0.5, 0);
  const rod = add(works, rodGeometry, brass, 0, 0, 0.06);
  const pin = add(works, new THREE.SphereGeometry(0.03, 10, 8), pale, 0, 0, 0.06);
  // The pressure gauge on the left side.
  const gauge = mount(-1.1, 0.42, 0.48);
  add(gauge, new THREE.CylinderGeometry(0.1, 0.1, 0.05, 28), brass, 0, 0, 0.02).rotation.x = Math.PI / 2;
  add(gauge, new THREE.TorusGeometry(0.095, 0.014, 8, 28), pale, 0, 0, 0.048);
  add(gauge, new THREE.CircleGeometry(0.088, 28), new THREE.MeshBasicMaterial({ map: gaugeFace() }), 0, 0, 0.047);
  const needle = new THREE.Group();
  needle.position.z = 0.05;
  gauge.add(needle);
  add(needle, new THREE.BoxGeometry(0.008, 0.075, 0.004), new THREE.MeshBasicMaterial({ color: "#2a2018" }), 0, 0.03, 0);
  add(gauge, new THREE.SphereGeometry(0.012, 8, 6), pale, 0, 0, 0.052);
  // The copper pipe from the gauge round the back to the chimney.
  const pipe: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) { const a = -1.2 - (i / 24) * 1.5; pipe.push(new THREE.Vector3(Math.sin(a) * 0.495, 0.3 + Math.sin((i / 24) * Math.PI) * 0.05, Math.cos(a) * 0.495)); }
  add(hat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pipe), 40, 0.022, 8, false), copper);
  for (const i of [6, 12, 18]) add(hat, new THREE.TorusGeometry(0.03, 0.01, 6, 14), brass, pipe[i].x, pipe[i].y, pipe[i].z).lookAt(0, pipe[i].y, 0);
  // The chimney, and its steam.
  const chimney = mount(-2.75, 0.3, 0.54);
  add(chimney, new THREE.CylinderGeometry(0.04, 0.045, 0.6, 14), copper, 0, 0.24, 0);
  add(chimney, new THREE.CylinderGeometry(0.07, 0.042, 0.08, 14), copper, 0, 0.56, 0);
  for (const y of [0.05, 0.3]) add(chimney, new THREE.TorusGeometry(0.048, 0.012, 6, 14), brass, 0, y, 0).rotation.x = Math.PI / 2;
  const steam = new THREE.MeshStandardMaterial({ color: "#f2f2f2", transparent: true, opacity: 0.6, roughness: 1, depthWrite: false });
  const puffs = Array.from({ length: 7 }, (_, i) => { const puff = add(chimney, new THREE.SphereGeometry(0.05, 12, 10), steam.clone()); puff.visible = false; return { puff, offset: i * 0.13 }; });
  // The governor on top: a spindle, two arms with balls that swing out as it spins.
  const governor = new THREE.Group();
  governor.position.y = 0.7;
  hat.add(governor);
  add(governor, new THREE.CylinderGeometry(0.06, 0.08, 0.04, 16), brass, 0, 0.02, 0);
  add(governor, new THREE.CylinderGeometry(0.012, 0.012, 0.28, 8), steel, 0, 0.16, 0);
  const spin = new THREE.Group();
  spin.position.y = 0.28;
  governor.add(spin);
  add(spin, new THREE.SphereGeometry(0.025, 10, 8), pale);
  const arms = [-1, 1].map(side => {
    const arm = new THREE.Group();
    arm.rotation.y = side > 0 ? 0 : Math.PI;
    spin.add(arm);
    const swing = new THREE.Group();
    arm.add(swing);
    const armGeometry = new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6);
    armGeometry.translate(0, -0.08, 0);
    add(swing, armGeometry, brass);
    add(swing, new THREE.SphereGeometry(0.035, 14, 10), pale, 0, -0.16, 0);
    return swing;
  });
  let turn = 0;
  return {
    spinners,
    tick(time: number, dt: number) {
      // The crank: a pin on the big gear, the rod up to the piston, the piston riding up and down.
      const angle = big.rotation.z, crank = 0.2, length = 0.42;
      const px = Math.cos(angle) * crank, py = Math.sin(angle) * crank;
      const top = py + Math.sqrt(Math.max(0.001, length * length - px * px));
      pin.position.set(px, py, 0.06);
      rod.position.set(px, py, 0.06);
      rod.scale.y = length;
      rod.rotation.z = -Math.atan2(-px, top - py);
      head.position.y = top + 0.02;
      // Steam: every three seconds a few puffs, rising and spreading.
      const k = time % 3, burst = k < 0.5 ? 1 - k / 0.5 : 0;
      puffs.forEach(({ puff, offset }) => {
        const u = (k - offset) / 1.4;
        puff.visible = u > 0 && u < 1;
        if (!puff.visible) return;
        puff.position.set(Math.sin(u * 4 + offset * 20) * 0.04 * u, 0.62 + u * 0.4, 0);
        puff.scale.setScalar(0.6 + u * 1.6);
        (puff.material as THREE.MeshStandardMaterial).opacity = 0.55 * (1 - u);
      });
      // The governor speeds up with each puff, and its balls swing out.
      const speed = 0.4 + 0.6 * burst + 0.1 * Math.sin(time);
      turn += (dt || 1 / 60) * speed * 9;
      spin.rotation.y = turn;
      for (const swing of arms) swing.rotation.z = 0.35 + speed * 0.55;
      // The gauge: trembling, jumping up at each puff.
      needle.rotation.z = 1.2 - 1.5 * (0.45 + 0.4 * burst) + Math.sin(time * 37) * 0.04;
    },
  };
}

/** How high the chain runs round each body: at the slide in front, higher behind. */
const CHAIN_RISE: Record<Shell, number> = { orb: 0.34, prism: 0.3, pyramid: 0.24, drop: 0.3 };
const LINK = 0.05;

/**
 * A watchmaker's bolo tie: a roller chain running all the way round Lemma, its links
 * ticking forward with the clock and feeding over a sprocket at each side, through a
 * slide made as a little watch (cog-toothed rim, and under a glass dome a working
 * movement: meshing gears on ruby jewels, a balance wheel and hairspring swinging). Two
 * brass-tipped tails hang from the slide and sway. Every other link takes the
 * neckwear colour (`cord`), the rest are steel.
 */
export function cogBolo(neck: THREE.Object3D, cord: THREE.Material, shape: Shell, shell: THREE.BufferGeometry) {
  const { brass, pale, steel, jewel } = brassParts();
  const spinners: Spinner[] = [];
  // The chain's path: all the way round the body, through the slide at the front.
  const front = neck.position.y, rise = CHAIN_RISE[shape];
  const loop = windRound(shell, (a) => front + rise * (1 - Math.cos(a)) / 2, -Math.PI, Math.PI, 0.03, 160);
  const offset = neck.position.clone();
  const curve = new THREE.CatmullRomCurve3(loop.slice(0, -1).map(p => p.point.clone().sub(offset)), true);
  const length = curve.getLength(), COUNT = Math.max(24, Math.round(length / LINK)), spacing = length / COUNT;
  const SAMPLES = 480;
  const along = Array.from({ length: SAMPLES }, (_, i) => {
    const u = i / SAMPLES, point = curve.getPointAt(u), tangent = curve.getTangentAt(u);
    const near = loop.reduce((best, p) => (p.point.distanceToSquared(point.clone().add(offset)) < best.point.distanceToSquared(point.clone().add(offset)) ? p : best));
    const normal = near.normal.clone().addScaledVector(tangent, -near.normal.dot(tangent)).normalize();
    return { point, tangent, normal, side: new THREE.Vector3().crossVectors(normal, tangent) };
  });
  const at = (u: number) => along[Math.floor((((u % 1) + 1) % 1) * SAMPLES) % SAMPLES];
  // The links: plates with rounded ends, alternating, and a brass pin at each joint.
  const plate = new THREE.Shape();
  plate.absarc(-0.017, 0, 0.0145, Math.PI / 2, Math.PI * 1.5, false);
  plate.absarc(0.017, 0, 0.0145, -Math.PI / 2, Math.PI / 2, false);
  const plateGeometry = new THREE.ExtrudeGeometry(plate, { depth: 0.008, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1, curveSegments: 8 });
  plateGeometry.translate(0, 0, -0.004);
  const half = Math.ceil(COUNT / 2);
  const outer = new THREE.InstancedMesh(plateGeometry, cord, half), inner = new THREE.InstancedMesh(plateGeometry, steel, half);
  const pinGeometry = new THREE.CylinderGeometry(0.0075, 0.0075, 0.02, 10).rotateX(Math.PI / 2);
  const pins = new THREE.InstancedMesh(pinGeometry, brass, COUNT);
  for (const part of [outer, inner, pins]) { part.frustumCulled = false; neck.add(part); }
  const basis = new THREE.Matrix4(), scaleInner = new THREE.Vector3(1, 0.82, 1);
  const place = (mesh: THREE.InstancedMesh, i: number, u: number, squeeze?: THREE.Vector3) => {
    const { point, tangent, normal, side } = at(u);
    basis.makeBasis(tangent, side, normal);
    if (squeeze) basis.scale(squeeze);
    basis.setPosition(point);
    mesh.setMatrixAt(i, basis);
  };
  // A sprocket at each side, its teeth in the chain, turning as it feeds.
  const SPROCKET = 0.075;
  for (const u of [0, 0.25, 0.75]) {
    const { point, normal } = at(u);
    const mount = new THREE.Group();
    mount.position.copy(point).addScaledVector(normal, 0.012);
    mount.lookAt(mount.position.clone().add(normal));
    neck.add(mount);
    const gear = new THREE.Group();
    add(gear, gearGeometry(SPROCKET, 12, 0.016, 0.016, true), brass);
    add(gear, new THREE.SphereGeometry(0.016, 10, 8), jewel, 0, 0, 0.012);
    mount.add(gear);
    // Each tick the chain moves half a link; the sprocket turns to match.
    spinners.push({ object: gear, teeth: 12, phase: 0, rate: -(spacing * 0.5) / SPROCKET });
  }
  const tick = (time: number) => {
    const shift = (clockTurn(time) * 0.5) / COUNT;
    for (let i = 0; i < COUNT; i++) {
      const u = i / COUNT + shift;
      place(i % 2 ? inner : outer, Math.floor(i / 2), u, i % 2 ? scaleInner : undefined);
      place(pins, i, u + 0.5 / COUNT);
    }
    outer.instanceMatrix.needsUpdate = inner.instanceMatrix.needsUpdate = pins.instanceMatrix.needsUpdate = true;
  };
  // The tails, hanging from the slide, with brass tips.
  const tips: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const hang = new THREE.Group();
    hang.position.set(side * 0.035, -0.09, 0.05);
    neck.add(hang);
    const strand = [[0, 0, 0], [side * 0.012, -0.09, 0.005], [side * 0.02, -0.19, 0]];
    add(hang, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strand.map(([x, y, z]) => new THREE.Vector3(x, y, z))), 20, 0.011, 6, false), cord);
    const tip = new THREE.Group();
    tip.position.set(side * 0.02, -0.2, 0);
    hang.add(tip);
    add(tip, new THREE.CylinderGeometry(0.016, 0.024, 0.07, 12), pale, 0, -0.02, 0);
    add(tip, gearGeometry(0.026, 8, 0.01, 0.012, false), brass, 0, 0.01, 0).rotation.x = Math.PI / 2;
    add(tip, new THREE.SphereGeometry(0.014, 10, 8), brass, 0, -0.062, 0);
    tips.push(hang);
  }
  // The slide: a little watch.
  const slide = new THREE.Group();
  slide.position.set(0, -0.005, 0.06);
  slide.scale.setScalar(1.25);
  neck.add(slide);
  add(slide, new THREE.CylinderGeometry(0.1, 0.1, 0.018, 40), steel).rotation.x = Math.PI / 2;
  const rim = new THREE.Group();
  add(rim, gearGeometry(0.115, 24, 0.02, 0.098, false), brass);
  rim.position.z = 0.004;
  slide.add(rim);
  add(slide, new THREE.TorusGeometry(0.098, 0.009, 8, 48), pale, 0, 0, 0.014);
  const works = new THREE.Group();
  works.scale.setScalar(0.22);
  works.position.z = 0.012;
  slide.add(works);
  spinners.push({ object: rim, teeth: 24, phase: 0, rate: 0.02 }, ...train(works, brass, [0.09, 0.12], 0.12, [[9, 0], [7, -60], [8, 200, 0]], 0.03));
  for (const { object } of spinners.slice(-3)) add(works, new THREE.SphereGeometry(0.035, 10, 8), jewel, object.position.x, object.position.y, 0.035);
  const balance = new THREE.Group();
  balance.position.set(-0.03, 0.045, 0.026);
  slide.add(balance);
  add(balance, new THREE.TorusGeometry(0.034, 0.0045, 6, 32), pale);
  for (let i = 0; i < 3; i++) add(balance, new THREE.BoxGeometry(0.066, 0.004, 0.003), pale).rotation.z = (i * Math.PI) / 3;
  const spiral = Array.from({ length: 60 }, (_, i) => { const t = i / 59, a = t * Math.PI * 6, r = 0.004 + t * 0.022; return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0.003); });
  const hairspring = add(balance, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiral), 120, 0.0012, 4, false), steel);
  add(balance, new THREE.SphereGeometry(0.008, 10, 8), jewel, 0, 0, 0.006);
  const dome = add(slide, new THREE.SphereGeometry(0.1, 32, 12, 0, TAU, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: "#e6f6ff", transparent: true, opacity: 0.18, roughness: 0.04, clearcoat: 1, depthWrite: false }), 0, 0, 0.012);
  dome.rotation.x = Math.PI / 2;
  dome.scale.z = 0.35;
  dome.userData.keepColor = true;
  tick(0);
  return {
    spinners,
    tick: (time: number) => {
      tick(time);
      const swing = Math.sin(time * Math.PI * 2 * 1.5);
      balance.rotation.z = swing * 1.6;
      hairspring.scale.setScalar(1 + swing * 0.08);
      tips.forEach((hang, i) => { hang.rotation.z = Math.sin(time * 1.3 + i * 1.7) * 0.08; hang.rotation.x = Math.sin(time * 0.9 + i) * 0.05; });
    },
  };
}

/**
 * A jeweller's head loupe: a brass headband over the brow with a little housing of turning
 * gears in the middle, and over the right eye a deep loupe, its barrel ringed and knurled,
 * its rim a turning gear. Every so often a second, smaller lens swings down on its arm in
 * front of it, a ring of light glowing round the loupe, and swings back up again.
 * `frame` takes the facewear colour.
 */
export function watchmakersLoupe(face: THREE.Object3D, frame: THREE.Material) {
  const { brass, pale, steel, jewel } = brassParts();
  const tube = (points: number[][], radius: number, material: THREE.Material) => add(face, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z))), 40, radius, 8, false), material);
  // The headband, over the brow from side to side.
  tube([[-0.54, 0.07, -0.2], [-0.47, 0.19, -0.05], [-0.25, 0.27, 0.03], [0, 0.29, 0.05], [0.25, 0.27, 0.03], [0.47, 0.19, -0.05], [0.54, 0.07, -0.2]], 0.016, frame);
  // The housing in the middle, with its gears.
  const housing = new THREE.Group();
  housing.position.set(0, 0.29, 0.06);
  face.add(housing);
  add(housing, new THREE.CylinderGeometry(0.07, 0.07, 0.04, 24), frame).rotation.x = Math.PI / 2;
  const works = new THREE.Group();
  works.position.z = 0.025;
  works.scale.setScalar(0.35);
  housing.add(works);
  const spinners = train(works, brass, [-0.06, 0], 0.05, [[10, 0], [7, 0]], 0.03, jewel);
  (spinners[1].object.children[0] as THREE.Mesh).material = pale;
  // The loupe over the right eye: a hollow barrel, knurled rings round it, the gear rim.
  const eye = new THREE.Group();
  eye.position.set(0.22, 0.035, 0);
  face.add(eye);
  add(eye, new THREE.LatheGeometry([[0.145, 0], [0.16, 0], [0.13, 0.16], [0.112, 0.16], [0.145, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 40).rotateX(Math.PI / 2), frame);
  for (const [z, r] of [[0.05, 0.153], [0.09, 0.146], [0.13, 0.139]]) {
    const ring = add(eye, new THREE.TorusGeometry(r, 0.008, 6, 48), pale, 0, 0, z);
    ring.userData.keepColor = true;
  }
  add(eye, new THREE.TorusGeometry(0.124, 0.016, 10, 44), frame, 0, 0, 0.155);
  add(eye, new THREE.TorusGeometry(0.16, 0.015, 10, 44), frame, 0, 0, 0);
  const glassMaterial = new THREE.MeshPhysicalMaterial({ color: "#d9f2ff", transparent: true, opacity: 0.16, roughness: 0.05, clearcoat: 1, depthWrite: false });
  add(eye, new THREE.CircleGeometry(0.118, 36), glassMaterial, 0, 0, 0.152).userData.keepColor = true;
  const rim = new THREE.Group();
  add(rim, gearGeometry(0.2, 20, 0.018, 0.163, false), brass);
  rim.position.z = 0.012;
  eye.add(rim);
  spinners.push({ object: rim, teeth: 20, phase: 0, rate: 0.035 });
  // The ring of light round the loupe, which glows when the second lens is down.
  const light = new THREE.MeshBasicMaterial({ color: "#fff2c8", transparent: true, opacity: 0 });
  add(eye, new THREE.TorusGeometry(0.135, 0.006, 6, 48), light, 0, 0, 0.158).userData.keepColor = true;
  // The second lens, on an arm from the housing.
  const hinge = new THREE.Group();
  hinge.position.set(0.09, 0.29, 0.08);
  face.add(hinge);
  add(hinge, new THREE.CylinderGeometry(0.016, 0.016, 0.05, 10), steel).rotation.z = Math.PI / 2;
  const arm = new THREE.Group();
  hinge.add(arm);
  add(arm, new THREE.BoxGeometry(0.018, 0.2, 0.012), frame, 0.06, -0.1, 0).rotation.z = 0.5;
  const small = new THREE.Group();
  small.position.set(0.13, -0.24, 0.09);
  arm.add(small);
  add(small, new THREE.TorusGeometry(0.075, 0.012, 8, 32), frame);
  add(small, new THREE.CircleGeometry(0.07, 28), glassMaterial).userData.keepColor = true;
  return {
    spinners,
    tick(time: number) {
      // Down for three seconds in every eight, then back up out of the way.
      const k = time % 8, down = k > 4.5 && k < 7.5 ? Math.min(1, (k - 4.5) / 0.35, (7.5 - k) / 0.35) : 0;
      const ease = down * down * (3 - 2 * down);
      arm.rotation.x = -1.9 * (1 - ease);
      light.opacity = ease * 0.85;
    },
  };
}

/**
 * The Long Hour: a lidded pocket watch, and everything The Hour Stops needs: the
 * great dial, Lemma's eyes as its hands, the echoes, the crack and the chime.
 */
export function longHourWatch(prop: THREE.Object3D, body: THREE.Object3D, shell: THREE.BufferGeometry, eyeLight: THREE.Material, glow: THREE.Color) {
  const { brass, pale, steel } = brassParts();
  const enamel = new THREE.MeshStandardMaterial({ color: "#f3ead6", roughness: 0.42 });
  const facing = (geometry: THREE.BufferGeometry) => geometry.rotateX(Math.PI / 2);
  const watch = new THREE.Group();
  watch.scale.setScalar(0.92);
  prop.add(watch);
  add(watch, facing(new THREE.CylinderGeometry(0.27, 0.27, 0.075, 56)), brass);
  add(watch, new THREE.TorusGeometry(0.262, 0.018, 10, 56), pale, 0, 0, 0.038);
  add(watch, new THREE.CircleGeometry(0.238, 48), enamel, 0, 0, 0.04);
  for (let i = 0; i < 12; i++) {
    const angle = i * TAU / 12, long = i % 3 === 0;
    const mark = add(watch, new THREE.BoxGeometry(long ? 0.016 : 0.009, long ? 0.044 : 0.026, 0.004), steel, Math.sin(angle) * 0.196, Math.cos(angle) * 0.196, 0.043);
    mark.rotation.z = -angle;
  }
  const hand = (length: number, width: number, z: number) => {
    const pivot = new THREE.Group();
    pivot.position.z = z;
    add(pivot, new THREE.BoxGeometry(width, length, 0.005), steel, 0, length / 2 - 0.018, 0);
    watch.add(pivot);
    return pivot;
  };
  const hour = hand(0.125, 0.018, 0.047), minute = hand(0.185, 0.012, 0.052), second = hand(0.2, 0.005, 0.056);
  add(watch, new THREE.SphereGeometry(0.018, 12, 8), pale, 0, 0, 0.055);
  // The crown turns as it's wound; the bow it hangs from doesn't.
  const crown = new THREE.Group();
  crown.position.y = 0.3;
  watch.add(crown);
  add(crown, new THREE.CylinderGeometry(0.036, 0.042, 0.06, 12), pale);
  add(watch, new THREE.TorusGeometry(0.066, 0.012, 8, 28), brass, 0, 0.385, 0);
  // The lid hinges on the outer side, so it swings open away from Lemma's face.
  const lid = new THREE.Group();
  lid.position.set(0.27, 0, 0.055);
  watch.add(lid);
  add(lid, facing(new THREE.CylinderGeometry(0.268, 0.268, 0.022, 56)), brass, -0.27);
  add(lid, new THREE.TorusGeometry(0.235, 0.008, 8, 56), pale, -0.27, 0, 0.012);
  add(lid, gearGeometry(0.13, 13, 0.008, 0.035), pale, -0.27, 0, 0.014);
  add(lid, new THREE.CircleGeometry(0.262, 44), new THREE.MeshStandardMaterial({ color: "#c29a58", metalness: 0.4, roughness: 0.36, side: THREE.BackSide }), -0.27, 0, -0.012);

  // The great dial. Its parts sit at zero scale or hidden until they're needed,
  // so they never count towards the companion's measured size.
  const dial = new THREE.Group();
  dial.position.y = 0.02;
  dial.visible = false;
  dial.scale.setScalar(0.001);
  body.add(dial);
  const see = (color: string | THREE.Color, additive = false) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  const dialMaterial = see("#e0ba72"), backingMaterial = see("#17110a");
  add(dial, new THREE.CircleGeometry(1.2, 80), backingMaterial, 0, 0, -0.74);
  add(dial, new THREE.TorusGeometry(1.2, 0.017, 8, 128), dialMaterial, 0, 0, 0.96);
  add(dial, new THREE.TorusGeometry(1, 0.007, 6, 128), dialMaterial, 0, 0, 0.96);
  const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 0.04, 0.004), dialMaterial, 60);
  const place = new THREE.Object3D();
  for (let i = 0; i < 60; i++) {
    const angle = i * TAU / 60;
    place.position.set(Math.sin(angle) * 1.165, Math.cos(angle) * 1.165, 0.96);
    place.rotation.z = -angle;
    place.updateMatrix();
    ticks.setMatrixAt(i, place.matrix);
  }
  ticks.frustumCulled = false;
  dial.add(ticks);

  // Twelve numerals from one small atlas drawn here, each able to light alone.
  const ROMAN = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
  const atlas = document.createElement("canvas");
  atlas.width = 512; atlas.height = 384;
  const pen = atlas.getContext("2d")!;
  pen.fillStyle = "#fff"; pen.textAlign = "center"; pen.textBaseline = "middle";
  ROMAN.forEach((numeral, i) => {
    pen.font = `600 ${numeral.length > 3 ? 44 : 58}px Georgia, "Times New Roman", serif`;
    pen.fillText(numeral, (i % 4) * 128 + 64, Math.floor(i / 4) * 128 + 66);
  });
  const texture = new THREE.CanvasTexture(atlas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const numerals = ROMAN.map((_, i) => {
    const geometry = new THREE.PlaneGeometry(0.18, 0.18), uv = geometry.getAttribute("uv");
    for (let v = 0; v < uv.count; v++) uv.setXY(v, (uv.getX(v) + i % 4) / 4, (uv.getY(v) + 2 - Math.floor(i / 4)) / 3);
    const material = new THREE.MeshBasicMaterial({ map: texture, color: "#b9985a", transparent: true, opacity: 0, depthWrite: false });
    const angle = i * TAU / 12;
    const numeral = add(dial, geometry, material, Math.sin(angle) * 1.085, Math.cos(angle) * 1.085, 0.965);
    numeral.rotation.z = -angle;
    return { numeral, material };
  });

  // Lemma's eyes, once they've left its face: each is a pivot holding one long capsule.
  const eyeShape = new THREE.CapsuleGeometry(0.065, 0.09, 5, 12);
  const eyeHand = () => {
    const pivot = new THREE.Group();
    const blade = add(pivot, eyeShape, eyeLight.clone());
    dial.add(pivot);
    return { pivot, blade };
  };
  const eyeHands = [eyeHand(), eyeHand()] as const;

  // Faint copies of Lemma at the hour marks.
  const echoMaterial = see(glow, true);
  echoMaterial.opacity = 0.42;
  const echoes = ROMAN.map((_, i) => {
    const angle = i * TAU / 12;
    const echo = add(dial, shell, echoMaterial, Math.sin(angle) * 1.48, Math.cos(angle) * 1.48, 0.2);
    echo.scale.setScalar(0);
    return echo;
  });

  // The crack: short bright strokes, so it can spread and seal piece by piece.
  const crackMaterial = see("#fff3cf");
  const crack: { stroke: THREE.Mesh; reach: number }[] = [];
  for (const line of [
    [[-0.62, 0.98], [-0.4, 0.62], [-0.48, 0.34], [-0.18, 0.1], [-0.1, -0.2], [0.2, -0.42], [0.16, -0.7], [0.46, -1]],
    [[-0.18, 0.1], [0.18, 0.22], [0.3, 0.52]],
    [[0.2, -0.42], [0.55, -0.38]],
  ]) for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i], x = (ax + bx) / 2, y = (ay + by) / 2;
    const stroke = add(dial, new THREE.BoxGeometry(Math.hypot(bx - ax, by - ay), 0.013, 0.003), crackMaterial, x, y, 0.975);
    stroke.rotation.z = Math.atan2(by - ay, bx - ax);
    crack.push({ stroke, reach: Math.hypot(x, y) });
  }
  crack.sort((a, b) => a.reach - b.reach);

  const chimeMaterial = see("#ffe2a0", true);
  const chime = add(dial, new THREE.TorusGeometry(1, 0.022, 8, 120), chimeMaterial, 0, 0, 0.97);
  chime.visible = false;
  return {
    lid, crown, minute, hour, second, dial, dialMaterial, backingMaterial, numerals, eyeHands, echoes, crack, crackMaterial, chime, chimeMaterial,
    /** Extra clock ticks for every gear on Lemma, and how stopped the world is (0 to 1). */
    drive: 0, stillness: 0,
  };
}

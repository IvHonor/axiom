// Laying things on Lemma's body: lines drawn on its front, or wound all the way
// round it, found by aiming rays at the body itself, so they fit every shape.
import * as THREE from "three";
import type { Shell } from "./look";

export type OnBody = { point: THREE.Vector3; normal: THREE.Vector3 };

/** Evens out the facets' normals a little, so ribbons lie smoothly, and lifts each point off the surface. */
function smooth(points: OnBody[], lift: number): OnBody[] {
  return points.map((p, i) => {
    const normal = p.normal.clone().add(points[Math.max(0, i - 1)].normal).add(points[Math.min(points.length - 1, i + 1)].normal).normalize();
    return { point: p.point.clone().addScaledVector(normal, lift), normal };
  });
}

/** Where a line drawn on Lemma's front lands on its body: points and the way the surface faces, in body space. */
export function frontPath(shell: THREE.BufferGeometry, line: [number, number][], lift: number, samples = 56): OnBody[] {
  const probe = new THREE.Mesh(shell);
  probe.updateMatrixWorld();
  const ray = new THREE.Raycaster(), from = new THREE.Vector3(), back = new THREE.Vector3(0, 0, -1);
  const curve = new THREE.CatmullRomCurve3(line.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const out: OnBody[] = [];
  for (let i = 0; i <= samples; i++) {
    const at = curve.getPoint(i / samples);
    ray.set(from.set(at.x, at.y, 4), back);
    const hit = ray.intersectObject(probe, false)[0];
    if (!hit?.face || hit.face.normal.z < 0.14) continue;
    out.push({ point: hit.point.clone(), normal: hit.face.normal.clone() });
  }
  (probe.material as THREE.Material).dispose();
  return smooth(out, lift);
}

/** Where a line wound round the body lands on it, in body space: `at(angle)` gives its height, angle 0 at the front. */
export function windRound(shell: THREE.BufferGeometry, at: (angle: number) => number, from: number, to: number, lift: number, samples: number): OnBody[] {
  const probe = new THREE.Mesh(shell);
  probe.updateMatrixWorld();
  const ray = new THREE.Raycaster(), origin = new THREE.Vector3(), inward = new THREE.Vector3();
  const out: OnBody[] = [];
  for (let i = 0; i <= samples; i++) {
    const a = from + ((to - from) * i) / samples, y = at(a);
    ray.set(origin.set(Math.sin(a) * 3, y, Math.cos(a) * 3), inward.set(-Math.sin(a), 0, -Math.cos(a)));
    const hit = ray.intersectObject(probe, false)[0];
    if (hit?.face) out.push({ point: hit.point.clone(), normal: hit.face.normal.clone() });
  }
  (probe.material as THREE.Material).dispose();
  return smooth(out, lift);
}

/** A flat ribbon along points on the body, `width` across, less `offset` (where its parent sits). */
export function ribbonAlong(points: OnBody[], width: number, offset: THREE.Vector3) {
  const positions: number[] = [], uvs: number[] = [], index: number[] = [];
  const tangent = new THREE.Vector3(), side = new THREE.Vector3();
  points.forEach(({ point, normal }, i) => {
    tangent.subVectors(points[Math.min(points.length - 1, i + 1)].point, points[Math.max(0, i - 1)].point).normalize();
    side.crossVectors(normal, tangent).normalize().multiplyScalar(width / 2);
    for (const s of [-1, 1]) {
      positions.push(point.x + side.x * s - offset.x, point.y + side.y * s - offset.y, point.z + side.z * s - offset.z);
      uvs.push(i / (points.length - 1), (s + 1) / 2);
    }
    if (i) { const a = (i - 1) * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** A line along one edge of a ribbon (`side` -1 or 1), for gold trim. */
export function ribbonEdge(points: OnBody[], across: number, offset: THREE.Vector3, rise = 0.003): THREE.Vector3[] {
  return points.map(({ point, normal }, i) => {
    const next = points[Math.min(points.length - 1, i + 1)].point, prev = points[Math.max(0, i - 1)].point;
    const side = new THREE.Vector3().crossVectors(normal, next.clone().sub(prev).normalize()).normalize();
    return point.clone().addScaledVector(side, across).addScaledVector(normal, rise).sub(offset);
  });
}

/** How a collar runs round each body: how low it crosses the front (under the face), and how high behind. */
const COLLAR: Record<Shell, { front: number; back: number }> = {
  orb: { front: -0.56, back: -0.2 },
  prism: { front: -0.58, back: -0.26 },
  pyramid: { front: -0.76, back: -0.52 },
  drop: { front: -0.5, back: -0.16 },
};

/** A loop all the way round the body, lowest at the front, starting and ending behind. */
export function collarLoop(shell: THREE.BufferGeometry, shape: Shell, lift: number, drop = 0): OnBody[] {
  const fit = COLLAR[shape];
  return windRound(shell, (a) => fit.front - drop + (fit.back - fit.front) * (1 - Math.cos(a)) / 2, -Math.PI, Math.PI, lift, 180);
}

/** Along a loop: each point, the way the surface faces, the way the loop runs, and up along the surface. */
export function loopFrames(loop: OnBody[]) {
  return loop.map((p, i) => {
    const tangent = loop[(i + 1) % loop.length].point.clone().sub(loop[(i - 1 + loop.length) % loop.length].point).normalize();
    const up = new THREE.Vector3().crossVectors(p.normal, tangent).normalize();
    if (up.y < 0) { up.negate(); tangent.negate(); }
    return { point: p.point, normal: p.normal, tangent, up };
  });
}

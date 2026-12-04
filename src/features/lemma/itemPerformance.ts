import * as THREE from "three";
import type { CompanionModel } from "./model";
import type { Expression } from "./expressions";
import { ease, pulse, type IdleFrame } from "./itemIdle";

const TAU = Math.PI * 2;
/** Ten past ten, the way watches are shown. */
const REST_MINUTE = -Math.PI / 3, REST_HOUR = Math.PI / 3 - Math.PI / 36;
/** The Hour Stops: when time rewinds, and when it locks at twelve. */
const REWIND = 0.46, LOCK = 0.72;
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
/** How far the True Compass's lid stands open. */
export const LID_OPEN = -1.78;
const EMBER = new THREE.Color("#ff4a1a"), GOLD_LIGHT = new THREE.Color("#fff0bd"), UP = new THREE.Vector3(0, 1, 0);

export interface PerformanceFace {
  eyes: [number, number];
  mouth: Expression["mouth"];
  gaze: [number, number];
  closed?: boolean;
  happy?: boolean;
  /** No eyes or brows at all. */
  hidden?: boolean;
}

/** Reapply the base pose every frame, so every exit path restores the companion. */
export function performItem(m: CompanionModel, frame: IdleFrame | null, time: number): PerformanceFace | null {
  m.held.position.copy(m.heldOrigin);
  m.held.rotation.set(0.08, -0.25, 0.08);
  m.prop.rotation.set(0, 0, 0);
  m.sprout.scale.setScalar(1); m.sprout.rotation.z = 0;
  m.bookCover.rotation.y = 0;
  m.page.visible = false; m.page.rotation.y = 0;
  m.steam.scale.setScalar(1);
  m.hat.position.copy(m.hatOrigin);
  m.drop.visible = m.sneeze.visible = false;
  m.body.position.x = 0; m.body.visible = m.face.visible = true;
  m.hologram.uniforms.dissolve.value = 1;
  for (const [material, opacity] of m.bodyMaterials) material.opacity = opacity;
  if (m.code) {
    m.code.rain.visible = m.code.ghostEyes.visible = false;
    m.code.coreMaterial.uniforms.time.value = time;
    m.code.coreMaterial.uniforms.alpha.value = 1;
    m.code.rainMaterial.uniforms.time.value = time;
  }
  if (m.lantern) {
    m.held.updateMatrix();
    m.lantern.star.position.set(0, Math.sin(time * 1.8) * 0.018, 0).applyMatrix4(m.held.matrix);
    m.lantern.star.rotation.set(0, Math.sin(time * 0.8) * 0.3, Math.sin(time) * 0.06);
    m.lantern.star.scale.setScalar(1);
    m.lantern.starMaterial.emissiveIntensity = 1.25;
    m.lantern.haloMaterial.opacity = 0.10;
    m.lantern.light.intensity = 0.45;
    m.lantern.sparks.visible = false;
  }
  if (m.watch) {
    const watch = m.watch;
    watch.lid.rotation.y = 0;
    watch.crown.rotation.y = 0;
    watch.minute.rotation.z = REST_MINUTE;
    watch.hour.rotation.z = REST_HOUR;
    watch.second.rotation.z = -Math.floor(time) * TAU / 60;
    watch.dial.visible = watch.chime.visible = false;
    watch.dial.position.x = 0;
    watch.dial.rotation.z = 0;
    watch.drive = watch.stillness = 0;
    if (m.revealedWorks) m.revealedWorks.visible = false;
    if (m.interior) m.interior.visible = true;
    m.casing.opacity = m.casingOpacity;
    if (m.edges) m.edges.visible = true;
    m.lens.scale.copy(m.lensScale);
    m.hat.scale.copy(m.hatScale);
    m.neckwear.scale.setScalar(1);
    m.drainColour(0);
  }
  if (m.ink) {
    const ink = m.ink;
    ink.drop.visible = ink.written.visible = false;
    ink.floodMaterial.uniforms.level.value = 2;
    ink.pool.scale.setScalar(0);
    ink.ripple.scale.setScalar(0);
    ink.flourish.scale.setScalar(0);
    ink.written.geometry.setDrawRange(0, 0);
    for (const part of m.shellParts) { part.object.scale.copy(part.scale); part.object.position.copy(part.position); }
    ink.flood.visible = false;
    if (m.globe) m.globe.material.uniforms.rise.value = 0;
    if (m.edges) m.edges.visible = true;
    m.face.position.copy(m.faceOrigin);
    m.lens.scale.copy(m.lensScale);
    m.hat.scale.copy(m.hatScale);
    m.neckwear.scale.setScalar(1);
    m.held.updateMatrix();
    ink.quill.position.set(0.075, 0.13, 0.015).applyMatrix4(m.held.matrix);
    ink.quill.rotation.set(0, 0.3, -0.34);
  }
  if (m.gyges) {
    const gyges = m.gyges;
    m.held.updateMatrix();
    gyges.ring.position.set(0, 0.03 + Math.sin(time * 1.4) * 0.012, 0.01).applyMatrix4(m.held.matrix);
    gyges.ring.rotation.set(0.1, -0.2 + Math.sin(time * 0.6) * 0.25, 0.06);
    gyges.ring.scale.setScalar(1);
    gyges.bezel.rotation.z = 0;
    gyges.stoneMaterial.emissiveIntensity = 0.5;
    gyges.realm.visible = false;
    gyges.stand.scale.setScalar(1);
    if (m.interior) m.interior.visible = true;
    m.casing.opacity = m.casingOpacity;
    if (m.edges) m.edges.visible = true;
    m.lens.scale.copy(m.lensScale);
    m.palm.visible = true;
    m.hat.rotation.x = m.face.rotation.x = m.neckwear.rotation.y = 0;
  }
  if (m.compass) {
    const c = m.compass;
    c.lid.rotation.x = LID_OPEN;
    c.plateMaterial.emissiveIntensity = 0;
    c.part.spin = 0;
    c.part.held = false;
    c.shadow.visible = c.beam.visible = c.under.visible = c.veil.visible = false;
    c.shards.forEach(piece => { piece.visible = false; });
    c.horns.forEach(horn => horn.scale.setScalar(0.001));
    for (const part of m.shellParts) { part.object.scale.copy(part.scale); part.object.position.copy(part.position); }
    if (c.part.faceColour) for (const part of [...m.eyes.flatMap(eye => [eye.open, eye.happy]), ...Object.values(m.mouths)]) (part.material as THREE.MeshBasicMaterial).color.copy(c.part.faceColour);
    m.base.visible = true;
    m.face.position.copy(m.faceOrigin);
    m.lens.scale.copy(m.lensScale);
    m.hat.scale.copy(m.hatScale);
    m.neckwear.scale.setScalar(1);
    if (m.interior) m.interior.visible = true;
    if (m.edges) m.edges.visible = true;
  }
  if (m.horizon) restHorizon(m, time);
  if (m.club) restClub(m);
  if (m.eagle) restEagle(m);
  if (m.newton) restApple(m);
  if (m.heist) restHeist(m);
  if (m.tomb) restTomb(m);
  if (m.cake) restCake(m);
  if (!frame) return null;
  const p = frame.progress;
  switch (frame.kind) {
    case "event-horizon":
      return m.horizon ? performHorizon(m, p, time) : null;
    case "hercules-club":
      return m.club ? performClub(m, p, time) : null;
    case "eagle-standard":
      return m.eagle ? performEagle(m, p, time) : null;
    case "newtons-apple":
      return m.newton ? performApple(m, p, time) : null;
    case "loot-bag":
      return m.heist ? performHeist(m, p, time) : null;
    case "sarcophagus":
      return m.tomb ? performTomb(m, p, time) : null;
    case "birthday-cake":
      return m.cake ? performCake(m, p, time) : null;
    case "gyges-ring": {
      // The stone turns inward and Lemma is gone; only what it's wearing is left, carrying on without it.
      if (!m.gyges) return null;
      const g = m.gyges;
      const lift = pulse(0, 0.07, 0.93, 1, p);
      m.held.position.lerp(new THREE.Vector3(0.82, m.heldOrigin.y + 0.1, m.face.position.z + 0.18), lift);
      m.held.updateMatrix();
      const rest = new THREE.Vector3(0, 0.03, 0.01).applyMatrix4(m.held.matrix);
      // It rises before Lemma's eyes, and after a held moment the stone turns inward with a flash.
      const rise = pulse(0.05, 0.14, 0.8, 0.89, p), close = pulse(0.09, 0.15, 0.28, 0.36, p);
      const before = new THREE.Vector3(0.02, m.faceOrigin.y + 0.05, m.faceOrigin.z + 0.42);
      g.ring.position.lerpVectors(rest, before, rise);
      g.ring.rotation.set(0.12, -0.2 + ease(0.08, 0.15, p) * 0.2, Math.sin(p * 18) * 0.03 * rise);
      g.ring.scale.setScalar(1 + close * 0.9);
      g.bezel.rotation.z = ease(0.17, 0.235, p) * Math.PI * (1 - ease(0.8, 0.86, p));
      g.stoneMaterial.emissiveIntensity = 0.5 + pulse(0.2, 0.235, 0.24, 0.33, p) * 5 + pulse(0.78, 0.82, 0.84, 0.9, p) * 3;
      // The body comes apart as silver dust, and gathers again at the end.
      const gone = pulse(0.25, 0.38, 0.79, 0.91, p), dust = pulse(0.24, 0.43, 0.77, 0.93, p);
      g.realm.visible = p > 0.22 && p < 0.97;
      g.dustMaterial.uniforms.amount.value = dust;
      m.casing.opacity = m.casingOpacity * (1 - gone);
      m.hologram.uniforms.dissolve.value = 1 - gone;
      if (m.interior) m.interior.visible = gone < 0.5;
      if (m.edges) m.edges.visible = gone < 0.5;
      m.mouth.visible = gone < 0.5;
      m.lens.scale.copy(m.lensScale).multiplyScalar(Math.max(0.001, 1 - gone));
      m.palm.visible = gone < 0.5;
      g.stand.scale.setScalar(Math.max(0.001, 1 - gone));
      // Nobody home, but the clothes carry on: wandering, looking about, tipping the hat.
      const about = pulse(0.38, 0.45, 0.72, 0.8, p), walk = (p - 0.38) * 24;
      m.body.position.x += Math.sin(walk) * 0.2 * about;
      m.body.position.y += Math.abs(Math.sin(walk * 2)) * 0.045 * about;
      m.face.rotation.y += Math.sin((p - 0.38) * 34) * 0.55 * about;
      m.face.rotation.x = Math.sin((p - 0.38) * 21) * 0.1 * about;
      m.neckwear.rotation.y = Math.sin(walk * 2 + 0.6) * 0.28 * about;
      const tip = pulse(0.5, 0.54, 0.58, 0.63, p);
      m.hat.position.y += tip * 0.2 + Math.abs(Math.sin(walk * 2 + 0.3)) * 0.03 * about;
      m.hat.rotation.x = tip * 0.42;
      // The ring goes with them, as if on an unseen finger.
      const drift = pulse(0.31, 0.41, 0.72, 0.81, p), turn = (p - 0.31) * 15;
      g.ring.position.add(new THREE.Vector3(Math.sin(turn) * 0.85 * drift, Math.sin(turn * 2) * 0.26 * drift, (Math.cos(turn) * 0.28 - 0.1) * drift));
      g.windMaterial.opacity = gone * 0.22;
      g.wind.forEach(({ streak, speed, seed, size }) => {
        streak.position.x = ((p * speed * 7 + seed) % 1) * 4 - 2;
        streak.scale.x = size * (0.4 + gone);
      });
      // Colour bursts out from the ring, and Lemma is back, rather pleased with itself.
      const rush = ease(0.8, 0.91, p);
      g.shock.visible = rush > 0 && rush < 1;
      g.shock.scale.setScalar(Math.max(0.001, rush * 1.9));
      g.waveMaterial.opacity = (1 - rush) * 0.85;
      const dressed = m.hat.children.length + m.neckwear.children.length + m.facewear.children.length > 0;
      const away = gone > 0.5, back = p > 0.9;
      return { eyes: back ? [0.68, 1.02] : away ? [1.2, 1.2] : close > 0.4 ? [1.25, 1.25] : [1, 1], mouth: back ? "smile" : p > 0.14 ? "round" : "flat", gaze: p < 0.25 ? [0.01, 0.04] : away ? [Math.sin((p - 0.38) * 34) * 0.05, 0] : back ? [0.05, 0.01] : [0.02, 0.01], hidden: away && dressed };
    }
    case "true-compass": {
      // The shadow drags Lemma under and makes it its own, until the compass finds north and the light brings it back.
      if (!m.compass) return null;
      const c = m.compass;
      const lift = pulse(0, 0.07, 0.94, 1, p);
      m.held.position.lerp(new THREE.Vector3(0.78, Math.max(m.heldOrigin.y + 0.34, m.faceOrigin.y - 0.2), m.faceOrigin.z + 0.42), lift);
      m.held.rotation.y -= lift * 0.28;
      // A black pool opens, and the shadow stands up out of it.
      const spread = pulse(0.06, 0.18, 0.87, 0.96, p);
      c.under.visible = spread > 0.002;
      m.base.visible = spread < 0.3;
      c.poolMaterial.uniforms.spread.value = spread * 0.92;
      const loom = pulse(0.12, 0.3, 0.64, 0.7, p);
      c.shadow.visible = p > 0.11 && p < 0.86;
      c.figure.visible = c.outline.visible = loom > 0.005;
      c.shadow.scale.setScalar(0.62 + ease(0.12, 0.5, p) * 0.72 + Math.sin(p * 34) * 0.012);
      c.shadow.position.y = -1.0 + ease(0.12, 0.34, p) * 0.76;
      c.shadowMaterial.opacity = loom * 0.94;
      (c.outline.material as THREE.LineBasicMaterial).opacity = loom * 0.8;
      c.emberMaterial.opacity = pulse(0.2, 0.3, 0.62, 0.68, p);
      // Its hands climb Lemma, and black spreads up from where they hold.
      const grow = ease(0.16, 0.31, p) * (1 - ease(0.5, 0.56, p));
      c.tendrils.forEach(({ geometry, length, delay }) => geometry.setDrawRange(0, Math.floor(Math.max(0, Math.min(1, grow * (1 + delay) - delay)) * length / 3) * 3));
      const dark = ease(0.23, 0.39, p) * (1 - ease(0.76, 0.79, p)), gold = ease(0.68, 0.79, p) * (1 - ease(0.9, 0.975, p));
      c.veil.visible = dark > 0 || gold > 0;
      c.veilMaterial.uniforms.dark.value = dark;
      c.veilMaterial.uniforms.gold.value = gold;
      // It changes: horns, and eyes like coals.
      const horned = pulse(0.31, 0.41, 0.72, 0.8, p);
      c.horns.forEach(horn => horn.scale.setScalar(Math.max(0.001, horned)));
      c.hornMaterial.color.set("#0d0a10").lerp(GOLD_LIGHT, ease(0.69, 0.75, p));
      const ember = pulse(0.32, 0.39, 0.66, 0.7, p), glory = pulse(0.72, 0.78, 0.9, 0.96, p);
      for (const part of [...m.eyes.flatMap(eye => [eye.open, eye.happy]), ...Object.values(m.mouths)]) {
        const colour = (part.material as THREE.MeshBasicMaterial).color;
        c.part.faceColour ??= colour.clone();
        colour.copy(c.part.faceColour).lerp(EMBER, ember).lerp(GOLD_LIGHT, glory);
      }
      // It struggles, and is hauled under in jerks, eyes last.
      const struggle = pulse(0.18, 0.24, 0.45, 0.5, p);
      m.body.position.x += Math.sin(p * 170) * 0.022 * struggle;
      m.body.rotation.z += Math.sin(p * 130) * 0.035 * struggle;
      const haul = ease(0.43, 0.57, p) + Math.sin(p * 80) * 0.02 * pulse(0.43, 0.47, 0.53, 0.57, p);
      const sunk = Math.max(0, Math.min(1, haul)) * (1 - ease(0.71, 0.83, p));
      for (const part of m.shellParts) {
        part.object.scale.set(part.scale.x * (1 + sunk * 0.3), part.scale.y * Math.max(0.03, 1 - sunk), part.scale.z * (1 + sunk * 0.3));
        part.object.position.y = part.position.y - sunk * 1.02;
      }
      c.veil.scale.set(1.016 * (1 + sunk * 0.3), 1.016 * Math.max(0.03, 1 - sunk), 1.016 * (1 + sunk * 0.3));
      m.face.position.y = m.faceOrigin.y + (-0.86 - m.faceOrigin.y) * sunk;
      m.face.visible = sunk < 0.96;
      const hiddenBody = pulse(0.27, 0.36, 0.86, 0.94, p);
      if (m.interior) m.interior.visible = hiddenBody < 0.5;
      if (m.edges) m.edges.visible = hiddenBody < 0.5;
      m.hologram.uniforms.dissolve.value = 1 - hiddenBody;
      const tuck = Math.max(0.001, 1 - pulse(0.42, 0.5, 0.78, 0.86, p));
      m.hat.scale.copy(m.hatScale).multiplyScalar(tuck);
      m.neckwear.scale.setScalar(tuck);
      m.facewear.visible = sunk < 0.5;
      m.lens.scale.copy(m.lensScale).multiplyScalar(Math.max(0.001, 1 - pulse(0.46, 0.54, 0.76, 0.84, p)));
      // Alone in the dark, the needle goes wild, then stops dead on north.
      const lock = ease(0.585, 0.6, p), frenzy = ease(0.1, 0.42, p) * (1 - lock);
      c.part.spin = frenzy > 0 ? p * 120 * frenzy : 0;
      c.part.held = lock > 0.5;
      m.held.position.x += Math.sin(p * 210) * 0.008 * frenzy;
      // Its light goes down into the pool, and the pool breaks up in gold.
      const blaze = pulse(0.6, 0.635, 0.72, 0.79, p);
      c.beam.visible = blaze > 0.01;
      m.held.updateMatrix();
      const from = new THREE.Vector3(0, 0.12, 0.1).applyMatrix4(m.held.matrix), to = new THREE.Vector3(0.05, -0.98, 0.2);
      c.beam.position.copy(from);
      c.beam.quaternion.setFromUnitVectors(UP, from.clone().sub(to).normalize());
      c.beam.scale.set(0.5 + blaze * 0.9, from.distanceTo(to), 0.5 + blaze * 0.9);
      c.beamMaterial.opacity = blaze * 0.42;
      c.poolMaterial.uniforms.gold.value = ease(0.62, 0.74, p);
      c.rose.scale.setScalar(Math.max(0.001, 0.3 + ease(0.63, 0.73, p) * 0.75));
      c.rose.rotation.z = p * 2.2;
      c.roseMaterial.opacity = pulse(0.63, 0.68, 0.87, 0.95, p);
      // The shadow is torn apart, and a column of light lifts Lemma out, shining.
      const shatter = ease(0.66, 0.84, p);
      c.shards.forEach((piece, i) => {
        piece.visible = shatter > 0 && shatter < 1;
        const home = piece.userData.home as THREE.Vector3;
        piece.position.copy(home).multiplyScalar(1 + shatter * (1.2 + (i % 3) * 0.5));
        piece.rotation.set(shatter * (3 + i), shatter * (4 - i * 0.3), 0);
        piece.scale.setScalar(Math.max(0.001, 1 - shatter));
      });
      const shine = pulse(0.67, 0.74, 0.87, 0.96, p);
      c.columnMaterial.uniforms.strength.value = shine;
      c.sparkMaterial.uniforms.strength.value = shine;
      c.sparkMaterial.uniforms.rise.value = p * 9;
      m.body.position.y += pulse(0.76, 0.84, 0.9, 0.97, p) * (0.14 + Math.sin(p * 40) * 0.015);
      // The lid snaps shut on it all, the words shining, and opens again.
      c.lid.rotation.x = LID_OPEN * (1 - pulse(0.925, 0.945, 0.97, 0.995, p));
      c.plateMaterial.emissiveIntensity = pulse(0.86, 0.9, 0.925, 0.94, p) * 0.75;
      return {
        eyes: glory > 0.3 ? [1.18, 1.18] : ember > 0.4 ? [0.42, 0.42] : struggle > 0.3 ? [1.32, 1.32] : [1, 1],
        mouth: p > 0.78 ? "smile" : ember > 0.4 ? "flat" : struggle > 0.3 ? "round" : p > 0.1 ? "frown" : "flat",
        gaze: ember > 0.4 ? [0, -0.02] : struggle > 0.3 ? [Math.sin(p * 60) * 0.05, -0.05] : [0.05, -0.012], closed: p > 0.905 && p < 0.92, happy: p > 0.93,
      };
    }
    case "last-word": {
      // Lemma floods with ink, sinks into a pool, and the quill writes it back.
      if (!m.ink) return null;
      const ink = m.ink;
      const lift = pulse(0, 0.07, 0.93, 1, p), aside = pulse(0.18, 0.28, 0.88, 0.95, p);
      m.held.position.lerp(new THREE.Vector3(0.74, Math.max(m.heldOrigin.y + 0.2, m.face.position.y - 0.34), m.face.position.z + 0.34), lift);
      m.held.position.lerp(new THREE.Vector3(1.08, -0.92, 0.72), aside);
      m.held.updateMatrix();
      const inWell = new THREE.Vector3(0.075, 0.13, 0.015).applyMatrix4(m.held.matrix);
      const above = new THREE.Vector3(0.16, 1.14, 0.92);
      const head = new THREE.Vector3(0.16, m.faceOrigin.y + 0.72, 0.5);

      // Two dips, then up over Lemma's head to let one drop fall.
      const dips = p > 0.06 && p < 0.16 ? Math.abs(Math.sin((p - 0.06) / 0.1 * Math.PI * 2)) * 0.16 : 0;
      const rise = pulse(0.16, 0.22, 0.88, 0.92, p);
      ink.quill.position.copy(inWell).setY(inWell.y + dips).lerp(above, rise);
      ink.quill.rotation.set(0, 0.3 - rise * 0.3, -0.34 + rise * 0.74);
      const falling = (p - 0.22) / 0.05;
      ink.drop.visible = falling > 0 && falling < 1;
      if (ink.drop.visible) ink.drop.position.lerpVectors(above, head, falling * falling);

      // The ink runs down over the shell until only the eyes are left.
      const spread = ease(0.27, 0.42, p), clear = ease(0.73, 0.9, p);
      // In a Living Ink shell, the ink already inside rises to fill it instead.
      ink.flood.visible = !m.globe && spread > 0 && clear < 1;
      if (m.globe) m.globe.material.uniforms.rise.value = spread * (1 - clear);
      ink.floodMaterial.uniforms.level.value = clear > 0 ? -1.2 + clear * 2.4 : 1.2 - spread * 2.4;
      m.hologram.uniforms.dissolve.value = 1 - pulse(0.27, 0.4, 0.74, 0.9, p);
      if (m.edges) m.edges.visible = spread < 0.5 || clear > 0.5;
      m.mouth.visible = spread < 0.35 || clear > 0.8;
      m.facewear.visible = spread < 0.2 || clear > 0.9;
      m.lens.scale.copy(m.lensScale).multiplyScalar(Math.max(0.001, 1 - pulse(0.3, 0.4, 0.8, 0.9, p)));
      const tuck = Math.max(0.001, 1 - pulse(0.24, 0.36, 0.84, 0.93, p));
      m.hat.scale.copy(m.hatScale).multiplyScalar(tuck);
      m.neckwear.scale.setScalar(tuck);

      // Then all of it slumps into a pool, and rises again as it's written.
      const sunk = pulse(0.42, 0.53, 0.68, 0.86, p);
      for (const part of m.shellParts) {
        part.object.scale.set(part.scale.x * (1 + sunk * 0.3), part.scale.y * Math.max(0.03, 1 - sunk), part.scale.z * (1 + sunk * 0.3));
        part.object.position.y = part.position.y - sunk * 1.02;
      }
      m.face.position.y = m.faceOrigin.y + (-0.86 - m.faceOrigin.y) * sunk;
      ink.pool.scale.setScalar(Math.max(0.001, sunk * 1.28));
      const wave = ease(0.5, 0.64, p);
      ink.ripple.scale.setScalar(Math.max(0.001, wave * 1.5));
      ink.rippleMaterial.opacity = wave > 0 && wave < 1 ? (1 - wave) * 0.75 : 0;

      // The quill writes the outline in gold, and the body follows it back.
      const write = ease(0.6, 0.86, p), fade = ease(0.9, 0.96, p);
      ink.written.visible = write > 0 && fade < 1;
      ink.written.geometry.setDrawRange(0, Math.floor(ink.writtenLength * write / 3) * 3);
      ink.writingMaterial.opacity = (1 - fade) * 0.95;
      if (p > 0.56 && p < 0.9) {
        const at = ink.path.getPointAt(write % 1).setZ(0.98);
        const moveIn = ease(0.56, 0.6, p), leave = ease(0.86, 0.9, p);
        ink.quill.position.lerpVectors(above, at, moveIn).lerp(inWell, leave);
        ink.quill.rotation.set(0, 0, 0.4 + Math.sin(p * 90) * 0.1 * (1 - leave));
      } else if (p >= 0.9) ink.quill.position.copy(inWell);

      // A final flourish.
      const flourish = ease(0.87, 0.95, p);
      ink.flourish.scale.setScalar(Math.max(0.001, 0.75 + flourish * 0.75));
      ink.flourish.visible = flourish > 0 && flourish < 1;
      ink.flourishMaterial.opacity = (1 - flourish) * 0.85;
      const gone = spread > 0.5 && clear < 0.6;
      return { eyes: gone ? [1.16, 1.16] : [1, 1], mouth: p > 0.93 ? "smile" : "flat", gaze: p < 0.27 ? [0.05, 0.03] : gone ? [0, 0] : [0.02, 0.02], closed: p > 0.925 && p < 0.94, happy: p > 0.955 };
    }
    case "long-hour": {
      // The Hour Stops: Lemma stops time, turns into a clock, winds it back, and is rebuilt by the chime.
      if (!m.watch) return null;
      const watch = m.watch, skeleton = !m.revealedWorks;
      // The watch comes up beside the face, then steps aside for the dial.
      const lift = pulse(0, 0.08, 0.92, 1, p), aside = pulse(0.24, 0.36, 0.82, 0.92, p);
      m.held.position.lerp(new THREE.Vector3(0.68, Math.max(m.heldOrigin.y + 0.34, m.face.position.y - 0.12), m.face.position.z + 0.34), lift);
      m.held.position.lerp(new THREE.Vector3(1.02, -1, 0.72), aside);
      m.held.rotation.y += lift * 0.05;
      m.held.rotation.z -= lift * 0.08;
      watch.lid.rotation.y = Math.PI * 0.84 * ease(0.05, 0.1, p) * (1 - ease(0.93, 0.95, p));
      // Its second hand stutters, then stops, and the world stops with it.
      const stutter = Math.min(p, 0.12);
      watch.second.rotation.z = -Math.floor(stutter / 0.016) * TAU / 60 + (p > 0.09 && p < 0.12 ? Math.sin(p * 900) * 0.05 : 0);
      const still = pulse(0.12, 0.18, 0.8, 0.86, p);
      watch.stillness = still;
      m.body.position.y *= 1 - still;
      m.body.rotation.x *= 1 - still;
      m.body.rotation.z *= 1 - still;
      m.drainColour(pulse(0.12, 0.24, 0.8, 0.89, p));

      // The shell falls away, and the hat and neckwear fold into the mechanism.
      const open = pulse(0.24, 0.38, 0.82, 0.91, p);
      if (m.revealedWorks) m.revealedWorks.visible = open > 0.005;
      // What fills the shell would hide the gears, so it goes with it.
      if (m.interior) m.interior.visible = open < 0.5;
      // The Skeleton keeps its clear shell: its gears are already on show.
      if (!skeleton) {
        m.casing.opacity = m.casingOpacity * (1 - open);
        m.hologram.uniforms.dissolve.value = 1 - open;
        if (m.edges) m.edges.visible = open < 0.5;
      }
      m.hat.scale.copy(m.hatScale).multiplyScalar(Math.max(0.001, 1 - open));
      m.neckwear.scale.setScalar(Math.max(0.001, 1 - open));
      m.facewear.visible = open < 0.4;
      m.lens.scale.copy(m.lensScale).multiplyScalar(Math.max(0.001, 1 - pulse(0.3, 0.42, 0.84, 0.9, p)));

      // The dial appears around all of it.
      const dialIn = pulse(0.26, 0.42, 0.84, 0.92, p);
      watch.dial.visible = dialIn > 0.005;
      watch.dial.scale.setScalar(mix(0.92, 1, dialIn));
      watch.dialMaterial.opacity = dialIn * 0.92;
      watch.backingMaterial.opacity = dialIn * (skeleton ? 0.35 : 0.62);

      // Time runs backwards, gathering speed, and stops dead at twelve.
      const run = Math.min(1, Math.max(0, (p - REWIND) / (LOCK - REWIND))), sweep = run ** 3;
      watch.minute.rotation.z = REST_MINUTE * (1 - sweep) + sweep * TAU * 12;
      watch.hour.rotation.z = REST_HOUR * (1 - sweep) + sweep * TAU;
      watch.crown.rotation.y = sweep * 24;
      watch.drive = sweep * 150 * (1 - ease(0.82, 0.96, p));

      // Lemma's eyes leave its face and become the hands.
      const hands = pulse(0.38, 0.46, 0.84, 0.92, p);
      m.face.visible = hands < 0.02;
      watch.eyeHands.forEach(({ pivot, blade }, i) => {
        const side = i ? 1 : -1, length = i ? 4.1 : 2.6, width = i ? 0.55 : 0.8;
        pivot.visible = hands >= 0.02;
        pivot.position.set(side * 0.22 * (1 - hands), (m.face.position.y + 0.02) * (1 - hands), 0.985);
        pivot.rotation.z = sweep * TAU * (i ? 12 : 1) * hands;
        blade.scale.set(mix(1, width, hands), mix(1, length, hands), 0.44);
        blade.position.y = hands * (0.11 * length - 0.04);
      });

      watch.numerals.forEach(({ numeral, material }, i) => {
        // The hour hand runs backwards from twelve: XI first, XII last.
        const passed = sweep > 0 && sweep >= (12 - i) / 12;
        material.color.set(passed ? "#fff1c4" : "#b9985a");
        material.opacity = dialIn * (passed ? 1 : 0.58);
        numeral.scale.setScalar(passed ? 1.14 : 1);
      });
      // Each echo flickers up as the hand passes its hour, and is gone soon after.
      watch.echoes.forEach((echo, i) => {
        const at = (12 - i) / 12;
        echo.scale.setScalar(0.17 * pulse(at - 0.04, at, at + 0.1, at + 0.22, sweep) * (1 - ease(LOCK, LOCK + 0.05, p)));
      });

      // The lock: one hard jolt, a crack across the glass, and a beat of stillness.
      const jolt = pulse(LOCK, LOCK + 0.004, LOCK + 0.012, LOCK + 0.05, p);
      watch.dial.position.x = jolt * 0.035;
      watch.dial.rotation.z = -jolt * 0.018;
      m.held.position.x += jolt * 0.03;
      const spread = ease(LOCK, LOCK + 0.016, p), wave = ease(0.8, 0.89, p), waveReach = wave * 2;
      watch.crackMaterial.opacity = spread;
      watch.crack.forEach(({ stroke, reach }, i) => { stroke.visible = spread > i / watch.crack.length && reach > waveReach; });
      // The chime rings out, sealing the crack; colour and shell return behind it.
      watch.chime.visible = wave > 0 && wave < 1;
      watch.chime.scale.setScalar(Math.max(0.001, waveReach));
      watch.chimeMaterial.opacity = (1 - wave) * 0.9;

      const settled = p > 0.92;
      return { eyes: settled ? [1, 1] : still > 0.5 ? [1.2, 1.2] : [1.02, 1.02], mouth: p > 0.94 ? "smile" : "flat", gaze: settled ? [0.02, -0.01] : [0.05, -0.012], closed: p > 0.925 && p < 0.94, happy: p > 0.955 };
    }
    case "first-light": {
      if (!m.lantern) return null;
      const lantern = m.lantern;
      const lift = pulse(0, 0.16, 0.84, 1, p);
      m.held.position.lerp(new THREE.Vector3(0.80, Math.max(m.heldOrigin.y + 0.22, m.face.position.y - 0.22), m.face.position.z + 0.28), lift);
      m.held.rotation.z -= lift * 0.08;
      m.held.updateMatrix();
      const origin = new THREE.Vector3().applyMatrix4(m.held.matrix);
      lanternFlight(p, origin, lantern.star.position);
      lantern.star.rotation.y = Math.sin(time * 2) * 0.3;
      const flare = pulse(0.84, 0.89, 0.93, 1, p);
      lantern.star.scale.setScalar(1 + flare * 0.15);
      lantern.starMaterial.emissiveIntensity = 1.25 + flare * 1.5;
      lantern.haloMaterial.opacity = 0.10 + flare * 0.13;
      lantern.light.intensity = 0.45 + flare * 0.65;
      const trail = pulse(0.18, 0.28, 0.76, 0.87, p);
      lantern.sparks.visible = trail > 0;
      lantern.sparkMaterial.opacity = trail * 0.8;
      lantern.sparks.children.forEach((spark, i) => {
        lanternFlight(Math.max(0.16, p - (i + 1) * 0.006), origin, spark.position);
        spark.scale.setScalar((1 - i / lantern.sparks.children.length) * trail);
        spark.rotation.z = time * 2 + i;
      });
      const watching = p > 0.16 && p < 0.84;
      return { eyes: watching ? [1.2, 1.2] : [0.95, 0.95], mouth: p > 0.84 ? "smile" : watching ? "round" : "smile", gaze: watching ? [lantern.star.position.x * 0.045, lantern.star.position.y * 0.035] : [0.035, -0.025], happy: p > 0.84 };
    }
    case "coffee": {
      const lift = pulse(0.08, 0.28, 0.50, 0.68, p);
      m.held.position.lerp(new THREE.Vector3(0.23, m.face.position.y - 0.20, m.face.position.z + 0.27), lift);
      m.held.rotation.z += lift * 0.62;
      m.held.rotation.x += lift * 0.45;
      const blow = p < 0.25, sip = p >= 0.25 && p < 0.52, buzz = p >= 0.58 && p < 0.83;
      m.steam.scale.y = 1 + (blow ? Math.sin(p * 60) * 0.25 : 0);
      if (buzz) { m.body.position.x = Math.sin(p * 140) * 0.012; m.body.rotation.z += Math.sin(p * 140) * 0.018; }
      return { eyes: sip ? [0.55, 0.55] : buzz ? [1.45, 1.45] : [0.95, 0.95], mouth: blow || sip ? "round" : "smile", gaze: p > 0.83 ? [-0.04, 0] : [0.025, -0.02], happy: sip };
    }
    case "book": {
      const lift = pulse(0, 0.15, 0.82, 1, p);
      const open = pulse(0.08, 0.26, 0.78, 0.96, p);
      m.held.position.lerp(new THREE.Vector3(0.14, m.face.position.y - 0.50, m.face.position.z + 0.36), lift);
      m.held.rotation.x -= open * 0.18;
      m.held.rotation.y += lift * 0.25;
      m.bookCover.rotation.y = -Math.PI * 0.84 * open;
      m.page.visible = p > 0.32 && p < 0.58;
      m.page.rotation.y = -ease(0.32, 0.58, p) * Math.PI * 0.84;
      return { eyes: [0.85, 0.85], mouth: p > 0.78 ? "smile" : "flat", gaze: [-0.025 + Math.sin(p * 35) * 0.025, -0.045] };
    }
    case "plant": {
      const growing = pulse(0.22, 0.58, 0.78, 1, p);
      m.sprout.scale.y = 1 + growing * 1.8;
      m.sprout.rotation.z = -growing * 0.32;
      m.held.position.x += growing * 0.25;
      m.held.position.z += growing * 0.18;
      if (p > 0.08 && p < 0.30) {
        const fall = ease(0.08, 0.30, p);
        m.drop.visible = true;
        m.drop.position.set(-0.25 + fall * 1.2, 0.5 - fall * 0.8 + Math.sin(fall * Math.PI) * 0.2, 0.6);
      }
      const tickled = p > 0.54 && p < 0.72, sneeze = p >= 0.72 && p < 0.83;
      if (sneeze) {
        const burst = (p - 0.72) / 0.11;
        m.sneeze.visible = true;
        m.sneeze.position.copy(m.face.position);
        m.sneeze.children.forEach((particle, i) => particle.position.set(Math.sin(i * 2.4) * burst * 0.65, Math.cos(i * 1.7) * burst * 0.45, 0.2 + burst * 0.6));
        m.body.rotation.x += Math.sin(burst * Math.PI) * 0.17;
        m.hat.position.y += Math.sin(burst * Math.PI) * 0.16;
      }
      return { eyes: tickled ? [0.55, 0.8] : [1.05, 1.05], mouth: tickled ? "round" : sneeze ? "round" : "smile", gaze: [0.045, growing * 0.015], closed: sneeze };
    }
    case "glitch": {
      if (!m.code) return null;
      const collapse = pulse(0.12, 0.38, 0.66, 0.94, p);
      for (const [material, opacity] of m.bodyMaterials) material.opacity = opacity * (1 - collapse);
      m.hologram.uniforms.dissolve.value = 1 - collapse;
      m.code.coreMaterial.uniforms.alpha.value = 1 - collapse;
      m.code.rainMaterial.uniforms.alpha.value = collapse;
      m.code.rain.visible = collapse > 0.01;
      m.body.visible = collapse < 0.98;
      m.face.visible = collapse < 0.42;
      m.code.rain.children.forEach((column, i) => {
        column.position.y = (i % 3 - 1) * 0.1 - collapse * ((p * 3 + i * 0.17) % 1) * 0.35;
      });
      m.code.ghostEyes.visible = collapse > 0.42;
      m.code.ghostEyes.rotation.z = Math.sin(p * 16) * 0.09;
      m.code.ghostEyes.children.forEach(eye => eye.scale.y = p > 0.50 && p < 0.53 ? 0.12 : 1);
      return { eyes: [1.25, 1.25], mouth: p > 0.85 ? "smile" : "round", gaze: [Math.sin(p * 14) * 0.04, 0] };
    }
  }
}

function lanternFlight(progress: number, origin: THREE.Vector3, target: THREE.Vector3) {
  const angle = ease(0.28, 0.72, progress) * Math.PI * 2;
  target.set(Math.cos(angle) * 1.12, 0.32 + Math.sin(angle) * 1.04, 1.05);
  if (progress < 0.28) target.lerpVectors(origin, target, ease(0.16, 0.28, progress));
  else if (progress > 0.72) target.lerp(origin, ease(0.72, 0.86, progress));
}

// ---------- Event Horizon ----------

const STAR_HOT = new THREE.Color("#dff1ff"), STAR_COOL = new THREE.Color("#7cc4ff"), CORONA = new THREE.Color("#9fd4ff"), STARLIGHT = new THREE.Color("#bfe0ff");
const GIANT_HOT = new THREE.Color("#ffd27a"), GIANT_COOL = new THREE.Color("#ff3d17"), GIANT_CORONA = new THREE.Color("#ff5a24");
const NOVA = new THREE.Color("#ffffff"), NOVA_PINK = new THREE.Color("#ffb0dc"), REBORN = new THREE.Color("#a9dcff");
const scratch = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), m: new THREE.Matrix4(), n: new THREE.Matrix4() };

/** A point held in the hand, in the root's space, where the star and the black hole live. */
function inRoot(m: CompanionModel, local: THREE.Vector3) {
  m.held.updateMatrix(); m.body.updateMatrix(); m.idleBody.updateMatrix();
  return local.applyMatrix4(m.held.matrix).applyMatrix4(m.body.matrix).applyMatrix4(m.idleBody.matrix);
}

/** The star asleep in its cradle, and nothing of the rest. */
function restHorizon(m: CompanionModel, time: number) {
  const hz = m.horizon!;
  hz.star.position.copy(inRoot(m, scratch.a.set(0, 0.02, 0)));
  hz.star.scale.setScalar(1 + Math.sin(time * 2.4) * 0.04);
  hz.coreMaterial.uniforms.time.value = time;
  hz.coreMaterial.uniforms.hot.value.copy(STAR_HOT);
  hz.coreMaterial.uniforms.cool.value.copy(STAR_COOL);
  hz.corona.material.uniforms.tint.value.copy(CORONA);
  hz.corona.material.uniforms.strength.value = 0.72 + Math.sin(time * 2.1) * 0.1 + Math.sin(time * 5.3) * 0.04;
  hz.flare.material.uniforms.strength.value = 0.85;
  hz.light.color.copy(STARLIGHT);
  hz.light.intensity = 0.35;
  hz.light.position.copy(hz.star.position);
  hz.gimbal.rotation.set(Math.sin(time * 0.3) * 0.2, time * 0.25, 0);
  hz.rings.forEach((ring, i) => { ring.rotation.y = i * 1.1 + time * (0.45 + i * 0.3); });
  hz.sky.visible = hz.flash.mesh.visible = hz.debris.mesh.visible = hz.remnant.visible = hz.hole.visible = hz.inflow.mesh.visible = false;
  hz.shocks.forEach(ring => { ring.visible = false; });
  hz.ripple.visible = false;
  m.hat.scale.copy(m.hatScale);
  m.hat.rotation.x = m.hat.rotation.y = 0;
  m.neckwear.position.copy(m.neckOrigin);
  m.neckwear.scale.setScalar(1);
  m.neckwear.rotation.x = m.neckwear.rotation.y = 0;
  m.facewear.position.copy(m.facewearOrigin);
  m.facewear.scale.setScalar(1);
  m.facewear.rotation.set(0, 0, 0);
}

/**
 * Ten seconds: the star swells into a red giant, collapses and goes supernova, and
 * what's left is a black hole. Ripples rush in towards it, it tears off what Lemma
 * is wearing, then swallows Lemma whole. A beat of nothing, and it spits Lemma back
 * out, spinning, gives everything back, evaporates in a flash, and a new star is born.
 */
function performHorizon(m: CompanionModel, p: number, time: number): PerformanceFace {
  const hz = m.horizon!;
  const lift = pulse(0, 0.06, 0.93, 1, p);
  m.held.position.lerp(scratch.a.set(0.9, Math.max(m.heldOrigin.y + 0.16, m.faceOrigin.y - 0.34), m.faceOrigin.z + 0.28), lift);
  m.held.rotation.y -= lift * 0.2;
  const cradle = inRoot(m, new THREE.Vector3(0, 0.02, 0));
  const burn = new THREE.Vector3(0.72, m.faceOrigin.y + 0.42, m.faceOrigin.z + 0.62);
  const sink = new THREE.Vector3(1.0, m.faceOrigin.y + 0.5, m.faceOrigin.z + 0.85);

  // 1. Red giant, collapse.
  const out = ease(0.04, 0.11, p), swell = ease(0.06, 0.18, p), shudder = pulse(0.14, 0.18, 0.19, 0.21, p), collapse = ease(0.192, 0.212, p);
  const reborn = ease(0.78, 0.83, p), home = ease(0.82, 0.92, p);
  const gone = p >= 0.212 && p < 0.78;
  hz.star.position.copy(p < 0.78 ? scratch.b.lerpVectors(cradle, burn, out) : scratch.b.lerpVectors(sink, cradle, home));
  hz.star.position.x += Math.sin(p * 620) * 0.022 * shudder;
  hz.star.position.y += Math.cos(p * 540) * 0.018 * shudder;
  const breathe = 1 + Math.sin(p * 70) * 0.07 * swell;
  hz.star.scale.setScalar(gone ? 0.001 : p < 0.78 ? Math.max(0.001, (1 + swell * 3.1) * breathe * (1 - collapse * 0.985)) : Math.max(0.001, reborn * (1 + pulse(0.78, 0.8, 0.82, 0.85, p) * 0.6)));
  hz.coreMaterial.uniforms.time.value = time * (1 + swell * 2);
  const heat = p < 0.78 ? swell : 0;
  hz.coreMaterial.uniforms.hot.value.copy(STAR_HOT).lerp(GIANT_HOT, heat);
  hz.coreMaterial.uniforms.cool.value.copy(STAR_COOL).lerp(GIANT_COOL, heat);
  hz.corona.material.uniforms.tint.value.copy(CORONA).lerp(GIANT_CORONA, heat);
  hz.corona.material.uniforms.strength.value = 0.75 + heat * 0.45 + shudder * Math.abs(Math.sin(p * 300)) * 0.4;
  hz.flare.material.uniforms.strength.value = 0.85 + collapse * 2;
  hz.rings.forEach((ring, i) => { ring.rotation.y = i * 1.1 + time * (0.45 + i * 0.3) + swell * p * (30 + i * 12); });

  // 2. Supernova.
  const boom = ease(0.212, 0.3, p);
  const novaFlash = pulse(0.208, 0.215, 0.222, 0.27, p), deathFlash = pulse(0.752, 0.762, 0.775, 0.82, p);
  hz.flash.mesh.visible = novaFlash > 0.001 || deathFlash > 0.001;
  hz.flash.mesh.position.copy(deathFlash > 0.001 ? sink : burn);
  hz.flash.mesh.scale.setScalar(deathFlash > 0.001 ? 0.4 + ease(0.752, 0.8, p) * 2.4 : 0.3 + ease(0.21, 0.25, p) * 3.4);
  hz.flash.material.uniforms.strength.value = Math.max(novaFlash * 0.9, deathFlash * 0.8);
  hz.flash.material.uniforms.tint.value.copy(deathFlash > 0.001 ? REBORN : NOVA).lerp(NOVA_PINK, deathFlash > 0.001 ? 0 : ease(0.23, 0.29, p) * 0.6);
  hz.shocks.forEach((ring, i) => {
    const wave = i ? ease(0.22, 0.32, p) : boom;
    ring.visible = wave > 0 && wave < 1;
    ring.position.copy(burn);
    ring.scale.setScalar(0.05 + Math.pow(wave, 0.65) * (i ? 1.9 : 2.6));
    hz.shockMaterials[i].opacity = (1 - wave) * 0.85;
  });
  const formed = ease(0.27, 0.34, p) * (1 - ease(0.735, 0.77, p));
  const holeAt = scratch.c.lerpVectors(burn, sink, ease(0.29, 0.38, p));
  const reclaim = ease(0.31, 0.44, p);
  hz.debris.mesh.visible = p > 0.21 && p < 0.46;
  if (hz.debris.mesh.visible) {
    const thrown = 1 - Math.pow(1 - boom, 3);
    hz.debris.material.uniforms.opacity.value = (1 - ease(0.4, 0.46, p)) * (0.6 + 0.4 * (1 - boom));
    hz.shards.forEach(({ dir, speed, size }, i) => {
      const flung = scratch.a.copy(burn).addScaledVector(dir, speed * thrown * 0.95);
      const k = reclaim * reclaim, twist = k * 5 + i;
      flung.lerp(holeAt, k);
      flung.x += Math.cos(twist) * Math.sin(k * Math.PI) * 0.2;
      flung.y += Math.sin(twist) * Math.sin(k * Math.PI) * 0.12;
      const heading = reclaim > 0.02 ? Math.atan2(holeAt.y - flung.y, holeAt.x - flung.x) : Math.atan2(dir.y, dir.x);
      hz.debris.place(i, flung.x, flung.y, flung.z, size, heading, reclaim > 0.02 ? 2 + reclaim * 7 : 2 + (1 - boom) * 9);
    });
    hz.debris.commit();
  }
  hz.remnant.visible = p > 0.215 && p < 0.46;
  hz.remnant.position.lerpVectors(burn, holeAt, reclaim);
  hz.remnant.scale.setScalar(Math.max(0.001, (0.25 + ease(0.215, 0.34, p) * 1.05) * (1 - reclaim * 0.88)));
  hz.remnant.rotation.z = p * 3 + reclaim * reclaim * 9;
  hz.remnantMaterial.uniforms.time.value = time;
  hz.remnantMaterial.uniforms.strength.value = pulse(0.215, 0.27, 0.38, 0.46, p) * 0.95;
  hz.remnantMaterial.uniforms.swirl.value = reclaim * 2.5;

  // 3. The dark sky, its stars bent round the hole.
  const night = pulse(0.22, 0.32, 0.76, 0.86, p);
  hz.sky.visible = night > 0.001;
  if (hz.sky.visible) {
    hz.voidMaterial.uniforms.strength.value = night;
    hz.voidMaterial.uniforms.centre.value.set(holeAt.x, holeAt.y);
    hz.skyStars.material.uniforms.time.value = time;
    hz.skyStars.material.uniforms.opacity.value = night;
    const reach = 0.42 * formed;
    hz.skyPlaces.forEach(({ x, y, size }, i) => {
      const dx = x - holeAt.x, dy = y - holeAt.y, r = Math.max(0.05, Math.hypot(dx, dy)), bent = r + (reach * reach) / r;
      hz.skyStars.place(i, holeAt.x + dx / r * bent, holeAt.y + dy / r * bent, 0, size * (1 + (reach / r) * 0.8));
    });
    hz.skyStars.commit();
  }

  // 4. The pull, the swallow, and the spit.
  const pull = ease(0.33, 0.48, p) * (1 - ease(0.66, 0.72, p));
  const suck = ease(0.47, 0.57, p), spit = ease(0.64, 0.73, p);
  const inside = suck >= 1 && spit <= 0;
  // It gulps as Lemma goes in, churns while Lemma is inside, and heaves to spit it out.
  const gulp = pulse(0.53, 0.57, 0.59, 0.64, p) * 0.06 + (inside ? Math.sin(p * 160) * 0.012 : 0) + pulse(0.62, 0.645, 0.65, 0.68, p) * 0.07;
  hz.hole.visible = formed > 0.001;
  hz.hole.position.copy(holeAt);
  const size = formed * (0.15 + pull * 0.1 + gulp);
  hz.hole.scale.setScalar(Math.max(0.001, size));
  for (const material of [hz.diskMaterial, hz.lensMaterial]) {
    material.uniforms.time.value = time * (1 + pull);
    material.uniforms.strength.value = formed * (0.75 + pull * 0.35 + gulp * 4);
  }
  hz.photonMaterial.opacity = formed * (0.75 + Math.sin(p * 120) * 0.1);
  hz.einstein.material.uniforms.strength.value = formed * (0.22 + pull * 0.18);
  hz.light.intensity = gone ? 6 * novaFlash + formed * (0.9 + pull * 0.8) + 3 * deathFlash : 0.35 + heat * 1.7;
  hz.light.color.copy(gone ? (formed > 0.2 ? GIANT_HOT : NOVA) : STARLIGHT).lerp(GIANT_COOL, gone ? 0 : heat * 0.6);
  hz.light.position.copy(gone ? (formed > 0.2 ? holeAt : burn) : hz.star.position);
  // Ripples rush in while it pulls, and burst outward as it spits.
  const inward = pulse(0.34, 0.4, 0.56, 0.6, p), outward = pulse(0.635, 0.655, 0.72, 0.78, p);
  hz.ripple.visible = inward > 0.001 || outward > 0.001;
  hz.ripple.position.copy(holeAt);
  hz.ripple.scale.setScalar(outward > inward ? 1.3 : 1);
  hz.rippleMaterial.uniforms.outward.value = outward > inward ? 1 : 0;
  hz.rippleMaterial.uniforms.phase.value = outward > inward ? (p - 0.635) * 7 : time * 0.9;
  hz.rippleMaterial.uniforms.strength.value = Math.max(inward * 0.85, outward);

  hz.inflow.mesh.visible = pull > 0.01 && p < 0.74;
  if (hz.inflow.mesh.visible) {
    hz.inflow.material.uniforms.opacity.value = Math.min(1, pull * 1.4);
    const fromLemma = ease(0.4, 0.5, p) * (1 - suck);
    hz.fallers.forEach(({ r0, a0, speed, seed, z, size: grain }, i) => {
      const u = (time * speed * 0.55 + seed) % 1;
      let x: number, y: number, depth: number, heading: number;
      if (i % 4 === 0) {
        const start = scratch.a.set(0.45 + Math.sin(a0) * 0.25, m.faceOrigin.y + Math.cos(a0) * 0.45, 0.7 + Math.cos(a0 * 2) * 0.2);
        const k = Math.pow(u, 1.5), twist = u * 6 + a0;
        x = start.x + (holeAt.x - start.x) * k + Math.cos(twist) * Math.sin(u * Math.PI) * 0.14;
        y = start.y + (holeAt.y - start.y) * k + Math.sin(twist) * Math.sin(u * Math.PI) * 0.1;
        depth = start.z + (holeAt.z - start.z) * k;
        heading = Math.atan2(holeAt.y - y, holeAt.x - x);
        hz.inflow.paint(i, "#8fe6ff", Math.sin(u * Math.PI) * fromLemma * 1.3);
      } else {
        const r = size * 1.25 + r0 * Math.pow(1 - u, 1.7) * (0.65 + 0.35 * pull);
        const a = a0 + 1.6 / (r + 0.12) + time * 0.5;
        x = holeAt.x + Math.cos(a) * r;
        y = holeAt.y + Math.sin(a) * r * 0.55;
        depth = holeAt.z + z * (1 - u);
        heading = a + Math.PI / 2 + 0.35;
        hz.inflow.paint(i, i % 3 ? "#ffd7a3" : i % 2 ? "#ffffff" : "#b9d9ff", Math.sin(u * Math.PI) * 1.2);
      }
      hz.inflow.place(i, x, y, depth, grain, heading, 2.5 + u * 9);
    });
    hz.inflow.commit();
  }

  // Lemma: blown back, dragged and stretched (wobbling as each ripple passes), swallowed, spat out.
  const blast = pulse(0.21, 0.222, 0.26, 0.33, p);
  const tug = pull * (0.82 + 0.18 * Math.sin(p * 37)) * (1 - suck);
  const wobble = 1 + Math.sin(time * 14) * 0.035 * inward * (1 - suck);
  m.body.position.x += -0.2 * blast + 0.34 * tug + Math.sin(p * 260) * 0.014 * pull * (1 - suck);
  m.body.position.y += 0.13 * tug;
  m.body.position.z += -0.1 * blast + 0.06 * tug;
  m.body.scale.set((1 + 0.34 * tug) * wobble, (1 - 0.1 * tug) / wobble, 1 - 0.08 * tug);
  m.hat.rotation.x = -blast * 0.35;
  m.idleBody.updateMatrix();
  const holeInParent = holeAt.clone().applyMatrix4(scratch.n.copy(m.idleBody.matrix).invert());
  const home0 = scratch.a.copy(m.body.position);
  if (suck > 0 && spit < 1) {
    // In: an accelerating spiral down into the dark, stretched thin and spinning.
    const k = suck * suck, s = spit, back = s > 0 ? 1 - Math.pow(1 - s, 3) : 0;
    const swirl = Math.sin(k * Math.PI) * 0.32 * (1 - back), turn = k * 7 - back * 5;
    m.body.position.lerpVectors(home0, holeInParent, k * (1 - back));
    m.body.position.x += Math.cos(turn) * swirl;
    m.body.position.y += Math.sin(turn) * swirl * 0.7;
    const shrink = s > 0 ? Math.max(0.02, Math.min(1.12, back * 1.12 - Math.max(0, back - 0.9) * 1.2)) : Math.max(0.02, 1 - k * 0.98);
    const stretch = 1 + Math.sin(k * Math.PI) * 1.4 * (1 - s) + Math.sin(back * Math.PI) * 0.5;
    m.body.scale.set(shrink * stretch, shrink / Math.sqrt(stretch), shrink);
    // Whole turns only, so it comes out facing the right way.
    m.body.rotation.z = s > 0 ? -(1 - back) * 2 * TAU : -k * 2 * TAU;
    m.body.visible = !inside;
  }

  // What it wears goes first, torn off piece by piece, and comes back last.
  m.body.updateMatrix();
  const toBody = scratch.m.multiplyMatrices(m.idleBody.matrix, m.body.matrix).invert();
  const holeInBody = holeAt.clone().applyMatrix4(toBody);
  m.face.updateMatrix();
  const holeInFace = holeInBody.clone().applyMatrix4(scratch.n.copy(m.face.matrix).invert());
  const giveBack = ease(0.71, 0.8, p);
  const swallow = (object: THREE.Object3D, origin: THREE.Vector3, target: THREE.Vector3, baseScale: THREE.Vector3 | number, from: number, to: number, twist: number) => {
    const k = ease(from, to, p) * (1 - giveBack);
    if (k <= 0) return;
    // While Lemma itself is in flight, its things stay tucked away with it.
    const e = suck > 0 && giveBack <= 0 ? 1 : k * k;
    object.position.lerpVectors(origin, target, e);
    const a = k * 9 + twist, r = Math.sin(k * Math.PI) * 0.24;
    object.position.x += Math.cos(a) * r;
    object.position.y += Math.sin(a) * r * 0.6;
    object.rotation.x = k * 7 + twist;
    object.rotation.y = k * 4;
    const shrink = Math.max(0.001, 1 - e * 0.97);
    if (typeof baseScale === "number") object.scale.setScalar(baseScale * shrink);
    else object.scale.copy(baseScale).multiplyScalar(shrink);
    object.scale.x *= 1 + Math.sin(k * Math.PI) * 0.9;
  };
  swallow(m.hat, m.hatOrigin, holeInBody, m.hatScale, 0.37, 0.45, 0);
  swallow(m.neckwear, m.neckOrigin, holeInBody, 1, 0.4, 0.47, 2);
  swallow(m.facewear, m.facewearOrigin, holeInFace, 1, 0.42, 0.48, 4);

  const struggling = p > 0.36 && p < 0.47;
  const falling = suck > 0 && suck < 1;
  const dizzy = p > 0.68 && p < 0.84;
  const flashed = p > 0.21 && p < 0.24;
  return {
    eyes: falling ? [1.5, 1.5] : struggling ? [1.42 + Math.sin(p * 90) * 0.06, 1.42 + Math.cos(p * 80) * 0.06] : dizzy ? [0.55 + Math.max(0, Math.sin(p * 60)) * 0.6, 1.15 - Math.max(0, Math.sin(p * 60)) * 0.6] : p > 0.24 && p < 0.36 ? [1.28, 1.28] : swell > 0.1 && p < 0.21 ? [1.2 + shudder * 0.2, 1.2 + shudder * 0.2] : [1.04, 1.04],
    mouth: p > 0.88 ? "smile" : falling || struggling || shudder > 0.2 ? "round" : dizzy ? "flat" : flashed ? "flat" : p > 0.06 && p < 0.78 ? "round" : "smile",
    gaze: struggling || falling ? [0.06 + Math.sin(p * 70) * 0.012, 0.035] : dizzy ? [Math.sin(p * 40) * 0.04, Math.cos(p * 40) * 0.02] : p < 0.78 ? [0.055, 0.03 + swell * 0.02] : [0.03, 0.01],
    closed: flashed || (p > 0.92 && p < 0.935),
    happy: p > 0.94,
  };
}

// ---------- The Club of Hercules ----------

const LION_START = new THREE.Vector3(2.7, -1.22, 0.45), LION_MARK = new THREE.Vector3(2.05, -1.22, 0.45), LION_STRIKE = new THREE.Vector3(1.9, -1.0, 0.5);
const IMPACT = new THREE.Vector3(1.42, -0.4, 0.62), SKY_HIGH = new THREE.Vector3(0, 3.8, 0), SKY_GONE = new THREE.Vector3(0.4, 4.4, -0.6);

/** The club in hand, and none of the rest. */
function restClub(m: CompanionModel) {
  const c = m.club!;
  c.lion.visible = c.pelt.visible = c.globe.visible = c.night.visible = false;
  c.flash.mesh.visible = c.rays.mesh.visible = c.shock.visible = c.sparks.mesh.visible = false;
  m.hat.visible = true;
  m.hat.scale.copy(m.hatScale);
}

/** Where the top of Lemma's head is, in the root's space. */
function headTop(m: CompanionModel) {
  m.body.updateMatrix(); m.idleBody.updateMatrix();
  return scratch.c.set(0, m.hatOrigin.y + 0.14 * m.hatScale.y, 0).applyMatrix4(m.body.matrix).applyMatrix4(m.idleBody.matrix);
}

/**
 * Ten seconds, two labours. The Nemean Lion runs in and leaps, Lemma swings the club, and
 * the lion bursts into gold, its pelt landing on Lemma's head as a hood. The sky goes
 * dark and the heavens come down on Lemma (as they did on Hercules, holding them for
 * Atlas): it sags and wobbles under them, then heaves them back up into the sky. The pelt
 * fades, the hat comes back, and Lemma raises the club in triumph.
 */
function performClub(m: CompanionModel, p: number, time: number): PerformanceFace {
  const c = m.club!;
  // The club: hefted, wound back, swung, and raised at the end.
  const ready = pulse(0, 0.06, 0.9, 0.97, p);
  const wind = ease(0.17, 0.225, p) * (1 - ease(0.225, 0.248, p));
  const swing = ease(0.225, 0.25, p) * (1 - ease(0.3, 0.42, p));
  const triumph = pulse(0.84, 0.88, 0.94, 0.99, p);
  m.held.position.y += ready * 0.1 + triumph * 0.32;
  m.held.position.x += swing * 0.1;
  m.held.rotation.z += ready * 0.12 + wind * 1.0 - swing * 1.3 + triumph * 0.5;
  m.held.rotation.x -= swing * 0.25;

  // The lion: runs in, crouches, leaps, and bursts into gold as the club lands.
  const run = ease(0.06, 0.15, p), crouch = pulse(0.15, 0.175, 0.19, 0.2, p), leap = ease(0.19, 0.25, p), gone = ease(0.25, 0.27, p);
  c.lion.visible = p > 0.06 && p < 0.27;
  if (c.lion.visible) {
    if (p < 0.19) c.lion.position.lerpVectors(LION_START, LION_MARK, run);
    else { c.lion.position.lerpVectors(LION_MARK, LION_STRIKE, leap); c.lion.position.y += Math.sin(leap * Math.PI) * 0.5; }
    c.lion.scale.set(1, 1 - crouch * 0.2, 1).multiplyScalar(1.35 * Math.max(0.001, 1 - gone));
    c.lion.rotation.set(0, gone * 6, p < 0.19 ? 0 : -0.45 * (1 - leap) + 0.3 * leap);
    const running = p < 0.15 ? 1 : 0;
    c.legs.forEach((hip, i) => {
      const front = i < 2;
      hip.rotation.z = running ? Math.sin(time * 16 + (front ? 0 : Math.PI) + (i % 2) * 0.6) * 0.7
        : p < 0.19 ? (front ? 0.5 : -0.5) * crouch : (front ? -1.1 : 0.9) * Math.sin(Math.min(1, leap * 1.4) * Math.PI * 0.5);
    });
    c.lionHead.rotation.z = Math.sin(time * 10) * 0.08 * running;
  }
  // The blow: a flash, a ring and sparks of gold.
  const hit = pulse(0.247, 0.253, 0.265, 0.33, p), ring = ease(0.25, 0.34, p), thrown = ease(0.25, 0.42, p);
  c.flash.mesh.visible = hit > 0.001 || triumph > 0.2;
  c.flash.mesh.position.copy(hit > 0.001 ? IMPACT : inRoot(m, scratch.a.set(0.12, 0.62, 0)));
  c.flash.mesh.scale.setScalar(hit > 0.001 ? 0.6 + ring * 1.6 : 0.35 + Math.sin(time * 6) * 0.05);
  c.flash.material.uniforms.strength.value = hit > 0.001 ? hit : pulse(0.86, 0.89, 0.93, 0.97, p) * 0.8;
  c.flash.material.uniforms.turn.value = time;
  c.shock.visible = ring > 0 && ring < 1;
  c.shock.position.copy(IMPACT);
  c.shock.scale.setScalar(0.1 + ring * 1.3);
  (c.shock.material as THREE.MeshBasicMaterial).opacity = (1 - ring) * 0.8;
  c.sparks.mesh.visible = thrown > 0 && thrown < 1;
  if (c.sparks.mesh.visible) {
    c.sparkDirs.forEach(({ x, y, speed, size }, i) => {
      const d = (1 - Math.pow(1 - thrown, 2.5)) * speed;
      c.sparks.place(i, IMPACT.x + x * d, IMPACT.y + y * d - thrown * thrown * 0.5, IMPACT.z + 0.05, size * (1 - thrown * 0.6));
      c.sparks.paint(i, i % 3 ? "#ffd27a" : "#fff4d0", (1 - thrown) * 1.4);
    });
    c.sparks.material.uniforms.time.value = time;
    c.sparks.commit();
  }

  // The heavens: the sky darkens, the globe comes down, Lemma sags under it, and heaves it back up.
  const night = pulse(0.32, 0.4, 0.7, 0.8, p);
  c.night.visible = night > 0.001;
  c.nightMaterial.uniforms.strength.value = night;
  c.nightMaterial.uniforms.time.value = time;
  const hold = ease(0.448, 0.465, p) * (1 - ease(0.6, 0.64, p));
  const strain = hold * (0.8 + 0.2 * Math.sin(p * 90));
  const push = pulse(0.6, 0.635, 0.66, 0.72, p), landed = pulse(0.445, 0.452, 0.47, 0.52, p);
  const wobble = Math.sin(time * 9) * 0.03 * hold;
  m.body.scale.set(1 + 0.14 * strain + wobble - 0.07 * push, 1 - 0.2 * strain - wobble + 0.17 * push, 1 + 0.1 * strain);
  m.body.position.y += -0.12 * landed - 0.08 * strain + 0.08 * push;
  m.body.position.x += Math.sin(time * 7) * 0.025 * hold + Math.sin(p * 900) * 0.008 * pulse(0.08, 0.1, 0.18, 0.2, p);
  const fall = ease(0.35, 0.45, p), rise = ease(0.635, 0.79, p);
  c.globe.visible = p > 0.345 && p < 0.79;
  if (c.globe.visible) {
    const resting = scratch.b.copy(headTop(m)).add(scratch.a.set(0, 0.6, 0));
    if (p < 0.45) c.globe.position.lerpVectors(SKY_HIGH, resting, fall * fall);
    else if (p < 0.635) c.globe.position.copy(resting);
    else c.globe.position.lerpVectors(resting, SKY_GONE, rise * rise);
    c.globe.rotation.set(0.2, time * 0.35, 0.1 + wobble * 2);
    c.globe.scale.setScalar(1 - rise * 0.5);
    c.globeMaterial.uniforms.time.value = time;
  }
  const burst = pulse(0.62, 0.645, 0.67, 0.76, p);
  c.rays.mesh.visible = burst > 0.001;
  c.rays.mesh.position.copy(c.globe.position);
  c.rays.mesh.position.z -= 0.3;
  c.rays.mesh.scale.setScalar(0.7 + ease(0.62, 0.76, p) * 0.8);
  c.rays.material.uniforms.strength.value = burst;
  c.rays.material.uniforms.turn.value = time * 0.6;

  // The pelt: thrown from the blow onto Lemma's head, worn, and faded away at the end.
  const fly = ease(0.26, 0.32, p), off = ease(0.8, 0.88, p);
  c.pelt.visible = p > 0.26 && p < 0.88;
  m.hat.visible = !(p > 0.315 && p < 0.875);
  if (c.pelt.visible) {
    m.body.updateMatrix(); m.idleBody.updateMatrix();
    const from = scratch.a.copy(IMPACT).applyMatrix4(scratch.n.multiplyMatrices(m.idleBody.matrix, m.body.matrix).invert());
    c.pelt.position.lerpVectors(from, m.hatOrigin, fly);
    c.pelt.position.y += Math.sin(fly * Math.PI) * 0.35;
    const bounce = 1 + pulse(0.32, 0.333, 0.34, 0.37, p) * 0.15;
    c.pelt.scale.copy(m.hatScale).multiplyScalar(Math.max(0.001, (0.35 + 0.65 * fly) * (1 - off) * bounce));
    c.pelt.rotation.set(0, (1 - fly) * TAU, 0);
  }
  if (p > 0.86 && p < 0.92) m.hat.scale.copy(m.hatScale).multiplyScalar(Math.max(0.001, ease(0.86, 0.92, p)));

  const spotting = p > 0.09 && p < 0.25, braced = p > 0.17 && p < 0.25, struck = p > 0.25 && p < 0.27;
  const looking = p > 0.34 && p < 0.45, holding = hold > 0.2, heave = push > 0.3;
  return {
    eyes: struck ? [1, 1] : braced ? [0.75, 0.75] : spotting ? [1.32, 1.32] : looking ? [1.3, 1.3] : heave ? [1.25, 1.25] : holding ? [0.45 + Math.sin(p * 80) * 0.08, 0.5 - Math.sin(p * 80) * 0.08] : [1.02, 1.02],
    mouth: triumph > 0.2 || p > 0.27 && p < 0.33 ? "smile" : spotting || looking ? "round" : holding ? "frown" : heave ? "round" : "smile",
    gaze: spotting ? [0.07, -0.01] : looking ? [0, 0.07] : holding ? [Math.sin(p * 40) * 0.02, 0.04] : [0.03, 0.01],
    closed: struck,
    happy: p > 0.86,
  };
}

// ---------- The Eagle Standard ----------

/** The standard in hand, its eagle perched, and Lemma unsinged. */
function restEagle(m: CompanionModel) {
  const e = m.eagle!;
  e.flyer.eagle.visible = e.trail.mesh.visible = e.lightning.visible = e.flash.mesh.visible = e.landing.mesh.visible = e.storm.visible = false;
  e.xray.visible = e.char.visible = e.sparks.mesh.visible = e.stuck.visible = e.carry.visible = false;
  e.puffs.forEach(puff => { puff.mesh.visible = false; });
  e.flakes.forEach(flake => { flake.mesh.visible = false; });
  e.perched.eagle.visible = true;
  e.perched.eagle.rotation.set(0, 0, 0);
  e.perched.head.rotation.set(0, 0, 0);
  e.perched.wings.forEach(wing => { wing.rotation.set(0, 0, 0); });
  e.perched.bolt.scale.setScalar(1);
  e.gold.emissiveIntensity = 0.4;
  e.wind.value = 1;
}

/** The beats of the animation, as fractions of its twelve seconds. */
const EAGLE = { launch: 0.1, land: 0.3, leave: 0.555, strike: 0.6, grab: 0.73, grabbed: 0.78, home: 0.9 };
const eagleScratch = { perch: new THREE.Vector3(), wreath: new THREE.Vector3(), head: new THREE.Vector3(), seat: new THREE.Vector3(), at: new THREE.Vector3(), ahead: new THREE.Vector3() };
const HOVER = new THREE.Vector3(-0.75, 1.3, 0.5);
const smooth = (u: number) => { const t = Math.max(0, Math.min(1, u)); return t * t * (3 - 2 * t); };

/** Where the flying eagle is at `p`, in the root's space: a showy swoop, down onto Lemma's head, off again, a hover, a swoop for the bolt, and home. */
function eagleAt(p: number, perch: THREE.Vector3, seat: THREE.Vector3, head: THREE.Vector3, out: THREE.Vector3) {
  if (p <= EAGLE.launch) return out.copy(perch);
  if (p < EAGLE.land) {
    const swoop = new THREE.CatmullRomCurve3([perch.clone(), new THREE.Vector3(1.3, 0.85, 0.7), new THREE.Vector3(0.4, 1.35, 1.0), new THREE.Vector3(-1.1, 0.95, 0.7), new THREE.Vector3(-0.7, 1.35, 0.4), seat.clone().add(new THREE.Vector3(0, 0.45, 0.1)), seat.clone()]);
    return swoop.getPointAt(smooth((p - EAGLE.launch) / (EAGLE.land - EAGLE.launch)) * 0.8 + ((p - EAGLE.launch) / (EAGLE.land - EAGLE.launch)) * 0.2, out);
  }
  if (p < EAGLE.leave) return out.copy(seat);
  if (p < EAGLE.strike + 0.01) {
    const u = (p - EAGLE.leave) / (EAGLE.strike + 0.01 - EAGLE.leave), getaway = 1 - (1 - Math.min(1, u * 1.6)) ** 3;
    return out.lerpVectors(seat, HOVER, getaway);
  }
  if (p < EAGLE.grab) {
    const flinch = Math.max(0, Math.sin(smooth((p - EAGLE.strike) / 0.06) * Math.PI));
    return out.copy(HOVER).add(new THREE.Vector3(-0.1 * flinch, Math.sin(p * 120) * 0.02 + 0.12 * flinch, 0));
  }
  const above = head.clone().add(new THREE.Vector3(0.05, 0.25, 0.1));
  if (p < EAGLE.grabbed) return out.lerpVectors(HOVER, above, smooth((p - EAGLE.grab) / (EAGLE.grabbed - EAGLE.grab)));
  const home = new THREE.CatmullRomCurve3([above, new THREE.Vector3(0.75, 1.2, 0.8), new THREE.Vector3(1.35, 0.75, 0.2), new THREE.Vector3(0.65, 0.85, 0.9), perch.clone().add(new THREE.Vector3(0, 0.2, 0.15)), perch.clone()]);
  return home.getPointAt(smooth((p - EAGLE.grabbed) / (EAGLE.home - EAGLE.grabbed)), out);
}

/**
 * Twelve seconds of cartoon. The eagle on the standard comes alive and launches into a showy
 * swoop with a barrel roll, then lands on Lemma's head and pecks it, twice. Storm clouds
 * gather overhead; the eagle looks up, and bolts. Jupiter's thunderbolt comes plunging down
 * and hits Lemma instead: it flickers into an X-ray of its cartoon skeleton and is left
 * charred black, blinking through the soot, smoke pouring out of it and the bolt stuck in its
 * head. The eagle swoops back to pluck the bolt away, Lemma shakes the soot off, and the eagle
 * glides home, the standard blazing gold and its banner snapping in the wind.
 */
function performEagle(m: CompanionModel, p: number, time: number): PerformanceFace {
  const e = m.eagle!, { perch, head, seat, at, ahead } = eagleScratch;
  const lift = pulse(0, 0.04, 0.12, 0.18, p) + pulse(0.88, 0.91, 0.96, 1, p);
  m.held.position.y += lift * 0.12;
  m.held.rotation.z += lift * 0.08;
  m.root.updateWorldMatrix(false, false);
  e.perched.eagle.updateWorldMatrix(true, false);
  m.root.worldToLocal(perch.setFromMatrixPosition(e.perched.eagle.matrixWorld));
  // Where the bolt ends up (in Lemma's head), and where the eagle sits (on top of it).
  const rest = e.stuck.userData.rest as { position: THREE.Vector3; rotation: THREE.Euler };
  e.stuck.position.copy(rest.position);
  e.stuck.rotation.copy(rest.rotation);
  e.stuck.scale.setScalar(0.5);
  e.stuck.updateWorldMatrix(true, false);
  m.root.worldToLocal(head.setFromMatrixPosition(e.stuck.matrixWorld));
  seat.copy(head).add(new THREE.Vector3(-0.04, -0.06, 0));

  const flying = p > EAGLE.launch && p < EAGLE.home, onHead = p >= EAGLE.land && p < EAGLE.leave;
  e.perched.eagle.visible = !flying;
  e.flyer.eagle.visible = flying;
  const wake = pulse(0.03, 0.06, 0.08, EAGLE.launch, p), shake = pulse(0.04, 0.06, 0.07, 0.09, p);
  e.perched.eagle.rotation.set(0, Math.sin(time * 30) * 0.15 * shake, Math.sin(time * 40) * 0.12 * shake);
  e.perched.head.rotation.y = Math.sin(time * 5) * 0.6 * pulse(0.01, 0.03, 0.05, 0.07, p);
  const fold = pulse(EAGLE.home, 0.92, 0.95, 0.985, p);
  e.perched.wings.forEach((wing, i) => { wing.rotation.z = (i ? 1 : -1) * (wake * -0.5 + fold * 0.7); });

  // The pecks, and the moment it sees the storm.
  const pecks = [0.39, 0.45].map(t => pulse(t - 0.012, t, t + 0.004, t + 0.02, p));
  const peck = Math.max(...pecks), looksUp = pulse(0.5, 0.52, 0.55, 0.56, p);
  const flight = e.flyer.eagle;
  if (flying) {
    eagleAt(p, perch, seat, head, at);
    eagleAt(Math.min(EAGLE.home, p + 0.004), perch, seat, head, ahead);
    flight.position.copy(at);
    if (!onHead && ahead.distanceToSquared(at) > 1e-6) flight.lookAt(ahead.x, ahead.y, ahead.z); else flight.rotation.set(peck * 0.7 - looksUp * 0.3, 0.15, 0);
    // A barrel roll in the middle of the swoop.
    if (p > 0.16 && p < 0.24) flight.rotateZ(smooth((p - 0.16) / 0.08) * Math.PI * 2);
    else if (!onHead) flight.rotateZ(Math.sin(p * 30) * 0.2);
    flight.scale.setScalar(1.15 + 1.05 * smooth((p - EAGLE.launch) / 0.05) * smooth((EAGLE.home - p) / 0.05));
    const hovering = p > EAGLE.strike && p < EAGLE.grab, gliding = p > EAGLE.grabbed + 0.02 && p < EAGLE.home - 0.04;
    const flap = onHead ? -0.6 + Math.sin(time * 3) * 0.05 + looksUp * 0.4 : hovering ? Math.sin(time * 22) * 0.8 : gliding ? Math.sin(time * 4) * 0.15 - 0.2 : Math.sin(time * (p > EAGLE.leave && p < EAGLE.strike ? 26 : 14)) * 0.7 - 0.1;
    e.flyer.wings.forEach((wing, i) => { wing.rotation.z = (i ? 1 : -1) * -flap; });
    e.flyer.head.rotation.x = onHead ? peck * 0.9 - looksUp * 0.8 : 0;
    e.carry.visible = p > EAGLE.grabbed - 0.01;
  }
  e.trail.mesh.visible = flying && !onHead;
  if (e.trail.mesh.visible) {
    for (let k = 0; k < 28; k++) {
      const back = p - k * 0.0025, fade = 1 - k / 28, shown = back > EAGLE.launch && !(back >= EAGLE.land && back < EAGLE.leave);
      eagleAt(Math.max(EAGLE.launch, back), perch, seat, head, ahead);
      e.trail.place(k, ahead.x, ahead.y, ahead.z, (0.14 * fade + 0.02) * (shown ? 1 : 0));
      e.trail.paint(k, k % 3 ? "#ffd27a" : "#fff3c8", fade * 1.5);
    }
    e.trail.material.uniforms.time.value = time;
    e.trail.commit();
  }

  // The storm gathering overhead, flickering more and more, and clearing after.
  const gloom = pulse(0.47, 0.53, 0.66, 0.74, p);
  e.storm.visible = gloom > 0.01;
  e.stormMaterial.uniforms.strength.value = gloom;
  e.stormMaterial.uniforms.time.value = time;
  e.stormMaterial.uniforms.flicker.value = Math.max(0, Math.sin(time * 23) * Math.sin(time * 7)) * ease(0.5, 0.6, p) * (p < EAGLE.strike + 0.03 ? 1 : 0.3);

  // The thunderbolt, hurled point-first out of the storm into Lemma's head.
  const FALL = 0.035, hurled = p > EAGLE.strike - FALL && p < EAGLE.strike;
  const boltAt = head.clone();
  if (hurled) {
    const u = (p - (EAGLE.strike - FALL)) / FALL, sky = head.clone().add(new THREE.Vector3(0.6, 1.7, 0.25));
    boltAt.lerpVectors(sky, head, u * u);
    m.body.updateWorldMatrix(true, false);
    e.stuck.position.copy(m.body.worldToLocal(m.root.localToWorld(boltAt.clone())));
    e.stuck.rotation.set(rest.rotation.x, rest.rotation.y + Math.sin(u * 30) * 0.2, -0.33);
    e.stuck.scale.setScalar(0.95 - u * 0.45);
  }
  const bolt = pulse(EAGLE.strike - 0.004, EAGLE.strike, EAGLE.strike + 0.025, EAGLE.strike + 0.04, p);
  e.lightning.visible = (hurled || bolt > 0.02) && Math.sin(time * 70) > -0.6;
  if (e.lightning.visible) e.strike(boltAt.clone(), Math.floor(time * 24));
  const glare = hurled ? 0.6 : bolt;
  e.flash.mesh.visible = glare > 0.01;
  e.flash.mesh.position.copy(boltAt);
  e.flash.mesh.scale.setScalar(hurled ? 0.7 : 0.7 + bolt * 1.0);
  e.flash.material.uniforms.strength.value = glare;
  e.flash.material.uniforms.turn.value = time;
  e.stuck.visible = p > EAGLE.strike - FALL && p < EAGLE.grabbed;
  if (!hurled) e.stuck.rotation.z = rest.rotation.z + Math.sin(time * 18) * 0.05 * (p < EAGLE.strike + 0.1 ? 1 : 0);
  // The X-ray, flickering between Lemma and its skeleton.
  const xraying = p > EAGLE.strike && p < EAGLE.strike + 0.065;
  e.xray.visible = xraying && Math.floor((p - EAGLE.strike) * 180) % 2 === 0;
  // Charred, smoking and crackling, until it shakes the soot off.
  const burnt = ease(EAGLE.strike + 0.055, EAGLE.strike + 0.07, p) * (1 - ease(0.8, 0.85, p));
  e.char.visible = burnt > 0.01;
  e.soot.opacity = burnt * 0.95;
  const smoking = p > EAGLE.strike + 0.045 && p < 0.88;
  e.puffs.forEach(({ mesh, material, x, phase }, i) => {
    mesh.visible = smoking;
    if (!smoking) return;
    const u = ((p - EAGLE.strike) * 9 + phase) % 1;
    const base = i % 3 === 0 ? m.body.worldToLocal(m.root.localToWorld(head.clone())) : new THREE.Vector3(x, e.shellTop * 0.75, 0.45);
    mesh.position.set(base.x + Math.sin(u * 6 + i) * 0.08, base.y + u * 0.75, base.z + 0.1);
    mesh.scale.setScalar(0.7 + u * 1.8);
    material.uniforms.opacity.value = Math.sin(u * Math.PI) * 0.95 * (1 - ease(0.82, 0.88, p));
    material.uniforms.shade.value = 0.5 + u * 0.3;
  });
  const crackle = p > EAGLE.strike && p < EAGLE.strike + 0.15;
  e.sparks.mesh.visible = crackle;
  if (crackle) {
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4 + Math.floor(time * 20) * 1.7, r = 0.6 + ((i * 0.37 + time * 3) % 1) * 0.35, on = Math.sin(time * 60 + i * 3) > 0.3 ? 1 : 0;
      e.sparks.place(i, Math.cos(a) * r, Math.sin(a) * r * 0.9, 0.5, 0.06 * on);
      e.sparks.paint(i, i % 2 ? "#cfe8ff" : "#fff6c8", 1.6 * on);
    }
    e.sparks.commit();
  }
  const shaking = pulse(0.78, 0.8, 0.84, 0.86, p), shed = ease(0.79, 0.9, p);
  e.flakes.forEach(({ mesh, x, y, spin }, i) => {
    mesh.visible = shed > 0 && shed < 1;
    mesh.position.set(x * (1 + shed * 0.4), y - shed * shed * 1.4, 0.75 + (i % 3) * 0.05);
    mesh.rotation.set(shed * spin * 4, shed * spin * 3, i);
  });
  // Lemma's body: dipping at each peck, jolted by the strike, shaking off the soot.
  m.body.position.y -= peck * 0.04;
  m.body.position.x += Math.sin(time * 70) * 0.03 * (shaking + bolt) + Math.sin(time * 90) * 0.01 * (xraying ? 1 : 0);
  m.body.rotation.z += Math.sin(time * 55) * 0.08 * shaking;

  // Home: the standard blazes, and the banner snaps.
  const blaze = pulse(EAGLE.home - 0.01, 0.92, 0.95, 0.995, p);
  e.gold.emissiveIntensity = 0.4 + blaze * 1.4;
  e.perched.bolt.scale.setScalar(1 + blaze * 0.4);
  e.landing.mesh.visible = blaze > 0.01;
  e.landing.mesh.position.copy(perch);
  e.landing.material.uniforms.strength.value = blaze * 0.9;
  e.landing.material.uniforms.turn.value = time * 0.5;
  e.wind.value = 1 + blaze * 2.5;

  // Lemma's face.
  const target = flying ? at : perch;
  const follow: [number, number] = [THREE.MathUtils.clamp(target.x * 0.05, -0.07, 0.07), THREE.MathUtils.clamp((target.y - 0.1) * 0.05, -0.03, 0.07)];
  const blinking = burnt > 0.5 && Math.floor(p * 90) % 4 === 0;
  const lookingUp = onHead || (p >= EAGLE.leave && p < EAGLE.strike);
  return {
    eyes: xraying ? [1.5, 1.5] : burnt > 0.5 ? [0.9, 0.9] : peck > 0.3 ? [0.3, 0.3] : lookingUp ? [1.15, 1.15] : wake > 0.5 ? [1.25, 1.25] : [1.08, 1.08],
    mouth: xraying || p > 0.53 && p < EAGLE.strike ? "round" : burnt > 0.5 ? "flat" : peck > 0.3 ? "frown" : onHead ? "flat" : "smile",
    gaze: burnt > 0.5 ? [0, 0] : lookingUp ? [0, 0.09] : follow,
    closed: blinking || peck > 0.6,
    happy: p > 0.92 && p < 0.99,
  };
}

// ---------- Newton's Apple ----------

/** The apple in hand, unbitten, and nothing else. */
function restApple(m: CompanionModel) {
  const n = m.newton!;
  n.tree.visible = n.falling.group.visible = n.bulb.visible = n.crumbs.mesh.visible = false;
  n.stars.forEach(star => { star.visible = false; });
  n.orbiters.forEach(o => { o.group.visible = o.ring.visible = false; });
  n.cards.forEach(card => { card.mesh.scale.setScalar(0); card.material.opacity = 0; });
  n.hanging.forEach(a => { a.visible = true; });
  n.held.bite.visible = false;
}

const appleScratch = { head: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3() };

/**
 * Eleven seconds: Newton's moment. An apple tree grows up behind Lemma and it nods off
 * under it, until an apple drops on its head. Bonk. It sees stars; then a light bulb pops on
 * over its head, formulas swirl round it, and the apples from the tree go into orbit round
 * it like planets. They go home, the tree sinks away, and Lemma takes a bite of its own apple.
 */
function performApple(m: CompanionModel, p: number, time: number): PerformanceFace {
  const n = m.newton!, { head, a, b } = appleScratch;
  head.copy(headTop(m));
  // The tree grows up behind, and sinks away at the end.
  const grown = ease(0.03, 0.15, p) * (1 - ease(0.86, 0.94, p));
  n.tree.visible = grown > 0.001;
  n.tree.scale.set(Math.max(0.001, grown), Math.max(0.001, grown * (1 + 0.15 * Math.sin(grown * Math.PI))), Math.max(0.001, grown));
  n.tree.rotation.z = Math.sin(time * 1.3) * 0.015 * grown;
  // Dozing off under it.
  const doze = pulse(0.13, 0.19, 0.29, 0.3, p);
  m.held.position.y -= doze * 0.08;
  m.body.rotation.x -= doze * 0.06;
  m.body.position.y -= doze * 0.03;
  // The apple that falls: down onto its head, a bounce, and away.
  n.falling.group.visible = p > 0.22 && p < 0.38;
  if (n.falling.group.visible) {
    const from = a.set(head.x + 0.02, head.y + 0.55, head.z + 0.05);
    if (p < 0.3) { const u = (p - 0.22) / 0.08; n.falling.group.position.lerpVectors(from, head, u * u); }
    else { const u = (p - 0.3) / 0.08; n.falling.group.position.set(head.x + u * 0.9, head.y + Math.sin(u * Math.PI) * 0.35 - u * u * 1.2, head.z + u * 0.3); }
    n.falling.group.rotation.set(p * 20, 0, p * 14);
  }
  // Bonk: squashed, then seeing stars.
  const bonk = pulse(0.298, 0.302, 0.31, 0.34, p);
  m.body.scale.set(1 + bonk * 0.1, 1 - bonk * 0.14, 1 + bonk * 0.1);
  const dizzy = p > 0.305 && p < 0.42;
  n.stars.forEach((star, i) => {
    star.visible = dizzy;
    const t = time * 6 + (i * TAU) / 5;
    star.position.set(head.x + Math.cos(t) * 0.36, head.y + 0.1 + Math.sin(t * 2) * 0.03, head.z + 0.15 + Math.sin(t) * 0.22);
    star.scale.setScalar(1.7);
    star.rotation.set(TOWARD_CAMERA_ANGLE, 0, time * 4 + i);
  });
  // The idea: a light bulb popping on over its head.
  const idea = ease(0.41, 0.44, p) * (1 - ease(0.84, 0.88, p));
  n.bulb.visible = idea > 0.001;
  n.bulb.position.set(head.x + 0.28, head.y + 0.3 + Math.sin(time * 3) * 0.02, head.z + 0.45);
  n.bulb.scale.setScalar(Math.max(0.001, idea * (1 + pulse(0.41, 0.43, 0.44, 0.47, p) * 0.35)));
  const flick = p < 0.45 ? (Math.sin(time * 80) > 0 ? 1 : 0.4) : 1;
  n.beam.material.uniforms.strength.value = idea * flick * 0.85;
  n.beam.material.uniforms.turn.value = time;
  n.glass.emissiveIntensity = 0.6 + idea * flick * 1.4;
  // Formulas swirling round it.
  const swirl = pulse(0.45, 0.5, 0.58, 0.63, p);
  n.cards.forEach(({ mesh, material }, i) => {
    const t = (i / n.cards.length) * TAU + (p - 0.45) * 14, r = 0.95 + Math.sin(t * 2 + i) * 0.12;
    mesh.position.set(Math.cos(t) * r, -0.35 + (i % 5) * 0.22 + Math.sin(t) * 0.05, Math.sin(t) * r * 0.5 + 0.3);
    mesh.scale.setScalar(swirl > 0.001 ? 0.8 + swirl * 0.2 : 0);
    material.opacity = swirl * 0.9;
  });
  // Gravity: apples leave the tree and orbit Lemma like planets, then go home.
  const orbiting = p > 0.6 && p < 0.86;
  n.hanging.forEach((h, i) => { h.visible = !(orbiting && i < n.orbiters.length); });
  n.orbiters.forEach((o, i) => {
    o.group.visible = orbiting;
    o.ring.visible = orbiting;
    if (!orbiting) return;
    const t = o.phase + time * o.speed * 0.6;
    const tilt = o.tilt;
    a.set(Math.cos(t) * o.radius, 0.05 + Math.sin(t) * o.radius * Math.cos(tilt), Math.sin(t) * o.radius * Math.sin(tilt));
    n.hanging[i].updateWorldMatrix(true, false);
    m.root.worldToLocal(b.setFromMatrixPosition(n.hanging[i].matrixWorld));
    const out = ease(0.6, 0.66, p), back = ease(0.8, 0.86, p);
    o.group.position.lerpVectors(b, a, out * (1 - back));
    o.group.rotation.y = time * 2;
    o.ring.position.set(0, 0.05, 0);
    o.ring.rotation.set(tilt, 0, 0);
    o.ring.scale.setScalar(o.radius);
    (o.ring.material as THREE.MeshBasicMaterial).opacity = pulse(0.62, 0.66, 0.79, 0.83, p) * 0.75;
  });
  // A bite of its own apple to finish.
  const bite = pulse(0.89, 0.92, 0.96, 0.99, p);
  m.held.position.lerp(a.set(0.42, m.faceOrigin.y - 0.12, m.faceOrigin.z + 0.32), bite * 0.85);
  n.held.bite.visible = p > 0.93;
  const crunch = pulse(0.93, 0.935, 0.945, 0.97, p);
  n.crumbs.mesh.visible = crunch > 0.01;
  if (n.crumbs.mesh.visible) {
    m.held.updateMatrix(); m.body.updateMatrix(); m.idleBody.updateMatrix();
    const at = a.set(0, 0.05, 0).applyMatrix4(m.held.matrix).applyMatrix4(m.body.matrix).applyMatrix4(m.idleBody.matrix);
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * TAU, d = ease(0.93, 0.97, p) * 0.2;
      n.crumbs.place(i, at.x + Math.cos(t) * d, at.y + Math.sin(t) * d * 0.6 - d * d * 2, at.z + 0.05, 0.03);
      n.crumbs.paint(i, "#fff3d6", crunch);
    }
    n.crumbs.commit();
  }

  const asleep = doze > 0.6;
  const woozy = dizzy ? [Math.cos(time * 8) * 0.05, Math.sin(time * 8) * 0.03] as [number, number] : null;
  const watching = orbiting ? [THREE.MathUtils.clamp(n.orbiters[0].group.position.x * 0.06, -0.07, 0.07), THREE.MathUtils.clamp(n.orbiters[0].group.position.y * 0.06, -0.04, 0.07)] as [number, number] : null;
  return {
    eyes: bonk > 0.2 ? [0.2, 0.2] : asleep ? [0.3, 0.3] : woozy ? [0.75, 0.6] : p > 0.41 && p < 0.47 ? [1.45, 1.45] : [1.08, 1.08],
    mouth: bonk > 0.2 || (p > 0.41 && p < 0.47) ? "round" : woozy ? "flat" : asleep ? "flat" : "smile",
    gaze: woozy ?? watching ?? (p > 0.41 && p < 0.6 ? [0, 0.07] : [0.03, 0.01]),
    closed: bonk > 0.2 || asleep,
    happy: (p > 0.66 && p < 0.8) || p > 0.95,
  };
}
const TOWARD_CAMERA_ANGLE = -Math.atan2(1.25, 7);

// ---------- The Loot Bag ----------

/** The sack in hand, and no heist. */
function restHeist(m: CompanionModel) {
  const h = m.heist!;
  h.mask.visible = h.dark.visible = h.rope.visible = h.clip.visible = h.tickle.visible = h.stuck.visible = false;
  h.door.vault.visible = h.drill.drill.visible = h.sparks.mesh.visible = h.pile.visible = h.coins.visible = h.notes.visible = false;
  for (const tear of h.tears) tear.visible = false;
  h.sack.visible = true;
  h.sack.scale.setScalar(1.05);
  h.grid.update(0, 0);
  h.burst.material.uniforms.strength.value = 0;
  m.glowEffect.group.visible = true;
}

const heistScratch = { a: new THREE.Vector3(), b: new THREE.Vector3(), q: new THREE.Quaternion(), e: new THREE.Euler(), m: new THREE.Matrix4(), s: new THREE.Vector3() };
const HEIST_TOP = 3.3;

/**
 * Fourteen seconds: a heist on Lemma's own vault. The lights go down and Lemma, masked,
 * drops in on a rope, turning slowly between the lasers. A banknote drifts by and tickles;
 * Lemma holds in the sneeze, eyes watering. Down on the floor a great vault door rises;
 * Lemma drills the lock in a spray of sparks, the bolts draw back, the door swings open,
 * and an avalanche of gold buries Lemma up to the eyes. Lemma pops out with a note stuck
 * to its face; the alarm goes off; the rope yanks Lemma straight up, clutching the sack,
 * which bursts, and money rains down as Lemma is lowered home and the lights come up.
 */
function performHeist(m: CompanionModel, p: number, time: number): PerformanceFace {
  const h = m.heist!, { a, b, q, e, m: matrix, s: size } = heistScratch;
  for (const tick of h.maskTickers) tick(time, 1 / 60);
  const night = ease(0.0, 0.04, p) * (1 - ease(0.9, 0.97, p));
  const alarm = p > 0.71 && p < 0.79 ? Math.abs(Math.sin(time * 9)) : 0;
  h.dark.visible = night > 0.01;
  h.darkMaterial.uniforms.strength.value = night;
  h.darkMaterial.uniforms.alarm.value = alarm * 0.8;
  m.glowEffect.group.visible = night < 0.01;
  const masked = ease(0.02, 0.05, p) * (1 - ease(0.92, 0.96, p));
  h.mask.visible = masked > 0.01;
  h.mask.scale.setScalar(Math.max(0.001, masked * (1 + pulse(0.02, 0.045, 0.05, 0.08, p) * 0.2)));
  const lasersOn = (p > 0.04 && p < 0.07 ? (Math.sin(time * 60) > 0 ? 1 : 0) : 1) * ease(0.04, 0.05, p) * (1 - ease(0.82, 0.86, p));
  h.grid.update(time, lasersOn, alarm);

  // Up and away, down on the rope, a dangle, onto the floor; later, yanked up and lowered home.
  const height = p < 0.05 ? ease(0.005, 0.05, p) * HEIST_TOP
    : p < 0.2 ? HEIST_TOP - ease(0.05, 0.2, p) * (HEIST_TOP - 0.35)
    : p < 0.33 ? 0.35
    : p < 0.38 ? 0.35 * (1 - ease(0.33, 0.38, p))
    : p < 0.76 ? 0
    : p < 0.9 ? ease(0.76, 0.82, p) * HEIST_TOP
    : HEIST_TOP * (1 - ease(0.9, 0.97, p));
  m.body.position.y += height;
  const dangle = pulse(0.05, 0.08, 0.33, 0.38, p) + pulse(0.88, 0.9, 0.95, 0.98, p);
  m.body.rotation.y += Math.sin(time * 1.1) * 0.6 * dangle;
  m.body.rotation.z += Math.sin(time * 1.7) * 0.07 * dangle;

  // The note that tickles, and the sneeze held in.
  const face = a.copy(m.body.position).add(m.faceOrigin).add(b.set(0.12, -0.1, 0.38));
  h.tickle.visible = p > 0.2 && p < 0.34;
  if (h.tickle.visible) {
    const come = ease(0.2, 0.26, p), go = ease(0.31, 0.34, p);
    if (p < 0.26) h.tickle.position.set(1.7 + (face.x - 1.7) * come, 1.0 + (face.y - 1.0) * come + Math.sin(come * Math.PI) * 0.3, 0.8 + (face.z - 0.8) * come);
    else if (p < 0.31) h.tickle.position.set(face.x + Math.sin(time * 9) * 0.04, face.y + Math.sin(time * 13) * 0.025, face.z);
    else h.tickle.position.set(face.x - go * 2.6, face.y + go * 1.4, face.z);
    h.tickle.rotation.set(TOWARD_CAMERA_ANGLE, Math.sin(time * 5) * 0.4, Math.sin(time * 11) * 0.5);
  }
  const inhale = ease(0.25, 0.3, p) * (1 - ease(0.31, 0.325, p)), exhale = pulse(0.315, 0.325, 0.33, 0.345, p);
  const watering = ease(0.27, 0.31, p) * (1 - ease(0.34, 0.36, p));
  h.tears.forEach(tear => { tear.visible = watering > 0.01; tear.scale.set(1.1 * watering, 1.6 * watering, 1.1 * watering); tear.position.y = -0.01 - 0.12 * ease(0.29, 0.35, p); });

  // The vault door rises; the drill comes out in place of the sack.
  const risen = ease(0.38, 0.44, p) * (1 - ease(0.8, 0.88, p));
  h.door.vault.visible = risen > 0.01;
  h.door.vault.position.y = -0.3 - (1 - risen) * 1.7;
  const drilling = pulse(0.4, 0.42, 0.52, 0.54, p), running = p > 0.43 && p < 0.52;
  h.drill.drill.visible = drilling > 0.01;
  h.drill.drill.scale.setScalar(Math.max(0.001, drilling * 1.8));
  h.drill.drill.rotation.set(0, 0.55, 0.1);
  h.drill.drill.position.set(0.05, 0.05, 0);
  h.drill.bit.rotation.x = running ? time * 40 : 0;
  h.sack.visible = !(p > 0.4 && p < 0.68);
  const lean = pulse(0.4, 0.43, 0.51, 0.54, p);
  m.body.position.x += lean * 0.18 + (running ? Math.sin(time * 70) * 0.008 : 0);
  m.body.rotation.z -= lean * 0.1;
  h.door.dialHot.emissiveIntensity = ease(0.43, 0.52, p) * 1.4 * (1 - ease(0.53, 0.6, p));
  h.sparks.mesh.visible = running;
  if (running) {
    h.drill.bit.updateWorldMatrix(true, false);
    m.root.worldToLocal(h.drill.bit.localToWorld(b.set(0.16, 0, 0)));
    for (let i = 0; i < 16; i++) {
      const u = (time * 2.6 + i / 16) % 1, spread = i * 2.39;
      h.sparks.place(i, b.x - u * 0.45 + Math.cos(spread) * u * 0.25, b.y + Math.sin(spread) * u * 0.3 - u * u * 0.3, b.z + u * 0.25, 0.11 * (1 - u));
      h.sparks.paint(i, i % 3 ? "#ffcf5a" : "#ff8a2a", 1.6 * (1 - u));
    }
    h.sparks.commit();
  }

  // The bolts draw back, the wheel spins, and the door swings open on the gold.
  const unbolt = ease(0.5, 0.52, p) * (1 - ease(0.8, 0.82, p));
  h.door.bolts.forEach(bolt => { const r = h.door.R * (1 - 0.22 * unbolt), at = bolt.userData.angle as number; bolt.position.set(Math.cos(at) * r, Math.sin(at) * r, 0); });
  h.door.wheel.rotation.z = ease(0.5, 0.53, p) * TAU;
  const open = ease(0.53, 0.58, p) * (1 - ease(0.78, 0.82, p));
  h.door.hinge.rotation.y = -open * 1.9;
  h.door.inside.material.uniforms.strength.value = open;
  h.door.inside.material.uniforms.turn.value = time;
  h.door.beaconLight.color.set(alarm > 0.5 ? "#ff3a3a" : "#5a1010");
  h.door.beacon.material.uniforms.strength.value = alarm * 0.9;
  h.door.beacon.material.uniforms.turn.value = time * 6;

  // The avalanche: a heap rises in front, and Lemma sinks into it up to the eyes.
  const heaped = ease(0.57, 0.66, p);
  h.pile.visible = heaped > 0.01 && p < 0.87;
  h.pile.scale.set(1, Math.max(0.001, heaped), 1);
  h.pile.position.y = -1.25 - ease(0.78, 0.86, p) * 1.1;
  const buried = ease(0.58, 0.65, p) * (1 - ease(0.68, 0.71, p));
  const pop = pulse(0.68, 0.695, 0.705, 0.73, p);
  m.body.position.y += -0.5 * buried + pop * 0.3;
  h.stuck.visible = p > 0.69 && p < 0.88;
  h.stuck.rotation.z = 0.35 + Math.sin(time * 6) * 0.05;
  // Frozen by the alarm, then stretched by the yank.
  const frozen = p > 0.71 && p < 0.76;
  m.body.position.x += frozen ? Math.sin(time * 80) * 0.012 : 0;
  const yank = pulse(0.76, 0.77, 0.79, 0.82, p);
  m.body.scale.set(1 - 0.06 * inhale + 0.08 * exhale - 0.15 * yank, 1 + 0.12 * inhale - 0.1 * exhale + 0.35 * yank, 1);

  // The rope: down from above, clipped to Lemma, and pulled away, twice.
  const ropeOn = (p > 0.04 && p < 0.43) || (p > 0.73 && p < 0.98);
  h.rope.visible = h.clip.visible = ropeOn;
  if (ropeOn) {
    const top = m.body.position.y + (m.hatOrigin.y + 0.12) * m.body.scale.y;
    const bottom = p < 0.43 ? top + ease(0.38, 0.43, p) * 4 : top + (1 - ease(0.73, 0.76, p)) * 4;
    h.rope.position.set(m.body.position.x, bottom, m.body.position.z);
    h.rope.scale.y = Math.max(0.001, 5.5 - bottom);
    h.clip.position.set(m.body.position.x, bottom, m.body.position.z);
    h.clip.rotation.set(0, time, 0);
  }

  // Everything flying: out of the vault onto the heap, then raining down after the burst.
  h.door.vault.updateWorldMatrix(true, false);
  const mouth = m.root.worldToLocal(h.door.vault.localToWorld(b.set(0, 0, 0.12)));
  const flying = p > 0.565 && p < 1;
  h.coins.visible = h.notes.visible = flying;
  if (flying) {
    const COINS = h.coins.count;
    h.flyers.forEach((f, i) => {
      let shown = 0;
      const at = a;
      if (p < 0.86) {
        const u = Math.min(1, (p - 0.565 - f.start * 0.085) / 0.035);
        if (u > 0) {
          const r = Math.hypot(f.land.x, f.land.y) / 1.25, surface = 0.62 * Math.cos((Math.min(1, r) * Math.PI) / 2) ** 1.4 * h.pile.scale.y;
          at.set(h.pile.position.x + f.land.x, h.pile.position.y + surface + 0.01, h.pile.position.z + f.land.y);
          if (u < 1) at.lerpVectors(mouth, at, u).y += Math.sin(u * Math.PI) * 0.6;
          at.y += pop * 0.25 * Math.max(0, Math.sin(f.phase));
          if (u < 1) e.set(f.spin.x * time, f.spin.y * time, f.spin.z * time);
          else e.set(0.3 * Math.sin(f.phase), f.phase, 0.3 * Math.cos(f.phase));
          shown = h.pile.visible || u < 1 ? 1 : 0;
        }
      } else {
        const u = (p - 0.86 - f.start * 0.08) / 0.06;
        if (u > 0 && u < 1) {
          at.set(f.rain.x + Math.sin(u * 6 + f.phase) * 0.12, 2.1 - u * 3.8, f.rain.y);
          e.set(f.spin.x * time * 0.5, f.spin.y * time * 0.5, f.spin.z * time * 0.5);
          shown = 1;
        }
      }
      matrix.compose(at, q.setFromEuler(e), size.setScalar(shown ? 1 : 0.0001));
      if (i < COINS) h.coins.setMatrixAt(i, matrix); else h.notes.setMatrixAt(i - COINS, matrix);
    });
    h.coins.instanceMatrix.needsUpdate = h.notes.instanceMatrix.needsUpdate = true;
  }
  h.burst.material.uniforms.strength.value = pulse(0.84, 0.85, 0.86, 0.89, p) * 1.3;
  h.burst.material.uniforms.turn.value = time * 2;

  const dropping = p > 0.05 && p < 0.2, tickled = p > 0.26 && p < 0.315, drillingFace = p > 0.4 && p < 0.53;
  const gasp = p > 0.53 && p < 0.62, under = p > 0.62 && p < 0.69, yanked = p > 0.76 && p < 0.86;
  return {
    eyes: frozen || gasp ? [1.55, 1.55] : tickled ? [0.35, 0.35] : drillingFace ? [0.6, 0.6] : dropping ? [1.2, 1.2] : [1.05, 1.05],
    mouth: frozen || gasp || yanked ? "round" : tickled || drillingFace || dropping ? "flat" : "smile",
    gaze: drillingFace || gasp ? [0.07, -0.01] : dropping ? [Math.sin(time * 2) * 0.06, -0.03] : frozen ? [0, 0.03] : [0.01, 0.01],
    closed: (p > 0.29 && p < 0.315) || under || yanked,
    happy: (p > 0.315 && p < 0.37) || (p > 0.69 && p < 0.71) || p > 0.88,
  };
}

// ---------- The Sarcophagus ----------

/** The little coffin in hand, and no mummy. */
function restTomb(m: CompanionModel) {
  const t = m.tomb!;
  t.dark.visible = t.big.visible = t.strand.visible = t.wrap.group.visible = t.dust.mesh.visible = t.stars.mesh.visible = t.wall.visible = false;
  for (const strip of t.strips) strip.mesh.visible = false;
  for (const glyph of t.shower) glyph.mesh.visible = false;
  for (const torch of t.torches) { torch.material.uniforms.strength.value = 0; torch.torch.visible = false; }
  t.mini.visible = true;
  t.lid.rotation.y = 0;
  t.who.group.visible = false;
  t.who.group.rotation.set(0, 0, 0);
  t.who.wrapped.scale.setScalar(1);
  t.bonk.material.uniforms.strength.value = 0;
  t.eerie.material.uniforms.strength.value = 0;
  m.glowEffect.group.visible = true;
}

const tombScratch = { a: new THREE.Vector3(), b: new THREE.Vector3(), x: new THREE.Vector3(1, 0, 0) };

/** A little puff of dust: motes spreading out from `at` as `u` goes from 0 to 1. */
function puff(t: NonNullable<CompanionModel["tomb"]>, at: THREE.Vector3, u: number, size = 1) {
  t.dust.mesh.visible = true;
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, r = (0.08 + u * 0.4) * size;
    t.dust.place(i, at.x + Math.cos(a) * r, at.y + Math.abs(Math.sin(a)) * r * 0.6 + u * 0.1, at.z + 0.1, 0.09 * size * (1 - u));
    t.dust.paint(i, i % 2 ? "#d9c49a" : "#b89a6a", 0.9 * (1 - u));
  }
  t.dust.commit();
}

/** Patterns for the wall to light in, one per bar: a sweep, a checkerboard, rings out from the middle, rising columns. */
function wallPattern(bar: number, beat: number, col: number, row: number) {
  const step = beat % 4;
  switch (bar % 4) {
    case 0: return Math.abs(col - step * 2) <= 1 ? 1 : 0.15;
    case 1: return (col + row + step) % 2 === 0 ? 1 : 0.1;
    case 2: return Math.abs(Math.hypot(col - 3, (row - 1.5) * 1.5) - step * 1.1) < 0.9 ? 1 : 0.12;
    default: return row <= step ? 1 : 0.12;
  }
}

/**
 * Fifteen seconds: a dance-off in a tomb. The lights go down to torchlight, a sarcophagus
 * rises beside Lemma and a mummy steps out, points, and strikes a pose: a challenge. The
 * wall behind lights up in hieroglyphs to the beat and the torches flare in time. The
 * mummy does the Egyptian side-step; Lemma copies it and shows off with a spin. The mummy
 * gets carried away, spins, and its bandage flies out and wraps Lemma up, leaving the
 * mummy nothing but a pair of eyes, which keep dancing; so does Lemma, wrapped. Lemma
 * strikes a pose and the bandages burst off in a shower of gold glyphs; the mummy
 * gathers itself, bows, steps back inside and pulls the lid shut.
 */
function performTomb(m: CompanionModel, p: number, time: number): PerformanceFace {
  const t = m.tomb!, { a, b, x } = tombScratch;
  const night = ease(0.0, 0.06, p) * (1 - ease(0.93, 0.99, p));
  t.dark.visible = night > 0.01;
  t.darkMaterial.uniforms.strength.value = night;
  t.darkMaterial.uniforms.flicker.value = 0.6 + 0.25 * Math.sin(time * 13) + 0.15 * Math.sin(time * 29);
  m.glowEffect.group.visible = night < 0.01;
  t.mini.visible = p < 0.03 || p > 0.97;
  // The beat: two to the second, from when the music starts.
  const beats = Math.max(0, (p - 0.22) * 15 * 2), beat = Math.floor(beats), onBeat = Math.pow(1 - (beats % 1), 3);
  const music = ease(0.21, 0.23, p) * (1 - ease(0.88, 0.92, p));
  const sway = Math.sin(beats * Math.PI);
  // The sarcophagus rises; the lid opens on a glow.
  const risen = ease(0.0, 0.07, p) * (1 - ease(0.94, 0.99, p));
  t.big.visible = risen > 0.01;
  t.big.position.y = -0.25 - (1 - risen) * 1.9;
  const open = ease(0.06, 0.11, p) * (1 - ease(0.915, 0.935, p));
  t.lid.rotation.y = -open * 1.75;
  t.eerie.material.uniforms.strength.value = open * 0.5;
  t.big.updateWorldMatrix(true, false);
  if (p > 0.06 && p < 0.11) puff(t, m.root.worldToLocal(t.big.localToWorld(a.set(0.25, -0.6, 0.2))), (p - 0.06) / 0.05, 0.8);
  if (p > 0.925 && p < 0.96) puff(t, m.root.worldToLocal(t.big.localToWorld(b.set(0.2, -0.65, 0.25))), (p - 0.925) / 0.035, 1.2);
  // The wall and the torches, to the beat.
  t.wall.visible = music > 0.01;
  const bar = Math.floor(beat / 4);
  t.tiles.forEach(({ material, col, row }) => {
    const edge = Math.max(0, 1 - Math.hypot((col - 3) / 4.2, (row - 1.5) / 2.6) ** 2);
    material.uniforms.strength.value = music * edge * (0.25 + 0.75 * wallPattern(bar, beat, col, row) * (0.55 + 0.45 * onBeat));
    material.uniforms.tint.value.setHSL(0.09 + 0.04 * Math.sin(bar * 1.7 + col * 0.3), 0.85, 0.6);
  });
  t.torches.forEach((torch, i) => {
    torch.torch.visible = night > 0.01;
    torch.material.uniforms.strength.value = night * (0.55 + 0.12 * Math.sin(time * 17 + i)) + music * onBeat * 0.7 * (beat % 2 === i ? 1 : 0.4);
    torch.mesh.scale.set(0.55 + 0.05 * Math.sin(time * 11 + i), 1 + 0.12 * Math.sin(time * 9 + i * 2) + music * onBeat * 0.3, 1);
  });
  // The mummy: out, pointing, posing; dancing; spinning loose; gathering itself; bowing; back inside.
  const out = ease(0.1, 0.16, p) * (1 - ease(0.91, 0.935, p));
  t.who.group.visible = p > 0.08 && p < 0.94;
  const dancing = p > 0.22 && p < 0.88;
  t.who.group.position.set(0.1 * out + (dancing ? sway * 0.06 : 0), -0.12 + (dancing ? Math.abs(sway) * 0.03 : 0), -0.08 + out * 0.5);
  const pointing = p > 0.15 && p < 0.22;
  const wild = ease(0.52, 0.56, p) * (1 - ease(0.66, 0.68, p));
  const bow = pulse(0.88, 0.9, 0.91, 0.925, p);
  t.who.group.rotation.set(bow * 0.6, wild > 0.01 ? time * 16 * wild : 0, dancing ? sway * 0.1 : 0);
  const pose = beat % 2 ? 1 : -1;
  if (pointing) { t.who.arm.rotation.z = -1.5; t.who.otherArm.rotation.z = 0.9 + Math.sin(time * 4) * 0.05; }
  else if (wild > 0.01) { t.who.arm.rotation.z = -2.6 + Math.sin(time * 20) * 0.4; t.who.otherArm.rotation.z = 2.6 + Math.sin(time * 20 + 1) * 0.4; }
  else if (dancing) { t.who.arm.rotation.z = pose > 0 ? -1.6 : -0.4; t.who.otherArm.rotation.z = pose > 0 ? 0.4 : 1.6; }
  else { t.who.arm.rotation.z = -0.1; t.who.otherArm.rotation.z = 0.1; }
  // Unwound to nothing but its eyes, which keep dancing; then its bandages come back to it.
  const unwound = ease(0.58, 0.66, p) * (1 - ease(0.85, 0.89, p));
  t.who.wrapped.scale.setScalar(Math.max(0.001, 1 - unwound));
  t.who.eyes.rotation.y = -t.who.group.rotation.y;
  const blink = (time % 2.3) < 0.12 ? 0.1 : 1;
  t.who.eyes.scale.set(1, blink, 1);
  t.who.eyes.position.set(unwound > 0.5 ? sway * 0.08 : 0, 0.34 + (unwound > 0.5 ? Math.abs(sway) * 0.05 : 0), 0.13);
  // Lemma: watching, then its turn at the side-step, a show-off spin, wrapped up mid-spin, dancing on, the finale.
  const turn = p > 0.38 && p < 0.52, shown = pulse(0.47, 0.48, 0.5, 0.52, p);
  // Lemma steps aside to give the mummy the floor, and back at the end.
  m.body.position.x += 0.3 * ease(0.12, 0.2, p) * (1 - ease(0.9, 0.96, p));
  const wrappedDance = p > 0.66 && p < 0.82;
  if (turn || wrappedDance) {
    m.body.position.x += sway * 0.12;
    m.body.position.y += Math.abs(sway) * 0.05;
    m.body.rotation.z += sway * 0.1;
    m.held.rotation.z += beat % 2 ? 0.9 : -0.5;
  } else if (p > 0.22 && p < 0.38) {
    // Watching, nodding along.
    m.body.position.y += onBeat * 0.025 * music;
  }
  m.body.rotation.y += shown > 0 ? ease(0.48, 0.515, p) * TAU : 0;
  m.body.position.y += shown * 0.12;
  const spin = ease(0.55, 0.66, p);
  m.body.rotation.y += spin * TAU * 3;
  const finale = pulse(0.82, 0.835, 0.86, 0.88, p);
  m.body.position.y += finale * 0.18;
  m.body.rotation.z += finale * 0.2;
  m.held.rotation.z += finale * 1.2;
  const pop = pulse(0.82, 0.83, 0.835, 0.86, p);
  m.body.scale.set(1 - pop * 0.12, 1 + pop * 0.16, 1);
  // The bandage from the mummy's hand to Lemma while it winds, and Lemma's wrapping.
  const caught = p > 0.54 && p < 0.66;
  t.strand.visible = caught;
  if (caught) {
    t.who.arm.updateWorldMatrix(true, false);
    const hand = m.root.worldToLocal(t.who.arm.localToWorld(a.set(0, 0.28, 0)));
    const lemma = b.set(m.body.position.x - 0.7, m.body.position.y + 0.05, m.body.position.z + 0.2);
    t.strand.position.addVectors(hand, lemma).multiplyScalar(0.5);
    const length = hand.distanceTo(lemma);
    t.strand.quaternion.setFromUnitVectors(x, lemma.sub(hand).normalize());
    t.strand.scale.set(Math.max(0.001, length * ease(0.54, 0.57, p)), 1, 1);
  }
  const wound = p < 0.835 ? ease(0.56, 0.66, p) : 0;
  t.wrap.group.visible = wound > 0.001;
  t.wrap.parts.forEach((part, i) => {
    const geometry = part.geometry as THREE.BufferGeometry, own = Math.min(1, Math.max(0, wound * 2 - i));
    geometry.setDrawRange(0, Math.floor((own * geometry.index!.count) / 6) * 6);
  });
  // BURST: the bandages fly off, with a flash and a shower of gold glyphs.
  a.set(m.body.position.x, m.body.position.y + 0.1, m.body.position.z + 0.3);
  t.bonk.mesh.position.copy(a);
  t.bonk.material.uniforms.strength.value = pulse(0.832, 0.836, 0.845, 0.87, p) * 1.3;
  t.bonk.material.uniforms.turn.value = time * 3;
  const flying = p > 0.834 && p < 0.92, u = (p - 0.834) / 0.086;
  t.strips.forEach(({ mesh, dir, speed, spin: turnRate }) => {
    mesh.visible = flying;
    if (!flying) return;
    mesh.position.copy(m.body.position).addScaledVector(dir, 0.5 + u * speed);
    mesh.position.y -= u * u * 0.6;
    mesh.rotation.set(turnRate.x * u, turnRate.y * u, turnRate.z * u);
    mesh.scale.setScalar(Math.max(0.001, 1 - Math.max(0, u - 0.7) / 0.3));
  });
  t.shower.forEach(({ mesh, material, dir, speed }, i) => {
    mesh.visible = flying;
    if (!flying) return;
    mesh.position.copy(m.body.position).addScaledVector(dir, 0.4 + u * speed * 1.3);
    mesh.position.y += 0.1 - u * u * 0.3;
    mesh.rotation.set(TOWARD_CAMERA_ANGLE, 0, Math.sin(u * 6 + i) * 0.5);
    mesh.scale.setScalar(0.8 + u * 0.6);
    material.opacity = 1 - Math.max(0, u - 0.5) / 0.5;
  });

  const challenged = p > 0.15 && p < 0.22, surprised = p > 0.1 && p < 0.15, spun = p > 0.54 && p < 0.66;
  return {
    eyes: surprised || spun ? [1.5, 1.5] : challenged ? [0.75, 0.75] : wrappedDance ? [0.6, 0.6] : [1.08, 1.08],
    mouth: surprised || spun ? "round" : challenged ? "flat" : "smile",
    gaze: p > 0.06 && p < 0.38 ? [-0.07, 0] : turn || wrappedDance ? [sway * 0.04, 0.01] : [0.01, 0.01],
    closed: false,
    happy: (p > 0.24 && p < 0.38 && onBeat > 0.6) || turn || (p > 0.82 && p < 0.88) || p > 0.95,
  };
}

// ---------- The Birthday Cake ----------

/** The little cake in hand, and no party. */
function restCake(m: CompanionModel) {
  const c = m.cake!;
  c.dark.visible = c.table.visible = c.dent.visible = c.frosted.visible = c.stuck.group.visible = c.horn.group.visible = false;
  for (const s of [c.wish, c.breath, c.smoke, c.sparks, c.splatter]) s.mesh.visible = false;
  for (const bit of c.confetti) bit.mesh.visible = false;
  for (const { candle } of c.big.lights) candle.rotation.set(0, 0, 0);
  c.mini.visible = true;
  c.flash.material.uniforms.strength.value = 0;
  m.glowEffect.group.visible = true;
}

const cakeScratch = { a: new THREE.Vector3(), b: new THREE.Vector3() };

/**
 * Twelve seconds of birthday. The lights go down to a party glow and a big cake rises in
 * front of Lemma. Lemma closes its eyes and makes a wish, then blows out the candles; one
 * relights with a fizz. It blows again; two relight. It takes an enormous breath, puffs up,
 * leans in to blow, and faceplants into the cake. Up it comes, covered in frosting, a
 * candle stuck on its head, shakes the frosting off, and toots a party horn in a burst of
 * confetti as the cake sinks away.
 */
function performCake(m: CompanionModel, p: number, time: number): PerformanceFace {
  const c = m.cake!, { a, b } = cakeScratch;
  const night = ease(0.0, 0.06, p) * (1 - ease(0.92, 0.98, p));
  c.dark.visible = night > 0.01;
  c.darkMaterial.uniforms.strength.value = night;
  c.darkMaterial.uniforms.time.value = time;
  m.glowEffect.group.visible = night < 0.01;
  c.mini.visible = p < 0.03 || p > 0.96;
  // The big cake rises in front, and sinks away at the end.
  const risen = ease(0.02, 0.08, p) * (1 - ease(0.9, 0.96, p));
  c.table.visible = risen > 0.01;
  c.table.position.set(0, -0.82 - (1 - risen) * 1.0, 0.9);
  // The candles: lit, out, one back, out, two back, out for good when Lemma lands in them.
  const out1 = p > 0.245, back1 = p > 0.31, out2 = p > 0.39, back2 = p > 0.42, gone = p > 0.575;
  c.big.lights.forEach(({ candle, flame }, i) => {
    const lit = !gone && (!out1 || (back1 && i === 0 && !out2) || (back2 && (i === 0 || i === 2)));
    flame.material.uniforms.strength.value = lit ? 0.85 + 0.15 * Math.sin(time * 13 + i) : 0;
    flame.mesh.scale.set(0.6, 1 + 0.12 * Math.sin(time * 9 + i), 1);
    // Knocked flat by the faceplant.
    const knocked = ease(0.575, 0.6, p);
    candle.rotation.set(knocked * (0.9 + i * 0.3), 0, knocked * (i - 1) * 0.8);
  });
  c.dent.visible = p > 0.585;
  // Where the candles' tips are, for smoke and sparks.
  c.table.updateWorldMatrix(true, true);
  const tip = (i: number) => m.root.worldToLocal(c.big.lights[i].candle.localToWorld(a.copy(c.big.lights[i].tip)));
  // The wish: eyes closed, sparkles round the head.
  const wishing = p > 0.07 && p < 0.19;
  c.wish.mesh.visible = wishing;
  if (wishing) {
    const top = m.body.position.y + m.hatOrigin.y;
    for (let i = 0; i < 10; i++) {
      const angle = time * 1.5 + (i / 10) * TAU, on = Math.pow(Math.max(0, Math.sin(time * 4 + i * 1.7)), 6);
      c.wish.place(i, Math.cos(angle) * 0.75, top - 0.15 + Math.sin(angle * 2) * 0.1, Math.sin(angle) * 0.3 + 0.5, 0.17 * on);
      c.wish.paint(i, i % 2 ? "#fff3a8" : "#ffffff", 1.6 * on);
    }
    c.wish.commit();
  }
  // Breathing in, and blowing: puffs from the mouth to the candles.
  const inhale1 = pulse(0.18, 0.22, 0.225, 0.25, p), inhale2 = pulse(0.34, 0.37, 0.375, 0.4, p), big = ease(0.46, 0.555, p) * (1 - ease(0.575, 0.6, p));
  const blowing = (p > 0.22 && p < 0.26) || (p > 0.375 && p < 0.41);
  c.breath.mesh.visible = blowing;
  if (blowing) {
    const from = b.set(m.body.position.x, m.body.position.y - 0.15, m.body.position.z + 1.0), to = tip(1);
    for (let i = 0; i < 12; i++) {
      const u = (time * 3 + i / 12) % 1;
      c.breath.place(i, from.x + (to.x - from.x) * u + Math.sin(i * 2.1) * 0.1 * u, from.y + (to.y - from.y) * u + Math.cos(i * 1.7) * 0.08 * u, from.z + (to.z - from.z) * u + 0.1, 0.14 * (1 - u * 0.4));
      c.breath.paint(i, "#e8f6ff", 0.9 * (1 - u));
    }
    c.breath.commit();
  }
  // Smoke curling up from snuffed candles.
  const smoking = (p > 0.245 && p < 0.33) || (p > 0.39 && p < 0.45);
  c.smoke.mesh.visible = smoking;
  if (smoking) {
    const since = p > 0.39 ? (p - 0.39) / 0.06 : (p - 0.245) / 0.085;
    for (let i = 0; i < 12; i++) {
      const at = tip(i % 3), u = (since + i / 12) % 1;
      c.smoke.place(i, at.x + Math.sin(u * 6 + i) * 0.04, at.y + u * 0.4, at.z, 0.06 + u * 0.08);
      c.smoke.paint(i, "#b8b8c4", 0.4 * (1 - u) * (1 - since * 0.5));
    }
    c.smoke.commit();
  }
  // The trick candles relighting, with a fizz of sparks.
  const fizz = pulse(0.305, 0.31, 0.315, 0.34, p) + pulse(0.415, 0.42, 0.425, 0.45, p);
  c.sparks.mesh.visible = fizz > 0.01;
  if (fizz > 0.01) {
    for (let i = 0; i < 12; i++) {
      const at = tip(p > 0.4 ? (i % 2 ? 0 : 2) : 0), angle = (i / 12) * TAU, r = (1 - fizz) * 0.15 + 0.03;
      c.sparks.place(i, at.x + Math.cos(angle) * r, at.y + Math.sin(angle) * r, at.z + 0.02, 0.05 * fizz);
      c.sparks.paint(i, i % 2 ? "#ffe27a" : "#ff9a3a", 1.6 * fizz);
    }
    c.sparks.commit();
  }
  // Lemma: puffing up to blow, the enormous breath, leaning in, and the faceplant.
  const swell = inhale1 * 0.12 + inhale2 * 0.16 + big * 0.38;
  const plant = pulse(0.555, 0.575, 0.6, 0.64, p);
  m.body.scale.set(1 + swell - plant * 0.05, 1 + swell * 0.8 - plant * 0.18, 1 + swell);
  m.body.position.z += plant * 0.1 + big * 0.04;
  m.body.position.y -= plant * 0.1;
  m.body.rotation.x += plant * 0.55 + big * 0.06;
  // SPLAT: frosting flies, and a flash.
  const splat = p > 0.57 && p < 0.65, su = (p - 0.57) / 0.08;
  c.splatter.mesh.visible = splat;
  if (splat) {
    const at = tip(1);
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * TAU;
      c.splatter.place(i, at.x + Math.cos(angle) * su * 0.7, at.y + Math.abs(Math.sin(angle)) * su * 0.5 - su * su * 0.4, at.z + 0.1, 0.09 * (1 - su));
      c.splatter.paint(i, i % 3 ? "#ffd0e2" : "#ffffff", 1.2 * (1 - su));
    }
    c.splatter.commit();
  }
  c.flash.mesh.position.set(m.body.position.x, m.body.position.y - 0.2, m.body.position.z + 0.9);
  c.flash.material.uniforms.strength.value = pulse(0.57, 0.575, 0.585, 0.62, p) * 1.1;
  c.flash.material.uniforms.turn.value = time * 3;
  // Frosted, with a candle stuck on top; a shake flings it off.
  const shaking = p > 0.76 && p < 0.82;
  c.frosted.visible = p > 0.585 && p < 0.82;
  c.frosted.scale.setScalar(p > 0.79 ? Math.max(0.001, 1 - ease(0.79, 0.82, p)) : 1);
  c.stuck.group.visible = p > 0.585 && p < 0.81;
  c.stuck.lights[0].flame.material.uniforms.strength.value = p < 0.78 ? 0.85 + 0.15 * Math.sin(time * 13) : Math.max(0, 1 - ease(0.78, 0.8, p));
  if (shaking) m.body.rotation.z += Math.sin(time * 40) * 0.18 * pulse(0.76, 0.77, 0.81, 0.82, p);
  if (shaking) {
    c.splatter.mesh.visible = true;
    const su2 = (p - 0.76) / 0.06;
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * TAU + 0.3, r = 0.5 + su2 * 0.7;
      c.splatter.place(i, m.body.position.x + Math.cos(angle) * r, m.body.position.y + Math.sin(angle) * r * 0.7, m.body.position.z + 0.6, 0.08 * (1 - su2));
      c.splatter.paint(i, i % 3 ? "#ffd0e2" : "#ffffff", 1.2 * (1 - su2));
    }
    c.splatter.commit();
  }
  // The party horn, tooting out and curling back; confetti everywhere.
  const toot = pulse(0.83, 0.85, 0.875, 0.9, p);
  c.horn.group.visible = toot > 0.01;
  c.horn.unrolled.scale.set(1, 1, Math.max(0.001, toot * 0.45));
  c.horn.tassel.position.z = toot * 0.45;
  c.horn.tassel.rotation.z = Math.sin(time * 30) * 0.3;
  const party = p > 0.84 && p < 0.99, cu = (p - 0.84) / 0.15;
  c.confetti.forEach(({ mesh, dir, speed, spin }) => {
    mesh.visible = party;
    if (!party) return;
    mesh.position.set(m.body.position.x, m.body.position.y + 0.2, m.body.position.z + 0.5).addScaledVector(dir, cu * speed);
    mesh.position.y -= cu * cu * 1.4;
    mesh.rotation.set(spin.x * cu, spin.y * cu, spin.z * cu);
  });

  const blowFace = blowing || inhale1 > 0.3 || inhale2 > 0.3;
  const suspicious = p > 0.31 && p < 0.34, cross = p > 0.42 && p < 0.46, frosting = p > 0.6 && p < 0.76;
  return {
    eyes: suspicious ? [0.55, 0.55] : cross ? [0.5, 0.5] : frosting ? [1.3, 1.3] : blowFace ? [0.8, 0.8] : [1.05, 1.05],
    mouth: blowFace || big > 0.2 ? "round" : cross ? "frown" : suspicious ? "flat" : "smile",
    gaze: p > 0.18 && p < 0.47 ? [0, -0.05] : [0.01, 0.01],
    closed: wishing || big > 0.5 || plant > 0.3 || shaking,
    happy: (p > 0.265 && p < 0.305) || (p > 0.66 && p < 0.76) || p > 0.83,
  };
}

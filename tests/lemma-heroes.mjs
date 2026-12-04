// Trials of the Heroes: Goals' rewards on every body, locked until earned, the
// Farr's light of destiny, and the Club of Hercules (the Nemean Lion, and the sky
// held up) frame by frame and live. Run Vite on port 1427.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
const page = await browser.newPage({ viewport: { width: 1280, height: 1050 }, colorScheme: "dark" });
const errors = [];
page.on("pageerror", error => errors.push(error.message));
const dialog = page.getByRole("dialog");
const choice = name => dialog.getByRole("button", { name, exact: true });
const preview = page.locator(".lemma-wardrobe-preview .lemma-face");
const shots = ".qa.local/lemma-heroes";
const settled = () => page.waitForFunction(() => document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.renderer === "3d");
const ITEMS = ["Gorgon mask", "Crown of Jamshid", "Ariadne's thread", "Boar helm", "Green girdle", "Farr", "Somersault cloud", "Club of Hercules"];
await mkdir(shots, { recursive: true });
try {
  // Locked for a regular account, each naming the Goals achievement that earns it.
  await page.goto("http://localhost:1427/tests/lemma-preview.html");
  await settled();
  for (const item of ITEMS) assert.equal(await choice(item).getAttribute("data-locked"), "true", `${item} starts locked`);
  await choice("Club of Hercules").hover();
  const card = await page.getByRole("tooltip").innerText();
  for (const part of [/Club of Hercules/, /The Long Game/, /3 goals/, /Goals/]) assert.match(card, part);

  // Everything on, on every body.
  await page.goto("http://localhost:1427/tests/lemma-preview.html?admin");
  await settled();
  for (const [hat, neck, shape] of [["Crown of Jamshid", "Ariadne's thread", "Orb"], ["Boar helm", "Green girdle", "Prism"], ["Crown of Jamshid", "Green girdle", "Pyramid"], ["Boar helm", "Ariadne's thread", "Drop"]]) {
    for (const item of [hat, "Gorgon mask", neck, "Somersault cloud", "Farr", "Club of Hercules", shape]) await choice(item).click();
    await settled();
    await page.waitForTimeout(350);
    await preview.screenshot({ path: `${shots}/${shape.toLowerCase()}.png` });
  }
  await choice("Orb").click();
  assert.deepEqual(await preview.evaluate(n => [n.dataset.finish, n.dataset.facewear, n.dataset.holding, n.dataset.glowEffect]), ["somersault-cloud", "gorgon-mask", "hercules-club", "farr"]);

  const frames = await page.evaluate(async () => {
    const { Color } = await import("/node_modules/three/build/three.module.js");
    const { buildCompanion, disposeModel } = await import("/src/features/lemma/model.ts");
    const { performItem } = await import("/src/features/lemma/itemPerformance.ts");
    const { STANDARD } = await import("/src/features/lemma/look.ts");
    const results = [];
    for (const shape of ["orb", "prism", "pyramid", "drop"]) {
      const m = buildCompanion({ ...STANDARD, shape, accessory: "boar-helm", neckwear: "green-girdle", facewear: "gorgon-mask", glowEffect: "farr", holding: "hercules-club" }, new Color("#2ec4ff"), new Color("#444444"));
      const c = m.club, at = progress => performItem(m, { kind: "hercules-club", progress }, 3);
      const reset = () => { m.body.position.set(0, 0, 0); m.body.rotation.set(0, 0, 0); m.body.scale.setScalar(1); };
      performItem(m, null, 3);
      const out = { shape };
      out.rest = !c.lion.visible && !c.pelt.visible && !c.globe.visible && !c.night.visible && m.hat.visible;
      at(0.14); out.lion = c.lion.visible && c.lion.position.x > 1.9;
      at(0.245); out.swing = m.held.rotation.z < 0;
      at(0.26); out.struck = c.flash.mesh.visible && c.shock.visible;
      reset(); at(0.4); out.hooded = c.pelt.visible && !m.hat.visible && c.night.visible && !c.lion.visible;
      reset(); const held = at(0.55); out.holding = c.globe.visible && m.body.scale.y < 0.9 && held.mouth === "frown" && Math.abs(c.globe.position.x) < 0.2;
      reset(); at(0.645); out.heave = m.body.scale.y > 1 && c.rays.mesh.visible;
      reset(); at(0.85); out.gone = !c.globe.visible && !c.night.visible;
      reset(); const end = at(0.95); out.triumph = end.happy && m.hat.visible;
      // The Farr: a steady glow, with its radiance shining behind.
      const beam = m.glowEffect.group.children[0];
      m.glowEffect.update(1, false);
      const glow = beam.material.uniforms.strength.value;
      m.glowEffect.update(2.5, false);
      const glowLater = beam.material.uniforms.strength.value;
      out.farrRest = glow > 0.15 && glow < 0.3 && glowLater > 0.15 && glowLater < 0.3 && beam.scale.x === 1 && m.glowEffect.group.children[1].scale.x > 0.9;
      m.glowEffect.update(4.5, true);
      out.farrCheer = beam.material.uniforms.strength.value < 0.3; // steady, even when celebrating
      reset(); performItem(m, null, 3);
      out.back = !c.lion.visible && !c.pelt.visible && !c.globe.visible && !c.night.visible && m.hat.visible && m.hat.scale.distanceTo(m.hatScale) < 1e-6 && m.hat.position.equals(m.hatOrigin);
      disposeModel(m.root);
      results.push(out);
    }
    return results;
  });
  for (const f of frames) for (const key of ["rest", "lion", "swing", "struck", "hooded", "holding", "heave", "gone", "triumph", "farrRest", "farrCheer", "back"]) assert.ok(f[key], `${f.shape}: ${key}`);

  // The animation for real.
  await choice("Club of Hercules").click();
  await choice("Preview item animation").click();
  await page.waitForFunction(() => document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.idleRoutine === "hercules-club");
  const started = Date.now();
  for (const [at, name] of [[1.2, "1-lion"], [2.4, "2-swing"], [2.7, "3-struck"], [3.6, "4-hood"], [5.2, "5-the-sky"], [6.5, "6-heave"], [8.9, "7-triumph"]]) {
    await page.waitForTimeout(Math.max(0, at * 1000 - (Date.now() - started)));
    await preview.screenshot({ path: `${shots}/club-${name}.png` });
  }
  await page.waitForFunction(() => !document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.idleRoutine, null, { timeout: 15000 });

  // The Herald, in its own words.
  await dialog.getByRole("tab", { name: "Personality", exact: true }).click();
  await dialog.getByRole("button", { name: /^The Herald/ }).click();
  assert.equal(await preview.getAttribute("data-personality"), "herald");
  assert.deepEqual(errors, []);
  console.log(`Heroes checks passed. Pictures in ${shots}.`);
} finally {
  await browser.close();
}

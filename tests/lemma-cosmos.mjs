// The Cosmos: Learning's rewards on every body, locked until earned, and Event
// Horizon (swallowed by a black hole and spat back out) frame by frame and live. Run Vite on port 1427.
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
const shots = ".qa.local/lemma-cosmos";
const settled = () => page.waitForFunction(() => document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.renderer === "3d");
const ITEMS = ["Stardust lenses", "Planetary halo", "Zodiac collar", "Galactic crown", "Eclipse shades", "Meteor shower", "Spiral galaxy", "Event Horizon"];
await mkdir(shots, { recursive: true });
try {
  // Locked for a regular account, each naming the Learning achievement that earns it.
  await page.goto("http://localhost:1427/tests/lemma-preview.html");
  await settled();
  for (const item of ITEMS) assert.equal(await choice(item).getAttribute("data-locked"), "true", `${item} starts locked`);
  await choice("Event Horizon").hover();
  const card = await page.getByRole("tooltip").innerText();
  for (const part of [/Event Horizon/, /Long Memory/, /15 chapters/, /Learning/]) assert.match(card, part);

  // Everything on, on every body.
  await page.goto("http://localhost:1427/tests/lemma-preview.html?admin");
  await settled();
  for (const [hat, face, shape] of [["Planetary halo", "Stardust lenses", "Orb"], ["Galactic crown", "Eclipse shades", "Prism"], ["Planetary halo", "Eclipse shades", "Pyramid"], ["Galactic crown", "Stardust lenses", "Drop"]]) {
    for (const item of [hat, face, "Zodiac collar", "Spiral galaxy", "Meteor shower", "Event Horizon", shape]) await choice(item).click();
    await settled();
    await page.waitForTimeout(350);
    await preview.screenshot({ path: `${shots}/${shape.toLowerCase()}.png` });
  }
  await choice("Orb").click();
  assert.deepEqual(await preview.evaluate(n => [n.dataset.finish, n.dataset.neckwear, n.dataset.holding, n.dataset.glowEffect]), ["galaxy", "zodiac-collar", "event-horizon", "meteor-shower"]);

  const frames = await page.evaluate(async () => {
    const { Color } = await import("/node_modules/three/build/three.module.js");
    const { buildCompanion, disposeModel } = await import("/src/features/lemma/model.ts");
    const { performItem } = await import("/src/features/lemma/itemPerformance.ts");
    const { STANDARD } = await import("/src/features/lemma/look.ts");
    const results = [];
    for (const shape of ["orb", "prism", "pyramid", "drop"]) {
      const m = buildCompanion({ ...STANDARD, shape, accessory: "galactic-crown", neckwear: "zodiac-collar", facewear: "stardust-lenses", holding: "event-horizon" }, new Color("#2ec4ff"), new Color("#444444"));
      const hz = m.horizon, at = progress => performItem(m, { kind: "event-horizon", progress }, 3);
      performItem(m, null, 3);
      const rest = hz.star.position.clone(), out = { shape };
      out.rest = !hz.hole.visible && !hz.sky.visible && !hz.flash.mesh.visible && !hz.ripple.visible && hz.star.scale.x > 0.9;
      at(0.17); out.giant = hz.star.scale.x > 2.5 && hz.coreMaterial.uniforms.cool.value.r > 0.8;
      at(0.214); out.nova = hz.flash.mesh.visible && hz.star.scale.x < 0.01;
      at(0.3); out.debris = hz.debris.mesh.visible && hz.remnant.visible && hz.sky.visible;
      const pulled = at(0.46);
      out.pulled = hz.hole.visible && hz.inflow.mesh.visible && hz.ripple.visible && hz.rippleMaterial.uniforms.outward.value === 0 && m.body.scale.x > 1.15 && pulled.eyes[0] > 1.3;
      out.swallowed = m.hat.scale.x < 0.1 && m.neckwear.scale.x < 0.2;
      at(0.52); out.sucked = m.body.position.x > 0.2 && m.body.scale.y < 0.8;
      at(0.61); out.inside = !m.body.visible;
      at(0.69); out.spat = m.body.visible && hz.rippleMaterial.uniforms.outward.value === 1 && hz.ripple.visible;
      at(0.729); out.upright = Math.abs(m.body.rotation.z) < 0.05;
      at(0.765); out.letGo = hz.hole.scale.x < 0.2;
      at(0.85); out.givenBack = m.hat.scale.distanceTo(m.hatScale) < 0.01 && m.neckwear.scale.x > 0.99 && !hz.inflow.mesh.visible;
      // The scene sets the body's height, lean and size every frame; do the same here.
      m.body.position.set(0, 0, 0); m.body.rotation.set(0, 0, 0); m.body.scale.setScalar(1);
      performItem(m, null, 3);
      out.back = !hz.hole.visible && !hz.sky.visible && m.hat.position.equals(m.hatOrigin) && m.neckwear.position.equals(m.neckOrigin) && m.facewear.position.equals(m.facewearOrigin) && hz.star.position.distanceTo(rest) < 0.05;
      disposeModel(m.root);
      results.push(out);
    }
    return results;
  });
  for (const f of frames) for (const key of ["rest", "giant", "nova", "debris", "pulled", "swallowed", "sucked", "inside", "spat", "upright", "letGo", "givenBack", "back"]) assert.ok(f[key], `${f.shape}: ${key}`);

  // The animation for real.
  await choice("Event Horizon").click();
  await choice("Preview item animation").click();
  await page.waitForFunction(() => document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.idleRoutine === "event-horizon");
  const started = Date.now();
  for (const [at, name] of [[1.7, "1-giant"], [2.4, "2-supernova"], [3.3, "3-remnant"], [4.4, "4-pulled"], [5.3, "5-sucked-in"], [6.1, "6-inside"], [6.9, "7-spat-out"], [8.2, "8-reborn"], [9.6, "9-home"]]) {
    await page.waitForTimeout(Math.max(0, at * 1000 - (Date.now() - started)));
    await preview.screenshot({ path: `${shots}/event-horizon-${name}.png` });
  }
  await page.waitForFunction(() => !document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.idleRoutine, null, { timeout: 15000 });

  // The Astrologer, in its own words.
  await dialog.getByRole("tab", { name: "Personality", exact: true }).click();
  await dialog.getByRole("button", { name: /^The Astrologer/ }).click();
  assert.equal(await preview.getAttribute("data-personality"), "astrologer");
  assert.deepEqual(errors, []);
  console.log(`Cosmos checks passed. Pictures in ${shots}.`);
} finally {
  await browser.close();
}

// Rome Wasn't Built in a Day: the Project Board's rewards on every body, locked until
// earned, The Stoic, and the Eagle Standard's eagle in flight (and Lemma struck by
// lightning), frame by frame
// and live. Run Vite on port 1427.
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
const shots = ".qa.local/lemma-rome";
const settled = () => page.waitForFunction(() => document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.renderer === "3d");
const ITEMS = ["Gladiator's mask", "Laurel wreath", "Phalerae", "General's cloak", "Centurion's helm", "Triumph", "Jupiter's thunderbolt", "Eagle Standard"];
await mkdir(shots, { recursive: true });
try {
  await page.goto("http://localhost:1427/tests/lemma-preview.html");
  await settled();
  for (const item of ITEMS) assert.equal(await choice(item).getAttribute("data-locked"), "true", `${item} starts locked`);
  await choice("Eagle Standard").hover();
  const card = await page.getByRole("tooltip").innerText();
  for (const part of [/Eagle Standard/, /Shipped It/, /3 projects/, /Project Board/]) assert.match(card, part);

  await page.goto("http://localhost:1427/tests/lemma-preview.html?admin");
  await settled();
  for (const [hat, neck, shape] of [["Laurel wreath", "Phalerae", "Orb"], ["Centurion's helm", "General's cloak", "Prism"], ["Laurel wreath", "General's cloak", "Pyramid"], ["Centurion's helm", "Phalerae", "Drop"]]) {
    for (const item of [hat, "Gladiator's mask", neck, "Jupiter's thunderbolt", "Triumph", "Eagle Standard", shape]) await choice(item).click();
    await settled();
    await page.waitForTimeout(350);
    await preview.screenshot({ path: `${shots}/${shape.toLowerCase()}.png` });
  }
  await choice("Orb").click();
  assert.deepEqual(await preview.evaluate(n => [n.dataset.finish, n.dataset.facewear, n.dataset.holding, n.dataset.glowEffect]), ["thunderbolt", "gladiator-mask", "eagle-standard", "triumph"]);

  const frames = await page.evaluate(async () => {
    const { Color } = await import("/node_modules/three/build/three.module.js");
    const { buildCompanion, disposeModel } = await import("/src/features/lemma/model.ts");
    const { performItem } = await import("/src/features/lemma/itemPerformance.ts");
    const { STANDARD } = await import("/src/features/lemma/look.ts");
    const results = [];
    for (const shape of ["orb", "prism", "pyramid", "drop"]) {
      const m = buildCompanion({ ...STANDARD, shape, accessory: "centurion-helm", neckwear: "general-cloak", facewear: "gladiator-mask", finish: "thunderbolt", glowEffect: "triumph", holding: "eagle-standard" }, new Color("#2ec4ff"), new Color("#444444"));
      const e = m.eagle, at = progress => performItem(m, { kind: "eagle-standard", progress }, 3);
      const reset = () => { m.body.position.set(0, 0, 0); m.body.rotation.set(0, 0, 0); m.body.scale.setScalar(1); };
      performItem(m, null, 3);
      const out = { shape };
      out.rest = !e.flyer.eagle.visible && e.perched.eagle.visible && !e.lightning.visible;
      at(0.07); out.waking = e.perched.eagle.visible && !e.flyer.eagle.visible;
      reset(); at(0.2); out.flying = e.flyer.eagle.visible && !e.perched.eagle.visible && e.trail.mesh.visible && e.flyer.eagle.scale.x > 2;
      reset(); const peck = at(0.39); out.pecked = e.flyer.eagle.visible && !e.trail.mesh.visible && peck.closed && e.flyer.eagle.position.y > 0.7;
      reset(); at(0.54); out.storm = e.storm.visible && e.stormMaterial.uniforms.strength.value > 0.5;
      reset(); const struck = at(0.6025); out.struck = e.lightning.visible && e.flash.mesh.visible && e.xray.visible && e.stuck.visible && struck.eyes[0] > 1.3;
      reset(); at(0.7); out.charred = e.char.visible && e.soot.opacity > 0.8 && e.puffs.some(puff => puff.mesh.visible) && e.stuck.visible && !e.xray.visible;
      reset(); at(0.82); out.carrying = e.flyer.eagle.visible && e.carry.visible && !e.stuck.visible && !e.lightning.visible;
      reset(); at(0.87); out.clean = !e.char.visible;
      reset(); const home = at(0.94); out.home = e.perched.eagle.visible && !e.flyer.eagle.visible && e.gold.emissiveIntensity > 1 && e.wind.value > 2 && home.happy;
      reset(); performItem(m, null, 3);
      out.back = !e.flyer.eagle.visible && e.perched.eagle.visible && !e.char.visible && !e.xray.visible && !e.stuck.visible && !e.storm.visible && e.gold.emissiveIntensity === 0.4 && e.wind.value === 1;
      disposeModel(m.root);
      results.push(out);
    }
    return results;
  });
  for (const f of frames) for (const key of ["rest", "waking", "flying", "pecked", "storm", "struck", "charred", "carrying", "clean", "home", "back"]) assert.ok(f[key], `${f.shape}: ${key}`);

  await choice("Eagle Standard").click();
  await choice("Preview item animation").click();
  await page.waitForFunction(() => document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.idleRoutine === "eagle-standard");
  const started = Date.now();
  for (const [at, name] of [[2.4, "1-roll"], [4.7, "2-peck"], [6.4, "3-storm"], [7.1, "4-bolt"], [8.2, "5-charred"], [9.1, "6-grab"], [11.2, "7-home"]]) {
    await page.waitForTimeout(Math.max(0, at * 1000 - (Date.now() - started)));
    await preview.screenshot({ path: `${shots}/eagle-${name}.png` });
  }
  await page.waitForFunction(() => !document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.idleRoutine, null, { timeout: 15000 });

  await dialog.getByRole("tab", { name: "Personality", exact: true }).click();
  await dialog.getByRole("button", { name: /^The Stoic/ }).click();
  assert.equal(await preview.getAttribute("data-personality"), "stoic");
  assert.deepEqual(errors, []);
  console.log(`Rome checks passed. Pictures in ${shots}.`);
} finally {
  await browser.close();
}

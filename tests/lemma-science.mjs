// Eureka!: University's rewards on every body, locked until earned, The Professor, and
// Newton's Apple, frame by frame and live. Run Vite on port 1427.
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
const shots = ".qa.local/lemma-science";
const settled = () => page.waitForFunction(() => document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.renderer === "3d");
const ITEMS = ["Lab goggles", "Mortarboard", "Tesla's collar", "Chemist's cap", "Curie's vials", "Equations", "Double helix", "Newton's Apple"];
await mkdir(shots, { recursive: true });
try {
  await page.goto("http://localhost:1427/tests/lemma-preview.html");
  await settled();
  for (const item of ITEMS) assert.equal(await choice(item).getAttribute("data-locked"), "true", `${item} starts locked`);
  await choice("Newton's Apple").hover();
  const card = await page.getByRole("tooltip").innerText();
  for (const part of [/Newton's Apple/, /Perfect Attendance/, /3 modules/, /University/]) assert.match(card, part);

  await page.goto("http://localhost:1427/tests/lemma-preview.html?admin");
  await settled();
  for (const [hat, neck, shape] of [["Mortarboard", "Tesla's collar", "Orb"], ["Chemist's cap", "Curie's vials", "Prism"], ["Mortarboard", "Curie's vials", "Pyramid"], ["Chemist's cap", "Tesla's collar", "Drop"]]) {
    for (const item of [hat, "Lab goggles", neck, "Double helix", "Equations", "Newton's Apple", shape]) await choice(item).click();
    await settled();
    await page.waitForTimeout(350);
    await preview.screenshot({ path: `${shots}/${shape.toLowerCase()}.png` });
  }
  await choice("Orb").click();
  assert.deepEqual(await preview.evaluate(n => [n.dataset.finish, n.dataset.facewear, n.dataset.holding, n.dataset.glowEffect]), ["dna-helix", "lab-goggles", "newtons-apple", "equations"]);

  const frames = await page.evaluate(async () => {
    const { Color } = await import("/node_modules/three/build/three.module.js");
    const { buildCompanion, disposeModel } = await import("/src/features/lemma/model.ts");
    const { performItem } = await import("/src/features/lemma/itemPerformance.ts");
    const { STANDARD } = await import("/src/features/lemma/look.ts");
    const results = [];
    for (const shape of ["orb", "prism", "pyramid", "drop"]) {
      const m = buildCompanion({ ...STANDARD, shape, accessory: "mortarboard", neckwear: "tesla-collar", facewear: "lab-goggles", finish: "dna-helix", glowEffect: "equations", holding: "newtons-apple" }, new Color("#2ec4ff"), new Color("#444444"));
      const n = m.newton, at = progress => performItem(m, { kind: "newtons-apple", progress }, 3);
      const reset = () => { m.body.position.set(0, 0, 0); m.body.rotation.set(0, 0, 0); m.body.scale.setScalar(1); };
      performItem(m, null, 3);
      const out = { shape };
      out.rest = !n.tree.visible && !n.bulb.visible && !n.held.bite.visible;
      at(0.2); out.tree = n.tree.visible && n.tree.scale.x > 0.9;
      reset(); const nap = at(0.25); out.dozing = nap.closed && n.falling.group.visible;
      reset(); const bonk = at(0.302); out.bonk = bonk.closed && m.body.scale.y < 0.95;
      reset(); at(0.36); out.stars = n.stars.every(star => star.visible);
      reset(); at(0.5); out.idea = n.bulb.visible && n.cards.some(card => card.material.opacity > 0.5);
      reset(); at(0.72); out.orbits = n.orbiters.every(o => o.group.visible && o.ring.visible) && !n.hanging[0].visible;
      reset(); const end = at(0.96); out.bite = n.held.bite.visible && end.happy && !n.tree.visible;
      reset(); performItem(m, null, 3);
      out.back = !n.tree.visible && !n.bulb.visible && !n.held.bite.visible && n.hanging.every(h => h.visible);
      disposeModel(m.root);
      results.push(out);
    }
    return results;
  });
  for (const f of frames) for (const key of ["rest", "tree", "dozing", "bonk", "stars", "idea", "orbits", "bite", "back"]) assert.ok(f[key], `${f.shape}: ${key}`);

  await choice("Newton's Apple").click();
  await choice("Preview item animation").click();
  await page.waitForFunction(() => document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.idleRoutine === "newtons-apple");
  const started = Date.now();
  for (const [at, name] of [[1.6, "1-tree"], [2.9, "2-falling"], [3.8, "3-stars"], [5.6, "4-idea"], [7.9, "5-orbits"], [10.6, "6-bite"]]) {
    await page.waitForTimeout(Math.max(0, at * 1000 - (Date.now() - started)));
    await preview.screenshot({ path: `${shots}/apple-${name}.png` });
  }
  await page.waitForFunction(() => !document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.idleRoutine, null, { timeout: 15000 });

  await dialog.getByRole("tab", { name: "Personality", exact: true }).click();
  await dialog.getByRole("button", { name: /^The Professor/ }).click();
  assert.equal(await preview.getAttribute("data-personality"), "professor");
  assert.deepEqual(errors, []);
  console.log(`Eureka checks passed. Pictures in ${shots}.`);
} finally {
  await browser.close();
}

// Party Animal: Birthdays' rewards on every body, locked until earned, and the Birthday
// Cake, frame by frame and live. (This set has no personality.) Run Vite on port 1427.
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
const shots = ".qa.local/lemma-party";
const settled = () => page.waitForFunction(() => document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.renderer === "3d");
const ITEMS = ["Party glasses", "Party hat", "Balloon garland", "Confetti", "Disco ball", "Birthday Cake"];
await mkdir(shots, { recursive: true });
try {
  await page.goto("http://localhost:1427/tests/lemma-preview.html");
  await settled();
  for (const item of ITEMS) assert.equal(await choice(item).getAttribute("data-locked"), "true", `${item} starts locked`);
  await choice("Birthday Cake").hover();
  const card = await page.getByRole("tooltip").innerText();
  for (const part of [/Birthday Cake/, /Remembered/, /25 birthdays/, /Birthdays/]) assert.match(card, part);

  await page.goto("http://localhost:1427/tests/lemma-preview.html?admin");
  await settled();
  for (const [hat, neck, shape] of [["Party hat", "Party glasses", "Orb"], ["Party hat", "Party glasses", "Prism"], ["Party hat", "Party glasses", "Pyramid"], ["Party hat", "Party glasses", "Drop"]]) {
    for (const item of [hat, neck, "Balloon garland", "Disco ball", "Confetti", "Birthday Cake", shape]) await choice(item).click();
    await settled();
    await page.waitForTimeout(350);
    await preview.screenshot({ path: `${shots}/${shape.toLowerCase()}.png` });
  }
  await choice("Orb").click();
  assert.deepEqual(await preview.evaluate(n => [n.dataset.finish, n.dataset.facewear, n.dataset.holding, n.dataset.glowEffect]), ["disco-ball", "party-glasses", "birthday-cake", "confetti"]);

  const frames = await page.evaluate(async () => {
    const { Color } = await import("/node_modules/three/build/three.module.js");
    const { buildCompanion, disposeModel } = await import("/src/features/lemma/model.ts");
    const { performItem } = await import("/src/features/lemma/itemPerformance.ts");
    const { STANDARD } = await import("/src/features/lemma/look.ts");
    const results = [];
    for (const shape of ["orb", "prism", "pyramid", "drop"]) {
      const m = buildCompanion({ ...STANDARD, shape, accessory: "party-hat", neckwear: "balloon-garland", facewear: "party-glasses", finish: "disco-ball", glowEffect: "confetti", holding: "birthday-cake" }, new Color("#2ec4ff"), new Color("#444444"));
      const c = m.cake, at = progress => performItem(m, { kind: "birthday-cake", progress }, 3);
      const lit = () => c.big.lights.filter(l => l.flame.material.uniforms.strength.value > 0.1).length;
      const reset = () => { m.body.position.set(0, 0, 0); m.body.rotation.set(0, 0, 0); m.body.scale.setScalar(1); };
      performItem(m, null, 3);
      const out = { shape };
      out.rest = c.mini.visible && !c.table.visible && !c.dark.visible && !c.frosted.visible && !c.horn.group.visible;
      at(0.1); const wish = performItem(m, { kind: "birthday-cake", progress: 0.1 }, 3); out.wish = c.table.visible && wish.closed && lit() === 3 && !c.mini.visible;
      reset(); at(0.28); out.blown = lit() === 0;
      reset(); at(0.33); out.relit = lit() === 1;
      reset(); at(0.44); out.relitTwo = lit() === 2;
      reset(); at(0.53); out.breath = m.body.scale.x > 1.25;
      reset(); at(0.59); out.faceplant = m.body.rotation.x > 0.4 && lit() === 0;
      reset(); at(0.7); out.frosted = c.frosted.visible && c.stuck.group.visible && c.dent.visible;
      reset(); at(0.86); out.party = c.horn.group.visible && !c.frosted.visible && c.confetti.every(bit => bit.mesh.visible);
      reset(); const end = at(0.99); out.end = end.happy && !c.table.visible && c.mini.visible;
      reset(); performItem(m, null, 3);
      out.back = c.mini.visible && !c.table.visible && !c.dark.visible && !c.frosted.visible && !c.stuck.group.visible && c.confetti.every(bit => !bit.mesh.visible);
      disposeModel(m.root);
      results.push(out);
    }
    return results;
  });
  for (const f of frames) for (const key of ["rest", "wish", "blown", "relit", "relitTwo", "breath", "faceplant", "frosted", "party", "end", "back"]) assert.ok(f[key], `${f.shape}: ${key}`);

  await choice("Birthday Cake").click();
  await choice("Preview item animation").click();
  await page.waitForFunction(() => document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.idleRoutine === "birthday-cake");
  const started = Date.now();
  for (const [at, name] of [[1.4, "1-wish"], [3.4, "2-relit"], [6.4, "3-big-breath"], [7.05, "4-faceplant"], [8.4, "5-frosted"], [10.3, "6-party-horn"], [11.3, "7-confetti"]]) {
    await page.waitForTimeout(Math.max(0, at * 1000 - (Date.now() - started)));
    await preview.screenshot({ path: `${shots}/party-${name}.png` });
  }
  await page.waitForFunction(() => !document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.idleRoutine, null, { timeout: 16000 });

  assert.deepEqual(errors, []);
  console.log(`Party Animal checks passed. Pictures in ${shots}.`);
} finally {
  await browser.close();
}

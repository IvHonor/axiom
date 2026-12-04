// The Heist: Finance's rewards on every body, locked until earned, The Mastermind, and
// the Loot Bag, frame by frame and live. Run Vite on port 1427.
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
const shots = ".qa.local/lemma-heist";
const settled = () => page.waitForFunction(() => document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.renderer === "3d");
const ITEMS = ["Night-vision helmet", "Jumpsuit hood", "Gold bars", "Cash bandolier", "Heist mask", "Money glow", "Cash storm", "Loot Bag"];
await mkdir(shots, { recursive: true });
try {
  await page.goto("http://localhost:1427/tests/lemma-preview.html");
  await settled();
  for (const item of ITEMS) assert.equal(await choice(item).getAttribute("data-locked"), "true", `${item} starts locked`);
  await choice("Loot Bag").hover();
  const card = await page.getByRole("tooltip").innerText();
  for (const part of [/Loot Bag/, /On Budget/, /3 months/, /Finance/]) assert.match(card, part);

  await page.goto("http://localhost:1427/tests/lemma-preview.html?admin");
  await settled();
  for (const [hat, neck, shape] of [["Night-vision helmet", "Jumpsuit hood", "Orb"], ["Gold bars", "Cash bandolier", "Prism"], ["Night-vision helmet", "Cash bandolier", "Pyramid"], ["Gold bars", "Jumpsuit hood", "Drop"]]) {
    for (const item of [hat, "Heist mask", neck, "Cash storm", "Money glow", "Loot Bag", shape]) await choice(item).click();
    await settled();
    await page.waitForTimeout(350);
    await preview.screenshot({ path: `${shots}/${shape.toLowerCase()}.png` });
  }
  await choice("Orb").click();
  assert.deepEqual(await preview.evaluate(n => [n.dataset.finish, n.dataset.facewear, n.dataset.holding, n.dataset.glowEffect]), ["cash-storm", "heist-mask", "loot-bag", "money"]);

  const frames = await page.evaluate(async () => {
    const { Color } = await import("/node_modules/three/build/three.module.js");
    const { buildCompanion, disposeModel } = await import("/src/features/lemma/model.ts");
    const { performItem } = await import("/src/features/lemma/itemPerformance.ts");
    const { STANDARD } = await import("/src/features/lemma/look.ts");
    const results = [];
    for (const shape of ["orb", "prism", "pyramid", "drop"]) {
      const m = buildCompanion({ ...STANDARD, shape, accessory: "gold-bars", neckwear: "jumpsuit-hood", facewear: "night-vision", finish: "cash-storm", glowEffect: "money", holding: "loot-bag" }, new Color("#2ec4ff"), new Color("#444444"));
      const h = m.heist, at = progress => performItem(m, { kind: "loot-bag", progress }, 3);
      const lit = () => h.grid.beams.some(beam => beam.pivot.visible);
      const reset = () => { m.body.position.set(0, 0, 0); m.body.rotation.set(0, 0, 0); m.body.scale.setScalar(1); };
      performItem(m, null, 3);
      const out = { shape };
      out.rest = !h.mask.visible && !h.door.vault.visible && !h.dark.visible && !lit() && h.sack.visible && !h.pile.visible && !h.rope.visible;
      at(0.03); out.masked = h.mask.visible && h.dark.visible;
      reset(); at(0.12); out.rope = h.rope.visible && m.body.position.y > 0.5;
      reset(); const tickle = at(0.3); out.tickle = lit() && h.tickle.visible && h.tears[0].visible && tickle.closed;
      reset(); const drill = at(0.47); out.drill = h.drill.drill.visible && !h.sack.visible && h.door.vault.visible && h.sparks.mesh.visible && drill.eyes[0] < 1;
      reset(); at(0.6); out.open = h.door.hinge.rotation.y < -1.5 && h.coins.visible && h.pile.visible;
      reset(); at(0.64); out.buried = m.body.position.y < -0.3 && h.pile.scale.y > 0.8;
      reset(); const alarm = at(0.74); out.alarm = alarm.mouth === "round" && h.stuck.visible && h.rope.visible;
      reset(); at(0.85); out.yanked = m.body.position.y > 2;
      reset(); const end = at(0.99); out.end = end.happy && !h.mask.visible && !h.door.vault.visible && !lit() && Math.abs(m.body.position.y) < 0.1;
      reset(); performItem(m, null, 3);
      out.back = !h.mask.visible && !h.door.vault.visible && !h.pile.visible && !h.rope.visible && !h.coins.visible && !lit() && h.sack.visible;
      disposeModel(m.root);
      results.push(out);
    }
    return results;
  });
  for (const f of frames) for (const key of ["rest", "masked", "rope", "tickle", "drill", "open", "buried", "alarm", "yanked", "end", "back"]) assert.ok(f[key], `${f.shape}: ${key}`);

  await choice("Loot Bag").click();
  await choice("Preview item animation").click();
  await page.waitForFunction(() => document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.idleRoutine === "loot-bag");
  const started = Date.now();
  for (const [at, name] of [[1.4, "1-rope"], [4.0, "2-tickle"], [6.6, "3-drill"], [8.6, "4-avalanche"], [10.2, "5-alarm"], [12.3, "6-rain"], [13.6, "7-home"]]) {
    await page.waitForTimeout(Math.max(0, at * 1000 - (Date.now() - started)));
    await preview.screenshot({ path: `${shots}/heist-${name}.png` });
  }
  await page.waitForFunction(() => !document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.idleRoutine, null, { timeout: 17000 });

  await dialog.getByRole("tab", { name: "Personality", exact: true }).click();
  await dialog.getByRole("button", { name: /^The Mastermind/ }).click();
  assert.equal(await preview.getAttribute("data-personality"), "mastermind");
  assert.deepEqual(errors, []);
  console.log(`Heist checks passed. Pictures in ${shots}.`);
} finally {
  await browser.close();
}

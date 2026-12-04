// Scribes of Thoth: Notes' rewards on every body, locked until earned, The Sphinx, and
// the Sarcophagus, frame by frame and live. Run Vite on port 1427.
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
const shots = ".qa.local/lemma-egypt";
const settled = () => page.waitForFunction(() => document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.renderer === "3d");
const ITEMS = ["Eye of Horus", "Pharaoh's headdress", "Crook and flail", "Scarab crown", "Mask of Anubis", "Hieroglyphs", "Desert sands", "Sarcophagus"];
await mkdir(shots, { recursive: true });
try {
  await page.goto("http://localhost:1427/tests/lemma-preview.html");
  await settled();
  for (const item of ITEMS) assert.equal(await choice(item).getAttribute("data-locked"), "true", `${item} starts locked`);
  await choice("Sarcophagus").hover();
  const card = await page.getByRole("tooltip").innerText();
  for (const part of [/Sarcophagus/, /Note Habit/, /8 weeks/, /Notes/]) assert.match(card, part);

  await page.goto("http://localhost:1427/tests/lemma-preview.html?admin");
  await settled();
  for (const [hat, neck, shape] of [["Pharaoh's headdress", "Eye of Horus", "Orb"], ["Scarab crown", "Mask of Anubis", "Prism"], ["Pharaoh's headdress", "Mask of Anubis", "Pyramid"], ["Scarab crown", "Eye of Horus", "Drop"]]) {
    for (const item of [hat, neck, "Crook and flail", "Desert sands", "Hieroglyphs", "Sarcophagus", shape]) await choice(item).click();
    await settled();
    await page.waitForTimeout(350);
    await preview.screenshot({ path: `${shots}/${shape.toLowerCase()}.png` });
  }
  await choice("Orb").click();
  assert.deepEqual(await preview.evaluate(n => [n.dataset.finish, n.dataset.facewear, n.dataset.holding, n.dataset.glowEffect]), ["desert-sands", "eye-of-horus", "sarcophagus", "hieroglyphs"]);

  const frames = await page.evaluate(async () => {
    const { Color } = await import("/node_modules/three/build/three.module.js");
    const { buildCompanion, disposeModel } = await import("/src/features/lemma/model.ts");
    const { performItem } = await import("/src/features/lemma/itemPerformance.ts");
    const { STANDARD } = await import("/src/features/lemma/look.ts");
    const results = [];
    for (const shape of ["orb", "prism", "pyramid", "drop"]) {
      const m = buildCompanion({ ...STANDARD, shape, accessory: "nemes", neckwear: "crook-flail", facewear: "anubis-mask", finish: "desert-sands", glowEffect: "hieroglyphs", holding: "sarcophagus" }, new Color("#2ec4ff"), new Color("#444444"));
      const t = m.tomb, at = progress => performItem(m, { kind: "sarcophagus", progress }, 3);
      const reset = () => { m.body.position.set(0, 0, 0); m.body.rotation.set(0, 0, 0); m.body.scale.setScalar(1); };
      performItem(m, null, 3);
      const out = { shape };
      out.rest = t.mini.visible && !t.big.visible && !t.dark.visible && !t.wrap.group.visible && !t.who.group.visible && !t.wall.visible;
      at(0.1); out.rises = t.big.visible && t.dark.visible && !t.mini.visible;
      reset(); at(0.18); out.challenge = t.who.group.visible && t.lid.rotation.y < -1.5 && t.who.arm.rotation.z < -1.2;
      reset(); at(0.3); out.wall = t.wall.visible && t.tiles.some(tile => tile.material.uniforms.strength.value > 0.4) && t.torches.every(torch => torch.torch.visible);
      reset(); const turn = at(0.42); out.turn = turn.happy && t.who.group.visible;
      reset(); at(0.6); out.caught = t.strand.visible && t.wrap.group.visible;
      reset(); const wrapped = at(0.74); out.wrapped = t.wrap.group.visible && t.who.wrapped.scale.x < 0.1 && t.who.eyes.visible && wrapped.eyes[0] < 1;
      reset(); at(0.86); out.burst = !t.wrap.group.visible && t.shower.every(g => g.mesh.visible) && t.strips.every(s => s.mesh.visible);
      reset(); at(0.95); out.shut = t.lid.rotation.y > -0.05 && !t.who.group.visible;
      reset(); const end = at(0.99); out.end = end.happy && !t.big.visible && t.mini.visible && !t.wall.visible;
      reset(); performItem(m, null, 3);
      out.back = t.mini.visible && !t.big.visible && !t.dark.visible && !t.wrap.group.visible && !t.strand.visible && !t.wall.visible && t.shower.every(g => !g.mesh.visible);
      disposeModel(m.root);
      results.push(out);
    }
    return results;
  });
  for (const f of frames) for (const key of ["rest", "rises", "challenge", "wall", "turn", "caught", "wrapped", "burst", "shut", "end", "back"]) assert.ok(f[key], `${f.shape}: ${key}`);

  await choice("Sarcophagus").click();
  await choice("Preview item animation").click();
  await page.waitForFunction(() => document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.idleRoutine === "sarcophagus");
  const started = Date.now();
  for (const [at, name] of [[1.2, "1-rises"], [2.8, "2-challenge"], [4.6, "3-mummy-dances"], [6.6, "4-lemma-dances"], [10.8, "5-wrapped-dance"], [12.8, "6-burst"], [14.3, "7-bow"]]) {
    await page.waitForTimeout(Math.max(0, at * 1000 - (Date.now() - started)));
    await preview.screenshot({ path: `${shots}/egypt-${name}.png` });
  }
  await page.waitForFunction(() => !document.querySelector(".lemma-wardrobe-preview .lemma-face")?.dataset.idleRoutine, null, { timeout: 19000 });

  await dialog.getByRole("tab", { name: "Personality", exact: true }).click();
  await dialog.getByRole("button", { name: /^The Sphinx/ }).click();
  assert.equal(await preview.getAttribute("data-personality"), "sphinx");
  assert.deepEqual(errors, []);
  console.log(`Scribes of Thoth checks passed. Pictures in ${shots}.`);
} finally {
  await browser.close();
}

import assert from "node:assert/strict";
import { test } from "node:test";
import { clean, click, context, copied, frame, hover, isPicking, open, page, shown, start, ui, RESET } from "../harness.mjs";

const parts = () => ui(".outlines rect, #label, #menu").count();

test("what is drawn at an element disappears with it: hovered, commented on, in the menu, copied", async () => {
  const remove = async () => {
    await page.evaluate(() => {
      window.kept = document.querySelector("#reset");
      window.kept.remove();
    });
    await frame();
  };
  const putBack = () => page.evaluate(() => document.querySelector("#add").after(window.kept));
  await start();
  await hover("#reset");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowDown");
  assert.equal(await ui("rect.line").count(), 1);
  await remove();
  assert.equal(await ui(".outlines rect").count(), 0);
  assert.equal(await ui("#label").count(), 0);
  await putBack();
  for (const open of [() => page.keyboard.press("Enter"), () => click("#reset", { button: "right" })]) {
    if (!(await isPicking())) await start();
    await page.mouse.move(5, 5);
    await hover("#reset");
    await open();
    assert.equal(await ui("rect.line").count(), 1);
    await remove();
    assert.equal(await parts(), 0);
    assert.equal(await isPicking(), false);
    await putBack();
  }
  await start();
  await click("#reset");
  await copied(RESET);
  assert.equal(await ui("rect.line").count(), 1);
  await remove();
  assert.equal(await parts(), 0);
  clean();
});

test("a hidden element has no box, and gets it back when it shows again", async () => {
  await start();
  await hover("#reset");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowDown");
  for (const [name, value] of [["display", "none"], ["visibility", "hidden"]]) {
    const set = (value) => page.evaluate(([name, value]) => (document.querySelector("#reset").style[name] = value), [name, value]);
    await set(value);
    await frame();
    assert.equal(await ui(".outlines rect").count(), 0);
    assert.ok((await ui("#label").boundingBox()).x < -900);
    await set("");
    await frame();
    assert.equal(await ui("rect.line").count(), 1);
  }
});

test("nothing runs while nothing is drawn, and nothing is written while nothing moves", async () => {
  // Before the picker starts, because it keeps the browser's own function.
  await context.addInitScript(() => {
    const real = window.requestAnimationFrame.bind(window);
    window.asked = 0;
    window.requestAnimationFrame = (call) => (window.asked++, real(call));
  });
  await open();
  const asked = async () => {
    await page.evaluate(() => (window.asked = 0));
    await page.waitForTimeout(200);
    return page.evaluate(() => window.asked);
  };
  assert.equal(await asked(), 0);
  await shown();
  await start();
  await hover("#reset");
  assert.ok((await asked()) > 3);
  const writes = await page.evaluate(async () => {
    let count = 0;
    const seen = new MutationObserver((records) => (count += records.filter(({ target }) => !target.closest?.(".probe")).length));
    seen.observe(document.querySelector("veintap-picker").shadowRoot, { subtree: true, attributes: true, childList: true, characterData: true });
    await new Promise((done) => setTimeout(done, 200));
    return count;
  });
  assert.equal(writes, 0);
  await click("#reset");
  await copied(RESET);
  await ui("#label").waitFor({ state: "detached" });
  assert.equal(await asked(), 0);
});

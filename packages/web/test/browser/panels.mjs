import assert from "node:assert/strict";
import { test } from "node:test";
import { RESET, clean, click, clipboard, copied, events, frame, hover, inner, isPicking, page, start, ui, settled } from "../harness.mjs";

test("Enter opens a comment that goes before the context", async () => {
  await start();
  await hover("#reset");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Make it <red>");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("and big");
  assert.equal(await page.locator("#field").inputValue(), "typed text");
  await page.keyboard.press("Enter");
  await copied(`Make it <red>\nand big\n\n${RESET}`);
  assert.deepEqual(await events(), []);
  clean();
});

test("the context menu copies the element or its path", async () => {
  await start();
  await click("#reset", { button: "right" });
  await ui('#menu [role="menu"]').waitFor();
  assert.deepEqual(await ui('[role="menuitem"] > span:first-child').allTextContents(), ["Copy", "Comment", "Copy path"]);
  assert.deepEqual(await ui("#menu .keys").allTextContents(), ["Ctrl+C", ""]);
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await copied("src/main.blood:18:13");
  assert.deepEqual(await events(), []);
  await start();
  await click("#reset", { button: "right" });
  await ui("#item-0").click();
  await copied(RESET);
  await start();
  await click("#inner", { button: "right" });
  assert.equal(await ui("#item-2").textContent(), "Copy path of <button>");
});

test("the context menu: keyboard, sliding highlight, focus, and room at the edges", async () => {
  await page.locator("#field").focus();
  await start(650);
  await click("#reset", { button: "right" });
  const active = () => ui("#menu-list").getAttribute("aria-activedescendant");
  assert.equal(await inner(), "menu-list");
  assert.equal(await active(), null);
  assert.equal(await ui("#menu .rail").evaluate((rail) => getComputedStyle(rail).opacity), "0");
  await page.keyboard.press("ArrowDown");
  assert.equal(await active(), "item-0");
  await page.keyboard.press("Tab");
  assert.equal(await active(), "item-1");
  await page.waitForTimeout(150);
  const rail = await ui("#menu .rail").boundingBox();
  const row = await ui("#item-1").boundingBox();
  for (const side of ["x", "y", "width", "height"]) assert.ok(Math.abs(rail[side] - row[side]) <= 1, side);
  await ui("#item-0").hover();
  assert.equal(await active(), "item-0");
  await click("#title", { button: "right" });
  assert.equal(await ui("#menu .line").textContent(), "draw.button");
  await page.keyboard.press("Escape");
  assert.equal(await isPicking(), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), "field");
  assert.deepEqual(await events(), []);

  await page.setViewportSize({ width: 300, height: 160 });
  await start(650);
  await click("#reset", { button: "right" });
  await settled();
  const menu = await ui("#menu .panel").boundingBox();
  assert.ok(menu.x >= 0 && menu.y >= 0 && menu.x + menu.width <= 300 && menu.y + menu.height <= 160);
});

test("a menu row without a source is off", async () => {
  await start();
  await click("#orphan", { button: "right" });
  assert.equal(await ui("#item-2").isDisabled(), true);
  assert.equal(await ui("#item-0").isDisabled(), false);
});

test("a refused clipboard is reported, not hidden", async () => {
  await page.evaluate(() => {
    document.execCommand = () => false;
    navigator.clipboard.writeText = () => Promise.reject(new Error("refused"));
  });
  await start();
  await click("#reset");
  await ui("#retry").waitFor();
  assert.equal(await ui(".label .where").textContent(), "Couldn't copy");
  assert.equal(await clipboard(), "untouched");
  assert.equal(await isPicking(), true);
});

test("a click outside a comment asks first, and No keeps the text", async () => {
  await start();
  await hover("#reset");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Keep me");
  await click("#title");
  assert.equal(await inner(), "yes");
  assert.match(await ui("#label").textContent(), /Discard\?/);
  await ui("#no").click();
  assert.equal(await inner(), "comment");
  assert.equal(await ui("#comment").inputValue(), "Keep me");
  await click("#title");
  await page.keyboard.press("Enter");
  assert.equal(await isPicking(), false);
  assert.equal(await clipboard(), "untouched");
  assert.deepEqual(await events(), []);
});

test("the label shows a slow copy, then Copied, and leads to the menu", async () => {
  await page.evaluate(() => {
    document.execCommand = () => false;
    const write = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = (text) => new Promise((done) => (window.letGo = () => done(write(text))));
  });
  await start();
  await click("#reset");
  assert.equal(await ui("#label .shimmer").textContent(), "Copying…");
  await page.evaluate(() => window.letGo());
  await copied(RESET);
  await ui("#more").click();
  await ui("#menu").waitFor();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.evaluate(() => window.letGo());
  await copied("src/main.blood:18:13");
});

test("Retry copies after a refusal, and Ok lets go", async () => {
  await page.evaluate(() => {
    window.real = document.execCommand.bind(document);
    document.execCommand = () => false;
    navigator.clipboard.writeText = () => Promise.reject(new Error("refused"));
  });
  await start();
  await click("#reset");
  await ui("#ok").click();
  assert.equal(await ui("#retry").count(), 0);
  await click("#reset");
  await ui("#retry").waitFor();
  assert.equal(await inner(), "retry");
  await page.evaluate(() => (document.execCommand = window.real));
  await page.keyboard.press("Enter");
  await copied(RESET);
});

test("the label's arrow points at the pointer and the label stays in the window", async () => {
  await start();
  const box = await page.locator("#title").boundingBox();
  await page.mouse.move(box.x + 200, box.y + 5);
  await frame();
  const arrow = await ui("#label .arrow").boundingBox();
  assert.ok(Math.abs(arrow.x + arrow.width / 2 - (box.x + 200)) <= 1);
  await page.mouse.move(box.x + 2, box.y + 5);
  await frame();
  assert.ok((await ui("#label .panel").boundingBox()).x >= 8);
});

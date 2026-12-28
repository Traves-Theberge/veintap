import assert from "node:assert/strict";
import { test } from "node:test";
import { ADD, PAGE_LINE, RESET, clean, click, clipboard, copied, events, hold, hover, isPicking, open, page, start, ui } from "../harness.mjs";

test("Ctrl+C still copies selected text and text in a field", async () => {
  await page.evaluate(() => getSelection().selectAllChildren(document.querySelector("#prose")));
  await page.keyboard.press("Control+c");
  assert.equal(await isPicking(), false);
  assert.equal(await clipboard(), "Some prose to select.");
  await page.evaluate(() => getSelection().removeAllRanges());
  await page.locator("#field").focus();
  await page.locator("#field").selectText();
  await page.keyboard.press("Control+c");
  assert.equal(await isPicking(), false);
  assert.equal(await clipboard(), "typed text");
});

test("Escape cancels without copying or telling the page", async () => {
  await start();
  await hover("#reset");
  await page.keyboard.press("Escape");
  assert.equal(await isPicking(), false);
  assert.equal(await ui(".outlines rect").count(), 0);
  assert.deepEqual(await events(), []);
  assert.equal(await clipboard(), "untouched");
});

test("Shift+click selects several; releasing Shift copies them", async () => {
  await start();
  await page.keyboard.down("Shift");
  const add = await page.locator("#add").boundingBox();
  await page.mouse.click(add.x + 4, add.y + 4);
  await click("#title");
  await click("#reset");
  await click("#title");
  assert.equal(await ui("rect.line").count(), 3);
  assert.equal(await clipboard(), "untouched");
  await page.keyboard.up("Shift");
  await copied(`${ADD}\n${RESET}`);
  assert.deepEqual(await events(), []);
});

test("arrow keys move through the tree and Ctrl+C copies the result", async () => {
  await start();
  await hover("#inner");
  await page.keyboard.press("ArrowUp");
  assert.equal(await ui("#label .line").textContent(), "draw.button");
  assert.match(await ui(".say").textContent(), /button "Add one", src\/main\.blood:17:13/);
  await page.keyboard.press("ArrowUp");
  assert.equal(await ui("#label .line").textContent(), "draw.div");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  assert.equal(await ui("#label .line").textContent(), "draw.button");
  await page.keyboard.press("Control+c");
  await copied(RESET);
  assert.deepEqual(await events(), []);
});

test("hostile page text stays text", async () => {
  await start();
  await hover("#hostile");
  await page.keyboard.press("Enter");
  assert.equal(await page.locator("veintap-picker img").count(), 0);
  await page.keyboard.press("Enter");
  await copied(`[<p id="hostile">"&gt;&lt;img src=x onerror=alert(1)&gt; second line</p> in counter.draw (at src/main.blood:22:9)]${PAGE_LINE}`);
  clean();
});

test("hold mode ends when the keys go up; the options reach the picker", async () => {
  await open(`?options=${encodeURIComponent('data-activation-mode="hold" data-key-hold-duration="50" data-allow-activation-inside-input="false"')}`);
  await page.keyboard.down("Control");
  await page.keyboard.down("c");
  await page.waitForTimeout(120);
  await page.keyboard.down("c");
  assert.equal(await isPicking(), true);
  await page.keyboard.up("c");
  assert.equal(await isPicking(), false);
  await page.keyboard.up("Control");
  await page.locator("#field").focus();
  await hold(600);
  assert.equal(await isPicking(), false);
});

test("in a text field the hold is longer, and typing does not reach the field while picking", async () => {
  await page.locator("#field").focus();
  await hold(250);
  assert.equal(await isPicking(), false);
  await hold(650);
  assert.equal(await isPicking(), true);
  await page.keyboard.type("abc");
  assert.equal(await page.locator("#field").inputValue(), "typed text");
});

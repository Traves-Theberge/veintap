import assert from "node:assert/strict";
import { test } from "node:test";
import { ADD, RESET, clean, click, clipboard, events, frame, hover, page, shown, ui } from "../harness.mjs";

const comment = async (selector, text) => {
  await click(selector);
  await ui("#comment").waitFor();
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
  await ui("#ask").waitFor({ state: "detached" });
};
const begin = () => page.evaluate(() => window.__VEINTAP__.comment());
const words = () => ui(".note .words").allTextContents();
const two = async () => {
  await shown();
  await begin();
  await comment("#add", "Bigger");
  assert.equal(await page.evaluate(() => window.__VEINTAP__.isActive()), true);
  await comment("#reset", "Red");
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => window.__VEINTAP__.isActive()), false);
};

test("one comment follows the other, the toolbar counts them, and one copy takes them all", async () => {
  await page.evaluate(() => {
    window.told = [];
    addEventListener("veintap:copied", ({ detail }) => window.told.push(detail.comments.map(({ text, elements }) => [text, ...elements.map(({ element, filePath }) => `${element.id} ${filePath}`)])));
  });
  assert.equal(await ui("#count").count(), 0);
  await two();
  assert.equal(await ui("#count").textContent(), "2");
  assert.equal(await clipboard(), `Red\n\n${RESET}`);
  await ui("#count").click();
  assert.deepEqual(await words(), ["Bigger", "Red"]);
  assert.deepEqual(await ui(".note .tag").allTextContents(), ["draw.button", "draw.button"]);
  await ui("#copyall").click();
  await ui("#copyall", { hasText: "Copied" }).waitFor();
  assert.equal(await clipboard(), `Bigger\n\n${ADD}\n\nRed\n\n${RESET}`);
  const file = "src/main.blood";
  assert.deepEqual(await page.evaluate(() => window.told), [[["Bigger", `add ${file}`]], [["Red", `reset ${file}`]], [["Bigger", `add ${file}`], ["Red", `reset ${file}`]]]);
  assert.deepEqual(await events(), []);
  clean();
});

test("a comment in the list points at its element, and can be removed; clearing asks", async () => {
  await two();
  await ui("#count").click();
  const box = await ui("#notes .panel").boundingBox();
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 900 && box.y + box.height <= 700, JSON.stringify(box));
  await ui(".says").nth(1).hover();
  await ui(".set rect.line").waitFor();
  const [line, reset] = [await ui(".set rect.line").boundingBox(), await page.locator("#reset").boundingBox()];
  for (const side of ["x", "y", "width", "height"]) assert.ok(Math.abs(line[side] - reset[side]) <= 1, side);
  await ui(".remove").first().click();
  assert.deepEqual(await words(), ["Red"]);
  assert.equal(await ui("#count").textContent(), "1");
  await ui("#clear").click();
  assert.deepEqual(await words(), ["Red"]);
  await ui("#clear").click();
  assert.equal(await ui("#notes").count(), 0);
  assert.equal(await ui("#count").count(), 0);
  await page.reload();
  await shown();
  assert.equal(await ui("#count").count(), 0);
  clean();
});

test("comments are there after a reload, and still find their elements", async () => {
  await two();
  await page.reload();
  await ui("#count").waitFor();
  assert.equal(await ui("#count").textContent(), "2");
  await shown();
  await ui("#count").click();
  await ui(".says").first().click();
  await ui(".set rect.line").waitFor();
  const [line, add] = [await ui(".set rect.line").boundingBox(), await page.locator("#add").boundingBox()];
  assert.ok(Math.abs(line.x - add.x) <= 1 && Math.abs(line.y - add.y) <= 1);
  await page.evaluate(() => addEventListener("veintap:copied", ({ detail }) => (window.last = detail.comments.map((one) => one.elements[0].element.id))));
  await ui("#copyall").click();
  await ui("#copyall", { hasText: "Copied" }).waitFor();
  assert.equal(await clipboard(), `Bigger\n\n${ADD}\n\nRed\n\n${RESET}`);
  assert.deepEqual(await page.evaluate(() => window.last), ["add", "reset"]);
  clean();
});

test("a page without storage keeps its comments while it is open", async () => {
  await page.evaluate(() => Object.defineProperty(window, "sessionStorage", { get: () => { throw new DOMException("no", "SecurityError"); } }));
  await two();
  assert.equal(await ui("#count").textContent(), "2");
  clean();
});

test("the list works with the keyboard, and gives the focus back", async () => {
  await two();
  await ui("#count").focus();
  await page.keyboard.press("Enter");
  await ui("#notes").waitFor();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  assert.deepEqual(await words(), ["Red"]);
  await page.keyboard.press("Escape");
  assert.equal(await ui("#notes").count(), 0);
  assert.equal(await page.evaluate(() => document.querySelector("veintap-picker").shadowRoot.activeElement?.id), "count");
  clean();
});

test("the next element is outlined at once, while the last one says Copied", async () => {
  await shown();
  await begin();
  await comment("#add", "Bigger");
  await hover("#reset");
  await frame();
  assert.equal(await ui("#flow rect.line").count(), 1);
  assert.equal(await ui(".label .where").textContent(), "Copied");
  clean();
});

test("Space opens a comment, also right after a click on the toolbar's button, and is typed in it", async () => {
  await shown();
  await ui("#toggle").click();
  await hover("#add");
  await page.keyboard.press("Space");
  await ui("#comment").waitFor();
  await page.keyboard.type("Two words");
  await page.keyboard.press("Enter");
  await ui("#ask").waitFor({ state: "detached" });
  assert.equal(await clipboard(), `Two words\n\n${ADD}`);
  assert.deepEqual(await events(), []);
  clean();
});

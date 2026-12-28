import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { clean, clipboard, context, events, open, page, ui } from "../harness.mjs";

const HEADLINE = '[<h2 id="headline">Headline</h2> in demo.window (at src/demo.blood:4:9)]\n  in demo.window <div> (at src/demo.blood:3:5)\n  in page.draw <main> (at src/page.blood:1:1)';
const demo = (selector) => page.locator(`veintap-demo ${selector}`);
const run = (body, arg) => page.evaluate(body, arg);
const create = () =>
  run(async () => {
    const { createGrabDemo } = await import("/veintap/demo.js");
    window.copies = [];
    window.demo = await createGrabDemo({
      container: document.querySelector("#stage"),
      scopeContainer: document.querySelector("#window"),
      onCopy: (text) => void window.copies.push(text),
    });
  });
const pick = (selector) =>
  run(async (selector) => {
    const { x, y } = window.demo.centerOf(document.querySelector(selector));
    await window.demo.moveCursor(x, y, 60);
    window.demo.api.activate();
    window.demo.syncPointer();
    await window.demo.wait(50);
  }, selector);

beforeEach(async () => {
  await context.pages()[0].close();
  await open("demo");
  await create();
});

test("the demo picks and copies with the real picker, and gives the text to the page", async () => {
  assert.equal(await run(() => getComputedStyle(document.querySelector("#stage")).position), "relative");
  await pick("#headline");
  const box = await page.locator("#headline").boundingBox();
  const line = await demo("rect.line").boundingBox();
  for (const side of ["x", "y", "width", "height"]) assert.ok(Math.abs(box[side] - line[side]) <= 3, side);
  const label = await demo("#label").boundingBox();
  assert.ok(label.y >= box.y + box.height && label.y < box.y + box.height + 20);
  await run(async () => {
    const { x, y } = window.demo.centerOf(document.querySelector("#headline"));
    await window.demo.click(x, y);
  });
  await demo(".done").waitFor();
  assert.deepEqual(await run(() => window.copies), [HEADLINE]);
  assert.equal(await run(() => window.demo.api.isActive()), false);
  await run(() => window.demo.api.reset());
  assert.equal(await demo("#label").count(), 0);
  assert.equal(await clipboard(), "untouched");
  assert.equal(await run(() => Object.keys(localStorage).length), 0);
  assert.equal(await ui("#label").count(), 0);
  clean();
});

test("the demo ignores a person, whose input still reaches the page", async () => {
  await pick("#headline");
  await events();
  const line = await page.locator("#line").boundingBox();
  await page.mouse.move(line.x + 5, line.y + 5);
  await page.waitForTimeout(50);
  assert.match(await demo(".say").textContent(), /Picking/);
  const width = (await page.locator("#headline").boundingBox()).width;
  assert.ok(Math.abs((await demo("rect.line").boundingBox()).width - width) <= 3);
  await page.mouse.click(line.x + 5, line.y + 5);
  await page.keyboard.press("Escape");
  assert.ok((await events()).includes("click:line:"));
  assert.equal(await run(() => window.demo.api.isActive()), true);
  assert.deepEqual(await run(() => window.copies), []);
  assert.equal(await page.locator("#line").evaluate((el) => getComputedStyle(el).cursor), "auto");
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    assert.notEqual(await run(() => document.activeElement.localName), "veintap-demo");
  }
});

test("the demo picks nothing outside its scope, and its toolbar and glow stay inside", async () => {
  await pick("#terminal");
  assert.equal(await demo(".outlines rect").count(), 0);
  await page.waitForTimeout(950);
  const scope = await page.locator("#window").boundingBox();
  const bar = await demo("#bar .panel").boundingBox();
  assert.ok(Math.abs(bar.x + bar.width / 2 - scope.x - scope.width / 2) <= 3);
  assert.ok(Math.abs(bar.y + bar.height + 16 - scope.y - scope.height) <= 3);
  await run(async () => {
    window.scrollTo(0, 60);
    await window.demo.wait(100);
  });
  assert.ok(Math.abs((await demo("#bar .panel").boundingBox()).y - bar.y + 60) <= 2);
});

test("the demo types a comment, presses keys and drags", async () => {
  await pick("#headline");
  await run(async () => {
    window.demo.pressKey("Enter");
    await window.demo.wait(50);
    await window.demo.typeText("make this bigger", window.demo.getInput(), 5);
    window.demo.pressKey("Enter", window.demo.getInput());
    await window.demo.wait(50);
  });
  assert.deepEqual(await run(() => window.copies), [`make this bigger\n\n${HEADLINE}`]);
  await run(async () => {
    window.demo.api.reset();
    window.demo.setCursorPosition(4, 4);
    window.demo.api.activate();
    await window.demo.drag(395, 120, 80);
    await window.demo.wait(50);
  });
  assert.match(await run(() => window.copies[1]), /Headline[^]*A line of text/);
});

test("cancel stops a step and what follows it; a disposed demo leaves the page as it was", async () => {
  await assert.rejects(create(), /one demo at a time/);
  await run(async () => {
    window.demo.api.activate();
    const { x, y } = window.demo.centerOf(document.querySelector("#headline"));
    const clicked = window.demo.click(x, y);
    window.demo.cancel();
    await clicked;
    window.demo.dispose();
    window.demo.dispose();
  });
  assert.deepEqual(await run(() => window.copies), []);
  assert.equal(await page.locator("veintap-demo").count(), 0);
  assert.equal(await run(() => document.querySelector("#stage").style.position), "");
  assert.equal(await run(() => document.querySelector("#stage").children.length), 2);
  await create();
  await pick("#line");
  assert.equal(await demo("rect.line").count(), 1);
  clean();
});

test("the demo's box and label stay on the headline while a panel opens beside it", async () => {
  await pick("#headline");
  const seen = await run(async () => {
    const headline = document.querySelector("#headline");
    const { x, y } = window.demo.centerOf(headline);
    await window.demo.click(x, y);
    await window.demo.wait(60);
    window.watched = "veintap-demo";
    const stop = window.watch(() => [headline]);
    document.querySelector("#window").style.cssText = "display:grid;justify-items:center;transition:width 300ms, margin 300ms;";
    await window.frames_(3);
    document.querySelector("#window").style.width = "250.3px";
    document.querySelector("#window").style.marginLeft = "31.7px";
    await window.frames_(30);
    return stop();
  });
  assert.ok(seen.frames > 25 && seen.moved > 30, JSON.stringify(seen));
  assert.ok(seen.box <= 0.5 && seen.label <= 0.5 && seen.arrow <= 0.5, JSON.stringify(seen));
});

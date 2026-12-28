import assert from "node:assert/strict";
import { test } from "node:test";
import { clean, clipboard, copied, elsewhere, frame, hold, inner, isPicking, middle, page, start, ui } from "../harness.mjs";

const ONE = '[<h1 id="one">Framed</h1> in b.page (at src/b.blood:1:1)]\n  in counter.draw <iframe> (at src/main.blood:26:9)\n  in counter.page <main> (at src/main.blood:10:5)';
/** Puts another page in the fixture's frame and gives it. */
const load = async (path) => {
  await page.evaluate(
    (path) =>
      new Promise((done) => {
        const frame = document.querySelector("#frame");
        frame.style.cssText = "width:400px;height:120px";
        frame.onload = done;
        frame.src = path;
      }),
    path,
  );
  return page.frames().find((one) => one.url().endsWith(path));
};
/** The middle of an element of the frame, in the window. */
const spot = async (inFrame, selector) => {
  const box = await inFrame.locator(selector).boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
};
const addField = (inFrame) =>
  inFrame.evaluate(() => {
    const field = document.body.appendChild(document.createElement("input"));
    field.id = "inside";
    field.value = "typed";
    window.keys = [];
    document.addEventListener("keydown", (event) => window.keys.push(event.key));
  });

test("the keys work while the focus is in a frame, and its element is copied", async () => {
  const inFrame = await load("/inner.html");
  await addField(inFrame);
  await inFrame.locator("#one").click();
  await start();
  await inFrame.evaluate(() => (window.keys.length = 0));
  await page.mouse.move(...(await spot(inFrame, "#one")));
  await frame();
  await page.keyboard.press("Control+c");
  await copied(ONE);
  assert.deepEqual(await inFrame.evaluate(() => window.keys), ["Control"]);
  await start();
  await page.keyboard.press("Escape");
  assert.equal(await isPicking(), false);
  clean();
});

test("in a frame's text field the hold is longer, and an ordinary copy still works", async () => {
  const inFrame = await load("/inner.html");
  await addField(inFrame);
  await inFrame.locator("#inside").selectText();
  await page.keyboard.press("Control+c");
  assert.equal(await clipboard(), "typed");
  await hold(250);
  assert.equal(await isPicking(), false);
  await inFrame.evaluate(() => document.querySelector("#inside").setSelectionRange(0, 0));
  await start(650);
  await page.mouse.move(...(await spot(inFrame, "#one")));
  await frame();
  await page.keyboard.press("Enter");
  assert.equal(await inner(), "comment");
  await page.keyboard.type("Red");
  await page.keyboard.press("Enter");
  await copied(`Red\n\n${ONE}`);
  assert.equal(await inFrame.evaluate(() => document.querySelector("#inside").value), "typed");
  assert.deepEqual(await page.evaluate(() => document.activeElement.id), "frame");
});

test("a frame's loops and animations stop too, also in a frame that came later", async () => {
  const inFrame = await load("/inner.html");
  await inFrame.evaluate(() => {
    window.runs = 0;
    requestAnimationFrame(function loop() {
      window.runs++;
      requestAnimationFrame(loop);
    });
    window.slide = document.querySelector("#one").animate([{ translate: "0" }, { translate: "50px" }], { duration: 9000 });
  });
  const at = () => inFrame.evaluate(() => [window.runs, window.slide.currentTime]);
  await page.waitForTimeout(150);
  await start();
  await frame();
  const held = await at();
  assert.ok(held[0] > 3 && held[1] > 0);
  await page.waitForTimeout(150);
  assert.deepEqual(await at(), held);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  const after = await at();
  assert.ok(after[0] > held[0] && after[1] > held[1]);
  await page.evaluate(async () => (await (await import("/veintap/veintap.js")).ready).close());
  assert.equal(await inFrame.evaluate(() => /native code/.test(String(window.requestAnimationFrame))), true);
  clean();
});

test("a frame that has the picker's script itself uses the one of the page around it", async () => {
  const inFrame = await load("/own.html");
  await inFrame.waitForFunction(() => window.__VEINTAP__);
  assert.equal(await page.evaluate(() => document.querySelector("#frame").contentWindow.__VEINTAP__ === window.__VEINTAP__), true);
  assert.equal(await inFrame.locator("veintap-picker").count(), 0);
  await start();
  await page.mouse.click(...(await spot(inFrame, "#own")));
  await ui(".label .where", { hasText: "Copied" }).waitFor();
  assert.match(await clipboard(), /^\[<button id="own">Own<\/button> in c\.page \(at src\/c\.blood:1:1\)\]/);
  clean();
});

test("a removed frame, or one of another origin, breaks nothing", async () => {
  const inFrame = await load("/inner.html");
  await inFrame.evaluate(() => 0);
  await page.evaluate(() => document.querySelector("#frame").remove());
  await start();
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    const other = document.body.appendChild(document.createElement("iframe"));
    other.sandbox = "allow-scripts";
    other.src = "/inner.html";
    return new Promise((done) => (other.onload = done));
  });
  await start();
  await page.keyboard.press("Escape");
  assert.equal(await isPicking(), false);
});

const isNative = (win) => win.evaluate(() => /native code/.test(String(window.requestAnimationFrame)));
const close = () => page.evaluate(async () => (await (await import("/veintap/veintap.js")).ready).close());

test("a frame that was still loading when picking began hears each key once, and is left as it was", async () => {
  await page.evaluate(() => {
    const later = document.body.appendChild(document.createElement("iframe"));
    later.id = "later";
    later.src = "/slow.html";
  });
  await start();
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.querySelector("#later").contentDocument?.querySelector("#slow"));
  const inFrame = page.frames().find((one) => one.url().endsWith("/slow.html"));
  await inFrame.waitForLoadState();
  await inFrame.locator("#slow").focus();
  await page.evaluate(() => {
    window.starts = 0;
    window.addEventListener("veintap:activated", () => window.starts++);
  });
  await start(650);
  assert.equal(await page.evaluate(() => window.starts), 1);
  await page.keyboard.press("Escape");
  await close();
  assert.equal(await isNative(inFrame), true);
  clean();
});

test("a frame that goes to another origin while picking is let go, and the picker still closes", async () => {
  await load("/inner.html");
  await start();
  await page.evaluate((url) => (document.querySelector("#frame").src = url), `${elsewhere()}/never.html`);
  await page.waitForFunction(() => document.querySelector("#frame").contentDocument === null);
  await close();
  assert.equal(await page.locator("veintap-picker").count(), 0);
  assert.equal(await isNative(page), true);
  assert.equal(await page.evaluate(() => window.__VEINTAP__), undefined);
  clean();
});

test("a frame of another origin is one element, and nothing in it is read", async () => {
  await page.evaluate(
    (url) =>
      new Promise((done) => {
        const frame = document.querySelector("#frame");
        frame.onload = done;
        frame.src = url;
      }),
    `${elsewhere()}/inner.html`,
  );
  await start();
  await page.mouse.click(...(await middle("#frame")));
  await ui(".label .where", { hasText: "Copied" }).waitFor();
  assert.match(await clipboard(), /^\[<iframe id="frame"/);
  assert.doesNotMatch(await clipboard(), /Framed|b\.blood/);
  clean();
});

test("after the picker is closed, a frame has none either", async () => {
  const inFrame = await load("/own.html");
  await inFrame.waitForFunction(() => window.__VEINTAP__);
  await close();
  assert.equal(await inFrame.evaluate(() => window.__VEINTAP__), undefined);
});

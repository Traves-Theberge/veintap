// The overlay in a real Chrome: what "Open" asks a server for, whether the app holds still, a row of
// the app's own, and the colours that `hue` gives.
// PLAYWRIGHT=/path/to/playwright-core PAGE=/folder/of/overlay-page/page node --test packages/overlay/test/browser.mjs
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { CHROME_ARGS } from "../../../examples/page.mjs";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright-core");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".wasm": "application/wasm" };
const FILE = "my app/#1 Blüte & søn.blood";
const asked = [];
let answer = 200, server, browser, page, box, warnings;

before(async () => {
  server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url, "http://x");
    if (pathname === "/__open-in-editor") {
      asked.push(request.url);
      return response.writeHead(answer).end();
    }
    try {
      const file = pathname === "/" ? "index.html" : pathname.slice(1);
      response.writeHead(200, { "content-type": TYPES[extname(file)] || "text/plain" }).end(await readFile(join(process.env.PAGE, file)));
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  browser = await chromium.launch({ channel: "chrome", args: CHROME_ARGS });
});
after(async () => {
  await browser?.close();
  server?.close();
});

const wait = (ms) => page.waitForTimeout(ms);
const runs = () => page.evaluate(() => window.veintapFrame.runs.map(({ text, x, y, w, h }) => ({ text, x, y, w, h })));
const find = async (pattern) => (await runs()).find(({ text }) => pattern.test(text));
const until = async (pattern) => {
  for (let i = 0; i < 60; i += 1) {
    const run = await find(pattern);
    if (run) return run;
    await wait(50);
  }
  throw Error(`${pattern} isn't shown: ${(await runs()).map(({ text }) => text).join(" | ")}`);
};
const ticks = async () => Number((await until(/^Tick \d/)).text.slice(5));
const at = ({ x, y, w, h }) => [box.x + x + Math.min(w / 2, 20), box.y + y + h / 2];
const hover = async (pattern) => {
  await page.mouse.move(...at(await until(pattern)));
  await wait(60);
};
const chord = async () => {
  await page.keyboard.down("Control");
  await page.keyboard.down("c");
  await wait(300);
  await page.keyboard.up("c");
  await page.keyboard.up("Control");
};
const open = async () => {
  await page.keyboard.press("Control+o");
  await wait(200);
};
const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
const query = (index) => new URL(asked[index], "http://x").searchParams;

beforeEach(async () => {
  asked.length = 0;
  warnings = [];
  answer = 200;
  await page?.close();
  page = await browser.newPage({ viewport: { width: 720, height: 760 }, permissions: ["clipboard-read", "clipboard-write"] });
  page.on("console", (message) => message.type() === "warning" && /veintap/.test(message.text()) && warnings.push(message.text()));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => window.veintapHost && window.veintapFrame?.runs.length > 1);
  box = await page.locator("#surface").boundingBox();
  await until(/^Tick [1-9]/);
});

test("Ctrl+O asks the server for the file, line and column of the element", async () => {
  await hover(/^Clicked/);
  await chord();
  await open();
  const source = (await readFile(new URL("app.blood.in", import.meta.url), "utf8")).split("\n");
  const line = source.findIndex((text) => text.includes('v.button("add"'));
  assert.equal(asked.length, 1);
  assert.equal(asked[0].split("?")[1].split("&")[0], "file=my%20app/%231%20Bl%C3%BCte%20%26%20s%C3%B8n.blood");
  assert.equal(query(0).get("file"), FILE);
  assert.equal(query(0).get("line"), String(line + 1));
  assert.equal(query(0).get("column"), String(source[line].indexOf("v.button") + 1));
  assert.equal(await find(/^Couldn't open$/), undefined);
});

test("the menu's row and the name above it ask for the same", async () => {
  for (const pattern of [/^Open$/, /\.button/]) {
    await hover(/^Clicked/);
    await chord();
    await page.mouse.click(...at(await until(/^Clicked/)), { button: "right" });
    await wait(500);
    await page.mouse.click(...at(await until(pattern)));
    await wait(200);
  }
  assert.equal(asked.length, 2);
  assert.equal(asked[0], asked[1]);
  assert.ok(await find(/^Clicked 0 times$/));
});

test("a server that refuses is said at the element, and Retry asks again", async () => {
  answer = 500;
  await hover(/^Clicked/);
  await chord();
  await open();
  await until(/^Couldn't open$/);
  assert.match(warnings[0], /couldn't open .*: 500/);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  answer = 200;
  await page.mouse.click(...at(await until(/^Retry$/)));
  await wait(300);
  assert.equal(asked.length, 2);
  assert.equal(await find(/^Couldn't open$/), undefined);
});

test("the app holds still while picking and goes on where it was", async () => {
  await hover(/^Clicked/);
  await chord();
  const held = await ticks();
  await wait(1500);
  assert.equal(await ticks(), held);
  await page.keyboard.press("Escape");
  await wait(500);
  const later = await ticks();
  assert.ok(later > held && later <= held + 7, `${held} then ${later}`);
});

test("typing in a field after picking doesn't stop the app", async () => {
  await chord();
  await wait(2000);
  await page.keyboard.press("Escape");
  await page.locator("input").first().click();
  await page.keyboard.type("ada");
  const typed = await ticks();
  await wait(1000);
  const later = await ticks();
  assert.ok(later >= typed + 7, `${typed} then ${later}`);
  assert.equal(await page.locator("input").first().inputValue(), "ada");
});

test("a row of the app's own is in the menu and ends picking", async () => {
  await hover(/^Clicked/);
  await chord();
  await page.mouse.click(...at(await until(/^Clicked/)), { button: "right" });
  await until(/^New ticket$/);
  await until(/^Ctrl\+T$/);
  if (process.env.SHOT) {
    await wait(500);
    await page.screenshot({ path: process.env.SHOT.replace(".png", "-menu.png") });
  }
  await page.keyboard.press("Control+t");
  await wait(300);
  assert.equal(await find(/^New ticket$/), undefined);
  assert.equal(await page.evaluate(() => document.querySelector("#surface").classList.contains("veintap-picking")), false);
});

test("the outline has the colour that hue gives", async () => {
  await hover(/^Clicked/);
  await chord();
  await wait(700);
  const button = await until(/^Clicked/);
  const clip = { x: Math.round(box.x + button.x) - 20, y: Math.round(box.y + button.y) - 12, width: 60, height: 30 };
  const image = (await page.screenshot({ clip })).toString("base64");
  const blues = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const ink = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
    ink.drawImage(bitmap, 0, 0);
    const pixels = ink.getImageData(0, 0, bitmap.width, bitmap.height).data;
    let count = 0;
    for (let i = 0; i < pixels.length; i += 4) if (Math.abs(pixels[i] - 18) + Math.abs(pixels[i + 1] - 73) + Math.abs(pixels[i + 2] - 217) < 24) count += 1;
    return count;
  }, image);
  assert.ok(blues > 40, `${blues} pixels`);
});

test("a click writes the clipboard, and says so when it is written", async () => {
  await hover(/^Clicked/);
  await chord();
  await page.mouse.click(...at(await until(/^Clicked/)));
  await until(/^Copied/);
  assert.match(await clipboard(), /Clicked[^]*my app\/#1 Blüte & søn\.blood/);
});

test("a clipboard that refuses is said, and the app goes on", async () => {
  await page.evaluate(() => (navigator.clipboard.writeText = () => Promise.reject(Error("no"))));
  await hover(/^Clicked/);
  await chord();
  await page.mouse.click(...at(await until(/^Clicked/)));
  await until(/copy|failed/i);
  assert.equal((await runs()).some(({ text }) => /^Copied/.test(text)), false);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  const before = await ticks();
  await wait(400);
  assert.ok((await ticks()) > before);
});

test("the right button opens the picker's menu and not the browser's", async () => {
  await page.evaluate(() => addEventListener("contextmenu", ({ defaultPrevented }) => (window.shown = !defaultPrevented)));
  await hover(/^Clicked/);
  await page.mouse.click(...at(await until(/^Clicked/)), { button: "right" });
  assert.equal(await page.evaluate(() => window.shown), true);
  await chord();
  await page.evaluate(() => delete window.shown);
  await page.mouse.click(...at(await until(/^Clicked/)), { button: "right" });
  await until(/^New ticket/);
  assert.equal(await page.evaluate(() => window.shown), undefined);
});

test("text is pasted into a comment", async () => {
  await page.evaluate(() => navigator.clipboard.writeText("größer 🩸"));
  await hover(/^Clicked/);
  await chord();
  await page.keyboard.press("Enter");
  await wait(150);
  await page.keyboard.press("Control+v");
  await until(/größer/);
  await page.keyboard.press("Enter");
  await until(/^Copied/);
  assert.match(await clipboard(), /größer 🩸/);
});

test("an app that fails tells the page, and not the picker", async () => {
  const errors = [];
  page.on("pageerror", ({ message }) => errors.push(message));
  const thrown = await page.evaluate(() => {
    try {
      window.veintapHost.exports.step_surface();
      return "nothing";
    } catch (error) {
      return error.constructor.name;
    }
  });
  assert.notEqual(thrown, "nothing", String(errors));
});

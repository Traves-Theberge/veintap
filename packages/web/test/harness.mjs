// What the browser tests share: a server with the fixture page, headless Chromium, and hands to use the picker.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { after, before, beforeEach } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright-core");
const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const built = process.env.TARGET ? pathToFileURL(process.env.TARGET).href : "../../../target";
const FILES = {
  "/": ["fixture.html", "text/html"],
  "/fixture.css": ["fixture.css", "text/css"],
  "/fixture.js": ["fixture.js", "text/javascript"],
  "/veintap/veintap.js": ["../js/veintap.js", "text/javascript"],
  "/veintap/page.js": ["../../page/js/page.js", "text/javascript"],
  "/veintap/hands.wasm": [`${built}/hands.wasm`, "application/wasm"],
  "/veintap/demo.js": ["../js/demo.js", "text/javascript"],
  "/kinds": ["kinds.html", "text/html"],
  "/kinds.css": ["kinds.css", "text/css"],
  "/demo": ["demo.html", "text/html"],
  "/follow": ["follow.html", "text/html"],
  "/follow.css": ["follow.css", "text/css"],
  "/follow.js": ["follow.js", "text/javascript"],
  "/veintap/veintap.wasm": [`${built}/veintap.wasm`, "application/wasm"],
  "/assets/counter.wasm": [`${built}/counter.wasm`, "application/wasm"],
  "/assets/blood-dom.min.js": [`${built}/blood-dom.min.js`, "text/javascript"],
};
// The strictest policy that still lets a page run wasm at all.
const CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; style-src 'self'; frame-src 'self' http://localhost:*; font-src 'self'";
export const ADD = '[<button id="add">Add one</button> in counter.draw (at src/main.blood:17:13)]\n  in counter.draw <div> (at src/main.blood:16:9)\n  in counter.page <main> (at src/main.blood:10:5)';
export const RESET = ADD.replace('id="add">Add one', 'id="reset">Reset').replace("17:13", "18:13");
export const PAGE_LINE = "\n  in counter.page <main> (at src/main.blood:10:5)";

export let server, browser, context, page, origin;
export let problems, requests;
/** The same pages under another origin. */
export const elsewhere = () => origin.replace("127.0.0.1", "localhost");

before(async () => {
  server = createServer(async (request, response) => {
    const path = new URL(request.url, "http://x").pathname;
    if (path === "/late.woff2") {
      const font = await readFile(here("../../../site/public/fonts/geist.woff2"));
      return setTimeout(() => response.setHeader("content-type", "font/woff2").end(font), 150);
    }
    if (path === "/inner.html") return response.setHeader("content-type", "text/html").end('<style>body{margin:9px}</style><h1 id="one" data-veintap="src/b.blood:1:1|b.page">Framed</h1>');
    if (path === "/slow.html") return setTimeout(() => response.setHeader("content-type", "text/html").end("<input id=slow>"), 700);
    if (path === "/never.html") return response.setHeader("content-type", "text/html").write("<p>Not done</p>");
    if (path === "/own.html") return response.setHeader("content-type", "text/html").end('<script type="module" src="/veintap/veintap.js"></script><button id="own" data-veintap="src/c.blood:1:1|c.page">Own</button>');
    if (path === "/frame.html") return response.setHeader("content-type", "text/html").end("<button>Framed</button>");
    const [file, type] = FILES[path] || [];
    if (!file) return response.writeHead(404).end();
    let body = await readFile(here(file));
    const query = new URL(request.url, "http://x").searchParams;
    if (path === "/" && query.has("options")) {
      body = String(body).replace("veintap.js\"", `veintap.js" ${query.get("options")}`);
    }
    response.writeHead(200, { "content-type": type, "content-security-policy": CSP }).end(body);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ headless: true, channel: process.env.CHANNEL });
  // A new Chromium can take seconds to draw its first frame, and until then no animation moves.
  const first = await browser.newPage();
  await first.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await first.close();
});
after(async () => {
  await browser?.close();
  server?.close();
});
beforeEach(async () => {
  await newContext();
  await open();
});

export const newContext = async (options) => {
  await context?.close();
  context = await browser.newContext({ viewport: { width: 900, height: 700 }, ...options });
  context.setDefaultTimeout(5000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
};

export const open = async (query = "") => {
  page = await context.newPage();
  problems = [];
  requests = [];
  page.on("pageerror", (error) => problems.push(String(error)));
  page.on("console", (message) => message.type() === "error" && !/favicon/.test(message.location().url) && problems.push(message.text()));
  page.on("request", (request) => requests.push(new URL(request.url()).pathname));
  await page.goto(`${origin}/${query}`);
  await page.locator("veintap-picker .say").waitFor({ state: "attached" });
  await page.evaluate(async () => (await import("/veintap/veintap.js")).ready);
  await page.evaluate(() => navigator.clipboard.writeText("untouched"));
};
export const clipboard = () => page.evaluate(() => navigator.clipboard.readText()).then((text) => text.replaceAll("\r\n", "\n"));
// The modifier of a shortcut goes down before the picker can know what follows, so the page does see it.
export const events = () =>
  page.evaluate(() => (window.pageEvents?.splice(0) ?? []).filter((event) => !/:(Control|Shift)$/.test(event)));
export const ui = (selector) => page.locator(`veintap-picker ${selector}`);
export const isPicking = async () => (await ui("#toggle").getAttribute("aria-pressed")) === "true";
export const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
// Chromium reports a copy even with nothing selected, so picking starts when the keys are let go.
export const hold = async (ms = 250) => {
  await page.keyboard.down("Control");
  await page.keyboard.down("c");
  await page.waitForTimeout(ms);
  await page.keyboard.up("c");
  await page.keyboard.up("Control");
};
export const start = async (ms) => {
  await hold(ms);
  assert.equal(await isPicking(), true);
  await events();
};
export const middle = async (selector) => {
  const box = await page.locator(selector).boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
};
/** The focused element inside the picker. */
export const inner = () => page.evaluate(() => document.querySelector("veintap-picker").shadowRoot.activeElement?.id);
export const hover = async (selector) => {
  await page.mouse.move(...(await middle(selector)));
  await frame();
};
export const click = async (selector, options) => page.mouse.click(...(await middle(selector)), options);
export const copied = async (expected) => {
  await ui(".label .where", { hasText: "Copied" }).waitFor();
  assert.match(await ui(".label .where").textContent(), /^Copied/);
  assert.equal(await clipboard(), expected);
  assert.equal(await isPicking(), false);
};
export const clean = () => assert.deepEqual(problems, []);

export const bar = () => ui("#bar .panel").boundingBox();
export const settled = () => page.waitForTimeout(450);
export const dragBar = async (x, y) => {
  const box = await bar();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 5 });
  await page.waitForTimeout(50);
  await page.mouse.move(x, y + 1);
  await frame();
  await page.mouse.up();
  await settled();
};
export const shown = () => page.waitForTimeout(950);
export const near = (box, x, y, width, height) =>
  assert.ok([box.x - x, box.y - y, box.width - width, box.height - height].every((gap) => Math.abs(gap) <= 3), JSON.stringify(box));

export const hasCounter = existsSync(here(`${built}/counter.wasm`));

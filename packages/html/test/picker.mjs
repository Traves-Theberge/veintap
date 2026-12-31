// Opens an instrumented page in headless Chromium with Veintap's picker, and compares what it names with the source.
// PLAYWRIGHT is the folder of playwright-core. PICKER is packages/web/js/veintap.js, and TARGET the folder with
// veintap.wasm, hands.wasm and blood-dom.min.js; both default to this repository's. CHANNEL=chrome takes the installed Chrome.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright-core");
export const root = fileURLToPath(new URL("../../../", import.meta.url));
const target = process.env.TARGET || join(root, "target");
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".wasm": "application/wasm" };
const PICKER = {
  "/veintap/veintap.js": process.env.PICKER || join(root, "packages/web/js/veintap.js"),
  "/veintap/page.js": join(root, "packages/page/js/page.js"),
  "/veintap/hands.wasm": join(target, "hands.wasm"),
  "/veintap/veintap.wasm": join(target, "veintap.wasm"),
  "/veintap/blood-dom.min.js": join(target, "blood-dom.min.js"),
};
const SCRIPT = '<script type="module" src="/veintap/veintap.js"></script>';

/**
 * Serves `folder` with the picker added to its `index.html`, and opens it. `init` runs in the page before its own scripts.
 * With `answer`, that serves the page instead, picker and all.
 */
export const openPage = async ({ folder, csp, init, answer }) => {
  const server = createServer(answer ?? (async (request, response) => {
    const path = new URL(request.url, "http://x").pathname;
    const file = PICKER[path] ?? resolve(folder, `.${path === "/" ? "/index.html" : path}`);
    const headers = { "content-type": TYPES[extname(file)] ?? "application/octet-stream", ...(csp && { "content-security-policy": csp }) };
    if (!PICKER[path] && !file.startsWith(resolve(folder) + sep)) return response.writeHead(404).end();
    try {
      const body = await readFile(file);
      response.writeHead(200, headers).end(path === "/" ? `${body}`.replace(/(<\/body>|<\/html>)\s*(?=$|<\/html>)/, `${SCRIPT}$&`) : body);
    } catch {
      response.writeHead(404).end();
    }
  }));
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ headless: true, channel: process.env.CHANNEL });
  const context = await browser.newContext({ viewport: { width: 900, height: 800 } });
  context.setDefaultTimeout(5000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (error) => problems.push(String(error)));
  page.on("console", (message) => message.type() === "error" && !/favicon/.test(message.location().url) && problems.push(message.text()));
  const close = async () => { await browser.close(); server.close(); };
  try {
    await page.goto(origin);
    await page.locator("veintap-picker .say").waitFor({ state: "attached" });
    await page.evaluate(async () => (await import("/veintap/veintap.js")).ready);

    // The toolbar slides in from the top left, over the page. Playwright waits until an element stops moving.
    await page.locator("veintap-picker #bar .panel").hover();
    await page.mouse.move(0, 0);
  } catch (error) {
    // An open browser would keep the test running for ever.
    await close();
    throw error;
  }

  const ui = (selector) => page.locator(`veintap-picker ${selector}`);
  const middle = async (selector) => {
    const box = await page.locator(selector).first().boundingBox();
    assert.ok(box, `${selector} isn't on the page`);
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  const isPicking = async () => (await ui("#toggle").getAttribute("aria-pressed")) === "true";

  /** Points at `selector` and clicks. Returns the place in the label, and the copied text. */
  const pick = async (selector, at) => {
    await page.evaluate(() => navigator.clipboard.writeText("untouched"));
    if (!(await isPicking())) {
      await page.keyboard.down("Control");
      await page.keyboard.down("c");
      await page.waitForTimeout(250);
      await page.keyboard.up("c");
      await page.keyboard.up("Control");
    }
    assert.equal(await isPicking(), true, "the picker is on");
    const [x, y] = await middle(selector);
    const point = at ? [x + at[0], y + at[1]] : [x, y];
    await page.mouse.move(...point);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const label = await ui("#label .line").textContent();
    await page.mouse.click(...point);
    await ui(".label .where", { hasText: "Copied" }).waitFor();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    return { label, text: text.replaceAll("\r\n", "\n") };
  };
  return { page, problems, pick, close };
};

/** `line:col` of the only place in `source` where `text` is. */
export const placeOf = (source, text) => {
  const at = source.indexOf(text);
  assert.ok(at >= 0, `${text} isn't in the source`);
  assert.equal(source.indexOf(text, at + 1), -1, `${text} is in the source more than once`);
  const before = source.slice(0, at).split("\n");
  return `${before.length}:${[...before.at(-1)].length + 1}`;
};

/** Checks that each place named in `text` holds the start tag of the element named with it. `sources` maps files to their text. */
export const checkPlaces = (text, sources) => {
  const places = [...text.matchAll(/<([\w-]+)[^\n]*?\(at ([^\n]+):(\d+):(\d+)\)/g)];
  assert.ok(places.length > 0, `no place in ${text}`);
  for (const [, tag, file, line, col] of places) {
    const there = [...(sources[file]?.split("\n")[line - 1] ?? "")].slice(col - 1).join("");
    assert.match(there, new RegExp(`^<${tag}(?![\\w-])`), `${file}:${line}:${col} isn't a <${tag}>`);
  }
};

/** Checks every mark in the page against the source: an element's own tag must start at its place. */
export const checkMarks = async (page, sources) => {
  const marks = await page.evaluate(() => {
    const found = [];
    const visit = (tree) => {
      for (const element of tree.querySelectorAll("*")) {
        if (element.localName === "veintap-picker") continue;
        found.push([element.localName, element.getAttribute("data-veintap")]);
        if (element.shadowRoot) visit(element.shadowRoot);
      }
    };
    visit(document);
    return found;
  });
  const marked = marks.filter(([, mark]) => mark);
  for (const [tag, mark] of marked) checkPlaces(`<${tag}> (at ${mark.slice(0, mark.lastIndexOf("|"))})`, sources);
  return { marked: marked.length, unmarked: marks.filter(([, mark]) => !mark).map(([tag]) => tag) };
};

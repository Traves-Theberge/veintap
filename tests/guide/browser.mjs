// Picks elements of the copies that `./scripts/blood.sh guide` leaves in target/guide, in the installed Chrome with an empty
// profile, and checks the copied text against the sources. Production builds must hold nothing of Veintap.
//   PLAYWRIGHT=/path/to/playwright-core node --test tests/guide/browser.mjs
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, resolve, sep } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright-core");
const built = process.env.BUILT || fileURLToPath(new URL("../../target/guide", import.meta.url));
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".wasm": "application/wasm" };
const POLICY = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; style-src 'self' 'unsafe-inline'";

let browser;
before(async () => { browser = await chromium.launch({ headless: true, channel: "chrome" }); });
const servers = new Set();
// An open server would keep a failed run going until the job's time is up.
after(async () => {
  for (const server of servers) server.close(), server.closeAllConnections();
  await browser?.close();
});

const serve = async (folder, csp) => {
  const server = createServer(async (request, response) => {
    let path = decodeURIComponent(new URL(request.url, "http://x").pathname);
    if (path.endsWith("/")) path += "index.html";
    const file = resolve(folder, `.${path}`);
    if (!file.startsWith(resolve(folder) + sep)) return response.writeHead(404).end();
    try {
      const body = await readFile(file);
      response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", ...(csp && { "content-security-policy": csp }) }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  servers.add(server);
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
};

/** The place in `file` where `written` is, as `file:line:col`. */
const placeOf = async (site, file, written) => {
  const source = (await readFile(join(built, site, "source", file), "utf8")).replaceAll("\r\n", "\n");
  const at = source.indexOf(written);
  assert.ok(at >= 0 && source.indexOf(written, at + 1) < 0, `${written} is once in ${file}`);
  const lines = source.slice(0, at).split("\n");
  return `${file}:${lines.length}:${lines.at(-1).length + 1}`;
};

/** Opens a page of a copy, holds Ctrl+C, clicks `selector`, and checks the first copied line. */
const check = async ({ site, path = "/", selector, file, written, csp, isQuiet }) => {
  const { origin, close } = await serve(join(built, site, "copy"), csp);
  const context = await browser.newContext({ viewport: { width: 900, height: 700 } });
  try {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
    const page = await context.newPage();
    const problems = [];
    page.on("pageerror", (error) => problems.push(String(error)));
    page.on("console", (message) => message.type() === "error" && !/favicon/.test(message.location().url) && problems.push(message.text()));
    await page.goto(origin + path);
    if (isQuiet) {
      await page.locator("veintap-picker .say").waitFor({ state: "attached" });
      await page.evaluate(async () => (await import(document.querySelector('script[src$="veintap.js"]').src)).ready);
      assert.equal(await page.locator("veintap-picker #bar").count(), 0, "toolbar=off");
    } else await page.locator("veintap-picker #bar .panel").hover();
    assert.equal(await page.locator("veintap-picker").count(), 1);
    await page.keyboard.down("Control");
    await page.keyboard.down("c");
    await page.waitForTimeout(400);
    await page.keyboard.up("c");
    await page.keyboard.up("Control");
    const box = await page.locator(selector).first().boundingBox();
    const point = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(...point);
    await page.waitForTimeout(100);
    if (isQuiet) {
      const asked = page.waitForRequest("**/open?*", { timeout: 5000 });
      await page.route("**/open?*", (route) => route.fulfill({ status: 204 }));
      await page.keyboard.press("Control+o");
      const line = (await placeOf(site, file, written)).split(":")[1];
      assert.equal(new URL((await asked).url()).search, `?file=${file}&line=${line}`, "editor-url");
      assert.equal(await page.evaluate(() => /native code/.test(String(requestAnimationFrame))), true, "freezes=false");
    }
    await page.mouse.click(...point);
    await page.locator("veintap-picker .label .where", { hasText: "Copied" }).waitFor({ timeout: 5000 });
    const text = await page.evaluate(() => navigator.clipboard.readText());
    if (process.env.SHOW) console.log(`${site}${path}\n${text}\n`);
    const place = await placeOf(site, file, written);
    assert.ok(text.split("\n")[0].endsWith(`(at ${place})]`), `${place} is the place in:\n${text}`);
    if (isQuiet) assert.equal(text.split("\n").length, 1, "context-lines=0");
    assert.deepEqual(problems, []);
    return page;
  } finally {
    await context.close();
    close();
  }
};

test("shop: an element of the page, and one inside the island", async () => {
  const file = "site/main.blood";
  await check({ site: "shop", selector: "#title", file, written: 'v.h1 { v => v.id("title")' });
  await check({ site: "shop", selector: "#add", file: "counter/counter.blood", written: 'v.button { v =>\n            v.type_attr("button")\n            v.class("counter__btn")\n            v.id("add")' });
});

test("shop: the island is mounted once, and still works", async () => {
  const { origin, close } = await serve(join(built, "shop/copy"));
  const page = await browser.newPage();
  await page.goto(origin);
  await page.locator("veintap-picker #bar .panel").hover();
  assert.equal(await page.locator(".counter").count(), 1);
  await page.click("#add");
  await page.locator(".counter__val", { hasText: /^8$/ }).waitFor({ timeout: 5000 });
  await page.close();
  close();
});

test("manual: every page of a site below /manual, with a strict policy and options", async () => {
  for (const path of ["/manual/", "/manual/install/", "/manual/404.html"]) {
    await check({ site: "manual", path, selector: "#text", file: "pages.blood", written: 'v.p { v => v.id("text")', csp: POLICY, isQuiet: true });
  }
});

test("plain: .html pages in two folders", async () => {
  await check({ site: "plain", selector: "#save", file: "index.html", written: '<button id="save"' });
  await check({ site: "plain", path: "/about/", selector: "#text", file: "about/index.html", written: '<p id="text"' });
});

test("served: a page that is written without web_build", async () => {
  await check({ site: "served", selector: "#title", file: "main.blood", written: "v.h1 {" });
});

test("clot: a blood-clot page", { skip: !existsSync(join(built, "clot")) }, async () => {
  await check({ site: "clot", selector: "h1", file: "counter/counter.html", written: "<h1" });
});

test("no production build holds anything of Veintap", async () => {
  for (const site of await readdir(built)) {
    const folder = join(built, site, "production");
    let files = 0;
    for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      files += 1;
      const file = join(entry.parentPath, entry.name);
      assert.ok(!/veintap/i.test(file.slice(folder.length)), file);
      assert.ok(!/veintap/i.test(await readFile(file, "latin1")), file);
    }
    assert.ok(files > 0, `${site} was built`);
  }
});

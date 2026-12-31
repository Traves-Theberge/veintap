// Serves dist/site under /veintap/, as GitHub Pages does, and uses it in headless Chromium.
//   ./scripts/blood.sh site && PLAYWRIGHT=/path/to/node_modules/playwright-core node --test site/test/site.mjs
// SHOTS=/some/folder also writes screenshots there.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
import { after, afterEach, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright-core");
const repository = fileURLToPath(new URL("../../", import.meta.url));
const dist = process.env.SITE || join(repository, "dist/site");
const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm",
  ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".xml": "text/xml",
  ".webp": "image/webp", ".mp4": "video/mp4",
};

let server, browser, origin, context, page, problems;

before(async () => {
  server = createServer((request, response) => {
    const { pathname } = new URL(request.url, "http://x");
    const path = pathname.startsWith("/veintap/") ? pathname.slice(9).replace(/(^|\/)$/, "$1index.html") : "";
    try {
      const body = readFileSync(join(dist, path || "nothing"));
      response.writeHead(200, { "content-type": TYPES[extname(path)] || "text/plain" }).end(body);
    } catch {
      response.writeHead(404, { "content-type": "text/html" }).end(readFileSync(join(dist, "404.html")));
    }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ headless: true, args: ["--enable-gpu"] });
});
after(async () => {
  await browser?.close();
  server?.close();
});
afterEach(() => context?.close());

const open = async ({ path = "", block, before, theme, ...options } = {}) => {
  context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...options });
  context.setDefaultTimeout(5000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  page = await context.newPage();
  problems = [];
  page.on("pageerror", (error) => problems.push(String(error)));
  page.on("console", (message) => ["error", "warning"].includes(message.type()) && problems.push(message.text()));
  page.on("requestfailed", (request) => problems.push(`failed: ${request.url()}`));
  page.on("response", (response) => response.status() >= 400 && problems.push(`${response.status()}: ${response.url()}`));
  page.on("request", (request) => request.url().startsWith(origin) || problems.push(`third party: ${request.url()}`));
  if (theme) await page.addInitScript((name) => localStorage.setItem("bw-theme", name), theme);
  if (before) await page.addInitScript(before);
  if (block) await page.route(block, (route) => route.abort());
  await page.goto(`${origin}/veintap/${path}`);
};
/** The demo page, with its picker and every island at work. */
const ready = async (options) => {
  await open({ path: "demo/", ...options });
  await ui("#toggle").waitFor();
  await page.locator('[data-bw-island="readout"][data-bw-hydrated]').waitFor({ state: "attached" });
};
const clean = () => assert.deepEqual(problems.filter((problem) => !problem.includes("GPU stall due to ReadPixels")), []);
const clipboard = async () => (await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r\n", "\n");
const ui = (selector) => page.locator(`veintap-picker ${selector}`);
const isPicking = async () => (await ui("#toggle").getAttribute("aria-pressed")) === "true";
const button = (name) => page.getByRole("button", { name, exact: true });
/** A short Ctrl+C is an ordinary copy; a held one starts the picker. */
const hold = async (ms = 260) => {
  await page.keyboard.down("Control");
  await page.keyboard.down("c");
  await page.waitForTimeout(ms);
  await page.keyboard.up("c");
  await page.keyboard.up("Control");
};
const pick = async () => {
  await ui("#toggle").click();
  assert.equal(await isPicking(), true);
};
/** The middle of an element, for the mouse: while the picker is on, it lies over the page, and Playwright's own click would wait for ever. */
const middleOf = async (locator) => {
  await locator.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await locator.boundingBox();
  return [x + width / 2, y + height / 2];
};
/** The text the picker copied, after checking that the page shows the same. */
const copied = async (before = "") => {
  await page.waitForFunction((old) => (document.querySelector("#copied")?.textContent ?? "") !== old, before);
  const text = await clipboard();
  assert.equal(await page.locator("#copied").textContent(), text);
  return text;
};
const sourceLines = (file) => readFileSync(join(repository, file), "utf8").split(/\r?\n/);
/** Checks that `file:line:col` in the copied text is where the source has `code`. */
const written = (line, code) => {
  const [, file, row, column] = /at (site\/[\w/.]+):(\d+):(\d+)\)/.exec(line) || assert.fail(`no place in: ${line}`);
  const source = sourceLines(file)[row - 1];
  assert.ok(source.slice(column - 1).startsWith(code), `${file}:${row}:${column} is "${source.trim()}", not ${code}`);
  return { file, row: Number(row) };
};
const shot = (name, options) => process.env.SHOTS && page.screenshot({ path: join(process.env.SHOTS, `${name}.png`), ...options });
/** How many pixels of a canvas are blood, or lit: what a person would see, so read from a screenshot. */
const pixels = async (selector, kind) => {
  const image = (await page.locator(selector).screenshot()).toString("base64");
  return page.evaluate(async ([image, kind]) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${image}`)).blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d");
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = data.subarray(i, i + 3);
      if (kind === "red" ? r > 60 && r > 2.5 * g && r > 2.5 * b : r + g + b > 90) count++;
    }
    return count;
  }, [image, kind]);
};

const HEADLINE = /^\[<h2.*WRITTEN IN BLOOD.*> in veintap\.demo\.sample_page \(at site\/demo\/story\.blood:/;
const blood = () => page.locator("#sample").evaluate((el) => el.style.getPropertyValue("--blood"));

const rowShown = () => page.waitForFunction(() => document.querySelector("veintap-demo")?.shadowRoot.querySelector("#menu .rail.on.row-1"), null, { timeout: 15000 });

test("the staged demo picks, pastes and bleeds, with the box on the headline in every frame", async () => {
  await open();
  await page.evaluate(() => navigator.clipboard.writeText("the visitor's own"));
  await button("Pause").first().waitFor();
  assert.equal(await blood(), "0");
  await page.evaluate(() => {
    window.frames_ = { seen: 0, off: [] };
    const watch = () => {
      const line = document.querySelector("veintap-demo")?.shadowRoot.querySelector("rect.line");
      if (line) {
        const [a, b] = [line.getBoundingClientRect(), document.querySelector("#sample").getBoundingClientRect()];
        const gap = Math.max(...["left", "top", "right", "bottom"].map((side) => Math.abs(a[side] - b[side])));
        // It comes from another element. Once it is there, it may never leave the headline.
        if (gap <= 0.5) window.frames_.isThere = true;
        if (window.frames_.isThere) window.frames_.seen++;
        if (window.frames_.isThere && gap > 0.5) window.frames_.off.push(Math.round(gap * 10) / 10);
      }
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
  await page.locator("veintap-demo #menu").waitFor({ timeout: 15000 });
  await page.waitForTimeout(400);
  const menu = await page.locator("veintap-demo #menu .panel").boundingBox();
  const headline = await page.locator("#sample").boundingBox();
  assert.ok(menu.y >= headline.y + headline.height, "the menu is under the headline");
  await rowShown();
  await shot("story-menu");
  await page.locator("veintap-demo #comment").waitFor();
  await page.waitForTimeout(800);
  await shot("story-comment");
  await page.locator("veintap-demo .done").waitFor();
  await page.waitForTimeout(400);
  await shot("story-copied");
  await page.locator(".beside .chip").waitFor({ timeout: 15000 });
  const reference = await page.locator(".beside .chip").textContent();
  assert.match(reference, HEADLINE);
  assert.doesNotMatch(reference, /data-b/);
  const { file, row } = written(reference, "v.h2 {");
  await page.locator(".diff").waitFor({ timeout: 15000 });
  assert.equal(await page.locator(".diff__file").textContent(), `${file}:${row + 1}`);
  const old = (await page.locator(".diff__line--old").textContent()).slice(2);
  assert.equal(sourceLines(file)[row].trim(), old);
  assert.equal(await page.locator(".diff__line--new").textContent(), `+ ${old.replace(":0", ":1")}`);
  assert.equal(await blood(), "1");
  assert.match(await page.locator("#prompt").textContent(), /make this bleed/);
  const { seen, off } = await page.evaluate(() => window.frames_);
  assert.ok(seen > 20, `the box was there for ${seen} frames`);
  assert.deepEqual(off, [], `off in ${off.length} of ${seen} frames`);
  await page.waitForTimeout(2600);
  const filled = await pixels(".headline", "red");
  await page.waitForTimeout(3500);
  assert.ok((await pixels(".headline__blood", "red")) > filled, "drips run under the letters");
  assert.equal(await page.locator("#sample").textContent(), "WRITTEN\nIN BLOOD\nFOR BLOOD UI");
  assert.equal(await clipboard(), "the visitor's own");

  await button("Reset").click();
  await page.waitForFunction(() => document.querySelector("#sample").style.getPropertyValue("--blood") === "0");
  await setPicker("0");
  // The colour runs out of the letters, which takes longer on a busy computer.
  for (let tries = 0; tries < 20 && (await pixels(".headline", "red")) > 0; tries++) await page.waitForTimeout(250);
  assert.equal(await pixels(".headline", "red"), 0);
  await setPicker("1");
  await button("Pause").first().click();
  await button("Play").first().waitFor();
  const still = await page.locator(".staged").first().locator("> :last-child").getAttribute("style");
  await page.waitForTimeout(300);
  assert.equal(await page.locator(".staged").first().locator("> :last-child").getAttribute("style"), still);
  await button("Play").first().click();
  await page.locator("footer").evaluate((el) => (el.style.marginTop = "2000px"));
  await page.locator("footer").scrollIntoViewIfNeeded();
  await page.locator('#stage [aria-label="Play"]').waitFor({ state: "attached" });
  await page.evaluate(() => scrollTo(0, 0));
  await button("Pause").first().waitFor();
  clean();
});

test("with less motion the headline has bled already, and without WebGL2 the text is red", async () => {
  await open({ reducedMotion: "reduce" });
  await button("Play").first().waitFor();
  assert.equal(await blood(), "1");
  await page.waitForTimeout(400);
  const first = await page.locator(".headline__blood").screenshot();
  assert.ok((await pixels(".headline__blood", "red")) > 5000);
  await page.waitForTimeout(400);
  assert.deepEqual(await page.locator(".headline__blood").screenshot(), first);
  clean();
  await context.close();

  const before = () => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === "webgl2" ? null : get.call(this, kind, ...rest); };
  };
  await open({ reducedMotion: "reduce", before });
  await button("Play").first().waitFor();
  await page.waitForTimeout(500);
  const [r, g, b] = await page.locator("#sample").evaluate((el) => {
    const pen = document.createElement("canvas").getContext("2d");
    pen.fillStyle = getComputedStyle(el).color;
    pen.fillRect(0, 0, 1, 1);
    return [...pen.getImageData(0, 0, 1, 1).data];
  });
  assert.ok(r > 170 && g < 100 && b < 100, `${r} ${g} ${b}`);
  await context.close();
  await ready({ before });
  await page.locator(".scene").scrollIntoViewIfNeeded();
  await page.getByText("This scene needs WebGL2").waitFor();
});

test("the pages' blood keeps running while the page is seen, and is drawn once with less motion", async () => {
  const before = () => {
    window.drawn = 0;
    const draw = WebGL2RenderingContext.prototype.drawArrays;
    WebGL2RenderingContext.prototype.drawArrays = function (...rest) { if (this.canvas.id === "flood") window.drawn++; return draw.apply(this, rest); };
  };
  await ready({ before, reducedMotion: "reduce" });
  const drawn = () => page.evaluate(() => window.drawn);
  await page.waitForTimeout(500);
  const first = await drawn();
  await page.waitForTimeout(500);
  assert.equal(await drawn(), first, "a still picture is drawn once");
  for (const top of [600, 1800, 1e6]) {
    await page.evaluate((y) => scrollTo(0, y), top);
    await page.waitForTimeout(200);
  }
  const size = await page.locator("#flood").evaluate((el) => el.width * el.height);
  assert.ok(size <= 2.45e6, `${size} pixels`);
  const red = await page.locator("#pool").evaluate((el) => el.getBoundingClientRect().top + 75);
  const image = (await page.screenshot({ clip: { x: 0, y: red, width: 1280, height: 10 } })).toString("base64");
  const all = await page.evaluate(async (image) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${image}`)).blob());
    const pen = new OffscreenCanvas(bitmap.width, 10).getContext("2d");
    pen.drawImage(bitmap, 0, 0);
    const { data } = pen.getImageData(0, 5, bitmap.width, 1);
    return data.filter((v, i) => i % 4 === 0 && v > 60 && v > data[i + 1] * 2.5).length;
  }, image);
  assert.ok(all > 1200, `the pool is under the footer: ${all}`);
  clean();
  await context.close();

  await ready({ before });
  await page.waitForTimeout(3000);
  const during = async (ms) => {
    const from = await drawn();
    await page.waitForTimeout(ms);
    return (await drawn()) - from;
  };
  assert.ok((await during(1000)) > 30, "it runs on without a scroll");
  const show = (state) => page.evaluate((state) => {
    Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
    Object.defineProperty(document, "hidden", { value: state === "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);
  await show("hidden");
  await page.waitForTimeout(100);
  assert.equal(await during(500), 0, "it stops with the page hidden");
  await show("visible");
  assert.ok((await during(1000)) > 30, "and goes on");
  clean();
});

test("nothing on the page moves as it loads", async () => {
  for (const width of [390, 1280]) {
    for (const path of ["", "demo/", "guide/", "guide/#open-menu"]) {
      await open({ path, viewport: { width, height: 900 }, before: () => {
        window.shift = 0;
        new PerformanceObserver((list) => list.getEntries().forEach((entry) => (window.shift += entry.value))).observe({ type: "layout-shift", buffered: true });
      } });
      await page.waitForTimeout(1200);
      const shift = await page.evaluate(() => window.shift);
      assert.ok(shift < 0.01, `${path || "home"} at ${width}: ${shift}`);
      await context.close();
    }
  }
});

test("the button starts the picker, and a click copies the true place", async () => {
  await ready();
  await pick();
  const title = page.getByRole("heading", { level: 1 });
  await page.mouse.move(...(await middleOf(title)));
  await ui("#label").waitFor();
  await page.mouse.click(...(await middleOf(title)));
  const text = await copied();
  assert.match(text, /^\[<h1.*Demo.* in veintap\.site\.page_header \(at /);
  const { file, row } = written(text.split("\n")[0], "v.h1 {");
  assert.match(await page.locator(".readout__links a").getAttribute("href"), new RegExp(`/veintap/blob/[^/]+/${file}#L${row}$`));
  clean();
});

test("held Ctrl+C starts it, Escape stops it, and ordinary copying is left alone", async () => {
  await ready();
  await hold();
  assert.equal(await isPicking(), true);
  await page.keyboard.press("Escape");
  assert.equal(await isPicking(), false);
  await page.locator(".page-header p").selectText();
  await page.keyboard.press("Control+c");
  assert.equal(await isPicking(), false);
  assert.equal(await clipboard(), "Veintap is live on this page.");
  assert.equal(await page.locator("#copied").count(), 0);
  clean();
});

test("every marked element names the line that opens it", async () => {
  const CALLS = { main: "main_el", svg: "svg", path: "svg_path", text: "svg_text" };
  for (const path of ["", "demo/", "guide/", "404.html"]) {
    await open({ path });
    const marks = await page.locator("[data-veintap]").evaluateAll((all) =>
      all.map((element) => [element.localName, element.getAttribute("data-veintap")]));
    assert.ok(marks.length > 15, `only ${marks.length} marks`);
    for (const [tag, mark] of marks) written(`at ${mark.split("|")[0]})`, `v.${CALLS[tag] || tag}`);
    await context.close();
  }
});

const shapes = ["Knot", "Blood drop", "Red blood cell"];
const scene = async () => {
  await page.locator(".scene").scrollIntoViewIfNeeded();
  await page.locator(".scene.is-drawn").waitFor();
};
/** A point where a shape is now, from its own outline. */
const pointOn = (name) => button(name).evaluate((el) => {
  const box = el.getBoundingClientRect();
  for (let step = 1; step < 400; step++) {
    const [x, y] = [box.left + (box.width * ((step * 0.618) % 1)), box.top + (box.height * ((step * 0.367) % 1))];
    const near = [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]];
    if (near.every(([dx, dy]) => document.elementsFromPoint(x + dx, y + dy).find((other) => other.localName !== "veintap-picker") === el)) return [x, y];
  }
  throw new Error("no point");
});

test("each shape of the moving scene stands still while picking and can be picked, and the space between can't", async (t) => {
  await ready();
  await scene();
  const lit = await pixels(".scene__canvas", "lit");
  assert.ok(lit > 15000, `only ${lit} pixels are lit`);
  const place = await button("Knot").getAttribute("style");
  const pace = await page.evaluate(() => new Promise((done) => {
    const times = [];
    const next = (now) => (times.push(now), times.length < 61 ? requestAnimationFrame(next) : done(times.slice(1).map((time, i) => time - times[i]).sort((a, b) => a - b)));
    requestAnimationFrame(next);
  }));
  t.diagnostic(`scene: median frame ${pace[30].toFixed(1)} ms, 95% ${pace[56].toFixed(1)} ms`);
  assert.ok(pace[30] < 40);
  assert.notEqual(await button("Knot").getAttribute("style"), place);
  let last = "";
  for (const name of shapes) {
    await pick();
    const held = await button(name).getAttribute("style");
    await page.mouse.move(...(await pointOn(name)));
    await ui("rect.line").waitFor();
    await page.waitForTimeout(100);
    assert.equal(await button(name).getAttribute("style"), held, "it stands still");
    if (name === shapes[1]) await shot("scene-picked");
    await page.mouse.click(...(await pointOn(name)));
    last = await copied(last);
    assert.match(last, new RegExp(`^\\[<button.*${name}.* in veintap\\.demo\\.floating_`));
    const { file, row } = written(last.split("\n")[0], "v.button {");
    assert.equal(file, "site/demo/scene.blood");
    assert.ok(sourceLines(file)[row + 1].includes(`"${name}"`));
    assert.equal(await button(name).getAttribute("aria-pressed"), "false", "a pick does not press");
    await page.keyboard.press("Escape");
  }
  const box = await page.locator(".scene").boundingBox();
  const names = await page.evaluate(([x, y]) => document.elementFromPoint(x, y).className, [box.x + 6, box.y + box.height / 2]);
  assert.equal(names, "scene__canvas");
  clean();
});

test("a click or a key changes a shape's material, and the scene survives a lost context", async () => {
  await ready({ reducedMotion: "reduce" });
  await scene();
  await page.waitForTimeout(200);
  const canvas = () => page.locator(".scene").screenshot();
  const still = await canvas();
  await page.waitForTimeout(200);
  assert.deepEqual(await canvas(), still, "one still frame");
  for (const name of shapes) {
    await page.mouse.click(...(await pointOn(name)));
    assert.equal(await button(name).getAttribute("aria-pressed"), "true");
  }
  assert.notDeepEqual(await canvas(), still);
  await button("Knot").focus();
  await page.keyboard.press("Space");
  assert.equal(await button("Knot").getAttribute("aria-pressed"), "false");
  const lit = await pixels(".scene__canvas", "lit");
  await page.locator(".scene__canvas").evaluate(async (el) => {
    const loss = el.getContext("webgl2").getExtension("WEBGL_lose_context");
    loss.loseContext();
    await new Promise((done) => setTimeout(done, 100));
    loss.restoreContext();
  });
  await page.waitForTimeout(400);
  assert.ok((await pixels(".scene__canvas", "lit")) > lit * 0.9);
});

const popup = () => page.locator(".popup.is-open");
const active = () => page.evaluate(() => {
  const list = document.activeElement;
  return document.getElementById(list.getAttribute("aria-activedescendant"))?.textContent.trim();
});
const focused = () => page.evaluate(() => document.activeElement.id);
const shut = () => page.locator(".popup").waitFor({ state: "detached" });

test("the select and the menu work by mouse", async () => {
  await ready();
  const role = page.locator("#role");
  await role.click();
  await popup().waitFor();
  assert.equal(await role.getAttribute("aria-expanded"), "true");
  await page.getByRole("option", { name: "Designer" }).hover();
  assert.equal(await active(), "Designer");
  await page.getByRole("option", { name: "Designer" }).click();
  await shut();
  assert.equal(await page.locator("#role-value").textContent(), "Designer");
  assert.equal(await focused(), "role");
  await role.click();
  await popup().waitFor();
  assert.equal(await page.getByRole("option", { selected: true }).textContent(), "Designer");
  await page.getByRole("heading", { name: "Form controls" }).click();
  await shut();
  await page.locator("#actions").click();
  await popup().waitFor();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await shut();
  assert.equal(await focused(), "actions");
  await page.locator("#actions").click();
  await popup().waitFor();
  await page.locator("#actions").click({ force: true });
  await shut();
  clean();
});

test("the select and the menu work by keyboard", async () => {
  await ready();
  await page.locator("#role").scrollIntoViewIfNeeded();
  await page.locator('[data-bw-island="form"][data-bw-hydrated]').waitFor();
  await page.locator("#role").focus();
  await page.keyboard.press("ArrowDown");
  await popup().waitFor();
  for (const [key, name] of [["End", "Product"], ["ArrowUp", "Designer"], ["Home", "Engineer"], ["p", "Product"]]) {
    await page.keyboard.press(key);
    assert.equal(await active(), name, key);
  }
  await page.keyboard.press("Enter");
  await shut();
  assert.equal(await page.locator("#role-value").textContent(), "Product");
  await page.locator("#actions").scrollIntoViewIfNeeded();
  await page.locator('[data-bw-island="overlays"][data-bw-hydrated]').waitFor();
  await page.locator("#actions").focus();
  await page.keyboard.press("Enter");
  await popup().waitFor();
  assert.equal(await active(), "Duplicate");
  await page.keyboard.press("ArrowDown");
  assert.equal(await active(), "Settings");
  await page.keyboard.press("Escape");
  await shut();
  assert.equal(await focused(), "actions");
  clean();
});

test("an open select can be picked", async () => {
  await ready();
  await page.locator("#role").click();
  await popup().waitFor();
  await hold();
  assert.equal(await isPicking(), true);
  await page.mouse.click(...(await middleOf(page.getByRole("option", { name: "Designer" }))));
  const text = await copied();
  assert.match(text, /^\[<div id="role-1".* in veintap\.demo\.draw_popup \(at site\/demo\/popup\.blood/);
  assert.equal(await page.locator("#role-value").textContent(), "Select a role");
  clean();
});

test("the player, the form, the tabs, the dialog and the tooltip work", async () => {
  await ready();
  const track = page.locator(".card__about");
  await track.scrollIntoViewIfNeeded();
  await page.locator('[data-bw-island="player"][data-bw-hydrated]').waitFor();
  const first = await track.textContent();
  await button("Next track").click();
  assert.notEqual(await track.textContent(), first);
  await button("Previous track").click();
  assert.equal(await track.textContent(), first);
  await button("Pause").click();
  await button("Play").first().waitFor();
  assert.equal(await page.locator(".equalizer.is-paused").count(), 1);

  await page.getByLabel("Email").scrollIntoViewIfNeeded();
  await page.locator('[data-bw-island="form"][data-bw-hydrated]').waitFor();
  await page.getByLabel("Email").fill("ada@lovelace.dev");
  await page.getByLabel("Feedback").fill("Sharp.");
  await page.getByLabel("Accept terms").uncheck();
  await page.getByRole("switch", { name: "Notifications" }).uncheck();
  await page.getByLabel("Volume").fill("20");
  assert.equal(await page.getByLabel("Volume").evaluate((el) => el.style.getPropertyValue("--value")), "20");

  await page.getByRole("tab", { name: "Billing" }).click();
  await page.getByText("View invoices, update").waitFor();
  await page.keyboard.press("ArrowRight");
  await page.getByText("Invite teammates").waitFor();
  assert.equal(await page.getByText("View invoices, update").isVisible(), false);

  await button("Open dialog").click();
  const dialog = page.getByRole("dialog", { name: "Delete project" });
  await dialog.waitFor();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await dialog.waitFor({ state: "hidden" });
  await button("Open dialog").click();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });

  await button("More options").hover();
  await page.getByRole("tooltip").waitFor();
  await page.mouse.move(0, 0);
  await page.getByRole("tooltip").waitFor({ state: "detached" });
  await button("More options").focus();
  await page.getByRole("tooltip").waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("tooltip").waitFor({ state: "detached" });
  clean();
});

test("the command copies, and the theme button switches from what is shown", async () => {
  await open({ colorScheme: "light" });
  await button("Copy the commands").click();
  assert.equal(await clipboard(), "git clone https://github.com/Traves-Theberge/veintap\n./veintap/scripts/install.sh");
  await page.waitForFunction(() => document.querySelector("#copy-status").textContent === "Copied to clipboard");
  const ground = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const dark = await ground();
  assert.equal(dark, "rgb(13, 3, 4)", "dark, unless the visitor has chosen");
  await button("Light mode").click();
  const light = await ground();
  assert.notEqual(light, dark);
  await page.reload();
  assert.equal(await ground(), light);
  await button("Dark mode").click();
  assert.equal(await ground(), dark);
  const last = page.locator("footer a").last();
  assert.equal(await last.textContent(), "Written in Blood");
  assert.equal(await last.getAttribute("href"), "https://github.com/anomalyco/blood");
  clean();
});

test("without JavaScript, or if a part does not load, both pages still read", async () => {
  for (const options of [{ javaScriptEnabled: false }, { block: "**/*.wasm" }, { block: "**/picker/*.js" }]) {
    await open(options);
    assert.ok(await page.getByRole("heading", { name: "WRITTEN IN BLOOD" }).isVisible());
    assert.equal(await page.locator(".round:visible").count(), 0);
    await context.close();
    await open({ path: "demo/", ...options });
    assert.ok(await page.getByRole("heading", { name: "What agents get" }).isVisible());
    assert.ok(await page.getByText("Accept terms").isVisible());
    if (!options.block?.includes("picker")) assert.ok(await page.getByText("It has not started").isVisible());
    await context.close();
  }
});

test("every link inside the site leads somewhere, and only the demo page has the picker, once", async () => {
  for (const path of ["", "demo/", "guide/", "404.html"]) {
    await open({ path });
    const links = await page.locator("a[href], link[href], script[src], img[src]").evaluateAll((all) => all.map((el) => el.href || el.src));
    for (const link of links) {
      const url = new URL(link);
      if (url.origin !== origin) continue;
      const answer = await page.request.get(link);
      assert.equal(answer.status(), 200, link);
      if (url.hash) assert.ok((await answer.text()).includes(`id="${url.hash.slice(1)}"`), link);
    }
    const pickers = links.filter((link) => link.includes("veintap.js"));
    assert.equal(pickers.length, path === "demo/" ? 1 : 0, path);
    await context.close();
  }
});

// On when the page has them: see `has_uses` in page/page.blood.

test("the use cases take turns, and end with what the picker copied", async () => {
  await open();
  for (const [id, wanted, end] of [
    ["point", [/in veintap\.demo\.visit_row \(at site\/demo\/uses\.blood:\d+:\d+\)/], "Admit"],
    ["comment", [/make this wider/, /in veintap\.demo\.visit_row/], "Check in"],
    ["several", [/fill these with blood/, /(in veintap\.demo\.stock_tile.*){3}/s], "Units in stock"],
  ]) {
    const stage = page.locator(`#${id}-stage`);
    await stage.scrollIntoViewIfNeeded();
    await stage.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.locator(`#${id}-stage.is-done`).waitFor({ timeout: 25000 });
    await shot(`use-${id}`);
    const text = await stage.locator(".use__prompt").textContent();
    for (const part of wanted) assert.match(text, part);
    assert.ok((await stage.textContent()).includes(end));
  }
  await page.locator("#several-stage").getByRole("button").click();
  clean();
});

test("with less motion each use case is a finished picture", async () => {
  await open({ reducedMotion: "reduce" });
  for (const id of ["point", "comment", "several"]) {
    await page.locator(`#${id}-stage`).evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.locator(`#${id}-stage.is-done`).waitFor({ timeout: 8000 });
  }
  await page.locator("veintap-demo").waitFor({ state: "detached" });
  clean();
});

test("every library is there under its status, and a missing one can be asked for by keyboard", async () => {
  await open();
  const rows = [...readFileSync(join(repository, "docs/libraries.md"), "utf8").matchAll(/^\| \[(.+?)\]\((.+?)\).*?\| \**(Works|Tested|In progress|Planned)\** \|/gm)];
  assert.ok(rows.length > 30);
  const wanted = rows.map(([, name, url, status]) => [name.replaceAll("`", ""), url, status].join(" ")).sort();
  const shown = await page.locator(".status__row dd").evaluateAll((all) =>
    all.map((el) => {
      const link = el.querySelector("a");
      return [link.textContent, link.getAttribute("href"), el.parentElement.querySelector("dt").textContent].join(" ");
    }));
  assert.deepEqual(shown.sort(), wanted);
  const ask = page.getByRole("link", { name: "Open an issue" });
  assert.equal(await ask.getAttribute("href"), "https://github.com/Traves-Theberge/veintap/issues/new?template=library.yml");
  await page.locator(".status__row a").last().focus();
  await page.keyboard.press("Tab");
  assert.ok(await ask.evaluate((el) => el === document.activeElement && el.matches(":focus-visible")));
  clean();
});

test("the guide has its contents, and its commands copy", async () => {
  await open({ path: "guide/" });
  const guide = readFileSync(join(repository, "docs/guide.md"), "utf8");
  const titles = [...guide.matchAll(/^## (.+)$/gm)].map((match) => match[1].trim().replaceAll("`", ""));
  assert.deepEqual(await page.locator(".contents a").allTextContents(), titles);
  assert.deepEqual(await page.locator(".guide > h2").allTextContents(), titles);
  await button("Copy the commands").first().click();
  assert.match(await clipboard(), /^git clone .*\ncd veintap\n\.\/scripts\/install\.sh$/);
  clean();
});

test("the film waits for its reader, matches the theme, and goes on when the theme changes", async () => {
  await open({ path: "404.html" });
  await page.goto("about:blank");
  problems.length = 0;
  const asked = [];
  page.on("request", (request) => request.url().includes("/film/") && asked.push(request.url().split("/film/")[1]));
  await page.goto(`${origin}/veintap/`);
  const [dark, light] = [page.locator(".film--dark video"), page.locator(".film--light video")];
  assert.ok(await page.locator("#several-stage").evaluate((el) => el.compareDocumentPosition(document.querySelector(".film")) & Node.DOCUMENT_POSITION_FOLLOWING));
  const height = () => page.evaluate(() => document.documentElement.scrollHeight);
  assert.equal(await page.locator("section#film h2").textContent(), "Watch the film", "the README links to #film");
  const film = page.getByLabel("The Veintap film").filter({ visible: true });
  assert.equal(await film.count(), 1);
  await film.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const before = await height();
  await page.waitForTimeout(1500);
  assert.deepEqual(asked, ["veintap-film-dark.webp"]);
  assert.deepEqual(await dark.evaluate((el) => [el.paused, el.controls, el.autoplay, el.muted, Math.abs(el.clientWidth / el.clientHeight - 16 / 9) < 0.02]), [true, true, false, false, true]);
  const about = await page.locator(`#${await film.getAttribute("aria-describedby")}`).textContent();
  assert.match(about, /no speech.*picked.*coding agent/);
  await shot("film-dark");

  await dark.focus();
  await page.keyboard.press("Space");
  await page.waitForFunction(() => document.querySelector(".film--dark video").currentTime > 1);
  assert.equal(await height(), before);
  await button("Light mode").click();
  await page.waitForFunction(() => document.querySelector(".film--light video").currentTime > 1);
  assert.deepEqual([await dark.isVisible(), await dark.evaluate((el) => el.paused), await light.evaluate((el) => el.paused)], [false, true, false]);
  await light.scrollIntoViewIfNeeded();
  await shot("film-light");
  assert.equal(await height(), before);
  clean();
});

test("without JavaScript the film plays with the browser's own controls", async () => {
  await open({ javaScriptEnabled: false });
  const film = page.getByLabel("The Veintap film").filter({ visible: true });
  assert.equal(await film.count(), 1);
  await film.scrollIntoViewIfNeeded();
  await film.focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(1500);
  assert.ok(await film.evaluate((el) => el.controls && !el.paused && el.currentTime > 0.3));
});

const CLIPS = ["pick-one", "pick-several", "add-comment", "open-menu"];
const video = (name) => page.locator(`#${name} video`);
const isMoving = (name) => video(name).evaluate(async (el) => {
  const from = el.currentTime;
  await new Promise((done) => setTimeout(done, 400));
  return el.currentTime !== from;
});
/** Scrolls to a clip and waits until its video is over the still. */
const watch = async (name) => {
  await page.locator(`#${name}`).evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.locator(`#${name}.is-loaded`).waitFor();
};

test("the guide's clips stand by their steps, say what they show, and load only near the window", async () => {
  const asked = [];
  await open({ path: "404.html" });
  page.on("request", (request) => request.url().endsWith(".mp4") && asked.push(request.url().match(/([\w-]+)\.mp4/)[1]));
  // Leaving a page cancels what it still loads, which isn't the guide's fault.
  await page.goto("about:blank");
  problems.length = 0;
  await page.goto(`${origin}/veintap/guide/`);
  await page.waitForTimeout(800);
  assert.deepEqual(asked, []);
  assert.equal(await page.locator("video").count(), 0);
  const steps = await page.locator(".clip").evaluateAll((all) => all.map((el) => [el.id, el.previousElementSibling.querySelector("strong").textContent, el.querySelector("img").alt.length > 40]));
  assert.deepEqual(steps, [["pick-one", "Pick one element.", true], ["pick-several", "Pick several.", true], ["add-comment", "Comment on several things.", true], ["open-menu", "Open the menu.", true]]);
  await watch("pick-one");
  assert.ok(!asked.includes("open-menu"), String(asked));
  for (const name of CLIPS) await watch(name);
  assert.deepEqual([...new Set(asked)].sort(), [...CLIPS].sort());
  clean();
  for (const path of ["", "demo/"]) {
    await page.goto(`${origin}/veintap/${path}`);
    assert.equal(await page.locator(".clip").count(), 0);
  }
});

test("a clip plays without sound, again and again, only while it is seen, and its button stops it", async () => {
  await open({ path: "guide/" });
  await watch("pick-one");
  assert.deepEqual(await video("pick-one").evaluate((el) => [el.muted, el.loop, el.videoWidth, el.videoHeight]), [true, true, 1280, 720]);
  assert.ok(await isMoving("pick-one"));
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(200);
  assert.ok(!(await isMoving("pick-one")));

  await watch("pick-one");
  assert.ok(await isMoving("pick-one"));
  const pause = page.locator("#pick-one").getByRole("button");
  assert.equal(await pause.getAttribute("aria-label"), "Pause the clip");
  await pause.focus();
  await page.keyboard.press("Enter");
  assert.equal(await pause.getAttribute("aria-label"), "Play the clip");
  assert.ok(!(await isMoving("pick-one")));
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await watch("pick-one");
  assert.ok(!(await isMoving("pick-one")), "a stopped clip stays stopped");
  await pause.click();
  assert.ok(await isMoving("pick-one"));
  clean();
});

test("with less motion, without JavaScript, or if its video fails, a clip is its still", async () => {
  for (const options of [{ reducedMotion: "reduce" }, { javaScriptEnabled: false }, { block: "**/*.mp4" }]) {
    await open({ path: "guide/", ...options });
    for (const name of CLIPS) {
      await page.locator(`#${name}`).scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      const players = page.locator(`#${name} :is(video, button:visible)`);
      // A video that is blocked is there until the browser says so.
      for (let tries = 0; options.block && tries < 30 && (await players.count()); tries++) await page.waitForTimeout(100);
      assert.equal(await players.count(), 0, JSON.stringify(options));
      const { isThere, ratio } = await page.locator(`#${name} img`).evaluate((el) => ({ isThere: el.naturalWidth === 1280, ratio: el.clientWidth / el.clientHeight }));
      assert.ok(isThere && Math.abs(ratio - 16 / 9) < 0.02, `${name}: ${ratio}`);
    }
    if (options.reducedMotion) clean();
    await context.close();
  }
  await open({ path: "guide/" });
  await watch("add-comment");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await video("add-comment").waitFor({ state: "detached" });
});

test("nothing is cut off, and no page scrolls sideways", async () => {
  for (const width of [390, 768, 1440]) {
    for (const path of ["", "demo/", "guide/", "404.html"]) {
      await open({ path, reducedMotion: "reduce", viewport: { width, height: 900 } });
      await page.waitForTimeout(300);
      const where = `${path || "home"} at ${width}`;
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, where);
      const cut = await page.evaluate(() => {
        const scrolls = (el) => ["auto", "scroll"].includes(getComputedStyle(el).overflowX);
        const found = [];
        for (const el of document.querySelectorAll("th, td, pre, code, .commands, .command")) {
          if (!el.checkVisibility() || el.closest("thead")?.clientWidth === 1) continue;
          const scroller = scrolls(el) ? el : el.parentElement.closest("pre, .command__text, .table-scroll");
          if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth && !scrolls(el) && !el.matches(".command, .commands")) found.push(el.textContent);
          const { right } = el.getBoundingClientRect();
          const frame = scroller && scrolls(scroller) ? scroller : document.documentElement;
          const canReach = frame === document.documentElement ? right <= innerWidth : frame.tabIndex >= 0 || right <= frame.getBoundingClientRect().right + 1;
          if (!canReach) found.push(`out of reach: ${el.textContent}`);
        }
        // The guide's tables fit by themselves.
        for (const el of document.querySelectorAll(".guide .table-scroll")) if (el.scrollWidth > el.clientWidth) found.push(`table: ${el.scrollWidth}`);
        // Code and the text after it are one paragraph.
        for (const chip of document.querySelectorAll(".table--text .chip")) {
          const next = chip.nextSibling;
          if (next?.nodeType !== 3 || !/^[,.;:]/.test(next.data)) continue;
          const range = document.createRange();
          range.setStart(next, 0);
          range.setEnd(next, 1);
          const [a, b] = [chip.getClientRects(), range.getBoundingClientRect()];
          if (Math.abs(a[a.length - 1].bottom - b.bottom) > 8) found.push(`apart: ${chip.textContent}${next.data}`);
        }
        return found;
      });
      assert.deepEqual(cut, [], where);
      // A command is on one line for each of its lines.
      for (const code of await page.locator("pre").all()) {
        const { lines, height } = await code.evaluate((el) => ({ lines: el.textContent.split("\n").length, height: el.firstChild.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight) }));
        assert.ok(height <= lines + 0.1, `${where}: ${lines} lines take ${height}`);
      }
      clean();
      await context.close();
    }
  }
});

test("the title and the link beside it fit, and its letters stand out", async () => {
  for (const theme of ["dark", "light"]) {
    for (const width of [320, 390, 1280]) {
      for (const path of ["", "demo/", "guide/", "404.html"]) {
        await open({ path, theme, reducedMotion: "reduce", viewport: { width, height: 800 } });
        await page.evaluate(() => document.fonts.ready);
        const [title, icon] = [await page.locator("h1").boundingBox(), await page.locator(".github").boundingBox()];
        const where = `${path || "home"} at ${width}, ${theme}`;
        assert.ok(title.x >= 0 && title.x + title.width <= icon.x && icon.x + icon.width <= width, where);
        // A row of pixels through the upper half of the letters, where no blood stands.
        const clip = { x: Math.max(0, title.x), y: Math.round(title.y + title.height * 0.3), width: Math.round(title.width), height: 1 };
        const image = (await page.screenshot({ clip })).toString("base64");
        const most = await page.evaluate(async (image) => {
          const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${image}`)).blob());
          const pen = new OffscreenCanvas(bitmap.width, 1).getContext("2d");
          pen.drawImage(bitmap, 0, 0);
          const { data } = pen.getImageData(0, 0, bitmap.width, 1);
          const light = [];
          for (let i = 0; i < data.length; i += 4) light.push([0, 1, 2].reduce((sum, c) => sum + [0.2126, 0.7152, 0.0722][c] * ((data[i + c] / 255 + 0.055) / 1.055) ** 2.4, 0));
          return (Math.max(...light) + 0.05) / (Math.min(...light) + 0.05);
        }, image);
        // The logo is red, and large text: WCAG asks for 3.
        assert.ok(most > (path ? 7 : 3), `${where}: ${most}`);
        await context.close();
      }
    }
  }
});

test("in the staged demo the picker's menu and toolbar stay apart", async () => {
  for (const width of [320, 390, 820, 1280]) {
    await open({ viewport: { width, height: 1000 } });
    await page.locator("#stage").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await rowShown();
    const [menu, bar] = await page.evaluate(() => ["#menu .panel", "#bar .panel"].map((name) => document.querySelector("veintap-demo").shadowRoot.querySelector(name).getBoundingClientRect().toJSON()));
    assert.ok(menu.bottom <= bar.top || menu.top >= bar.bottom, `${width}: ${menu.bottom} and ${bar.top}`);
    clean();
    await context.close();
  }
});

test("the hand goes from the first demo to a use case without an error, whenever that is", async () => {
  for (const width of [390, 1280]) {
    for (const after of [0, 1500, 3000, 4500, 6000]) {
      await open({ viewport: { width, height: 900 } });
      await page.waitForTimeout(after);
      await page.locator("#point-stage").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await page.locator("#point-stage").getByRole("button", { name: "Pause" }).waitFor({ timeout: 4000 });
      await page.waitForTimeout(1500);
      clean();
      await context.close();
    }
  }
});

test("the stage and the page's program find each other, whichever is there first", async () => {
  for (const late of ["program/site.wasm", "assets/demo"]) {
    await open({ path: "404.html" });
    await page.route(`**/${late}*`, async (route) => {
      await new Promise((done) => setTimeout(done, 1500));
      await route.continue();
    });
    await page.goto(`${origin}/veintap/`);
    // The button is there when the stage has heard of the program. The blood is drawn when its shader is ready.
    await page.locator("#stage").locator("xpath=ancestor::*[contains(@class, 'staged')]").locator("..").locator(".round").first().waitFor();
    await page.waitForFunction(() => document.querySelector("veintap-demo"));
    assert.deepEqual(problems.filter((problem) => !problem.includes("404")), [], late);
    await context.close();
  }
});

test("an unknown address gets the site's own page", async () => {
  await open({ path: "nowhere/at/all" });
  await page.getByRole("link", { name: "Veintap", exact: true }).click();
  await page.getByRole("heading", { level: 1, name: "Veintap" }).waitFor();
});

/** The picker's own look is packages/web's to test. */
const setPicker = (opacity) => page.evaluate((value) => {
  for (const host of document.querySelectorAll("veintap-picker, veintap-demo")) {
    for (const part of [host, ...host.shadowRoot.querySelectorAll("*")]) part.style?.setProperty("opacity", value, "important");
  }
}, opacity);

/**
 * Every text in the window whose contrast with what is really behind it, blood included, is under WCAG AA.
 * What is behind is read from a screenshot without the text.
 */
const lowContrast = async () => {
  const texts = await page.evaluate(() => {
    const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const rgb = (color) => {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const found = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const element = walker.currentNode.parentElement;
      // The headline is under its own blood, and the title is a picture in its letters: both have tests of their
      // own. A screen is a picture of a terminal, described in words.
      if (!walker.currentNode.data.trim() || element.closest(".headline, .title, .screen, .sr-only, .scene__none, script, style")) continue;
      if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      for (const { x, y, width, height } of range.getClientRects()) {
        const middle = document.elementFromPoint(x + width / 2, y + height / 2);
        const frame = element.closest(".ticker, .table-scroll, .command__line, .sideways")?.getBoundingClientRect();
        if (frame && (x < frame.left || x + width > frame.right)) continue;
        if (width < 2 || x < 0 || y < 0 || x + width > innerWidth || y + height > innerHeight) continue;
        if (!middle || !(element.contains(middle) || middle.contains(element))) continue;
        found.push({ text: walker.currentNode.data.trim().slice(0, 30), box: [x, y, width, height].map(Math.round), rgb: rgb(getComputedStyle(element).color) });
      }
    }
    return found;
  });
  // What an open popup covers can't be read, so only the rest of such a line is judged.
  const covers = await page.evaluate(() => [...document.querySelectorAll(".popup.is-open")].map((el) => {
    const { x, y, right, bottom } = el.getBoundingClientRect();
    return { texts: el.textContent, area: [x, y, right, bottom] };
  }));
  const hidden = await page.addStyleTag({ content: "* { -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important }" });
  await setPicker("0");
  const image = (await page.screenshot({ scale: "css" })).toString("base64");
  await hidden.evaluate((el) => el.remove());
  await setPicker("1");
  return page.evaluate(async ([image, texts, covers]) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${image}`)).blob());
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d", { willReadFrequently: true });
    context.drawImage(bitmap, 0, 0);
    const light = ([r, g, b]) => [r, g, b].reduce((sum, v, i) => sum + [0.2126, 0.7152, 0.0722][i] * ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), 0);
    const low = [];
    for (const { text, box, rgb } of texts) {
      const { data } = context.getImageData(...box);
      const ratios = [];
      for (let i = 0; i < data.length; i += 4) {
        const [x, y] = [box[0] + ((i / 4) % box[2]), box[1] + Math.floor(i / 4 / box[2])];
        if (covers.some(({ texts, area }) => !texts.includes(text) && x >= area[0] && x < area[2] && y >= area[1] && y < area[3])) continue;
        const [a, b] = [light(rgb), light(data.subarray(i, i + 3))].sort((x, y) => y - x);
        ratios.push((a + 0.05) / (b + 0.05));
      }
      // A few pixels may be a border or an icon.
      const worst = ratios.sort((x, y) => x - y)[Math.floor(ratios.length * 0.05)];
      if (worst < 4.5) low.push(`${worst.toFixed(2)} ${text}`);
    }
    return low;
  }, [image, texts, covers]);
};

for (const width of [390, 1280]) {
  for (const theme of ["dark", "light"]) {
    test(`${width} px, ${theme}: both pages fit and read`, async () => {
      const view = { theme, reducedMotion: "reduce", hasTouch: width === 390, isMobile: width === 390, viewport: { width, height: width === 390 ? 844 : 900 } };
      const name = (part) => `${width}-${theme}-${part}`;
      const fits = async () => {
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        const height = view.viewport.height;
        const end = await page.evaluate(() => document.documentElement.scrollHeight);
        for (let top = 0; ; top += height - 100) {
          await page.evaluate((y) => scrollTo(0, y), top);
          await page.waitForTimeout(150);
          await shot(name(`${(await page.title()).split(":")[0]}-${Math.round(top / (height - 100))}`));
          assert.deepEqual(await lowContrast(), [], `at ${top}`);
          if (top + height >= end) break;
        }
        await page.evaluate(() => scrollTo(0, 0));
        const small = await page.locator("main button:visible:not(.shape), .back, .github").evaluateAll((all) =>
          all.filter((el) => Math.min(el.getBoundingClientRect().height, el.getBoundingClientRect().width) < 24).map((el) => el.outerHTML));
        assert.deepEqual(small, []);
      };
      await open({ path: "guide/", ...view });
      await page.waitForTimeout(500);
      await fits();
      clean();
      await context.close();

      await open(view);
      await button("Play").first().waitFor();
      await page.waitForTimeout(300);
      await fits();
      clean();
      await context.close();

      await ready(view);
      for (const part of await page.locator("section").all()) await part.scrollIntoViewIfNeeded();
      await page.locator(".scene.is-drawn").waitFor();
      await page.locator('[data-bw-island="overlays"][data-bw-hydrated]').waitFor();
      await fits();
      for (const id of ["role", "actions"]) {
        await page.locator(`#${id}`).click();
        await popup().waitFor();
        await page.keyboard.press("ArrowDown");
        await page.waitForTimeout(150);
        const box = await popup().boundingBox();
        assert.ok(box.x >= 4 && box.x + box.width <= width - 4 && box.y >= 0 && box.y + box.height <= view.viewport.height, `${id}: ${JSON.stringify(box)}`);
        assert.deepEqual(await lowContrast(), []);
        await shot(name(id));
        await page.keyboard.press("Escape");
        await shut();
      }
      await button("More options").focus();
      await page.getByRole("tooltip").waitFor();
      await page.waitForTimeout(150);
      await shot(name("tooltip"));
      await button("Open dialog").click();
      await page.getByRole("dialog").waitFor();
      await page.waitForTimeout(200);
      await shot(name("dialog"));
      assert.deepEqual(await lowContrast(), []);
      clean();
    });
  }
}

test("the images exist, and each page's weight is known", async (t) => {
  for (const path of ["", "demo/", "guide/"]) {
    const seen = new Set();
    await open({ path });
    page.on("response", (response) => seen.add(new URL(response.url()).pathname));
    await page.reload();
    for (const part of await page.locator("section").all()) await part.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.waitForLoadState("networkidle");
    let [raw, zipped] = [0, 0];
    for (const address of seen) {
      const name = address.slice(9);
      const body = readFileSync(join(dist, !name || name.endsWith("/") ? `${name}index.html` : name));
      const small = address.endsWith(".woff2") ? body.length : gzipSync(body).length;
      raw += body.length;
      zipped += small;
      t.diagnostic(`${address}: ${body.length} B, ${small} B with gzip`);
    }
    t.diagnostic(`/${path}: ${seen.size} files, ${raw} B, ${zipped} B with gzip`);
    const image = await page.locator('meta[property="og:image"]').getAttribute("content");
    for (const url of [image, "https://x/veintap/apple-touch-icon.png", "https://x/veintap/favicon.svg"]) {
      assert.ok(statSync(join(dist, new URL(url).pathname.slice(9))).size > 200, url);
    }
    await context.close();
  }
});

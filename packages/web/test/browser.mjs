// Drives the picker in headless Chromium on a hand-instrumented page and reads the real clipboard.
//   PLAYWRIGHT=/path/to/node_modules/playwright-core node packages/web/test/browser.mjs
// Needs hemostat.wasm and blood-dom.min.js in target/, or in the folder TARGET (see README.md).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { after, before, beforeEach, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright-core");
const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const built = process.env.TARGET ? pathToFileURL(process.env.TARGET).href : "../../../target";
const FILES = {
  "/": ["fixture.html", "text/html"],
  "/fixture.css": ["fixture.css", "text/css"],
  "/fixture.js": ["fixture.js", "text/javascript"],
  "/hemostat/hemostat.js": ["../js/hemostat.js", "text/javascript"],
  "/hemostat/hemostat.wasm": [`${built}/hemostat.wasm`, "application/wasm"],
  "/assets/counter.wasm": [`${built}/counter.wasm`, "application/wasm"],
  "/assets/blood-dom.min.js": [`${built}/blood-dom.min.js`, "text/javascript"],
};
// The strictest policy that still lets a page run wasm at all.
const CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; style-src 'self'; frame-src 'self'";
const ADD = '[<button "Add one"> in counter.draw (at src/main.blood:17:13)]\n  in counter.draw <div> (at src/main.blood:16:9)\n  in counter.page <main> (at src/main.blood:10:5)';
const RESET = ADD.replace("Add one", "Reset").replace("17:13", "18:13");
const PAGE_LINE = "\n  in counter.page <main> (at src/main.blood:10:5)";

let server, browser, context, page, origin;
let problems, requests;

before(async () => {
  server = createServer(async (request, response) => {
    const path = new URL(request.url, "http://x").pathname;
    if (path === "/frame.html") return response.setHeader("content-type", "text/html").end("<button>Framed</button>");
    const [file, type] = FILES[path] || [];
    if (!file) return response.writeHead(404).end();
    let body = await readFile(here(file));
    const query = new URL(request.url, "http://x").searchParams;
    if (path === "/" && query.has("options")) {
      body = String(body).replace("hemostat.js\"", `hemostat.js" ${query.get("options")}`);
    }
    response.writeHead(200, { "content-type": type, "content-security-policy": CSP }).end(body);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  server?.close();
});
beforeEach(async () => {
  await context?.close();
  context = await browser.newContext({ viewport: { width: 900, height: 700 } });
  context.setDefaultTimeout(5000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  await open();
});

const open = async (query = "") => {
  page = await context.newPage();
  problems = [];
  requests = [];
  page.on("pageerror", (error) => problems.push(String(error)));
  page.on("console", (message) => message.type() === "error" && !/favicon/.test(message.location().url) && problems.push(message.text()));
  page.on("request", (request) => requests.push(new URL(request.url()).pathname));
  await page.goto(`${origin}/${query}`);
  await page.locator("hemostat-picker .say").waitFor({ state: "attached" });
  await page.evaluate(async () => (await import("/hemostat/hemostat.js")).ready);
  await page.evaluate(() => navigator.clipboard.writeText("untouched"));
};
const clipboard = () => page.evaluate(() => navigator.clipboard.readText()).then((text) => text.replaceAll("\r\n", "\n"));
// The modifier of a shortcut goes down before the picker can know what follows, so the page does see it.
const events = () =>
  page.evaluate(() => window.pageEvents.splice(0).filter((event) => !/:(Control|Shift)$/.test(event)));
const ui = (selector) => page.locator(`hemostat-picker ${selector}`);
const isPicking = async () => (await ui("#toggle").getAttribute("aria-pressed")) === "true";
const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
// Chromium reports a copy even with nothing selected, so picking starts when the keys are let go.
const hold = async (ms = 250) => {
  await page.keyboard.down("Control");
  await page.keyboard.down("c");
  await page.waitForTimeout(ms);
  await page.keyboard.up("c");
  await page.keyboard.up("Control");
};
const start = async (ms) => {
  await hold(ms);
  assert.equal(await isPicking(), true);
  await events();
};
const middle = async (selector) => {
  const box = await page.locator(selector).boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
};
/** The focused element inside the picker. */
const inner = () => page.evaluate(() => document.querySelector("hemostat-picker").shadowRoot.activeElement?.id);
const hover = async (selector) => {
  await page.mouse.move(...(await middle(selector)));
  await frame();
};
const click = async (selector, options) => page.mouse.click(...(await middle(selector)), options);
const copied = async (expected) => {
  await ui(".label .where", { hasText: "Copied" }).waitFor();
  assert.match(await ui(".label .where").textContent(), /^Copied/);
  assert.equal(await clipboard(), expected);
  assert.equal(await isPicking(), false);
};
const clean = () => assert.deepEqual(problems, []);

test("starts under a strict CSP, idle, and shares the page's runtime", async () => {
  assert.equal(await isPicking(), false);
  assert.equal(requests.filter((path) => path.includes("blood-dom")).length, 1);
  await click("#reset");
  assert.ok((await events()).includes("click:reset:"));
  assert.equal(await clipboard(), "untouched");
  clean();
});

test("hover shows a highlight and a label with tag and source", async () => {
  await start();
  await hover("#reset");
  assert.equal(await ui(".tag").textContent(), "button");
  assert.equal(await ui(".where").textContent(), "src/main.blood:18:13");
  const box = await page.locator("#reset").boundingBox();
  const line = await ui("rect.line").boundingBox();
  for (const side of ["x", "y", "width", "height"]) assert.ok(Math.abs(box[side] - line[side]) <= 3, side);
  const label = await ui("#label").boundingBox();
  assert.ok(label.y >= box.y + box.height && label.y < box.y + box.height + 20, "label sits under the element");
  clean();
});

test("click copies, shows Copied, and the page receives no click", async () => {
  await start();
  await click("#inner");
  await copied(
    '[<em "one"> inside <button "Add one"> in counter.draw (ancestor\'s source, at src/main.blood:17:13)]' +
      ADD.slice(ADD.indexOf("\n")),
  );
  assert.deepEqual(await events(), []);
  await ui("#label").waitFor({ state: "detached" });
  await click("#reset");
  assert.ok((await events()).includes("click:reset:"), "the page works again");
  clean();
});

test("an element with its own source copies in the contract's form", async () => {
  await start();
  const box = await page.locator("#add").boundingBox();
  await page.mouse.click(box.x + 4, box.y + 4);
  await copied(ADD);
});

test("a disabled button can be picked", async () => {
  await start();
  await click("#off");
  await copied(ADD.replace("Add one", "Off").replace("17:13", "19:13"));
});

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
  assert.equal(await ui("rect").count(), 0);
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

test("dragging selects by rectangle", async () => {
  await start();
  const a = await page.locator("#title").boundingBox();
  const b = await page.locator("#prose").boundingBox();
  await page.mouse.move(2, a.y - 4);
  await page.mouse.down();
  await page.mouse.move(300, b.y + b.height + 3, { steps: 4 });
  await frame();
  assert.equal(await ui("rect.drag").count(), 1);
  await page.mouse.up();
  await copied(
    `[<h1 "Counter"> in counter.page (at src/main.blood:11:9)]${PAGE_LINE}\n[<p "Some prose to select."> in counter.page (at src/main.blood:12:9)]${PAGE_LINE}`,
  );
  assert.deepEqual(await events(), []);
  assert.equal(await page.evaluate(() => String(getSelection())), "");
});

test("arrow keys move through the tree and Ctrl+C copies the result", async () => {
  await start();
  await hover("#inner");
  await page.keyboard.press("ArrowUp");
  assert.equal(await ui(".where").textContent(), "src/main.blood:17:13");
  assert.match(await ui(".say").textContent(), /button "Add one", src\/main\.blood:17:13/);
  await page.keyboard.press("ArrowUp");
  assert.equal(await ui(".where").textContent(), "src/main.blood:16:9");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  assert.equal(await ui(".where").textContent(), "src/main.blood:18:13");
  await page.keyboard.press("Control+c");
  await copied(RESET);
  assert.deepEqual(await events(), []);
});

test("works by keyboard alone, from the toolbar", async () => {
  await ui("#toggle").focus();
  await page.keyboard.press("Space");
  assert.equal(await isPicking(), true);
  await page.keyboard.press("ArrowDown");
  assert.notEqual(await ui(".say").textContent(), "");
  assert.equal(await ui("rect.line").count(), 1);
  await page.keyboard.press("Enter");
  assert.equal(await inner(), "comment");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  assert.equal(await isPicking(), false);
});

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
  assert.equal(await ui("#menu .tag").textContent(), "button");
  await page.keyboard.press("Escape");
  assert.equal(await isPicking(), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), "field");
  assert.deepEqual(await events(), []);

  await page.setViewportSize({ width: 300, height: 160 });
  await start(650);
  await click("#reset", { button: "right" });
  const menu = await ui("#menu .panel").boundingBox();
  assert.ok(menu.x >= 0 && menu.y >= 0 && menu.x + menu.width <= 300 && menu.y + menu.height <= 160);
});

test("a menu row without a source is off", async () => {
  await start();
  await click("#orphan", { button: "right" });
  assert.equal(await ui("#item-2").isDisabled(), true);
  assert.equal(await ui("#item-0").isDisabled(), false);
});

test("the toolbar toggles picking", async () => {
  await ui("#toggle").click();
  assert.equal(await isPicking(), true);
  assert.equal(await ui("rect").count(), 0);
  await ui("#toggle").click();
  assert.equal(await isPicking(), false);
  assert.deepEqual(await events(), []);
});

test("skips ignored elements and falls back to the element behind", async () => {
  await start();
  await hover("#ignored");
  assert.equal(await ui(".where").textContent(), "src/main.blood:10:5");
});

test("says when a source is unknown or belongs to an ancestor", async () => {
  await start();
  await click("#orphan");
  await copied('[<p "Not from Blood"> (source unknown)]');
  await start();
  await click("#broken");
  await copied('[<p "Broken attribute"> inside <main> in counter.page (ancestor\'s source, at src/main.blood:10:5)]');
});

test("hostile page text stays text", async () => {
  await start();
  await hover("#hostile");
  await page.keyboard.press("Enter");
  assert.equal(await page.locator("hemostat-picker img").count(), 0);
  await page.keyboard.press("Enter");
  await copied(`[<p "\\"><img src=x onerror=alert(1)> second line"> in counter.draw (at src/main.blood:22:9)]${PAGE_LINE}`);
  clean();
});

test("reaches into open shadow roots", async () => {
  await start();
  await click("#card");
  await copied(`[<span "In a shadow root"> inside <x-card> in counter.draw (ancestor's source, at src/main.blood:25:9)]${PAGE_LINE}`);
});

test("clicks over a frame do not reach it", async () => {
  await page.frames()[1].evaluate(() => document.addEventListener("pointerdown", () => (window.hit = true)));
  await start();
  await click("#frame");
  assert.equal(await page.frames()[1].evaluate(() => window.hit), undefined);
});

test("the highlight follows a scroll", async () => {
  await start();
  await hover("#row-a");
  assert.equal(await ui(".tag").textContent(), "p");
  await page.mouse.wheel(0, 24);
  await page.waitForFunction(() => document.querySelector("#scroller").scrollTop >= 20);
  await page.waitForTimeout(150);
  const line = await ui("rect.line").boundingBox();
  const row = await page.locator("#row-b").boundingBox();
  assert.ok(Math.abs(line.y - row.y) <= 3);
});

test("stays above a modal dialog", async () => {
  await page.evaluate(() => {
    const dialog = document.body.appendChild(document.createElement("dialog"));
    dialog.innerHTML = '<p id="modal" data-hemostat="src/main.blood:30:1|counter.modal">Modal</p>';
    dialog.showModal();
  });
  await start();
  await click("#modal");
  await copied('[<p "Modal"> in counter.modal (at src/main.blood:30:1)]');
});

test("a refused clipboard is reported, not hidden", async () => {
  await page.evaluate(() => {
    document.execCommand = () => false;
    navigator.clipboard.writeText = () => Promise.reject(new Error("refused"));
  });
  await start();
  await click("#reset");
  await ui(".label.failed").waitFor();
  assert.equal(await ui(".label .where").textContent(), "Couldn't copy");
  assert.equal(await clipboard(), "untouched");
  assert.equal(await isPicking(), true);
});

test("a picker that breaks frees the page", async () => {
  await start();
  await page.evaluate(() => (WeakRef.prototype.deref = () => { throw new Error("broken on purpose"); }));
  await hover("#reset");
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForTimeout(100);
  await events();
  await click("#reset");
  assert.ok((await events()).includes("click:reset:"));
});

test("honours reduced motion and the start options", async () => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start();
  await hover("#reset");
  assert.equal(await ui("#label").evaluate((label) => getComputedStyle(label).animationName), "none");
  await open(`?options=${encodeURIComponent('data-toolbar="off" data-context-lines="0"')}`);
  assert.equal(await ui("#toggle").count(), 0);
  await hold();
  await click("#reset");
  await ui(".label .where", { hasText: "Copied" }).waitFor();
  assert.equal(await clipboard(), RESET.split("\n")[0]);
});

test("the page's styles do not reach the picker, and it cleans up after itself", async () => {
  assert.equal(await page.locator("hemostat-picker").evaluate((host) => getComputedStyle(host).display), "block");
  assert.equal(await page.locator("hemostat-picker").evaluate((host) => getComputedStyle(host).opacity), "1");
  const sheets = () => page.evaluate(() => document.adoptedStyleSheets.length);
  await start();
  assert.equal(await sheets(), 1);
  await page.keyboard.press("Escape");
  assert.equal(await sheets(), 0);
  await page.evaluate(async () => (await (await import("/hemostat/hemostat.js")).ready).close());
  assert.equal(await page.locator("hemostat-picker").count(), 0);
  await page.keyboard.press("Control+c");
  clean();
});

const hasCounter = existsSync(here(`${built}/counter.wasm`));
test("lives beside a real blood-web island that redraws", { skip: !hasCounter && "no target/counter.wasm" }, async () => {
  await page.evaluate(() => {
    const island = document.createElement("div");
    island.id = "island";
    island.dataset.hemostat = "src/main.blood:40:1|counter.root";
    island.dataset.bwIsland = "counter";
    island.dataset.bwSrc = "/assets/counter.wasm";
    island.dataset.bwMode = "mount";
    island.dataset.bwOn = "load";
    document.querySelector("#page").append(island);
  });
  const up = page.locator('#island button[aria-label="Increment"]');
  await up.click();
  assert.equal(await page.locator("#island .counter").count(), 1);
  assert.equal(await page.locator("#island .counter__val").textContent(), "1");
  await start();
  await hover("#island .counter__val");
  await up.evaluate((button) => button.click());
  assert.equal(await page.locator("#island .counter__val").textContent(), "2");
  await page.keyboard.press("Control+c");
  await copied(`[<span "2"> inside <div> in counter.root (ancestor's source, at src/main.blood:40:1)]${PAGE_LINE}`);
  await up.click();
  assert.equal(await page.locator("#island .counter__val").textContent(), "3");
  clean();
});

const bar = () => ui("#bar .panel").boundingBox();
const settled = () => page.waitForTimeout(450);
const dragBar = async (x, y) => {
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
const shown = () => page.waitForTimeout(950);
const near = (box, x, y, width, height) =>
  assert.ok([box.x - x, box.y - y, box.width - width, box.height - height].every((gap) => Math.abs(gap) <= 3), JSON.stringify(box));

test("the toolbar fades in at the bottom, drags to every edge and stays there after a reload", async () => {
  assert.equal(await ui("#bar").evaluate((el) => el.classList.contains("hidden")), true);
  await shown();
  near(await bar(), 425, 658, 50, 26);
  await dragBar(450, 20);
  near(await bar(), 425, 16, 50, 26);
  await dragBar(20, 350);
  near(await bar(), 16, 325, 26, 50);
  await dragBar(890, 350);
  near(await bar(), 858, 325, 26, 50);
  assert.equal(await isPicking(), false);
  assert.equal(await page.evaluate(() => String(getSelection())), "");
  await open();
  await shown();
  near(await bar(), 858, 325, 26, 50);
  await ui("#toggle").click();
  assert.equal(await isPicking(), true);
  clean();
});

test("the toolbar follows the window's size", async () => {
  await shown();
  await page.setViewportSize({ width: 500, height: 400 });
  await settled();
  near(await bar(), 225, 358, 50, 26);
});

test("the toolbar folds onto its edge, and folded it switches the picker off", async () => {
  await shown();
  await ui("#toggle").click();
  await ui("#fold").click();
  assert.equal(await isPicking(), false);
  await settled();
  near(await bar(), 435, 684, 30, 16);
  assert.equal(await ui("#fold").getAttribute("aria-expanded"), "false");
  await hold();
  assert.equal(await isPicking(), false);
  await open();
  await shown();
  near(await bar(), 435, 684, 30, 16);
  await ui("#fold").focus();
  await page.keyboard.press("Enter");
  await settled();
  near(await bar(), 425, 658, 50, 26);
  assert.equal(await ui("#fold").getAttribute("aria-expanded"), "true");
  await start();
});

test("right-click on the toolbar's button chooses the default action", async () => {
  await shown();
  await ui("#toggle").click({ button: "right" });
  const menu = await ui("#barmenu .panel").boundingBox();
  assert.ok(Math.abs(menu.x + menu.width / 2 - 450) <= 1 && menu.y + menu.height <= 658);
  assert.equal(await inner(), "barmenu");
  assert.equal(await ui('[role="menuitemradio"][aria-checked="true"]').textContent(), "CopyCtrl+C");
  await page.keyboard.press("Escape");
  await ui("#barmenu").waitFor({ state: "detached" });
  await ui("#toggle").click({ button: "right" });
  await page.mouse.click(5, 300);
  await ui("#barmenu").waitFor({ state: "detached" });
  await ui("#toggle").click({ button: "right" });
  await ui("#choice-1").click();
  await ui("#barmenu").waitFor({ state: "detached" });
  assert.equal(await ui("#toggle").getAttribute("aria-label"), "Comment element");
  await open();
  await ui("#toggle").click();
  await click("#reset");
  assert.equal(await inner(), "comment");
  await page.keyboard.type("Round it");
  await ui("#send").click();
  await copied(`Round it\n\n${RESET}`);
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
  assert.equal(await ui("#label .shimmer").textContent(), "Grabbing…");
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
  assert.equal(await ui(".label.failed").count(), 0);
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

test("the picker takes the theme opposite to the page's, and follows it", async () => {
  const theme = () => page.locator("hemostat-picker").getAttribute("data-theme");
  const set = async (change) => {
    await page.evaluate(change);
    return theme();
  };
  assert.equal(await theme(), "dark");
  assert.equal(await set(() => (document.body.style.background = "oklch(0.2 0 0)")), "light");
  assert.equal(await set(() => (document.documentElement.dataset.theme = "light")), "dark");
  assert.equal(await set(() => delete document.documentElement.dataset.theme), "light");
  assert.equal(await set(() => (document.body.style.background = "color(display-p3 1 1 1)")), "dark");
  assert.equal(await set(() => document.documentElement.classList.add("dark")), "light");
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

test("the tooltip waits, then names the action", async () => {
  await shown();
  await ui("#toggle").hover();
  await page.waitForTimeout(200);
  assert.equal(await ui(".tip").count(), 0);
  await ui(".tip").waitFor();
  assert.equal(await ui(".tip").textContent(), "Copy");
});

if (process.env.SHOTS) {
  test("screenshots", { timeout: 60000 }, async () => {
    const shot = (name) => page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
    for (const theme of ["light", "dark"]) {
      await page.evaluate((name) => (document.documentElement.className = name), theme);
      await shown();
      await start();
      await hover("#reset");
      await shot(`${theme}-hover`);
      await page.keyboard.press("Enter");
      await page.keyboard.type("Make it round");
      await shot(`${theme}-comment`);
      await click("#title");
      await settled();
      await shot(`${theme}-discard`);
      await page.keyboard.press("Enter");
      await start();
      await click("#add", { button: "right" });
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(150);
      await shot(`${theme}-menu`);
      await page.keyboard.press("Enter");
      await ui(".label .done").waitFor();
      await shot(`${theme}-copied`);
      await ui("#toggle").click({ button: "right" });
      await ui("#choice-1").hover();
      await settled();
      await shot(`${theme}-toolbar-menu`);
      await page.keyboard.press("Escape");
      await page.evaluate(() => {
        window.real = document.execCommand.bind(document);
        document.execCommand = () => false;
        navigator.clipboard.writeText = () => Promise.reject(new Error("refused"));
      });
      await start();
      await click("#reset");
      await ui("#retry").waitFor();
      await shot(`${theme}-error`);
      await page.evaluate(() => (document.execCommand = window.real));
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await dragBar(890, 350);
      await shot(`${theme}-toolbar-right`);
      await ui("#fold").click();
      await page.mouse.move(400, 500);
      await settled();
      await shot(`${theme}-toolbar-folded`);
      await ui("#fold").click();
      await settled();
      await dragBar(450, 690);
    }
  });
}

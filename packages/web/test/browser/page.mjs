import assert from "node:assert/strict";
import { test } from "node:test";
import { PAGE_LINE, RESET, clean, click, clipboard, copied, events, frame, hasCounter, hold, hover, isPicking, open, page, requests, start, ui } from "../harness.mjs";

test("starts under a strict CSP, idle, and shares the page's runtime", async () => {
  assert.equal(await isPicking(), false);
  assert.equal(requests.filter((path) => path.includes("blood-dom")).length, 1);
  await click("#reset");
  assert.ok((await events()).includes("click:reset:"));
  assert.equal(await clipboard(), "untouched");
  clean();
});

test("reaches into open shadow roots", async () => {
  await start();
  await click("#card");
  await copied(`[<span id="inside">In a shadow root</span> inside <x-card id="card"> in counter.draw (ancestor's source, at src/main.blood:25:9)]${PAGE_LINE}`);
});

test("clicks over a frame do not reach it", async () => {
  await page.frames()[1].evaluate(() => document.addEventListener("pointerdown", () => (window.hit = true)));
  await start();
  await click("#frame");
  assert.equal(await page.frames()[1].evaluate(() => window.hit), undefined);
});

test("stays above a modal dialog", async () => {
  await page.evaluate(() => {
    const dialog = document.body.appendChild(document.createElement("dialog"));
    dialog.innerHTML = '<p id="modal" data-veintap="src/main.blood:30:1|counter.modal">Modal</p>';
    dialog.showModal();
  });
  await start();
  await click("#modal");
  await copied('[<p id="modal">Modal</p> in counter.modal (at src/main.blood:30:1)]');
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
  assert.equal(await page.locator("veintap-picker").evaluate((host) => getComputedStyle(host).display), "block");
  assert.equal(await page.locator("veintap-picker").evaluate((host) => getComputedStyle(host).opacity), "1");
  const sheets = () => page.evaluate(() => document.adoptedStyleSheets.length);
  await start();
  assert.equal(await sheets(), 2);
  await page.keyboard.press("Escape");
  assert.equal(await sheets(), 0);
  await page.evaluate(async () => (await (await import("/veintap/veintap.js")).ready).close());
  assert.equal(await page.locator("veintap-picker").count(), 0);
  await page.keyboard.press("Control+c");
  clean();
});

test("lives beside a real blood-web island that redraws", { skip: !hasCounter && "no target/counter.wasm" }, async () => {
  await page.evaluate(() => {
    const island = document.createElement("div");
    island.id = "island";
    island.dataset.veintap = "src/main.blood:40:1|counter.root";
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
  await copied(`[<span class="counter__val">2</span> inside <div id="island"> in counter.root (ancestor's source, at src/main.blood:40:1)]${PAGE_LINE}`);
  await up.click();
  assert.equal(await page.locator("#island .counter__val").textContent(), "3");
  clean();
});

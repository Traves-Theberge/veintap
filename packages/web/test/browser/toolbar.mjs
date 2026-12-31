import assert from "node:assert/strict";
import { test } from "node:test";
import { RESET, bar, clean, click, clipboard, context, copied, dragBar, events, frame, hold, inner, isPicking, near, open, page, settled, shown, start, ui } from "../harness.mjs";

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

test("the toolbar toggles picking", async () => {
  await ui("#toggle").click();
  assert.equal(await isPicking(), true);
  assert.equal(await ui(".outlines rect").count(), 0);
  await ui("#toggle").click();
  assert.equal(await isPicking(), false);
  assert.deepEqual(await events(), []);
});

for (const [when, isSlow] of [["", false], [" when the page is busy", true]]) {
  test(`the toolbar appears in its place and takes no clicks before that${when}`, async () => {
    await context.addInitScript((isSlow) => {
      window.seen = [];
      const watch = () => {
        const bar = document.querySelector("veintap-picker")?.shadowRoot.getElementById("bar");
        if (bar) {
          const { x, y } = bar.getBoundingClientRect();
          const isHit = document.elementFromPoint(x + 25, y + 13)?.localName === "veintap-picker";
          const isSeen = Number(getComputedStyle(bar).opacity) > 0;
          // Timers that are due run before the browser gets to paint again.
          if (isSlow && !window.seen.length) for (const end = performance.now() + 800; performance.now() < end; );
          window.seen.push({ x: Math.round(x), y: Math.round(y), isHit, isSeen });
        }
        requestAnimationFrame(watch);
      };
      watch();
    }, isSlow);
    await open();
    await shown();
    const seen = await page.evaluate(() => window.seen);
    const there = seen.at(-1);
    assert.ok(there.isSeen && there.isHit && there.y > 600, JSON.stringify(there));
    const early = seen.filter((at) => (at.isSeen || at.isHit) && Math.hypot(at.x - there.x, at.y - there.y) > 1);
    assert.deepEqual(early, []);
  });
}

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
  assert.equal(await ui("#toggle").getAttribute("aria-label"), "Comment on an element");
  await open();
  await ui("#toggle").click();
  await click("#reset");
  assert.equal(await inner(), "comment");
  await page.keyboard.type("Round it");
  await ui("#send").click();
  await ui(".label .where", { hasText: "Copied" }).waitFor();
  assert.equal(await clipboard(), `Round it\n\n${RESET}`);
  // Who comments goes on with the next element.
  assert.equal(await isPicking(), true);
  await page.keyboard.press("Escape");
  assert.equal(await isPicking(), false);
});

test("the tooltip waits, then lists what the picker can do, inside the window at every edge", async () => {
  await shown();
  await ui("#toggle").hover();
  await page.waitForTimeout(200);
  assert.equal(await ui(".tip").count(), 0);
  await ui(".tip").waitFor();
  assert.deepEqual(await ui(".tip .what").allTextContents(), ["Copy an element", "Comment", "Take several", "More options", "Stop"]);
  assert.deepEqual(await ui(".tip kbd").allTextContents(), ["Ctrl", "C", "Enter", "Space", "Shift", "Esc"]);
  assert.equal(await ui(".tip .how").nth(2).innerText().then((text) => text.replace(/\s+/g, " ")), "Drag or Shift click");
  assert.equal(await ui("#toggle").getAttribute("aria-describedby"), "tip");
  await page.keyboard.press("Escape");
  assert.equal(await ui(".tip").count(), 0);
  await ui("#toggle").click();
  await ui("#toggle").click();
  for (const [x, y] of [[5, 5], [895, 5], [5, 690], [895, 690], [5, 350]]) {
    await dragBar(x, y);
    await page.mouse.move(450, 350);
    await page.waitForTimeout(900);
    await ui("#toggle").hover();
    await ui(".tip").waitFor();
    await frame();
    const [tip, box] = [await ui(".tip").boundingBox(), await bar()];
    assert.ok(tip.x >= 0 && tip.y >= 0 && tip.x + tip.width <= 900 && tip.y + tip.height <= 700, `${x},${y}: ${JSON.stringify(tip)}`);
    const isApart = tip.x >= box.x + box.width || tip.x + tip.width <= box.x || tip.y >= box.y + box.height || tip.y + tip.height <= box.y;
    assert.ok(isApart, `it covers the toolbar at ${x},${y}`);
  }
});

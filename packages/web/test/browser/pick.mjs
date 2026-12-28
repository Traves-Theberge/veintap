import assert from "node:assert/strict";
import { test } from "node:test";
import { ADD, PAGE_LINE, clean, click, copied, events, frame, hover, page, start, ui } from "../harness.mjs";

test("hover shows a highlight and a label with the function and the element", async () => {
  await start();
  await hover("#reset");
  assert.equal(await ui("#label .line").textContent(), "draw.button");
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
    '[<em id="inner">one</em> inside <button id="add"> in counter.draw (ancestor\'s source, at src/main.blood:17:13)]' +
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
  await copied(ADD.replace('id="add">Add one', 'id="off" disabled>Off').replace("17:13", "19:13"));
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
    `[<h1 id="title">Counter</h1> in counter.page (at src/main.blood:11:9)]${PAGE_LINE}\n[<p id="prose">Some prose to select.</p> in counter.page (at src/main.blood:12:9)]${PAGE_LINE}`,
  );
  assert.deepEqual(await events(), []);
  assert.equal(await page.evaluate(() => String(getSelection())), "");
});

test("skips ignored elements and falls back to the element behind", async () => {
  await start();
  await hover("#ignored");
  assert.equal(await ui("#label .line").textContent(), "page.main");
});

test("says when a source is unknown or belongs to an ancestor", async () => {
  await start();
  await click("#orphan");
  await copied('[<p id="orphan">Not from Blood</p> (source unknown)]');
  await start();
  await click("#broken");
  await copied('[<p id="broken">Broken attribute</p> inside <main id="page"> in counter.page (ancestor\'s source, at src/main.blood:10:5)]');
});

test("the highlight follows a scroll", async () => {
  await start();
  await hover("#row-a");
  assert.equal(await ui("#label .line").textContent(), "row.p");
  await page.mouse.wheel(0, 24);
  await page.waitForFunction(() => document.querySelector("#scroller").scrollTop >= 20);
  await page.waitForTimeout(150);
  const line = await ui("rect.line").boundingBox();
  const row = await page.locator("#row-b").boundingBox();
  assert.ok(Math.abs(line.y - row.y) <= 3);
});

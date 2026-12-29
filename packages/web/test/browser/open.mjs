import assert from "node:assert/strict";
import { test } from "node:test";
import { clean, click, clipboard, frame, hover, inner, isPicking, middle, open, page, settled, start, ui } from "../harness.mjs";

const withEditor = async (url) => {
  await open(`?options=${encodeURIComponent(`data-editor-url="${url}"`)}`);
  // An editor's link would leave the browser.
  await page.evaluate(() => {
    window.links = [];
    HTMLAnchorElement.prototype.click = function () {
      window.links.push([this.href, this.target, this.rel]);
    };
  });
};
const links = () => page.evaluate(() => window.links.splice(0));
const SERVER = "/__open-in-editor?file={file}&line={line}&column={col}";
/** Answers the page's own "open in editor" requests with the first of `answers`, then the next. */
const answer = async (...answers) => {
  const asked = [];
  await page.route("**/__open-in-editor**", (route) => {
    asked.push(new URL(route.request().url()).search);
    return route.fulfill({ status: answers.shift() ?? 204 });
  });
  return asked;
};
const ADD_LINK = ["vscode://file/app/src/main.blood:17:13", "", ""];

test("Ctrl+O opens the element's source and picking goes on", async () => {
  await withEditor("vscode://file/app/{file}:{line}:{col}");
  await start();
  await hover("#add");
  await page.keyboard.press("Control+o");
  assert.deepEqual(await links(), [ADD_LINK]);
  assert.equal(await isPicking(), true);
  await hover("#orphan");
  await page.keyboard.press("Control+o");
  assert.deepEqual(await links(), []);
  assert.equal(await clipboard(), "untouched");
  clean();
});

test("the menu's Open and the name above it open the source and end picking", async () => {
  await withEditor("https://code.test/{file}#L{line}");
  const link = ["https://code.test/src/main.blood#L17", "_blank", "noopener noreferrer"];
  for (const selector of ["#item-3", "#source"]) {
    await start();
    await click("#add", { button: "right" });
    await ui("#menu").waitFor();
    assert.equal(await ui("#item-3").textContent(), "OpenCtrl+O");
    await settled();
    await ui(selector).click();
    assert.deepEqual(await links(), [link]);
    assert.equal(await isPicking(), false);
    assert.equal(await ui("#label").count(), 0);
  }
  clean();
});

test("the name over a comment opens the source and keeps what was typed", async () => {
  await withEditor("vscode://file/app/{file}:{line}:{col}");
  await start();
  await hover("#add");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Red");
  await ui("#source").click();
  assert.deepEqual(await links(), [ADD_LINK]);
  assert.equal(await inner(), "comment");
  assert.equal(await ui("#comment").inputValue(), "Red");
});

test("a server that doesn't open the source is reported at the element, and Retry asks again", async () => {
  await withEditor(SERVER);
  const asked = await answer(500, 500, 204);
  await start();
  await click("#add", { button: "right" });
  await page.keyboard.press("Control+o");
  await ui("#retry").waitFor();
  assert.equal(await ui(".label .where").textContent(), "Couldn't open");
  assert.equal(await isPicking(), false);
  await page.evaluate(() => (document.querySelector("#title").style.marginTop = "33.5px"));
  await frame();
  const [box, line, label] = [await page.locator("#add").boundingBox(), await ui("rect.line").boundingBox(), await ui("#label .panel").boundingBox()];
  for (const side of ["x", "y", "width", "height"]) assert.ok(Math.abs(box[side] - line[side]) <= 0.02, `${side} ${box[side]} ${line[side]}`);
  assert.ok(label.y > box.y + box.height && label.y < box.y + box.height + 20);
  await ui("#retry").click();
  await ui("#retry").waitFor();
  await ui("#retry").click();
  await page.waitForTimeout(100);
  assert.equal(await ui("#label").count(), 0);
  assert.deepEqual(asked, Array(3).fill("?file=src/main.blood&line=17&column=13"));
});

test("a failed opening leaves the page its keys and goes away with a press on the page", async () => {
  await withEditor(SERVER);
  await answer(500, 500);
  await page.locator("#field").focus();
  await start(650);
  await click("#add", { button: "right" });
  await page.keyboard.press("Control+o");
  await ui("#retry").waitFor();
  assert.equal(await page.evaluate(() => document.activeElement.id), "field");
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  assert.equal(await page.locator("#field").inputValue(), "typed text!");
  await page.mouse.click(...(await middle("#title")));
  assert.equal(await ui("#label").count(), 0);
});

test("only addresses that the option may name are opened, and without one there is no Open", async () => {
  await withEditor("javascript:alert('{file}')");
  await start();
  await click("#add", { button: "right" });
  assert.equal(await ui("#item-3").isDisabled(), true);
  assert.equal(await ui("#source").count(), 0);
  await page.keyboard.press("Control+o");
  assert.deepEqual(await links(), []);
  await open();
  await start();
  await click("#add", { button: "right" });
  assert.equal(await ui('[role="menuitem"]').count(), 3);
  clean();
});

test("spaces and special characters in the folder and in the file reach the editor whole", async () => {
  await withEditor("vscode://file/home/me/my app/{file}:{line}");
  await page.evaluate(() => document.querySelector("#add").setAttribute("data-veintap", "src/a b#1?ü&{line}%.blood:17:13|counter.draw"));
  await start();
  await hover("#add");
  await page.keyboard.press("Control+o");
  assert.deepEqual(await links(), [["vscode://file/home/me/my%20app/src/a%20b%231%3F%C3%BC%26%7Bline%7D%25.blood:17", "", ""]]);
  await withEditor(SERVER);
  const asked = await answer();
  await page.evaluate(() => document.querySelector("#add").setAttribute("data-veintap", "src/a b&line=1.blood:17:13|counter.draw"));
  await start();
  await hover("#add");
  await page.keyboard.press("Control+o");
  await page.waitForTimeout(100);
  assert.deepEqual(asked, ["?file=src/a%20b%26line%3D1.blood&line=17&column=13"]);
  clean();
});

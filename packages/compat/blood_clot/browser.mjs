// Picks elements of the two apps that build.sh leaves in target/compat/blood_clot.
//   PLAYWRIGHT=/path/to/playwright-core node --test packages/compat/blood_clot/browser.mjs
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { checkMarks, checkPlaces, openPage, placeOf, root } from "../../html/test/picker.mjs";

const built = process.env.BUILT || join(root, "target/compat/blood_clot");
const apps = {};
const load = async (name) => {
  const folder = join(built, name);
  const read = (file) => readFile(join(folder, file), "utf8");
  const source = await read("source.html");
  const app = await openPage({ folder });
  return (apps[name] = { ...app, file: `${name}/${name}.html`, source, sources: { [`${name}/${name}.html`]: source, "index.html": await read("page.html") } });
};
before(async () => {
  await load("board");
  await load("counter");
});
after(async () => {
  for (const app of Object.values(apps)) await app.close();
});

/** Points at `selector` and copies; the answer must be the place where the source has `written`. */
const check = async (app, selector, written, first, at) => {
  const place = `${app.file}:${placeOf(app.source, written)}`;
  const { text } = await app.pick(selector, at);
  assert.equal(text.split("\n")[0], `[${first} (at ${place})]`);
  checkPlaces(text, app.sources);
  assert.deepEqual(app.problems, []);
};

test("board: every element of the template is marked, and only the compiler's own are not", async () => {
  const { marked, unmarked } = await checkMarks(apps.board.page, apps.board.sources);
  const tags = apps.board.source.replace(/<!--.*?-->|"[^"]*"|<tasks/gs, "").match(/<[a-z]/g);
  assert.equal(marked, tags.length + 1, "and the page's own <div>");
  assert.equal(unmarked.filter((tag) => tag === "div").length, 9, "three for each @if");
});

test("board: elements, nested elements and text with bindings", async () => {
  const app = apps.board;
  const own = "in board.Board";
  await check(app, "h1", "<h1>", `<h1>Release</h1> ${own}`, [-30, 0]);
  await check(app, "em", "<em>", `<em>2.0</em> ${own}`);
  await check(app, ".toggle", '<button class="toggle"', `<button class="toggle">Details</button> ${own}`);
  await check(app, ".count", '<p class="count"', `<p class="count busy">Done 0 of many</p> ${own}`);
  await check(app, ".add", '<button class="add"', `<button class="add" title="a &gt; b, &lt;b&gt;">Add</button> ${own}`);
});

test("board: elements inside nested @if and @else, before and after they switch", async () => {
  const app = apps.board;
  const own = "in board.Board";
  await check(app, ".details h2", "<h2>", `<h2>Details</h2> ${own}`);
  await check(app, "strong", "<strong>", `<strong>left</strong> ${own}`);
  await check(app, ".dot", '<span class="dot"', `<span class="dot" /> ${own}`);
  await check(app, ".note", '<input class="note"', `<input class="note" placeholder="Note" /> ${own}`);
  await app.page.click(".finish");
  await app.page.click(".finish");
  await check(app, ".ready", '<p class="ready"', `<p class="ready">Ready to ship</p> ${own}`);
  await check(app, ".finish", '<button class="finish"', `<button class="finish" disabled>Finish</button> ${own}`);
  await app.page.click(".toggle");
  await check(app, ".hidden-short", '<p class="hidden-short"', `<p class="hidden-short">Details hidden</p> ${own}`);
  await app.page.click(".add");
  await check(app, ".hidden-long", '<p class="hidden-long"', `<p class="hidden-long">Many tasks, details hidden</p> ${own}`);
});

test("board: the copied context leads up through the template to the page", async () => {
  const { text } = await apps.board.pick(".add");
  const context = text.split("\n").slice(1).map((line) => line.replace(/\(at .*/, "").trim());
  assert.deepEqual(context, ["in board.Board <div>", "in board.Board <section>", "in index <div>"]);
});

test("counter, the library's own example", async () => {
  const app = apps.counter;
  const own = "in counter.Counter";
  await checkMarks(app.page, app.sources);
  await check(app, "h1", "<h1>", `<h1>Blood Counter</h1> ${own}`);
  await check(app, ".primary", '<button class="primary"', `<button class="primary">Increment</button> ${own}`);
  await check(app, ".hint >> visible=true", '<p class="hint">Press', `<p class="hint">Press Increment to start.</p> ${own}`);
  await app.page.click(".primary");
  await check(app, ".value", '<p class="value"', `<p class="value bump">Count: 1</p> ${own}`);
  await check(app, ".hint >> visible=true", '<p class="hint">Nice', `<p class="hint">Nice — it moves!</p> ${own}`);
});

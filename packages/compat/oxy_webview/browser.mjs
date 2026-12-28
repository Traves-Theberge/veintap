// Picks elements of the pages that build.sh leaves in target/compat/oxy_webview.
//   PLAYWRIGHT=/path/to/playwright-core node --test packages/compat/oxy_webview/browser.mjs
// Oxy's window isn't here: a stand-in for its `window.oxy` runs in Chromium, under the policy that Oxy gives a page.
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { checkMarks, checkPlaces, openPage, placeOf, root } from "../../html/test/picker.mjs";

const built = process.env.BUILT || join(root, "target/compat/oxy_webview");
// As `policy` in Oxy's pkg/oxy/webview/rules.blood writes it: for any page, and for `own_scripts_only`.
const POLICY = "default-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' data: blob:; form-action 'self'; base-uri 'self'";
const STRICT = `${POLICY}; script-src 'self' 'wasm-unsafe-eval'; object-src 'none'`;

const standIn = () => {
  const listeners = [];
  const state = { tasks: [{ id: 1, text: "Write" }, { id: 2, text: "Test" }, { id: 3, text: "Ship" }], count: 0, name: "Ann", text: "Ready", large: false };
  window.sent = [];
  const tell = () => listeners.forEach((listener) => listener(state));
  window.oxy = Object.freeze({
    window: "main",
    call: async (name) => name,
    onState: (listener) => (listeners.push(listener), listener(state)),
    send: async (message) => {
      window.sent.push(message);
      if (message.Add) state.tasks.push({ id: state.tasks.length + 1, text: message.Add });
      if (message.Done) state.tasks = state.tasks.filter(({ id }) => id !== message.Done);
      tell();
    },
  });
};
const load = async (name, csp) => {
  const source = await readFile(join(built, "source", name, "index.html"), "utf8");
  const file = `${name}/index.html`;
  return { ...(await openPage({ folder: join(built, "copy", name), csp, init: standIn })), source, file, sources: { [file]: source } };
};

let app;
before(async () => { app = await load("tasks", STRICT); });
after(() => app.close());

const check = async (selector, written, first, at) => {
  const place = `${app.file}:${placeOf(app.source, written)}`;
  const { text } = await app.pick(selector, at);
  assert.equal(text.split("\n")[0], `[${first} (at ${place})]`);
  checkPlaces(text, app.sources);
  assert.deepEqual(app.problems, []);
  return text;
};

test("the page's own elements", async () => {
  await check(".title", '<span class="title"', '<span class="title">Tasks &amp; notes</span> in index');
  await check("header button", '<button aria-label="Close"', '<button aria-label="Close">✕</button> in index');
  await check(".add", '<button class="add" title', '<button class="add" title="a &gt; b">Add</button> in index');
  await check("[name=text]", '<input name="text"', '<input aria-label="New task" name="text" placeholder="New task" /> in index');
  await check(".count", '<p class="count"', '<p class="count">Open:</p> in index', [100, 0]);
  await check(".knob", '<circle class="knob"', '<circle class="knob" /> in index');
  assert.deepEqual(await app.page.evaluate(() => window.sent), [], "the page got no click");
});

test("rows made in a loop from a <template>, also after the state changes", async () => {
  for (const row of [1, 2, 3]) {
    await check(`li:nth-child(${row}) .done`, '<button class="done"', '<button class="done">Done</button> in task');
  }
  await check("li:nth-child(2) .text", '<label class="text"', '<label class="text">Test</label> in task');
  await app.page.fill("[name=text]", "Rest");
  await app.page.click(".add");
  await app.page.click("li:nth-child(1) .done");
  await check("li:nth-child(3) .text", '<label class="text"', '<label class="text">Rest</label> in task');
});

test("components inside components, through shadow roots", async () => {
  const text = await check("li:nth-child(2) .badge", '<b class="badge"', '<b class="badge">New</b> in task-badge');
  assert.match(text, /\n  in task <task-badge> .*\n  in task <li> .*\n  in index <ul> /);
  await check(".heading", '<h2 class="heading"', '<h2 class="heading">Tip</h2> in info-card');
  await check(".tip em", "<em>", '<em>Drag</em> in index');
});

test("what a script makes has no source of its own: its ancestor's is named, and said to be", async () => {
  const { text } = await app.pick(".made i");
  assert.equal(text.split("\n")[0], `[<i>a script</i> inside <main> in index (ancestor's source, at ${app.file}:${placeOf(app.source, "<main>")})]`);
  assert.deepEqual((await checkMarks(app.page, app.sources)).unmarked.filter((tag) => tag === "p" || tag === "i"), ["p", "i"]);
});

for (const name of (await readdir(join(built, "copy"))).filter((name) => name.startsWith("example-"))) {
  test(`Oxy's own page ${name}: each element is marked with its place, and a button can be copied`, async () => {
    const example = await load(name, POLICY);
    try {
      const { marked, unmarked } = await checkMarks(example.page, example.sources);
      assert.ok(marked > 2);
      assert.deepEqual([...new Set(unmarked)].filter((tag) => !/^(html|head|body|meta|title|style|script|link)$/.test(tag)), []);
      const { text } = await example.pick("button[data-veintap] >> visible=true");
      assert.ok(text.split("\n")[0].includes(` in index (at ${example.file}:`), text);
      checkPlaces(text, example.sources);
      assert.deepEqual(example.problems, []);
    } finally {
      await example.close();
    }
  });
}

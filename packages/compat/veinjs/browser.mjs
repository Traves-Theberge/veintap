// Picks elements of the VeinJs app that build.sh made, on its own `vein dev` server, which serve.sh runs in a sandbox.
//   PLAYWRIGHT=/path/to/playwright-core node --test packages/compat/veinjs/browser.mjs
// SERVE is another command that starts serve.sh, such as one through wsl.exe.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { after, before, test } from "node:test";
import { checkMarks, checkPlaces, openPage, placeOf, root } from "../../html/test/picker.mjs";

const FILES = ["layout", "page", "not_found", "tasks/layout", "tasks/page", "tasks/counter"];
const sources = {};
let app, server, ask;

before(async () => {
  for (const name of FILES) sources[`web/app/${name}.bloodx`] = await readFile(join(root, "packages/compat/veinjs/app/web/app", `${name}.bloodx`), "utf8");
  const [command, ...args] = process.env.SERVE?.split(" ") ?? ["bash", "scripts/blood.sh", "exec", "bash", "packages/compat/veinjs/serve.sh"];
  server = spawn(command, args, { cwd: root, stdio: ["pipe", "pipe", "inherit"] });
  const lines = createInterface({ input: server.stdout })[Symbol.asyncIterator]();
  const { value } = await lines.next();
  assert.equal(value, "ready", "vein dev runs");
  // One request at a time, in the order they came.
  let last = Promise.resolve();
  ask = (line) => (last = last.then(async () => {
    server.stdin.write(`${line}\n`);
    return (await lines.next()).value;
  }));
  const pack = (text) => Buffer.from(text).toString("base64");
  const answer = async (request, response) => {
    const body = [];
    for await (const chunk of request) body.push(chunk);
    const sent = Buffer.concat(body);
    const headers = [];
    for (let i = 0; i < request.rawHeaders.length; i += 2) {
      if (!/^(accept-encoding|connection|content-length|if-none-match)$/i.test(request.rawHeaders[i])) headers.push(`${request.rawHeaders[i]}: ${request.rawHeaders[i + 1]}`);
    }
    const whole = Buffer.from(await ask(`${request.method} ${pack(request.url)} ${pack(`${headers.join("\n")}\n`)} ${sent.length ? sent.toString("base64") : "-"}`), "base64");
    const end = whole.indexOf("\r\n\r\n");
    if (end < 0) return response.writeHead(502).end();
    const [first, ...rest] = whole.subarray(0, end).toString("latin1").split("\r\n");
    for (const line of rest) {
      const at = line.indexOf(":");
      if (!/^(connection|content-length|transfer-encoding|keep-alive)$/i.test(line.slice(0, at))) response.appendHeader(line.slice(0, at), line.slice(at + 1).trim());
    }
    response.writeHead(Number(first.split(" ")[1])).end(whole.subarray(end + 4));
  };
  app = await openPage({ answer });
}, { timeout: 600_000 });
after(async () => {
  await app?.close();
  server?.stdin.end();
});

/** Points at `selector` and copies: the answer must be the place where the source of `name` has `written`. */
const check = async (selector, name, written, first, at) => {
  const file = `web/app/${name}.bloodx`;
  const { text } = await app.pick(selector, at);
  // VeinJs's own attributes, for events and for values that `vein dev` can change before a build.
  assert.equal(text.split("\n")[0].replaceAll(/ data-(e|v)-[\w-]+="[^"]*"/g, ""), `[${first} (at ${file}:${placeOf(sources[file], written)})]`);
  checkPlaces(text.replaceAll(/<a(?=[ >])/g, "<vein.Link"), sources);
  assert.deepEqual(app.problems, []);
  return text;
};

/** Every mark in the page names a start tag in the source. VeinJs's own links are written as components there. */
const checkPage = async () => {
  const links = Object.fromEntries(Object.entries(sources).map(([file, text]) => [file, text.replaceAll("<vein.Link", "<a        ")]));
  return checkMarks(app.page, links);
};

test("the server's policy is strict, and the picker starts under it", async () => {
  const policy = (await app.page.request.get(app.page.url())).headers()["content-security-policy"];
  assert.match(policy, /script-src 'self' 'wasm-unsafe-eval' 'sha256-/);
  assert.doesNotMatch(policy.split("style-src")[0], /unsafe-inline/);
  assert.deepEqual(app.problems, []);
});

test("a page: loops, conditions, a component's content and an SVG", async () => {
  const own = "in app.page";
  await check("h1", "page", "<h1>", `<h1>Harbor</h1> ${own}`, [-40, 0]);
  await check("h1 b", "page", "<b>", `<b>today</b> ${own}`);
  await check(".busy", "page", "<li class", `<li class="busy">Porto:</li> ${own}`, [100, 0]);
  await check(".calm >> nth=1 >> span", "page", "<span>", `<span>7</span> ${own}`);
  await check(".many", "page", '<p class="many"', `<p class="many">Many ships: 23</p> ${own}`);
  await check(".open", "page", '<p class="open"', `<p class="open">Open</p> ${own}`);
  await check(".wind", "page", "<p\n                class", `<p class="wind" title="a &gt; b, { c }">Wind from the west</p> ${own}`);
  await check(".card h2", "page", "<h2>", "<h2>Weather</h2> in app.card");
  await check(".cloth", "page", '<rect class="cloth"', `<rect class="cloth" /> ${own}`);
});

test("the layout, with VeinJs's own links", async () => {
  await check("footer em", "layout", "<em>", "<em>VeinJs</em> in app.layout");
  await check(".to-tasks", "layout", '<vein.Link href="/tasks"', '<a class="to-tasks" href="/tasks">Tasks</a> in app.layout');
});

test("every mark on the first page is right", async () => {
  const { marked, unmarked } = await checkPage();
  assert.equal(marked, 22, "6 in the layout, and 16 in the page");
  assert.deepEqual(unmarked.filter((tag) => !/^(html|head|body|meta|title|link|script)$/.test(tag)), []);
});

test("after a navigation without a reload", async () => {
  await app.page.keyboard.press("Escape");
  await app.page.evaluate(() => { window.isSame = true; });
  await app.page.click(".to-tasks");
  await app.page.locator(".tasks h1").waitFor();
  assert.equal(await app.page.evaluate(() => window.isSame), true, "the page was not loaded again");
  await check(".tasks h1", "tasks/page", "<h1>", "<h1>Tasks</h1> in app.tasks.page");
  await check("ol del", "tasks/page", "<del>", "<del>Write</del> in app.tasks.task_row");
  const text = await check("ol strong", "tasks/page", "<strong>", "<strong>Test</strong> in app.tasks.task_row");
  assert.deepEqual(text.split("\n").slice(1).map((line) => line.replace(/ \(at .*/, "").trim()), ["in app.tasks.task_row <li>", "in app.tasks.page <ol>", "in app.tasks.layout <section>"]);
});

test("a form with an action, before and after it ran", async () => {
  await check(".add input", "tasks/page", "<input", '<input name="text" placeholder="What next?" required /> in app.tasks.page');
  await app.page.keyboard.press("Escape");
  await app.page.fill(".add input", "Ship");
  await app.page.click(".add button");
  await app.page.locator("ol strong", { hasText: "Ship" }).waitFor();
  await check("ol strong >> nth=1", "tasks/page", "<strong>", "<strong>Ship</strong> in app.tasks.task_row");
  await check(".add button", "tasks/page", "<button>", "<button>Add</button> in app.tasks.page");
});

test("a client component, before and after it drew itself again", async () => {
  const own = "in app.tasks.counter.counter";
  await check(".low", "tasks/counter", '<p class="low"', `<p class="low">Go on</p> ${own}`);
  await app.page.keyboard.press("Escape");
  await app.page.click(".more");
  await app.page.click(".more");
  await app.page.locator(".high").waitFor();
  await check(".high", "tasks/counter", '<p class="high"', `<p class="high">That is a lot</p> ${own}`);
  await check(".more", "tasks/counter", '<button class="more"', `<button class="more">Clicked 3 times</button> ${own}`);
  await check(".dot >> nth=2", "tasks/counter", '<li class="dot"', '<li class="dot">2</li> in app.tasks.counter.dot');
  await checkPage();
});

test("an edit: `veintap dev` again, and the open page follows with the new lines", async () => {
  const file = "web/app/tasks/page.bloodx";
  const was = placeOf(sources[file], "<h1>");
  assert.equal(await ask("edit"), "edited");
  sources[file] = `// One line more.\n// And another.\n${sources[file]}`;
  const now = placeOf(sources[file], "<h1>");
  assert.notEqual(now, was);
  await app.page.locator(`.tasks h1[data-veintap^="${file}:${now}|"]`).waitFor({ timeout: 120_000 });
  // A request that met the old server as it stopped.
  for (const problem of app.problems.splice(0)) assert.match(problem, /^Failed to load resource: .*502/);
  await check(".tasks h1", "tasks/page", "<h1>", "<h1>Tasks</h1> in app.tasks.page");
  assert.equal(await app.page.evaluate(() => window.isSame), true, "the page was not loaded again");
});

test("back to the first page, and a page that isn't there", async () => {
  await app.page.keyboard.press("Escape");
  await app.page.goBack();
  await app.page.locator(".ports").waitFor();
  await check(".calm >> nth=0 >> span", "page", "<span>", "<span>4</span> in app.page");
  const origin = new URL(app.page.url()).origin;
  await app.page.goto(`${origin}/nope`);
  await app.page.evaluate(async () => (await import("/veintap/veintap.js")).ready);
  app.problems.length = 0;
  await check(".lost", "not_found", '<p class="lost"', '<p class="lost">No such page</p> in app.not_found');
});

test("a link preview's picture is still drawn", async () => {
  const picture = await app.page.request.get(new URL("/opengraph-image.png", app.page.url()).href);
  assert.equal(picture.status(), 200);
  assert.equal((await picture.body()).subarray(1, 4).toString(), "PNG");
});

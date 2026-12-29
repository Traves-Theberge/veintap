// What is copied for one element of each kind, against the Blood source that drew it. The page is what
// `veintap instrument` and blood-web made of kinds.blood.in; see kinds.sh.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { clipboard, copied, open, page, problems, start, ui } from "../harness.mjs";

const source = (await readFile(new URL("../kinds.blood.in", import.meta.url), "utf8")).split(/\r?\n/);
/** Function, line and column of the call that draws the element with this `v.id(..)`. */
const placeOf = (id) => {
  const call = new RegExp(`v\\.[a-z0-9_]+(\\([^{}]*\\))? \\{ v => v\\.id\\(${id}\\)`);
  const at = source.findIndex((line) => call.test(line));
  const owner = source.slice(0, at).findLast((line) => line.startsWith("fn ")).match(/^fn (\w+)/)[1];
  return { owner, line: at + 1, col: call.exec(source[at]).index + 1 };
};

// The id, its place in the source if it isn't written there as it is, the label's second part, and the copied element.
const LINK = 'class="link link-qu..." href="/orders?page=2&amp;sort=new"';
const KINDS = [
  ["first-link", "id", "a", `<a id="first-link" ${LINK}>Orders</a>`],
  ["second-link", "id", "a", `<a id="second-link" ${LINK}>Returns</a>`],
  ["in-card", "", "p", '<p id="in-card">Written here, placed by the card</p>'],
  ["form", "", "form", '<form id="form" method="post" action="/save" />'],
  ["label", "", "label", '<label id="label" for="email">Your e-mail</label>'],
  ["email", "", "input", '<input id="email" name="email" type="email" placeholder="ann@example.com" required />'],
  ["note", "", "textarea", '<textarea id="note" placeholder="A note">Dear reader</textarea>'],
  ["size", "", "select", '<select id="size" name="size" />'],
  ["save", "", "button", '<button id="save" class="btn" type="submit">Save</button>'],
  ["off", "", "button", '<button id="off" data-testid="off-button" title="Not now" disabled>Off</button>'],
  ["drawing", "", "svg", '<svg id="drawing" role="img" />'],
  ["path", "", "path", '<path id="path" />'],
  ["svgtext", "", "text", '<text id="svgtext">Sales</text>'],
  ["heading", "", "h2", '<h2 id="heading">Fish &amp; &lt;chips&gt;</h2>'],
  ["prose", "", "p", '<p id="prose">Before after</p>'],
  ["strong", "", "strong", '<strong id="strong">bold</strong>'],
  ["pre", "", "pre", '<pre id="pre">let a = 1 let b = 2</pre>'],
  ["list", "", "ul", '<ul id="list" />'],
  ["item", "", "li", '<li id="item">One</li>'],
  ["cell", "", "td", '<td id="cell">42</td>'],
  ["summary", "", "summary", '<summary id="summary">More</summary>'],
  ["custom", "", "x-badge", '<x-badge id="custom">New</x-badge>'],
  ["empty", "", "div", '<div id="empty" class="empty" />'],
  ["image", "", "img", '<img id="image" src="/none.png" alt="A red boat" width="40" height="20" />'],
  ["quotes", "", "button", '<button id="quotes" aria-label="Say &quot;hi&quot;&#10;&amp; &lt;go&gt;">Quotes</button>'],
];

/** A point where the page itself says that this element is on top. */
const pointOn = (id) =>
  page.evaluate((id) => {
    const el = document.getElementById(id);
    const box = el.getBoundingClientRect();
    for (let y = box.top + 1; y < box.bottom; y += 3)
      for (let x = box.left + 1; x < box.right; x += 3) if (document.elementsFromPoint(x, y).find((other) => other.localName !== "veintap-picker") === el) return [Math.round(x), Math.round(y)];
    return null;
  }, id);

test("every kind of element: its label, tag, attributes, text, function, line and column", async () => {
  await open("kinds");
  const wrong = [];
  for (const [id, variable, tag, shown] of KINDS) {
    const { owner, line, col } = placeOf(variable || `"${id}"`);
    const point = await pointOn(id);
    assert.ok(point, `${id} can't be reached`);
    await start();
    await page.mouse.move(...point);
    await ui("#label .owner").waitFor();
    assert.equal(await ui("#label .line").textContent(), `${owner}.${tag}`, id);
    await page.mouse.click(...point);
    await ui(".label .where", { hasText: "Copied" }).waitFor();
    const [first] = (await clipboard()).split("\n");
    const expected = `[${shown} in shop.kinds.${owner} (at src/main.blood:${line}:${col})]`;
    if (first !== expected) wrong.push({ first, expected });
    await page.mouse.move(890, 690);
  }
  assert.deepEqual(wrong, []);
  // The policy of the test's server stops the page's own image.
  assert.deepEqual(problems.filter((problem) => !problem.includes("/none.png")), []);
});

test("attributes that a framework added are not copied", async () => {
  await open("kinds");
  await page.evaluate(() => {
    const added = { "data-b": "11", "data-b-ignore": "", "data-bw-on": "1:2", "data-bw-hydrated": "true", "data-c": "c0", "data-host": "c0", "data-wb-branch": "3", "data-plan": "pro" };
    for (const el of document.querySelectorAll("#save, #form")) for (const [name, value] of Object.entries(added)) el.setAttribute(name, value);
  });
  await start();
  await page.mouse.move(...(await pointOn("save")));
  await ui("#label .owner").waitFor();
  assert.equal(await ui("#label .line").textContent(), "draw_form.button");
  await page.mouse.click(...(await pointOn("save")));
  await ui(".label .where", { hasText: "Copied" }).waitFor();
  const text = await clipboard();
  assert.ok(text.startsWith('[<button id="save" class="btn" type="submit" data-plan="pro">Save</button> in '), text);
  assert.doesNotMatch(text, /data-(b|c|host|wb|veintap)/);
});

test("what a component wraps is the caller's, and the component is found around it", async () => {
  await open("kinds");
  await start();
  await page.mouse.click(...(await pointOn("in-card")));
  const inner = placeOf('"in-card"');
  assert.equal(inner.owner, "draw_page");
  const lineOf = (text) => source.findIndex((line) => line.startsWith(text)) + 1;
  await copied(
    `[<p id="in-card">Written here, placed by the card</p> in shop.kinds.draw_page (at src/main.blood:${inner.line}:${inner.col})]\n` +
      `  in shop.kinds.draw_card <section> (at src/main.blood:${lineOf("    v.section")}:5)\n` +
      `  in shop.kinds.draw_page <main> (at src/main.blood:${lineOf("    v.main_el")}:5)`,
  );
});

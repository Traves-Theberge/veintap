import assert from "node:assert/strict";
import { test } from "node:test";
import { ADD, RESET, clean, click, clipboard, copied, frame, hover, inner, isPicking, middle, page, start, ui } from "../harness.mjs";

/** Calls the page's object: `call("getSource", "#add")`. A selector stands for its element, a list of them for several. */
const call = (name, ...values) =>
  page.evaluate(
    async ([name, values]) => {
      const el = (value) => (typeof value === "string" && value.startsWith("#") ? document.querySelector(value) : value);
      return window.__VEINTAP__[name](...values.map((value) => (Array.isArray(value) ? value.map(el) : el(value))));
    },
    [name, values],
  );
const record = () =>
  page.evaluate(() => {
    window.told = [];
    for (const name of "activated deactivated hovered drag-started drag-ended comment-started comment-ended menu-opened element-selected copied copy-failed open-failed toolbar-changed".split(" ")) {
      window.addEventListener(`veintap:${name}`, ({ detail }) => window.told.push([name, detail]));
    }
  });
const told = () => page.evaluate(() => window.told.splice(0).map(([name, detail]) => (detail.elements?.length ? `${name} ${detail.elements.map((el) => el.id ?? el.tagName)}` : name)));

test("picking is started, stopped and switched by calls, as often as you like", async () => {
  for (const [name, isOn] of [["activate", true], ["activate", true], ["toggle", false], ["toggle", true], ["deactivate", false], ["deactivate", false], ["comment", true], ["comment", false]]) {
    await call(name);
    assert.equal(await call("isActive"), isOn, name);
  }
  assert.equal(await isPicking(), false);
  await call("comment");
  await click("#add");
  assert.equal(await inner(), "comment");
  assert.equal((await call("getState")).isCommenting, true);
  clean();
});

test("turned off, the toolbar is a tab and the keys start nothing", async () => {
  await call("activate");
  await call("setEnabled", false);
  assert.deepEqual([await call("isActive"), await call("isEnabled")], [false, false]);
  assert.match(await ui("#bar").getAttribute("class"), /folded/);
  await call("activate");
  assert.equal(await call("isActive"), false);
  await call("setEnabled", true);
  await start();
});

test("elements are copied by a call, and nothing shows", async () => {
  assert.equal(await call("copyElement", "#add"), true);
  assert.equal(await clipboard(), ADD);
  assert.equal(await call("copyElement", ["#add", "#reset"]), true);
  assert.equal(await clipboard(), `${ADD}\n${RESET}`);
  assert.equal(await call("getText", "#reset"), RESET);
  assert.equal(await ui("#label").count(), 0);
  for (const none of [null, "#none", []]) assert.equal(await call("copyElement", none), false);
  assert.equal(await page.evaluate(() => window.__VEINTAP__.copyElement(document.createElement("p"))), false);
  assert.equal(await clipboard(), `${ADD}\n${RESET}`);
  await page.evaluate(() => {
    document.execCommand = () => false;
    navigator.clipboard.writeText = () => Promise.reject(new Error("refused"));
  });
  assert.equal(await call("copyElement", "#add"), false);
  clean();
});

test("an element's source, or that of the nearest one around it", async () => {
  const add = { filePath: "src/main.blood", lineNumber: 17, columnNumber: 13, componentName: "counter.draw" };
  assert.deepEqual(await call("getSource", "#add"), add);
  assert.deepEqual(await call("getSource", "#inner"), add);
  assert.equal(await call("getSource", "#orphan"), null);
  assert.equal(await call("getSource", null), null);
});

test("events tell what happens, in order, with the elements and their sources", async () => {
  await record();
  await call("activate");
  await hover("#add");
  await click("#add");
  await copied(ADD);
  await frame();
  const all = await page.evaluate(() => window.told.map(([name]) => name));
  assert.deepEqual(all, ["activated", "hovered", "element-selected", "copied", "deactivated"]);
  const { isSame, ...detail } = await page.evaluate(() => {
    const { element, ...rest } = window.told[2][1].elements[0];
    return { isSame: element === document.querySelector("#add"), ...rest, text: window.told[3][1].text };
  });
  assert.equal(isSame, true);
  assert.deepEqual(detail, { tagName: "button", id: "add", className: undefined, textContent: "Add one", filePath: "src/main.blood", lineNumber: 17, columnNumber: 13, componentName: "counter.draw", text: ADD });
  await told();
  await start();
  await click("#reset", { button: "right" });
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  const [x, y] = await middle("#title");
  await start();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y + 5, { steps: 3 });
  assert.equal((await call("getState")).isDragging, true);
  assert.deepEqual(Object.keys((await call("getState")).dragBounds), ["x", "y", "width", "height"]);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await page.keyboard.press("Escape");
  const names = (await told()).filter((name) => !name.startsWith("hovered"));
  assert.deepEqual(names, ["activated", "menu-opened reset", "comment-started reset", "comment-ended", "deactivated", "activated", "drag-started", "drag-ended", "deactivated"]);
});

test("a listener may throw, or call the picker", async () => {
  await page.evaluate(() => {
    window.addEventListener("error", (event) => (event.preventDefault(), event.stopImmediatePropagation()));
    window.addEventListener("veintap:hovered", () => { throw new Error("on purpose"); });
    window.addEventListener("veintap:hovered", async ({ detail }) => {
      window.source = await window.__VEINTAP__.getSource(detail.elements[0].element);
      window.__VEINTAP__.deactivate();
    });
  });
  await call("activate");
  await hover("#reset");
  await frame();
  assert.equal(await call("isActive"), false);
  assert.equal(await page.evaluate(() => window.source.lineNumber), 18);
});

test("options change at any time, and what isn't named stays", async () => {
  await call("activate");
  await hover("#add");
  await call("setOptions", { contextLines: 0 });
  await call("setOptions", { editorUrl: "/open?f={file}", toolbar: false });
  assert.equal(await call("isActive"), true);
  assert.equal(await ui("#bar").count(), 0);
  assert.equal(await call("getText", "#add"), ADD.split("\n")[0]);
  await click("#add", { button: "right" });
  assert.equal(await ui("#item-3").isEnabled(), true);
  await call("setOptions", { toolbar: true, contextLines: undefined });
  assert.equal(await ui("#bar").count(), 1);
  assert.equal(await call("getText", "#add"), ADD);
});

test("a script writes the copied text itself", async () => {
  const setContent = (body) => page.evaluate((body) => {
    const by = {
      own: (elements, text) => `${elements.map((el) => el.id)}: ${text.split("\n").length}`,
      keep: () => undefined,
      none: () => "",
      late: () => new Promise((done) => (window.finish = () => done("too late"))),
    };
    window.__VEINTAP__.setOptions({ getContent: by[body] });
  }, body);
  await setContent("own");
  await start();
  await click("#add");
  await copied("add: 3");
  assert.equal(await call("copyElement", ["#add", "#reset"]), true);
  assert.equal(await clipboard(), "add,reset: 6");
  await setContent("keep");
  await start();
  await click("#add");
  await copied(ADD);
  await setContent("none");
  assert.equal(await call("copyElement", "#reset"), false);
  await start();
  await click("#reset");
  await ui("#retry").waitFor();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  // Nothing is written once picking has ended.
  await setContent("late");
  await start();
  await click("#reset");
  await page.waitForFunction(() => window.finish);
  await call("deactivate");
  await page.evaluate(() => window.finish());
  await frame();
  assert.equal(await clipboard(), ADD);
  clean();
});

test("the toolbar's state is read, set, kept and told", async () => {
  assert.deepEqual(await call("getToolbarState"), { edge: "bottom", ratio: 0.5, collapsed: false, enabled: true, defaultAction: "copy" });
  await page.evaluate(() => {
    window.states = [];
    window.end = window.__VEINTAP__.onToolbarStateChange((state) => window.states.push(state));
  });
  await call("setToolbarState", { edge: "left", ratio: 0.25 });
  await call("setToolbarState", { defaultAction: "comment", enabled: false });
  const last = { edge: "left", ratio: 0.25, collapsed: true, enabled: false, defaultAction: "comment" };
  assert.deepEqual(await call("getToolbarState"), last);
  assert.deepEqual(await page.evaluate(() => window.states), [{ edge: "left", ratio: 0.25, collapsed: false, enabled: true, defaultAction: "copy" }, last]);
  assert.equal(await page.evaluate(() => localStorage.getItem("veintap-toolbar")), "left 2500 folded comment");
  await page.evaluate(() => window.end());
  await call("setToolbarState", { collapsed: false });
  assert.equal(await page.evaluate(() => window.states.length), 2);
});

test("one picker to a page: a second start gives the first, and an ended one can't end the next", async () => {
  assert.equal(await page.evaluate(async () => (await (await import("/veintap/veintap.js")).start({})) === window.__VEINTAP__), true);
  const result = await page.evaluate(async () => {
    const { start } = await import("/veintap/veintap.js");
    const first = window.__VEINTAP__;
    window.inits = 0;
    window.addEventListener("veintap:init", ({ detail }) => (window.inits += detail === window.__VEINTAP__));
    const late = first.getText(document.querySelector("#add"));
    first.dispose();
    const isGone = window.__VEINTAP__ === undefined && !document.querySelector("veintap-picker");
    const afterwards = [await first.copyElement(document.querySelector("#add")), await first.getSource(document.querySelector("#add")), first.isActive(), typeof (await late)];
    first.activate();
    const next = await start({ toolbar: "off" });
    first.dispose();
    return [isGone, afterwards, next === window.__VEINTAP__, window.inits, document.querySelectorAll("veintap-picker").length];
  });
  assert.deepEqual(result, [true, [false, null, false, "string"], true, 1, 1]);
  await call("activate");
  assert.equal(await call("isActive"), true);
  clean();
});

test("a page that says so gets no picker", async () => {
  const other = await page.context().newPage();
  await other.addInitScript(() => (window.__VEINTAP_DISABLED__ = true));
  await other.goto(page.url());
  assert.equal(await other.evaluate(async () => (await import("/veintap/veintap.js")).ready), null);
  assert.equal(await other.locator("veintap-picker").count(), 0);
});

test("one script can't change the object for the others, and a failing getContent copies nothing", async () => {
  const kept = await page.evaluate(() => {
    const picker = window.__VEINTAP__;
    const { activate } = picker;
    try {
      picker.activate = () => {};
    } catch {}
    try {
      delete picker.close;
    } catch {}
    return picker.activate === activate && typeof picker.close === "function";
  });
  assert.equal(kept, true);
  await page.evaluate(() => {
    const state = window.__VEINTAP__.getState();
    state.elements.push(document.body);
    state.toolbarState.edge = "left";
    window.__VEINTAP__.setOptions({
      getContent: () => {
        throw new Error("on purpose");
      },
    });
  });
  assert.equal((await call("getToolbarState")).edge, "bottom");
  assert.equal((await call("getState")).elements.length, 0);
  assert.equal(await call("copyElement", "#add"), false);
  assert.equal(await clipboard(), "untouched");
  clean();
});

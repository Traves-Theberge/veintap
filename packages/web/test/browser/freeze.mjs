import assert from "node:assert/strict";
import { test } from "node:test";
import { clean, click, context, copied, events, frame, hover, isPicking, middle, open, page, problems, start, ui, RESET } from "../harness.mjs";

const wait = (ms) => page.waitForTimeout(ms);
/** Rules for the page, which its strict policy lets only a script add. */
const css = (text) =>
  page.evaluate((text) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(text);
    document.adoptedStyleSheets.push(sheet);
  }, text);

/** Something of every kind that moves. `window.at()` tells how far each is. */
const moveThings = async () => {
  await css("@keyframes slide{to{translate:100px}} #title{animation:slide 4s linear infinite} #prose{transition:margin-left 4s linear}");
  await page.evaluate(async () => {
    const byId = (id) => document.getElementById(id);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const rect = svg.appendChild(document.createElementNS(svg.namespaceURI, "rect"));
    const move = rect.appendChild(document.createElementNS(svg.namespaceURI, "animate"));
    for (const [name, value] of Object.entries({ attributeName: "x", from: "0", to: "100", dur: "4s" })) move.setAttribute(name, value);
    document.body.append(svg);
    const script = byId("add").animate([{ opacity: 1 }, { opacity: 0.5 }], { duration: 4000 });
    const paused = byId("off").animate([{ opacity: 1 }, { opacity: 0.5 }], { duration: 4000 });
    paused.pause();
    const inner = byId("frame").contentDocument.querySelector("button").animate([{ opacity: 1 }, { opacity: 0.5 }], { duration: 4000 });
    byId("prose").getBoundingClientRect();
    byId("prose").style.marginLeft = "100px";
    window.things = { style: byId("title").getAnimations()[0], transition: byId("prose").getAnimations()[0], script, paused, inner };
    window.at = () => ({ ...Object.fromEntries(Object.entries(window.things).map(([name, animation]) => [name, animation.currentTime])), svg: svg.getCurrentTime() * 1000 });
    window.svg = svg;
  });
};
const at = () => page.evaluate(() => window.at());

test("animations, transitions and drawings stand still while picking, and go on from there", async () => {
  await moveThings();
  await wait(150);
  await start();
  const [held, place] = [await at(), await page.locator("#title").boundingBox()];
  await wait(400);
  assert.deepEqual(await at(), held);
  assert.deepEqual(await page.locator("#title").boundingBox(), place);
  for (const [name, time] of Object.entries(held)) assert.ok(name === "paused" || time > 0, name);
  const jumps = await page.evaluate(async () => {
    const before = window.at();
    dispatchEvent(new Event("blur"));
    const { ready } = await import("/veintap/veintap.js");
    (await ready).deactivate();
    const after = window.at();
    return Object.keys(before).map((name) => after[name] - before[name]);
  });
  assert.ok(jumps.every((jump) => Math.abs(jump) < 20), String(jumps));
  await wait(200);
  const later = await at();
  for (const [name, time] of Object.entries(later)) {
    const gone = time - held[name];
    if (name === "paused") assert.equal(gone, 0);
    else assert.ok(gone > 100 && gone < 390, `${name} went on by ${gone}`);
  }
  clean();
});

test("the page's own animation-play-state still works afterwards", async () => {
  await moveThings();
  await start();
  await page.keyboard.press("Escape");
  await css("#title{animation-play-state:paused}");
  await frame();
  const held = await at();
  await wait(150);
  assert.equal((await at()).style, held.style);
  assert.equal(await page.evaluate(() => window.things.style.playState), "paused");
});

test("the picker's own interface goes on moving", async () => {
  await start();
  await hover("#reset");
  const states = await page.evaluate(() => {
    const { shadowRoot } = document.querySelector("veintap-picker");
    return shadowRoot.getAnimations().map((animation) => animation.playbackRate);
  });
  assert.ok(states.length > 0 && states.every((rate) => rate === 1), String(states));
});

test("loops stop while picking and go on after it; callbacks that run once still run", async () => {
  await page.evaluate(() => {
    window.runs = { named: 0, made: 0 };
    requestAnimationFrame(function loop() {
      window.runs.named++;
      window.last = requestAnimationFrame(loop);
    });
    // As blood-web asks for the frames of an island: a new function each time.
    const again = () => requestAnimationFrame(() => (window.runs.made++, again()));
    again();
  });
  const runs = () => page.evaluate(() => ({ ...window.runs }));
  await wait(150);
  for (let i = 0; i < 3; i++) {
    await start();
    await frame();
    const held = await runs();
    await wait(150);
    assert.deepEqual(await runs(), held);
    assert.equal(await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done("ran"))))), "ran");
    await page.keyboard.press("Escape");
    const before = await runs();
    const frames = await page.evaluate(async () => {
      for (let i = 0; i < 10; i++) await new Promise((done) => requestAnimationFrame(done));
      return 10;
    });
    // Each goes on once in a frame, not twice.
    const after = await runs();
    for (const name of ["named", "made"]) assert.ok(after[name] - before[name] >= frames - 1 && after[name] - before[name] <= frames + 4, `${name}: ${after[name] - before[name]}`);
  }
  clean();
});

test("a held loop can be cancelled, by the number that it had", async () => {
  const loop = () =>
    page.evaluate(() => {
      window.runs = 0;
      requestAnimationFrame(function loop() {
        window.runs++;
        window.last = requestAnimationFrame(loop);
      });
    });
  await loop();
  await wait(150);
  await start();
  await frame();
  await page.evaluate(() => cancelAnimationFrame(window.last));
  await page.keyboard.press("Escape");
  const runs = await page.evaluate(() => window.runs);
  await wait(100);
  assert.equal(await page.evaluate(() => window.runs), runs);
  // Also right after it was let go, before its next frame.
  await loop();
  await wait(150);
  await start();
  await frame();
  const [before, after] = await page.evaluate(async () => {
    const picker = await (await import("/veintap/veintap.js")).ready;
    picker.deactivate();
    cancelAnimationFrame(window.last);
    const before = window.runs;
    await new Promise((done) => setTimeout(done, 100));
    return [before, window.runs];
  });
  assert.equal(after, before);
});

const LOOK = "#reset:hover{background:rgb(1,2,3)} #field:focus{outline:3px solid rgb(4,5,6)} #dropped{display:none} #buttons:hover #dropped:hover,#buttons.open #dropped{display:block}";
const lookOf = (id, name) => page.evaluate(([id, name]) => getComputedStyle(document.getElementById(id))[name], [id, name]);

test("hover and focus keep their look, and the page hears nothing of the pointer", async () => {
  await css(LOOK);
  await page.evaluate(() => {
    document.querySelector("#reset").style.cssText = "border-left-color: red; opacity: 0.9";
    window.heard = [];
    for (const type of "mouseenter mouseleave mouseover mouseout pointerenter pointerleave pointerover pointerout focus blur focusin focusout".split(" ")) {
      for (const el of document.querySelectorAll("#reset, #title, #field")) el.addEventListener(type, () => window.heard.push(`${type} ${el.id}`));
    }
  });
  const styles = () => page.evaluate(() => [...document.querySelectorAll("body *")].map((el) => el.getAttribute("style")));
  const before = await styles();
  await page.locator("#field").focus();
  await page.mouse.move(...(await middle("#reset")));
  await page.evaluate(() => (window.heard.length = 0));
  await start(650);
  await hover("#title");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Red");
  assert.equal(await lookOf("reset", "backgroundColor"), "rgb(1, 2, 3)");
  assert.equal(await lookOf("field", "outlineColor"), "rgb(4, 5, 6)");
  assert.equal(await page.evaluate(() => document.querySelector("#reset").matches(":hover")), false);
  assert.deepEqual(await page.evaluate(() => window.heard), []);
  await page.keyboard.press("Escape");
  await frame();
  // Then it learns where the pointer is now, and that it left the button.
  const heard = await page.evaluate(() => window.heard);
  assert.deepEqual(heard.slice(0, 4), ["pointerout reset", "pointerleave reset", "mouseout reset", "mouseleave reset"]);
  assert.ok(heard.slice(4).every((event) => event.endsWith("title")), String(heard));
  assert.deepEqual(await styles(), before);
  assert.notEqual(await lookOf("reset", "backgroundColor"), "rgb(1, 2, 3)");
  assert.equal(await page.evaluate(() => document.activeElement.id), "field");
  clean();
});

test("a style that the page writes meanwhile stays", async () => {
  await css(LOOK);
  await page.mouse.move(...(await middle("#reset")));
  await start();
  await page.evaluate(() => {
    const { style } = document.querySelector("#reset");
    style.color = "rgb(7, 8, 9)";
    style.marginTop = "3px";
  });
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => document.querySelector("#reset").getAttribute("style")), "color: rgb(7, 8, 9); margin-top: 3px;");
});

test("what only hovering shows can be picked", async () => {
  await css(LOOK);
  await page.evaluate(() => {
    const drop = document.querySelector("#buttons").appendChild(document.createElement("button"));
    drop.id = "dropped";
    drop.textContent = "Dropped";
    drop.dataset.veintap = "src/main.blood:28:1|counter.drop";
    document.querySelector("#buttons").classList.add("open");
  });
  const spot = await middle("#dropped");
  await page.mouse.move(...spot);
  await page.evaluate(() => document.querySelector("#buttons").classList.remove("open"));
  await frame();
  await start();
  await hover("#title");
  assert.equal(await page.locator("#dropped").isVisible(), true);
  await page.mouse.click(...spot);
  await copied(`[<button id="dropped">Dropped</button> in counter.drop (at src/main.blood:28:1)]\n  in counter.draw <div> (at src/main.blood:16:9)\n  in counter.page <main> (at src/main.blood:10:5)`);
  await page.mouse.move(5, 5);
  assert.equal(await page.locator("#dropped").isVisible(), false);
});

test("the wheel scrolls what is under the pointer, also in a frame, and else the page", async () => {
  await page.evaluate(() => {
    document.body.style.height = "3000px";
    document.querySelector("#frame").contentDocument.body.style.cssText = "height:900px";
  });
  await start();
  const tops = () => page.evaluate(() => [document.querySelector("#scroller").scrollTop, document.querySelector("#frame").contentWindow.scrollY, window.scrollY]);
  await hover("#scroller");
  await page.mouse.wheel(0, 10);
  await wait(100);
  assert.deepEqual(await tops(), [10, 0, 0]);
  await hover("#frame");
  await page.mouse.wheel(0, 30);
  await wait(100);
  assert.deepEqual(await tops(), [10, 30, 0]);
  await hover("#title");
  await page.mouse.wheel(0, 40);
  await wait(200);
  assert.deepEqual(await tops(), [10, 30, 40]);
});

test("with freezes=false everything goes on", async () => {
  await open(`?options=${encodeURIComponent('data-freezes="false"')}`);
  const native = await page.evaluate(() => /native code/.test(String(window.requestAnimationFrame)));
  assert.equal(native, true);
  await css(LOOK);
  await moveThings();
  await start();
  const before = await at();
  await wait(150);
  const after = await at();
  for (const name of ["style", "transition", "script", "inner", "svg"]) assert.ok(after[name] > before[name], name);
  await hover("#reset");
  assert.equal(await page.evaluate(() => document.querySelector("#reset").matches(":hover")), true);
  await click("#reset");
  await copied(RESET);
});

test("if a part can't be held, all of it is let go and picking goes on", async () => {
  await moveThings();
  await page.evaluate(() => (SVGSVGElement.prototype.pauseAnimations = () => { throw new Error("broken on purpose"); }));
  await start();
  const before = await at();
  await wait(150);
  assert.ok((await at()).style > before.style);
  await click("#reset");
  await copied(RESET);
  assert.deepEqual(problems, []);
});

test("closing the picker while the page is held lets it go", async () => {
  await moveThings();
  await start();
  const before = await at();
  await page.evaluate(async () => (await (await import("/veintap/veintap.js")).ready).close());
  await wait(150);
  assert.ok((await at()).style > before.style);
  assert.equal(await page.evaluate(() => /native code/.test(String(window.requestAnimationFrame))), true);
  await click("#reset");
  assert.ok((await events()).includes("click:reset:"));
  clean();
});

test("two thousand animations are held without a long wait", async () => {
  await css("@keyframes slide{to{translate:100px}} .many{position:absolute;width:4px;height:4px;animation:slide 2s linear infinite}");
  const longest = await page.evaluate(async () => {
    for (let i = 0; i < 2000; i++) document.body.appendChild(document.createElement("i")).className = "many";
    const picker = await (await import("/veintap/veintap.js")).ready;
    await new Promise((done) => setTimeout(done, 300));
    const times = [picker.activate, picker.deactivate].map((step) => {
      const from = performance.now();
      step();
      return performance.now() - from;
    });
    return times;
  });
  console.log(`held in ${longest[0].toFixed(1)} ms, let go in ${longest[1].toFixed(1)} ms`);
  assert.ok(Math.max(...longest) < 250, String(longest));
  assert.equal(await isPicking(), false);
  await ui("#label").waitFor({ state: "detached" });
});

test("a picker that crashes while the page is held lets it go", async () => {
  // The second program that starts is the picker; the first one is its guard, which cleans up.
  await context.addInitScript(() => {
    const real = WebAssembly.instantiateStreaming;
    let count = 0;
    WebAssembly.instantiateStreaming = async (...args) => {
      const { instance } = await real(...args);
      if (!instance.exports.page_called || ++count !== 2) return { instance };
      const page_called = (...given) => {
        if (window.isBroken) throw new WebAssembly.RuntimeError("unreachable");
        return instance.exports.page_called(...given);
      };
      return { instance: { exports: { ...instance.exports, page_called } } };
    };
  });
  await open();
  await css(LOOK);
  await page.evaluate(() => {
    window.frames_seen = 0;
    const next = () => (window.frames_seen++, requestAnimationFrame(next));
    next();
  });
  const styles = () => page.evaluate(() => [...document.querySelectorAll("body *")].map((el) => el.getAttribute("style")));
  const before = await styles();
  const sheets = await page.evaluate(() => document.adoptedStyleSheets.length);
  await hover("#reset");
  await page.waitForTimeout(200);
  await start();
  const seen = () => page.evaluate(() => window.frames_seen);
  const held = await seen();
  await page.waitForTimeout(100);
  assert.equal(await seen(), held);
  await page.evaluate(() => (window.isBroken = true));
  await page.mouse.move(5, 5);
  await page.waitForTimeout(150);
  assert.equal(await page.locator("veintap-picker").count(), 0);
  assert.equal(await page.evaluate(() => "__VEINTAP__" in window), false);
  assert.equal(await page.evaluate(() => document.adoptedStyleSheets.length), sheets);
  assert.deepEqual(await styles(), before);
  assert.ok((await seen()) > held);
  assert.ok(problems.length > 0 && problems.every((problem) => /the picker stopped/.test(problem)), String(problems));
  await events();
  await click("#reset");
  assert.ok((await events()).length > 0);
});

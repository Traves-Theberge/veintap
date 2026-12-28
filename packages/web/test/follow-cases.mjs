// What is drawn must be where the element is, in every frame. Each case moves things in its own way,
// while an element is hovered, chosen by keys, just copied, or one of several.
import assert from "node:assert/strict";
import { test } from "node:test";
import { clean, context, newContext, open, page, start } from "./harness.mjs";

const MAX_PX = 0.5;
const target = () => [document.querySelector("#one")];

/** `set` runs before the pick, `move` while the boxes are watched, `outside` beside it from the test. */
const CASES = {
  "a panel opens beside it, without a scroll or resize": {
    move: () => {
      const outer = document.querySelector("#outer");
      outer.style.transition = "margin-left 400ms";
      outer.style.marginLeft = "51.3px";
      return window.frames_(40);
    },
  },
  "script moves it after the picker's frame callback": { move: () => window.play(400, (t) => (document.querySelector("#before").style.height = `${120 + 90.7 * t}px`)) },
  "a resize observer of the page moves it": {
    move: () => {
      const before = document.querySelector("#before");
      new ResizeObserver(() => (document.querySelector("#outer").style.paddingTop = `${before.offsetWidth / 7}px`)).observe(before);
      return window.play(400, (t) => (before.style.width = `${700 - 300 * t}px`));
    },
  },
  "CSS transitions of translate, scale and rotate": {
    move: async () => {
      const one = document.querySelector("#one");
      one.style.transition = "translate 200ms, scale 200ms, rotate 200ms";
      for (const [name, value] of [["translate", "80px 33px"], ["scale", "1.7"], ["rotate", "30deg"]]) {
        one.style[name] = value;
        await window.frames_(14);
      }
    },
  },
  "a CSS animation of an ancestor": {
    move: async () => {
      document.querySelector("#holder").animate([{ transform: "none" }, { transform: "translate(90px, 40px) scale(1.3) rotate(8deg)" }], { duration: 300, iterations: 2, direction: "alternate" });
      await window.frames_(40);
    },
  },
  "the page scrolls smoothly": { move: () => (window.scrollTo({ top: 70, behavior: "smooth" }), window.frames_(45)) },
  "nested scrolling with momentum": {
    set: () => {
      const outer = document.querySelector("#outer");
      outer.style.cssText = "height:300px;overflow:auto";
      document.querySelector("#holder").style.cssText = "height:260px;overflow:auto;margin-top:30px";
      document.querySelector("#two").style.marginBottom = "600px";
    },
    move: () =>
      window.play(500, (t) => {
        const fling = 1 - (1 - t) ** 3;
        document.querySelector("#holder").scrollTop = 50 * fling;
        document.querySelector("#outer").scrollTop = 20.4 * fling;
      }),
  },
  "the mouse wheel over a nested scroller": {
    set: () => {
      document.querySelector("#holder").style.cssText = "height:200px;overflow:auto";
      document.querySelector("#two").style.marginBottom = "600px";
    },
    outside: async () => {
      for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 7);
    },
    move: () => window.frames_(45),
  },
  "a sticky element": {
    set: () => {
      document.querySelector("#outer").style.height = "900px";
      document.querySelector("#holder").style.cssText = "position:sticky;top:20px";
    },
    move: () => window.play(500, (t) => window.scrollTo(0, 260 * t)),
  },
  "the window changes size": {
    set: () => (document.querySelector("#outer").style.cssText = "margin-left:33%;width:50%"),
    outside: async () => {
      for (const width of [820, 700, 610]) await page.setViewportSize({ width, height: width - 100 });
    },
    move: () => window.frames_(45),
  },
  "browser zoom": {
    outside: async () => {
      const client = await context.newCDPSession(page);
      for (const zoom of [1.1, 1.25, 1.5]) {
        await client.send("Emulation.setDeviceMetricsOverride", { width: Math.round(900 / zoom), height: Math.round(700 / zoom), deviceScaleFactor: zoom, mobile: false });
      }
    },
    move: () => window.frames_(45),
  },
  "pinch zoom": {
    outside: async () => {
      const client = await context.newCDPSession(page);
      for (const pageScaleFactor of [1.3, 1.9]) await client.send("Emulation.setPageScaleFactor", { pageScaleFactor });
    },
    move: async () => {
      await window.frames_(20);
      await window.play(200, (t) => window.scrollTo(0, 60 * t));
    },
  },
  "ancestors with transform, zoom, filter and contain": {
    set: () => {
      document.querySelector("#page").style.cssText = "transform:translate(13.7px,9.1px) scale(1.1);transform-origin:0 0";
      document.querySelector("#outer").style.cssText += ";zoom:1.25;filter:blur(0)";
      document.querySelector("#holder").style.contain = "layout paint";
    },
    move: () => window.play(300, (t) => (document.querySelector("#outer").style.zoom = 1.25 - 0.2 * t)),
  },
  "a page zoomed and transformed at its root": {
    set: () => (document.documentElement.style.cssText = "zoom:1.2;filter:contrast(1);transform:translate(7px,5px)"),
    move: () => window.play(300, (t) => (document.querySelector("#before").style.height = `${120 + 40 * t}px`)),
  },
  "a body with margin, border and offset": {
    set: () => (document.body.style.cssText = "margin:17.3px 0 0 23.9px;border:3px solid;position:relative;left:11.2px;top:-4.6px"),
    move: () => window.play(300, (t) => (document.body.style.left = `${11.2 + 30 * t}px`)),
  },
  "in a same-origin frame that is scaled, bordered and scrolled": {
    set: async () => {
      const frame = document.createElement("iframe");
      Object.assign(frame.dataset, { inset: "11", scale: "1.2" });
      frame.style.cssText = "border:4px solid;padding:7px;width:300.5px;height:200px;transform:scale(1.2);transform-origin:0 0;margin-bottom:60px";
      const loaded = new Promise((done) => (frame.onload = done));
      frame.src = "/inner.html";
      document.querySelector("#holder").prepend(frame);
      await loaded;
      document.querySelector("#one").remove();
      frame.contentDocument.body.style.height = "900px";
    },
    find: () => [document.querySelector("iframe").contentDocument.querySelector("#one")],
    move: async () => {
      const frame = document.querySelector("iframe");
      await window.play(300, (t) => (frame.style.marginLeft = `${60.7 * t}px`));
      await window.play(300, (t) => frame.contentWindow.scrollTo(0, 25 * t));
    },
  },
  "in a shadow root": {
    set: () => {
      const root = document.querySelector("#holder").attachShadow({ mode: "open" });
      root.append(document.querySelector("#one"), document.createElement("slot"));
    },
    find: () => [document.querySelector("#holder").shadowRoot.querySelector("#one")],
    move: () => window.play(300, (t) => (document.querySelector("#before").style.height = `${120 + 70 * t}px`)),
  },
  "right to left": {
    set: () => {
      document.documentElement.dir = "rtl";
      document.querySelector("#outer").style.marginRight = "150.2px";
    },
    move: () => window.play(300, (t) => (document.querySelector("#outer").style.width = `${420 - 120.7 * t}px`)),
  },
  "text that wraps over more and more lines": {
    set: () => {
      const one = document.querySelector("#one");
      one.innerHTML = "<span>Words that fill several lines when there is little room</span>";
      one.style.width = "auto";
      one.style.fontSize = "20px";
    },
    find: () => [document.querySelector("#one span")],
    move: () => window.play(400, (t) => (document.querySelector("#outer").style.width = `${420 - 230 * t}px`)),
  },
  "a font that loads late": {
    move: async () => {
      document.querySelector("#one").style.fontFamily = "Late, monospace";
      await window.frames_(3);
      await document.fonts.ready;
      await window.frames_(10);
    },
  },
  "borders and rounded corners": {
    set: () => (document.querySelector("#one").style.cssText = "border:5.5px solid;border-radius:14px;padding:3px"),
    move: () => window.play(300, (t) => (document.querySelector("#one").style.borderWidth = `${5.5 + 9 * t}px`)),
  },
  "partly outside the window": {
    // Too little of it is left to cover with a drag.
    isCut: true,
    set: () => (document.querySelector("#outer").style.marginLeft = "-30.4px"),
    move: () => window.play(300, (t) => (document.querySelector("#outer").style.marginLeft = `${-30.4 - 50 * t}px`)),
  },
  "it is replaced by its island": {
    move: async () => {
      const holder = document.querySelector("#holder");
      for (let i = 0; i < 4; i++) {
        await window.frames_(5);
        const next = holder.cloneNode(true);
        next.style.marginLeft = `${i * 13.3}px`;
        document.querySelector("#holder").replaceWith(next);
      }
      await window.frames_(5);
    },
  },
};
for (const deviceScaleFactor of [1.25, 1.5, 2, 3]) {
  CASES[`${deviceScaleFactor} device pixels to a CSS pixel`] = { ...CASES["a CSS animation of an ancestor"], context: { deviceScaleFactor } };
}

const spot = async (find) => {
  const [x, y] = await page.evaluate((find) => {
    const el = new Function(`return (${find})()`)()[0];
    const r = el.getClientRects()[0];
    let [x, y] = [r.left + Math.min(r.width, 60) / 2, r.top + r.height / 2];
    const frame = el.ownerDocument.defaultView.frameElement;
    if (frame) {
      const f = frame.getBoundingClientRect();
      [x, y] = [f.left + (11 + x) * 1.2, f.top + (11 + y) * 1.2];
    }
    return [Math.max(x, 4), y];
  }, find);
  return [x, y];
};

/** How an element comes to have a box. Returns the elements that must have one. */
const WAYS = {
  hovered: async (find) => {
    await page.mouse.move(...(await spot(find)));
    return null;
  },
  "chosen by keys": async (find) => {
    await page.mouse.move(...(await spot(find)));
    await page.waitForTimeout(40);
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowDown");
    return find;
  },
  copied: async (find) => {
    await page.mouse.click(...(await spot(find)));
    return find;
  },
  "commented on": async (find) => {
    await page.mouse.move(...(await spot(find)));
    await page.waitForTimeout(40);
    await page.keyboard.press("Enter");
    return find;
  },
  "in the menu": async (find) => {
    await page.mouse.click(...(await spot(find)), { button: "right" });
    return find;
  },
  dragged: async () => {
    const both = "() => [...document.querySelectorAll('#one, #two')]";
    const [left, top, right, bottom] = await page.evaluate(() => {
      const boxes = [...document.querySelectorAll("#one, #two")].map((el) => el.getBoundingClientRect());
      const most = (pick, side) => pick(...boxes.map((box) => box[side]));
      return [most(Math.min, "left") - 6, most(Math.min, "top") - 5, most(Math.max, "right") + 6, most(Math.max, "bottom") + 5];
    });
    await page.mouse.move(Math.max(left, 1), top);
    await page.mouse.down();
    await page.mouse.move(right, bottom, { steps: 3 });
    await page.mouse.up();
    return both;
  },
  "one of two": async (find) => {
    await page.keyboard.down("Shift");
    await page.mouse.click(...(await spot(find)));
    await page.mouse.click(...(await spot(String(() => [document.querySelector("#two")]))));
    return `() => [...(${find})(), document.querySelector("#two")]`;
  },
};

/** The evaluated page functions must not need `eval`, which the page's CSP refuses; the test's own world may. */
export const runCases = (part, parts) => {
  Object.entries(CASES).forEach(([name, one], index) => {
    if (index % parts !== part) return;
    test(`follows: ${name}`, async (t) => {
      const worst = { box: 0, label: 0, arrow: 0 };
      for (const [way, pick] of Object.entries(WAYS)) {
        if (way === "dragged" && (one.find || one.isCut)) continue;
        await newContext({ ...one.context, bypassCSP: true });
        await open("follow");
        if (one.set) await page.evaluate(one.set);
        await start();
        const at = await spot(way === "one of two" ? "() => [document.querySelector('#two')]" : String(one.find ?? target));
        const find = await pick(String(one.find ?? target));
        // The menu opens in 220 ms.
        await page.waitForTimeout(260);
        await page.evaluate(([find, at]) => (window.stop = window.watch(find && new Function(`return (${find})()`), at)), [find, at]);
        const [seen] = await Promise.all([
          page.evaluate(async (move) => {
            await window.frames_(3);
            await new Function(`return (${move})()`)();
            await window.frames_(3);
            return window.stop();
          }, String(one.move)),
          one.outside?.(),
        ]);
        clean();
        assert.ok(seen.frames > 10, `${way}: ${seen.frames} frames`);
        for (const part of ["box", "label", "arrow"]) worst[part] = Math.max(worst[part], seen[part]);
        assert.ok(seen.box <= MAX_PX, `${way}: the box is ${seen.box} px off; ${seen.worst}`);
        assert.ok(seen.label <= MAX_PX && seen.arrow <= MAX_PX, `${way}: label ${seen.label} px and arrow ${seen.arrow} px off`);
      }
      t.diagnostic(`${name}: box ${worst.box.toFixed(3)} px, label ${worst.label.toFixed(3)} px, arrow ${worst.arrow.toFixed(3)} px`);
    });
  });
};

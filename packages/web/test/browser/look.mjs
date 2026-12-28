import assert from "node:assert/strict";
import { test } from "node:test";
import { click, hover, newContext, open, page, settled, shown, start, ui } from "../harness.mjs";

/** Stops every animation at one moment. */
const freeze = (selector, ms) =>
  ui(selector).evaluate((el, ms) => {
    for (const animation of el.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = ms;
    }
  }, ms);

/** The least contrast between a text and what is really painted behind it, for every text in `selector`. */
const contrasts = async (selector) => {
  const texts = await ui(selector).evaluate((panel) =>
    [...panel.querySelectorAll("*")]
      .filter((el) => el.localName === "textarea" || [...el.childNodes].some((node) => node.nodeType === 3 && node.data.trim()))
      .filter((el) => !el.matches(":disabled") && el.checkVisibility() && !el.closest(".shimmer"))
      .map((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const box = el.localName === "textarea" ? el.getBoundingClientRect() : range.getBoundingClientRect();
        const colour = el.localName === "textarea" && !el.value ? getComputedStyle(el, "::placeholder").color : getComputedStyle(el).color;
        return { text: el.textContent || el.value || el.placeholder, colour, box: [box.x, box.y, box.width, box.height].map(Math.round) };
      }),
  );
  await page.evaluate(() => {
    const root = document.querySelector("veintap-picker").shadowRoot;
    window.blank = new CSSStyleSheet();
    window.blank.replaceSync("*,::placeholder{color:transparent!important;caret-color:transparent!important;transition:none!important}");
    root.adoptedStyleSheets.push(window.blank);
  });
  const picture = (await page.screenshot({ scale: "css" })).toString("base64");
  await page.evaluate(() => {
    const root = document.querySelector("veintap-picker").shadowRoot;
    root.adoptedStyleSheets = root.adoptedStyleSheets.filter((sheet) => sheet !== window.blank);
  });
  return page.evaluate(
    async ([picture, texts]) => {
      const bytes = Uint8Array.from(atob(picture), (c) => c.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
      const brush = new OffscreenCanvas(image.width, image.height).getContext("2d", { willReadFrequently: true });
      brush.drawImage(image, 0, 0);
      const channel = (c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
      const light = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
      return texts.map(({ text, colour, box }) => {
        const front = light(colour.match(/[\d.]+/g).map(Number));
        const { data } = brush.getImageData(...box);
        let least = 99;
        for (let i = 0; i < data.length; i += 4) {
          const back = light(data.subarray(i, i + 3));
          least = Math.min(least, (Math.max(front, back) + 0.05) / (Math.min(front, back) + 0.05));
        }
        return [text, least];
      });
    },
    [picture, texts],
  );
};
const least = {};
const isClear = async (state, selector) => {
  const list = await contrasts(selector);
  assert.ok(list.length, state);
  for (const [text, contrast] of list) {
    assert.ok(contrast >= 4.5, `${state}: "${text}" has only ${contrast.toFixed(2)}`);
    least[state] = Math.min(least[state] ?? 99, Number(contrast.toFixed(2)));
  }
};

for (const theme of ["light", "red"]) {
  test(`every text has a contrast of at least 4.5 on a ${theme} page`, { timeout: 60000 }, async (t) => {
    await page.evaluate((name) => (document.documentElement.className = name), theme);
    await shown();
    await start();
    await hover("#reset");
    await settled();
    await isClear("label", "#label .panel");
    await page.keyboard.press("Enter");
    // The label grows into the comment box in 260 ms.
    await settled();
    await isClear("comment, empty", "#label .panel");
    await page.keyboard.type("Make it round");
    await isClear("comment", "#label .panel");
    await click("#title");
    await settled();
    await isClear("discard", "#label .panel");
    await page.keyboard.press("Enter");
    await start();
    await click("#add", { button: "right" });
    await settled();
    await isClear("menu", "#menu .panel");
    for (const row of [1, 2, 3]) {
      await page.keyboard.press("ArrowDown");
      await settled();
      await isClear(`menu, row ${row}`, "#menu .panel");
    }
    await page.keyboard.press("Home");
    await page.keyboard.press("Enter");
    await ui(".done").hover();
    for (const ms of [150, 250, 350, 450, 600, 1500]) {
      await freeze("#label", ms);
      await isClear("copied, while it fills", "#label .panel");
    }
    await page.mouse.move(5, 5);
    await ui("#toggle").click({ button: "right" });
    await ui("#choice-1").hover();
    await settled();
    await isClear("toolbar menu", "#barmenu .panel");
    t.diagnostic(JSON.stringify(least));
  });
}

test("while a panel stretches, its text stays inside it", async () => {
  await shown();
  await start();
  const check = async (panel, ms) => {
    await freeze(panel, ms);
    const { box, texts } = await ui(`${panel} .panel`).evaluate((el) => ({
      box: el.querySelector(".skin").getBoundingClientRect().right,
      texts: [...el.children]
        .filter((child) => child.matches(".state,.ask,.line,.list") && child.checkVisibility())
        .map((child) => child.getBoundingClientRect().right - (Number.parseFloat(getComputedStyle(child).clipPath.split(" ")[1]) || 0)),
    }));
    assert.ok(texts.length, panel);
    for (const right of texts) assert.ok(right <= box + 0.5, `${panel} at ${ms} ms: ${right} is outside ${box}`);
    return box;
  };
  await hover("#prose");
  await settled();
  await hover("#reset");
  const from = await check("#label", 0);
  for (const ms of [40, 90, 150]) await check("#label", ms);
  assert.ok((await check("#label", 259)) > from + 5, "the label grew");
  await click("#reset", { button: "right" });
  for (const ms of [0, 40, 90, 150]) await check("#menu", ms);
});

test("the toolbar stays solid while picking, and its drip stays in the window", async () => {
  await shown();
  assert.equal(await ui(".drip").isVisible(), false);
  await start();
  await hover("#reset");
  await settled();
  await page.waitForTimeout(400);
  assert.equal(await ui("#bar").evaluate((el) => getComputedStyle(el).opacity), "1");
  const { height } = page.viewportSize();
  const lengths = new Set();
  for (let ms = 0; ms <= 4700; ms += 470) {
    await freeze(".drip", ms);
    const box = await ui(".drip .drop").last().boundingBox();
    assert.ok(box.y + box.height <= height, `${ms} ms: ${box.y + box.height}`);
    lengths.add(Math.round(box.height * 4));
  }
  assert.ok(lengths.size > 4, "the drop changes its shape");
  await page.keyboard.press("Escape");
  await settled();
  assert.equal(await ui(".drip").isVisible(), false);
});

test("with reduced motion nothing moves, and what would have moved is complete", async () => {
  await newContext({ reducedMotion: "reduce" });
  await open();
  await shown();
  await start();
  await hover("#reset");
  const running = () => page.evaluate(() => document.querySelector("veintap-picker").shadowRoot.getAnimations().filter((one) => one.playState === "running").length);
  assert.equal(await running(), 0);
  assert.equal(await ui(".drip").isVisible(), true);
  await click("#reset");
  await ui(".pool").waitFor();
  assert.equal(await running(), 0);
  const [pool, blood] = await Promise.all([ui(".pool").boundingBox(), ui(".pool .front").boundingBox()]);
  // Its lowest trough is 5.6 px under its highest crest.
  assert.ok(blood.y + 5.6 <= pool.y && blood.y + blood.height >= pool.y + pool.height, "the label is full");
});

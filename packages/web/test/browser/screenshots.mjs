// Pictures of every state, each on a light, a dark and a red page. Runs only with SHOTS=folder.
import { test } from "node:test";
import { click, dragBar, hover, newContext, open, page, settled, shown, start, ui } from "../harness.mjs";

const SIZES = { wide: { width: 1280, height: 860 }, phone: { width: 390, height: 760 } };

for (const [size, viewport] of Object.entries(SIZES)) {
  for (const [scale, theme] of [1, 2].flatMap((scale) => ["light", "dark", "red", "photo"].map((theme) => [scale, theme]))) {
    test(`screenshots: ${size}, ${theme}, ${scale}x`, { timeout: 90000 }, async () => {
      await newContext({ viewport, deviceScaleFactor: scale });
      await open();
      await page.evaluate((name) => (document.documentElement.className = name), theme);
      /** Cuts out the parts that match and their surroundings. */
      const shot = async (name, ...selectors) => {
        const boxes = await Promise.all(selectors.map((selector) => (selector.startsWith("!") ? page.locator(selector.slice(1)) : ui(selector)).first().boundingBox()));
        const x = Math.max(0, Math.min(...boxes.map((box) => box.x)) - 24);
        const y = Math.max(0, Math.min(...boxes.map((box) => box.y)) - 24);
        const right = Math.min(viewport.width, Math.max(...boxes.map((box) => box.x + box.width)) + 24);
        const bottom = Math.min(viewport.height, Math.max(...boxes.map((box) => box.y + box.height)) + 24);
        await page.screenshot({ path: `${process.env.SHOTS}/${size}-${theme}-${scale}x-${name}.png`, clip: { x, y, width: right - x, height: bottom - y } });
      };
      await shown();
      await settled();
      await shot("bar-rest", "#bar");
      await ui("#toggle").hover();
      await shot("bar-hover", "#bar");
      await page.mouse.down();
      await page.waitForTimeout(90);
      await shot("bar-press", "#bar");
      await page.mouse.up();
      await page.keyboard.press("Escape");
      await ui("#fold").focus();
      await page.keyboard.press("Shift+Tab");
      await shot("bar-focus", "#bar");
      await page.evaluate(() => document.activeElement.blur());
      await start();
      await hover("#reset");
      await settled();
      await shot("label", "#label", "!#reset");
      // Every animation stops at one moment, so that each picture is of the same shape every time.
      const freeze = (selector, ms) =>
        ui(selector).evaluate((el, ms) => {
          for (const animation of el.getAnimations({ subtree: true })) {
            animation.pause();
            animation.currentTime = ms;
          }
        }, ms);
      await page.waitForTimeout(800);
      for (const ms of [0, 1200, 2100, 3100, 3570, 3950]) {
        await freeze(".drip", ms);
        await shot(`drip-${ms}`, "#bar");
      }
      await page.screenshot({ path: `${process.env.SHOTS}/${size}-${theme}-${scale}x-page.png` });
      await page.keyboard.press("Enter");
      await shot("comment-empty", "#label", "!#reset");
      await page.keyboard.type("Make it round");
      await settled();
      await shot("comment", "#label", "!#reset");
      await page.keyboard.type(" and wider than the other two, so that a thumb can hit it");
      await settled();
      await shot("comment-long", "#label", "!#reset");
      await click("#title");
      await settled();
      await shot("discard", "#label", "!#reset");
      await page.keyboard.press("Enter");
      await start();
      await page.keyboard.down("Shift");
      await click("#add");
      await click("#title");
      await shot("several", "#label", "!#title", "!#add");
      await page.keyboard.press("Escape");
      await page.keyboard.up("Shift");
      await start();
      await click("#add", { button: "right" });
      await settled();
      await shot("menu", "#menu", "!#add");
      await page.keyboard.press("ArrowDown");
      await settled();
      await shot("menu-row", "#menu", "!#add");
      await page.keyboard.press("Enter");
      await ui(".pool").waitFor();
      await ui(".done").hover();
      for (const ms of [100, 250, 450, 700, 1500]) {
        await freeze("#label", ms);
        await shot(`copied-${ms}`, "#label", "!#add");
      }
      await page.mouse.move(5, 5);
      await ui("#label").waitFor({ state: "detached" });
      await ui("#toggle").click({ button: "right" });
      await ui("#choice-1").hover();
      await settled();
      await shot("bar-menu", "#barmenu", "#bar");
      await page.keyboard.press("Escape");
      await page.evaluate(() => {
        window.real = document.execCommand.bind(document);
        document.execCommand = () => false;
        navigator.clipboard.writeText = () => new Promise((_, reject) => (window.refuse = reject));
      });
      await start();
      await click("#reset");
      await ui(".loader").waitFor();
      await page.waitForTimeout(250);
      await shot("copying", "#label", "!#reset");
      await page.evaluate(() => window.refuse(new Error("refused")));
      await ui("#retry").waitFor();
      await settled();
      await shot("error", "#label", "!#reset");
      await page.evaluate(() => (document.execCommand = window.real));
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await dragBar(viewport.width - 10, 350);
      await start();
      await settled();
      await page.waitForTimeout(1500);
      await shot("bar-right", "#bar");
      await ui("#fold").click();
      await page.mouse.move(100, 500);
      await settled();
      await shot("bar-folded", "#bar");
    });
  }
}

// Opens a sample in Chrome, and reads what its last frame shows and what Veintap points out.
import { readFileSync } from "node:fs";

export const EDGE_PX = 0.5;
// With NO_GPU the pages draw on a Canvas 2D, for a computer without a graphics card.
const hasNoGpu = Boolean(process.env.NO_GPU);
export const CHROME_ARGS = [hasNoGpu ? "--disable-gpu" : "--enable-unsafe-webgpu"];
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

export const middle = (part) => [part.x + (part.kind === "text" && !part.align ? Math.min(part.w / 2, 0.25 * part.size * part.text.length) : part.w / 2), part.y + part.h / 2];

// TOTEMui paints each letter by itself. Neighbours on one line are one word here.
const joinLetters = (runs) => {
  const words = [], letters = [];
  for (const run of runs) ([...run.text].length === 1 ? letters : words).push(run);
  letters.sort((a, b) => a.x - b.x);
  const joined = [];
  for (const letter of letters) {
    const last = joined.findLast((word) => word.overlay === letter.overlay && word.size === letter.size && Math.abs(word.y - letter.y) < 0.3 && letter.x - word.from > 2 && letter.x - word.from < 1.6 * letter.size);
    if (last) { last.text += (letter.x - last.from > letter.size ? " " : "") + letter.text; last.w = letter.x + letter.w - last.x; last.from = letter.x; }
    else joined.push({ ...letter, from: letter.x });
  }
  return [...words, ...joined];
};

// Without a scale, the page has the one that the browser was started with.
export const openSample = async (browser, name, scale = 1, base = "http://127.0.0.1:8800/") => {
  const context = await browser.newContext({ ...(scale ? { viewport: { width: 720, height: 760 }, deviceScaleFactor: scale } : { viewport: null }), permissions: ["clipboard-read", "clipboard-write"] });
  // The computer has one clipboard, so each page keeps its own last copy.
  await context.addInitScript(() => {
    navigator.clipboard.writeText = async (text) => { window.copied = text; };
    window.readFrame = () => {
      const frame = window.veintapFrame, view = (bytes) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      // Texts for screen readers are there too, painted with no colour.
      const isSeen = ({ ink }) => { const [, alpha] = /^(?:rgba|color)\(.*[,/]\s*([\d.e-]+)\s*\)$/.exec(String(ink)) ?? []; return alpha === undefined || Number(alpha) > 0.02; };
      const runs = frame.runs.filter(isSeen).map(({ text, x, y, w, h, size, align, bounds, overlay }) => ({ kind: "text", text, x, y, w, h, size, align, bounds, overlay }));
      const icons = [], quads = [], data = frame.iconCount ? view(frame.icons) : null, boxes = frame.count ? view(frame.quads) : null;
      for (let i = 0; i < frame.iconCount; i += 1) {
        const [x, y, w, h] = [0, 4, 8, 12].map((offset) => data.getFloat32(48 * i + offset, true)), start = data.getUint32(48 * i + 32, true);
        icons.push({ kind: "icon", text: new TextDecoder().decode(frame.text.slice(start, start + data.getUint32(48 * i + 36, true))), x, y, w, h, overlay: (data.getUint8(48 * i + 42) & 128) > 0 });
      }
      for (let i = 0; i < frame.count; i += 1) {
        const [x, y, w, h] = [0, 4, 8, 12].map((offset) => boxes.getFloat32(80 * i + offset, true));
        if (boxes.getUint16(80 * i + 62, true) || boxes.getUint16(80 * i + 54, true)) quads.push({ kind: "shape", text: "", x, y, w, h, overlay: (boxes.getUint32(80 * i + 36, true) & 4) > 0 });
      }
      return { runs, icons, quads, triangles: frame.triCount, strokes: frame.strokeCount, controls: frame.controls.map(({ rect, label, role, flags }) => ({ rect, label, role, flags })) };
    };
    window.readTarget = () => {
      const { exports, handle } = window.veintapHost, room = 2048, at = exports.blood_alloc(room, 16) >>> 0;
      const length = exports.read_target(handle, at, room), text = new TextDecoder().decode(new Uint8Array(exports.memory.buffer, at, length));
      exports.blood_free(at, room);
      if (!length) return null;
      const [x, y, w, h, component, tag, source, isKnown] = text.split("\t");
      return { x: +x, y: +y, w: +w, h: +h, component, tag, source, isKnown: isKnown === "true" };
    };
  });
  if (hasNoGpu) await context.addInitScript(() => { Object.defineProperty(Navigator.prototype, "gpu", { value: undefined }); });
  const page = await context.newPage(), errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto(`${base}${name}/`);
  await page.waitForFunction(() => window.veintapHost && window.veintapFrame?.runs.length > 5, null, { timeout: 20000 });
  // The wheel moves the page too once the sample is at its end, and then the pointer would miss.
  await page.addStyleTag({ content: "html{overflow:hidden}" });
  await sleep(300);
  const box = await page.evaluate(() => { const { x, y, width, height } = document.querySelector("#surface").getBoundingClientRect(); return { x, y, w: width, h: height }; });
  const frame = async () => { const { runs, ...rest } = await page.evaluate(() => window.readFrame()); return { runs: joinLetters(runs), ...rest }; };
  const target = () => page.evaluate(() => window.readTarget());
  // Finds the text, points at it and reads what is picked in one go, so that a moving text can't get away.
  const pointAtText = async ({ text, x, y }) => {
    const hit = await page.evaluate(([wanted, nearX, nearY]) => {
      const middleOf = (run) => [run.x + (run.align ? run.w / 2 : Math.min(run.w / 2, 0.25 * run.size * run.text.length)), run.y + run.h / 2];
      const find = () => window.readFrame().runs.filter((run) => run.text === wanted && Math.abs(run.y - nearY) < 40).sort((a, b) => Math.abs(a.x - nearX) - Math.abs(b.x - nearX))[0];
      const surface = document.querySelector("#surface"), box = surface.getBoundingClientRect();
      for (let turn = 0; turn < 5; turn += 1) {
        const run = find(); if (!run) return null;
        const [px, py] = middleOf(run);
        surface.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: box.x + px, clientY: box.y + py, pointerId: 1, isPrimary: true, pointerType: "mouse" }));
        const after = find();
        if (after && px >= after.x && px <= after.x + after.w && py >= after.y && py <= after.y + after.h) return { run: after, frame: window.readFrame(), target: window.readTarget() };
      }
      return null;
    }, [text, x, y]);
    return hit && { ...hit, frame: { ...hit.frame, runs: joinLetters(hit.frame.runs) } };
  };
  const move = async (x, y) => { await page.mouse.move(box.x + x, box.y + y); };
  const point = async (x, y) => { await move(x, y); await sleep(12); return target(); };
  // In a text field the shortcut must be held longer. The chord's own events must all arrive first.
  const start = async () => {
    await move(320, 300); await page.keyboard.down("Control"); await page.keyboard.down("c");
    for (let i = 0; i < 60 && !(await target()); i += 1) await sleep(50);
    await page.keyboard.up("c"); await page.keyboard.up("Control"); await sleep(60);
  };
  const stop = async () => { await page.keyboard.press("Escape"); await sleep(200); };
  const wheel = async (amount) => { await move(8, 300); await page.mouse.wheel(0, amount); await sleep(500); };
  const top = async () => { for (let i = 0; i < 12; i += 1) await page.mouse.wheel(0, -2000); await wheel(-4000); };
  // Scrolls until `text` is well inside the page, and answers with its box.
  const reveal = async (text, nth = 0) => {
    await top();
    for (let i = 0; i < 40; i += 1) {
      const found = (await frame()).runs.filter((run) => run.text === text)[nth];
      if (found && found.y > 10 && found.y + found.h < 560) return found;
      await wheel(240);
    }
    throw Error(`"${text}" isn't on the page`);
  };
  const click = async (text, nth) => { const run = await reveal(text, nth); await page.mouse.click(box.x + run.x + Math.min(run.w / 2, 60), box.y + run.y + run.h / 2); await sleep(500); };
  // A left-aligned text can be much shorter than its box.
  const pickText = async (text, nth) => { const run = await reveal(text, nth), [x, y] = middle(run); return pickAt(x, y); };
  const pickAt = async (x, y) => {
    await page.evaluate(() => { window.copied = ""; }); await start(); await move(x, y); await sleep(60);
    await page.mouse.click(box.x + x, box.y + y); await sleep(150);
    return page.evaluate(() => window.copied);
  };
  const close = () => context.close();
  return { page, box, errors, frame, target, pointAtText, move, point, start, stop, wheel, top, reveal, click, pickAt, pickText, close };
};

export const readLines = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8").split(/\r?\n/);

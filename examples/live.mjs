// Uses Veintap in the samples as a person would, in real Chrome, with `veintap serve dist/examples --port 8800` running:
// PLAYWRIGHT=/path/to/playwright-core node examples/live.mjs [names, or all] [--base url/] [--shots folder]
// The ten marks are for what a copy holds: 1 the kind of part, 2 its text, 3 its key, name and role, 4 its state,
// 5 the component, 6 file, line and column, 7 what is around it, 8 the item of a list, 9 a path when the source
// is not certain, 10 no wrong source. sweep.mjs gives the tenth.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { CHECKS } from "./checks.mjs";
import { CHROME_ARGS, EDGE_PX, middle, openSample, readLines, sleep } from "./page.mjs";

const NOTICE_MS = 1900, SEEN_CHANGE = 24, SCALES = [1, 1.25, 1.5, 2], EMULATED = [1, 1.5, 2], FIELD_BELOW_PX = 30, CLOCK_MS = 1600, FIELD_ROLE = 8, NEAR_PX = 5;
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright-core");
const args = process.argv.slice(2);
const option = (flag) => { const at = args.indexOf(flag); return at < 0 ? undefined : args.splice(at, 2)[1]; };
const base = option("--base"), shots = option("--shots");
const names = args.length ? args : Object.keys(CHECKS);
const launch = (...more) => chromium.launch({ channel: "chrome", args: [...CHROME_ARGS, ...more] });
const browser = await launch();

const drive = async (name) => {
  const look = CHECKS[name], failed = [], limits = [], marks = {}, edges = {};
  let total = 0;
  const check = (what, isRight, seen = "", row) => {
    total += 1;
    const limit = isRight ? undefined : look.limits?.[what];
    if (limit) { total -= 1; limits.push(`${what}: ${limit}`); console.log("known", `${name}: ${what}: ${limit}`); (marks[row] ??= []).push(false); return; }
    if (!isRight) failed.push(what);
    if (row) (marks[row] ??= []).push(Boolean(isRight));
    console.log(isRight ? "ok  " : "FAIL", `${name}: ${what}`, isRight ? "" : `\n       ${seen || "nothing was copied"}`);
  };
  const own = readLines(`examples/${name}/app.blood`), files = [[`examples/${name}/app.blood`, own]];
  if (!own.some((line) => line.startsWith("struct Model"))) files.push(["examples/shared.blood", readLines("examples/shared.blood")]);
  // The app's own file goes first: it leaves out the shared sections that it draws itself.
  const linesWith = (snippet) => files.map(([file, lines]) => lines.flatMap((line, index) => (line.includes(snippet) ? [[file, index + 1]] : []))).find((found) => found.length) ?? [];
  const leadsTo = (copy, snippet) => {
    const [, file, row] = copy.split("\n")[0].match(/\(at ([^:]+):(\d+):\d+\)/) ?? [];
    return linesWith(snippet).some(([wanted, line]) => wanted === file && Number(row) <= line && Number(row) >= line - 3);
  };
  const part = async (what, work, scale = 1) => {
    // Playwright's own scale blurs canvases at uneven values, so there Chrome itself is started with it.
    const isEmulated = EMULATED.includes(scale), chrome = isEmulated ? browser : await launch(`--force-device-scale-factor=${scale}`, "--window-size=800,980");
    const open = () => openSample(chrome, name, isEmulated ? scale : 0, base);
    // A busy computer can be too slow for the first try.
    const sample = await open().catch(() => open()).catch((error) => { check(`${what}: the page opens`, false, String(error).slice(0, 300)); return null; });
    if (!sample) { if (!isEmulated) await chrome.close(); return; }
    try { await work(sample); } catch (error) { check(`${what} ran to its end`, false, String(error).slice(0, 400)); }
    for (const error of new Set(sample.errors)) check(`${what}: no page error`, false, error);
    await sample.close();
    if (!isEmulated) await chrome.close();
  };
  const spot = async (sample, text) => { const [x, y] = middle(await sample.reveal(text)); return [x, y]; };
  const at = (sample, [x, y]) => [sample.box.x + x, sample.box.y + y];
  const copied = async (sample) => { await sleep(250); return sample.page.evaluate(() => window.copied ?? ""); };
  const clear = (sample) => sample.page.evaluate(() => { window.copied = ""; });
  const shot = async (sample, what) => { if (shots) await sample.page.screenshot({ path: `${shots}/${name}-live-${what}.png` }); };
  // What a click could change: the counter, and each control with its state.
  const state = async (sample) => { const { runs, controls } = await sample.frame(); return JSON.stringify([runs.filter((run) => look.count.test(run.text)).map((run) => run.text), controls.map(({ label, flags }) => [label, flags])]); };

  const copies = part("copies", async (sample) => {
    const pick = async (text) => { const copy = await sample.pickText(text); await sleep(NOTICE_MS); return copy; };
    const names = (copy, text) => copy.split("\n")[0].includes(`"${text}"`);
    const button = await pick(look.button);
    check("a button gives its kind", /^\[<[\w.]*(button|action)/i.test(button) || (look.isTouchTaller && /^\[<[^>]*> inside <[\w.]*button "/.test(button)) || /role="button"/.test(button), button, 1);
    check("a button gives its text", names(button, look.button), button, 2);
    check("a button gives its line", leadsTo(button, `"${look.button}"`), button, 6);
    check("a button gives its role or key", /(role|key)="/.test(button) || (look.isTouchTaller && /^\[<[^>]*> inside <[\w.]*button "\w+">/.test(button)), button, 3);
    check("a button gives the calls around it", button.split("\n").filter((line) => /^ +in \S+ .*\(at /.test(line)).length >= 2, button, 7);
    const disabled = await pick(look.disabled);
    check("a disabled button says so", /\sdisabled[ >]/.test(disabled.split("\n")[0]), disabled, 4);
    const checked = await pick(look.checked);
    check("a checkbox says whether it's checked", /\s(un)?checked[ >]|\s(on|off)[ >]/.test(checked.split("\n")[0]), checked, 4);
    const tab = look.tab && (await pick(look.tab));
    if (look.tab) check("a tab says that it's selected", /\sselected[ >]/.test(tab.split("\n")[0]), tab, 4);
    const inside = look.inComponent && (await pick(look.inComponent));
    if (look.inComponent) check("a text in a component is picked alone, with its component", names(inside, look.inComponent) && /inside <|<[\w]+\.[\w.]+ /.test(inside.split("\n")[0]), inside, 5);
    const innermost = await pick(look.innermost);
    check("the innermost text is picked, with the cards around it", names(innermost, look.innermost) && leadsTo(innermost, `"${look.innermost}"`) && innermost.split("\n").length > 2, innermost, 7);
    const cell = await pick(look.cell);
    check("a table cell gives its text", names(cell, look.cell), cell, 2);
    check("a table cell gives its line", leadsTo(cell, look.cellAt), cell, 6);
    check("a table cell gives its row", look.cellRow.test(cell), cell, 8);
    const number = await pick(look.number);
    check("a number is picked alone", names(number, look.number) && leadsTo(number, look.numberAt), number, 2);
    await sample.reveal(look.listTitle);
    for (let i = 0; i < 6 && ((await sample.frame()).runs.find((run) => run.text === look.listTitle && run.size > 15)?.y ?? 0) > 120; i += 1) await sample.wheel(200);
    const title = (await sample.frame()).runs.find((run) => run.text === look.listTitle && run.size > 15), run = (await sample.frame()).runs.find((other) => other.text === look.item && other.y > (title?.y ?? 0));
    const item = run ? await sample.pickAt(...middle(run)) : ""; await sleep(NOTICE_MS);
    check("a list item gives its text and line", names(item, look.item) && leadsTo(item, look.itemAt), item, 6);
    check("a list item gives its key or number", look.itemRow.test(item), item, 8);
    const fieldSpot = async () => {
      if (look.field) { const label = await sample.reveal(look.field); return [label.x + 60, label.y + label.h / 2 + FIELD_BELOW_PX]; }
      const title = await sample.reveal("Form"), [x, y, w, h] = (await sample.frame()).controls.filter(({ role, rect }) => role === FIELD_ROLE && rect[1] > title.y)[0].rect;
      return [x + Math.min(w / 2, 60), y + h / 2];
    };
    const field = await sample.pickAt(...(await fieldSpot()));
    check("a field gives its kind and placeholder or name", /^\[<(field|[\w.]*(field|input|entry))/.test(field) && /^\[<[\w.]+ "|placeholder|label|name|key=/.test(field), field, 3);
  });

  const app = part("app", async (sample) => {
    await sample.reveal(look.button);
    const before = await state(sample), place = await spot(sample, look.button);
    await sample.pickAt(...place); await sleep(NOTICE_MS);
    check("picking a button doesn't press it", (await state(sample)) === before, "the app changed");
    await sample.page.mouse.click(...at(sample, place)); await sleep(400);
    check("the button works after picking", (await state(sample)) !== before, "the app didn't change");
  });

  const layers = part("layers", async (sample) => {
    await sample.click(look.dialog); await sleep(400);
    const answer = async () => (await sample.frame()).runs.filter((run) => run.text === look.answer && run.overlay).at(-1) ?? (await sample.frame()).runs.filter((run) => run.text === look.answer).at(-1);
    const run = await answer();
    if (!run) throw Error(`the dialog has no "${look.answer}"`);
    const place = middle(run), copy = await sample.pickAt(...place);
    await shot(sample, "dialog");
    check("a button in an open dialog is picked", copy.split("\n")[0].includes(`"${look.answer}"`) && leadsTo(copy, `"${look.answer}"`), copy);
    await sleep(NOTICE_MS);
    check("the dialog stays open", Boolean(await answer()), "it closed");
    await sample.page.mouse.click(...at(sample, place)); await sleep(700);
    check("its button works after picking", !(await answer()), "it's still open");
  });

  const menu = part("menu, comment, several", async (sample) => {
    const first = await spot(sample, look.button), second = await spot(sample, look.second), { page } = sample, before = await state(sample);
    const isFirst = (copy) => copy.includes(`"${look.button}"`), isSecond = (copy) => copy.includes(`"${look.second}"`);
    await clear(sample); await sample.start(); await sample.move(...first); await sleep(100); await page.mouse.click(...at(sample, first), { button: "right" }); await sleep(500); await shot(sample, "menu");
    await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter");
    const chosen = await copied(sample); check("the menu's first row copies", isFirst(chosen), chosen); await sleep(NOTICE_MS);
    await clear(sample); await sample.start(); await sample.move(...first); await sleep(100); await page.mouse.click(...at(sample, first), { button: "right" }); await sleep(400);
    await page.keyboard.press("Escape"); await sleep(400); await page.keyboard.press("Escape"); await sleep(400);
    const nothing = await copied(sample); check("Escape closes the menu and copies nothing", nothing === "" && (await sample.target()) === null, nothing || "still picking");
    await clear(sample); await sample.start(); await sample.move(...first); await sleep(150); await page.keyboard.press("Enter"); await sleep(300);
    await page.keyboard.type("make this wider"); await sleep(300); await shot(sample, "comment"); await page.keyboard.press("Enter");
    const comment = await copied(sample); check("a comment is copied above its element", comment.startsWith("make this wider") && isFirst(comment), comment); await sleep(NOTICE_MS);
    await clear(sample); await sample.start(); await page.keyboard.down("Shift");
    for (const place of [first, second]) { await sample.move(...place); await sleep(100); await page.mouse.click(...at(sample, place)); await sleep(100); }
    await shot(sample, "several"); await page.keyboard.up("Shift");
    const both = await copied(sample); check("Shift+click copies both", isFirst(both) && isSecond(both), both); await sleep(NOTICE_MS);
    await clear(sample); await sample.start();
    const from = at(sample, [Math.max(4, Math.min(first[0], second[0]) - 60), first[1] - 24]), to = at(sample, [Math.max(first[0], second[0]) + 50, Math.max(first[1], second[1]) + 22]);
    await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 }); await page.mouse.move(...to, { steps: 4 }); await sleep(150); await shot(sample, "drag"); await page.mouse.up();
    const dragged = await copied(sample); check("a drag copies both", isFirst(dragged) && isSecond(dragged), dragged); await sleep(NOTICE_MS);
    check("the app is unchanged after all of it", (await state(sample)) === before, "the app changed");
  });

  const still = () => part("stillness", async (sample) => {
    const texts = async () => JSON.stringify((await sample.frame()).runs.map((run) => [run.text, Math.round(run.x), Math.round(run.y)]));
    await sample.start(); await sample.move(320, 300); await sleep(900);
    const before = await texts(); await sleep(CLOCK_MS);
    check("the app holds still while picking", (await texts()) === before, "its texts changed");
    await sample.stop(); const after = await texts(); await sleep(CLOCK_MS);
    check("the app goes on after picking", (await texts()) !== after, "its clock stands still");
  });

  // An address on the page's own server is fetched, so the request can be caught.
  const opening = () => part("open", async (sample) => {
    const asked = []; await sample.page.route(/\/open-in-editor/, (route) => { asked.push(new URL(route.request().url())); return route.fulfill({ status: 200, body: "" }); });
    const isSet = await sample.page.evaluate((url) => { const { exports, handle } = window.veintapHost, bytes = new TextEncoder().encode(url), at = exports.blood_alloc(bytes.length, 16) >>> 0; new Uint8Array(exports.memory.buffer, at, bytes.length).set(bytes); const answer = exports.set_editor_url(handle, at, bytes.length); exports.blood_free(at, bytes.length); return answer; }, "/open-in-editor?file={file}&line={line}&column={col}");
    const place = await spot(sample, look.button), copy = await sample.pickAt(...place), [, file, line, column] = copy.split("\n")[0].match(/\(at ([^:]+):(\d+):(\d+)\)/) ?? []; await sleep(NOTICE_MS);
    await sample.start(); await sample.move(...place); await sleep(150); await sample.page.mouse.click(...at(sample, place), { button: "right" }); await sleep(400); await shot(sample, "open");
    const row = (await sample.frame()).runs.find((run) => run.text === "Open" && run.overlay); if (!row) throw Error("the menu has no Open");
    await sample.page.mouse.click(...at(sample, middle(row))); await sleep(500);
    const [url] = asked, got = url && ["file", "line", "column"].map((name) => url.searchParams.get(name)).join(":");
    check("Open asks for the file, line and column of the copy", isSet === 1 && asked.length === 1 && got === [file, line, column].join(":"), `${asked.length} requests, ${got} for ${file}:${line}:${column}`);
  });

  // The painted outline, against the box that the app gives the control.
  const align = (scale) => part(`outline at scale ${scale}`, async (sample) => {
    const { page } = sample, { x, y } = await sample.reveal(look.button);
    // The browser puts the canvas itself on a whole device pixel, the app and the outline together.
    const { controls, quads } = await sample.frame(), touch = controls.map(({ rect }) => rect).find(([left, top, w, h]) => left <= x + 1 && top <= y + 1 && left + w > x && top + h > y);
    if (!touch) throw Error("the button isn't among the controls");
    // The outline belongs on what the button paints, where that is lower than what takes a touch.
    const paint = look.isTouchTaller && quads.find((quad) => Math.abs(quad.x - touch[0]) < 0.5 && Math.abs(quad.w - touch[2]) < 0.5 && quad.y > touch[1] && quad.y <= y && quad.y + quad.h > y && quad.y + quad.h < touch[1] + touch[3]);
    if (look.isTouchTaller && !paint) throw Error("the button paints as much as it takes touches on");
    const control = paint ? [paint.x, paint.y, paint.w, paint.h] : touch;
    const onPixel = (value) => Math.round(value * scale) / scale, [left, top, w, h] = [control[0] + onPixel(sample.box.x), control[1] + onPixel(sample.box.y), control[2], control[3]], pad = 8, whole = (value) => 4 * Math.floor(value / 4); // Four px are whole device pixels at every scale here.
    const clip = { x: whole(left) - pad, y: whole(top) - pad, width: whole(w) + 2 * pad + 8, height: whole(h / 2) + pad + 8 }, box = [left - clip.x, top - clip.y, left + w - clip.x, top + h / 2 - clip.y].map((value) => value * scale);
    await sample.start(); await sample.move(700, 560); await sleep(500);
    const before = (await page.screenshot({ clip })).toString("base64");
    await sample.move(control[0] + w / 2, control[1] + h / 2); await sleep(700);
    const after = (await page.screenshot({ clip })).toString("base64");
    if (shots) await page.screenshot({ path: `${shots}/${name}-live-outline-${scale}.png` });
    const target = await sample.target(), computed = Math.max(Math.abs(target.x - control[0]), Math.abs(target.y - control[1]), Math.abs(target.w - w), Math.abs(target.h - h));
    // Along one row and one column through the button: where its own paint begins, and where the outline's does.
    // Only NEAR_PX around the box is read, so that a neighbour's paint isn't taken for either.
    const [own, outline] = await page.evaluate(async ([a, b, change, box, near]) => {
      const read = async (data) => { const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()), canvas = new OffscreenCanvas(image.width, image.height), ink = canvas.getContext("2d"); ink.drawImage(image, 0, 0); return ink.getImageData(0, 0, image.width, image.height); };
      const [p, q] = [await read(a), await read(b)], { width, height } = p, row = Math.round(box[3]), column = Math.round(width / 2);
      const isFar = (one, at, other, from) => { let sum = 0; for (let part = 0; part < 3; part += 1) sum += Math.abs(one.data[4 * at + part] - other.data[4 * from + part]); return sum > change; };
      const [left, top, right] = box, find = (from, step, test) => { for (let at = Math.round(from), left = 2 * near; left > 0; at += step, left -= 1) if (test(at)) return at; return null; };
      const edges = (test) => { const end = find(right + near, -1, (at) => test(row * width + at)); return [find(left - near, 1, (at) => test(row * width + at)), find(top - near, 1, (at) => test(at * width + column)), end === null ? null : end + 1]; };
      return [edges((at) => isFar(p, at, p, 0)), edges((at) => isFar(q, at, p, at))];
    }, [before, after, SEEN_CHANGE, box, Math.floor(NEAR_PX * scale)]);
    // Outside the box the outline has two rings, each a whole number of device pixels and at least 1 px wide.
    // It is drawn on whole pixels and the box need not be, so up to half a device pixel is from rounding.
    const rings = 2 * Math.max(1, Math.round(scale)), sides = [1, 1, -1], off = (all, by) => all.map((value, index) => (value === null ? null : (value + sides[index] * by - box[index]) / scale));
    const drawn = off(outline, rings), itself = off(own, 0), painted = Math.max(...drawn.map((value) => (value === null ? Infinity : Math.abs(value)))), said = (all) => all.map((value) => (value === null ? "none" : value.toFixed(3))).join(", ");
    edges[scale] = { computed: Number(computed.toFixed(3)), painted: Number(painted.toFixed(3)), outline: said(drawn), button: said(itself) };
    console.log(`     ${name}: scale ${scale}: computed off by ${computed.toFixed(3)} px, painted ${painted.toFixed(3)} px; the outline's left, top, right are off its box by ${said(drawn)} px, the button's own paint by ${said(itself)} px`);
    check(`the outline at scale ${scale} has the button's box`, computed <= EDGE_PX, `off by ${computed} px`);
    check(`the painted outline at scale ${scale} lies on the button's box`, painted <= EDGE_PX, `off by ${said(drawn)} px at left, top, right`);
  }, scale);

  await Promise.all([copies, app, layers]);
  await menu;
  await still();
  await opening();
  for (const scale of SCALES) await align(scale);
  const folder = new URL(`../dist/examples/${base?.includes(".staged") ? ".staged/" : ""}${name}/`, import.meta.url), swept = new URL("sweep.json", folder);
  if (existsSync(swept)) {
    const { seen, picked, fits, fitted, errors, misses } = JSON.parse(readFileSync(swept, "utf8"));
    check(`each part can be picked (${picked} of ${seen})`, picked === seen, misses.join("\n       "));
    check(`each outline fits (${fits} of ${fitted})`, fits === fitted, "see sweep.json");
    check("the page has no errors", errors.length === 0, errors.join("\n"));
    marks[10] = [!misses.some((line) => /: wanted |source unknown|no source/.test(line))];
  }
  const score = Object.fromEntries(Object.entries(marks).map(([row, all]) => [row, all.every(Boolean) ? "yes" : all.some(Boolean) ? "part" : "no"]));
  if (existsSync(folder)) writeFileSync(new URL("checks.json", folder), JSON.stringify({ passed: total - failed.length, total, failed, limits, edges, score }, null, 1));
  return [`${name}: ${total - failed.length} of ${total} checks pass; ${Object.entries(score).map(([row, mark]) => `${row} ${mark}`).join(", ")}`, failed.length];
};

const results = [];
try { for (const name of names) results.push(await drive(name)); } finally { await browser.close(); }
console.log(`\n${results.map(([line]) => line).join("\n")}`);
process.exitCode = results.some(([, failures]) => failures) ? 1 : 0;

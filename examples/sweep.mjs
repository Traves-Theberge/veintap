// Points at everything a sample shows, on every screen of the page and with every popup open:
// PLAYWRIGHT=/path/to/playwright-core node examples/sweep.mjs NAME.. [--base url/] [--shots folder]
// A part passes when it can be picked without its neighbours, or with the control whose label it is.
import { existsSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { CHROME_ARGS, EDGE_PX, middle, openSample, readLines, sleep } from "./page.mjs";

const PAGES_AT_ONCE = 2, GRID_PX = 16, STEP_PX = 440, TOP_PX = 4, BOTTOM_PX = 570, CONTROL_PX = 3, UP_EVERY = 12;
// What each library calls the control that opens it.
const OPENERS = {
  // Their tips show while the pointer rests on the button, so nothing can be picked in them.
  hero: { menu: "Actions", tip: "", roles: "City", Billing: "Activity", Team: "Settings" },
  bloodcn: { menu: "Actions", tip: "", roles: "Choose a city", Billing: "Activity", Team: "Settings" },
  bloody: { tip: "", roles: "Engineer" },
  nako: { tip: "", toast: "", roles: "" },
  vein_ui: { roles: "" },
  totem: { dialog: "DIALOG", menu: "MENU", tip: "TIP", toast: "TOAST", Billing: "BILLING", Team: "TEAM" },
};
const STATES = [["page"], ["dialog", "Open dialog"], ["menu", "Open menu"], ["tip", "Show tip"], ["toast", "Show toast"], ["roles", "Select a role"], ["Billing", "Billing"], ["Team", "Team"]];

const holds = (box, [x, y], slack = 0) => x >= box.x - slack && x <= box.x + box.w + slack && y >= box.y - slack && y <= box.y + box.h + slack;
const isInside = (part, bounds) => !bounds || bounds.every((value) => value === 0) || (part.x + 1 >= bounds[0] && part.y + 1 >= bounds[1] && part.x + part.w <= bounds[0] + bounds[2] + 1 && part.y + part.h <= bounds[1] + bounds[3] + 1);
const rectOf = ({ rect }) => ({ x: rect[0], y: rect[1], w: rect[2], h: rect[3] });

// Texts, icons, and filled boxes that hold neither.
const partsOf = (frame, isLayer, width) => {
  const words = [...frame.runs, ...frame.icons].filter((part) => part.w > 1 && part.h > 1 && (part.kind === "icon" || (part.text.trim() && isInside(part, part.bounds))));
  const shapes = frame.quads.filter((quad) => quad.w >= 4 && quad.h >= 4 && !words.some((word) => holds(quad, middle(word))));
  const single = shapes.filter((quad, index) => shapes.findIndex((other) => Math.abs(other.x - quad.x) < 3 && Math.abs(other.y - quad.y) < 3 && Math.abs(other.w - quad.w) < 6 && Math.abs(other.h - quad.h) < 6) === index);
  return [...words, ...single].filter((part) => part.x >= 0 && middle(part)[0] < width && part.y >= TOP_PX && part.y + part.h <= BOTTOM_PX && (!isLayer || part.overlay));
};

export const sweep = async (browser, name, { base, shots } = {}) => {
  const files = { [`examples/${name}/app.blood`]: readLines(`examples/${name}/app.blood`), "examples/shared.blood": readLines("examples/shared.blood") };
  const usesShared = !files[`examples/${name}/app.blood`].some((line) => line.startsWith("struct Model"));
  if (!usesShared) delete files["examples/shared.blood"];
  const seen = new Map(), misses = [], offs = [], unknown = new Set();
  // A text that the app's source has once must lead to that line, or to the call around it.
  const wrongLine = (part, target) => {
    if (part.kind !== "text" || part.text.length < 4) return "";
    const places = Object.entries(files).flatMap(([file, lines]) => lines.flatMap((line, index) => (line.includes(`"${part.text}"`) ? [[file, index + 1]] : [])));
    if (places.length !== 1) return "";
    const [file, line] = places[0], isCall = /^\s*(v\.|\w+[.(])/.test(files[file][line - 1]) && !/=>|\[|\b[A-Z]\w* \{/.test(files[file][line - 1].split(`"${part.text}"`)[0]);
    const [at, row] = target.source.split(":");
    // Or to the function that the line gives the text to.
    const callee = files[file][line - 1].match(/(\w+)\((?:mut v, )?"[^"]*"/)?.[1], from = files[at] ? files[at].slice(0, Number(row)).findLastIndex((text) => /^fn /.test(text)) : -1;
    if (from >= 0 && files[at][from].startsWith(`fn ${callee}(`)) return "";
    return isCall && (at !== file || Number(row) > line || Number(row) < line - 3) ? `${file}:${line}` : "";
  };

  // What stands under a section's title must come from the function that writes that section.
  const titles = new Map(Object.entries(files).flatMap(([file, lines]) => lines.flatMap((line, index) => { const title = line.match(/^\s*section\(mut v, "([^"]+)", look/)?.[1]; return title ? [[`${file}:${index + 1}`, title]] : []; })));
  const wrongSection = (part, target, runs) => {
    const above = runs.filter((run) => run.size === 17 && run.y <= part.y + 2 && !run.overlay && [...titles.values()].includes(run.text)).sort((a, b) => b.y - a.y)[0];
    const [file, row] = target.source.split(":");
    if (!above || !files[file]) return null;
    for (let line = Number(row); line > 0; line -= 1) {
      const title = titles.get(`${file}:${line}`);
      if (title) return title === above.text ? "" : above.text;
      if (/^fn /.test(files[file][line - 1])) return null;
    }
    return null;
  };

  const screen = async (sample, state, step) => {
    const isLayer = ["dialog", "menu", "tip", "toast"].includes(state);
    await sample.move(2, 2); await sleep(150);
    const before = await sample.frame(), parts = partsOf(before, isLayer, sample.box.w);
    if (shots) await sample.page.screenshot({ path: `${shots}/${name}-${state}-${step}.png` });
    const isVeintap = (run) => !before.runs.some((old) => old.text === run.text) && run.kind === "text" && run.overlay;
    await sample.start();
    for (const [index, part] of parts.entries()) {
      const key = `${state}|${part.kind}|${part.text || `${Math.round(part.w)}x${Math.round(part.h)}`}|${Math.round(part.x)}`;
      if (seen.get(key) === true) continue;
      let target, now = before;
      if (part.kind === "text") {
        // Some parts move while the sweep runs.
        now = await sample.frame();
        const same = now.runs.filter((run) => run.text === part.text && Math.abs(run.y - part.y) < 40).sort((a, b) => Math.abs(a.x - part.x) - Math.abs(b.x - part.x))[0];
        // Or change their text.
        Object.assign(part, same ?? now.runs.find((run) => Math.abs(run.x - part.x) < 2 && Math.abs(run.y - part.y) < 2) ?? {});
      }
      const hit = part.kind === "text" ? await sample.pointAtText(part) : null;
      if (hit) { Object.assign(part, hit.run); now = hit.frame; }
      const [x, y] = middle(part);
      if (y < TOP_PX || y > BOTTOM_PX) continue;
      target = hit ? hit.target : await sample.point(x, y);
      const place = `${state}, ${part.kind} "${part.text}" at ${Math.round(x)},${Math.round(y)}`;
      const fail = (why) => { seen.set(key, false); misses.push({ key, line: `${place}: ${why}` }); };
      if (!target) { fail("nothing is picked"); continue; }
      // What a dialog covers can't be reached.
      if (isLayer && target.w >= sample.box.w - 2 && target.h >= sample.box.h - 2) continue;
      const controls = now.controls.map(rectOf).filter((control) => holds(control, [x, y]) && control.x >= target.x - CONTROL_PX && control.y >= target.y - CONTROL_PX && control.x + control.w <= target.x + target.w + CONTROL_PX && control.y + control.h <= target.y + target.h + CONTROL_PX);
      const others = [...now.runs, ...now.icons].filter((other) => other.text.trim() && (other.text !== part.text || Math.abs(other.x - part.x) > 1 || Math.abs(other.y - part.y) > 1) && (other.kind === "icon" || isInside(other, other.bounds)) && Boolean(other.overlay) === Boolean(part.overlay) && !isVeintap(other) && holds(target, middle(other)) && !controls.some((control) => holds(control, middle(other))));
      const what = `${target.component}.${target.tag} ${target.source}`;
      if (!target.isKnown) { unknown.add(what); fail(`source unknown: ${what}`); continue; }
      if (part.kind !== "shape" && others.length) { fail(`picked together with ${others.slice(0, 3).map((other) => `"${other.text}"`).join(", ")}: ${what}`); continue; }
      const section = isLayer || part.overlay ? null : wrongSection(part, target, now.runs);
      if (section) { fail(`it stands in "${section}", got ${what}`); continue; }
      // A library may write the same word itself. Then the section decides.
      const wanted = section === null ? wrongLine(part, target) : "";
      if (wanted) { fail(`wanted ${wanted}, got ${what}`); continue; }
      // A shadow over the text, or a button with a hidden name, has a box of its own.
      if (part.kind === "text" && !controls.length && !/col|spacer/.test(target.tag) && Math.abs(target.x - part.x) + Math.abs(target.y - part.y) < 6) {
        // The outline ends where the scroll area does.
        const cut = (text) => { const [left, top, w, h] = Object.values(text.bounds ?? {}); if (!w || !h) return text; const x0 = Math.max(text.x, left), y0 = Math.max(text.y, top); return { x: x0, y: y0, w: Math.min(text.x + text.w, left + w) - x0, h: Math.min(text.y + text.h, top + h) - y0 }; };
        const offOf = (box, whole, text = cut(whole)) => Math.max(Math.abs(box.x - text.x), Math.abs(box.y - text.y), Math.max(0, box.w - text.w), Math.abs(box.h - text.h));
        offs.push([offOf(target, part), part.text]);
      }
      seen.set(key, true);
      if (index % UP_EVERY === 0 && !isLayer) {
        // The arrow keys go on from where the mouse is.
        let last = await sample.point(x, y), wasUnknown = false;
        for (let up = 0; up < 14; up += 1) { await sample.page.keyboard.press("ArrowUp"); const next = await sample.target(); if (!next || JSON.stringify(next) === JSON.stringify(last)) break; last = next; wasUnknown ||= !next.isKnown; }
        const key2 = `${key}|up`, isWhole = last.w > 600 && last.h > 500;
        seen.set(key2, isWhole && !wasUnknown);
        if (!isWhole || wasUnknown) misses.push({ key: key2, line: `${place}: Up ends at ${last.component}.${last.tag} ${Math.round(last.w)}x${Math.round(last.h)}${wasUnknown ? ", past an unknown source" : ""}` });
        await sample.move(2, 2); await sleep(12);
      }
    }
    for (let y = TOP_PX + GRID_PX; y < BOTTOM_PX; y += GRID_PX) {
      for (let x = GRID_PX; x < sample.box.w; x += GRID_PX) {
        const target = await sample.page.evaluate(async ([px, py]) => { const surface = document.querySelector("#surface"), box = surface.getBoundingClientRect(); surface.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: box.x + px, clientY: box.y + py, pointerId: 1, isPrimary: true, pointerType: "mouse" })); return window.readTarget(); }, [x, y]);
        if (target && !target.isKnown) { const what = `${state}: ${target.component}.${target.tag} ${target.source}`; if (!unknown.has(what)) { unknown.add(what); misses.push({ key: `${what}|grid`, line: `${what} at ${x},${y} has no source` }); } }
      }
    }
    await sample.stop();
  };

  const errors = [];
  const waiting = STATES.map(([state, opener]) => [state, OPENERS[name]?.[state] ?? opener]).filter(([, opener]) => opener !== "");
  const work = async () => { for (let next = waiting.shift(); next; next = waiting.shift()) await visit(next); };
  const visit = async ([state, opener, isSecondTry]) => {
    const sample = await openSample(browser, name, 1, base);
    try {
      if (opener) { await sample.click(opener); await screen(sample, state, 0); }
      else {
        await sample.top();
        for (let step = 0, last = ""; step < 20; step += 1) {
          await screen(sample, state, step);
          await sample.wheel(STEP_PX);
          const now = JSON.stringify((await sample.frame()).runs.filter((run) => run.x < 30).map((run) => [run.text, Math.round(run.y)]));
          if (now === last) break;
          last = now;
        }
      }
    } catch (error) {
      // Chrome's page can run out of memory when the computer is busy.
      if (/crashed/.test(error) && !isSecondTry) { waiting.push([state, opener, true]); await sample.close().catch(() => {}); return; }
      misses.push({ key: state, line: `${state}: ${String(error).slice(0, 200)}` });
    }
    errors.push(...sample.errors);
    await sample.close();
  };
  await Promise.all(Array.from({ length: PAGES_AT_ONCE }, work));
  // A part that one screen cut off may have passed on the next.
  const open = misses.filter(({ key }) => seen.get(key) !== true), lines = [...new Set(open.map(({ line }) => line))];
  offs.sort((a, b) => a[0] - b[0]);
  return { name, seen: seen.size, picked: [...seen.values()].filter(Boolean).length, misses: lines, errors: [...new Set(errors)], fits: offs.filter(([off]) => off <= EDGE_PX).length, fitted: offs.length, worst: Number((offs.at(-1)?.[0] ?? 0).toFixed(3)), off: offs.filter(([off]) => off > EDGE_PX).map(([off, text]) => `${text} ${off.toFixed(2)}`) };
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright-core"), args = process.argv.slice(2);
  const option = (flag) => { const at = args.indexOf(flag); return at < 0 ? undefined : args.splice(at, 2)[1]; };
  const base = option("--base"), shots = option("--shots");
  const browser = await chromium.launch({ channel: "chrome", args: CHROME_ARGS });
  for (const name of args) {
    const result = await sweep(browser, name, { base, shots }), out = new URL(`../dist/examples/${base?.includes(".staged") ? ".staged/" : ""}${name}/`, import.meta.url);
    if (existsSync(out)) writeFileSync(new URL("sweep.json", out), JSON.stringify(result, null, 1));
    console.log(`${name}: ${result.picked} of ${result.seen} parts picked, ${result.fits} of ${result.fitted} outlines within ${EDGE_PX} px${result.off.length ? ` (${result.off.slice(-12).join(", ")})` : ""}, ${result.errors.length} page errors`);
    for (const line of [...result.misses, ...result.errors]) console.log(`  ${line}`);
  }
  await browser.close();
}

// Redraws public/social.png and public/apple-touch-icon.png from the built site: the headline, bled, with
// the logo, and the favicon's drop. Run it after changing either, then build again:
//   PLAYWRIGHT=/path/to/node_modules/playwright-core node site/images.mjs
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright-core");
const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".svg": "image/svg+xml" };
const server = createServer((request, response) => {
  const path = request.url.replace("/veintap/", "") || "index.html";
  try {
    const body = readFileSync(join(process.env.SITE || at("../dist/site"), path));
    response.writeHead(200, { "content-type": TYPES[extname(path)] || "application/octet-stream" }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const site = `http://127.0.0.1:${server.address().port}/veintap/`;

const browser = await chromium.launch({ headless: true, args: ["--enable-gpu"] });
// With less motion, the headline has bled from the start.
const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" });
const page = await context.newPage();
await page.goto(site);
await page.addStyleTag({ content: `
  body { overflow: hidden } main * { visibility: hidden } .headline, .headline * { visibility: visible }
  .headline { position: fixed; inset: 76px auto auto 50%; translate: -50%; transform: none !important; font-size: 136px !important; z-index: 99 }
  .shell, .window, .staged, .stage { animation: none; position: static !important; overflow: visible !important }
  .social { position: fixed; inset: auto 0 36px; z-index: 100; display: flex; align-items: center; justify-content: center; gap: 22px; font: 500 30px/40px Geist; color: #fbeeea; visibility: visible !important }
  .social img { height: 66px; visibility: visible !important }` });
await page.evaluate(({ line, logo }) => {
  const social = document.createElement("p");
  social.className = "social";
  social.innerHTML = `<img src="${logo}" alt=""> ${line}`;
  document.body.append(social);
}, { line: await page.locator('meta[name="description"]').getAttribute("content"), logo: `${site}logo.svg` });
await page.waitForTimeout(1000);
await page.screenshot({ path: at("public/social.png") });
await page.setViewportSize({ width: 180, height: 180 });
await page.setContent(`<body style="margin:0;display:grid;place-items:center;height:180px;background:#0d0304"><img width="124" height="124" src="${site}favicon.svg">`);
await page.waitForTimeout(200);
await page.screenshot({ path: at("public/apple-touch-icon.png") });
await browser.close();
server.close();

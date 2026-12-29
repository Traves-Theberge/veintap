// Runs the browser tests, a process and a headless Chromium for each file in browser/, side by side.
//   PLAYWRIGHT=/path/to/node_modules/playwright-core node packages/web/test/browser.mjs
// Needs veintap.wasm and blood-dom.min.js in target/, or in the folder TARGET (see README.md).
// TIMEOUT_MS is how long one file may take, for a slow computer. SHOTS=folder also takes screenshots. Other arguments go to `node --test`.
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const folder = fileURLToPath(new URL("browser/", import.meta.url));
const files = readdirSync(folder).filter((name) => process.env.SHOTS || name !== "screenshots.mjs").map((name) => folder + name);
// Under `node --test`, this would make the runs below report to a parent that isn't listening.
const { NODE_TEST_CONTEXT, ...env } = process.env;
const { status } = spawnSync(
  process.execPath,
  ["--test", "--test-reporter=spec", `--test-timeout=${process.env.TIMEOUT_MS || 60000}`, `--test-concurrency=${process.env.SHARDS || 4}`, ...process.argv.slice(2), ...files],
  { stdio: "inherit", env },
);
process.exitCode = status ?? 1;

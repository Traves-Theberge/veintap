// Starts Veintap's web picker, which is written in Blood: ../picker.blood decides, and ../../hands uses the page.
// Development only: do not ship it.
import { start as startProgram } from "./page.js";

const base = import.meta.url;
const url = new URL("hands.wasm", base);

const run = async (options) => {
  // A second one answers the page while the first is at work, and cleans up if that one crashes.
  const guard = {};
  let shared;
  const crash = (error) => {
    guard.rescue?.(shared);
    console.error("veintap: the picker stopped", error);
  };
  try {
    await startProgram(url, undefined, guard);
    return await new Promise((done, fail) => {
      shared = { base, options, done, guard };
      startProgram(url, crash, shared).catch(fail);
    });
  } catch (error) {
    shared?.host?.remove();
    console.error("veintap: the picker did not start", error);
    return null;
  }
};

/**
 * Starts one picker, and gives its API, or null. `scope` is an element that it stays inside. With `isDemo` it takes only what a
 * script does, and gives the text to `onCopy` instead of the clipboard.
 */
export const start = (options = {}) => run(options);

// Loaded for a demo, the module waits for `start`.
export const ready = new URL(base).searchParams.has("demo") || window.__VEINTAP_DISABLED__ ? null : run();

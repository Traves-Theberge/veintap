// Starts the page's side of the picker in a `ui` app, which is written in Blood: ../../surface. Every decision is in the app's own
// program. Development only: do not ship it.
//
// Loaded by its own script tag before host.js, it connects by itself. A page that steps the surface itself imports `connect`, and
// gives it `surface`, the element that shows the app; `exports`, the wasm instance's, with `overlay_call`; the surface's `handle`;
// and `step(kind, mods, a, b)`, which steps the surface with an event and draws it.
import { isHere, start } from "./page.js";

const tag = [...document.scripts].find((script) => script.src === import.meta.url);
// Elsewhere the app runs as it is, and its overlay waits for a page that never calls. `connect` then does nothing.
const isOn = isHere(tag?.dataset.hosts);
const shared = isOn ? {} : { connect: () => ({ mods: () => 0, after() {}, close() {} }) };
// Without the picker, the app still works.
const crash = (error) => {
  Object.assign(shared.exports ?? {}, shared.real);
  console.error("veintap: the picker stopped", error);
};
const starting = isOn ? start(new URL("overlay.wasm", import.meta.url), crash, shared) : Promise.resolve();

if (isOn && tag) {
  const { instantiate } = WebAssembly;
  WebAssembly.instantiate = async (source, imports) => {
    const [result] = await Promise.all([instantiate.call(WebAssembly, source, imports), starting.catch(() => {})]);
    const joined = shared.join?.(result) ?? result;
    if (joined !== result) WebAssembly.instantiate = instantiate;
    return joined;
  };
}

await starting.catch((error) => console.error("veintap: the picker did not start", error));
export const { connect } = shared;

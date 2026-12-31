// Starts a scripted demo of the picker, which is written in Blood: ../../hands/demo.blood.
import { start as startProgram } from "./page.js";
import { start } from "./veintap.js?demo";

let isTaken = false;

/**
 * Starts a demo inside `container`, where the hand is drawn; every point counts from its top left.
 * `scopeContainer` narrows what can be picked. `onCopy(text)` gets what a copy would put on the
 * clipboard; return false to show a failed one. `wasm` and `runtime` are addresses, as for the picker.
 */
export const createGrabDemo = async ({ container, scopeContainer: scope = container, ...options }) => {
  if (isTaken) throw new Error("veintap: one demo at a time; dispose of the other one first");
  isTaken = true;
  const free = () => (isTaken = false);
  try {
    return await new Promise((done, fail) => {
      const refused = (why) => fail(new Error(why));
      const shared = { container, options: { ...options, scope, isDemo: true }, start, done, refused, free };
      startProgram(new URL("hands.wasm", import.meta.url), undefined, shared).catch(fail);
    });
  } catch (error) {
    free();
    throw error;
  }
};

// Starts what draws the triangles and icons that Blood's browser host skips: extras/extras.blood. It also keeps the last frame for examples/checks.
import { start } from "./page.js";

const shared = {};
await start(new URL("extras.wasm", import.meta.url), undefined, shared);

export const paintExtras = (frame, ...rest) => {
  globalThis.veintapFrame = frame;
  shared.paint(frame, ...rest);
};

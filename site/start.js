// Starts the site's program, in the page and in the worker that compiles its shaders.
import { start } from "./page.js";

// Every page reads and works without it.
start(new URL("site.wasm", import.meta.url)).catch((error) => console.error("the site's program did not start", error));

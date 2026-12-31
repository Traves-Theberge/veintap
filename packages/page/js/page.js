// Starts a Blood program and lets it use this page. The program is all Blood: this only holds the values that it asks for,
// each under a number, because wasm can't hold them itself.
//   import { start } from "./page.js";
//   await start("app.wasm");
const text = new TextDecoder();
const bytes = new TextEncoder();
const KEPT = 2 ** 30;

/** Rejects when the program can't be loaded, or crashes while it starts. `onCrash` hears of a crash after that. */
export const start = async (url, onCrash = (error) => console.error("page.js: the program crashed", error)) => {
  // 0 is `undefined`, and 1 the global object. What the program gets after that is forgotten when it is done for now,
  // unless it keeps it.
  const values = [undefined, globalThis];
  const kept = [];
  const free = [];
  let wasm;
  let state;
  let thrown;
  let read;
  let isInside = false;
  let isDead = false;
  const waiting = [];

  const at = (number) => (number >= KEPT ? kept[number - KEPT] : values[number]);
  const give = (value) => (value === undefined ? 0 : values.push(value) - 1);
  const keep = (value) => {
    const place = free.pop() ?? kept.length;
    kept[place] = value;
    return KEPT + place;
  };
  const word = (from, length) => text.decode(new Uint8Array(wasm.memory.buffer, from >>> 0, length));
  const list = (from, length) => Array.from(new Uint32Array(wasm.memory.buffer, from >>> 0, length), at);
  // An exception must not pass through the program: it would leave it half done. -1 says that there is one.
  const guard = (work) => {
    try {
      return work();
    } catch (error) {
      thrown = error;
      return -1;
    }
  };

  const enter = (work) => {
    isInside = true;
    try {
      return work();
    } catch (error) {
      isDead = true;
      throw error;
    } finally {
      isInside = false;
      values.length = 2;
    }
  };
  const call = (id, args) => enter(() => at(wasm.page_called(state, id, give(args))));
  const catchUp = () => {
    while (waiting.length) call(...waiting.shift());
  };
  const run = (id, args) => {
    if (isDead) return;
    // The program is at work, and what it did to the page caused this, as `focus()` does. It hears of it next.
    if (isInside) return void waiting.push([id, args]);
    try {
      const answer = call(id, args);
      catchUp();
      return answer;
    } catch (error) {
      onCrash(error);
    }
  };

  const env = {
    page_get: (of, name, length) => guard(() => give(at(of)[word(name, length)])),
    page_set: (of, name, length, to) => guard(() => ((at(of)[word(name, length)] = at(to)), 0)),
    page_call: (of, name, length, args, count) => guard(() => give(at(of)[word(name, length)](...list(args, count)))),
    page_new: (kind, args, count) => guard(() => give(new (at(kind))(...list(args, count)))),
    page_import: (from, length) => guard(() => give(import(new URL(word(from, length), document.baseURI)))),
    page_text: (from, length) => give(word(from, length)),
    page_number: give,
    page_flag: (value) => give(Boolean(value)),
    page_nothing: () => give(null),
    page_as_number: (number) => guard(() => Number(at(number))),
    page_as_flag: (number) => (at(number) ? 1 : 0),
    page_is_same: (one, other) => (at(one) === at(other) ? 1 : 0),
    // First how long the text is, and then the text itself, once there is room for it.
    page_measure: (number) => guard(() => (read = bytes.encode(String(at(number)))).length),
    page_read: (to, length) => new Uint8Array(wasm.memory.buffer, to >>> 0, length).set(read),
    page_thrown: () => give(thrown),
    page_callback: (id) => keep((...args) => run(id, args)),
    page_keep: (number) => keep(at(number)),
    page_drop(number) {
      if (number < KEPT) return;
      kept[number - KEPT] = undefined;
      free.push(number - KEPT);
    },
  };

  ({ instance: { exports: wasm } } = await WebAssembly.instantiateStreaming(fetch(url), { env }));
  wasm.__wasm_call_ctors?.();
  state = enter(() => wasm.page_start());
  catchUp();
};

// Starts a Blood program and lets it use this page. The program is all Blood: this only holds the values that it asks for,
// each under a number, because wasm can't hold them itself.
//   import { start } from "./page.js";
//   await start("app.wasm");
const text = new TextDecoder();
const bytes = new TextEncoder();
const KEPT = 2 ** 30;

/**
 * Whether the page is on this computer, or on one of `hosts`, names with commas between them. Veintap's pickers start nowhere else:
 * they are tools for development, and a copy that was published by mistake must not show them.
 */
export const isHere = (hosts) => {
  // A frame without an address of its own belongs to the page that made it.
  const { protocol, hostname } = new URL(origin === "null" ? location.href : origin);
  if (protocol === "file:" || /^(localhost|.+\.localhost|127(\.\d+){3}|0\.0\.0\.0|\[::1\])$/.test(hostname)) return true;
  if (hostname && hosts?.split(",").some((host) => host.trim().toLowerCase() === hostname)) return true;
  console.info(`veintap: a tool for development, so it doesn't start on ${hostname || protocol}. To allow that: --option hosts=${hostname}`);
  return false;
};

/**
 * Rejects when the program can't be loaded, or crashes while it starts. `onCrash` hears of a crash after that.
 * `given` is for what the page and the program share: the program reads and sets its fields.
 */
export const start = async (url, onCrash = (error) => console.error("page.js: the program crashed", error), given) => {
  // 0 is `undefined`, 1 the global object, and 2 `null`. What the program gets after that is forgotten when it is done for now,
  // unless it keeps it.
  const values = [undefined, globalThis, null];
  const kept = [];
  const free = [];
  let wasm;
  let state;
  let thrown;
  let passed;
  let read;
  let isInside = false;
  let isDead = false;
  const waiting = [];

  const at = (number) => (number >= KEPT ? kept[number - KEPT] : values[number]);
  const give = (value) => (value === undefined ? 0 : value === null ? 2 : values.push(value) - 1);
  const keep = (value) => {
    if (value == null) return value === null ? 2 : 0;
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
      values.length = 3;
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
    let answer;
    let error;
    try {
      answer = call(id, args);
      error = passed;
      catchUp();
    } catch (crash) {
      return void onCrash(crash);
    } finally {
      passed = undefined;
    }
    if (error) throw error[0];
    return answer;
  };

  const env = {
    page_get: (of, name, length) => guard(() => give(at(of)[word(name, length)])),
    page_number_of: (of, name, length) => guard(() => Number(at(of)[word(name, length)])),
    // Several at once, because each call has a price.
    page_numbers: (of, names, to, count) => guard(() => {
      const from = at(of);
      const list = at(names);
      const out = new Float64Array(wasm.memory.buffer, to >>> 0, count);
      for (let i = 0; i < count; i++) out[i] = from[list[i]];
      return 0;
    }),
    // The same as `page_get` and `page_call`, for a name that the program has given before.
    page_get_named: (of, name) => guard(() => give(at(of)[at(name)])),
    page_call_named: (of, name, args, count) => guard(() => give(count === 1 ? at(of)[at(name)](at(new Uint32Array(wasm.memory.buffer, args >>> 0, 1)[0])) : at(of)[at(name)](...list(args, count)))),
    // The items of a list get numbers that follow each other. The first number, and how many, are in one answer.
    page_items: (of) => {
      const first = values.length;
      for (const item of at(of)) values.push(item);
      return first * 2 ** 21 + values.length - first;
    },
    page_given: () => give(given),
    page_set: (of, name, length, to) => guard(() => ((at(of)[word(name, length)] = at(to)), 0)),
    page_call: (of, name, length, args, count) => guard(() => give(at(of)[word(name, length)](...list(args, count)))),
    page_new: (kind, args, count) => guard(() => give(new (at(kind))(...list(args, count)))),
    page_import: (from, length) => guard(() => give(import(new URL(word(from, length), document.baseURI)))),
    page_text: (from, length) => give(word(from, length)),
    page_give_bytes: (from, length) => give(new Uint8Array(wasm.memory.buffer, from >>> 0, length).slice()),
    page_number: give,
    page_flag: (value) => give(Boolean(value)),
    page_as_number: (number) => guard(() => Number(at(number))),
    page_as_flag: (number) => (at(number) ? 1 : 0),
    page_is_same: (one, other) => (at(one) === at(other) ? 1 : 0),
    // A text that fits. Otherwise -1, and then: first how long it is, and the text itself once there is room for it.
    page_short: (number, to, length) => guard(() => {
      const value = String(at(number));
      const { read, written } = bytes.encodeInto(value, new Uint8Array(wasm.memory.buffer, to >>> 0, length));
      return read === value.length ? written : -1;
    }),
    page_measure: (number) => guard(() => (read = bytes.encode(String(at(number)))).length),
    page_read: (to, length) => new Uint8Array(wasm.memory.buffer, to >>> 0, length).set(read),
    page_bytes: (of, to, length) => guard(() => (new Uint8Array(wasm.memory.buffer, to >>> 0, length).set(at(of)), 0)),
    page_thrown: () => give(thrown),
    page_pass_on: () => void (passed = [thrown]),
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

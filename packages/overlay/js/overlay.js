// The browser side of the overlay. Blood's wasm has no host imports, and Blood's own host.js drops
// what the overlay needs: shortcuts, arrows, key releases, modifiers and the right button. This file
// forwards those, and does what only a page can: write the clipboard, read a paste, keep the
// toolbar's place. Every decision is in the package. Development only: do not ship it.
//
// Loaded by its own script tag before host.js, it connects by itself. A host that steps the surface
// itself imports `connect`.
const EV = { move: 3, down: 4, up: 5, key: 7, mods: 14, keyUp: 18 };
const CALL = {
  wantsKey: 1, wantsPointer: 2, isActive: 3, takeCopy: 4, copyDone: 5, copyFailed: 6, insertText: 7, takeBar: 8, restoreBar: 9, pixelRatio: 10,
  takeOpening: 11, openFailed: 12,
};
const RIGHT = 1 << 16;
const REPEAT = 16;
const CODES = {
  Enter: 13, Escape: 27, Tab: 9, Backspace: 127, ArrowUp: 63232, ArrowDown: 63233, ArrowLeft: 63234, ArrowRight: 63235,
  Delete: 63272, Home: 63273, End: 63275,
};
const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta"]);
// host.js draws no finer than this.
const MAX_RATIO = 3;
const STORE = "veintap-overlay";

// Cmd and Ctrl are one key to Blood's browser surface.
const modsOf = (event) =>
  (event.metaKey || event.ctrlKey ? 1 : 0) | (event.shiftKey ? 2 : 0) | (event.altKey ? 4 : 0);
const codeOf = (event) => CODES[event.key] ?? ([...event.key].length === 1 ? event.key.codePointAt(0) : 0);

// An address on this server is its own "open in editor" request; any other is a link to an editor.
const open = (url, onFail) => {
  if (url.startsWith("/")) {
    const fail = (reason) => {
      console.warn(`veintap: couldn't open ${url}: ${reason}`);
      onFail();
    };
    fetch(url).then((response) => response.ok || fail(response.status), fail);
    return;
  }
  const link = document.createElement("a");
  link.href = url;
  if (/^https?:/i.test(url)) Object.assign(link, { target: "_blank", rel: "noopener noreferrer" });
  link.click();
};

/// `surface` is the element that shows the app, `exports` the wasm instance's, with `overlay_call`,
/// `handle` the surface's, and `step(kind, mods, a, b)` steps the surface with an event and draws it.
/// Call `mods` on each pointer event that the host sends, and `after` when a step is done.
export const connect = ({ surface, exports, handle, step }) => {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const sent = new Set();
  const cleanups = [];
  let mods = 0;
  let isRightDown = false;

  const call = (id, keyMods = 0, code = 0, text = "", room = 0) => {
    const data = encoder.encode(text);
    const size = Math.max(data.length, room);
    const at = size ? exports.blood_alloc(size, 16) >>> 0 : 0;
    if (size && !at) throw Error("veintap: out of memory");
    try {
      new Uint8Array(exports.memory.buffer, at, data.length).set(data);
      const length = exports.overlay_call(handle, id, keyMods, code, at, data.length, at, room) >>> 0;
      return room ? decoder.decode(new Uint8Array(exports.memory.buffer, at, Math.min(length, room))) : length;
    } finally {
      if (size) exports.blood_free(at, size);
    }
  };
  const take = (id) => {
    const length = call(id);
    return length ? call(id, 0, 0, "", length) : "";
  };
  const listen = (target, type, handler) => {
    target.addEventListener(type, handler, true);
    cleanups.push(() => target.removeEventListener(type, handler, true));
  };
  const keep = (event, isPageAllowed) => {
    if (!isPageAllowed) event.preventDefault();
    event.stopImmediatePropagation();
  };

  const after = () => {
    const answer = (id) => () => {
      call(id);
      step(0, 0, 0, 0);
    };
    const text = take(CALL.takeCopy);
    if (text) {
      Promise.resolve()
        .then(() => navigator.clipboard.writeText(text))
        .then(answer(CALL.copyDone), answer(CALL.copyFailed));
    }
    const address = take(CALL.takeOpening);
    if (address) open(address, answer(CALL.openFailed));
    const bar = take(CALL.takeBar);
    if (bar) {
      try {
        localStorage.setItem(STORE, bar);
      } catch {}
    }
    surface.classList.toggle("veintap-picking", call(CALL.isActive) === 1);
  };

  const tellRatio = () => call(CALL.pixelRatio, 0, Math.round(1000 * Math.min(devicePixelRatio || 1, MAX_RATIO)));
  tellRatio();
  listen(window, "resize", tellRatio);

  const pointOf = (event) => {
    const box = surface.getBoundingClientRect();
    const scale = (at, from, shown, own) => Math.round((16 * (at - from) * own) / (shown || 1));
    return [scale(event.clientX, box.left, box.width, surface.clientWidth), scale(event.clientY, box.top, box.height, surface.clientHeight)];
  };

  listen(window, "keydown", (event) => {
    if (event.isComposing) return;
    mods = modsOf(event);
    if (MODIFIERS.has(event.key)) {
      if (call(CALL.wantsKey, mods)) step(EV.mods, mods, 0, 0);
      return;
    }
    const code = codeOf(event);
    const wants = code ? call(CALL.wantsKey, mods, code) : 0;
    if (!wants) return;
    if (wants === 1) {
      // Selected text and the page's other fields keep their own copy.
      const isElsewhere = !surface.contains(event.target) && event.target.closest?.("input,textarea,select,[contenteditable]");
      if (isElsewhere || !getSelection().isCollapsed) return;
    } else {
      // The browser sends a paste only if the key was let through.
      keep(event, mods === 1 && event.key.toLowerCase() === "v");
    }
    sent.add(event.code);
    step(EV.key, mods | (event.repeat ? REPEAT : 0), code, 0);
  });
  listen(window, "keyup", (event) => {
    mods = modsOf(event);
    if (MODIFIERS.has(event.key)) {
      if (call(CALL.wantsKey, mods)) step(EV.mods, mods, 0, 0);
    } else if (sent.delete(event.code)) step(EV.keyUp, mods, codeOf(event), 0);
  });
  listen(window, "blur", () => {
    mods = 0;
    sent.clear();
  });
  listen(window, "pointermove", (event) => {
    if (event.isTrusted) mods = modsOf(event);
  });
  listen(window, "pointerdown", (event) => {
    mods = modsOf(event);
    isRightDown = event.button === 2 && surface.contains(event.target) && call(CALL.wantsPointer) === 1;
    if (!isRightDown) return;
    keep(event);
    step(EV.down, mods | RIGHT, ...pointOf(event));
  });
  listen(window, "pointerup", (event) => {
    mods = modsOf(event);
    if (event.button !== 2 || !isRightDown) return;
    keep(event);
    step(EV.up, mods | RIGHT, ...pointOf(event));
  });
  listen(window, "contextmenu", (event) => {
    if (!isRightDown || !surface.contains(event.target)) return;
    keep(event);
    isRightDown = false;
  });
  listen(window, "paste", (event) => {
    if (!call(CALL.insertText, 0, 0, event.clipboardData?.getData("text/plain") ?? "")) return;
    keep(event);
    step(0, 0, 0, 0);
  });

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(".veintap-picking,.veintap-picking *{cursor:crosshair!important}.veintap-picking input,.veintap-picking textarea{pointer-events:none!important}");
  document.adoptedStyleSheets.push(sheet);
  cleanups.push(() => {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((other) => other !== sheet);
    surface.classList.remove("veintap-picking");
  });
  try {
    const bar = localStorage.getItem(STORE);
    if (bar) call(CALL.restoreBar, 0, 0, bar);
  } catch {}

  return {
    mods: (kind, own) => (kind === EV.move || kind === EV.down || kind === EV.up ? own | mods : own),
    after,
    close: () => cleanups.splice(0).forEach((cleanup) => cleanup()),
  };
};

// host.js keeps its surface to itself. This passes it exports that also step the overlay's events,
// and makes it draw them by repeating the pointer's last move.
const connectToHost = () => {
  const { instantiate } = WebAssembly;
  WebAssembly.instantiate = async (source, imports) => {
    const result = await instantiate.call(WebAssembly, source, imports);
    const real = result.instance?.exports;
    if (!real?.overlay_call || !real.step_surface) return result;
    WebAssembly.instantiate = instantiate;
    const surface = document.getElementById("surface");
    const queue = [];
    let overlay = null;
    let last = null;
    addEventListener("pointermove", (event) => (last = event.isTrusted ? event : last), true);
    const step = (...event) => {
      if (event[0]) queue.push(event);
      const box = surface.getBoundingClientRect();
      const { clientX = box.left - 1, clientY = box.top - 1, pointerId = 1 } = last ?? {};
      surface.dispatchEvent(new PointerEvent("pointermove", { clientX, clientY, pointerId, isPrimary: true }));
    };
    const exports = {
      ...real,
      open_surface: (...size) => {
        const handle = real.open_surface(...size);
        if (handle) overlay = connect({ surface, exports: real, handle, step });
        return handle;
      },
      step_surface: (handle, now, kind, mods, a, b, ...header) => {
        for (const event of queue.splice(0)) real.step_surface(handle, now, ...event, ...header);
        const isDone = real.step_surface(handle, now, kind, overlay.mods(kind, mods), a, b, ...header);
        overlay.after();
        return isDone;
      },
      close_surface: (handle) => {
        overlay?.close();
        return real.close_surface(handle);
      },
    };
    return { module: result.module, instance: { exports } };
  };
};

if (typeof document !== "undefined" && [...document.scripts].some((script) => script.src === import.meta.url)) connectToHost();

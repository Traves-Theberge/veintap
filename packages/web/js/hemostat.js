// The browser side of Hemostat's web picker. Blood's wasm has no host imports, so it cannot hit-test,
// read rects and attributes, see keys before the page does, or write the clipboard. This file does only
// that: it reports facts, and applies the requests that come back. Every decision is in ../picker.blood.
// Development only: do not ship it.
const HOST_PORT = 20;
const [FIELD, RECORD, FRAME, PART] = ["\x1f", "\x1e", "\x1d", "\x1c"];
const TEXT_MAX = 400;
const NODES_MAX = 2000;
const CHAIN_MAX = 32;
const CANDIDATES_MAX = 2000;
// Checkboxes and buttons have no text to copy, so the shortcut still works on them.
const FIELDS =
  "input:not([type=button],[type=checkbox],[type=color],[type=file],[type=image],[type=radio],[type=range],[type=reset],[type=submit]),textarea,select,[role=textbox],[role=searchbox],[role=combobox]";
const PRESSES =
  "pointerdown pointerup mousedown mouseup click dblclick auxclick contextmenu touchstart touchend dragstart".split(" ");
// Where frameworks declare a page's theme; ../theme.blood reads the values.
const THEME_VALUES = ["data-theme", "data-mode", "data-color-scheme", "data-bs-theme", "data-mui-color-scheme", "data-mantine-color-scheme"];
const THEME_FLAGS = ["data-dark", "data-light"];
// Frames would take the pointer and send its clicks to their own page.
const PAGE_STYLE =
  "*{cursor:crosshair!important;touch-action:none!important}iframe,frame,object,embed{pointer-events:none!important}";

const base = import.meta.url;
const options = [...document.scripts].find((script) => script.src === base)?.dataset || {};

const host = document.createElement("hemostat-picker");
const shadow = host.attachShadow({ mode: "open" });
const root = shadow.appendChild(document.createElement("div"));

let app = null;
let isHolding = false;
let isPressHeld = false;
let pressTimer = 0;
let current = null;
let pointer = null;
let priorFocus = null;
let barPointer = null;
let barAt = null;
let pageSheet = null;
let frame = 0;
let hasMoved = false;
let hasScrolled = false;

// Blood names elements by number; weak references let the page free what it removes.
let lastId = 0;
const ids = new WeakMap();
const elements = new Map();
const idOf = (el) => {
  let id = ids.get(el);
  if (!id) {
    ids.set(el, (id = ++lastId));
  }
  if (!elements.has(id)) elements.set(id, new WeakRef(el));
  return id;
};
const elementOf = (id) => (id ? elements.get(id)?.deref() : document.body);

const clean = (s) => String(s ?? "").slice(0, TEXT_MAX * 4).replace(/[\x1c-\x1f]/g, " ");
const parentOf = (el) => el.parentElement || el.getRootNode().host || null;
const tagOf = (el) => clean(el.localName);
const rectOf = (el) => {
  const r = el.getBoundingClientRect();
  const x = Math.round(r.left);
  const y = Math.round(r.top);
  return [x, y, Math.round(r.right) - x, Math.round(r.bottom) - y];
};
const isUi = (event) => event.composedPath().includes(host);
const isIn = (event, selector) => event.composedPath().some((el) => el.matches?.(selector) && el.getRootNode() === shadow);

const send = (name, data = "") => {
  if (!app) return;
  try {
    app.notify(HOST_PORT, 0, `${name}\n${data}`);
  } catch (error) {
    return stop(error);
  }
  // Every answer has a header, so an empty one means that an earlier call trapped.
  if (app?.lastBytes === 0) stop();
};
// A broken picker must never leave the page unusable.
const stop = (error) => {
  close();
  console.error("hemostat: the picker stopped", error ?? "");
};
const sendFields = (name, ...fields) => send(name, fields.join(FIELD));

const candidate = (el) => {
  let flags = el === host ? "u" : "";
  let depth = 0;
  for (let up = el; up; up = parentOf(up)) {
    depth++;
    if (!flags && up.hasAttribute("data-hemostat-ignore")) flags = "i";
  }
  if (el === document.documentElement || el === document.body) flags += "r";
  if (!el.checkVisibility({ visibilityProperty: true })) flags += "h";
  return [idOf(el), ...rectOf(el), depth, flags].join(FIELD);
};
const sendCandidates = (list) => send("candidates", list.slice(0, CANDIDATES_MAX).map(candidate).join(RECORD));

const under = (tree, x, y, found = new Set()) => {
  for (const el of tree.elementsFromPoint(x, y)) {
    if (found.has(el)) continue;
    if (el !== host && el.shadowRoot && el.shadowRoot !== tree) under(el.shadowRoot, x, y, found);
    found.add(el);
  }
  return found;
};

const everything = function* (tree) {
  for (const el of tree.children) {
    if (el === host) continue;
    yield el;
    if (el.shadowRoot) yield* everything(el.shadowRoot);
    yield* everything(el);
  }
};

const SKIPPED_TEXT = "script,style,noscript,template,[hidden],[aria-hidden=true]";
const deepText = (el) => {
  let text = "";
  if (el.matches(SKIPPED_TEXT)) return text;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, (node) =>
    node.nodeType === 1 && node.matches(SKIPPED_TEXT) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  );
  for (let i = 0; i < NODES_MAX && text.length < TEXT_MAX && walker.nextNode(); i++) {
    if (walker.currentNode.nodeType === 3) text += `${walker.currentNode.data.slice(0, TEXT_MAX)} `;
  }
  return text;
};
const ownText = (el) => {
  let text = "";
  for (let node = el.firstChild, i = 0; node && i < NODES_MAX && text.length < TEXT_MAX; node = node.nextSibling, i++) {
    if (node.nodeType === 3) text += `${node.data.slice(0, TEXT_MAX)} `;
  }
  return text;
};
const labelOf = (el) => {
  for (const name of ["aria-label", "alt", "placeholder", "title"]) {
    const value = el.getAttribute(name);
    if (value?.trim()) return value;
  }
  return "";
};
const frameOf = (el) =>
  [tagOf(el), ownText(el), deepText(el), labelOf(el), el.getAttribute("data-hemostat")].map(clean).join(PART);
const describe = (id) => {
  const el = elementOf(id);
  if (!el?.isConnected) return [id, 0, 0, 0, 0, 0, ""].join(FIELD);
  const chain = [frameOf(el)];
  for (let up = parentOf(el); up && chain.length < CHAIN_MAX; up = parentOf(up)) {
    if (up.hasAttribute("data-hemostat")) chain.push(frameOf(up));
  }
  return [id, ...rectOf(el), 1, chain.join(FRAME)].join(FIELD);
};

const beside = (el, way) => {
  const list = [];
  if (way === "down") return [...(el.shadowRoot?.children || []), ...el.children];
  const next = { up: parentOf, left: (at) => at.previousElementSibling, right: (at) => at.nextElementSibling }[way];
  for (let at = next(el); at && list.length < CANDIDATES_MAX; at = next(at)) list.push(at);
  return list;
};

// `copy` events reach us first (window, capture), so the page can neither read nor change the text.
// This path is synchronous and also works on plain http; the async API needs a secure context.
const writeClipboard = async (text) => {
  let isWritten = false;
  const onCopy = (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    event.clipboardData.setData("text/plain", text);
    isWritten = true;
  };
  window.addEventListener("copy", onCopy, true);
  try {
    if (!document.execCommand("copy")) isWritten = false;
  } catch {
    isWritten = false;
  }
  window.removeEventListener("copy", onCopy, true);
  if (isWritten) return true;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

// The browser converts any CSS colour to sRGB; Blood only sees numbers.
const colours = new Map();
let brush = null;
const rgba = (colour) => {
  if (!colours.has(colour)) {
    brush ??= new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
    brush.clearRect(0, 0, 1, 1);
    brush.fillStyle = "#0000";
    brush.fillStyle = colour;
    brush.fillRect(0, 0, 1, 1);
    if (colours.size > 99) colours.clear();
    colours.set(colour, brush.getImageData(0, 0, 1, 1).data.join());
  }
  return colours.get(colour);
};
const marksOf = (el) => {
  const style = getComputedStyle(el);
  return [
    clean([...el.classList].join(" ")),
    THEME_VALUES.map((name) => clean(el.getAttribute(name))).join(PART),
    ...THEME_FLAGS.map((name) => (el.hasAttribute(name) ? 1 : 0)),
    clean(style.colorScheme),
    rgba(style.backgroundColor),
  ].join(FIELD);
};
const canvasColour = () => {
  const probe = document.createElement("div");
  for (const [name, value] of [["display", "none"], ["background-color", "Canvas"]]) probe.style.setProperty(name, value, "important");
  document.documentElement.append(probe);
  const colour = rgba(getComputedStyle(probe).backgroundColor);
  probe.remove();
  return colour;
};
let lastLook = "";
const look = () => {
  const html = document.documentElement;
  const now = [marksOf(html), marksOf(document.body), rgba(getComputedStyle(html).color), canvasColour()].join(RECORD);
  if (now !== lastLook) send("look", (lastLook = now));
};

const requests = {
  style(css) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    shadow.adoptedStyleSheets = [sheet];
  },
  hold(value) {
    isHolding = value === "1";
    if (isHolding) {
      pageSheet ??= new CSSStyleSheet();
      pageSheet.replaceSync(PAGE_STYLE);
      if (!document.adoptedStyleSheets.includes(pageSheet)) document.adoptedStyleSheets.push(pageSheet);
      raise();
      if (pointer) {
        hasMoved = true;
        schedule();
      }
      return;
    }
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== pageSheet);
    // The rest stays known: the "Copied" label can still open the menu of what was copied.
    for (const [id, ref] of elements) if (!ref.deref()?.isConnected) elements.delete(id);
  },
  eat() {
    current?.preventDefault();
    current?.stopImmediatePropagation();
  },
  hit(point) {
    sendCandidates([...under(document, ...point.split(",").map(Number))]);
  },
  walk(request) {
    const [id, way] = request.split(",");
    const el = elementOf(Number(id));
    sendCandidates(el ? beside(el, way) : []);
  },
  scan(request) {
    const [x, y, w, h] = request.split(",").map(Number);
    const list = [];
    for (const el of everything(document.body)) {
      const r = el.getBoundingClientRect();
      if (r.left < x + w && r.right > x && r.top < y + h && r.bottom > y) list.push(el);
    }
    sendCandidates(list);
  },
  inspect(list) {
    send("elements", list.split(",").map((id) => describe(Number(id))).join(RECORD));
  },
  measure(list) {
    const box = (id) => {
      const el = elementOf(Number(id));
      return [id, ...(el?.isConnected ? [...rectOf(el), 1] : [0, 0, 0, 0, 0])].join(FIELD);
    };
    send("boxes", list.split(",").map(box).join(RECORD));
  },
  async copy(text) {
    send("copied", (await writeClipboard(text)) ? "1" : "0");
  },
  focus(selector) {
    priorFocus ??= document.activeElement === host ? shadow.activeElement : document.activeElement;
    shadow.querySelector(selector)?.focus({ preventScroll: true });
  },
  restore() {
    if (document.activeElement === host || document.activeElement === document.body) {
      priorFocus?.focus?.({ preventScroll: true });
    }
    priorFocus = null;
  },
  size(known) {
    const [id] = known.split(",");
    const el = shadow.getElementById(id);
    if (!el) return;
    const now = [id, el.offsetWidth, el.offsetHeight];
    if (String(now) !== known) sendFields("size", ...now);
  },
  dark(value) {
    host.dataset.theme = value === "1" ? "dark" : "light";
  },
  capture() {
    try {
      shadow.getElementById("bar").setPointerCapture(barPointer);
    } catch {}
  },
};
root.addEventListener("bw-port", ({ detail }) => {
  const space = detail.indexOf(" ");
  requests[detail.slice(0, space)]?.(detail.slice(space + 1));
});

// The top layer puts the picker above the page's dialogs and popovers; the last one shown is on top.
const raise = () => {
  if (!host.isConnected) document.documentElement.append(host);
  try {
    if (host.matches(":popover-open")) host.hidePopover();
    host.showPopover();
  } catch {}
};

const pullBar = () => {
  if (barAt) sendFields("pull", ...barAt);
  barAt = null;
};

// Pointer moves and scrolls arrive faster than frames; only the newest matters.
const schedule = () => {
  frame ||= requestAnimationFrame(() => {
    frame = 0;
    pullBar();
    if (!isHolding) return;
    if (hasMoved) sendFields("move", ...pointer);
    if (hasScrolled) send("scroll");
    hasMoved = hasScrolled = false;
  });
};

const themeWatch = new MutationObserver(look);
const THEME_WATCHED = { attributeFilter: ["class", "style", ...THEME_VALUES, ...THEME_FLAGS] };
const listening = new AbortController();
const listen = (type, handler) =>
  window.addEventListener(type, (event) => event.isTrusted && handler(event), {
    capture: true,
    passive: false,
    signal: listening.signal,
  });

const at = (event) => [Math.round(event.clientX), Math.round(event.clientY)];
const dropBar = (event) => {
  if (event.pointerId !== barPointer) return;
  pullBar();
  barPointer = null;
  send("drop");
};
const press = (event) => {
  const isOurs = isUi(event);
  if (event.type === "pointerdown") {
    clearTimeout(pressTimer);
    isPressHeld = isHolding && !isOurs;
  }
  // A press that began while picking is kept from the page to its end, even if it ended the picking.
  // A click with no count comes from the keyboard, not from that press.
  const isFromPress = isPressHeld && !(event.type === "click" && event.detail === 0);
  const isKept = isFromPress || (isHolding && !isOurs);
  if (event.type === "pointerdown" && event.isPrimary) {
    sendFields("down", ...at(event), event.button, isOurs ? 1 : 0);
    if (isIn(event, "#bar")) {
      barPointer = event.pointerId;
      sendFields("grab", ...at(event), event.button, Math.round(event.timeStamp));
    }
  }
  if (event.type === "pointerup") dropBar(event);
  if (event.type === "contextmenu" && isOurs) {
    event.preventDefault();
    if (isIn(event, "#toggle")) send("barcontext");
  }
  if (isHolding) {
    if (event.type === "pointerup" && event.isPrimary) sendFields("up", ...at(event), event.shiftKey ? 1 : 0);
    if (event.type === "contextmenu") sendFields("context", ...at(event), isOurs ? 1 : 0);
  }
  if (event.type === "pointerup") pressTimer = setTimeout(() => (isPressHeld = false), 50);
  if (isKept) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
};

const placeOf = (event) => {
  const el = event.composedPath()[0];
  if (isUi(event)) return "ui";
  const isField = document.designMode === "on" || el?.isContentEditable || el?.matches?.(FIELDS);
  return isField ? "field" : "page";
};

const hasSelection = (event) => {
  const el = event.composedPath()[0];
  try {
    if (el.selectionStart !== el.selectionEnd) return true;
  } catch {}
  return String(getSelection()) !== "";
};

const start = () => {
  for (const type of PRESSES) listen(type, press);
  listen("pointermove", (event) => {
    if (!event.isPrimary) return;
    pointer = at(event);
    if (event.pointerId === barPointer) {
      barAt = [...pointer, Math.round(event.timeStamp)];
      schedule();
    }
    if (!isHolding) return;
    hasMoved = true;
    schedule();
  });
  listen("pointercancel", (event) => {
    dropBar(event);
    if (isHolding) send("cancel");
  });
  listen("keydown", (event) => {
    if (event.isComposing) return;
    current = event;
    const mods = event.shiftKey | (event.ctrlKey << 1) | (event.altKey << 2) | (event.metaKey << 3);
    sendFields("key", clean(event.key), clean(event.code), mods, event.repeat ? 1 : 0, placeOf(event), hasSelection(event) ? 1 : 0);
    current = null;
  });
  listen("keyup", (event) => {
    if (event.key === "Shift" && isHolding) send("shiftup");
    sendFields("keyup", clean(event.key), clean(event.code));
  });
  listen("blur", (event) => event.target === window && send("blur"));
  listen("focus", (event) => event.target === window && send("focus"));
  document.addEventListener("copy", () => send("pagecopy"), { signal: listening.signal });
  document.addEventListener("visibilitychange", () => document.hidden && send("hidden"), { signal: listening.signal });
  listen("scroll", () => {
    if (!isHolding) return;
    hasScrolled = true;
    schedule();
  });
  const view = () => sendFields("view", document.documentElement.clientWidth, window.innerHeight);
  listen("resize", view);
  view();
  themeWatch.observe(document.documentElement, THEME_WATCHED);
  themeWatch.observe(document.body, THEME_WATCHED);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", look, { signal: listening.signal });
  look();
  // Typing a comment or using the toolbar is not input for the page's own shortcuts and handlers.
  for (const type of [...PRESSES, "keydown", "keyup", "keypress", "input", "beforeinput", "paste", "focusin", "focusout"]) {
    host.addEventListener(type, (event) => event.stopPropagation());
  }
};

const close = () => {
  listening.abort();
  themeWatch.disconnect();
  cancelAnimationFrame(frame);
  requests.hold("0");
  isPressHeld = false;
  const closing = app;
  app = null;
  try {
    closing?.close();
  } catch {}
  host.remove();
};

// Loading a second copy of blood-dom would mount the page's islands twice, so use the page's own.
const runtime = () => {
  const own = document.querySelector('script[type="module"][src*="blood-dom"]');
  return new URL(options.runtime || own?.src || "blood-dom.min.js", options.runtime ? document.baseURI : base).href;
};

export const ready = (async () => {
  if (document.querySelector("hemostat-picker")) return null;
  host.setAttribute("popover", "manual");
  document.documentElement.append(host);
  try {
    const { mountWasm } = await import(runtime());
    app = await mountWasm(new URL(options.wasm || "hemostat.wasm", options.wasm ? document.baseURI : base).href, root, {
      state: [
        options.toolbar,
        options.contextLines,
        options.activationMode,
        options.keyHoldDuration,
        options.allowActivationInsideInput,
        /mac|iphone|ipad/i.test(navigator.platform) ? "mac" : "",
      ].map((option) => option ?? "").join("\n"),
    });
    raise();
    start();
    return { close };
  } catch (error) {
    host.remove();
    console.error("hemostat: the picker did not start", error);
    return null;
  }
})();

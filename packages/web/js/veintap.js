// The browser side of Veintap's web picker. Blood's wasm has no host imports, so it cannot hit-test,
// read rects and attributes, see keys before the page does, or write the clipboard. This file does only
// that: it reports facts, and applies the requests that come back. Every decision is in ../picker.blood.
// Development only: do not ship it.
const HOST_PORT = 20;
const [FIELD, RECORD, FRAME, PART, ATTR] = ["\x1f", "\x1e", "\x1d", "\x1c", "\x1b"];
const XHTML = "http://www.w3.org/1999/xhtml";
const TEXT_MAX = 400;
const NODES_MAX = 2000;
const ATTRS_MAX = 100;
const CHAIN_MAX = 32;
const COMMENTS_KEY = "veintap-comments";
const CANDIDATES_MAX = 2000;
// Checkboxes and buttons have no text to copy, so the shortcut still works on them.
const FIELDS =
  "input:not([type=button],[type=checkbox],[type=color],[type=file],[type=image],[type=radio],[type=range],[type=reset],[type=submit]),textarea,select,[role=textbox],[role=searchbox],[role=combobox]";
// What someone sees as one thing, whatever it is made of. So is anything with text of its own.
const WHOLES = "a[href],button,tr,summary,label,select,svg,picture,video,canvas,[role=button],[role=link],[role=tab],[role=menuitem],[role=option],[role=checkbox],[role=radio],[role=switch]";
const PRESSES =
  "pointerdown pointerup mousedown mouseup click dblclick auxclick contextmenu touchstart touchend dragstart".split(" ");
const PAGE_STYLE = "*{cursor:crosshair!important;touch-action:none!important}";
// Frames would take the pointer and send its clicks to their own page. Off while we look what is there.
const FRAME_STYLE = "iframe,frame,object,embed{pointer-events:none!important}";

// What hovering and focus can change, and how it looked when picking began.
const COLOURS = "background-color,color,border-top-color,border-right-color,border-bottom-color,border-left-color,box-shadow,opacity,filter,outline-color,outline-style,outline-width".split(",");
const HOVER_LOOK = [...COLOURS, "transform", "scale", "visibility", "display"];
const FOCUS_LOOK = [...COLOURS, "outline-offset"];
const LOOKS = "mouseenter mouseleave mouseover mouseout pointerenter pointerleave pointerover pointerout focus blur focusin focusout".split(" ");
const DRAWINGS = "svg:has(animate,animateMotion,animateTransform,set)";
const WHEEL_LINE_PX = 16;
/** A callback that asked for itself so often is a loop. */
const LOOP_RUNS = 4;

const own = new WeakSet();
/** Lets the page's `requestAnimationFrame` loops be held. Callbacks that run once are never held. */
const watchLoops = (win) => {
  const { requestAnimationFrame: request, cancelAnimationFrame: cancel } = win;
  const runs = new WeakMap();
  const held = new Map();
  const replayed = new Map();
  let running = null;
  let isAgain = false;
  let isHeld = false;
  let lastHeld = 0;
  const isLoop = (call) => runs.get(call) >= LOOP_RUNS;
  const run = (call, id, now) => {
    if (isHeld && isLoop(call)) return held.set(id, call);
    const before = [running, isAgain];
    [running, isAgain] = [call, false];
    try {
      call(now);
    } finally {
      if (!isAgain) runs.delete(call);
      [running, isAgain] = before;
    }
  };
  const ask = (call) => {
    if (typeof call !== "function" || own.has(call)) return request.call(win, call);
    // blood-web makes a new function for each frame of an island, always from the same text.
    if (running && (call === running || String(call) === String(running))) {
      isAgain = true;
      if (!isHeld) runs.set(call, (runs.get(running) ?? 0) + 1);
    }
    if (isHeld && isLoop(call)) {
      held.set(--lastHeld, call);
      return lastHeld;
    }
    const id = request.call(win, (now) => run(call, id, now));
    return id;
  };
  const drop = (id) => {
    if (held.delete(id)) return;
    cancel.call(win, replayed.get(id) ?? id);
    replayed.delete(id);
  };
  Object.assign(win, { requestAnimationFrame: ask, cancelAnimationFrame: drop });
  return {
    hold: () => (isHeld = true),
    release() {
      isHeld = false;
      for (const [id, call] of held) {
        replayed.set(id, request.call(win, (now) => (replayed.delete(id), run(call, id, now))));
      }
      held.clear();
    },
    close() {
      if (win.requestAnimationFrame === ask) win.requestAnimationFrame = request;
      if (win.cancelAnimationFrame === drop) win.cancelAnimationFrame = cancel;
    },
  };
};

/** The document or shadow root, and those of the same origin inside it that `selector` leads to. */
const treesOf = (tree, selector) => [
  tree,
  ...[...tree.querySelectorAll(selector)].flatMap((el) => [el.shadowRoot, el.localName === "iframe" && el.contentDocument].filter(Boolean).flatMap((inner) => treesOf(inner, selector))),
];
const looksOf = (selector, through, names, host) =>
  treesOf(document, through).flatMap((tree) => [...tree.querySelectorAll(selector)]).flatMap((el) => {
    if (el.contains(host) || !el.style) return [];
    const now = getComputedStyle(el);
    return [[el, names.map((name) => [name, now.getPropertyValue(name)])]];
  });
/** Writes a look into the element's own style. What the page writes there meanwhile stays. */
const pin = (el, look) => {
  const [had, text] = [el.hasAttribute("style"), el.style.cssText];
  const before = look.map(([name]) => [el.style.getPropertyValue(name), el.style.getPropertyPriority(name)]);
  for (const [name, value] of look) el.style.setProperty(name, value, "important");
  const pinned = el.style.cssText;
  const values = look.map(([name]) => el.style.getPropertyValue(name));
  return () => {
    if (el.style.cssText === pinned) el.style.cssText = text;
    else
      look.forEach(([name], i) => {
        if (el.style.getPropertyValue(name) === values[i] && el.style.getPropertyPriority(name)) el.style.setProperty(name, ...before[i]);
      });
    // Reading it first: Chromium brings back an attribute that is removed while it is out of date.
    if (!had && el.getAttribute("style") === "") el.removeAttribute("style");
  };
};

/**
 * Stops the page's animations and transitions where they are, and keeps how hovering and focus look.
 * Returns the function that lets it all go on from there, and then calls `onEnd` with what was hovered.
 */
const holdStill = (host, loops, onEnd) => {
  const undo = [];
  const letGo = () => {
    for (const step of undo.splice(0).reverse()) {
      try {
        step();
      } catch (error) {
        console.warn("veintap: a part of the page may stay still", error);
      }
    }
  };
  try {
    // All reading comes first, so that the page is laid out only once.
    const documents = treesOf(document, "iframe").filter((tree) => tree.nodeType === 9);
    const hovered = looksOf(":hover", ":hover", HOVER_LOOK, host);
    const looks = [...hovered, ...looksOf(":focus", ":focus-within", FOCUS_LOOK, host)];
    // An animation that follows the scroll has no clock to stop.
    const isPlaying = (doc) => (animation) =>
      animation.playState === "running" && animation.playbackRate !== 0 && animation.timeline === doc.timeline && animation.effect?.target?.getRootNode().host !== host;
    const animations = documents.flatMap((doc) => doc.getAnimations().filter(isPlaying(doc)));
    const drawings = documents.flatMap((doc) => [...doc.querySelectorAll(DRAWINGS)]).filter((svg) => !svg.animationsPaused());
    undo.push(() => onEnd(hovered.map(([el]) => el)));
    // `pause()` would cut an animation loose from the page's `animation-play-state` for good; a speed of 0 doesn't.
    for (const animation of animations) {
      const speed = animation.playbackRate;
      undo.push(() => animation.playbackRate === 0 && (animation.playbackRate = speed));
      animation.playbackRate = 0;
    }
    for (const svg of drawings) {
      undo.push(() => svg.unpauseAnimations());
      svg.pauseAnimations();
    }
    for (const [el, look] of looks) undo.push(pin(el, look));
    for (const loop of loops) {
      undo.push(loop.release);
      loop.hold();
    }
  } catch (error) {
    letGo();
    console.warn("veintap: the page can't be held still", error);
  }
  return letGo;
};

const base = import.meta.url;
const options = [...document.scripts].find((script) => script.src === base)?.dataset;

/**
 * Starts one picker. The page's own takes what a person does, and the whole window. A demo takes only
 * what a script does, stays inside `scope`, and gives the text to `onCopy` instead of the clipboard.
 */
export const start = async ({ scope = null, isDemo = false, onCopy, ...options }) => {
  const host = document.createElement(isDemo ? "veintap-demo" : "veintap-picker");
  const shadow = host.attachShadow({ mode: "open" });
  // While the page is held, this lies under our panels and takes the pointer, so that nothing is hovered.
  const shield = shadow.appendChild(document.createElement("div"));
  shield.className = "shield";
  const root = shadow.appendChild(document.createElement("div"));
  // By document: a frame that loads another page keeps its window.
  const loops = new Map();
  let isWatchingLoops = false;
  let letGo = null;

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
  const frameSheet = new CSSStyleSheet();
  frameSheet.replaceSync(FRAME_STYLE);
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
  const top = scope ?? document.body;
  const elementOf = (id) => (id ? elements.get(id)?.deref() : top);
  const frameOf = (doc) => (doc === document ? null : doc.defaultView?.frameElement);
  const isInPage = (el) => el.isConnected && (el.ownerDocument === document || Boolean(frameOf(el.ownerDocument)?.isConnected));

  const clean = (s) => String(s ?? "").slice(0, TEXT_MAX * 4).replace(/[\x1b-\x1f]/g, " ");
  const parentOf = (el) => {
    if (el.parentElement) return el.parentElement;
    const tree = el.getRootNode();
    return tree.host || frameOf(tree) || null;
  };
  const tagOf = (el) => clean(el.localName);
  // Blood counts from the top left of the window, or of the scope, and so does the host.
  let origin = [0, 0];
  // Where a frame's document begins in the document around it, and how much larger it is drawn.
  const insideOf = (frame) => {
    const r = frame.getBoundingClientRect();
    const style = getComputedStyle(frame);
    const px = (...names) => names.reduce((sum, name) => sum + parseFloat(style[name]), 0);
    const isWhole = style.boxSizing === "border-box";
    const wide = px("width") + (isWhole ? 0 : px("paddingLeft", "paddingRight", "borderLeftWidth", "borderRightWidth"));
    const high = px("height") + (isWhole ? 0 : px("paddingTop", "paddingBottom", "borderTopWidth", "borderBottomWidth"));
    const [scaleX, scaleY] = [r.width / wide || 1, r.height / high || 1];
    return [r.left + px("borderLeftWidth", "paddingLeft") * scaleX, r.top + px("borderTopWidth", "paddingTop") * scaleY, scaleX, scaleY];
  };
  /** Left, top, right and bottom in this window, for elements in frames too. */
  const edgesOf = (el) => {
    const r = el.getBoundingClientRect();
    let edges = [r.left, r.top, r.right, r.bottom];
    for (let frame = frameOf(el.ownerDocument); frame; frame = frameOf(frame.ownerDocument)) {
      const [x, y, scaleX, scaleY] = insideOf(frame);
      edges = edges.map((n, i) => (i % 2 ? y + n * scaleY : x + n * scaleX));
    }
    return edges;
  };
  const sizesOf = (el, unit) => {
    const [left, top, right, bottom] = edgesOf(el).map((n, i) => Math.round((n - origin[i % 2]) * unit));
    return [left, top, right - left, bottom - top];
  };
  const rectOf = (el) => sizesOf(el, 1);
  // The box to draw at, in hundredths of a pixel: x, y, width, height, whether it is in the page, and its corners.
  const boxOf = (el) => {
    if (!el || !isInPage(el)) return [0, 0, 0, 0, 0, 0];
    if (!el.checkVisibility({ visibilityProperty: true })) return [0, 0, 0, 0, 1, 0];
    const box = sizesOf(el, 100);
    const radius = getComputedStyle(el).borderTopLeftRadius;
    const corner = radius.includes("%") ? (parseFloat(radius) / 100) * Math.min(box[2], box[3]) : parseFloat(radius) * 100;
    return [...box, 1, Math.round(corner)];
  };
  const placeSheet = new CSSStyleSheet();
  let zoom = 1;
  const place = () => {
    const r = scope?.getBoundingClientRect();
    const [x, y] = r ? [r.left, r.top] : [0, 0];
    // A zoom on the page's root would enlarge everything that is drawn a second time.
    const now = document.documentElement.currentCSSZoom ?? 1;
    if (x === origin[0] && y === origin[1] && now === zoom) return;
    origin = [x, y];
    zoom = now;
    placeSheet.replaceSync(`:host{transform:translate(${x}px,${y}px)!important;zoom:${1 / zoom}!important}`);
  };
  const isUi = (event) => event.composedPath()[0] !== shield && event.composedPath().includes(host);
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
    console.error("veintap: the picker stopped", error ?? "");
  };
  // A script's questions. The answer comes at once, or after the call into Blood that is under way.
  const questions = new Map();
  let lastQuestion = 0;
  const ask = (name, list) =>
    new Promise((done) => {
      questions.set(++lastQuestion, done);
      send(name, `${lastQuestion}\n${list.map((el) => describe(idOf(el))).join(RECORD)}`);
      if (!app) done("");
    });
  const sendFields = (name, ...fields) => send(name, fields.join(FIELD));

  const candidate = (el) => {
    let flags = el === host ? "u" : "";
    let depth = 0;
    let up = el;
    for (; up && up !== scope; up = parentOf(up)) {
      depth++;
      if (!flags && up.hasAttribute("data-veintap-ignore")) flags = "i";
    }
    if (scope && !up) flags ||= "i";
    if (el === el.ownerDocument.documentElement || el === el.ownerDocument.body) flags += "r";
    if (!el.checkVisibility({ visibilityProperty: true })) flags += "h";
    const isWhole = el.matches(WHOLES) || [...el.childNodes].some((node) => node.nodeType === 3 && node.data.trim());
    return [idOf(el), ...rectOf(el), depth, flags, isWhole ? 1 : 0, clean(`${el.localName}.${el.classList[0] ?? ""}`)].join(FIELD);
  };
  const sendCandidates = (list) => send("candidates", list.slice(0, CANDIDATES_MAX).map(candidate).join(RECORD));

  const under = (tree, x, y, found = new Set()) => {
    // A shadow tree also reports what is outside it, so two of them could lead to each other for ever.
    found.add(tree);
    for (const el of tree.elementsFromPoint(x, y)) {
      if (found.has(el)) continue;
      if (el !== host && el.shadowRoot && !found.has(el.shadowRoot)) under(el.shadowRoot, x, y, found);
      const inner = el.localName === "iframe" && el.contentDocument;
      if (inner) {
        const [left, top, scaleX, scaleY] = insideOf(el);
        under(inner, (x - left) / scaleX, (y - top) / scaleY, found);
      }
      found.add(el);
    }
    return found;
  };

  /** What is at a point of the page, the innermost element first, without what keeps the pointer from it. */
  const beneath = (x, y) => {
    frameSheet.disabled = true;
    shield.style.pointerEvents = "none";
    const found = [...under(document, x, y)].filter((node) => node.nodeType === 1);
    shield.style.pointerEvents = "";
    frameSheet.disabled = false;
    return found;
  };

  const hasRoom = (way, at, size, whole, overflow, isRoot) =>
    way !== 0 && (isRoot || /auto|scroll/.test(overflow)) && (way < 0 ? at > 1 : at + size < whole - 1);
  // The shield takes the wheel too. The page itself scrolls by the browser, everything inside it by this.
  shield.addEventListener("wheel", (event) => {
    if (event.ctrlKey) return;
    const unit = [1, WHEEL_LINE_PX, window.innerHeight][event.deltaMode];
    const [left, top] = [event.deltaX * unit, event.deltaY * unit];
    for (let el = beneath(event.clientX, event.clientY)[0]; el && el !== document.scrollingElement; el = parentOf(el)) {
      const isRoot = el === el.ownerDocument.scrollingElement;
      const { overflowX, overflowY } = getComputedStyle(el);
      if (!hasRoom(top, el.scrollTop, el.clientHeight, el.scrollHeight, overflowY, isRoot) && !hasRoom(left, el.scrollLeft, el.clientWidth, el.scrollWidth, overflowX, isRoot)) continue;
      event.preventDefault();
      el.scrollBy({ left, top, behavior: "instant" });
      return;
    }
  }, { passive: false });

  // The shield kept it from the page that the pointer left these, so their tooltips would stay.
  const tellLeft = (hovered) => {
    const now = pointer && beneath(pointer[0] + origin[0], pointer[1] + origin[1])[0];
    const stays = new Set();
    for (let el = now; el; el = parentOf(el)) stays.add(el);
    const left = hovered.filter((el) => el.isConnected && !stays.has(el)).reverse();
    for (const [Kind, name] of [[PointerEvent, "pointer"], [MouseEvent, "mouse"]]) {
      left[0]?.dispatchEvent(new Kind(`${name}out`, { bubbles: true, cancelable: true, composed: true, relatedTarget: now }));
      for (const el of left) el.dispatchEvent(new Kind(`${name}leave`, { relatedTarget: now }));
    }
  };

  const everything = function* (tree) {
    for (const el of tree.children) {
      if (el === host) continue;
      yield el;
      if (el.shadowRoot) yield* everything(el.shadowRoot);
      if (el.localName === "iframe" && el.contentDocument) yield* everything(el.contentDocument);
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
    return clean(text);
  };
  const ownText = (el) => {
    let text = "";
    if (el.matches(SKIPPED_TEXT)) return text;
    for (let node = el.firstChild, i = 0; node && i < NODES_MAX && text.length < TEXT_MAX; node = node.nextSibling, i++) {
      if (node.nodeType === 3) text += `${node.data.slice(0, TEXT_MAX)} `;
    }
    return clean(text);
  };
  // Long values are cut in Blood; this only keeps a page's data URLs from being copied around.
  const attrsOf = (el) => [...el.attributes].slice(0, ATTRS_MAX).map(({ name, value }) => `${clean(name)}=${clean(value.slice(0, TEXT_MAX))}`).join(ATTR);
  const lineOf = (el) =>
    [tagOf(el), ownText(el), deepText(el), attrsOf(el), clean(el.getAttribute("data-veintap")), el.namespaceURI === XHTML ? 0 : 1].join(PART);
  const describe = (id) => {
    const el = elementOf(id);
    if (!el || !isInPage(el)) return [id, ...boxOf(null), ""].join(FIELD);
    const chain = [lineOf(el)];
    for (let up = parentOf(el); up && chain.length < CHAIN_MAX; up = parentOf(up)) {
      if (up.hasAttribute("data-veintap")) chain.push(lineOf(up));
    }
    return [id, ...boxOf(el), chain.join(FRAME)].join(FIELD);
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
    if (isDemo) return onCopy?.(text) !== false;
    let isWritten = false;
    const fill = (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      event.clipboardData.setData("text/plain", text);
      isWritten = true;
    };
    window.addEventListener("copy", fill, true);
    try {
      if (!document.execCommand("copy")) isWritten = false;
    } catch {
      isWritten = false;
    }
    window.removeEventListener("copy", fill, true);
    if (isWritten) return true;
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  };

  const contentOf = async (list, text) => String((await options.getContent(list, text)) ?? text);

  // An island may replace its nodes. The new one is found by its mark, or by its place below a mark.
  const isMarked = (el) => el.hasAttribute("data-veintap");
  const marksLike = ({ marked, tag, mark }) =>
    [...(marked?.ownerDocument ?? document).getElementsByTagName(tag)].filter((other) => other.getAttribute("data-veintap") === mark);
  const anchorOf = (el) => {
    const steps = [];
    let marked = el;
    while (marked && !isMarked(marked)) {
      steps.unshift([marked.localName, [...(marked.parentElement?.children ?? [])].indexOf(marked)]);
      marked = marked.parentElement;
    }
    if (!marked) return null;
    const anchor = { marked, tag: marked.localName, mark: marked.getAttribute("data-veintap"), steps };
    const twins = marksLike(anchor);
    return { ...anchor, place: twins.indexOf(marked), count: twins.length };
  };
  const replacementOf = (anchor) => {
    if (!anchor) return null;
    let { marked } = anchor;
    if (!marked || !isInPage(marked)) {
      const twins = marksLike(anchor);
      if (twins.length !== anchor.count) return null;
      marked = twins[anchor.place];
    }
    for (const [name, index] of anchor.steps) {
      marked = marked?.children[index];
      if (marked?.localName !== name) return null;
    }
    return marked;
  };
  const followed = (id) => {
    const el = elementOf(Number(id));
    if (el && isInPage(el)) return el;
    const next = replacementOf(anchors.get(id) ?? kept.get(id));
    if (!next) return null;
    elements.set(Number(id), new WeakRef(next));
    ids.set(next, Number(id));
    anchors.set(id, anchorOf(next));
    return next;
  };

  // While something is drawn, every frame measures last: after the page's frame callbacks and layout,
  // and just before the browser paints. Only a resize observer runs there, so a box of ours changes its
  // size in each frame. The deeper box gives a second look, after resize observers of the page.
  const anchors = new Map();
  // Where the elements of comments are, without the elements themselves: it outlives them, and the page.
  const kept = new Map();
  let tracked = "";
  let lastBoxes = "";
  let isWatching = false;
  const probe = shadow.appendChild(document.createElement("div"));
  const deepProbe = probe.appendChild(document.createElement("div")).appendChild(document.createElement("div"));
  probe.className = "probe";
  const flip = (el) => el.style.setProperty("width", el.style.width === "1px" ? "2px" : "1px");
  const follow = () => {
    if (!tracked) return;
    place();
    const boxes = tracked.split(",").map((id) => [id, ...boxOf(followed(id))].join(FIELD)).join(RECORD);
    if (boxes !== lastBoxes) send("boxes", (lastBoxes = boxes));
  };
  const probes = new ResizeObserver((entries) => {
    follow();
    if (entries.some((entry) => entry.target === probe)) flip(deepProbe);
  });
  const watchFrames = () => {
    if (isWatching) return;
    isWatching = true;
    probes.observe(probe);
    probes.observe(deepProbe);
    const next = () => {
      isWatching = Boolean(tracked && app);
      if (!isWatching) return probes.disconnect();
      flip(probe);
      requestAnimationFrame(next);
    };
    own.add(next);
    requestAnimationFrame(next);
  };

  let state = [];
  let texts = 0;
  let lastText = "";
  const elementsOf = (list) => (list ? list.split(",").map((id) => elementOf(Number(id))).filter(Boolean) : []);
  const toolbarState = () => {
    const [edge, ratio, fold, defaultAction] = state[6].split(" ");
    return { edge, ratio: ratio / 10000, collapsed: fold === "folded", enabled: state[2] === "1", defaultAction };
  };
  const sourceOf = ([, filePath, line, column, owner]) =>
    filePath ? { filePath, lineNumber: Number(line), columnNumber: Number(column), componentName: owner || null } : null;
  const detailOf = (record) => {
    const parts = record.split(PART);
    const element = elementOf(Number(parts[0])) ?? followed(parts[0]);
    if (!element) return [];
    const [id, className] = ["id", "class"].map((name) => element.getAttribute(name) || undefined);
    return [{ element, tagName: element.localName, id, className, textContent: (element.innerText ?? element.textContent).slice(0, 100), ...sourceOf(parts) }];
  };
  const tell = (name, detail) => window.dispatchEvent(new CustomEvent(`veintap:${name}`, { detail }));

  const requests = {
    state(line) {
      state = line.split(FIELD);
    },
    // Listeners may call the picker, so they run once Blood is done.
    news(item) {
      if (isDemo) return;
      const [first, ...comments] = item.split(FIELD);
      const [name, ...records] = first.split(RECORD);
      const detail = name === "toolbar-changed" ? toolbarState() : { elements: records.flatMap(detailOf) };
      if (name === "copied" || name === "copy-failed") detail.text = lastText;
      if (name === "copied" || name === "copy-failed") {
        detail.comments = comments.map((comment) => {
          const [text, ...own] = comment.split(RECORD);
          return { text, elements: own.flatMap(detailOf) };
        });
      }
      queueMicrotask(() => tell(name, detail));
    },
    answer(text) {
      const at = text.indexOf(" ");
      const id = Number(text.slice(0, at));
      questions.get(id)?.(text.slice(at + 1));
      questions.delete(id);
    },
    style(css) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      shadow.adoptedStyleSheets = [sheet, placeSheet];
    },
    hold(value) {
      isHolding = value === "1";
      if (isHolding) {
        if (!isDemo) {
          pageSheet ??= new CSSStyleSheet();
          pageSheet.replaceSync(PAGE_STYLE);
          if (!document.adoptedStyleSheets.includes(pageSheet)) document.adoptedStyleSheets.push(pageSheet, frameSheet);
        }
        raise();
        if (pointer) {
          hasMoved = true;
          schedule();
        }
        return;
      }
      texts++;
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== pageSheet && sheet !== frameSheet);
      // The rest stays known: the "Copied" label can still open the menu of what was copied.
      for (const [id, ref] of elements) if (!ref.deref()?.isConnected && !anchors.has(String(id))) elements.delete(id);
    },
    loops() {
      isWatchingLoops = true;
      enterFrames();
    },
    freeze(value) {
      if (value === "1") enterFrames();
      letGo?.();
      letGo = value === "1" ? holdStill(host, loops.values(), tellLeft) : null;
      shield.classList.toggle("on", Boolean(letGo));
    },
    eat() {
      current?.preventDefault();
      current?.stopImmediatePropagation();
    },
    hit(point) {
      const [x, y] = point.split(",").map(Number);
      sendCandidates(beneath(x + origin[0], y + origin[1]));
    },
    walk(request) {
      const [id, way] = request.split(",");
      const el = elementOf(Number(id));
      sendCandidates(el ? beside(el, way) : []);
    },
    scan(request) {
      const [x, y, w, h] = request.split(",").map(Number);
      const list = [];
      for (const el of everything(top)) {
        const [left, top, width, height] = rectOf(el);
        if (left < x + w && left + width > x && top < y + h && top + height > y) list.push(el);
      }
      sendCandidates(list);
    },
    inspect(list) {
      send("elements", list.split(",").map((id) => describe(Number(id))).join(RECORD));
    },
    track(list) {
      if (list === tracked) return;
      tracked = list;
      lastBoxes = "";
      for (const id of anchors.keys()) if (!list.split(",").includes(id)) anchors.delete(id);
      if (list) {
        for (const id of list.split(",")) if (!anchors.has(id)) anchors.set(id, anchorOf(followed(id)));
        watchFrames();
      }
    },
    async copy(text) {
      const mine = ++texts;
      lastText = text;
      let isWritten = false;
      try {
        if (options.getContent) {
          lastText = await contentOf(elementsOf(state[4]), text);
          // Picking ended meanwhile, so nothing may be written any more.
          if (mine !== texts) return;
        }
        isWritten = lastText !== "" && (await writeClipboard(lastText));
      } catch (error) {
        console.warn("veintap: getContent failed", error);
      }
      send("copied", isWritten ? "1" : "0");
    },
    // An address on this server is its own "open in editor" request; any other is a link to an editor.
    open(url) {
      if (url.startsWith("/")) {
        const fail = (reason) => {
          console.warn(`veintap: couldn't open ${url}: ${reason}`);
          send("openfailed");
        };
        fetch(url).then((response) => response.ok || fail(response.status), fail);
        return;
      }
      const link = document.createElement("a");
      link.href = url;
      if (/^https?:/i.test(url)) Object.assign(link, { target: "_blank", rel: "noopener noreferrer" });
      link.click();
    },
    focus(selector) {
      if (isDemo) return;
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
    // For this tab only. A page without storage, such as a sandboxed frame, keeps them while it is open.
    keep(text) {
      const list = text.slice(0, text.indexOf("\n")).split(",").filter(Boolean);
      const places = list.map((id) => [id, anchorOf(followed(id)) ?? kept.get(id)]).filter(([, place]) => place);
      kept.clear();
      for (const [id, place] of places) kept.set(id, { ...place, marked: null });
      try {
        if (text.endsWith("\n")) sessionStorage.removeItem(COMMENTS_KEY);
        else sessionStorage.setItem(COMMENTS_KEY, JSON.stringify({ text, places: [...kept], lastId }));
      } catch {}
    },
    reveal(id) {
      followed(id)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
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
    place();
    if (isDemo) return;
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

  const listening = new AbortController();
  const listen = (type, handler, win = window) =>
    win.addEventListener(type, (event) => event.isTrusted !== isDemo && handler(event), {
      capture: true,
      passive: false,
      signal: listening.signal,
    });

  const at = (event) => [Math.round(event.clientX - origin[0]), Math.round(event.clientY - origin[1])];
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
    const isField = (el?.ownerDocument ?? document).designMode === "on" || el?.isContentEditable || el?.matches?.(FIELDS);
    return isField ? "field" : "page";
  };

  const hasSelection = (event) => {
    const el = event.composedPath()[0];
    try {
      if (el.selectionStart !== el.selectionEnd) return true;
    } catch {}
    return String((el.ownerDocument?.defaultView ?? window).getSelection()) !== "";
  };

  /** What a window with the focus hears first: the page's own, and that of each frame of the same origin. */
  const listenToKeys = (win) => {
    listen("keydown", (event) => {
      if (event.isComposing || (isDemo && !isHolding)) return;
      current = event;
      const mods = event.shiftKey | (event.ctrlKey << 1) | (event.altKey << 2) | (event.metaKey << 3);
      sendFields("key", clean(event.key), clean(event.code), mods, event.repeat ? 1 : 0, placeOf(event), hasSelection(event) ? 1 : 0);
      current = null;
    }, win);
    listen("keyup", (event) => {
      if (event.key === "Shift" && isHolding) send("shiftup");
      sendFields("keyup", clean(event.key), clean(event.code));
    }, win);
    // What the pointer and the focus do while picking is not meant for the page.
    for (const type of LOOKS) listen(type, (event) => letGo && event.target !== win && !isUi(event) && event.stopImmediatePropagation(), win);
    if (isDemo) return;
    const { signal } = listening;
    win.addEventListener("blur", (event) => event.target === win && send("blur"), { capture: true, signal });
    win.document.addEventListener("copy", () => send("pagecopy"), { signal });
    // Not on the window: a load never gets there.
    win.document.addEventListener("load", (event) => event.target.localName === "iframe" && enterFrames(), { capture: true, signal });
  };
  const entered = new WeakSet([document]);
  /** Listens in frames that are new, and minds their loops. */
  const enterFrames = () => {
    if (isDemo) return;
    for (const doc of loops.keys()) if (doc !== document && doc.defaultView?.document !== doc) loops.delete(doc);
    for (const doc of treesOf(document, "iframe")) {
      const win = doc.defaultView;
      if (!win) continue;
      if (!entered.has(doc)) listenToKeys(win);
      entered.add(doc);
      if (isWatchingLoops && !loops.has(doc)) loops.set(doc, watchLoops(win));
    }
  };

  /** The comments of this tab from before the page was loaded. Their elements are looked for once they are needed. */
  const restoreComments = () => {
    try {
      const { text, places, lastId: last } = JSON.parse(sessionStorage.getItem(COMMENTS_KEY));
      for (const [id, place] of places) kept.set(id, place);
      lastId = Math.max(lastId, last);
      send("kept", text);
    } catch {}
  };

  const listenToPage = () => {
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
    listenToKeys(window);
    enterFrames();
    const watch = (target, type, handler) => target.addEventListener(type, handler, { capture: true, passive: true, signal: listening.signal });
    if (!isDemo) {
      watch(window, "focus", (event) => event.target === window && send("focus"));
      watch(document, "visibilitychange", () => document.hidden && send("hidden"));
    }
    watch(window, "scroll", () => {
      place();
      if (!isHolding) return;
      hasScrolled = true;
      schedule();
    });
    const view = () => {
      place();
      sendFields("view", ...(scope ? rectOf(scope).slice(2) : [document.documentElement.clientWidth, window.innerHeight]));
    };
    watch(window, "resize", view);
    if (scope) {
      const sizes = new ResizeObserver(view);
      sizes.observe(scope);
      listening.signal.addEventListener("abort", () => sizes.disconnect());
    }
    view();
    // Typing a comment or using the toolbar is not input for the page's own shortcuts and handlers.
    for (const type of [...PRESSES, "keydown", "keyup", "keypress", "input", "beforeinput", "paste", "focusin", "focusout"]) {
      host.addEventListener(type, (event) => event.stopPropagation());
    }
  };

  const close = () => {
    for (const { defaultView: win } of treesOf(document, "iframe").filter((tree) => tree.nodeType === 9)) if (win?.__VEINTAP__ === api) delete win.__VEINTAP__;
    listening.abort();
    cancelAnimationFrame(frame);
    requests.hold("0");
    requests.freeze("0");
    // The window of a page that has gone may belong to another origin now.
    for (const [doc, loop] of loops) if (doc.defaultView) loop.close();
    loops.clear();
    isPressHeld = false;
    const closing = app;
    app = null;
    try {
      closing?.close();
    } catch {}
    for (const done of questions.values()) done("");
    questions.clear();
    host.remove();
  };

  // Loading a second copy of blood-dom would mount the page's islands twice, so use the page's own.
  const runtime = () => {
    const own = document.querySelector('script[type="module"][src*="blood-dom"]');
    return new URL(options.runtime || own?.src || "blood-dom.min.js", options.runtime ? document.baseURI : base).href;
  };

  const optionLines = () =>
    [
      options.toolbar,
      options.contextLines,
      options.activationMode,
      options.keyHoldDuration,
      options.allowActivationInsideInput,
      /mac|iphone|ipad/i.test(navigator.platform) ? "mac" : "",
      isDemo ? "demo" : "",
      options.editorUrl,
      options.freezes,
    ].map((option) => String(option ?? "").replaceAll("\n", "")).join("\n");

  const listed = (elements) => (elements?.nodeType ? [elements] : [...(elements ?? [])]).filter((el) => el?.nodeType === 1 && isInPage(el));
  // Frozen: the scripts of a page share it.
  const api = Object.freeze({
    host,
    close,
    dispose: close,
    activate: () => send("activate"),
    comment: () => send("activate", "comment"),
    deactivate: () => send("deactivate"),
    toggle: () => send(isHolding ? "deactivate" : "activate"),
    reset: () => send("reset"),
    isActive: () => isHolding,
    isEnabled: () => state[2] === "1",
    setEnabled: (isOn) => send("enable", isOn ? "1" : "0"),
    /** Copies one element or several without showing anything, and tells whether it worked. */
    async copyElement(elements) {
      const list = listed(elements);
      if (!list.length) return false;
      const text = await ask("text", list);
      try {
        const content = options.getContent && text ? await contentOf(list, text) : text;
        return content !== "" && Boolean(app) && (await writeClipboard(content));
      } catch (error) {
        console.warn("veintap: getContent failed", error);
        return false;
      }
    },
    /** What a copy of these elements would put on the clipboard. */
    getText: async (elements) => {
      const list = listed(elements);
      return list.length ? ask("text", list) : "";
    },
    getSource: async (element) => {
      const list = listed(element);
      return list.length ? sourceOf((await ask("source", list.slice(0, 1))).split(PART)) : null;
    },
    getState: () => {
      const [mode, isCopying, , target, group, drag] = state;
      const [x, y, width, height] = drag.split(",").map(Number);
      return {
        isActive: isHolding,
        isDragging: mode === "dragging",
        isCopying: isCopying === "1",
        isCommenting: mode === "commenting",
        isMenuOpen: mode === "menu",
        targetElement: target === "0" ? null : (elementOf(Number(target)) ?? null),
        elements: elementsOf(group),
        dragBounds: mode === "dragging" ? { x, y, width, height } : null,
        toolbarState: toolbarState(),
      };
    },
    getToolbarState: toolbarState,
    setToolbarState(change) {
      const next = { ...toolbarState(), ...change };
      const isFolded = change.collapsed ?? (change.enabled === undefined ? next.collapsed : !change.enabled);
      send("bar", [next.edge, Math.round(next.ratio * 10000), isFolded ? "folded" : "open", next.defaultAction].join(" "));
    },
    /** Calls back after each change; returns the function that ends this. */
    onToolbarStateChange(callback) {
      const listener = ({ detail }) => callback(detail);
      window.addEventListener("veintap:toolbar-changed", listener);
      return () => window.removeEventListener("veintap:toolbar-changed", listener);
    },
    setOptions(change) {
      Object.assign(options, change);
      send("options", optionLines());
    },
  });

  // A second start gets the first one's picker.
  if (document.querySelector(host.localName)) return isDemo ? null : (window.__VEINTAP__ ?? null);
  if (isDemo) {
    // Out of reach for the visitor's pointer, keyboard and screen reader; scripts still reach it.
    host.setAttribute("inert", "");
    host.setAttribute("data-veintap-ignore", "");
  } else host.setAttribute("popover", "manual");
  document.documentElement.append(host);
  try {
    const { mountWasm } = await import(runtime());
    app = await mountWasm(new URL(options.wasm || "veintap.wasm", options.wasm ? document.baseURI : base).href, root, {
      state: optionLines(),
    });
    raise();
    listenToPage();
    if (!isDemo) {
      restoreComments();
      window.__VEINTAP__ = api;
      tell("init", api);
    }
    return api;
  } catch (error) {
    host.remove();
    console.error("veintap: the picker did not start", error);
    return null;
  }
};

/** In a frame of a page that has the picker, that one also picks here. */
const outerPicker = () => {
  try {
    for (let win = window; win !== win.parent; ) {
      win = win.parent;
      if (win.__VEINTAP__) return win.__VEINTAP__;
      const isComing = !win.__VEINTAP_DISABLED__ && [...win.document.scripts].some((script) => script.src === base);
      if (isComing) return new Promise((done) => win.addEventListener("veintap:init", ({ detail }) => done(detail), { once: true }));
    }
  } catch {
    // A page of another origin is around this one.
  }
  return null;
};
const begin = async () => {
  const outer = await outerPicker();
  if (outer) window.__VEINTAP__ = outer;
  return outer ?? start({ ...options });
};

// Loaded for a demo, the module waits for `start`.
export const ready = new URL(base).searchParams.has("demo") || window.__VEINTAP_DISABLED__ ? null : begin();

// The browser side of Veintap's web picker. Blood's wasm has no host imports, so it cannot hit-test,
// read rects and attributes, see keys before the page does, or write the clipboard. This file does only
// that: it reports facts, and applies the requests that come back. Every decision is in ../picker.blood.
// Development only: do not ship it.
import { start as startProgram } from "./page.js";

const HOST_PORT = 20;
const [FIELD, RECORD, PART] = ["\x1f", "\x1e", "\x1c"];
const TEXT_MAX = 400;
const COMMENTS_KEY = "veintap-comments";
// Checkboxes and buttons have no text to copy, so the shortcut still works on them.
const FIELDS =
  "input:not([type=button],[type=checkbox],[type=color],[type=file],[type=image],[type=radio],[type=range],[type=reset],[type=submit]),textarea,select,[role=textbox],[role=searchbox],[role=combobox]";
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

  const placeSheet = new CSSStyleSheet();
  // The program in ../../hands. It reads elements, and names them by number. `x` and `y` are where the picker counts from:
  // the top left of the window, or of the scope.
  const hands = { host, scope, shield, frameSheet, placeSheet };
  const isInPage = (el) => el.isConnected && (el.ownerDocument === document || Boolean(el.ownerDocument.defaultView?.frameElement?.isConnected));
  const clean = (s) => String(s ?? "").slice(0, TEXT_MAX * 4).replace(/[\x1b-\x1f]/g, " ");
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
      send(name, `${lastQuestion}\n${hands.describe(list)}`);
      if (!app) done("");
    });
  const sendFields = (name, ...fields) => send(name, fields.join(FIELD));

  const hasRoom = (way, at, size, whole, overflow, isRoot) =>
    way !== 0 && (isRoot || /auto|scroll/.test(overflow)) && (way < 0 ? at > 1 : at + size < whole - 1);
  // The shield takes the wheel too. The page itself scrolls by the browser, everything inside it by this.
  shield.addEventListener("wheel", (event) => {
    if (event.ctrlKey) return;
    const unit = [1, WHEEL_LINE_PX, window.innerHeight][event.deltaMode];
    const [left, top] = [event.deltaX * unit, event.deltaY * unit];
    for (let el = hands.beneath(event.clientX, event.clientY)[0]; el && el !== document.scrollingElement; el = hands.parentOf(el)) {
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
    const now = pointer && hands.beneath(pointer[0] + hands.x, pointer[1] + hands.y)[0];
    const stays = new Set();
    for (let el = now; el; el = hands.parentOf(el)) stays.add(el);
    const left = hovered.filter((el) => el.isConnected && !stays.has(el)).reverse();
    for (const [Kind, name] of [[PointerEvent, "pointer"], [MouseEvent, "mouse"]]) {
      left[0]?.dispatchEvent(new Kind(`${name}out`, { bubbles: true, cancelable: true, composed: true, relatedTarget: now }));
      for (const el of left) el.dispatchEvent(new Kind(`${name}leave`, { relatedTarget: now }));
    }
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

  // While something is drawn, every frame measures last: after the page's frame callbacks and layout,
  // and just before the browser paints. Only a resize observer runs there, so a box of ours changes its
  // size in each frame. The deeper box gives a second look, after resize observers of the page.
  let tracked = "";
  let lastBoxes = "";
  let isWatching = false;
  const probe = shadow.appendChild(document.createElement("div"));
  const deepProbe = probe.appendChild(document.createElement("div")).appendChild(document.createElement("div"));
  probe.className = "probe";
  const flip = (el) => el.style.setProperty("width", el.style.width === "1px" ? "2px" : "1px");
  const follow = () => {
    if (!tracked) return;
    const boxes = hands.boxes(tracked);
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
  const elementsOf = (list) => (list ? list.split(",").map(hands.elementOf).filter(Boolean) : []);
  const toolbarState = () => {
    const [edge, ratio, fold, defaultAction] = state[6].split(" ");
    return { edge, ratio: ratio / 10000, collapsed: fold === "folded", enabled: state[2] === "1", defaultAction };
  };
  const sourceOf = ([, filePath, line, column, owner]) =>
    filePath ? { filePath, lineNumber: Number(line), columnNumber: Number(column), componentName: owner || null } : null;
  const detailOf = (record) => {
    const parts = record.split(PART);
    const element = hands.elementOf(parts[0]) ?? hands.followed(parts[0]);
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
      hands.forget();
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
      send("candidates", hands.hit(x + hands.x, y + hands.y));
    },
    walk(request) {
      send("candidates", hands.walk(...request.split(",")));
    },
    scan(request) {
      send("candidates", hands.scan(...request.split(",").map(Number)));
    },
    inspect(list) {
      send("elements", hands.inspect(list));
    },
    track(list) {
      if (list === tracked) return;
      tracked = list;
      lastBoxes = "";
      hands.track(list);
      if (list) watchFrames();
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
      const places = hands.keep(text.slice(0, text.indexOf("\n")));
      try {
        if (text.endsWith("\n")) sessionStorage.removeItem(COMMENTS_KEY);
        else sessionStorage.setItem(COMMENTS_KEY, JSON.stringify({ text, ...JSON.parse(places) }));
      } catch {}
    },
    reveal(id) {
      hands.followed(id)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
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
    hands.place();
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

  const at = (event) => [Math.round(event.clientX - hands.x), Math.round(event.clientY - hands.y)];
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
      const saved = JSON.parse(sessionStorage.getItem(COMMENTS_KEY));
      if (!saved) return;
      hands.restore(saved);
      send("kept", saved.text);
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
      hands.place();
      if (!isHolding) return;
      hasScrolled = true;
      schedule();
    });
    const view = () => {
      hands.place();
      sendFields("view", ...(scope ? [Math.round(scope.getBoundingClientRect().right - hands.x), Math.round(scope.getBoundingClientRect().bottom - hands.y)] : [document.documentElement.clientWidth, window.innerHeight]));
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
        targetElement: target === "0" ? null : (hands.elementOf(target) ?? null),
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
    await startProgram(new URL("hands.wasm", base), stop, hands);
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

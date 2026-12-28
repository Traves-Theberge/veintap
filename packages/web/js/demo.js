// A scripted demo of the picker: the real one, driven by events that this file makes up. It follows
// React Grab's demo driver, so a storyboard written for one reads the same for the other.
// A visitor's own input never reaches it, and nothing is stored or put on the clipboard.
import { start } from "./veintap.js?demo";

const TIP_X_PX = 5;
const TIP_Y_PX = 4;
const FADE_MS = 300;
const PULSE_MS = 220;
const PULSE_MIN_SCALE = 0.8;
const LETTER_MS = 55;
const POINTER =
  '<svg width="19" height="26" viewBox="0 0 19 26" fill="none"><path fill="#fff" fill-rule="evenodd" d="M5.501 4.2601L13.884 12.6611C14.937 13.7171 14.19 15.5191 12.699 15.5191L11.475 15.519L12.6908 18.4067C12.9038 18.9127 12.9068 19.4727 12.6998 19.9817C12.4918 20.4917 12.0978 20.8897 11.5898 21.1027C11.3338 21.2097 11.0658 21.2637 10.7918 21.2637C9.9608 21.2637 9.2158 20.7687 8.8938 20.0027L7.616 16.965L6.784 17.7031C5.703 18.6591 4 17.8921 4 16.4481V4.8811C4 4.0971 4.947 3.7051 5.501 4.2601Z"/><path fill="#000" fill-rule="evenodd" d="M4.99951 5.5292C4.99951 5.3982 5.15851 5.3322 5.25051 5.4252L13.1585 13.3502C13.5895 13.7822 13.2835 14.5192 12.6735 14.5192L9.96951 14.5177L11.7691 18.7936C11.9961 19.3336 11.7421 19.9546 11.2031 20.1806C10.6621 20.4076 10.0421 20.1546 9.81611 19.6156L7.99851 15.2917L6.13851 16.9392C5.72251 17.3072 5.08063 17.0507 5.00655 16.5274L4.99951 16.4262V5.5292Z"/></svg>';

const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

let isTaken = false;

/**
 * Starts a demo inside `container`, where the hand is drawn; every point counts from its top left.
 * `scopeContainer` narrows what can be picked. `onCopy(text)` gets what a copy would put on the
 * clipboard; return false to show a failed one. `wasm` and `runtime` are addresses, as for the picker.
 */
export const createGrabDemo = async ({ container, scopeContainer = container, onCopy, ...options }) => {
  if (isTaken) throw new Error("veintap: one demo at a time; dispose of the other one first");
  isTaken = true;
  const api = await start({ ...options, scope: scopeContainer, isDemo: true, onCopy });
  if (!api) {
    isTaken = false;
    throw new Error("veintap: the demo's picker did not start");
  }
  const isPromoted = getComputedStyle(container).position === "static";
  if (isPromoted) container.style.position = "relative";

  const hand = document.createElement("div");
  hand.setAttribute("aria-hidden", "true");
  hand.setAttribute("data-veintap-ignore", "");
  Object.assign(hand.style, {
    position: "absolute", top: "0", left: "0", pointerEvents: "none", zIndex: "2147483647", opacity: "0",
    transition: `opacity ${FADE_MS}ms ease`, willChange: "transform", filter: "drop-shadow(0 0 2px rgb(0 0 0 / .25))",
  });
  hand.innerHTML = POINTER;
  container.append(hand);

  const point = { x: 0, y: 0 };
  let scale = 1;
  let buttons = 0;
  let frame = 0;
  let timer = 0;
  let resolveStep = null;
  // Cancelling resolves the step under way; the number tells what waited for it not to go on.
  let run = 0;

  const show = () => {
    hand.style.transform = `translate3d(${point.x - TIP_X_PX}px,${point.y - TIP_Y_PX}px,0) scale(${scale})`;
  };
  const targetAt = (x, y) => document.elementFromPoint(x, y) ?? document.body;
  const clientPoint = () => {
    const box = container.getBoundingClientRect();
    return [box.left + point.x, box.top + point.y];
  };
  const dispatch = (type, target, [clientX, clientY]) =>
    target.dispatchEvent(
      new PointerEvent(type, {
        clientX, clientY, buttons, pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true, cancelable: true, composed: true,
      }),
    );
  const send = (type) => {
    const at = clientPoint();
    dispatch(type, targetAt(...at), at);
  };
  const setCursorPosition = (x, y) => {
    point.x = x;
    point.y = y;
    show();
  };
  const syncPointer = () => send("pointermove");

  const settle = () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    const resolve = resolveStep;
    resolveStep = null;
    resolve?.();
  };
  const cancel = () => {
    run++;
    settle();
    buttons = 0;
    scale = 1;
    show();
  };
  const wait = (ms) => {
    settle();
    return new Promise((resolve) => {
      resolveStep = resolve;
      timer = setTimeout(settle, ms);
    });
  };
  const animate = (ms, draw) => {
    settle();
    return new Promise((resolve) => {
      resolveStep = resolve;
      const from = performance.now();
      const step = (now) => {
        const t = ms <= 0 ? 1 : Math.min(1, Math.max(0, (now - from) / ms));
        draw(t);
        if (t < 1) frame = requestAnimationFrame(step);
        else settle();
      };
      frame = requestAnimationFrame(step);
    });
  };

  const moveCursor = async (x, y, ms, held = 0) => {
    const mine = run;
    const from = { ...point };
    buttons = held;
    await animate(ms, (t) => {
      setCursorPosition(from.x + (x - from.x) * ease(t), from.y + (y - from.y) * ease(t));
      // The picker only reads the place, so a glide needs no hit test for each frame.
      dispatch("pointermove", container, clientPoint());
    });
    if (mine === run) syncPointer();
  };
  const pulseCursor = (ms = PULSE_MS) =>
    animate(ms, (t) => {
      scale = 1 - (1 - PULSE_MIN_SCALE) * Math.sin(t * Math.PI);
      show();
    });
  const press = () => {
    buttons = 1;
    send("pointerdown");
  };
  const release = () => {
    buttons = 0;
    send("pointerup");
  };
  const click = async (x, y) => {
    const mine = run;
    setCursorPosition(x, y);
    syncPointer();
    await pulseCursor();
    if (mine !== run) return;
    press();
    release();
  };
  const drag = async (x, y, ms) => {
    const mine = run;
    press();
    await moveCursor(x, y, ms, 1);
    if (mine === run) release();
  };

  const pressKey = (key, target = targetAt(...clientPoint()), { altKey = false, shiftKey = false } = {}) => {
    for (const type of ["keydown", "keyup"]) {
      target.dispatchEvent(new KeyboardEvent(type, { key, altKey, shiftKey, bubbles: true, cancelable: true, composed: true }));
    }
  };
  const setInputValue = (input, value) => {
    // A framework may have put its own setter on the element.
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value").set.call(input, value);
    input.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, data: value }));
  };
  const typeText = async (text, target, letterMs = LETTER_MS) => {
    const mine = run;
    for (const letter of text) {
      if (mine !== run) return;
      setInputValue(target, target.value + letter);
      await wait(letterMs);
    }
  };

  const centerOf = (el) => {
    const outer = container.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return { x: box.left - outer.left + box.width / 2, y: box.top - outer.top + box.height / 2 };
  };

  let isDisposed = false;
  const dispose = () => {
    if (isDisposed) return;
    isDisposed = true;
    cancel();
    hand.remove();
    if (isPromoted) container.style.position = "";
    api.close();
    isTaken = false;
  };

  return {
    api: {
      activate: api.activate,
      comment: api.comment,
      deactivate: api.deactivate,
      reset: api.reset,
      isActive: api.isActive,
      dispose,
    },
    showCursor: () => (hand.style.opacity = "1"),
    setCursorPosition,
    moveCursor,
    pulseCursor,
    click,
    drag,
    pressKey,
    typeText,
    setInputValue,
    syncPointer,
    centerOf,
    getInput: () => api.host.shadowRoot.querySelector("#comment"),
    wait,
    cancel,
    dispose,
  };
};

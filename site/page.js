// The site's own JavaScript: only what its Blood islands can't do, because wasm can't reach the page
// outside its island, the frame of the staged demo, the picker's copy event, or a clock.
const page = document.documentElement;
page.dataset.js = "";

// An input event is how a page can hand an island a string.
const tell = (selector, text) => {
  const inbox = document.querySelector(selector);
  if (!inbox) return;
  inbox.value = text;
  inbox.dispatchEvent(new Event("input", { bubbles: true }));
};

// The pool under the footer moves with the pointer; an island hears only what happens inside it.
document.querySelector("#pool").addEventListener("pointermove", ({ clientX }) => tell("#stir", String(clientX)));

// blood-web marks its copy button only by an attribute, which a screen reader does not hear.
for (const copy of document.querySelectorAll("[data-bw-copy]")) {
  new MutationObserver(() => {
    document.querySelector("#copy-status").textContent = copy.dataset.copied ? "Copied to clipboard" : "";
  }).observe(copy, { attributeFilter: ["data-copied"] });
}

if (document.querySelector("#clock-in")) {
  const tick = () => {
    const now = new Date();
    tell("#clock-in", String(now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds()));
    setTimeout(tick, 1000 - now.getMilliseconds());
  };
  tick();
}

// The picker hides its copy event from the page and sets the text on it afterwards. This listener was
// added first, so it sees the event and can note the text as the picker sets it. Nothing else on this
// page sets clipboard data, so an ordinary copy is never shown.
if (document.querySelector("#copied-in")) {
  addEventListener(
    "copy",
    ({ clipboardData }) => {
      clipboardData.setData = (type, text) => {
        DataTransfer.prototype.setData.call(clipboardData, type, text);
        tell("#copied-in", text);
      };
    },
    { capture: true },
  );
}

// The film goes on in the other theme's colours when the theme changes; the one now hidden would still be heard.
const films = [...document.querySelectorAll(".film video")];
new MutationObserver(() => {
  const playing = films.find((film) => !film.paused);
  const shown = films.find((film) => film.checkVisibility());
  if (!playing || playing === shown) return;
  playing.pause();
  shown.currentTime = playing.currentTime;
  // If the browser refuses, its own controls are there.
  shown.play().catch(() => {});
}).observe(page, { attributeFilter: ["data-theme"] });

// The guide's clips: a video loads near the window, over its still, and plays only while it is seen.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
for (const clip of document.querySelectorAll("[data-clip]")) {
  const button = clip.querySelector("button");
  let video;
  let isNear = false;
  let isSeen = false;
  const pause = (isPaused) => {
    clip.classList.toggle("is-paused", isPaused);
    button.setAttribute("aria-label", isPaused ? "Play the clip" : "Pause the clip");
  };
  const run = () => {
    if (!isSeen || document.hidden || clip.classList.contains("is-paused")) return video?.pause();
    // A browser may want a click first, and then the button is there for it.
    video?.play().catch(({ name }) => name === "NotAllowedError" && pause(true));
  };
  const unload = () => {
    video?.remove();
    video = undefined;
    button.hidden = true;
    clip.classList.remove("is-loaded");
  };
  const load = () => {
    if (video || !isNear || calm.matches) return;
    video = Object.assign(document.createElement("video"), { src: clip.dataset.clip, muted: true, loop: true, playsInline: true, preload: "auto", tabIndex: -1 });
    // The still's text says what it shows.
    video.setAttribute("aria-hidden", "true");
    video.addEventListener("loadeddata", () => {
      clip.classList.add("is-loaded");
      button.hidden = false;
    });
    video.addEventListener("error", () => {
      near.disconnect();
      unload();
    });
    button.before(video);
    run();
  };
  button.addEventListener("click", () => {
    pause(!clip.classList.contains("is-paused"));
    run();
  });
  const near = new IntersectionObserver(([{ isIntersecting }]) => {
    isNear = isIntersecting;
    load();
  }, { rootMargin: "400px" });
  near.observe(clip);
  new IntersectionObserver(([{ isIntersecting }]) => {
    isSeen = isIntersecting;
    run();
  }, { threshold: 0.25 }).observe(clip);
  document.addEventListener("visibilitychange", run);
  calm.addEventListener("change", () => (calm.matches ? unload() : load()));
}

// See `shade` in demo/film.blood. The first WebGL context waits for the browser's graphics process, and a
// shader for its compiler, so both are done in a worker first. The browser keeps the result for blood-gpu.
const compile = ({ data }) => {
  try {
    const gl = new OffscreenCanvas(1, 1).getContext("webgl2", { antialias: false, depth: false, premultipliedAlpha: true });
    const program = gl.createProgram();
    [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach((kind, at) => {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, data[at]);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    });
    gl.linkProgram(program);
    gl.getProgramParameter(program, gl.LINK_STATUS);
  } finally {
    postMessage("");
    close();
  }
};
const shade = (sources) =>
  new Promise((done) => {
    const worker = new Worker(`data:text/javascript,${encodeURIComponent(`onmessage = ${compile}`)}`);
    // Without this the shader is only slower, so a browser that can't do it says nothing.
    worker.onerror = (event) => (event.preventDefault(), done());
    worker.onmessage = done;
    worker.postMessage(sources);
  });
for (const [canvas, inbox] of [["#flood", "#stir"], ["#blood", "#told"]]) {
  document.querySelector(canvas)?.addEventListener("bw-port", async ({ detail }) => {
    await shade(detail.split("\n//----\n"));
    tell(inbox, "shaded");
  });
}

// The staged demos: Blood says what the hand does, and the picker's own demo driver does it. That driver
// has one hand, so the stages take turns with it.
const waiting = [];
let driver;
let current;
// Whose turn it will be once the changes under way are done.
let chosen;
let work = Promise.resolve();
const change = (next) => {
  chosen = next;
  work = work.then(async () => {
    if (next === current) return next?.tell("ready");
    const last = current;
    current = undefined;
    last?.demo?.dispose();
    if (last?.isTold) last.tell("lost");
    if (!next) return;
    current = next;
    const { createGrabDemo } = await driver;
    next.demo = await createGrabDemo({
      // The hand is drawn in here, so it must not be an element that blood-web redraws.
      container: next.stage.closest(".staged"),
      scopeContainer: next.stage.querySelector(".window"),
      onCopy: (text) => next.tell(`copied\n${text}`),
    });
    // The hand is on the page, and the picker's menu would be over it.
    document.body.before(document.querySelector("veintap-demo"));
    next.isTold = true;
    next.tell("ready");
  }).catch((error) => {
    current = chosen = undefined;
    next?.tell("gone");
    console.error("veintap: the demo did not start", error);
  });
};
const drop = (one) => {
  const at = waiting.indexOf(one);
  if (at >= 0) waiting.splice(at, 1);
};
/** How far a stage is from the middle of the window. */
const away = ({ stage }) => {
  const { top, height } = stage.getBoundingClientRect();
  return Math.abs(top + height / 2 - innerHeight / 2);
};
// Whoever scrolls to a stage wants to see that one, and not wait for the end of another.
const preferNearest = () => {
  const [best] = waiting.filter((one) => !one.hasPlayed).toSorted((a, b) => away(a) - away(b));
  if (!best || (chosen && away(best) > away(chosen) - 40)) return;
  drop(best);
  change(best);
};
const all = [];
addEventListener("scrollend", () => {
  for (const one of all) one.hasPlayed = false;
  preferNearest();
});
const direct = (stage, inbox) => {
  const one = { stage, tell: (text) => tell(inbox, text) };
  const at = (where) => {
    if (where === "rest") return [stage.clientWidth * 0.28, Math.min(stage.clientHeight * 0.72, 300)];
    return Object.values(one.demo.centerOf(stage.querySelector(where)));
  };
  /** A corner of an element, a little outside it: -1 for its top left, 1 for its bottom right. */
  const corner = (where, side) => {
    const [x, y] = at(where);
    const { offsetWidth, offsetHeight } = stage.querySelector(where);
    return [x + side * (offsetWidth / 2 + 7), y + side * (offsetHeight / 2 + 7)];
  };
  const menuItem = (index) => document.querySelector("veintap-demo")?.shadowRoot.querySelector(`#item-${index}`);
  const go = (point, ms, isNow) => (isNow ? one.demo.setCursorPosition(...point) : one.demo.moveCursor(...point, Number(ms)));
  const turns = {
    // No buttons before the driver is there, and none at all if it can't be loaded.
    async hello() {
      driver ??= import(new URL("../picker/demo.js", import.meta.url));
      if (await driver.catch(() => null)) one.tell("here");
    },
    want() {
      if (!chosen || (one === chosen && one === current)) change(one);
      else if (one !== chosen && !waiting.includes(one)) waiting.push(one);
      if (scrollY > 0) preferNearest();
    },
    take() {
      drop(one);
      change(one);
    },
    pass() {
      one.hasPlayed = true;
      const next = waiting.find((other) => !other.hasPlayed) ?? waiting[0] ?? one;
      drop(next);
      change(next);
    },
    leave() {
      drop(one);
      if (one !== chosen) return;
      one.demo?.cancel();
      one.isTold = false;
      change(waiting.shift());
    },
  };
  // What the hand does. Blood may ask for one more step after the hand has gone to another stage.
  const steps = {
    show: () => one.demo.showCursor(),
    place: (where) => one.demo.setCursorPosition(...at(where)),
    go: (where, ms, isNow) => go(at(where), ms, isNow),
    corner: (where, ms, isNow) => go(corner(where, -1), ms, isNow),
    drag: (where, ms, isNow) => one.demo.drag(...corner(where, 1), isNow ? 0 : Number(ms)),
    pick() {
      one.demo.api.activate();
      one.demo.syncPointer();
    },
    comment() {
      one.demo.api.comment();
      one.demo.syncPointer();
    },
    click: (where) => one.demo.click(...at(where)),
    write(...words) {
      const isNow = words.at(-1) === "now";
      if (!one.demo.getInput()) return;
      one.demo.typeText((isNow ? words.slice(0, -1) : words).join(" "), one.demo.getInput(), isNow ? 0 : undefined);
    },
    key: (name) => one.demo.getInput() && one.demo.pressKey(name, one.demo.getInput()),
    // The driver has no right button, and its events can't reach into the menu.
    menu(where) {
      const { left, top } = stage.closest(".staged").getBoundingClientRect();
      const [x, y] = at(where);
      stage.querySelector(where).dispatchEvent(new MouseEvent("contextmenu", { button: 2, clientX: left + x, clientY: top + y, bubbles: true, cancelable: true, composed: true }));
      one.demo.pulseCursor();
    },
    async row(index, ms) {
      const item = menuItem(index);
      if (!item) return;
      await one.demo.moveCursor(...Object.values(one.demo.centerOf(item)), Number(ms));
      item.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, composed: true }));
    },
    async choose(index) {
      await one.demo.pulseCursor();
      menuItem(index)?.click();
    },
    press: () => one.demo.pulseCursor(),
    clear: () => one.demo.api.reset(),
    stop() {
      one.demo.cancel();
      one.demo.api.reset();
    },
  };
  all.push(one);
  stage.addEventListener("bw-port", ({ detail }) => {
    const [step, ...rest] = detail.split(" ");
    if (turns[step]) turns[step](...rest);
    else if (one === current && one.isTold) steps[step](...rest);
  });
};
for (const [stage, inbox] of [["#stage", "#told"], ["#point-stage", "#point-told"], ["#comment-stage", "#comment-told"], ["#several-stage", "#several-told"]]) {
  const found = document.querySelector(stage);
  if (found) direct(found, inbox);
}

window.pageEvents = [];
// Compares what is drawn with where the elements are, after every frame.
const picker = () => document.querySelector(window.watched ?? "veintap-picker").shadowRoot;
const drawnBoxes = () =>
  [...picker().querySelectorAll("rect.line")].map((rect) => {
    const m = rect.getScreenCTM();
    const [x, y, w, h] = ["x", "y", "width", "height"].map((name) => Number(rect.getAttribute(name)));
    return [x * m.a + m.e, y * m.d + m.f, (x + w) * m.a + m.e, (y + h) * m.d + m.f];
  });
// Known frames: a border and padding of whole pixels, and at most a scale.
const place = (el) => {
  const r = el.getBoundingClientRect();
  let edges = [r.left, r.top, r.right, r.bottom];
  const frame = el.ownerDocument.defaultView.frameElement;
  if (frame) {
    const f = frame.getBoundingClientRect();
    const scale = Number(frame.dataset.scale ?? 1);
    edges = edges.map((n, i) => (i % 2 ? f.top : f.left) + (Number(frame.dataset.inset) + n) * scale);
  }
  return edges;
};
/** Every element under the still mouse, in frames and shadow roots too. The box belongs to one of them. */
const under = (tree, x, y) =>
  tree.elementsFromPoint(x, y).filter((el) => el.getRootNode() === tree && el.localName !== "veintap-picker").flatMap((el) => [
    ...(el.shadowRoot ? under(el.shadowRoot, x, y) : []),
    el,
  ]);
const inFrame = (x, y) => {
  const frame = document.querySelector("iframe");
  if (!frame) return [];
  const f = frame.getBoundingClientRect();
  const [scale, inset] = [Number(frame.dataset.scale), Number(frame.dataset.inset)];
  return [...frame.contentDocument.elementsFromPoint((x - f.left) / scale - inset, (y - f.top) / scale - inset), frame];
};
// When the page moves under a still mouse, Chrome says what is under it a few frames later, on a slow computer.
// Until then the box stays on the element that was there, and must fit that one.
const LATE_FRAMES = 6;
/** `find` gives the elements that must have a box; without it, that is the one under the mouse at `at`. */
window.watch = (find, at) => {
  const seen = { frames: 0, box: 0, label: 0, arrow: 0, moved: 0, worst: "" };
  let isOn = true;
  let share = null;
  let first = null;
  const lately = new Map();
  const check = () => {
    if (!isOn) return;
    seen.frames++;
    const drawn = drawnBoxes();
    const visible = ([l, t, r, b]) => r > l && b > t;
    let places;
    const hoveredAt = (edges) => {
      const gap = (other) => Math.max(...other.map((edge, side) => Math.abs(edge - edges[side])));
      for (const el of [...under(document, ...at), ...inFrame(...at)]) lately.set(el, seen.frames);
      const near = [...lately].filter(([el, frame]) => el.isConnected && seen.frames - frame <= LATE_FRAMES);
      return near.map(([el]) => place(el)).sort((a, b) => gap(a) - gap(b))[0];
    };
    if (find) places = find().filter((el) => el?.isConnected).map(place).filter(visible);
    else places = drawn.length ? [hoveredAt(drawn[0])] : [];
    // While several are chosen, the one under the mouse has a box too. It is drawn last.
    if (find && places.length > 1 && drawn.length === places.length + 1) places.push(hoveredAt(drawn.at(-1)));
    if (places.length !== drawn.length) {
      seen.box = 9999;
      seen.worst = `${drawn.length} boxes for ${places.length} elements in frame ${seen.frames}`;
      return;
    }
    const order = (a, b) => a[1] - b[1] || a[0] - b[0];
    places.sort(order);
    drawn.sort(order);
    first ??= places[0];
    places.forEach((edges, i) =>
      edges.forEach((edge, side) => {
        const error = Math.abs(edge - drawn[i][side]);
        if (error > seen.box) [seen.box, seen.worst] = [error, `side ${side} of ${i} in frame ${seen.frames}: ${drawn[i][side]} for ${edge}`];
        if (i === 0) seen.moved = Math.max(seen.moved, Math.abs(edge - first[side]));
      }),
    );
    const label = picker().querySelector(":is(#label, #menu) > .panel")?.getBoundingClientRect();
    if (!label || places.length !== 1 || label.x < -900) return;
    const [left, top, right, bottom] = places[0];
    const isFree = label.left > 8.6 && label.right < innerWidth - 8.6 && label.top > 8.6 && label.bottom < innerHeight - 8.6;
    if (!isFree) return;
    const arrow = picker().querySelector(":is(#label, #menu) > .arrow").getBoundingClientRect();
    const reach = arrow.height + 4;
    seen.label = Math.max(seen.label, Math.min(Math.abs(label.top - bottom - reach), Math.abs(top - label.bottom - reach)));
    const tip = (arrow.left + arrow.right) / 2;
    const isRound = tip - label.left < 17 || label.right - tip < 17;
    if (isRound || right - left < 1) return;
    if (!find) {
      // The element may just have slid past the mouse; the arrow then points at its edge.
      const aim = Math.min(Math.max(Math.round(at[0]), left), right);
      seen.arrow = Math.max(seen.arrow, Math.abs(tip - aim));
      return;
    }
    share ??= (tip - left) / (right - left);
    seen.arrow = Math.max(seen.arrow, Math.abs(tip - left - share * (right - left)));
  };
  // The last thing before the browser paints: resize observers of ever deeper elements, after everyone else's.
  const probes = [];
  for (let parent = document.body, i = 0; i < 24; i++) {
    parent = parent.appendChild(document.createElement("i"));
    parent.style.cssText = "position:fixed;width:1px;height:1px;visibility:hidden;pointer-events:none";
    if (i % 6 === 5) probes.push(parent);
  }
  const flip = (el) => (el.style.width = el.style.width === "1px" ? "2px" : "1px");
  const observer = new ResizeObserver((entries) => {
    const depth = Math.max(...entries.map(({ target }) => probes.indexOf(target)));
    if (depth === probes.length - 1) check();
    else flip(probes[depth + 1]);
  });
  let hasStarted = false;
  requestAnimationFrame(function next() {
    if (hasStarted) flip(probes[0]);
    else for (const probe of probes) observer.observe(probe);
    hasStarted = true;
    if (isOn) requestAnimationFrame(next);
    else observer.disconnect();
  });
  return () => {
    isOn = false;
    return seen;
  };
};
window.frames_ = (n) => new Promise((done) => {
  const next = () => (n-- ? requestAnimationFrame(next) : done());
  next();
});
/** Calls `step(0..1)` in every frame, after the picker's own frame callback. */
window.play = (ms, step) =>
  new Promise((done) => {
    const from = performance.now();
    requestAnimationFrame(function next(now) {
      const t = Math.min(1, Math.max(0, now - from) / ms);
      step(t);
      if (t < 1) requestAnimationFrame(next);
      else done();
    });
  });

// Flodd's page passes keys on only while a text field has the focus, so this gives the picker its own.
// Ctrl+C or Cmd+C starts and stops it, the arrow keys go to other parts, Enter copies and Esc stops. A click is Flodd's to pass on, with the copy as well.
const PICK = 0x5645, KEY = 6, USED = 1, COPY = 2;
const KEYS = { ArrowLeft: 2, ArrowRight: 3, Enter: 6, Escape: 7, ArrowUp: 15, ArrowDown: 16 };

const send = (kind, id, a) => { const bits = flodd.exports.fl_event(flodd.app, kind, id, a, 0, 0, performance.now()); flodd.draw(); return bits; };

const copied = () => {
  const e = flodd.exports, size = Number(e.fl_copied(flodd.app, 0, 0)), at = e.blood_alloc(size, 16) >>> 0;
  try { e.fl_copied(flodd.app, at, size); return new TextDecoder().decode(new Uint8Array(e.memory.buffer, at, size)); } finally { e.blood_free(at, size); }
};

addEventListener("keydown", (event) => {
  if (!window.flodd) return;
  const isPicking = (send(PICK, 1, 0) & USED) !== 0;
  const isShortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "c";
  // In a text field the shortcut copies text, as always.
  const isWriting = event.target.matches?.("input, textarea") ?? false;
  if (isShortcut ? isWriting && !isPicking : !isPicking || !(event.key in KEYS)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const bits = isShortcut ? send(PICK, 0, 0) : send(KEY, 0, KEYS[event.key]);
  if (bits & COPY) navigator.clipboard.writeText(copied());
}, true);

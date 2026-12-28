// Blood's browser host skips triangles and icons, so charts and icon buttons would stay empty.
// This draws them on its text layer. It also keeps the last frame for live.mjs.
import { STRIDE, RUN_OVERLAY, ICON_CLIP_INDEX, CLIP } from "./abi.js";
import { decodeHalf } from "./render.js";

const NO_CLIP = 0xffffffff, TRI_OVERLAY_BIT = 4;
const SIGNS = {
  gear: "⚙", gearshape: "⚙", plus: "+", minus: "−", xmark: "✕", checkmark: "✓", "chevron.down": "▾", "chevron.up": "▴", "chevron.right": "▸",
  "chevron.left": "◂", "play.fill": "▶", "pause.fill": "Ⅱ", "backward.fill": "◀◀", "forward.fill": "▶▶", trash: "✕", magnifyingglass: "⌕", tray: "▭",
};
const channel = (value) => { const s = value < 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055; return Math.round(255 * Math.min(1, Math.max(0, s))); };

const inkAt = (data, at) => {
  const [r, g, b, a] = [0, 2, 4, 6].map((offset) => decodeHalf(data.getUint16(at + offset, true)));
  return a > 0 ? `rgba(${channel(r / a)},${channel(g / a)},${channel(b / a)},${Math.min(1, a)})` : "transparent";
};
const clipTo = (ink, clips, slot) => {
  const data = new DataView(clips.buffer, clips.byteOffset + slot * STRIDE.clip);
  ink.beginPath(); ink.rect(...[0, 4, 8, 12].map((offset) => data.getFloat32(CLIP.rect + offset, true))); ink.clip();
};

const triangles = (frame, layers) => {
  if (!frame.triCount) return;
  const data = new DataView(frame.tris.buffer, frame.tris.byteOffset, frame.triCount * STRIDE.tri);
  for (let i = 0; i < frame.triCount; i += 1) {
    const at = i * STRIDE.tri, slot = data.getUint32(at + 48, true), ink = data.getUint32(at + 52, true) & TRI_OVERLAY_BIT ? layers[1] : layers[0];
    ink.save();
    if (slot !== NO_CLIP && (slot & 0xffff) < frame.clipCount) clipTo(ink, frame.clips, slot & 0xffff);
    ink.beginPath();
    for (const corner of [0, 8, 16]) ink.lineTo(data.getFloat32(at + corner, true), data.getFloat32(at + corner + 4, true));
    ink.closePath();
    ink.fillStyle = inkAt(data, at + 24);
    ink.fill();
    ink.restore();
  }
};

const icons = (frame, layers) => {
  if (!frame.iconCount) return;
  const data = new DataView(frame.icons.buffer, frame.icons.byteOffset, frame.iconCount * STRIDE.icon), decoder = new TextDecoder();
  for (let i = 0; i < frame.iconCount; i += 1) {
    const at = i * STRIDE.icon, [x, y, w, h] = [0, 4, 8, 12].map((offset) => data.getFloat32(at + offset, true));
    const name = decoder.decode(frame.text.slice(data.getUint32(at + 32, true), data.getUint32(at + 32, true) + data.getUint32(at + 36, true)));
    const kind = data.getUint8(at + 42), ink = kind & RUN_OVERLAY ? layers[1] : layers[0];
    const [r, g, b, a] = [44, 45, 46, 47].map((offset) => data.getUint8(at + offset));
    ink.save();
    if (kind & ICON_CLIP_INDEX) clipTo(ink, frame.clips, data.getUint32(at + 16, true));
    else { const box = [16, 20, 24, 28].map((offset) => data.getFloat32(at + offset, true)); if (box.some(Boolean)) { ink.beginPath(); ink.rect(...box); ink.clip(); } }
    ink.font = `${Math.round(0.9 * Math.min(w, h))}px system-ui,"Segoe UI Symbol",sans-serif`; ink.textAlign = "center"; ink.textBaseline = "middle";
    ink.fillStyle = `rgba(${r},${g},${b},${a / 255})`;
    ink.fillText(SIGNS[name] ?? (/^[a-z.0-9]+$/.test(name) ? "◆" : name), x + w / 2, y + h / 2, w + 4);
    ink.restore();
  }
};

export const paintExtras = (frame, scale, ink, overlayInk) => {
  globalThis.veintapFrame = frame;
  const layers = [ink, overlayInk ?? ink];
  for (const layer of layers) layer.setTransform(scale, 0, 0, scale, 0, 0);
  triangles(frame, layers);
  icons(frame, layers);
};

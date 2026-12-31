// The browser's half of the ZrowUI sample: it draws the frames, measures and draws letters, and passes events on.
// ZrowUI has no host of its own in its repository. The fragment shader follows its render_plain.frag (MIT).
const WIDTH = 760, HEIGHT = 640, FLOATS = 16, BYTES = 64, BATCH_WORDS = 9, ROW_TEXELS = 1024, TEXELS = 4;
const FAMILIES = ["system-ui, sans-serif", "ui-monospace, Consolas, monospace", "serif"];
const CURSORS = ["default", "pointer", "text", "grab", "grabbing", "col-resize", "row-resize", "not-allowed"];

const VERTEX = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D rows; uniform vec2 frame; uniform int first;
out vec2 at; flat out int row;
vec4 part(int i, int k) { int t = i * ${TEXELS} + k; return texelFetch(rows, ivec2(t % ${ROW_TEXELS}, t / ${ROW_TEXELS}), 0); }
void main() {
  row = first + gl_InstanceID;
  vec4 rect = part(row, 0); vec4 last = part(row, 3);
  float grow = last.x < 0.5 ? 1.0 : last.x < 1.5 ? 3.0 * last.y + 1.0 : 0.0;
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  at = rect.xy - grow + corner * (rect.zw + 2.0 * grow);
  gl_Position = last.x > 3.5 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(at.x / frame.x * 2.0 - 1.0, 1.0 - at.y / frame.y * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D rows; uniform sampler2D letters; uniform sampler2D pictures;
in vec2 at; flat in int row; out vec4 color;
vec4 part(int i, int k) { int t = i * ${TEXELS} + k; return texelFetch(rows, ivec2(t % ${ROW_TEXELS}, t / ${ROW_TEXELS}), 0); }
vec4 unpack(uint c) { return vec4(uvec4(c, c >> 8, c >> 16, c >> 24) & 255u) / 255.0; }
vec4 premul(vec4 c) { return vec4(c.rgb * c.a, c.a); }
float distanceTo(vec2 p, vec4 rect, vec4 radii) {
  vec2 h = rect.zw * 0.5, q = p - rect.xy - h;
  float r = q.x < 0.0 ? (q.y < 0.0 ? radii.x : radii.w) : (q.y < 0.0 ? radii.y : radii.z);
  vec2 a = abs(q) - h + vec2(r);
  return length(max(a, vec2(0.0))) + min(max(a.x, a.y), 0.0) - r;
}
float cover(vec2 p, vec4 rect, vec4 radii) {
  vec2 q = p - rect.xy - rect.zw * 0.5;
  float r = q.x < 0.0 ? (q.y < 0.0 ? radii.x : radii.w) : (q.y < 0.0 ? radii.y : radii.z);
  if (r > 0.0) return clamp(0.5 - distanceTo(p, rect, radii), 0.0, 1.0);
  vec2 c = clamp(min(rect.xy + rect.zw, p + 0.5) - max(rect.xy, p - 0.5), 0.0, 1.0);
  return c.x * c.y;
}
vec4 tap(sampler2D atlas, vec4 rect, vec4 box) {
  if (rect.zw == box.zw) return texelFetch(atlas, ivec2(box.xy) + ivec2(floor(at - rect.xy)), 0);
  vec2 s = (at - rect.xy) * (box.zw / rect.zw) - 0.5, low = floor(s), f = s - low, high = box.zw - 1.0;
  ivec2 a = ivec2(box.xy + clamp(low, vec2(0.0), high)), b = ivec2(box.xy + clamp(low + 1.0, vec2(0.0), high));
  return mix(mix(texelFetch(atlas, a, 0), texelFetch(atlas, ivec2(b.x, a.y), 0), f.x), mix(texelFetch(atlas, ivec2(a.x, b.y), 0), texelFetch(atlas, b, 0), f.x), f.y);
}
void main() {
  vec4 rect = part(row, 0), radii = part(row, 1), fill = part(row, 2), last = part(row, 3);
  if (last.x < 0.5) {
    float whole = cover(at, rect, radii), wide = last.y;
    if (wide <= 0.0) color = premul(fill) * whole;
    else {
      vec4 inner = vec4(rect.xy + wide, rect.zw - 2.0 * wide);
      float hole = inner.z > 0.0 && inner.w > 0.0 ? cover(at, inner, max(radii - wide, 0.0)) : 0.0;
      vec4 edge = premul(unpack(floatBitsToUint(last.z))) * clamp(whole - hole, 0.0, 1.0);
      color = edge + premul(fill) * whole * (1.0 - edge.a);
    }
  } else if (last.x < 1.5) color = premul(fill) * (1.0 - smoothstep(-2.0 * last.y, 2.0 * last.y, distanceTo(at, rect, radii)));
  else if (last.x < 2.5) color = premul(fill) * tap(letters, rect, radii).r;
  else color = tap(pictures, rect, radii) * fill.a;
  uint next = floatBitsToUint(last.w) & 0x3fffffffu;
  for (int i = 0; next != 0u && i < 256; i++) {
    int clip = int(next) - 1;
    color *= cover(at, part(clip, 0), part(clip, 1));
    next = floatBitsToUint(part(clip, 3).w) & 0x3fffffffu;
  }
}`;

const surface = document.querySelector("#surface");
const gl = surface.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: true });
const shader = (kind, text) => { const made = gl.createShader(kind); gl.shaderSource(made, text); gl.compileShader(made); if (!gl.getShaderParameter(made, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(made)); return made; };
const program = gl.createProgram();
gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT)); gl.linkProgram(program);
gl.useProgram(program); gl.bindVertexArray(gl.createVertexArray());
const uniform = (name) => gl.getUniformLocation(program, name), frameAt = uniform("frame"), firstAt = uniform("first");
const texture = (unit, name) => {
  gl.uniform1i(uniform(name), unit); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const what of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, what, gl.NEAREST);
};
texture(0, "letters"); texture(1, "pictures"); texture(2, "rows");
gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST);

let page;
const bytes = (at, length) => new Uint8Array(page.memory.buffer, at >>> 0, Number(length));
const words = (at, length) => new TextDecoder().decode(bytes(at, length));
const pen = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
const font = (family, size, weight) => { pen.font = `${weight || 400} ${size}px ${FAMILIES[family] ?? FAMILIES[0]}`; };

const draw = (rows, count, batches, batchCount, r, g, b, a, width, height) => {
  const high = Math.max(1, Math.ceil((Number(count) * TEXELS) / ROW_TEXELS)), data = new Float32Array(high * ROW_TEXELS * 4);
  new Uint8Array(data.buffer).set(bytes(rows, Number(count) * BYTES));
  gl.activeTexture(gl.TEXTURE2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, ROW_TEXELS, high, 0, gl.RGBA, gl.FLOAT, data);
  gl.viewport(0, 0, width, height); gl.scissor(0, 0, width, height); gl.clearColor(r, g, b, a); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(frameAt, width, height);
  const list = new Uint32Array(page.memory.buffer, batches >>> 0, Number(batchCount) * BATCH_WORDS);
  for (let i = 0; i < list.length; i += BATCH_WORDS) {
    const [first, many, x, y, w, h] = list.subarray(i, i + 6);
    gl.scissor(x, height - y - h, w, h); gl.uniform1i(firstAt, first); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, many);
  }
};

const env = {
  gl_upload_atlas: (id, x, y, w, h, depth, at, length) => {
    gl.activeTexture(gl.TEXTURE0 + id); const isLetters = depth === 1, format = isLetters ? gl.RED : gl.RGBA, data = bytes(at, length);
    if (y === 0) gl.texImage2D(gl.TEXTURE_2D, 0, isLetters ? gl.R8 : gl.RGBA8, w, h, 0, format, gl.UNSIGNED_BYTE, data);
    else gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, format, gl.UNSIGNED_BYTE, data);
  },
  gl_upload_image: () => {}, gl_render_frame: draw,
  // Pictures and effects are left out: the sample has none that matter for picking.
  gl_render_effects: (rows, count, batches, batchCount, _effects, _length, ...rest) => draw(rows, count, batches, batchCount, ...rest),
  gl_compile_shader: () => -1, gl_forget_shader: () => {}, host_play_cue: () => {},
  host_set_cursor: (id) => { surface.style.cursor = CURSORS[id] ?? "default"; },
  host_clock_ms: () => performance.now(), host_log: (at, length) => console.info(words(at, length)),
  text_measure: (family, size, weight, at, length, out) => {
    font(family, size, weight); const seen = pen.measureText(words(at, length));
    new Float32Array(page.memory.buffer, out >>> 0, 3).set([seen.width, seen.fontBoundingBoxAscent, seen.fontBoundingBoxDescent]);
  },
  text_raster_glyph: (family, size, weight, at, length, out, buffer, room) => {
    font(family, size, weight); const text = words(at, length), seen = pen.measureText(text);
    const left = Math.floor(-seen.actualBoundingBoxLeft) - 1, top = Math.ceil(seen.actualBoundingBoxAscent) + 1;
    const w = Math.ceil(seen.actualBoundingBoxRight) + 1 - left, h = Math.ceil(seen.actualBoundingBoxDescent) + 1 + top;
    if (w <= 0 || h <= 0 || w * h > Number(room)) return 0;
    if (w > pen.canvas.width || h > pen.canvas.height) { pen.canvas.width = Math.max(w, pen.canvas.width); pen.canvas.height = Math.max(h, pen.canvas.height); font(family, size, weight); }
    pen.clearRect(0, 0, w, h); pen.fillStyle = "#fff"; pen.fillText(text, -left, top);
    const ink = pen.getImageData(0, 0, w, h).data, to = bytes(buffer, w * h);
    for (let i = 0; i < to.length; i += 1) to[i] = ink[i * 4 + 3];
    new Float32Array(page.memory.buffer, out >>> 0, 5).set([w, h, left, top, seen.width]);
    return w * h;
  },
};

const { instance } = await WebAssembly.instantiateStreaming(fetch("page.wasm"), { env });
page = instance.exports;
page.__wasm_call_ctors?.();
// The alignment of memory for a call. Without one, the call traps.
const ALIGN = 16;
// Asks for a text: first how long it is, then the text.
const read = (name) => {
  for (let room = 1 << 18; ; room *= 4) {
    const at = page.blood_alloc(room, ALIGN), length = page[name](at, room), text = length <= room ? words(at, length) : null;
    page.blood_free(at, room);
    if (text !== null) return text;
  }
};
const mods = (event) => event.shiftKey | (event.ctrlKey << 1) | (event.altKey << 2) | (event.metaKey << 3);
const place = (event) => { const box = surface.getBoundingClientRect(); return [event.clientX - box.x, event.clientY - box.y]; };
const size = () => {
  const density = devicePixelRatio; surface.style.width = `${WIDTH}px`; surface.style.height = `${HEIGHT}px`;
  surface.width = Math.round(WIDTH * density); surface.height = Math.round(HEIGHT * density); return [WIDTH, HEIGHT, density];
};
const collect = async () => {
  const text = read("page_copy");
  if (!text) return;
  globalThis.copied = text; document.querySelector("#copy").textContent = text;
  await navigator.clipboard?.writeText(text).catch(() => {});
};
const pointer = (kind) => (event) => { page.page_pointer(kind, ...place(event), Math.max(event.button, 0), mods(event)); collect(); };
surface.addEventListener("pointermove", pointer(0)); surface.addEventListener("pointerdown", (event) => { surface.focus(); pointer(1)(event); });
surface.addEventListener("pointerup", pointer(2)); surface.addEventListener("pointerleave", pointer(3));
surface.addEventListener("wheel", (event) => { if (page.page_wheel(...place(event), event.deltaX, event.deltaY, mods(event))) event.preventDefault(); }, { passive: false });
surface.addEventListener("keydown", (event) => {
  if (page.page_key(1, event.keyCode, mods(event)) || ["Tab", " ", "ArrowUp", "ArrowDown"].includes(event.key)) event.preventDefault();
  else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) { const text = new TextEncoder().encode(event.key), at = page.blood_alloc(text.length, ALIGN); bytes(at, text.length).set(text); page.page_text(at, text.length); page.blood_free(at, text.length); }
  collect();
});
surface.addEventListener("keyup", (event) => page.page_key(0, event.keyCode, mods(event)));
addEventListener("resize", () => page.page_resize(...size()));

const opened = page.page_open(...size());
if (opened !== 0) throw Error(`the page didn't open: ${opened}`);
const tick = (now) => { page.page_tick(now); requestAnimationFrame(tick); };
requestAnimationFrame(tick);
// For whoever checks the page.
globalThis.veintapPage = { exports: page, parts: () => read("page_parts"), target: () => read("page_target"), tick: () => page.page_tick(performance.now()) };

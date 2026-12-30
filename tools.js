/* Prelinify — tools & pointer input */
'use strict';

const ICONS = {
  move: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
  select: '<rect x="4" y="4" width="16" height="16" rx="1" stroke-dasharray="3 3"/>',
  lasso: '<path d="M7 18c-3-1-4-4-3-7 2-5 10-7 14-4s1 9-5 9c-2 0-4-1-4-2"/><path d="M7 18c0 2 2 3 3 2"/>',
  crop: '<path d="M6 2v16h16"/><path d="M2 6h16v16"/>',
  brush: '<path d="M18 3 9 12"/><path d="M9 12c-3 0-5 2-5 5 0 2-1 3-2 4 4 0 9-1 9-6"/><path d="m14 7 3 3"/>',
  eraser: '<path d="m7 21-4-4L14 6l6 6-9 9H7Z"/><path d="M21 21H7"/><path d="m9 11 6 6"/>',
  clone: '<circle cx="12" cy="7" r="3.5"/><path d="M9 11h6l1 4H8l1-4Z"/><path d="M6 15h12v3H6z"/><path d="M8 21h8"/>',
  dodge: '<circle cx="9" cy="9" r="5"/><path d="m13 13 7 7"/>',
  fade: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 4v16M12 4v16M16 4v16" stroke-dasharray="2 2"/>',
  blend: '<circle cx="6" cy="16" r="3"/><circle cx="18" cy="8" r="3"/><circle cx="10" cy="13.3" r="2" opacity=".6"/><circle cx="14" cy="10.7" r="2" opacity=".6"/>',
  blurtool: '<path d="M12 3c3.5 4.2 6 7.4 6 10.5a6 6 0 0 1-12 0C6 10.4 8.5 7.2 12 3Z"/>',
  fill: '<path d="m4 12 7-7 8 8-7 7a2 2 0 0 1-3 0l-5-5a2 2 0 0 1 0-3Z"/><path d="M4 12h15"/><path d="M20 16s2 2.5 2 4a2 2 0 0 1-4 0c0-1.5 2-4 2-4Z"/>',
  grad: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18" opacity=".5"/><path d="M9 3v18M15 3v18" opacity=".3"/>',
  text: '<path d="M5 6V4h14v2"/><path d="M12 4v16"/><path d="M9 20h6"/>',
  shape: '<rect x="3" y="11" width="9" height="9" rx="1"/><circle cx="16" cy="8" r="5"/>',
  eyedrop: '<path d="m19 5-2-2-4 4-1-1-2 2 6 6 2-2-1-1 4-4-2-2Z"/><path d="m13 9-8 8v3h3l8-8"/>',
  hand: '<path d="M8 13V5a1.5 1.5 0 0 1 3 0v7"/><path d="M11 11V3.5a1.5 1.5 0 0 1 3 0V11"/><path d="M14 11V5a1.5 1.5 0 0 1 3 0v8"/><path d="M17 9a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3l-3-5a1.5 1.5 0 0 1 2.5-1.6L8 14"/>'
};
const TOOL_LIST = [
  ['move', 'Move', 'V', 'Move Tool (V): drag to move a layer. Drag the corner dot to resize, the top dot to rotate. Tap a layer to select it.'],
  ['select', 'Select', 'M', 'Marquee/Lasso (M, L): select an area. Painting, fills and filters then only affect the selection.'],
  ['crop', 'Crop', 'C', 'Crop Tool (C): crops the selected photo. Drag the corners, then tap Apply. Switch to Whole design to crop the canvas.'],
  ['brush', 'Brush', 'B', 'Brush Tool (B): paint on the selected layer. Two fingers zoom and pan.'],
  ['eraser', 'Eraser', 'E', 'Eraser Tool (E): erase pixels on the selected layer.'],
  ['clone', 'Clone', 'S', 'Clone Stamp (S): tap "Set source", tap where to copy from, then paint elsewhere.'],
  ['dodge', 'Dodge', 'O', 'Dodge/Burn (O): brush to lighten or darken parts of a photo.'],
  ['blurtool', 'Blur', 'R', 'Blur Tool (R): paint to blur part of a photo, like a background. Switch to Sharpen to crisp details up.'],
  ['fill', 'Fill', 'G', 'Paint Bucket (G): tap to fill an area of similar color.'],
  ['fade', 'Fade', 'F', 'Fade / Transparency (F): drag across an element. Where you start stays solid, where you stop becomes transparent.'],
  ['blend', 'Blend', 'W', 'Blend (W), like CorelDRAW: drag from one element to another to fill the space between them with in-between steps.'],
  ['grad', 'Gradient', 'G', 'Gradient Tool (G): drag across the layer to draw a gradient.'],
  ['text', 'Text', 'T', 'Type Tool (T): tap the canvas to add text. Tap existing text to edit it.'],
  ['shape', 'Shape', 'U', 'Shape Tools (U): drag to draw a shape layer.'],
  ['eyedrop', 'Picker', 'I', 'Eyedropper (I): tap to pick a color.'],
  ['hand', 'Hand', 'H', 'Hand Tool (H): drag to move around the design. On a laptop you can also scroll, or hold Space and drag with any tool.']
];

const Tools = {
  overlay: null,
  drag: null,
  cloneSrc: null, cloneSetting: false,
  crop: null,
  lassoPts: null,
  preview: null
};

/* ---------- pointer routing ---------- */
const ptrs = new Map();
let gesture = null, toolActive = false, lastTap = 0, lastTapAt = { x: -99, y: -99 };

function localPt(e) { const r = view.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

view.addEventListener('pointerdown', e => {
  if (!S.doc) return;
  view.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, localPt(e));
  if (ptrs.size === 2) {
    // cancel tool action and start pinch
    if (toolActive) { cancelTool(); toolActive = false; }
    const [a, b] = [...ptrs.values()];
    if (Tools.cs) { gesture = cropPinchStart(a, b); return; }
    gesture = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, z: S.view.zoom, px: S.view.px, py: S.view.py };
    return;
  }
  if (ptrs.size > 2) return;
  const now = Date.now();
  const tp = localPt(e);
  if (now - lastTap < 300 && Math.hypot(tp.x - lastTapAt.x, tp.y - lastTapAt.y) < 30 && (S.tool === 'hand' || S.tool === 'move') && !hitHandle(tp)) {
    lastTap = 0;
    const dp = toDoc(tp.x, tp.y), hit = S.tool === 'move' ? hitLayer(dp.x, dp.y) : null;
    // double-tap text to edit it (like Canva); double-tap empty space to fit; otherwise it's a normal tap
    if (hit && hit.type === 'text' && !hit.locked) { S.doc.selId = hit.id; Tools.multi.clear(); UI.refreshAll(); UI.openText(hit); return; }
    if (hit && hit.type === 'raster' && !hit.locked && hit === curLayer() && S.doc.layers.indexOf(hit) > 0) { Tools.multi.clear(); Tools.cropStart(hit); return; }
    if (!hit) { fitView(); return; }
  }
  lastTap = now; lastTapAt = tp;
  toolActive = true;
  const p = localPt(e);
  toolDown(p, toDoc(p.x, p.y), e);
});
view.addEventListener('pointermove', e => {
  if (!S.doc) return;
  const p = localPt(e);
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, p);
  if (gesture && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()];
    if (gesture.crop) { cropPinchMove(gesture, a, b); return; }
    const d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    const z = clamp(gesture.z * d / gesture.d, 0.03, 32);
    // keep doc point under initial center fixed, then follow pan
    const dx = (gesture.cx - gesture.px) / gesture.z, dy = (gesture.cy - gesture.py) / gesture.z;
    S.view.zoom = z; S.view.px = cx - dx * z; S.view.py = cy - dy * z;
    markDirty(true);
    return;
  }
  Tools.hover = toDoc(p.x, p.y); Tools.hoverS = p;
  if (toolActive) {
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ce of evs) { const q = localPt(ce); toolMove(q, toDoc(q.x, q.y), ce); }
  } else if (['brush', 'eraser', 'clone', 'dodge', 'blurtool'].includes(S.tool)) markDirty(true);
});
function endPtr(e) {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (gesture) { if (ptrs.size < 2) { if (gesture.crop && Tools.cs) csFrameView(Tools.cs); gesture = null; } if (ptrs.size === 0) toolActive = false; return; }
  if (toolActive) { const p = localPt(e); toolUp(p, toDoc(p.x, p.y), e); toolActive = false; }
}
view.addEventListener('pointerup', endPtr);
view.addEventListener('pointercancel', e => { if (toolActive) cancelTool(); toolActive = false; ptrs.delete(e.pointerId); gesture = null; });
view.addEventListener('pointerleave', () => { if (!toolActive) { Tools.hover = null; markDirty(true); } });
view.addEventListener('wheel', e => {
  e.preventDefault();
  const p = localPt(e), k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? view.clientHeight : 1;
  const dx = e.deltaX * k, dy = e.deltaY * k;
  if (e.ctrlKey || e.metaKey || e.altKey) {
    // touchpad pinch arrives as ctrl+wheel; Ctrl/Alt + mouse wheel zooms like Photoshop
    zoomAt(p, S.view.zoom * Math.exp(-dy * (e.ctrlKey && Math.abs(dy) < 50 ? 0.012 : 0.0025)));
  } else if (e.shiftKey && !dx) { S.view.px -= dy; markDirty(true); }
  else { S.view.px -= dx; S.view.py -= dy; markDirty(true); }
}, { passive: false });
/* hold Space to pan with any tool (Photoshop) */
Tools.spacePan = false;
const typing = () => /^(input|textarea|select)$/i.test((document.activeElement || {}).tagName || '');
document.addEventListener('keydown', e => { if (e.code === 'Space' && !typing() && S.doc) { e.preventDefault(); if (!Tools.spacePan) { Tools.spacePan = true; view.style.cursor = 'grab'; } } }, true);
document.addEventListener('keyup', e => { if (e.code === 'Space') { Tools.spacePan = false; view.style.cursor = ''; } }, true);
window.addEventListener('blur', () => { Tools.spacePan = false; view.style.cursor = ''; });
function zoomAt(p, z) {
  z = clamp(z, 0.03, 32);
  const d = toDoc(p.x, p.y);
  S.view.zoom = z; S.view.px = p.x - d.x * z; S.view.py = p.y - d.y * z; markDirty(true);
}

/* ---------- helpers ---------- */
/* nothing selected: hides the box and handles (tap outside the design or press Esc) */
Tools.deselectLayer = () => {
  Tools.multi.clear(); Tools.multiMode = false;
  if (!S.doc || !S.doc.selId) { UI.refreshAll && UI.refreshAll(); return; }
  S.doc.selId = null; S.editMask = false;
  if (Tools.cutoutRefine) { Tools.cutoutRefine = null; Tools.hintMode = null; }
  UI.refreshAll(); markDirty(true);
};
function needLayer(allowLockedCheck = true) {
  const L = curLayer();
  if (!L) { toast('Tap a layer first, or pick one in Layers'); return null; }
  if (!L.visible) { toast('This layer is hidden. Show it first.'); return null; }
  if (allowLockedCheck && L.locked) { toast('This layer is locked'); return null; }
  return L;
}
function needRaster(action) {
  const L = needLayer();
  if (!L) return null;
  if (S.editMask) return L;
  if (L.type !== 'raster') {
    UI.confirm(`${action} needs a pixel layer. Rasterize "${L.name}"? Text and shapes will no longer be editable.`, 'Rasterize', () => { rasterize(L); });
    return null;
  }
  return L;
}

/* ---------- brush engine ---------- */
const stampCache = {};
function brushStamp(size, hard, color) {
  const key = size + '|' + hard + '|' + color;
  if (stampCache[key]) return stampCache[key];
  const s = Math.max(1, Math.ceil(size)), c = mkCanvas(s, s), x = c.getContext('2d');
  const r = s / 2, g = x.createRadialGradient(r, r, 0, r, r, r);
  const { r: R, g: G, b: B } = hexToRgb(color);
  g.addColorStop(0, `rgba(${R},${G},${B},1)`);
  g.addColorStop(clamp(hard, 0, 0.99), `rgba(${R},${G},${B},1)`);
  g.addColorStop(1, `rgba(${R},${G},${B},0)`);
  x.fillStyle = g; x.fillRect(0, 0, s, s);
  const keys = Object.keys(stampCache); if (keys.length > 40) delete stampCache[keys[0]];
  return stampCache[key] = c;
}

let stroke = null;
function startStroke(L, p, e, kind) {
  const o = S.opt[kind];
  const target = S.editMask ? 'mask' : 'pixels';
  if (target === 'mask' && !L.mask) editMaskCanvas(L);
  const size = layerSize(L);
  const W = target === 'mask' ? L.mask.width : size.w, H = target === 'mask' ? L.mask.height : size.h;
  const buf = mkCanvas(W, H);
  stroke = { L, kind, target, buf, last: null, acc: 0, o, scaleF: 1 / Math.max(0.01, Math.abs(L.sx)) };
  let color = S.fg, op = 'source-over';
  if (target === 'mask') {
    // painting black hides, white reveals (like Photoshop)
    const { r, g, b } = hexToRgb(S.fg);
    const lum = (r * 0.3 + g * 0.59 + b * 0.11);
    const hide = kind === 'eraser' ? lum >= 128 : lum < 128;
    color = '#ffffff'; op = hide ? 'destination-out' : 'source-over';
    pushHistory();
    stroke.maskOp = op;
    stroke.maskBase = L.mask;
  } else {
    if (kind === 'eraser') { color = '#000000'; op = 'destination-out'; }
    L._stroke = buf; L._strokeAlpha = o.opacity; L._strokeOp = op;
  }
  stroke.color = color; stroke.op = op;
  if (kind === 'clone') {
    if (!Tools.cloneSrc) { toast('Tap "Set source" first, then tap the area to copy from'); stroke = null; L._stroke = null; return; }
    stroke.snap = cloneCanvas(L.canvas);
    stroke.offset = null;
  }
  if (kind === 'dodge') { stroke.snap = cloneCanvas(L.canvas); L._stroke = null; }
  if (kind === 'blurtool') stroke.snap = o.mode === 'sharpen' ? ADJ.sharpen.canvas(L.canvas, { a: o.strength * 18, r: 1.2 }) : blurCanvas(L.canvas, o.strength * stroke.scaleF);
  strokeTo(p, e);
}
function strokePoint(p) {
  const L = stroke.L;
  if (stroke.target === 'mask') return docToMask(L, p.x, p.y);
  return docToLocal(L, p.x, p.y);
}
function strokeTo(dp, e) {
  if (!stroke) return;
  const q = strokePoint(dp);
  const pr = e && e.pointerType === 'pen' && e.pressure ? clamp(e.pressure * 1.6, 0.15, 1.4) : 1;
  const size = Math.max(1, stroke.o.size * stroke.scaleF * pr);
  const spacing = Math.max(1, size * 0.12);
  const bx = stroke.buf.getContext('2d');
  if (stroke.kind === 'clone' && !stroke.offset) {
    const src = docToLocal(stroke.L, Tools.cloneSrc.x, Tools.cloneSrc.y);
    stroke.offset = { x: src.x - q.x, y: src.y - q.y };
  }
  const dab = (x, y) => {
    if (stroke.kind === 'clone') {
      bx.save(); bx.beginPath(); bx.arc(x, y, size / 2, 0, Math.PI * 2); bx.clip();
      bx.drawImage(stroke.snap, -stroke.offset.x, -stroke.offset.y);
      bx.restore();
    } else if (stroke.kind === 'dodge') {
      dodgeDab(x, y, size);
    } else if (stroke.kind === 'blurtool') {
      const s2 = Math.ceil(size) + 2, dc = blurDabCanvas(s2), dx = dc.getContext('2d');
      dx.globalCompositeOperation = 'copy'; dx.drawImage(stroke.snap, x - s2 / 2, y - s2 / 2, s2, s2, 0, 0, s2, s2);
      dx.globalCompositeOperation = 'destination-in'; dx.drawImage(brushStamp(size, stroke.o.hard, '#000000'), (s2 - size) / 2, (s2 - size) / 2, size, size);
      bx.drawImage(dc, x - s2 / 2, y - s2 / 2);
    } else {
      const st = brushStamp(size, stroke.o.hard, stroke.color);
      bx.drawImage(st, x - size / 2, y - size / 2, size, size);
    }
  };
  if (!stroke.last) dab(q.x, q.y);
  else {
    const dx = q.x - stroke.last.x, dy = q.y - stroke.last.y, d = Math.hypot(dx, dy);
    let t = stroke.acc;
    while (t <= d) { dab(stroke.last.x + dx * t / d, stroke.last.y + dy * t / d); t += spacing; }
    stroke.acc = t - d;
  }
  stroke.last = q;
  if (stroke.target === 'mask') {
    // live mask preview: compose base mask + buffer
    const m = mkCanvasCached(stroke.maskBase.width, stroke.maskBase.height);
    const mx = m.getContext('2d'); mx.globalCompositeOperation = 'copy'; mx.drawImage(stroke.maskBase, 0, 0);
    mx.globalCompositeOperation = stroke.maskOp; mx.globalAlpha = stroke.o.opacity || 1; mx.drawImage(stroke.buf, 0, 0);
    mx.globalAlpha = 1; mx.globalCompositeOperation = 'source-over';
    stroke.L.mask = m;
  }
  markDirty();
}
let _mc = null, _bd = null;
function blurDabCanvas(s) { if (!_bd || _bd.width !== s) _bd = mkCanvas(s, s); return _bd; }
function mkCanvasCached(w, h) { if (!_mc || _mc.width !== w || _mc.height !== h) _mc = mkCanvas(w, h); return _mc; }

function dodgeDab(x, y, size) {
  const L = stroke.L, c = L.canvas.getContext('2d');
  const s = Math.ceil(size), x0 = Math.floor(x - s / 2), y0 = Math.floor(y - s / 2);
  const w = L.canvas.width, h = L.canvas.height;
  const ix = Math.max(0, x0), iy = Math.max(0, y0), iw = Math.min(w, x0 + s) - ix, ih = Math.min(h, y0 + s) - iy;
  if (iw <= 0 || ih <= 0) return;
  const id = c.getImageData(ix, iy, iw, ih), d = id.data;
  const str = S.opt.dodge.strength * 0.25, mode = S.opt.dodge.mode, r2 = (s / 2) ** 2;
  for (let j = 0; j < ih; j++) for (let i = 0; i < iw; i++) {
    const px = ix + i - x, py = iy + j - y, dd = px * px + py * py;
    if (dd > r2) continue;
    const f = str * (1 - Math.sqrt(dd / r2));
    const k = (j * iw + i) * 4;
    for (let ch = 0; ch < 3; ch++) {
      const v = d[k + ch];
      d[k + ch] = mode === 'dodge' ? v + (255 - v) * f : mode === 'burn' ? v * (1 - f) : v;
    }
    if (mode === 'sponge') { const g = (d[k] + d[k + 1] + d[k + 2]) / 3; for (let ch = 0; ch < 3; ch++) d[k + ch] = d[k + ch] + (g - d[k + ch]) * f * 2; }
  }
  c.putImageData(id, ix, iy);
}

function endStroke() {
  if (!stroke) return;
  const L = stroke.L;
  if (stroke.target === 'mask') {
    const m = mkCanvas(stroke.maskBase.width, stroke.maskBase.height), mx = m.getContext('2d');
    mx.drawImage(stroke.maskBase, 0, 0);
    // selection limits mask painting
    let buf = stroke.buf;
    if (S.sel) { const b2 = cloneCanvas(buf); clipToSelection(b2.getContext('2d'), L, true); buf = b2; }
    mx.globalCompositeOperation = stroke.maskOp; mx.globalAlpha = stroke.o.opacity || 1; mx.drawImage(buf, 0, 0);
    L.mask = m;
  } else if (stroke.kind === 'dodge') {
    // canvas already modified in place on the clone made at start
  } else {
    const before = L.canvas;
    const c = cloneCanvas(before), cx = c.getContext('2d');
    const buf = stroke.buf;
    clipToSelection(buf.getContext('2d'), L);
    cx.globalAlpha = stroke.o.opacity; cx.globalCompositeOperation = stroke.op;
    cx.drawImage(buf, 0, 0);
    L._stroke = null;
    L.canvas = c;
  }
  stroke = null;
  markDirty(); scheduleAutosave();
}

/* ---------- tool handlers ---------- */
function hitHandle(sp) {
  if (S.tool !== 'move') return null;
  const L = curLayer(); if (!L || L.locked) return null;
  const hs = handles(L);
  let best = null, bd = 22;
  for (const h of hs) { const d = Math.hypot(h.x - sp.x, h.y - sp.y); if (d < bd) { bd = d; best = h; } }
  if (best && best.k !== 'rot' && selLayers().length === 1) {
    // a touch well inside the element moves it, even if a handle is close
    const q = layerCorners(L).map(p => toScreen(p.x, p.y)), mx = (q[0].x + q[2].x) / 2, my = (q[0].y + q[2].y) / 2;
    const shrunk = q.map(p => ({ x: mx + (p.x - mx) * 0.7, y: my + (p.y - my) * 0.7 }));
    if (pointInQuad(sp, shrunk)) return null;
  }
  return best;
}
/* the page background (bottom layer filling the page) is locked for moving, like Photoshop's Background layer */
function isPageBg(L) {
  if (!L || !S.doc || L.bgFree || S.doc.layers[0] !== L || L.type !== 'raster') return false;
  const b = selBox([L]);
  return b.x0 <= 1 && b.y0 <= 1 && b.x1 >= S.doc.w - 1 && b.y1 >= S.doc.h - 1;
}
/* ---------- groups & multi-select ---------- */
Tools.multi = new Set();      // extra elements picked with Shift+click / "Select multiple"
Tools.multiMode = false;      // phone: taps add elements instead of replacing the selection
function selLayers() {
  const L = curLayer(); if (!L) return [];
  if (Tools.multi.size > 1) { const a = S.doc.layers.filter(l => Tools.multi.has(l.id)); if (a.length > 1) return a; }
  if (L.group) return S.doc.layers.filter(l => l.group === L.group);
  return [L];
}
function selBox(ls) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const l of ls) for (const p of layerCorners(l)) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}
function handles(L) {
  const ls = selLayers();
  if (ls.length > 1) {
    const b = selBox(ls), c = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(([x, y]) => toScreen(x, y));
    const top = { x: (c[0].x + c[1].x) / 2, y: c[0].y };
    return [{ k: 'gscale', x: c[2].x, y: c[2].y }, { k: 'gscale', x: c[0].x, y: c[0].y }, { k: 'gscale', x: c[1].x, y: c[1].y }, { k: 'gscale', x: c[3].x, y: c[3].y }, { k: 'grot', x: top.x, y: top.y - 34, top }];
  }
  if (isPageBg(L)) return [];
  let c = layerCorners(L).map(p => toScreen(p.x, p.y));
  const sw = Math.hypot(c[1].x - c[0].x, c[1].y - c[0].y), sh = Math.hypot(c[3].x - c[0].x, c[3].y - c[0].y), small = Math.min(sw, sh) < 72;
  if (small) { // move the corner dots outside so the inside of a tiny element is free for moving
    const mx = (c[0].x + c[2].x) / 2, my = (c[0].y + c[2].y) / 2;
    c = c.map(p => { const dx = p.x - mx, dy = p.y - my, n = Math.hypot(dx, dy) || 1; return { x: p.x + dx / n * 16, y: p.y + dy / n * 16 }; });
  }
  const topMid = { x: (c[0].x + c[1].x) / 2, y: (c[0].y + c[1].y) / 2 };
  const ang = Math.atan2(c[1].y - c[0].y, c[1].x - c[0].x) - Math.PI / 2;
  const rot = { x: topMid.x + Math.cos(ang) * 34, y: topMid.y + Math.sin(ang) * 34 };
  const hs = [
    { k: 'scale', i: 2, x: c[2].x, y: c[2].y }, { k: 'scale', i: 0, x: c[0].x, y: c[0].y },
    { k: 'scale', i: 1, x: c[1].x, y: c[1].y }, { k: 'scale', i: 3, x: c[3].x, y: c[3].y }
  ];
  if (!small) hs.push({ k: 'sx', x: (c[1].x + c[2].x) / 2, y: (c[1].y + c[2].y) / 2 }, { k: 'sy', x: (c[2].x + c[3].x) / 2, y: (c[2].y + c[3].y) / 2 });
  hs.push({ k: 'rot', x: rot.x, y: rot.y, top: topMid });
  return hs;
}

function toolDown(sp, p, e) {
  const t = S.tool, D = Tools;
  const panDrag = () => { D.drag = { kind: 'pan', sx: sp.x, sy: sp.y, px: S.view.px, py: S.view.py }; view.style.cursor = 'grabbing'; };
  if (e.button === 1 || t === 'hand' || Tools.spacePan) { panDrag(); return; }
  if (t === 'move') {
    const h = hitHandle(sp);
    let L = curLayer();
    if (h && (h.k === 'gscale' || h.k === 'grot')) {
      const ls = selLayers();
      if (ls.some(l => l.locked)) { toast('Unlock the group first'); toolActive = false; return; }
      pushHistory();
      const b = selBox(ls), cS = toScreen(b.cx, b.cy);
      D.drag = { kind: h.k, orig: ls.map(l => ({ l, x: l.x, y: l.y, sx: l.sx, sy: l.sy, rot: l.rot })), c: { x: b.cx, y: b.cy }, cS, d0: Math.hypot(sp.x - cS.x, sp.y - cS.y), a0: Math.atan2(sp.y - cS.y, sp.x - cS.x) };
      return;
    }
    if (h) {
      pushHistory();
      const c = toScreen(L.x, L.y);
      D.drag = { kind: h.k, L, cx: c.x, cy: c.y, d0: Math.hypot(sp.x - c.x, sp.y - c.y), sx: L.sx, sy: L.sy, rot: L.rot, a0: Math.atan2(sp.y - c.y, sp.x - c.x), p0: p, x: L.x, y: L.y };
      return;
    }
    // dragging on the empty area around the design moves the view
    if (p.x < 0 || p.y < 0 || p.x > S.doc.w || p.y > S.doc.h) { panDrag(); D.drag.tapClear = true; return; }
    const hit = hitLayer(p.x, p.y);
    if ((e.shiftKey || e.ctrlKey || e.metaKey || Tools.multiMode) && hit) {
      if (Tools.multi.size < 2) { Tools.multi.clear(); for (const l of selLayers()) Tools.multi.add(l.id); }
      const ids = hit.group ? S.doc.layers.filter(l => l.group === hit.group).map(l => l.id) : [hit.id];
      const had = ids.every(id => Tools.multi.has(id));
      ids.forEach(id => had ? Tools.multi.delete(id) : Tools.multi.add(id));
      S.doc.selId = had ? ([...Tools.multi].pop() || null) : hit.id;
      S.editMask = false; UI.refreshAll(); markDirty(true); toolActive = false;
      if (Tools.multi.size > 1) toast(`${Tools.multi.size} selected. Tap Group to keep them together.`);
      return;
    }
    let cur = selLayers();
    if (hit && cur.length > 1 && cur.includes(hit)) {
      if (cur.some(l => l.locked)) { toast('Unlock the group first'); panDrag(); return; }
      pushHistory(); D.drag = { kind: 'gmove', p0: p, orig: cur.map(l => ({ l, x: l.x, y: l.y })) }; return;
    }
    if (S.opt.move.auto && hit && hit !== L) {
      S.doc.selId = hit.id; Tools.multi.clear(); S.editMask = false; L = hit; UI.refreshAll();
      cur = selLayers();
      if (cur.length > 1) {
        if (cur.some(l => l.locked)) { toast('Unlock the group first'); toolActive = false; return; }
        pushHistory(); D.drag = { kind: 'gmove', p0: p, orig: cur.map(l => ({ l, x: l.x, y: l.y })) }; return;
      }
    }
    if (!L || L.locked) { if (L && L.locked) toast('Layer is locked'); D.drag = { kind: 'pan', sx: sp.x, sy: sp.y, px: S.view.px, py: S.view.py }; return; }
    if (isPageBg(L) && !S.editMask) { panDrag(); return; }
    pushHistory();
    D.drag = { kind: 'move', L, p0: p, sp0: sp, x: L.x, y: L.y, maskMove: false };
    return;
  }
  if (t === 'select') {
    if (S.opt.select.shape === 'wand') { colorRangeSelect(p, S.opt.fill.tol); toolActive = false; return; }
    if (S.opt.select.shape === 'lasso') { D.lassoPts = [p]; D.drag = { kind: 'lasso' }; }
    else D.drag = { kind: 'marquee', p0: p, p1: p };
    return;
  }
  if (Tools.cs) { cropDown(sp); return; }
  if (t === 'fade') { fadeDown(p, sp); return; }
  if (t === 'blend') { blendDown(p); return; }
  if (Tools.ps) { psDown(sp); return; }
  if (t === 'crop') {
    if (S.opt.crop.target === 'layer' && !cropLayer()) {
      const L = curLayer();
      if (L && L.type !== 'raster') UI.confirm(`Cropping "${L.name}" needs it as pixels. Rasterize it? Or switch Crop to Whole design.`, 'Rasterize', () => { rasterize(L); initCrop(); markDirty(true); });
      else toast('Select a photo layer to crop, or switch to Whole design');
      toolActive = false; return;
    }
    const cl = cropLayer();
    if (!D.crop || D.crop.lid !== (cl ? cl.id : null)) initCrop();
    const P = cropFromDoc(p), c = D.crop;
    const cs = cropQuad(c);
    for (let i = 0; i < 4; i++) if (Math.hypot(sp.x - cs[i].x, sp.y - cs[i].y) < 28) { D.drag = { kind: 'cropCorner', i, c0: { ...c } }; return; }
    if (P.x > c.x && P.x < c.x + c.w && P.y > c.y && P.y < c.y + c.h) { D.drag = { kind: 'cropMove', p0: P, c0: { ...c } }; return; }
    D.drag = { kind: 'cropNew', p0: P, c0: { ...c } };
    return;
  }
  if (t === 'brush' && Tools.hintMode && Tools.cutoutRefine && curLayer() && curLayer().id === Tools.cutoutRefine) {
    const L = curLayer(), q = docToLocal(L, p.x, p.y);
    D.drag = { kind: 'hint', L, last: q }; Cutout.paintHint(L, q, q);
    return;
  }
  if (t === 'brush' || t === 'eraser') {
    const L = needRaster(t === 'brush' ? 'The Brush' : 'The Eraser'); if (!L) { toolActive = false; return; }
    if (!S.editMask) { pushHistory(); }
    startStroke(L, p, e, t);
    return;
  }
  if (t === 'clone') {
    if (Tools.cloneSetting) { Tools.cloneSrc = p; Tools.cloneSetting = false; UI.renderOpts(); toast('Source set. Now paint where you want the copy.'); markDirty(true); toolActive = false; return; }
    const L = needRaster('Clone Stamp'); if (!L) { toolActive = false; return; }
    if (S.editMask) { toast('Clone works on pixels, not masks'); toolActive = false; return; }
    pushHistory();
    startStroke(L, p, e, 'clone');
    if (!stroke) toolActive = false;
    return;
  }
  if (t === 'blurtool') {
    const L = needRaster('The Blur tool'); if (!L) { toolActive = false; return; }
    if (S.editMask) { toast('The Blur tool works on pixels, not masks'); toolActive = false; return; }
    pushHistory();
    startStroke(L, p, e, 'blurtool');
    return;
  }
  if (t === 'dodge') {
    const L = needRaster('Dodge/Burn'); if (!L) { toolActive = false; return; }
    if (S.editMask) { toast('Dodge/Burn works on pixels'); toolActive = false; return; }
    editRaster(L);
    startStroke(L, p, e, 'dodge');
    return;
  }
  if (t === 'fill') {
    const H = S.editMask ? null : hitLayer(p.x, p.y), C = curLayer();
    const V = H && (H.type === 'shape' || H.type === 'text') ? H : !H && C && !C.locked && (C.type === 'shape' || C.type === 'text') ? C : null;
    if (V) { pushHistory(); setLayerFill(V, S.fgGrad || S.fg); if (V.type === 'shape') V.fillOn = true; S.doc.selId = V.id; Tools.multi.clear(); markDirty(); UI.refreshAll(); toolActive = false; return; }
    doFill(p); toolActive = false; return;
  }
  if (t === 'grad') {
    const L = needRaster('The Gradient'); if (!L) { toolActive = false; return; }
    D.drag = { kind: 'grad', p0: p, p1: p, L };
    return;
  }
  if (t === 'eyedrop') { pickColor(p); D.drag = { kind: 'pick' }; return; }
  if (t === 'text') {
    const hit = hitLayer(p.x, p.y);
    if (hit && hit.type === 'text') { S.doc.selId = hit.id; UI.refreshAll(); UI.openText(hit); toolActive = false; return; }
    UI.openText(null, p);
    toolActive = false;
    return;
  }
  if (t === 'shape') { D.drag = { kind: 'shape', p0: p, p1: p }; return; }
}

function toolMove(sp, p, e) {
  const D = Tools, d = D.drag;
  if (stroke) { strokeTo(p, e); return; }
  if (Tools.cs) { cropMove(sp); return; }
  if (d && d.kind === 'fade') { fadeMove(p); return; }
  if (d && d.kind === 'blend') { d.p1 = p; d.over = hitLayer(p.x, p.y); markDirty(true); return; }
  if (Tools.ps) { psMove(sp); return; }
  if (!d) { if (S.tool === 'eyedrop') pickColor(p); return; }
  if (d.kind === 'hint') { const q = docToLocal(d.L, p.x, p.y); Cutout.paintHint(d.L, d.last, q); d.last = q; return; }
  if (d.kind === 'pan') { S.view.px = d.px + sp.x - d.sx; S.view.py = d.py + sp.y - d.sy; markDirty(true); return; }
  if (d.kind === 'pick') { pickColor(p); return; }
  if ((d.kind === 'move' || d.kind === 'gmove') && !d.live) {
    if (!d.sp0) d.sp0 = sp;
    if (Math.hypot(sp.x - d.sp0.x, sp.y - d.sp0.y) < (e && e.pointerType === 'mouse' ? 2 : 6)) return;
    d.live = true;
  }
  if (d.kind === 'gmove') {
    let dx = p.x - d.p0.x, dy = p.y - d.p0.y;
    if (!d.box0) { for (const o of d.orig) { o.l.x = o.x; o.l.y = o.y; } d.box0 = selBox(d.orig.map(o => o.l)); }
    const s = smartSnap(d, d.box0, dx, dy, d.orig.map(o => o.l), e); dx += s.dx; dy += s.dy;
    for (const o of d.orig) { o.l.x = o.x + dx; o.l.y = o.y + dy; } markDirty(); return;
  }
  if (d.kind === 'gscale') {
    const f = Math.max(0.02, Math.hypot(sp.x - d.cS.x, sp.y - d.cS.y) / Math.max(1, d.d0));
    for (const o of d.orig) { o.l.x = d.c.x + (o.x - d.c.x) * f; o.l.y = d.c.y + (o.y - d.c.y) * f; o.l.sx = o.sx * f; o.l.sy = o.sy * f; }
    markDirty(); return;
  }
  if (d.kind === 'grot') {
    let r = (Math.atan2(sp.y - d.cS.y, sp.x - d.cS.x) - d.a0) / DEG;
    const sn = Math.round(r / 15) * 15; if (Math.abs(r - sn) < 3) r = sn;
    const a = r * DEG, cs = Math.cos(a), sn2 = Math.sin(a);
    for (const o of d.orig) { const rx = o.x - d.c.x, ry = o.y - d.c.y; o.l.x = d.c.x + rx * cs - ry * sn2; o.l.y = d.c.y + rx * sn2 + ry * cs; o.l.rot = o.rot + r; }
    markDirty(); return;
  }
  if (d.kind === 'move') {
    let nx = d.x + p.x - d.p0.x, ny = d.y + p.y - d.p0.y;
    if (!d.maskMove) {
      if (!d.box0) { const x = d.L.x, y = d.L.y; d.L.x = d.x; d.L.y = d.y; d.box0 = selBox([d.L]); d.L.x = x; d.L.y = y; }
      const s = smartSnap(d, d.box0, nx - d.x, ny - d.y, [d.L], e); nx += s.dx; ny += s.dy;
    }
    d.L.x = nx; d.L.y = ny; markDirty(); return;
  }
  if (d.kind === 'scale') {
    const dist = Math.hypot(sp.x - d.cx, sp.y - d.cy);
    const f = Math.max(0.01, dist / Math.max(1, d.d0));
    d.L.sx = d.sx * f; d.L.sy = d.sy * f; markDirty(); UI.layersDirty(); return;
  }
  if (d.kind === 'sx' || d.kind === 'sy') {
    // stretch along local axis
    const a = d.rot * DEG + (d.kind === 'sy' ? Math.PI / 2 : 0);
    const proj0 = (Math.cos(a) * (d.p0.x - d.x) + Math.sin(a) * (d.p0.y - d.y));
    const proj = (Math.cos(a) * (p.x - d.x) + Math.sin(a) * (p.y - d.y));
    const f = proj0 ? proj / proj0 : 1;
    if (d.kind === 'sx') d.L.sx = d.sx * (Math.abs(f) < 0.01 ? 0.01 : f); else d.L.sy = d.sy * (Math.abs(f) < 0.01 ? 0.01 : f);
    markDirty(); return;
  }
  if (d.kind === 'rot') {
    const a = Math.atan2(sp.y - d.cy, sp.x - d.cx);
    let r = d.rot + (a - d.a0) / DEG;
    const snapped = Math.round(r / 15) * 15;
    if (Math.abs(r - snapped) < 3) r = snapped;
    d.L.rot = ((r % 360) + 540) % 360 - 180; markDirty(); return;
  }
  if (d.kind === 'marquee') { d.p1 = p; markDirty(true); return; }
  if (d.kind === 'lasso') { D.lassoPts.push(p); markDirty(true); return; }
  if (d.kind === 'shape' || d.kind === 'grad') { d.p1 = p; markDirty(true); return; }
  if (d.kind === 'cropNew' || d.kind === 'cropMove' || d.kind === 'cropCorner') {
    const P = cropFromDoc(p), bd = cropBounds(), CL = cropLayer();
    const rH = w => { const r = S.opt.crop.ratio; if (!r) return null; const kx = CL ? Math.abs(CL.sx) : 1, ky = CL ? Math.abs(CL.sy) : 1; return Math.abs(w) * kx / (r * ky); };
    let rc;
    if (d.kind === 'cropNew') { let w = P.x - d.p0.x, h = P.y - d.p0.y; const hh = rH(w); if (hh != null) h = Math.sign(h || 1) * hh; rc = normRect(d.p0.x, d.p0.y, w, h); }
    else if (d.kind === 'cropMove') { rc = { ...d.c0, x: d.c0.x + P.x - d.p0.x, y: d.c0.y + P.y - d.p0.y }; rc.x = clamp(rc.x, 0, bd.w - rc.w); rc.y = clamp(rc.y, 0, bd.h - rc.h); }
    else { const c0 = d.c0, opp = [[c0.x + c0.w, c0.y + c0.h], [c0.x, c0.y + c0.h], [c0.x, c0.y], [c0.x + c0.w, c0.y]][d.i]; let w = P.x - opp[0], h = P.y - opp[1]; const hh = rH(w); if (hh != null) h = Math.sign(h || 1) * hh; rc = normRect(opp[0], opp[1], w, h); }
    const x0 = Math.max(0, rc.x), y0 = Math.max(0, rc.y), x1 = Math.min(bd.w, rc.x + rc.w), y1 = Math.min(bd.h, rc.y + rc.h);
    if (x1 - x0 > 2 && y1 - y0 > 2) D.crop = { x: x0, y: y0, w: x1 - x0, h: y1 - y0, lid: d.c0.lid };
    markDirty(true); return;
  }
}
function normRect(x, y, w, h) { return { x: w < 0 ? x + w : x, y: h < 0 ? y + h : y, w: Math.abs(w), h: Math.abs(h) }; }

function toolUp(sp, p, e) {
  const D = Tools, d = D.drag;
  if (stroke) { endStroke(); return; }
  if (Tools.cs) { cropUp(); return; }
  if (D.drag && D.drag.kind === 'fade') { fadeUp(); return; }
  if (D.drag && D.drag.kind === 'blend') { blendUp(); return; }
  if (Tools.ps) { psUp(); return; }
  D.drag = null; D.guides = [];
  if (d && d.kind === 'pan') {
    view.style.cursor = Tools.spacePan ? 'grab' : '';
    if (d.tapClear && Math.hypot(sp.x - d.sx, sp.y - d.sy) < 6) Tools.deselectLayer();
  }
  if (!d) return;
  if (/^(move|scale|rot|sx|sy|gmove|gscale|grot)$/.test(d.kind)) { UI.refreshAll(); scheduleAutosave(); return; }
  if (d.kind === 'marquee') {
    const r = normRect(d.p0.x, d.p0.y, d.p1.x - d.p0.x, d.p1.y - d.p0.y);
    if (r.w < 2 / S.view.zoom && r.h < 2 / S.view.zoom) { if (S.opt.select.op === 'new' && S.sel) { pushHistory(); setSelection(null); toast('Deselected'); } return; }
    applySelShape(ctx => { ctx.beginPath(); S.opt.select.shape === 'ellipse' ? ctx.ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2, 0, 0, Math.PI * 2) : ctx.rect(r.x, r.y, r.w, r.h); ctx.fill(); });
    return;
  }
  if (d.kind === 'lasso') {
    const pts = D.lassoPts; D.lassoPts = null;
    if (pts.length < 3) return;
    applySelShape(ctx => { ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath(); ctx.fill(); });
    return;
  }
  if (d.kind === 'shape') {
    let r = normRect(d.p0.x, d.p0.y, d.p1.x - d.p0.x, d.p1.y - d.p0.y);
    if (r.w < 4 / S.view.zoom && r.h < 4 / S.view.zoom) { const s = Math.min(S.doc.w, S.doc.h) * 0.3; r = { x: p.x - s / 2, y: p.y - s / 2, w: s, h: s }; }
    const k = S.opt.shape.kind;
    if (k === 'line') {
      const dx = d.p1.x - d.p0.x, dy = d.p1.y - d.p0.y, len = Math.max(10, Math.hypot(dx, dy));
      pushHistory();
      const L = shapeLayer('line', len, Math.max(8, S.opt.shape.strokeW || 8) + 4, (d.p0.x + d.p1.x) / 2, (d.p0.y + d.p1.y) / 2);
      L.rot = Math.atan2(dy, dx) / DEG; L.strokeW = Math.max(2, S.opt.shape.strokeW || 8);
      addLayer(L);
    } else {
      pushHistory();
      { const NL = shapeLayer(k, Math.max(4, r.w), Math.max(4, r.h), r.x + r.w / 2, r.y + r.h / 2); if (S.fgGrad && NL.fillOn) setLayerFill(NL, S.fgGrad); addLayer(NL); }
    }
    S.tool = 'move'; UI.renderTools(); UI.renderOpts();
    toast('Shape added. Switched to Move so you can adjust it.');
    return;
  }
  if (d.kind === 'grad') { drawGradient(d.L, d.p0, d.p1); return; }
  if (d.kind === 'hint') { Cutout.recompute(d.L); return; }
}
function cancelTool() {
  if (stroke) {
    const L = stroke.L; L._stroke = null;
    if (stroke.target === 'mask') L.mask = stroke.maskBase;
    stroke = null;
    if (S.history.length) { restore(S.history.pop()); }
  }
  const d = Tools.drag;
  if (d && /^(move|scale|rot|sx|sy|gmove|gscale|grot)$/.test(d.kind)) { if (S.history.length) restore(S.history.pop()); UI.updateUndo && UI.updateUndo(); }
  Tools.drag = null; Tools.lassoPts = null;
  markDirty();
}

/* ---------- selection ops ---------- */
function applySelShape(draw) {
  pushHistory();
  const W = S.doc.w, H = S.doc.h, op = S.opt.select.op;
  const m = mkCanvas(W, H), x = m.getContext('2d');
  if (op !== 'new' && S.sel) x.drawImage(S.sel, 0, 0);
  x.fillStyle = '#fff';
  x.globalCompositeOperation = op === 'sub' ? 'destination-out' : op === 'int' ? 'destination-in' : 'source-over';
  if (op === 'int' && !S.sel) x.globalCompositeOperation = 'source-over';
  draw(x);
  setSelection(m);
  if (selIsEmpty()) setSelection(null);
}
function selectAll() { pushHistory(); const m = mkCanvas(S.doc.w, S.doc.h), x = m.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, S.doc.w, S.doc.h); setSelection(m); }
function deselect() { if (!S.sel) return; pushHistory(); setSelection(null); }
function invertSel() {
  pushHistory();
  const m = mkCanvas(S.doc.w, S.doc.h), x = m.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, S.doc.w, S.doc.h);
  if (S.sel) { x.globalCompositeOperation = 'destination-out'; x.drawImage(S.sel, 0, 0); }
  setSelection(m); if (selIsEmpty()) setSelection(null);
}
function featherSel(r) {
  if (!S.sel) return;
  pushHistory();
  setSelection(blurCanvas(S.sel, r));
}
function selectLayerPixels(L) {
  pushHistory();
  const img = layerImage(L, 0, S.doc.w, S.doc.h, false);
  setSelection(cloneCanvas(img));
}
function colorRangeSelect(p, tol) {
  // magic wand on composite
  renderComp();
  const W = S.doc.w, H = S.doc.h;
  const d = comp.getContext('2d').getImageData(0, 0, W, H).data;
  const mask = floodMask(d, W, H, Math.floor(p.x), Math.floor(p.y), tol, true);
  if (!mask) return;
  applySelShape(x => { const id = x.createImageData(W, H); for (let i = 0; i < W * H; i++) if (mask[i]) { id.data[i * 4 + 3] = 255; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = 255; } const t = mkCanvas(W, H); t.getContext('2d').putImageData(id, 0, 0); x.drawImage(t, 0, 0); });
}
function deleteSelection() {
  const L = curLayer();
  if (!L) return;
  if (!S.sel) { toast('Make a selection first'); return; }
  if (L.type !== 'raster') { toast('Rasterize the layer to delete pixels'); return; }
  const c = editRaster(L), x = c.getContext('2d');
  const s = layerSize(L);
  x.save();
  x.setTransform(new DOMMatrix().translateSelf(s.w / 2, s.h / 2).multiplySelf(layerMatrix(L).inverse()));
  x.globalCompositeOperation = 'destination-out'; x.drawImage(S.sel, 0, 0);
  x.restore();
  markDirty(); toast('Deleted selected pixels');
}
function fillSelection(color) {
  const L = curLayer();
  if (!L || L.type !== 'raster') { toast('Select a pixel layer'); return; }
  const c = editRaster(L), x = c.getContext('2d');
  const s = layerSize(L);
  const f = mkCanvas(S.doc.w, S.doc.h), fx = f.getContext('2d');
  if (S.fgGrad && color === S.fg) {
    // gradient across the selection (or the whole design)
    let bx = { x: 0, y: 0, w: S.doc.w, h: S.doc.h };
    if (S.sel) { const d = S.sel.getContext('2d').getImageData(0, 0, S.doc.w, S.doc.h).data; let a = S.doc.w, b2 = S.doc.h, c2 = -1, e2 = -1; for (let y = 0; y < S.doc.h; y += 2) for (let x2 = 0; x2 < S.doc.w; x2 += 2) if (d[(y * S.doc.w + x2) * 4 + 3] > 10) { if (x2 < a) a = x2; if (x2 > c2) c2 = x2; if (y < b2) b2 = y; if (y > e2) e2 = y; } if (c2 >= a) bx = { x: a, y: b2, w: c2 - a + 2, h: e2 - b2 + 2 }; }
    fx.save(); fx.translate(bx.x + bx.w / 2, bx.y + bx.h / 2); fx.fillStyle = makeGrad(fx, S.fgGrad, bx.w, bx.h); fx.fillRect(-bx.w / 2, -bx.h / 2, bx.w, bx.h); fx.restore();
  } else { fx.fillStyle = color; fx.fillRect(0, 0, S.doc.w, S.doc.h); }
  if (S.sel) { fx.globalCompositeOperation = 'destination-in'; fx.drawImage(S.sel, 0, 0); }
  x.save();
  x.setTransform(new DOMMatrix().translateSelf(s.w / 2, s.h / 2).multiplySelf(layerMatrix(L).inverse()));
  x.drawImage(f, 0, 0);
  x.restore();
  markDirty();
}
function layerViaCopy(cut) {
  const L = curLayer();
  if (!L) return;
  if (!S.sel) { duplicateLayer(L); return; }
  pushHistory();
  const img = layerImage(L, 0, S.doc.w, S.doc.h, false);
  const N = rasterLayer(L.name + (cut ? ' cut' : ' copy'));
  const nx = N.canvas.getContext('2d');
  nx.drawImage(img, 0, 0);
  nx.globalCompositeOperation = 'destination-in'; nx.drawImage(S.sel, 0, 0);
  if (cut && L.type === 'raster') {
    L.canvas = cloneCanvas(L.canvas);
    const x = L.canvas.getContext('2d'), s = layerSize(L);
    x.setTransform(new DOMMatrix().translateSelf(s.w / 2, s.h / 2).multiplySelf(layerMatrix(L).inverse()));
    x.globalCompositeOperation = 'destination-out'; x.drawImage(S.sel, 0, 0);
  }
  setSelection(null, true);
  addLayer(N, true, L);
  toast(cut ? 'Layer via Cut' : 'Layer via Copy');
}

/* ---------- fill ---------- */
function floodMask(d, W, H, sx, sy, tol, contiguous) {
  if (sx < 0 || sy < 0 || sx >= W || sy >= H) return null;
  const i0 = (sy * W + sx) * 4;
  const r0 = d[i0], g0 = d[i0 + 1], b0 = d[i0 + 2], a0 = d[i0 + 3];
  const t = tol * 4;
  const match = i => Math.abs(d[i] - r0) + Math.abs(d[i + 1] - g0) + Math.abs(d[i + 2] - b0) + Math.abs(d[i + 3] - a0) <= t;
  const mask = new Uint8Array(W * H);
  if (!contiguous) { for (let i = 0; i < W * H; i++) if (match(i * 4)) mask[i] = 1; return mask; }
  const stack = [sx, sy];
  while (stack.length) {
    const y = stack.pop(), x0 = stack.pop();
    let x = x0;
    while (x >= 0 && !mask[y * W + x] && match((y * W + x) * 4)) x--;
    x++;
    let up = false, dn = false;
    while (x < W && !mask[y * W + x] && match((y * W + x) * 4)) {
      mask[y * W + x] = 1;
      if (y > 0) { const m = !mask[(y - 1) * W + x] && match(((y - 1) * W + x) * 4); if (m && !up) { stack.push(x, y - 1); up = true; } else if (!m) up = false; }
      if (y < H - 1) { const m = !mask[(y + 1) * W + x] && match(((y + 1) * W + x) * 4); if (m && !dn) { stack.push(x, y + 1); dn = true; } else if (!m) dn = false; }
      x++;
    }
  }
  return mask;
}
function doFill(p) {
  const L = needRaster('The Paint Bucket'); if (!L) return;
  if (S.editMask) { fillMaskAt(L); return; }
  const q = docToLocal(L, p.x, p.y);
  const W = L.canvas.width, H = L.canvas.height;
  const src = L.canvas.getContext('2d').getImageData(0, 0, W, H);
  const mask = floodMask(src.data, W, H, Math.floor(q.x), Math.floor(q.y), S.opt.fill.tol, S.opt.fill.contiguous);
  if (!mask) { toast('Tap inside the layer'); return; }
  const c = editRaster(L), x = c.getContext('2d');
  const fillC = mkCanvas(W, H), fx = fillC.getContext('2d');
  const id = fx.createImageData(W, H), o = id.data;
  const { r, g, b } = hexToRgb(S.fg);
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let i = 0; i < W * H; i++) if (mask[i]) {
    o[i * 4] = r; o[i * 4 + 1] = g; o[i * 4 + 2] = b; o[i * 4 + 3] = 255;
    const px = i % W, py = (i - px) / W; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
  }
  fx.putImageData(id, 0, 0);
  if (S.fgGrad && x1 >= x0) {
    // gradient fill across the filled area
    fx.save(); fx.globalCompositeOperation = 'source-in';
    fx.translate((x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2);
    fx.fillStyle = makeGrad(fx, S.fgGrad, x1 - x0 + 1, y1 - y0 + 1); fx.fillRect(-(x1 - x0 + 1) / 2, -(y1 - y0 + 1) / 2, x1 - x0 + 1, y1 - y0 + 1);
    fx.restore();
  }
  clipToSelection(fx, L);
  x.drawImage(fillC, 0, 0);
  markDirty();
}
function fillMaskAt(L) {
  const m = editMaskCanvas(L), x = m.getContext('2d');
  const { r, g, b } = hexToRgb(S.fg);
  const hide = (r * 0.3 + g * 0.59 + b * 0.11) < 128;
  const f = mkCanvas(m.width, m.height), fx = f.getContext('2d');
  fx.fillStyle = '#fff'; fx.fillRect(0, 0, m.width, m.height);
  clipToSelection(fx, L, true);
  x.globalCompositeOperation = hide ? 'destination-out' : 'source-over'; x.drawImage(f, 0, 0);
  markDirty();
}

/* ---------- gradient ---------- */
function drawGradient(L, p0, p1) {
  if (Math.hypot(p1.x - p0.x, p1.y - p0.y) < 2) return;
  const o = S.opt.grad;
  const mkGrad = (x, a, b) => {
    let g;
    if (o.type === 'radial') g = x.createRadialGradient(a.x, a.y, 0, a.x, a.y, Math.hypot(b.x - a.x, b.y - a.y));
    else g = x.createLinearGradient(a.x, a.y, b.x, b.y);
    if (o.mode === 'custom' && S.fgGrad) [...S.fgGrad.stops].sort((a, b) => a.p - b.p).forEach(s => g.addColorStop(clamp(s.p, 0, 1), s.c));
    else if (o.mode === 'fgbg' || o.mode === 'custom') { g.addColorStop(0, S.fg); g.addColorStop(1, S.bg); }
    else if (o.mode === 'fgclear') { g.addColorStop(0, S.fg); g.addColorStop(1, hexA(S.fg, 0)); }
    else if (o.mode === 'sunset') { ['#2b1055', '#7597de', '#ff7e5f', '#feb47b'].forEach((c, i) => g.addColorStop(i / 3, c)); }
    else if (o.mode === 'neon') { ['#ff00cc', '#3333ff', '#00e5ff'].forEach((c, i) => g.addColorStop(i / 2, c)); }
    else if (o.mode === 'gold') { ['#7a5a12', '#f7e08b', '#b8862b', '#fff3b0', '#8a6a1a'].forEach((c, i) => g.addColorStop(i / 4, c)); }
    return g;
  };
  if (S.editMask) {
    const m = editMaskCanvas(L), x = m.getContext('2d');
    // mask gradient: fg position hidden → revealed (black to white)
    x.globalCompositeOperation = 'copy';
    const a = docToMask(L, p0.x, p0.y), b = docToMask(L, p1.x, p1.y);
    const g = o.type === 'radial' ? x.createRadialGradient(a.x, a.y, 0, a.x, a.y, Math.hypot(b.x - a.x, b.y - a.y)) : x.createLinearGradient(a.x, a.y, b.x, b.y);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)');
    x.fillStyle = g; x.fillRect(0, 0, m.width, m.height);
    markDirty(); return;
  }
  const c = editRaster(L), x = c.getContext('2d');
  const s = layerSize(L);
  const f = mkCanvas(s.w, s.h), fx = f.getContext('2d');
  const a = docToLocal(L, p0.x, p0.y), b = docToLocal(L, p1.x, p1.y);
  fx.fillStyle = mkGrad(fx, a, b); fx.fillRect(0, 0, s.w, s.h);
  clipToSelection(fx, L);
  x.drawImage(f, 0, 0);
  markDirty();
}

/* ---------- eyedropper ---------- */
function pickColor(p) {
  const x = Math.floor(p.x), y = Math.floor(p.y);
  if (x < 0 || y < 0 || x >= S.doc.w || y >= S.doc.h) return;
  let d;
  if (S.opt.eyedrop.all) d = comp.getContext('2d').getImageData(x, y, 1, 1).data;
  else { const L = curLayer(); const img = layerImage(L, 0, S.doc.w, S.doc.h, false); d = img.getContext('2d').getImageData(x, y, 1, 1).data; }
  if (d[3] === 0) return;
  S.fg = rgbToHex(d[0], d[1], d[2]);
  UI.renderSwatches();
}

/* ---------- crop (selected photo, or whole design) ---------- */
function cropLayer() { if (S.opt.crop.target !== 'layer') return null; const L = curLayer(); return L && L.type === 'raster' && !L.locked ? L : null; }
function cropBounds() { const L = cropLayer(); return L ? { w: L.canvas.width, h: L.canvas.height } : { w: S.doc.w, h: S.doc.h }; }
function cropToDoc(x, y) { const L = cropLayer(); if (!L) return { x, y }; const s = layerSize(L); const q = layerMatrix(L).transformPoint(new DOMPoint(x - s.w / 2, y - s.h / 2)); return { x: q.x, y: q.y }; }
function cropFromDoc(p) { const L = cropLayer(); return L ? docToLocal(L, p.x, p.y) : p; }
function cropQuad(c) { return [[c.x, c.y], [c.x + c.w, c.y], [c.x + c.w, c.y + c.h], [c.x, c.y + c.h]].map(([x, y]) => { const d = cropToDoc(x, y); return toScreen(d.x, d.y); }); }
function initCrop() { const b = cropBounds(), L = cropLayer(); Tools.crop = { x: 0, y: 0, w: b.w, h: b.h, lid: L ? L.id : null }; }
function applyCrop() {
  const c = Tools.crop;
  if (!c || c.w < 2 || c.h < 2) { toast('Drag a crop box first'); return; }
  const L = cropLayer();
  const rx = Math.round(c.x), ry = Math.round(c.y), W = Math.round(c.w), H = Math.round(c.h);
  if (L && c.lid === L.id) {
    if (rx === 0 && ry === 0 && W === L.canvas.width && H === L.canvas.height) { toast('Drag the corners to choose what to keep'); return; }
    pushHistory();
    const center = cropToDoc(rx + W / 2, ry + H / 2);
    const nc = mkCanvas(W, H); nc.getContext('2d').drawImage(L.canvas, -rx, -ry);
    if (L.mask) { const m = mkCanvas(W, H); m.getContext('2d').drawImage(L.mask, -rx - (L.mask.width - L.canvas.width) / 2, -ry - (L.mask.height - L.canvas.height) / 2); L.mask = m; }
    if (L._matte) { const m = mkCanvas(W, H); m.getContext('2d').drawImage(L._matte, -rx, -ry); L._matte = m; }
    if (L._aiMatte) { const m = mkCanvas(W, H); m.getContext('2d').drawImage(L._aiMatte, -rx, -ry); L._aiMatte = m; }
    if (L._origCanvas) { const m = mkCanvas(W, H); m.getContext('2d').drawImage(L._origCanvas, -rx, -ry); L._origCanvas = m; }
    L._hints = null; L._baseMatte = null;
    L.canvas = nc; L.x = center.x; L.y = center.y;
    initCrop(); markDirty(); UI.refreshAll(); toast(`Photo cropped to ${W} × ${H}`);
    return;
  }
  if (rx === 0 && ry === 0 && W === S.doc.w && H === S.doc.h) { toast('Drag the corners to choose what to keep'); return; }
  pushHistory();
  for (const X of allLayers()) { X.x -= rx; X.y -= ry; }
  S.doc.w = W; S.doc.h = H;
  setSelection(null, true);
  initCrop();
  fitView(); markDirty(); UI.refreshAll(); toast(`Design cropped to ${W} × ${H}`);
}

/* ---------- overlay drawing ---------- */
Tools.overlay = function (c) {
  const D = Tools, z = S.view.zoom;
  const L = curLayer();
  // layer bounds + handles in move tool
  if (S.tool === 'move' && L && L.visible) {
    const ls = selLayers(), many = ls.length > 1;
    c.save();
    c.strokeStyle = '#f2542d'; c.lineWidth = 1.5;
    const outline = l => { const pts = layerCorners(l).map(p => toScreen(p.x, p.y)); c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.closePath(); c.stroke(); };
    if (many) {
      c.save(); c.setLineDash([4, 4]); c.globalAlpha = 0.7; ls.forEach(outline); c.restore();
      const b = selBox(ls), a = toScreen(b.x0, b.y0), z2 = toScreen(b.x1, b.y1);
      c.strokeRect(a.x, a.y, z2.x - a.x, z2.y - a.y);
    } else outline(L);
    if (!ls.some(l => l.locked)) {
      for (const h of handles(L)) {
        const isRot = h.k === 'rot' || h.k === 'grot';
        if (isRot) { c.beginPath(); c.moveTo(h.top.x, h.top.y); c.lineTo(h.x, h.y); c.stroke(); }
        c.beginPath(); c.fillStyle = isRot ? '#f2542d' : '#fff';
        if (h.k === 'scale' || h.k === 'gscale' || isRot) c.arc(h.x, h.y, 7, 0, Math.PI * 2); else c.rect(h.x - 5, h.y - 5, 10, 10);
        c.fill(); c.stroke();
      }
    }
    c.restore();
  }
  if (D.guides && D.guides.length) drawGuides(c, D.guides);
  const d = D.drag;
  c.save(); c.setLineDash([5, 4]); c.lineWidth = 1.2; c.strokeStyle = '#fff';
  if (d && d.kind === 'marquee') {
    const r = normRect(d.p0.x, d.p0.y, d.p1.x - d.p0.x, d.p1.y - d.p0.y), a = toScreen(r.x, r.y);
    c.beginPath();
    S.opt.select.shape === 'ellipse' ? c.ellipse(a.x + r.w * z / 2, a.y + r.h * z / 2, r.w * z / 2, r.h * z / 2, 0, 0, Math.PI * 2) : c.rect(a.x, a.y, r.w * z, r.h * z);
    c.stroke(); c.strokeStyle = '#000'; c.lineDashOffset = 4; c.stroke();
  }
  if (D.lassoPts) {
    c.beginPath(); D.lassoPts.forEach((q, i) => { const s = toScreen(q.x, q.y); i ? c.lineTo(s.x, s.y) : c.moveTo(s.x, s.y); }); c.stroke();
  }
  if (d && d.kind === 'shape') {
    const r = normRect(d.p0.x, d.p0.y, d.p1.x - d.p0.x, d.p1.y - d.p0.y), a = toScreen(r.x, r.y);
    c.setLineDash([]); c.strokeStyle = '#f2542d'; c.lineWidth = 2;
    c.beginPath();
    if (S.opt.shape.kind === 'line') { const s0 = toScreen(d.p0.x, d.p0.y), s1 = toScreen(d.p1.x, d.p1.y); c.moveTo(s0.x, s0.y); c.lineTo(s1.x, s1.y); }
    else shapePath(c, S.opt.shape.kind, a.x, a.y, r.w * z, r.h * z, { radius: 24 * z, points: 5, inner: 0.45 });
    c.stroke();
  }
  if (d && d.kind === 'grad') {
    const s0 = toScreen(d.p0.x, d.p0.y), s1 = toScreen(d.p1.x, d.p1.y);
    c.setLineDash([]); c.strokeStyle = '#fff'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(s0.x, s0.y); c.lineTo(s1.x, s1.y); c.stroke();
    c.fillStyle = S.fg; c.beginPath(); c.arc(s0.x, s0.y, 7, 0, 7); c.fill(); c.stroke();
    c.fillStyle = S.bg; c.beginPath(); c.arc(s1.x, s1.y, 7, 0, 7); c.fill(); c.stroke();
  }
  c.restore();
  if (Tools.cutoutRefine && Tools.hintMode) {
    const HL = S.doc.layers.find(x => x.id === Tools.cutoutRefine);
    if (HL && HL._hints) {
      const s = layerSize(HL);
      c.save(); c.translate(S.view.px, S.view.py); c.scale(z, z);
      c.translate(HL.x, HL.y); c.rotate(HL.rot * DEG); c.scale(HL.sx, HL.sy);
      c.globalAlpha = 0.45; c.drawImage(HL._hints, -s.w / 2, -s.h / 2); c.restore();
    }
  }
  if (S.tool === 'crop') {
    const cl = cropLayer();
    if (!D.crop || D.crop.lid !== (cl ? cl.id : null)) { if (S.opt.crop.target === 'canvas' || cl) initCrop(); else D.crop = null; }
  }
  if (Tools.cs) { cropOverlay(c); return; }
  if (S.tool === 'fade') fadeOverlay(c);
  if (S.tool === 'blend') blendOverlay(c);
  if (Tools.ps) { psOverlay(c); return; }
  if (S.tool === 'crop' && D.crop && S.opt.crop.target === 'canvas') {
    const cr = D.crop, q = cropQuad(cr), bd = cropBounds(), full = cropQuad({ x: 0, y: 0, w: bd.w, h: bd.h });
    const poly = pts => { pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath(); };
    c.save(); c.fillStyle = '#000b';
    c.beginPath(); poly(full); poly(q); c.fill('evenodd');
    c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); poly(q); c.stroke();
    c.globalAlpha = 0.5; c.lineWidth = 1;
    const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    for (let i = 1; i < 3; i++) {
      const t3 = i / 3, a1 = lerp(q[0], q[1], t3), b1 = lerp(q[3], q[2], t3), a2 = lerp(q[0], q[3], t3), b2 = lerp(q[1], q[2], t3);
      c.beginPath(); c.moveTo(a1.x, a1.y); c.lineTo(b1.x, b1.y); c.moveTo(a2.x, a2.y); c.lineTo(b2.x, b2.y); c.stroke();
    }
    c.globalAlpha = 1; c.fillStyle = '#fff';
    for (const p of q) { c.beginPath(); c.arc(p.x, p.y, 9, 0, 7); c.fill(); }
    c.font = '600 12px system-ui,sans-serif'; c.fillText(`${Math.round(cr.w)} × ${Math.round(cr.h)}`, q[0].x + 8, q[0].y - 10);
    c.restore();
  }
  if (S.tool === 'clone' && Tools.cloneSrc) {
    const s = toScreen(Tools.cloneSrc.x, Tools.cloneSrc.y);
    c.save(); c.strokeStyle = '#fff'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(s.x - 10, s.y); c.lineTo(s.x + 10, s.y); c.moveTo(s.x, s.y - 10); c.lineTo(s.x, s.y + 10); c.stroke(); c.restore();
  }
  // brush cursor
  if (D.hover && ['brush', 'eraser', 'clone', 'dodge', 'blurtool'].includes(S.tool)) {
    const s = toScreen(D.hover.x, D.hover.y), r = S.opt[S.tool].size * z / 2;
    c.save(); c.lineWidth = 1; c.strokeStyle = '#000'; c.beginPath(); c.arc(s.x, s.y, r + 0.5, 0, 7); c.stroke();
    c.strokeStyle = '#fff'; c.beginPath(); c.arc(s.x, s.y, Math.max(1, r - 0.5), 0, 7); c.stroke(); c.restore();
  }
};

/* ---------- keyboard shortcuts (laptop) ---------- */
document.addEventListener('keydown', e => {
  if (!S.doc) return;
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && k === 'y') { e.preventDefault(); redo(); return; }
  if (mod && k === 'a') { e.preventDefault(); selectAll(); return; }
  if (mod && k === 'd') { e.preventDefault(); deselect(); return; }
  if (mod && e.shiftKey && k === 'i') { e.preventDefault(); invertSel(); return; }
  if (mod && k === 'g') { e.preventDefault(); layerAction(e.shiftKey ? 'ungroup' : 'group'); return; }
  if (mod && k === 'j') { e.preventDefault(); layerAction('dup'); return; }
  if (mod && k === 'c' && !S.sel) { e.preventDefault(); layerAction('copy'); return; }
  if (mod && k === 'v') { if (Tools.clip) { e.preventDefault(); layerAction('paste'); } return; }
  if (mod && (e.code === 'BracketRight' || e.code === 'BracketLeft')) { e.preventDefault(); layerAction(e.code === 'BracketRight' ? (e.shiftKey ? 'front' : 'fwd') : (e.shiftKey ? 'bottom' : 'back')); return; }
  if (mod && k === 'e') { e.preventDefault(); e.shiftKey ? mergeVisible() : mergeDown(curLayer()); return; }
  if (mod && k === 's') { e.preventDefault(); UI.saveProject(); return; }
  if (mod && k === '0') { e.preventDefault(); fitView(); return; }
  if (mod && (k === '=' || k === '+')) { e.preventDefault(); zoomAt({ x: view.clientWidth / 2, y: view.clientHeight / 2 }, S.view.zoom * 1.25); return; }
  if (mod && k === '-') { e.preventDefault(); zoomAt({ x: view.clientWidth / 2, y: view.clientHeight / 2 }, S.view.zoom / 1.25); return; }
  if (mod && k === 'i') { e.preventDefault(); Adjust.quick('invert'); return; }
  if (mod && e.shiftKey && k === 'u') { e.preventDefault(); Adjust.quick('desaturate'); return; }
  if (mod) return;
  if (k === 'delete' || k === 'backspace') { e.preventDefault(); S.sel ? deleteSelection() : layerAction('del'); return; }
  if (k === 'x') { [S.fg, S.bg] = [S.bg, S.fg]; UI.renderSwatches(); return; }
  if (k === 'd') { S.fg = '#000000'; S.bg = '#ffffff'; UI.renderSwatches(); return; }
  if (k === '[' || k === ']') { const o = S.opt[S.tool]; if (o && o.size) { o.size = clamp(Math.round(o.size * (k === ']' ? 1.2 : 1 / 1.2)), 1, 800); UI.renderOpts(); markDirty(true); } return; }
  if (k === 'pageup' || k === 'pagedown') { e.preventDefault(); gotoPage(S.doc.page + (k === 'pagedown' ? 1 : -1)); return; }
  if (k === 'enter' && Tools.cs) { Tools.cropDone(); return; }
  if (k === 'escape' && Tools.cs) { Tools.cropCancel(); return; }
  if (k === 'enter' && Tools.ps) { Tools.perspDone(); return; }
  if (k === 'escape' && Tools.ps) { Tools.perspCancel(); return; }
  if (k === 'enter' && S.tool === 'crop') { applyCrop(); return; }
  if (k === 'escape') {
    if (S.tool === 'crop') { Tools.crop = null; markDirty(true); UI.renderOpts(); }
    else if ($('sheet').classList.contains('open')) UI.closeSheet();
    else Tools.deselectLayer();
    return;
  }
  const map = { v: 'move', m: 'select', l: 'select', c: 'crop', b: 'brush', e: 'eraser', s: 'clone', o: 'dodge', r: 'blurtool', g: 'fill', f: 'fade', w: 'blend', t: 'text', u: 'shape', i: 'eyedrop', h: 'hand' };
  if (map[k]) {
    if (k === 'g' && S.tool === 'fill') UI.setTool('grad');
    else { if (k === 'l') S.opt.select.shape = 'lasso'; if (k === 'm' && S.opt.select.shape === 'lasso') S.opt.select.shape = 'rect'; UI.setTool(map[k]); }
  }
  // arrow nudge
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k) && S.tool === 'move') {
    const L = curLayer(); if (!L || L.locked) return; e.preventDefault();
    pushHistory('nudge'); const st = e.shiftKey ? 10 : 1;
    for (const X of selLayers()) { if (k === 'arrowleft') X.x -= st; if (k === 'arrowright') X.x += st; if (k === 'arrowup') X.y -= st; if (k === 'arrowdown') X.y += st; }
    markDirty();
  }
});

/* =========================================================
   Crop like Canva: frame over the full photo, drag the photo inside it,
   pinch to zoom, straighten, aspect ratios. Non-destructive: the uncropped
   photo is kept (L.cropSrc + L.cropT), so cropping again shows it all.
   Session space = the layer's own space at the start, centered on the layer.
   ========================================================= */
Tools.cs = null;
const CROP_RATIOS = [['free', 'Free'], ['orig', 'Original'], [1, '1:1'], [0.8, '4:5'], [1.25, '5:4'], [0.5625, '9:16'], [1.7778, '16:9'], [1.5, '3:2'], [0.6667, '2:3'], [0.7071, 'A4']];
function canvasSig(cv) {
  if (!cv) return null;
  const t = mkCanvas(8, 8), x = t.getContext('2d', { willReadFrequently: true });
  x.drawImage(cv, 0, 0, 8, 8);
  return [cv.width, cv.height, ...x.getImageData(0, 0, 8, 8).data];
}
function sigSame(a, b) {
  if (!a || !b || a.length !== b.length || a[0] !== b[0] || a[1] !== b[1]) return false;
  for (let i = 2; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 6) return false;
  return true;
}
/* is the kept uncropped photo still valid (no pixel edits since the crop)? */
function cropKeepOk(L) {
  return !!(L.cropSrc && L.cropT && sigSame(L.cropT.sig, canvasSig(L.canvas)) && (!L.mask || sigSame(L.cropT.msig, canvasSig(L.mask))) && (!!L.mask === !!L.cropSrcMask));
}
function csToDoc(cs, x, y) { const q = layerMatrix(cs.L).transformPoint(new DOMPoint(x, y)); return { x: q.x, y: q.y }; }
function csFromDoc(cs, p) { const q = layerMatrix(cs.L).inverse().transformPoint(new DOMPoint(p.x, p.y)); return { x: q.x, y: q.y }; }
function csFromScreen(cs, sp) { return csFromDoc(cs, toDoc(sp.x, sp.y)); }
function csScreen(cs, x, y) { const d = csToDoc(cs, x, y); return toScreen(d.x, d.y); }
const rot2 = (x, y, a) => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) });
function frCorners(f) { return [[f.x0, f.y0], [f.x1, f.y0], [f.x1, f.y1], [f.x0, f.y1]]; }
/* does the photo cover the whole frame? */
function csCovers(cs, f, im = cs.im) {
  const hw = cs.sw / 2 + 0.5, hh = cs.sh / 2 + 0.5;
  return frCorners(f).every(([x, y]) => { const q = rot2(x - im.cx, y - im.cy, -im.a); return Math.abs(q.x / im.k) <= hw && Math.abs(q.y / im.k) <= hh; });
}
/* smallest zoom that can cover the frame at this angle */
function csKmin(cs, f, a) {
  const hx = (f.x1 - f.x0) / 2, hy = (f.y1 - f.y0) / 2;
  let k = 0;
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const q = rot2(sx * hx, sy * hy, -a); k = Math.max(k, Math.abs(q.x) / (cs.sw / 2), Math.abs(q.y) / (cs.sh / 2)); }
  return k;
}
/* zoom up if needed, then slide the photo so it covers the frame (exact, also when straightened) */
function csFit(cs) {
  const f = cs.fr, im = cs.im, cx = (f.x0 + f.x1) / 2, cy = (f.y0 + f.y1) / 2;
  im.k = Math.max(im.k, csKmin(cs, f, im.a) * 1.0005);
  const q = frCorners(f).map(([x, y]) => rot2(x - cx, y - cy, -im.a)).map(p => ({ x: p.x / im.k, y: p.y / im.k }));
  let o = rot2(im.cx - cx, im.cy - cy, -im.a); o = { x: o.x / im.k, y: o.y / im.k };
  const lo = v => Math.max(...q.map(p => p[v])) - (v === 'x' ? cs.sw : cs.sh) / 2, hi = v => Math.min(...q.map(p => p[v])) + (v === 'x' ? cs.sw : cs.sh) / 2;
  o.x = clamp(o.x, lo('x'), hi('x')); o.y = clamp(o.y, lo('y'), hi('y'));
  const b = rot2(o.x * im.k, o.y * im.k, im.a);
  im.cx = cx + b.x; im.cy = cy + b.y;
}
/* aspect of the frame as it looks on the design (layer may be stretched) */
function csRho(cs, r) { return r * Math.abs(cs.L.sy) / Math.abs(cs.L.sx); }
function csMinSize(cs) { return Math.max(8, 36 / (S.view.zoom * Math.max(0.01, Math.min(Math.abs(cs.L.sx), Math.abs(cs.L.sy))))); }

Tools.cropStart = L => {
  if (Tools.cs) Tools.cropDone();
  if (!L || L.type !== 'raster') { toast('Select a photo to crop'); return false; }
  if (L.locked) { toast('This layer is locked'); return false; }
  const W = L.canvas.width, H = L.canvas.height;
  const keep = cropKeepOk(L);
  const src = keep ? L.cropSrc : L.canvas, srcMask = keep ? L.cropSrcMask || null : L.mask || null;
  const t = keep ? L.cropT : null;
  const cs = Tools.cs = {
    L, src, srcMask, sw: src.width, sh: src.height, kept: keep,
    fr: { x0: -W / 2, y0: -H / 2, x1: W / 2, y1: H / 2 },
    im: t ? { cx: t.ox, cy: t.oy, k: t.k, a: t.a } : { cx: 0, cy: 0, k: 1, a: 0 },
    ratio: 'free', view: { ...S.view }, prevTool: S.tool
  };
  cs.start = JSON.stringify([cs.fr, cs.im]);
  cs.kBase = cs.im.k;
  // what the photo looks like (with its mask) for the crop view
  cs.show = src;
  if (srcMask) { cs.show = cloneCanvas(src); const x = cs.show.getContext('2d'); x.globalCompositeOperation = 'destination-in'; x.drawImage(srcMask, 0, 0); }
  L._cropHide = true;
  S.tool = 'crop'; S.opt.crop.target = 'layer';
  UI.renderTools(); UI.renderOpts(); UI.cropBar(true);
  csFrameView(cs);
  markDirty();
  return true;
};
/* zoom the view so the whole photo fits above the crop panel */
function csFrameView(cs) {
  const vr = view.getBoundingClientRect(), bar = $('cropBar'), bt = bar && !bar.hidden ? bar.getBoundingClientRect().top : vr.bottom;
  const im = cs.im, pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => { const q = rot2(sx * cs.sw / 2 * im.k, sy * cs.sh / 2 * im.k, im.a); return csToDoc(cs, im.cx + q.x, im.cy + q.y); });
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const aw = vr.width - 48, ah = bt - vr.top - 48;
  if (aw < 60 || ah < 60) return;
  const z = Math.min(aw / (x1 - x0), ah / (y1 - y0), 8);
  S.view.zoom = z; S.view.px = vr.width / 2 - (x0 + x1) / 2 * z; S.view.py = 24 + ah / 2 - (y0 + y1) / 2 * z;
  markDirty(true);
}
function csEnd(cs) {
  cs.L._cropHide = false; delete cs.L._cropHide;
  Object.assign(S.view, cs.view);
  Tools.cs = null; Tools.drag = null;
  UI.cropBar(false);
  S.tool = 'move'; UI.renderTools(); UI.renderOpts();
  markDirty(); UI.refreshAll();
}
Tools.cropCancel = () => { const cs = Tools.cs; if (cs) csEnd(cs); };
Tools.cropDone = () => {
  const cs = Tools.cs; if (!cs) return;
  const L = cs.L;
  if (!S.doc.layers.includes(L)) { csEnd(cs); return; }
  if (JSON.stringify([cs.fr, cs.im]) === cs.start) { csEnd(cs); return; }
  const f = cs.fr, im = cs.im, fw = f.x1 - f.x0, fh = f.y1 - f.y0, fcx = (f.x0 + f.x1) / 2, fcy = (f.y0 + f.y1) / 2;
  // keep the photo's own resolution: output pixels = source pixels, the layer scale makes up the size
  const res = Math.min(1 / im.k, 8000 / Math.max(fw, fh));
  const W = Math.max(1, Math.round(fw * res)), H = Math.max(1, Math.round(fh * res));
  const render = srcC => {
    const o = mkCanvas(W, H), x = o.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.setTransform(W / fw, 0, 0, H / fh, W / 2, H / 2);
    x.translate(im.cx - fcx, im.cy - fcy); x.rotate(im.a); x.scale(im.k, im.k);
    x.drawImage(srcC, -srcC.width / 2, -srcC.height / 2);
    return o;
  };
  pushHistory();
  const center = csToDoc(cs, fcx, fcy);
  if (!cs.kept) for (const k of ['_matte', '_aiMatte', '_origCanvas']) if (L[k] && L[k].width === cs.sw && L[k].height === cs.sh) L[k] = render(L[k]); else L[k] = null;
  else { L._matte = L._aiMatte = L._origCanvas = null; }
  L._hints = null; L._baseMatte = null;
  L.canvas = render(cs.src);
  L.mask = cs.srcMask ? render(cs.srcMask) : null;
  L.x = center.x; L.y = center.y;
  L.sx *= fw / W; L.sy *= fh / H;
  const whole = Math.abs(im.a) < 1e-6 && W === cs.sw && H === cs.sh && Math.abs((im.cx - fcx) * W / fw) < 0.5 && Math.abs((im.cy - fcy) * H / fh) < 0.5;
  if (whole) { delete L.cropSrc; delete L.cropSrcMask; delete L.cropT; }
  else {
    L.cropSrc = cs.src; L.cropSrcMask = cs.srcMask;
    L.cropT = { ox: (im.cx - fcx) * W / fw, oy: (im.cy - fcy) * H / fh, k: im.k * W / fw, a: im.a, sig: canvasSig(L.canvas), msig: L.mask ? canvasSig(L.mask) : null };
  }
  csEnd(cs);
  toast('Cropped. Tap Crop again any time to change it.');
};
Tools.cropReset = () => {
  const cs = Tools.cs; if (!cs) return;
  const im = cs.im, k = im.k;
  im.a = 0; im.k = k;
  const hw = cs.sw * k / 2, hh = cs.sh * k / 2;
  cs.fr = { x0: im.cx - hw, y0: im.cy - hh, x1: im.cx + hw, y1: im.cy + hh };
  cs.ratio = 'free'; cs.kBase = im.k;
  UI.cropBar(true); csFrameView(cs); markDirty(true);
};
Tools.cropRatio = r => {
  const cs = Tools.cs; if (!cs) return;
  cs.ratio = r;
  if (r !== 'free') {
    const rr = r === 'orig' ? (cs.sw * Math.abs(cs.L.sx)) / (cs.sh * Math.abs(cs.L.sy)) : +r, rho = csRho(cs, rr);
    // biggest frame of that shape the photo can fill, centred on the photo
    const im = cs.im, test = s => { const w = s, h = s / rho; return { x0: im.cx - w / 2, y0: im.cy - h / 2, x1: im.cx + w / 2, y1: im.cy + h / 2 }; };
    let lo = 0, hi = Math.hypot(cs.sw, cs.sh) * im.k * 2;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (csCovers(cs, test(m))) lo = m; else hi = m; }
    cs.fr = test(lo * 0.999);
    csFrameView(cs);
  }
  UI.cropBar(true); markDirty(true);
};
Tools.cropStraighten = deg => {
  const cs = Tools.cs; if (!cs) return;
  cs.im.a = deg * DEG; cs.im.k = cs.kBase; csFit(cs); markDirty(true);
};
Tools.cropZoom = f => {
  const cs = Tools.cs; if (!cs) return;
  const km = csKmin(cs, cs.fr, cs.im.a);
  cs.im.k = km * f; cs.kBase = cs.im.k; csFit(cs); markDirty(true);
};
/* pointer handling inside a crop session */
function cropDown(sp) {
  const cs = Tools.cs, f = cs.fr, D = Tools;
  const q = frCorners(f).map(([x, y]) => csScreen(cs, x, y));
  for (let i = 0; i < 4; i++) if (Math.hypot(sp.x - q[i].x, sp.y - q[i].y) < 30) { D.drag = { kind: 'cropC', i, f0: { ...f } }; return; }
  if (cs.ratio === 'free') {
    const mids = [[(f.x0 + f.x1) / 2, f.y0, 'y0'], [f.x1, (f.y0 + f.y1) / 2, 'x1'], [(f.x0 + f.x1) / 2, f.y1, 'y1'], [f.x0, (f.y0 + f.y1) / 2, 'x0']];
    for (const [x, y, side] of mids) { const s = csScreen(cs, x, y); if (Math.hypot(sp.x - s.x, sp.y - s.y) < 26) { D.drag = { kind: 'cropE', side, f0: { ...f } }; return; } }
  }
  const P = csFromScreen(cs, sp), im = cs.im;
  const l = rot2(P.x - im.cx, P.y - im.cy, -im.a), onImg = Math.abs(l.x / im.k) <= cs.sw / 2 && Math.abs(l.y / im.k) <= cs.sh / 2;
  const inFrame = P.x >= f.x0 && P.x <= f.x1 && P.y >= f.y0 && P.y <= f.y1;
  if (onImg || inFrame) { D.drag = { kind: 'cropPan', P0: P, c0: { x: im.cx, y: im.cy } }; return; }
  D.drag = { kind: 'cropOut', sp0: sp, px: S.view.px, py: S.view.py, moved: false };
}
function cropMove(sp) {
  const cs = Tools.cs, d = Tools.drag; if (!d) return;
  if (d.kind === 'cropPan') { const P = csFromScreen(cs, sp); cs.im.cx = d.c0.x + P.x - d.P0.x; cs.im.cy = d.c0.y + P.y - d.P0.y; csFit(cs); markDirty(true); return; }
  if (d.kind === 'cropOut') { const dx = sp.x - d.sp0.x, dy = sp.y - d.sp0.y; if (Math.hypot(dx, dy) > 6) d.moved = true; if (d.moved) { S.view.px = d.px + dx; S.view.py = d.py + dy; markDirty(true); } return; }
  const P = csFromScreen(cs, sp), f0 = d.f0, mn = csMinSize(cs);
  let f1 = { ...f0 };
  if (d.kind === 'cropE') {
    if (d.side === 'x0') f1.x0 = Math.min(P.x, f0.x1 - mn); if (d.side === 'x1') f1.x1 = Math.max(P.x, f0.x0 + mn);
    if (d.side === 'y0') f1.y0 = Math.min(P.y, f0.y1 - mn); if (d.side === 'y1') f1.y1 = Math.max(P.y, f0.y0 + mn);
  } else {
    const i = d.i, ax = i === 0 || i === 3 ? f0.x1 : f0.x0, ay = i < 2 ? f0.y1 : f0.y0, sx = i === 0 || i === 3 ? -1 : 1, sy = i < 2 ? -1 : 1;
    let w = Math.max(mn, sx * (P.x - ax)), h = Math.max(mn, sy * (P.y - ay));
    if (cs.ratio !== 'free') { const rr = cs.ratio === 'orig' ? (cs.sw * Math.abs(cs.L.sx)) / (cs.sh * Math.abs(cs.L.sy)) : +cs.ratio, rho = csRho(cs, rr); if (w / h > rho) h = w / rho; else w = h * rho; }
    const xa = ax + sx * w, ya = ay + sy * h;
    f1 = { x0: Math.min(ax, xa), x1: Math.max(ax, xa), y0: Math.min(ay, ya), y1: Math.max(ay, ya) };
  }
  // the frame stops at the photo's edge (like Canva)
  if (!csCovers(cs, f1)) {
    const mix = t => ({ x0: f0.x0 + (f1.x0 - f0.x0) * t, y0: f0.y0 + (f1.y0 - f0.y0) * t, x1: f0.x1 + (f1.x1 - f0.x1) * t, y1: f0.y1 + (f1.y1 - f0.y1) * t });
    let lo = 0, hi = 1; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (csCovers(cs, mix(m))) lo = m; else hi = m; }
    f1 = mix(lo);
  }
  cs.fr = f1; markDirty(true);
}
function cropUp() {
  const d = Tools.drag; Tools.drag = null;
  if (d && d.kind === 'cropOut' && !d.moved) Tools.cropDone(); // tap outside the photo = done (Canva)
  markDirty(true);
}
function cropPinchStart(a, b) {
  const cs = Tools.cs, c = csFromScreen(cs, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  Tools.drag = null;
  return { crop: true, d: Math.hypot(a.x - b.x, a.y - b.y), c, k: cs.im.k, cx: cs.im.cx, cy: cs.im.cy };
}
function cropPinchMove(g, a, b) {
  const cs = Tools.cs, im = cs.im, d = Math.hypot(a.x - b.x, a.y - b.y), c = csFromScreen(cs, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const km = csKmin(cs, cs.fr, im.a);
  const k = clamp(g.k * d / g.d, km, km * 12), r = k / g.k;
  im.k = k; im.cx = c.x + (g.cx - g.c.x) * r; im.cy = c.y + (g.cy - g.c.y) * r;
  csFit(cs); cs.kBase = im.k; markDirty(true);
  UI.cropBar(true, true);
}
/* draw: dim design, faded full photo, bright part inside the frame, Canva-style handles */
function cropOverlay(c) {
  const cs = Tools.cs; if (!cs) return;
  if (!S.doc.layers.includes(cs.L)) { csEnd(cs); return; }
  const z = S.view.zoom, m = layerMatrix(cs.L), im = cs.im, f = cs.fr;
  const toImg = () => { c.translate(S.view.px, S.view.py); c.scale(z, z); c.transform(m.a, m.b, m.c, m.d, m.e, m.f); c.translate(im.cx, im.cy); c.rotate(im.a); c.scale(im.k, im.k); };
  const q = frCorners(f).map(([x, y]) => csScreen(cs, x, y));
  const quad = () => { c.beginPath(); q.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath(); };
  c.save();
  c.fillStyle = 'rgba(24,20,16,.55)'; c.fillRect(0, 0, view.clientWidth, view.clientHeight);
  c.save(); toImg(); c.globalAlpha = 0.42; c.imageSmoothingQuality = 'high'; c.drawImage(cs.show, -cs.sw / 2, -cs.sh / 2); c.restore();
  c.save(); quad(); c.clip(); toImg(); c.imageSmoothingQuality = 'high'; c.drawImage(cs.show, -cs.sw / 2, -cs.sh / 2); c.restore();
  // frame + thirds grid
  c.strokeStyle = '#fff'; c.lineWidth = 2; c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 4; quad(); c.stroke();
  const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  c.lineWidth = 1; c.globalAlpha = Tools.drag ? 0.75 : 0.35;
  for (const t of [1 / 3, 2 / 3]) { const a1 = lerp(q[0], q[1], t), b1 = lerp(q[3], q[2], t), a2 = lerp(q[0], q[3], t), b2 = lerp(q[1], q[2], t); c.beginPath(); c.moveTo(a1.x, a1.y); c.lineTo(b1.x, b1.y); c.moveTo(a2.x, a2.y); c.lineTo(b2.x, b2.y); c.stroke(); }
  c.globalAlpha = 1; c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round';
  const L = Math.min(22, Math.hypot(q[1].x - q[0].x, q[1].y - q[0].y) / 3, Math.hypot(q[3].x - q[0].x, q[3].y - q[0].y) / 3);
  const unit = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy) || 1; return { x: dx / n, y: dy / n }; };
  for (let i = 0; i < 4; i++) { // L-shaped corners
    const p = q[i], u = unit(p, q[(i + 1) % 4]), v = unit(p, q[(i + 3) % 4]);
    c.beginPath(); c.moveTo(p.x + u.x * L, p.y + u.y * L); c.lineTo(p.x, p.y); c.lineTo(p.x + v.x * L, p.y + v.y * L); c.stroke();
  }
  if (cs.ratio === 'free') for (let i = 0; i < 4; i++) { // edge bars
    const a = q[i], b = q[(i + 1) % 4], mid = lerp(a, b, 0.5), u = unit(a, b), h = Math.min(14, Math.hypot(b.x - a.x, b.y - a.y) / 5);
    c.beginPath(); c.moveTo(mid.x - u.x * h, mid.y - u.y * h); c.lineTo(mid.x + u.x * h, mid.y + u.y * h); c.stroke();
  }
  c.restore();
}

/* =========================================================
   Perspective / Distort (Photoshop: Edit > Transform). Drag the 4 corners.
   Live preview with a triangle mesh, exact projective warp on Done.
   ========================================================= */
Tools.ps = null;
/* 3x3 homography mapping 4 points a[i] -> b[i] */
function homography(a, b) {
  const A = [], B = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = a[i], [u, v] = b[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
  }
  for (let c = 0; c < 8; c++) { // gaussian elimination
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [B[c], B[p]] = [B[p], B[c]];
    const d = A[c][c] || 1e-12;
    for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / d; if (!f) continue; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; B[r] -= f * B[c]; }
  }
  const h = B.map((v, i) => v / (A[i][i] || 1e-12)); h.push(1); return h;
}
const hApply = (h, x, y) => { const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };
/* a bow-tie or folded quad can't be warped */
function quadOk(q) {
  let s = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4]; const z = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x); if (Math.abs(z) < 1e-6) return false; if (!s) s = Math.sign(z); else if (Math.sign(z) !== s) return false; }
  return true;
}
Tools.perspStart = L => {
  if (Tools.cs) Tools.cropDone();
  if (!L) { toast('Select a photo first'); return; }
  if (L.locked) { toast('This layer is locked'); return; }
  if (L.type !== 'raster') {
    UI.confirm(`Perspective needs "${L.name}" as pixels, like in Photoshop. Rasterize it? It will no longer be editable as ${L.type === 'text' ? 'text' : 'a shape'}.`, 'Rasterize', () => { const R = rasterize(L); trimLayer(R); Tools.perspStart(R); });
    return;
  }
  const w = L.canvas.width, h = L.canvas.height;
  // preview copy (with mask and color), at most 1200px for speed
  const k = Math.min(1, 1200 / Math.max(w, h)), pv = mkCanvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))), px = pv.getContext('2d');
  px.drawImage(L.recolor && L.recolor.on ? recoloredCanvas(L) : L.canvas, 0, 0, pv.width, pv.height);
  if (L.mask && L.maskOn) { px.globalCompositeOperation = 'destination-in'; px.drawImage(L.mask, 0, 0, pv.width, pv.height); }
  const q = layerCorners(L);
  Tools.ps = { L, w, h, pv, q: q.map(p => ({ ...p })), q0: q.map(p => ({ ...p })), mode: 'persp' };
  L._cropHide = true;
  S.tool = 'crop'; UI.renderTools(); UI.renderOpts(); UI.perspBar(true);
  toast('Drag a corner. Perspective moves the opposite corner too; Free distort moves one corner.', 3200);
  markDirty();
};
/* shrink a rasterized text/shape layer to its pixels so the corners sit on the element */
function trimLayer(L) {
  const c = L.canvas, W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return;
  x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(W - 1, x1 + 2); y1 = Math.min(H - 1, y1 + 2);
  const nw = x1 - x0 + 1, nh = y1 - y0 + 1, n = mkCanvas(nw, nh); n.getContext('2d').drawImage(c, -x0, -y0);
  const ctr = layerMatrix(L).transformPoint(new DOMPoint(x0 + nw / 2 - W / 2, y0 + nh / 2 - H / 2));
  if (L.mask) { const m = mkCanvas(nw, nh); m.getContext('2d').drawImage(L.mask, -x0, -y0); L.mask = m; }
  L.canvas = n; L.x = ctr.x; L.y = ctr.y;
}
function psEnd() {
  const ps = Tools.ps; if (!ps) return;
  delete ps.L._cropHide; Tools.ps = null; Tools.drag = null;
  UI.perspBar(false); S.tool = 'move'; UI.renderTools(); UI.renderOpts(); markDirty(); UI.refreshAll();
}
Tools.perspCancel = () => psEnd();
Tools.perspReset = () => { const ps = Tools.ps; if (ps) { ps.q = ps.q0.map(p => ({ ...p })); markDirty(true); } };
Tools.perspMode = m => { const ps = Tools.ps; if (ps) { ps.mode = m; UI.perspBar(true); } };
Tools.perspDone = () => {
  const ps = Tools.ps; if (!ps) return;
  const L = ps.L;
  if (!S.doc.layers.includes(L) || ps.q.every((p, i) => Math.hypot(p.x - ps.q0[i].x, p.y - ps.q0[i].y) < 0.5)) { psEnd(); return; }
  toast('Applying perspective…', 1500);
  setTimeout(() => {
    const q = ps.q, xs = q.map(p => p.x), ys = q.map(p => p.y);
    const minx = Math.min(...xs), maxx = Math.max(...xs), miny = Math.min(...ys), maxy = Math.max(...ys);
    let s = Math.max(1e-3, Math.min(Math.abs(L.sx), Math.abs(L.sy)));
    s = Math.max(s, Math.sqrt((maxx - minx) * (maxy - miny) / 16e6));
    const W = Math.max(1, Math.ceil((maxx - minx) / s)), H = Math.max(1, Math.ceil((maxy - miny) / s));
    const hInv = homography(q.map(p => [(p.x - minx) / s, (p.y - miny) / s]), [[0, 0], [ps.w, 0], [ps.w, ps.h], [0, ps.h]]);
    pushHistory();
    const nc = warpCanvas(L.canvas, hInv, W, H);
    L.mask = L.mask ? warpCanvas(L.mask, hInv, W, H, true) : null;
    L.canvas = nc; L._matte = L._aiMatte = L._origCanvas = L._hints = L._baseMatte = null;
    L.x = minx + W * s / 2; L.y = miny + H * s / 2; L.rot = 0; L.sx = L.sy = s;
    psEnd();
  }, 30);
};
/* exact projective warp: every output pixel looks up its source pixel (bilinear, premultiplied) */
function warpCanvas(src, h, W, H, isMask) {
  const sw = src.width, sh = src.height, sd = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, sw, sh).data;
  const o = mkCanvas(W, H), ox = o.getContext('2d'), id = ox.createImageData(W, H), d = id.data;
  for (let y = 0; y < H; y++) {
    const fy = y + 0.5;
    for (let x = 0; x < W; x++) {
      const fx = x + 0.5, w = h[6] * fx + h[7] * fy + 1;
      const u = (h[0] * fx + h[1] * fy + h[2]) / w - 0.5, v = (h[3] * fx + h[4] * fy + h[5]) / w - 0.5;
      if (u < -1 || v < -1 || u > sw || v > sh) continue;
      const x0 = Math.floor(u), y0 = Math.floor(v), ax = u - x0, ay = v - y0;
      let r = 0, g = 0, b = 0, a = 0;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        const sx = x0 + i, sy = y0 + j; if (sx < 0 || sy < 0 || sx >= sw || sy >= sh) continue;
        const wt = (i ? ax : 1 - ax) * (j ? ay : 1 - ay), k = (sy * sw + sx) * 4, al = sd[k + 3] * wt;
        r += sd[k] * al; g += sd[k + 1] * al; b += sd[k + 2] * al; a += al;
      }
      if (a <= 0) continue;
      const k = (y * W + x) * 4; d[k] = r / a; d[k + 1] = g / a; d[k + 2] = b / a; d[k + 3] = a;
    }
  }
  ox.putImageData(id, 0, 0); return o;
}
function psDown(sp) {
  const ps = Tools.ps, qs = ps.q.map(p => toScreen(p.x, p.y));
  for (let i = 0; i < 4; i++) if (Math.hypot(sp.x - qs[i].x, sp.y - qs[i].y) < 32) { Tools.drag = { kind: 'psC', i, p0: toDoc(sp.x, sp.y), q0: ps.q.map(p => ({ ...p })) }; return; }
  const P = toDoc(sp.x, sp.y);
  if (pointInQuad(P, ps.q)) { Tools.drag = { kind: 'psMove', p0: P, q0: ps.q.map(p => ({ ...p })) }; return; }
  Tools.drag = { kind: 'psOut', sp0: sp, moved: false, px: S.view.px, py: S.view.py };
}
function pointInQuad(p, q) { let s = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], z = Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)); if (!z) continue; if (!s) s = z; else if (z !== s) return false; } return true; }
function psMove(sp) {
  const ps = Tools.ps, d = Tools.drag; if (!d) return;
  if (d.kind === 'psOut') { const dx = sp.x - d.sp0.x, dy = sp.y - d.sp0.y; if (Math.hypot(dx, dy) > 6) d.moved = true; if (d.moved) { S.view.px = d.px + dx; S.view.py = d.py + dy; markDirty(true); } return; }
  const P = toDoc(sp.x, sp.y), dx = P.x - d.p0.x, dy = P.y - d.p0.y;
  const q = d.q0.map(p => ({ ...p }));
  if (d.kind === 'psMove') q.forEach(p => { p.x += dx; p.y += dy; });
  else if (ps.mode === 'free') { q[d.i].x += dx; q[d.i].y += dy; }
  else {
    // Photoshop Perspective: the corner on the same edge mirrors the move
    const q0 = ps.q0, un = (a, b) => { const x = b.x - a.x, y = b.y - a.y, n = Math.hypot(x, y) || 1; return { x: x / n, y: y / n }; };
    const ux = un(q0[0], q0[1]), uy = un(q0[0], q0[3]), lx = dx * ux.x + dy * ux.y, ly = dx * uy.x + dy * uy.y, i = d.i;
    if (Math.abs(lx) >= Math.abs(ly)) { const j = [1, 0, 3, 2][i]; q[i].x += ux.x * lx; q[i].y += ux.y * lx; q[j].x -= ux.x * lx; q[j].y -= ux.y * lx; }
    else { const j = [3, 2, 1, 0][i]; q[i].x += uy.x * ly; q[i].y += uy.y * ly; q[j].x -= uy.x * ly; q[j].y -= uy.y * ly; }
  }
  if (quadOk(q)) { ps.q = q; markDirty(true); }
}
function psUp() { const d = Tools.drag; Tools.drag = null; if (d && d.kind === 'psOut' && !d.moved) Tools.perspDone(); markDirty(true); }
function psOverlay(c) {
  const ps = Tools.ps; if (!ps) return;
  if (!S.doc.layers.includes(ps.L)) { psEnd(); return; }
  const L = ps.L, pw = ps.pv.width, ph = ps.pv.height, N = 10;
  const hm = homography([[0, 0], [pw, 0], [pw, ph], [0, ph]], ps.q.map(p => { const s = toScreen(p.x, p.y); return [s.x, s.y]; }));
  c.save(); c.globalAlpha = L.opacity ?? 1; c.imageSmoothingQuality = 'high';
  const tri = (s0, s1, s2) => {
    const d0 = hApply(hm, ...s0), d1 = hApply(hm, ...s1), d2 = hApply(hm, ...s2);
    const den = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s2[0] - s0[0]) * (s1[1] - s0[1]); if (!den) return;
    const a = ((d1[0] - d0[0]) * (s2[1] - s0[1]) - (d2[0] - d0[0]) * (s1[1] - s0[1])) / den, b = ((d1[1] - d0[1]) * (s2[1] - s0[1]) - (d2[1] - d0[1]) * (s1[1] - s0[1])) / den;
    const cc = ((d2[0] - d0[0]) * (s1[0] - s0[0]) - (d1[0] - d0[0]) * (s2[0] - s0[0])) / den, dd = ((d2[1] - d0[1]) * (s1[0] - s0[0]) - (d1[1] - d0[1]) * (s2[0] - s0[0])) / den;
    const mx = (d0[0] + d1[0] + d2[0]) / 3, my = (d0[1] + d1[1] + d2[1]) / 3, grow = p => { const vx = p[0] - mx, vy = p[1] - my, n = Math.hypot(vx, vy) || 1; return [p[0] + vx / n * 0.7, p[1] + vy / n * 0.7]; };
    const e0 = grow(d0), e1 = grow(d1), e2 = grow(d2);
    c.save(); c.beginPath(); c.moveTo(...e0); c.lineTo(...e1); c.lineTo(...e2); c.closePath(); c.clip();
    c.transform(a, b, cc, dd, d0[0] - a * s0[0] - cc * s0[1], d0[1] - b * s0[0] - dd * s0[1]);
    c.drawImage(ps.pv, 0, 0); c.restore();
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x0 = pw * i / N, x1 = pw * (i + 1) / N, y0 = ph * j / N, y1 = ph * (j + 1) / N;
    tri([x0, y0], [x1, y0], [x1, y1]); tri([x0, y0], [x1, y1], [x0, y1]);
  }
  c.restore();
  const qs = ps.q.map(p => toScreen(p.x, p.y));
  c.save(); c.strokeStyle = '#f2542d'; c.lineWidth = 1.5; c.beginPath(); qs.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath(); c.stroke();
  for (const p of qs) { c.beginPath(); c.arc(p.x, p.y, 10, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 3; c.stroke(); }
  c.restore();
}


/* =========================================================
   Smart guides (Canva style): while moving, the element's edges and
   center snap to the page's edges and center lines and to other elements,
   and pink dashed lines show what lines up. Hold Alt to move freely.
   ========================================================= */
function snapTargets(moving) {
  const W = S.doc.w, H = S.doc.h, skip = new Set(moving), xs = [], ys = [];
  for (const v of [0, W / 2, W]) xs.push({ v, a: 0, b: H, page: true, mid: v === W / 2 });
  for (const v of [0, H / 2, H]) ys.push({ v, a: 0, b: W, page: true, mid: v === H / 2 });
  for (const l of S.doc.layers) {
    if (skip.has(l) || !l.visible || l._cropHide) continue;
    const b = selBox([l]);
    if (b.x1 - b.x0 >= W - 1 && b.y1 - b.y0 >= H - 1 && b.x0 <= 1 && b.y0 <= 1) continue; // full-page backgrounds = page lines
    for (const v of [b.x0, b.cx, b.x1]) xs.push({ v, a: b.y0, b: b.y1, mid: v === b.cx });
    for (const v of [b.y0, b.cy, b.y1]) ys.push({ v, a: b.x0, b: b.x1, mid: v === b.cy });
  }
  return { xs, ys };
}
/* returns the extra shift that snaps; sets Tools.guides to the lines to draw */
function smartSnap(d, box0, dx, dy, moving, e) {
  Tools.guides = [];
  if (S.opt.move.snap === false || (e && e.altKey)) return { dx: 0, dy: 0 };
  if (!d.tg) d.tg = snapTargets(moving);
  const thr = 7 / S.view.zoom, b = { x0: box0.x0 + dx, x1: box0.x1 + dx, cx: box0.cx + dx, y0: box0.y0 + dy, y1: box0.y1 + dy, cy: box0.cy + dy };
  const best = (ms, ts) => { let o = null; for (const m of ms) for (const t of ts) { const k = t.v - m; if (Math.abs(k) < thr && (!o || Math.abs(k) < Math.abs(o) - 1e-9)) o = k; } return o; };
  const ox = best([b.x0, b.cx, b.x1], d.tg.xs), oy = best([b.y0, b.cy, b.y1], d.tg.ys);
  const sx = ox ?? 0, sy = oy ?? 0;
  const f = { x0: b.x0 + sx, x1: b.x1 + sx, cx: b.cx + sx, y0: b.y0 + sy, y1: b.y1 + sy, cy: b.cy + sy };
  const seen = new Set();
  if (ox !== null) for (const t of d.tg.xs) for (const m of [f.x0, f.cx, f.x1]) if (Math.abs(t.v - m) < 0.01) {
    const key = 'v' + t.v.toFixed(1) + (t.page ? 'p' : ''); if (seen.has(key)) continue; seen.add(key);
    Tools.guides.push({ v: true, at: t.v, a: t.page ? 0 : Math.min(t.a, f.y0), b: t.page ? S.doc.h : Math.max(t.b, f.y1), page: t.page, mid: t.mid });
  }
  if (oy !== null) for (const t of d.tg.ys) for (const m of [f.y0, f.cy, f.y1]) if (Math.abs(t.v - m) < 0.01) {
    const key = 'h' + t.v.toFixed(1) + (t.page ? 'p' : ''); if (seen.has(key)) continue; seen.add(key);
    Tools.guides.push({ v: false, at: t.v, a: t.page ? 0 : Math.min(t.a, f.x0), b: t.page ? S.doc.w : Math.max(t.b, f.x1), page: t.page, mid: t.mid });
  }
  if (Tools.guides.length && !d.buzzed && navigator.vibrate) { try { navigator.vibrate(8); } catch (_) {} d.buzzed = true; }
  if (!Tools.guides.length) d.buzzed = false;
  return { dx: sx, dy: sy };
}
function drawGuides(c, gs) {
  c.save(); c.strokeStyle = '#ff2e93'; c.lineWidth = 1.5; c.setLineDash([6, 4]);
  c.shadowColor = 'rgba(255,255,255,.9)'; c.shadowBlur = 2;
  for (const g of gs) {
    if (typeof g === 'string') continue;
    const p = g.v ? toScreen(g.at, g.a) : toScreen(g.a, g.at), q = g.v ? toScreen(g.at, g.b) : toScreen(g.b, g.at);
    if (!g.page) { const ext = 18; if (g.v) { p.y -= ext; q.y += ext; } else { p.x -= ext; q.x += ext; } }
    c.lineDashOffset = 0; c.beginPath(); c.moveTo(Math.round(p.x) + 0.5, Math.round(p.y) + 0.5); c.lineTo(Math.round(q.x) + 0.5, Math.round(q.y) + 0.5); c.stroke();
  }
  c.restore();
}


/* =========================================================
   Fade (CorelDRAW Transparency tool): drag across an element.
   Start = solid, end = transparent. Drag the square handles to adjust.
   ========================================================= */
function toFrac(L, p) { const q = docToLocal(L, p.x, p.y), s = layerSize(L); return { x: q.x / s.w - 0.5, y: q.y / s.h - 0.5 }; }
function fromFrac(L, x, y) { const s = layerSize(L), m = layerMatrix(L).transformPoint(new DOMPoint(x * s.w, y * s.h)); return { x: m.x, y: m.y }; }
function fadeHandles(L) { const f = L.fade; return [fromFrac(L, f.x0, f.y0), fromFrac(L, f.x1, f.y1)].map(p => toScreen(p.x, p.y)); }
function fadeDown(p, sp) {
  const D = Tools; let L = curLayer();
  if (L && L.fade && L.fade.on && !L.locked) {
    const h = fadeHandles(L);
    for (let i = 0; i < 2; i++) if (Math.hypot(sp.x - h[i].x, sp.y - h[i].y) < 26) { pushHistory(); D.drag = { kind: 'fade', L, which: i, p0: p }; return; }
  }
  const hit = hitLayer(p.x, p.y);
  if (hit && hit !== L && !hit.locked && S.doc.layers.indexOf(hit) > 0) { S.doc.selId = hit.id; Tools.multi.clear(); L = hit; UI.refreshAll(); }
  if (!L || L.locked) { toast('Tap an element first, then drag across it'); return; }
  pushHistory();
  const o = S.opt.fade, a = toFrac(L, p);
  D.drag = { kind: 'fade', L, which: 'new', p0: p, start: a, prev: L.fade ? { ...L.fade } : null };
}
function fadeMove(p) {
  const d = Tools.drag, L = d.L, o = S.opt.fade, q = toFrac(L, p);
  if (d.which === 'new') {
    if (Math.hypot(p.x - d.p0.x, p.y - d.p0.y) * S.view.zoom < 8) return;
    L.fade = { on: true, type: o.type, x0: d.start.x, y0: d.start.y, x1: q.x, y1: q.y, a0: o.a0 / 100, a1: o.a1 / 100 };
  } else { const f = { ...L.fade }; if (d.which === 0) { f.x0 = q.x; f.y0 = q.y; } else { f.x1 = q.x; f.y1 = q.y; } L.fade = f; }
  markDirty();
}
function fadeUp() {
  const d = Tools.drag; Tools.drag = null;
  if (d.which === 'new' && !(d.L.fade && d.L.fade !== d.prev && d.L.fade.on && (!d.prev || d.L.fade.x1 !== d.prev.x1))) { S.history.pop(); UI.updateUndo(); }
  UI.renderOpts(); markDirty(true);
}
function fadeOverlay(c) {
  const L = curLayer(); if (!L || !L.fade || !L.fade.on) return;
  const [a, b] = fadeHandles(L);
  c.save(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 3;
  c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.shadowBlur = 0;
  c.setLineDash([5, 4]); c.strokeStyle = '#f2542d'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.setLineDash([]);
  const sq = (p, fill) => { c.fillStyle = fill; c.strokeStyle = '#f2542d'; c.lineWidth = 2.5; c.beginPath(); c.rect(p.x - 9, p.y - 9, 18, 18); c.fill(); c.stroke(); };
  sq(a, '#ffffff'); sq(b, '#222222');
  c.restore();
}

/* =========================================================
   Blend (CorelDRAW Blend tool): drag from element A to element B.
   Makes in-between steps (position, size, turn, color, opacity),
   grouped with A and B. Change steps / acceleration in the top bar.
   ========================================================= */
function blendDown(p) {
  const hit = hitLayer(p.x, p.y);
  if (!hit || S.doc.layers.indexOf(hit) === 0 || hit.bstep) { toast('Start the drag on an element (not the background)'); return; }
  S.doc.selId = hit.id; Tools.multi.clear(); UI.refreshAll();
  Tools.drag = { kind: 'blend', A: hit, p0: p, p1: p, over: hit };
}
function blendUp() {
  const d = Tools.drag; Tools.drag = null;
  const B = d.over;
  if (!B || B === d.A || S.doc.layers.indexOf(B) === 0 || B.bstep) { if (Math.hypot(d.p1.x - d.p0.x, d.p1.y - d.p0.y) * S.view.zoom > 10) toast('Let go on a second element to blend them'); markDirty(true); UI.renderOpts(); return; }
  makeBlend(d.A, B, S.opt.blend.steps, S.opt.blend.acc);
}
function blendOverlay(c) {
  const d = Tools.drag;
  if (d && d.kind === 'blend') {
    const a = toScreen(d.A.x, d.A.y), b = toScreen(d.p1.x, d.p1.y);
    c.save(); c.strokeStyle = '#f2542d'; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.setLineDash([]);
    if (d.over && d.over !== d.A && !d.over.bstep && S.doc.layers.indexOf(d.over) > 0) { const q = layerCorners(d.over).map(p => toScreen(p.x, p.y)); c.lineWidth = 2.5; c.beginPath(); q.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath(); c.stroke(); }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(a.x, a.y, 6, 0, 7); c.fill(); c.stroke();
    c.restore();
  }
}
const lerp = (a, b, t) => a + (b - a) * t;
function lerpHex(a, b, t) { if (!a || !b || a[0] !== '#' || b[0] !== '#') return t < 0.5 ? a : b; const x = hexToRgb(a), y = hexToRgb(b); return rgbToHex(lerp(x.r, y.r, t), lerp(x.g, y.g, t), lerp(x.b, y.b, t)); }
function dispSize(L) { const s = layerSize(L); return { w: s.w * Math.abs(L.sx), h: s.h * Math.abs(L.sy) }; }
function blendStep(A, B, t) {
  const same = A.type === B.type && (A.type !== 'shape' || A.kind === B.kind) && (A.type !== 'text' || A.text === B.text);
  const base = same || t < 0.5 ? A : B, o = copyLayerNewId(base);
  delete o.group; delete o.blendTo;
  o.x = lerp(A.x, B.x, t); o.y = lerp(A.y, B.y, t);
  let dr = ((B.rot - A.rot) % 360 + 540) % 360 - 180; o.rot = A.rot + dr * t;
  o.opacity = lerp(A.opacity ?? 1, B.opacity ?? 1, t);
  if (same && A.type === 'shape') {
    o.w = lerp(A.w, B.w, t); o.h = lerp(A.h, B.h, t); o.sx = lerp(A.sx, B.sx, t); o.sy = lerp(A.sy, B.sy, t);
    o.strokeW = lerp(A.strokeW || 0, B.strokeW || 0, t); o.corner = lerp(A.corner || 0, B.corner || 0, t); o.radius = lerp(A.radius || 0, B.radius || 0, t);
  } else {
    const a = dispSize(A), b = dispSize(B), bs = layerSize(base), w = lerp(a.w, b.w, t), h = lerp(a.h, b.h, t);
    o.sx = Math.sign(base.sx || 1) * w / Math.max(1e-6, bs.w); o.sy = Math.sign(base.sy || 1) * h / Math.max(1e-6, bs.h);
  }
  const col = L => L.type === 'text' ? L.color : L.type === 'shape' ? L.fill : null;
  if (col(A) && col(B) && !A.grad && !B.grad) { const c = lerpHex(col(A), col(B), t); if (o.type === 'text') o.color = c; else if (o.type === 'shape') o.fill = c; }
  if (A.type === 'shape' && B.type === 'shape' && o.type === 'shape') o.stroke = lerpHex(A.stroke, B.stroke, t);
  return o;
}
function blendParts(A) { return S.doc.layers.filter(l => l.bstep && l.bstep.a === A.id); }
function makeBlend(A, B, n, acc, quiet) {
  pushHistory('blend' + A.id + B.id);
  n = clamp(Math.round(n), 1, 200);
  // remove old steps between this pair
  S.doc.layers = S.doc.layers.filter(l => !(l.bstep && l.bstep.a === A.id));
  const ia = S.doc.layers.indexOf(A), ib = S.doc.layers.indexOf(B), lower = ia < ib ? A : B, upper = ia < ib ? B : A;
  const k = acc / 100, ease = t => k >= 0 ? Math.pow(t, 1 + k * 2) : 1 - Math.pow(1 - t, 1 - k * 2);
  const steps = [];
  for (let i = 1; i <= n; i++) { const t = ease(i / (n + 1)), o = blendStep(A, B, t); o.name = `Blend step ${i}`; o.bstep = { a: A.id, b: B.id, i }; steps.push(o); }
  if (lower !== A) steps.reverse();
  const at = Math.max(ia, ib) - 1;
  const rest = S.doc.layers.filter(l => l !== A && l !== B);
  const g = 'G' + newId();
  for (const l of [A, B, ...steps]) l.group = g;
  rest.splice(Math.min(at, rest.length), 0, lower, ...steps, upper);
  S.doc.layers = rest;
  A.blendTo = { b: B.id, n, acc };
  S.doc.selId = A.id; Tools.multi.clear();
  markDirty();
  if (quiet) { UI.layersDirty && UI.layersDirty(); return; }
  UI.refreshAll();
  toast(`Blended with ${n} step${n > 1 ? 's' : ''}. Move or recolor either end, then tap Rebuild.`, 3000);
}
/* the blend the current element belongs to: { A, B } */
function currentBlend() {
  const L = curLayer(); if (!L) return null;
  const aId = L.blendTo ? L.id : L.bstep ? L.bstep.a : (S.doc.layers.find(l => l.blendTo && l.blendTo.b === L.id) || {}).id;
  const A = S.doc.layers.find(l => l.id === aId); if (!A || !A.blendTo) return null;
  const B = S.doc.layers.find(l => l.id === A.blendTo.b); if (!B) return null;
  return { A, B };
}
function removeBlend(A) {
  pushHistory();
  const B = S.doc.layers.find(l => l.id === (A.blendTo || {}).b);
  S.doc.layers = S.doc.layers.filter(l => !(l.bstep && l.bstep.a === A.id));
  delete A.blendTo; delete A.group; if (B) delete B.group;
  S.doc.selId = A.id; markDirty(); UI.refreshAll(); toast('Blend removed');
}

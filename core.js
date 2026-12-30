/* Prelinify — core engine: document, layers, compositing, history, viewport */
'use strict';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEG = Math.PI / 180;
let uid = 1;
const newId = () => 'L' + (uid++) + '_' + Math.random().toString(36).slice(2, 6);

function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}
function cloneCanvas(src) {
  const c = mkCanvas(src.width, src.height);
  c.getContext('2d').drawImage(src, 0, 0);
  return c;
}
const ctxOf = c => c.getContext('2d', { willReadFrequently: false });

/* ---------- global app state ---------- */
const S = {
  doc: null,            // {w,h,name,layers:[],selId}
  fg: '#111111', bg: '#ffffff',
  tool: 'move',
  view: { zoom: 1, px: 0, py: 0 },
  sel: null,            // selection mask canvas (doc size) or null
  selEdge: null,        // canvas of marching-ants edge pixels
  editMask: false,      // painting on layer mask instead of pixels
  dirty: true,
  history: [], future: [],
  lastHistKey: '', lastHistAt: 0,
  opt: {
    brush: { size: 24, hard: 0.8, opacity: 1 },
    eraser: { size: 40, hard: 0.8, opacity: 1 },
    clone: { size: 40, hard: 0.6, opacity: 1 },
    dodge: { size: 50, mode: 'dodge', strength: 0.3 },
    blurtool: { size: 60, hard: 0.4, strength: 8, mode: 'blur', opacity: 1 },
    fade: { type: 'linear', a0: 100, a1: 0 },
    blend: { steps: 10, acc: 0 },
    fill: { tol: 32, contiguous: true, allLayers: false },
    grad: { type: 'linear', mode: 'custom' },
    select: { shape: 'rect', op: 'new' },
    shape: { kind: 'rect', fill: true, strokeW: 0 },
    text: { font: 'Anton', size: 120 },
    crop: { ratio: 0, target: 'layer' },
    eyedrop: { all: true },
    move: { auto: true, snap: true }
  }
};

const BLENDS = [
  ['source-over', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'],
  ['darken', 'Darken'], ['lighten', 'Lighten'], ['color-dodge', 'Color Dodge'], ['color-burn', 'Color Burn'],
  ['hard-light', 'Hard Light'], ['soft-light', 'Soft Light'], ['difference', 'Difference'], ['exclusion', 'Exclusion'],
  ['hue', 'Hue'], ['saturation', 'Saturation'], ['color', 'Color'], ['luminosity', 'Luminosity'], ['lighter', 'Linear Dodge (Add)']
];

/* font names come from fontlib.js */

/* ---------- layer factories ---------- */
function baseLayer(type, name) {
  return {
    id: newId(), type, name, visible: true, locked: false, opacity: 1, blend: 'source-over',
    x: S.doc ? S.doc.w / 2 : 0, y: S.doc ? S.doc.h / 2 : 0, sx: 1, sy: 1, rot: 0,
    mask: null, maskOn: true, clip: false,
    fx: {
      shadow: { on: false, color: '#000000', alpha: 0.6, blur: 20, dist: 12, angle: 120 },
      stroke: { on: false, color: '#ffffff', width: 6 },
      glow: { on: false, color: '#ffd84a', alpha: 0.9, blur: 30 },
      blur: { on: false, amount: 8 },
      grain: { on: false, amount: 30, size: 1.5 }
    }
  };
}
function rasterLayer(name, w, h) {
  const L = baseLayer('raster', name);
  L.canvas = mkCanvas(w || S.doc.w, h || S.doc.h);
  return L;
}
function textLayer(text, x, y) {
  const L = baseLayer('text', 'Text');
  Object.assign(L, {
    text, font: S.opt.text.font, size: S.opt.text.size, weight: 400, italic: false, color: S.fg,
    align: 'center', lh: 1.1, ls: 0, caps: false,
    grad: false, color2: '#ff3d7f', outline: 0, outlineColor: '#000000', x, y
  });
  L.name = (text.split('\n')[0] || 'Text').slice(0, 24);
  return L;
}
function shapeLayer(kind, w, h, x, y) {
  const L = baseLayer('shape', kind[0].toUpperCase() + kind.slice(1));
  Object.assign(L, {
    kind, w, h, x, y, fill: S.fg, fillOn: S.opt.shape.fill, grad: false, color2: S.bg, gradAngle: 90,
    stroke: S.bg, strokeW: S.opt.shape.strokeW, radius: 24, points: 5, inner: 0.45, corner: 0, dash: 'solid'
  });
  return L;
}

/* ---------- document ---------- */
function newDocument(w, h, bgColor, name) {
  S.doc = { w, h, name: name || 'Untitled', layers: [], selId: null, pages: [{ id: newId(), layers: null }], page: 0 };
  S.sel = null; S.selEdge = null; S.editMask = false;
  S.history = []; S.future = [];
  const bg = rasterLayer('Background');
  if (bgColor) { const c = ctxOf(bg.canvas); c.fillStyle = bgColor; c.fillRect(0, 0, w, h); }
  S.doc.layers.push(bg);
  S.doc.selId = bg.id;
  fitView();
  markDirty(); UI.refreshAll && UI.refreshAll();
}

const curLayer = () => S.doc && S.doc.layers.find(l => l.id === S.doc.selId);

/* ---------- pages (Canva style) ----------
   All pages share the design's size. The current page's layers live in S.doc.layers;
   the others are kept in S.doc.pages[i].layers (the current entry holds null). */
function ensurePages() { if (S.doc && !S.doc.pages) { S.doc.pages = [{ id: newId(), layers: null }]; S.doc.page = 0; } }
function pageCount() { ensurePages(); return S.doc.pages.length; }
function pageLayers(i) { ensurePages(); return i === S.doc.page ? S.doc.layers : S.doc.pages[i].layers; }
function allLayers() { ensurePages(); return S.doc.pages.flatMap((p, i) => pageLayers(i)); }
function endSessions() {
  if (typeof Tools === 'undefined') return;
  if (Tools.cs) Tools.cropDone(); if (Tools.ps) Tools.perspDone();
}
function loadPage(i) {
  const P = S.doc.pages;
  if (S.doc.page !== i) { P[S.doc.page].layers = S.doc.layers; S.doc.layers = P[i].layers; P[i].layers = null; S.doc.page = i; }
  const top = S.doc.layers[S.doc.layers.length - 1];
  S.doc.selId = top ? top.id : null;
  if (typeof Tools !== 'undefined') Tools.multi.clear();
  S.editMask = false; setSelection(null, true);
}
function gotoPage(i) {
  ensurePages(); endSessions();
  i = clamp(i, 0, S.doc.pages.length - 1);
  if (i === S.doc.page) return;
  loadPage(i); markDirty(); UI.refreshAll(); scheduleAutosave();
}
function copyLayerNewId(L) { const o = snapLayer(L); o.id = newId(); o.fx = JSON.parse(JSON.stringify(L.fx)); return o; }
function addPage(dup) {
  ensurePages(); endSessions(); pushHistory();
  let layers;
  if (dup) {
    const map = {}, ids = {}; layers = S.doc.layers.map(L => { const o = copyLayerNewId(L); ids[L.id] = o.id; if (L.group) o.group = map[L.group] || (map[L.group] = 'G' + newId()); return o; });
    for (const o of layers) { if (o.bstep) o.bstep = { ...o.bstep, a: ids[o.bstep.a], b: ids[o.bstep.b] }; if (o.blendTo) o.blendTo = { ...o.blendTo, b: ids[o.blendTo.b] }; }
  } else {
    const bg = rasterLayer('Background'); const c = ctxOf(bg.canvas); c.fillStyle = '#ffffff'; c.fillRect(0, 0, S.doc.w, S.doc.h); layers = [bg];
  }
  const at = S.doc.page + 1;
  S.doc.pages.splice(at, 0, { id: newId(), layers });
  loadPage(at); markDirty(); UI.refreshAll();
  toast(`Page ${at + 1} of ${S.doc.pages.length}`);
}
function deletePage(i) {
  ensurePages(); endSessions();
  if (S.doc.pages.length < 2) { toast('A design needs at least one page'); return; }
  pushHistory();
  if (i === S.doc.page) loadPage(i === 0 ? 1 : i - 1);
  const keepId = S.doc.pages[S.doc.page].id;
  S.doc.pages.splice(i, 1);
  S.doc.page = S.doc.pages.findIndex(p => p.id === keepId);
  markDirty(); UI.refreshAll(); toast('Page deleted');
}
function movePage(i, dir) {
  ensurePages();
  const j = i + dir; if (j < 0 || j >= S.doc.pages.length) return;
  pushHistory();
  const keepId = S.doc.pages[S.doc.page].id, P = S.doc.pages;
  [P[i], P[j]] = [P[j], P[i]];
  S.doc.page = P.findIndex(p => p.id === keepId);
  markDirty(); UI.refreshAll();
}
/* render any page (for thumbnails and export) */
function withPage(i, fn) {
  const keep = S.doc.layers; S.doc.layers = pageLayers(i);
  try { return fn(); } finally { S.doc.layers = keep; }
}
const layerIndex = L => S.doc.layers.indexOf(L);

/* intrinsic content size, centered at origin in local space */
const measureCtx = mkCanvas(4, 4).getContext('2d');
function fontStr(L, scale = 1) {
  return `${L.italic ? 'italic ' : ''}${L.weight} ${L.size * scale}px "${L.font}"`;
}
function textLines(L) { return (L.caps ? L.text.toUpperCase() : L.text).split('\n'); }
function layerSize(L) {
  if (L.type === 'raster') return { w: L.canvas.width, h: L.canvas.height };
  if (L.type === 'shape') return { w: L.w, h: L.h };
  if (L.type === 'text') {
    measureCtx.font = fontStr(L);
    trySpacing(measureCtx, L.ls);
    let w = 1;
    for (const ln of textLines(L)) w = Math.max(w, measureCtx.measureText(ln).width);
    const lines = textLines(L).length;
    return { w: w + L.outline * 2 + 4, h: L.size * (lines - 1) * L.lh + L.size * 1.25 + L.outline * 2 };
  }
  return { w: 1, h: 1 };
}
function trySpacing(ctx, ls) { if ('letterSpacing' in ctx) ctx.letterSpacing = (ls || 0) + 'px'; }

/* matrix local->doc */
function layerMatrix(L) {
  const m = new DOMMatrix();
  m.translateSelf(L.x, L.y); m.rotateSelf(L.rot); m.scaleSelf(L.sx, L.sy);
  return m;
}
function docToLocal(L, x, y) {
  const p = layerMatrix(L).inverse().transformPoint(new DOMPoint(x, y));
  const s = layerSize(L);
  return { x: p.x + s.w / 2, y: p.y + s.h / 2 };
}
function layerCorners(L) {
  const s = layerSize(L), m = layerMatrix(L);
  return [[-s.w / 2, -s.h / 2], [s.w / 2, -s.h / 2], [s.w / 2, s.h / 2], [-s.w / 2, s.h / 2]]
    .map(([x, y]) => { const p = m.transformPoint(new DOMPoint(x, y)); return { x: p.x, y: p.y }; });
}

/* draw a layer's raw content in local space (ctx already transformed to layer center) */
function drawContent(ctx, L) {
  const s = layerSize(L);
  if (L.type === 'raster') {
    ctx.drawImage(L.recolor && L.recolor.on ? recoloredCanvas(L) : L.canvas, -s.w / 2, -s.h / 2);
    if (L._stroke) {
      ctx.save();
      ctx.globalAlpha = L._strokeAlpha;
      ctx.globalCompositeOperation = L._strokeOp || 'source-over';
      ctx.drawImage(L._stroke, -s.w / 2, -s.h / 2);
      ctx.restore();
    }
  } else if (L.type === 'text') {
    if (typeof FontLib !== 'undefined') FontLib.ensure(L.font);
    ctx.font = fontStr(L);
    trySpacing(ctx, L.ls);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = L.align;
    const lines = textLines(L);
    const ax = L.align === 'left' ? -s.w / 2 + L.outline + 2 : L.align === 'right' ? s.w / 2 - L.outline - 2 : 0;
    let fill = L.color;
    if (L.grad) fill = makeGrad(ctx, layerGrad(L), s.w, s.h);
    lines.forEach((ln, i) => {
      const y = -s.h / 2 + L.outline + L.size * 0.95 + i * L.size * L.lh;
      if (L.outline > 0) {
        ctx.lineJoin = 'round'; ctx.miterLimit = 2;
        ctx.strokeStyle = L.outlineColor; ctx.lineWidth = L.outline * 2;
        ctx.strokeText(ln, ax, y);
      }
      ctx.fillStyle = fill;
      ctx.fillText(ln, ax, y);
    });
    trySpacing(ctx, 0);
  } else if (L.type === 'shape') {
    const w = L.w, h = L.h;
    ctx.beginPath();
    shapePath(ctx, L.kind, -w / 2, -h / 2, w, h, L);
    if (L.fillOn && L.kind !== 'line') {
      let f = L.fill;
      if (L.grad) {
        f = makeGrad(ctx, layerGrad(L), w, h);
      }
      ctx.fillStyle = f; ctx.fill();
    }
    if (L.strokeW > 0 || L.kind === 'line') {
      const lw = ctx.lineWidth = L.kind === 'line' ? Math.max(1, L.strokeW || 8) : L.strokeW;
      ctx.strokeStyle = L.kind === 'line' ? L.fill : L.stroke;
      ctx.lineJoin = 'round'; ctx.lineCap = L.dash === 'dot' ? 'round' : L.dash === 'dash' ? 'butt' : 'round';
      if (L.dash === 'dash') ctx.setLineDash([lw * 3, lw * 2]); else if (L.dash === 'dot') ctx.setLineDash([0.01, lw * 2]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}
/* polygon with rounded corners (Canva's "corner rounding") */
function roundPoly(ctx, pts, r) {
  const n = pts.length;
  if (!r || r <= 0) { pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath(); return; }
  const rr = pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; return Math.min(r, Math.hypot(p[0] - a[0], p[1] - a[1]) / 2, Math.hypot(p[0] - b[0], p[1] - b[1]) / 2); });
  const m = [(pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2];
  ctx.moveTo(m[0], m[1]);
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; ctx.arcTo(p[0], p[1], q[0], q[1], rr[i]); }
  ctx.closePath();
}
/* shapes that can have their corners rounded */
const CORNER_KINDS = ['rect', 'round', 'triangle', 'star', 'polygon', 'burst', 'arrow', 'speech'];
function shapeCorner(L) { return L ? (L.kind === 'round' ? L.radius : L.corner || 0) : 0; }
function shapePath(ctx, kind, x, y, w, h, L) {
  const cr = shapeCorner(L);
  if (kind === 'rect') { if (cr > 0 && ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(cr, Math.abs(w) / 2, Math.abs(h) / 2)); else ctx.rect(x, y, w, h); }
  else if (kind === 'round') { const r = Math.min(L ? L.radius : 24, w / 2, h / 2); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
  else if (kind === 'ellipse') ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
  else if (kind === 'line') { ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2); }
  else if (kind === 'triangle') roundPoly(ctx, [[x + w / 2, y], [x + w, y + h], [x, y + h]], cr);
  else if (kind === 'star' || kind === 'polygon' || kind === 'burst') {
    const n = L ? L.points : 5, cx = x + w / 2, cy = y + h / 2;
    const inner = kind === 'polygon' ? 1 : kind === 'burst' ? 0.78 : (L ? L.inner : 0.45);
    const pts = kind === 'polygon' ? n : (kind === 'burst' ? Math.max(n, 12) : n) * 2, P = [];
    for (let i = 0; i < pts; i++) {
      const a = -Math.PI / 2 + i * Math.PI * 2 / pts;
      const r = (kind === 'polygon' || i % 2 === 0) ? 1 : inner;
      P.push([cx + Math.cos(a) * w / 2 * r, cy + Math.sin(a) * h / 2 * r]);
    }
    roundPoly(ctx, P, cr);
  } else if (kind === 'heart') {
    const cx = x + w / 2;
    ctx.moveTo(cx, y + h * 0.3);
    ctx.bezierCurveTo(cx, y, x, y, x, y + h * 0.32);
    ctx.bezierCurveTo(x, y + h * 0.6, cx, y + h * 0.78, cx, y + h);
    ctx.bezierCurveTo(cx, y + h * 0.78, x + w, y + h * 0.6, x + w, y + h * 0.32);
    ctx.bezierCurveTo(x + w, y, cx, y, cx, y + h * 0.3);
    ctx.closePath();
  } else if (kind === 'arrow') {
    roundPoly(ctx, [[x, y + h * 0.3], [x + w * 0.6, y + h * 0.3], [x + w * 0.6, y], [x + w, y + h / 2], [x + w * 0.6, y + h], [x + w * 0.6, y + h * 0.7], [x, y + h * 0.7]], cr);
  } else if (kind === 'speech') {
    const r = L && L.corner != null ? Math.min(L.corner, Math.abs(w) / 2, Math.abs(h * 0.78) / 2) : Math.min(w, h) * 0.18;
    ctx.roundRect ? ctx.roundRect(x, y, w, h * 0.78, r) : ctx.rect(x, y, w, h * 0.78);
    ctx.moveTo(x + w * 0.22, y + h * 0.76); ctx.lineTo(x + w * 0.16, y + h); ctx.lineTo(x + w * 0.42, y + h * 0.76);
  }
}

/* ---------- gradients: { type: 'linear'|'radial', angle (deg, 90 = top to bottom), stops: [{ c, p }] } ---------- */
function makeGrad(ctx, g, w, h) {
  let gr;
  if (g.type === 'radial') gr = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(1, Math.hypot(w, h) / 2));
  else {
    const a = (g.angle ?? 90) * DEG, dx = Math.cos(a), dy = Math.sin(a), r = Math.max(1, Math.abs(w / 2 * dx) + Math.abs(h / 2 * dy));
    gr = ctx.createLinearGradient(-dx * r, -dy * r, dx * r, dy * r);
  }
  [...g.stops].sort((a, b) => a.p - b.p).forEach(s => gr.addColorStop(clamp(s.p, 0, 1), s.c));
  return gr;
}
/* a layer's gradient, including the older two-color format */
function layerGrad(L) {
  if (!L.grad) return null;
  if (L.fillG && L.fillG.stops && L.fillG.stops.length > 1) return L.fillG;
  const a = L.type === 'text' ? L.color : L.fill;
  return { type: 'linear', angle: L.type === 'shape' ? (L.gradAngle || 90) : 90, stops: [{ c: a, p: 0 }, { c: L.color2 || '#ffffff', p: 1 }] };
}
const gradCss = g => {
  const st = [...g.stops].sort((a, b) => a.p - b.p).map(s => `${s.c} ${Math.round(s.p * 100)}%`).join(',');
  return g.type === 'radial' ? `radial-gradient(circle,${st})` : `linear-gradient(${(g.angle ?? 90) + 90}deg,${st})`;
};
const cloneGrad = g => g && { type: g.type, angle: g.angle, stops: g.stops.map(s => ({ c: s.c, p: s.p })) };
/* set a text or shape layer's fill from the picker: a hex color or a gradient */
function setLayerFill(L, v) {
  if (typeof v === 'string') { L.grad = false; if (L.type === 'text') L.color = v; else L.fill = v; return; }
  const st = [...v.stops].sort((a, b) => a.p - b.p);
  L.grad = true; L.fillG = cloneGrad(v);
  if (L.type === 'text') L.color = st[0].c; else L.fill = st[0].c;
  L.color2 = st[st.length - 1].c; if (L.type === 'shape') { L.gradAngle = v.angle ?? 90; L.fillOn = true; }
}
const layerFillCss = L => L.grad ? gradCss(layerGrad(L)) : (L.type === 'text' ? L.color : L.fill);

/* ---------- compositing ---------- */
let RS = 1;           // render scale (export at 2x etc.)
const pool = [];
function tmp(i, w, h) {
  let c = pool[i];
  if (!c) c = pool[i] = mkCanvas(w, h);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  x.shadowColor = 'transparent'; x.filter = 'none';
  x.clearRect(0, 0, w, h);
  return c;
}
function applyLayerTransform(ctx, L) {
  ctx.setTransform(RS, 0, 0, RS, 0, 0);
  ctx.translate(L.x, L.y); ctx.rotate(L.rot * DEG); ctx.scale(L.sx, L.sy);
}
/* ---------- Color a photo (or any layer): tint, solid fill, duotone ---------- */
function recolorInto(src, out, r) {
  const W = src.width, H = src.height, amt = clamp(r.amount ?? 1, 0, 1);
  const t = mkCanvas(W, H), x = t.getContext('2d');
  if (r.mode === 'duotone') {
    const sx = src.getContext('2d', { willReadFrequently: true }), id = sx.getImageData(0, 0, W, H), d = id.data;
    const a = hexToRgb(r.color2 || '#14213d'), b = hexToRgb(r.color || '#ff6a2b');
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const l = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
      d[i] = a.r + (b.r - a.r) * l; d[i + 1] = a.g + (b.g - a.g) * l; d[i + 2] = a.b + (b.b - a.b) * l;
    }
    x.putImageData(id, 0, 0);
  } else {
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = r.mode === 'fill' ? 'source-in' : 'color';
    x.fillStyle = r.color || '#ff6a2b'; x.fillRect(0, 0, W, H);
    if (r.mode !== 'fill') { x.globalCompositeOperation = 'destination-in'; x.drawImage(src, 0, 0); }
  }
  const ox = out.getContext('2d');
  if (out !== src) { ox.clearRect(0, 0, W, H); ox.drawImage(src, 0, 0); }
  ox.save(); ox.globalAlpha = amt; ox.globalCompositeOperation = 'source-atop'; ox.drawImage(t, 0, 0); ox.restore();
  return out;
}
/* Fade to transparent (CorelDRAW's Transparency tool). L.fade = { on, type: 'linear'|'radial', x0,y0,x1,y1 (fractions of the layer box, -0.5..0.5), a0, a1 (opacity 0..1 at start/end) } */
function applyFade(x, L) {
  const f = L.fade, s = layerSize(L), p0 = [f.x0 * s.w, f.y0 * s.h], p1 = [f.x1 * s.w, f.y1 * s.h];
  const g = f.type === 'radial' ? x.createRadialGradient(p0[0], p0[1], 0, p0[0], p0[1], Math.max(1, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]))) : x.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
  g.addColorStop(0, `rgba(0,0,0,${clamp(f.a0 ?? 1, 0, 1)})`); g.addColorStop(1, `rgba(0,0,0,${clamp(f.a1 ?? 0, 0, 1)})`);
  x.save(); x.globalCompositeOperation = 'destination-in'; x.fillStyle = g;
  const m = Math.max(s.w, s.h) * 2; x.fillRect(-m, -m, m * 2, m * 2); x.restore();
}
function recoloredCanvas(L) {
  const key = JSON.stringify(L.recolor), c = L._recolor;
  if (c && c.src === L.canvas && c.key === key) return c.out;
  const out = recolorInto(L.canvas, mkCanvas(L.canvas.width, L.canvas.height), L.recolor);
  L._recolor = { src: L.canvas, key, out };
  return out;
}
const hasFx = L => L.fx.shadow.on || L.fx.stroke.on || L.fx.glow.on || !!(L.fx.blur && L.fx.blur.on) || !!(L.fx.grain && L.fx.grain.on);
/* older layers saved before blur/grain effects existed */
function ensureFx(L) { if (!L.fx.blur) L.fx.blur = { on: false, amount: 8 }; if (!L.fx.grain) L.fx.grain = { on: false, amount: 30, size: 1.5 }; }
let grainTile = null;
function grainPattern(ctx, size) {
  if (!grainTile) {
    grainTile = mkCanvas(256, 256); const x = grainTile.getContext('2d'), id = x.createImageData(256, 256);
    for (let i = 0; i < id.data.length; i += 4) { let u = 0; while (!u) u = Math.random(); const g = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random()); const v = clamp(128 + g * 46, 0, 255); id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    x.putImageData(id, 0, 0);
  }
  const p = ctx.createPattern(grainTile, 'repeat'); if (p.setTransform) p.setTransform(new DOMMatrix().scaleSelf(size, size)); return p;
}

/* full layer image (content + mask + fx) into a pooled canvas */
function layerImage(L, slot, W, H, withFx = true) {
  const c = tmp(slot, W, H), x = c.getContext('2d');
  applyLayerTransform(x, L);
  x.imageSmoothingQuality = 'high';
  drawContent(x, L);
  if (L.mask && L.maskOn) {
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(L.mask, -L.mask.width / 2, -L.mask.height / 2);
    x.globalCompositeOperation = 'source-over';
  }
  if (L.fade && L.fade.on) applyFade(x, L);
  x.setTransform(1, 0, 0, 1, 0, 0);
  if (L.type !== 'raster' && L.recolor && L.recolor.on) recolorInto(c, c, L.recolor);
  if (!withFx || !hasFx(L)) return c;
  let base = c;
  const fx = L.fx;
  if (fx.blur && fx.blur.on && fx.blur.amount > 0) base = blurCanvas(base, fx.blur.amount * RS);
  if (fx.grain && fx.grain.on && fx.grain.amount > 0) {
    const n = mkCanvas(W, H), nx = n.getContext('2d');
    nx.fillStyle = grainPattern(nx, Math.max(0.5, fx.grain.size * RS)); nx.fillRect(0, 0, W, H);
    nx.globalCompositeOperation = 'destination-in'; nx.drawImage(base, 0, 0);
    if (base === c) base = cloneCanvas(c);
    const bx = base.getContext('2d'); bx.save(); bx.globalCompositeOperation = 'overlay'; bx.globalAlpha = clamp(fx.grain.amount / 100, 0, 1); bx.drawImage(n, 0, 0); bx.restore();
  }
  if (fx.stroke.on && fx.stroke.width > 0) {
    const s = tmp(slot + 1, W, H), sx = s.getContext('2d');
    const r = fx.stroke.width * RS, steps = Math.max(12, Math.min(36, Math.round(r * 2)));
    for (let i = 0; i < steps; i++) {
      const a = i / steps * Math.PI * 2;
      sx.drawImage(base, Math.cos(a) * r, Math.sin(a) * r);
    }
    for (let rr = r * 0.5; rr > 0.5 && r > 3; rr -= r * 0.5) {
      for (let i = 0; i < steps; i++) { const a = i / steps * Math.PI * 2; sx.drawImage(base, Math.cos(a) * rr, Math.sin(a) * rr); }
    }
    sx.globalCompositeOperation = 'source-in';
    sx.fillStyle = fx.stroke.color; sx.fillRect(0, 0, W, H);
    sx.globalCompositeOperation = 'source-over';
    sx.drawImage(base, 0, 0);
    base = s;
  }
  const o = tmp(slot + 2, W, H), ox = o.getContext('2d');
  const OFF = W + 50;
  if (fx.glow.on) {
    ox.shadowColor = hexA(fx.glow.color, fx.glow.alpha);
    ox.shadowBlur = fx.glow.blur * RS; ox.shadowOffsetX = OFF; ox.shadowOffsetY = 0;
    ox.drawImage(base, -OFF, 0); ox.drawImage(base, -OFF, 0);
  }
  if (fx.shadow.on) {
    const a = fx.shadow.angle * DEG;
    ox.shadowColor = hexA(fx.shadow.color, fx.shadow.alpha);
    ox.shadowBlur = fx.shadow.blur * RS;
    ox.shadowOffsetX = OFF - Math.cos(a) * fx.shadow.dist * RS;
    ox.shadowOffsetY = Math.sin(a) * fx.shadow.dist * RS;
    ox.drawImage(base, -OFF, 0);
  }
  ox.shadowColor = 'transparent';
  ox.drawImage(base, 0, 0);
  return o;
}

/* composite whole doc into target ctx of size W,H */
function compositeInto(tctx, W, H, opts = {}) {
  const layers = S.doc.layers;
  for (let i = 0; i < layers.length; i++) {
    const L = layers[i];
    if (L.clip) continue; // drawn with its base
    // gather clipped layers above
    const clips = [];
    for (let j = i + 1; j < layers.length && layers[j].clip; j++) clips.push(layers[j]);
    if (!L.visible || L._cropHide) continue;
    const visClips = clips.filter(c => c.visible);
    if (!visClips.length && !(L.mask && L.maskOn) && !hasFx(L) && !(L.fade && L.fade.on) && !(L.type !== 'raster' && L.recolor && L.recolor.on)) {
      // fast path
      tctx.save();
      tctx.globalAlpha = L.opacity; tctx.globalCompositeOperation = L.blend;
      applyLayerTransform(tctx, L);
      tctx.imageSmoothingQuality = 'high';
      drawContent(tctx, L);
      tctx.restore();
      continue;
    }
    if (!visClips.length) {
      const img = layerImage(L, 0, W, H);
      tctx.save(); tctx.setTransform(1, 0, 0, 1, 0, 0);
      tctx.globalAlpha = L.opacity; tctx.globalCompositeOperation = L.blend;
      tctx.drawImage(img, 0, 0); tctx.restore();
      continue;
    }
    // clipping group
    const baseOnly = layerImage(L, 0, W, H, false);
    const group = tmp(10, W, H), gx = group.getContext('2d');
    const baseFull = hasFx(L) ? layerImage(L, 3, W, H, true) : baseOnly;
    gx.drawImage(baseFull, 0, 0);
    for (const C of visClips) {
      const ci = layerImage(C, 6, W, H);
      const cx = ci.getContext('2d');
      cx.globalCompositeOperation = 'destination-in';
      cx.drawImage(baseOnly, 0, 0);
      cx.globalCompositeOperation = 'source-over';
      gx.globalAlpha = C.opacity; gx.globalCompositeOperation = C.blend;
      gx.drawImage(ci, 0, 0);
      gx.globalAlpha = 1; gx.globalCompositeOperation = 'source-over';
    }
    tctx.save(); tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.globalAlpha = L.opacity; tctx.globalCompositeOperation = L.blend;
    tctx.drawImage(group, 0, 0); tctx.restore();
  }
}

let comp = null;
function renderComp() {
  const { w, h } = S.doc;
  if (!comp || comp.width !== w || comp.height !== h) comp = mkCanvas(w, h);
  const c = comp.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
  RS = 1;
  compositeInto(c, w, h);
}

/* render at scale for export; returns canvas */
function renderExport(scale = 1, flatBg = null) {
  const W = Math.round(S.doc.w * scale), H = Math.round(S.doc.h * scale);
  const out = mkCanvas(W, H), c = out.getContext('2d');
  if (flatBg) { c.fillStyle = flatBg; c.fillRect(0, 0, W, H); }
  RS = scale;
  compositeInto(c, W, H);
  RS = 1;
  return out;
}

function hexA(hex, a) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
function hexToRgb(hex) {
  let h = (hex || '#000').replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16) || 0;
  return { r: n >> 16 & 255, g: n >> 8 & 255, b: n & 255 };
}
const rgbToHex = (r, g, b) => '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');

/* ---------- history (copy-on-write canvases) ---------- */
const PLAIN_SKIP = new Set(['canvas', 'mask', '_stroke', '_strokeAlpha', '_strokeOp', '_orig', '_recolor']);
function snapLayer(L) {
  const o = {};
  for (const k in L) if (!PLAIN_SKIP.has(k)) o[k] = L[k];
  o.fx = JSON.parse(JSON.stringify(L.fx));
  o.canvas = L.canvas; o.mask = L.mask;
  return o;
}
function snapshot() {
  ensurePages();
  return {
    w: S.doc.w, h: S.doc.h, selId: S.doc.selId,
    layers: S.doc.layers.map(snapLayer), sel: S.sel,
    page: S.doc.page, pages: S.doc.pages.map((p, i) => ({ id: p.id, layers: i === S.doc.page ? null : p.layers.map(snapLayer) }))
  };
}
function restore(sn) {
  const un = l => { const o = Object.assign({}, l); o.fx = JSON.parse(JSON.stringify(l.fx)); return o; };
  S.doc.w = sn.w; S.doc.h = sn.h; S.doc.selId = sn.selId;
  S.doc.layers = sn.layers.map(un);
  if (sn.pages) { S.doc.pages = sn.pages.map(p => ({ id: p.id, layers: p.layers ? p.layers.map(un) : null })); S.doc.page = sn.page; }
  if (typeof Tools !== 'undefined') Tools.multi.clear();
  setSelection(sn.sel, true);
}
/* call BEFORE mutating. key coalesces rapid slider changes */
function pushHistory(key) {
  if (!S.doc) return;
  const now = Date.now();
  if (key && key === S.lastHistKey && now - S.lastHistAt < 1200) { S.lastHistAt = now; return; }
  S.lastHistKey = key || ''; S.lastHistAt = now;
  S.history.push(snapshot());
  if (S.history.length > 40) S.history.shift();
  S.future = [];
  UI.updateUndo && UI.updateUndo();
  scheduleAutosave();
}
function undo() {
  if (typeof Tools !== 'undefined' && Tools.cs) { Tools.cropCancel(); return; }
  if (typeof Tools !== 'undefined' && Tools.ps) { Tools.perspCancel(); return; }
  if (!S.history.length) return;
  S.future.push(snapshot());
  restore(S.history.pop());
  S.lastHistKey = '';
  markDirty(); UI.refreshAll(); toast('Undo');
}
function redo() {
  if (typeof Tools !== 'undefined' && Tools.cs) { Tools.cropCancel(); return; }
  if (!S.future.length) return;
  S.history.push(snapshot());
  restore(S.future.pop());
  S.lastHistKey = '';
  markDirty(); UI.refreshAll(); toast('Redo');
}
/* get a writable raster canvas (copy-on-write) */
function editRaster(L, key) {
  pushHistory(key);
  L.canvas = cloneCanvas(L.canvas);
  return L.canvas;
}
function editMaskCanvas(L, key) {
  pushHistory(key);
  if (!L.mask) { L.mask = newMask(L, true); }
  else L.mask = cloneCanvas(L.mask);
  return L.mask;
}

/* ---------- selection ---------- */
function setSelection(maskCanvas, silent) {
  S.sel = maskCanvas;
  S.selEdge = maskCanvas ? computeEdge(maskCanvas) : null;
  if (!silent) markDirty(true);
}
function computeEdge(m) {
  const w = m.width, h = m.height;
  const d = m.getContext('2d').getImageData(0, 0, w, h).data;
  const out = mkCanvas(w, h), oc = out.getContext('2d');
  const id = oc.createImageData(w, h), o = id.data;
  let any = false;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] >= 128;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = inside(x, y);
    if (v && (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1))) {
      const p = (y * w + x) * 4, black = ((x + y) >> 2) & 1;
      o[p] = o[p + 1] = o[p + 2] = black ? 0 : 255; o[p + 3] = 255; any = true;
    }
  }
  if (!any) return null;
  oc.putImageData(id, 0, 0);
  return out;
}
function selIsEmpty() {
  if (!S.sel) return true;
  return !S.selEdge && !hasAnyAlpha(S.sel);
}
function hasAnyAlpha(c) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 64) if (d[i] > 0) return true;
  return false;
}
/* restrict a layer-local canvas to the selection */
/* layer masks live in the layer's own space (they move/scale/rotate with it) */
function maskSizeFor(L) {
  if (L.type === 'raster') return { w: L.canvas.width, h: L.canvas.height };
  const s = layerSize(L);
  return { w: Math.ceil(s.w * 2 + 200), h: Math.ceil(s.h * 2 + 200) };
}
/* mask pixel space -> doc space */
function maskMatrix(L, sz) {
  sz = sz || (L.mask ? { w: L.mask.width, h: L.mask.height } : maskSizeFor(L));
  return layerMatrix(L).translateSelf(-sz.w / 2, -sz.h / 2);
}
function docToMask(L, x, y) {
  const p = maskMatrix(L).inverse().transformPoint(new DOMPoint(x, y));
  return { x: p.x, y: p.y };
}
function newMask(L, white) {
  const sz = maskSizeFor(L), m = mkCanvas(sz.w, sz.h), x = m.getContext('2d');
  if (white) { x.fillStyle = '#fff'; x.fillRect(0, 0, sz.w, sz.h); }
  return m;
}
function clipToSelection(ctx, L, isMask) {
  if (!S.sel) return;
  const s = layerSize(L);
  ctx.save();
  if (isMask) ctx.setTransform(maskMatrix(L).inverse());
  else ctx.setTransform(new DOMMatrix().translateSelf(s.w / 2, s.h / 2).multiplySelf(layerMatrix(L).inverse()));
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(S.sel, 0, 0);
  ctx.restore();
}

/* ---------- viewport ---------- */
const view = $('view');
const vctx = view.getContext('2d');
let DPR = Math.min(window.devicePixelRatio || 1, 2.5);
let overlayFns = [];
function resizeView() {
  const r = view.getBoundingClientRect();
  DPR = Math.min(window.devicePixelRatio || 1, 2.5);
  view.width = Math.round(r.width * DPR); view.height = Math.round(r.height * DPR);
  markDirty();
}
function fitView() {
  if (!S.doc) return;
  const r = view.getBoundingClientRect();
  const z = Math.min((r.width - 32) / S.doc.w, (r.height - 32) / S.doc.h);
  S.view.zoom = z > 0 ? z : 0.3;
  S.view.px = (r.width - S.doc.w * S.view.zoom) / 2;
  S.view.py = (r.height - S.doc.h * S.view.zoom) / 2;
  markDirty(true);
}
const toDoc = (cx, cy) => ({ x: (cx - S.view.px) / S.view.zoom, y: (cy - S.view.py) / S.view.zoom });
const toScreen = (x, y) => ({ x: x * S.view.zoom + S.view.px, y: y * S.view.zoom + S.view.py });

let checker = null;
function checkerPattern() {
  if (checker) return checker;
  const c = mkCanvas(16, 16), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 16, 16);
  x.fillStyle = '#d6d6d6'; x.fillRect(0, 0, 8, 8); x.fillRect(8, 8, 8, 8);
  checker = vctx.createPattern(c, 'repeat');
  return checker;
}

let compDirty = true, viewDirty = true, rafOn = false, antsPhase = 0;
function markDirty(viewOnly) {
  if (!viewOnly) compDirty = true;
  viewDirty = true;
  if (!rafOn) { rafOn = true; requestAnimationFrame(frame); }
}
function frame() {
  rafOn = false;
  if (!S.doc) return;
  if (compDirty) { renderComp(); compDirty = false; UI.layersDirty && UI.layersDirty(); }
  if (viewDirty) { drawView(); viewDirty = false; }
}
function drawView() {
  const c = vctx, z = S.view.zoom;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, view.width, view.height);
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const x0 = S.view.px, y0 = S.view.py, w = S.doc.w * z, h = S.doc.h * z;
  c.save();
  c.shadowColor = 'rgba(30,25,20,.22)'; c.shadowBlur = 24; c.shadowOffsetY = 6;
  c.fillStyle = checkerPattern(); c.fillRect(x0, y0, w, h);
  c.restore();
  c.imageSmoothingEnabled = z < 2;
  c.imageSmoothingQuality = 'high';
  c.drawImage(comp, x0, y0, w, h);
  // mask view tint
  if (S.editMask) { const L = curLayer(); if (L && L.mask) { c.save(); c.globalAlpha = 0.0; c.restore(); } }
  // selection ants
  if (S.selEdge) {
    c.imageSmoothingEnabled = false;
    c.drawImage(S.selEdge, x0, y0, w, h);
    c.imageSmoothingEnabled = true;
  }
  for (const f of overlayFns) f(c);
  if (typeof UI !== 'undefined' && UI.placeCtxBar) UI.placeCtxBar();
  if (Tools.overlay) Tools.overlay(c);
  $('zoomTag').textContent = Math.round(z * 100) + '%';
}

/* ---------- toast ---------- */
let toastT;
function toast(msg, ms = 1600) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}

/* ---------- layer operations ---------- */
function addLayer(L, select = true, above) {
  const layers = S.doc.layers;
  const cur = above || curLayer();
  const i = cur ? layerIndex(cur) + 1 : layers.length;
  layers.splice(i, 0, L);
  if (select) S.doc.selId = L.id;
  S.editMask = false;
  markDirty(); UI.refreshAll();
  return L;
}
function rasterize(L, silent) {
  if (L.type === 'raster') return L;
  if (!silent) pushHistory();
  const c = mkCanvas(S.doc.w, S.doc.h), x = c.getContext('2d');
  applyLayerTransform(x, L); drawContent(x, L);
  if (L.mask) {
    const m = mkCanvas(S.doc.w, S.doc.h), mx = m.getContext('2d');
    mx.setTransform(maskMatrix(L)); mx.drawImage(L.mask, 0, 0); L.mask = m;
  }
  L.type = 'raster'; L.canvas = c;
  L.x = S.doc.w / 2; L.y = S.doc.h / 2; L.sx = 1; L.sy = 1; L.rot = 0;
  markDirty(); UI.refreshAll();
  return L;
}
function duplicateLayer(L) {
  pushHistory();
  const o = snapLayer(L);
  o.id = newId(); o.name = L.name + ' copy';
  if (L.canvas) o.canvas = cloneCanvas(L.canvas);
  if (L.mask) o.mask = cloneCanvas(L.mask);
  const n = Object.assign({}, o);
  addLayer(n, true, L);
}
function deleteLayer(L) {
  if (S.doc.layers.length <= 1) { toast('A document needs at least one layer'); return; }
  pushHistory();
  const i = layerIndex(L);
  S.doc.layers.splice(i, 1);
  const n = S.doc.layers[Math.max(0, i - 1)];
  S.doc.selId = n.id; S.editMask = false;
  markDirty(); UI.refreshAll();
}
function moveLayer(L, dir) {
  const a = S.doc.layers, i = layerIndex(L), j = i + dir;
  if (j < 0 || j >= a.length) return;
  pushHistory();
  a.splice(i, 1); a.splice(j, 0, L);
  markDirty(); UI.refreshAll();
}
function mergeDown(L) {
  const a = S.doc.layers, i = layerIndex(L);
  if (i <= 0) { toast('No layer below to merge into'); return; }
  pushHistory();
  const B = a[i - 1], W = S.doc.w, H = S.doc.h;
  const out = mkCanvas(W, H), ox = out.getContext('2d');
  for (const X of [B, L]) {
    if (!X.visible) continue;
    const img = layerImage(X, 0, W, H);
    ox.globalAlpha = X.opacity; ox.globalCompositeOperation = X === B ? 'source-over' : X.blend;
    ox.drawImage(img, 0, 0);
  }
  ox.globalAlpha = 1; ox.globalCompositeOperation = 'source-over';
  const M = rasterLayer(B.name, W, H);
  M.id = B.id; M.canvas = out; M.blend = B.blend;
  a.splice(i - 1, 2, M);
  S.doc.selId = M.id; S.editMask = false;
  markDirty(); UI.refreshAll(); toast('Merged down');
}
function flatten() {
  pushHistory();
  renderComp();
  const W = S.doc.w, H = S.doc.h;
  const L = rasterLayer('Background', W, H);
  L.canvas.getContext('2d').drawImage(comp, 0, 0);
  S.doc.layers = [L]; S.doc.selId = L.id; S.editMask = false;
  markDirty(); UI.refreshAll(); toast('Image flattened');
}
function mergeVisible() {
  pushHistory();
  renderComp();
  const L = rasterLayer('Merged', S.doc.w, S.doc.h);
  L.canvas.getContext('2d').drawImage(comp, 0, 0);
  S.doc.layers = S.doc.layers.filter(l => !l.visible);
  S.doc.layers.push(L); S.doc.selId = L.id;
  markDirty(); UI.refreshAll(); toast('Merged visible layers');
}

/* hit test topmost layer at doc point */
function hitLayer(x, y) {
  const a = S.doc.layers;
  for (let i = a.length - 1; i >= 0; i--) {
    const L = a[i];
    if (!L.visible || L.locked) continue;
    const p = docToLocal(L, x, y), s = layerSize(L);
    if (p.x < 0 || p.y < 0 || p.x > s.w || p.y > s.h) continue;
    if (L.type === 'raster') {
      try {
        const d = L.canvas.getContext('2d').getImageData(Math.floor(p.x), Math.floor(p.y), 1, 1).data;
        if (d[3] < 12) continue;
      } catch (e) { continue; }
    }
    return L;
  }
  return null;
}

/* ---------- autosave (IndexedDB, best effort) ---------- */
let saveT;
function scheduleAutosave() { clearTimeout(saveT); saveT = setTimeout(autosave, 2500); }
function idb() {
  return new Promise((res, rej) => {
    try {
      const r = indexedDB.open('lumen-studio', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  });
}
async function idbSet(k, v) {
  const db = await idb();
  return new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); });
}
async function idbGet(k) {
  const db = await idb();
  return new Promise((res, rej) => { const t = db.transaction('kv', 'readonly'); const r = t.objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
async function idbDel(k) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
async function autosave() {
  if (!S.doc) return;
  try { const json = await serializeDoc(); await idbSet('autosave', json); await saveProjectToStore(null, json); } catch (e) { /* storage unavailable */ }
}
/* ---------- project library (every design is kept, openable later) ---------- */
async function listProjects() { try { return (await idbGet('projIndex')) || []; } catch (e) { return []; } }
function projThumb() {
  renderComp();
  const scale = Math.min(1, 240 / Math.max(S.doc.w, S.doc.h));
  const w = Math.max(1, Math.round(S.doc.w * scale)), h = Math.max(1, Math.round(S.doc.h * scale));
  const c = mkCanvas(w, h), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(comp, 0, 0, w, h);
  try { return c.toDataURL('image/jpeg', 0.55); } catch (e) { return ''; }
}
async function saveProjectToStore(name, json) {
  if (!S.doc) return null;
  if (!S.doc.pid) S.doc.pid = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  if (name) { S.doc.name = name; UI.renderTop && UI.renderTop(); }
  json = json || await serializeDoc();
  await idbSet('proj:' + S.doc.pid, json);
  const idx = await listProjects();
  const meta = { id: S.doc.pid, name: S.doc.name, w: S.doc.w, h: S.doc.h, thumb: projThumb(), savedAt: Date.now() };
  const e = idx.find(p => p.id === S.doc.pid);
  if (e) Object.assign(e, meta); else idx.unshift(meta);
  idx.sort((a, b) => b.savedAt - a.savedAt);
  await idbSet('projIndex', idx);
  return S.doc.pid;
}
async function openProjectFromStore(id) {
  const json = await idbGet('proj:' + id);
  if (!json) throw new Error('Project not found');
  await deserializeDoc(json);
  S.doc.pid = id;
}
async function deleteProjectFromStore(id) {
  try { await idbDel('proj:' + id); } catch (e) { }
  const idx = (await listProjects()).filter(p => p.id !== id);
  await idbSet('projIndex', idx);
  if (S.doc && S.doc.pid === id) S.doc.pid = null;
}

/* ---------- serialize ---------- */
async function serializeDoc() {
  ensurePages();
  const pages = [];
  for (let i = 0; i < S.doc.pages.length; i++) pages.push({ id: S.doc.pages[i].id, layers: i === 0 ? undefined : serLayers(pageLayers(i)) });
  return JSON.stringify({ app: 'prelinify', v: 2, name: S.doc.name, w: S.doc.w, h: S.doc.h, selId: S.doc.selId, pid: S.doc.pid || null, fg: S.fg, bg: S.bg, layers: serLayers(pageLayers(0)), pages, page: S.doc.page, savedAt: Date.now() });
}
function serLayers(src) {
  const layers = [];
  for (const L of src) {
    const o = snapLayer(L);
    delete o.canvas; delete o.mask; delete o._matte; delete o._hints; delete o._aiMatte; delete o._baseMatte; delete o._origCanvas;
    delete o.cropSrc; delete o.cropSrcMask; delete o._cropHide; delete o._recolor;
    if (L.cropSrc && typeof cropKeepOk === 'function' && cropKeepOk(L)) { o.cropSrc = L.cropSrc.toDataURL('image/png'); if (L.cropSrcMask) o.cropSrcMask = L.cropSrcMask.toDataURL('image/png'); }
    else delete o.cropT;
    if (L.canvas) o.canvas = L.canvas.toDataURL('image/png');
    if (L.mask) o.mask = L.mask.toDataURL('image/png');
    layers.push(o);
  }
  return layers;
}
function loadImg(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
async function deserializeDoc(json) {
  const d = typeof json === 'string' ? JSON.parse(json) : json;
  if (!d || (d.app !== 'prelinify' && d.app !== 'lumen-studio')) throw new Error('Not a Prelinify project');
  const loadLayers = async list => {
    const layers = [];
    for (const o of list) {
      const L = Object.assign({}, o);
      if (o.canvas) { const im = await loadImg(o.canvas); L.canvas = mkCanvas(im.width, im.height); L.canvas.getContext('2d').drawImage(im, 0, 0); }
      if (o.mask) { const im = await loadImg(o.mask); L.mask = mkCanvas(im.width, im.height); L.mask.getContext('2d').drawImage(im, 0, 0); }
      else L.mask = null;
      for (const k of ['cropSrc', 'cropSrcMask']) if (o[k]) { const im = await loadImg(o[k]); L[k] = mkCanvas(im.width, im.height); L[k].getContext('2d').drawImage(im, 0, 0); }
      layers.push(L);
    }
    return layers;
  };
  const first = await loadLayers(d.layers);
  const pages = [{ id: (d.pages && d.pages[0] && d.pages[0].id) || newId(), layers: first }];
  if (Array.isArray(d.pages)) for (let i = 1; i < d.pages.length; i++) pages.push({ id: d.pages[i].id || newId(), layers: await loadLayers(d.pages[i].layers || []) });
  const cur = clamp(d.page || 0, 0, pages.length - 1), layers = pages[cur].layers;
  pages[cur].layers = null;
  S.doc = { w: d.w, h: d.h, name: d.name || 'Untitled', layers, selId: layers.some(l => l.id === d.selId) ? d.selId : (layers[layers.length - 1] || {}).id, pid: d.pid || null, pages, page: cur };
  if (!(d.v >= 2)) for (const L of layers) if (L.mask) {
    const old = L.mask, sz = maskSizeFor(L), m = mkCanvas(sz.w, sz.h), mx = m.getContext('2d');
    mx.setTransform(maskMatrix(L, sz).inverse()); mx.drawImage(old, 0, 0); L.mask = m;
  }
  if (d.fg) S.fg = d.fg; if (d.bg) S.bg = d.bg;
  S.sel = null; S.selEdge = null; S.editMask = false; S.history = []; S.future = [];
  fitView(); markDirty(); UI.refreshAll();
}

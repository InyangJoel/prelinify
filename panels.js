/* Prelinify — UI panels, adjustments, file handling */
'use strict';

const APP_VERSION = '25 (30 Dec 2026)';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sv = p => `<svg viewBox="0 0 24 24">${p}</svg>`;
const I2 = {
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s4 7 10 7a9 9 0 0 0 4-1"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', dup: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  merge: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>', mask: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="12" cy="12" r="5" fill="currentColor"/>',
  clip: '<path d="M9 5v10a4 4 0 0 0 8 0V9"/><path d="m14 12 3-3 3 3"/>', fx: '<path d="M7 20c2 0 3-2 3-5V8c0-3 1-4 3-4"/><path d="M6 11h7M14 13l6 6M20 13l-6 6"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>', img: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  shape: '<rect x="3" y="11" width="9" height="9" rx="1"/><circle cx="16" cy="8" r="5"/>', brushL: '<path d="M3 21h18"/><path d="M12 3 5 14h14L12 3Z"/>'
};

const UI = {};
let sheetKind = null, sheetRender = null;

/* ---------- sheet ---------- */
UI.openSheet = (title, render, kind) => {
  if (UI.onSheetClose) { const f = UI.onSheetClose; UI.onSheetClose = null; f(); }
  $('layersBtn').classList.toggle('on', kind === 'layers'); $('adjBtn').classList.toggle('on', kind === 'adjust');
  sheetKind = kind || title; sheetRender = render;
  $('sheetTitle').textContent = title;
  $('sheetBody').scrollTop = 0;
  render($('sheetBody'));
  const el = String(kind || '').startsWith('el:');
  $('sheet').classList.toggle('el', el); $('scrim').classList.toggle('clear', el);
  $('sheet').classList.add('open'); $('scrim').classList.add('on'); document.body.classList.add('panel');
};
UI.closeSheet = () => {
  if (UI.onSheetClose) { const f = UI.onSheetClose; UI.onSheetClose = null; f(); }
  $('sheet').classList.remove('open'); $('scrim').classList.remove('on'); sheetKind = null; document.body.classList.remove('panel');
  $('layersBtn').classList.remove('on'); $('adjBtn').classList.remove('on');
};
UI.rerender = () => { if (sheetKind && sheetRender && !UI.onSheetClose) sheetRender($('sheetBody')); };
$('sheetClose').onclick = () => UI.closeSheet();
$('scrim').onclick = () => UI.closeSheet();

UI.confirm = (msg, ok, fn) => {
  UI.openSheet('Confirm', b => {
    b.innerHTML = `<p style="margin:4px 0 12px">${esc(msg)}</p><div class="btns"><button class="btn pri" id="cfOk">${esc(ok)}</button><button class="btn" id="cfNo">Cancel</button></div>`;
    $('cfOk').onclick = () => { UI.closeSheet(); fn(); };
    $('cfNo').onclick = () => UI.closeSheet();
  }, 'confirm');
};

/* small builders */
const slider = (id, label, min, max, step, val, unit = '') =>
  `<div class="row"><label for="${id}">${label}</label><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"><output id="${id}_o">${fmtNum(val)}${unit}</output></div>`;
const fmtNum = v => (Math.abs(v) < 10 && v % 1 ? (+v).toFixed(2) : Math.round(v));
function bindRange(id, fn, unit = '') {
  const el = $(id), o = $(id + '_o');
  el.oninput = () => { if (o) o.textContent = fmtNum(+el.value) + unit; fn(+el.value); };
}
const colorRow = (id, label, val) => `<div class="row"><label>${label}</label><button class="cbox" id="${id}" style="background:${val}" aria-label="${label} color"></button><span class="hint" id="${id}_t">${val}</span></div>`;
function bindColor(id, get, set, title) {
  $(id).onclick = () => openColor(get(), c => { set(c); const b = $(id); if (b) { b.style.background = c; $(id + '_t').textContent = c; } }, title);
}
const check = (id, label, on) => `<label class="chk"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}> ${label}</label>`;

/* ---------- top bar & swatches ---------- */
UI.renderTop = () => {
  if (!S.doc) return;
  $('docname').innerHTML = `${esc(S.doc.name)}<small>${S.doc.w} × ${S.doc.h} px · ${S.doc.layers.length} layer${S.doc.layers.length > 1 ? 's' : ''}</small>`;
};
UI.updateUndo = () => { $('undoBtn').disabled = !S.history.length; $('redoBtn').disabled = !S.future.length; };
UI.renderSwatches = () => { $('fgSw').style.background = S.fgGrad ? gradCss(S.fgGrad) : S.fg; $('bgSw').style.background = S.bg; };
/* one place to open the picker for a layer's fill (solid or gradient) */
UI.pickLayerFill = (L, after) => openColor(L.type === 'text' ? L.color : L.fill,
  c => { pushHistory('lf' + L.id); setLayerFill(L, c); markDirty(); after && after(); }, L.name + ' fill',
  { layer: L, grad: L.grad ? layerGrad(L) : null, onGradient: g => { pushHistory('lf' + L.id); setLayerFill(L, g); markDirty(); after && after(); } });
/* the selected text/shape layer that the color chip recolors directly */
function colorTarget(L) {
  if (!L || L.locked || !(L.type === 'text' || L.type === 'shape')) return false;
  const t = S.tool;
  return t === 'move' || t === 'fill' || (t === 'text' && L.type === 'text') || (t === 'shape' && L.type === 'shape');
}
/* keep the foreground in step so the next shape or text gets the same color */
function fgFromLayer(L) {
  S.fg = L.type === 'text' ? L.color : L.fill;
  S.fgGrad = L.grad ? cloneGrad(layerGrad(L)) : null;
  UI.renderSwatches();
}
UI.pickForeground = after => openColor(S.fg,
  c => { S.fg = c; S.fgGrad = null; UI.renderSwatches(); after && after(); }, 'Foreground color',
  { grad: S.fgGrad, onGradient: g => { S.fgGrad = g; S.fg = [...g.stops].sort((a, b) => a.p - b.p)[0].c; UI.renderSwatches(); after && after(); } });
$('swapSw').onclick = e => { e.stopPropagation(); [S.fg, S.bg] = [S.bg, S.fg]; UI.renderSwatches(); };
$('fgSw').onclick = () => UI.pickForeground(() => UI.renderOpts());
$('bgSw').onclick = () => openColor(S.bg, c => { S.bg = c; UI.renderSwatches(); }, 'Background color');
$('undoBtn').onclick = undo; $('redoBtn').onclick = redo;
{ const mid = () => ({ x: view.clientWidth / 2, y: view.clientHeight / 2 });
  $('zIn').onclick = () => zoomAt(mid(), S.view.zoom * 1.25);
  $('zOut').onclick = () => zoomAt(mid(), S.view.zoom / 1.25);
  $('zoomTag').onclick = () => fitView(); }
$('addBtn').onclick = () => { if (sheetKind === 'add') UI.closeSheet(); else UI.openAdd(); };
$('layersBtn').onclick = () => { if (sheetKind === 'layers') UI.closeSheet(); else UI.openLayers(); };
$('adjBtn').onclick = () => { if (sheetKind === 'adjust') UI.closeSheet(); else Adjust.openList(); };
$('menuBtn').onclick = () => UI.openMenu();
$('exportBtn').onclick = () => UI.openExport();

/* ---------- tools bar ---------- */
UI.renderTools = () => {
  const bar = $('tools');
  bar.querySelectorAll('.t').forEach(n => n.remove());
  for (const [id, name, key] of TOOL_LIST) {
    const b = document.createElement('button');
    b.className = 't' + (S.tool === id ? ' on' : '');
    b.innerHTML = sv(ICONS[id === 'select' && S.opt.select.shape === 'lasso' ? 'lasso' : id]) + `<span>${name}</span>`;
    b.title = `${name} (${key})`; b.setAttribute('aria-label', name);
    b.onclick = () => UI.setTool(id);
    bar.appendChild(b);
  }
};
UI.setTool = id => {
  if (Tools.cs && id !== 'crop') Tools.cropDone();
  if (Tools.ps && id !== 'crop') Tools.perspDone();
  if (S.tool === 'crop' && id !== 'crop') Tools.crop = null;
  if (id !== 'brush' && Tools.cutoutRefine) { Tools.cutoutRefine = null; Tools.hintMode = null; S.editMask = false; $('maskTag').style.display = 'none'; }
  S.tool = id;
  if (id === 'crop') {
    const L = curLayer();
    if (!S.opt.crop.userSet) S.opt.crop.target = L && L.type === 'raster' && !L.locked && (S.doc.layers.indexOf(L) > 0 || L.cropSrc) ? 'layer' : 'canvas';
    if (S.opt.crop.target === 'layer' && L && L.type === 'raster' && !L.locked) { S.opt.crop.userSet = false; if (Tools.cropStart(L)) { toast('Drag the corners. Drag the photo to move it, pinch to zoom.', 2600); return; } }
    if (S.opt.crop.target === 'layer') { S.opt.crop.target = 'canvas'; if (L && (L.type === 'text' || L.type === 'shape')) toast('Crop works on photos. Cropping the whole design instead.', 2600); }
    initCrop();
  }
  UI.renderTools(); UI.renderOpts(); markDirty(true);
  const t = TOOL_LIST.find(x => x[0] === id);
  const L = curLayer();
  if (id === 'fill' && L && !L.locked && (L.type === 'shape' || L.type === 'text')) {
    UI.pickLayerFill(L, () => { fgFromLayer(L); UI.renderOpts(); });
    toast(`Pick a color: "${L.name}" changes as you pick`, 2600);
  } else if (t) toast(t[3], 2600);
  const btn = [...$('tools').querySelectorAll('.t')][TOOL_LIST.findIndex(x => x[0] === id)];
  btn && btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
};

/* ---------- tool options bar ---------- */
const optSlider = (key, label, min, max, step, val, unit = '') => `<label>${label}<input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${val}"><b>${fmtNum(val)}${unit}</b></label>`;
const seg = (key, items, cur) => `<div class="seg" data-seg="${key}">${items.map(([v, l]) => `<button data-v="${v}" class="${String(v) === String(cur) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
UI.renderOpts = () => {
  const o = $('opts'), t = S.tool, O = S.opt;
  const name = (TOOL_LIST.find(x => x[0] === t) || [, ''])[1];
  let h = `<span class="tname">${name}</span>`;
  const L = curLayer();
  const lc = colorTarget(L) ? layerFillCss(L) : null;
  if (!['hand', 'crop', 'blurtool', 'fade', 'blend'].includes(t)) h += `<label>${lc ? (L.type === 'shape' ? 'Shape fill' : L.type === 'text' ? 'Text color' : 'Layer color') : t === 'shape' ? 'Fill' : 'Color'}<button class="cchip" id="optChip" data-act="pickColor" style="background:${lc || (S.fgGrad ? gradCss(S.fgGrad) : S.fg)}" aria-label="Pick color"></button></label>`;
  if (t === 'move') {
    h += `<button class="pill pri" data-act="addImg">+ Photo</button><button class="pill ${O.move.auto ? 'on' : ''}" data-act="auto">Auto-select</button><button class="pill ${O.move.snap !== false ? 'on' : ''}" data-act="snap" title="Snap to guides (hold Alt to move freely)">Guides</button>
      <button class="pill" data-act="props">Transform…</button>
      <button class="pill" data-act="flipH">Flip H</button><button class="pill" data-act="flipV">Flip V</button>
      <button class="pill" data-act="alignC">Center</button><button class="pill" data-act="reset">Reset size</button><button class="pill" data-act="delLayer">Delete layer</button>`;
    if (L && L.type === 'raster') h = h.replace('<button class="pill" data-act="props">', '<button class="pill pri" data-act="removeBg">Remove BG</button><button class="pill" data-act="props">');
  } else if (t === 'select') {
    h += seg('select.shape', [['rect', 'Rect'], ['ellipse', 'Ellipse'], ['lasso', 'Lasso'], ['wand', 'Magic wand']], O.select.shape);
    h += seg('select.op', [['new', 'New'], ['add', 'Add'], ['sub', 'Subtract'], ['int', 'Intersect']], O.select.op);
    if (O.select.shape === 'wand') h += optSlider('fill.tol', 'Tolerance', 0, 128, 1, O.fill.tol);
    h += `<button class="pill" data-act="selAll">All</button><button class="pill" data-act="desel">Deselect</button><button class="pill" data-act="inv">Invert</button><button class="pill" data-act="feather">Feather…</button><button class="pill" data-act="copyL">Layer via copy</button><button class="pill" data-act="delSel">Delete pixels</button>`;
  } else if (t === 'fade') {
    const o = S.opt.fade, L = curLayer(), has = L && L.fade && L.fade.on;
    h += seg('fade.type', [['linear', 'Linear'], ['radial', 'Radial']], has ? L.fade.type : o.type) + optSlider('fade.a0', 'Start', 0, 100, 1, has ? Math.round(L.fade.a0 * 100) : o.a0, '%') + optSlider('fade.a1', 'End', 0, 100, 1, has ? Math.round(L.fade.a1 * 100) : o.a1, '%')
      + (has ? `<button class="pill" data-act="fadeFlip">Reverse</button><button class="pill" data-act="fadeOff">Remove fade</button>` : `<span style="color:var(--mute);font-size:13px;white-space:nowrap">Drag across an element</span>`);
  } else if (t === 'blend') {
    const o = S.opt.blend, cb = currentBlend();
    h += optSlider('blend.steps', 'Steps', 1, 100, 1, cb ? cb.A.blendTo.n : o.steps) + optSlider('blend.acc', 'Acceleration', -100, 100, 1, cb ? cb.A.blendTo.acc : o.acc)
      + (cb ? `<button class="pill pri" data-act="blendRe">Rebuild</button><button class="pill" data-act="blendOff">Remove blend</button>` : `<span style="color:var(--mute);font-size:13px;white-space:nowrap">Drag from one element to another</span>`);
  } else if (Tools.ps) {
    h = `<span class="tname">Perspective</span><span style="color:var(--mute);font-size:13px;white-space:nowrap">Drag the corners · Enter to apply</span>`;
  } else if (t === 'crop' && Tools.cs) {
    h += seg('crop.target', [['layer', 'Photo'], ['canvas', 'Whole design']], 'layer') + ``;
  } else if (t === 'crop') {
    h += seg('crop.target', [['layer', 'Selected photo'], ['canvas', 'Whole design']], O.crop.target);
    h += seg('crop.ratio', [[0, 'Free'], [1, '1:1'], [0.8, '4:5'], [0.5625, '9:16'], [1.7778, '16:9'], [0.7071, 'A4']], O.crop.ratio);
    h += `<button class="pill pri" data-act="cropApply">Apply</button><button class="pill" data-act="cropSel">From selection</button><button class="pill" data-act="cropCancel">Cancel</button>`;
  } else if (t === 'brush' && Tools.cutoutRefine && L && L.id === Tools.cutoutRefine) {
    const md = Tools.hintMode || (S.fg.toLowerCase() === '#000000' ? 'erase' : 'restore');
    h += `<div class="seg"><button data-act="cutKeep" class="${md === 'keep' ? 'on' : ''}">Smart keep</button><button data-act="cutRemove" class="${md === 'remove' ? 'on' : ''}">Smart remove</button><button data-act="cutErase" class="${md === 'erase' ? 'on' : ''}">Erase</button><button data-act="cutRestore" class="${md === 'restore' ? 'on' : ''}">Restore</button></div>` + optSlider('brush.size', 'Size', 2, 600, 1, O.brush.size, 'px') + optSlider('brush.hard', 'Hardness', 0, 1, 0.01, O.brush.hard) + `<button class="pill pri" data-act="cutBack">Done touching up</button>`;
  } else if (t === 'brush' || t === 'eraser' || t === 'clone') {
    const b = O[t];
    h += optSlider(t + '.size', 'Size', 1, 600, 1, b.size, 'px') + optSlider(t + '.hard', 'Hardness', 0, 1, 0.01, b.hard) + optSlider(t + '.opacity', 'Opacity', 0.02, 1, 0.01, b.opacity);
    if (t === 'clone') h += `<button class="pill ${Tools.cloneSetting ? 'on' : ''}" data-act="cloneSet">${Tools.cloneSetting ? 'Tap the source…' : 'Set source'}</button>`;
    if (L && L.mask) h += `<button class="pill ${S.editMask ? 'on' : ''}" data-act="maskToggle">${S.editMask ? 'Painting mask' : 'Paint mask'}</button>`;
  } else if (t === 'blurtool') {
    const o = O.blurtool;
    h += seg('blurtool.mode', [['blur', 'Blur'], ['sharpen', 'Sharpen']], o.mode) + optSlider('blurtool.size', 'Size', 4, 600, 1, o.size, 'px') + optSlider('blurtool.strength', 'Strength', 1, 40, 1, o.strength) + optSlider('blurtool.hard', 'Hardness', 0, 1, 0.01, o.hard);
  } else if (t === 'dodge') {
    h += seg('dodge.mode', [['dodge', 'Dodge'], ['burn', 'Burn'], ['sponge', 'Sponge']], O.dodge.mode) + optSlider('dodge.size', 'Size', 2, 600, 1, O.dodge.size, 'px') + optSlider('dodge.strength', 'Strength', 0.02, 1, 0.01, O.dodge.strength);
  } else if (t === 'fill') {
    h += optSlider('fill.tol', 'Tolerance', 0, 128, 1, O.fill.tol) + `<button class="pill ${O.fill.contiguous ? 'on' : ''}" data-act="contig">Contiguous</button><button class="pill" data-act="fillSel">Fill selection</button>`;
  } else if (t === 'grad') {
    h += seg('grad.type', [['linear', 'Linear'], ['radial', 'Radial']], O.grad.type) + seg('grad.mode', [['custom', 'My gradient'], ['fgbg', 'FG→BG'], ['fgclear', 'FG→Clear'], ['sunset', 'Sunset'], ['neon', 'Neon'], ['gold', 'Gold']], O.grad.mode) + `<button class="pill" data-act="pickColor">Edit my gradient</button>`;
  } else if (t === 'text') {
    h += `<button class="pill" data-act="fontPick" style="font-family:'${esc(O.text.font)}',system-ui;font-size:15px">${esc(O.text.font)} ▾</button>` + optSlider('text.size', 'Size', 8, 600, 1, O.text.size, 'px');
    if (L && L.type === 'text') h += `<button class="pill pri" data-act="editText">Edit text</button>`;
  } else if (t === 'shape') {
    h += seg('shape.kind', [['rect', 'Rect'], ['round', 'Rounded'], ['ellipse', 'Ellipse'], ['line', 'Line'], ['triangle', 'Triangle'], ['star', 'Star'], ['polygon', 'Polygon'], ['burst', 'Burst'], ['heart', 'Heart'], ['arrow', 'Arrow'], ['speech', 'Speech']], O.shape.kind);
    h += `<button class="pill ${O.shape.fill ? '' : 'on'}" data-act="shapeFill">Outline only</button>` + optSlider('shape.strokeW', 'Stroke', 0, 60, 1, O.shape.strokeW, 'px');
  } else if (t === 'eyedrop') {
    h += seg('eyedrop.all', [[true, 'All layers'], [false, 'Current layer']], O.eyedrop.all);
  } else if (t === 'hand') {
    h += `<button class="pill" data-act="fit">Fit screen</button><button class="pill" data-act="z100">100%</button><button class="pill" data-act="zin">Zoom in</button><button class="pill" data-act="zout">Zoom out</button>`;
  }
  if (S.editMask && !['brush', 'eraser', 'clone'].includes(t)) h += `<button class="pill on" data-act="maskToggle">Mask editing on</button>`;
  o.innerHTML = h;
  o.querySelectorAll('input[type=range]').forEach(inp => {
    inp.oninput = () => {
      const [a, b] = inp.dataset.k.split('.'); const v = +inp.value;
      S.opt[a][b] = v; inp.nextElementSibling.textContent = fmtNum(v) + (inp.dataset.k.endsWith('size') || inp.dataset.k.endsWith('strokeW') ? 'px' : a === 'fade' ? '%' : '');
      const L = curLayer();
      if (a === 'fade' && L && L.fade && L.fade.on) { pushHistory('fade' + L.id + b); L.fade = { ...L.fade, [b]: v / 100 }; markDirty(); }
      if (a === 'blend') { const cb = currentBlend(); if (cb) { cb.A.blendTo = { ...cb.A.blendTo, [b === 'steps' ? 'n' : 'acc']: v }; makeBlend(cb.A, cb.B, cb.A.blendTo.n, cb.A.blendTo.acc, true); return; } }
      markDirty(true);
    };
  });
  o.querySelectorAll('select[data-k]').forEach(sel => sel.onchange = () => { const [a, b] = sel.dataset.k.split('.'); S.opt[a][b] = sel.value; document.fonts && document.fonts.load(`40px "${sel.value}"`); });
  o.querySelectorAll('[data-seg]').forEach(sg => sg.querySelectorAll('button').forEach(btn => btn.onclick = () => {
    const [a, b] = sg.dataset.seg.split('.'); let v = btn.dataset.v;
    if (v === 'true') v = true; else if (v === 'false') v = false; else if (!isNaN(+v) && v !== '') v = +v;
    if (a === 'fade') { const L = curLayer(); if (L && L.fade && L.fade.on) { pushHistory(); L.fade = { ...L.fade, [b]: v }; markDirty(); } }
    S.opt[a][b] = v; if (a === 'crop') {
      if (b === 'target') S.opt.crop.userSet = true;
      if (b === 'target' && v === 'canvas' && Tools.cs) { Tools.cropCancel(); S.opt.crop.target = 'canvas'; S.tool = 'crop'; UI.renderTools(); }
      if (b === 'target' && v === 'layer' && !Tools.cs) { const L = curLayer(); if (L && L.type === 'raster' && Tools.cropStart(L)) return; S.opt.crop.target = 'canvas'; toast('Select a photo to crop it'); }
      initCrop(); markDirty(true);
    } UI.renderOpts(); if (a === 'select') UI.renderTools();
  }));
  o.querySelectorAll('[data-act]').forEach(btn => btn.onclick = () => optAction(btn.dataset.act));
};
function optAction(a) {
  const L = curLayer();
  const need = () => { if (!L || L.locked) { toast(L ? 'Layer is locked' : 'No layer'); return false; } return true; };
  switch (a) {
    case 'auto': S.opt.move.auto = !S.opt.move.auto; UI.renderOpts(); break;
    case 'fadeFlip': if (L && L.fade) { pushHistory(); const f = L.fade; L.fade = { ...f, a0: f.a1, a1: f.a0 }; markDirty(); UI.renderOpts(); } break;
    case 'fadeOff': if (L && L.fade) { pushHistory(); L.fade = { ...L.fade, on: false }; markDirty(); UI.renderOpts(); } break;
    case 'blendRe': { const cb = currentBlend(); if (cb) makeBlend(cb.A, cb.B, cb.A.blendTo.n, cb.A.blendTo.acc); break; }
    case 'blendOff': { const cb = currentBlend(); if (cb) removeBlend(cb.A); break; }
    case 'snap': S.opt.move.snap = S.opt.move.snap === false; toast(S.opt.move.snap ? 'Guides on: elements snap into line' : 'Guides off: move freely'); UI.renderOpts(); break;
    case 'fontPick': FontLib.open(L && L.type === 'text' ? L.font : S.opt.text.font, f => { S.opt.text.font = f; if (L && L.type === 'text' && !L.locked) { pushHistory('font' + L.id); L.font = f; markDirty(); } UI.renderOpts(); }); break;
    case 'pickColor': {
      const tl = colorTarget(L) ? L : null;
      const chip = () => $('optChip');
      if (tl) UI.pickLayerFill(tl, () => { if (chip()) chip().style.background = layerFillCss(tl); fgFromLayer(tl); });
      else UI.pickForeground(() => { if (chip()) chip().style.background = S.fgGrad ? gradCss(S.fgGrad) : S.fg; });
    } break;
    case 'removeBg': Cutout.run(L); break;
    case 'addImg': UI.pickImage('place'); break;
    case 'delLayer': if (L) deleteLayer(L); else toast('No layer selected'); break;
    case 'cutKeep': case 'cutRemove': case 'cutErase': case 'cutRestore': { const C = S.doc.layers.find(x => x.id === Tools.cutoutRefine); if (C) Cutout.setMode(C, a.slice(3).toLowerCase()); } break;
    case 'cutBack': { const C = S.doc.layers.find(x => x.id === Tools.cutoutRefine); Tools.cutoutRefine = null; Tools.hintMode = null; S.editMask = false; UI.setTool('move'); if (C) Cutout.panel(C); } break;
    case 'props': UI.openProps(); break;
    case 'flipH': if (need()) { pushHistory(); L.sx *= -1; markDirty(); } break;
    case 'flipV': if (need()) { pushHistory(); L.sy *= -1; markDirty(); } break;
    case 'alignC': if (need()) { pushHistory(); L.x = S.doc.w / 2; L.y = S.doc.h / 2; markDirty(); } break;
    case 'reset': if (need()) { pushHistory(); L.sx = Math.sign(L.sx) || 1; L.sy = Math.sign(L.sy) || 1; L.rot = 0; markDirty(); } break;
    case 'selAll': selectAll(); break;
    case 'desel': deselect(); break;
    case 'inv': invertSel(); break;
    case 'feather': UI.openFeather(); break;
    case 'copyL': layerViaCopy(false); break;
    case 'delSel': deleteSelection(); break;
    case 'cropApply': applyCrop(); UI.renderOpts(); break;
    case 'cropCancel': initCrop(); markDirty(true); break;
    case 'cropSel': cropToSelection(); break;
    case 'cloneSet': Tools.cloneSetting = !Tools.cloneSetting; UI.renderOpts(); break;
    case 'maskToggle': S.editMask = !S.editMask; UI.refreshAll(); break;
    case 'contig': S.opt.fill.contiguous = !S.opt.fill.contiguous; UI.renderOpts(); break;
    case 'fillSel': fillSelection(S.fg); break;
    case 'editText': UI.openText(L); break;
    case 'shapeFill': S.opt.shape.fill = !S.opt.shape.fill;
      if (L && L.type === 'shape' && !L.locked) { pushHistory(); L.fillOn = S.opt.shape.fill; if (!L.fillOn && !L.strokeW) { L.strokeW = 6; S.opt.shape.strokeW = 6; } markDirty(); }
      UI.renderOpts(); break;
    case 'fit': fitView(); break;
    case 'z100': zoomAt({ x: view.clientWidth / 2, y: view.clientHeight / 2 }, 1); break;
    case 'zin': zoomAt({ x: view.clientWidth / 2, y: view.clientHeight / 2 }, S.view.zoom * 1.3); break;
    case 'zout': zoomAt({ x: view.clientWidth / 2, y: view.clientHeight / 2 }, S.view.zoom / 1.3); break;
  }
}
function cropToSelection() {
  if (!S.sel) { toast('Make a selection first'); return; }
  const d = S.sel.getContext('2d').getImageData(0, 0, S.doc.w, S.doc.h).data;
  let x0 = S.doc.w, y0 = S.doc.h, x1 = -1, y1 = -1;
  for (let y = 0; y < S.doc.h; y++) for (let x = 0; x < S.doc.w; x++) if (d[(y * S.doc.w + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return;
  S.opt.crop.target = 'canvas'; S.tool = 'crop'; Tools.crop = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, lid: null };
  applyCrop(); UI.renderTools(); UI.renderOpts();
}

/* ---------- layers panel ---------- */
let thumbT = null;
UI.layersDirty = () => {
  if (sheetKind !== 'layers') return;
  clearTimeout(thumbT); thumbT = setTimeout(drawThumbs, 250);
};
function drawThumbs() {
  if (sheetKind !== 'layers') return;
  const W = S.doc.w, H = S.doc.h;
  document.querySelectorAll('canvas[data-thumb]').forEach(cv => {
    const L = S.doc.layers.find(l => l.id === cv.dataset.thumb); if (!L) return;
    const x = cv.getContext('2d'), f = Math.min(cv.width / W, cv.height / H);
    x.clearRect(0, 0, cv.width, cv.height);
    const img = layerImage(L, 0, W, H, false);
    const isMask = cv.dataset.m === '1';
    const src = isMask ? L.mask : img;
    if (!src) return;
    if (isMask) { x.fillStyle = '#000'; x.fillRect(0, 0, cv.width, cv.height); const g = Math.min(cv.width / src.width, cv.height / src.height); x.drawImage(src, (cv.width - src.width * g) / 2, (cv.height - src.height * g) / 2, src.width * g, src.height * g); return; }
    // crop the thumbnail to the layer's own bounds so small text and shapes stay visible
    const cs = layerCorners(L), xs = cs.map(p => p.x), ys = cs.map(p => p.y);
    let bx = Math.max(0, Math.min(...xs)), by = Math.max(0, Math.min(...ys)), bw = Math.min(W, Math.max(...xs)) - bx, bh = Math.min(H, Math.max(...ys)) - by;
    if (bw < 2 || bh < 2) { bx = 0; by = 0; bw = W; bh = H; }
    const g = Math.min(cv.width / bw, cv.height / bh) * 0.92;
    x.drawImage(src, bx, by, bw, bh, (cv.width - bw * g) / 2, (cv.height - bh * g) / 2, bw * g, bh * g);
  });
}
UI.openLayers = () => {
  $('layersBtn').classList.add('on');
  UI.openSheet('Layers', renderLayers, 'layers');
};
function renderLayers(b) {
  const L = curLayer();
  const blendOpts = BLENDS.map(([v, n]) => `<option value="${v}" ${L && L.blend === v ? 'selected' : ''}>${n}</option>`).join('');
  let h = '';
  if (L) h += `<div class="row"><label>Blend</label><select id="lyBlend">${blendOpts}</select></div>` + slider('lyOp', 'Opacity', 0, 100, 1, Math.round(L.opacity * 100), '%');
  h += `<div id="lyList" style="display:flex;flex-direction:column;gap:4px;margin:8px 0">`;
  const a = S.doc.layers;
  for (let i = a.length - 1; i >= 0; i--) {
    const X = a[i], on = X.id === S.doc.selId || (Tools.multi.size > 1 && Tools.multi.has(X.id));
    const badges = [X.group ? 'Group' : '', X.clip ? '↳ clipped' : '', hasFx(X) ? 'fx' : '', X.blend !== 'source-over' ? (BLENDS.find(b => b[0] === X.blend) || [])[1] : '', X.opacity < 1 ? Math.round(X.opacity * 100) + '%' : '', X.locked ? 'locked' : ''].filter(Boolean).join(' · ');
    h += `<div class="lyr" data-id="${X.id}" style="display:flex;align-items:center;gap:8px;padding:7px;border-radius:16px;background:${on ? 'var(--accSoft)' : 'var(--panel2)'};border:1px solid ${on ? 'var(--accLine)' : 'transparent'};${X.clip ? 'margin-left:18px' : ''}">
      <button class="ly-eye" data-id="${X.id}" style="width:34px;height:40px;display:grid;place-items:center;color:${X.visible ? 'var(--ink)' : 'var(--mute)'}" aria-label="Toggle visibility">${sv(X.visible ? I2.eye : I2.eyeOff)}</button>
      <canvas data-thumb="${X.id}" width="88" height="88" style="width:44px;height:44px;border-radius:6px;background:repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/10px 10px;${on && !S.editMask ? 'outline:2px solid #fff' : ''}"></canvas>
      ${X.mask ? `<canvas data-thumb="${X.id}" data-m="1" width="88" height="88" class="ly-mask" style="width:44px;height:44px;border-radius:6px;opacity:${X.maskOn ? 1 : .35};${on && S.editMask ? 'outline:2px solid #fff' : ''}"></canvas>` : ''}
      <div style="flex:1;overflow:hidden"><div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${X.type === 'text' ? 'T ' : ''}${esc(X.name)}</div><div style="font-size:11px;color:var(--mute)">${badges || (X.type === 'raster' ? 'Pixels' : X.type === 'text' ? 'Text layer' : 'Shape layer')}</div></div>
      ${X.locked ? sv(I2.lock) : ''}
    </div>`;
  }
  h += `</div>`;
  const ab = (id, icon, label) => `<button class="btn sm" id="${id}" style="display:flex;gap:6px;align-items:center">${sv(icon)}${label}</button>`;
  h += `<div class="btns">${ab('lyAdd', I2.plus, 'New')}${ab('lyText', I2.text, 'Text')}${ab('lyImg', I2.img, 'Image')}${ab('lyDup', I2.dup, 'Duplicate')}${ab('lyDel', I2.trash, 'Delete')}${ab('lyUp', I2.up, 'Up')}${ab('lyDown', I2.down, 'Down')}${ab('lyMerge', I2.merge, 'Merge down')}</div>`;
  if (L) {
    h += `<div class="sec">Selected layer</div><div class="btns">
      ${ab('lyFx', I2.fx, 'Layer style')}${ab('lyProps', I2.sliders, 'Properties')}
      ${ab('lyClip', I2.clip, L.clip ? 'Release clip' : 'Clipping mask')}
      ${L.mask ? ab('lyMaskEdit', I2.mask, S.editMask ? 'Edit pixels' : 'Edit mask') : ab('lyMaskAdd', I2.mask, S.sel ? 'Mask from selection' : 'Add mask')}
      <button class="btn sm" id="lyLock">${L.locked ? 'Unlock' : 'Lock'}</button><button class="btn sm" id="lyRename">Rename</button>
      ${L.type !== 'raster' ? '<button class="btn sm" id="lyRaster">Rasterize</button>' : ''}
      <button class="btn sm" id="lySelPx">Select pixels</button>
      ${L.type === 'raster' ? '<button class="btn sm pri" id="lyCut">Remove background</button>' : ''}
      ${L.mask && L._cut ? '<button class="btn sm" id="lyCutP">Cutout options</button>' : ''}
      </div>`;
    if (L.mask) h += `<div class="btns"><button class="btn sm" id="mkOn">${L.maskOn ? 'Disable mask' : 'Enable mask'}</button><button class="btn sm" id="mkInv">Invert mask</button><button class="btn sm" id="mkApply">Apply mask</button><button class="btn sm dan" id="mkDel">Delete mask</button></div>
      <p class="hint">Mask: paint black to hide, white to reveal. Use the Brush with "Edit mask" on.</p>`;
    h += `<div class="btns"><button class="btn sm" id="lyFlat">Flatten image</button><button class="btn sm" id="lyMergeVis">Merge visible</button></div>`;
  }
  b.innerHTML = h;
  drawThumbs();
  b.querySelectorAll('.lyr').forEach(r => r.onclick = e => {
    const id = r.dataset.id;
    if (e.target.closest('.ly-eye')) { const X = S.doc.layers.find(l => l.id === id); pushHistory(); X.visible = !X.visible; markDirty(); UI.rerender(); return; }
    const wasSel = S.doc.selId === id;
    if ((e.shiftKey || e.ctrlKey || e.metaKey) && S.doc.selId) {
      if (Tools.multi.size < 2) { Tools.multi.clear(); selLayers().forEach(l => Tools.multi.add(l.id)); }
      if (Tools.multi.has(id)) Tools.multi.delete(id); else Tools.multi.add(id);
      S.doc.selId = Tools.multi.has(id) ? id : ([...Tools.multi].pop() || null);
      UI.refreshAll(); if (Tools.multi.size > 1) toast(`${Tools.multi.size} selected. Tap Group in the bar to keep them together.`);
      return;
    }
    S.doc.selId = id; Tools.multi.clear(); Tools.multiMode = false;
    S.editMask = !!e.target.closest('.ly-mask');
    if (wasSel && !e.target.closest('canvas') && r._t && Date.now() - r._t < 350) { renameLayer(); return; }
    r._t = Date.now();
    UI.refreshAll();
  });
  if (!L) return;
  $('lyBlend').onchange = e => { pushHistory(); L.blend = e.target.value; markDirty(); UI.rerender(); };
  bindRange('lyOp', v => { pushHistory('op' + L.id); L.opacity = v / 100; markDirty(); }, '%');
  $('lyAdd').onclick = () => { pushHistory(); addLayer(rasterLayer('Layer ' + (S.doc.layers.length))); };
  $('lyText').onclick = () => { UI.closeSheet(); UI.setTool('text'); UI.openText(null, { x: S.doc.w / 2, y: S.doc.h / 2 }); };
  $('lyImg').onclick = () => { UI.pickImage('place'); };
  $('lyDup').onclick = () => duplicateLayer(L);
  $('lyDel').onclick = () => deleteLayer(L);
  $('lyUp').onclick = () => moveLayer(L, 1);
  $('lyDown').onclick = () => moveLayer(L, -1);
  $('lyMerge').onclick = () => mergeDown(L);
  $('lyFx').onclick = () => UI.openFx(L);
  $('lyProps').onclick = () => UI.openProps();
  $('lyClip').onclick = () => { if (!L.clip && layerIndex(L) === 0) { toast('Clipping needs a layer below'); return; } pushHistory(); L.clip = !L.clip; markDirty(); UI.rerender(); toast(L.clip ? 'Clipped to the layer below' : 'Released clipping mask'); };
  if ($('lyMaskAdd')) $('lyMaskAdd').onclick = () => {
    pushHistory();
    const m = newMask(L, !S.sel), x = m.getContext('2d');
    if (S.sel) { x.setTransform(maskMatrix(L, { w: m.width, h: m.height }).inverse()); x.drawImage(S.sel, 0, 0); setSelection(null, true); }
    L.mask = m; L.maskOn = true; S.editMask = true;
    UI.refreshAll(); toast('Mask added. Paint black to hide, white to reveal.', 2600);
  };
  if ($('lyMaskEdit')) $('lyMaskEdit').onclick = () => { S.editMask = !S.editMask; UI.refreshAll(); };
  $('lyLock').onclick = () => { pushHistory(); L.locked = !L.locked; UI.refreshAll(); };
  $('lyRename').onclick = renameLayer;
  if ($('lyRaster')) $('lyRaster').onclick = () => rasterize(L);
  $('lySelPx').onclick = () => { selectLayerPixels(L); toast('Selected the layer\'s pixels'); };
  if ($('lyCut')) $('lyCut').onclick = () => Cutout.run(L);
  if ($('lyCutP')) $('lyCutP').onclick = () => Cutout.panel(L);
  if (L.mask) {
    $('mkOn').onclick = () => { pushHistory(); L.maskOn = !L.maskOn; markDirty(); UI.rerender(); };
    $('mkInv').onclick = () => { const m = editMaskCanvas(L), x = m.getContext('2d'); const t = cloneCanvas(m); x.globalCompositeOperation = 'copy'; x.fillStyle = '#fff'; x.fillRect(0, 0, m.width, m.height); x.globalCompositeOperation = 'destination-out'; x.drawImage(t, 0, 0); markDirty(); UI.rerender(); };
    $('mkApply').onclick = () => { pushHistory(); if (L.type !== 'raster') rasterize(L, true); const c = cloneCanvas(L.canvas), x = c.getContext('2d'); x.globalCompositeOperation = 'destination-in'; x.drawImage(L.mask, (c.width - L.mask.width) / 2, (c.height - L.mask.height) / 2); L.canvas = c; L.mask = null; S.editMask = false; markDirty(); UI.refreshAll(); toast('Mask applied to pixels'); };
    $('mkDel').onclick = () => { pushHistory(); L.mask = null; S.editMask = false; markDirty(); UI.refreshAll(); };
  }
  $('lyFlat').onclick = flatten;
  $('lyMergeVis').onclick = mergeVisible;
}
function renameLayer() {
  const L = curLayer(); if (!L) return;
  UI.openSheet('Rename layer', b => {
    b.innerHTML = `<div class="row"><input type="text" id="rnName" value="${esc(L.name)}" style="flex:1"></div><div class="btns"><button class="btn pri" id="rnOk">Rename</button><button class="btn" id="rnBack">Back</button></div>`;
    const inp = $('rnName'); setTimeout(() => { inp.focus(); inp.select(); }, 250);
    const ok = () => { pushHistory(); L.name = inp.value.trim() || L.name; UI.openLayers(); UI.renderTop(); };
    $('rnOk').onclick = ok; inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
    $('rnBack').onclick = () => UI.openLayers();
  }, 'rename');
}

/* ---------- properties ---------- */
UI.openProps = () => {
  const L = curLayer(); if (!L) return;
  UI.openSheet('Properties — ' + L.name, renderProps, 'props');
};
function renderProps(b) {
  const L = curLayer(); if (!L) return;
  const s = layerSize(L);
  const k = 'p' + L.id;
  let h = `<div class="sec">Transform</div>
    <div class="row"><label>Position</label><input type="number" id="pX" value="${Math.round(L.x)}"><input type="number" id="pY" value="${Math.round(L.y)}"></div>
    <div class="row"><label>Size (px)</label><input type="number" id="pW" value="${Math.round(Math.abs(s.w * L.sx))}"><input type="number" id="pH" value="${Math.round(Math.abs(s.h * L.sy))}"></div>
    ${check('pLock', 'Keep proportions', true)}
    ${slider('pRot', 'Rotate', -180, 180, 1, Math.round(L.rot), '°')}
    <div class="btns"><button class="btn sm" id="pFH">Flip horizontal</button><button class="btn sm" id="pFV">Flip vertical</button><button class="btn sm" id="pFit">Fit canvas</button><button class="btn sm" id="pFill">Fill canvas</button></div>
    <div class="sec">Align to canvas</div><div class="btns">${['left', 'hcenter', 'right', 'top', 'vcenter', 'bottom'].map(a => `<button class="btn sm" data-al="${a}">${{ left: 'Left', hcenter: 'Center', right: 'Right', top: 'Top', vcenter: 'Middle', bottom: 'Bottom' }[a]}</button>`).join('')}</div>`;
  if (L.type === 'text') h += `<div class="sec">Text</div><div class="btns"><button class="btn pri" id="pText">Edit text & font</button></div>`;
  if (L.type === 'shape') {
    h += `<div class="sec">Shape</div>
      <div class="row"><label>Kind</label><select id="pKind">${['rect', 'round', 'ellipse', 'line', 'triangle', 'star', 'polygon', 'burst', 'heart', 'arrow', 'speech'].map(x => `<option ${x === L.kind ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      ${check('pFillOn', 'Fill', L.fillOn)}<div class="row"><label>Fill</label><button class="cbox" id="pFillBtn" style="background:${layerFillCss(L)};width:96px" aria-label="Fill color or gradient"></button><span class="hint" style="margin:0">${L.grad ? 'Gradient' : 'Solid'} · tap to change</span></div>
      ${colorRow('pStroke', 'Stroke color', L.stroke)}${slider('pSW', 'Stroke width', 0, 80, 1, L.strokeW, 'px')}
      ${L.kind === 'round' ? slider('pRad', 'Corner radius', 0, 500, 1, L.radius, 'px') : ''}
      ${['star', 'polygon', 'burst'].includes(L.kind) ? slider('pPts', 'Points', 3, 40, 1, L.points) : ''}
      ${L.kind === 'star' ? slider('pInner', 'Inner radius', 0.1, 0.95, 0.01, L.inner) : ''}`;
  }
  if (L.type === 'raster') h += `<p class="hint">Pixel layer, ${s.w} × ${s.h} px. Use Adjustments (the ◐ button) to color-correct it.</p>`;
  b.innerHTML = h;
  const upd = () => { markDirty(); };
  $('pX').onchange = e => { pushHistory(); L.x = +e.target.value; upd(); };
  $('pY').onchange = e => { pushHistory(); L.y = +e.target.value; upd(); };
  $('pW').onchange = e => { pushHistory(); const f = +e.target.value / (s.w * Math.abs(L.sx)); L.sx *= f; if ($('pLock').checked) { L.sy *= f; $('pH').value = Math.round(Math.abs(s.h * L.sy)); } upd(); };
  $('pH').onchange = e => { pushHistory(); const f = +e.target.value / (s.h * Math.abs(L.sy)); L.sy *= f; if ($('pLock').checked) { L.sx *= f; $('pW').value = Math.round(Math.abs(s.w * L.sx)); } upd(); };
  bindRange('pRot', v => { pushHistory(k + 'rot'); L.rot = v; upd(); }, '°');
  $('pFH').onclick = () => { pushHistory(); L.sx *= -1; upd(); };
  $('pFV').onclick = () => { pushHistory(); L.sy *= -1; upd(); };
  const fitTo = cover => { pushHistory(); const f = (cover ? Math.max : Math.min)(S.doc.w / s.w, S.doc.h / s.h); L.sx = Math.sign(L.sx) * f; L.sy = Math.sign(L.sy) * f; L.rot = 0; L.x = S.doc.w / 2; L.y = S.doc.h / 2; upd(); UI.rerender(); };
  $('pFit').onclick = () => fitTo(false); $('pFill').onclick = () => fitTo(true);
  b.querySelectorAll('[data-al]').forEach(btn => btn.onclick = () => {
    pushHistory();
    const cs = layerCorners(L), xs = cs.map(p => p.x), ys = cs.map(p => p.y);
    const minx = Math.min(...xs), maxx = Math.max(...xs), miny = Math.min(...ys), maxy = Math.max(...ys);
    const a = btn.dataset.al;
    if (a === 'left') L.x += -minx; if (a === 'right') L.x += S.doc.w - maxx; if (a === 'hcenter') L.x = S.doc.w / 2;
    if (a === 'top') L.y += -miny; if (a === 'bottom') L.y += S.doc.h - maxy; if (a === 'vcenter') L.y = S.doc.h / 2;
    upd(); UI.rerender();
  });
  if (L.type === 'text') $('pText').onclick = () => UI.openText(L);
  if (L.type === 'shape') {
    $('pKind').onchange = e => { pushHistory(); L.kind = e.target.value; upd(); UI.rerender(); };
    $('pFillOn').onchange = e => { pushHistory(); L.fillOn = e.target.checked; upd(); };
    $('pFillBtn').onclick = () => UI.pickLayerFill(L, () => { const b = $('pFillBtn'); if (b) { b.style.background = layerFillCss(L); b.nextElementSibling.textContent = (L.grad ? 'Gradient' : 'Solid') + ' · tap to change'; } });
    bindColor('pStroke', () => L.stroke, c => { pushHistory(k + 'st'); L.stroke = c; upd(); }, 'Stroke color');
    bindRange('pSW', v => { pushHistory(k + 'sw'); L.strokeW = v; upd(); }, 'px');
    if ($('pRad')) bindRange('pRad', v => { pushHistory(k + 'r'); L.radius = v; upd(); }, 'px');
    if ($('pPts')) bindRange('pPts', v => { pushHistory(k + 'pts'); L.points = v; upd(); });
    if ($('pInner')) bindRange('pInner', v => { pushHistory(k + 'in'); L.inner = v; upd(); });
  }
}

/* ---------- text editor ---------- */
UI.openText = (L, p) => {
  if (!L) {
    pushHistory();
    L = textLayer('YOUR TEXT', p ? p.x : S.doc.w / 2, p ? p.y : S.doc.h / 2);
    if (S.doc.w < 800) L.size = Math.round(S.doc.w / 8);
    addLayer(L);
  } else pushHistory();
  const k = 't' + L.id;
  UI.openSheet('Text', b => {
    b.innerHTML = `<textarea id="txT" rows="3" style="width:100%;font-size:18px;resize:vertical">${esc(L.text)}</textarea>
      <div class="row"><label>Font</label><button class="fontbtn" id="txF" style="font-family:'${esc(L.font)}',system-ui"><span>${esc(L.font)}</span><small style="font:13px Outfit,system-ui;color:var(--mute)">Browse ${FontLib.all.length} ▸</small></button></div>
      ${slider('txS', 'Size', 6, 800, 1, L.size, 'px')}
      <div class="row"><label>Style</label><select id="txW"><option value="300">Light</option><option value="400">Regular</option><option value="600">Semi-bold</option><option value="700">Bold</option><option value="900">Black</option></select>
      <button class="btn sm ${L.italic ? 'pri' : ''}" id="txI"><i>I</i></button><button class="btn sm ${L.caps ? 'pri' : ''}" id="txC">AA</button></div>
      <div class="row"><label>Align</label>${['left', 'center', 'right'].map(a => `<button class="btn sm ${L.align === a ? 'pri' : ''}" data-align="${a}">${a[0].toUpperCase() + a.slice(1)}</button>`).join('')}</div>
      <div class="row"><label>Fill</label><button class="cbox" id="txFill" style="background:${layerFillCss(L)};width:96px" aria-label="Text color or gradient"></button><span class="hint" style="margin:0">${L.grad ? 'Gradient' : 'Solid'} · tap to change</span></div>
      ${slider('txO', 'Outline', 0, 40, 1, L.outline, 'px')}${colorRow('txOC', 'Outline color', L.outlineColor)}
      ${slider('txLH', 'Line height', 0.6, 2.5, 0.01, L.lh)}${slider('txLS', 'Tracking', -20, 80, 1, L.ls, 'px')}
      <p class="hint">More effects (drop shadow, glow, stroke) in Layers → Layer style.</p>
      <div class="btns"><button class="btn pri" id="txDone">Done</button><button class="btn" id="txFx">Layer style</button><button class="btn dan" id="txDel">Delete text</button></div>`;
    const upd = () => { L.name = (L.text.split('\n')[0] || 'Text').slice(0, 24); markDirty(); };
    const ta = $('txT');
    if (L.text === 'YOUR TEXT') setTimeout(() => { ta.focus(); ta.select(); }, 260);
    ta.oninput = () => { pushHistory(k + 'txt'); L.text = ta.value; upd(); };
    $('txW').value = String(L.weight);
    const setFont = f => { pushHistory(k + 'f'); L.font = f; S.opt.text.font = f; const fb = $('txF'); if (fb) { fb.style.fontFamily = `'${f}',system-ui`; fb.firstElementChild.textContent = f; } FontLib.ensure(f); upd(); };
    $('txF').onclick = () => FontLib.open(L.font, setFont);
    bindRange('txS', v => { pushHistory(k + 's'); L.size = v; upd(); }, 'px');
    $('txW').onchange = e => { pushHistory(); L.weight = +e.target.value; loadFont(L); upd(); };
    $('txI').onclick = e => { pushHistory(); L.italic = !L.italic; e.currentTarget.classList.toggle('pri'); loadFont(L); upd(); };
    $('txC').onclick = e => { pushHistory(); L.caps = !L.caps; e.currentTarget.classList.toggle('pri'); upd(); };
    b.querySelectorAll('[data-align]').forEach(x => x.onclick = () => { pushHistory(); L.align = x.dataset.align; b.querySelectorAll('[data-align]').forEach(y => y.classList.toggle('pri', y === x)); upd(); });
    $('txFill').onclick = () => UI.pickLayerFill(L, () => { const b = $('txFill'); if (b) { b.style.background = layerFillCss(L); b.nextElementSibling.textContent = (L.grad ? 'Gradient' : 'Solid') + ' · tap to change'; } upd(); });
    bindRange('txO', v => { pushHistory(k + 'o'); L.outline = v; upd(); }, 'px');
    bindColor('txOC', () => L.outlineColor, c => { pushHistory(k + 'oc'); L.outlineColor = c; upd(); }, 'Outline color');
    bindRange('txLH', v => { pushHistory(k + 'lh'); L.lh = v; upd(); });
    bindRange('txLS', v => { pushHistory(k + 'ls'); L.ls = v; upd(); }, 'px');
    $('txDone').onclick = () => { UI.closeSheet(); UI.refreshAll(); };
    $('txFx').onclick = () => UI.openFx(L);
    $('txDel').onclick = () => { UI.closeSheet(); deleteLayer(L); };
  }, 'text');
};
function loadFont(L) {
  if (!document.fonts) return;
  document.fonts.load(fontStr(L, 0.25)).then(() => markDirty()).catch(() => { });
}

/* ---------- layer style (fx) ---------- */
UI.openFx = L => {
  L = L || curLayer(); if (!L) return;
  const k = 'fx' + L.id;
  ensureFx(L);
  UI.openSheet('Layer style — ' + L.name, b => {
    const f = L.fx;
    b.innerHTML = `<div class="sec">Drop shadow</div>${check('fxS', 'On', f.shadow.on)}${colorRow('fxSC', 'Color', f.shadow.color)}
      ${slider('fxSA', 'Opacity', 0, 100, 1, Math.round(f.shadow.alpha * 100), '%')}${slider('fxSD', 'Distance', 0, 200, 1, f.shadow.dist, 'px')}
      ${slider('fxSB', 'Size (blur)', 0, 200, 1, f.shadow.blur, 'px')}${slider('fxSAn', 'Angle', 0, 360, 1, f.shadow.angle, '°')}
      <div class="sec">Stroke (outline)</div>${check('fxT', 'On', f.stroke.on)}${colorRow('fxTC', 'Color', f.stroke.color)}${slider('fxTW', 'Size', 1, 60, 1, f.stroke.width, 'px')}
      <div class="sec">Layer blur</div>${check('fxB', 'On', f.blur.on)}${slider('fxBA', 'Amount', 0, 100, 0.5, f.blur.amount, 'px')}
      <div class="sec">Grain</div>${check('fxN', 'On', f.grain.on)}${slider('fxNA', 'Amount', 0, 100, 1, f.grain.amount, '%')}${slider('fxNS', 'Grain size', 1, 6, 0.5, f.grain.size)}
      <div class="sec">Outer glow</div>${check('fxG', 'On', f.glow.on)}${colorRow('fxGC', 'Color', f.glow.color)}
      ${slider('fxGA', 'Opacity', 0, 100, 1, Math.round(f.glow.alpha * 100), '%')}${slider('fxGB', 'Size', 1, 200, 1, f.glow.blur, 'px')}
      <div class="btns"><button class="btn pri" id="fxDone">Done</button><button class="btn" id="fxClear">Clear style</button></div>`;
    const u = () => markDirty();
    const ck = (id, o) => $(id).onchange = e => { pushHistory(); o.on = e.target.checked; u(); };
    ck('fxS', f.shadow); ck('fxT', f.stroke); ck('fxG', f.glow); ck('fxB', f.blur); ck('fxN', f.grain);
    const auto = (o, id) => { if (!o.on) { o.on = true; $(id).checked = true; } };
    bindColor('fxSC', () => f.shadow.color, c => { pushHistory(k + 'sc'); f.shadow.color = c; auto(f.shadow, 'fxS'); u(); }, 'Shadow color');
    bindRange('fxSA', v => { pushHistory(k + 'sa'); f.shadow.alpha = v / 100; auto(f.shadow, 'fxS'); u(); }, '%');
    bindRange('fxSD', v => { pushHistory(k + 'sd'); f.shadow.dist = v; auto(f.shadow, 'fxS'); u(); }, 'px');
    bindRange('fxSB', v => { pushHistory(k + 'sb'); f.shadow.blur = v; auto(f.shadow, 'fxS'); u(); }, 'px');
    bindRange('fxSAn', v => { pushHistory(k + 'san'); f.shadow.angle = v; auto(f.shadow, 'fxS'); u(); }, '°');
    bindColor('fxTC', () => f.stroke.color, c => { pushHistory(k + 'tc'); f.stroke.color = c; auto(f.stroke, 'fxT'); u(); }, 'Stroke color');
    bindRange('fxTW', v => { pushHistory(k + 'tw'); f.stroke.width = v; auto(f.stroke, 'fxT'); u(); }, 'px');
    bindRange('fxBA', v => { pushHistory(k + 'ba'); f.blur.amount = v; auto(f.blur, 'fxB'); u(); }, 'px');
    bindRange('fxNA', v => { pushHistory(k + 'na'); f.grain.amount = v; auto(f.grain, 'fxN'); u(); }, '%');
    bindRange('fxNS', v => { pushHistory(k + 'ns'); f.grain.size = v; auto(f.grain, 'fxN'); u(); });
    bindColor('fxGC', () => f.glow.color, c => { pushHistory(k + 'gc'); f.glow.color = c; auto(f.glow, 'fxG'); u(); }, 'Glow color');
    bindRange('fxGA', v => { pushHistory(k + 'ga'); f.glow.alpha = v / 100; auto(f.glow, 'fxG'); u(); }, '%');
    bindRange('fxGB', v => { pushHistory(k + 'gb'); f.glow.blur = v; auto(f.glow, 'fxG'); u(); }, 'px');
    $('fxDone').onclick = () => { UI.closeSheet(); UI.refreshAll(); };
    $('fxClear').onclick = () => { pushHistory(); f.shadow.on = f.stroke.on = f.glow.on = f.blur.on = f.grain.on = false; u(); UI.rerender(); };
  }, 'fx');
};

/* ---------- color picker (separate overlay) ---------- */
const SWATCHES = ['#000000', '#ffffff', '#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00c7be', '#007aff', '#5856d6', '#af52de', '#ff2d55', '#a2845e',
  '#1d1d1f', '#8e8e93', '#d4af37', '#c0392b', '#0b3d2e', '#14213d', '#fca311', '#e5e5e5', '#f72585', '#4cc9f0', '#7209b7', '#3a0ca3'];
let recentColors = [];
try { recentColors = JSON.parse(localStorage.getItem('lumen-recent') || '[]'); } catch (e) { }
function rgb2hsv(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, mx ? d / mx : 0, mx]; }
function hsv2rgb(h, s, v) { const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5) * 255, f(3) * 255, f(1) * 255]; }
const GRAD_PRESETS = [
  { type: 'linear', angle: 90, stops: [{ c: '#ff9548', p: 0 }, { c: '#ec4518', p: 1 }] },
  { type: 'linear', angle: 135, stops: [{ c: '#f6d365', p: 0 }, { c: '#fda085', p: 1 }] },
  { type: 'linear', angle: 90, stops: [{ c: '#12302b', p: 0 }, { c: '#117466', p: 0.55 }, { c: '#9ee0d2', p: 1 }] },
  { type: 'linear', angle: 0, stops: [{ c: '#0f2027', p: 0 }, { c: '#2c5364', p: 1 }] },
  { type: 'linear', angle: 45, stops: [{ c: '#ffcc00', p: 0 }, { c: '#ff5b1f', p: 0.5 }, { c: '#c2185b', p: 1 }] },
  { type: 'linear', angle: 90, stops: [{ c: '#7a5a12', p: 0 }, { c: '#f7e08b', p: 0.35 }, { c: '#b8862b', p: 0.65 }, { c: '#fff3b0', p: 1 }] },
  { type: 'radial', angle: 90, stops: [{ c: '#ffffff', p: 0 }, { c: '#cfe8e1', p: 1 }] },
  { type: 'linear', angle: 90, stops: [{ c: '#111111', p: 0 }, { c: '#555555', p: 1 }] },
  { type: 'linear', angle: 120, stops: [{ c: '#a1c4fd', p: 0 }, { c: '#c2e9fb', p: 1 }] },
  { type: 'linear', angle: 90, stops: [{ c: '#ff5b1f', p: 0 }, { c: 'rgba(255,91,31,0)', p: 1 }] }
];
/* color picker. gopt (optional) = { grad: current gradient or null, onGradient(g) } adds a Gradient tab */
function openColor(initial, onChange, title, gopt) {
  let ov = $('colorOv');
  if (!ov) { ov = document.createElement('div'); ov.id = 'colorOv'; document.body.appendChild(ov); }
  ov.className = 'ovl'; ov.hidden = false; ov.style.cssText = '';
  let mode = gopt && gopt.grad ? 'gradient' : 'solid';
  let G = gopt && gopt.grad ? cloneGrad(gopt.grad) : { type: 'linear', angle: 90, stops: [{ c: /^#/.test(initial) ? initial : '#ff5b1f', p: 0 }, { c: '#ffffff', p: 1 }] };
  let sel = 0, solid = initial;
  let H = 0, Sx = 0, V = 0;
  const loadHex = hx => { const q = hexToRgb(/^#[0-9a-f]{6}/i.test(hx) ? hx : '#000000'); [H, Sx, V] = rgb2hsv(q.r, q.g, q.b); };
  loadHex(mode === 'gradient' ? G.stops[0].c : initial);
  ov.innerHTML = `<div class="ovl-card" style="gap:0;overflow-y:auto">
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px"><b style="flex:1;font-size:18px">${esc(title || 'Color')}</b><div id="cpPrev" style="width:48px;height:32px;border-radius:10px;border:1px solid var(--line)"></div><button class="btn sm pri" id="cpOk">Done</button></div>
    ${gopt ? `<div class="chips" id="cpMode" style="margin-bottom:12px;align-self:flex-start"><button data-m="solid">Solid</button><button data-m="gradient">Gradient</button></div>` : ''}
    <div id="cpGrad" hidden>
      <div id="gBar" style="position:relative;height:38px;border-radius:12px;margin:4px 12px 14px;touch-action:none;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12);background-image:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%);background-size:12px 12px"><div id="gFill" style="position:absolute;inset:0;border-radius:12px"></div></div>
      <div class="row" style="margin:0 0 8px"><div class="chips" id="gType"><button data-t="linear">Linear</button><button data-t="radial">Radial</button></div><button class="btn sm" id="gRev">Reverse</button><button class="btn sm dan" id="gDel">Remove color</button></div>
      <div class="row" id="gAngRow" style="margin:0 0 8px"><label style="width:52px">Angle</label><input type="range" id="gAng" min="0" max="360" step="1"><output id="gAng_o"></output></div>
      <p class="hint" style="margin:0 0 8px">Tap the bar to add a color. Drag a dot to move it, tap a dot to change its color.</p>
      <div id="gPre" style="display:flex;gap:8px;overflow-x:auto;padding-bottom:10px;scrollbar-width:none"></div>
    </div>
    <canvas id="cpSV" width="400" height="200" style="width:100%;height:160px;border-radius:16px;touch-action:none;display:block;flex:none"></canvas>
    <canvas id="cpH" width="400" height="24" style="width:100%;height:28px;border-radius:999px;margin-top:10px;touch-action:none;display:block;flex:none"></canvas>
    <div class="row"><label style="width:40px">Hex</label><input type="text" id="cpHex" maxlength="7" style="flex:1"></div>
    <div class="btns" style="margin:0 0 10px"><button class="btn sm" id="cpPick">Pick from design</button>${window.EyeDropper ? '<button class="btn sm" id="cpScreen">Pick from screen</button>' : ''}<label class="btn sm" style="display:flex;align-items:center;gap:6px;cursor:pointer">System picker<input type="color" id="cpNative" style="width:28px;height:24px;padding:0;border:0;background:none"></label></div>
    <div id="cpSw" style="display:grid;grid-template-columns:repeat(12,1fr);gap:6px"></div>
    <div class="sec" style="margin-top:8px">Recent</div><div id="cpRec" style="display:grid;grid-template-columns:repeat(12,1fr);gap:6px;min-height:22px"></div></div>`;
  const svC = $('cpSV'), hC = $('cpH');
  const cur = () => { const [R, G2, B] = hsv2rgb(H, Sx, V); return rgbToHex(R, G2, B); };
  const sorted = () => G.stops.map((s, i) => ({ s, i })).sort((a, b) => a.s.p - b.s.p);
  const drawGrad = () => {
    if (mode !== 'gradient') return;
    $('gFill').style.background = `linear-gradient(90deg,${sorted().map(o => `${o.s.c} ${Math.round(o.s.p * 100)}%`).join(',')})`;
    const bar = $('gBar');
    bar.querySelectorAll('.gstop').forEach(n => n.remove());
    G.stops.forEach((st, i) => {
      const d = document.createElement('button');
      d.className = 'gstop'; d.setAttribute('aria-label', 'Color stop ' + (i + 1));
      d.style.cssText = `position:absolute;top:50%;left:${st.p * 100}%;width:${i === sel ? 30 : 24}px;height:${i === sel ? 30 : 24}px;transform:translate(-50%,-50%);border-radius:50%;background:${st.c};border:3px solid #fff;box-shadow:0 0 0 ${i === sel ? 2 : 1}px ${i === sel ? 'var(--acc)' : 'rgba(0,0,0,.35)'},0 2px 6px rgba(0,0,0,.25);padding:0;touch-action:none`;
      d.onpointerdown = e => {
        e.stopPropagation(); d.setPointerCapture(e.pointerId);
        sel = i; loadHex(G.stops[i].c); drawAll(true);
        const r = bar.getBoundingClientRect();
        d.onpointermove = ev => { G.stops[i].p = clamp((ev.clientX - r.left) / r.width, 0, 1); d.style.left = G.stops[i].p * 100 + '%'; $('gFill').style.background = `linear-gradient(90deg,${sorted().map(o => `${o.s.c} ${Math.round(o.s.p * 100)}%`).join(',')})`; send(); };
        d.onpointerup = d.onpointercancel = () => { d.onpointermove = null; drawGrad(); };
      };
      bar.appendChild(d);
    });
    $('gType').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === G.type));
    $('gAngRow').style.display = G.type === 'linear' ? '' : 'none';
    $('gAng').value = G.angle ?? 90; $('gAng_o').textContent = Math.round(G.angle ?? 90) + '°';
    $('gDel').style.display = G.stops.length > 2 ? '' : 'none';
  };
  // restyle the stop dots in place (rebuilding them would break a drag in progress)
  const restyleStops = () => $('gBar').querySelectorAll('.gstop').forEach((d, i) => {
    const on = i === sel; d.style.width = d.style.height = (on ? 30 : 24) + 'px';
    d.style.boxShadow = `0 0 0 ${on ? 2 : 1}px ${on ? 'var(--acc)' : 'rgba(0,0,0,.35)'},0 2px 6px rgba(0,0,0,.25)`;
    if (G.stops[i]) d.style.background = G.stops[i].c;
  });
  const drawAll = keepStops => {
    const x = svC.getContext('2d'), W = svC.width, Hh = svC.height;
    const [R, G2, B] = hsv2rgb(H, 1, 1);
    x.fillStyle = `rgb(${R},${G2},${B})`; x.fillRect(0, 0, W, Hh);
    let gr = x.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, W, Hh);
    gr = x.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, '#000'); x.fillStyle = gr; x.fillRect(0, 0, W, Hh);
    x.strokeStyle = V > 0.5 ? '#000' : '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(Sx * W, (1 - V) * Hh, 9, 0, 7); x.stroke();
    const y = hC.getContext('2d'); const hg = y.createLinearGradient(0, 0, hC.width, 0);
    for (let i = 0; i <= 6; i++) hg.addColorStop(i / 6, `hsl(${i * 60},100%,50%)`);
    y.fillStyle = hg; y.fillRect(0, 0, hC.width, hC.height);
    y.strokeStyle = '#fff'; y.lineWidth = 4; y.strokeRect(H / 360 * hC.width - 4, 1, 8, hC.height - 2);
    const c = cur();
    $('cpPrev').style.background = mode === 'gradient' ? gradCss(G) : c;
    if ($('cpNative') && document.activeElement !== $('cpNative')) $('cpNative').value = c;
    if (document.activeElement !== $('cpHex')) $('cpHex').value = c;
    $('cpGrad').hidden = mode !== 'gradient';
    if ($('cpMode')) $('cpMode').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
    if (keepStops && mode === 'gradient') { restyleStops(); $('gFill').style.background = `linear-gradient(90deg,${sorted().map(o => `${o.s.c} ${Math.round(o.s.p * 100)}%`).join(',')})`; }
    else drawGrad();
  };
  const send = () => { if (mode === 'gradient') gopt.onGradient(cloneGrad(G)); else onChange(solid); $('cpPrev').style.background = mode === 'gradient' ? gradCss(G) : solid; };
  // the square, hue bar, hex, swatches edit the solid color, or the selected gradient stop
  const emit = () => { const c = cur(); if (mode === 'gradient') { G.stops[sel].c = c; } else solid = c; drawAll(true); send(); };
  const drag = (el, fn) => {
    el.onpointerdown = e => { el.setPointerCapture(e.pointerId); fn(e); el.onpointermove = fn; };
    el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; };
  };
  drag(svC, e => { const r = svC.getBoundingClientRect(); Sx = clamp((e.clientX - r.left) / r.width, 0, 1); V = clamp(1 - (e.clientY - r.top) / r.height, 0, 1); emit(); });
  drag(hC, e => { const r = hC.getBoundingClientRect(); H = clamp((e.clientX - r.left) / r.width, 0, 1) * 359.9; emit(); });
  $('cpHex').oninput = e => { const v = e.target.value.trim(); if (/^#?[0-9a-f]{6}$/i.test(v)) { loadHex(v.startsWith('#') ? v : '#' + v); emit(); } };
  const setHex = hx => { loadHex(hx); emit(); };
  $('cpNative').oninput = e => setHex(e.target.value);
  if ($('cpScreen')) $('cpScreen').onclick = async () => { try { const r = await new window.EyeDropper().open(); setHex(r.sRGBHex); } catch (e) { } };
  $('cpSw').innerHTML = SWATCHES.map(c => `<button data-c="${c}" style="aspect-ratio:1;border-radius:50%;background:${c};box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)" aria-label="${c}"></button>`).join('');
  $('cpRec').innerHTML = recentColors.map(c => `<button data-c="${c}" style="aspect-ratio:1;border-radius:50%;background:${c};box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)" aria-label="${c}"></button>`).join('');
  ov.querySelectorAll('[data-c]').forEach(x => x.onclick = () => setHex(x.dataset.c));
  if (gopt) {
    $('cpMode').querySelectorAll('button').forEach(b => b.onclick = () => {
      if (b.dataset.m === mode) return;
      mode = b.dataset.m;
      if (mode === 'gradient') { sel = 0; if (!gopt.grad) G.stops[0].c = /^#[0-9a-f]{6}$/i.test(solid) ? solid : G.stops[0].c; loadHex(G.stops[0].c); }
      else loadHex(solid = G.stops[sel].c);
      drawAll(); send();
    });
    // add a stop where the bar is tapped, with the color already at that spot
    $('gBar').onpointerdown = e => {
      if (e.target.classList.contains('gstop')) return;
      const r = $('gBar').getBoundingClientRect(), p = clamp((e.clientX - r.left) / r.width, 0, 1);
      const so = sorted().map(o => o.s); let a = so[0], b2 = so[so.length - 1];
      for (let i = 0; i < so.length - 1; i++) if (p >= so[i].p && p <= so[i + 1].p) { a = so[i]; b2 = so[i + 1]; }
      const t = b2.p > a.p ? (p - a.p) / (b2.p - a.p) : 0, ca = hexToRgb(a.c), cb = hexToRgb(b2.c);
      G.stops.push({ c: rgbToHex(ca.r + (cb.r - ca.r) * t, ca.g + (cb.g - ca.g) * t, ca.b + (cb.b - ca.b) * t), p });
      sel = G.stops.length - 1; loadHex(G.stops[sel].c); drawAll(); send();
    };
    $('gType').querySelectorAll('button').forEach(b => b.onclick = () => { G.type = b.dataset.t; drawAll(); send(); });
    $('gAng').oninput = e => { G.angle = +e.target.value; $('gAng_o').textContent = G.angle + '°'; $('cpPrev').style.background = gradCss(G); send(); };
    $('gRev').onclick = () => { G.stops.forEach(s => s.p = 1 - s.p); drawAll(); send(); };
    $('gDel').onclick = () => { if (G.stops.length <= 2) return; G.stops.splice(sel, 1); sel = 0; loadHex(G.stops[0].c); drawAll(); send(); };
    $('gPre').innerHTML = GRAD_PRESETS.map((g, i) => `<button data-gp="${i}" aria-label="Gradient preset ${i + 1}" style="flex:none;width:52px;height:36px;border-radius:10px;background:${gradCss(g)};box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)"></button>`).join('');
    $('gPre').querySelectorAll('[data-gp]').forEach(b => b.onclick = () => { G = cloneGrad(GRAD_PRESETS[+b.dataset.gp]); sel = 0; loadHex(G.stops[0].c); drawAll(); send(); });
  }
  // on a phone, keep the layer in view above a shorter picker so the color change is visible as you pick
  let savedView = null;
  if (gopt && gopt.layer && S.doc) {
    ov.classList.add('peek');
    const card = ov.querySelector('.ovl-card'), vr = view.getBoundingClientRect(), cr = card.getBoundingClientRect(), phone = innerWidth < 900;
    const b = selBox([gopt.layer]);
    const availW = (phone ? vr.width : cr.left - vr.left) - 32, availH = (phone ? cr.top - vr.top : vr.height) - 24;
    if (availH > 80 && availW > 80) {
      savedView = { ...S.view };
      const z = Math.min(S.view.zoom, availW / Math.max(1, b.x1 - b.x0), availH / Math.max(1, b.y1 - b.y0));
      S.view.zoom = z; S.view.px = 16 + availW / 2 - b.cx * z; S.view.py = 12 + availH / 2 - b.cy * z; markDirty(true);
    }
  }
  const close = () => {
    if (savedView) { Object.assign(S.view, savedView); savedView = null; markDirty(true); }
    const c = cur(); recentColors = [c, ...recentColors.filter(x => x !== c)].slice(0, 12);
    try { localStorage.setItem('lumen-recent', JSON.stringify(recentColors)); } catch (e) { }
    ov.hidden = true;
  };
  $('cpOk').onclick = close;
  ov.onclick = e => { if (e.target === ov) close(); };
  $('cpPick').onclick = () => {
    close(); UI.closeSheet();
    const prev = S.tool; UI.setTool('eyedrop');
    toast('Tap the canvas to pick a color', 2000);
    const once = () => {
      setTimeout(() => { if (mode === 'gradient') { G.stops[sel].c = S.fg; gopt.onGradient(cloneGrad(G)); } else onChange(S.fg); UI.setTool(prev); }, 50);
      view.removeEventListener('pointerup', once);
    };
    view.addEventListener('pointerup', once);
  };
  drawAll();
}

/* ---------- menu ---------- */
UI.openMenu = () => {
  const L = curLayer();
  const groups = [
    ['File', [['new', 'New document…'], ['projects', 'My projects…'], ['openImg', 'Open image as document'], ['place', 'Place image as layer'], ['placeCut', 'Place image & remove background'], ['openProj', 'Open project file'], ['saveStore', 'Save to my projects'], ['saveProj', 'Export project file (.prelinify)'], ['export', 'Export PNG / JPG…']]],
    ['Edit', [['undo', 'Undo'], ['redo', 'Redo'], ['fillFg', 'Fill with foreground'], ['fillBg', 'Fill with background'], ['clear', 'Clear selected pixels'], ['transform', 'Free transform']]],
    ['Image', [['removeBg', 'Remove background…'], ['adjust', 'Adjustments & filters…'], ['imgSize', 'Image size…'], ['canvasSize', 'Canvas size…'], ['rotCW', 'Rotate canvas 90° CW'], ['rotCCW', 'Rotate canvas 90° CCW'], ['flipCH', 'Flip canvas horizontal'], ['flipCV', 'Flip canvas vertical'], ['cropSel', 'Crop to selection'], ['rename', 'Rename document']]],
    ['Layer', [['newLayer', 'New layer'], ['fillLayer', 'New solid color layer'], ['gradLayer', 'New gradient layer'], ['dup', 'Duplicate layer'], ['viaCopy', 'Layer via copy'], ['viaCut', 'Layer via cut'], ['raster', 'Rasterize layer'], ['style', 'Layer style…'], ['clipM', 'Create / release clipping mask'], ['mergeD', 'Merge down'], ['mergeV', 'Merge visible'], ['flat', 'Flatten image'], ['del', 'Delete layer']]],
    ['Select', [['all', 'All'], ['desel', 'Deselect'], ['inv', 'Inverse'], ['feather', 'Feather…'], ['selPx', 'Select layer pixels'], ['wand', 'Magic wand tool']]],
    ['View', [['fit', 'Fit on screen'], ['z100', 'Actual pixels (100%)'], ['theme', 'Switch light / dark mode']]],
    ['Help', [['install', 'Install app on this device'], ['prkey', 'Photoroom engine settings'], ['home', 'Home screen'], ['help', 'Shortcuts & Photoshop names'], ['about', 'About Prelinify']]]
  ];
  UI.openSheet('Menu', b => {
    b.innerHTML = groups.map(([g, items]) => `<div class="sec">${g}</div><div class="btns">${items.map(([id, l]) => `<button class="btn sm" data-m="${id}">${l}</button>`).join('')}</div>`).join('');
    b.querySelectorAll('[data-m]').forEach(x => x.onclick = () => menuAction(x.dataset.m));
  }, 'menu');
};
function menuAction(m) {
  const L = curLayer();
  const close = () => UI.closeSheet();
  switch (m) {
    case 'new': UI.openNew(); break;
    case 'projects': UI.openProjects(); break;
    case 'saveStore': close(); saveProjectToStore().then(() => toast('Saved to My projects')); break;
    case 'openImg': close(); UI.pickImage('open'); break;
    case 'place': close(); UI.pickImage('place'); break;
    case 'placeCut': close(); UI.pickImage('placecut'); break;
    case 'openProj': close(); $('fileProj').click(); break;
    case 'saveProj': UI.saveProject(); break;
    case 'export': UI.openExport(); break;
    case 'undo': undo(); break; case 'redo': redo(); break;
    case 'fillFg': close(); fillSelection(S.fg); break;
    case 'fillBg': close(); fillSelection(S.bg); break;
    case 'clear': close(); deleteSelection(); break;
    case 'transform': close(); UI.setTool('move'); break;
    case 'adjust': Adjust.openList(); break;
    case 'removeBg': Cutout.run(L); break;
    case 'imgSize': UI.openImageSize(); break;
    case 'canvasSize': UI.openCanvasSize(); break;
    case 'rotCW': close(); rotateCanvas(1); break;
    case 'rotCCW': close(); rotateCanvas(-1); break;
    case 'flipCH': close(); flipCanvas(true); break;
    case 'flipCV': close(); flipCanvas(false); break;
    case 'cropSel': close(); cropToSelection(); break;
    case 'rename': UI.openSheet('Rename document', b => { b.innerHTML = `<div class="row"><input type="text" id="dn" value="${esc(S.doc.name)}" style="flex:1"></div><div class="btns"><button class="btn pri" id="dnOk">Save</button></div>`; $('dnOk').onclick = () => { S.doc.name = $('dn').value.trim() || 'Untitled'; UI.renderTop(); close(); }; }, 'rn'); break;
    case 'newLayer': close(); pushHistory(); addLayer(rasterLayer('Layer ' + S.doc.layers.length)); break;
    case 'fillLayer': close(); pushHistory(); { const X = shapeLayer('rect', S.doc.w, S.doc.h, S.doc.w / 2, S.doc.h / 2); X.name = 'Color fill'; X.fillOn = true; X.strokeW = 0; addLayer(X); } break;
    case 'gradLayer': close(); pushHistory(); { const X = shapeLayer('rect', S.doc.w, S.doc.h, S.doc.w / 2, S.doc.h / 2); X.name = 'Gradient fill'; X.fillOn = true; X.grad = true; X.fill = S.fg; X.color2 = S.bg; X.strokeW = 0; addLayer(X); } break;
    case 'dup': close(); duplicateLayer(L); break;
    case 'viaCopy': close(); layerViaCopy(false); break;
    case 'viaCut': close(); layerViaCopy(true); break;
    case 'raster': close(); rasterize(L); break;
    case 'style': UI.openFx(L); break;
    case 'clipM': close(); if (layerIndex(L) > 0) { pushHistory(); L.clip = !L.clip; markDirty(); UI.refreshAll(); toast(L.clip ? 'Clipping mask created' : 'Clipping mask released'); } break;
    case 'mergeD': close(); mergeDown(L); break;
    case 'mergeV': close(); mergeVisible(); break;
    case 'flat': close(); flatten(); break;
    case 'del': close(); deleteLayer(L); break;
    case 'all': close(); selectAll(); break;
    case 'desel': close(); deselect(); break;
    case 'inv': close(); invertSel(); break;
    case 'feather': UI.openFeather(); break;
    case 'selPx': close(); selectLayerPixels(L); break;
    case 'wand': close(); S.opt.select.shape = 'wand'; UI.setTool('select'); break;
    case 'fit': close(); fitView(); break;
    case 'theme': UI.toggleTheme(); break;
    case 'z100': close(); zoomAt({ x: view.clientWidth / 2, y: view.clientHeight / 2 }, 1); break;
    case 'help': UI.openHelp(); break;
    case 'prkey': Cutout.keySheet(null); break;
    case 'install': UI.installApp(); break;
    case 'home': close(); UI.openHome(); break;
    case 'about': UI.openSheet('About', b => { b.innerHTML = `<p><b>Prelinify</b> · version ${APP_VERSION}</p><p>A layer-based design editor for flyers and social graphics. It runs in your browser, on your phone and your laptop.</p><p class="hint">Your work autosaves in this browser. Use File → Save project to keep a copy you can reopen anywhere.</p>`; }, 'about'); break;
  }
}
UI.openFeather = () => UI.openSheet('Feather selection', b => {
  b.innerHTML = slider('fr', 'Radius', 1, 200, 1, 12, 'px') + `<div class="btns"><button class="btn pri" id="frOk">Feather</button></div><p class="hint">Softens the edge of the selection so edits blend in.</p>`;
  bindRange('fr', () => { }, 'px');
  $('frOk').onclick = () => { featherSel(+$('fr').value); UI.closeSheet(); };
}, 'feather');

UI.openHelp = () => UI.openSheet('Shortcuts & Photoshop names', b => {
  const rows = [
    ['Move Tool', 'V', 'Same as Photoshop'], ['Marquee / Lasso / Magic wand', 'M / L', 'Select tool modes'], ['Crop', 'C', ''], ['Brush', 'B', '[ and ] change size'],
    ['Eraser', 'E', ''], ['Clone Stamp', 'S', 'Set source, then paint'], ['Dodge / Burn / Sponge', 'O', ''], ['Paint Bucket / Gradient', 'G', 'Press G twice to switch'],
    ['Type', 'T', ''], ['Shapes', 'U', ''], ['Eyedropper', 'I', ''], ['Hand', 'H', 'Two fingers also pan and zoom'],
    ['Undo / Redo', 'Ctrl+Z / Ctrl+Shift+Z', ''], ['Select all / Deselect', 'Ctrl+A / Ctrl+D', ''], ['Inverse selection', 'Ctrl+Shift+I', ''],
    ['Layer via copy', 'Ctrl+J', ''], ['Merge down / visible', 'Ctrl+E / Ctrl+Shift+E', ''], ['Invert colors', 'Ctrl+I', ''], ['Desaturate', 'Ctrl+Shift+U', ''],
    ['Swap colors / Default colors', 'X / D', ''], ['Save project', 'Ctrl+S', ''], ['Fit on screen', 'Ctrl+0', 'or tap the zoom % button'], ['Move around when zoomed', 'Scroll / Space + drag', 'Two-finger drag on phones'], ['Zoom', 'Ctrl + scroll / pinch', '+ and − buttons too']
  ];
  b.innerHTML = `<p class="hint">Tools use Photoshop's names and shortcuts, so what you learn here carries over.</p>` +
    rows.map(r => `<div style="display:flex;gap:8px;padding:8px 0;border-bottom:1px solid var(--line)"><div style="flex:1">${r[0]}<div class="hint" style="margin:0">${r[2]}</div></div><b style="font-size:12px">${r[1]}</b></div>`).join('') +
    `<div class="sec">Key ideas</div><p class="hint"><b>Layers</b> stack like sheets of glass. <b>Masks</b> hide parts of a layer without deleting (black hides, white shows). A <b>clipping mask</b> makes a layer show only inside the layer below, which is how you put a photo inside text or a shape. <b>Blend modes</b> change how a layer mixes with those below. Try Screen for light leaks and Multiply for shadows.</p>`;
}, 'help');

/* ---------- canvas transforms ---------- */
function rotateCanvas(dir) {
  pushHistory();
  const W = S.doc.w, H = S.doc.h;
  for (const L of allLayers()) {
    const { x, y } = L;
    if (dir > 0) { L.x = H - y; L.y = x; } else { L.x = y; L.y = W - x; }
    L.rot += dir * 90;
  }
  S.doc.w = H; S.doc.h = W; setSelection(null, true);
  fitView(); markDirty(); UI.refreshAll();
}
function flipCanvas(horiz) {
  pushHistory();
  const W = S.doc.w, H = S.doc.h;
  for (const L of allLayers()) {
    if (horiz) { L.x = W - L.x; L.sx *= -1; } else { L.y = H - L.y; L.sy *= -1; }
    L.rot = -L.rot;
  }
  setSelection(null, true); markDirty(); UI.refreshAll();
}
UI.openImageSize = () => UI.openSheet('Image size', b => {
  b.innerHTML = `<div class="row"><label>Width</label><input type="number" id="isW" value="${S.doc.w}"></div><div class="row"><label>Height</label><input type="number" id="isH" value="${S.doc.h}"></div>${check('isL', 'Keep proportions', true)}<p class="hint">Scales every layer. Text and shapes stay sharp.</p><div class="btns"><button class="btn pri" id="isOk">Resize</button></div>`;
  const r = S.doc.h / S.doc.w;
  $('isW').oninput = () => { if ($('isL').checked) $('isH').value = Math.round($('isW').value * r); };
  $('isH').oninput = () => { if ($('isL').checked) $('isW').value = Math.round($('isH').value / r); };
  $('isOk').onclick = () => {
    const nw = clamp(Math.round(+$('isW').value), 16, 8000), nh = clamp(Math.round(+$('isH').value), 16, 8000);
    pushHistory();
    const fx = nw / S.doc.w, fy = nh / S.doc.h;
    for (const L of allLayers()) {
      L.x *= fx; L.y *= fy;
      if (L.type === 'text') { L.size *= Math.min(fx, fy); L.outline *= Math.min(fx, fy); if (fx !== fy) { L.sx *= fx / Math.min(fx, fy); L.sy *= fy / Math.min(fx, fy); } }
      else { L.sx *= fx; L.sy *= fy; }
    }
    S.doc.w = nw; S.doc.h = nh; setSelection(null, true);
    UI.closeSheet(); fitView(); markDirty(); UI.refreshAll();
  };
}, 'imgsize');
UI.openCanvasSize = () => UI.openSheet('Canvas size', b => {
  b.innerHTML = `<div class="row"><label>Width</label><input type="number" id="csW" value="${S.doc.w}"></div><div class="row"><label>Height</label><input type="number" id="csH" value="${S.doc.h}"></div><p class="hint">Adds or trims space around the image, keeping it centered.</p><div class="btns"><button class="btn pri" id="csOk">Apply</button></div>`;
  $('csOk').onclick = () => {
    const nw = clamp(Math.round(+$('csW').value), 16, 8000), nh = clamp(Math.round(+$('csH').value), 16, 8000);
    pushHistory();
    const dx = (nw - S.doc.w) / 2, dy = (nh - S.doc.h) / 2;
    for (const L of allLayers()) { L.x += dx; L.y += dy; }
    S.doc.w = nw; S.doc.h = nh; setSelection(null, true);
    UI.closeSheet(); fitView(); markDirty(); UI.refreshAll();
  };
}, 'cvsize');

/* ---------- new document ---------- */
const PRESETS = [
  ['Instagram post', 1080, 1080], ['Instagram portrait', 1080, 1350], ['Story / WhatsApp status', 1080, 1920],
  ['Flyer A4 (screen)', 1240, 1754], ['Flyer A4 (print 300dpi)', 2480, 3508], ['Flyer A5 (print)', 1748, 2480],
  ['YouTube thumbnail', 1280, 720], ['Facebook cover', 1640, 624], ['X / Twitter post', 1600, 900],
  ['Business card', 1050, 600], ['Banner 3:1', 1500, 500], ['Logo square', 1000, 1000]
];
UI.openNew = (hasAutosave) => UI.openSheet('New document', b => {
  b.innerHTML = `${hasAutosave ? `<div class="btns"><button class="btn pri" id="nwCont" style="flex:1">Continue last project</button></div>` : ''}
    <div class="sec">Presets</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px">
    ${PRESETS.map((p, i) => { const r = p[1] / p[2], bw = r > 1 ? 40 : 40 * r, bh = r > 1 ? 40 / r : 40; return `<button class="btn" data-p="${i}" style="text-align:left;display:flex;gap:10px;align-items:center"><span style="width:44px;height:44px;display:grid;place-items:center;flex:none"><i style="display:block;width:${bw}px;height:${bh}px;border:2px solid var(--mute);border-radius:3px"></i></span><span><b style="display:block;font-size:13px">${p[0]}</b><small style="color:var(--mute)">${p[1]} × ${p[2]}</small></span></button>`; }).join('')}</div>
    <div class="sec">Custom</div><div class="row"><label>Size</label><input type="number" id="nwW" value="1080"><input type="number" id="nwH" value="1350"></div>
    <div class="row"><label>Background</label><select id="nwBg"><option value="#ffffff">White</option><option value="#000000">Black</option><option value="">Transparent</option><option value="fg">Foreground color</option></select></div>
    <div class="row"><label>Name</label><input type="text" id="nwN" value="Untitled flyer"></div>
    <div class="btns"><button class="btn pri" id="nwOk">Create</button><button class="btn" id="nwImg">Open a photo instead</button><button class="btn" id="nwProj">Open project</button></div>`;
  const make = (w, h) => {
    const bgv = $('nwBg').value, bg = bgv === 'fg' ? S.fg : bgv || null;
    if (w * h > 16e6) { toast('That size is too big for phones. Max about 4000 × 4000.'); return; }
    newDocument(w, h, bg, $('nwN').value.trim() || 'Untitled');
    UI.closeSheet();
  };
  b.querySelectorAll('[data-p]').forEach(x => x.onclick = () => { const p = PRESETS[+x.dataset.p]; $('nwN').value = p[0]; make(p[1], p[2]); });
  $('nwOk').onclick = () => make(clamp(+$('nwW').value, 16, 8000), clamp(+$('nwH').value, 16, 8000));
  $('nwImg').onclick = () => { UI.closeSheet(); UI.pickImage('open'); };
  $('nwProj').onclick = () => { UI.closeSheet(); $('fileProj').click(); };
  if ($('nwCont')) $('nwCont').onclick = async () => { try { await deserializeDoc(await idbGet('autosave')); UI.closeSheet(); toast('Welcome back'); } catch (e) { toast('Could not restore: ' + e.message); } };
}, 'new');

/* ---------- images ---------- */
let pickMode = 'place';
/* ---------- Add sheet (the orange + button) ---------- */
const ADD_SHAPES = [['rect', 'Square'], ['round', 'Rounded'], ['ellipse', 'Circle'], ['triangle', 'Triangle'], ['star', 'Star'], ['heart', 'Heart'], ['arrow', 'Arrow'], ['speech', 'Speech'], ['burst', 'Burst'], ['polygon', 'Hexagon'], ['line', 'Line']];
UI.openAdd = () => {
  UI.openSheet('Add', b => {
    const shp = k => { const c = mkCanvas(56, 56), L = { kind: k, w: 44, h: k === 'line' ? 10 : 44, fill: '#ff6a2b', fillOn: true, grad: false, stroke: '#ff6a2b', strokeW: k === 'line' ? 6 : 0, radius: 10, points: 5, inner: 0.45 }; const x = c.getContext('2d'); x.fillStyle = x.strokeStyle = '#ff6a2b'; x.lineWidth = 6; x.lineCap = 'round'; if (k === 'line') { x.beginPath(); x.moveTo(8, 28); x.lineTo(48, 28); x.stroke(); } else { x.beginPath(); shapePath(x, k, 6, 6, 44, 44, L); x.fill(); } return c.toDataURL(); };
    b.innerHTML = `<div class="addgrid">
        <button class="addbig pri" data-a="photo"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></svg><b>Photo</b><small>From your gallery or camera</small></button>
        <button class="addbig" data-a="photocut"><svg viewBox="0 0 24 24"><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="4"/></svg><b>Photo, no background</b><small>Adds it and removes the background</small></button>
        <button class="addbig" data-a="text"><svg viewBox="0 0 24 24"><path d="M5 6V4h14v2M12 4v16M9 20h6"/></svg><b>Text</b><small>Heading or any words</small></button>
      </div>
      <div class="sec">Shapes</div>
      <div class="shapegrid">${ADD_SHAPES.map(([k, l]) => `<button data-s="${k}"><img src="${shp(k)}" alt=""><span>${l}</span></button>`).join('')}</div>`;
    b.querySelectorAll('[data-a]').forEach(x => x.onclick = () => {
      const a = x.dataset.a; UI.closeSheet();
      if (a === 'photo') UI.pickImage('place'); else if (a === 'photocut') UI.pickImage('placecut');
      else { UI.setTool('move'); UI.openText(null); }
    });
    b.querySelectorAll('[data-s]').forEach(x => x.onclick = () => { UI.closeSheet(); addShapeCentered(x.dataset.s); });
  }, 'add');
};
function addShapeCentered(k) {
  if (!S.doc) return;
  pushHistory();
  const m = Math.min(S.doc.w, S.doc.h) * 0.4;
  const L = k === 'line' ? shapeLayer('line', m * 1.4, Math.max(8, S.opt.shape.strokeW || 8) + 4, S.doc.w / 2, S.doc.h / 2) : shapeLayer(k, m, k === 'speech' ? m * 0.8 : m, S.doc.w / 2, S.doc.h / 2);
  if (k === 'line') { L.strokeW = Math.max(8, S.opt.shape.strokeW || 8); L.stroke = S.fg; }
  L.fillOn = true;
  if (S.fgGrad) setLayerFill(L, S.fgGrad);
  addLayer(L); UI.setTool('move'); markDirty();
  toast('Tap the color dot (or Fill) to change its color', 2600);
}
UI.pickImage = mode => { pickMode = mode; $('fileImg').value = ''; $('fileImg').click(); };
$('fileImg').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const bmp = await fileToCanvas(f);
    if (pickMode === 'open' || pickMode === 'cutout' || !S.doc) {
      let w = bmp.width, h = bmp.height;
      newDocument(w, h, null, f.name.replace(/\.[^.]+$/, ''));
      const L = S.doc.layers[0]; L.canvas = bmp; L.name = 'Photo';
      S.history = []; UI.refreshAll(); markDirty();
      if (pickMode === 'cutout') Cutout.run(L);
    } else {
      placeCanvas(bmp, f.name.replace(/\.[^.]+$/, ''));
      if (pickMode === 'placecut') Cutout.run(curLayer());
    }
  } catch (err) { toast('Could not open that image'); }
};
async function fileToCanvas(f) {
  const url = URL.createObjectURL(f);
  try {
    const img = await loadImg(url);
    let w = img.naturalWidth, h = img.naturalHeight;
    const MAX = 4096;
    const k = Math.min(1, MAX / Math.max(w, h));
    w = Math.round(w * k); h = Math.round(h * k);
    const c = mkCanvas(w, h); c.getContext('2d').drawImage(img, 0, 0, w, h);
    return c;
  } finally { URL.revokeObjectURL(url); }
}
function placeCanvas(c, name) {
  pushHistory();
  const L = baseLayer('raster', name || 'Image');
  L.canvas = c;
  const f = Math.min(1, (S.doc.w * 0.9) / c.width, (S.doc.h * 0.9) / c.height);
  L.sx = L.sy = f;
  addLayer(L);
  UI.setTool('move');
}
// drag & drop (laptop)
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', async e => {
  e.preventDefault();
  const f = e.dataTransfer.files[0]; if (!f) return;
  if (/\.(prelinify|lumen|json)$/i.test(f.name)) { try { await deserializeDoc(await f.text()); } catch (err) { toast(err.message); } return; }
  if (!f.type.startsWith('image/')) return;
  const c = await fileToCanvas(f);
  if (!S.doc) { newDocument(c.width, c.height, null, f.name); S.doc.layers[0].canvas = c; markDirty(); } else placeCanvas(c, f.name.replace(/\.[^.]+$/, ''));
});
// paste image
document.addEventListener('paste', async e => {
  const it = [...(e.clipboardData || {}).items || []].find(i => i.type.startsWith('image/'));
  if (!it || !S.doc) return;
  const c = await fileToCanvas(it.getAsFile()); placeCanvas(c, 'Pasted image');
});
$('fileProj').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { await deserializeDoc(await f.text()); toast('Project opened'); } catch (err) { toast('Not a valid project file'); }
};

/* ---------- saving files ---------- */
let dlCap = undefined;
async function getDownloads() {
  if (dlCap !== undefined) return dlCap;
  try { dlCap = window.claude && window.claude.use ? await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(() => r(null), 4000))]) : null; } catch (e) { dlCap = null; }
  return dlCap;
}
async function saveBlob(blob, filename) {
  const dl = await getDownloads();
  if (dl) {
    try { await dl.save({ filename, data: blob }); toast('Saved ' + filename); return true; }
    catch (e) { toast('Save was cancelled'); return false; }
  }
  const inFrame = window.self !== window.top;
  if (!inFrame) {
    // installed app or normal tab: share sheet on phones, else download
    try {
      const file = new File([blob], filename, { type: blob.type });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent) && !blob.type.includes('json')) {
        await navigator.share({ files: [file], title: filename }); return true;
      }
    } catch (e) { if (e.name === 'AbortError') return false; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Downloaded ' + filename); return true;
  }
  return false;
}
UI.saveProject = async () => {
  const json = await serializeDoc();
  const ok = await saveBlob(new Blob([json], { type: 'application/json' }), (S.doc.name || 'design').replace(/[^\w\- ]+/g, '') + '.prelinify');
  if (!ok) toast('Saving files is not available here. Your work still autosaves in this browser.', 3200);
};

/* ---------- pages ---------- */
UI.renderPageBar = () => {
  let bar = $('pageBar');
  if (!bar) {
    bar = document.createElement('div'); bar.id = 'pageBar'; $('stage').appendChild(bar);
    bar.innerHTML = `<button id="pgPrev" aria-label="Previous page"><svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg></button><button id="pgLbl" aria-label="All pages"></button><button id="pgNext" aria-label="Next page"><svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button><button id="pgAdd" aria-label="Add a page"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>`;
    $('pgPrev').onclick = () => gotoPage(S.doc.page - 1);
    $('pgNext').onclick = () => gotoPage(S.doc.page + 1);
    $('pgLbl').onclick = () => sheetKind === 'pages' ? UI.closeSheet() : UI.openPages();
    $('pgAdd').onclick = () => addPage(false);
  }
  if (!S.doc) return;
  const n = pageCount(), i = S.doc.page;
  $('pgLbl').innerHTML = `<svg viewBox="0 0 24 24"><rect x="4" y="3" width="12" height="15" rx="2"/><path d="M8 21h10a2 2 0 0 0 2-2V7"/></svg>${n > 1 ? `Page ${i + 1} / ${n}` : 'Page 1'}`;
  $('pgPrev').hidden = $('pgNext').hidden = n < 2;
  $('pgPrev').disabled = i === 0; $('pgNext').disabled = i === n - 1;
};
function pageThumb(i, max = 360) {
  const k = Math.min(1, max / Math.max(S.doc.w, S.doc.h));
  return withPage(i, () => renderExport(k, null));
}
UI.openPages = () => UI.openSheet('Pages', b => {
  const n = pageCount();
  b.innerHTML = `<div class="btns" style="margin-bottom:10px"><button class="btn pri" id="pgNew">+ Add blank page</button><button class="btn" id="pgDup">Duplicate this page</button></div>
    <div class="pgGrid">${Array.from({ length: n }, (_, i) => `<div class="pgCard ${i === S.doc.page ? 'on' : ''}"><button class="pgTh" data-go="${i}" aria-label="Go to page ${i + 1}" style="aspect-ratio:${S.doc.w}/${S.doc.h}"></button>
      <div class="pgRow"><b>${i + 1}</b><button data-mv="${i}:-1" ${i === 0 ? 'disabled' : ''} aria-label="Move page earlier"><svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg></button><button data-mv="${i}:1" ${i === n - 1 ? 'disabled' : ''} aria-label="Move page later"><svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button><button data-del="${i}" ${n < 2 ? 'disabled' : ''} aria-label="Delete page ${i + 1}"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg></button></div></div>`).join('')}</div>`;
  // thumbnails after the sheet shows
  setTimeout(() => b.querySelectorAll('[data-go]').forEach(t => { const c = pageThumb(+t.dataset.go); c.className = 'pgImg'; t.appendChild(c); }), 0);
  $('pgNew').onclick = () => addPage(false); $('pgDup').onclick = () => addPage(true);
  b.querySelectorAll('[data-go]').forEach(t => t.onclick = () => { gotoPage(+t.dataset.go); UI.closeSheet(); });
  b.querySelectorAll('[data-mv]').forEach(t => t.onclick = () => { const [i, d] = t.dataset.mv.split(':').map(Number); movePage(i, d); });
  b.querySelectorAll('[data-del]').forEach(t => t.onclick = () => { const i = +t.dataset.del; UI.confirm(`Delete page ${i + 1}? You can undo this.`, 'Delete', () => deletePage(i)); });
}, 'pages');
/* small PDF writer: one JPEG per page */
function makePdf(jpegs, wPt, hPt) {
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const add = x => { const u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; };
  const obj = (n, body) => { offs[n] = len; add(`${n} 0 obj\n`); body(); add('\nendobj\n'); };
  add('%PDF-1.4\n%\xE2\xE3\n');
  const N = jpegs.length, kids = jpegs.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => add(`<< /Type /Pages /Kids [${kids}] /Count ${N} >>`));
  jpegs.forEach((j, i) => {
    const p = 3 + i * 3, im = p + 1, ct = p + 2, cs = `q ${wPt} 0 0 ${hPt} 0 0 cm /Im0 Do Q`;
    obj(p, () => add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${ct} 0 R >>`));
    obj(im, () => { add(`<< /Type /XObject /Subtype /Image /Width ${j.w} /Height ${j.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.bytes.length} >>\nstream\n`); add(j.bytes); add('\nendstream'); });
    obj(ct, () => add(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
  });
  const total = 3 + N * 3, xref = len;
  add(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let n = 1; n < total; n++) add(String(offs[n]).padStart(10, '0') + ' 00000 n \n');
  add(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

/* ---------- export ---------- */
UI.openExport = () => UI.openSheet('Export', b => {
  const st = UI.exp || (UI.exp = { fmt: 'png', q: 0.92, scale: 1 });
  const np = pageCount();
  b.innerHTML = `${np > 1 ? `<div class="row"><label>Pages</label><select id="exP"><option value="cur">This page (${S.doc.page + 1})</option><option value="all">All ${np} pages</option></select></div>` : ''}<div class="row"><label>Format</label><select id="exF"><option value="png">PNG (best quality, transparency)</option><option value="jpeg">JPG (smaller file)</option><option value="webp">WebP</option><option value="pdf">PDF (all pages in one file)</option></select></div>
    ${slider('exQ', 'Quality', 10, 100, 1, Math.round(st.q * 100), '%')}
    <div class="row"><label>Scale</label><select id="exS"><option value="0.5">0.5×</option><option value="1">1×</option><option value="2">2×</option><option value="3">3×</option></select></div>
    <div class="row"><label>File name</label><input type="text" id="exN" value="${esc(S.doc.name)}"></div>
    <p class="hint" id="exInfo"></p>
    <div class="btns"><button class="btn pri" id="exGo">Save image</button><button class="btn" id="exSave">Save project</button></div>
    <div id="exPrev"></div>`;
  $('exF').value = st.fmt; $('exS').value = String(st.scale);
  if ($('exP')) $('exP').value = st.pages || 'cur';
  const info = () => {
    st.fmt = $('exF').value; st.scale = +$('exS').value; if ($('exP')) st.pages = $('exP').value;
    const all = st.fmt === 'pdf' || st.pages === 'all';
    $('exInfo').textContent = `${Math.round(S.doc.w * st.scale)} × ${Math.round(S.doc.h * st.scale)} px` + (np > 1 ? (st.fmt === 'pdf' ? ` · PDF with ${$('exP') && st.pages === 'cur' ? 1 : np} page${$('exP') && st.pages === 'cur' ? '' : 's'}` : all ? ` · ${np} files` : '') : '');
    $('exQ').closest('.row').style.display = st.fmt === 'png' ? 'none' : '';
    $('exGo').textContent = st.fmt === 'pdf' ? 'Save PDF' : all && np > 1 ? `Save ${np} images` : 'Save image';
  };
  if ($('exP')) $('exP').onchange = info;
  $('exF').onchange = info; $('exS').onchange = info; info();
  bindRange('exQ', v => st.q = v / 100, '%');
  $('exSave').onclick = () => UI.saveProject();
  $('exGo').onclick = async () => {
    const label = $('exGo').textContent;
    $('exGo').textContent = 'Rendering…';
    await new Promise(r => setTimeout(r, 30));
    const base = ($('exN').value.trim() || 'design').replace(/[^\w\- ]+/g, '');
    const idx = np > 1 && (st.pages === 'all' || (st.fmt === 'pdf' && st.pages !== 'cur')) ? [...Array(np).keys()] : [S.doc.page];
    if (st.fmt === 'pdf') {
      const jp = [];
      for (const i of idx) { const c = withPage(i, () => renderExport(st.scale, '#ffffff')); const bl = await new Promise(r => c.toBlob(r, 'image/jpeg', Math.max(0.6, st.q))); jp.push({ w: c.width, h: c.height, bytes: new Uint8Array(await bl.arrayBuffer()) }); }
      const pdf = makePdf(jp, Math.round(S.doc.w * 0.75 * 100) / 100, Math.round(S.doc.h * 0.75 * 100) / 100);
      $('exGo').textContent = label;
      const ok = await saveBlob(pdf, base + '.pdf');
      $('exPrev').innerHTML = `<p class="hint">${ok ? 'Saved' : 'Made'} a ${idx.length}-page PDF (${Math.round(pdf.size / 1024)} KB).</p>`;
      return;
    }
    if (idx.length > 1) {
      let ok = 0;
      for (const i of idx) {
        const c = withPage(i, () => renderExport(st.scale, st.fmt === 'jpeg' ? '#ffffff' : null));
        const bl = await new Promise(r => c.toBlob(r, 'image/' + st.fmt, st.q));
        if (await saveBlob(bl, `${base} - page ${i + 1}.${st.fmt === 'jpeg' ? 'jpg' : st.fmt}`)) ok++;
        await new Promise(r => setTimeout(r, 350));
      }
      $('exGo').textContent = label;
      $('exPrev').innerHTML = `<p class="hint">Saved ${ok} of ${idx.length} pages. If your phone only kept one, choose PDF to get every page in one file.</p>`;
      return;
    }
    const flat = st.fmt === 'jpeg' ? '#ffffff' : null;
    const out = renderExport(st.scale, flat);
    const type = 'image/' + st.fmt;
    const blob = await new Promise(r => out.toBlob(r, type, st.q));
    const name = ($('exN').value.trim() || 'design').replace(/[^\w\- ]+/g, '') + '.' + (st.fmt === 'jpeg' ? 'jpg' : st.fmt);
    $('exGo').textContent = label;
    const ok = await saveBlob(blob, name);
    const url = URL.createObjectURL(blob);
    $('exPrev').innerHTML = `<p class="hint">${ok ? 'Saved. ' : ''}You can also press and hold the image below to save or share it.</p><img src="${url}" alt="Exported design" style="width:100%;border-radius:10px;background:repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/16px 16px;user-select:auto;-webkit-user-select:auto;-webkit-touch-callout:default">`;
  };
}, 'export');

/* ---------- adjustments & filters ---------- */
let filterOK = null;
function canFilter() {
  if (filterOK !== null) return filterOK;
  try {
    const c = mkCanvas(20, 20), x = c.getContext('2d');
    x.filter = 'blur(3px)'; x.fillStyle = '#000'; x.fillRect(8, 8, 4, 4);
    filterOK = x.getImageData(4, 10, 1, 1).data[3] > 0;
  } catch (e) { filterOK = false; }
  return filterOK;
}
function blurCanvas(src, r) {
  const W = src.width, H = src.height, out = mkCanvas(W, H), x = out.getContext('2d');
  if (r <= 0) { x.drawImage(src, 0, 0); return out; }
  if (canFilter()) {
    // extend the edge pixels outward first (like Photoshop) so a photo's edges don't fade to transparent
    const pd = Math.min(Math.ceil(r * 2.5), Math.max(W, H)), pc = mkCanvas(W + pd * 2, H + pd * 2), px = pc.getContext('2d');
    px.drawImage(src, pd, pd);
    px.drawImage(src, 0, 0, W, 1, pd, 0, W, pd); px.drawImage(src, 0, H - 1, W, 1, pd, H + pd, W, pd);
    px.drawImage(src, 0, 0, 1, H, 0, pd, pd, H); px.drawImage(src, W - 1, 0, 1, H, W + pd, pd, pd, H);
    px.drawImage(src, 0, 0, 1, 1, 0, 0, pd, pd); px.drawImage(src, W - 1, 0, 1, 1, W + pd, 0, pd, pd);
    px.drawImage(src, 0, H - 1, 1, 1, 0, H + pd, pd, pd); px.drawImage(src, W - 1, H - 1, 1, 1, W + pd, H + pd, pd, pd);
    x.filter = `blur(${r}px)`; x.drawImage(pc, -pd, -pd); x.filter = 'none'; return out;
  }
  // fallback: 3x box blur on a downscaled copy
  const k = Math.max(1, r / 4), sw = Math.max(1, Math.round(W / k)), sh = Math.max(1, Math.round(H / k));
  const s = mkCanvas(sw, sh), sx = s.getContext('2d'); sx.drawImage(src, 0, 0, sw, sh);
  const id = sx.getImageData(0, 0, sw, sh); boxBlur(id.data, sw, sh, Math.max(1, Math.round(r / k / 2))); sx.putImageData(id, 0, 0);
  x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, W, H);
  return out;
}
/* average of n transformed copies (motion / spin / zoom blur) */
function accumulate(src, n, xf) {
  const o = mkCanvas(src.width, src.height), x = o.getContext('2d');
  x.imageSmoothingQuality = 'high';
  for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : i / (n - 1) - 0.5; x.save(); x.globalAlpha = 1 / (i + 1); xf(x, t); x.drawImage(src, 0, 0); x.restore(); }
  return o;
}
/* blurred image with the sharp original shown through a mask (tilt-shift, iris) */
function sharpOver(blurred, src, mask) {
  const s2 = cloneCanvas(src), x = s2.getContext('2d'); x.globalCompositeOperation = 'destination-in'; x.drawImage(mask, 0, 0);
  const o = cloneCanvas(blurred); o.getContext('2d').drawImage(s2, 0, 0); return o;
}
function boxBlurCanvas(src, r) {
  const W = src.width, H = src.height, k = Math.max(1, r / 6), sw = Math.max(1, Math.round(W / k)), sh = Math.max(1, Math.round(H / k));
  const s = mkCanvas(sw, sh), sx = s.getContext('2d'); sx.drawImage(src, 0, 0, sw, sh);
  const id = sx.getImageData(0, 0, sw, sh); boxBlur(id.data, sw, sh, Math.max(1, Math.round(r / k)), 1); sx.putImageData(id, 0, 0);
  const o = mkCanvas(W, H), x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, W, H); return o;
}
let _gSpare = null;
function gaussRand() { if (_gSpare !== null) { const v = _gSpare; _gSpare = null; return v; } let u = 0, v = 0; while (!u) u = Math.random(); v = Math.random(); const m = Math.sqrt(-2 * Math.log(u)); _gSpare = m * Math.sin(2 * Math.PI * v); return m * Math.cos(2 * Math.PI * v); }
/* film grain: gaussian grain at a chosen size, strongest in the midtones like real film */
function filmGrain(src, p) {
  const W = src.width, H = src.height, gs = Math.max(1, p.s), nw = Math.ceil(W / gs), nh = Math.ceil(H / gs);
  const nc = mkCanvas(nw, nh), nx = nc.getContext('2d'), nd = nx.createImageData(nw, nh);
  for (let i = 0; i < nd.data.length; i += 4) { const g = gaussRand() * 42; nd.data[i] = 128 + (p.col ? gaussRand() * 42 : g); nd.data[i + 1] = 128 + g; nd.data[i + 2] = 128 + (p.col ? gaussRand() * 42 : g); nd.data[i + 3] = 255; }
  nx.putImageData(nd, 0, 0);
  let up = mkCanvas(W, H); const ux = up.getContext('2d'); ux.imageSmoothingEnabled = p.soft > 0; ux.imageSmoothingQuality = 'high'; ux.drawImage(nc, 0, 0, W, H);
  if (p.soft > 0 && gs > 1) up = blurCanvas(up, gs * p.soft / 160);
  const n = up.getContext('2d').getImageData(0, 0, W, H).data, s = src.getContext('2d').getImageData(0, 0, W, H), d = s.data, k = p.a / 100 * 1.3;
  for (let i = 0; i < d.length; i += 4) {
    const L = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255, w = (0.35 + 0.65 * (1 - (2 * L - 1) ** 2)) * k;
    d[i] += (n[i] - 128) * w; d[i + 1] += (n[i + 1] - 128) * w; d[i + 2] += (n[i + 2] - 128) * w;
  }
  const o = mkCanvas(W, H); o.getContext('2d').putImageData(s, 0, 0); return o;
}
function boxBlur(d, w, h, r, passes = 3) {
  const t = new Float32Array(d.length);
  for (let pass = 0; pass < passes; pass++) {
    for (let y = 0; y < h; y++) for (let c = 0; c < 4; c++) { let acc = 0; for (let x = -r; x <= r; x++) acc += d[(y * w + clamp(x, 0, w - 1)) * 4 + c]; for (let x = 0; x < w; x++) { t[(y * w + x) * 4 + c] = acc / (2 * r + 1); acc += d[(y * w + clamp(x + r + 1, 0, w - 1)) * 4 + c] - d[(y * w + clamp(x - r, 0, w - 1)) * 4 + c]; } }
    for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) { let acc = 0; for (let y = -r; y <= r; y++) acc += t[(clamp(y, 0, h - 1) * w + x) * 4 + c]; for (let y = 0; y < h; y++) { d[(y * w + x) * 4 + c] = acc / (2 * r + 1); acc += t[(clamp(y + r + 1, 0, h - 1) * w + x) * 4 + c] - t[(clamp(y - r, 0, h - 1) * w + x) * 4 + c]; } }
  }
}
function lum(r, g, b) { return 0.299 * r + 0.587 * g + 0.114 * b; }
function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; }
function hsl2rgb(h, s, l) { if (!s) return [l * 255, l * 255, l * 255]; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255]; }
const lutOp = fn => (d, o, p) => { const lut = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) lut[i] = fn(i, p); for (let i = 0; i < d.length; i += 4) { o[i] = lut[d[i]]; o[i + 1] = lut[d[i + 1]]; o[i + 2] = lut[d[i + 2]]; o[i + 3] = d[i + 3]; } };

const ADJ = {
  brightness: { name: 'Brightness / Contrast', group: 'Adjust', params: [['b', 'Brightness', -150, 150, 1, 0], ['c', 'Contrast', -100, 100, 1, 0]],
    px: lutOp((v, p) => { const c = p.c * 2.55, f = (259 * (c + 255)) / (255 * (259 - c)); return f * (v + p.b - 128) + 128; }) },
  levels: { name: 'Levels', group: 'Adjust', params: [['lo', 'Shadows (input)', 0, 253, 1, 0], ['hi', 'Highlights (input)', 2, 255, 1, 255], ['g', 'Midtones (gamma)', 0.1, 3, 0.01, 1], ['olo', 'Output black', 0, 255, 1, 0], ['ohi', 'Output white', 0, 255, 1, 255]],
    px: lutOp((v, p) => { const t = clamp((v - p.lo) / Math.max(1, p.hi - p.lo), 0, 1); return p.olo + Math.pow(t, 1 / p.g) * (p.ohi - p.olo); }) },
  curves: { name: 'Curves', group: 'Adjust', params: [['s', 'Shadows', -80, 80, 1, 0], ['m', 'Midtones', -80, 80, 1, 0], ['h', 'Highlights', -80, 80, 1, 0], ['sc', 'S-curve (contrast)', 0, 100, 1, 0]],
    px: lutOp((v, p) => { const t = v / 255; const w = (c, x) => Math.exp(-((x - c) ** 2) / 0.045); let r = v + p.s * w(0.2, t) + p.m * w(0.5, t) + p.h * w(0.8, t); const sc = p.sc / 100; const sv = 255 / (1 + Math.exp(-(t - 0.5) * 10)); return r * (1 - sc) + (sv + (r - v)) * sc; }) },
  exposure: { name: 'Exposure', group: 'Adjust', params: [['e', 'Exposure', -3, 3, 0.01, 0], ['o', 'Offset', -0.3, 0.3, 0.01, 0], ['g', 'Gamma', 0.2, 3, 0.01, 1]],
    px: lutOp((v, p) => 255 * Math.pow(clamp((v / 255) * Math.pow(2, p.e) + p.o, 0, 1), 1 / p.g)) },
  hsl: { name: 'Hue / Saturation', group: 'Adjust', params: [['h', 'Hue', -180, 180, 1, 0], ['s', 'Saturation', -100, 100, 1, 0], ['l', 'Lightness', -100, 100, 1, 0]],
    px: (d, o, p) => { for (let i = 0; i < d.length; i += 4) { let [h, s, l] = rgb2hsl(d[i], d[i + 1], d[i + 2]); h = (h + p.h / 360 + 1) % 1; s = clamp(p.s > 0 ? s + (1 - s) * p.s / 100 * s : s * (1 + p.s / 100), 0, 1); l = p.l > 0 ? l + (1 - l) * p.l / 100 : l * (1 + p.l / 100); const [r, g, b] = hsl2rgb(h, s, l); o[i] = r; o[i + 1] = g; o[i + 2] = b; o[i + 3] = d[i + 3]; } } },
  vibrance: { name: 'Vibrance', group: 'Adjust', params: [['v', 'Vibrance', -100, 100, 1, 0], ['s', 'Saturation', -100, 100, 1, 0]],
    px: (d, o, p) => { for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), avg = (r + g + b) / 3; const amt = (Math.abs(mx - avg) * 2 / 255) * (-p.v / 100) * 3 ; const k = 1 + p.s / 100 + (p.v > 0 ? (1 - Math.abs(mx - avg) / 128) * p.v / 100 : p.v / 100); const L = lum(r, g, b); o[i] = L + (r - L) * k; o[i + 1] = L + (g - L) * k; o[i + 2] = L + (b - L) * k; o[i + 3] = d[i + 3]; } } },
  temp: { name: 'Temperature / Tint', group: 'Adjust', params: [['t', 'Temperature', -100, 100, 1, 0], ['n', 'Tint', -100, 100, 1, 0]],
    px: (d, o, p) => { const t = p.t * 0.6, n = p.n * 0.5; for (let i = 0; i < d.length; i += 4) { o[i] = d[i] + t + n * 0.5; o[i + 1] = d[i + 1] - n; o[i + 2] = d[i + 2] - t + n * 0.5; o[i + 3] = d[i + 3]; } } },
  balance: { name: 'Color Balance', group: 'Adjust', params: [['cr', 'Cyan ↔ Red', -100, 100, 1, 0], ['mg', 'Magenta ↔ Green', -100, 100, 1, 0], ['yb', 'Yellow ↔ Blue', -100, 100, 1, 0]],
    px: (d, o, p) => { for (let i = 0; i < d.length; i += 4) { o[i] = d[i] + p.cr * 0.6; o[i + 1] = d[i + 1] + p.mg * 0.6; o[i + 2] = d[i + 2] + p.yb * 0.6; o[i + 3] = d[i + 3]; } } },
  bw: { name: 'Black & White', group: 'Adjust', params: [['r', 'Reds', -100, 200, 1, 40], ['g', 'Greens', -100, 200, 1, 40], ['b', 'Blues', -100, 200, 1, 20], ['tint', 'Tint amount', 0, 100, 1, 0]],
    px: (d, o, p) => { const tot = Math.max(1, p.r + p.g + p.b); for (let i = 0; i < d.length; i += 4) { const v = (d[i] * p.r + d[i + 1] * p.g + d[i + 2] * p.b) / tot; const t = p.tint / 100; o[i] = v + t * 30; o[i + 1] = v + t * 12; o[i + 2] = v - t * 20; o[i + 3] = d[i + 3]; } } },
  duotone: { name: 'Gradient Map / Duotone', group: 'Adjust', params: [['amt', 'Amount', 0, 100, 1, 100]], colors: [['c1', 'Shadows', '#1b0f4d'], ['c2', 'Highlights', '#ffb347']],
    px: (d, o, p) => { const a = hexToRgb(p.c1), b = hexToRgb(p.c2), k = p.amt / 100; for (let i = 0; i < d.length; i += 4) { const t = lum(d[i], d[i + 1], d[i + 2]) / 255; o[i] = d[i] + ((a.r + (b.r - a.r) * t) - d[i]) * k; o[i + 1] = d[i + 1] + ((a.g + (b.g - a.g) * t) - d[i + 1]) * k; o[i + 2] = d[i + 2] + ((a.b + (b.b - a.b) * t) - d[i + 2]) * k; o[i + 3] = d[i + 3]; } } },
  photofilter: { name: 'Photo Filter', group: 'Adjust', params: [['d', 'Density', 0, 100, 1, 30]], colors: [['c', 'Filter color', '#ec8a00']],
    px: (d, o, p) => { const c = hexToRgb(p.c), k = p.d / 100; for (let i = 0; i < d.length; i += 4) { const L = lum(d[i], d[i + 1], d[i + 2]); o[i] = d[i] * (1 - k) + (d[i] * c.r / 255) * k + L * 0.1 * k; o[i + 1] = d[i + 1] * (1 - k) + (d[i + 1] * c.g / 255) * k + L * 0.1 * k; o[i + 2] = d[i + 2] * (1 - k) + (d[i + 2] * c.b / 255) * k + L * 0.1 * k; o[i + 3] = d[i + 3]; } } },
  threshold: { name: 'Threshold', group: 'Adjust', params: [['t', 'Level', 1, 255, 1, 128]],
    px: (d, o, p) => { for (let i = 0; i < d.length; i += 4) { const v = lum(d[i], d[i + 1], d[i + 2]) >= p.t ? 255 : 0; o[i] = o[i + 1] = o[i + 2] = v; o[i + 3] = d[i + 3]; } } },
  posterize: { name: 'Posterize', group: 'Adjust', params: [['n', 'Levels', 2, 32, 1, 5]],
    px: lutOp((v, p) => Math.round(v / 255 * (p.n - 1)) / (p.n - 1) * 255) },
  invert: { name: 'Invert', group: 'Adjust', params: [], quick: true, px: lutOp(v => 255 - v) },
  desaturate: { name: 'Desaturate', group: 'Adjust', params: [], quick: true, px: (d, o) => { for (let i = 0; i < d.length; i += 4) { const v = lum(d[i], d[i + 1], d[i + 2]); o[i] = o[i + 1] = o[i + 2] = v; o[i + 3] = d[i + 3]; } } },
  sepia: { name: 'Sepia', group: 'Adjust', params: [['a', 'Amount', 0, 100, 1, 80]],
    px: (d, o, p) => { const k = p.a / 100; for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; o[i] = r + ((r * .393 + g * .769 + b * .189) - r) * k; o[i + 1] = g + ((r * .349 + g * .686 + b * .168) - g) * k; o[i + 2] = b + ((r * .272 + g * .534 + b * .131) - b) * k; o[i + 3] = d[i + 3]; } } },
  // canvas-level filters
  // ---- blur ----
  blur: { name: 'Gaussian Blur', group: 'Blur', params: [['r', 'Radius', 0, 150, 0.5, 8]], canvas: (src, p) => blurCanvas(src, p.r) },
  boxblur: { name: 'Box Blur', group: 'Blur', params: [['r', 'Radius', 1, 100, 1, 8]], canvas: (src, p) => boxBlurCanvas(src, p.r) },
  motion: { name: 'Motion Blur', group: 'Blur', params: [['d', 'Distance', 1, 300, 1, 40], ['a', 'Angle', 0, 360, 1, 0]],
    canvas: (src, p) => { const a = p.a * DEG; return accumulate(src, clamp(Math.round(p.d / 2), 8, 64), (x, t) => x.translate(Math.cos(a) * t * p.d, Math.sin(a) * t * p.d)); } },
  spin: { name: 'Spin Blur', group: 'Blur', params: [['a', 'Angle', 1, 90, 1, 12], ['cx', 'Center left-right %', 0, 100, 1, 50], ['cy', 'Center up-down %', 0, 100, 1, 50]],
    canvas: (src, p) => { const cx = src.width * p.cx / 100, cy = src.height * p.cy / 100; return accumulate(src, clamp(Math.round(p.a * 1.6), 8, 80), (x, t) => { x.translate(cx, cy); x.rotate(t * p.a * DEG); x.translate(-cx, -cy); }); } },
  zoom: { name: 'Zoom Blur', group: 'Blur', params: [['z', 'Amount', 1, 60, 1, 15], ['cx', 'Center left-right %', 0, 100, 1, 50], ['cy', 'Center up-down %', 0, 100, 1, 50]],
    canvas: (src, p) => { const cx = src.width * p.cx / 100, cy = src.height * p.cy / 100; return accumulate(src, clamp(Math.round(p.z * 2), 8, 64), (x, t) => { const k = 1 + (t + 0.5) * p.z / 100; x.translate(cx, cy); x.scale(k, k); x.translate(-cx, -cy); }); } },
  tilt: { name: 'Tilt-Shift', group: 'Blur', params: [['r', 'Blur', 1, 60, 1, 14], ['pos', 'Focus position %', 0, 100, 1, 55], ['band', 'Focus size %', 2, 80, 1, 18], ['fe', 'Transition %', 2, 60, 1, 18], ['ang', 'Angle', -90, 90, 1, 0]],
    canvas: (src, p) => {
      const W = src.width, H = src.height, half = H * p.band / 200, fe = H * p.fe / 100, tot = half + fe;
      const m = mkCanvas(W, H), mx = m.getContext('2d'); mx.translate(W / 2, H * p.pos / 100); mx.rotate(p.ang * DEG);
      const g = mx.createLinearGradient(0, -tot, 0, tot); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(fe / (2 * tot), '#000'); g.addColorStop(1 - fe / (2 * tot), '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
      mx.fillStyle = g; mx.fillRect(-W * 2, -tot, W * 4, tot * 2);
      return sharpOver(blurCanvas(src, p.r), src, m);
    } },
  iris: { name: 'Iris / Background Blur', group: 'Blur', params: [['r', 'Blur', 1, 80, 1, 16], ['cx', 'Focus left-right %', 0, 100, 1, 50], ['cy', 'Focus up-down %', 0, 100, 1, 45], ['rad', 'Focus size %', 5, 90, 1, 32], ['fe', 'Transition %', 2, 60, 1, 22]],
    canvas: (src, p) => {
      const W = src.width, H = src.height, M = Math.max(W, H) / 2, ri = M * p.rad / 100, ro = ri + M * p.fe / 100;
      const m = mkCanvas(W, H), mx = m.getContext('2d'), cx = W * p.cx / 100, cy = H * p.cy / 100;
      const g = mx.createRadialGradient(cx, cy, 0, cx, cy, ro); g.addColorStop(0, '#000'); g.addColorStop(ri / ro, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
      mx.fillStyle = g; mx.fillRect(0, 0, W, H);
      return sharpOver(blurCanvas(src, p.r), src, m);
    } },
  surface: { name: 'Surface Blur (smooth skin)', group: 'Blur', params: [['r', 'Radius', 1, 30, 1, 6], ['t', 'Threshold', 1, 100, 1, 22]],
    canvas: (src, p) => {
      const W = src.width, H = src.height, pl = rgbPlanes(src), eps = (p.t / 255) ** 2, r = Math.max(1, Math.round(p.r));
      const R = guidedFilter(pl.R, pl.R, W, H, r, eps), G = guidedFilter(pl.G, pl.G, W, H, r, eps), B = guidedFilter(pl.B, pl.B, W, H, r, eps);
      const o = mkCanvas(W, H), x = o.getContext('2d'), id = x.createImageData(W, H), d = id.data;
      for (let i = 0; i < W * H; i++) { d[i * 4] = R[i] * 255; d[i * 4 + 1] = G[i] * 255; d[i * 4 + 2] = B[i] * 255; d[i * 4 + 3] = pl.A[i] * 255; }
      x.putImageData(id, 0, 0); return o;
    } },
  // ---- grain ----
  grain: { name: 'Film Grain', group: 'Grain', params: [['a', 'Amount', 0, 100, 1, 30], ['s', 'Grain size', 1, 8, 0.5, 1.5], ['soft', 'Softness', 0, 100, 1, 35], ['col', 'Color grain', 'bool', 0]],
    canvas: (src, p) => filmGrain(src, p) },
  sharpen: { name: 'Sharpen (Unsharp Mask)', group: 'Filter', params: [['a', 'Amount', 0, 300, 1, 80], ['r', 'Radius', 0.5, 10, 0.5, 1.5]],
    canvas: (src, p) => { const b = blurCanvas(src, p.r); const W = src.width, H = src.height; const s = src.getContext('2d').getImageData(0, 0, W, H), bl = b.getContext('2d').getImageData(0, 0, W, H); const d = s.data, e = bl.data, k = p.a / 100; for (let i = 0; i < d.length; i += 4) { d[i] = d[i] + (d[i] - e[i]) * k; d[i + 1] = d[i + 1] + (d[i + 1] - e[i + 1]) * k; d[i + 2] = d[i + 2] + (d[i + 2] - e[i + 2]) * k; } const o = mkCanvas(W, H); o.getContext('2d').putImageData(s, 0, 0); return o; } },
  noise: { name: 'Add Noise', group: 'Grain', params: [['a', 'Amount', 0, 100, 1, 15], ['mono', 'Monochrome', 'bool', 1], ['gauss', 'Gaussian (smoother, more natural)', 'bool', 1]],
    px: (d, o, p) => { const a = p.a * 2.2, rnd = p.gauss ? () => gaussRand() * 0.29 : () => Math.random() - 0.5; for (let i = 0; i < d.length; i += 4) { const n = rnd() * a; o[i] = d[i] + n; o[i + 1] = d[i + 1] + (p.mono ? n : rnd() * a); o[i + 2] = d[i + 2] + (p.mono ? n : rnd() * a); o[i + 3] = d[i + 3]; } } },
  pixelate: { name: 'Pixelate (Mosaic)', group: 'Filter', params: [['s', 'Cell size', 2, 120, 1, 16]],
    canvas: (src, p) => { const W = src.width, H = src.height, sw = Math.max(1, Math.round(W / p.s)), sh = Math.max(1, Math.round(H / p.s)); const t = mkCanvas(sw, sh); t.getContext('2d').drawImage(src, 0, 0, sw, sh); const o = mkCanvas(W, H), x = o.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(t, 0, 0, W, H); return o; } },
  glow: { name: 'Soft Glow (Orton)', group: 'Filter', params: [['r', 'Glow size', 2, 80, 1, 18], ['a', 'Strength', 0, 100, 1, 55]],
    canvas: (src, p) => { const b = blurCanvas(src, p.r); const o = cloneCanvas(src), x = o.getContext('2d'); x.globalCompositeOperation = 'screen'; x.globalAlpha = p.a / 100; x.drawImage(b, 0, 0); x.globalCompositeOperation = 'destination-in'; x.globalAlpha = 1; x.drawImage(src, 0, 0); return o; } },
  vignette: { name: 'Vignette', group: 'Filter', params: [['a', 'Amount', -100, 100, 1, 60], ['s', 'Size', 10, 100, 1, 60]],
    canvas: (src, p) => { const W = src.width, H = src.height, o = cloneCanvas(src), x = o.getContext('2d'); const r = Math.hypot(W, H) / 2; const g = x.createRadialGradient(W / 2, H / 2, r * p.s / 100 * 0.6, W / 2, H / 2, r); const c = p.a > 0 ? '0,0,0' : '255,255,255'; g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(1, `rgba(${c},${Math.abs(p.a) / 100})`); x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(0, 0, W, H); return o; } },
  emboss: { name: 'Emboss', group: 'Filter', params: [['a', 'Strength', 0, 100, 1, 60]],
    px: (d, o, p, W) => { const k = p.a / 50; for (let i = 0; i < d.length; i += 4) { const j = i - (W + 1) * 4 >= 0 ? i - (W + 1) * 4 : i; for (let c = 0; c < 3; c++) { const v = 128 + (d[i + c] - d[j + c]) * k * 2; o[i + c] = d[i + c] * (1 - Math.min(1, k / 2)) + v * Math.min(1, k / 2); } o[i + 3] = d[i + 3]; } } },
  halftone: { name: 'Color Halftone', group: 'Filter', params: [['s', 'Dot size', 4, 40, 1, 10]],
    canvas: (src, p) => { const W = src.width, H = src.height, d = src.getContext('2d').getImageData(0, 0, W, H).data; const o = mkCanvas(W, H), x = o.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); for (let y = 0; y < H; y += p.s) for (let X = 0; X < W; X += p.s) { const i = (Math.min(H - 1, y + (p.s >> 1)) * W + Math.min(W - 1, X + (p.s >> 1))) * 4; if (d[i + 3] < 10) continue; const L = lum(d[i], d[i + 1], d[i + 2]) / 255; x.fillStyle = `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`; x.beginPath(); x.arc(X + p.s / 2, y + p.s / 2, p.s * 0.62 * Math.sqrt(1 - L * 0.85), 0, 7); x.fill(); } x.globalCompositeOperation = 'destination-in'; x.drawImage(src, 0, 0); return o; } }
};

const Adjust = {};
Adjust.openList = () => {
  $('adjBtn').classList.add('on');
  const L = curLayer();
  UI.openSheet('Adjustments & Filters', b => {
    const grp = g => Object.entries(ADJ).filter(([, a]) => a.group === g).map(([k, a]) => `<button class="btn sm" data-a="${k}">${a.name}</button>`).join('');
    b.innerHTML = `<p class="hint">Applies to the selected layer${S.sel ? ', inside the selection' : ''}: <b>${L ? esc(L.name) : 'none'}</b>.</p>
      <div class="sec">Adjustments</div><div class="btns">${grp('Adjust')}</div><div class="sec">Blur</div><div class="btns">${grp('Blur')}</div><div class="sec">Grain & noise</div><div class="btns">${grp('Grain')}</div><div class="sec">Other filters</div><div class="btns">${grp('Filter')}</div>
      <p class="hint">Want blur or grain you can change later, on text and shapes too? Use Layers → Layer style → Blur / Grain.</p>
      <div class="sec">One-tap looks</div><div class="btns">${Object.keys(LOOKS).map(k => `<button class="btn sm" data-look="${k}">${k}</button>`).join('')}</div>`;
    b.querySelectorAll('[data-a]').forEach(x => x.onclick = () => Adjust.open(x.dataset.a));
    b.querySelectorAll('[data-look]').forEach(x => x.onclick = () => Adjust.look(x.dataset.look));
  }, 'adjust');
};
const LOOKS = {
  'Punchy': [['brightness', { b: 5, c: 25 }], ['vibrance', { v: 40, s: 5 }]],
  'Warm': [['temp', { t: 35, n: 5 }], ['curves', { s: 6, m: 6, h: 0, sc: 15 }]],
  'Cool': [['temp', { t: -35, n: 0 }], ['brightness', { b: 0, c: 10 }]],
  'Moody': [['curves', { s: -10, m: -12, h: -8, sc: 40 }], ['vibrance', { v: -10, s: -25 }], ['vignette', { a: 55, s: 55 }]],
  'Vintage': [['sepia', { a: 45 }], ['levels', { lo: 0, hi: 255, g: 1, olo: 30, ohi: 235 }], ['noise', { a: 10, mono: 1 }]],
  'Noir': [['bw', { r: 40, g: 40, b: 20, tint: 0 }], ['brightness', { b: 0, c: 40 }], ['vignette', { a: 60, s: 50 }]],
  'Golden hour': [['photofilter', { d: 35, c: '#f0a030' }], ['glow', { r: 18, a: 35 }]],
  'Neon night': [['duotone', { amt: 70, c1: '#1a0638', c2: '#ff3dbb' }], ['brightness', { b: 5, c: 20 }]]
};
function adjTarget() {
  const L = curLayer();
  if (!L) return null;
  if (!L.visible) { toast('The layer is hidden'); return null; }
  if (L.locked) { toast('The layer is locked'); return null; }
  if (L.type !== 'raster') {
    UI.confirm(`Adjustments need a pixel layer. Rasterize "${L.name}" first?`, 'Rasterize', () => rasterize(L));
    return null;
  }
  return L;
}
function runAdj(key, srcCanvas, p) {
  const A = ADJ[key];
  if (A.canvas) return A.canvas(srcCanvas, p);
  const W = srcCanvas.width, H = srcCanvas.height;
  const s = srcCanvas.getContext('2d').getImageData(0, 0, W, H);
  const out = new ImageData(W, H);
  A.px(s.data, out.data, p, W, H);
  const o = mkCanvas(W, H); o.getContext('2d').putImageData(out, 0, 0);
  return o;
}
function withSelection(L, orig, processed) {
  if (!S.sel) return processed;
  const o = cloneCanvas(orig), x = o.getContext('2d');
  const m = cloneCanvas(processed), mx = m.getContext('2d');
  clipToSelection(mx, L);
  // remove original pixels inside selection then add processed (handles soft edges)
  const s = layerSize(L);
  x.save(); x.setTransform(new DOMMatrix().translateSelf(s.w / 2, s.h / 2).multiplySelf(layerMatrix(L).inverse()));
  x.globalCompositeOperation = 'destination-out'; x.drawImage(S.sel, 0, 0); x.restore();
  x.drawImage(m, 0, 0);
  return o;
}
Adjust.quick = key => {
  const L = adjTarget(); if (!L) return;
  const orig = L.canvas;
  const res = withSelection(L, orig, runAdj(key, orig, {}));
  pushHistory(); L.canvas = res; markDirty(); toast(ADJ[key].name);
};
Adjust.look = name => {
  const L = adjTarget(); if (!L) return;
  const orig = L.canvas; let c = orig;
  for (const [k, p] of LOOKS[name]) c = runAdj(k, c, p);
  pushHistory(); L.canvas = withSelection(L, orig, c); markDirty(); toast('Look applied: ' + name);
};
Adjust.open = key => {
  const A = ADJ[key];
  if (A.quick) { Adjust.quick(key); return; }
  const L = adjTarget(); if (!L) return;
  const orig = L.canvas;
  // work on a downscaled preview for big layers to stay fast
  const big = orig.width * orig.height > 1.6e6;
  const pf = big ? Math.sqrt(1.6e6 / (orig.width * orig.height)) : 1;
  const small = big ? (() => { const c = mkCanvas(orig.width * pf, orig.height * pf); c.getContext('2d').drawImage(orig, 0, 0, c.width, c.height); return c; })() : orig;
  const p = {};
  for (const [k, , mn, mx, , def] of A.params) p[k] = mn === 'bool' ? mx : def;
  for (const [k, , def] of (A.colors || [])) p[k] = def;
  let pending = false, done = false;
  const preview = () => {
    if (pending) return; pending = true;
    requestAnimationFrame(() => {
      pending = false; if (done) return;
      const pp = Object.assign({}, p);
      if (big && pp.r) pp.r *= pf; if (big && pp.s && (key === 'pixelate' || key === 'grain')) pp.s = Math.max(1, pp.s * pf); if (big && key === 'motion') pp.d *= pf;
      let r = runAdj(key, small, pp);
      if (big) { const up = mkCanvas(orig.width, orig.height); up.getContext('2d').drawImage(r, 0, 0, up.width, up.height); r = up; }
      L.canvas = withSelection(L, orig, r); markDirty();
    });
  };
  const cancel = () => { if (done) return; done = true; L.canvas = orig; markDirty(); };
  UI.openSheet(A.name, b => {
    b.innerHTML = A.params.map(([k, l, mn, mx, st, def]) => mn === 'bool' ? `<div class="row">${check('aj_' + k, l, !!mx)}</div>` : slider('aj_' + k, l, mn, mx, st, def)).join('') +
      (A.colors || []).map(([k, l, def]) => colorRow('ajc_' + k, l, def)).join('') +
      `<div class="btns"><button class="btn pri" id="ajOk">Apply</button><button class="btn" id="ajReset">Reset</button><button class="btn" id="ajCancel">Cancel</button><button class="btn" id="ajBefore">Hold for before</button></div>${big ? '<p class="hint">Preview is lower resolution for speed. Apply uses full quality.</p>' : ''}`;
    A.params.forEach(([k, , mn]) => { if (mn === 'bool') $('aj_' + k).onchange = e => { p[k] = e.target.checked ? 1 : 0; preview(); }; else bindRange('aj_' + k, v => { p[k] = v; preview(); }); });
    (A.colors || []).forEach(([k, l]) => bindColor('ajc_' + k, () => p[k], c => { p[k] = c; preview(); }, l));
    $('ajOk').onclick = () => {
      done = true;
      const final = withSelection(L, orig, runAdj(key, orig, p));
      L.canvas = orig; pushHistory(); L.canvas = final;
      UI.onSheetClose = null; UI.closeSheet(); markDirty(); toast(A.name + ' applied');
    };
    $('ajReset').onclick = () => { A.params.forEach(([k, , mn, mx, , def]) => { if (mn === 'bool') { p[k] = mx; $('aj_' + k).checked = !!mx; } else { p[k] = def; $('aj_' + k).value = def; $('aj_' + k + '_o').textContent = fmtNum(def); } }); preview(); };
    $('ajCancel').onclick = () => { cancel(); UI.onSheetClose = null; UI.closeSheet(); };
    const bf = $('ajBefore'); let saved = null;
    bf.onpointerdown = () => { saved = L.canvas; L.canvas = orig; markDirty(); };
    bf.onpointerup = bf.onpointerleave = () => { if (saved) { L.canvas = saved; saved = null; markDirty(); } };
  }, 'adj');
  UI.onSheetClose = cancel;
  preview();
};

/* ---------- refresh ---------- */
UI.refreshAll = () => {
  if (!S.doc) return;
  UI.renderTop(); UI.renderSwatches(); UI.updateUndo(); UI.renderOpts(); UI.renderPageBar();
  if (sheetKind === 'pages') UI.rerender();
  $('maskTag').style.display = S.editMask ? 'block' : 'none';
  if (sheetKind === 'layers' || sheetKind === 'props') UI.rerender();
  markDirty();
};

/* ---------- theme ---------- */
UI.toggleTheme = () => {
  const d = document.documentElement, next = d.getAttribute('data-ui') === 'dark' ? 'light' : 'dark';
  d.setAttribute('data-ui', next);
  try { localStorage.setItem('prelinify-ui', next); } catch (e) { }
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = next === 'dark' ? '#161514' : '#f5f4f1';
  markDirty(true); if ($('home') && !$('home').hidden) UI.openHome();
};
const LOGO = `<svg viewBox="0 0 64 64"><use href="#logoMark"/></svg>`;
$('homeBtn').onclick = () => UI.openHome();

/* ---------- home screen ---------- */
const PRESET_TINT = ['#ffd9c2', '#ffe7b8', '#d7ecff', '#dff3e4', '#efe0ff', '#ffd6e3', '#d6f2f0', '#fde2cf', '#e5e7ff', '#f2ead9', '#e2f0d5', '#ffe0d1'];
UI.openHome = async () => {
  let hasSave = false;
  try { hasSave = !!(await idbGet('autosave')); } catch (e) { }
  const recent = (await listProjects()).slice(0, 12);
  let hm = $('home');
  if (!hm) { hm = document.createElement('div'); hm.id = 'home'; document.body.appendChild(hm); }
  hm.hidden = false;
  const hr = new Date().getHours(), greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const ic = p => `<i>${sv(p)}</i>`;
  const last = recent[0];
  hm.innerHTML = `<div class="hm-in">
    <div class="hm-top"><div class="logo">${LOGO}<b>Prelinify</b></div>
      <button class="x" id="hmTheme" aria-label="Switch light or dark mode">${sv(document.documentElement.getAttribute('data-ui') === 'dark' ? '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>' : '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>')}</button>
      ${S.doc ? '<button class="x" id="hmClose" aria-label="Close home">' + sv('<path d="M6 6l12 12M18 6 6 18"/>') + '</button>' : ''}</div>
    <h1 class="hm-h1">${greet}.<br>What will you <em>design</em> today?</h1>
    <p class="hm-sub">Flyers, posts and cutouts, with real layers, on your phone or laptop.</p>
    <div class="hm-acts">
      ${hasSave ? `<button class="qa cont" id="hmCont">${ic('<path d="M5 12h14M13 6l6 6-6 6"/>')}<b>Continue designing</b><small>${last ? esc(last.name) : 'Your last design'}</small></button>` : ''}
      <button class="qa" id="hmCut">${ic('<path d="M7 17 17 7"/><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.5 15.5M14.5 14.5 20 20"/>')}<b>Remove background</b><small>Cut out a person or product</small></button>
      <button class="qa" id="hmPhoto">${ic('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>')}<b>Edit a photo</b><small>Open from your device</small></button>
      <button class="qa" id="hmProjects">${ic('<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>')}<b>My projects</b><small>${recent.length} saved</small></button>
      ${UI.canOfferInstall() ? `<button class="qa" id="hmInstall">${ic('<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M12 8v7M9 12l3 3 3-3"/>')}<b>Install app</b><small>Add Prelinify to your home screen</small></button>` : ''}
      <button class="qa" id="hmProj">${ic('<path d="M4 20V6a2 2 0 0 1 2-2h5l2 2h5a2 2 0 0 1 2 2v12Z"/>')}<b>Open file</b><small>.prelinify project</small></button>
    </div>
    ${recent.length ? `<h2>Recent designs <button id="hmAll">See all</button></h2><div class="hm-recent">${recent.map(p => `<button data-pid="${p.id}">${p.thumb ? `<img src="${p.thumb}" alt="">` : '<span class="ph"></span>'}<b>${esc(p.name)}</b><small>${timeAgo(p.savedAt)}</small></button>`).join('')}</div>` : ''}
    <h2>Start something new</h2>
    <div class="hm-grid">${PRESETS.map((p, i) => { const r = p[1] / p[2], bw = r > 1 ? 66 : 66 * r, bh = r > 1 ? 66 / r : 66; return `<button data-hp="${i}"><span class="hm-th"><i style="width:${bw}px;height:${bh}px;background:${PRESET_TINT[i % PRESET_TINT.length]}"></i></span><b>${p[0]}</b><small>${p[1]} × ${p[2]}</small></button>`; }).join('')}
      <button id="hmCustom"><span class="hm-th"><i style="width:52px;height:52px;border:2px dashed var(--mute);box-shadow:none;background:transparent"></i></span><b>Custom size</b><small>Any width and height</small></button></div>
  </div>`;
  const shut = () => { hm.hidden = true; };
  $('hmTheme').onclick = () => UI.toggleTheme();
  if ($('hmClose')) $('hmClose').onclick = shut;
  if ($('hmCont')) $('hmCont').onclick = async () => { try { await deserializeDoc(await idbGet('autosave')); shut(); } catch (e) { toast('Could not restore: ' + e.message); } };
  $('hmPhoto').onclick = () => { shut(); UI.pickImage('open'); };
  $('hmProj').onclick = () => { shut(); $('fileProj').click(); };
  $('hmCut').onclick = () => { shut(); UI.pickImage('cutout'); };
  $('hmProjects').onclick = () => UI.openProjects();
  if ($('hmInstall')) $('hmInstall').onclick = () => UI.installApp();
  if ($('hmAll')) $('hmAll').onclick = () => UI.openProjects();
  hm.querySelectorAll('[data-pid]').forEach(x => x.onclick = async () => { try { await openProjectFromStore(x.dataset.pid); shut(); } catch (e) { toast(e.message); } });
  hm.querySelectorAll('[data-hp]').forEach(x => x.onclick = () => { const p = PRESETS[+x.dataset.hp]; newDocument(p[1], p[2], '#ffffff', p[0]); shut(); });
  $('hmCustom').onclick = () => { shut(); UI.openNew(false); };
};

/* ---------- my projects ---------- */
function timeAgo(t) {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + 'm ago';
  if (s < 86400) return Math.floor(s / 3600) + 'h ago';
  if (s < 604800) return Math.floor(s / 86400) + 'd ago';
  return new Date(t).toLocaleDateString();
}
UI.openProjects = async () => {
  const idx = await listProjects();
  UI.openSheet('My projects', b => {
    let h = `<div class="btns"><button class="btn pri" id="pjSave">Save current design</button><button class="btn" id="pjNew">New design</button></div>`;
    if (!idx.length) h += `<p class="hint">No saved designs yet. Your work autosaves here as you edit, and you can also tap “Save current design”. Deleting a design here can't be undone.</p>`;
    else h += `<p class="hint">${idx.length} design${idx.length > 1 ? 's' : ''}. Tap one to open it.</p><div class="hm-grid" style="margin-top:6px">` + idx.map(p => `<button class="pj" data-id="${p.id}" style="background:var(--panel);border:1px solid ${S.doc && S.doc.pid === p.id ? 'var(--acc)' : 'var(--line)'};border-radius:18px;padding:10px;text-align:left;display:flex;flex-direction:column;gap:3px"><span class="hm-th" style="height:104px;margin-bottom:4px">${p.thumb ? `<img src="${p.thumb}" alt="" style="max-width:100%;max-height:104px;border-radius:3px;background:repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/12px 12px">` : '<i style="width:40px;height:40px;border:2px solid #777;border-radius:3px"></i>'}</span><b style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.name)}${S.doc && S.doc.pid === p.id ? ' ·' : ''}</b><small style="color:var(--mute)">${p.w}×${p.h} · ${timeAgo(p.savedAt)}</small></button>`).join('') + `</div>`;
    b.innerHTML = h;
    $('pjSave').onclick = async () => { await saveProjectToStore(); toast('Saved'); UI.openProjects(); };
    $('pjNew').onclick = () => { UI.closeSheet(); const hm = $('home'); if (hm) hm.hidden = false; UI.openHome(); };
    b.querySelectorAll('.pj').forEach(el => el.onclick = () => UI.projectMenu(idx.find(p => p.id === el.dataset.id)));
  }, 'projects');
};
UI.projectMenu = p => {
  if (!p) return;
  UI.openSheet(p.name, b => {
    b.innerHTML = `${p.thumb ? `<img src="${p.thumb}" alt="" style="width:100%;max-height:220px;object-fit:contain;border-radius:6px;background:repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/16px 16px">` : ''}
      <p class="hint">${p.w} × ${p.h} px · saved ${timeAgo(p.savedAt)}</p>
      <div class="btns"><button class="btn pri" id="pjOpen">Open</button><button class="btn" id="pjDup">Duplicate</button><button class="btn" id="pjRen">Rename</button><button class="btn dan" id="pjDel">Delete</button></div>
      <div class="btns"><button class="btn" id="pjBack">Back to all projects</button></div>`;
    const openBlank = () => { const hm = $('home'); if (hm) hm.hidden = true; };
    $('pjOpen').onclick = async () => { try { await openProjectFromStore(p.id); openBlank(); UI.closeSheet(); toast('Opened ' + p.name); } catch (e) { toast(e.message); } };
    $('pjDup').onclick = async () => { try { const json = await idbGet('proj:' + p.id); await deserializeDoc(json); S.doc.pid = null; await saveProjectToStore(p.name + ' copy'); openBlank(); UI.closeSheet(); toast('Duplicated'); } catch (e) { toast(e.message); } };
    $('pjRen').onclick = () => UI.openSheet('Rename project', bb => {
      bb.innerHTML = `<div class="row"><input type="text" id="prn" value="${esc(p.name)}" style="flex:1"></div><div class="btns"><button class="btn pri" id="prnOk">Rename</button><button class="btn" id="prnBack">Back</button></div>`;
      const inp = $('prn'); setTimeout(() => { inp.focus(); inp.select(); }, 250);
      const ok = async () => { const nm = inp.value.trim() || p.name; try { const o = JSON.parse(await idbGet('proj:' + p.id)); o.name = nm; await idbSet('proj:' + p.id, JSON.stringify(o)); const idx = await listProjects(); const e = idx.find(x => x.id === p.id); if (e) e.name = nm; await idbSet('projIndex', idx); if (S.doc && S.doc.pid === p.id) { S.doc.name = nm; UI.renderTop(); } } catch (e) { } UI.openProjects(); };
      $('prnOk').onclick = ok; inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
      $('prnBack').onclick = () => UI.projectMenu(p);
    }, 'prn');
    $('pjDel').onclick = () => UI.confirm(`Delete “${p.name}” permanently? This can't be undone.`, 'Delete', async () => { await deleteProjectFromStore(p.id); UI.openProjects(); });
    $('pjBack').onclick = () => UI.openProjects();
  }, 'projmenu');
};


/* ---------- floating action bar + "more" menu for the selected element (like Canva) ---------- */
const CI = {
  dup: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  del: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  unlock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',
  fwd: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/><path d="m12 13 2.5-2.5L17 13"/>',
  back: '<rect x="4" y="4" width="11" height="11" rx="2.5"/><path d="M9 15v3a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-3"/><path d="m7 9.5 2.5 2.5L12 9.5"/>',
  more: '<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/>',
  paste: '<rect x="6" y="4" width="12" height="17" rx="2.5"/><path d="M9 4.5V3h6v1.5"/>',
  front: '<path d="M12 19V5M6 11l6-6 6 6M5 3h14"/>', bottom: '<path d="M12 5v14M6 13l6 6 6-6M5 21h14"/>',
  flipH: '<path d="M12 3v18M8 7 3 12l5 5V7ZM16 7l5 5-5 5V7Z"/>', flipV: '<path d="M3 12h18M7 8l5-5 5 5H7ZM7 16l5 5 5-5H7Z"/>',
  center: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="12" cy="12" r="2.5"/>',
  text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>', cut: '<path d="M7 17 17 7"/><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.5 15.5M14.5 14.5 20 20"/>',
  crop: '<path d="M6 2v16h16"/><path d="M2 6h16v16"/>', fx: '<path d="M7 20c2 0 3-2 3-5V8c0-3 1-4 3-4"/><path d="M6 11h7M14 13l6 6M20 13l-6 6"/>',
  adj: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  color: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16" fill="currentColor"/>',
  group: '<rect x="3" y="3" width="18" height="18" rx="3" stroke-dasharray="3 3"/><rect x="7" y="7" width="6" height="6" rx="1.5"/><rect x="11" y="11" width="6" height="6" rx="1.5"/>',
  ungroup: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
  selmulti: '<path d="M9 11l3 3 8-8"/><rect x="3" y="3" width="18" height="18" rx="3"/>', layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>'
};
const ctxBar = $('ctxBar'), ctxMenu = $('ctxMenu');
let ctxFor = null;
Tools.clip = null;

function copyOf(l, gmap) {
  const o = snapLayer(l);
  o.id = newId(); o.fx = JSON.parse(JSON.stringify(l.fx));
  o.canvas = l.canvas && cloneCanvas(l.canvas); o.mask = l.mask && cloneCanvas(l.mask);
  o.locked = false; o.cutBgOf = undefined;
  if (l.group) { if (!gmap[l.group]) gmap[l.group] = 'G' + newId(); o.group = gmap[l.group]; }
  return Object.assign({}, o);
}
/* move a set of layers as one block (keeps their own order) */
function arrange(ls, where) {
  const arr = S.doc.layers, set = new Set(ls), idx = ls.map(l => arr.indexOf(l)), top = Math.max(...idx), bot = Math.min(...idx);
  const others = arr.filter(l => !set.has(l)), block = arr.filter(l => set.has(l));
  let at;
  if (where === 'front') at = others.length;
  else if (where === 'bottom') at = 0;
  else if (where === 'fwd') { const anchor = arr.slice(top + 1).find(l => !set.has(l)); if (!anchor) return false; at = others.indexOf(anchor) + 1; }
  else { const below = arr.slice(0, bot).filter(l => !set.has(l)); const anchor = below[below.length - 1]; if (!anchor) return false; at = others.indexOf(anchor); }
  pushHistory();
  others.splice(at, 0, ...block); S.doc.layers = others;
  markDirty(); UI.refreshAll(); return true;
}
function layerAction(a, only) {
  const L = curLayer();
  if (!L && a !== 'paste') return;
  const ls = only ? [only] : selLayers(), many = ls.length > 1;
  const box = ls.length ? selBox(ls) : null;
  switch (a) {
    case 'dup': {
      pushHistory();
      const gmap = {}, copies = ls.map(l => copyOf(l, gmap));
      copies.forEach(c => { c.x += 24; c.y += 24; c.name = c.name + ' copy'; });
      const topIdx = Math.max(...ls.map(l => layerIndex(l)));
      S.doc.layers.splice(topIdx + 1, 0, ...copies);
      S.doc.selId = copies[copies.length - 1].id; Tools.multi.clear();
      if (many && !copies[0].group) copies.forEach(c => Tools.multi.add(c.id));
      markDirty(); UI.refreshAll(); toast(many ? `Duplicated ${copies.length} elements` : 'Duplicated'); break;
    }
    case 'del': {
      if (ls.length >= S.doc.layers.length) { toast('A design needs at least one layer'); return; }
      if (!many) { deleteLayer(L); break; }
      pushHistory();
      const bot = Math.min(...ls.map(l => layerIndex(l)));
      S.doc.layers = S.doc.layers.filter(l => !ls.includes(l));
      S.doc.selId = (S.doc.layers[Math.max(0, bot - 1)] || S.doc.layers[0]).id; Tools.multi.clear(); S.editMask = false;
      markDirty(); UI.refreshAll(); toast(`Deleted ${ls.length} elements`); break;
    }
    case 'lock': { pushHistory(); const v = !L.locked; ls.forEach(l => l.locked = v); toast(v ? 'Locked. It can\'t be moved or edited.' : 'Unlocked'); UI.refreshAll(); break; }
    case 'fwd': if (!arrange(ls, 'fwd')) toast('Already at the front'); else toast('Moved forward'); break;
    case 'back': if (!arrange(ls, 'back')) toast('Already at the back'); else toast('Moved backward'); break;
    case 'front': arrange(ls, 'front'); toast('Brought to front'); break;
    case 'bottom': arrange(ls, 'bottom'); toast('Sent to back'); break;
    case 'copy': { const gmap = {}; Tools.clip = ls.map(l => copyOf(l, gmap)); toast(many ? `Copied ${ls.length} elements` : 'Copied'); break; }
    case 'paste': {
      if (!Tools.clip || !Tools.clip.length) { toast('Copy an element first'); return; }
      pushHistory();
      const gmap = {}, items = Tools.clip.map(c => copyOf(c, gmap));
      items.forEach(n => { n.name = n.name + ' copy'; n.x = clamp(n.x + 30, 0, S.doc.w); n.y = clamp(n.y + 30, 0, S.doc.h); });
      const at = L ? layerIndex(L) + 1 : S.doc.layers.length;
      S.doc.layers.splice(at, 0, ...items);
      S.doc.selId = items[items.length - 1].id; Tools.multi.clear();
      if (items.length > 1 && !items[0].group) items.forEach(n => Tools.multi.add(n.id));
      markDirty(); UI.refreshAll(); toast('Pasted'); break;
    }
    case 'flipH': pushHistory(); ls.forEach(l => { l.x = 2 * box.cx - l.x; l.sx *= -1; l.rot = -l.rot; }); markDirty(); break;
    case 'flipV': pushHistory(); ls.forEach(l => { l.y = 2 * box.cy - l.y; l.sy *= -1; l.rot = -l.rot; }); markDirty(); break;
    case 'center': { pushHistory(); const dx = S.doc.w / 2 - box.cx, dy = S.doc.h / 2 - box.cy; ls.forEach(l => { l.x += dx; l.y += dy; }); markDirty(); toast('Centered on the page'); break; }
    case 'group': {
      const g = selLayers();
      if (g.length < 2) { toast('Select two or more elements first (Shift+click, or ⋯ → Select multiple)'); return; }
      if (g.every(l => l.group && l.group === g[0].group)) { toast('Already a group'); return; }
      pushHistory();
      const id = 'G' + newId(), arr = S.doc.layers, set = new Set(g), top = Math.max(...g.map(l => arr.indexOf(l)));
      const others = arr.filter(l => !set.has(l)), block = arr.filter(l => set.has(l));
      const at = arr.slice(0, top).filter(l => !set.has(l)).length;
      others.splice(at, 0, ...block); S.doc.layers = others;
      block.forEach(l => l.group = id);
      Tools.multi.clear(); Tools.multiMode = false; S.doc.selId = block[block.length - 1].id;
      markDirty(); UI.refreshAll(); toast(`Grouped ${block.length} elements`); break;
    }
    case 'ungroup': {
      if (!L.group) { toast('This element isn\'t in a group'); return; }
      pushHistory();
      const g = L.group, mem = S.doc.layers.filter(l => l.group === g);
      mem.forEach(l => delete l.group);
      Tools.multi.clear(); mem.forEach(l => Tools.multi.add(l.id));
      markDirty(); UI.refreshAll(); toast('Ungrouped'); break;
    }
    case 'selmulti': {
      Tools.multiMode = true;
      if (Tools.multi.size < 2) { Tools.multi.clear(); selLayers().forEach(l => Tools.multi.add(l.id)); }
      toast('Tap other elements to add them, then tap Group', 3000); UI.refreshAll(); break;
    }
    case 'multiDone': Tools.multiMode = false; UI.refreshAll(); break;
    case 'text': UI.openText(L); break;
    case 'cut': Cutout.run(L); break;
    case 'crop': S.opt.crop.target = 'layer'; S.opt.crop.userSet = true; UI.setTool('crop'); break;
    case 'fx': UI.openFx(L); break;
    case 'recolor': UI.openRecolor(L); break;
    case 'persp': Tools.perspStart(L); break;
    case 'blend2': { const ls = selLayers(); if (ls.length === 2) { const [a, b] = ls.sort((x, y) => S.doc.layers.indexOf(x) - S.doc.layers.indexOf(y)); makeBlend(a, b, S.opt.blend.steps, S.opt.blend.acc); UI.setTool('blend'); } break; }
    case 'adj': Adjust.openList(); break;
    case 'color': if (L && (L.type === 'text' || L.type === 'shape') && !L.locked) UI.pickLayerFill(L, () => { fgFromLayer(L); UI.renderOpts(); }); else optAction('pickColor'); break;
    case 'layers': UI.openLayers(); break;
  }
  markDirty(true);
}

/* ---------- Perspective bar ---------- */
UI.perspBar = show => {
  let bar = $('cropBar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'cropBar'; $('stage').appendChild(bar); }
  document.body.classList.toggle('cropping', !!show);
  if (!show) { bar.hidden = true; return; }
  const ps = Tools.ps; if (!ps) return;
  bar.hidden = false;
  bar.innerHTML = `<div class="crTop"><button class="crX" id="psCancel" aria-label="Cancel"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button><b>Perspective</b><button class="crReset" id="psReset">Reset</button><button class="crDone" id="psDone"><svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>Done</button></div>
    <div class="crRatios"><button data-pm="persp" class="${ps.mode === 'persp' ? 'on' : ''}"><svg viewBox="0 0 24 24"><path d="M8 5h8l4 14H4z"/></svg><span>Perspective</span></button><button data-pm="free" class="${ps.mode === 'free' ? 'on' : ''}"><svg viewBox="0 0 24 24"><path d="M5 4l15 3-3 13-13-4z"/></svg><span>Free distort</span></button></div>
    <p class="hint" style="margin:0;font-size:12.5px">${ps.mode === 'persp' ? 'Drag a corner sideways or up/down: the matching corner moves the opposite way, like tilting a sign.' : 'Drag any corner anywhere, for example to fit a photo onto a screen or a box.'} Drag the middle to move it.</p>`;
  $('psCancel').onclick = () => Tools.perspCancel(); $('psDone').onclick = () => Tools.perspDone(); $('psReset').onclick = () => Tools.perspReset();
  bar.querySelectorAll('[data-pm]').forEach(b => b.onclick = () => Tools.perspMode(b.dataset.pm));
};

/* ---------- Element toolbar (Canva style): options for the selected element ---------- */
const EL_ICONS = {
  color: '', border: '<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 2.5"/>', corners: '<path d="M4 20V11a7 7 0 0 1 7-7h9"/>',
  alpha: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>', shape: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><circle cx="17" cy="17" r="4"/><path d="m17 3 4 7h-8z"/>',
  fx: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2"/><circle cx="12" cy="12" r="3"/>', flip: '<path d="M12 3v18M8 7l-5 5 5 5M16 7l5 5-5 5"/>',
  pos: '<rect x="4" y="9" width="10" height="11" rx="1.5"/><path d="M9 9V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-5"/>', edit: '<path d="M4 7h10M4 12h16M4 17h7"/><circle cx="17" cy="7" r="2"/><circle cx="14" cy="17" r="2"/>',
  recolor: '<path d="M12 3c3.5 4.2 6 7.4 6 10.5a6 6 0 0 1-12 0C6 10.4 8.5 7.2 12 3Z"/><path d="M9 14a3 3 0 0 0 3 3"/>', crop: '<path d="M6 2v16h16"/><path d="M2 6h16v16"/>',
  cut: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="4"/>', persp: '<path d="M7 5h10l4 14H3z"/><path d="M12 5v14M5 12h14" opacity=".5"/>',
  text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>', fade: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 4v16M14 4v16M19 4v16" stroke-dasharray="2 2.2"/>', font: '<path d="M4 20 10 4h1l6 16M6.5 14h8"/>', size: '<path d="M3 7V5h10v2M8 5v14M14 12h7M17.5 12v7"/>'
};
function elItems(L) {
  const it = [];
  if (L.type === 'shape') {
    it.push(['color', 'Color'], ['border', 'Border']);
    if (CORNER_KINDS.includes(L.kind)) it.push(['corners', 'Corners']);
    it.push(['alpha', 'Transparency'], ['fade', 'Fade'], ['shape', 'Shape'], ['fx', 'Effects'], ['persp', 'Perspective'], ['flip', 'Flip'], ['pos', 'Position']);
  } else if (L.type === 'text') {
    it.push(['text', 'Edit'], ['font', 'Font'], ['color', 'Color'], ['alpha', 'Transparency'], ['fade', 'Fade'], ['fx', 'Effects'], ['persp', 'Perspective'], ['flip', 'Flip'], ['pos', 'Position']);
  } else {
    it.push(['edit', 'Edit'], ['recolor', 'Color'], ['crop', 'Crop'], ['cut', 'Remove BG'], ['persp', 'Perspective'], ['alpha', 'Transparency'], ['fade', 'Fade'], ['fx', 'Effects'], ['flip', 'Flip'], ['pos', 'Position']);
  }
  return it;
}
UI.placeElBar = () => {
  let bar = $('elBar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'elBar'; $('stage').appendChild(bar); }
  const L = curLayer(), d = Tools.drag;
  const show = S.doc && L && L.visible && !L.locked && S.tool === 'move' && selLayers().length === 1 && !Tools.cs && !Tools.ps && !Tools.cutoutRefine && !(d && /^(move|scale|sx|sy|rot|pan)/.test(d.kind)) && !gesture;
  document.body.classList.toggle('elbar', !!show);
  if (!show) { bar.hidden = true; bar._key = ''; return; }
  const key = [L.id, L.type, L.kind, layerFillCss(L), L.recolor && L.recolor.on, isPageBg(L)].join('|');
  bar.hidden = false;
  if (bar._key === key) return;
  bar._key = key;
  const bg = isPageBg(L);
  bar.innerHTML = `<div class="elScroll">${elItems(L).map(([k, l]) => `<button data-el="${k}">${k === 'color' ? `<i class="elSw" style="background:${layerFillCss(L)}"></i>` : `<svg viewBox="0 0 24 24">${EL_ICONS[k]}</svg>`}<span>${l}</span></button>`).join('')}${bg ? `<button data-el="bgfree"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/></svg><span>Unlock</span></button>` : ''}</div>
    <div class="elFixed"><button data-el="dup" aria-label="Duplicate"><svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg><span>Copy</span></button><button data-el="del" class="dan" aria-label="Delete"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5"/></svg><span>Delete</span></button></div>`;
  bar.querySelectorAll('[data-el]').forEach(b => b.onclick = () => elAction(b.dataset.el));
};
function elAction(k) {
  const L = curLayer(); if (!L) return;
  switch (k) {
    case 'color': UI.pickLayerFill(L, () => { fgFromLayer(L); UI.renderOpts(); }); break;
    case 'border': UI.openBorder(L); break;
    case 'corners': UI.openCorners(L); break;
    case 'alpha': UI.openAlpha(L); break;
    case 'shape': UI.openShapeKind(L); break;
    case 'fx': UI.openFx(L); break;
    case 'flip': UI.openSheet('Flip', b => { b.innerHTML = `<div class="btns"><button class="btn" id="flH">Flip horizontal</button><button class="btn" id="flV">Flip vertical</button></div>`; $('flH').onclick = () => { pushHistory(); L.sx *= -1; markDirty(); }; $('flV').onclick = () => { pushHistory(); L.sy *= -1; markDirty(); }; }, 'el:flip'); break;
    case 'pos': UI.openPosition(L); break;
    case 'edit': Adjust.openList(); break;
    case 'recolor': UI.openRecolor(L); break;
    case 'crop': Tools.cropStart(L); break;
    case 'cut': Cutout.run(L); break;
    case 'persp': Tools.perspStart(L); break;
    case 'fade': UI.setTool('fade'); break;
    case 'del': layerAction('del'); break;
    case 'dup': layerAction('dup'); break;
    case 'bgfree': pushHistory(); L.bgFree = true; markDirty(); UI.refreshAll(); toast('Background unlocked: you can now move and resize it'); break;
    case 'text': UI.openText(L); break;
    case 'font': FontLib.open(L.font, f => { pushHistory('font' + L.id); L.font = f; S.opt.text.font = f; markDirty(); }); break;
  }
}
UI.openBorder = L => UI.openSheet('Border', b => {
  const k = 'bd' + L.id, cur = !L.strokeW ? 'none' : L.dash || 'solid';
  const st = [['none', 'None', ''], ['solid', 'Solid', ''], ['dash', 'Dashed', '6 4'], ['dot', 'Dotted', '0.1 5']];
  b.innerHTML = `<div class="bdStyles">${st.map(([v, l, da]) => `<button data-bs="${v}" class="${cur === v ? 'on' : ''}" aria-label="${l}"><svg viewBox="0 0 40 24">${v === 'none' ? '<path d="M8 20 32 4" stroke="currentColor" stroke-width="2"/>' : `<path d="M4 12h32" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="${da}"/>`}</svg><span>${l}</span></button>`).join('')}</div>
    ${slider('bdW', 'Weight', 0, 80, 1, L.strokeW || 0, 'px')}
    ${colorRow('bdC', 'Color', L.stroke || '#111111')}`;
  const sync = () => { b.querySelectorAll('[data-bs]').forEach(x => x.classList.toggle('on', x.dataset.bs === (!L.strokeW ? 'none' : L.dash || 'solid'))); $('bdW').value = L.strokeW || 0; $('bdW_o').textContent = (L.strokeW || 0) + 'px'; };
  b.querySelectorAll('[data-bs]').forEach(x => x.onclick = () => {
    pushHistory(); const v = x.dataset.bs;
    if (v === 'none') L.strokeW = 0; else { L.dash = v; if (!L.strokeW) L.strokeW = Math.max(4, Math.round(Math.min(L.w, L.h) / 40)); }
    markDirty(); sync();
  });
  bindRange('bdW', v => { pushHistory(k + 'w'); L.strokeW = v; markDirty(); sync(); }, 'px');
  bindColor('bdC', () => L.stroke, c => { pushHistory(k + 'c'); L.stroke = c; if (!L.strokeW) { L.strokeW = Math.max(4, Math.round(Math.min(L.w, L.h) / 40)); sync(); } markDirty(); }, 'Border color');
}, 'el:border');
UI.openCorners = L => UI.openSheet('Corner rounding', b => {
  const max = Math.round(Math.min(L.w, L.h) / 2), v = Math.round(shapeCorner(L));
  b.innerHTML = slider('crR', 'Rounding', 0, max, 1, Math.min(v, max), 'px') + `<div class="btns">${[0, 0.08, 0.2, 0.5].map((f, i) => `<button class="btn sm" data-cf="${f}">${['Sharp', 'Soft', 'Round', 'Pill'][i]}</button>`).join('')}</div>`;
  const set = r => { pushHistory('cr' + L.id); if (L.kind === 'round') L.radius = r; else L.corner = r; markDirty(); };
  bindRange('crR', set, 'px');
  b.querySelectorAll('[data-cf]').forEach(x => x.onclick = () => { const r = Math.round(max * 2 * +x.dataset.cf); set(r); $('crR').value = Math.min(r, max); $('crR_o').textContent = Math.min(r, max) + 'px'; });
}, 'el:corners');
UI.openAlpha = L => UI.openSheet('Transparency', b => {
  b.innerHTML = slider('alA', 'Opacity', 0, 100, 1, Math.round((L.opacity ?? 1) * 100), '%');
  bindRange('alA', v => { pushHistory('al' + L.id); L.opacity = v / 100; markDirty(); }, '%');
}, 'el:alpha');
UI.openShapeKind = L => UI.openSheet('Shape', b => {
  const ic = k => { const c = mkCanvas(56, 56), x = c.getContext('2d'); x.fillStyle = x.strokeStyle = '#ff6a2b'; x.lineWidth = 6; x.lineCap = 'round'; if (k === 'line') { x.beginPath(); x.moveTo(8, 28); x.lineTo(48, 28); x.stroke(); } else { x.beginPath(); shapePath(x, k, 6, 6, 44, 44, { kind: k, radius: 10, points: 6, inner: 0.45 }); x.fill(); } return c.toDataURL(); };
  b.innerHTML = `<div class="shapegrid">${ADD_SHAPES.filter(([k]) => k !== 'line').map(([k, l]) => `<button data-s="${k}" class="${L.kind === k ? 'on' : ''}"><img src="${ic(k)}" alt=""><span>${l}</span></button>`).join('')}</div>`;
  b.querySelectorAll('[data-s]').forEach(x => x.onclick = () => { pushHistory(); L.kind = x.dataset.s; if (L.kind === 'polygon' && L.points < 5) L.points = 6; markDirty(); UI.openShapeKind(L); });
}, 'el:shape');
function alignLayer(L, a) {
  const cs = layerCorners(L), xs = cs.map(p => p.x), ys = cs.map(p => p.y);
  const minx = Math.min(...xs), maxx = Math.max(...xs), miny = Math.min(...ys), maxy = Math.max(...ys);
  if (a === 'left') L.x += -minx; if (a === 'right') L.x += S.doc.w - maxx; if (a === 'hcenter') L.x = S.doc.w / 2;
  if (a === 'top') L.y += -miny; if (a === 'bottom') L.y += S.doc.h - maxy; if (a === 'vcenter') L.y = S.doc.h / 2;
}
UI.openPosition = L => UI.openSheet('Position', b => {
  b.innerHTML = `<div class="sec">Arrange</div><div class="btns"><button class="btn sm" data-ar="fwd">Forward</button><button class="btn sm" data-ar="back">Backward</button><button class="btn sm" data-ar="front">To front</button><button class="btn sm" data-ar="bottom">To back</button></div>
    <div class="sec">Align to page</div><div class="btns">${[['left', 'Left'], ['hcenter', 'Center'], ['right', 'Right'], ['top', 'Top'], ['vcenter', 'Middle'], ['bottom', 'Bottom']].map(([a, l]) => `<button class="btn sm" data-al="${a}">${l}</button>`).join('')}</div>
    <div class="btns" style="margin-top:8px"><button class="btn sm" id="poMore">Exact size, position & rotation…</button></div>`;
  b.querySelectorAll('[data-ar]').forEach(x => x.onclick = () => layerAction(x.dataset.ar));
  b.querySelectorAll('[data-al]').forEach(x => x.onclick = () => { pushHistory(); alignLayer(L, x.dataset.al); markDirty(); });
  $('poMore').onclick = () => UI.openProps();
}, 'el:pos');
/* ---------- change a photo's color ---------- */
const RECOLOR_SW = ['#ff6a2b', '#e63946', '#f4a261', '#e9c46a', '#2a9d8f', '#1d3557', '#457b9d', '#6a4c93', '#ff4d8d', '#111111', '#ffffff', '#7a5a12'];
UI.openRecolor = L => UI.openSheet('Photo color', b => {
  const r = L.recolor || { on: false, mode: 'tint', color: '#ff6a2b', color2: '#14213d', amount: 1 };
  const mode = r.on ? r.mode : 'off';
  b.innerHTML = `<div class="chips" id="rcM">${[['off', 'Original'], ['tint', 'Tint'], ['fill', 'Solid color'], ['duotone', 'Duotone']].map(([v, l]) => `<button data-m="${v}" class="${mode === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    <p class="hint" id="rcH" style="margin:6px 0 8px">${{ off: 'Pick a style to color the whole photo.', tint: 'Tint keeps the light and shade of the photo, in one color.', fill: 'Solid color turns the whole photo (or cut-out) into one flat color, like a silhouette. Great for logos.', duotone: 'Duotone: dark parts take the shadow color, light parts the highlight color.' }[mode]}</p>
    <div class="rcSw">${RECOLOR_SW.map(c => `<button data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>
    ${colorRow('rcC', r.mode === 'duotone' ? 'Highlights' : 'Color', r.color)}
    ${r.mode === 'duotone' ? colorRow('rcC2', 'Shadows', r.color2) : ''}
    ${slider('rcA', 'Strength', 0, 100, 1, Math.round((r.amount ?? 1) * 100), '%')}`;
  const set = (patch, key) => { pushHistory(key || 'rc' + L.id); L.recolor = { ...r, ...(L.recolor || {}), ...patch }; markDirty(); };
  b.querySelectorAll('#rcM [data-m]').forEach(x => x.onclick = () => { const m = x.dataset.m; if (m === 'off') set({ on: false }, 'rcm'); else set({ on: true, mode: m }, 'rcm'); UI.openRecolor(L); });
  b.querySelectorAll('.rcSw [data-c]').forEach(x => x.onclick = () => { set({ on: true, mode: (L.recolor && L.recolor.on && L.recolor.mode) || 'tint', color: x.dataset.c }); UI.openRecolor(L); });
  bindColor('rcC', () => (L.recolor || r).color, c => set({ on: true, mode: (L.recolor && L.recolor.on && L.recolor.mode) || 'tint', color: c }), 'Photo color');
  if ($('rcC2')) bindColor('rcC2', () => (L.recolor || r).color2, c => set({ color2: c }), 'Shadow color');
  bindRange('rcA', v => set({ on: true, mode: (L.recolor && L.recolor.on && L.recolor.mode) || 'tint', amount: v / 100 }), '%');
}, 'el:recolor');

/* ---------- crop panel (Canva style) ---------- */
UI.cropBar = (show, slidersOnly) => {
  let bar = $('cropBar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'cropBar'; $('stage').appendChild(bar); }
  document.body.classList.toggle('cropping', !!show);
  if (!show) { bar.hidden = true; return; }
  const cs = Tools.cs; if (!cs) return;
  const zf = cs.im.k / Math.max(1e-9, csKmin(cs, cs.fr, cs.im.a));
  const deg = Math.round(cs.im.a / DEG);
  if (slidersOnly && !bar.hidden) { const z = $('crZ'); if (z) { z.value = Math.min(5, zf); $('crZo').textContent = Math.round(zf * 100) + '%'; } return; }
  bar.hidden = false;
  bar.innerHTML = `<div class="crTop"><button class="crX" id="crCancel" aria-label="Cancel crop"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button><b>Crop</b><button class="crReset" id="crReset">Reset</button><button class="crDone" id="crDone"><svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>Done</button></div>
    <div class="crRatios">${CROP_RATIOS.map(([v, l]) => `<button data-r="${v}" class="${String(cs.ratio) === String(v) ? 'on' : ''}">${ratioIcon(v)}<span>${l}</span></button>`).join('')}</div>
    <label class="crRow"><span>Straighten</span><input type="range" id="crS" min="-45" max="45" step="1" value="${deg}"><b id="crSo">${deg}°</b></label>
    <label class="crRow"><span>Zoom</span><input type="range" id="crZ" min="1" max="5" step="0.01" value="${Math.min(5, zf)}"><b id="crZo">${Math.round(zf * 100)}%</b></label>`;
  $('crCancel').onclick = () => Tools.cropCancel();
  $('crDone').onclick = () => Tools.cropDone();
  $('crReset').onclick = () => Tools.cropReset();
  bar.querySelectorAll('[data-r]').forEach(b => b.onclick = () => Tools.cropRatio(b.dataset.r === 'free' || b.dataset.r === 'orig' ? b.dataset.r : +b.dataset.r));
  $('crS').oninput = e => { const v = +e.target.value; $('crSo').textContent = v + '°'; Tools.cropStraighten(v); UI.cropBar(true, true); };
  $('crS').onchange = () => { cs.kBase = cs.im.k; csFrameView(cs); };
  $('crZ').onchange = () => csFrameView(cs);
  $('crZ').oninput = e => { const v = +e.target.value; $('crZo').textContent = Math.round(v * 100) + '%'; Tools.cropZoom(v); };
};
function ratioIcon(v) {
  if (v === 'free') return '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  if (v === 'orig') return '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-4-8 7"/></svg>';
  const r = +v, w = r >= 1 ? 16 : 16 * r, h = r >= 1 ? 16 / r : 16;
  return `<svg viewBox="0 0 24 24"><rect x="${12 - w / 2}" y="${12 - h / 2}" width="${w}" height="${h}" rx="2"/></svg>`;
}
UI.placeCtxBar = () => {
  UI.placeElBar();
  const L = curLayer(), d = Tools.drag;
  const busy = d && /^(move|scale|sx|sy|rot|pan|marquee|lasso|shape|grad|hint|crop)/.test(d.kind);
  const show = S.doc && L && L.visible && S.tool === 'move' && !busy && !(typeof stroke !== 'undefined' && stroke) && !gesture;
  if (!show) { ctxBar.hidden = true; if (!ctxMenu.hidden && (!L || busy)) ctxMenu.hidden = true; return; }
  const ls = selLayers(), many = ls.length > 1, grouped = many && ls.every(l => l.group && l.group === ls[0].group);
  const key = [L.id, L.locked, ls.length, grouped, Tools.multiMode].join('|');
  if (ctxFor !== key) {
    ctxFor = key;
    const b = (k, label, cls = '') => `<button data-ca="${k}" class="${cls}" title="${label}" aria-label="${label}">${sv(CI[k === 'lock' && L.locked ? 'unlock' : k])}</button>`;
    const tb = (k, label) => `<button data-ca="${k}" class="txt">${label}</button>`;
    const sep = '<span class="sep"></span>';
    if (L.locked) ctxBar.innerHTML = b('lock', 'Unlock', 'on') + b('dup', 'Duplicate') + b('more', 'More');
    else if (many && !grouped) ctxBar.innerHTML = tb('group', 'Group') + sep + b('dup', 'Duplicate') + b('del', 'Delete', 'dan') + sep + (Tools.multiMode ? tb('multiDone', 'Done') : b('more', 'More'));
    else ctxBar.innerHTML = (grouped ? tb('ungroup', 'Ungroup') + sep : '') + b('dup', 'Duplicate') + b('del', 'Delete', 'dan') + b('lock', 'Lock') + sep + b('fwd', 'Bring forward') + b('back', 'Send backward') + sep + b('more', 'More');
    ctxBar.querySelectorAll('[data-ca]').forEach(btn => {
      btn.onpointerdown = e => e.stopPropagation();
      btn.onclick = e => {
        e.stopPropagation();
        const k = btn.dataset.ca;
        if (k === 'more') { const r = btn.getBoundingClientRect(), s = $('stage').getBoundingClientRect(); UI.openCtxMenu(r.left - s.left + r.width / 2, r.bottom - s.top + 6, true); }
        else { ctxMenu.hidden = true; layerAction(k); ctxFor = null; }
      };
    });
  }
  // position: centred above the element, or below it when there's no room
  ctxBar.hidden = false;
  const bb = selBox(ls), cs = [toScreen(bb.x0, bb.y0), toScreen(bb.x1, bb.y1)], xs = cs.map(p => p.x), ys = cs.map(p => p.y);
  const vw = view.clientWidth, vh = view.clientHeight, bw = ctxBar.offsetWidth || 300, bh = ctxBar.offsetHeight || 50;
  let x = (Math.min(...xs) + Math.max(...xs)) / 2, y = Math.min(...ys) - bh - 46;
  if (y < 8) y = Math.max(...ys) + 26;
  if (y + bh > vh - 8) y = clamp(Math.min(...ys) + 12, 8, vh - bh - 8);
  x = clamp(x, bw / 2 + 8, vw - bw / 2 - 8);
  ctxBar.style.left = x + 'px'; ctxBar.style.top = y + 'px';
};

UI.openCtxMenu = (x, y, fromBar) => {
  const L = curLayer();
  const it = (k, label, kbd = '', cls = '') => `<button data-cm="${k}" class="${cls}">${sv(CI[k] || CI.more)}<span>${label}</span>${kbd ? `<kbd>${kbd}</kbd>` : ''}</button>`;
  let h = '';
  if (L) {
    const ls = selLayers(), many = ls.length > 1, grouped = many && ls.every(l => l.group && l.group === ls[0].group);
    h += many && !grouped ? it('group', 'Group', 'Ctrl+G') : grouped ? it('ungroup', 'Ungroup', 'Ctrl+Shift+G') : '';
    if (ls.length === 2 && !ls.some(l => l.bstep)) h += it('blend2', 'Blend these two');
    h += it('selmulti', 'Select multiple') + '<hr>';
    h += it('copy', 'Copy', 'Ctrl+C') + it('paste', 'Paste', 'Ctrl+V') + it('dup', 'Duplicate', 'Ctrl+J') + it('del', 'Delete', 'Del', 'dan') + '<hr>';
    h += it('front', 'Bring to front', 'Ctrl+Shift+]') + it('fwd', 'Bring forward', 'Ctrl+]') + it('back', 'Send backward', 'Ctrl+[') + it('bottom', 'Send to back', 'Ctrl+Shift+[') + '<hr>';
    h += it('flipH', 'Flip horizontal') + it('flipV', 'Flip vertical') + it('center', 'Center on page') + it('lock', L.locked ? 'Unlock' : 'Lock') + '<hr>';
    if (L.type === 'text') h += it('text', 'Edit text & font') + it('color', 'Text color');
    if (L.type === 'shape') h += it('color', 'Fill color');
    if (L.type === 'raster') h += it('cut', 'Remove background') + it('crop', 'Crop photo') + it('recolor', 'Change photo color') + it('adj', 'Adjust, blur & grain');
    h += it('persp', 'Perspective / distort');
    h += it('fx', 'Effects: shadow, outline, blur, grain') + it('layers', 'Show in Layers');
  } else h += it('paste', 'Paste', 'Ctrl+V');
  ctxMenu.innerHTML = h;
  ctxMenu.hidden = false;
  const s = $('stage').getBoundingClientRect(), mw = ctxMenu.offsetWidth, mh = ctxMenu.offsetHeight;
  ctxMenu.style.left = clamp(fromBar ? x - mw / 2 : x, 8, s.width - mw - 8) + 'px';
  ctxMenu.style.top = clamp(y, 8, Math.max(8, s.height - mh - 8)) + 'px';
  ctxMenu.querySelectorAll('[data-cm]').forEach(btn => {
    btn.onpointerdown = e => e.stopPropagation();
    btn.onclick = e => { e.stopPropagation(); ctxMenu.hidden = true; layerAction(btn.dataset.cm); ctxFor = null; markDirty(true); };
  });
};
// close the menu when tapping elsewhere
document.addEventListener('pointerdown', e => { if (!ctxMenu.hidden && !ctxMenu.contains(e.target) && !ctxBar.contains(e.target)) ctxMenu.hidden = true; }, true);
// right-click (laptop): select what's under the pointer and open the menu there
view.addEventListener('contextmenu', e => {
  e.preventDefault();
  if (!S.doc) return;
  const p = localPt(e), d = toDoc(p.x, p.y), hit = hitLayer(d.x, d.y);
  if (hit) { S.doc.selId = hit.id; S.editMask = false; }
  if (S.tool !== 'move') UI.setTool('move');
  UI.refreshAll();
  UI.openCtxMenu(p.x, p.y, false);
});


/* ---------- install the app ---------- */
UI.isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
UI.canOfferInstall = () => !UI.isInstalled() && window.self === window.top;
UI.installApp = async () => {
  if (UI.isInstalled()) { toast('You\'re already using the installed app'); return; }
  if (window.self !== window.top) {
    UI.openSheet('Install Prelinify', b => { b.innerHTML = `<p>To install Prelinify on your phone, open it in Chrome at:</p><p><b>inyangjoel.github.io/prelinify</b></p><p class="hint">Apps can't be installed from inside the Claude window.</p>`; }, 'install');
    return;
  }
  const ev = window.__installPrompt;
  if (ev) {
    ev.prompt();
    try { const r = await ev.userChoice; if (r && r.outcome === 'accepted') toast('Installing…'); } catch (e) { }
    window.__installPrompt = null;
    return;
  }
  // Chrome didn't offer its prompt (common right after uninstalling): show the manual way
  const ios = /iPhone|iPad/i.test(navigator.userAgent);
  UI.openSheet('Install Prelinify', b => {
    b.innerHTML = ios
      ? `<ol style="padding-left:20px;line-height:1.7"><li>Tap the <b>Share</b> button in Safari.</li><li>Choose <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>.</li></ol>`
      : `<ol style="padding-left:20px;line-height:1.7"><li>Tap Chrome's menu <b>⋮</b> (top right).</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b>.</li><li>If Chrome asks, choose <b>Install</b> (not "Create shortcut").</li></ol>
         <p class="hint">Just uninstalled it? Chrome sometimes hides the option for a few minutes. Close every Prelinify tab, reopen the site in Chrome and try again.</p>`;
  }, 'install');
};

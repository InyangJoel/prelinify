/* Prelinify — background removal ("Cutout") */
'use strict';

const Cutout = { engine: 'auto', busy: false };

/* ===== Quick engine: color-model segmentation + edge-aware refinement (runs offline) ===== */
function srgbToLab(r, g, b) {
  const f = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const R = f(r), G = f(g), B = f(b);
  let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, y = R * 0.2126 + G * 0.7152 + B * 0.0722, z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const h = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  x = h(x); y = h(y); z = h(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
function kmeans(lab, idx, K, init) {
  const n = idx.length;
  if (!n) return init || new Float32Array(K * 3);
  const C = new Float32Array(K * 3);
  if (init) C.set(init);
  else for (let k = 0; k < K; k++) { const p = idx[Math.floor((k + 0.5) / K * n)] * 3; C[k * 3] = lab[p]; C[k * 3 + 1] = lab[p + 1]; C[k * 3 + 2] = lab[p + 2]; }
  const sum = new Float64Array(K * 3), cnt = new Uint32Array(K);
  for (let it = 0; it < 8; it++) {
    sum.fill(0); cnt.fill(0);
    for (let i = 0; i < n; i++) {
      const p = idx[i] * 3; let best = 0, bd = 1e18;
      for (let k = 0; k < K; k++) { const d0 = lab[p] - C[k * 3], d1 = lab[p + 1] - C[k * 3 + 1], d2 = lab[p + 2] - C[k * 3 + 2], d = d0 * d0 + d1 * d1 + d2 * d2; if (d < bd) { bd = d; best = k; } }
      sum[best * 3] += lab[p]; sum[best * 3 + 1] += lab[p + 1]; sum[best * 3 + 2] += lab[p + 2]; cnt[best]++;
    }
    for (let k = 0; k < K; k++) if (cnt[k]) { C[k * 3] = sum[k * 3] / cnt[k]; C[k * 3 + 1] = sum[k * 3 + 1] / cnt[k]; C[k * 3 + 2] = sum[k * 3 + 2] / cnt[k]; }
  }
  return C;
}
function minDist(lab, p, C) {
  let bd = 1e18;
  for (let k = 0; k < C.length; k += 3) { const d0 = lab[p] - C[k], d1 = lab[p + 1] - C[k + 1], d2 = lab[p + 2] - C[k + 2], d = d0 * d0 + d1 * d1 + d2 * d2; if (d < bd) bd = d; }
  return Math.sqrt(bd);
}
function sampleIdx(arr, max) {
  if (arr.length <= max) return Uint32Array.from(arr);
  const out = new Uint32Array(max), step = arr.length / max;
  for (let i = 0; i < max; i++) out[i] = arr[Math.floor(i * step)];
  return out;
}
/* separable box mean with clamped edges */
function boxMean(src, w, h, r) {
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h), k = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const o = y * w; let acc = 0;
    for (let x = -r; x <= r; x++) acc += src[o + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[o + x] = acc / k;
      acc += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / k;
      acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}
function guidedFilter(I, p, w, h, r, eps) {
  const n = w * h, Ip = new Float32Array(n), II = new Float32Array(n);
  for (let i = 0; i < n; i++) { Ip[i] = I[i] * p[i]; II[i] = I[i] * I[i]; }
  const mI = boxMean(I, w, h, r), mP = boxMean(p, w, h, r), mIp = boxMean(Ip, w, h, r), mII = boxMean(II, w, h, r);
  const a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) { const v = mII[i] - mI[i] * mI[i]; a[i] = (mIp[i] - mI[i] * mP[i]) / (v + eps); b[i] = mP[i] - a[i] * mI[i]; }
  const ma = boxMean(a, w, h, r), mb = boxMean(b, w, h, r), q = new Float32Array(n);
  for (let i = 0; i < n; i++) q[i] = ma[i] * I[i] + mb[i];
  return q;
}

async function initialSeg(src, prog, hints, prev) {
  const W = src.width, H = src.height;
  const sc = Math.min(1, 448 / Math.max(W, H)), sw = Math.max(8, Math.round(W * sc)), sh = Math.max(8, Math.round(H * sc));
  const sm = mkCanvas(sw, sh), sx = sm.getContext('2d');
  sx.imageSmoothingQuality = 'high'; sx.drawImage(src, 0, 0, sw, sh);
  const d = sx.getImageData(0, 0, sw, sh).data, n = sw * sh;
  const lab = new Float32Array(n * 3), alpha = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const [l, a, b] = srgbToLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); lab[i * 3] = l; lab[i * 3 + 1] = a; lab[i * 3 + 2] = b; alpha[i] = d[i * 4 + 3]; }
  prog && prog('Reading the photo', 0.15); await new Promise(r => setTimeout(r, 0));
  // user scribbles: green = keep, red = remove
  let keep = null, rem = null, nKeep = 0, nRem = 0;
  if (hints) {
    const hc = mkCanvas(sw, sh), hx = hc.getContext('2d'); hx.drawImage(hints, 0, 0, sw, sh);
    const hd = hx.getImageData(0, 0, sw, sh).data; keep = new Uint8Array(n); rem = new Uint8Array(n);
    for (let i = 0; i < n; i++) if (hd[i * 4 + 3] > 60) { if (hd[i * 4 + 1] > hd[i * 4]) { keep[i] = 1; nKeep++; } else { rem[i] = 1; nRem++; } }
  }
  // previous cutout: corrections build on it instead of starting over
  let prevA = null;
  if (prev) {
    const pc = mkCanvas(sw, sh), px = pc.getContext('2d'); px.drawImage(prev, 0, 0, sw, sh);
    const pd = px.getImageData(0, 0, sw, sh).data; prevA = new Float32Array(n);
    for (let i = 0; i < n; i++) prevA[i] = pd[i * 4 + 3] / 255;
  }

  const B = Math.max(2, Math.round(Math.min(sw, sh) * 0.012));
  const border = [], center = [];
  const cx = sw / 2, cy = sh / 2, rx = sw * 0.34, ry = sh * 0.4;
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const i = y * sw + x;
    if (alpha[i] < 20) continue;
    if ((x < B || y < B || x >= sw - B || y >= sh - B) && !(keep && keep[i])) border.push(i);
    if (rem && rem[i]) border.push(i);
    if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) center.push(i);
  }
  // colors the user marked: anything close to a "remove" color stops counting as subject, and vice versa
  const pick = m => { const a = []; if (m) for (let i = 0; i < n; i++) if (m[i]) a.push(i); return a; };
  const remC = nRem > 10 ? kmeans(lab, sampleIdx(pick(rem), 2000), 3) : null;
  const keepC = nKeep > 10 ? kmeans(lab, sampleIdx(pick(keep), 2000), 3) : null;
  const nearRem = i => remC && minDist(lab, i * 3, remC) < 11 && !(keepC && minDist(lab, i * 3, keepC) < 8);
  const nearKeep = i => keepC && minDist(lab, i * 3, keepC) < 11 && !(remC && minDist(lab, i * 3, remC) < 8);
  const KB = hints ? 7 : 5;
  if (prevA) { for (let i = 0; i < n; i++) if (prevA[i] < 0.3 && !(keep && keep[i]) && !nearKeep(i)) border.push(i); }
  let bgC = kmeans(lab, sampleIdx(border, 4000), KB);
  let fgSeed = center.filter(i => minDist(lab, i * 3, bgC) > 14 && !(rem && rem[i]));
  if (fgSeed.length < 40) fgSeed = center;
  if (prevA) { const f = []; for (let i = 0; i < n; i++) if (prevA[i] > 0.7 && !(rem && rem[i]) && !nearRem(i)) f.push(i); if (f.length > 40) fgSeed = Array.from(sampleIdx(f, 3000)); }
  if (nKeep > 20) { const k = []; for (let i = 0; i < n; i++) if (keep[i]) k.push(i); fgSeed = Array.from(sampleIdx(k, 1200)).concat(Array.from(sampleIdx(fgSeed, 3000))); }
  let fgC = kmeans(lab, sampleIdx(fgSeed, 4000), hints ? 7 : 5);

  const score = new Float32Array(n), isBg = new Uint8Array(n), stack = new Int32Array(n);
  const label = new Int32Array(n);
  for (let it = 0; it < 4; it++) {
    for (let i = 0; i < n; i++) {
      if (alpha[i] < 20) { score[i] = 0; continue; }
      const db = minDist(lab, i * 3, bgC), df = minDist(lab, i * 3, fgC);
      score[i] = db / (db + df + 1e-6);
    }
    const s2 = boxMean(score, sw, sh, 1);
    // subjects usually sit in the middle: nudge central pixels toward foreground
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const e = ((x - cx) / (sw * 0.42)) ** 2 + ((y - cy) / (sh * 0.5)) ** 2;
      if (e < 1) s2[y * sw + x] += 0.12 * (1 - e);
    }
    if (prevA) for (let i = 0; i < n; i++) s2[i] += nearRem(i) ? -0.2 : nearKeep(i) ? 0.2 : 0.36 * (prevA[i] - 0.5);
    if (hints) for (let i = 0; i < n; i++) { if (keep[i]) s2[i] = 1.5; else if (rem[i]) s2[i] = -1; }
    // flood background in from the edges through background-like pixels
    isBg.fill(0); let sp = 0;
    const seed = i => { if (!isBg[i] && s2[i] < 0.5) { isBg[i] = 1; stack[sp++] = i; } };
    // portraits and products often touch the bottom edge, so only seed its outer parts
    for (let x = 0; x < sw; x++) { seed(x); if (x < sw * 0.18 || x > sw * 0.82) seed((sh - 1) * sw + x); }
    for (let y = 0; y < sh; y++) { seed(y * sw); seed(y * sw + sw - 1); }
    if (rem) for (let i = 0; i < n; i++) if (rem[i]) seed(i);
    while (sp) {
      const i = stack[--sp], x = i % sw, y = (i - x) / sw;
      if (x > 0) seed(i - 1); if (x < sw - 1) seed(i + 1); if (y > 0) seed(i - sw); if (y < sh - 1) seed(i + sw);
    }
    // keep meaningful foreground pieces only
    label.fill(0); const sizes = [0]; let L = 0;
    for (let i = 0; i < n; i++) {
      if (isBg[i] || label[i]) continue;
      L++; let cnt = 0; sp = 0; stack[sp++] = i; label[i] = L;
      while (sp) {
        const j = stack[--sp]; cnt++;
        const x = j % sw, y = (j - x) / sw;
        const push = k => { if (!isBg[k] && !label[k]) { label[k] = L; stack[sp++] = k; } };
        if (x > 0) push(j - 1); if (x < sw - 1) push(j + 1); if (y > 0) push(j - sw); if (y < sh - 1) push(j + sw);
      }
      sizes.push(cnt);
    }
    const big = Math.max(...sizes), minSize = Math.max(n * 0.004, big * 0.12);
    const hasKeep = new Uint8Array(sizes.length);
    if (keep) for (let i = 0; i < n; i++) if (keep[i] && label[i]) hasKeep[label[i]] = 1;
    for (let i = 0; i < n; i++) if (!isBg[i] && sizes[label[i]] < minSize && !hasKeep[label[i]]) isBg[i] = 1;
    const bgI = [], fgI = [];
    for (let i = 0; i < n; i++) if (alpha[i] >= 20) (isBg[i] ? bgI : fgI).push(i);
    if (!fgI.length) break;
    bgC = kmeans(lab, sampleIdx(bgI, 4000), KB, bgC);
    fgC = kmeans(lab, sampleIdx(fgI, 4000), fgC.length / 3, fgC);
    prog && prog('Finding the subject', 0.25 + it * 0.15); await new Promise(r => setTimeout(r, 0));
  }

  if (hints) for (let i = 0; i < n; i++) { if (keep[i]) isBg[i] = 0; else if (rem[i]) isBg[i] = 1; }
  return { isBg, sw, sh, n, lab, alpha, keep, rem, prevA, d, keepC, remC };
}

/* ---- v2 refinement: Gaussian color models + edge-aware (guided) filtering ---- */
function fitGMM(lab, idx, K) {
  const C = kmeans(lab, idx, K), n = idx.length, comps = [];
  const asg = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const p = idx[i] * 3; let best = 0, bd = 1e18; for (let k = 0; k < K; k++) { const a = lab[p] - C[k * 3], b = lab[p + 1] - C[k * 3 + 1], c = lab[p + 2] - C[k * 3 + 2], d = a * a + b * b + c * c; if (d < bd) { bd = d; best = k; } } asg[i] = best; }
  for (let k = 0; k < K; k++) {
    let cnt = 0, m0 = 0, m1 = 0, m2 = 0;
    for (let i = 0; i < n; i++) if (asg[i] === k) { const p = idx[i] * 3; m0 += lab[p]; m1 += lab[p + 1]; m2 += lab[p + 2]; cnt++; }
    if (cnt < 4) continue;
    m0 /= cnt; m1 /= cnt; m2 /= cnt;
    let c00 = 0, c01 = 0, c02 = 0, c11 = 0, c12 = 0, c22 = 0;
    for (let i = 0; i < n; i++) if (asg[i] === k) { const p = idx[i] * 3, a = lab[p] - m0, b = lab[p + 1] - m1, c = lab[p + 2] - m2; c00 += a * a; c01 += a * b; c02 += a * c; c11 += b * b; c12 += b * c; c22 += c * c; }
    const r = 6; c00 = c00 / cnt + r; c11 = c11 / cnt + r; c22 = c22 / cnt + r; c01 /= cnt; c02 /= cnt; c12 /= cnt;
    const det = c00 * (c11 * c22 - c12 * c12) - c01 * (c01 * c22 - c12 * c02) + c02 * (c01 * c12 - c11 * c02);
    if (!(det > 0)) continue;
    const id = 1 / det;
    comps.push({ w: cnt / n, m: [m0, m1, m2], ld: Math.log(det),
      i: [(c11 * c22 - c12 * c12) * id, (c02 * c12 - c01 * c22) * id, (c01 * c12 - c02 * c11) * id, (c00 * c22 - c02 * c02) * id, (c02 * c01 - c00 * c12) * id, (c00 * c11 - c01 * c01) * id] });
  }
  return comps;
}
function gmmLL(g, l0, l1, l2) {
  let mx = -1e30; const v = [];
  for (const c of g) {
    const a = l0 - c.m[0], b = l1 - c.m[1], d = l2 - c.m[2], I = c.i;
    const q = a * (I[0] * a + I[1] * b + I[2] * d) + b * (I[1] * a + I[3] * b + I[4] * d) + d * (I[2] * a + I[4] * b + I[5] * d);
    const t = Math.log(c.w) - 0.5 * c.ld - 0.5 * q; v.push(t); if (t > mx) mx = t;
  }
  let s = 0; for (const t of v) s += Math.exp(t - mx);
  return mx + Math.log(s || 1e-30);
}
/* guided filter with a color (RGB) guide: smooths p while following edges in the photo */
function guidedColor(R, G, B, p, w, h, r, eps) {
  const n = w * h, bm = a => boxMean(a, w, h, r), mul = (a, b) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = a[i] * b[i]; return o; };
  const mR = bm(R), mG = bm(G), mB = bm(B), mP = bm(p);
  const mRp = bm(mul(R, p)), mGp = bm(mul(G, p)), mBp = bm(mul(B, p));
  const vRR = bm(mul(R, R)), vRG = bm(mul(R, G)), vRB = bm(mul(R, B)), vGG = bm(mul(G, G)), vGB = bm(mul(G, B)), vBB = bm(mul(B, B));
  const aR = new Float32Array(n), aG = new Float32Array(n), aB = new Float32Array(n), bb = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const cR = mRp[i] - mR[i] * mP[i], cG = mGp[i] - mG[i] * mP[i], cB = mBp[i] - mB[i] * mP[i];
    const s00 = vRR[i] - mR[i] * mR[i] + eps, s01 = vRG[i] - mR[i] * mG[i], s02 = vRB[i] - mR[i] * mB[i];
    const s11 = vGG[i] - mG[i] * mG[i] + eps, s12 = vGB[i] - mG[i] * mB[i], s22 = vBB[i] - mB[i] * mB[i] + eps;
    const i00 = s11 * s22 - s12 * s12, i01 = s02 * s12 - s01 * s22, i02 = s01 * s12 - s02 * s11;
    const i11 = s00 * s22 - s02 * s02, i12 = s02 * s01 - s00 * s12, i22 = s00 * s11 - s01 * s01;
    const det = s00 * i00 + s01 * i01 + s02 * i02 || 1e-12;
    const a0 = (i00 * cR + i01 * cG + i02 * cB) / det, a1 = (i01 * cR + i11 * cG + i12 * cB) / det, a2 = (i02 * cR + i12 * cG + i22 * cB) / det;
    aR[i] = a0; aG[i] = a1; aB[i] = a2; bb[i] = mP[i] - a0 * mR[i] - a1 * mG[i] - a2 * mB[i];
  }
  const maR = bm(aR), maG = bm(aG), maB = bm(aB), mb = bm(bb), q = new Float32Array(n);
  for (let i = 0; i < n; i++) q[i] = maR[i] * R[i] + maG[i] * G[i] + maB[i] * B[i] + mb[i];
  return q;
}
function rgbPlanes(c) {
  const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, n = w * h;
  const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n), A = new Float32Array(n);
  for (let i = 0; i < n; i++) { R[i] = d[i * 4] / 255; G[i] = d[i * 4 + 1] / 255; B[i] = d[i * 4 + 2] / 255; A[i] = d[i * 4 + 3] / 255; }
  return { R, G, B, A };
}
async function quickMatte(src, prog, hints, prev) {
  const W = src.width, H = src.height;
  const g = await initialSeg(src, prog, hints, prev);
  const { sw, sh, n, lab, alpha, keep, rem, prevA, d } = g;
  let isBg = g.isBg;
  const R = new Float32Array(n), Gc = new Float32Array(n), Bc = new Float32Array(n);
  for (let i = 0; i < n; i++) { R[i] = d[i * 4] / 255; Gc[i] = d[i * 4 + 1] / 255; Bc[i] = d[i * 4 + 2] / 255; }
  const P = new Float32Array(n), stack = new Int32Array(n), lbl = new Int32Array(n);
  const Bd = Math.max(2, Math.round(Math.min(sw, sh) * 0.008));
  const cx = sw / 2, cy = sh / 2;
  let Pf = null;
  for (let it = 0; it < 3; it++) {
    prog && prog('Modelling subject and background colors', 0.55 + it * 0.1); await new Promise(r => setTimeout(r, 0));
    const fgI = [], bgI = [];
    for (let i = 0; i < n; i++) if (alpha[i] >= 20) (isBg[i] ? bgI : fgI).push(i);
    if (fgI.length < 30 || bgI.length < 30) break;
    const gF = fitGMM(lab, sampleIdx(fgI, 5000), 6), gB = fitGMM(lab, sampleIdx(bgI, 5000), 6);
    if (!gF.length || !gB.length) break;
    for (let i = 0; i < n; i++) {
      if (alpha[i] < 20) { P[i] = 0; continue; }
      const p = i * 3, dl = gmmLL(gF, lab[p], lab[p + 1], lab[p + 2]) - gmmLL(gB, lab[p], lab[p + 1], lab[p + 2]);
      let v = 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, dl * 0.5))));
      // keep the previous decision as a gentle prior, so the subject doesn't flicker between passes
      v = 0.72 * v + 0.28 * (isBg[i] ? 0 : 1);
      if (prevA) v = 0.8 * v + 0.2 * prevA[i];
      const x = i % sw, y = (i - x) / sw, e = ((x - cx) / (sw * 0.45)) ** 2 + ((y - cy) / (sh * 0.52)) ** 2;
      if (e < 1) v += 0.05 * (1 - e);
      P[i] = v;
    }
    Pf = guidedColor(R, Gc, Bc, P, sw, sh, Math.max(4, Math.round(Math.max(sw, sh) / 40)), 0.003);
    for (let i = 0; i < n; i++) {
      const x = i % sw, y = (i - x) / sw;
      if ((x < Bd || y < Bd || x >= sw - Bd || (y >= sh - Bd && (x < sw * 0.18 || x > sw * 0.82))) && !(keep && keep[i])) Pf[i] = Math.min(Pf[i], 0.2);
      if (keep && keep[i]) Pf[i] = 1; else if (rem && rem[i]) Pf[i] = 0;
    }
    // background = connected to the edges through background-like pixels, plus clearly-background holes
    const nb = new Uint8Array(n); let sp = 0;
    const seed = i => { if (!nb[i] && Pf[i] < 0.5) { nb[i] = 1; stack[sp++] = i; } };
    for (let x = 0; x < sw; x++) { seed(x); if (x < sw * 0.18 || x > sw * 0.82) seed((sh - 1) * sw + x); }
    for (let y = 0; y < sh; y++) { seed(y * sw); seed(y * sw + sw - 1); }
    if (rem) for (let i = 0; i < n; i++) if (rem[i]) seed(i);
    while (sp) { const i = stack[--sp], x = i % sw, y = (i - x) / sw; if (x > 0) seed(i - 1); if (x < sw - 1) seed(i + 1); if (y > 0) seed(i - sw); if (y < sh - 1) seed(i + sw); }
    // interior holes (e.g. the gap between an arm and the body)
    lbl.fill(0); let L = 0; const hs = [0], hmean = [0];
    for (let i = 0; i < n; i++) {
      if (nb[i] || Pf[i] >= 0.32 || lbl[i]) continue;
      L++; let cnt = 0, sum = 0; sp = 0; stack[sp++] = i; lbl[i] = L;
      while (sp) { const j = stack[--sp]; cnt++; sum += Pf[j]; const x = j % sw, y = (j - x) / sw; const push = k => { if (!nb[k] && !lbl[k] && Pf[k] < 0.32) { lbl[k] = L; stack[sp++] = k; } }; if (x > 0) push(j - 1); if (x < sw - 1) push(j + 1); if (y > 0) push(j - sw); if (y < sh - 1) push(j + sw); }
      hs.push(cnt); hmean.push(sum / cnt);
    }
    for (let i = 0; i < n; i++) if (lbl[i] && hs[lbl[i]] > n * 0.0015 && hmean[lbl[i]] < 0.22 && !(keep && keep[i])) nb[i] = 1;
    // drop small floating bits
    lbl.fill(0); L = 0; const sizes = [0], hasKeep = [0];
    for (let i = 0; i < n; i++) {
      if (nb[i] || lbl[i]) continue;
      L++; let cnt = 0, hk = 0; sp = 0; stack[sp++] = i; lbl[i] = L;
      while (sp) { const j = stack[--sp]; cnt++; if (keep && keep[j]) hk = 1; const x = j % sw, y = (j - x) / sw; const push = k => { if (!nb[k] && !lbl[k]) { lbl[k] = L; stack[sp++] = k; } }; if (x > 0) push(j - 1); if (x < sw - 1) push(j + 1); if (y > 0) push(j - sw); if (y < sh - 1) push(j + sw); }
      sizes.push(cnt); hasKeep.push(hk);
    }
    const big = Math.max(0, ...sizes), minSize = Math.max(n * 0.003, big * 0.1);
    for (let i = 0; i < n; i++) if (!nb[i] && sizes[lbl[i]] < minSize && !hasKeep[lbl[i]]) nb[i] = 1;
    if (keep) for (let i = 0; i < n; i++) if (keep[i]) nb[i] = 0;
    isBg = nb;
  }

  // final edge at higher resolution: color-guided upsampling, then a crisp but anti-aliased edge
  prog && prog('Sharpening edges', 0.88); await new Promise(r => setTimeout(r, 0));
  const bm = mkCanvas(sw, sh), bx = bm.getContext('2d'), bid = bx.createImageData(sw, sh);
  for (let i = 0; i < n; i++) { bid.data[i * 4] = bid.data[i * 4 + 1] = bid.data[i * 4 + 2] = 255; bid.data[i * 4 + 3] = isBg[i] ? 0 : 255; }
  bx.putImageData(bid, 0, 0);
  const ms = Math.min(1, 960 / Math.max(W, H)), mw = Math.max(8, Math.round(W * ms)), mh = Math.max(8, Math.round(H * ms));
  const mid = mkCanvas(mw, mh), mx = mid.getContext('2d'); mx.imageSmoothingQuality = 'high'; mx.drawImage(src, 0, 0, mw, mh);
  const up = mkCanvas(mw, mh), ux = up.getContext('2d'); ux.imageSmoothingQuality = 'high'; ux.drawImage(bm, 0, 0, mw, mh);
  const ud = ux.getImageData(0, 0, mw, mh).data, N = mw * mh, Pm = new Float32Array(N);
  for (let i = 0; i < N; i++) Pm[i] = ud[i * 4 + 3] / 255;
  const pl = rgbPlanes(mid);
  let q = guidedColor(pl.R, pl.G, pl.B, Pm, mw, mh, Math.max(3, Math.round(Math.max(mw, mh) / 120)), 0.002);
  q = guidedColor(pl.R, pl.G, pl.B, q, mw, mh, Math.max(2, Math.round(Math.max(mw, mh) / 300)), 0.0006);
  const out = mkCanvas(mw, mh), ox = out.getContext('2d'), oid = ox.createImageData(mw, mh);
  for (let i = 0; i < N; i++) {
    const t = Math.min(1, Math.max(0, (q[i] - 0.22) / 0.56)), a = t * t * (3 - 2 * t);
    oid.data[i * 4] = oid.data[i * 4 + 1] = oid.data[i * 4 + 2] = 255; oid.data[i * 4 + 3] = a * pl.A[i] * 255;
  }
  ox.putImageData(oid, 0, 0);
  const full = mkCanvas(W, H), fx = full.getContext('2d');
  fx.imageSmoothingQuality = 'high'; fx.drawImage(out, 0, 0, W, H);
  return full;
}

/* edge color cleanup: replaces background color bleeding into soft edges with the subject's own nearby colors */
function decontaminate(src, matte) {
  const W = src.width, H = src.height, ms = Math.min(1, 1024 / Math.max(W, H));
  const mw = Math.max(4, Math.round(W * ms)), mh = Math.max(4, Math.round(H * ms));
  const S0 = mkCanvas(mw, mh), sx = S0.getContext('2d'); sx.imageSmoothingQuality = 'high'; sx.drawImage(src, 0, 0, mw, mh);
  const A0 = mkCanvas(mw, mh), ax = A0.getContext('2d'); ax.imageSmoothingQuality = 'high'; ax.drawImage(matte, 0, 0, mw, mh);
  const ad = ax.getImageData(0, 0, mw, mh).data;
  // solid subject only
  const F = mkCanvas(mw, mh), fx = F.getContext('2d'), fd = sx.getImageData(0, 0, mw, mh);
  for (let i = 0; i < ad.length; i += 4) if (ad[i + 3] < 235) fd.data[i + 3] = 0;
  fx.putImageData(fd, 0, 0);
  const r = Math.max(1.5, mw / 220);
  const b1 = blurCanvas(F, r).getContext('2d').getImageData(0, 0, mw, mh).data;
  const b2 = blurCanvas(F, r * 4).getContext('2d').getImageData(0, 0, mw, mh).data;
  const E = mkCanvas(mw, mh), ex = E.getContext('2d'), ed = ex.createImageData(mw, mh);
  for (let i = 0; i < ad.length; i += 4) {
    const a = ad[i + 3] / 255;
    if (a <= 0.02 || a >= 0.92) continue;
    const src2 = b1[i + 3] > 10 ? b1 : b2[i + 3] > 4 ? b2 : null;
    if (!src2) continue;
    ed.data[i] = src2[i]; ed.data[i + 1] = src2[i + 1]; ed.data[i + 2] = src2[i + 2];
    ed.data[i + 3] = 255 * Math.pow(1 - a, 0.75) * 0.95;
  }
  ex.putImageData(ed, 0, 0);
  const out = cloneCanvas(src), ox = out.getContext('2d');
  ox.imageSmoothingQuality = 'high'; ox.drawImage(E, 0, 0, W, H);
  return out;
}
Cutout.clean = true;
Cutout.applyClean = L => {
  if (!L._origCanvas) L._origCanvas = L.canvas;
  L.canvas = Cutout.clean && L._matte ? decontaminate(L._origCanvas, L._matte) : L._origCanvas;
};


/* ===== AI engine: open-source IS-Net model (needs the installed app / normal browser tab) ===== */
let aiModule = null;
async function aiMatte(src, prog) {
  if (!aiModule) {
    prog && prog('Loading AI model (first time only)…', 0.05);
    aiModule = await Promise.race([
      import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1/+esm'),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 25000))
    ]);
  }
  const removeBackground = aiModule.removeBackground || (aiModule.default && aiModule.default.removeBackground) || aiModule.default;
  if (typeof removeBackground !== 'function') throw new Error('AI module missing');
  const blob = await new Promise(r => src.toBlob(r, 'image/png'));
  const res = await removeBackground(blob, {
    model: 'isnet_fp16', output: { format: 'image/png', type: 'mask' },
    progress: (k, c, t) => prog && prog(k.startsWith('fetch') ? 'Downloading AI model…' : 'Cutting out with AI…', t ? c / t : 0.5)
  });
  const url = URL.createObjectURL(res);
  try {
    const im = await loadImg(url);
    const W = src.width, H = src.height, c = mkCanvas(W, H), x = c.getContext('2d');
    x.drawImage(im, 0, 0, W, H);
    const id = x.getImageData(0, 0, W, H), dd = id.data;
    let opaque = true;
    for (let i = 3; i < dd.length; i += 4000) if (dd[i] < 250) { opaque = false; break; }
    for (let i = 0; i < dd.length; i += 4) {
      const a = opaque ? dd[i] : dd[i + 3];
      dd[i] = dd[i + 1] = dd[i + 2] = 255; dd[i + 3] = a;
    }
    x.putImageData(id, 0, 0);
    return c;
  } finally { URL.revokeObjectURL(url); }
}
const inClaude = () => window.self !== window.top;

/* ===== Photoroom engine: Photoroom's own cutout model through their API (your key, ~$0.02 per photo) ===== */
const PR_KEY = 'prelinify-photoroom-key';
Cutout.prKey = () => { try { return localStorage.getItem(PR_KEY) || ''; } catch (e) { return ''; } };
Cutout.setPrKey = k => { try { k ? localStorage.setItem(PR_KEY, k) : localStorage.removeItem(PR_KEY); } catch (e) { } };
async function photoroomMatte(src, prog) {
  const key = Cutout.prKey();
  if (!key) throw new Error('Add your Photoroom API key first');
  prog && prog('Sending photo to Photoroom…', 0.3);
  const blob = await new Promise(r => src.toBlob(r, 'image/jpeg', 0.95));
  const fd = new FormData();
  fd.append('image_file', blob, 'photo.jpg');
  fd.append('format', 'png');
  let res;
  try { res = await fetch('https://sdk.photoroom.com/v1/segment', { method: 'POST', headers: { 'x-api-key': key }, body: fd }); }
  catch (e) { throw new Error('Could not reach Photoroom. Check your internet connection.'); }
  if (!res.ok) {
    const why = res.status === 401 || res.status === 403 ? 'Photoroom did not accept your API key' : res.status === 402 ? 'Your Photoroom API credits have run out' : 'Photoroom returned error ' + res.status;
    throw new Error(why);
  }
  prog && prog('Cutout received', 0.85);
  const url = URL.createObjectURL(await res.blob());
  try {
    const im = await loadImg(url);
    const W = src.width, H = src.height, c = mkCanvas(W, H), x = c.getContext('2d');
    x.drawImage(im, 0, 0, W, H);
    const id = x.getImageData(0, 0, W, H), d = id.data;
    for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = 255; }
    x.putImageData(id, 0, 0);
    return c;
  } finally { URL.revokeObjectURL(url); }
}

/* ===== edge controls: smooth + shrink/grow ===== */
function processEdges(raw, smooth, shift) {
  if (!smooth && !shift) return cloneCanvas(raw);
  const W = raw.width, H = raw.height, k = Math.max(W, H) / 1000;
  const r = (smooth * 4 + Math.abs(shift) * 5) * k;
  const b = r > 0.3 ? blurCanvas(raw, r) : cloneCanvas(raw);
  const x = b.getContext('2d'), id = x.getImageData(0, 0, W, H), d = id.data;
  const c = 0.5 - shift * 0.38, s = 0.05 + smooth * 0.42, lo = c - s, hi = c + s;
  const lut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) lut[i] = 255 * Math.min(1, Math.max(0, (i / 255 - lo) / (hi - lo)));
  for (let i = 3; i < d.length; i += 4) d[i] = lut[d[i]];
  x.putImageData(id, 0, 0);
  return b;
}

/* ===== flow ===== */
Cutout.run = async (L, engine) => {
  L = L || curLayer();
  if (!L) return;
  if (L.type !== 'raster') { UI.confirm(`Background removal works on photos. Rasterize "${L.name}" first?`, 'Rasterize', () => { rasterize(L); Cutout.run(L, engine); }); return; }
  if (Cutout.busy) return;
  Cutout.busy = true;
  S.doc.selId = L.id;
  engine = engine || Cutout.engine;
  const usePR = engine === 'photoroom' || (engine === 'auto' && !inClaude() && !!Cutout.prKey());
  const useAI = engine === 'ai' || (engine === 'auto' && !inClaude() && !usePR);
  let note = '';
  UI.openSheet('Remove background', b => {
    b.innerHTML = `<p id="cutMsg" style="margin:6px 0">Starting…</p><div style="height:6px;background:var(--panel2);border-radius:3px;overflow:hidden"><i id="cutBar" style="display:block;height:100%;width:5%;background:var(--acc);transition:width .2s"></i></div>`;
  }, 'cutout');
  const prog = (msg, f) => { const m = $('cutMsg'), bar = $('cutBar'); if (m) m.textContent = msg; if (bar) bar.style.width = Math.round(Math.max(0.05, Math.min(1, f)) * 100) + '%'; };
  let matte = null, used = 'quick';
  try {
    if (usePR) {
      if (inClaude()) note = 'The Photoroom engine works in the installed app only. Quick cutout was used here.';
      else {
        try { matte = await photoroomMatte(L._origCanvas || L.canvas, prog); used = 'photoroom'; L._aiMatte = matte; }
        catch (e) { note = e.message + '.'; }
        if (!matte) {
          try { matte = await aiMatte(L._origCanvas || L.canvas, prog); used = 'ai'; L._aiMatte = matte; } catch (e2) { }
          note += matte ? ' Used the free AI cutout instead.' : ' Used the Quick cutout instead.';
        }
      }
    } else if (useAI) {
      try { matte = await aiMatte(L._origCanvas || L.canvas, prog); used = 'ai'; L._aiMatte = matte; }
      catch (e) { note = 'AI model could not load (it needs internet the first time), so Quick cutout was used.'; }
    } else if (engine === 'auto' && inClaude()) {
      note = 'Quick cutout. For AI-quality cutouts on hair and busy backgrounds, use the installed app.';
    }
    if (!matte) matte = await quickMatte(L._origCanvas || L.canvas, prog);
    pushHistory();
    L._matte = matte; L._hints = null; L._baseMatte = null;
    if (used === 'quick') L._aiMatte = null;
    L.mask = processEdges(matte, 0.1, 0);
    Cutout.applyClean(L);
    L.maskOn = true;
    L._cut = { smooth: 0.1, shift: 0, engine: used };
    S.editMask = false;
    markDirty(); UI.refreshAll();
    Cutout.panel(L, note);
  } catch (e) {
    console.error(e);
    UI.closeSheet(); toast('Background removal failed: ' + e.message, 3000);
  } finally { Cutout.busy = false; }
};

Cutout.findBg = L => S.doc.layers.find(x => x.cutBgOf === L.id);
Cutout.setBackground = (L, kind, color) => {
  pushHistory();
  const old = Cutout.findBg(L);
  if (old) S.doc.layers.splice(layerIndex(old), 1);
  if (kind === 'none') { markDirty(); UI.refreshAll(); return; }
  let B;
  if (kind === 'blur') {
    B = baseLayer('raster', 'Blurred background');
    Object.assign(B, { x: L.x, y: L.y, sx: L.sx, sy: L.sy, rot: L.rot });
    B.canvas = blurCanvas(L._origCanvas || L.canvas, Math.max(6, Math.max(L.canvas.width, L.canvas.height) / 90));
    B.sx *= 1.04; B.sy *= 1.04;
  } else {
    B = shapeLayer('rect', S.doc.w, S.doc.h, S.doc.w / 2, S.doc.h / 2);
    Object.assign(B, { name: 'Background color', fill: color, fillOn: true, strokeW: 0, grad: kind === 'grad', color2: kind === 'grad' ? S.bg : color, gradAngle: 90 });
  }
  B.cutBgOf = L.id;
  S.doc.layers.splice(layerIndex(L), 0, B);
  markDirty(); UI.refreshAll();
};
const SHADOWS = {
  none: null,
  soft: { on: true, color: '#000000', alpha: 0.45, blur: 40, dist: 16, angle: 90 },
  hard: { on: true, color: '#000000', alpha: 0.6, blur: 6, dist: 14, angle: 120 },
  float: { on: true, color: '#000000', alpha: 0.35, blur: 70, dist: 55, angle: 90 }
};

Cutout.panel = (L, note) => {
  UI.openSheet('Cutout — ' + L.name, b => {
    const c = L._cut || { smooth: 0.15, shift: 0, engine: 'quick' };
    const bgL = Cutout.findBg(L);
    const curBg = !bgL ? 'none' : bgL.type === 'raster' ? 'blur' : bgL.grad ? 'grad' : bgL.fill === '#ffffff' ? 'white' : 'color';
    const shKey = !L.fx.shadow.on ? 'none' : Object.keys(SHADOWS).find(k => SHADOWS[k] && SHADOWS[k].blur === L.fx.shadow.blur && SHADOWS[k].dist === L.fx.shadow.dist) || 'custom';
    const olKey = !L.fx.stroke.on ? 'none' : L.fx.stroke.color === '#ffffff' ? 'white' : 'black';
    const segB = (id, items, cur) => `<div class="btns" id="${id}" style="margin:4px 0 10px">${items.map(([v, l]) => `<button class="btn sm ${v === cur ? 'pri' : ''}" data-v="${v}">${l}</button>`).join('')}</div>`;
    b.innerHTML = `${note ? `<p class="hint">${esc(note)}</p>` : ''}
      <div class="sec">Fix the cutout</div>
      <p class="hint" style="margin-top:0">Smart brushes: scribble roughly over what to keep and what to remove, and the cutout recalculates. Erase and Restore paint exactly where you touch.</p>
      <div class="btns"><button class="btn pri" id="ctKeep">Smart keep</button><button class="btn pri" id="ctRemove">Smart remove</button><button class="btn" id="ctErase">Erase</button><button class="btn" id="ctRestore">Restore</button><button class="btn" id="ctCompare">Hold to compare</button></div>
      <div class="sec">Edges</div>
      ${slider('ctSmooth', 'Smooth', 0, 1, 0.01, c.smooth)}${slider('ctShift', 'Shrink ↔ Grow', -1, 1, 0.01, c.shift)}
      ${check('ctClean', 'Clean edge colors (removes background halo)', Cutout.clean)}
      <p class="hint">Set edges before touching up. Changing them redoes the edge.</p>
      <div class="sec">Background</div>${segB('ctBg', [['none', 'Transparent'], ['white', 'White'], ['color', 'Color…'], ['grad', 'Gradient'], ['blur', 'Blurred photo']], curBg)}
      <div class="sec">Shadow</div>${segB('ctSh', [['none', 'None'], ['soft', 'Soft'], ['hard', 'Hard'], ['float', 'Floating']], shKey)}
      <div class="sec">Outline</div>${segB('ctOl', [['none', 'None'], ['white', 'White sticker'], ['black', 'Black']], olKey)}
      <div class="sec">Engine</div>
      <div class="btns"><button class="btn sm pri" id="ctRedoP">Redo with Photoroom</button><button class="btn sm" id="ctRedoA">Redo with AI</button><button class="btn sm" id="ctRedoQ">Redo with Quick</button><button class="btn sm" id="ctKey">${Cutout.prKey() ? 'Photoroom key ✓' : 'Add Photoroom key'}</button></div>
      <p class="hint">Last cutout: ${{ photoroom: 'Photoroom', ai: 'AI', quick: 'Quick' }[c.engine] || 'Quick'}. Photoroom gives the same result as the Photoroom app, using your own API key (about $0.02 per photo). AI is free and good. Quick works offline. Photoroom and AI run in the installed app.</p>
      <div class="btns"><button class="btn pri" id="ctDone">Done</button><button class="btn" id="ctApply">Apply to pixels</button><button class="btn dan" id="ctUndo">Remove cutout</button></div>`;
    let t = null;
    const reedge = () => { clearTimeout(t); t = setTimeout(() => { if (!L._matte) return; pushHistory('cutedge' + L.id); L.mask = processEdges(L._matte, c.smooth, c.shift); L._cut = c; markDirty(); }, 60); };
    bindRange('ctSmooth', v => { c.smooth = v; reedge(); });
    bindRange('ctShift', v => { c.shift = v; reedge(); });
    if (!L._matte) { $('ctSmooth').disabled = $('ctShift').disabled = true; }
    $('ctClean').onchange = e => { Cutout.clean = e.target.checked; pushHistory(); Cutout.applyClean(L); markDirty(); };
    const refine = mode => {
      UI.closeSheet(); UI.setTool('brush');
      Cutout.setMode(L, mode);
      toast({ keep: 'Smart keep: scribble over the person or product', remove: 'Smart remove: scribble over background bits that stayed', erase: 'Erase: paint over leftover background', restore: 'Restore: paint to bring parts back' }[mode], 2600);
    };
    $('ctKeep').onclick = () => refine('keep');
    $('ctRemove').onclick = () => refine('remove');
    $('ctErase').onclick = () => refine('erase');
    $('ctRestore').onclick = () => refine('restore');
    const cmp = $('ctCompare');
    cmp.onpointerdown = () => { L.maskOn = false; markDirty(); };
    cmp.onpointerup = cmp.onpointerleave = cmp.onpointercancel = () => { L.maskOn = true; markDirty(); };
    $('ctBg').querySelectorAll('button').forEach(x => x.onclick = () => {
      const v = x.dataset.v;
      if (v === 'color') openColor(S.fg === '#000000' ? '#f2c94c' : S.fg, col => { const B = Cutout.findBg(L); if (B && B.type === 'shape' && !B.grad) { pushHistory('cutbg'); B.fill = B.color2 = col; markDirty(); } else Cutout.setBackground(L, 'color', col); }, 'Background color');
      else Cutout.setBackground(L, v, v === 'white' ? '#ffffff' : S.fg);
      Cutout.panel(L);
    });
    $('ctSh').querySelectorAll('button').forEach(x => x.onclick = () => {
      pushHistory(); const v = SHADOWS[x.dataset.v];
      if (v) L.fx.shadow = Object.assign({}, v); else L.fx.shadow.on = false;
      markDirty(); Cutout.panel(L);
    });
    $('ctOl').querySelectorAll('button').forEach(x => x.onclick = () => {
      pushHistory(); const v = x.dataset.v;
      if (v === 'none') L.fx.stroke.on = false;
      else L.fx.stroke = { on: true, color: v === 'white' ? '#ffffff' : '#000000', width: Math.max(6, Math.round(Math.max(S.doc.w, S.doc.h) / 90)) };
      markDirty(); Cutout.panel(L);
    });
    $('ctRedoQ').onclick = () => Cutout.run(L, 'quick');
    $('ctRedoP').onclick = () => { if (inClaude()) { toast('The Photoroom engine runs in the installed app. Pages inside Claude can only use Quick.', 3800); return; } if (!Cutout.prKey()) { Cutout.keySheet(L); return; } Cutout.run(L, 'photoroom'); };
    $('ctKey').onclick = () => Cutout.keySheet(L);
    $('ctRedoA').onclick = () => { if (inClaude()) { toast('AI cutout runs in the installed app. Inside Claude, only Quick is available.', 3500); return; } Cutout.run(L, 'ai'); };
    $('ctDone').onclick = () => { UI.closeSheet(); UI.setTool('move'); };
    $('ctApply').onclick = () => {
      pushHistory();
      const cv = cloneCanvas(L.canvas), x = cv.getContext('2d');
      x.globalCompositeOperation = 'destination-in'; x.drawImage(L.mask, 0, 0, cv.width, cv.height);
      L.canvas = cv; L.mask = null; L._matte = null; L._origCanvas = null; S.editMask = false;
      UI.closeSheet(); markDirty(); UI.refreshAll(); toast('Cutout applied to the pixels');
    };
    $('ctUndo').onclick = () => { pushHistory(); if (L._origCanvas) L.canvas = L._origCanvas; L._origCanvas = null; L.mask = null; L._matte = null; S.editMask = false; const B = Cutout.findBg(L); if (B) S.doc.layers.splice(layerIndex(B), 1); UI.closeSheet(); markDirty(); UI.refreshAll(); };
  }, 'cutout');
};

/* ===== touch-up modes ===== */
Cutout.setMode = (L, mode) => {
  Tools.cutoutRefine = L.id;
  if (mode === 'keep' || mode === 'remove') { Tools.hintMode = mode; S.editMask = false; if (S.opt.brush.size < 30) S.opt.brush.size = 40; }
  else { Tools.hintMode = null; S.editMask = true; S.fg = mode === 'erase' ? '#000000' : '#ffffff'; UI.renderSwatches(); }
  UI.renderOpts(); markDirty(true);
};
Cutout.paintHint = (L, a, b) => {
  if (!L._hints) L._hints = mkCanvas(L.canvas.width, L.canvas.height);
  const x = L._hints.getContext('2d'), w = Math.max(2, S.opt.brush.size / Math.max(0.01, Math.abs(L.sx)));
  x.lineCap = x.lineJoin = 'round'; x.lineWidth = w;
  const path = () => { x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x + 0.01, b.y); };
  x.globalCompositeOperation = 'destination-out'; path(); x.stroke();
  x.globalCompositeOperation = 'source-over'; x.strokeStyle = Tools.hintMode === 'keep' ? '#00d65a' : '#ff2d3d'; path(); x.stroke();
  markDirty(true);
};
Cutout.recompute = async L => {
  if (Cutout.busy || !L._hints) return;
  Cutout.busy = true;
  toast('Updating cutout…', 1200);
  try {
    let matte;
    if (L._aiMatte) {
      // AI result stays; scribbles force keep/remove on top of it
      matte = cloneCanvas(L._aiMatte);
      const x = matte.getContext('2d'), h = L._hints, hd = h.getContext('2d').getImageData(0, 0, h.width, h.height).data;
      const keepC = mkCanvas(h.width, h.height), remC = mkCanvas(h.width, h.height);
      const kd = keepC.getContext('2d').createImageData(h.width, h.height), rd = remC.getContext('2d').createImageData(h.width, h.height);
      for (let i = 0; i < hd.length; i += 4) if (hd[i + 3] > 60) { const t = hd[i + 1] > hd[i] ? kd : rd; t.data[i] = t.data[i + 1] = t.data[i + 2] = 255; t.data[i + 3] = 255; }
      keepC.getContext('2d').putImageData(kd, 0, 0); remC.getContext('2d').putImageData(rd, 0, 0);
      x.drawImage(keepC, 0, 0); x.globalCompositeOperation = 'destination-out'; x.drawImage(remC, 0, 0);
    } else {
      if (!L._baseMatte) L._baseMatte = L._matte;
      matte = await quickMatte(L._origCanvas || L.canvas, null, L._hints, L._baseMatte);
    }
    pushHistory();
    L._matte = matte;
    const c = L._cut || { smooth: 0.15, shift: 0 };
    L.mask = processEdges(matte, c.smooth, c.shift);
    Cutout.applyClean(L);
    markDirty();
  } finally { Cutout.busy = false; }
};

/* ===== Photoroom key settings ===== */
Cutout.keySheet = L => {
  UI.openSheet('Photoroom engine', b => {
    const has = !!Cutout.prKey();
    b.innerHTML = `<p style="margin:4px 0 10px">Use Photoroom's own background remover inside Prelinify. Results match the Photoroom app.</p>
      <ol class="hint" style="padding-left:18px;margin:0 0 10px"><li>Create a free account at photoroom.com/api and copy your API key from the dashboard.</li><li>Paste it below. It's saved only on this device and sent only to Photoroom.</li><li>Each cutout costs about $0.02 from your Photoroom API plan. New accounts get free test images.</li></ol>
      <div class="row"><input type="password" id="prKey" placeholder="${has ? 'Key saved. Paste a new one to replace it' : 'Paste your Photoroom API key'}" autocomplete="off" style="flex:1"></div>
      <div class="btns"><button class="btn pri" id="prSave">Save key</button>${has ? '<button class="btn dan" id="prDel">Remove key</button>' : ''}<button class="btn" id="prBack">Back</button></div>
      <p class="hint">Works in the installed app. Inside Claude, pages can't contact other websites, so the Quick cutout is used there.</p>`;
    $('prSave').onclick = () => { const v = $('prKey').value.trim(); if (!v) { toast('Paste your key first'); return; } Cutout.setPrKey(v); toast('Photoroom key saved'); if (L && L.mask) Cutout.panel(L); else UI.closeSheet(); };
    if ($('prDel')) $('prDel').onclick = () => { Cutout.setPrKey(''); toast('Key removed'); Cutout.keySheet(L); };
    $('prBack').onclick = () => { if (L && L.mask) Cutout.panel(L); else UI.closeSheet(); };
  }, 'prkey');
};

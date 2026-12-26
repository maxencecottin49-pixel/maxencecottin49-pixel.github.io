/* Plateau — Planches : mise en page automatique des images et captures du moodboard */
'use strict';

const BOARD_FORMATS = {
  '169': { label: '16:9', w: 1920, h: 1080 },
  a4: { label: 'A4 paysage', w: 1754, h: 1240 },
  a4p: { label: 'A4 portrait', w: 1240, h: 1754 },
  sq: { label: 'Carré', w: 1440, h: 1440 },
  story: { label: 'Story 9:16', w: 1080, h: 1920 }
};
const BOARD_LAYOUTS = [['layered', 'Imbriqué'], ['collage', 'Collage'], ['mosaic', 'Mosaïque'], ['grid', 'Grille'], ['hero', 'Vedette'], ['film', 'Pellicule']];
const BOARD_BGS = ['#ffffff', '#ece9e2', '#2b2b2b', '#000000'];

function newBoard(name) {
  return { id: uid('b'), name: name || 'Planche', format: '169', layout: 'layered', edge: true, seed: 7, styled: 2, bg: '#ffffff', gap: 12, showTitle: true, captions: false, items: [] };
}

/* ---- Calcul des cadres ---- */
const Layout = {
  // Collage : découpe asymétrique de la page ; chaque case suit le format de son image, le reste devient de l'air
  collage(items, X, Y, W, H, g, seed = 1) {
    if (!items.length) return [];
    // Plusieurs compositions essayées : on garde la plus pleine et la moins rognée
    let best = null;
    for (let i = 0; i < 28; i++) { const t = Layout._collage(items, X, Y, W, H, g, seed * 31 + i * 7919); if (!best || t.bad < best.bad) best = t; }
    return best.out;
  },
  _collage(items, X, Y, W, H, g, seed) {
    const n = items.length;
    const rnd = rng(seed), minSide = Math.min(W, H) * (n > 9 ? 0.09 : 0.14);
    const hero = items.findIndex((it) => it.im);
    const wt = items.map((it, i) => it.weight || (!it.im ? 0.5 : i === hero ? 2.4 + rnd() * 0.8 : 0.65 + rnd() * 0.9));
    const sum = (a, b) => wt.slice(a, b).reduce((s, x) => s + x, 0);
    const natural = (a, b) => { let row = 0, col = 0; for (let i = a; i < b; i++) { row += items[i].ar; col += 1 / items[i].ar; } return [row, 1 / col]; };
    const cost = (a, b, w, hh) => {
      if (w < minSide || hh < minSide) return 9;
      const ar = w / hh;
      if (b - a === 1) return Math.abs(Math.log(ar / items[a].ar));
      const [r, c] = natural(a, b);
      return 0.55 * Math.min(Math.abs(Math.log(ar / r)), Math.abs(Math.log(ar / c)));
    };
    const out = [];
    (function part(a, b, x, y, w, hh, depth) {
      if (b - a === 1) { out.push({ it: items[a], x, y, w, h: hh }); return; }
      let best = null;
      for (const vert of [true, false]) for (let k = a + 1; k < b; k++) {
        let r = clamp(sum(a, k) / sum(a, b), 0.2, 0.8);
        if (Math.abs(r - 0.5) < 0.07) r += r < 0.5 ? -0.09 : 0.09; // jamais moitié-moitié
        const s1 = vert ? (w - g) * r : (hh - g) * r, s2 = (vert ? w : hh) - g - s1;
        const c = vert ? cost(a, k, s1, hh) + cost(k, b, s2, hh) : cost(a, k, w, s1) + cost(k, b, w, s2);
        if (!best || c < best.c - 1e-6) best = { c, k, vert, s1, s2 };
      }
      const { k, vert, s1, s2 } = best, swap = depth > 0 && rnd() < 0.45;
      const A = [a, k], B = [k, b];
      const [first, second] = swap ? [B, A] : [A, B], [l1, l2] = swap ? [s2, s1] : [s1, s2];
      if (vert) { part(first[0], first[1], x, y, l1, hh, depth + 1); part(second[0], second[1], x + l1 + g, y, l2, hh, depth + 1); }
      else { part(first[0], first[1], x, y, w, l1, depth + 1); part(second[0], second[1], x, y + l1 + g, w, l2, depth + 1); }
    })(0, n, X, Y, W, H, 0);
    // Une image ne se laisse rogner que d’environ un quart : sinon elle se cale dans un coin de sa case
    let bad = 0;
    for (const r of out) {
      if (r.it.title) continue;
      const m = Math.log(r.w / r.h / r.it.ar), lim = r.it.im ? 0.3 : 0.5, area = (r.w * r.h) / (W * H);
      bad += Math.min(Math.abs(m), lim) * area * 0.6;
      if (Math.abs(m) <= lim) continue;
      bad += (1 - Math.exp(-(Math.abs(m) - lim))) * area * 2.2;
      const ar = r.it.ar * Math.exp(Math.sign(m) * lim);
      const nw = Math.min(r.w, r.h * ar), nh = nw / ar;
      r.x += (r.w - nw) * (rnd() < 0.5 ? 0 : 1); r.y += (r.h - nh) * (rnd() < 0.55 ? 0 : 1);
      r.w = nw; r.h = nh;
    }
    // Hiérarchie : une image vedette bien visible, un titre lisible
    const H0 = out.find((r) => r.it === items[hero]), T = out.find((r) => r.it.title);
    if (H0 && n > 2) bad += Math.max(0, 0.3 - (H0.w * H0.h) / (W * H)) * 3;
    if (T) bad += Math.max(0, 0.2 - Math.min(T.w, T.h * 2.2) / Math.min(W, H)) * 4;
    return { out, bad };
  },
  // Grille : nombre de colonnes qui colle le mieux au format moyen des images
  grid(items, X, Y, W, H, g) {
    const n = items.length; if (!n) return [];
    const avg = Math.exp(items.reduce((s, it) => s + Math.log(it.ar), 0) / n);
    let best = 1, score = Infinity;
    for (let c = 1; c <= n; c++) {
      const r = Math.ceil(n / c), cw = (W - g * (c - 1)) / c, chh = (H - g * (r - 1)) / r;
      const s = Math.abs(Math.log(cw / chh / avg)) + (c * r - n) * 0.35;
      if (s < score) { score = s; best = c; }
    }
    const c = best, r = Math.ceil(n / c), cw = (W - g * (c - 1)) / c, chh = (H - g * (r - 1)) / r;
    return items.map((it, i) => {
      const row = Math.floor(i / c), inRow = row === r - 1 ? n - row * c : c;
      const off = (W - (inRow * cw + (inRow - 1) * g)) / 2; // dernière rangée centrée
      return { it, x: X + off + (i % c) * (cw + g), y: Y + row * (chh + g), w: cw, h: chh };
    });
  },
  // Mosaïque : rangées justifiées qui remplissent la page en respectant les formats
  mosaic(items, X, Y, W, H, g) {
    const n = items.length; if (!n) return [];
    let best = null;
    for (let r = 1; r <= n; r++) {
      const rows = splitRows(items, r);
      const hs = rows.map((row) => (W - g * (row.length - 1)) / row.reduce((s, it) => s + it.ar, 0));
      const total = hs.reduce((a, b) => a + b, 0) + g * (rows.length - 1);
      const s = Math.abs(Math.log(total / H));
      if (!best || s < best.s) best = { s, rows, hs, total };
    }
    const k = (H - g * (best.rows.length - 1)) / (best.total - g * (best.rows.length - 1));
    const out = []; let y = Y;
    best.rows.forEach((row, ri) => {
      const rh = best.hs[ri] * k, sum = row.reduce((s, it) => s + it.ar, 0), free = W - g * (row.length - 1);
      let x = X;
      for (const it of row) { const w = free * it.ar / sum; out.push({ it, x, y, w, h: rh }); x += w + g; }
      y += rh + g;
    });
    return out;
  },
  // Vedette : la première image en grand, les autres autour
  hero(items, X, Y, W, H, g) {
    if (items.length < 2) return Layout.grid(items, X, Y, W, H, g);
    const [first, ...rest] = items;
    if (W >= H) {
      const hw = Math.round((W - g) * (rest.length > 4 ? 0.58 : 0.64));
      return [{ it: first, x: X, y: Y, w: hw, h: H }, ...Layout.grid(rest, X + hw + g, Y, W - hw - g, H, g)];
    }
    const hh = Math.round((H - g) * 0.58);
    return [{ it: first, x: X, y: Y, w: W, h: hh }, ...Layout.grid(rest, X, Y + hh + g, W, H - hh - g, g)];
  },
  // Pellicule : bandes de photogrammes 16:9
  film(items, X, Y, W, H, g) {
    const n = items.length; if (!n) return [];
    let best = null;
    for (let c = 1; c <= n; c++) {
      const r = Math.ceil(n / c), fw = (W - g * (c - 1)) / c, stripH = fw / 1.78 * 1.36;
      const fit = Math.min(1, (H - g * (r - 1)) / (stripH * r));
      const area = fw * fit * fw * fit / 1.78 * n;
      if (!best || area > best.area) best = { c, r, fw: fw * fit, area };
    }
    const { c, r, fw } = best, fh = fw / 1.78, strip = fh * 1.36;
    const totalH = r * strip + g * (r - 1), y0 = Y + (H - totalH) / 2;
    const out = [];
    items.forEach((it, i) => {
      const row = Math.floor(i / c), col = i % c, inRow = Math.min(c, n - row * c);
      const rowW = inRow * fw + (inRow - 1) * g, x0 = X + (W - rowW) / 2;
      out.push({ it, x: x0 + col * (fw + g), y: y0 + row * (strip + g) + (strip - fh) / 2, w: fw, h: fh, strip: { y: y0 + row * (strip + g), h: strip, x: x0 - g / 2, w: rowW + g } });
    });
    return out;
  }
};
function rng(seed) { let a = (seed * 2654435761) >>> 0 || 1; return () => { a ^= a << 13; a >>>= 0; a ^= a >> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; }
/* Cadrage intelligent : centre de gravité des détails (contours et couleurs vives) */
const FocusCache = new WeakMap();
function focusOf(im) {
  if (FocusCache.has(im)) return FocusCache.get(im);
  let f = { x: 0.5, y: 0.45 };
  try {
    const N = 40, c = document.createElement('canvas'); c.width = c.height = N;
    const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(im, 0, 0, N, N);
    const d = ctx.getImageData(0, 0, N, N).data, L = new Float32Array(N * N), S = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) { const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2]; L[i] = 0.299 * r + 0.587 * gg + 0.114 * b; S[i] = Math.max(r, gg, b) - Math.min(r, gg, b); }
    let sx = 0, sy = 0, sw = 0;
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = y * N + x, e = Math.abs(L[i + 1] - L[i - 1]) + Math.abs(L[i + N] - L[i - N]) + S[i] * 0.35;
      const w = e * e; sx += w * x; sy += w * y; sw += w;
    }
    if (sw > 0) f = { x: 0.5 + (sx / sw / (N - 1) - 0.5) * 0.85, y: 0.45 + (sy / sw / (N - 1) - 0.45) * 0.85 };
  } catch { /* image d'un site qui bloque la lecture : centre */ }
  FocusCache.set(im, f);
  return f;
}
function splitRows(items, r) {
  const total = items.reduce((s, it) => s + it.ar, 0), target = total / r, rows = [[]];
  let acc = 0;
  items.forEach((it, i) => {
    const left = items.length - i, rowsLeft = r - rows.length;
    if (rows[rows.length - 1].length && rowsLeft > 0 && (acc + it.ar / 2 > target || left <= rowsLeft)) { rows.push([]); acc = 0; }
    rows[rows.length - 1].push(it); acc += it.ar;
  });
  return rows;
}
function lum(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return 1;
  const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

/* ---- Images ---- */
const BoardImg = new Map();
async function boardImage(src) {
  if (BoardImg.has(src)) return BoardImg.get(src);
  const pr = new Promise((res) => {
    const im = new Image();
    if (/^https?:/.test(src)) im.crossOrigin = 'anonymous';
    im.onload = () => res(im); im.onerror = () => res(null);
    im.src = src;
  });
  BoardImg.set(src, pr);
  return pr;
}
async function boardSrc(it) {
  if (it.path) { let u = Bridge.urlFor(it.path); if (!u) { await Bridge.hydrate([it.path]); u = Bridge.urlFor(it.path); } return u; }
  if (it.kind === 'clip') return it.poster || '';
  return it.url || '';
}

/* Clips joués en boucle par-dessus la planche (le canvas garde leur image de début) */
function clipOverlays(box, canvas) {
  const live = new Map();
  return {
    sync(rects) {
      const k = canvas.clientWidth / canvas.width || 0, ox = canvas.offsetLeft, oy = canvas.offsetTop, seen = new Set();
      for (const r of rects) {
        const it = r.it.src; if (it.kind !== 'clip') continue;
        seen.add(it.id);
        let o = live.get(it.id);
        if (!o) { const L = clipLoop(it); if (!L) continue; o = { L, el: h('div', { class: 'bd-clip' }, L.el) }; live.set(it.id, o); box.append(o.el); }
        Object.assign(o.el.style, { left: ox + r.x * k + 'px', top: oy + r.y * k + 'px', width: r.w * k + 'px', height: r.h * k + 'px' });
        // L'iframe couvre la case comme l'image (pas de bandes noires)
        const ar = o.L.el.tagName === 'IFRAME' ? 16 / 9 : r.it.ar || 16 / 9, cw = r.w * k, chh = r.h * k, w = Math.max(cw, chh * ar), hh = w / ar;
        Object.assign(o.L.el.style, { width: w + 'px', height: Math.max(hh, chh) + 'px', left: (cw - w) / 2 + 'px', top: (chh - Math.max(hh, chh)) / 2 + 'px' });
      }
      for (const [id, o] of live) if (!seen.has(id)) { o.L.stop(); o.el.remove(); live.delete(id); }
    },
    stop() { for (const o of live.values()) { o.L.stop(); o.el.remove(); } live.clear(); }
  };
}

/* ---- Catégories du moodboard ---- */
const MOOD_CATS = ['Inspiration', 'Tenues', 'Colorimétrie', 'Plans', 'Décors', 'Lumière', 'Accessoires'];
const catOf = (it) => it.cat || 'Inspiration';
function moodCats(p) { return [...new Set([...MOOD_CATS, ...(p.boards || []).filter((x) => x.cat && x.cat !== '*').map((x) => x.cat), ...p.inspirations.map(catOf)])]; }
/* Range une image dans une catégorie (crée sa planche si besoin) */
function moodSetCat(p, it, cat) {
  it.cat = cat;
  p.boards = p.boards || [];
  let bd = p.boards.find((x) => x.cat === cat);
  if (!bd) { bd = Object.assign(newBoard(cat), { cat }); p.boards.push(bd); }
  if (bd.excluded) bd.excluded = bd.excluded.filter((id) => id !== it.id);
  save(p);
  return bd;
}

/* ---- Palette : couleurs dominantes des images (k-moyennes) ---- */
const PaletteCache = new Map();
function extractPalette(images, k = 6) {
  const c = document.createElement('canvas'); c.width = c.height = 48;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const px = [];
  for (const im of images) {
    try {
      ctx.clearRect(0, 0, 48, 48); ctx.drawImage(im, 0, 0, 48, 48);
      const d = ctx.getImageData(0, 0, 48, 48).data;
      for (let i = 0; i < d.length; i += 12) if (d[i + 3] > 200) px.push([d[i], d[i + 1], d[i + 2]]);
    } catch { /* image d'un site qui bloque la lecture : ignorée */ }
  }
  return kmeansColors(px, k);
}
function kmeansColors(px, k) {
  if (px.length < k * 4) return [];
  px.sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]));
  let cs = Array.from({ length: k }, (_, i) => px[Math.floor(((i + 0.5) * px.length) / k)].slice()), groups = [];
  for (let n = 0; n < 8; n++) {
    groups = cs.map(() => [0, 0, 0, 0]);
    for (const q of px) {
      let bi = 0, bd = Infinity;
      for (let j = 0; j < cs.length; j++) { const d = (q[0] - cs[j][0]) ** 2 + (q[1] - cs[j][1]) ** 2 + (q[2] - cs[j][2]) ** 2; if (d < bd) { bd = d; bi = j; } }
      const g = groups[bi]; g[0] += q[0]; g[1] += q[1]; g[2] += q[2]; g[3]++;
    }
    cs = groups.map((g, j) => (g[3] ? [g[0] / g[3], g[1] / g[3], g[2] / g[3]] : cs[j]));
  }
  const hex = (v) => '#' + v.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
  return cs.map((v, j) => ({ c: hex(v), n: groups[j][3], l: 0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2] })).filter((x) => x.n > px.length * 0.02).sort((a, b) => a.l - b.l).map((x) => x.c);
}

function hexRGB(c) { const n = parseInt(String(c).replace('#', ''), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function mixPalette(colorLists, favImages, k = 8) {
  const px = [];
  for (const cols of colorLists) for (const c of cols) if (/^#?[0-9a-f]{6}$/i.test(c)) for (let i = 0; i < 40; i++) px.push(hexRGB(c));
  const fromFav = favImages.length ? extractPalette(favImages, 8) : [];
  for (const c of fromFav) for (let i = 0; i < 60; i++) px.push(hexRGB(c));
  return kmeansColors(px, Math.min(k, Math.max(3, Math.round(px.length / 40))));
}

/* Placement libre : positions en fractions de la zone (x, y, largeur) ; la hauteur suit le format de l'image */
function freeRects(items, X, Y, W, H, b) {
  b.pos = b.pos || {};
  return items.map((it, i) => {
    let q = b.pos[it.src.id];
    if (!q) { q = { x: 0.05 + (i % 6) * 0.06, y: 0.05 + (i % 6) * 0.06, w: 0.3, z: boardTopZ(b) + 1 }; b.pos[it.src.id] = q; }
    if (q.z == null) q.z = i;
    const w = q.w * W;
    return { it, x: X + q.x * W, y: Y + q.y * H, w, h: q.h ? q.h * H : w / it.ar, z: q.z ?? i };
  }).sort((a, c) => a.z - c.z);
}
const boardTopZ = (b) => Math.max(0, ...Object.values(b.pos || {}).map((q) => q.z || 0));
const boardFree = (b) => b.layout === 'free' || b.layout === 'layered';
/* Imbriqué : la mosaïque du collage, puis chaque image déborde sur ses voisines (sans fondu) */
function composeLayered(items, W, H, b) {
  const tiles = Layout.collage(items, 0, 0, W, H, 0, b.seed || 7);
  const rnd = rng((b.seed || 7) * 13 + items.length), n = tiles.length;
  b.pos = {};
  if (b.edge == null) b.edge = true;
  tiles.map((t) => [t, t.w * t.h]).sort((a, c) => c[1] - a[1]).forEach(([t], rank) => {
    const hero = rank === 0 && n > 2;
    const f = hero ? 1.03 + rnd() * 0.05 : 1.14 + rnd() * 0.2;
    const w = Math.min(W, t.w * f), hh = Math.min(H, t.h * f);
    const x = clamp(t.x + (t.w - w) / 2 + (rnd() - 0.5) * t.w * 0.1, 0, W - w), y = clamp(t.y + (t.h - hh) / 2 + (rnd() - 0.5) * t.h * 0.1, 0, H - hh);
    // les grandes images derrière, les petites viennent les chevaucher
    b.pos[t.it.src.id] = { x: x / W, y: y / H, w: w / W, h: hh / H, z: hero ? 0 : rank + Math.round(rnd() * 2) };
  });
  b.posKey = items.map((x) => x.src.id).sort().join(',') + ':' + b.format;
}

/* ---- Dessin (aperçu et export identiques) ---- */
async function drawBoard(canvas, p, b) {
  const F = BOARD_FORMATS[b.format] || BOARD_FORMATS['169'];
  canvas.width = F.w; canvas.height = F.h;
  const ctx = canvas.getContext('2d');
  const dark = lum(b.bg) < 0.5, ink = dark ? '#f4f4f4' : '#141414', soft = dark ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.5)';
  const font = getComputedStyle(document.body).getPropertyValue('--f-display') || 'sans-serif';
  ctx.fillStyle = b.bg; ctx.fillRect(0, 0, F.w, F.h);

  const pad = Math.round(Math.min(F.w, F.h) * 0.045), g = Number(b.gap) || 0;
  let top = pad;
  const titleCell = b.layout === 'collage' && b.showTitle;
  if (b.showTitle && !titleCell) {
    const ts = Math.round(Math.min(F.w, F.h) * 0.05);
    ctx.fillStyle = ink; ctx.textBaseline = 'alphabetic';
    ctx.font = `900 ${ts}px ${font}`;
    ctx.fillText(p.title || 'Projet', pad, pad + ts * 0.85, F.w - pad * 2);
    ctx.font = `600 ${Math.round(ts * 0.38)}px ${font}`; ctx.fillStyle = soft;
    ctx.fillText((b.cat === '*' ? 'Moodboard' : b.name || 'Planche') + (b.cat === '*' ? '' : ' — moodboard'), pad, pad + ts * 0.85 + ts * 0.62, F.w - pad * 2);
    top = pad + ts * 1.65 + pad * 0.55;
  }

  // Éléments : images et palettes
  const items = [];
  for (const id of b.items) {
    const src = p.inspirations.find((x) => x.id === id);
    if (!src) continue;
    if (src.kind === 'palette') { items.push({ src, ar: 1.6 }); continue; }
    const im = await boardImage(await boardSrc(src));
    if (im && im.naturalWidth) items.push({ src, im, ar: Math.min(3, Math.max(0.33, im.naturalWidth / im.naturalHeight)) });
    else if (src.kind === 'clip') items.push({ src, ar: clipRatio(src) });
  }
  if (titleCell && items.length) items.splice(Math.min(1, items.length), 0, { src: { id: '__title' }, title: true, ar: F.w >= F.h ? 1.9 : 1.5, weight: 0.85 });
  // Palette : d'ensemble sur le Récap (palettes gardées + images ★), sinon celle des images ★ de la planche, sinon de toutes ses images
  const imgs = items.filter((x) => x.im), favs = imgs.filter((x) => x.src.fav);
  let palette = null, palInfo = { src: favs.length ? 'fav' : 'auto', fav: favs.length, pals: 0 };
  if (b.cat === '*') {
    const pals = p.inspirations.filter((x) => x.kind === 'palette' && (x.colors || []).length);
    const favSrc = p.inspirations.filter((x) => x.fav && x.kind !== 'palette' && (x.path || x.url));
    if (pals.length || favSrc.length) {
      const key = 'mix:' + pals.map((x) => x.colors.join('')).join('|') + ':' + favSrc.map((x) => x.id).join(',');
      if (!PaletteCache.has(key)) {
        const favIms = [];
        for (const src of favSrc) { const im = await boardImage(await boardSrc(src)); if (im && im.naturalWidth) favIms.push(im); }
        PaletteCache.set(key, mixPalette(pals.map((x) => x.colors), favIms));
      }
      palette = PaletteCache.get(key); palInfo = { src: 'mix', fav: favSrc.length, pals: pals.length };
    }
  }
  if (!palette) {
    const use = favs.length ? favs : imgs, key = use.map((x) => x.src.id).join(',');
    if (!PaletteCache.has(key)) PaletteCache.set(key, extractPalette(use.map((x) => x.im)));
    palette = PaletteCache.get(key);
  }
  const band = b.showPalette && palette.length ? Math.round(Math.min(F.w, F.h) * 0.07) : 0;
  const X = pad, Y = top, W = F.w - pad * 2, H = F.h - top - pad - (band ? band + Math.max(g, pad * 0.4) : 0);
  if (b.layout === 'layered') {
    const key = items.map((x) => x.src.id).sort().join(',') + ':' + b.format;
    if (!b.pos || (b.posKey !== key && !b.manual)) composeLayered(items, W, H, b);
  }
  const rects = boardFree(b) ? freeRects(items, X, Y, W, H, b) : (Layout[b.layout] || Layout.collage)(items, X, Y, W, H, g, b.seed || 7);

  if (b.layout === 'film') {
    // Bandes noires perforées
    const seen = new Set();
    for (const r of rects) {
      const k = r.strip.y; if (seen.has(k)) continue; seen.add(k);
      ctx.fillStyle = '#0d0d0d'; ctx.fillRect(r.strip.x, r.strip.y, r.strip.w, r.strip.h);
      const hole = r.strip.h * 0.07, step = hole * 2.2;
      ctx.fillStyle = dark ? b.bg : '#ffffff';
      for (let x = r.strip.x + step / 2; x < r.strip.x + r.strip.w - hole; x += step) {
        roundRect(ctx, x, r.strip.y + hole * 0.6, hole, hole * 0.8, hole * 0.2); ctx.fill();
        roundRect(ctx, x, r.strip.y + r.strip.h - hole * 1.4, hole, hole * 0.8, hole * 0.2); ctx.fill();
      }
    }
  }
  for (const r of rects) {
    ctx.save();
    ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    if (r.it.title) {
      const ts = Math.min(r.h * 0.34, r.w * 0.16, Math.min(F.w, F.h) * 0.085), sub = Math.round(ts * 0.3);
      ctx.fillStyle = ink; ctx.textBaseline = 'alphabetic'; ctx.font = `900 ${Math.round(ts)}px ${font}`;
      const words = String(p.title || 'Projet').split(/\s+/), lines = [];
      for (const w of words) { const l = lines.length ? lines[lines.length - 1] + ' ' + w : w; if (lines.length && ctx.measureText(l).width > r.w * 0.92) lines.push(w); else if (lines.length) lines[lines.length - 1] = l; else lines.push(w); }
      const shown = lines.slice(0, 3), base = r.y + r.h - sub * 2.4;
      shown.forEach((l, i) => ctx.fillText(l, r.x, base - (shown.length - 1 - i) * ts * 0.98, r.w));
      ctx.font = `600 ${sub}px ${font}`; ctx.fillStyle = soft;
      ctx.fillText((b.cat === '*' ? 'Moodboard' : (b.name || 'Planche') + ' — moodboard') + ' · ' + new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }), r.x, r.y + r.h - sub * 0.3, r.w);
      ctx.fillStyle = ink; ctx.fillRect(r.x, r.y, Math.min(r.w * 0.18, ts * 1.2), Math.max(3, ts * 0.07));
      ctx.restore(); continue;
    }
    if (r.it.im) {
      const im = r.it.im, s = Math.max(r.w / im.naturalWidth, r.h / im.naturalHeight);
      const dw = im.naturalWidth * s, dh = im.naturalHeight * s, fo = r.it.src.focus || focusOf(im);
      const ox = clamp(r.w / 2 - fo.x * dw, r.w - dw, 0), oy = clamp(r.h / 2 - fo.y * dh, r.h - dh, 0);
      r.dw = dw; r.dh = dh;
      ctx.drawImage(im, r.x + ox, r.y + oy, dw, dh);
      if (r.it.src.kind === 'clip') clipBadge(ctx, r, r.it.src, font);
    } else if (r.it.src.kind === 'clip') {
      ctx.fillStyle = '#1b1b1b'; ctx.fillRect(r.x, r.y, r.w, r.h); clipBadge(ctx, r, r.it.src, font);
    } else {
      const cols = r.it.src.colors || [];
      cols.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(r.x + (r.w * i) / cols.length, r.y, r.w / cols.length + 1, r.h); });
      if (!cols.length) { ctx.fillStyle = soft; ctx.fillRect(r.x, r.y, r.w, r.h); }
      if (r.it.src.title) {
        const fs = Math.max(13, Math.round(Math.min(r.w, r.h) * 0.075)); ctx.font = `700 ${fs}px ${font}`; ctx.textBaseline = 'alphabetic';
        const tw = Math.min(ctx.measureText(r.it.src.title).width, r.w - fs * 2);
        ctx.fillStyle = 'rgba(255,255,255,.92)'; roundRect(ctx, r.x + fs * 0.6, r.y + r.h - fs * 2.3, tw + fs * 1.2, fs * 1.7, fs * 0.85); ctx.fill();
        ctx.fillStyle = '#141414'; ctx.fillText(r.it.src.title, r.x + fs * 1.2, r.y + r.h - fs * 1.05, tw);
      }
    }
    if (b.edge && boardFree(b) && r.it.im) { const lw = Math.max(3, Math.min(F.w, F.h) * 0.006); ctx.strokeStyle = b.bg; ctx.lineWidth = lw * 2; ctx.strokeRect(r.x, r.y, r.w, r.h); }
    if (b.captions && r.it.src.title) {
      const fs = Math.max(14, Math.round(Math.min(F.w, F.h) * 0.016));
      const grd = ctx.createLinearGradient(0, r.y + r.h - fs * 3.2, 0, r.y + r.h);
      grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(0,0,0,.6)');
      ctx.fillStyle = grd; ctx.fillRect(r.x, r.y + r.h - fs * 3.2, r.w, fs * 3.2);
      ctx.fillStyle = '#fff'; ctx.font = `600 ${fs}px ${font}`; ctx.textBaseline = 'alphabetic';
      ctx.fillText(r.it.src.title, r.x + fs * 0.8, r.y + r.h - fs * 0.8, r.w - fs * 1.6);
    }
    ctx.restore();
  }
  // Bandeau de palette en bas de la planche
  if (band) {
    const by = F.h - pad - band, sw = W / palette.length, fs = Math.max(12, Math.round(band * 0.2));
    palette.forEach((c, i) => {
      ctx.fillStyle = c; ctx.fillRect(X + i * sw, by, sw + 0.5, band);
      ctx.fillStyle = lum(c) < 0.55 ? 'rgba(255,255,255,.85)' : 'rgba(0,0,0,.7)'; ctx.font = `600 ${fs}px ${font}`; ctx.textBaseline = 'alphabetic';
      ctx.fillText(c.toUpperCase(), X + i * sw + fs * 0.7, by + band - fs * 0.7, sw - fs);
    });
  }
  return { count: items.filter((x) => !x.title).length, rects: rects.filter((r) => !r.it.title), area: { X, Y, W, H }, palette, palInfo };
}
function clipBadge(ctx, r, it, font) {
  const fs = Math.max(13, Math.round(Math.min(r.w, r.h) * 0.06)), t = '▶ ' + ((it.end - it.start) || 0).toFixed(1).replace('.', ',') + ' s';
  ctx.font = `700 ${fs}px ${font}`; ctx.textBaseline = 'alphabetic';
  const tw = ctx.measureText(t).width;
  ctx.fillStyle = 'rgba(0,0,0,.6)'; roundRect(ctx, r.x + fs * 0.6, r.y + fs * 0.6, tw + fs * 1.1, fs * 1.6, fs * 0.8); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(t, r.x + fs * 1.15, r.y + fs * 1.75);
}
function roundRect(ctx, x, y, w, hh, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + hh, r); ctx.arcTo(x + w, y + hh, x, y + hh, r);
  ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/* ---- Vue ---- */
Views.board = {
  render(body, p) {
    p.boards = p.boards || [];
    for (const x of p.boards) { if (!x.cat) x.cat = '*'; if (x.styled !== 2) { if (x.layout !== 'free') x.layout = 'collage'; x.seed = x.seed || 7; x.styled = 2; } }
    let recap = p.boards.find((x) => x.cat === '*');
    if (!recap) { recap = Object.assign(newBoard('Récap'), { cat: '*' }); p.boards.unshift(recap); save(p); }
    if (/^Planche \d+$/.test(recap.name)) recap.name = 'Récap';
    let b = p.boards.find((x) => x.id === Views.board._cur) || recap;
    const ch = () => save(p);
    const folder = 'Moodboard/' + safeFolder(p.title);
    const visual = (it) => (it.kind === 'image' && (it.path || it.url)) || it.kind === 'palette' || it.kind === 'clip';
    const pool = (bd = b) => p.inspirations.filter((it) => visual(it) && (bd.cat === '*' || catOf(it) === bd.cat));
    const curCat = () => (b.cat === '*' ? 'Inspiration' : b.cat);
    const label = (bd) => (bd === recap ? 'Récap' : bd.name);

    // Les nouvelles images rejoignent la planche toutes seules (sauf celles qu'on a retirées)
    function sync(bd = b) {
      if (!bd.excluded) bd.excluded = bd.items.length ? pool(bd).map((x) => x.id).filter((id) => !bd.items.includes(id)) : [];
      const ids = new Set(pool(bd).map((x) => x.id));
      bd.items = bd.items.filter((id) => ids.has(id));
      bd.excluded = bd.excluded.filter((id) => p.inspirations.some((x) => x.id === id));
      for (const it of pool(bd)) if (!bd.items.includes(it.id) && !bd.excluded.includes(it.id)) bd.items.push(it.id);
    }

    const wrap = h('div', { class: 'bd' });
    body.append(wrap);
    let clips = null, rects = [], area = null, frame = null, hoverId = null, drag = null, palette = [], palInfo = {};

    function draw() {
      Views.board._cur = b.id;
      sync();
      if (clips) clips.stop();
      wrap.innerHTML = '';
      const all = pool();

      // 1. Planches : Récap + une par catégorie
      const tabs = h('div', { class: 'bd-tabs' });
      for (const x of p.boards) { sync(x); tabs.append(h('button', { class: 'bd-tab' + (x === b ? ' on' : '') + (x === recap ? ' recap' : ''), title: x === recap ? 'Toutes les images' : 'Double-clic pour renommer', onclick: () => { b = x; draw(); }, ondblclick: () => x !== recap && rename(x) }, label(x), h('small', null, String(pool(x).length)))); }
      tabs.append(h('button', { class: 'bd-tab add', html: icon('plus') + '<span>Catégorie</span>', onclick: (e) => popMenu(e.currentTarget, [
        ...MOOD_CATS.filter((c) => !p.boards.some((x) => x.cat === c)).map((c) => ({ label: c, icon: 'layers', run: () => addCatBoard(c) })),
        '-', { label: 'Autre catégorie…', icon: 'plus', run: async () => { const v = await formModal({ title: 'Nouvelle catégorie', fields: [{ key: 'name', label: 'Nom', full: true, required: true, placeholder: 'Ex. Maquillage, Véhicules…' }] }); if (v && v.name.trim()) addCatBoard(v.name.trim()); } }]) }));
      tabs.append(h('button', { class: 'btn icon sm ghost', title: 'Options de la planche', html: icon('more'), onclick: (e) => popMenu(e.currentTarget, [
        ...(b !== recap ? [{ label: 'Renommer la catégorie', icon: 'edit', run: () => rename(b) }] : []),
        { label: 'Dupliquer la planche', icon: 'copy', run: () => { const c = clone(b); c.id = uid('b'); c.name = label(b) + ' (copie)'; if (c.cat === '*') c.cat = '*'; p.boards.push(c); b = c; ch(); draw(); } },
        ...(b !== recap ? ['-', { label: 'Supprimer la catégorie', icon: 'trash', danger: true, run: async () => {
          if (!(await confirmBox(`Supprimer « ${b.name} » ?`, 'Ses images restent dans le moodboard, rangées dans « Inspiration ».'))) return;
          if (b.cat !== '*' && !p.boards.some((x) => x !== b && x.cat === b.cat)) for (const it of p.inspirations) if (it.cat === b.cat) it.cat = 'Inspiration';
          p.boards.splice(p.boards.indexOf(b), 1); b = recap; ch(); draw();
        } }] : [])]) }));
      wrap.append(tabs);

      // 2. Ajouter + actions
      wrap.append(h('div', { class: 'bd-bar' },
        h('button', { class: 'btn primary', html: icon('plus') + 'Ajouter', onclick: (e) => addMenu(e.currentTarget) }),
        h('span', { class: 'muted bd-hint' }, 'ou glisse une image depuis le web, colle une image ou un lien (⌘V)'),
        h('span', { style: { flex: 1 } }),
        b.items.length ? h('button', { class: 'btn', html: icon('play') + 'Présenter', onclick: present }) : null,
        h('button', { class: 'btn dark', html: icon('download') + 'Exporter', onclick: (e) => popMenu(e.currentTarget, [
          { label: 'PDF', icon: 'file', run: () => exportBoard('pdf') }, { label: 'Image PNG', icon: 'image', run: () => exportBoard('png') }]) })));

      // 3. Style (mise en page, format, fond)
      const seg = (opts, val, set) => h('div', { class: 'seg' }, ...opts.map(([k, l]) => h('button', { class: k === val ? 'on' : '', onclick: () => { set(k); ch(); draw(); } }, l)));
      const gap = h('input', { type: 'range', min: 0, max: 48, step: 2, value: b.gap });
      gap.addEventListener('input', () => { b.gap = Number(gap.value); ch(); paint(); });
      const custom = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(b.bg) ? b.bg : '#ffffff', title: 'Autre couleur' });
      custom.addEventListener('input', () => { b.bg = custom.value; ch(); paint(); });
      const toggle = (key, lab) => h('label', { class: 'bd-check' }, h('input', { type: 'checkbox', checked: !!b[key], onchange: (e) => { b[key] = e.target.checked; ch(); paint(); } }), lab);
      const free = boardFree(b);
      if (b.layout === 'layered' && b.edge == null) b.edge = true;
      wrap.append(h('div', { class: 'bd-opts' },
        seg([...BOARD_LAYOUTS, ['free', 'Libre']], b.layout, (k) => { if (k === 'free' && !boardFree(b)) startFree(); if (k === 'layered' && b.layout !== 'layered') { delete b.pos; b.manual = false; } b.layout = k; }),
        seg(Object.entries(BOARD_FORMATS).map(([k, f]) => [k, f.label]), b.format, (k) => (b.format = k)),
        h('div', { class: 'bd-bgs' }, ...BOARD_BGS.map((c) => h('button', { class: 'bd-bg' + (b.bg === c ? ' on' : ''), style: { background: c }, title: 'Fond ' + c, onclick: () => { b.bg = c; ch(); draw(); } })), custom),
        free ? null : h('label', { class: 'bd-check' }, 'Espace', gap),
        toggle('showTitle', 'Titre'), toggle('captions', 'Légendes'), toggle('showPalette', 'Palette'), free ? toggle('edge', 'Liseré') : null,
        b.layout === 'layered' ? h('button', { class: 'btn sm ghost', title: 'Nouvelle composition imbriquée', html: icon('rotate') + 'Mélanger', onclick: () => { b.seed = 1 + Math.floor(Math.random() * 1e6); delete b.pos; b.manual = false; ch(); paint(); } }) : null,
        free ? null : h('button', { class: 'btn sm ghost', title: 'Nouvelle composition', html: icon('rotate') + 'Mélanger', onclick: () => { if (b.layout === 'collage') { b.seed = 1 + Math.floor(Math.random() * 1e6); ch(); paint(); return; } for (let i = b.items.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b.items[i], b.items[j]] = [b.items[j], b.items[i]]; } ch(); draw(); } })));

      // 4. La planche
      const canvas = h('canvas', { class: 'bd-canvas' });
      const stage = h('div', { class: 'bd-stage' + (b.items.length ? '' : ' empty') });
      if (b.items.length) { stage.append(canvas); clips = clipOverlays(stage, canvas); new ResizeObserver(() => clips && canvas.isConnected && clips.sync(rects)).observe(canvas); }
      else stage.append(h('button', { class: 'bd-drop', onclick: (e) => addMenu(e.currentTarget), html: `${icon('image')}<b>${b === recap ? 'Glisse tes images ici' : 'Rien dans « ' + esc(b.name) + ' » pour l’instant'}</b><span>${b === recap ? 'Depuis le Finder, Safari ou Pinterest. Ou colle une image ou un lien (⌘V).' : 'Ajoute des images ici, ou range une image du Récap : clique-la sur la planche › Ranger dans.'}</span>` }));
      const info = h('span', { class: 'muted' });
      const palBox = h('div', { class: 'bd-palette' });
      wrap.append(stage, h('div', { class: 'bd-actions' }, info), palBox);

      const kOf = () => canvas.width / (canvas.getBoundingClientRect().width || canvas.width);
      const at = (e) => { const r = canvas.getBoundingClientRect(), k = canvas.width / r.width; return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k, k }; };
      const hit = (x, y) => { for (let i = rects.length - 1; i >= 0; i--) { const q = rects[i]; if (x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) return q; } return null; };
      const corner = (q, x, y, k) => boardFree(b) && x > q.x + q.w - 28 * k && y > q.y + q.h - 28 * k;
      function overlay() {
        if (!frame || !canvas.isConnected) return;
        const ctx = canvas.getContext('2d'); ctx.drawImage(frame, 0, 0);
        const q = boardFree(b) && hoverId && rects.find((r) => r.it.src.id === hoverId);
        if (!q) return;
        const k = kOf(), s = 16 * k;
        ctx.save(); ctx.strokeStyle = '#3d8bff'; ctx.lineWidth = 2.5 * k; ctx.strokeRect(q.x, q.y, q.w, q.h);
        ctx.fillStyle = '#fff'; ctx.fillRect(q.x + q.w - s, q.y + q.h - s, s, s); ctx.strokeRect(q.x + q.w - s, q.y + q.h - s, s, s); ctx.restore();
      }
      canvas.addEventListener('pointerdown', (e) => {
        const { x, y, k } = at(e), q = hit(x, y); if (!q) return;
        const id = q.it.src.id;
        drag = { q, id, sx: e.clientX, sy: e.clientY, x0: x, y0: y, moved: false, resize: corner(q, x, y, k), crop: e.shiftKey, reframe: e.altKey, pos: Object.assign({}, (b.pos || {})[id]) };
        canvas.setPointerCapture(e.pointerId);
      });
      let raf = 0;
      canvas.addEventListener('pointermove', (e) => {
        const { x, y, k } = at(e);
        if (drag) {
          if (!boardFree(b) || drag.reframe) {
            const q = drag.q;
            if (!q.dw || (q.dw <= q.w + 1 && q.dh <= q.h + 1)) return;
            if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return;
            if (!drag.moved) { drag.moved = true; drag.f0 = Object.assign({}, q.it.src.focus || (q.it.im ? focusOf(q.it.im) : { x: 0.5, y: 0.5 })); }
            q.it.src.focus = { x: clamp(drag.f0.x - (x - drag.x0) / q.dw, 0, 1), y: clamp(drag.f0.y - (y - drag.y0) / q.dh, 0, 1) };
            if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); });
            return;
          }
          if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return;
          const P = b.pos[drag.id], dx = (x - drag.x0) / area.W, dy = (y - drag.y0) / area.H;
          if (!drag.moved) { drag.moved = true; b.manual = true; if (!drag.resize) P.z = boardTopZ(b) + 1; }
          if (drag.resize) {
            const w = clamp(drag.pos.w + dx, 0.04, 1.4);
            if (drag.crop) P.h = clamp((drag.pos.h || drag.q.h / area.H) + dy, 0.04, 1.4);   // Maj : recadrer
            else if (drag.pos.h) P.h = drag.pos.h * (w / drag.pos.w);
            P.w = w;
          } else { P.x = drag.pos.x + dx; P.y = drag.pos.y + dy; }
          if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); });
          return;
        }
        const q = hit(x, y);
        canvas.style.cursor = q ? (corner(q, x, y, k) ? 'nwse-resize' : boardFree(b) ? (e.altKey ? 'grab' : 'move') : q.dw && (q.dw > q.w + 1 || q.dh > q.h + 1) ? 'grab' : 'pointer') : 'default';
        const id = q ? q.it.src.id : null;
        if (id !== hoverId) { hoverId = id; if (boardFree(b)) overlay(); }
      });
      canvas.addEventListener('pointerleave', () => { if (!drag && hoverId) { hoverId = null; overlay(); } });
      const up = (e) => {
        if (!drag) return;
        const d = drag; drag = null;
        try { canvas.releasePointerCapture(e.pointerId); } catch { /* */ }
        if (d.moved) { ch(); return; }
        itemMenu(d.q.it.src, e);
      };
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', () => { drag = null; });

      // 5. Les photos de la planche : clique pour mettre/enlever, glisse pour l'ordre
      if (all.length) {
        const tray = h('div', { class: 'bd-tray' });
        const head = h('div', { class: 'bd-tray-head' },
          h('b', null, 'Photos'), h('span', { class: 'muted' }, 'Clique pour mettre ou enlever · glisse pour l’ordre · clic droit pour ranger'), h('span', { style: { flex: 1 } }),
          h('button', { class: 'btn sm ghost', onclick: () => { if (b.items.length === all.length) { b.excluded = all.map((x) => x.id); b.items = []; } else { b.excluded = []; } ch(); draw(); } }, b.items.length === all.length ? 'Tout enlever' : 'Tout mettre'));
        const ordered = [...b.items.map((id) => all.find((x) => x.id === id)).filter(Boolean), ...all.filter((x) => !b.items.includes(x.id))];
        for (const it of ordered) {
          const n = b.items.indexOf(it.id);
          const t = h('div', { class: 'bd-thumb' + (n >= 0 ? ' on' : ''), draggable: n >= 0, title: (it.title || '') + ' · ' + catOf(it) });
          if (it.kind === 'palette') t.append(h('div', { class: 'bd-pal', html: (it.colors || []).map((c) => `<i style="background:${esc(c)}"></i>`).join('') }));
          else { const im = h('img', { alt: '', loading: 'lazy' }); boardSrc(it).then((u) => (im.src = u)); t.append(im); }
          if (it.kind === 'clip') t.append(h('span', { class: 'bd-clipn', html: icon('play') + ((it.end - it.start) || 0).toFixed(1).replace('.', ',') + ' s' }));
          if (n >= 0) t.append(h('span', { class: 'bd-n' }, String(n + 1)));
          if (b === recap) t.append(h('span', { class: 'bd-cat' }, catOf(it)));
          if (it.kind !== 'palette') t.append(h('button', { class: 'bd-fav' + (it.fav ? ' on' : ''), title: it.fav ? 'Retirer des favoris' : 'Favori : compte pour les palettes', html: icon('star'), onclick: (e) => { e.stopPropagation(); it.fav = !it.fav; ch(); draw(); } }));
          t.addEventListener('click', () => { if (n >= 0) { b.items.splice(n, 1); b.excluded.push(it.id); } else { b.excluded = b.excluded.filter((x) => x !== it.id); b.items.push(it.id); } ch(); draw(); });
          t.addEventListener('contextmenu', (e) => { e.preventDefault(); itemMenu(it, e); });
          t.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/x-board', it.id); e.dataTransfer.effectAllowed = 'move'; t.classList.add('drag'); });
          t.addEventListener('dragend', () => t.classList.remove('drag'));
          t.addEventListener('dragover', (e) => { if (n >= 0 && e.dataTransfer.types.includes('text/x-board')) { e.preventDefault(); t.classList.add('over'); } });
          t.addEventListener('dragleave', () => t.classList.remove('over'));
          t.addEventListener('drop', (e) => {
            const id = e.dataTransfer.getData('text/x-board'); if (!id || id === it.id) return;
            e.preventDefault();
            const from = b.items.indexOf(id); b.items.splice(from, 1); b.items.splice(b.items.indexOf(it.id) + (from <= n ? 1 : 0), 0, id); ch(); draw();
          });
          tray.append(t);
        }
        wrap.append(h('div', { class: 'bd-traybox' }, head, tray));
      }

      let token = 0;
      async function paint() {
        if (!b.items.length) { info.textContent = ''; rects = []; palBox.innerHTML = ''; return; }
        const my = ++token;
        const off = document.createElement('canvas');
        const r = await drawBoard(off, p, b);
        if (my !== token || !canvas.isConnected) return;
        canvas.width = off.width; canvas.height = off.height;
        frame = off; rects = r.rects; area = r.area;
        overlay();
        if (clips) clips.sync(rects);
        const F = BOARD_FORMATS[b.format];
        info.textContent = `${r.count} image${r.count > 1 ? 's' : ''} · ${F.label} · ` + (boardFree(b) ? 'glisser : déplacer · coin : agrandir (Maj : recadrer) · ⌥ + glisser : cadrer dans l’image · [ ] : derrière / devant · Suppr : retirer · clic : options' : 'glisse dans une image pour la recadrer · clic : ranger, mettre en avant, retirer');
        if (r.palette.join() !== palette.join() || !palBox.childNodes.length || r.palInfo.src !== palInfo.src) { palette = r.palette; palInfo = r.palInfo; drawPalette(); }
      }
      function drawPalette() {
        palBox.innerHTML = '';
        if (!palette.length) return;
        const what = palInfo.src === 'mix' ? ['Palette d’ensemble', `${palInfo.pals} palette${palInfo.pals > 1 ? 's' : ''} + ${palInfo.fav} image${palInfo.fav > 1 ? 's' : ''} ★`] : palInfo.src === 'fav' ? ['Palette', `de tes ${palInfo.fav} image${palInfo.fav > 1 ? 's' : ''} ★`] : ['Palette', 'de toute la planche · mets des images en ★ pour l’affiner'];
        palBox.append(h('b', null, what[0]), h('small', { class: 'muted bd-pal-src' }, what[1]), h('span', { class: 'bd-sws' }, ...palette.map((c) => h('button', { class: 'bd-sw', style: { '--sw': c }, title: 'Copier ' + c, onclick: () => copy(c.toUpperCase()) }, h('i'), h('span', null, c.toUpperCase())))),
          h('span', { style: { flex: 1 } }),
          h('button', { class: 'btn sm ghost', html: icon('copy') + 'Copier', onclick: () => copy(palette.map((c) => c.toUpperCase()).join(' ')) }),
          h('button', { class: 'btn sm', html: icon('palette') + 'Garder cette palette', onclick: async () => {
            const cat = b.cat === '*' ? 'Colorimétrie' : b.cat, n = p.inspirations.filter((x) => x.kind === 'palette' && catOf(x) === cat).length;
            const v = await formModal({ title: 'Garder la palette', okLabel: 'Garder', fields: [{ key: 'title', label: 'Nom', full: true, required: true }, { key: 'cat', label: 'Thème', type: 'select', options: moodCats(p) }], values: { title: palInfo.src === 'mix' ? 'Palette d’ensemble' : `${label(b)} ${n + 1}`, cat } });
            if (!v) return;
            const it = { id: uid('i'), kind: 'palette', title: v.title, colors: palette.slice(), note: '', cat: v.cat };
            p.inspirations.unshift(it); moodSetCat(p, it, v.cat); toast('Palette gardée', 'Thème « ' + v.cat + ' »'); draw();
          } }));
      }
      Views.board._paint = paint;
      paint();
    }

    const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast('Copié', t); } catch { toast('Copie impossible', '', 'err'); } };
    function startFree() {
      // Le placement libre part de la mise en page actuelle
      if (!area) return;
      b.pos = b.pos || {};
      for (const r of rects) {
        const w = Math.min(r.w, r.h * r.it.ar), hh = w / r.it.ar;
        b.pos[r.it.src.id] = { x: (r.x + (r.w - w) / 2 - area.X) / area.W, y: (r.y + (r.h - hh) / 2 - area.Y) / area.H, w: w / area.W };
      }
    }
    function layer(id, dir) {
      const P = b.pos && b.pos[id]; if (!P) return;
      const zs = Object.values(b.pos).map((q) => q.z || 0);
      P.z = dir > 0 ? Math.max(...zs) + 1 : Math.min(...zs) - 1; b.manual = true; ch(); paint();
    }
    function cropTo(id, r) {
      const P = b.pos && b.pos[id], R = rects.find((x) => x.it.src.id === id); if (!P || !R || !area) return;
      if (!r) delete P.h; else P.h = (P.w * area.W / r) / area.H;
      delete R.it.src.focus; b.manual = true; ch(); paint();
    }
    // clavier : Suppr retire l'image survolée, [ ] la passe derrière / devant
    if (!Views.board._keys) {
      Views.board._keys = true;
      document.addEventListener('keydown', (e) => { const f = Views.board._key; if (f && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !e.target.isContentEditable && !document.querySelector('.backdrop, .menu')) f(e); });
    }
    Views.board._key = (e) => {
      if (!wrap.isConnected) { Views.board._key = null; return; }
      const id = hoverId; if (!id || !b.items.includes(id) || e.metaKey || e.ctrlKey) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); b.items.splice(b.items.indexOf(id), 1); b.excluded.push(id); hoverId = null; ch(); draw(); }
      else if (boardFree(b) && (e.key === ']' || e.key === '[')) { e.preventDefault(); layer(id, e.key === ']' ? 1 : -1); }
    };
    function addCatBoard(cat) {
      const ex = p.boards.find((x) => x.cat === cat);
      if (ex) { b = ex; draw(); return; }
      const nb = Object.assign(newBoard(cat), { cat }); p.boards.push(nb); b = nb; ch(); draw();
    }
    function itemMenu(it, e) {
      const pin = h('span', { style: { position: 'fixed', left: e.clientX + 'px', top: e.clientY + 'px', width: '1px', height: '1px' } });
      document.body.append(pin);
      const onBoard = b.items.includes(it.id);
      popMenu(pin, [
        ...(onBoard && boardFree(b) ? [{ label: 'Premier plan ( ] )', icon: 'layers', run: () => layer(it.id, 1) }, { label: 'Arrière-plan ( [ )', icon: 'layers', run: () => layer(it.id, -1) },
          ...(b.pos && b.pos[it.id] ? [['Format d’origine', 0], ['Carré', 1], ['Portrait 4:5', 0.8], ['Vertical 9:16', 0.5625], ['Paysage 16:9', 1.778], ['Scope 2,39', 2.39]].map(([l, r]) => ({ label: 'Recadrer : ' + l, icon: 'fit', run: () => cropTo(it.id, r) })) : [])]
          : onBoard ? [{ label: 'Mettre en premier', icon: 'star', run: () => { b.items.splice(b.items.indexOf(it.id), 1); b.items.unshift(it.id); ch(); draw(); } }] : []),
        '-',
        ...moodCats(p).filter((c) => c !== catOf(it)).map((c) => ({ label: 'Ranger dans « ' + c + ' »', icon: 'right', run: () => { moodSetCat(p, it, c); toast('Image rangée', c); draw(); } })),
        '-',
        ...(it.kind !== 'palette' ? [{ label: it.fav ? 'Retirer des favoris' : 'Favori ★ (compte pour les palettes)', icon: 'star', run: () => { it.fav = !it.fav; ch(); draw(); } }] : []),
        { label: 'Renommer…', icon: 'edit', run: async () => { const v = await formModal({ title: 'Renommer', fields: [{ key: 'title', label: 'Nom', full: true }], values: { title: it.title || '' } }); if (v) { it.title = v.title; ch(); draw(); } } },
        ...(it.focus ? [{ label: 'Recadrage automatique', icon: 'fit', run: () => { delete it.focus; ch(); draw(); } }] : []),
        ...(it.kind === 'image' && it.path ? [{ label: 'Utiliser en couverture du projet', icon: 'image', run: () => { p.cover = it.path; ch(); toast('Couverture du projet mise à jour', it.title || ''); App.rerender(); } }] : []),
        ...(onBoard ? [{ label: 'Retirer de cette planche', icon: 'x', run: () => { b.items.splice(b.items.indexOf(it.id), 1); b.excluded.push(it.id); ch(); draw(); } }] : []),
        { label: 'Supprimer du moodboard', icon: 'trash', danger: true, run: async () => { if (await confirmBox('Supprimer cette image du moodboard ?', 'Elle disparaît de toutes les planches. Le fichier reste sur ton Mac.')) { p.inspirations.splice(p.inspirations.indexOf(it), 1); ch(); draw(); } } }]);
      setTimeout(() => pin.remove(), 50);
    }

    /* ---- Ajouter ---- */
    function addMenu(anchor) {
      popMenu(anchor, [
        { label: 'Prendre dans Inspiration…', icon: 'star', run: () => pickFromInspiration(p, (files) => addImageItems(files)) },
        { label: 'Chercher des références (IA, Are.na, films)…', icon: 'search', run: () => refSearch(p, { title: 'Références pour « ' + curCat() + ' »', context: [p.mood, p.logline].filter(Boolean).join('. '), folder, multi: true, onPick: (path, r) => addImageItems([{ path: Bridge.native ? path : '', name: r.title || 'Référence' }], Bridge.native ? { url: r.url } : { path: undefined, url: path }) }) },
        '-',
        { label: 'Photos du Mac', icon: 'upload', run: pickFiles },
        { label: 'Coller un lien (image, Pinterest, YouTube, Instagram…)', icon: 'link', run: askLink },
        { label: 'Capture d’écran', icon: 'camera', run: screenCap },
        { label: 'Clip d’une vidéo (début–fin, en boucle)', icon: 'video', run: () => fromVideo(anchor, true) },
        { label: 'Image d’une vidéo de référence', icon: 'camera', run: () => fromVideo(anchor) },
        { label: 'Image du projet (lieux, découpage)', icon: 'image', run: fromProject }]);
    }
    async function rename(x) {
      const v = await formModal({ title: 'Renommer la catégorie', fields: [{ key: 'name', label: 'Nom', full: true, required: true }], values: { name: x.name } });
      if (!v) return;
      const old = x.cat; x.name = v.name;
      if (old && old !== '*') { x.cat = v.name; for (const it of p.inspirations) if (it.cat === old) it.cat = v.name; }
      ch(); draw();
    }
    function addImageItems(files, extra = {}) {
      for (const f of files) p.inspirations.unshift(Object.assign({ id: uid('i'), kind: 'image', path: f.path, title: (f.name || 'Image').replace(/\.[^.]+$/, ''), note: '', cat: curCat() }, extra));
      ch(); draw();
      toast(files.length > 1 ? `${files.length} images ajoutées` : 'Image ajoutée', b === recap ? '' : 'Dans « ' + b.name + ' »');
    }
    async function pickFiles() {
      const files = await Bridge.call('importFiles', { category: 'Image', accept: 'image/*' }).catch((e) => { toast('Import impossible', e.message, 'err'); return []; });
      if (files && files.length) addImageItems(files);
    }
    async function fromProject() {
      const path = await pickProjectImage(p, 'Ajouter une image du projet');
      if (!path) return;
      const exist = p.inspirations.find((x) => x.kind === 'image' && x.path === path);
      if (exist) { if (b !== recap) moodSetCat(p, exist, b.cat); b.excluded = b.excluded.filter((x) => x !== exist.id); if (!b.items.includes(exist.id)) b.items.push(exist.id); ch(); draw(); }
      else addImageItems([{ path, name: path.split('/').pop() }]);
    }
    async function importFiles(files) {
      const imgs = files.filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|gif|webp|heic|tiff?)$/i.test(f.name));
      if (!imgs.length) { toast('Seules les images vont sur une planche', '', 'err'); return; }
      const stored = [];
      for (const f of imgs) { try { const r = await storeDroppedFile(f, folder); stored.push({ name: f.name, path: r.path }); } catch (e) { toast('Import impossible', e.message, 'err'); } }
      if (stored.length) addImageItems(stored);
    }
    async function askLink() {
      const v = await formModal({ title: 'Ajouter depuis un lien', okLabel: 'Ajouter', fields: [{ key: 'url', label: 'Lien', full: true, required: true, placeholder: 'Image, épingle Pinterest, vidéo YouTube / Vimeo / Instagram, page web…' }] });
      if (v && v.url.trim()) addFromURL(v.url.trim());
    }
    // Récupère l'image d'un lien ; une vidéo va aussi dans « Vidéos & références »
    async function addFromURL(url) {
      const v = parseVideoURL(url);
      // vidéo Instagram / YouTube / Vimeo : import complet puis studio (clips, images, format vertical)
      if (v && v.provider !== 'Fichier') { videoImport(url, p, { cat: curCat(), onClose: () => { ch(); if (body.isConnected) draw(); } }); return; }
      if (!Bridge.full) { addImageItems([{ path: '', name: domainOf(url) || 'Image' }], { path: undefined, url }); return; }
      toast('Récupération de l’image…', domainOf(url) || url);
      try {
        const r = await Bridge.call('webImage', { url, folder });
        addImageItems([{ path: r.path, name: r.name }], { url });
      } catch (e) { toast('Image introuvable', e.message, 'err'); }
    }
    async function screenCap() {
      try { const r = await Bridge.call('screenCapture', { folder, name: 'capture ' + curCat() }); if (r) addImageItems([{ path: r.path, name: 'Capture' }]); }
      catch (e) { toast('Capture impossible', e.message, 'err'); }
    }
    // Sélecteur de passage : le clip va sur la planche ; YouTube / Vimeo sont ensuite téléchargés dans iCloud Drive
    function openClip(vd) {
      return clipPicker(vd, { p, folder, cats: moodCats(p), cat: curCat(), project: p.title, onClose: () => { ch(); if (body.isConnected) draw(); } });
    }
    function fromVideo(anchor, asClip) {
      const vids = p.inspirations.filter((x) => x.kind === 'video' || (x.kind === 'link' && parseVideoURL(x.url)));
      if (!vids.length) { toast('Aucune vidéo de référence', 'Colle un lien YouTube, Vimeo ou Instagram ici, ou ajoute-en dans « Vidéos & références ».'); return; }
      setTimeout(() => popMenu(anchor.isConnected ? anchor : document.querySelector('.bd-bar .btn.primary'), vids.slice(0, 15).map((vd) => ({ label: vd.title || domainOf(vd.url) || 'Vidéo', icon: 'video', run: () => asClip ? openClip(vd) : playVideo({ url: vd.url, path: vd.path, title: vd.title, note: 'Mets sur pause au bon moment puis « Capturer » : l’image va sur la planche.', folder,
        capture: (c) => { p.inspirations.unshift({ id: uid('i'), kind: 'image', path: c.path, from: vd.id, cat: curCat(), title: (vd.title || 'Capture') + (c.time ? ' · ' + c.time : ''), note: '' }); ch(); draw(); } }) }))), 30);
    }
    async function exportBoard(kind) {
      if (!b.items.length) { toast('Planche vide', 'Ajoute des images d’abord', 'err'); return; }
      try {
        const c = document.createElement('canvas');
        await drawBoard(c, p, b);
        const base = `${p.title} - ${label(b)}`.replace(/[\/:]/g, '-');
        let r;
        if (kind === 'png') r = await Bridge.call('saveDataURL', { filename: base + '.png', dataURL: c.toDataURL('image/png'), folder: p.title });
        else if (Bridge.full || !Bridge.native) r = await Bridge.call('imagePDF', { filename: base + '.pdf', dataURL: c.toDataURL('image/jpeg', 0.93), folder: p.title });
        else {
          const w = window.open('', '_blank');
          if (!w) throw new Error('Fenêtre bloquée');
          w.document.write(`<title>${esc(base)}</title><style>@page{size:${c.width}px ${c.height}px;margin:0}body{margin:0}img{width:100%;display:block}</style><img src="${c.toDataURL('image/jpeg', 0.93)}" onload="print()">`);
          return;
        }
        toast(kind === 'png' ? 'Image exportée' : 'PDF exporté', r && r.path ? r.path.split('/').pop() : '');
        if (r && r.path) Bridge.call('reveal', { path: r.path });
      } catch (e) {
        toast('Export impossible', /tainted|insecure/i.test(e.message) ? 'Une image vient d’un site web qui bloque l’export. Retire-la ou importe-la depuis le Mac.' : e.message, 'err');
      }
    }

    /* ---- Mode présentation : la planche, puis chaque image en grand ---- */
    function present() {
      const imgs = b.items.map((id) => p.inspirations.find((x) => x.id === id)).filter(Boolean);
      const total = imgs.length + 1;
      let i = 0;
      const root = h('div', { class: 'pres', tabindex: -1 });
      let presClips = null, presLoop = null;
      const stopMedia = () => { if (presClips) presClips.stop(); if (presLoop) presLoop.stop(); presClips = presLoop = null; };
      const close = () => { stopMedia(); document.removeEventListener('keydown', key, true); root.remove(); };
      const go = (d) => { i = (i + d + total) % total; show(); };
      const key = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); close(); }
        else if (['ArrowRight', 'ArrowDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); go(1); }
        else if (['ArrowLeft', 'ArrowUp'].includes(e.key)) { e.preventDefault(); go(-1); }
      };
      function show() {
        stopMedia();
        root.innerHTML = '';
        const it = i ? imgs[i - 1] : null;
        let media;
        if (!it) { media = h('canvas', { class: 'pres-media' }); if (frame) { media.width = frame.width; media.height = frame.height; media.getContext('2d').drawImage(frame, 0, 0); } }
        else if (it.kind === 'palette') media = h('div', { class: 'pres-pal', html: (it.colors || []).map((c) => `<i style="background:${esc(c)}"><span>${esc(c.toUpperCase())}</span></i>`).join('') });
        else if (it.kind === 'clip' && (presLoop = clipLoop(it, { controls: false }))) media = h('div', { class: 'pres-clip' }, presLoop.el);
        else { media = h('img', { class: 'pres-media', alt: it.title || '' }); boardSrc(it).then((u) => (media.src = u)); }
        if (!it && frame) { const cv = media; media = h('div', { class: 'pres-board' }, cv); presClips = clipOverlays(media, cv); requestAnimationFrame(() => presClips && presClips.sync(rects)); }
        root.append(
          h('div', { class: 'pres-stage', onclick: (e) => go(e.clientX < window.innerWidth / 3 ? -1 : 1) }, media),
          h('div', { class: 'pres-bar' },
            h('b', null, it ? it.title || catOf(it) : `${p.title} — ${label(b)}`),
            it ? h('span', { class: 'chip' }, catOf(it)) : null,
            it && it.note ? h('span', { class: 'pres-note' }, it.note) : null,
            h('span', { style: { flex: 1 } }),
            h('span', { class: 'pres-n' }, `${i + 1} / ${total}`),
            h('button', { class: 'btn icon', title: 'Précédente (←)', html: icon('left'), onclick: () => go(-1) }),
            h('button', { class: 'btn icon', title: 'Suivante (→)', html: icon('right'), onclick: () => go(1) }),
            h('button', { class: 'btn icon', title: 'Quitter (Échap)', html: icon('x'), onclick: close })));
      }
      document.addEventListener('keydown', key, true);
      document.body.append(root); show(); root.focus();
    }

    // Glisser depuis le Finder ou le web (image, lien), n'importe où sur la page
    const isOurs = (e) => Array.from(e.dataTransfer.types || []).includes('text/x-board');
    const canTake = (e) => { const t = Array.from(e.dataTransfer.types || []); return !isOurs(e) && (t.includes('Files') || t.includes('text/uri-list') || t.includes('text/html') || t.includes('text/plain')); };
    let depth = 0;
    wrap.addEventListener('dragenter', (e) => { if (!canTake(e)) return; e.preventDefault(); depth++; wrap.classList.add('drop-on'); });
    wrap.addEventListener('dragover', (e) => { if (!canTake(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
    wrap.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) wrap.classList.remove('drop-on'); });
    wrap.addEventListener('drop', (e) => {
      if (!canTake(e)) return;
      e.preventDefault(); e.stopPropagation(); depth = 0; wrap.classList.remove('drop-on');
      const files = Array.from(e.dataTransfer.files || []);
      if (files.length) { importFiles(files); return; }
      const html = e.dataTransfer.getData('text/html'), m = html && /<img[^>]+src=["']([^"']+)["']/i.exec(html);
      const uri = (e.dataTransfer.getData('text/uri-list') || '').split(/\r?\n/).find((l) => l && !l.startsWith('#'));
      const url = (m && /^https?:/i.test(m[1]) ? m[1].replace(/&amp;/g, '&') : '') || uri || (e.dataTransfer.getData('text/plain') || '').trim();
      if (/^https?:\/\/\S+$/i.test(url)) addFromURL(url); else toast('Rien à ajouter', 'Glisse une image ou un lien.', 'err');
    });
    // Coller une image ou un lien (⌘V)
    const onPaste = (e) => {
      if (/^(INPUT|TEXTAREA)$/.test(document.activeElement && document.activeElement.tagName)) return;
      const files = Array.from((e.clipboardData && e.clipboardData.files) || []);
      if (files.length) { e.preventDefault(); importFiles(files); return; }
      const t = ((e.clipboardData && e.clipboardData.getData('text/plain')) || '').trim();
      if (/^https?:\/\/\S+$/i.test(t)) { e.preventDefault(); addFromURL(t); }
    };
    document.addEventListener('paste', onPaste);
    draw();
    return () => { document.removeEventListener('paste', onPaste); if (clips) clips.stop(); };
  }
};

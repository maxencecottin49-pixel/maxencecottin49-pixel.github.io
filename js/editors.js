/* Plateau — éditeurs plein écran d'Inspiration : photo (captures, dessin, réglages) et vidéo (plans, extraits, montage). */
'use strict';

const Editor = {
  open({ title, sub, cls = '', onClose, tools }) {
    const body = h('div', { class: 'ed-body' });
    const close = () => { if (!el.isConnected) return; document.removeEventListener('keydown', key); onClose && onClose(); el.remove(); };
    const key = (e) => { if (e.key === 'Escape' && !$('#overlay-root').children.length && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); close(); } };
    const el = h('div', { class: 'ed ' + cls, role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('header', { class: 'ed-head' }, h('div', null, h('h2', null, title), sub ? h('p', null, sub) : null), tools || null, h('button', { class: 'btn primary', onclick: close }, 'Terminé')), body);
    document.body.append(el); document.addEventListener('keydown', key);
    return { el, body, close };
  },
  /* Zone de cadrage en fractions 0–1, à poser sur une image ou une vidéo */
  crop(host, onEnd) {
    const box = h('div', { class: 'ed-crop', hidden: true }, ...['nw', 'ne', 'sw', 'se'].map((k) => h('i', { class: k, 'data-k': k })), h('span', { class: 'th' })), Z = { r: null, ratio: 0, box };
    const paint = () => { box.hidden = !Z.r; if (Z.r) Object.assign(box.style, { left: Z.r[0] * 100 + '%', top: Z.r[1] * 100 + '%', width: Z.r[2] * 100 + '%', height: Z.r[3] * 100 + '%' }); };
    Z.set = (r) => { Z.r = r; paint(); };
    const ar = () => host.clientWidth / Math.max(1, host.clientHeight);
    const pt = (e) => { const b = host.getBoundingClientRect(); return [clamp((e.clientX - b.left) / b.width, 0, 1), clamp((e.clientY - b.top) / b.height, 0, 1)]; };
    host.append(box);
    host.addEventListener('pointerdown', (e) => {
      if (!Z.on || e.button) return; e.preventDefault(); host.setPointerCapture(e.pointerId); const p0 = pt(e), k = e.target.dataset && e.target.dataset.k, r0 = Z.r && [...Z.r], move = !k && r0 && box.contains(e.target);
      let a = p0; if (k && r0) a = [k[1] === 'w' ? r0[0] + r0[2] : r0[0], k[0] === 'n' ? r0[1] + r0[3] : r0[1]];
      const mv = (ev) => {
        const p = pt(ev); if (move) { Z.set([clamp(r0[0] + p[0] - p0[0], 0, 1 - r0[2]), clamp(r0[1] + p[1] - p0[1], 0, 1 - r0[3]), r0[2], r0[3]]); return; }
        let w = Math.abs(p[0] - a[0]), hh = Math.abs(p[1] - a[1]); const sx = p[0] < a[0] ? -1 : 1, sy = p[1] < a[1] ? -1 : 1;
        if (Z.ratio) { const q = ar() / Z.ratio; if (w * q > hh) hh = w * q; else w = hh / q; const mw = sx > 0 ? 1 - a[0] : a[0], mh = sy > 0 ? 1 - a[1] : a[1], f = Math.min(1, mw / w || 1, mh / hh || 1); w *= f; hh *= f; }
        Z.set([sx > 0 ? a[0] : a[0] - w, sy > 0 ? a[1] : a[1] - hh, w, hh]);
      };
      const up = () => { host.removeEventListener('pointermove', mv); host.removeEventListener('pointerup', up); host.removeEventListener('pointercancel', up); if (Z.r && (Z.r[2] < 0.03 || Z.r[3] < 0.03)) Z.set(move || k ? r0 : null); onEnd && onEnd(); };
      host.addEventListener('pointermove', mv); host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
    });
    Z.fit = (ratio) => { Z.ratio = ratio; if (!ratio) return; const q = ar() / ratio; let w = 0.86, hh = w * q; if (hh > 0.86) { hh = 0.86; w = hh / q; } Z.set([(1 - w) / 2, (1 - hh) / 2, w, hh]); };
    return Z;
  },
  RATIOS: [['Libre', 0], ['1:1', 1], ['4:5', 0.8], ['9:16', 9 / 16], ['16:9', 16 / 9]],
  /* Choix du dossier où tout atterrit */
  dest(c) { const b = h('button', { class: 'btn sm ed-dest' }), D = { c, el: b }; const p = () => { b.innerHTML = icon('folder') + esc(D.c.title); }; b.onclick = async () => { const n = await chooseCase('Où ranger ce que tu gardes ?', D.c); if (n) { D.c = n; p(); } }; b.title = 'Dossier où ranger'; p(); return D; },
  tray() { const T = h('div', { class: 'ed-tray', hidden: true }); T.push = (u, label, vid) => { T.hidden = false; T.prepend(h('figure', null, h('img', { src: u, alt: '' }), h('figcaption', null, vid ? 'Extrait' : 'Photo', h('span', null, label)))); }; return T; },
  async image(it) { // image nette, lisible par un canvas
    const u = Bridge.native ? await Bridge.call('imageDataURL', { path: it.path, max: 4096 }) : await Cases.src(it) || it.thumb; const im = await loadImg(u); if (!im) throw new Error('Image introuvable : ton disque est branché ?'); return im;
  }
};

/* ================= PHOTO ================= */
const PhotoEditor = {
  open(c, first) {
    const list = c.inspirations.filter((x) => !Cases.isVideo(x) && x.path), D = Editor.dest(c), tray = Editor.tray();
    let it = first, im = null, mode = 'cap', col = '#ff3b30', size = 6, tool = 'pen', n = 0;
    const zero = () => ({ exp: 0, con: 0, sat: 0, tmp: 0, rot: 0, flip: false, marks: [] }); let A = zero();
    const ed = Editor.open({ title: 'Éditeur photo', cls: 'photo', tools: D.el, onClose: () => { document.removeEventListener('keydown', keys); if (n) App.rerender(); } });
    const cv = h('canvas'), host = h('div', { class: 'ed-host' }, cv), view = h('div', { class: 'ed-view' }, host), Z = Editor.crop(host, () => paintBar()), side = h('div', { class: 'ed-side' }), strip = h('div', { class: 'ed-strip' });
    const modes = h('div', { class: 'ed-modes', role: 'tablist' });
    ed.body.append(h('div', { class: 'ed-main' }, view, strip), h('aside', { class: 'ed-panel' }, modes, side, tray));

    // rendu : rotation, miroir, réglages, puis dessins (en fractions, donc nets à toute taille)
    const render = (max, marks = true) => {
      const t = A.rot % 180 !== 0, W0 = t ? im.naturalHeight : im.naturalWidth, H0 = t ? im.naturalWidth : im.naturalHeight, k = Math.min(1, max / Math.max(W0, H0)), o = h('canvas'); o.width = Math.round(W0 * k); o.height = Math.round(H0 * k); const g = o.getContext('2d', { willReadFrequently: true });
      g.save(); g.translate(o.width / 2, o.height / 2); g.rotate(A.rot * Math.PI / 180); if (A.flip) g.scale(t ? 1 : -1, t ? -1 : 1); g.drawImage(im, -im.naturalWidth * k / 2, -im.naturalHeight * k / 2, im.naturalWidth * k, im.naturalHeight * k); g.restore();
      if (A.exp || A.con || A.sat || A.tmp) {
        const d = g.getImageData(0, 0, o.width, o.height), p = d.data, e = Math.pow(2, A.exp / 60), q = 1 + A.con / 110, s = 1 + A.sat / 100, w = A.tmp * 0.35, lut = new Float32Array(256); for (let i = 0; i < 256; i++) lut[i] = (i * e - 128) * q + 128;
        for (let i = 0; i < p.length; i += 4) { const r = lut[p[i]] + w, v = lut[p[i + 1]], b = lut[p[i + 2]] - w, y = 0.3 * r + 0.59 * v + 0.11 * b; p[i] = y + (r - y) * s; p[i + 1] = y + (v - y) * s; p[i + 2] = y + (b - y) * s; }
        g.putImageData(d, 0, 0);
      }
      if (marks) for (const m of A.marks) stroke(g, m, o.width, o.height); return o;
    };
    const stroke = (g, m, W, H) => {
      const w = m.w / 1000 * Math.max(W, H), P = m.p.map(([x, y]) => [x * W, y * H]); if (P.length < 2) return; g.strokeStyle = g.fillStyle = m.c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath();
      const [a, b] = [P[0], P[P.length - 1]];
      if (m.k === 'pen') { P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
      else if (m.k === 'round') { g.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(a[0] - b[0]) / 2, Math.abs(a[1] - b[1]) / 2, 0, 0, 7); g.stroke(); }
      else { const t = Math.atan2(b[1] - a[1], b[0] - a[0]), l = w * 3.6; g.moveTo(...a); g.lineTo(b[0] - Math.cos(t) * l * 0.7, b[1] - Math.sin(t) * l * 0.7); g.stroke(); g.beginPath(); g.moveTo(...b); for (const s of [-1, 1]) g.lineTo(b[0] - Math.cos(t + s * 0.45) * l, b[1] - Math.sin(t + s * 0.45) * l); g.fill(); }
    };
    let base = null, raf = 0;
    const blit = () => { cv.width = base.width; cv.height = base.height; const g = cv.getContext('2d'); g.drawImage(base, 0, 0); for (const m of A.marks) stroke(g, m, cv.width, cv.height); };
    const draw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (!im) return; base = render(1500, false); blit(); size0(); }); };
    const size0 = () => { if (!cv.width) return; const k = Math.min(view.clientWidth / cv.width, view.clientHeight / cv.height); host.style.width = cv.width * k + 'px'; host.style.height = cv.height * k + 'px'; };
    const ro = new ResizeObserver(size0); ro.observe(view);
    const load = async (x) => { it = x; A = zero(); Z.set(null); view.classList.add('wait'); try { im = await Editor.image(x); draw(); } catch (e) { toast('Photo indisponible', e.message, 'err'); } view.classList.remove('wait'); strip.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.id === x.id)); panel(); };

    const keep = async (r) => { // r : zone, ou rien pour toute l'image
      const f = render(6000), z = r || [0, 0, 1, 1], o = h('canvas'); o.width = Math.max(1, Math.round(f.width * z[2])); o.height = Math.max(1, Math.round(f.height * z[3])); o.getContext('2d').drawImage(f, -Math.round(f.width * z[0]), -Math.round(f.height * z[1]));
      const u = o.toDataURL('image/jpeg', 0.94); const s = await storeDataURL(u, slugify(Cases.name(it) || 'photo') + '-capture.jpg', Cases.disk(D.c, 'Photos'));
      Cases.addItem(D.c, { kind: 'image', path: s.path, title: '', url: '', job: 'todo', ...Cases.from(it) }); n++; const mini = h('canvas'), kk = 260 / Math.max(o.width, o.height); mini.width = Math.max(1, o.width * kk); mini.height = Math.max(1, o.height * kk); mini.getContext('2d').drawImage(o, 0, 0, mini.width, mini.height); tray.push(mini.toDataURL('image/jpeg', 0.8), `${o.width} × ${o.height}`); toast('Capture gardée', 'Dans « ' + D.c.title + ' »');
    };
    const go = (b, r) => async () => { b.disabled = true; try { await keep(r()); } catch (e) { toast('Impossible', e.message, 'err'); } b.disabled = false; paintBar(); };
    let capBtn = null; const paintBar = () => { if (capBtn) { capBtn.disabled = !Z.r; capBtn.lastChild.textContent = Z.r ? 'Garder cette zone' : 'Dessine une zone sur la photo'; } };
    const rng = (k, l, min, max) => { const i = h('input', { type: 'range', min, max, value: A[k], 'aria-label': l }), v = h('span', { class: 'num' }, String(A[k])); i.addEventListener('input', () => { A[k] = Number(i.value); v.textContent = i.value; draw(); }); i.addEventListener('dblclick', () => { A[k] = 0; i.value = 0; v.textContent = '0'; draw(); }); return h('label', { class: 'ed-rng' }, h('span', null, l), i, v); };
    const panel = () => {
      modes.innerHTML = ''; for (const [k, l] of [['cap', 'Capturer'], ['pen', 'Dessiner'], ['adj', 'Régler']]) modes.append(h('button', { class: mode === k ? 'on' : '', role: 'tab', 'aria-selected': String(mode === k), onclick: () => { mode = k; panel(); } }, l));
      side.innerHTML = ''; Z.on = mode === 'cap'; if (!Z.on) Z.set(null); host.dataset.mode = mode; capBtn = null;
      const all = h('button', { class: 'btn', html: icon('download') + '<span>Garder la photo entière</span>' }); all.onclick = go(all, () => null);
      if (mode === 'cap') {
        side.append(h('p', { class: 'ed-tip' }, 'Trace un cadre sur ce qui t’intéresse : un détail, une pose, une texture. Tu peux en prendre autant que tu veux.'), h('div', { class: 'ed-chips' }, ...Editor.RATIOS.map(([l, r]) => h('button', { class: Z.ratio === r ? 'on' : '', onclick: () => { Z.fit(r); Z.ratio = r; panel2(); } }, l))));
        capBtn = h('button', { class: 'btn primary', html: icon('image') + '<span></span>' }); capBtn.onclick = go(capBtn, () => Z.r); side.append(capBtn, all); paintBar();
      } else if (mode === 'pen') {
        side.append(h('p', { class: 'ed-tip' }, 'Entoure une lumière, montre une direction avec une flèche.'), h('div', { class: 'ed-chips' }, ...[['pen', 'Crayon'], ['arrow', 'Flèche'], ['round', 'Cercle']].map(([k, l]) => h('button', { class: tool === k ? 'on' : '', onclick: () => { tool = k; panel(); } }, l))),
          h('div', { class: 'ed-cols' }, ...['#ff3b30', '#ffc21a', '#22b356', '#3f7cff', '#ffffff', '#000000'].map((k) => h('button', { class: col === k ? 'on' : '', style: { background: k }, 'aria-label': 'Couleur ' + k, onclick: () => { col = k; panel(); } }))),
          h('div', { class: 'ed-row' }, h('button', { class: 'btn sm', onclick: () => { A.marks.pop(); blit(); } }, 'Annuler le dernier'), h('button', { class: 'btn sm ghost', onclick: () => { A.marks = []; blit(); } }, 'Tout effacer')), all);
      } else {
        const turn = (d) => () => { A.rot = (A.rot + d + 360) % 360; draw(); };
        side.append(rng('exp', 'Lumière', -100, 100), rng('con', 'Contraste', -100, 100), rng('sat', 'Couleurs', -100, 100), rng('tmp', 'Chaleur', -100, 100),
          h('div', { class: 'ed-row' }, h('button', { class: 'btn sm', onclick: () => { A.sat = A.sat === -100 ? 0 : -100; panel(); draw(); } }, 'Noir et blanc'), h('button', { class: 'btn sm', onclick: turn(90) }, 'Tourner'), h('button', { class: 'btn sm', onclick: () => { A.flip = !A.flip; draw(); } }, 'Miroir'), h('button', { class: 'btn sm ghost', onclick: () => { const m = A.marks; A = zero(); A.marks = m; panel(); draw(); } }, 'Réinitialiser')), all);
      }
      function panel2() { side.querySelectorAll('.ed-chips button').forEach((b, i) => b.classList.toggle('on', Editor.RATIOS[i][1] === Z.ratio)); paintBar(); }
    };
    host.addEventListener('pointerdown', (e) => {
      if (mode !== 'pen' || e.button || !base) return; e.preventDefault(); host.setPointerCapture(e.pointerId); const pt = (ev) => { const b = host.getBoundingClientRect(); return [clamp((ev.clientX - b.left) / b.width, 0, 1), clamp((ev.clientY - b.top) / b.height, 0, 1)]; };
      const m = { k: tool, c: col, w: size, p: [pt(e)] }; A.marks.push(m); const mv = (ev) => { if (tool === 'pen') m.p.push(pt(ev)); else m.p[1] = pt(ev); blit(); }, up = () => { host.removeEventListener('pointermove', mv); host.removeEventListener('pointerup', up); if (m.p.length < 2) A.marks.pop(); }; host.addEventListener('pointermove', mv); host.addEventListener('pointerup', up);
    });
    const step = (d) => { const i = list.indexOf(it) + d; if (list[i]) load(list[i]); };
    const keys = (e) => { if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) || $('#overlay-root').children.length) return; if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'Enter' && Z.r) { e.preventDefault(); capBtn && capBtn.click(); } else if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); A.marks.pop(); base && blit(); } };
    document.addEventListener('keydown', keys);
    if (list.length > 1) for (const x of list) strip.append(h('button', { 'data-id': x.id, 'aria-label': Cases.name(x), onclick: () => load(x) }, x.thumb ? h('img', { src: x.thumb, alt: '' }) : null)); else strip.hidden = true;
    panel(); load(it);
  }
};

/* ================= VIDÉO ================= */
const VideoEditor = {
  async open(c, it, t0 = 0) {
    const u = await Cases.src(it); if (!u) { toast('Vidéo indisponible', 'Branche ton disque, ou ouvre Plateau sur ton Mac.'); return; }
    const D = Editor.dest(c), tray = Editor.tray(); let n = 0, a = 0, b = 0, dur = it.dur || 0, loop = false, playing = null, dead = false;
    const v = h('video', { src: u, playsinline: true, preload: 'auto' }), host = h('div', { class: 'ed-host' }, v), view = h('div', { class: 'ed-view' }, host);
    const ed = Editor.open({ title: 'Éditeur vidéo', cls: 'video', tools: D.el, onClose: () => { dead = true; document.removeEventListener('keydown', keys); ro.disconnect(); v.pause(); v.removeAttribute('src'); v.load(); App.rerender(); } });
    const Z = Editor.crop(host, () => paintKeep()), S = it.shots = it.shots && it.shots.length ? it.shots : [{ id: uid('s'), t: 0, end: dur || 1, size: '', move: '', note: '' }], M = it.montage = it.montage || [];
    const size0 = () => { if (!v.videoWidth) return; const k = Math.min(view.clientWidth / v.videoWidth, view.clientHeight / v.videoHeight); host.style.width = v.videoWidth * k + 'px'; host.style.height = v.videoHeight * k + 'px'; }; const ro = new ResizeObserver(size0); ro.observe(view);

    /* transport */
    const time = h('span', { class: 'num ed-time' }), play = h('button', { class: 'btn icon primary', title: 'Lecture (Espace)', html: icon('play') });
    const toggle = () => { playing = null; if (v.paused) { if (b > a && (v.currentTime < a - 0.05 || v.currentTime >= b - 0.03)) v.currentTime = a; v.play().catch(() => {}); } else v.pause(); }; play.onclick = toggle;
    v.addEventListener('play', () => { play.innerHTML = icon('pause'); }); v.addEventListener('pause', () => { play.innerHTML = icon('play'); });
    const seekTo = (t) => { v.pause(); playing = null; v.currentTime = clamp(t, 0, Math.max(0, dur - 0.02)); };
    const speeds = h('div', { class: 'ed-chips' }, ...[0.25, 0.5, 1, 2].map((s) => h('button', { class: s === 1 ? 'on' : '', onclick: (e) => { v.playbackRate = s; speeds.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === e.currentTarget)); } }, String(s).replace('.', ',') + '×')));
    const loopB = h('button', { class: 'btn sm', 'aria-pressed': 'false', html: icon('sync') + 'En boucle', onclick: () => { loop = !loop; loopB.classList.toggle('on', loop); loopB.setAttribute('aria-pressed', String(loop)); } });
    const bar = h('div', { class: 'ed-trans' }, h('button', { class: 'btn icon ghost', title: 'Image précédente (←)', html: icon('left'), onclick: () => seekTo(v.currentTime - 1 / 25) }), play, h('button', { class: 'btn icon ghost', title: 'Image suivante (→)', html: icon('right'), onclick: () => seekTo(v.currentTime + 1 / 25) }), time, speeds, loopB);

    /* frise : plans, passage choisi, tête de lecture */
    const track = h('div', { class: 'ed-track' }), segs = h('div', { class: 'ed-segs' }), rng = h('div', { class: 'ed-sel' }, h('i', { class: 'l', title: 'Début du passage' }), h('i', { class: 'r', title: 'Fin du passage' })), head = h('div', { class: 'ed-play' }); track.append(segs, rng, head);
    const shotAt = (t) => S.find((s) => t >= s.t && t < s.end) || S[S.length - 1];
    const paintSel = () => { rng.style.left = a / dur * 100 + '%'; rng.style.width = (b - a) / dur * 100 + '%'; paintKeep(); };
    const paintSegs = () => { segs.innerHTML = ''; S.forEach((s, i) => segs.append(h('div', { class: 'seg-s', style: { flexGrow: String(Math.max(0.01, s.end - s.t)), backgroundImage: s.thumb ? `url(${s.thumb})` : null } }, h('b', null, String(i + 1))))); };
    const pos = (e) => { const r = track.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * dur; };
    track.addEventListener('pointerdown', (e) => {
      if (e.button || !dur) return; e.preventDefault(); track.setPointerCapture(e.pointerId); const hd = e.target.closest('.ed-sel i'), k = hd && (hd.classList.contains('l') ? 'l' : 'r'); let moved = false; const x0 = e.clientX;
      const mv = (ev) => { if (Math.abs(ev.clientX - x0) > 3) moved = true; const t = pos(ev); if (k === 'l') { a = Math.min(t, b - 0.1); seekTo(a); paintSel(); } else if (k === 'r') { b = Math.max(t, a + 0.1); seekTo(b); paintSel(); } else seekTo(t); };
      const up = (ev) => { track.removeEventListener('pointermove', mv); track.removeEventListener('pointerup', up); if (!moved && !k) { const s = shotAt(pos(ev)); a = s.t; b = s.end; seekTo(pos(ev)); paintSel(); } }; track.addEventListener('pointermove', mv); track.addEventListener('pointerup', up); if (!k) seekTo(pos(e));
    });
    const tick = () => { if (dead) return; const t = v.currentTime; if (dur) head.style.left = t / dur * 100 + '%'; time.textContent = clipTC(t).slice(0, -1) + ' / ' + clipTC(dur).slice(0, -1);
      if (playing && t >= playing.list[playing.i].end - 0.04) { playing.i++; if (playing.i >= playing.list.length) { if (loop) playing.i = 0; else { playing = null; v.pause(); } } if (playing) { v.currentTime = playing.list[playing.i].t + 0.01; } paintMont(); }
      else if (!playing && !v.paused && b > a && t >= b - 0.03 && t < b + 0.3) { if (loop) v.currentTime = a; else v.pause(); } requestAnimationFrame(tick); };

    /* actions */
    const dress = async (l) => { paintSegs(); save(); if (Bridge.native || /^idb:/.test(it.path || '')) { await Cuts.dress(it.path, l).catch(() => {}); save(); if (!dead) paintSegs(); } };
    const cut = () => { const t = +v.currentTime.toFixed(2), i = S.findIndex((s) => t > s.t + 0.06 && t < s.end - 0.06); if (i < 0) { toast('Il y a déjà une coupe ici'); return; } const s = S[i], x = { id: uid('s'), t, end: s.end, size: '', move: s.move || '', note: '' }; s.end = t; S.splice(i + 1, 0, x); a = x.t; b = x.end; paintSel(); dress([s, x]); };
    const merge = () => { const i = S.indexOf(shotAt(v.currentTime)); if (i < 1) { toast('C’est le premier plan'); return; } S[i - 1].end = S[i].end; S.splice(i, 1); a = S[i - 1].t; b = S[i - 1].end; paintSel(); dress([S[i - 1]]); };
    const snap = async () => {
      const t = v.currentTime, r = Z.r; v.pause(); let path = await Cases.still(it, t, Cases.disk(D.c, 'Photos')), u2 = Bridge.native ? await Bridge.call('imageDataURL', { path, max: r ? 4096 : 500 }) : await grabFrame(u, t, r ? 1600 : 400);
      if (r) { const im = await loadImg(u2), o = h('canvas'); o.width = Math.round(im.naturalWidth * r[2]); o.height = Math.round(im.naturalHeight * r[3]); o.getContext('2d').drawImage(im, -im.naturalWidth * r[0], -im.naturalHeight * r[1]); u2 = o.toDataURL('image/jpeg', 0.94); path = (await storeDataURL(u2, slugify(Cases.name(it)) + '-detail.jpg', Cases.disk(D.c, 'Photos'))).path; }
      Cases.addItem(D.c, { kind: 'image', path, title: '', url: '', job: 'todo', ...Cases.from(it) }); n++; tray.push(u2, clipTC(t).slice(0, -1)); toast('Photo gardée', 'Dans « ' + D.c.title + ' »');
    };
    const extract = async () => {
      if (b - a > 60) throw new Error('Un extrait fait 60 secondes au maximum.'); v.pause(); const r = await Bridge.call('trimVideo', { path: it.path, start: a, end: b, folder: Cases.disk(D.c, 'Vidéos'), name: slugify(Cases.name(it)) + '-extrait', crop: Z.r || undefined });
      Cases.addItem(D.c, { kind: 'video', path: r.path, title: '', url: '', job: 'todo', ...Cases.from(it) }); n++; const s = shotAt((a + b) / 2); tray.push(s.thumb || it.thumb, Cuts.s1(b - a), true); toast('Extrait gardé', 'Dans « ' + D.c.title + ' »');
    };
    const act = (cls, ic, l, f, key) => { const x = h('button', { class: 'btn ' + cls, title: key ? `Touche ${key}` : '', html: icon(ic) + '<span>' + l + '</span>' }); x.onclick = async () => { if (!v.videoWidth) { toast('Vidéo pas encore prête'); return; } x.disabled = true; try { await f(); } catch (e) { toast('Impossible', e.message, 'err'); } x.disabled = false; }; return x; };
    const snapB = act('primary', 'image', 'Garder la photo', snap, 'C'), exB = act('', 'video', 'Garder l’extrait', extract, 'E');
    function paintKeep() { snapB.lastChild.textContent = Z.r ? 'Garder la photo recadrée' : 'Garder la photo'; exB.lastChild.textContent = `Garder l’extrait, ${Cuts.s1(Math.max(0, b - a))}`; }
    const chips = h('div', { class: 'ed-chips' }, h('button', { class: 'on', onclick: () => ratio(null) }, 'Image entière'), ...Editor.RATIOS.map(([l, r]) => h('button', { onclick: () => ratio(r) }, l)));
    const ratio = (r) => { Z.on = r !== null; host.classList.toggle('cropping', Z.on); if (r === null) { Z.set(null); Z.ratio = 0; } else { Z.fit(r || 0); if (!r) { Z.ratio = 0; if (!Z.r) Z.set([0.15, 0.15, 0.7, 0.7]); } } [...chips.children].forEach((x, i) => x.classList.toggle('on', r === null ? !i : i > 0 && Editor.RATIOS[i - 1][1] === r)); paintKeep(); };

    /* montage : une suite de passages, dans l'ordre voulu */
    const mont = h('div', { class: 'ed-mont' });
    const paintMont = () => {
      mont.innerHTML = ''; M.forEach((m, i) => { const mv = (d) => () => { const j = i + d; if (j < 0 || j >= M.length) return; M.splice(j, 0, ...M.splice(i, 1)); save(); paintMont(); }, s = shotAt((m.t + m.end) / 2);
        const el = h('div', { class: 'ed-m' + (playing && playing.i === i ? ' on' : ''), draggable: true }, h('button', { class: 'pic', title: 'Revoir', style: { backgroundImage: s && s.thumb ? `url(${s.thumb})` : null }, onclick: () => { a = m.t; b = m.end; paintSel(); v.currentTime = a; v.play().catch(() => {}); } }, h('span', { class: 'num' }, Cuts.s1(m.end - m.t))), h('div', null, h('button', { title: 'Avancer', disabled: !i, html: icon('left'), onclick: mv(-1) }), h('button', { title: 'Retirer', html: icon('x'), onclick: () => { M.splice(i, 1); save(); paintMont(); } }), h('button', { title: 'Reculer', disabled: i === M.length - 1, html: icon('right'), onclick: mv(1) })));
        el.addEventListener('dragstart', (e) => e.dataTransfer.setData('text/x-m', String(i))); el.addEventListener('dragover', (e) => e.preventDefault()); el.addEventListener('drop', (e) => { e.preventDefault(); const j = Number(e.dataTransfer.getData('text/x-m')); if (!Number.isInteger(j) || j === i) return; M.splice(i, 0, ...M.splice(j, 1)); save(); paintMont(); }); mont.append(el); });
      if (!M.length) mont.append(h('p', { class: 'ed-tip' }, 'Remonte la vidéo à ta façon : choisis un passage, ajoute-le, change l’ordre et regarde ce que ça donne.'));
      playM.disabled = !M.length;
    };
    const addM = h('button', { class: 'btn sm', html: icon('plus') + 'Ajouter le passage', onclick: () => { M.push({ t: +a.toFixed(2), end: +b.toFixed(2) }); save(); paintMont(); } }), playM = h('button', { class: 'btn sm', html: icon('play') + 'Lire mon montage', onclick: () => { playing = { list: M, i: 0 }; v.currentTime = M[0].t + 0.01; v.play().catch(() => {}); paintMont(); } });

    ed.body.append(h('div', { class: 'ed-main' }, view, bar, track, h('div', { class: 'ed-row cuts' }, h('button', { class: 'btn sm', title: 'Touche K', html: icon('plus') + 'Couper ici', onclick: cut }), h('button', { class: 'btn sm', html: icon('left') + 'Coller au plan d’avant', onclick: merge }), h('button', { class: 'btn sm ghost', title: 'Touche I', onclick: () => { a = Math.min(v.currentTime, b - 0.1); paintSel(); } }, 'Début ici'), h('button', { class: 'btn sm ghost', title: 'Touche O', onclick: () => { b = Math.max(v.currentTime, a + 0.1); paintSel(); } }, 'Fin ici'))),
      h('aside', { class: 'ed-panel' }, h('h3', null, 'Garder'), h('div', { class: 'ed-side' }, chips, snapB, exB), h('h3', null, 'Mon montage'), mont, h('div', { class: 'ed-row' }, addM, playM), tray));
    const keys = (e) => { if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || $('#overlay-root').children.length || e.metaKey || e.ctrlKey) return; const k = e.key.toLowerCase(), f = { ' ': toggle, arrowleft: () => seekTo(v.currentTime - (e.shiftKey ? 1 : 1 / 25)), arrowright: () => seekTo(v.currentTime + (e.shiftKey ? 1 : 1 / 25)), k: cut, i: () => { a = Math.min(v.currentTime, b - 0.1); paintSel(); }, o: () => { b = Math.max(v.currentTime, a + 0.1); paintSel(); }, c: () => snapB.click(), e: () => exB.click(), l: () => loopB.click() }[k]; if (f) { e.preventDefault(); f(); } };
    document.addEventListener('keydown', keys);
    const ready = () => { if (dead) return; dur = v.duration || dur; if (S.length === 1) S[0].end = dur; const s = shotAt(t0); a = s.t; b = s.end; v.currentTime = t0 || 0.05; size0(); paintSegs(); paintSel(); paintMont(); if (S.some((x) => !x.thumb)) dress(S.filter((x) => !x.thumb)); };
    v.readyState >= 1 ? ready() : v.addEventListener('loadedmetadata', ready, { once: true }); paintMont(); paintKeep(); tick();
  }
};

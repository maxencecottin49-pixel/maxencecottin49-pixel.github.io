/* Plateau — composants d'interface */
'use strict';

function toast(title, body = '', kind = '', act = null) {
  const el = h('div', { class: 'toast ' + kind, role: 'status' }, h('div', null, h('b', null, title), body ? h('span', null, body) : null), act ? h('button', { class: 'btn sm', onclick: () => { el.remove(); act.run(); } }, act.label) : null);
  $('#toasts').append(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 320); }, kind === 'err' || act ? 6500 : 3800);
  return el;
}

async function notifyUser(title, body) {
  toast(title, body);
  if (DB && DB.settings.notify === false) return;
  try { await Bridge.call('notify', { title, body }); } catch { /* notifications facultatives */ }
}

/* ---- Modales ---- */
function modal({ title, body, foot, size = '', onClose, tile, free }) {
  const root = $('#overlay-root');
  const close = () => { bd.remove(); document.removeEventListener('keydown', onKey); onClose && onClose(); };
  const onKey = (e) => { if (e.key === 'Escape' && root.lastElementChild === bd) { e.stopPropagation(); close(); } };
  const m = h('div', { class: 'modal ' + size, role: 'dialog', 'aria-modal': 'true' },
    h('div', { class: 'modal-head' }, tile ? frag(tile) : null, h('h2', null, title), h('button', { class: 'btn icon sm ghost x', title: 'Fermer', onclick: close, html: icon('x') })),
    h('div', { class: 'modal-body' }, body),
    foot ? h('div', { class: 'modal-foot' }, ...[].concat(foot)) : null);
  const bd = h('div', { class: 'backdrop', onmousedown: (e) => { if (e.target === bd) close(); } }, m);
  root.append(bd); document.addEventListener('keydown', onKey);
  // Espace Projet (lecture seule) : les fenêtres ouvertes depuis le projet sont figées aussi
  if (!free && typeof Versioning !== 'undefined' && Versioning.ro() && Versioning.clickInProject) { m.classList.add('ro'); requestAnimationFrame(() => Versioning.lock(m.querySelector('.modal-body'))); }
  setTimeout(() => { const f = m.querySelector('[autofocus], .modal-body input, .modal-body textarea, .modal-body select'); f && f.focus(); }, 30);
  return { close, el: m };
}

function confirmBox(title, text, okLabel = 'Supprimer', danger = true) {
  return new Promise((resolve) => {
    let done = false;
    const ok = h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), onclick: () => { done = true; m.close(); resolve(true); } }, okLabel);
    const m = modal({ title, body: h('p', { class: 'muted', style: { margin: 0 } }, text), foot: [h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Annuler'), ok], onClose: () => { if (!done) resolve(false); } });
    setTimeout(() => ok.focus(), 40);
  });
}

/* Formulaire générique en modale : fields = [{key,label,type,options,full,placeholder}] */
function formModal({ title, fields, values = {}, okLabel = 'Enregistrer', size = '', extra, tile, free }) {
  return new Promise((resolve) => {
    const data = clone(values); let done = false;
    const grid = h('div', { class: 'form-grid' });
    for (const f of fields) grid.append(field(f.label, f.type === 'dateTBD' ? dateTBD(data, f.key) : input(data, f.key, f), f.full ? 'full' : ''));
    const body = h('div', null, grid, extra || null);
    const submit = () => { for (const f of fields) if (f.required && !String(data[f.key] || '').trim()) { toast('Champ requis', f.label, 'err'); return; } done = true; m.close(); resolve(data); };
    const m = modal({ title, body, size, tile, free, foot: [h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Annuler'), h('button', { class: 'btn primary', onclick: submit }, okLabel)], onClose: () => { if (!done) resolve(null); } });
    m.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(); });
  });
}

function field(label, control, cls = '') { return h('label', { class: 'field ' + cls }, h('span', null, label), control); }

/* Champ lié à obj[key] ; onChange appelé à chaque saisie */
function input(obj, key, opt = {}, onChange) {
  const t = opt.type || 'text';
  let el;
  if (t === 'textarea') el = h('textarea', { class: 'input', rows: opt.rows || 4, placeholder: opt.placeholder || '' });
  else if (t === 'select') { el = h('select', { class: 'input' }); for (const o of opt.options || []) { const [v, l] = Array.isArray(o) ? o : [o, o]; el.append(h('option', { value: v }, l)); } }
  else if (t === 'check') { el = h('input', { type: 'checkbox' }); el.checked = !!obj[key]; el.addEventListener('change', () => { obj[key] = el.checked; onChange && onChange(); }); return h('span', { class: 'check' }, el, opt.checkLabel || ''); }
  else el = h('input', { class: 'input', type: t, placeholder: opt.placeholder || '', step: opt.step || null, min: opt.min ?? null });
  el.value = obj[key] ?? '';
  if (opt.list && opt.list.length && el.tagName === 'INPUT') { const id = uid('dl'); el.setAttribute('list', id); el.setAttribute('autocomplete', 'off'); const dl = h('datalist', { id }, ...opt.list.map((v) => h('option', { value: v }))); queueMicrotask(() => el.after(dl)); }
  el.addEventListener(t === 'select' ? 'change' : 'input', () => { obj[key] = t === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value; onChange && onChange(el.value); });
  return el;
}

/* Date avec option « À définir » : obj[key] = date ISO, obj[key + 'TBD'] = true tant qu'elle n'est pas fixée */
function dateTBD(obj, key, onChange) {
  const tk = key + 'TBD';
  const el = h('input', { class: 'input', type: 'date' }); el.value = obj[key] || '';
  const btn = h('button', { type: 'button', class: 'tbd-toggle' });
  const box = h('div', { class: 'date-tbd' }, el, btn);
  const paint = () => {
    const on = !!obj[tk];
    box.classList.toggle('on', on); btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? 'À définir' : 'À définir ?';
    btn.title = on ? 'Choisir une date' : 'La date n’est pas encore fixée';
  };
  el.addEventListener('input', () => { obj[key] = el.value; if (el.value) obj[tk] = false; paint(); onChange && onChange(el.value); });
  btn.addEventListener('click', (e) => { e.preventDefault(); obj[tk] = !obj[tk]; paint(); if (!obj[tk]) setTimeout(() => { el.focus(); try { el.showPicker(); } catch { /* */ } }, 0); onChange && onChange(); });
  paint(); return box;
}

/* ---- Menu contextuel ---- */
function popMenu(anchor, items) {
  $$('.menu').forEach((m) => m.remove());
  const m = h('div', { class: 'menu' });
  for (const it of items) {
    if (it === '-') { m.append(h('hr')); continue; }
    m.append(h('button', { class: it.danger ? 'danger' : '', style: it.danger ? { color: 'var(--rec)' } : null, onclick: () => { m.remove(); it.run(); }, html: (it.icon ? icon(it.icon) : '') + `<span>${esc(it.label)}</span>` }));
  }
  document.body.append(m);
  const r = anchor.getBoundingClientRect();
  const mw = m.offsetWidth, mh = m.offsetHeight; // sur téléphone, la feuille de style le pose en bas de l'écran
  m.style.left = Math.min(r.left, innerWidth - mw - 10) + 'px';
  m.style.top = (r.bottom + mh + 8 > innerHeight ? r.top - mh - 6 : r.bottom + 6) + 'px';
  // pointerdown, pas mousedown : iOS n'envoie pas d'événement souris quand on touche une zone vide
  setTimeout(() => document.addEventListener('pointerdown', function off(e) {
    if (m.contains(e.target)) return;
    document.removeEventListener('pointerdown', off, true); if (!m.isConnected) return; m.remove();
    if (e.pointerType === 'mouse') return;
    const eat = (x) => { x.preventDefault(); x.stopPropagation(); }; // le doigt qui ferme le menu n'ouvre rien d'autre
    document.addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => document.removeEventListener('click', eat, true), 400);
  }, true), 0);
}

/* ---- Tableau éditable ---- */
function Grid(cfg) {
  const { rows, columns, onChange, newRow, addLabel = 'Ajouter une ligne', empty = 'Aucune ligne pour l’instant.', footer, csvName, rowClass, duplicate, enterAdds, enterFocus, fit, cls, rowMenu } = cfg;
  const wrap = h('div', { class: 'grid-wrap' + (fit ? ' fit' : '') + (cls ? ' ' + cls : '') });
  const table = h('table', { class: 'grid' + (fit ? ' fit' : '') });
  // fit : le tableau tient dans la largeur de la page (colonnes à largeur fixe, sauf celles sans width qui se partagent le reste)
  const W = (c) => (typeof c.width === 'string' ? c.width : c.width ? c.width + 'px' : '');
  if (fit) table.append(h('colgroup', null, h('col', { style: { width: '24px' } }), ...columns.map((c) => h('col', { style: { width: W(c) } })), h('col', { style: { width: (rowMenu ? 3 : duplicate ? 2 : 1) * 30 + 8 + 'px' } })));
  const thead = h('thead', null, h('tr', null, h('th', null, ''), ...columns.map((c) => h('th', { style: { minWidth: fit ? '' : (c.width || 120) + 'px', textAlign: c.type === 'number' ? 'right' : '' } }, c.label)), h('th', null, '')));
  const tbody = h('tbody');
  const foot = h('div', { class: 'grid-foot' });
  table.append(thead, tbody);
  wrap.append(table, foot);
  let dragIdx = null;

  function cellFor(row, c) {
    const change = () => { onChange && onChange(row, c.key); if (footer) renderFoot(); };
    if (c.type === 'check') { const el = h('input', { type: 'checkbox', class: 'check' }); el.checked = !!row[c.key]; el.style.accentColor = 'var(--c-lime)'; el.addEventListener('change', () => { row[c.key] = el.checked; change(); }); return h('div', { style: { textAlign: 'center' } }, el); }
    if (c.type === 'select') {
      const el = h('select', { class: 'cell' });
      const opts = typeof c.options === 'function' ? c.options(row) : c.options;
      for (const o of opts) { const [v, l] = Array.isArray(o) ? o : [o, o]; el.append(h('option', { value: v }, l)); }
      el.value = row[c.key] ?? ''; el.addEventListener('change', () => { row[c.key] = el.value; change(); if (c.color) el.style.color = c.color(el.value) || ''; });
      if (c.color) el.style.color = c.color(el.value) || '';
      return el;
    }
    if (c.type === 'textarea') { const el = h('textarea', { class: 'cell', rows: 1, placeholder: c.placeholder || '' }); el.value = row[c.key] ?? ''; el.addEventListener('input', () => { row[c.key] = el.value; change(); }); return el; }
    const el = h('input', { class: 'cell' + (c.type === 'number' ? ' num' : ''), type: c.type || 'text', placeholder: c.placeholder || '', step: c.step || null, list: c.list || null });
    el.value = row[c.key] ?? '';
    el.addEventListener('input', () => { row[c.key] = c.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value; change(); });
    return el;
  }

  function renderBody() {
    tbody.innerHTML = '';
    if (!rows.length) { tbody.append(h('tr', null, h('td', { colspan: columns.length + 2, class: 'grid-empty' }, empty))); }
    rows.forEach((row, i) => {
      const tr = h('tr', { draggable: false, class: rowClass ? rowClass(row) : '' });
      const handle = h('td', { class: 'c-handle', title: 'Glisser pour réordonner', html: icon('grip') });
      handle.addEventListener('mousedown', () => { tr.draggable = true; });
      tr.addEventListener('dragstart', (e) => { dragIdx = i; tr.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
      tr.addEventListener('dragend', () => { tr.draggable = false; tr.classList.remove('dragging'); $$('.drop-before', tbody).forEach((x) => x.classList.remove('drop-before')); });
      tr.addEventListener('dragover', (e) => { if (dragIdx === null) return; e.preventDefault(); $$('.drop-before', tbody).forEach((x) => x.classList.remove('drop-before')); tr.classList.add('drop-before'); });
      tr.addEventListener('drop', (e) => { e.preventDefault(); if (dragIdx === null || dragIdx === i) return; const [m] = rows.splice(dragIdx, 1); rows.splice(dragIdx < i ? i - 1 : i, 0, m); dragIdx = null; onChange && onChange(); renderBody(); });
      tr.append(handle);
      for (const c of columns) tr.append(h('td', null, c.render ? c.render(row, () => { onChange && onChange(row, c.key); }) : cellFor(row, c)));
      tr.append(h('td', { class: 'c-act' }, rowMenu ? h('button', { class: 'btn icon sm ghost', title: 'Options', html: icon('more'), onclick: (e) => popMenu(e.currentTarget, rowMenu(row)) }) : null, duplicate ? h('button', { class: 'btn icon sm ghost', title: 'Dupliquer', html: icon('copy'), onclick: () => { const c = duplicate(row); rows.splice(rows.indexOf(row) + 1, 0, c); onChange && onChange(); renderBody(); renderFoot(); } }) : null, h('button', { class: 'btn icon sm ghost', title: 'Supprimer la ligne', html: icon('trash'), onclick: () => { rows.splice(rows.indexOf(row), 1); onChange && onChange(); renderBody(); renderFoot(); } })));
      tbody.append(tr);
    });
  }
  function renderFoot() {
    foot.innerHTML = '';
    const add = h('button', { class: 'btn sm primary', html: icon('plus') + esc(addLabel), onclick: () => { const r = newRow(); rows.push(r); onChange && onChange(); renderBody(); renderFoot(); const last = tbody.lastElementChild; const f = last && last.querySelector('input.cell, textarea.cell'); f && f.focus(); } });
    foot.append(add);
    if (footer) foot.append(h('span', { html: footer(rows) }));
    foot.append(h('span', { class: 'spacer' }));
    if (csvName) foot.append(h('button', { class: 'btn sm ghost', html: icon('download') + 'Exporter en CSV', onclick: () => Bridge.call('saveText', { filename: csvName + '.csv', text: toCSV(rows, columns.filter((c) => !c.render)), type: 'text/csv', folder: 'CSV' }).then((r) => r && r.path && toast('CSV exporté', r.path)) }));
  }
  // Entrée dans un champ (⌘ Entrée dans un texte long) : nouvelle ligne juste en dessous
  if (enterAdds) tbody.addEventListener('keydown', (e) => {
    const t = e.target;
    if (e.key !== 'Enter' || e.isComposing || !t.classList || !t.classList.contains('cell') || t.tagName === 'SELECT') return;
    if (t.tagName === 'TEXTAREA' && !(e.metaKey || e.ctrlKey)) return;
    e.preventDefault();
    const tr = t.closest('tr'), i = Array.from(tbody.children).indexOf(tr), fc = enterFocus ? columns.findIndex((c) => c.key === enterFocus) : -1, col = fc >= 0 ? fc + 1 : Array.from(tr.children).indexOf(t.closest('td'));
    const r = newRow(rows[i]); rows.splice(i + 1, 0, r); onChange && onChange(); renderBody(); renderFoot();
    const ntr = tbody.children[i + 1], td = ntr && ntr.children[col];
    const fo = (td && td.querySelector('input.cell, textarea.cell')) || (ntr && ntr.querySelector('input.cell, textarea.cell'));
    if (fo) fo.focus();
  });
  renderBody(); renderFoot();
  wrap.refresh = () => { renderBody(); renderFoot(); };
  return wrap;
}

/* ---- Visualisations ---- */
function donut(pct, { size = 150, stroke = 18, color = 'var(--ink)', track = 'rgba(11,11,11,.14)', label, sub } = {}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - clamp(pct, 0, 100) / 100);
  return `<div class="donut" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${track}" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}"/></svg><div class="lbl"><div><b>${label ?? Math.round(pct) + '%'}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div></div></div>`;
}
function bars(values, labels) {
  const max = Math.max(1, ...values);
  return `<div class="bars">${values.map((v) => `<i style="height:${Math.max(6, (v / max) * 100)}%" title="${v}"></i>`).join('')}</div><div class="bars-x">${labels.map((l) => `<span>${esc(l)}</span>`).join('')}</div>`;
}

/* Sélecteur de couleur de projet */
function colorPicker(value, onPick) {
  const w = h('div', { class: 'row', style: { gap: '6px' } });
  for (const c of COLORS) {
    const b = h('button', { class: 'btn icon sm', title: c, style: { background: colorVar(c), borderColor: value === c ? 'var(--text)' : 'transparent', borderWidth: '2px' }, onclick: (e) => { e.preventDefault(); onPick(c); $$('button', w).forEach((x) => (x.style.borderColor = 'transparent')); b.style.borderColor = 'var(--text)'; } });
    w.append(b);
  }
  return w;
}

/* Saisie d'étiquettes séparées par des virgules */
function tagsInput(obj, key = 'tags', onChange) {
  const el = h('input', { class: 'input', placeholder: 'étiquettes, séparées par des virgules' });
  el.value = (obj[key] || []).join(', ');
  el.addEventListener('input', () => { obj[key] = el.value.split(',').map((s) => s.trim()).filter(Boolean); onChange && onChange(); });
  return el;
}

/* Lecteur vidéo intégré : YouTube, Vimeo, Instagram (reels et posts) ou fichier.
   Avec capture : bouton « Capturer ce moment » (touche C) → capture({ path, time }) */
function playVideo({ url, path, title, note, capture, folder }) {
  const v = path ? { provider: 'Fichier' } : url ? parseVideoURL(url) : null;
  if (!v) { if (url) Bridge.call('openURL', { url }); return; }
  let player;
  if (v.provider === 'Fichier') player = h('video', { class: 'vp-file', src: path ? Bridge.urlFor(path) : url, controls: true, autoplay: true, playsinline: true });
  else player = h('iframe', { class: 'vp-frame' + (v.vertical ? ' vertical' : ''), src: videoEmbedURL(v), allow: 'autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write', allowfullscreen: true });
  const stage = h('div', { class: 'vp-stage' }, player);
  const strip = h('div', { class: 'vp-caps' });
  let n = 0;
  async function grab() {
    if (!capture) return;
    try {
      const c = await captureMedia(player, { title, folder });
      stage.classList.remove('flash'); void stage.offsetWidth; stage.classList.add('flash');
      n++; strip.hidden = false;
      strip.append(h('figure', null, h('img', { src: Bridge.urlFor(c.path), alt: '' }), c.time ? h('figcaption', null, c.time) : null));
      strip.scrollLeft = strip.scrollWidth;
      capture(c);
      count.textContent = `${n} capture${n > 1 ? 's' : ''} ajoutée${n > 1 ? 's' : ''} au moodboard`;
    } catch (e) { toast('Capture impossible', e.message, 'err'); }
  }
  const count = h('span', { class: 'dim' }, capture ? (v.provider === 'Fichier' ? 'Mets en pause sur le bon moment, puis capture.' : 'Mets en pause sur le bon moment, puis capture (C).') : '');
  const foot = [];
  if (capture) foot.push(h('button', { class: 'btn primary', html: icon('camera') + 'Capturer ce moment', title: 'Touche C', onclick: grab }));
  if (url) foot.push(h('button', { class: 'btn', html: icon('external') + 'Ouvrir sur ' + (v.provider === 'Fichier' ? 'le web' : v.provider), onclick: () => Bridge.call('openURL', { url }) }));
  const onKey = (e) => { if ((e.key === 'c' || e.key === 'C') && !e.metaKey && !e.ctrlKey && !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) { e.preventDefault(); grab(); } };
  if (capture) document.addEventListener('keydown', onKey);
  strip.hidden = true;
  const m = modal({ title: title || (v.provider === 'Instagram' ? (v.kind === 'reel' ? 'Reel Instagram' : 'Post Instagram') : 'Vidéo'), size: v.vertical ? 'vp-v' : 'xl',
    body: h('div', { class: 'vp' }, stage, capture ? h('div', { class: 'vp-bar' }, count) : null, strip, note ? h('p', { class: 'muted vp-note' }, note) : null),
    foot: foot.length ? foot : null,
    onClose: () => { document.removeEventListener('keydown', onKey); if (player.tagName === 'VIDEO') player.pause(); player.src = 'about:blank'; } });
  return m;
}
/* Capture l'image affichée par un lecteur (balise <video> ou <iframe>) → { path, time } */
async function captureMedia(el, { title, folder } = {}) {
  const base = (slugify(title || 'video').slice(0, 40) || 'video');
  const fmtT = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  if (el.tagName === 'VIDEO') {
    if (!el.videoWidth) throw new Error('Lance la lecture de la vidéo, puis capture.');
    const time = fmtT(el.currentTime);
    const cv = h('canvas'); cv.width = el.videoWidth; cv.height = el.videoHeight;
    cv.getContext('2d').drawImage(el, 0, 0);
    const res = await storeDataURL(cv.toDataURL('image/jpeg', 0.92), `${base}-${time.replace(':', 'm')}s.jpg`, folder || 'Captures');
    return { path: res.path, time };
  }
  if (!Bridge.native && !(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia)) throw new Error('La capture des vidéos en ligne se fait dans l’app Mac de Plateau.');
  const r = el.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) throw new Error('Fais défiler pour que la vidéo soit visible.');
  const x = Math.max(0, r.left), y = Math.max(0, r.top), w = Math.min(innerWidth, r.right) - x, hh = Math.min(innerHeight, r.bottom) - y;
  const res = await Bridge.call('captureRect', { x, y, w, h: hh, folder: folder || 'Captures', name: `${base}-${Date.now().toString(36)}` });
  return { path: res.path, time: '' };
}
/* Enregistre une image (data URL) dans les médias de Plateau → { path } */
async function storeDataURL(dataURL, name, folder) {
  if (Bridge.native) return Bridge.call('storeFile', { name, dataURL, folder });
  const blob = await (await fetch(dataURL)).blob();
  return Bridge.call('storeFile', { name, file: new File([blob], name, { type: blob.type }) });
}
/* Vignette Instagram (Instagram ne fournit pas d'aperçu sans compte) */
function igThumb(cls = '') { return h('div', { class: 'ig-thumb ' + cls, html: `${icon('play')}<span>Instagram</span>` }); }

function emptyState(text, btnLabel, run) {
  return h('div', { class: 'empty' }, h('p', null, text), btnLabel ? h('button', { class: 'btn primary', html: icon('plus') + esc(btnLabel), onclick: run }) : null);
}

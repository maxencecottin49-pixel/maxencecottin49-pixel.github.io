/* Plateau — clips : un petit extrait (début–fin) d'une vidéo de référence, joué en boucle sur les planches */
'use strict';

const CLIP_MAX = 60;
const clipTC = (t) => { t = Math.max(0, t || 0); const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(2).padStart(5, '0')}`; };
function clipParseTC(v) {
  const m = /^\s*(?:(\d+):)?(\d+(?:[.,]\d+)?)\s*$/.exec(String(v || ''));
  return m ? (Number(m[1] || 0) * 60 + Number(m[2].replace(',', '.'))) : null;
}

/* Lecteur pilotable : fichier (<video>) ou YouTube / Vimeo (iframe + messages) */
function clipPlayer(src) {
  const listeners = new Set(), emit = () => listeners.forEach((f) => f());
  const P = { t: 0, dur: 0, playing: false, kind: src.kind, onUpdate: (f) => listeners.add(f) };
  if (src.kind === 'file') {
    const v = h('video', { class: 'clip-media', src: src.src, preload: 'auto', playsinline: true });
    v.muted = false;
    v.addEventListener('loadedmetadata', () => { P.dur = v.duration || 0; emit(); });
    v.addEventListener('play', () => { P.playing = true; emit(); });
    v.addEventListener('pause', () => { P.playing = false; emit(); });
    let raf = 0;
    const tick = () => { P.t = v.currentTime; emit(); raf = v.isConnected ? requestAnimationFrame(tick) : 0; };
    v.addEventListener('playing', () => { if (!raf) raf = requestAnimationFrame(tick); });
    v.addEventListener('seeked', () => { P.t = v.currentTime; emit(); });
    Object.assign(P, {
      el: v, video: v, step: 1 / 30,
      seek(t) { v.currentTime = clamp(t, 0, P.dur || t); P.t = v.currentTime; emit(); },
      play() { v.play().catch(() => {}); }, pause() { v.pause(); },
      destroy() { cancelAnimationFrame(raf); v.pause(); v.removeAttribute('src'); v.load(); }
    });
    return P;
  }
  // YouTube / Vimeo : l'iframe renvoie son temps par messages
  const yt = src.provider === 'YouTube';
  const url = yt ? `https://www.youtube-nocookie.com/embed/${src.id}?enablejsapi=1&rel=0&playsinline=1&modestbranding=1`
    : `https://player.vimeo.com/video/${src.id}?api=1&title=0&byline=0&portrait=0`;
  const f = h('iframe', { class: 'clip-media', src: url, allow: 'autoplay; fullscreen; encrypted-media' });
  const post = (o) => { try { f.contentWindow.postMessage(JSON.stringify(o), '*'); } catch { /* */ } };
  const onMsg = (e) => {
    if (e.source !== f.contentWindow) return;
    let d = e.data; try { if (typeof d === 'string') d = JSON.parse(d); } catch { return; }
    if (!d) return;
    if (yt && d.info) {
      if (typeof d.info.currentTime === 'number') P.t = d.info.currentTime;
      if (d.info.duration) P.dur = d.info.duration;
      if (typeof d.info.playerState === 'number') P.playing = d.info.playerState === 1;
      emit();
    } else if (!yt) {
      if (d.event === 'ready') { ['timeupdate', 'play', 'pause'].forEach((ev) => post({ method: 'addEventListener', value: ev })); post({ method: 'getDuration' }); }
      else if (d.event === 'timeupdate' && d.data) { P.t = d.data.seconds; if (d.data.duration) P.dur = d.data.duration; emit(); }
      else if (d.event === 'play') { P.playing = true; emit(); }
      else if (d.event === 'pause') { P.playing = false; emit(); }
      else if (d.method === 'getDuration') { P.dur = d.value; emit(); }
    }
  };
  window.addEventListener('message', onMsg);
  f.addEventListener('load', () => { if (yt) { post({ event: 'listening', id: 1, channel: 'widget' }); } else post({ method: 'addEventListener', value: 'timeupdate' }); });
  Object.assign(P, {
    el: f, step: 0.1,
    seek(t) { t = Math.max(0, t); P.t = t; if (yt) post({ event: 'command', func: 'seekTo', args: [t, true] }); else post({ method: 'setCurrentTime', value: t }); emit(); },
    play() { if (yt) post({ event: 'command', func: 'playVideo', args: [] }); else post({ method: 'play' }); },
    pause() { if (yt) post({ event: 'command', func: 'pauseVideo', args: [] }); else post({ method: 'pause' }); },
    destroy() { window.removeEventListener('message', onMsg); f.src = 'about:blank'; }
  });
  return P;
}

/* ---- Import des vidéos externes (Instagram, YouTube, Vimeo) ----
   Dans l'app Mac, la vidéo est d'abord téléchargée en entier (meilleure qualité, précision à l'image près),
   rangée dans SSD Max › Plateau › <projet> › Vidéos, puis ouverte dans le studio. */
const VIDEO_FETCHING = new Set();   // références en cours de téléchargement
async function videoFetch(ref, project = '') {
  if (ref.path) return ref.path;
  if (VIDEO_FETCHING.has(ref.id)) throw new Error('Import déjà en cours…');
  const v = parseVideoURL(ref.url);
  if (!v) throw new Error('Cette référence n’est pas une vidéo.');
  if (!Bridge.native || v.provider === 'Fichier') return null;
  const key = 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const bar = h('i'), txt = h('span', { class: 'vimp-txt' }, 'Connexion à ' + v.provider + '…');
  const m = modal({ title: 'Import de la vidéo', body: h('div', { class: 'vimp' }, h('div', { class: 'vimp-bar' }, bar), txt,
    h('p', { class: 'muted vimp-note' }, 'Tu peux fermer cette fenêtre : l’import continue, le studio s’ouvrira à la fin.')) });
  let iv = 0;
  VIDEO_FETCHING.add(ref.id);
  try {
    let r;
    if (v.provider === 'Instagram') {
      bar.classList.add('indet'); txt.textContent = 'Téléchargement depuis Instagram…';
      r = await Bridge.call('instagramMedia', { url: ref.url, project, name: ref.title || '' });
      if (r.kind !== 'video') { ref.kind = 'image'; ref.path = r.path; save(); throw new Error('Ce post Instagram est une photo : elle a été ajoutée comme image.'); }
      if (r.url) ref.url = r.url;
    } else {
      iv = setInterval(async () => {
        const s = await Bridge.call('jobProgress', { key }).catch(() => '');
        const mm = /(video|audio)\s+([\d.]+)%/.exec(s || '');
        if (mm) { const pc = mm[1] === 'video' ? +mm[2] * 0.9 : 90 + +mm[2] * 0.08; bar.style.width = pc.toFixed(1) + '%'; txt.textContent = (mm[1] === 'video' ? 'Téléchargement de l’image' : 'Téléchargement du son') + ' · ' + Math.round(pc) + ' %'; }
        else if (/merge/.test(s || '')) { bar.style.width = '99%'; txt.textContent = 'Assemblage…'; }
      }, 400);
      r = await Bridge.call('videoDownload', { url: ref.url, project, key, name: ref.title || '' });
      if (!ref.title && r.title) ref.title = r.title;
    }
    ref.path = r.path; if (ref.kind === 'link') ref.kind = 'video'; save();
    toast('Vidéo importée', r.disk ? `Sur ton disque › Plateau › ${project || 'Sans projet'}` : 'Disque débranché : gardée sur le Mac en attendant');
    return r.path;
  } finally { VIDEO_FETCHING.delete(ref.id); clearInterval(iv); m.close(); }
}

/* Source d'une référence vidéo → { kind:'file', src, path } ou { kind:'embed', provider, id } (aperçu web) */
async function clipSource(ref, project = '') {
  const path = await videoFetch(ref, project);
  if (path) return { kind: 'file', src: Bridge.urlFor(path) || (await Bridge.hydrate([path]), Bridge.urlFor(path)), path };
  const v = parseVideoURL(ref.url);
  if (v.provider === 'Fichier') return { kind: 'file', src: ref.url };
  if (v.provider === 'YouTube' || v.provider === 'Vimeo') return { kind: 'embed', provider: v.provider, id: v.id, thumb: v.thumb };
  throw new Error('Les vidéos Instagram s’ouvrent dans l’app Mac de Plateau.');
}

/* Importe un lien vidéo dans un projet puis ouvre le studio */
async function videoImport(url, p, { cat = 'Inspiration', onClose } = {}) {
  let ref = p.inspirations.find((x) => x.url === url && (x.kind === 'video' || x.kind === 'link'));
  if (!ref) { ref = { id: uid('i'), kind: 'video', url, title: '', note: '' }; p.inspirations.unshift(ref); save(p); }
  return clipPicker(ref, { p, project: p.title, cat, cats: typeof moodCats === 'function' ? moodCats(p) : [cat], onClose });
}

const VIDEO_FORMATS = [['', 'Original', 0], ['9:16', 'Vertical 9:16', 9 / 16], ['4:5', '4:5', 4 / 5], ['1:1', 'Carré', 1], ['16:9', '16:9', 16 / 9]];

/* Studio : choisir des passages (clips) et des images, au format d'origine ou recadrés (vertical, carré…).
   Avec p : les clips et images vont directement dans le moodboard du projet ; sinon onDone(item) pour chaque clip. */
async function clipPicker(ref, { p = null, folder, cats = [], cat = 'Inspiration', at = 0, project = '', onDone, onUpdate, onClose } = {}) {
  project = project || (p && p.title) || '';
  folder = folder || 'Moodboard/' + (project || 'Clips').replace(/[\/:]/g, '-');
  let src;
  try { src = await clipSource(ref, project); } catch (e) { toast('Vidéo impossible à ouvrir', e.message, 'err'); return; }
  const P = clipPlayer(src);
  const file = src.kind === 'file';
  let a = Number(at) || 0, b = a + 4, zoom = false, loop = true, nClips = 0, nImgs = 0;
  const track = h('div', { class: 'clip-track' }), sel = h('div', { class: 'clip-sel' }), head = h('div', { class: 'clip-head' });
  const hA = h('div', { class: 'clip-h a', title: 'Début (I)' }), hB = h('div', { class: 'clip-h b', title: 'Fin (O)' });
  const ticks = h('div', { class: 'clip-ticks' });
  track.append(ticks, sel, head, hA, hB);
  const inA = h('input', { class: 'input mono clip-tc' }), inB = h('input', { class: 'input mono clip-tc' });
  const now = h('span', { class: 'mono clip-now' }), len = h('b', { class: 'clip-len' });
  const name = h('input', { class: 'input', value: (ref.title || 'Clip').slice(0, 60), placeholder: 'Nom' });
  const catSel = h('select', { class: 'input' }, ...(cats.length ? cats : [cat]).map((c) => h('option', { value: c, selected: c === cat }, c)));
  const playBtn = h('button', { class: 'btn icon', title: 'Lecture / pause (Espace)' });
  const loopBtn = h('button', { class: 'btn sm', title: 'Lire en boucle la sélection (L)' }, 'Boucle');
  const zoomBtn = h('button', { class: 'btn sm', title: 'Zoomer la frise sur la sélection (Z)', html: icon('zoomin') + 'Zoom' });
  const kept = h('div', { class: 'clip-kept' });

  /* --- format : cadre déplaçable sur l'image --- */
  const stage = h('div', { class: 'clip-stage' }, P.el);
  const frame = h('div', { class: 'clip-crop', title: 'Glisse pour cadrer' }, h('i', { class: 'g1' }), h('i', { class: 'g2' }));
  let fmt = '', cs = 1, cx = 0.5, cy = 0.5;   // format, taille du cadre (0.3–1), centre normalisé
  const vw = () => (P.video && P.video.videoWidth) || 16, vh = () => (P.video && P.video.videoHeight) || 9;
  const cropRect = () => {
    const f = VIDEO_FORMATS.find((x) => x[0] === fmt); if (!f || !f[2]) return null;
    const R = f[2], vr = vw() / vh();
    let w = 1, hh = 1; if (vr > R) w = R / vr; else hh = vr / R;
    w *= cs; hh *= cs;
    const x = clamp(cx - w / 2, 0, 1 - w), y = clamp(cy - hh / 2, 0, 1 - hh);
    return [x, y, w, hh];
  };
  const paintFrame = () => {
    const c = cropRect();
    frame.style.display = c ? 'block' : 'none';
    if (c) Object.assign(frame.style, { left: c[0] * 100 + '%', top: c[1] * 100 + '%', width: c[2] * 100 + '%', height: c[3] * 100 + '%' });
    stage.classList.toggle('cropping', !!c);
  };
  frame.addEventListener('pointerdown', (e) => {
    e.preventDefault(); frame.setPointerCapture(e.pointerId);
    const r = stage.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, c0 = [cx, cy], c = cropRect();
    const mv = (ev) => { cx = c0[0] + (ev.clientX - x0) / r.width; cy = c0[1] + (ev.clientY - y0) / r.height;
      cx = clamp(cx, c[2] / 2, 1 - c[2] / 2); cy = clamp(cy, c[3] / 2, 1 - c[3] / 2); paintFrame(); };
    const up = () => { frame.removeEventListener('pointermove', mv); frame.removeEventListener('pointerup', up); };
    frame.addEventListener('pointermove', mv); frame.addEventListener('pointerup', up);
  });
  if (file) stage.append(frame);
  const size = h('input', { type: 'range', min: 30, max: 100, value: 100, class: 'clip-size', title: 'Taille du cadre' });
  size.addEventListener('input', () => { cs = size.value / 100; paintFrame(); });
  const fmtSeg = h('div', { class: 'seg clip-fmt' });
  const drawFmt = () => {
    fmtSeg.innerHTML = '';
    for (const [k, l] of VIDEO_FORMATS) fmtSeg.append(h('button', { class: fmt === k ? 'on' : '', onclick: () => { fmt = k; drawFmt(); paintFrame(); } }, l));
    size.style.display = fmt ? '' : 'none';
  };
  const fitStage = () => { stage.style.setProperty('--ar', String(vw() / vh())); paintFrame(); };
  if (P.video) P.video.addEventListener('loadedmetadata', fitStage);

  const win = () => { const d = P.dur || Math.max(b + 5, 30); if (!zoom) return [0, d]; const pad = Math.max(1.5, (b - a) * 0.6); return [Math.max(0, a - pad), Math.min(d, b + pad)]; };
  const pct = (t) => { const [s, e] = win(); return ((t - s) / (e - s || 1)) * 100; };
  const tAt = (x) => { const r = track.getBoundingClientRect(), [s, e] = win(); return s + clamp((x - r.left) / r.width, 0, 1) * (e - s); };
  function setA(t) { a = clamp(t, 0, (P.dur || 1e9) - 0.1); if (b <= a + 0.1) b = Math.min(a + 2, P.dur || a + 2); if (b - a > CLIP_MAX) b = a + CLIP_MAX; render(); }
  function setB(t) { b = clamp(t, 0.1, P.dur || 1e9); if (a >= b - 0.1) a = Math.max(0, b - 2); if (b - a > CLIP_MAX) a = b - CLIP_MAX; render(); }
  function render() {
    const [s, e] = win();
    sel.style.left = pct(a) + '%'; sel.style.width = (pct(b) - pct(a)) + '%';
    hA.style.left = pct(a) + '%'; hB.style.left = pct(b) + '%';
    head.style.left = clamp(pct(P.t), 0, 100) + '%';
    if (document.activeElement !== inA) inA.value = clipTC(a);
    if (document.activeElement !== inB) inB.value = clipTC(b);
    now.textContent = clipTC(P.t) + (P.dur ? ' / ' + clipTC(P.dur) : '');
    len.textContent = (b - a).toFixed(2).replace('.', ',') + ' s';
    playBtn.innerHTML = icon(P.playing ? 'pause' : 'play');
    loopBtn.classList.toggle('on', loop); zoomBtn.classList.toggle('on', zoom);
    const span = e - s, stepT = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200].find((x) => span / x <= 12) || 1200;
    ticks.innerHTML = '';
    for (let t = Math.ceil(s / stepT) * stepT; t <= e; t += stepT) ticks.append(h('span', { style: { left: pct(t) + '%' } }, clipTC(t).replace(/\.00$/, '')));
  }
  P.onUpdate(() => { if (loop && P.playing && P.t >= b - 0.03) P.seek(a); render(); });
  const drag = (el, set) => el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId);
    const mv = (ev) => { set(tAt(ev.clientX)); P.seek(el === hB ? b : a); };
    const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); };
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
  });
  drag(hA, setA); drag(hB, setB);
  track.addEventListener('pointerdown', (e) => { if (e.target === track || e.target === ticks || e.target === sel) P.seek(tAt(e.clientX)); });
  const tcInput = (inp, set) => { inp.addEventListener('change', () => { const t = clipParseTC(inp.value); if (t != null) { set(t); P.seek(inp === inB ? b : a); } else render(); }); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } e.stopPropagation(); }); };
  tcInput(inA, setA); tcInput(inB, setB);
  playBtn.onclick = () => { if (P.playing) P.pause(); else { if (loop && (P.t < a || P.t >= b)) P.seek(a); P.play(); } };
  loopBtn.onclick = () => { loop = !loop; render(); };
  zoomBtn.onclick = () => { zoom = !zoom; render(); };
  const step = (d) => { P.pause(); P.seek(P.t + d); };
  const btn = (label, title, run) => h('button', { class: 'btn sm', title, onclick: run }, label);
  const settle = (t) => new Promise((r) => { const v = P.video; P.pause(); P.seek(t); if (Math.abs(v.currentTime - t) < 0.02 && v.readyState >= 2) r(); else { v.addEventListener('seeked', r, { once: true }); setTimeout(r, 1500); } });

  /* --- image de l'instant (pleine définition, au format choisi) --- */
  async function grab(label) {
    const v = P.video;
    if (!v || !v.videoWidth) throw new Error('La vidéo n’est pas encore prête.');
    const tc0 = clipTC(v.currentTime).replace(/\.\d+$/, ''), base = `${slugify(label || 'image').slice(0, 40) || 'image'}-${tc0.replace(':', 'm')}s${fmt ? '-' + fmt.replace(':', 'x') : ''}`;
    // dans l'app : image exacte extraite du fichier (pleine définition, sans passer par l'affichage)
    if (Bridge.native && src.path) {
      const r = await Bridge.call('videoFrame', { path: src.path, t: v.currentTime, crop: cropRect(), folder, name: base });
      return { path: r.path, tc: tc0, w: r.width, h: r.height };
    }
    const c = cropRect() || [0, 0, 1, 1];
    const sx = Math.round(c[0] * v.videoWidth), sy = Math.round(c[1] * v.videoHeight), sw = Math.round(c[2] * v.videoWidth), sh = Math.round(c[3] * v.videoHeight);
    const cv = h('canvas'); cv.width = sw; cv.height = sh;
    cv.getContext('2d').drawImage(v, sx, sy, sw, sh, 0, 0, sw, sh);
    const tc = clipTC(v.currentTime).replace(/\.\d+$/, '');
    const r = await storeDataURL(cv.toDataURL('image/jpeg', 0.95), `${slugify(label || 'image').slice(0, 40) || 'image'}-${tc.replace(':', 'm')}s${fmt ? '-' + fmt.replace(':', 'x') : ''}.jpg`, folder);
    return { path: r.path, tc, w: sw, h: sh };
  }
  const addToProject = (item) => {
    if (!p) return;
    const i = p.inspirations.indexOf(ref);
    p.inspirations.splice(i + 1, 0, item);
    if (typeof moodSetCat === 'function') moodSetCat(p, item, item.cat); else save(p);
  };
  const shotsMenu = (anchor, path) => {
    const shots = (p && p.shots) || [];
    if (!shots.length) { toast('Aucun plan', 'Ajoute des plans dans le découpage technique.'); return; }
    popMenu(anchor, shots.slice(0, 60).map((s) => ({ label: `${s.scene || '?'}.${s.number || '?'} — ${(s.description || s.value || '').slice(0, 42)}`, icon: s.photo ? 'image' : 'list',
      run: () => { s.photo = path; save(p); toast('Image du plan ' + s.scene + '.' + s.number, 'Elle s’affiche dans le découpage technique.'); } })));
  };
  function keep(kind, item, thumbPath) {
    const u = Bridge.urlFor(thumbPath);
    const t = h('button', { class: 'clip-k ' + kind, title: kind === 'clip' ? item.title : 'Image · ' + (item.title || '') },
      u ? h('img', { src: u, alt: '' }) : h('span', null, kind === 'clip' ? 'Clip' : 'Image'),
      h('small', null, kind === 'clip' ? `▶ ${(item.end - item.start).toFixed(1).replace('.', ',')} s` : item.tc || ''));
    t.onclick = () => popMenu(t, [
      ...(p && item.path ? [{ label: 'Mettre sur un plan du découpage…', icon: 'list', run: () => setTimeout(() => shotsMenu(t, item.path), 30) }] : []),
      ...(item.video ? [{ label: 'Afficher dans le Finder', icon: 'folder', run: () => Bridge.call('reveal', { path: item.video }).catch(() => {}) }] : []),
      ...(p ? ['-', { label: 'Retirer du moodboard', icon: 'trash', danger: true, run: () => { const i = p.inspirations.indexOf(item); if (i >= 0) { p.inspirations.splice(i, 1); save(p); } t.remove(); } }] : [])]);
    kept.append(t); kept.classList.add('on');
  }
  const snapBtn = h('button', { class: 'btn', title: 'Garder l’image affichée, en pleine définition (C)', html: icon('image') + 'Prendre l’image' });
  const shotBtn = h('button', { class: 'btn ghost', title: 'Prendre l’image et la mettre sur un plan du découpage', html: icon('list') + 'Image → plan' });
  async function snap(toShot) {
    try {
      P.pause();
      const g = await grab(name.value.trim() || ref.title);
      const item = { id: uid('i'), kind: 'image', path: g.path, from: ref.id, cat: catSel.value, title: (name.value.trim() || ref.title || 'Image') + ' · ' + g.tc, note: '', tc: g.tc };
      if (toShot) { shotsMenu(shotBtn, g.path); keep('image', item, g.path); return; }
      if (p) addToProject(item); else if (onDone) onDone(item);
      nImgs++; keep('image', item, g.path);
      toast('Image gardée', `${g.w} × ${g.h} px · ${item.cat}`);
    } catch (e) { toast('Image impossible', e.message, 'err'); }
  }
  snapBtn.onclick = () => snap(false);
  shotBtn.onclick = () => snap(true);

  const onKey = (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) return;
    if (document.querySelector('.menu')) return;
    const k = e.key;
    if ((k === ' ' || k === 'Enter') && document.activeElement && document.activeElement.tagName === 'BUTTON' && document.activeElement !== createBtn) document.activeElement.blur();
    if (k === ' ') { e.preventDefault(); playBtn.onclick(); }
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); step((k === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : P.step)); }
    else if (k === 'i' || k === 'I') { e.preventDefault(); setA(P.t); }
    else if (k === 'o' || k === 'O') { e.preventDefault(); setB(P.t); }
    else if (k === 'l' || k === 'L') { e.preventDefault(); loopBtn.onclick(); }
    else if (k === 'z' || k === 'Z') { e.preventDefault(); zoomBtn.onclick(); }
    else if ((k === 'c' || k === 'C') && file) { e.preventDefault(); snap(false); }
    else if (k === 'Enter') { e.preventDefault(); create(); }
  };
  document.addEventListener('keydown', onKey);

  /* --- clip : le passage devient un vrai fichier (avec le son), le studio reste ouvert --- */
  const createBtn = h('button', { class: 'btn primary', html: icon('video') + 'Créer le clip' });
  const resetCreate = () => { createBtn.disabled = false; createBtn.innerHTML = icon('video') + (nClips ? 'Créer un autre clip' : 'Créer le clip'); };
  async function create() {
    if (createBtn.disabled) return;
    if (b - a < 0.2) { toast('Sélection trop courte', '', 'err'); return; }
    createBtn.disabled = true; createBtn.textContent = 'Création…';
    const crop = cropRect();
    const item = { id: uid('i'), kind: 'clip', title: name.value.trim() || 'Clip', cat: catSel.value, from: ref.id, start: +a.toFixed(3), end: +b.toFixed(3), note: '', ...(fmt ? { format: fmt } : {}) };
    try {
      if (file) {
        await settle(a);
        try { const g = await grab(item.title); item.path = g.path; } catch { /* pas de vignette */ }
        if (Bridge.native && src.path) {
          const r = await Bridge.call('trimVideo', { path: src.path, start: a, end: b, name: item.title, project: project || 'Sans projet', crop });
          item.video = r.path; if (r.preview) item.preview = r.preview;
          if (r.width && r.height) { item.w = Math.round(r.width); item.h = Math.round(r.height); }
        } else { item.url = src.src; if (crop) item.crop = crop; }
      } else {
        item.url = ref.url;
        item.poster = src.thumb;
        if (crop) item.crop = crop;
      }
      if (p) addToProject(item); else if (onDone) onDone(item);
      nClips++; keep('clip', item, item.path);
      toast('Clip créé', `${(b - a).toFixed(1).replace('.', ',')} s${fmt ? ' · ' + fmt : ''} · ${item.cat}`);
      onUpdate && onUpdate(item);
    } catch (e) { toast('Clip impossible', e.message, 'err'); }
    resetCreate();
  }
  createBtn.onclick = create;

  drawFmt();
  const m = modal({
    title: (file ? 'Studio — ' : 'Créer un clip — ') + (ref.title || domainOf(ref.url) || 'vidéo'), size: 'xl',
    body: h('div', { class: 'clip' },
      stage,
      h('div', { class: 'clip-ctrl' },
        btn('−1 s', 'Reculer d’une seconde (⇧←)', () => step(-1)), btn('−1 im.', 'Image précédente (←)', () => step(-P.step)), playBtn,
        btn('+1 im.', 'Image suivante (→)', () => step(P.step)), btn('+1 s', 'Avancer d’une seconde (⇧→)', () => step(1)), now,
        h('span', { style: { flex: 1 } }), loopBtn, zoomBtn),
      track,
      h('div', { class: 'clip-io' },
        h('label', null, h('span', null, 'Début'), inA, h('button', { class: 'btn sm', title: 'Touche I', onclick: () => setA(P.t) }, 'Ici (I)'), h('button', { class: 'btn sm ghost', title: 'Aller au début', onclick: () => P.seek(a) }, 'Aller')),
        h('label', null, h('span', null, 'Fin'), inB, h('button', { class: 'btn sm', title: 'Touche O', onclick: () => setB(P.t) }, 'Ici (O)'), h('button', { class: 'btn sm ghost', title: 'Aller à la fin', onclick: () => P.seek(Math.max(a, b - 1)) }, 'Aller')),
        h('span', { class: 'clip-dur' }, 'Durée ', len, h('small', { class: 'muted' }, ` · ${CLIP_MAX} s max`))),
      file ? h('div', { class: 'clip-fmtrow' }, h('span', { class: 'clip-lab' }, 'Format'), fmtSeg, size) : null,
      h('div', { class: 'clip-meta' }, h('label', null, h('span', null, 'Nom'), name), h('label', null, h('span', null, 'Thème'), catSel)),
      kept,
      h('p', { class: 'muted clip-help' }, file
        ? 'Espace : lecture · ← → : image par image (⇧ : seconde) · I / O : début / fin · C : prendre l’image · Entrée : créer le clip. Choisis un format pour recadrer (vertical, carré…) : glisse le cadre sur l’image.'
        : 'Aperçu web : dans l’app Mac, la vidéo est téléchargée en entier pour un réglage à l’image près, des images en pleine définition et le format vertical.')),
    foot: [h('span', { class: 'clip-count muted' }), ...(file ? [shotBtn, snapBtn] : []), createBtn, h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Terminer')],
    onClose: () => { document.removeEventListener('keydown', onKey); P.destroy(); if ((nClips || nImgs) && p) save(p); onClose && onClose(); }
  });
  render();
  setTimeout(() => playBtn.focus(), 60);
  if (file) P.el.addEventListener('loadedmetadata', () => { if (a > 0) P.seek(a); fitStage(); render(); }, { once: true });
  return m;
}

/* Bandeau « vidéo copiée » : quand un lien Instagram / YouTube / Vimeo est copié, Plateau propose de l'importer */
const VideoWatch = {
  count: -1, seen: new Set(), el: null,
  start() {
    if (!Bridge.native) return;
    const tick = () => { if (document.hasFocus() && !document.hidden) this.check(); };
    window.addEventListener('focus', () => setTimeout(tick, 150));
    setInterval(tick, 1500);
  },
  async check() {
    let r; try { r = await Bridge.call('clipboardPeek', { count: this.count }); } catch { return; }
    if (!r || r.count === this.count) return;
    this.count = r.count;
    const url = ((r.text || '').match(/https?:\/\/\S+/) || [''])[0].replace(/[)>\]"'.,]+$/, '');
    const v = url && parseVideoURL(url);
    if (!v || !['Instagram', 'YouTube', 'Vimeo'].includes(v.provider) || this.seen.has(url)) return;
    this.seen.add(url);
    const code = (/\/(?:reels?|p|tv)\/([\w-]+)/.exec(url) || [])[1]; // déjà rangé dans une case : rien à proposer
    if (code && DB.cases.some((c) => c.inspirations.some((x) => String(x.post || x.url || '').includes('/' + code)))) return;
    this.show(url, v);
  },
  show(url, v) {
    if (this.el) this.el.remove();
    const close = () => { el.classList.remove('on'); setTimeout(() => el.remove(), 200); if (this.el === el) this.el = null; };
    const go = async (e) => {
      const m = /#\/projet\/([^/?]+)/.exec(location.hash), cur = m && DB.projects.find((x) => x.id === m[1]);
      const run = (p) => { close(); videoImport(url, p, { onClose: () => App.rerender() }); };
      const open = /#\/(?:inspiration|connaissances)\/([^/?]+)(?:\/([^/?]+))?/.exec(location.hash), oc = open && Cases.get(decodeURIComponent(open[1])), og = oc && Cases.group(oc, decodeURIComponent(open[2] || ''));
      if (!cur) { close(); importThing({ url, here: oc ? { c: oc, g: og ? og.id : '' } : null }); return; }
      popMenu(e.currentTarget, [{ label: 'Dans ce projet : ' + cur.title, icon: 'clap', run: () => run(cur) }, { label: 'Dans mes cases', icon: 'folder', run: () => { close(); importThing({ url }); } }]);
    };
    const el = h('div', { class: 'vwatch', role: 'status' },
      h('span', { class: 'vwatch-ic', html: icon('video') }),
      h('div', null, h('b', null, v.provider + ' copié'), h('small', null, url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 52))),
      h('button', { class: 'btn sm primary', onclick: go }, 'Importer'),
      h('button', { class: 'btn icon sm ghost', title: 'Ignorer', html: icon('x'), onclick: close }));
    document.body.append(el); this.el = el;
    requestAnimationFrame(() => el.classList.add('on'));
    setTimeout(() => { if (this.el === el) close(); }, 30000);
  }
};
document.addEventListener('DOMContentLoaded', () => setTimeout(() => VideoWatch.start(), 800));

/* Lecteur muet en boucle d'un clip (planche, présentation) */
/* Rapport largeur / hauteur d'un clip : format choisi au découpage (vertical, carré…), sinon taille réelle */
function clipRatio(it) {
  const f = VIDEO_FORMATS.find((x) => x[0] && x[0] === it.format);
  if (f) return f[2];
  if (it.w && it.h) return it.w / it.h;
  return 16 / 9;
}
/* Les clips non recadrés à l'export (lien YouTube, aperçu web) : on n'affiche que le cadre choisi */
function clipCropStyle(el, it) {
  const c = Array.isArray(it.crop) && it.crop.length === 4 && !it.video ? it.crop : null;
  if (!c || !(c[2] > 0) || !(c[3] > 0)) return;
  Object.assign(el.style, { position: 'absolute', width: (100 / c[2]) + '%', height: (100 / c[3]) + '%', left: (-c[0] / c[2] * 100) + '%', top: (-c[1] / c[3] * 100) + '%', inset: 'auto', objectFit: 'fill' });
}
const PREVIEW_PENDING = new Map();
function clipLoop(it, { controls = false } = {}) {
  if (it.video || (it.url && parseVideoURL(it.url) && parseVideoURL(it.url).provider === 'Fichier')) {
    const poster = it.path ? Bridge.urlFor(it.path) : it.poster || '';
    const v = h('video', { class: 'clip-loop', muted: true, autoplay: true, playsinline: true, loop: !!it.video, controls, preload: 'auto' });
    v.muted = true; v.defaultMuted = true; v.setAttribute('muted', '');
    if (poster) v.poster = poster;
    const fallback = () => {
      // dernière chance : l'image du clip plutôt qu'une vidéo barrée
      if (!v.isConnected) return;
      const img = h('img', { class: 'clip-loop clip-still', src: poster, alt: it.title || '' });
      if (poster) v.replaceWith(img); else v.classList.add('broken');
    };
    let tried = false;
    v.addEventListener('error', async () => {
      if (tried || !Bridge.native || !it.video) { fallback(); return; }
      tried = true;
      try {
        let job = PREVIEW_PENDING.get(it.video);
        if (!job) { job = Bridge.call('videoPreview', { path: it.video }); PREVIEW_PENDING.set(it.video, job); }
        const r = await job;
        it.preview = r.path; if (r.width && r.height && !it.w) { it.w = Math.round(r.width); it.h = Math.round(r.height); }
        save();
        v.src = Bridge.urlFor(it.preview); v.play().catch(() => {});
      } catch { fallback(); }
    });
    const src = it.video ? (it.preview || it.video) : it.url;
    v.src = it.video ? Bridge.urlFor(src) : src;
    if (!it.video) {
      clipCropStyle(v, it);
      v.addEventListener('loadedmetadata', () => { v.currentTime = it.start || 0; });
      v.addEventListener('timeupdate', () => { if (v.currentTime >= (it.end || 1e9) - 0.05 || v.currentTime < (it.start || 0) - 0.5) v.currentTime = it.start || 0; });
    }
    // n'anime que les clips visibles : trop de vidéos en lecture donnent des écrans noirs
    const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { for (const e of es) { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); } }) : null;
    if (io) requestAnimationFrame(() => io.observe(v)); else v.play().catch(() => {});
    return { el: v, stop() { if (io) io.disconnect(); v.pause(); v.removeAttribute('src'); v.load(); } };
  }
  const pv = parseVideoURL(it.url);
  if (!pv) return null;
  const s = Math.floor(it.start || 0), e = Math.ceil(it.end || s + 4), yt = pv.provider === 'YouTube';
  const url = yt ? `https://www.youtube-nocookie.com/embed/${pv.id}?autoplay=1&mute=1&controls=${controls ? 1 : 0}&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&start=${s}&end=${e}`
    : `https://player.vimeo.com/video/${pv.id}?autoplay=1&muted=1&background=${controls ? 0 : 1}&api=1#t=${s}s`;
  const f = h('iframe', { class: 'clip-loop', src: url, allow: 'autoplay; encrypted-media', tabindex: -1, referrerpolicy: 'strict-origin-when-cross-origin' });
  clipCropStyle(f, it);
  const post = (o) => { try { f.contentWindow.postMessage(JSON.stringify(o), '*'); } catch { /* */ } };
  const iv = setInterval(() => { if (!f.isConnected) { clearInterval(iv); return; } if (yt) { post({ event: 'command', func: 'seekTo', args: [it.start || 0, true] }); post({ event: 'command', func: 'playVideo', args: [] }); } else post({ method: 'setCurrentTime', value: it.start || 0 }); }, Math.max(1000, ((it.end || s + 4) - (it.start || 0)) * 1000));
  return { el: f, stop() { clearInterval(iv); f.src = 'about:blank'; } };
}

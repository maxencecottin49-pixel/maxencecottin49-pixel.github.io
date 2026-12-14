/* Plateau — Références : l'IA du Mac traduit une intention (ou une image) en recherches,
   Are.na s'affiche dans Plateau, ShotDeck et FilmGrab s'ouvrent dans un panneau à côté */
'use strict';

const REF_SITES = [
  { name: 'ShotDeck', hint: 'Images de films filtrables (compte ShotDeck)', url: (q) => `https://shotdeck.com/browse/stills#/s/${encodeURIComponent(q)}` },
  { name: 'FilmGrab', hint: 'Images de films en haute définition, gratuit (cherche par titre de film)', url: (q) => `https://film-grab.com/?s=${encodeURIComponent(q)}` }
];
// Sans IA : quelques mots français → mots anglais de recherche d'images
const REF_WORDS = [
  [/nuit|nocturne/, 'night'], [/\bjour\b|journée/, 'daylight'], [/aube|lever du soleil/, 'dawn'], [/coucher|crépuscule|golden|heure dorée/, 'golden hour'],
  [/pluie|pluvieu/, 'rain'], [/brouillard|brume/, 'fog'], [/neige/, 'snow'], [/fumée/, 'smoke'], [/néon|neon/, 'neon'],
  [/rue|ruelle/, 'street'], [/ville|urbain/, 'city'], [/forêt|bois/, 'forest'], [/plage|mer|océan/, 'sea'], [/désert/, 'desert'], [/montagne/, 'mountain'],
  [/voiture|auto/, 'car'], [/bar|café/, 'bar'], [/chambre|lit/, 'bedroom'], [/cuisine/, 'kitchen'], [/bureau/, 'office'], [/métro/, 'subway'], [/usine|entrepôt/, 'warehouse'],
  [/miroir/, 'mirror'], [/fenêtre/, 'window'], [/bougie/, 'candlelight'], [/contre-jour|silhouette/, 'backlit silhouette'], [/danse|danseu/, 'dance'], [/foule/, 'crowd'],
  [/seul|solitude|solitaire/, 'lonely'], [/portrait/, 'portrait'], [/gros plan|très gros plan/, 'close-up'], [/plan large|plan d.ensemble|grand ensemble/, 'wide shot'], [/plongée/, 'high angle'], [/contre-plongée/, 'low angle'],
  [/rouge/, 'red'], [/bleu/, 'blue'], [/vert/, 'green'], [/orange/, 'orange'], [/noir et blanc|n&b/, 'black and white'], [/sombre|obscur/, 'dark moody'], [/lumineu|clair/, 'bright'],
  [/intérieur|\bint\b/, 'interior'], [/extérieur|\bext\b/, 'exterior'], [/mélancol|triste/, 'melancholic'], [/tension|angoisse|thriller/, 'tense'], [/rêve|onirique/, 'dreamy'], [/vintage|rétro|années/, 'vintage']
];
function refLocalQueries(text) {
  const t = String(text || '').toLowerCase().replace(/[’']/g, ' ');
  const words = [];
  for (const [re, w] of REF_WORDS) if (re.test(t) && !words.includes(w)) words.push(w);
  if (!words.length) return [String(text || '').trim().split(/\s+/).slice(0, 4).join(' ') || 'cinematic'];
  // les mots de cadre (gros plan…) brouillent Are.na : on garde les sujets et l'ambiance
  const w = words.filter((x) => !/shot|close-up|angle/.test(x)), k = (w.length ? w : words);
  const out = [k.slice(0, 2).join(' ') + ' cinematography', k.slice(0, 3).join(' '), k.slice(0, 2).join(' ') + ' film still'];
  if (k.length > 3) out.push(k.slice(2, 4).join(' ') + ' cinematography');
  return [...new Set(out)];
}
function shotRefContext(p, s) {
  return [s.description, s.place, s.intExt === 'INT' ? 'intérieur' : s.intExt === 'EXT' ? 'extérieur' : s.intExt, s.dayNight, s.value, s.movement, s.angle !== 'Normal' ? s.angle : '', p.mood || ''].filter(Boolean).join(', ');
}

/* opts : { title, context, folder, multi, onPick(path, item) } */
function refSearch(p, o = {}) {
  let page = 1, pages = 1, busy = false, cur = '', films = [], queries = [];
  const added = new Set();
  const ctx = h('textarea', { class: 'rs-ctx', rows: 2, placeholder: 'Décris l’image que tu cherches : ambiance, lumière, cadre, couleurs…' });
  ctx.value = o.context || '';
  const qi = h('input', { class: 'rs-q', placeholder: 'Recherche en anglais, ex. neon street rain night', spellcheck: false });
  qi.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); search(qi.value, 1); } });
  const intent = h('p', { class: 'rs-intent dim' });
  const chips = h('div', { class: 'rs-chips' });
  const grid = h('div', { class: 'rs-grid' });
  const foot = h('div', { class: 'rs-more' });
  const aiBtn = h('button', { class: 'btn primary', html: icon('search') + 'Rechercher', onclick: () => ideas() });
  const imgBtn = h('button', { class: 'btn', html: icon('image') + 'Depuis une image', title: 'L’IA regarde une image et cherche des références proches', onclick: (e) => fromImage(e.currentTarget) });
  const sites = h('div', { class: 'rs-sites' }, h('small', { class: 'dim' }, 'Ouvrir aussi :'),
    ...REF_SITES.map((st) => h('button', { class: 'btn sm', title: st.hint, html: icon('external') + st.name, onclick: () => openSite(st, cur || qi.value) })),
    h('span', { class: 'spacer' }), h('small', { class: 'dim rs-drop-hint' }, 'Glisse une image depuis le panneau ici'));
  const body = h('div', { class: 'rs' },
    h('div', { class: 'rs-top' }, ctx, h('div', { class: 'rs-acts' }, aiBtn, imgBtn)),
    intent, chips,
    h('div', { class: 'rs-bar' }, qi, h('button', { class: 'btn', html: icon('search') + 'Are.na', onclick: () => search(qi.value, 1) })),
    sites, grid, foot);
  const m = modal({ title: o.title || 'Chercher des références', size: 'xl', body });
  dropInto(body);

  function openSite(st, q) {
    const url = st.url(String(q || '').trim() || 'cinematic');
    if (Bridge.native) Bridge.call('browse', { url, title: st.name }).catch((e) => toast('Ouverture impossible', e.message, 'err'));
    else window.open(url, '_blank');
  }
  function drawChips() {
    chips.innerHTML = '';
    if (queries.length) chips.append(h('small', { class: 'dim' }, 'Recherches'), ...queries.map((x) => h('button', { class: 'chip rs-chip' + (x === cur ? ' on' : ''), onclick: () => search(x, 1) }, x)));
    if (films.length) {
      chips.append(h('small', { class: 'dim rs-films-l' }, 'Films à regarder'), ...films.map((f) => h('button', { class: 'chip rs-film', title: (f.pourquoi || '') + ' — ouvrir sur FilmGrab', onclick: () => openSite(REF_SITES[1], f.titre) }, f.titre + (f.annee ? ` (${f.annee})` : ''))));
    }
  }
  async function ideas(extra) {
    const text = [ctx.value.trim(), extra].filter(Boolean).join('\n');
    if (!text) { ctx.focus(); return; }
    if (busy) return;
    busy = true; aiBtn.disabled = true; intent.innerHTML = ''; intent.append(h('span', { class: 'spin' }), ' L’IA du Mac cherche des pistes…');
    let res = null;
    try {
      const ok = Bridge.full && (await Bridge.call('aiStatus').catch(() => ({ ok: false }))).ok;
      if (ok) res = await askAI(text);
    } catch (e) { console.warn(e); }
    busy = false; aiBtn.disabled = false;
    if (!res) res = { recherches: refLocalQueries(text), films: [], intention: Bridge.native ? 'IA indisponible : recherches tirées de tes mots.' : 'Aperçu : recherches tirées de tes mots (l’IA marche dans l’app).' };
    queries = (res.recherches || []).filter(Boolean).slice(0, 5); films = (res.films || []).filter((f) => f && f.titre).slice(0, 5);
    intent.textContent = res.intention || '';
    drawChips();
    if (queries[0]) search(queries[0], 1);
  }
  async function askAI(text) {
    const system = 'Tu es directeur de la photographie et documentaliste visuel pour le cinéma, le clip et la pub. Tu connais les films réels et leur esthétique. Réponds uniquement avec un objet JSON valide.';
    const prompt = `Projet : ${p.title || ''} (${p.type || ''}). ${p.logline || ''}\nImage recherchée : ${text}\n\nDonne :\n- "intention" : une phrase en français qui décrit l’image visée (lumière, couleurs, cadre, matière) ;\n- "recherches" : 4 recherches d’images très courtes en anglais (2 ou 3 mots, sans termes de cadrage), concrètes, dont 2 finissant par « cinematography » ;\n- "films" : 4 films réels dont l’image colle à cette esthétique, avec "titre" (titre original), "annee" et "pourquoi" (8 mots max, français).\n\nExemple de forme (contenu à remplacer) :\n{"intention": "Rue mouillée la nuit, néons rouges, focale longue", "recherches": ["neon street rain night"], "films": [{"titre": "Blade Runner", "annee": 1982, "pourquoi": "néons, pluie, fumée"}]}`;
    const r = await Bridge.call('aiAsk', { system, prompt });
    const j = musicJSON(r.text);
    if (/^rue mouillée/i.test(j.intention || '')) j.intention = '';
    return j;
  }
  async function fromImage(anchor) {
    popMenu(anchor, [
      { label: 'Image du projet', icon: 'image', run: async () => { const x = await pickProjectImage(p, 'Partir de quelle image ?'); if (x) analyse(x); } },
      { label: 'Image du Mac…', icon: 'upload', run: async () => { const x = await importOneImage(); if (x) analyse(x); } }]);
  }
  async function analyse(path) {
    if (!Bridge.full) { toast('Recherche par image', 'Disponible dans l’app Plateau ou en ligne.'); return; }
    intent.innerHTML = ''; intent.append(h('span', { class: 'spin' }), ' Lecture de l’image…');
    let labels = [];
    try { labels = (await Bridge.call('aiImageTags', { path })).labels.map((x) => x.replace(/_/g, ' ')); } catch (e) { console.warn(e); }
    const col = await imageMood(path).catch(() => '');
    ideas(`Image de départ : ${labels.join(', ')}${col ? '. ' + col : ''}`);
  }
  // Couleurs et contraste d'une image, en mots
  async function imageMood(path) {
    const url = await Bridge.call('imageDataURL', { path, max: 120 });
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const c = document.createElement('canvas'); c.width = 48; c.height = Math.max(1, Math.round(48 * im.height / im.width));
    const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let L = 0, S = 0, warm = 0, n = 0; const hues = new Array(12).fill(0);
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
      L += (mx + mn) / 2; S += mx - mn; warm += r - b; n++;
      if (mx - mn > 0.2) { let hh = mx === r ? (gg - b) / (mx - mn) : mx === gg ? 2 + (b - r) / (mx - mn) : 4 + (r - gg) / (mx - mn); hh = ((hh * 60) + 360) % 360; hues[Math.floor(hh / 30)]++; }
    }
    L /= n; S /= n; warm /= n;
    const names = ['rouge', 'orange', 'jaune', 'jaune-vert', 'vert', 'vert', 'cyan', 'bleu', 'bleu', 'violet', 'magenta', 'rose'];
    const top = hues.map((v, i) => [v, names[i]]).sort((a, b) => b[0] - a[0]).filter((x) => x[0] > n * 0.06).slice(0, 2).map((x) => x[1]);
    return [L < 0.3 ? 'image sombre, contrastée' : L > 0.65 ? 'image claire, lumineuse' : '', S < 0.12 ? 'couleurs désaturées' : S > 0.35 ? 'couleurs saturées' : '', warm > 0.08 ? 'tons chauds' : warm < -0.06 ? 'tons froids' : '', top.length ? 'dominantes ' + top.join(' et ') : ''].filter(Boolean).join(', ');
  }
  async function search(q, pg) {
    q = String(q || '').trim(); if (!q) { qi.focus(); return; }
    cur = q; qi.value = q; page = pg; drawChips();
    if (pg === 1) { grid.innerHTML = ''; grid.scrollTop = 0; }
    foot.innerHTML = ''; foot.append(h('span', { class: 'spin' }));
    try {
      const get = (qq) => (Bridge.native ? Bridge.call('arenaSearch', { q: qq, page: pg }) : arenaWeb(qq, pg));
      let r = await get(q), used = q;
      // rien ? on élargit en retirant des mots
      while (pg === 1 && !r.items.length && used.split(' ').length > 1 && cur === q) { used = used.split(' ').slice(0, -1).join(' '); r = await get(used); }
      pages = r.pages || 1;
      if (cur !== q) return;
      if (used !== q) { cur = used; qi.value = used; }
      for (const it of r.items) if (it.thumb) grid.append(card(it));
      foot.innerHTML = '';
      if (!grid.childNodes.length) foot.append(h('p', { class: 'dim' }, 'Rien sur Are.na pour « ' + q + ' ». Essaie une autre recherche, ou ShotDeck / FilmGrab.'));
      else if (page < pages) foot.append(h('button', { class: 'btn sm', onclick: () => search(cur, page + 1) }, 'Plus d’images'));
    } catch (e) { foot.innerHTML = ''; foot.append(h('p', { class: 'dim' }, 'Are.na ne répond pas : ' + e.message)); }
  }
  async function arenaWeb(q, pg) {
    const j = await (await fetch(`https://api.are.na/v2/search?per=40&page=${pg}&q=${encodeURIComponent(q)}`)).json();
    return { pages: j.total_pages || 1, items: (j.blocks || []).filter((b) => b.class === 'Image' && b.image).map((b) => ({ id: b.id, title: b.title || '', thumb: (b.image.thumb || b.image.display || {}).url, display: (b.image.display || b.image.large || {}).url, src: (b.source && b.source.url) || 'https://www.are.na/block/' + b.id })) };
  }
  function card(it) {
    const el = h('button', { class: 'rs-it' + (added.has(it.id) ? ' on' : ''), title: (it.title || '') + (o.multi ? ' — cliquer pour ajouter' : ' — cliquer pour choisir'), onclick: () => take(it, el) },
      h('img', { src: it.thumb, alt: '', loading: 'lazy' }), h('span', { class: 'rs-add', html: icon(added.has(it.id) ? 'check' : 'plus') }));
    return el;
  }
  async function take(it, el) {
    if (added.has(it.id) && o.multi) return;
    el.classList.add('busy');
    const path = await importURL(it.display || it.thumb, it.title);
    el.classList.remove('busy');
    if (!path) return;
    added.add(it.id); el.classList.add('on'); el.querySelector('.rs-add').innerHTML = icon('check');
    o.onPick && o.onPick(path, { url: it.src, title: it.title || cur });
    if (!o.multi) m.close(); else toast('Ajouté', it.title || cur);
  }
  async function importURL(url, name) {
    if (!Bridge.full) return url;
    try { return (await Bridge.call('webImage', { url, folder: o.folder || safeFolder(p.title) + '/Références', name: name || cur || 'reference' })).path; }
    catch (e) { toast('Image introuvable', e.message, 'err'); return null; }
  }
  // Dépôt d'une image venant du panneau ShotDeck / FilmGrab, de Safari ou du Finder
  function dropInto(el) {
    const ok = (e) => { const t = Array.from(e.dataTransfer.types || []); return t.includes('Files') || t.includes('text/uri-list') || t.includes('text/html'); };
    el.addEventListener('dragover', (e) => { if (!ok(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; el.classList.add('drop-on'); });
    el.addEventListener('dragleave', (e) => { if (e.target === el) el.classList.remove('drop-on'); });
    el.addEventListener('drop', async (e) => {
      if (!ok(e)) return;
      e.preventDefault(); e.stopPropagation(); el.classList.remove('drop-on');
      const files = Array.from(e.dataTransfer.files || []);
      let path = null;
      if (files.length) path = await storeDroppedImage(files, p, 'Références');
      else {
        const html = e.dataTransfer.getData('text/html'), mm = html && /<img[^>]+src=["']([^"']+)["']/i.exec(html);
        const uri = (e.dataTransfer.getData('text/uri-list') || '').split(/\r?\n/).find((l) => l && !l.startsWith('#'));
        const url = (mm && /^https?:/i.test(mm[1]) ? mm[1].replace(/&amp;/g, '&') : '') || uri;
        if (url) { toast('Récupération de l’image…', domainOf(url)); path = await importURL(url, cur || domainOf(url)); }
      }
      if (!path) return;
      o.onPick && o.onPick(path, { title: cur || 'Référence' });
      if (!o.multi) m.close(); else toast('Ajouté', cur || '');
    });
  }
  if (o.query) search(o.query, 1);
  else if (ctx.value.trim()) ideas();
  else setTimeout(() => ctx.focus(), 50);
  return m;
}

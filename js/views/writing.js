/* Plateau — Dossier d'écriture : pitch, synopsis, note d'intention, dialogues (mise en page scénario) */
'use strict';

/* Éléments du scénario, dans l'ordre de la touche Tab */
const SCRIPT_TYPES = [
  ['scene', 'Séquence', 'INT. CUISINE – JOUR'], ['action', 'Action', 'Ce que l’on voit et entend, au présent.'], ['character', 'Personnage', 'NOM'],
  ['paren', 'Didascalie', '(à voix basse)'], ['dialogue', 'Réplique', 'Ce que dit le personnage.'], ['transition', 'Transition', 'CUT :']
];
const SCRIPT_NEXT = { scene: 'action', action: 'action', character: 'dialogue', paren: 'dialogue', dialogue: 'character', transition: 'scene' };

/* Les quatre parties du dossier : champ du projet, conseils de mise en page, trame de départ */
const WRITING_PARTS = [
  { id: 'pitch', label: 'Pitch', key: 'logline', icon: 'clap', hint: 'Une à trois phrases qui donnent envie de voir le film.', target: [15, 60], unit: 'mots',
    tips: ['1 à 3 phrases, au présent.', 'Un personnage, ce qu’il veut, ce qui l’en empêche, ce qu’il risque.', 'Pas de fin révélée : le pitch donne envie de voir le film.', 'Il doit pouvoir se dire à voix haute en moins de 30 secondes.'],
    template: '[Personnage + un trait qui le définit], [situation de départ], doit [objectif] alors que [obstacle]. [Enjeu : ce qu’il risque de perdre.]' },
  { id: 'synopsis', label: 'Synopsis', key: 'synopsis', icon: 'book', hint: 'Toute l’histoire, fin comprise, au présent.', target: [250, 600], unit: 'mots',
    tips: ['Au présent de l’indicatif, à la 3e personne.', 'Toute l’histoire, fin comprise : c’est un document de lecture, pas une bande-annonce.', 'Une page pour un court-métrage (environ 300 à 500 mots), sans dialogues ni indications techniques.', 'Le prénom d’un personnage en MAJUSCULES à sa première apparition.', 'Des paragraphes qui suivent le récit : départ, déclencheur, développement, climax, dénouement.'],
    template: '[Situation de départ : qui est le personnage principal, où et quand, ce qui lui manque.]\n\n[Élément déclencheur : l’événement qui bouscule son quotidien.]\n\n[Développement : ce qu’il tente, les obstacles, ce qui s’aggrave.]\n\n[Climax : le moment du choix ou de l’affrontement.]\n\n[Dénouement : comment ça se termine, ce qui a changé pour lui.]' },
  { id: 'intention', label: 'Note d’intention', key: 'intention', icon: 'note', hint: 'Pourquoi ce film, et comment tu vas le faire.', target: [400, 900], unit: 'mots',
    tips: ['À la 1re personne : c’est toi, réalisateur·rice, qui parles.', 'Une à deux pages : pourquoi ce film, et comment tu vas le faire.', 'Concret plutôt que général : des choix d’image, de son, de jeu, des références précises.', 'Des intertitres aident la lecture (le PDF les met en forme).'],
    template: '## Pourquoi ce film\n[D’où vient l’envie, ton lien personnel avec le sujet.]\n\n## Ce que je veux raconter\n[Le thème, la question que pose le film, ce que le spectateur emporte.]\n\n## Mise en scène\n[Cadre, mouvements, lumière, couleurs, rythme du montage. Cite des références.]\n\n## Son et musique\n[Ambiances, silences, musique originale ou existante.]\n\n## Personnages et comédiens\n[Comment tu imagines le jeu, le casting, la direction d’acteurs.]\n\n## Pour qui\n[Le public visé, les festivals ou la diffusion envisagée.]' },
  { id: 'personnages', label: 'Personnages', key: 'characters', icon: 'user', hint: 'Une fiche par personnage : qui il est, ce qu’il veut, ce qui change.' },
  { id: 'dialogue', label: 'Dialogues', key: 'script', icon: 'users', hint: 'Les scènes et répliques, mises en page comme un scénario.' }
];

const wordCount = (s) => (String(s || '').replace(/\[[^\]]*\]/g, ' ').match(/[\p{L}\p{N}’'-]+/gu) || []).length;

/* Estimation du nombre de pages (≈ 1 page = 1 minute) à partir des blocs du scénario */
function scriptPages(script) {
  let lines = 0;
  for (const b of script || []) {
    const n = String(b.x || '').length;
    const w = { action: 60, scene: 60, transition: 60, character: 30, paren: 25, dialogue: 35 }[b.t] || 60;
    lines += Math.max(1, Math.ceil(n / w)) + (b.t === 'dialogue' || b.t === 'paren' ? 0 : 1) + (b.t === 'scene' ? 1 : 0);
  }
  return lines / 54;
}
const scriptCharacters = (script) => [...new Set((script || []).filter((b) => b.t === 'character' && b.x.trim()).map((b) => b.x.trim().toUpperCase().replace(/\s*\(.*\)$/, '')))];

/* Texte brut (copié d'un autre logiciel) → blocs de scénario */
function parseScript(text) {
  const out = []; let prev = null;
  for (const raw of String(text || '').replace(/\r/g, '').split('\n')) {
    const s = raw.trim();
    if (!s) { prev = prev === 'character' || prev === 'paren' ? prev : null; continue; }
    let t;
    if (/^(\d+[.)]?\s*)?(INT|EXT|INT\.?\/EXT)[.\s]/i.test(s)) t = 'scene';
    else if (/^\(.*\)$/.test(s)) t = 'paren';
    else if (prev === 'character' || prev === 'paren') t = 'dialogue';
    else if (/^(CUT|FONDU|FADE|ENCHAÎNÉ|NOIR).*:?$/.test(s) && s === s.toUpperCase()) t = 'transition';
    else if (s === s.toUpperCase() && /\p{L}/u.test(s) && s.length <= 38 && !/[.!?]$/.test(s)) t = 'character';
    else t = 'action';
    const x = t === 'scene' ? s.replace(/^\d+[.)]?\s*/, '') : s;
    if (t === 'dialogue' && prev === 'dialogue' && out.length) out[out.length - 1].x += ' ' + x;
    else out.push({ id: uid('b'), t, x });
    prev = t;
  }
  return out;
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const PART_COLOR = { pitch: 'lime', synopsis: 'violet', intention: 'pink', personnages: 'blue', dialogue: 'yellow' };
/* Images du dossier : celles choisies, sinon les premières du moodboard */
function writingImages(p) {
  const mood = p.inspirations.filter((x) => x.kind === 'image' && x.path).map((x) => x.path);
  const pick = (p.writingImgs || []).filter(Boolean);
  return pick.length ? pick : mood.slice(0, 6);
}
function writingCover(p) { return p.writingCover === '' ? '' : p.writingCover || p.cover || writingImages(p)[0] || ''; }
// image d'en-tête d'une partie : choisie, retirée ('') ou prise dans le moodboard
function writingPartImg(p, id) {
  const set = (p.writingPartImg || {})[id];
  if (set !== undefined) return set;
  const imgs = writingImages(p), i = ['synopsis', 'intention', 'personnages'].indexOf(id);
  return i >= 0 && imgs.length > 1 ? imgs[(i + 1) % imgs.length] : '';
}
const writingExcerpt = (s, n = 230) => { const t = String(s || '').replace(/\[[^\]]*\]/g, '').replace(/[#*_>]/g, '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n).replace(/\s\S*$/, '') + '…' : t; };
// fiche personnage : répliques et plans où il apparaît
function charStats(p, c) {
  const n = norm(c.name || '').trim(); if (!n) return { lines: 0, shots: 0 };
  let lines = 0, on = false;
  for (const b of p.script || []) { if (b.t === 'character') on = norm(b.x).replace(/\s*\(.*\)$/, '').trim() === n; else if (b.t === 'dialogue' && on) lines++; }
  return { lines, shots: p.shots.filter((s) => (s.cast || []).some((x) => norm(x).trim() === n)).length };
}

/* Relecture : l'IA du Mac ne signale QUE les fautes (orthographe, accords, conjugaison, ponctuation) */
async function proofread(segs, panel, onApplied) {
  panel.innerHTML = '';
  panel.classList.add('on');
  const close = h('button', { class: 'btn icon sm ghost', title: 'Fermer', html: icon('x'), onclick: () => { panel.classList.remove('on'); panel.innerHTML = ''; } });
  const head = (txt) => h('div', { class: 'pr-h' }, h('b', null, 'Relecture'), h('span', { class: 'dim' }, txt), h('span', { class: 'spacer' }), close);
  if (!Bridge.full) { panel.append(head(''), h('p', { class: 'dim' }, 'La relecture utilise l’IA : elle marche dans l’app Plateau ou en ligne.')); return; }
  const ai = await Bridge.call('aiStatus').catch(() => ({ ok: false }));
  if (!ai.ok) { panel.append(head(''), h('p', { class: 'dim' }, 'Apple Intelligence n’est pas disponible sur ce Mac (Réglages Système › Apple Intelligence).')); return; }
  const chunks = []; let cur = [], len = 0;
  for (let i = 0; i < segs.length; i++) {
    for (const para of String(segs[i].text || '').split(/\n{2,}/)) {
      const t = para.replace(/\[[^\]]*\]/g, '').trim(); if (t.length < 3) continue;
      if (len + t.length > 1400 && cur.length) { chunks.push(cur); cur = []; len = 0; }
      cur.push([i, t]); len += t.length;
    }
  }
  if (cur.length) chunks.push(cur);
  if (!chunks.length) { panel.append(head(''), h('p', { class: 'dim' }, 'Rien à relire pour l’instant.')); return; }
  const prog = h('span', { class: 'dim' });
  panel.append(head(''), h('p', { class: 'pr-wait' }, h('span', { class: 'spin' }), ' L’IA du Mac relit le texte… ', prog));
  const system = 'Tu es correcteur professionnel de français. Tu signales UNIQUEMENT les fautes : orthographe, accords, conjugaison, grammaire, ponctuation et typographie française. Tu ne proposes jamais de changer le style, le vocabulaire, le sens ou la tournure d’une phrase. Réponds uniquement avec un objet JSON valide.';
  const fixes = [];
  const close2 = (a, b) => { const x = norm(a).replace(/[^\p{L}\p{N}]/gu, ''), y = norm(b).replace(/[^\p{L}\p{N}]/gu, ''); return Math.abs(a.length - b.length) <= 6 && Math.abs(a.split(/\s+/).length - b.split(/\s+/).length) <= 1 && (x === y || x.slice(0, 2) === y.slice(0, 2) || x.slice(-2) === y.slice(-2)); };
  for (let k = 0; k < chunks.length; k++) {
    prog.textContent = chunks.length > 1 ? `${k + 1}/${chunks.length}` : '';
    const txt = chunks[k].map((x) => x[1]).join('\n\n');
    const prompt = `Texte à relire :\n"""\n${txt}\n"""\n\nListe les fautes sous la forme {"fautes": [{"avant": "le mot ou les 2-3 mots fautifs, recopiés exactement", "apres": "la forme corrigée", "regle": "la règle en 6 mots maximum"}]}.\nS’il n’y a aucune faute : {"fautes": []}.`;
    try {
      const r = await Bridge.call('aiAsk', { system, prompt });
      for (const f of musicJSON(r.text).fautes || []) {
        if (!f || !f.avant || !f.apres || f.avant === f.apres || !close2(f.avant, f.apres)) continue;
        const where = chunks[k].find(([, t]) => t.includes(f.avant)); if (!where) continue;
        if (!fixes.some((x) => x.avant === f.avant && x.i === where[0])) fixes.push({ i: where[0], avant: f.avant, apres: f.apres, regle: f.regle || '' });
      }
    } catch (e) { console.warn(e); }
  }
  panel.innerHTML = '';
  if (!fixes.length) { panel.append(head(''), h('p', { class: 'pr-ok' }, icon('check') ? h('span', { html: icon('check') }) : null, ' Aucune faute trouvée.')); return; }
  const list = h('div', { class: 'pr-list' });
  const apply = (f, row) => { segs[f.i].apply(f.avant, f.apres); row.remove(); onApplied && onApplied(); if (!list.childNodes.length) { panel.innerHTML = ''; panel.append(head(''), h('p', { class: 'pr-ok' }, 'Tout est corrigé.')); } };
  for (const f of fixes) {
    const row = h('div', { class: 'pr-it' },
      h('div', null, h('s', null, f.avant), h('span', { class: 'pr-arrow' }, '→'), h('b', null, f.apres), f.regle ? h('small', { class: 'dim' }, f.regle) : null),
      h('div', { class: 'row' }, h('button', { class: 'btn sm primary', onclick: () => apply(f, row) }, 'Corriger'), h('button', { class: 'btn sm ghost', onclick: () => row.remove() }, 'Ignorer')));
    list.append(row);
  }
  panel.append(head(`${fixes.length} faute${fixes.length > 1 ? 's' : ''}`), list,
    h('button', { class: 'btn sm', onclick: () => { for (const r of Array.from(list.children)) r.querySelector('.btn.primary').click(); } }, 'Tout corriger'));
}

/* Choisir une image (moodboard, projet, Mac) pour le dossier */
function writingImageMenu(anchor, p, title, set, canRemove) {
  popMenu(anchor, [
    { label: 'Choisir dans le moodboard / le projet', icon: 'image', run: async () => { const x = await pickProjectImage(p, title); if (x) set(x); } },
    { label: 'Importer une image…', icon: 'upload', run: async () => { const x = await importOneImage(); if (x) set(x); } },
    ...(canRemove ? ['-', { label: 'Sans image', icon: 'x', run: () => set('') }] : [])]);
}

Views.writing = {
  render(body, p) {
    if (!Array.isArray(p.script)) p.script = [];
    if (!Array.isArray(p.characters)) p.characters = [];
    const ch = () => save(p);
    const part = WRITING_PARTS.find((x) => x.id === App.query().s);
    document.body.classList.remove('wr-zen');
    if (!part) return Views.writing.home(body, p, ch);
    const idx = WRITING_PARTS.indexOf(part);
    const zen = h('button', { class: 'btn sm ghost', title: 'Mode concentration : seulement la page (Échap pour sortir)', html: icon('expand') + 'Concentration', onclick: () => {
      document.body.classList.toggle('wr-zen');
      const off = (e) => { if (e.key === 'Escape' || !body.isConnected) { document.body.classList.remove('wr-zen'); document.removeEventListener('keydown', off); } };
      document.addEventListener('keydown', off);
    } });
    const top = h('div', { class: 'wr-top' },
      h('a', { class: 'wr-back', href: `#/projet/${p.id}/ecriture`, html: icon('left') + 'Le dossier' }),
      h('div', { class: 'wr-chaps' }, ...WRITING_PARTS.map((x, i) => h('a', { class: x.id === part.id ? 'on' : '', style: { '--cc': colorVar(PART_COLOR[x.id]) }, href: `#/projet/${p.id}/ecriture?s=${x.id}` }, h('i', { html: icon(x.icon) }), x.label))),
      h('span', { class: 'spacer' }), zen);
    const main = h('div', { class: 'wr-main' });
    body.append(h('div', { class: 'wr2' }, top, main));
    if (part.id === 'dialogue') return Views.writing.script(main, p, ch);
    if (part.id === 'personnages') return Views.writing.characters(main, p, ch, idx);
    return Views.writing.text(main, p, part, ch, idx);
  },

  /* Accueil : la couverture du dossier, ses images, ses chapitres */
  home(body, p, ch) {
    const go = (id) => `#/projet/${p.id}/ecriture?s=${id}`;
    const cover = writingCover(p), imgs = writingImages(p);
    const hydrate = [cover, ...imgs, ...WRITING_PARTS.map((x) => writingPartImg(p, x.id)), ...p.characters.map((c) => c.photo)].filter(Boolean);
    const hk = hydrate.join('|');
    if (Views.writing._hyd !== hk && hydrate.some((x) => !Bridge.urlFor(x))) { Views.writing._hyd = hk; Bridge.hydrate(hydrate).then(() => body.isConnected && App.rerender()); }
    const pdf = () => Dossier.preview(p, ['titre', 'ecriture', 'personnages', 'scenario'], 'Dossier d’écriture');
    const coverEl = h('section', { class: 'wd-cover' + (cover ? '' : ' noimg') },
      h('div', { class: 'wd-cover-txt' },
        h('small', { class: 'wd-kicker' }, [p.type, p.duration, p.format].filter(Boolean).join(' · ') || 'Dossier d’écriture'),
        h('h1', null, p.title || 'Sans titre'),
        p.logline ? h('a', { class: 'wd-logline', href: go('pitch') }, p.logline) : h('a', { class: 'wd-logline blank', href: go('pitch') }, 'Écris ton pitch : une phrase qui donne envie de voir le film.'),
        h('p', { class: 'wd-by' }, p.director ? ['Écrit et réalisé par ', h('b', null, p.director)] : ''),
        h('div', { class: 'row wd-acts' },
          h('button', { class: 'btn primary', html: icon('printer') + 'Dossier PDF', onclick: pdf }),
          h('button', { class: 'btn ghost', html: icon('send') + 'Envoyer', onclick: () => Dossier.sendMail(p, ['titre', 'ecriture', 'personnages', 'scenario'], 'Dossier d’écriture') }))),
      h('button', { class: 'wd-cover-img', title: 'Changer l’image de couverture', onclick: (e) => writingImageMenu(e.currentTarget, p, 'Image de couverture du dossier', (x) => { p.writingCover = x; ch(); App.rerender(); }, true) },
        cover ? h('img', { src: Bridge.urlFor(cover), alt: '' }) : h('span', { html: icon('image') + 'Choisir une image de couverture' }),
        h('span', { class: 'wd-cover-edit', html: icon('edit') })));
    const chooseImgs = () => {
      const all = projectImages(p);
      if (!all.length) { toast('Aucune image', 'Ajoute des images au moodboard', 'err'); return; }
      let sel = (p.writingImgs || []).slice();
      const grid = h('div', { class: 'img-pick' });
      const paint = () => { grid.innerHTML = ''; for (const im of all) { const n = sel.indexOf(im.path); grid.append(h('button', { class: 'img-pick-it' + (n >= 0 ? ' on' : ''), onclick: () => { n >= 0 ? sel.splice(n, 1) : sel.push(im.path); paint(); } }, h('img', { src: Bridge.urlFor(im.path), alt: '', loading: 'lazy' }), n >= 0 ? h('span', { class: 'img-pick-n' }, String(n + 1)) : h('small', null, im.from))); } };
      Bridge.hydrate(all.map((x) => x.path)).then(paint); paint();
      const m = modal({ title: 'Images du dossier d’écriture', size: 'lg', body: h('div', null, h('p', { class: 'dim', style: { marginTop: 0 } }, 'Clique dans l’ordre voulu : elles se glissent entre les chapitres et dans le PDF.'), grid),
        foot: [h('button', { class: 'btn ghost', onclick: () => { sel = []; paint(); } }, 'Aucune (moodboard auto)'), h('button', { class: 'btn primary', onclick: () => { p.writingImgs = sel; ch(); m.close(); App.rerender(); } }, 'Valider')] });
    };
    const strip = imgs.length ? h('section', { class: 'wd-strip' }, ...imgs.slice(0, 6).map((x) => h('img', { src: Bridge.urlFor(x), alt: '' })), h('button', { class: 'wd-strip-edit', html: icon('image') + 'Images du dossier', onclick: chooseImgs }))
      : h('section', { class: 'wd-strip blank' }, h('button', { class: 'btn sm', html: icon('image') + 'Glisser des images du moodboard dans le dossier', onclick: chooseImgs }));
    const card = (x, i) => {
      const img = writingPartImg(p, x.id);
      let ex = '', st = '', pct = 0;
      if (x.target) { const n = wordCount(p[x.key]); ex = writingExcerpt(p[x.key]); pct = Math.min(1, n / x.target[0]); st = !n ? 'À écrire' : n < x.target[0] ? `${n} mots · en cours` : n > x.target[1] ? `${n} mots · un peu long` : `${n} mots · bonne longueur`; }
      else if (x.id === 'personnages') { const c = p.characters.filter((k) => k.name); ex = c.map((k) => k.name + (k.desc ? ' — ' + writingExcerpt(k.desc, 60) : '')).join(' · '); pct = c.length ? Math.min(1, c.filter((k) => k.desc).length / c.length) : 0; st = c.length ? `${c.length} personnage${c.length > 1 ? 's' : ''}` : 'À créer'; }
      else { const S = p.script.filter((b) => String(b.x || '').trim()); ex = writingExcerpt(S.filter((b) => b.t === 'dialogue' || b.t === 'action').slice(0, 4).map((b) => b.x).join(' ')); pct = S.length ? 1 : 0; st = S.length ? `${scriptCharacters(p.script).length} pers. · ≈ ${Math.max(1, Math.round(scriptPages(p.script)))} min` : 'À écrire'; }
      return h('a', { class: 'wd-chap' + (img ? ' img' : '') + (x.id === 'pitch' ? ' wide' : ''), style: { '--cc': colorVar(PART_COLOR[x.id]) }, href: go(x.id) },
        img ? h('div', { class: 'wd-chap-img' }, h('img', { src: Bridge.urlFor(img), alt: '' })) : null,
        h('div', { class: 'wd-chap-b' },
          h('div', { class: 'wd-chap-h' }, h('i', { html: icon(x.icon) }), h('h2', null, x.label)),
          h('p', { class: 'wd-ex' + (ex ? '' : ' blank') }, ex || x.hint || ''),
          h('div', { class: 'wd-prog' }, h('i', { style: { width: Math.round(pct * 100) + '%' } })),
          h('small', { class: 'dim' }, st)));
    };
    body.append(h('div', { class: 'wd' }, coverEl, strip, h('section', { class: 'wd-chaps' }, ...WRITING_PARTS.map(card))));
  },

  /* Pitch, synopsis, note d'intention : la page, façon papier éditorial */
  text(main, p, part, ch, idx) {
    const ta = h('textarea', { class: 'wr-paper-text' + (part.id === 'pitch' ? ' big' : ''), placeholder: part.template, spellcheck: true });
    ta.value = p[part.key] || '';
    const meter = h('div', { class: 'wr-meter' });
    const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.max(part.id === 'pitch' ? 160 : 520, ta.scrollHeight + 4) + 'px'; };
    const drawMeter = () => {
      const n = wordCount(ta.value), [a, b] = part.target;
      const state = !n ? '' : n < a ? 'court' : n > b ? 'long' : 'ok';
      meter.innerHTML = `<b>${n}</b> mots <span class="wr-target ${state}">conseillé : ${a}–${b}${state === 'court' ? ' · un peu court' : state === 'long' ? ' · un peu long' : state === 'ok' ? ' · bonne longueur' : ''}</span>${part.id !== 'pitch' ? ` · ≈ ${Math.max(1, Math.round(n / 300))} page${n > 450 ? 's' : ''}` : ''}`;
    };
    ta.addEventListener('input', () => { p[part.key] = ta.value; ch(); fit(); drawMeter(); });
    const insertTemplate = () => {
      if (ta.value.trim()) { ta.value = ta.value.replace(/\s*$/, '') + '\n\n' + part.template; } else ta.value = part.template;
      p[part.key] = ta.value; ch(); fit(); drawMeter(); ta.focus();
      const i = ta.value.indexOf('['); if (i >= 0) ta.setSelectionRange(i, ta.value.indexOf(']', i) + 1);
    };
    const review = h('div', { class: 'pr' });
    const runReview = () => proofread([{ text: ta.value, apply: (a, b) => { p[part.key] = String(p[part.key] || '').replace(a, b); ta.value = p[part.key]; ch(); fit(); drawMeter(); } }], review);
    const img = writingPartImg(p, part.id);
    const head = h('button', { class: 'wr-headimg' + (img ? '' : ' none'), title: img ? 'Changer l’image' : 'Ajouter une image du moodboard en tête de page', onclick: (e) => writingImageMenu(e.currentTarget, p, 'Image de « ' + part.label + ' »', (x) => { p.writingPartImg = Object.assign({}, p.writingPartImg, { [part.id]: x }); ch(); App.rerender(); }, !!img) },
      img ? h('img', { src: Bridge.urlFor(img), alt: '' }) : h('span', { html: icon('image') + 'Image en tête de page' }));
    const tips = h('details', { class: 'wr-tips' }, h('summary', null, 'Conseils de mise en page'), h('ul', null, ...part.tips.map((t) => h('li', null, t))),
      h('p', { class: 'dim' }, 'Les passages entre [crochets] sont des consignes : remplace-les par ton texte.'));
    main.append(
      h('div', { class: 'wr-bar' }, meter, h('span', { class: 'spacer' }),
        h('button', { class: 'btn sm', html: icon('check') + 'Relire l’orthographe', title: 'L’IA du Mac signale seulement les fautes, sans toucher à ton style', onclick: runReview }),
        h('button', { class: 'btn sm ghost', html: icon('list') + 'Insérer la trame', title: 'Ajoute la structure conseillée, à remplacer par ton texte', onclick: insertTemplate })),
      h('div', { class: 'wr-desk' },
        h('article', { class: 'wr-paper ed', style: { '--cc': colorVar(PART_COLOR[part.id]) } }, part.id === 'pitch' ? null : head,
          h('div', { class: 'wr-paper-kicker' }, part.label, h('span', null, p.title || '')), ta),
        h('aside', { class: 'wr-side' }, review, tips)));
    requestAnimationFrame(() => { fit(); drawMeter(); });
  },

  /* Fiches personnages */
  characters(main, p, ch) {
    const C = p.characters;
    const review = h('div', { class: 'pr' });
    const grid = h('div', { class: 'cf-grid' });
    const fromScript = () => {
      const names = scriptCharacters(p.script), cast = [...new Set(p.shots.flatMap((s) => s.cast || []))];
      let n = 0;
      for (const nm of [...names, ...cast]) if (nm && !C.some((c) => norm(c.name) === norm(nm))) { C.push({ id: uid('pc'), name: nm.charAt(0) + nm.slice(1).toLowerCase(), role: 'Principal' }); n++; }
      ch(); draw(); toast(n ? `${n} personnage${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''}` : 'Rien de nouveau', n ? 'Depuis les dialogues et le découpage' : 'Tous les personnages sont déjà là');
    };
    const area = (c, k, ph, rows = 2) => { const t = h('textarea', { class: 'cf-ta', rows, placeholder: ph }); t.value = c[k] || ''; const fit = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }; t.addEventListener('input', () => { c[k] = t.value; ch(); fit(); }); requestAnimationFrame(fit); return t; };
    const line = (c, k, ph, cls = '') => { const i = h('input', { class: 'cf-in ' + cls, placeholder: ph, value: c[k] || '' }); i.addEventListener('input', () => { c[k] = i.value; ch(); }); return i; };
    function cardOf(c) {
      const st = charStats(p, c);
      const ph = c.photo ? Bridge.urlFor(c.photo) : '';
      const role = h('select', { class: 'cf-role' }, ...['Principal', 'Secondaire', 'Rôle parlant', 'Silhouette'].map((r) => h('option', { value: r }, r)));
      role.value = c.role || 'Principal'; role.addEventListener('change', () => { c.role = role.value; ch(); });
      return h('article', { class: 'cf' },
        h('button', { class: 'cf-photo' + (ph ? '' : ' none'), title: 'Photo ou image de référence', onclick: (e) => writingImageMenu(e.currentTarget, p, 'Image pour ' + (c.name || 'ce personnage'), (x) => { if (x) c.photo = x; else delete c.photo; ch(); draw(); }, !!c.photo) },
          ph ? h('img', { src: ph, alt: '' }) : h('span', { html: icon('user') })),
        h('div', { class: 'cf-b' },
          h('div', { class: 'cf-top' }, line(c, 'name', 'Nom du personnage', 'cf-name'), h('button', { class: 'btn icon sm ghost', title: 'Supprimer la fiche', html: icon('trash'), onclick: async () => { if (await confirmBox('Supprimer la fiche de « ' + (c.name || 'ce personnage') + ' » ?', '')) { C.splice(C.indexOf(c), 1); ch(); draw(); } } })),
          h('div', { class: 'cf-meta' }, role, line(c, 'age', 'Âge', 'cf-age'), line(c, 'actor', 'Interprète', 'cf-actor')),
          h('label', { class: 'cf-l' }, h('small', null, 'Qui est-ce'), area(c, 'desc', 'Physique, caractère, ce qui le rend unique…', 3)),
          h('label', { class: 'cf-l' }, h('small', null, 'Ce qu’il ou elle veut'), area(c, 'want', 'Son désir, son objectif dans le film')),
          h('label', { class: 'cf-l' }, h('small', null, 'Ce qui change'), area(c, 'arc', 'Au début… à la fin…')),
          h('label', { class: 'cf-l' }, h('small', null, 'Apparence & costume'), area(c, 'look', 'Silhouette, couleurs, accessoires')),
          h('div', { class: 'cf-stats dim' }, `${st.lines} réplique${st.lines > 1 ? 's' : ''} · ${st.shots} plan${st.shots > 1 ? 's' : ''} au découpage`)));
    }
    function draw() {
      grid.innerHTML = '';
      for (const c of C) grid.append(cardOf(c));
      grid.append(h('button', { class: 'cf-add', onclick: () => { C.push({ id: uid('pc'), name: '', role: 'Principal' }); ch(); draw(); grid.querySelectorAll('.cf-name')[C.length - 1]?.focus(); }, html: icon('plus') + '<b>Nouveau personnage</b>' }));
    }
    const segs = () => C.flatMap((c) => ['desc', 'want', 'arc', 'look'].filter((k) => c[k]).map((k) => ({ text: c[k], apply: (a, b) => { c[k] = c[k].replace(a, b); ch(); draw(); } })));
    main.append(h('div', { class: 'wr-bar' }, h('span', { class: 'wr-meter' }, h('b', null, String(C.length)), ` personnage${C.length > 1 ? 's' : ''}`), h('span', { class: 'spacer' }),
      h('button', { class: 'btn sm', html: icon('check') + 'Relire l’orthographe', onclick: () => proofread(segs(), review) }),
      h('button', { class: 'btn sm ghost', html: icon('users') + 'Reprendre les noms des dialogues', onclick: fromScript })),
    review, grid);
    draw();
    const miss = C.map((c) => c.photo).filter((x) => x && !Bridge.urlFor(x));
    if (miss.length) Bridge.hydrate(miss).then(() => grid.isConnected && draw());
  },

  /* Dialogues : éditeur à la mise en page scénario */
  script(main, p, ch) {
    const S = p.script;
    let cur = 0;
    const typeBtns = {};
    const stats = h('span', { class: 'wr-meter' });
    const sheet = h('div', { class: 'sc-page' });
    const bar = h('div', { class: 'wr-bar sc-bar' }, h('h2', { class: 'sec', style: { margin: 0 } }, 'Dialogues'), stats, h('span', { class: 'spacer' }),
      ...SCRIPT_TYPES.map(([t, label], i) => (typeBtns[t] = h('button', { class: 'btn sm sc-type', title: `${label} (⌘${i + 1})`, onclick: () => setType(cur, t) }, label))),
      h('button', { class: 'btn sm', html: icon('check') + 'Relire', title: 'L’IA du Mac signale seulement les fautes d’orthographe', onclick: () => proofread(S.filter((b) => b.t === 'action' || b.t === 'dialogue' || b.t === 'paren').map((b) => ({ text: b.x, apply: (x, y) => { b.x = b.x.replace(x, y); ch(); draw(); } })), review) }),
      h('button', { class: 'btn sm', html: icon('upload') + 'Coller un texte', title: 'Convertit un scénario copié ailleurs', onclick: importText }));
    const review = h('div', { class: 'pr' });
    main.append(bar, review, h('div', { class: 'wr-cols sc-cols' }, h('div', { class: 'sc-scroll' }, sheet),
      h('aside', { class: 'wr-tips sc-tips' }, h('h3', null, 'Mise en page scénario'), h('ul', null,
        h('li', null, h('b', null, 'Séquence'), ' : numérotée, en majuscules. INT. ou EXT., le lieu, puis JOUR ou NUIT.'),
        h('li', null, h('b', null, 'Action'), ' : au présent, sur toute la largeur. Seulement ce qui se voit et s’entend.'),
        h('li', null, h('b', null, 'Personnage'), ' : en majuscules, au centre, au-dessus de sa réplique.'),
        h('li', null, h('b', null, 'Didascalie'), ' : courte, entre parenthèses, sous le nom.'),
        h('li', null, h('b', null, 'Réplique'), ' : colonne étroite au centre.'),
        h('li', null, h('b', null, 'Transition'), ' : à droite, rare (CUT :, FONDU AU NOIR).')),
        h('h3', null, 'Clavier'), h('ul', { class: 'sc-keys' },
          h('li', null, h('kbd', null, 'Entrée'), ' bloc suivant (le type s’enchaîne : personnage → réplique → personnage…)'),
          h('li', null, h('kbd', null, 'Tab'), ' / ', h('kbd', null, '⇧Tab'), ' change le type du bloc'),
          h('li', null, h('kbd', null, '⌘1'), '…', h('kbd', null, '⌘6'), ' choisit le type'),
          h('li', null, h('kbd', null, '⌫'), ' sur un bloc vide le supprime'),
          h('li', null, 'Écrire « INT. » ou « EXT. » en début de ligne crée une séquence.')),
        h('p', { class: 'dim' }, 'Une page de scénario ≈ une minute à l’écran.'))));

    const drawStats = () => {
      const sc = S.filter((b) => b.t === 'scene').length, chars = scriptCharacters(S);
      stats.innerHTML = S.length ? `${sc} séquence${sc > 1 ? 's' : ''} · ${chars.length} personnage${chars.length > 1 ? 's' : ''} · ≈ ${Math.max(1, Math.round(scriptPages(S)))} min` : '';
    };
    const markType = () => { const t = S[cur] && S[cur].t; for (const k in typeBtns) typeBtns[k].classList.toggle('on', k === t); };
    const fit = (ta) => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
    const blocks = () => Array.from(sheet.querySelectorAll('textarea'));
    const focus = (i, end = true) => { const ta = blocks()[i]; if (!ta) return; ta.focus(); const n = end ? ta.value.length : 0; ta.setSelectionRange(n, n); };

    function row(b) {
      const ta = h('textarea', { class: 'sc-' + b.t, rows: 1, spellcheck: true, placeholder: (SCRIPT_TYPES.find((x) => x[0] === b.t) || [])[2] || '' });
      ta.value = b.x;
      ta.addEventListener('focus', () => { cur = blocks().indexOf(ta); markType(); });
      ta.addEventListener('input', () => {
        b.x = ta.value.replace(/\n/g, ' ');
        if (ta.value !== b.x) ta.value = b.x;
        if (b.t === 'action' && /^(INT|EXT)[.\s/]/i.test(b.x) && b.x.length <= 6) { setType(blocks().indexOf(ta), 'scene'); return; }
        fit(ta); ch(); drawStats();
      });
      ta.addEventListener('blur', () => {
        let v = b.x;
        if (b.t === 'character' || b.t === 'scene' || b.t === 'transition') v = v.toUpperCase();
        if (b.t === 'paren' && v.trim() && !/^\(.*\)$/.test(v.trim())) v = '(' + v.trim().replace(/^\(|\)$/g, '') + ')';
        if (v !== b.x) { b.x = ta.value = v; fit(ta); ch(); }
      });
      ta.addEventListener('keydown', (e) => {
        const i = blocks().indexOf(ta);
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          const pos = ta.selectionStart, rest = b.x.slice(pos);
          if (rest) { b.x = b.x.slice(0, pos); ta.value = b.x; fit(ta); }
          let next = SCRIPT_NEXT[b.t];
          if (!b.x.trim() && b.t === 'dialogue') next = 'action';
          insert(i + 1, { id: uid('b'), t: next, x: rest });
          focus(i + 1, false);
        } else if (e.key === 'Tab') {
          e.preventDefault();
          const k = SCRIPT_TYPES.findIndex((x) => x[0] === b.t);
          setType(i, SCRIPT_TYPES[(k + (e.shiftKey ? -1 : 1) + SCRIPT_TYPES.length) % SCRIPT_TYPES.length][0]);
        } else if (e.key === 'Backspace' && !ta.value && S.length > 1) {
          e.preventDefault(); S.splice(i, 1); ta.parentNode.remove(); ch(); drawStats(); focus(Math.max(0, i - 1));
        } else if ((e.metaKey || e.ctrlKey) && /^[1-6]$/.test(e.key)) {
          e.preventDefault(); setType(i, SCRIPT_TYPES[Number(e.key) - 1][0]);
        } else if (e.key === 'ArrowUp' && ta.selectionStart === 0 && i > 0) { e.preventDefault(); focus(i - 1); }
        else if (e.key === 'ArrowDown' && ta.selectionEnd === ta.value.length && i < S.length - 1) { e.preventDefault(); focus(i + 1, false); }
      });
      return h('div', { class: 'sc-b sc-' + b.t + '-row' }, ta);
    }
    function insert(i, b) { S.splice(i, 0, b); const el = row(b); const ref = blocks()[i]; ref ? sheet.insertBefore(el, ref.parentNode) : sheet.append(el); fit(el.firstChild); ch(); drawStats(); }
    function setType(i, t) {
      const b = S[i]; if (!b) return;
      b.t = t;
      if (t === 'paren' && b.x && !/^\(/.test(b.x)) b.x = '(' + b.x.replace(/[()]/g, '') + ')';
      const old = blocks()[i], el = row(b);
      sheet.replaceChild(el, old.parentNode); const ta = el.firstChild; fit(ta); ch(); drawStats(); cur = i; markType();
      ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
    }
    function draw() {
      sheet.innerHTML = '';
      sheet.append(h('div', { class: 'sc-title' }, h('b', null, p.title || 'Sans titre'), h('span', null, p.director ? 'Écrit par ' + p.director : '')));
      if (!S.length) S.push({ id: uid('b'), t: 'scene', x: '' }, { id: uid('b'), t: 'action', x: '' });
      for (const b of S) sheet.append(row(b));
      requestAnimationFrame(() => blocks().forEach(fit));
      drawStats(); markType();
    }
    async function importText() {
      const ta = h('textarea', { class: 'input', rows: 14, placeholder: 'Colle ici un scénario ou des dialogues (depuis Word, Pages, un PDF…).\n\nINT. CAFÉ – JOUR\n\nLéa entre, trempée.\n\nMARC\n(sans lever les yeux)\nT’es en retard.' });
      const m = modal({ title: 'Coller un texte', size: 'lg', body: h('div', null, h('p', { class: 'dim', style: { marginTop: 0 } }, 'Plateau reconnaît les séquences (INT./EXT.), les noms en majuscules, les didascalies entre parenthèses et les répliques qui suivent.'), ta),
        foot: [h('button', { class: 'btn', onclick: () => m.close() }, 'Annuler'), h('button', { class: 'btn primary', onclick: () => {
          const blocks2 = parseScript(ta.value); if (!blocks2.length) { m.close(); return; }
          const empty = S.every((b) => !b.x.trim());
          if (empty) S.splice(0, S.length); S.push(...blocks2); ch(); m.close(); draw(); toast('Texte converti', `${blocks2.length} blocs ajoutés`);
        } }, 'Ajouter au scénario')] });
      ta.focus();
    }
    draw();
  }
};

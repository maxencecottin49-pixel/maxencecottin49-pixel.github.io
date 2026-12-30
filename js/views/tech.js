/* Plateau — Connaissances rangées par technique : sept familles. Chaque famille est une case, et porte aussi ses fiches de cours. */
'use strict';

const Tech = (() => {
  // id, nom, icône, couleur, mots qui y mènent
  const FAMS = [
    { id: 'lumiere', title: 'Éclairage', icon: 'bulb', color: 'yellow', re: /lumi|eclair|flash|studio|softbox|projecteur/ },
    { id: 'mouvement', title: 'Mouvements de caméra', icon: 'wave', color: 'orange', re: /mouv|stabil|gimbal|travelling|steadicam/ },
    { id: 'transition', title: 'Transitions', icon: 'layers', color: 'blue', re: /transi|raccord/ },
    { id: 'prise', title: 'Prise de vue', icon: 'camera', color: 'pink', re: /prise de vue|cadr|objectif|focale|reglage|camera|photo/ },
    { id: 'son', title: 'Son', icon: 'mic', color: 'green', re: /\bson\b|audio|micro|mixage|sound/ },
    { id: 'montage', title: 'Montage', icon: 'scissors', color: 'violet', re: /montage|effet|etalon|color|export|resolve|premiere/ },
    { id: 'prod', title: 'Production', icon: 'clipboard', color: 'sand', re: /produc|plateau|tournage|ecrit|droit|budget/ }
  ];
  const CATS = { 'Caméra & réglages': 'prise', 'Lumière & électricité': 'lumiere', 'Colorimétrie': 'montage', 'Prise de son': 'son', 'Mixage & sound design': 'son', 'Montage & export': 'montage', 'Tournage & plateau': 'prod', 'Production': 'prod', 'Écriture': 'prod', 'Droit & métier': 'prod' };
  const KINDS = { explain: 'lumiere', move: 'mouvement', effect: 'montage', grade: 'montage', edit: 'montage', sound: 'son', gear: 'prise', real: 'prise' };
  const get = (id) => FAMS.find((f) => f.id === id), guess = (t) => { const n = norm(t || ''), f = FAMS.find((x) => x.re.test(n)); return f ? f.id : ''; };
  const ofCourse = (w) => (w.id === 'kb-cadrage' ? 'mouvement' : CATS[w.category] || guess(w.category) || 'prod');
  const courses = (id) => DB.wiki.filter((w) => ofCourse(w) === id);
  const caseOf = (id) => (DB.cases || []).find((c) => c.kind === 'savoir' && c.fam === id);

  /* Une fois : les anciennes cases deviennent des familles. Rien n'est perdu : une case réunie à une autre y garde son dossier. */
  function migrate(db) {
    if (db.casesV < 2) {
      const S = db.cases.filter((c) => c.kind === 'savoir'); for (const c of S) if (!c.fam) c.fam = guess(c.title);
      for (const f of FAMS) {
        const L = S.filter((c) => c.fam === f.id).sort((a, b) => b.inspirations.length - a.inspirations.length), main = L.find((c) => c.inspirations.length && /^(lumi|eclair)/.test(norm(c.title))) || L[0];
        if (!main) { db.cases.push({ id: 'f-' + f.id, kind: 'savoir', fam: f.id, title: f.title, color: f.color, inspirations: [], memo: '', createdAt: '2026-12-30T00:00:00.000Z' }); continue; }
        for (const c of L) {
          if (c === main) continue;
          if (c.inspirations.length) { const g = { id: 'g-' + c.id, name: /flash/.test(norm(c.title)) ? 'Photo au flash' : c.title.charAt(0).toUpperCase() + c.title.slice(1) }; main.groups = [...(main.groups || []), g, ...(c.groups || [])]; for (const it of c.inspirations) { if (!it.g) it.g = g.id; it.mv = 1; main.inspirations.push(it); } }
          if ((c.memo || '').trim()) main.memo = [main.memo, c.memo].filter((x) => (x || '').trim()).join('\n\n');
          for (const p of db.projects || []) for (const r of p.savoir || []) if (r.c === c.id) { if (!r.it && !r.g) r.g = 'g-' + c.id; r.c = main.id; }
          db.cases.splice(db.cases.indexOf(c), 1);
        }
        if (main.title !== f.title) { main.title = f.title; for (const it of main.inspirations) it.mv = 1; } main.color = f.color;
      }
      const at = (c) => { const i = FAMS.findIndex((f) => f.id === c.fam); return i < 0 ? 99 : i; }, K = db.cases.filter((c) => c.kind === 'savoir').sort((a, b) => at(a) - at(b)); db.cases = [...db.cases.filter((c) => c.kind !== 'savoir'), ...K];
      db.casesV = 2;
    }
    // après une synchro, une famille vide en double s'efface devant celle qui est remplie
    db.cases = db.cases.filter((c) => !(/^f-/.test(c.id) && !c.inspirations.length && !(c.memo || '').trim() && db.cases.some((x) => x !== c && x.kind === 'savoir' && x.fam === c.fam)));
  }

  /* ---------- Une technique : le résultat, son nom, l'essentiel en une phrase ---------- */
  const lead = (it) => (it.brief && it.brief.lead) || ((it.sum && !it.sum.empty && !it.sum.raw && it.sum.resume) || '');
  const lights = (it) => (Brief.planOk(it) ? Setup.view(it).lights.filter((x) => !['flag', 'reflector'].includes(x.type)).length : 0);
  function card(c, it) {
    const st = it.job === 'err' ? 'À relancer' : CaseWork.busy === it.id ? CaseWork.step : it.job === 'todo' ? (Bridge.native ? 'En attente' : 'Attend ton Mac') : '', n = lights(it), V = n ? Setup.view(it) : null;
    const pic = it.thumb ? h('img', { src: Cover.pic(it), alt: '', loading: 'lazy' }) : igThumb();
    return dragItems(h('a', { class: 'te-c', href: Cases.href(c, it) }, h('div', { class: 'te-p' }, pic, st ? h('span', { class: 'gl-wait' + (it.job === 'err' ? ' err' : '') }, st) : null, it.fiche ? h('span', { class: 'te-ok', title: 'Fiche validée', html: icon('check') }) : null),
      h('h4', null, it.title || Cases.name(it)), lead(it) ? h('p', null, lead(it)) : null, n ? h('span', { class: 'te-l' }, ...V.lights.slice(0, 6).map((x) => h('i', { style: { background: x.color || '#e8e8e8' } })), n > 1 ? n + ' lumières' : 'Une lumière') : null), () => [it]);
  }
  const grid = (c, l) => h('div', { class: 'te-g' }, ...l.map((it) => card(c, it)));
  const course = (w) => h('a', { class: 'te-w', href: '#/savoir/' + w.id }, h('b', null, w.title), h('span', null, w.category));
  const courseList = (l) => (l.length ? h('div', { class: 'te-ws' }, h('h3', null, 'Fiches de cours'), h('div', null, ...l.map(course))) : null);
  const seen = (c) => (c ? c.inspirations.filter((x) => !(Cases.isVideo(x) && Cases.type(c, x) === 'photos' && c.inspirations.some((y) => y.src === x.id))) : []);
  const count = (a, b) => [a && `${a} technique${a > 1 ? 's' : ''}`, b && `${b} fiche${b > 1 ? 's' : ''} de cours`].filter(Boolean).join(', ');

  /* ---------- Accueil de Connaissances ---------- */
  let q = '';
  function index(view) {
    const own = Cases.list('savoir').filter((c) => !get(c.fam)), rows = [...FAMS.map((f) => ({ f, c: caseOf(f.id), w: courses(f.id) })), ...own.map((c) => ({ f: { id: c.id, title: c.title, icon: 'bulb', color: c.color }, c, w: [] }))].map((r) => ({ ...r, its: seen(r.c) }));
    const page = h('div', { class: 'page te-page' }), inp = h('input', { class: 'input', type: 'search', placeholder: 'Chercher une technique', 'aria-label': 'Chercher une technique' }), out = h('div', { class: 'te-out' }); inp.value = q;
    const add = h('button', { class: 'btn primary', html: icon('plus') + 'Ajouter', onclick: (e) => popMenu(e.currentTarget, [{ label: 'Une vidéo ou un lien', icon: 'link', run: () => setTimeout(() => addSheet('', 'savoir'), 30) }, { label: 'Écrire une fiche', icon: 'edit', run: () => setTimeout(() => Views.kb.edit(), 30) }, '-', { label: 'Une nouvelle famille', icon: 'folder', run: async () => { const c = await Cases.ask('savoir'); if (c) App.go(Cases.href(c)); } }]) });
    const jump = h('nav', { class: 'te-nav', 'aria-label': 'Familles' }, ...rows.filter((r) => r.its.length || r.w.length).map((r) => h('button', { style: { '--cc': colorVar(r.f.color) }, onclick: () => { const s = out.querySelector(`[data-f="${r.f.id}"]`); if (s) s.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }, h('i', { html: icon(r.f.icon) }), r.f.title)));
    page.append(h('div', { class: 'kc-head' }, h('h1', null, 'Connaissances'), h('div', { class: 'kc-acts' }, h('div', { class: 'search-box', html: icon('search') }, inp), add)), jump, out);
    const all = () => {
      for (const r of rows) { if (!r.its.length && !r.w.length) continue;
        out.append(h('section', { class: 'te-s', 'data-f': r.f.id, style: { '--cc': colorVar(r.f.color) } }, h('header', null, h('i', { html: icon(r.f.icon) }), h('h2', null, r.c ? h('a', { href: Cases.href(r.c) }, r.c.title) : r.f.title), h('span', null, count(r.its.length, r.w.length))), r.its.length ? grid(r.c, r.its) : null, courseList(r.w))); }
      const none = rows.filter((r) => !r.its.length && !r.w.length && r.c); if (none.length) out.append(h('div', { class: 'sh-bare' }, h('span', null, 'Encore vides'), ...none.map((r) => h('a', { href: Cases.href(r.c), style: { '--cc': colorVar(r.f.color) } }, h('i'), r.c.title))));
    };
    const hits = (k) => {
      const W = norm(k).split(/\s+/).filter(Boolean), txt = (it) => norm([it.title, lead(it), ...((it.brief && [...(it.brief.why || []), ...(it.brief.points || []), ...(it.brief.cours || []).map((x) => x.h + ' ' + x.x), ...(it.brief.gear || [])]) || []), it.author, ...(Brief.planOk(it) ? Setup.view(it).lights.map((x) => [x.label, x.name, x.mod].join(' ')) : [])].join(' '));
      const V = rows.flatMap((r) => r.its.filter((it) => { const t = txt(it) + ' ' + norm(r.f.title); return W.every((w) => t.includes(w)); }).map((it) => card(r.c, it))), C = KB.search(k).map((x) => x.w);
      if (V.length) out.append(h('div', { class: 'te-g' }, ...V)); if (C.length) out.append(courseList(C));
      if (!V.length && !C.length) out.append(h('div', { class: 'kz-empty' }, h('b', null, 'Rien pour « ' + k + ' »'), h('p', null, 'Essaie un autre mot : softbox, contre-jour, loudness…')));
    };
    const draw = () => { out.replaceChildren(); q = inp.value.trim(); jump.hidden = !!q; q ? hits(q) : all(); };
    inp.addEventListener('input', debounce(draw, 120)); inp.addEventListener('keydown', (e) => { if (e.key === 'Escape') { inp.value = ''; draw(); } });
    draw(); view.append(page); return dropZone(page, Cases.inbox());
  }

  /* ---------- Une famille ---------- */
  function family(c) {
    const its = seen(c), G = c.groups || [], free = its.filter((x) => !Cases.group(c, x.g)), box = h('div', { class: 'te-out' });
    if (free.length) box.append(grid(c, free));
    for (const g of G) { const l = its.filter((x) => x.g === g.id); if (l.length) box.append(h('section', { class: 'te-sub' }, h('h3', null, h('a', { href: Cases.href(c, g) }, g.name)), grid(c, l))); }
    const w = get(c.fam) && caseOf(c.fam) === c ? courseList(courses(c.fam)) : null; if (w) box.append(w); return box;
  }
  return { FAMS, KINDS, get, guess, ofCourse, courses, caseOf, migrate, index, family, card, grid, courseList };
})();

/* Plateau — Inspiration et Connaissances : cases, éléments, découpage en plans */
'use strict';

const CaseState = { type: '', hue: '', tab: 'videos', full: new Set() }; // full : vidéos ouvertes en détails plutôt qu’en résumé

function countLabel(c) { const v = c.inspirations.filter(Cases.isVideo).length, p = c.inspirations.length - v; return [v && `${v} vidéo${v > 1 ? 's' : ''}`, p && `${p} photo${p > 1 ? 's' : ''}`].filter(Boolean).join(', '); }

/* Source : @page Instagram (vers la page) et post d'origine */
function originTag(it, big) {
  const o = Cases.origin(it); if (!o) return null;
  const go = (url) => (e) => { e.preventDefault(); e.stopPropagation(); Bridge.call('openURL', { url }); };
  if (!big) return h('button', { class: 'gl-src', title: 'Ouvrir ' + (o.page ? 'la page ' + o.name : 'l’original'), onclick: go(o.page || o.post) }, o.name);
  return h('div', { class: 'src-row' }, h('button', { class: 'src-name', onclick: go(o.page || o.post), title: 'Ouvrir la page' }, h('b', null, o.name), h('span', null, o.page ? 'Page Instagram' : 'Source')), o.post ? h('button', { class: 'btn sm', html: icon('external') + (/instagram/.test(o.post) ? 'Voir le post' : 'Voir l’original'), onclick: go(o.post) }) : null);
}

/* Photo nette : la vignette d'abord, puis l'aperçu 1600 px fabriqué par le Mac */
const Sharp = new Map();
function sharpen(img, it) {
  if (Cases.isVideo(it) || !it.path) return;
  if (!Bridge.native) { Bridge.hydrate([it.path]).then(() => { const u = Bridge.known(it.path); if (u) img.src = u; }); return; }
  const set = (p) => { const n = new Image(); n.onload = () => { img.src = n.src; }; n.src = Bridge.urlFor(p); };
  if (Sharp.has(it.path)) { set(Sharp.get(it.path)); return; }
  Bridge.call('preview', { path: it.path }).then((r) => { Sharp.set(it.path, r.path); set(r.path); }).catch(() => {});
}

/* Galerie en rangées justifiées : chaque rangée remplit toute la largeur, rien n'est recadré */
const arOf = (it) => clamp(it.ar || (Cases.isVideo(it) ? 9 / 16 : 0.8), 0.42, 2.6);
function gallery(its, tall, make) {
  const box = h('div', { class: 'gl' }), cells = its.map((it) => ({ it, el: make(it) })); box.append(...cells.map((x) => x.el)); let last = 0;
  const lay = () => {
    const W = box.clientWidth; if (!W || W === last) return; last = W;
    const gap = W < 560 ? 5 : 8, goal = W < 560 ? tall * 0.68 : tall, all = cells.reduce((n, x) => n + Cover.ar(x.it), 0), rows = Math.min(cells.length, Math.max(1, Math.round(all * goal / W)));
    box.style.gap = gap + 'px'; let sum = 0; const R = Array.from({ length: rows }, () => []);
    for (const x of cells) { R[Math.min(rows - 1, Math.floor((sum + Cover.ar(x.it) / 2) / all * rows))].push(x); sum += Cover.ar(x.it); }
    for (const row of R) { if (!row.length) continue; const n = row.reduce((k, x) => k + Cover.ar(x.it), 0), hh = Math.min(goal * 1.7, (W - gap * (row.length - 1) - 1) / n); for (const x of row) { x.el.style.width = Math.floor(Cover.ar(x.it) * hh * 100) / 100 + 'px'; x.el.style.height = hh + 'px'; } }
  };
  const ro = new ResizeObserver(lay); ro.observe(box); requestAnimationFrame(lay);
  box._off = () => ro.disconnect(); return box;
}
function glCard(c, it, sel) {
  const vid = Cases.isVideo(it), img = it.thumb ? h('img', { src: Cover.pic(it), alt: Cases.name(it), loading: 'lazy' }) : h('div', { class: 'gl-ph', html: icon(vid ? 'video' : 'image') });
  const wait = it.job === 'todo' || it.job === 'err', o = originTag(it);
  const el = h('a', { class: 'gl-c' + (vid ? ' vid' : '') + (sel && sel.on.has(it) ? ' on' : ''), href: Cases.href(c, it), 'aria-label': Cases.name(it) }, img,
    wait ? h('span', { class: 'gl-wait' + (it.job === 'err' ? ' err' : '') }, it.job === 'err' ? 'À revoir' : Bridge.native ? 'En cours…' : 'Attend le Mac') : null,
    vid && it.dur ? h('span', { class: 'gl-n' }, `${Math.round(it.dur)} s` + (Cases.explains(c, it) ? ', ' + Cases.label(c, it).toLowerCase() : (it.shots || []).length > 1 ? `, ${it.shots.length} plans` : '')) : null,
    it.fav ? h('span', { class: 'gl-fav', html: icon('star') }) : null,
    h('span', { class: 'gl-cap' }, it.title ? h('b', null, it.title) : null, o), h('i', { class: 'gl-tick', html: icon('check') }));
  if (it.thumb) sharpen(img, it);
  // survol d'une vidéo : ses plans défilent
  const S = (it.shots || []).filter((s) => s.thumb); if (vid && S.length > 1) { let t = 0; el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse') return; let i = 0; t = setInterval(() => { img.src = S[i++ % S.length].thumb; }, 380); }); el.addEventListener('pointerleave', () => { clearInterval(t); img.src = Cover.pic(it); }); }
  dragItems(el, () => (sel && sel.on.has(it) ? [...sel.on] : [it]));
  el.addEventListener('click', (e) => { if (!sel || !sel.active) return; e.preventDefault(); sel.on.has(it) ? sel.on.delete(it) : sel.on.add(it); el.classList.toggle('on', sel.on.has(it)); sel.draw(); });
  return el;
}
/* Choisir un dossier d'inspiration (ou en créer un) */
function chooseCase(title, cur) {
  return new Promise((res) => {
    let ok = null; const go = (c) => { ok = c; m.close(); };
    const body = h('div', { class: 'cc' }, ...Cases.list('inspi').map((c) => h('button', { class: 'cc-b', style: { '--cc': colorVar(c.color) }, onclick: () => go(c) }, h('b', null, c.title), h('span', null, c === cur ? 'Case actuelle' : countLabel(c) || 'Vide'))),
      h('button', { class: 'cc-b new', html: icon('plus') + '<b>Nouvelle case</b>', onclick: async () => { const c = await Cases.ask('inspi'); if (c) go(c); } }));
    const m = modal({ title, body, onClose: () => res(ok) });
  });
}
/* Accueil : une étagère par case, les images d'abord. Clic sur une image : sa fiche ; clic sur le nom : la case. */
/* Le résultat d'un mouvement de caméra : une image de la partie « résultat », sans les bandes */
const resultPic = (it) => framePic(it, 'res');
function framePic(it, key) {
  const R = it.move && it.move[key], S = R ? (it.shots || []).filter((s) => s.thumb && (s.t + s.end) / 2 >= R.t && (s.t + s.end) / 2 < R.end) : []; if (!S.length) return null;
  const [x, y, w, k] = R.r, p = (a, b) => (b > 0.995 ? 0 : a / (1 - b) * 100);
  return { ar: arOf(it) * w / k, css: { backgroundImage: `url(${S[S.length >> 1].thumb})`, backgroundSize: `${100 / w}% ${100 / k}%`, backgroundPosition: `${p(x, w)}% ${p(y, k)}%` } };
}
/* Un post : sa première image en grand, les deux suivantes à côté */
function albumPic(its) {
  const L = its.filter((x) => x.thumb), more = its.length - Math.min(3, L.length);
  return h('div', { class: 'al-p n' + Math.min(3, L.length) }, ...L.slice(0, 3).map((x) => { const i = h('img', { src: Cover.pic(x), alt: '' }); sharpen(i, x); return i; }), more > 0 ? h('span', { class: 'al-n' }, '+' + more) : null);
}
/* Vignette d'un post ou d'une image seule, à côté des dossiers */
function tile(c, e, sel) {
  const { it, al } = e, its = al ? al.its : [it], vid = !al && Cases.isVideo(it), o = Cases.origin(it), wait = its.some((x) => x.job === 'err') ? 'À revoir' : its.some((x) => x.job === 'todo') ? (Bridge.native ? 'En cours…' : 'Attend le Mac') : '';
  const name = al ? Cases.albumName(al) : Cases.name(it), el = h('a', { class: 'fo-c po-c' + (its.every((x) => sel.on.has(x)) ? ' on' : ''), href: Cases.href(c, al || it), 'aria-label': name }, h('div', { class: 'al-w' }, albumPic(its), vid && it.dur ? h('span', { class: 'gl-n' }, Math.round(it.dur) + ' s') : null, wait ? h('span', { class: 'gl-wait' }, wait) : null, its.some((x) => x.fav) ? h('span', { class: 'gl-fav', html: icon('star') }) : null, h('i', { class: 'gl-tick', html: icon('check') })),
    h('b', null, name), h('span', { class: 'n' }, (al ? countLabel({ inspirations: its }) : vid ? 'Vidéo' : 'Photo') + (o && name !== o.name ? ', ' + o.name : '')));
  dragItems(el, () => (its.some((x) => sel.on.has(x)) ? [...sel.on] : al ? al.all : its));
  el.addEventListener('click', (ev) => { if (!sel.active) return; ev.preventDefault(); const on = its.every((x) => sel.on.has(x)); its.forEach((x) => (on ? sel.on.delete(x) : sel.on.add(x))); el.classList.toggle('on', !on); sel.draw(); });
  // déposer un post sur un autre : un dossier les réunit
  el.addEventListener('dragover', (ev) => { if (!CaseState.drag || CaseState.drag.some((x) => its.includes(x))) return; ev.preventDefault(); ev.stopPropagation(); el.classList.add('over'); }); el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', async (ev) => { if (!el.classList.contains('over')) return; ev.preventDefault(); ev.stopPropagation(); el.classList.remove('over'); const l = CaseState.drag; CaseState.drag = null; document.body.classList.remove('moving'); const g = await Cases.askGroup(c); if (g) putItems([...its, ...l], c, g); });
  return el;
}
function shelf(kind, c) {
  const E = Cases.entries(c, c.inspirations.filter((x) => x.thumb && !hidden(c, x))), its = E.map((x) => x.it), cells = [], wait = c.inspirations.filter((x) => x.job === 'todo').length, more = its.length > 14;
  if (Montage.has(c)) cells.push(h('a', { class: 'sh-c mon', href: Cases.href(c), style: { '--ar': String(Montage.ratio(c)) }, 'aria-label': 'Montage de ' + c.title }, Montage.loop(c)));
  for (const { it, al } of E.slice(0, 14)) {
    if (al) { cells.push(h('a', { class: 'sh-c alb', href: Cases.href(c, al), 'aria-label': 'Post de ' + Cases.albumName(al) + ', ' + al.its.length + ' images' }, albumPic(al.its), h('span', { class: 'sh-n' }, Cases.albumName(al)))); continue; }
    const vid = Cases.isVideo(it), im = h('img', { src: Cover.pic(it), alt: '', loading: 'lazy' }); sharpen(im, it);
    cells.push(h('a', { class: 'sh-c', href: Cases.href(c, it), style: { '--ar': String(Cover.ar(it)) }, 'aria-label': Cases.name(it) }, im, vid && it.dur ? h('span', { class: 'gl-n' }, Math.round(it.dur) + ' s') : null, it.title ? h('span', { class: 'sh-n' }, it.title) : null));
    // peu d'images : les plans de la vidéo complètent l'étagère
    if (its.length < 4 && vid && Cases.type(c, it) === 'brand') for (const s of (it.shots || []).filter((x) => x.thumb && !x.off).slice(1, 9)) cells.push(h('a', { class: 'sh-c', href: Cases.href(c, it), tabindex: '-1', 'aria-hidden': 'true', style: { '--ar': String(arOf(it)) } }, h('img', { src: s.thumb, alt: '', loading: 'lazy' })));
    const res = its.length < 6 && kind === 'savoir' && Cases.type(c, it) === 'move' && resultPic(it);
    if (res) cells.push(h('a', { class: 'sh-c res', href: Cases.href(c, it), tabindex: '-1', 'aria-hidden': 'true', style: { '--ar': String(res.ar), ...res.css } }));
    if (its.length < 6 && kind === 'savoir' && it.setup && Cases.type(c, it) !== 'move') cells.push(h('a', { class: 'sh-c plan', href: Cases.href(c, it), tabindex: '-1', 'aria-hidden': 'true', style: { '--ar': '1' }, html: Setup.mini(it) }));
  }
  if (more) cells.push(h('a', { class: 'sh-c all', href: Cases.href(c), style: { '--ar': '.7' } }, 'Tout voir'));
  return h('section', { class: 'sh', style: { '--cc': colorVar(c.color) } },
    h('a', { class: 'sh-h', href: Cases.href(c) }, h('i'), h('h2', null, c.title), h('span', null, countLabel(c) + (wait ? `, ${wait} en attente` : ''))), h('div', { class: 'sh-r' }, ...cells));
}
function casesIndex(view, kind) {
  const K = CASE_KINDS[kind], list = Cases.list(kind), full = list.filter((c) => c.inspirations.some((x) => x.thumb)), bare = list.filter((c) => !full.includes(c));
  const mk = async () => { const c = await Cases.ask(kind); if (c) App.go(Cases.href(c)); };
  const page = h('div', { class: 'page sh-page' },
    h('div', { class: 'kc-head' }, h('h1', null, K.label), h('div', { class: 'kc-acts' }, h('button', { class: 'btn ghost', onclick: mk }, 'Nouvelle case'), h('button', { class: 'btn primary', html: icon('plus') + 'Ajouter', onclick: () => addSheet('', kind) }))));
  page.append(...full.map((c) => shelf(kind, c)));
  if (bare.length) page.append(h('div', { class: 'sh-bare' }, h('span', null, full.length ? 'Encore vides' : 'Tes cases'), ...bare.map((c) => h('a', { href: Cases.href(c), style: { '--cc': colorVar(c.color) } }, h('i'), c.title))));
  const off = Montage.watch(page); view.append(page); return dropZone(page, Cases.inbox(), off);
}

/* Une case */
function caseView(view, kind, c, g, al) {
  if (al) return albumView(view, kind, c, al);
  const S = CaseState, n = c.inspirations.length, page = h('div', { class: 'page kz-page', style: { '--cc': colorVar(c.color) } }), V = c.inspirations.filter((x) => Cases.isVideo(x) && x.path); Cases.into = g ? { c, g: g.id } : null;
  const search = () => refSearch({ title: c.title, inspirations: [], shots: [] }, { title: 'Images pour « ' + c.title + ' »', context: c.title, folder: Cases.disk(c, 'Photos'), multi: true, onPick: (path, r) => { Cases.addItem(c, { kind: 'image', path, title: (r && r.title) || '', job: 'todo' }); App.rerender(); } });
  const here = { c, g: g ? g.id : '' }, link = () => addSheet('', kind, here);
  const add = h('button', { class: 'btn primary', html: icon('plus') + 'Ajouter', onclick: (e) => popMenu(e.currentTarget, [{ label: 'Coller un lien', icon: 'link', run: () => setTimeout(link, 30) }, { label: 'Photos et vidéos', icon: 'image', run: async () => { const l = await Cases.pick(Cases.inbox()); if (l && l.length) placeSheet(l, here); } }, ...(kind === 'inspi' ? [{ label: 'Chercher des images', icon: 'search', run: () => setTimeout(search, 30) }] : [])]) });
  const more = h('button', { class: 'btn icon ghost', title: 'Options de la case', html: icon('more'), onclick: (e) => popMenu(e.currentTarget, [
    ...(n ? [{ label: 'Mettre dans un projet…', icon: 'clap', run: () => setTimeout(() => Savoir.send({ c: c.id }), 30) }] : []),
    ...(kind === 'inspi' && n ? [{ label: 'Transformer en projet', icon: 'clap', run: () => Cases.toProject(c, c.inspirations) }, '-'] : []),
    { label: 'Renommer', icon: 'edit', run: async () => { const v = await formModal({ title: 'Renommer la case', fields: [{ key: 'title', label: 'Nom', full: true, required: true }], values: { title: c.title } }); if (v) { c.title = v.title.trim(); save(); App.rerender(); } } },
    { label: 'Changer de couleur', icon: 'palette', run: () => { c.color = COLORS[(COLORS.indexOf(c.color) + 1) % COLORS.length]; save(); App.rerender(); } },
    '-', { label: 'Supprimer la case', icon: 'trash', danger: true, run: async () => { if (await confirmBox('Supprimer « ' + c.title + ' » ?', `${n} élément(s) et leurs notes seront effacés de Plateau. Les fichiers restent sur ton disque.`)) { DB.cases.splice(DB.cases.indexOf(c), 1); save(); App.go(CASE_KINDS[kind].href); } } }]) });
  const gmore = g && h('button', { class: 'btn icon ghost', title: 'Options du dossier', html: icon('more'), onclick: (e) => popMenu(e.currentTarget, [
    { label: 'Mettre dans un projet…', icon: 'clap', run: () => setTimeout(() => Savoir.send({ c: c.id, g: g.id }), 30) },
    { label: 'Renommer', icon: 'edit', run: async () => { const v = await formModal({ title: 'Renommer le dossier', fields: [{ key: 'name', label: 'Nom', full: true, required: true }], values: { name: g.name } }); if (v) { g.name = v.name.trim(); save(); App.rerender(); } } },
    '-', { label: 'Défaire le dossier', icon: 'trash', danger: true, run: async () => { if (!(await confirmBox('Défaire « ' + g.name + ' » ?', 'Ses images restent dans la case, sans dossier.', 'Défaire'))) return; Cases.inGroup(c, g.id).forEach((x) => { delete x.g; }); c.groups.splice(c.groups.indexOf(g), 1); save(); App.go(Cases.href(c)); } }]) });
  const others = Cases.list(kind), swap = g ? h('h1', null, g.name) : h('button', { class: 'kc-swap', title: 'Changer de case', onclick: (e) => popMenu(e.currentTarget, others.map((x) => ({ label: x.title, icon: x === c ? 'check' : 'folder', run: () => App.go(Cases.href(x)) }))) }, h('i'), h('h1', null, c.title), others.length > 1 ? h('span', { html: icon('down') }) : null);
  const cut = kind === 'inspi' && V.length && !g ? h('button', { class: 'btn', html: icon('scissors') + (Montage.has(c) ? 'Modifier le montage' : 'Faire un montage'), onclick: () => Montage.open(c) }) : null;
  page.append(h('a', { class: 'kc-back', href: g ? Cases.href(c) : CASE_KINDS[kind].href, html: icon('left') + esc(g ? c.title : CASE_KINDS[kind].label) }), h('div', { class: 'kc-head' }, swap, h('div', { class: 'kc-acts' }, cut, add, gmore || more)));
  if (Montage.has(c) && !g) page.append(h('div', { class: 'mo-hero' }, h('button', { class: 'mo-film', style: { '--ar': String(Montage.ratio(c)) }, title: 'Modifier le montage', onclick: () => Montage.open(c) }, Montage.loop(c)), h('div', { class: 'mo-info' }, h('h2', null, 'Montage'), h('p', null, `${c.montage.clips.length} extraits, ${Cuts.s1(Montage.dur(c))}`), h('div', { class: 'mo-strip' }, ...c.montage.clips.map((k) => h('span', { style: { flexGrow: String(k.end - k.t), backgroundImage: `url(${Montage.thumb(c, k)})`, ...((r) => r[3] < 0.95 ? { backgroundSize: `auto ${100 / r[3]}%`, backgroundPosition: `50% ${r[1] / (1 - r[3]) * 100}%` } : {})(Montage.rect(c, k)) } }))), c.montage.file && Bridge.native ? h('button', { class: 'btn sm', html: icon('folder') + 'Montrer la vidéo', onclick: () => Bridge.call('reveal', { path: c.montage.file }).catch((x) => toast('Introuvable', x.message, 'err')) }) : null)));

  const offM = Montage.watch(page);
  if (!n && kind === 'savoir') page.append(Tech.family(c));
  if (!n) page.append(h('div', { class: 'kc-empty' }, h('b', null, 'Colle un lien Instagram'), h('p', null, !Bridge.native ? 'Ton Mac récupère la vidéo et ses photos à la prochaine synchro.' : kind === 'inspi' ? 'Fais ⌘V n’importe où sur cette page, ou glisse tes photos et tes vidéos.' : 'Fais ⌘V n’importe où sur cette page. La vidéo est écoutée, résumée, et son plan au sol est dessiné.'), h('button', { class: 'btn primary', html: icon('link') + 'Coller un lien', onclick: link })));
  else if (kind === 'savoir') {
    const tests = c.inspirations.flatMap((it) => (it.tests || []).map((t) => ({ it, t }))), left = tests.filter((x) => !x.t.done).length;
    page.append(h('div', { class: 'in-bar' }, h('div', { class: 'in-tabs' }, ...[['videos', 'Techniques', n], ['tests', 'À tester', left], ['fiche', 'Fiche mémo', 0]].map(([k, l, x]) => h('button', { class: S.tab === k ? 'on' : '', 'aria-pressed': String(S.tab === k), onclick: () => { S.tab = k; App.rerender(); } }, l, x ? h('span', null, String(x)) : null)))));
    page.append(S.tab === 'tests' ? caseTests(c, tests) : S.tab === 'fiche' ? caseMemo(c) : g ? Tech.grid(c, Cases.inGroup(c, g.id)) : Tech.family(c));
  } else page.append(...inspiSections(c, g));
  view.append(page);
  return dropZone(page, c, () => { offM && offM(); page.querySelectorAll('.gl').forEach((g) => g._off()); });
}
/* Un post ouvert : toutes ses images, et de quoi le ranger */
function albumView(view, kind, c, al) {
  const o = Cases.origin(al.its[0]), page = h('div', { class: 'page kz-page', style: { '--cc': colorVar(c.color) } }), back = () => App.go(Cases.href(c, al.g)); Cases.into = null;
  const more = h('button', { class: 'btn icon ghost', title: 'Options du post', html: icon('more'), onclick: (e) => popMenu(e.currentTarget, [
    { label: 'Mettre dans un projet…', icon: 'clap', run: () => setTimeout(() => Savoir.send({ c: c.id, it: al.id }), 30) },
    { label: 'Renommer', icon: 'edit', run: async () => { const v = await formModal({ title: 'Renommer le post', fields: [{ key: 'name', label: 'Nom', full: true, required: true }], values: { name: Cases.albumName(al) } }); if (v) { al.its.forEach((x) => { x.album = v.name.trim(); }); save(); App.rerender(); } } },
    ...(kind === 'inspi' ? [{ label: 'Créer un projet', icon: 'clap', run: () => Cases.toProject(c, al.its) }] : []),
    { label: 'Séparer les images', icon: 'grid', run: () => { al.its.forEach((x) => { x.solo = 1; }); save(); back(); toast('Images séparées', 'Chacune est maintenant seule dans la case.', '', { label: 'Annuler', run: () => { al.its.forEach((x) => { delete x.solo; }); save(); App.rerender(); } }); } },
    '-', { label: 'Retirer le post', icon: 'trash', danger: true, run: async () => { if (!(await confirmBox('Retirer ce post ?', `${countLabel({ inspirations: al.its })} et leurs notes seront effacées de Plateau. Les fichiers restent sur ton disque.`, 'Retirer'))) return; c.inspirations = c.inspirations.filter((x) => !al.its.includes(x)); save(); back(); } }]) });
  page.append(h('a', { class: 'kc-back', href: Cases.href(c, al.g), html: icon('left') + esc(al.g ? al.g.name : c.title) }),
    h('div', { class: 'kc-head' }, h('h1', null, Cases.albumName(al)), h('div', { class: 'kc-acts' }, al.reel ? h('a', { class: 'btn', href: Cases.href(c, al.reel), html: icon('play') + 'Fiche de la vidéo' }) : null, o && o.post ? h('button', { class: 'btn', html: icon('external') + 'Voir le post', onclick: () => Bridge.call('openURL', { url: o.post }) }) : null, h('button', { class: 'btn primary', html: icon('folder') + 'Ranger ailleurs', onclick: () => placeSheet(al.all, null, (x, g) => App.go(Cases.href(x, g))) }), more)));
  if (al.reel && al.reel.brief && al.reel.brief.lead) page.append(h('p', { class: 'bf-lead al' }, al.reel.brief.lead));
  page.append(...inspiSections(c, null, al)); view.append(page);
  return dropZone(page, c, () => page.querySelectorAll('.gl').forEach((g) => g._off()));
}
/* Glisser des fichiers ou un lien, ou coller une capture d'écran */
function dropZone(page, c, off) {
  const over = (e) => { if (dragging()) return; if ([...(e.dataTransfer.types || [])].some((t) => /Files|uri-list|plain/.test(t))) { e.preventDefault(); page.classList.add('drop'); } };
  const drop = async (e) => { e.preventDefault(); page.classList.remove('drop'); if (dragging()) return; const f = [...e.dataTransfer.files]; if (c.kind === 'inbox') { importThing(f.length ? { files: f } : { url: e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain') }); return; } if (f.length) await Cases.addFiles(c, f); else Cases.addURL(c, e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain')); App.rerender(); };
  const paste = async (e) => { if (!page.isConnected || $('#overlay-root').children.length || document.querySelector('.ed')) return; const f = [...(e.clipboardData ? e.clipboardData.files : [])]; const here = c.kind === 'inbox' ? null : { c, g: Cases.into && Cases.into.c === c ? Cases.into.g : '' }; if (f.length) { e.preventDefault(); importThing({ files: f, here }); return; } if (e.target.closest && e.target.closest('input, textarea')) return; const t = e.clipboardData.getData('text/plain'); if (/https?:\/\//.test(t)) importThing({ url: t, here }); };
  page.addEventListener('dragover', over); page.addEventListener('dragleave', (e) => { if (!page.contains(e.relatedTarget)) page.classList.remove('drop'); }); page.addEventListener('drop', drop); document.addEventListener('paste', paste);
  return () => { document.removeEventListener('paste', paste); off && off(); };
}

/* Ordre mélangé, stable tant qu'on ne remélange pas */
function shuffled(list, seed) { const k = (id) => { let x = seed | 0; for (const ch of id) x = Math.imul(x ^ ch.charCodeAt(0), 16777619); x ^= x >>> 13; x = Math.imul(x, 1540483477); return (x ^ x >>> 15) >>> 0; }; return [...list].sort((a, b) => k(a.id) - k(b.id)); }
/* Une vidéo faite de photos s'efface derrière les photos qu'on en a sorties */
const hidden = (c, it) => Cases.type(c, it) === 'photos' && c.inspirations.some((x) => x.src === it.id);

/* Une case d'inspiration : tout mélangé, ou rangé en dossiers. g : dossier ouvert */
function inspiSections(c, g, al) {
  const S = CaseState, sel = { active: false, on: new Set(), draw: null }, src = al ? al.its : g ? Cases.inGroup(c, g.id) : c.inspirations, V = src.filter(Cases.isVideo), F = src.filter((x) => !Cases.isVideo(x)), mode = al ? 'post' : g ? 'open' : c.view === 'mix' ? 'mix' : 'folders';
  const key = c.id + (al ? al.id : g ? g.id : ''); if (S.cid !== key) { S.cid = key; S.type = ''; S.hue = ''; } if ((S.type === 'video' && !V.length) || (S.type === 'image' && !F.length)) S.type = '';
  const keep = (l) => l.filter((x) => (S.type !== 'fav' || x.fav) && (!S.hue || (x.colors || []).some((k) => hueOf(k) === S.hue))), hues = new Set(src.flatMap((it) => (it.colors || []).map(hueOf)));
  const view = g || al ? null : h('div', { class: 'fo-sw', role: 'group', 'aria-label': 'Affichage' }, ...[['folders', 'Par post', 'folder'], ['mix', 'Mélangé', 'shuffle']].map(([k, l, ic]) => h('button', { class: mode === k ? 'on' : '', 'aria-pressed': String(mode === k), html: icon(ic) + l, onclick: () => { c.view = k; save(); App.rerender(); } })));
  const pick = h('button', { class: 'btn sm ghost', html: icon('check') + 'Sélectionner', onclick: () => { sel.active = !sel.active; if (!sel.active) sel.on.clear(); wrap.classList.toggle('picking', sel.active); wrap.querySelectorAll('.gl-c.on, .po-c.on').forEach((x) => x.classList.remove('on')); sel.draw(); } });
  const tabs = h('div', { class: 'in-bar' }, view, V.length && F.length ? h('div', { class: 'in-tabs' }, ...[['', 'Tout', 0], ['video', 'Vidéos', V.length], ['image', 'Photos', F.length], ['fav', 'Favoris', src.filter((x) => x.fav).length]].filter(([k, , n]) => !k || n).map(([k, l, n]) => h('button', { class: S.type === k ? 'on' : '', 'aria-pressed': String(S.type === k), onclick: () => { S.type = k; App.rerender(); } }, l, n ? h('span', null, String(n)) : null))) : null,
    h('span', { class: 'kz-gap' }),
    src.length > 5 ? h('span', { class: 'kz-hues' }, ...HUES.filter(([n]) => hues.has(n)).map(([n, col]) => h('button', { class: S.hue === n ? 'on' : '', title: 'Couleur : ' + n, 'aria-label': 'Filtrer par couleur ' + n, 'aria-pressed': String(S.hue === n), style: { background: col }, onclick: () => { S.hue = S.hue === n ? '' : n; App.rerender(); } }))) : null,
    mode === 'mix' && src.length > 2 ? h('button', { class: 'btn sm ghost', html: icon('shuffle') + 'Remélanger', onclick: () => { c.seed = Date.now() % 1e9; save(); App.rerender(); } }) : null, src.length ? pick : null);
  const wrap = h('div', { class: 'in-wrap' }), v = S.type === 'image' ? [] : keep(V).filter((x) => S.type === 'video' || !hidden(c, x)), f = S.type === 'video' ? [] : keep(F);
  const nocap = (it) => { const x = glCard(c, it, sel); x.classList.add('nocap'); return x; };
  const head = (it, extra, reel) => { const o = Cases.origin(it), go = (url) => () => Bridge.call('openURL', { url }); return h('div', { class: 'po-h' }, it.title ? h('b', null, it.title) : null, o ? h('button', { class: it.title ? 'sub' : '', title: o.page ? 'Ouvrir la page Instagram' : 'Ouvrir la source', onclick: go(o.page || o.post) }, o.name) : null, h('span', null, extra), reel ? h('a', { class: 'lk', href: Cases.href(c, reel), html: icon('play') + 'Fiche de la vidéo' }) : null, o && o.post ? h('button', { class: 'lk', html: 'Voir le post' + icon('external'), onclick: go(o.post) }) : null); };
  // une source = un bloc : le nom de la page et le lien du post une seule fois, puis ses images
  const blocks = (v, f) => {
    if (v.length) wrap.append(h('div', { class: 'vd-grid' + (v.length === 1 ? ' one' : '') }, ...v.map((it) => {
      const sh = Cases.type(c, it) === 'brand' ? (it.shots || []).filter((s) => s.thumb && !s.off) : [], card = nocap(it); card.style.cssText = `--ar:${Cover.ar(it)}`;
      return h('article', { class: 'po vd' }, head(it, (it.dur ? Math.round(it.dur) + ' s' : '') + (sh.length > 1 ? `, ${sh.length} plans` : '')), h('div', { class: 'vd-b' }, card,
        sh.length > 1 ? h('div', { class: 'vd-s' }, ...sh.map((s, i) => h('a', { href: Cases.href(c, it), style: { '--ar': String(arOf(it)) }, 'aria-label': 'Plan ' + (i + 1), onclick: () => { CaseState.seek = s.t; } }, h('img', { src: s.thumb, alt: '', loading: 'lazy' }), h('span', null, Cuts.s1(s.end - s.t))))) : it.sum && it.sum.resume ? h('p', { class: 'vd-p' }, it.sum.resume) : null)); })));
    const G = new Map(), solo = []; for (const it of f) { const k = it.of > 1 && it.post; if (k) (G.get(k) || G.set(k, []).get(k)).push(it); else solo.push(it); }
    for (const [k, l] of G) if (l.length === 1) { solo.push(l[0]); G.delete(k); }
    for (const l of G.values()) wrap.append(h('article', { class: 'po' }, head(l[0], `${l.length} photos`, l[0].src ? c.inspirations.find((x) => x.id === l[0].src) : null), gallery(l, l.length < 4 ? 420 : 330, nocap)));
    if (solo.length) wrap.append(h('article', { class: 'po' }, G.size ? h('div', { class: 'po-h' }, h('b', null, 'Autres photos')) : null, gallery(solo, solo.length < 4 ? 400 : 320, (it) => glCard(c, it, sel))));
  };
  if (mode === 'post') { if (v.length + f.length) wrap.append(gallery([...src].filter((x) => v.includes(x) || f.includes(x)), src.length < 4 ? 420 : 330, nocap)); }
  else if (mode === 'mix') { const l = shuffled([...v, ...f], c.seed || 7); if (l.length) wrap.append(gallery(l, l.length < 5 ? 400 : 300, (it) => glCard(c, it, sel))); }
  else if (mode === 'open') blocks(v, f);
  else {
    const gs = Cases.groups(c), free = keep(Cases.loose(c)).filter((x) => (!S.type || S.type === 'fav' || Cases.isVideo(x) === (S.type === 'video')) && (S.type === 'video' || !hidden(c, x)));
    const pages = new Set(Cases.loose(c).map((x) => x.author).filter(Boolean)), E = Cases.entries(c, free);
    wrap.append(h('div', { class: 'fo-grid' }, ...gs.map((g) => folderCard(c, g)), ...E.map((e) => tile(c, e, sel)), h('button', { class: 'fo-new', onclick: async () => { const n = await Cases.askGroup(c); if (n) App.rerender(); }, html: icon('plus') + '<b>Nouveau dossier</b>' }),
      pages.size > 1 ? h('button', { class: 'fo-new', onclick: () => { const n = Cases.byPage(c); toast(n > 1 ? `${n} éléments rangés` : 'Rangé', 'Un dossier par page Instagram'); App.rerender(); }, html: icon('sync') + `<b>Ranger par page</b><span>${pages.size > 1 ? pages.size + ' pages' : '@' + esc(String([...pages][0]).replace(/^@/, ''))}</span>` }) : null));
  }
  if (!wrap.children.length) wrap.append(g && !src.length ? h('div', { class: 'kc-empty' }, h('b', null, 'Dossier vide'), h('p', null, (Bridge.native ? 'Colle un lien ou glisse des photos ici : elles' : 'Touche Ajouter : les images') + ' iront directement dans « ' + g.name + ' ».')) : h('div', { class: 'kz-empty' }, h('b', null, 'Rien avec ce filtre'), h('button', { class: 'btn sm', onclick: () => { S.type = S.hue = ''; App.rerender(); } }, 'Tout afficher')));
  const bar = h('div', { class: 'in-act', hidden: true }); wrap.append(bar);
  sel.draw = () => {
    const l = [...sel.on]; bar.hidden = !sel.active; bar.innerHTML = '';
    bar.append(h('b', null, l.length ? `${l.length} sélectionnée${l.length > 1 ? 's' : ''}` : 'Touche les images à choisir'),
      h('button', { class: 'btn sm primary', disabled: !l.length, html: icon('folder') + 'Mettre dans un dossier', onclick: (e) => popMenu(e.currentTarget, [...Cases.groups(c).filter((x) => x !== g).map((x) => ({ label: x.name, icon: 'folder', run: () => putIn(c, l, x) })), ...(g ? [{ label: 'Sortir du dossier', icon: 'x', run: () => putIn(c, l, null) }] : []), { label: 'Nouveau dossier…', icon: 'plus', run: () => setTimeout(async () => { const n = await Cases.askGroup(c); if (n) putIn(c, l, n); }, 30) }]) }),
      h('button', { class: 'btn sm', disabled: !l.length, html: icon('right') + 'Ranger ailleurs', onclick: () => placeSheet(l) }),
      h('button', { class: 'btn sm', disabled: !l.length, html: icon('clap') + 'Créer un projet', onclick: () => Cases.toProject(c, l) }),
      h('button', { class: 'btn sm ghost danger', disabled: !l.length, html: icon('trash') + 'Retirer', onclick: async () => { if (!(await confirmBox('Retirer de la case ?', `${l.length} élément(s) et leurs notes seront effacés de Plateau. Les fichiers restent sur ton disque.`, 'Retirer'))) return; c.inspirations = c.inspirations.filter((x) => !sel.on.has(x)); save(); App.rerender(); } }));
  };
  return [tabs, wrap];
}
function putIn(c, list, g) { list.forEach((it) => { if (g) it.g = g.id; else delete it.g; }); save(); toast(g ? 'Rangé' : 'Sorti du dossier', g ? 'Dans « ' + g.name + ' »' : ''); App.rerender(); }
/* Un dossier : quatre images, son nom ; on dépose des images dessus */
function folderCard(c, g) {
  const its = Cases.inGroup(c, g.id), im = its.filter((x) => x.thumb).slice(0, 4), el = h('a', { class: 'fo-c n' + im.length, href: Cases.href(c, g) }, h('div', { class: 'fo-p' }, ...im.map((x) => { const i = h('img', { src: Cover.pic(x), alt: '', loading: 'lazy' }); sharpen(i, x); return i; }), im.length ? null : h('span', { html: icon('folder') })), h('b', { html: icon('folder') + esc(g.name) }), h('span', { class: 'n' }, countLabel({ inspirations: its }) || 'Vide'));
  el.addEventListener('dragover', (e) => { if (!CaseState.drag) return; e.preventDefault(); e.stopPropagation(); el.classList.add('over'); }); el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', (e) => { if (!CaseState.drag) return; e.preventDefault(); e.stopPropagation(); const l = CaseState.drag; CaseState.drag = null; document.body.classList.remove('moving'); putItems(l, c, g); });
  return el;
}

/* Exercices à cocher en tournage */
function caseTests(c, tests) {
  const box = h('div', { class: 'kz-tests' });
  if (!tests.length) box.append(h('div', { class: 'kz-empty' }, h('b', null, 'Aucun exercice pour l’instant'), h('p', null, 'Ils arrivent avec le résumé de chaque vidéo. Tu peux aussi en ajouter depuis une vidéo.')));
  for (const { it, t } of [...tests].sort((a, b) => a.t.done - b.t.done)) {
    const cb = h('input', { type: 'checkbox' }); cb.checked = t.done; cb.addEventListener('change', () => { t.done = cb.checked; save(); row.classList.toggle('done', t.done); });
    const row = h('label', { class: 'kz-test' + (t.done ? ' done' : '') }, cb, h('span', null, t.t), h('a', { href: Cases.href(c, it), title: Cases.name(it) }, it.thumb ? h('img', { src: it.thumb, alt: '' }) : 'Voir')); box.append(row);
  }
  return box;
}

/* Fiche mémo : tout ce qu'il faut retenir de la case, modifiable, imprimable */
function caseMemo(c) {
  const pts = c.inspirations.flatMap((it) => ((it.sum && it.sum.retenir) || []));
  const area = h('textarea', { class: 'input kz-memo', rows: 16, placeholder: 'L’essentiel de cette case, avec tes mots.' }); area.value = c.memo || '';
  area.addEventListener('input', () => { c.memo = area.value; save(); });
  const mk = h('button', { class: 'btn', html: icon('bulb') + 'Rassembler les points à retenir', disabled: !pts.length, onclick: async () => {
    if (c.memo && !(await confirmBox('Remplacer la fiche ?', 'Le texte actuel sera remplacé par une nouvelle synthèse.', 'Remplacer', false))) return;
    mk.disabled = true; let txt = '';
    try { txt = (await Bridge.call('aiAsk', { system: 'Tu écris des fiches mémo en français, claires et courtes, pour un étudiant en audiovisuel. Tu n’inventes rien.', prompt: `Regroupe ces points en une fiche sur « ${c.title} », sans répétition. Titres courts commençant par ## puis des puces.\n\n${pts.map((x) => '- ' + x).join('\n').slice(0, 6500)}` })).text || ''; } catch { /* sans IA : la liste brute */ }
    c.memo = txt.trim() || c.inspirations.filter((it) => it.sum && it.sum.retenir.length).map((it) => `## ${Cases.name(it)}\n${it.sum.retenir.map((x) => '- ' + x).join('\n')}`).join('\n\n');
    save(); App.rerender();
  } });
  const pdf = h('button', { class: 'btn primary', html: icon('printer') + 'Exporter en PDF', onclick: async () => {
    if (!(c.memo || '').trim()) { toast('La fiche est vide', '', 'err'); return; }
    const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><style>@page{size:A4;margin:18mm}body{font:12pt/1.5 -apple-system,Helvetica,sans-serif;color:#111}h1{font-size:30pt;font-weight:900;letter-spacing:-.03em;line-height:1;margin:0 0 8mm}h2,h3{font-size:14pt;margin:7mm 0 2mm}ul{padding-left:5mm;margin:0}li{margin:1.2mm 0}</style><h1>${esc(c.title)}</h1>${md(c.memo)}</html>`;
    try { const r = await Bridge.call('exportPDF', { html, title: c.title, filename: slugify(c.title) + '-memo.pdf', folder: 'Connaissances' }); if (r && r.path) { toast('Fiche exportée', r.path); Bridge.call('reveal', { path: r.path }); } } catch (e) { toast('Export impossible', e.message, 'err'); }
  } });
  return h('div', { class: 'kz-memo-w' }, h('div', { class: 'row wrap', style: { gap: '8px', marginBottom: '12px' } }, mk, pdf), area);
}

/* ---- Page d'un élément ---- */
function itemView(view, kind, c, it) {
  const vid = Cases.isVideo(it), T = Cases.type(c, it), grp = Cases.group(c, it.g), page = h('div', { class: 'page kz-page', style: { '--cc': colorVar(c.color) } });
  const title = h('input', { class: 'kz-title', value: it.title || '', placeholder: Cases.name(it), 'aria-label': 'Titre' });
  title.addEventListener('input', () => { it.title = title.value; save(); });
  const fav = h('button', { class: 'btn icon ghost kz-fav' + (it.fav ? ' on' : ''), title: 'Favori', 'aria-pressed': String(!!it.fav), html: icon('star'), onclick: () => { it.fav = !it.fav; save(); fav.classList.toggle('on', it.fav); fav.setAttribute('aria-pressed', String(it.fav)); } });
  const alb = Cases.albumOf(c, it), sib = alb ? alb.its : c.inspirations.filter((x) => Cases.isVideo(x) === vid && (!it.g || x.g === it.g) && !Cases.albumOf(c, x)), at = sib.indexOf(it), hop = (d) => { const x = sib[at + d]; if (x) App.go(Cases.href(c, x)); };
  const opts = h('button', { class: 'btn icon ghost', title: 'Options', html: icon('more'), onclick: (e) => popMenu(e.currentTarget, [
    ...(kind === 'inspi' ? [{ label: 'Créer un projet', icon: 'clap', run: () => Cases.toProject(c, [it]) }] : []),
    ...(it.url ? [{ label: 'Ouvrir l’original', icon: 'external', run: () => Bridge.call('openURL', { url: it.url }) }] : []),
    ...(Bridge.native && it.path ? [{ label: 'Montrer le fichier', icon: 'folder', run: () => Bridge.call('reveal', { path: it.path }) }] : []),
    ...(vid && T === 'photos' ? [{ label: 'Reprendre les photos', icon: 'sync', run: () => { c.inspirations = c.inspirations.filter((x) => x.src !== it.id); it.pulled = false; it.job = 'todo'; save(); CaseWork.kick(); App.rerender(); } }] : []),
    ...(vid && it.path && Bridge.native && T !== 'photos' ? [{ label: 'Refaire l’analyse', icon: 'sync', run: () => { for (const k of ['auto', 'genre', 'topics', 'sum', 'chapters', 'gear', 'stepsV', 'soft', 'anaAt']) delete it[k]; for (const k of ['recipe', 'compare', 'setup']) if (it[k] && !it[k].mine) it[k] = null; it.job = 'todo'; save(); CaseWork.kick(); App.rerender(); } }] : []),
    ...(vid && Bridge.native ? [{ label: 'Vignette : l’image affichée', icon: 'image', run: () => Cover.choose(it, P.v ? P.v.currentTime : 0) }] : []),
    ...(brief && kind === 'inspi' ? [{ label: 'Éditeur vidéo', icon: 'scissors', run: () => setTimeout(openEd, 30) }] : []),
    { label: 'Ranger ailleurs…', icon: 'folder', run: () => setTimeout(tidy, 30) },
    ...(kind !== 'inbox' ? [{ label: 'Mettre dans un projet…', icon: 'clap', run: () => setTimeout(() => Savoir.send({ c: c.id, it: it.id }), 30) }] : []),
    '-', { label: 'Retirer de la case', icon: 'trash', danger: true, run: async () => { if (await Cases.remove(it)) App.go(Cases.href(c)); } }]) });
  const resume = vid ? Brief.of(c, it) : null, brief = resume && !CaseState.full.has(it.id) ? resume : null, seg = resume ? h('span', { class: 'seg bf-seg', role: 'group', 'aria-label': 'Affichage' }, ...[['Fiche', !!brief], ['Détails', !brief]].map(([l, on]) => h('button', { class: on ? 'on' : '', 'aria-pressed': String(on), onclick: () => { if (on) return; l === 'Fiche' ? CaseState.full.delete(it.id) : CaseState.full.add(it.id); App.rerender(); } }, l))) : null;
  const tidy = () => placeSheet(kind === 'inbox' ? Cases.mates(it) : [it], null, (x) => App.go(Cases.href(x, it))), openEd = () => (vid ? VideoEditor : PhotoEditor).open(c, it, P.v ? P.v.currentTime : 0);
  page.append(h('div', { class: 'kz-ihead' }, h('a', { class: 'kc-back', href: Cases.href(c, alb || grp), html: icon('left') + esc(alb ? Cases.albumName(alb) : grp ? grp.name : c.title) }),
    sib.length > 1 ? h('span', { class: 'kz-hop' }, h('button', { class: 'btn icon ghost', title: 'Précédente', disabled: at < 1, html: icon('left'), onclick: () => hop(-1) }), h('span', { class: 'num' }, `${at + 1} sur ${sib.length}`), h('button', { class: 'btn icon ghost', title: 'Suivante', disabled: at >= sib.length - 1, html: icon('right'), onclick: () => hop(1) })) : null,
    seg, vid && !brief ? h('button', { class: 'ty', title: 'Changer le sujet et les blocs de la fiche', html: Cases.topics(c, it).map((k, i) => icon(Kind.TYPES[k][1]) + esc(i ? Kind.TYPES[k][0] : Cases.label(c, it))).join(' ') + '<em>Adapter</em>', onclick: () => Blocks.adapt(c, it) }) : null, h('span', { class: 'kz-gap' }), ...(brief ? Brief.buttons(c, it) : []), kind === 'inbox' ? h('button', { class: 'btn primary', html: icon('folder') + 'Ranger', onclick: tidy }) : null, fav, kind === 'inspi' && !brief ? h('button', { class: 'btn primary', html: icon('edit') + 'Éditeur', onclick: openEd }) : null, opts));
  const offs = [], stage = h('div', { class: 'kz-stage', style: { '--ar': String(it.ar || (vid ? 9 / 16 : 1)) } }), side = h('div', { class: 'kz-side' });
  const P = { v: null, stopAt: 0, seek(t, end) { if (!P.v) { toast('Vidéo pas encore prête'); return; } P.stopAt = end || 0; P.v.currentTime = t + 0.02; P.v.play().catch(() => {}); if (innerWidth < 900) stage.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, onTime: [] };
  stage.append(it.thumb ? h('img', { src: it.thumb, alt: '' }) : igThumb());
  Cases.src(it).then((u) => {
    if (!stage.isConnected) return;
    if (!vid) { if (u) { stage.innerHTML = ''; stage.append(h('img', { src: u, alt: Cases.name(it), onerror: (e) => { if (it.thumb && !/^file:\/\/\/Volumes\//.test(e.target.src)) e.target.src = it.thumb; } })); } return; }
    if (u) {
      const v = h('video', { class: 'ci-play', src: u, controls: true, playsinline: true, preload: 'auto', poster: it.thumb || null });
      v.addEventListener('timeupdate', () => P.onTime.forEach((f) => f(v.currentTime)));
      v.addEventListener('pause', () => { P.stopAt = 0; });
      const watch = () => { if (!v.isConnected) return; if (P.stopAt && v.currentTime >= P.stopAt - 0.03) { P.stopAt = 0; v.pause(); } P.onTime.forEach((f) => f(v.currentTime)); requestAnimationFrame(watch); };
      stage.innerHTML = ''; stage.append(v); P.v = v; requestAnimationFrame(watch); if (CaseState.seek) { const t = CaseState.seek; CaseState.seek = 0; v.addEventListener('loadedmetadata', () => { v.currentTime = t + 0.02; }, { once: true }); } return;
    }
    const pv = it.url && parseVideoURL(it.url), em = pv && videoEmbedURL(pv, false);
    if (em) { stage.innerHTML = ''; stage.append(h('iframe', { src: em, allow: 'autoplay; fullscreen; encrypted-media', title: 'Vidéo ' + pv.provider })); }
    if (Bridge.native && it.path) stage.append(h('p', { class: 'kz-note' }, 'Fichier introuvable : branche ton disque.'));
  });

  const status = h('div', { class: 'kz-work', role: 'status', hidden: true });
  const drawStatus = () => {
    const on = CaseWork.busy === it.id; status.hidden = !(on || it.job === 'todo' || it.job === 'err'); status.innerHTML = '';
    if (on) status.append(h('i', { class: 'spin' }), h('span', null, CaseWork.step));
    else if (it.job === 'err') status.append(h('span', null, it.err || 'Import impossible'), h('button', { class: 'btn sm', onclick: () => { it.job = 'todo'; it.err = ''; CaseWork.failed.delete(it.id); save(); CaseWork.kick(); drawStatus(); } }, 'Réessayer'));
    else if (it.job === 'todo') status.append(h('span', null, Bridge.native ? it.err || 'Dans la file d’attente…' : 'Ton Mac fera le reste (téléchargement, ' + (Cases.explains(c, it) ? 'résumé' : 'découpage') + ') dès que Plateau y sera ouvert.'));
  };
  drawStatus();
  const onStep = (e) => { if (e.detail.id === it.id || !e.detail.id) drawStatus(); }, onDone = (e) => { if (e.detail.id === it.id) App.rerender(); };
  document.addEventListener('plateau:case', onStep); document.addEventListener('plateau:casedone', onDone);

  if (brief) {
    const wr = CaseState.draft && CaseState.draft.id === it.id; if (wr) page.classList.add('writing'); const F = wr ? Brief.editor(c, it, P, stage) : (kind === 'inspi' ? Brief.draw : Brief.tech)(c, it, brief, P, stage); page.append(status, F); view.append(page);
    return () => { if (F._off) F._off(); document.removeEventListener('plateau:case', onStep); document.removeEventListener('plateau:casedone', onDone); if (P.v) { P.v.pause(); P.v.removeAttribute('src'); P.v.load(); } };
  }
  let mv = null; const exp = Cases.explains(c, it), fiche = kind === 'savoir' || exp || (vid && !!it.blocks), B = fiche ? (vid || it.blocks ? Blocks.list(c, it) : ['plan', 'keep', 'tests']) : [];
  const left = h('div', { class: 'kz-left' }, stage);
  if (vid) left.append(h('div', { class: 'kz-acts' },
    h('button', { class: 'btn sm', html: icon('bookmark') + 'Garder ce moment', onclick: async (e) => {
      if (!P.v) { toast('Vidéo pas encore prête'); return; } const t = +P.v.currentTime.toFixed(2), b = e.currentTarget; b.disabled = true; P.v.pause();
      let thumb = ''; try { thumb = Bridge.native && it.path ? (await Bridge.call('videoFrames', { path: it.path, at: [t], w: 220 })).frames[0].u : await grabFrame(P.v.currentSrc, t, 360); } catch { /* sans image */ }
      it.moments = it.moments || []; it.moments.push({ id: uid('m'), t, title: '', thumb }); it.moments.sort((x, y) => x.t - y.t); save(); App.rerender(); } }),
    h('button', { class: 'btn sm', html: icon('image') + 'Garder la photo', title: 'Ajoute cette image à la case, en pleine qualité', onclick: () => keepPhoto(c, it, P.v ? P.v.currentTime : null) })));
  page.append(status, h('div', { class: 'kz-item' + (fiche ? ' fiche' : ' look' + (vid ? ' vid' : '')) + ((it.ar || (vid ? 0.56 : 1)) > 1.15 ? ' wide' : '') }, left, side));

  const org = originTag(it, true), hero = B.find((k) => ['plan', 'recipe', 'compare', 'chapters', 'gear'].includes(k)), bare = fiche && !['plan', 'recipe'].includes(hero), more = fiche && !bare ? h('div', { class: 'kz-more' }) : side;
  // les autres images du même post (ou de la case) restent à portée de main
  const mates = sib;
  if (!fiche && mates.length > 1) { const st = h('div', { class: 'kz-mates' }, ...mates.slice(0, 40).map((x) => h('a', { href: Cases.href(c, x), class: x === it ? 'on' : '', 'aria-label': Cases.name(x), 'aria-current': x === it ? 'true' : null }, x.thumb ? h('img', { src: x.thumb, alt: '', loading: 'lazy' }) : null))); left.append(st); requestAnimationFrame(() => { const o = st.querySelector('.on'); if (o) st.scrollLeft = o.offsetLeft - st.clientWidth / 2 + o.clientWidth / 2; }); }
  if (T === 'move' && it.move && B.includes('move')) { /* le nom du mouvement sert de titre */ } else if (fiche) page.insertBefore(title, status); else side.append(title);
  if (org) (fiche ? left : side).append(org);
  if (fiche) {
    const live = (f) => { let el; const re = () => { const n = f(re); el.replaceWith(n); el = n; }; return (el = f(re)); }, s = it.sum;
    const mk = {
      plan: () => Setup.section(c, it), recipe: () => live((re) => Recipes.section(it, re)), compare: () => live((re) => Blocks.compareSec(it, P, re)), chapters: () => live((re) => Blocks.chapterSec(it, P, re)), gear: () => live((re) => Blocks.gearSec(it, re)), steps: () => momentSec(it, P),
      shots: () => { const sec = h('section', { class: 'kz-sec cut' }); shotSec(sec, c, it, P); return sec; }, how: () => howSec(it), tests: () => testSec(it),
      keep: () => listSec('À retenir', (it.sum = it.sum || (vid ? null : { resume: '', retenir: [] })) ? it.sum.retenir : null, 'Ajouter un point', (v) => { it.sum = it.sum || { resume: '', retenir: [] }; it.sum.retenir = v; save(); }),
      sum: () => (!vid || (T === 'move' && s && s.empty) ? null : h('section', { class: 'kz-sec' }, h('h2', null, 'En bref'), s && !s.empty ? editText(s, 'resume', 'Résumé', () => { delete s.raw; }) : h('p', { class: 'muted' }, s && s.empty ? 'Cette vidéo ne dit rien et n’affiche presque pas de texte.' : 'Le résumé arrive quand la vidéo a été écoutée.'),
        it.deaf && T !== 'move' && !(s && s.resume && !s.raw) ? h('p', { class: 'kz-warn' }, 'Je n’ai pas pu écouter le son : autorise Plateau dans Réglages Système › Confidentialité › Reconnaissance vocale.') : null,
        Bridge.native && it.path && s ? h('button', { class: 'btn sm ghost', html: icon('sync') + 'Refaire le résumé', onclick: () => CaseWork.redo(it, async () => { if (it.deaf) it.segs = null; it.sum = null; await CaseWork.learn(it); }) }) : null))
    };
    if (B.includes('move') && it.move) { mv = Kind.moveSec(c, it); page.insertBefore(mv, page.querySelector('.kz-item')); page.querySelector('.kz-item').classList.add('mvd'); }
    if (hero) { const el = mk[hero](); if (el) side.append(el); }
    // le reste suit l'ordre choisi : les grands blocs prennent la largeur, les textes se rangent côte à côte
    for (const k of B) { if (k === hero || k === 'move') continue; const el = mk[k] && mk[k](); if (!el) continue; if (['sum', 'keep', 'tests', 'how'].includes(k) || (k === 'gear' && more !== side)) { more.append(el); if (more !== side && !more.isConnected && !page.contains(more)) page.append(more); } else page.append(el); }
    if (more !== side && !page.contains(more)) page.append(more);
  }
  if (!fiche && vid && (it.moments || []).some((m) => T !== 'photos' || m.title)) more.append(momentSec(it, P));
  const got = T === 'photos' ? c.inspirations.filter((x) => x.src === it.id) : [];
  if (got.length) { const gl = gallery(got, 330, (x) => { const e = glCard(c, x, null); e.classList.add('nocap'); return e; }); offs.push(() => gl._off()); page.append(h('section', { class: 'kz-sec cut' }, h('h2', null, `${got.length} photos sorties de la vidéo`), gl)); }
  if (vid && T === 'brand' && !fiche) { const sec = h('section', { class: 'kz-sec cut' }); page.append(sec); shotSec(sec, c, it, P); }
  if (!fiche) more.append(howSec(it));
  const note = h('textarea', { class: 'kz-notes', rows: 3, placeholder: kind === 'inspi' ? 'Pourquoi cette image te plaît, ce que tu veux reprendre…' : 'Tes notes, avec tes mots…' }); note.value = it.note || ''; note.addEventListener('input', () => { it.note = note.value; save(); });
  more.append(h('section', { class: 'kz-sec' }, h('h2', null, 'Mes notes'), note));
  if ((it.colors || []).length) more.append(h('section', { class: 'kz-sec' }, h('h2', null, 'Couleurs'), h('div', { class: 'kz-colors' }, ...it.colors.map((k) => h('button', { style: { background: k, color: lum(k) > 0.55 ? '#111' : '#fff' }, title: 'Copier ' + k, onclick: async () => { try { await navigator.clipboard.writeText(k); toast('Couleur copiée', k); } catch { toast(k); } } }, k)))));
  if (fiche && (it.segs || []).length) more.append(h('details', { class: 'kz-sec kz-tr' }, h('summary', null, 'Tout ce qui est dit'), ...it.segs.map((s) => h('button', { onclick: () => P.seek(s.t) }, h('span', { class: 'num' }, clipTC(s.t).slice(0, -3)), s.x))));
  if (it.caption) more.append(h('details', { class: 'kz-sec' }, h('summary', null, 'Légende' + (it.author ? ' de @' + it.author : '')), h('p', { class: 'kz-legend' }, it.caption)));
  view.append(page);
  const keys = (e) => { if (vid || document.querySelector('.ed') || $('#overlay-root').children.length || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; if (e.key === 'ArrowLeft') hop(-1); else if (e.key === 'ArrowRight') hop(1); };
  document.addEventListener('keydown', keys);
  return () => { mv && mv._off(); offs.forEach((x) => x()); document.removeEventListener('keydown', keys); document.removeEventListener('plateau:case', onStep); document.removeEventListener('plateau:casedone', onDone); if (P.v) { P.v.pause(); P.v.removeAttribute('src'); P.v.load(); } };
}

async function keepPhoto(c, it, t) {
  if (t == null) { toast('Vidéo pas encore prête'); return; }
  try { const path = await Cases.still(it, t, Cases.disk(c, 'Photos')); Cases.addItem(c, { kind: 'image', path, title: it.title || '', url: '', job: 'todo', ...Cases.from(it) }); toast('Photo gardée', 'Dans « ' + c.title + ' »'); }
  catch (e) { toast('Impossible', e.message, 'err'); }
}
function editText(o, k, label, on) { const a = h('textarea', { class: 'input kz-auto', rows: 3, 'aria-label': label }); a.value = o[k] || ''; const fit = () => { a.style.height = 'auto'; a.style.height = a.scrollHeight + 2 + 'px'; }; a.addEventListener('input', () => { o[k] = a.value; on && on(); save(); fit(); }); requestAnimationFrame(fit); return a; }
/* Liste de points modifiable : Entrée ajoute, vider supprime */
function listSec(title, list, ph, set) {
  const L = [...(list || [])], ul = h('ul', { class: 'kz-list' });
  const draw = (foc) => { ul.innerHTML = ''; [...L, ''].forEach((x, i) => { const inp = h('textarea', { rows: 1, placeholder: i === L.length ? ph : '', 'aria-label': title }), fit = () => { inp.style.height = 'auto'; inp.style.height = inp.scrollHeight + 1 + 'px'; }; inp.value = x; inp.addEventListener('input', fit); requestAnimationFrame(fit); inp.addEventListener('change', () => { const v = inp.value.trim(); if (v) L[i] = v; else L.splice(i, 1); set([...L]); draw(); }); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); ul.lastElementChild.querySelector('textarea').focus(); } }); ul.append(h('li', { class: i === L.length ? 'new' : '' }, inp)); }); };
  draw(); return h('section', { class: 'kz-sec' }, h('h2', null, title), ul);
}
function testSec(it) {
  const box = h('div', { class: 'kz-tests' }), T = it.tests = it.tests || [];
  const draw = () => {
    box.innerHTML = '';
    for (const t of T) { const cb = h('input', { type: 'checkbox' }); cb.checked = t.done; const row = h('div', { class: 'kz-test' + (t.done ? ' done' : '') }, cb, h('span', null, t.t), h('button', { class: 'btn icon sm ghost', title: 'Retirer', html: icon('x'), onclick: () => { T.splice(T.indexOf(t), 1); save(); draw(); } })); cb.addEventListener('change', () => { t.done = cb.checked; save(); row.classList.toggle('done', t.done); }); box.append(row); }
    const inp = h('input', { class: 'input', placeholder: 'Ajouter un exercice à tester en tournage' }); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && inp.value.trim()) { T.push({ id: uid('t'), t: inp.value.trim(), done: false }); save(); draw(); box.lastElementChild.focus(); } }); box.append(inp);
  };
  draw(); return h('section', { class: 'kz-sec' }, h('h2', null, 'À tester en tournage'), box);
}
function momentSec(it, P) {
  const g = h('div', { class: 'kz-moments' });
  if (!(it.moments || []).length) g.append(h('p', { class: 'muted' }, 'Mets la vidéo sur pause, puis touche « Garder ce moment ».'));
  for (const m of it.moments || []) { const n = h('textarea', { rows: 1, placeholder: 'Pourquoi ce moment ?', 'aria-label': 'Note du moment' }), fit = () => { n.style.height = 'auto'; n.style.height = n.scrollHeight + 'px'; }; n.value = m.title || ''; n.addEventListener('input', () => { m.title = n.value; save(); fit(); }); setTimeout(fit, 0);
    g.append(h('div', { class: 'kz-moment' }, h('button', { class: 'pic', title: 'Revoir ce moment', onclick: () => P.seek(m.t) }, m.thumb ? h('img', { src: m.thumb, alt: '' }) : null, h('span', { class: 'num' }, clipTC(m.t).slice(0, -1))), n, h('button', { class: 'btn icon sm ghost', title: 'Retirer', html: icon('x'), onclick: () => { it.moments.splice(it.moments.indexOf(m), 1); save(); App.rerender(); } }))); }
  return h('section', { class: 'kz-sec' }, h('h2', null, 'Étape par étape'), g);
}
function howSec(it) {
  const H = it.how = it.how || {}, box = h('section', { class: 'kz-sec' }), ph = { cadre: 'Serré, large, de face…', lumiere: 'Néon latéral, contre-jour…', focale: '24 mm, 85 mm…', mouvement: 'Travelling, caméra portée…', materiel: 'Stabilisateur, diffusion…' }; let open = '';
  const draw = () => {
    box.innerHTML = ''; const on = HOW_FIELDS.filter(([k]) => H[k] || k === open), off = HOW_FIELDS.filter(([k]) => !H[k] && k !== open);
    box.append(h('h2', null, 'Comment c’est fait'));
    if (on.length) box.append(h('div', { class: 'kz-how' }, ...on.map(([k, l]) => { const i = h('input', { value: H[k] || '', placeholder: ph[k], 'aria-label': l }); i.addEventListener('input', () => { H[k] = i.value; save(); }); i.addEventListener('blur', () => { if (!i.value.trim() && open === k) { open = ''; setTimeout(draw, 160); } }); if (k === open) requestAnimationFrame(() => i.focus()); return h('label', null, h('span', null, l), i); })));
    if (off.length) box.append(h('div', { class: 'ho-add' }, ...off.map(([k, l]) => h('button', { html: icon('plus') + l, onclick: () => { open = k; draw(); } }))));
  };
  draw(); return box;
}

/* ---- Découpage en plans : rythme, photos, corrections à la main ---- */
function shotSec(sec, c, it, P) {
  const S = it.shots, can = it.path && (Bridge.native || /^idb:/.test(it.path));
  sec.append(h('h2', null, 'Découpage'));
  if (!S || !S.length) {
    sec.append(h('p', { class: 'muted' }, can ? 'Trouve chaque plan de la vidéo, avec sa photo et sa durée.' : 'Le découpage se fait sur ton Mac, puis s’affiche ici.'), can ? h('button', { class: 'btn primary', html: icon('layers') + 'Découper en plans', onclick: () => CaseWork.redo(it, () => CaseWork.cuts(it)) }) : null);
    return;
  }
  const dur = it.dur || S[S.length - 1].end, st = Cuts.stats(S, dur), f = Cuts.s1;
  const changed = async (dressList) => {
    if (!it.rythmeMine) it.rythme = Cuts.explain(S, dur); it.how = it.how || {}; autoHow(it); save();
    if (dressList && can) { await Cuts.dress(it.path, dressList).catch(() => {}); save(); }
    if (sec.isConnected) { const y = $('#view').scrollTop; sec.innerHTML = ''; shotSec(sec, c, it, P); $('#view').scrollTop = y; }
  };
  sec.append(h('div', { class: 'ct-stats' }, ...[[st.n, st.n > 1 ? 'plans' : 'plan'], [f(st.avg), 'par plan en moyenne'], [f(st.min), 'le plus court'], [f(st.max), 'le plus long'], [st.label, 'rythme']].map(([a, b]) => h('div', null, h('b', null, String(a)), h('span', null, b)))));

  // Ligne de rythme : largeur = durée du plan ; barre haute = coupe rapide
  const cur = h('i', { class: 'ct-cur' }), line = h('div', { class: 'ct-line' });
  const cards = new Map(), segs = new Map();
  S.forEach((s, i) => { const L = s.end - s.t, b = h('button', { style: { flexGrow: String(Math.max(0.02, L)), backgroundImage: s.thumb ? `url(${s.thumb})` : null, '--h': clamp(0.25 + 0.75 * Math.pow(st.min / Math.max(L, st.min), 0.6), 0.25, 1).toFixed(2) }, title: `Plan ${i + 1} · ${f(L)}`, 'aria-label': `Revoir le plan ${i + 1}, ${f(L)}`, onclick: () => P.seek(s.t, s.end) }); segs.set(s.id, b); if (s.off) b.classList.add('off'); line.append(b); });
  line.append(cur); sec.append(line, h('p', { class: 'ct-leg muted' }, 'Chaque barre est un plan : plus elle est large, plus il dure ; plus elle est haute, plus la coupe est rapide. Clique pour le revoir.'));

  const txt = editText(it, 'rythme', 'Explication du montage', () => { it.rythmeMine = true; });
  sec.append(h('div', { class: 'ct-why' }, h('h3', null, 'Comment elle est rythmée'), txt, it.rythmeMine ? h('button', { class: 'btn sm ghost', html: icon('sync') + 'Revenir à l’explication automatique', onclick: () => { it.rythmeMine = false; changed(); } }) : null));

  const sens = h('input', { type: 'range', min: 0, max: 1, step: 0.1, 'aria-label': 'Finesse du découpage' }); sens.value = it.sens ?? 0.5;
  sec.append(h('div', { class: 'ct-tools' },
    h('button', { class: 'btn sm', html: icon('plus') + 'Couper à l’instant affiché', title: 'Mets la vidéo en pause sur la coupe manquante', onclick: () => {
      if (!P.v) { toast('Vidéo pas encore prête'); return; } const t = +P.v.currentTime.toFixed(2), i = S.findIndex((s) => t > s.t + 0.04 && t < s.end - 0.04); if (i < 0) { toast('Il y a déjà une coupe ici'); return; }
      const s = S[i], n = { id: uid('s'), t, end: s.end, size: '', move: s.move || '', note: '' }; s.end = t; S.splice(i + 1, 0, n); changed([s, n]); } }),
    can ? h('label', { class: 'ct-sens' }, h('span', null, 'Moins de plans'), sens, h('span', null, 'Plus de plans')) : null,
    can ? h('button', { class: 'btn sm', html: icon('sync') + 'Redécouper', onclick: () => CaseWork.redo(it, () => CaseWork.cuts(it, Number(sens.value))) }) : null));

  const chosen = new Set(), pickBar = h('div', { class: 'in-act', hidden: true });
  const drawPick = () => { const n = chosen.size; pickBar.hidden = !n; pickBar.innerHTML = ''; if (!n) return; pickBar.append(h('b', null, `${n} plan${n > 1 ? 's' : ''}`),
    h('button', { class: 'btn sm primary', html: icon('image') + (n > 1 ? 'Garder ces photos dans…' : 'Garder cette photo dans…'), onclick: async (e) => { const to = await chooseCase('Ranger dans quelle case ?', c); if (!to) return; e.target.disabled = true; let k = 0; for (const s of S.filter((x) => chosen.has(x.id)).reverse()) try { const path = await Cases.still(it, s.t + (s.end - s.t) / 2, Cases.disk(to, 'Photos')); Cases.addItem(to, { kind: 'image', path, title: s.note || '', url: '', job: 'todo', ...Cases.from(it) }); k++; } catch (x) { toast('Impossible', x.message, 'err'); } if (k) toast(`${k} photo${k > 1 ? 's' : ''} gardée${k > 1 ? 's' : ''}`, 'Dans « ' + to.title + ' »'); chosen.clear(); grid.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel')); drawPick(); } }),
    h('button', { class: 'btn sm ghost', onclick: () => { chosen.clear(); grid.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel')); drawPick(); } }, 'Annuler')); };
  const grid = h('div', { class: 'ct-grid' + ((it.ar || 0.56) > 1 ? ' wide' : '') });
  // Plateau découpe, toi tu gardes ou tu retires : un plan retiré reste récupérable
  const outs = S.filter((s) => s.off), put = (s, off) => { if (off) s.off = true; else delete s.off; save(); const y = $('#view').scrollTop; sec.innerHTML = ''; shotSec(sec, c, it, P); $('#view').scrollTop = y; };
  S.forEach((s, i) => {
    if (s.off) return;
    const sel = (k, opts, l) => { const x = h('select', { 'aria-label': l + ' du plan ' + (i + 1) }, ...opts.map((o) => h('option', { value: o }, o || l))); x.value = opts.includes(s[k]) ? s[k] : ''; x.addEventListener('change', () => { s[k] = x.value; s.mine = true; changed(); }); return x; };
    const note = h('input', { value: s.note || '', placeholder: 'Ce qu’on voit', 'aria-label': 'Note du plan ' + (i + 1) }); note.addEventListener('input', () => { s.note = note.value; s.mine = true; save(); });
    const card = h('div', { class: 'ct-shot' }, h('button', { class: 'pic', title: 'Revoir ce plan', style: { aspectRatio: String(it.ar || 9 / 16) }, onclick: () => P.seek(s.t, s.end) }, s.thumb ? h('img', { src: s.thumb, alt: 'Plan ' + (i + 1), loading: 'lazy' }) : null, h('b', null, String(i + 1)), h('span', { class: 'num' }, f(s.end - s.t))),
      sel('size', Cuts.SIZES, 'Valeur de plan'), sel('move', Cuts.MOVES, 'Mouvement'), note,
      h('div', { class: 'ct-a' }, h('button', { class: 'btn sm ghost ct-pick', title: 'Choisir ce plan pour en garder la photo', html: icon('check') + 'Choisir', onclick: () => { chosen.has(s.id) ? chosen.delete(s.id) : chosen.add(s.id); card.classList.toggle('sel', chosen.has(s.id)); drawPick(); } }),
        h('button', { class: 'btn icon sm ghost', title: 'Retirer ce plan', 'aria-label': 'Retirer le plan ' + (i + 1), html: icon('x'), onclick: () => put(s, true) }),
        i ? h('button', { class: 'btn icon sm ghost', title: 'Fusionner avec le plan précédent', html: icon('left'), onclick: () => { S[i - 1].end = s.end; S.splice(i, 1); changed([S[i - 1]]); } }) : null));
    cards.set(s.id, card); grid.append(card);
  });
  sec.append(grid, pickBar);
  if (outs.length) sec.append(h('div', { class: 'ct-outs' }, h('h3', null, outs.length > 1 ? `${outs.length} plans retirés` : '1 plan retiré'), h('div', null, ...outs.map((s) => h('button', { title: 'Remettre ce plan', onclick: () => put(s, false) }, s.thumb ? h('img', { src: s.thumb, alt: '' }) : null, h('span', null, 'Remettre'))))));
  let last = null;
  P.onTime = [(t) => { if (!line.isConnected) return; const i = S.findIndex((s) => t >= s.t && t < s.end), s = S[i < 0 ? S.length - 1 : i], b = segs.get(s.id); cur.style.transform = `translateX(${b.offsetLeft + b.offsetWidth * clamp((t - s.t) / (s.end - s.t), 0, 1)}px)`; if (last !== s) { if (last) { cards.get(last.id)?.classList.remove('on'); } cards.get(s.id)?.classList.add('on'); last = s; } }];
}

/* ---- Prendre une image d'Inspiration pour un moodboard : une copie part dans le projet, Inspiration ne bouge pas ---- */
function pickFromInspiration(p, onPick) {
  const all = Cases.list('inspi').flatMap((c) => c.inspirations.filter((it) => it.thumb).flatMap((it) => [{ c, it, thumb: it.thumb }, ...(it.shots || []).filter((s) => s.thumb).map((s) => ({ c, it, s, thumb: s.thumb }))]));
  if (!all.length) { toast('Inspiration est vide', 'Ajoute d’abord des vidéos ou des photos.'); return; }
  const sel = new Set(); let only = '';
  const bar = h('div', { class: 'kz-tabs' }), grid = h('div', { class: 'pi-grid' }), ok = h('button', { class: 'btn primary', disabled: true }, 'Ajouter au moodboard');
  const draw = () => {
    bar.innerHTML = ''; for (const c of [null, ...Cases.list('inspi')]) bar.append(h('button', { class: 'kz-tab' + ((c ? c.id : '') === only ? ' on' : ''), style: { '--cc': c ? colorVar(c.color) : 'var(--text)' }, onclick: () => { only = c ? c.id : ''; draw(); } }, c ? c.title : 'Tout'));
    grid.innerHTML = ''; for (const x of all) { if (only && x.c.id !== only) continue; const b = h('button', { class: sel.has(x) ? 'on' : '', 'aria-pressed': String(sel.has(x)), onclick: () => { sel.has(x) ? sel.delete(x) : sel.add(x); b.classList.toggle('on', sel.has(x)); b.setAttribute('aria-pressed', String(sel.has(x))); ok.disabled = !sel.size; ok.textContent = sel.size ? `Ajouter ${sel.size} image${sel.size > 1 ? 's' : ''}` : 'Ajouter au moodboard'; } }, h('img', { src: x.thumb, alt: Cases.name(x.it), loading: 'lazy' }), x.s ? h('span', null, 'Plan ' + (x.it.shots.indexOf(x.s) + 1)) : Cases.isVideo(x.it) ? h('span', { html: icon('play') }) : null); grid.append(b); }
  };
  draw();
  ok.addEventListener('click', async () => {
    ok.disabled = true; ok.textContent = 'Copie…'; const out = [], folder = '@Projets/' + p.title.replace(/\//g, '-') + '/Moodboard';
    for (const x of sel) { try {
      let path = x.it.path;
      if (x.s || Cases.isVideo(x.it)) path = await Cases.still(x.it, x.s ? x.s.t + (x.s.end - x.s.t) / 2 : (x.it.dur || 2) / 3, folder);
      else if (Bridge.native && path) path = (await Bridge.call('storeCopy', { path, folder })).path;
      else if (!path || !Bridge.urlFor(path)) path = (await storeDataURL(x.it.thumb, 'image.jpg', folder)).path;
      out.push({ path, name: Cases.name(x.it) }); } catch (e) { toast('Image ignorée', e.message, 'err'); } }
    m.close(); if (out.length) onPick(out);
  });
  const m = modal({ title: 'Prendre dans Inspiration', size: 'xl', body: h('div', null, bar, grid), foot: [h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Annuler'), ok] });
}

const casesRender = (kind) => ({ render(view, params) {
  Cases.into = null; const c = params[0] && Cases.get(params[0]); if (!c || c.kind !== kind) { const a = kind === 'savoir' ? Tech.index(view) : casesIndex(view, kind), b = casesLive(); Rail.mount(view, null); return () => { a && a(); b(); }; }
  const it = params[1] && c.inspirations.find((x) => x.id === params[1]);
  if (it) return itemView(view, kind, c, it);
  const g = Cases.group(c, params[1]), al = Cases.albumById(c, params[1]), a = caseView(view, kind, c, g, al); Rail.mount(view, c, g || (al && al.g)); const b = casesLive(); return () => { a && a(); b(); };
} });
/* Les cartes se mettent à jour pendant que le Mac travaille */
function casesLive() {
  const step = (e) => { const s = document.querySelector(`.kz-state[data-item="${e.detail.id}"]`); if (s && e.detail.step) s.textContent = e.detail.step; };
  const done = () => { if (!document.querySelector('#overlay-root > *, .menu') && !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) App.rerender(); };
  document.addEventListener('plateau:case', step); document.addEventListener('plateau:casedone', done);
  return () => { document.removeEventListener('plateau:case', step); document.removeEventListener('plateau:casedone', done); };
}
Views.inspi = casesRender('inspi');
Views.savoir = casesRender('savoir');

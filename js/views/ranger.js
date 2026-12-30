/* Plateau — ranger : importer d'abord, choisir la place ensuite ; la colonne de gauche sert à naviguer, créer, déplacer. */
'use strict';

const placeName = (c, g) => c.title + (g ? ' › ' + g.name : '');
const dragging = () => CaseState.drag || CaseState.dragG || CaseState.dragC;
/* Rend une carte déplaçable. items : ce qui part avec elle */
function dragItems(el, items) {
  if (matchMedia('(hover: none)').matches) return el; // au doigt, glisser sert à faire défiler
  el.draggable = true;
  el.addEventListener('dragstart', (e) => { CaseState.drag = items(); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('application/x-plateau', '1'); document.body.classList.add('moving'); });
  el.addEventListener('dragend', () => { CaseState.drag = null; document.body.classList.remove('moving'); }); return el;
}
/* Ranger, avec retour en arrière */
function putItems(list, c, g) {
  const was = list.map((it) => { const f = Cases.find(it.id); return { it, c: f.c, g: Cases.group(f.c, it.g) }; }); if (!was.some((w) => w.c !== c || w.g !== (g || undefined))) return;
  Cases.move(list, c, g); App.rerender();
  toast(list.length > 1 ? `${list.length} éléments rangés` : 'Rangé', 'Dans « ' + placeName(c, g) + ' »', '', { label: 'Annuler', run: () => { for (const w of [...was].reverse()) Cases.move([w.it], w.c, w.g); App.rerender(); } });
}

/* ---- Où la ranger ? ---- */
function placeSheet(list, here, done) {
  const it = list[0], side = h('div', { class: 'pl-v' }), best = h('div', { class: 'pl-best' }), body = h('div', { class: 'pl-s' }); let top = null;
  const pick = (c, g) => { m.close(); const all = [...new Set(list.flatMap((x) => (Cases.find(x.id) && Cases.find(x.id).c.kind === 'inbox' ? Cases.mates(x) : [x])))]; putItems(all, c, g); done && done(c, g); };
  const inline = (btn, ph, ok) => { const i = h('input', { class: 'input', placeholder: ph }); let end = false; const go = () => { if (end) return; end = true; if (i.value.trim()) ok(i.value.trim()); else draw(); }; i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go(); } if (e.key === 'Escape') { e.stopPropagation(); end = true; draw(); } }); i.addEventListener('blur', () => setTimeout(go, 120)); btn.replaceWith(i); i.focus(); };
  const look = () => {
    const f = Cases.find(it.id); if (!f) return; const vid = Cases.isVideo(it), work = CaseWork.busy === it.id ? CaseWork.step : it.job === 'err' ? it.err || 'À revoir' : it.job === 'todo' ? (Bridge.native ? 'En attente…' : 'Ton Mac l’analysera à la prochaine synchro') : '';
    side.innerHTML = ''; side.append(...[h('div', { class: 'pl-pic', style: { '--ar': String(it.ar || (vid ? 9 / 16 : 0.8)) } }, it.thumb ? h('img', { src: Cover.pic(it), alt: '' }) : igThumb()), h('b', null, list.length > 1 ? `${list.length} éléments` : Cases.name(it)), it.auto || it.genre ? h('span', { class: 'pl-k' }, ...Cases.topics(f.c, it).map((k) => h('i', { html: icon(Kind.TYPES[k][1]) + Kind.TYPES[k][0] }))) : null, work ? h('span', { class: 'muted' }, work) : null].filter(Boolean));
    top = Cases.suggest(it, here)[0] || null; best.innerHTML = ''; const nw = here ? null : Cases.fresh(it); if (nw) best.append(h('button', { class: 'btn primary', html: icon('plus') + '<span>Créer la case <b>' + esc(nw) + '</b></span>', onclick: () => pick(Cases.add('savoir', nw)) })); if (top) best.append(h('button', { class: 'btn' + (nw ? '' : ' primary'), onclick: () => pick(top.c, top.g) }, h('span', null, here && here.c === top.c ? 'Ici, dans ' : 'Ranger dans ', h('b', null, placeName(top.c, top.g)))));
  };
  const draw = () => {
    body.innerHTML = '';
    for (const kind of ['inspi', 'savoir']) {
      const sec = h('div', { class: 'pl-sec' }, h('h3', null, CASE_KINDS[kind].label));
      for (const c of Cases.list(kind)) { const im = c.inspirations.filter((x) => x.thumb).slice(0, 3);
        sec.append(h('div', { class: 'pl-c', style: { '--cc': colorVar(c.color) } }, h('button', { class: 'pl-b', onclick: () => pick(c) }, h('span', { class: 'pl-m n' + im.length }, ...im.map((x) => h('img', { src: x.thumb, alt: '' }))), h('b', null, c.title), h('small', null, countLabel(c) || 'Vide')),
          h('button', { class: 'pl-f', title: 'Nouveau dossier dans ' + c.title, html: icon('plus') + 'Dossier', onclick: (e) => inline(e.currentTarget, 'Nom du dossier', (n) => pick(c, Cases.addGroup(c, n))) }), (c.groups || []).length ? h('div', { class: 'pl-g' }, ...c.groups.map((g) => h('button', { html: icon('folder') + esc(g.name), onclick: () => pick(c, g) }))) : null)); }
      sec.append(h('button', { class: 'pl-new', html: icon('plus') + 'Nouvelle case', onclick: (e) => inline(e.currentTarget, 'Nom de la case', (n) => pick(Cases.add(kind, n))) })); body.append(sec);
    }
  };
  look(); draw(); const live = (e) => { if (!e.detail.id || e.detail.id === it.id) look(); }; document.addEventListener('plateau:case', live); document.addEventListener('plateau:casedone', live);
  const inbox = Cases.find(it.id) && Cases.find(it.id).c.kind === 'inbox';
  const proj = inbox && list.length === 1 && it.url && Cases.isVideo(it) ? h('button', { class: 'btn ghost', html: icon('clap') + 'Plutôt dans un projet', onclick: (e) => popMenu(e.currentTarget, DB.projects.filter((x) => !x.archived).slice(0, 10).map((p) => ({ label: p.title, icon: 'clap', run: () => { m.close(); const f = Cases.find(it.id); if (f) f.c.inspirations.splice(f.c.inspirations.indexOf(f.it), 1); save(); videoImport(it.url, p, { onClose: () => App.rerender() }); } }))) }) : null;
  const key = (e) => { if (e.key === 'Enter' && top && !/INPUT|BUTTON/.test(document.activeElement.tagName)) { e.preventDefault(); pick(top.c, top.g); } }; document.addEventListener('keydown', key);
  const m = modal({ title: 'Où la ranger ?', size: 'pl', body: h('div', { class: 'pl' }, side, h('div', { class: 'pl-r' }, best, body)), foot: [proj, h('span', { class: 'spacer' }), h('button', { class: 'btn ghost', onclick: () => m.close() }, inbox ? 'Plus tard' : 'Annuler')].filter(Boolean),
    onClose: () => { document.removeEventListener('plateau:case', live); document.removeEventListener('plateau:casedone', live); document.removeEventListener('keydown', key); if (App.route.name !== 'project') App.rerender(); } });
  setTimeout(() => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); }, 60);
}
/* Importer tout de suite, demander la place après. here : là où on se trouve, proposé en premier */
async function importThing({ url, files, here }) {
  const B = Cases.inbox(); let l = [];
  if (url) { const it = Cases.addURL(B, url); if (!it) return; const f = Cases.find(it.id); if (f.c !== B) { App.go(Cases.href(f.c, it)); return; } l = [it]; } else l = await Cases.addFiles(B, files || []);
  if (l.length) placeSheet(l, here);
}
function addSheet(url = '', kind = '', here) {
  if (url) { importThing({ url, here }); return; }
  const inp = h('input', { class: 'input', type: 'url', placeholder: 'Colle un lien Instagram, YouTube ou une image', autocapitalize: 'off', spellcheck: false, autofocus: true });
  const go = () => { if (!/https?:\/\//.test(inp.value)) { toast('Colle d’abord un lien', '', 'err'); return; } m.close(); importThing({ url: inp.value, here }); };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }); inp.addEventListener('paste', () => setTimeout(() => { if (parseVideoURL(inp.value)) go(); }, 30));
  const m = modal({ title: 'Importer', size: 'as', body: h('div', { class: 'as' }, h('div', { class: 'as-l' }, inp, h('button', { class: 'btn primary', onclick: go }, 'Importer')), h('p', { class: 'muted' }, 'Tu choisis où la ranger juste après.'), h('button', { class: 'btn', html: icon('image') + (Bridge.native ? 'Photos et vidéos de mon Mac' : 'Photos et vidéos du téléphone'), onclick: async () => { m.close(); const l = await Cases.pick(Cases.inbox()); if (l && l.length) placeSheet(l, here); } })) });
  if (Bridge.native) Bridge.call('clipboardPeek', { count: -1 }).then((r) => { const u = ((r && r.text || '').match(/https?:\/\/\S+/) || [''])[0]; if (u && parseVideoURL(u) && !inp.value) { inp.value = u; inp.select(); } }).catch(() => {});
}

/* ---- Page « À ranger » ---- */
const inboxHeads = () => { const L = Cases.inbox().inspirations, seen = new Set(); return L.filter((x) => { if (x.src && L.some((y) => y.id === x.src)) return false; if (x.of > 1 && x.post) { if (seen.has(x.post)) return false; seen.add(x.post); } return true; }); };
Views.inbox = { render(view, params) {
  const c = Cases.inbox(), it = params[0] && c.inspirations.find((x) => x.id === params[0]); Cases.into = null; if (it) return itemView(view, 'inbox', c, it);
  const L = inboxHeads(), page = h('div', { class: 'page kz-page', style: { '--cc': colorVar(c.color) } }, h('div', { class: 'kc-head' }, h('h1', null, 'À ranger'), h('div', { class: 'kc-acts' }, h('button', { class: 'btn primary', html: icon('plus') + 'Importer', onclick: () => addSheet() }))));
  if (!L.length) page.append(h('div', { class: 'kc-empty' }, h('b', null, 'Tout est rangé'), h('p', null, Bridge.native ? 'Colle un lien avec ⌘V, ou glisse ici des photos et des vidéos.' : 'Touche Importer pour coller un lien ou choisir des photos.')));
  else page.append(h('div', { class: 'inb' }, ...L.map((x) => { const s = Cases.suggest(x)[0], mates = Cases.mates(x), work = CaseWork.busy === x.id ? CaseWork.step : x.job === 'err' ? x.err || 'À revoir' : x.job === 'todo' ? (Bridge.native ? 'En attente…' : 'Ton Mac l’analysera à la prochaine synchro') : '';
    return dragItems(h('div', { class: 'inb-r' }, h('a', { class: 'inb-p', href: Cases.href(c, x), style: { '--ar': String(clamp(arOf(x), 0.56, 1.6)) }, 'aria-label': Cases.name(x) }, x.thumb ? h('img', { src: Cover.pic(x), alt: '' }) : igThumb(), mates.length > 1 ? h('span', { class: 'gl-n' }, String(mates.length)) : null),
      h('div', { class: 'inb-t' }, h('a', { href: Cases.href(c, x) }, h('b', null, Cases.name(x))), originTag(x), h('span', { class: 'muted' }, work || (Cases.isVideo(x) ? Cases.topics(c, x).map((k) => Kind.TYPES[k][0]).join(', ') : 'Photo'))),
      h('div', { class: 'inb-a' }, s ? h('button', { class: 'btn primary', onclick: () => putItems(mates, s.c, s.g) }, 'Dans ' + placeName(s.c, s.g)) : null, h('button', { class: 'btn', onclick: () => placeSheet([x]) }, 'Autre place'), h('button', { class: 'btn icon ghost', title: 'Retirer', html: icon('trash'), onclick: async () => { if (await Cases.remove(x)) App.rerender(); } }))), () => Cases.mates(x)); })));
  view.append(page); const off = dropZone(page, c), live = casesLive(); Rail.mount(view, c); return () => { off(); live(); };
} };

/* ---- Colonne de rangement ---- */
const Rail = {
  open: () => { try { return localStorage.getItem('plateau.rail') !== '0'; } catch { return true; } },
  toggle() { try { localStorage.setItem('plateau.rail', Rail.open() ? '0' : '1'); } catch { /* */ } App.rerender(); },
  mount(view, cur, g) {
    const pg = view.firstElementChild; if (!pg || innerWidth < 900) return; const on = Rail.open(), el = h('aside', { class: 'rg-l', 'aria-label': 'Rangement' }), box = h('div', { class: 'rg' + (on ? '' : ' shut') }); view.append(box); box.append(el, pg);
    if (!on) { el.append(h('button', { class: 'btn icon ghost', title: 'Montrer le rangement', 'aria-label': 'Montrer le rangement', html: icon('folder'), onclick: Rail.toggle })); return; }
    const n = inboxHeads().length, target = (row, test, run) => { // une ligne où l'on peut déposer
      row.addEventListener('dragover', (e) => { const f = [...(e.dataTransfer.types || [])].includes('Files') && !dragging(); if (!(f ? test('files') : test())) return; e.preventDefault(); e.stopPropagation(); row.classList.add('over'); if (CaseState.dragC) { const r = row.getBoundingClientRect(); row.classList.toggle('low', e.clientY > r.top + r.height / 2); } });
      row.addEventListener('dragleave', () => row.classList.remove('over', 'low'));
      row.addEventListener('drop', (e) => { if (!row.classList.contains('over')) return; e.preventDefault(); e.stopPropagation(); const low = row.classList.contains('low'), f = dragging() ? null : [...e.dataTransfer.files], S = { items: CaseState.drag, G: CaseState.dragG, C: CaseState.dragC }; row.classList.remove('over', 'low'); CaseState.drag = CaseState.dragG = CaseState.dragC = null; document.body.classList.remove('moving'); run(S, low, f); }); return row; };
    const drag = (row, k, v) => { row.draggable = true; row.addEventListener('dragstart', (e) => { e.stopPropagation(); CaseState[k] = v; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('application/x-plateau', '1'); document.body.classList.add('moving'); }); row.addEventListener('dragend', () => { CaseState[k] = null; document.body.classList.remove('moving'); }); return row; };
    const type = (at, ph, ok) => { const i = h('input', { class: 'input rg-in', placeholder: ph }); let end = false; const go = () => { if (end) return; end = true; const v = i.value.trim(); i.remove(); if (v) ok(v); }; i.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); if (e.key === 'Escape') { end = true; i.remove(); } }); i.addEventListener('blur', go); at.after(i); i.focus(); };
    const rename = (o, k) => async () => { const v = await formModal({ title: 'Renommer', fields: [{ key: 'v', label: 'Nom', full: true, required: true }], values: { v: o[k] } }); if (v) { o[k] = v.v.trim(); save(); App.rerender(); } };
    const newG = (c, at) => type(at, 'Nom du dossier', (v) => { Cases.addGroup(c, v); delete c.fold; save(); App.rerender(); });
    el.append(h('div', { class: 'rg-top' }, h('b', null, 'Rangement'), h('button', { class: 'btn icon sm ghost', title: 'Cacher la colonne', 'aria-label': 'Cacher la colonne', html: icon('left'), onclick: Rail.toggle })),
      target(h('a', { class: 'rg-a in' + (cur && cur.kind === 'inbox' ? ' on' : ''), href: '#/ranger' }, h('span', { html: icon('inbox') }), h('span', { class: 't' }, 'À ranger'), n ? h('small', { class: 'pill' }, String(n)) : null), (f) => f || CaseState.drag, (S, low, f) => (f ? importThing({ files: f }) : putItems(S.items, Cases.inbox()))));
    for (const kind of ['inspi', 'savoir']) {
      const head = h('div', { class: 'rg-h' }, h('a', { href: CASE_KINDS[kind].href, class: !cur && App.route.name === kind ? 'on' : '' }, CASE_KINDS[kind].label), h('button', { class: 'btn icon sm ghost', title: 'Nouvelle case', 'aria-label': 'Nouvelle case dans ' + CASE_KINDS[kind].label, html: icon('plus'), onclick: () => type(head, 'Nom de la case', (v) => App.go(Cases.href(Cases.add(kind, v)))) }));
      target(head, () => (CaseState.dragC && CaseState.dragC.kind !== kind) || CaseState.dragG, (S) => { if (S.C) { Cases.setKind(S.C, kind); toast('Déplacée', S.C.title + ' est dans ' + CASE_KINDS[kind].label); } else if (S.G) { const c = Cases.add(kind, S.G.g.name), l = Cases.inGroup(S.G.c, S.G.g.id); S.G.c.groups.splice(S.G.c.groups.indexOf(S.G.g), 1); Cases.move(l, c); toast('Le dossier est devenu une case', c.title); } save(); App.rerender(); });
      el.append(head);
      for (const c of Cases.list(kind)) {
        const gs = c.groups || [], a = h('a', { class: 'rg-a' + (cur === c && !g ? ' on' : ''), href: Cases.href(c), style: { '--cc': colorVar(c.color) } }, gs.length ? h('button', { class: 'rg-f' + (c.fold ? ' shut' : ''), title: c.fold ? 'Montrer les dossiers' : 'Cacher les dossiers', html: icon('down'), onclick: (e) => { e.preventDefault(); e.stopPropagation(); c.fold = c.fold ? 0 : 1; save(); App.rerender(); } }) : null, h('i'), h('span', { class: 't' }, c.title), h('small', null, String(c.inspirations.length || '')),
          h('button', { class: 'rg-m', title: 'Options de ' + c.title, 'aria-label': 'Options de ' + c.title, html: icon('more'), onclick: (e) => { e.preventDefault(); e.stopPropagation(); popMenu(e.currentTarget, [{ label: 'Nouveau dossier', icon: 'plus', run: () => setTimeout(() => newG(c, a), 30) }, { label: 'Renommer', icon: 'edit', run: rename(c, 'title') }, { label: 'Changer de couleur', icon: 'palette', run: () => { c.color = COLORS[(COLORS.indexOf(c.color) + 1) % COLORS.length]; save(); App.rerender(); } }, { label: 'Mettre dans ' + CASE_KINDS[kind === 'inspi' ? 'savoir' : 'inspi'].label, icon: 'right', run: () => { Cases.setKind(c, kind === 'inspi' ? 'savoir' : 'inspi'); App.rerender(); } }, '-', { label: 'Supprimer', icon: 'trash', danger: true, run: async () => { if (await confirmBox('Supprimer « ' + c.title + ' » ?', `${c.inspirations.length} élément(s) et leurs notes seront effacés de Plateau. Les fichiers restent sur ton disque.`)) { DB.cases.splice(DB.cases.indexOf(c), 1); save(); cur === c ? App.go(CASE_KINDS[kind].href) : App.rerender(); } } }]); } }));
        drag(a, 'dragC', c); target(a, (f) => f || CaseState.drag || (CaseState.dragG && CaseState.dragG.c !== c) || (CaseState.dragC && CaseState.dragC !== c), async (S, low, f) => {
          if (f) { await Cases.addFiles(c, f); App.rerender(); } else if (S.items) putItems(S.items, c); else if (S.G) { Cases.moveGroup(S.G.c, S.G.g, c); toast('Dossier déplacé', 'Dans « ' + c.title + ' »'); App.rerender(); }
          else if (S.C) { if (S.C.kind !== kind) Cases.setKind(S.C, kind); DB.cases.splice(DB.cases.indexOf(S.C), 1); DB.cases.splice(DB.cases.indexOf(c) + (low ? 1 : 0), 0, S.C); save(); App.rerender(); } });
        el.append(a);
        if (!c.fold) for (const x of gs) {
          const r = h('a', { class: 'rg-a sub' + (cur === c && g === x ? ' on' : ''), href: Cases.href(c, x) }, h('span', { html: icon('folder') }), h('span', { class: 't' }, x.name), h('small', null, String(Cases.inGroup(c, x.id).length || '')), h('button', { class: 'rg-m', title: 'Options de ' + x.name, 'aria-label': 'Options de ' + x.name, html: icon('more'), onclick: (e) => { e.preventDefault(); e.stopPropagation(); popMenu(e.currentTarget, [{ label: 'Renommer', icon: 'edit', run: rename(x, 'name') }, { label: 'Défaire le dossier', icon: 'trash', danger: true, run: () => { Cases.inGroup(c, x.id).forEach((y) => { delete y.g; }); c.groups.splice(c.groups.indexOf(x), 1); save(); g === x ? App.go(Cases.href(c)) : App.rerender(); } }]); } }));
          drag(r, 'dragG', { c, g: x }); target(r, (f) => f || CaseState.drag || (CaseState.dragG && CaseState.dragG.g !== x), async (S, low, f) => { if (f) { const l = await Cases.addFiles(c, f); l.forEach((y) => { y.g = x.id; }); save(); App.rerender(); } else if (S.items) putItems(S.items, c, x); else if (S.G) { if (S.G.c !== c) Cases.moveGroup(S.G.c, S.G.g, c); c.groups.splice(c.groups.indexOf(S.G.g), 1); c.groups.splice(c.groups.indexOf(x), 0, S.G.g); save(); App.rerender(); } });
          el.append(r);
        }
      }
    }
  }
};

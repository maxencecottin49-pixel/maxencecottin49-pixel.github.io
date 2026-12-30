/* Plateau — liste des projets */
'use strict';

Views.projects = {
  filter: 'actifs',
  card(p) {
    const st = projectStats(p);
    const next = allEvents().find((e) => e.projectId === p.id && toDate(e.end || e.start) >= new Date());
    const cu = coverURL(p);
    return h('a', { class: 'proj-card' + (cu ? ' has-cover' : ''), href: `#/projet/${p.id}`, 'data-p': p.id, style: { '--pc': colorVar(p.color), '--cover': cu ? `url("${cu}")` : null }, html: `
      <div class="top"><span class="chip">${esc(p.type)}</span><span class="chip">${esc(p.status)}</span></div>
      <h3>${esc(p.title)}</h3>
      <p>${esc(p.logline || p.synopsis || (Capsules.is(p) ? Capsules.count(p) : 'Pas encore de pitch.'))}</p>
      <div style="font-size:12.5px;font-weight:600;opacity:.75">${next ? esc(next.type + ' · ' + fmt.dayMonth(next.start) + ' (' + fmt.rel(next.start) + ')') : p.startDateTBD ? 'Tournage à définir' : p.deliveryDate ? 'Livraison ' + esc(fmt.date(p.deliveryDate)) : ''}</div>
      <div class="foot"><span class="bar"><i style="width:${st.pct}%"></i></span><span>${st.pct}%</span></div>
      <button class="card-move" title="Options du projet" aria-label="Options de ${esc(p.title)}">${icon('more')}</button><i class="card-ck">${icon('check')}</i>` });
  },
  folderOptions() { return [['', 'Aucun dossier'], ...DB.folders.map((f) => [f.id, f.name])]; },
  async newFolder(name = '') {
    const v = await formModal({ title: 'Nouveau dossier', tile: `<span class="tile" style="--tc:var(--c-yellow)">${icon('folder')}</span>`, okLabel: 'Créer le dossier',
      fields: [{ key: 'name', label: 'Nom (client, marque…)', required: true, full: true, placeholder: 'Ex. Studio Lumen' }, { key: 'color', label: 'Couleur', type: 'select', options: COLORS }],
      values: { name, color: COLORS[DB.folders.length % COLORS.length] } });
    if (!v) return null;
    const f = { id: uid('f'), name: v.name.trim(), color: v.color, createdAt: new Date().toISOString() };
    DB.folders.push(f); save(); return f;
  },
  sel: null, // projets cochés, quand on organise
  /* Supprimer : tout de suite réversible */
  remove(list) {
    const ids = new Set(list.map((p) => p.id)), here = /^#\/projet\//.test(location.hash); Versioning.lastAct = Date.now();
    DB.projects = DB.projects.filter((p) => !ids.has(p.id)); DB.events = DB.events.filter((e) => !ids.has(e.projectId)); save(); Views.projects.sel = null;
    if (here) App.go('#/projets'); else App.rerender();
    toast(list.length > 1 ? list.length + ' projets supprimés' : 'Projet supprimé', list.map((p) => p.title).join(', ').slice(0, 90), '', { label: 'Annuler', run: History.undo });
  },
  async rename(p) { const v = await formModal({ title: 'Renommer le projet', fields: [{ key: 'title', label: 'Titre', required: true, full: true }], values: { title: p.title } }); if (v) { p.title = v.title.trim(); Versioning.lastAct = 0; History.mark(); save(p); App.rerender(); } },
  duplicate(p) { const c = clone(p); c.id = uid('p'); c.title = p.title + ' (copie)'; c.createdAt = c.updatedAt = new Date().toISOString(); DB.projects.unshift(c); save(); App.rerender(); toast('Projet dupliqué', c.title); },
  menu(p, a) {
    const later = (f) => () => setTimeout(f, 30);
    popMenu(a, [{ label: 'Renommer', icon: 'edit', run: () => Views.projects.rename(p) }, { label: 'Ranger dans un dossier…', icon: 'folder', run: later(() => Views.projects.moveMenu(p, a)) },
      { label: 'Changer l’étape…', icon: 'right', run: later(() => popMenu(a, STATUSES.map((s) => ({ label: s, icon: s === p.status ? 'check' : 'right', run: () => { p.status = s; save(p); App.rerender(); if (s === 'Livré') toast('Projet livré', 'Il est dans l’onglet Livrés.'); } })))) },
      { label: 'Changer de couleur', icon: 'palette', run: () => { p.color = COLORS[(COLORS.indexOf(p.color) + 1) % COLORS.length]; save(p); App.rerender(); } }, { label: 'Dupliquer', icon: 'copy', run: () => Views.projects.duplicate(p) },
      { label: 'Sélectionner', icon: 'check', run: () => { Views.projects.sel = new Set([p.id]); App.rerender(); } }, '-', { label: 'Supprimer', icon: 'trash', danger: true, run: () => Views.projects.remove([p]) }]);
  },
  /* La barre du bas quand des projets sont cochés */
  selBar(page) {
    const S = Views.projects.sel; if (!S) return; const L = DB.projects.filter((p) => S.has(p.id)), off = () => { Views.projects.sel = null; App.rerender(); };
    page.append(h('div', { class: 'pj-sel', role: 'toolbar' }, h('b', null, L.length ? `${L.length} projet${L.length > 1 ? 's' : ''}` : 'Clique sur les projets'),
      h('button', { class: 'btn sm', disabled: !L.length, html: icon('folder') + 'Ranger', onclick: (e) => popMenu(e.currentTarget, [...DB.folders.map((f) => ({ label: f.name, icon: 'folder', run: () => { L.forEach((p) => { p.folderId = f.id; }); save(); off(); toast('Rangés dans ' + f.name); } })), ...(L.some((p) => p.folderId) ? [{ label: 'Sortir du dossier', icon: 'left', run: () => { L.forEach((p) => { p.folderId = ''; }); save(); off(); } }] : []), { label: 'Nouveau dossier…', icon: 'plus', run: async () => { const f = await Views.projects.newFolder(); if (f) { L.forEach((p) => { p.folderId = f.id; }); save(); off(); } } }]) }),
      h('button', { class: 'btn sm danger', disabled: !L.length, html: icon('trash') + 'Supprimer', onclick: () => Views.projects.remove(L) }), h('button', { class: 'btn sm ghost', onclick: off }, 'Terminé')));
  },
  moveMenu(p, anchor) {
    popMenu(anchor, [
      ...DB.folders.map((f) => ({ label: f.name + (p.folderId === f.id ? ' ✓' : ''), icon: 'folder', run: () => { p.folderId = f.id; save(p); App.rerender(); toast('Rangé dans ' + f.name, p.title); } })),
      ...(DB.folders.length ? ['-'] : []),
      { label: 'Nouveau dossier…', icon: 'plus', run: async () => { const f = await Views.projects.newFolder(p.client || ''); if (f) { p.folderId = f.id; save(p); App.rerender(); } } },
      ...(p.folderId ? [{ label: 'Sortir du dossier', icon: 'left', run: () => { p.folderId = ''; save(p); App.rerender(); } }] : [])
    ]);
  },
  folderTile(f, list) {
    const n = list.filter((p) => p.folderId === f.id);
    const el = h('a', { class: 'folder-tile', href: '#/projets?dossier=' + f.id, style: { '--pc': colorVar(f.color) }, html: `
      <span class="ft-tab"></span><span class="ft-ic">${icon('folder')}</span>
      <h3>${esc(f.name)}</h3>
      <small>${n.length} projet${n.length > 1 ? 's' : ''}${n.length ? ' · ' + n.slice(0, 3).map((p) => esc(p.title)).join(', ') : ''}</small>` });
    // Glisser une carte projet sur un dossier pour l'y ranger
    el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('over'); });
    el.addEventListener('dragleave', () => el.classList.remove('over'));
    el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('over'); const p = project(e.dataTransfer.getData('text/plateau-project')); if (p) { p.folderId = f.id; save(p); App.rerender(); toast('Rangé dans ' + f.name, p.title); } });
    return el;
  },
  async create(folderId = '') {
    const multi = (id) => !!(DB.folders.find((x) => x.id === id) || {}).multi, start = multi(folderId), ask = formModal({
      title: 'Nouveau projet', tile: `<span class="tile" style="--tc:var(--c-green)">${icon('clap')}</span>`, okLabel: 'Créer le projet',
      fields: [
        { key: 'title', label: 'Titre', required: true, full: true, placeholder: 'Ex. Clip « Néons »' },
        { key: 'type', label: 'Type', type: 'select', options: PROJECT_TYPES },
        { key: 'client', label: 'Client / production', placeholder: 'Optionnel' },
        { key: 'folderId', label: 'Dossier', type: 'select', options: Views.projects.folderOptions() },
        { key: 'logline', label: 'Pitch en une phrase', full: true, type: 'textarea', rows: 2 },
        { key: 'startDate', label: 'Début du tournage', type: 'dateTBD' },
        { key: 'deliveryDate', label: 'Livraison', type: 'date' }
      ],
      values: { type: start ? Capsules.TYPE : 'Court-métrage', folderId, title: start ? Capsules.propose(folderId) : '' }
    });
    // deux façons de travailler ; le dossier Garage propose tout de suite la bonne
    const root = $('#overlay-root').lastElementChild, [ty, fo] = root.querySelectorAll('.form-grid select'), ti = root.querySelector('.form-grid input'), set = (el, x) => { el.value = x; el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input')); };
    let mine = '', last = 'Court-métrage'; const kinds = [['Une vidéo', 'Découpage, plan au sol, lieux', 'clap', false], ['Plein de petites vidéos', 'Une liste à décrire vite et à cocher', 'layers', true]].map(([l, d, ic, on]) => h('button', { type: 'button', onclick: () => pick(on) }, h('span', { html: icon(ic) }), h('b', null, l), h('small', null, d)));
    const paint = () => kinds.forEach((b, i) => b.setAttribute('aria-pressed', String((ty.value === Capsules.TYPE) === !!i)));
    const name = () => { if (ty.value === Capsules.TYPE) { if (!ti.value.trim() || ti.value === mine) set(ti, mine = Capsules.propose(fo.value)); } else if (ti.value === mine) set(ti, ''); };
    const pick = (on) => { if (on === (ty.value === Capsules.TYPE)) return; if (on) last = ty.value; set(ty, on ? Capsules.TYPE : last); name(); paint(); }; if (start) mine = ti.value;
    ty.addEventListener('change', () => { paint(); }); fo.addEventListener('change', () => { if (multi(fo.value)) pick(true); name(); }); root.querySelector('.form-grid').before(h('div', { class: 'cp-kind', role: 'group', 'aria-label': 'Genre de projet' }, ...kinds)); paint();
    const v = await ask; if (!v) return;
    const p = Object.assign(emptyProject(v.title), v);
    if (!Capsules.free(p)) p.tasks = [
      { id: uid('k'), text: 'Écrire la note d’intention', done: false },
      { id: uid('k'), text: 'Faire le découpage technique', done: false },
      { id: uid('k'), text: 'Repérer les lieux', done: false },
      { id: uid('k'), text: 'Demander les autorisations de tournage', done: false }
    ];
    DB.projects.unshift(p); save(p);
    App.go(`#/projet/${p.id}`);
    toast('Projet créé', p.title);
  },
  render(view, params, query = {}) {
    const page = h('div', { class: 'page' });
    const f = Views.projects.filter;
    const folder = query.dossier && DB.folders.find((x) => x.id === query.dossier);
    const seg = h('div', { class: 'seg' });
    for (const [k, l] of [['actifs', 'En cours'], ['livres', 'Livrés'], ['tous', 'Tous']]) seg.append(h('button', { class: f === k ? 'on' : '', onclick: () => { Views.projects.filter = k; App.rerender(); } }, l));
    const all = DB.projects.filter((p) => f === 'tous' || (f === 'livres' ? p.status === 'Livré' : p.status !== 'Livré'))
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    if (folder) {
      page.append(h('div', { class: 'page-head' },
        h('div', null, h('div', { class: 'crumbs', html: `<a href="#/projets">Projets</a>${icon('right')}<span>Dossier</span>` }), h('h1', { class: 'page-title' }, folder.name),
          h('p', { class: 'page-sub' }, folder.multi ? 'Des projets faits de plein de petites vidéos.' : 'Toutes les vidéos de ce client au même endroit.')),
        h('div', { class: 'actions' }, seg,
          h('button', { class: 'btn', html: icon('more'), title: 'Dossier', onclick: (e) => popMenu(e.currentTarget, [
            { label: 'Renommer', icon: 'edit', run: async () => { const v = await formModal({ title: 'Renommer le dossier', fields: [{ key: 'name', label: 'Nom', required: true, full: true }, { key: 'color', label: 'Couleur', type: 'select', options: COLORS }], values: { name: folder.name, color: folder.color } }); if (v) { Object.assign(folder, v); save(); App.rerender(); } } },
            { label: 'Dossier de petites vidéos', icon: folder.multi ? 'check' : 'video', run: () => { folder.multi = !folder.multi; save(); App.rerender(); toast(folder.multi ? 'Ici, un nouveau projet contient plusieurs petites vidéos' : 'Dossier normal'); } },
            '-',
            { label: 'Supprimer le dossier', icon: 'trash', danger: true, run: async () => { DB.projects.forEach((p) => { if (p.folderId === folder.id) p.folderId = ''; }); DB.folders.splice(DB.folders.indexOf(folder), 1); save(); App.go('#/projets'); toast('Dossier supprimé', 'Ses projets sont revenus dans la liste.', '', { label: 'Annuler', run: History.undo }); } }
          ]) }),
          h('button', { class: 'btn primary', html: icon('plus') + 'Nouveau projet', onclick: () => Views.projects.create(folder.id) }))));
    } else {
      page.append(h('div', { class: 'page-head' },
        h('div', null, h('h1', { class: 'page-title' }, 'Projets'), h('p', { class: 'page-sub' }, 'Range les vidéos d’un même client dans un dossier.')),
        h('div', { class: 'actions' }, seg,
          DB.projects.length ? h('button', { class: 'btn ghost', onclick: () => { Views.projects.sel = Views.projects.sel ? null : new Set(); App.rerender(); } }, Views.projects.sel ? 'Terminé' : 'Organiser') : null,
          h('button', { class: 'btn', html: icon('folder') + 'Nouveau dossier', onclick: async () => { if (await Views.projects.newFolder()) App.rerender(); } }),
          h('button', { class: 'btn primary', html: icon('plus') + 'Nouveau projet', onclick: () => Views.projects.create() }))));
      if (DB.folders.length) {
        const fg = h('div', { class: 'folder-grid' });
        for (const fo of DB.folders) fg.append(Views.projects.folderTile(fo, DB.projects));
        page.append(fg);
      }
    }
    const list = all.filter((p) => folder ? p.folderId === folder.id : !DB.folders.some((x) => x.id === p.folderId));
    const grid = h('div', { class: 'proj-grid' });
    if (!list.length) grid.append(emptyState(folder ? 'Ce dossier est vide. Range un projet ici ou crée-en un.' : f === 'livres' ? 'Aucun projet livré pour l’instant.' : 'Aucun projet ici.', 'Créer un projet', () => Views.projects.create(folder ? folder.id : '')));
    for (const p of list) {
      const c = Views.projects.card(p);
      c.draggable = true;
      c.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plateau-project', p.id); });
      c.querySelector('.card-move').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); Views.projects.menu(p, e.currentTarget); });
      c.addEventListener('contextmenu', (e) => { e.preventDefault(); Views.projects.menu(p, c.querySelector('.card-move')); });
      const S = Views.projects.sel; if (S) { c.classList.add('pick'); c.classList.toggle('on', S.has(p.id)); c.addEventListener('click', (e) => { e.preventDefault(); if (S.has(p.id)) S.delete(p.id); else S.add(p.id); App.rerender(); }); }
      grid.append(c);
    }
    page.append(grid); Views.projects.selBar(page);
    view.append(page); return () => { if (!/^#\/projets/.test(location.hash)) Views.projects.sel = null; };
  }
};

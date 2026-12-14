/* Plateau — liste des projets */
'use strict';

Views.projects = {
  filter: 'actifs',
  card(p) {
    const st = projectStats(p);
    const next = allEvents().find((e) => e.projectId === p.id && toDate(e.end || e.start) >= new Date());
    const cu = coverURL(p);
    return h('a', { class: 'proj-card' + (cu ? ' has-cover' : ''), href: `#/projet/${p.id}`, style: { '--pc': colorVar(p.color), '--cover': cu ? `url("${cu}")` : null }, html: `
      <div class="top"><span class="chip">${esc(p.type)}</span><span class="chip">${esc(p.status)}</span></div>
      <h3>${esc(p.title)}</h3>
      <p>${esc(p.logline || p.synopsis || 'Pas encore de pitch.')}</p>
      <div style="font-size:12.5px;font-weight:600;opacity:.75">${next ? esc(next.type + ' · ' + fmt.dayMonth(next.start) + ' (' + fmt.rel(next.start) + ')') : p.startDateTBD ? 'Tournage à définir' : p.deliveryDate ? 'Livraison ' + esc(fmt.date(p.deliveryDate)) : ''}</div>
      <div class="foot"><span class="bar"><i style="width:${st.pct}%"></i></span><span>${st.pct}%</span></div>
      <button class="card-move" title="Ranger dans un dossier">${icon('folder')}</button>` });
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
    const v = await formModal({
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
      values: { type: 'Court-métrage', folderId }
    });
    if (!v) return;
    const p = Object.assign(emptyProject(v.title), v);
    p.tasks = [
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
          h('p', { class: 'page-sub' }, 'Toutes les vidéos de ce client au même endroit.')),
        h('div', { class: 'actions' }, seg,
          h('button', { class: 'btn', html: icon('more'), title: 'Dossier', onclick: (e) => popMenu(e.currentTarget, [
            { label: 'Renommer', icon: 'edit', run: async () => { const v = await formModal({ title: 'Renommer le dossier', fields: [{ key: 'name', label: 'Nom', required: true, full: true }, { key: 'color', label: 'Couleur', type: 'select', options: COLORS }], values: { name: folder.name, color: folder.color } }); if (v) { Object.assign(folder, v); save(); App.rerender(); } } },
            '-',
            { label: 'Supprimer le dossier', icon: 'trash', danger: true, run: async () => { if (await confirmBox(`Supprimer le dossier « ${folder.name} » ?`, 'Les projets ne sont pas supprimés : ils reviennent dans la liste principale.')) { DB.projects.forEach((p) => { if (p.folderId === folder.id) p.folderId = ''; }); DB.folders.splice(DB.folders.indexOf(folder), 1); save(); App.go('#/projets'); } } }
          ]) }),
          h('button', { class: 'btn primary', html: icon('plus') + 'Nouveau projet', onclick: () => Views.projects.create(folder.id) }))));
    } else {
      page.append(h('div', { class: 'page-head' },
        h('div', null, h('h1', { class: 'page-title' }, 'Projets'), h('p', { class: 'page-sub' }, 'Range les vidéos d’un même client dans un dossier.')),
        h('div', { class: 'actions' }, seg,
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
      c.querySelector('.card-move').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); Views.projects.moveMenu(p, e.currentTarget); });
      grid.append(c);
    }
    page.append(grid);
    view.append(page);
  }
};

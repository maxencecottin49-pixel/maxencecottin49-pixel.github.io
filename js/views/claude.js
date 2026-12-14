/* Plateau — tâches confiées à Claude
   L'app écrit claude-tasks.json ; Claude écrit claude-progress.json. Chacun n'écrit que son fichier. */
'use strict';

const ClaudeTasks = {
  KINDS: ['Surveiller', 'Rechercher', 'Préparer', 'Rédiger', 'Vérifier', 'Organiser'],
  FREQ: ['Une fois', 'Chaque heure', 'Chaque jour', 'Chaque semaine'],
  PRIO: ['Basse', 'Normale', 'Haute'],
  COLS: [
    { key: 'À prendre', color: 'sand', text: 'Claude ne l’a pas encore commencée' },
    { key: 'En cours', color: 'blue', text: 'Claude y travaille' },
    { key: 'Attend ta réponse', color: 'orange', text: 'Claude a besoin de toi' },
    { key: 'Terminée', color: 'green', text: 'Fait' }
  ],
  status(t) {
    if (t.closed) return 'Terminée';
    const p = CT.progress[t.id];
    if (!p) return 'À prendre';
    const answered = p.needsUser && (t.replies || []).some((r) => !p.needsUserAt || r.at > p.needsUserAt);
    if (p.needsUser && !answered) return 'Attend ta réponse';
    if (/termin/i.test(p.status || '') || Number(p.progress) >= 100) return 'Terminée';
    return 'En cours';
  },
  attentionCount() { return CT.tasks.filter((t) => ClaudeTasks.status(t) === 'Attend ta réponse').length; },
  instructions() {
    const dir = PATHS.data || '~/Library/Application Support/Plateau';
    return `Passe sur mes tâches Plateau.\n\n1. Lis ${dir}/claude-tasks.json (tâches que je te confie, ne le modifie pas).\n2. Traite chaque tâche non fermée (closed: false) selon sa fréquence, avec mes outils connectés (mail, agenda, web…). Lis aussi mes réponses dans « replies ».\n3. Écris ton avancement dans ${dir}/claude-progress.json, au format :\n{\n  "updatedAt": "<date ISO>",\n  "tasks": {\n    "<id de la tâche>": {\n      "status": "en cours" | "terminée",\n      "progress": 0-100,\n      "summary": "où tu en es, en une ou deux phrases",\n      "lastRun": "<date ISO>", "nextRun": "<date ISO ou vide>",\n      "needsUser": "question pour moi, ou vide", "needsUserAt": "<date ISO>",\n      "links": [{"label": "…", "url": "…"}],\n      "updates": [{"at": "<date ISO>", "text": "ce que tu as fait ou trouvé"}]\n    }\n  }\n}\nGarde l’historique « updates » existant et ajoute les nouvelles entrées à la fin. N’envoie aucun mail et ne modifie rien sans mon accord explicite.`;
  },
  async edit(t) {
    const isNew = !t;
    t = t || { id: 'ct-' + uid(), title: '', details: '', kind: 'Surveiller', frequency: 'Chaque jour', priority: 'Normale', projectId: '', due: '', closed: false, replies: [], createdAt: new Date().toISOString() };
    const v = await formModal({
      title: isNew ? 'Confier une tâche à Claude' : 'Modifier la tâche', okLabel: isNew ? 'Confier à Claude' : 'Enregistrer',
      tile: `<span class="tile round" style="--tc:var(--c-violet)">${icon('layers')}</span>`,
      fields: [
        { key: 'title', label: 'Ce que Claude doit faire', required: true, full: true, placeholder: 'Ex. Surveiller la réponse du loueur pour le devis' },
        { key: 'details', label: 'Détails et consignes', type: 'textarea', full: true, rows: 5, placeholder: 'Contexte, où chercher, quand te prévenir, ce qu’il ne doit pas faire…' },
        { key: 'kind', label: 'Type', type: 'select', options: ClaudeTasks.KINDS },
        { key: 'frequency', label: 'Fréquence', type: 'select', options: ClaudeTasks.FREQ },
        { key: 'priority', label: 'Priorité', type: 'select', options: ClaudeTasks.PRIO },
        { key: 'projectId', label: 'Projet lié', type: 'select', options: [['', 'Aucun'], ...DB.projects.map((p) => [p.id, p.title])] },
        { key: 'due', label: 'Échéance', type: 'date' }
      ],
      values: t
    });
    if (!v) return;
    Object.assign(t, v, { updatedAt: new Date().toISOString() });
    const p = t.projectId && project(t.projectId); t.projectTitle = p ? p.title : '';
    if (isNew) CT.tasks.unshift(t);
    persistCT(); App.rerender();
    toast(isNew ? 'Tâche confiée à Claude' : 'Tâche mise à jour', t.title);
  },
  open(t) {
    const pr = CT.progress[t.id] || {};
    const st = ClaudeTasks.status(t);
    const body = h('div', { class: 'stack' });
    const col = ClaudeTasks.COLS.find((c) => c.key === st);
    body.append(h('div', { class: 'row wrap' }, h('span', { class: 'chip solid', style: { '--cc': colorVar(col.color) } }, st), h('span', { class: 'chip' }, t.kind), h('span', { class: 'chip' }, t.frequency), h('span', { class: 'chip' }, 'Priorité ' + t.priority.toLowerCase()), t.projectTitle ? h('span', { class: 'chip' }, t.projectTitle) : null, t.due ? h('span', { class: 'chip' }, 'Échéance ' + fmt.date(t.due)) : null));
    if (t.details) body.append(h('p', { style: { margin: 0, whiteSpace: 'pre-wrap' } }, t.details));
    body.append(h('div', { class: 'fill fill-violet', html: `<div class="row"><h3>Avancement</h3><span class="spacer"></span><span class="big md">${pr.progress != null ? pr.progress + '%' : '—'}</span></div>
      <div style="height:10px;border-radius:5px;background:rgba(11,11,11,.16);margin:10px 0 12px"><i style="display:block;height:100%;width:${pr.progress || 0}%;background:var(--ink);border-radius:5px"></i></div>
      <div>${pr.summary ? esc(pr.summary) : 'Claude n’est pas encore passé sur cette tâche.'}</div>
      <div class="muted" style="font-size:12.5px;margin-top:8px">${pr.lastRun ? 'Dernier passage ' + esc(fmt.ago(pr.lastRun)) : ''}${pr.nextRun ? ' · prochain ' + esc(fmt.dateLong(pr.nextRun)) : ''}</div>
      ${(pr.links || []).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener" style="display:inline-block;margin:8px 10px 0 0;font-weight:700">${esc(l.label || domainOf(l.url))}</a>`).join('')}` }));
    if (pr.needsUser) {
      const ta = h('textarea', { class: 'input', rows: 3, placeholder: 'Ta réponse à Claude…' });
      body.append(h('div', { class: 'fill fill-orange' }, h('h3', null, 'Claude te demande'), h('p', { style: { margin: '8px 0 12px', whiteSpace: 'pre-wrap' } }, pr.needsUser), ta,
        h('div', { class: 'row', style: { marginTop: '10px' } }, h('span', { class: 'spacer' }), h('button', { class: 'btn dark', html: icon('send') + 'Envoyer la réponse', onclick: () => { if (!ta.value.trim()) return; t.replies = t.replies || []; t.replies.push({ at: new Date().toISOString(), text: ta.value.trim() }); t.updatedAt = new Date().toISOString(); persistCT(); m.close(); App.rerender(); toast('Réponse transmise', 'Claude la lira à son prochain passage.'); } }))));
    }
    if ((t.replies || []).length) body.append(h('div', null, h('h3', { class: 'sub' }, 'Tes réponses'), ...t.replies.map((r) => h('p', { style: { margin: '0 0 6px' } }, h('span', { class: 'dim' }, fmt.ago(r.at) + ' — '), r.text))));
    const log = h('div', { class: 'ct-log' });
    for (const u of (pr.updates || []).slice().reverse()) log.append(h('div', { class: 'entry' }, h('small', null, fmt.dateLong(u.at) + ' · ' + fmt.time(u.at)), h('p', null, u.text)));
    body.append(h('div', null, h('h3', { class: 'sub' }, 'Journal de Claude'), (pr.updates || []).length ? log : h('p', { class: 'dim', style: { margin: 0 } }, 'Aucune entrée pour l’instant.')));
    const m = modal({
      title: t.title, size: 'lg', tile: `<span class="tile round" style="--tc:var(--c-violet)">${icon('layers')}</span>`, body,
      foot: [
        h('button', { class: 'btn ghost danger', html: icon('trash') + 'Supprimer', onclick: async () => { if (await confirmBox('Supprimer cette tâche ?', 'Claude ne la verra plus. Son journal reste dans claude-progress.json.')) { CT.tasks.splice(CT.tasks.indexOf(t), 1); persistCT(); m.close(); App.rerender(); } } }),
        h('span', { class: 'spacer' }),
        h('button', { class: 'btn', html: icon('edit') + 'Modifier', onclick: () => { m.close(); ClaudeTasks.edit(t); } }),
        h('button', { class: 'btn primary', html: icon(t.closed ? 'rotate' : 'check') + (t.closed ? 'Rouvrir' : 'Marquer terminée'), onclick: () => { t.closed = !t.closed; t.updatedAt = new Date().toISOString(); persistCT(); m.close(); App.rerender(); } })
      ]
    });
  }
};

Views.claude = {
  render(view) {
    const page = h('div', { class: 'page' });
    const last = CT.progressUpdatedAt;
    page.append(h('div', { class: 'page-head' },
      h('div', null, h('h1', { class: 'page-title' }, 'Tâches Claude'), h('p', { class: 'page-sub' }, 'Confie à Claude ce qu’il doit surveiller, chercher ou préparer. Il écrit son avancement ici à chaque passage, et l’app te prévient quand il a du nouveau ou une question.')),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', html: icon('sync') + 'Actualiser', onclick: async () => { const ok = await refreshClaudeProgress(false); App.rerender(); toast(ok ? 'Avancement actualisé' : 'Pas encore de passage de Claude'); } }),
        h('button', { class: 'btn primary', html: icon('plus') + 'Confier une tâche', onclick: () => ClaudeTasks.edit() }))));

    const info = h('div', { class: 'cols c2', style: { marginBottom: '22px' } });
    info.append(h('div', { class: 'fill fill-violet', html: `<div class="row"><h3>Liaison avec Claude</h3><span class="spacer"></span><span class="round-act">${icon('layers')}</span></div>
      <div class="big md" style="margin:14px 0 6px">${last ? esc(fmt.ago(last)) : 'Jamais'}</div>
      <div class="muted">${last ? 'dernier passage de Claude' : 'Claude n’est pas encore passé. Copie la consigne et colle-la dans Claude, ou active le passage automatique depuis Claude.'}</div>` }));
    const how = h('div', { class: 'panel' }, h('h3', { class: 'sub' }, 'Comment ça marche'),
      h('p', { class: 'muted', style: { margin: '0 0 12px', fontSize: '13px' } }, 'Tes tâches sont enregistrées dans claude-tasks.json. Claude lit ce fichier, travaille avec tes outils connectés (mail, agenda, web) et écrit son avancement dans claude-progress.json, dans le même dossier. Il ne fait rien d’irréversible sans ton accord.'),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn sm', html: icon('copy') + 'Copier la consigne pour Claude', onclick: async () => { try { await navigator.clipboard.writeText(ClaudeTasks.instructions()); toast('Consigne copiée', 'Colle-la dans une conversation Claude.'); } catch { modal({ title: 'Consigne pour Claude', body: h('textarea', { class: 'input', rows: 16, value: ClaudeTasks.instructions() }) }); } } }),
        h('button', { class: 'btn sm ghost', html: icon('folder') + 'Ouvrir le dossier', onclick: () => Bridge.call('reveal', { path: (PATHS.data || '') + '/claude-tasks.json' }) })));
    info.append(how);
    page.append(info);

    const board = h('div', { class: 'ct-board' });
    for (const c of ClaudeTasks.COLS) {
      const tasks = CT.tasks.filter((t) => ClaudeTasks.status(t) === c.key);
      const col = h('div', { class: 'ct-col' }, h('h3', { html: `<span class="dot" style="background:${colorVar(c.color)}"></span>${c.key}<span class="dim" style="margin-left:auto;font-weight:500">${tasks.length}</span>` }));
      if (!tasks.length) col.append(h('p', { class: 'dim', style: { fontSize: '12.5px', margin: '0 4px' } }, c.text));
      for (const t of tasks) {
        const pr = CT.progress[t.id] || {};
        const last = (pr.updates || [])[pr.updates ? pr.updates.length - 1 : 0];
        col.append(h('div', { class: 'ct-card', onclick: () => ClaudeTasks.open(t), html: `
          <b>${esc(t.title)}</b>
          <p>${esc(pr.needsUser && c.key === 'Attend ta réponse' ? 'Question : ' + pr.needsUser : pr.summary || t.details || '')}</p>
          ${pr.progress != null ? `<div class="progress" style="margin-bottom:8px"><i style="width:${pr.progress}%"></i></div>` : ''}
          <div class="meta"><span class="chip">${esc(t.kind)}</span><span>${esc(t.frequency)}</span>${t.priority === 'Haute' ? '<span style="color:var(--c-orange);font-weight:700">Haute</span>' : ''}${last ? `<span style="margin-left:auto">${esc(fmt.ago(last.at))}</span>` : ''}</div>` }));
      }
      if (c.key === 'À prendre') col.append(h('button', { class: 'btn sm ghost', style: { width: '100%' }, html: icon('plus') + 'Confier une tâche', onclick: () => ClaudeTasks.edit() }));
      board.append(col);
    }
    page.append(board);
    view.append(page);
  }
};

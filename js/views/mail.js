/* Plateau — courrier : écrire avec les modèles, joindre les dossiers à jour, envoyer */
'use strict';

const MAIL_MODES = [
  ['direct', 'Depuis Plateau', 'Plateau envoie le message tout seul, sans ouvrir d’autre fenêtre, avec les comptes déjà configurés dans l’app Mail du Mac.'],
  ['mailapp', 'Brouillon Mail', 'Le message s’ouvre dans Mail avec les PDF joints : tu relis et tu cliques sur Envoyer.'],
  ['smtp', 'Gmail direct', 'Plateau envoie lui-même via Gmail (mot de passe d’application gardé dans le Trousseau).'],
  ['gmail', 'Gmail web', 'Ouvre un brouillon dans Gmail sur le web. Les pièces jointes sont à ajouter à la main.']
];

const Mailer = {
  vars(p, extra = {}) {
    const s = DB.settings, c = (p && p.convocation) || {};
    const firstShoot = p && DB.events.filter((e) => e.projectId === p.id && e.type === 'Tournage').sort((a, b) => toDate(a.start) - toDate(b.start))[0];
    const date = c.date || (firstShoot && firstShoot.start) || (p && !p.startDateTBD && p.startDate) || '';
    const tbd = !date && (c.dateTBD || (p && p.startDateTBD));
    const v = Object.assign({
      projet: p ? p.title : '', type: p ? p.type.toLowerCase() : '', date: date ? fmt.dateLong(date) : tbd ? 'date à définir' : '',
      heure: c.time || (firstShoot && !firstShoot.allDay ? fmt.time(firstShoot.start) : ''), lieu: c.place || (p && p.locations[0] ? p.locations[0].name : ''),
      tenue: c.outfit || '', apporter: c.bring || '', contact: c.contact || '', infos: c.info || '',
      equipe: p ? String(p.team.length || '') : '', duree: p ? p.duration || '' : '',
      signature: [s.signature || s.senderName].filter(Boolean).join('\n')
    }, extra);
    if (!v.nom) v.nom = 'à toutes et à tous';
    return v;
  },

  /* Champ destinataires avec suggestions (contacts, équipes, figurants, lieux) */
  recipients(list, placeholder) {
    const box = h('div', { class: 'recips' });
    const inp = h('input', { placeholder });
    let sug = null, sel = 0, items = [];
    const draw = () => {
      $$('.chip', box).forEach((c) => c.remove());
      for (const a of list) box.insertBefore(h('span', { class: 'chip', title: a }, a, h('button', { type: 'button', title: 'Retirer', html: icon('x'), onclick: () => { list.splice(list.indexOf(a), 1); draw(); } })), inp);
    };
    const add = (email) => { email = email.trim().replace(/[,;]$/, ''); if (!email) return; if (!isEmail(email)) { toast('Adresse invalide', email, 'err'); return; } if (!list.includes(email)) list.push(email); inp.value = ''; closeSug(); draw(); };
    const closeSug = () => { if (sug) sug.remove(); sug = null; };
    const openSug = () => {
      closeSug();
      const q = norm(inp.value.trim()); if (!q) return;
      items = people().filter((p) => !list.includes(p.email) && norm(p.name + ' ' + p.email + ' ' + p.role + ' ' + p.src).includes(q)).slice(0, 8);
      if (!items.length) return;
      sel = 0;
      sug = h('div', { class: 'suggest' }, ...items.map((p, i) => h('button', { type: 'button', class: i === sel ? 'sel' : '', onmousedown: (e) => { e.preventDefault(); add(p.email); }, html: `<span class="grow"><b>${esc(p.name)}</b> <span class="muted">${esc(p.email)}</span><br><small class="muted">${esc([p.role, p.src].filter(Boolean).join(' · '))}</small></span>` })));
      box.append(sug);
    };
    inp.addEventListener('input', openSug);
    inp.addEventListener('blur', () => setTimeout(() => { if (inp.value.trim() && isEmail(inp.value.trim())) add(inp.value); closeSug(); }, 120));
    inp.addEventListener('keydown', (e) => {
      if (sug && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); sel = clamp(sel + (e.key === 'ArrowDown' ? 1 : -1), 0, items.length - 1); $$('button', sug).forEach((b, i) => b.classList.toggle('sel', i === sel)); }
      else if (e.key === 'Enter' || e.key === ',' || e.key === ';' || e.key === 'Tab') { if (sug && items[sel]) { e.preventDefault(); add(items[sel].email); } else if (inp.value.trim()) { e.preventDefault(); add(inp.value); } }
      else if (e.key === 'Backspace' && !inp.value && list.length) { list.pop(); draw(); }
    });
    inp.addEventListener('paste', (e) => { const t = e.clipboardData.getData('text'); if (/[,;\s]/.test(t.trim())) { e.preventDefault(); t.split(/[,;\s]+/).forEach(add); } });
    box.addEventListener('click', (e) => { if (e.target === box) inp.focus(); });
    box.append(inp); draw();
    return box;
  },

  /* Génère les PDF demandés puis envoie selon le mode choisi */
  async send(d) {
    const s = DB.settings, mode = d.mode || s.mailMode || 'direct';
    if ((mode === 'direct' || mode === 'smtp') && !Bridge.full) throw new Error('L’envoi direct fonctionne dans l’app Plateau du Bureau ou en ligne.');
    if (!d.to.length && !d.cc.length && !d.bcc.length) throw new Error('Ajoute au moins un destinataire.');
    if (!d.subject.trim()) throw new Error('Le message n’a pas d’objet.');
    const p = d.projectId ? project(d.projectId) : null;
    const attachments = d.files.map((f) => f.path).filter(Boolean);
    if (d.docs.length && p) {
      if (!Bridge.native) toast('Pièces jointes', 'Les dossiers PDF sont générés et joints dans l’app Plateau. Ici, imprime-les depuis le projet.');
      else for (const doc of d.docs) { const r = await Dossier.exportPDF(p, doc.sections, doc.title, doc.opts || {}); if (r) attachments.push(r.path); }
    }
    const msg = { to: d.to, cc: d.cc, bcc: d.bcc, subject: d.subject, body: d.body, attachments, fromName: s.senderName, from: d.from || s.senderEmail, strict: !!d.from };
    if (mode === 'direct') await Bridge.call('mailSend', msg);
    else if (mode === 'smtp') await Bridge.call('smtpSend', msg);
    else if (mode === 'gmail') { await Bridge.call('gmailWeb', msg); if (attachments.length) toast('Pense aux pièces jointes', 'Gmail web ne peut pas les recevoir automatiquement : glisse-les depuis le dossier Exports.'); }
    else await Bridge.call('mailApp', msg);
    const rec = { id: uid('mail'), projectId: d.projectId || '', to: d.to, cc: d.cc, bcc: d.bcc, subject: d.subject, body: d.body, attachments: [...d.docs.map((x) => x.title + '.pdf'), ...d.files.map((f) => f.name)], mode, sentAt: new Date().toISOString() };
    DB.mails.unshift(rec); save();
    return rec;
  }
};

Views.mail = {
  draft: null,

  /* Appelé depuis un projet : prépare un brouillon puis ouvre le courrier */
  compose(opts = {}) {
    const p = opts.projectId ? project(opts.projectId) : null;
    const tpl = DB.templates.find((t) => t.id === opts.template);
    const vars = Mailer.vars(p, opts.vars || {});
    Views.mail.draft = {
      projectId: opts.projectId || '', templateId: tpl ? tpl.id : '',
      to: (opts.to || []).slice(), cc: (opts.cc || []).slice(), bcc: (opts.bcc || []).slice(),
      subject: tpl ? fill(tpl.subject, vars) : opts.subject || '', body: tpl ? fill(tpl.body, vars) : opts.body || '',
      docs: (opts.attachDocs || []).slice(), files: [], after: opts.after || null, mode: DB.settings.mailMode, from: opts.from || '',
      vars: tpl ? Object.assign({}, vars) : null, edited: {}
    };
    Views.mail.tab = 'ecrire';
    App.go('#/courrier');
  },

  blank() { return { projectId: '', templateId: '', to: [], cc: [], bcc: [], subject: '', body: DB.settings.signature ? '\n\n' + DB.settings.signature : '', docs: [], files: [], after: null, mode: DB.settings.mailMode }; },

  tab: 'reception',
  tabs() {
    const seg = h('div', { class: 'seg big' });
    for (const [k, l, ic] of [['reception', 'Boîte de réception', 'mail'], ['ecrire', 'Écrire', 'edit']]) seg.append(h('button', { class: Views.mail.tab === k ? 'on' : '', html: icon(ic) + l, onclick: () => { Views.mail.tab = k; App.rerender(); } }));
    return seg;
  },
  render(view, params, query) {
    if (query.to) Views.mail.tab = 'ecrire';
    if (Views.mail.tab === 'reception') return Views.mail.renderInbox(view);
    if (!Views.mail.draft) Views.mail.draft = Views.mail.blank();
    const d = Views.mail.draft;
    if (query.to && !d.to.includes(query.to)) d.to.push(query.to);
    const page = h('div', { class: 'page' });
    page.append(h('div', { class: 'page-head' },
      h('div', null, h('h1', { class: 'page-title' }, 'Courrier'), h('p', { class: 'page-sub' }, 'Écris à ton équipe, aux lieux, aux loueurs et aux figurants. Les dossiers des projets sont joints dans leur dernière version au moment de l’envoi.')),
      h('div', { class: 'actions' }, Views.mail.tabs(), h('button', { class: 'btn', html: icon('plus') + 'Nouveau message', onclick: () => { Views.mail.draft = Views.mail.blank(); App.rerender(); } }))));
    const side = h('aside', { class: 'stack', style: { gap: '18px' } });
    const main = h('section', { class: 'panel' });
    page.append(h('div', { class: 'mail' }, side, main));
    view.append(page);

    /* Colonne : modèles et historique */
    const tplPanel = h('div', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h3', { class: 'sub' }, 'Modèles'), h('div', { class: 'actions' }, h('button', { class: 'btn icon sm ghost', title: 'Nouveau modèle', html: icon('plus'), onclick: () => Views.mail.editTemplate() }))));
    DB.templates.forEach((t, i) => tplPanel.append(h('div', { class: 'tpl-card' + (d.templateId === t.id ? ' sel' : ''), style: { '--tc': colorVar(['orange', 'blue', 'violet', 'lime', 'pink', 'yellow'][i % 6]) }, onclick: () => Views.mail.applyTemplate(t) },
      h('span', { class: 'tpl-ic', html: icon(/convoc|figurant/i.test(t.name) ? 'users' : /autoris/i.test(t.name) ? 'shield' : /service/i.test(t.name) ? 'clipboard' : /devis|loueur/i.test(t.name) ? 'box' : /merci/i.test(t.name) ? 'star' : /relance/i.test(t.name) ? 'bell' : /poste|propos/i.test(t.name) ? 'clap' : 'mail') }),
      h('span', { class: 'grow' }, h('b', null, t.name), h('small', null, `${Views.mail.keys(t).length} champ${Views.mail.keys(t).length > 1 ? 's' : ''} à remplir`)),
      h('button', { class: 'btn icon sm ghost', title: 'Modifier le modèle', html: icon('edit'), onclick: (e) => { e.stopPropagation(); Views.mail.editTemplate(t); } }))));
    side.append(tplPanel);
    const hist = h('div', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h3', { class: 'sub' }, 'Envoyés depuis Plateau')));
    if (!DB.mails.length) hist.append(h('p', { class: 'muted', style: { margin: 0, fontSize: '13px' } }, 'Rien pour l’instant.'));
    for (const m of DB.mails.slice(0, 25)) {
      const p = m.projectId && project(m.projectId);
      hist.append(h('div', { class: 'list-item', onclick: () => Views.mail.show(m), html: `<span class="grow"><span class="title">${esc(m.subject)}</span><span class="meta">${esc(fmt.ago(m.sentAt))} · ${esc([...m.to, ...m.cc, ...m.bcc].length + ' dest.')}${p ? ' · ' + esc(p.title) : ''}</span></span>` }));
    }
    side.append(hist);

    /* Composition */
    const tplCur = d.templateId && DB.templates.find((t) => t.id === d.templateId);
    const p0 = d.projectId && project(d.projectId);
    if (tplCur && !d.vars) d.vars = Object.assign(Mailer.vars(p0), d.edited || {});
    const projSel = h('select', { class: 'input' }, h('option', { value: '' }, 'Aucun projet'), ...DB.projects.map((p) => h('option', { value: p.id }, p.title)));
    projSel.value = d.projectId;
    projSel.addEventListener('change', () => { d.projectId = projSel.value; if (d.templateId) { const t = DB.templates.find((x) => x.id === d.templateId); if (t) Views.mail.applyTemplate(t); } });
    const mode = h('div', { class: 'seg' }, ...MAIL_MODES.map(([k, l]) => h('button', { class: d.mode === k ? 'on' : '', title: MAIL_MODES.find((m) => m[0] === k)[2], onclick: () => { d.mode = k; App.rerender(); } }, l)));
    const subj = h('input', { class: 'input', placeholder: 'Objet', value: d.subject });
    subj.addEventListener('input', () => { d.subject = subj.value; });
    const body = h('textarea', { class: 'input', rows: 14, placeholder: 'Message' }); body.value = d.body;
    body.addEventListener('input', () => { d.body = body.value; });
    let showCc = d.cc.length || d.bcc.length;
    const ccRow = h('div', { class: 'form-grid', style: { display: showCc ? '' : 'none' } }, field('Cc', Mailer.recipients(d.cc, 'Copie')), field('Cci (figurants : adresses masquées)', Mailer.recipients(d.bcc, 'Copie cachée')));

    const att = h('div', { class: 'stack', style: { gap: '6px' } });
    const drawAtt = () => {
      att.innerHTML = '';
      const p = d.projectId && project(d.projectId);
      for (const doc of d.docs) att.append(h('div', { class: 'attach', html: `${icon('file')}<span class="grow">${esc(doc.title)}.pdf <span class="muted" style="font-weight:400">${p ? '— généré depuis ' + esc(p.title) + ' à l’envoi' : '— choisis un projet'}</span></span>` },
        p ? h('button', { class: 'btn icon sm ghost', title: 'Aperçu', html: icon('eye'), onclick: () => Dossier.preview(p, doc.sections, doc.title, doc.opts || {}) }) : null,
        h('button', { class: 'btn icon sm ghost', title: 'Retirer', html: icon('x'), onclick: () => { d.docs.splice(d.docs.indexOf(doc), 1); drawAtt(); } })));
      for (const f of d.files) att.append(h('div', { class: 'attach', html: `${icon('link')}<span class="grow">${esc(f.name)} <span class="muted" style="font-weight:400">${esc(fmt.size(f.size))}</span></span>` },
        h('button', { class: 'btn icon sm ghost', title: 'Retirer', html: icon('x'), onclick: () => { d.files.splice(d.files.indexOf(f), 1); drawAtt(); } })));
    };
    drawAtt();
    const addDoc = (e) => {
      const p = d.projectId && project(d.projectId);
      if (!p) { toast('Choisis d’abord un projet', 'Les documents sont générés à partir de ses données.'); return; }
      const docs = [['Dossier de production complet', Dossier.ALL], ['Découpage technique', ['decoupage']], ['Plans au sol', ['plans']], ['Convocation figurants', ['convocation']], ['Autorisations de droit à l’image', ['droitImage']], ['Feuille de service', ['feuilleService']], ['Budget', ['budget']]];
      popMenu(e.currentTarget, docs.map(([title, sections]) => ({ label: title, icon: 'file', run: () => { d.docs.push({ title, sections, opts: sections[0] === 'feuilleService' ? { date: isoDate(p.convocation.date || new Date()) } : {} }); drawAtt(); } })));
    };
    const addFile = async () => { const files = await Bridge.call('pickFiles').catch((e) => { toast('Impossible', e.message, 'err'); return []; }); d.files.push(...(files || [])); drawAtt(); };

    const sendBtn = h('button', { class: 'btn primary', html: icon('send') + (d.mode === 'mailapp' ? 'Préparer dans Mail' : d.mode === 'gmail' ? 'Ouvrir dans Gmail' : 'Envoyer') });
    sendBtn.title = (MAIL_MODES.find((m) => m[0] === d.mode) || MAIL_MODES[0])[2];
    const direct = d.mode === 'direct' || d.mode === 'smtp';
    sendBtn.addEventListener('click', async () => {
      const left = [...new Set((String(d.subject) + d.body).match(/\{\{\s*\w+\s*\}\}/g) || [])];
      if (left.length && !(await confirmBox('Des champs sont vides', `${left.map((x) => Views.mail.LABELS[x.replace(/[{}\s]/g, '')] || x).join(', ')} : ils partiront tels quels. Envoyer quand même ?`, 'Continuer', false))) return;
      if (direct) {
        const all = [...d.to, ...d.cc, ...d.bcc];
        if (!all.length) { toast('Envoi impossible', 'Ajoute au moins un destinataire.', 'err'); return; }
        const nAtt = d.docs.length + d.files.length;
        const ok = await confirmBox('Envoyer maintenant ?', `« ${d.subject || 'Sans objet'} » à ${all.length > 3 ? all.slice(0, 3).join(', ') + ` et ${all.length - 3} autre${all.length > 4 ? 's' : ''}` : all.join(', ')}${nAtt ? ` avec ${nAtt} pièce${nAtt > 1 ? 's' : ''} jointe${nAtt > 1 ? 's' : ''}` : ''}${d.from ? ', depuis ' + d.from : ''}. Le message part tout de suite.`, 'Envoyer');
        if (!ok) return;
      }
      sendBtn.disabled = true; const label = sendBtn.innerHTML; sendBtn.innerHTML = icon('sync') + (direct ? 'Envoi…' : 'Préparation…');
      try {
        const rec = await Mailer.send(d);
        if (d.after) d.after();
        toast(direct ? 'Message envoyé' : 'Message prêt', rec.subject);
        Views.mail.draft = Views.mail.blank(); App.rerender();
      } catch (err) { toast('Envoi impossible', err.message, 'err'); sendBtn.disabled = false; sendBtn.innerHTML = label; }
    });

    const mine = Views.mail.boxes().flatMap((b) => b.emails.map((e) => [e, b.name])); let fromSel = null;
    if (mine.length > 1 && (d.mode === 'direct' || d.mode === 'mailapp')) { const se = h('select', { class: 'input' }, ...(d.from ? [] : [h('option', { value: '' }, DB.settings.senderEmail || 'Boîte principale')]), ...mine.filter(([e]) => d.from || e !== DB.settings.senderEmail).map(([e, n]) => h('option', { value: e }, n && n !== e ? n + ' (' + e + ')' : e))); se.value = d.from || ''; se.addEventListener('change', () => { d.from = se.value; }); fromSel = field('De', se); }
    main.append(
      h('div', { class: 'row', style: { gap: '12px', marginBottom: '14px', flexWrap: 'wrap', alignItems: 'center' } }, h('div', { style: { width: '240px' } }, projSel), h('span', { class: 'spacer' }), mode),
      fromSel,
      field('À', h('div', { class: 'row', style: { gap: '6px', alignItems: 'flex-start' } }, h('div', { class: 'grow', style: { flex: 1 } }, Mailer.recipients(d.to, 'Nom ou adresse')), h('button', { class: 'btn sm ghost', style: { marginTop: '6px' }, onclick: () => { showCc = !showCc; ccRow.style.display = showCc ? '' : 'none'; } }, 'Cc / Cci'))),
      ccRow,
      Views.mail.quickRecips(d),
      ...(tplCur && !d.raw ? [Views.mail.letter(d, tplCur, p0)] : [field('Objet', subj), field('Message', body)]),
      h('div', { class: 'panel-head', style: { marginTop: '6px' } }, h('h3', { class: 'sub' }, 'Pièces jointes'), h('div', { class: 'actions' },
        h('button', { class: 'btn sm', html: icon('file') + 'Document du projet', onclick: addDoc }),
        h('button', { class: 'btn sm', html: icon('upload') + 'Fichier', onclick: addFile }))),
      att,
      h('div', { class: 'mail-mode', style: { marginTop: '16px' } }, h('span', { class: 'grow', style: { flex: 1 } }, MAIL_MODES.find((m) => m[0] === d.mode)[2], DB.settings.senderEmail ? '' : ' Renseigne ton adresse dans les Réglages.'), sendBtn));
  },

  /* Raccourcis : toute l'équipe, les figurants, les lieux du projet choisi */
  /* ---------- Boîte de réception : lecture des mails de l'app Mail ---------- */
  /* Tes boîtes : une par adresse connectée dans l'app Mail, avec ton nom et ta couleur */
  boxes(all) { const S = DB.settings.mailBoxes || {}, C = ['blue', 'orange', 'lime', 'pink', 'violet', 'yellow']; return (Views.mail.box.acc || []).map((a, i) => ({ ...a, name: a.name || a.emails[0] || 'Boîte ' + (i + 1), color: C[i % 6], ...(S[a.id] || {}) })).filter((b) => all || !b.off); },
  setBox(id, v) { const S = DB.settings.mailBoxes = DB.settings.mailBoxes || {}; S[id] = Object.assign(S[id] || {}, v); save(); App.rerender(); },
  box: { acc: null, only: '', list: null, at: 0, loading: false, error: '', sel: null, filter: 'tous', q: '', read: {} },
  addrOf(from) { const m = /<([^>]+)>/.exec(from || ''); return (m ? m[1] : String(from || '')).trim().toLowerCase(); },
  nameOf(from) { const n = String(from || '').replace(/<[^>]*>/, '').replace(/"/g, '').trim(); return n || Views.mail.addrOf(from); },
  projectFor(addr) {
    if (!addr) return null;
    for (const p of DB.projects) if ([...p.team, ...p.extras, ...p.locations].some((x) => String(x.email || '').toLowerCase() === addr)) return p;
    return null;
  },
  async loadInbox(force, quiet) {
    const B = Views.mail.box;
    if (B.loading || (!force && B.list && Date.now() - B.at < 120000)) return;
    B.loading = true; B.error = ''; if (Views.mail.tab === 'reception' && App.route.name === 'mail') App.rerender();
    try { if (quiet && !(await Bridge.call('mailUp'))) { B.loading = false; return; } B.acc = await Bridge.call('mailAccounts').catch(() => []); B.list = await Bridge.call('mailInbox', { limit: 150 }); B.at = Date.now(); }
    catch (e) { if (!quiet) B.error = /indisponible/i.test(e.message) ? 'web' : e.message; }
    B.loading = false;
    if (App.route.name === 'mail' && Views.mail.tab === 'reception') App.rerender();
  },
  /* Une pastille par boîte, « Toutes » pour les mélanger */
  boxBar() {
    const B = Views.mail.box, BX = Views.mail.boxes(), n = (id) => (B.list || []).filter((m) => !m.read && !B.read[m.id] && (id ? m.acc === id : BX.some((b) => b.id === m.acc) || !BX.length)).length;
    const pick = (id) => { B.only = id; B.sel = null; App.rerender(); }, chip = (id, label, color, sub) => h('button', { class: 'mb' + (B.only === id ? ' on' : ''), style: { '--pc': color }, 'aria-pressed': String(B.only === id), onclick: () => pick(id) }, h('b', null, label), sub ? h('small', null, sub) : null, n(id) ? h('span', { class: 'num' }, String(n(id))) : null);
    const cur = BX.find((b) => b.id === B.only) || (BX.length === 1 ? BX[0] : null);
    return h('div', { class: 'mb-bar' }, ...(BX.length > 1 ? [chip('', 'Toutes', 'var(--text)')] : []), ...BX.map((b) => chip(BX.length > 1 ? b.id : '', b.name, colorVar(b.color), b.emails[0] !== b.name ? b.emails[0] : '')),
      cur ? h('button', { class: 'btn icon sm ghost', title: 'Nom et couleur de cette boîte', html: icon('edit'), onclick: () => Views.mail.editBox(cur) }) : null,
      h('button', { class: 'btn sm', html: icon('plus') + (BX.length < 2 ? 'Ajouter une 2ᵉ boîte' : 'Gérer mes boîtes'), onclick: () => Views.mail.addBox() }));
  },
  async editBox(b) { const v = await formModal({ title: 'Cette boîte', okLabel: 'Enregistrer', values: { name: b.name, color: b.color }, fields: [{ key: 'name', label: 'Nom', full: true }, { key: 'color', label: 'Couleur', type: 'select', full: true, options: [['blue', 'Bleu'], ['orange', 'Orange'], ['lime', 'Vert'], ['pink', 'Rose'], ['violet', 'Violet'], ['yellow', 'Jaune']] }] }); if (v) Views.mail.setBox(b.id, { name: String(v.name || '').trim() || b.name, color: v.color }); },
  /* Ajouter une adresse : la connexion se fait dans les réglages du Mac, Plateau ne voit jamais le mot de passe */
  /* Ajouter une boîte : la connexion se fait dans macOS, Plateau ne voit jamais le mot de passe. Il guette et l'ajoute seul */
  addBox() {
    const B = Views.mail.box, list = h('div', { class: 'mb-l' }), info = h('p', { class: 'muted', role: 'status' }), how = h('ol', { class: 'mb-how', hidden: true }), STEP = { outlook: ['Dans la fenêtre du Mac, touche « Ajouter un compte », puis « Microsoft Exchange ».', 'Écris ton adresse Outlook, puis « Se connecter » : la page Microsoft s’ouvre, connecte-toi.', 'Laisse « Mail » coché et termine. Plateau ajoute la boîte tout seul.'], autre: ['Dans la fenêtre du Mac, touche « Ajouter un compte » et choisis ton service (Google, Yahoo, iCloud…).', 'Connecte-toi, laisse « Mail » coché et termine. Plateau ajoute la boîte tout seul.'] };
    const draw = () => { list.innerHTML = ''; for (const b of Views.mail.boxes(true)) { const c = h('input', { type: 'checkbox', checked: !b.off }); c.addEventListener('change', () => Views.mail.setBox(b.id, { off: !c.checked })); list.append(h('label', { class: 'check', style: { '--pc': colorVar(b.color) } }, c, h('span', null, h('b', null, b.name), h('small', null, b.emails.join(', '))))); } };
    let had = new Set((B.acc || []).map((a) => a.id)), end = 0, kind = '', t = 0;
    const check = async (quiet) => { if (!quiet) info.textContent = 'Je regarde…'; try { const L = await Bridge.call('mailAccounts'), nw = L.filter((a) => !had.has(a.id)); B.acc = L; if (nw.length) { end = 0; had = new Set(L.map((a) => a.id)); how.hidden = true; if (kind === 'outlook' && nw.length === 1) Views.mail.setBox(nw[0].id, { name: 'Outlook', color: 'blue' }); info.textContent = 'C’est bon : ' + nw.map((a) => a.emails[0] || a.name).join(', ') + ' est ajoutée.'; draw(); Views.mail.loadInbox(true); } else if (!quiet) info.textContent = 'Pas de nouvelle boîte pour l’instant. Vérifie que « Mail » est coché pour ce compte.'; } catch (e) { info.textContent = e.message; } };
    const watch = () => { clearTimeout(t); t = setTimeout(async () => { if (!list.isConnected || Date.now() > end) return; await check(true); if (end) watch(); }, 6000); };
    const go = (k) => { kind = k; how.innerHTML = ''; how.append(...STEP[k].map((x) => h('li', null, x))); how.hidden = false; info.textContent = 'J’attends ta nouvelle boîte…'; end = Date.now() + 6e5; watch(); Bridge.call('mailAddAccount').catch((e) => toast('Impossible', e.message, 'err')); };
    draw(); modal({ title: 'Mes boîtes mail', body: h('div', null, list, h('div', { class: 'row', style: { gap: '8px', flexWrap: 'wrap', marginTop: '16px' } }, h('button', { class: 'btn primary', html: icon('mail') + 'Connecter Outlook', onclick: () => go('outlook') }), h('button', { class: 'btn', onclick: () => go('autre') }, 'Une autre adresse'), h('button', { class: 'btn ghost', onclick: () => check() }, 'Vérifier maintenant')), how, info) });
  },
  renderInbox(view) {
    const B = Views.mail.box;
    const page = h('div', { class: 'page' });
    page.append(h('div', { class: 'page-head' },
      h('div', null, h('h1', { class: 'page-title' }, 'Courrier'), h('p', { class: 'page-sub' }, 'Tes derniers mails, lus depuis l’app Mail. Range tes expéditeurs : ceux qui saoulent sortent de ta boîte.')),
      h('div', { class: 'actions' }, Views.mail.tabs(), B.list && B.list.length ? h('button', { class: 'btn', html: icon('sliders') + 'Trier', title: 'Classer tous mes expéditeurs', onclick: () => MailSort.sheet() }) : null,
        h('button', { class: 'btn', html: icon('sync') + (B.loading ? 'Chargement…' : 'Actualiser'), disabled: B.loading, onclick: () => Views.mail.loadInbox(true) }))));
    view.append(page);
    if (!B.list && !B.loading && !B.error) { Views.mail.loadInbox(); }
    if (B.error === 'web') { page.append(emptyState('La boîte de réception se lit dans l’app Plateau sur le Mac (via l’app Mail).', null)); return; }
    if (B.error) { page.append(h('div', { class: 'panel' }, h('p', { class: 'rx-warn', style: { margin: 0 } }, 'Lecture impossible : ' + B.error))); return; }
    if (!B.list) { page.append(h('div', { class: 'ib-loading' }, h('span', { class: 'ib-spin' }), 'Lecture de la boîte de réception…')); return; }

    page.append(Views.mail.boxBar());
    const BX = Views.mail.boxes(), boxOf = (m) => BX.find((b) => b.id === m.acc), hidden = new Set(Views.mail.boxes(true).filter((b) => b.off).map((b) => b.id)); if (B.only && !BX.some((b) => b.id === B.only)) B.only = '';
    const listEl = h('div', { class: 'ib-list' });
    const pane = h('section', { class: 'ib-pane' });
    const q = h('input', { class: 'input', placeholder: 'Rechercher un expéditeur, un objet…', value: B.q });
    const mineOf = (m) => !hidden.has(m.acc) && (!B.only || m.acc === B.only), FL = { tous: ['Boîte', (m) => !MailSort.pest(m)], nonlus: ['Non lus', (m) => !MailSort.pest(m) && !MailSort.seen(m)], top: ['Importants', MailSort.top], projets: ['Projets', (m) => !!Views.mail.projectFor(Views.mail.addrOf(m.from))], bof: ['Casse-couilles', MailSort.pest] }; if (!FL[B.filter]) B.filter = 'tous';
    const filt = h('div', { class: 'ms-f' }), chips = () => filt.replaceChildren(...Object.entries(FL).map(([k, [l, fn]]) => { const n = ['tous', 'projets'].includes(k) ? 0 : B.list.filter((m) => mineOf(m) && fn(m)).length; return h('button', { class: B.filter === k ? 'on' : '', 'aria-pressed': String(B.filter === k), onclick: () => { B.filter = k; draw(); } }, l, n ? h('span', null, String(n)) : null); }));
    const today = isoDate(new Date());
    const when = (d) => !d ? '' : isoDate(d) === today ? fmt.time(d) : fmt.dayMonth(d);
    function draw() {
      listEl.innerHTML = ''; chips();
      const words = norm(B.q).split(/\s+/).filter(Boolean);
      const L = B.list.filter((m) => {
        if (!mineOf(m) || !FL[B.filter][1](m)) return false;
        return words.every((w) => norm(m.from + ' ' + m.subject).includes(w));
      });
      if (B.filter === 'bof') listEl.append(...MailSort.pests(L));
      if (!L.length) listEl.append(h('p', { class: 'muted', style: { padding: '14px' } }, B.filter === 'bof' ? 'Personne ici. Ouvre un mail qui te saoule, puis touche « Casse-couilles ».' : B.filter === 'top' ? 'Aucun mail important.' : 'Aucun message.'));
      for (const m of L) {
        const p = Views.mail.projectFor(Views.mail.addrOf(m.from));
        const name = Views.mail.nameOf(m.from);
        listEl.append(h('button', { class: 'ib-item' + (B.sel && B.sel.id === m.id && B.sel.acc === m.acc ? ' on' : '') + (m.read || B.read[m.id] ? '' : ' unread'), onclick: () => open(m) },
          h('span', { class: 'ib-av', style: { '--pc': p ? colorVar(p.color) : boxOf(m) ? colorVar(boxOf(m).color) : 'var(--c-blue)' } }, name.slice(0, 1).toUpperCase()),
          h('span', { class: 'ib-main' }, h('span', { class: 'ib-row' }, h('b', null, name), h('small', null, when(m.date))), h('span', { class: 'ib-subj' }, m.subject || '(sans objet)'), p || (!B.only && BX.length > 1 && boxOf(m)) ? h('span', { class: 'ib-tags' }, !B.only && BX.length > 1 && boxOf(m) ? h('span', { class: 'ib-bx', style: { '--pc': colorVar(boxOf(m).color) } }, boxOf(m).name) : null, p ? h('span', { class: 'ib-proj', style: { '--pc': colorVar(p.color) } }, p.title) : null) : null),
          m.flagged || MailSort.of(Views.mail.addrOf(m.from)) === 'top' ? h('span', { class: 'ib-flag', title: m.flagged ? 'Signalé' : 'Expéditeur important' }) : null));
      }
    }
    async function open(m) {
      B.sel = m; B.read[m.id] = true; draw();
      const p = Views.mail.projectFor(Views.mail.addrOf(m.from));
      pane.innerHTML = '';
      const body = h('div', { class: 'ib-body' }, h('div', { class: 'ib-loading' }, h('span', { class: 'ib-spin' }), 'Ouverture…'));
      pane.append(
        h('div', { class: 'ib-head' },
          h('h2', null, m.subject || '(sans objet)'),
          h('div', { class: 'ib-from' }, h('span', { class: 'ib-av lg', style: { '--pc': p ? colorVar(p.color) : boxOf(m) ? colorVar(boxOf(m).color) : 'var(--c-blue)' } }, Views.mail.nameOf(m.from).slice(0, 1).toUpperCase()),
            h('div', null, h('b', null, Views.mail.nameOf(m.from)), h('small', null, Views.mail.addrOf(m.from) + (m.date ? ' · ' + fmt.dateLong(m.date) + ' ' + fmt.time(m.date) : ''))),
            p ? h('a', { class: 'ib-proj', href: '#/projet/' + p.id, style: { '--pc': colorVar(p.color) } }, p.title) : null),
          h('div', { class: 'ib-acts' },
            h('button', { class: 'btn sm primary', html: icon('send') + 'Répondre', onclick: () => Views.mail.compose({ from: boxOf(m) && BX.length > 1 ? boxOf(m).emails[0] || '' : '', to: [Views.mail.addrOf(m.from)], subject: /^re\s*:/i.test(m.subject) ? m.subject : 'Re: ' + (m.subject || ''), projectId: p ? p.id : '', body: DB.settings.signature ? '\n\n' + DB.settings.signature : '' }) }),
            ...MailSort.buttons(m),
            h('button', { class: 'btn sm ghost', html: icon('external') + 'Ouvrir dans Mail', onclick: () => Bridge.call('mailOpen', { id: m.id, i: m.i, acc: m.acc }).catch((e) => toast('Impossible', e.message, 'err')) }))),
        body);
      try {
        const r = await Bridge.call('mailRead', { id: m.id, i: m.i, acc: m.acc });
        if (B.sel !== m) return;
        body.innerHTML = '';
        if (r.to && r.to.length) body.append(h('p', { class: 'ib-meta' }, 'À : ' + r.to.join(', ') + (r.cc && r.cc.length ? '  ·  Cc : ' + r.cc.join(', ') : '')));
        if (r.files && r.files.length) body.append(h('div', { class: 'ib-files' }, ...r.files.map((f) => h('span', { class: 'chip', html: icon('file') + esc(f) }))));
        body.append(h('div', { class: 'ib-text' }, String(r.content || '').replace(/\n{3,}/g, '\n\n').trim() || '(message vide)'));
      } catch (e) { body.innerHTML = ''; body.append(h('p', { class: 'rx-warn' }, 'Lecture impossible : ' + e.message)); }
    }
    q.addEventListener('input', () => { B.q = q.value; draw(); });
    draw();
    const vis = B.list.filter((m) => !hidden.has(m.acc) && (!B.only || m.acc === B.only)), cur = B.sel && vis.find((m) => m.id === B.sel.id && m.acc === B.sel.acc);
    if (cur) open(cur);
    else pane.append(h('div', { class: 'ib-empty', html: `${icon('mail')}<b>${vis.length} message${vis.length > 1 ? 's' : ''}</b><span>Choisis un mail pour le lire.</span>` }));
    page.append(h('div', { class: 'ib' }, h('aside', { class: 'ib-side' }, h('div', { class: 'ib-tools' }, q, filt), listEl), pane));
  },

  /* Variables {{…}} d'un modèle, dans l'ordre */
  keys(t) { const out = []; String((t.subject || '') + '\n' + (t.body || '')).replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => { if (!out.includes(k)) out.push(k); }); return out; },
  LABELS: { nom: 'Destinataire', projet: 'Projet', type: 'Type de projet', date: 'Date', heure: 'Heure', lieu: 'Lieu', tenue: 'Tenue', apporter: 'À apporter', contact: 'Contact', infos: 'Infos', equipe: 'Équipe', duree: 'Durée', signature: 'Signature', poste: 'Poste' },

  /* Lettre à remplir : le modèle mis en page, chaque champ se complète directement dans le texte */
  letter(d, t, p) {
    const keys = Views.mail.keys(t), L = Views.mail.LABELS;
    const refresh = () => { d.subject = fill(t.subject, d.vars); d.body = fill(t.body, d.vars); };
    refresh();
    const spans = {};
    const fieldsDone = h('span', { class: 'lt-count' });
    const count = () => { const n = keys.filter((k) => String(d.vars[k] || '').trim()).length; fieldsDone.textContent = `${n}/${keys.length} champs remplis`; fieldsDone.classList.toggle('ok', n === keys.length); };
    const set = (k, v, from) => {
      d.vars[k] = v; d.edited[k] = v; refresh(); count();
      for (const el of spans[k] || []) if (el !== from) el.textContent = v;
      for (const el of sideInputs[k] || []) if (el !== from) el.value = v;
      for (const el of spans[k] || []) el.classList.toggle('empty', !String(v).trim());
    };
    const sideInputs = {};
    const fld = (k) => {
      const el = h('span', { class: 'lt-f', contenteditable: 'plaintext-only', spellcheck: 'true', 'data-label': L[k] || k, title: L[k] || k });
      el.textContent = d.vars[k] || '';
      el.classList.toggle('empty', !String(d.vars[k] || '').trim());
      el.addEventListener('input', () => set(k, el.textContent, el));
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && k !== 'signature') { e.preventDefault(); const all = [...paper.querySelectorAll('.lt-f')]; const nx = all[all.indexOf(el) + 1]; if (nx) nx.focus(); } });
      (spans[k] = spans[k] || []).push(el);
      return el;
    };
    const rich = (txt, cls) => {
      const box = h('div', { class: cls });
      let last = 0;
      String(txt || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k, i) => { box.append(document.createTextNode(txt.slice(last, i)), fld(k)); last = i + m.length; });
      box.append(document.createTextNode(String(txt || '').slice(last)));
      return box;
    };
    const s = DB.settings, today = new Date();
    const paper = h('article', { class: 'lt-paper', style: { '--pc': colorVar(p ? p.color : 'orange') } },
      h('header', { class: 'lt-head' },
        h('div', null, h('b', null, s.senderName || 'Ton nom'), h('small', null, s.senderEmail || '')),
        h('div', { class: 'lt-meta' }, p ? h('span', { class: 'lt-proj' }, p.title) : null, h('small', null, `Le ${today.getDate()} ${MONTHS[today.getMonth()]} ${today.getFullYear()}`))),
      h('div', { class: 'lt-subj' }, h('span', null, 'Objet'), rich(t.subject, 'lt-subj-t')),
      rich(t.body, 'lt-body'));
    const side = h('aside', { class: 'lt-side' }, h('div', { class: 'lt-side-h' }, h('b', null, 'Champs'), fieldsDone));
    for (const k of keys) {
      const inp = h('input', { class: 'input', placeholder: L[k] || k });
      inp.value = d.vars[k] || '';
      inp.addEventListener('input', () => set(k, inp.value, inp));
      inp.addEventListener('focus', () => { for (const el of spans[k] || []) el.classList.add('hl'); });
      inp.addEventListener('blur', () => { for (const el of spans[k] || []) el.classList.remove('hl'); });
      (sideInputs[k] = sideInputs[k] || []).push(inp);
      side.append(h('label', { class: 'field' }, h('span', null, L[k] || k), inp));
    }
    side.append(h('button', { class: 'btn sm ghost', html: icon('edit') + 'Modifier le texte librement', onclick: () => { d.raw = true; App.rerender(); } }));
    count();
    return h('div', { class: 'lt' }, paper, side);
  },

  quickRecips(d) {
    const p = d.projectId && project(d.projectId);
    if (!p) return h('span');
    const groups = [
      ['Équipe', p.team.map((t) => t.email), 'to'], ['Figurants (Cci)', p.extras.map((x) => x.email), 'bcc'], ['Lieux', p.locations.map((l) => l.email), 'to']
    ].map(([l, mails, k]) => [l, mails.filter(isEmail), k]).filter(([, m]) => m.length);
    if (!groups.length) return h('span');
    return h('div', { class: 'chips', style: { margin: '-4px 0 12px' } }, h('span', { class: 'muted', style: { fontSize: '12px', alignSelf: 'center' } }, 'Ajouter :'),
      ...groups.map(([l, mails, k]) => h('button', { class: 'chip', style: { border: 0, cursor: 'pointer' }, onclick: () => { for (const m of mails) if (!d[k].includes(m)) d[k].push(m); App.rerender(); } }, `${l} · ${mails.length}`)));
  },

  applyTemplate(t) {
    const d = Views.mail.draft; const p = d.projectId && project(d.projectId);
    const v = Object.assign(Mailer.vars(p), d.edited || {});
    Object.assign(d, { templateId: t.id, vars: v, edited: d.edited || {}, raw: false, subject: fill(t.subject, v), body: fill(t.body, v) });
    App.rerender();
  },

  show(m) {
    const p = m.projectId && project(m.projectId);
    const md = modal({ title: m.subject, size: 'lg', body: h('div', { class: 'stack', style: { gap: '10px' } },
      h('div', { class: 'muted', style: { fontSize: '13px' } }, `${fmt.dateLong(m.sentAt)} à ${fmt.time(m.sentAt)} · ${MAIL_MODES.find((x) => x[0] === m.mode)?.[1] || ''}${p ? ' · ' + p.title : ''}`),
      h('div', { style: { fontSize: '13px' } }, h('b', null, 'À : '), [...m.to].join(', ') || '—', m.cc.length ? h('span', null, h('b', null, '  Cc : '), m.cc.join(', ')) : null, m.bcc.length ? h('span', null, h('b', null, '  Cci : '), m.bcc.length + ' adresse(s)') : null),
      m.attachments.length ? h('div', { class: 'chips' }, ...m.attachments.map((a) => h('span', { class: 'chip' }, a))) : null,
      h('div', { class: 'panel', style: { whiteSpace: 'pre-wrap', fontSize: '14px' } }, m.body)),
      foot: [h('button', { class: 'btn ghost', onclick: async () => { if (await confirmBox('Effacer de l’historique ?', 'Le message reste dans ta messagerie.', 'Effacer')) { DB.mails.splice(DB.mails.indexOf(m), 1); save(); md.close(); App.rerender(); } } }, 'Effacer'),
        h('button', { class: 'btn primary', html: icon('copy') + 'Réutiliser', onclick: () => { Views.mail.draft = Object.assign(Views.mail.blank(), { projectId: m.projectId, to: m.to.slice(), cc: m.cc.slice(), bcc: m.bcc.slice(), subject: m.subject, body: m.body }); md.close(); App.rerender(); } })] });
  },

  async editTemplate(t) {
    const v = await formModal({ title: t ? 'Modifier le modèle' : 'Nouveau modèle', size: 'lg',
      fields: [{ key: 'name', label: 'Nom du modèle', required: true, full: true }, { key: 'subject', label: 'Objet', full: true }, { key: 'body', label: 'Message', type: 'textarea', rows: 12, full: true }],
      values: t ? clone(t) : { body: 'Bonjour,\n\n\n\n{{signature}}' },
      extra: h('p', { class: 'muted', style: { fontSize: '12.5px', margin: '12px 0 0' } }, 'Variables remplies depuis le projet : {{projet}} {{type}} {{date}} {{heure}} {{lieu}} {{tenue}} {{apporter}} {{contact}} {{infos}} {{equipe}} {{duree}} {{nom}} {{signature}}') });
    if (!v) return;
    if (t) Object.assign(t, { name: v.name, subject: v.subject || '', body: v.body || '' }); else DB.templates.push({ id: uid('tpl'), name: v.name, subject: v.subject || '', body: v.body || '' });
    save(); App.rerender();
  }
};

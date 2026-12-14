/* Plateau — agenda : mois, journée, rappels, synchronisation avec Calendrier (macOS) */
'use strict';

const REMINDER_OPTS = [[0, 'À l’heure'], [15, '15 min avant'], [60, '1 h avant'], [120, '2 h avant'], [1440, 'La veille'], [2880, '2 jours avant'], [10080, '1 semaine avant']];

Views.calendar = {
  month: null,
  open(e) { if (e && e.virtual) { App.go('#/projet/' + e.projectId); return; } Views.calendar.edit(DB.events.find((x) => x.id === e.id)); },
  switcher(cur) {
    const seg = h('div', { class: 'seg big' });
    for (const [k, l, ic] of [['', 'Agenda de production', 'clap'], ['planning', 'Planning de présence', 'users']]) seg.append(h('button', { class: cur === k ? 'on' : '', html: icon(ic) + l, onclick: () => App.go('#/agenda' + (k ? '?vue=' + k : '')) }));
    return seg;
  },
  render(view, params, query) {
    if (query.vue === 'planning') { setTimeout(() => App.go('#/personnel')); return; }
    const sel = query.d ? toDate(query.d) : new Date();
    if (!Views.calendar.month || query.d) Views.calendar.month = new Date(sel.getFullYear(), sel.getMonth(), 1);
    const month = Views.calendar.month;
    const selKey = isoDate(sel);
    const page = h('div', { class: 'page' });
    const go = (delta) => { Views.calendar.month = new Date(month.getFullYear(), month.getMonth() + delta, 1); App.rerender(); };
    page.append(h('div', { class: 'page-head' },
      h('div', null, h('h1', { class: 'page-title' }, `${MONTHS[month.getMonth()][0].toUpperCase() + MONTHS[month.getMonth()].slice(1)} ${month.getFullYear()}`),
        h('p', { class: 'page-sub' }, 'Tournages, deadlines, livraisons, rendez-vous.' + (DB.settings.calendarName ? ` Synchronisé avec « ${DB.settings.calendarName} ».` : ''))),
      h('div', { class: 'actions' },
        h('div', { class: 'seg' }, h('button', { title: 'Mois précédent', onclick: () => go(-1), html: icon('left') }), h('button', { onclick: () => { Views.calendar.month = null; App.go('#/agenda'); App.rerender(); } }, 'Aujourd’hui'), h('button', { title: 'Mois suivant', onclick: () => go(1), html: icon('right') })),
        h('button', { class: 'btn', html: icon('download') + 'Exporter .ics', onclick: () => Views.calendar.exportICS() }),
        h('button', { class: 'btn', html: icon('clock') + 'Deadline', onclick: () => Views.calendar.edit({ type: 'Deadline', allDay: true, start: selKey }) }),
        h('button', { class: 'btn primary', html: icon('plus') + 'Événement', onclick: () => Views.calendar.edit({ start: selKey + 'T09:00' }) }))));

    /* Grille du mois (lundi en premier) */
    const evs = allEvents();
    const first = new Date(month); const offset = (first.getDay() + 6) % 7; first.setDate(1 - offset);
    const cal = h('div', { class: 'cal' }, ...['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'].map((d) => h('div', { class: 'dow' }, d)));
    const today = isoDate(new Date());
    for (let i = 0; i < 42; i++) {
      const d = new Date(first); d.setDate(first.getDate() + i);
      if (i === 35 && d.getMonth() !== month.getMonth()) break;
      const key = isoDate(d);
      const dayEvs = evs.filter((e) => key >= isoDate(e.start) && key <= isoDate(e.end || e.start));
      const cell = h('div', { class: 'day' + (d.getMonth() !== month.getMonth() ? ' out' : '') + (key === today ? ' today' : '') + (key === selKey ? ' sel' : ''), onclick: () => App.go('#/agenda?d=' + key), ondblclick: () => Views.calendar.edit({ start: key + 'T09:00' }) }, h('span', { class: 'n' }, String(d.getDate())));
      for (const e of dayEvs.slice(0, 3)) cell.append(h('div', { class: 'pill', title: e.title, style: { background: colorVar(e._project ? e._project.color : EVENT_COLORS[e.type] || 'sand') }, onclick: (ev) => { ev.stopPropagation(); Views.calendar.open(e); } }, (e.allDay ? '' : fmt.time(e.start) + ' ') + e.title));
      if (dayEvs.length > 3) cell.append(h('div', { class: 'more' }, `+ ${dayEvs.length - 3}`));
      cal.append(cell);
    }

    /* Journée sélectionnée + à venir */
    const side = h('aside', { class: 'stack', style: { gap: '16px' } });
    const dayEvs = evs.filter((e) => selKey >= isoDate(e.start) && selKey <= isoDate(e.end || e.start));
    const dayPanel = h('div', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h3', { class: 'sub' }, fmt.dateLong(sel)), h('div', { class: 'actions' }, h('button', { class: 'btn icon sm ghost', title: 'Ajouter', html: icon('plus'), onclick: () => Views.calendar.edit({ start: selKey + 'T09:00' }) }))));
    if (!dayEvs.length) dayPanel.append(h('p', { class: 'muted', style: { margin: 0, fontSize: '13px' } }, 'Rien ce jour-là. Double-clique sur une case pour ajouter.'));
    for (const e of dayEvs) dayPanel.append(Views.calendar.evRow(e));
    side.append(dayPanel);
    const up = upcomingEvents(30).filter((e) => isoDate(e.start) > selKey).slice(0, 8);
    if (up.length) {
      const upPanel = h('div', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h3', { class: 'sub' }, 'Ensuite')));
      for (const e of up) upPanel.append(Views.calendar.evRow(e, true));
      side.append(upPanel);
    }
    page.append(h('div', { class: 'cal-layout' }, cal, side));
    view.append(page);
  },

  evRow(e, withDate) {
    const synced = !!e.calUid;
    return h('div', { class: 'ev', onclick: () => Views.calendar.open(e), html: `<span class="bar" style="background:${colorVar(e._project ? e._project.color : EVENT_COLORS[e.type] || 'sand')}"></span><span class="t">${withDate ? esc(fmt.dayMonth(e.start)) : e.allDay ? 'Journée' : fmt.time(e.start)}</span><span class="grow" style="flex:1;min-width:0"><b>${esc(e.title)}</b><br><span class="muted" style="font-size:12px">${esc([e.type, e._project && e._project.title, e.location].filter(Boolean).join(' · '))}</span></span>${synced ? `<span title="Dans Calendrier" class="muted">${icon('sync')}</span>` : ''}` });
  },

  edit(e) {
    const isNew = !e || !e.id || !DB.events.includes(e);
    const d = Object.assign({ id: uid('ev'), title: '', type: 'Tournage', projectId: '', start: isoLocal(new Date()), end: '', allDay: false, location: '', notes: '', reminders: [DB.settings.defaultReminder ?? 60] }, e ? clone(e) : {});
    if (!d.end) d.end = d.allDay ? isoDate(d.start) : isoLocal(new Date(toDate(d.start).getTime() + 2 * 36e5));
    const grid = h('div', { class: 'form-grid' });
    const startInp = h('input', { class: 'input' }), endInp = h('input', { class: 'input' });
    const setTypes = () => { const t = d.allDay ? 'date' : 'datetime-local'; startInp.type = t; endInp.type = t; startInp.value = d.allDay ? isoDate(d.start) : isoLocal(d.start); endInp.value = d.allDay ? isoDate(d.end) : isoLocal(d.end); };
    startInp.addEventListener('change', () => { const old = toDate(d.start), len = toDate(d.end) - old; d.start = startInp.value; if (len >= 0) { const ne = new Date(toDate(d.start).getTime() + len); d.end = d.allDay ? isoDate(ne) : isoLocal(ne); endInp.value = d.end; } });
    endInp.addEventListener('change', () => { d.end = endInp.value; });
    setTypes();
    const typeSel = input(d, 'type', { type: 'select', options: EVENT_TYPES });
    grid.append(
      field('Titre', input(d, 'title', { placeholder: 'Ex. Tournage — jour 1' }), 'full'),
      field('Type', typeSel),
      field('Projet', input(d, 'projectId', { type: 'select', options: [['', 'Aucun'], ...DB.projects.map((p) => [p.id, p.title])] })),
      field('Début', startInp), field('Fin', endInp),
      field('', input(d, 'allDay', { type: 'check', checkLabel: 'Toute la journée' }, () => { if (d.allDay) { d.start = isoDate(d.start); d.end = isoDate(d.end); } else { d.start = isoDate(d.start) + 'T09:00'; d.end = isoDate(d.end) + 'T11:00'; } setTypes(); }), 'full'),
      field('Lieu', input(d, 'location', { placeholder: 'Adresse ou nom du lieu' }), 'full'),
      field('Notes', input(d, 'notes', { type: 'textarea', rows: 3 }), 'full'));
    const rem = h('div', { class: 'chips' });
    const drawRem = () => { rem.innerHTML = ''; for (const [m, l] of REMINDER_OPTS) { const on = d.reminders.includes(m); rem.append(h('button', { type: 'button', class: 'chip' + (on ? ' solid' : ''), style: { border: 0, cursor: 'pointer', '--cc': 'var(--c-lime)' }, onclick: () => { d.reminders = on ? d.reminders.filter((x) => x !== m) : [...d.reminders, m].sort((a, b) => a - b); drawRem(); } }, l)); } };
    drawRem();
    grid.append(field('Rappels', rem, 'full'));

    const commit = () => {
      if (!d.title.trim()) { toast('Il manque un titre', '', 'err'); return null; }
      if (toDate(d.end) < toDate(d.start)) d.end = d.start;
      let ev = isNew ? null : e;
      if (ev) Object.assign(ev, d); else { ev = d; DB.events.push(ev); }
      save(); return ev;
    };
    const foot = [];
    if (!isNew) foot.push(h('button', { class: 'btn ghost danger', style: { marginRight: 'auto' }, onclick: async () => {
      if (!(await confirmBox('Supprimer cet événement ?', d.title + (e.calUid ? ' — il sera aussi retiré de Calendrier.' : '')))) return;
      if (e.calUid) Bridge.call('calendarDelete', { uid: e.calUid, calendar: DB.settings.calendarName }).catch(() => {});
      DB.events.splice(DB.events.indexOf(e), 1); save(); m.close(); App.rerender();
    } }, 'Supprimer'));
    foot.push(
      h('button', { class: 'btn', html: icon('sync') + (e && e.calUid ? 'Mettre à jour dans Calendrier' : 'Ajouter à Calendrier'), onclick: async () => { const ev = commit(); if (!ev) return; m.close(); await Views.calendar.sync(ev); App.rerender(); } }),
      h('button', { class: 'btn primary', onclick: () => { const ev = commit(); if (!ev) return; m.close(); if (ev.calUid) Views.calendar.sync(ev, true); App.rerender(); toast(isNew ? 'Événement ajouté' : 'Événement modifié', ev.title); } }, 'Enregistrer'));
    const m = modal({ title: isNew ? 'Nouvel événement' : 'Événement', body: grid, foot, size: 'lg', tile: `<span class="tile round" style="--tc:var(--c-blue)">${icon('calendar')}</span>` });
  },

  /* Envoie un événement vers Calendrier (app) ou télécharge un .ics (navigateur) */
  async sync(ev, quiet) {
    try {
      const p = ev.projectId && project(ev.projectId);
      const payload = Object.assign({}, ev, { title: ev.title + (p && !ev.title.includes(p.title) ? ` — ${p.title}` : '') });
      const r = await Bridge.call('calendarUpsert', { event: payload, calendar: DB.settings.calendarName || '' });
      if (r && r.uid) { ev.calUid = r.uid; save(); }
      if (!quiet) toast(r && r.ics ? 'Fichier .ics téléchargé' : 'Ajouté à Calendrier', ev.title);
      return true;
    } catch (err) { if (!quiet) toast('Synchronisation impossible', err.message, 'err'); return false; }
  },

  async syncMany(evs) {
    if (!evs.length) return;
    if (!Bridge.native) { Bridge.call('openICS', { ics: ICS.build(evs), filename: 'plateau.ics' }); toast('Fichier .ics téléchargé', 'Ouvre-le pour l’importer dans ton calendrier.'); return; }
    let ok = 0; for (const e of evs) if (await Views.calendar.sync(DB.events.find((x) => x.id === e.id) || e, true)) ok++;
    toast(`${ok} événement${ok > 1 ? 's' : ''} dans Calendrier`, DB.settings.calendarName || 'calendrier par défaut');
    App.rerender();
  },

  exportICS() {
    Bridge.call('openICS', { ics: ICS.build(DB.events), filename: 'plateau-agenda.ics' });
    if (!Bridge.native) toast('Fichier .ics téléchargé', `${DB.events.length} événements`);
  }
};

/* ---------- Planning de présence : qui est là, quel jour ---------- */
const PRESENCE = [['Présent', 'lime', 'P'], ['Tournage', 'orange', 'T'], ['Télétravail', 'blue', 'TT'], ['Absent', 'pink', 'A'], ['Congé', 'violet', 'C']];
Views.personnel = { render: (view, params, query) => Views.presence.render(view, params, query) };
Views.presence = {
  start: null, month: null, mode: 'mois', draft: {},
  /* Brouillon : les changements attendent une confirmation (récap) avant d'être enregistrés */
  val(k) { const d = Views.presence.draft; return k in d ? (d[k] || undefined) : DB.presence.cells[k]; },
  setDraft(k, v) { const d = Views.presence.draft; if ((v || undefined) === DB.presence.cells[k]) delete d[k]; else d[k] = v || null; Views.presence.bar(); },
  pendingCount() { return Object.keys(Views.presence.draft).length; },
  bar() {
    const n = Views.presence.pendingCount(), el = document.getElementById('pr-pending'); if (!el) return;
    el.classList.toggle('on', n > 0);
    el.querySelector('b').textContent = n + (n > 1 ? ' changements en attente' : ' changement en attente');
  },
  pendingBar() {
    const el = h('div', { id: 'pr-pending', class: 'pr-pending' }, h('span', { class: 'dot' }), h('b'),
      h('button', { class: 'btn ghost sm', onclick: () => { Views.presence.draft = {}; App.rerender(); } }, 'Annuler'),
      h('button', { class: 'btn primary sm', html: icon('check') + 'Vérifier et confirmer', onclick: () => Views.presence.review() }));
    queueMicrotask(() => Views.presence.bar());
    return el;
  },
  dayLabel(key) { const [y, m, d] = key.split('-').map(Number), x = new Date(y, m - 1, d); return `${DAYS_S[x.getDay()]} ${d} ${MONTHS_S[x.getMonth()]}`; },
  changes() {
    const P = DB.presence, out = [];
    for (const [k, to] of Object.entries(Views.presence.draft)) {
      const [pid, day] = k.split('|'), x = P.people.find((p) => p.id === pid); if (!x) continue;
      out.push({ pid, name: x.name, day, from: P.cells[k] || null, to: to || null });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name) || a.day.localeCompare(b.day));
  },
  smsText(person, list) {
    const first = (person.name || '').trim().split(/\s+/)[0];
    const lines = list.map((c) => `• ${Views.presence.dayLabel(c.day)} : ${c.to || 'retiré du planning'}${c.from ? ' (au lieu de ' + c.from + ')' : ''}`);
    return `Salut ${first} ! Ton planning a été mis à jour :\n${lines.join('\n')}\n— Plateau`;
  },
  /* Récapitulatif avant enregistrement + choix des personnes à prévenir par SMS */
  review() {
    const P = DB.presence, all = Views.presence.changes();
    if (!all.length) { toast('Aucun changement en attente'); return; }
    const by = new Map(); for (const c of all) { if (!by.has(c.pid)) by.set(c.pid, []); by.get(c.pid).push(c); }
    const notify = {}; const body = h('div', { class: 'pr-recap' });
    body.append(h('p', { class: 'muted', style: { margin: '0 0 14px' } }, `${all.length} changement${all.length > 1 ? 's' : ''} pour ${by.size} personne${by.size > 1 ? 's' : ''}. Vérifie avant d’enregistrer.`));
    let okBtn;
    const label = () => { const n = Object.values(notify).filter(Boolean).length; okBtn.innerHTML = icon(n ? 'send' : 'check') + (n ? `Confirmer et prévenir (${n})` : 'Confirmer'); };
    for (const [pid, list] of by) {
      const x = P.people.find((p) => p.id === pid);
      notify[pid] = !!x.phone;
      const cb = h('input', { type: 'checkbox' }); cb.checked = notify[pid]; cb.disabled = !x.phone;
      cb.onchange = () => { notify[pid] = cb.checked; label(); };
      body.append(h('div', { class: 'pr-rc' },
        h('div', { class: 'pr-rc-head' }, h('span', { class: 'pr-av', style: { '--pc': colorVar(x.color) } }, (x.name || '?').trim().slice(0, 1).toUpperCase()), h('b', { class: 'grow' }, x.name),
          h('label', { class: 'pr-rc-sms' + (x.phone ? '' : ' off'), title: x.phone ? 'Envoyer un SMS à ' + x.phone : 'Ajoute son numéro pour le prévenir' }, cb, h('span', { html: icon('phone') }), x.phone ? 'Prévenir · ' + x.phone : 'Pas de numéro')),
        h('ul', null, ...list.map((c) => h('li', null, h('span', { class: 'd' }, Views.presence.dayLabel(c.day)),
          h('span', { class: 'from' }, c.from || '—'), h('span', { class: 'arr', html: icon('right') }), h('span', { class: 'to', style: { '--sc': colorVar((PRESENCE.find((y) => y[0] === c.to) || ['', 'gray'])[1]) } }, c.to || 'Effacé')))),
        x.phone ? h('details', { class: 'pr-rc-msg' }, h('summary', null, 'Voir le SMS'), h('pre', null, Views.presence.smsText(x, list))) : null));
    }
    okBtn = h('button', { class: 'btn primary', onclick: () => { m.close(); Views.presence.commit(all, by, notify); } });
    const m = modal({ title: 'Confirmer les changements', size: 'lg', body, tile: `<span class="tile round" style="--tc:var(--c-lime)">${icon('check')}</span>`,
      foot: [h('button', { class: 'btn ghost danger', style: { marginRight: 'auto' }, onclick: () => { Views.presence.draft = {}; m.close(); App.rerender(); toast('Changements annulés'); } }, 'Tout annuler'),
        h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Continuer à modifier'), okBtn] });
    label();
  },
  async commit(all, by, notify) {
    const P = DB.presence; P.log = P.log || [];
    for (const c of all) { const k = c.pid + '|' + c.day; if (c.to) P.cells[k] = c.to; else delete P.cells[k]; }
    Views.presence.draft = {};
    const entry = { id: uid('pl'), at: new Date().toISOString(), changes: all, sms: [] };
    P.log.unshift(entry); P.log.length = Math.min(P.log.length, 300);
    save(); App.rerender(); toast('Planning enregistré', `${all.length} changement${all.length > 1 ? 's' : ''}`);
    const targets = [...by].filter(([pid]) => notify[pid]);
    if (!targets.length) return;
    let ok = 0;
    for (const [pid, list] of targets) {
      const x = P.people.find((p) => p.id === pid);
      try { const r = await Bridge.call('smsSend', { to: x.phone, text: Views.presence.smsText(x, list) }); entry.sms.push({ pid, name: x.name, ok: true, via: r && r.via }); ok++; }
      catch (e) { entry.sms.push({ pid, name: x.name, ok: false, err: e.message }); }
    }
    save(); App.rerender();
    toast(ok === targets.length ? 'Notifications envoyées' : 'Certaines notifications ont échoué', `${ok}/${targets.length} SMS`, ok === targets.length ? '' : 'err');
  },
  logEntry(e, compact) {
    const names = [...new Set((e.changes || []).map((c) => c.name))];
    const sms = (e.sms || []), okN = sms.filter((s) => s.ok).length;
    const head = h('div', { class: 'pl-head' }, h('span', { class: 'pl-time', title: fmt.dateLong(e.at) + ' ' + new Date(e.at).toTimeString().slice(0, 5) }, fmt.ago(e.at)),
      h('b', null, e.note || `${e.changes.length} changement${e.changes.length > 1 ? 's' : ''}`), e.note ? null : h('span', { class: 'muted' }, names.join(', ')),
      sms.length ? h('span', { class: 'pl-sms' + (okN < sms.length ? ' err' : ''), html: icon('phone') + `${okN}/${sms.length}` }) : null);
    if (compact) return h('div', { class: 'pl-item' }, head);
    return h('div', { class: 'pl-item' }, head, (e.changes || []).length ? h('ul', null, ...e.changes.map((c) => h('li', null, h('b', null, c.name), ' · ', Views.presence.dayLabel(c.day), ' : ', h('span', { class: 'muted' }, c.from || '—'), ' → ', c.to || 'effacé'))) : null,
      sms.filter((s) => !s.ok).length ? h('p', { class: 'pl-err' }, 'SMS non envoyé : ' + sms.filter((s) => !s.ok).map((s) => s.name).join(', ')) : null);
  },
  history() {
    const P = DB.presence, log = P.log || [];
    let who = '';
    const list = h('div', { class: 'pl-list' });
    const draw = () => { list.innerHTML = ''; const items = log.filter((e) => !who || (e.changes || []).some((c) => c.pid === who) || e.pid === who); if (!items.length) list.append(h('p', { class: 'muted' }, 'Aucune modification enregistrée.')); for (const e of items) list.append(Views.presence.logEntry(e)); };
    const sel = h('select', { class: 'input', style: { maxWidth: '240px', marginBottom: '12px' }, onchange: () => { who = sel.value; draw(); } }, h('option', { value: '' }, 'Tout le monde'), ...P.people.map((x) => h('option', { value: x.id }, x.name)));
    draw();
    modal({ title: 'Historique du planning', size: 'lg', body: h('div', null, sel, list), tile: `<span class="tile round" style="--tc:var(--c-blue)">${icon('clock')}</span>` });
  },
  feed() {
    const log = DB.presence.log || [];
    const box = h('div', { class: 'pr-feed' }, h('div', { class: 'pr-feed-h' }, h('span', { class: 'live' }), h('b', null, 'Dernières modifications'),
      h('button', { class: 'btn ghost sm', html: icon('clock') + 'Historique', onclick: () => Views.presence.history() })));
    if (!log.length) box.append(h('p', { class: 'muted', style: { margin: '4px 0 0', fontSize: '13px' } }, 'Rien pour l’instant : chaque changement confirmé apparaîtra ici.'));
    for (const e of log.slice(0, 3)) box.append(Views.presence.logEntry(e, true));
    return box;
  },
  /* Les « il y a X min » se mettent à jour tout seuls */
  tick() { const t = setInterval(() => { const f = document.querySelector('.pr-feed'); if (!f) return; f.replaceWith(Views.presence.feed()); }, 30000); return () => clearInterval(t); },
  modeSeg() {
    const seg = h('div', { class: 'seg' });
    for (const [k, l] of [['mois', 'Calendrier'], ['tableau', 'Tableau']]) seg.append(h('button', { class: Views.presence.mode === k ? 'on' : '', onclick: () => { Views.presence.mode = k; App.rerender(); } }, l));
    return seg;
  },
  render(view) {
    if (Views.presence.mode === 'tableau') return Views.presence.renderTable(view);
    const P = DB.presence;
    if (!Views.presence.month) { const d = new Date(); Views.presence.month = new Date(d.getFullYear(), d.getMonth(), 1); }
    const month = Views.presence.month;
    const go = (n) => { Views.presence.month = new Date(month.getFullYear(), month.getMonth() + n, 1); App.rerender(); };
    const page = h('div', { class: 'page' });
    page.append(h('div', { class: 'page-head' },
      h('div', null, h('h1', { class: 'page-title' }, `${MONTHS[month.getMonth()][0].toUpperCase() + MONTHS[month.getMonth()].slice(1)} ${month.getFullYear()}`),
        h('p', { class: 'page-sub' }, 'Planning du personnel : qui est là, quel jour. Clique un jour pour régler la présence de chacun.')),
      h('div', { class: 'actions' }, Views.presence.modeSeg(),
        h('div', { class: 'seg' }, h('button', { title: 'Mois précédent', onclick: () => go(-1), html: icon('left') }), h('button', { onclick: () => { Views.presence.month = null; App.rerender(); } }, 'Aujourd’hui'), h('button', { title: 'Mois suivant', onclick: () => go(1), html: icon('right') })),
        h('button', { class: 'btn primary', html: icon('plus') + 'Personne', onclick: () => Views.presence.addPerson() }))));
    page.append(Views.presence.feed(), Views.presence.pendingBar());
    const crew = h('div', { class: 'pc-crew' });
    for (const x of P.people) crew.append(h('div', { class: 'pc-person', style: { '--pc': colorVar(x.color) }, title: 'Voir la fiche', onclick: () => Views.presence.card(x) }, h('span', { class: 'pr-av' }, (x.name || '?').trim().slice(0, 1).toUpperCase()), h('span', null, h('b', null, x.name), x.role ? h('small', null, x.role) : null),
      h('span', { class: 'pc-phone' + (x.phone ? ' on' : ''), title: x.phone ? x.phone + (x.email ? ' · ' + x.email : '') : 'Pas de numéro', html: icon('phone') })));
    crew.append(h('div', { class: 'pc-legend' }, ...PRESENCE.map(([l, c]) => h('span', { style: { '--pc': colorVar(c) } }, h('i'), l))));
    page.append(crew);
    if (!P.people.length) { page.append(emptyState('Ajoute les personnes de l’équipe pour suivre leurs présences.', 'Ajouter une personne', () => Views.presence.addPerson())); view.append(page); return Views.presence.tick(); }
    const today = isoDate(new Date());
    const shoots = allEvents().filter((e) => e.type === 'Tournage');
    const V = Views.presence.val, D = Views.presence.draft;
    const first = new Date(month); first.setDate(1 - ((first.getDay() + 6) % 7));
    const cal = h('div', { class: 'pc-cal' }, ...['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'].map((d) => h('div', { class: 'dow' }, d)));
    for (let i = 0; i < 42; i++) {
      const d = new Date(first); d.setDate(first.getDate() + i);
      if (i === 35 && d.getMonth() !== month.getMonth()) break;
      const key = isoDate(d);
      const sh = shoots.find((e) => key >= isoDate(e.start) && key <= isoDate(e.end || e.start));
      const here = P.people.map((x) => [x, V(x.id + '|' + key)]).filter(([, v]) => v);
      const pend = P.people.some((x) => (x.id + '|' + key) in D);
      const onSite = here.filter(([, v]) => v === 'Présent' || v === 'Tournage').length;
      cal.append(h('button', { class: 'pc-day' + (d.getMonth() !== month.getMonth() ? ' out' : '') + (key === today ? ' today' : '') + ([0, 6].includes(d.getDay()) ? ' we' : '') + (sh ? ' has-shoot' : '') + (pend ? ' pending' : ''), onclick: () => Views.presence.day(d) },
        h('div', { class: 'pc-top' }, h('span', { class: 'n' }, String(d.getDate())), onSite ? h('span', { class: 'pc-cnt', title: 'Sur place' }, String(onSite)) : null),
        sh ? h('div', { class: 'pc-shoot', title: sh.title, html: icon('clap') + `<span>${esc(sh.title)}</span>` }) : null,
        h('div', { class: 'pc-avs' }, ...here.map(([x, v]) => { const st = PRESENCE.find((y) => y[0] === v) || PRESENCE[0]; return h('span', { class: 'pc-av st-' + slugify(v), style: { '--pc': colorVar(x.color), '--sc': colorVar(st[1]) }, title: `${x.name} · ${v}` }, (x.name || '?').trim().slice(0, 1).toUpperCase()); }))));
    }
    page.append(cal);
    view.append(page);
    return Views.presence.tick();
  },

  /* Une journée : la présence de chacun en un clic */
  day(d) {
    const P = DB.presence, key = isoDate(d);
    const body = h('div', { class: 'pc-dlist' });
    const draw = () => {
      body.innerHTML = '';
      for (const x of P.people) {
        const k = x.id + '|' + key, cur = Views.presence.val(k);
        const seg = h('div', { class: 'pc-states' });
        for (const [l, c] of PRESENCE) seg.append(h('button', { class: cur === l ? 'on' : '', style: { '--sc': colorVar(c) }, onclick: () => { Views.presence.setDraft(k, cur === l ? null : l); draw(); } }, l));
        body.append(h('div', { class: 'pc-drow' + (k in Views.presence.draft ? ' changed' : '') }, h('span', { class: 'pr-av', style: { '--pc': colorVar(x.color) } }, (x.name || '?').trim().slice(0, 1).toUpperCase()), h('div', { class: 'grow' }, h('b', null, x.name), x.role ? h('small', null, x.role) : null), seg));
      }
    };
    draw();
    const m = modal({ title: fmt.dateLong(d), size: 'lg', body, tile: `<span class="tile round" style="--tc:var(--c-pink)">${icon('users')}</span>`,
      onClose: () => App.rerender(),
      foot: [
        h('button', { class: 'btn ghost', style: { marginRight: 'auto' }, onclick: () => { for (const x of P.people) Views.presence.setDraft(x.id + '|' + key, null); draw(); } }, 'Tout effacer'),
        h('button', { class: 'btn', onclick: () => { for (const x of P.people) Views.presence.setDraft(x.id + '|' + key, 'Présent'); draw(); } }, 'Tout le monde présent'),
        h('button', { class: 'btn primary', onclick: () => { m.close(); if (Views.presence.pendingCount()) Views.presence.review(); } }, 'Valider')] });
  },

  renderTable(view) {
    const P = DB.presence;
    if (!Views.presence.start) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); Views.presence.start = d; }
    const st = Views.presence.start, N = 14;
    const days = Array.from({ length: N }, (_, i) => { const d = new Date(st); d.setDate(st.getDate() + i); return d; });
    const end = days[N - 1];
    const go = (n) => { const d = new Date(st); d.setDate(d.getDate() + n); Views.presence.start = d; App.rerender(); };
    const page = h('div', { class: 'page' });
    page.append(h('div', { class: 'page-head' },
      h('div', null, h('h1', { class: 'page-title' }, `${st.getDate()} ${MONTHS_S[st.getMonth()]} → ${end.getDate()} ${MONTHS_S[end.getMonth()]}`),
        h('p', { class: 'page-sub' }, 'Qui est là, quel jour. Clique une case pour changer : présent, tournage, télétravail, absent, congé.')),
      h('div', { class: 'actions' }, Views.presence.modeSeg(),
        h('div', { class: 'seg' }, h('button', { title: 'Semaine précédente', onclick: () => go(-7), html: icon('left') }), h('button', { onclick: () => { Views.presence.start = null; App.rerender(); } }, 'Cette semaine'), h('button', { title: 'Semaine suivante', onclick: () => go(7), html: icon('right') })),
        h('button', { class: 'btn primary', html: icon('plus') + 'Personne', onclick: () => Views.presence.addPerson() }))));
    page.append(Views.presence.feed(), Views.presence.pendingBar());

    const legend = h('div', { class: 'pr-legend' }, ...PRESENCE.map(([l, c, a]) => h('span', { style: { '--pc': colorVar(c) } }, h('i', null, a), l)));
    page.append(legend);
    if (!P.people.length) {
      page.append(emptyState('Ajoute les personnes de l’équipe pour suivre leurs présences.', 'Ajouter une personne', () => Views.presence.addPerson()));
      view.append(page); return Views.presence.tick();
    }
    const V = Views.presence.val, SD = Views.presence.setDraft;
    const today = isoDate(new Date());
    const shoots = allEvents().filter((e) => e.type === 'Tournage');
    const grid = h('div', { class: 'pr-grid', style: { '--n': N } });
    grid.append(h('div', { class: 'pr-corner' }));
    for (const d of days) {
      const k = isoDate(d), sh = shoots.find((e) => k >= isoDate(e.start) && k <= isoDate(e.end || e.start));
      grid.append(h('div', { class: 'pr-day' + (k === today ? ' today' : '') + ([0, 6].includes(d.getDay()) ? ' we' : ''), title: sh ? 'Tournage : ' + sh.title : '' }, h('small', null, DAYS_S[d.getDay()]), h('b', null, String(d.getDate())), sh ? h('i', { class: 'pr-shoot' }) : null));
    }
    for (const person of P.people) {
      grid.append(h('div', { class: 'pr-name', style: { '--pc': colorVar(person.color) } },
        h('span', { class: 'pr-av' }, (person.name || '?').trim().slice(0, 1).toUpperCase()),
        h('div', { class: 'pr-name-t', title: 'Voir la fiche', onclick: () => Views.presence.card(person) }, h('b', null, person.name), person.role ? h('small', null, person.role) : null),
        h('button', { class: 'btn icon sm ghost', title: 'Modifier', html: icon('more'), onclick: (e) => popMenu(e.currentTarget, [
          { label: 'Modifier', icon: 'edit', run: () => Views.presence.addPerson(person) },
          { label: 'Toute la période : présent', icon: 'check', run: () => { days.forEach((d) => { if (![0, 6].includes(d.getDay())) SD(person.id + '|' + isoDate(d), 'Présent'); }); App.rerender(); } },
          '-',
          { label: 'Retirer du planning', icon: 'trash', danger: true, run: () => Views.presence.remove(person) }
        ]) })));
      for (const d of days) {
        const key = person.id + '|' + isoDate(d);
        const cell = h('button', { class: 'pr-cell' + (isoDate(d) === today ? ' today' : '') + ([0, 6].includes(d.getDay()) ? ' we' : '') });
        const paint = () => { cell.classList.toggle('changed', key in Views.presence.draft); const v = V(key), s = PRESENCE.find((x) => x[0] === v); cell.textContent = s ? s[2] : ''; cell.title = `${person.name} · ${fmt.dateLong(d)} · ${v || 'non renseigné'}`; cell.style.setProperty('--pc', s ? colorVar(s[1]) : 'transparent'); cell.classList.toggle('set', !!s); };
        cell.onclick = () => { const i = PRESENCE.findIndex((x) => x[0] === V(key)); const nx = PRESENCE[i + 1]; SD(key, nx ? nx[0] : null); paint(); counts(); };
        cell.oncontextmenu = (e) => { e.preventDefault(); popMenu(cell, [...PRESENCE.map(([l]) => ({ label: l, run: () => { SD(key, l); paint(); counts(); } })), '-', { label: 'Effacer', run: () => { SD(key, null); paint(); counts(); } }]); };
        paint(); grid.append(cell);
      }
    }
    grid.append(h('div', { class: 'pr-name pr-total' }, h('b', null, 'Sur place')));
    const tots = days.map((d) => { const c = h('div', { class: 'pr-tot' }); grid.append(c); return [isoDate(d), c]; });
    function counts() { for (const [k, c] of tots) { const n = P.people.filter((x) => ['Présent', 'Tournage'].includes(V(x.id + '|' + k))).length; c.textContent = n ? String(n) : '–'; } }
    counts();
    page.append(h('div', { class: 'pr-wrap' }, grid));
    view.append(page);
    return Views.presence.tick();
  },
  /* Fiche employé : coordonnées, présences du mois, modifier ; retirer en petit */
  card(x) {
    const P = DB.presence, now = new Date(), ym = isoDate(now).slice(0, 7);
    const cnt = PRESENCE.map(([l, c]) => [l, c, Object.entries(P.cells).filter(([k, v]) => k.startsWith(x.id + '|' + ym) && v === l).length]).filter(([, , n]) => n);
    const line = (ic, label, val, href) => h('div', { class: 'ec-line' + (val ? '' : ' empty') }, h('span', { class: 'ec-ic', html: icon(ic) }),
      h('div', { class: 'grow' }, h('small', null, label), val ? (href ? h('a', { href, onclick: (e) => { e.preventDefault(); Bridge.call('openURL', { url: href }).catch(() => { location.href = href; }); } }, val) : h('b', null, val)) : h('span', { class: 'muted' }, 'Non renseigné')),
      val ? h('button', { class: 'btn icon sm ghost', title: 'Copier', html: icon('copy'), onclick: () => { navigator.clipboard?.writeText(val); toast('Copié', val); } }) : null);
    const rm = h('button', { class: 'ec-remove', onclick: async () => { if (await Views.presence.remove(x)) m.close(); } }, 'Retirer du planning');
    const body = h('div', { class: 'ec' },
      h('div', { class: 'ec-head', style: { '--pc': colorVar(x.color) } }, h('span', { class: 'ec-av' }, (x.name || '?').trim().slice(0, 1).toUpperCase()),
        h('div', null, h('h3', null, x.name), h('span', { class: 'muted' }, x.role || 'Poste non précisé'))),
      line('phone', 'Téléphone · notifications SMS', x.phone, x.phone ? 'tel:' + String(x.phone).replace(/[^\d+]/g, '') : ''),
      line('mail', 'Adresse mail', x.email, x.email ? 'mailto:' + x.email : ''),
      h('div', { class: 'ec-month' }, h('small', null, 'Ce mois-ci'), cnt.length ? h('div', { class: 'ec-chips' }, ...cnt.map(([l, c, n]) => h('span', { style: { '--sc': colorVar(c) } }, h('i'), `${l} · ${n} j`))) : h('span', { class: 'muted' }, 'Aucune présence saisie')),
      rm);
    const m = modal({ title: 'Fiche employé', body, size: 'sm', tile: `<span class="tile round" style="--tc:${colorVar(x.color)}">${icon('user')}</span>`,
      foot: [h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Fermer'), h('button', { class: 'btn primary', html: icon('edit') + 'Modifier', onclick: () => { m.close(); Views.presence.addPerson(x); } })] });
  },
  async remove(person) {
    const P = DB.presence;
    if (!(await confirmBox('Retirer ' + person.name + ' du planning ?', 'Ses présences seront effacées.', 'Retirer'))) return false;
    P.people.splice(P.people.indexOf(person), 1);
    for (const k of Object.keys(P.cells)) if (k.startsWith(person.id + '|')) delete P.cells[k];
    for (const k of Object.keys(Views.presence.draft)) if (k.startsWith(person.id + '|')) delete Views.presence.draft[k];
    (P.log = P.log || []).unshift({ id: uid('pl'), at: new Date().toISOString(), pid: person.id, note: person.name + ' retiré du planning', changes: [], sms: [] });
    save(); App.rerender(); toast('Retiré du planning', person.name);
    return true;
  },
  async addPerson(person) {
    const names = [...new Set([...DB.projects.flatMap((p) => p.team.map((t) => t.name)), ...DB.contacts.map((c) => c.name)].filter(Boolean))].filter((n) => !DB.presence.people.some((x) => x.name === n && x !== person));
    const v = await formModal({ title: person ? 'Modifier' : 'Ajouter au planning', tile: `<span class="tile round" style="--tc:var(--c-lime)">${icon('users')}</span>`, okLabel: person ? 'Enregistrer' : 'Ajouter',
      fields: [{ key: 'name', label: 'Nom', required: true, full: true, placeholder: names.length ? 'Ex. ' + names.slice(0, 2).join(', ') : 'Prénom Nom', list: names }, { key: 'role', label: 'Poste', placeholder: 'Ex. Chef op' }, { key: 'color', label: 'Couleur', type: 'select', options: COLORS },
        { key: 'phone', label: 'Téléphone (notifications SMS)', type: 'tel', placeholder: '06 12 34 56 78' }, { key: 'email', label: 'Adresse mail', type: 'email', placeholder: 'prenom@exemple.fr' }],
      values: person ? { name: person.name, role: person.role, color: person.color, phone: person.phone || '', email: person.email || '' } : { color: COLORS[DB.presence.people.length % COLORS.length] }});
    if (!v) return;
    const t = DB.projects.flatMap((p) => p.team).find((t) => t.name === v.name);
    if (t) { if (!v.role) v.role = t.role || ''; if (!v.phone && t.phone) v.phone = t.phone; if (!v.email && t.email) v.email = t.email; }
    if (v.phone && String(v.phone).replace(/[^\d]/g, '').length < 9) { toast('Numéro incomplet', 'Vérifie le numéro de ' + v.name, 'err'); }
    if (person) Object.assign(person, v); else { const np = Object.assign({ id: uid('pp') }, v); DB.presence.people.push(np); (DB.presence.log = DB.presence.log || []).unshift({ id: uid('pl'), at: new Date().toISOString(), pid: np.id, note: v.name + ' ajouté au planning', changes: [], sms: [] }); }
    save(); App.rerender();
  }
};

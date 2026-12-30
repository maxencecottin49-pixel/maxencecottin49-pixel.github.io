/* Plateau — Feuille de service : une par journée de tournage, pré-remplie depuis le projet, puis PDF */
'use strict';

const CS_SECTIONS = [['horaires', 'Horaires'], ['meteo', 'Météo & soleil'], ['lieu', 'Lieu & accès'], ['sequences', 'Séquences du jour'], ['comediens', 'Comédiens'],
  ['equipe', 'Équipe'], ['figurants', 'Figurants'], ['besoins', 'Matériel & besoins spéciaux'], ['urgence', 'Contacts d’urgence'], ['notes', 'Notes']];

/* ---- Découpage horaire : temps estimé de chaque plan (mise en place + tournage), modifiable ---- */
function csEstimate(s, prev) {
  let setup;
  if (!prev) setup = 30;                                                            // première installation
  else if (prev.scene !== s.scene) setup = prev.place !== s.place || prev.intExt !== s.intExt ? 45 : 30;   // nouveau décor / nouvelle lumière
  else if (prev.value !== s.value || prev.angle !== s.angle || prev.movement !== s.movement) setup = 15;   // nouvel axe
  else setup = 5;
  const v = s.value || '', m = s.movement || '';
  let shoot = /ensemble|général/i.test(v) ? 20 : /Insert|coupe/i.test(v) ? 8 : 15;
  if (/Travelling|Dolly/i.test(m)) shoot += 15; else if (/Grue|Jib|Drone/i.test(m)) shoot += 20; else if (/Gimbal|Steadicam/i.test(m)) shoot += 10; else if (/Panoramique|Tilt|Zoom|Épaule/i.test(m)) shoot += 5;
  if (s.dialogue) shoot += Math.min(20, Math.round(String(s.dialogue).length / 60) * 2);   // texte à faire passer
  const d = Number(s.duration) || 0; if (d) shoot += Math.round((d * 8) / 60);                  // ~8 prises
  if ((s.cast || []).length > 2) shoot += 5;
  return { setup, shoot, total: Math.max(5, Math.round((setup + shoot) / 5) * 5) };
}
const csMin = (hm) => (/^\d\d:\d\d$/.test(hm || '') ? Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3)) : null);
const csFmt = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const csLen = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + pad(m % 60) : ''}` : `${m} min`);
function csSchedule(p, c) {
  if (!c.dur || typeof c.dur !== 'object') c.dur = {};
  const shots = [];
  for (const q of p.sequences) if ((c.seqs || []).includes(q.id)) for (const s of p.shots) if (s.scene === q.num) shots.push([q, s]);
  const t0 = csMin(c.pat) ?? 540, lunchLen = Number(c.lunchLen) || 60;
  let L = csMin(c.lunch); if (L != null && L < t0) L += 1440;   // tournage de nuit : le repas passe minuit
  let t = t0, prev = null, ate = L == null;
  const rows = [];
  for (const [q, s] of shots) {
    const est = csEstimate(s, prev), dur = c.dur[s.id] ?? est.total;
    if (!ate && (t >= L || t + dur / 2 > L)) { rows.push({ lunch: true, start: t, dur: lunchLen }); t += lunchLen; ate = true; }
    rows.push({ q, s, start: t, dur, est, edited: c.dur[s.id] != null });
    t += dur; prev = s;
  }
  let W = csMin(c.wrap); if (W != null && W <= t0) W += 1440;
  return { rows, end: t, wrap: W, total: t - t0 };
}

function csShootEvents(p) { return DB.events.filter((e) => e.projectId === p.id && e.type === 'Tournage').sort((a, b) => toDate(a.start) - toDate(b.start)); }
const csHM = (d) => { d = toDate(d); return d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : ''; };
const csAdd = (hm, min) => { if (!/^\d\d:\d\d$/.test(hm || '')) return ''; const [a, b] = hm.split(':').map(Number), t = (a * 60 + b + min + 1440) % 1440; return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; };

/* Nouvelle feuille : la prochaine date de tournage sans feuille, ses horaires, son lieu et ses séquences */
function callsheetNew(p, date) {
  ensureSequences(p);
  const evs = csShootEvents(p), have = new Set((p.callsheets || []).map((c) => c.date));
  const ev = date ? evs.find((e) => isoDate(e.start) === date) : evs.find((e) => !have.has(isoDate(e.start)) && daysUntil(e.start) >= 0) || evs.find((e) => !have.has(isoDate(e.start)));
  const d = date || (ev ? isoDate(ev.start) : isoDate(new Date()));
  // le début dans l'agenda est l'heure d'arrivée ; une journée entière laisse les heures à fixer
  const rdv = !ev ? '09:00' : ev.allDay ? '' : csHM(ev.start), wrap = !ev ? '18:00' : ev.allDay ? '' : csHM(ev.end || ev.start), pat = csAdd(rdv, 60), inDay = (t) => rdv && wrap && (wrap > rdv ? t > rdv && t < wrap : t > rdv || t < wrap);
  const loc = (ev && p.locations.find((l) => l.name && (ev.location || '').toLowerCase().includes(l.name.toLowerCase()))) || p.locations[0];
  const seqs = p.sequences.filter((q) => !loc || !q.place || norm(q.place).includes(norm(loc.name).split(' ')[0]) || norm(loc.name).includes(norm(q.place))).map((q) => q.id);
  const sh = { id: uid('cs'), date: d, day: ev ? evs.indexOf(ev) + 1 : '', days: evs.length || '', label: ev ? ev.title : '',
    rdv, hmc: csAdd(rdv, 15), pat, lunch: inDay('13:00') ? '13:00' : inDay('20:00') ? '20:00' : '', wrap,
    weather: '', locId: loc ? loc.id : '', address: loc ? loc.address || '' : ev ? ev.location || '' : '', meet: loc ? loc.meet || '' : '', parking: loc ? loc.access || '' : '', hospital: '',
    seqs: seqs.length ? seqs : p.sequences.map((q) => q.id), cast: [], crew: [], gear: '', special: '',
    urgence: 'Urgences : 112 · SAMU : 15 · Pompiers : 18 · Police : 17', prodPhone: '', notes: '', hide: [] };
  sh.cast = csCastFor(p, sh);
  sh.crew = p.team.map((t) => ({ id: uid('c'), name: t.name, role: t.role, phone: t.phone, call: sh.rdv }));
  return sh;
}
// personnages des plans du jour (garde les noms déjà saisis)
function csCastFor(p, sh, keep = []) {
  const roles = [];
  for (const s of p.shots) { const q = p.sequences.find((x) => x.num === s.scene); if (q && sh.seqs.includes(q.id)) for (const c of s.cast || []) if (c && !roles.includes(c)) roles.push(c); }
  return roles.map((r) => Object.assign({ id: uid('k'), role: r, name: '', pickup: '', hmc: sh.hmc, pat: sh.pat, costume: '' }, keep.find((k) => k.role === r) || {}));
}

/* ---------- Onglet Production › Feuille de service ---------- */
Views.project.tabs.feuille = function (body, p) {
  if (!Array.isArray(p.callsheets)) p.callsheets = [];
  ensureSequences(p);
  const ch = () => save(p);
  const q = App.query();
  let cur = p.callsheets.find((c) => c.id === q.cs) || p.callsheets[0];
  const top = h('div', { class: 'cs-top' });
  const ed = h('div', { class: 'cs-ed' });
  body.append(top, ed);
  const open = (c) => { cur = c; drawTop(); drawEd(); };
  function drawTop() {
    top.innerHTML = '';
    top.append(h('div', { class: 'cs-days' },
      ...p.callsheets.slice().sort((a, b) => (a.date < b.date ? -1 : 1)).map((c) => h('button', { class: 'cs-day' + (c === cur ? ' on' : ''), onclick: () => open(c) },
        h('b', null, c.day ? `Jour ${c.day}${c.days ? '/' + c.days : ''}` : 'Journée'), h('small', null, c.date ? fmt.date(c.date) : 'Sans date'))),
      h('button', { class: 'cs-day add', onclick: () => { const c = callsheetNew(p); p.callsheets.push(c); ch(); open(c); }, html: icon('plus') + '<b>Nouvelle journée</b><small>pré-remplie</small>' })),
    h('span', { class: 'spacer' }),
    cur ? h('div', { class: 'row' },
      h('button', { class: 'btn', html: icon('copy') + 'Dupliquer', onclick: () => { const c = Object.assign(clone(cur), { id: uid('cs'), date: '', day: '' }); p.callsheets.push(c); ch(); open(c); toast('Journée dupliquée', 'Choisis sa date'); } }),
      h('button', { class: 'btn icon ghost', title: 'Supprimer cette feuille', html: icon('trash'), onclick: async () => { if (!(await confirmBox('Supprimer cette feuille de service ?', 'Les autres journées restent.'))) return; p.callsheets = p.callsheets.filter((c) => c !== cur); ch(); open(p.callsheets[0]); } }),
      h('button', { class: 'btn', html: icon('send') + 'Fiche récap', title: 'L’essentiel à envoyer à l’équipe', onclick: () => Recap.open({ p, c: cur, ev: csShootEvents(p).find((e) => isoDate(e.start) === cur.date) || null }) }),
      h('button', { class: 'btn', html: icon('eye') + 'Aperçu', onclick: () => Dossier.preview(p, ['feuilleService'], 'Feuille de service', { date: cur.date, sheet: cur }) }),
      h('button', { class: 'btn primary', html: icon('download') + 'PDF', onclick: async () => { try { const r = await Dossier.exportPDF(p, ['feuilleService'], 'Feuille de service', { date: cur.date, sheet: cur }); if (r) { toast('PDF prêt', r.name); Bridge.call('reveal', { path: r.path }); } } catch (e) { toast('PDF impossible', e.message, 'err'); } } })) : null);
  }
  function drawEd() {
    ed.innerHTML = '';
    if (!cur) {
      ed.append(h('div', { class: 'empty-state' }, h('b', null, 'Aucune feuille de service'), h('p', { class: 'dim' }, 'Crée une journée : Plateau reprend la date de tournage, les horaires, le lieu, les séquences, les comédiens et l’équipe. Tu complètes, puis tu génères le PDF.'),
        h('button', { class: 'btn primary', html: icon('plus') + 'Nouvelle journée', onclick: () => { const c = callsheetNew(p); p.callsheets.push(c); ch(); open(c); } })));
      return;
    }
    const c = cur;
    c.hide = c.hide || [];
    const up = () => { ch(); drawTop(); };
    const f = (l, k, o = {}, cls = '') => field(l, input(c, k, o, up), cls);
    const card = (key, title, ...kids) => {
      const off = c.hide.includes(key);
      const tg = h('label', { class: 'cs-show', title: 'Afficher sur la feuille' }, h('input', { type: 'checkbox', checked: !off, onchange: (e) => { c.hide = e.target.checked ? c.hide.filter((x) => x !== key) : [...c.hide, key]; ch(); drawEd(); } }), 'Sur la feuille');
      return h('section', { class: 'panel cs-card' + (off ? ' off' : '') }, h('div', { class: 'cs-h' }, h('h3', null, title), tg), off ? null : h('div', { class: 'cs-b' }, ...kids));
    };
    // En-tête
    const head = h('section', { class: 'panel cs-card cs-head' }, h('div', { class: 'form-grid' },
      f('Date', 'date', { type: 'date' }), f('Jour', 'day', { type: 'number', min: 1 }), f('Sur', 'days', { type: 'number', min: 1 }), f('Intitulé de la journée', 'label', { placeholder: 'Ex. Bar — scènes de nuit' }, 'full'),
      f('Téléphone production / régie', 'prodPhone', { type: 'tel' })));
    const loc = p.locations.find((l) => l.id === c.locId);
    const sun = h('div', { class: 'cs-sun dim' });
    const paintSun = () => {
      const l = p.locations.find((x) => x.id === c.locId);
      if (!l || !Geo.ok(l) || !c.date) { sun.textContent = 'Lever / coucher du soleil : choisis un lieu placé sur la carte.'; return; }
      const t = Sun.times(c.date, l.geo.lat, l.geo.lon);
      c.sun = t.rise ? `Lever ${Sun.hm(t.rise)} · coucher ${Sun.hm(t.set)} · lumière dorée ${Sun.hm(t.goldPm)}` : '';
      sun.textContent = c.sun || '';
    };
    paintSun();
    const meteoBtn = h('button', { class: 'btn sm', html: icon('sun') + 'Météo prévue', onclick: async () => {
      const l = p.locations.find((x) => x.id === c.locId);
      if (!l || !Geo.ok(l)) { toast('Lieu sans coordonnées', 'Place le lieu sur la carte dans Lieux & repérages.', 'err'); return; }
      try {
        const u = `https://api.open-meteo.com/v1/forecast?latitude=${l.geo.lat}&longitude=${l.geo.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&timezone=auto&start_date=${c.date}&end_date=${c.date}`;
        const j = JSON.parse(Bridge.native ? await Bridge.call('fetchText', { url: u }) : await (await fetch(u)).text());
        const dd = j.daily; if (!dd || !dd.time || !dd.time.length) throw new Error('Prévision disponible à 16 jours maximum');
        const W = { 0: 'Ciel clair', 1: 'Plutôt dégagé', 2: 'Partiellement nuageux', 3: 'Couvert', 45: 'Brouillard', 48: 'Brouillard givrant', 51: 'Bruine', 53: 'Bruine', 55: 'Bruine forte', 61: 'Pluie faible', 63: 'Pluie', 65: 'Forte pluie', 71: 'Neige faible', 73: 'Neige', 75: 'Forte neige', 80: 'Averses', 81: 'Averses', 82: 'Fortes averses', 95: 'Orage', 96: 'Orage et grêle', 99: 'Orage et grêle' };
        c.weather = `${W[dd.weather_code[0]] || 'Variable'}, ${Math.round(dd.temperature_2m_min[0])}–${Math.round(dd.temperature_2m_max[0])} °C, pluie ${dd.precipitation_probability_max[0] ?? '?'} %, vent ${Math.round(dd.wind_speed_10m_max[0])} km/h`;
        ch(); drawEd();
      } catch (e) { toast('Météo indisponible', e.message, 'err'); }
    } });
    const locSel = h('select', { class: 'input' }, h('option', { value: '' }, '— Choisir un lieu —'), ...p.locations.map((l) => h('option', { value: l.id }, l.name || 'Lieu')));
    locSel.value = c.locId || '';
    locSel.addEventListener('change', () => { const l = p.locations.find((x) => x.id === locSel.value); c.locId = locSel.value; if (l) { c.address = l.address || ''; c.parking = l.access || c.parking; c.meet = l.meet || c.meet; } ch(); drawEd(); });
    const mapsQ = (what) => Bridge.call('openURL', { url: 'https://maps.apple.com/?q=' + encodeURIComponent(what) });
    // Séquences
    const seqBox = h('div', { class: 'cs-seqs' }, ...p.sequences.map((sq) => {
      const n = p.shots.filter((s) => s.scene === sq.num).length;
      return h('label', { class: 'cs-seq' + (c.seqs.includes(sq.id) ? ' on' : '') }, h('input', { type: 'checkbox', checked: c.seqs.includes(sq.id), onchange: (e) => { c.seqs = e.target.checked ? [...c.seqs, sq.id] : c.seqs.filter((x) => x !== sq.id); c.cast = csCastFor(p, c, c.cast); ch(); drawEd(); } }),
        h('b', null, String(sq.num)), h('span', null, sq.name || 'Séquence ' + sq.num), h('small', { class: 'dim' }, [sq.intExt, sq.place, sq.dayNight].filter(Boolean).join(' · ') + ` · ${n} plan${n > 1 ? 's' : ''}`));
    }));
    // Découpage horaire
    const dtBox = h('div', { class: 'cs-dt' });
    function paintDT() {
      dtBox.innerHTML = '';
      const S = csSchedule(p, c);
      if (!S.rows.length) { dtBox.append(h('p', { class: 'dim' }, 'Coche les séquences du jour : leurs plans s’enchaînent ici avec un horaire.')); return; }
      const list = h('div', { class: 'cs-dt-rows' });
      let lastQ = null;
      for (const r of S.rows) {
        if (r.lunch) {
          const ll = h('input', { class: 'input cs-dt-min', type: 'number', min: 15, step: 15, value: r.dur, title: 'Durée du repas' });
          ll.addEventListener('change', () => { c.lunchLen = Math.max(15, Number(ll.value) || 60); ch(); paintDT(); });
          list.append(h('div', { class: 'cs-dt-row lunch' }, h('b', { class: 'cs-dt-t' }, csFmt(r.start)), h('span', { class: 'cs-dt-d' }, 'Repas'), h('label', { class: 'cs-dt-dur' }, ll, h('small', null, 'min'))));
          continue;
        }
        if (r.q !== lastQ) { list.append(h('div', { class: 'cs-dt-seq' }, `Séq. ${r.q.num}`, h('span', null, ' · ' + (r.q.name || '') + (r.q.place ? ' — ' + r.q.place : '')))); lastQ = r.q; }
        const inp = h('input', { class: 'input cs-dt-min' + (r.edited ? ' edited' : ''), type: 'number', min: 5, step: 5, value: r.dur, title: `Estimation : ${r.est.setup} min de mise en place + ${r.est.shoot} min de tournage = ${r.est.total} min` });
        inp.addEventListener('change', () => { const v = Math.round(Number(inp.value)); if (v > 0) c.dur[r.s.id] = v; else delete c.dur[r.s.id]; ch(); paintDT(); });
        list.append(h('div', { class: 'cs-dt-row' + (r.edited ? ' edited' : '') },
          h('b', { class: 'cs-dt-t' }, csFmt(r.start)), h('span', { class: 'cs-dt-n' }, `${r.s.scene}.${r.s.number}`),
          h('span', { class: 'cs-dt-d' }, h('span', null, r.s.description || '—'), h('small', { class: 'dim' }, [r.s.value, r.s.movement, r.s.lens ? r.s.lens + ' mm' : ''].filter(Boolean).join(' · '))),
          h('label', { class: 'cs-dt-dur' }, inp, h('small', null, 'min')),
          r.edited ? h('button', { class: 'btn icon sm ghost', title: `Revenir à l’estimation (${r.est.total} min)`, html: icon('rotate'), onclick: () => { delete c.dur[r.s.id]; ch(); paintDT(); } }) : h('span', { class: 'cs-dt-est', title: `${r.est.setup} min de mise en place + ${r.est.shoot} min de tournage` }, 'estimé')));
      }
      const over = S.wrap != null ? S.end - S.wrap : 0;
      dtBox.append(list, h('div', { class: 'cs-dt-foot' + (over > 0 ? ' over' : '') },
        h('span', null, h('b', null, `Fin estimée ${csFmt(S.end)}`), ` · ${csLen(S.total)} de tournage` + (S.wrap != null ? (over > 0 ? ` · ${csLen(over)} de plus que la fin prévue` : over < 0 ? ` · ${csLen(-over)} de marge` : ' · pile à l’heure') : '')),
        h('span', { class: 'spacer' }),
        Object.keys(c.dur).length ? h('button', { class: 'btn sm ghost', html: icon('sync') + 'Tout réestimer', onclick: () => { c.dur = {}; ch(); paintDT(); } }) : null,
        S.wrap !== S.end ? h('button', { class: 'btn sm', title: 'La fin prévue prend la fin estimée', onclick: () => { c.wrap = csFmt(S.end); ch(); drawEd(); } }, 'Caler la fin prévue') : null));
    }
    paintDT();
    const upT = () => { up(); paintDT(); };
    const grid = (rows, columns, newRow, addLabel) => Grid({ rows, columns, onChange: ch, newRow, addLabel, fit: true });
    ed.append(head,
      h('div', { class: 'cs-cols' },
        h('div', { class: 'stack' },
          card('horaires', 'Horaires', h('div', { class: 'cs-times' },
            ...[['RDV équipe', 'rdv'], ['HMC', 'hmc'], ['Prêt à tourner', 'pat'], ['Repas', 'lunch'], ['Fin prévue', 'wrap']].map(([l, k]) => h('label', { class: 'cs-time' }, h('small', null, l), input(c, k, { type: 'time' }, upT))))),
          card('meteo', 'Météo & soleil', h('div', { class: 'row' }, input(c, 'weather', { placeholder: 'Ex. Couvert, 8–12 °C, pluie 40 %' }, up), meteoBtn), sun),
          card('lieu', 'Lieu & accès', h('div', { class: 'form-grid' }, field('Lieu', locSel, 'full'), f('Adresse', 'address', {}, 'full'), f('Point de rendez-vous', 'meet'), f('Parking / accès', 'parking'),
            field('Hôpital le plus proche', h('div', { class: 'row' }, input(c, 'hospital', { placeholder: 'Nom, adresse, téléphone' }, up), h('button', { class: 'btn sm', title: 'Chercher sur Plans', html: icon('pin'), onclick: () => mapsQ('hôpital urgences ' + (c.address || (loc && loc.name) || '')) })), 'full'))),
          card('besoins', 'Matériel & besoins spéciaux', f('Matériel particulier', 'gear', { type: 'textarea', rows: 3, placeholder: 'Ex. Steadicam, machine à fumée, 2 HMI 1,8 kW' }), f('Besoins spéciaux', 'special', { type: 'textarea', rows: 3, placeholder: 'Véhicules, cascades, effets, animaux, mineurs, régie, cantine…' })),
          card('urgence', 'Contacts d’urgence', f('Numéros', 'urgence', { type: 'textarea', rows: 2 })),
          card('notes', 'Notes', f('Notes pour l’équipe', 'notes', { type: 'textarea', rows: 3, placeholder: 'Consignes, tenue, sécurité, rappel du silence plateau…' }))),
        h('div', { class: 'stack' },
          card('sequences', 'Séquences du jour', p.sequences.length ? seqBox : h('p', { class: 'dim' }, 'Ajoute des séquences dans le découpage.')),
          card('dt', 'Découpage horaire', h('p', { class: 'dim cs-dt-hint' }, 'Temps estimé pour chaque plan (mise en place + prises) : change les minutes d’un plan, les horaires suivants se recalent.'), dtBox),
          card('comediens', 'Comédiens', grid(c.cast, [{ key: 'role', label: 'Rôle', width: '22%' }, { key: 'name', label: 'Comédien·ne' }, { key: 'pickup', label: 'Pick-up', type: 'time', width: '13%' }, { key: 'hmc', label: 'HMC', type: 'time', width: '13%' }, { key: 'pat', label: 'PAT', type: 'time', width: '13%' }, { key: 'costume', label: 'Costume' }],
            () => ({ id: uid('k'), role: '', name: '', pickup: '', hmc: c.hmc, pat: c.pat, costume: '' }), 'Ajouter un comédien')),
          card('equipe', 'Équipe', grid(c.crew, [{ key: 'role', label: 'Poste', width: '28%' }, { key: 'name', label: 'Nom' }, { key: 'phone', label: 'Téléphone', width: '24%' }, { key: 'call', label: 'Convocation', type: 'time', width: '16%' }],
            () => ({ id: uid('c'), role: '', name: '', phone: '', call: c.rdv }), 'Ajouter une personne'),
            h('button', { class: 'btn sm ghost', html: icon('sync') + 'Reprendre l’équipe du projet', onclick: () => { c.crew = p.team.map((t) => Object.assign({ id: uid('c'), name: t.name, role: t.role, phone: t.phone, call: c.rdv }, (c.crew.find((x) => x.name === t.name) || {}).call ? { call: c.crew.find((x) => x.name === t.name).call } : {})); ch(); drawEd(); } })),
          card('figurants', 'Figurants', p.extras.length ? h('p', { class: 'dim' }, `${p.extras.length} figurant${p.extras.length > 1 ? 's' : ''} repris de l’onglet Figurants (convocation, costume).`) : h('p', { class: 'dim' }, 'Aucun figurant dans le projet.'),
            h('a', { href: `#/projet/${p.id}/figurants` }, 'Ouvrir les figurants')))),
      h('div', { class: 'cs-admin panel' }, h('h3', null, 'Dossier administratif'),
        h('p', { class: 'dim' }, `${p.permits.filter((x) => x.status === 'Obtenue').length}/${p.permits.length} autorisations obtenues · ${p.extras.filter((x) => x.imageRights).length}/${p.extras.length} droits à l’image signés`),
        h('div', { class: 'row wrap' },
          h('a', { class: 'btn sm', href: `#/projet/${p.id}/production`, html: icon('shield') + 'Autorisations & équipe' }),
          h('button', { class: 'btn sm', html: icon('file') + 'Droits à l’image (PDF)', onclick: () => Dossier.preview(p, ['droitImage'], 'Autorisations de droit à l’image') }),
          h('button', { class: 'btn sm', html: icon('file') + 'Dossier de demande d’autorisation', onclick: () => Dossier.preview(p, ['couverture', 'presentation', 'planning', 'lieux', 'plans'], 'Dossier de demande d’autorisation') }))));
  }
  drawTop(); drawEd();
};

/* ---------- PDF ---------- */
function callsheetHTML(p, c) {
  const e = esc, nl = (s) => e(s).replace(/\n/g, '<br>');
  const show = (k) => !(c.hide || []).includes(k);
  const T = (cols, rows) => `<table><thead><tr>${cols.map((x) => `<th>${e(x)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}" class="empty">—</td></tr>`}</tbody></table>`;
  const loc = p.locations.find((l) => l.id === c.locId);
  const seqs = p.sequences.filter((q) => (c.seqs || []).includes(q.id));
  const times = [['RDV équipe', c.rdv], ['HMC', c.hmc], ['Prêt à tourner', c.pat], ['Repas', c.lunch], ['Fin prévue', c.wrap]];
  let out = `<section class="cs"><div class="cs-band"><div><small>Feuille de service</small><h1>${e(p.title)}</h1>${c.label ? `<p>${e(c.label)}</p>` : ''}</div>
    <div class="cs-date"><b>${c.day ? `Jour ${e(c.day)}${c.days ? ' / ' + e(c.days) : ''}` : ''}</b><span>${e(c.date ? fmt.dateLong(c.date) : '')}</span></div></div>
    <div class="cs-meta">${[['Réalisation', p.director], ['Production', p.producer || p.client], ['Contact production', c.prodPhone]].filter((x) => x[1]).map(([k, v]) => `<span><small>${k}</small>${e(v)}</span>`).join('')}</div>`;
  if (show('horaires')) out += `<div class="cs-times">${times.map(([k, v], i) => `<div class="${i === 2 ? 'key' : ''}"><small>${k}</small><b>${e(v || '—')}</b></div>`).join('')}</div>`;
  const side = [];
  if (show('meteo') && (c.weather || c.sun)) side.push(`<div><h4>Météo & soleil</h4><p>${e(c.weather || '')}${c.weather && c.sun ? '<br>' : ''}${e(c.sun || '')}</p></div>`);
  if (show('lieu')) side.push(`<div><h4>Lieu</h4><p><b>${e(loc ? loc.name : '')}</b>${c.address ? '<br>' + e(c.address) : ''}</p>${c.meet ? `<p><small>Rendez-vous</small> ${e(c.meet)}</p>` : ''}${c.parking ? `<p><small>Accès / parking</small> ${nl(c.parking)}</p>` : ''}${c.hospital ? `<p><small>Hôpital</small> ${e(c.hospital)}</p>` : ''}</div>`);
  if (show('urgence') && c.urgence) side.push(`<div class="urg"><h4>Urgences</h4><p>${nl(c.urgence)}</p></div>`);
  if (side.length) out += `<div class="cs-grid">${side.join('')}</div>`;
  if (show('sequences')) {
    out += '<h3>Découpage technique du jour</h3>';
    const S = csSchedule(p, c), timed = show('dt');
    const cols = [...(timed ? ['Heure'] : []), 'Plan', 'Action', 'Personnages', 'Accessoires & costumes', 'Cadre', ...(timed ? ['Durée'] : [])];
    let buf = [], lastQ = null;
    const flush = () => { if (buf.length) out += T(cols, buf); buf = []; };
    for (const r of S.rows) {
      if (r.lunch) { if (timed) { flush(); out += `<div class="cs-lunch"><b>${csFmt(r.start)}</b> Repas · ${csLen(r.dur)}</div>`; } continue; }
      if (r.q !== lastQ) {
        flush(); lastQ = r.q;
        const n = S.rows.filter((x) => x.q === r.q);
        out += `<div class="seqh"><b><em>${e(r.q.num)}</em>${e(r.q.name || 'Séquence ' + r.q.num)}</b><span>${e([r.q.intExt, r.q.place, r.q.dayNight].filter(Boolean).join(' · '))}</span><span class="sp"></span><span>${n.length} plan${n.length > 1 ? 's' : ''}${timed ? ' · ' + csLen(n.reduce((a, x) => a + x.dur, 0)) : ''}</span></div>`;
      }
      const s2 = r.s;
      buf.push([...(timed ? [`<b>${csFmt(r.start)}</b>`] : []), `<b>${e(s2.scene)}.${e(s2.number)}</b>`, e(s2.description) + (s2.dialogue ? `<div class="dia">${e(s2.dialogue)}</div>` : ''), e((s2.cast || []).join(', ')), e(s2.props), e([s2.value, s2.movement, s2.lens ? s2.lens + ' mm' : ''].filter(Boolean).join(' · ')), ...(timed ? [csLen(r.dur)] : [])]);
    }
    flush();
    if (!S.rows.length) out += '<p class="dim">—</p>';
    else if (timed) out += `<p class="cs-end"><b>Fin estimée ${csFmt(S.end)}</b> · ${csLen(S.total)} de tournage${S.wrap != null && S.end > S.wrap ? ` · ${csLen(S.end - S.wrap)} au-delà de la fin prévue (${e(c.wrap)})` : ''}</p>`;
  }
  if (show('comediens') && (c.cast || []).length) out += `<h3>Comédiens</h3>${T(['Rôle', 'Comédien·ne', 'Pick-up', 'HMC', 'PAT', 'Costume'], c.cast.map((k) => [`<b>${e(k.role)}</b>`, e(k.name), e(k.pickup), e(k.hmc), e(k.pat), e(k.costume)]))}`;
  if (show('equipe') && (c.crew || []).length) out += `<h3>Équipe</h3>${T(['Poste', 'Nom', 'Téléphone', 'Convocation'], c.crew.map((k) => [e(k.role), `<b>${e(k.name)}</b>`, e(k.phone), `<b>${e(k.call)}</b>`]))}`;
  if (show('figurants') && p.extras.length) out += `<h3>Figurants</h3>${T(['Nom', 'Rôle', 'Convocation', 'Costume'], p.extras.map((x) => [`<b>${e(x.name)}</b>`, e(x.role), e(x.callTime), e(x.costume)]))}`;
  if (show('besoins') && (c.gear || c.special)) out += `<h3>Matériel & besoins spéciaux</h3><div class="cols2">${c.gear ? `<p>${nl(c.gear)}</p>` : '<p></p>'}${c.special ? `<p>${nl(c.special)}</p>` : ''}</div>`;
  if (show('notes')) out += `<h3>Notes</h3>${c.notes ? `<p>${nl(c.notes)}</p>` : '<div class="notes"></div>'}`;
  return out + '</section>';
}
const CALLSHEET_CSS = `
.cs-band { display: flex; justify-content: space-between; align-items: flex-end; gap: 8mm; background: #111; color: #fff; border-radius: 4mm; padding: 6mm 7mm; margin-bottom: 4mm; }
.cs-band small { font-size: 8pt; opacity: .6; font-weight: 600; } .cs-band h1 { font-size: 26pt; margin: 1mm 0 0; color: #fff; } .cs-band p { margin: 1mm 0 0; opacity: .8; }
.cs-date { text-align: right; } .cs-date b { display: block; font-size: 20pt; letter-spacing: -.02em; } .cs-date span { font-size: 10pt; opacity: .8; }
.cs-meta { display: flex; gap: 8mm; margin: 0 0 4mm; font-size: 9.5pt; font-weight: 600; } .cs-meta small { display: block; color: #85858b; font-size: 7.5pt; font-weight: 600; }
.cs-times { display: grid; grid-template-columns: repeat(5, 1fr); gap: 2.5mm; margin-bottom: 4mm; }
.cs-times div { border: .7pt solid #111; border-radius: 3mm; padding: 2.5mm 3mm; } .cs-times small { display: block; font-size: 7.5pt; color: #55555a; font-weight: 600; } .cs-times b { font-size: 15pt; letter-spacing: -.02em; }
.cs-times .key { background: #111; color: #fff; } .cs-times .key small { color: #bbb; }
.cs-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3mm; margin-bottom: 3mm; } .cs-grid > div { background: #f3f3f1; border-radius: 3mm; padding: 3mm 3.5mm; font-size: 9pt; }
.cs-grid h4 { margin: 0 0 1.2mm; font-size: 8pt; text-transform: none; color: #55555a; } .cs-grid p { margin: 0 0 1mm; } .cs-grid small { color: #85858b; font-weight: 600; }
.cs-grid .urg { background: #fde8e6; }
.cs h3 { margin-top: 5mm; }
.cs-lunch { margin: 2mm 0 3mm; padding: 2mm 3.5mm; border-radius: 2mm; background: #fff3cf; font-size: 9.5pt; } .cs-lunch b { margin-right: 2mm; }
.cs-end { font-size: 9.5pt; margin: 2mm 0 0; }
`;

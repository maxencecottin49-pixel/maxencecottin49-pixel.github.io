/* Plateau — page projet */
'use strict';
const RUSH_OK = Bridge.native || 'showDirectoryPicker' in window;

const SHOT_VALUES = ['Plan d’ensemble', 'Plan général', 'Plan moyen', 'Plan américain', 'Plan rapproché taille', 'Plan rapproché poitrine', 'Gros plan', 'Très gros plan', 'Insert', 'Plan de coupe'];
const SHOT_MOVES = ['Fixe', 'Panoramique', 'Tilt', 'Travelling avant', 'Travelling arrière', 'Travelling latéral', 'Gimbal / Steadicam', 'Épaule', 'Grue / Jib', 'Drone', 'Zoom', 'Dolly zoom'];
const SHOT_ANGLES = ['Normal', 'Plongée', 'Contre-plongée', 'Zénithal', 'Débullé', 'Subjectif', 'Amorce'];
const SHOT_STATUS = ['À tourner', 'Tourné', 'Validé', 'Abandonné'];

/* Groupes de plans types (valeur, angle, mouvement, action) */
const SHOT_TEMPLATES = [
  ['Ouverture de séquence', [['Plan d’ensemble', 'Normal', 'Fixe', 'Situer le lieu'], ['Plan moyen', 'Normal', 'Fixe', 'Entrée des personnages'], ['Insert', 'Normal', 'Fixe', 'Un détail du décor']]],
  ['Champ / contrechamp', [['Plan moyen', 'Normal', 'Fixe', 'Les deux personnages ensemble'], ['Plan rapproché poitrine', 'Amorce', 'Fixe', 'Champ : personnage A'], ['Plan rapproché poitrine', 'Amorce', 'Fixe', 'Contrechamp : personnage B']]],
  ['Dialogue bien couvert', [['Plan américain', 'Normal', 'Fixe', 'Plan large de toute la scène'], ['Gros plan', 'Normal', 'Fixe', 'Personnage A'], ['Gros plan', 'Normal', 'Fixe', 'Personnage B'], ['Plan de coupe', 'Normal', 'Fixe', 'Réaction, écoute']]],
  ['Déplacement / poursuite', [['Plan général', 'Normal', 'Travelling latéral', 'Suivre l’action de loin'], ['Plan moyen', 'Normal', 'Gimbal / Steadicam', 'Accompagner le personnage'], ['Gros plan', 'Normal', 'Épaule', 'Visage, effort'], ['Insert', 'Normal', 'Fixe', 'Pieds, roues, détail du mouvement']]],
  ['Insert + réaction', [['Insert', 'Normal', 'Fixe', 'Ce que le personnage regarde'], ['Gros plan', 'Normal', 'Fixe', 'Sa réaction']]]
];

/* Numéro du plan suivant : 4 → 5 en fin de séquence, 4 → 4A s'il est inséré entre deux plans */
function nextShotNumber(rows, after) {
  const nums = rows.map((s) => parseInt(s.number, 10)).filter((x) => !isNaN(x));
  const max = nums.length ? Math.max(...nums) : 0;
  if (!after || rows.indexOf(after) === rows.length - 1) return String(max + 1);
  const taken = new Set(rows.map((s) => String(s.number))), base = parseInt(after.number, 10);
  if (!isNaN(base) && !taken.has(String(base + 1)) && !rows.slice(rows.indexOf(after) + 1).some((s) => parseInt(s.number, 10) <= base + 1)) return String(base + 1);
  const root = String(after.number).replace(/[A-Z]+$/, '');
  for (const L of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') if (!taken.has(root + L)) return root + L;
  return String(max + 1);
}

/* Personnages connus du projet : scénario, comédiens de l'équipe, figurants, déjà utilisés */
function castPool(p) {
  const out = [], seen = new Set();
  const add = (n) => { n = String(n || '').replace(/\(.*?\)/g, '').trim(); if (!n) return; if (n === n.toUpperCase() && n.length > 1) n = n.charAt(0) + n.slice(1).toLowerCase(); const k = norm(n); if (seen.has(k)) return; seen.add(k); out.push(n); };
  if (typeof scriptCharacters === 'function' && Array.isArray(p.script)) for (const c of scriptCharacters(p.script)) add(typeof c === 'string' ? c : c.name);
  for (const t of p.team) if (/com[ée]dien|act(eur|rice)|r[ôo]le|interpr|talent|cast/i.test(t.role || '')) add(t.name);
  for (const s of p.shots) for (const c of s.cast || []) add(c);
  for (const x of p.extras) add(x.role && !/figurant/i.test(x.role) ? x.role : x.name);
  return out;
}
function castCell(p, s, onChange) {
  const box = h('div', { class: 'cast' });
  const draw = () => {
    box.innerHTML = '';
    if (!Array.isArray(s.cast)) s.cast = [];
    for (const c of s.cast) box.append(h('button', { class: 'cast-chip', title: 'Retirer ' + c, onclick: () => { s.cast.splice(s.cast.indexOf(c), 1); onChange && onChange(); draw(); } }, c, h('span', { html: icon('x') })));
    box.append(h('button', { class: 'cast-add', title: 'Ajouter un personnage', html: icon('plus') + (s.cast.length ? '' : '<span>Personnage</span>'), onclick: (e) => {
      const pool = castPool(p).filter((n) => !s.cast.some((c) => norm(c) === norm(n)));
      popMenu(e.currentTarget, [...pool.map((n) => ({ label: n, icon: 'user', run: () => { s.cast.push(n); onChange && onChange(); draw(); } })), ...(pool.length ? ['-'] : []),
        { label: 'Nouveau personnage…', icon: 'plus', run: async () => { const v = await formModal({ title: 'Personnage', fields: [{ key: 'name', label: 'Nom', full: true, required: true, placeholder: 'Ex. Léa' }] }); if (v && v.name.trim()) { s.cast.push(v.name.trim()); onChange && onChange(); draw(); } } }]);
    } }));
  };
  draw();
  return box;
}
/* Compteur de prises + bonne prise */
function takesCell(s, onChange) {
  const n = h('b', null, String(s.takes || 0));
  const good = h('input', { class: 'cell takes-good', placeholder: 'Bonne', title: 'Numéro de la bonne prise', value: s.good || '' });
  good.addEventListener('input', () => { s.good = good.value; onChange && onChange(); });
  const step = (d) => { s.takes = Math.max(0, (Number(s.takes) || 0) + d); n.textContent = String(s.takes); onChange && onChange(); };
  return h('div', { class: 'takes' }, h('button', { class: 'btn icon sm ghost', title: 'Une prise de moins', onclick: () => step(-1), html: '<b>−</b>' }), n, h('button', { class: 'btn icon sm ghost', title: 'Une prise de plus', onclick: () => step(1), html: icon('plus') }), good);
}

/* Plan au sol d'un plan du découpage : le sien, sinon celui de sa séquence */
function shotFloorplan(p, s) {
  const q = (p.sequences || []).find((x) => x.num === s.scene);
  const id = s.floorplan || (q && q.floorplan) || '';
  return id ? p.floorplans.find((f) => f.id === id) || null : null;
}
/* ---- Script : chaque prise a son rush, son avis, ses problèmes et une remarque ---- */
const TAKE_ST = [
  { k: 'Bonne', tag: 'Bonne', c: '#22b36b', key: '1', main: true, icon: 'star' }, { k: 'À refaire', tag: 'ARefaire', c: '#f59e0b', key: '2', main: true, icon: 'rotate' },
  { k: 'Mauvaise', tag: 'Mauvaise', c: '#ef4444', key: '3', main: true, icon: 'x' }, { k: 'Réserve', tag: 'Reserve', c: '#3b82f6', key: '4' },
  { k: 'Faux départ', tag: 'FauxDepart', c: '#8a8a8a', key: '5' }];
const TAKE_ISSUES = ['Jeu', 'Cadre', 'Point', 'Son', 'Lumière', 'Raccord', 'Technique'];
/* A001C004 → A001C005, MVI_0099 → MVI_0100 : on incrémente le dernier nombre en gardant les zéros */
function rushInc(name, d = 1) {
  const m = String(name || '').match(/^(.*?)(\d+)(\D*)$/);
  if (!m) return name ? name + (d > 0 ? '_2' : '') : '';
  return m[1] + String(Math.max(0, Number(m[2]) + d)).padStart(m[2].length, '0') + m[3];
}
/* le nombre de prises et les bonnes du découpage suivent le détail du script */
function takesSync(s) {
  const L = s.log || [];
  s.takes = L.length ? Math.max(...L.map((t) => t.n)) : 0;
  s.good = L.filter((t) => t.st === 'Bonne').map((t) => t.n).join(', ');
}
function scriptRows(p) {
  ensureSequences(p);
  const out = [];
  for (const q of p.sequences) for (const s of p.shots.filter((x) => x.scene === q.num)) for (const t of s.log || []) out.push({ q, s, t });
  return out;
}
const fsName = (x) => String(x || '').replace(/[\/:\\|]/g, '-').replace(/^\.+/, '').replace(/\s+/g, ' ').trim().slice(0, 100) || 'Sans titre';
const rushFile = (r, ext) => { const st = TAKE_ST.find((x) => x.k === r.t.st); return fsName(`${r.s.scene}.${r.s.number}_P${r.t.n}${st ? '_' + st.tag : ''}_${r.t.rush}`) + ext; };
const seqFolder = (q) => fsName('Séq ' + q.num + (q.name ? ' - ' + q.name : ''));
function scriptCSV(rows) {
  const c = (x) => { const v = String(x ?? ''); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return [['Séquence', 'Plan', 'Prise', 'Rush', 'Avis', 'Problèmes', 'Remarque', 'Fichier'].join(';'),
    ...rows.map((r) => [seqLabel(r.q), r.s.scene + '.' + r.s.number, r.t.n, r.t.rush, r.t.st, (r.t.issues || []).join(', '), r.t.note, r.file || ''].map(c).join(';'))].join('\n');
}
function scriptSheetHTML(p, rows) {
  const by = new Map();
  for (const r of rows) { if (!by.has(r.q)) by.set(r.q, []); by.get(r.q).push(r); }
  const good = rows.filter((r) => r.t.st === 'Bonne').length;
  return `<h1>Fiche script</h1><p>${esc(p.title)} · ${rows.length} prise${rows.length > 1 ? 's' : ''} · ${good} bonne${good > 1 ? 's' : ''} · ${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>` +
    [...by].map(([q, rs]) => `<h2>${esc(seqLabel(q))}</h2><table><tr><th>Plan</th><th>Prise</th><th>Rush</th><th>Avis</th><th>Problèmes</th><th>Remarque</th>${rs.some((r) => r.file) ? '<th>Fichier</th>' : ''}</tr>${rs.map((r) => `<tr><td><b>${esc(r.s.scene)}.${esc(r.s.number)}</b></td><td>${r.t.n}</td><td>${esc(r.t.rush)}</td><td>${r.t.st === 'Bonne' ? '<b>Bonne</b>' : esc(r.t.st || '—')}</td><td>${esc((r.t.issues || []).join(', '))}</td><td>${esc(r.t.note)}</td>${rs.some((x) => x.file) ? `<td>${esc(r.file || 'introuvable')}</td>` : ''}</tr>`).join('')}</table>`).join('');
}
/* Dossier des rushs : on retrouve chaque rush sur la carte par son nom, on le copie renommé, rangé par séquence */
function rushExport(p) {
  const all = scriptRows(p).filter((r) => r.t.rush);
  if (!all.length) { toast('Aucune prise notée', 'En mode tournage, chaque prise reçoit son nom de rush (Espace).', 'err'); return; }
  const st = { src: '', dest: '', files: null, scanning: false, onlyGood: false, busy: false, res: null };
  const body = h('div', { class: 'rx' });
  const go = h('button', { class: 'btn primary', html: icon('folder') + 'Créer le dossier', onclick: () => run() });
  const pdf = h('button', { class: 'btn', html: icon('file') + 'Fiche script (PDF)', onclick: async () => {
    try { const r = await Bridge.call('exportPDF', { html: scriptSheetHTML(p, all), filename: slugify(p.title) + '-fiche-script.pdf', folder: p.title }); if (r && r.path) { toast('Fiche script prête', r.path); Bridge.call('reveal', { path: r.path }); } } catch (e) { toast('PDF impossible', e.message, 'err'); }
  } });
  const m = modal({ title: 'Dossier des rushs', size: 'lg', body, foot: [h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Fermer'), pdf, go] });
  const rows = () => all.filter((r) => !st.onlyGood || r.t.st === 'Bonne' || r.t.st === 'Réserve');
  const base = () => st.dest + '/' + fsName(p.title) + ' - Rushs';
  // fichiers de la carte qui portent le nom du rush (A001C004.mov, A001C004_230512.mxf…) ; le plus gros par extension
  const match = (rush) => {
    const R = String(rush).toLowerCase(), best = {};
    for (const f of st.files || []) {
      const b = f.name.replace(/\.[^.]+$/, '').toLowerCase();
      if (!(b === R || (b.startsWith(R) && !/\d/.test(b[R.length])))) continue;
      const ext = (f.name.match(/\.[^.]+$/) || [''])[0].toLowerCase();
      if (!best[ext] || f.size > best[ext].size) best[ext] = f;
    }
    return Object.entries(best);
  };
  const jobs = () => {
    const out = [];
    for (const r of rows()) {
      r.file = ''; r.found = match(r.t.rush);
      for (const [ext, f] of r.found) { const name = rushFile(r, ext); r.file = r.file ? r.file + ', ' + name : name; out.push({ src: f.path, dst: base() + '/' + seqFolder(r.q) + '/' + name, label: name, size: f.size }); }
    }
    return out;
  };
  const pick = async (key, message) => {
    try {
      const d = await Bridge.call('pickFolder', { message });
      if (!d) return;
      st[key] = d; st.res = null;
      if (key === 'src') { st.files = null; st.scanning = true; draw(); try { st.files = await Bridge.call('rushScan', { src: d }); } catch (e) { st.files = []; toast('Lecture impossible', e.message, 'err'); } st.scanning = false; }
      draw();
    } catch (e) { toast('Impossible', e.message, 'err'); }
  };
  const gb = (n) => n > 1e9 ? (n / 1e9).toFixed(1).replace('.', ',') + ' Go' : Math.max(1, Math.round(n / 1e6)) + ' Mo';
  function draw() {
    body.innerHTML = '';
    if (!RUSH_OK) body.append(h('p', { class: 'rx-warn' }, 'La copie des rushs marche dans Chrome ou Edge sur ordinateur, ou dans l’app Mac. Ici, tu peux vérifier la liste.'));
    const J = st.files ? jobs() : [];
    const R = rows();
    const total = J.reduce((a, j) => a + j.size, 0), missing = st.files ? R.filter((r) => !r.found.length).length : 0;
    const only = h('input', { type: 'checkbox' }); only.checked = st.onlyGood;
    only.addEventListener('change', () => { st.onlyGood = only.checked; st.res = null; draw(); });
    body.append(
      h('div', { class: 'rx-steps' },
        h('div', { class: 'rx-step' }, h('b', null, '1. Carte ou dossier caméra'), h('span', { class: 'dim' }, st.src || 'Les fichiers restent sur la carte : Plateau les copie.'),
          h('button', { class: 'btn sm', disabled: !RUSH_OK || st.busy, html: icon('folder') + (st.src ? 'Changer' : 'Choisir…'), onclick: () => pick('src', 'Choisis la carte ou le dossier qui contient les rushs') })),
        h('div', { class: 'rx-step' }, h('b', null, '2. Disque de destination'), h('span', { class: 'dim' }, st.dest ? base() : 'Un disque externe de préférence : les rushs sont lourds.'),
          h('button', { class: 'btn sm', disabled: !RUSH_OK || st.busy, html: icon('folder') + (st.dest ? 'Changer' : 'Choisir…'), onclick: () => pick('dest', 'Choisis où créer le dossier des rushs') }))),
      h('label', { class: 'check rx-only' }, only, h('span', null, 'Seulement les bonnes prises et les réserves')),
      h('p', { class: 'rx-sum' }, st.scanning ? 'Lecture de la carte…' : st.files ? `${R.length - missing} rush${R.length - missing > 1 ? 's' : ''} trouvé${R.length - missing > 1 ? 's' : ''} sur ${R.length}${missing ? ` · ${missing} introuvable${missing > 1 ? 's' : ''}` : ''} · ${J.length} fichier${J.length > 1 ? 's' : ''} · ${gb(total)}` : `${R.length} prise${R.length > 1 ? 's' : ''} au script. Choisis la carte pour retrouver les fichiers.`));
    if (st.busy) body.append(h('div', { class: 'rx-prog' }, h('div', { class: 'rx-bar' }, h('i', { style: { width: (st.busy.frac * 100).toFixed(1) + '%' } })), h('small', null, st.busy.label || 'Préparation…')));
    if (st.res) body.append(h('p', { class: 'rx-done' }, `${st.res.ok.length} copié${st.res.ok.length > 1 ? 's' : ''}` + (st.res.skip.length ? ` · ${st.res.skip.length} déjà présent${st.res.skip.length > 1 ? 's' : ''}` : '') + (st.res.fail.length ? ` · ${st.res.fail.length} en erreur : ${st.res.fail.join(', ')}` : '') + ' · fiche script PDF et tableur dans le dossier.'));
    const tb = h('table', { class: 'rx-t' }, h('tr', null, ...['Plan', 'Prise', 'Rush', 'Avis', st.files ? 'Nom dans le dossier' : 'Remarque'].map((x) => h('th', null, x))));
    let last = null;
    for (const r of R) {
      if (r.q !== last) { tb.append(h('tr', { class: 'rx-sq' }, h('td', { colspan: 5 }, seqLabel(r.q)))); last = r.q; }
      const stc = TAKE_ST.find((x) => x.k === r.t.st);
      tb.append(h('tr', null, h('td', null, h('b', null, `${r.s.scene}.${r.s.number}`)), h('td', null, String(r.t.n)), h('td', { class: 'mono' }, r.t.rush),
        h('td', null, stc ? h('span', { class: 'tk-dot', style: { '--tc': stc.c } }, stc.k) : '—'),
        h('td', { class: st.files && !r.found.length ? 'rx-miss' : 'dim' }, st.files ? (r.file || 'introuvable sur la carte') : [r.t.note, ...(r.t.issues || [])].filter(Boolean).join(' · '))));
    }
    body.append(h('div', { class: 'rx-wrap' }, tb));
    go.disabled = !RUSH_OK || !!st.busy || !st.dest || !J.length;
  }
  async function run() {
    const J = jobs(); if (!J.length || st.busy) return;
    const key = 'rx' + Date.now();
    st.busy = { frac: 0, label: '' }; draw();
    const total = J.reduce((a, j) => a + j.size, 0) || 1;
    const poll = setInterval(async () => {
      const g = await Bridge.call('rushProgress', { key }).catch(() => null);
      if (!g || !st.busy) return;
      const before = J.slice(0, Math.max(0, g.i - 1)).reduce((a, j) => a + j.size, 0);
      st.busy = { frac: Math.min(1, (before + (g.done || 0)) / total), label: `${g.i}/${g.n} · ${g.label}` };
      const bar = body.querySelector('.rx-bar i'), lab = body.querySelector('.rx-prog small');
      if (bar) bar.style.width = (st.busy.frac * 100).toFixed(1) + '%'; if (lab) lab.textContent = st.busy.label;
    }, 700);
    try {
      const R = rows();
      st.res = await Bridge.call('rushCopy', { jobs: J.map(({ src, dst, label }) => ({ src, dst, label })), key, base: base(), csv: scriptCSV(R) });
      await Bridge.call('exportPDF', { html: scriptSheetHTML(p, R), filename: 'Fiche script.pdf', dir: base() }).catch((e) => toast('Fiche script PDF impossible', e.message, 'err'));
      toast('Dossier des rushs prêt', base());
      Bridge.call('reveal', { path: base() });
    } catch (e) { toast('Copie interrompue', e.message, 'err'); }
    clearInterval(poll); st.busy = false; draw();
  }
  draw();
}

/* ---- Mode tournage : plein écran. Au centre, l'image de référence et le plan au sol en grand ; à droite, le script des prises, réduit à l'essentiel ---- */
function shootMode(p, seqId, onClose) {
  ensureSequences(p);
  let seq = seqId || '';
  const list = () => (seq ? p.shots.filter((s) => { const q = p.sequences.find((x) => x.id === seq); return q && s.scene === q.num; }) : p.shots).filter((s) => s.status !== 'Abandonné');
  let cur = (list().find((s) => s.status === 'À tourner') || list()[0] || {}).id;
  const root = h('div', { class: 'shoot sm-root', tabindex: -1 });
  const close = () => { document.removeEventListener('keydown', key, true); root.remove(); onClose && onClose(); };
  const ch = () => save(p);
  const shot = () => p.shots.find((x) => x.id === cur);
  const seqOf = (s) => p.sequences.find((x) => x.num === s.scene);
  const go = (d) => { const L = list(), i = L.findIndex((s) => s.id === cur); if (!L.length) return; cur = L[clamp(i + d, 0, L.length - 1)].id; draw(); };
  const done = () => { const s = shot(); if (!s) return; s.status = 'Tourné'; if (!s.takes) s.takes = 1; ch(); const L = list(), i = L.indexOf(s); const nx = L.slice(i + 1).find((x) => x.status === 'À tourner') || L.find((x) => x.status === 'À tourner'); if (nx) cur = nx.id; draw(); if (!nx) toast('Tous les plans sont tournés', seq ? 'Séquence terminée.' : 'Bravo, journée bouclée.'); };
  const lastTake = (s) => (s && s.log && s.log.length ? s.log[s.log.length - 1] : null);
  const take = () => {
    const s = shot(); if (!s) return;
    s.log = s.log || [];
    const n = Math.max(s.log.length ? 0 : Number(s.takes) || 0, ...s.log.map((t) => t.n), 0) + 1;
    s.log.push({ id: uid('tk'), n, rush: p.rushNext || '', st: '', issues: [], note: '', at: Date.now() });
    if (p.rushNext) p.rushNext = rushInc(p.rushNext);
    takesSync(s); ch(); draw();
  };
  const setSt = (s, t, k) => { t.st = t.st === k ? '' : k; takesSync(s); ch(); draw(); };
  const delTake = (s, t) => { s.log = s.log.filter((x) => x !== t); if (t.rush && rushInc(p.rushNext, -1) === t.rush) p.rushNext = t.rush; takesSync(s); ch(); draw(); };
  const key = (e) => {
    if (!root.isConnected || root.querySelector('.sm-big')) return;
    if (/^(TEXTAREA|INPUT|SELECT)$/.test(e.target.tagName)) { if (e.key === 'Escape') e.target.blur(); return; }
    const k = e.key, s = shot();
    if (k === 'Escape') { e.preventDefault(); close(); }
    else if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); go(1); }
    else if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); go(-1); }
    else if (k === ' ') { e.preventDefault(); take(); }
    else if (k === 'Enter') { e.preventDefault(); done(); }
    else if (/^[1-5]$/.test(k)) { const t = lastTake(s); if (t) { e.preventDefault(); setSt(s, t, TAKE_ST[Number(k) - 1].k); } }
    else if (k === 'p' || k === 'P') { const fp = s && shotFloorplan(p, s); if (fp) { e.preventDefault(); big('Plan au sol · ' + fp.name, h('div', { class: 'sm-big-plan', html: FloorPlan.standalone(fp, FloorPlan.PRINT, 0.5) })); } }
    else if (k === 'i' || k === 'I') { if (s && s.photo) { e.preventDefault(); big('Image de référence · ' + s.scene + '.' + s.number, h('img', { src: Bridge.urlFor(s.photo), alt: '' })); } }
  };
  document.addEventListener('keydown', key, true);

  /* Agrandir une image ou le plan au sol (clic ou Échap pour fermer) */
  function big(title, content) {
    const ov = h('div', { class: 'sm-big', onclick: () => off() }, h('div', { class: 'sm-big-h' }, h('b', null, title), h('small', null, 'Clic ou Échap pour fermer')), h('div', { class: 'sm-big-c' }, content));
    const esc = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); off(); } };
    const off = () => { ov.remove(); document.removeEventListener('keydown', esc, true); };
    document.addEventListener('keydown', esc, true);
    root.append(ov);
  }

  /* Image de référence du plan */
  function refPane(s) {
    const img = s.photo ? Bridge.urlFor(s.photo) : '';
    const choose = (e) => popMenu(e.currentTarget, [
      { label: 'Choisir dans le projet', icon: 'image', run: async () => { const path = await pickProjectImage(p, 'Image de référence du plan ' + s.scene + '.' + s.number); if (path) { s.photo = path; ch(); draw(); } } },
      { label: 'Importer une image…', icon: 'upload', run: async () => { const path = await importOneImage(); if (path) { s.photo = path; ch(); draw(); } } },
      ...(img ? ['-', { label: 'Retirer l’image', icon: 'x', run: () => { delete s.photo; ch(); draw(); } }] : [])]);
    return h('div', { class: 'sm-pane sm-ref' + (img ? '' : ' empty') },
      h('div', { class: 'sm-tag' }, h('span', { html: icon('image') }), 'Image de référence', h('span', { class: 'spacer' }),
        img ? h('button', { class: 'sm-ic', title: 'Agrandir (I)', html: icon('expand'), onclick: () => big('Image de référence · ' + s.scene + '.' + s.number, h('img', { src: img, alt: '' })) }) : null,
        h('button', { class: 'sm-ic', title: img ? 'Changer l’image' : 'Ajouter une image', html: icon(img ? 'edit' : 'plus'), onclick: choose })),
      img ? h('img', { src: img, alt: '', onclick: () => big('Image de référence · ' + s.scene + '.' + s.number, h('img', { src: img, alt: '' })) })
        : h('button', { class: 'sm-empty', onclick: choose }, h('span', { html: icon('image') }), h('b', null, 'Ajouter une image de référence'), h('small', null, 'Storyboard, photo de repérage, capture du moodboard')));
  }

  /* Plan au sol du plan (ou de sa séquence) */
  function planPane(s) {
    const fp = shotFloorplan(p, s);
    if (!fp) {
      const pick = p.floorplans.length ? h('select', { class: 'sm-sel' }, h('option', { value: '' }, 'Associer un plan au sol…'), ...p.floorplans.map((f) => h('option', { value: f.id }, f.name))) : null;
      if (pick) pick.addEventListener('change', () => { if (pick.value) { s.floorplan = pick.value; ch(); draw(); } });
      return h('div', { class: 'sm-pane sm-plan empty' }, h('div', { class: 'sm-tag' }, h('span', { html: icon('plan') }), 'Plan au sol'),
        h('div', { class: 'sm-empty' }, h('span', { html: icon('plan') }), h('b', null, p.floorplans.length ? 'Aucun plan au sol pour ce plan' : 'Pas encore de plan au sol'), pick || h('button', { class: 'btn sm', onclick: () => { close(); App.go(`#/projet/${p.id}/plans`); } }, 'Dessiner un plan au sol')));
    }
    const cams = (fp.items || []).filter((i) => i.type === 'camera');
    const open = () => big('Plan au sol · ' + fp.name, h('div', { class: 'sm-big-plan', html: FloorPlan.standalone(fp, FloorPlan.PRINT, 0.5) }));
    return h('div', { class: 'sm-pane sm-plan' },
      h('div', { class: 'sm-tag' }, h('span', { html: icon('plan') }), 'Plan au sol · ' + fp.name, h('span', { class: 'spacer' }),
        h('button', { class: 'sm-ic', title: 'Agrandir (P)', html: icon('expand'), onclick: open }),
        h('button', { class: 'sm-ic', title: 'Modifier le plan au sol', html: icon('edit'), onclick: () => { FloorPlan.focus(p, fp.id); close(); App.go(`#/projet/${p.id}/plans`); } })),
      h('div', { class: 'sm-svg', html: FloorPlan.standalone(fp, FloorPlan.PRINT, 0.5), onclick: open }),
      cams.length ? h('div', { class: 'sm-cams' }, ...cams.map((c) => h('span', null, `${c.label || 'Caméra'} · ${c.focal || '?'} mm`))) : null);
  }

  /* Script des prises : Moteur → avis → plan suivant. Rien d'autre. */
  function script(s) {
    const t = lastTake(s), pending = t && !t.st;
    const n = pending ? t.n : Math.max(...(s.log || []).map((x) => x.n), (s.log || []).length ? 0 : Number(s.takes) || 0, 0) + 1;
    const rush = h('input', { class: 'sm-rush mono', value: pending ? t.rush || '' : p.rushNext || '', placeholder: 'Rush (facultatif)', spellcheck: false, 'aria-label': 'Nom du rush' });
    rush.addEventListener('change', () => { if (pending) t.rush = rush.value.trim(); else p.rushNext = rush.value.trim(); ch(); });
    const box = h('div', { class: 'sm-script' },
      h('div', { class: 'sm-take' }, h('span', { class: 'sm-take-n' + (pending ? ' rec' : '') }, pending ? h('i') : null, 'Prise ' + n), rush));
    if (pending) {
      box.append(h('div', { class: 'sm-rate' }, ...TAKE_ST.filter((x) => x.main).map((x) => h('button', { style: { '--tc': x.c }, onclick: () => setSt(s, t, x.k) }, h('span', { html: icon(x.icon) }), h('b', null, x.k), h('kbd', null, x.key)))),
        h('button', { class: 'sm-skip', onclick: take }, 'Relancer sans noter · Espace'));
    } else {
      box.append(h('button', { class: 'sm-go', onclick: take }, h('b', null, h('i'), 'Moteur'), h('kbd', null, 'Espace = nouvelle prise')));
    }
    box.append(h('button', { class: 'sm-next', onclick: done, html: icon('check') + 'Plan tourné, suivant<kbd>Entrée</kbd>' }));
    const L = (s.log || []).filter((x) => x !== t || !pending).slice().reverse();
    if (L.length) {
      box.append(h('div', { class: 'sm-hist-h' }, 'Prises'));
      for (const x of L) {
        const st = TAKE_ST.find((y) => y.k === x.st);
        box.append(h('button', { class: 'sm-row', style: { '--tc': st ? st.c : 'var(--text-3)' }, title: 'Changer l’avis', onclick: (e) => popMenu(e.currentTarget, [
          ...TAKE_ST.map((y) => ({ label: (x.st === y.k ? '✓ ' : '') + y.k, run: () => setSt(s, x, y.k) })), '-',
          { label: 'Supprimer la prise', icon: 'trash', danger: true, run: () => delTake(s, x) }]) },
          h('b', null, 'P' + x.n), h('span', { class: 'sm-st' }, st ? st.k : 'Sans avis'), x.rush ? h('small', { class: 'mono' }, x.rush) : null));
      }
    }
    const note = h('textarea', { class: 'sm-note', rows: 2, placeholder: 'Remarque sur le plan…' }); note.value = s.notes || '';
    note.addEventListener('input', () => { s.notes = note.value; ch(); });
    box.append(h('div', { class: 'spacer' }), note);
    return box;
  }

  function draw() {
    root.innerHTML = '';
    const L = list(), s = shot() || L[0];
    if (s) cur = s.id;
    const nDone = L.filter((x) => x.status === 'Tourné' || x.status === 'Validé').length;
    const sel = h('select', { class: 'sm-sel' }, h('option', { value: '' }, 'Toutes les séquences'), ...p.sequences.map((q) => h('option', { value: q.id }, seqLabel(q))));
    sel.value = seq; sel.addEventListener('change', () => { seq = sel.value; const l2 = list(); cur = (l2.find((x) => x.status === 'À tourner') || l2[0] || {}).id; draw(); });
    root.append(h('div', { class: 'sm-top' },
      h('b', { class: 'sm-title', html: icon('clap') + 'Mode tournage' }), sel,
      h('div', { class: 'sm-prog' }, h('i', { style: { width: (L.length ? (nDone / L.length) * 100 : 0) + '%' } })), h('span', { class: 'sm-count' }, `${nDone}/${L.length}`),
      h('span', { class: 'spacer' }),
      h('button', { class: 'btn sm', html: icon('folder') + 'Dossier des rushs', title: 'Copier les rushs de la carte, renommés et rangés par séquence', onclick: () => rushExport(p) }),
      h('button', { class: 'btn icon sm', title: 'Raccourcis', html: '<b>?</b>', onclick: (e) => popMenu(e.currentTarget, [
        ['Espace', 'Moteur'], ['1 · 2 · 3', 'Bonne · À refaire · Mauvaise'], ['Entrée', 'Plan tourné, suivant'], ['← →', 'Plan précédent / suivant'], ['P', 'Plan au sol en grand'], ['I', 'Image de référence en grand'], ['Échap', 'Quitter']].map(([k, l]) => ({ label: `${k}  —  ${l}`, run: () => {} }))) }),
      h('button', { class: 'btn icon sm', title: 'Quitter (Échap)', html: icon('x'), onclick: close })));
    if (!s) { root.append(h('div', { class: 'sm-none' }, 'Aucun plan à tourner ici.')); return; }
    const q = seqOf(s), i = L.indexOf(s);
    const tech = [s.value, s.angle && s.angle !== 'Normal' ? s.angle : '', s.movement, s.lens ? s.lens + ' mm' : '', s.duration ? s.duration + ' s' : ''].filter(Boolean);
    const txt = [['Dialogue', s.dialogue], ['Personnages', (s.cast || []).join(', ')], ['Accessoires', s.props], ['Son', s.sound]].filter(([, v]) => v);
    const stage = h('div', { class: 'sm-stage' },
      h('div', { class: 'sm-head' },
        h('button', { class: 'sm-arrow', disabled: i <= 0, title: 'Plan précédent (←)', html: icon('left'), onclick: () => go(-1) }),
        h('b', { class: 'sm-num' }, `${s.scene}.${s.number}`),
        h('div', { class: 'grow' }, h('div', { class: 'sm-seq' }, [q ? q.name || 'Séquence ' + q.num : '', s.intExt, s.place, s.dayNight].filter(Boolean).join(' · ')),
          h('div', { class: 'sm-tech' }, ...tech.map((t) => h('span', null, t)), s.status !== 'À tourner' ? h('button', { class: 'sm-done', title: 'Remettre à tourner', onclick: () => { s.status = 'À tourner'; ch(); draw(); } }, '✓ ' + s.status) : null)),
        h('button', { class: 'sm-arrow', disabled: i >= L.length - 1, title: 'Plan suivant (→)', html: icon('right'), onclick: () => go(1) })),
      h('div', { class: 'sm-visu' }, refPane(s), planPane(s)),
      h('div', { class: 'sm-action' }, h('p', null, s.description || 'Pas de description pour ce plan.'),
        txt.length ? h('div', { class: 'sm-meta' }, ...txt.map(([k, v]) => h('span', null, h('small', null, k), v))) : null));
    const strip = h('div', { class: 'sm-strip' });
    let last = null;
    for (const x of L) {
      const qx = seqOf(x);
      if (qx !== last) { strip.append(h('span', { class: 'sm-strip-q' }, 'Séq. ' + (qx ? qx.num : x.scene))); last = qx; }
      strip.append(h('button', { class: 'sm-chip' + (x.id === cur ? ' on' : '') + (x.status !== 'À tourner' ? ' ok' : ''), title: x.description || '', onclick: () => { cur = x.id; draw(); } }, `${x.scene}.${x.number}`));
    }
    root.append(h('div', { class: 'sm-body' }, h('div', { class: 'sm-main' }, stage, strip), script(s)));
    const on = strip.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  draw();
  document.body.append(root);
  root.focus();
}
const GEAR_CATS = ['Caméra', 'Optiques', 'Lumière', 'Machinerie', 'Son', 'Régie', 'Data / DIT', 'Post-prod', 'Costumes / déco', 'Autre'];
const PERMIT_STATUS = ['À faire', 'Demandée', 'Obtenue', 'Refusée'];
const PERMIT_TYPES = ['Autorisation de tournage (lieu privé)', 'Occupation du domaine public', 'Arrêté de circulation / stationnement', 'Vol de drone', 'Monument / site protégé', 'Transports (gare, métro…)', 'Assurance tournage', 'Droit à l’image (lieu, œuvre, marque)', 'Autre'];
const statusColor = (s) => ({ 'Obtenue': 'var(--ok)', 'Validé': 'var(--ok)', 'Tourné': 'var(--info)', 'Demandée': 'var(--warn)', 'Refusée': 'var(--rec)', 'Abandonné': 'var(--text-3)' }[s] || '');

const IG_PENDING = new Set();
/* Le projet se range en deux ateliers : Écriture et Production */
// Les ateliers en avant (⌃1 à ⌃7), puis le dossier Production (⌃8)
const PROJECT_MAIN = [['decoupage', 'Découpage', 'list', 'violet'], ['plans', 'Plan au sol', 'plan', 'blue'], ['moodboard', 'Moodboard', 'image', 'pink'],
  ['lieux', 'Lieux', 'pin', 'green'], ['ecriture', 'Écriture', 'edit', 'orange'], ['son', 'Musique & son', 'music', 'yellow'], ['connaissances', 'Connaissances', 'bulb', 'lime']];
const PROJECT_GROUPS = [
  { key: 'atelier', label: 'Atelier', icon: 'clap', color: 'violet', hint: 'Découpage, plan au sol, moodboard, lieux, écriture, son',
    tabs: PROJECT_MAIN.map(([k, l, ic]) => [k, l === 'Lieux' ? 'Lieux & repérages' : l === 'Découpage' ? 'Découpage technique' : l, ic]) },
  { key: 'production', label: 'Production', icon: 'clipboard', color: 'sand', hint: 'Feuille de service, matériel, autorisations, équipe',
    tabs: [['feuille', 'Feuille de service', 'clipboard'], ['materiel', 'Matériel', 'box'], ['production', 'Autorisations & équipe', 'shield'], ['figurants', 'Figurants', 'users'], ['planning', 'Planning', 'calendar'], ['notes', 'Notes', 'note']] }
];
const PROJECT_TABS = [['apercu', 'Vue d’ensemble', 'home'], ...PROJECT_GROUPS.flatMap((g) => g.tabs), ['documents', 'Documents PDF', 'file']];
const projectCounts = (p) => ({ connaissances: Savoir.count(p), decoupage: p.shots.length, plans: p.floorplans.length, lieux: p.locations.length, figurants: p.extras.length, moodboard: p.inspirations.length, son: p.sounds.length, planning: DB.events.filter((e) => e.projectId === p.id).length, production: p.team.length + p.permits.length, ecriture: (p.script || []).length ? 1 : 0, feuille: (p.callsheets || []).length, materiel: p.equipment.length });
const coverURL = (p) => (p.cover ? Bridge.urlFor(p.cover) : '');

/* Toutes les images d'un projet (moodboard, repérages, découpage) */
function projectImages(p) {
  const out = [], seen = new Set();
  const add = (path, title, from) => { if (path && !seen.has(path)) { seen.add(path); out.push({ path, title, from }); } };
  for (const it of p.inspirations) if (it.kind === 'image' && it.path) add(it.path, it.title, 'Moodboard');
  for (const l of p.locations) for (const ph of l.photos || []) add(ph.path, ph.caption || l.name, 'Repérages');
  for (const s of p.shots) if (s.photo) add(s.photo, `Plan ${s.scene}.${s.number}`, 'Découpage');
  return out;
}
/* Choisir une image du projet → chemin */
async function pickProjectImage(p, title = 'Choisir une image') {
  const imgs = projectImages(p);
  if (!imgs.length) { toast('Aucune image dans le projet', 'Ajoute des photos au moodboard ou aux repérages', 'err'); return null; }
  await Bridge.hydrate(imgs.map((x) => x.path));
  return new Promise((resolve) => {
    let done = false;
    const grid = h('div', { class: 'img-pick' });
    const m = modal({ title, size: 'lg', body: grid, onClose: () => { if (!done) resolve(null); } });
    for (const im of imgs) grid.append(h('button', { class: 'img-pick-it', title: im.title || '', onclick: () => { done = true; m.close(); resolve(im.path); } },
      h('img', { src: Bridge.urlFor(im.path), alt: '', loading: 'lazy' }), h('small', null, im.from)));
  });
}
/* Importer une image (sélecteur de fichiers) → chemin */
async function importOneImage() {
  const files = await Bridge.call('importFiles', { category: 'Image', accept: 'image/*' }).catch((e) => { toast('Import impossible', e.message, 'err'); return []; });
  return files && files[0] ? files[0].path : null;
}
async function storeDroppedImage(files, p, sub) {
  const f = files.find((x) => /^image\//.test(x.type) || /\.(jpe?g|png|gif|webp|heic|tiff?)$/i.test(x.name));
  if (!f) { toast('Ce n’est pas une image', '', 'err'); return null; }
  try { return (await storeDroppedFile(f, safeFolder(p.title) + '/' + sub)).path; } catch (e) { toast('Import impossible', e.message, 'err'); return null; }
}

/* Vignette d'un plan du découpage : glisser, importer ou choisir une image */
function shotThumb(p, s, onChange, big) {
  const box = h('div', { class: 'shot-th' + (big ? ' big' : '') });
  const set = (path) => { if (path === undefined) return; delete s.photoAr; if (path) s.photo = path; else delete s.photo; onChange && onChange(); paint(); };
  const menu = (e) => popMenu(e.currentTarget, [
    { label: 'Importer une image…', icon: 'upload', run: async () => { const x = await importOneImage(); if (x) set(x); } },
    { label: 'Choisir dans le projet', icon: 'image', run: async () => { const x = await pickProjectImage(p, `Image du plan ${s.scene}.${s.number}`); if (x) set(x); } },
    { label: 'Chercher une référence (IA, Are.na, films)…', icon: 'search', run: () => refSearch(p, { title: `Référence pour le plan ${s.scene}.${s.number}`, context: shotRefContext(p, s), folder: safeFolder(p.title) + '/Découpage', onPick: (x) => set(x) }) },
    ...(s.photo ? [{ label: 'Voir en grand', icon: 'expand', run: () => modal({ title: `Plan ${s.scene}.${s.number}`, size: 'xl', body: h('img', { src: Bridge.urlFor(s.photo), style: { width: '100%', borderRadius: '10px', display: 'block' } }) }) }, '-', { label: 'Retirer l’image', icon: 'x', run: () => set(null) }] : [])
  ]);
  // format de l'image : le cadre suit (vertical, carré, scope…)
  const fit = (r) => {
    r = s.photo && r ? clamp(r, 0.4, 3) : 0;
    box.classList.toggle('fit', !!r); box.classList.toggle('tall', !!r && r < 0.95);
    if (r) box.style.setProperty('--ar', String(r)); else box.style.removeProperty('--ar');
  };
  function paint() {
    box.innerHTML = '';
    const u = s.photo ? Bridge.urlFor(s.photo) : '';
    if (s.photo && !u) Bridge.hydrate([s.photo]).then(() => Bridge.urlFor(s.photo) && paint());
    fit(s.photoAr);
    const im = u ? h('img', { src: u, alt: '', onload: () => { const r = im.naturalWidth / im.naturalHeight; if (r && Math.abs(r - (s.photoAr || 0)) > 0.01) { s.photoAr = Math.round(r * 1000) / 1000; fit(s.photoAr); save(p); } } }) : null;
    box.append(u ? h('button', { class: 'shot-img', title: 'Image du plan', onclick: menu }, im)
      : h('button', { class: 'shot-add', title: 'Ajouter une image (ou glisse-la ici)', onclick: menu, html: icon('image') + (big ? '<span>Glisse une image ou clique</span>' : '') }));
  }
  Views.lieux.dropTarget(box, async (files) => { const path = await storeDroppedImage(files, p, 'Découpage'); if (path) set(path); });
  paint();
  return box;
}

Views.project = {
  _last: {},
  render(view, [id, tab]) {
    const p = project(id); tab = tab || (Capsules.is(p) ? 'videos' : 'apercu');
    if (!p) { view.append(h('div', { class: 'page' }, h('h1', { class: 'page-title' }, 'Projet introuvable'), h('a', { href: '#/projets' }, 'Retour aux projets'))); return; }
    const page = h('div', { class: 'page' + (Versioning.ro() ? ' ro-page' : '') });
    document.body.classList.toggle('ro-mode', Versioning.ro());
    if (Versioning.ro()) Versioning.snap = { id: p.id, json: JSON.stringify(p) };
    page.append(Capsules.free(p) ? '' : Versioning.bar(p), Views.project.hero(p));
    const prod = PROJECT_GROUPS[1], group = prod.tabs.some((t) => t[0] === tab) ? prod : null;
    if (group) Views.project._last[p.id + group.key] = tab;
    const go = (k) => () => App.go(`#/projet/${p.id}/${k}`);
    const counts = projectCounts(p);
    const nav = h('div', { class: 'pnav', role: 'tablist' },
      h('button', { class: 'pnav-home' + (tab === 'apercu' ? ' on' : ''), title: 'Vue d’ensemble', onclick: go('apercu'), html: icon('home') }),
      Capsules.is(p) ? h('button', { class: 'pnav-tab' + (tab === 'videos' ? ' on' : ''), role: 'tab', style: { '--gc': colorVar('orange') }, onclick: go('videos'), html: `<span class="pnav-ic">${icon('video')}</span><b>Vidéos</b>${(p.videos || []).length ? `<em>${p.videos.length}</em>` : ''}` }) : null,
      ...PROJECT_MAIN.filter(([k]) => !Capsules.free(p) || counts[k] || tab === k || !['decoupage', 'ecriture'].includes(k)).map(([k, l, ic, c], i) => h('button', { class: 'pnav-tab' + (tab === k ? ' on' : ''), role: 'tab', style: { '--gc': colorVar(c) }, title: `${l} (⌃${i + 1})`, onclick: go(k),
        html: `<span class="pnav-ic">${icon(ic)}</span><b>${l}</b>${counts[k] ? `<em>${counts[k]}</em>` : ''}` })),
      h('button', { class: 'pnav-tab prod' + (group ? ' on' : ''), style: { '--gc': colorVar(prod.color) }, title: 'Production : feuille de service, autorisations, équipe, figurants, planning (⌃8)', onclick: go(Views.project._last[p.id + prod.key] || prod.tabs[0][0]),
        html: `<span class="pnav-ic">${icon('folder')}</span><b>Production</b>` }),
      h('span', { class: 'spacer' }), Savoir.button(p, tab),
      h('button', { class: 'btn primary pdf-btn' + (tab === 'documents' ? ' on' : ''), html: icon('file') + 'Document PDF', onclick: () => Dossier.chooser(p) }));
    page.append(nav);
    if (group) {
      const tabs = h('div', { class: 'tabs sub', role: 'tablist', style: { '--gc': colorVar(group.color) } });
      for (const [k, l, ic] of group.tabs) tabs.append(h('button', { class: tab === k ? 'on' : '', role: 'tab', onclick: go(k), html: `${icon(ic)}${l}${counts[k] ? `<span class="badge">${counts[k]}</span>` : ''}` }));
      page.append(tabs);
    }
    const body = h('div', { class: 'pbody' });
    page.append(body);
    if (!Views.project._keys) {
      Views.project._keys = true;
      document.addEventListener('keydown', (e) => {
        if (!e.ctrlKey || e.metaKey || e.altKey) return;
        const m = /^#\/projet\/([^/?]+)/.exec(location.hash), d = /^Digit([1-8])$/.exec(e.code || '');
        if (!m || !d) return;
        e.preventDefault();
        const i = Number(d[1]) - 1, pid = m[1], pg = PROJECT_GROUPS[1];
        App.go(`#/projet/${pid}/${i < PROJECT_MAIN.length ? PROJECT_MAIN[i][0] : Views.project._last[pid + pg.key] || pg.tabs[0][0]}`);
      });
    }
    view.append(page);
    const fn = Views.project.tabs[tab] || Views.project.tabs.apercu;
    const done = fn(body, p);
    if (!Versioning.ro()) return () => { document.body.classList.remove('ro-mode'); if (typeof done === 'function') done(); };
    const un = Versioning.watch(body), un2 = Versioning.watch(page.querySelector('.proj-hero'));
    return () => { un(); un2(); document.body.classList.remove('ro-mode'); if (typeof done === 'function') done(); };
  },

  /* Photo de couverture : importer, choisir dans le projet, retirer */
  coverMenu(p, anchor) {
    const set = (path) => { if (!path) return; p.cover = path; save(p); App.rerender(); toast('Couverture mise à jour', ''); };
    popMenu(anchor, [
      { label: 'Importer une photo…', icon: 'upload', run: async () => set(await importOneImage()) },
      { label: 'Choisir dans le projet', icon: 'image', run: async () => set(await pickProjectImage(p, 'Photo de couverture')) },
      ...(p.cover ? ['-', { label: 'Retirer la couverture', icon: 'x', run: () => { delete p.cover; save(p); App.rerender(); } }] : [])
    ]);
  },

  hero(p) {
    const st = projectStats(p);
    const shootDays = DB.events.filter((e) => e.projectId === p.id && e.type === 'Tournage').length;
    const dl = p.deliveryDate ? daysUntil(p.deliveryDate) : null;
    const cu = coverURL(p);
    const hero = h('div', { class: 'proj-hero' + (cu ? ' has-cover' : ''), style: { '--pc': colorVar(p.color), '--cover': cu ? `url("${cu}")` : null } });
    // Glisser une photo sur le bandeau = nouvelle couverture
    Views.lieux.dropTarget(hero, async (files) => { const path = await storeDroppedImage(files, p, 'Couverture'); if (path) { p.cover = path; save(p); App.rerender(); } });
    const left = h('div');
    const fo = DB.folders.find((x) => x.id === p.folderId);
    left.append(h('div', { class: 'crumbs', html: `<a href="#/projets">Projets</a>${icon('right')}${fo ? `<a href="#/projets?dossier=${fo.id}">${esc(fo.name)}</a>${icon('right')}` : ''}<span>${esc(p.type)}${p.client ? ' · ' + esc(p.client) : ''}</span>` }));
    left.append(h('h1', null, p.title));
    left.append(h('p', null, p.logline || 'Ajoute un pitch dans la vue d’ensemble.'));
    const right = h('div');
    const tools = h('div', { class: 'row', style: { justifyContent: 'flex-end', gridColumn: '2', marginTop: '-4px' } },
      h('button', { class: 'btn sm cover-btn', html: icon('image') + (p.cover ? 'Couverture' : 'Ajouter une photo de couverture'), onclick: (e) => Views.project.coverMenu(p, e.currentTarget) }),
      h('button', { class: 'btn sm sc-open', html: icon('eye') + 'Vitrine', title: 'Le projet présenté en plein écran, mis en page', onclick: () => projectShowcase(p) }),
      p.shots.length ? h('button', { class: 'btn primary shoot-cta-hero', html: icon('camera') + 'Prises et rushs', title: 'Plein écran pour le plateau : plans, plan au sol, prises et rushs', onclick: () => Versioning.shoot(p, '') }) : null,
      h('button', { class: 'btn sm', html: icon('clap') + 'Jour de tournage', title: 'Horaires, plans à cocher et sac à préparer', onclick: () => App.go('#/tournage/' + p.id) }),
      h('button', { class: 'btn sm', html: icon('clock') + 'Fiche récap', title: 'Arrivée, départ, adresse : à envoyer à l’équipe', onclick: () => Recap.ofProject(p) }),
      h('button', { class: 'btn sm dark', html: icon('send') + 'Envoyer le dossier', onclick: () => Dossier.sendMail(p, Dossier.ALL, 'Dossier de production', 'tpl-dossier') }),
      h('button', { class: 'btn sm ro-free', html: icon('more'), title: 'Plus d’actions', onclick: (e) => popMenu(e.currentTarget, [
        { label: 'Renommer', icon: 'edit', run: () => Views.projects.rename(p) },
        { label: 'Ranger dans un dossier…', icon: 'folder', run: () => setTimeout(() => Views.projects.moveMenu(p, document.querySelector('.proj-hero .ro-free') || document.body), 30) },
        { label: 'Dupliquer le projet', icon: 'copy', run: () => { const c = clone(p); c.id = uid('p'); c.title = p.title + ' (copie)'; c.createdAt = c.updatedAt = new Date().toISOString(); DB.projects.unshift(c); save(c); App.go('#/projet/' + c.id); } },
        { label: 'Exporter le projet (JSON)', icon: 'download', run: () => Bridge.call('saveText', { filename: slugify(p.title) + '.plateau.json', text: JSON.stringify(p, null, 2), folder: slugify(p.title) }).then((r) => r && r.path && toast('Projet exporté', r.path)) },
        '-',
        { label: 'Supprimer le projet', icon: 'trash', danger: true, run: () => Views.projects.remove([p]) }
      ]) }));
    hero.append(left, right, h('div'), tools);
    tools.style.gridColumn = '1 / -1';
    return hero;
  },

  tabs: {
    connaissances: (body, p) => Savoir.tab(body, p),
    videos: (body, p) => Capsules.tab(body, p),
    /* ---------- Vue d'ensemble ---------- */
    apercu(body, p) {
      const ch = () => save(p);
      const cols = h('div', { class: 'cols side' });
      const info = h('div', { class: 'panel' }, h('h2', { class: 'sec' }, 'Fiche du projet'));
      const g = h('div', { class: 'form-grid' });
      const refreshHero = debounce(() => { const old = $('.proj-hero'); if (old) old.replaceWith(Views.project.hero(p)); }, 600);
      const add = (label, key, opt = {}, cls = '') => g.append(field(label, input(p, key, opt, () => { ch(); if (['title', 'logline', 'type', 'client', 'budgetTotal', 'deliveryDate'].includes(key)) refreshHero(); }), cls));
      add('Titre', 'title', {}, 'full'); add('Type', 'type', { type: 'select', options: PROJECT_TYPES }); add('Étape', 'status', { type: 'select', options: STATUSES }); add('Dossier', 'folderId', { type: 'select', options: Views.projects.folderOptions() }); add('Client / production', 'client');
      add('Réalisation', 'director'); add('Production', 'producer'); add('Format image', 'format', { placeholder: 'Ex. 2,39:1 · UHD 25p' }); add('Durée', 'duration', { placeholder: 'Ex. 3 min 40' });
      for (const [label, key] of [['Début du tournage', 'startDate'], ['Fin du tournage', 'endDate']]) g.append(field(label, dateTBD(p, key, () => { ch(); refreshHero(); })));
      add('Livraison', 'deliveryDate', { type: 'date' }); add('Budget total (€)', 'budgetTotal', { type: 'number', step: 50 });
      add('Pitch (une phrase)', 'logline', { type: 'textarea', rows: 2 }, 'full');
      g.append(h('p', { class: 'dim full', style: { margin: 0, fontSize: '12.5px' } }, 'Synopsis, note d’intention et dialogues : atelier Écriture › Textes & scénario.'));
      info.append(g);

      const right = h('div', { class: 'stack' });
      const cu = coverURL(p);
      const coverP = h('div', { class: 'panel cover-panel' },
        h('div', { class: 'panel-head' }, h('h3', { class: 'sub' }, 'Photo de couverture'), h('div', { class: 'actions' }, h('button', { class: 'btn sm ghost', html: icon(cu ? 'edit' : 'plus') + (cu ? 'Changer' : 'Ajouter'), onclick: (e) => Views.project.coverMenu(p, e.currentTarget) }))),
        cu ? h('img', { class: 'cover-prev', src: cu, alt: '' }) : h('button', { class: 'cover-empty', onclick: (e) => Views.project.coverMenu(p, e.currentTarget), html: `${icon('image')}<span>Glisse une photo ici ou clique.<br><small>Elle sert d’affiche au projet et de couverture aux PDF.</small></span>` }));
      Views.lieux.dropTarget(coverP, async (files) => { const path = await storeDroppedImage(files, p, 'Couverture'); if (path) { p.cover = path; save(p); App.rerender(); } });
      right.append(coverP);
      right.append(h('div', { class: 'panel' }, h('h3', { class: 'sub' }, 'Couleur du projet'), colorPicker(p.color, (c) => { p.color = c; ch(); refreshHero(); })));
      const tasksP = h('div', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h3', { class: 'sub' }, 'Tâches'), h('span', { class: 'dim', style: { marginLeft: 'auto', fontSize: '12px' } }, `${p.tasks.filter((t) => t.done).length}/${p.tasks.length}`)));
      const list = h('div', { class: 'tasks' });
      const drawTasks = () => {
        list.innerHTML = '';
        for (const t of p.tasks) {
          const cb = h('input', { type: 'checkbox', class: 'check' }); cb.checked = !!t.done; cb.style.accentColor = 'var(--c-lime)';
          const txt = h('input', { type: 'text', value: t.text });
          const due = h('input', { type: 'date', class: 'cell', value: t.due || '', style: { width: '130px', minWidth: '0' }, title: 'Échéance' });
          const row = h('div', { class: 'task' + (t.done ? ' done' : '') }, cb, txt, due, h('button', { class: 'btn icon sm ghost', html: icon('x'), onclick: () => { p.tasks.splice(p.tasks.indexOf(t), 1); ch(); drawTasks(); } }));
          cb.addEventListener('change', () => { t.done = cb.checked; row.classList.toggle('done', t.done); ch(); });
          txt.addEventListener('input', () => { t.text = txt.value; ch(); });
          due.addEventListener('change', () => { t.due = due.value; ch(); });
          list.append(row);
        }
        const nt = h('input', { class: 'input', placeholder: 'Nouvelle tâche, puis Entrée' });
        nt.addEventListener('keydown', (e) => { if (e.key === 'Enter' && nt.value.trim()) { p.tasks.push({ id: uid('k'), text: nt.value.trim(), done: false }); ch(); drawTasks(); list.querySelector('.input').focus(); } });
        list.append(h('div', { style: { marginTop: '8px' } }, nt));
      };
      drawTasks(); tasksP.append(list); right.append(tasksP);

      const evs = DB.events.filter((e) => e.projectId === p.id && toDate(e.end || e.start) >= new Date()).sort((a, b) => toDate(a.start) - toDate(b.start)).slice(0, 4);
      const pl = h('div', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h3', { class: 'sub' }, 'Prochaines dates'), h('div', { class: 'actions' }, h('button', { class: 'btn sm ghost', html: icon('plus') + 'Ajouter', onclick: () => Views.calendar.edit({ projectId: p.id, start: isoLocal(new Date(Date.now() + 864e5)) }) }))));
      const plist = h('div', { class: 'pill-list' });
      for (const e of evs) plist.append(h('div', { class: 'pill-row', onclick: () => Views.calendar.edit(e), html: `<div class="grow"><b>${esc(e.title)}</b><small>${esc(fmt.dateLong(e.start))}${e.allDay ? '' : ' · ' + fmt.time(e.start)}</small></div><span class="round-act" style="background:${colorVar(EVENT_COLORS[e.type] || 'sand')};color:var(--ink)">${icon('calendar')}</span>` }));
      if (!evs.length) plist.append(h('p', { class: 'dim', style: { margin: 0 } }, 'Aucune date à venir.'));
      pl.append(plist); right.append(pl);
      cols.append(info, right);
      body.append(cols);
    },

    /* ---------- Moodboard ---------- */
    moodboard(body, p) {
      const ch = () => save(p);
      const view = App.query().v === 'refs' ? 'refs' : 'planches';
      const nRef = p.inspirations.filter((x) => x.kind !== 'image' && x.kind !== 'palette' && x.kind !== 'clip').length;
      body.append(h('div', { class: 'seg mood-switch' },
        h('button', { class: view === 'planches' ? 'on' : '', onclick: () => App.go(`#/projet/${p.id}/moodboard`), html: icon('layers') + ' Planche' }),
        h('button', { class: view === 'refs' ? 'on' : '', onclick: () => App.go(`#/projet/${p.id}/moodboard?v=refs`), html: icon('video') + ` Vidéos & références${nRef ? ' · ' + nRef : ''}` })));
      if (view === 'planches') return Views.board.render(body, p);
      const bar = h('div', { class: 'row wrap', style: { marginBottom: '18px' } },
        h('button', { class: 'btn primary', html: icon('video') + 'Vidéo de référence', onclick: () => addLink('video') }),
        h('button', { class: 'btn', html: icon('upload') + 'Vidéo du Mac', onclick: addLocalVideo }),
        h('button', { class: 'btn', html: icon('image') + 'Image', onclick: addImage }),
        h('button', { class: 'btn', html: icon('link') + 'Lien', onclick: () => addLink('link') }),
        h('button', { class: 'btn', html: icon('palette') + 'Palette', onclick: addPalette }),
        h('button', { class: 'btn', html: icon('note') + 'Note', onclick: () => edit({ id: uid('i'), kind: 'note', title: '', note: '' }, true) }));
      body.append(bar);
      const mood = h('div', { class: 'mood' });
      body.append(mood);
      function draw() {
        mood.innerHTML = '';
        if (!p.inspirations.length) { mood.replaceWith(emptyState('Rassemble ici tes références : vidéos YouTube, Vimeo ou Instagram, photogrammes, palettes, notes de mise en scène.', null)); return; }
        for (const it of p.inspirations) mood.append(item(it));
      }
      function item(it) {
        const el = h('div', { class: 'mood-item' });
        const v = it.kind === 'video' || it.kind === 'link' ? parseVideoURL(it.url) : null;
        let media = null;
        const folder = 'Moodboard/' + p.title.replace(/[\/:]/g, '-');
        if (it.kind === 'video' || (v && v.provider === 'Instagram')) {
          // La vidéo se lit directement dans la carte
          const igFetch = v && v.provider === 'Instagram' && !it.path && Bridge.native && !it.igError && !VIDEO_FETCHING.has(it.id);
          if (it.path) {
            media = h('video', { class: 'mood-media', src: Bridge.urlFor(it.preview || it.path), controls: true, preload: 'metadata', playsinline: true });
            const mv = media;
            mv.addEventListener('error', () => {
              if (!Bridge.native || it.preview || mv.dataset.retry) return;
              mv.dataset.retry = '1';
              Bridge.call('videoPreview', { path: it.path, copy: true }).then((r) => { it.preview = r.path; ch(); mv.src = Bridge.urlFor(r.path); }).catch(() => {});
            });
            media.addEventListener('loadedmetadata', () => { if (media.videoWidth) media.style.aspectRatio = `${media.videoWidth} / ${media.videoHeight}`; });
          } else if (igFetch) {
            // Instagram : on récupère la vidéo seule (sans l'habillage) pour la lire et la capturer
            el.append(h('div', { class: 'mood-media ig-loading', html: `${icon('video')}<span>Récupération de la vidéo Instagram…</span>` }));
            if (!IG_PENDING.has(it.id)) {
              IG_PENDING.add(it.id);
              setTimeout(() => Bridge.call('instagramMedia', { url: it.url, project: p.title, name: it.title || '' })
                .then((r) => { it.path = r.path; if (r.kind === 'image') it.kind = 'image'; })
                .catch((e) => { it.igError = e.message; toast('Instagram', e.message, 'err'); })
                .finally(() => { IG_PENDING.delete(it.id); ch(); draw(); }), 30);
            }
          } else if (v && v.provider !== 'Fichier') media = h('iframe', { class: 'mood-media' + (v.vertical ? ' vertical' : ''), src: videoEmbedURL(v, false), loading: 'lazy', allow: 'autoplay; fullscreen; picture-in-picture; encrypted-media', allowfullscreen: true });
          else if (v) media = h('video', { class: 'mood-media', src: it.url, controls: true, preload: 'metadata', playsinline: true });
          if (media) el.append(media);
          else el.append(h('div', { class: 'thumb', style: { display: 'grid', placeItems: 'center' }, html: icon('video') }));
        } else if (it.kind === 'clip') {
          const L = clipLoop(it);
          el.append(L ? h('div', { class: 'mood-media clip-card' + (clipRatio(it) < 1 ? ' tall' : ''), style: { aspectRatio: String(clipRatio(it)) } }, L.el, h('span', { class: 'clip-badge', html: icon('play') + ((it.end - it.start) || 0).toFixed(1).replace('.', ',') + ' s' })) : h('div', { class: 'thumb', style: { display: 'grid', placeItems: 'center' }, html: icon('video') }));
        } else if (it.kind === 'image') el.append(h('img', { class: 'thumb free', src: it.path ? Bridge.urlFor(it.path) : it.url, alt: it.title || '', loading: 'lazy' }));
        else if (it.kind === 'palette') el.append(h('div', { class: 'swatches', html: (it.colors || []).map((c) => `<i style="background:${esc(c)}"><span>${esc(c)}</span></i>`).join('') }));
        const b = h('div', { class: 'body' });
        if (it.title) b.append(h('b', null, it.title));
        if (it.kind === 'link' && it.url) b.append(h('a', { href: it.url, target: '_blank', rel: 'noopener', style: { fontSize: '12.5px' } }, domainOf(it.url)));
        if (it.note) b.append(h('p', null, it.note));
        if (b.childNodes.length) el.append(b);
        el.append(h('div', { class: 'tools' },
          it.igError && Bridge.native ? h('button', { class: 'btn icon sm', title: 'Réessayer de récupérer la vidéo', html: icon('rotate'), onclick: () => { delete it.igError; draw(); } }) : null,
          media ? h('button', { class: 'btn icon sm', title: 'Capturer ce moment', html: icon('camera'), onclick: async () => {
            try { const c = await captureMedia(media, { title: it.title, folder }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); addCapture(it, c); toast('Capture ajoutée', c.time ? 'à ' + c.time : it.title || ''); }
            catch (e) { toast('Capture impossible', e.message, 'err'); }
          } }) : null,
          it.kind === 'video' || (it.kind === 'link' && v && v.provider !== 'Fichier') || (it.kind === 'link' && v) ? h('button', { class: 'btn icon sm', title: 'Créer un clip (début–fin) pour le moodboard', html: icon('video'), onclick: () => { const at = media && media.tagName === 'VIDEO' ? media.currentTime : 0; if (media && media.tagName === 'VIDEO') media.pause(); openClip(it, at); } }) : null,
          media ? h('button', { class: 'btn icon sm', title: 'Agrandir', html: icon('expand'), onclick: () => { if (media.tagName === 'VIDEO') media.pause(); playVideo({ url: it.url, path: it.path, title: it.title, note: it.note, folder, capture: (c) => addCapture(it, c) }); } }) : null,
          it.kind === 'image' || it.kind === 'palette' ? h('button', { class: 'btn icon sm', title: 'Ranger dans une planche (' + catOf(it) + ')', html: icon('layers'), onclick: (e) => popMenu(e.currentTarget, moodCats(p).map((c) => ({ label: (c === catOf(it) ? '✓ ' : '') + c, icon: 'layers', run: () => { moodSetCat(p, it, c); toast('Image rangée', 'Planche « ' + c + ' »'); draw(); } }))) }) : null,
          it.url ? h('button', { class: 'btn icon sm', title: 'Ouvrir', html: icon('external'), onclick: () => Bridge.call('openURL', { url: it.url }) }) : null,
          h('button', { class: 'btn icon sm', title: 'Modifier', html: icon('edit'), onclick: () => edit(it) }),
          h('button', { class: 'btn icon sm', title: 'Supprimer', html: icon('trash'), onclick: () => { p.inspirations.splice(p.inspirations.indexOf(it), 1); ch(); draw(); } })));
        return el;
      }
      async function edit(it, isNew) {
        const fields = [{ key: 'title', label: 'Titre', full: true }];
        if (it.kind === 'video' || it.kind === 'link' || (it.kind === 'image' && !it.path)) fields.push({ key: 'url', label: 'Adresse (URL)', full: true });
        fields.push({ key: 'note', label: 'Ce que tu en retiens', type: 'textarea', full: true, rows: 4 });
        if (it.kind === 'palette') fields.push({ key: 'colorsText', label: 'Couleurs (hex, séparées par des espaces)', full: true });
        const v = await formModal({ title: isNew ? 'Ajouter au moodboard' : 'Modifier', fields, values: Object.assign({}, it, { colorsText: (it.colors || []).join(' ') }) });
        if (!v) return;
        Object.assign(it, v);
        if (it.kind === 'palette') it.colors = (v.colorsText || '').split(/[\s,]+/).filter((c) => /^#?[0-9a-f]{3,8}$/i.test(c)).map((c) => (c[0] === '#' ? c : '#' + c));
        delete it.colorsText;
        if (isNew) p.inspirations.unshift(it);
        ch(); draw();
      }
      async function addLink(kind) {
        const v = await formModal({ title: kind === 'video' ? 'Vidéo de référence' : 'Lien', fields: [{ key: 'url', label: kind === 'video' ? 'Lien YouTube, Vimeo, Instagram ou fichier vidéo' : 'Adresse (URL)', full: true, required: true, placeholder: 'https://…' }, { key: 'title', label: 'Titre', full: true }, { key: 'note', label: 'Ce que tu en retiens (plan, lumière, rythme…)', type: 'textarea', full: true }] });
        if (!v) return;
        const it = Object.assign({ id: uid('i'), kind }, v);
        if (!it.title && kind === 'video') {
          try { const pv = parseVideoURL(it.url); const api = pv && pv.provider === 'YouTube' ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(it.url)}` : pv && pv.provider === 'Vimeo' ? `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(it.url)}` : null; if (api) { const j = JSON.parse(await Bridge.call('fetchText', { url: api })); it.title = j.title || ''; it.author = j.author_name || ''; } } catch { /* titre facultatif */ }
        }
        p.inspirations.unshift(it); ch(); draw();
        // une vidéo : on choisit tout de suite le passage à garder
        if (parseVideoURL(it.url)) openClip(it);
      }
      function openClip(it, at = 0) {
        clipPicker(it, { p, cats: moodCats(p), cat: 'Inspiration', at, project: p.title, onClose: () => { ch(); if (body.isConnected) draw(); } });
      }
      async function addImage() {
        const files = await Bridge.call('importFiles', { category: 'Image', accept: 'image/*' }).catch((e) => { toast('Import impossible', e.message, 'err'); return []; });
        for (const f of files || []) {
          const m = { id: uid('m'), name: f.name, path: f.path, size: f.size, kind: 'image', category: 'Image', tags: [slugify(p.title)], note: '', createdAt: new Date().toISOString() };
          DB.media.unshift(m);
          p.inspirations.unshift({ id: uid('i'), kind: 'image', path: f.path, mediaId: m.id, title: f.name.replace(/\.[^.]+$/, ''), note: '' });
        }
        if (files && files.length) { ch(); draw(); }
      }
      function addCapture(src, c) {
        const i = p.inspirations.indexOf(src);
        const n = p.inspirations.filter((x) => x.from === src.id).length;
        p.inspirations.splice(i + 1 + n, 0, { id: uid('i'), kind: 'image', path: c.path, from: src.id, title: (src.title || 'Capture') + (c.time ? ' · ' + c.time : ''), note: '' });
        ch(); draw();
      }
      async function addLocalVideo() {
        const files = await Bridge.call('importFiles', { category: 'Vidéo', accept: 'video/*' }).catch((e) => { toast('Import impossible', e.message, 'err'); return []; });
        for (const f of (files || []).reverse()) p.inspirations.unshift({ id: uid('i'), kind: 'video', path: f.path, title: f.name.replace(/\.[^.]+$/, ''), note: '' });
        if (files && files.length) { ch(); draw(); }
      }
      function addPalette() { edit({ id: uid('i'), kind: 'palette', title: 'Palette', colors: [], note: '' }, true); }
      draw();
    },

    /* ---------- Son & musique ---------- */
    son(body, p) {
      const ch = () => save(p);
      Views.music.top(body, p, () => draw());
      body.append(h('h2', { class: 'sec mu-proj-h' }, 'Dans le projet'));
      body.append(h('div', { class: 'row wrap', style: { marginBottom: '18px' } },
        h('button', { class: 'btn primary', html: icon('upload') + 'Importer des sons', onclick: () => importTo('SFX') }),
        h('button', { class: 'btn', html: icon('music') + 'Importer des musiques', onclick: () => importTo('Musique') }),
        h('button', { class: 'btn', html: icon('layers') + 'Choisir dans la médiathèque', onclick: pick }),
        h('button', { class: 'btn', html: icon('link') + 'Ajouter un lien', onclick: addLink })));
      const box = h('div');
      body.append(box);
      function draw() {
        box.innerHTML = '';
        for (const cat of ['Musique', 'SFX', 'Lien']) {
          const items = p.sounds.filter((s) => (s.spotify ? 'Musique' : s.url && !s.mediaId ? 'Lien' : s.kind) === cat);
          if (!items.length) continue;
          const panel = h('div', { class: 'panel flush', style: { marginBottom: '16px' } }, h('div', { style: { padding: '14px 16px 6px' } }, h('h2', { class: 'sec', style: { margin: 0 } }, cat === 'SFX' ? 'Effets sonores' : cat === 'Musique' ? 'Musiques' : 'Liens')));
          for (const s of items) {
            const m = s.mediaId && DB.media.find((x) => x.id === s.mediaId);
            const usage = h('input', { class: 'cell', placeholder: 'Usage : séquence, timecode, intention…', value: s.note || '' });
            usage.addEventListener('input', () => { s.note = usage.value; ch(); });
            const del = h('button', { class: 'btn icon sm ghost', html: icon('x'), title: 'Retirer du projet', onclick: () => { p.sounds.splice(p.sounds.indexOf(s), 1); ch(); draw(); } });
            if (m) panel.append(Player.row(m, { middle: usage, end: del }));
            else if (s.spotify) panel.append(Views.music.row(s, usage, del));
            else panel.append(h('div', { class: 'track' }, h('a', { class: 'play', href: s.url, target: '_blank', html: icon('external') }), h('div', { class: 'name', html: `${esc(s.title || domainOf(s.url))}<small>${esc(domainOf(s.url))}</small>` }), usage, h('span'), del));
          }
          box.append(panel);
        }
        if (!p.sounds.length) box.append(emptyState('Ajoute les musiques et effets sonores du projet : titres proposés ci-dessus, sons de Krotos ou fichiers du Mac.', null));
      }
      async function importTo(category) {
        const files = await Bridge.call('importFiles', { category, accept: 'audio/*' }).catch((e) => { toast('Import impossible', e.message, 'err'); return []; });
        for (const f of files || []) { const m = Media.add(f, category, [slugify(p.title)]); p.sounds.push({ id: uid('so'), kind: category, mediaId: m.id, title: m.name, note: '' }); }
        if (files && files.length) { save(); ch(); draw(); }
      }
      function pick() {
        const audio = DB.media.filter((m) => m.kind === 'audio');
        if (!audio.length) { toast('Médiathèque vide', 'Importe d’abord des sons.'); return; }
        const list = h('div', { class: 'list', style: { maxHeight: '50vh', overflowY: 'auto' } });
        for (const m of audio) {
          const already = p.sounds.some((s) => s.mediaId === m.id);
          list.append(h('div', { class: 'list-item', onclick: () => { if (!already) { p.sounds.push({ id: uid('so'), kind: m.category === 'Musique' ? 'Musique' : 'SFX', mediaId: m.id, title: m.name, note: '' }); ch(); draw(); } md.close(); }, html: `<span class="tile sm round" style="--tc:var(--c-pink)">${icon(m.category === 'Musique' ? 'music' : 'wave')}</span><div class="grow"><div class="title">${esc(m.name)}</div><div class="meta">${esc(m.category)}${m.tags && m.tags.length ? ' · ' + esc(m.tags.join(', ')) : ''}</div></div>${already ? '<span class="chip ok">déjà ajouté</span>' : ''}` }));
        }
        const md = modal({ title: 'Choisir dans la médiathèque', body: list, size: 'lg' });
      }
      async function addLink() {
        const v = await formModal({ title: 'Lien vers un son', fields: [{ key: 'url', label: 'Adresse', required: true, full: true }, { key: 'title', label: 'Titre', full: true }, { key: 'kind', label: 'Type', type: 'select', options: ['SFX', 'Musique'] }] , values: { kind: 'SFX' } });
        if (!v) return; p.sounds.push({ id: uid('so'), kind: v.kind, url: v.url, title: v.title, note: '' }); ch(); draw();
      }
      draw();
      return () => Player.stop();
    },

    /* ---------- Découpage technique ---------- */
    decoupage(body, p) {
      ensureSequences(p);
      const q = App.query();
      const view = q.v === 'storyboard' ? 'storyboard' : 'table';
      const only = q.s && p.sequences.some((x) => x.id === q.s) ? q.s : '';
      const url = (o = {}) => { const v = 'v' in o ? o.v : view === 'storyboard' ? 'storyboard' : ''; const s = 's' in o ? o.s : only; const qs = [v && 'v=' + v, s && 's=' + s].filter(Boolean).join('&'); return `#/projet/${p.id}/decoupage${qs ? '?' + qs : ''}`; };
      const shotsOf = (sq) => p.shots.filter((s) => s.scene === sq.num);
      const ch = () => { save(p); stats(); drawBar(); };
      const groups = new Map();
      let focusId = '';
      // remet p.shots dans l'ordre des séquences, à partir des listes affichées
      const sync = () => {
        const all = p.sequences.flatMap((sq) => (groups.get(sq.id) || shotsOf(sq)).filter((s) => s.scene === sq.num));
        const orphans = p.shots.filter((s) => !p.sequences.some((x) => x.num === s.scene));
        p.shots.splice(0, p.shots.length, ...all, ...orphans);
      };

      const head = h('div', { class: 'row wrap', style: { marginBottom: '12px' } });
      const stats = () => {
        const tot = sum(p.shots, (s) => s.duration);
        head.innerHTML = '';
        head.append(
          h('div', { class: 'seg' },
            h('button', { class: view === 'table' ? 'on' : '', onclick: () => App.go(url({ v: '' })), html: icon('list') + ' Tableau' }),
            h('button', { class: view === 'storyboard' ? 'on' : '', onclick: () => App.go(url({ v: 'storyboard' })), html: icon('image') + ' Storyboard' })),
          h('span', { class: 'spacer' }),
          p.shots.length ? h('button', { class: 'shoot-cta', title: 'Plein écran pour le plateau : plans, plan au sol, prises et rushs', onclick: () => Versioning.shoot(p, only, () => { stats(); drawBar(); draw(); }),
            html: `<span class="sc-ic">${icon('clap')}</span><span class="sc-t"><b>Mode tournage</b><small>${p.shots.filter((s) => s.status === 'Tourné' || s.status === 'Validé').length}/${p.shots.length} plans tournés</small></span>` }) : null,
          h('button', { class: 'btn sm', html: icon('file') + 'PDF', onclick: () => Dossier.preview(p, [view === 'storyboard' ? 'storyboard' : 'decoupage'], view === 'storyboard' ? 'Storyboard' : 'Découpage technique') }),
          h('button', { class: 'btn sm', html: icon('send') + 'Envoyer', onclick: () => Dossier.sendMail(p, ['decoupage'], 'Découpage technique', 'tpl-dossier') }));
      };

      // barre des séquences : filtre + nouvelle séquence
      const bar = h('div', { class: 'seq-bar' });
      const addSeq = () => {
        const sq = newSequence(p); p.sequences.push(sq); save(p); focusId = sq.id;
        if (only) App.go(url({ s: sq.id })); else { stats(); drawBar(); draw(); }
      };
      const drawBar = () => {
        bar.innerHTML = '';
        bar.append(h('button', { class: 'seq-chip' + (only ? '' : ' on'), onclick: () => App.go(url({ s: '' })) }, h('b', null, 'Toutes'), h('small', null, String(p.shots.length))));
        for (const sq of p.sequences) bar.append(h('button', { class: 'seq-chip' + (only === sq.id ? ' on' : ''), title: seqLabel(sq), onclick: () => App.go(url({ s: only === sq.id ? '' : sq.id })) },
          h('b', null, sq.num), h('span', null, sq.name || 'Sans nom'), h('small', null, String(shotsOf(sq).length))));
        bar.append(h('button', { class: 'seq-chip add', onclick: addSeq, html: icon('plus') + '<span>Nouvelle séquence</span>' }));
      };

      const newShot = (sq, rows, after) => {
        const b = after || rows[rows.length - 1];
        return { id: uid('s'), scene: sq.num, number: nextShotNumber(rows, after), place: sq.place, intExt: sq.intExt, dayNight: sq.dayNight,
          value: b ? b.value : 'Plan moyen', angle: b ? b.angle : 'Normal', movement: b ? b.movement : 'Fixe', lens: b ? b.lens : '', cast: b ? (b.cast || []).slice() : [],
          duration: '', description: '', dialogue: '', props: '', sound: '', notes: '', status: 'À tourner', floorplan: '', photo: '', takes: 0, good: '' };
      };
      const dupShot = (s, rows) => Object.assign(clone(s), { id: uid('s'), number: nextShotNumber(rows, s), status: 'À tourner', takes: 0, good: '', photo: s.photo });
      const addTemplate = (sq, rows, tpl) => {
        for (const [value, angle, movement, description] of tpl) { const n = newShot(sq, rows); Object.assign(n, { value, angle, movement, description }); rows.push(n); }
        sync(); ch(); draw(); toast('Plans ajoutés', `${tpl.length} plans dans la séquence ${sq.num}`);
      };
      const tplMenu = (sq, rows) => (e) => popMenu(e.currentTarget, SHOT_TEMPLATES.map(([label, tpl]) => ({ label: `${label} (${tpl.length} plans)`, icon: 'layers', run: () => addTemplate(sq, rows, tpl) })));
      // déplacer un plan dans une autre séquence
      const moveShot = (s, num, rows) => {
        const to = p.sequences.find((x) => x.num === num); if (!to) return;
        s.scene = to.num; s.place = to.place; s.intExt = to.intExt; s.dayNight = to.dayNight;
        rows.splice(rows.indexOf(s), 1); const g = groups.get(to.id); if (g) g.push(s);
        sync(); ch(); draw();
      };
      const seqOpts = () => p.sequences.map((x) => [x.num, x.num + (x.name ? ' · ' + x.name : '')]);

      // en-tête d'une séquence : numéro, nom, décor, int/ext, effet
      const seqHead = (sq, rows) => {
        const num = h('input', { class: 'seq-num', value: sq.num, title: 'Numéro de séquence', 'aria-label': 'Numéro de séquence' });
        num.addEventListener('change', () => {
          const v = num.value.trim();
          if (!v || p.sequences.some((x) => x !== sq && x.num === v)) { num.value = sq.num; toast('Numéro déjà utilisé', 'Choisis un autre numéro de séquence.', 'err'); return; }
          for (const s of shotsOf(sq)) s.scene = v; sq.num = v; ch(); draw();
        });
        const name = h('input', { class: 'seq-name', value: sq.name, placeholder: 'Nomme la séquence (ex. La poursuite)', 'aria-label': 'Nom de la séquence' });
        name.addEventListener('input', () => { sq.name = name.value; save(p); drawBar(); });
        const apply = (k, v) => { sq[k] = v; for (const s of shotsOf(sq)) s[k] = v; save(p); };
        const place = h('input', { class: 'seq-in', value: sq.place, placeholder: 'Décor', list: 'seq-places', 'aria-label': 'Décor' });
        place.addEventListener('input', () => apply('place', place.value));
        const sel = (k, opts) => { const x = h('select', { class: 'seq-sel' }, ...opts.map((o) => h('option', { value: o }, o))); x.value = sq[k] || opts[0]; x.addEventListener('change', () => apply(k, x.value)); return x; };
        const i = p.sequences.indexOf(sq);
        const menu = h('button', { class: 'btn icon sm ghost', title: 'Options de la séquence', html: icon('more'), onclick: (e) => popMenu(e.currentTarget, [
          ...(i > 0 ? [{ label: 'Monter', run: () => { p.sequences.splice(i, 1); p.sequences.splice(i - 1, 0, sq); sync(); ch(); draw(); } }] : []),
          ...(i < p.sequences.length - 1 ? [{ label: 'Descendre', run: () => { p.sequences.splice(i, 1); p.sequences.splice(i + 1, 0, sq); sync(); ch(); draw(); } }] : []),
          { label: 'Ajouter un plan', icon: 'plus', run: () => { rows.push(newShot(sq, rows)); sync(); ch(); draw(); } },
          ...(rows.length ? [{ label: 'Renuméroter les plans (1, 2, 3…)', icon: 'list', run: () => { rows.forEach((s, k) => { s.number = String(k + 1); }); ch(); draw(); } }] : []),
          '-',
          { label: 'Supprimer la séquence', icon: 'trash', danger: true, run: async () => {
            const n = shotsOf(sq).length;
            if (!(await confirmBox(`Supprimer « ${seqLabel(sq)} » ?`, n ? `Ses ${n} plan${n > 1 ? 's' : ''} seront supprimés aussi.` : 'Elle ne contient aucun plan.'))) return;
            p.shots.splice(0, p.shots.length, ...p.shots.filter((s) => s.scene !== sq.num)); p.sequences.splice(p.sequences.indexOf(sq), 1); groups.delete(sq.id);
            ch(); if (only) App.go(url({ s: '' })); else draw();
          } }]) });
        // plan au sol de la séquence : hérité par ses plans qui n'en ont pas
        let fpSel = null;
        if (p.floorplans.length) {
          const cur = p.floorplans.find((f) => f.id === sq.floorplan);
          const x = h('select', { class: 'seq-sel', title: 'Plan au sol de la séquence (hérité par ses plans)', 'aria-label': 'Plan au sol de la séquence' },
            h('option', { value: '' }, 'Plan au sol —'), ...p.floorplans.map((f) => h('option', { value: f.id }, f.name)));
          x.value = cur ? cur.id : '';
          x.addEventListener('change', () => { sq.floorplan = x.value; ch(); draw(); });
          fpSel = h('span', { class: 'seq-fp' }, h('span', { class: 'seq-fp-i', html: icon('plan') }), x,
            cur ? h('button', { class: 'btn icon sm ghost', title: 'Voir le plan au sol', html: icon('eye'), onclick: () => { const m = modal({ title: 'Plan au sol · ' + cur.name, size: 'lg', body: h('div', { class: 'fp-peek', html: FloorPlan.standalone(cur, FloorPlan.PRINT, 0.5) }), foot: [h('button', { class: 'btn sm', html: icon('edit') + 'Modifier', onclick: () => { FloorPlan.focus(p, cur.id); m.close(); App.go(`#/projet/${p.id}/plans`); } })] }); } }) : null);
        }
        const tot = sum(rows, (s) => s.duration);
        return h('div', { class: 'seq-head' }, num, name, h('div', { class: 'seq-meta' }, sel('intExt', ['INT', 'EXT', 'INT/EXT']), place, sel('dayNight', ['JOUR', 'NUIT', 'AUBE', 'CRÉPUSCULE']),
          h('span', { class: 'dim seq-count' }, `${rows.length} plan${rows.length > 1 ? 's' : ''}${tot ? ' · ≈ ' + fmt.dur(tot) : ''}`),
          h('button', { class: 'btn sm ghost', html: icon('layers') + 'Modèles', title: 'Ajouter un groupe de plans type', onclick: tplMenu(sq, rows) }), fpSel, menu));
      };

      const fpOpts = (r) => { const q = p.sequences.find((x) => x.num === r.scene), inh = q && p.floorplans.find((f) => f.id === q.floorplan); return [['', inh ? 'Séquence : ' + inh.name : 'Plan au sol —'], ...p.floorplans.map((f) => [f.id, f.name])]; };
      // champs empilés dans une même case : le tableau tient dans la largeur de la page
      const grow = (t) => { t.style.height = 'auto'; t.style.height = Math.max(28, t.scrollHeight + 2) + 'px'; };
      const bind = (r, key, el, changed, num) => {
        el.value = r[key] ?? '';
        el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => { r[key] = num ? (el.value === '' ? '' : Number(el.value)) : el.value; if (el.tagName === 'TEXTAREA') grow(el); changed(); });
        return el;
      };
      const ta = (r, key, ph, changed, c = '') => bind(r, key, h('textarea', { class: 'cell ' + c, rows: 1, placeholder: ph, 'aria-label': ph }), changed);
      const inp = (r, key, ph, changed, num, c = '') => bind(r, key, h('input', { class: 'cell ' + c + (num ? ' num' : ''), type: num ? 'number' : 'text', placeholder: ph, 'aria-label': ph }), changed, num);
      const sl = (r, key, opts, changed, title) => { const x = h('select', { class: 'cell', title, 'aria-label': title }); for (const o of typeof opts === 'function' ? opts() : opts) { const [v, l] = Array.isArray(o) ? o : [o, o]; x.append(h('option', { value: v }, l)); } return bind(r, key, x, changed); };
      const stack = (...els) => h('div', { class: 'dec-stack' }, ...els);
      const takesModal = async (r) => {
        const v = await formModal({ title: `Prises du plan ${r.scene}.${r.number}`, fields: [{ key: 'takes', label: 'Nombre de prises', type: 'number', min: 0 }, { key: 'good', label: 'Bonne(s) prise(s)', placeholder: 'Ex. 2, 4' }], values: { takes: r.takes || 0, good: r.good || '' }, okLabel: 'Enregistrer' });
        if (v) { r.takes = Math.max(0, Number(v.takes) || 0); r.good = v.good || ''; ch(); draw(); }
      };
      const tableFor = (sq, rows) => Grid({
        rows, fit: true, cls: 'dec', addLabel: 'Ajouter un plan', empty: 'Aucun plan. Ajoute-en un, ou pars d’un modèle.', enterAdds: true, enterFocus: 'description',
        onChange: () => { sync(); ch(); },
        newRow: (after) => newShot(sq, rows, after), duplicate: (row) => dupShot(row, rows),
        rowMenu: (r) => [
          ...p.sequences.filter((x) => x !== sq).map((x) => ({ label: 'Déplacer vers ' + seqLabel(x), icon: 'right', run: () => moveShot(r, x.num, rows) })),
          ...(p.sequences.length > 1 ? ['-'] : []),
          { label: r.takes ? `Prises (${r.takes}${r.good ? ', bonne ' + r.good : ''})…` : 'Prises…', icon: 'clap', run: () => takesModal(r) }],
        columns: [
          { key: 'photo', label: 'Image', width: 104, render: (r, changed) => shotThumb(p, r, changed) },
          { key: 'number', label: 'Plan', width: 56, render: (r, changed) => stack(inp(r, 'number', 'N°', changed, false, 'dec-num'), r.takes ? h('small', { class: 'dec-takes', title: 'Prises : menu ⋯ du plan' }, `${r.takes} pr.${r.good ? ' · ✓' + r.good : ''}`) : null) },
          { key: 'description', label: 'Action & dialogue', render: (r, changed) => stack(ta(r, 'description', 'Ce qu’on voit', changed), ta(r, 'dialogue', 'Dialogue : ce qu’on entend dire', changed, 'dia')) },
          { key: 'props', label: 'Accessoires & costumes', width: '17%', render: (r, changed) => ta(r, 'props', 'Objets, costumes, maquillage', changed) },
          { key: 'value', label: 'Cadre', width: 220, render: (r, changed) => stack(sl(r, 'value', SHOT_VALUES, changed, 'Valeur de plan'),
            h('div', { class: 'dec-pair' }, sl(r, 'angle', SHOT_ANGLES, changed, 'Angle'), sl(r, 'movement', SHOT_MOVES, changed, 'Mouvement')),
            h('div', { class: 'dec-pair' }, h('label', { class: 'dec-unit' }, inp(r, 'lens', 'Focale', changed), h('span', null, 'mm')), h('label', { class: 'dec-unit' }, inp(r, 'duration', 'Durée', changed, true), h('span', null, 's')))) },
          { key: 'sound', label: 'Son & plan au sol', width: 170, render: (r, changed) => stack(inp(r, 'sound', 'Son (ambiance, musique…)', changed), sl(r, 'floorplan', () => fpOpts(r), changed, 'Plan au sol (vide : celui de la séquence)')) }
        ]
      });

      const boardFor = (sq, rows) => {
        const grid = h('div', { class: 'sb' });
        for (const s of rows) {
          const area = (key, cls, ph) => { const t = h('textarea', { class: 'sb-desc ' + cls, rows: 2, placeholder: ph }); t.value = s[key] || ''; t.addEventListener('input', () => { s[key] = t.value; save(p); });
            t.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); const n = newShot(sq, rows, s); rows.splice(rows.indexOf(s) + 1, 0, n); sync(); ch(); draw(); const c = list.querySelector(`[data-shot="${n.id}"] textarea`); if (c) c.focus(); } }); return t; };
          const sel = (key, opts) => { const x = h('select', { class: 'sb-sel' }, ...opts.map((o) => h('option', { value: o }, o))); x.value = s[key] || opts[0]; x.addEventListener('change', () => { s[key] = x.value; ch(); }); return x; };
          const more = h('button', { class: 'btn icon sm ghost', title: 'Options du plan', html: icon('more'), onclick: (e) => popMenu(e.currentTarget, [
            ...p.sequences.filter((x) => x !== sq).map((x) => ({ label: 'Déplacer vers ' + seqLabel(x), icon: 'right', run: () => moveShot(s, x.num, rows) })),
            ...(p.sequences.length > 1 ? ['-'] : []),
            { label: 'Dupliquer le plan', icon: 'copy', run: () => { rows.splice(rows.indexOf(s) + 1, 0, dupShot(s, rows)); sync(); ch(); draw(); } },
            { label: 'Supprimer le plan', icon: 'trash', danger: true, run: async () => { if (await confirmBox(`Supprimer le plan ${s.scene}.${s.number} ?`, s.description || 'Plan sans action.')) { rows.splice(rows.indexOf(s), 1); sync(); ch(); draw(); } } }]) });
          grid.append(h('div', { class: 'sb-card', 'data-shot': s.id },
            shotThumb(p, s, ch, true),
            h('div', { class: 'sb-meta' }, h('b', null, `${s.scene || '?'}.${s.number || '?'}`), h('span', { class: 'spacer' }), more),
            h('div', { class: 'sb-sels' }, sel('value', SHOT_VALUES), sel('movement', SHOT_MOVES)),
            h('label', { class: 'sb-lab' }, 'Action'), area('description', 'act', 'Ce qu’on voit'),
            h('label', { class: 'sb-lab' }, 'Dialogue'), area('dialogue', 'dia', 'Ce qu’on entend dire'),
            area('props', 'props', 'Accessoires & costumes')));
        }
        grid.append(h('div', { class: 'sb-add' }, h('button', { class: 'sb-add-main', onclick: () => { rows.push(newShot(sq, rows)); sync(); ch(); draw(); }, html: `${icon('plus')}<span>Ajouter un plan</span>` }),
          h('button', { class: 'btn sm ghost', html: icon('layers') + 'Depuis un modèle', onclick: tplMenu(sq, rows) }), h('small', { class: 'dim' }, '⌘ Entrée dans un texte : plan suivant')));
        return grid;
      };

      const list = h('div', { class: 'seq-list' });
      // hauteur des textes ajustée à leur contenu, recalculée quand la largeur change
      let rq = 0, lastW = 0;
      const regrow = () => { cancelAnimationFrame(rq); rq = requestAnimationFrame(() => $$('.dec textarea', list).forEach(grow)); };
      new ResizeObserver(() => { const w = list.clientWidth; if (w && w !== lastW) { lastW = w; regrow(); } }).observe(list);
      const draw = () => {
        list.innerHTML = ''; groups.clear();
        const seqs = only ? p.sequences.filter((x) => x.id === only) : p.sequences;
        if (!seqs.length) {
          list.append(h('div', { class: 'seq-empty' }, h('b', null, 'Aucune séquence'), h('p', { class: 'dim' }, 'Crée une séquence, nomme-la, puis ajoute ses plans.'),
            h('button', { class: 'btn primary', html: icon('plus') + 'Nouvelle séquence', onclick: addSeq })));
          return;
        }
        for (const sq of seqs) {
          const rows = shotsOf(sq); groups.set(sq.id, rows);
          list.append(h('section', { class: 'seq', 'data-seq': sq.id }, seqHead(sq, rows), view === 'storyboard' ? boardFor(sq, rows) : tableFor(sq, rows)));
        }
        regrow();
        if (focusId) { const el = list.querySelector(`[data-seq="${focusId}"] .seq-name`); focusId = ''; if (el) { el.focus(); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }
      };
      const places = h('datalist', { id: 'seq-places' }, ...[...new Set(p.locations.map((l) => l.name).filter(Boolean))].map((n) => h('option', { value: n })));
      stats(); drawBar(); draw();
      body.append(head, bar, list, places);
    },

    /* ---------- Plans au sol ---------- */
    plans(body, p) { return FloorPlan.mount(body, p); },

    /* ---------- Dossier d'écriture ---------- */
    ecriture(body, p) { return Views.writing.render(body, p); },

    /* ---------- Lieux & repérages ---------- */
    lieux(body, p) { return Views.lieux.render(body, p); },

    /* ---------- Production ---------- */
    production(body, p) {
      const ch = () => save(p);
      const sec = (title, sub, el, actions) => h('section', { style: { marginBottom: '30px' } }, h('div', { class: 'panel-head' }, h('div', null, h('h2', { class: 'sec', style: { margin: 0 } }, title), sub ? h('p', { class: 'dim', style: { margin: '4px 0 0', fontSize: '13px' } }, sub) : null), actions ? h('div', { class: 'actions' }, ...actions) : null), el);
      body.append(sec('Autorisations', 'Lieux privés, domaine public, drone, assurance : suis chaque demande jusqu’à l’accord écrit.', Grid({
        rows: p.permits, onChange: ch, csvName: slugify(p.title) + '-autorisations', addLabel: 'Ajouter une autorisation',
        newRow: () => ({ id: uid('a'), type: PERMIT_TYPES[0], authority: '', location: '', requested: '', due: '', status: 'À faire', ref: '', notes: '' }),
        footer: (r) => `${r.filter((x) => x.status === 'Obtenue').length}/${r.length} obtenues`,
        columns: [{ key: 'type', label: 'Type', type: 'select', options: PERMIT_TYPES, width: 230 }, { key: 'authority', label: 'Organisme', width: 180 }, { key: 'location', label: 'Lieu', width: 160 },
          { key: 'requested', label: 'Demandée le', type: 'date', width: 130 }, { key: 'due', label: 'À obtenir avant', type: 'date', width: 130 },
          { key: 'status', label: 'Statut', type: 'select', options: PERMIT_STATUS, width: 110, color: statusColor }, { key: 'ref', label: 'Référence', width: 130 }, { key: 'notes', label: 'Notes', type: 'textarea', width: 200 }]
      }), [h('button', { class: 'btn sm', html: icon('mail') + 'Écrire une demande', onclick: () => Views.mail.compose({ projectId: p.id, template: 'tpl-autorisation', attachDocs: [{ sections: ['couverture', 'presentation', 'planning', 'lieux', 'plans'], title: 'Dossier de demande d’autorisation' }] }) })]));
      body.append(sec('Lieux', 'Vue en tableau des fiches de l’onglet Lieux & repérages (photos, documents et notes y sont).', Grid({
        rows: p.locations, onChange: ch, addLabel: 'Ajouter un lieu', csvName: slugify(p.title) + '-lieux',
        newRow: () => newLocation(),
        columns: [{ key: 'name', label: 'Lieu', width: 190 }, { key: 'address', label: 'Adresse', width: 230 }, { key: 'contact', label: 'Contact', width: 140 }, { key: 'email', label: 'Mail', type: 'email', width: 180 }, { key: 'phone', label: 'Téléphone', type: 'tel', width: 120 },
          { key: 'access', label: 'Accès / horaires', type: 'textarea', width: 200 }, { key: 'notes', label: 'Électricité, son, contraintes', type: 'textarea', width: 220 },
          { key: 'map', label: '', width: 44, render: (r) => h('button', { class: 'btn icon sm ghost', title: 'Voir sur une carte', html: icon('pin'), onclick: () => r.address && Bridge.call('openURL', { url: 'https://maps.apple.com/?q=' + encodeURIComponent(r.address) }) }) }]
      })));
      body.append(sec('Équipe', 'Les adresses mail de l’équipe sont proposées dans le Courrier.', Grid({
        rows: p.team, onChange: ch, addLabel: 'Ajouter une personne', csvName: slugify(p.title) + '-equipe',
        newRow: () => ({ id: uid('t'), name: '', role: '', email: '', phone: '', notes: '' }),
        columns: [{ key: 'name', label: 'Nom', width: 180 }, { key: 'role', label: 'Poste', width: 180 }, { key: 'email', label: 'Mail', type: 'email', width: 210 }, { key: 'phone', label: 'Téléphone', type: 'tel', width: 140 }, { key: 'notes', label: 'Notes', type: 'textarea', width: 220 }]
      })));
      const budgetFoot = (r) => { const pl = sum(r, (x) => x.planned), ac = sum(r, (x) => x.actual); return `Prévu <b>${fmt.money(pl)}</b> · Réel <b>${fmt.money(ac)}</b>${p.budgetTotal ? ` · Enveloppe ${fmt.money(p.budgetTotal)} (reste ${fmt.money(p.budgetTotal - Math.max(pl, ac))})` : ''}`; };
      body.append(sec('Budget', null, Grid({
        rows: p.budget, onChange: ch, addLabel: 'Ajouter un poste', csvName: slugify(p.title) + '-budget', footer: budgetFoot,
        newRow: () => ({ id: uid('b'), item: '', planned: '', actual: '', notes: '' }),
        columns: [{ key: 'item', label: 'Poste', width: 280 }, { key: 'planned', label: 'Prévu (€)', type: 'number', width: 110 }, { key: 'actual', label: 'Réel (€)', type: 'number', width: 110 }, { key: 'notes', label: 'Notes', type: 'textarea', width: 260 }]
      })));
    },

    /* ---------- Matériel ---------- */
    materiel(body, p) { return Kit.render(body, p); },

    /* ---------- Figurants ---------- */
    figurants(body, p) {
      const ch = () => save(p);
      const c = p.convocation;
      const conv = h('div', { class: 'panel', style: { marginBottom: '22px' } }, h('div', { class: 'panel-head' }, h('div', null, h('h2', { class: 'sec', style: { margin: 0 } }, 'Convocation'), h('p', { class: 'dim', style: { margin: '4px 0 0', fontSize: '13px' } }, 'Ces informations remplissent le mail et la feuille de convocation envoyés aux figurants.')),
        h('div', { class: 'actions' },
          h('button', { class: 'btn', html: icon('printer') + 'Aperçu', onclick: () => Dossier.preview(p, ['convocation', 'droitImage'], 'Convocation figurants') }),
          h('button', { class: 'btn primary', html: icon('send') + 'Envoyer aux figurants', onclick: () => {
            const mails = p.extras.filter((x) => isEmail(x.email)).map((x) => x.email);
            if (!mails.length) { toast('Aucune adresse mail', 'Renseigne le mail des figurants dans le tableau.', 'err'); return; }
            Views.mail.compose({ projectId: p.id, template: 'tpl-convoc', bcc: mails, vars: { nom: '' }, attachDocs: [{ sections: ['convocation'], title: 'Convocation figurants' }, { sections: ['droitImage'], title: 'Autorisation de droit à l’image' }], after: () => { p.extras.forEach((x) => { if (isEmail(x.email)) x.convoked = true; }); save(p); } });
          } }))));
      const g = h('div', { class: 'form-grid c4' });
      const add = (l, k, o = {}, cls = '') => g.append(field(l, input(c, k, o, ch), cls));
      g.append(field('Date', dateTBD(c, 'date', ch))); add('Heure de rendez-vous', 'time', { type: 'time' }); add('Lieu de rendez-vous', 'place', {}, 'full'); add('Tenue demandée', 'outfit', {}, ''); add('À apporter', 'bring'); add('Contact sur place', 'contact'); add('Infos pratiques', 'info', { type: 'textarea', rows: 2 }, 'full');
      g.children[2].style.gridColumn = 'span 2'; g.children[3].style.gridColumn = 'span 2';
      conv.append(g); body.append(conv);
      body.append(Grid({
        rows: p.extras, onChange: ch, addLabel: 'Ajouter un figurant', csvName: slugify(p.title) + '-figurants',
        footer: (r) => `${r.length} figurants · ${r.filter((x) => x.convoked).length} convoqués · ${r.filter((x) => x.imageRights).length} autorisations signées`,
        newRow: () => ({ id: uid('f'), name: '', role: '', email: '', phone: '', scenes: '', costume: '', callTime: c.time || '', imageRights: false, convoked: false, notes: '' }),
        columns: [{ key: 'name', label: 'Nom', width: 170 }, { key: 'role', label: 'Rôle', width: 150 }, { key: 'email', label: 'Mail', type: 'email', width: 190 }, { key: 'phone', label: 'Téléphone', type: 'tel', width: 120 },
          { key: 'scenes', label: 'Séquences', width: 90 }, { key: 'costume', label: 'Costume', width: 180 }, { key: 'callTime', label: 'Convocation', type: 'time', width: 100 },
          { key: 'imageRights', label: 'Droit image signé', type: 'check', width: 120 }, { key: 'convoked', label: 'Convoqué', type: 'check', width: 80 }, { key: 'notes', label: 'Notes', type: 'textarea', width: 180 }]
      }));
    },

    /* ---------- Planning ---------- */
    planning(body, p) {
      const evs = DB.events.filter((e) => e.projectId === p.id).sort((a, b) => toDate(a.start) - toDate(b.start));
      body.append(h('div', { class: 'row wrap', style: { marginBottom: '16px' } },
        h('button', { class: 'btn primary', html: icon('plus') + 'Ajouter une date', onclick: () => Views.calendar.edit({ projectId: p.id, start: isoLocal(new Date(Date.now() + 864e5)) }) }),
        h('button', { class: 'btn', html: icon('sync') + 'Tout ajouter à mon calendrier', onclick: () => Views.calendar.syncMany(evs) }),
        h('button', { class: 'btn', html: icon('download') + 'Exporter (.ics)', onclick: () => Bridge.call('openICS', { ics: ICS.build(evs), filename: slugify(p.title) + '.ics' }) })));
      if (!evs.length) { body.append(emptyState('Aucune date. Ajoute repérages, tournages, montage et livraison : tu recevras des rappels.', 'Ajouter une date', () => Views.calendar.edit({ projectId: p.id, start: isoLocal(new Date()) }))); return; }
      const list = h('div', { class: 'pill-list' });
      for (const e of evs) {
        const past = toDate(e.end || e.start) < new Date();
        list.append(h('div', { class: 'pill-row', style: { opacity: past ? .5 : 1 }, onclick: () => Views.calendar.edit(e), html: `
          <span class="tile sm round" style="--tc:${colorVar(EVENT_COLORS[e.type] || 'sand')}">${icon(e.type === 'Tournage' ? 'clap' : e.type === 'Repérage' ? 'pin' : 'calendar')}</span>
          <div class="grow"><b>${esc(e.title)}</b><small>${esc(fmt.dateLong(e.start))}${e.allDay ? '' : ' · ' + fmt.time(e.start) + (e.end ? ' → ' + fmt.time(e.end) : '')}${e.location ? ' · ' + esc(e.location) : ''}</small></div>
          ${e.calUid ? `<span class="chip ok">${icon('check')}Calendrier</span>` : ''}${(e.reminders || []).length ? `<span class="chip">${icon('bell')}${e.reminders.length}</span>` : ''}<span class="chip">${esc(e.type)}</span>` }));
      }
      body.append(list);
    },

    /* ---------- Documents ---------- */
    documents(body, p) { Dossier.panel(body, p); },

    /* ---------- Notes ---------- */
    notes(body, p) {
      const ta = h('textarea', { class: 'input', placeholder: 'Notes libres en Markdown : # titres, **gras**, - listes, [[Lien vers une fiche du Savoir]]…' });
      ta.value = p.notes || '';
      const prev = h('div', { class: 'prose' });
      const draw = () => { prev.innerHTML = md(ta.value, { resolveWiki: (t) => DB.wiki.find((w) => norm(w.title) === norm(t)) }) || '<p class="dim">L’aperçu s’affiche ici.</p>'; };
      ta.addEventListener('input', () => { p.notes = ta.value; save(p); draw(); });
      prev.addEventListener('click', (e) => { const a = e.target.closest('[data-wiki]'); if (a) { e.preventDefault(); const w = DB.wiki.find((x) => norm(x.title) === norm(a.dataset.wiki)); if (w) App.go('#/savoir/' + w.id); } });
      draw();
      body.append(h('div', { class: 'md-editor' }, ta, prev));
    }
  }
};

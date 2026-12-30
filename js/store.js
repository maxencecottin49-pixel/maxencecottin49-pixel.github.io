/* Plateau — données et persistance */
'use strict';

const STATUSES = ['Développement', 'Pré-production', 'Tournage', 'Post-production', 'Livré'];
const PROJECT_TYPES = ['Court-métrage', 'Clip', 'Publicité', 'Documentaire', 'Film institutionnel', 'Série / web-série', 'Captation', 'Long-métrage', 'Capsules', 'Autre'];
const COLORS = ['orange', 'violet', 'green', 'yellow', 'blue', 'pink', 'lime', 'sand'];
const colorVar = (c) => `var(--c-${COLORS.includes(c) ? c : 'orange'})`;
const EVENT_TYPES = ['Tournage', 'Deadline', 'Livraison', 'Repérage', 'Réunion', 'Casting', 'Essais', 'Montage', 'Étalonnage', 'Mixage', 'Rendu', 'Autre'];
const EVENT_COLORS = { Tournage: 'orange', Deadline: 'pink', Livraison: 'lime', Repérage: 'green', Réunion: 'blue', Casting: 'pink', Essais: 'yellow', Montage: 'violet', Étalonnage: 'violet', Mixage: 'violet', Rendu: 'lime', Autre: 'sand' };
const RES_CATS = ['Musique', 'Sons & SFX', 'Inspiration', 'Colorimétrie', 'Mixage', 'Image & lumière', 'Montage', 'Production', 'Outils'];
const RES_COLORS = { Musique: 'pink', 'Sons & SFX': 'green', Inspiration: 'orange', Colorimétrie: 'violet', Mixage: 'pink', 'Image & lumière': 'blue', Montage: 'orange', Production: 'sand', Outils: 'lime' };
const MEDIA_CATS = ['SFX', 'Musique', 'Vidéo', 'Image', 'Document'];

const MODULES = [
  { id: 'home', label: 'Accueil', icon: 'home', color: 'lime', shape: 'round', href: '#/' },
  { id: 'projects', label: 'Projets', icon: 'clap', color: 'green', shape: '', href: '#/projets' },
  { id: 'calendar', label: 'Tournages', icon: 'calendar', color: 'blue', shape: 'round', href: '#/agenda' },
  { id: 'inspi', label: 'Inspiration', icon: 'image', color: 'orange', shape: 'round', href: '#/inspiration' },
  { id: 'savoir', label: 'Connaissances', icon: 'bulb', color: 'violet', shape: '', href: '#/connaissances' },
  { id: 'gear', label: 'Matos', icon: 'camera', color: 'yellow', shape: 'round', href: '#/materiel' },
  { id: 'personnel', label: 'Personnel', icon: 'users', color: 'pink', shape: 'round', href: '#/personnel', hidden: true },
  { id: 'mail', label: 'Courrier', icon: 'mail', color: 'orange', shape: 'tag', href: '#/courrier' },
  { id: 'claude', label: 'Tâches Claude', icon: 'layers', color: 'violet', shape: 'round', href: '#/claude', hidden: true },
  { id: 'kb', label: 'Savoir', icon: 'book', color: 'violet', shape: '', href: '#/savoir', hidden: true },
  { id: 'res', label: 'Ressources', icon: 'bookmark', color: 'yellow', shape: 'tag', href: '#/ressources', hidden: true },
  { id: 'media', label: 'Médiathèque', icon: 'music', color: 'pink', shape: 'round', href: '#/mediatheque', hidden: true },
  { id: 'contacts', label: 'Contacts', icon: 'users', color: 'sand', shape: '', href: '#/contacts', hidden: true }
];
function tileHTML(mod, size = '') { return `<span class="tile ${mod.shape} ${size}" style="--tc:${colorVar(mod.color)}">${icon(mod.icon)}</span>`; }

let DB = null;   // état principal (plateau.json)
let CT = { tasks: [], progress: {} }; // tâches confiées à Claude (claude-tasks.json + claude-progress.json)
let PATHS = {};

function emptyDB() {
  return {
    version: 1, createdAt: new Date().toISOString(),
    settings: { theme: 'dark', mailMode: 'direct', senderName: '', senderEmail: '', signature: '', calendarName: '', defaultReminder: 60, notify: true },
    projects: [], events: [], resources: [], media: [], wiki: [], contacts: [], mails: [], templates: [], notified: {}
  };
}

function emptyProject(title = 'Nouveau projet') {
  return {
    id: uid('p'), title, type: 'Court-métrage', status: 'Développement', color: COLORS[Math.floor(Math.random() * 6)],
    folderId: '', client: '', director: '', producer: '', logline: '', synopsis: '', intention: '', format: '', duration: '',
    startDate: '', endDate: '', deliveryDate: '', budgetTotal: '', notes: '',
    team: [], locations: [], permits: [], shots: [], equipment: [], extras: [], floorplans: [], inspirations: [], sounds: [], budget: [], tasks: [], script: [], sequences: [],
    convocation: { date: '', time: '', place: '', outfit: '', bring: '', contact: '', info: '' },
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
  };
}

function migrate(db) {
  const fresh = !db;
  const base = emptyDB();
  db = Object.assign(base, db || {});
  db.settings = Object.assign(emptyDB().settings, db.settings || {});
  for (const k of ['folders', 'projects', 'events', 'resources', 'media', 'wiki', 'contacts', 'mails', 'templates']) if (!Array.isArray(db[k])) db[k] = [];
  if (!db.notified || typeof db.notified !== 'object') db.notified = {};
  if (!fresh && (db.tplVersion || 0) < 2 && typeof Seed !== 'undefined' && Seed.upgradeTemplates) Seed.upgradeTemplates(db);
  db.tplVersion = 2;
  if (fresh) db.kbVersion = KB_VERSION; else if ((db.kbVersion || 0) < KB_VERSION) upgradeKB(db);
  if (!Array.isArray(db.gear)) db.gear = [];
  if (!db.presence || typeof db.presence !== 'object') db.presence = { people: [], cells: {} };
  if (!Array.isArray(db.presence.people)) db.presence.people = [];
  if (!db.presence.cells || typeof db.presence.cells !== 'object') db.presence.cells = {};
  if (!Array.isArray(db.wishlist)) db.wishlist = typeof starterWishlist === 'function' ? starterWishlist() : [];
  if (typeof Cases !== 'undefined') Cases.migrate(db);
  if (typeof Gear !== 'undefined') Gear.migrate(db);
  if ((db.settings.mailModeV || 0) < 2) { if (db.settings.mailMode === 'mailapp') db.settings.mailMode = 'direct'; db.settings.mailModeV = 2; }
  db.projects = db.projects.map((p) => { const e = emptyProject(); const out = Object.assign(e, p); out.convocation = Object.assign(e.convocation, p.convocation || {}); ensureSequences(out); return out; });
  return db;
}

/* Séquences du découpage : une fiche par séquence, les plans y sont rattachés par leur numéro (s.scene) */
function newSequence(p, extra = {}) {
  const nums = (p.sequences || []).map((q) => parseInt(q.num, 10)).filter((n) => !isNaN(n));
  return Object.assign({ id: uid('q'), num: String(nums.length ? Math.max(...nums) + 1 : 1), name: '', place: '', intExt: 'INT', dayNight: 'JOUR', summary: '' }, extra);
}
function ensureSequences(p) {
  if (!Array.isArray(p.sequences)) p.sequences = [];
  for (const s of p.shots) {
    if (s.dialogue == null) s.dialogue = '';
    s.scene = String(s.scene ?? '').trim() || (p.sequences[0] ? p.sequences[0].num : '1');
    if (!p.sequences.some((q) => q.num === s.scene)) p.sequences.push(newSequence(p, { num: s.scene, place: s.place || '', intExt: s.intExt || 'INT', dayNight: s.dayNight || 'JOUR' }));
  }
  return p.sequences;
}
const seqLabel = (q) => `Séq. ${q.num}${q.name ? ' — ' + q.name : ''}`;

/* Base de savoir v2 : fiches par métier, ressources triées, plus de module « Cours » */
const KB_VERSION = 2;
function upgradeKB(db) {
  const now = new Date().toISOString();
  if (typeof WIKI_SEED !== 'undefined') for (const w of WIKI_SEED) if (!db.wiki.some((x) => x.id === w.id)) db.wiki.push(Object.assign({ tags: [], pinned: false, updatedAt: now }, clone(w)));
  for (const r of db.resources) if (r.category === 'Son tournage') r.category = 'Sons & SFX';
  for (const r of Seed.resourcesV2()) if (!db.resources.some((x) => x.url && x.url === r.url)) db.resources.push(r);
  db.events = db.events.filter((e) => e.source !== 'moodle');
  delete db.courseNotes; delete db.courseDone;
  db.kbVersion = KB_VERSION;
}

const persist = debounce(async () => {
  try { History.commit(); Sync.stamp(); await Bridge.call('save', { json: JSON.stringify(DB) }); setSaveState('Enregistré'); }
  catch (e) { setSaveState('Échec de l’enregistrement'); toast('Enregistrement impossible', e.message, 'err'); }
}, 450);
function save(project) { if (project && typeof Versioning !== 'undefined' && Versioning.guard(project)) return; if (project) project.updatedAt = new Date().toISOString(); History.touch(); setSaveState('Enregistrement…'); persist(); }
let saveStateEl = null;
function setSaveState(t) { if (saveStateEl) saveStateEl.textContent = t; }

const persistCT = debounce(async () => {
  const payload = {
    version: 1, updatedAt: new Date().toISOString(), app: 'Plateau',
    readme: 'Tâches confiées à Claude depuis Plateau. Claude lit ce fichier et écrit son avancement dans claude-progress.json (même dossier). Ne pas écrire ici depuis Claude.',
    tasks: CT.tasks
  };
  try { await Bridge.call('saveClaudeTasks', { json: JSON.stringify(payload, null, 2) }); } catch (e) { toast('Tâches Claude non enregistrées', e.message, 'err'); }
}, 400);

async function loadAll() {
  const res = await Bridge.call('load');
  PATHS = res.paths || {};
  let parsed = null;
  try { parsed = res.state ? JSON.parse(res.state) : null; } catch (e) { console.error(e); }
  DB = migrate(parsed);
  if (!parsed) Seed.apply(DB);
  await Sync.start(!parsed);
  if (!parsed) save(); else if (parsed.kbVersion !== DB.kbVersion || !parsed.wishlist || (parsed.settings || {}).mailModeV !== 2 || parsed.tplVersion !== 2) save();
  try { const t = res.claudeTasks ? JSON.parse(res.claudeTasks) : null; CT.tasks = (t && t.tasks) || []; } catch { CT.tasks = []; }
  if (!res.claudeTasks) { CT.tasks = Seed.claudeTasks(); persistCT(); }
  await refreshClaudeProgress(true);
  await Bridge.hydrate([...DB.media.map((m) => m.path), ...DB.projects.flatMap((p) => p.locations.flatMap((l) => [...(l.photos || []), ...(l.files || [])].map((x) => x.path))), ...DB.projects.flatMap((p) => [p.cover, ...p.shots.map((s) => s.photo), ...p.inspirations.map((i) => i.path)]).filter(Boolean)]);
}

async function refreshClaudeProgress(silent) {
  let raw = null;
  try { raw = await Bridge.call('readClaudeProgress'); } catch { return false; }
  if (!raw) return false;
  let data; try { data = JSON.parse(raw); } catch { return false; }
  const prev = CT.progress || {};
  CT.progress = (data && data.tasks) || {};
  CT.progressUpdatedAt = data.updatedAt || null;
  if (!silent) {
    for (const [id, p] of Object.entries(CT.progress)) {
      const before = prev[id];
      const n = (p.updates || []).length, nb = before ? (before.updates || []).length : 0;
      if (n > nb) {
        const t = CT.tasks.find((x) => x.id === id);
        const last = p.updates[p.updates.length - 1];
        notifyUser('Claude · ' + (t ? t.title : 'tâche'), last.text || 'Nouvelle mise à jour');
      }
    }
  }
  return true;
}

/* ---- Accès ---- */
const project = (id) => DB.projects.find((p) => p.id === id);
function allEvents() {
  const out = [];
  for (const e of DB.events) out.push(Object.assign({}, e, { _project: e.projectId ? project(e.projectId) : null }));
  // livraisons des projets : affichées comme des deadlines (modifiables dans la fiche du projet)
  for (const p of DB.projects) if (p.deliveryDate && p.status !== 'Livré' && !DB.events.some((e) => e.projectId === p.id && e.type === 'Livraison')) out.push({ id: 'dl-' + p.id, virtual: true, type: 'Livraison', title: 'Livraison — ' + p.title, start: p.deliveryDate, allDay: true, projectId: p.id, _project: p });
  if (typeof Cal !== 'undefined') out.push(...Cal.list());
  return out.sort((a, b) => toDate(a.start) - toDate(b.start));
}
/* Dernier jour où afficher une date : une soirée qui finit avant 6 h du matin reste sur son jour de départ */
const evLast = (e) => { const s = isoDate(e.start), f = isoDate(e.end || e.start); if (e.allDay || f <= s) return f; const d = toDate(e.end); if (d.getHours() >= 6) return f; d.setDate(d.getDate() - 1); return isoDate(d); };
const evColor = (e) => e._color || colorVar(e._project ? e._project.color : EVENT_COLORS[e.type] || 'sand');
function upcomingEvents(days = 60) {
  const now = new Date(); now.setHours(0, 0, 0, 0); const lim = new Date(now.getTime() + days * 864e5);
  return allEvents().filter((e) => { const d = toDate(e.end || e.start); return d >= now && toDate(e.start) <= lim; });
}
/* Dates de tournage du projet en clair : « À définir », « 12 janvier → 14 janvier », ou '' */
function shootLabel(p, f = fmt.dateLong) {
  if (p.startDateTBD) return 'À définir';
  if (!p.startDate) return '';
  const end = p.endDateTBD ? 'fin à définir' : p.endDate && p.endDate !== p.startDate ? f(p.endDate) : '';
  return f(p.startDate) + (end ? ' → ' + end : '');
}

function projectStats(p) {
  const shots = p.shots.length, shot = p.shots.filter((s) => s.status && s.status !== 'À tourner').length;
  const permits = p.permits.length, permitsOk = p.permits.filter((x) => x.status === 'Obtenue').length;
  const gear = 0, gearOk = 0; // matériel retiré de l'interface
  const extras = p.extras.length, extrasOk = p.extras.filter((x) => x.convoked).length;
  const tasks = p.tasks.length, tasksOk = p.tasks.filter((t) => t.done).length;
  const done = shot + permitsOk + gearOk + extrasOk + tasksOk, total = shots + permits + gear + extras + tasks;
  return { shots, shot, permits, permitsOk, gear, gearOk, extras, extrasOk, tasks, tasksOk, pct: Capsules.free(p) ? Capsules.pct(p) : total ? Math.round((done / total) * 100) : 0, step: STATUSES.indexOf(p.status) };
}
function people() {
  const map = new Map();
  const add = (name, email, role, src) => { if (!email || !isEmail(email)) return; const k = email.toLowerCase(); if (!map.has(k)) map.set(k, { name: name || email, email, role: role || '', src }); };
  for (const c of DB.contacts) add(c.name, c.email, c.role || (c.tags || []).join(', '), 'Contact');
  for (const p of DB.projects) { for (const t of p.team) add(t.name, t.email, t.role, p.title); for (const x of p.extras) add(x.name, x.email, 'Figurant · ' + (x.role || ''), p.title); for (const l of p.locations) add(l.contact, l.email, 'Lieu · ' + l.name, p.title); }
  return Array.from(map.values());
}

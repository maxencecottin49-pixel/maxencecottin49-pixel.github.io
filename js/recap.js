/* Plateau — Fiche récap : l'essentiel d'une journée de tournage sur une image, à envoyer à l'équipe.
   Les horaires sont ceux de la feuille de service du projet ; sans projet, ils vivent avec l'événement. */
'use strict';

const Recap = (() => {
  const HEX = { orange: '#ff5b24', violet: '#8584ff', green: '#22b356', yellow: '#ffc21a', blue: '#3f7cff', pink: '#ff5fa8', lime: '#d6ff3e', sand: '#efe6d2' };
  const hour = (v) => { const m = /^(\d\d):(\d\d)$/.exec(v || ''); return m ? `${Number(m[1])} h${m[2] === '00' ? '' : ' ' + m[2]}` : ''; };
  const cap = (s) => String(s || '').replace(/^./, (x) => x.toUpperCase());
  const real = (ev) => DB.events.find((x) => x.id === ev.id) || ev;
  const shoots = (p) => csShootEvents(p).filter((e) => toDate(evLast(e) + 'T23:59') >= new Date());

  /* La journée d'un événement : sa feuille, créée au besoin */
  function ofEvent(e) {
    const ev = real(e), p = ev.projectId ? project(ev.projectId) : null, d = isoDate(ev.start);
    if (!p) { if (!ev.recap) ev.recap = { date: d, rdv: ev.allDay ? '' : csHM(ev.start), pat: '', lunch: '', wrap: ev.allDay ? '' : csHM(ev.end), address: ev.location || '', meet: '', prodName: '', prodPhone: '', notes: '', crew: [] }; return { p: null, c: ev.recap, ev }; }
    p.callsheets = p.callsheets || []; let c = p.callsheets.find((x) => x.date === d);
    if (!c) { c = callsheetNew(p, d); p.callsheets.push(c); save(p); }
    return { p, c, ev };
  }
  /* La prochaine journée d'un projet, sans rien créer : { p, c, ev } ou null */
  function next(p) {
    const ev = shoots(p)[0], today = isoDate(new Date()), L = (p.callsheets || []).filter((c) => c.date >= today).sort((a, b) => (a.date < b.date ? -1 : 1));
    if (ev && (!L[0] || isoDate(ev.start) <= L[0].date)) return { p, ev, c: (p.callsheets || []).find((c) => c.date === isoDate(ev.start)) || null };
    return L[0] ? { p, c: L[0], ev: null } : null;
  }
  const plan = (p) => Views.calendar.edit({ projectId: p.id, type: 'Tournage', title: 'Tournage ' + p.title, start: isoDate(new Date(Date.now() + 864e5)) + 'T09:00', end: isoDate(new Date(Date.now() + 864e5)) + 'T18:00' });
  function ofProject(p) { const n = next(p); if (!n) { toast('Choisis d’abord la date', 'La fiche se crée juste après.'); plan(p); return; } open(n.ev ? ofEvent(n.ev) : n); }

  /* Un tournage déplacé dans l'agenda : la feuille suit, sauf ce qui a été changé à la main */
  function follow(ev, was) {
    const p = ev.projectId ? project(ev.projectId) : null, d0 = isoDate(was.start), d = isoDate(ev.start), c = p ? (p.callsheets || []).find((x) => x.date === d0) : ev.recap; if (!c) return;
    const set = (k, a, b) => { if (c[k] === a && a !== b) c[k] = b; }, r0 = was.allDay ? '' : csHM(was.start), r = ev.allDay ? '' : csHM(ev.start), old = c.rdv;
    if (!p || d === d0 || !p.callsheets.some((x) => x.date === d)) c.date = d;
    if (old === r0 && r !== r0) { const gap = csMin(r0) != null && csMin(r) != null ? csMin(r) - csMin(r0) : null; c.rdv = r; for (const k of ['hmc', 'pat']) if (c[k] && gap != null) c[k] = csAdd(c[k], gap); for (const x of c.crew || []) if (x.call === old) x.call = r; }
    set('wrap', was.allDay ? '' : csHM(was.end), ev.allDay ? '' : csHM(ev.end)); set('address', was.location || '', ev.location || ''); if (p) p.updatedAt = new Date().toISOString();
  }

  const titleOf = ({ p, ev }) => (p ? p.title : ev ? ev.title : 'Tournage');
  const place = ({ p, c }) => { const l = p && p.locations.find((x) => x.id === c.locId); return [l ? l.name : '', c.address].map((x) => String(x || '').trim()).filter((x, i, a) => x && a.indexOf(x) === i); };
  const maps = (r) => { const a = place(r); return a.length ? 'https://maps.apple.com/?q=' + encodeURIComponent(a[1] || a[0]) : ''; };
  const others = ({ c }) => (c.crew || []).filter((x) => x.name && x.call && x.call !== c.rdv);
  const until = ({ ev, c }) => (ev && isoDate(ev.start) === c.date && toDate(ev.end || ev.start) - toDate(ev.start) > 72e6 && evLast(ev) > c.date ? evLast(ev) : '');
  const dateLine = (r) => { const u = until(r); return u ? `Du ${fmt.dateLong(r.c.date).replace(/ \d{4}$/, '')} au ${fmt.dateLong(u)}` : cap(fmt.dateLong(r.c.date)); };

  function text(r) {
    const { c } = r, L = [['Arrivée', hour(c.rdv)], ['Début du tournage', hour(c.pat)], ['Repas', hour(c.lunch)], ['Départ', hour(c.wrap)]].filter((x) => x[1]), a = place(r), o = others(r);
    return [`Tournage : ${titleOf(r)}`, dateLine(r), '', ...L.map((x) => x.join(' : ')), ...(o.length ? ['', 'Arrivées différentes :', ...o.map((x) => `${x.name} : ${hour(x.call)}`)] : []), ...(a.length ? ['', 'Adresse : ' + a.join(', '), 'Itinéraire : ' + maps(r)] : []), ...(c.meet ? ['Point de rendez-vous : ' + c.meet] : []), ...(c.prodPhone ? ['', `Contact : ${[c.prodName, c.prodPhone].filter(Boolean).join(', ')}`] : []), ...(c.notes ? ['', c.notes] : [])].join('\n');
  }

  /* L'image : une première passe mesure la hauteur, la seconde dessine */
  function paint(cv, r) {
    const { c, p } = r, W = 1080, M = 72, X = cv.getContext('2d'), F = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Helvetica Neue", sans-serif', col = HEX[p ? p.color : 'orange'] || HEX.orange; let y = 0, live = false;
    const font = (s, w) => { X.font = `${w} ${s}px ${F}`; try { X.letterSpacing = (s > 60 ? -s * 0.04 : s > 36 ? -s * 0.02 : 0) + 'px'; } catch { /* ancien moteur */ } };
    const wrap = (t, max) => { const out = []; for (const par of String(t).split('\n')) { let l = ''; for (const w of par.split(/\s+/)) { const n = l ? l + ' ' + w : w; if (l && X.measureText(n).width > max) { out.push(l); l = w; } else l = n; } out.push(l); } return out; };
    const put = (t, s, w, color = '#111', o = {}) => { font(s, w); for (const l of wrap(t, o.max || W - 2 * M)) { y += s * (o.lh || 1.2); if (live) { X.fillStyle = color; X.fillText(l, o.x || M, y - s * 0.22); } } };
    const box = (x, w, h2, bg, fg, lab, v) => { if (!live) return; X.fillStyle = bg; X.beginPath(); if (X.roundRect) X.roundRect(x, y, w, h2, 36); else X.rect(x, y, w, h2); X.fill(); X.fillStyle = fg; font(38, 700); X.fillText(lab, x + 40, y + 74); let s = 132; do { font(s, 900); s -= 6; } while (X.measureText(v).width > w - 76); X.fillText(v, x + 38, y + h2 - 46); };
    const line = () => { y += 34; if (live) { X.fillStyle = '#d9d9d6'; X.fillRect(M, y, W - 2 * M, 3); } y += 26; };
    const pair = (k, v) => { font(38, 800); const w = X.measureText(v).width; if (live) { X.fillStyle = '#111'; X.fillText(v, W - M - w, y + 38); font(38, 500); X.fillStyle = '#55555a'; X.fillText(k, M, y + 38); } y += 62; };
    const run = () => {
      y = M - 14; put(titleOf(r), 88, 900, '#111', { lh: 1.02 }); y += 14; put(dateLine(r), 42, 600, '#55555a'); y += 44;
      const bw = (W - 2 * M - 24) / 2; box(M, bw, 270, col, '#111', 'Arrivée', hour(c.rdv) || 'À fixer'); box(M + bw + 24, bw, 270, '#111', '#fff', 'Départ', hour(c.wrap) || 'À fixer'); y += 270;
      const mid = [['Début du tournage', hour(c.pat)], ['Repas', hour(c.lunch)]].filter((x) => x[1]); if (mid.length) { y += 40; mid.forEach((x) => pair(...x)); y -= 14; }
      const o = others(r); if (o.length) { line(); put('Arrivées différentes', 32, 600, '#55555a'); y += 14; o.forEach((x) => pair(x.name, hour(x.call))); y -= 14; }
      const a = place(r); if (a.length) { line(); put('Adresse', 32, 600, '#55555a'); y += 6; put(a[0], 50, 850, '#111', { lh: 1.16 }); if (a[1]) put(a[1], 40, 500, '#111', { lh: 1.3 }); }
      if (c.meet) { if (!a.length) line(); y += 10; put('Rendez-vous : ' + c.meet, 38, 500, '#111', { lh: 1.3 }); }
      if (c.prodPhone) { line(); put('Contact', 32, 600, '#55555a'); y += 6; put([c.prodName, c.prodPhone].filter(Boolean).join(', '), 46, 800); }
      if (c.notes) { line(); put(c.notes, 38, 500, '#111', { lh: 1.36 }); }
      y += M;
    };
    live = false; run(); cv.width = W; cv.height = Math.round(Math.max(y, 860)); live = true; X.fillStyle = '#fff'; X.fillRect(0, 0, W, cv.height); X.textBaseline = 'alphabetic'; run(); return cv;
  }

  const sent = (r) => { r.c.sent = isoDate(new Date()); save(r.p || undefined); };
  const fileName = (r, ext) => `tournage-${slugify(titleOf(r))}-${r.c.date}.${ext}`;
  const phones = (r) => [...new Set([...(r.p ? r.p.team : []), ...(r.c.crew || [])].map((x) => String(x.phone || '').replace(/[^\d+]/g, '')).filter((x) => x.length > 5))];
  async function copy(t) { try { await navigator.clipboard.writeText(t); toast('Texte copié', 'Colle-le dans ta conversation.'); } catch { toast('Copie impossible', '', 'err'); } }
  const picture = (r) => paint(h('canvas'), r).toDataURL('image/png');
  async function share(r) {
    const b = await new Promise((ok) => paint(h('canvas'), r).toBlob(ok, 'image/png')), f = new File([b], fileName(r, 'png'), { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], text: text(r) }); sent(r); } catch (e) { if (e.name !== 'AbortError') toast('Partage impossible', e.message, 'err'); } }
    else Bridge.call('saveDataURL', { filename: f.name, dataURL: picture(r) });
  }
  async function mail(r) {
    const s = await Bridge.call('saveDataURL', { filename: fileName(r, 'png'), dataURL: picture(r), folder: titleOf(r) }).catch(() => null), to = [...new Set((r.p ? r.p.team : []).map((x) => x.email).filter(isEmail))];
    Views.mail.compose({ projectId: r.p ? r.p.id : '', bcc: to, subject: `Tournage ${titleOf(r)}, ${fmt.dateLong(r.c.date)}`, body: `Bonjour,\n\nVoici les horaires du tournage.\n\n${text(r)}\n\n${DB.settings.signature || ''}`.trim() }); if (s && s.path) { Views.mail.draft.files.push({ name: s.path.split('/').pop(), path: s.path }); App.rerender(); }
  }

  /* La fenêtre : l'image telle qu'elle partira, et ses quelques champs */
  function open(r) {
    const { p, c, ev } = r; c.crew = c.crew || []; const cv = h('canvas', { role: 'img', 'aria-label': 'Aperçu de la fiche récap' }); let calT = 0;
    const keep = debounce(() => { save(p || undefined); }, 250), draw = () => paint(cv, r), ch = () => { draw(); keep(); };
    /* L'arrivée et le départ sont aussi le début et la fin dans l'agenda */
    const time = (k) => { let old = c[k]; return input(c, k, { type: 'time' }, () => { const v = c[k]; if (ev && v && !ev.allDay && (k === 'rdv' || k === 'wrap')) { const f = k === 'rdv' ? 'start' : 'end'; if (csHM(ev[f]) === old && isoDate(ev.start) === c.date) { ev[f] = isoDate(ev[f]) + 'T' + v; if (toDate(ev.end) < toDate(ev.start)) ev.end = isoLocal(new Date(toDate(ev.end).getTime() + 864e5)); clearTimeout(calT); calT = setTimeout(() => Cal.soon(), 1500); } } if (k === 'rdv') for (const x of c.crew) if (x.call === old) x.call = v; old = v; ch(); }); };
    const team = h('div', { class: 'rk-team' }), people = () => { team.replaceChildren(...c.crew.map((x) => h('div', null, input(x, 'name', { placeholder: 'Prénom' }, ch), input(x, 'call', { type: 'time' }, ch), h('button', { class: 'btn icon sm ghost', title: 'Retirer', 'aria-label': 'Retirer ' + (x.name || 'cette personne'), html: icon('x'), onclick: () => { c.crew.splice(c.crew.indexOf(x), 1); people(); ch(); } }))), h('button', { class: 'btn sm', html: icon('plus') + 'Quelqu’un arrive à une autre heure', onclick: () => { c.crew.push({ id: uid('c'), name: '', role: '', phone: '', call: c.rdv }); people(); const i = team.querySelectorAll('input'); i[i.length - 2].focus(); } })); };
    people(); draw();
    const form = h('div', { class: 'rk-f' }, h('div', { class: 'rk-2' }, field('Arrivée', time('rdv')), field('Départ', time('wrap')), field('Début du tournage', time('pat')), field('Repas', time('lunch'))), field('Adresse', input(c, 'address', { placeholder: 'Numéro, rue, ville' }, ch)), field('Point de rendez-vous', input(c, 'meet', { placeholder: 'Ex. devant l’entrée' }, ch)), h('div', { class: 'rk-2' }, field('Contact', input(c, 'prodName', { placeholder: 'Prénom' }, ch)), field('Téléphone', input(c, 'prodPhone', { type: 'tel' }, ch))), field('Message', input(c, 'notes', { type: 'textarea', rows: 2, placeholder: 'Tenue, code d’entrée, parking…' }, ch)), team);
    const menu = (e) => popMenu(e.currentTarget, [{ label: 'Par mail', icon: 'mail', run: () => { sent(r); m.close(); mail(r); } }, { label: 'Par Messages', icon: 'phone', run: () => { sent(r); return Bridge.call('openURL', { url: `sms://open?addresses=${phones(r).join(',')}&body=${encodeURIComponent(text(r))}` }).catch((x) => toast('Impossible', x.message, 'err')); } }, { label: 'Copier le texte', icon: 'copy', run: () => { sent(r); copy(text(r)); } }, '-',
      { label: 'Enregistrer l’image', icon: 'image', run: async () => { try { const s = await Bridge.call('saveDataURL', { filename: fileName(r, 'png'), dataURL: picture(r), folder: titleOf(r) }); Bridge.call('reveal', { path: s.path }); } catch (x) { toast('Impossible', x.message, 'err'); } } }, { label: 'Enregistrer en PDF', icon: 'file', run: async () => { try { const s = await Bridge.call('imagePDF', { filename: fileName(r, 'pdf'), dataURL: picture(r), folder: titleOf(r) }); Bridge.call('reveal', { path: s.path }); } catch (x) { toast('Impossible', x.message, 'err'); } } }]);
    const m = modal({ title: 'Fiche récap', size: 'lg', body: h('div', { class: 'rk' }, h('div', { class: 'rk-p' }, cv), form), onClose: () => { save(p || undefined); App.rerender(); }, foot: [p ? h('button', { class: 'btn ghost', style: { marginRight: 'auto' }, onclick: () => { m.close(); App.go(`#/projet/${p.id}/feuille?cs=${c.id}`); } }, 'Feuille de service complète') : null, Bridge.native ? null : h('button', { class: 'btn', html: icon('copy') + 'Copier', onclick: () => copy(text(r)) }), h('button', { class: 'btn primary', html: icon('send') + 'Envoyer', onclick: Bridge.native ? menu : () => share(r) })].filter(Boolean) });
  }
  return { ofEvent, ofProject, next, open, follow, plan, text, hour, maps, place, dateLine, shoots, paint };
})();

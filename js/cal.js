/* Plateau — l'agenda relié au calendrier du Mac, dans les deux sens.
   Les dates de Plateau y sont écrites ; tes autres rendez-vous sont affichés ici, et partent sur l'iPhone avec la synchro.
   Rien n'est effacé dans Plateau sans te demander. */
'use strict';

const Cal = (() => {
  const on = () => Bridge.native && DB.settings.calLink !== false, MARK = '\n\n— Plateau';
  const st = { access: null, busy: false, at: 0, error: '', gone: [], cals: [], dels: new Set(), bad: new Set() };
  const box = () => { const m = DB.macCal; return m && Array.isArray(m.list) ? m : (DB.macCal = { cals: [], list: [] }); };
  const mine = () => DB.calMine || (DB.calMine = {});
  const sig = (o) => JSON.stringify([o.title || '', o.start, o.end, !!o.allDay, o.location || '', (o.notes || '').trim()]);
  const hide = () => new Set(DB.settings.calHide || []);
  const tail = (e) => { const p = e.projectId && project(e.projectId); return !e.calOwn && p && !e.title.includes(p.title) ? ' — ' + p.title : ''; };
  /* Ce qu'on écrit dans Calendrier */
  function pack(e) {
    const day = !!e.allDay; let s = day ? isoDate(e.start) : isoLocal(e.start), f = day ? isoDate(e.end || e.start) : isoLocal(e.end || e.start);
    if (f < s || (!day && f === s)) f = day ? s : isoLocal(new Date(toDate(s).getTime() + 36e5));
    return { title: e.title.trim() + tail(e), start: s, end: f, allDay: day, location: e.location || '', notes: e.calOwn ? e.notes || '' : (e.notes || '').trim() + MARK, reminders: e.reminders || [] };
  }
  /* Ce que Calendrier a de plus récent */
  function pull(e, r) {
    const t = tail(e); e.title = t && r.title.endsWith(t) ? r.title.slice(0, -t.length) : r.title; e.start = r.start; e.end = r.end; e.allDay = r.allDay; e.location = r.location;
    e.notes = (e.calOwn ? r.notes : r.notes.replace(/\s*— Plateau\s*$/, '')).trim(); seen(e, r);
  }
  const near = (e) => { const p = pack(e); return sig(p) + p.reminders.join(); };
  const seen = (e, r) => { e.calUid = r.uid; e.calId = r.cid; e.calSig = sig(r); e.calLoc = near(e); };
  async function put(e) {
    const r = await Bridge.call('calendarPut', { event: { ...pack(e), uid: e.calUid || '', cid: e.calId || '' }, calendar: DB.settings.calendarId || DB.settings.calendarName || '' });
    seen(e, r); if (!e.calOwn) mine()[r.uid] = 1;
  }
  /* Une date refusée n'est pas renvoyée tant qu'elle n'a pas changé */
  const push = async (e) => { const k = e.id + near(e); if (st.bad.has(k)) return false; try { await put(e); return true; } catch (x) { st.bad.add(k); toast('Calendrier a refusé « ' + e.title + ' »', x.message, 'err'); return false; } };
  async function ask(prompt = true) { st.access = await Bridge.call('calendarAsk', { ask: prompt }); return st.access === 3; }
  const span = () => { const a = new Date(), b = new Date(); a.setDate(a.getDate() - 31); b.setFullYear(b.getFullYear() + 1); return [isoDate(a), isoDate(b)]; };

  /* Compare les deux côtés et met chacun à jour */
  async function sync(loud) {
    if (!on() || (st.busy && Date.now() - st.from < 3e5)) return false; st.busy = true; st.from = Date.now(); st.error = ''; let moved = 0, sent = 0;
    try {
      if (!(await ask())) { paint(); return false; }
      const [from, to] = span(), res = await Bridge.call('calendarPull', { from, to }), byId = new Map(), byUid = new Map(), linked = new Set(); st.cals = res.cals;
      for (const r of res.events) { byId.set(r.cid, r); if (!r.rec) byUid.set(r.uid, r); }
      const gone = [];
      for (const e of [...DB.events]) {
        if (!DB.events.includes(e) || !e.title || !e.start) continue; const loc = near(e), r = e.calUid ? byId.get(e.calId) || byUid.get(e.calUid) : null;
        if (r) { linked.add(r.uid); if (loc !== e.calLoc) { if (await push(e)) sent++; else pull(e, r); linked.add(e.calUid); } else if (sig(r) !== e.calSig) { pull(e, r); moved++; } else e.calId = r.cid; continue; }
        const k = isoDate(e.start); if (k < from || k >= to) continue;
        // déjà noté à la main dans Calendrier : on relie, sans créer de doublon
        const twin = !e.calUid && res.events.find((x) => !x.rec && !linked.has(x.uid) && !DB.events.some((o) => o.calUid === x.uid) && norm(x.title) === norm(e.title.trim()) && x.start === pack(e).start && x.allDay === !!e.allDay);
        if (twin) { e.calOwn = true; e.end = twin.end; e.location = twin.location || e.location || ''; e.notes = [...new Set([twin.notes.trim(), (e.notes || '').trim()])].filter(Boolean).join('\n\n'); e.reminders = [...new Set([...(twin.reminders || []), ...(e.reminders || [])])]; seen(e, twin); linked.add(twin.uid); moved++; continue; }
        if (!e.calUid) { if (e.calOff || isoDate(e.end || e.start) < isoDate(new Date())) continue; if (await push(e)) { linked.add(e.calUid); sent++; } continue; }
        // remis par « Annuler » après une suppression : on le remet aussi dans Calendrier
        if (st.dels.has(e.calUid)) { st.dels.delete(e.calUid); delete e.calUid; delete e.calId; if (await push(e)) { linked.add(e.calUid); sent++; } continue; }
        if (res.cals.length) gone.push(e.id);
      }
      st.gone = gone;
      // supprimé dans Plateau ou sur l'iPhone : retiré de Calendrier (au-delà de 3 d'un coup, on ne touche à rien)
      const M = mine(), lost = res.events.filter((r) => M[r.uid] && !linked.has(r.uid) && !r.rec); for (const r of lost) { if (lost.length <= 3) { await Bridge.call('calendarDel', { uid: r.uid, cid: r.cid }); st.dels.add(r.uid); linked.add(r.uid); } delete M[r.uid]; }
      const H = hide(), cals = res.cals.map((c) => ({ id: c.id, name: c.name, color: c.color })), list = res.events.filter((r) => !linked.has(r.uid) && !H.has(r.cal)).map((r) => ({ id: 'mac-' + r.cid + '|' + r.start, uid: r.uid, cid: r.cid, cal: r.cal, title: r.title || 'Sans titre', start: r.start, end: r.end, allDay: r.allDay, location: r.location, notes: r.notes, reminders: r.reminders || [], ...(r.rec ? { rec: true } : {}) })), next = JSON.stringify({ cals, list });
      const diff = next !== JSON.stringify(DB.macCal || null); if (diff) DB.macCal = { cals, list };
      if (diff || moved || sent) persist(); st.at = Date.now(); if (diff || moved || sent || loud) paint();
      if (loud) toast('Calendrier à jour', [sent && `${sent} envoyée${sent > 1 ? 's' : ''}`, moved && `${moved} reçue${moved > 1 ? 's' : ''}`, `${list.length} autre${list.length > 1 ? 's' : ''} date${list.length > 1 ? 's' : ''}`].filter(Boolean).join(', ')); return true;
    } catch (e) { st.error = e.message; console.warn('calendrier', e); paint(); if (loud) toast('Calendrier indisponible', e.message, 'err'); return false; } finally { st.busy = false; }
  }
  const paint = () => { if (['calendar', 'home', 'dashboard', 'settings'].includes(App.route.name) && !$('#overlay-root').children.length && !document.querySelector('.menu')) App.rerender(); };
  /* Après une modification dans Plateau */
  let t = 0; const soon = () => { if (!on()) return; clearTimeout(t); t = setTimeout(() => (st.busy ? soon() : sync()), 700); };
  async function del(e) { if (!e.calUid || !Bridge.native) return; const uid = e.calUid; try { await Bridge.call('calendarDel', { uid, cid: e.calId }); st.dels.add(uid); delete mine()[uid]; persist(); } catch (x) { toast('Toujours dans Calendrier', x.message, 'err'); } }
  const start = () => { if (!Bridge.native) return; setTimeout(sync, 2500); setInterval(() => { if (!document.hidden && Date.now() - st.at > 24e4) sync(); }, 6e4); window.addEventListener('focus', () => { if (Date.now() - st.at > 3e4) sync(); }); };

  /* La même date dans plusieurs calendriers ne s'affiche qu'une fois. Entre calendriers de fêtes, le nom peut varier : « La fête nationale », « Fête nationale (Quatorze juillet) » */
  const words = (s) => norm(s).split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !/^(la|le|les|de|du|des|et|jour|fete)$/.test(w));
  function once(L, C) {
    const G = new Map(), out = [], feast = (r) => r.allDay && /f[ée]ri[ée]|f[êe]te|holiday/i.test((C.get(r.cal) || {}).name || '');
    for (const r of L) {
      const k = [r.start, r.end, r.allDay].join(), g = G.get(k) || G.set(k, []).get(k), f = feast(r), w = f ? words(r.title) : [];
      if (g.some((x) => x.r.cal !== r.cal && (norm(x.r.title) === norm(r.title) || (f && x.f && w.length && x.w.length && (w.every((y) => x.w.includes(y)) || x.w.every((y) => w.includes(y))))))) continue;
      g.push({ r, f, w }); out.push(r);
    }
    return out;
  }
  /* Tes autres rendez-vous, pour l'affichage */
  function list() { const m = DB.macCal; if (!m || !m.list || DB.settings.calLink === false) return []; const H = hide(), C = new Map((m.cals || []).map((c) => [c.id, c])); return once(m.list.filter((r) => !H.has(r.cal)), C).map((r) => { const c = C.get(r.cal) || {}; return { ...r, mac: true, type: c.name || 'Calendrier', _color: c.color || '', _project: null }; }); }
  function show(e) {
    const f = [h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Fermer')], same = isoDate(e.start) === evLast(e);
    if (Bridge.native) { f.unshift(h('button', { class: 'btn', html: icon('external') + 'Ouvrir Calendrier', onclick: () => Bridge.call('calendarOpen') })); if (!e.rec) f.push(h('button', { class: 'btn primary', onclick: () => { m.close(); adopt(e); } }, 'Modifier ou lier à un projet')); }
    const m = modal({ title: e.title, tile: `<span class="tile round" style="--tc:${esc(e._color || 'var(--c-blue)')}">${icon('calendar')}</span>`, foot: f, body: h('div', { class: 'cal-info' },
      h('p', null, h('b', null, same ? fmt.dateLong(e.start) : 'Du ' + fmt.dateLong(e.start) + ' au ' + fmt.dateLong(e.end)), e.allDay ? ', toute la journée' : `, de ${fmt.time(e.start)} à ${fmt.time(e.end)}`), e.location ? h('p', null, e.location) : null, e.notes ? h('p', { class: 'cal-notes' }, e.notes) : null, h('p', { class: 'muted' }, 'Calendrier « ' + e.type + ' »' + (e.rec ? '. Date répétée : elle se modifie dans Calendrier.' : ''))) });
  }
  /* Un rendez-vous de Calendrier devient une date de Plateau : une seule date, reliée des deux côtés */
  function adopt(r) {
    const e = { id: uid('ev'), title: r.title, type: 'Réunion', projectId: '', start: r.start, end: r.end, allDay: r.allDay, location: r.location || '', notes: r.notes || '', reminders: r.reminders || [], calOwn: true, calUid: r.uid, calId: r.cid }; e.calSig = sig(r); e.calLoc = near(e);
    Views.calendar.edit(e);
  }
  /* Ce qui a disparu de Calendrier : c'est toi qui décides */
  function band() {
    const out = []; if (!Bridge.native) return out;
    if (on() && (st.access === 1 || st.access === 2 || st.access === 4)) out.push(h('div', { class: 'cal-band' }, h('span', null, h('b', null, 'macOS bloque l’accès à ton calendrier.'), ' Autorise Plateau dans Confidentialité, « Calendriers », accès complet.'), h('button', { class: 'btn sm', onclick: () => Bridge.call('calendarPrivacy') }, 'Ouvrir le réglage'), h('button', { class: 'btn sm ghost', onclick: () => sync(true) }, 'Réessayer')));
    if (!on()) out.push(h('div', { class: 'cal-band' }, h('span', null, 'Ton agenda n’est pas relié au calendrier du Mac.'), h('button', { class: 'btn sm primary', onclick: () => { DB.settings.calLink = true; save(); sync(true); } }, 'Relier')));
    for (const id of st.gone.slice(0, 3)) { const e = DB.events.find((x) => x.id === id); if (!e) continue; const end = () => { st.gone = st.gone.filter((x) => x !== id); save(); App.rerender(); };
      out.push(h('div', { class: 'cal-band' }, h('span', null, h('b', null, '« ' + e.title + ' »'), ' n’est plus dans ton calendrier.'), h('button', { class: 'btn sm', onclick: () => { delete mine()[e.calUid]; DB.events.splice(DB.events.indexOf(e), 1); History.mark(); end(); } }, 'Enlever de Plateau'), h('button', { class: 'btn sm ghost', onclick: () => { delete e.calUid; delete e.calId; end(); sync(true); } }, 'Remettre dans Calendrier'))); }
    return out;
  }
  return { on, sync, soon, del, start, list, show, band, st, box, pack, sig };
})();

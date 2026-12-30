/* Plateau — Quoi faire : trois actions utiles sur l'accueil, calculées depuis les projets, les vidéos et les mails */
'use strict';

const Todo = (() => {
  const later = () => { try { return JSON.parse(localStorage.getItem('todoLater') || '{}'); } catch { return {}; } };
  const S = (n, a, b) => `${n} ${n > 1 ? b || a + 's' : a}`;
  /* La prochaine étape d'un projet : { rang, titre, texte, action } */
  function step(p) {
    const n = Recap.next(p), V = p.videos || [], live = p.shots.filter((s) => s.status !== 'Abandonné'), left = V.filter((v) => (v.st || 0) < 2).length + live.filter((s) => !s.status || s.status === 'À tourner').length, all = V.length + live.length, go = (h2) => () => App.go(h2), day = '#/tournage/' + p.id;
    const what = V.length ? S(left, 'vidéo à filmer', 'vidéos à filmer') : S(left, 'plan à filmer', 'plans à filmer');
    if (n) {
      const d = daysUntil(n.c ? n.c.date : n.ev.start), when = d <= 0 ? 'aujourd’hui' : d === 1 ? 'demain' : `dans ${d} jours`;
      if (d <= 0) return { r: 0, t: 'C’est le jour du tournage', x: what, run: go(day), ic: 'clap' };
      if (d <= 2) return { r: 1, t: 'Prépare ton sac', x: `Tournage ${when}`, run: go(day), ic: 'box' };
      if (d <= 14 && !(n.c && n.c.sent)) return { r: 2, t: 'Envoie la fiche récap', x: `Tournage ${when}`, run: () => Recap.ofProject(p), ic: 'send' };
      if (!all) return { r: 3, t: 'Écris ton découpage', x: `Tournage ${when}`, run: go(`#/projet/${p.id}/decoupage`), ic: 'list' };
      return { r: 6, t: 'Relis ton découpage', x: `Tournage ${when}, ${what}`, run: go(`#/projet/${p.id}${V.length ? '/videos' : '/decoupage'}`), ic: 'list' };
    }
    if (all && !left) return ['Post-production', 'Livré'].includes(p.status) ? null : { r: 4, t: 'Passe au montage', x: 'Tout est filmé', run: go('#/projet/' + p.id), ic: 'scissors' };
    if (all) return { r: 5, t: 'Fixe la date du tournage', x: what, run: () => Recap.plan(p), ic: 'calendar' };
    return { r: 7, t: 'Commence le découpage', x: 'Aucun plan pour l’instant', run: go(`#/projet/${p.id}/decoupage`), ic: 'list' };
  }
  function list() {
    const L = later(), today = isoDate(new Date()), keep = (o) => o && !(L[o.k] >= today);
    const P = DB.projects.filter((p) => p.status !== 'Livré').map((p) => { const s = step(p); return s && { ...s, k: `p${p.id}|${s.t}`, who: p.title, col: colorVar(p.color) }; }).filter(keep).sort((a, b) => a.r - b.r), out = P.splice(0, 1);
    const box = inboxHeads(), toSee = DB.cases.filter((c) => c.kind === 'savoir').flatMap((c) => c.inspirations.filter((it) => it.brief && !it.fiche).map((it) => [c, it]));
    const vid = [box.length ? { k: 'ranger', t: box.length > 1 ? `Range ${box.length} vidéos` : 'Range une vidéo', x: 'Elles attendent leur dossier', who: 'À ranger', col: 'var(--c-orange)', ic: 'inbox', run: () => App.go('#/ranger') } : null, ...toSee.map(([c, it]) => ({ k: 'f' + it.id, t: 'Relis une fiche', x: it.title || Cases.name(it), who: c.title, col: colorVar(c.color), ic: 'bulb', run: () => App.go(Cases.href(c, it)) }))].filter(keep); if (vid[0]) { if (box.length === 1 && vid[0].k === 'ranger') vid[0].x = 'Elle attend son dossier'; out.push(vid[0]); }
    const M = MailSort.urgent().map((m) => ({ k: 'm' + m.id, t: 'Lis un mail important', x: m.subject || '(sans objet)', who: Views.mail.nameOf(m.from), col: 'var(--c-blue)', ic: 'mail', run: () => { Views.mail.tab = 'reception'; Views.mail.box.sel = m; Views.mail.box.filter = 'tous'; App.go('#/courrier'); } })).filter(keep); if (M[0]) out.push(M[0]);
    return [...out, ...P].slice(0, 3);
  }
  function section() {
    const box = h('div', { class: 'td-l' }), sec = h('section', { class: 'td', 'aria-label': 'Quoi faire' }, box);
    const draw = () => { const L = list(); box.replaceChildren(...L.map((o) => h('div', { class: 'td-c', style: { '--pc': o.col } }, h('button', { class: 'td-b', onclick: o.run }, h('span', { class: 'td-i', html: icon(o.ic) }), h('span', { class: 'td-t' }, h('b', null, o.t), h('span', null, o.who), h('small', null, o.x))), h('button', { class: 'td-x', title: 'Plus tard : revient demain', 'aria-label': `Plus tard : ${o.t}`, html: icon('x'), onclick: () => { const l = later(); l[o.k] = isoDate(new Date()); for (const k in l) if (l[k] < isoDate(new Date())) delete l[k]; localStorage.setItem('todoLater', JSON.stringify(l)); draw(); } })))); sec.hidden = !L.length; };
    draw(); if (Bridge.native) Views.mail.loadInbox(false, true).then(() => { if (sec.isConnected) draw(); }).catch(() => {});
    return sec;
  }
  return { section, list };
})();

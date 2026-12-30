/* Plateau — les connaissances dans un projet : on y attache des dossiers, des cases ou des fiches entières,
   et on les garde ouverts à côté pendant qu'on fait son découpage ou son plan au sol. Ce sont des liens, pas des copies. */
'use strict';

const Savoir = (() => {
  const S = { root: null, pid: '', ref: null }; // panneau ouvert à côté du projet
  const same = (a, b) => a.c === b.c && (a.g || '') === (b.g || '') && (a.it || '') === (b.it || '');
  /* Un lien → ce qu'il désigne aujourd'hui (rien si la case a été supprimée) */
  function read(r) {
    let c = DB.cases.find((x) => x.id === r.c); if (r.it && /^p-/.test(r.it)) { const al = c && Cases.albumById(c, r.it); return al ? { r, c, al, name: Cases.albumName(al), list: [{ al, it: al.its[0] }] } : null; }
    if (r.it) { const f = Cases.find(r.it); return f ? { r, c: f.c, it: f.it, name: Cases.name(f.it), list: [{ it: f.it }] } : null; }
    if (!c) return null; const g = r.g ? Cases.group(c, r.g) : null; if (r.g && !g) return null;
    return { r, c, g, name: g ? g.name : c.title, list: Cases.entries(c, (g ? Cases.inGroup(c, g.id) : c.inspirations).filter((x) => x.thumb && !hidden(c, x))) };
  }
  const of = (p) => (p.savoir || []).map(read).filter(Boolean);
  const count = (p) => new Set(of(p).flatMap((x) => x.list.map((e) => (e.al ? e.al.id : e.it.id)))).size;
  const has = (p, r) => (p.savoir || []).some((x) => same(x, r));
  function toggle(p, r) { const l = p.savoir = p.savoir || [], i = l.findIndex((x) => same(x, r)); if (i < 0) l.push({ id: uid('s'), ...r }); else l.splice(i, 1); save(p); return i < 0; }

  /* Depuis une case, un dossier ou une fiche : dans quel projet ? */
  function send(r) {
    const x = read(r); if (!x) return;
    if (!DB.projects.length) { toast('Aucun projet', 'Crée d’abord un projet.', 'err'); return; }
    const row = (p) => { const b = h('button', { class: 'sv-row', 'aria-pressed': String(has(p, r)), onclick: () => { const on = toggle(p, r); b.setAttribute('aria-pressed', String(on)); toast(on ? 'Ajouté à « ' + p.title + ' »' : 'Retiré de « ' + p.title + ' »', on ? 'Dans l’onglet Connaissances du projet.' : '', '', on ? { label: 'Ouvrir', run: () => { m.close(); App.go('#/projet/' + p.id + '/connaissances'); } } : null); } }, h('i', { class: 'dot', style: { '--cc': colorVar(p.color) } }), h('b', null, p.title), h('span', null, p.type || ''), h('em', { html: icon('check') })); return b; };
    const m = modal({ title: 'Mettre « ' + x.name + ' » dans un projet', body: h('div', { class: 'sv-rows' }, ...DB.projects.map(row)) });
  }

  /* Depuis un projet : quels dossiers, quelles fiches ? */
  function pick(p) {
    const q = h('input', { class: 'input sv-q', type: 'search', placeholder: 'Chercher un dossier ou une fiche', 'aria-label': 'Chercher' }), out = h('div', { class: 'sv-rows' });
    const line = (r, name, sub, pic, cc, cls) => { const b = h('button', { class: 'sv-row ' + (cls || ''), 'aria-pressed': String(has(p, r)), onclick: () => { b.setAttribute('aria-pressed', String(toggle(p, r))); } }, pic ? h('img', { src: pic, alt: '', loading: 'lazy' }) : h('i', { class: 'dot', style: { '--cc': cc } }), h('b', null, name), h('span', null, sub), h('em', { html: icon('check') })); return b; };
    const draw = () => {
      const k = norm(q.value.trim()), hit = (t) => !k || norm(t).includes(k); out.innerHTML = '';
      for (const kind of ['savoir', 'inspi']) {
        const rows = [];
        for (const c of Cases.list(kind)) {
          const cc = colorVar(c.color), X = read({ c: c.id }); if (!X.list.length) continue;
          if (hit(c.title)) rows.push(line({ c: c.id }, c.title, countLabel(c), Cover.pic(X.list[0].it), cc));
          for (const g of c.groups || []) { const G = read({ c: c.id, g: g.id }); if (G && G.list.length && hit(g.name + ' ' + c.title)) rows.push(line({ c: c.id, g: g.id }, g.name, 'Dossier de ' + c.title, Cover.pic(G.list[0].it), cc, 'in')); }
          if (kind === 'savoir' || k) for (const e of X.list) { const n = e.al ? Cases.albumName(e.al) : Cases.name(e.it); if (hit(n) && (k || kind === 'savoir')) rows.push(line(e.al ? { c: c.id, it: e.al.id } : { c: c.id, it: e.it.id }, n, e.al ? 'Post' : Cases.isVideo(e.it) ? 'Fiche' : 'Photo', Cover.pic(e.it), cc, 'in')); }
        }
        if (rows.length) out.append(h('h3', null, CASE_KINDS[kind].label), ...rows);
      }
      if (!out.children.length) out.append(h('p', { class: 'muted' }, k ? 'Rien à ce nom.' : 'Tes cases sont encore vides.'));
    };
    q.addEventListener('input', draw); draw();
    let m; m = modal({ title: 'Ajouter des connaissances', body: h('div', { class: 'sv-pick' }, q, out), foot: h('button', { class: 'btn primary', onclick: () => m.close() }, 'Terminé'), onClose: () => App.rerender() });
  }

  /* Une image par fiche ; un clic l'ouvre à côté */
  function card(p, x, e) {
    const vid = !e.al && Cases.isVideo(e.it), name = e.al ? Cases.albumName(e.al) : Cases.name(e.it);
    return h('button', { class: 'sv-c', onclick: () => open(p, { c: x.c.id, it: e.al ? e.al.id : e.it.id }) }, h('img', { src: Cover.pic(e.it), alt: '', loading: 'lazy', style: { aspectRatio: String(clamp(Cover.ar(e.it), 0.62, 1.7)) } }), h('b', null, name), e.al ? h('span', null, countLabel({ inspirations: e.al.its })) : vid && e.it.setup && Cases.type(x.c, e.it) !== 'move' ? h('span', null, 'Avec plan au sol') : null);
  }
  function tab(body, p) {
    const L = of(p), add = h('button', { class: 'btn primary', html: icon('plus') + 'Ajouter un dossier', onclick: () => pick(p) });
    if (!L.length) { body.append(emptyState('Ajoute un dossier de connaissances ou d’inspiration. Il reste ouvert à côté pendant que tu fais ton découpage ou ton plan au sol.', 'Ajouter un dossier', () => pick(p))); return; }
    body.append(h('div', { class: 'sv-top' }, h('p', { class: 'muted' }, 'Clique sur une fiche : elle reste à côté, même quand tu passes au découpage ou au plan au sol.'), add));
    for (const x of L) body.append(h('section', { class: 'sv-s', style: { '--cc': colorVar(x.c.color) } }, h('header', null, h('i'), h('h2', null, h('a', { href: Cases.href(x.c, x.al || x.it || x.g) }, x.name)), x.list.length > 1 ? h('span', null, x.list.length + ' éléments') : null,
      h('button', { class: 'btn sm ghost', onclick: () => { const keep = clone(p.savoir); toggle(p, x.r); App.rerender(); toast('Retiré du projet', x.name + ' reste dans tes connaissances.', '', { label: 'Annuler', run: () => { p.savoir = keep; save(p); App.rerender(); } }); } }, 'Retirer')), h('div', { class: 'sv-g' }, ...x.list.map((e) => card(p, x, e)))));
  }

  /* ---------- Le panneau à côté ---------- */
  function close() { if (S.off) S.off(); S.off = null; if (S.root) S.root.remove(); S.root = null; S.ref = null; document.body.classList.remove('sv-on'); }
  function open(p, ref) {
    if (S.off) S.off(); S.off = null; S.pid = p.id; S.ref = ref || null;
    if (!S.root) { S.root = h('aside', { class: 'sv', 'aria-label': 'Connaissances du projet' }); document.body.append(S.root); document.body.classList.add('sv-on'); }
    const R = S.root, x = ref ? read(ref) : null; R.innerHTML = ''; R.scrollTop = 0;
    const shut = h('button', { class: 'btn icon ghost', title: 'Fermer le panneau', html: icon('x'), onclick: () => { close(); if (/\/projet\//.test(location.hash)) App.rerender(); } });
    if (!x) {
      R.append(h('div', { class: 'sv-bar' }, h('b', null, 'Mes fiches'), shut));
      for (const y of of(p)) R.append(h('section', { class: 'sv-s', style: { '--cc': colorVar(y.c.color) } }, h('header', null, h('i'), h('h2', null, y.name)), h('div', { class: 'sv-g' }, ...y.list.map((e) => card(p, y, e))))); return;
    }
    const plan = x.it && x.it.setup && x.it.setup.plans && x.it.setup.plans[0];
    R.append(h('div', { class: 'sv-bar' }, h('button', { class: 'btn sm ghost', html: icon('left') + 'Mes fiches', onclick: () => open(p) }), h('a', { class: 'btn sm', href: Cases.href(x.c, x.al || x.it) }, 'Ouvrir la fiche'), shut));
    if (plan && Brief.planOk(x.it)) R.append(h('button', { class: 'btn sv-plan', html: icon('plan') + 'Copier son plan au sol dans le projet', onclick: () => { Setup.toProject(x.it, p); if (/\/plans/.test(location.hash)) App.rerender(); } }));
    if (x.al) { R.append(h('h2', { class: 'sv-h' }, x.name), h('div', { class: 'sv-imgs' }, ...x.al.its.filter((i) => i.thumb).map((i) => { const im = h('img', { src: i.thumb, alt: '', loading: 'lazy' }); sharpen(im, i); return im; }))); return; }
    const it = x.it, B = Brief.of(x.c, it), stage = h('div', { class: 'kz-stage', style: { '--ar': String(it.ar || (Cases.isVideo(it) ? 9 / 16 : 1)) } }), P = { v: null, onTime: [], seek(t) { if (!P.v) { toast('Vidéo pas encore prête'); return; } P.v.currentTime = t + 0.02; P.v.play().catch(() => {}); } };
    stage.append(h('img', { src: it.thumb || Cover.pic(it), alt: '' })); R.style.setProperty('--cc', colorVar(x.c.color));
    Cases.src(it).then((u) => { if (!u || !stage.isConnected) return; if (!Cases.isVideo(it)) { stage.firstChild.src = u; return; } const v = h('video', { class: 'ci-play', src: u, controls: true, playsinline: true, preload: 'metadata', poster: it.thumb || null }); stage.innerHTML = ''; stage.append(v); P.v = v; }).catch(() => {});
    S.off = () => { if (P.v) { P.v.pause(); P.v.removeAttribute('src'); P.v.load(); } };
    if (B) R.append((x.c.kind === 'inspi' ? Brief.draw : Brief.tech)(x.c, it, B, P, stage)); else R.append(h('h2', { class: 'sv-h' }, x.name), stage, it.sum && it.sum.resume ? h('p', { class: 'bf-lead' }, it.sum.resume) : it.note ? h('p', { class: 'bf-lead' }, it.note) : '');
  }
  window.addEventListener('hashchange', () => { if (S.root && !location.hash.startsWith('#/projet/' + S.pid)) close(); });
  const button = (p, tab) => (tab !== 'connaissances' && !S.root && of(p).length ? h('button', { class: 'btn sv-side', html: icon('bulb') + 'Mes fiches à côté', title: 'Garder les connaissances du projet ouvertes à côté', onclick: (e) => { e.currentTarget.remove(); open(p); } }) : null);
  return { of, count, send, pick, tab, open, close, button };
})();

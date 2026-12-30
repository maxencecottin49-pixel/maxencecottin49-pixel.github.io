/* Plateau — Jour de tournage : gros, simple, à une main. Les horaires, ce qu'il reste à filmer, le sac. */
'use strict';

const DDay = (() => {
  let tab = 'film';
  /* Le tournage à venir le plus proche, sinon le projet qui a des plans à tourner */
  const pick = () => { const e = upcomingEvents(365).filter((x) => x.type === 'Tournage' && x._project)[0]; return e ? e._project : DB.projects.find((p) => p.status !== 'Livré' && (p.shots.length || (p.videos || []).length)) || null; };
  const done = (s) => s.status !== 'À tourner' && !!s.status;

  /* Le sac : le matériel du projet s'il y en a une liste, sinon tout le Matos, plus les ajouts du jour */
  const bagOf = (p, D) => { const own = p.equipment.filter((x) => x.name).map((x) => ({ k: 'e' + x.id, t: x.name, n: Number(x.qty) || 1, c: x.category })), all = own.length ? own : (DB.gear || []).filter((g) => g.name && !/panne|prêt|vendu/i.test(g.state || '')).map((g) => ({ k: 'g' + g.id, t: g.name, n: Number(g.qty) || 1, c: g.category })); return [...all.filter((x) => !(D.bagOff || {})[x.k]), ...(D.bagAdd || []).map((x) => ({ k: x.id, t: x.t, n: 1, c: 'En plus', mine: x }))]; };

  function view(root, pid) {
    const p = pid ? project(pid) : pick(), page = h('div', { class: 'page dd' }); root.append(page);
    if (!p) { page.append(emptyState('Aucun tournage prévu. Crée un projet, puis ajoute une date.', 'Nouveau projet', () => Views.projects.create())); return; }
    const n = Recap.next(p), R = n && (n.c ? n : Recap.ofEvent(n.ev)), c = R && R.c, D = c || p.dday || {}, ch = () => { if (!c) p.dday = D; save(p); }, rel = c ? daysUntil(c.date) : null;
    if (c && p.dday) { for (const k in p.dday) if (c[k] === undefined) c[k] = p.dday[k]; delete p.dday; save(p); }
    page.style.setProperty('--pc', colorVar(p.color));
    const hr = (l, v, k) => h('div', { class: k || '' }, h('span', null, l), h('b', null, v || 'À fixer')), a = R ? Recap.place(R) : [];
    page.append(...[h('header', { class: 'dd-h' }, h('a', { class: 'kc-back', href: '#/projet/' + p.id, html: icon('left') + 'Projet' }), h('h1', null, p.title), h('p', null, c ? `${Recap.dateLine(R)}${rel === 0 ? ', aujourd’hui' : rel === 1 ? ', demain' : rel > 1 ? `, dans ${rel} jours` : ''}` : 'Pas encore de date.')),
      c ? h('div', { class: 'dd-t' }, hr('Arrivée', Recap.hour(c.rdv), 'a'), hr('Départ', Recap.hour(c.wrap)), c.pat ? hr('Début', Recap.hour(c.pat)) : null, c.lunch ? hr('Repas', Recap.hour(c.lunch)) : null) : h('button', { class: 'btn primary dd-date', html: icon('calendar') + 'Fixer la date', onclick: () => Recap.plan(p) }),
      c ? h('div', { class: 'dd-go' }, a.length ? h('button', { class: 'btn', html: icon('pin') + 'Itinéraire', onclick: () => Bridge.call('openURL', { url: Recap.maps(R) }) }) : null, c.prodPhone ? h('a', { class: 'btn', href: 'tel:' + c.prodPhone.replace(/[^\d+]/g, ''), html: icon('phone') + 'Appeler' }) : null, h('button', { class: 'btn', html: icon('edit') + (a.length ? 'Horaires et fiche récap' : 'Ajouter l’adresse'), onclick: () => Recap.open(R) })) : null,
      a.length ? h('p', { class: 'dd-a' }, a.join(', ')) : null].filter(Boolean));
    const seg = h('div', { class: 'dd-tabs', role: 'tablist' }), box = h('div', { class: 'dd-b' }); page.append(seg, box);

    const line = (o) => { const b = h('button', { class: 'dd-l' + (o.on() ? ' on' : ''), role: 'checkbox', 'aria-checked': String(o.on()), onclick: () => { o.set(!o.on()); ch(); b.classList.toggle('on', o.on()); b.setAttribute('aria-checked', String(o.on())); tabs(); sum(); } }, h('span', { class: 'dd-c', html: icon('check') }), o.pic ? h('img', { src: o.pic, alt: '', loading: 'lazy' }) : null, h('span', { class: 'dd-x' }, h('b', null, o.t), o.d ? h('span', null, o.d) : null, o.say ? h('q', null, o.say) : null)); return o.more ? h('div', { class: 'dd-lw' }, b, o.more) : b; };
    const vids = () => (p.videos || []).filter((v) => (D.vids || []).includes(v.id)), shots = () => { const Q = c && (c.seqs || []).length ? p.sequences.filter((q) => c.seqs.includes(q.id)).map((q) => q.num) : null, L = p.shots.filter((s) => s.status !== 'Abandonné'); return Q ? L.filter((s) => Q.includes(s.scene) || !p.sequences.some((q) => q.num === s.scene)) : L; };
    const score = () => { const v = vids(), s = shots(); return [v.filter((x) => x.st > 1).length + s.filter(done).length, v.length + s.length]; }, bagScore = () => { const b = bagOf(p, D); return [b.filter((x) => (D.bagOk || {})[x.k]).length, b.length]; };
    const tabs = () => seg.replaceChildren(...[['film', 'À filmer', score()], ['bag', 'Le sac', bagScore()]].map(([k, l, [x, y]]) => h('button', { role: 'tab', 'aria-selected': String(tab === k), class: tab === k ? 'on' : '', onclick: () => { tab = k; draw(); } }, h('b', null, l), h('span', null, y ? `${x} sur ${y}` : 'vide'), h('i', { style: { width: (y ? x / y * 100 : 0) + '%' } }))));
    const foot = h('p', { class: 'dd-s', role: 'status' }), sum = () => { const [x, y] = tab === 'film' ? score() : bagScore(); foot.textContent = y && x === y ? (tab === 'film' ? 'Tout est filmé.' : 'Le sac est prêt.') : ''; };

    /* Les petites vidéos du jour, choisies par thème */
    function choose() {
      const pickd = new Set(D.vids || []), L = (p.videos || []).filter((v) => (v.st || 0) < 2 || pickd.has(v.id)), G = new Map(); for (const v of L) { const k = v.theme || 'Sans thème'; if (!G.has(k)) G.set(k, []); G.get(k).push(v); }
      const ok = h('button', { class: 'btn primary', onclick: () => { D.vids = [...pickd]; ch(); m.close(); draw(); } }), lab = () => { ok.textContent = pickd.size ? `Filmer ${pickd.size} vidéo${pickd.size > 1 ? 's' : ''}` : 'Enregistrer'; };
      const m = modal({ title: 'Les vidéos du jour', body: h('div', { class: 'dd-pick' }, ...[...G].map(([k, l]) => { const cs = l.map((v) => { const i = h('input', { type: 'checkbox', checked: pickd.has(v.id), onchange: () => { i.checked ? pickd.add(v.id) : pickd.delete(v.id); lab(); } }); return [v, i]; }); return h('section', null, h('header', null, h('h3', null, k), h('button', { class: 'btn sm ghost', onclick: () => { const all = cs.every(([, i]) => i.checked); for (const [v, i] of cs) { i.checked = !all; all ? pickd.delete(v.id) : pickd.add(v.id); } lab(); } }, 'Toutes')), ...cs.map(([v, i]) => h('label', null, i, h('span', null, v.title)))); })), foot: [ok] }); lab();
    }
    function film() {
      const V = vids(), Sx = shots(), out = [];
      if ((p.videos || []).length) { const T = new Map(); for (const v of V) { const k = v.theme || 'Sans thème'; if (!T.has(k)) T.set(k, []); T.get(k).push(v); } out.push(h('div', { class: 'dd-hd' }, h('button', { class: 'btn' + (V.length ? '' : ' primary'), html: icon('list') + (V.length ? 'Changer les vidéos du jour' : 'Choisir les vidéos du jour'), onclick: choose }))); for (const [k, l] of T) out.push(h('h2', null, k), ...l.map((v) => line({ t: v.title, d: v.desc, say: v.say, pic: v.pic ? Bridge.urlFor(v.pic) : '', on: () => (v.st || 0) > 1, set: (x) => { v.st = x ? 2 : 1; } }))); }
      const seqs = [...new Set(Sx.map((s) => s.scene))]; for (const q of seqs) { const Q = p.sequences.find((x) => x.num === q); if (seqs.length > 1 || (Q && Q.name)) out.push(h('h2', null, [q ? 'Séquence ' + q : '', Q && Q.name ? Q.name.trim() : ''].filter(Boolean).join(', '))); out.push(...Sx.filter((s) => s.scene === q).map((s) => line({ t: `${s.scene ? s.scene + '.' : ''}${s.number} ${s.value || ''}`.trim(), d: [s.description, [s.movement, s.lens ? s.lens + ' mm' : ''].filter(Boolean).join(', ')].filter(Boolean).join('\n'), say: s.dialogue && s.dialogue.trim().length > 1 ? s.dialogue : '', pic: s.photo ? Bridge.urlFor(s.photo) : '', on: () => done(s), set: (x) => { s.status = x ? 'Tourné' : 'À tourner'; if (x && !s.takes) s.takes = 1; } }))); }
      if (!out.length) out.push(emptyState('Rien à filmer pour l’instant. Ajoute tes plans dans le découpage.', 'Ouvrir le découpage', () => App.go(`#/projet/${p.id}/decoupage`)));
      if (Sx.length) out.push(h('button', { class: 'btn dd-more', html: icon('clap') + 'Prises et rushs', onclick: () => Versioning.shoot(p, '') })); return out;
    }
    function bag() {
      const B = bagOf(p, D), G = new Map(); for (const x of B) { const k = x.c || 'Autre'; if (!G.has(k)) G.set(k, []); G.get(k).push(x); }
      const add = h('input', { class: 'input', placeholder: 'Ajouter : eau, gaffer, cartes SD…', 'aria-label': 'Ajouter au sac', enterkeyhint: 'done' }), put = () => { const t = add.value.trim(); if (!t) return; (D.bagAdd = D.bagAdd || []).push({ id: uid('b'), t }); ch(); draw(); const i = box.querySelector('.dd-add input'); if (i) i.focus(); }; add.addEventListener('keydown', (e) => { if (e.key === 'Enter') put(); });
      const off = Object.keys(D.bagOff || {}).length, any = Object.keys(D.bagOk || {}).length;
      return [h('div', { class: 'dd-add' }, add, h('button', { class: 'btn', onclick: put }, 'Ajouter')), ...[...G].flatMap(([k, l]) => [h('h2', null, k), ...l.map((x) => line({ t: x.n > 1 ? `${x.t} × ${x.n}` : x.t, on: () => !!(D.bagOk || {})[x.k], set: (v) => { D.bagOk = D.bagOk || {}; if (v) D.bagOk[x.k] = 1; else delete D.bagOk[x.k]; }, more: h('button', { class: 'dd-rm', title: 'Je ne le prends pas', 'aria-label': 'Ne pas prendre ' + x.t, html: icon('x'), onclick: () => { if (x.mine) D.bagAdd = D.bagAdd.filter((y) => y !== x.mine); else (D.bagOff = D.bagOff || {})[x.k] = 1; if (D.bagOk) delete D.bagOk[x.k]; ch(); draw(); } }) }))]),
        h('div', { class: 'dd-hd' }, any ? h('button', { class: 'btn', html: icon('rotate') + 'Tout décocher', onclick: () => { D.bagOk = {}; ch(); draw(); } }) : null, off ? h('button', { class: 'btn ghost', onclick: () => { D.bagOff = {}; ch(); draw(); } }, `Remettre ${off} objet${off > 1 ? 's' : ''} retiré${off > 1 ? 's' : ''}`) : null)];
    }
    function draw() { tabs(); box.replaceChildren(...(tab === 'film' ? film() : bag()), foot); sum(); }
    draw();
  }
  return { view, pick };
})();
Views.dday = { render: (view, params) => DDay.view(view, params[0]) };

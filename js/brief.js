/* Plateau — la page résumé d'une vidéo : l'essentiel, au propre. Sa forme suit ce que montre la vidéo :
   une inspiration n'a que des images ; un éclairage a son plan au sol ; un tuto a ses étapes. */
'use strict';

const Brief = (() => {
  const words = (t) => new Set(norm(t || '').split(/[^a-z0-9]+/).filter((w) => w.length > 2)).size;
  /* Y a-t-il vraiment quelque chose d'expliqué ? Sinon c'est une inspiration, et on ne raconte rien. */
  function teaches(c, it) {
    if (!Cases.explains(c, it)) return false; const s = it.sum || {}; if (!s.resume || s.empty || s.raw) return false;
    return words((it.segs || []).map((x) => x.x).join(' ') + ' ' + (it.ocr || []).map((x) => x.x).join(' ') + ' ' + String(it.caption || '').replace(/#\S+/g, '')) >= 30;
  }
  const spread = (l, n) => (l.length <= n ? l : Array.from({ length: n }, (_, i) => l[Math.round(i * (l.length - 1) / (n - 1))]));
  const shots = (it, n) => spread((it.shots || []).filter((s) => s.thumb && !s.off), n).map((s) => ({ t: s.t + (s.end - s.t) / 2, u: s.thumb }));
  const planOk = (it) => !!(it.setup && it.setup.plans && it.setup.plans[0] && (it.setup.from !== 'image' || it.setup.mine));
  /* Le résumé écrit s'il existe, sinon celui qu'on peut faire honnêtement avec ce que Plateau a trouvé */
  function of(c, it) {
    if (!Cases.isVideo(it) || !it.path) return null;
    const pulled = c.inspirations.filter((x) => x.src === it.id && x.thumb), mine = it.brief;
    if (!mine && !(it.shots || []).length && !it.sum) return null;
    if (mine) return { ...mine, plan: mine.plan !== false && planOk(it), pics: (mine.pics || []).length || mine.noPics ? (mine.pics || []).map((p) => { const x = p.ref && c.inspirations.find((y) => y.id === p.ref); return x ? { it: x, u: x.thumb || p.u, x: p.x } : p; }) : pulled.map((x) => ({ it: x, u: x.thumb })) };
    if (!teaches(c, it) && !(it.setup && it.setup.from === 'écrit') && !it.move) return { look: true, tag: 'Inspiration', lead: '', points: [], pics: pulled.length ? pulled.map((x) => ({ it: x, u: x.thumb })) : shots(it, 10), plan: false, gear: [] };
    const s = it.sum || {}, steps = (it.moments || []).filter((m) => m.title && m.thumb).slice(0, 8);
    const cours = (it.dur || 0) > 45 ? (s.cours || []).map((x) => { const m = /^([^:]{2,60}) : (.+)$/.exec(x); return m ? { h: m[1], x: m[2] } : { h: x, x: '' }; }) : [];
    return { look: false, cours, coursTitle: cours.length ? 'En détail' : '', tag: Cases.label(c, it), lead: s.empty ? '' : s.resume || '', points: (s.retenir || []).slice(0, 4), pics: steps.length ? steps.map((m) => ({ t: m.t, u: m.thumb, x: m.title })) : shots(it, 5), plan: planOk(it), gear: it.gear || [], sch: it.diag || [] };
  }
  /* Images de la vidéo, recadrées sur la partie utile */
  async function shoot(it, pics, W) {
    const L = pics.filter((p) => p.t != null), w = Math.min(1080, Math.round(W / Math.min(1, ...L.map((p) => (p.r ? p.r[2] : 1))))); if (!L.length) return new Map();
    let src = it.path; if (!(await Bridge.call('fileExists', { path: src }).catch(() => true))) src = (await Bridge.call('local', { path: src })).path; // disque débranché : la copie de lecture
    const r = await Bridge.call('videoFrames', { path: src, at: [...new Set(L.map((p) => +p.t.toFixed(2)))].sort((a, b) => a - b), w }), out = new Map();
    for (const p of L) {
      const f = r.frames.reduce((m, x) => (!m || Math.abs(x.t - p.t) < Math.abs(m.t - p.t) ? x : m), null); if (!f || Math.abs(f.t - p.t) > 0.3) continue;
      const im = await loadImg(f.u); if (!im) continue; const R = p.r || [0, 0, 1, 1], sw = im.naturalWidth * R[2], sh = im.naturalHeight * R[3], k = Math.min(1, W / sw), cv = h('canvas'); cv.width = Math.round(sw * k); cv.height = Math.round(sh * k);
      cv.getContext('2d').drawImage(im, im.naturalWidth * R[0], im.naturalHeight * R[1], sw, sh, 0, 0, cv.width, cv.height); out.set(p, cv.toDataURL('image/jpeg', 0.82));
    }
    return out;
  }
  /* Résumé déposé dans Analyses : ses images sont gardées en petit, pour le téléphone */
  async function store(it, d) {
    const b = clone(d), old = it.brief || {}, near = (l, p) => (l || []).find((x) => x.u && x.t != null && p.t != null && Math.abs(x.t - p.t) < 0.05); b.pics = b.pics || [];
    for (const [l, m] of [[b.pics, old.pics], [b.cours, old.cours], [b.sch, old.sch]]) for (const p of l || []) { const x = near(m, p); if (x) { p.u = x.u; if (p.pic && x.pic && x.pic.u) p.pic.u = x.pic.u; } } // disque débranché : les images déjà faites restent
    const need = (l) => l.filter((p) => !p.u), got = await shoot(it, need(b.pics), 420).catch(() => new Map());
    const st = b.cours || [], g2 = need(st).length ? await shoot(it, need(st), 420).catch(() => new Map()) : new Map(); st.forEach((p) => { if (g2.has(p)) p.u = g2.get(p); });
    for (const s of b.sch || []) { const g = await shoot(it, need([s, ...(s.pic ? [s.pic] : [])]), 700).catch(() => new Map()); s.u = s.u || g.get(s) || ''; if (s.pic) s.pic.u = s.pic.u || g.get(s.pic) || ''; } if (b.sch) b.sch = b.sch.filter((s) => s.u);
    b.pics.forEach((p) => { p.u = p.u || got.get(p); }); b.pics = b.pics.filter((p) => p.u); it.brief = b;
  }

  /* « Mot clé : explication » : le mot clé ressort, comme sur une fiche de cours */
  const key = (x) => { const m = /^([^:.]{2,44}) : (.+)$/s.exec(x); return m ? [h('b', null, m[1]), h('span', null, m[2])] : [h('span', null, x)]; };

  /* ---------- Écran ---------- */
  function draw(c, it, B, P, stage) {
    const V = planOk(it) ? Setup.view(it) : null, plan = B.plan && V, cam = V ? V.cam : [], hasTxt = B.lead || B.points.length;
    const out = h('div', { class: 'bf' + (B.look ? ' look' : '') + (plan ? ' withplan' : '') }), o = originTag(it, true);
    const pts = B.points.length ? h('div', { class: 'bf-pts' }, h('h2', null, B.look ? 'À reprendre' : 'À retenir'), h('ul', null, ...B.points.map((x) => h('li', null, ...key(x))))) : null;
    const head = h('header', { class: 'bf-head' }, h('span', { class: 'bf-tag' }, B.tag || (B.look ? 'Inspiration' : Cases.label(c, it))), h('h1', null, it.title || (o ? 'Vidéo de @' + String(it.author || '').replace(/^@/, '') : Cases.name(it))),
      B.lead ? h('p', { class: 'bf-lead' }, B.lead) : null, cam.length ? h('dl', { class: 'bf-cam' }, ...cam.map(([v, l]) => h('div', null, h('dd', null, v), h('dt', null, l)))) : null);
    const pal = B.look && !plan && (it.colors || []).length ? h('div', { class: 'bf-pal', 'aria-label': 'Couleurs' }, ...it.colors.map((k) => h('button', { style: { background: k }, title: 'Copier ' + k, 'aria-label': 'Copier la couleur ' + k, onclick: async () => { try { await navigator.clipboard.writeText(k); toast('Couleur copiée', k); } catch { toast(k); } } }))) : null;
    const right = h('div', { class: 'bf-main' }, head);
    if (plan) right.append(h('section', { class: 'bf-plan' }, h('button', { class: 'pl', title: 'Modifier le plan', 'aria-label': 'Modifier le plan au sol', html: plan.svg(), onclick: () => Setup.edit(it) }), plan.note ? h('p', { class: 'bf-note' }, plan.note) : null));
    else right.append(...[pts, pal].filter(Boolean));
    const left = h('div', { class: 'bf-left' }, stage, o); out.append(left, right);
    if (plan) {
      const lights = plan.lights.length ? h('div', { class: 'bf-lights' }, h('h2', null, ((n) => (n > 1 ? `Les ${n} lumières` : 'Une seule lumière'))(plan.lights.filter((x) => !['flag', 'reflector'].includes(x.type)).length)), h('ul', null, ...plan.lights.map((x) => h('li', { style: { '--lc': x.color || '#e8e8e8' } }, h('i'), h('div', null, h('b', null, x.label || x.role), h('span', null, [x.name, x.mod].filter(Boolean).join(', '))), x.power ? h('em', null, x.power) : null)))) : null;
      out.append(h('div', { class: 'bf-row' }, lights, pts)); if (pal) out.append(pal);
    }
    // la vidéo montre ses propres schémas : on les garde tels quels, chacun avec sa photo
    if ((B.sch || []).length) {
      const big = (s) => modal({ title: s.h || 'Schéma', wide: true, body: h('img', { class: 'bf-big', src: s.u, alt: s.h || 'Schéma' }) });
      out.append(h('section', { class: 'bf-sec' }, h('h2', null, B.sch.length > 1 ? 'Les schémas de la vidéo' : 'Le schéma de la vidéo'), h('div', { class: 'bf-sch' }, ...B.sch.map((s) => h('article', { class: s.pic && s.pic.u ? '' : 'solo' }, s.h || s.x ? h('header', null, s.h ? h('h3', null, s.h) : null, s.x ? h('p', null, s.x) : null) : null, h('button', { class: 'bf-sc', title: 'Agrandir le schéma', 'aria-label': 'Agrandir le schéma' + (s.h ? ' : ' + s.h : ''), onclick: () => big(s) }, h('img', { src: s.u, alt: 'Schéma' + (s.h ? ' : ' + s.h : ''), loading: 'lazy' })), s.pic && s.pic.u ? h('button', { class: 'bf-ph', title: 'Revoir ce moment', 'aria-label': 'Revoir ce moment' + (s.h ? ' : ' + s.h : ''), onclick: () => { P.seek(s.pic.t); stage.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, h('img', { src: s.pic.u, alt: 'Résultat' + (s.h ? ' : ' + s.h : ''), loading: 'lazy' })) : null)))));
    }
    // vidéo plus longue : le cours, étape par étape
    if ((B.cours || []).length) {
      const ims = new Map(), pic = B.cours.some((p) => p.u), ol = h('ol', { class: 'bf-cours' + (pic ? '' : ' txt') }, ...B.cours.map((p) => { const im = p.u ? h('img', { src: p.u, alt: '', loading: 'lazy' }) : null; if (im) ims.set(p, im); return h('li', null, im ? h('button', { title: 'Revoir ce moment', 'aria-label': 'Revoir : ' + p.h, onclick: () => { P.seek(p.t); stage.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, im, h('span', { class: 'num' }, clipTC(p.t).slice(0, -3))) : null, h('div', null, h('h3', null, p.h), p.x ? h('p', null, p.x) : null, p.set ? h('p', { class: 'set' }, p.set) : null)); }));
      out.append(h('section', { class: 'bf-sec' }, h('h2', null, B.coursTitle || 'Le cours, étape par étape'), ol));
      if (Bridge.native && it.path) shoot(it, B.cours.filter((p) => p.t != null), 700).then((m) => m.forEach((u, p) => { const im = ims.get(p); if (im && im.isConnected) im.src = u; })).catch(() => {});
    }
    if (B.pics.length) {
      const n = B.pics.length, cap = B.pics.some((p) => p.x), cols = n <= 5 ? Math.max(n, B.look ? 3 : 4) : Math.ceil(n / Math.ceil(n / (cap ? 5 : 6))), g = h('div', { class: 'bf-pics' + (cap ? ' cap' : ''), style: { '--n': String(cols) } });
      const imgs = new Map(); for (const p of B.pics) { const im = h('img', { src: p.u, alt: p.x || '', loading: 'lazy' }); imgs.set(p, im); if (p.it) sharpen(im, p.it); g.append(h('figure', null, p.it ? h('a', { href: Cases.href(c, p.it), 'aria-label': 'Ouvrir la photo' }, im) : h('button', { title: 'Revoir ce moment', 'aria-label': 'Revoir ce moment' + (p.x ? ' : ' + p.x : ''), onclick: () => { P.seek(p.t); stage.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, im), p.x ? h('figcaption', null, p.x) : null)); }
      Promise.all(B.pics.map((p) => loadImg(p.u))).then((L) => { const A = L.filter(Boolean).map((x) => x.naturalWidth / x.naturalHeight); if (Math.max(...A) / Math.min(...A) > 1.45) g.classList.add('mix'); });
      out.append(h('section', { class: 'bf-sec' }, h('h2', null, B.picsTitle || (B.look ? 'Les images' : cap ? 'En images' : 'Extraits')), g));
      if (Bridge.native && it.path) shoot(it, B.pics.filter((p) => !p.it), 860).then((m) => m.forEach((u, p) => { const im = imgs.get(p); if (im && im.isConnected) im.src = u; })).catch(() => {});
    }
    if ((B.gear || []).length) out.append(h('p', { class: 'bf-gear' }, h('b', null, 'Matériel cité'), ...B.gear.map((x) => h('span', null, x))));
    if (it.note) out.append(h('section', { class: 'bf-sec' }, h('h2', null, 'Mes notes'), h('p', { class: 'bf-mine' }, it.note)));
    return out;
  }
  /* ---------- La fiche technique (Connaissances) : des blocs qu'on déplace, qu'on agrandit, qu'on cache ou qu'on réécrit ----------
     B.lay = l'ordre choisi : [{ k: bloc, w: largeur sur 6, t: titre changé, off: caché, x: texte (bloc libre) }]. Sans B.lay, la mise en page se fait seule. */
  const HEAD = { plan: 'Schéma', spec: 'Réglages', sch: 'Les schémas', why: 'Pourquoi ça marche', points: 'À retenir', avoid: 'À éviter', cours: 'Étapes', pics: 'En images', note: 'Mes notes', vid: 'La vidéo d’origine' };
  const free = (k) => /^t-/.test(k), WIDE = [[2, 'Petit'], [3, 'Moitié'], [4, 'Grand'], [6, 'Toute la largeur']];
  const famOf = (c, it) => Tech.get(c.fam) || Tech.get(Tech.KINDS[Cases.type(c, it)]) || { title: c.title, icon: 'bulb', color: c.color };
  const lampCount = (l) => { const n = l.filter((x) => !['flag', 'reflector'].includes(x.type)).length; return n > 1 ? n + ' lumières' : 'Une lumière'; };
  const moves = (c, it) => Cases.isVideo(it) && Cases.type(c, it) === 'move' && !!it.move;
  /* Le grand schéma : le mouvement, le plan au sol, ou le seul schéma montré par la vidéo */
  const heroOf = (c, it, B) => (moves(c, it) ? 'move' : B.plan && planOk(it) ? 'plan' : (B.sch || []).length === 1 ? 'sch' : '');
  function has(c, it, B) {
    const V = planOk(it) ? Setup.view(it) : null, H = heroOf(c, it, B);
    return { plan: !!H, spec: !!((V && (V.cam.length || (V.lights.length && !moves(c, it)))) || (B.specs || []).length || (B.gear || []).length), sch: (B.sch || []).length > (H === 'sch' ? 1 : 0), why: !!(B.why || []).length, points: !!(B.points || []).length, avoid: !!(B.avoid || []).length, cours: !!(B.cours || []).length, pics: !!(B.pics || []).length, note: !!it.note, vid: true };
  }
  /* L'ordre et la largeur de chaque bloc : ce qui a été choisi, complété par la mise en page de départ */
  function layout(B, H) {
    const txt = ['why', 'points', 'avoid'].filter((k) => H[k]).length, auto = (k) => (k === 'plan' ? (H.spec ? 4 : 6) : k === 'spec' ? (H.plan ? 2 : 6) : ['why', 'points', 'avoid'].includes(k) ? [6, 6, 3, 2][txt] : 6);
    const def = B.look && !H.plan ? ['pics', 'spec', 'why', 'points', 'avoid', 'sch', 'cours', 'note', 'vid'] : H.plan ? ['plan', 'spec', 'sch', 'why', 'points', 'avoid', 'cours', 'pics', 'note', 'vid'] : ['sch', 'spec', 'why', 'points', 'avoid', 'cours', 'pics', 'note', 'vid']; if (!def.includes('plan')) def.push('plan');
    const L = (B.lay || []).filter((x) => HEAD[x.k] || free(x.k)).map((x) => ({ ...x }));
    def.forEach((k, i) => { if (L.some((x) => x.k === k)) return; const p = L.findIndex((x) => x.k === def[i - 1]); L.splice(p < 0 ? (i ? L.length : 0) : p + 1, 0, { k }); });
    return L.map((x) => ({ ...x, own: !!x.w, w: x.w || (free(x.k) ? 3 : auto(x.k)) }));
  }
  const titleOf = (x, B, H) => x.t || (x.k === 'pics' && B.picsTitle) || (x.k === 'sch' && (B.sch || []).length === 1 ? 'Le schéma' : HEAD[x.k]) || '';
  const bigPic = (u, a) => modal({ title: a || 'Schéma', wide: true, body: h('img', { class: 'bf-big', src: u, alt: a || 'Schéma' }) });
  const techHead = (c, it, f, title, lead, res) => h('header', { class: 'ft-head' + (res ? '' : ' solo') }, h('div', null, h('span', { class: 'ft-fam', html: icon(f.icon) + esc(f.title) }), title, lead), res);
  const originBox = (it, title) => h('div', null, title, originTag(it, true), it.dur ? h('p', { class: 'muted' }, Math.round(it.dur) + ' secondes') : null);
  /* Le mouvement : le geste et le résultat côte à côte */
  function moveHero(c, it) { const el = Kind.moveSec(c, it); el.classList.add('ft-mv'); return el; }

  function tech(c, it, B, P, stage) {
    const V = planOk(it) ? Setup.view(it) : null, f = famOf(c, it), title = it.title || Cases.name(it), H = has(c, it, B), hero = heroOf(c, it, B), box = {};
    const see = (t) => { const v = out.querySelector('.ft-vid'); if (!v) return; v.scrollIntoView({ block: 'center', behavior: 'smooth' }); P.seek(t || 0); }, out = h('article', { class: 'ft', style: { '--cc': colorVar(f.color) } });
    const res = hero === 'move' || !Cover.pic(it) || (B.look && B.pics.length) ? null : h('button', { class: 'ft-res' + (Cover.ar(it) > 1.1 ? ' wide' : ''), title: 'Voir la vidéo', 'aria-label': 'Voir la vidéo', onclick: () => see(0) }, h('img', { src: Cover.pic(it), alt: 'Résultat' }), h('span', { html: icon('play') + 'Vidéo' }));
    out.append(techHead(c, it, f, h('h1', null, title), B.lead ? h('p', null, B.lead) : null, res));
    const fresh = new Map(), im = (p, alt) => { const i = h('img', { src: p.u, alt: alt || '', loading: 'lazy' }); fresh.set(p, i); return i; }, again = (p, a, ...k) => h('button', { title: p.t == null ? 'Agrandir' : 'Revoir ce moment', 'aria-label': (p.t == null ? 'Agrandir ' : 'Revoir : ') + (a || 'l’image'), onclick: () => (p.t == null ? bigPic(p.u, a) : see(p.t)) }, ...k);
    const make = {
      plan: () => { if (hero === 'move') { const m = moveHero(c, it); out._off = m._off; return m; }
        if (hero === 'plan') return h('div', { class: 'ft-plan' }, h('button', { title: 'Modifier le plan', 'aria-label': 'Modifier le plan au sol', html: V.svg(), onclick: () => Setup.edit(it) }), V.note ? h('p', null, V.note) : null);
        const s = B.sch[0]; return h('div', { class: 'ft-plan pic' }, h('button', { title: 'Agrandir le schéma', 'aria-label': 'Agrandir le schéma', onclick: () => bigPic(s.u, s.h || title) }, h('img', { src: s.u, alt: 'Schéma montré dans la vidéo' })), s.x ? h('p', null, s.x) : null); },
      spec: (x) => { const lamps = V && hero !== 'move' ? V.lights : []; return h('div', { class: 'ft-spec' }, x.t ? h('h2', null, x.t) : null,
        V && V.cam.length ? h('dl', { class: 'ft-cam' }, ...V.cam.map(([v, l]) => h('div', null, h('dt', null, l), h('dd', null, v)))) : null,
        lamps.length ? h('div', { class: 'ft-l' }, h('h2', null, lampCount(lamps)), h('ul', null, ...lamps.map((x) => h('li', { style: { '--lc': x.color || '#e8e8e8' } }, h('b', null, x.label || x.role), h('span', null, [x.name, x.mod].filter(Boolean).join(', ')), x.power ? h('em', null, x.power) : null)))) : null,
        (B.specs || []).length || (B.gear || []).length ? h('dl', { class: 'ft-r' }, ...[...(B.specs || []), ...((B.gear || []).length ? [['Matériel cité', B.gear.join(', ')]] : [])].map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))) : null); },
      sch: () => h('div', { class: 'ft-sch' }, ...B.sch.map((s) => h('figure', null, h('div', { class: s.pic && s.pic.u ? '' : 'solo' }, h('button', { title: 'Agrandir le schéma', 'aria-label': 'Agrandir : ' + (s.h || 'schéma'), onclick: () => bigPic(s.u, s.h) }, h('img', { src: s.u, alt: 'Schéma : ' + (s.h || ''), loading: 'lazy' })), s.pic && s.pic.u ? again(s.pic, s.h, h('img', { src: s.pic.u, alt: 'Résultat : ' + (s.h || ''), loading: 'lazy' })) : null), h('figcaption', null, s.h ? h('b', null, s.h) : null, s.x ? h('span', null, s.x) : null)))),
      cours: () => h('ol', { class: 'ft-st' + (B.cours.some((p) => p.u) ? '' : ' txt') }, ...B.cours.map((p) => h('li', null, p.u ? again(p, p.h, im(p)) : null, h('div', null, h('h3', null, p.h), p.x ? h('p', null, p.x) : null, p.set ? h('p', { class: 'set' }, p.set) : null)))),
      pics: () => h('div', { class: 'ft-pics' }, ...B.pics.map((p) => { const i = im(p, p.x); if (p.it) sharpen(i, p.it); return h('figure', null, p.it ? h('a', { href: Cases.href(c, p.it), 'aria-label': 'Ouvrir la photo' }, i) : again(p, p.x, i), p.x ? h('figcaption', null, p.x) : null); })),
      note: () => h('p', { class: 'bf-mine' }, it.note)
    };
    for (const k of ['why', 'points', 'avoid']) make[k] = () => h('ul', { class: 'ft-ul' }, ...B[k].map((x) => h('li', null, ...key(x))));
    const g = h('div', { class: 'ft-grid' });
    for (const x of layout(B, H)) {
      if (x.off || (!free(x.k) && !H[x.k])) continue; const t = titleOf(x, B, H), sec = h('section', { class: 'ft-b ' + (free(x.k) ? 'txt' : x.k), style: { '--w': String(x.w) } });
      if (x.k === 'vid') { sec.classList.add('ft-vid'); if ((it.ar || 0.56) > 1.1) sec.classList.add('wide'); sec.append(stage, originBox(it, h('h2', null, t))); }
      else sec.append(...[['plan', 'spec'].includes(x.k) && !(x.k === 'plan' && x.t) ? null : t ? h('h2', null, t) : null, free(x.k) ? h('p', { class: 'bf-mine' }, x.x || '') : make[x.k](x)].filter(Boolean));
      g.append(sec);
    }
    out.append(g);
    if (Bridge.native && it.path) { const L = [...fresh.keys()].filter((p) => p.t != null && !p.it); if (L.length) shoot(it, L, 760).then((m) => m.forEach((u, p) => { const i = fresh.get(p); if (i && i.isConnected) i.src = u; })).catch(() => {}); }
    return out;
  }

  /* ---------- Écrire dans la page : champs partagés par les deux éditeurs ---------- */
  const T = (tag, o, k, ph, cls, enter) => { const el = h(tag, { class: 'ed-t ' + (cls || ''), contenteditable: 'plaintext-only', role: 'textbox', 'aria-label': ph, 'data-ph': ph, spellcheck: 'true' }, String(o[k] || '')); el.addEventListener('input', () => { o[k] = el.innerText.replace(/\n+$/, ''); if (!o[k]) el.textContent = ''; }); if (enter !== 'multi') el.addEventListener('keydown', (e) => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); enter ? enter() : el.blur(); }); return el; };
  const del = (l, x, redraw, what) => h('button', { class: 'ed-x', title: 'Enlever ' + what, 'aria-label': 'Enlever ' + what, html: icon('x'), onclick: () => { l.splice(l.indexOf(x), 1); redraw(); } });
  const plus = (label, run) => h('button', { class: 'btn sm ed-add', html: icon('plus') + label, onclick: run });
  const zone = (fn) => { const box = h('div'), re = (last) => { box.replaceChildren(...[].concat(fn(re)).filter(Boolean)); if (last) { const l = box.querySelectorAll('.ed-t'), e = l[l.length - (last === 2 ? 3 : 1)]; if (e) e.focus(); } }; re(); return box; };
  // une ligne par point ; Entrée en ouvre une nouvelle
  const lines = (B, K, ph) => { const pts = (B[K] || []).map((x) => ({ x })), keep = () => { B[K] = pts.map((p) => p.x); }; return zone((re) => { keep(); const add = () => { pts.push({ x: '' }); re(1); }; return [h('ul', { class: 'ed-ul' }, ...pts.map((p) => { const t = T('span', p, 'x', ph, '', add); t.addEventListener('input', keep); return h('li', null, t, del(pts, p, re, 'ce point')); })), plus('Un point', add)]; }); };
  const lampRows = (V, D) => h('div', { class: 'bf-lights' }, h('ul', null, ...D.lights.map((x) => h('li', { oninput: () => { x.d = 1; } }, h('i', { style: { '--lc': (V.lights.find((o) => o.id === x.id) || {}).color || '#e8e8e8' } }), h('div', null, T('b', x, 'label', 'Rôle'), T('span', x, 'name', 'Projecteur'), T('span', x, 'mod', 'Accessoire')), T('em', x, 'power', '%')))));
  const camRows = (D) => (D.cam ? h('div', { class: 'ed-cam' }, ...Setup.CAM.map(([k, l]) => { const i = h('input', { class: 'input', value: D.cam[k] || '', placeholder: '–' }); i.addEventListener('input', () => { D.cam[k] = i.value; }); return h('label', null, h('span', null, l), i); })) : null);
  /* Une photo à soi dans la fiche, gardée en petit pour qu'elle voyage aussi sur le téléphone */
  async function ownPic() {
    const path = await importOneImage(); if (!path) return null; const im = await loadImg(Bridge.native ? await Bridge.call('imageDataURL', { path }) : Bridge.urlFor(path) || path); if (!im) { toast('Image illisible', '', 'err'); return null; }
    const k = Math.min(1, 760 / im.naturalWidth), cv = h('canvas'); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); return { u: cv.toDataURL('image/jpeg', 0.84), x: '' };
  }

  /* ---------- Modifier la fiche technique : la même page, bloc par bloc ---------- */
  function techEdit(c, it, P, stage) {
    const D = CaseState.draft, B = D.B, V = planOk(it) ? Setup.view(it) : null, f = famOf(c, it); B.sch = B.sch || []; B.cours = B.cours || []; B.pics = B.pics || [];
    D.lights = V ? V.lights.map((x) => D.lights.find((l) => l.d && l.id === x.id) || { id: x.id, label: x.label || x.role || '', name: x.name || '', mod: x.mod || '', power: x.power || '' }) : [];
    const cur = () => ({ ...B, plan: D.plan }), H = has(c, { ...it, note: D.note }, cur()), hero = heroOf(c, it, cur()), now = () => (P.v ? +P.v.currentTime.toFixed(2) : 0);
    if (!D.lay) D.lay = layout(cur(), H).map((x) => ({ ...x, t: titleOf(x, B, H) }));
    const out = h('article', { class: 'ft ft-ed', style: { '--cc': colorVar(f.color) } }), g = h('div', { class: 'ft-grid' });
    out.append(techHead(c, it, f, T('h1', D, 'title', 'Nom de la technique'), T('p', B, 'lead', 'L’essentiel en une phrase', '', 'multi'), null), h('p', { class: 'ft-tip' }, 'Glisse un bloc par sa poignée pour le déplacer. Clique dans un texte pour le changer.'));
    const film = (B2, redo) => plus('L’image affichée dans la vidéo', async (e) => { const b = e.currentTarget; if (!P.v) { toast('Vidéo pas encore prête'); return; } b.disabled = true; const p = { t: now(), x: '' }; try { p.u = (await shoot(it, [p], 420)).get(p); } catch { /* disque */ } b.disabled = false; if (!p.u) { toast('Image introuvable', 'Branche ton disque.', 'err'); return; } B2.push(p); redo(); });
    const R = (B.specs || []).map(([k, v]) => ({ k, v })), put = () => { B.specs = R.map((r) => [r.k, r.v]); }, gear = { x: (B.gear || []).join(', ') };
    const make = {
      plan: () => (hero === 'move' ? (() => { const m = moveHero(c, it); out._off = m._off; return m; })() : hero === 'sch' ? h('div', { class: 'ft-plan pic' }, h('img', { src: B.sch[0].u, alt: '' }), T('p', B.sch[0], 'x', 'Explication du schéma', '', 'multi')) : V ? h('div', { class: 'ft-plan' }, h('button', { class: 'pl', title: 'Modifier le plan', 'aria-label': 'Modifier le plan au sol', html: V.svg() + `<span class="ed-tag">${icon('edit')}Modifier le plan</span>`, onclick: () => Setup.edit(it) })) : null),
      spec: () => h('div', { class: 'ft-spec' }, camRows(D), V && D.lights.length && hero !== 'move' ? lampRows(V, D) : null, zone((re) => { put(); return [h('div', { class: 'ed-specs', oninput: put }, ...R.map((r) => h('div', null, T('b', r, 'k', 'Fond, distance…'), T('span', r, 'v', '3 mètres'), del(R, r, re, 'ce repère')))), plus('Un repère', () => { R.push({ k: '', v: '' }); re(2); const e = g.querySelectorAll('.ed-specs b.ed-t'); if (e.length) e[e.length - 1].focus(); })]; }), (() => { const t = T('p', gear, 'x', 'Matériel cité, séparé par des virgules'); t.addEventListener('input', () => { B.gear = gear.x.split(','); }); return t; })()),
      sch: () => zone((re) => h('div', { class: 'ft-sch' }, ...B.sch.map((s) => h('figure', null, h('div', { class: s.pic && s.pic.u ? '' : 'solo' }, h('img', { src: s.u, alt: '' }), s.pic && s.pic.u ? h('img', { src: s.pic.u, alt: '' }) : null), h('figcaption', null, T('b', s, 'h', 'Titre du schéma'), T('span', s, 'x', 'Explication courte', '', 'multi'), del(B.sch, s, re, 'ce schéma')))))),
      why: () => lines(B, 'why', 'Une raison'), points: () => lines(B, 'points', 'Un point à retenir'), avoid: () => lines(B, 'avoid', 'Une erreur à éviter'),
      cours: () => zone((re) => [h('ol', { class: 'ft-st' + (B.cours.some((p) => p.u) ? '' : ' txt') }, ...B.cours.map((p, i) => h('li', null, p.u ? h('img', { src: p.u, alt: '' }) : null, h('div', null, T('h3', p, 'h', 'Titre de l’étape'), T('p', p, 'x', 'Ce qu’il faut faire', '', 'multi'), T('p', p, 'set', 'Réglages', 'set'), h('div', { class: 'ed-ord' }, h('button', { class: 'ed-x', title: 'Avancer l’étape', 'aria-label': 'Avancer l’étape', disabled: !i, html: icon('left'), onclick: () => { B.cours.splice(i, 1); B.cours.splice(i - 1, 0, p); re(); } }), h('button', { class: 'ed-x', title: 'Reculer l’étape', 'aria-label': 'Reculer l’étape', disabled: i === B.cours.length - 1, html: icon('right'), onclick: () => { B.cours.splice(i, 1); B.cours.splice(i + 1, 0, p); re(); } }), del(B.cours, p, re, 'cette étape')))))),
        plus('Une étape', async () => { const p = { h: '', x: '', set: '' }; if (B.cours.some((q) => q.u) && P.v) { p.t = now(); p.u = (await shoot(it, [p], 420).catch(() => new Map())).get(p) || ''; } B.cours.push(p); re(2); })]),
      pics: () => zone((re) => [h('div', { class: 'ft-pics' }, ...B.pics.map((p, i) => h('figure', null, h('div', { class: 'ed-im' }, h('img', { src: p.u, alt: '' }), h('div', { class: 'ed-ord' }, h('button', { class: 'ed-x', title: 'Avancer l’image', 'aria-label': 'Avancer l’image', disabled: !i, html: icon('left'), onclick: () => { B.pics.splice(i, 1); B.pics.splice(i - 1, 0, p); re(); } }), h('button', { class: 'ed-x', title: 'Reculer l’image', 'aria-label': 'Reculer l’image', disabled: i === B.pics.length - 1, html: icon('right'), onclick: () => { B.pics.splice(i, 1); B.pics.splice(i + 1, 0, p); re(); } }), del(B.pics, p, re, 'cette image'))), T('figcaption', p, 'x', 'Légende')))),
        h('div', { class: 'ed-adds' }, film(B.pics, re), plus('Une photo à moi', async () => { const p = await ownPic(); if (p) { B.pics.push(p); re(); } }))]),
      note: () => T('p', D, 'note', 'Ce que tu veux ajouter pour toi', 'bf-mine', 'multi'), vid: () => null
    };
    /* Un bloc : sa barre (poignée, ordre, largeur, cacher), puis son contenu modifiable */
    function block(x) {
      const own = free(x.k), name = own ? 'Texte libre' : HEAD[x.k], el = h('section', { class: 'ft-b ' + (own ? 'txt' : x.k), 'data-k': x.k });
      const paint = () => { el.style.setProperty('--w', String(x.w)); el.classList.toggle('off', !!x.off); eye.innerHTML = icon('eye') + (x.off ? 'Remettre' : 'Cacher'); eye.setAttribute('aria-pressed', String(!!x.off)); eye.title = x.off ? 'Remettre' : 'Cacher'; };
      const eye = h('button', { class: 'hd', onclick: () => { x.off = !x.off; paint(); } }), step = (d) => () => { const L = [...g.children], i = L.indexOf(el), to = L[i + d]; if (!to) return; d < 0 ? to.before(el) : to.after(el); order(); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
      const grip = h('button', { class: 'gr', title: 'Glisser pour déplacer', 'aria-label': 'Déplacer « ' + name + ' » (flèches du clavier)', html: icon('grip') + esc(name), onkeydown: (e) => { const d = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); step(d)(); grip.focus(); } } });
      grip.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); el.classList.add('drag'); out.classList.add('moving');
        const view = $('#view'); let y = e.clientY, raf = 0; const roll = () => { const k = y < 110 ? -12 : y > innerHeight - 110 ? 12 : 0; if (k) view.scrollTop += k; raf = requestAnimationFrame(roll); }; roll();
        const mv = (ev) => { y = ev.clientY; const o = document.elementsFromPoint(ev.clientX, ev.clientY).map((n) => n.closest && n.closest('.ft-ed .ft-b')).find((n) => n && n !== el); if (!o) return; const r = o.getBoundingClientRect(), side = r.width < g.clientWidth * 0.8, after = side ? ev.clientX > r.left + r.width / 2 : ev.clientY > r.top + r.height / 2; if (after ? o.nextElementSibling !== el : o.previousElementSibling !== el) { after ? o.after(el) : o.before(el); order(); } };
        const up = () => { cancelAnimationFrame(raf); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); el.classList.remove('drag'); out.classList.remove('moving'); order(); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); /* sur la fenêtre : déplacer le bloc ferait perdre la souris à la poignée */ });
      const bar = h('div', { class: 'ft-bar' }, grip, h('button', { title: 'Avant', 'aria-label': 'Placer avant', html: icon('up'), onclick: step(-1) }), h('button', { title: 'Après', 'aria-label': 'Placer après', html: icon('down'), onclick: step(1) }),
        h('button', { class: 'wd', title: 'Changer la largeur', onclick: (e) => popMenu(e.currentTarget, WIDE.map(([w, l]) => ({ label: l, icon: w === x.w ? 'check' : 'right', run: () => { x.w = w; x.own = true; paint(); } }))) }, 'Largeur'), own ? h('button', { onclick: () => { D.lay.splice(D.lay.indexOf(x), 1); el.remove(); }, html: icon('trash') + 'Supprimer' }) : x.k === 'vid' ? null : eye);
      const body = h('div', { class: 'ft-in' }); if (!['plan', 'spec'].includes(x.k)) body.append(T('h2', x, 't', 'Titre du bloc')); if (x.k === 'vid') body.append(h('div', { class: 'ft-vid' + ((it.ar || 0.56) > 1.1 ? ' wide' : '') }, stage, originBox(it))); else { const k = own ? T('p', x, 'x', 'Écris ce que tu veux', 'bf-mine', 'multi') : make[x.k](); if (!k) return null; body.append(k); }
      el.append(bar, body); paint(); return el;
    }
    const order = () => { const K = [...g.children].map((e) => e.dataset.k); D.lay.sort((a, b) => (K.indexOf(a.k) < 0 ? 999 : K.indexOf(a.k)) - (K.indexOf(b.k) < 0 ? 999 : K.indexOf(b.k))); };
    for (const x of D.lay) { if (x.k === 'plan' && !hero) continue; if (x.k === 'sch' && !H.sch) continue; const el = block(x); if (el) g.append(el); }
    out.append(g, h('div', { class: 'ft-more' }, h('button', { class: 'btn', html: icon('plus') + 'Ajouter un texte', onclick: () => { const x = { k: uid('t-'), t: '', x: '', w: 6, own: true }; D.lay.push(x); const el = block(x); g.append(el); el.querySelector('.ed-t').focus(); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }),
      h('button', { class: 'btn ghost', html: icon('undo') + 'Mise en page de départ', onclick: () => { const txt = D.lay.filter((x) => free(x.k)); D.lay = [...layout({ ...cur(), lay: [] }, H).map((x) => ({ ...x, t: (D.lay.find((y) => y.k === x.k) || {}).t || titleOf(x, B, H) })), ...txt]; App.rerender(); } })));
    return out;
  }
  /* ---------- Modifier la fiche : on écrit directement dessus ---------- */
  function start(c, it) {
    const B = clone({ ...of(c, it), pics: [] }), S = it.setup; B.pics = of(c, it).pics.map((p) => (p.it ? { ref: p.it.id, u: p.u, x: p.x || '' } : { ...p }));
    CaseState.draft = { id: it.id, B, title: it.title || '', note: it.note || '', plan: B.plan, cam: S ? { ...(S.cam || {}) } : null, lights: [] };
    App.rerender();
  }
  function finish(c, it) {
    const D = CaseState.draft, B = D.B, t = (x) => String(x || '').trim(); it.title = t(D.title); it.note = t(D.note);
    B.lead = t(B.lead); B.points = B.points.map(t).filter(Boolean); for (const k of ['why', 'avoid']) if (B[k]) B[k] = B[k].map(t).filter(Boolean); if (B.specs) B.specs = B.specs.map((r) => r.map(t)).filter((r) => r[0] || r[1]); B.cours = (B.cours || []).filter((x) => t(x.h) || t(x.x)); B.gear = (B.gear || []).map(t).filter(Boolean); if (D.lay) { delete B.picsTitle; B.lay = D.lay.map((x) => { const d = titleOf({ k: x.k }, B), n = t(x.t), y = { k: x.k }; if (x.own) y.w = x.w; if (n && n !== d) y.t = n; if (x.off) y.off = 1; if (free(x.k)) y.x = t(x.x); return y; }).filter((y) => !free(y.k) || y.x || y.t); } B.plan = D.plan; B.mine = true; B.noPics = !B.pics.length; it.brief = B;
    if (it.setup) for (const l of D.lights.filter((x) => x.d)) { const o = it.setup.plans[0].items.find((x) => x.id === l.id); if (o && ['label', 'name', 'mod', 'power'].some((k) => (o[k] || (k === 'label' ? o.role : '') || '') !== t(l[k]))) { for (const k of ['label', 'name', 'mod', 'power']) o[k] = t(l[k]); it.setup.mine = true; } }
    if (D.cam && it.setup) for (const [k] of Setup.CAM) { const v = t(D.cam[k]).replace(/^f\//i, ''); if (v) (it.setup.cam = it.setup.cam || {})[k] = v; else if (it.setup.cam) delete it.setup.cam[k]; }
    CaseState.draft = null; if (it.fiche) it.fiche.todo = 1; save(); App.rerender(); if (it.fiche) flush().then((n) => n && toast('Fiche et fichier mis à jour'));
  }
  function editor(c, it, P, stage) {
    if (c.kind !== 'inspi') return techEdit(c, it, P, stage);
    const D = CaseState.draft, B = D.B; B.sch = B.sch || []; B.cours = B.cours || [];
    // les lumières viennent du plan ; seules celles qu'on retouche ici seront réécrites
    D.lights = planOk(it) ? Setup.view(it).lights.map((x) => D.lights.find((l) => l.d && l.id === x.id) || { id: x.id, label: x.label || x.role || '', name: x.name || '', mod: x.mod || '', power: x.power || '' }) : [];
    const now = () => (P.v ? +P.v.currentTime.toFixed(2) : 0);
    const points = lines(B, 'points', 'Un point à retenir');
    const camF = camRows(D);
    const V = planOk(it) ? Setup.view(it) : null;
    const plan = V ? h('section', { class: 'bf-plan' }, h('label', { class: 'ed-on' }, (() => { const i = h('input', { type: 'checkbox' }); i.checked = D.plan; i.addEventListener('change', () => { D.plan = i.checked; pl.hidden = !i.checked; }); return i; })(), 'Montrer le plan au sol')) : null, pl = V ? h('button', { class: 'pl', title: 'Modifier le plan', 'aria-label': 'Modifier le plan au sol', html: V.svg() + `<span class="ed-tag">${icon('edit')}Modifier le plan</span>`, onclick: () => Setup.edit(it) }) : null; if (V) { pl.hidden = !D.plan; plan.append(pl); }
    const out = h('div', { class: 'bf bf-ed' + (B.look ? ' look' : '') + (V && D.plan ? ' withplan' : '') }, h('div', { class: 'bf-left' }, stage),
      h('div', { class: 'bf-main' }, h('header', { class: 'bf-head' }, T('h1', D, 'title', 'Nom de la fiche'), T('p', B, 'lead', 'L’essentiel en une ou deux phrases', 'bf-lead', 'multi'), camF), plan, h('div', { class: 'bf-pts' }, h('h2', null, B.look ? 'À reprendre' : 'À retenir'), points)));
    const sec = (t, ...k) => out.append(h('section', { class: 'bf-sec' }, h('h2', null, t), ...k));
    if (D.lights.length) sec('Les lumières', lampRows(V, D));
    if (B.sch.length) sec('Les schémas de la vidéo', zone((re) => h('div', { class: 'bf-sch' }, ...B.sch.map((s) => h('article', { class: s.pic && s.pic.u ? '' : 'solo' }, h('header', null, T('h3', s, 'h', 'Titre du schéma'), T('p', s, 'x', 'Explication courte', '', 'multi'), del(B.sch, s, re, 'ce schéma')), h('img', { src: s.u, alt: '' }), s.pic && s.pic.u ? h('img', { src: s.pic.u, alt: '' }) : null)))));
    if (!B.look || B.cours.length) sec('Le cours, étape par étape', zone((re) => [B.cours.length ? h('ol', { class: 'bf-cours' + (B.cours.some((p) => p.u) ? '' : ' txt') }, ...B.cours.map((p) => h('li', null, p.u ? h('img', { src: p.u, alt: '' }) : B.cours.some((q) => q.u) ? h('span') : null, h('div', null, T('h3', p, 'h', 'Titre de l’étape'), T('p', p, 'x', 'Ce qu’il faut faire', '', 'multi'), T('p', p, 'set', 'Réglages', 'set'), del(B.cours, p, re, 'cette étape'))))) : null,
      plus('Une étape', async () => { const p = { h: '', x: '', set: '' }; if (B.cours.some((q) => q.u) && P.v) { p.t = now(); p.u = (await shoot(it, [p], 420).catch(() => new Map())).get(p) || ''; } B.cours.push(p); re(2); })]));
    sec('Les images', zone((re) => [h('div', { class: 'bf-pics cap', style: { '--n': '5' } }, ...B.pics.map((p) => h('figure', null, h('img', { src: p.u, alt: '' }), T('figcaption', p, 'x', 'Légende'), del(B.pics, p, re, 'cette image')))),
      plus('L’image affichée dans la vidéo', async (e) => { const b = e.currentTarget; b.disabled = true; const p = { t: now(), x: '' }; try { p.u = (await shoot(it, [p], 420)).get(p); } catch { /* disque */ } b.disabled = false; if (!p.u) { toast('Image introuvable', 'Branche ton disque.', 'err'); return; } B.pics.push(p); re(); })]));
    const gear = { x: (B.gear || []).join(', ') }, gt = T('p', gear, 'x', 'Matériel cité, séparé par des virgules'); gt.addEventListener('input', () => { B.gear = gear.x.split(','); }); sec('Matériel cité', gt);
    sec('Mes notes', T('p', D, 'note', 'Ce que tu veux ajouter pour toi', 'bf-mine', 'multi'));
    return out;
  }

  /* ---------- Fiche validée : un PDF propre dans le dossier Plateau du disque ---------- */
  async function html(c, it) {
    const B = of(c, it), V = planOk(it) ? Setup.view(it) : null, plan = B.plan && V, big = async (l, W) => { const m = Bridge.native ? await shoot(it, l.filter((p) => p.t != null && !p.it), W).catch(() => new Map()) : new Map(); return (p) => m.get(p) || p.u; };
    const pu = await big(B.pics, 800), cu = await big(B.cours || [], 600), su = await big((B.sch || []).flatMap((s) => [s, ...(s.pic ? [s.pic] : [])]), 1000), E = esc, o = Cases.origin(it), cam = V ? V.cam : [], ar = Cover.ar(it), learn = c.kind !== 'inspi', f = learn ? famOf(c, it) : null;
    const pt = (x) => { const m = /^([^:.]{2,44}) : (.+)$/s.exec(x); return m ? `<li><b>${E(m[1])} :</b> ${E(m[2])}</li>` : `<li>${E(x)}</li>`; }, n = B.pics.length, cols = n < 4 ? Math.max(n, 3) : 4;
    // une rangée ne se coupe jamais entre deux pages
    const rows = (l, k, f) => Array.from({ length: Math.ceil(l.length / k) }, (_, i) => `<div class="row">${l.slice(i * k, i * k + k).map((x, j) => f(x, i * k + j)).join('')}</div>`).join('');
    const hero = B.pics.some((p) => p.u === Cover.pic(it)) ? '' : Cover.pic(it), sch = [...(B.sch || [])], solo = !plan && sch.length === 1 ? sch.shift() : null, img = plan ? V.print() : solo ? `<img src="${su(solo)}">` : '';
    const line = (k, v, p) => `<li><b>${E(k)}</b><span>${E(v)}</span>${p ? `<em>${E(p)}</em>` : ''}</li>`, lamps = V && Cases.type(c, it) !== 'move' ? V.lights : [];
    const spec = [cam.length ? `<div class="cam">${cam.map(([v, l]) => `<div><span>${E(l)}</span><b>${E(v)}</b></div>`).join('')}</div>` : '', lamps.length ? `<h2>${lampCount(lamps)}</h2><ul class="li">${lamps.map((x) => line(x.label || x.role || '', [x.name, x.mod].filter(Boolean).join(', '), x.power)).join('')}</ul>` : '', (B.specs || []).length ? `<ul class="li">${B.specs.map(([k, v]) => line(k, v)).join('')}</ul>` : '', (B.gear || []).length ? `<ul class="li">${line('Matériel cité', B.gear.join(', '))}</ul>` : ''].join('');
    // les blocs, dans l'ordre et à la largeur choisis ; une rangée fait 6 de large
    const H = { ...has(c, it, B), plan: !!img, spec: !!spec, sch: !!sch.length }, part = {
      plan: () => `<div class="plan">${img}</div>${solo && solo.x ? `<p class="note">${E(solo.x)}</p>` : plan && V.note ? `<p class="note">${E(V.note)}</p>` : ''}`, spec: () => spec,
      sch: () => sch.map((s) => `<div class="sc">${s.h ? `<h3>${E(s.h)}</h3>` : ''}${s.x ? `<p>${E(s.x)}</p>` : ''}<div${s.pic && s.pic.u ? '' : ' class="o"'}><img src="${su(s)}">${s.pic && s.pic.u ? `<img src="${su(s.pic)}">` : ''}</div></div>`).join(''),
      cours: (w) => `<div class="ste">${rows(B.cours, w > 4 ? 3 : w > 2 ? 2 : 1, (p, i) => `<div class="st">${p.u ? `<img src="${cu(p)}">` : ''}<h3>${i + 1}. ${E(p.h || '')}</h3><p>${E(p.x || '')}</p>${p.set ? `<p class="set">${E(p.set)}</p>` : ''}</div>`)}</div>`,
      pics: (w) => `<div class="im">${rows(B.pics, w > 4 ? cols : w > 2 ? 2 : 1, (p) => `<figure><img src="${pu(p)}">${p.x ? `<figcaption>${E(p.x)}</figcaption>` : ''}</figure>`)}</div>`, note: () => `<p class="pre">${E(it.note)}</p>` };
    for (const k of ['why', 'points', 'avoid']) part[k] = (w) => `<ul class="pt${w > 4 ? ' two' : ''}">${B[k].map(pt).join('')}</ul>`;
    const R = []; for (const x of layout(B, H)) {
      if (x.off || x.k === 'vid' || (!free(x.k) && !H[x.k])) continue; const l = R[R.length - 1], t = !learn && B.look && x.k === 'points' && !x.t ? 'À reprendre' : titleOf(x, B), s = { w: x.w, x: (['plan', 'spec'].includes(x.k) && !x.t) || !t ? '' : `<h2>${E(t)}</h2>` }; s.x += free(x.k) ? `<p class="pre">${E(x.x || '')}</p>` : part[x.k](x.w);
      if (l && l.reduce((n, y) => n + y.w, 0) + x.w <= 6) l.push(s); else R.push([s]);
    }
    const body = R.map((l) => (l.length > 1 || l[0].w < 6 ? `<div class="r" style="grid-template-columns:${l.map((s) => s.w + 'fr').join(' ')}${l.reduce((n, s) => n + s.w, 0) < 6 ? ' ' + (6 - l.reduce((n, s) => n + s.w, 0)) + 'fr' : ''}">${l.map((s) => `<div>${s.x}</div>`).join('')}</div>` : `<div class="s">${l[0].x}</div>`)).join('');    return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${E(Cases.name(it))}</title><style>@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;font:10.5pt/1.42 -apple-system,"Helvetica Neue",Helvetica,sans-serif;color:#111;-webkit-print-color-adjust:exact}
      .top{display:grid;grid-template-columns:${hero ? (ar > 1 ? '1fr 58mm' : '1fr 32mm') : '1fr'};gap:8mm;align-items:start}.top img{width:100%;border-radius:2.5mm;display:block}.k{font-size:10pt;font-weight:700;color:#555}h1{font-size:27pt;line-height:1;letter-spacing:-.04em;font-weight:900;margin:1.5mm 0 3mm}h2{font-size:13pt;letter-spacing:-.02em;font-weight:900;margin:0 0 2.5mm;break-after:avoid}.s{margin-top:8mm}h3{font-size:11pt;margin:0 0 1mm;font-weight:800}p{margin:0}
      .r{display:grid;gap:8mm;margin-top:8mm;align-items:start;break-inside:avoid}.r>div{min-width:0}.pre{white-space:pre-wrap}.pt.two{columns:2;column-gap:10mm}.plan{border:.4mm solid #ddd;border-radius:3mm;overflow:hidden}.plan svg,.plan img{display:block;width:100%;max-height:105mm;object-fit:contain}.note{font-size:8.5pt;color:#666;margin-top:1.5mm}
      .cam{display:grid;grid-template-columns:1fr 1fr;gap:3mm 5mm;margin-bottom:5mm}.cam b{display:block;font-size:15pt;letter-spacing:-.03em;line-height:1.1}.cam span{font-size:8.5pt;color:#666}ul{margin:0;padding:0;list-style:none}li{break-inside:avoid}.li{margin-bottom:4mm}.li li{display:grid;grid-template-columns:1fr auto;border-top:.3mm solid #ddd;padding:1.8mm 0}.li span{grid-column:1/-1;color:#555;font-size:9.5pt}.li em{font-style:normal;font-weight:900;grid-row:1;grid-column:2}
      .pt li{margin:0 0 2mm}
      .st img{width:100%;height:34mm;object-fit:cover;border-radius:2mm;margin-bottom:1.5mm;display:block}.set{font-weight:700;margin-top:1mm}.sc{margin-bottom:5mm;break-inside:avoid}.sc div{display:grid;grid-template-columns:1.55fr 1fr;gap:3mm;margin-top:1.5mm}.sc div.o{grid-template-columns:120mm}.sc img{width:100%;height:100%;max-height:80mm;object-fit:contain;border-radius:2mm}
      .row{display:grid;gap:4mm;margin-bottom:4mm;break-inside:avoid;align-items:start}.im .row{grid-template-columns:repeat(${cols},1fr)}.ste .row{grid-template-columns:repeat(3,1fr)}.im figure{margin:0}.im img{width:100%;display:block;border-radius:2mm}.im figcaption{font-size:9pt;margin-top:1mm}.src{margin-top:8mm;font-size:9pt;color:#666}</style></head><body>
      <div class="top"><div><div class="k">${E(f ? f.title : c.title)}</div><h1>${E(it.title || Cases.name(it))}</h1>${B.lead ? `<p>${E(B.lead)}</p>` : ''}</div>${hero ? `<img src="${hero}">` : ''}</div>
      ${body}${o ? `<p class="src">Source : ${E(o.name)}${o.post ? ', ' + E(o.post) : ''}</p>` : ''}</body></html>`;
  }
  async function write(c, it) {
    const F = it.fiche, st = await Bridge.call('storeStatus').catch(() => null); if (F.path && /^\/Volumes\//.test(F.path) && st && !st.online) return false; // l'ancien fichier est sur le disque : on attend qu'il revienne
    const base = (it.title || Cases.name(it)).replace(/[/:]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80), twin = c.inspirations.some((x) => x !== it && x.fiche && (x.title || Cases.name(x)) === (it.title || Cases.name(it)));
    const r = await Bridge.call('exportPDF', { html: await html(c, it), title: base, filename: base + (twin ? ' ' + it.id.slice(-4) : '') + '.pdf', disk: Cases.disk(c, 'Fiches'), old: F.path || '' }); if (!r || !r.path) return false;
    F.path = r.path; delete F.todo; save(); return true;
  }
  /* Les fiches validées (ici ou sur le téléphone) dont le fichier reste à écrire */
  let busy = null;
  async function flush() {
    if (!Bridge.native) return 0; if (busy) await busy; let ok; busy = new Promise((r) => { ok = r; }); let n = 0;
    try { for (const c of DB.cases) for (const it of [...c.inspirations]) if (it.fiche && it.fiche.todo && it.path) try { if (await write(c, it)) n++; } catch (e) { console.warn('fiche', e); } } finally { busy = null; ok(); } return n;
  }
  async function validate(c, it) {
    if (!it.brief) { const B = of(c, it); it.brief = { ...B, pics: B.pics.map((p) => (p.it ? { ref: p.it.id, u: p.u, x: p.x || '' } : p)) }; }
    it.brief.mine = true; it.fiche = { ...(it.fiche || {}), at: new Date().toISOString(), todo: 1 }; save(); if (!Bridge.native) { toast('Fiche validée', 'Ton Mac en fera un fichier.'); App.rerender(); return; }
    toast('Fiche validée', 'Le fichier se prépare…'); await flush(); App.rerender();
    if (it.fiche.todo) toast('Fichier en attente', 'Il sera créé quand ton disque sera branché.'); else toast('Fiche enregistrée', /^\/Volumes\//.test(it.fiche.path) ? 'Sur ton disque, dans Plateau.' : 'Elle ira sur ton disque dès qu’il sera branché.', '', { label: 'Montrer', run: () => Bridge.call('reveal', { path: it.fiche.path }) });
  }
  /* Les boutons en haut de la fiche */
  function buttons(c, it) {
    if (CaseState.draft && CaseState.draft.id === it.id) return [h('button', { class: 'btn', onclick: () => { CaseState.draft = null; App.rerender(); } }, 'Annuler'), h('button', { class: 'btn primary keep', html: icon('check') + 'Terminé', onclick: () => finish(c, it) })];
    const F = it.fiche, ed = h('button', { class: 'btn bf-b', title: 'Modifier la fiche', html: icon('edit') + '<span>Modifier</span>', onclick: () => start(c, it) });
    if (!F) return [ed, h('button', { class: 'btn primary bf-b', title: 'Valider la fiche et l’enregistrer dans ton dossier Plateau', html: icon('check') + '<span>Valider</span>', onclick: (e) => { e.currentTarget.disabled = true; validate(c, it); } })];
    return [ed, h('button', { class: 'btn bf-b ok', title: 'Fiche validée', html: icon('check') + '<span>Validée</span>', onclick: (e) => popMenu(e.currentTarget, [
      ...(Bridge.native && F.path ? [{ label: 'Ouvrir le PDF', icon: 'file', run: () => Bridge.call('open', { path: F.path }).catch((x) => toast('Fichier introuvable', 'Branche ton disque.', 'err')) }, { label: 'Montrer dans le Finder', icon: 'folder', run: () => Bridge.call('reveal', { path: F.path }) }] : []),
      { label: 'Enregistrer à nouveau', icon: 'sync', run: () => validate(c, it) }, '-', { label: 'Retirer la validation', icon: 'x', run: () => { delete it.fiche; save(); App.rerender(); toast('Validation retirée', 'Le fichier déjà enregistré reste en place.'); } }]) })];
  }
  return { html, shoot, of, draw, tech, store, start, editor, buttons, flush, planOk, teaches };
})();

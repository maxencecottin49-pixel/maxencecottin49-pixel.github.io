/* Plateau — la fiche d'une vidéo est faite de blocs. Ils se choisissent selon ce que montre la vidéo,
   et l'utilisateur en ajoute, en retire ou change leur ordre. */
'use strict';

const Blocks = (() => {
  const ALL = {
    move: ['Geste et résultat', 'wave'], plan: ['Plan au sol', 'bulb'], recipe: ['Recette DaVinci', 'layers'], compare: ['Avant / après', 'image'], chapters: ['Dans cette vidéo', 'play'],
    gear: ['Matériel cité', 'video'], steps: ['Étape par étape', 'check'], shots: ['Découpage', 'scissors'], sum: ['En bref', 'book'], keep: ['À retenir', 'bookmark'], tests: ['À tester', 'star'], how: ['Comment c’est fait', 'edit']
  };
  const BY = { effect: ['recipe', 'compare'], grade: ['compare', 'recipe'], edit: ['recipe'], explain: ['plan'], move: ['move'], sound: ['recipe'], gear: ['gear'], real: ['how'], back: ['gear', 'how'], tip: [], brand: ['shots'], photos: [] };
  /* Un bloc automatique n'apparaît que s'il a quelque chose à montrer */
  const has = {
    move: (it) => !!it.move, plan: (it) => !!it.setup || Kind.needsPlan(it), recipe: (it, T) => !!it.recipe || T === 'effect' || T === 'grade', compare: (it, T) => !!it.compare || T === 'grade',
    chapters: (it) => (it.chapters || []).length > 1, gear: (it) => (it.gear || []).length > 0, steps: (it) => (it.moments || []).length > 0, shots: () => true, how: () => true
  };
  function auto(c, it) {
    const T = Cases.type(c, it), out = []; const add = (k) => { if (!out.includes(k) && (!has[k] || has[k](it, T))) out.push(k); };
    for (const t of Cases.topics(c, it)) (BY[t] || []).forEach(add);
    add('chapters'); add('steps'); add('gear'); if (T === 'move') out.push('how'); return out.filter((x, i, a) => a.indexOf(x) === i).concat(['sum', 'keep', 'tests']);
  }
  const list = (c, it) => (it.blocks || auto(c, it)).filter((k) => ALL[k]);

  /* ---- Avant / après : une image par-dessus l'autre, on tire la ligne ---- */
  function compareSec(it, P, redraw) {
    const sec = h('section', { class: 'kz-sec' }), C = it.compare, set = (k) => { if (!P.v) { toast('Vidéo pas encore prête'); return; } P.v.pause(); it.compare = Object.assign({ a: 0, b: 0 }, it.compare, { [k]: +P.v.currentTime.toFixed(2), mine: true }); if (!it.compare[k === 'a' ? 'b' : 'a']) it.compare[k === 'a' ? 'b' : 'a'] = +Math.min(it.dur - 0.1, P.v.currentTime + 1).toFixed(2); save(); redraw(); };
    const acts = h('div', { class: 'cm-a' }, h('button', { class: 'btn sm', title: 'Prend l’image affichée dans le lecteur', onclick: () => set('a') }, 'Cette image = avant'), h('button', { class: 'btn sm', title: 'Prend l’image affichée dans le lecteur', onclick: () => set('b') }, 'Cette image = après'));
    sec.append(h('h2', null, 'Avant / après'));
    if (!C) { sec.append(h('p', { class: 'muted' }, 'Mets la vidéo sur pause au bon endroit, puis choisis les deux images.'), acts); return sec; }
    const box = h('div', { class: 'cm', style: { '--ar': String(it.ar || 1), '--x': '50%' } }), r = h('input', { type: 'range', min: 0, max: 100, value: 50, 'aria-label': 'Comparer avant et après' }); r.addEventListener('input', () => box.style.setProperty('--x', r.value + '%'));
    const draw = (A, B) => { box.innerHTML = ''; box.append(h('img', { src: B, alt: 'Après' }), h('img', { class: 'av', src: A, alt: 'Avant' }), h('i'), h('b', null, 'Avant'), h('b', { class: 'r' }, 'Après'), r); };
    if (Bridge.native && it.path) Bridge.call('videoFrames', { path: it.path, at: [C.a, C.b].sort((x, y) => x - y), w: 900 }).then((x) => { const near = (t) => x.frames.reduce((m, f) => (!m || Math.abs(f.t - t) < Math.abs(m.t - t) ? f : m), null).u; draw(near(C.a), near(C.b)); C.ta = ''; }).catch(() => { box.append(h('p', { class: 'kz-note' }, 'Images indisponibles : branche ton disque.')); });
    else box.append(h('p', { class: 'kz-note' }, 'À voir sur ton Mac.'));
    sec.append(box, acts); return sec;
  }
  /* ---- Les parties d'une vidéo qui parle de plusieurs choses ---- */
  function chapterSec(it, P, redraw) {
    const L = it.chapters = it.chapters || [], g = h('div', { class: 'ch' });
    L.forEach((c, i) => { const n = h('input', { value: c.x || c.title || '', placeholder: 'Nom de cette partie', 'aria-label': 'Nom de la partie' }); n.addEventListener('input', () => { c.x = n.value; save(); }); const end = (L[i + 1] || { t: it.dur || 0 }).t;
      g.append(h('div', { class: 'ch-c' }, h('button', { class: 'pic', title: 'Revoir cette partie', onclick: () => P.seek(c.t, end > c.t + 0.5 ? end : 0) }, c.thumb ? h('img', { src: c.thumb, alt: '' }) : null, h('span', { class: 'num' }, clipTC(c.t).slice(0, -3))), n, h('button', { class: 'btn icon sm ghost', title: 'Retirer', html: icon('x'), onclick: () => { L.splice(i, 1); save(); redraw(); } }))); });
    return h('section', { class: 'kz-sec' }, h('h2', null, 'Dans cette vidéo'), g, h('button', { class: 'btn sm ghost', html: icon('plus') + 'Ajouter une partie ici', title: 'À l’endroit où est la vidéo', onclick: async () => { if (!P.v) return; const t = +P.v.currentTime.toFixed(2); let thumb = ''; try { thumb = (await Bridge.call('videoFrames', { path: it.path, at: [t], w: 360 })).frames[0].u; } catch { /* */ } L.push({ t, x: '', thumb }); L.sort((a, b) => a.t - b.t); save(); redraw(); } }));
  }
  /* ---- Matériel cité : ce que tu as déjà, ce que tu peux mettre de côté ---- */
  function gearSec(it, redraw) {
    const L = it.gear = it.gear || [], k = (s) => norm(s).replace(/\W/g, ''), own = (n) => DB.gear.some((g) => { const a = k(g.name), b = k(n); return a && (a.includes(b) || b.includes(a)); }), want = (n) => DB.wishlist.some((g) => k(g.name) === k(n) && !g.acquired);
    const ul = h('ul', { class: 'gr' });
    L.forEach((n, i) => ul.append(h('li', null, h('b', null, n), own(n) ? h('span', { class: 'ok', html: icon('check') + 'Tu l’as' }) : want(n) ? h('span', null, 'Dans ta wishlist') : h('button', { class: 'btn sm', html: icon('plus') + 'Wishlist', onclick: () => { Shop.add(n); redraw(); } }), h('button', { class: 'btn icon sm ghost', title: 'Retirer', html: icon('x'), onclick: () => { L.splice(i, 1); save(); redraw(); } }))));
    const inp = h('input', { class: 'input', placeholder: 'Ajouter un appareil, une lampe…' }); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && inp.value.trim()) { L.push(inp.value.trim()); save(); redraw(); } });
    return h('section', { class: 'kz-sec' }, h('h2', null, 'Matériel cité'), ul, inp);
  }

  /* ---- « Adapter » : le sujet, les autres sujets, et les blocs ---- */
  function adapt(c, it) {
    const kinds = h('div', { class: 'ad-k' }), blocks = h('div', { class: 'ad-b' }), name = h('input', { class: 'input', value: it.label || '', placeholder: (Kind.TYPES[Cases.type(c, it)] || [''])[0] }); name.addEventListener('input', () => { it.label = name.value.trim(); save(); });
    const reset = h('button', { class: 'btn sm ghost', html: icon('sync') + 'Laisser Plateau choisir', onclick: () => { delete it.blocks; save(); draw(); } }); let drag = null;
    const draw = () => {
      const T = Cases.topics(c, it); kinds.innerHTML = blocks.innerHTML = '';
      for (const [k, [l, ic]] of Object.entries(Kind.TYPES)) { const at = T.indexOf(k); kinds.append(h('button', { class: at === 0 ? 'main' : at > 0 ? 'on' : '', 'aria-pressed': String(at >= 0), html: icon(ic) + esc(l), onclick: () => {
        if (at === 0) { const nx = (it.topics || []).filter((x) => x !== k)[0]; if (!nx) return; it.genre = nx; it.topics = it.topics.filter((x) => x !== nx && x !== k); } else if (at > 0) it.topics = it.topics.filter((x) => x !== k);
        else if (['photos', 'brand'].includes(k) || ['photos', 'brand'].includes(T[0])) { it.genre = k; it.topics = []; } else it.topics = [...(it.topics || []), k];
        dirty = true; save(); draw(); } })); }
      const on = list(c, it), put = (l) => { it.blocks = l; save(); draw(); };
      on.forEach((k, i) => { const row = h('div', { class: 'ad-r', draggable: true }, h('span', { class: 'ad-g', html: icon('grip') }), h('b', null, ALL[k][0]), h('button', { class: 'btn icon sm ghost', title: 'Monter', disabled: !i, html: icon('up'), onclick: () => { const l = [...on]; l.splice(i - 1, 0, l.splice(i, 1)[0]); put(l); } }), h('button', { class: 'btn icon sm ghost', title: 'Retirer', html: icon('x'), onclick: () => put(on.filter((x) => x !== k)) }));
        row.addEventListener('dragstart', (e) => { drag = k; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/x-bloc', k); }); row.addEventListener('dragover', (e) => { if (drag) { e.preventDefault(); row.classList.add('over'); } }); row.addEventListener('dragleave', () => row.classList.remove('over')); row.addEventListener('drop', (e) => { e.preventDefault(); if (!drag || drag === k) return; const l = on.filter((x) => x !== drag); l.splice(l.indexOf(k) + (on.indexOf(drag) < i ? 1 : 0), 0, drag); drag = null; put(l); }); row.addEventListener('dragend', () => { drag = null; }); blocks.append(row); });
      const off = Object.keys(ALL).filter((k) => !on.includes(k)); if (off.length) blocks.append(h('div', { class: 'ad-off' }, ...off.map((k) => h('button', { html: icon('plus') + esc(ALL[k][0]), onclick: () => put([...on, k]) }))));
      reset.hidden = !it.blocks;
    };
    let dirty = false; draw();
    modal({ title: 'Adapter la fiche', size: 'lg', body: h('div', { class: 'ad' }, h('div', null, h('h3', null, 'De quoi parle la vidéo ?'), h('p', { class: 'muted' }, 'Choisis-en plusieurs si elle montre plusieurs choses.'), kinds, h('label', { class: 'ad-n' }, h('span', null, 'Ou donne-lui ton propre nom'), name)), h('div', null, h('h3', null, 'Ce que montre la fiche'), blocks, reset)), onClose: () => { if (dirty) { if (it.job !== 'err') it.job = 'todo'; save(); CaseWork.kick(); } App.rerender(); } });
  }
  return { ALL, list, auto, compareSec, chapterSec, gearSec, adapt };
})();

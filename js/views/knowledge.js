/* Plateau — Savoir (fiches par métier), Ressources, Contacts */
'use strict';

const KB = {
  cats() {
    const known = (typeof KB_CATS !== 'undefined' ? KB_CATS : []).slice();
    for (const w of DB.wiki) if (w.category && !known.some((c) => c.name === w.category)) known.push({ name: w.category, color: 'sand', icon: 'book' });
    return known;
  },
  cat(name) { return KB.cats().find((c) => c.name === name) || { name: name || 'Divers', color: 'sand', icon: 'book' }; },
  tile(cat, size = '') { return `<span class="tile ${size}" style="--tc:${colorVar(cat.color)}">${icon(cat.icon)}</span>`; },
  byTitle(t) { const n = norm(t); return DB.wiki.find((w) => norm(w.title) === n || w.id === t); },
  sources(w) { const S = window.KB_SOURCES || {}; return (w.src || []).map((i) => S[i]).filter(Boolean); },
  search(q) {
    const words = norm(q).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return DB.wiki.map((w) => {
      const t = norm(w.title), tags = norm((w.tags || []).join(' ')), b = norm(w.body);
      if (!words.every((x) => t.includes(x) || tags.includes(x) || b.includes(x))) return null;
      let score = 0; for (const x of words) score += (t.includes(x) ? 10 : 0) + (tags.includes(x) ? 5 : 0) + (b.includes(x) ? 1 : 0);
      const i = b.indexOf(words[0]);
      const raw = String(w.body).replace(/[#|*>`]/g, ' ').replace(/\s+/g, ' ');
      const at = Math.max(0, norm(raw).indexOf(words[0]) - 50);
      return { w, score, snip: i >= 0 ? (at ? '…' : '') + raw.slice(at, at + 150).trim() + '…' : '' };
    }).filter(Boolean).sort((a, b) => b.score - a.score);
  }
};

Views.kb = {
  q: '',
  render(view, [id], query) {
    const cats = KB.cats();
    const current = id ? DB.wiki.find((w) => w.id === id) : null;
    const catName = current ? current.category : query.c || '';
    const page = h('div', { class: 'page' });
    const head = h('div', { class: 'page-head' },
      h('div', null, h('h1', { class: 'page-title' }, 'Savoir'), h('p', { class: 'page-sub' }, `${DB.wiki.length} fiches pratiques, rangées par métier. Valeurs, méthodes et checklists à garder sous la main.`)),
      h('div', { class: 'actions' }, h('button', { class: 'btn primary', html: icon('plus') + 'Nouvelle fiche', onclick: () => Views.kb.edit(null, catName) })));
    page.append(head);

    const side = h('aside', { class: 'kb-side' });
    const sInput = h('input', { class: 'input', placeholder: 'Chercher : LUFS, 180°, hyperfocale…', value: Views.kb.q });
    side.append(h('div', { class: 'search-box', style: { marginBottom: '10px' }, html: icon('search') }, sInput));
    const catList = h('div', { class: 'kb-cats' });
    const allItem = h('a', { class: 'list-item' + (!catName && !current ? ' on' : ''), href: '#/savoir' }, h('span', { class: 'grow' }, h('span', { class: 'title' }, 'Toutes les fiches')), h('span', { class: 'meta' }, String(DB.wiki.length)));
    catList.append(allItem);
    for (const c of cats) {
      const n = DB.wiki.filter((w) => w.category === c.name).length;
      if (!n && !(typeof KB_CATS !== 'undefined' && KB_CATS.includes(c))) continue;
      catList.append(h('a', { class: 'list-item' + (catName === c.name ? ' on' : ''), href: '#/savoir?c=' + encodeURIComponent(c.name), html: `${KB.tile(c, 'sm')}<span class="grow"><span class="title">${esc(c.name)}</span></span><span class="meta">${n}</span>` }));
    }
    side.append(catList);

    const main = h('div', { class: 'kb-main' });
    const layout = h('div', { class: 'kb' }, side, main);
    page.append(layout);
    view.append(page);

    const drawMain = () => {
      main.innerHTML = '';
      const q = sInput.value.trim();
      Views.kb.q = q;
      if (q) return main.append(Views.kb.results(q));
      if (current) return main.append(Views.kb.article(current));
      if (catName) return main.append(Views.kb.category(KB.cat(catName)));
      main.append(Views.kb.home(cats));
    };
    sInput.addEventListener('input', debounce(drawMain, 120));
    sInput.addEventListener('keydown', (e) => { if (e.key === 'Escape') { sInput.value = ''; drawMain(); } });
    drawMain();
  },

  card(w) {
    const c = KB.cat(w.category);
    return h('a', { class: 'kb-card', href: '#/savoir/' + w.id, style: { '--kc': colorVar(c.color) }, html: `
      <span class="kb-card-cat">${esc(c.name)}</span>
      <b>${esc(w.title)}</b>
      <span class="chips">${(w.tags || []).slice(0, 3).map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</span>` });
  },

  home(cats) {
    const wrap = h('div');
    const pinned = DB.wiki.filter((w) => w.pinned);
    if (pinned.length) {
      wrap.append(h('h2', { class: 'sec kb-h' }, 'Les essentiels'));
      wrap.append(h('div', { class: 'kb-cards' }, ...pinned.map(Views.kb.card)));
    }
    wrap.append(h('h2', { class: 'sec kb-h' }, 'Par métier'));
    const grid = h('div', { class: 'kb-crafts' });
    for (const c of cats) {
      const list = DB.wiki.filter((w) => w.category === c.name);
      if (!list.length) continue;
      grid.append(h('a', { class: 'kb-craft', href: '#/savoir?c=' + encodeURIComponent(c.name), style: { '--kc': colorVar(c.color) }, html: `
        <span class="kb-craft-top">${icon(c.icon)}<span>${list.length} fiche${list.length > 1 ? 's' : ''}</span></span>
        <b>${esc(c.name)}</b>
        <span class="kb-craft-list">${list.slice(0, 4).map((w) => `<span>${esc(w.title)}</span>`).join('')}</span>` }));
    }
    wrap.append(grid);
    return wrap;
  },

  category(c) {
    const list = DB.wiki.filter((w) => w.category === c.name).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    const wrap = h('div');
    wrap.append(h('div', { class: 'kb-cathead', style: { '--kc': colorVar(c.color) }, html: `${KB.tile(c)}<h2>${esc(c.name)}</h2>` }));
    if (!list.length) { wrap.append(emptyState('Aucune fiche dans cette catégorie.', 'Écrire une fiche', () => Views.kb.edit(null, c.name))); return wrap; }
    const pl = h('div', { class: 'pill-list' });
    for (const w of list) {
      const firstLine = String(w.body).split('\n').map((l) => l.trim()).find((l) => l && !/^[#|>-]/.test(l)) || '';
      pl.append(h('a', { class: 'kb-row', href: '#/savoir/' + w.id, html: `<span class="grow"><b>${esc(w.title)}${w.pinned ? ` <span class="kb-pin" title="Essentiel">${icon('star')}</span>` : ''}</b><small>${esc(firstLine.replace(/\*\*/g, '').slice(0, 140))}</small></span>${icon('right')}` }));
    }
    wrap.append(pl);
    return wrap;
  },

  results(q) {
    const res = KB.search(q);
    const wrap = h('div');
    wrap.append(h('p', { class: 'muted', style: { margin: '0 0 12px' } }, `${res.length} fiche${res.length > 1 ? 's' : ''} pour « ${q} »`));
    if (!res.length) { wrap.append(emptyState('Rien trouvé. Essaie un autre mot, ou écris la fiche qui manque.', 'Nouvelle fiche', () => Views.kb.edit())); return wrap; }
    const pl = h('div', { class: 'pill-list' });
    for (const { w, snip } of res) {
      const c = KB.cat(w.category);
      pl.append(h('a', { class: 'kb-row', href: '#/savoir/' + w.id, html: `${KB.tile(c, 'sm')}<span class="grow"><b>${esc(w.title)}</b><small>${esc(c.name)} — ${esc(snip)}</small></span>${icon('right')}` }));
    }
    wrap.append(pl);
    return wrap;
  },

  article(w) {
    const c = KB.cat(w.category);
    const list = DB.wiki.filter((x) => x.category === w.category);
    const i = list.indexOf(w), prev = list[i - 1], next = list[i + 1];
    const art = h('article', { class: 'kb-article' });
    art.append(h('div', { class: 'crumbs', html: `<a href="#/savoir">Savoir</a>${icon('right')}<a href="#/savoir?c=${encodeURIComponent(c.name)}">${esc(c.name)}</a>` }));
    const top = h('div', { class: 'kb-art-head', style: { '--kc': colorVar(c.color) } },
      h('div', { class: 'grow' }, h('h1', null, w.title), h('div', { class: 'chips' }, ...(w.tags || []).map((t) => h('span', { class: 'chip' }, t)))),
      h('div', { class: 'actions' },
        h('button', { class: 'btn icon ghost' + (w.pinned ? ' on' : ''), title: w.pinned ? 'Retirer des essentiels' : 'Ajouter aux essentiels', html: icon('star'), onclick: () => { w.pinned = !w.pinned; save(); App.rerender(); } }),
        h('button', { class: 'btn icon ghost', title: 'Exporter en PDF', html: icon('printer'), onclick: () => Views.kb.exportPDF(w) }),
        h('button', { class: 'btn sm', html: icon('edit') + 'Modifier', onclick: () => Views.kb.edit(w) }),
        h('button', { class: 'btn icon ghost', title: 'Plus', html: icon('more'), onclick: (e) => popMenu(e.currentTarget, [
          { label: 'Dupliquer', icon: 'copy', run: () => { const d = Object.assign(clone(w), { id: uid('w'), title: w.title + ' (copie)', pinned: false, updatedAt: new Date().toISOString() }); DB.wiki.push(d); save(); App.go('#/savoir/' + d.id); } },
          { label: 'Copier le texte', icon: 'clipboard', run: () => navigator.clipboard.writeText(w.body).then(() => toast('Texte copié')) },
          '-',
          { label: 'Supprimer la fiche', icon: 'trash', danger: true, run: async () => { if (await confirmBox('Supprimer cette fiche ?', `« ${w.title} » sera supprimée de ta base.`)) { DB.wiki.splice(DB.wiki.indexOf(w), 1); save(); App.go('#/savoir?c=' + encodeURIComponent(c.name)); } } }
        ]) })));
    art.append(top);
    const body = h('div', { class: 'prose', html: md(w.body, { resolveWiki: KB.byTitle }) });
    body.addEventListener('click', (e) => { const a = e.target.closest('a.wikilink'); if (!a) return; e.preventDefault(); const t = KB.byTitle(a.dataset.wiki); if (t) App.go('#/savoir/' + t.id); else Views.kb.edit(null, w.category, a.dataset.wiki); });
    art.append(body);

    const src = KB.sources(w);
    if (src.length) {
      const box = h('div', { class: 'kb-src' }, h('h3', null, 'Supports d’origine'), h('p', { class: 'muted' }, 'Les documents dont cette fiche est tirée, dans ton dossier Téléchargements › Moodle.'));
      for (const s of src) box.append(h('button', { class: 'kb-src-item', title: s.path, onclick: () => Views.kb.openFile(s.path), html: `<span class="kb-src-ext">${esc(s.ext)}</span><span class="grow">${esc(s.name)}</span><small>${s.pages ? s.pages + (s.ext === 'pptx' ? ' diapos' : ' p.') : fmt.size(s.size)}</small>${icon('external')}` }));
      art.append(box);
    }
    art.append(h('div', { class: 'kb-nav' },
      prev ? h('a', { class: 'pill-row', href: '#/savoir/' + prev.id, html: `${icon('left')}<span class="grow"><small>Précédente</small><b>${esc(prev.title)}</b></span>` }) : h('span'),
      next ? h('a', { class: 'pill-row', href: '#/savoir/' + next.id, html: `<span class="grow" style="text-align:right"><small>Suivante</small><b>${esc(next.title)}</b></span>${icon('right')}` }) : h('span')));
    art.append(h('p', { class: 'muted', style: { fontSize: '12px', marginTop: '18px' } }, 'Modifiée ' + fmt.ago(w.updatedAt)));
    return art;
  },

  async openFile(path) {
    if (!Bridge.native) { toast('Disponible dans l’app Plateau', path); return; }
    try { await Bridge.call('open', { path }); } catch (e) { toast('Fichier introuvable', path, 'err'); }
  },

  exportPDF(w) {
    const c = KB.cat(w.category);
    const html = `<article class="prose"><p style="color:#666;font-size:12px;margin:0 0 6px">${esc(c.name)}</p><h1>${esc(w.title)}</h1>${md(w.body)}</article>`;
    Bridge.call('exportPDF', { html, title: w.title, filename: slugify(w.title) + '.pdf', folder: 'Savoir' })
      .then((r) => r && r.path && toast('PDF exporté', r.path)).catch((e) => toast('Export impossible', e.message, 'err'));
  },

  edit(w, catName = '', title = '') {
    const isNew = !w;
    const d = w ? clone(w) : { id: uid('w'), title, category: catName || KB.cats()[0].name, body: title ? `# ${title}\n\n` : '', tags: [], pinned: false };
    const cats = KB.cats().map((c) => c.name);
    const ta = h('textarea', { class: 'input', placeholder: 'Markdown : ## titre, - liste, | tableau |, **gras**, [[Autre fiche]]' });
    ta.value = d.body;
    const preview = h('div', { class: 'prose' });
    const draw = () => { preview.innerHTML = md(ta.value, { resolveWiki: KB.byTitle }); };
    ta.addEventListener('input', () => { d.body = ta.value; draw(); });
    draw();
    const catInput = h('input', { class: 'input', list: 'kb-cat-list' }); catInput.value = d.category;
    catInput.addEventListener('input', () => { d.category = catInput.value.trim(); });
    const meta = h('div', { class: 'form-grid', style: { marginBottom: '14px' } },
      field('Titre', input(d, 'title', { placeholder: 'Ex. Réglages de départ pour une voix' }), 'full'),
      field('Catégorie', h('span', null, catInput, h('datalist', { id: 'kb-cat-list' }, ...cats.map((c) => h('option', { value: c }))))),
      field('Étiquettes', tagsInput(d)));
    const body = h('div', null, meta, h('div', { class: 'md-editor' }, ta, preview));
    const submit = () => {
      if (!String(d.title).trim()) { toast('Il manque un titre', '', 'err'); return; }
      d.category = d.category || 'Divers'; d.updatedAt = new Date().toISOString();
      if (isNew) DB.wiki.push(d); else Object.assign(w, d);
      save(); m.close(); App.go('#/savoir/' + d.id); App.rerender();
      toast(isNew ? 'Fiche créée' : 'Fiche enregistrée', d.title);
    };
    const m = modal({ title: isNew ? 'Nouvelle fiche' : 'Modifier la fiche', body, size: 'xl', tile: `<span class="tile" style="--tc:var(--c-violet)">${icon('book')}</span>`,
      foot: [h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Annuler'), h('button', { class: 'btn primary', onclick: submit }, 'Enregistrer')] });
    m.el.addEventListener('keydown', (e) => { if (e.key === 's' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); } });
  }
};

/* ---------------- Ressources ---------------- */
Views.res = {
  q: '',
  render(view, [cat]) {
    const page = h('div', { class: 'page' });
    page.append(h('div', { class: 'page-head' },
      h('div', null, h('h1', { class: 'page-title' }, 'Ressources'), h('p', { class: 'page-sub' }, 'Banques de sons et de musiques, outils, références. Ce que tu utilises vraiment, avec la licence et l’usage à retenir.')),
      h('div', { class: 'actions' }, h('button', { class: 'btn primary', html: icon('plus') + 'Ajouter', onclick: () => Views.res.edit(null, cat) }))));
    const counts = Object.fromEntries(RES_CATS.map((c) => [c, DB.resources.filter((r) => r.category === c).length]));
    const seg = h('div', { class: 'res-cats' },
      h('a', { class: 'chip' + (!cat ? ' solid' : ''), href: '#/ressources', style: { '--cc': 'var(--text)' } }, `Tout · ${DB.resources.length}`),
      ...RES_CATS.filter((c) => counts[c]).map((c) => h('a', { class: 'chip' + (cat === c ? ' solid' : ''), href: '#/ressources/' + encodeURIComponent(c), style: { '--cc': colorVar(RES_COLORS[c]) } }, `${c} · ${counts[c]}`)));
    const sInput = h('input', { class: 'input', placeholder: 'Filtrer…', value: Views.res.q });
    page.append(h('div', { class: 'row', style: { gap: '14px', marginBottom: '18px', alignItems: 'center', flexWrap: 'wrap' } }, seg, h('span', { class: 'spacer' }), h('div', { class: 'search-box', style: { width: '260px' }, html: icon('search') }, sInput)));
    const listWrap = h('div');
    page.append(listWrap);
    view.append(page);

    const draw = () => {
      Views.res.q = sInput.value;
      const words = norm(sInput.value).split(/\s+/).filter(Boolean);
      let list = DB.resources.filter((r) => !cat || r.category === cat);
      if (words.length) list = list.filter((r) => { const k = norm([r.title, r.url, r.note, (r.tags || []).join(' '), r.category].join(' ')); return words.every((w) => k.includes(w)); });
      listWrap.innerHTML = '';
      if (!list.length) { listWrap.append(emptyState('Aucune ressource ici.', 'Ajouter une ressource', () => Views.res.edit(null, cat))); return; }
      const groups = cat ? [[cat, list]] : RES_CATS.map((c) => [c, list.filter((r) => r.category === c)]).filter(([, l]) => l.length);
      const extra = list.filter((r) => !RES_CATS.includes(r.category)); if (!cat && extra.length) groups.push(['Autres', extra]);
      for (const [c, l] of groups) {
        const panel = h('section', { class: 'panel flush res-group', style: { marginBottom: '18px' } },
          h('div', { class: 'res-group-head', style: { '--kc': colorVar(RES_COLORS[c] || 'sand') } }, h('span', { class: 'dot' }), h('h2', { class: 'sec' }, c), h('span', { class: 'muted' }, String(l.length))));
        const ul = h('div', { class: 'res-list' });
        l.sort((a, b) => (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) || a.title.localeCompare(b.title, 'fr'));
        for (const r of l) ul.append(Views.res.row(r));
        panel.append(ul); listWrap.append(panel);
      }
    };
    sInput.addEventListener('input', debounce(draw, 100));
    draw();
  },
  row(r) {
    const isLink = !!r.url;
    const fav = h('button', { class: 'btn icon sm ghost' + (r.favorite ? ' on' : ''), title: 'Favori', html: icon('star'), onclick: () => { r.favorite = !r.favorite; save(); App.rerender(); } });
    const el = h('div', { class: 'res' },
      h('span', { class: 'tile sm' + (isLink ? '' : ' round'), style: { '--tc': colorVar(RES_COLORS[r.category] || 'sand') }, html: icon(isLink ? 'link' : 'note') }),
      h('div', null,
        isLink ? h('a', { class: 't', href: r.url, target: '_blank', rel: 'noopener' }, r.title) : h('div', { class: 't' }, r.title),
        isLink ? h('div', { class: 'u' }, domainOf(r.url)) : null,
        r.note ? h('p', null, r.note) : null,
        (r.tags || []).length ? h('div', { class: 'chips', style: { marginTop: '6px' } }, ...r.tags.map((t) => h('span', { class: 'chip' }, t))) : null),
      h('div', { class: 'acts' }, fav,
        isLink ? h('button', { class: 'btn icon sm ghost', title: 'Copier le lien', html: icon('copy'), onclick: () => navigator.clipboard.writeText(r.url).then(() => toast('Lien copié')) }) : null,
        h('button', { class: 'btn icon sm ghost', title: 'Modifier', html: icon('edit'), onclick: () => Views.res.edit(r) }),
        h('button', { class: 'btn icon sm ghost', title: 'Supprimer', html: icon('trash'), onclick: async () => { if (await confirmBox('Supprimer cette ressource ?', r.title)) { DB.resources.splice(DB.resources.indexOf(r), 1); save(); App.rerender(); } } })));
    if (r.favorite) fav.style.color = 'var(--c-yellow)';
    return el;
  },
  async edit(r, cat) {
    const v = await formModal({
      title: r ? 'Modifier la ressource' : 'Nouvelle ressource', tile: `<span class="tile tag" style="--tc:var(--c-yellow)">${icon('bookmark')}</span>`,
      fields: [
        { key: 'title', label: 'Nom', required: true, full: true },
        { key: 'url', label: 'Lien (laisser vide pour une simple note)', type: 'url', full: true, placeholder: 'https://' },
        { key: 'category', label: 'Catégorie', type: 'select', options: RES_CATS },
        { key: 'tagsText', label: 'Étiquettes', placeholder: 'gratuit, sfx…' },
        { key: 'note', label: 'Note : licence, usage, astuce', type: 'textarea', full: true, rows: 3 }
      ],
      values: r ? Object.assign(clone(r), { tagsText: (r.tags || []).join(', ') }) : { category: cat || RES_CATS[0] }
    });
    if (!v) return;
    const out = { title: v.title.trim(), url: (v.url || '').trim(), category: v.category, note: v.note || '', tags: String(v.tagsText || '').split(',').map((s) => s.trim()).filter(Boolean), kind: v.url ? 'link' : 'note' };
    if (out.url && !/^https?:\/\//.test(out.url)) out.url = 'https://' + out.url;
    if (r) Object.assign(r, out); else DB.resources.push(Object.assign({ id: uid('r'), favorite: false, createdAt: new Date().toISOString() }, out));
    save(); App.rerender(); toast(r ? 'Ressource modifiée' : 'Ressource ajoutée', out.title);
  }
};

/* ---------------- Contacts ---------------- */
Views.contacts = {
  q: '', tag: '',
  render(view) {
    const page = h('div', { class: 'page' });
    page.append(h('div', { class: 'page-head' },
      h('div', null, h('h1', { class: 'page-title' }, 'Contacts'), h('p', { class: 'page-sub' }, 'Équipe, loueurs, lieux, institutions. Les personnes de tes projets apparaissent aussi dans le courrier.')),
      h('div', { class: 'actions' }, h('button', { class: 'btn primary', html: icon('plus') + 'Nouveau contact', onclick: () => Views.contacts.edit() }))));
    const tags = Array.from(new Set(DB.contacts.flatMap((c) => c.tags || []))).sort((a, b) => a.localeCompare(b, 'fr'));
    const sInput = h('input', { class: 'input', placeholder: 'Nom, rôle, société…', value: Views.contacts.q });
    const chips = h('div', { class: 'chips' },
      h('button', { class: 'chip' + (!Views.contacts.tag ? ' solid' : ''), style: { '--cc': 'var(--text)', border: 0, cursor: 'pointer' }, onclick: () => { Views.contacts.tag = ''; App.rerender(); } }, 'Tous'),
      ...tags.map((t) => h('button', { class: 'chip' + (Views.contacts.tag === t ? ' solid' : ''), style: { '--cc': 'var(--c-sand)', border: 0, cursor: 'pointer' }, onclick: () => { Views.contacts.tag = Views.contacts.tag === t ? '' : t; App.rerender(); } }, t)));
    page.append(h('div', { class: 'row', style: { gap: '14px', marginBottom: '18px', flexWrap: 'wrap', alignItems: 'center' } }, chips, h('span', { class: 'spacer' }), h('div', { class: 'search-box', style: { width: '260px' }, html: icon('search') }, sInput)));
    const grid = h('div', { class: 'ct-grid' });
    page.append(grid);
    view.append(page);
    const draw = () => {
      Views.contacts.q = sInput.value;
      const words = norm(sInput.value).split(/\s+/).filter(Boolean);
      const list = DB.contacts.filter((c) => (!Views.contacts.tag || (c.tags || []).includes(Views.contacts.tag)) && words.every((w) => norm([c.name, c.role, c.company, c.email, c.notes, (c.tags || []).join(' ')].join(' ')).includes(w)))
        .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
      grid.innerHTML = '';
      if (!list.length) { grid.append(emptyState('Aucun contact.', 'Ajouter un contact', () => Views.contacts.edit())); return; }
      for (const c of list) grid.append(Views.contacts.card(c));
    };
    sInput.addEventListener('input', debounce(draw, 100));
    draw();
  },
  card(c) {
    const initials = c.name.split(/\s+/).filter((x) => /\p{L}/u.test(x)).slice(0, 2).map((x) => x[0].toUpperCase()).join('');
    const projects = DB.projects.filter((p) => c.email && (p.team.some((t) => t.email === c.email) || p.locations.some((l) => l.email === c.email)));
    return h('div', { class: 'ct-person' },
      h('div', { class: 'row', style: { gap: '12px', alignItems: 'center' } },
        h('span', { class: 'ct-avatar' }, initials || '?'),
        h('div', { class: 'grow', style: { minWidth: 0 } }, h('b', null, c.name), h('small', null, [c.role, c.company].filter(Boolean).join(' · ') || '—')),
        h('button', { class: 'btn icon sm ghost', title: 'Plus', html: icon('more'), onclick: (e) => popMenu(e.currentTarget, [
          { label: 'Modifier', icon: 'edit', run: () => Views.contacts.edit(c) },
          c.email ? { label: 'Écrire un mail', icon: 'mail', run: () => App.go('#/courrier?to=' + encodeURIComponent(c.email)) } : null,
          '-',
          { label: 'Supprimer', icon: 'trash', danger: true, run: async () => { if (await confirmBox('Supprimer ce contact ?', c.name)) { DB.contacts.splice(DB.contacts.indexOf(c), 1); save(); App.rerender(); } } }
        ].filter(Boolean)) })),
      h('div', { class: 'ct-lines' },
        c.email ? h('a', { href: '#/courrier?to=' + encodeURIComponent(c.email), html: icon('mail') + esc(c.email) }) : null,
        c.phone ? h('a', { href: 'tel:' + c.phone.replace(/\s/g, ''), html: icon('mic') + esc(c.phone) }) : null),
      c.notes ? h('p', { class: 'ct-notes' }, c.notes) : null,
      h('div', { class: 'chips' }, ...(c.tags || []).map((t) => h('span', { class: 'chip' }, t)), ...projects.map((p) => h('a', { class: 'chip solid', href: '#/projet/' + p.id, style: { '--cc': colorVar(p.color) } }, p.title))));
  },
  async edit(c) {
    const v = await formModal({
      title: c ? 'Modifier le contact' : 'Nouveau contact', tile: `<span class="tile" style="--tc:var(--c-sand)">${icon('users')}</span>`,
      fields: [
        { key: 'name', label: 'Nom', required: true }, { key: 'role', label: 'Métier / rôle' },
        { key: 'company', label: 'Société / structure' }, { key: 'tagsText', label: 'Étiquettes', placeholder: 'Équipe, Loueur, Lieu…' },
        { key: 'email', label: 'E-mail', type: 'email' }, { key: 'phone', label: 'Téléphone', type: 'tel' },
        { key: 'notes', label: 'Notes', type: 'textarea', full: true, rows: 3 }
      ],
      values: c ? Object.assign(clone(c), { tagsText: (c.tags || []).join(', ') }) : {}
    });
    if (!v) return;
    const out = { name: v.name.trim(), role: v.role || '', company: v.company || '', email: (v.email || '').trim(), phone: v.phone || '', notes: v.notes || '', tags: String(v.tagsText || '').split(',').map((s) => s.trim()).filter(Boolean) };
    if (c) Object.assign(c, out); else DB.contacts.push(Object.assign({ id: uid('c') }, out));
    save(); App.rerender(); toast(c ? 'Contact modifié' : 'Contact ajouté', out.name);
  }
};

/* Plateau — médiathèque : SFX, musiques, vidéos d'inspiration, images, documents */
'use strict';

const Media = {
  add(f, category, tags = []) {
    const m = { id: uid('m'), name: f.name.replace(/\.[a-z0-9]{2,5}$/i, ''), file: f.name, path: f.path, size: f.size || 0, kind: f.kind || 'doc', category: category || Media.guess(f), tags: tags.filter(Boolean), note: '', favorite: false, addedAt: new Date().toISOString() };
    DB.media.push(m);
    return m;
  },
  guess(f) { return f.kind === 'audio' ? 'SFX' : f.kind === 'video' ? 'Vidéo' : f.kind === 'image' ? 'Image' : 'Document'; },
  accept(cat) { return cat === 'SFX' || cat === 'Musique' ? 'audio/*' : cat === 'Vidéo' ? 'video/*' : cat === 'Image' ? 'image/*' : ''; },
  usedIn(m) { return DB.projects.filter((p) => p.sounds.some((s) => s.mediaId === m.id)); }
};

/* Lecteur audio partagé : un seul son à la fois */
const Player = {
  audio: null, current: null, btn: null,
  toggle(m, btn, bar) {
    if (Player.current === m.id) { Player.stop(); return; }
    Player.stop();
    const url = Bridge.urlFor(m.path);
    if (!url) { toast('Fichier indisponible', 'Réimporte-le depuis la médiathèque.', 'err'); return; }
    const a = new Audio(url);
    a.addEventListener('ended', () => Player.stop());
    a.addEventListener('timeupdate', () => { if (bar && a.duration) bar.style.width = (a.currentTime / a.duration) * 100 + '%'; });
    a.addEventListener('loadedmetadata', () => { if (!m.duration && isFinite(a.duration)) { m.duration = Math.round(a.duration * 10) / 10; save(); } });
    a.play().catch((e) => { toast('Lecture impossible', e.message, 'err'); Player.stop(); });
    Object.assign(Player, { audio: a, current: m.id, btn, bar });
    btn.classList.add('on'); btn.innerHTML = icon('pause');
  },
  stop() {
    if (Player.audio) { Player.audio.pause(); Player.audio.src = ''; }
    if (Player.btn) { Player.btn.classList.remove('on'); Player.btn.innerHTML = icon('play'); }
    if (Player.bar) Player.bar.style.width = '0';
    Object.assign(Player, { audio: null, current: null, btn: null, bar: null });
  },
  seek(e, track) {
    if (!Player.audio || !Player.audio.duration) return;
    const r = track.getBoundingClientRect();
    Player.audio.currentTime = clamp((e.clientX - r.left) / r.width, 0, 1) * Player.audio.duration;
  },
  row(m, { middle, end } = {}) {
    const bar = h('i');
    const prog = h('span', { class: 'track-prog', title: 'Avancer dans le son' }, bar);
    const btn = h('button', { class: 'play', title: 'Écouter', html: icon('play'), onclick: () => Player.toggle(m, btn, bar) });
    prog.addEventListener('click', (e) => { if (Player.current !== m.id) Player.toggle(m, btn, bar); else Player.seek(e, prog); });
    const name = h('div', { class: 'name', html: `${esc(m.name)}<small>${esc([m.category, (m.tags || []).join(', ')].filter(Boolean).join(' · '))}</small>` });
    name.append(prog);
    return h('div', { class: 'track' }, btn, name, middle || h('span'), h('span', { class: 'muted mono', style: { fontSize: '12px' } }, m.duration ? fmt.dur(m.duration) : fmt.size(m.size)), end || h('span'));
  }
};

Views.media = {
  q: '',
  render(view, [cat]) {
    const page = h('div', { class: 'page' });
    const counts = Object.fromEntries(MEDIA_CATS.map((c) => [c, DB.media.filter((m) => m.category === c).length]));
    page.append(h('div', { class: 'page-head' },
      h('div', null, h('h1', { class: 'page-title' }, 'Médiathèque'), h('p', { class: 'page-sub' }, 'Tes sons, musiques, vidéos d’inspiration et images. Les fichiers restent sur ton Mac ; Plateau les range, les étiquette et les relie à tes projets.')),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', html: icon('link') + 'Lien vidéo', onclick: () => Views.media.addLink() }),
        h('button', { class: 'btn primary', html: icon('upload') + 'Importer', onclick: () => Views.media.import(cat) }))));
    const tabs = h('div', { class: 'tabs' },
      h('button', { class: !cat ? 'on' : '', onclick: () => App.go('#/mediatheque') }, 'Tout', h('span', { class: 'badge' }, String(DB.media.length))),
      ...MEDIA_CATS.map((c) => h('button', { class: cat === c ? 'on' : '', onclick: () => App.go('#/mediatheque/' + encodeURIComponent(c)) }, c, h('span', { class: 'badge' }, String(counts[c] || 0)))));
    const sInput = h('input', { class: 'input', placeholder: 'Nom, étiquette…', value: Views.media.q });
    page.append(h('div', { class: 'row', style: { gap: '14px', alignItems: 'flex-start', flexWrap: 'wrap' } }, tabs, h('span', { class: 'spacer' }), h('div', { class: 'search-box', style: { width: '240px' }, html: icon('search') }, sInput)));
    const box = h('div');
    page.append(box);
    view.append(page);

    /* Glisser-déposer depuis le Finder (navigateur : fichiers ; app : chemins fournis par le pont) */
    page.addEventListener('dragover', (e) => { e.preventDefault(); page.classList.add('drop'); });
    page.addEventListener('dragleave', (e) => { if (e.target === page) page.classList.remove('drop'); });
    page.addEventListener('drop', (e) => { e.preventDefault(); page.classList.remove('drop'); if (!Bridge.native) Views.media.import(cat); });

    const draw = () => {
      Views.media.q = sInput.value;
      const words = norm(sInput.value).split(/\s+/).filter(Boolean);
      const list = DB.media.filter((m) => (!cat || m.category === cat) && words.every((w) => norm([m.name, m.file, m.note, (m.tags || []).join(' '), m.category].join(' ')).includes(w)))
        .sort((a, b) => (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) || String(b.addedAt).localeCompare(String(a.addedAt)));
      box.innerHTML = '';
      if (!list.length) {
        box.append(emptyState(words.length ? 'Aucun média ne correspond.' : `Rien ici pour l’instant. Importe des fichiers${cat ? ' (' + cat + ')' : ''} : ils restent à leur place sur ton Mac.`, words.length ? null : 'Importer des fichiers', () => Views.media.import(cat)));
        return;
      }
      const audio = list.filter((m) => m.kind === 'audio');
      const visual = list.filter((m) => m.kind === 'video' || m.kind === 'image' || m.kind === 'link');
      const docs = list.filter((m) => m.kind === 'doc');
      if (audio.length) {
        const panel = h('section', { class: 'panel flush', style: { marginBottom: '20px' } });
        for (const m of audio) panel.append(Player.row(m, { middle: Views.media.tagCell(m), end: Views.media.menuBtn(m) }));
        box.append(panel);
      }
      if (visual.length) {
        const grid = h('div', { class: 'media-grid', style: { marginBottom: '20px' } });
        for (const m of visual) grid.append(Views.media.tile(m));
        box.append(grid);
      }
      if (docs.length) {
        const panel = h('section', { class: 'panel flush' });
        for (const m of docs) panel.append(h('div', { class: 'track' }, h('button', { class: 'play', title: 'Ouvrir', html: icon('file'), onclick: () => Bridge.call('open', { path: m.path }) }), h('div', { class: 'name', html: `${esc(m.name)}<small>${esc(m.file || '')}</small>` }), Views.media.tagCell(m), h('span', { class: 'muted mono', style: { fontSize: '12px' } }, fmt.size(m.size)), Views.media.menuBtn(m)));
        box.append(panel);
      }
    };
    sInput.addEventListener('input', debounce(draw, 100));
    draw();
    return () => Player.stop();
  },

  tagCell(m) {
    const el = h('input', { class: 'cell', placeholder: 'étiquettes : pluie, nuit, tension…', value: (m.tags || []).join(', ') });
    el.addEventListener('change', () => { m.tags = el.value.split(',').map((s) => s.trim()).filter(Boolean); save(); });
    return el;
  },

  tile(m) {
    let visual;
    if (m.kind === 'link') {
      const v = parseVideoURL(m.url);
      visual = v && v.thumb ? h('img', { src: v.thumb, alt: '', loading: 'lazy' }) : v && v.provider === 'Instagram' ? igThumb('media-ph') : h('div', { class: 'media-ph', html: icon('play') });
      visual.style.cursor = 'pointer';
      visual.addEventListener('click', () => Views.media.playLink(m));
    } else if (m.kind === 'video') {
      visual = h('video', { src: Bridge.urlFor(m.path), preload: 'metadata', muted: true, playsinline: true });
      visual.addEventListener('mouseenter', () => visual.play().catch(() => {}));
      visual.addEventListener('mouseleave', () => { visual.pause(); visual.currentTime = 0; });
      visual.addEventListener('click', () => Bridge.call('open', { path: m.path }));
    } else {
      visual = h('img', { src: Bridge.urlFor(m.path), alt: m.name, loading: 'lazy' });
      visual.addEventListener('click', () => Bridge.call('open', { path: m.path }));
    }
    return h('div', { class: 'media-tile' }, visual, h('div', { class: 'body' }, h('span', { class: 'grow', title: m.note || m.name }, m.name), Views.media.menuBtn(m)));
  },

  playLink(m) { playVideo({ url: m.url, title: m.name, note: m.note }); },

  menuBtn(m) {
    return h('button', { class: 'btn icon sm ghost', title: 'Plus', html: icon('more'), onclick: (e) => popMenu(e.currentTarget, [
      { label: 'Renommer, catégorie, note', icon: 'edit', run: () => Views.media.edit(m) },
      m.url ? { label: 'Ouvrir le lien', icon: 'external', run: () => Bridge.call('openURL', { url: m.url }) } : { label: 'Afficher dans le Finder', icon: 'folder', run: () => Bridge.call('reveal', { path: m.path }) },
      { label: 'Ajouter à un projet', icon: 'clap', run: () => Views.media.toProject(m) },
      '-',
      { label: 'Retirer de la médiathèque', icon: 'trash', danger: true, run: async () => {
        const used = Media.usedIn(m);
        if (!(await confirmBox('Retirer ce média ?', `« ${m.name} » sort de la médiathèque${used.length ? ' et des projets ' + used.map((p) => p.title).join(', ') : ''}. Le fichier reste sur ton Mac.`, 'Retirer'))) return;
        for (const p of used) p.sounds = p.sounds.filter((s) => s.mediaId !== m.id);
        DB.media.splice(DB.media.indexOf(m), 1); save(); App.rerender();
      } }
    ].filter(Boolean)) });
  },

  async edit(m) {
    const v = await formModal({ title: 'Média', fields: [
      { key: 'name', label: 'Nom', required: true, full: true }, { key: 'category', label: 'Catégorie', type: 'select', options: MEDIA_CATS },
      { key: 'tagsText', label: 'Étiquettes' }, { key: 'note', label: 'Note (licence, source, usage)', type: 'textarea', full: true, rows: 3 }
    ], values: Object.assign(clone(m), { tagsText: (m.tags || []).join(', ') }) });
    if (!v) return;
    Object.assign(m, { name: v.name, category: v.category, note: v.note || '', tags: String(v.tagsText || '').split(',').map((s) => s.trim()).filter(Boolean) });
    save(); App.rerender();
  },

  toProject(m) {
    if (!DB.projects.length) { toast('Aucun projet', 'Crée d’abord un projet.'); return; }
    const list = h('div', { class: 'list' });
    for (const p of DB.projects) list.append(h('div', { class: 'list-item', onclick: () => {
      if (m.kind === 'audio') { if (!p.sounds.some((s) => s.mediaId === m.id)) p.sounds.push({ id: uid('so'), kind: m.category === 'Musique' ? 'Musique' : 'SFX', mediaId: m.id, title: m.name, note: '' }); }
      else if (m.kind === 'link') p.inspirations.push({ id: uid('i'), kind: 'video', title: m.name, url: m.url, note: m.note || '' });
      else if (m.kind === 'image') p.inspirations.push({ id: uid('i'), kind: 'image', title: m.name, path: m.path, mediaId: m.id, note: m.note || '' });
      else p.inspirations.push({ id: uid('i'), kind: m.kind === 'video' ? 'video' : 'link', title: m.name, url: Bridge.urlFor(m.path) || fileURL(m.path), note: m.note || '' });
      save(p); md.close(); toast('Ajouté à ' + p.title, m.kind === 'audio' ? 'Onglet Sons & musiques' : 'Onglet Inspiration');
    }, html: `<span class="tile sm" style="--tc:${colorVar(p.color)}">${icon('clap')}</span><div class="grow"><div class="title">${esc(p.title)}</div><div class="meta">${esc(p.type + ' · ' + p.status)}</div></div>` }));
    const md = modal({ title: 'Ajouter « ' + m.name + ' » à un projet', body: list });
  },

  async import(cat) {
    const files = await Bridge.call('importFiles', { category: cat || '', accept: Media.accept(cat) }).catch((e) => { toast('Import impossible', e.message, 'err'); return []; });
    if (!files || !files.length) return;
    for (const f of files) Media.add(f, cat || null);
    save(); App.rerender();
    toast(files.length > 1 ? files.length + ' fichiers ajoutés' : 'Fichier ajouté', cat || '');
  },

  async addLink() {
    const v = await formModal({ title: 'Vidéo d’inspiration', fields: [
      { key: 'url', label: 'Lien YouTube, Vimeo, Instagram ou autre', required: true, full: true, placeholder: 'https://' },
      { key: 'name', label: 'Titre', full: true }, { key: 'tagsText', label: 'Étiquettes', placeholder: 'clip, néon, plan-séquence' },
      { key: 'note', label: 'Ce que j’en retiens', type: 'textarea', full: true, rows: 3 }
    ] });
    if (!v) return;
    const url = /^https?:\/\//.test(v.url) ? v.url : 'https://' + v.url;
    DB.media.push({ id: uid('m'), name: v.name || domainOf(url), url, kind: 'link', category: 'Vidéo', tags: String(v.tagsText || '').split(',').map((s) => s.trim()).filter(Boolean), note: v.note || '', favorite: false, addedAt: new Date().toISOString() });
    save(); App.go('#/mediatheque/Vid%C3%A9o'); App.rerender();
  }
};

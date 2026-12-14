/* Plateau — Lieux & repérages : une fiche par lieu, photos glissées, infos, documents */
'use strict';

const LOC_STATUS = ['À repérer', 'Repéré', 'Option', 'Validé', 'Écarté'];
const LOC_COLOR = { 'À repérer': 'var(--text-3)', 'Repéré': 'var(--info)', 'Option': 'var(--warn)', 'Validé': 'var(--ok)', 'Écarté': 'var(--rec)' };
const IMG_RE = /\.(png|jpe?g|gif|webp|heic|heif|tiff?|bmp|avif)$/i;

function locFill(l) {
  for (const k of ['photos', 'files', 'links']) if (!Array.isArray(l[k])) l[k] = [];
  for (const k of ['name', 'address', 'contact', 'email', 'phone', 'access', 'notes', 'info', 'light', 'parking', 'scenes', 'scoutDate', 'transit', 'meet', 'sunDate']) if (l[k] == null) l[k] = '';
  if (!l.status) l.status = 'À repérer';
  return l;
}
function newLocation() { return locFill({ id: uid('l') }); }
const locCover = (l) => (l.photos || []).find((x) => x.id === l.cover) || (l.photos || [])[0] || null;

const readAsDataURL = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(file); });

/* Copie un fichier glissé dans les médias de Plateau et renvoie {path, size} */
async function storeDroppedFile(file, folder) {
  if (Bridge.native) return Bridge.call('storeFile', { name: file.name, dataURL: await readAsDataURL(file), folder });
  return Bridge.call('storeFile', { name: file.name, file });
}

Views.lieux = {
  render(body, p) {
    p.locations.forEach(locFill);
    const lid = App.query().l;
    const l = lid && p.locations.find((x) => x.id === lid);
    return l ? Views.lieux.detail(body, p, l) : Views.lieux.list(body, p);
  },

  /* Ajoute des fichiers (glissés, collés ou choisis) à un lieu */
  async addFiles(p, l, files) {
    files = Array.from(files || []);
    if (!files.length) return 0;
    const folder = 'Repérages/' + safeFolder(p.title);
    let n = 0;
    toast('Import…', `${files.length} fichier${files.length > 1 ? 's' : ''}`);
    for (const f of files) {
      try {
        const r = await storeDroppedFile(f, folder);
        const isImg = (f.type || '').startsWith('image/') || IMG_RE.test(f.name);
        if (isImg) l.photos.push({ id: uid('ph'), name: f.name, path: r.path, caption: '' });
        else l.files.push({ id: uid('fi'), name: f.name, path: r.path, size: f.size });
        n++;
      } catch (e) { toast('Import impossible', `${f.name} : ${e.message}`, 'err'); }
    }
    if (n) save(p);
    return n;
  },
  /* Ajoute des fichiers choisis dans le Finder (ils restent à leur place) */
  async pick(p, l, images) {
    const files = await Bridge.call(images ? 'importFiles' : 'pickFiles', images ? { category: 'Image', accept: 'image/*' } : {}).catch((e) => { toast('Import impossible', e.message, 'err'); return []; });
    for (const f of files || []) {
      if (images || IMG_RE.test(f.name)) l.photos.push({ id: uid('ph'), name: f.name, path: f.path, caption: '' });
      else l.files.push({ id: uid('fi'), name: f.name, path: f.path, size: f.size });
    }
    if (files && files.length) save(p);
    return (files || []).length;
  },

  dropTarget(el, onFiles) {
    let depth = 0;
    el.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; e.preventDefault(); depth++; el.classList.add('drop-on'); });
    el.addEventListener('dragover', (e) => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
    el.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) el.classList.remove('drop-on'); });
    el.addEventListener('drop', (e) => { if (!hasFiles(e)) return; e.preventDefault(); e.stopPropagation(); depth = 0; el.classList.remove('drop-on'); onFiles(e.dataTransfer.files); });
  },

  /* ---------- Tous les lieux ---------- */
  list(body, p) {
    const open = (l) => App.go(`#/projet/${p.id}/lieux?l=${l.id}`);
    const create = () => { const l = newLocation(); p.locations.push(l); save(p); return l; };
    const go = (url) => Bridge.call('openURL', { url });
    const counts = LOC_STATUS.map((s) => [s, p.locations.filter((l) => l.status === s).length]).filter((x) => x[1]);
    const withAddr = p.locations.filter((l) => String(l.address || '').trim());
    let picking = false; const picked = [];
    const cmpBtn = h('button', { class: 'btn', html: icon('layers') + 'Comparer', title: 'Choisis 2 ou 3 lieux et compare-les côte à côte', onclick: () => { picking = !picking; picked.length = 0; drawCards(); } });
    body.append(h('div', { class: 'row wrap', style: { marginBottom: '16px' } },
      h('button', { class: 'btn primary', html: icon('plus') + 'Nouveau lieu', onclick: () => open(create()) }),
      h('span', { class: 'muted' }, p.locations.length ? counts.map(([s, n]) => `${n} ${s.toLowerCase()}`).join(' · ') : 'Glisse des photos de repérage n’importe où sur cette page.'),
      h('span', { class: 'spacer' }),
      p.locations.length > 1 ? cmpBtn : null,
      withAddr.length > 1 ? h('button', { class: 'btn', html: icon('right') + 'Parcours dans Google Maps', title: 'Tous les lieux dans l’ordre de la liste', onclick: () => go(GMaps.route(withAddr.map((l) => l.address))) }) : null,
      p.locations.length ? h('button', { class: 'btn', html: icon('printer') + 'Dossier de repérages (PDF)', onclick: () => Dossier.preview(p, ['reperages'], 'Repérages') }) : null));

    /* Carte de tous les lieux + trajets entre eux */
    const mapWrap = h('div', { class: 'loc-overview' });
    const drawOverview = async () => {
      mapWrap.innerHTML = '';
      if (!withAddr.length) return;
      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      mapWrap.append(h('div', { class: 'loc-map big' }, h('iframe', { src: GMaps.embedRoute(withAddr.map((l) => l.address)), loading: 'lazy', title: 'Carte Google Maps des lieux', referrerpolicy: 'no-referrer-when-downgrade', allowfullscreen: true })));
      if (withAddr.length > 1) mapWrap.append(h('div', { class: 'loc-legs' }, ...withAddr.map((l, i) => h('button', { class: 'loc-trip', title: 'Ouvrir la fiche', onclick: () => open(l) }, h('b', { class: 'loc-letter' }, letters[i] || '•'), h('span', null, l.name || 'Lieu sans nom')))));
      const pts = withAddr.filter((l) => Geo.ok(l));
      if (pts.length > 1) {
        const legs = h('div', { class: 'loc-legs' }, h('span', { class: 'dim' }, 'Trajets en voiture…'));
        mapWrap.append(legs);
        const t = await Geo.table(pts.map((l) => l.geo));
        legs.innerHTML = '';
        for (let i = 0; i < pts.length - 1; i++) legs.append(h('button', { class: 'loc-trip', title: 'Itinéraire dans Google Maps', onclick: () => go(GMaps.dir(pts[i + 1].address, 'driving', pts[i].address)) },
          h('b', null, `${pts[i].name || 'Lieu'} → ${pts[i + 1].name || 'Lieu'}`), h('span', null, Geo.dur(t.dur[i][i + 1])), h('small', null, Geo.dist(t.dist[i][i + 1]))));
        if (!t.exact) legs.append(h('small', { class: 'dim' }, 'Estimation à vol d’oiseau'));
      }
    };
    body.append(mapWrap);
    drawOverview();
    const missing = withAddr.filter((l) => !Geo.ok(l));
    if (missing.length) (async () => { let n = 0; for (const l of missing) { if (await Geo.geocode(l)) n++; } if (n) save(p); if (mapWrap.isConnected) { drawOverview(); drawCards(); } })();

    const grid = h('div', { class: 'loc-grid' });
    const cmpBar = h('div', { class: 'loc-cmpbar' });
    const drawCards = () => {
      grid.innerHTML = ''; cmpBar.innerHTML = '';
      cmpBtn.classList.toggle('dark', picking);
      if (picking) cmpBar.append(h('span', null, picked.length < 2 ? `Choisis 2 ou 3 lieux (${picked.length}/3)` : `${picked.length} lieux choisis`), h('span', { class: 'spacer' }),
        h('button', { class: 'btn sm ghost', onclick: () => { picking = false; picked.length = 0; drawCards(); } }, 'Annuler'),
        h('button', { class: 'btn sm primary', disabled: picked.length < 2, html: icon('layers') + 'Comparer', onclick: () => Views.lieux.compare(p, picked.slice(), () => App.rerender()) }));
      cmpBar.hidden = !picking;
      for (const l of p.locations) {
        const c = locCover(l), on = picked.includes(l);
        let sun = '';
        if (Geo.ok(l)) { const t = Sun.times(shootDayFor(p, l).date, l.geo.lat, l.geo.lon); if (t.rise) sun = `${Sun.hm(t.rise)} – ${Sun.hm(t.set)}`; }
        const click = () => { if (!picking) return open(l); if (on) picked.splice(picked.indexOf(l), 1); else if (picked.length < 3) picked.push(l); else toast('3 lieux maximum', 'Retire un lieu pour en choisir un autre.'); drawCards(); };
        const card = h('div', { class: 'loc-card' + (picking ? ' picking' : '') + (on ? ' picked' : ''), tabindex: 0, onclick: click, onkeydown: (e) => { if (e.key === 'Enter') click(); } },
          h('div', { class: 'loc-cover' + (c ? '' : ' empty') },
            c ? h('img', { src: Bridge.urlFor(c.path), alt: '', loading: 'lazy' }) : h('span', { html: icon('pin') }),
            h('span', { class: 'loc-status', style: { '--sc': LOC_COLOR[l.status] } }, l.status),
            picking ? h('span', { class: 'loc-pick', html: on ? icon('check') : '' }) : l.photos.length > 1 ? h('span', { class: 'loc-count', html: icon('image') + l.photos.length }) : null),
          h('div', { class: 'loc-body' },
            h('b', null, l.name || 'Lieu sans nom'),
            h('span', null, l.address || 'Adresse à compléter'),
            h('small', null, [sun ? '☀ ' + sun : '', locSequences(p, l).length ? 'Séq. ' + locSequences(p, l).map((q) => q.num).join(', ') : l.scenes ? 'Séq. ' + l.scenes : '', l.files.length ? l.files.length + ' doc.' : ''].filter(Boolean).join(' · '))));
        Views.lieux.dropTarget(card, async (files) => { if (await Views.lieux.addFiles(p, l, files)) App.rerender(); });
        grid.append(card);
      }
      const add = h('button', { class: 'loc-card loc-new', onclick: () => open(create()), html: `${icon('upload')}<b>Nouveau lieu</b><span>Clique, ou glisse des photos ici pour créer le lieu avec</span>` });
      Views.lieux.dropTarget(add, async (files) => { const l = create(); await Views.lieux.addFiles(p, l, files); open(l); });
      if (!picking) grid.append(add);
    };
    ensureSequences(p);
    drawCards();
    body.append(cmpBar, grid);

    // Un dépôt ailleurs sur la page crée aussi un lieu
    Views.lieux.dropTarget(body, async (files) => { const l = create(); await Views.lieux.addFiles(p, l, files); open(l); });
  },

  /* ---------- Comparer 2 ou 3 lieux ---------- */
  compare(p, locs, onDone) {
    const cell = (v) => (v ? h('div', { class: 'cmp-v', html: esc(v).replace(/\n/g, '<br>') }) : h('div', { class: 'cmp-v dim' }, '—'));
    const sunOf = (l) => {
      if (!Geo.ok(l)) return '';
      const d = shootDayFor(p, l), t = Sun.times(d.date, l.geo.lat, l.geo.lon);
      return t.rise ? `${fmt.date(d.date)}\nLever ${Sun.hm(t.rise)} · coucher ${Sun.hm(t.set)}\nLumière dorée ${Sun.hm(t.goldPm)} – ${Sun.hm(t.set)}` : '';
    };
    const rows = [
      ['Adresse', (l) => l.address], ['Soleil', sunOf], ['Accès', (l) => [l.transit, l.meet, l.access].filter(Boolean).join('\n')],
      ['Lumière', (l) => l.light], ['Contraintes', (l) => l.notes], ['Régie', (l) => l.parking],
      ['Contact', (l) => [l.contact, l.phone, l.email].filter(Boolean).join('\n')],
      ['Séquences', (l) => locSequences(p, l).map(seqLabel).join('\n') || l.scenes], ['Notes', (l) => l.info]];
    const grid = h('div', { class: 'cmp', style: { gridTemplateColumns: `120px repeat(${locs.length}, minmax(0, 1fr))` } });
    grid.append(h('div'));
    for (const l of locs) {
      const c = locCover(l);
      grid.append(h('div', { class: 'cmp-head' },
        h('div', { class: 'cmp-img' + (c ? '' : ' empty') }, c ? h('img', { src: Bridge.urlFor(c.path), alt: '' }) : h('span', { html: icon('pin') })),
        h('b', null, l.name || 'Lieu sans nom'), h('span', { class: 'loc-status', style: { '--sc': LOC_COLOR[l.status], position: 'static' } }, l.status),
        h('small', { class: 'dim' }, `${l.photos.length} photo${l.photos.length > 1 ? 's' : ''}`)));
    }
    for (const [label, fn] of rows) {
      const vals = locs.map(fn);
      if (!vals.some(Boolean)) continue;
      grid.append(h('div', { class: 'cmp-k' }, label), ...vals.map(cell));
    }
    grid.append(h('div'), ...locs.map((l) => h('div', { class: 'cmp-act' },
      h('button', { class: 'btn sm primary', html: icon('check') + 'Choisir ce lieu', onclick: () => { l.status = 'Validé'; for (const x of locs) if (x !== l && x.status !== 'Écarté') x.status = 'Option'; save(p); m.close(); toast('Lieu choisi', `${l.name || 'Le lieu'} passe en « Validé », les autres en option.`); onDone && onDone(); } }),
      h('button', { class: 'btn sm ghost', onclick: () => { m.close(); App.go(`#/projet/${p.id}/lieux?l=${l.id}`); } }, 'Ouvrir la fiche'))));
    const m = modal({ title: 'Comparer les lieux', size: 'xl', body: grid });
    return m;
  },

  /* Une photo du lieu devient le fond d'un plan au sol */
  toPlan(p, l, ph, anchor) {
    const use = (fp) => {
      fp.bg = { path: ph.path, name: ph.name || 'Photo du lieu', opacity: 0.5 };
      save(p); FloorPlan.focus(p, fp.id);
      toast('Photo posée en fond', `Plan « ${fp.name} »`);
      App.go(`#/projet/${p.id}/plans`);
    };
    popMenu(anchor, [
      ...p.floorplans.map((fp) => ({ label: `Fond de « ${fp.name} »${fp.bg && fp.bg.path ? ' (remplace)' : ''}`, icon: 'plan', run: () => use(fp) })),
      ...(p.floorplans.length ? ['-'] : []),
      { label: 'Nouveau plan au sol avec cette photo', icon: 'plus', run: () => { const fp = { id: uid('fp'), name: l.name || 'Plan ' + (p.floorplans.length + 1), scene: '', width: 10, height: 8, notes: '', items: [] }; p.floorplans.push(fp); use(fp); } }]);
  },

  /* ---------- Fiche d'un lieu ---------- */
  detail(body, p, l) {
    const ch = () => save(p);
    const back = () => App.go(`#/projet/${p.id}/lieux`);
    const title = h('input', { class: 'loc-title', placeholder: 'Nom du lieu (ex. Appartement de Léa, Café du port…)', value: l.name });
    title.addEventListener('input', () => { l.name = title.value; ch(); });
    const st = h('select', { class: 'cell loc-st', style: { '--sc': LOC_COLOR[l.status] } }, ...LOC_STATUS.map((s) => h('option', { value: s, selected: s === l.status }, s)));
    st.addEventListener('change', () => { l.status = st.value; st.style.setProperty('--sc', LOC_COLOR[l.status]); ch(); });
    body.append(h('div', { class: 'loc-head' },
      h('button', { class: 'btn sm ghost', html: icon('left') + 'Tous les lieux', onclick: back }),
      title, st,
      h('button', { class: 'btn sm', html: icon('printer') + 'Fiche PDF', onclick: () => Dossier.preview(p, ['reperages'], 'Repérage — ' + (l.name || 'lieu'), { locIds: [l.id] }) }),
      h('button', { class: 'btn sm icon ghost', title: 'Supprimer ce lieu', html: icon('trash'), onclick: async () => {
        if (await confirmBox(`Supprimer « ${l.name || 'ce lieu'} » ?`, 'La fiche, ses infos et la liste de ses photos sont retirées du projet. Les fichiers restent sur ton Mac.')) { p.locations.splice(p.locations.indexOf(l), 1); ch(); back(); }
      } })));

    const grid = h('div', { class: 'loc-detail' });
    const left = h('div'), right = h('div');
    grid.append(left, right); body.append(grid);

    /* Photos */
    const gallery = h('div', { class: 'loc-photos' });
    const drawPhotos = () => {
      gallery.innerHTML = '';
      if (!l.photos.length) gallery.append(h('div', { class: 'loc-drop' , html: `${icon('image')}<b>Glisse tes photos de repérage ici</b><span>Depuis le Finder ou Photos, ou colle-les avec ⌘V</span>` }));
      l.photos.forEach((ph, i) => {
        const cap = h('input', { class: 'loc-cap', placeholder: 'Légende (axe, heure, détail…)', value: ph.caption || '' });
        cap.addEventListener('input', () => { ph.caption = cap.value; ch(); });
        const isCover = locCover(l) === ph;
        gallery.append(h('figure', { class: 'loc-ph' + (isCover ? ' cover' : '') },
          h('img', { src: Bridge.urlFor(ph.path), alt: ph.caption || ph.name, loading: 'lazy', onclick: () => Views.lieux.lightbox(l, i) }),
          h('div', { class: 'tools' },
            h('button', { class: 'btn icon sm', title: isCover ? 'Photo de couverture' : 'Mettre en couverture', html: icon('star'), onclick: () => { l.cover = ph.id; ch(); drawPhotos(); } }),
            h('button', { class: 'btn icon sm', title: 'Utiliser comme fond d’un plan au sol', html: icon('plan'), onclick: (e) => Views.lieux.toPlan(p, l, ph, e.currentTarget) }),
            h('button', { class: 'btn icon sm', title: 'Retirer la photo', html: icon('trash'), onclick: () => { l.photos.splice(i, 1); if (l.cover === ph.id) l.cover = null; ch(); drawPhotos(); } })),
          isCover && l.photos.length > 1 ? h('span', { class: 'loc-badge' }, 'Couverture') : null,
          cap));
      });
    };
    const photoPanel = h('div', { class: 'panel' },
      h('div', { class: 'panel-head' }, h('h2', { class: 'sec', style: { margin: 0 } }, 'Photos'),
        h('div', { class: 'actions' }, h('button', { class: 'btn sm', html: icon('upload') + 'Ajouter des photos', onclick: async () => { if (await Views.lieux.pick(p, l, true)) drawPhotos(); } }))),
      gallery);
    left.append(photoPanel);
    drawPhotos();

    /* Documents & liens */
    const docs = h('div', { class: 'pill-list' });
    const drawDocs = () => {
      docs.innerHTML = '';
      if (!l.files.length && !l.links.length) docs.append(h('p', { class: 'dim', style: { margin: '4px 0' } }, 'Plan d’accès, devis du lieu, autorisation signée, annonce, vidéo de repérage… glisse-les ici.'));
      l.files.forEach((f, i) => docs.append(h('div', { class: 'pill-row' },
        h('span', { class: 'tile sm round', style: { '--tc': 'var(--c-sand)' }, html: icon('file') }),
        h('div', { class: 'grow', style: { cursor: 'pointer' }, onclick: () => Bridge.call('open', { path: f.path }) }, h('b', null, f.name), h('small', null, f.size ? fmt.size(f.size) : 'Fichier')),
        h('button', { class: 'btn icon sm ghost', title: 'Retirer', html: icon('trash'), onclick: () => { l.files.splice(i, 1); ch(); drawDocs(); } }))));
      l.links.forEach((k, i) => docs.append(h('div', { class: 'pill-row' },
        h('span', { class: 'tile sm round', style: { '--tc': 'var(--c-blue)' }, html: icon('link') }),
        h('div', { class: 'grow', style: { cursor: 'pointer' }, onclick: () => Bridge.call('openURL', { url: k.url }) }, h('b', null, k.title || domainOf(k.url) || k.url), h('small', null, k.url)),
        h('button', { class: 'btn icon sm ghost', title: 'Retirer', html: icon('trash'), onclick: () => { l.links.splice(i, 1); ch(); drawDocs(); } }))));
    };
    left.append(h('div', { class: 'panel', style: { marginTop: '18px' } },
      h('div', { class: 'panel-head' }, h('h2', { class: 'sec', style: { margin: 0 } }, 'Documents & liens'),
        h('div', { class: 'actions' },
          h('button', { class: 'btn sm', html: icon('file') + 'Ajouter un fichier', onclick: async () => { if (await Views.lieux.pick(p, l, false)) { drawDocs(); drawPhotos(); } } }),
          h('button', { class: 'btn sm', html: icon('link') + 'Ajouter un lien', onclick: async () => {
            const v = await formModal({ title: 'Lien', fields: [{ key: 'url', label: 'Adresse (URL)', full: true, required: true, placeholder: 'https://… (annonce, Street View, site du lieu)' }, { key: 'title', label: 'Titre', full: true }] });
            if (v) { l.links.push({ id: uid('k'), url: v.url, title: v.title || '' }); ch(); drawDocs(); }
          } }))),
      docs));
    drawDocs();

    /* Carte Google Maps + comment y accéder */
    const mapBox = h('div', { class: 'loc-map' });
    const drawMap = () => {
      mapBox.innerHTML = '';
      const a = String(l.address || '').trim();
      if (!a) { mapBox.append(h('div', { class: 'loc-map-empty', html: `${icon('pin')}<b>Ajoute l’adresse</b><span>La carte Google Maps s’affiche ici.</span>` })); return; }
      mapBox.append(h('iframe', { src: GMaps.embed(a), loading: 'lazy', title: 'Carte Google Maps', referrerpolicy: 'no-referrer-when-downgrade', allowfullscreen: true }));
    };
    const go = (url) => Bridge.call('openURL', { url });
    const mapBtns = h('div', { class: 'loc-map-btns' });
    const drawBtns = () => {
      mapBtns.innerHTML = '';
      const a = String(l.address || '').trim();
      if (!a) return;
      mapBtns.append(...[
        h('button', { class: 'btn sm', html: icon('external') + 'Ouvrir dans Google Maps', onclick: () => go(GMaps.open(a)) }),
        h('button', { class: 'btn sm', html: icon('right') + 'Itinéraire', onclick: (e) => popMenu(e.currentTarget, GMaps.MODES.map(([m, label, ic]) => ({ label, icon: ic, run: () => go(GMaps.dir(a, m)) }))) }),
        Geo.ok(l) ? h('button', { class: 'btn sm', html: icon('eye') + 'Street View', onclick: () => go(GMaps.street(l.geo)) }) : null,
        h('span', { class: 'spacer' }),
        h('button', { class: 'btn sm ghost', html: icon('copy') + 'Copier l’accès', title: 'Texte prêt à coller dans un message à l’équipe', onclick: async () => { try { await navigator.clipboard.writeText(locAccessText(l)); toast('Accès copié', 'Colle-le dans ton message à l’équipe.'); } catch { toast('Copie impossible', '', 'err'); } } })].filter(Boolean));
    };
    const addr = input(l, 'address', { placeholder: 'Numéro, rue, ville' }, ch);
    const refreshGeo = debounce(async () => { drawMap(); drawBtns(); drawSun(); drawTrips(); if (await Geo.geocode(l)) { save(p); drawBtns(); drawSun(); drawTrips(); } }, 900);
    addr.addEventListener('input', refreshGeo);
    const acc = h('div', { class: 'form-grid c2' });
    const addA = (label, key, o = {}, cls = '') => acc.append(field(label, input(l, key, o, ch), cls));
    addA('Transports en commun', 'transit', { type: 'textarea', rows: 2, placeholder: 'Métro, bus, gare la plus proche, temps à pied…' });
    addA('Point de rendez-vous', 'meet', { type: 'textarea', rows: 2, placeholder: 'Ex. devant l’entrée côté cour, à 8 h' });
    addA('Entrer sur place', 'access', { type: 'textarea', rows: 2, placeholder: 'Digicode, étage, clés, horaires autorisés, voisinage…' }, 'full');
    addA('Stationnement & régie', 'parking', { type: 'textarea', rows: 2, placeholder: 'Où garer le camion, loges, toilettes…' }, 'full');
    const trips = h('div', { class: 'loc-trips' });
    const drawTrips = async () => {
      trips.innerHTML = '';
      const others = p.locations.filter((x) => x !== l && Geo.ok(x));
      if (!Geo.ok(l) || !others.length) return;
      trips.append(h('div', { class: 'loc-sub' }, 'Depuis les autres lieux du projet'));
      const list = h('div', { class: 'loc-trip-list' }, h('span', { class: 'dim', style: { fontSize: '12.5px' } }, 'Calcul des trajets…'));
      trips.append(list);
      const t = await Geo.table([l.geo, ...others.map((x) => x.geo)]);
      list.innerHTML = '';
      others.forEach((x, i) => list.append(h('button', { class: 'loc-trip', title: 'Voir l’itinéraire dans Google Maps', onclick: () => go(GMaps.dir(l.address, 'driving', x.address)) },
        h('b', null, x.name || 'Lieu sans nom'), h('span', null, Geo.dur(t.dur[i + 1][0])), h('small', null, Geo.dist(t.dist[i + 1][0])))));
      if (!t.exact) list.append(h('small', { class: 'dim' }, 'Estimation à vol d’oiseau (service de trajets injoignable).'));
    };
    right.append(h('div', { class: 'panel' },
      h('h2', { class: 'sec', style: { marginTop: 0 } }, 'Carte & accès'),
      field('Adresse', addr, 'full'), mapBox, mapBtns,
      h('div', { class: 'loc-sub' }, 'Comment y accéder'), acc, trips));

    /* Soleil, calculé tout seul */
    const sunBox = h('div');
    const drawSun = () => { sunBox.innerHTML = ''; sunBox.append(sunCard(p, l, drawSun)); };
    right.append(h('div', { class: 'panel', style: { marginTop: '18px' } }, h('h2', { class: 'sec', style: { marginTop: 0 } }, 'Soleil'), sunBox));

    /* Séquences tournées ici */
    const seqBox = h('div');
    const drawSeqs = () => {
      seqBox.innerHTML = '';
      if (!l.name) { seqBox.append(h('p', { class: 'dim', style: { margin: 0, fontSize: '13px' } }, 'Nomme le lieu pour le relier au découpage.')); return; }
      const mine = locSequences(p, l);
      const wrap = h('div', { class: 'loc-seqs' });
      for (const sq of mine) {
        const n = p.shots.filter((s) => s.scene === sq.num).length;
        wrap.append(h('button', { class: 'seq-chip', onclick: () => App.go(`#/projet/${p.id}/decoupage?s=${sq.id}`) }, h('b', null, sq.num), h('span', null, sq.name || 'Sans nom'), h('small', null, `${n} plan${n > 1 ? 's' : ''}`)));
      }
      if (!mine.length) wrap.append(h('span', { class: 'dim', style: { fontSize: '13px' } }, 'Aucune séquence pour l’instant.'));
      const free = p.sequences.filter((sq) => !mine.includes(sq));
      if (free.length) {
        const sel = h('select', { class: 'seq-sel' }, h('option', { value: '' }, 'Tourner une séquence ici…'), ...free.map((sq) => h('option', { value: sq.id }, seqLabel(sq))));
        sel.addEventListener('change', () => { const sq = p.sequences.find((x) => x.id === sel.value); if (!sq) return; sq.place = l.name; for (const s of p.shots) if (s.scene === sq.num) s.place = l.name; ch(); drawSeqs(); });
        wrap.append(sel);
      }
      seqBox.append(wrap);
    };
    ensureSequences(p);
    title.addEventListener('input', debounce(drawSeqs, 500));
    right.append(h('div', { class: 'panel', style: { marginTop: '18px' } }, h('h2', { class: 'sec', style: { marginTop: 0 } }, 'Dans le découpage'), seqBox));

    /* Infos */
    const f = h('div', { class: 'form-grid c2' });
    const add = (label, key, o = {}, cls = '') => f.append(field(label, input(l, key, o, ch), cls));
    add('Repéré le', 'scoutDate', { type: 'date' }); add('Contact', 'contact');
    add('Téléphone', 'phone', { type: 'tel' }); add('Mail', 'email', { type: 'email' });
    add('Lumière', 'light', { type: 'textarea', rows: 2, placeholder: 'Orientation, fenêtres, occultation possible…' }, 'full');
    add('Électricité, son, contraintes', 'notes', { type: 'textarea', rows: 2, placeholder: 'Prises, puissance dispo, bruit de fond, hauteur sous plafond…' }, 'full');
    add('Notes libres', 'info', { type: 'textarea', rows: 5, placeholder: 'Impressions, idées de plans, points à vérifier au prochain passage…' }, 'full');
    right.append(h('div', { class: 'panel', style: { marginTop: '18px' } }, h('h2', { class: 'sec', style: { marginTop: 0 } }, 'Infos'), f));
    drawMap(); drawBtns(); drawSun(); drawTrips(); drawSeqs();
    if (l.address && !Geo.ok(l)) Geo.geocode(l).then((g) => { if (g) { save(p); drawBtns(); drawSun(); drawTrips(); } });

    /* Glisser-déposer et coller */
    Views.lieux.dropTarget(body, async (files) => { if (await Views.lieux.addFiles(p, l, files)) { drawPhotos(); drawDocs(); } });
    const onPaste = async (e) => {
      const files = Array.from((e.clipboardData && e.clipboardData.files) || []);
      if (!files.length) return;
      e.preventDefault();
      const named = files.map((x, i) => (x.name && x.name !== 'image.png' ? x : new File([x], `capture-${Date.now()}-${i}.png`, { type: x.type || 'image/png' })));
      if (await Views.lieux.addFiles(p, l, named)) { drawPhotos(); drawDocs(); }
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  },

  lightbox(l, start) {
    let i = start;
    const img = h('img', { class: 'lb-img' });
    const cap = h('p', { class: 'lb-cap' });
    const draw = () => { const ph = l.photos[i]; img.src = Bridge.urlFor(ph.path); cap.textContent = `${i + 1}/${l.photos.length}${ph.caption ? ' — ' + ph.caption : ''}`; };
    const go = (d) => { i = (i + d + l.photos.length) % l.photos.length; draw(); };
    const m = modal({ title: l.name || 'Repérage', size: 'xl', body: h('div', { class: 'lb' }, img, cap),
      foot: [h('button', { class: 'btn', html: icon('left') + 'Précédente', onclick: () => go(-1) }), h('button', { class: 'btn', html: 'Suivante' + icon('right'), onclick: () => go(1) })],
      onClose: () => document.removeEventListener('keydown', key) });
    const key = (e) => { if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); };
    document.addEventListener('keydown', key);
    draw();
    return m;
  }
};

function hasFiles(e) { return e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files'); }
function safeFolder(s) { return String(s || 'Projet').replace(/[\/:]/g, '-').trim().slice(0, 80) || 'Projet'; }

/* Séquences du découpage tournées dans ce lieu (décor = nom du lieu) */
function locSequences(p, l) {
  const clean = (x) => norm(x).replace(/\(.*?\)/g, ' ').replace(/[«»"'’.,;:!?-]/g, ' ').replace(/\s+/g, ' ').trim();
  const n = clean(l.name);
  if (!n || !Array.isArray(p.sequences)) return [];
  // même nom, ou l'un commence par l'autre (« Bar » ↔ « Bar Le Comptoir »)
  return p.sequences.filter((sq) => { const d = clean(sq.place); return d && (d === n || n.startsWith(d + ' ') || d.startsWith(n + ' ')); });
}
/* Texte d'accès prêt à envoyer à l'équipe */
function locAccessText(l) {
  return [l.name, l.address, l.transit && 'Transports : ' + l.transit, l.meet && 'Rendez-vous : ' + l.meet, l.access && 'Sur place : ' + l.access, l.parking && 'Stationnement : ' + l.parking, l.address && 'Itinéraire : ' + GMaps.dir(l.address)].filter(Boolean).join('\n');
}

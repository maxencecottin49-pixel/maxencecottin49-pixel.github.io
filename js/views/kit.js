/* Plateau — Fiche matériel du projet : catalogue pro à cocher, kits proposés, codes d'inventaire et étiquettes */
'use strict';

/* Préfixes d'inventaire, comme sur une liste de loueur : CAM-A, OPT-01, LUM-01… */
const KIT_CATS = [
  ['Caméra', 'CAM', 'camera', 'orange'], ['Optiques', 'OPT', 'eye', 'violet'], ['Lumière', 'LUM', 'bulb', 'yellow'], ['Modificateurs', 'MOD', 'layers', 'sand'],
  ['Machinerie', 'MAC', 'grip', 'blue'], ['Stabilisation', 'STB', 'rotate', 'pink'], ['Son', 'SON', 'mic', 'green'], ['Monitoring', 'MON', 'video', 'lime'],
  ['Énergie', 'NRG', 'bulb', 'orange'], ['Data / DIT', 'DAT', 'box', 'blue'], ['Régie', 'REG', 'clipboard', 'sand'], ['Autre', 'DIV', 'tag', 'violet']
];
const kitCat = (c) => KIT_CATS.find((x) => x[0] === c) || KIT_CATS[KIT_CATS.length - 1];

/* Catalogue : références courantes en tournage léger. Specs données à titre indicatif, à vérifier selon la version louée. */
const KIT_CATALOG = [
  // Caméras
  { k: 'fx3', cat: 'Caméra', brand: 'Sony', model: 'FX3', spec: 'Cinema Line · plein format · 4K 120p · S-Log3 · double ISO' },
  { k: 'a7s3', cat: 'Caméra', brand: 'Sony', model: 'α7S III', spec: 'Plein format 12 MP · 4K 120p · 10 bits 4:2:2 · S-Log3' },
  { k: 'a7iii', cat: 'Caméra', brand: 'Sony', model: 'α7 III', spec: 'Plein format 24 MP · 4K 30p · caméra B / photo plateau' },
  { k: 'fx30', cat: 'Caméra', brand: 'Sony', model: 'FX30', spec: 'Super 35 · 4K 120p · S-Log3 · double ISO' },
  { k: 'fx6', cat: 'Caméra', brand: 'Sony', model: 'FX6', spec: 'Plein format · 4K 120p · ND variable intégré · XLR' },
  { k: 'bmpcc6k', cat: 'Caméra', brand: 'Blackmagic', model: 'Pocket Cinema Camera 6K Pro', spec: 'Super 35 · Blackmagic RAW · ND intégrés' },
  // Optiques
  { k: '2470gm', cat: 'Optiques', brand: 'Sony', model: 'FE 24-70 mm f/2.8 GM II', spec: 'Zoom standard polyvalent · monture E' },
  { k: '1635gm', cat: 'Optiques', brand: 'Sony', model: 'FE 16-35 mm f/2.8 GM II', spec: 'Grand-angle · décors serrés, plans larges' },
  { k: '35gm', cat: 'Optiques', brand: 'Sony', model: 'FE 35 mm f/1.4 GM', spec: 'Focale fixe lumineuse · plans d’ensemble' },
  { k: '50gm', cat: 'Optiques', brand: 'Sony', model: 'FE 50 mm f/1.2 GM', spec: 'Focale fixe · faible profondeur de champ' },
  { k: '85gm', cat: 'Optiques', brand: 'Sony', model: 'FE 85 mm f/1.4 GM II', spec: 'Portrait · gros plans, interviews' },
  { k: 'sig1835', cat: 'Optiques', brand: 'Sigma', model: '18-35 mm f/1.8 DC HSM Art', spec: 'Zoom lumineux Super 35 (avec bague)' },
  { k: 'ndvar', cat: 'Optiques', brand: 'PolarPro / K&F', model: 'Filtre ND variable 2-5 IL (82 mm)', spec: 'Garder l’obturateur à 180° en extérieur' },
  { k: 'bpm', cat: 'Optiques', brand: 'Tiffen', model: 'Black Pro-Mist 1/4 (82 mm)', spec: 'Diffusion · adoucit les hautes lumières' },
  // Lumière
  { k: 'forza300', cat: 'Lumière', brand: 'Nanlite', model: 'Forza 300 II', spec: 'COB LED · 5600 K · monture Bowens · source principale' },
  { k: 'forza60', cat: 'Lumière', brand: 'Nanlite', model: 'Forza 60 II', spec: 'COB LED compacte · 5600 K · secteur ou batteries NP-F' },
  { k: 'amaran200', cat: 'Lumière', brand: 'Aputure', model: 'amaran 200x S', spec: 'COB LED bicolore 2700-6500 K · monture Bowens' },
  { k: 'panel', cat: 'Lumière', brand: 'Nanlite', model: 'Panneau LED bicolore', spec: 'Source douce 3200-5600 K · débouchage, fond' },
  { k: 'pavotube', cat: 'Lumière', brand: 'Nanlite', model: 'PavoTube II 15C', spec: 'Tube RGBWW 60 cm · effets, ambiance, décor' },
  { k: 'minette', cat: 'Lumière', brand: 'Aputure', model: 'Minette LED (MC)', spec: 'Petite LED RGB de poche · aimantée · appoint, reflets' },
  // Modificateurs
  { k: 'sbsmall', cat: 'Modificateurs', brand: 'Nanlite', model: 'Petite softbox 60 cm + grille', spec: 'Parabolique · Bowens/FM · lumière douce et dirigée' },
  { k: 'sbbig', cat: 'Modificateurs', brand: 'Nanlite', model: 'Grande softbox 120 cm + grille', spec: 'Parabolique · Bowens · visage, plans larges' },
  { k: 'lantern', cat: 'Modificateurs', brand: 'Nanlite', model: 'Lanterne 90 cm', spec: 'Boule chinoise · lumière enveloppante à 360°' },
  { k: 'refl', cat: 'Modificateurs', brand: 'Lastolite', model: 'Réflecteur 5-en-1 110 cm', spec: 'Or, argent, blanc, noir, diffuseur' },
  { k: 'frame', cat: 'Modificateurs', brand: 'Générique', model: 'Cadre de diffusion 1,2 × 1,2 m', spec: 'Toile ¼ / ½ / pleine · adoucir le soleil' },
  { k: 'flags', cat: 'Modificateurs', brand: 'Matthews', model: 'Drapeau noir 45 × 60 cm', spec: 'Couper, contraster, éviter les flares' },
  // Machinerie
  { k: 'tripodvid', cat: 'Machinerie', brand: 'Sachtler', model: 'Trépied caméra Flowtech + tête fluide', spec: 'Tête vidéo · panoramiques fluides · cam A' },
  { k: 'tripodlight', cat: 'Machinerie', brand: 'Manfrotto', model: 'Trépied cam léger 504X / befree', spec: 'Tête fluide compacte · cam B, plans fixes' },
  { k: 'cstand', cat: 'Machinerie', brand: 'Avenger', model: 'C-stand 40" + bras + rotule', spec: 'Pied de plateau · lumière, drapeau, perche' },
  { k: 'lstand', cat: 'Machinerie', brand: 'Manfrotto', model: 'Pied de lumière 1004BAC', spec: 'Pied léger empilable · jusqu’à ~3,6 m' },
  { k: 'sand', cat: 'Machinerie', brand: 'Générique', model: 'Sacs de sable 7 kg', spec: 'Lester chaque pied · sécurité plateau' },
  { k: 'slider', cat: 'Machinerie', brand: 'Edelkrone / iFootage', model: 'Slider 80 cm', spec: 'Petits travellings, révélations' },
  { k: 'magic', cat: 'Machinerie', brand: 'Manfrotto', model: 'Bras magique + Super Clamp', spec: 'Fixer moniteur, LED, caméra partout' },
  // Stabilisation
  { k: 'ronin', cat: 'Stabilisation', brand: 'DJI', model: 'Ronin RS 3 Pro', spec: 'Stabilisateur 3 axes · charge ~4,5 kg · FX3 / α7' },
  { k: 'roninmini', cat: 'Stabilisation', brand: 'DJI', model: 'Ronin RS 3 Mini', spec: 'Stabilisateur 3 axes léger · hybrides compacts' },
  { k: 'easyrig', cat: 'Stabilisation', brand: 'Easyrig', model: 'Minimax', spec: 'Harnais de soutien · longues prises épaule / gimbal' },
  // Son
  { k: 'mke600', cat: 'Son', brand: 'Sennheiser', model: 'MKE 600 + suspension + bonnette', spec: 'Micro canon · dialogues, ambiance' },
  { k: 'perche', cat: 'Son', brand: 'K-Tek / Rode', model: 'Perche carbone 3 m + câble XLR', spec: 'Placer le micro au plus près, hors champ' },
  { k: 'wpro', cat: 'Son', brand: 'Rode', model: 'Wireless PRO (2 émetteurs)', spec: 'Kit HF cravates · enregistrement 32 bits interne' },
  { k: 'zoomf3', cat: 'Son', brand: 'Zoom', model: 'F3', spec: 'Enregistreur 32 bits flottants · 2 XLR · timecode' },
  { k: 'mdr7506', cat: 'Son', brand: 'Sony', model: 'MDR-7506', spec: 'Casque fermé de monitoring' },
  // Monitoring
  { k: 'ninjav', cat: 'Monitoring', brand: 'Atomos', model: 'Ninja V', spec: 'Moniteur-enregistreur 5" · ProRes / ProRes RAW' },
  { k: 'mon7', cat: 'Monitoring', brand: 'Portkeys / Feelworld', model: 'Moniteur 7" haute luminosité', spec: 'LUT, peaking, faux couleurs · retour réalisation' },
  { k: 'hollyland', cat: 'Monitoring', brand: 'Hollyland', model: 'Mars 400S Pro', spec: 'Transmission vidéo HF · retour client / réal' },
  // Énergie
  { k: 'npfz', cat: 'Énergie', brand: 'Sony', model: 'Batteries NP-FZ100', spec: 'FX3, α7S III, α7 III · prévoir 4 par boîtier' },
  { k: 'npf', cat: 'Énergie', brand: 'Générique', model: 'Batteries NP-F970', spec: 'Forza 60, moniteurs, accessoires' },
  { k: 'vmount', cat: 'Énergie', brand: 'Core SWX / IDX', model: 'Batteries V-mount 150 Wh + chargeur', spec: 'Autonomie lumière et caméra sans secteur' },
  { k: 'power', cat: 'Énergie', brand: 'Générique', model: 'Rallonges 16 A + multiprises', spec: 'Distribution électrique plateau' },
  // Data
  { k: 'cfa', cat: 'Data / DIT', brand: 'Sony', model: 'Cartes CFexpress Type A 160 Go', spec: 'FX3 / α7S III · 4K 120p, S&Q' },
  { k: 'sdv90', cat: 'Data / DIT', brand: 'SanDisk / Sony', model: 'Cartes SD V90 128 Go', spec: 'Débits élevés · caméra B, enregistreurs' },
  { k: 'ssd', cat: 'Data / DIT', brand: 'Samsung', model: 'SSD T7 Shield 2 To', spec: 'Rushes + sauvegarde · règle des deux copies' },
  { k: 'reader', cat: 'Data / DIT', brand: 'ProGrade / Sony', model: 'Lecteur CFexpress A / SD', spec: 'Déchargement rapide sur le plateau' },
  // Régie
  { k: 'gaffer', cat: 'Régie', brand: 'Générique', model: 'Gaffer, gélatines CTO/CTB, pinces', spec: 'Consommables qui manquent toujours le jour J' },
  { k: 'cases', cat: 'Régie', brand: 'Peli / Générique', model: 'Valises de transport', spec: 'Protéger et identifier le parc' }
];

/* Kits proposés : un clic coche toute une configuration */
const KIT_PRESETS = [
  { k: 'interview', name: 'Interview 2 caméras', desc: 'Champ / contrechamp, lumière douce, son propre', items: { fx3: 1, a7s3: 1, '2470gm': 1, '85gm': 1, tripodvid: 1, tripodlight: 1, forza300: 1, sbbig: 1, panel: 1, cstand: 2, sand: 2, mke600: 1, perche: 1, wpro: 1, zoomf3: 1, mdr7506: 1, npfz: 6, cfa: 2, ssd: 2 } },
  { k: 'clip', name: 'Clip / fiction légère', desc: 'Fixes lumineuses, gimbal, ambiances couleur', items: { fx3: 1, '35gm': 1, '50gm': 1, '85gm': 1, ronin: 1, forza300: 1, sbbig: 1, forza60: 1, sbsmall: 1, pavotube: 2, minette: 2, cstand: 3, sand: 3, ndvar: 1, bpm: 1, mon7: 1, hollyland: 1, npfz: 4, vmount: 2, cfa: 2, ssd: 2 } },
  { k: 'run', name: 'Run & gun', desc: 'Léger, rapide, autonome sur batteries', items: { a7s3: 1, '2470gm': 1, roninmini: 1, forza60: 1, minette: 1, wpro: 1, ndvar: 1, npfz: 4, npf: 2, cfa: 2, reader: 1 } }
];

const Kit = {
  filter: '', cat: '', view: 'fiche',
  /* Code d'inventaire suivant : caméras en lettres (CAM-A, CAM-B), le reste numéroté */
  nextCode(p, cat) {
    const pre = kitCat(cat)[1];
    const used = new Set(p.equipment.map((x) => x.code).filter(Boolean));
    if (pre === 'CAM') { for (let i = 0; i < 26; i++) { const c = 'CAM-' + String.fromCharCode(65 + i); if (!used.has(c)) return c; } }
    for (let i = 1; i < 999; i++) { const c = pre + '-' + String(i).padStart(2, '0'); if (!used.has(c)) return c; }
    return pre;
  },
  ensureCodes(p) { let ch = false; for (const x of p.equipment) if (!x.code) { x.code = Kit.nextCode(p, x.category); ch = true; } return ch; },
  lineFor(p, k) { return p.equipment.find((x) => x.catKey === k); },
  add(p, it, qty = 1) {
    const ex = Kit.lineFor(p, it.k); if (ex) { ex.qty = (Number(ex.qty) || 0) + qty; return ex; }
    const row = { id: uid('e'), catKey: it.k, category: it.cat, brand: it.brand, model: it.model, spec: it.spec, name: `${it.brand} ${it.model}`, qty, source: 'Perso', supplier: '', cost: '', checked: false, notes: '' };
    row.code = Kit.nextCode(p, it.cat);
    p.equipment.push(row); return row;
  },
  removeLine(p, row) { p.equipment.splice(p.equipment.indexOf(row), 1); },
  applyPreset(p, ps) {
    let n = 0;
    for (const [k, q] of Object.entries(ps.items)) { const it = KIT_CATALOG.find((x) => x.k === k); if (!it) continue; if (!Kit.lineFor(p, k)) { Kit.add(p, it, q); n++; } }
    save(p); App.rerender(); toast('Kit « ' + ps.name + ' » ajouté', n ? `${n} référence${n > 1 ? 's' : ''} ajoutée${n > 1 ? 's' : ''}` : 'Déjà tout dans la fiche');
  },
  async custom(p, row) {
    const v = await formModal({ title: row ? 'Modifier la ligne' : 'Ajouter un article', okLabel: row ? 'Enregistrer' : 'Ajouter', tile: `<span class="tile round" style="--tc:var(--c-yellow)">${icon('box')}</span>`,
      fields: [{ key: 'brand', label: 'Marque', placeholder: 'Ex. Aputure' }, { key: 'model', label: 'Modèle', required: true, placeholder: 'Ex. Nova P300c' },
        { key: 'category', label: 'Catégorie', type: 'select', options: KIT_CATS.map((c) => c[0]) }, { key: 'qty', label: 'Quantité', type: 'number', min: 1 },
        { key: 'spec', label: 'Caractéristiques', full: true, placeholder: 'Ex. Panneau RGBWW 360 W' },
        { key: 'source', label: 'Provenance', type: 'select', options: ['Perso', 'Location', 'Prêt', 'Production', 'À acheter'] }, { key: 'supplier', label: 'Loueur / fournisseur' },
        { key: 'serial', label: 'N° de série', placeholder: 'Ex. 5012345' }, { key: 'cost', label: 'Coût location (€)', type: 'number' }, { key: 'notes', label: 'Notes', type: 'textarea', rows: 2, full: true }],
      values: row ? { ...row } : { category: Kit.cat || 'Caméra', qty: 1, source: 'Perso' } });
    if (!v) return;
    v.name = [v.brand, v.model].filter(Boolean).join(' ');
    if (row) { const catChanged = row.category !== v.category; Object.assign(row, v); if (catChanged) row.code = Kit.nextCode(p, v.category); }
    else p.equipment.push(Object.assign({ id: uid('e'), checked: false, code: Kit.nextCode(p, v.category) }, v));
    save(p); App.rerender();
  },

  render(body, p) {
    if (Kit.ensureCodes(p)) save(p);
    const ro = typeof Versioning !== 'undefined' && Versioning.space === 'projet';
    const pieces = sum(p.equipment, (x) => Number(x.qty) || 0), ready = p.equipment.filter((x) => x.checked).length;
    const seg = h('div', { class: 'seg' }, ...[['fiche', 'Fiche'], ['tableau', 'Tableau']].map(([k, l]) => h('button', { class: Kit.view === k ? 'on' : '', onclick: () => { Kit.view = k; App.rerender(); } }, l)));
    body.append(h('div', { class: 'kit-head' },
      h('div', null, h('h2', null, 'Fiche matériel'), h('p', { class: 'muted' }, `${p.equipment.length} référence${p.equipment.length > 1 ? 's' : ''} · ${pieces} pièce${pieces > 1 ? 's' : ''} · ${ready}/${p.equipment.length} prêtes`)),
      h('span', { class: 'spacer' }), seg,
      h('button', { class: 'btn sm', html: icon('tag') + 'Étiquettes', title: 'Imprimer une étiquette par pièce (code, modèle, projet)', onclick: () => Dossier.preview(p, ['etiquettes'], 'Étiquettes matériel') }),
      h('button', { class: 'btn sm', html: icon('printer') + 'Liste de chargement', onclick: () => Dossier.preview(p, ['materiel'], 'Liste du matériel') }),
      h('button', { class: 'btn sm', html: icon('mail') + 'Demander un devis', onclick: () => Views.mail.compose({ projectId: p.id, template: 'tpl-loueur', attachDocs: [{ sections: ['materiel'], title: 'Liste du matériel' }] }) })));
    if (Kit.view === 'tableau') return Kit.table(body, p);
    const wrap = h('div', { class: 'kit' + (ro ? ' ro' : '') });
    if (!ro) wrap.append(Kit.catalog(p));
    wrap.append(Kit.sheet(p, ro));
    body.append(wrap);
  },

  catalog(p) {
    const box = h('div', { class: 'kit-cat' });
    box.append(h('div', { class: 'kit-presets' }, h('small', null, 'Kits proposés'),
      h('div', { class: 'kit-ps' }, ...KIT_PRESETS.map((ps) => h('button', { class: 'kit-preset', onclick: () => Kit.applyPreset(p, ps) }, h('b', null, ps.name), h('span', null, ps.desc), h('em', null, Object.keys(ps.items).length + ' réf.'))))));
    const q = h('input', { class: 'input', type: 'search', placeholder: 'Rechercher une référence (FX3, softbox, Ronin…)', value: Kit.filter });
    const chips = h('div', { class: 'kit-chips' }, h('button', { class: Kit.cat ? '' : 'on', onclick: () => { Kit.cat = ''; draw(); paintChips(); } }, 'Tout'),
      ...KIT_CATS.filter((c) => KIT_CATALOG.some((x) => x.cat === c[0])).map(([c, , , col]) => h('button', { 'data-c': c, style: { '--kc': colorVar(col) }, onclick: () => { Kit.cat = c; draw(); paintChips(); } }, c)));
    const paintChips = () => chips.querySelectorAll('button').forEach((b) => b.classList.toggle('on', (b.dataset.c || '') === Kit.cat));
    paintChips();
    const grid = h('div', { class: 'kit-grid' });
    const draw = () => {
      grid.innerHTML = '';
      const f = norm(Kit.filter);
      const items = KIT_CATALOG.filter((x) => (!Kit.cat || x.cat === Kit.cat) && (!f || norm(`${x.brand} ${x.model} ${x.spec} ${x.cat}`).includes(f)));
      let last = '';
      for (const it of items) {
        if (!Kit.cat && it.cat !== last) { last = it.cat; grid.append(h('div', { class: 'kit-sec' }, it.cat)); }
        const line = Kit.lineFor(p, it.k), [, , ic, col] = kitCat(it.cat);
        const card = h('div', { class: 'kit-item' + (line ? ' on' : ''), style: { '--kc': colorVar(col) }, role: 'button', tabindex: 0,
          onclick: () => { if (line) Kit.removeLine(p, line); else Kit.add(p, it); save(p); App.rerender(); } },
          h('span', { class: 'kit-ic', html: icon(line ? 'check' : ic) }),
          h('div', { class: 'kit-txt' }, h('small', null, it.brand), h('b', null, it.model), h('span', null, it.spec)),
          line ? h('div', { class: 'kit-qty', onclick: (e) => e.stopPropagation() },
            h('button', { title: 'Moins', onclick: () => { line.qty = Math.max(1, (Number(line.qty) || 1) - 1); save(p); App.rerender(); } }, '−'), h('span', null, String(line.qty || 1)),
            h('button', { title: 'Plus', onclick: () => { line.qty = (Number(line.qty) || 1) + 1; save(p); App.rerender(); } }, '+')) : null);
        grid.append(card);
      }
      if (!items.length) grid.append(h('p', { class: 'muted' }, 'Aucune référence. Ajoute-la en article perso.'));
    };
    q.addEventListener('input', () => { Kit.filter = q.value; draw(); });
    draw();
    box.append(h('div', { class: 'kit-tools' }, q, h('button', { class: 'btn sm', html: icon('plus') + 'Article perso', onclick: () => Kit.custom(p) })), chips, grid);
    return box;
  },

  sheet(p, ro) {
    const box = h('div', { class: 'kit-sheet' });
    box.append(h('div', { class: 'kit-sheet-h' }, h('b', null, p.title), h('span', null, 'Liste matériel · ' + fmt.dateLong(new Date()))));
    if (!p.equipment.length) { box.append(h('p', { class: 'muted', style: { padding: '18px 4px' } }, ro ? 'Aucun matériel listé.' : 'Coche des références dans le catalogue ou choisis un kit proposé.')); return box; }
    for (const [c, , ic, col] of KIT_CATS) {
      const rows = p.equipment.filter((x) => kitCat(x.category)[0] === c); if (!rows.length) continue;
      box.append(h('div', { class: 'kit-grp', style: { '--kc': colorVar(col) } }, h('span', { html: icon(ic) }), c, h('em', null, String(sum(rows, (x) => Number(x.qty) || 0)))));
      for (const r of rows.sort((a, b) => String(a.code).localeCompare(String(b.code)))) {
        const ck = h('input', { type: 'checkbox', title: 'Prêt / chargé' }); ck.checked = !!r.checked; ck.onchange = () => { r.checked = ck.checked; save(p); row.classList.toggle('ok', ck.checked); };
        const src = h('select', { class: 'kit-src', title: 'Provenance' }, ...['Perso', 'Location', 'Prêt', 'Production', 'À acheter'].map((s) => h('option', { value: s }, s))); src.value = r.source || 'Perso';
        src.onchange = () => { r.source = src.value; save(p); };
        const row = h('div', { class: 'kit-row' + (r.checked ? ' ok' : '') },
          h('label', { class: 'kit-ck' }, ck),
          h('span', { class: 'kit-code', style: { '--kc': colorVar(col) } }, r.code || '—'),
          h('div', { class: 'kit-name', onclick: () => { if (!ro) Kit.custom(p, r); } }, h('b', null, r.model || r.name), h('small', null, [r.brand, r.serial ? 'S/N ' + r.serial : '', r.supplier].filter(Boolean).join(' · '))),
          h('span', { class: 'kit-x' }, '× ' + (r.qty || 1)), src,
          ro ? null : h('button', { class: 'kit-rm', title: 'Retirer de la fiche', html: icon('x'), onclick: () => { Kit.removeLine(p, r); save(p); App.rerender(); } }));
        box.append(row);
      }
    }
    return box;
  },

  table(body, p) {
    body.append(Grid({
      rows: p.equipment, onChange: () => save(p), addLabel: 'Ajouter du matériel', csvName: slugify(p.title) + '-materiel',
      rowClass: (r) => (r.checked ? 'is-ok' : ''),
      footer: (r) => `${r.filter((x) => x.checked).length}/${r.length} prêts · Location ${fmt.money(sum(r, (x) => (Number(x.cost) || 0)))}`,
      newRow: () => { const last = p.equipment[p.equipment.length - 1]; const cat = last ? last.category : 'Caméra'; return { id: uid('e'), category: cat, code: Kit.nextCode(p, cat), name: '', qty: 1, source: 'Perso', supplier: '', cost: '', checked: false, notes: '' }; },
      columns: [{ key: 'checked', label: 'Prêt', type: 'check', width: 50 }, { key: 'code', label: 'Code', width: 80 }, { key: 'category', label: 'Catégorie', type: 'select', options: KIT_CATS.map((c) => c[0]), width: 130 }, { key: 'name', label: 'Matériel', width: 240 }, { key: 'qty', label: 'Qté', type: 'number', width: 60 },
        { key: 'source', label: 'Provenance', type: 'select', options: ['Perso', 'Location', 'Prêt', 'Production', 'À acheter'], width: 120 }, { key: 'supplier', label: 'Loueur / fournisseur', width: 160 }, { key: 'serial', label: 'N° série', width: 110 }, { key: 'cost', label: 'Coût (€)', type: 'number', width: 90 }, { key: 'notes', label: 'Notes', type: 'textarea', width: 200 }]
    }));
  }
};

/* Plateau — Matériel : ton parc et ce qu'il te reste à acquérir */
'use strict';

const WISH_PRIOS = ['Essentiel', 'Utile', 'Bonus'];
const PRIO_COLOR = { Essentiel: 'var(--rec)', Utile: 'var(--warn)', Bonus: 'var(--text-3)' };
const WISH_HOW = ['Neuf', 'Occasion', 'Louer d’abord'];
const GEAR_STATES = ['Très bon', 'Bon', 'Usé', 'En réparation', 'Prêté'];

/* Liste de départ : un kit de tournage autonome, du plus urgent au confort. Budgets indicatifs (fin 2026), à vérifier. */
function starterWishlist() {
  const W = (priority, category, name, why, budget, how = 'Neuf', qty = 1) => ({ id: uid('w'), acquired: false, priority, category, name, why, qty, budget, how, link: '', notes: '' });
  return [
    W('Essentiel', 'Caméra', 'Cartes mémoire rapides (V90 ou CFexpress selon le boîtier)', 'Tenir les débits élevés (10 bits, ProRes, RAW) sans coupure', 90, 'Neuf', 2),
    W('Essentiel', 'Caméra', 'Batteries supplémentaires + chargeur double', 'Une journée de tournage complète sans prise', 45, 'Neuf', 3),
    W('Essentiel', 'Optiques', 'Filtre ND variable (ou kit ND fixes) + bagues d’adaptation', 'Garder l’obturateur à 180° et ouvrir en plein jour', 120),
    W('Essentiel', 'Son', 'Micro canon hypercardioïde + suspension + bonnette poilue', 'Dialogues propres en intérieur comme en extérieur', 350),
    W('Essentiel', 'Son', 'Perche télescopique carbone + câble XLR', 'Placer le micro au plus près, hors champ', 150),
    W('Essentiel', 'Son', 'Enregistreur 32 bits flottants, 2 entrées XLR', 'Son séparé sans risque de saturation', 250),
    W('Essentiel', 'Son', 'Casque fermé de monitoring', 'Entendre les défauts au tournage, pas au montage', 100),
    W('Essentiel', 'Lumière', 'Projecteur LED COB 100–200 W bicolore + softbox', 'Source principale douce et réglable', 400),
    W('Essentiel', 'Lumière', 'Réflecteur 5-en-1 + drapeau noir', 'Déboucher, couper, contrôler la lumière à petit prix', 60),
    W('Essentiel', 'Machinerie', 'Pieds lumière + sacs de sable', 'Sécuriser chaque source', 50, 'Neuf', 3),
    W('Essentiel', 'Machinerie', 'Trépied vidéo à tête fluide', 'Panoramiques et plans fixes stables', 300, 'Occasion'),
    W('Essentiel', 'Data / DIT', 'SSD externes 2 To (rushes + sauvegarde)', 'Règle du double : jamais une seule copie des rushes', 150, 'Neuf', 2),
    W('Essentiel', 'Data / DIT', 'Lecteur de cartes rapide', 'Décharger vite sur le plateau', 50),
    W('Essentiel', 'Régie', 'Consommables : gaffer, gélatines CTO/CTB, pinces à linge', 'Ce qui manque toujours le jour J', 60),
    W('Utile', 'Caméra', 'Moniteur de retour 5–7" (LUT, peaking, faux couleurs)', 'Juger la mise au point et l’exposition', 300),
    W('Utile', 'Caméra', 'Cage + poignée supérieure', 'Fixer moniteur, micro et accessoires', 120),
    W('Utile', 'Optiques', 'Focale fixe lumineuse 35 ou 50 mm (f/1.4–1.8)', 'Faible profondeur de champ et basse lumière', 350, 'Occasion'),
    W('Utile', 'Son', 'Kit micros-cravates sans fil (2 émetteurs)', 'Interviews et dialogues en plan large', 300),
    W('Utile', 'Lumière', 'Tubes LED RGB', 'Couleur, ambiance, effets pratiques', 125, 'Neuf', 2),
    W('Utile', 'Machinerie', 'Stabilisateur (gimbal) adapté au poids du boîtier', 'Plans en mouvement fluides', 400, 'Occasion'),
    W('Utile', 'Machinerie', 'Kit grip : pinces, rotules, bras magique', 'Fixer une caméra ou une lumière n’importe où', 80),
    W('Utile', 'Post-prod', 'Sonde de calibration d’écran', 'Étalonner sur un écran juste', 200),
    W('Utile', 'Post-prod', 'Enceintes ou casque de mixage de référence', 'Un mixage qui sonne partout', 300),
    W('Utile', 'Post-prod', 'Licence d’étalonnage / montage « Studio »', 'Réduction de bruit, 10 bits, outils avancés', 300),
    W('Utile', 'Régie', 'Valise ou sac de transport rembourré', 'Protéger le kit en déplacement', 150),
    W('Bonus', 'Optiques', 'Filtre de diffusion (type « mist » 1/8 ou 1/4)', 'Adoucir les hautes lumières, rendu plus cinéma', 100),
    W('Bonus', 'Machinerie', 'Slider ou mini-dolly', 'Petits travellings en espace réduit', 200, 'Louer d’abord'),
    W('Bonus', 'Lumière', 'Second projecteur COB (contre-jour / décor)', 'Éclairage en trois points complet', 300, 'Louer d’abord'),
    W('Bonus', 'Caméra', 'Transmission vidéo sans fil', 'Retour image pour la réalisation et le client', 400, 'Louer d’abord')
  ];
}

Views.gear = {
  tab: 'wish',
  render(view) {
    const page = h('div', { class: 'page' });
    const tab = Views.gear.tab, W = DB.wishlist, G = DB.gear;
    const seg = h('div', { class: 'seg' }, ...[['wish', `À acquérir · ${W.filter((x) => !x.acquired).length}`], ['owned', `Mon matériel · ${G.length}`]].map(([k, l]) => h('button', { class: tab === k ? 'on' : '', onclick: () => { Views.gear.tab = k; App.rerender(); } }, l)));
    page.append(h('div', { class: 'page-head' },
      h('div', null, h('h1', { class: 'page-title' }, 'Matériel'), h('p', { class: 'page-sub' }, tab === 'wish' ? 'Ce qu’il te manque, par priorité. Les budgets sont indicatifs : vérifie les prix avant d’acheter.' : 'Ton parc : numéros de série, valeur et état. Utile pour l’assurance et pour remplir le matériel d’un projet.')),
      h('div', { class: 'actions' }, seg)));
    if (tab === 'wish') Views.gear.wish(page); else Views.gear.owned(page);
    view.append(page);
  },

  cost: (arr) => sum(arr, (x) => (Number(x.budget) || 0) * (Number(x.qty) || 1)),

  wish(page) {
    const W = DB.wishlist;
    const kpis = h('div', { class: 'gear-kpis' });
    const drawK = () => {
      const left = W.filter((x) => !x.acquired);
      kpis.innerHTML = `
        <div><b>${fmt.money(Views.gear.cost(left.filter((x) => x.priority === 'Essentiel')))}</b><span>pour l’essentiel restant</span></div>
        <div><b>${fmt.money(Views.gear.cost(left))}</b><span>pour toute la liste</span></div>
        <div><b>${W.length - left.length}/${W.length}</b><span>déjà acquis</span></div>`;
    };
    drawK(); page.append(kpis);

    // matériel marqué « À acheter » dans les projets et absent de la liste
    const known = new Set(W.map((x) => norm(x.name)));
    const spotted = [];
    for (const p of DB.projects) for (const e of p.equipment) if (e.source === 'À acheter' && e.name && !known.has(norm(e.name))) { known.add(norm(e.name)); spotted.push({ e, p }); }
    if (spotted.length) {
      const box = h('div', { class: 'panel', style: { marginBottom: '16px' } }, h('div', { class: 'panel-head' }, h('h3', { class: 'sub' }, 'Repéré dans tes projets'), h('span', { class: 'dim', style: { marginLeft: '8px', fontSize: '12px' } }, 'Marqué « À acheter » dans un onglet Matériel')));
      for (const { e, p } of spotted) box.append(h('div', { class: 'set-row' }, h('span', null, h('b', null, e.name), h('small', null, `${e.category} · ${p.title}`)),
        h('button', { class: 'btn sm', html: icon('plus') + 'Ajouter', onclick: () => { W.push({ id: uid('w'), acquired: false, priority: 'Utile', category: e.category || 'Autre', name: e.name, why: 'Pour « ' + p.title + ' »', qty: e.qty || 1, budget: e.cost || '', how: 'Neuf', link: '', notes: e.notes || '' }); save(); App.rerender(); } })));
      page.append(box);
    }

    page.append(h('div', { class: 'row wrap', style: { marginBottom: '12px', gap: '8px' } },
      h('span', { class: 'muted', style: { fontSize: '13px' } }, 'Coche « Acquis » : l’objet rejoint Mon matériel.'), h('span', { class: 'spacer' }),
      h('button', { class: 'btn sm', html: icon('list') + 'Trier par priorité', onclick: () => { W.sort((a, b) => (a.acquired - b.acquired) || WISH_PRIOS.indexOf(a.priority) - WISH_PRIOS.indexOf(b.priority) || String(a.category).localeCompare(b.category)); save(); App.rerender(); } }),
      W.length ? null : h('button', { class: 'btn sm', html: icon('plus') + 'Liste de départ', onclick: () => { W.push(...starterWishlist()); save(); App.rerender(); } })));

    page.append(Grid({
      rows: W, addLabel: 'Ajouter un objet', csvName: 'materiel-a-acquerir', empty: 'Rien à acquérir. Ajoute un objet ou reprends la liste de départ.',
      rowClass: (r) => (r.acquired ? 'is-ok' : ''),
      onChange: (row, key) => {
        if (key === 'acquired') {
          if (row.acquired && !row.gearId) { const g = { id: uid('g'), category: row.category, name: row.name, qty: row.qty || 1, serial: '', bought: isoDate(new Date()), value: row.budget || '', state: 'Très bon', notes: '' }; DB.gear.push(g); row.gearId = g.id; toast('Ajouté à Mon matériel', row.name); }
          else if (!row.acquired && row.gearId) { DB.gear = DB.gear.filter((g) => g.id !== row.gearId); row.gearId = ''; }
        }
        save(); drawK();
      },
      footer: (r) => { const left = r.filter((x) => !x.acquired); return `${left.length} à acquérir · ${fmt.money(Views.gear.cost(left))} restant`; },
      newRow: () => ({ id: uid('w'), acquired: false, priority: 'Utile', category: 'Caméra', name: '', why: '', qty: 1, budget: '', how: 'Neuf', link: '', notes: '' }),
      columns: [
        { key: 'acquired', label: 'Acquis', type: 'check', width: 60 },
        { key: 'priority', label: 'Priorité', type: 'select', options: WISH_PRIOS, width: 110, color: (v) => PRIO_COLOR[v] },
        { key: 'category', label: 'Catégorie', type: 'select', options: GEAR_CATS, width: 130 },
        { key: 'name', label: 'Matériel', width: 280 },
        { key: 'why', label: 'Pour quoi faire', type: 'textarea', width: 240 },
        { key: 'qty', label: 'Qté', type: 'number', width: 60 },
        { key: 'budget', label: 'Budget unit. (€)', type: 'number', width: 110 },
        { key: 'how', label: 'Achat', type: 'select', options: WISH_HOW, width: 130 },
        { key: 'link', label: 'Lien', type: 'url', width: 160, placeholder: 'https://' },
        { key: 'notes', label: 'Notes', type: 'textarea', width: 200 }
      ]
    }));
  },

  owned(page) {
    const G = DB.gear;
    page.append(Grid({
      rows: G, onChange: () => save(), addLabel: 'Ajouter du matériel', csvName: 'mon-materiel', empty: 'Ton parc est vide. Ajoute ce que tu possèdes, ou coche « Acquis » dans la liste à acquérir.',
      footer: (r) => `${sum(r, (x) => Number(x.qty) || 1)} objets · valeur ${fmt.money(sum(r, (x) => (Number(x.value) || 0) * (Number(x.qty) || 1)))}`,
      newRow: () => { const last = G[G.length - 1]; return { id: uid('g'), category: last ? last.category : 'Caméra', name: '', qty: 1, serial: '', bought: '', value: '', state: 'Très bon', notes: '' }; },
      columns: [
        { key: 'category', label: 'Catégorie', type: 'select', options: GEAR_CATS, width: 130 },
        { key: 'name', label: 'Matériel', width: 280 },
        { key: 'qty', label: 'Qté', type: 'number', width: 60 },
        { key: 'serial', label: 'N° de série', width: 150 },
        { key: 'bought', label: 'Acheté le', type: 'date', width: 140 },
        { key: 'value', label: 'Valeur (€)', type: 'number', width: 100 },
        { key: 'state', label: 'État', type: 'select', options: GEAR_STATES, width: 130 },
        { key: 'notes', label: 'Notes', type: 'textarea', width: 220 }
      ]
    }));
  },

  /* Ajoute des objets de ton parc au matériel d'un projet */
  pickInto(p, done) {
    if (!DB.gear.length) { toast('Ton parc est vide', 'Ajoute ton matériel dans l’onglet Matériel.'); return; }
    const chosen = new Set();
    const list = h('div', { class: 'gear-pick' });
    for (const cat of GEAR_CATS) {
      const items = DB.gear.filter((g) => g.category === cat); if (!items.length) continue;
      list.append(h('h4', null, cat));
      for (const g of items) {
        const already = p.equipment.some((e) => e.gearId === g.id);
        const cb = h('input', { type: 'checkbox' }); cb.disabled = already;
        cb.addEventListener('change', () => (cb.checked ? chosen.add(g) : chosen.delete(g)));
        list.append(h('label', { class: 'check' }, cb, g.name + (g.qty > 1 ? ` ×${g.qty}` : '') + (already ? ' (déjà dans le projet)' : '')));
      }
    }
    const m = modal({ title: 'Depuis mon matériel', body: list, foot: [h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Annuler'), h('button', { class: 'btn primary', onclick: () => {
      for (const g of chosen) p.equipment.push({ id: uid('e'), gearId: g.id, category: g.category, name: g.name, qty: g.qty || 1, source: 'Perso', supplier: '', cost: '', checked: false, notes: g.serial ? 'N° ' + g.serial : '' });
      save(p); m.close(); toast(`${chosen.size} objet${chosen.size > 1 ? 's' : ''} ajouté${chosen.size > 1 ? 's' : ''}`); done && done();
    } }, 'Ajouter au projet')] });
  }
};

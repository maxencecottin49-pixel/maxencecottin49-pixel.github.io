/* Plateau — Matos : ton parc et ce qu'il te reste à acquérir */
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

/* Horizon d'achat : maintenant ou plus tard */
const WISH_WHEN = [['now', 'Maintenant'], ['later', 'Plus tard']];
const Gear = {
  migrate(db) {
    for (const w of db.wishlist || []) { if (!w.when) w.when = w.priority === 'Essentiel' ? 'now' : 'later'; Gear.sort(w, 'budget'); if (w.offers) w.offers = w.offers.filter((o) => o.price > 0); if (w.pv !== 2 && typeof Match !== 'undefined') { const s = w.link && !/thomann|camara|studiosport|neewer|hollyland/.test(w.link); if (s) w.src = w.link; if (w.name && (w.name.length > 60 || /^[A-Z]{4,} [A-Z]{4,}/.test(w.name))) w.name = Match.tidy(w.name); } }
    for (const g of db.gear || []) Gear.sort(g, 'value');
  },
  /* Un prix tapé dans la case du lien va dans la case du prix ; un lien perd ses codes publicitaires */
  sort(o, k) { const l = String(o.link || '').trim(); if (!l) return; if (/^\d[\d\s.,]*(€|eur|euros)?$/i.test(l)) { if (!Number(o[k])) o[k] = Shop.num(l); o.link = ''; } else if (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(l)) o.link = 'https://' + l; if (/^https?:/.test(o.link)) o.link = Shop.tidyURL(o.link); },
  paid: (l) => sum(l, (g) => (Number(g.value) || 0) * (Number(g.qty) || 1)),
  /* Prix retenu pour une envie : le neuf le moins cher, ou l'occasion si tu l'as choisie */
  now: (o) => (o.how === 'Occasion' && !o.own && o.occ && o.occ.price ? { price: o.occ.price, cur: '€', old: true } : { price: Number(o.budget) || 0, cur: o.cur }),
  cost: (l) => sum(l, (x) => Gear.now(x).price * (Number(x.qty) || 1)),
  /* Photo : fichier choisi, collé, ou prise sur la page de la boutique */
  async setPhoto(o, r) { o.photo = r.path; await Bridge.hydrate([r.path]); o.thumb = await Bridge.call('imageDataURL', { path: r.path, max: 420 }); save(); },
  /* Ce qu'une page de boutique dit d'elle-même : nom, photo, prix, stock */
  read(html, url) {
    const doc = new DOMParser().parseFromString(html, 'text/html'), $1 = (s) => doc.querySelector(s), tx = (s) => { const e = $1(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, host = domainOf(url);
    const meta = (...n) => { for (const k of n) { const m = $1(`meta[property="${k}"],meta[name="${k}"],meta[itemprop="${k}"]`); if (m && m.content) return m.content.trim(); } return ''; };
    const o = { name: meta('og:title', 'twitter:title') || (doc.title || '').trim(), image: meta('og:image:secure_url', 'og:image', 'twitter:image'), price: '', cur: '', stock: true };
    if (/(^|\.)amazon\./.test(host)) {
      o.name = tx('#productTitle') || o.name; const im = $1('#landingImage'); if (im) o.image = im.getAttribute('data-old-hires') || im.getAttribute('src') || o.image;
      for (const s of ['#corePriceDisplay_desktop_feature_div .priceToPay', '#corePrice_feature_div .a-price', '#corePrice_desktop .a-price', '#corePriceDisplay_desktop_feature_div .a-price:not(.a-text-price)', '#apex_desktop .a-price:not(.a-text-price)']) { const e = $1(s); if (!e) continue; const w = e.querySelector('.a-price-whole'), v = w ? w.textContent.replace(/\D/g, '') + '.' + ((e.querySelector('.a-price-fraction') || {}).textContent || '0').replace(/\D/g, '') : (e.querySelector('.a-offscreen') || {}).textContent; if (Shop.num(v)) { o.price = v; o.cur = 'EUR'; break; } }
      o.stock = !/indisponible|unavailable/i.test(tx('#availability'));
    } else {
      /* Une page cite aussi des produits voisins : on garde celui qui porte le nom de la page */
      const P = [], walk = (x) => { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) return x.forEach(walk); if (/^Product(Group)?$/.test([].concat(x['@type'])[0])) P.push(x); Object.values(x).forEach(walk); };
      doc.querySelectorAll('script[type="application/ld+json"]').forEach((s) => { try { walk(JSON.parse(s.textContent.replace(/[\u0000-\u001f]+/g, ' '))); } catch { /* */ } });
      const T = norm(tx('h1') || o.name).split(/\W+/).filter((w) => w.length > 1), near = (x) => { const n = norm(x.name).split(/\W+/); return T.filter((w) => n.includes(w)).length / Math.max(1, T.length) + (x.offers ? 0.1 : 0); }, x = P.map((p) => [near(p), p]).sort((a, b) => b[0] - a[0])[0], p = x && x[1];
      if (p) { o.name = p.name || o.name; if (!o.image && p.image) { const i = [].concat(p.image)[0]; o.image = (i && (i.url || i.contentUrl)) || i; } const f = [].concat(p.offers || [])[0]; if (f) { o.price = f.price || f.lowPrice || (f.priceSpecification && [].concat(f.priceSpecification)[0].price) || ''; o.cur = f.priceCurrency || (f.priceSpecification && [].concat(f.priceSpecification)[0].priceCurrency) || ''; if (/OutOfStock|Discontinued|SoldOut/i.test(String(f.availability))) o.stock = false; } }
      if (!Shop.num(o.price)) { const e = $1('[itemprop="price"]'); o.price = meta('product:price:amount', 'og:price:amount') || (e && (e.getAttribute('content') || e.textContent)) || ''; o.cur = meta('product:price:currency', 'og:price:currency', 'priceCurrency') || o.cur; }
    }
    const n = Shop.num(o.price); o.price = n > 0 && (!o.cur || /EUR|€/.test(o.cur)) ? n : '';
    o.name = String(o.name || '').replace(/\s*[|–—-]\s*(amazon|fnac|darty|thomann|digit-photo|miss numerique|boulanger|ldlc|leboncoin|mpb|camara|studiosport).*$/i, '').replace(/^amazon\.fr\s*:\s*/i, '').trim().slice(0, 160);
    try { if (o.image) o.image = new URL(o.image, url).href; } catch { o.image = ''; }
    return o;
  },
  async fromLink(url) {
    const html = Bridge.native ? (await Bridge.call('linkInfo', { url: Shop.tidyURL(url) })).html : '';
    if (!html || html.length < 400) throw new Error('Cette boutique bloque la lecture automatique. Remplis à la main.');
    return Gear.read(html, url);
  }
};

/* Neuf ou occasion : les deux prix les plus bas, on touche celui qu'on vise */
function wishBuy(o) {
  const O = (o.offers || []).filter((x) => x.price > 0), b = O.slice().sort((a, c) => a.price - c.price)[0], old = o.how === 'Occasion', u = o.occ || {}, neuf = Number(o.budget) || 0;
  const seg = (on, label, price, sub, run) => h('button', { class: 'mt-b' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: run }, h('small', null, label), h('b', { class: 'num' }, price), h('span', null, sub));
  const pick = (how) => { o.how = how; save(); App.rerender(); };
  return h('div', { class: 'mt-buy' },
    seg(!old, 'Neuf', neuf ? (o.seen || o.own ? '' : '≈ ') + Shop.money(neuf, o.cur) : 'Pas trouvé', o.own ? 'ton prix' : b ? b.shop : neuf ? '' : 'à choisir', () => (neuf || !Bridge.native ? pick('Neuf') : Shop.sheet(true, o.when, o.name, o))),
    seg(old, 'Occasion', u.price ? 'dès ' + fmt.money(u.price) : 'Annonces', u.price ? u.shop : 'à regarder', (e) => (u.price ? pick('Occasion') : Shop.menu(o, e.currentTarget, true))));
}
function wishInfo(o) {
  const N = (o.offers || []).filter((x) => x.price > 0).length, U = ((o.occ || {}).list || []).length, d = o.seen ? fmt.dayMonth(o.seen) : '', p = Number(o.budget) || 0, df = o.was && p ? Math.round(p - o.was) : 0;
  if (!p && o.miss) return h('span', { class: 'mt-s' }, 'Pas de prix neuf sûr en boutique.');
  if (!N) return null; return h('span', { class: 'mt-s' }, `${N} boutique${N > 1 ? 's' : ''}${U ? ` et ${U} occasion${U > 1 ? 's' : ''}` : ''}, vu le ${d}`, Math.abs(df) >= 1 ? h('b', { class: df < 0 ? 'down' : 'up' }, (df < 0 ? '−' : '+') + fmt.money(Math.abs(df))) : null);
}
function gearCard(o, wish) {
  const price = wish ? Gear.now(o).price : Number(o.value) || 0, q = Number(o.qty) || 1;
  return h('article', { class: 'mt-card' + (wish ? ' wish' : '') },
    h('button', { class: 'mt-pic', title: 'Modifier', onclick: () => gearEdit(o, wish) }, o.thumb ? h('img', { src: o.thumb, alt: '', loading: 'lazy' }) : h('span', { html: icon('camera') + '<small>Ajouter une photo</small>' })),
    h('button', { class: 'mt-t', onclick: () => gearEdit(o, wish) }, h('b', null, o.name || 'Sans nom'), h('small', null, [o.category, q > 1 ? '×' + q : '', wish ? (q > 1 && price ? Shop.money(price * q, Gear.now(o).cur) + ' en tout' : '') : o.state].filter(Boolean).join(', ')), wish && o.why ? h('span', { class: 'mt-w' }, o.why) : null, o.busy ? h('span', { class: 'mt-w' }, 'Je cherche le prix…') : wish ? wishInfo(o) : o.neuf && o.neuf.price ? h('span', { class: 'mt-s' }, 'Neuf : ' + fmt.money(o.neuf.price) + ' chez ' + o.neuf.shop + (o.occ && o.occ.price ? ', occasion dès ' + fmt.money(o.occ.price) : '')) : null),
    wish && !o.busy ? wishBuy(o) : null,
    h('div', { class: 'mt-p' }, wish ? null : price ? h('strong', { class: 'num' }, fmt.money(price * q)) : o.busy ? h('span') : h('button', { class: 'mt-miss', onclick: () => gearEdit(o, wish, 'price') }, 'Prix d’achat ?'),
      wish ? h('span', { class: 'mt-a' }, h('button', { class: 'btn sm', html: 'Où l’acheter' + icon('down'), onclick: (e) => Shop.menu(o, e.currentTarget) }), !o.busy && Bridge.native ? h('button', { class: 'btn icon sm ghost', title: price ? 'Ce n’est pas le bon ? Choisir un autre produit' : 'Chercher ce produit', html: icon('search'), onclick: () => Shop.sheet(true, o.when, o.name, o) }) : null,
        h('button', { class: 'btn icon sm ghost', title: o.when === 'now' ? 'Mettre à plus tard' : 'Mettre à maintenant', html: icon(o.when === 'now' ? 'right' : 'left'), onclick: () => { o.when = o.when === 'now' ? 'later' : 'now'; save(); App.rerender(); } }),
        h('button', { class: 'btn icon sm ghost', title: 'Je l’ai acheté', html: icon('check'), onclick: () => gearBought(o) })) : null));
}
async function gearBought(w) {
  const v = await formModal({ title: 'Acheté', okLabel: 'Ajouter à mon matos', values: { value: Gear.now(w).price || '', bought: isoDate(new Date()) }, fields: [{ key: 'value', label: 'Prix payé, à l’unité (€)', type: 'number', full: true }, { key: 'bought', label: 'Date d’achat', type: 'date', full: true }] });
  if (!v) return;
  DB.gear.unshift({ id: uid('g'), category: w.category, name: w.name, qty: w.qty || 1, serial: '', bought: v.bought, value: v.value, state: 'Très bon', notes: w.notes || '', link: w.link || '', photo: w.photo || '', thumb: w.thumb || '' });
  DB.wishlist.splice(DB.wishlist.indexOf(w), 1); save(); App.rerender(); toast('Ajouté à ton matos', w.name);
}
function gearEdit(o, wish, focus, seed = '') {
  const isNew = !o, d = Object.assign(wish ? { id: uid('w'), acquired: false, priority: 'Utile', when: Views.gear.when || 'now', category: 'Caméra', name: seed, why: '', qty: 1, budget: '', how: 'Neuf', link: '', notes: '' } : { id: uid('g'), category: 'Caméra', name: seed, qty: 1, serial: '', bought: '', value: '', state: 'Très bon', notes: '', link: '' }, o ? clone(o) : {});
  const pic = h('button', { class: 'mt-pic big', type: 'button', title: 'Choisir une photo' }), form = h('div', { class: 'form-grid' });
  const drawPic = () => { pic.innerHTML = ''; pic.append(d.thumb ? h('img', { src: d.thumb, alt: '' }) : h('span', { html: icon('camera') + '<small>Choisir ou coller une photo</small>' })); };
  const take = async (r) => { try { await Gear.setPhoto(d, r); drawPic(); } catch (e) { toast('Photo impossible', e.message, 'err'); } };
  pic.addEventListener('click', async () => { const fs = await Bridge.call('importFiles', { category: 'Image', accept: 'image/*' }).catch(() => []); if (fs && fs[0]) take(Bridge.native ? await Bridge.call('storeCopy', { path: fs[0].path, folder: '@Matos' }) : fs[0]); });
  const price = wish ? 'budget' : 'value';
  const draw = () => {
    form.innerHTML = '';
    const F = (label, k, opt = {}, cls = '') => { const el = input(d, k, opt); if (focus === 'price' && k === price) setTimeout(() => el.focus(), 60); form.append(field(label, el, cls)); };
    F('Nom', 'name', { placeholder: 'Sony A7 III' }, 'full'); F(wish ? 'Prix (€)' : 'Prix payé (€)', price, { type: 'number', min: 0, step: '0.01' }); F('Quantité', 'qty', { type: 'number', min: 1 });
    F('Catégorie', 'category', { type: 'select', options: GEAR_CATS });
    if (wish) { F('Pour quand', 'when', { type: 'select', options: WISH_WHEN }); F('Achat', 'how', { type: 'select', options: WISH_HOW }); F('Pour quoi faire', 'why', {}, 'full'); }
    else { F('État', 'state', { type: 'select', options: GEAR_STATES }); F('Acheté le', 'bought', { type: 'date' }); F('N° de série', 'serial'); }
    F('Notes', 'notes', { type: 'textarea', rows: 2 }, 'full');
  };
  const link = h('input', { class: 'input', type: 'url', value: d.link || '', placeholder: 'Lien de la boutique (facultatif)' }), get = h('button', { class: 'btn', type: 'button' }, 'Remplir depuis le lien'), seek = Bridge.native ? h('button', { class: 'btn', type: 'button', html: icon('search') + 'Chercher', title: 'Chercher ce produit en boutique', onclick: () => { m.close(); Shop.sheet(wish, d.when, d.name, isNew ? null : o); } }) : null;
  link.addEventListener('input', () => { d.link = link.value.trim(); }); link.addEventListener('change', () => { const had = d[price]; Gear.sort(d, price); link.value = d.link; if (d[price] !== had) { draw(); toast('C’était un prix', 'Je l’ai mis dans la case du prix.'); } if (wish && d.link) d.src = d.link; });
  get.addEventListener('click', async () => {
    if (!/^https?:\/\//.test(d.link || '')) { toast('Colle d’abord un lien', '', 'err'); link.focus(); return; }
    get.disabled = true; get.textContent = 'Lecture…';
    try { const r = await Gear.fromLink(d.link); if (!d.name) d.name = Match.tidy(r.name); if (r.price) { if (wish) d[price] = r.price; else d.neuf = { price: r.price, shop: domainOf(d.link), url: d.link, d: isoDate(new Date()) }; } draw(); if (r.image && !d.thumb) await take(await Bridge.call('webImage', { url: r.image, folder: '@Matos', name: slugify(d.name || 'photo') })); toast('Rempli depuis la boutique', r.price ? (wish ? 'Prix affiché : ' : 'Neuf aujourd’hui : ') + fmt.money(r.price) : 'Prix non affiché par la boutique : ajoute-le.'); }
    catch (e) { toast('Lecture impossible', e.message, 'err'); }
    get.disabled = false; get.textContent = 'Remplir depuis le lien';
  });
  drawPic(); draw();
  const L = wish ? DB.wishlist : DB.gear;
  const m = modal({ title: isNew ? (wish ? 'Ajouter à la wishlist' : 'Ajouter du matos') : 'Modifier', size: 'lg', body: h('div', { class: 'mt-edit' }, h('div', null, pic), h('div', null, h('div', { class: 'mt-link' }, link, get, seek), form)),
    foot: [isNew ? null : h('button', { class: 'btn ghost danger', onclick: async () => { if (await confirmBox('Retirer « ' + o.name + ' » ?', 'La fiche, son prix et sa photo disparaissent de Plateau.', 'Retirer')) { L.splice(L.indexOf(o), 1); save(); m.close(); App.rerender(); } } }, 'Retirer'), h('span', { class: 'spacer' }), h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Annuler'),
      h('button', { class: 'btn primary', onclick: () => { if (!d.name.trim()) { toast('Donne-lui un nom', '', 'err'); return; } Gear.sort(d, price); if (wish && +d.budget !== +((o || {}).budget || 0)) { d.own = Number(d.budget) ? 1 : 0; d.cur = '€'; delete d.was; } if (wish && !isNew && o.name !== d.name) delete d.miss, delete d.occ, delete o.occ, d.pv = d.own ? 2 : 1; if (isNew) L.unshift(d); else { for (const k of ['was', 'miss']) if (!(k in d)) delete o[k]; Object.assign(o, d); } save(); m.close(); App.rerender(); } }, 'Enregistrer')].filter(Boolean) });
  m.el.addEventListener('paste', async (e) => { const f = [...(e.clipboardData.files || [])].find((x) => /^image\//.test(x.type)); if (f) { e.preventDefault(); take(await storeDroppedFile(f, '@Matos')); } });
}

Views.gear = {
  tab: 'owned', when: 'now', cat: '',
  render(view) {
    const V = Views.gear, G = DB.gear, W = DB.wishlist.filter((x) => !x.acquired), now = W.filter((x) => x.when === 'now'), later = W.filter((x) => x.when !== 'now'), own = V.tab === 'owned';
    if (!own) setTimeout(() => Shop.auto(), 50); const miss2 = W.filter((x) => !Gear.now(x).price).length, miss = G.filter((g) => !Number(g.value)).length, page = h('div', { class: 'page mt' });
    page.append(h('div', { class: 'page-head' }, h('h1', { class: 'page-title' }, 'Matos'), h('div', { class: 'actions' }, h('button', { class: 'btn primary', html: icon('plus') + (own ? 'Ajouter du matos' : 'Ajouter une envie'), onclick: () => { V.when = V.tab === 'later' ? 'later' : 'now'; Bridge.native ? Shop.sheet(!own, V.when) : gearEdit(null, !own); } }))));
    const T = (k, label, amount, sub) => h('button', { class: 'mt-tab ' + k + (V.tab === k ? ' on' : ''), 'aria-pressed': String(V.tab === k), onclick: () => { V.tab = k; V.cat = ''; App.rerender(); } }, h('span', null, label), h('b', { class: 'num' }, amount), h('small', null, sub));
    const n = (l, a) => `${l.length} ${a}${l.length > 1 ? 's' : ''}`;
    page.append(h('div', { class: 'mt-tabs' }, T('owned', 'Je possède', fmt.money(Gear.paid(G)), n(G, 'objet') + (miss ? `, ${miss} sans prix` : '')), T('now', 'Wishlist : maintenant', fmt.money(Gear.cost(now)), n(now, 'objet') + ' à acheter'), T('later', 'Wishlist : plus tard', fmt.money(Gear.cost(later)), n(later, 'objet') + ' pour le futur')));
    const list = own ? G : V.tab === 'now' ? now : later, cats = GEAR_CATS.filter((c) => list.some((x) => x.category === c));
    if (cats.length > 1) page.append(h('div', { class: 'kz-filters' }, ...['', ...cats].map((c) => h('button', { class: 'kz-f' + (V.cat === c ? ' on' : ''), onclick: () => { V.cat = c; App.rerender(); } }, c || 'Tout'))));
    if (!own && W.length) page.append(h('p', { class: 'muted mt-note' }, `Budget total de la wishlist : ${fmt.money(Gear.cost(W))}. ${miss2 ? miss2 + (miss2 > 1 ? ' objets n’ont' : ' objet n’a') + ' pas encore de prix.' : ''}`, Bridge.native ? h('button', { class: 'btn sm', disabled: Shop.busy, html: icon('sync') + (Shop.busy ? 'Mise à jour…' : 'Mettre à jour les prix'), onclick: (e) => { e.currentTarget.disabled = true; Shop.auto(true); setTimeout(() => App.rerender(), 60); } }) : null));
    for (const c of cats) { if (V.cat && V.cat !== c) continue; const l = list.filter((x) => x.category === c); page.append(h('h2', { class: 'mt-cat' }, c, h('span', { class: 'num' }, fmt.money(own ? Gear.paid(l) : Gear.cost(l)))), h('div', { class: 'mt-grid' }, ...l.map((x) => gearCard(x, !own)))); }
    if (!list.length) page.append(emptyState(own ? 'Ajoute ce que tu possèdes, avec le prix que tu as payé.' : 'Rien ici pour l’instant.', own ? 'Ajouter du matos' : 'Ajouter une envie', () => (Bridge.native ? Shop.sheet(!own, V.tab === 'later' ? 'later' : 'now') : gearEdit(null, !own))));
    view.append(page);
  },

  /* Ajoute des objets de ton parc au matériel d'un projet */
  pickInto(p, done) {
    if (!DB.gear.length) { toast('Ton parc est vide', 'Ajoute ton matériel dans l’onglet Matos.'); return; }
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

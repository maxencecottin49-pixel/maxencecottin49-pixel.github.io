/* Plateau — est-ce bien le même produit ?
   Un prix n'est accepté que si la marque, le modèle, le type d'objet et les caractéristiques concordent. */
'use strict';

const Match = (() => {
  const BRANDS = ['sony', 'canon', 'nikon', 'fujifilm', 'panasonic', 'blackmagic', 'dji', 'insta360', 'gopro', 'sigma', 'tamron', 'viltrox', 'samyang', 'laowa', '7artisans', 'ttartisan', 'meike', 'sirui', 'zeiss', 'irix', 'tokina', 'smallrig', 'tilta', 'ulanzi', 'neewer', 'godox', 'aputure', 'nanlite', 'profoto', 'elinchrom', 'atomos', 'portkeys', 'feelworld', 'lilliput', 'rode', 'sennheiser', 'hollyland', 'saramonic', 'deity', 'zoom', 'tascam', 'shure', 'audiotechnica', 'zhiyun', 'moza', 'manfrotto', 'benro', 'gitzo', 'kf', 'hoya', 'nisi', 'tiffen', 'sandisk', 'lexar', 'samsung', 'angelbird', 'prograde', 'kingston', 'crucial', 'falcam', 'peakdesign', 'lowepro', 'teradek', 'newell', 'patona', 'jupio', 'hama', 'echofix'];
  /* Type d'objet, du plus précis au plus général : une plaque pour RS 3 n'est pas un RS 3 */
  const KINDS = [
    ['service', /\bassurance|garantie|care refresh|abonnement/], ['film', /\bfilms?\b|protege|protection|protecteur|verre trempe/], ['cable', /\bcables?\b|cordon/], ['plaque', /\bplaques?\b|\bsemelle/], ['sac', /\bsacs?\b|housse|\betui|valise|backpack|\bbag\b|pochette|mallette|\bcase\b/],
    ['chargeur', /chargeur|charger|kit de charge/], ['grip', /\bgrip\b/], ['cage', /\bcages?\b/], ['poignee', /poignee|\bhandle\b/], ['pare-soleil', /pare[- ]soleil|bouchon/], ['telecommande', /telecommande|declencheur|emetteur flash/], ['courroie', /courroie|sangle|dragonne/],
    ['support', /\bsupports?\b|\bpince|\brotule|\bbras\b|\brig\b|epauliere|\bclamp|\bmount plate|contrepoids|\bfixation/], ['softbox', /softbox|octa|parapluie|diffuseur|lantern|nid d/], ['filtre', /\bfiltres?\b|variable nd|\bnd\d/], ['bague', /\bbagues?\b|adaptateur|adapter|dummy|\bfactice/],
    ['focus', /nucleus|follow ?focus|commande focus/], ['batterie', /batterie|\bbattery|accu\b|np-?f[zwhvm]?\s?\d|\bvb\d|v-?mount/], ['trepied', /trepied|tripod|monopode|\bpied\b|c-?stand/], ['carte', /\bcarte\b|\bsd(xc|hc)\b|cfexpress|microsd/], ['ssd', /\bssd\b|disque dur/],
    ['transmission', /transmetteur|transmission|\bpyro\b|teradek|mars \d/], ['moniteur', /shinobi|\bninja\b|moniteur|\bmonitor\b/], ['gimbal', /gimbal|stabilisateur|\bronin|\brs ?\d\b|weebill|\bcrane\b/], ['enregistreur', /enregistreur|recorder|\bh[1-8](n|e|essential|studio)?\b|tascam/], ['micro', /\bmics?\b|\bmicros?\b|microphone|lavalier|cravate|\bntg|videomic|\blark\b|wireless go/], ['casque', /casque|headphone|ecouteur/],
    ['effet', /chorus|reverb|\bdelay\b|guitare|pedale|\becho\b|clean boost/], ['drone', /\bdrone|\bmavic|\bavata|\bair ?\d|\bneo\b/], ['flash', /\bflash\b|\bit ?30\b|speedlite|\bad ?\d{3}|\bv1(pro)?\b|\btt ?\d{3}/], ['lampe', /\bled\b|torche|projecteur|\bcob\b|amaran|\bsl ?\d+|pavo|\btube\b|panneau|lumiere/],
    ['boitier', /boitier|hybride|\bbody\b|\ba ?(1|7[src]?|9|6\d00)\b|\bfx ?\d|\bzv\b|\beos\b|lumix|\bx-?(t|h|s|e|m)\d|\bcamescope|\bcamera\b|appareil photo|\bz ?[5-9]\b/], ['objectif', /objectif|\blens\b|fisheye|\d ?mm\b/]
  ];
  const STOP = new Set('de du des la le les et the a l d en au aux un une ou and with sans mm nu seul neuf new officiel original version edition'.split(' ')), LOOK = new Set('noir noire black blanc blanche white gris grise grey gray argent silver rouge bleu vert rose sable carbone anthracite'.split(' '));
  const VAR = /^(\d{1,2}|s|r|c|a|d|x|b|t|n|e|h|pro|max|mini|ultra|plus|se|lite|air|rx|studio|essential|gm|evo|combo|creator)$/, ROMAN = { ii: '2', iii: '3', iv: '4', vi: '6', vii: '7', viii: '8' };
  const N = (x) => String(parseFloat(String(x).replace(',', '.')));

  function base(s) {
    return ' ' + norm(String(s || '').replace(/&amp;/g, '&')).replace(/[″”“]/g, '"').replace(/[’'`]/g, ' ').replace(/k ?& ?f( concept)?|\bk et f\b/g, ' kf ').replace(/audio[- ]technica/g, 'audiotechnica').replace(/peak design/g, 'peakdesign').replace(/\b7 artisans/g, '7artisans').replace(/\bfuji\b/g, 'fujifilm').replace(/echo fix/g, 'echofix').replace(/small rig/g, 'smallrig').replace(/\bblack magic/g, 'blackmagic').replace(/\binsta 360/g, 'insta360')
      .replace(/\balpha[ -]?(?=\d)/g, 'a').replace(/\balpha (?=(a|fx|zv|ilce)[ -]?\d?)/g, '').replace(/\bilce-?(\d[a-z]?)m(\d)/g, 'a$1 $2').replace(/\ba ?7([src]?) ?m ?(\d)\b/g, 'a7$1 $2')
      .replace(/\b(mark|mk|mrk)[ -]?(?=[iv\d])/g, ' ').replace(/(\d[srct]?)(viii|vii|iii|ii|iv|vi)\b/g, '$1 $2').replace(/(\d[src]?) v\b(?![- ]?(mount|lock))/g, '$1 5').replace(/\s*\+?\s*poignee xlr[- ]?h1/g, ' ') /* livrée avec la FX3 */
      .replace(/([\s-])(\d{2,3})\s?\/\s?(\d(?:[.,]\d)?)(?=[\s-])/g, '$1$2mm f/$3') /* 24-105/4 */.replace(/\s+/g, ' ') + ' ';
  }
  const toks = (s) => s.replace(/([a-z])(\d)/g, '$1 $2').replace(/(\d)([a-z])/g, '$1 $2').split(/[^a-z0-9]+/).map((w) => ROMAN[w] || w).filter((w) => w);

  /* Nom de produit → marque, type, caractéristiques, modèle */
  function parse(name, brand) {
    let s = base(name); const o = { used: /^ (occ|dpv) |occasion|destockage|\bgrade [a-d]|recondi|\bused\b|refurb|seconde main/.test(s), specs: {} };
    const paren = []; s = s.replace(/\(([^)]*)\)/g, (_, x) => { paren.push(x); return ' '; });
    const parts = s.split(/\s\+\s|\s(?:avec|with|incluant)\s/); o.extra = parts.slice(1).join(' ').trim(); s = ' ' + parts[0] + ' ';
    let target = ''; s = s.replace(/\s(?:pour|for|compatible(?: avec)?)\s(.*?)(?=\s-\s|\s*$)/, (_, x) => { target = x; return ' '; });
    const b0 = norm(brand || ''); const find = (t) => { let hit = '', at = 1e9; for (const b of BRANDS) { const m = new RegExp('(^|[^a-z0-9])' + b + '($|[^a-z0-9])').exec(t); if (m && m.index < at && !(b === 'zoom' && !/zoom [fhpu] ?-?\d|zoom (live|am|xlr)/.test(t))) { hit = b; at = m.index; } } return hit; };
    o.brand = find(s) || (BRANDS.includes(b0) ? b0 : '') || (/\blumix\b/.test(s) ? 'panasonic' : /\bronin\b|\bosmo\b/.test(s) ? 'dji' : /\bamaran\b/.test(s) ? 'aputure' : '');
    if (o.brand) s = s.replace(new RegExp('(^|[^a-z0-9])' + o.brand + '(?=$|[^a-z0-9])', 'g'), '$1 ');
    const k = KINDS.find(([, re]) => re.test(s)); o.kind = k ? k[0] : '';
    // caractéristiques chiffrées : retirées du modèle, comparées à part
    s = s.replace(/\bf ?[/:]? ?(\d{1,2}(?:[.,]\d{1,2})?)(?:\s?-\s?\d{1,2}(?:[.,]\d)?)?\b(?! ?(?:w|mm|mah))/g, (m, x) => { if (/^f\d{3}/.test(m)) return m; o.specs.ap = o.specs.ap || N(x); return ' '; });
    s = s.replace(/(^|[^a-z\d.])(\d{1,3})\s?-\s?(\d{2,3})(?:\s?mm)?\b(?! ?w\b)/g, (_, p, a, z) => { if (+a < 8 || +z <= +a) return _; o.specs.mm = +a + '-' + +z; return p + ' '; });
    s = s.replace(/(^|[^a-z\d.])(\d{2,3}) (\d[.,]\d)(?=\s)/, (_, p, a, x) => { o.specs.mm = o.specs.mm || N(a); o.specs.ap = o.specs.ap || N(x); return p + ' '; });
    s = s.replace(/(^|[^a-z\d.])(\d{1,3}(?:[.,]\d)?)\s?mm\b/g, (_, p, a) => { o.specs.mm = o.specs.mm || N(a); return p + ' '; });
    s = s.replace(/(^|[^a-z\d.])(\d+(?:[.,]\d+)?)\s?(mah|wh|w|gb|go|tb|to|cm|m|pouces?|inch|po|"|k|hz)(?=$|[^a-z0-9])/g, (_, p, a, u) => { u = { go: 'gb', to: 'tb', pouce: 'in', pouces: 'in', inch: 'in', po: 'in', '"': 'in' }[u] || u; o.specs[u] = o.specs[u] || N(a); return p + ' '; });
    if (o.brand === 'smallrig') s = s.replace(/(^|[^a-z\d])(\d{4})[a-z]?(?=$|[^a-z0-9])/g, (_, p, r) => { o.ref = o.ref || r; return p + ' '; });
    if (o.kind === 'objectif' || o.specs.ap) { const m = /\bfe\b|\be-?mount|monture (sony )?(fe|e)\b|sony (fe|e)\b/.test(s + ' ' + target) ? 'E' : /nikon z|monture z|z-mount/.test(s + ' ' + target) ? 'Z' : /\brf(-s)?\b/.test(s + ' ' + target) ? 'RF' : /fujifilm x|monture x|x-mount/.test(s + ' ' + target) ? 'X' : /l-mount|monture l\b/.test(s + ' ' + target) ? 'L' : /micro ?4\/3|\bmft\b|\bm43\b/.test(s + ' ' + target) ? 'MFT' : ''; if (m) o.mount = m; if (!k || o.kind === 'objectif') o.kind = 'objectif'; }
    s = s.replace(/\b(fe|af|hd|ff|monture|mount)\b/g, ' ');
    if (o.kind === 'boitier' && o.specs.mm) o.extra = o.extra || 'objectif';
    o.pack = !!o.extra || /\b(pack|bundle|combo|lot|duo|ensemble|kit)\b/.test(s) && !['cage', 'chargeur', 'support', 'poignee', 'filtre'].includes(o.kind);
    o.t = toks(s).filter((w) => !STOP.has(w) || w === 'a'); o.t = o.t.filter((w) => !LOOK.has(w) && !/^(pack|bundle|kit|boitier|boitiers)$/.test(w));
    o.target = toks(target).filter((w) => !STOP.has(w) || w === 'a'); o.all = [...o.t, ...o.target, ...toks(o.extra), ...toks(paren.join(' '))]; return o;
  }
  const dig = (w) => /\d/.test(w), has = (L, w) => L.includes(w) || (w.length > 3 && L.some((x) => x.length > 3 && (x.startsWith(w) || w.startsWith(x))));
  const adjacent = (L, a, b) => L.some((x, i) => x === a && L[i + 1] === b);
  /* Les morceaux collés d'un modèle (« a 7 3 », « rs 3 mini ») doivent se suivre pareil chez l'autre */
  const chain = (Q, C) => { for (let i = 0; i < Q.length; i++) { const w = Q[i]; if (dig(w) && !C.includes(w)) return false; const p = Q[i + 1]; if (!p || !(dig(w) || dig(p))) continue; if ((dig(w) ? VAR.test(p) || dig(p) : true) && has(C, w) && has(C, p) && !adjacent(C, w, p) && !(w.length > 3)) return false; if (dig(p) && w.length <= 3 && !C.includes(w)) return false; if (dig(w) && VAR.test(p) && !C.includes(p)) return false; if (dig(p) && w.length > 3 && has(C, w) && !C.some((x, j) => has([x], w) && C[j + 1] === p)) return false; } return true; };

  /* null : pas le bon produit. Sinon { level, n } : same, variant, maybe, used, pack */
  function compare(q, c) {
    if (q.brand && c.brand && q.brand !== c.brand) return null;
    if (q.kind && c.kind && q.kind !== c.kind) return null; if (!q.kind && ['service', 'film', 'effet'].includes(c.kind)) return null; if (!q.kind && c.target.length && ['sac', 'plaque', 'chargeur', 'cable', 'support', 'cage'].includes(c.kind) && !chain(q.t, c.t)) return null;
    if (q.mount && c.mount && q.mount !== c.mount) return null;
    for (const k in q.specs) if (c.specs[k] ? c.specs[k] !== q.specs[k] : k === 'mm') return null;
    const ACC = ['cage', 'batterie', 'chargeur', 'plaque', 'poignee', 'grip', 'support', 'film', 'sac', 'cable', 'bague', 'telecommande'], full = ACC.includes(q.kind) && !q.target.length ? [...c.t, ...c.target] : c.t;
    if (!chain(q.t, full)) return null; if (q.target.length && !chain(q.target, [...c.target, ...c.t])) return null;
    const W = q.t.filter((w) => !dig(w) && w.length > 1), hit = W.filter((w) => has(c.all, w)).length, model = (q.t.some(dig) && !(full !== c.t && !chain(q.t, c.t))) || !!q.specs.mm, share = W.length ? hit / W.length : 1;
    if (!model && (!W.length ? !(q.kind && q.kind === c.kind) : share < 0.6)) return null; if (model && W.length && !hit && !(q.brand && q.brand === c.brand) && !(q.t.some(dig) && share)) return null;
    let more = c.t.some((w, i) => q.t.includes(w) && c.t[i + 1] && !q.t.includes(c.t[i + 1]) && VAR.test(c.t[i + 1])) || (q.ref && c.ref && q.ref !== c.ref) || Object.keys(q.specs).some((k) => ['gb', 'tb'].includes(k) && !c.specs[k]);
    if (!more && !q.target.length && c.target.some((w) => dig(w)) && q.kind && q.kind !== 'objectif') more = true;
    const level = c.used && !q.used ? 'used' : c.pack && !q.pack ? 'pack' : more ? 'variant' : model || (q.brand && share === 1 && W.some((w) => !KINDS.some(([, re]) => re.test(' ' + w + ' ')))) ? 'same' : 'maybe';
    return { level, n: { same: 1, variant: 0.8, maybe: 0.7, used: 0.6, pack: 0.5 }[level] + share * 0.12 + (q.brand && q.brand === c.brand ? 0.04 : 0) + (c.mount === 'E' && !q.mount ? 0.03 : 0) - Math.max(0, c.t.length - q.t.length) * 0.006 };
  }
  const same = (a, b) => { const x = compare(a, b), y = compare(b, a); if (!x || !y || x.level !== 'same' || y.level !== 'same') return false; if (!a.pack) return true; const d = (o) => toks(o.extra).filter(dig).sort().join(' '); return d(a) === d(b); };

  /* « SMALLRIG VB99 SE Batterie V Mount 99Wh/6800mAh, 65W… | V Mount Battery: Cha » → « SmallRig VB99 SE Batterie V Mount » */
  function tidy(name) {
    let s = String(name || '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); const ref = /^small ?rig/i.test(s) && (/ - (\d{4}[A-Z]?)\b/.exec(s) || [])[1];
    if (s.length > 48) { s = s.split(/\s[|–—]\s|[|]/)[0]; if (s.length > 48) s = s.split(/,\s/)[0]; if (s.length > 40) s = s.replace(/\s\d+(?:[.,]\d+)?\s?(?:Wh|mAh)(?:\/\d+\s?(?:Wh|mAh))?.*$/i, ''); if (s.length > 70) s = s.slice(0, 70).replace(/\s\S*$/, ''); }
    s = s.replace(/^small ?rig\b/i, 'SmallRig').replace(/^(sony|canon|nikon|sigma|godox|neewer|ulanzi|viltrox|atomos|hollyland|tilta|aputure|zoom|sennheiser|tamron)\b/i, (b) => b[0].toUpperCase() + b.slice(1).toLowerCase()).replace(/\bALPHA\b/, 'Alpha').replace(/[\s,;:|-]+$/, '');
    return ref && !s.includes(ref) ? s + ' ' + ref : s;
  }
  /* Mots à taper dans une boutique : marque, modèle, sans le bavardage */
  function short(name) {
    const L = tidy(name).split(' + ')[0].replace(/[()+,]/g, ' ').split(/\s+/).filter((w) => w && !STOP.has(norm(w)) && !LOOK.has(norm(w)) && !/^(f\/?\d.*|\d[.,]\d|v|v-?mount|mount|\d+([.,]\d+)?(wh|mah|w))$/i.test(w)), k = L.filter((w, i) => /\d|^(ii|iii|iv)$/i.test(w) || BRANDS.includes(norm(w)) || (L[i - 1] && /\d/.test(L[i - 1]) && VAR.test(ROMAN[norm(w)] || norm(w))) || (L[i + 1] && /^\d|^(ii|iii|iv)$/i.test(L[i + 1])));
    return (k.length > 1 ? k : L).slice(0, 5).join(' ');
  }
  /* Pas le même, mais dans la même famille : pour ne jamais laisser la recherche vide */
  function near(q, c) { if ((q.brand && c.brand && q.brand !== c.brand) || c.used || c.pack || (q.kind && c.kind && q.kind !== c.kind)) return 0; if (q.specs.mm) { const a = parseFloat(q.specs.mm), b = parseFloat(c.specs.mm); return q.brand && q.brand === c.brand && b ? 0.95 - Math.abs(a - b) / a : 0; } const W = q.t.filter((w) => w.length > 1 || dig(w)), hit = W.filter((w) => has(c.t, w)).length; return W.length ? (hit / W.length) * 0.7 + (q.brand && q.brand === c.brand ? 0.3 : 0) - c.t.length * 0.01 : 0; }
  return { near, parse, compare, same, tidy, short, BRANDS };
})();

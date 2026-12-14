/* Plateau — musique : recherche par phrase (IA d’Apple sur le Mac, ou mots-clés), titres Spotify, bruitages via Krotos Studio, thèmes perso */
'use strict';

const MUSIC_THEMES_DEFAULT = [
  { name: 'En vogue', prompt: 'Morceaux très écoutés en ce moment, sorties récentes qui marchent', query: 'year:2025-2026' },
  { name: 'Trap', prompt: 'Trap moderne : 808 lourdes, hi-hats rapides, ambiance sombre et confiante', query: 'genre:trap year:2023-2026' },
  { name: 'Chill', prompt: 'Chill, groove doux, textures chaudes, tête qui bouge sans forcer', query: 'chill vibes' },
  { name: 'Détendu', prompt: 'Détendu et lumineux : acoustique, calme, respiration, fin de journée', query: 'acoustic relax' }
];
function musicThemes() {
  const s = DB.settings;
  if (!Array.isArray(s.musicThemes)) { s.musicThemes = MUSIC_THEMES_DEFAULT.map((t) => Object.assign({ id: uid('mt') }, t)); save(); }
  return s.musicThemes;
}
const spotifyEmbed = (id, tall) => h('iframe', { class: 'sp-embed' + (tall ? ' tall' : ''), src: `https://open.spotify.com/embed/track/${id}?utm_source=generator`, allow: 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture', loading: 'lazy' });
const spotifySearchURL = (q) => 'https://open.spotify.com/search/' + encodeURIComponent(q);

/* Une file de quelques appels à la fois */
async function musicPool(list, n, fn) {
  const out = new Array(list.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) { const k = i++; try { out[k] = await fn(list[k], k); } catch (e) { out[k] = { error: e.message }; } } }));
  return out;
}
function musicJSON(text) {
  const s = String(text || ''), a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('Réponse illisible');
  return JSON.parse(s.slice(a, b + 1));
}

/* Recherche gratuite sans IA : mots de la phrase → recherches Spotify et bruitages */
const MUSIC_RULES = [
  [/pluie|pluvieu|orage|averse/, 'dark ambient rain', { nom: 'Pluie', mots_cles: 'rain ambience', usage: 'Fond continu' }],
  [/nuit|nocturne|minuit/, 'late night synth', { nom: 'Ambiance de nuit', mots_cles: 'night city ambience', usage: 'Fond de scène' }],
  [/ville|urbain|rue|métro|metro/, 'urban', { nom: 'Rumeur de ville', mots_cles: 'city traffic distant', usage: 'Fond extérieur' }],
  [/tension|suspense|angoiss|peur|menace|thriller/, 'dark suspense cinematic', { nom: 'Drone de tension', mots_cles: 'tension drone riser', usage: 'Montée avant la coupe' }],
  [/années? ?80|80s|eighties|synthwave|rétro|retro/, 'synthwave 80s', null],
  [/années? ?90|90s/, '90s', null],
  [/triste|mélancol|melancol|nostalg|deuil|chagrin/, 'melancholic piano', null],
  [/joie|heureu|joyeu|fête|fete|euphori/, 'happy upbeat', { nom: 'Foule joyeuse', mots_cles: 'crowd cheer party', usage: 'Scène de fête' }],
  [/épique|epique|héro|hero|grandios/, 'epic orchestral', { nom: 'Impact', mots_cles: 'cinematic impact boom', usage: 'Temps fort' }],
  [/amour|romant|tendre|douceur/, 'romantic', null],
  [/action|course|poursuite|combat|énergi|energi/, 'energetic', { nom: 'Whoosh', mots_cles: 'whoosh fast pass', usage: 'Mouvements rapides' }],
  [/trap/, 'trap', null], [/drill/, 'drill', null], [/rap|hip.?hop/, 'hip hop', null],
  [/chill|cool|tranquille/, 'chill', null], [/détendu|detendu|calme|repos|zen/, 'acoustic relax', null],
  [/lo.?fi/, 'lofi', null], [/jazz/, 'jazz', null], [/électro|electro|techno|club/, 'techno', { nom: 'Basse de club', mots_cles: 'club bass muffled', usage: 'Musique derrière un mur' }],
  [/rock|guitare/, 'rock', null], [/piano/, 'piano', null], [/cordes|violon|orchestr/, 'strings orchestral', null],
  [/mer|plage|océan|ocean|vague/, 'ocean', { nom: 'Vagues', mots_cles: 'ocean waves beach', usage: 'Fond de plage' }],
  [/forêt|foret|nature|oiseau/, 'nature ambient', { nom: 'Forêt', mots_cles: 'forest birds ambience', usage: 'Fond extérieur' }],
  [/bar|café|cafe|restaurant|foule/, 'lounge', { nom: 'Bar animé', mots_cles: 'bar crowd walla', usage: 'Fond de salle' }],
  [/voiture|route|moteur/, 'driving', { nom: 'Voiture qui passe', mots_cles: 'car pass by', usage: 'Plans de route' }],
  [/néon|neon|grésill|gresill|électri|electri/, 'neon', { nom: 'Néon qui grésille', mots_cles: 'neon buzz flicker', usage: 'Sur l’enseigne' }],
  [/porte|claque/, null, { nom: 'Porte', mots_cles: 'door slam', usage: 'Entrées et sorties' }],
  [/pas |marche|couloir/, null, { nom: 'Pas', mots_cles: 'footsteps concrete', usage: 'Déplacements' }],
  [/vogue|tendance|récent|recent|actuel|hit/, 'year:2025-2026', null]
];
function musicLocal(text, theme) {
  const t = ' ' + String(text || '').toLowerCase() + ' ', words = [], sfx = [], hits = [];
  for (const [re, q, s] of MUSIC_RULES) if (re.test(t)) { if (q) words.push(q); if (s) sfx.push(s); hits.push(re.source.split('|')[0].replace(/[\\^$.*+?()[\]{}]/g, '')); }
  const qs = [];
  if (theme && theme.query) qs.push(theme.query);
  const years = words.filter((w) => /^year:/.test(w)), moods = words.filter((w) => !/^year:/.test(w));
  if (moods.length) { qs.push(moods.slice(0, 2).join(' ') + (years[0] ? ' ' + years[0] : '')); if (moods.length > 2) qs.push(moods.slice(2, 4).join(' ')); }
  else if (years.length) qs.push(years[0]);
  if (!qs.length) qs.push(String(text).slice(0, 60));
  return { intention: hits.length ? 'Recherche par mots-clés : ' + [...new Set(moods.concat(years.length ? ['sorties récentes'] : []))].join(', ') + '.' : 'Recherche par mots-clés.', musiques: [], recherches: [...new Set(qs)].slice(0, 3), bruitages: sfx.slice(0, 6), noAI: true };
}

/* Bruitages prêts à chercher dans Krotos */
const MU_SFX = [
  { k: 'Ambiances', icon: 'home', c: 'sand', items: [['Pièce vide', 'room tone'], ['Bar animé', 'bar crowd walla'], ['Bureau', 'office ambience'], ['Nuit en ville', 'night city ambience'], ['Hôpital', 'hospital ambience']] },
  { k: 'Nature & météo', icon: 'sun', c: 'green', items: [['Forêt', 'forest birds'], ['Vent', 'wind howling'], ['Pluie', 'rain'], ['Orage', 'thunder storm'], ['Vagues', 'ocean waves']] },
  { k: 'Ville & véhicules', icon: 'pin', c: 'blue', items: [['Trafic', 'city traffic'], ['Voiture qui passe', 'car pass by'], ['Métro', 'subway train'], ['Klaxon', 'car horn'], ['Sirène', 'police siren distant']] },
  { k: 'Impacts & transitions', icon: 'wave', c: 'red', items: [['Impact', 'cinematic impact boom'], ['Whoosh', 'whoosh fast'], ['Riser', 'tension riser'], ['Drone', 'dark drone'], ['Rembobinage', 'tape rewind']] },
  { k: 'Bruitage (foley)', icon: 'user', c: 'orange', items: [['Pas', 'footsteps concrete'], ['Porte', 'door open close'], ['Vêtements', 'cloth rustle'], ['Verre', 'glass clink'], ['Clés', 'keys jingle']] },
  { k: 'Électrique & tech', icon: 'bulb', c: 'lime', items: [['Néon qui grésille', 'neon buzz flicker'], ['Interface', 'ui click'], ['Glitch', 'glitch digital'], ['Téléphone', 'phone vibrate'], ['Radio', 'radio static']] },
  { k: 'Foule & voix', icon: 'users', c: 'pink', items: [['Foule', 'crowd cheer'], ['Applaudissements', 'applause'], ['Murmures', 'crowd walla murmur'], ['Rires', 'crowd laugh'], ['Enfants', 'children playground']] }
];
const MU_MODES = [['music', 'Musique'], ['sfx', 'Bruitages']];
const MU_PH = { music: 'Un titre, un artiste ou une ambiance… ex. « Gas Nemzzz », « Kavinsky », « rap triste années 2010 »', sfx: 'Ce qu’on doit entendre : « porte qui claque, pluie sur la vitre »' };
const muDur = (ms) => (ms ? Math.floor(ms / 60000) + ':' + String(Math.round(ms / 1000) % 60).padStart(2, '0') : '');
const muK = (n) => (n == null ? '' : n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '').replace('.', ',') + ' M' : n >= 1e3 ? Math.round(n / 1e3) + ' k' : String(n));
const muNames = (list, n = 3) => { const L = list.map((a) => a.name); return L.length > n ? L.slice(0, n).join(', ') + ` et ${L.length - n} autre${L.length - n > 1 ? 's' : ''}` : L.join(', ').replace(/, ([^,]*)$/, ' et $1'); };

Views.music = {
  /* Bloc du haut de « Son & musique » : recherche, catégories, résultats */
  top(body, p, onAdded) {
    const st = Object.assign({ pitch: false }, DB.settings.musicOpts || {});
    const S = { mode: DB.settings.musicMode === 'sfx' ? 'sfx' : 'music', genre: null, mood: null, era: null, tab: null, sort: 'rel', seen: new Set(), seenFor: '', explore: !(p.musicLast && p.musicLast.v === 3) };
    if (p.musicLast && p.musicLast.v !== 3) p.musicLast = null;
    // Les recherches ne modifient pas le projet : enregistrées sans passer par la lecture seule ni le journal
    const ch = () => { if (typeof Versioning !== 'undefined') Versioning.lastAct = 0; save(p); };
    const root = h('section', { class: 'mu ro-free' });
    body.append(root);

    const q = h('input', { class: 'mu-q', type: 'search', spellcheck: false, autocomplete: 'off' });
    q.value = (p.musicLast && p.musicLast.q) || '';
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
    const go = h('button', { class: 'btn primary mu-go', html: icon('search') + 'Chercher', onclick: () => run() });
    const modes = h('div', { class: 'mu-modes', role: 'tablist' });
    const chips = h('div', { class: 'mu-active' });
    const explore = h('div', { class: 'mu-explore' });
    const exploreBtn = h('button', { class: 'mu-exbtn', onclick: () => { S.explore = !S.explore; drawExplore(); } });
    const out = h('div', { class: 'mu-out' });
    root.append(h('div', { class: 'mu-box' },
      h('div', { class: 'mu-title' }, h('b', null, 'Trouver le son'), modes, h('span', { class: 'spacer' }), exploreBtn),
      h('div', { class: 'mu-search' }, h('span', { class: 'mu-qi', html: icon('search') }), q, go), chips, explore), out);

    /* ---- Modes, filtres actifs, récents ---- */
    function drawModes() {
      modes.innerHTML = '';
      for (const [k, l] of MU_MODES) modes.append(h('button', { class: S.mode === k ? 'on' : '', role: 'tab', 'aria-selected': String(S.mode === k), onclick: () => { S.mode = k; DB.settings.musicMode = k; save(); drawModes(); drawExplore(); q.focus(); } }, l));
      q.placeholder = MU_PH[S.mode];
    }
    const hasFilters = () => !!(S.genre || S.mood || S.era);
    function drawChips() {
      chips.innerHTML = '';
      const act = [['genre', S.genre], ['mood', S.mood], ['era', S.era]].filter(([, v]) => v);
      if (act.length && S.mode === 'music') {
        chips.append(h('span', { class: 'mu-lbl' }, 'Filtres'), ...act.map(([k, v]) => h('button', { class: 'mu-chip on', title: 'Retirer', onclick: () => { S[k] = null; refresh(); } }, v, h('span', { html: icon('x') }))),
          h('button', { class: 'mu-link', onclick: () => { S.genre = S.mood = S.era = null; refresh(false); } }, 'Tout effacer'));
        return;
      }
      const rec = (DB.settings.musicRecent || []).filter((r) => r.v === 3).slice(0, 6);
      if (rec.length) chips.append(h('span', { class: 'mu-lbl' }, 'Récents'), ...rec.map((r) => h('button', { class: 'mu-chip', onclick: () => { q.value = r.q || ''; S.mode = r.mode || 'music'; S.genre = r.genre || null; S.mood = r.mood || null; S.era = r.era || null; drawModes(); run(); } }, r.label)));
    }
    function remember(label) {
      const L = DB.settings.musicRecent = (DB.settings.musicRecent || []).filter((r) => r.v === 3 && r.label !== label);
      L.unshift({ v: 3, label, q: q.value.trim(), mode: S.mode, genre: S.genre, mood: S.mood, era: S.era });
      L.length = Math.min(L.length, 10); save();
    }
    // Un filtre change : on relance tout de suite
    function refresh(rerun = true) { drawChips(); drawExplore(); if (rerun && hasFilters()) run(); }

    /* ---- Explorer par catégories ---- */
    function drawExplore() {
      exploreBtn.innerHTML = icon(S.explore ? 'x' : 'layers') + (S.explore ? 'Fermer les catégories' : 'Explorer par catégories');
      explore.innerHTML = '';
      explore.hidden = !S.explore;
      if (!S.explore) return;
      const pick = (k, v) => { S[k] = S[k] === v ? null : v; q.value = ''; S.mode = 'music'; drawModes(); refresh(); };
      const sfx = h('div', { class: 'mu-sec' }, h('h4', null, 'Bruitages'),
        h('div', { class: 'mu-sfxcats' }, ...MU_SFX.map((c) => h('button', { class: 'mu-sfxcat', style: { '--gc': `var(--c-${c.c})` }, onclick: () => showSfxCat(c) }, h('span', { html: icon(c.icon) }), h('b', null, c.k), h('small', null, c.items.slice(0, 3).map((x) => x[0]).join(', '))))));
      if (S.mode === 'sfx') { explore.append(sfx); return; }
      explore.append(
        h('div', { class: 'mu-sec' }, h('h4', null, 'Genres', h('small', null, ' · des artistes de référence, puis leurs titres sur Spotify')),
          h('div', { class: 'mu-genres' }, ...MU_GENRES.map((g) => h('button', { class: 'mu-genre' + (S.genre === g.k ? ' on' : ''), style: { '--gc': `var(--c-${g.c})` }, 'aria-pressed': String(S.genre === g.k), onclick: () => pick('genre', g.k) }, h('b', null, g.k), h('small', null, g.d))))),
        h('div', { class: 'mu-row2' },
          h('div', { class: 'mu-sec' }, h('h4', null, 'Humeur'), h('div', { class: 'mu-chips' }, ...MU_MOODS.map(([l, , c]) => h('button', { class: 'mu-chip' + (S.mood === l ? ' on' : ''), style: { '--mc': c }, onclick: () => pick('mood', l) }, h('i'), l)))),
          h('div', { class: 'mu-sec' }, h('h4', null, 'Époque'), h('div', { class: 'mu-chips' }, ...MU_ERAS.map(([l]) => h('button', { class: 'mu-chip' + (S.era === l ? ' on' : ''), onclick: () => pick('era', l) }, l))))),
        h('div', { class: 'mu-sec' }, h('h4', null, 'Mes thèmes'), h('div', { class: 'mu-chips' }, ...musicThemes().map((t) => {
          const b = h('button', { class: 'mu-chip theme', title: t.prompt, onclick: () => run({ theme: t }) }, t.name);
          b.addEventListener('contextmenu', (e) => { e.preventDefault(); popMenu(b, [{ label: 'Modifier', icon: 'edit', run: () => editTheme(t) }, { label: 'Supprimer', icon: 'trash', danger: true, run: () => { const L = musicThemes(); L.splice(L.indexOf(t), 1); save(); drawExplore(); } }]); });
          return b;
        }), h('button', { class: 'mu-chip add', html: icon('plus') + 'Thème', onclick: () => editTheme() }), musicThemes().length ? h('span', { class: 'mu-hint' }, 'Clic droit pour modifier') : null)),
        sfx);
    }
    async function editTheme(t) {
      const v = await formModal({ title: t ? 'Modifier le thème' : 'Nouveau thème', okLabel: t ? 'Enregistrer' : 'Créer', free: true, fields: [
        { key: 'name', label: 'Nom', required: true, placeholder: 'Ex. Mélancolie, Drill, Années 80…' },
        { key: 'prompt', label: 'Ambiance', full: true, type: 'textarea', placeholder: 'Ex. rap mélancolique années 2010, piano triste, synthwave sombre…' }], values: t || {} });
      if (!v) return;
      if (t) Object.assign(t, v); else musicThemes().push(Object.assign({ id: uid('mt') }, v, { prompt: v.prompt || v.name }));
      save(); drawExplore();
    }
    function showSfxCat(c) {
      p.musicLast = { v: 3, kind: 'sfx', q: '', label: 'Bruitages · ' + c.k, sub: 'Clique « Chercher dans Krotos » : les mots-clés sont copiés pour sa recherche.', tracks: [], artists: [], vein: [], sfx: c.items.map(([nom, mots_cles]) => ({ nom, mots_cles, usage: c.k })), loading: {}, at: new Date().toISOString() };
      S.tab = 'sfx'; ch(); drawOut(); out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    /* ---- Spotify ---- */
    const hasSpotify = async () => (await Bridge.call('secretHas', { name: 'spotifyId' })) && (await Bridge.call('secretHas', { name: 'spotifySecret' }));
    const n2 = (x) => muN(x).replace(/(.)\1+/g, '$1');
    const scorer = (text) => {
      const toks = n2(text).split(' ').filter((w) => w.length >= 2);
      return (s) => { const hay = n2(s), words = hay.split(' '); return toks.length ? toks.filter((w) => words.includes(w) || words.some((x) => x.length >= 3 && w.length >= 3 && (x.startsWith(w) || w.startsWith(x)))).length / toks.length : 0; };
    };
    const sp = (o) => Bridge.call('spotifySearch', o);
    async function pages(query, type) {
      const r = await musicPool([0, 10], 2, (offset) => sp({ q: query, type, limit: 10, offset }));
      const seen = new Set(), list = [];
      for (const part of r) if (Array.isArray(part)) for (const t of part) if (t && t.id && !seen.has(t.id)) { seen.add(t.id); list.push(t); }
      if (!list.length && r[0] && r[0].error) throw new Error(r[0].error);
      return list;
    }
    async function topTracks(name) {
      const r = await pages(`artist:"${name}"`).catch(() => []);
      const mine = r.filter((t) => muN(t.artists).includes(muN(name))), seen = new Set();
      return (mine.length ? mine : r).sort((a, b) => (b.popularity || 0) - (a.popularity || 0)).filter((t) => { const k = muN(t.name).replace(/ (feat|ft|with|remix|version|edit).*$/, ''); if (seen.has(k)) return false; seen.add(k); return true; });
    }

    /* ---- IA du Mac (seulement quand la phrase n'est ni un titre, ni un artiste, ni une ambiance reconnue) ---- */
    async function askAI(text, avoid, want) {
      const ask = [];
      if (want.music) ask.push('- "artistes" : 6 artistes ou groupes très connus et réels dont la musique colle à cette ambiance, avec pour chacun "nom" et "pourquoi" (10 mots max, français) ;');
      if (want.sfx) ask.push('- "bruitages" : 6 bruitages pour la scène, avec "nom" (français), "mots_cles" (2 à 4 mots en anglais) et "usage" (10 mots max).');
      const system = 'Tu es superviseur musical et sound designer pour le cinéma, le clip et la pub. Tu ne cites que des artistes réels et connus. Réponds uniquement avec un objet JSON valide.';
      let prompt = `Ambiance demandée : ${text}\n`;
      if (st.pitch) prompt += `Projet : ${p.title || ''} (${p.type || ''}). ${p.logline || ''}\n`;
      if (avoid.length) prompt += `Propose d’autres artistes que : ${avoid.join(', ')}\n`;
      prompt += `\nDonne :\n- "intention" : une phrase en français qui décrit le son visé (style, tempo, instruments, énergie) ;\n${ask.join('\n')}\n\nExemple de forme (contenu à remplacer) :\n{"intention": "Électro sombre et lente, basses analogiques, tension qui monte", "artistes": [{"nom": "Kavinsky", "pourquoi": "synthés rétro nocturnes"}], "bruitages": [{"nom": "Pluie sur vitre", "mots_cles": "rain window", "usage": "fond continu en intérieur"}]}`;
      const r = await Bridge.call('aiAsk', { system, prompt });
      const j = musicJSON(r.text);
      const seen = new Set();
      j.artistes = (j.artistes || []).filter((a) => a && a.nom && !seen.has(a.nom.toLowerCase()) && seen.add(a.nom.toLowerCase()));
      if (/^une phrase|genre, tempo/i.test(j.intention || '')) j.intention = '';
      return j;
    }
    const aiOK = async () => (await Bridge.call('aiStatus').catch(() => ({ ok: false }))).ok;
    // Bruitages : listes prêtes + règles par mots-clés + IA si disponible
    async function findSfx(text, useAI) {
      const words = muN(text).split(' ').filter((w) => w.length >= 3);
      const list = [];
      for (const c of MU_SFX) for (const [nom, mots_cles] of c.items) if (words.some((w) => muN(nom + ' ' + mots_cles + ' ' + c.k).split(' ').some((x) => x.startsWith(w) || w.startsWith(x) && x.length >= 3))) list.push({ nom, mots_cles, usage: c.k });
      list.push(...(musicLocal(text).bruitages || []));
      if (useAI && await aiOK()) { try { const j = await askAI(text, [], { music: false, sfx: true }); list.unshift(...(j.bruitages || [])); } catch { /* listes seules */ } }
      const seen = new Set();
      return list.filter((s) => s && s.nom && !seen.has(muN(s.nom)) && seen.add(muN(s.nom))).slice(0, 12);
    }

    /* ---- Lancer une recherche ---- */
    let busy = false, runId = 0;
    async function run(opts = {}) {
      let text = q.value.trim();
      const theme = opts.theme || null, artist = opts.artist || null;
      if (!text && !hasFilters() && !theme && !artist) { q.focus(); return; }
      if (!Bridge.full) { toast('Recherche de son', 'Disponible dans l’app Plateau (clés dans Réglages › Musique & IA).'); return; }
      const id = ++runId, live = () => id === runId;
      busy = true; go.disabled = true;
      const L = p.musicLast = { v: 3, kind: '', q: text, label: '', sub: '', found: null, tracks: [], artists: [], vein: [], sfx: [], intention: '', error: '', aiArtists: [], loading: {}, at: new Date().toISOString() };
      S.tab = null; S.sort = 'rel';
      const step = async (k, fn) => { L.loading[k] = true; if (live()) drawOut(); try { await fn(); } catch (e) { L.error = e.message; } L.loading[k] = false; if (live()) drawOut(); };
      try {
        // Bruitages
        if (S.mode === 'sfx' && !artist && !theme) {
          Object.assign(L, { kind: 'sfx', label: '« ' + text + ' »', sub: 'Clique « Chercher dans Krotos » : les mots-clés sont copiés pour sa recherche.' });
          remember(text);
          await step('sfx', async () => { L.sfx = await findSfx(text, true); });
          return;
        }
        const hasSp = await hasSpotify().catch(() => false);
        if (!hasSp) { L.error = 'Ajoute l’ID et le secret Spotify dans Réglages › Musique & IA pour chercher les titres.'; return; }
        // Que veut dire la recherche ?
        let kind = 'cat', found = null, aiText = '';
        if (artist) kind = 'artist';
        else if (theme || text) {
          S.genre = S.mood = S.era = null;
          const d = muDetect(theme ? theme.prompt + ' ' + theme.name : text);
          if (theme || (!d.left.length && (d.genre || d.mood || d.era))) { if (d.genre || d.mood || d.era) { S.genre = d.genre; S.mood = d.mood; S.era = d.era; L.understood = true; } else { kind = 'ai'; aiText = theme.prompt; } }
          else kind = 'text';
        }
        if (kind !== 'text') q.value = text = '';
        L.q = text;
        drawChips();

        if (kind === 'text') {
          L.kind = 'text'; L.label = '« ' + text + ' »'; L.sub = 'Recherche sur Spotify…';
          remember(text);
          let tracks = [], artists = [];
          await step('tracks', async () => { [tracks, artists] = await Promise.all([pages(text).catch(() => []), pages(text, 'artist').catch(() => [])]); });
          const score = scorer(text), tx = n2(text);
          for (const t of tracks) t.score = score(t.name + ' ' + t.artists);
          const good = tracks.filter((t) => t.score > 0).sort((a, b) => b.score - a.score || (b.popularity || 0) - (a.popularity || 0));
          const strong = good.find((t) => t.score >= 1);
          const art = artists.find((a) => { const an = n2(a.name); return an.length >= 2 && (an === tx || (an.length >= 3 && (` ${tx} `.includes(` ${an} `) || tx.split(' ').some((w) => w.length >= 4 && (an.startsWith(w) || w.startsWith(an)))))); });
          const onlyArtist = art && n2(text).replace(n2(art.name), '').trim().length < 2;
          if (art && (onlyArtist || !strong)) { kind = 'artist'; found = art; }
          else if (strong || good.length) {
            const t0 = strong || good[0];
            Object.assign(L, { kind: 'title', found: { type: 'title', name: t0.name, artists: t0.artists, image: t0.image }, label: strong ? `${t0.name} — ${t0.artists}` : '« ' + text + ' »', sub: strong ? 'Titre trouvé, puis des sons dans la même veine.' : 'Titres les plus proches de ta recherche.', tracks: good.slice(0, 20) });
            const main = t0.artists.split(', ')[0], like = muLike(main, (artists.find((a) => muN(a.name) === muN(main)) || {}).genres);
            if (like) await step('vein', async () => { const pick = muPickArtists({ genre: like.genre, like }, new Set(), 8); L.artists = pick; L.vein = await muArtistTracks(sp, pick, null, 2); });
            return;
          } else {
            const d = muDetect(text);
            if (d.genre || d.mood || d.era) { S.genre = d.genre; S.mood = d.mood; S.era = d.era; L.understood = true; kind = 'cat'; drawChips(); }
            else { kind = 'ai'; aiText = text; }
          }
        }

        if (kind === 'artist') {
          const a = found || artist;
          L.kind = 'artist'; L.found = { type: 'artist', name: a.name, image: a.image || '' }; L.label = a.name; L.sub = 'Ses titres les plus écoutés, puis des artistes proches.';
          if (!found) remember(a.name);
          await step('tracks', async () => { L.tracks = await topTracks(a.name); if (!L.found.image && L.tracks[0]) L.found.image = L.tracks[0].image; });
          const like = muLike(a.name, a.genres);
          if (S.seenFor !== 'a:' + a.name) { S.seen = new Set(); S.seenFor = 'a:' + a.name; }
          if (like) {
            await step('vein', async () => { const pick = muPickArtists({ genre: like.genre, like }, S.seen, 8); pick.forEach((x) => S.seen.add(muN(x.name))); L.artists = pick; L.vein = await muArtistTracks(sp, pick, null, 2); });
          } else if (await aiOK()) {
            await step('vein', async () => { await fromAI(`Dans le style de ${a.name}`, [a.name], L); });
          }
          return;
        }

        if (kind === 'ai') {
          Object.assign(L, { kind: 'ai', label: theme ? 'Thème « ' + theme.name + ' »' : '« ' + aiText + ' »', sub: 'Proposé par l’IA de ton Mac à partir de ta phrase.' });
          if (!theme) remember(aiText);
          if (!(await aiOK())) { L.sub = ''; L.error = 'Je n’ai pas compris cette recherche. Essaie un titre, un artiste, ou choisis un genre et une humeur dans les catégories.'; S.explore = true; drawExplore(); return; }
          await step('vein', async () => { await fromAI(aiText, [], L); });
          L.sfx = await findSfx(aiText, false);
          return;
        }

        // Catégories (cliquées ou comprises dans la phrase)
        const label = [S.genre, S.mood, S.era].filter(Boolean).join(' · ');
        L.kind = 'cat'; L.label = label;
        remember(label);
        if (S.seenFor !== 'c:' + label) { S.seen = new Set(); S.seenFor = 'c:' + label; }
        await step('tracks', async () => {
          const pick = muPickArtists({ genre: S.genre, mood: S.mood, era: S.era }, S.seen, 8);
          pick.forEach((x) => S.seen.add(muN(x.name)));
          L.tracks = await muArtistTracks(sp, pick, S.era, 3);
          L.artists = pick.filter((x) => x.found);
          L.sub = L.tracks.length ? `${L.tracks.length} titres de ${muNames(L.artists)}.` : '';
        });
      } finally {
        L.loading = {};
        if (live()) { busy = false; go.disabled = false; ch(); drawOut(); }
      }
    }
    // L'IA propose des artistes ; on ne garde que ceux qui existent vraiment sur Spotify
    async function fromAI(text, avoid, L) {
      const prev = p.musicLast && p.musicLast.aiArtists && p.musicLast.label === L.label ? p.musicLast.aiArtists : [];
      const j = await askAI(text, [...avoid, ...prev], { music: true, sfx: false });
      L.intention = j.intention || '';
      const named = (j.artistes || []).slice(0, 8);
      const res = await musicPool(named, 4, async (a) => {
        const r = await sp({ q: `artist:"${a.nom}"`, limit: 6 }).catch(() => []);
        const mine = r.filter((t) => muN(t.artists).includes(muN(a.nom))).sort((x, y) => (y.popularity || 0) - (x.popularity || 0));
        return mine.slice(0, 2).map((t) => Object.assign(t, { why: a.pourquoi || '' }));
      });
      const ok = named.filter((a, i) => Array.isArray(res[i]) && res[i].length);
      L.aiArtists = ok.map((a) => a.nom);
      L.artists = ok.map((a, i) => ({ name: a.nom, genre: a.pourquoi || '', image: (res[named.indexOf(a)][0] || {}).image || '', found: 1 }));
      const lists = res.map((x) => (Array.isArray(x) ? x : [])), outl = [];
      for (let i = 0; i < 2; i++) for (const l of lists) if (l[i]) outl.push(l[i]);
      L.vein = outl;
    }

    /* ---- Résultats ---- */
    const inProject = (t) => p.sounds.some((s) => s.spotify && s.spotify.id === t.id);
    async function addTrack(t) {
      if (inProject(t)) return;
      const was = typeof Versioning !== 'undefined' && Versioning.ro();
      if (was) { await Versioning.toEditor(p); if (Versioning.ro()) return; }
      p.sounds.push({ id: uid('so'), kind: 'Musique', url: t.url, title: `${t.artists} — ${t.name}`, note: t.why || '', spotify: { id: t.id, image: t.image, album: t.album, year: t.year, ms: t.ms } });
      save(p); toast('Ajouté au projet', t.name);
      if (was) { App.rerender(); return; }
      drawOut(); onAdded && onAdded();
    }
    function trackRow(t, i) {
      const play = h('button', { class: 'mu-cv', title: 'Écouter', style: t.image ? { backgroundImage: `url("${t.image}")` } : null, html: `<span>${icon('play')}</span>` });
      const artists = h('span', { class: 'mu-ar' });
      (t.artists || '').split(', ').forEach((a, k) => { if (k) artists.append(', '); artists.append(h('button', { class: 'mu-alink', title: 'Voir les titres de ' + a, onclick: () => run({ artist: { name: a } }) }, a)); });
      const el = h('div', { class: 'mu-tr' + (inProject(t) ? ' in' : '') },
        h('span', { class: 'mu-n' }, i + 1), play,
        h('div', { class: 'mu-ti' }, h('b', { title: t.name }, t.name, t.explicit ? h('em', { title: 'Explicite' }, 'E') : null), artists),
        h('span', { class: 'mu-why', title: t.why || '' }, t.why || [t.album, t.year].filter(Boolean).join(' · ')),
        h('span', { class: 'mu-yr' }, t.year || ''), h('span', { class: 'mu-du' }, muDur(t.ms)),
        h('div', { class: 'mu-acts' },
          inProject(t) ? h('span', { class: 'chip ok' }, 'Dans le projet') : h('button', { class: 'btn sm primary', html: icon('plus') + 'Projet', onclick: () => addTrack(t) }),
          h('button', { class: 'btn icon sm ghost', title: 'Ouvrir dans Spotify', html: icon('external'), onclick: () => Bridge.call('openURL', { url: t.url }) })));
      play.onclick = () => { const open = el.querySelector('.sp-embed'); if (open) { open.remove(); el.classList.remove('open'); return; } $$('.mu-tr.open .sp-embed', out).forEach((x) => { x.closest('.mu-tr').classList.remove('open'); x.remove(); }); el.classList.add('open'); el.append(spotifyEmbed(t.id)); };
      return el;
    }
    function artistCard(a) {
      const moods = [...(a.moods || '')].map((l) => (MU_MOODS.find((m) => m[1] === l) || [])[0]).filter(Boolean).slice(0, 2);
      return h('button', { class: 'mu-artist', title: 'Voir ses titres', onclick: () => run({ artist: a }) },
        h('span', { class: 'mu-aimg', style: a.image ? { backgroundImage: `url("${a.image}")` } : null, html: a.image ? '' : icon('user') }),
        h('b', null, a.name), h('small', null, [a.genre, ...moods].filter(Boolean).join(' · ') || 'Artiste'));
    }
    function sorted(list) {
      const L = list.slice();
      if (S.sort === 'pop') L.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
      else if (S.sort === 'new') L.sort((a, b) => String(b.year || '').localeCompare(String(a.year || '')));
      else if (S.sort === 'short') L.sort((a, b) => (a.ms || 1e9) - (b.ms || 1e9));
      return L;
    }
    let lastKrotos = '';
    function sfxList(list) {
      const drop = h('div', { class: 'mu-drop', html: `${icon('download')}<span><b>Glisse ici les sons exportés de Krotos</b> — ils rejoignent les effets sonores du projet.</span>` });
      const box = h('div', { class: 'mu-sfx' }, ...list.map((s) => h('div', { class: 'mu-sfx-row' },
        h('span', { class: 'tile sm round', style: { '--tc': 'var(--c-pink)' }, html: icon('wave') }),
        h('div', { class: 'grow' }, h('b', null, s.nom), h('small', null, [s.usage, s.mots_cles].filter(Boolean).join(' · '))),
        h('button', { class: 'btn sm', html: icon('wave') + 'Chercher dans Krotos', title: 'Ouvre Krotos Studio ; les mots-clés sont copiés (⌘V dans sa recherche)', onclick: async () => {
          lastKrotos = s.nom;
          try { await Bridge.call('krotosOpen', { keywords: s.mots_cles || s.nom }); toast('Krotos Studio ouvert', `« ${s.mots_cles} » copié : ⌘V dans la recherche`); }
          catch (e) { toast('Krotos', e.message, 'err'); }
        } }),
        h('button', { class: 'btn icon sm ghost', title: 'Copier les mots-clés', html: icon('copy'), onclick: () => navigator.clipboard.writeText(s.mots_cles || s.nom).then(() => toast('Copié', s.mots_cles)) }))));
      drop.addEventListener('dragover', (e) => { if (Array.from(e.dataTransfer.types).includes('Files')) { e.preventDefault(); drop.classList.add('on'); } });
      drop.addEventListener('dragleave', () => drop.classList.remove('on'));
      drop.addEventListener('drop', async (e) => {
        e.preventDefault(); e.stopPropagation(); drop.classList.remove('on');
        const files = Array.from(e.dataTransfer.files || []).filter((f) => /^audio\//.test(f.type) || /\.(wav|aiff?|mp3|m4a|flac|caf)$/i.test(f.name));
        if (!files.length) { toast('Seuls les fichiers audio', '', 'err'); return; }
        for (const f of files) {
          try {
            const r = await storeDroppedFile(f, 'Sons/' + safeFolder(p.title));
            const m = Media.add({ path: r.path, name: f.name, size: f.size }, 'SFX', [slugify(p.title), 'krotos']);
            p.sounds.push({ id: uid('so'), kind: 'SFX', mediaId: m.id, title: m.name, note: lastKrotos ? 'Krotos · ' + lastKrotos : 'Krotos' });
          } catch (er) { toast('Import impossible', er.message, 'err'); }
        }
        save(); ch(); toast(files.length > 1 ? `${files.length} sons ajoutés` : 'Son ajouté', 'Effets sonores du projet'); onAdded && onAdded();
      });
      return h('div', { class: 'mu-sfxwrap' }, box, drop);
    }
    function drawOut() {
      out.innerHTML = '';
      const L = p.musicLast;
      if (!L || L.v !== 3) return;
      const ld = L.loading || {};
      const F = L.found;
      const more = ['cat', 'ai', 'artist'].includes(L.kind) || (L.kind === 'title' && L.artists.length);
      out.append(h('div', { class: 'mu-res-head' },
        F && F.image ? h('span', { class: 'mu-hav' + (F.type === 'artist' ? ' round' : ''), style: { backgroundImage: `url("${F.image}")` } }) : null,
        h('div', { class: 'grow' },
          h('small', { class: 'mu-kind' }, { text: 'Recherche', title: 'Titre trouvé', artist: 'Artiste', cat: L.understood ? 'Compris' : 'Catégories', ai: 'Ambiance', sfx: 'Bruitages' }[L.kind] || ''),
          h('h3', { class: 'mu-label' }, L.label || '…'), L.intention ? h('p', { class: 'mu-int' }, L.intention) : null, L.sub ? h('p', { class: 'mu-sub' }, L.sub) : null),
        more && !busy ? h('button', { class: 'btn sm', html: icon('rotate') + 'Autres propositions', title: 'D’autres artistes pour la même recherche', onclick: () => (L.kind === 'artist' ? run({ artist: { name: L.found.name, image: L.found.image } }) : L.kind === 'title' ? run() : run()) }) : null,
        h('button', { class: 'btn icon sm ghost', title: 'Effacer les résultats', html: icon('x'), onclick: () => { p.musicLast = null; S.explore = true; ch(); drawOut(); drawExplore(); } })));
      if (L.error) out.append(h('p', { class: 'mu-note' }, L.error));
      // Humeur ou époque seule : proposer de préciser le genre
      if (L.kind === 'cat' && !S.genre && !busy) {
        const ml = S.mood && (MU_MOODS.find((m) => m[0] === S.mood) || [])[1];
        const gs = MU_GENRES.filter((g) => !ml || MU_ARTISTS.some((a) => a.genre === g.k && a.moods.includes(ml)));
        out.append(h('div', { class: 'mu-refine' }, h('span', { class: 'mu-lbl' }, 'Préciser le genre'), ...gs.map((g) => h('button', { class: 'mu-chip', style: { '--mc': `var(--c-${g.c})` }, onclick: () => { S.genre = g.k; refresh(); } }, h('i'), g.k))));
      }
      const tabs = [
        ['tracks', L.kind === 'artist' ? 'Ses titres' : 'Titres', L.tracks],
        ['vein', L.kind === 'ai' ? 'Propositions' : 'Dans la même veine', L.vein],
        ['artists', L.kind === 'cat' ? 'Artistes' : L.kind === 'ai' ? 'Artistes proposés' : 'Artistes proches', L.artists],
        ['sfx', 'Bruitages', L.sfx]].filter(([k, , list]) => list.length || ld[k]);
      if (!tabs.length) {
        if (!busy && !L.error) out.append(h('div', { class: 'mu-empty' }, h('b', null, 'Rien trouvé'), h('span', null, 'Vérifie l’orthographe, ou choisis un genre et une humeur dans « Explorer par catégories ».')));
        else if (busy) out.append(h('div', { class: 'mu-wait' }, h('span', { class: 'spin' }), 'Recherche…'));
        return;
      }
      if (!tabs.some(([k]) => k === S.tab)) S.tab = (tabs.find(([, , list]) => list.length) || tabs[0])[0];
      const bar = h('div', { class: 'mu-tabs', role: 'tablist' }, ...tabs.map(([k, l, list]) => h('button', { class: S.tab === k ? 'on' : '', role: 'tab', 'aria-selected': String(S.tab === k), onclick: () => { S.tab = k; drawOut(); } }, l, ld[k] ? h('span', { class: 'spin' }) : h('span', { class: 'mu-cnt' }, list.length))));
      const cur = tabs.find(([k]) => k === S.tab);
      if (['tracks', 'vein'].includes(S.tab) && cur[2].length > 1) {
        const sel = h('select', { class: 'mu-sort', 'aria-label': 'Trier' }, ...[['rel', 'Pertinence'], ['pop', 'Popularité'], ['new', 'Plus récents'], ['short', 'Plus courts']].map(([v, l]) => h('option', { value: v }, l)));
        sel.value = S.sort; sel.addEventListener('change', () => { S.sort = sel.value; drawOut(); });
        bar.append(h('span', { class: 'spacer' }), sel);
      }
      out.append(bar);
      const list = cur[2];
      if (!list.length) { out.append(h('div', { class: 'mu-wait' }, h('span', { class: 'spin' }), S.tab === 'sfx' ? 'Recherche des bruitages…' : L.kind === 'ai' ? 'L’IA de ton Mac choisit des artistes…' : 'Recherche des titres sur Spotify…')); return; }
      if (S.tab === 'artists') out.append(h('div', { class: 'mu-artists' }, ...list.map(artistCard)));
      else if (S.tab === 'sfx') out.append(sfxList(list));
      else out.append(h('div', { class: 'mu-list' }, ...sorted(list).map(trackRow)));
    }
    drawModes(); drawChips(); drawExplore(); drawOut();
  },

  /* Ligne d'un titre Spotify gardé dans le projet */
  row(s, usage, del) {
    const sp = s.spotify;
    const el = h('div', { class: 'track sp-track' },
      h('button', { class: 'play', title: 'Écouter', style: sp.image ? { backgroundImage: `url("${sp.image}")` } : null, html: icon('play'), onclick: () => { const x = el.nextElementSibling; if (x && x.classList.contains('sp-embed')) x.remove(); else el.after(spotifyEmbed(sp.id)); } }),
      h('div', { class: 'name', html: `${esc(s.title || '')}<small>Spotify${sp.year ? ' · ' + esc(sp.year) : ''}${sp.ms ? ' · ' + Math.floor(sp.ms / 60000) + ':' + String(Math.round(sp.ms / 1000) % 60).padStart(2, '0') : ''}</small>` }),
      usage, h('button', { class: 'btn icon sm ghost', title: 'Ouvrir dans Spotify', html: icon('external'), onclick: () => Bridge.call('openURL', { url: s.url }) }), del);
    return el;
  }
};

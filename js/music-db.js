/* Plateau — base d'artistes de référence pour la recherche de son.
   Le filtre « genre: » de Spotify est peu fiable et l'IA du Mac invente des artistes :
   on part d'artistes connus, classés à la main par genre, humeur et époque, puis Spotify donne leurs vrais titres.
   Format : « Nom:humeurs:époques ». Humeurs : S sombre, T tension, E énergie, J joyeux, M mélancolie, R romantique, P planant, Q épique, C chill.
   Époques : 7 = 70s, 8 = 80s, 9 = 90s, 0 = 2000s, 1 = 2010s, 2 = 2020s. */
'use strict';

const MU_GENRES = [
  { k: 'Rap FR', c: 'blue', d: 'Ninho, PNL, Damso…', a: 'Ninho:EJ:12|PNL:MPS:12|Damso:SMR:12|Jul:JE:12|Nekfeu:MQ:12|SCH:ST:12|Booba:SE:012|Laylow:SPT:12|Orelsan:MJ:012|Hamza:RCP:12|Tiakola:RCJ:2|Gazo:SET:2|Werenoi:SE:2|Lomepal:MP:12|Alpha Wann:TE:12|IAM:QS:9|Suprême NTM:ET:9|MC Solaar:CJ:9|Diam\'s:ME:0|Kery James:MQ:01|Josman:CP:12|Niska:JE:12|Disiz:MP:012|Freeze Corleone:STQ:2|Zola:E:12' },
  { k: 'Drill', c: 'violet', d: 'Central Cee, Gazo, Pop Smoke…', a: 'Central Cee:EC:2|Gazo:SE:2|Digga D:ST:12|Headie One:SM:12|Pop Smoke:SE:12|Fivio Foreign:E:2|Kerchak:ST:2|Freeze Corleone:STQ:2|Unknown T:S:12|Russ Millions:EJ:12|Tion Wayne:EJ:12|Ice Spice:J:2|Nemzzz:SC:2|Sheff G:S:12|Kay Flock:ST:2' },
  { k: 'Trap', c: 'red', d: 'Travis Scott, Future, Metro…', a: 'Travis Scott:SEP:12|Future:SP:12|Metro Boomin:STQ:12|21 Savage:S:12|Young Thug:PE:12|Migos:EJ:1|Lil Baby:EM:12|Gunna:CP:12|Playboi Carti:EP:12|Don Toliver:PR:2|Kodak Black:M:12|Lil Uzi Vert:EJ:12|Ken Carson:E:2|Gucci Mane:E:01|Kendrick Lamar:TQ:12' },
  { k: 'R&B', c: 'pink', d: 'The Weeknd, SZA, Frank Ocean…', a: 'The Weeknd:SRP:12|SZA:RMC:12|Frank Ocean:MPR:12|Daniel Caesar:RC:12|H.E.R.:RC:12|Brent Faiyaz:RCS:12|Summer Walker:RM:2|Usher:RE:90|Alicia Keys:RM:01|Beyoncé:EJ:012|Jorja Smith:MC:12|Giveon:MR:2|Aaliyah:R:9|Kehlani:RC:12|6LACK:PM:12|Tems:CR:2' },
  { k: 'Afro', c: 'orange', d: 'Burna Boy, Wizkid, Rema…', a: 'Burna Boy:JE:12|Wizkid:JRC:12|Rema:JE:2|Ayra Starr:J:2|Asake:EJ:2|Davido:JE:12|Tyla:RC:2|Fally Ipupa:R:012|Aya Nakamura:JE:12|Dadju:R:12|Tiakola:RC:2|Uncle Waffles:EC:2|Kabza De Small:CE:2|Fireboy DML:R:12|Omah Lay:MC:2|Tems:CR:2' },
  { k: 'Pop', c: 'yellow', d: 'Dua Lipa, Billie Eilish, Angèle…', a: 'Dua Lipa:JE:12|Harry Styles:J:12|Billie Eilish:MSP:12|Taylor Swift:MJ:12|Ed Sheeran:RM:12|Angèle:J:12|Stromae:MS:12|Clara Luciani:RJ:12|Lana Del Rey:MP:12|Olivia Rodrigo:ME:2|Sabrina Carpenter:J:2|Christine and the Queens:P:12|Coldplay:QJ:012|Michael Jackson:JE:8|Madonna:JE:8|Pomme:M:12|Zaho de Sagazan:MS:2|Bruno Mars:JR:12|Rihanna:E:01' },
  { k: 'Électro', c: 'lime', d: 'Daft Punk, Justice, Fred again..', a: 'Daft Punk:JE:90|Justice:EQ:012|Fred again..:MP:2|Disclosure:EJ:12|The Chemical Brothers:ET:90|Moderat:PS:12|Bicep:PE:12|Jamie xx:PJ:12|Kaytranada:CJ:12|Gesaffelstein:ST:12|Flume:P:12|Calvin Harris:JE:12|Aphex Twin:PS:9|Air:CP:90|Caribou:JP:12|Four Tet:PC:12|Skrillex:E:12' },
  { k: 'House', c: 'green', d: 'Purple Disco Machine, Fisher…', a: 'Purple Disco Machine:JE:12|Peggy Gou:JE:2|Fisher:E:12|Chris Lake:E:2|Dom Dolla:E:2|John Summit:E:2|Kerri Chandler:CP:90|Bob Sinclar:J:0|Martin Solveig:J:01|Duke Dumont:E:1|MK:E:12|Folamour:JC:12|Disclosure:EJ:12|Kaytranada:CJ:12' },
  { k: 'Synthwave', c: 'violet', d: 'Kavinsky, The Midnight, M83…', a: 'Kavinsky:STP:12|The Midnight:MP:12|Carpenter Brut:TE:12|Perturbator:ST:12|FM-84:MR:12|Gunship:EP:12|Timecop1983:RP:12|College:PR:01|Mitch Murder:JE:12|Lazerhawk:PE:1|M83:QP:012|Electric Youth:R:1|Com Truise:P:1|Power Glove:T:1' },
  { k: 'Lo-fi', c: 'sand', d: 'Nujabes, Jinsang, Kupla…', a: 'Nujabes:CP:0|J Dilla:C:0|Tomppabeats:CM:1|Idealism:CM:1|Jinsang:CR:1|Kupla:CP:12|Philanthrope:C:12|potsu:CJ:1|eevee:CP:12|Kudasai:MP:1|Elijah Who:CM:1|Nymano:C:12|Bonobo:PC:012' },
  { k: 'Rock', c: 'red', d: 'Arctic Monkeys, Nirvana, Queen…', a: 'Arctic Monkeys:ES:012|The Strokes:EJ:01|Nirvana:SE:9|Radiohead:MPS:901|Queen:QJ:78|Led Zeppelin:EQ:7|The Rolling Stones:EJ:78|Foo Fighters:E:01|Tame Impala:P:12|Muse:QT:01|Royal Blood:ES:12|The Black Keys:E:01|Pink Floyd:PQ:7|Red Hot Chili Peppers:JE:90|Noir Désir:SM:9|Téléphone:E:8|Indochine:MS:801|The Cure:MS:8|Gorillaz:CP:012' },
  { k: 'Jazz', c: 'yellow', d: 'Miles Davis, Nina Simone…', a: 'Miles Davis:CPS:7|John Coltrane:QP:|Chet Baker:MR:|Bill Evans:MCP:|Nina Simone:MS:7|Herbie Hancock:EJ:78|Kamasi Washington:Q:12|BADBADNOTGOOD:CP:12|Robert Glasper:C:12|Ella Fitzgerald:JR:|Esbjörn Svensson Trio:MP:0|GoGo Penguin:TP:12|Ibrahim Maalouf:QE:12|Norah Jones:RC:0|Gregory Porter:R:12|Snarky Puppy:E:12' },
  { k: 'Soul & funk', c: 'orange', d: 'Stevie Wonder, Amy Winehouse…', a: 'James Brown:E:7|Stevie Wonder:JR:78|Marvin Gaye:RM:7|Earth, Wind & Fire:JE:78|Prince:ER:8|Al Green:R:7|Curtis Mayfield:CS:7|Aretha Franklin:QR:7|Bill Withers:MC:7|Chic:J:78|Amy Winehouse:MR:0|Anderson .Paak:JE:12|Vulfpeck:J:12|Michael Kiwanuka:MP:12|Leon Bridges:RC:12|Jamiroquai:JE:90' },
  { k: 'Cinématique', c: 'blue', d: 'Hans Zimmer, Göransson…', a: 'Hans Zimmer:QT:012|Ludwig Göransson:QT:12|Hildur Guðnadóttir:SM:12|Jóhann Jóhannsson:MP:12|Max Richter:MP:012|Ennio Morricone:QM:78|John Williams:QJ:78|Trent Reznor:ST:12|Clint Mansell:MT:01|Ramin Djawadi:QS:12|Two Steps from Hell:QE:12|Alexandre Desplat:MR:012|Vangelis:PQ:8|Mica Levi:ST:12|Junkie XL:ET:12|Gustavo Santaolalla:M:01|Cliff Martinez:PS:12' },
  { k: 'Piano', c: 'sand', d: 'Einaudi, Tiersen, Nils Frahm…', a: 'Ludovico Einaudi:MP:012|Yann Tiersen:MJ:01|Nils Frahm:PM:12|Ólafur Arnalds:MP:12|Max Richter:MP:012|Joep Beving:MP:12|Philip Glass:PT:8|Erik Satie:MP:|Chilly Gonzales:JC:012|Hania Rani:MP:2|Ryuichi Sakamoto:MP:89|Claude Debussy:RP:|Frédéric Chopin:MR:|Agnes Obel:MS:12|Keaton Henson:M:1' },
  { k: 'Ambient', c: 'green', d: 'Brian Eno, Jon Hopkins…', a: 'Brian Eno:P:78|Stars of the Lid:PM:90|Tim Hecker:SP:12|William Basinski:MP:0|Jon Hopkins:PQ:12|Hammock:MP:12|Helios:PC:01|Biosphere:SP:9|Grouper:MP:1|Loscil:P:01|Boards of Canada:PM:90|Sigur Rós:QP:01|Moby:PM:90|Burial:SP:01' }
];
const MU_MOODS = [['Sombre', 'S', '#6e6ade'], ['Tension', 'T', '#e5484d'], ['Énergie', 'E', '#f76b15'], ['Joyeux', 'J', '#f5b700'], ['Mélancolie', 'M', '#3e63dd'], ['Romantique', 'R', '#d6409f'], ['Planant', 'P', '#8e4ec6'], ['Épique', 'Q', '#12a594'], ['Chill', 'C', '#46a758']];
const MU_ERAS = [['70s', '7', 1970, 1979], ['80s', '8', 1980, 1989], ['90s', '9', 1990, 1999], ['2000s', '0', 2000, 2009], ['2010s', '1', 2010, 2019], ['2020s', '2', 2020, 2026], ['Sorties récentes', '2', 2025, 2026]];

const MU_ARTISTS = (() => {
  const out = [];
  for (const g of MU_GENRES) for (const row of g.a.split('|')) {
    const [name, moods = '', eras = ''] = row.split(':');
    out.push({ name, genre: g.k, moods, eras });
  }
  return out;
})();
const muN = (s) => norm(s).replace(/[^a-z0-9]+/g, ' ').trim();

/* Comprendre une phrase : genre, humeur, époque. Renvoie aussi ce qui reste une fois ces mots retirés. */
const MU_DETECT = {
  genre: [[/\brap (fr|francais|français)\b|\brap\b|hip.?hop|\brappeur/, 'Rap FR'], [/\bdrill\b/, 'Drill'], [/\btrap\b|808/, 'Trap'], [/\br.?n.?b\b|\brnb\b/, 'R&B'],
    [/\bafro|amapiano|afrobeat|zouk|kompa/, 'Afro'], [/\bpop\b|variet/, 'Pop'], [/electro|techno|\bclub\b|\bedm\b/, 'Électro'], [/\bhouse\b|disco/, 'House'],
    [/synthwave|retrowave|synth ?80|outrun/, 'Synthwave'], [/lo.?fi\b|lofi/, 'Lo-fi'], [/\brock\b|guitare|grunge|punk/, 'Rock'], [/\bjazz|swing|saxo/, 'Jazz'],
    [/\bsoul\b|\bfunk|groove|motown/, 'Soul & funk'], [/cinema|cinéma|\bfilm\b|orchestr|bande originale|\bbo\b|\bost\b|score|trailer|bande.annonce/, 'Cinématique'],
    [/\bpiano\b|classique|neo.?classi/, 'Piano'], [/ambient|ambiant|nappe|drone|atmosph/, 'Ambient']],
  mood: [[/tension|suspense|angoiss|thriller|\bpeur\b|stress|traque/, 'T'],
    [/energi|énergi|action|course|poursuite|sport|hype|puissan|rapide|nerveu|bagarre|combat|dynamique/, 'E'], [/joie|joyeu|heureu|\bfete\b|fête|happy|ensoleil|\bete\b|été|festi|sourire|fun\b/, 'J'],
    [/triste|melancol|mélancol|nostalg|chagrin|pluie|\bsad\b|deuil|solitude|regret|larme/, 'M'], [/amour|romant|\blove\b|sensuel|tendre|douceur|couple|baiser/, 'R'],
    [/planant|reve|rêve|dreamy|aerien|aérien|flott|espace|hypno|contemplat/, 'P'], [/epique|épique|hero|héro|grandios|victoire|triomph|majestu/, 'Q'],
    [/chill|detendu|détendu|calme|tranquille|\bzen\b|\bcool\b|relax|doux|douce|apaisant|lent\b/, 'C'], [/sombre|\bdark\b|\bnoir|menac|inquiet|nuit|nocturne/, 'S']],
  era: [[/70|seventies|soixante.dix/, '70s'], [/80|eighties|quatre.vingt\b/, '80s'], [/90|nineties|quatre.vingt.dix/, '90s'], [/2000|\b00s\b/, '2000s'], [/2010|\b10s\b/, '2010s'],
    [/2020|\b20s\b|recent|récent|actuel|tendance|en vogue|du moment|nouveaut|\bhit/, 'Sorties récentes']]
};
const MU_STOP = new Set('un une des le la les de du d l et ou a au aux en dans sur pour avec sans qui que quoi son sons musique musiques morceau morceaux titre titres style ambiance genre type truc vibe vibes annee annees années année plan scene scène clip pub film quelque chose comme tres très plus un peu bien'.split(' '));
function muDetect(text) {
  const t = ' ' + norm(text) + ' ';
  const pick = (list) => { for (const [re, v] of list) if (re.test(t)) return v; return null; };
  const genre = pick(MU_DETECT.genre), mood = pick(MU_DETECT.mood), era = pick(MU_DETECT.era);
  let rest = t;
  for (const list of Object.values(MU_DETECT)) for (const [re] of list) rest = rest.replace(new RegExp(re.source, 'g'), ' ');
  const left = rest.split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !MU_STOP.has(w));
  return { genre, mood: mood ? MU_MOODS.find((m) => m[1] === mood)[0] : null, era, left };
}

/* Choisir des artistes selon les filtres, en évitant ceux déjà proposés */
function muPickArtists({ genre, mood, era, like }, exclude, n = 8) {
  const ml = mood && (MU_MOODS.find((m) => m[0] === mood) || [])[1];
  const el = era && (MU_ERAS.find((e) => e[0] === era) || [])[1];
  let c = MU_ARTISTS.filter((a) => !genre || a.genre === genre);
  if (like) c = c.filter((a) => muN(a.name) !== muN(like.name));
  const strict = (list, ok) => { const s = list.filter(ok); return s.length >= 4 ? s : list; };
  if (ml) c = strict(c, (a) => a.moods.includes(ml));
  if (like && like.moods) c = strict(c, (a) => [...like.moods].some((x) => a.moods.includes(x)));
  if (el) c = strict(c, (a) => a.eras.includes(el));
  const seen = new Set(), list = [];
  for (const a of c.map((a) => [a, Math.random()]).sort((x, y) => x[1] - y[1]).map((x) => x[0])) {
    const k = muN(a.name);
    if (seen.has(k)) continue; seen.add(k);
    list.push(a);
  }
  const fresh = list.filter((a) => !exclude.has(muN(a.name)));
  return (fresh.length >= Math.min(n, 4) ? fresh : list).slice(0, n);
}

/* Les vrais titres de ces artistes sur Spotify, mélangés artiste par artiste */
async function muArtistTracks(sp, artists, era, per = 3) {
  const e = era && MU_ERAS.find((x) => x[0] === era);
  const res = await musicPool(artists, 4, async (a) => {
    const base = `artist:"${a.name}"`;
    let r = await sp({ q: base + (e ? ` year:${e[2]}-${e[3]}` : ''), limit: 8 }).catch(() => []);
    let mine = r.filter((t) => muN(t.artists).includes(muN(a.name)));
    if (!mine.length && e) { r = await sp({ q: base, limit: 8 }).catch(() => []); mine = r.filter((t) => muN(t.artists).includes(muN(a.name))); }
    mine.sort((x, y) => (y.popularity || 0) - (x.popularity || 0));
    a.image = a.image || (mine[0] && mine[0].image) || '';
    a.found = mine.length;
    const why = [a.genre, ...[...(a.moods || '')].map((l) => (MU_MOODS.find((m) => m[1] === l) || [])[0]).filter(Boolean).slice(0, 2)].filter(Boolean).join(' · ');
    return mine.slice(0, per).map((t) => Object.assign(t, { why: t.why || why }));
  });
  const lists = res.map((x) => (Array.isArray(x) ? x : [])), out = [], seen = new Set();
  for (let i = 0; i < per; i++) for (const l of lists) { const t = l[i]; if (t && !seen.has(t.id) && !seen.has(muN(t.name))) { seen.add(t.id); seen.add(muN(t.name)); out.push(t); } }
  return out;
}

/* L'artiste est-il dans la base ? Sinon, deviner son genre d'après ceux que donne Spotify */
function muLike(name, spGenres) {
  const hits = MU_ARTISTS.filter((a) => muN(a.name) === muN(name));
  if (hits.length) return { name, genre: hits[0].genre, moods: hits.map((a) => a.moods).join('') };
  const g = (spGenres || []).join(' ');
  if (!g) return null;
  const d = muDetect(g);
  return d.genre ? { name, genre: d.genre, moods: '' } : null;
}

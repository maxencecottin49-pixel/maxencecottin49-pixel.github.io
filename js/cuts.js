/* Plateau — découpage d'une vidéo en plans : repère les coupes, mesure le rythme, explique le montage. */
'use strict';

const Cuts = (() => {
  const GW = 12, GH = 20;
  /* Empreinte d'une image : couleurs (histogramme) + composition (petite grille normalisée en lumière) */
  function sig(src) {
    return new Promise((res) => {
      const im = new Image();
      im.onerror = () => res(null);
      im.onload = () => {
        const c = document.createElement('canvas'); c.width = GW * 2; c.height = GH * 2;
        const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height);
        const d = x.getImageData(0, 0, c.width, c.height).data, n = c.width * c.height;
        const hist = new Float32Array(64), grid = new Float32Array(GW * GH * 3); let lum = 0;
        for (let i = 0; i < n; i++) {
          const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
          hist[(r >> 6) * 16 + (g >> 6) * 4 + (b >> 6)] += 1 / n;
          const k = ((Math.floor(i / c.width) >> 1) * GW + ((i % c.width) >> 1)) * 3;
          grid[k] += r / 4; grid[k + 1] += g / 4; grid[k + 2] += b / 4; lum += (r * 0.3 + g * 0.59 + b * 0.11) / n;
        }
        res({ hist, grid, lum });
      };
      im.src = src;
    });
  }
  /* 0 = même image, 1 = tout a changé. Un simple mouvement de caméra garde les mêmes couleurs : la composition compte moins. */
  function dist(a, b) {
    let h = 0; for (let i = 0; i < 64; i++) h += Math.abs(a.hist[i] - b.hist[i]); h /= 2;
    let best = 1e9;
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { // petit décalage toléré (caméra portée)
      let s = 0, n = 0;
      for (let y = 1; y < GH - 1; y++) for (let x = 1; x < GW - 1; x++) for (let c = 0; c < 3; c++) { s += Math.abs(a.grid[(y * GW + x) * 3 + c] - b.grid[((y + dy) * GW + x + dx) * 3 + c]); n++; }
      best = Math.min(best, s / n / 255);
    }
    return 0.45 * h + 0.55 * Math.min(1, best * 3);
  }
  const median = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };

  /* frames : [{ t, u }] → instants des coupes. sens : 0 (peu de coupes) … 1 (beaucoup) */
  async function detect(frames, sens = 0.5) {
    const sg = []; for (const f of frames) sg.push(await sig(f.u));
    const n = frames.length, d = new Array(n).fill(0);
    for (let i = 1; i < n; i++) d[i] = sg[i] && sg[i - 1] ? dist(sg[i - 1], sg[i]) : 0;
    const floor = 0.30 - 0.2 * sens, k = 4.2 - 2.4 * sens, cuts = [];
    for (let i = 1; i < n; i++) {
      if (d[i] < floor || !sg[i] || !sg[i - 1]) continue;
      const sure = d[i] > 0.42; // tout change d'un coup : c'est une coupe, même au milieu d'un montage très rapide
      if (!sure && (d[i] < d[i - 1] || d[i] <= (d[i + 1] || 0))) continue;
      if (!sure) {
        const L = [], R = []; for (let j = 1; j <= 6; j++) { if (i - j > 0) L.push(d[i - j]); if (i + j < n) R.push(d[i + j]); }
        const calm = d[i] > 0.3 ? Math.min(L.length ? median(L) : 9, R.length ? median(R) : 9) : median([...L, ...R]);
        if (d[i] < k * calm + 0.04) continue;
      }
      if (i > 1 && i + 1 < n && sg[i + 1] && dist(sg[i - 1], sg[i + 1]) < floor * 0.55) continue; // flash : l'image d'avant revient juste après
      if (sg[i].lum < 9 && sg[i].lum < sg[i - 1].lum && sg[i - 1].lum < (sg[Math.max(0, i - 3)] || sg[i - 1]).lum * 0.8) continue; // fondu au noir
      if (cuts.length && i - cuts[cuts.length - 1] < 2 && !(sure && d[cuts[cuts.length - 1]] > 0.42)) { if (d[i] > d[cuts[cuts.length - 1]]) cuts[cuts.length - 1] = i; continue; }
      cuts.push(i);
    }
    // fin en fondu au noir : le noir qui reste n'est pas un plan
    while (cuts.length && sg.slice(cuts[cuts.length - 1]).every((g) => !g || g.lum < 14)) cuts.pop();
    return { cuts: cuts.map((i) => ({ i, t: frames[i].t, a: frames[i - 1].t, force: +d[i].toFixed(2) })), d };
  }
  const SIZES = ['', 'Plan large', 'Plan pied', 'Plan américain', 'Plan taille', 'Plan rapproché', 'Gros plan', 'Très gros plan', 'Détail / objet', 'Décor'];
  const MOVES = ['', 'Fixe', 'Léger mouvement', 'Mouvement rapide', 'Panoramique', 'Travelling', 'Zoom', 'Caméra portée', 'Ralenti'];
  /* Valeur de plan estimée d'après la taille du visage ou de la silhouette (à corriger à la main au besoin) */
  function sizeOf(f) {
    if (f.face > 0.5) return 'Très gros plan'; if (f.face > 0.27) return 'Gros plan'; if (f.face > 0.15) return 'Plan rapproché';
    if (f.face > 0.09) return 'Plan taille'; if (f.face > 0.055) return 'Plan américain';
    if (f.body > 0.62) return 'Plan pied'; if (f.body > 0 || f.face > 0) return 'Plan large';
    return '';
  }
  const FR = { drinking_glass: 'verre', drink: 'boisson', liquid: 'liquide', wine: 'vin', cocktail: 'cocktail', fruit: 'fruit', citrus_fruit: 'agrume', orange: 'orange', ice: 'glace', food: 'plat', people: 'personnes', person: 'personne', adult: 'personne', child: 'enfant', crowd: 'foule', hand: 'main', car: 'voiture', vehicle: 'véhicule', motorcycle: 'moto', bicycle: 'vélo', sky: 'ciel', cloudy: 'nuages', sunset_sunrise: 'coucher de soleil', night_sky: 'nuit', ocean: 'mer', water: 'eau', beach: 'plage', mountain: 'montagne', forest: 'forêt', tree: 'arbre', plant: 'plantes', flower: 'fleur', street: 'rue', road: 'route', building: 'bâtiment', skyscraper: 'immeubles', city: 'ville', interior_room: 'intérieur', screenshot: 'écran', computer: 'ordinateur', phone: 'téléphone', camera: 'caméra', optical_equipment: 'matériel optique', clothing: 'vêtements', shoes: 'chaussures', jewelry: 'bijou', eyeglasses: 'lunettes', sunglasses: 'lunettes de soleil', musical_instrument: 'instrument', microphone: 'micro', stage: 'scène', light: 'lumière', candle: 'bougie', fire: 'feu', smoking_item: 'fumée', dog: 'chien', cat: 'chat', animal: 'animal', furniture: 'meuble', table: 'table', chair: 'chaise', door: 'porte', window: 'fenêtre', knife: 'couteau', bottle: 'bouteille', coffee: 'café', cooking: 'cuisine', sport: 'sport', dancing: 'danse', text: 'texte', document: 'texte', sign: 'enseigne', art: 'image', neon: 'néon' };
  const say = (labels) => [...new Set((labels || []).map((l) => FR[l]).filter(Boolean))].slice(0, 3).join(', ');

  /* Rythme : chiffres puis explication en clair */
  function stats(shots, dur) {
    const L = shots.map((s) => Math.max(0.03, s.end - s.t)), n = L.length; if (!n) return null;
    const total = dur || shots[n - 1].end, avg = total / n, part = (a, b) => shots.filter((s) => s.t >= total * a && s.t < total * b).length;
    const iMax = L.indexOf(Math.max(...L)), iMin = L.indexOf(Math.min(...L));
    return { n, total, avg, min: L[iMin], max: L[iMax], iMin, iMax, per10: n / total * 10, thirds: [part(0, 1 / 3), part(1 / 3, 2 / 3), part(2 / 3, 1.01)], label: n === 1 ? 'Plan-séquence' : avg < 0.7 ? 'Très rapide' : avg < 1.5 ? 'Rapide' : avg < 3 ? 'Moyen' : 'Posé' };
  }
  const s1 = (v) => (v < 0.95 ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10).toString().replace('.', ',') + ' s';
  function explain(shots, dur) {
    const S = stats(shots, dur); if (!S) return '';
    if (S.n === 1) return `Un seul plan de ${s1(S.total)}, sans coupe : tout repose sur le mouvement et ce qui se passe dans l’image.`;
    const o = [`${S.n} plans en ${s1(S.total)}, soit ${s1(S.avg)} par plan en moyenne : un rythme ${S.label.toLowerCase()}.`];
    const [a, b, c] = S.thirds;
    // suite la plus longue de plans très courts, et l'endroit où elle tombe
    let raf = 0, at = 0; for (let i = 0, k = 0; i < S.n; i++) { if (shots[i].end - shots[i].t < 0.35) { k++; if (k > raf) { raf = k; at = shots[i - k + 1].t / S.total; } } else k = 0; }
    if (raf >= 3) o.push(at < 0.12 ? `Elle s’ouvre sur une rafale de ${raf} plans très courts : l’œil est accroché avant d’avoir tout compris.` : at > 0.75 ? `Elle finit sur une rafale de ${raf} plans très courts : un final qui claque.` : `Au milieu, une rafale de ${raf} plans très courts relance l’attention.`);
    if (S.n >= 6) {
      if (a >= 1.6 * Math.max(b, c)) o.push('Le début est le plus découpé : il accroche tout de suite, puis le montage se pose.');
      else if (c >= 1.6 * Math.max(1, a)) o.push('Le montage accélère vers la fin : la tension monte.');
      else if (a >= 1.6 * Math.max(1, c)) o.push('Le montage ralentit : la fin laisse le temps de regarder.');
      else if (b >= 1.6 * Math.max(a, c)) o.push('Le milieu est le plus rapide, avec un début et une fin plus calmes.');
      else o.push(raf >= 3 ? 'Autour, le rythme reste régulier, comme calé sur une pulsation.' : 'Le rythme reste régulier du début à la fin, comme calé sur une pulsation.');
    }
    const h0 = shots[0].end - shots[0].t; if (h0 < 0.9 && raf < 3) o.push(`Le premier plan ne dure que ${s1(h0)} : l’accroche est immédiate.`);
    if (S.max > 2.2 * S.avg) o.push(`Le plan ${S.iMax + 1} respire (${s1(S.max)}) : c’est l’image à retenir.`);
    const sz = shots.map((s) => s.size).filter(Boolean);
    if (sz.length >= 3) { let ch = 0; for (let i = 1; i < sz.length; i++) if (sz[i] !== sz[i - 1]) ch++; o.push(ch / (sz.length - 1) > 0.6 ? 'Les valeurs de plan changent à presque chaque coupe : c’est ce qui rend le montage vivant.' : 'Les valeurs de plan se ressemblent : la continuité vient du sujet.'); }
    return o.join(' ');
  }

  /* Analyse complète d'une vidéo → { dur, ar, shots } ; keep : plans déjà notés à la main, repris s'ils tombent au même endroit */
  async function analyse(path, { sens = 0.5, keep = [], onStep } = {}) {
    onStep && onStep('Lecture des images…');
    const r = await Bridge.call('videoFrames', { path, fps: 10, w: 96, max: 900 });
    if (!r.frames || r.frames.length < 2) throw new Error('Vidéo trop courte ou illisible');
    const { cuts, d } = await detect(r.frames, sens);
    // précision à l'image près autour de chaque coupe
    let at = cuts.map((c) => c.t).filter((t) => t > 0.05);
    if (at.length === cuts.length && cuts.length && cuts.length <= 60) {
      onStep && onStep('Calage des coupes…');
      const ts = cuts.flatMap((c) => { const g = (c.t - c.a) / 4; return [c.a, c.a + g, c.a + 2 * g, c.a + 3 * g, c.t]; });
      const fine = await Bridge.call('videoFrames', { path, at: ts, w: 64 }).catch(() => null);
      if (fine && fine.frames.length === ts.length) {
        const sg = []; for (const f of fine.frames) sg.push(await sig(f.u));
        at = cuts.map((c, k) => { let b = 4, m = -1; for (let i = 1; i < 5; i++) { const x = sg[k * 5 + i], y = sg[k * 5 + i - 1]; if (x && y) { const v = dist(y, x); if (v > m) { m = v; b = i; } } } return ts[k * 5 + b]; });
      }
    }
    const t0 = [0, ...at], shots = t0.map((t, i) => ({ id: uid('s'), t: +t.toFixed(2), end: +(t0[i + 1] ?? r.dur).toFixed(2) })).filter((s) => s.end - s.t > 0.02);
    onStep && onStep('Une photo par plan…');
    await dress(path, shots);
    const step = r.frames[1].t - r.frames[0].t || 0.1;
    for (const s of shots) {
      const a = Math.ceil(s.t / step) + 1, b = Math.floor(s.end / step), l = d.slice(a, Math.max(a, b));
      if (l.length > 1) { const m = median(l); s.move = m < 0.022 ? 'Fixe' : m < 0.09 ? 'Léger mouvement' : 'Mouvement rapide'; }
      const old = keep.find((k) => Math.abs(k.t - s.t) < 0.12 && k.mine);
      if (old) Object.assign(s, { size: old.size, move: old.move, note: old.note, mine: true });
    }
    return { dur: r.dur, ar: r.w && r.h ? r.w / r.h : 9 / 16, shots };
  }
  /* Photo, valeur de plan et contenu, pris au milieu de chaque plan */
  async function dress(path, shots) {
    for (let i = 0; i < shots.length; i += 40) {
      const part = shots.slice(i, i + 40), r = await Bridge.call('videoFrames', { path, at: part.map((s) => s.t + (s.end - s.t) * 0.5), w: 200, look: true });
      // une image illisible est sautée par le Mac : on rapproche par l'instant
      for (const s of part) {
        const mid = s.t + (s.end - s.t) * 0.5, f = r.frames.find((x) => Math.abs(x.t - mid) < 0.02); if (!f) continue;
        s.thumb = f.u; if (!s.mine) { s.size = sizeOf(f) || (f.labels && f.labels.length ? 'Détail / objet' : ''); s.note = say(f.labels); }
      }
    }
    return shots;
  }
  return { sig, dist, detect, analyse, dress, stats, explain, SIZES, MOVES, s1 };
})();

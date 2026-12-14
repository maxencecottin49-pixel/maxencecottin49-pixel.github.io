/* Plateau — géographie des lieux : position, carte, trajets, soleil */
'use strict';

/* ---- Adresse → position, trajets (OpenStreetMap) ---- */
const Geo = {
  _q: Promise.resolve(), _last: 0, _routes: new Map(),
  async get(url) {
    if (Bridge.native) return JSON.parse(await Bridge.call('httpGet', { url }));
    const r = await fetch(url); if (!r.ok) throw new Error('Service indisponible'); return r.json();
  },
  ok(l) { return !!(l && l.geo && !l.geo.none && l.geo.q === String(l.address || '').trim() && isFinite(l.geo.lat)); },
  // une requête par seconde maximum (règle du service), résultat gardé dans la fiche
  geocode(l) {
    const q = String(l.address || '').trim();
    if (!q) return Promise.resolve(null);
    if (l.geo && l.geo.q === q) return Promise.resolve(l.geo.none ? null : l.geo);
    const run = async () => {
      if (l.geo && l.geo.q === q) return l.geo.none ? null : l.geo;
      const wait = Geo._last + 1100 - Date.now(); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      Geo._last = Date.now();
      try {
        const r = await Geo.get('https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=fr&q=' + encodeURIComponent(q));
        l.geo = r && r[0] ? { q, lat: Number(r[0].lat), lon: Number(r[0].lon), label: r[0].display_name || '' } : { q, none: true };
      } catch (e) { console.warn(e); return null; }
      return l.geo.none ? null : l.geo;
    };
    const pr = Geo._q.then(run, run);
    Geo._q = pr.catch(() => null);
    return pr;
  },
  km(a, b) {
    const R = 6371, r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lon - a.lon) * r;
    const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  },
  // temps de trajet en voiture entre tous les points (secondes, mètres) ; estimation si le service ne répond pas
  async table(pts) {
    const key = pts.map((g) => g.lat.toFixed(5) + ',' + g.lon.toFixed(5)).join(';');
    if (Geo._routes.has(key)) return Geo._routes.get(key);
    let out;
    try {
      const r = await Geo.get(`https://router.project-osrm.org/table/v1/driving/${pts.map((g) => `${g.lon.toFixed(6)},${g.lat.toFixed(6)}`).join(';')}?annotations=duration,distance`);
      if (r && r.code === 'Ok') out = { dur: r.durations, dist: r.distances, exact: true };
    } catch (e) { console.warn(e); }
    if (!out) {
      const d = pts.map((a) => pts.map((b) => Geo.km(a, b) * 1300));
      out = { dist: d, dur: d.map((row) => row.map((m) => (m / 1000 / 35) * 3600)), exact: false };
    }
    Geo._routes.set(key, out);
    return out;
  },
  dur(s) { if (s == null) return '—'; const m = Math.max(1, Math.round(s / 60)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; },
  dist(m) { if (m == null) return ''; return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',')} km`; }
};

/* ---- Soleil (calcul local, d'après les formules de SunCalc, BSD) ---- */
const Sun = (() => {
  const rad = Math.PI / 180, dayMs = 864e5, J1970 = 2440588, J2000 = 2451545, e = rad * 23.4397, J0 = 0.0009;
  const toDays = (d) => d.valueOf() / dayMs - 0.5 + J1970 - J2000;
  const fromJ = (j) => new Date((j + 0.5 - J1970) * dayMs);
  const decl = (l) => Math.asin(Math.sin(e) * Math.sin(l));
  const ra = (l) => Math.atan2(Math.sin(l) * Math.cos(e), Math.cos(l));
  const M_ = (d) => rad * (357.5291 + 0.98560028 * d);
  const L_ = (M) => M + rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + rad * 102.9372 + Math.PI;
  function position(date, lat, lon) {
    const lw = rad * -lon, phi = rad * lat, d = toDays(date), L = L_(M_(d)), dec = decl(L), H = rad * (280.16 + 360.9856235 * d) - lw - ra(L);
    const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
    const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
    return { az: ((az / rad + 180) % 360 + 360) % 360, alt: alt / rad };   // azimut : 0 = nord, 90 = est
  }
  function times(day, lat, lon) {
    const date = new Date(day + 'T12:00:00');
    const lw = rad * -lon, phi = rad * lat, d = toDays(date), n = Math.round(d - J0 - lw / (2 * Math.PI));
    const ds = J0 + lw / (2 * Math.PI) + n, M = M_(ds), L = L_(M), dec = decl(L);
    const Jnoon = J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
    const at = (h0) => {
      const w = Math.acos((Math.sin(h0 * rad) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec)));
      if (isNaN(w)) return [null, null];
      const a = J0 + (w + lw) / (2 * Math.PI) + n, Jset = J2000 + a + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
      return [fromJ(Jnoon - (Jset - Jnoon)), fromJ(Jset)];
    };
    const [rise, set] = at(-0.833), [dawn, dusk] = at(-6), [goldAm, goldPm] = at(6), [blueAm, bluePm] = at(-4);
    const noon = fromJ(Jnoon);
    return { rise, set, dawn, dusk, goldAm, goldPm, blueAm, bluePm, noon,
      riseAz: rise ? position(rise, lat, lon).az : null, setAz: set ? position(set, lat, lon).az : null, noonAlt: position(noon, lat, lon).alt };
  }
  const DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
  const dir = (az) => DIRS[Math.round(az / 22.5) % 16];
  const hm = (d) => (d ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '—');
  return { position, times, dir, hm };
})();

/* Jour de tournage le plus pertinent pour un lieu (automatique) */
function shootDayFor(p, l) {
  if (l.sunDate) return { date: l.sunDate, why: 'date choisie' };
  const evs = DB.events.filter((x) => x.projectId === p.id && x.type === 'Tournage').sort((a, b) => toDate(a.start) - toDate(b.start));
  const nm = norm(l.name || ''), st = norm(String(l.address || '').split(',')[0]);
  const here = evs.find((x) => x.location && ((nm && norm(x.location).includes(nm)) || (st && norm(x.location).includes(st))));
  if (here) return { date: isoDate(toDate(here.start)), why: 'tournage prévu ici' };
  const next = evs.find((x) => toDate(x.end || x.start) >= new Date()) || evs[0];
  if (next) return { date: isoDate(toDate(next.start)), why: 'jour de tournage' };
  if (p.startDate) return { date: p.startDate, why: 'début du tournage' };
  return { date: isoDate(new Date()), why: 'aujourd’hui (aucune date de tournage)' };
}

/* Carte « Soleil » : frise de la journée + heures clés */
function sunCard(p, l, onChange) {
  const box = h('div', { class: 'sun' });
  if (!Geo.ok(l)) { box.append(h('p', { class: 'dim', style: { margin: 0, fontSize: '13px' } }, l.address ? 'Recherche de l’adresse…' : 'Ajoute l’adresse : les heures du soleil se calculent toutes seules.')); return box; }
  const day = shootDayFor(p, l), t = Sun.times(day.date, l.geo.lat, l.geo.lon);
  const pick = h('input', { type: 'date', class: 'sun-date', value: day.date, title: 'Changer le jour' });
  pick.addEventListener('change', () => { l.sunDate = pick.value || ''; save(p); onChange && onChange(); });
  box.append(h('div', { class: 'sun-head' }, h('b', null, fmt.dateLong(day.date)), h('span', { class: 'dim' }, day.why), h('span', { style: { flex: 1 } }), pick,
    l.sunDate ? h('button', { class: 'btn sm ghost', title: 'Revenir au jour de tournage', onclick: () => { l.sunDate = ''; save(p); onChange && onChange(); } }, 'Auto') : null));
  if (!t.rise) { box.append(h('p', { class: 'dim' }, t.noonAlt > 0 ? 'Le soleil ne se couche pas ce jour-là.' : 'Le soleil ne se lève pas ce jour-là.')); return box; }
  // frise 0 h → 24 h : nuit, heure bleue, lumière dorée, jour
  const pc = (d) => (d ? ((d.getHours() * 60 + d.getMinutes()) / 1440) * 100 : 0);
  const seg = (a, b, cls) => (a && b ? `<i class="${cls}" style="left:${pc(a)}%;width:${Math.max(0.3, pc(b) - pc(a))}%"></i>` : '');
  const now = new Date(), isToday = isoDate(now) === day.date;
  box.append(h('div', { class: 'sun-bar', html: seg(t.dawn, t.rise, 'blue') + seg(t.rise, t.goldAm, 'gold') + seg(t.goldAm, t.goldPm, 'day') + seg(t.goldPm, t.set, 'gold') + seg(t.set, t.dusk, 'blue') +
    (isToday ? `<b class="now" style="left:${pc(now)}%"></b>` : '') + [6, 12, 18].map((x) => `<small style="left:${(x / 24) * 100}%">${x} h</small>`).join('') }));
  const row = (cls, label, value, sub) => h('div', { class: 'sun-row' }, h('i', { class: cls }), h('span', null, label), h('b', null, value), sub ? h('small', null, sub) : null);
  box.append(h('div', { class: 'sun-rows' },
    row('blue', 'Heure bleue', `${Sun.hm(t.dawn)} – ${Sun.hm(t.rise)}`),
    row('sunr', 'Lever', Sun.hm(t.rise), `${Sun.dir(t.riseAz)} · ${Math.round(t.riseAz)}°`),
    row('gold', 'Lumière dorée', `${Sun.hm(t.rise)} – ${Sun.hm(t.goldAm)}`),
    row('day', 'Midi solaire', Sun.hm(t.noon), `hauteur ${Math.round(t.noonAlt)}°`),
    row('gold', 'Lumière dorée', `${Sun.hm(t.goldPm)} – ${Sun.hm(t.set)}`),
    row('sunr', 'Coucher', Sun.hm(t.set), `${Sun.dir(t.setAz)} · ${Math.round(t.setAz)}°`),
    row('blue', 'Heure bleue', `${Sun.hm(t.set)} – ${Sun.hm(t.dusk)}`)));
  const len = (t.set - t.rise) / 6e4;
  box.append(h('p', { class: 'dim', style: { margin: '8px 0 0', fontSize: '12px' } }, `${Math.floor(len / 60)} h ${String(Math.round(len % 60)).padStart(2, '0')} de jour · directions : où se trouve le soleil vu depuis le lieu`));
  return box;
}

/* Liens Google Maps (aucune clé nécessaire) */
const GMaps = {
  q: (a) => encodeURIComponent(String(a || '').trim()),
  embed: (a) => `https://maps.google.com/maps?q=${GMaps.q(a)}&z=16&hl=fr&output=embed`,
  open: (a) => `https://www.google.com/maps/search/?api=1&query=${GMaps.q(a)}`,
  dir: (a, mode = 'driving', from = '') => `https://www.google.com/maps/dir/?api=1${from ? '&origin=' + GMaps.q(from) : ''}&destination=${GMaps.q(a)}&travelmode=${mode}`,
  street: (g) => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${g.lat},${g.lon}`,
  embedRoute: (addrs) => (addrs.length < 2 ? GMaps.embed(addrs[0]) : `https://maps.google.com/maps?saddr=${GMaps.q(addrs[0])}&daddr=${addrs.slice(1).map(GMaps.q).join('+to:')}&hl=fr&output=embed`),
  route: (addrs) => 'https://www.google.com/maps/dir/' + addrs.map(GMaps.q).join('/'),
  MODES: [['driving', 'En voiture', 'clap'], ['transit', 'En transports en commun', 'users'], ['walking', 'À pied', 'user'], ['bicycling', 'À vélo', 'right']]
};

/* Image de carte d'un lieu (data URL JPEG) : Plans d'Apple dans l'app, tuiles OpenStreetMap dans le navigateur */
async function locMapImage(lat, lon) {
  if (Bridge.native) {
    const r = await Bridge.call('mapSnapshot', { lat, lon, span: 1100 });
    return Bridge.call('imageDataURL', { path: r.path, max: 1800 });
  }
  const z = 16, W = 1200, H = 680, n = 2 ** z;
  const x = (lon + 180) / 360 * n, y = (1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * n;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const px = x * 256 - W / 2, py = y * 256 - H / 2;
  const jobs = [];
  for (let tx = Math.floor(px / 256); tx <= Math.floor((px + W) / 256); tx++) for (let ty = Math.floor(py / 256); ty <= Math.floor((py + H) / 256); ty++) {
    jobs.push(new Promise((res) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { g.drawImage(im, tx * 256 - px, ty * 256 - py); res(); }; im.onerror = res; im.src = `https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`; }));
  }
  await Promise.all(jobs);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(W / 2, H / 2, 15, 0, 7); g.fill();
  g.fillStyle = '#ff5a1f'; g.beginPath(); g.arc(W / 2, H / 2, 11, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(W / 2, H / 2, 4, 0, 7); g.fill();
  g.font = '12px sans-serif'; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText('© OpenStreetMap', W - 104, H - 8);
  return c.toDataURL('image/jpeg', 0.88);
}

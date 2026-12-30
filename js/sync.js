/* Plateau — synchronisation Mac ↔ iPhone par fichier (AirDrop ou iCloud Drive), sans serveur.
   Chaque élément (projet, case, vidéo, matos…) porte sa date de dernière modification :
   à la fusion, tout ce qui est nouveau des deux côtés est gardé ; pour un même élément, le plus récent gagne.
   Fichier : « PLATEAU1 » + taille du JSON (12 chiffres) + JSON + fichiers à la suite. */
'use strict';

const Sync = (() => {
  // propre à chaque appareil : jamais envoyé
  const SKIP = new Set(['version', 'createdAt', 'settings', 'notified', 'presence', 'kbVersion', 'tplVersion', 'casesV', 'sync', 'calMine']);
  const MAGIC = 'PLATEAU1', HEAD = 20, EXT = '.plateau';
  let ready = false;

  /* ---- Découper la base en éléments ---- */
  const listy = (v) => Array.isArray(v) && v.every((x) => x && typeof x === 'object' && x.id);
  function split(db) {
    const rows = new Map(), order = {};
    for (const key of Object.keys(db)) {
      if (SKIP.has(key)) continue;
      const v = db[key];
      if (v === undefined) continue;
      if (!listy(v)) { rows.set('k|' + key, v); continue; }
      order[key] = v.map((x) => x.id);
      for (const x of v) {
        if (key !== 'cases') { rows.set(key + '|' + x.id, x); continue; }
        const { inspirations, ...c } = x; rows.set('cases|' + x.id, c);
        order['i|' + x.id] = (inspirations || []).map((y) => y.id);
        for (const y of inspirations || []) rows.set('i|' + x.id + '|' + y.id, y);
      }
    }
    return { rows, order };
  }
  const canon = (v) => { // texte stable : l'ordre des champs ne compte pas
    if (Array.isArray(v)) return '[' + v.map((x) => canon(x === undefined ? null : x)).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  };
  function hash(v) { // empreinte 53 bits (cyrb53)
    const s = canon(v); let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }

  /* ---- Suivi des modifications (rangé dans DB.sync) ---- */
  function boot(fresh) {
    if (!DB.sync || !DB.sync.rows) DB.sync = { dev: uid('d'), rows: {}, gone: {}, alias: {}, seen: {}, last: 0 };
    const S = DB.sync, { rows } = split(DB), old = S.rows; S.rows = {};
    for (const [id, o] of rows) S.rows[id] = [hash(o), old[id] ? old[id][1] : fresh ? 0 : Date.parse(o.updatedAt || o.at || o.createdAt || '') || 1, ...(old[id] && old[id][2] ? [1] : [])];
    ready = true; return S;
  }
  function stamp() {
    if (!ready || !DB || !DB.sync) return;
    const S = DB.sync, now = Date.now(), { rows } = split(DB);
    for (const [id, o] of rows) { const x = hash(o), old = S.rows[id]; if (!old || old[0] !== x) S.rows[id] = [x, Math.max(now, old ? old[1] + 1 : 0)]; delete S.gone[id]; }
    for (const id of Object.keys(S.rows)) if (!rows.has(id)) { S.gone[id] = Math.max(now, S.rows[id][1] + 1); delete S.rows[id]; }
  }
  // 3e valeur : 1 si l'autre appareil a déjà cette version
  const waiting = () => { const S = DB && DB.sync; if (!S) return 0; let n = 0; for (const id in S.rows) if (S.rows[id][1] > 0 && !S.rows[id][2] && id !== 'k|macCal') n++; for (const id in S.gone) if (S.gone[id] > Math.max(S.sent || 0, S.last || 0)) n++; return n; };

  /* ---- Préparer le paquet ---- */
  function build() {
    stamp();
    const S = DB.sync, { rows, order } = split(DB), out = {};
    for (const [id, o] of rows) if (S.rows[id][1] > 0) out[id] = [S.rows[id][1], o]; // contenu d'exemple jamais touché : pas envoyé
    return { app: 'plateau', v: 1, dev: S.dev, from: Bridge.native ? 'mac' : 'phone', at: Date.now(), rows: out, gone: S.gone, order, alias: S.alias };
  }
  function strings(v, re, out = new Set()) { if (typeof v === 'string') { if (re.test(v)) out.add(v); } else if (v && typeof v === 'object') for (const k in v) strings(v[k], re, out); return out; }

  /* ---- Fusionner un paquet reçu ---- */
  function merge(pk) {
    stamp();
    const S = DB.sync, { rows: mine, order } = split(DB), set = new Map(mine), res = { add: 0, upd: 0, del: 0, titles: [] };
    const label = (id, o) => { if (/^(i|projects|cases|gear|wishlist)\|/.test(id)) { const t = o.title || o.name || (id[0] === 'i' ? 'Vidéo' : ''); if (t) res.titles.push(t); } };
    const m = {}; for (const id in S.rows) m[id] = S.rows[id][1];
    for (const id in pk.rows) {
      if (SKIP.has(id.split('|')[1]) && id[0] === 'k') continue;
      const [t, o] = pk.rows[id];
      if (mine.has(id)) { if (t > m[id]) { if (hash(o) !== S.rows[id][0]) { set.set(id, o); res.upd++; } m[id] = t; } }
      else if (!(S.gone[id] >= t)) { set.set(id, o); m[id] = t; delete S.gone[id]; res.add++; label(id, o); }
    }
    for (const id in pk.gone || {}) {
      const t = pk.gone[id]; if (set.has(id) && t > (m[id] || 0)) { set.delete(id); delete m[id]; res.del++; }
      if (!set.has(id)) S.gone[id] = Math.max(t, S.gone[id] || 0);
    }
    // contenu d'exemple de l'iPhone, absent du Mac : on l'enlève
    if (pk.from === 'mac') for (const id of [...set.keys()]) if (m[id] === 0 && !pk.rows[id]) { set.delete(id); delete m[id]; }
    // reconstruire les listes : mon ordre, et chaque nouveauté juste après son voisin d'origine
    const place = (key, has) => {
      const l = (order[key] || []).filter(has), th = pk.order[key] || [];
      th.forEach((id, i) => { if (!has(id) || l.includes(id)) return; let j = -1; for (let k = i - 1; k >= 0 && j < 0; k--) j = l.indexOf(th[k]); l.splice(j + 1, 0, id); });
      return l;
    };
    const db = {}; for (const k in DB) if (SKIP.has(k)) db[k] = DB[k];
    for (const [id, o] of set) if (id.startsWith('k|')) db[id.slice(2)] = o;
    for (const key of new Set([...Object.keys(order), ...Object.keys(pk.order || {})])) {
      if (key.startsWith('i|') || SKIP.has(key)) continue;
      const has = (id) => set.has(key + '|' + id); if (key in db && !Array.isArray(db[key])) continue;
      db[key] = place(key, has).map((id) => key !== 'cases' ? set.get(key + '|' + id)
        : Object.assign({}, set.get('cases|' + id), { inspirations: place('i|' + id, (x) => set.has('i|' + id + '|' + x)).map((x) => set.get('i|' + id + '|' + x)) }));
    }
    Object.assign(S.alias, pk.alias || {});
    db.sync = S; DB = migrate(db);
    // nouvelles empreintes, sans changer les dates
    const now = split(DB).rows; S.rows = {}; for (const [id, o] of now) { const t = m[id] === undefined ? 1 : m[id]; S.rows[id] = pk.rows[id] && pk.rows[id][0] === t ? [hash(o), t, 1] : [hash(o), t]; }
    S.last = Date.now();
    return res;
  }

  /* ---- Écrire et lire le fichier (navigateur, iPhone) ---- */
  const te = new TextEncoder();
  async function packFile() {
    const pk = build(), S = DB.sync, blobs = []; pk.files = [];
    for (const p of strings(pk.rows, /^idb:/)) { if (S.alias[p]) continue; const b = await Bridge.blob(p); if (!b) continue; pk.files.push({ path: p, type: b.type || '', size: b.size, name: b.name || '' }); blobs.push(b); }
    const j = te.encode(JSON.stringify(pk));
    return new File([MAGIC + String(j.length).padStart(12, '0'), j, ...blobs], 'Plateau-iPhone' + EXT, { type: 'application/octet-stream' });
  }
  const check = (pk) => { if (!pk || pk.app !== 'plateau' || !pk.rows || typeof pk.rows !== 'object') throw new Error('Ce n’est pas un fichier de synchro Plateau.'); if (pk.v > 1) throw new Error('Mets d’abord Plateau à jour sur cet appareil.'); return pk; };
  async function readFile(file) {
    const head = await file.slice(0, HEAD).text(); if (!head.startsWith(MAGIC)) throw new Error('Ce n’est pas un fichier de synchro Plateau.');
    const n = Number(head.slice(8)), pk = check(JSON.parse(await file.slice(HEAD, HEAD + n).text()));
    let off = HEAD + n;
    for (const f of pk.files || []) { // aperçus du Mac, ou photos d'un autre iPhone
      await Bridge.keep(/^idb:/.test(f.path) ? f.path : 'mac:' + f.path, file.slice(off, off + f.size, f.type || 'image/jpeg')); off += f.size;
    }
    return pk;
  }

  /* ---- Même chose dans l'app Mac ---- */
  async function packMac(where) {
    const pk = build(), pics = [...strings(pk.rows, /^\/.+\.(jpe?g|png|webp|heic|gif|tiff?)$/i)], vids = new Set();
    for (const id in pk.rows) if (id.startsWith('i|')) strings(pk.rows[id], /^\/.+\.(mp4|mov|m4v)$/i, vids); // Inspiration et Connaissances : la vidéo entière, pas les rushes des projets
    return Bridge.call('syncWrite', { json: JSON.stringify(pk), pics, vids: [...vids], where });
  }
  async function readMac(path) {
    const pk = check(JSON.parse((await Bridge.call('syncRead', { path })).json)), S = DB.sync;
    // les photos et vidéos ajoutées sur l'iPhone sont rangées sur le disque
    let off = 0; const want = [], owner = {};
    for (const id in pk.rows) for (const p of strings(pk.rows[id][1], /^idb:/)) owner[p] = owner[p] || id;
    for (const f of pk.files || []) {
      if (!S.alias[f.path] && /^idb:/.test(f.path)) {
        const id = owner[f.path] || '', cid = id.startsWith('i|') ? id.split('|')[1] : '', c = cid && (Cases.get(cid) || (pk.rows['cases|' + cid] || [])[1]), vid = /^video/.test(f.type);
        const ext = (/\.([a-z0-9]{2,5})$/i.exec(f.name || '') || [0, vid ? (/quicktime/.test(f.type) ? 'mov' : 'mp4') : /png/.test(f.type) ? 'png' : 'jpg'])[1];
        want.push({ path: f.path, off, size: f.size, name: 'iphone-' + f.path.slice(4) + '.' + ext, folder: c ? Cases.disk(c, vid ? 'Vidéos' : 'Photos') : '@Depuis iPhone' });
      }
      off += f.size;
    }
    if (want.length) Object.assign(S.alias, await Bridge.call('syncExtract', { path, want }));
    const swap = (v) => { let n = 0; for (const k in v) { const x = v[k]; if (typeof x === 'string') { if (S.alias[x]) { v[k] = S.alias[x]; n++; } } else if (x && typeof x === 'object') n += swap(x); } return n; };
    for (const id in pk.rows) { const r = pk.rows[id]; if (swap(r[1])) { r[0]++; if (id.startsWith('i|')) r[1].job = 'todo'; } }
    return pk;
  }

  function done(r) {
    save(); App.rerender(); if (typeof CaseWork !== 'undefined') CaseWork.kick();
    const n = r.add + r.upd + r.del;
    toast(n ? 'Synchronisé' : 'Déjà à jour', n ? [r.add && `${r.add} ajout${r.add > 1 ? 's' : ''}`, r.upd && `${r.upd} mise${r.upd > 1 ? 's' : ''} à jour`, r.del && `${r.del} suppression${r.del > 1 ? 's' : ''}`].filter(Boolean).join(', ') + (r.titles.length ? ' : ' + r.titles.slice(0, 3).join(', ') + (r.titles.length > 3 ? '…' : '') : '') : '');
    return r;
  }
  const receive = async (file) => { const pk = await readFile(file); const r = merge(pk); await links(); return done(r); };
  const receiveMac = async (path) => done(merge(await readMac(path)));
  /* iPhone : les photos parties sur le Mac gardent leur original ici */
  async function links() { if (Bridge.native || !DB.sync) return; for (const k in DB.sync.alias) await Bridge.link(DB.sync.alias[k], k); }

  /* ---- iCloud Drive (app Mac, si activé) ---- */
  let cloudBusy = false, cloudAt = 0;
  async function icloud(quiet) {
    if (!Bridge.native || !DB.sync || !DB.sync.icloud || cloudBusy) return;
    cloudBusy = true;
    try {
      const S = DB.sync, tot = { add: 0, upd: 0, del: 0, titles: [] }; let got = false;
      for (const f of await Bridge.call('syncCloudList')) { if (S.seen[f.path] === f.at) continue; const r = merge(await readMac(f.path)); for (const k of ['add', 'upd', 'del']) tot[k] += r[k]; tot.titles.push(...r.titles); DB.sync.seen[f.path] = f.at; got = true; }
      if (got && (!quiet || tot.add + tot.upd + tot.del)) done(tot); else if (got) save();
      // le paquet contient les vidéos : au plus un envoi automatique toutes les dix minutes
      if (!quiet || got || (waiting() && Date.now() - cloudAt > 6e5)) { await packMac('icloud'); cloudAt = Date.now(); sent(); }
    } catch (e) { if (!quiet) throw e; console.warn('iCloud', e); }
    finally { cloudBusy = false; }
  }
  function sent() { DB.sync.sent = Date.now(); for (const id in DB.sync.rows) DB.sync.rows[id][2] = 1; save(); App.renderTop(); }

  /* ---- Fenêtre « Synchroniser » ---- */
  async function sheet() {
    const mac = Bridge.native, body = h('div', { class: 'sy' }), S = DB.sync;
    const line = h('p', { class: 'sy-last muted' }, S.last ? 'Dernière réception : ' + fmt.dateLong(isoLocal(new Date(S.last))) + ' à ' + fmt.time(isoLocal(new Date(S.last))) : 'Rien reçu pour l’instant sur cet appareil.');
    const tile = (cls, ic, t, sub) => h('button', { class: 'sy-tile ' + cls, html: icon(ic) + `<b>${esc(t)}</b><span>${esc(sub)}</span>` });
    const n = waiting(), out = tile('out', 'send', mac ? 'Envoyer à l’iPhone' : 'Envoyer au Mac', n ? `${n} élément${n > 1 ? 's' : ''} à envoyer` : 'Tout est déjà parti'), inn = tile('in', 'download', mac ? 'Recevoir de l’iPhone' : 'Recevoir du Mac', mac ? 'Choisir le fichier reçu' : 'Choisir le fichier dans Fichiers');
    body.append(h('div', { class: 'sy-tiles' }, out, inn), line,
      h('ol', { class: 'sy-how' }, ...(mac ? ['Envoyer ouvre AirDrop : choisis ton iPhone.', 'Un fichier Plateau reçu par AirDrop s’ajoute en double-cliquant dessus.']
        : ['Envoyer : choisis AirDrop, puis ton Mac. Ou « Enregistrer dans Fichiers », dossier Plateau d’iCloud Drive.', 'Recevoir : choisis le fichier « Plateau-Mac ».']).map((x) => h('li', null, x))));
    const err = (e) => { if (e && e.name === 'AbortError') return; toast('Synchro impossible', (e && e.message) || '', 'err'); };
    if (mac) {
      const box = h('input', { type: 'checkbox' }); box.checked = !!S.icloud;
      box.addEventListener('change', async () => { DB.sync.icloud = box.checked; save(); if (box.checked) try { await icloud(false); toast('iCloud Drive activé', 'Dossier « Plateau » de ton iCloud Drive.'); } catch (e) { DB.sync.icloud = box.checked = false; save(); err(e); } });
      body.append(h('label', { class: 'sy-cloud' }, box, h('span', null, h('b', null, 'Aussi par iCloud Drive'), h('small', null, 'Le Mac lit et met à jour le dossier « Plateau » d’iCloud Drive tout seul, à chaque ouverture.'))));
      out.onclick = async () => { out.disabled = true; try { await packMac('airdrop'); sent(); } catch (e) { err(e); } out.disabled = false; };
      inn.onclick = async () => { const f = ((await Bridge.call('pickFiles').catch(() => [])) || [])[0]; if (f) try { await receiveMac(f.path); m.close(); } catch (e) { err(e); } };
    } else {
      // le fichier est préparé d'avance : iOS exige que le partage suive directement l'appui
      let file = null; out.disabled = true; packFile().then((f) => { file = f; out.disabled = false; }).catch(err);
      out.onclick = async () => {
        try { if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] }); else { const a = h('a', { href: URL.createObjectURL(file), download: file.name }); document.body.append(a); a.click(); a.remove(); } sent(); m.close(); }
        catch (e) { err(e); }
      };
      const pick = h('input', { type: 'file', hidden: true }); body.append(pick);
      pick.addEventListener('change', async () => { const f = pick.files[0]; if (!f) return; try { await receive(f); m.close(); } catch (e) { err(e); } });
      inn.onclick = () => pick.click();
    }
    const m = modal({ title: 'Synchroniser', body });
  }

  async function start(fresh) {
    boot(fresh);
    if (Bridge.native) {
      const open = async () => { for (const p of await Bridge.call('syncPending').catch(() => [])) try { await receiveMac(p); } catch (e) { toast('Synchro impossible', e.message, 'err'); } };
      document.addEventListener('plateau:syncfile', open); open();
      setTimeout(() => icloud(true), 2500); setInterval(() => { if (!document.activeElement || !document.activeElement.matches('input, textarea, [contenteditable="true"]')) icloud(true); }, 120000);
    } else { await links(); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); }
  }
  return { start, stamp, sheet, waiting, build, merge, packFile, readFile, receive, boot, split, icloud };
})();

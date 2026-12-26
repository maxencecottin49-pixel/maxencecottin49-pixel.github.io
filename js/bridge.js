/* Plateau — pont vers macOS.
   Dans l'app (WebKit), les appels passent par window.webkit.messageHandlers.plateau.
   Dans un navigateur, un mode de secours imite chaque action. */
'use strict';

const Bridge = (() => {
  const handler = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.plateau;
  const native = !!handler;
  let seq = 0; const pending = new Map();
  const mediaCache = new Map();

  window.__plateauReply = (id, ok, data) => {
    const p = pending.get(id); if (!p) return; pending.delete(id);
    ok ? p.resolve(data) : p.reject(new Error(typeof data === 'string' ? data : (data && data.message) || 'Erreur'));
  };
  if (native) {
    const send = (text) => { try { handler.postMessage({ id: 0, action: 'jslog', payload: { text } }); } catch { /* */ } };
    window.addEventListener('error', (e) => send(`${e.message} @ ${(e.filename || '').split('/').pop()}:${e.lineno}`));
    window.addEventListener('unhandledrejection', (e) => send('promesse : ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason)));
  }
  window.__plateauEvent = (name, data) => document.dispatchEvent(new CustomEvent('plateau:' + name, { detail: data }));

  function callNative(action, payload) {
    return new Promise((resolve, reject) => {
      const id = ++seq; pending.set(id, { resolve, reject });
      try { handler.postMessage({ id, action, payload: payload || {} }); } catch (e) { pending.delete(id); reject(e); }
    });
  }

  /* ---- Mode navigateur ---- */
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { console.warn(e); } } };
  let idbP;
  function idb() {
    if (!idbP) idbP = new Promise((res, rej) => { const r = indexedDB.open('plateau-media', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    return idbP;
  }
  async function idbPut(key, blob) { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').put(blob, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
  async function previews() { // images venues du Mac : lisibles sous leur chemin d'origine
    const db = await idb(); await new Promise((res) => { const r = db.transaction('files').objectStore('files').openCursor(IDBKeyRange.bound('mac:', 'mac;')); r.onsuccess = () => { const c = r.result; if (!c) { res(); return; } mediaCache.set(c.key.slice(4), URL.createObjectURL(c.value)); c.continue(); }; r.onerror = () => res(); });
  }
  async function idbGet(key) { const db = await idb(); return new Promise((res) => { const r = db.transaction('files').objectStore('files').get(key); r.onsuccess = () => res(r.result); r.onerror = () => res(null); }); }
  function pickWebFiles(accept, multiple = true) {
    return new Promise((resolve) => {
      const inp = h('input', { type: 'file', accept: accept || '', multiple, style: { display: 'none' } });
      inp.addEventListener('change', () => { resolve(Array.from(inp.files || [])); inp.remove(); });
      document.body.append(inp); inp.click();
    });
  }
  const kindOf = (name, type = '') => /^audio|\.(wav|mp3|aif|aiff|flac|m4a|ogg)$/i.test(type + ' ' + name) ? 'audio'
    : /^video|\.(mp4|mov|m4v|webm|mkv)$/i.test(type + ' ' + name) ? 'video'
    : /^image|\.(png|jpe?g|gif|webp|heic|tiff?)$/i.test(type + ' ' + name) ? 'image' : 'doc';


  /* ---- Outils du navigateur (Plateau en ligne) ---- */
  const srv = () => { throw new Error('Disponible dans l’app Mac.'); };
  async function storeBlob(blob) { const key = 'idb:' + uid('m'); await idbPut(key, blob); mediaCache.set(key, URL.createObjectURL(blob)); return { path: key, size: blob.size }; }
  const toBlob = (cv, type = 'image/jpeg', q = 0.92) => new Promise((r) => cv.toBlob(r, type, q));
  const wait = (el, ev) => new Promise((res, rej) => { el.addEventListener(ev, res, { once: true }); el.addEventListener('error', () => rej(new Error('Vidéo illisible dans ce navigateur')), { once: true }); });
  async function loadVideo(path) {
    const u = Bridge.urlFor(path); if (!u) throw new Error('Vidéo introuvable sur cet appareil');
    const v = document.createElement('video'); v.preload = 'auto'; v.playsInline = true; v.src = u;
    if (v.readyState < 1) await wait(v, 'loadedmetadata');
    return v;
  }
  async function seek(v, t) { v.currentTime = Math.max(0, Math.min(t, (v.duration || t) - 0.01)); await wait(v, 'seeked'); }
  function cropRect(v, crop) {
    const W = v.videoWidth, H = v.videoHeight;
    if (!Array.isArray(crop) || crop.length !== 4) return { x: 0, y: 0, w: W, h: H };
    const c = crop.map((x) => Math.min(1, Math.max(0, Number(x) || 0)));
    return { x: Math.round(c[0] * W), y: Math.round(c[1] * H), w: Math.max(2, Math.round(c[2] * W)), h: Math.max(2, Math.round(c[3] * H)) };
  }
  async function grabScreen(opts) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) throw new Error('La capture d’écran n’est pas disponible dans ce navigateur.');
    const st = await navigator.mediaDevices.getDisplayMedia(opts);
    try {
      const v = document.createElement('video'); v.muted = true; v.srcObject = st; await v.play(); await new Promise((r) => setTimeout(r, 350));
      const cv = h('canvas'); cv.width = v.videoWidth; cv.height = v.videoHeight; cv.getContext('2d').drawImage(v, 0, 0);
      return cv;
    } finally { st.getTracks().forEach((t) => t.stop()); }
  }
  function jpegPDF(bytes, w, hgt) {
    const te = new TextEncoder(), parts = [], offs = []; let len = 0;
    const push = (x) => { const b = typeof x === 'string' ? te.encode(x) : x; parts.push(b); len += b.length; };
    const W = (w * 0.75).toFixed(2), H = (hgt * 0.75).toFixed(2);
    const obj = (n, body, stream) => { offs[n] = len; push(`${n} 0 obj\n${body}\n`); if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); } push('endobj\n'); };
    push('%PDF-1.4\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
    obj(4, `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${hgt} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>`, bytes);
    const cs = te.encode(`q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`);
    obj(5, `<< /Length ${cs.length} >>`, cs);
    const x = len;
    push('xref\n0 6\n0000000000 65535 f \n' + [1, 2, 3, 4, 5].map((n) => String(offs[n]).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  /* Dossiers (Chrome / Edge) : « fs1:Nom/sous/dossier » */
  const dirs = new Map(), fileHandles = new Map(), rushProg = new Map(); let fsSeq = 0;
  async function dirOf(path, create) {
    const parts = String(path).split('/'); let d = dirs.get(parts.shift());
    if (!d) throw new Error('Choisis à nouveau le dossier (le navigateur l’a oublié).');
    for (const p of parts) if (p) d = await d.getDirectoryHandle(p, { create });
    return d;
  }
  async function blobB64(blob) { const u8 = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }

  const web = {
    async load() {
      // données et images dans IndexedDB (plus de place que localStorage, important sur iPhone)
      const kept = await idbGet('etat').catch(() => null); await previews();
      return { state: kept || LS.get('plateau.state'), claudeTasks: LS.get('plateau.claudeTasks'), paths: { data: '(navigateur)', media: '(navigateur)', exports: '(téléchargements)' } }; },
    async save({ json }) { await idbPut('etat', json); try { localStorage.removeItem('plateau.state'); } catch { /* */ } return true; },
    async saveClaudeTasks({ json }) { LS.set('plateau.claudeTasks', json); return true; },
    async readClaudeProgress() { return LS.get('plateau.claudeProgress'); },
    async importFiles({ accept }) {
      const files = await pickWebFiles(accept);
      const out = [];
      for (const f of files) {
        const key = 'idb:' + uid('m');
        await idbPut(key, f); mediaCache.set(key, URL.createObjectURL(f));
        out.push({ name: f.name, path: key, size: f.size, kind: kindOf(f.name, f.type) });
      }
      return out;
    },
    async pickFiles() { const files = await pickWebFiles(''); return files.map((f) => { const key = 'blob:' + uid(); mediaCache.set(key, URL.createObjectURL(f)); return { name: f.name, path: key, size: f.size }; }); },
    async reveal() { toast('Disponible dans l’app macOS', 'Le navigateur ne peut pas ouvrir le Finder.'); return false; },
    async open({ path }) { const u = Bridge.urlFor(path); if (u) window.open(u, '_blank'); return true; },
    async openURL({ url }) { window.open(url, '_blank', 'noopener'); return true; },
    async exportPDF({ html }) {
      const w = window.open('', '_blank');
      if (!w) throw new Error('Autorise les fenêtres pop-up pour imprimer le dossier.');
      w.document.write(html); w.document.close(); setTimeout(() => w.print(), 500);
      return { path: null, printed: true };
    },
    async storeFile({ name, file }) {
      const key = 'idb:' + uid('m');
      await idbPut(key, file); mediaCache.set(key, URL.createObjectURL(file));
      return { path: key, size: file.size };
    },
    async imageDataURL({ path, max = 1400 }) {
      const u = Bridge.urlFor(path); if (!u) throw new Error('Image introuvable');
      const bmp = await createImageBitmap(await (await fetch(u)).blob());
      const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const cv = h('canvas'); cv.width = Math.round(bmp.width * s); cv.height = Math.round(bmp.height * s);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bmp, 0, 0, cv.width, cv.height);
      return cv.toDataURL('image/jpeg', 0.8);
    },
    async saveText({ filename, text, type }) { download(filename, text, type || 'text/plain'); return { path: null }; },
    async saveDataURL({ filename, dataURL }) { const a = h('a', { href: dataURL, download: filename }); document.body.append(a); a.click(); a.remove(); return { path: null }; },
    async mailApp(m) { return web.gmailWeb(m); },
    async gmailWeb({ to = [], cc = [], bcc = [], subject = '', body = '' }) {
      const p = new URLSearchParams({ view: 'cm', fs: '1', to: to.join(','), cc: cc.join(','), bcc: bcc.join(','), su: subject, body });
      window.open('https://mail.google.com/mail/?' + p.toString(), '_blank'); return { opened: true };
    },
    async smtpSend() { throw new Error('L’envoi direct passe par l’app macOS (mot de passe gardé dans le Trousseau).'); },
    async keychainHas() { return false; },
    async keychainSet() { throw new Error('Le Trousseau n’est accessible que depuis l’app macOS.'); },
    async keychainDelete() { return true; },
    async calendars() { return []; },
    async calendarUpsert({ event }) { download(slugify(event.title) + '.ics', ICS.build([event]), 'text/calendar'); return { uid: null, ics: true }; },
    async calendarDelete() { return true; },
    async openICS({ ics, filename }) { download(filename || 'evenement.ics', ics, 'text/calendar'); return true; },
    async notify({ title, body }) {
      if ('Notification' in window) {
        if (Notification.permission === 'default') await Notification.requestPermission();
        if (Notification.permission === 'granted') { new Notification(title, { body }); return true; }
      }
      return false;
    },
    async smsSend({ to, text }) { const a = document.createElement('a'); a.href = 'sms:' + String(to || '').replace(/[^\d+]/g, '') + '&body=' + encodeURIComponent(text || ''); a.click(); return { via: 'lien' }; },
    async setTheme() { return true; },
    async fetchText({ url }) { const r = await fetch(url); return r.text(); },

    /* ---- Fonctions réservées à l'app Mac ---- */
    async spotifyCheck() { const st = await srv('status'); if (!st.spotify) throw new Error('Disponible dans l’app Mac.'); return true; },
    async spotifySearch(o) { return (await srv('spotify', o)).items || []; },
    async secretHas({ name }) { try { const st = await srv('status'); return /^spotify/.test(name) ? !!st.spotify : false; } catch { return false; } },
    async secretSet() { throw new Error('Les clés se rangent dans l’app Mac.'); },
    async secretDelete() { return true; },
    async aiStatus() { try { const st = await srv('status'); return st.ai ? { ok: true } : { ok: false, reason: 'Disponible dans l’app Mac.' }; } catch (e) { return { ok: false, reason: e.message }; } },
    async aiAsk(o) { return { text: (await srv('ai', { system: o.system, prompt: o.prompt })).text || '' }; },
    async aiImageTags({ path }) { const image = await web.imageDataURL({ path, max: 800 }); return { labels: (await srv('tags', { image })).labels || [] }; },
    async webImage({ url, name }) { const r = await srv('image', { url }); const blob = await (await fetch('data:' + r.type + ';base64,' + r.data)).blob(); const res = await storeBlob(blob); return Object.assign(res, { name: name || r.name || 'image' }); },
    async arenaSearch({ q, page = 1 }) {
      const url = 'https://api.are.na/v2/search?per=40&page=' + Math.max(1, Number(page) || 1) + '&q=' + encodeURIComponent(String(q || '').slice(0, 200));
      let j; try { j = await (await fetch(url, { headers: { Accept: 'application/json' } })).json(); } catch { j = await srv('get', { url }).then((r) => JSON.parse(r.text)); }
      return { pages: j.total_pages || 1, items: (j.blocks || []).filter((b) => b.class === 'Image' && b.image).map((b) => ({ id: b.id, title: b.title || b.generated_title || '', thumb: (b.image.thumb || b.image.display || {}).url, display: (b.image.display || b.image.large || b.image.original || {}).url, src: (b.source && b.source.url) || 'https://www.are.na/block/' + b.id })) };
    },
    async httpGet({ url }) {
      if (!/^https:\/\/(nominatim\.openstreetmap\.org|router\.project-osrm\.org)\//.test(String(url))) throw new Error('Adresse non autorisée');
      return (await fetch(url, { headers: { 'Accept-Language': 'fr' } })).text();
    },
    async browse({ url }) { window.open(url, '_blank', 'noopener'); return true; },
    async mailSend(m) {
      const att = [];
      let total = 0;
      for (const p of m.attachments || []) {
        const u = Bridge.urlFor(p); if (!u) continue;
        const b = await (await fetch(u)).blob(); total += b.size;
        if (total > 15e6) throw new Error('Pièces jointes trop lourdes (15 Mo max en ligne).');
        att.push({ name: (m.attachmentNames && m.attachmentNames[p]) || String(p).split('/').pop(), type: b.type || 'application/octet-stream', data: await blobB64(b) });
      }
      try { await srv('mail', { to: m.to, cc: m.cc, bcc: m.bcc, subject: m.subject, body: m.body, from: m.from, fromName: m.fromName, attachments: att }); return { sent: true }; }
      catch (e) { if (/MAIL_OFF/.test(e.message)) { toast('Envoi direct non activé', 'Le mail s’ouvre dans Gmail.'); return web.gmailWeb(m); } throw e; }
    },
    async smtpSend(m) { return web.mailSend(m); },
    async mailInbox() { throw new Error('La boîte de réception se lit dans l’app Mac (app Mail).'); },
    async mailRead() { throw new Error('Disponible dans l’app Mac.'); },
    async mailOpen() { throw new Error('Disponible dans l’app Mac.'); },
    async videoDownload() { throw new Error('Le téléchargement de vidéos se fait dans l’app Mac.'); },
    async clipDownload() { throw new Error('Le téléchargement de vidéos se fait dans l’app Mac.'); },
    async instagramMedia() { throw new Error('L’import Instagram se fait dans l’app Mac.'); },
    async krotosOpen({ keywords }) { if (keywords) await navigator.clipboard.writeText(keywords).catch(() => {}); throw new Error('Krotos Studio s’ouvre depuis l’app Mac. Les mots-clés sont copiés.'); },
    async clipboardPeek({ count }) { return { count }; },
    async jobProgress() { return ''; },
    async readText({ path }) { const u = Bridge.urlFor(path); if (!u) throw new Error('Fichier introuvable'); return (await fetch(u)).text(); },

    /* ---- Vidéo, images, cartes : tout se fait dans le navigateur ---- */
    async videoPreview({ path }) { return { path }; },
    async videoFrame({ path, t, crop }) {
      const v = await loadVideo(path); await seek(v, Number(t) || 0);
      const r = cropRect(v, crop), cv = h('canvas'); cv.width = r.w; cv.height = r.h;
      cv.getContext('2d').drawImage(v, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
      return Object.assign(await storeBlob(await toBlob(cv)), { width: r.w, height: r.h });
    },
    async videoFrames({ path, fps, at, w = 96, max = 900 }) {
      const v = await loadVideo(path), dur = v.duration, n = Math.min(max, Math.max(2, Math.floor(dur * (fps || 10))));
      const ts = at || Array.from({ length: n }, (_, i) => dur * i / n), cv = h('canvas'); cv.width = w; cv.height = Math.round(w * v.videoHeight / v.videoWidth);
      const g = cv.getContext('2d'), frames = [];
      for (const t of ts) { if (t > dur) continue; await seek(v, Math.max(0.001 + frames.length * 1e-6, t)); g.drawImage(v, 0, 0, cv.width, cv.height); frames.push({ t: +t.toFixed(3), u: cv.toDataURL('image/jpeg', at ? 0.72 : 0.5) }); }
      return { dur, w: cv.width, h: cv.height, frames };
    },
    async trimVideo({ path, start, end, crop }) {
      if (typeof MediaRecorder === 'undefined') throw new Error('Ce navigateur ne sait pas enregistrer de vidéo.');
      const v = await loadVideo(path);
      const a = Math.max(0, Number(start) || 0), b = Math.min(a + 60, Math.max(a + 0.2, Number(end) || v.duration || a + 1));
      const r = cropRect(v, crop), k = Math.min(1, 1920 / Math.max(r.w, r.h));
      const cv = h('canvas'); cv.width = Math.round(r.w * k / 2) * 2; cv.height = Math.round(r.h * k / 2) * 2;
      const g = cv.getContext('2d'), stream = cv.captureStream(30);
      let ac = null;
      try { ac = new AudioContext(); const src = ac.createMediaElementSource(v), dst = ac.createMediaStreamDestination(); src.connect(dst); dst.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr)); } catch { v.muted = true; }
      const mime = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 8e6 } : undefined), chunks = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      await seek(v, a);
      toast('Découpe en cours', `Enregistrement en temps réel (${Math.round(b - a)} s). Garde cet onglet ouvert.`);
      const done = new Promise((res) => { rec.onstop = res; });
      const drawF = () => { g.drawImage(v, r.x, r.y, r.w, r.h, 0, 0, cv.width, cv.height); if (v.currentTime >= b || v.ended) { v.pause(); if (rec.state !== 'inactive') rec.stop(); return; } requestAnimationFrame(drawF); };
      rec.start(250); await v.play(); drawF();
      await done; if (ac) ac.close();
      const blob = new Blob(chunks, { type: (mime || 'video/webm').split(';')[0] });
      const res = await storeBlob(blob);
      return Object.assign(res, { preview: res.path, width: cv.width, height: cv.height });
    },
    async mapSnapshot({ lat, lon, span }) {
      const la = Number(lat), lo = Number(lon), sp = Math.max(200, Math.min(20000, Number(span) || 1100));
      if (!isFinite(la) || !isFinite(lo)) throw new Error('Position inconnue');
      const W = 1200, H = 800, z = Math.max(3, Math.min(18, Math.round(Math.log2(156543.03 * Math.cos(la * Math.PI / 180) * W / sp))));
      const n = 256 * 2 ** z, cx = (lo + 180) / 360 * n, s = Math.sin(la * Math.PI / 180), cy = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n;
      const cv = h('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.fillStyle = '#ddd'; g.fillRect(0, 0, W, H);
      const x0 = Math.floor((cx - W / 2) / 256), x1 = Math.floor((cx + W / 2) / 256), y0 = Math.floor((cy - H / 2) / 256), y1 = Math.floor((cy + H / 2) / 256);
      const jobs = [];
      for (let tx = x0; tx <= x1; tx++) for (let ty = y0; ty <= y1; ty++) {
        if (ty < 0 || ty >= 2 ** z) continue;
        const img = new Image(); img.crossOrigin = 'anonymous';
        img.src = `https://tile.openstreetmap.org/${z}/${((tx % 2 ** z) + 2 ** z) % 2 ** z}/${ty}.png`;
        jobs.push(img.decode().then(() => g.drawImage(img, Math.round(tx * 256 - cx + W / 2), Math.round(ty * 256 - cy + H / 2))).catch(() => {}));
      }
      await Promise.all(jobs);
      g.fillStyle = '#ff5b24'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(W / 2, H / 2, 11, 0, Math.PI * 2); g.fill(); g.stroke();
      g.font = '13px -apple-system, sans-serif'; const t = '© OpenStreetMap'; const tw = g.measureText(t).width;
      g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(W - tw - 14, H - 22, tw + 14, 22); g.fillStyle = '#333'; g.fillText(t, W - tw - 7, H - 7);
      return storeBlob(await toBlob(cv, 'image/jpeg', 0.88));
    },
    async imagePDF({ dataURL, filename }) {
      const img = new Image(); img.src = dataURL; await img.decode();
      const cv = h('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0);
      const jpg = new Uint8Array(await (await toBlob(cv, 'image/jpeg', 0.92)).arrayBuffer());
      const pdf = jpegPDF(jpg, cv.width, cv.height), a = h('a', { href: URL.createObjectURL(pdf), download: filename || 'planche.pdf' });
      document.body.append(a); a.click(); a.remove();
      return { path: null };
    },
    async screenCapture() { const cv = await grabScreen({ video: true }); return storeBlob(await toBlob(cv, 'image/png')); },
    async captureRect({ x, y, w, h: hh }) {
      const cv = await grabScreen({ video: { displaySurface: 'browser' }, preferCurrentTab: true, selfBrowserSurface: 'include' });
      const k = cv.width / innerWidth, out = h('canvas'); out.width = Math.round(w * k); out.height = Math.round(hh * k);
      out.getContext('2d').drawImage(cv, x * k, y * k, w * k, hh * k, 0, 0, out.width, out.height);
      return storeBlob(await toBlob(out, 'image/png'));
    },

    /* ---- Rushs : copie carte → disque (Chrome / Edge) ---- */
    async pickFolder() {
      if (!window.showDirectoryPicker) throw new Error('Choisir un dossier marche dans Chrome ou Edge (ou dans l’app Mac).');
      let d; try { d = await window.showDirectoryPicker({ mode: 'readwrite' }); } catch { return ''; }
      const k = 'fs' + (++fsSeq) + ':' + d.name; dirs.set(k, d); return k;
    },
    async rushScan({ src }) {
      const out = [], re = /\.(mov|mp4|m4v|mxf|braw|r3d|crm|mts|m2ts|avi|mkv|insv|wav)$/i;
      const walk = async (d, base) => { for await (const [name, e] of d.entries()) { if (name.startsWith('._') || name.startsWith('.')) continue; const p = base + '/' + name; if (e.kind === 'directory') await walk(e, p); else if (re.test(name)) { const f = await e.getFile(); fileHandles.set(p, e); out.push({ path: p, name, size: f.size }); } } };
      await walk(await dirOf(src), src);
      return out;
    },
    async rushCopy({ jobs, key, base, csv }) {
      if (!base || !jobs || !jobs.length) throw new Error('Rien à copier');
      const root = await dirOf(base, true), r = { ok: [], skip: [], fail: [], base };
      if (csv) { const fh = await root.getFileHandle('Fiche script.csv', { create: true }); const w = await fh.createWritable(); await w.write('﻿' + csv); await w.close(); }
      for (let i = 0; i < jobs.length; i++) {
        const j = jobs[i], label = j.label || j.dst.split('/').pop();
        rushProg.set(key, { i: i + 1, n: jobs.length, label, done: 0 });
        try {
          const src = fileHandles.get(j.src); if (!src) throw new Error('source');
          const file = await src.getFile(), parts = j.dst.split('/'), name = parts.pop();
          const dir = await dirOf(parts.join('/'), true);
          try { const ex = await (await dir.getFileHandle(name)).getFile(); if (ex.size === file.size) { r.skip.push(label); continue; } } catch { /* absent */ }
          const w = await (await dir.getFileHandle(name, { create: true })).createWritable();
          const rd = file.stream().getReader(); let done = 0;
          for (;;) { const { value, done: end } = await rd.read(); if (end) break; await w.write(value); done += value.length; rushProg.set(key, { i: i + 1, n: jobs.length, label, done }); }
          await w.close(); r.ok.push(label);
        } catch { r.fail.push(label); }
      }
      rushProg.delete(key);
      return r;
    },
    async rushProgress({ key }) { return rushProg.get(key) || null; },
    async appInfo() { return { native: false, version: 'web' }; }
  };

  return {
    native,
    /* fonctions qui ont besoin du Mac */
    full: native,
    async call(action, payload) {
      if (native) return callNative(action, payload);
      if (!web[action]) throw new Error('Action indisponible : ' + action);
      return web[action](payload || {});
    },
    urlFor(path) {
      if (!path) return '';
      if (mediaCache.has(path)) return mediaCache.get(path);
      if (/^(idb|blob):/.test(path)) return '';
      return fileURL(path);
    },
    /* App Mac : adresse lisible d'un fichier rangé sur le disque externe */
    async near(path) {
      if (!native || !/^\/Volumes\//.test(path || '')) return this.urlFor(path);
      if (!mediaCache.has(path)) mediaCache.set(path, fileURL((await callNative('local', { path })).path));
      return mediaCache.get(path);
    },
    /* synchro : lire, garder ou relier un fichier de l'appareil */
    blob: (key) => idbGet(key),
    async keep(key, blob) { await idbPut(key, new Blob([await blob.arrayBuffer()], { type: blob.type })); if (key.startsWith('mac:')) mediaCache.set(key.slice(4), URL.createObjectURL(blob)); },
    async link(path, key) { const b = await idbGet(key); if (b) mediaCache.set(path, URL.createObjectURL(b)); },
    known: (path) => mediaCache.get(path) || '',
    async hydrate(paths) {
      if (native) return;
      for (const p of paths) if (/^idb:/.test(p) && !mediaCache.has(p)) { const b = await idbGet(p); if (b) mediaCache.set(p, URL.createObjectURL(b)); }
    }
  };
})();

/* ---- Fichiers .ics (calendrier) ---- */
const ICS = {
  stamp(d) { d = toDate(d); return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); },
  day(d) { return isoDate(d).replace(/-/g, ''); },
  escape(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (c) => '\\' + c); },
  build(events) {
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Plateau//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    for (const e of events) {
      L.push('BEGIN:VEVENT', 'UID:' + e.id + '@plateau', 'DTSTAMP:' + ICS.stamp(new Date()));
      if (e.allDay) { L.push('DTSTART;VALUE=DATE:' + ICS.day(e.start)); const end = toDate(e.end || e.start); const nx = new Date(end); nx.setDate(nx.getDate() + 1); L.push('DTEND;VALUE=DATE:' + ICS.day(nx)); }
      else { L.push('DTSTART:' + ICS.stamp(e.start), 'DTEND:' + ICS.stamp(e.end || new Date(toDate(e.start).getTime() + 36e5))); }
      L.push('SUMMARY:' + ICS.escape(e.title));
      if (e.location) L.push('LOCATION:' + ICS.escape(e.location));
      if (e.notes) L.push('DESCRIPTION:' + ICS.escape(e.notes));
      for (const m of e.reminders || []) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + ICS.escape(e.title), `TRIGGER:-PT${m}M`, 'END:VALARM');
      L.push('END:VEVENT');
    }
    L.push('END:VCALENDAR');
    return L.join('\r\n');
  },
  googleLink(e) {
    const dates = e.allDay ? `${ICS.day(e.start)}/${ICS.day(new Date(toDate(e.end || e.start).getTime() + 864e5))}` : `${ICS.stamp(e.start)}/${ICS.stamp(e.end || new Date(toDate(e.start).getTime() + 36e5))}`;
    const p = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates, details: e.notes || '', location: e.location || '' });
    return 'https://calendar.google.com/calendar/render?' + p.toString();
  }
};

/* Filet de sécurité : toute image ou vidéo du disque externe refusée par la page est rechargée depuis sa copie locale */
if (Bridge.native) document.addEventListener('error', (e) => {
  const el = e.target, src = el && (el.currentSrc || el.src); if (!src || !/^file:\/\/\/Volumes\//.test(src) || el.dataset.near) return;
  el.dataset.near = '1'; Bridge.near(decodeURIComponent(new URL(src).pathname)).then((u) => { if (u && u !== src) el.src = u; }).catch(() => {});
}, true);

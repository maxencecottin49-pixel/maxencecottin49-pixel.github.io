/* Plateau en ligne — connexion « prénom + mot de passe d'équipe » et projets partagés.
   Les données sont chiffrées dans le navigateur (AES-GCM, clé tirée du mot de passe)
   puis rangées dans une base Supabase. Sans le mot de passe, la base ne contient que du bruit.
   Inactif dans l'app macOS. */
'use strict';

const Cloud = (() => {
  const LSK = 'plateau.cloud', LSC = 'plateau.cloudcfg';
  const ls = { get: (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } } };
  const isNative = Bridge.native;
  const base = window.PLATEAU_CLOUD || {};
  let NC = {}; // app Mac : réglages rangés dans cloud.json (url, anonKey, session, imported)
  let cfg = isNative ? {} : Object.assign({}, ls.get(LSC) || {}, base.url ? base : {});
  let site = !isNative && !!(base.site || cfg.url);
  let S = isNative ? null : ls.get(LSK); // { name, key (base64), token }
  let offline = false;
  async function init() {
    if (!isNative) return;
    try { NC = JSON.parse((await Bridge.call('cloudConfig')) || 'null') || {}; } catch { NC = {}; }
    cfg = { url: NC.url, anonKey: NC.anonKey }; S = NC.session || null; site = !!(cfg.url && cfg.anonKey);
  }
  const writeNC = () => Bridge.call('cloudConfigSet', { json: JSON.stringify(NC) });
  function setSession(s) { S = s; if (isNative) { NC.session = s; writeNC(); } else ls.set(LSK, s); }
  const synced = new Map(); // id -> JSON envoyé / reçu en dernier
  const stamps = new Map(); // id -> updated_at connu
  let since = null, aesKey = null, pushing = false, again = false, pending = false;

  /* ---- Outils ---- */
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const hex = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, '0')).join('');
  const apiBase = () => String(cfg.url || '').trim().replace(/\/+$/, '');

  async function derive(pass, url = apiBase()) {
    const k = await crypto.subtle.importKey('raw', te.encode(String(pass).normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode('plateau-equipe:' + url), iterations: 250000 }, k, 512));
    return { key: b64(bits.slice(0, 32)), token: hex(bits.slice(32)) };
  }
  async function keyObj() { if (!aesKey) aesKey = await crypto.subtle.importKey('raw', unb64(S.key), 'AES-GCM', false, ['encrypt', 'decrypt']); return aesKey; }
  async function pipe(u8, Stream) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new Stream('gzip'))).arrayBuffer()); }
  async function seal(text) {
    let raw = te.encode(text), tag = 'p1:';
    if (typeof CompressionStream !== 'undefined') { raw = await pipe(raw, CompressionStream); tag = 'g1:'; }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyObj(), raw));
    const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
    return tag + b64(out);
  }
  async function open(blob) {
    const tag = blob.slice(0, 3), all = unb64(blob.slice(3));
    let raw = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, await keyObj(), all.slice(12)));
    if (tag === 'g1:') raw = await pipe(raw, DecompressionStream);
    return td.decode(raw);
  }

  async function rpc(fn, body, c = cfg) {
    const key = String(c.anonKey || '').trim();
    const url = String(c.url).trim().replace(/\/+$/, '') + '/rest/v1/rpc/' + fn;
    if (isNative) { // l'app Mac passe par curl (pas de souci de CORS)
      const r = await Bridge.call('cloudRPC', { url, key, body: JSON.stringify(body || {}) });
      let d = null; try { d = r.text ? JSON.parse(r.text) : null; } catch { d = r.text; }
      if (!r.status) throw Object.assign(new Error('Pas de connexion'), { offline: true });
      if (r.status >= 300) throw Object.assign(new Error((d && (d.message || d.hint)) || 'Erreur ' + r.status), { status: r.status, code: d && d.code });
      return d;
    }
    const headers = { apikey: key, 'Content-Type': 'application/json' };
    if (/^eyJ/.test(key)) headers.Authorization = 'Bearer ' + key;
    const r = await fetch(String(c.url).trim().replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, { method: 'POST', headers, body: JSON.stringify(body || {}) });
    const txt = await r.text();
    let data = null; try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
    if (!r.ok) { const e = new Error((data && (data.message || data.hint)) || 'Erreur ' + r.status); e.status = r.status; e.code = data && data.code; throw e; }
    return data;
  }

  /* ---- Lignes : « core » (tout sauf les projets) + une ligne par projet ---- */
  function split(db) {
    const core = Object.assign({}, db, { projects: undefined, projectOrder: db.projects.map((p) => p.id) });
    const rows = new Map([['core', JSON.stringify(core)]]);
    for (const p of db.projects) rows.set('p:' + p.id, JSON.stringify(p));
    return rows;
  }
  function join(core, projects) {
    const db = Object.assign({}, core || {});
    const order = db.projectOrder || []; delete db.projectOrder;
    const rank = (id) => { const i = order.indexOf(id); return i < 0 ? 1e9 : i; };
    db.projects = projects.slice().sort((a, b) => rank(a.id) - rank(b.id));
    return db;
  }

  function mergeInto(db, mine) {
    if (!db) return mine;
    for (const k of Object.keys(mine)) {
      if (!Array.isArray(mine[k])) { if (db[k] == null) db[k] = mine[k]; continue; }
      if (!Array.isArray(db[k])) db[k] = [];
      const ids = new Set(db[k].map((x) => x && x.id).filter(Boolean));
      for (const x of mine[k]) if (x && x.id && !ids.has(x.id)) db[k].push(x);
    }
    return db;
  }

  async function load() {
    let list;
    try { list = await rpc('plateau_list', { tok: S.token, since: null }); }
    catch (e) {
      if (e.code === '28P01') { setSession(null); setTimeout(() => location.reload(), 300); await new Promise(() => {}); }
      throw new Error(e instanceof TypeError || e.offline ? 'Pas de connexion à la base en ligne. Vérifie internet, puis recharge la page.' : e.message);
    }
    let core = null; const projects = [];
    for (const r of list || []) {
      if (r.data == null) continue;
      const txt = await open(r.data);
      synced.set(r.id, txt); stamps.set(r.id, r.updated_at);
      if (!since || r.updated_at > since) since = r.updated_at;
      if (r.id === 'core') core = JSON.parse(txt); else if (r.id.startsWith('p:')) projects.push(JSON.parse(txt));
    }
    let db = core || projects.length ? join(core, projects) : null;
    // App Mac, première connexion : on ajoute les projets et fiches du Mac qui manquent dans la base
    if (isNative && !NC.imported) {
      try {
        const loc = await Bridge.call('load', { local: true });
        const mine = loc && loc.state ? JSON.parse(loc.state) : null;
        if (mine) db = mergeInto(db, mine);
      } catch (e) { console.warn(e); }
      NC.imported = true; writeNC();
    }
    const state = db ? JSON.stringify(db) : null;
    return { state, claudeTasks: localStorage.getItem('plateau.claudeTasks'), paths: { data: '(en ligne)', media: '(navigateur)', exports: '(téléchargements)' } };
  }

  async function save(json) {
    if (pushing) { again = true; return true; }
    pushing = true;
    try {
      do {
        again = false;
        const rows = split(typeof json === 'string' ? JSON.parse(json) : json);
        const put = [], dels = [];
        for (const [id, txt] of rows) if (synced.get(id) !== txt) put.push({ id, txt });
        for (const id of synced.keys()) if (id.startsWith('p:') && !rows.has(id)) dels.push(id);
        if (put.length) {
          const enc = []; for (const r of put) enc.push({ id: r.id, data: await seal(r.txt) });
          const ts = await rpc('plateau_put', { tok: S.token, rows: enc });
          for (const r of put) { synced.set(r.id, r.txt); stamps.set(r.id, ts); }
        }
        if (dels.length) { await rpc('plateau_del', { tok: S.token, ids: dels }); for (const id of dels) { synced.delete(id); stamps.delete(id); } }
        if (again) json = JSON.stringify(DB);
      } while (again);
    } finally { pushing = false; }
    return true;
  }

  /* ---- Modifs des autres : on relit toutes les 8 s ---- */
  const busy = () => { const a = document.activeElement; return !!(a && (a.matches('input, textarea, select, [contenteditable="true"]') || a.isContentEditable)) || !!document.querySelector('#overlay-root > *, .menu, .sm-root'); };
  async function poll() {
    if (!S || document.hidden || pushing) return;
    let list; try { list = await rpc('plateau_list', { tok: S.token, since }); } catch { return; }
    const local = split(DB);
    const seen = new Set(); let changed = false, refetch = false;
    for (const r of list || []) {
      seen.add(r.id);
      if (!since || r.updated_at > since) since = r.updated_at;
      if (stamps.get(r.id) === r.updated_at) continue;
      if (r.data == null) { refetch = true; continue; }
      const txt = await open(r.data);
      stamps.set(r.id, r.updated_at);
      if (txt === synced.get(r.id)) continue;
      if (local.has(r.id) && local.get(r.id) !== synced.get(r.id)) continue; // modif locale pas encore envoyée : elle gagnera
      synced.set(r.id, txt);
      if (r.id === 'core') { const c = JSON.parse(txt); delete c.projectOrder; for (const k of Object.keys(c)) if (k !== 'projects') DB[k] = c[k]; DB.projectOrder = JSON.parse(txt).projectOrder; }
      else { const p = JSON.parse(txt), i = DB.projects.findIndex((x) => x.id === p.id); if (i < 0) DB.projects.push(p); else DB.projects[i] = p; }
      changed = true;
    }
    for (const id of [...synced.keys()]) if (id.startsWith('p:') && !seen.has(id)) {
      synced.delete(id); stamps.delete(id);
      const i = DB.projects.findIndex((x) => 'p:' + x.id === id); if (i >= 0) { DB.projects.splice(i, 1); changed = true; }
    }
    if (DB.projectOrder) { const o = DB.projectOrder; delete DB.projectOrder; const rank = (id) => { const i = o.indexOf(id); return i < 0 ? 1e9 : i; }; DB.projects.sort((a, b) => rank(a.id) - rank(b.id)); }
    if (refetch) since = null;
    if (changed) { DB = migrate(DB); pending = true; }
    if (pending && !busy()) { pending = false; App.rerender(); }
  }

  /* ---- Écrans ---- */
  function screen(...kids) {
    const el = h('div', { class: 'gate' }, h('div', { class: 'gate-card' }, h('div', { class: 'gate-brand', html: `<span class="brand-tile">${icon('clap')}</span><span>Plateau</span>` }), ...kids));
    document.body.append(el); return el;
  }
  const field = (label, attrs) => { const i = h('input', Object.assign({ class: 'input' }, attrs)); return [h('label', { class: 'gate-field' }, h('span', null, label), i), i]; };

  function login() {
    return new Promise((resolve) => {
      const [fN, name] = field('Prénom', { autocomplete: 'given-name', autocapitalize: 'words', maxlength: 40 });
      const [fP, pass] = field('Mot de passe de l’équipe', { type: 'password', autocomplete: 'current-password' });
      const err = h('p', { class: 'gate-err', role: 'alert' });
      const go = h('button', { class: 'btn primary gate-go', type: 'submit' }, 'Entrer');
      const form = h('form', { class: 'gate-form' }, fN, fP, err, go, h('p', { class: 'gate-note' }, 'Première fois ? Entre ton prénom et le mot de passe partagé : ton compte est créé.'));
      const el = screen(form);
      const last = ls.get('plateau.lastName'); if (last) { name.value = last; setTimeout(() => pass.focus()); } else setTimeout(() => name.focus());
      form.addEventListener('submit', async (e) => {
        e.preventDefault(); err.textContent = '';
        const n = name.value.trim().replace(/\s+/g, ' ');
        if (!n) { err.textContent = 'Entre ton prénom.'; name.focus(); return; }
        if (!pass.value) { err.textContent = 'Entre le mot de passe de l’équipe.'; pass.focus(); return; }
        go.disabled = true; go.textContent = 'Vérification…';
        try {
          const d = await derive(pass.value);
          const ok = await rpc('plateau_ok', { tok: d.token });
          if (!ok) throw Object.assign(new Error('Mot de passe incorrect.'), { user: true });
          S = { name: n.charAt(0).toUpperCase() + n.slice(1), key: d.key, token: d.token };
          setSession(S); ls.set('plateau.lastName', S.name);
          el.remove(); resolve();
        } catch (ex) {
          err.textContent = ex.user ? ex.message : ex.status === 404 ? 'La base n’est pas encore installée (étape SQL).' : 'Connexion impossible : ' + ex.message;
          go.disabled = false; go.textContent = 'Entrer'; pass.select();
        }
      });
    });
  }

  function sql(token) {
    return `-- Plateau en ligne : à coller dans Supabase > SQL Editor > Run
create table if not exists public.plateau (id text primary key, data text not null, updated_at timestamptz not null default now());
alter table public.plateau enable row level security;
revoke all on public.plateau from anon, authenticated;

create or replace function public.plateau_ok(tok text) returns boolean
language sql stable security definer set search_path = public as $$ select tok = '${token}' $$;

create or replace function public.plateau_list(tok text, since timestamptz default null)
returns table(id text, data text, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.plateau_ok(tok) then raise exception 'mot de passe incorrect' using errcode = '28P01'; end if;
  return query select p.id, case when since is null or p.updated_at > since then p.data end, p.updated_at from public.plateau p;
end $$;

create or replace function public.plateau_put(tok text, rows jsonb) returns timestamptz
language plpgsql security definer set search_path = public as $$
begin
  if not public.plateau_ok(tok) then raise exception 'mot de passe incorrect' using errcode = '28P01'; end if;
  insert into public.plateau(id, data, updated_at)
    select r->>'id', r->>'data', now() from jsonb_array_elements(rows) r
  on conflict (id) do update set data = excluded.data, updated_at = now();
  return now();
end $$;

create or replace function public.plateau_del(tok text, ids text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.plateau_ok(tok) then raise exception 'mot de passe incorrect' using errcode = '28P01'; end if;
  delete from public.plateau where id = any(ids);
end $$;

grant execute on function public.plateau_ok(text), public.plateau_list(text, timestamptz), public.plateau_put(text, jsonb), public.plateau_del(text, text[]) to anon;
`;
  }

  function setup() {
    return new Promise((resolve) => {
      const [fU, url] = field('URL du projet Supabase', { placeholder: 'https://xxxx.supabase.co', spellcheck: false, value: cfg.url || '' });
      const [fK, key] = field('Clé publique (anon / publishable)', { spellcheck: false, value: cfg.anonKey || '' });
      const [fP, pass] = field('Mot de passe de l’équipe (à partager)', { type: 'password', autocomplete: 'new-password' });
      const [fC, pass2] = field('Confirmer le mot de passe', { type: 'password', autocomplete: 'new-password' });
      const err = h('p', { class: 'gate-err', role: 'alert' });
      const go = h('button', { class: 'btn primary gate-go', type: 'submit' }, 'Préparer l’installation');
      const out = h('div', { class: 'gate-steps' });
      const form = h('form', { class: 'gate-form' }, h('h1', { class: 'gate-title' }, 'Installer Plateau en ligne'), fU, fK, fP, fC, err, go, out);
      screen(form);
      form.addEventListener('submit', async (e) => {
        e.preventDefault(); err.textContent = ''; out.innerHTML = '';
        const c = { url: url.value.trim().replace(/\/+$/, ''), anonKey: key.value.trim() };
        if (!/^https:\/\/[^/]+$/.test(c.url)) { err.textContent = 'L’URL doit ressembler à https://xxxx.supabase.co'; return; }
        if (c.anonKey.length < 20) { err.textContent = 'Colle la clé publique du projet (Project Settings > API).'; return; }
        if (pass.value.length < 8) { err.textContent = 'Choisis un mot de passe d’au moins 8 caractères.'; return; }
        if (pass.value !== pass2.value) { err.textContent = 'Les deux mots de passe sont différents.'; return; }
        go.disabled = true; go.textContent = 'Calcul…';
        const d = await derive(pass.value, c.url);
        go.disabled = false; go.textContent = 'Préparer l’installation';
        Object.assign(cfg, c); ls.set(LSC, c);
        const code = sql(d.token);
        const conf = `window.PLATEAU_CLOUD = { site: true, url: ${JSON.stringify(c.url)}, anonKey: ${JSON.stringify(c.anonKey)} };\n`;
        const status = h('p', { class: 'gate-note' });
        out.append(
          h('div', { class: 'gate-step' }, h('b', null, '1. Créer la base'), h('span', null, 'Copie le code, colle-le dans Supabase > SQL Editor, puis Run.'),
            h('button', { class: 'btn sm', type: 'button', onclick: async (ev) => { try { await navigator.clipboard.writeText(code); ev.target.textContent = 'Copié'; } catch { let ta = out.querySelector('.gate-sql'); if (!ta) { ta = h('textarea', { class: 'input gate-sql', readonly: true, style: { height: '140px', fontFamily: 'var(--f-mono)', fontSize: '12px' } }); out.prepend(ta); } ta.value = code; ta.focus(); ta.select(); ev.target.textContent = 'Copie-le (⌘C)'; } } }, 'Copier le SQL')),
          h('div', { class: 'gate-step' }, h('b', null, '2. Brancher le site'), h('span', null, 'Télécharge config.js et dépose-le dans ton dépôt GitHub, à la place de l’ancien.'),
            h('button', { class: 'btn sm', type: 'button', onclick: () => download('config.js', conf, 'text/javascript') }, 'Télécharger config.js')),
          h('div', { class: 'gate-step' }, h('b', null, '3. Vérifier'), status,
            h('button', { class: 'btn primary sm', type: 'button', onclick: async () => {
              status.textContent = 'Test…';
              try { if (await rpc('plateau_ok', { tok: d.token }, c)) { status.textContent = 'Base prête.'; setTimeout(() => location.reload(), 600); } else status.textContent = 'La base répond, mais avec un autre mot de passe : relance le SQL.'; }
              catch (ex) { status.textContent = ex.status === 404 ? 'Base introuvable : lance d’abord le SQL (étape 1).' : 'Erreur : ' + ex.message; }
            } }, 'Tester la connexion')));
      });
      void resolve;
    });
  }

  /* ---- API ---- */
  return {
    get site() { return site; },
    get active() { return site && !offline && !!cfg.url && !!cfg.anonKey && !!S; },
    get native() { return isNative; },
    get configured() { return !!(cfg.url && cfg.anonKey); },
    goOffline() { offline = true; },
    /* Serveur Plateau (fonction Supabase) : Spotify, images du web, mails, IA */
    async server(action, payload) {
      if (!cfg.url || !S) throw new Error('Connecte-toi d’abord à Plateau en ligne.');
      const key = String(cfg.anonKey || '').trim(), headers = { apikey: key, 'Content-Type': 'application/json' };
      if (/^eyJ/.test(key)) headers.Authorization = 'Bearer ' + key;
      let r;
      try { r = await fetch(apiBase() + '/functions/v1/plateau', { method: 'POST', headers, body: JSON.stringify(Object.assign({}, payload || {}, { tok: S.token, action })) }); }
      catch { throw new Error('Serveur Plateau injoignable (connexion internet ?)'); }
      const j = await r.json().catch(() => ({}));
      if (r.status === 404) throw new Error('Le serveur Plateau n’est pas encore installé (Supabase > Edge Functions).');
      if (!r.ok || j.error) throw new Error(j.error || 'Erreur du serveur ' + r.status);
      return j;
    },
    /* App Mac : brancher / débrancher la base partagée (Réglages) */
    async connect(url, anonKey) {
      if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) throw new Error('L’URL doit ressembler à https://xxxx.supabase.co');
      if (!/^[A-Za-z0-9._-]{20,}$/.test(anonKey)) throw new Error('Clé publique invalide');
      await rpc('plateau_ok', { tok: 'test' }, { url, anonKey }).catch((e) => { if (e.status === 404) throw new Error('Base introuvable : lance d’abord le SQL d’installation.'); throw e; });
      NC = { url, anonKey }; await writeNC(); location.reload();
    },
    async disconnect() { NC = {}; await Bridge.call('cloudConfigSet', { json: null }); location.reload(); },
    get user() { return S && S.name; },
    async gate() {
      await init();
      if (!site || offline) return;
      if (!cfg.url || !cfg.anonKey) await setup();
      if (!S) await login();
      document.documentElement.classList.add('cloud');
    },
    load, save,
    afterLoad() {
      if (!Array.isArray(DB.members)) DB.members = [];
      const k = norm(S.name);
      let m = DB.members.find((x) => norm(x.name) === k);
      if (!m) { m = { name: S.name, since: new Date().toISOString() }; DB.members.push(m); toast('Bienvenue ' + S.name, 'Ton compte est créé.'); }
      m.lastSeen = new Date().toISOString();
      window.save(); setInterval(poll, 8000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
      document.addEventListener('focusout', () => setTimeout(() => { if (pending && !busy()) { pending = false; App.rerender(); } }, 300));
    },
    menu(anchor) {
      const others = (DB.members || []).filter((m) => norm(m.name) !== norm(S.name)).map((m) => m.name);
      popMenu(anchor, [
        { label: 'Connecté : ' + S.name, icon: 'user', run: () => {} },
        { label: others.length ? 'Équipe : ' + others.join(', ') : 'Personne d’autre pour l’instant', icon: 'users', run: () => {} },
        '-',
        { label: 'Se déconnecter', icon: 'x', danger: true, run: () => { setSession(null); setTimeout(() => location.reload(), 300); } }
      ]);
    }
  };
})();

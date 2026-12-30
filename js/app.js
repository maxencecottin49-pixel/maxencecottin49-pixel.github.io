/* Plateau — routeur, barre du haut, recherche, rappels */
'use strict';

/* Le P de Plateau : blanc sur noir, le creux est un bouton lecture */
const LOGO = '<svg class="logo" viewBox="26 17 51 66" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M29 20H53a21 21 0 0 1 0 42H45V80H29ZM45 31V51L62 41Z"/></svg>';

const NAV_PHONE = ['home', 'projects', 'inspi', 'savoir'];   // barre du bas sur téléphone

const App = {
  route: { name: 'home', params: [] },
  routes: [
    [/^#?\/?$/, 'home'], [/^#\/tournage(?:\/([^/]+))?$/, 'dday'], [/^#\/projets$/, 'projects'], [/^#\/projet\/([^/]+)(?:\/([^/]+))?$/, 'project'],
    [/^#\/agenda$/, 'calendar'], [/^#\/personnel$/, 'calendar'], [/^#\/materiel$/, 'gear'], [/^#\/courrier$/, 'mail'], [/^#\/claude$/, 'claude'],
    [/^#\/inspiration(?:\/([^/]+))?(?:\/([^/]+))?$/, 'inspi'], [/^#\/connaissances(?:\/([^/]+))?(?:\/([^/]+))?$/, 'savoir'], [/^#\/ranger(?:\/([^/]+))?$/, 'inbox'], [/^#\/ajouter$/, 'home'],
    [/^#\/savoir(?:\/([^/]+))?$/, 'kb'], [/^#\/ressources(?:\/([^/]+))?$/, 'res'], [/^#\/mediatheque(?:\/([^/]+))?$/, 'media'],
    [/^#\/contacts$/, 'contacts'], [/^#\/reglages$/, 'settings']
  ],
  parse() {
    const hash = location.hash.split('?')[0] || '#/';
    for (const [re, name] of App.routes) { const m = hash.match(re); if (m) return { name, params: m.slice(1).map((x) => (x ? decodeURIComponent(x) : x)) }; }
    return { name: 'home', params: [] };
  },
  query() { const q = location.hash.split('?')[1]; return Object.fromEntries(new URLSearchParams(q || '')); },
  go(hash) { if (location.hash === hash) App.render(); else location.hash = hash; },
  render() {
    // lien partagé depuis le téléphone : #/ajouter?url=…
    if (/^#\/ajouter/.test(location.hash)) { const q = App.query(), u = [q.url, q.text, q.title].map((x) => (String(x || '').match(/https?:\/\/\S+/) || [''])[0]).find(Boolean) || ''; history.replaceState(null, '', '#/inspiration'); setTimeout(() => addSheet(u, 'inspi'), 60); }
    App.route = App.parse();
    const v = Views[App.route.name] || Views.home;
    const view = $('#view');
    // même page (seul le filtre change) ou autre onglet du même projet : on ne remonte pas en haut
    const prev = App.lastHash || '', cur = location.hash, base = (x) => x.split('?')[0], proj = (x) => (/^#\/projet\/[^/?]+/.exec(x) || [''])[0];
    App.lastHash = cur;
    const keepFrom = !App.keepScroll && prev && (base(prev) === base(cur) ? 'same' : proj(prev) && proj(prev) === proj(cur) ? 'tab' : '');
    const st0 = view.scrollTop;
    if (App.cleanup) { try { App.cleanup(); } catch (e) { console.error(e); } App.cleanup = null; }
    view.innerHTML = '';
    try { App.cleanup = v.render(view, App.route.params, App.query()) || null; }
    catch (e) { console.error(e); view.append(h('div', { class: 'page' }, h('h1', { class: 'page-title' }, 'Oups'), h('p', { class: 'muted' }, 'Cet écran a rencontré une erreur : ' + e.message))); }
    App.renderTop();
    // Glissement entre les sections : vers la gauche si on avance dans la barre, vers la droite si on revient
    const order = (n) => { const id = n === 'project' ? 'projects' : n; const i = MODULES.filter((m) => !m.hidden).findIndex((m) => m.id === id); return i < 0 ? 99 : i; };
    if (!App.keepScroll && App.prevRoute && App.prevRoute !== App.route.name && keepFrom !== 'tab') {
      const pg = view.firstElementChild;
      if (pg) { const dir = order(App.route.name) >= order(App.prevRoute) ? 'r' : 'l'; pg.classList.add('slide-in-' + dir); pg.addEventListener('animationend', () => pg.classList.remove('slide-in-' + dir), { once: true }); }
    }
    App.prevRoute = App.route.name;
    if (keepFrom === 'same') view.scrollTop = st0;
    else if (keepFrom === 'tab') {
      // nouvel onglet : on garde la position, sans dépasser la barre d'onglets (le contenu commence juste en dessous)
      const bar = view.querySelector('.pnav');
      const top = bar ? bar.getBoundingClientRect().top - view.getBoundingClientRect().top + view.scrollTop - 12 : st0;
      view.scrollTop = Math.min(st0, Math.max(0, top));
    } else if (!App.keepScroll) view.scrollTop = 0;
    App.keepScroll = false;
  },
  rerender() { App.keepScroll = true; const st = $('#view').scrollTop; App.render(); $('#view').scrollTop = st; },

  renderTop() {
    const top = $('#topbar'); top.innerHTML = '';
    const active = ['project', 'dday'].includes(App.route.name) ? 'projects' : App.route.name === 'kb' ? 'savoir' : App.route.name;
    const back = $('#view').querySelector('.kc-back') || (App.route.name === 'project' && h('a', { href: '#/projets', html: icon('left') + 'Projets' })) || (App.route.name === 'settings' && h('a', { href: '#/', html: icon('left') + 'Accueil' }));
    const brand = h('div', { class: 'top-spacer' }, back ? h('a', { class: 'top-back', href: back.getAttribute('href'), html: back.innerHTML }) : h('a', { class: 'top-brand', href: '#/', html: `<span class="brand-tile">${LOGO}</span>Plateau` }));
    const nav = h('nav', { class: 'navpill', 'aria-label': 'Sections' });
    const ind = h('span', { class: 'nav-ind', 'aria-hidden': 'true' });
    nav.append(ind);
    for (const m of MODULES) {
      if (m.hidden) continue;
      const home = m.id === 'home';
      const a = h('a', { href: m.href, 'data-m': m.id, 'aria-current': active === m.id ? 'page' : null, class: (active === m.id ? 'active' : '') + (home ? ' nav-home' : ''), style: { '--mc': home ? 'var(--c-orange)' : colorVar(m.color) }, html: home ? `<span class="brand-tile">${LOGO}</span><span class="brand-name">Plateau</span>` : `${icon(m.icon)}<span>${esc(m.label)}</span>` });
      if (m.id === 'claude') { const n = ClaudeTasks.attentionCount(); if (n) a.append(h('span', { class: 'chip solid', style: { '--cc': 'var(--c-violet)', height: '18px', padding: '0 6px', fontSize: '11px' } }, String(n))); }
      nav.append(a);
    }
    // téléphone : les autres sections sont rangées sous « Plus »
    const rest = MODULES.filter((m) => !m.hidden && !NAV_PHONE.includes(m.id));
    nav.append(h('button', { class: 'nav-more' + (rest.some((m) => m.id === active) || active === 'settings' ? ' active' : ''), html: icon('more') + '<span>Plus</span>', onclick: (e) => popMenu(e.currentTarget, [...rest.map((m) => ({ label: m.label, icon: m.icon, run: () => App.go(m.href) })), '-', { label: 'Réglages', icon: 'faders', run: () => App.go('#/reglages') }]) }));
    const actions = h('div', { class: 'top-actions' }, ...History.buttons(),
      h('button', { class: 'btn primary sm create-btn', html: icon('plus') + '<span>Créer</span>', onclick: (e) => popMenu(e.currentTarget, [
        { label: 'Importer une vidéo ou des photos', icon: 'video', run: () => addSheet() },
        { label: 'Nouveau projet', icon: 'clap', run: () => Views.projects.create() },
        { label: 'Nouvel événement', icon: 'calendar', run: () => Views.calendar.edit({ start: isoLocal(new Date(Date.now() + 864e5)) }) },
        { label: 'Nouveau mail', icon: 'mail', run: () => Views.mail.compose({}) }
      ]) }),
      h('button', { class: 'search-trigger', onclick: Palette.open, html: `${icon('search')}<span>Rechercher</span><kbd>⌘K</kbd>` }),
      h('button', { class: 'btn icon ghost sync-btn', title: 'Synchroniser Mac et iPhone', 'aria-label': 'Synchroniser', onclick: () => Sync.sheet(), html: icon('sync') + (Sync.waiting() ? '<i></i>' : '') }),
      h('button', { class: 'btn icon ghost set-btn', title: 'Réglages', onclick: () => App.go('#/reglages'), html: icon('faders') }));
    top.append(brand, nav, actions);
    // Pastille qui glisse vers la section active
    requestAnimationFrame(() => {
      const on = nav.querySelector('a.active');
      if (!on) { ind.style.opacity = '0'; App._ind = null; return; }
      const to = { x: on.offsetLeft, w: on.offsetWidth, c: on.style.getPropertyValue('--mc') };
      const from = App._ind || to;
      ind.style.transition = 'none';
      ind.style.transform = `translateX(${from.x}px)`; ind.style.width = from.w + 'px'; ind.style.background = from.c;
      void ind.offsetWidth;
      ind.style.transition = '';
      ind.style.transform = `translateX(${to.x}px)`; ind.style.width = to.w + 'px'; ind.style.background = to.c;
      App._ind = to;
    });
  },

  applyTheme() {
    const t = DB.settings.theme || 'dark';
    document.documentElement.dataset.theme = t;
    Bridge.call('setTheme', { dark: t === 'dark' }).catch(() => {});
  },

  async init() {
    try { await loadAll(); }
    catch (e) {
      console.error(e);
      $('#view').append(h('div', { class: 'page' }, h('h1', { class: 'page-title' }, 'Chargement impossible'), h('p', null, e.message)));
      return;
    }
    App.applyTheme(); History.start();
    window.addEventListener('hashchange', () => { document.querySelectorAll('.menu').forEach((m) => m.remove()); App.render(); });
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); Palette.open(); }
    });
    document.addEventListener('plateau:menu', (e) => {
      const a = e.detail;
      if (a === 'newProject') Views.projects.create();
      else if (a === 'settings') App.go('#/reglages');
      else if (a === 'search') Palette.open();
      else if (a === 'toggleTheme') { DB.settings.theme = DB.settings.theme === 'dark' ? 'light' : 'dark'; save(); App.applyTheme(); }
    });
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[target="_blank"], a[data-external]');
      if (a && Bridge.native) { e.preventDefault(); Bridge.call('openURL', { url: a.href }); }
    });
    App.render();
    Reminders.start(); Cal.start();
    setInterval(async () => { if (await refreshClaudeProgress(false)) { App.renderTop(); if (App.route.name === 'claude') App.rerender(); } }, 30000);
    window.__plateauHealth = () => ({ ok: true, projects: DB.projects.length, wiki: DB.wiki.length, route: App.route.name, errors: window.__errors || [] });
  }
};

/* ---- Rappels : notifications pendant que l'app est ouverte ---- */
const Reminders = {
  start() { Reminders.tick(); setInterval(Reminders.tick, 30000); Reminders.digest(); },
  tick() {
    const now = Date.now(); let changed = false;
    for (const e of DB.events) {
      for (const m of e.reminders || []) {
        const start = toDate(e.start).getTime(); const t = start - m * 60000;
        const key = `${e.id}:${m}:${e.start}`;
        if (now >= t && now - t < 6 * 3600e3 && now < start + 3600e3 && !DB.notified[key]) {
          DB.notified[key] = Date.now(); changed = true;
          const p = e.projectId && project(e.projectId);
          notifyUser(`${e.type || 'Rappel'} · ${e.title}`, `${fmt.dateLong(e.start)}${e.allDay ? '' : ' à ' + fmt.time(e.start)}${e.location ? ' — ' + e.location : ''}${p ? ' (' + p.title + ')' : ''}`);
        }
      }
    }
    if (changed) save();
  },
  digest() {
    const key = 'digest:' + isoDate(new Date());
    if (DB.notified[key]) return;
    const today = allEvents().filter((e) => !e.mac && isoDate(e.start) === isoDate(new Date())); // les dates du calendrier ont déjà leurs propres alertes
    if (today.length) { DB.notified[key] = 1; save(); notifyUser("Aujourd'hui", today.map((e) => `${e.allDay ? '' : fmt.time(e.start) + ' '}${e.title}`).join(' · ')); }
  }
};

/* ---- Recherche globale (⌘K) ---- */
const Palette = {
  index() {
    const out = [];
    const add = (kind, title, sub, href, mod) => out.push({ kind, title, sub, href, mod, key: norm(title + ' ' + (sub || '')) });
    for (const p of DB.projects) {
      add('Projet', p.title, `${p.type} · ${p.status}`, `#/projet/${p.id}`, 'projects');
      for (const s of p.shots) add('Plan', `${s.scene || '?'}.${s.number || '?'} — ${s.description || s.value || ''}`, p.title, `#/projet/${p.id}/decoupage`, 'projects');
      for (const f of p.floorplans) add('Plan au sol', f.name, p.title, `#/projet/${p.id}/plans`, 'projects');
      for (const l of p.locations) add('Lieu', l.name, `${l.address || ''} · ${p.title}`, `#/projet/${p.id}/production`, 'projects');
    }
    for (const c of DB.cases || []) {
      add('Case', c.title, CASE_KINDS[c.kind].label, Cases.href(c), c.kind);
      for (const it of c.inspirations) add(Cases.isVideo(it) ? 'Vidéo' : 'Photo', Cases.name(it), [c.title, it.note, it.sum && it.sum.resume].filter(Boolean).join(' · ').slice(0, 200), Cases.href(c, it), c.kind);
    }
    for (const g of DB.gear) add('Matos', g.name, g.category, '#/materiel', 'gear');
    for (const e of DB.events) add('Agenda', e.title, fmt.dateLong(e.start), '#/agenda?d=' + isoDate(e.start), 'calendar');
    for (const t of CT.tasks) add('Tâche Claude', t.title, t.details || '', '#/claude', 'claude');
    return out;
  },
  open() {
    if ($('.palette')) return;
    const idx = Palette.index();
    const inp = h('input', { class: 'input', placeholder: 'Projet, plan, article, son, contact…', autofocus: true });
    const results = h('div', { class: 'palette-results' });
    let sel = 0, items = [];
    const draw = () => {
      const q = norm(inp.value.trim());
      items = q ? idx.filter((x) => q.split(/\s+/).every((w) => x.key.includes(w))).slice(0, 40) : idx.filter((x) => x.kind === 'Projet' || x.kind === 'Agenda').slice(0, 12);
      sel = Math.min(sel, Math.max(0, items.length - 1));
      results.innerHTML = '';
      if (!items.length) results.append(h('div', { class: 'grid-empty' }, 'Aucun résultat'));
      items.forEach((it, i) => {
        const mod = MODULES.find((m) => m.id === it.mod) || MODULES[0];
        results.append(h('div', { class: 'list-item' + (i === sel ? ' sel' : ''), onclick: () => pick(i), html: `${tileHTML(mod, 'sm')}<div class="grow"><div class="title">${esc(it.title)}</div><div class="meta">${esc(it.sub || '')}</div></div><span class="kind">${esc(it.kind)}</span>` }));
      });
    };
    const pick = (i) => { const it = items[i]; if (!it) return; m.close(); App.go(it.href); };
    inp.addEventListener('input', () => { sel = 0; draw(); });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, items.length - 1); draw(); results.children[sel] && results.children[sel].scrollIntoView({ block: 'nearest' }); }
      if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); draw(); results.children[sel] && results.children[sel].scrollIntoView({ block: 'nearest' }); }
      if (e.key === 'Enter') { e.preventDefault(); pick(sel); }
    });
    const m = modal({ title: '', body: h('div', null, inp, results), size: 'palette' });
    m.el.classList.add('palette'); m.el.querySelector('.modal-head').remove(); m.el.querySelector('.modal-body').style.padding = '0';
    draw(); inp.focus();
  }
};

window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message)));
window.addEventListener('unhandledrejection', (e) => window.__errors.push(String(e.reason && e.reason.message || e.reason)));
document.addEventListener('DOMContentLoaded', () => App.init());
/* Version installable (téléphone, ordinateur) : l'interface s'ouvre même sans réseau */
if (!Bridge.native && 'serviceWorker' in navigator && location.protocol === 'https:') window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

/* App en arrière-plan : les animations sont suspendues par macOS, on affiche donc les pages directement */
{ const set = () => document.documentElement.classList.toggle('is-hidden', document.hidden); document.addEventListener('visibilitychange', set); set(); }

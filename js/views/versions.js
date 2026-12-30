/* Plateau — espaces Projet (lecture) / Éditeur (modification), journal des modifications et versions V1, V2…
   Le journal note qui a modifié quoi ; une version est un instantané nommé du projet, signé par un employé. */
'use strict';

const Versioning = {
  space: (() => { try { return localStorage.getItem('plateau.space') || 'projet'; } catch { return 'projet'; } })(),
  lastAct: 0, clickInProject: false, snap: null,
  who() { try { return localStorage.getItem('plateau.editor') || ''; } catch { return ''; } },
  setWho(n) { try { localStorage.setItem('plateau.editor', n); } catch { /* */ } },
  setSpace(s) { Versioning.space = s; try { localStorage.setItem('plateau.space', s); } catch { /* */ } },
  ro() { if (Versioning.space !== 'projet') return false; const c = Versioning.current(); return !!c && !Capsules.free(project(c.id)); },
  current() { const m = /^#\/projet\/([^/?]+)\/?([^/?]*)/.exec(location.hash); return m ? { id: m[1], tab: m[2] || 'apercu' } : null; },
  tabLabel(k) { const t = PROJECT_TABS.find((x) => x[0] === k); return t ? t[1] : 'Vue d’ensemble'; },
  people(p) { return [...new Set([...(DB.presence?.people || []).map((x) => x.name), ...((p && p.team) || []).map((t) => t.name)].filter(Boolean))]; },

  /* Appelé par save(p) : en mode Projet, une modification faite à la main est annulée ; en Éditeur, elle est notée au journal */
  guard(p) {
    const c = Versioning.current(); if (!p || !c || c.id !== p.id || Capsules.free(p)) return false;
    const user = Date.now() - Versioning.lastAct < 2000;
    if (Versioning.space === 'projet') {
      if (user && Versioning.snap && Versioning.snap.id === p.id) {
        const o = JSON.parse(Versioning.snap.json);
        for (const k of Object.keys(p)) delete p[k];
        Object.assign(p, o);
        toast('Mode Projet : lecture seule', 'Passe en Éditeur pour modifier.', 'err');
        setTimeout(() => App.rerender(), 0);
        return true;
      }
      Versioning.snap = { id: p.id, json: JSON.stringify(p) };
      return false;
    }
    if (!user) return false;
    const by = Versioning.who() || 'Inconnu', tab = c.tab, now = new Date();
    p.journal = p.journal || [];
    const last = p.journal[0];
    if (last && last.by === by && last.tab === tab && now - new Date(last.at) < 10 * 60e3) { last.at = now.toISOString(); last.n = (last.n || 1) + 1; }
    else { p.journal.unshift({ at: now.toISOString(), by, tab, n: 1 }); p.journal.length = Math.min(p.journal.length, 500); }
    return false;
  },

  snapshot(p) { const c = clone(p); delete c.versions; delete c.journal; return c; },
  summary(s) {
    const n = (a) => (Array.isArray(a) ? a.length : 0);
    return [[n(s.shots), 'plan'], [n(s.sequences), 'séquence'], [n(s.locations), 'lieu'], [n(s.moodboard), 'réf']].filter(([v]) => v).map(([v, l]) => `${v} ${l}${v > 1 ? (l === 'lieu' ? 'x' : 's') : ''}`).join(' · ') || 'Projet vide';
  },
  async createVersion(p) {
    const by = Versioning.who(); if (!by) return;
    const n = (p.versions || []).reduce((m, v) => Math.max(m, v.n), 0) + 1;
    const v = await formModal({ free: true, title: 'Nouvelle version V' + n, okLabel: 'Créer V' + n, tile: `<span class="tile round" style="--tc:var(--c-lime)">${icon('layers')}</span>`,
      fields: [{ key: 'note', label: 'Ce qui change dans cette version', type: 'textarea', rows: 3, full: true, placeholder: 'Ex. Découpage validé avec le client, ajout des plans de la scène 3' }],
      extra: h('p', { class: 'muted', style: { margin: '10px 0 0', fontSize: '13px' } }, `Signée ${by} · ${fmt.dateLong(new Date())}`) });
    if (!v) return;
    p.versions = p.versions || [];
    p.versions.unshift({ id: uid('v'), n, by, at: new Date().toISOString(), note: (v.note || '').trim(), snap: Versioning.snapshot(p) });
    (p.journal = p.journal || []).unshift({ at: new Date().toISOString(), by, tab: 'version', n: 1, note: 'a créé V' + n });
    save(p); App.rerender(); toast('Version enregistrée', `V${n} · ${by}`);
  },
  async restore(p, ver) {
    if (!(await confirmBox(`Revenir à V${ver.n} ?`, `Le projet reprend l’état de V${ver.n} (${ver.by}). L’état actuel est d’abord sauvegardé en nouvelle version, rien n’est perdu.`, 'Restaurer V' + ver.n, false))) return false;
    const by = Versioning.who() || 'Inconnu';
    const n = (p.versions || []).reduce((m, v) => Math.max(m, v.n), 0) + 1;
    p.versions.unshift({ id: uid('v'), n, by, at: new Date().toISOString(), note: `Sauvegarde automatique avant retour à V${ver.n}`, auto: true, snap: Versioning.snapshot(p) });
    const keep = { id: p.id, versions: p.versions, journal: p.journal || [] };
    for (const k of Object.keys(p)) delete p[k];
    Object.assign(p, clone(ver.snap), keep);
    p.journal.unshift({ at: new Date().toISOString(), by, tab: 'version', n: 1, note: `a restauré V${ver.n}` });
    Versioning.lastAct = 0; save(p); App.rerender(); toast('Version restaurée', `V${ver.n}`);
    return true;
  },

  /* Choisir son nom avant de passer en Éditeur */
  async pickWho(p) {
    const names = Versioning.people(p);
    const v = await formModal({ free: true, title: 'Qui travaille sur le projet ?', okLabel: 'Ouvrir l’éditeur', tile: `<span class="tile round" style="--tc:var(--c-orange)">${icon('user')}</span>`,
      fields: [{ key: 'name', label: 'Ton nom', required: true, full: true, list: names, placeholder: names.length ? 'Ex. ' + names.slice(0, 2).join(', ') : 'Prénom Nom' }],
      values: { name: Versioning.who() },
      extra: h('p', { class: 'muted', style: { margin: '10px 0 0', fontSize: '13px' } }, 'Tes modifications et tes versions seront signées à ce nom.') });
    if (!v) return false;
    Versioning.setWho(v.name.trim()); return true;
  },
  async toEditor(p) {
    if (!Versioning.who() && !(await Versioning.pickWho(p))) return;
    Versioning.setSpace('editeur'); App.rerender();
  },

  panel(p, startTab) {
    const ro = Versioning.space === 'projet';
    let tab = startTab || 'versions', who = '';
    const body = h('div', { class: 'vr-panel' });
    const draw = () => {
      body.innerHTML = '';
      const seg = h('div', { class: 'seg' }, ...[['versions', `Versions (${(p.versions || []).length})`], ['journal', 'Journal']].map(([k, l]) => h('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; draw(); } }, l)));
      const names = [...new Set([...(p.versions || []).map((v) => v.by), ...(p.journal || []).map((j) => j.by)])];
      const sel = h('select', { class: 'input', style: { maxWidth: '220px' }, onchange: () => { who = sel.value; draw(); } }, h('option', { value: '' }, 'Tout le monde'), ...names.map((n) => h('option', { value: n }, n)));
      sel.value = who;
      body.append(h('div', { class: 'vr-top' }, seg, sel));
      const list = h('div', { class: 'vr-list' }); body.append(list);
      if (tab === 'versions') {
        const vs = (p.versions || []).filter((v) => !who || v.by === who);
        if (!vs.length) list.append(h('p', { class: 'muted' }, ro ? 'Aucune version pour l’instant.' : 'Aucune version. Crée V1 quand le projet est dans un état à garder.'));
        for (const v of vs) list.append(h('div', { class: 'vr-item' + (v.auto ? ' auto' : '') },
          h('span', { class: 'vr-n' }, 'V' + v.n),
          h('div', { class: 'grow' }, h('div', { class: 'vr-meta' }, h('b', null, v.by), h('span', { class: 'muted' }, fmt.dateLong(v.at) + ' · ' + new Date(v.at).toTimeString().slice(0, 5))),
            v.note ? h('p', null, v.note) : null, h('small', { class: 'muted' }, Versioning.summary(v.snap || {}))),
          h('div', { class: 'vr-acts' },
            h('button', { class: 'btn sm', html: icon('eye') + 'Voir', title: 'Voir cette version en Vitrine', onclick: () => projectShowcase(Object.assign(clone(v.snap), { id: p.id })) }),
            ro ? null : h('button', { class: 'btn sm', html: icon('rotate') + 'Restaurer', onclick: async () => { if (await Versioning.restore(p, v)) m.close(); } }))));
      } else {
        const js = (p.journal || []).filter((j) => !who || j.by === who);
        if (!js.length) list.append(h('p', { class: 'muted' }, 'Aucune modification notée pour l’instant.'));
        for (const j of js) list.append(h('div', { class: 'vr-log' },
          h('span', { class: 'pl-time', title: fmt.dateLong(j.at) + ' ' + new Date(j.at).toTimeString().slice(0, 5) }, fmt.ago(j.at)),
          h('span', null, h('b', null, j.by), ' ', j.note || `a modifié ${Versioning.tabLabel(j.tab)}`, j.n > 1 && !j.note ? h('span', { class: 'muted' }, ` · ${j.n} modifications`) : null)));
      }
    };
    draw();
    const m = modal({ title: 'Versions et journal', size: 'lg', body, free: true, tile: `<span class="tile round" style="--tc:var(--c-blue)">${icon('layers')}</span>`,
      foot: ro ? null : [h('button', { class: 'btn primary', html: icon('plus') + 'Nouvelle version', onclick: () => { m.close(); Versioning.createVersion(p); } })] });
  },

  /* Le mode tournage note les prises : il passe en Éditeur s'il est lancé depuis l'espace Projet */
  async shoot(p, only, cb) {
    if (Versioning.space === 'projet') {
      if (!Versioning.who() && !(await Versioning.pickWho(p))) return;
      Versioning.setSpace('editeur'); App.rerender();
    }
    shootMode(p, only, cb || (() => App.rerender()));
  },

  /* Bandeau en haut du projet : Projet | Éditeur */
  bar(p) {
    const ro = Versioning.space === 'projet';
    const last = (p.versions || [])[0], lastJ = (p.journal || [])[0];
    const seg = h('div', { class: 'space-seg' },
      h('button', { class: ro ? 'on' : '', html: icon('eye') + 'Projet', title: 'Visualiser le projet (lecture seule)', onclick: () => { if (!ro) { Versioning.setSpace('projet'); App.rerender(); } } }),
      h('button', { class: ro ? '' : 'on', html: icon('edit') + 'Éditeur', title: 'Modifier le projet et travailler', onclick: () => { if (ro) Versioning.toEditor(p); } }));
    const info = h('div', { class: 'space-info' });
    if (last) info.append(h('button', { class: 'space-ver', onclick: () => Versioning.panel(p) }, h('b', null, 'V' + last.n), h('span', null, `${last.by} · ${fmt.ago(last.at)}`)));
    else info.append(h('button', { class: 'space-ver none', onclick: () => Versioning.panel(p) }, h('span', null, 'Aucune version')));
    if (lastJ) info.append(h('button', { class: 'space-last', title: 'Journal des modifications', onclick: () => Versioning.panel(p, 'journal'), html: icon('clock') + `<span>${esc(lastJ.by)} · ${esc(fmt.ago(lastJ.at))}</span>` }));
    const right = h('div', { class: 'space-right' });
    if (ro) right.append(h('span', { class: 'space-ro', html: icon('eye') + 'Lecture seule' }));
    else right.append(
      h('button', { class: 'space-who', title: 'Changer de nom', onclick: async () => { if (await Versioning.pickWho(p)) App.rerender(); } }, h('span', { class: 'pr-av' }, Versioning.who().slice(0, 1).toUpperCase()), Versioning.who()),
      h('button', { class: 'btn sm primary', html: icon('layers') + 'Nouvelle version', onclick: () => Versioning.createVersion(p) }));
    return h('div', { class: 'space-bar' + (ro ? ' ro' : ' open') }, seg, info, right);
  },

  /* Lecture seule : fige les champs et masque les boutons d'édition */
  HIDE: null,
  lock(root) {
    if (!root) return;
    const HIDE = Versioning.HIDE || (Versioning.HIDE = ['plus', 'trash', 'x', 'grip', 'upload', 'edit', 'more'].map((k) => ICONS[k]));
    root.querySelectorAll('input, textarea, select').forEach((el) => {
      if (el.type === 'search' || /recherch|filtr/i.test(el.placeholder || '') || el.closest('.ro-free')) return;
      if (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'radio' || el.type === 'range' || el.type === 'color' || el.type === 'date' || el.type === 'file') el.disabled = true; else el.readOnly = true;
    });
    root.querySelectorAll('[contenteditable="true"], [contenteditable=""]').forEach((el) => el.setAttribute('contenteditable', 'false'));
    root.querySelectorAll('[draggable="true"]').forEach((el) => { el.draggable = false; });
    root.querySelectorAll('button, .btn').forEach((b) => {
      if (b.classList.contains('ro-hide') || b.closest('.ro-free')) return;
      const d = [...b.querySelectorAll('svg.i path')].map((x) => x.getAttribute('d'));
      if (d.some((x) => HIDE.includes(x)) || /^\s*(\+|Ajouter|Nouveau|Nouvelle|Importer|Supprimer|Dupliquer|Effacer|Retirer|Générer|Remplir)/i.test(b.textContent)) b.classList.add('ro-hide');
    });
  },
  watch(root) {
    Versioning.lock(root);
    let raf = 0;
    const obs = new MutationObserver(() => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; Versioning.lock(root); }); });
    obs.observe(root, { childList: true, subtree: true });
    return () => obs.disconnect();
  }
};

/* En lecture seule, un clic sur un champ figé propose de passer en Éditeur, puis redonne la main sur ce champ */
Versioning.hint = (x, y, field) => {
  document.querySelector('.ro-hint')?.remove();
  const c = Versioning.current(), p = c && project(c.id); if (!p) return;
  const all = [...document.querySelectorAll('.pbody input, .pbody textarea, .pbody select')], idx = all.indexOf(field);
  const pop = h('div', { class: 'ro-hint', style: { left: Math.min(x, innerWidth - 330) + 'px', top: Math.min(y + 14, innerHeight - 70) + 'px' } },
    h('span', { html: icon('eye') + 'Lecture seule' }),
    h('button', { class: 'btn sm primary', html: icon('edit') + 'Modifier dans l’Éditeur', onclick: async () => {
      pop.remove(); await Versioning.toEditor(p);
      if (Versioning.space !== 'editeur' || idx < 0) return;
      setTimeout(() => { const el = [...document.querySelectorAll('.pbody input, .pbody textarea, .pbody select')][idx]; if (el) { el.scrollIntoView({ block: 'center' }); el.focus(); } }, 120);
    } }));
  document.body.append(pop);
  const off = (e) => { if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener('pointerdown', off, true); } };
  setTimeout(() => document.addEventListener('pointerdown', off, true), 0);
  setTimeout(() => pop.remove(), 6000);
};
document.addEventListener('pointerdown', (e) => {
  if (!Versioning.ro()) return;
  const el = document.elementsFromPoint(e.clientX, e.clientY).find((n) => n.matches && n.matches('input[readonly], textarea[readonly], select:disabled, input:disabled'));
  if (el && el.closest('.pbody, .proj-hero')) Versioning.hint(e.clientX, e.clientY, el);
}, true);

/* Repère les gestes de l'utilisateur pour distinguer ses modifications des enregistrements automatiques */
for (const ev of ['pointerdown', 'keydown', 'drop', 'input', 'paste', 'cut']) document.addEventListener(ev, (e) => {
  Versioning.lastAct = Date.now();
  if (ev === 'pointerdown') Versioning.clickInProject = !!(e.target.closest && e.target.closest('.pbody, .proj-hero'));
}, true);

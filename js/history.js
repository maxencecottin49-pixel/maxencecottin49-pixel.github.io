/* Plateau — le bouton retour : chaque action est retenue, ⌘Z revient en arrière, ⇧⌘Z la remet.
   On ne garde que ce qui a changé (un projet, une fiche, une case…), pas une copie de tout. Le travail automatique n'est pas compté. */
'use strict';

const History = (() => {
  const SKIP = new Set(['sync', 'notified', 'version', 'createdAt', 'kbVersion', 'tplVersion', 'casesV', 'macCal', 'calMine']), MAX = 80;
  let base = null, past = [], next = [], user = false;
  /* L'état découpé en morceaux : clé → texte. « k# » garde l'ordre d'une liste. */
  function shards() {
    const m = new Map();
    for (const k of Object.keys(DB)) {
      const v = DB[k]; if (SKIP.has(k) || v === undefined) continue;
      if (!Array.isArray(v) || !v.every((x) => x && x.id) || new Set(v.map((x) => x.id)).size < v.length) { m.set(k, JSON.stringify(v)); continue; }
      m.set(k + '#', JSON.stringify(v.map((x) => x.id)));
      for (const x of v) {
        if (k !== 'cases') { m.set(k + '/' + x.id, JSON.stringify(x)); continue; }
        const { inspirations, ...rest } = x; m.set('cases/' + x.id, JSON.stringify(rest)); m.set('cases/' + x.id + '#', JSON.stringify(inspirations.map((i) => i.id))); for (const i of inspirations) m.set('cases/' + x.id + '/' + i.id, JSON.stringify(i));
      }
    }
    return m;
  }
  const touch = () => { if (typeof Versioning === 'undefined' || Date.now() - Versioning.lastAct < 2500) user = true; };
  const mark = () => { user = true; };
  function commit() {
    if (!DB) return; const now = shards(); if (!base) { base = now; user = false; return; }
    const ch = []; for (const [k, v] of now) if (base.get(k) !== v) ch.push([k, base.get(k), v]); for (const [k, v] of base) if (!now.has(k)) ch.push([k, v, undefined]);
    base = now; const mine = user; user = false; if (!ch.length || !mine) return;
    // une même saisie, lettre après lettre : une seule action
    const l = past[past.length - 1], keys = new Set(ch.map((c) => c[0]));
    if (l && !next.length && Date.now() - l.at < 4000 && ch.every((c) => c[1] !== undefined && c[2] !== undefined && !c[0].endsWith('#')) && ch.length === l.ch.length && l.ch.every((c) => keys.has(c[0]) && c[1] !== undefined)) { for (const c of l.ch) c[2] = now.get(c[0]); l.at = Date.now(); }
    else { past.push({ ch, at: Date.now() }); if (past.length > MAX) past.shift(); }
    next = []; paint();
  }
  /* « Suppression de « X » », « Ajout de… », « Modification de… » */
  function name(e) {
    const own = e.ch.filter((c) => !c[0].endsWith('#')), gone = own.filter((c) => c[2] === undefined), add = own.filter((c) => c[1] === undefined), moved = gone.length && add.length && gone.some((g) => add.some((a) => a[0].split('/').pop() === g[0].split('/').pop()));
    const c = (moved ? add : gone.length ? gone : add.length ? add : own)[0]; if (!c) return 'ordre changé';
    let t = ''; try { const o = JSON.parse(c[1] || c[2]); t = o.title || o.name || o.album || o.text || o.subject || ''; } catch { /* sans nom */ }
    const w = moved ? 'déplacement' : gone.length ? 'suppression' : add.length ? 'ajout' : 'modification', n = moved ? add.length : gone.length || add.length; return w + (t ? ' de « ' + String(t).slice(0, 44) + ' »' : '') + (n > 1 && !/^cases\/[^/]+$/.test(c[0]) ? ` et ${n - 1} autre${n > 2 ? 's' : ''}` : '');
  }
  function apply(e, i) {
    const t = new Map(base), keys = new Set(), tops = new Set(); for (const c of e.ch) { keys.add(c[0]); tops.add(c[0].split(/[/#]/)[0]); if (c[i] === undefined) t.delete(c[0]); else t.set(c[0], c[i]); }
    const pick = (key, old) => (old && !keys.has(key) ? old : t.has(key) ? JSON.parse(t.get(key)) : old);
    for (const k of tops) {
      if (!t.has(k + '#')) { if (t.has(k)) DB[k] = JSON.parse(t.get(k)); else delete DB[k]; continue; }
      const old = new Map((Array.isArray(DB[k]) ? DB[k] : []).map((x) => [x.id, x])), list = [];
      for (const id of JSON.parse(t.get(k + '#'))) {
        const key = k + '/' + id, was = old.get(id), x = pick(key, was); if (!x) continue;
        if (k === 'cases') { const its = new Map(was ? was.inspirations.map((y) => [y.id, y]) : []); x.inspirations = JSON.parse(t.get(key + '#') || '[]').map((iid) => pick(key + '/' + iid, its.get(iid))).filter(Boolean); }
        list.push(x);
      }
      DB[k] = list;
    }
    base = shards(); user = false; if (typeof Versioning !== 'undefined') { Versioning.lastAct = 0; Versioning.snap = null; }
    setSaveState('Enregistrement…'); persist(); App.rerender();
  }
  function undo() { commit(); const e = past.pop(); if (!e) { toast('Rien à annuler'); return; } next.push(e); apply(e, 1); paint(); toast('Annulé', 'Retour sur : ' + name(e), '', { label: 'Rétablir', run: redo }); }
  function redo() { commit(); const e = next.pop(); if (!e) return; past.push(e); apply(e, 2); paint(); toast('Rétabli', name(e)); }
  function paint() { document.querySelectorAll('.undo-btn').forEach((b) => { b.disabled = !past.length; b.title = past.length ? 'Annuler : ' + name(past[past.length - 1]) + ' (⌘Z)' : 'Rien à annuler'; }); document.querySelectorAll('.redo-btn').forEach((b) => { b.hidden = !next.length; }); }
  const buttons = () => { setTimeout(paint, 0); return [h('button', { class: 'btn icon ghost undo-btn', 'aria-label': 'Annuler la dernière action', html: icon('undo'), onclick: undo }), h('button', { class: 'btn icon ghost redo-btn', hidden: true, title: 'Rétablir (⇧⌘Z)', 'aria-label': 'Rétablir', html: icon('redo'), onclick: redo })]; };
  // dans un champ, ⌘Z annule la frappe ; dans un éditeur ouvert, il garde le sien
  window.addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.key.toLowerCase() !== 'z' || e.defaultPrevented) return; const a = e.target;
    if ((a.closest && a.closest('input:not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable]')) || $('#overlay-root').children.length || document.querySelector('.ed')) return;
    e.preventDefault(); if (e.shiftKey) redo(); else undo();
  });
  return { touch, mark, commit, undo, redo, buttons, start: () => { base = shards(); } };
})();

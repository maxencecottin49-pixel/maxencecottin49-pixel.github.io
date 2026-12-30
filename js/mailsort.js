/* Plateau — Tri du courrier par expéditeur : importants d'un côté, casse-couilles de l'autre.
   Une règle vaut pour une adresse ou pour tout un site (@exemple.com). Rien n'est supprimé sans un clic. */
'use strict';

const MailSort = (() => {
  const PUBLIC = /^@(gmail|googlemail|outlook|hotmail|live|msn|yahoo|ymail|icloud|me|mac|orange|wanadoo|free|sfr|laposte|gmx|proton|protonmail|aol|bbox)\./i;
  const rules = () => (DB.settings.mailRules = DB.settings.mailRules || {}), dom = (a) => '@' + String(a).split('@').pop();
  const of = (a) => (a ? rules()[a] || rules()[dom(a)] || '' : ''), kind = (m) => of(Views.mail.addrOf(m.from));
  function set(key, v) { const R = rules(), a = key.startsWith('@'); if (a) for (const k in R) if (k !== key && k.endsWith(key)) delete R[k]; if (v) R[key] = v; else { delete R[key]; if (!a && R[dom(key)]) R[key] = 'non'; } save(); }
  const pest = (m) => kind(m) === 'bof', top = (m) => kind(m) === 'top' || (!pest(m) && (m.flagged || !!Views.mail.projectFor(Views.mail.addrOf(m.from))));
  const seen = (m) => m.read || Views.mail.box.read[m.id];
  const urgent = () => { const off = new Set(Views.mail.boxes(true).filter((b) => b.off).map((b) => b.id)); return (Views.mail.box.list || []).filter((m) => !off.has(m.acc) && !seen(m) && top(m)); };
  const match = (a, k) => (k.startsWith('@') ? a.endsWith(k) : a === k);

  /* Mettre à la corbeille de Mail, par petits paquets */
  async function trash(list) {
    const B = Views.mail.box, gone = new Set(); let t = null;
    try { for (let i = 0; i < list.length; i += 20) { if (list.length > 20) { if (t) t.remove(); t = toast('Je supprime…', `${i} sur ${list.length}`); } const r = await Bridge.call('mailTrash', { list: list.slice(i, i + 20).map((m) => ({ id: m.id, i: m.i, acc: m.acc })) }); for (const x of r.done) gone.add(x); } }
    finally { if (t && t.remove) t.remove(); B.list = (B.list || []).filter((m) => !gone.has(m.acc + '|' + m.id)); if (B.sel && gone.has(B.sel.acc + '|' + B.sel.id)) B.sel = null; }
    const miss = list.length - gone.size; toast(gone.size > 1 ? `${gone.size} mails supprimés` : gone.size ? 'Mail supprimé' : 'Rien n’a été supprimé', miss ? `${miss} n’${miss > 1 ? 'ont' : 'a'} pas pu l’être.` : 'Dans la corbeille de Mail, si tu changes d’avis.', gone.size ? '' : 'err'); App.rerender();
  }
  /* Tous les mails reçus d'un ou plusieurs expéditeurs, sauf ceux que tu as signalés */
  async function sweep(keys, who) {
    let L; const w = toast('Je compte les mails…', ''); try { L = await Bridge.call('mailFrom', { keys, not: keys.filter((k) => k.startsWith('@')).flatMap((k) => Object.keys(rules()).filter((r) => r !== k && r.endsWith(k) && rules()[r] !== 'bof')) }); } catch (e) { toast('Impossible', e.message, 'err'); return; } finally { if (w && w.remove) w.remove(); }
    const keep = L.filter((m) => m.flagged).length, D = L.filter((m) => !m.flagged); if (!D.length) { toast('Aucun mail à supprimer', keep ? 'Ceux qui restent sont signalés.' : ''); return; }
    if (await confirmBox(`Supprimer ${D.length} mail${D.length > 1 ? 's' : ''} ?`, `${who}. Ils vont dans la corbeille de Mail, tu peux les y retrouver.${keep ? ` ${keep} mail${keep > 1 ? 's' : ''} signalé${keep > 1 ? 's' : ''} ${keep > 1 ? 'sont gardés' : 'est gardé'}.` : ''}`)) await trash(D);
  }
  const say = (v, n) => toast(v === 'bof' ? 'Rangé dans Casse-couilles' : v === 'top' ? 'Expéditeur important' : 'Expéditeur normal', v === 'bof' ? n + ' ne s’affichera plus dans ta boîte.' : n);

  /* Les boutons d'un mail ouvert */
  function buttons(m) {
    const a = Views.mail.addrOf(m.from), k = of(a), d = dom(a), R = rules(), n = Views.mail.nameOf(m.from), put = (key, v) => { set(key, v); say(v, key.startsWith('@') ? 'Tout ' + key : n); App.rerender(); };
    const clear = () => { if (R[a] && R[a] !== 'non') put(a, ''); else if (R[d]) put(PUBLIC.test(d) ? a : d, ''); };
    return [h('button', { class: 'btn sm' + (k === 'top' ? ' on' : ''), 'aria-pressed': String(k === 'top'), html: icon('star') + 'Important', title: 'Garder cet expéditeur en avant', onclick: () => (k === 'top' ? clear() : put(a, 'top')) }),
      h('button', { class: 'btn sm' + (k === 'bof' ? ' on' : ''), 'aria-pressed': String(k === 'bof'), html: icon('bell') + 'Casse-couilles', title: 'Sortir cet expéditeur de ta boîte', onclick: (e) => { if (k === 'bof') return clear(); if (PUBLIC.test(d)) return put(a, 'bof'); popMenu(e.currentTarget, [{ label: 'Seulement ' + a, icon: 'user', run: () => put(a, 'bof') }, { label: 'Tout ce qui vient de ' + d, icon: 'users', run: () => put(d, 'bof') }]); } }),
      h('button', { class: 'btn sm', html: icon('trash') + 'Supprimer', onclick: (e) => { e.currentTarget.disabled = true; trash([m]).catch((x) => { toast('Impossible', x.message, 'err'); App.rerender(); }); } })];
  }
  /* La catégorie Casse-couilles : une ligne par expéditeur */
  function pests(L) {
    const G = new Map(); for (const m of L) { const a = Views.mail.addrOf(m.from), k = rules()[a] === 'bof' ? a : dom(a); if (!G.has(k)) G.set(k, []); G.get(k).push(m); }
    const S = [...G].sort((a, b) => b[1].length - a[1].length); if (!S.length) return [];
    return [h('button', { class: 'btn ms-all', html: icon('trash') + 'Tout supprimer', onclick: () => sweep(Object.keys(rules()).filter((k) => rules()[k] === 'bof'), 'Tous les expéditeurs de Casse-couilles') }), ...S.map(([k, l]) => { const n = k.startsWith('@') ? k.slice(1) : Views.mail.nameOf(l[0].from); return h('div', { class: 'ms-g' }, h('div', null, h('b', null, n), h('small', null, `${l.length} mail${l.length > 1 ? 's' : ''} récent${l.length > 1 ? 's' : ''}`)), h('button', { class: 'btn sm ghost', title: 'Remettre dans la boîte', onclick: () => { set(k, ''); say('', n); App.rerender(); } }, 'Remettre'), h('button', { class: 'btn icon sm', title: `Supprimer les mails de ${n}`, 'aria-label': `Supprimer les mails de ${n}`, html: icon('trash'), onclick: () => sweep([k], 'Expéditeur : ' + n) })); })];
  }
  /* Trier d'un coup : tous les expéditeurs récents, les plus bavards d'abord */
  function sheet() {
    const G = new Map(); for (const m of Views.mail.box.list || []) { const a = Views.mail.addrOf(m.from); if (!G.has(a)) G.set(a, { a, n: Views.mail.nameOf(m.from), c: 0 }); G.get(a).c++; } const L = [...G.values()].sort((x, y) => y.c - x.c || x.n.localeCompare(y.n));
    const row = (x) => { const s = h('div', { class: 'seg' }), draw = () => { const k = of(x.a) === 'non' ? '' : of(x.a); s.replaceChildren(...[['top', 'Important'], ['', 'Normal'], ['bof', 'Casse-couilles']].map(([v, l]) => h('button', { class: k === v ? 'on' : '', 'aria-pressed': String(k === v), onclick: () => { set(x.a, v); draw(); } }, l))); }; draw(); return h('div', { class: 'ms-r' }, h('div', null, h('b', null, x.n), h('small', null, `${x.a}, ${x.c} mail${x.c > 1 ? 's' : ''}`)), s); };
    modal({ title: 'Trier mes expéditeurs', size: 'lg', body: h('div', { class: 'ms-l' }, ...L.map(row)), onClose: () => App.rerender() });
  }
  return { of, set, pest, top, urgent, buttons, pests, sheet, seen };
})();

/* Plateau — génération des documents (dossier de production, feuille de service, convocations…) */
'use strict';

const Dossier = (() => {
  const HEX = { orange: '#ff5b24', violet: '#8584ff', green: '#22b356', yellow: '#ffc21a', blue: '#3f7cff', pink: '#ff5fa8', lime: '#d6ff3e', sand: '#efe6d2' };
  const ALL = ['couverture', 'presentation', 'moodboard', 'equipe', 'planning', 'lieux', 'reperages', 'autorisations', 'decoupage', 'plans', 'figurants', 'budget'];
  const LABELS = {
    couverture: ['Couverture', 'Titre, type, dates, contacts clés'], presentation: ['Présentation', 'Pitch, synopsis, note d’intention'], equipe: ['Équipe', 'Postes et contacts'],
    planning: ['Planning', 'Toutes les dates du projet'], lieux: ['Lieux', 'Adresses, accès, contraintes'], reperages: ['Repérages', 'Une fiche par lieu avec photos'], titre: ['Page de titre', 'Titre, auteur, pitch'], ecriture: ['Pitch, synopsis, note d’intention', 'Les textes du dossier d’écriture'], personnages: ['Personnages', 'Les fiches des personnages'], scenario: ['Scénario', 'Séquences et dialogues mis en page'], autorisations: ['Autorisations', 'Suivi des demandes'],
    decoupage: ['Découpage technique', 'Tous les plans'], plans: ['Plans au sol', 'Schémas et légendes'], materiel: ['Liste du matériel', 'Par catégorie, à cocher'], etiquettes: ['Étiquettes matériel', 'Une étiquette par pièce'],
    figurants: ['Figurants', 'Rôles, costumes, horaires'], budget: ['Budget', 'Prévu et réel'], convocation: ['Convocation figurants', 'Rendez-vous et consignes'],
    droitImage: ['Autorisations de droit à l’image', 'Un formulaire par figurant'], moodboard: ['Moodboard', 'Les planches, une par page'], storyboard: ['Storyboard', 'Les plans en vignettes'], feuilleService: ['Feuille de service', 'Une journée de tournage']
  };
  const e = esc;
  const seqHeadHTML = (q, rows) => { const x = (v) => esc(String(v ?? '')); const t = sum(rows, (s) => s.duration); return `<div class="seqh"><b><em>${x(q.num)}</em>${x(q.name || 'Séquence ' + q.num)}</b><span>${x([q.intExt, q.place, q.dayNight].filter(Boolean).join(' · '))}</span><span class="sp"></span><span>${rows.length} plan${rows.length > 1 ? 's' : ''}${t ? ' · ≈ ' + x(fmt.dur(t)) : ''}</span></div>`; };
  const table = (cols, rows, cls = '') => `<table${cls ? ` class="${cls}"` : ''}><thead><tr>${cols.map((c) => `<th>${e(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}" class="empty">—</td></tr>`}</tbody></table>`;
  const nl = (s) => e(s).replace(/\n/g, '<br>');

  const S = {
    couverture(p, o) {
      const evs = DB.events.filter((x) => x.projectId === p.id && x.type === 'Tournage');
      const img = p.cover && o.imgs && o.imgs[p.cover];
      const info = [['Type', p.type], ['Client / production', p.client], ['Réalisation', p.director], ['Production', p.producer], ['Format', p.format], ['Durée', p.duration], ['Tournage', evs.length ? evs.map((x) => fmt.dateLong(x.start)).join(', ') : shootLabel(p)], ['Livraison', p.deliveryDate ? fmt.dateLong(p.deliveryDate) : '']].filter((x) => x[1]);
      return `<section class="cover${img ? ' with-img' : ''}">${img ? `<div class="cover-img"><img src="${img}" alt=""></div>` : '<div class="band"></div>'}
      <div class="kicker"><i></i>${e(o.title)}</div><h1>${e(p.title)}</h1>${p.logline ? `<p class="lead">${e(p.logline)}</p>` : ''}
      <dl class="cover-dl">${info.map(([k, v]) => `<div><dt>${e(k)}</dt><dd>${e(v)}</dd></div>`).join('')}</dl>
      <div class="foot"><span>${e(p.producer || p.client || p.director || '')}</span><span>Mis à jour le ${e(fmt.dateLong(new Date()))}</span></div></section>`;
    },
    presentation(p) { return `<section><h2>Présentation</h2>${p.logline ? `<h3>Pitch</h3><p class="lead">${e(p.logline)}</p>` : ''}${p.synopsis ? `<h3>Synopsis</h3><p>${nl(p.synopsis)}</p>` : ''}${p.intention ? `<h3>Note d’intention</h3><p>${nl(p.intention)}</p>` : ''}</section>`; },
    equipe(p) { return `<section><h2>Équipe</h2>${table(['Nom', 'Poste', 'Mail', 'Téléphone'], p.team.map((t) => [e(t.name), e(t.role), e(t.email), e(t.phone)]))}</section>`; },
    planning(p) { const evs = DB.events.filter((x) => x.projectId === p.id).sort((a, b) => toDate(a.start) - toDate(b.start)); return `<section><h2>Planning</h2>${table(['Date', 'Horaire', 'Étape', 'Intitulé', 'Lieu'], evs.map((x) => [e(fmt.dateLong(x.start)), x.allDay ? 'Journée' : e(fmt.time(x.start) + (x.end ? ' – ' + fmt.time(x.end) : '')), e(x.type), `<b>${e(x.title)}</b>${x.notes ? `<br><small>${e(x.notes)}</small>` : ''}`, e(x.location)]))}</section>`; },
    lieux(p) { return `<section><h2>Lieux</h2>${table(['Lieu', 'Adresse', 'Contact', 'Accès / horaires', 'Contraintes'], p.locations.map((l) => [`<b>${e(l.name)}</b>`, e(l.address), e([l.contact, l.email, l.phone].filter(Boolean).join(' · ')), nl(l.access), nl(l.notes)]))}</section>`; },
    titre(p, o) {
      const W = typeof writingCover === 'function', cv = W ? writingCover(p) : p.cover;
      const img = cv && o.imgs && o.imgs[cv];
      const strip = (W ? writingImages(p) : []).filter((x) => x !== cv && o.imgs && o.imgs[x]).slice(0, 4);
      return `<section class="titlepage${img ? ' with-img' : ''}">${img ? `<div class="cover-img"><img src="${img}" alt=""></div>` : '<div class="band"></div>'}<div class="tp"><div class="kicker">${e([p.type, p.duration, p.format].filter(Boolean).join(' · '))}</div><h1>${e(p.title)}</h1>${p.logline ? `<p class="lead">${e(p.logline)}</p>` : ''}
      ${p.director ? `<p class="by">Écrit et réalisé par<br><b>${e(p.director)}</b></p>` : ''}</div>
      ${strip.length ? `<div class="tp-strip">${strip.map((x) => `<img src="${o.imgs[x]}" alt="">`).join('')}</div>` : ''}
      <div class="foot">${e([p.producer || p.client, fmt.dateLong(new Date())].filter(Boolean).join(' · '))}</div></section>`;
    },
    ecriture(p, o) {
      const prose = (s) => String(s || '').trim().split(/\n{2,}/).map((x) => `<p>${nl(x.trim())}</p>`).join('');
      const head = (id, n, label) => { const src = typeof writingPartImg === 'function' ? writingPartImg(p, id) : ''; const u = src && o.imgs && o.imgs[src]; return `${u ? `<div class="w-img"><img src="${u}" alt=""></div>` : ''}<h2>${e(label)}</h2>`; };
      const parts = [];
      if (p.logline) parts.push(`<section class="writing ed">${head('pitch', 'I', 'Pitch')}<p class="pitch">${nl(p.logline)}</p></section>`);
      if (p.synopsis) parts.push(`<section class="writing ed">${head('synopsis', 'II', 'Synopsis')}<div class="prose">${prose(p.synopsis)}</div></section>`);
      if (p.intention) parts.push(`<section class="writing ed">${head('intention', 'III', 'Note d’intention')}<div class="prose">${md(p.intention)}</div>${p.director ? `<p class="sig">${e(p.director)}</p>` : ''}</section>`);
      return parts.join('') || '<section><h2>Dossier d’écriture</h2><p>Aucun texte pour l’instant.</p></section>';
    },
    personnages(p, o) {
      const C = (p.characters || []).filter((c) => String(c.name || '').trim());
      const head = (() => { const src = typeof writingPartImg === 'function' ? writingPartImg(p, 'personnages') : ''; const u = src && o.imgs && o.imgs[src]; return u ? `<div class="w-img"><img src="${u}" alt=""></div>` : ''; })();
      const row = (k, v) => v && String(v).trim() ? `<p><small>${e(k)}</small>${nl(String(v).trim())}</p>` : '';
      return `<section class="writing ed">${head}<h2>Personnages</h2><div class="chars">${C.map((c) => { const u = c.photo && o.imgs && o.imgs[c.photo];
        return `<div class="char${u ? '' : ' noph'}">${u ? `<img src="${u}" alt="">` : ''}<div><h3>${e(c.name)}</h3><div class="char-m">${e([c.role, c.age ? c.age + ' ans' : '', c.actor ? 'joué par ' + c.actor : ''].filter(Boolean).join(' · '))}</div>
        ${row('Qui est-ce', c.desc)}${row('Ce qu’il veut', c.want)}${row('Ce qui change', c.arc)}${row('Allure', c.look)}</div></div>`; }).join('')}</div></section>`;
    },
    scenario(p) {
      const S = (p.script || []).filter((b) => String(b.x || '').trim());
      if (!S.length) return '';
      let n = 0;
      return `<section class="script"><h2 class="scr-h">${e(p.title)}</h2>${S.map((b) => {
        if (b.t === 'scene') { n++; return `<p class="s-scene"><span>${n}.</span> ${e(b.x.toUpperCase())}</p>`; }
        if (b.t === 'character') return `<p class="s-character">${e(b.x.toUpperCase())}</p>`;
        if (b.t === 'paren') return `<p class="s-paren">${e(/^\(/.test(b.x) ? b.x : '(' + b.x + ')')}</p>`;
        if (b.t === 'transition') return `<p class="s-transition">${e(b.x.toUpperCase())}</p>`;
        return `<p class="s-${b.t === 'dialogue' ? 'dialogue' : 'action'}">${e(b.x)}</p>`;
      }).join('')}</section>`;
    },
    reperages(p, o) {
      const locs = o.locIds ? p.locations.filter((l) => o.locIds.includes(l.id)) : p.locations.filter((l) => l.status !== 'Écarté');
      if (!locs.length) return '<section><h2>Repérages</h2><p>Aucun lieu.</p></section>';
      return locs.map((l) => {
        const all = l.photos || [];
        const cover = all.find((x) => x.id === l.cover);
        const photos = (cover ? [cover, ...all.filter((x) => x !== cover)] : all).slice(0, 8).filter((ph) => o.imgs && o.imgs[ph.path]);
        const rows = [['Adresse', l.address], ['Transports', l.transit], ['Rendez-vous', l.meet], ['Repéré le', l.scoutDate ? fmt.dateLong(l.scoutDate) : ''], ['Séquences', (typeof locSequences === 'function' && locSequences(p, l).map(seqLabel).join('\n')) || l.scenes], ['Contact', [l.contact, l.phone, l.email].filter(Boolean).join(' · ')],
          ['Sur place', l.access], ['Lumière', l.light], ['Électricité, son, contraintes', l.notes], ['Régie', l.parking], ['Notes', l.info],
          ['Documents', (l.files || []).map((x) => x.name).join('\n')], ['Liens', (l.links || []).map((k) => (k.title ? k.title + ' — ' : '') + k.url).join('\n')]].filter((x) => x[1]);
        return `<section class="loc"><h2>${e(l.name || 'Lieu sans nom')}</h2><p class="meta">Repérage · <b>${e(l.status || '')}</b>${all.length ? ` · ${all.length} photo${all.length > 1 ? 's' : ''}` : ''}${all.length > photos.length && photos.length ? ` (${photos.length} présentées)` : ''}</p>
        ${photos.length ? `<div class="phgrid${photos.length === 1 ? ' one' : ''}">${photos.map((ph) => `<figure><img src="${o.imgs[ph.path]}" alt="">${ph.caption ? `<figcaption>${e(ph.caption)}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}
        <dl class="locdl">${rows.map(([k, v]) => `<dt>${e(k)}</dt><dd>${nl(v)}</dd>`).join('')}</dl>
        ${o.maps && o.maps[l.id] ? `<figure class="locmap"><img src="${o.maps[l.id]}" alt="Carte"><figcaption>${e(l.address || '')}</figcaption></figure>` : ''}</section>`;
      }).join('');
    },
    autorisations(p) { return `<section><h2>Autorisations</h2>${table(['Type', 'Organisme', 'Lieu', 'Demandée', 'Échéance', 'Statut', 'Réf.'], p.permits.map((a) => [e(a.type), e(a.authority), e(a.location), e(a.requested ? fmt.date(a.requested) : ''), e(a.due ? fmt.date(a.due) : ''), `<b class="st st-${slugify(a.status)}">${e(a.status)}</b>`, e(a.ref)]))}</section>`; },
    decoupage(p, o) {
      ensureSequences(p);
      const tot = sum(p.shots, (s) => s.duration);
      const im = (s) => s.photo && o.imgs && o.imgs[s.photo];
      const withImg = p.shots.some(im), withDia = p.shots.some((s) => s.dialogue);
      const seqs = p.sequences.map((q) => [q, p.shots.filter((s) => s.scene === q.num)]).filter(([, r]) => r.length);
      return `<section><h2>Découpage technique</h2><p class="meta">${p.sequences.length} séquences · ${p.shots.length} plans · durée utile estimée ${e(fmt.dur(tot))}</p>${seqs.map(([q, rows]) => `${seqHeadHTML(q, rows)}${table([...(withImg ? ['Image'] : []), 'Plan', 'Action', ...(withDia ? ['Dialogue'] : []), 'Valeur', 'Angle', 'Mouvement', 'Focale', 'Durée', 'Son', 'Plan au sol'], rows.map((s) => {
        const fp = shotFloorplan(p, s);
        return [...(withImg ? [im(s) ? `<img class="th" src="${im(s)}" alt=""${thStyle(o, s)}>` : '<span class="th none"></span>'] : []), `<b>${e(s.scene)}.${e(s.number)}</b>`, nl(s.description) + ((s.cast || []).length ? `<br><small>Perso. : ${e(s.cast.join(', '))}</small>` : '') + (s.props ? `<br><small>Acc. : ${nl(s.props)}</small>` : '') + (s.notes ? `<br><small>${nl(s.notes)}</small>` : ''), ...(withDia ? [s.dialogue ? `<i class="dia">${nl(s.dialogue)}</i>` : ''] : []), e(s.value), e(s.angle), e(s.movement), e(s.lens ? s.lens + ' mm' : ''), e(s.duration ? s.duration + ' s' : ''), e(s.sound), e(fp ? fp.name : '')];
      }), withImg ? 'dec with-img' : 'dec')}`).join('')}</section>`;
    },
    storyboard(p, o) {
      ensureSequences(p);
      if (!p.shots.length) return '<section><h2>Storyboard</h2><p>Aucun plan.</p></section>';
      const seqs = p.sequences.map((q) => [q, p.shots.filter((s) => s.scene === q.num)]).filter(([, r]) => r.length);
      return `<section class="sb"><h2>Storyboard</h2><p class="meta">${p.sequences.length} séquences · ${p.shots.length} plans · ${e(p.title)}</p>${seqs.map(([q, rows]) => `${seqHeadHTML(q, rows)}<div class="sbgrid">${rows.map((s) => {
        const img = s.photo && o.imgs && o.imgs[s.photo];
        return `<figure class="sbc"><div class="fr"${img ? frStyle(o, s) : ''}>${img ? `<img src="${img}" alt="">` : `<span>${e(s.scene)}.${e(s.number)}</span>`}</div><figcaption><div class="sbh"><b>${e(s.scene)}.${e(s.number)}</b><span>${e([s.value, s.angle !== 'Normal' ? s.angle : '', s.movement !== 'Fixe' ? s.movement : '', s.lens ? s.lens + ' mm' : ''].filter(Boolean).join(' · '))}</span></div>${s.description ? `<p>${nl(s.description)}</p>` : ''}${s.dialogue ? `<p class="dia">« ${nl(s.dialogue)} »</p>` : ''}${s.sound ? `<p class="snd">Son : ${e(s.sound)}</p>` : ''}</figcaption></figure>`;
      }).join('')}</div>`).join('')}</section>`;
    },
    moodboard(p, o) {
      const bs = o.boards || [];
      if (!bs.length) return '<section><h2>Moodboard</h2><p>Aucune planche : ajoute des photos dans Moodboard › Planche.</p></section>';
      return bs.map((b) => `<section class="moodp"><h2>${e(b.name)}</h2><p class="meta">Moodboard · ${b.count} image${b.count > 1 ? 's' : ''}</p><img class="mood-img${b.portrait ? ' portrait' : ''}" src="${b.url}" alt=""></section>`).join('');
    },
    plans(p, o) {
      const plans = o.planIds ? p.floorplans.filter((f) => o.planIds.includes(f.id)) : p.floorplans;
      return plans.map((f) => {
        const shots = p.shots.filter((s) => shotFloorplan(p, s) === f);
        const cams = f.items.filter((i) => i.type === 'camera');
        const lights = f.items.filter((i) => ['fresnel', 'panel', 'softbox', 'tube'].includes(i.type));
        return `<section class="plan"><h2>Plan au sol — ${e(f.name)}</h2><p class="meta">${f.scene ? 'Séquence ' + e(f.scene) + ' · ' : ''}${e(f.width)} × ${e(f.height)} m · quadrillage 50 cm</p>
        <div class="planbox">${FloorPlan.standalone(f, FloorPlan.PRINT, 0.6)}</div>
        <div class="cols2"><div><h3>Caméras</h3>${cams.length ? `<ul>${cams.map((c) => `<li><b>${e(c.label || 'Caméra')}</b> — ${e(c.focal)} mm, champ ≈ ${Math.round(FloorPlan.hfov(c))}°</li>`).join('')}</ul>` : '<p>—</p>'}
        <h3>Lumières</h3>${lights.length ? `<ul>${lights.map((l) => `<li><b>${e(l.label || FloorPlan.TYPES[l.type].label)}</b> — ${e(FloorPlan.TYPES[l.type].label)}${l.beam ? ', ouverture ' + e(l.beam) + '°' : ''}</li>`).join('')}</ul>` : '<p>—</p>'}</div>
        <div><h3>Légende</h3><ul>${FloorPlan.legend(f).map((l) => `<li>${e(l.label)} × ${l.count}${(() => { const ls = l.items.map((i) => i.label).filter((x) => x && x !== l.label); return ls.length ? ' : ' + e(ls.join(', ')) : ''; })()}</li>`).join('')}</ul>
        ${shots.length ? `<h3>Plans concernés</h3><p>${shots.map((s) => `${e(s.scene)}.${e(s.number)} ${e(s.value)}`).join(' · ')}</p>` : ''}${f.notes ? `<h3>Notes</h3><p>${nl(f.notes)}</p>` : ''}</div></div></section>`;
      }).join('') || '<section><h2>Plans au sol</h2><p>Aucun plan.</p></section>';
    },
    materiel(p) {
      const order = typeof KIT_CATS !== 'undefined' ? KIT_CATS.map((c) => c[0]) : [];
      const cats = [...new Set(p.equipment.map((x) => x.category))].sort((a, b) => ((order.indexOf(a) + 1) || 99) - ((order.indexOf(b) + 1) || 99));
      const pieces = sum(p.equipment, (x) => Number(x.qty) || 0);
      return `<section><h2>Liste du matériel</h2><p class="meta">${p.equipment.length} références · ${pieces} pièces · location ${e(fmt.money(sum(p.equipment, (x) => x.cost)))}</p>${cats.map((c) => `<h3>${e(c)}</h3>${table(['', 'Code', 'Qté', 'Matériel', 'Provenance', 'Fournisseur', 'Notes'], p.equipment.filter((x) => x.category === c).sort((a, b) => String(a.code || '').localeCompare(String(b.code || ''))).map((x) => [`<span class="box">${x.checked ? '✓' : ''}</span>`, `<b class="code">${e(x.code || '')}</b>`, e(x.qty), `<b>${e(x.model ? (x.brand ? x.brand + ' ' : '') + x.model : x.name)}</b>${x.spec ? `<br><small>${e(x.spec)}</small>` : ''}${x.serial ? `<br><small>S/N ${e(x.serial)}</small>` : ''}`, e(x.source), e(x.supplier), e(x.notes)]))}`).join('')}</section>`;
    },
    /* Planche d’étiquettes A4 à découper (3 × 7) : une par pièce */
    etiquettes(p) {
      const owner = DB.settings.senderName || p.producer || p.director || '';
      const labels = [];
      for (const x of p.equipment) { const n = Math.max(1, Number(x.qty) || 1); for (let i = 1; i <= n; i++) labels.push({ x, i, n }); }
      const one = ({ x, i, n }) => `<div class="lbl"><div class="lbl-top"><b>${e(x.code || '—')}</b>${n > 1 ? `<span>${i}/${n}</span>` : ''}</div><div class="lbl-name">${e(x.model ? x.model : x.name)}</div><div class="lbl-brand">${e(x.brand || x.category || '')}${x.serial ? ' · S/N ' + e(x.serial) : ''}</div><div class="lbl-foot"><span>${e(p.title)}</span><span>${e(owner)}</span></div></div>`;
      const pages = []; for (let k = 0; k < labels.length; k += 21) pages.push(labels.slice(k, k + 21));
      return pages.map((pg) => `<section class="lbls">${pg.map(one).join('')}</section>`).join('') || '<section><h2>Étiquettes</h2><p>Aucun matériel.</p></section>';
    },
    figurants(p) { return `<section><h2>Figurants</h2>${table(['Nom', 'Rôle', 'Séq.', 'Costume', 'Convocation', 'Contact', 'Droit image'], p.extras.map((x) => [`<b>${e(x.name)}</b>`, e(x.role), e(x.scenes), e(x.costume), e(x.callTime), e([x.email, x.phone].filter(Boolean).join(' · ')), x.imageRights ? 'Signé' : '<b>À signer</b>']))}</section>`; },
    budget(p) {
      const pl = sum(p.budget, (x) => x.planned), ac = sum(p.budget, (x) => x.actual);
      return `<section><h2>Budget</h2>${table(['Poste', 'Prévu', 'Réel', 'Notes'], [...p.budget.map((b) => [e(b.item), e(b.planned !== '' ? fmt.money(b.planned) : ''), e(b.actual !== '' ? fmt.money(b.actual) : ''), e(b.notes)]), ['<b>Total</b>', `<b>${e(fmt.money(pl))}</b>`, `<b>${e(fmt.money(ac))}</b>`, p.budgetTotal ? 'Enveloppe ' + e(fmt.money(p.budgetTotal)) : '']])}</section>`;
    },
    convocation(p) {
      const c = p.convocation;
      return `<section class="convoc"><h2>Convocation — ${e(p.title)}</h2>
      <div class="bigbox"><div><small>Date</small><b>${e(c.date ? fmt.dateLong(c.date) : c.dateTBD ? 'à définir' : 'à préciser')}</b></div><div><small>Rendez-vous</small><b>${e(c.time || 'à préciser')}</b></div><div class="wide"><small>Lieu</small><b>${e(c.place || 'à préciser')}</b></div></div>
      <dl>${[['Tenue demandée', c.outfit], ['À apporter', c.bring], ['Contact sur place', c.contact], ['Infos pratiques', c.info]].filter((x) => x[1]).map(([k, v]) => `<dt>${e(k)}</dt><dd>${nl(v)}</dd>`).join('')}</dl>
      <h3>Liste des figurants</h3>${table(['Nom', 'Rôle', 'Heure', 'Costume', 'Séquences'], p.extras.map((x) => [`<b>${e(x.name)}</b>`, e(x.role), e(x.callTime || c.time), e(x.costume), e(x.scenes)]))}
      <p class="small">Merci d’arriver à l’heure indiquée et de prévenir le contact sur place en cas d’empêchement.</p></section>`;
    },
    droitImage(p) {
      const people = p.extras.length ? p.extras : [{ name: '' }];
      return people.map((x) => `<section class="form"><h2>Autorisation de droit à l’image</h2><p class="meta">Modèle à adapter à ta production — à faire relire en cas de diffusion commerciale.</p>
        <p>Je soussigné·e <span class="line">${e(x.name || '')}</span>, né·e le <span class="line short"></span>, demeurant <span class="line"></span>,</p>
        <p>autorise ${e(p.producer || p.director || 'la production')} à me filmer, enregistrer ma voix et à reproduire et diffuser ces images et sons dans le cadre de l’œuvre audiovisuelle « <b>${e(p.title)}</b> » (${e(p.type)}), ainsi que pour sa promotion (bande-annonce, extraits, photos de tournage).</p>
        <p>Supports : festivals, plateformes en ligne, réseaux sociaux, télévision, projections publiques et privées. Territoire : monde. Durée : <span class="line short"></span> ans.</p>
        <p>Cette autorisation est consentie à titre <span class="line short">gracieux</span>. Les images ne seront pas utilisées dans un contexte portant atteinte à ma dignité ou à ma réputation.</p>
        <p>Rôle : <span class="line">${e(x.role || '')}</span></p>
        <div class="sign"><div>Fait à <span class="line short"></span><br>le <span class="line short"></span></div><div>Signature précédée de la mention « lu et approuvé »<div class="sigbox"></div></div></div>
        <p class="small">Pour une personne mineure : signature des deux représentants légaux, avec leurs noms et coordonnées.</p></section>`).join('');
    },
    videos(p, o) {
      const V = p.videos || [], l = o.list ? V.filter((v) => o.list.includes(v.id)) : V, k = o.grp || 'theme', t = Capsules.time(l);
      const line = (v) => `<tr><td class="n">${V.indexOf(v) + 1}</td><td><b>${e(v.title)}</b><br><small>${e([k === 'theme' ? '' : v.theme, v.tone, v.dur ? v.dur + ' s' : ''].filter(Boolean).join(', '))}</small></td><td>${nl(v.desc)}${(v.todo || []).map((x) => `<br>☐ ${e(x.x)}`).join('')}</td><td>${nl(v.say)}</td><td class="ck"><i${v.st > 1 ? ' class="on"' : ''}></i></td></tr>`;
      return `<section class="vlist"><style>.vlist table{table-layout:fixed;width:100%}.vlist td{vertical-align:top}.vlist tr{break-inside:avoid}.vlist h3{break-after:avoid;margin:6mm 0 2mm}.vlist .n{font-weight:800}.vlist .ck i{display:block;width:5mm;height:5mm;border:.4mm solid currentColor;border-radius:1mm;margin:0 auto}.vlist .ck i.on{background:currentColor}</style><h2>Les vidéos</h2><p class="lead">${l.length} vidéo${l.length > 1 ? 's' : ''}${t ? ', ' + t : ''}</p>${Capsules.groups(l, k).map(([g, x]) => `${g ? `<h3>${e(g)}</h3>` : ''}<table><colgroup><col style="width:9mm"><col style="width:36mm"><col style="width:46mm"><col><col style="width:15mm"></colgroup><thead><tr><th>N°</th><th>Vidéo</th><th>À filmer</th><th>Dialogue</th><th>Filmée</th></tr></thead><tbody>${x.map(line).join('')}</tbody></table>`).join('')}</section>`;
    },
    feuilleService(p, o) {
      const c = o.sheet || (p.callsheets || []).find((x) => o.date && x.date === o.date) || callsheetNew(p, o.date);
      return callsheetHTML(p, c);
    }
  };

  /* Sections sans contenu : retirées des dossiers à plusieurs parties */
  const EMPTY = {
    presentation: (p) => !p.logline && !p.synopsis && !p.intention, equipe: (p) => !p.team.length, planning: (p) => !DB.events.some((x) => x.projectId === p.id),
    lieux: (p) => !p.locations.length, reperages: (p) => !p.locations.length, autorisations: (p) => !p.permits.length, decoupage: (p) => !p.shots.length, storyboard: (p) => !p.shots.length,
    videos: (p) => !(p.videos || []).length, plans: (p) => !p.floorplans.length, figurants: (p) => !p.extras.length, budget: (p) => !p.budget.length, moodboard: (p, o) => !(o.boards || []).length,
    scenario: (p) => !(p.script || []).some((b) => String(b.x || '').trim()), ecriture: (p) => !p.logline && !p.synopsis && !p.intention, personnages: (p) => !(p.characters || []).some((c) => String(c.name || '').trim())
  };

  /* Fond du PDF : couleur choisie par projet ; sur fond sombre le texte passe en clair */
  const BG_SWATCHES = [['#ffffff', 'Blanc'], ['#f7f3ea', 'Ivoire'], ['#efeee9', 'Gris perle'], ['#efe6d2', 'Sable'], ['tint', 'Teinte du projet'], ['#1c1c1f', 'Nuit'], ['#0b0b0b', 'Noir']];
  const hexLum = (hx) => { const m = /^#?([0-9a-f]{6})$/i.exec(hx || ''); if (!m) return 1; const n = parseInt(m[1], 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const mixHex = (a, b, t) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const ch = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t); return '#' + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join(''); };
  function docBg(p) { const v = p.docBg || '#ffffff'; return v === 'tint' ? mixHex('#ffffff', HEX[p.color] || HEX.orange, 0.13) : v; }
  function bgCSS(p) {
    const bg = docBg(p); if (/^#?f{6}$/i.test(bg)) return '';
    const dark = hexLum(bg) < 0.25;
    let css = `html, body { background: ${bg} !important; }\n@media screen { body { background: ${bg} !important; } }\n`;
    if (dark) css += `body, h1, h2, h3, td, b, strong, .lead, .mast span:first-child, .kicker, dd { color: #f1f1ec !important; }
.meta, .small, .mast, dt, th, .dim, small { color: #a3a39e !important; }
th, td { border-color: rgba(255,255,255,.14) !important; } thead th { background: rgba(255,255,255,.06) !important; }
tbody tr:nth-child(even) td { background: rgba(255,255,255,.04) !important; }
.th.none, .cover-img, .sbc .fr { background: rgba(255,255,255,.07) !important; border-color: rgba(255,255,255,.14) !important; }
.lbl { border-color: rgba(255,255,255,.3) !important; } .lbl-top { border-color: #f1f1ec !important; } .lbl-brand, .lbl-foot, .lbl-top span { color: #b9b9b4 !important; }
.bigbox > div, .band { color: #111 !important; } .bigbox > div * { color: #111 !important; }\n`;
    return css;
  }

  function build(p, sections, title, opts = {}) {
    const acc = HEX[p.color] || HEX.orange;
    const o = Object.assign({ title }, opts);
    const list = sections.length > 1 ? sections.filter((s) => !(EMPTY[s] && EMPTY[s](p, o))) : sections;
    let content = list.map((s) => (S[s] ? S[s](p, o) : '')).join('\n');
    // Bandeau discret en haut de chaque partie : projet · document
    content = content.replace(/<section(?: class="([^"]*)")?>/g, (m, cls = '') => (/cover|titlepage|lbls/.test(cls) ? m : `${m}<div class="mast"><span><i></i>${e(p.title)}</span><span>${e(title)}</span></div>`));
    return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${e(title)} — ${e(p.title)}</title><style>
@page { size: A4; margin: 14mm 13mm 16mm; }
${typeof CALLSHEET_CSS === 'string' ? CALLSHEET_CSS : ''}
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font: 9.4pt/1.5 -apple-system, "SF Pro Text", "Helvetica Neue", Helvetica, Arial, sans-serif; color: #17171a; margin: 0; background: #fff; }
h1, h2, h3 { font-family: -apple-system, "SF Pro Display", "Helvetica Neue", Helvetica, sans-serif; color: #111; }
h1 { font-size: 50pt; font-weight: 800; letter-spacing: -.045em; line-height: .95; margin: 0 0 5mm; }
h2 { font-size: 22pt; font-weight: 800; letter-spacing: -.03em; line-height: 1.05; margin: 0; }
h2::after { content: ''; display: block; width: 12mm; height: 1.4mm; border-radius: 1mm; background: ${acc}; margin: 3mm 0 5mm; }
h3 { font-size: 10.5pt; font-weight: 700; margin: 6mm 0 2.4mm; letter-spacing: -.01em; break-after: avoid; page-break-after: avoid; }
section { break-before: page; page-break-before: always; }
section:first-child { break-before: auto; page-break-before: auto; }
p { margin: 0 0 2.5mm; } .lead { font-size: 12.5pt; line-height: 1.45; } .meta { color: #7a7a80; margin: -1.5mm 0 6mm; font-size: 8.8pt; } .small { color: #77777d; font-size: 8.4pt; margin-top: 6mm; }
.mast { display: flex; justify-content: space-between; align-items: center; font: 600 7.6pt/1 -apple-system, "Helvetica Neue", sans-serif; color: #8d8d93; border-bottom: .5pt solid #e3e3e0; padding-bottom: 2.4mm; margin-bottom: 8mm; }
.mast span:first-child { color: #17171a; display: flex; align-items: center; gap: 1.8mm; } .mast i { width: 2.2mm; height: 2.2mm; border-radius: 50%; background: ${acc}; display: inline-block; }
table { width: 100%; border-collapse: separate; border-spacing: 0; margin: 0 0 4mm; font-size: 8.5pt; }
th { text-align: left; font-weight: 700; font-size: 7.6pt; color: #6b6b71; border-bottom: 1.1pt solid #17171a; padding: 2mm 2mm 1.6mm; white-space: nowrap; }
td { border-bottom: .5pt solid #e5e5e2; padding: 2mm; vertical-align: top; }
tbody tr:nth-child(even) td { background: #f8f8f6; }
tr { break-inside: avoid; page-break-inside: avoid; }
td small { color: #6f6f75; } td.empty { color: #aaa; text-align: center; }
.th { width: 24mm; height: 13.5mm; object-fit: cover; border-radius: 1.2mm; display: block; } .th.none { background: #f0f0ed; }
table.dec { font-size: 8pt; } table.dec td { padding: 1.6mm 1.6mm; }
.box { display: inline-block; width: 4mm; height: 4mm; border: 1pt solid #111; border-radius: 1mm; text-align: center; line-height: 4mm; font-size: 8pt; }
.band { height: 22mm; border-radius: 5mm; background: ${acc}; margin-bottom: 16mm; }
.kicker { font-weight: 700; color: #56565c; font-size: 10.5pt; display: flex; align-items: center; gap: 2.4mm; margin-bottom: 4mm; } .kicker i { width: 3mm; height: 3mm; border-radius: 50%; background: ${acc}; display: inline-block; }
.cover { min-height: 262mm; display: flex; flex-direction: column; }
.cover-img { height: 132mm; border-radius: 5mm; overflow: hidden; margin-bottom: 10mm; background: #eee; } .cover-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
.cover h1 { font-size: 60pt; } .cover.with-img h1 { font-size: 46pt; }
.cover .lead { font-size: 13.5pt; color: #3b3b40; max-width: 150mm; }
.cover-dl { display: grid; grid-template-columns: 1fr 1fr; gap: 4.5mm 10mm; margin: 10mm 0 0; padding-top: 6mm; border-top: .5pt solid #ddd; }
.cover-dl dt { color: #85858b; font-size: 8pt; font-weight: 600; } .cover-dl dd { margin: .6mm 0 0; font-weight: 650; font-size: 10.5pt; }
.cover .foot, .titlepage .foot { margin-top: auto; display: flex; justify-content: space-between; color: #8a8a90; font-size: 8.3pt; padding-top: 6mm; }
dl { display: grid; grid-template-columns: 42mm 1fr; gap: 2.2mm 6mm; margin: 5mm 0; } dt { color: #6f6f75; } dd { margin: 0; font-weight: 600; }
.planbox { border: .5pt solid #ddd; border-radius: 3mm; padding: 2mm; margin-bottom: 5mm; } .planbox svg { width: 100%; height: auto; max-height: 150mm; display: block; }
.cols2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8mm; } ul { margin: 0 0 2mm; padding-left: 4.5mm; } li { margin: .6mm 0; }
.bigbox { display: grid; grid-template-columns: 1fr 1fr 2fr; gap: 3mm; margin: 0 0 6mm; }
.bigbox > div { background: ${acc}; border-radius: 4mm; padding: 3.4mm 4.4mm; color: #111; }
.bigbox small { display: block; font-size: 7.8pt; font-weight: 600; opacity: .7; } .bigbox b { font-size: 13.5pt; letter-spacing: -.02em; }
.callsheet .bigbox { grid-template-columns: 2fr 1fr 1fr; }
.line { display: inline-block; min-width: 70mm; border-bottom: .7pt solid #111; min-height: 4.5mm; padding: 0 1mm; } .line.short { min-width: 30mm; }
.form p { font-size: 10.5pt; line-height: 1.85; }
.sign { display: grid; grid-template-columns: 1fr 1.3fr; gap: 10mm; margin-top: 8mm; font-size: 10pt; }
.sigbox { height: 28mm; border: .7pt solid #111; border-radius: 2mm; margin-top: 2mm; }
.notes { height: 40mm; border: .6pt solid #d5d5d2; border-radius: 2.4mm; }
.titlepage { min-height: 262mm; display: flex; flex-direction: column; } .titlepage .band { margin-bottom: 0; }
.titlepage .tp { margin: auto 0; text-align: center; padding: 0 12mm; } .titlepage .kicker { justify-content: center; } .titlepage h1 { font-size: 54pt; margin: 4mm 0 8mm; }
.titlepage.with-img .tp { margin: 6mm 0 auto; } .titlepage.with-img h1 { font-size: 44pt; } .titlepage.with-img .cover-img { height: 118mm; }
.titlepage .lead { font-size: 13pt; max-width: 135mm; margin: 0 auto 12mm; color: #3b3b40; } .titlepage .by { font-size: 10.5pt; color: #55555a; } .titlepage .by b { color: #111; font-size: 13pt; }
.titlepage .foot { justify-content: center; }
.writing .pitch { font-size: 15pt; line-height: 1.42; font-weight: 600; max-width: 160mm; margin-bottom: 4mm; letter-spacing: -.01em; } .writing h2.next { margin-top: 12mm; }
.writing .prose { font: 11pt/1.68 "Iowan Old Style", "Palatino", Georgia, serif; text-align: justify; hyphens: auto; max-width: 165mm; }
.writing .prose p { margin: 0 0 3.2mm; } .writing .prose h1, .writing .prose h2, .writing .prose h3 { font: 800 11.5pt/1.3 -apple-system, "Helvetica Neue", sans-serif; letter-spacing: 0; margin: 6mm 0 2mm; } .writing .prose h2::after { display: none; }
.writing .sig { text-align: right; font-weight: 700; margin-top: 8mm; }
.tp-strip { display: flex; gap: 2mm; height: 30mm; margin: 0 0 6mm; } .tp-strip img { flex: 1 1 0; min-width: 0; height: 100%; object-fit: cover; border-radius: 1.4mm; } .tp-strip img:first-child { flex-grow: 1.6; }
.writing.ed .w-img { height: 78mm; margin: 0 0 8mm; border-radius: 2mm; overflow: hidden; } .writing.ed .w-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
.chars { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; } .char { display: grid; grid-template-columns: 30mm 1fr; gap: 4mm; break-inside: avoid; page-break-inside: avoid; } .char.noph { grid-template-columns: 1fr; }
.char > img { width: 30mm; height: 40mm; object-fit: cover; border-radius: 1.6mm; } .char h3 { font-size: 14pt; font-weight: 800; letter-spacing: -.02em; margin: 0 0 1mm; } .char-m { font-size: 8.5pt; color: #77777d; margin-bottom: 2mm; }
.char p { font-size: 9.6pt; line-height: 1.5; margin: 0 0 1.6mm; } .char p small { display: block; font-size: 7.4pt; font-weight: 700; color: #77777d; }
.script { font: 12pt/1.2 "Courier Prime", "Courier New", Courier, monospace; padding: 0 6mm 0 14mm; }
.script .mast { margin-left: -14mm; margin-right: -6mm; }
.script p { margin: 0 0 12pt; } .script .scr-h { font: 700 12pt/1.2 "Courier New", Courier, monospace; text-align: center; text-transform: uppercase; text-decoration: underline; letter-spacing: 0; margin: 0 0 24pt; } .script .scr-h::after { display: none; }
.s-scene { font-weight: 700; margin-top: 24pt !important; break-after: avoid; page-break-after: avoid; } .s-scene span { display: inline-block; min-width: 10mm; margin-left: -10mm; }
.s-character { margin: 0 0 0 37% !important; break-after: avoid; page-break-after: avoid; } .s-paren { margin: 0 0 0 29% !important; width: 40%; break-after: avoid; }
.s-dialogue { margin-left: 18% !important; width: 60%; } .s-transition { text-align: right; }
.phgrid { display: grid; grid-template-columns: 1fr 1fr; gap: 3mm; margin: 0 0 5mm; } .phgrid.one { grid-template-columns: 1fr; }
.phgrid figure { margin: 0; break-inside: avoid; page-break-inside: avoid; } .phgrid img { width: 100%; height: 58mm; object-fit: cover; border-radius: 2mm; display: block; } .phgrid.one img { height: auto; max-height: 130mm; object-fit: contain; }
figcaption { font-size: 8.2pt; color: #55555a; margin-top: 1.2mm; } .locdl { margin: 2mm 0; gap: 1.8mm 6mm; } .locdl dd { font-weight: 500; }
.locmap { margin: 5mm 0 0; break-inside: avoid; page-break-inside: avoid; } .locmap img { width: 100%; height: 78mm; object-fit: cover; border-radius: 2mm; display: block; border: .3mm solid #ddd; }
.sbgrid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7mm 4.5mm; }
.sbc { margin: 0; break-inside: avoid; page-break-inside: avoid; }
.sbc .fr { aspect-ratio: 16 / 9; border-radius: 1.8mm; overflow: hidden; background: #f1f1ee; border: .5pt solid #dcdcd8; display: grid; place-items: center; color: #b9b9b4; font-weight: 800; font-size: 15pt; }
.sbc img { width: 100%; height: 100%; object-fit: cover; display: block; }
.sbc figcaption { margin-top: 2mm; font-size: 8pt; color: #3d3d42; } .sbh { display: flex; gap: 2mm; align-items: baseline; } .sbh b { font-size: 10pt; color: #111; } .sbh span { color: #77777d; font-weight: 600; }
.sbc p { margin: 1mm 0 0; line-height: 1.4; } .sbc .snd { color: #77777d; } .sbc .dia, .dec .dia, .callsheet .dia { font-style: italic; color: #3d3d42; }
.seqh { display: flex; align-items: baseline; gap: 3mm; margin: 7mm 0 2.6mm; padding-bottom: 1.6mm; border-bottom: .8pt solid ${acc}; break-after: avoid; page-break-after: avoid; } .seqh b { font-size: 11.5pt; } .seqh b em { font-style: normal; color: ${acc}; margin-right: 1.5mm; } .seqh span { color: #77777d; font-size: 8.5pt; font-weight: 600; } .seqh .sp { flex: 1; }
.mood-img { width: 100%; display: block; border-radius: 2mm; border: .5pt solid #e3e3e0; } .mood-img.portrait { width: auto; max-width: 100%; max-height: 225mm; margin: 0 auto; }
.st-obtenue { color: #13994a; } .st-refusee { color: #d12a20; } .st-demandee { color: #b86f00; }
@media screen { body { padding: 16mm; max-width: 210mm; margin: 0 auto; background: #fff; } section { border-bottom: 1px dashed #d5d5d2; padding-bottom: 12mm; margin-bottom: 12mm; } }
td b.code { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 8.4pt; letter-spacing: .02em; }
.lbls { display: grid; grid-template-columns: repeat(3, 60mm); grid-auto-rows: 37.5mm; gap: 0 2mm; justify-content: center; }
.lbl { border: .3mm dashed #c9c9c9; border-radius: 2.5mm; padding: 3mm 3.5mm; display: flex; flex-direction: column; overflow: hidden; }
.lbl-top { display: flex; justify-content: space-between; align-items: baseline; border-bottom: .6mm solid #111; padding-bottom: 1mm; }
.lbl-top b { font: 900 15pt/1 ui-monospace, "SF Mono", Menlo, monospace; letter-spacing: .02em; }
.lbl-top span { font-size: 8pt; color: #555; }
.lbl-name { font-weight: 800; font-size: 10pt; line-height: 1.15; margin-top: 1.6mm; }
.lbl-brand { font-size: 7.6pt; color: #555; }
.lbl-foot { margin-top: auto; display: flex; justify-content: space-between; gap: 2mm; font-size: 6.8pt; color: #333; }
.lbl-foot span:last-child { text-align: right; }
${bgCSS(p)}${opts.screenCSS || ''}</style></head><body>${content}</body></html>`;
  }

  // vignette au format de l'image : 24 mm sur le plus grand côté
  const arOf = (o, s) => { const r = (o.ars && o.ars[s.photo]) || s.photoAr || 0; return r ? Math.min(3, Math.max(0.4, r)) : 0; };
  const thStyle = (o, s) => { const r = arOf(o, s); if (!r) return ''; return ` style="width:${(r >= 1 ? 24 : 24 * r).toFixed(1)}mm;height:${(r >= 1 ? 24 / r : 24).toFixed(1)}mm"`; };
  const frStyle = (o, s) => { const r = arOf(o, s); if (!r) return ''; return r < 0.95 ? ` style="aspect-ratio:${r.toFixed(3)};height:62mm;width:auto;margin:0 auto"` : ` style="aspect-ratio:${r.toFixed(3)}"`; };
  /* Images (couverture, découpage, repérages, planches) réduites en JPEG pour les intégrer au document */
  async function prep(p, sections, opts) {
    if (opts.imgs) return opts;
    const o = Object.assign({}, opts, { imgs: {} });
    const paths = [];
    if (p.cover && sections.includes('couverture')) paths.push([p.cover, 1800]);
    if (sections.some((s) => s === 'titre' || s === 'ecriture' || s === 'personnages')) {
      const W = typeof writingCover === 'function';
      const cv = W ? writingCover(p) : p.cover; if (cv && sections.includes('titre')) paths.push([cv, 1800]);
      if (W) {
        if (sections.includes('titre')) for (const x of writingImages(p).slice(0, 5)) paths.push([x, 700]);
        for (const id of ['pitch', 'synopsis', 'intention', 'personnages']) { const x = writingPartImg(p, id); if (x) paths.push([x, 1600]); }
        if (sections.includes('personnages')) for (const c of p.characters || []) if (c.photo) paths.push([c.photo, 700]);
      }
    }
    if (sections.some((s) => s === 'decoupage' || s === 'storyboard')) for (const s of p.shots) if (s.photo) paths.push([s.photo, 900]);
    if (sections.includes('reperages')) {
      const locs = o.locIds ? p.locations.filter((l) => o.locIds.includes(l.id)) : p.locations;
      for (const l of locs) for (const ph of (l.photos || []).slice(0, 9)) paths.push([ph.path, 1200]);
    }
    // cartes des lieux (capture Plans sur le Mac, tuiles OpenStreetMap ailleurs)
    if (sections.includes('reperages') && typeof Geo !== 'undefined') {
      o.maps = {};
      const locs = o.locIds ? p.locations.filter((l) => o.locIds.includes(l.id)) : p.locations.filter((l) => l.status !== 'Écarté');
      for (const l of locs) {
        if (!String(l.address || '').trim()) continue;
        try {
          const g = await Geo.geocode(l); if (!g) continue;
          o.maps[l.id] = await locMapImage(g.lat, g.lon);
        } catch (err) { console.warn('carte', err); }
      }
      save(p);
    }
    for (const [path, max] of paths) {
      if (o.imgs[path]) continue;
      try { o.imgs[path] = await Bridge.call('imageDataURL', { path, max }); } catch (err) { console.warn(err); }
    }
    // format de chaque image (pour ne pas recadrer les verticales)
    o.ars = {};
    await Promise.all(Object.entries(o.imgs).map(([path, url]) => new Promise((res) => { const i = new Image(); i.onload = () => { o.ars[path] = i.naturalWidth / i.naturalHeight || 0; res(); }; i.onerror = res; i.src = url; })));
    if (sections.includes('moodboard') && typeof drawBoard === 'function') {
      o.boards = [];
      for (const b of p.boards || []) {
        if (!b.items || !b.items.length) continue;
        try { const c = document.createElement('canvas'); const r = await drawBoard(c, p, b); if (r.count) o.boards.push({ name: b.name, url: c.toDataURL('image/jpeg', 0.9), count: r.count, portrait: c.height > c.width }); } catch (err) { console.warn(err); }
      }
    }
    return o;
  }

  async function exportPDF(p, sections, title, opts = {}) {
    opts = await prep(p, sections, opts);
    const html = build(p, sections, title, opts);
    const filename = `${slugify(p.title)}-${slugify(title)}${opts.date ? '-' + opts.date : ''}.pdf`;
    const r = await Bridge.call('exportPDF', { html, filename, folder: p.title });
    return r && r.path ? { name: filename, path: r.path } : null;
  }

  async function preview(p, sections, title, opts = {}) {
    const wait = toast('Préparation du document…', '');
    opts = await prep(p, sections, opts);
    // À l'écran : les pages posées comme des feuilles sur un fond sombre
    const SHEET = `@media screen { html { background: #2b2b2e !important; padding: 28px 0 40px; } body { box-shadow: 0 24px 70px rgba(0,0,0,.55); border-radius: 3px; } }`;
    const frame = h('iframe', { class: 'doc-frame', title: 'Aperçu du document' });
    const draw = () => { let y = 0; try { y = frame.contentWindow.scrollY; } catch { /* */ } frame.onload = () => { try { frame.contentWindow.scrollTo(0, y); } catch { /* */ } }; frame.srcdoc = build(p, sections, title, Object.assign({}, opts, { screenCSS: SHEET })); };
    draw();
    const cur = () => p.docBg || '#ffffff';
    const sw = h('div', { class: 'doc-sw' });
    const custom = h('input', { type: 'color', title: 'Couleur personnalisée', value: /^#[0-9a-f]{6}$/i.test(cur()) ? cur() : '#ffffff' });
    const setBg = (v) => { p.docBg = v === '#ffffff' ? '' : v; if (typeof Versioning !== 'undefined') Versioning.lastAct = 0; save(p); paint(); draw(); };
    custom.addEventListener('input', () => setBg(custom.value));
    const paint = () => sw.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === cur() || (b.dataset.v === '#ffffff' && !p.docBg)));
    for (const [v, l] of BG_SWATCHES) sw.append(h('button', { 'data-v': v, title: l, style: { '--sw': v === 'tint' ? mixHex('#ffffff', HEX[p.color] || HEX.orange, 0.13) : v }, onclick: () => setBg(v) }));
    sw.append(h('label', { class: 'doc-sw-custom', title: 'Couleur personnalisée' }, custom));
    paint();
    const body = h('div', { class: 'doc-view' }, h('div', { class: 'doc-bar' }, h('span', null, 'Fond du PDF'), sw), frame);
    const m = modal({
      title: `${title} — ${p.title}`, size: 'doc', body,
      tile: `<span class="tile" style="--tc:${colorVar(p.color)}">${icon('file')}</span>`,
      foot: [
        h('span', { class: 'dim', style: { marginRight: 'auto', fontSize: '12.5px' } }, Bridge.native ? 'Le PDF est rangé dans Documents › Plateau › ' + p.title + '.' : 'Dans le navigateur, choisis « Enregistrer en PDF » dans la fenêtre d’impression.'),
        h('button', { class: 'btn', html: icon('send') + 'Envoyer par mail', onclick: () => { m.close(); sendMail(p, sections, title, null, opts); } }),
        h('button', { class: 'btn primary', html: icon('download') + (Bridge.native ? 'Télécharger le PDF' : 'Imprimer / PDF'), onclick: async () => {
          try { const r = await exportPDF(p, sections, title, opts); if (r) { toast('PDF prêt', r.name); Bridge.call('reveal', { path: r.path }); } }
          catch (err) { toast('Export impossible', err.message, 'err'); }
        } })
      ]
    });
    if (wait && wait.remove) wait.remove();
  }

  function sendMail(p, sections, title, template, opts = {}) {
    Views.mail.compose({ projectId: p.id, template: template || 'tpl-dossier', attachDocs: [{ sections, title, opts }] });
  }

  /* Tous les documents, rangés comme le projet */
  const DOCS = [
    { group: 'Écriture', color: 'violet', items: [
      ['Dossier d’écriture', ['titre', 'ecriture', 'personnages', 'scenario'], 'edit', 'Page de titre, pitch, synopsis, note d’intention, scénario', 'tpl-dossier'],
      ['Moodboard', ['moodboard'], 'layers', 'Tes planches, une par page', 'tpl-dossier'],
      ['Découpage technique', ['decoupage'], 'list', 'Le tableau des plans, avec leurs images', 'tpl-dossier'],
      ['Storyboard', ['storyboard'], 'image', 'Les plans en vignettes, 3 par ligne', 'tpl-dossier']] },
    { group: 'Production', color: 'green', items: [
      ['Liste des vidéos', ['videos'], 'layers', 'Toutes les petites vidéos, à cocher au tournage', 'tpl-dossier'],
      ['Dossier de production complet', ALL, 'clipboard', 'Couverture, présentation, moodboard, équipe, planning, lieux, découpage…', 'tpl-dossier'],
      ['Feuille de service', ['feuilleService'], 'clap', 'Une journée de tournage', 'tpl-service'],
      ['Dossier de repérages', ['reperages'], 'pin', 'Une fiche par lieu, avec photos', 'tpl-dossier'],
      ['Plans au sol', ['plans'], 'plan', 'Schémas, caméras, lumières et légende', 'tpl-dossier'],
      ['Demande d’autorisation', ['couverture', 'presentation', 'planning', 'lieux', 'plans'], 'shield', 'Pour une mairie ou un propriétaire', 'tpl-autorisation'],
      ['Convocation figurants', ['convocation'], 'users', 'Rendez-vous, tenue et consignes', 'tpl-convoc'],
      ['Droit à l’image', ['droitImage'], 'shield', 'Un formulaire par figurant', 'tpl-convoc'],
      ['Budget', ['budget'], 'euro', 'Prévu et réel', 'tpl-dossier']] }
  ];

  function panel(body, p, onPick) {
    const shootDays = DB.events.filter((x) => x.projectId === p.id && x.type === 'Tournage').map((x) => isoDate(x.start));
    const dateSel = h('select', { class: 'cell', style: { width: '170px' }, onclick: (ev) => ev.stopPropagation() }, ...(shootDays.length ? shootDays : [isoDate(new Date())]).map((d) => h('option', { value: d }, fmt.date(d))));
    const open = (title, secs, opts) => { onPick && onPick(); preview(p, secs, title, opts); };
    for (const g of DOCS) {
      const grid = h('div', { class: 'docs-grid' });
      for (const [title, secs, ic, desc, tpl] of g.items) {
        if (secs[0] === 'videos' && !(p.videos || []).length) continue;
        const opts = () => (secs[0] === 'feuilleService' ? { date: dateSel.value } : {});
        grid.append(h('div', { class: 'doc-tile', role: 'button', tabindex: 0, onclick: () => open(title, secs, opts()), onkeydown: (ev) => { if (ev.key === 'Enter') open(title, secs, opts()); } },
          h('span', { class: 'tile', style: { '--tc': colorVar(g.color) }, html: icon(ic) }),
          h('div', { class: 'grow' }, h('b', null, title), h('p', null, desc), secs[0] === 'feuilleService' ? h('div', { style: { marginTop: '6px' } }, dateSel) : null),
          h('div', { class: 'doc-acts' },
            h('button', { class: 'btn sm icon ghost', title: 'Envoyer par mail', html: icon('send'), onclick: (ev) => { ev.stopPropagation(); onPick && onPick(); sendMail(p, secs, title, tpl, opts()); } }),
            h('span', { class: 'doc-go', html: icon('file') + 'PDF' }))));
      }
      body.append(h('h3', { class: 'docs-h', style: { '--gc': colorVar(g.color) } }, g.group), grid);
    }
    // Sur mesure
    const keys = [...ALL, 'storyboard', 'ecriture', 'personnages', 'scenario', 'convocation', 'droitImage'];
    const chosen = new Set(ALL);
    const box = h('div', { class: 'doc-sections' });
    for (const k of keys) {
      const cb = h('input', { type: 'checkbox' }); cb.checked = chosen.has(k);
      cb.addEventListener('change', () => (cb.checked ? chosen.add(k) : chosen.delete(k)));
      box.append(h('label', null, cb, h('span', null, LABELS[k][0], h('small', null, LABELS[k][1]))));
    }
    const order = () => keys.filter((k) => chosen.has(k));
    body.append(h('div', { class: 'panel-head', style: { marginTop: '22px' } }, h('h3', { class: 'docs-h', style: { margin: 0 } }, 'Sur mesure'), h('div', { class: 'actions' },
      h('button', { class: 'btn primary', html: icon('file') + 'Créer le PDF', onclick: () => open('Dossier de production', order(), {}) }))), box);
  }

  /* Bouton « Document PDF » du projet */
  function chooser(p) {
    const body = h('div', { class: 'docs' });
    const m = modal({ title: 'Document PDF', size: 'xl', body, tile: `<span class="tile" style="--tc:${colorVar(p.color)}">${icon('file')}</span>` });
    panel(body, p, () => m.close());
  }

  return { ALL, LABELS, build, preview, exportPDF, sendMail, panel, chooser };
})();

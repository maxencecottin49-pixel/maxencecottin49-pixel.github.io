/* Plateau — Vitrine : le projet présenté en plein écran, comme un dossier de présentation stylisé */
'use strict';

async function projectShowcase(p) {
  const img = (path) => (path ? Bridge.urlFor(path) : '');
  const moodPaths = p.inspirations.filter((x) => x.kind === 'image' && (x.path || x.url)).map((x) => x.path || x.url);
  const palettes = p.inspirations.filter((x) => x.kind === 'palette' && (x.colors || []).length);
  const locs = p.locations.filter((l) => l.name);
  const chars = (p.characters || []).filter((c) => c.name);
  await Bridge.hydrate([p.cover, ...moodPaths, ...chars.map((c) => c.photo), ...locs.map((l) => (locCover(l) || {}).path)].filter(Boolean));
  const cover = img(p.cover) || img(typeof writingCover === 'function' ? writingCover(p) : '') || img(moodPaths[0]);
  const partImg = (id) => img(typeof writingPartImg === 'function' ? writingPartImg(p, id) : '') || img(moodPaths[1]) || cover;
  const cut = (t, n) => { t = String(t || '').trim(); return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t; };
  const para = (t) => esc(t).split(/\n{2,}/).map((x) => `<p>${x.replace(/\n/g, '<br>')}</p>`).join('');
  const shootDays = DB.events.filter((e) => e.projectId === p.id && e.type === 'Tournage').sort((a, b) => toDate(a.start) - toDate(b.start));

  const slides = [];
  // 1. Couverture
  slides.push(`<section class="sc-slide sc-cover"${cover ? ` style="--img:url('${cover}')"` : ''}>
    <div class="sc-bg"></div>
    <div class="sc-cover-in">
      <span class="sc-tag">${esc(p.type)}${p.client ? ' · ' + esc(p.client) : ''}</span>
      <h1>${esc(p.title)}</h1>
      ${p.logline ? `<p class="sc-logline">${esc(p.logline)}</p>` : ''}
      <span class="sc-by">${esc([p.director && 'Réalisation ' + p.director, p.producer && 'Production ' + p.producer].filter(Boolean).join('  ·  '))}</span>
    </div></section>`);
  // 2. Synopsis / 3. Intention
  for (const [id, title, key] of [['synopsis', 'L’histoire', 'synopsis'], ['intention', 'L’intention', 'intention']]) {
    if (!String(p[key] || '').trim()) continue;
    const u = partImg(id);
    slides.push(`<section class="sc-slide sc-text">
      ${u ? `<div class="sc-photo" style="--img:url('${u}')"></div>` : '<div class="sc-photo sc-photo-c"></div>'}
      <div class="sc-copy"><span class="sc-k">${title}</span><div class="sc-prose">${para(cut(p[key], 900))}</div></div></section>`);
  }
  // 4. Moodboard
  if (moodPaths.length) {
    const pics = moodPaths.slice(0, 9).map((x) => img(x)).filter(Boolean);
    slides.push(`<section class="sc-slide sc-mood"><span class="sc-k">L’univers</span>
      <div class="sc-collage n${Math.min(pics.length, 9)}">${pics.map((u, i) => `<i style="--img:url('${u}');--d:${i * 70}ms"></i>`).join('')}</div>
      ${palettes.length ? `<div class="sc-pal">${palettes[0].colors.slice(0, 6).map((c) => `<span style="background:${esc(c)}"><em>${esc(c)}</em></span>`).join('')}</div>` : ''}</section>`);
  }
  // 5. Personnages
  if (chars.length) {
    slides.push(`<section class="sc-slide sc-chars"><span class="sc-k">Les personnages</span><div class="sc-cards">${chars.slice(0, 4).map((c) => `
      <article>${c.photo ? `<div class="sc-ph" style="--img:url('${img(c.photo)}')"></div>` : `<div class="sc-ph sc-ini">${esc(c.name.slice(0, 1))}</div>`}
      <h3>${esc(c.name)}</h3>${c.age || c.role ? `<small>${esc([c.age, c.role].filter(Boolean).join(' · '))}</small>` : ''}<p>${esc(cut(c.desc, 180))}</p></article>`).join('')}</div></section>`);
  }
  // 6. Lieux
  if (locs.length) {
    slides.push(`<section class="sc-slide sc-locs"><span class="sc-k">Les lieux</span><div class="sc-cards">${locs.slice(0, 4).map((l) => { const c = locCover(l); return `
      <article>${c ? `<div class="sc-ph" style="--img:url('${img(c.path)}')"></div>` : '<div class="sc-ph sc-ini">' + icon('pin') + '</div>'}<h3>${esc(l.name)}</h3>${l.address ? `<small>${esc(l.address)}</small>` : ''}</article>`; }).join('')}</div></section>`);
  }
  // 7. En chiffres + calendrier
  const st = projectStats(p);
  const nums = [[p.shots.length, 'plans'], [p.sequences.length, 'séquences'], [shootDays.length, 'jours de tournage'], [p.team.length, 'personnes dans l’équipe']].filter((x) => x[0]);
  const dates = [shootDays.length ? ['Tournage', shootDays.length > 1 ? `${fmt.dateLong(shootDays[0].start)} → ${fmt.dateLong(shootDays[shootDays.length - 1].start)}` : fmt.dateLong(shootDays[0].start)] : p.startDateTBD ? ['Tournage', 'À définir'] : null,
    p.deliveryDate ? ['Livraison', fmt.dateLong(p.deliveryDate)] : null, p.format ? ['Format', p.format] : null, p.duration ? ['Durée', p.duration] : null].filter(Boolean);
  if (nums.length || dates.length) {
    slides.push(`<section class="sc-slide sc-nums"><span class="sc-k">Le projet en chiffres</span>
      <div class="sc-big">${nums.map(([n, l], i) => `<div style="--d:${i * 90}ms"><b>${n}</b><span>${esc(l)}</span></div>`).join('')}</div>
      <dl>${dates.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <div class="sc-prog"><i style="width:${st.pct}%"></i><span>Préparation ${st.pct} %</span></div></section>`);
  }
  // 8. Équipe
  const team = p.team.filter((t) => t.name);
  if (team.length) slides.push(`<section class="sc-slide sc-team"><span class="sc-k">L’équipe</span><ul>${team.slice(0, 14).map((t) => `<li><span>${esc(t.role || '')}</span><b>${esc(t.name)}</b></li>`).join('')}</ul></section>`);
  // Fin
  slides.push(`<section class="sc-slide sc-end"${cover ? ` style="--img:url('${cover}')"` : ''}><div class="sc-bg"></div><div class="sc-cover-in"><h1>${esc(p.title)}</h1><p class="sc-logline">${esc(DB.settings.senderName || '')}${DB.settings.senderEmail ? ' · ' + esc(DB.settings.senderEmail) : ''}</p></div></section>`);

  /* ---- Lecteur ---- */
  let i = 0;
  const track = h('div', { class: 'sc-track', html: slides.join('') });
  const dots = h('div', { class: 'sc-dots' });
  const count = h('span', { class: 'sc-count' });
  const root = h('div', { class: 'sc', style: { '--pc': colorVar(p.color) }, tabindex: -1 },
    track,
    h('div', { class: 'sc-ui' },
      h('span', { class: 'sc-brand', html: `${icon('clap')}<b>${esc(p.title)}</b>` }), h('span', { class: 'spacer' }), count,
      h('button', { class: 'sc-btn', title: 'Plein écran', html: icon('expand'), onclick: () => (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen && root.requestFullscreen()).catch?.(() => {}) }),
      h('button', { class: 'sc-btn', title: 'Fermer (Échap)', html: icon('x'), onclick: () => close() })),
    h('button', { class: 'sc-nav prev', title: 'Précédent (←)', html: icon('left'), onclick: () => go(i - 1) }),
    h('button', { class: 'sc-nav next', title: 'Suivant (→)', html: icon('right'), onclick: () => go(i + 1) }),
    dots);
  const N = track.children.length;
  for (let k = 0; k < N; k++) dots.append(h('button', { title: 'Diapositive ' + (k + 1), onclick: () => go(k) }));
  function go(k) {
    i = Math.max(0, Math.min(N - 1, k));
    track.style.transform = `translateX(${-i * 100}%)`;
    [...track.children].forEach((s, j) => s.classList.toggle('on', j === i));
    [...dots.children].forEach((d, j) => d.classList.toggle('on', j === i));
    count.textContent = `${i + 1} / ${N}`;
    root.querySelector('.sc-nav.prev').disabled = i === 0;
    root.querySelector('.sc-nav.next').disabled = i === N - 1;
  }
  const key = (e) => {
    if (e.key === 'Escape') { if (!document.fullscreenElement) close(); }
    else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); go(i + 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(i - 1); }
    else return;
    e.stopPropagation();
  };
  // glisser au doigt (téléphone, trackpad)
  let x0 = null;
  root.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) x0 = e.clientX; });
  root.addEventListener('pointerup', (e) => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1)); });
  function close() { document.removeEventListener('keydown', key, true); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); root.classList.add('out'); setTimeout(() => root.remove(), 300); }
  document.addEventListener('keydown', key, true);
  document.body.append(root);
  go(0);
  root.focus();
}

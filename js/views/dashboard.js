/* Plateau — accueil : le prochain tournage en grand, les projets en affiches, la semaine en colonnes */
'use strict';

Views.home = {
  render(view) {
    const now = new Date();
    const active = DB.projects.filter((p) => p.status !== 'Livré');
    const upcoming = upcomingEvents(60);
    const nextShoot = upcoming.find((e) => e.type === 'Tournage' && toDate(e.end || e.start) >= now);
    const page = h('div', { class: 'page dash' });
    const timers = [];
    let i = 0;
    const block = (el) => { el.style.setProperty('--i', i++); el.classList.add('rise'); return el; };

    page.append(block(Views.home.hero(nextShoot, active, now, timers, upcoming)));
    if (!Bridge.native && DB.sync && !DB.sync.last) page.append(h('section', { class: 'first' }, h('h2', null, 'Récupère tout ce qu’il y a sur ton Mac'), h('p', null, 'Pour l’instant, ce sont des exemples. Sur le Mac, touche Synchroniser, puis « Envoyer à l’iPhone ».'), h('button', { class: 'btn dark', html: icon('download') + 'Recevoir du Mac', onclick: () => Sync.sheet() })));
    page.append(block(Todo.section()));
    page.append(block(Views.home.rail(active)));
    page.append(block(Views.home.week(now)));
    view.append(page);
    // Accueil fixe : tout tient dans l'écran, pas de défilement
    view.classList.add('no-scroll');
    const fit = () => {
      const track = page.querySelector('.rail-track'); if (!track) return;
      const cols = getComputedStyle(track).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
      [...track.children].forEach((k, i) => { k.style.display = i < cols ? '' : 'none'; });
    };
    const ro = new ResizeObserver(fit); ro.observe(page); fit();
    return () => { timers.forEach(clearInterval); ro.disconnect(); view.classList.remove('no-scroll'); };
  },

  /* ---------- Bandeau : compte à rebours du prochain tournage ---------- */
  hero(ev, active, now, timers, upcoming = []) {
    const dateLine = `${DAYS[now.getDay()][0].toUpperCase() + DAYS[now.getDay()].slice(1)} ${now.getDate()} ${MONTHS[now.getMonth()]}`;
    if (!ev) {
      // Pas de tournage : un simple en-tête, comme les autres pages
      const nextAny = upcoming.find((x) => x._project && x._project.status !== 'Livré');
      const nd = nextAny && daysUntil(nextAny.start);
      const sub = active.length
        ? `${active.length} projet${active.length > 1 ? 's' : ''} en cours` + (nextAny ? ` · prochaine étape ${nd <= 0 ? 'aujourd’hui' : 'dans ' + nd + ' j'} : ${nextAny.title}` : '')
        : 'Crée ton premier projet : découpage, plans au sol, repérages et dossiers au même endroit.';
      return h('div', { class: 'page-head' },
        h('div', null, h('h1', { class: 'page-title' }, dateLine), h('p', { class: 'page-sub' }, sub)));
    }
    const p = ev._project;
    const start = toDate(ev.start);
    const days = daysUntil(ev.start);
    const clock = h('div', { class: 'hx-clock' });
    const tick = () => {
      let ms = start - new Date();
      if (ms <= 0) { clock.textContent = toDate(ev.end || ev.start) >= new Date() ? 'En cours de tournage' : 'Moteur… action !'; return; }
      const d = Math.floor(ms / 864e5); ms -= d * 864e5;
      const hh = Math.floor(ms / 36e5); ms -= hh * 36e5;
      const mm = Math.floor(ms / 6e4); const ss = Math.floor((ms - mm * 6e4) / 1000);
      const pad = (n) => String(n).padStart(2, '0');
      clock.innerHTML = `${d ? `<b>${d}</b>j ` : ''}<b>${pad(hh)}</b>h <b>${pad(mm)}</b>m <b>${pad(ss)}</b>s`;
    };
    tick(); timers.push(setInterval(tick, 1000));

    const meters = p ? Views.home.meters(p, 'Prêt à tourner ?') : h('div');
    return h('section', { class: 'hx', style: { '--pc': colorVar(p ? p.color : 'orange') } },
      h('div', { class: 'hx-main' },
        h('div', { class: 'hx-kicker' }, `${dateLine} · prochain tournage`),
        h('div', { class: 'hx-big' }, days <= 0 ? 'Jour J' : 'J-' + days),
        clock,
        h('h2', { class: 'hx-title' }, ev.title),
        h('p', { class: 'hx-sub' }, [fmt.dateLong(ev.start) + (ev.allDay ? '' : ' · ' + fmt.time(ev.start)), ev.location, p && p.title].filter(Boolean).join(' · ')),
        h('div', { class: 'hx-actions' },
          p ? h('button', { class: 'btn dark', html: icon('clap') + 'Ouvrir le projet', onclick: () => App.go('#/projet/' + p.id) }) : null,
          p ? h('button', { class: 'btn', html: icon('list') + 'Jour de tournage', onclick: () => App.go('#/tournage/' + p.id) }) : null,
          h('button', { class: 'btn', html: icon('send') + 'Fiche récap', onclick: () => Recap.open(Recap.ofEvent(ev)) }),
          h('button', { class: 'btn', html: icon('edit') + 'Modifier la date', onclick: () => Views.calendar.edit(DB.events.find((x) => x.id === ev.id)) }))),
      meters);
  },

  meters(p, title) {
    const meters = h('div', { class: 'hx-meters' });
    const st = projectStats(p);
    const rows = [['Découpage', st.shots, st.shots, `${st.shots} plan${st.shots > 1 ? 's' : ''}`], ['Matériel prêt', st.gearOk, st.gear], ['Autorisations', st.permitsOk, st.permits], ['Figurants convoqués', st.extrasOk, st.extras], ['Tâches faites', st.tasksOk, st.tasks]].filter((r) => r[2]);
    meters.append(h('div', { class: 'hx-mt' }, title));
    if (!rows.length) meters.append(h('p', { class: 'hx-sub', style: { margin: 0 } }, 'Ajoute ton découpage, ton matériel et tes figurants pour suivre ta préparation ici.'));
    for (const [label, ok, total, txt] of rows) {
      const pct = total ? Math.round((ok / total) * 100) : 0;
      const fill = h('i');
      meters.append(h('div', { class: 'hx-meter' }, h('div', { class: 'row' }, h('span', null, label), h('span', { class: 'spacer' }), h('b', null, txt || `${ok}/${total}`)), h('div', { class: 'hx-bar' }, fill)));
      requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = pct + '%'; }));
    }
    return meters;
  },

  /* ---------- Projets en affiches, défilement horizontal ---------- */
  rail(active) {
    const track = h('div', { class: 'rail-track' });
    for (const p of active) {
      const st = projectStats(p);
      const next = allEvents().find((e) => e.projectId === p.id && toDate(e.end || e.start) >= new Date());
      const step = STATUSES.indexOf(p.status);
      const cu = coverURL(p);
      track.append(h('a', { class: 'poster' + (cu ? ' has-cover' : ''), href: `#/projet/${p.id}`, style: { '--pc': colorVar(p.color), '--cover': cu ? `url("${cu}")` : null }, html: `
        <div class="poster-top"><span>${esc(p.type)}</span><span class="ring" style="--v:${st.pct}"><b>${st.pct}</b></span></div>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.logline || 'Pas encore de pitch.')}</p>
        <div class="poster-steps">${STATUSES.map((s, k) => `<i class="${k < step ? 'done' : k === step ? 'on' : ''}" title="${esc(s)}"></i>`).join('')}<small>${esc(p.status)}</small></div>
        <div class="poster-next">${next ? `${icon(next.type === 'Tournage' ? 'clap' : 'calendar')}<span>${esc(next.type)} · ${esc(fmt.dayMonth(next.start))} <em>${esc(fmt.rel(next.start))}</em></span>` : p.startDateTBD ? `${icon('calendar')}<span>Tournage à définir</span>` : `${icon('calendar')}<span>Aucune date</span>`}</div>` }));
    }
    return h('section', { class: 'rail' },
      h('div', { class: 'dash-head' }, h('h2', null, 'Projets en cours'), h('span', { class: 'dash-count' }, String(active.length))),
      track);
  },

  /* ---------- La semaine en sept colonnes ---------- */
  week(now) {
    const grid = h('div', { class: 'wk' });
    const evs = allEvents();
    for (let k = 0; k < 7; k++) {
      const d = new Date(now); d.setDate(d.getDate() + k);
      const key = isoDate(d);
      const list = evs.filter((e) => isoDate(e.start) <= key && evLast(e) >= key);
      const col = h('div', { class: 'wk-day' + (k === 0 ? ' today' : '') + ([0, 6].includes(d.getDay()) ? ' we' : '') },
        h('div', { class: 'wk-head' }, h('span', null, k === 0 ? 'Aujourd’hui' : k === 1 ? 'Demain' : DAYS[d.getDay()]), h('b', null, String(d.getDate()))));
      for (const e of list) {
        col.append(h('button', { class: 'wk-ev', style: { '--ec': e._color || colorVar(EVENT_COLORS[e.type] || 'sand') }, title: e.title, onclick: () => Views.calendar.open(e), html: `<small>${e.allDay ? esc(e.type) : fmt.time(e.start) + ' · ' + esc(e.type)}</small><b>${esc(e.title)}</b>${e._project ? `<span>${esc(e._project.title)}</span>` : ''}` }));
      }
      col.append(h('button', { class: 'wk-add', title: 'Ajouter un événement ce jour-là', html: icon('plus'), onclick: () => { const s = new Date(d); s.setHours(10, 0, 0, 0); Views.calendar.edit({ start: isoLocal(s) }); } }));
      grid.append(col);
    }
    return h('section', null,
      h('div', { class: 'dash-head' }, h('h2', null, 'Les 7 prochains jours')),
      grid);
  }
};

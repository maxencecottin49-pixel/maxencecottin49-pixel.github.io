/* Plateau — réglages : apparence, courrier, calendrier, données */
'use strict';

Views.settings = {
  render(view) {
    const s = DB.settings;
    const ch = () => save();
    const page = h('div', { class: 'page narrow' });
    page.append(h('div', { class: 'page-head' }, h('div', null, h('h1', { class: 'page-title' }, 'Réglages'), h('p', { class: 'page-sub' }, 'Ton adresse, ton calendrier, l’apparence et tes données.'))));

    const section = (title, ic, color, ...children) => h('section', { class: 'panel set-sec s-' + slugify(title) }, h('div', { class: 'panel-head' }, h('span', { class: 'tile sm', style: { '--tc': colorVar(color) }, html: icon(ic) }), h('h2', { class: 'sec' }, title)), ...children);

    /* Apparence */
    const theme = h('div', { class: 'seg' }, ...[['dark', 'Sombre'], ['light', 'Clair']].map(([k, l]) => h('button', { class: s.theme === k ? 'on' : '', onclick: () => { s.theme = k; save(); App.applyTheme(); App.rerender(); } }, l)));
    page.append(section('Apparence et notifications', 'moon', 'lime',
      h('div', { class: 'set-row' }, h('span', null, h('b', null, 'Thème'), h('small', null, 'Aussi dans le menu Présentation de l’app.')), theme),
      h('div', { class: 'set-row' }, h('span', null, h('b', null, 'Notifications'), h('small', null, 'Rappels d’agenda et avancement des tâches Claude.')),
        h('div', { class: 'row', style: { gap: '8px' } }, input(s, 'notify', { type: 'check', checkLabel: 'Activées' }, ch), h('button', { class: 'btn sm', onclick: () => notifyUser('Plateau', 'Les notifications fonctionnent.') }, 'Tester')))));

    /* Courrier */
    const modeSel = input(s, 'mailMode', { type: 'select', options: MAIL_MODES.map(([k, l]) => [k, l]) }, () => { ch(); App.rerender(); });
    const kc = h('div', { class: 'set-row' });
    const drawKC = async () => {
      kc.innerHTML = '';
      const has = s.senderEmail ? await Bridge.call('keychainHas', { account: s.senderEmail }).catch(() => false) : false;
      kc.append(h('span', null, h('b', null, 'Mot de passe d’application Gmail'), h('small', null, has ? 'Enregistré dans le Trousseau de ton Mac.' : 'À créer sur ton compte Google (Sécurité › Mots de passe des applications), puis à saisir ici par toi-même. Il reste dans le Trousseau, jamais dans Plateau.')),
        has ? h('button', { class: 'btn sm ghost danger', onclick: async () => { await Bridge.call('keychainDelete', { account: s.senderEmail }); drawKC(); } }, 'Retirer')
          : h('button', { class: 'btn sm', disabled: !s.senderEmail || !Bridge.native, onclick: () => Views.settings.askPassword(drawKC) }, Bridge.native ? 'Enregistrer…' : 'Dans l’app uniquement'));
    };
    page.append(section('Courrier', 'mail', 'orange',
      h('div', { class: 'form-grid' }, field('Ton nom', input(s, 'senderName', { placeholder: 'Prénom Nom' }, ch)), field('Ton adresse', input(s, 'senderEmail', { type: 'email', placeholder: 'toi@gmail.com' }, () => { ch(); }))),
      field('Signature', input(s, 'signature', { type: 'textarea', rows: 3, placeholder: 'Prénom Nom\nRéalisateur · 06 …' }, ch)),
      h('div', { class: 'set-row' }, h('span', null, h('b', null, 'Envoi'), h('small', null, (MAIL_MODES.find((m) => m[0] === s.mailMode) || MAIL_MODES[0])[2])), h('div', { style: { width: '200px' } }, modeSel)),
      s.mailMode === 'smtp' ? kc : null));
    if (s.mailMode === 'smtp') drawKC();

    /* Musique & IA : clés dans le Trousseau */
    const keysBox = h('div');
    const KEYS = [
      ['spotifyId', 'Spotify — Client ID', 'Sur Spotify for Developers › Create app (Web API). Redirect URI demandée : http://127.0.0.1:8888/callback'],
      ['spotifySecret', 'Spotify — Client secret', 'Même page : « View client secret ».']];
    const drawKeys = async () => {
      keysBox.innerHTML = '';
      for (const [k, l, help] of KEYS) {
        const has = Bridge.full ? await Bridge.call('secretHas', { name: k }).catch(() => false) : false;
        keysBox.append(h('div', { class: 'set-row' }, h('span', null, h('b', null, l), h('small', null, has ? 'Enregistrée dans le Trousseau de ton Mac.' : help)),
          has ? h('button', { class: 'btn sm ghost danger', onclick: async () => { await Bridge.call('secretDelete', { name: k }); drawKeys(); } }, 'Retirer')
            : h('button', { class: 'btn sm', disabled: !Bridge.native, onclick: () => Views.settings.askSecret(k, l, drawKeys) }, Bridge.native ? 'Enregistrer…' : 'Dans l’app uniquement')));
      }
      const ai = Bridge.full ? await Bridge.call('aiStatus').catch(() => ({ ok: false, reason: 'missing' })) : { ok: false, reason: 'web' };
      keysBox.append(h('div', { class: 'set-row' }, h('span', null, h('b', null, 'IA de recherche : Apple Intelligence'),
        h('small', null, ai.ok ? 'Prête. Gratuite, elle tourne sur ton Mac, sans compte ni envoi de données.'
          : ai.reason === 'missing' ? 'Outil pas encore installé : accepte une fois la licence Xcode (sudo xcodebuild -license accept dans le Terminal), puis reconstruis Plateau. En attendant : recherche par mots-clés.'
            : ai.reason === 'web' ? 'Dans l’app uniquement.' : 'Apple Intelligence est indisponible : active-la dans Réglages Système › Apple Intelligence et Siri. En attendant : recherche par mots-clés.')),
        h('span', { class: 'chip' + (ai.ok ? ' ok' : '') }, ai.ok ? 'Prête' : 'Mots-clés')));
      keysBox.append(h('div', { class: 'row wrap', style: { gap: '6px', paddingTop: '10px' } },
        h('button', { class: 'btn sm', html: icon('external') + 'Spotify for Developers', onclick: () => Bridge.call('openURL', { url: 'https://developer.spotify.com/dashboard' }) }),
        h('button', { class: 'btn sm ghost', disabled: !Bridge.full, onclick: async () => { try { await Bridge.call('spotifyCheck'); toast('Spotify fonctionne'); } catch (e) { toast('Spotify', e.message, 'err'); } } }, 'Tester Spotify')));
    };
    page.append(section('Musique & IA', 'music', 'pink',
      h('p', { class: 'muted', style: { margin: '0 0 6px', fontSize: '13px' } }, 'Tout est gratuit : l’IA d’Apple sur ton Mac pour comprendre ta phrase, Spotify pour écouter les titres. Les identifiants Spotify restent dans le Trousseau.'),
      keysBox));
    drawKeys();

    /* Calendrier */
    const reminderSel = input(s, 'defaultReminder', { type: 'select', options: REMINDER_OPTS.map(([m, l]) => [String(m), l]) }, () => { s.defaultReminder = Number(s.defaultReminder); ch(); });
    const calRows = []; if (Bridge.native) {
      const C = Cal.st.cals, W = C.filter((c) => c.write), H = new Set(s.calHide || []), lab = (c) => c.name + (C.filter((x) => x.name === c.name).length > 1 && c.src ? ' (' + c.src + ')' : '');
      const link = h('input', { type: 'checkbox', checked: Cal.on() }); link.addEventListener('change', () => { s.calLink = link.checked; save(); if (link.checked) Cal.sync(true); App.rerender(); });
      calRows.push(h('div', { class: 'set-row' }, h('span', null, h('b', null, 'Relier au calendrier du Mac'), h('small', null, 'Tes dates Plateau y sont ajoutées, tes rendez-vous s’affichent dans l’agenda.')), h('label', { class: 'check' }, link, 'Relié')));
      if (Cal.on() && W.length) { const cur = W.find((c) => c.id === s.calendarId) || W.find((c) => c.name === s.calendarName), sel = h('select', { class: 'input', 'aria-label': 'Calendrier où ajouter les dates' }, h('option', { value: '' }, 'Calendrier par défaut'), ...W.map((c) => h('option', { value: c.id, selected: cur === c }, lab(c)))); sel.addEventListener('change', () => { s.calendarId = sel.value; s.calendarName = ''; ch(); });
        calRows.push(h('div', { class: 'set-row' }, h('span', null, h('b', null, 'Ajouter mes dates dans'), h('small', null, 'Pour les voir sur ton iPhone, choisis un calendrier iCloud, ou Google si ce compte est aussi sur ton iPhone.')), h('div', { style: { width: '240px' } }, sel)),
          h('div', { class: 'set-row' }, h('span', null, h('b', null, 'Calendriers affichés')), h('div', { class: 'cal-pick' }, ...C.map((c) => { const i = h('input', { type: 'checkbox', checked: !H.has(c.id) }); i.addEventListener('change', () => { i.checked ? H.delete(c.id) : H.add(c.id); s.calHide = [...H]; ch(); Cal.sync(); }); return h('label', { class: 'check', style: { '--pc': c.color || 'var(--c-blue)' } }, i, lab(c)); })))); }
    }
    page.append(section('Calendrier', 'calendar', 'blue', ...calRows,
      h('div', { class: 'set-row' }, h('span', null, h('b', null, 'Rappel par défaut'), h('small', null, 'Proposé pour chaque nouvel événement.')), h('div', { style: { width: '200px' } }, reminderSel))));

    /* Disque */
    if (Bridge.native) {
      const st = h('small', { class: 'mono' }, '…'), row = h('div', { class: 'set-row' }, h('span', null, h('b', null, 'Dossier des vidéos et photos'), st),
        h('div', { class: 'row', style: { gap: '6px' } }, h('button', { class: 'btn sm', onclick: () => Bridge.call('storeStatus').then((r) => Bridge.call('reveal', { path: r.root })) }, 'Ouvrir'),
          h('button', { class: 'btn sm', onclick: async () => { const path = await Bridge.call('pickFolder', { message: 'Où ranger les vidéos et photos de Plateau ?' }); if (path) { await Bridge.call('storeSet', { path }); App.rerender(); } } }, 'Changer')));
      Bridge.call('storeStatus').then((r) => { st.textContent = r.root + (r.online ? '' : ' (disque débranché)'); }).catch(() => {});
      page.append(section('Disque', 'folder', 'yellow', row, h('p', { class: 'muted', style: { margin: '4px 0 0', fontSize: '13px' } }, 'Disque débranché : les nouveaux fichiers attendent sur le Mac et se rangent tout seuls quand tu le rebranches.')));
    }

    /* iPhone */
    const site = 'https://maxencecottin49-pixel.github.io/', phone = /iphone|ipad|android/i.test(navigator.userAgent), alone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    page.append(section('iPhone', 'phone', 'green',
      h('div', { class: 'set-row' }, h('span', null, h('b', null, 'Synchroniser Mac et iPhone'), h('small', null, 'Par AirDrop ou iCloud Drive. Ce que tu as ajouté des deux côtés est gardé.')), h('button', { class: 'btn primary sm', html: icon('sync') + 'Synchroniser', onclick: () => Sync.sheet() })),
      alone ? null : h('div', { class: 'set-phone' }, h('div', null, h('b', null, 'Installer sur ton iPhone'), h('ol', null, phone ? null : h('li', null, 'Scanne ce code avec l’appareil photo de l’iPhone.'),
        h('li', null, 'Dans Safari : Partager, puis « Sur l’écran d’accueil ».'), h('li', null, 'Ouvre toujours Plateau par son icône : c’est là que tes données sont gardées.'))), phone ? null : h('img', { class: 'set-qr', src: 'icons/qr.png', alt: 'Code à scanner pour ouvrir Plateau', width: 132, height: 132 }))));

    /* Données */
    page.append(section('Données', 'folder', 'sand',
      h('div', { class: 'set-row' }, h('span', null, h('b', null, 'Dossier de Plateau'), h('small', { class: 'mono' }, PATHS.data || '—')), h('button', { class: 'btn sm', disabled: !Bridge.native, onclick: () => Bridge.call('reveal', { path: PATHS.data }) }, 'Afficher')),
      h('div', { class: 'set-row' }, h('span', null, h('b', null, 'Exports PDF'), h('small', { class: 'mono' }, PATHS.exports || '—')), h('button', { class: 'btn sm', disabled: !Bridge.native, onclick: () => Bridge.call('reveal', { path: PATHS.exports }) }, 'Afficher')),
      h('div', { class: 'set-row' }, h('span', null, h('b', null, 'Sauvegarde'), h('small', null, `${DB.projects.length} projets, ${DB.wiki.length} fiches, ${DB.resources.length} ressources, ${DB.media.length} médias, ${DB.contacts.length} contacts.`)),
        h('div', { class: 'row', style: { gap: '6px' } },
          h('button', { class: 'btn sm', html: icon('download') + 'Exporter', onclick: () => Bridge.call('saveText', { filename: `plateau-sauvegarde-${isoDate(new Date())}.json`, text: JSON.stringify(DB, null, 2), type: 'application/json', folder: 'Sauvegardes' }).then((r) => toast('Sauvegarde exportée', (r && r.path) || '')) }),
          h('button', { class: 'btn sm', html: icon('upload') + 'Restaurer', onclick: () => Views.settings.restore() }))),
      h('div', { class: 'set-row' }, h('span', null, h('b', null, 'Projet d’exemple « Néons »'), h('small', null, 'Pour voir chaque outil rempli. Supprime-le quand tu n’en as plus besoin.')),
        project('p-demo-neons') ? h('button', { class: 'btn sm ghost danger', onclick: async () => { if (await confirmBox('Supprimer le projet d’exemple ?', 'Le projet « Néons » et ses dates seront retirés.')) { DB.projects = DB.projects.filter((p) => p.id !== 'p-demo-neons'); DB.events = DB.events.filter((e) => e.projectId !== 'p-demo-neons'); save(); App.rerender(); } } }, 'Supprimer')
          : h('button', { class: 'btn sm', onclick: () => { DB.projects.push(Seed.demoProject()); save(); App.rerender(); } }, 'Remettre'))));

    Bridge.call('appInfo').then((i) => page.append(h('p', { class: 'muted', style: { fontSize: '12px', textAlign: 'center', marginTop: '24px' } }, `Plateau ${i.version || ''} · ${i.native ? 'app macOS' : 'navigateur'}`))).catch(() => {});
    view.append(page);
  },

  askSecret(name, label, done) {
    const v = h('input', { class: 'input', type: 'password', autocomplete: 'off', spellcheck: false });
    const m = modal({ title: label, body: h('div', null, h('p', { class: 'muted', style: { marginTop: 0, fontSize: '13px' } }, 'Colle-la ici. Elle est confiée au Trousseau de macOS.'), v),
      foot: [h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Annuler'), h('button', { class: 'btn primary', onclick: async () => {
        const x = v.value.trim(); if (!x) return;
        try { await Bridge.call('secretSet', { name, value: x }); v.value = ''; m.close(); toast('Enregistrée dans le Trousseau'); done && done(); }
        catch (e) { toast('Impossible', e.message, 'err'); }
      } }, 'Enregistrer')] });
  },

  askPassword(done) {
    const s = DB.settings;
    const pw = h('input', { class: 'input', type: 'password', autocomplete: 'off', placeholder: 'xxxx xxxx xxxx xxxx' });
    const m = modal({ title: 'Mot de passe d’application', body: h('div', null, h('p', { class: 'muted', style: { marginTop: 0, fontSize: '13px' } }, `Pour ${s.senderEmail}. Il est confié au Trousseau de macOS ; Plateau ne le garde pas.`), pw),
      foot: [h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Annuler'), h('button', { class: 'btn primary', onclick: async () => {
        const v = pw.value.replace(/\s+/g, ''); if (!v) return;
        try { await Bridge.call('keychainSet', { account: s.senderEmail, password: v }); pw.value = ''; m.close(); toast('Enregistré dans le Trousseau'); done && done(); }
        catch (e) { toast('Impossible', e.message, 'err'); }
      } }, 'Enregistrer')] });
  },

  async restore() {
    const files = await Bridge.call('pickFiles').catch(() => []);
    const f = files && files[0]; if (!f) return;
    let text;
    try { text = Bridge.native ? await Bridge.call('readText', { path: f.path }) : await (await fetch(Bridge.urlFor(f.path))).text(); } catch (e) { toast('Lecture impossible', e.message, 'err'); return; }
    let data; try { data = JSON.parse(text); } catch { toast('Fichier invalide', 'Ce n’est pas une sauvegarde Plateau.', 'err'); return; }
    if (!data || !Array.isArray(data.projects)) { toast('Fichier invalide', 'Ce n’est pas une sauvegarde Plateau.', 'err'); return; }
    if (!(await confirmBox('Restaurer cette sauvegarde ?', `Tes données actuelles seront remplacées par celles du fichier (${data.projects.length} projets). Exporte d’abord une sauvegarde si besoin.`, 'Restaurer'))) return;
    DB = migrate(data); Sync.boot(false); save(); App.applyTheme(); App.go('#/'); toast('Sauvegarde restaurée');
  }
};

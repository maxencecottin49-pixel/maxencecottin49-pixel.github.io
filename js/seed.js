/* Plateau — contenu de départ : projet d'exemple, ressources, modèles de mails */
'use strict';

const Seed = (() => {
  const at = (days, hh = 9, mm = 0) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hh, mm, 0, 0); return isoLocal(d); };
  const day = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return isoDate(d); };

  function demoProject() {
    const p = emptyProject('Néons');
    Object.assign(p, {
      id: 'p-demo-neons', type: 'Clip', status: 'Pré-production', color: 'orange',
      client: 'Label indépendant (exemple)', director: 'Toi', producer: '',
      logline: 'Une nuit, un bar fermé, deux musiciens et une enseigne qui grésille au rythme du morceau.',
      synopsis: 'Clip de 3 min 40. Le morceau démarre dans le silence d’un bar après la fermeture. Léa accorde sa guitare, Sam règle une enseigne néon qui clignote. À chaque refrain, la lumière du bar change de température et la caméra s’approche. Final en plan-séquence sur le trottoir, sous la pluie.',
      intention: 'Image froide et contrastée, néons magenta et cyan, peaux préservées. Caméra lente, travellings latéraux, focales longues sur les refrains. Pas de coupe sur le dernier couplet.',
      format: '2,39:1 · UHD 25p', duration: '3 min 40', startDate: day(9), endDate: day(10), deliveryDate: day(30), budgetTotal: 4800
    });
    p.team = [
      { id: uid('t'), name: 'Toi', role: 'Réalisation', email: '', phone: '' },
      { id: uid('t'), name: 'Nora (exemple)', role: 'Cheffe opératrice', email: 'nora@example.com', phone: '' },
      { id: uid('t'), name: 'Malik (exemple)', role: 'Chef électro', email: 'malik@example.com', phone: '' },
      { id: uid('t'), name: 'Inès (exemple)', role: 'Ingé son / perche', email: 'ines@example.com', phone: '' },
      { id: uid('t'), name: 'Yanis (exemple)', role: 'Régie', email: 'yanis@example.com', phone: '' }
    ];
    p.locations = [
      { id: uid('l'), name: 'Bar « Le Comptoir » (exemple)', address: '12 rue de l’Exemple, Lyon', contact: 'Gérant', email: 'bar@example.com', phone: '', access: 'Accès après 23 h, parking rue derrière', notes: 'Prévoir rallonges, 2 prises 16 A disponibles' },
      { id: uid('l'), name: 'Trottoir devant le bar', address: '12 rue de l’Exemple, Lyon', contact: 'Mairie — service tournages', email: '', phone: '', access: '', notes: 'Pluie artificielle : vérifier l’évacuation' }
    ];
    p.permits = [
      { id: uid('a'), type: 'Autorisation de tournage (lieu privé)', authority: 'Propriétaire du bar', location: 'Bar « Le Comptoir »', requested: day(-6), due: day(5), status: 'Obtenue', ref: 'Convention signée', notes: '' },
      { id: uid('a'), type: 'Occupation du domaine public', authority: 'Mairie — service des tournages', location: 'Trottoir', requested: day(-3), due: day(4), status: 'Demandée', ref: '', notes: 'Relancer si pas de réponse à J-5' },
      { id: uid('a'), type: 'Assurance tournage', authority: 'Assureur', location: 'Toutes', requested: '', due: day(6), status: 'À faire', ref: '', notes: 'Matériel loué + RC' }
    ];
    const S = (scene, number, value, movement, lens, duration, description, extra = {}) => Object.assign({ id: uid('s'), scene, number, place: 'Bar', intExt: 'INT', dayNight: 'NUIT', value, angle: 'Normal', movement, lens, duration, description, sound: 'Playback', notes: '', status: 'À tourner', floorplan: '' }, extra);
    p.shots = [
      S('1', '1', 'Plan d’ensemble', 'Fixe', '24', 8, 'Le bar vide, chaises retournées, l’enseigne grésille.'),
      S('1', '2', 'Gros plan', 'Fixe', '85', 4, 'Les doigts de Léa sur les cordes.'),
      S('1', '3', 'Plan rapproché taille', 'Travelling latéral', '50', 10, 'Sam monte sur l’escabeau, règle le néon.'),
      S('2', '1', 'Plan moyen', 'Travelling avant', '35', 12, 'Premier refrain : la lumière passe au magenta.', { sound: 'Playback + son seuls' }),
      S('2', '2', 'Très gros plan', 'Fixe', '100 macro', 3, 'Le filament du néon.'),
      S('2', '3', 'Plan américain', 'Épaule', '35', 15, 'Léa et Sam face à face au comptoir.'),
      S('3', '1', 'Plan rapproché poitrine', 'Panoramique', '85', 9, 'Contrechamp sur Sam qui chante.'),
      S('4', '1', 'Plan général', 'Gimbal / Steadicam', '24', 40, 'Sortie sur le trottoir, pluie, plan-séquence final.', { place: 'Trottoir', intExt: 'EXT', sound: 'Playback + ambiance' })
    ];
    p.equipment = [
      ['Caméra', 'Boîtier cinéma (corps A)', 1, 'Perso', '', 0], ['Caméra', 'Moniteur 7" + bras magique', 1, 'Perso', '', 0], ['Caméra', 'Batteries V-mount', 6, 'Location', 'Loueur (exemple)', 60],
      ['Optiques', 'Série fixes 24 / 35 / 50 / 85', 1, 'Location', 'Loueur (exemple)', 320], ['Optiques', 'Macro 100 mm', 1, 'Perso', '', 0], ['Optiques', 'Filtres ND 0.3 → 1.2 + Black Pro-Mist 1/4', 1, 'Perso', '', 0],
      ['Lumière', 'Fresnel LED 300 W', 2, 'Location', 'Loueur (exemple)', 140], ['Lumière', 'Panneau LED bicolore', 2, 'Perso', '', 0], ['Lumière', 'Tubes LED RGB', 4, 'Location', 'Loueur (exemple)', 160], ['Lumière', 'Cadre 1,2 m + diffusion', 1, 'Perso', '', 0],
      ['Machinerie', 'Rail de travelling 4 m + chariot', 1, 'Location', 'Loueur (exemple)', 120], ['Machinerie', 'Gimbal', 1, 'Perso', '', 0], ['Machinerie', 'Pieds C-stand', 6, 'Location', 'Loueur (exemple)', 48],
      ['Son', 'Enceinte playback + câble', 1, 'Perso', '', 0], ['Son', 'Perche + micro canon', 1, 'Perso', '', 0], ['Son', 'Enregistreur 32 bits', 1, 'Perso', '', 0],
      ['Régie', 'Rallonges 16 A + multiprises', 8, 'Perso', '', 0], ['Régie', 'Machine à pluie / rampe', 1, 'Location', 'Effets (exemple)', 250], ['Régie', 'Gaffer, Molleton noir, sacs de sable', 1, 'Perso', '', 0]
    ].map(([category, name, qty, source, supplier, cost], i) => ({ id: uid('e'), category, name, qty, source, supplier, cost, checked: i < 5, notes: '' }));
    p.extras = [
      { id: uid('f'), name: 'Clara (exemple)', role: 'Cliente du bar', email: 'clara@example.com', phone: '', scenes: '1, 2', costume: 'Manteau sombre, pas de logo', callTime: '19:30', imageRights: true, convoked: true, notes: '' },
      { id: uid('f'), name: 'Hugo (exemple)', role: 'Serveur', email: 'hugo@example.com', phone: '', scenes: '2, 3', costume: 'Chemise noire', callTime: '19:30', imageRights: false, convoked: true, notes: '' },
      { id: uid('f'), name: 'Amel (exemple)', role: 'Passante sous la pluie', email: 'amel@example.com', phone: '', scenes: '4', costume: 'Imperméable clair + parapluie', callTime: '22:00', imageRights: false, convoked: false, notes: '' }
    ];
    p.convocation = { date: day(9), time: '19:30', place: 'Bar « Le Comptoir », 12 rue de l’Exemple', outfit: 'Tenues sombres, sans logo ni rayures fines', bring: 'Pièce d’identité, autorisation de droit à l’image signée', contact: 'Yanis — régie', info: 'Repas chaud prévu à 21 h. Fin estimée à 1 h.' };
    p.budget = [
      { id: uid('b'), item: 'Location matériel image & lumière', planned: 900, actual: 898 }, { id: uid('b'), item: 'Machinerie & effets (pluie)', planned: 450, actual: '' },
      { id: uid('b'), item: 'Défraiements équipe', planned: 1500, actual: '' }, { id: uid('b'), item: 'Régie & repas', planned: 400, actual: '' },
      { id: uid('b'), item: 'Assurance', planned: 250, actual: '' }, { id: uid('b'), item: 'Étalonnage & mixage', planned: 1100, actual: '' }
    ];
    p.tasks = [
      { id: uid('k'), text: 'Valider le playback définitif avec le label', done: true }, { id: uid('k'), text: 'Relancer la mairie pour le trottoir', done: false, due: day(3) },
      { id: uid('k'), text: 'Essais lumière néon + peau', done: false, due: day(6) }, { id: uid('k'), text: 'Envoyer la convocation aux figurants', done: false, due: day(4) },
      { id: uid('k'), text: 'Imprimer les autorisations de droit à l’image', done: false }
    ];
    p.inspirations = [
      { id: uid('i'), kind: 'palette', title: 'Palette néon', colors: ['#0d0f1a', '#1b2a4a', '#ff2e88', '#18e0e0', '#f2c38b'], note: 'Ombres bleu nuit, néons magenta et cyan, peaux chaudes.' },
      { id: uid('i'), kind: 'note', title: 'Références de mouvement', note: 'Travellings latéraux lents, comme une vitrine qu’on longe. Le dernier couplet en plan-séquence sans coupe.' },
      { id: uid('i'), kind: 'note', title: 'Texture', note: 'Black Pro-Mist 1/4 pour adoucir les néons. Grain fin à l’étalonnage, halation légère.' }
    ];
    p.floorplans = [{
      id: 'fp-demo-1', name: 'Bar — refrains (séq. 2)', scene: '2', width: 12, height: 8, notes: 'Caméra A sur rail, contre-jour néon derrière le comptoir.',
      items: [
        { id: uid('x'), type: 'wall', x: 6, y: 0.15, w: 12, h: 0.3, rot: 0, label: '' },
        { id: uid('x'), type: 'wall', x: 0.15, y: 4, w: 0.3, h: 8, rot: 0, label: '' },
        { id: uid('x'), type: 'window', x: 11.85, y: 4, w: 0.3, h: 3, rot: 0, label: 'Vitrine' },
        { id: uid('x'), type: 'door', x: 11.4, y: 6.6, w: 1, h: 1, rot: 180, label: 'Entrée' },
        { id: uid('x'), type: 'table', x: 5, y: 1.6, w: 5, h: 0.8, rot: 0, label: 'Comptoir' },
        { id: uid('x'), type: 'tube', x: 5, y: 0.6, w: 2.4, h: 0.2, rot: 0, label: 'Néon (champ)', color: '#ff2e88' },
        { id: uid('x'), type: 'actor', x: 4.2, y: 2.7, rot: 30, label: 'Léa' },
        { id: uid('x'), type: 'actor', x: 6, y: 2.6, rot: 150, label: 'Sam' },
        { id: uid('x'), type: 'extra', x: 8.6, y: 3.3, rot: 200, label: 'Clara' },
        { id: uid('x'), type: 'camera', x: 5, y: 6.1, rot: -90, label: 'A', focal: 35, sensor: 24.9, range: 5.5 },
        { id: uid('x'), type: 'rail', x: 5, y: 6.6, w: 4, h: 0.3, rot: 0, label: 'Rail 4 m' },
        { id: uid('x'), type: 'fresnel', x: 1.4, y: 5.8, rot: -40, label: 'Key 300 W', beam: 30, range: 4.5, color: '#ffd28a' },
        { id: uid('x'), type: 'panel', x: 9.2, y: 5.4, rot: -140, label: 'Fill bicolore', beam: 70, range: 3, color: '#bfe3ff' },
        { id: uid('x'), type: 'boom', x: 7.4, y: 4.6, rot: -120, label: 'Perche' },
        { id: uid('x'), type: 'monitor', x: 2.6, y: 7.2, w: 2.4, h: 1, rot: 0, label: 'Combo / régie' }
      ]
    }];
    p.shots.filter((s) => s.scene === '2').forEach((s) => (s.floorplan = 'fp-demo-1'));
    return p;
  }

  function demoEvents() {
    const P = 'p-demo-neons';
    return [
      { id: uid('ev'), projectId: P, title: 'Repérage technique du bar', type: 'Repérage', start: at(2, 18), end: at(2, 20), allDay: false, location: 'Bar « Le Comptoir »', notes: 'Mesurer la salle pour le plan au sol, relever les prises.', reminders: [60] },
      { id: uid('ev'), projectId: P, title: 'Essais lumière néon', type: 'Essais', start: at(6, 14), end: at(6, 18), allDay: false, location: 'Studio', notes: '', reminders: [120] },
      { id: uid('ev'), projectId: P, title: 'Tournage — jour 1 (bar)', type: 'Tournage', start: at(9, 19, 30), end: at(10, 2), allDay: false, location: 'Bar « Le Comptoir »', notes: 'Feuille de service à envoyer la veille.', reminders: [1440, 120] },
      { id: uid('ev'), projectId: P, title: 'Tournage — jour 2 (trottoir, pluie)', type: 'Tournage', start: at(10, 21), end: at(11, 1), allDay: false, location: 'Trottoir devant le bar', notes: '', reminders: [1440] },
      { id: uid('ev'), projectId: P, title: 'Étalonnage', type: 'Étalonnage', start: day(20), end: day(21), allDay: true, location: '', notes: '', reminders: [] },
      { id: uid('ev'), projectId: P, title: 'Livraison du clip', type: 'Rendu', start: day(30), end: day(30), allDay: true, location: '', notes: 'Master ProRes 422 HQ + version web H.264.', reminders: [1440] }
    ];
  }

  const R = (category, kind, title, url, note, tags = []) => ({ id: uid('r'), category, kind, title, url, note, tags, favorite: false, createdAt: new Date().toISOString() });
  function resources() {
    return [
      R('Mixage', 'link', 'EBU R128 — recommandation loudness', 'https://tech.ebu.ch/publications/r128', 'Norme de référence en Europe : −23 LUFS, true peak −1 dBTP.', ['loudness', 'diffusion']),
      R('Mixage', 'link', 'Netflix — spécifications audio (Partner Help Center)', 'https://partnerhelp.netflixstudios.com/', 'Chercher « Netflix Sound Mix Specifications » : dialogue-gated −27 LKFS.', ['livrables', 'streaming']),
      R('Mixage', 'note', 'Chaîne voix type', '', 'Coupe-bas 80–100 Hz → EQ soustractive → compresseur 3:1 lent → de-esser 5–8 kHz → limiteur de sécurité.', ['dialogue']),
      R('Colorimétrie', 'link', 'ACES Central', 'https://acescentral.com/', 'Communauté et documentation du système ACES.', ['aces', 'pipeline']),
      R('Colorimétrie', 'link', 'DaVinci Resolve — formations officielles', 'https://www.blackmagicdesign.com/products/davinciresolve/training', 'Manuels et cours gratuits (étalonnage, Fairlight, montage).', ['resolve']),
      R('Colorimétrie', 'link', 'Mixing Light', 'https://mixinglight.com/', 'Tutoriels d’étalonnage avancés (payant en partie).', ['formation']),
      R('Colorimétrie', 'link', 'Lift Gamma Gain — forum', 'https://liftgammagain.com/', 'Forum de coloristes professionnels.', ['forum']),
      R('Production', 'link', 'CNC — Centre national du cinéma', 'https://www.cnc.fr/', 'Aides, réglementation, fonds de soutien.', ['aides', 'france']),
      R('Production', 'link', 'AlphaTango — enregistrement des drones (DGAC)', 'https://alphatango.aviation-civile.gouv.fr/', 'Portail officiel pour enregistrer un drone et déclarer certaines activités.', ['drone', 'autorisation']),
      R('Production', 'note', 'Délais d’autorisation à prévoir', '', 'Domaine public : compter 2 à 4 semaines selon la ville. Monuments et transports : souvent plus. Toujours demander par écrit.', ['autorisation']),
      R('Inspiration', 'link', 'ShotDeck', 'https://shotdeck.com/', 'Base de photogrammes de films, recherche par couleur, lumière, focale.', ['photogrammes']),
      R('Inspiration', 'link', 'FilmGrab', 'https://film-grab.com/', 'Photogrammes de films, gratuit.', ['photogrammes']),
      R('Inspiration', 'link', 'Vimeo Staff Picks', 'https://vimeo.com/channels/staffpicks', 'Courts, clips et pubs sélectionnés.', ['courts-métrages']),
      R('Sons & SFX', 'link', 'Freesound', 'https://freesound.org/', 'Banque collaborative de sons. Vérifier la licence de chaque son.', ['sfx', 'gratuit']),
      R('Sons & SFX', 'link', 'BBC Sound Effects', 'https://sound-effects.bbcrewind.co.uk/', 'Archives sonores de la BBC — conditions d’usage à vérifier selon le projet.', ['sfx']),
      R('Sons & SFX', 'link', 'Pixabay — effets sonores', 'https://pixabay.com/sound-effects/', 'SFX libres de droits (licence Pixabay).', ['sfx', 'gratuit']),
      R('Image & lumière', 'note', 'Règle de l’obturateur à 180°', '', 'Vitesse ≈ 1 / (2 × cadence). 25 i/s → 1/50 s. 50 i/s → 1/100 s.', ['exposition']),
      R('Outils', 'link', 'Calculateur de profondeur de champ (DOFMaster)', 'https://www.dofmaster.com/dofjs.html', 'Hyperfocale et profondeur de champ.', ['optique']),
      ...resourcesV2()
    ];
  }
/* Ajouts v2 : banques et outils repérés dans les supports, notes réécrites */
function resourcesV2() {
  return [
    R('Musique', 'link', 'Free Music Archive', 'https://freemusicarchive.org/', 'Musiques sous licences Creative Commons. La licence change d’un morceau à l’autre : vérifier « usage commercial » et l’attribution à mettre au générique.', ['gratuit', 'creative commons']),
    R('Musique', 'link', 'Incompetech (Kevin MacLeod)', 'https://incompetech.com/music/royalty-free/', 'Énorme catalogue classé par ambiance. Gratuit avec crédit, licence payante pour s’en passer.', ['gratuit', 'attribution']),
    R('Musique', 'link', 'Auboutdufil', 'https://www.auboutdufil.com/', 'Sélection française de musiques libres, avec la licence affichée pour chaque titre.', ['gratuit', 'creative commons']),
    R('Musique', 'link', 'Jamendo Licensing', 'https://licensing.jamendo.com/', 'Licences payantes à l’unité pour un usage pro (pub, corporate, diffusion).', ['payant', 'licence']),
    R('Musique', 'link', 'Artlist', 'https://artlist.io/', 'Abonnement : musiques et SFX utilisables sur tous les projets pendant la durée de l’abonnement, réseaux et clients inclus selon la formule.', ['payant', 'abonnement']),
    R('Musique', 'note', 'Choisir la bonne musique : les 4 cas', '', 'Commerciale (Sacem) = accord des ayants droit, long et cher. Library = déclaration + facture. Commande = contrat avec le compositeur. Libre / abonnement = lire la licence et garder une preuve. Détails dans la fiche Savoir « Droits ».', ['droits']),
    R('Sons & SFX', 'link', 'Universal Soundbank', 'https://www.universal-soundbank.com/', 'Bruitages gratuits en français, classés par thème.', ['gratuit', 'sfx']),
    R('Sons & SFX', 'link', 'La Sonothèque', 'https://lasonotheque.org/', 'Bruitages enregistrés proprement, gratuits, classés par catégorie.', ['gratuit', 'sfx']),
    R('Sons & SFX', 'link', 'Krotos', 'https://www.krotosaudio.com/', 'Outils pour générer des effets (impacts, whoosh, foley) à la volée et des bibliothèques de sons.', ['sound design', 'payant']),
    R('Outils', 'link', 'TurboScribe', 'https://turboscribe.ai/', 'Transcription automatique d’interviews : pratique pour dérusher et écrire un enrobé.', ['transcription']),
    R('Outils', 'link', 'Riverside', 'https://riverside.fm/', 'Enregistrement à distance d’invités, une piste locale par personne (son et image).', ['podcast', 'à distance']),
    R('Outils', 'link', 'Zencastr', 'https://zencastr.com/', 'Enregistrement de podcast à distance, piste séparée par invité.', ['podcast', 'à distance']),
    R('Outils', 'link', 'Convertio', 'https://convertio.co/', 'Conversion rapide de fichiers (audio, vidéo, documents) sans installer de logiciel.', ['conversion']),
    R('Outils', 'note', 'Repère voix off', '', '600 mots ≈ 1 min 30 de lecture. Un papier radio tient en 1 min 30.', ['écriture', 'durée']),
    R('Production', 'link', 'Sacem — utiliser de la musique', 'https://www.sacem.fr/', 'Autorisations et déclarations pour la musique du répertoire dans une vidéo.', ['droits', 'musique'])
  ];
}

  // Anciennes versions (pour ne remplacer que les modèles jamais retouchés)
  const OLD_TPL_BODIES = {
    'tpl-convoc': 'Bonjour {{nom}},\n\nMerci de participer au tournage de « {{projet}} ».',
    'tpl-autorisation': 'Madame, Monsieur,\n\nDans le cadre de la réalisation de « {{projet}} » ({{type}}), je sollicite',
    'tpl-dossier': 'Bonjour,\n\nVoici le dossier de production à jour de « {{projet}} » (en pièce jointe).',
    'tpl-service': 'Bonjour à toutes et à tous,\n\nVoici la feuille de service de demain en pièce jointe.',
    'tpl-loueur': 'Bonjour,\n\nPouvez-vous m’établir un devis pour la liste de matériel ci-jointe'
  };
  function templates() {
    return [
      { id: 'tpl-convoc', name: 'Convocation figurants', subject: 'On tourne « {{projet}} » le {{date}} : toutes les infos',
        body: 'Salut {{nom}},\n\nSuper que tu sois de l’aventure « {{projet}} » ! Voici tout ce qu’il faut savoir pour le jour J.\n\nQuand : {{date}}, rendez-vous à {{heure}}\nOù : {{lieu}}\nTenue : {{tenue}}\nÀ prendre avec toi : {{apporter}}\nSur place, demande {{contact}}\n\n{{infos}}\n\nPetit détail administratif : tu trouveras en pièce jointe l’autorisation de droit à l’image. Tu peux la signer et me la renvoyer, ou l’apporter le jour même.\n\nSi tu as un empêchement ou une question, écris-moi sans hésiter, même la veille.\n\nÀ très vite sur le plateau !\n{{signature}}' },
      { id: 'tpl-autorisation', name: 'Demande d’autorisation de tournage', subject: 'Demande de tournage le {{date}} : « {{projet}} »',
        body: 'Bonjour,\n\nJe prépare « {{projet}} », un {{type}}, et j’aimerais beaucoup tourner quelques plans ici : {{lieu}}, le {{date}}.\n\nPour vous donner une idée concrète :\n– une petite équipe de {{equipe}} personnes ;\n– du matériel léger, sans gros éclairage ni véhicule technique ;\n– on laisse le passage libre aux piétons et on repart en laissant tout comme on l’a trouvé.\n\nJe vous joins le dossier du projet (intention, plan au sol, planning) pour que vous puissiez voir exactement ce que l’on prévoit. Je peux bien sûr adapter les horaires ou le dispositif si quelque chose vous pose problème.\n\nMerci d’avance pour votre retour, et n’hésitez pas à m’appeler si c’est plus simple.\n\nBien cordialement,\n{{signature}}' },
      { id: 'tpl-dossier', name: 'Envoi du dossier de production', subject: '« {{projet}} » : le dossier à jour',
        body: 'Hello,\n\nVoici le dossier de « {{projet}} » dans sa dernière version (en pièce jointe).\n\nCe qui a bougé depuis la dernière fois : le planning, la liste matériel et le découpage. Si vous pouvez jeter un œil en particulier à ces trois points, ça m’aiderait beaucoup.\n\nUn doute, une idée, quelque chose qui coince ? Répondez directement à ce mail, ou appelez-moi.\n\nMerci à vous, on avance bien !\n{{signature}}' },
      { id: 'tpl-service', name: 'Feuille de service', subject: 'Demain sur « {{projet}} » : rendez-vous {{heure}}',
        body: 'Hello l’équipe,\n\nLa feuille de service de demain est en pièce jointe.\n\nOn se retrouve à {{heure}} : {{lieu}}.\n{{infos}}\n\nPensez à jeter un œil à la météo et à prendre de quoi vous couvrir. En cas de retard ou de souci, prévenez-moi au plus tôt.\n\nMerci à tous, ça va être une belle journée. Bonne soirée et à demain !\n{{signature}}' },
      { id: 'tpl-loueur', name: 'Demande de devis loueur', subject: 'Devis location pour « {{projet}} » le {{date}}',
        body: 'Bonjour,\n\nJe prépare le tournage de « {{projet}} » et j’aurais besoin d’un devis pour la liste de matériel en pièce jointe, à partir du {{date}}, pour {{duree}}.\n\nSi une référence n’est pas disponible, vos suggestions d’équivalent sont les bienvenues. Et si un forfait week-end ou un retrait la veille au soir est possible, je prends aussi.\n\nMerci beaucoup, belle journée à vous,\n{{signature}}' },
      { id: 'tpl-dispo', name: 'Proposer un poste (technicien, comédien)', subject: 'Partant·e pour « {{projet}} » le {{date}} ?',
        body: 'Salut {{nom}},\n\nJe monte « {{projet}} », un {{type}}, et j’ai tout de suite pensé à toi pour le poste de {{poste}}.\n\nLe tournage est prévu le {{date}}, à {{lieu}}. Je t’envoie le dossier si ça te tente, histoire que tu voies l’univers et ce que j’ai en tête.\n\nTu serais dispo ? Dis-moi aussi tes conditions, on en parle simplement.\n\nÀ bientôt j’espère,\n{{signature}}' },
      { id: 'tpl-relance', name: 'Petite relance', subject: 'Re : « {{projet}} »',
        body: 'Bonjour,\n\nJe me permets de revenir vers vous au sujet de « {{projet}} », au cas où mon précédent message serait passé entre les mailles du filet.\n\nLe tournage approche ({{date}}) : un retour, même rapide, m’aiderait beaucoup à m’organiser.\n\nMerci d’avance et belle journée,\n{{signature}}' },
      { id: 'tpl-merci', name: 'Merci après le tournage', subject: 'Merci pour « {{projet}} » !',
        body: 'Salut {{nom}},\n\nUn grand merci pour ta présence sur « {{projet}} ». Grâce à toi, la journée s’est super bien passée, et les images sont vraiment belles.\n\nJe te tiens au courant pour la suite : montage, diffusion, et je t’envoie le film dès qu’il est prêt.\n\nAu plaisir de retravailler ensemble très vite,\n{{signature}}' }
    ];
  }
  // Met à jour les modèles fournis par Plateau, sans toucher à ceux que tu as retouchés
  function upgradeTemplates(db) {
    for (const t of templates()) {
      const cur = db.templates.find((x) => x.id === t.id);
      if (!cur) db.templates.push(t);
      else if (OLD_TPL_BODIES[t.id] && String(cur.body || '').startsWith(OLD_TPL_BODIES[t.id])) Object.assign(cur, { name: t.name, subject: t.subject, body: t.body });
    }
  }

  function contacts() {
    return [
      { id: uid('c'), name: 'Nora (exemple)', role: 'Cheffe opératrice', company: '', email: 'nora@example.com', phone: '', tags: ['Équipe'], notes: 'Préfère les séries Cooke / Atlas.' },
      { id: uid('c'), name: 'Loueur (exemple)', role: 'Location image & lumière', company: '', email: 'devis@example.com', phone: '', tags: ['Loueur'], notes: 'Retrait la veille après 16 h.' },
      { id: uid('c'), name: 'Service des tournages (exemple)', role: 'Autorisations domaine public', company: 'Mairie', email: 'tournages@example.com', phone: '', tags: ['Institution'], notes: '' }
    ];
  }

  function claudeTasks() {
    const now = new Date().toISOString();
    return [
      { id: 'ct-' + uid(), title: 'Surveiller la réponse de la mairie (trottoir, Néons)', details: 'Regarde dans mes mails si la mairie a répondu à la demande d’occupation du domaine public. Préviens-moi dès qu’il y a une réponse, et prépare une relance si rien à J-5 du tournage.', kind: 'Surveiller', frequency: 'Chaque jour', priority: 'Haute', projectId: 'p-demo-neons', due: '', closed: false, replies: [], createdAt: now, updatedAt: now },
      { id: 'ct-' + uid(), title: 'Trouver 10 SFX de pluie sur bitume', details: 'Sons libres de droits (pluie fine, averse, gouttes sur tôle). Donne-moi les liens et la licence de chacun.', kind: 'Rechercher', frequency: 'Une fois', priority: 'Normale', projectId: 'p-demo-neons', due: '', closed: false, replies: [], createdAt: now, updatedAt: now }
    ];
  }

  return {
    apply(db) {
      db.projects.push(demoProject());
      db.events.push(...demoEvents());
      db.resources.push(...resources());
      db.templates.push(...templates());
      db.contacts.push(...contacts());
      db.wiki.push(...(typeof WIKI_SEED !== 'undefined' ? WIKI_SEED.map((w) => Object.assign({ id: uid('w'), tags: [], pinned: false, updatedAt: new Date().toISOString() }, w)) : []));
    },
    demoProject, templates, upgradeTemplates, claudeTasks, resourcesV2
  };
})();

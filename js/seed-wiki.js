/* Plateau — base de savoir : fiches pratiques réécrites (sources : supports de cours sélectionnés + pratique pro).
   src = numéros des supports d'origine, ouverts depuis l'onglet « Sources » de chaque fiche. */
'use strict';
const KB_CATS = [
  { name: 'Caméra & réglages', color: 'blue', icon: 'camera' },
  { name: 'Lumière & électricité', color: 'yellow', icon: 'bulb' },
  { name: 'Colorimétrie', color: 'violet', icon: 'palette' },
  { name: 'Prise de son', color: 'green', icon: 'mic' },
  { name: 'Mixage & sound design', color: 'pink', icon: 'faders' },
  { name: 'Montage & export', color: 'orange', icon: 'layers' },
  { name: 'Tournage & plateau', color: 'lime', icon: 'clap' },
  { name: 'Production', color: 'sand', icon: 'clipboard' },
  { name: 'Écriture', color: 'orange', icon: 'edit' },
  { name: 'Droit & métier', color: 'sand', icon: 'shield' }
];

const WIKI_SEED = [
/* ───────────── Caméra & réglages ───────────── */
{ id: 'kb-expo', category: 'Caméra & réglages', pinned: true, tags: ['exposition', 'obturateur', 'ND'], src: [51, 102],
  title: 'Exposition : le triangle et la règle des 180°', body: `
Trois réglages font entrer la lumière, chacun avec un effet secondaire. On choisit d'abord l'effet voulu, puis on compense.

| Réglage | Ce qu'il fait | Effet secondaire |
|---|---|---|
| **Diaphragme** (f/1.8 → f/22) | Petit chiffre = plus de lumière | Profondeur de champ : f/1.8 = fond flou, f/11 = tout net |
| **Obturateur** (1/50…) | Durée d'exposition de chaque image | Flou de mouvement |
| **ISO / gain** | Amplifie le signal | Bruit (sauf aux ISO natifs) |

## Règle des 180°
Obturateur = **2 × la cadence** : 25 i/s → **1/50**, 50 i/s → 1/100, 24 i/s → 1/48 (ou 1/50).
C'est ce qui donne un flou de mouvement « naturel ». En plein jour, on ne ferme pas l'obturateur pour compenser : on met un **filtre ND**.

## Méthode rapide
1. Cadence fixée par le projet (25p en France).
2. Obturateur à 2× la cadence.
3. Diaphragme selon la profondeur de champ voulue.
4. ISO natif de la caméra ; ND si trop de lumière, projecteur ou ISO supérieur si pas assez.
5. Contrôle à l'oscilloscope / zébras, jamais à l'œil sur l'écran de la caméra.

## Pièges
- Lumières LED ou néons qui scintillent : rester en 1/50 sous un réseau 50 Hz.
- ISO auto, diaph auto, balance auto : à couper, l'image change entre les prises.
` },
{ id: 'kb-wb', category: 'Caméra & réglages', tags: ['balance des blancs', 'kelvin', 'log'], src: [124, 102],
  title: 'Balance des blancs, profils et formats d\'enregistrement', body: `
## Températures de référence
| Source | Kelvin |
|---|---|
| Bougie / tungstène domestique | 1 900 – 2 700 K |
| Fluocompacte chaude | ≈ 2 700 K |
| Projecteur tungstène | **3 200 K** |
| LED « blanc neutre » | ≈ 4 000 K |
| Jour / soleil | **5 500 – 5 600 K** |
| Ciel couvert, ombre | 6 500 – 8 000 K |

- **Toujours en manuel** sur un tournage : en auto, la teinte dérive d'un plan à l'autre.
- En multicaméra, régler toutes les caméras sur la même valeur, puis vérifier avec une charte (carte grise ou ColorChecker) filmée en début de séquence : elle sert aussi à l'étalonnage.
- Balance des noirs : à faire au démarrage sur les caméras qui la proposent.

## Profil d'image
- **LOG** (S-Log3, C-Log, V-Log…) : plage dynamique maximale, image grise à l'écran, étalonnage obligatoire. Exposer un peu plus clair que « joli » (+1 stop souvent).
- Profil neutre / flat si on n'a pas le temps d'étalonner.
- Pour le direct ou une livraison rapide : profil Rec.709 propre, réglé pareil sur toutes les caméras.

## Format
- **10 bits 4:2:2** dès que possible : bien plus de marge en étalonnage que le 8 bits 4:2:0.
- Deux cartes en double enregistrement si la caméra le permet, deux batteries minimum.
` },
{ id: 'kb-focus', category: 'Caméra & réglages', tags: ['mise au point', 'profondeur de champ', 'hyperfocale'], src: [130, 128],
  title: 'Mise au point, profondeur de champ et hyperfocale', body: `
## Ce qui joue sur la profondeur de champ
- **Ouverture** : plus elle est grande (f/1.4), plus la zone nette est fine.
- **Distance de mise au point** : plus le sujet est loin, plus la zone nette s'étend.
- **Focale** : à cadrage égal, l'effet de la focale est faible ; c'est surtout la distance qui compte.
- **Taille du capteur** : plein format = flou plus facile à obtenir qu'en APS-C ou Super 35.

## Hyperfocale
Distance de mise au point à partir de laquelle tout est net jusqu'à l'infini (et dès la moitié de cette distance).

**H ≈ f² ÷ (N × c)**, avec f la focale en mm, N l'ouverture, c le cercle de confusion (≈ 0,03 mm en plein format, 0,02 mm en APS-C/S35).

Exemple : 35 mm à f/8 en plein format → 35² ÷ (8 × 0,03) ≈ 5,1 m. Net de 2,5 m à l'infini.

## Autofocus ou manuel
- AF à détection de phase + suivi visage/œil : fiable en interview, en gimbal, en solo.
- L'AF décroche dans le noir et sur les surfaces unies.
- En fiction : mise au point manuelle avec follow focus, repères au sol, et un pointeur dédié si possible.
- Aides : **peaking**, zoom de vérification, moniteur externe.
` },
{ id: 'kb-cadence', category: 'Caméra & réglages', tags: ['fps', 'cadence', 'résolution', 'ralenti'], src: [95],
  title: 'Cadence et résolution : quoi choisir', body: `
| Cadence | Usage |
|---|---|
| **25p** | Standard en France / Europe (télé, web), lié au secteur 50 Hz |
| 24p | Cinéma, rendu « film » (attention au scintillement des lumières en 50 Hz) |
| 50p | Sport, mouvements rapides, ou ralenti ×2 en timeline 25p |
| 100 / 120p | Ralenti ×4 / ×5 en timeline 25p |
| 29,97 / 59,94 | Amérique du Nord, Japon : à éviter en Europe |

- Tourner un ralenti = tourner à une cadence multiple de celle de la timeline, puis l'**interpréter** à 25 i/s (pas de « vitesse » dans le logiciel).
- Ne jamais mélanger 25 et 29,97 dans une timeline sans conversion : saccades.
- Résolution : tourner en UHD (3840×2160) laisse de la marge pour recadrer ou stabiliser dans un master HD.
- Format vertical (réseaux sociaux) : 1080×1920, à décider **avant** le tournage pour cadrer en conséquence.
` },
{ id: 'kb-fx6', category: 'Caméra & réglages', tags: ['Sony', 'FX6', 'multicam'], src: [245, 244],
  title: 'Sony FX6 : l\'essentiel', body: `
- Capteur plein format 10,2 Mpx, monture E.
- **Deux ISO natifs : 800 et 12 800.** Rester sur l'un des deux pour une image propre.
- Plage dynamique annoncée 15+ stops (12 à 13 réellement exploitables).
- Enregistrement 4K DCI jusqu'à 60p, Full HD jusqu'à 240 i/s (ralentis, qualité moindre).
- Codecs XAVC-I (intra, lourd, idéal étalonnage), XAVC-L (plus léger), HEVC. Jusqu'à 600 Mb/s : cartes CFexpress A rapides.
- ND variable électronique intégré : c'est lui qui règle l'exposition, pas l'obturateur.

## En multicaméra (plateau, direct)
- Même profil image, même balance (en Kelvin), même obturateur (1/50) et même ISO sur toutes les caméras.
- Sortie **SDI** vers le mélangeur ; pas de tally ni d'ordres par le SDI sur la FX6 → prévoir l'interphonie.
- Timecode commun (jam sync ou générateur) pour resynchroniser les sources isolées au montage.
- La documentation complète du constructeur est dans les sources de cette fiche.
` },
{ id: 'kb-cadrage', category: 'Caméra & réglages', tags: ['cadrage', 'mouvements', 'composition'], src: [128, 129, 122],
  title: 'Cadrage et mouvements de caméra : intentions', body: `
## Composition
- **Règle des tiers** : poser les yeux ou le sujet sur les lignes et intersections.
- Remplir le cadre : savoir ce que le spectateur doit regarder.
- Lignes directrices, profondeur (premier plan / arrière-plan), point de vue.
- Le hors-champ raconte aussi : ce qu'on ne montre pas est un choix.

## Angles
Plongée = écrase, fragilise. Contre-plongée = grandit, impose. Hauteur des yeux = neutre.

## Mouvements et ce qu'ils racontent
| Mouvement | Effet |
|---|---|
| Panoramique | Suivre, décrire, relier deux personnages ; *whip pan* pour une transition |
| Travelling avant | Entrer dans l'action, s'approcher d'une émotion |
| Travelling arrière | Détacher du sujet, révéler le décor |
| Travelling latéral / de suivi | Accompagner un déplacement |
| Circulaire | Donner de l'importance au sujet |
| Vertical (grue) | Ouvrir ou conclure une séquence |
| Zoom | Mouvement optique, sans déplacement : effet plus « regard » que « présence » |
| Travelling compensé | Vertigo : le fond bouge, le sujet reste |
| Épaule | Tension, réalisme, urgence |

## Outils légers
Gimbal pour les mouvements fluides, slider pour les petits travellings, trépied avec bonne tête fluide pour les panoramiques.
` },

/* ───────────── Lumière & électricité ───────────── */
{ id: 'kb-elec', category: 'Lumière & électricité', pinned: true, tags: ['sécurité', 'puissance', 'rallonge'], src: [159],
  title: 'Électricité en tournage : bilan de puissance', body: `
## Avant de brancher
- Prise protégée par un **différentiel** (30 mA). En cas de doute, passer par un coffret de distribution protégé.
- Rallonges et multiprises **norme NF**, étanches en extérieur.
- Repérer le tableau électrique et ce que chaque disjoncteur alimente.

## Bilan de puissance
Additionner les watts par ligne et comparer à la capacité :
- Prise domestique 16 A ≈ **3 500 W** max (viser 3 000 W).
- Rallonge 1,5 mm² : ≈ **1 100 W enroulée**, ≈ 3 200 W **déroulée**. Toujours dérouler complètement : enroulée, elle chauffe.
- Exemple : 3 × 300 W + 1 × 500 W = 1 400 W → trop pour une rallonge enroulée.

## Règles de plateau
- Répartir lumières, régie et caméras sur des lignes différentes.
- Câbles scotchés (gaffer) ou sous passe-câbles dans les zones de passage.
- Ne jamais toucher un projecteur chaud sans gants ; laisser refroidir avant de ranger.
- Lieu avec un seul disjoncteur : privilégier des LED basse consommation et des batteries.
` },
{ id: 'kb-lumiere', category: 'Lumière & électricité', tags: ['3 points', 'interview', 'studio'], src: [102, 75],
  title: 'Éclairer une interview et un plateau', body: `
## Schéma 3 points
1. **Key** (principale) : à 30–45° du sujet, un peu au-dessus des yeux, diffusée (softbox).
2. **Fill** (débouchage) : de l'autre côté, plus faible (réflecteur ou panneau LED), règle le contraste.
3. **Back / contre** : derrière, en hauteur, détache le sujet du fond.
Ajouter une lumière de **fond** pour donner de la profondeur.

## Interview face caméra (format réseaux sociaux)
Éclairage uniforme et lumineux : softbox en key, LED en fill, réflecteur ; fond coloré ou décor travaillé selon la DA.

## Plateau multicaméra
- La lumière doit fonctionner **pour tous les axes** : on éclaire l'espace, pas une seule caméra.
- Éviter les ombres dures sur les visages vus de profil par les autres caméras.
- Même température de couleur sur toutes les sources (gélatines si mélange jour / tungstène).
- Obturation 1/50 sous un réseau 50 Hz pour éviter le scintillement.

## Lieu avec baie vitrée
La lumière du jour change pendant la matinée : soit la bloquer (borniol, rideaux), soit s'aligner dessus à 5 600 K et gérer les reflets.
` },

/* ───────────── Colorimétrie ───────────── */
{ id: 'kb-grade', category: 'Colorimétrie', pinned: true, tags: ['Resolve', 'nodes', 'scopes'], src: [106, 110, 246],
  title: 'Méthode d\'étalonnage dans Resolve', body: `
**On corrige avant de styliser.** Un look posé sur une image mal exposée ne tient pas.

## Ordre de travail
1. Correction technique (exposition, balance)
2. Raccord des plans entre eux
3. Look créatif
4. Secondaires (peau, ciel, éléments précis)
5. Finitions (texture, grain, netteté)

## Arbre de nodes type (à nommer)
1. Réduction de bruit (si besoin, en premier)
2. Balance / exposition
3. Contraste global (avec le pivot)
4. Balance chromatique fine
5. Look
6. Secondaires
7. Grain / texture
8. Transformation de sortie (si gestion couleur)

## Lire les scopes (cible Rec.709)
| Zone | Valeur visée |
|---|---|
| Noirs | 0 – 5 % |
| Peau | 45 – 65 % |
| Blancs | 90 – 95 % |
- **Waveform** pour l'exposition, **Parade RVB** pour la neutralité (les trois canaux alignés sur un blanc ou un gris), **Vectorscope** pour la saturation et la ligne de chair.
- Lift = ombres, Gamma = tons moyens, Gain = hautes lumières, Offset = tout.

## Raccorder les plans
Choisir un plan de référence, comparer en split-screen, corriger la **luminance d'abord**, la chroma ensuite. Toujours scopes + œil.

## Peau
Indicateur de teinte chair au vectorscope, qualifier léger, Hue vs Hue si elle dérive, ne jamais sursaturer.

## Avant export
Niveaux légaux, gamut, scintillement, vérification plein écran. Sauvegarder les stills et versions (Scene01_Shot03_LookA).
` },
{ id: 'kb-looks', category: 'Colorimétrie', tags: ['look', 'teal orange', 'courbes'], src: [110, 246],
  title: 'Recettes de looks', body: `
Base commune : balance → contraste → couleurs globales, puis le look.

| Look | Nodes après la correction |
|---|---|
| **Ciné doux** | Look en split-toning (ombres légèrement bleues, hautes lumières chaudes) → vignette |
| **Teal & orange** | Préparation chroma → teal/orange → protection de la peau (qualifier) → vignette |
| **Film** | Courbe « film » (noirs levés, hautes adoucies) → colorimétrie film → glow / halation → grain → vignette |
| **Interview / peau** | Contraste doux → peau → fond en parallèle (Outside node) → look léger → vignette |

## Courbes utiles
- **S légère** en luma : plus de contraste sans écraser les noirs ni brûler les blancs.
- Courbe bleue : retirer un peu de bleu dans les ombres pour réchauffer, en ajouter dans les hautes pour refroidir.
- Désaturer les basses lumières pour un rendu plus propre.

## Masques
Vignette, assombrir un bord, éclairer un visage, changer la couleur d'un élément : toujours avec un suivi (tracker) si le plan bouge.

## Dosage
Un look se juge sur la séquence entière, pas sur un plan isolé. Revenir dessus le lendemain.
` },
{ id: 'kb-lut', category: 'Colorimétrie', tags: ['LUT', 'PowerGrade', 'HDR', 'HLG'], src: [121, 168, 110],
  title: 'Gestion couleur, LUTs, PowerGrades et HDR', body: `
## Réglage du projet
- Timeline **Rec.709 Gamma 2.4** pour une diffusion SDR classique.
- DaVinci YRGB (manuel) ou **Color Managed** ; pour travailler du LOG proprement : DaVinci Wide Gamut / Intermediate comme espace de travail, sortie Rec.709.

## LUTs
- Fichiers .cube à placer dans le dossier LUT (Project Settings → Color Management → *Open LUT Folder*), puis *Update Lists*.
- Une LUT technique (LOG → Rec.709) ≠ une LUT créative.
- Toujours **corriger avant** d'appliquer une LUT créative, et la **doser** : onglet Key du node → *Key Output Gain* entre 0,3 et 0,7.

## PowerGrades
Un étalonnage complet sauvegardé (nodes + réglages), dans Gallery → PowerGrade. Plus souple qu'une LUT : on garde la logique et on ajuste. Faire sa bibliothèque de bases (interview, extérieur jour, nuit…).

## HDR et HLG
- Les iPhone et certaines caméras tournent en **HLG** : activer la prise en charge HLG dans le projet, ou convertir vers Rec.709 avec un node de transformation d'espace colorimétrique en entrée.
- Un master HDR demande un écran HDR calibré (400 à 1 000 nits) et une sortie vidéo dédiée : sinon, livrer en SDR.
` },

/* ───────────── Prise de son ───────────── */
{ id: 'kb-son-plateau', category: 'Prise de son', pinned: true, tags: ['perche', 'HF', 'niveaux', 'multipiste'], src: [131, 37, 133],
  title: 'Prise de son plateau : la méthode', body: `
**Une image moyenne passe, un son mauvais non.** La post-production ne répare pas tout.

## Hiérarchie des micros
- **Perche** = source principale (rendu naturel, cohérent avec l'image). Micro canon en extérieur, hypercardio en intérieur.
- **HF / cravate** = sécurité et continuité (plans larges, mouvements). Plus de frottements, d'interférences et de coloration.
- Les deux en même temps, chacun sur sa piste.

## Enregistreur
- **WAV BWF 48 kHz / 24 bits**, jamais de MP3.
- **1 source = 1 piste** (+ un mix stéréo de sécurité). Pas de fichier « tout collé ».
- Nommer les pistes (Perche, HF1-Léa…).

## Niveaux
- Niveau moyen entre **−20 et −12 dBFS**, crêtes vers −10 / −6 dBFS.
- Trop bas = souffle, trop haut = saturation irréversible. Prévoir un limiteur sur les cris.

## HF
Scanner les fréquences avant chaque tournage. Poser la capsule sur le sternum, câble tenu par une boucle anti-traction, scotch médical, attention aux frottements de tissus synthétiques.

## Codes plateau
« Silence plateau » → « Moteur » → « Ça tourne » (image) → « Son ? » → « Ça tourne » (son) → clap → « Action ». Toujours écouter **au casque**.

## Avant de valider une prise
Souffle, larsen, frottements, perche hors axe, bruits parasites (avion, frigo, clim), désynchronisation. Enregistrer 30 s de **son seul** (ambiance du lieu) à chaque décor.

## Après
Sauvegarde 3-2-1 (3 copies, 2 supports, 1 ailleurs), nommage cohérent, rapport son.
` },
{ id: 'kb-numerique', category: 'Prise de son', tags: ['échantillonnage', 'bits', 'dBFS'], src: [50, 62],
  title: 'Audio numérique : les bases utiles', body: `
- **Fréquence d'échantillonnage** : nombre de mesures par seconde. 48 kHz = standard vidéo (44,1 kHz = musique / CD). Elle fixe l'aigu maximal reproduit (la moitié : 24 kHz).
- **Profondeur de bits** : précision de chaque mesure, donc la plage dynamique. 16 bits ≈ 96 dB, **24 bits ≈ 144 dB** → plus de marge, on peut enregistrer plus bas sans souffle.
- **dBFS** : niveau par rapport au maximum numérique (0 dBFS). Au-dessus : écrêtage, perdu.
- **LUFS** : volume perçu moyen, sert aux normes de diffusion (voir la fiche loudness).
- Fréquences : 20 Hz – 20 kHz audibles ; graves à gauche du spectre, aigus à droite.
- Le son voyage à ≈ 340 m/s : à 34 m, 1/10 s de décalage avec l'image.
` },
{ id: 'kb-podcast', category: 'Prise de son', tags: ['podcast', 'radio', 'micro-trottoir', 'enregistreur'], src: [239, 240, 253, 221, 249, 242],
  title: 'Podcast et radio : matériel et formats', body: `
## Matériel
| Besoin | Outil |
|---|---|
| Terrain petit budget | Enregistreur de poche à micros intégrés (type Tascam DR-05X) |
| Interview de qualité | Zoom H4n / H6 + micros XLR |
| Studio mobile, plusieurs voix | Rodecaster (4 micros, 4 casques) |
| Voix seule sur ordinateur | Micro USB (Rode NT-USB) |
| Voix en studio | Micro dynamique type Sennheiser e835 / SM58 : peu sensible à la pièce |
Cartes : Zoom H4n limité à 32 Go (SD/SDHC) ; Rodecaster en microSD UHS-I 64–256 Go.

## Formats radio
- **Papier** : texte lu, 1 min 30 max, répond aux 5W, pyramide inversée (l'essentiel d'abord).
- **Son** : extrait d'interview ou de témoignage.
- **Enrobé** : script écrit autour de plusieurs sons. Méthode : questions → interview → isoler et classer les sons → écrire autour → enregistrer sa voix → bout-à-bout → musique → normaliser.
- **Micro-trottoir** : une question principale + 2 ou 3 relances ; laisser finir, ne pas parler en même temps, toujours au casque, jamais dans le rouge ; garder 4 à 6 réponses contrastées.

## Repères
- **600 mots ≈ 1 min 30** de voix.
- Enregistrer à distance : Zencastr, Riverside, Squadcast (une piste par invité).
- Livrer : identité sonore (générique début/fin), vignette carrée, texte de présentation de 6 à 10 phrases, teaser de 1 à 2 min.
` },

/* ───────────── Mixage & sound design ───────────── */
{ id: 'kb-loudness', category: 'Mixage & sound design', pinned: true, tags: ['LUFS', 'EBU R128', 'normes'], src: [88, 170, 83],
  title: 'Loudness : les normes à viser', body: `
**dBFS** = niveau instantané (sert à éviter l'écrêtage). **LUFS** = volume perçu sur la durée (sert à la diffusion). On mixe à l'oreille, on vérifie au loudness-mètre.

| Diffusion | Intégré | True peak |
|---|---|---|
| Télévision France / Europe (**EBU R128**) | **−23 LUFS** (±0,5) | ≤ −1 dBTP |
| YouTube, Spotify (normalisation) | ≈ −14 LUFS | ≤ −1 dBTP |
| Podcast (Apple, la plupart des plateformes) | −16 LUFS | ≤ −1 dBTP |
| Instagram / TikTok | −14 à −12 LUFS | ≤ −1 dBTP |
| Netflix | −27 LUFS mesuré sur les dialogues (±2) | ≤ −2 dBTP |

- Mesurer sur **tout le programme** (intégré), pas sur un extrait.
- Un mix trop fort sera baissé par la plateforme : il perd alors sa dynamique pour rien.
- Dans Fairlight : Loudness meter sur le bus principal, et normalisation possible à l'export.
` },
{ id: 'kb-eq', category: 'Mixage & sound design', tags: ['EQ', 'égaliseur', 'voix'], src: [88, 257, 170],
  title: 'Égalisation : réglages de départ par élément', body: `
Couper d'abord, booster ensuite, et peu. Comparer avec / sans (bypass) à volume égal.

## Voix / dialogues
| Bande | Fréquence | Action |
|---|---|---|
| Coupe-bas | 80 – 100 Hz | Retire grondements et manipulations |
| Cloche | 200 – 300 Hz | −2 à −4 dB si la voix est « boueuse » |
| Cloche | 2 – 4 kHz | +2 à +3 dB pour l'intelligibilité / présence |
| Plateau aigu | ≈ 10 kHz | +1 à +2 dB pour l'air (brillance) |
Voix féminines : présence plutôt vers 3,5 – 6 kHz.

## Musique (sous une voix)
Coupe-bas 30 – 40 Hz ; −1 à −2 dB vers 2 – 4 kHz pour laisser la place à la voix ; −2 dB vers 200 – 400 Hz si conflit.

## SFX / impacts
Plateau grave 60 – 80 Hz pour la puissance, +2 à +4 dB vers 1 – 3 kHz pour la définition.

## Ambiances
Atténuer la zone de la voix, ou mieux : EQ dynamique / sidechain déclenché par le dialogue.

## Nettoyer
Repérer à l'écoute (et à l'analyseur de spectre) la fréquence gênante : cloche étroite, boost fort, balayer jusqu'à l'entendre ressortir, puis la creuser.
` },
{ id: 'kb-compresseur', category: 'Mixage & sound design', tags: ['compression', 'dynamique'], src: [256, 88],
  title: 'Compresseur : comprendre les réglages', body: `
Le compresseur **réduit l'écart** entre les passages faibles et forts. Seul ce qui dépasse le seuil est atténué.

| Réglage | Rôle | Départ voix |
|---|---|---|
| **Threshold** (seuil) | Niveau à partir duquel il agit | Réglé pour 3 – 6 dB de réduction sur les passages forts |
| **Ratio** | Force de la réduction (4:1 = 4 dB au-dessus du seuil → 1 dB) | 2:1 à 4:1 |
| **Attack** | Vitesse de réaction | 5 – 20 ms (plus lent = garde les attaques) |
| **Release** | Vitesse de relâchement | 50 – 150 ms |
| **Make-up gain** | Remonte le niveau perdu | Égaliser le volume perçu avec / sans |

- Bande-annonce, pub : compression plus franche (impact constant).
- Fiction : compression légère, la dynamique fait partie du récit.
- Un **limiteur** en fin de chaîne protège les crêtes (plafond −1 dBTP).
- Attention : +6 dB de gain ≈ volume perçu presque doublé. Comparer toujours à volume égal.
` },
{ id: 'kb-mix-methode', category: 'Mixage & sound design', tags: ['Fairlight', 'méthode', 'stems'], src: [170, 58, 83, 112],
  title: 'Méthode de mixage (Fairlight)', body: `
## 1. Préparer la session
- Projet en **48 kHz / 24 bits**.
- Pistes séparées et colorées : **Dialogues / Musique / Ambiances / SFX** (+ voix off).
- Routing simple : chaque famille vers un bus, puis le bus principal.

## 2. Monter le son
Choisir les meilleures prises, nettoyer les dialogues (respirations, clics), synchroniser, poser ambiances et effets, fondus de 5 à 10 images sur chaque coupe.

## 3. Mixer
1. **Dialogue d'abord** : homogénéiser le gain, coupe-bas, EQ corrective, compression légère, réduction de bruit si besoin. C'est la référence.
2. Musique et ambiances **sous** la voix (automation ou ducking).
3. SFX pour ponctuer.
4. Spatialisation : panoramique cohérent avec l'image, continuité entre les plans.
5. Automation pour les variations ; pas de sauts de niveau aux coupes.

## 4. Contrôler et exporter
- Loudness intégré conforme à la diffusion, true peak ≤ −1 dBTP.
- Écoute au casque **et** sur enceintes, puis sur un téléphone.
- Exporter le master stéréo + les **stems** (dialogues, musique, effets) pour pouvoir corriger plus tard.
` },
{ id: 'kb-sounddesign', category: 'Mixage & sound design', tags: ['sound design', 'habillage', 'spotting'], src: [259, 87, 20, 28],
  title: 'Sound design et habillage sonore', body: `
**Chaque son doit avoir une fonction** : informer, situer, rythmer, appuyer une action, créer une émotion ou faire une transition. Ajouter plus de sons n'améliore rien.

## Méthode
1. Regarder le montage et écrire une **intention sonore** : que doit ressentir le spectateur ?
2. **Spotting** : relever au timecode chaque besoin (ambiances, effets, musique) dans une feuille de repérage.
3. Construire : ambiances continues sous les coupes, effets synchrones, transitions (whoosh, riser, impact).
4. Hiérarchiser au mixage pour garder la lisibilité.

## Vocabulaire d'habillage
- **Jingle** : courte séquence musicale d'ouverture ou de fin.
- **Virgule** : jingle très court entre deux sujets.
- **Tapis** : musique à faible niveau sous une voix.
- **SFX** : bruitages ponctuels. **Ambiance** : fond continu qui situe le lieu.

## Bande-annonce et pub
Musique pilier, dynamique compressée, « hits » et silences pour structurer le rythme.

## Erreurs fréquentes
Surcharge, musique qui couvre la voix, sons sans rapport avec l'image, ruptures d'ambiance aux coupes.

Outils : Krotos Studio pour générer des effets, banque de sons intégrée à Resolve (à installer depuis la page Fairlight).
` },

/* ───────────── Montage & export ───────────── */
{ id: 'kb-projet-resolve', category: 'Montage & export', pinned: true, tags: ['Resolve', 'organisation', 'proxys', 'ingest'], src: [167, 38, 133],
  title: 'Préparer un projet de montage proprement', body: `
## Ingest (avant tout)
- Copier les cartes avec vérification (checksum), **jamais** monter depuis la carte.
- Sauvegarde **3-2-1** : 3 copies, 2 supports différents, 1 hors du lieu.
- Arborescence normée : \`PROJET/01_RUSHES/JOUR1/CAM_A\`, \`02_SON\`, \`03_MUSIQUES\`, \`04_GRAPHISMES\`, \`05_EXPORTS\`.
- Nom de projet : \`CLIENT_Titre_v01\`.

## Paramètres du projet
- Résolution et cadence **identiques aux rushes** (1920×1080 ou UHD, 25p).
- Audio **48 kHz / 24 bits**.
- Prise en charge HLG si rushes de téléphone.
- **Proxys** (DNxHR SQ ou ProRes Proxy) pour les fichiers lourds (RAW, 4K, H.265).

## Organisation
- Chutiers par jour / caméra / séquence, smart bins et mots-clés.
- Synchroniser son et image (clap ou forme d'onde) avant de monter.
- Ne jamais déplacer les fichiers sources après import : liens perdus.

## Livrer
Projet (.drp), master haute qualité, version web.
` },
{ id: 'kb-grammaire', category: 'Montage & export', tags: ['raccords', 'rythme', 'styles'], src: [166, 94],
  title: 'Grammaire du montage : raccords, rythme, styles', body: `
## Raccords
- **Dans le mouvement** : couper pendant l'action, qui continue au même rythme dans le plan suivant.
- **Dans l'axe** : même direction de caméra, valeur différente (plan large → plan serré).
- **Regard** : si A regarde à droite, B regarde à gauche (et la règle des 180° est respectée).

## Rythme
- Interne (l'action dans le plan) et externe (la durée des plans).
- Raccourcir progressivement les plans fait monter la tension ; les laisser durer installe le malaise ou la mélancolie.
- Couper tout ce qui n'apporte rien : on entre tard dans une scène, on en sort tôt.

## Styles
| Style | Principe | Effet |
|---|---|---|
| Alterné | Plusieurs angles d'une même action, raccords invisibles | Immersion |
| Parallèle | Deux actions éloignées dans l'espace ou le temps | Comparaison, suspense |
| Split screen | Plusieurs images à la fois | Simultanéité, montage visible |
| Jump cut | Coupe dans un même plan | Rythme, rupture (interviews web) |

## Formats web type interview
Jump cuts de 1 à 2 s par réponse, plan poitrine fixe, habillage graphique, son stable malgré les coupes.
` },
{ id: 'kb-export', category: 'Montage & export', pinned: true, tags: ['export', 'codec', 'livrables'], src: [14, 241, 38],
  title: 'Exports : master et versions de diffusion', body: `
Toujours **deux fichiers** : un master haute qualité (archive, retouches) et une version compressée pour la diffusion.

| Destination | Conteneur / codec | Audio |
|---|---|---|
| **Master** | MOV ProRes 422 HQ (ou DNxHR HQ) | PCM 48 kHz / 24 bits |
| YouTube / Vimeo | MP4 H.264 (ou H.265), 1080p 15–20 Mb/s, UHD 40–50 Mb/s | AAC 48 kHz 320 kb/s |
| Réseaux sociaux | MP4 H.264, 1080×1920 en vertical | AAC 48 kHz |
| Télé | MXF (XDCAM HD 50 / spécifications de la chaîne) | PCM, −23 LUFS |
| Cinéma | DCP | 5.1 ou stéréo |

## Spot ou programme court, cahier des charges courant
1920×1080, 16:9, H.264 .mp4, AAC stéréo 48 kHz, nom normé (\`Nom_Prenom_Projet_Titre.mp4\`).

## Contrôle avant envoi
Visionnage intégral, niveaux image légaux, loudness, pas de plan noir ou de média manquant, titres relus, bonne durée.
` },
{ id: 'kb-premiere', category: 'Montage & export', tags: ['Premiere', 'fond vert', 'titrage', 'sous-titres'], src: [238, 258, 23, 24],
  title: 'Premiere Pro : incrustation, titrage, sous-titres', body: `
## Fond vert
1. Effet **Ultra Key**, pipette sur le vert.
2. Mode Matte pour voir le masque : le sujet doit être blanc plein, le fond noir plein.
3. Affiner : choke, softness, suppression du débordement vert (spill).
4. Garbage matte (masque) pour retirer les bords du fond.
Au tournage : fond éclairé uniformément et séparément du sujet, sujet loin du fond, pas de vert sur les costumes.

## Suivi de masque
Créer un masque sur l'effet (flou, correction) → *Suivre le masque* vers l'avant : idéal pour flouter un logo ou éclairer un visage.

## Titrage
Outil texte + panneau Propriétés ; effets utiles : échelle + flou directionnel, glow, séquence imbriquée.
Modèles **MOGRT** pour des génériques animés réutilisables.
Lisibilité : police simple, contraste suffisant, 2 – 3 s minimum à l'écran.

## Sous-titres automatiques
Onglet Texte → Transcrire → Créer des sous-titres depuis la transcription → définir le style → relire.

## Dérush efficace
Points In / Out et insertion au clavier ; personnaliser ses raccourcis.
` },

/* ───────────── Tournage & plateau ───────────── */
{ id: 'kb-plateau', category: 'Tournage & plateau', pinned: true, tags: ['organisation', 'équipe', 'feuille de service'], src: [105, 250, 251],
  title: 'Organiser un plateau', body: `
> On ne gagne pas de temps sur un tournage, on en économise avant.

## Rôles (un rôle non attribué = une tâche que personne ne fait)
Réalisation · 1er assistant (timing, plateau) · Direction de production (budget, logistique) · Chef opérateur (cadre, lumière) · Cadreur · Chef électro · Son · Déco · Régie (lieux, sécurité) · HMC · Scripte.
Sur une petite équipe : 2 rôles maximum par personne.

## La veille
Feuille de service envoyée, matériel testé et chargé (batteries, cartes vides), autorisations imprimées, plan d'accès.

## Rétroplanning d'une matinée de plateau (exemple 8h00–12h30)
| Heure | Étape |
|---|---|
| 8h00 – 9h30 | Arrivée technique, déchargement, décor, lumière, caméras, câblage |
| 9h30 – 10h15 | Balances son, réglages cadre et lumière, test habillage |
| 10h15 – 10h45 | Arrivée des talents, HMC, pose des HF, briefing |
| 10h45 – 11h00 | Marge de sécurité |
| 11h00 – 11h30 | Répétition |
| 11h30 – 12h00 | Tournage / direct |
| 12h00 – 12h30 | Démontage, remise en état |

Convoquer **au plus juste** : technique d'abord, talents au plus près de leur passage. Garder une marge.

## Pendant
Une seule personne donne les tops. Silence et sécurité annoncés. Plan B pour chaque imprévu (talent en retard, batterie, pluie).

## Wrap
Inventaire matériel, sauvegarde des cartes avant de les formater, lieu rendu propre, rapport de tournage.
` },
{ id: 'kb-direct', category: 'Tournage & plateau', tags: ['direct', 'ATEM', 'HyperDeck', 'streaming', 'régie'], src: [261, 262, 265, 222],
  title: 'Régie multicaméra en direct (ATEM, HyperDeck, OBS)', body: `
**En direct on ne refait pas** : une seule conduite fait foi, tout est testé avant.

## Câblage
- Caméras en **SDI** vers les entrées 1 à 5 du mélangeur.
- **HyperDeck** : sortie A (fill) → entrée 7, sortie B (key) → entrée 8 pour les habillages animés.
- Réseau : switch Gigabit, câbles Cat6, **IP fixes dans la même plage** pour piloter ATEM et HyperDeck depuis les ordinateurs.
- Programme enregistré sur HyperDeck, flux vers **OBS** pour le streaming, sources isolées sur les cartes des caméras (timecode commun).

## Habillages
- Images fixes : PNG avec alpha en 1920×1080 dans le media pool de l'ATEM.
- Animations : ProRes 4444 avec alpha sur l'HyperDeck, incrusté en **DSK** (downstream key) en mode *prémultiplié*.

## Macros
Enregistrer une suite d'actions (lancer l'HyperDeck, passer en DSK, changer de caméra, pauses) pour la déclencher en un bouton. Les tester pendant la répétition.

## Communication
Interphonie entre réalisation, cadreurs et plateau (les caméras ne reçoivent pas forcément le tally). Le réalisateur annonce : « Prépare la 2… envoie la 2 ».

## Avant le direct
Tester liaisons SDI, interphonie, habillages chargés, enregistrement, débit réseau du stream (vérifié au repérage), répétition chronométrée avec les ordres de régie.

## Après
Reprendre le programme au montage en remplaçant les plans ratés par les sources isolées, puis mixage et loudness.
` },
{ id: 'kb-rushes', category: 'Tournage & plateau', tags: ['sauvegarde', 'DIT', 'nommage'], src: [133, 38],
  title: 'Gestion des rushes sur le tournage', body: `
## Les trois risques
Perte de données, nommage incohérent, versions confondues.

## Règles
- **3-2-1** : 3 copies, sur 2 supports différents, dont 1 hors du lieu.
- Copier avec vérification (somme de contrôle), puis contrôler en lisant quelques fichiers.
- Une carte n'est formatée que lorsque **deux copies vérifiées** existent. Repérer les cartes déjà copiées (scotch de couleur).
- Arborescence : \`JOUR / CAMÉRA / CARTE\` et \`JOUR / SON\`.
- Nommage : date, caméra, numéro de carte (\`J1_CAMA_C01\`).
- Rapport image et son : numéro de plan, prise, remarques (bonne prise, problème de son…).
` },

/* ───────────── Production ───────────── */
{ id: 'kb-dossier-prod', category: 'Production', pinned: true, tags: ['dossier de production', 'checklist'], src: [272, 273, 227, 230, 234, 248, 266],
  title: 'Dossier de production : la checklist complète', body: `
## Écriture
- [ ] Pitch, synopsis, note d'intention
- [ ] Ligne éditoriale / concept (si émission)
- [ ] Scénario, script ou conducteur
- [ ] Moodboard, références, charte graphique

## Préparation technique
- [ ] Découpage technique
- [ ] Storyboard (plans clés)
- [ ] Dépouillement
- [ ] Plans au sol : caméras, micros, régie, retours (fusionnés ou séparés)
- [ ] Plan de feux et intention lumière
- [ ] Fiches techniques et schéma de câblage
- [ ] Liste du matériel

## Production
- [ ] Équipe technique et artistique (organigramme)
- [ ] Budget prévisionnel et plan de financement
- [ ] Repérages (une fiche par lieu)
- [ ] Autorisations : lieux, droit à l'image, musiques
- [ ] Plan de travail et rétroplanning
- [ ] Feuilles de service
- [ ] Planning de convocation (équipe, talents, invités)

Dans l'ordre de fabrication : **découpage → dépouillement → repérage → équipe et budget → plan d'implantation et feuilles de service**. Chaque document découle du précédent.
` },
{ id: 'kb-decoupage', category: 'Production', tags: ['découpage technique'], src: [267, 268, 269, 266, 263],
  title: 'Découpage technique', body: `
Le premier document de production : il décide de ce qui sera tourné, donc de tout le reste.

## Colonnes
| Séq. / plan | Source (cam) | Valeur et angle | Mouvement | Description image / DA | Son, dialogue | Habillage / régie | Contraintes, raccords | Durée |

## Ce qu'il doit préciser
- Segmentation : séquences, plans, repères de timecode, durées (le total doit tomber dans la durée prévue).
- Image : valeur, angle et hauteur, mouvement, focale, caméra.
- Mise en scène : placement et déplacements, rapport au décor.
- Son : perche, HF, ambiances, musique, voix off.
- Contraintes : temps de changement de configuration, zones de sécurité, raccords.

## Points de contrôle
- Numérotation claire, temps cohérents.
- On distingue ce qui est **vu**, **entendu** et **lancé en régie**.
- Des plans de réaction prévus (après un extrait, pendant un débat).
- Avec 2 caméras pour 3 personnes : anticiper qui couvre quoi à chaque moment.
` },
{ id: 'kb-depouillement', category: 'Production', tags: ['dépouillement'], src: [228, 229, 227, 223],
  title: 'Dépouillement', body: `
Traduire le scénario, le conducteur ou le découpage en **listes de besoins** par poste. Ce n'est pas un résumé : c'est l'outil qui permet de chiffrer, réserver et ne rien oublier.

## Les 7 rubriques, pour chaque séquence ou plan
1. **Décors et espace** : zones, mobilier, aménagements, besoins électriques
2. **Intervenants** : comédiens, animateurs, invités, figurants (nombre, horaires, loge)
3. **Costumes, maquillage, coiffure** : tenues validées, raccords
4. **Accessoires** : objets manipulés, consommables, produits
5. **Matériel image et machinerie** : caméras, optiques, supports, lumière
6. **Matériel son** : perche, HF, retours, playback
7. **Contraintes** : techniques, logistiques, juridiques (autorisations, droits)

Une ligne par plan jusqu'au packshot en pub ; une ligne par rubrique pour une émission. Il en sort : la liste du matériel et la liste des démarches, chacune avec un responsable.

Pièges : vert sur fond vert, rayures serrées à l'image, oublis d'accessoires de raccord.
` },
{ id: 'kb-reperage', category: 'Production', tags: ['repérage', 'autorisations', 'lieu'], src: [236, 237, 235, 231, 234],
  title: 'Repérage et autorisations', body: `
Un lieu se juge sur l'accès, l'énergie, le bruit et le droit, pas seulement sur son allure.

## Les 4 axes
| Axe | À vérifier |
|---|---|
| **Artistique** | Cohérence avec la DA, profondeur, fonds, lumière naturelle et reflets |
| **Technique** | Place pour caméras et déplacements, bruit ambiant, réverbération, puissance électrique, réseau si direct |
| **Logistique** | Accès, étages, largeur de passage, stationnement, déchargement, loges, régie, stockage, toilettes |
| **Juridique** | Autorisation du propriétaire / mairie, sécurité, droit à l'image, œuvres, logos et musiques visibles ou audibles |

## Fiche de repérage
Photos (axes de caméra prévus), plan au sol coté, relevés (prises, disjoncteurs, orientation soleil), contacts, liens Google Maps / Street View, accès livraison.

## Suivi des autorisations (tableau)
| Démarche | Pièces | Échéance | Statut |
|---|---|---|---|
| Convention d'occupation du lieu | Assurance RC production, planning, liste équipe | J-10 | |
| Stationnement / voie publique | Immatriculations, plan, créneau | J-15 | |
| Droit à l'image | Formulaire signé par personne | Jour J | |
| Musiques | Licences ou accords | J-5 | |

Demandes **écrites**, envoyées avec date et responsable.
` },
{ id: 'kb-budget', category: 'Production', tags: ['budget', 'équipe', 'devis'], src: [230, 233, 232, 119],
  title: 'Équipe et budget', body: `
## Équipe
Partir du dépouillement : chaque besoin devient un poste. Organigramme avec **un nom et une mission** par poste, et une matrice « qui engage une dépense / qui valide / qui exécute ».

## Rubriques d'un budget
1. **Personnel** : auteurs, réalisation, production, talents (cachets), techniciens
2. **Technique** : location caméras, optiques, lumière, son, régie, studio, post-production, stockage
3. **Décor et accessoires** : construction, mobilier, accessoires, HMC
4. **Logistique** : transport, repas, hébergement, assurances, autorisations
5. **Droits** : musiques, archives, images
6. **Imprévus** : 5 à 10 % du total

Chiffrer en euros réels, puis comparer au **coût professionnel** (tarifs de journée, location au catalogue) : c'est ce qui permet de faire un devis crédible.

## Éco-production
Équipes et matériel locaux, transports partagés, LED plutôt que projecteurs énergivores, cantine sans plastique jetable, décors réutilisés, bilan carbone en fin de tournage.
` },

/* ───────────── Écriture ───────────── */
{ id: 'kb-pub', category: 'Écriture', tags: ['pub', 'script', 'storyboard'], src: [218, 219, 220],
  title: 'Écrire un spot publicitaire', body: `
## Les briques
- **Brief client** : objectif, cible, message, contraintes (durée, supports, mentions).
- **Message** : ce que le spectateur doit avoir compris ou ressenti à la fin. Une seule idée.
- **Accroche** : les premières secondes qui retiennent l'attention.
- **Concept créatif** : l'idée qui porte le message (situation, détournement, émotion, démonstration…).
- **Direction artistique** : la forme visuelle et sonore de l'idée.
- **Script** : ce qu'on voit et entend, dans l'ordre, au présent ; apparition du produit, voix off, textes à l'écran, packshot final.

## Méthode
Brief → message → plusieurs concepts → un concept retenu → script → découpage et storyboard → animatique si possible.

## Format
30 s à 1 min, rythme rapide, produit visible et marque mémorisée. Garder du temps pour le packshot et la signature.
` },
{ id: 'kb-emission', category: 'Écriture', tags: ['ligne éditoriale', 'formats', 'conducteur', 'recherche'], src: [224, 225, 226, 217],
  title: 'Concevoir une émission : ligne éditoriale, format, conducteur', body: `
## Ligne éditoriale
Trois piliers : **thématique** (le sujet), **ton** (humour, expertise, détente, pédagogie), **valeurs**. Puis une proposition de valeur unique (« pourquoi rester sur cette émission plutôt qu'une autre ? ») et une cible précise.

## Formats et leurs codes
| Format | Codes |
|---|---|
| JT | Présentateur face caméra, hiérarchie de l'info, sujets montés |
| Magazine | Reportages longs, un thème approfondi |
| Talk-show | Animateur + chroniqueurs / invités autour d'une table, débat |
| Late night | Bureau, canapé, monologue d'ouverture humoristique |
| Variétés | Grand plateau, public, performances |
Références utiles : talk-shows en streaming (Popcorn), conduites millimétrées (Quotidien), concept simple qui structure (Hot Ones), multicam épuré (Tiny Desk).

## Recherche documentaire
Choisir un **angle** et une **problématique**. Varier les sources (primaires, secondaires, sociales), vérifier chaque info par 3 sources indépendantes, organiser avec QQOQCCP.

## Conducteur
Une ligne par séquence : durée, nom, caméras et valeurs, micros, éléments à lancer (PAD), transitions, notes pour le toper, les cadreurs et le son, TC début / fin. Une seule version fait foi : tout le reste (dépouillement, découpage, habillages) s'aligne dessus.
` },
{ id: 'kb-interview', category: 'Écriture', tags: ['interview', 'web', 'format court'], src: [74, 75, 72, 73],
  title: 'Formats d\'interview courts pour le web', body: `
| Format | Principe | Réalisation |
|---|---|---|
| **Questions rapides** (type Fast & Curious) | Choix éclairs, réponses instinctives | Plan poitrine fixe face caméra, jump cuts de 1 à 2 s, fond coloré |
| **Portrait express** (type Fast Life) | Enchaînement de questions brèves sur la vie de l'invité | Vertical 1080×1920, 1 min 30 à 2 min 30, éclairage uniforme |
| **Interview « sandwich »** | Questions entrecoupées d'une activité ou d'un repas | Plusieurs axes, plans de coupe |

## Préparer
Trame de questions (plus que nécessaire), ordre qui monte en énergie, questions ouvertes et inattendues.

## Tourner
Trépied fixe, micro-cravate, éclairage softbox + LED + réflecteur, regard caméra ou légèrement à côté selon le format, faire reformuler la question dans la réponse.
` },

/* ───────────── Droit & métier ───────────── */
{ id: 'kb-droits', category: 'Droit & métier', pinned: true, tags: ['droit d\'auteur', 'musique', 'Sacem', 'droit à l\'image'], src: [79, 34, 30],
  title: 'Droits : musique, images, personnes', body: `
## Droit d'auteur
- Acquis **sans formalité** dès la création ; protège la forme, **pas les idées**.
- Droits moraux (paternité, intégrité : incessibles) et patrimoniaux (reproduction, représentation : cessibles par contrat).
- En France, protection jusqu'à 70 ans après la mort de l'auteur.

## Musique : quatre options
| Type | Démarche |
|---|---|
| Répertoire commercial (Sacem) | Accord des auteurs, éditeurs **et** producteurs, puis autorisation Sacem/SDRM selon le support. Long et cher. |
| Musique d'illustration (library) | Éditeurs spécialisés, déclaration Sacem, facture puis autorisation |
| Musique de commande | Contrat avec le compositeur, déclaration Sacem |
| Libre de droits / Creative Commons / abonnement | Vérifier la licence (usage commercial ? attribution ?), garder une preuve |

## Droit à l'image
- Toute personne reconnaissable doit avoir signé une **cession de droit à l'image** (support, durée, territoire, usage).
- Mineurs : signature des deux parents.
- Lieux, œuvres, logos et marques visibles : autorisation ou flou si l'élément est central.

## Garder des traces
Licences, contrats et formulaires classés dans le dossier du projet : on peut vous les demander à la diffusion.
` },
{ id: 'kb-statuts', category: 'Droit & métier', tags: ['intermittent', 'statut', 'freelance'], src: [35, 36],
  title: 'Statuts professionnels dans l\'audiovisuel', body: `
| Statut | Pour qui | À savoir |
|---|---|---|
| **CDI / CDD (régime général)** | Postes permanents (production, chaînes, post-prod) | Sécurité, une seule activité principale |
| **CDD d'usage – intermittent du spectacle** | Techniciens et artistes sur projets | Indemnisation chômage si 507 h sur 12 mois ; payé en fiches de paie, pas en factures |
| **Micro-entrepreneur** | Montage, motion, prestations corporate | Facture, plafond de CA, cotisations sur le chiffre d'affaires ; pas d'heures d'intermittence |
| **Société (SAS, SARL)** | Société de production, structure qui grandit | Plus de démarches, mais permet d'employer et de produire |
| **Artiste-auteur** | Scénaristes, réalisateurs (part auteur), compositeurs | Droits d'auteur déclarés à part |

Beaucoup de professionnels cumulent : intermittent en tournage, micro-entreprise pour le corporate. Vérifier les règles à jour auprès de France Travail Spectacle et de l'Urssaf.
` }
];

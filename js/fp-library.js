/* Plateau — banque d'objets du plan au sol (dimensions réelles en mètres : largeur × profondeur).
   Une ligne : nom | largeur | profondeur | forme (r rect, rr arrondi, o rond/ovale) | détail | style | mots-clés
   « # Catégorie | style par défaut » ouvre une catégorie. Les entrées « @type » réutilisent un objet spécial de l'éditeur. */
'use strict';

const FP_LIBRARY_SRC = `
# Caméra & machinerie|gear
@camera|Caméra|label=A|camera cam boitier
@camera|Caméra B|label=B|seconde camera
@camera|Caméra téléobjectif|label=T;focal=85|tele portrait
@camera|Caméra grand-angle|label=W;focal=18|wide grand angle
@camera|Caméra sur gimbal|label=G;focal=24;range=4|stabilisateur ronin steadicam
@camera|Drone|label=Drone;focal=24;range=8|dji aerien vol
@rail|Rail de travelling||travelling dolly rails
@path|Trajectoire caméra||mouvement deplacement fleche
@path|Trajectoire comédien|color=#3f7cff|deplacement acteur mouvement
Dolly|1.2|0.8|rr|wheels||chariot travelling
Grue / jib|3|0.6|r|arrow||potence bras crane
Pied caméra / trépied|0.8|0.8|o|tripod||trepied tripod
Slider|1|0.15|r|lines||glissiere
Steadicam (opérateur)|0.7|0.7|o|ring||harnais
Chariot caméra|0.9|0.6|rr|wheels|metal|cart roulettes
Malle caméra|0.7|0.45|r|cross|metal|flight case valise
Retour vidéo / moniteur|0.6|0.25|r|screen|tech|ecran monitor combo
@monitor|Zone régie / combo||video village regie
Pied de moniteur|0.6|0.6|o|tripod||stand
Tente / barnum régie|3|3|r|cross|furn|abri
# Lumière|light
@fresnel|Projecteur Fresnel 650 W|label=650|fresnel mandarine tungstene
@fresnel|Projecteur Fresnel 2 kW|label=2K;beam=25;range=6|2k blonde
@fresnel|HMI 1,8 kW|label=HMI;beam=22;range=9;color=#e6f0ff|hmi lumiere du jour arrimax
@fresnel|HMI 4 kW|label=4K;beam=20;range=12;color=#e6f0ff|hmi gros projecteur
@fresnel|Projecteur LED COB|label=COB;beam=45;range=5;color=#fff0d8|led cob aputure amaran 300d 600d
@fresnel|Découpe / profile|label=Découpe;beam=15;range=8|leko ellipsoidal decoupe
@fresnel|Par 64|label=PAR;beam=20;range=6|par can concert
@fresnel|Lampe torche|label=Torche;beam=20;range=3;color=#fff6c0|lampe frontale
@panel|Panneau LED|label=Panneau|panneau led nanlite litepanels
@panel|Panneau LED RGB|label=RGB;color=#a7b8ff|couleur skypanel
@panel|Panneau 1×1|label=1x1;beam=60;range=2.5|bicolor
@softbox|Boîte à lumière|label=Softbox|softbox chimera
@softbox|Octobox|label=Octa;beam=100;range=2.5|octa parapluie diffuse
@softbox|Lanterne / ballon chinois|label=Lanterne;beam=330;range=2|lantern paper boule
@softbox|Parapluie|label=Parapluie;beam=100;range=2|umbrella
@tube|Tube LED / néon||tube astera pavotube neon
@tube|Tube LED bleu|color=#3f7cff|tube nuit
Ballon éclairant|1.2|1.2|o|ring|light|ballon helium airstar
Lampe de bureau (practical)|0.25|0.25|o|ring|light|practical lampe
Lampadaire (practical)|0.4|0.4|o|ring|light|practical lampadaire
Guirlande lumineuse|3|0.1|r|dots|light|guinguette guirlande
Bougie|0.08|0.08|o||light|flamme
@reflector|Réflecteur||reflecteur 5 en 1 bounce
@reflector|Polystyrène (poly)|w=1.2;h=0.1|poly bounce blanc
@flag|Drapeau / floppy||drapeau negative fill floppy
Cadre de diffusion 1,2 m|1.2|0.08|r|lines|metal|cadre diffusion
Butterfly 2,4 m|2.4|0.1|r|lines|metal|butterfly 8x8
Butterfly 3,6 m|3.6|0.1|r|lines|metal|butterfly 12x12
Pied lumière|0.6|0.6|o|tripod|gear|c-stand stand pied
Pied C-stand|0.7|0.7|o|tripod|gear|cstand century
Groupe électrogène|1.5|0.9|r|cross|danger|generateur groupe
Boîtier de distribution|0.5|0.4|r|cross|danger|distro electrique
Rallonge / câble|2|0.05|r||danger|cable rallonge
# Son|gear
@boom|Perche micro|label=Perche|perche boom micro
Micro sur pied|0.5|0.5|o|tripod|tech|micro pied
Micro cravate|0.12|0.12|o||tech|lavalier hf
Enregistreur / mixette|0.4|0.3|r|keys|tech|zoom sound devices mixette
Chariot son|0.9|0.6|rr|wheels|tech|sound cart
Enceinte|0.4|0.35|r|ring|tech|haut parleur playback
Enceinte de retour (scène)|0.6|0.5|r|ring|tech|retour wedge
Console de mixage|1.2|0.7|r|keys|tech|table de mixage
Casque|0.2|0.2|o|ring|tech|
# Régie & équipe|furn
Table de maquillage|1.2|0.5|r|screen||maquillage hmc
Miroir sur pied|0.6|0.3|r|screen||miroir
Portant costumes|1.5|0.5|r|lines|metal|portant vetements costumes
Table régie / cantine|1.8|0.8|r|||cantine catering
Chaise de réalisateur|0.55|0.55|r|seat|wood|chaise realisateur
Chaise pliante|0.45|0.45|r|seat||chaise pliante
Malle matériel|0.8|0.5|r|cross|metal|caisse malle
Camion matériel|7|2.4|r|wheels|vehicle|camion utilitaire
Loge|2.5|2.5|r|cross||loge
Point d'eau / café|0.6|0.4|r|sink||cafe eau
Extincteur|0.2|0.2|o||danger|securite feu
Trousse de secours|0.3|0.2|r|cross|danger|secours premiers soins
# Personnes|furn
@actor|Comédien·ne|label=Rôle|acteur actrice comedien personnage
@actor|Comédien·ne principal·e|label=Héros|protagoniste
@extra|Figurant·e|label=Fig.|figurant silhouette
@extra|Groupe de figurants|label=Foule|foule public
@crew|Équipe|label=Équipe|technicien
@crew|Chef opérateur|label=Chef op|dop chef op image
@crew|Ingénieur du son|label=Son|son perchman
@crew|Réalisateur·rice|label=Réal|realisateur
@crew|Assistant·e caméra|label=1er AC|focus pointeur
@crew|Électricien·ne|label=Élec|electro gaffer
@crew|Machiniste|label=Machino|grip
@crew|Scripte|label=Scripte|script continuite
@crew|Maquilleur·se|label=HMC|maquillage
Enfant|0.3|0.3|o|arrow|furn|enfant petit
Poussette|0.9|0.55|rr|wheels||landau bebe
Fauteuil roulant|0.7|1|rr|wheels||handicap
Chien|0.8|0.3|rr|arrow|wood|animal
Chat|0.45|0.2|rr|arrow|wood|animal
Cheval|2.4|0.7|rr|arrow|wood|animal equitation
# Salon|furn
Canapé 2 places|1.6|0.9|rr|arms||sofa divan
Canapé 3 places|2.2|0.95|rr|arms||sofa divan
Canapé d'angle|2.6|1.8|rr|arms||sofa angle
Fauteuil|0.85|0.85|rr|arms||fauteuil
Pouf|0.5|0.5|o|ring||
Table basse|1.1|0.6|r|||table salon
Table basse ronde|0.8|0.8|o|ring||
Meuble TV|1.6|0.45|r|lines|wood|meuble tele
Télévision|1.2|0.1|r|screen|tech|tv ecran
Bibliothèque|1.2|0.35|r|lines|wood|etagere livres
Cheminée|1.4|0.5|r|cross|stone|feu foyer
Tapis|2|1.4|r|lines||moquette
Plante en pot|0.5|0.5|o|leaf|nature|plante
Lampadaire|0.4|0.4|o|ring|light|lampe
Piano droit|1.5|0.6|r|keys|wood|piano
Piano à queue|1.5|2|rr|keys|wood|piano
Buffet / commode|1.6|0.5|r|lines|wood|
Console d'entrée|1|0.35|r||wood|
Aquarium|1|0.4|r|lines|water|poissons
# Chambre|furn
Lit 1 place|0.9|1.9|rr|pillows||lit simple
Lit 2 places|1.6|2|rr|pillows||lit double
Lit king size|1.8|2|rr|pillows||grand lit
Lit superposé|0.9|2|rr|pillows||lits superposes
Lit bébé|0.65|1.25|r|lines||berceau
Table de chevet|0.45|0.4|r|||chevet
Armoire|1.2|0.6|r|lines|wood|penderie
Dressing|2|0.6|r|lines|wood|
Commode|1|0.5|r|lines|wood|
Coiffeuse|1|0.45|r|screen||miroir
Bureau d'enfant|1|0.5|r|||
# Cuisine|furn
Plan de travail|2.4|0.6|r|||cuisine
Évier|0.8|0.6|r|sink|metal|lavabo vaisselle
Plaque de cuisson|0.6|0.6|r|burners|metal|gaziniere cuisiniere feux
Four|0.6|0.6|r|cross|metal|
Réfrigérateur|0.6|0.65|r|lines|metal|frigo
Frigo américain|0.9|0.75|r|lines|metal|frigo
Lave-vaisselle|0.6|0.6|r|cross|metal|
Lave-linge|0.6|0.6|r|ring|metal|machine a laver
Îlot central|1.8|0.9|r|||ilot cuisine
Table de cuisine|1.2|0.8|r|||table
Table ronde|1.1|1.1|o|ring||table
Table 6 personnes|1.8|0.9|r|||salle a manger
Table 10 personnes|3|1|r|||banquet
Chaise|0.45|0.45|r|seat||chaise
Tabouret|0.38|0.38|o|ring||
Poubelle|0.35|0.35|o|||ordures
# Salle de bain|water
Baignoire|1.7|0.75|rr|sink||bain
Douche|0.9|0.9|r|cross||
Lavabo|0.6|0.45|rr|sink||vasque
Toilettes|0.4|0.65|rr|ring||wc
Bidet|0.4|0.55|rr|ring||
Sèche-serviettes|0.5|0.1|r|lines|metal|radiateur
# Bureau|furn
Bureau|1.4|0.7|r|||table travail
Bureau d'angle|1.6|1.6|r|||
Chaise de bureau|0.6|0.6|o|seat||fauteuil bureau
Écran d'ordinateur|0.6|0.2|r|screen|tech|pc mac
Ordinateur portable|0.35|0.25|r|screen|tech|laptop macbook
Imprimante|0.5|0.4|r|cross|tech|
Table de réunion|3|1.2|rr|||reunion conference
Armoire de rangement|1|0.45|r|lines|metal|classeur
Photocopieur|1|0.65|r|cross|tech|
Fontaine à eau|0.35|0.35|o|ring|water|
Tableau blanc|1.8|0.1|r|screen||paperboard
Cloison|2|0.08|r||stone|open space separation
# Bar & restaurant|wood
Comptoir de bar|3|0.7|r|||bar zinc
Tabouret de bar|0.4|0.4|o|ring||
Table bistrot|0.6|0.6|o|ring||guéridon
Table de restaurant|0.8|0.8|r|||
Banquette|2|0.6|rr|seat||
Étagère à bouteilles|2|0.35|r|dots||alcool
Machine à café|0.5|0.45|r|cross|metal|expresso
Tireuse à bière|0.5|0.3|r|dots|metal|pression
Caisse enregistreuse|0.5|0.4|r|keys|tech|
Terrasse (zone)|4|2|r|dots|furn|
Piste de danse|4|4|r|dots|stage|boite discotheque
Platines DJ|1.2|0.6|r|ring|tech|dj
# Magasin|furn
Rayonnage|2|0.5|r|lines|metal|etagere supermarche
Comptoir de caisse|1.6|0.7|r|keys||caisse
Vitrine|1.5|0.5|r|lines|water|presentoir
Portant vêtements|1.5|0.5|r|lines|metal|boutique
Cabine d'essayage|1|1|r|cross||
Mannequin|0.4|0.4|o|arrow||vitrine
Chariot de courses|0.9|0.55|r|wheels|metal|caddie
# École & salle|furn
Pupitre|0.7|0.5|r|||table eleve
Bureau du professeur|1.4|0.7|r|||
Tableau noir|3|0.1|r|screen||tableau
Rangée de sièges|3|0.6|r|dots||cinema theatre
Fauteuil de cinéma|0.6|0.6|r|seat||salle
Pupitre d'orateur|0.6|0.5|r|||lutrin conference
Estrade|3|2|r|lines|stage|scene
Casiers|2|0.4|r|lines|metal|vestiaire
# Hôpital|metal
Lit d'hôpital|1|2.1|rr|pillows||hopital
Brancard|0.6|1.9|rr|wheels||civiere
Table d'examen|0.7|1.9|r|||cabinet medical
Perfusion|0.5|0.5|o|tripod||potence
Moniteur médical|0.4|0.3|r|screen|tech|scope
Paravent|1.6|0.05|r|lines|furn|
# Rue & extérieur|stone
Trottoir|6|2|r|lines||rue pavé
Passage piéton|4|3|r|lines|furn|zebre
Route (voie)|6|3.5|r|arrow|furn|chaussee
Lampadaire de rue|0.3|0.3|o|ring|light|eclairage public
Feu tricolore|0.3|0.3|o|dots|danger|feu rouge
Banc public|1.8|0.6|r|seat|wood|banc
Abribus|3|1.5|r|screen|water|arret bus
Poubelle de rue|0.5|0.5|o|||
Borne incendie|0.3|0.3|o||danger|
Boîte aux lettres|0.4|0.3|r|||poste
Barrière de sécurité|2|0.1|r|lines|metal|vauban
Cône de chantier|0.35|0.35|o|ring|danger|plot
Barrière de chantier|2|0.2|r|lines|danger|
Échafaudage|3|1|r|cross|metal|
Clôture|3|0.08|r|lines|wood|grillage palissade
Muret|3|0.3|r||stone|
Escalier extérieur|2|3|r|lines||marches
Mobilier de terrasse|0.8|0.8|o|ring|furn|table chaise
Parasol|2.5|2.5|o|ring|light|
Tente|2.5|2|r|cross|nature|camping
Barbecue|0.8|0.5|r|burners|metal|
Piscine|8|4|rr|lines|water|baignade
Fontaine|2.5|2.5|o|ring|water|
Kiosque|3|3|o|ring|wood|
Stand de marché|2.5|1.5|r|lines|furn|marche
# Véhicules|vehicle
@car|Voiture||auto berline
Citadine|3.7|1.7|rr|glass||petite voiture
SUV|4.7|1.9|rr|glass||4x4
Voiture de police|4.8|1.85|rr|glass||police gendarmerie
Taxi|4.6|1.8|rr|glass||
Camionnette|5.3|2|rr|glass||van utilitaire
Camion|9|2.5|r|glass||poids lourd
Bus|12|2.55|rr|glass||autocar
Tramway|30|2.4|rr|glass||tram
Ambulance|5.9|2.1|rr|glass||samu
Camion de pompiers|9|2.5|r|glass|danger|pompiers
Moto|2.1|0.8|rr|arrow||scooter motocyclette
Scooter|1.8|0.7|rr|arrow||vespa
Vélo|1.75|0.6|rr|arrow|metal|velo bicyclette
Trottinette|1.1|0.45|rr|arrow|metal|
Voiture de travelling (insert car)|5|2|r|glass|gear|travelling voiture
Remorque plateau|4|2|r|cross|gear|low loader
Bateau|6|2.2|rr|arrow|water|barque
Vélo cargo|2.5|0.8|rr|arrow|metal|
# Nature|nature
Arbre|3|3|o|leaf||chene platane foret
Petit arbre|1.5|1.5|o|leaf||arbuste
Sapin|2|2|o|leaf||conifere
Palmier|2|2|o|leaf||
Buisson|1.2|1.2|o|leaf||haie
Haie|4|0.8|rr|leaf||
Rocher|1.2|0.9|o|ring|stone|pierre
Souche|0.6|0.6|o|ring|wood|tronc
Herbe hautes|2|2|o|dots||champ
Mare|3|2|o|ring|water|etang
Rivière|8|2|rr|lines|water|ruisseau eau
Feu de camp|1|1|o|ring|danger|feu
Tas de bois|1.2|0.6|r|lines|wood|buches
# Sport & loisirs|furn
Table de ping-pong|2.74|1.53|r|lines||tennis de table
Billard|2.5|1.4|rr|ring|nature|billard
Baby-foot|1.4|0.75|r|lines|wood|babyfoot
Panier de basket|1.2|0.8|r|ring|danger|basket
But de foot|7.3|2|r|lines||football cage
Tapis de sport|2|1|r|lines|stage|yoga gym
Banc de musculation|1.6|0.6|r|seat|metal|muscu
Tapis de course|1.8|0.8|r|lines|metal|course
Ring de boxe|6|6|r|cross|danger|boxe
Trampoline|3|3|o|ring||
# Musique & scène|stage
Scène|6|4|r|lines||podium estrade
Batterie|2|1.5|o|ring|wood|drums
Ampli guitare|0.6|0.3|r|ring|tech|ampli
Micro chant|0.5|0.5|o|tripod|tech|micro
Clavier|1.3|0.4|r|keys|tech|synthe piano
Pupitre de musique|0.5|0.4|r|tripod|metal|partition
Contrebasse|0.7|0.5|o|ring|wood|
Harpe|0.8|0.6|o|lines|wood|
Fond vert|3|0.2|r|lines|nature|incrustation chroma key
Fond papier|2.7|0.2|r|lines|furn|cyclo fond photo
Cyclo|4|3|rr|lines|furn|studio
Machine à fumée|0.5|0.3|r|cross|metal|fumee hazer brouillard
Ventilateur|0.6|0.6|o|ring|metal|vent soufflerie
Machine à pluie|1|0.6|r|dots|water|pluie rampe
# Architecture|stone
@wall|Mur||mur cloison
@wall|Mur porteur|h=0.4|mur epais
@door|Porte||porte
@door|Porte double|w=1.6|double battant
@window|Fenêtre||fenetre
@window|Baie vitrée|w=2.5|baie vitree
Porte coulissante|1.8|0.15|r|lines|water|coulissante
Porte de garage|2.5|0.2|r|lines|metal|garage
Escalier|1|3|r|lines||marches escalier
Escalier en colimaçon|1.6|1.6|o|lines||colimacon
Ascenseur|1.5|1.5|r|cross|metal|
Pilier|0.4|0.4|r|cross||poteau colonne
Colonne ronde|0.5|0.5|o|ring||
Radiateur|1|0.1|r|lines|metal|chauffage
Placard|1.2|0.6|r|lines|wood|
Balcon|3|1.2|r|lines|furn|
Rampe d'accès|1.2|3|r|arrow|furn|pmr
Quai de gare|10|3|r|lines||gare train metro
# Annotations|stage
@zone|Zone||zone espace
@zone|Zone de jeu|label=Jeu|aire jeu
@zone|Hors champ|label=Hors champ|reserve
@text|Texte||note texte
Repère au sol (marque)|0.3|0.3|r|cross|danger|marque scotch t-mark
Flèche|1.5|0.3|r|arrow|danger|fleche direction
Point de vue (œil)|0.4|0.4|o|arrow|danger|regard
Sortie de secours|1|0.2|r|arrow|nature|evacuation
`;

/* Analyse la table une fois : [{ name, cat, type, d (valeurs par défaut), kw }] */
const FP_LIBRARY = (() => {
  const out = []; let cat = '', style = 'furn';
  for (const raw of FP_LIBRARY_SRC.split('\n')) {
    const line = raw.trim(); if (!line) continue;
    if (line.startsWith('#')) { const [c, s] = line.slice(1).split('|'); cat = c.trim(); style = (s || 'furn').trim(); continue; }
    const f = line.split('|');
    if (f[0].startsWith('@')) {
      const d = {};
      for (const kv of (f[2] || '').split(';').filter(Boolean)) { const [k, v] = kv.split('='); d[k] = isNaN(Number(v)) ? v : Number(v); }
      out.push({ name: f[1], cat, type: f[0].slice(1), d, kw: f[3] || '' });
    } else {
      const [name, w, hh, shape, deco, st, kw] = f;
      out.push({ name, cat, type: 'obj', d: { name, w: Number(w), h: Number(hh), shape: shape || 'r', deco: deco || '', style: st || style, label: name }, kw: kw || '' });
    }
  }
  for (const e of out) e.key = norm(e.name + ' ' + e.kw + ' ' + e.cat);
  return out;
})();

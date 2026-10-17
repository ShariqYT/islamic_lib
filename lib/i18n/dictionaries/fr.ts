import type { Dictionary } from "@/lib/i18n/dictionaries";
import { firstPassDictionary } from "@/lib/i18n/dictionaries/first-pass";

const values = [
  String.raw`IslamicLib — Découvrez des enregistrements spirituels
Découvrez des enregistrements spirituels islamiques vérifiés, des paroles, des artistes, des sorties et des playlists. Rencontrez les personnes et découvrez le sens derrière chaque enregistrement.`,
  String.raw`Se connecter
Lire
Mettre en pause
Lire {title}
Partager
Fermer
Retour
Suivant
Précédent
Tout voir
Afficher tout
Chargement…
Réessayer
Se connecter
Créer un compte
Rejoindre la bibliothèque
par {name}
{count} enregistrements
1 enregistrement
Bientôt disponible
Retour à l’accueil`,
  String.raw`Langue
Choisir une langue
Langue modifiée`,
  String.raw`Navigation principale
Navigation mobile
Ouvrir le menu de navigation
Fermer le menu de navigation
Écouter
Découvrir
Explorer
Tendances
Nouveautés
Coran
Rechercher
Stations
Créateurs
Playlists
Rappels
Ramadan
Enregistrements de l’Aïd
Plus
Autres pages publiques
À la une
Tous les enregistrements
Tendances actuelles
Récemment ajoutés
Lire et écouter
Tout trouver
Calme, sommeil, concentration
Voix vérifiées
Choix de la communauté
Prières et dhikr
Dates hégiriennes et iftar
Connectez-vous pour écouter, enregistrer vos favoris et retrouver votre file d’attente sur tous vos appareils.
Ma bibliothèque
Espace d’administration
Installer l’application
Ajouter à l’écran d’accueil`,
  String.raw`Accueil IslamicLib
Rechercher dans la bibliothèque
Activer le thème sombre
Activer le thème clair
Administration
Menu du compte de {name}
{count} notifications non lues
Écoute
Pour vous
Historique d’écoute
Notifications
Rappels et horaires de prière
Créer
Envoyer un nasheed
Mes envois
Studio de créateur
Paramètres du compte
Se déconnecter
Déconnexion en cours…
Auditeur
Créateur
Modérateur
Administrateur
Superadministrateur`,
  String.raw`Avis et corrections
Moins de bruit. Plus de sens.
Votre prochain moment de calme
commence ici.
Trouvez le son qui vous correspond
Des voix authentiques. Des paroles qui ont du sens. Un espace pour ralentir et écouter ce qui compte.
Trouvez votre prochaine écoute
Découvrir
Communauté
Informations utiles
Tous les enregistrements
Tendances
Nouveautés
Stations d’ambiance
Playlists publiques
Coran
Créateurs
Notre mission
Envoyer un nasheed
Rappels
Ramadan et Aïd
Obtenir l’application
Votre bibliothèque
Se connecter
Droits d’auteur
Signaler un problème de droits
Confidentialité
Conditions
Pensé pour une écoute qui a du sens.`,
  String.raw`Votre espace. Votre rythme.
Découvrez quelque chose qui vous accompagnera.
Éloignez le bruit. Écoutez-vous.
Un son pour
l’instant présent.
Votre nouveau départ quotidien commence ici. Découvrez des enregistrements spirituels islamiques qui ont du sens, trouvez les voix que vous aimez et faites un peu de place à l’essentiel.
Trouvez le son qui vous correspond
Notre raison d’être
Des voix authentiques. Des paroles qui ont du sens.
Une autre façon d’écouter.
Un espace pour écouter en pleine conscience
Moins de bruit. Plus de sens.
Un bienfait pour votre âme.
Enregistrement à la une
Ouvrir l’enregistrement et les paroles
Votre nouveau départ quotidien
Un peu plus proche.
Un peu plus calme.
Pourquoi IslamicLib existe
Des voix authentiques et des paroles qui ont du sens. Chaque enregistrement est vérifié avec soin, chaque texte est présenté dans son écriture d’origine, et un espace paisible est réservé au Coran et à vos rappels quotidiens. Une autre façon d’écouter.
Explorer la bibliothèque
Choisissez votre prochain chapitre
Suivez votre curiosité.
Tous les enregistrements
Tendances actuelles
Nouveautés
Playlists
Écoutés en boucle, pour une bonne raison
Votre prochaine découverte
Voir tous les enregistrements
Les belles choses demandent un peu d’attention
Une courte pause d’écoute.
Une nouvelle collection se prépare.
Les enregistrements sont temporairement indisponibles. Réessayez dans un instant.
Nous connectons la bibliothèque. Les enregistrements vérifiés apparaîtront ici dès que le catalogue sera prêt.
Nos premiers enregistrements vérifiés arrivent bientôt. Revenez découvrir votre prochaine écoute.
Découvrez la bibliothèque
Récemment vérifiés
Enregistrements récemment ajoutés
Les voix derrière les enregistrements
Rencontrez les artistes
1 enregistrement à la une
{count} enregistrements à la une
Explorer le catalogue complet
Enregistrement à la une
Sélection d’écoute
Lire la sélection
Stations d’ambiance
Lancez une ambiance
Toutes les stations
D’autres découvertes
Le Noble Coran
Lisez, écoutez et méditez.
Les 114 sourates, des traductions en dix langues, le sens mot à mot, le tafsir et une récitation verset par verset.
Ouvrir le Coran
Rappels et versets
Verset du jour, horaires de prière et rappels bienveillants.
Programmez des rappels pour le dhikr, la lecture ou une pause d’écoute attentive — ils vous accompagnent partout.
Programmer des rappels
Plus de liens. Moins de défilement.
Bien plus qu’une playlist.
Un instant pour vous.
Découvrez les voix, les récits et les paroles derrière chaque enregistrement.
Rencontrez les voix
Vous cherchez quelque chose ? Recherchez des enregistrements, des artistes et des paroles`,
  String.raw`Ramadan moubarak
Jour {day} · horaires du suhoor et de l’iftar, nasheeds du Ramadan et votre khatm
Les dix meilleurs jours de l’année
Aujourd’hui, c’est le jour d’Arafat
{day}e jour de Dhoul-Hijja
Aïd moubarak !
Aïd al-Adha moubarak
Célébrez avec la playlist de l’Aïd`,
  String.raw`COLLECTION ISLAMICLIB
Découvrez un son
qui vous touche.
Des enregistrements vérifiés, des crédits soignés et les paroles qui accompagnent chaque écoute. Commencez par ce qui vous parle aujourd’hui.
Rechercher un titre, un artiste ou des paroles
Écoutez en pleine conscience.
Chaque enregistrement public est vérifié avant d’intégrer la collection.
Comment fonctionne notre vérification
Explorer la collection
Tous les enregistrements
Filtrer par type d’enregistrement
Tous les types
Nasheeds
Naats
CATALOGUE PUBLIC
À VOTRE RYTHME
Un bon point de départ
Enregistrements en {language}
Une collection qui s’étoffe
Les naat arrivent bientôt.
Aucun enregistrement de naat vérifié dans la collection publique pour le moment.
Aucun enregistrement ne correspond à ces filtres.
Essayez un autre type d’enregistrement, une autre langue ou un autre filtre sonore.
Principes des naat
Les instruments ne sont pas autorisés dans les naat.
Vérifiez que l’enregistrement respecte ces principes ; les envois sont examinés avant publication.
À vérifier lors de l’examen.
Les enregistrements sont vérifiés avant publication.
Filtrer par langue
Toutes les langues
Filtrer par son
Son
Tous les sons
Enregistrements publiés`,
  String.raw`Les voyelles arabes et les formes de lettres courantes sont normalisées. Si aucun résultat exact n’est trouvé, les graphies proches sont recherchées parmi les 300 derniers titres publics.
Rechercher dans les paroles approuvées
Mot ou expression dans les paroles
Tous les artistes
Tous les albums
Toutes les langues
Tous les sons
Type d’enregistrement
Tous les types
Nasheed
Naat
Toutes les ambiances
{count} actif(s)
Retirer le filtre {name}
Rechercher des playlists pour « {query} »
Résultats de recherche
La collection est temporairement indisponible.
Réessayez dans un instant.
Certains filtres de recherche ne sont pas valides.
Modifiez-les et réessayez.
Trouvez votre prochaine écoute
DÉCOUVRIR
ENREGISTREMENTS PUBLICS
Trouvez ce que vous cherchez
Parcourez la
collection.
Recherchez des enregistrements vérifiés par titre, artiste, album, paroles approuvées, langue ou date de sortie.
Rechercher un titre, un artiste, un album ou une translittération
Rechercher un titre, un artiste, un album ou une translittération
Rechercher
Filtres et tri
Paroles, artiste, album, type, langue, son, ambiance, dates de sortie
Paroles
Artiste
Album
Langue
Son
Ambiance ou occasion
Sorti à partir du
Sorti jusqu’au
Trier par
Plus récent d’abord
Titre A–Z
Réinitialiser les filtres
Appliquer les filtres
{count} enregistrements
1 enregistrement
Résultats pour « {query} » dans le catalogue public approuvé
Catalogue public approuvé
Aucun enregistrement publié ne correspond à ces filtres.
Essayez une expression plus courte, vérifiez l’orthographe ou retirez un filtre.`,
  String.raw`Station {title}
{count} enregistrements mélangés · la lecture automatique continue
Cette station est encore calme
Aucun enregistrement n’a encore été ajouté.
Impossible de charger cette station.
Cette page dépasse le dernier enregistrement.
Revenez à la première page pour continuer l’écoute.
Première page
La station fait une petite pause.
Préparation des stations
Enregistrements vérifiés et étiquetés par notre équipe
DÉCOUVRIR
STATIONS D’AMBIANCE
Lancez une ambiance
Des stations pour
chaque instant.
Choisissez une ambiance : les enregistrements vérifiés s’enchaînent dans un ordre aléatoire soigneusement composé. À la fin, l’écoute continue avec des nasheeds similaires.
Station
Collection
Lire
Lire la station
Tout lire
Saisons et célébrations
Collections du Ramadan et de l’Aïd, sélectionnées parmi les enregistrements étiquetés par les vérificateurs.
Mode Ramadan
Toutes les stations
Station d’ambiance
Collections saisonnières
Après le mélange, la lecture automatique continue avec des nasheeds similaires
Dans cette station
Dans cette collection
{count} enregistrements vérifiés
Cette station est encore calme.
Les enregistrements apparaîtront une fois étiquetés par les vérificateurs. En attendant, explorez toute la collection.
Explorer les nasheeds
Apaisement
Des voix douces pour un cœur plus serein.
Sommeil
Des nasheeds lents et doux pour finir la journée.
Concentration
Des enregistrements réguliers pour étudier, travailler et méditer.
Enfants
Des nasheeds joyeux et simples pour les jeunes auditeurs.
Ramadan
Des nasheeds pour le mois béni — suhoor, iftar et les dix dernières nuits.
Aïd
Des nasheeds joyeux pour l’Aïd al-Fitr et l’Aïd al-Adha.`,
  String.raw`Ce téléchargement est indisponible pour le moment. Réessayez dans un instant.
Préparation du téléchargement…
Télécharger
Télécharger le fichier audio
Téléchargement en cours
La personne qui a envoyé ce contenu autorise son téléchargement pour un usage personnel.
par
De
Traduction
Trouvez votre prochaine écoute
ENREGISTREMENT
APPROUVÉ À L’ÉCOUTE
Nasheed en {language}
Naat en {language}
Durée
Publié le
Langue
Paroles
Synchronisées
Inclus
Crédits
Signaler un problème de droits concernant cet enregistrement
Paroles
Les lignes défilent avec l’enregistrement. Sélectionnez une ligne pour y accéder.
Les paroles de cet enregistrement et, si disponibles, leur traduction.
Soutenir {name}
Partager cette ligne`,
  String.raw`Lecteur audio
Ouvrir le titre en cours : {title} par {artist}
À suivre, {count} dans la file
Fermer le lecteur et vider la file
Panneaux du lecteur
Vues de lecture en cours
Paroles, file et détails
Panneau du lecteur
Fermer le panneau
À suivre
{count} enregistrements · {time} restants
Rien après cet enregistrement dans la file
Lecture aléatoire activée — le prochain enregistrement sera choisi au hasard dans cette liste.
Ajoutez des enregistrements avec Lire ensuite ou Ajouter à la file depuis le menu de n’importe quelle piste.
Déjà écouté
Aléatoire
Vider
Connexion…
Mise en mémoire tampon…
Lecture en cours
En cours de lecture
En pause
Ouvrir le titre en cours
Fermer le titre en cours
Paroles
À suivre
À propos
Piste suivante
Piste précédente
Fermer le lecteur
Lecture automatique
À la fin de la file, des nasheeds similaires continueront.
La lecture s’arrête à la fin de la file.
Lancer une station
Trouver un élément à ajouter
Caster
Diffusion en cours`,
  String.raw`Enregistrements complets avec paroles synchronisées
Votre file et votre position vous suivent d’un appareil à l’autre
Favoris, playlists et historique d’écoute
Connectez-vous pour écouter
Un compte IslamicLib gratuit est nécessaire pour écouter {title}.
Un compte IslamicLib gratuit est nécessaire pour écouter.`,
  String.raw`Page {page} sur {pages}
Précédent
Suivant
Page précédente
Page suivante
Page {page}`,
  String.raw`Votre accueil d’écoute
Studio de créateur
Un peu d’espace pour l’essentiel
VOTRE ESPACE
PERSONNALISEZ-LE
VOTRE STUDIO
Vue d’ensemble
Nasheeds aimés
Vos playlists
Albums enregistrés
Abonnements
Pour vous
Historique d’écoute
Notifications
Rappels
Envoyer un nasheed
Mes envois
Paramètres du compte
Vos sorties
Statistiques d’écoute
Profil de créateur
Nouvel envoi
État de la vérification
Retour à la découverte`,
  String.raw`Lire · Écouter · Méditer
Le Noble
Coran.
Toutes les sourates en arabe original, avec translittération, traductions dans {count} langues, sens mot à mot, tafsir, récitation verset par verset et mode de mémorisation.
Commencer par Al-Fatiha
Rappels quotidiens
Sourates
Versets
Traductions
Récitation
Toutes les sourates
Sourate {number}
Mecquoise
Médinoise
{count} versets
Écouter la sourate
Mettre la récitation en pause
Reprendre la récitation
Traduction
Translittération
Mot à mot
Suivre la récitation
Mémoriser
Aller au verset
Aller
Tafsir
Sourate précédente
Sourate suivante
Récitation · Mishary Alafasy
Lire dans son contexte`,
  String.raw`Planificateur de khatm
Terminez tout le Coran à votre rythme.
Choisissez votre durée. Chaque jour, une part égale du mushaf, en commençant au début d’une page.
jours
jours · un juz par jour
Environ {pages} pages par jour
Commencer mon programme
Khatm · programme de {days} jours
Khatm terminé.
Jour {day} sur {days}
Dans les temps
{count} jours de retard
{count} jours d’avance
Part du jour
Rattraper le retard
Prendre de l’avance
Pages {from} à {to}
Lire maintenant
Marquer comme lu
Toutes les parts
Réinitialiser le programme
Vous avez lu tout le Coran.
Alhamdulillah. Commencez un nouveau programme lorsque vous serez prêt.
Nouveau programme`,
  String.raw`Mémoriser
Écoutez chaque verset plusieurs fois, puis toute la section. Masquez le texte pour vous tester.
Versets
de à
Répéter chaque verset
Répéter la section
Masquer l’arabe jusqu’à ce que j’appuie
Commencer la mémorisation
Arrêter la session`,
  String.raw`Choisir une ville
Calculs et alertes
Voir les horaires de prière du jour
Les horaires sont calculés sur cet appareil à partir de votre position — elle ne quitte jamais le navigateur.
Trouver la qibla
Choisissez votre position pour connaître la direction de la Kaaba. Sur téléphone, la boussole tourne avec vous.
Utiliser la boussole du téléphone
Arrêter la boussole
Vous êtes tourné vers la qibla.
Direction de la Kaaba, dans le sens horaire depuis le nord géographique.
À {km} km de La Mecque
Rappels · Versets · Prières
De petits rappels,
une lumière durable.
Un verset et une invocation du Coran chaque jour, les horaires de prière de votre région, un compteur de dhikr discret et de doux rappels pour revenir à l’essentiel.
Aujourd’hui
Change à minuit chaque jour, où que vous soyez.
Vos rappels
Ils sonnent quand IslamicLib est ouvert, en arrière-plan si vous l’activez, et partout une fois ajoutés à votre calendrier.
Horaires de prière
Calculés sur votre appareil.
Qibla
En direct sur les téléphones équipés d’une boussole.
Compteur de dhikr
Touchez le cercle pour compter. Votre décompte reste sur cet appareil.
Lire le Coran
Ramadan et Aïd
Rappels en arrière-plan
Utiliser ma position
ou choisir une ville
Modifier
Prochaine prière`,
  String.raw`Horaires du suhoor et de l’iftar
Choisissez votre position pour connaître la fin du suhoor et le début de l’iftar avec un compte à rebours en direct. Les données restent sur cet appareil.
À découvrir aussi
Horaires de prière et rappels
Planificateur de khatm
Aujourd’hui
Mode Ramadan
Calendrier hégirien
Le mois de la miséricorde
Ramadan
et l’Aïd.
La date hégirienne du jour, le suhoor et l’iftar avec compte à rebours, les dates importantes de l’année et des nasheeds de saison — tout est calculé sur votre appareil.
L’année prochaine
Jeûne du jour
Horaires du jeûne aujourd’hui
Fin du suhoor
Iftar
Avant l’iftar
Fin du suhoor dans
Nasheeds du Ramadan
Playlist de l’Aïd`,
  String.raw`Votre espace
Rien que pour vous`,
  String.raw`Votre accueil d’écoute
Heureux de vous revoir.
Ravi de vous revoir.
Connectez-vous pour retrouver votre bibliothèque et les artistes que vous suivez.
Vous êtes administrateur ?
Se connecter à l’administration
Se connecter
HEUREUX DE VOUS REVOIR
Adresse e-mail
Mot de passe
Mot de passe oublié ?
Nouveau dans la bibliothèque ?
Créer un compte`,
  String.raw`UN PETIT DÉTOUR / 404
Vous vous êtes un peu égaré ?
Retrouvez votre chemin.
Cette page a peut-être été déplacée, ou l’enregistrement n’est plus disponible. Il reste tant de choses à découvrir.
Explorer les nasheeds
Rechercher dans la bibliothèque
Prenons une respiration
Une courte pause.
L’histoire ne s’arrête pas là.
Cette partie de la bibliothèque n’a pas pu être chargée. Vérifiez votre connexion et réessayez. Cet écran n’a modifié ni votre compte ni vos éléments enregistrés.
Retour à la découverte`,
  String.raw`Vérifié
Rang {rank}
Plus de voix
Parcourir
Accéder à un coin de la bibliothèque
Tendances actuelles
Nouveautés de la bibliothèque
Ce que les gens écoutent
Derniers enregistrements vérifiés
Classement complet
Tout voir
Enregistrements populaires
Nouveaux enregistrements
Catégories
Parcourir par langue
Créateurs
Les voix derrière les œuvres
Tous les créateurs
Classement des tendances
Les enregistrements que les auditeurs retrouvent
Nouveautés
Albums récemment vérifiés
Playlists
Collections créées par les auditeurs
Coran
Lire et écouter par sourate
Tout
Catalogue public complet`,
  String.raw`Voix seules
Voix avec daf
Avec instruments
Nasheeds uniquement vocaux
Nasheeds avec daf
Nasheeds avec instruments
Son et ambiance`,
  String.raw`Signaler une erreur
Signaler une erreur au verset {ref}
Suggérer une correction
Aidez-nous à corriger
Expliquez-nous le problème. Notre équipe examine chaque signalement et corrige les erreurs vérifiées.
À propos
Que faut-il examiner ?
Quel est le problème ?
Décrivez l’erreur — par exemple un mot incorrect, un vers manquant ou une traduction qui change le sens.
Correction suggérée
Saisissez le texte correct si vous le connaissez. Indiquer une source (mushaf, tafsir ou ouvrage) nous aide à vérifier.
Facultatif
E-mail pour une réponse
Uniquement si vous souhaitez un suivi. Les auditeurs connectés sont automatiquement informés.
Si vous êtes connecté, vous recevrez une notification une fois le signalement traité.
Envoyer le signalement
Envoi…
Merci — votre signalement a été envoyé
JazakAllahu khayran. Un vérificateur l’examinera bientôt.
Impossible d’envoyer le signalement
Décrivez le problème en au moins 10 caractères.
Annuler
Envoyer un autre signalement
Votre signalement est entre les mains de nos vérificateurs
Avis et corrections
Aidez-nous à préserver l’exactitude
Vous avez trouvé une erreur dans un verset, une traduction, une note de tafsir ou les paroles d’un nasheed ? Faites-le-nous savoir — l’exactitude des paroles d’Allah et des louanges adressées à Son Messager ﷺ compte énormément pour nous.
Comment fonctionne la vérification
Chaque signalement rejoint la file examinée par nos éditeurs.
Le texte coranique et les traductions sont comparés à un mushaf de référence et à des traductions publiées avant toute modification.
Si vous êtes connecté, nous vous informerons lorsque le signalement sera traité.
Astuce : signalez un verset avec le bouton drapeau à côté de celui-ci dans le lecteur du Coran, ou des paroles depuis la page d’un nasheed.
Avis général
Texte coranique (arabe)
Traduction
Tafsir
Paroles ou traduction
Titre, artiste ou crédits
Qualité audio ou mauvais fichier
Horaires de prière ou rappels
Problème du site
Autre`,
].join("\n").split("\n");

values.push('Guide de la prière', 'Invocations et réflexion quotidienne');

export const fr: Dictionary = firstPassDictionary(values);

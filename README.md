# TrackPulse (PWA React + Firebase)

## Installation
1. `npm install`
2. Créer un projet Firebase, activer **Authentication (E-mail/Mot de passe)** et **Firestore**.
3. Copier `.env.example` en `.env` et remplir les clés Firebase.
4. Publier les règles : `firestore.rules` dans la console Firebase (Firestore > Règles).
5. Ajouter deux icônes `icon-192.png` et `icon-512.png` dans `public/`.
6. `npm run dev`

## Premier administrateur
Créer un compte dans l'appli, puis dans la console Firestore ouvrir `users/<uid>` et mettre `role` à `admin`.
L'admin voit tous les appareils et approuve les demandes de déconnexion ou de suppression.

## Règles de fonctionnement
- Chaque membre enregistre son appareil : nom, marque, utilisateur, couleur.
- Déconnexion ou suppression : le membre fait une demande, l'admin approuve ou refuse.
- Le suivi est suspendu le samedi et le dimanche (heure du Cameroun) : l'appareil n'envoie plus sa position et la carte n'affiche rien.

## Limites à connaître
- Précision : celle du GPS de l'appareil (quelques mètres), pas de quelques millimètres.
- PWA : la position n'est envoyée que si l'appli est ouverte. Pour un suivi en arrière-plan, il faudra une version native (React Native / Expo).
- La pause du week-end est appliquée côté appli. Une règle serveur pourra être ajoutée plus tard.
- Informer et obtenir le consentement des utilisateurs avant d'activer le suivi.

## Version 0.2 : refonte B2B
- Sans fichier `.env`, l'appli démarre en **mode démo** (flotte simulée, connexion libre).
- Les données viennent de `src/lib/simulator.js`. Brancher Firestore à cet endroit à l'étape suivante.
- `Devices.jsx`, `Tracker.jsx` et `firestore.rules` (enregistrement, approbations) sont conservés mais pas encore reliés à la nouvelle interface.

## Version 0.3
- **Géofencing** : zones circulaires sur la carte, alerte à l'entrée et à la sortie.
- **Alertes** : excès de vitesse (60 km/h) et batterie faible (20 %), avec anti-répétition.
- **Relecture d'itinéraire** : curseur sur le trajet récent d'un appareil.
- **Rapports** : km, temps de route et d'arrêt par appareil, export CSV.
- **Rôles et journal d'audit** : `admin` (zones, journal, approbations) ou `membre`. En démo, un e-mail contenant « admin » donne le rôle admin.
- **Mode réel** (avec `.env`) : positions Firestore, comptes, onglet Appareils avec approbations, règle serveur qui refuse les positions le week-end (à tester dans le simulateur de règles Firebase).
- Limites : zones, alertes et journal sont stockés dans le navigateur ; les rapports en mode réel (km, temps) demandent un historique côté serveur.

## Version 0.4 (mode réel)
- Zones, alertes et journal d'audit sont dans Firestore (collections `zones`, `alerts`, `audit`) : partagés entre utilisateurs, journal en ajout seul.
- Rapports : chaque appareil cumule distance, temps de route et d'arrêt dans `stats.<semaine>` (aucun cumul le week-end).
- Les règles `firestore.rules` doivent être republiées. Les requêtes triées sur `t` peuvent demander la création d'un index : Firebase affiche un lien dans la console du navigateur.
- Limite : les alertes ne sont créées que lorsqu'un écran est ouvert. Pour des alertes 24 h/24 (hors week-end), il faudra une Cloud Function.

## Version 0.5
### Alertes 24 h/24 (Cloud Function)
1. Passer le projet Firebase au forfait Blaze (obligatoire pour les Cloud Functions).
2. `cd functions && npm install && cd ..` puis `firebase deploy --only functions,firestore:rules`.
3. Mettre `VITE_SERVER_ALERTS=true` dans `.env` : l'écran n'écrit plus les alertes, la fonction s'en charge.
4. Attention au coût : la fonction s'exécute à chaque position envoyée. Espacer les envois (distanceFilter, intervalle) pour limiter la facture.

### Appli native Android / iOS (suivi en arrière-plan)
1. `npm install`, puis `npx cap add android` (et `npx cap add ios` sur Mac).
2. `npm run cap:sync`, puis `npx cap open android` (ou `ios`).
3. Suivre le README du plugin `@capacitor-community/background-geolocation` pour les permissions (Android : localisation en arrière-plan ; iOS : clés Info.plist et mode « Location updates »).
4. L'appli native envoie la position même écran éteint, mais jamais le week-end (arrêt côté appli, refus côté serveur).
- Les stores (Google Play, App Store) exigent une justification claire de l'usage de la localisation en arrière-plan et le consentement des utilisateurs.

## Version 0.6 et mise sur GitHub
- Sécurité : règles Firestore avec validation des champs et e-mail vérifié, en-têtes (CSP) dans `firebase.json`, protection XSS sur les noms de zones, protection contre l'injection de formules dans les CSV.
- Design : feuille basse déplaçable sur mobile (vitesse de relâchement, résistance élastique), verre dépoli, animations « matérialisées », respect de `prefers-reduced-motion`, `prefers-reduced-transparency` et `prefers-contrast`.
- Publier sur GitHub (créez d'abord un dépôt **privé** vide) :
  `git remote add origin https://github.com/<compte>/<depot>.git` puis `git push -u origin main`.
- Après le premier `npm install`, commitez `package-lock.json`. Activez sur GitHub : Dependabot alerts, Secret scanning, protection de la branche `main`.

## Version 0.6.1
- Firebase passé en 13.x (corrige les dépendances vulnérables signalées par `npm audit`).
- CI : l'audit bloquant ne porte que sur les dépendances de production ; l'audit complet reste informatif.
- Dépôt GitHub : ne pas envoyer de dossier `.git` ni `.config`. Envoyer les fichiers du projet, ou utiliser GitHub Desktop.

## Version 0.6.2
- Dependabot : plus de mises à jour majeures automatiques (une seule bascule de `react-dom` en 19 casse l'installation, car `react` et `react-leaflet` restent en 18). Les mises à jour mineures sont regroupées en une seule demande.
- Après un premier `npm install` sur votre ordinateur, commitez `package-lock.json`, puis remplacez `npm install` par `npm ci` dans `.github/workflows/ci.yml` pour des tests reproductibles.
- Les failles restantes de `npm audit` viennent de `@capacitor/cli` (outil de développement, via `tar`) : sans effet sur l'appli en production. La bascule vers Capacitor 7 se fera à part, car elle demande de changer toute la famille `@capacitor/*` ensemble.

## Version 0.6.3
- `npm audit` signalait 4 failles « high » dans la chaîne `firebase` → `@firebase/firestore` → `@grpc/grpc-js` : Firestore fige une ancienne version de `@grpc/grpc-js`, même dans firebase 13. Le champ `overrides` de `package.json` impose une version corrigée. Ce module ne sert que côté Node : l'appli (navigateur) n'est pas concernée.
- Ne PAS lancer `npm audit fix --force` : il rétrograderait Firebase en 9.14.0.
- Nettoyage du dépôt : supprimer `.config`, `logs`, `objects` et tout autre élément issu de l'ancien dossier `.git` (`refs`, `hooks`, `info`, `branches`, `HEAD`, `config`, `description`, `COMMIT_EDITMSG`, `index`).

## Aperçu en ligne (GitHub Pages)
- Sur GitHub : **Settings** → **Pages** → **Source : GitHub Actions**. Chaque envoi sur `main` republie l'aperçu à l'adresse `https://<compte>.github.io/TrackPulse/`.
- L'aperçu tourne en mode démo (flotte simulée, aucune donnée réelle, aucune clé Firebase).
- GitHub Pages sur un dépôt privé demande un forfait payant. Sinon : GitHub Codespaces (bouton **Code** → **Codespaces**), puis `npm install` et `npm run dev`.

## Version 0.6.5 : publication Pages fiabilisée
- `deploy.yml` en deux étapes (compiler, puis publier), avec `actions: read` et une attente de l'artefact. Corrige l'erreur « No artifacts named github-pages » (liste d'artefacts de GitHub parfois en retard juste après l'envoi).
- Pour relancer : **Re-run failed jobs** (ne relance que la publication) ou **Run workflow**. Éviter **Re-run all jobs** sur l'ancienne structure.
- Fichiers à remplacer sur GitHub : `.github/workflows/deploy.yml` et `vite.config.js` (ligne `base`).

## Version 0.7 : confort sur PC
- Clavier : `/` ouvre la recherche, `↑` `↓` parcourent la liste des appareils, `Échap` ferme le panneau.
- Nombre d'alertes dans le titre de l'onglet, barres de défilement fines, panneaux plus larges sur grand écran.
- Installation comme appli de bureau : dans Edge ou Chrome, icône « Installer » dans la barre d'adresse (sur le site publié en https).
- Fichiers modifiés : `src/components/Sidebar.jsx`, `src/pages/Fleet.jsx`, `src/styles.css`.

## Version 0.8 : application Windows (.exe)
- Sur GitHub : **Actions**, **Application PC (.exe)**, **Run workflow**. Au bout de quelques minutes, ouvrez l'exécution : section **Artifacts**, **TrackPulse-Windows** (un zip avec l'installateur et une version portable).
- Windows peut afficher « Windows a protégé votre ordinateur » : l'application n'est pas signée (une signature de code est payante). Cliquer sur **Informations complémentaires**, puis **Exécuter quand même**.
- L'application de bureau est en mode démo (flotte simulée) tant qu'aucune clé Firebase n'est fournie à la compilation.
- Test local : `npx vite build --mode electron --base=./ --outDir desktop/app --emptyOutDir`, puis dans `desktop` : `npm install` et `npm start`.

## Version 0.9 : coque d'application et paramètres
- Barre de navigation à gauche avec icônes (lucide-react), badge d'alertes, logo TrackPulse (SVG), favicon.
- Page **Paramètres** : compte et déconnexion, thème (auto, clair, sombre), seuils de vitesse et de batterie, confidentialité, raccourcis, à propos.
- Thème sombre (carte comprise). Sur mobile, la barre passe en bas de l'écran.
- Nouvelle dépendance : `lucide-react` (icônes). Lancer `npm install`.

## Version 1.0 : inspirée des plateformes de flotte
- **Vue d'ensemble** : indicateurs (statuts, batterie, alertes, km, arrêts) et liste « à surveiller » (hors ligne, batterie faible, perdu).
- **Groupes** : filtre par groupe (ville en démo ; champ `group` de l'appareil en mode réel).
- **Alertes** : filtre par gravité, acquittement (une alerte traitée sort de la liste), badge des alertes à traiter.
- **Score de conduite** : formule visible (100 − 8 par excès de vitesse), dans les rapports.
- **Appareil perdu ou volé** : l'administrateur le signale ; alerte s'il bouge, étiquette « Perdu ».
- Non faisable depuis une appli web : boîtier GPS embarqué, caméra embarquée, verrouillage ou effacement à distance (demande une inscription de l'appareil dans un outil de gestion type Intune).

## Version 1.1 : réglages en liste groupée
- Page Paramètres refaite : pastilles d'icônes colorées, sections (compte, appareil et localisation, affichage et alertes, sécurité et confidentialité, assistance, à propos), pages de détail avec retour.
- Nouveautés : Mon profil, Localisation (état du suivi et de l'autorisation), Changer le mot de passe (e-mail de réinitialisation), Politique de confidentialité et Conditions d'utilisation (textes de travail à faire valider par un juriste), Aide et tutoriels, Signaler un bug (page de tickets GitHub, voir `src/lib/config.js`), Supprimer mon compte.
- `firestore.rules` : un utilisateur peut supprimer son propre profil. À republier.

## Version 1.2 : version automatique, localisation
- **Numéro de version automatique** : `1.0.<nombre de commits>`. Chaque envoi sur GitHub crée un nouveau numéro, affiché dans Paramètres, Version (page « Mises à jour », avec date de compilation et bouton de vérification). L'installateur Windows porte le même numéro. Pour changer de majeur ou de mineur, modifier `version` dans `package.json`.
- **Localisation** : sur un appareil enregistré, un bandeau demande d'activer la localisation si elle est coupée (jours ouvrés), et l'état est transmis aux administrateurs (« Loc. off », Vue d'ensemble). Une appli web ne peut pas l'activer de force ; l'appli native Android/iOS demande l'autorisation « toujours ».
- `DESIGN.md` : contexte de design du projet.
- `firestore.rules` : champ `locationState`. À republier.

## Version 1.3 : une entreprise ne voit jamais les données d'une autre
- **Modèle** : `users/{uid}` (profil, rôle, `orgId`), `orgs/{orgId}` (entreprise) et, sous chaque entreprise, `devices`, `vehicles`, `zones`, `alerts`, `audit`. `invites/{code}` : invitations à usage unique, 7 jours.
- **Isolation** : `firestore.rules` n'autorise l'accès à `orgs/{orgId}/...` qu'aux membres de cette entreprise ; un membre ne voit que ses appareils, un admin voit ceux de son entreprise. À republier, puis à tester dans le simulateur de règles avec deux entreprises.
- **Comptes** : « Créer le compte de mon entreprise » (le créateur devient admin) ou « J'ai un code d'invitation ». Panneau **Équipe** (admin) : membres, rôles, invitations.
- **Cloud Function** : `functions/index.js` surveille `orgs/{orgId}/devices/{id}` et écrit les alertes dans la même entreprise. À redéployer.
- Les anciennes données (collections `devices`, `zones`... à la racine) ne sont plus lues : repartir à zéro, ou les migrer.
- Les véhicules sont prévus dans les règles (`orgs/{orgId}/vehicles`) ; l'écran de gestion viendra ensuite.
- Alternative Supabase : voir la discussion dans la conversation (PostgreSQL + règles RLS sur `org_id`).

## Supabase (préparation)
- `supabase/migrations/0001_init.sql` : schéma complet (entreprises, appareils, véhicules, historique des positions, zones, alertes, journal, invitations), règles RLS, contrôle du suivi sur le serveur (jours et heures de travail, consentement), alertes calculées par la base, temps réel.
- `supabase/functions/ingest` : réception des positions des boîtiers GPS (Traccar) pour les engins.
- `supabase/README.md` : mise en place. L'interface utilise encore Firebase ; le branchement est l'étape suivante.

## Version 2.0 : interface branchée sur Supabase
- Firebase est retiré (paquet, règles, fonction serveur) : les anciens fichiers `firestore.rules`, `firebase.json` et le dossier `functions` peuvent être supprimés de GitHub. Variables : `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (vides = mode démo).
- Comptes : l'inscription garde le nom de l'entreprise (ou le code d'invitation) ; à la première connexion après confirmation de l'e-mail, l'entreprise est créée ou rejointe (fonctions `create_org` et `join_org`).
- Les alertes, la dernière position et le contrôle des jours et heures de travail sont faits par la base (déclencheurs SQL). L'appli lit en temps réel ; chaque entreprise ne reçoit que ses lignes (RLS).
- Aperçu public ou appli Windows connectés à Supabase : ajouter les secrets `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans GitHub (Settings, Secrets and variables, Actions).
- Pas encore migré : rapports hebdomadaires en mode réel (km et temps à zéro), historique de trajet, écran des véhicules.

## Version 2.1 : base Supabase en service
- Projet Supabase `trackpulse` créé et schéma appliqué ; isolation entre entreprises testée sur la vraie base. Voir `supabase/README.md`.
- L'aperçu publié et l'appli Windows se connectent à ce projet (valeurs par défaut dans les workflows ; remplaçables par des secrets GitHub). Pour garder un aperçu en démo, définir les secrets avec une valeur vide n'est pas suffisant : retirer les lignes `VITE_SUPABASE_*` du workflow.

## Version 1.1
- **Panneaux déplaçables** : glisser l'en-tête (double-clic : position d'origine). Plusieurs panneaux ouverts en même temps, chacun avec son bouton Fermer ; cliquer sur un panneau le place au premier plan ; `Échap` ferme celui du dessus. Positions mémorisées. Sur téléphone et petite tablette, les panneaux restent des feuilles basses (non déplaçables).
- **Version** : `package.json` donne le début (1.1) ; le troisième nombre est le nombre de commits (1.1.57). L'installateur Windows suit le même numéro. Après une mise à jour, un message annonce la nouvelle version et ses nouveautés (`src/lib/changelog.js` à compléter à chaque 1.x).
- **Avertissement Windows (SmartScreen)** : il vient de l'absence de signature numérique. Voir la discussion : signer chaque version avec un certificat de signature de code ; la confiance se construit avec le temps ; ou installer l'appli depuis le navigateur (PWA), ce qui n'affiche pas cet avertissement.

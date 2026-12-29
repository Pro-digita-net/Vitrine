# Reprise de Vitrine

Branche `astra/dernieres-corrections-2026-12` basée sur `32d824c`. La rc.12 provient du commit Account `83af966e1096044b6c035765b59526f51b84f399`.

## Account 1.0.0-rc.12 et chargement commun · 29 décembre 2026

La Vitrine sert `@prodigital/loading` 1.8.0 avant la configuration publique et laisse Account reprendre le même élément. Les libellés de connexion et les transitions sont dans Account. Le site pré-rendu reste lisible immédiatement. Le rendu serveur installe aussi l’archive de chargement lors de la construction de son image.

- SHA-256 de la rc.12 : `3ce09877dd801d0a3182b7f436c8d56d45d8b6bd375fc57904539f438a0fa927`.
- SHA-256 du chargement : `1549a7129a5d589fec79be26d57bfbf3db11ffe6b0200a71cc7ca1702aa620f4`.
- Recette locale après la construction du site avec `python scripts/test-auth.py` (réponses simulées).

## Account 1.0.0-rc.11 · 29 décembre 2026 · PR #12

Source Account `2432918aef496908c7ea9c4cdc765f93e4a44138`. SHA-256 de l'archive `e997ffd57b41ba5bc14b599cf8e8046499a84ef689ac0c4deaf17a923f4ba819`. Demande Core 073.

- La session expose `subscriptions` : une offre en cours par logiciel et l'adresse pour en changer. Les tarifs affichent « Votre offre actuelle » et « Passer à ». Vérifié avec une vraie connexion Keycloak.
- Nouvel écran `/espace-client/confirmer-email`, sans pied de page.
- Un seul thème ivoire, plus de réglage d'apparence.

## Account 1.0.0-rc.10 · 28 décembre 2026 · PR #11

Source Account `824425bee8f21e8d9aba54bd802e8d829bb15260`. Archive vérifiée avant copie dans vendor (SHA-256 `769dacf0f50b5114423f0dcc92e106199b156273d03b0bfb425aa191a69034be`). Correctif de livraison appliqué à b75c5c4. La RC9 reste archivée.

- `directLogin` ouvre Keycloak directement. Account conserve la sélection et les messages d’erreur. Aucun changement de style de la barre, des panneaux ou du chargement à reporter dans Keycloak.
- Le pied de page disparaît aussi sur le retour OIDC et l’invitation. Sur le choix d’entreprise, RC10 affiche parfois le second facteur sans changer d’URL. Le test Playwright vérifie la transition en simulant la réponse multifacteur de Core. À la prochaine mise à jour, vérifier le sélecteur du titre dans l’alerte, ou utiliser un état explicite si Account en expose un.
- Le menu connecté place la facturation après les logiciels. Le filtre Solo, Pro et Business vaut pour chaque logiciel public. Les options restent disponibles. La liste de prestations possède un titre de niveau 2 accessible lorsque Studio n’en fournit pas.
- Installation propre, builds navigateur et SSR, SEO (22 pages), quatre tests shared et test-auth.py validés. Chromium à 320, 390, 820 et 1440 px, build local sur 5601 et lectures API sur 5496. Authentification, panne et catalogue vide simulés. Captures dans `C:/ProDigital/audit/corrections/cloture/preuves/astra-rc10`. Refaire la recette connectée sur 5497 après publication du build par Claude.

## Historique Account 1.0.0-rc.9 · 28 décembre 2026 · PR #11

Cette livraison remplace la candidate RC8. Le paquet vient de `audit/corrections/cloture/livraison-astra-rc9/`, source Account `319c0e50ca3208cfb1187a987b5c421c0e7b9bbe`. L’archive RC8 reste inchangée et n’est plus référencée dans les manifestes.

- SHA-256 de l’archive vérifié avant intégration — `9ec12db47b637c56e1a8996b5f6c359831eb6b4563bf80a2337badfa8c8667ac`.
- SHA-256 du contenu recalculé selon le script Account — `cad24710860804c69f02273a2818e38b9e5c5e0274e2bffbba811e6fa2712a55`.
- Les destinations Licences et Consommations viennent de la session Account. Le filtre de consommation commun reste géré par RC9. Le guide Abonnements renvoie vers Licences.
- Le logo, le composant de chargement, ses styles et les délais de 450 ms et 15 s restent inchangés. Le pied de page reste absent uniquement sur les trois routes publiques d’accès.

### Recette intégrée sur le port 5497

Le banc a servi les fichiers compilés de cette branche. Keycloak, la boîte de recette, Core et Stripe TEST ont traité les parcours avec des identités fictives. Les étapes ci-dessous ne nécessitent aucune donnée de production.

| Parcours | Résultat observé |
|---|---|
| Inscription depuis la sélection fournie par Core | Après confirmation de l’e-mail, retour à la même URL avec Atlas Pro mensuel, 5 licences et 15 € TTC. Création de l’entreprise puis activation. |
| Connexion depuis la fiche Atlas | Retour à l’URL complète de souscription avec un compte existant, sans achat supplémentaire. |
| Invitation ouverte dans deux onglets avant acceptation | Première acceptation réussie. Dans le second onglet, le code déjà utilisé est refusé (401) puis la session ordinaire est créée (201). Même entreprise, aucune erreur affichée. |
| Licences | Une réservation puis une seule attribution. Core confirme 2 titulaires et 3 places libres sur 5. |
| Consommations et recharge | Accord décoché par défaut. Une recharge de 500 e-mails, 3 € TTC, 500 crédits disponibles dans Core. Une seule application sur ce compte. |
| Stripe TEST | Mode test contrôlé avant chaque saisie. Deux paiements réussis et deux factures payées de 15 € et 3 €. |

### Contrôles complémentaires

- Dans frontend, `npm ci`, `npm run build`, `npm run build:ssr`, `npm run test:seo` (22 pages) et `python scripts/test-auth.py` (Chromium, 4 largeurs) réussissent. Ce dernier test utilise des réponses simulées pour les délais, les erreurs, le clavier et la réduction des animations.
- Sur le banc, axe et contrôle de largeur sur les trois écrans d’accès à 320, 390, 820 et 1440 px, puis sur Licences, Consommations et Abonnements à 320, 390, 820 et 1280 px. Aucun débordement horizontal ni violation détectée sur ces 24 rendus.
- Test distinct avec nginx non privilégié 1.28 hors réseau. Les deux routes répondent en HTTP 200. La requête d’invitation factice ne figure pas dans le journal d’accès et sa réponse impose `no-referrer`. La connexion reste journalisée avec `same-origin`.

## Historique RC7 · Remise à Tech · 28 décembre 2026 · PR #11 après 5b44777

Le banc isolé de clôture est accessible sur [la Vitrine locale](http://127.0.0.1:5387/), [les prestations](http://127.0.0.1:5387/expertises), [Atlas](http://127.0.0.1:5387/logiciels/atlas#tarifs) et [la connexion](http://127.0.0.1:5387/espace-client/connexion). Garder exactement cet hôte pour le retour OIDC. Le serveur local sert le dist frontend dans la copie de recette. Le banc dépend des processus locaux de Claude, de Docker et du catalogue de test. Pour le reconstruire, voir audit/corrections/cloture/recette/LISEZMOI.md en utilisant le frontend de cette PR déjà raccordé à RC7.

### Intégration

- Périmètre frontend uniquement. Account 1.0.0-rc.7, source 20af7b7, SHA256 d09a32c0037b94fa1d3a94ef802f2b7764ff67d332720ca2b6a4c584084d1c6d. Archive inchangée. Configuration officielle avant le script client, session publique chargée au montage, destinations fournies par Account. Aucun jeton traité par Vitrine. Autorisation de connexion à l’origine d’identité dans la CSP nginx.
- Accueil et Account partagent SiteChrome, les paramètres CMS et les styles de navigation. La barre desktop à 1385 px est inchangée. Les trois parcours de prestations conservent les textes personnalisés de Studio. Les descriptions contextualisées remplacent uniquement les étapes par défaut.
- Le filtre de lancement dans useCommerce limite la vente publique Atlas aux identifiants solo, pro et business disponibles dans Core. À revoir lors de l’ouverture de nouvelles formules. Les anciennes souscriptions restent dans Account. Les prix, plafonds, essais éventuels et devis restent fournis par Core.
- La navigation des abonnements mène aux factures et à Mon équipe selon les liens autorisés. La gestion des titulaires, invitations, réattributions et résiliations demeure dans les écrans Account. Les recharges conservent leur devis et leur consentement explicite.

### Vérifications locales

Dans frontend, exécuter `npm ci`, `npm run build`, `npm run build:ssr` et `npm run test:seo`. Build navigateur, SSR et contrôles sur 22 pages réussis. En local installation npm hors ligne à partir du paquet vérifié. Contrôles Playwright et axe dans audit/signature-*. Galerie hors dépôt dans audit/signature-preuves/index.html. Données de test uniquement.

- Accueil, fiche Atlas, sélection, connexion, prestations, formations et logiciels à 320, 390, 820, 1385 et 1440 px. Liens de navigation, footer, mouvements réduits et débordements. Comparaison binaire de la navbar à 1385 px avec 5b44777.
- Frise et devis Pro annuel jusqu’à la sélection lisible sur trois formats. Session réelle Keycloak du banc, compte interne avec deuxième facteur et entreprise fictive Pro. Accueil connecté, consommations, abonnements, équipe et entreprises à 390, 820 et 1440 px. Test du filtre Atlas, devis de deux recharges avec confirmation désactivée, navigation au clavier et déconnexion.

### Réserves de qualification

- RC7 fournit les emplacements globaux header/footer. AccountGuide complète les en-têtes existants via des portails. Son filtre dépend des intitulés des relevés RC7. Il filtre les relevés, pas les formulaires de recharge. Demande transmise dans COORDINATION-ASTRA.md pour un filtre natif commun par identifiant de logiciel et des emplacements stables. Un seul logiciel disponible pour ce test.
- La création d’entreprise hors souscription reste autorisée par certains profils RC7. Le guide exploite le retour de souscription, seul Claude peut imposer la règle côté Core. Pas de liste de titulaires filtrée par abonnement dans le contrat de session.
- Reste à qualifier avec Tech sur une offre éligible et des profils restreints : invitations réelles, transfert, résiliation, création et retour après inscription, essai configuré, paiement et remboursement. Aucune opération de ce type exécutée par cette passe. Vérifier également nginx HTTPS et le thème externe Keycloak dans leur environnement. Aucun changement de Keycloak, MFA, backend, production ou branche cible.

## Historique · passe après 591626e

Cette passe reste dans frontend. La version qualifiée 591626e et son banc 5287 restent disponibles. La nouvelle Vitrine est testable à http://127.0.0.1:5398/ sur le poste de recette. Le lanceur local audit/cloture-vite.mjs passe les appels publics au port 5286 et renvoie la navigation Account vers l’origine 5287 enregistrée auprès du Keycloak de test. Cette redirection ne fait pas partie du code livré.

### Validé sur cette branche

- Barre de navigation à 1 385 × 91 px selon la référence reçue. Le logo et Le studio ouvrent la racine. Les quatre destinations et leurs intitulés sont fixes. Le CMS conserve la visibilité du menu et les ancres ou filtres des sections, sans réintroduire les anciens liens en double. Le lien client ouvre la connexion intégrée.
- Trois prestations indépendantes du catalogue, avec contact de secours si une fiche manque. Le bloc logiciel disparaît sur confirmation d’un catalogue Core vide. En cas de panne, le mécanisme de présentation éditoriale reste sans prix et sans souscription.
- Grille ajustée au nombre d’offres publiées. Licences incluses, maximum, supplément par période, quotas et limites en tête du comparatif. Les fonctionnalités sont regroupées seulement si Core les confirme incluses dans toutes les offres. Test à trois colonnes en filtrant les réponses dans Playwright, sans renommer ni republier les offres du banc.
- Build navigateur et rendu serveur, 22 pages SEO. 28 vues Playwright avec axe en 320, 390, 820 et 1440 px. Sur la RC6 qualifiée, connexion réelle avec le compte de recette, puis 9 contrôles des écrans compte, consommations et abonnements aux trois largeurs principales. Aucun défaut signalé par axe ni débordement horizontal constaté sur cet échantillon.
- Navigation au clavier, menu mobile, Échap, lien vers Keycloak, accès aux trois prestations, catalogue vide et indisponibilité vérifiés. Sélection annuelle et transmission de la quantité vérifiées sans achat.

### Raccordements en attente de Claude

1. Account RC6 ne publie pas d’interface d’identité pour la navbar publique. Le composant ClientNavigation reste en mode visiteur. Une fois la nouvelle archive remise, vérifier son SHA de source et son empreinte avant installation. Raccorder après le montage côté navigateur le nom, les destinations autorisées (logiciels, facturation, profil, paramètres) et la déconnexion fournis par Account. Ne pas mettre ces valeurs dans le HTML public, ne pas interroger le stockage d’Account. Tester la révocation, le changement de droits, le retour sur la Vitrine et les deux états du menu avec une session réelle.
2. CreditPanel est un composant de présentation non monté. Il attend les libellés, montants, soldes, dates, alertes et confirmations émis par le fournisseur. La sélection seule ne déclenche aucun achat. Le contrôle final appartient à Account. Si la prochaine version du paquet intègre déjà la recharge, privilégier son écran et retirer ce composant en attente. Tester les refus et les retours avec Stripe TEST exclusivement.
3. Le banc qualifié publie toujours le catalogue précédent. Aucune valeur de lancement n’a été inventée ni publiée. Rejouer les captures et les tests de sélection sur Solo, Pro et Business lorsque Studio et Core fourniront ces trois offres validées. Contrôler alors également l’absence d’essai, de modules et de sur-mesure dans le parcours de lancement.

## Historique de la remise initiale du 28 décembre 2026

La PR cible commercial/refonte-2026-12 (Vitrine #10). Account #9 à f59d933 fournit le paquet 1.0.0-rc.6. Empreinte SHA-256 vérifiée sur l’archive livrée et version contrôlée après installation.

```
89cb49f66773d68ba0578c91cd06d64f7a18fceace6e7abd963013934ba43f58
```

Le banc isolé de Claude sert le build navigateur sur http://127.0.0.1:5287/ et relaie les appels vers le port 5286. C’est cette origine qui est enregistrée pour le retour de connexion. Pour rejouer le banc, suivre recette/LISEZMOI.md et utiliser le build de cette branche dans site-astra. Ne pas réinitialiser un banc utilisé par une autre personne.

- Navigation centrale fixe dans l’ordre Prestations, Logiciels, Formations. Logo vers la racine. Ancienne URL /studio conservée pour les liens existants.
- La section logiciels reste présente sur l’accueil, indépendamment de l’ancien réglage de visibilité du bloc solutions. Les prix et la souscription exigent le catalogue Core. Le CMS fournit les présentations en cas de panne. Lors de la recette, une fiche Atlas a dû être publiée dans le CMS isolé après réinitialisation du banc.
- Limite de l’API actuelle à vérifier par Tech. Le CMS public SaaS et le catalogue passent tous deux par publishedSoftware(). Une panne Core peut donc vider également le CMS public. Dans ce cas, seules les présentations publiques précédemment reçues dans le même onglet sont reprises pendant une heure, sans offre ni lien marchand. Aucun brouillon en cache. Sans historique, le titre et le contact restent accessibles. Pour garantir le catalogue dès la première visite pendant une panne, exposer les fiches publiques indépendamment de Core avec une règle de retrait explicite.
- Les frises sont déclenchées par IntersectionObserver, avec transformation et opacité en CSS. La réduction des animations laisse toutes les étapes visibles. Les panneaux intitulés NOTRE EXPERTISE sont retirés. Les fiches conservent leur titre et leur contenu.
- Contrôles sur ce build à 390, 820 et 1440 px, 18 vues Playwright avec axe sans violation détectée ni débordement horizontal. Les trois modes de panne et les deux frises ont été testés. Les 8 contrôles supplémentaires de contraste sur la RC6 en clair et sombre utilisent le scénario de Claude avec réponses simulées pour les écrans privés.
- Sur le banc réel, 3 licences et les modules Projets et Service client sont transmis du configurateur à la connexion, puis redirection Keycloak vérifiée. Le paiement et la création de compte ne sont pas rejoués dans cette passe. Qualifier les écrans privés et la facturation avec Tech avant toute livraison en production.

## Finitions après recette manuelle

- Le bouton unique ouvre l’espace client. Les trois raccourcis sous le visuel du bureau reprennent les identifiants des prestations publiées.
- La fiche `/logiciels/:application` rassemble désormais la présentation, les images, la démonstration, les fonctionnalités, les tarifs et la souscription. La route de démonstration propose une demande par contact en l’absence de demo_url. Publier une description commerciale dans la collection SaaS pour remplacer le texte du banc. En attendant, la fiche peut afficher les noms des fonctionnalités reçues.
- Les quatre anciennes pages publiques sont retirées du registre partagé et du sitemap de build. Vite et nginx répondent en 308 vers le catalogue qui ouvre la rubrique du logiciel demandé ou du seul logiciel disponible. Avec plusieurs logiciels sans choix explicite, le catalogue laisse choisir. Le sitemap dynamique de production utilisera le registre partagé lors de la reconstruction par Tech.
- Le formulaire conserve les questions conditionnelles. Le contrat de contact transmet du texte. Les pièces jointes passent par le lien de messagerie à l’étape 3. Un téléversement direct demanderait une évolution de l’API par Claude.
- La connexion conserve le paquet Account intact. Le composant SelectionLabel lit le choix du routeur et place les noms publics dans le panneau du paquet. Vérifier ce point lors de tout changement de balisage de la RC. Les paramètres de souscription, options comprises, restent gérés par Account.
- Pour consulter le frontend en développement sans le retour OIDC, avec l’API sur le port 5286, ouvrir PowerShell depuis frontend et lancer les commandes suivantes.

```powershell
$env:API_PROXY_TARGET = 'http://127.0.0.1:5286'
npm.cmd run dev -- --port 5397 --strictPort
```

Ouvrir http://127.0.0.1:5397/ dans le navigateur. Si le serveur est déjà actif, ouvrir directement cette adresse.

## Parcours et données

- `src/Showcase.jsx`, `main.jsx` et `ContactForm.jsx` reprennent la maquette hybride, les prestations, le contact et le pied de page. Les valeurs éditoriales personnalisées du CMS restent prioritaires. Contrôler en recette les contenus publiés et les liens de présentation. La capture Atlas de démonstration sert de repli quand le CMS ne fournit aucune image.
- `GET /api/v1/public/catalog` alimente les logiciels. Sans résultat, le carrousel disparaît. Pour un seul produit, aucune commande de défilement. Les offres sont rendues dans l’ordre reçu sur quatre colonnes au maximum. Le banc publie une cinquième formule de recette. Vérifier la sélection dans Core avant ouverture au public.
- `src/Pricing.jsx` lit `GET /api/v1/public/catalog/{application}/comparison?currency=…`. Les montants, taxes, essais et mois offerts sont ceux du catalogue et du comparatif. Le tableau se filtre et défile horizontalement sur les petits écrans.
- `POST /api/v1/public/catalog/configure` reçoit application, plan, interval, currency, quantity et options (code, quantity). Le configurateur temporise 250 ms, annule les requêtes obsolètes et attend une réponse valide. Les dépendances proposées par completed_options nécessitent une action du visiteur. La destination est account.subscribe_base suivie de subscribe_path. Un 429 entraîne une nouvelle tentative selon Retry-After. Un 503 retire le total et propose un nouvel essai.

## Intégration à qualifier avec Tech

1. Vérifier la version de Core (PR #23) et CORE_API_URL sur la Vitrine. Contrôler la destination account.subscribe_base avant et après bascule vers `/espace-client`. Le lien de navigation ouvre directement cet espace. Activer sa configuration avant diffusion.
2. Le paquet Account 1.0.0-rc.6 est livré dans vendor, avec intégrité npm verrouillée. La dépendance est facultative pour le rendu serveur dont l’image ne copie pas vendor. Elle est requise par le build navigateur. Installer avec `npm ci` sans exclure les dépendances facultatives. Vite copie les guides et crée une entrée HTML distincte, hors sitemap.
3. Configurer CLIENT_SPACE_OIDC_CLIENT_ID et vérifier `GET /api/v1/public/espace-client/config.js` (window.__CLIENT_SPACE_CONFIG__, basePath, origines Core et connexion). En absence de configuration, la page propose le contact. Valider le retour OIDC `/espace-client/auth/callback` et les origines de `nginx/client-headers.conf` selon l’environnement (api.pro-digital.net et auth.pro-digital.net actuellement). Tester en conteneur le rechargement des liens profonds, les guides, no-store et noindex.
4. Recetter avec un compte habilité le profil, les entreprises, les abonnements, la facturation, les licences et les logiciels dans le paquet. Vérifier la reprise après connexion du plan, des options, de la quantité et de l’essai, puis le devis et le paiement en environnement de test. Vérifier séparément l’envoi du formulaire. Aucun paiement, envoi ni changement de compte réalisé ici.

## Vérifications locales

- Depuis frontend, lancer `npm run build`, `npm run build:ssr`, puis `npm run test:seo` (22 pages). Depuis la racine, exécuter les quatre fichiers `shared/test-*.mjs` avec Node.
- Playwright Chromium sur Vite local avec les API de recette du port 5286. Accueil, contact, catalogue, fiche Atlas, connexion avec et sans sélection à 320, 390, 768, 820, 1024 et 1440 px. Aucun débordement global ou écart détecté par axe (WCAG 2 A, AA et 2.1 AA). Ces contrôles automatiques ne valent pas certification.
- Vérifiés sur le banc, le calcul annuel, le changement de quantité, les options et la dépendance Pilotage/Rapports, le lien transmis à Account et l’écran de connexion. Les quatre anciennes adresses ont été suivies jusqu’à leur section, et 35 liens locaux vérifiés. Second logiciel et panne 503 simulés uniquement dans le navigateur de test lors de la première intégration. Pas de validation des écrans authentifiés ni du routage nginx en production.

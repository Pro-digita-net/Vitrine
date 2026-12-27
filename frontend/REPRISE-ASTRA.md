# Reprise de Vitrine

Branche `astra/vitrine-refonte` basée sur `commercial/refonte-2026-12` à 53bb14d (PR #10). Conserver cette base pour la recette. Les changements portent sur frontend et les fonctions de transformation du catalogue dans shared. Aucun changement dans backend.

## Finitions après recette manuelle

- Le bouton unique ouvre l’espace client. Les trois raccourcis sous le visuel du bureau reprennent les identifiants des prestations publiées.
- La fiche `/logiciels/:application` rassemble désormais la présentation, les images, la démonstration, les fonctionnalités, les tarifs et la souscription. La route de démonstration propose une demande par contact en l’absence de demo_url. Publier une description commerciale dans la collection SaaS pour remplacer le texte du banc. En attendant, la fiche peut afficher les noms des fonctionnalités reçues.
- Les quatre anciennes pages publiques sont retirées du registre partagé et du sitemap de build. Vite et nginx répondent en 308 vers le catalogue qui ouvre la rubrique du logiciel demandé ou du seul logiciel disponible. Avec plusieurs logiciels sans choix explicite, le catalogue laisse choisir. Le sitemap dynamique de production utilisera le registre partagé lors de la reconstruction par Tech.
- Le formulaire conserve les questions conditionnelles. Le contrat de contact transmet du texte. Les pièces jointes passent par le lien de messagerie à l’étape 3. Un téléversement direct demanderait une évolution de l’API par Claude.
- La connexion conserve le paquet Account intact. Le composant SelectionLabel lit le choix du routeur et place les noms publics dans le panneau du paquet. Vérifier ce point lors de tout changement de balisage de la RC. Les paramètres de souscription, options comprises, restent gérés par Account.
- Pour tester localement avec le banc Vitrine sur le port 5286, ouvrir PowerShell depuis frontend et lancer les commandes suivantes.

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
2. Le paquet Account 1.0.0-rc.1 est livré dans vendor, avec intégrité npm verrouillée. La dépendance est facultative pour le rendu serveur dont l’image ne copie pas vendor. Elle est requise par le build navigateur. Installer avec `npm ci` sans exclure les dépendances facultatives. Vite copie les guides et crée une entrée HTML distincte, hors sitemap.
3. Configurer CLIENT_SPACE_OIDC_CLIENT_ID et vérifier `GET /api/v1/public/espace-client/config.js` (window.__CLIENT_SPACE_CONFIG__, basePath, origines Core et connexion). En absence de configuration, la page propose le contact. Valider le retour OIDC `/espace-client/auth/callback` et les origines de `nginx/client-headers.conf` selon l’environnement (api.pro-digital.net et auth.pro-digital.net actuellement). Tester en conteneur le rechargement des liens profonds, les guides, no-store et noindex.
4. Recetter avec un compte habilité le profil, les entreprises, les abonnements, la facturation, les licences et les logiciels dans le paquet. Vérifier la reprise après connexion du plan, des options, de la quantité et de l’essai, puis le devis et le paiement en environnement de test. Vérifier séparément l’envoi du formulaire. Aucun paiement, envoi ni changement de compte réalisé ici.

## Vérifications locales

- Depuis frontend, lancer `npm run build`, `npm run build:ssr`, puis `npm run test:seo` (22 pages). Depuis la racine, exécuter les quatre fichiers `shared/test-*.mjs` avec Node.
- Playwright Chromium sur Vite local avec les API de recette du port 5286. Accueil, contact, catalogue, fiche Atlas, connexion avec et sans sélection à 320, 390, 768, 820, 1024 et 1440 px. Aucun débordement global ou écart détecté par axe (WCAG 2 A, AA et 2.1 AA). Ces contrôles automatiques ne valent pas certification.
- Vérifiés sur le banc, le calcul annuel, le changement de quantité, les options et la dépendance Pilotage/Rapports, le lien transmis à Account et l’écran de connexion. Les quatre anciennes adresses ont été suivies jusqu’à leur section, et 35 liens locaux vérifiés. Second logiciel et panne 503 simulés uniquement dans le navigateur de test lors de la première intégration. Pas de validation des écrans authentifiés ni du routage nginx en production.

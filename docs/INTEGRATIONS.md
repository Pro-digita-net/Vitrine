# Vitrine — contrats d'intégration et dépendances

Répartition retenue : la **Vitrine** présente l'offre, gère ses contenus, ses formulaires, son SEO et ses statistiques ;
**Atlas CRM** traite les demandes ; **Studio** pilote l'écosystème et les identités ; **Core** fournit les services
mutualisés. La Vitrine ne contient ni CRM, ni console de supervision globale, ni second système d'authentification.

## Ce que la Vitrine expose

| Endpoint | Accès | Usage |
|---|---|---|
| `GET /api/v1/public/cms/{org}/{collection}` | public | contenus publiés : `pages`, `services`, `formations`, `saas`, `realisations`, `faq`, `forms` (ETag, `no-cache`) |
| `GET /api/v1/public/catalog` | public | catalogue commercial Core (`GET /api/v1/catalog`) relu par le backend ; aucun tarif inventé ; no-store |
| `GET /api/v1/public/cms/{org}/media/{id}` | public | média publié |
| `GET /api/v1/public/route-check?path=` | public (nginx) | 204 si une page sans pré-rendu est publiée, 403 sinon (`auth_request`) |
| `GET /api/v1/public/sitemap.xml` | public | sitemap à jour des contenus publiés (servi à `/sitemap.xml`) |
| `GET /api/v1/public/render?part=head\|body&path=` | public (nginx SSI) | rendu serveur d'une page publiée avec les contenus publiés (titre, méta, canonique, Open Graph, contenu) |
| `POST /api/v1/collect` | même origine | événements de mesure d'audience (anonymes, sans cookie) |
| `POST /api/contact-requests` | même origine | demande de contact (contrat inchangé ; questions validées avec celles publiées) |
| `/api/v1/admin/cms/*` | jeton OIDC + `cms.*` | CMS (contrat existant, inchangé ; collection `faq` ajoutée) |
| `/api/v1/admin/requests`, `/{id}`, `/{id}/retry` | `requests.read` / `requests.retry` | demandes (filtres `q`, `atlas`, `from`, `to` ajoutés ; contrat existant conservé) |
| `GET /api/v1/admin/requests/transmissions?status=`, `/events` | `requests.read` | supervision des transmissions (nouveau) |
| `GET /api/v1/admin/config`, `/me`, `/overview`, `/actors` | public / jeton | configuration de `/admin`, compte, tableau de bord, noms des auteurs |
| `GET /api/v1/admin/analytics?from&to&page&source&device` | `cms.read` | statistiques |
| `GET,POST /api/v1/admin/seo/audits`, `GET /{id}` | `cms.read` / `cms.write` | audits SEO |

Format des pages (collection `pages`) : celui du Site Manager de Studio, versionné `schema: "vitrine-page/1"`
(entrée `site` : `vitrine-site/1`), défini dans `shared/siteContent.js`. Un brouillon sans `schema` est ignoré par le site.

## Dépendances à traiter dans les autres projets

### Keycloak / IAM (piloté depuis Studio) — **requis pour ouvrir `/admin`** — configuration exacte : [KEYCLOAK.md](KEYCLOAK.md)
- **Besoin** : connexion des administrateurs du site.
- **Attendu** : client public `vitrine-site` (code + PKCE S256, redirections `https://pro-digital.net/admin/callback`
  et `http://localhost:8088/admin/callback`, retour de déconnexion `…/admin`) ; client `vitrine-admin` porteur des rôles
  `cms.read`, `cms.write`, `cms.publish`, `requests.read`, `requests.retry` ; mappers audience `vitrine-admin` et
  revendication `organization=prodigital` dans le jeton d'accès ; rôles attribués aux comptes autorisés.
- **Données** : `sub`, `name`/`preferred_username`, `email` (affichage de l'auteur des modifications).
- Statistiques et audit utilisent `cms.read` / `cms.write` : aucun nouveau rôle. Un rôle dédié `analytics.read` pourra
  être ajouté plus tard sans changer le contrat (le backend accepte déjà les rôles préfixés).

### Studio — coordination de l'édition
- **Besoin** : éviter deux éditeurs concurrents des mêmes contenus.
- **Attendu** : dans le Site Manager, l'onglet Pages reste désactivé et renvoie vers `https://pro-digital.net/admin` ;
  s'il est réactivé, il doit conserver le champ `schema` et les sections/champs inconnus d'une page (sinon le site revient
  aux textes d'origine pour cette page). Les nouvelles collections `realisations` et `faq` ne sont pas à éditer dans Studio.
- **Comportement** : aucune rupture pour Studio — l'API `/api/v1/admin/cms` est inchangée (collection `faq` ajoutée).
- Supervision technique des applications SaaS : Studio uniquement ; la Vitrine ne présente que l'offre commerciale.

### Atlas CRM — contrat existant suffisant ; suivi commercial facultatif
- Contrat `atlas-inbound-v1` inchangé (`POST /api/v1/inbound/requests`) ; la relance réutilise la clé d'idempotence
  `site-vitrine:<id>` : Atlas renvoie le même reçu, aucun doublon. La Vitrine affiche l'état de **transmission**
  (en attente, reçue avec n° de reçu, en échec, isolée) — elle ne gère ni le suivi commercial ni la qualification.
- **Évolution facultative** (ne bloque pas la livraison) : afficher, à titre informatif, l'état de traitement commercial
  et un lien vers la fiche Atlas, sans dupliquer de donnée commerciale.

  | Élément | Contrat proposé |
  |---|---|
  | Endpoint | `GET /api/v1/inbound/requests/{requestId}` (`requestId` = identifiant Vitrine déjà transmis) |
  | Authentification | même clé de service que l'envoi, portée supplémentaire `requests.status` (lecture seule) |
  | Réponse 200 | `{ "requestId": uuid, "receiptId": uuid, "receivedAt": iso, "leadId": uuid\|null, "status": "new"\|"in_progress"\|"qualified"\|"won"\|"lost"\|"archived", "updatedAt": iso, "url": "https://atlas.pro-digital.net/…" }` |
  | Erreurs | 401/403 (clé ou portée), 404 (inconnue de l'organisation de la clé), 429 avec `Retry-After` |
  | Données exclues | aucune note, aucun échange, aucun montant : seulement l'état et le lien |
  | Usage Vitrine | lecture à la consultation d'une demande dans `/admin` (aucun stockage, aucune écriture), cache 60 s |

  Côté Vitrine, l'intégration se limiterait à un appel dans `requests-admin.js` (détail d'une demande) et à un badge.

### Core — catalogue commercial public
- La Vitrine lit `GET /api/v1/catalog` (Core 038) via `CORE_API_URL` (défaut `https://api.pro-digital.net`).
- Seuls les produits `visibility=public` et `status=on_sale`, les offres publiques publiées et les tarifs en vigueur sont affichés.
- Si Core ne sert pas encore cette route (404) ou est injoignable, les pages commerciales l’indiquent. Aucun tarif de remplacement n’est affiché.
- Depuis 005, seules les présentations publiées rattachées à un code Core apparaissent. Le backend croise par code GET /api/v1/commerce/catalog?state=all (clé de service catalog.read) et le catalogue public. Seul subscribable=true dans ce dernier autorise les actions de souscription ou d’essai. La clé serveur de lecture est obligatoire pour vérifier le registre et l’archivage. Voir [reprise du catalogue](catalogue/REPRISE.md).
- Les données commerciales restent en lecture seule. La collection saas est exclue de l’import historique.

### ProDigital Account — seul parcours de souscription
- La Vitrine ne crée ni abonnement, ni essai, ni paiement.
- `ACCOUNT_PUBLIC_URL` : origine d’Account. Renseignée, les boutons Souscrire / Essai mènent à `{ACCOUNT_PUBLIC_URL}/souscrire?application=&plan=&interval=&currency=&trial=`.
- Vide, `/souscrire` reste sur la Vitrine, sans encaissement, et oriente vers le contact.
- Account reste responsable de `POST /billing/checkout`, du retour Checkout et de `GET /account/summary`.

### Présentation d'une prestation : page interne ou site externe

Fiches `services`, `formations` et `saas`, champ `draft.presentationUrl` de `/api/v1/admin/cms/entries` :

| Valeur | Effet d'un clic sur la carte |
|---|---|
| absent, `null` ou `""` | page interne du site, à l'identifiant (`slug`) de la fiche. Cas par défaut : aucune fiche existante ne change |
| adresse `https://` complète | ouverture de cette adresse |

- Contrôle à l'écriture, à la publication et à la restauration : `422 presentation_url` si l'adresse n'est pas en HTTPS, contient un identifiant, ou vise un hôte local. En recette locale seulement (`ACCOUNT_PUBLIC_URL` en `http://127.0.0.1`), le HTTP de ce poste est accepté.
- Lecture publique : `content.presentationUrl`, présent seulement après publication. Une valeur douteuse est ignorée et la carte ouvre la page interne.
- Titre, image et identifiant ne changent pas. Le bouton « Souscrire » reste celui de Core et mène à ProDigital Account ; il n'utilise jamais cette adresse. Offres, prix, essai et fonctionnalités viennent toujours de Core.
- Aucune migration : le champ suit les brouillons, les révisions et la restauration.

### Core — CMS
- Le CMS de Core n'est plus lu par le site une fois la bascule faite. L'outil `cms:import` garde l'anomalie de curseur
  signalée le 06/12 (horodatages en microsecondes) : à corriger avant tout nouvel import.

### Moteurs de recherche — non raccordés
- Positions, impressions et clics ne sont pas affichés : ils exigeraient Google Search Console (API, compte de service).
  L'audit SEO est une analyse technique interne, documentée, et non une donnée de Google.

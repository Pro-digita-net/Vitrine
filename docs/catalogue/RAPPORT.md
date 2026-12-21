# Catalogue ProDigital · Core 038 · Rapport du 21 décembre 2026

**Résultat local** — Une déclaration dans Studio suffit pour alimenter la liste Logiciels à sa prochaine ouverture. L’administration appelle Core à la lecture. Elle ne crée aucune entrée CMS tant que la présentation n’est pas enregistrée. Le code Core reste stable, le nom suit le registre et le slug conserve l’URL éditoriale.

**Mise en service en attente** — Aucune action sur la production. La [procédure de reprise](REPRISE.md) décrit la migration 005, l’identité serveur, l’origine Account et la vérification des anciennes fiches. Aucun logiciel réel créé, aucun paiement, achat, déploiement, commit ou push. Seul Site-Vitrine a été modifié. Les données montrées ci-dessous proviennent du banc local jetable. Le prix, le nom modifié et la durée d’essai ne constituent pas une proposition commerciale.

## Captures du lot précédent (037)

| Écran | Ordinateur 1440 × 1000 | Mobile 390 × 844 |
| --- | --- | --- |
| Déclaration Atlas sans contenu | [Catalogue](catalogue-desktop.png) | [Catalogue mobile](catalogue-mobile.png) |
| Présentation et données Core | [Éditeur](fiche-desktop.png) | [Éditeur mobile](fiche-mobile.png) |
| Offre publiée après renommage | [Fiche publique](offres-desktop.png) | [Fiche publique mobile](offres-mobile.png) |

![Liste des logiciels dans l’administration](catalogue-desktop.png)

![Édition d’une présentation](fiche-desktop.png)

![Présentation commerciale et tarif du banc](offres-desktop.png)

## Matrice des données

| Données | Source et contrat | Utilisation |
| --- | --- | --- |
| Identité et cycle | Core GET /api/v1/commerce/catalog?state=all | code, name, state, public, lifecycle, active et requires_subscription en lecture seule. Pas de second identifiant logiciel exposé. Studio /apps/registre pour les changements. |
| Périmètre | Core GET /api/v1/me et session OIDC Vitrine | Clé serveur api_key, organization_id et permission unique catalog.read vérifiés. Droits CMS par organisation, If-Match, révisions et audit conservés. |
| Fiche commerciale et statut | Core GET /api/v1/catalog | Présence publique en vente. Une absence ne permet pas de déduire le statut privé. Les routes /api/v1/commerce/products et /offers sont réservées au propriétaire. Les lectures de capacités par clé applicative sont limitées à l’application concernée. |
| Offres, capacités, quotas, conditions, licences, essais, devises et tarifs | Projection publique Core via GET /api/v1/public/catalog | Valeurs normalisées en mémoire, affichage dans l’éditeur et les vues commerciales. Le CMS ne stocke pas ces valeurs. Pas d’offre de secours. |
| Rattachement et ordre | Vitrine cms.entries, collection saas | Unicité de organization et core_application_code, indépendamment du slug. Archives conservées. Rapprochement explicite des anciennes fiches dépubliées. |
| Texte, public, fonctionnalités éditoriales et avantages | Brouillon et révision publiée du CMS | Pages /solutions/{slug} et présentation synthétique de /logiciels/{code}. Le titre du logiciel provient du registre. |
| Logo, galerie, captures et image principale | Médiathèque Vitrine et identifiants dans la fiche | Fichiers publiés servis par le CMS. Documentation et vidéos sous forme de liens, sans hébergement vidéo ajouté. |
| FAQ et SEO | Collection faq ciblée par saas:{slug}, champs seoTitle et seoDescription | Rendu serveur, métadonnées et sitemap. La fiche commerciale a un titre dérivé du nom Core. |
| Souscription | Account /souscrire | application, plan, interval, currency et trial selon l’offre. Périodicités mensuelle et annuelle uniquement pour les actions directes. Aucun traitement de commande dans Vitrine. |

## Publication et limites

L’affichage exige une révision publiée non archivée, une application non archivée et un produit présent dans le catalogue public Core. La souscription requiert en plus subscribable strictement vrai dans GET /api/v1/catalog, une offre hors option et un prix pris en charge par Account. Le retrait d’un côté suffit à masquer les deux fiches publiques au prochain chargement. L’historique reste disponible. L’indisponibilité du registre bloque la création libre et ferme la projection publique.

Core 038 assure seul le classement. Les états préparation, en vente, vente suspendue et archivé restent lisibles sans offre. Une fiche retirée (retired) est archivée même si le logiciel est opérationnel. L’archivage bloque également le rattachement et la publication CMS. Les prix publics restent consultables si le produit est public et non souscriptible. Les liens Account sont alors masqués, y compris dans le récapitulatif accessible directement.

## Vérifications ciblées 038

Neuf contrôles réussis avec CATALOG_ONLY=1, PostgreSQL 17 jetable, véritable serveur HTTP Core et migrations locales, backend Vitrine, Chrome et OIDC simulé. La déclaration utilise l’API appelée par Studio. Les identités et jetons sont créés en base de test. Aucune session réelle Studio ou Account, aucune émission de clé de production.

- Refus de la création libre, d’un composant, d’un UUID incohérent et d’un fichier de clé invalide. Rotation sans redémarrage. Secret absent des réponses contrôlées (liste admin, fiche publique, catalogue, sitemap). Aucun identifiant CORE_REGISTRY_TOKEN dans les bundles.
- Apparition avant création de contenu, brouillon, publication, reconnexion, renommage, prix et essai Core, lien Account, titre SEO, sitemap, dépublication et republication.
- Fermeture avec conservation du prix sur quatre parcours, archivage avec active=true, retrait du sitemap et du catalogue, conservation de la description, retrait commercial malgré un cycle opérationnel.
- Test partagé du catalogue réussi. Build de production client et SSR réussi, 26 pages générées. La photo contact-assistance signalée par Vite est présente dans dist.

Contrat de référence du dépôt Core dans docs/CONTRAT-CATALOGUE.md, instructions V-1 à V-4. Les campagnes complètes ci-dessous n’ont pas été relancées.

## Historique 037

Une consolidation complète a suivi les essais ciblés. Les nombres ne s’additionnent pas. Le banc utilise PostgreSQL 17 éphémère, la fondation et les migrations du dépôt Core local, son serveur HTTP, deux identités de test en base, le backend Vitrine, Chrome sans interface et un fournisseur OIDC simulé. Le domaine Account de test ne reçoit aucune commande.

| Contrôle | Résultat observé |
| --- | --- |
| Backend et modèles partagés | 17 tests backend réussis. Catalogue CMS réussi. La commande npm test s’est arrêtée sur une ancienne attente de Genesis CRM. Après adaptation, les suites contact, contenu et commerce lancées séparément réussissent. 14 sujets par défaut vérifiés, liste logicielle vide puis Atlas publié en contexte de test. |
| Migration locale | 7 contrôles réussis, dont sauvegarde, application de 004 et 005 depuis 003, conservation du contenu et code nul, rejeu, restauration. |
| Administration et site | 44 contrôles réussis. Registre vierge, refus sans code ou avec composant technique, mauvaise organisation refusée, création via PUT /applications/atlas, apparition sans écriture CMS, unicité, modification et publication. |
| Persistance et cycle | Relecture après actualisation et déconnexion/reconnexion. Nom modifié dans Core sans perte de description. Dépublication CMS puis commerciale, republication unique, retrait après archivage et conservation du brouillon. |
| Commerce | Version et tarif créés par l’API Core locale. Prix vérifié sur fiche, tarifs et comparaison. URL Account avec application et plan contrôlée sans suivre le lien vers un service réel. |
| Interfaces | Six captures et contrôle de largeur du document sur les trois écrans dans les deux formats. Médiathèque, révisions et FAQ testées dans les parcours CMS communs. Pas de test exhaustif de chaque combinaison de médias dans une même fiche, ni de rapprochement manuel sur données réelles. |
| SEO | 26 pages pré-rendues validées. Titre personnalisé Atlas et présence puis retrait du sitemap testés. Audit dynamique après archivage sur 18 pages, 92/100, 0 critique, 23 avertissements. Le score concerne le site de test à cette étape. |
| Production locale | Build client, pré-rendu et SSR réussis. Deux polices et une photo signalées à la résolution SSR sont présentes dans dist. Après retrait des catégories de formation vides signalées par React, reconstruction et test SSR ciblé réussis. git diff --check propre. |

## Sources techniques consultées

Studio docs/qualite-037/RAPPORT.md et inventaire.sql, src/services/software.ts et routes. Core src/core/resources/index.ts, routes studio et commerce, contexte et schémas, fondation SQL et migration 033. Account src/services/commerce.ts, src/app/routes.tsx, src/pages/CatalogPages.tsx et src/lib/subscribeParams.ts. Aucun inventaire de données réelles ni validation de l’identité de production d’Atlas. Les contrôles ne couvrent pas les sessions réelles Studio et Account.

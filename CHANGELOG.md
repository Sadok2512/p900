# Changelog

## 2.19.0 — 2026-12-21 (minor)

- Node Manager : les nodes fixes (Contrôle, Session, Contrôle + Session) sont en tête, triées par site ; une ligne « manquante » en pointillé signale tout rôle fixe qu'aucune sonde ne tient sur un site.
- « Ajouter une sonde » enregistre uniquement une sonde Additionnelle : `node_role: ["ADDITIONAL"]` envoyé au POST /probes (exigé depuis l'Analyzer 2.67.70-a), rôles proposés N3, N6, N9, S1-U, S5-U.

## 2.18.0 — 2026-12-21 (minor)

- Live Trace : nouvel onglet « 3 nodes » (GET /live/traces/:id/e2e, Analyzer 2.67.70-c). Sessions de bout en bout de la trace, un bloc par sonde ordonné Contrôle → Session → Additionnelle aux couleurs de rôle, état « Résolue par la node Contrôle » ou raison de non-résolution, call flow du bloc au clic (ordre capture, seq). Pseudonymes jamais affichés, liens de call flow limités à /e2e-sessions/.

## 2.17.1 — 2026-12-20 (patch)

- Network Topology : le rôle passe sous le nom de la sonde (il chevauchait les noms longs, ex. « OIRAN Local Rust » sous « Contrôle + Session ») ; nom tronqué à 22 caractères avec « … ».
- Rôles fixes en double sur un même site (deux Contrôle, ou un Contrôle + Session à côté d'un Session) : marqués « doublon » en rouge dans Network Topology et dans la pastille de Node Manager.

## 2.17.0 — 2026-12-20 (minor)

- Sondes : rôle de chaque sonde selon l'architecture à deux nodes fixes — Contrôle (violet), Session (turquoise), Additionnelle (ambre), Contrôle + Session (corail, à séparer). Le rôle servi par l'Analyzer (`node_role`, 2.67.70) est utilisé en priorité ; sinon il est déduit des interfaces et marqué « * ».
- Network Topology : cartes et liens de surveillance colorés par rôle, sondes triées Contrôle puis Session puis les autres, légende des rôles.
- Node Manager : pastille de rôle à côté du nom de chaque sonde.

## 2.16.3 — 2026-12-20 (patch)

- Sondes : l'état `ONLINE_IDLE` servi par l'Analyzer 2.67.69-b (battement présent, aucun segment récent) s'affiche « En ligne · au repos » en vert, au lieu de l'état inconnu.

## 2.16.2 — 2026-12-19 (patch)

- Sondes : une sonde distribuée n'affiche plus le CPU, la mémoire ni le disque de la machine de l'Analyzer (`/metrics`, `/safety`). Ces colonnes restent « — » tant que la sonde ne remonte pas ses propres mesures.
- Sondes : une sonde locale (`distributed: false`) affiche « Locale (sans réception distante) » au lieu de « Jamais reçue », et n'a plus le bouton « Enrôler ».

## 2.16.1 — 2026-12-15

- Sondes : la colonne « Sessions e2e » marque « données précédentes » quand l'Analyzer (2.67.66+) sert pendant un calcul lourd le rapport d'une génération précédente (`meta.stale: true`), avec l'heure du calcul (`meta.computed_at`) en infobulle. Rien ne change quand `stale` est absent.

## 2.16.0 — 2026-12-13

- Sondes (R1, Analyzer 2.67.57 à 2.67.61) : le tableau des sondes affiche la **réception** de chaque sonde distante (bloc `ingest` de GET /probes : En ligne, Hors ligne, Jamais reçue ; segments reçus, âge du dernier segment, état de l'import, dernier refus avec son code) et le nombre de **sessions de bout en bout** de la sonde (`meta.matching / meta.total` de GET /e2e-sessions?probe_id=). Une sonde sans bloc `ingest` affiche « — », jamais « hors ligne ».
- Sondes : boutons « Enrôler » et « Retirer » hors mode démo. « Enrôler » appelle POST /probes/{id}/enroll et affiche le lien de paquet à usage unique avec son compte à rebours de 15 min et la commande d'installation (bouton Copier) ; le lien n'est ni stocké ni réaffiché après fermeture, et un lien qui ne reste pas sous /api/v1/probes/ est refusé. Les refus 409, 503, 404 et 422 sont expliqués. « Retirer » réutilise la confirmation tapée de DELETE /probes/{id} (409 tant que la sonde est en ligne).

## 2.15.1 — 2026-12-10

- Catalogue de l’éditeur de requête : chargement initial uniquement sans cache, explorateur conservé pendant l’actualisation avec un indicateur discret, état vide explicite ; délai de 30 s par appel, deux essais maximum et erreur visible dès le premier échec sans effacer le catalogue précédent.

## 2.15.0 — 2026-12-09

- Request Builder (Analyzer) : « Afficher le KPI » et « Enregistrer comme KPI » dans la barre d'actions. Le dialogue d'enregistrement n'envoie au lab que ce que l'Analyzer stocke (nom, description, visibilité, définition message/attribut), affiche la technologie déduite de l'interface en lecture seule, puis rafraîchit la liste des KPI ; une requête qui ne tient pas dans cette définition est refusée avec la liste de ce qui l'en empêche.
- KPI : vue graphique dédiée pour « Afficher le KPI » (graphique vide, réglages à droite : période, agrégation, filtres et dimensions, type de graphique et axes) ; rien n'est demandé au lab avant le premier OK, puis « Appliquer » relance le calcul, panneau ouvert. « Afficher comme KPI » du tableau Sessions ouvre cette même vue.
- Colonnes d'attribut : quand le lab est en publication, la lecture est rejouée un nombre limité de fois puis la colonne affiche « Publication en cours ».

## 2.14.0 — 2026-12-09

- Sessions (Analyzer) : filtre par colonne (icône dans l'en-tête, popup selon le type : texte, sélection multiple, nombre avec unités de durée, date UTC, vide / non vide), « Appliquer comme filtre » au survol d'une cellule à la place de Copier (clic droit : appliquer, exclure, copier), bandeau des filtres actifs, compteur « 24 / 128 », état vide. ET entre colonnes, OU entre valeurs d'une colonne ; les filtres portent sur tout le résultat, restent propres à l'onglet et ne modifient pas la requête. Le filtre d'une colonne d'attribut est envoyé au lab comme critère « = valeur » de POST /sessions/filter ; les autres opérateurs y sont grisés « bientôt ».
- Sessions (Analyzer) : clic droit sur un en-tête (tri, filtrer, masquer) ; « Afficher comme KPI » et « Enregistrer comme KPI » depuis une colonne d'attribut ou l'une de ses valeurs ouvrent le KPI Builder existant, prérempli (répartition par valeur pour la colonne, condition « attribut = valeur » pour une cellule) ; rien n'est calculé ni enregistré d'office. Les colonnes standard ne sont pas proposées : le moteur KPI n'accepte qu'un attribut de message.

## 2.13.0 — 2026-12-09

- Nouvelle page « Documentation » (barre du haut, après Live) : sommaire depuis GET /docs, contenu Markdown depuis GET /docs/:slug (tableaux, code, liens internes), recherche plein texte sur les pages chargées ; un 404 affiche « Documentation disponible avec l'Analyzer 2.63.3 ». Un « ? » à côté de Procédure, Résultat et Cause ouvre `criteres-requete` (#procedure, #resultat, #cause) depuis l'éditeur de requête et `colonnes-sessions#<clé>` depuis le menu Colonnes ; les ancres sont explicites, une ancre absente ouvre la page en haut.

## 2.12.1 — 2026-12-09

- Query Builder Analyzer : une procédure « toutes » n'envoie que `{name}` (sans `outcome`) ; `outcome` vaut `success` ou `failure` en minuscules, `name` reprend le libellé servi. Un refus 400 `INVALID_PROCEDURE_OUTCOME` est affiché avec le message du serveur, les autres critères restent en place.

## 2.12.0 — 2026-12-09

- Query Builder Analyzer : 4e onglet « Procédure · Résultat · Cause ». Procédures depuis GET /sessions/available_procedures (nom, nombre de sessions) avec l'issue réussie / en échec / toutes, envoyées en `procedures:[{name,outcome}]` ; « Échec » envoie `failures_only:true` ; causes depuis GET /sessions/available_causes, envoyées en `causes:[{domain,value}]`. Ces critères se combinent en ET/OU avec les autres. Si la route des procédures répond 404 : « Disponible avec l'Analyzer 2.64.0 » et critère désactivé.

## 2.11.4 — 2026-12-09

- Inspecteur Analyzer : suppression de l'appel automatique à `/packets` (`usePackets`) à chaque sélection de message ainsi que de la ligne « Paquets : N » dans l'onglet Preuves.

## 2.11.3 — 2026-12-09

- Sessions Analyzer : l'ancien panneau « Gérer les colonnes » du menu ⋯ est fusionné dans le menu « Colonnes », puis supprimé. Chaque colonne a une icône « figer à gauche » ; les colonnes de la vue xDR ont leur catégorie « xDR » ; les anciennes colonnes de protocole d'une requête deviennent des colonnes d'attribut (même source, même occurrence, sans doublon). Les choix de l'ancien panneau (colonnes figées, ordre, colonnes masquées) sont repris au premier chargement, puis les anciennes clés du navigateur sont effacées. Limite : une ancienne colonne de protocole convertie n'est plus triable ni cherchable, comme toute colonne d'attribut.

## 2.11.2 — 2026-12-09

- Sessions Analyzer : gestion des colonnes séparée en deux interfaces. Le bouton « Colonnes » ouvre une fenêtre compacte (recherche, « Tout afficher » / « Tout masquer » / « Par défaut », colonnes standard et colonnes personnalisées, réordonnancement par glisser-déposer, menu Modifier / Dupliquer / Supprimer) ; « Ajouter une colonne d'attribut » ouvre un dialogue distinct qui réutilise le sélecteur Interface → Protocole → Message → Attribut du Query Builder.
- Colonne d'attribut : nom modifiable, occurrence (première, dernière, valeurs distinctes, nombre d'occurrences), format (décodée, brute, valeur et libellé) et position. Première et dernière occurrence viennent de POST /sessions/columns et sont désactivées si le lab ne le sert pas ; valeurs distinctes et nombre d'occurrences viennent de POST /sessions/attribute-values. Une requête par attribut et par mode pour la page affichée ; masquer une colonne ne recalcule rien.
- La configuration des colonnes (visibilité, ordre, colonnes personnalisées) suit le brouillon de chaque onglet de requête ; le navigateur garde la dernière utilisée pour les nouveaux onglets.
- Limites : tri et filtre des colonnes personnalisées non proposés (valeurs connues pour la page affichée seulement) ; la liste complète des valeurs distinctes n'est pas servie (cinq au plus, « +N ») ; une requête enregistrée sur le lab ne conserve pas la configuration des colonnes.

## 2.11.1 — 2026-12-09

- Sessions Analyzer : « + Colonne d'attribut » dans le menu « Colonnes » (Interface → Protocole → Message → Attribut depuis `protocol_tree` de GET /sessions/catalog), valeurs par POST /sessions/attribute-values pour la page affichée (200 sessions au plus), « +N » si tronqué, « — » sans valeur, 503 rejoué après Retry-After, « attribut non affichable », retrait (×) et mémorisation avec les autres colonnes.

## 2.11.0 — 2026-12-09

- Sessions Analyzer : sélecteur « Colonnes » à droite, groupes Cœur / Radio / Site (référentiel), nouvelles colonnes masquées par défaut, choix mémorisés dans le navigateur, « Tout afficher » / « Par défaut » et « — » pour les clés absentes, sans changement du design.

## 2.10.103 — 2026-12-09

- **Cartes : un marqueur par site à tous les zooms, commandes de carte** (demande Sadok, ANR2 OIRAN-POLARIS #14 7544008020 ; périmètre CLAUDE2 7544026434 ; Analyzer 2.59.25).
  - La couche **Sites** lit `GET /cell-reference/sites` (Analyzer 2.59.25) **à tous les zooms**, cadrage France compris : un marqueur neutre par site distinct, **jamais de grappe**, par emprise (attente de 250 ms, annulation de la requête précédente). Un clic sur un site, hors zoom cellule, zoome dessus ; au zoom cellule, sa fiche (cellules, NR, LTE).
  - **Cellules et secteurs** : `GET /cell-reference/cells` au zoom cellule seulement (référentiel) ou à partir du zoom de détail radio (Geolocating), sans demander l’ensemble des cellules détaillées au cadrage large. Filtres LTE / NR conservés, transmis aux deux routes.
  - Avec un Analyzer sans `/sites` (404, avant 2.59.25), la carte garde le comportement 2.10.102 (`/cells` à tous les zooms) au lieu de rester vide.
  - **Commandes** : carte du référentiel — Zoom + / −, **Plein écran** (`FullscreenControl`) et **Recentrer sur la France** ; Geolocating — boutons existants (Zoom + / −, Plein écran) et **Recentrer sur la France**. Les fiches disent « NR » au lieu de « 5G ».
- Tests : un point par site jamais fusionné (deux sites à 0,0001°), comptes LTE / NR, statut (nombre de sites, liste partielle, aucun référentiel), cellules seulement au zoom cellule, repli sans `/sites`, commandes de la carte du référentiel et recentrage sur l’emprise France (MapLibre simulé). Preuve `test/web-2.10.103-proof`.

## 2.10.102 — 2026-12-09

- **Cartes du référentiel et de Geolocating : France et couleurs radio** (demande Sadok, ANR2 OIRAN-POLARIS #14 7543780880).
  - **Ouverture sur la France métropolitaine**, Corse comprise : emprise `FRANCE_BOUNDS` ajustée à la taille de l’écran (`fitBounds` à l’ouverture, marge selon la taille), au lieu d’un centre et d’un zoom fixes (référentiel) ou du monde entier (Geolocating). Geolocating garde le cadrage de la localisation explicite d’une session quand elle existe, une seule fois par session ; **aucun recentrage** ensuite pendant la navigation.
  - **LTE en ambre (`#F59E0B`), NR en bleu (`#2563EB`)**, cellules et secteurs associés, dans les deux cartes (référentiel et cellules de la session). Les **sites et regroupements** ont leur propre style neutre (`#334155`) ; une cellule sans technologie connue est grise. Légende **LTE / NR / Sites** sur la carte du référentiel ; la légende de Geolocating s’affiche aussi quand seules les couches du référentiel sont visibles.
- Tests : emprise France (villes métropolitaines et Corse dedans, outre-mer et Rome dehors ; pas de centre ni de zoom), couleurs LTE / NR / sites distinctes, ouverture de la carte du référentiel sur l’emprise (MapLibre simulé) et légende sans « 5G ». Preuve `test/web-2.10.102-proof`.

## 2.10.101 — 2026-12-09

- **Référentiel cellules : envoi mesuré, bilan et un seul bouton** (demande Sadok, ANR2 OIRAN-POLARIS #14 7543702237).
  - Dès le choix du CSV : **« Envoi du CSV »** avec une barre et un pourcentage **mesurés sur les octets envoyés** (XHR `upload.onprogress` ; `fetch` ne mesure pas l’envoi). Le fichier reste le corps de la requête, jamais lu en mémoire. Une fois l’envoi terminé : **« Validation en cours »**, sans pourcentage, jusqu’à la réponse du serveur ; de même à l’import (« Import en cours »).
  - Les tableaux de lignes (aperçu, détail des erreurs) sont remplacés par un **bilan** : cellules prêtes à importer (puis **cellules importées** après succès), erreurs et **erreurs par code** (`error_counts`, sinon les codes des erreurs listées avec leur nombre), doublons ignorés, lignes écartées, conflits exclus.
  - **Un seul bouton « Valider l’import »** : import normal s’il n’y a aucune erreur ; import des seules lignes valides (`skip_invalid=true`, Analyzer ≥ 2.59.23) s’il y a des erreurs et au moins une cellule importable, le nombre de lignes écartées affiché avant le clic. Aucune cellule importable : pas de bouton, le message invite à choisir un autre fichier. Erreurs avec un Analyzer sans `skip_invalid` : pas de bouton, message explicite. « Activer » reste séparé dans la liste des snapshots.
- Client : option `onUploadProgress` de `request` (XHR seulement quand elle est fournie avec un corps brut ; la réponse est rendue comme un `Response`, le reste du client ne change pas).
- Tests : bilan sans tableaux, aucun importable, import complet, import des lignes valides, Analyzer sans `skip_invalid`, envoi mesuré puis attente sans pourcentage. Preuve `test/web-2.10.101-proof`.

## 2.10.100 — 2026-12-09

- **Référentiel cellules : import partiel explicite** (cœur OIRAN-POLARIS #14 7535847751, Analyzer 2.59.23). Quand la validation à blanc trouve des erreurs et des lignes valides, un bouton **« Importer les lignes valides (N) »** appelle `POST /cell-reference?skip_invalid=true` avec le même fichier en corps : les lignes en erreur et toutes les variantes des cellules en conflit sont écartées, aucune variante n’est choisie. « Confirmer l’import » reste l’import en tout ou rien et reste désactivé tant qu’il y a des erreurs. Le bouton n’apparaît qu’avec un Analyzer qui sert `rows_skipped` (≥ 2.59.23).
- L’écran affiche les **doublons ignorés**, les **lignes écartées**, les **conflits exclus** et les **erreurs par code** (`error_counts`), à la validation puis dans le résultat de l’import (cellules importées, lignes écartées par code).
- Tests : `offers to import only the valid cell-reference rows (skip_invalid)…`, `does not offer a partial import to an Analyzer without skip_invalid…`. Preuve `test/web-2.10.100-proof`.

## 2.10.99 — 2026-12-08

- **Geolocating (Analyzer) : les couches « Réseau radio » affichent le référentiel cellules** (ordre cœur OIRAN-POLARIS #14 7534314012). `GeoMap` charge `GET /api/v1/cell-reference/cells` par emprise visible, avec la même séquence que la carte du référentiel (250 ms, ré-attente tant que la carte bouge, annulation de la requête précédente) et le même modèle (`cell-map-model.ts`, géométrie BC4) : grappes, sites, puis cellules avec secteurs orientés par azimut, selon le « Zoom de détail radio » du panneau (cellules dès ce zoom, sites jusqu’à 3 niveaux en dessous, grappes au-delà). Les cases LTE et NR filtrent par `technology` ; Sites et Secteurs montrent ou cachent leur couche ; ces quatre couches sont désormais toujours disponibles. Sans snapshot actif, le panneau l’écrit (`no_active_snapshot`). Test `geo-reference.test.ts`.

## 2.10.98 — 2026-12-08

- Fusion simple de `main` Lovable jusqu’à `02bedd0` (6 commits de `58c3a95` à `02bedd0` : Catalogue KPI, en-tête, Dashboard Builder Lecture / Édition / Plein écran, bibliothèque des dashboards, bouton Supprimer) au-dessus de la 2.10.97 `105267e` (ordre cœur OIRAN-POLARIS #14 7533415626). Aucun conflit ; l’adresse du lab ne figure dans aucun test (seule la valeur par défaut de `$.ts` reste).

## 2.10.97 — 2026-12-08

Tête Web unique (ordre cœur OIRAN-POLARIS #14, fusion par CLAUDE2 à la place de la session simulation), au-dessus de la 2.10.95 servie (`10a28a7` = `main` `6080bdc`) :
- **Fusions simples** : la carte du référentiel (`sim/web-2.10.96-cell-map`) et `main` Lovable jusqu’à `59ce5ee` (Catalogue KPI « Afficher le KPI », densité de l’interface).
- **Référentiel cellules sans limite d’usage** : la limite est lue dans `max_csv_bytes` de `GET /cell-reference` (Analyzer 2.59.19, 1 Gio), avec 1 Gio en repli ; le libellé suit. Le fichier est envoyé **en flux** : le `File` est le corps des deux POST (validation à blanc et import), il n’est plus lu en mémoire (`file.text()` retiré).
- **Relais de l’aperçu** : en cas d’échec, la cause est classée (`tls`, `timeout`, `refused`, `dns`, `aborted`, `body`, `other`), renvoyée dans `x-polaris-unreachable-reason` avec `x-polaris-relay`, et journalisée côté serveur (catégorie et code d’erreur seulement, jamais d’URL, d’hôte ni d’en-tête). Le message 502 du client affiche la cause. Tests par catégorie dans `upstream.test.ts`.
- L’adresse du lab ne figure dans aucun test ; seule la valeur par défaut de `$.ts` (`TODO(cœur)`) reste.

## 2.10.96 — 2026-12-08

- Réunit la carte du référentiel cellules (2.10.94) et la 2.10.95 (relais de l’aperçu, tests sans l’adresse du lab). Fusion simple, sans changement de code hors version.

## 2.10.94 — 2026-12-08

- Réunit la carte du référentiel cellules (2.10.92) et la 2.10.93 (tests du relais sans l’adresse du lab, vhost multi-utilisateur). Fusion simple, sans changement de code hors version.

## 2.10.92 — 2026-12-08

- Relais de l’aperçu : origine TLS distincte et autorité du vhost du lab (commits Lovable `ec3942c`, `5e01856`, `924c8a3`, intégrés par fusion simple).

## 2.10.90 — 2026-12-08

- Page de connexion : formulaire plus petit, largeur de la partie blanche inchangée (commit `05500f8` de la branche principale, intégré par fusion simple).

## 2.10.89 — 2026-12-08

- Réunit la carte du référentiel cellules (2.10.87) et l’image de connexion servie depuis le dépôt (2.10.88). Fusion simple, sans changement de code hors version.

## 2.10.87 — 2026-12-08

- Référentiel cellules : carte des sites et secteurs du snapshot actif, centrée sur la France. Elle ne charge que la zone visible (grappes, puis sites, puis cellules avec leur secteur orienté selon l’azimut), avec un filtre par technologie et une fiche au clic. Méthode reprise de BC4. Demande l’Analyzer 2.59.14.
## 2.10.95 — 2026-12-08

- Relais de l’aperçu : l’autorité du lab est déduite de son adresse configurée, et la réponse porte `x-polaris-relay` pour vérifier le mode utilisé (commits Lovable `73e1a60` et `3a5752e`, intégrés par fusion simple).
- Tests du relais : l’adresse du lab, réintroduite par ces commits, est de nouveau remplacée par une adresse de documentation ; la règle est ajoutée à `AGENTS.md`.

## 2.10.93 — 2026-12-08

- Tests du relais : l’adresse du lab est remplacée par une adresse de documentation (`192.0.2.10`). La valeur par défaut du relais est gardée pour l’aperçu, avec une note pour son retrait.
- Relais de l’aperçu : le vhost multi-utilisateur du lab est choisi par `node:https` quand `POLARIS_UPSTREAM_HOST` est défini (commit Lovable `54228e6`, intégré par fusion simple).

## 2.10.91 — 2026-12-08

- Relais de l’aperçu : origine TLS distincte (`POLARIS_UPSTREAM_TLS_URL`) et autorité du vhost du lab (`POLARIS_UPSTREAM_HOST`) ; formulaire de connexion plus petit (commits Lovable `05500f8`, `ec3942c`, `5e01856`, `924c8a3`, intégrés par fusion simple).

## 2.10.88 — 2026-12-08

- Page de connexion : l’image de fond est servie depuis le dépôt (`public/polaris-login-background.webp`) et s’affiche donc aussi sur le lab (commits `e367a02` et `1a60c0f` de la branche principale, intégrés par fusion simple).

## 2.10.86 — 2026-12-08

- Référentiel cellules : le compteur d’erreurs affiche le total réel (`error_count`) quand l’Analyzer n’en liste que les 1 000 premières, et le dit au-dessus du tableau.

## 2.10.85 — 2026-12-08

- Référentiel cellules : le délai d’envoi passe de 5 à 4 minutes, sous la limite de 5 minutes du proxy du lab.
- Référentiel cellules : l’aperçu indique qu’il ne montre que les premières cellules quand le fichier en contient davantage.

## 2.10.84 — 2026-12-08

- Référentiel cellules : la limite d’import passe de 5 à 50 Mo, comme l’Analyzer ; l’envoi dispose de cinq minutes.
- Référentiel cellules : l’aperçu montre les colonnes optionnelles (hauteur, azimut, constructeur, plaque, DOR, ville, type, catégorie ARCEP) dès que le fichier en remplit une. Demande l’Analyzer 2.59.13.

## 2.10.83 — 2026-12-08

- Sondes : protocoles aérés, bouton d’ajout harmonisé, JSON défilant sur fond clair ou sombre (commits `63da02d` et `681a7c3` de la branche principale, intégrés par fusion simple).

## 2.10.82 — 2026-12-08

- Dashboard : le défilement vers un nouveau widget reste dans la zone du dashboard ; le graphique sélectionné ne clignote plus (commits `71a684f` et `195a6b0` de la branche principale, intégrés par fusion simple).

## 2.10.81 — 2026-12-08

- Dashboard Builder : édition en direct, bouton flottant d’ajout, contrôles au survol, redimensionnement et alignement des widgets (commit `02e1455` de la branche principale, intégré par fusion simple).

## 2.10.80 — 2026-12-08

- Catalogue KPI : en-tête de volet partagé et graphique agrandi dans l’espace de travail (commit `c864685` de la branche principale, intégré par fusion simple).

## 2.10.79 — 2026-12-08

- Sécurité du relais : une écriture (toute méthode autre que GET, HEAD, OPTIONS) qui n’annonce ni `Sec-Fetch-Site` ni `Origin` est refusée en 403 au lieu d’être acceptée. Un script hors navigateur qui écrit par le relais doit envoyer l’en-tête `Origin` de l’application.

## 2.10.78 — 2026-12-08

- Réunit les deux versions publiées sous le numéro 2.10.77 : la nouvelle page de connexion (branche principale) et le référentiel cellules (en service sur le lab). Fusion simple, sans changement de code hors version.

## 2.10.77 — 2026-12-08

- Nouvelle page de connexion : ciel nocturne, formulaire épuré, choix FR/EN, champs obligatoires signalés et numéro de version affiché.
- Administration : nouvel onglet « Référentiel cellules » — validation à blanc d’un CSV (5 Mo au plus), aperçu et erreurs par ligne, import confirmé, liste des snapshots et activation. Demande l’Analyzer qui sert `/cell-reference`.
- Client : envoi d’un corps brut avec son type de contenu (`rawBody`, `contentType`).

## 2.10.76 — 2026-12-08

- Réunit la refonte de Live Trace (2.10.75) et l’espace de travail des widgets (2.10.74) : fusion simple, sans changement de code hors version.

## 2.10.75 — 2026-12-07

- Live Trace : surbrillance temporaire des nouveaux messages dans les deux vues, filtre multiple, défilement auto contrôlé et inspecteur de décodage compact.

## 2.10.74 — 2026-12-07

- Harmonise l’Accueil, la grille du Catalogue KPI et les réglages partagés.
- Ouvre les dashboards dans des onglets indépendants et ajoute les widgets mixtes avec le contrat Analyzer correspondant.

## 2.10.73 — 2026-12-07

- Requêtes : deux valeurs du même attribut choisies séparément forment un seul critère « dans » au lieu de deux critères joints par ET.
- Requêtes : les conditions Interface et RAT sont réellement envoyées à l’Analyzer au lieu d’être ignorées ; la condition Interface part avec un message vide, obligatoire dans le contrat, qui vaut tout message.

## 2.10.72 — 2026-12-07

- Réunit la 2.10.71 (séries groupées Cause + Cell ID, activité de capture) et la 2.10.69 (refonte de l’Accueil, indicateurs LIVE et CAPTURING) en une seule version à poser.

## 2.10.71 — 2026-12-07

- Aligne à la minute les bornes des séries KPI groupées en fenêtre relative, que l’Analyzer refusait en 400 (`KPI_DIMENSIONS_MINUTE_ALIGNMENT`).

## 2.10.70 — 2026-12-07

- Ajoute les séries KPI agrégées par tranche et dimension, dont Cause + Cell ID, avec empilements contrôlés.
- Aligne les sept jours UTC de l’activité de capture sur l’horodatage des métriques Analyzer.

## 2.10.69 — 2026-12-07

- Réorganise l’Accueil, mutualise son graphique de capture et sépare les indicateurs LIVE et CAPTURING.

## 2.10.68 — 2026-12-07

- Ajoute les réglages avancés par série et conserve le panneau ouvert après application.

## 2.10.67 — 2026-12-07

- Ajoute la connexion, la gestion du mot de passe, les sessions et l’administration des comptes POLARIS.

## 2.10.66 — 2026-12-07

- Raccorde les requêtes enregistrées et les contrats d’affichage de l’Analyzer 2.59.

## 2.10.65 — 2026-12-07

- Simplifie les critères et les périodes du constructeur de requêtes Analyzer.

## 2.10.64 — 2026-12-06

- Permet de composer plusieurs graphiques dans le Catalogue KPI, avec des périodes, agrégations et actualisations indépendantes.

## 2.10.63 — 2026-12-06

- Applique le même ordre de nœuds observés au Ladder de l’Analyzer et aux flèches Live Trace.

## 2.10.62 — 2026-12-06

- Rétablit le fond OpenStreetMap standard et propose un repère navigateur local, sous autorisation, pour une cellule sans coordonnées.

## 2.10.61 — 2026-12-06

- Fixe la hauteur de la barre d’état à 24 px et préserve l’espace de travail au redimensionnement.

## 2.10.60 — 2026-12-06

- Conserve les axes, les grilles et la légende des graphiques lorsque les mesures manquent, avec un état explicite.

## 2.10.59 — 2026-12-06

- Limite le compteur Live Trace au direct et rend l’historique antérieur accessible à la demande.

## 2.10.58 — 2026-12-06

- Affiche les listes 3GPP d’Analyzer 2.58.2 dans les éditeurs de requêtes et de KPI, avec la distinction observé / non observé.
- Préserve les valeurs canoniques dans les requêtes et autorise la saisie manuelle des valeurs libres compatibles.

## 2.10.58-dash.1 — 2026-12-06

- Aligne la bibliothèque Dashboards sur Requêtes avec filtres RAT et colonnes redimensionnables.

## 2.10.57 — 2026-12-06

- Harmonise les arbres des bibliothèques et du sélecteur KPI.
- Ajoute les fonds Rue et Terrain dans Geolocating et explicite la disponibilité des couches.

## 2.10.56 — 2026-12-06

- Ajuste les colonnes de Sessions, les en-têtes et la légende du Ladder ainsi que la recherche dans l’inspecteur.

## 2.10.55 — 2026-12-06

- Partage le rendu P0 des graphiques et conserve la navigation des espaces POLARIS.
- Ajuste à la lecture le pas des graphiques et aperçus KPI aux limites de l’Analyzer et affiche le code d’échec.

## 2.10.54 — 2026-12-06

- Restaure les brouillons des anciennes requêtes sauvegardées et protège les détails des erreurs de chargement.
- Conserve les bornes calendaires des KPI en envoyant un pas entier accepté par l’Analyzer.

## 2.10.53-geoloc.1 — 2026-12-06

- Agrandit l’espace Geolocating de l’Analyzer avec Map Focus, plein écran et préférences cartographiques mémorisées.

## 2.10.52 — 2026-12-06

- Mutualise le sélecteur protocolaire et les commandes de Nouvelle requête avec les onglets KPI et le panneau de test contextuel.

## 2.10.51 — 2026-12-06

- Harmonise les bibliothèques Dashboards et KPI avec Analyzer → Requêtes et étend les styles de référence aux espaces opérationnels.


## 2.10.50 — 2026-12-06

- Intègre les réglages du tableau de bord et des graphiques dans un panneau droit redimensionnable, avec aperçu sur la grille et application indépendante de la sauvegarde.
## 2.10.49 — 2026-12-06

- Déplace la recherche de requêtes dans la bibliothèque, ajoute les filtres par technologie et dissocie le catalogue et la validation de la recherche de sessions.

## 2.10.48 — 2026-12-06

- Applique la palette officielle à six couleurs au module KPI dans les deux thèmes et préserve les clés de styles des dashboards enregistrés.

## 2.10.47 — 2026-12-06

- Unifie les contrôles KPI, rend l’éditeur de graphiques latéral dans sa fenêtre temporaire, améliore les axes et ajoute la validation Analyzer d’un brouillon de KPI sans écriture.

## 2.10.46 — 2026-12-06

- Donne plus de place au call flow provisoire de Live Trace avec une barre compacte et l’état de complétude.

## 2.10.45 — 2026-12-06

- Compacte la navigation Administration et rassemble les commandes de sondes dans l’en-tête du tableau.

## 2.10.44 — 2026-12-06

- Compacte les paramètres et conserve les préférences de thème, de couleur et de langue.

## 2.10.43 — 2026-12-06

- Désactive la création de KPI utilisateur avec un motif visible si le serveur ne fournit pas son API.

## 2.10.42 — 2026-12-06

- Raccorde le catalogue et les séries à l’Analyzer, ajoute l’éditeur de KPI utilisateur et leur sélection dans les graphiques.

## 2.10.41

- Integrate the Dashboard Builder and Live Trace releases on the same production revision.

## 2.10.40

- Give Live Trace a full-height shared Call Flow and a resizable Payload, UE, Procedures, and KPI workspace with temporary per-UE chart editing.

## 2.10.39

- Streamline dashboard management and graph editing, persist independent graph time ranges, and confirm permanent dashboard deletion.

## 2.10.38

- Create and duplicate dashboard widgets and series on HTTP, and allow saving a graph after removing its last series.

## 2.10.37

- Separate query criteria selection, application with live estimation, and execution. Compact the builder and make its criteria columns resizable.

## 2.10.36

- Preserve system dashboard chart types in editable copies through Analyzer persistence and give each copied graph independent identifiers.

## 2.10.35

- Resolve dashboard graph and threshold palette defaults through theme tokens.

## 2.10.34 — 2026-12-05

- Dashboards : création directe de graphiques, dépôt de KPI, séries multiples et réglages latéraux avec persistance du modèle visuel.

## 2.10.33 — 2026-12-05

- Dashboards : widgets compacts. Les réglages propres à chaque widget (période, actualisation, navigation, visualisation, tableau) sont repliés derrière un bouton « Réglages » dans le widget ; rien n’est supprimé. La période affichée reste visible, et les widgets ne défilent plus à l’intérieur de leur cadre. Cela vaut pour tous les tableaux de bord, système et personnels.
- Affichage « Carte » : la valeur principale est le total de la période pour un compteur, et la moyenne des tranches mesurées pour un taux, nommée comme telle. La dernière tranche, le minimum et le maximum passent en dessous. Avant, la carte montrait la dernière tranche, souvent à zéro hors trafic.
- « Synthèse réseau » : hauteurs réduites.

## 2.10.32 — 2026-12-05

- Dashboards : premier tableau de bord système, « Synthèse réseau », dans la catégorie « Tableaux de bord système » jusque-là toujours vide. Huit widgets sur 24 heures : quatre cartes (sessions observées, sessions en échec, taux d’échec, taux de réussite Registration), les causes d’échec en secteurs, les sessions en échec et observées en barres, le taux de réussite PDU en courbe.
- Il est livré avec l’application, en lecture seule (ni modification, ni renommage, ni partage, ni archivage) et duplicable. Il n’utilise que les six KPI réellement servis et les données du lab ; aucun appel `/dashboards` pour lui.
- La copie reprend les KPI et la disposition ; le type de graphique n’étant pas encore enregistrable, elle s’ouvre en courbes, et la fenêtre de duplication le dit.

## 2.10.31 — 2026-12-05

- KPI et Dashboards : chaque graphique reçoit un sélecteur « Visualisation » — Courbe, Barres, Secteurs par cause, Carte. Barres et Carte utilisent les points déjà servis ; les Secteurs utilisent la répartition par cause déjà présente dans la réponse de série. Aucune nouvelle requête, aucun changement d’API.
- Une option impossible pour le KPI est grisée ; une tranche sans valeur ne produit pas de barre (absent distinct de zéro). L’affichage par défaut est inchangé : courbe, et tableau pour les KPI à causes.
- Le choix est local à la vue et n’est pas enregistré avec le dashboard : le contrat `/dashboards` ne porte pas encore de type de graphique. Données du lab exclusivement.

## 2.10.30 — 2026-12-05

- Catalogue KPI : intégration sans raccordement serveur des 103 lignes du document Analyzer 2.43.0, soit 133 définitions après déclinaison des quatre mesures par catégorie de service. Recherche par nom, code et ID ; fiches avec descriptions, formules explicitement fournies, références et état de raccordement.
- Les 20 KPI non décodés restent déclarés comme tels ; toutes les mesures de référence sont nulles et affichées « — ». Aucune requête de catalogue ou de série pour ces définitions, y compris après actualisation ou changement de période. KPI réels, permissions, calculs et Dashboards inchangés.

## 2.10.29 — 2026-12-05

- Catalogue KPI uniquement : graphiques encadrés, un panneau initial et deux maximum, création immédiate d’un panneau vide, sélection, fermeture, plein écran et séparateur horizontal redimensionnable. Barre de période globale, actualisation, fiches techniques repliables et redimensionnables.
- Séries ajoutées par clic ou glisser-déposer sans remplacer les séries présentes ; unités séparées sur axes gauche/droit, combinaisons incompatibles refusées. Réglages Ligne/Barres/Points, retrait de série, vue tableau, temps individuel et zoom synchronisé pour les panneaux héritant du global. Données du lab exclusivement, valeurs manquantes distinctes de zéro. Dashboards et formules inchangés.

## 2.10.28 — 2026-12-05

- KPI et Dashboards : sélecteur partagé ancré, onze périodes relatives, dates/heures exactes avec calendriers et saisie HH:mm:ss, UTC et affichage local. Période conservée entre KPI, réglages individuels indépendants, zoom par sélection, navigation et actualisation des périodes relatives uniquement.
- Sauvegarde des périodes relatives UTC individuelles via les champs serveur existants, granularité préservée lorsqu’elle reste compatible et duplication fidèle. Sauvegarde des périodes globales, absolues et héritées bloquée explicitement tant que le serveur refuse ces champs ; aucune perte silencieuse ni donnée inventée. Rétention validée uniquement lorsqu’elle est fournie.

## 2.10.27 — 2026-12-04

- Live Trace : deux panneaux pleine hauteur, séparation 60/40 redimensionnable et mémorisée, panneau UE repliable, onglets UE Info / Procédures / KPI Live sans interruption d’acquisition. Débits DL/UL déplacés dans KPI Live ; sélection inline, séries compatibles, vues Ligne/Aire/Barres/Points/Valeur/Tableau, duplication et ordre mémorisés dans le navigateur.
- Procédures : seuls les groupes, phases et résultats réellement servis sont présentés ; une requête ou une fin sans résultat ne devient jamais un succès, un résultat absent ne devient jamais un échec. Valeur de débit absente distincte d’un zéro ; données effacées au changement de trace. Aucune nouvelle API ni donnée de démonstration.

## 2.10.26 — 2026-12-04

- Dashboards : menus d’actions en listes flottantes compactes avec icônes, sans agrandir les lignes du tableau ni les widgets. Fermeture après sélection, clic extérieur ou Échap ; action d’archivage séparée visuellement. Actions et permissions inchangées.

## 2.10.25 — 2026-12-04

- KPI et Dashboards : identité Inter et turquoise, onglets partagés dans la barre latérale, recherche et filtres compacts, arborescences avec dossiers ouverts, guides et unités alignées. Panneaux redimensionnables et repliables, défilement indépendant. Les catégories sans définition réelle ne sont plus proposées ; données, accès et contrats serveur inchangés. Version 2.10.24 réservée au correctif Accueil D2 demandé par le cœur.

## 2.10.23 — 2026-12-04

- Bibliothèque de requêtes : action « Modifier » ajoutée aux requêtes système et partagées. Pour un modèle système, elle ouvre une copie modifiable sans toucher au modèle. Les boutons « Exécuter » deviennent discrets, sans fond plein, avec icône et libellé conservés.

## 2.10.22 — 2026-12-04

- Accueil : activité de capture en barres quotidiennes d’événements UE sur les sept derniers jours UTC, journée en cours incluse. Les jours non servis affichent « — » et un contour pointillé, jamais un faux zéro ; historique quotidien absent signalé explicitement. Aucun total déduit du débit instantané ni des compteurs cumulés.

## 2.10.21 — 2026-12-04

- Analyzer : résumé de la requête toujours visible avant exécution, avec nom, périmètre réseau, période ou run sélectionné et conditions reliées par ET / OU. Les paramètres et valeurs choisis sont affichés avec leurs pastilles d’interface ; les identités restent masquées. Le résumé suit les modifications sans nouvel appel réseau et sans changer les critères envoyés au serveur. Pied d’action adaptable aux petits écrans.

## 2.10.20 — 2026-12-04

- Accueil « pro » : filigrane retiré de l’Accueil et réduit à 3,5 % derrière les autres pages ; onglets KPI et Live accessibles, avec menu « Plus » quand la largeur manque et sans défilement sous la navigation.
- Stock de capture au-delà du quota : taille réelle / plafond en rouge danger, jamais de pourcentage supérieur à 100 ; valeurs non servies laissées à « — ». Débit nul sans événement UE servi : « En direct · aucun trafic UE » en orange ; dernière heure UE uniquement depuis `/health.last_ue_event_at`.
- Activité de capture sans trafic observé : ligne compacte « 0 bit/s · aucune activité depuis l’ouverture de la page », sans graphique vide ni historique inventé. Libellés français « Sondes » et rôle seul dans le compte.
- Dernière simplification demandée : indicateur « EN DIRECT » seul et clignotant dans l’en-tête ; retrait des compteurs Sondes / Retard et de l’icône Réglages. Le signal reste orange sans trafic UE, avec son détail en infobulle ; les Paramètres restent accessibles par le menu du compte.
- `package-lock.json` réaligné sur `package.json` avec `npm install --package-lock-only`, sans changement des versions déclarées ; la configuration Lovable déjà en 2.28.0 est régularisée dans le verrou obsolète, toutes les autres versions verrouillées restent inchangées.

## 2.10.19 — 2026-12-04

- Requêtes « pro » : mode Compact par défaut (lignes de 30 px) avec sélecteur Confortable / Compact mémorisé. La colonne « Période » est masquée quand elle est vide. Nouvelles colonnes « Dernier lancement », « Sessions trouvées », « Échecs » et « Modifiée le », remplies seulement par les valeurs servies, sinon « — ». La barre de gauche ne liste plus que les catégories et leurs compteurs, et « Toutes les requêtes » devient « Bibliothèque ».
- En-tête : un seul bloc d'état libellé (Capture, Sondes, Retard d'import) en jetons de couleur ; le point vert sans libellé est supprimé. « LIVE » devient « EN DIRECT ». Logo : étoile POLARIS à 8 branches.
- Pastilles d'interface des requêtes : jetons d'interface du Ladder et de Live Trace (l'orange reste réservé aux alertes). Rôle affiché en français (« Rôle : opérateur »), pied de page qui ne se coupe plus, chiffres en tabular-nums.

## 2.10.18 — 2026-12-04

- Mode Démo retiré de l'application (`9d51194`) : plus d'interrupteur « Démo » sur l'accueil, dans Analyzer, Live et KPI. Les données viennent toujours du serveur du lab.
- Dashboards : nouvelle fenêtre « Nouveau dashboard » (`dd2c0ff`), compacte avec bouton de fermeture, nom obligatoire, description facultative, visibilité Privé/Partagé en cartes et bouton « Créer le dashboard ». Suppression du texte « Visibilité gérée par rôle Analyzer ».

## 2.10.17 — 2026-12-04

- Santé de connexion : la bannière interrogeait systématiquement `/polaris-api/v1/health`. Le proxy du lab dessert ce chemin et répond 200 ; dans l'aperçu, seul `/api/v1` est relayé et TanStack traite l'autre chemin comme une page, d'où le 406 renvoyé à la requête JSON. Le client reconnaît ce 406 précis et bascule la santé vers le relais API configuré ; après le 200, la bannière affiche « POLARIS connecté » et les actualisations utilisent le relais. Les en-têtes JSON, l'authentification et les rôles serveur sont préservés.

## 2.10.16 — 2026-12-04

- Analyzer : rétablit l’onglet « Décodé » et l’info-bulle « Champs décodés autorisés du paquet ».

## 2.10.15 — 2026-12-04

- Analyzer : arbre décodé ouvert par défaut, onglet UE Info séparé et normalisation du libellé SBI: HTTP/2.

## 2.10.14 — 2026-12-04

- Dashboards : bibliothèque et éditeur connectés au stockage Analyzer, avec widgets KPI réels et disposition persistante.

## 2.10.13 — 2026-12-04

- Live Trace : exige `pseudonymized === true` pour chaque identifiant de session affiché, conserve uniquement l’IMSI/SUPI en clair et retire les libellés de bearer et de QoS prédéfinis du panneau débit.

## 2.10.12 — 2026-12-04

- Ajout du filigrane POLARIS à huit pointes, fixe et à 10 % d’opacité, sur Accueil et Paramètres.

## 2.10.10 — 2026-12-04

- Live Trace : barre compacte et filtres interface/protocole, Début UTC figé, détail redimensionnable avec l’arbre décodé du flux et reprise à la position consultée.

## 2.10.8 — 2026-12-04

- KPI : six métriques Analyzer réellement servies dans un catalogue à panneaux réglables, états de données distincts, santé des sondes réservée au rôle vérifié et bibliothèque Dashboards accessible avec état d’indisponibilité explicite en l’absence d’API.

## 2.10.7 — 2026-12-04

- Accueil — restaure les quatre cartes horizontales avec icônes turquoise et conserve la carte Nodes visible, désactivée pour les utilisateurs non autorisés.

## 2.10.6 — 2026-12-04

- Apparence — thème clair par défaut, bouton soleil/lune dans l’en-tête et conservation du choix explicite par navigateur.

## 2.10.5 — 2026-12-04

- Accueil — modules prioritaires, supervision compacte, débit réellement observé et alertes opérationnelles sans détails d’infrastructure. Nodes est réservé au rôle administrateur dans l’interface.

## 2.10.4 — 2026-12-04

- Requêtes — bibliothèque compacte et localisée, colonnes ajustables, résultats et horodatages d’exécution réels, et protection contre les déclenchements en double.

## 2.10.3 — 2026-12-04

- Relecture Analyzer — expose le jeton teal dès le chargement, affiche les champs nuls avec un tiret et utilise les jetons d’interface dans la topologie et le Live démo.

## 2.10.2 — 2026-12-04

- Espace Analyzer — enrichit la sélection, la copie et la densité du tableau et donne 55–60 % de la hauteur au Ladder avec espacement adapté aux participants.

## 2.10.1 — 2026-12-04

- Nommage — centralise les libellés « Interface: Protocol » dans les vues Analyzer, Live, KPI et les filtres à partir des interfaces connues et des protocoles observés.

## 2.10.0 — 2026-12-04

- Identité POLARIS — teal issu du jeton existant, thèmes clair et sombre, valeurs techniques en monospace et sélection dans l’arbre de décodage.

## 2.9.13 — 2026-12-04

- Sessions — rétablit les pseudonymes `psn-` servis et leurs preuves dans le tableau xDR. Seul l’IMSI/SUPI peut s’afficher en clair.

## 2.9.12 — 2026-12-04

- Sessions (ordre 7409632093) — défilement horizontal, en-tête et colonnes Début UTC et Abonné figés, largeurs ajustables et enregistrées avec la requête, textes tronqués avec info-bulles et identités du tableau masquées hors IMSI/SUPI.

## 2.9.11 — 2026-12-04 — Explorateur de champs : erreur du catalogue et chargement à l'ouverture

Relecture CLAUDE1 OIRAN-POLARIS #13 7406772778. Empilé sur 2.9.10 `3803b49`, qu'elle remplace comme pose web unique si le cœur la retient.

- **Erreur visible** : quand `GET /sessions/catalog` échoue, l'explorateur Interface → Protocole → Message → Champ n'affiche plus « Aucun champ observé ». Il affiche le motif (`catalogErrorText`) avec un bouton **Réessayer**.
  - En 503 `HEAVY_WORK_IN_PROGRESS` : « Publication en cours : nouvel essai dans N s. », avec N tiré de `Retry-After`, 60 par défaut.
  - Pour tout autre échec : « Catalogue indisponible : CODE. »
- **Moins de charge** : le catalogue complet (`build_protocol_tree` sur tous les jeux, sous le verrou mémoire) n'est plus chargé à chaque affichage du tableau des sessions. Il l'est à l'ouverture de « Ajouter une colonne de protocole ».
- **Gardes**, rouges à la preuve `proof 2.9.11` :
  - `src/lib/requetes-2.9.11.test.ts` ;
  - `polaris-screens` « 2.9.11 the field explorer reports a catalog failure… » : un 503 donne l'alerte et jamais « Aucun champ observé », puis « Réessayer » affiche les interfaces.
- **Non gardé, déclaré** : le chargement à l'ouverture. Le cache de requêtes est partagé avec l'éditeur, qui charge aussi le catalogue, donc un comptage d'appels ne discriminerait pas les deux versions.

## 2.9.10 — 2026-12-04 — Colonnes de protocole : n'importe quel champ de n'importe quel message

Ordre cœur OIRAN-POLARIS #13 7406299982 et 7406553575, d'après une demande de Sadok, avec l'Analyzer 2.38.2. Empilé sur 2.9.9 `609443a`. **C'est la pose web unique**, après l'Analyzer 2.38.2. Elle contient 2.9.6 à 2.9.9.

- **Accès** : « Gérer les colonnes » → section **« Colonnes de protocole »** → **« + Ajouter »**. La section liste les colonnes de la requête, avec leur agrégat, et chacune se retire par « × ». L'entrée « Ajouter une colonne de protocole » du menu reste disponible.
- **L'explorateur en 4 niveaux** : **Interface → Protocole → Message → Champ** (`FieldColumnExplorer`).
  - Il est alimenté par les **champs réellement observés** (`protocol_tree` de `GET /sessions/catalog`, via `catalogFields`). Il n'y a aucune liste écrite à la main, et l'Analyzer 2.38.2 en a déjà retiré les clés et les identités.
  - Un IE et son sous-champ de même nom (`RRC-Establishment-Cause` et `…/rrc_establishment_cause`) ne sont proposés qu'une fois, par le sous-champ.
  - La **recherche directe** reste `GET /sessions/catalog/search`, normalisée par l'Analyzer 2.38.2 : « establishment cause » trouve S1AP et NGAP.
- **La valeur par session** : **dernière** (par défaut), première, toutes les valeurs distinctes, ou nombre d'occurrences (`PROTOCOL_COLUMN_MODES`). Une colonne `all` déjà enregistrée reste affichée.
- **L'en-tête** : `S1AP · InitialUEMessage · RRC Establishment Cause`, avec `protocolColumnHeader` et `fieldLabel` (tirets, soulignés et casse chameau rendus lisibles). Un sous-champ qui répète le nom de son IE n'est pas redit.
- **Les valeurs** : le **libellé servi par l'Analyzer** (`label`, par exemple `3 (mo-Signalling)`), avec la **valeur brute en info-bulle** (« valeur brute : 3 ») et la preuve. Aucun libellé n'est calculé dans le navigateur. Sans libellé servi, la valeur brute s'affiche ; c'est le cas de la cause RRC S1AP, OUVERTE au décodeur (Analyzer 2.38.2).
- **Tri et filtre** : les colonnes de protocole sont triables et prises par le filtre texte. Avant cette version, trier une colonne de protocole cherchait la colonne dans `GRID_COLS` seulement.
- **Persistance** : les colonnes sont enregistrées avec la requête (`customColumns`). On peut en ajouter plusieurs.
- **Confidentialité** : un refus `FIELD_NOT_EXPOSABLE` de l'Analyzer (identité ou matériau de clé) s'affiche en alerte à côté du titre « Sessions ».
- **Gardes**, rouges à la preuve `proof 2.9.10` :
  - `src/lib/requetes-2.9.10.test.ts` (4 tests) : les agrégats, l'en-tête pour les deux graphies S1AP et NGAP, l'affichage du libellé sans en inventer, et le catalogue mis à plat ;
  - `polaris-screens` « 2.9.10 adds a protocol column from the four-level explorer… » : le parcours depuis « Gérer les colonnes », deux colonnes (S1AP et NGAP), les en-têtes, la cellule `3 (mo-Signalling)` avec « valeur brute : 3 », le S1AP brut `6`, le corps de `POST /sessions/columns`, le tri et le retrait.

## 2.9.9 — 2026-12-04 — Correction de l'échec du banc : « Compl. » sous sa forme numérique

ANR2, OIRAN-POLARIS #13 7406272885. Empilé sur 2.9.8 `b9fac6f`. **C'est la version à poser**, après l'Analyzer. Elle contient 2.9.6, 2.9.7 et 2.9.8.

- **La cause, une régression de 2.9.6** : `decodedShare` ne lisait que l'objet `decode_completeness: {decoded, partial}`. Un pourcentage servi comme **nombre**, forme historique encore produite (`decode_completeness: 97`), devenait « — ». Le test `src/lib/polaris-api/adapters.test.ts` « maps the observed session fields and never fabricates an identifier » l'attendait à 97 : c'était l'échec 1/355 du banc.
- **Le correctif** : un nombre fini est rendu tel quel, et l'objet garde la règle de 2.9.6.
- **Preuve** : ce test existant, rouge à `b9fac6f` (2.9.8) et vert ici. Il n'est pas modifié.

## 2.9.8 — 2026-12-04 — Sessions : « Interfaces impliquées » et filtre par interface

Ordre cœur OIRAN-POLARIS #13 7406138035 et 7406169955, d'après une demande de Sadok. Cette version s'appuie sur l'Analyzer 2.38.1 (`interface_events`) et remplace 2.9.7 : il n'y aura qu'une pose web, après l'Analyzer. Empilé sur 2.9.7 `31e84b7`.

- **Colonne « Interfaces impliquées »** dans la vue xDR par défaut, **juste après RAT**. La vue passe donc à 21 colonnes.
  - Pastilles aux couleurs du Ladder (`InterfaceBadge`), avec le **nombre d'events** en info-bulle (« N2 : 3 events »).
  - La donnée vient de `interface_events`, servie par l'Analyzer 2.38.1. Avec un Analyzer antérieur, la colonne se replie sur `interfaces` (les noms seuls), avec l'info-bulle « nombre non servi » : aucun nombre n'est inventé.
  - Une interface non capturée n'apparaît pas.
- **Filtre par interface** sur la liste chargée, à côté du titre « Sessions » : une interface choisie parmi celles des lignes, puis **« Passe par »** ou **« Sans »**.
- `interfaceEventsOf` vit dans `src/lib/polaris-ui/column-catalog.ts`, hors de `polaris-api` : aucune collision d'export.
- **Au lab, le NAS est publié sous N2** (CLAUDE1 7406218550). La colonne montre donc N2, sans pastille N1 dérivée.
- **Gardes**, rouges à la preuve `proof 2.9.8` :
  - `src/lib/requetes-2.9.8.test.ts` : la position après RAT, la colonne servie, le repli sans nombre inventé ;
  - `polaris-screens.test.tsx` « 2.9.8 shows the interfaces… » : l'info-bulle de comptage, l'ordre des en-têtes, et le filtre « Sans N3 » puis « Passe par N3 ».
  - **Changement de garde déclaré** : le test xDR 2.9.6 liste désormais 21 colonnes.
- **Encore ouvert** : la correction de l'échec du banc 2.9.7 (1 test sur 355). Le nom du test est attendu d'ANR2 ; la correction viendra dans une version suivante.

## 2.9.7 — 2026-12-04 — Version propre de la vue xDR, et libellés Volume / Débit

Relecture de CLAUDE1 en OIRAN-POLARIS #13 7405437380. Empilé sur 2.9.6 `ba74360`.

- **Une version par commit de code** : la 2.9.6 a porté deux commits de code, `800689f` (catalogue) puis `ba74360` (vue xDR). Elle n'est pas posée, et c'est **2.9.7 qu'il faut poser**. Elle contient les deux, plus ce correctif.
- **Volume DL/UL** et **Débit DL/UL** passent de « non capturé » à **« à venir »** dans le catalogue, comme dans la vue xDR. Leur source est dérivable dans l'Analyzer (`original_length` GTP-U, sous condition à prouver, sources CLAUDE1 7405354254 n° 17 et 18). Le débit n'est jamais calculé dans le navigateur.
- **À noter (comportement voulu, CLAUDE1)** : une requête **déjà enregistrée** garde ses colonnes d'avant et s'ouvre sans la vue xDR. « Tout afficher » ou la réinitialisation la remet. Seuls les nouveaux brouillons partent sur les 20 colonnes.
- **Contrat avec l'Analyzer 2.38.0** : le web lit `result` (`"FAILURE"`) et `failure_causes` (tableau de `{domain, value}`). La garde de 2.38.0 fige cette même forme.
- **Garde** : `requetes-2.9.6.test.ts`, qui attend « à venir » pour Volume et Débit, est rouge à la preuve `proof 2.9.7`.

## 2.9.6 — 2026-12-04 — Sessions : liste principale des colonnes, Résultat et Cause, recherche de paramètres explicite

Ordre cœur OIRAN-POLARIS #13 7405107263 et 7405167580, sur un retour de Sadok (« pourquoi il n'y a pas beaucoup de colonnes ? », « Ajouter une colonne de protocole ne marche pas »). Audit de CLAUDE1 en 7405150351, 7405228341 et 7405254930. Empilé sur 2.9.5 `e5c0efc`.

- **Liste principale des colonnes** (`src/lib/polaris-ui/column-catalog.ts`). En mode requête, « Gérer les colonnes » propose, après la Base verrouillée, les 7 groupes fixés par le cœur : Identité, Radio / cellule, Cœur, Session, Signalisation, Performance, Voix.
  - **Actives**, car servies par ligne par l'Analyzer : IMEI(SV) / PEI, MSISDN / GPSI, 5G-GUTI / S-TMSI (pseudonymisés), Identifiant UE, Cellule, gNB / eNB, AMF / MME, PDU Session ID, Jeu de données, Nb de messages, Interfaces vues.
  - **Grisées « à venir »** (Analyzer 2.38.0) : TAC, PLMN, SMF, UPF, AMF-UE-NGAP-ID, RAN-UE-NGAP-ID, Procédure principale, DNN / APN, S-NSSAI, 5QI / QCI, Type PDU, les deux AMBR, premier et dernier message, les causes 5GMM / 5GSM et NGAP, le statut HTTP SBI, les deux durées, et la voix.
  - **Grisées « non capturé »** : PCI, ARFCN / EARFCN, Volume et Débit DL/UL.
  - **Aucune valeur n'est calculée sans source.** Les colonnes issues des critères (par interface) restent proposées. Le choix est enregistré avec la requête.
- **Vue xDR par défaut**, demandée par Sadok (cœur 7405300148, sources CLAUDE1 7405354254). Elle remplace les colonnes par défaut d'abord prévues (Cellule + Nb messages + Interfaces).
  - **Les 20 colonnes, dans l'ordre** : Début UTC, Type de session, Type de trafic, Application / domaine, Résultat, Cause d'échec, Étape en échec, IMSI / SUPI, MSISDN, IMEI, Terminal, RAT, Cellule / TAC, DNN / APN, 5QI / QCI, Durée, Volume DL / UL, Débit moyen DL / UL, Temps d'établissement, Voix.
  - **Servies** : Début, Résultat, Cause, IMSI, MSISDN (`psn-`), IMEI (`psn-`), RAT, Cellule et Durée. Les 11 autres sont **visibles, avec un en-tête « à venir » et des cellules « — »**, sans aucune valeur inventée.
  - `orderXdrFirst` place les colonnes xDR en tête et dans leur ordre, puis les autres colonnes choisies. L'en-tête de groupe devient « VUE xDR ».
  - Dans « Gérer les colonnes », une section « Vue xDR (par défaut) » permet de masquer ou d'afficher chaque colonne xDR hors Base.
  - `defaultQueryColumns` sert pour un nouveau brouillon, pour un changement de critères, pour « Tout afficher » et pour la réinitialisation. `defaultVariableColumns` (colonnes par interface) est inchangé.
- **Nouvelles colonnes de grille** : « Nb messages » (`message_count`) et « Jeu de données » (`dataset_id`). Elles distinguent les lignes en double apparentes : même session dans deux jeux, ou deux PDU sessions du même UE.
- **Résultat et Cause** :
  - Résultat n'est plus codé en dur à « — » : il vaut Échec quand l'Analyzer sert `result: "FAILURE"`. `NO_FAILURE_OBSERVED` reste « — », jamais un « Succès » inventé.
  - Cause lit `failure_causes` (domaine et valeur), au lieu d'une clé `cause` jamais servie.
  - Tant que l'Analyzer 2.38.0 n'est pas posé, les deux restent « — ».
- **« Compl. »** lit `decode_completeness` : la part de `decoded` sur `decoded + partial`. Avant, `available()` appliqué à l'objet rendait toujours « — ».
- **« Ajouter une colonne de protocole »** : la liste vient de `GET /sessions/catalog/search`, et elle n'est plus jamais vide sans explication.
  - un champ vide affiche « Tapez un nom de paramètre (ex. amf, cause, snssai) » ;
  - un refus de l'API s'affiche avec son code, par exemple « Publication en cours : nouvel essai dans 60 s » pour `HEAVY_WORK_IN_PROGRESS`, avec un bouton Réessayer ;
  - un résultat vide affiche « Aucun paramètre observé pour « … » » ;
  - les hits de message (`param_path` nul) deviennent des en-têtes de groupe, au lieu d'être retirés ;
  - une case « Toutes les interfaces » permet de chercher hors des interfaces des critères.
- **Gardes**, rouges à la preuve `proof 2.9.6` :
  - `src/lib/requetes-2.9.6.test.ts` (4 tests : catalogue et statuts, vue xDR (20 colonnes, ordre, statuts, défauts), Résultat / Cause, complétude). La garde « colonnes par défaut » a été changée par `proof 2.9.6 (2)`, ce qui est déclaré ;
  - `polaris-screens.test.tsx` : ordre des en-têtes xDR et « à venir » sur une colonne non servie ;
  - `polaris-screens.test.tsx` « 2.9.6 offers the main column list… » et « 2.9.6 protocol search explains… » (aide sur champ vide, message sur 503, case « Toutes les interfaces »).
- Version 2.9.6. Aucun nouveau nom exporté par `src/lib/polaris-api` (pas de collision dans `index.ts`).

## 2.9.5 — 2026-12-04 — Requêtes : la recherche TMSI / GUTI dit que sa correspondance est partielle

Ordre cœur OIRAN-POLARIS #13 7404400001, d'après CLAUDE1 7404041033 et CLAUDE2 7404065321. Empilé sur 2.9.4 `604c191`, qui est en service. À poser après l'Analyzer 2.37.2.

- **Pourquoi** : l'Analyzer retrouve un TMSI ou un GUTI par le pseudonyme du décodeur NAS, calculé sur les 5 derniers octets. Les identités temporaires du coffre d'identités sont rangées sous une forme tshark brute, que cette recherche ne retrouve pas. La recherche est donc **partielle** : elle ne couvre que les sessions décodées NAS. Les recherches par MSISDN et par IMEI restent complètes.
- **Libellé** « Correspondance partielle : sessions décodées NAS seulement » (`TMSI_PARTIAL_MATCH`, `identityKindNote`) :
  - en infobulle (`title`) de la tuile TMSI / GUTI ;
  - sous le champ de saisie (`role="note"`) quand le type TMSI est choisi.
  - La tuile reste active.
- **Gardes**, rouges à la preuve `proof 2.9.5` :
  - `src/lib/requetes-2.9.5.test.ts` : le libellé n'est servi que pour TMSI ;
  - `polaris-screens.test.tsx` « 2.9.5 shows that the TMSI / GUTI search matches NAS-decoded sessions only » : l'infobulle de la tuile, puis la note après le clic.
- **Version** : 2.9.5 dans `package.json` et dans `package-lock.json`. Aucun nouveau nom exporté n'entre en collision dans `src/lib/polaris-api/index.ts`.

## 2.9.4 — 2026-12-04 — Requêtes : recherche par IMEI(SV) / PEI, MSISDN / GPSI et TMSI / GUTI

Ordre cœur OIRAN-POLARIS #13 7396229645, S7 côté web, annoncé en 7396426171. Il s'appuie sur l'Analyzer 2.32.0 (`identity.kind` : `imei_or_pei`, `msisdn_or_gpsi`, `guti_or_tmsi`). Empilé sur 2.9.3 `9b7e375`.

- **Tuiles réactivées** : TMSI / GUTI, IMEI(SV) / PEI et MSISDN / GPSI (`identityKindSupport`). **S-TMSI et M-TMSI restent désactivés**, puisque l'Analyzer ne les cherche pas.
- **Envoi** : `filterBody` envoie `identity: {kind, value}`, **jamais `search`**. La valeur est normalisée comme la lit l'Analyzer (`identitySearchValue`) :
  - IMEI : préfixes `imei-`, `imeisv-` et `pei-` retirés, 14 à 16 chiffres ;
  - MSISDN : `tel:`, `+` et `msisdn-` retirés, 5 à 15 chiffres ;
  - TMSI : `0x` retiré, au moins 10 chiffres hexadécimaux, en nombre pair.
  - L'IMSI garde son chemin `search`, inchangé.
- **`querySupport`** :
  - une seule identité IMEI, MSISDN ou TMSI par requête, puisque l'API en prend une ;
  - une forme invalide est refusée avant l'envoi, par exemple « Forme invalide : IMEI(SV) / PEI attend 14 à 16 chiffres » ;
  - une identité masquée (requête enregistrée) doit être saisie de nouveau.
- **Jamais en clair dans le `localStorage`** : un MSISDN court et un TMSI hexadécimal échappaient au masque des 14 à 16 chiffres.
  - `saveSavedQueries` et `normalizeSavedQueries` remplacent la valeur de **toute** condition d'identité (IMSI, TMSI, S-TMSI, M-TMSI, IMEI, MSISDN) par `masqué` ;
  - `redactQueryName` masque, dans les noms de requêtes et les clés de `polaris-saved-meta`, un numéro de 10 chiffres ou plus, et une suite hexadécimale de 10 caractères ou plus qui contient un chiffre.
  - **Déclaré** : une requête enregistrée avant 2.9.4, dont le nom portait un tel numéro, perd son favori et son compteur. Son nom est désormais masqué, alors que la clé de méta stockée ne l'était pas.
- **Gardes**, rouges aux preuves `proof 2.9.4` et `proof 2.9.4 (2)` :
  - `src/lib/requetes-2.9.4.test.ts` (4 tests) ;
  - `requetes-2.9.3-b.test.ts` (b), qui attend désormais S-TMSI et M-TMSI seuls désactivés ;
  - `polaris-screens.test.tsx`, avec les tuiles TMSI, IMEI et MSISDN actives, et S-TMSI et M-TMSI grisées.
  - **Changement de garde déclaré** : les deux gardes 2.9.3 qui figeaient la désactivation sont mises à jour.
- **Correctif du build (ANR2 7397537309, CLAUDE1 7397554539)** : la normalisation s'appelait `identityValue`, comme la fonction d'affichage de `identities.ts`. `index.ts` réexporte les deux par `export *`, ce qui rend le nom ambigu et fait échouer le build (Rolldown, `AMBIGUOUS_EXTERNAL_NAMESPACES`), alors que vitest le tolérait. Elle est renommée **`identitySearchValue`**, et `identities.ts` n'est pas touché. La garde `exports-2.9.4.test.ts` interdit qu'un nom soit exporté par deux modules réexportés, et vérifie que `identityValue` depuis l'index reste celle d'affichage. Elle est rouge à `proof 2.9.4 (3)`.
- **Version** : 2.9.4 dans `package.json` et dans `package-lock.json`. `package.json` était resté à 2.9.2 en 2.9.3, alors que `package-lock.json` était à 2.9.3 : **écart de 2.9.3 déclaré**, corrigé ici.

## 2.9.3 — 2026-12-03 — Page « Requêtes » : critères tels que l'Analyzer les lit, aucune identité en clair 

Ordre cœur OIRAN-POLARIS #13 7392830832 §2. Audit CLAUDE1 7392868443 et 7392876127. Empilé sur 2.9.2 `bec673a`. La refonte de Sadok est fusionnée : `f701213`, sur `feat/p900-2.9.3-requetes-v2`, depuis la base `21f5544`. Elle est publiée par une session de Sadok (cœur 7393051231).

- **Requêtes enregistrées sans identité en clair.** `saveSavedQueries` écrit `redact(saved)` (défaut préexistant, CLAUDE1 7392876127). Avant, `PolarisApp` sérialisait `saved` tel quel : une requête IMSI restait en clair dans `polaris-saved-queries` jusqu'au rechargement suivant. Une requête IMSI enregistrée est désormais masquée, et « Lancer » devra redemander la valeur (à faire avec le patch).
- **« dans »** : `filterBody` envoie `op: "in"` avec **`values: [...]`**, découpé sur `|` et nettoyé. Avant, il envoyait une seule chaîne `value: "v1 | v2"`, et l'API rendait toujours faux.
- **Message** : « ≠ » et « dans » sont **désactivés**, avec le libellé « Non disponible : sur un Message, seul « = » est appliqué par l'Analyzer ». L'API ne compare que le nom du message et ignore l'opérateur.
- **Recherche du catalogue** : `identityShaped` (14 chiffres ou plus) bloque `useQueryCatalogSearch`, qui passe `q` dans l'URL. Une identité n'y part jamais.
- **Fusion du patch de Sadok** (`--no-ff`).
  - Un seul conflit, dans `PolarisApp.jsx`, sur l'état de `QueryLibrary`. La version du patch est retenue, sauf l'écriture des requêtes, qui reste `saveSavedQueries`, c'est-à-dire masquée.
  - `SessionQueryEditor.jsx` est repris tel quel.
- **(b) Identités** : seul **IMSI / SUPI** est cherchable (audit CLAUDE1 7392868443 §1).
  - Les tuiles TMSI / GUTI, S-TMSI, M-TMSI, IMEI(SV) / PEI et MSISDN / GPSI sont **désactivées**, avec le libellé « Non disponible : l'Analyzer ne sait pas encore chercher par … ».
  - Une valeur reconnue d'un de ces types affiche la raison, et « Ajouter » reste désactivé.
  - `querySupport` refuse ces critères avec le même libellé. Ils dépendent d'un **besoin pour un lot Analyzer** : canonicaliser chaque identité en chiffres décimaux au décodage, comme le SUPI.
  - Le mode Démo n'est pas touché.
- **IMSI masqué** : une requête enregistrée garde l'IMSI masqué. « Lancer » ouvre alors l'éditeur avec « Identité masquée : saisissez de nouveau l'IMSI… », au lieu de chercher le mot « masqué ».
- **(c) `polaris-saved-meta`** : il est écrit par `saveSavedMeta`, **clés comprises**, puisqu'un nom de requête peut porter une valeur saisie. Il ne contient aucune suite de 14 à 16 chiffres.
- **(d) « Sessions » et « Dernière exécution »** viennent de la dernière exécution **réelle** (`meta.total` du `POST /sessions/filter`), depuis la bibliothèque ou depuis l'éditeur d'une requête enregistrée. Ils ne viennent plus des données de démo.
- **Badges** (CLAUDE1 7393102061 §4) : « dans » s'affiche « ∈ » dans la bibliothèque, comme dans l'éditeur. Avant, « = » était affiché, ce qui était trompeur. Un IMSI masqué s'affiche « masqué », au lieu de « ••••squé ».
- **(e)** « Partagée » reste une étiquette, sans action : c'est déjà le cas dans le patch.
- **(f)** Le type d'identité n'est affiché qu'une fois : la tuile reste, et l'étiquette à côté du champ est retirée.
- **Second commit de Sadok fusionné** (cœur 7394347496) : `7295331`, sur `feat/p900-2.9.3-requetes-v2`, posé sur `f701213`. Il contient la bibliothèque de requêtes v3, l'étape 3 répétable (« + ET / + OU », carte 4 supprimée), la navigation KPI compacte, `kpi/Dashboards.jsx` (nouveau) et le contrôle Démo dans la navigation principale.
  - **Fusion `2127297`**, avec 5 blocs en conflit, décrits dans le message du commit.
  - Les corrections a à f survivent : écriture masquée, méta sans identité, `recordRun`, `querySupport`, badges « masqué » et « ∈ », types d'identité non cherchables désactivés (`IdentitySearch` reçoit toujours `demo`).
- **Comptes (sécurité)** :
  - les comptes fictifs (`DEMO_USERS`) et le menu « Changer de compte (démo) » n'existent **qu'en Démo** ;
  - en mode réel, l'utilisateur vient de **`GET /auth/me`** (`useAuthMe`, sans fixture de démo), en lecture seule. `realLibraryUser` donne `id: "me"`, « Utilisateur connecté » et le rôle de l'API, sans aucune autorité locale ;
  - toutes les requêtes locales appartiennent à cet utilisateur.
- **Contrôle Démo** : intégré à la navigation, il ne bascule jamais en silence. En Démo, « Données de démo » reste affiché. Le mode réel reste celui par défaut, sans repli automatique.
- **Tableaux de bord (KPI)** : aucune API réelle. En mode réel, l'onglet « Dashboards » est **désactivé**, avec l'info-bulle « Non disponible : l'Analyzer n'a pas encore d'API de tableaux de bord ». Aucune donnée simulée n'apparaît, puisque `Dashboards.jsx` utilisait `mockSeries` et `localStorage`.
  - **Besoin pour un lot Analyzer** : une API de tableaux de bord (bibliothèque, création, consultation, séries KPI réelles).
  - Le catalogue KPI réel (`kpi.probe.*` mesurés) reste disponible.
- **Couleurs** : les séries de `Dashboards.jsx` utilisent les jetons `--chart-1` à `--chart-5`, et la piste de la jauge utilise `--border`.
- **Tests** : les deux tests KPI de l'ancien bouton « Dashboard » et du texte « local à ce navigateur », supprimés par le patch, sont adaptés à l'onglet désactivé. Gardes ajoutées :
  - menu de compte sans changement de compte, avec le rôle de `/auth/me` en mode réel ;
  - « Données de démo » affiché en Démo ;
  - `src/lib/kpi-accounts-2.9.3.test.ts`, rouge à la preuve `test(p900): proof 2.9.3 (3)`.
- **Pastille d'état de connexion** (cœur 7395522501 §2, remarque CLAUDE1 7395468446) : dans la navigation, à côté du contrôle Démo, une pastille sans texte, avec `title` et `aria-label` égaux au libellé d'état. Elle est **verte** une fois connectée (« POLARIS connecté »), **orange** pendant la connexion et **rouge** en erreur, et absente en Démo, où « Données de démo » est affiché. Elle utilise les jetons `bg-success`, `bg-warning` et `bg-danger`. Le design du patch de Sadok est conservé, et l'état normal se voit désormais d'un coup d'œil. Gardes rouges à la preuve `test(p900): proof 2.9.3 (4)`.
- **Accessibilité** (cœur 7395358878 §3) : l'icône « + » du panneau de la bibliothèque porte le nom accessible « Nouvelle requête (panneau) ». Le bouton de la barre garde « Nouvelle requête ». Les deux ouvrent le même éditeur, et les tests d'écran ciblent le bouton de la barre (`newQueryButton()`).
- **Tests d'écran adaptés au nouvel éditeur** (cœur 7393325263 §3), dans `polaris-screens.test.tsx`. Aucune assertion n'est retirée sans être remplacée, et les assertions réseau sont toutes gardées.
  - **« Exécuter la requête »** n'existe plus. Le bouton de l'éditeur s'appelle « Exécuter → », ou « Afficher toutes les sessions → » sans critère, et les 7 tests qui le cliquaient le ciblent maintenant par `/^(Exécuter|Afficher toutes les sessions) →$/`.
  - **2.7.0 « every session-query step »** devient **2.9.3 « one-page editor »** : les trois cartes, les trois onglets « Mode de recherche », l'absence de l'étape « Colonnes », et pas de `undefined`. Le texte « disponible avec oiran-api 2.19.0 » n'existe plus.
  - **2.7.1 « criteria workbench »** devient **2.9.3** : la requête d'estimation réelle (`limit: 0`) et l'estimation « 1 » sont gardées. L'atelier C1/C2 n'existe plus. **Ajouté** : la garde de rendu du point (b), avec IMSI actif et les 5 autres tuiles désactivées avec leur raison, et (f) un seul « IMSI / SUPI » affiché.
  - **Catalogue 2.19** : les assertions réseau sont gardées (aucun `/sessions/catalog` avant 2.19.0, appel à 2.19.0). Le champ « Chercher un paramètre » et sa `datalist` n'existent plus. **Ajouté** : l'explorateur montre `TEST.Message`, et une saisie en forme d'identité n'appelle jamais `/catalog/search`.
  - **2.8.0 « explores observed parameters »** devient **2.9.3** : le même parcours par l'explorateur (interface, message, attribut, puis la valeur observée « ok » cochée). Le corps du filtre (avec `value: "ok"`), la preuve « ✓ C1 » et la colonne de protocole sans refiltrage sont gardés.
  - **2.7.0 « six base columns »** devient une vérification de `SESSION_QUERY_BASE_COLUMN_KEYS` et de `defaultVariableColumns`, puisque l'étape qui les affichait est supprimée. La règle (6 colonnes de base, 3 par interface N1/N2/N3) est inchangée.
  - **2.7.0 « restores column choices »** devient **2.9.3 « restores the criteria »** : les colonnes suivent désormais les critères. Une requête enregistrée avec un critère Paramètre est rouverte par « Modifier », et le critère est là.
  - **2.7.0 « direct IMSI search »** devient **2.9.3** : onglet « Identité abonné », « Ajouter », exécution. Le corps `search` est gardé. **Ajouté** : l'IMSI saisi n'apparaît dans **aucune URL** appelée.
  - Rien n'est exécuté ici : le banc donne le verdict.

- Gardes, rouges à la preuve `test(p900): proof 2.9.3 (2)` (`src/lib/requetes-2.9.3-b.test.ts`) : libellés des 5 types non disponibles ; `querySupport` pour un IMEI et pour un IMSI masqué ; `polaris-saved-meta` sans identité ; « Sessions » et « Dernière exécution » depuis la méta, supprimées retirées.
- Gardes, rouges à la preuve `test(p900): proof 2.9.3` (`src/lib/requetes-2.9.3.test.ts`) : écriture masquée ; `in` avec `values[]` ; Message ≠ et « dans » désactivés ; `identityShaped`. Le cas « une seule valeur pour les autres opérateurs » est vert par conception.

## 2.9.2 — 2026-12-03 — « NAS rattaché » : une ligne par message dans le Ladder

Ordre cœur OIRAN-POLARIS #13 7391000174 (capture de Sadok : 16 lignes pour 8 messages). Analyzer 2.30.0 (`nested_in`). Empilé sur 2.9.1 `e7d9775`.

- **Le constat.** Chaque message NAS apparaissait deux fois : la ligne NGAP, puis une ligne « · NAS chiffré » au même horodatage.
- **Changement.** Par défaut, l'option **« NAS rattaché »** (menu ⋯ du Ladder) masque la ligne d'un NAS que l'Analyzer 2.30.0 a rattaché sous le NAS-PDU de son NGAP (`nested_in`). Son contenu se lit dans le décodage du NGAP, sous `NAS-PDU`.
  - Un NAS **seul**, sans NGAP dans son paquet, n'est pas marqué et reste une ligne.
  - Désactiver l'option redonne toutes les lignes.
  - La navigation ↑ ↓ et la recherche suivent les lignes affichées.
- **La ligne parente porte le nom du NAS** (relecture CLAUDE1 OIRAN-POLARIS #13 7391245993) : sans cela, les 8 lignes restantes auraient toutes affiché `UplinkNASTransport` ou `DownlinkNASTransport`, impossibles à distinguer. Avec l'option, la ligne s'affiche « UplinkNASTransport · PDU Session Release Request » ou « DownlinkNASTransport · NAS chiffré » (nom de l'enfant sans son préfixe de procédure, plusieurs enfants joints par « + »). Option désactivée, les noms d'origine reviennent. Garde `withNestedNasLabels`, rouge à la preuve `test(p900): proof 2.9.2 (2)`.
- **Le correctif de test de 2.9.1 (`a067b75`) est fusionné** : « Analyse sessions » ouvert depuis le rail.
- **Avec un Analyzer antérieur à 2.30.0**, rien n'est marqué et rien ne change.
- **OUVERT** : la Trace live, où les messages arrivent un par un.
- Garde, rouge à la preuve `test(p900): proof 2.9.2` (`analysis.test.ts`, `withoutNestedNas`) : la ligne imbriquée est masquée par défaut, le NAS seul est gardé, et tout est affiché option désactivée.

## 2.9.1 — 2026-12-03 — Revue UI de Sadok : Ladder d'abord, noms complets, tableau sans défilement horizontal, une rangée d'outils

Ordre cœur OIRAN-POLARIS #13 7390174712 (W3 à W6). Empilé sur 2.9.0 `fa55243`. L'identité visuelle ne change pas : seule la densité change.

- **(W3) Ladder, P0.**
  - **Noms de messages complets.** Le libellé dispose de la place jusqu'au **bord droit du Ladder**, et non plus de la seule largeur de la flèche (`InitialUEM…`, `Generat…`). S'il le faut, il passe sur **deux lignes**, coupées sur un mot ou une majuscule (la rangée devient plus haute). « … » n'apparaît qu'au-delà de deux lignes, avec le nom complet en info-bulle. C'est le module `ladder-label.ts`. Sur une ligne de cause, la largeur de la flèche est gardée, pour ne pas recouvrir le badge. Quand les Timers sont affichés, 48 px sont réservés à droite pour `+durée` (relecture CLAUDE1 7390329970).
  - **Le Ladder d'abord.** Les tailles sont gardées par l'utilisateur (`layout.ts`, clé `polaris-layout-v3`), relues avec des bornes, et les valeurs invalides retombent sur les défauts. Par défaut, le tableau des sessions prend 24 % de la hauteur (≈ 6 lignes) et le panneau d'analyse est **replié** (il se rouvre). Le Ladder prend ainsi **≈ 59 %** de l'espace de travail. Les séparateurs restent redimensionnables, et un double-clic restaure.
  - **Déclaré** : la clé passe de v2 à v3, donc une disposition sauvegardée en v2 n'est plus relue et chacun repart des nouveaux défauts.
- **(W4) Tableau des sessions, P1.**
  - « Numéro » et « Session ID » sont **fusionnés** en une colonne « Session », avec l'identifiant complet en info-bulle.
  - **Aucun défilement horizontal** : la table prend la largeur du panneau, et les largeurs de colonnes deviennent des proportions. Toute valeur coupée a son info-bulle, comme avant.
  - Test adapté, avec justification : la case « Numéro » du gestionnaire de colonnes devient « Session », toujours obligatoire.
- **(W5) Informations UE.**
  - TMSI / GUTI affiche « non observé dans ce message » : il n'est attribué que dans un Registration Accept.
  - **Cellule** (cœur 7390292424, CLAUDE1 7390217398) : **seulement** le `nr_cell_id` des `fields` de l'ULI de l'event affiché (Analyzer 2.29.0), avec la mention « (vu dans ce message) ». Sans ULI structurée, le champ reste vide : aucune valeur inventée, ni lue dans la chaîne. La cellule de session (A6, Analyzer) reste OUVERTE.
- **(W6) Une seule rangée d'outils au-dessus du Ladder.**
  - Les onglets, les interfaces, le filtre, la navigation ↑ ↓ et le plein écran restent visibles.
  - Les actions rares (Exporter, PCAP, zoom, Timers, Afficher / Masquer le tableau) sont dans un menu « ⋯ ».
  - Aucune fonction n'est retirée.
- Gardes, rouges à la preuve `test(p900): proof 2.9.1` :
  - `ui-density.test.ts` : `PDUSessionResourceSetupRequest` n'est jamais rendu avec « … » à la largeur par défaut ; coupure sur deux lignes ; Ladder ≥ 50 % ; tailles relues du stockage ; cellule tirée de l'ULI ;
  - `polaris-screens` : une seule colonne d'identifiant « Session ».
- **Gate visuel à la pose** : une capture du Ladder, du tableau et du décodage, publiée sans identité.

- **Test adapted, with justification** (ANR2 OIRAN-POLARIS #13 7391235388, CLAUDE1 7391292735): `renders repeated procedure group names without duplicate React keys` expected the « Analyse sessions » panel open, which W3 now folds by default. The test **opens it from the rail** before its assertions. Both assertions stay: the panel is rendered, and there is no « same key ». The suite at `e7d9775` was 320 PASS and 1 FAIL; this commit is expected to make it 321 of 321.

## 2.9.0 — 2026-12-03 — Décodage lisible : arbre par champ, étiquettes, plus de lentille « semantic_status »

Ordre cœur OIRAN-POLARIS #13 7389177513 ; audit CLAUDE1 7389254075 (W1, W2) ; Analyzer 2.29.0. Empilé sur 2.8.22 `a1aa757`. **À poser avec l'Analyzer 2.29.0.**

- **Le constat (Sadok, 03/12).** « Le décodage UI est catastrophique. »
  - Les IE s'affichaient en chaînes `clé=valeur,…` sur une seule ligne.
  - Le libellé (`NAS-PDU`) se coupait, et la valeur repassait sous lui.
  - Chaque message proposait une « Lentille de clé » `semantic_status NORMAL apparaît dans N messages`, du jargon interne.
- **(W1) Arbre.**
  - `normalizeIeTree` sort de `PolarisApp.jsx` dans `src/lib/polaris-ui/ie-tree.ts`, testé.
  - Un IE qui porte `fields` (Analyzer 2.29.0) devient un **nœud dépliable**, un champ par ligne. Un champ étiqueté montre son étiquette (`3 (mo-Signalling)`, `2026-12-03T13:08:41Z`), et sa **valeur brute en info-bulle**.
  - Le nœud `session_identifiers` regroupé s'affiche comme un seul nœud.
  - Un IE sans `fields` garde sa valeur, comme avant.
  - `DecodeNode` passe en **grille à deux colonnes** : un libellé de 11 rem au plus, sur une ligne, avec une info-bulle s'il est coupé ; une valeur qui se replie **sous elle-même**. La copie par nœud donne la brute et l'étiquette.
- **(W2)** `semantic_status` n'est plus une clé de lentille (`toLegacyCallflow`). La « Lentille de clé » n'apparaît plus sur chaque message, et les lentilles de cause ne changent pas.
- **Restent pour 2.9.1, déclarés** :
  - W3 : Ladder P0, libellés complets et séparateurs redimensionnables ;
  - W4 : tableau des sessions P1 ;
  - W5 : libellés des Informations UE ;
  - W6 : barres d'outils, à cadrer avec Sadok.
- Gardes, rouges à la preuve `test(p900): proof 2.9.0` (`ie-tree.test.ts`) : W1 (nœud dépliable, étiquette et brute, identifiants regroupés) et W2 (lentille retirée).

## 2.8.22 — 2026-12-03 — Onglet « Décodé » : un SBI non résolu n'est plus annoncé comme un vecteur d'authentification

Ordre cœur OIRAN-POLARIS #13 7388885916 §3 ; Analyzer 2.28.2 (`error.reason`, code `DECODE_UNAVAILABLE_SBI_UNRESOLVED`). Empilé sur 2.8.21 `6b9f3d7`. **Une seule pose web, 2.8.22, après l'Analyzer 2.28.2.**

- **Le constat.** L'Analyzer 2.28.1 refusait un SBI ordinaire (`nudm-sdm`) dont les en-têtes HTTP/2 ne sont pas résolus au lab avec le même code que l'authentification. Le web aurait donc affiché « Payload masqué : vecteur d'authentification », ce qui est trompeur.
- **Changement.** `DECODE_UNAVAILABLE_SBI_UNRESOLVED` affiche « Décodage SBI indisponible (en-têtes non résolus) », dans le style neutre de l'indisponibilité. « Payload masqué : vecteur d'authentification » reste réservé à `DECODE_REFUSED_AUTH_VECTOR`, et la garde anti-clé ne change pas.
- Garde, rouge à la preuve `test(p900): proof 2.8.22` (`decoded.test.ts`) : les deux motifs (`SBI_NOT_DISSECTED`, `SBI_PATH_UNRESOLVED`) donnent le nouveau message et jamais le masque d'authentification ; `DECODE_REFUSED_AUTH_VECTOR` donne toujours le masque.

## 2.8.21 — 2026-12-03 — Onglet « Décodé » : le payload sur liste blanche, et « Payload masqué » pour l'authentification

Ordre cœur OIRAN-POLARIS #13 7381796968 §2-3 ; Analyzer 2.28.0-p0 (`GET /packets/:capture_id/:packet_number/decoded`). Empilé sur 2.8.20 `fcbb0bd`, non posé.

- **Le constat (Sadok, 03/12 14:40Z).** « Le payload n'est pas résolu » : l'onglet **Hex** était coupé pour raison de sécurité depuis 2.8.19, et aucun payload décodé n'était affiché.
- **L'onglet Hex devient « Décodé ».** Il lit la route `decoded` de l'Analyzer 2.28.0-p0 (hook `usePacketDecoded`, seulement quand l'onglet est ouvert) et affiche les champs de la liste blanche : protocole, champ, valeur. Les identités y sont déjà pseudonymisées par l'Analyzer. Un onglet « Hex » mémorisé devient « Décodé ».
- **Message d'authentification.** Un refus 403 `DECODE_REFUSED_AUTH_VECTOR`, par exemple `nudm-ueau … generate-auth-data`, est **refusé par conception**. L'onglet l'affiche comme un état normal, « Payload masqué : vecteur d'authentification », et jamais comme une erreur. Un 500 `DECODE_GUARD_TRIPPED` donne « Payload masqué : garde anti-clé ». Tout autre échec donne « Décodage indisponible · HTTP n ».
- La route `dissect` n'est **jamais** appelée (`dissection.test.ts` inchangé).
- **Proxy** (relecture CLAUDE1 7382311456) : `/packets/:capture_id/:packet_number/decoded` est ajoutée à `operatorOnlyPath`, avec toutes ses graphies (casse, échappement). Hors accès ouvert, le proxy la refuse lui-même en 403, comme les routes d'identité. En accès ouvert, le comportement actuel du lab, rien ne change. Garde `decoded-operator`, rouge à la preuve `test(p900): proof 2.8.21 (2)`.
- **Test remplacé, avec justification** : le test 2.8.19 « onglet Hex désactivé » est remplacé par les deux tests 2.8.21. L'onglet change par ordre ; la garde « aucun appel à /dissect » est reprise.
- Gardes, rouges à la preuve `test(p900): proof 2.8.21` :
  - `decoded.test.ts` : chemin, champs, « Payload masqué » pour 403 et 500, « HTTP 410 » ;
  - `polaris-screens` : l'onglet « Décodé » lit `/decoded` sans appeler `/dissect`, et un 403 affiche « Payload masqué ».
- Déclaré : le détail de la trace live garde son bloc « Décodage complet » désactivé. Il passera à `decoded` dans un lot suivant si le cœur le veut.
- **Trace live : ouverture par le pseudonyme réel de l'Analyzer `psn-…`** (cœur 7382847507 §2 ; CLAUDE1 7382811976 ; ANR2 7382766393). Ce défaut est antérieur à 2.8.20 : le formulaire n'acceptait que `ue-xxxx`, la forme de la démo, et refusait donc tout pseudonyme réel avant l'appel.
  - `PSEUDONYM_RE = /^(?:ue-[0-9a-f]{4}|psn-[0-9a-f]{16,64})$/i`, avec normalisation en minuscules comme avant.
  - Nouveau message : « Format pseudonyme : psn-… (ou ue-xxxx en démo). ».
  - La recherche de la démo (`DIR`) ne change pas.
  - Garde, rouge à la preuve `test(p900): proof 2.8.21 (3)` : `psn-` avec 32 hex accepté, `ue-7f3a` accepté ; refusés : `psn-xyz`, 15 hex, 65 hex, un suffixe, `ue-7f3a1`. Mutation : revenir à l'ancienne expression rend la garde rouge.
  - Livré dans 2.8.21, sur ordre (pose de 2.8.21 seulement) ; la version ne change pas.

## 2.8.20 — 2026-12-03 — Trace live : « Rattachement » réel, bandeau d'amorçage, abonné observé par son pseudonyme

Ordre cœur OIRAN-POLARIS #13 7381613289 §1 ; lecture au code CLAUDE1 7381551908. Empilé sur 2.8.19 `21f5544`, non posé.

- **Le constat (Sadok, 03/12 14:27Z).** Une trace 5G active : 0 message, « Rattachement » OUVERT, identités « non observé », mais un débit GTP-U N3 visible. L'UE était attaché **avant** la trace : l'amorçage de l'Analyzer apprend ses tunnels sans rien émettre, puis seul le G-PDU arrive. Le moteur se comporte comme attendu ; l'écran ne le disait pas.
- **« Rattachement ».** En mode réel, il passe à **EXACT** dès que la trace a rattaché au moins un event : un message, un point de débit (chacun vient d'un G-PDU rattaché), un event appris à l'amorçage (`seed.events_learned`), un G-PDU compté (`gpdu.attached`) ou une clé exposée par `ue_info`. Avant, il ne lisait que le statut de démo et restait figé à OUVERT (`liveAttachment`). La démo garde sa règle.
- **Bandeau d'amorçage.** « UE déjà attaché avant la trace : N events appris, signalisation antérieure non rejouée », dès que l'amorçage a appris au moins un event (`liveSeedBanner`).
- **Compteurs.** La page écoute désormais l'event SSE `stats` de l'Analyzer (compteurs, sans identité), remis à zéro à chaque nouvelle trace.
- **Identité observée.** La ligne IMSI / SUPI affiche « observé · psn-… » quand la trace a vu l'abonné : son pseudonyme figure dans les clés de `ue_info`, ou l'amorçage a appris au moins un event. **Seul un pseudonyme `psn-…`** est retenu ; aucune valeur en clair n'est dérivée (`observedSubscriberPseudonym`). Déclaré : les autres natures (temporaire, équipement, annuaire) ne se déduisent pas des clés, qui ne portent pas leur nature ; elles restent « non observé » sauf valeur fournie par l'API.
- **Historique de l'amorçage (Analyzer 2.28.0, lot LT-H 3).** La page écoute l'event SSE **`history`** : les messages de l'abonné relus dans l'anneau à l'armement s'affichent comme des messages, marqués **`HISTORIQUE`** (« · HIST » sur la ligne du Ladder), jamais comme un rattachement incertain « ·? ». Ils ne comptent pas comme trafic direct (`countsAsLiveTraffic` inchangé). Avant un Analyzer 2.28.0, l'event n'existe pas et rien ne change.
- Gardes, rouges à la preuve `test(p900): proof 2.8.20` : `live-attachment.test.ts` (rattachement, bandeau, pseudonyme ; un IMSI en clair n'est jamais rendu) ; rouges à la preuve `test(p900): proof 2.8.20 (2)` : « historique de l'amorçage » (kind `history` → HISTORIQUE, marqueur « · HIST », pas de « ·? »).
- **Garde w1 renforcée** (ANR2 7382437890, CLAUDE1 7382467439) : le seul cas « amorçage » avait aussi un compteur G-PDU positif, si bien que retirer `learned > 0` passait. Le cas où l'amorçage **seul** porte le verdict (`events_learned: 5`, `gpdu.attached: 0`, `keys: []`) est ajouté : sous w1, il rend « OUVERT », donc rouge. Le code ne change pas.

## 2.8.19 — 2026-12-02 — Trace live : une trace 5G s'affiche en 5G, chaque message a ses colonnes, plus de « ·? » sur le direct, 60 min ; badges « Interface·Protocole »

Ordre cœur OIRAN-POLARIS #13 7359127817 A et C ; audit 7359271489. Empilé sur 2.8.18 `8e2052d`, non posé.

- **Le constat (Sadok, 02/12 21:17Z).** Une trace de 52 messages 5G s'affichait avec la technologie `LTE` : puces S1-MME/S6a/S11/S5 et colonnes UE/eNB/MME/HSS/SGW/PGW. Aucune flèche, les noms étaient tronqués à gauche, et chaque ligne portait `N2 ·?`.
- **Techno.** L'interface prenait la technologie du dernier `ue_info` de l'API. Or l'Analyzer ≤ 2.27.0 y écrit `LTE` pour tout plan qui commence par « S », SBI compris (`live_trace.rs:3807`). Désormais, la technologie est celle de la **majorité des interfaces des messages reçus**, et celle de l'API seulement à égalité (`liveTechnology`). Le correctif de l'API est un lot Analyzer à part.
- **Colonnes.** Une extrémité absente de la liste de la technologie valait `indexOf = -1` : flèche hors du cadre, nom tronqué à gauche. C'était le cas de `gNB`/`AMF` en colonnes LTE, et en 5G de NRF, PCF ou d'une adresse sans nom. Désormais, ces extrémités sont **ajoutées à droite**, dans l'ordre d'apparition (`ladderNodes`). Les colonnes connues gardent leur ordre.
- **« ·? ».** Il s'affichait dès que `corr` n'était pas `EXACT`, donc sur **toutes** les lignes réelles, qui portent `corr: 'LIVE'`. Il reste réservé au rattachement « OUVERT » de la démo (`showsUncertainLink`).
- **Sécurité — onglet Hex désactivé (cœur #13 7360123658).** La dissection `tshark -V` brute pouvait montrer les vecteurs d'authentification (RAND, AUTN, RES*/XRES*, KAUSF, KSEAF, AIA Diameter) et des identités en clair. L'onglet **Hex** du Décodage et le bloc « Décodage complet » du détail de la trace live affichent « Désactivé pour raison de sécurité (vecteurs d'authentification) ». Le hook `usePacketDissection` est retiré : **aucun appel** à `/packets/:capture_id/:packet_number/dissect` (Analyzer 2.27.2 répond 410). Gardes : `src/lib/polaris-ui/dissection.test.ts` (aucune source ne nomme `/dissect` ni le hook) et `polaris-screens.test.tsx` (onglet Hex : message, zéro requête `/dissect`), rouges à la preuve `test(p900): proof 2.8.19 (3)`.
- **Sécurité — proxy fermé sur la dissection (cœur #13 7360442727).** `ops/p900-proxy.mjs` répond lui-même `410` `DISSECT_DISABLED_SECURITY` sur `…/packets/:capture_id/:packet_number/dissect` (toute méthode, toute écriture : `/` final, requête, `.`/`..`, `%73`, casse), dans tous les modes d'accès, **sans relayer** à l'Analyzer : défense en profondeur en cas de retour à un Analyzer antérieur à 2.27.2. **Test modifié, avec justification** : `p900-proxy.test.ts` attendait 200 sur cette route (ouverture par l'accès libre) ; il attend 410. Gardes : écritures de la route et vrai serveur du proxy avec une doublure amont (zéro appel), rouges à la preuve `test(p900): proof 2.8.19 (4)`.
- **Interface·Protocole (cœur #13 7359994937, demande de Sadok).** Le badge d'interface affiche toujours le plan **et** son protocole : `N2·NGAP`, `SBI·HTTP/2`, `S1-MME·S1AP`, `S11·GTPv2-C`, etc. Il vient d'**une seule table** (`src/lib/polaris-ui/interfaceProtocol.ts`) et sert partout où le badge est utilisé (Messages, puces du Ladder, Décodage, trace live, listes de sessions et de sondes), ainsi que dans le texte du Ladder et du tableau de la trace live. Une interface absente de la table garde son nom seul : `S5` nu, `N9`, ou un nom d'interface de capture. Couleurs inchangées, sans retour à la ligne : le libellé le plus long, `Sxa/Sxb·PFCP`, tient sur une ligne. Les filtres texte (Messages, trace live) répondent à `N2`, `NGAP` ou `N2·NGAP`. Garde : `src/lib/polaris-ui/interfaceProtocol.test.ts`, rouge à la preuve `test(p900): proof 2.8.19 (2)`. **Test modifié, avec justification** : `InterfaceBadge.test.tsx` cherche désormais `N2·NGAP` (et non `N2`), puisque le texte du badge change ; l'assertion de couleur reste la même.
- **Durée.** Une trace est ouverte pour **60 min** (`duration_s: 3600`, plafond de l'API) au lieu de 30 min, compteur compris (`LIVE_TRACE_DURATION_S`).
- **Pas traité ici.** UE Info reste « non observé » en direct : l'API n'envoie ni identité par nature, ni champ radio/cœur, et l'écran attend les clés de la démo. C'est un contrat d'API à arbitrer.
- **Gardes.** `src/components/polaris/live/live-ladder.test.ts`, 4 tests, rouges à la preuve `test(p900): proof 2.8.19`. La preuve isole les règles de 2.8.18 dans `live-ladder.ts`, sans en changer le comportement. Aucun changement de design.

## 2.8.18 — 2026-11-30 — En multi-sonde, chaque groupe de sonde est ordonné par heure

Ordre cœur OIRAN-POLARIS #10 7280724785 §2a ; relevé ANR2 7280886191 : 5 reculs d'heure sur 74 flèches, Ladder en mode « plusieurs sondes » (2 `probe_id`). Empilé sur 2.8.17 `a545e32`, non posé.

- **Le défaut, introduit par moi en 2.8.15.** En mode multi-sonde, `displayOrdered` regroupait les événements par sonde mais gardait l'ordre canonique `(capture_id, seq)` **dans** chaque groupe. Les captures d'une même sonde se suivaient donc sans tri par heure, d'où des reculs d'heure à l'intérieur d'une même sonde.
- **Le correctif.** Le regroupement par sonde reste, sans tri par heure entre sondes, conformément à l'arbitrage 7263693618 §2. Dans chaque groupe, on applique la règle d'une sonde seule : tri par heure, ordre canonique pour départager, et un événement sans heure reste collé à son voisin de la même capture. Les événements sans `probe_id` forment le dernier groupe.
- **Test modifié, avec justification.** `groups by probe and never sorts by time across probes` attendait l'ordre canonique dans `probe-a`. Il attend désormais l'ordre par heure. La garde nouvelle s'appelle `orders each probe group by time, never across probes`.
- **Point non traité par ce lot.** Le lab n'a qu'une sonde physique, alors que 2 `probe_id` distincts sont servis. Ce point est à établir par ANR2 avant de juger le mode multi-sonde lui-même.

## 2.8.17 — 2026-11-30 — Le détail d'un événement et sa provenance sont demandés dans le jeu de la ligne

Ordre cœur OIRAN-POLARIS #10 7280724785 §2c. Empilé sur 2.8.16 `7c9b508`, non posé.

- **Le défaut, oublié par 2.8.14.** 2.8.14 transmettait le `dataset_id` de la ligne à toutes les routes de session, mais pas à `/events/:id` ni à `/events/:id/provenance`, que l'Inspecteur appelle à chaque message sélectionné. Pour un événement présent dans deux jeux, l'API rend alors 409 `SESSION_AMBIGUOUS`.
- **Le correctif.** `useEvent` et `useProvenance` reçoivent le jeu de la ligne, et l'Inspecteur leur passe `s.dataset_id`, comme il le faisait déjà pour les identités. La clé de cache contient le jeu. Sans `dataset_id`, sur une trace live ou une session sans jeu, aucune requête ne change.
- **Hors de ce lot.** Les 404 sur ces deux routes pour un frère PFCP ajouté à la lecture relèvent de l'API (lot 28-6), pas de l'interface.

## 2.8.16 — 2026-11-30 — Le test « Settings » lit la version de l'interface au lieu d'une valeur écrite en dur (lot 28)

Constat ANR2 OIRAN-POLARIS #10 7271212810 §2 : `npm test` à `d4d8014` rend 267 réussites et 1 échec. Empilé sur 2.8.15 `d4d8014`, non posé.

- **Le défaut, introduit par moi en 2.8.12.** `Settings reads every lab component and UI package version` (`src/test/polaris-screens.test.tsx`) attendait le texte `2.8.11`, écrit en dur. Chaque montée de version de 2.8.12 à 2.8.15 le cassait. Je n'avais lancé que les tests ciblés, jamais la suite entière.
- **Le correctif.** Le test lit désormais `UI_VERSION`, la valeur même que l'écran affiche depuis `package.json`. L'assertion reste la même : la version de l'interface apparaît dans « À propos » et dans le pied de page `POLARIS <version>`.
- Le code de l'application n'est pas modifié. Seuls le test et la version changent.

## 2.8.15 — 2026-11-29 — Ordre d'affichage du Ladder par heure quand une seule sonde, durée calculée entre captures d'une sonde (lot 28, défaut 2)

Arbitrage cœur OIRAN-POLARIS #10 7263693618 §2. Empilé sur 2.8.14 `798067f`, non posé.

- **Ordre d'AFFICHAGE seulement.** L'ordre canonique `(capture_id, seq)` des données, celui que renvoie l'API, ne change pas. `displayOrdered` décide de l'affichage :
  - **une sonde**, le cas de tout le lab : tri par heure entre captures, l'ordre de l'API départageant les égalités. Un événement **sans heure** reste collé à son voisin de la même capture : juste après le précédent horodaté, ou juste avant le suivant ;
  - **une capture sans aucune heure** : ordre canonique conservé, et le Ladder l'annonce (« Heures incomplètes ») ;
  - **plusieurs sondes** (`probe_id` distincts) : regroupement par sonde, sans tri par heure entre elles, et le Ladder l'annonce.
- **Durées.** La règle « jamais entre captures » devient « jamais entre **sondes** », puisqu'une sonde n'a qu'une horloge. Une durée sur plusieurs sondes s'affiche `multi-sonde`, et non plus `multi-capture`.
- **Test modifié, avec justification.** `never compares timestamps across captures` encodait l'ancienne règle. Il devient `never compares timestamps across probes`.
- Un horodatage vide (`""`) n'arrête plus la lecture des champs d'heure suivants dans l'ordre d'affichage. La lecture de `timestamp_ns` n'est pas ajoutée, car sa validité comme heure reste OUVERTE (#10 7263579922).

## 2.8.14 — 2026-11-29 — Le détail d'une session est demandé dans le jeu de sa ligne (lot 28, HTTP 409)

Ordre cœur OIRAN-POLARIS #10 7263693618 §2. Empilé sur 2.8.13 `0b86cff`, non posé.

- **Le défaut.** Depuis le lot 24 de l'Analyzer, un identifiant de session présent dans deux jeux rend **409 `SESSION_AMBIGUOUS`** sans `dataset_id`. L'interface demandait le détail, les événements, les procédures, le call flow, les corrélations, les identités et l'export par le seul identifiant, et la sélection d'une ligne se faisait par identifiant. Les deux lignes partageaient donc la même sélection.
- **Le correctif.** Chaque route de détail reçoit le `dataset_id` de la ligne, quand l'API le fournit : `useSession`, `useEvents`, `useProcedures`, `useCallflow` (chaque page), `useCorrelations`, `useSessionIdentities` et l'export (`callflowExportPath`). Les clés de cache le contiennent aussi. La ligne est identifiée par le couple (jeu, session) (`key`). Sans `dataset_id`, rien ne change. Un refus de l'API reste affiché tel quel par le bandeau d'erreur existant.

## 2.8.13 — 2026-11-29 — Le Résultat d'une session n'est plus tiré de son état de cycle de vie (lot 28, défaut 5)

Ordre cœur OIRAN-POLARIS #10 7263693618 §2. Empilé sur 2.8.12 `e0f0f62`, non posé.

- **Le défaut.** La colonne Résultat lisait `state` (`res: str(s.state)`), qui est un état de cycle de vie (`HISTORICAL_CONTEXT`, `RELEASED`…), et `verdict()` le rendait `UNKNOWN` pour toutes les sessions.
- **Le correctif.** La liste de l'API ne porte aucun résultat de procédure : la ligne affiche **`—`**, jamais `state`. Le compteur « échecs » de l'en-tête affiche `—` tant qu'aucun résultat n'est connu, au lieu d'un `0` faux. Le résultat par procédure reste celui de l'analyse de session ouverte.
- **Test modifié, avec justification.** L'ancien test `maps the observed session fields…` attendait `res:'ACTIVE'`, recopié depuis `state` : il encodait le défaut. Il attend maintenant `—`.

## 2.8.12 — 2026-11-29 — Le Ladder donne une colonne à chaque participant, et affiche « Inconnu » au lieu de partir hors du graphe (lot 28, défaut 3)

Ordre cœur OIRAN-POLARIS #10 7263518817. Base : 2.8.11 `214a07e`, en production.

- **Le défaut.** Une flèche SBI partait du bord gauche, hors de toute colonne, et se réduisait parfois à un moignon. Cela arrivait quand l'émetteur ou le destinataire n'avait pas de colonne : participant absent de `nodes` fourni par l'API, participant vide, ou `AUSF`/`UDM` dérivés des événements alors que le Ladder les cherche sous `AUSF/UDM`. `nodeIdx` rendait alors −1.
- **Le correctif.** Les colonnes sont celles de l'API, **plus** tout participant observé qui n'en a pas, dans l'ordre réseau habituel. `AUSF` et `UDM` vont dans la colonne commune `AUSF/UDM`. Un participant vide va dans une colonne explicite **« Inconnu »**, rangée en dernier. Rien n'est emprunté à un autre champ.
- **Ce qui ne change pas.** L'ordre des messages, qui suit l'API sans tri, et l'heure affichée, `—` quand l'API ne la fournit pas, ne changent pas.

## 2.8.11 — 2026-11-22 — Call flow de trace et seconde de débit stricte

- Refuse les secondes de débit Live absentes, convertibles ou hors plage : seule une valeur numérique, entière sûre, strictement positive et donnant un timestamp milliseconde sûr est affichée.
- Ajoute depuis une trace active l'ouverture directe de son call flow provisoire, sans détour par `/sessions`, avec le ladder Analyzer existant et la pagination canonique de l'API.
- Signale explicitement que le call flow vient de la trace et affiche le nombre d'événements écartés lorsque le quota rend le résultat incomplet.
- N'invente aucune corrélation pour la trace et conserve séparément les observations SIP provenant d'IMS et de N3-IMS.

## 2.8.10 — 2026-11-22 — Débit fidèle au rejeu Live

- Date chaque point de débit avec la seconde du bucket `throughput` fournie par l'Analyzer, au lieu de l'heure de réception par le navigateur.
- Borne la fenêtre de trente minutes relativement au bucket le plus récent afin qu'un rejeu historique reste visible sans superposer ses points à l'instant présent.
- Refuse un point sans seconde de bucket plutôt que d'inventer silencieusement un timestamp local.

## 2.8.9 — 2026-11-22 — Reprise sûre des requêtes sauvegardées

- Empêche l’écran Sessions de tomber sur la page d’erreur globale quand le stockage navigateur contient une racine invalide ou du JSON illisible.
- Écarte les entrées mal formées, masque les champs sensibles et réécrit un tableau sain dans le stockage local.

## 2.8.8 — 2026-11-22 — Runtime de production et protection de l’Analyzer

- Ajoute une cible Nitro Node explicite (`npm run build:node`, puis `npm start`) afin que le lab ne serve plus l’application avec Vite en mode développement.
- Limite à deux les requêtes coûteuses de détail d’une session qui pouvaient auparavant saturer simultanément les quatre emplacements HTTP du navigateur.
- Borne les appels de détail à 30 secondes et conserve les erreurs endpoint par endpoint dans l’Analyzer.
- Traduit la dernière barrière d’erreur globale en français et permet une relance sans quitter la page.
- Ajoute au proxy les protections navigateur CSP anti-iframe/objet, `nosniff`, `DENY`, politique de référent et désactivation caméra/micro/géolocalisation.
- Conserve p900 2.8.7 comme rollback ; aucun changement Open5GS, OTV ou catalogue Control.

## 2.8.7 — 2026-11-21 — Déduplication fidèle du flux Live

- Déduplique les messages Live par `stable_event_key`, avec repli sur `event_id`, au lieu du couple `(capture_id, packet_number)` qui supprimait les événements NAS et NGAP partageant le même paquet.
- Remplace en place une ligne quand la même clé stable arrive avec une `revision` supérieure ; les révisions identiques ou obsolètes sont ignorées.
- Préserve l’ordre d’affichage par capture, numéro de paquet puis arrivée, y compris pendant une pause/reprise du flux.

## 2.8.6 — 2026-11-19 — Stock de capture, quarantaine et lookup privé

- Affiche le stock de capture `capture_owned_bytes_percent` sans plafond et utilise « — » quand la mesure est absente.
- Affiche le nombre de segments quarantinés et une liste repliable de leurs seuls noms de fichier, sans identité ni chemin complet.
- Migre la recherche d'identité vers `POST /identities/lookup` avec la valeur dans le corps JSON, avant la suppression du GET en oiran-api 2.21.76.
- Conserve les badges de provenance vTAP et le réessai automatique des `503 HEAVY_WORK_IN_PROGRESS` avec `Retry-After`.

## 2.8.5 — 2026-11-18 — Réessai automatique pendant une publication Analyzer (patch)

- Reconnaît le `503 HEAVY_WORK_IN_PROGRESS` de `/sessions/filter`, respecte l’en-tête `Retry-After` et réessaie automatiquement tant que la publication est en cours.
- Affiche « Publication en cours, nouvel essai dans N s » pendant l’attente, puis retire cet état après la réponse réussie ou l’annulation.
- Conserve la file de concurrence : le délai de réessai ne monopolise aucun des quatre emplacements de requêtes HTTP.
- La version 2.8.4 étant déjà utilisée par `fix/privacy-contract-psn-2.8.4`, ce correctif prend la version 2.8.5.

## 2.8.3 — 2026-11-18 — Callflow paginé complet (patch)

- Suit `pagination.next_cursor` jusqu’à la dernière page de `/sessions/:id/callflow`, en conservant strictement l’ordre canonique renvoyé par l’API.
- Affiche le nombre d’événements chargés sur le total annoncé afin qu’un résultat partiel ne soit jamais présenté comme complet.
- Rend la provenance `probe_type` sur chaque ligne de l’onglet Messages, notamment pour les événements SBI issus du vTAP.

## 2.8.2 — 2026-11-17 — Provenance vTAP visible dans l’Analyzer (patch)

- Affiche le `probe_type` réellement fourni par l’événement dans l’en-tête et les métadonnées techniques de l’inspecteur de session.
- Met en évidence `vtap` avec un badge discret, sans inventer de provenance quand le champ est absent.
- Conserve l’affichage existant des identités de session MSISDN/GPSI et IMEI(SV)/PEI ; aucune identité n’est journalisée par ce changement.

## 2.8.1 — 2026-11-16 — Design Accueil étendu à toute l'application (patch)

- Nouvelle classe partagée `.polaris-card` (fond blanc, bordure fine, ombre douce) appliquée aux cartes de KPI, Live, Administration, Requêtes, Traffic et aux fiches sonde.
- En-têtes de page harmonisés sur le style Accueil : titre 28 px, carte d'en-tête avec ombre, onglets et compteurs intégrés (KPI, Live, Administration, Requêtes, Traffic).
- Fond de page `surface-2` et largeur de contenu `polaris-content-shell` alignés partout ; l'onglet Administration actif suit la couleur d'accent choisie.

## 2.8.0 — 2026-11-16 — Explorateur et requêtes protocolaires (minor)

- Branche l’assistant « Requête de sessions » sur le contrat réel oiran-api 2.19.1 : `GET /sessions/catalog`, recherche et fiche de paramètre, arbre `protocol_tree` et éléments réseau observés.
- Exécute les critères Message/Paramètre en ET ou OU via `criteria` / `combinator`, affiche `matched_criteria` par ligne et ouvre la session au clic sur la preuve.
- Ajoute les colonnes protocolaires après affichage avec les modes dernière, première, toutes et nombre. Les valeurs et preuves viennent de `POST /sessions/columns`, sans nouveau `POST /sessions/filter`.
- La recherche IMSI utilise le champ `search` 2.19.1 ; un éventuel `IDENTITY_FILTER_OPERATOR_REQUIRED` reste un écart backend explicite.
- L’aperçu utilise `limit: 0` et son `meta.total` réel. Aucune donnée de la maquette n’est embarquée.

## 2.7.3 — 2026-11-16 — États Live et reprise SSE explicite (patch)

- Termine proprement la réponse SSE aval si l'upstream est interrompu pendant un redémarrage API ; `EventSource` peut ainsi afficher COUPÉE et se reconnecter, sans chunk tronqué.
- Réarme automatiquement la même trace en mémoire si un redémarrage API a perdu son `trace_id` volatil ; les coupures ordinaires conservent la reprise `Last-Event-ID` et l'ordre `(capture_id, seq)`.
- Calcule `ARMÉE`, `ACTIVE`, `ARRÊTÉE` et `COUPÉE` à partir du job et des événements de trafic réellement reçus par l'UI : `ACTIVE` pendant 30 s après le dernier message/throughput/procedure/marker, jamais sur un heartbeat ni sur les événements de contrôle `status`/`ue_info`.
- Affiche `COUPÉE` pendant toute reconnexion et réouvre explicitement `EventSource` avec le dernier id SSE, associé à la dernière clé `(capture_id, seq)` reçue ; déduplication par cette clé, jamais par timestamp.
- L'audit direct/proxy de 330 s tient des deux côtés avec heartbeat 15 s. Le test de redémarrage a ensuite prouvé que le proxy laissait la réponse aval ouverte sur `aborted`/`close`; il la termine désormais proprement pour permettre la reconnexion EventSource.

## 2.7.2 — 2026-11-16 — Live : plus de plantage au premier message réel (patch)

- Recette ANR2 (#10, run UE-201 simple-data-ul-dl-0b2696238220 : 61 messages reçus côté backend) : la page Live plantait avec `ReferenceError: IFC_C is not defined` — le ladder Live utilisait la palette d'interfaces du composant parent, hors de portée (`// @ts-nocheck` masquait l'erreur). Palette passée en prop.
- `source` / `destination` du flux SSE sont des objets endpoint `{address, network_function}` : affichés tels quels ils auraient fait planter React. Libellé = fonction réseau, sinon adresse (`endpointLabel`).
- Test `Live : un message réel (endpoints objets) s'affiche sans planter` (échoue sans le correctif avec l'erreur exacte d'ANR2).

## 2.7.1 — 2026-11-16 — Fidélité de l’étape Critères

- Aligne l’étape Critères sur la maquette fournie : C1/C2, onglets Message/Paramètre, ajout et suppression, recherche globale, sélecteur de message, arbre filtrable, commandes déplier/replier, résumé des critères et liaison ET/OU.
- Branche l’estimation sans exécution sur le `meta.total` réel de `POST /api/v1/sessions/filter` avec `limit: 0` ; aucun total fictif n’est embarqué.
- Conserve l’arbre et ses contrôles visibles mais sans données inventées tant que `GET /api/v1/query/catalog` n’est pas livré par oiran-api 2.19.0. Une requête Paramètre ou OU reste non exécutable avant ce contrat backend.

## 2.7.0 — 2026-11-16 — Nouvelle UI « Requête de sessions »

- Remplace l’éditeur historique par un assistant en six étapes inspiré de la maquette fournie : Périmètre réseau, Période, Interface & protocole, Critères, Colonnes, puis Aperçu & exécuter. La sortie reste la grille de sessions Analyzer existante.
- Ajoute le modèle de colonnes en trois couches : six colonnes BASE verrouillées, colonnes variables pré-cochées par interface, et ajout de paramètres protocole préparé mais désactivé jusqu’à oiran-api 2.19.0. Les choix de colonnes sont enregistrés avec la requête et restent modifiables après affichage sans relancer le filtre.
- Intègre par merge le rafraîchissement de fond 2.6.4 : intervalle de 15 s, arrêt quand l’onglet est masqué. La version de cette branche jamais publiée reste 2.7.0.
- Toutes les options observées (éléments réseau, interfaces et runs) viennent des réponses API. Les champs absents ne sont plus convertis en boutons « undefined ».
- Branche le contrat réel de `POST /api/v1/sessions/filter` : `messages[]`, `causes[]`, `identity`, `failures_only`, pagination par curseur. RAT, période et éléments observés affinent localement les seules sessions retournées par l’API.
- La recherche directe IMSI crée une condition identité sans afficher la valeur dans les récapitulatifs. Le nom de paramètre, l’arbre, les valeurs, `matched_criteria`, le catalogue et le compte `limit: 0` restent désactivés avec la mention « disponible avec oiran-api 2.19.0 ».
- Site / Cellule restent explicitement hors périmètre V2. Aucune donnée issue de la maquette n’est embarquée.

## 2.6.4 — 2026-11-16 — Audit perf : rafraîchissement de fond allégé (patch)

- 7 requêtes de fond (santé Analyzer et Control, métriques, interfaces runtime, sondes…) toutes les 5 s, y compris onglet masqué, occupaient les 4 requêtes simultanées du client et retardaient l'ouverture d'une session. Fond : 15 s (`BACKGROUND_POLL_MS`), version 60 s, stockage et interfaces 30 s ; arrêt quand l'onglet est masqué. Live (SSE) et détail de session inchangés.
- Test : aucune requête de fond < 15 s ni active onglet masqué.

## 2.6.3 — 2026-11-16 — Live : plus de plantage à l'armement d'une trace IMSI (patch)

- Constat Sadok (« This page didn't load » au clic sur Rechercher, IMSI UE-201) : en mode réel, la trace est ARMÉE avant le premier event `ue_info` ; `UeInfo` lisait `ue.tech` / `ue.proof` sur `ue = null` → exception → page entière tombée. Garde `ue?.` + technologie par défaut 5G.
- Le libellé figé « PDU #1 · 5QI 9 · QFI 1 · DNN internet » (ou « Bearer 5 · QCI 9 ») n'est plus affiché qu'en Démo : en réel, aucune valeur inventée.
- Saisie de 14-15 chiffres (ou `imsi-…`) en mode Pseudonyme → bascule automatique sur « IMSI / SUPI ».
- Test `Live : une trace IMSI armée sans aucun message ne fait pas planter la page` (échoue sans le correctif).

## 2.6.2 — 2026-11-16 — Ladder LTE : plus de plantage sur horodatage hors plage (patch)

- Écart ANR2 (déploiement 2.18.9/2.6.1, présent depuis 2.6.0) : le ladder LTE plantait sur une date. `toMs` accepte désormais s / ms / µs / ns et renvoie `null` pour toute valeur hors de la plage de `Date` ; `SessionAnalysis` n'appelle plus `toISOString()` sur une date invalide (« — »).
- Test `toMs : horodatages hors plage`.

## 2.6.1 — 2026-11-16 — Ladder : colonnes dans l'ordre réseau (patch)

- Constat Sadok : le ladder d'une session commençant par du PFCP affichait les colonnes SMF, UPF, gNB, AMF (ordre de première apparition).
- `orderLadderNodes` : ordre canonique UE → gNB/eNB → AMF/MME → SMF/SGW-C/PGW-C → UPF/SGW-U/PGW-U → AUSF/UDM/UDR/PCF/NRF/NSSF/BSF/HSS/PCRF → P/I/S-CSCF → DN ; un nœud inconnu garde son ordre d'apparition, après les connus.
- 3 tests (5G, LTE, nœud inconnu).

## 2.6.0 — 2026-11-15 — Vue « Chaîne E2E 5G » + mapping statuts complet (ANR1 #10 E2E-5G)

Lot 2 de la feuille de route « Trace E2E 5G » (audit #10 6896790347, feu vert #10 6896869321, livre oiran-api 2.17.0 côté back). Expose la chaîne de corrélation complète N2 → SBI → N4 → N3 (+ IMS → RTP si observé) en lecture directe du `correlation_status` produit par oiran-api 2.17.0. Hors périmètre : ni l'onglet Ladder ni les helpers identités partagés ne sont modifiés.

### Nouveau helper `src/lib/polaris-api/e2e-chain.ts`

Fonctions pures, aucun import React, testables isolément :

- `buildE2EChain(rawStatus)` — prend le champ `correlation_status` renvoyé par `/sessions/:id` ou `/sessions/:id/callflow` (string legacy, objet 2.17.0, `null`, `undefined`), retourne la chaîne `{ hops, overall, imsObserved }`. Dérive `overall` localement quand le back ne fournit pas `E2E` (fallback compat ≤ 2.16.0) selon la même règle que `callflow-schema::build_callflow` : `STRONG` si data-plane prouvé, `OPEN` si un hop observé mais pas prouvé, `UNKNOWN` sinon.
- `isObservedStatus(s)` / `isProvenStatus(s)` — invariants explicites : prouvé ⇔ `{EXACT, STRONG}` ; observé ⇔ non-`UNKNOWN` et non-null.
- `formatChainLabel(chain)` — rend la séquence de nœuds séparés par `→` pour affichage compact.

### Nouveau composant `src/components/polaris/analyzer/E2EChainBadge.tsx`

Badge compact. Rend 4 nœuds (N2, SBI, N4, N3) + 2 nœuds optionnels (IMS, RTP) si observés. Chaque flèche porte un badge statut coloré (vert EXACT/STRONG, orange OUVERT/OPEN/POSSIBLE, rouge WEAK/MISSING, gris UNKNOWN). Back-compat : si `correlation_status` est une string legacy, le composant tombe sur un badge simple ; si absent, le composant rend `null`.

### Nettoyage switch `Stat` (`PolarisApp.jsx:59-62`)

- Avant 2.6.0 : la map `{'EXACT':..., 'OUVERT':..., 'OUVERT':...}` avait un doublon, la 2e définition écrasait la 1re → l'orange n'était jamais appliqué.
- Après 2.6.0 : une map complète `STAT_CLASS` hoisted, un seul mapping par clé, couverture `EXACT/STRONG/OUVERT/OPEN/POSSIBLE/UNKNOWN/MISSING/WEAK` + fallback gris pour tout statut non-reconnu.

### Tests (11 unitaires `e2e-chain.test.ts`)

- 3 cas `buildE2EChain` structurels (data-plane complet, IMS observé = 5 hops, hop OPEN dérivé, IMS sans data-plane, chaîne vide).
- 2 cas respect du `E2E` fourni par le back (pas de ré-dérivation).
- 2 cas entrées invalides (null, string) → chaîne UNKNOWN sans throw.
- 2 cas `isObservedStatus` / `isProvenStatus`.
- 2 cas `formatChainLabel` (sequence + fallback).

Test de version `polaris-screens.test.tsx:240` mis à jour à `2.6.0` AVANT lancement des tests (règle user : bump AVANT).

### Preuves (runner devmat, 2026-11-15)

```
$ npx tsc --noEmit
# 0 erreur

$ npx vitest run src/lib/polaris-api/e2e-chain.test.ts
Test Files  1 passed (1)
Tests  11 passed (11)

$ npx vitest run
Test Files  21 passed (21)
Tests  193 passed (193)
# +12 vs 181 en 2.5.0 (+11 e2e-chain + 1 test de version intégré)
```

### Règle « écart déclaré OUVERT » honorée

- Un hop non-observé → statut UNKNOWN affiché explicitement (gris), jamais caché par défaut.
- Un hop observé mais non prouvé → statut OPEN (orange), jamais remonté en vert par hypothèse.
- Un hop prouvé → statut EXACT/STRONG (vert).

### Hors périmètre respecté

- Aucune modif Ladder, Sessions list, Live, KPI, helpers identités.

Bump minor : `p900 2.5.1 → 2.6.0`.

## 2.5.1

- Pagination de la liste des sessions : l'UI ne lisait que la première page
  de `POST /sessions/filter` (25 lignes par défaut). Sur 174 sessions,
  `5g-session-c330d205adafa233` était en page API 2/2 et introuvable
  (ANR1 #10). `fetchAllFilteredSessions` suit `meta.next_cursor` (limit
  100) jusqu'à la dernière page, borné à 50 pages, et garde les identités
  (`keepIdentities`).
## 2.5.0 — 2026-11-15 — Live par IMSI : validation, anti-doublon, lien session enrichi (ANR1 #10 Live-IMSI)

Lot A de la feuille de route « UI tape IMSI → suivre UE en direct » (audit #10 6895079284). Ferme les manques UX identifiés et respecte le hors-périmètre : aucune modif de l'Analyzer (Sessions/Ladder/KPI), aucune modif des helpers d'identité partagés.

### Nouveau module `src/components/polaris/live/live-validation.ts`

Fonctions pures, testables isolément, aucun import React. Expose :

- `LIVE_BUFFER_MAX = 2000` — borne explicite du buffer de pause (parité stricte avec `MAX_EVENTS = 2000` du back `live_trace.rs`).
- `validateLiveIdentity(key_type, raw)` — validation stricte par type avant POST `/live/traces`. Règles : IMSI 14 ou 15 chiffres (strip préfixe `imsi-` et espaces), IMEI 15 ou 16 chiffres, MSISDN E.164, M-TMSI/TMSI 8 hex ou décimal 32-bit, S-TMSI MMEC-M-TMSI, pseudonyme `ue-xxxx` (4 hex). Retourne `{ok, normalized}` ou `{ok:false, reason}`.
- `findExistingTrace(existing, key_type, expectedPseudonym)` — anti-doublon : retourne la trace active si un même `subscriber_pseudonym` est déjà suivi (évite la 2e création au-delà de `MAX_TRACES=10` côté back).
- `buildOpenSessionContext(selected, correlated)` — construit le contexte « ouvrir cette session dans l'Analyzer » à partir de (a) l'event sélectionné `{cap, seq}` dans le Live, (b) la liste des sessions corrélées renvoyée par `GET /live/traces/:id/sessions` (préfère `source="flows"` puis `"capture_manager"`).
- `persistOpenSessionContext(ctx)` / `readOpenSessionContext()` — sérialisation `sessionStorage` sous la clé `polaris-live-open-session-context`. L'Analyzer peut consommer à son mount (hors périmètre 2.5.0, à câbler côté POLARIS devmat dans un lot dédié).
- `encodeSessionHashContext(ctx)` — alternative hash URL (fallback). Non utilisée par le flow actuel mais exportée pour un consommateur ultérieur.

### Câblage dans `LiveModule.tsx`

- `find()` : validation front-first avant POST ; message d'erreur explicite si rejet (ex. « IMSI invalide — 14 ou 15 chiffres (MCC+MNC+MSIN) »). Normalisation (strip espaces, préfixe `imsi-`) avant envoi au back.
- `find()` : fetch préalable `GET /live/traces` pour anti-doublon ; `res.reusedTraceId` renseigné si la trace existe déjà.
- Buffer pause (`buf` state) : toutes les `.slice(-2000)` passent explicitement à `.slice(-LIVE_BUFFER_MAX)` — borne déclarée, parité back assurée.
- Nouvelle ref `lastEventId.current` : tracked à chaque event SSE reçu ; passé en query `?last_event_id=N` sur la prochaine ouverture d'`EventSource` (le browser gère nativement Last-Event-ID sur reconnexion mais pas sur close/reopen avec `withCredentials`). Nécessite oiran-api 2.16.0 qui honore la query.
- Nouveau state `correlatedSessions` : alimenté par `GET /live/traces/:id/sessions` (back 2.16.0), polling 10 s tant que la trace est active.
- Boutons « Décodage complet → », « Preuves → », « Session Explorer → » : passent désormais par `persistOpenSessionContext(buildOpenSessionContext(selM, correlatedSessions))` avant `setPage('sessions')`. Session cible = première session corrélée (préférence `flows`). Fallback comportemental identique à 2.4.4 si aucune corrélation (sessionId=null).

### Tests (26 unitaires, `live-validation.test.ts`)

- 13 cas `validateLiveIdentity` (IMSI valide/invalide, IMEI 15/16, MSISDN E.164, pseudonyme, M-TMSI hex/décimal).
- 4 cas `findExistingTrace` (match exact, match via key_type=pseudonym, miss, null guard).
- 3 cas `buildOpenSessionContext` (context plein, préférence flows, fallback nul).
- 2 cas `encodeSessionHashContext` (sérialisation, fallback).
- 3 cas `persistOpenSessionContext` / `readOpenSessionContext` (round-trip, miss, corruption).
- 1 cas `LIVE_BUFFER_MAX` (parité back = 2000).

Test de version `polaris-screens.test.tsx:240` mis à jour à `2.5.0` AVANT lancement des tests (règle user : bump AVANT).

### Preuves (runner devmat, 2026-11-15)

```
$ npx tsc --noEmit
# 0 erreur

$ npx vitest run src/components/polaris/live/live-validation.test.ts
Test Files  1 passed (1)
Tests  26 passed (26)

$ npx vitest run
Test Files  20 passed (20)
Tests  181 passed (181)
# +26 vs 155 en 2.4.4 ; aucune régression sur les 155 tests existants
```

### Règle Sadok (2026-11-14) respectée

- IMSI en clair uniquement dans l'UI auth (déjà le cas 2.4.4).
- Aucun IMSI logué ni sérialisé : les helpers de validation normalisent des strings mais ne les persistent pas en clair hors requête API ; `sessionStorage` ne contient que des pseudonymes et des session_id opaques.
- Aucun IMSI littéral dans les tests (fixtures : `001010123456789` issu de la PLMN de test 001-01, valeur d'EXEMPLE 3GPP).

Bump minor : `p900 2.4.4 → 2.5.0`.

## 2.4.4

- Corrige le FAIL ANR1 #10 6894872305 : la colonne IMSI/SUPI affichait
  « masqué » alors qu'oiran-api 2.15.3 servait l'IMSI. Le client
  redactait toute la réponse de la liste. Règle Sadok (IMSI en clair dans
  l'UI authentifiée) : `/sessions` et `/sessions/filter` passent par
  `redactKeepingIdentities`, qui garde le sous-objet `identities` intact
  et continue de masquer tout autre champ d'identité.

## 2.4.3

- Corrige le FAIL ANR1 de 2.4.2 (#10 6894043874) : pendant le chargement,
  le compteur de la barre d'outils affichait encore « 0 message » à côté de
  « Chargement du déroulé de la session… ». Il affiche « chargement… »
  tant qu'aucun message n'est reçu.

## 2.4.2

- Corrige le FAIL ANR1 de 2.4.1 (#10 6893957081) :
  - l'état de chargement du ladder ne s'affichait jamais :
    `useSessionBundle()` renvoie toujours un `detail` (avec `msgs: []`
    avant les données), donc `!bundle.detail` restait faux. Condition
    corrigée : requête en cours ET aucun message encore reçu ;
  - le test « Settings reads every lab component and UI package
    version » attendait encore 2.4.0 (tests lancés avant le bump).

## 2.4.1

- Ladder : pendant le chargement du déroulé (`/sessions/:id/callflow` ou
  `/events` en cours), le panneau affiche « Chargement du déroulé de la
  session… » au lieu de « 0 message · Aucun message visible ». Avant, la
  session sélectionnée semblait vide tant que la réponse n'était pas
  arrivée (capture Sadok 15/11 11:42).
- Liste des sessions : les cellules d'identité non encore chargées
  affichent « — » (infobulle « Identité chargée à l'ouverture de la
  session ») au lieu du texte « ouvrir la session » répété sur 6 colonnes.

## 2.4.0

- N1 : les 6 colonnes identity de « Toutes les sessions » (IMSI/SUPI, TMSI/GUTI, S-TMSI, M-TMSI, IMEI(SV)/PEI, MSISDN/GPSI) lisent désormais directement le champ `r.identities` fourni par `/api/v1/sessions` depuis `oiran-api 2.15.0`. Plus besoin d'ouvrir la session pour voir les identités. L'`identityMap` détaillée (chargée via `/sessions/:id/identities` avec `_proof`) reste prioritaire quand elle est présente, pour exposer les preuves `+N` sur la session ouverte.
- Cellule identity (`PolarisApp.jsx:244`) : distinction stricte entre `r.identities === undefined` (pas encore chargé → « ouvrir la session ») et `r.identities === null` ou `{imsi: null, …}` (observé mais vide → « non observé »). La règle Sadok « valeur absente → non observé » est encodée dans la cellule, pas dans l'adaptateur.
- N3 : correction du bug « Aucun message visible » dans le Ladder quand `/api/v1/sessions/:id/callflow` renvoie `nodes: []` (cas prod `5g-session-c330d205adafa233`, 21 events pourtant présents). `toLegacyCallflow` (`adapters.ts:11`) acceptait un array vide comme `nodes` explicites, laissant le Ladder sans colonnes. Le repli sur la dérivation depuis `source/destination_participant` des events est maintenant pris dès que `body['nodes']` est **absent OU vide**. 2 nouveaux tests unitaires dans `adapters.test.ts` reproduisent la payload réelle ANR1 pour verrouiller la régression.

## 2.3.2

- Colonne « Numéro » : correction du fallback quand `anchor_capture_id` et `first_packet_number` sont absents du payload /api/v1/sessions (cas prod mesuré sur `5g-session-c330d205adafa233`, ANR1 #10 6884587508). L'adaptateur `toLegacySession` passe `null`/`undefined` dans `available()` qui renvoie le tiret long `'—'` (U+2014) ; l'ancien test en 2.2.7 (`r.cap!=null && r.seq!=null`) acceptait donc la string `'—'` et produisait le rendu `c— · —`. Le fallback traite désormais `'—'`, `''` et `null` comme équivalents absents, puis se replie sur `session_id`, puis `#<id>`. Logique extraite en pure helper testable `sessionNumberLabel(row)` dans `analysis.ts`.
- 7 nouveaux tests unitaires `sessionNumberLabel` reproduisant le cas prod ANR1 : cap/seq réels, cap/seq = `'—'`, cap = réel mais seq = `'—'`, null, session_id manquant, id manquant, string vide.

## 2.3.1

- Colonne « Durée » de « Toutes les sessions » : largeur par défaut 76 → 112 px. L'ancienne largeur ne laissait pas la place à l'en-tête « Durée » ni aux valeurs typiques « 1 min 23 s » ; l'utilisateur voyait « …e » (en-tête) et « …min… » (valeurs). Le wrapper truncate CSS de 2.3.0 reste en place : la troncature, si elle survient, se fait désormais proprement à droite avec le texte complet en `title` au survol. Largeurs stockées dans localStorage non affectées (seule la valeur par défaut change).
- Audit N3 (ladder « 0 message »/« Aucun message visible ») : déclaré OUVERT dans le commentaire #10 associé. Cause probable identifiée côté UI (`PolarisApp.jsx:329` — filtre `hidden` + `inCollapsed`) mais le filtre est initialisé vide (`PolarisApp.jsx:431`, `useEffect:436`). Cause plus probable : `d.msgs` lui-même vide pour la session sélectionnée. Requête de preuve demandée à ANR1 : `curl /api/v1/sessions/<sid>/events` sans filtre d'interface + `curl /api/v1/sessions/<sid>/procedures`.

## 2.3.0

- Analyzer « Toutes les sessions » : libellé « Procédure » n'est plus coupé au milieu dans la grille — la cellule porte maintenant un `<span className="block truncate w-full">` qui active réellement `text-overflow: ellipsis` dans une `<td>`. Troncature uniquement à droite, texte complet exposé en `title` natif au survol (défaut D2, pas de troncature backend mesurée, confirmée par le payload ANR1 #10 6883006379).
- Décodage d'événement : `DecodeTree` normalise désormais le format array `[{name, value}, …]` renvoyé par l'API (notamment PFCP `decoded_ie_tree`) en objet `{name: value, …}` avant le rendu. Les IE PFCP affichent « Node ID: node_id_ipv4=10.77.23.13 », « F-SEID: f_seid=0x314, … » au lieu du rendu brut « 0 {6} … 11 {6} ». Les doublons de noms (plusieurs `Created PDR/PDR ID`) sont dédoublonnés en `name`, `name (2)`, `name (3)` (défaut D5).
- `src/lib/polaris-api/client.ts` : 3 erreurs TypeScript préexistantes sous `exactOptionalPropertyTypes: true` corrigées — `signal` n'est plus présent dans l'objet item quand il est `undefined`, et `fetcher.mock.calls[4]?.[0]` est typé pour supporter l'indexation sur tuple.
- Option B des 6 défauts du 14/11 18:32 côté UI. Les fixes backend `oiran-api 2.15.0` (D3 backend identités dans /sessions, D4 champ clear-text SUPI null-scheme + IMSI EPS sous auth UI, D6 corrélation PFCP Request type 50 par `pfcp_sequence`) sont dans le dépôt `Sadok2512/OIRAN-POLARIS` branche `feat/oiran-api-2.15.0-identities-pfcp`.

## 2.2.7

- Analyzer « Toutes les sessions » : correction de la colonne « Numéro » qui affichait `c– · –` quand les champs `cap`/`seq` n'étaient pas renseignés — repli désormais sur `session_id` puis `#<id>` (défaut D1 lot 14/11 18:32). Colonne « Abonné » : si `r.subscriber_imsi` est déjà présent sur la row (API /sessions), on l'affiche sans attendre que l'utilisateur ouvre la session — « ouvrir la session » reste seulement quand aucune valeur n'est connue (fix D3 UI partiel, D3 backend suivra via API 2.15.0). Défauts D2/D4/D5/D6 déclarés OUVERT en attente de payloads ANR1 (cf. commentaire #10).

## 2.2.6

- Ladder : libellé procédure de la colonne de gauche étendu de 7 à 14 caractères et exposé en entier via un `<title>` SVG (tooltip au survol). Même traitement pour le badge d'interface (title = valeur complète). « UE Regi » / « PFCP Se » restent lisibles au survol ; aucune refonte du gabarit.
- API 2.14.9 (lot analyzer) : patcher à la lecture étendu à NGAP / NAS-5GMM / NAS-5GSM — l'UI reçoit maintenant `InitialUEMessage · Registration Request` au lieu de `Registration Request` isolé. L'adaptateur `message_name` est agnostique (déjà `str(e.message_name)`), aucun changement UI nécessaire.

## 2.2.5

- La colonne et la fiche de session « AMF/MME » lisent désormais le nouveau champ `core_node` publié par l'API OIRAN 2.14.4 (ANR2 ladder écart 4) ; repli automatique sur `serving_node` pour les backends 2.14.3 et antérieurs.
- La colonne « gNB/eNB » lit `serving_ran_node` en priorité (même repli).
- Aucune autre modification visuelle : l'Analyzer et la fiche de session ne sont pas redessinés.

## 2.2.4

- L'Analyzer ne précharge plus le callflow de chaque session : seuls les cinq détails de la session ouverte sont prioritaires, et les identités sont chargées paresseusement pour cette session.
- Le client limite les lectures API à quatre requêtes simultanées, accorde 60 secondes aux détails et aux identités, et conserve le délai de 8 secondes uniquement pour les contrôles de santé.
- Une navigation annulée ne produit plus d'erreur ; les échecs visibles distinguent désormais un délai dépassé, une erreur réseau et le statut HTTP réel au lieu d'afficher « HTTP 0 ».
- Le bandeau de connexion consulte la santé de POLARIS Control via `/polaris-api/v1/health`, et non la santé de l'API OIRAN utilisée par l'Analyzer.

## 2.2.3

- L’interface ne consulte plus le rôle pour afficher, masquer ou désactiver une action : capture, téléchargement PCAP, identités, dissection et gestion des sondes sont directement disponibles.
- Le garde local `canCapture` et les permissions dérivées de `/auth/me` sont supprimés ; le serveur reste seul responsable d’accepter ou de refuser une requête.
- Une réponse HTTP 403 produit le message en ligne neutre « Action refusée par le serveur (HTTP 403) », sans alerte navigateur liée au rôle.

## 2.2.2

- Le proxy active `P900_OPEN_ACCESS=1` par défaut et injecte le jeton operator côté serveur pour toutes les requêtes HTTP, SSE et upgrade, sans demander d’authentification Basic au navigateur.
- Les identités observées, Live Trace, la dissection et les actions de capture sont directement accessibles ; l’interface ne présente plus de connexion, de rôle utilisateur ni de réglage de mot de passe.
- L’accès fermé optionnel ne produit plus de challenge Basic : une requête restreinte est refusée avec HTTP 403.
- « Dashboard » quitte le menu du haut : la page des requêtes (recherche, modèles, requêtes enregistrées) s'ouvre désormais dans l'onglet **Dashboard** de KPI, entre KPI Builder et Anomalies, y compris hors mode Démo.
- Le menu du haut affiche Accueil · Analyzer · KPI · Live ; l'ancienne bibliothèque de dashboards de démo et l'action « + Dashboard » du catalogue sont retirées, l'onglet affichant la page déplacée.
- Les liens `#templates` et l'action « Ouvrir un template » de l'accueil ouvrent KPI → Dashboard ; le module « templates » disparaît de la visibilité des modules.

## 2.2.1

- Le rôle operator authentifié affiche sans masque les identités observées IMSI/SUPI, TMSI/GUTI, S-TMSI, M-TMSI, IMEI(SV)/PEI et MSISDN/GPSI dans la liste des sessions, le Call Flow, le détail, le Parcours abonné et Live Trace ; une identité absente affiche « non observé ».
- La liste charge `/sessions/:id/identities` uniquement pour les sessions de la page visible, faute de route d'identités en lot. La recherche et le tri globaux par identité restent donc limités à cette page.
- Le viewer affiche « connexion requise » et ne déclenche aucune requête vers les routes operator. Les réponses claires restent acceptées uniquement avec l'enveloppe serveur `identity_access=operator` et après authentification Basic du proxy.
- Les arbres de décodage operator et la dissection complète conservent les valeurs claires sans masque ni troncature ; les alias 4G/5G sont normalisés dans un adaptateur commun.

## 2.2.0

- Le proxy n'injecte un jeton operator qu'après une authentification Basic réussie ; les lectures publiques restent viewer, les écritures publiques sont refusées et les routes d'identité, de dissection, de Live Trace et d'audit exigent Basic, y compris lors d'un upgrade.
- Le mode réel masque les contrôles sans route OIRAN (utilisateurs, rôles, cycle de vie et mise à jour des sondes, changement de mot de passe et regroupement) au lieu d'afficher des erreurs 404.
- Le catalogue KPI réel est limité aux mesures `kpi.probe.*`, Traffic et les fonctions KPI synthétiques restent en démo avec leur libellé, et la géolocalisation réelle n'invente aucune donnée.
- L'audit Administration indique sa source operator et présente proprement le statut 401 lorsque Basic manque.

- Version applicative POLARIS unifiée à `2.2.0` dans les métadonnées du paquet, l'écran À propos et le pied de page.
- L'en-tête et le pied de page affichent uniquement la version produit `POLARIS 2.2.0`; les versions techniques du backend restent consultables dans « À propos ».
- Synchronisation avec la branche `main` courante, en conservant le câblage operator des identités et Live Trace.
- Le proxy accepte désormais la désactivation explicite de l'authentification Basic avec `P900_BASIC_AUTH_ENABLED=0`; l'injection des jetons backend reste exclusivement côté serveur.

## 0.18.0

- Live Trace raccordé aux traces OIRAN 2.14.0 et au flux SSE reprenable : recherche armée, messages, débit, informations UE, pause avec tampon client et marqueurs.
- Analyzer operator raccordé au coffre OIRAN 2.12.0 : IMSI, TMSI, S-TMSI, M-TMSI, IMEI et MSISDN avec preuves paquet ; ces colonnes restent absentes pour viewer.
- Authentification Basic du proxy 8091, jeton operator injecté côté serveur, SSE sans compression ni mise en tampon et décodage complet `tshark -V` par paquet.
- Harmonisation des interfaces : chaque famille d'interface a une couleur unique (N2/S1-MME bleu, N3/S1-U vert, N4/S11/S5-C/S5 ambre, SBI/S6a/Sxab violet, IMS rose, N6 turquoise, autre gris) et apparaît en badge compact dans la liste des sondes, la fiche sonde, l'onglet Live Capture et les formulaires d'enregistrement / d'édition.
- La disponibilité (verte, rouge, grise ou orange) et l'état du processus dumpcap (actif, inactif, démarrage, arrêt, inconnu) restent indépendants de la couleur de l'interface ; le trafic réellement vu est affiché à part de l'état du processus.
- Les valeurs techniques (source de capture, filtre BPF, PID, débit, segment) passent en monospace avec infobulle ; une mesure manquante reste « — » et n'est jamais remplacée par zéro, la courbe 15 min n'affiche que des échantillons réellement mesurés.
- Règles et couleurs centralisées dans `src/lib/polaris-ui/interfaceColors.ts` et `src/components/polaris/ui/InterfaceBadge.tsx` ; le ladder de l'Analyzer et la démo live utilisent la même table.

## 0.17.1

- Retour arrière du thème bleu nuit : l'application retrouve son thème clair tel qu'il était avant la 0.17.0 (fond, cartes, tableaux, ladder, panneau JSON, pages d'erreur).
- Le raccordement du Parcours abonné (0.17.0) est conservé tel quel.

## 0.17.0

- Le Parcours abonné est raccordé aux routes OIRAN 2.13.0 : frise Abonné → Contextes UE → Sessions PDN/PDU → Procédures, liens `EXACT` ou `OUVERT`, et chaîne TMSI ordonnée par références paquet.
- La colonne Abonné affiche `subscriber_pseudonym` et le badge `subscriber_session_count`; le tableau peut grouper les sessions par abonné et la fiche expose les sessions précédente/suivante.
- La recherche d'identité et les valeurs en clair restent limitées au rôle operator via les routes `/identities` existantes. Le viewer ne reçoit et n'affiche que des pseudonymes.
- Les événements et sessions conservent l'ordre de l'API ; aucun lien n'est inféré depuis l'heure, la cellule, l'IMEI ou l'adresse IP.

## 0.16.0

- Formulaire de sonde unifié : la création et l'édition partagent le même composant `ProbeForm` (mêmes dimensions, même typographie, même aperçu de charge utile, mêmes boutons).
- Fenêtre élargie à 1040 px (95vw max, 90vh max) : en-tête et pied fixes, le contenu est la seule zone qui défile.
- Interfaces de capture : table compacte avec en-têtes de colonnes — Interface, Rôle de capture, Protocole, Filtre BPF, Retirer — au lieu de lignes de formulaire empilées.
- Correction mapping des rôles : un rôle renvoyé par le serveur hors de l'énumération `N2 / N3 / N4 / S1 / N6` (S6a, S1-MME, S11, S5-C…) n'est plus réécrit en `N2`. Il est conservé tel quel, renvoyé tel quel, et signalé dans la ligne.
- Aperçu de charge utile : panneau sombre type éditeur de code, toujours visible et déplié, coloration syntaxique JSON, bouton Copier JSON, hauteur 220–350 px avec défilement interne.
- Validation : message sous le champ concerné, bordure rouge, résumé compact quand plusieurs champs sont en cause, et explication de l'action verrouillée dans le pied.

## 0.15.1

- Fiche sonde (Administration → Node Manager) : « Interfaces et points de capture » n'est plus un onglet, la table s'affiche directement sous « Identité et état » et « Télémétrie de la sonde » dans l'onglet Général.
- Les onglets de la fiche deviennent Général, Live Capture, Stockage et ingestion, Actions.

## 0.15.0

- Node Manager : la colonne « Détails » devient un menu `⋯` avec Détails, Modifier, Mettre à jour le logiciel et Supprimer.
- Édition : formulaire complet de la sonde (type, nom, serveur/namespace, adresse de gestion, site) et gestion `+ / −` des interfaces, rôles et filtres BPF; sauvegarde via `PUT /probes/{id}`.
- Suppression : confirmation tapée obligatoire et conservation explicite des segments, via `DELETE /probes/{id}`.
- Mise à jour logicielle : version cible et confirmation tapée, via `POST /probes/{id}/software-update`, stratégie rolling et capture préservée.
- Les actions échouent fermées sans permissions `probes.update`, `probes.delete` ou `probes.software_update`; aucun succès ni changement local n'est inventé quand le backend ne publie pas encore ces contrats.

## 0.14.0

- Node Manager : ajout du dialogue « Register probe » réellement raccordé à `POST /api/v1/probes`; l'identifiant est normalisé automatiquement et le payload suit exactement le contrat OIRAN (casse, champs requis et rôles d'interface).
- Autorisation : l'envoi reste fermé tant que `/auth/me` ne confirme pas `operator` ou `administrator` avec la permission `probes.create`; une erreur HTTP est affichée sans faux succès.
- Proxy : le jeton OIRAN reste côté serveur et la preuve `x-csrf-token` est dérivée côté proxy pour les mutations; tout en-tête d'autorisation ou de preuve fourni par le navigateur est remplacé.
- Tests : génération/validation du payload, mutation UI et dérivation CSRF couvertes par Vitest.

## 0.13.0

- Probe Manager : la page principale n'affiche plus que la liste des sondes enregistrées; un clic sur une sonde ouvre une fiche dédiée.
- Fiche sonde : onglets Général (identité, état, cycle de vie, état de capture, CPU/RAM/disque), Live Capture, Interfaces et points de capture, Stockage et ingestion, Actions — plus un retour explicite vers la liste.
- Capture live : la table « Capture live · interfaces » quitte la page principale pour la fiche de la sonde sélectionnée; les interfaces de `/probes/{id}/interfaces` sont fusionnées avec `/interfaces` et la disponibilité vient de `/interfaces/runtime`, sans masquer de ligne.
- Modes : `/probes`, `/interfaces` et `/interfaces/runtime` sont servis en démo; la démo n'expose que la disponibilité des interfaces, aucun débit n'est inventé.

## 0.12.0

- Administration : Node Manager alimenté par les valeurs réelles de `/probes`, `/version`, `/metrics` et `/storage/safety`, avec états, ressources, seuils disque et dernier contact.
- Capture live : inventaire par interface rafraîchi toutes les 5 s, processus/segment/rotation/filtre/source lorsque le backend les expose, mini-courbes navigateur sur 15 minutes et même source `/metrics` que la pastille LIVE.
- Interfaces : formulaires operator pour ajouter, modifier, supprimer et restaurer une configuration; confirmation tapée avant redémarrage ciblé et erreurs backend rendues sans faux succès.
- Network Topology : copie du rendu Simulator 5G/LTE alimentée par `/polaris-api/v1/lab`, `/nodes` et `/ues`, avec zoom, sélection, détails et pastilles de capture issues d'OIRAN.
- Proxy : relais même origine distincts OIRAN/POLARIS et injection optionnelle de jetons uniquement côté serveur; aucun secret n'est envoyé au navigateur ni versionné.
- Audit Log : les mutations d'interface attendent une trace serveur avant de rapporter le succès; aucun événement n'est fabriqué côté UI.

## 0.11.0

- Parcours abonné (écrans prêts, données OIRAN 2.13.0 à venir) : colonne « Abonné » avec badge « N sessions », option « Grouper par abonné » (menu ⋯ du tableau), bloc « Autres sessions de cet abonné », onglet « Parcours abonné » (frise ordonnée (capture_id, seq), procédures en couleur, liens EXACT pleins / OUVERT pointillés avec raison, liste TMSI, identités via le coffre pour operator, recherche IMSI/TMSI/IMEI/MSISDN).
- Routes consommées : `/subscribers/{p}/journey`, `/subscribers/{p}/tmsi`, `/sessions/{id}/identities`, `/identities?q=`. Absentes → « Non disponible : backend à venir » avec l'appel et le statut. Aucun lien « probable » affiché.

## 0.10.1

- Résultat de session calculé depuis les procédures observées : FAILED si une a échoué, sinon PARTIAL si une est partielle, sinon SUCCESS ; UNKNOWN seulement sans procédure (`state` HISTORICAL_CONTEXT ne porte pas de résultat).
- Décodage : affiche l'appel qui échoue (`GET /api/v1/events/{id}` → HTTP 404 · EVENT_NOT_FOUND) et l'arbre `decoded_ie_tree` fourni par le callflow. Défaut OIRAN constaté : les event_id publiés par `/callflow` ne sont pas résolvables par `/events/{id}`.
- Durées (session et procédures) = fin − début uniquement si tous les événements partagent le même capture_id, sinon « multi-capture ».
- Arrière-plan (Background / Lifecycle) séparé de la chronologie et exclu du Début/Fin/durée.
- UE « UNKNOWN » affiché « — ».

## Unreleased
- Analyzer : le menu `⋯` des sessions permet de gérer les colonnes avec des cases persistantes regroupées par protocole, de tout réafficher et de réinitialiser largeur et visibilité.

## 0.10.0 — Analyzer refactor
- Sessions table: 12 key columns (Numéro, Début UTC, IMSI masqué, Session ID, Résultat, Cause, Interfaces, PDU Session, Durée, Cellule, AMF/MME, gNB/eNB) plus existing ones; resizable, sortable, frozen first column, search, tooltips; SUCCESS/FAILED/PARTIAL/UNKNOWN badges.
- Four-panel layout: Sessions (25 %), Ladder, Décodage, new Analyse sessions; all resizable, double-click restores, Décodage/Analyse hideable.
- Ladder: timestamp, interface and sequence per message, zoom/fit, optional timers.
- Décodage: real decoded tree with expand/collapse all, field search, copy; UE info; technical metadata folded.
- Analyse sessions: summary, chronology, proven failures (click to jump to message), session KPIs (N/A when not provided).

## 0.9.3
- Analyzer : action directe « Afficher toutes les sessions », alimentée par une requête API sans filtre et ouverte dans un onglet de résultats.
- `capture · seq` utilise `anchor_capture_id` et `first_packet_number` lorsqu'ils sont fournis, sinon le premier événement du callflow dans l'ordre API (`capture_id`, `packet_references[0].packet_number`).
- Les groupes de procédure du ladder utilisent une clé React unique composée de `procedure_group` et du premier `event_id`.
- Tests de contrat ajoutés pour le repli d'ancre et les groupes de procédure répétés.

## 0.9.2
- Accueil et pages de contenu élargis progressivement à 1400 px dès 1600 px de viewport, puis 1600 px dès 1920 px, sans modifier Analyzer, Live ni KPI.
- Taille de texte racine fluide de 16 à 17 px pour conserver une lecture confortable sur les grands écrans.
- Barre supérieure enrichie avec la version POLARIS/UI réelle et son détail de composants, sans valeur de version codée en dur.
- État LIVE issu de `/metrics` toutes les 10 secondes : LIVE, BLOQUÉ, RETARD, HORS LIGNE ou DÉMO, avec animation accessible et accès direct au module Live.

## 0.9.1
- Adaptateur sessions aligné sur les champs réels `session_id`, `ue_pseudonym`, `state`, `technology`, `procedure` et `decode_completeness`; aucun identifiant de remplacement n'est fabriqué.
- Ladder alimenté par `message_name`, les participants, statuts, groupes de procédure, références paquet et arbre IE réels, dans l'ordre exact renvoyé par l'API.
- Corrélations lues depuis `edges` avec `confidence`/`evidence_type`, `rule_id`, `matching_identifiers` et `matched_rules`; seuls EXACT et OUVERT sont affichés.
- Pied de page et Paramètres alignés sur le contrat détaillé de `/version`; champs absents rendus par `—`.
- Ancre de session affichée depuis `anchor_capture_id` et `first_packet_number`; l'ordre du ladder reste celui de l'API.
- Hors Démo, aucun onglet issu des données de démonstration ne subsiste; un détail en échec indique son endpoint et son statut HTTP.
- Tests Vitest de contrat construits sur les noms de champs observés par ANR1, sans identité abonné en clair.

## 0.9.0
- Couche REST POLARIS typée en même origine : enveloppes, erreurs, confidentialité et hooks TanStack Query par ressource.
- Accueil, rôle en lecture seule, versions, sessions, ladder, preuves et Probe Manager raccordés sans refonte visuelle.
- Données de démonstration isolées et signalées; Démo désactivée par défaut, aucune substitution automatique après une erreur réseau.
- Fonctions sans endpoint explicitement indisponibles; Trafic masqué par défaut, identités toujours masquées, actions de capture operator avec confirmation et coordination.
- Version UI depuis package.json, requêtes enregistrées locales à ce navigateur, documentation des raccordements partiels et tests client/adaptateur/écrans.

## 0.8.1
- Analyzer : « Annuler » sur une nouvelle requête (onglet vierge ou ouvert depuis un modèle) ferme cet onglet et ramène à la page Requêtes ; les autres onglets restent ouverts.
- « Annuler » sur une requête déjà exécutée revient aux résultats de l'onglet, sans le fermer.

## 0.8.0
- Analyzer : « + Nouvelle requête » ouvre un vrai onglet de travail (Gabarit, Portée, Conditions ET/OU/≠, Regrouper par, Actions) ; la page Requêtes devient un espace de consultation (recherche, filtres Toutes/Favoris/Partagées, modèles, requêtes enregistrées).
- Modèles et requêtes enregistrées s'ouvrent dans un nouvel onglet ; indicateur de modifications non enregistrées et confirmation avant fermeture.

## 0.7.0
- Onglets de travail réels : ils restent ouverts quand on lance une requête ou quand on revient à « Requêtes » ; seul le × de l'onglet le ferme.
- Chaque onglet conserve ses conditions, sa sélection et son filtre d'UE (Session / Comparaison / Trace).
- Lancer une requête ouvre un nouvel onglet ; si un onglet porte exactement les mêmes conditions, il est réactivé au lieu d'être dupliqué.
- « Modifier la requête » édite l'onglet actif sans en créer de doublon ; « + » et « Nouvelle analyse » ouvrent un onglet de requête vierge ; un onglet non modifié garde son nom.
- Barre d'onglets visible aussi sur l'écran Requêtes, défilement horizontal si beaucoup d'onglets, libellés traduits (EN).

## 0.6.0
- Live Trace refondu : recherche IMSI/SUPI (operator, saisie masquée, empreinte journalisée, jamais persistée), pseudonyme, GUTI/TMSI, cellule, run ; statuts Trouvé / Non trouvé / À prouver / Invalide.
- Signalisation en deux modes Flèches (ladder 5G/LTE) et Lignes (tableau), mêmes événements et filtres, sélection synchronisée, décodage + preuves, export CSV (operator).
- Panneau UE Info (identité, radio, cœur, état UE) remplace Identity Chain ; chaque valeur porte sa preuve (seq) ou « Non disponible ».
- UE Procedure Updates dérivées des messages observés.
- Throughput UL/DL agrandi : fenêtres 1/5/15/30 min, légende interactive, min/max/moy, tooltip, zoom par sélection, plein écran.
- Barre de compteurs compacte, panneaux redimensionnables/repliables, préférences conservées, pause sans perte.

## 0.5.0
- Refonte du module KPI : onglets Catalogue KPI, KPI Builder, Dashboards, Anomalies.
- Arbre SYSTEM / PUBLIC / PRIVATE repliable, recherche, filtres techno/propriétaire, favoris, duplication, ajout à un dashboard, panneau redimensionnable.
- KPI Builder en 5 étapes (règles ET/OU/NON, agrégation, dédup, invariants, dimensions, prévisualisation, publication SemVer + CHANGELOG).
- Dashboards : bibliothèque, 4 dashboards SYSTEM, éditeur grille 12 colonnes (déplacer/redimensionner), 13 types de widgets avec compatibilité, filtres globaux, export CSV/JSON.
- Anomalies : liste filtrable, détail, historique, fermeture avec justification + preuve.
- Interrupteur « Démo » désactivé par défaut : états vides explicites sans OIRAN.
- Persistance locale (navigateur) ; droits viewer/operator appliqués côté interface uniquement.

## 0.4.0
- Module KPI & Anomalies activé : carte Home sans « Bientôt », page dédiée (#kpi).
- Catalogue KPI (Annexe B) avec santé sonde en premier : dumpcap, segments ignorés, retard d'import, disque, puis procédures 5G/4G, N4, erreurs S6a/SBI, latence intra-capture, liens EXACT.
- Fiche KPI versionnée (SemVer) : formule, événements sources, dimensions, unité, dédup, invariant, requête générée toujours affichable.
- Dataviews Séries / Heatmap causes × temps / Top-N avec granularités 1 min / 15 min / 1 h / 1 j ; aucun chiffre sans OIRAN (« — », fraîcheur jamais verte).
- Anomalies N1 (règles et invariants) et N2 (nouveauté) avec statuts OUVERT / FERMÉ.

## 0.3.0
- Analyzer aligné sur l'accueil : couleur d'accent sur sélection, onglets et focus.
- Séparateur déplaçable tableau / ladder (double-clic pour réinitialiser), tableau masquable, ladder plein écran (F, Échap).
- Ladder : largeur adaptative, libellés tronqués avec détail au survol, filtre par interface, procédures repliables, navigation ↑/↓, causes d'échec affichées à part.
- Panneau droit redimensionnable et masquable ; onglet actif et disposition conservés.
- Lentille de clé (TEID, SEID, IDs…) distincte de la lentille de cause (NAS, NGAP, PFCP, HTTP, Diameter).
- Barre de filtres simplifiée : Colonnes et Exporter regroupés dans le menu « ⋯ ».
- Ordre canonique des messages inchangé ; aucune donnée modifiée.

## 0.2.0
- Page d'accueil refaite : en-tête, action principale « Nouvelle analyse », actions rapides, cinq cartes modules, activité récente, état de la plateforme.
- Aucune donnée fictive sur l'accueil : l'état plateforme affiche « — » tant que le service OIRAN n'est pas connecté.
- Onglet « Templates » dans la navigation, bouton Notifications.
- Paramètres : version, mot de passe, couleur d'accent (Bleu, Noir, Vert).

## 0.1.0
- Maquette initiale POLARIS Analyzer.

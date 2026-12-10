# KPI depuis le Request Builder (Afficher le KPI / Enregistrer comme KPI)
- [x] Règle requête → définition KPI : uniquement ce que l'Analyzer stocke, blocage expliqué sinon.
- [x] Dialogue « Enregistrer comme KPI » (nom, description, visibilité, technologie en lecture seule), enregistrement sur le lab et liste rafraîchie.
- [x] Vue graphique dédiée « Afficher le KPI » : graphique vide, réglages à droite, calcul au premier OK puis Appliquer.
- [ ] Champs `technology`, `category`, `query` : en attente des noms exacts d'une version Analyzer ultérieure.
- [ ] Essai sur le lab connecté avec des données LTE et NR réelles, et persistance après rechargement.

# Sessions — gestion des colonnes (2.11.2)
- [x] Fenêtre « Colonnes » compacte : recherche, actions rapides, ordre par glisser-déposer, colonnes personnalisées avec menu.
- [x] Dialogue « Ajouter une colonne d'attribut » avec le sélecteur du Query Builder, nom, occurrence, format et position.
- [x] Configuration par onglet de requête ; contrôles navigateur sur réponses simulées (1366 × 768, 1269 × 676, clair/sombre, français/anglais).
- [ ] Tri et filtre globaux des colonnes personnalisées, liste complète des valeurs distinctes, export : en attente du serveur (valeurs servies pour la page affichée seulement).
- [ ] Conserver la configuration des colonnes dans une requête enregistrée sur le lab : le lab n'enregistre que le filtre.
- [ ] Vérifier sur le lab connecté : première/dernière occurrence par POST /sessions/columns, masquage des identités, performances sur gros résultats.

# Sessions — catalogue et causes de libération
- [x] Catalogue : 30 s par appel, deux essais maximum, première erreur visible et cache conservé pendant l’actualisation ; états initial et vide distincts.
- [x] Cause : repli sur release_cause et badges normal/échec ; 29 tests ciblés réussis et contrôle navigateur sur réponses simulées (lab connecté non vérifié).

# Maintien de la session
- [x] Remember me: retain opted-in username and checkbox locally; never store passwords or change lab session expiry.
- [x] Conserver le compte affiché lors d’une coupure temporaire de vérification, sans masquer une expiration confirmée.
- [x] Tester la règle, supprimer la boucle de vérification et vérifier les deux cas dans l’aperçu (26 tests ; captures navigateur, aucune erreur).

# JSON des formulaires de sondes
- [x] Intégrer le JSON au défilement du formulaire et ajouter un bouton clair/sombre limité à son fond.
- [x] Vérifier le défilement et le changement de fond à l’écran avec des réponses de test, puis les actions existantes (3 tests réussis).

# POLARIS API wiring
- [x] Add typed client, resource hooks and isolated demo fixtures.
- [x] Connect existing screens; remove fabricated live values and editable roles.
- [x] Document supported/partial endpoints, feature flags and limitations.
- [x] Run client, adapter, screen tests and browser checks.
- [x] Harmonize interface presentation: shared badge, availability, capture-state and metric pieces.
# Accueil pro — 2.10.20
- [x] Alléger le filigrane et rendre toute la navigation accessible sans défilement.
- [x] Corriger stock, état et activité de capture sans inventer de données (taille/plafond non servis : « — »).
- [x] Harmoniser les libellés et réaligner le verrou npm sans changer de dépendances déclarées.
- [x] Mettre à jour version, changelog et coordination ; tester et vérifier à l’écran.
- [x] Simplifier l’en-tête selon la dernière demande : retirer Réglages, Sondes et Retard ; garder l’état Live clignotant.
# Résumé des requêtes — 2.10.21
- [x] Afficher le périmètre, la période et les conditions avant exécution sans modifier la requête.
- [x] Vérifier les tests et le parcours réel à l’écran (78 tests ; 1188 × 724 et 390 × 844 ; le lab retourne actuellement une liste vide).
# Activité quotidienne — 2.10.22
- [x] Présenter les événements UE (choix confirmé) sur sept jours en barres, avec valeurs manquantes distinctes de zéro.
- [x] Tester les règles et vérifier l’Accueil sur ordinateur et téléphone (83 tests ; 1188 × 724 et 390 × 844).
- [ ] Totaux journaliers réels : en attente du serveur, aucun historique quotidien servi par /metrics ou /health.
# Actions de bibliothèque — 2.10.23
- [x] Ajouter Modifier aux modèles et alléger le bouton Exécuter.
- [x] Vérifier modification et exécution dans la bibliothèque (copie système, résumé mis à jour, résultats du lab).
# Identité KPI et Dashboards
- [x] Harmoniser typographie, turquoise, arborescences et panneaux sans modifier les contrats serveur.
- [x] Vérifier les parcours réels et livrer captures avant/après 1920 × 1080 (77 tests ; recherche, sélection, repli, redimensionnement et ouverture d’un dashboard du lab).
- [x] Comparer avec la capture fournie : dossiers fins, guides, lignes de 36 px, sélection turquoise, unités alignées ; seules les définitions disponibles sont affichées.
- [ ] Multi-KPI, axes et styles avancés : en attente de l’extension serveur précédemment demandée.

# Refonte Live Trace
- [x] Examiner les capacités existantes sans changer le serveur ni les permissions.
- [x] Construire deux panneaux pleine hauteur, séparateur persistant et onglets UE Info / Procédures / KPI Live.
- [x] Déplacer les débits UE disponibles dans KPI Live, préserver acquisition, sélection et historique.
- [x] Vérifier les parcours et captures ; documenter les capacités manquantes (141 tests ; trace réelle armée, pause/reprise et onglets ; aucune mesure reçue).
- [ ] TCP/RTP/répartitions, instances de procédure et séries avancées : bloqués par les contrats per-UE manquants du serveur, décrits dans docs/LIVE_WORKSPACE_AUDIT.md.

# Requêtes Analyzer — alignement KPI
- [x] Harmoniser bibliothèque, arborescence, typographie, boutons et menus avec KPI sans changer les recherches.
- [x] Vérifier modification, filtres, repli et affichage ordinateur/téléphone (76 tests ; lab connecté, rôle Opérateur ; 1188 × 724 et 390 × 844, aucun débordement).

# Périodes avancées KPI et Dashboards
- [x] Ajouter le sélecteur partagé relatif/absolu, calendrier, saisie manuelle et fuseau explicite.
- [x] Préserver période globale, réglages individuels, zoom/navigation et actualisation relative.
- [x] Vérifier sauvegarde compatible avec le lab et validation explicite sans inventer de données ; granularité compatible préservée.
- [x] Tester les règles temporelles et les parcours réels (95 tests ; 1188 × 724 et 390 × 844, thèmes clair/sombre, sauvegarde relue et duplication).
- [ ] Sauvegarder les périodes globales/absolues/héritées et valider la rétention réelle : bloqué par le refus serveur de time_range et l’absence de bornes de rétention, voir docs/KPI_TIME_RANGE_CONTRACT.md.

# Catalogue KPI — espace graphique
- [x] Encadrer les graphiques et limiter le catalogue seul à deux panneaux sélectionnables.
- [x] Ajouter séries compatibles, axes indépendants, réglages de style/temps, glisser-déposer et séparateur horizontal.
- [x] Vérifier données réelles, fermeture, plein écran, fiche KPI, ordinateur/téléphone et tests (101 tests ; 1188 × 724 / 390 × 844, séries multiples, glisser-déposer, axes, périodes individuelles, zoom et thèmes).

# Catalogue de référence sans serveur
- [x] Intégrer les 103 définitions du document et les quatre mesures par catégorie de service, sans raccordement réseau.
- [x] Afficher codes, IDs, descriptions, états, références et valeurs indisponibles ; préserver les KPI réels existants.
- [x] Vérifier recherche/sélection, absence d’appels pour les définitions de référence et tests (88 tests ; fiches, quatre mesures APP, actualisation/période sans appel, 1188 × 724 / 390 × 844).

# Time Range and Temporal Aggregation
- [ ] Refine shared selector: remove timezone presentation, absolute-only inputs, compact aggregation control.
- [ ] Apply independent global/individual aggregation to validated server queries, including UTC calendar boundaries.
- [ ] Preserve overrides and duplication; save compatible individual intervals without losing unsupported settings.
- [ ] Test calculation requests, calendar boundaries, persistence and desktop/mobile flows.
- [ ] Persist global/calendar aggregation metadata: requires lab dashboard contract extension.

# Connexion HTTPS du lab
- [x] Enregistrer POLARIS_UPSTREAM_URL dans le coffre du projet.
- [x] Préserver l’hôte HTTPS configuré afin de valider son certificat.
- [x] Vérifier le relais et la soumission de connexion dans le navigateur : auth/me 200, identifiants fictifs refusés avec INVALID_CREDENTIALS plutôt que HTTPS_REQUIRED ; quatre tests passent.
- [ ] Remplacer l’adresse IP HTTPS refusée par l’hébergement (erreur 1003) par un nom de domaine desservant le proxy multi-utilisateur ; en attente de cette origine DNS.
- [ ] Vérifier la persistance après rechargement avec une session active du lab : nécessite une connexion valide de l’utilisateur.

# Catalogue KPI — volets et agrandissement
- [x] En-tête « Catalogue KPI » partagé, graphique agrandi dans l’espace de travail (Restaurer, Échap), défilement restauré ; vérifié au navigateur sur Catalogue et Dashboard en lecture (67 tests KPI).
- [ ] Bouton plein écran navigateur du Dashboard en lecture : conservé, en attente de décision.

# Dashboard Builder — live editing
- [x] Floating add button with five widget types, live editing (Apply confirms, Cancel restores), overlay controls and right-click menu, selection outline, resize handles, width/height/alignment settings, discreet unsaved indicator; checked in the browser with a simulated sign-in (create, edit, resize, reorder, save, reload, view, maximise, EN/dark).
- [ ] Confirm on the lab that the new optional style fields of Header/Text/Value widgets (vertical alignment, border, radius, icon…) are accepted on save: needs a real signed-in session.
- [ ] Single Value KPI: per-threshold colours, custom comparison period, number formatting; Text: WYSIWYG editing (currently safe markup with toolbar).
- [ ] Debounce of data-related graph changes (requests are already cancelled/keyed, not debounced).

# Catalogue KPI — Display KPI workflow
- [x] ⋮ menu on each catalogue KPI (Afficher le KPI / Information); Display KPI always creates a new empty graph opened in its settings, queried only after OK, removed on Cancel; display changes show at once, data changes on Apply (browser check at 1249 × 677, unit and screen tests).

# Global UI density
- [x] Shared density tokens (header, controls, rows, tree rows, text), fixed root text size, shared buttons/inputs/selects, tree and library table rows; measured on 7 screens at 1280–2560 px.
- [x] Home: uses the full height without reordering (checked at 1280, 1366 and 1920 px wide).
- [ ] Session Explorer, Ladder, Payload, Geolocation and Dashboard Builder rows: not measured with real sessions yet; needs a signed-in lab session.

# Catalogue KPI — toolbar
- [x] Removed the permanent "Fiche KPI" button (sheet still opens from ⋮ → Information); graph height control − | 400 px | + (50 px steps, 250–800) applied to all graphs and inherited by new ones; toolbar on one line (browser check at 1249 × 677: limits, new graph, columns, side panels, fullscreen, reload, tab switch, no KPI request on resize; 98 tests).

# Dashboard Builder — modes and properties
- [x] Toolbar (name + technology, View / Edit / Fullscreen), technology property ALL/LTE/NR, live dashboard properties panel in three sections, back action from widget settings, in-app Fullscreen with Restore and Escape; browser check at 1366 × 768 with simulated dashboards (existing dashboard = ALL, live name/technology, sidebars, save and reopen), 166 tests.
- [ ] Confirm on the lab that saving a dashboard classified LTE or NR is accepted (the value is sent in the dashboard's visual block): needs a real signed-in session.

# Dashboard Library — visual alignment with Queries
- [x] Shared technology badge (5G NSA violet), visibility indicators with icons, green Open action, Edit moved into the ⋮ menu; browser check at 1366 × 768 with simulated dashboards (badges, menu per permission, Open in View mode, Open = Run style, identical row/header heights), 224 tests.

# Sessions — sélecteur de colonnes
- [x] Menu partagé, catégories Cœur / Radio / Site, préférences locales protégées, valeurs absentes et version minor 2.11.0.
- [x] Tableau vérifié à 1269 × 677 sur une session simulée : valeurs API, « — », zéro explicite, Tout afficher, Par défaut et persistance après rechargement ; 29 tests ciblés réussis. Connexion réelle au lab non disponible dans ce contrôle.

# Sessions — colonnes d'attribut
- [x] « + Colonne d'attribut » (cascade depuis le catalogue), valeurs de la page affichée, +N, —, 503 rejoué, « attribut non affichable », retrait et mémorisation ; vérifié à 1269 × 677 sur réponses simulées.
- [x] Contrat confirmé par l'utilisateur : réponse indexée par session, N = distinct_total − valeurs reçues si truncated, occurrences en infobulle seulement.
- [ ] Vérifier les colonnes d'attribut sur le lab avec une session connectée.

# Sessions — fusion de l'ancien panneau de colonnes
- [x] Icône « figer » par colonne, catégorie xDR, colonnes de protocole converties en colonnes d'attribut, reprise des anciens choix du navigateur puis effacement des anciennes clés, entrée « Gérer les colonnes » retirée ; vérifié à 1269 × 677 sur réponses simulées, 594 tests.
- [ ] Vérifier sur le lab qu'une requête enregistrée avec d'anciennes colonnes de protocole s'ouvre avec ses colonnes d'attribut : demande une session connectée.

# Query Builder — Procédure · Résultat · Cause (2.12.0)
- [x] 4e onglet, envoi procedures / failures_only / causes avec ET/OU, notice 404 « Analyzer 2.64.0 » ; tests et contrôle navigateur sur réponses simulées.
- [x] `outcome` confirmé (2.12.1) : success / failure, « toutes » sans `outcome` ; refus INVALID_PROCEDURE_OUTCOME affiché.
- [ ] Vérifier sur le lab connecté (attend une session sur le lab).

# Documentation (2.13.0)
- [x] Page « Documentation » après Live : sommaire GET /docs, contenu Markdown GET /docs/:slug, recherche sur les pages chargées, notice 404 « Analyzer 2.63.3 » ; « ? » vers criteres-requete (#procedure, #resultat, #cause) et colonnes-sessions#<clé>. Tests et contrôle navigateur sur réponses simulées.
- [ ] Vérifier sur le lab connecté ; confirmer les ancres des colonnes Procédure et Résultat (procedure / result supposées, Cause = release_cause).

# Sessions — filtres de colonnes et « Appliquer comme filtre » (2.14.0)
- [x] Icône de filtre par en-tête, popup selon le type ; « Appliquer comme filtre » au survol, clic droit (appliquer, exclure, copier) ; bandeau, compteurs, état vide, filtres par onglet ; colonnes d'attribut filtrées par le lab (« = valeur »). Tests et contrôle navigateur sur réponses simulées.
- [ ] Non fait : tri conservé par onglet, booléens et thème sombre / anglais non contrôlés à l'écran, mesure sur gros volumes, vérification sur le lab connecté.
- [x] « Afficher comme KPI » / « Enregistrer comme KPI » : colonnes d'attribut et leurs valeurs, via le KPI Builder prérempli (panneau de test ouvert pour « Afficher »).
- [ ] KPI depuis une colonne standard (RAT, Résultat, Durée, Cellule…) et reprise des critères / filtres actifs : attend que le moteur KPI du lab les accepte (il ne connaît qu'interface, message, attribut).

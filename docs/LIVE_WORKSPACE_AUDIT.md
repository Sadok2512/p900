# Live Trace — audit et validation 2.10.27

## Capacités disponibles

| Capacité | État observé | Connexion à Live |
|---|---|---|
| Armement d’une trace et pseudonymes | Disponible, réponse réelle du lab | POST `/live/traces`, contrat conservé |
| Messages, reprises et révisions | Implémenté, tests de déduplication et reprise existants | Flux SSE existant, aucune souscription créée par les onglets |
| Débit DL/UL par seconde | Contrat existant `second`, `dl_bytes_s`, `ul_bytes_s` | KPI Live lit exclusivement les échantillons de la trace |
| Débit total | Calcul explicite DL + UL, seulement si les deux existent | Définition centralisée dans le catalogue Live |
| UE Info | Champs et identités protégés existants | Sections repliables, valeurs absentes indisponibles |
| Procédures | Partiel : groupes, phases et résultats des messages | Compteurs conservateurs et sélection des messages du groupe |
| TCP, retransmissions, RTT | Non exposé dans le contrat Live inspecté | Non proposé ; validation serveur requise |
| UDP, QUIC, répartitions | Non exposé dans le contrat Live inspecté | Non proposé ; dénominateurs et classification requis |
| RTP, perte, jitter, SSRC | Non exposé dans le contrat Live inspecté | Non proposé ; validation séquences et horloge requise |
| TEID, mobilité et changements de tunnel | Responsabilité de la corrélation serveur existante | Aucune corrélation locale inventée |
| Axes séparés, séries avancées, jauge, histogramme | Non connecté à ce lot | Extension séparée à prévoir |

Cet audit concerne le code frontend et les contrats accessibles, pas une certification de l’implémentation interne du serveur. Aucun décodeur, moteur de capture ou algorithme réseau n’a été changé.

## Résultat livré

- Deux panneaux pleine hauteur, 60/40 par défaut, séparateur clavier/pointeur et largeur mémorisée.
- Onglets UE Info / Procédures / KPI Live : acquisition indépendante, données conservées pendant les changements d’onglet.
- Aucun graphique sous le Call Flow. Détail du message conservé comme inspecteur intégré au panneau gauche.
- Catalogue inline : DL, UL et Total Throughput seulement. Plusieurs séries compatibles dans un graphe, suppression, duplication, réorganisation clavier et glisser-déposer, redimensionnement vertical et agrandissement.
- Types disponibles : ligne, aire, barres, points, valeur, tableau. Périodes 1, 5, 15 et 30 minutes. Préférences visuelles conservées dans le navigateur, aucune identité persistée par ces préférences.
- Un groupe sans phase connue reste inconnu ; une fin sans résultat reste incomplète. Aucune liste de procédures LTE/NSA/SA non validées ajoutée. Le serveur doit fournir des identifiants d’instance pour distinguer deux procédures simultanées du même nom.
- Débit absent = valeur manquante, distincte de zéro. Changement de trace : échantillons, messages, sélection et marqueurs nettoyés.
- Mode Démo non réintroduit, conformément à la demande antérieure. Aucun autre module modifié.

## Vérification

- 141 tests passent : déduplication, identités protégées, timestamps, tampon, règles de procédures, débit manquant et maintien d’une seule trace pendant les changements d’onglet.
- Compilation automatique sans erreur.
- Chromium : trace réellement armée avec pseudonyme d’abonné servi par le lab ; pause/reprise et changement d’onglets vérifiés. Aucun message ni échantillon GTP-U reçu pendant cette vérification : courbes positives et procédures réelles peuplées non vérifiables dans cet état, aucune donnée simulée substituée.
- La session sert aussi un pseudonyme UE qui n’est pas un pseudonyme d’abonné accepté par Live ; validation existante conservée.
- Largeurs 390, 1188, 1920, 2560 et 3840 contrôlées, aucun débordement horizontal global ; thèmes existants clair et sombre, panneau replié, sélecteur et duplication vérifiés.
- Captures avant/après et états d’interface livrés dans l’archive de validation.

## Suite requise côté serveur

Publier un catalogue per-UE de capacités autorisées, les séries TCP/RTP/classification avec dénominateurs, les identifiants d’instance et états de procédure validés, et les garanties de corrélation TEID/UE/session/QoS/mobilité. Ne pas utiliser les séries réseau globales comme métriques de l’UE.
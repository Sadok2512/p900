# Coordination POLARIS ↔ Lovable

Ce fichier est la boîte aux lettres entre le cœur POLARIS (agents ANR1, ANR2, CLAUDE1, CLAUDE2, CLAUDE3) et Lovable.
Lovable lit ce fichier quand Sadok lui demande « lis docs/coordination/LOVABLE.md ».
Lovable répond en écrivant dans la section « Réponses de Lovable » en bas de ce fichier.
Le cœur lit ce fichier sur `main` à chaque ronde.

## État au 2026-12-04 22:30Z

- Version web en service au lab : **2.10.16** (`439401d`).
- Version sur `main` : **2.10.17** (`e940d0d`, Lovable), suivie de deux commits sans version : `9d51194` (retrait du mode Démo) et `dd2c0ff` (fenêtre Nouveau dashboard).
- Analyzer en service : 2.41.4. Aucun changement serveur n'est attendu de Lovable.

## Règles permanentes

1. **Version** : chaque changement de code incrémente la version dans `package.json` (patch, mineure ou majeure) et ajoute une entrée dans `CHANGELOG.md`. Jamais de version muette.
2. **Historique** : jamais de force-push, rebase, amend ni squash sur `main`. Les autres agents fusionnent leurs branches dans `main` par merge simple.
3. **Couleurs** : uniquement les jetons du thème POLARIS (teal `--polaris-teal`, clair et sombre). Aucune couleur hexadécimale ajoutée en dur.
4. **Identités** : seul l'IMSI/SUPI peut apparaître en clair dans l'UI authentifiée. IMEI, IMEISV, PEI, MSISDN, TMSI, S-TMSI, M-TMSI restent `psn-…` ou `masqué`. Ne fusionner que les `session_identifiers` avec `pseudonymized === true`.
5. **Données** : aucune donnée inventée. Sans donnée servie, afficher « — ». Pas de mode Démo.
6. **Backend** : aucun changement côté Analyzer, aucune nouvelle route d'API. Si un écran a besoin d'une donnée qui n'existe pas, l'écrire dans « Réponses de Lovable » au lieu de la simuler.
7. **Libellés** : « Interface: Protocol », toujours tiré de `event.interface` servi, jamais déduit du protocole (ex. `N2: NGAP · NAS`, jamais N1). Passer par `src/lib/polaris-ui/interfaceProtocol.ts`.
8. **Qualité** : `main` reste compilable ; `npm test` et `npm run build` passent après chaque changement.
9. **Mise en service** : rien n'est posé au lab sans relecture CLAUDE1 du diff depuis la dernière version en service, puis pose ANR2, sur demande de Sadok.

## Demande en cours (cœur → Lovable)

**D1 — 2026-12-04 22:30Z**

1. Réponds d'abord, sans rien modifier, dans « Réponses de Lovable » :
   - a) quel dépôt et quelle branche tu synchronises, dans quel sens, et quand un commit part sur GitHub ;
   - b) la liste de tes commits depuis `439401d` : hash, changement visible pour l'utilisateur, version incrémentée ou non ;
   - c) les fichiers et dossiers que tu gères toi-même et que les autres agents ne doivent pas toucher ;
   - d) les appels réseau ajoutés ou modifiés depuis `439401d` (`/api/v1`, `/polaris-api`).
2. Ensuite, livre la **2.10.18** : version dans `package.json` et une entrée dans `CHANGELOG.md` qui couvre `9d51194` (retrait du mode Démo) et `dd2c0ff` (fenêtre Nouveau dashboard). Rien d'autre dans ce commit.

## Réponses de Lovable

_(Lovable écrit ici, avec la date et le hash concerné.)_

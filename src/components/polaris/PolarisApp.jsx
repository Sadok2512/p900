import StatusIndicator from './ui/StatusIndicator';
import { useQueryClient } from '@tanstack/react-query';
import { orderLadderNodes } from '@/lib/polaris-ui/ladder-nodes';
import StatusBar from './ui/StatusBar';
import { LibraryDensity, LibraryResizeHandle, LibrarySearch, LibrarySidebarHeading, libraryWidth, workspaceTabClass, workspaceTabsClass } from './LibraryControls';
import Home from './home/Home';
import { visibleHomeAlerts } from './home/telemetry';
import OverflowNavigation from './ui/OverflowNavigation';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronRight, EllipsisVertical, Layers, LoaderCircle, Moon, Sun, PanelLeftOpen, Play, Plus, Search, Server, Star, UserRound, UsersRound, X } from 'lucide-react';
import KpiModule from './kpi/KpiModule';
import { TreeBranch, TreeLeaf } from './kpi/WorkspaceTree';
import ActionMenu from './kpi/ActionMenu';
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Copy, FileJson, FileSearch, Pencil, Share2, LockKeyhole, Trash2 } from 'lucide-react';
import './query/query-workspace.css';
import { Modal as LibModal, Menu as LibMenu, btn as libBtn, btnP as libBtnP, inp as libInp, useStore as useLibStore } from './kpi/Dashboards';
import { ConditionBadge } from './ui/ConditionBadge';
import { LibraryDataTable, LibraryFavorite, LibraryOwner, LibraryRatBadge, LibraryTechnologyFilter } from './LibraryDataTable';
import LiveModule from './live/LiveModule';
import { useHealth, useAuthMe, useVersion, useMetrics, useLiveMetrics, useInterfaceRuntime, useStorageSafety, useSessions, useSessionBundle, useLiveTraceCallflow, useProbes, useProbeResources, useDatasets, useAvailableCauses, useTrafficDemo, useKpiCatalogue, useDemoLibrary, usePolarisMode, useSessionFilter, useSessionIdentities, useEvent, useProvenance, usePackets, usePacketDecoded, useCorrelationRules, useQueryCatalog, useQueryCatalogSearch, useSessionColumns, supportsQueryApi, apiPath, records, useCaptureAction, TRAFFIC_ENABLED, UI_VERSION, toLegacySession, toLegacyCallflow, callflowExportPath, toLegacyProbe, available, querySupport, filterSessionRows, versionComponents, decoderVersions, topBarLiveIndicator, identityValue, identityProofs, observedIdentity, screenIdentityValue } from '@/lib/polaris-api';
import { decodedViewState } from '@/lib/polaris-ui/decoded';
import { cellFromTree } from '@/lib/polaris-ui/ie-tree';
import DecodeTree from './ui/DecodeTree';
import WatermarkedWorkspace from './ui/WatermarkedWorkspace';
import { CallFlowArrow, CallFlowEntity, CallFlowLifeline } from './ui/CallFlowPrimitives';
import { ladderLabel, ladderLabelSpace } from '@/lib/polaris-ui/ladder-label';
import { LAYOUT_DEFAULTS, LAYOUT_KEY, loadLayout } from '@/lib/polaris-ui/layout';
import { loadSavedQueries, saveSavedQueries, saveSavedMeta, savedListWithMeta, SAVED_META_KEY } from '@/lib/saved-queries';
import { analyzerAtLeast, useServerSavedQueries, serverQueryDraft, savedQueryFilter, writeServerSavedQuery, deleteServerSavedQuery, equalSavedFilter, editedSavedQueryFilter } from '@/lib/saved-query-api';
import { LoginScreen, PasswordPanel, UserAdministration, roleLabel } from './AuthWorkspace';
import { PolarisBrand } from './ui/PolarisBrand';
import { PolarisApiError, request } from '@/lib/polaris-api/client';
import { preserveAccountOnAuthError } from '@/lib/polaris-api/auth-session';
import { realLibraryUser } from '@/lib/library-user';
import { DataStatus } from '@/lib/polaris-api/status';
import SessionAnalysis, { VerdictBadge } from './analyzer/SessionAnalysis';
import SessionColumnManager from './analyzer/SessionColumnManager';
import AttributeColumnBuilder from './analyzer/AttributeColumnBuilder';
import { SESSION_EXTRA_KEYS, sessionColumnValue, columnIsVisible, EMPTY_COLUMN_CONFIG, parseColumnConfig, readColumnConfig, saveColumnConfig, hideAllColumns, showAllColumns } from './analyzer/session-columns';
import { attributeColumnKey, attributeCell, withAttributeColumn, withoutAttributeColumn, duplicateAttributeColumn, placeAfter, moveKey } from './analyzer/session-attributes';
import { useSessionAttributeValues } from './analyzer/useSessionAttributeValues';
import ProbeTypeBadge from './analyzer/ProbeTypeBadge';
import Administration from './admin/Administration';
import LiveCapture from './admin/LiveCapture';
import ProbeRegistration from './admin/ProbeRegistration';
import ProbeManagement from './admin/ProbeManagement';
import { loadHidden, saveHidden, toggleHidden, isVisible, sanitizeHidden } from './admin/modules';
import SubscriberJourney, { OtherSessions } from './analyzer/SubscriberJourney';
import './analyzer/workspace.css';
import GeoPanel from './analyzer/GeoPanel';
import SessionQueryEditor, { SESSION_QUERY_BASE_COLUMN_KEYS, SESSION_QUERY_INTERFACE_COLUMNS, defaultQueryColumns } from './query/SessionQueryEditor';
import { COLUMN_CATALOG, CATALOG_DEFAULT_KEYS, XDR_COLUMNS, catalogStatusLabel, interfaceEventsOf, orderXdrFirst } from '@/lib/polaris-ui/column-catalog';
import { PROTOCOL_COLUMN_MODES, protocolColumnHeader, protocolFieldDisplay } from '@/lib/polaris-ui/protocol-columns';
import FieldColumnExplorer from './query/FieldColumnExplorer';
import { shortPseudo, groupBySubscriber } from './analyzer/subscriber';
import { InterfaceBadge, AvailabilityStatus, TechnicalValue, BpfFilterDisplay } from './ui/InterfaceBadge';
import { interfaceInk } from '@/lib/polaris-ui/interfaceColors';
import { APP_THEMES, DEFAULT_THEME, POLARIS_TEAL, accentOf, normalizeTheme } from '@/lib/polaris-ui/appThemes';
import { interfaceProtocolLabel } from '@/lib/polaris-ui/interfaceProtocol';
import { PayloadValue } from './ui/PayloadValue';
import { visibleMessages, withoutNestedNas, withNestedNasLabels, filterOptions, emptyFilter, filterActive, pageItems, pageSlice, timeOf, toMs, fmtUtc, fmtDuration, sessionNumberLabel, procedureDisplayName } from './analyzer/analysis';
import React, { useState, useMemo, useEffect, useRef } from 'react';

/* Données fictives — PLMN de test 001/01. Tri canonique (capture_id, seq). */
const fmtV = (v,u) => u==='%'?v.toFixed(1)+' %':u==='ms'?Math.round(v)+' ms':u==='s'?v.toFixed(1)+' s':String(Math.round(v));
const FIELDS = [
  ['Résultat',['Succès','Échec']],['RAT',['5G SA','LTE']],
  ['Procédure',['Registration','PDU Session','Service Request','Attach','Tracking Area Update','Detach','Deregistration','E-RAB Release']],
  ['Cause',['5GSM #27','5GMM #7','S6a 5001','S1AP radio #20']],
  ['Interface',['N2','SBI','N4','N3','S1-MME','S6a','S11','S1-U']],['Cellule',['gNB-1','eNB-1']],['UE',['UE-7f3a','UE-9b14','UE-2c90','UE-51de']],
];
const test = (s,[k,v]) => ({
  'Résultat':()=>s.res===v,'RAT':()=>s.rat===v,'Procédure':()=>String(s.proc ?? '').includes(v),'Cause':()=>String(s.cause ?? '').includes(v),
  'Interface':()=>s.d.msgs.some(m=>m[0]===v),'Message':()=>s.d.msgs.some(m=>String(m[1]).startsWith(v)||m[3]===v),'Paramètre':()=>s.d.msgs.some(m=>String(m[1]).startsWith(v)||m[3]===v),'Cellule':()=>String(s.cell ?? '').includes(v),'UE':()=>s.ue===v,
}[k] || (()=>true))();

/* ------------------------------------------------------------------ */
const EN = {"Débit, santé TCP, applications, congestion": "Throughput, TCP health, applications, congestion", "Aucune charge utile, aucune URL complète stockée.": "No payload, no full URL stored.", "Volume": "Volume", "Débit DL": "DL throughput", "Flux actifs": "Active flows", "Établissement TCP": "TCP setup", "RTT médian": "Median RTT", "Flux congestionnés": "Congested flows", "Vue d'ensemble": "Overview", "Catégorie": "Category", "Application": "Application", "Cellule": "Cell", "Vidéo": "Video", "Transfert": "Transfer", "Messagerie": "Messaging", "Voix": "Voice", "Jeu": "Gaming", "Non identifié": "Unidentified", "Réseau réel : agrégé uniquement, sans historique par abonné.": "Live network: aggregated only, no per-subscriber history.", "Santé TCP": "TCP health", "Sans réponse": "No response", "Retransmissions": "Retransmissions", "ACK dupliqués": "Duplicate ACKs", "Fenêtre nulle": "Zero window", "RTT intra-capture et même interface uniquement.": "RTT intra-capture and same interface only.", "Congestion cellules × temps": "Cell congestion × time", "Radio": "Radio", "Cœur/Internet": "Core/Internet", "Limite QoS": "QoS limit", "Limite récepteur": "Receiver limit", "Limite application": "Application limit", "INDÉTERMINÉ": "UNDETERMINED", "Flux": "Flows", "Règle": "Rule", "Verdict": "Verdict", "Détail du flux": "Flow detail", "Règle appliquée": "Applied rule", "Ouvrir la session dans l'Analyzer →": "Open session in Analyzer →", "Taux d’établissement TCP": "TCP setup rate", "RTT TCP": "TCP RTT", "Retransmissions TCP": "TCP retransmissions", "Live delayed by": "Live delayed by", "flux pris après décodage — dumpcap jamais touchés": "stream taken after decoding — dumpcap never touched", "Cible": "Target", "Pause": "Pause", "Reprendre": "Resume", "Traces actives": "Active traces", "Expiration": "Expires in", "Messages reçus": "Messages received", "En tampon (pause)": "Buffered (paused)", "Historique avant la trace": "Pre-trace history", "Début de la trace": "Trace start", "Signalisation live": "Live signalling", "en direct": "live", "en pause": "paused", "Ordre (capture_id, seq) — chaque message est retrouvable à l'identique dans l'Analyzer.": "Order (capture_id, seq) — every message is found identical in the Analyzer.", "Chaîne d'identité": "Identity chain", "masqué": "masked", "Débit live": "Live throughput", "Rapport d'usage PFCP": "PFCP usage report", "écart": "gap", "RTP live": "Live RTP", "Codec": "Codec", "Débit": "Bitrate", "Pertes": "Loss", "Gigue": "Jitter", "Déséquencement": "Reordering", "estimation G.107": "G.107 estimate", "En-têtes seulement — aucune charge audio lue ni stockée.": "Headers only — no audio payload read or stored.", "Journal des traces": "Trace log", "trace créée": "trace created", "recherche IMSI": "IMSI lookup", "consultation historique": "history viewed", "Données de démo": "Demo data", "Fraîcheur : 4 s": "Freshness: 4 s", "moyenne": "average", "échecs": "failures", "maintenant": "now", "il y a": "", "preuve": "evidence", "Analyse": "Analysis", "Template": "Template", "il y a 3 min": "3 min ago", "il y a 12 min": "12 min ago", "il y a 40 min": "40 min ago", "il y a 2 h": "2 h ago", "Données de démo — POLARIS non connecté.": "Demo data — POLARIS not connected.", "Accueil": "Home", "Administrateur": "Administrator", "Topologie et état des nœuds du réseau.": "Network node topology and status.", "Analyzer": "Analyzer", "Nœuds": "Nodes", "KPI": "KPI", "Live": "Live", "Trafic": "Traffic", "Templates": "Templates", "Paramètres": "Settings", "Compte": "Account", "Notifications": "Notifications", "Rechercher…": "Search…", "← Retour": "← Back", "Gérez votre compte et l'apparence de POLARIS": "Manage your account and the look of POLARIS", "Apparence": "Appearance", "Couleur et thème": "Color and theme", "Sécurité": "Security", "Mot de passe": "Password", "À propos": "About", "Version et build": "Version and build", "Langue": "Language", "Français ou English": "French or English", "Couleur de l'application": "App color", "Choisissez la couleur d'accent utilisée dans toute l'interface.": "Choose the accent color used across the interface.", "Bleu": "Blue", "Gris": "Grey", "Vert": "Green", "Rose": "Pink", "Violet": "Violet", "Ambre": "Amber", "Turquoise": "Turquoise", "Utilisez au moins 8 caractères, avec majuscules, chiffres et symboles.": "Use at least 8 characters, with uppercase letters, numbers and symbols.", "Mot de passe actuel": "Current password", "Nouveau mot de passe": "New password", "Confirmer le mot de passe": "Confirm password", "Mettre à jour le mot de passe": "Update password", "Versions des composants installés.": "Versions of installed components.", "Langue de l'interface": "Interface language", "Choisissez la langue utilisée dans POLARIS.": "Choose the language used in POLARIS.", "Mot de passe actuel requis et 8 caractères minimum.": "Current password required, 8 characters minimum.", "Les mots de passe ne correspondent pas.": "Passwords do not match.", "Mot de passe mis à jour.": "Password updated.", "Bienvenue sur POLARIS": "Welcome to POLARIS", "Analyse, diagnostic et supervision des sessions et du trafic réseau.": "Analysis, diagnostics and monitoring of network sessions and traffic.", "Nouvelle analyse": "New analysis", "Ouvrir un template": "Open a template", "Explorer un run": "Explore a run", "Trace live": "Live trace", "Bientôt": "Soon", "Modules": "Modules", "KPI & Anomalies": "KPI & Anomalies", "Plan usager": "User plane", "Requêtes, ladder et corrélation des sessions 4G/5G.": "Queries, ladder and correlation of 4G/5G sessions.", "Indicateurs par procédure et détection d'écarts.": "Per-procedure indicators and anomaly detection.", "Suivi en temps réel des sessions capturées.": "Real-time tracking of captured sessions.", "Débits et flux N3 / S1-U par session.": "N3 / S1-U throughput and flows per session.", "Requêtes enregistrées et modèles prêts à l'emploi.": "Saved queries and ready-to-use models.", "Ouvrir →": "Open →", "Activité récente": "Recent activity", "Voir tout": "View all", "Aucune activité pour l'instant": "No activity yet", "Vos analyses, requêtes KPI, templates et runs consultés apparaîtront ici.": "Your analyses, KPI queries, templates and viewed runs will appear here.", "Lancer une analyse →": "Start an analysis →", "État de la plateforme": "Platform status", "Voir la supervision": "View monitoring", "Capture": "Capture", "dumpcap actifs / attendus": "active / expected dumpcap", "Fraîcheur des données": "Data freshness", "dernier import": "last import", "Alertes": "Alerts", "points de vigilance": "watch points", "Service POLARIS non connecté : aucune donnée en direct.": "POLARIS service not connected: no live data.", "Données à jour · retard 4 s": "Data up to date · 4 s delay", "Fraîcheur : — (POLARIS non connecté)": "Freshness: — (POLARIS not connected)", "Rechercher un KPI…": "Search a KPI…", "Santé sonde": "Probe health", "Procédures 5G": "5G procedures", "Procédures 4G": "4G procedures", "Session N4": "N4 session", "Erreurs": "Errors", "Latence": "Latency", "Corrélation": "Correlation", "Dumpcap actifs": "Active dumpcap", "Segments ignorés": "Dropped segments", "Retard d’import": "Import lag", "Disque disponible": "Disk available", "Succès Registration": "Registration success", "Succès PDU Session": "PDU Session success", "Succès Service Request": "Service Request success", "Succès Attach": "Attach success", "Succès E-RAB Setup": "E-RAB Setup success", "Succès établissement N4": "N4 establishment success", "Erreurs S6a": "S6a errors", "Erreurs SBI par NF": "SBI errors per NF", "Latence par procédure": "Latency per procedure", "Taux de liens EXACT": "EXACT link rate", "Séries": "Series", "Heatmap causes × temps": "Causes × time heatmap", "Top-N": "Top-N", "Granularité": "Granularity", "Aucune donnée à afficher": "No data to display", "Chaque point cliquable ouvrira l'Analyzer pré-filtré (fenêtre + dimension).": "Each clickable point will open the Analyzer pre-filtered (window + dimension).", "Requête générée": "Generated query", "Fiche KPI": "KPI sheet", "Formule": "Formula", "Événements sources": "Source events", "Dimensions": "Dimensions", "Unité": "Unit", "Règle de dédup": "Dedup rule", "Invariant": "Invariant", "Explorer dans l'Analyzer →": "Explore in Analyzer →", "Anomalies": "Anomalies", "Règles et invariants": "Rules and invariants", "Nouveauté": "Novelty", "Invariant de comptage": "Counting invariant", "succès + échec = total, par procédure et par minute": "success + failure = total, per procedure per minute", "Cause obligatoire": "Mandatory cause", "toute procédure en échec porte une cause (NAS, Diameter, HTTP…)": "every failed procedure carries a cause (NAS, Diameter, HTTP…)", "Ordre canonique": "Canonical order", "seq strictement croissant dans une capture (capture_id, seq)": "seq strictly increasing within a capture (capture_id, seq)", "Cause jamais vue": "Never-seen cause", "une cause d’échec absente du référentiel historique": "a failure cause absent from the historical reference", "Séquence hors flux 3GPP": "Out-of-flow 3GPP sequence", "enchaînement de messages incompatible avec la procédure": "message sequence incompatible with the procedure", "jamais déclenchée": "never triggered", "Une anomalie se ferme avec une preuve, ou reste OUVERTE.": "An anomaly closes with evidence, or stays OPEN.", "Requêtes": "Queries", "Requête": "Query", "Session": "Session", "Comparaison": "Comparison", "Trace": "Trace", "Fermer l'onglet": "Close tab", "Nouvel onglet": "New tab", "Vue partagée": "Shared view", "Toutes les sessions": "All sessions", "Nouvelle requête": "New query", "Segments en attente": "Pending segments", "À importer": "To import", "Échecs ingestion": "Ingestion failures", "Import": "Import", "Barre d’état": "Status bar", "Segments ingérés": "Ingested segments", "Importés": "Imported", "Segments ouverts": "Open segments", "Capture en cours": "Capture in progress", "Segments sans événement": "Zero-event segments", "Décodage": "Decoding", "Stockage": "Storage", "État de capture": "Capture state", "Opérationnel": "Operational", "Vigilance": "Warning", "Échec": "Failure", "Inconnu": "Unknown", "Information": "Information", "POLARIS connecté": "POLARIS connected", "Connexion POLARIS…": "Connecting to POLARIS…"};
let LANG = 'fr';
EN["Afficher toutes les sessions"] = "Display all sessions";
Object.assign(EN,{"Contrôle de santé indisponible":"Health check unavailable","erreur réseau":"network error","la plateforme répond, les métriques sont à jour.":"the platform responds, metrics are up to date.","Indicateurs de la plateforme":"Platform indicators","À examiner : segments non importés.":"To review: segments not imported.","Détail":"Detail"});
Object.assign(EN,{
  'Début UTC':'Start UTC', 'Type d’identifiant':'Identity type', 'État du flux':'Stream status',
  'En pause':'Paused', 'En direct':'Live', 'EN DIRECT':'LIVE', 'BLOQUÉ':'BLOCKED', 'RETARD':'DELAYED', 'HORS LIGNE':'OFFLINE', 'Sondes':'Probes', 'Retard d’import':'Import delay', 'Segments en attente d’import':'Segments awaiting import', 'Bibliothèque':'Library', 'Toutes interfaces':'All interfaces', 'Tous protocoles':'All protocols',
  'Protocole':'Protocol', 'Détail du message':'Message detail', 'Fermer le détail':'Close message detail',
  'Rechercher dans les filtres':'Search filters', 'Rechercher un message':'Search messages',
  'Défilement auto':'Auto-scroll', 'Actions du message':'Message actions', 'Détails techniques':'Technical details',
  'Protocoles':'Protocols', 'Décodage indisponible':'Decoding unavailable',
  'Largeur du détail':'Detail width', 'Arbre de décodage indisponible':'Decoded tree unavailable',
});
Object.assign(EN, {
  'Début UTC':'Start UTC', Abonné:'Subscriber', Résultat:'Result', Durée:'Duration', Succès:'Success',
  Échecs:'Failures', 'En cours':'In progress', Partiels:'Partial', Inconnus:'Unknown',
  'Gérer les colonnes':'Columns', 'Ordre et colonnes figées':'Column order and pinning', Restaurer:'Restore',
  Monter:'Move up', Descendre:'Move down', Figer:'Pin', 'Toutes interfaces':'All interfaces', 'Passe par':'Includes', Sans:'Excludes',
  'Rechercher dans les sessions':'Search sessions', 'Rechercher dans les sessions…':'Search sessions…', 'Modifier la requête':'Edit query',
  'Lignes par page':'Rows per page', 'Première page':'First page', 'Page précédente':'Previous page', 'Page suivante':'Next page', 'Dernière page':'Last page',
  Procédure:'Procedure', 'non observé':'not observed', sur:'of', édition:'editing',
  'Modifications non enregistrées':'Unsaved changes', Redimensionner:'Resize', 'Pagination des sessions':'Session pagination', 'Plus d’actions':'More actions', 'Retour aux actions':'Back to actions',
  'Nœuds du Ladder':'Ladder nodes', 'Heure UTC':'UTC time', 'messages affichés':'messages shown', 'événement':'event', 'événements':'events',
  Corrélation:'Correlation', Comparer:'Compare', 'Plein écran':'Full screen', 'Quitter le plein écran':'Exit full screen', 'Plein écran indisponible':'Full screen unavailable', Quitter:'Exit', Afficher:'Show', Masquer:'Hide',
  'Arbre du message':'Message tree', 'Preuves':'Evidence', 'Champs du paquet':'Packet fields', 'Masquer le panneau':'Hide panel',
  'Parcours abonné':'Subscriber journey', 'Analyse sessions':'Session analysis', Panneaux:'Panels',
  'Rechercher un champ':'Find a field', 'Rechercher un champ…':'Find a field…', 'Tout déplier':'Expand all', 'Tout replier':'Collapse all',
  'Champ':'Field', Valeur:'Value', 'Largeur de la colonne des champs':'Field column width',
  'Correspondance précédente':'Previous match', 'Correspondance suivante':'Next match', 'Aucun champ correspondant.':'No matching field.',
  'Arbre de décodage vide.':'Empty decoding tree.', 'Copier nom et valeur':'Copy name and value', 'Copié':'Copied', 'Copie indisponible':'Copy unavailable',
  'Hauteur du tableau des sessions':'Session table height', 'Largeur du panneau de décodage':'Inspector width',
});
Object.assign(EN, {
  "Filtrer": "Filter",
  "Filtres actifs": "Active filters",
  "Filtres du Ladder": "Ladder filters",
  "Procédures": "Procedures",
  "Rechercher une procédure": "Search procedures",
  "Tout sélectionner": "Select all",
  "Tout désélectionner": "Deselect all",
  "Aucune procédure.": "No procedures.",
  "Nom de message": "Message name",
  "Nom de message…": "Message name…",
  "Type de message": "Message type",
  "Tous les types": "All types",
  "Sens": "Direction",
  "UL et DL": "UL and DL",
  "Résultats": "Results",
  "Réinitialiser": "Reset",
  "Appliquer": "Apply",
  "Exporter": "Export",
  "Zoom arrière": "Zoom out",
  "Zoom avant": "Zoom in",
  "Ajuster à la largeur": "Fit width",
  "Ajusté": "Fit",
  "NAS rattaché": "Nested NAS",
  "Délais": "Timers",
  "Afficher le tableau": "Show session table",
  "Masquer le tableau": "Hide session table",
  "Message précédent (↑)": "Previous message (↑)",
  "Message suivant (↓)": "Next message (↓)",
  "Plein écran (F)": "Full screen (F)",
  "chargement…": "Loading…",
  "Chargement du déroulé de la session…": "Loading the session call flow…",
  "Légende des interfaces": "Interface legend",
  "Aucun message visible": "No visible messages",
  "Champs décodés autorisés du paquet": "Authorized packet fields",
  "Informations UE": "UE information",
  "Identifiant UE": "UE identifier",
  "Technologie": "Technology",
  "Chargement du décodage…": "Loading decoding…",
  "Aucune session": "No sessions",
  "Aucune session ne correspond à la recherche": "No sessions match the search",
  "POLARIS non connecté": "POLARIS disconnected",
  "Filtrer par interface": "Filter by interface",
  "Mode du filtre d'interface": "Interface filter mode",
  "Plus d'actions": "More actions",
  "Tout afficher": "Show all",
  "Ajuster les colonnes": "Fit columns",
  "Réinitialiser les colonnes": "Reset columns",
  "Grouper par abonné": "Group by subscriber",
  "Ne plus grouper": "Ungroup",
  "Total": "Total",
  "Interfaces": "Interfaces",
  "Métadonnées techniques": "Technical metadata",
  "Plusieurs sondes : messages regroupés par sonde, sans tri par heure entre sondes.": "Multiple probes: messages grouped by probe, without time ordering between probes.",
  "Heures incomplètes : ordre canonique (capture, séquence).": "Incomplete timestamps: canonical order (capture, sequence).",
  "Détail indisponible": "Details unavailable",
  "Télécharger cet extrait pcap ?": "Download this PCAP extract?"
});
const t = s => LANG==='en' ? (EN[s] ?? s) : s;
const I = ({d,c='w-4 h-4'}) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={c}><path d={d}/></svg>;
const ic = {
  search:'M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm10 2-4.35-4.35', x:'M18 6 6 18M6 6l12 12', plus:'M12 5v14M5 12h14',
  cols:'M4 5h16v14H4zM10 5v14M16 5v14', dl:'M12 4v11m0 0-4-4m4 4 4-4M5 20h14', lock:'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  play:'M7 5l12 7-12 7z', star:'M12 4l2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8z', chev:'m6 9 6 6 6-6',
  lens:'M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Zm9 2.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z', pin:'M9 4h6l-1 6 4 3H6l4-3zM12 13v7',
  split:'M4 5h16v14H4zM12 5v14',
};
const Tag = ({i,protocol}) => <InterfaceBadge name={i} protocol={protocol}/>;
/* Badge strip for a probe row: compact, capped, the overflow in a tooltip. */
const InterfaceStrip = ({names}) => {
  const list = [...new Set((Array.isArray(names) ? names : []).filter(Boolean))];
  if (!list.length) return <span className="text-[11px] text-faint">aucune interface remontée</span>;
  return <span className="mt-1 flex flex-wrap items-center gap-1">{list.slice(0,4).map(i=><InterfaceBadge key={i} name={i}/>)}{list.length>4 && <span className="text-[11px] text-subtle" title={list.slice(4).map(name=>interfaceProtocolLabel(name)).join(', ')}>+{list.length-4}</span>}</span>;
};
const Res = ({r}) => <span className="inline-flex items-center gap-1.5"><span className={`w-[7px] h-[7px] rounded-full ${r==='Succès'||r==='success'?'bg-success':r==='Échec'||r==='failed'?'bg-warning':'bg-track'}`}/>{r}</span>;
// 2.6.0 (ANR1 #10 E2E-5G) — map complète par statut, un seul
// mapping par clé. L'ancien switch dupliquait 'OUVERT' (vert +
// rouge) ce qui laissait la 2e définition écraser la 1re.
const STAT_CLASS = {
  'EXACT': 'text-success bg-success-soft border-success-line',
  'STRONG': 'text-success bg-success-soft border-success-line',
  'OUVERT': 'text-warning bg-warning-soft border-warning-line',
  'OPEN': 'text-warning bg-warning-soft border-warning-line',
  'POSSIBLE': 'text-warning bg-warning-soft border-warning-line',
  'UNKNOWN': 'text-muted-foreground bg-muted border-border',
  'MISSING': 'text-danger bg-danger-soft border-danger-line',
  'WEAK': 'text-danger bg-danger-soft border-danger-line',
};
const Stat = ({s}) => {
  const m = STAT_CLASS[s] || 'text-muted-foreground bg-muted border-border';
  return <span className={`inline-block text-[11px] font-semibold tracking-wide border rounded-[3px] px-1.5 py-[2px] ${m}`}>{s}</span>;
};
const Lbl = ({children}) => <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.06em] mb-1.5">{children}</div>;

function TopBarLive({metrics,demo,onOpen}) {
  const [pendingHistory,setPendingHistory] = useState([]);
  const lastSample = useRef(0);
  useEffect(()=>{
    if (demo) { lastSample.current=0; setPendingHistory([]); return; }
    const pending=metrics.data?.data?.pending_segments, sampledAt=metrics.dataUpdatedAt;
    if (!sampledAt || sampledAt===lastSample.current || typeof pending!=='number') return;
    lastSample.current=sampledAt;
    setPendingHistory(history=>[...history,pending].slice(-4));
  },[demo,metrics.dataUpdatedAt,metrics.data?.data?.pending_segments]);
  const data=metrics.data?.data;
  const indicator=topBarLiveIndicator({demo,apiReachable:!(metrics.isError||metrics.isRefetchError)&&!!data,pendingHistory});
  const sampledAt=metrics.dataUpdatedAt ? new Date(metrics.dataUpdatedAt).toLocaleTimeString(LANG==='en'?'en-GB':'fr-FR',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}) : '—';
  const label=indicator.state==='live'
    ?(LANG==='en'?'Live connection available':'Connexion Live disponible'):t(indicator.label);
  return <div role="group" aria-label={t('État de la plateforme')} className="topbar-live">
    <Button variant="ghost" onClick={onOpen} title={`${label} · ${sampledAt}`} aria-label={`LIVE · ${label}`} className="topbar-status-item">
      <StatusIndicator tone={indicator.tone} active={indicator.pulse}>LIVE</StatusIndicator>
    </Button>
  </div>;
}

function TopBarVersion({version}) {
  const data=version.data?.data;
  const title=`backend_api: ${available(data?.backend_api)}\nsession_engine: ${available(data?.session_engine)}\ncorrelation_engine: ${available(data?.correlation_engine)}\nevent_schema: ${available(data?.event_schema)}\ndecoders: ${decoderVersions(data?.decoders)}`;
  return <PolarisBrand title={title}/>;
}

// Comptes fictifs de démonstration : l'application n'a pas encore de comptes côté serveur.
const DEMO_USERS = [
  {id:'u1',name:'Analyste démo',role:'Analyste réseau',initials:'AD'},
  {id:'u2',name:'Équipe cœur 5G',role:'Ingénierie cœur',initials:'C5'},
  {id:'u3',name:'Équipe EPC',role:'Ingénierie 4G',initials:'EP'},
];
const DEMO_OWNERS = {'Sessions passant par N4':'u2','Erreurs S6a':'u3'};
const userName = id => DEMO_USERS.find(u=>u.id===id)?.name || 'Utilisateur';
function AccountMenu({user,onSwitch,onMine,onSettings,onAdministration,onLogout,accent}) {
  const [open,setOpen] = useState(false); const box = useRef(null);
  useEffect(()=>{ if(!open) return; const close=e=>{ if(box.current && !box.current.contains(e.target)) setOpen(false); }; const esc=e=>{ if(e.key==='Escape') setOpen(false); }; document.addEventListener('mousedown',close); document.addEventListener('keydown',esc); return ()=>{ document.removeEventListener('mousedown',close); document.removeEventListener('keydown',esc); }; },[open]);
  const item='w-full h-9 px-3 flex items-center gap-2.5 text-left text-[13px] text-foreground hover:bg-surface-2 outline-none focus-visible:bg-surface-2';
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={()=>setOpen(o=>!o)} aria-haspopup="menu" aria-expanded={open} aria-label={`Compte : ${user.name}`} className="h-9 pl-1 pr-2 flex items-center gap-2 rounded-md hover:bg-muted outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)]">
        <span style={{background:accent}} className="w-7 h-7 rounded-full grid place-items-center text-white text-[11px] font-semibold tracking-wide">{user.initials}</span>
        <span className="hidden lg:flex flex-col items-start leading-none"><span className="max-w-40 truncate text-[12.5px] font-semibold text-foreground">{user.name}</span>{user.accountRole&&<span className="text-[10px] text-muted-foreground">{user.accountRole}</span>}</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 text-muted-foreground"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      {open && <div role="menu" className="absolute right-0 top-11 z-50 w-[260px] rounded-xl border border-border bg-card shadow-lg overflow-hidden">
        <div className="px-3 py-3 flex items-center gap-2.5 border-b border-border-subtle"><span style={{background:accent}} className="w-9 h-9 rounded-full grid place-items-center text-white text-[12px] font-semibold">{user.initials}</span><span className="min-w-0"><span className="block truncate text-[13.5px] font-semibold text-foreground">{user.name}</span></span></div>
        <button role="menuitem" type="button" className={item} onClick={()=>{ setOpen(false); onMine?.(); }}>Mes requêtes</button>
        <button role="menuitem" type="button" className={item} onClick={()=>{ setOpen(false); onSettings?.(); }}>Paramètres</button>
        {onAdministration&&<button role="menuitem" type="button" className={item} onClick={()=>{setOpen(false);onAdministration();}}>Administration</button>}
        {/* 2.9.3 (cœur #13 7394347496 §3) — changement de compte en Démo seulement : sans onSwitch (mode réel), aucun compte fictif. */}
        {onSwitch && <><div className="px-3 pt-2.5 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground border-t border-border-subtle">Changer de compte (démo)</div>
        {DEMO_USERS.map(u=><button key={u.id} role="menuitemradio" aria-checked={u.id===user.id} type="button" className={item} onClick={()=>{ setOpen(false); onSwitch?.(u); }}><span className="w-6 h-6 rounded-full bg-surface-2 border border-border grid place-items-center text-[10px] font-semibold text-ink-2">{u.initials}</span><span className="flex-1 truncate">{u.name}</span>{u.id===user.id && <span className="text-[11px] text-brand font-semibold">actif</span>}</button>)}</>}
        {onLogout&&<button role="menuitem" type="button" className={item} onClick={()=>{setOpen(false);void onLogout();}}>{LANG==='en'?'Sign out':'Se déconnecter'}</button>}
      </div>}
    </div>
  );
}

function TopBar({page,setPage,onAnalyzer,accent,onSettings,onAdministration,metrics,version,demo,hidden=[],user,onSwitchUser,onMine,alertCount,onOpenAlerts,displayMode,onToggleDisplayMode,onLogout}) {
  const dark = displayMode==='dark';
  const ThemeIcon = dark ? Sun : Moon;
  const themeAction = dark ? (LANG==='en'?'Switch to light theme':'Activer le thème clair') : (LANG==='en'?'Switch to dark theme':'Activer le thème sombre');
  return (
    <header className="polaris-topbar shrink-0 bg-card border-b border-border flex items-center px-3 lg:px-5 gap-2 lg:gap-4 min-w-0">
      <TopBarVersion version={version}/>
      <OverflowNavigation page={page} items={[['home','Accueil'],['sessions','Analyzer'],['kpi','KPI'],['live','Live'],...(TRAFFIC_ENABLED && demo ? [['trafic','Traffic']] : [])].filter(([k])=>isVisible(hidden,k)).map(([key,label])=>({key,label:t(label)}))} onSelect={key=>{setPage(key);if(key==='sessions')onAnalyzer?.();}}/>
      <div className="polaris-topbar-tools ml-auto shrink-0 flex items-center gap-1 lg:gap-2 text-[13px]">
        <div className="polaris-topbar-connection"><DataStatus t={t} inline/></div>
        <TopBarLive metrics={metrics} demo={demo} onOpen={()=>setPage('live')}/>
        <button type="button" onClick={onOpenAlerts} title={t("Notifications")} aria-label={alertCount?(LANG==='en'?`${alertCount} active alert${alertCount===1?'':'s'}`:`${alertCount} alerte${alertCount===1?'':'s'} active${alertCount===1?'':'s'}`):t("Notifications")} className="polaris-topbar-secondary relative w-9 h-9 rounded-md grid place-items-center text-muted-foreground hover:bg-muted hover:text-foreground">
          <I d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" c="w-[18px] h-[18px]"/>
          {alertCount>0&&<span className="home-bell-count" aria-hidden="true">{alertCount}</span>}
        </button>
        <button type="button" onClick={onToggleDisplayMode} title={themeAction} aria-label={themeAction} className="polaris-topbar-secondary w-9 h-9 rounded-md grid place-items-center text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-[var(--app-accent-ink)]">
          <ThemeIcon size={18} aria-hidden="true"/>
        </button>
        {user && <><span className="w-px h-6 bg-border"/><AccountMenu user={user} onSwitch={onSwitchUser} onMine={onMine} onSettings={onSettings} onAdministration={onAdministration} accent={accent} onLogout={onLogout}/></>}
      </div>
    </header>
  );
}

function Tabs({tabs,active,home,onPick,onClose,onHome,onNew}) {
  return (
    <div className={workspaceTabsClass}>
      <button onClick={onHome} title={t("Requêtes")} className={workspaceTabClass(home)}><I d={ic.cols} c="w-3.5 h-3.5"/>{t("Requêtes")}</button>
      <span className="w-px h-4 bg-muted mb-2 mx-1 shrink-0"/>
      {tabs.map(tb => (
        <div key={tb.id} onClick={()=>onPick(tb.id)} className={`group shrink-0 h-8 pl-3 pr-1.5 flex items-center gap-2 text-[12.5px] rounded-t-md border border-b-0 cursor-pointer max-w-[300px] ${tb.id===active?'bg-card border-border text-foreground shadow-[inset_0_2px_0_var(--polaris-turquoise)]':'border-transparent text-muted-foreground hover:bg-white/60'}`}>
          {tb.live && <span className="w-[6px] h-[6px] rounded-full bg-success shrink-0"/>}
          <span className="text-[11px] text-subtle shrink-0">{t(tb.k)}</span>
          <span className={`${tb.id===active?'font-medium':''} truncate`}>{tb.draft?.legacyColumns&&tb.n==='Toutes les sessions'?t(tb.n):tb.n}</span>{tb.dirty && <span title={t('Modifications non enregistrées')} className="w-[7px] h-[7px] rounded-full bg-warning shrink-0"/>}{tb.mode==='edit' && <span className="text-[11px] text-subtle shrink-0">{t('édition')}</span>}
          <button onClick={e=>{e.stopPropagation(); onClose(tb.id);}} title={t("Fermer l'onglet")} aria-label={t("Fermer l'onglet")} className="w-5 h-5 shrink-0 grid place-items-center rounded text-subtle hover:text-danger hover:bg-muted"><I d={ic.x} c="w-3 h-3"/></button>
        </div>
      ))}
      <button onClick={onNew} title={t("Nouvel onglet")} aria-label={t("Nouvel onglet")} className="shrink-0 h-8 w-8 grid place-items-center text-muted-foreground hover:text-foreground"><I d={ic.plus}/></button>
      <button className="ml-auto mb-1 shrink-0 h-7 px-2 flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"><I d={ic.split} c="w-3.5 h-3.5"/>{t("Vue partagée")}</button>
    </div>
  );
}

function QueryPanel({conds,setConds}) {
  const [tpl,setTpl] = useState('Parcourir');
  const [adding,setAdding] = useState(false);
  const [f,setF] = useState(FIELDS[0][0]);
  const [v,setV] = useState(FIELDS[0][1][0]);
  const vals = (FIELDS.find(x=>x[0]===f)||FIELDS[0])[1];
  return (
    <aside className="w-[264px] shrink-0 bg-card border-r border-border flex flex-col">
      <div className="p-4 space-y-5 overflow-auto scroll-thin flex-1">
        <div><Lbl>Gabarit</Lbl>
          <div className="grid grid-cols-4 rounded-md border border-border p-[2px] bg-surface-2">
            {['Trace','Parcourir','Inspecter','Capture'].map(t => <button key={t} onClick={()=>setTpl(t)} className={`h-6 rounded-[4px] text-[11.5px] ${tpl===t?'bg-card text-foreground shadow-sm font-medium':'text-muted-foreground'}`}>{EN[t] && LANG==='en'?EN[t]:t}</button>)}
          </div>
        </div>
        <div><Lbl>Portée</Lbl>
          <div className="h-8 rounded-md border border-border px-2.5 flex items-center text-[13px]">Run 5G #482<span className="ml-auto text-subtle font-mono text-[11.5px]">c41 → c43</span><I d={ic.chev} c="w-3.5 h-3.5 ml-1.5 text-subtle"/></div>
        </div>
        <div><Lbl>Conditions</Lbl>
          <div className="space-y-1.5">
            {conds.map((c,i) => (
              <div key={i} className="flex"><ConditionBadge field={c[0]} value={c[1]} size="md" className="flex-1 pr-0"><button onClick={()=>setConds(conds.filter((_,j)=>j!==i))} aria-label="Retirer" className="ml-auto w-7 h-full grid place-items-center opacity-70 hover:opacity-100 hover:text-danger"><I d={ic.x} c="w-3.5 h-3.5"/></button></ConditionBadge></div>
            ))}
            {adding ? (
              <div className="rounded-md border border-foreground p-2 space-y-1.5 bg-surface-2">
                <select value={f} onChange={e=>{setF(e.target.value); setV(FIELDS.find(x=>x[0]===e.target.value)[1][0]);}} className="w-full h-7 rounded border border-border text-[12.5px] px-1.5 bg-card">{FIELDS.map(x=><option key={x[0]}>{x[0]}</option>)}</select>
                <select value={v} onChange={e=>setV(e.target.value)} className="w-full h-7 rounded border border-border text-[12.5px] px-1.5 bg-card">{vals.map(x=><option key={x} value={x}>{f==='Interface'?interfaceProtocolLabel(x):x}</option>)}</select>
                <div className="flex gap-1.5"><button onClick={()=>{setConds([...conds,[f,v]]); setAdding(false);}} className="flex-1 h-7 rounded bg-[var(--app-accent)] text-white text-[12px] font-medium">Ajouter</button><button onClick={()=>setAdding(false)} className="h-7 px-2 rounded border border-border text-[12px] bg-card">Annuler</button></div>
              </div>
            ) : <button onClick={()=>setAdding(true)} className="w-full h-8 rounded-md border border-dashed border-border-strong text-[12.5px] text-muted-foreground hover:border-foreground hover:text-foreground flex items-center justify-center gap-1.5"><I d={ic.plus} c="w-3.5 h-3.5"/>Ajouter une condition</button>}
          </div>
        </div>
        <div><Lbl>Regrouper par</Lbl>
          <div className="h-8 rounded-md border border-border px-2.5 flex items-center text-[13px] text-subtle">Aucun<I d={ic.chev} c="w-3.5 h-3.5 ml-auto"/></div>
        </div>
        <button className="w-full h-8 rounded-md bg-[var(--app-accent)] hover:opacity-90 text-white text-[13px] font-medium flex items-center justify-center gap-2"><I d={ic.play} c="w-3.5 h-3.5"/>Exécuter</button>
        <div className="border-t border-border-subtle pt-4"><Lbl>Requêtes enregistrées</Lbl>
          {['Échecs · run 482','PDU Session 5G · toutes causes','Attach LTE · certification','Liens à prouver SBI'].map((q,k) => (
            <div key={q} className="flex items-center gap-2 h-7 px-1 rounded text-[12.5px] text-ink-2 hover:bg-surface-2"><I d={ic.star} c={`w-3.5 h-3.5 ${k<2?'text-warning':'text-faint'}`}/>{q}</div>
          ))}
        </div>
      </div>
    </aside>
  );
}

const durOf = r => { if (r.multiCapture) return null; if (r.durMs!==undefined) return r.durMs; const a=toMs(r.start_timestamp), b=toMs(r.end_timestamp); return a!=null&&b!=null ? b-a : null; };
const GRID_GROUPS = [
  {k:'session',l:'Tous protocoles'},
  {k:'nas',l:'NAS — 5GS / EPS'},
  {k:'ran',l:'NGAP / S1AP'},
  {k:'correlation',l:'Corrélation multi-protocole'},
];
const firstObserved = (row,keys) => { for (const key of keys) { const value=row[key]; if(value!==undefined&&value!==null&&value!=='') return value; } return '—'; };
const joinedObserved = (row,left,right,unit='') => { const a=firstObserved(row,left), b=firstObserved(row,right); return a==='—'&&b==='—'?'—':`${a==='—'?'—':a}${unit} / ${b==='—'?'—':b}${unit}`; };
/** 2.9.6 (audit CLAUDE1 7405228341) — une recherche de paramètres refusée n'est jamais une liste vide muette. */
const protocolSearchErrorText = error => error?.code==='HEAVY_WORK_IN_PROGRESS' ? `Publication en cours : nouvel essai dans ${error?.retryAfterSeconds??60} s.` : `Recherche impossible : ${error?.code||'erreur'}.`;
function sessionOutcome(row) {
  const reported = String(row.result ?? row.res ?? '').trim().toUpperCase();
  switch (reported) {
    case 'SUCCÈS':
    case 'SUCCESS': return 'SUCCESS';
    case 'ÉCHEC':
    case 'FAILURE':
    case 'FAILED': return 'FAILED';
    case 'PARTIEL':
    case 'INCOMPLET':
    case 'PARTIAL':
    case 'INCOMPLETE': return 'PARTIAL';
    default: return '—';
  }
}

const compactProcedure = value => procedureDisplayName(value)
  .replace(/\b(?:background|lifecycle)\b/gi,'')
  .replace(/\(\s*\)/g,'')
  .replace(/^[\s·:/–—-]+|[\s·:/–—-]+$/g,'')
  .replace(/\s{2,}/g,' ');

function CopyValue({ value, label }) {
  const [status,setStatus] = useState('');
  return <button type="button" data-copy-value aria-label={label} title={status||label} className="shrink-0 rounded px-0.5 text-subtle hover:text-brand focus-visible:text-brand"
    onClick={async event=>{
      event.stopPropagation();
      try {
        await navigator.clipboard.writeText(value);
        setStatus('Copié');
      } catch {
        setStatus('Copie indisponible');
      }
    }}>
    <I d="M8 8h12v12H8zM16 8V4H4v12h4" c="w-3 h-3"/>
    <span role="status" className="sr-only">{status}</span>
  </button>;
}

const PINNED_SESSION_COLUMNS = ['start','sub'];
const SESSION_COLUMN_LABELS = {core_type:'core_type (EPC/5GC)',qos:'qos (5QI/QCI)'};
const newColumnId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;
const SESSION_COLUMN_LAYOUT_KEY = 'polaris-session-column-layout';
const readSessionColumns = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(SESSION_COLUMN_LAYOUT_KEY));
    if (Array.isArray(saved?.order) && Array.isArray(saved?.pinned)) return saved;
  } catch {}
  return {order:[], pinned:PINNED_SESSION_COLUMNS};
};
const isGridPseudonym = value => /^psn-[0-9a-f]{32}$/i.test(String(value ?? ''));
const gridIdentity = (identities,kind) => {
  const clear=screenIdentityValue(identities,kind);
  if(clear)return clear;
  const value = observedIdentity(identities,kind);
  return value==='non observé'||isGridPseudonym(value)?value:'masqué';
};
const sessionColumnWidth = (column, width) => Number.isFinite(width)
  ? Math.max(48,Math.min(PINNED_SESSION_COLUMNS.includes(column.k)?280:800,Math.round(width)))
  : column.w;

const GRID_COLS = [
  ...SESSION_EXTRA_KEYS.map(key=>({k:key,l:key,g:'session',w:140,queryOnly:true,v:row=>sessionColumnValue(row,key)})),
  // 2.9.1 (W4) — Numéro et Session ID fusionnés : une seule colonne d'identifiant,
  // l'identifiant complet en info-bulle.
  {k:'num',l:'Session',g:'session',w:132,v:r=>sessionNumberLabel(r),t:r=>r.session_id??sessionNumberLabel(r),mono:true,required:true},
  {k:'start',l:'Début UTC',g:'session',w:118,required:true,v:r=>fmtUtc(toMs(r.start_timestamp)),mono:true},
  // 2.8.13 (lot 28, défaut 5) — « — » quand aucun résultat de procédure n'est connu ; jamais `state`.
  {k:'res',l:'Résultat',g:'session',w:96,v:sessionOutcome},
  {k:'dur',l:'Durée',g:'session',w:112,v:r=>{if(r.multiCapture) return 'multi-sonde'; const d=durOf(r);return d==null?(r.dur??'—'):fmtDuration(d);},sort:r=>durOf(r)??-1},
  {k:'ue',l:'UE',g:'session',w:96,v:r=>r.ue,mono:true},
  {k:'sub',l:'Abonné',g:'session',w:140,required:true,v:r=>screenIdentityValue(r.identities,'subscriber') ?? identityValue(r.identities,'subscriber') ?? r.subscriber_imsi ?? r.subscriber_pseudonym ?? '—',mono:true},
  {k:'rat',l:'RAT',g:'session',w:64,v:r=>r.rat},
  {k:'proc',l:'Procédure',g:'session',w:130,v:r=>r.proc},
  {k:'imsi',l:'IMSI / SUPI',g:'nas',w:164,v:r=>observedIdentity(r.identities,'subscriber'),identity:true,kind:'subscriber',mono:true},
  {k:'tmsi',l:'TMSI / GUTI',g:'nas',w:164,v:r=>gridIdentity(r.identities,'temporary'),identity:true,kind:'temporary',mono:true},
  {k:'s_tmsi',l:'S-TMSI',g:'nas',w:156,v:r=>gridIdentity(r.identities,'s_tmsi'),identity:true,kind:'s_tmsi',mono:true},
  {k:'m_tmsi',l:'M-TMSI',g:'nas',w:148,v:r=>gridIdentity(r.identities,'m_tmsi'),identity:true,kind:'m_tmsi',mono:true},
  {k:'imei',l:'IMEI(SV) / PEI',g:'nas',w:164,v:r=>gridIdentity(r.identities,'equipment'),identity:true,kind:'equipment',mono:true},
  {k:'msisdn',l:'MSISDN / GPSI',g:'nas',w:164,v:r=>gridIdentity(r.identities,'directory'),identity:true,kind:'directory',mono:true},
  {k:'cause',l:'Cause',g:'nas',w:120,v:r=>r.cause||'—'},
  {k:'pdu',l:'PDU Session',g:'nas',w:88,v:r=>r.pdu_session_id??'—',mono:true},
  {k:'cell',l:'Cellule',g:'ran',w:84,v:r=>sessionColumnValue(r,'cell')},
  {k:'core',l:'AMF/MME',g:'ran',w:90,v:r=>r.core_node??r.serving_node??'—'},
  {k:'ran',l:'gNB/eNB',g:'ran',w:90,v:r=>r.serving_ran_node??r.ran_node??r.gnb??r.enb??r.serving_node??'—'},
  {k:'ifc',l:'Interfaces',g:'correlation',w:132,v:r=>[...new Set(r.interfaces??[])].map(name=>interfaceProtocolLabel(name)).join(', ')},
  // 2.9.6 (audit CLAUDE1 7405254930) — champs servis par ligne : `message_count`, `dataset_id`.
  // 2.9.6 (cœur #13 7405300148) — colonnes xDR pas encore servies : visibles, « à venir », jamais remplies.
  {k:'xdr_type',l:'Type de session',g:'session',w:96,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_traffic',l:'Type de trafic',g:'session',w:96,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_app',l:'Application / domaine',g:'session',w:120,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_step',l:'Étape en échec',g:'session',w:96,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_terminal',l:'Terminal',g:'session',w:88,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_dnn',l:'DNN / APN',g:'session',w:88,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_5qi',l:'5QI / QCI',g:'session',w:72,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_volume',l:'Volume DL / UL',g:'session',w:104,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_rate',l:'Débit moyen DL / UL',g:'session',w:112,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_setup',l:"Temps d'établissement",g:'session',w:112,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_voice',l:'Voix (appelé, code SIP, durée)',g:'session',w:132,queryOnly:true,pending:true,v:()=>'—'},
  // 2.9.8 (cœur #13 7406138035) — interfaces de la session et nombre d'events (`interface_events`, Analyzer 2.38.1).
  {k:'ifaces',l:'Interfaces impliquées',g:'correlation',w:150,v:r=>interfaceEventsOf(r).map(item=>interfaceProtocolLabel(item.name)).join(', ')||'—'},
  {k:'msgs',l:'Nb messages',g:'correlation',w:84,v:r=>r.message_count??'—',sort:r=>Number(r.message_count)||-1,mono:true},
  {k:'dataset',l:'Jeu de données',g:'session',w:132,v:r=>r.dataset_id??'—',mono:true},
  {k:'ex',l:'Liens EXACT',g:'correlation',w:90,v:r=>r.ex,mono:true},
  {k:'comp',l:'Compl.',g:'correlation',w:68,v:r=>r.comp==='—'?'—':`${r.comp} %`,sort:r=>Number(r.comp)||-1},
  {k:'n1cause',l:'Cause 5GMM/5GSM',g:'nas',w:132,queryOnly:true,v:r=>firstObserved(r,['nas_cause','cause_5gmm','cause_5gsm','cause'])},
  {k:'ngapcause',l:'Cause NGAP',g:'ran',w:112,queryOnly:true,v:r=>firstObserved(r,['ngap_cause','cause_ngap'])},
  {k:'n3volume',l:'Volume UL/DL',g:'correlation',w:132,queryOnly:true,v:r=>joinedObserved(r,['uplink_bytes','volume_ul_bytes'],['downlink_bytes','volume_dl_bytes'])},
  {k:'n3rate',l:'Débit max',g:'correlation',w:110,queryOnly:true,v:r=>firstObserved(r,['max_bitrate_bps','peak_bitrate_bps'])},
  {k:'n3qos',l:'QFI / 5QI',g:'correlation',w:104,queryOnly:true,v:r=>joinedObserved(r,['qfi'],['five_qi','5qi'])},
  {k:'n4seid',l:'SEID',g:'correlation',w:128,queryOnly:true,v:r=>firstObserved(r,['seid','cp_seid','up_seid']),mono:true},
  {k:'n4cause',l:'Cause PFCP',g:'correlation',w:112,queryOnly:true,v:r=>firstObserved(r,['pfcp_cause'])},
  {k:'n4lat',l:'Latence',g:'correlation',w:96,queryOnly:true,v:r=>firstObserved(r,['pfcp_latency_ms','n4_latency_ms'])},
  {k:'sbiservices',l:'Services',g:'correlation',w:150,queryOnly:true,v:r=>firstObserved(r,['sbi_services','services'])},
  {k:'sbihttp',l:'Statut HTTP',g:'correlation',w:104,queryOnly:true,v:r=>firstObserved(r,['http_status','sbi_http_status'])},
  {k:'sbiidentities',l:'MSISDN / IMEI',g:'nas',w:174,queryOnly:true,v:r=>r.identities?`${gridIdentity(r.identities,'directory')} / ${gridIdentity(r.identities,'equipment')}`:'—',mono:true},
  {k:'s1cause',l:'Cause S1AP',g:'ran',w:112,queryOnly:true,v:r=>firstObserved(r,['s1ap_cause','cause_s1ap'])},
  {k:'mtmsi',l:'M-TMSI',g:'nas',w:148,queryOnly:true,v:r=>gridIdentity(r.identities,'m_tmsi'),identity:true,kind:'m_tmsi',mono:true},
  {k:'s11apn',l:'APN',g:'correlation',w:116,queryOnly:true,v:r=>firstObserved(r,['apn'])},
  {k:'s11qci',l:'QCI',g:'correlation',w:72,queryOnly:true,v:r=>firstObserved(r,['qci'])},
  {k:'s11cause',l:'Cause S11',g:'correlation',w:104,queryOnly:true,v:r=>firstObserved(r,['s11_cause','gtpv2_cause'])},
  {k:'s1uvolume',l:'Volume UL/DL',g:'correlation',w:132,queryOnly:true,v:r=>joinedObserved(r,['uplink_bytes','volume_ul_bytes'],['downlink_bytes','volume_dl_bytes'])},
  {k:'s1urate',l:'Débit max',g:'correlation',w:110,queryOnly:true,v:r=>firstObserved(r,['max_bitrate_bps','peak_bitrate_bps'])},
  {k:'s1uteid',l:'TEID',g:'correlation',w:116,queryOnly:true,v:r=>firstObserved(r,['teid','teids']),mono:true},
];
function Grid({rows,sel,setSel,conds,setConds,onEdit,height,identityMap={},queryDraft=null,onColumnsChange,onDraftChange,onColumnConfigInit}) {
  const { demo } = usePolarisMode(); const sessions = useSessions({ page:1, page_size:100, sort:'capture_id', order:'asc' },false);
  const version = useVersion();
  const queryApiEnabled = supportsQueryApi(version.data);
  const [addProtocolColumn,setAddProtocolColumn] = useState(false);
  // 2.9.11 (CLAUDE1 #13 7406772778 §2) — le catalogue complet n'est chargé qu'à l'ouverture de « Ajouter une colonne de protocole ».
  const protocolCatalog = useQueryCatalog(queryApiEnabled&&addProtocolColumn);
  const protocolColumns = useSessionColumns(queryApiEnabled);
  const [protocolSearch,setProtocolSearch] = useState('');
  const [protocolMode,setProtocolMode] = useState('last');
  // 2.9.6 (audit CLAUDE1 7405228341) — « Toutes les interfaces » : la recherche n'est plus limitée à celles des critères.
  const [protocolAllInterfaces,setProtocolAllInterfaces] = useState(false);
  const protocolSearchResults = useQueryCatalogSearch(protocolSearch,protocolAllInterfaces?[]:queryDraft?.interfaces||[],queryApiEnabled);
  const [protocolValues,setProtocolValues] = useState({});
  const [more,setMore] = useState(false);
  const [manageCols,setManageCols] = useState(false);
  const [txt,setTxt] = useState('');
  const [sort,setSort] = useState(null);
  const tableRef = useRef(null);
  const [gridViewport,gridWidth] = useWidth();
  const stopResize = useRef(null);
  const [dragWidth,setDragWidth] = useState(null);
  const [storedWidths,setStoredWidths] = useState(()=>{
    try { return JSON.parse(localStorage.getItem('polaris-session-column-widths'))??{}; } catch { return {}; }
  });
  useEffect(()=>()=>stopResize.current?.(),[]);
  const widths = {...storedWidths,...queryDraft?.columnWidths};
  const [hiddenCols,setHiddenCols] = useState(()=>{ try { const value=JSON.parse(localStorage.getItem('polaris-grid-hidden-cols'))||[]; return Array.isArray(value)?value.filter(k=>GRID_COLS.some(c=>c.k===k&&!c.required)):[]; } catch(e) { return []; } });
  useEffect(()=>{ try { localStorage.setItem('polaris-grid-hidden-cols',JSON.stringify(hiddenCols)); } catch(e) {} },[hiddenCols]);
  const queryMode=!!queryDraft&&!queryDraft.legacyColumns;
  const customColumns=useMemo(()=>queryMode&&Array.isArray(queryDraft.customColumns)?queryDraft.customColumns:[],[queryMode,queryDraft]);
  const customKey=JSON.stringify(customColumns);
  const fieldKey=field=>`${field.interface}|${field.protocol}|${field.message||''}|${field.param_path}|${field.mode}`;
  useEffect(()=>{
    const ids=rows.map(row=>row.session_id??row.id).filter(Boolean).map(String);
    if(!queryApiEnabled||!queryMode||!ids.length||!customColumns.length){setProtocolValues({});return;}
    protocolColumns.mutate({session_ids:ids,columns:[],fields:customColumns.map(column=>({interface:column.interface,protocol:column.protocol,message:column.message,param_path:column.param_path,mode:column.mode}))},{onSuccess:response=>{
      const next={};
      records(response.data).forEach(row=>{const id=String(row.session_id??'');next[id]={};records(row.fields).forEach(field=>{next[id][fieldKey(field)]=field;});});
      setProtocolValues(next);
    }});
  },[queryApiEnabled,queryMode,customKey,rows]);
  // 2.9.6 (cœur #13 7405300148) — la vue xDR d'abord, dans son ordre, puis les autres colonnes.
  const queryColumnKeys=useMemo(()=>queryMode?orderXdrFirst([...SESSION_QUERY_BASE_COLUMN_KEYS,...(Array.isArray(queryDraft.variableColumns)?queryDraft.variableColumns:defaultQueryColumns(queryDraft.interfaces||[]))]):null,[queryMode,queryDraft]);
  // 2.9.10 (cœur #13 7406299982 §3) — en-tête lisible, valeur étiquetée par l'Analyzer (2.38.2), valeur brute en info-bulle ; triable et filtrable.
  const customGridCols=useMemo(()=>customColumns.map(column=>({k:`protocol:${column.id}`,l:protocolColumnHeader(column),g:'protocol',w:200,protocolColumn:column,v:r=>{const field=protocolValues[String(r.session_id??r.id)]?.[fieldKey(column)];if(!field)return protocolColumns.isPending?'calcul…':'—';return protocolFieldDisplay(field).text;}})),[customKey,protocolValues,protocolColumns.isPending]);
  const addCustomColumn = item => { const id=`${item.interface}|${item.protocol}|${item.message}|${item.param_path}|${protocolMode}`; const next={id,label:protocolColumnHeader(item),interface:item.interface,protocol:item.protocol,message:item.message,param_path:item.param_path,mode:protocolMode}; onDraftChange?.({...queryDraft,customColumns:[...(queryDraft.customColumns||[]).filter(column=>column.id!==id),next]}); closeMore(); };
  const removeCustomColumn = id => onDraftChange?.({...queryDraft,customColumns:(queryDraft.customColumns||[]).filter(column=>column.id!==id)});
  // Configuration des colonnes : celle de la requête (brouillon de l'onglet) quand elle en porte une, sinon la dernière utilisée dans ce navigateur.
  const [columnConfig,setColumnConfig] = useState(EMPTY_COLUMN_CONFIG);
  const columnConfigRef = useRef(columnConfig);
  const [attributeBuilder,setAttributeBuilder] = useState(null);
  const [revealColumn,setRevealColumn] = useState(null);
  useEffect(()=>{let stored=EMPTY_COLUMN_CONFIG;try{stored=queryDraft?.sessionColumns?parseColumnConfig(queryDraft.sessionColumns):readColumnConfig(localStorage);}catch{}columnConfigRef.current=stored;setColumnConfig(stored);
    // Un onglet sans configuration propre fige celle du moment : les autres onglets ne la modifient plus.
    if(queryDraft&&!queryDraft.sessionColumns) onColumnConfigInit?.(stored);},[]);
  // Un seul changement de brouillon par action : deux écritures successives s'écraseraient.
  const updateColumnConfig = (change,draftChange={}) => {
    const next={...columnConfigRef.current,...change};
    columnConfigRef.current=next;
    setColumnConfig(next);
    try{saveColumnConfig(localStorage,next);}catch{}
    if(queryDraft) onDraftChange?.({...queryDraft,...draftChange,sessionColumns:next});
  };
  const columnChoices=columnConfig.visibility;
  const attributeColumns=columnConfig.attributes;
  const english=LANG==='en';
  // Les cellules lisent l'état courant des valeurs au rendu ; les identifiants de la page ne sont connus que plus bas.
  const attributeStates = useRef({});
  const attributeGridCols = useMemo(()=>attributeColumns.map(column=>{const key=attributeColumnKey(column);const at=r=>attributeCell(column,attributeStates.current[key],String(r.session_id??r.id),english);return {k:key,l:column.name,g:'attribute',w:200,attributeColumn:column,v:r=>at(r).text,tip:r=>at(r).title,reason:r=>at(r).reason};}),[attributeColumns,english]);
  const [columnLayout,setColumnLayout] = useState(readSessionColumns);
  useEffect(()=>{ try { localStorage.setItem(SESSION_COLUMN_LAYOUT_KEY,JSON.stringify(columnLayout)); } catch {} },[columnLayout]);
  const defaultVisibleCols = useMemo(()=>{
    const columns = queryMode
      ? [...queryColumnKeys.map(key=>GRID_COLS.find(c=>c.k===key)).filter(Boolean),...customGridCols]
      : GRID_COLS.filter(c=>!c.queryOnly&&!hiddenCols.includes(c.k));
    const ranked=new Map(columnLayout.order.map((key,index)=>[key,index]));
    const pinned=new Set(columnLayout.pinned);
    const hidden=new Set(columnLayout.hidden??[]);
    return [...new Map([...PINNED_SESSION_COLUMNS.map(key=>GRID_COLS.find(c=>c.k===key)),...columns].map(column=>[column.k,column])).values()]
      .filter(column=>!hidden.has(column.k)||column.required)
      .sort((a,b)=>Number(pinned.has(b.k))-Number(pinned.has(a.k)) || (ranked.get(a.k)??ranked.size)-(ranked.get(b.k)??ranked.size));
  },[columnLayout,hiddenCols,queryMode,queryColumnKeys,customGridCols]);
  const selectableCols = [...new Map([...defaultVisibleCols,...GRID_COLS.filter(c=>!c.queryOnly||SESSION_EXTRA_KEYS.includes(c.k))].map(c=>[c.k,c])).values()];
  const defaultColumnKeys = defaultVisibleCols.map(c=>c.k);
  // Obligatoire : jamais masquée, même par « Tout masquer ».
  const mandatoryColumn = c => queryMode?SESSION_QUERY_BASE_COLUMN_KEYS.includes(c.k):!!c.required;
  const columnShown = c => mandatoryColumn(c)||(c.attributeColumn?columnChoices[c.k]!==false:columnIsVisible(c.k,defaultColumnKeys,columnChoices));
  // Un seul ordre pour les colonnes standard et personnalisées ; les colonnes figées restent en tête.
  const columnRank = new Map((columnConfig.order.length?columnConfig.order:columnLayout.order).map((key,index)=>[key,index]));
  const pinnedKeys = new Set(columnLayout.pinned);
  const orderedCols = [...new Map([...defaultVisibleCols,...selectableCols,...attributeGridCols].map(c=>[c.k,c])).values()].map((c,index)=>[c,index])
    .sort(([a,i],[b,j])=>Number(pinnedKeys.has(b.k))-Number(pinnedKeys.has(a.k))||(columnRank.get(a.k)??1e6+i)-(columnRank.get(b.k)??1e6+j)).map(([c])=>c);
  const columnKeys = orderedCols.map(c=>c.k);
  const visibleCols = orderedCols.filter(columnShown);
  const W = c => sessionColumnWidth(c,dragWidth?.key===c.k?dragWidth.width:widths[c.k]);
  const preferredPinnedCount=visibleCols.filter(c=>columnLayout.pinned.includes(c.k)).length;
  const pinBudget=Math.max(140,gridWidth-140);
  let occupied=0;
  let pinnedCount=0;
  for(const column of visibleCols){
    if(!columnLayout.pinned.includes(column.k)||occupied+W(column)>pinBudget)break;
    occupied+=W(column);
    pinnedCount++;
  }
  let pinnedOffset = 0;
  const pinnedOffsets = new Map(visibleCols.slice(0,pinnedCount).map(c=>{
    const left=pinnedOffset;
    pinnedOffset+=W(c);
    return [c.k,left];
  }));
  const moveColumn = (index,delta) => {
    const target=index+delta;
    if(target<0 || target>=visibleCols.length || (index<preferredPinnedCount)!==(target<preferredPinnedCount)) return;
    const order=[...columnKeys];
    const from=order.indexOf(visibleCols[index].k), to=order.indexOf(visibleCols[target].k);
    [order[from],order[to]]=[order[to],order[from]];
    updateColumnConfig({order});
  };
  const submitAttributeColumn = (draft,after) => {
    const column={...draft,id:draft.id??newColumnId()};
    const key=attributeColumnKey(column);
    const current=columnConfigRef.current;
    updateColumnConfig({attributes:withAttributeColumn(current.attributes,column),order:after===undefined?current.order:placeAfter(columnKeys,key,after),visibility:{...current.visibility,[key]:true}});
    setAttributeBuilder(null);
    setRevealColumn(key);
  };
  const duplicateAttribute = column => {
    const id=newColumnId(), key=attributeColumnKey(column), copy=attributeColumnKey({id});
    const current=columnConfigRef.current;
    updateColumnConfig({attributes:duplicateAttributeColumn(current.attributes,key,id,english?'copy':'copie'),order:placeAfter(columnKeys,copy,key),visibility:{...current.visibility,[copy]:true}});
  };
  const deleteAttribute = key => {
    const current=columnConfigRef.current;
    const visibility={...current.visibility};
    delete visibility[key];
    updateColumnConfig({attributes:withoutAttributeColumn(current.attributes,key),order:current.order.filter(item=>item!==key),visibility});
    if(sort?.[0]===key) setSort(null);
  };
  const defaultColumns = () => {
    setColumnLayout({order:[],pinned:PINNED_SESSION_COLUMNS});
    setStoredWidths({});
    try { localStorage.removeItem('polaris-session-column-widths'); } catch {}
    updateColumnConfig({visibility:{},order:[]},{columnWidths:{}});
    setSort(null);
  };
  useEffect(()=>{
    if(!revealColumn) return;
    const head=[...(tableRef.current?.querySelectorAll('th[data-col-key]')??[])].find(node=>node.dataset.colKey===revealColumn);
    if(head){ head.scrollIntoView?.({block:'nearest',inline:'nearest'}); setRevealColumn(null); }
  },[revealColumn,columnConfig]);
  const saveWidths = columnWidths => {
    setStoredWidths(columnWidths);
    try { localStorage.setItem('polaris-session-column-widths',JSON.stringify(columnWidths)); } catch {}
    onDraftChange?.({...queryDraft,columnWidths});
  };
  const closeMore = () => { setMore(false); setManageCols(false); setAddProtocolColumn(false); };
  const resetCols = () => {
    setColumnLayout({order:[],pinned:PINNED_SESSION_COLUMNS});
    setStoredWidths({});
    try { localStorage.removeItem('polaris-session-column-widths'); } catch {}
    if(queryDraft) updateColumnConfig({order:[]},{columnWidths:{},...(queryMode?{variableColumns:defaultQueryColumns(queryDraft.interfaces||[])}:{})});
    else updateColumnConfig({order:[]});
    if(!queryMode) setHiddenCols([]);
    setSort(null);
    closeMore();
  };
  const toggleCol = c => { if((queryMode&&SESSION_QUERY_BASE_COLUMN_KEYS.includes(c.k))||c.required) return; if(queryMode){const current=queryDraft.variableColumns||defaultQueryColumns(queryDraft.interfaces||[]);onColumnsChange?.(current.includes(c.k)?current.filter(key=>key!==c.k):[...current,c.k]);}else setHiddenCols(value=>value.includes(c.k)?value.filter(k=>k!==c.k):[...value,c.k]); if(sort?.[0]===c.k) setSort(null); };
  const resize = (event,c) => {
    event.preventDefault();
    event.stopPropagation();
    stopResize.current?.();
    const startX = event.clientX;
    const startWidth = W(c);
    const cursor = document.body.style.cursor;
    const widthAt = x => sessionColumnWidth(c,startWidth+x-startX);
    const move = e => setDragWidth({key:c.k,width:widthAt(e.clientX)});
    const stop = () => {
      window.removeEventListener('mousemove',move);
      window.removeEventListener('mouseup',finish);
      window.removeEventListener('blur',cancel);
      document.body.style.cursor = cursor;
      stopResize.current = null;
    };
    const cancel = () => { stop(); setDragWidth(null); };
    const finish = e => {
      cancel();
      const width = widthAt(e.clientX);
      if(width!==startWidth) saveWidths({...widths,[c.k]:width});
    };
    stopResize.current = stop;
    document.body.style.cursor = 'col-resize';
    window.addEventListener('mousemove',move);
    window.addEventListener('mouseup',finish);
    window.addEventListener('blur',cancel);
  };
  const fitColumns = () => {
    const fitted = {...widths};
    const measured = visibleCols.map(()=>0);
    for(const row of tableRef.current.rows) {
      if(row.cells.length!==visibleCols.length) continue;
      for(const [index,cell] of Array.from(row.cells).entries()) {
        const content = cell.firstElementChild;
        if(!content) continue;
        const probe = content.cloneNode(true);
        Object.assign(probe.style,{position:'absolute',visibility:'hidden',width:'max-content',maxWidth:'none'});
        cell.appendChild(probe);
        measured[index] = Math.max(measured[index],probe.getBoundingClientRect().width);
        probe.remove();
      }
    }
    visibleCols.forEach((column,index)=>{
      fitted[column.k] = measured[index] ? sessionColumnWidth(column,Math.ceil(measured[index])+24) : column.w;
    });
    saveWidths(fitted);
    closeMore();
  };
  const q = txt.trim().toLowerCase();
  // 2.9.8 (cœur #13 7406138035) — filtre par interface sur la liste chargée : « passe par » ou « sans ».
  const [ifaceFilter,setIfaceFilter] = useState({name:'',mode:'via'});
  const ifaceNames = useMemo(()=>[...new Set(rows.flatMap(r=>interfaceEventsOf(r).map(item=>item.name)))].sort(),[rows]);
  const shown = useMemo(()=>{
    // 2.9.10 — les colonnes de protocole sont filtrables et triables comme les autres.
    const allCols=[...GRID_COLS,...customGridCols];
    let out = q ? rows.filter(r=>allCols.some(c=>!c.identity&&String(c.v(r)).toLowerCase().includes(q))) : rows;
    if (ifaceFilter.name) out = out.filter(r=>{ const has=interfaceEventsOf(r).some(item=>item.name===ifaceFilter.name); return ifaceFilter.mode==='without'?!has:has; });
    const sortCol = sort ? allCols.find(x=>x.k===sort[0]) : null;
    if (sortCol) { const c=sortCol; const f=c.sort||c.v; out=[...out].sort((a,b)=>{const x=f(a),y=f(b); return (typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),undefined,{numeric:true}))*sort[1];}); }
    return out;
  },[rows,q,sort,ifaceFilter,customGridCols]);
  const [grouped,setGrouped] = useState(false); const [openGroups,setOpenGroups] = useState([]);
  const [size,setSize] = useState(25); const [page,setPage] = useState(1);
  const condKey = JSON.stringify(conds);
  useEffect(()=>{ setPage(1); },[q,condKey,size]);
  const pages = Math.max(1,Math.ceil(shown.length/size)); const cur = Math.min(page,pages);
  const rawPageRows = useMemo(()=>pageSlice(shown,cur,size),[shown,cur,size]);
  // 2.4.0 (ANR1 #10) — identityMap porte la version détaillée
  // (avec objets `_proof`) chargée via /sessions/:id/identities
  // pour la session ouverte. Si absente, on replie sur
  // `row.identities` fourni directement par /api/v1/sessions
  // depuis oiran-api 2.15.0 (shape compacte sans `_proof`).
  // N1 : les 6 cellules identity lisent cette shape compacte sans
  // nécessiter l'ouverture de la session.
  const pageRows=useMemo(()=>rawPageRows.map(row=>({...row,identities:identityMap[row.session_id] ?? row.identities})),[rawPageRows,identityMap]);
  const attributeSessionIds=useMemo(()=>rawPageRows.map(row=>row.session_id??row.id).filter(value=>value!=null&&value!=='').map(String),[rawPageRows]);
  attributeStates.current=useSessionAttributeValues(attributeColumns,attributeSessionIds,queryApiEnabled);
  const outcomes = useMemo(()=>{
    const counts = {SUCCESS:0,FAILED:0,PARTIAL:0,ACTIVE:0,UNKNOWN:0};
    for(const row of shown){
      const outcome=sessionOutcome(row);
      const active=['ACTIVE','IN_PROGRESS','ONGOING'].includes(String(row.state??'').toUpperCase());
      counts[outcome==='—'?(active?'ACTIVE':'UNKNOWN'):outcome]++;
    }
    return counts;
  },[shown]);
  const categories = [
    ['SUCCESS','Succès','bg-success'],['FAILED','Échecs','bg-danger'],['ACTIVE','En cours','bg-brand'],
    ['PARTIAL','Partiels','bg-warning'],['UNKNOWN','Inconnus','bg-track'],
  ];
  const outcomeSummary=categories.map(([key,label])=>`${t(label)} ${outcomes[key]}`).join(' · ');
  const cell = (c,r) => {
    const v = c.v(r);
    if (c.attributeColumn) return <span className={c.reason(r)==='value'?undefined:'text-subtle'}>{String(v)}</span>;
    if (c.protocolColumn) { const field=protocolValues[String(r.session_id??r.id)]?.[fieldKey(c.protocolColumn)]; const proof=records(field?.proof); const raw=protocolFieldDisplay(field).raw; return <button type="button" disabled={!proof.length} onClick={event=>{event.stopPropagation();setSel(r.key ?? r.id);}} title={[raw!=null?`valeur brute : ${raw}`:null,...proof.map(item=>`${item.capture_id}·${item.seq} · ${item.event_id}`)].filter(Boolean).join('\n')||undefined} className="block w-full truncate text-left disabled:cursor-default">{String(v)}</button>; }
    if (c.k==='start' && Array.isArray(r.matched_criteria) && r.matched_criteria.length) return <span>{String(v)}{r.matched_criteria.map((hit,index)=><button type="button" key={`${hit.criterion_index}-${hit.event_id}-${index}`} onClick={event=>{event.stopPropagation();setSel(r.key ?? r.id);}} title={`${hit.capture_id}·${hit.seq} · ${hit.event_id}`} className="ml-1 rounded bg-success-soft px-1 text-[10px] font-semibold text-success">✓ C{Number(hit.criterion_index)+1}</button>)}</span>;
    if (c.k==='res') return v==='—'
      ? <span className="text-muted-foreground" title={t('Aucun résultat de procédure fourni pour cette session')}>—</span>
      : <VerdictBadge v={v}/>;
    if (c.k==='sub') {
      if(v==='—') return <span className="text-subtle" title="Identité chargée à l’ouverture de la session">—</span>;
      return <>{v}{r.subscriber_session_count!=null && <span className="ml-1 rounded bg-brand-soft text-brand px-1 text-[11px] font-sans font-semibold">{r.subscriber_session_count} sessions</span>}</>;
    }
    if (c.k==='proc') return compactProcedure(v)||'—';
    if (c.k==='ifc') return <span className="flex gap-1">{[...new Set(r.interfaces ?? [])].map(i=><Tag key={i} i={i}/>)}</span>;
    if (c.k==='ifaces') { const list=interfaceEventsOf(r); return list.length?<span className="whitespace-nowrap">{list.map(item=><span className="mr-1" key={item.name} title={item.events==null?`${interfaceProtocolLabel(item.name)} · nombre non servi`:`${interfaceProtocolLabel(item.name)} · ${item.events} events`}><Tag i={item.name}/></span>)}</span>:<span className="text-subtle">—</span>; }
    if (c.identity) {
      // 2.4.0 (ANR1 #10) — distinction stricte :
      //   undefined => pas encore chargé pour cette session
      //                → « ouvrir la session » (contrat d'origine).
      //   null       => oiran-api a répondu mais vault vide
      //                → « non observé » (preuve API).
      //   object     => shape complète ou compacte 2.15.0, on
      //                extrait valeur + preuves.
      if (r.identities === undefined) return <span className="text-subtle font-sans" title="Identité chargée à l’ouverture de la session">—</span>;
      const values = identityProofs(r.identities,c.kind).filter(proof=>c.kind==='subscriber'||isGridPseudonym(proof.value));
      const extra = Math.max(0, values.length - 1);
      const title = values.map(x=>`${x.value} — ${x.role} — ${x.capture_id}·${x.packet_number}`).join('\n');
      return <span className="font-mono" title={title||undefined}>{v==='—'?t('non observé'):v}{extra>0&&<span className="ml-1 rounded bg-brand-soft text-brand px-1 font-sans text-[10px]">+{extra}</span>}</span>;
    }
    if (c.k==='cause') return <span className={`inline-flex items-center gap-1.5 ${r.causeKind==='failure'||sessionOutcome(r)==='FAILED'?'text-danger':'text-muted-foreground'}`}><span>{v}</span>{r.causeKind&&<span className={`rounded border px-1 py-0.5 text-[10px] ${r.causeKind==='failure'?'border-danger-line bg-danger-soft text-danger':'border-border bg-surface-2 text-muted-foreground'}`}>{r.causeKind==='failure'?'échec':'normal'}</span>}</span>;
    return v;
  };
  const queryHeaderGroups = [];
  if(queryMode) {
    for(const column of visibleCols.slice(pinnedCount)) {
      const label = XDR_COLUMNS.some(item=>item.key===column.k) ? 'VUE xDR'
        : column.protocolColumn?.interface
          ?? (queryDraft.interfaces||[]).find(name=>(SESSION_QUERY_INTERFACE_COLUMNS[name]||[]).some(([key])=>key===column.k))
          ?? '';
      const previous = queryHeaderGroups.at(-1);
      if(previous?.label===label) previous.count++;
      else queryHeaderGroups.push({key:column.k,label,count:1});
    }
  }
  return (
    <section className="analyzer-panel flex flex-col min-h-0 bg-card shrink-0 border border-border" style={{height}}>
      <div className="analyzer-session-toolbar shrink-0 border-b border-border">
        <span className="text-[13px] font-semibold text-foreground">Sessions</span>
        {protocolColumns.error?.code==='FIELD_NOT_EXPOSABLE'&&<span role="alert" className="text-[11.5px] text-warning">Colonne de protocole refusée : champ d'identité ou de clé (FIELD_NOT_EXPOSABLE).</span>}
        <select aria-label={t('Filtrer par interface')} value={ifaceFilter.name} onChange={event=>setIfaceFilter(f=>({...f,name:event.target.value}))} className="h-7 rounded-md border border-border bg-card px-1.5 text-[12px]"><option value="">{t('Toutes interfaces')}</option>{ifaceNames.map(name=><option key={name} value={name}>{interfaceProtocolLabel(name)}</option>)}</select>
        <select aria-label={t("Mode du filtre d'interface")} value={ifaceFilter.mode} onChange={event=>setIfaceFilter(f=>({...f,mode:event.target.value}))} className="h-7 rounded-md border border-border bg-card px-1.5 text-[12px]"><option value="via">{t('Passe par')}</option><option value="without">{t('Sans')}</option></select>
        <div className="analyzer-search flex-1 h-7 rounded-md border border-border flex items-center gap-1.5 px-2 focus-within:border-[var(--app-accent)]">
          <I d={ic.search} c="w-[14px] h-[14px] text-muted-foreground"/>
          {conds.map((c,i) => { const identity=['IMSI','TMSI','S-TMSI','M-TMSI','IMEI','MSISDN'].includes(c[0]); const param=c[0]==='Paramètre'&&c[5]; return <ConditionBadge key={i} field={param?c[5]:c[0]} value={identity?(c[1]==='masqué'?'masqué':String(c[1]).length>4?'••••'+String(c[1]).slice(-4):c[1]):param?c[7]:c[1]} op={param&&c[2]==='dans'?'∈':(c[2]||'=')} className="pr-1"><button onClick={()=>setConds(conds.filter((_,j)=>j!==i))} aria-label="Retirer" className="opacity-70 hover:opacity-100"><I d={ic.x} c="w-3 h-3"/></button></ConditionBadge>; })}
          <input aria-label={t('Rechercher dans les sessions')} value={txt} onChange={e=>setTxt(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter'&&txt){ const f=FIELDS.find(x=>x[1].some(v=>v.toLowerCase()===txt.toLowerCase())); if(f){ setConds([...conds,[f[0],f[1].find(v=>v.toLowerCase()===txt.toLowerCase())]]); setTxt(''); } } }}
            placeholder={t('Rechercher dans les sessions…')} className="flex-1 min-w-[140px] outline-none text-[12.5px] placeholder:text-subtle"/>
        </div>
        <details className="analyzer-session-summary relative text-[12px] text-muted-foreground" title={outcomeSummary}><summary className="flex items-center gap-2 cursor-pointer">
          <span className="text-foreground">{demo || sessions.data || rows.length ? shown.length : '—'}</span> sessions
          <div className="analyzer-result-bar" aria-hidden="true">{categories.map(([key,,color])=><i key={key} className={color} style={{width:shown.length?100*outcomes[key]/shown.length+'%':0}}/>)}</div>
          <span>{outcomes.FAILED} {t('échecs')}</span>
          </summary>
          <dl className="absolute right-0 top-full z-30 mt-1 min-w-32 rounded-md border border-border bg-card p-2">
            {categories.map(([key,label])=><div key={key} className="flex justify-between gap-2"><dt>{t(label)}</dt><dd className="text-foreground">{outcomes[key]}</dd></div>)}
          </dl>
        </details>
        <SessionColumnManager english={english} columns={orderedCols.map(c=>({k:c.k,l:SESSION_COLUMN_LABELS[c.k]??t(c.l),visible:columnShown(c),mandatory:mandatoryColumn(c),...(c.attributeColumn?{attribute:c.attributeColumn}:{})}))}
          onToggle={(key,visible)=>{updateColumnConfig({visibility:{...columnConfigRef.current.visibility,[key]:visible}});if(sort?.[0]===key)setSort(null);}}
          onShowAll={()=>updateColumnConfig({visibility:showAllColumns(columnKeys)})}
          onHideAll={()=>{updateColumnConfig({visibility:hideAllColumns(columnKeys,orderedCols.filter(mandatoryColumn).map(c=>c.k))});setSort(null);}}
          onDefault={defaultColumns} onReorder={(moved,target)=>updateColumnConfig({order:moveKey(columnKeys,moved,target)})}
          onAdd={()=>setAttributeBuilder({column:null})} onEdit={column=>setAttributeBuilder({column})} onDuplicate={duplicateAttribute} onDelete={column=>deleteAttribute(attributeColumnKey(column))}/>
        {attributeBuilder&&<AttributeColumnBuilder key={attributeBuilder.column?.id??'new'} initial={attributeBuilder.column} english={english} queryApi={queryApiEnabled}
          positions={visibleCols.filter(c=>!attributeBuilder.column||c.k!==attributeColumnKey(attributeBuilder.column)).map(c=>({k:c.k,l:SESSION_COLUMN_LABELS[c.k]??t(c.l)}))}
          onCancel={()=>setAttributeBuilder(null)} onSubmit={submitAttributeColumn}/>}
        <button onClick={onEdit} className="h-7 px-2.5 rounded-md border border-border text-[12px] flex items-center gap-1.5 text-ink-2 hover:bg-surface-2"><I d={ic.search} c="w-3.5 h-3.5"/>{t('Modifier la requête')}</button>
        <div className="relative">
          <button onClick={()=>{setMore(m=>!m);setManageCols(false);}} title={t("Plus d'actions")} aria-expanded={more} onKeyDown={e=>{if(e.key==='Escape')closeMore();}} className="relative z-40 h-7 w-7 rounded-md border border-border grid place-items-center text-ink-2 hover:bg-surface-2">⋯</button>
          {more && <><div className="fixed inset-0 z-30" onClick={closeMore}/>{manageCols ? <div role="dialog" aria-label={t('Gérer les colonnes')} className="absolute right-0 top-8 z-40 w-80 bg-card border border-border rounded-lg shadow-lg text-[12.5px] overflow-hidden">
            <div className="h-9 px-3 flex items-center border-b border-border"><button onClick={()=>setManageCols(false)} aria-label="Retour aux actions" className="mr-2 text-muted-foreground hover:text-foreground">←</button><span className="font-semibold text-foreground">{t('Gérer les colonnes')}</span><button onClick={()=>queryMode?onColumnsChange?.(defaultQueryColumns(queryDraft.interfaces||[])):setHiddenCols([])} className="ml-auto text-[11.5px] text-brand">{t("Tout afficher")}</button></div>
            <div className="max-h-[420px] overflow-auto scroll-thin p-2.5 space-y-3">
              <section aria-label={t('Ordre et colonnes figées')}>
                <div className="flex justify-between px-1 text-[11px] text-muted-foreground"><span>{t('Ordre et colonnes figées')}</span><button type="button" className="text-brand" onClick={()=>{setColumnLayout({order:[],pinned:PINNED_SESSION_COLUMNS});updateColumnConfig({order:[]});}}>{t('Restaurer')}</button></div>
                {(columnLayout.hidden??[]).map(key=>{
                  const column=GRID_COLS.find(item=>item.k===key)??customGridCols.find(item=>item.k===key);
                  return column&&<button type="button" className="mr-2 text-brand" key={key} onClick={()=>setColumnLayout(previous=>({...previous,hidden:previous.hidden.filter(item=>item!==key)}))}>{t('Afficher')} {t(column.l)}</button>;
                })}
                {visibleCols.map((column,index)=><div className="flex h-7 items-center gap-1 px-1" key={column.k}>
                  <span className="flex-1 truncate" title={t(column.l)}>{t(column.l)}</span>
                  <button type="button" disabled={index===0||index===preferredPinnedCount} aria-label={`${t('Monter')} ${t(column.l)}`} onClick={()=>moveColumn(index,-1)} className="px-1 disabled:opacity-30">↑</button>
                  <button type="button" disabled={index===visibleCols.length-1||index===preferredPinnedCount-1} aria-label={`${t('Descendre')} ${t(column.l)}`} onClick={()=>moveColumn(index,1)} className="px-1 disabled:opacity-30">↓</button>
                  {!column.required&&<button type="button" className="px-1 text-muted-foreground" aria-label={`${t('Masquer')} ${t(column.l)}`} onClick={()=>setColumnLayout(previous=>({...previous,hidden:[...(previous.hidden??[]),column.k]}))}>×</button>}
                  <input type="checkbox" className="accent-[var(--app-accent)]" aria-label={`${t('Figer')} ${t(column.l)}`} checked={columnLayout.pinned.includes(column.k)} onChange={()=>setColumnLayout(previous=>({...previous,pinned:previous.pinned.includes(column.k)?previous.pinned.filter(key=>key!==column.k):[...previous.pinned,column.k]}))}/>
                </div>)}
              </section>
            {queryMode?<><section aria-label="Base"><div className="px-1 mb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Base</div>{SESSION_QUERY_BASE_COLUMN_KEYS.map(key=>GRID_COLS.find(c=>c.k===key)).filter(Boolean).map(c=><label key={c.k} className="h-7 px-1 flex items-center gap-2 rounded cursor-not-allowed"><input type="checkbox" aria-label={c.l} checked disabled/><span>{c.l}</span><span className="ml-auto text-[11px] text-subtle">verrouillée</span></label>)}</section><section aria-label="Vue xDR"><div className="px-1 mb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Vue xDR (par défaut)</div>{XDR_COLUMNS.filter(column=>!SESSION_QUERY_BASE_COLUMN_KEYS.includes(column.key)).map(column=>{const c=GRID_COLS.find(item=>item.k===column.key);return c?<label key={column.key} className="h-7 px-1 flex items-center gap-2 rounded hover:bg-surface-2 cursor-pointer"><input type="checkbox" aria-label={`xDR · ${column.label}`} checked={(queryDraft.variableColumns||[]).includes(c.k)} onChange={()=>toggleCol(c)}/><span>{column.label}</span>{column.status!=='served'&&<span className="ml-auto text-[11px] text-subtle">{catalogStatusLabel(column.status)}</span>}</label>:null;})}</section>{COLUMN_CATALOG.map(group=><section key={group.group} aria-label={group.group}><div className="px-1 mb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{group.group}</div>{group.columns.map(column=>{const c=column.gridKey?GRID_COLS.find(item=>item.k===column.gridKey):null;const reason=catalogStatusLabel(column.status);return c?<label key={column.label} className="h-7 px-1 flex items-center gap-2 rounded hover:bg-surface-2 cursor-pointer"><input type="checkbox" aria-label={column.label} checked={(queryDraft.variableColumns||[]).includes(c.k)} onChange={()=>toggleCol(c)}/><span>{column.label}</span></label>:<label key={column.label} className="h-7 px-1 flex items-center gap-2 rounded cursor-not-allowed text-subtle"><input type="checkbox" aria-label={column.label} checked={false} disabled/><span>{column.label}</span><span className="ml-auto text-[11px]">{reason}</span></label>;})}</section>)}<section aria-label="Colonnes de protocole"><div className="px-1 mb-1 flex items-center text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Colonnes de protocole<button type="button" onClick={()=>{setManageCols(false);setAddProtocolColumn(true);}} className="ml-auto normal-case tracking-normal font-semibold text-brand">+ Ajouter</button></div>{customColumns.length?customColumns.map(column=>{const header=protocolColumnHeader(column);return <div key={column.id} className="h-7 px-1 flex items-center gap-2 rounded"><span className="min-w-0 flex-1 truncate" title={column.param_path}>{header}</span><span className="text-[11px] text-subtle">{PROTOCOL_COLUMN_MODES.find(mode=>mode.value===column.mode)?.label??column.mode}</span><button type="button" aria-label={`Retirer ${header}`} onClick={()=>removeCustomColumn(column.id)} className="text-muted-foreground hover:text-foreground">×</button></div>;}):<div className="px-1 text-[11.5px] text-subtle">N'importe quel champ observé, de n'importe quel message.</div>}</section>{(queryDraft.interfaces||[]).map(name=><details key={name} open aria-label={interfaceProtocolLabel(name)}><summary className="px-1 mb-1 cursor-pointer text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{interfaceProtocolLabel(name)}</summary>{(SESSION_QUERY_INTERFACE_COLUMNS[name]||[]).map(([key,label])=>{const c=GRID_COLS.find(column=>column.k===key);return c?<label key={key} className="h-7 px-1 flex items-center gap-2 rounded hover:bg-surface-2 cursor-pointer"><input type="checkbox" aria-label={`${interfaceProtocolLabel(name)} · ${label}`} checked={(queryDraft.variableColumns||[]).includes(key)} onChange={()=>toggleCol(c)}/><span>{label}</span></label>:null;})}</details>)}</>:GRID_GROUPS.map(group=><section key={group.k} aria-label={group.l}><div className="px-1 mb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{group.l}</div>{GRID_COLS.filter(c=>c.g===group.k&&!c.queryOnly).map(c=><label key={c.k} className={`h-7 px-1 flex items-center gap-2 rounded hover:bg-surface-2 ${c.required?'cursor-not-allowed':'cursor-pointer'}`}><input type="checkbox" aria-label={c.l} checked={!hiddenCols.includes(c.k)} disabled={c.required} onChange={()=>toggleCol(c)}/><span>{c.l}</span>{c.required&&<span className="ml-auto text-[11px] text-subtle">obligatoire</span>}</label>)}</section>)}
            </div>
            <div className="p-2 border-t border-border text-[11px] text-muted-foreground">{queryMode?'Les choix sont enregistrés avec la requête.':'Les choix sont enregistrés dans ce navigateur.'}</div>
          </div> : addProtocolColumn ? <div role="dialog" aria-label="Ajouter une colonne de protocole" className="absolute right-0 top-8 z-40 w-[40rem] rounded-lg border border-border bg-card p-4 shadow-lg"><div className="flex items-center"><span className="font-semibold">Ajouter une colonne de protocole</span><button type="button" onClick={()=>setAddProtocolColumn(false)} className="ml-auto text-muted-foreground">×</button></div>{queryApiEnabled?<><div className="mt-3 flex gap-2"><input aria-label="Rechercher un paramètre après affichage" value={protocolSearch} onChange={event=>setProtocolSearch(event.target.value)} placeholder="Rechercher un paramètre observé" className="h-8 min-w-64 flex-1 rounded border border-border px-2 text-[12px]"/><label className="flex items-center gap-1 text-[11.5px] text-muted-foreground"><input type="checkbox" aria-label="Toutes les interfaces" checked={protocolAllInterfaces} onChange={event=>setProtocolAllInterfaces(event.target.checked)}/>Toutes les interfaces</label><select aria-label="Agrégation après affichage" value={protocolMode} onChange={event=>setProtocolMode(event.target.value)} className="h-8 rounded border border-border bg-card px-2 text-[12px]">{PROTOCOL_COLUMN_MODES.map(mode=><option key={mode.value} value={mode.value}>{mode.label}</option>)}</select></div><div className="mt-2 max-h-64 overflow-auto rounded border border-border p-1">{!protocolSearch.trim()?<><div className="p-2 text-[12px] text-muted-foreground">Tapez un nom de paramètre (ex. amf, cause, snssai), ou parcourez les champs observés.</div><FieldColumnExplorer catalog={protocolCatalog.data?.data} loading={protocolCatalog.isFetching} error={protocolCatalog.isError&&!protocolCatalog.isFetching?protocolCatalog.error:null} onRetry={()=>protocolCatalog.refetch()} onPick={addCustomColumn}/></>:protocolSearchResults.isFetching?<div className="p-2 text-[12px] text-muted-foreground">Recherche…</div>:protocolSearchResults.isError?<div role="alert" className="p-2 text-[12px] text-warning">{protocolSearchErrorText(protocolSearchResults.error)} <button type="button" onClick={()=>protocolSearchResults.refetch()} className="underline">Réessayer</button></div>:records(protocolSearchResults.data?.data?.results).length===0?<div className="p-2 text-[12px] text-muted-foreground">Aucun paramètre observé pour « {protocolSearch.trim()} ».</div>:records(protocolSearchResults.data?.data?.results).map((item,position)=>!item.param_path?<div key={`message-${item.interface}-${item.protocol}-${item.message}-${position}`} className="px-2 pt-2 text-[11px] font-semibold text-muted-foreground">{interfaceProtocolLabel(item.interface,item.protocol)} · {item.message}</div>:<button type="button" key={`${item.interface}-${item.protocol}-${item.message}-${item.param_path}-${position}`} onClick={()=>addCustomColumn(item)} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[11.5px] hover:bg-surface-2"><InterfaceBadge name={item.interface} protocol={item.protocol}/><span className="font-mono">{item.message} · {item.param_path}</span><span className="ml-auto">+</span></button>)}</div><div className="mt-2 text-[11px] text-muted-foreground">Les valeurs sont chargées par POST /sessions/columns, sans relancer la requête.</div></>:<><div className="mt-3 rounded-md border border-dashed border-border bg-surface-2 p-3 text-[12px] text-muted-foreground">Arbre des paramètres, agrégation et calcul sur tout le résultat disponibles avec oiran-api 2.19.0.</div><button type="button" disabled className="mt-3 h-8 rounded-md border border-border px-3 text-[12px] opacity-50">GET /api/v1/sessions/catalog</button></>}</div> : <div className="absolute right-0 top-8 z-40 w-60 bg-card border border-border rounded-lg shadow-lg py-1 text-[12.5px]">
            <button onClick={()=>setManageCols(true)} className="w-full px-3 h-8 flex items-center gap-2 hover:bg-surface-2"><I d={ic.cols} c="w-3.5 h-3.5 text-muted-foreground"/>{t('Gérer les colonnes')}</button>
            {queryMode&&<button onClick={()=>setAddProtocolColumn(true)} className="w-full px-3 h-8 flex items-center gap-2 hover:bg-surface-2"><I d={ic.plus} c="w-3.5 h-3.5 text-muted-foreground"/>Ajouter une colonne de protocole</button>}
            <button onClick={()=>{setGrouped(g=>!g);closeMore();}} aria-pressed={grouped} className="w-full px-3 h-8 flex items-center gap-2 hover:bg-surface-2"><I d={ic.cols} c="w-3.5 h-3.5 text-muted-foreground"/>{t(grouped?'Ne plus grouper':'Grouper par abonné')}</button>
            <button onClick={fitColumns} className="w-full px-3 h-8 flex items-center gap-2 hover:bg-surface-2"><I d={ic.cols} c="w-3.5 h-3.5 text-muted-foreground"/>{t("Ajuster les colonnes")}</button>
            <button onClick={resetCols} className="w-full px-3 h-8 flex items-center gap-2 hover:bg-surface-2"><I d={ic.cols} c="w-3.5 h-3.5 text-muted-foreground"/>{t("Réinitialiser les colonnes")}</button>
            <button onClick={closeMore} className="w-full px-3 h-8 flex items-center gap-2 hover:bg-surface-2"><I d={ic.dl} c="w-3.5 h-3.5 text-muted-foreground"/>{t("Exporter")}</button>
          </div>}</>}
        </div>
      </div>
      <div ref={gridViewport} className="flex-1 min-w-0 overflow-y-auto overflow-x-auto scroll-thin">
        <table ref={tableRef} className="analyzer-session-grid text-[12px] whitespace-nowrap border-separate border-spacing-0 table-fixed" style={{width:visibleCols.reduce((total,c)=>total+W(c),0)}}>
          <colgroup>{visibleCols.map(c=><col key={c.k} style={{width:W(c)}}/>)}</colgroup>
          <thead className="sticky top-0 z-20">
            {queryMode&&<tr>
              {pinnedCount>0&&<td colSpan={pinnedCount} className="sticky left-0 z-10 h-6 border-b border-r border-border bg-card"/>}
              {queryHeaderGroups.map(group=><th key={group.key} colSpan={group.count} className="h-6 overflow-hidden border-b border-r border-border bg-card px-2 text-left text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{interfaceProtocolLabel(group.label)}</th>)}
            </tr>}
            <tr>{visibleCols.map((c,k) => <th key={c.k} data-col-key={c.k} scope="col" title={t(c.l)} aria-label={t(c.l)} aria-sort={sort?.[0]===c.k?(sort[1]>0?'ascending':'descending'):'none'} onClick={()=>{if(!c.attributeColumn)setSort(s=>s?.[0]===c.k?(s[1]>0?[c.k,-1]:null):[c.k,1]);}} style={k<pinnedCount?{left:pinnedOffsets.get(c.k)}:undefined} className={`h-7 px-2 font-medium text-ink-2 analyzer-session-head border-b border-border cursor-pointer select-none hover:text-foreground ${k<pinnedCount?'sticky z-10':'relative'} ${k===pinnedCount-1?'analyzer-frozen-edge':''} ${['dur','comp'].includes(c.k)?'text-right':'text-left'}`}>
              {c.attributeColumn&&<button type="button" aria-label={`Retirer ${c.l}`} title="Retirer la colonne" onClick={event=>{event.stopPropagation();deleteAttribute(c.k);}} className="float-right ml-1 mr-1 text-muted-foreground hover:text-foreground">×</button>}
              {c.attributeColumn&&attributeStates.current[c.k]?.status==='error'&&<button type="button" aria-label={`${english?'Retry':'Réessayer'} ${c.l}`} title={english?'Extraction failed: retry':'Extraction en erreur : réessayer'} onClick={event=>{event.stopPropagation();attributeStates.current[c.k]?.retry?.();}} className="float-right ml-1 text-warning hover:text-foreground">↻</button>}
              <span className="block truncate">{c.lock && <I d={ic.lock} c="inline w-3 h-3 mr-1"/>}{t(c.l)}{c.pending&&<span className="ml-1 text-[10px] font-normal text-subtle" title="Donnée pas encore servie par l’Analyzer">à venir</span>}{sort?.[0]===c.k && <span className="ml-1 text-foreground">{sort[1]>0?'↑':'↓'}</span>}</span>
              <span role="separator" aria-orientation="vertical" aria-label={`${t('Redimensionner')} ${t(c.l)}`} aria-valuenow={W(c)}
                aria-valuemin={48} aria-valuemax={PINNED_SESSION_COLUMNS.includes(c.k)?280:800} tabIndex={0}
                onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();saveWidths({...widths,[c.k]:sessionColumnWidth(c,W(c)+(e.key==='ArrowLeft'?-12:12))});}}}
                onMouseDown={e=>resize(e,c)} onClick={e=>e.stopPropagation()} onDoubleClick={e=>{e.stopPropagation();const next={...widths};delete next[c.k];saveWidths(next);}} title="Redimensionner" className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-[var(--app-accent)]/40"/></th>)}</tr>
          </thead>
          <tbody>
            {(grouped ? groupBySubscriber(pageRows).flatMap(g=>{ const open=g.key==null||openGroups.includes(g.key); return [g.key==null?null:{__group:g.key,n:g.rows.length,open}, ...(open?g.rows:[])].filter(Boolean); }) : pageRows).map((r,rowIndex) => {
              if (r.__group) return <tr key={`g-${r.__group}`} onClick={()=>setOpenGroups(o=>o.includes(r.__group)?o.filter(x=>x!==r.__group):[...o,r.__group])} className="cursor-pointer"><td colSpan={visibleCols.length} className="h-7 px-2 border-b border-border bg-surface-2 text-[12px] font-medium text-foreground">{r.open?'▾':'▸'} Abonné <span className="font-mono" title={r.__group}>{shortPseudo(r.__group)}</span> <span className="ml-1 rounded bg-brand-soft text-brand px-1 text-[11px] font-semibold">{r.n} sessions</span></td></tr>;
              const on = sel===(r.key ?? r.id);
              const clickable = r.id != null;
              return (
                <tr key={r.key ?? r.id ?? `missing-session-${rowIndex}`} onClick={()=>{if(clickable)setSel(r.key ?? r.id);}} aria-selected={on} aria-disabled={!clickable} data-striped={rowIndex%2===1} className={`polaris-session-row group ${clickable?'cursor-pointer':'cursor-default opacity-70'}`}>
                  {visibleCols.map((c,k)=>{
                    const pinned = k<pinnedCount;
                    const value = c.t?c.t(r):c.v(r);
                    const copyable = (c.k==='num' && clickable) || (['sub','ue'].includes(c.k) && value && value!=='—' && value!=='masqué') || (c.attributeColumn && c.reason(r)==='value');
                    return <td key={c.k} title={c.pending?'Donnée pas encore servie par l’Analyzer':c.tip?c.tip(r):String(value??'')} style={pinned?{left:pinnedOffsets.get(c.k)}:undefined} className={`h-7 overflow-hidden px-2 border-b border-border-subtle ${c.mono?'font-mono text-[11.5px]':''} ${pinned?'sticky z-10':''} ${k===pinnedCount-1?'analyzer-frozen-edge':''} ${['dur','comp'].includes(c.k)?'text-right tabular-nums':''} ${c.pending?'text-subtle':'text-foreground'}`}>
                      <span className={copyable?'flex min-w-0 items-center gap-1':'block truncate'}><span className="block min-w-0 truncate">{cell(c,r)}</span>{copyable&&<CopyValue key={String(value)} value={String(value)} label={c.attributeColumn?(english?'Copy value':'Copier la valeur'):c.k==='num'?'Copier l’identifiant de session':c.k==='ue'?'Copier l’identifiant UE':'Copier l’abonné'}/>}</span>
                    </td>;
                  })}
                </tr>
              );
            })}
            {shown.length===0 && <tr><td colSpan={visibleCols.length} className="px-3 py-8 text-left text-muted-foreground">{t(q?'Aucune session ne correspond à la recherche':demo||sessions.data?'Aucune session':'POLARIS non connecté')}</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="h-8 shrink-0 flex items-center gap-3 px-3 border-t border-border bg-card text-[12px] text-ink-2 whitespace-nowrap overflow-hidden">
        <span className="tabular-nums">{shown.length ? `${(cur-1)*size+1}–${Math.min(cur*size,shown.length)}` : '0'} {t('sur')} <b>{shown.length}</b> sessions</span>
        <label className="ml-auto flex items-center gap-1.5 text-muted-foreground">{t('Lignes par page')}
          <select aria-label={t('Lignes par page')} value={size} onChange={e=>setSize(Number(e.target.value))} className="h-6 px-1 rounded border border-border bg-card text-foreground outline-none">{[10,25,50,100].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
        <nav aria-label={t('Pagination des sessions')} className="flex items-center gap-0.5">
          {[['|<',1,'Première page'],['<',cur-1,'Page précédente']].map(([l,p,a])=><button key={a} aria-label={t(a)} disabled={cur<=1} onClick={()=>setPage(p)} className="h-6 min-w-6 px-1 rounded text-ink-2 hover:bg-muted disabled:opacity-30 disabled:hover:bg-transparent">{l}</button>)}
          {pages>1 && pageItems(cur,pages).map((p,i)=>p==='…'?<span key={'g'+i} className="px-1 text-subtle">…</span>:<button key={p} aria-current={p===cur?'page':undefined} onClick={()=>setPage(p)} className={`h-6 min-w-6 px-1.5 rounded tabular-nums ${p===cur?'bg-[var(--app-accent)] text-white font-medium':'hover:bg-muted'}`}>{p}</button>)}
          {[['>',cur+1,'Page suivante'],['>|',pages,'Dernière page']].map(([l,p,a])=><button key={a} aria-label={t(a)} disabled={cur>=pages} onClick={()=>setPage(p)} className="h-6 min-w-6 px-1 rounded text-ink-2 hover:bg-muted disabled:opacity-30 disabled:hover:bg-transparent">{l}</button>)}
        </nav>
      </div>
    </section>
  );
}

const demoMessageNumber = (d,k) => d.evidence ? null : k+1;
const isCause = m => !!(m && m[4] && /^cause|code|result/i.test(m[4]));
function useWidth() {
  const ref = useRef(null); const [w,setW] = useState(900);
  useEffect(()=>{ if(!ref.current) return; const ro = new ResizeObserver(e=>setW(Math.floor(e[0].contentRect.width))); ro.observe(ref.current); return ()=>ro.disconnect(); },[]);
  return [ref,w];
}
function Ladder({d,sel,setSel,lens,hidden,collapsed,width,zoom=1,timers=false,allowed}) {
  const nodes=useMemo(()=>orderLadderNodes(d.msgs.flatMap(message=>message[2].split(' → '))),[d.msgs]);
  const nodeCount = nodes.length;
  const firstNode = 284;
  const rightMargin = timers ? 138 : 86;
  const intervals = Math.max(1,nodeCount-1);
  const W = Math.max(640,firstNode+intervals*105+rightMargin,Math.round(width*zoom));
  const spacing = Math.min((nodeCount<=2?210:260)*Math.max(1,zoom),(W-firstNode-rightMargin)/intervals);
  const x = k => firstNode + k*spacing;
  const ROW = 29, TOP = 0;
  const procedureKey = p => `${p[0]}:${p[3] ?? p[1]}`;
  const inCollapsed = k => d.procs.some(p=>collapsed.includes(procedureKey(p)) && k>=p[1] && k<=p[2]);
  const vis = d.msgs.map((m,k)=>k).filter(k=>!hidden.includes(d.msgs[k][0]) && !inCollapsed(k) && (!allowed || allowed.has(k)));
  // 2.9.1 (W3) — libellé complet : place jusqu'au bord droit, deux lignes
  // au besoin (rangée plus haute), « … » seulement au-delà.
  const ROW2 = 40;
  const labels = vis.map(k => {
    const m = d.msgs[k];
    const [a,b] = m[2].split(' → ').map(s=>nodes.indexOf(s));
    const full = m[1] + (m[3] ? '  ·  '+m[3] : '');
    // Timers affichés à W-8 (ancrés à droite) : 48 px réservés (relecture CLAUDE1 7390329970).
    const space = ladderLabelSpace(timers ? W-58 : W, x(a), x(b));
    return { full, ...ladderLabel(full, space) };
  });
  const tops = []; let acc = TOP;
  for (const label of labels) { tops.push(acc); acc += label.lines.length > 1 ? ROW2 : ROW; }
  const H = acc + 12;
  const lensCause = lens && d.msgs.some(m=>m[5]===lens && isCause(m));
  return (
    <div style={{width:W}}>
    <svg width={W} height="34" className="analyzer-ladder-header select-none" aria-label={t('Nœuds du Ladder')}>
      <text x="8" y="21" fontSize="11" fill="var(--muted-foreground)">#</text>
      <text x="38" y="21" fontSize="11" fill="var(--muted-foreground)">{t('Heure UTC')}</text>
      <text x="125" y="21" fontSize="11" fill="var(--muted-foreground)">Interface</text>
      {nodes.map((nd,k)=><g key={nd} data-flow-node={nd}><CallFlowEntity x={x(k)} name={nd} compact/></g>)}
    </svg>
    <svg width={W} height={H} className="block select-none" aria-label="Call Flow">
      {vis.length===0 && <text x={W/2} y={TOP+20} textAnchor="middle" fontSize="12" fill="var(--muted-foreground)">{t("Aucun message visible")}</text>}
      {vis.map((k,row) => {
        const m = d.msgs[k];
        const [a,b] = m[2].split(' → ').map(s=>nodes.indexOf(s));
        const { full, lines } = labels[row];
        const rowH = lines.length > 1 ? ROW2 : ROW;
        const y = tops[row] + rowH - 12, x1 = x(a), x2 = x(b), c = interfaceInk(m[0]);
        const on = sel===k, lit = lens && m[5]===lens, cause = isCause(m);
        const pstart = d.procs.find(p=>p[1]===k);
        return (
          <g key={k} role="button" tabIndex={on?0:-1} aria-label={full} aria-pressed={on} data-selected={on} data-lens={Boolean(lit)}
            style={{'--analyzer-lens':lensCause?'var(--danger-soft)':'var(--warning-soft)'}}
            onClick={()=>setSel(k)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSel(k);}}} className="analyzer-flow-row cursor-pointer">
            <title>{`${k+1}. ${interfaceProtocolLabel(m[0],d.evidence?.[k]?.protocol)} · ${full} · ${m[2]}${m[4]?` · ${m[4]} ${m[5]}`:''}`}</title>
            <rect className="analyzer-flow-bg" x="0" y={tops[row]} width={W} height={rowH}/>
            {nodes.map((node,i)=><CallFlowLifeline key={node} x={x(i)} top={tops[row]} bottom={tops[row]+rowH}/>)}
            <line x1="0" x2={W} y1={tops[row]+rowH-.5} y2={tops[row]+rowH-.5} stroke="var(--border-subtle)"/>
            {on && <rect x="0" y={y-rowH+12} width="3" height={rowH} fill="var(--app-accent)"/>}
            <text x="8" y={y+4} fontSize="10.5" fill="var(--subtle)" fontFamily="Geist Mono">{String(d.evidence?.[k]?.seq ?? k+1).padStart(2,'0')}</text>
            <text x="38" y={y+4} fontSize="10.5" fill="var(--muted-foreground)" fontFamily="Geist Mono">{fmtUtc(timeOf(d.evidence?.[k]))}</text>
            <foreignObject x="125" y={y-11} width="91" height="22">
              <InterfaceBadge name={m[0]} protocol={d.evidence?.[k]?.protocol} className="max-w-full truncate"/>
            </foreignObject>
            {pstart && (() => {
              const full = procedureDisplayName(pstart[0]);
              const shown = compactProcedure(full);
              return <foreignObject x="216" y={y-6} width="62" height="16"><div className="truncate text-[10px] text-muted-foreground" title={full}>{shown}</div></foreignObject>;
            })()}
            {timers && row>0 && (()=>{const a=timeOf(d.evidence?.[vis[row-1]]), b=timeOf(d.evidence?.[k]); return a!=null&&b!=null ? <text x={W-8} y={y+4} textAnchor="end" fontSize="10" fill="var(--subtle)" fontFamily="Geist Mono">+{fmtDuration(b-a)}</text> : null;})()}
            <CallFlowArrow x1={x1} x2={x2} y={y} color={c} selected={on} compact/>
            <text x={Math.min(x1,x2)+7} y={y-5-(lines.length-1)*13} fontSize="11.5" fill="var(--foreground)" fontWeight={on?600:450}>{lines.map((line,i)=>{
              const separator=m[3]?line.indexOf('·'):-1;
              return <tspan key={i} x={Math.min(x1,x2)+7} dy={i===0?0:13}>
                {separator<0?line:<>{line.slice(0,separator)}<tspan fill="var(--muted-foreground)" fontWeight="400">{line.slice(separator)}</tspan></>}
              </tspan>;
            })}</text>
            {cause && <g><rect x={Math.max(x1,x2)+8} y={y-9} width={(m[5].length+7)*6.4} height="17" rx="4" fill="var(--danger-soft)" stroke="var(--danger-line)"/><text x={Math.max(x1,x2)+14} y={y+3} fontSize="10.5" fill="var(--danger)" fontWeight="600">{m[4].replace(/^cause /,'')} {m[5]}</text></g>}
          </g>
        );
      })}
    </svg></div>
  );
}

function usePopover() {
  const [open,setOpen] = useState(false); const ref = useRef(null);
  useEffect(()=>{ if(!open) return; const down=e=>{ if(ref.current && !ref.current.contains(e.target)) setOpen(false); }; const key=e=>{ if(e.key==='Escape') setOpen(false); };
    document.addEventListener('mousedown',down); document.addEventListener('keydown',key); return ()=>{ document.removeEventListener('mousedown',down); document.removeEventListener('keydown',key); }; },[open]);
  return [open,setOpen,ref];
}
// 2.9.1 (W6) — une seule rangée d'outils : les actions rares dans un menu « … »,
// aucune fonction retirée.
function LadderMore({children}) {
  const [open,setOpen,ref] = usePopover();
  return <div ref={ref} className="relative shrink-0">
    <button onClick={()=>setOpen(v=>!v)} aria-expanded={open} aria-haspopup="menu" title="Plus d'outils du Ladder" className="h-7 w-7 rounded-md border border-border text-ink-2 hover:bg-surface-2">⋯</button>
    {open && <div role="menu" aria-label="Outils du Ladder" className="absolute right-0 top-8 z-40 min-w-[13rem] rounded-lg border border-border bg-card p-1.5 shadow-lg flex flex-col gap-1 [&_button]:h-7 [&_button]:w-full [&_button]:justify-start">{children}</div>}
  </div>;
}
function LadderFilter({flow,value,onApply}) {
  const [open,setOpen,ref] = usePopover(); const [draft,setDraft] = useState(value); const [pq,setPq] = useState('');
  useEffect(()=>{ if(open) setDraft(value); },[open]);
  const opts = useMemo(()=>filterOptions(flow),[flow]);
  const toggle = (key,v) => setDraft(d=>({...d,[key]:d[key].includes(v)?d[key].filter(x=>x!==v):[...d[key],v]}));
  const active = filterActive(value);
  const H = ({children}) => <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-1">{children}</div>;
  const sel = "h-7 w-full px-1.5 rounded border border-border bg-card text-[12px] outline-none focus:border-[var(--app-accent)]";
  return <div ref={ref} className="relative shrink-0">
    <button onClick={()=>setOpen(o=>!o)} aria-expanded={open} className={`h-7 px-2 rounded-md border text-[12px] flex items-center gap-1.5 ${active?'border-[var(--app-accent)] text-brand':'border-border text-ink-2 hover:bg-surface-2'}`}>
      <I d="M3 5h18l-7 8v5l-4 2v-7z" c="w-3.5 h-3.5"/>{t("Filtrer")}{active && <span aria-label={t("Filtres actifs")} className="w-1.5 h-1.5 rounded-full bg-[var(--app-accent)]"/>}</button>
    {open && <div role="dialog" aria-label={t("Filtres du Ladder")} className="absolute right-0 top-8 z-40 w-[300px] bg-card border border-border rounded-lg shadow-lg flex flex-col max-h-[420px] text-[12px] text-foreground">
      <div className="flex-1 overflow-auto scroll-thin p-3 space-y-3">
        <section><H>{t("Procédures")}</H>
          <input aria-label={t("Rechercher une procédure")} value={pq} onChange={e=>setPq(e.target.value)} placeholder="Rechercher…" className={sel+" mb-1.5"}/>
          <div className="flex gap-3 mb-1 text-[11.5px]"><button onClick={()=>setDraft(d=>({...d,procs:[]}))} className="text-brand">{t("Tout sélectionner")}</button><button onClick={()=>setDraft(d=>({...d,procs:opts.procs}))} className="text-brand">{t("Tout désélectionner")}</button></div>
          {opts.procs.filter(p=>p.toLowerCase().includes(pq.toLowerCase())).map(p=><label key={p} className="flex items-center gap-2 h-6 cursor-pointer"><input type="checkbox" checked={!draft.procs.includes(p)} onChange={()=>toggle('procs',p)}/><span className="truncate">{procedureDisplayName(p)}</span></label>)}
          {opts.procs.length===0 && <div className="text-muted-foreground">{t("Aucune procédure.")}</div>}
        </section>
        <section><H>Messages</H><div className="space-y-1.5">
          <input aria-label={t("Nom de message")} value={draft.text} onChange={e=>setDraft(d=>({...d,text:e.target.value}))} placeholder={t("Nom de message…")} className={sel}/>
          <select aria-label={t("Type de message")} value={draft.type} onChange={e=>setDraft(d=>({...d,type:e.target.value}))} className={sel}><option value="">{t("Tous les types")}</option>{opts.types.map(x=>{
            const labels = [...new Set(flow.msgs.flatMap((message,index)=>flow.evidence?.[index]?.protocol===x?[interfaceProtocolLabel(message[0],x)]:[]))];
            return <option key={x} value={x}>{labels.length?labels.join(' / '):x}</option>;
          })}</select>
          {opts.dirs.length>0 && <select aria-label={t("Sens")} value={draft.dir} onChange={e=>setDraft(d=>({...d,dir:e.target.value}))} className={sel}><option value="">{t("UL et DL")}</option>{opts.dirs.map(x=><option key={x}>{x}</option>)}</select>}

        </div></section>
        {opts.results.length>0 && <section><H>{t("Résultats")}</H>{opts.results.map(r=><label key={r} className="flex items-center gap-2 h-6 cursor-pointer"><input type="checkbox" checked={!draft.results.includes(r)} onChange={()=>toggle('results',r)}/><VerdictBadge v={r}/></label>)}</section>}
      </div>
      <div className="shrink-0 flex justify-end gap-2 p-2 border-t border-border">
        <button onClick={()=>{const e=emptyFilter(); setDraft(e); onApply(e);}} className="h-7 px-2.5 rounded-md border border-border text-ink-2">{t("Réinitialiser")}</button>
        <button onClick={()=>{onApply(draft); setOpen(false);}} className="h-7 px-3 rounded-md bg-[var(--app-accent)] text-white font-medium">{t("Appliquer")}</button>
      </div>
    </div>}
  </div>;
}

function Detail({s,sel,setSel,lens,ui,onOpenSession}) {
  const { demo } = usePolarisMode();
  const [tab,setTab] = useState('Ladder');
  const [hidden,setHidden] = useState([]);
  const [collapsed,setCollapsed] = useState([]);
  const [ref,width] = useWidth();
  const [zoom,setZoom] = useState(1); const [timers,setTimers] = useState(false);
  const [mf,setMf] = useState(emptyFilter);
  // 2.9.2 (cœur #13 7391000174) — « NAS rattaché » par défaut : la ligne d'un NAS
  // imbriqué sous son NGAP (Analyzer 2.30.0, `nested_in`) est masquée ; il se lit sous le NAS-PDU.
  const [nasAttached,setNasAttached] = useState(true);
  useEffect(()=>{ setHidden([]); setCollapsed([]); setMf(emptyFilter()); },[s.id]);
  const ifs = [...new Set(s.d.msgs.map(m=>m[0]))];
  const shownIdx = useMemo(()=>withoutNestedNas(s.d,visibleMessages(s.d,hidden,mf),nasAttached),[s.d,hidden,mf,nasAttached]); const shownSet = useMemo(()=>new Set(shownIdx),[shownIdx]);
  const step = dir => { const n=s.d.msgs.length; let k=sel; for(let i=0;i<n;i++){ k=(k+dir+n)%n; if(shownSet.has(k)) break; } setSel(k); };
  useEffect(()=>{ const f=e=>{ if(/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)||document.activeElement?.getAttribute('role')==='separator') return; if(e.key==='ArrowDown'||e.key==='j'){e.preventDefault();step(1);} if(e.key==='ArrowUp'||e.key==='k'){e.preventDefault();step(-1);} if(e.key==='f'&&tab==='Ladder') ui.setFull(v=>!v); if(e.key==='Escape') ui.setFull(false); }; window.addEventListener('keydown',f); return ()=>window.removeEventListener('keydown',f); });
  const tb = "h-7 px-2 rounded-md text-[12px] flex items-center gap-1.5 border transition";
  const d = s.d;
  const loadedEvents = d.loadedEvents ?? d.msgs.length;
  const totalEvents = d.totalEvents ?? loadedEvents;
  const flowScroll = useRef({top:0,left:0});
  useEffect(()=>{
    if(tab==='Ladder' && ref.current) ref.current.scrollTo?.(flowScroll.current);
  },[tab,ref]);
  useEffect(()=>{flowScroll.current={top:0,left:0};},[s.id]);
  // 2.9.2 (relecture CLAUDE1 #13 7391245993) — la ligne parente porte le nom du NAS masqué.
  const ladderFlow = useMemo(()=>withNestedNasLabels(d,nasAttached),[d,nasAttached]);
  return (
    <section className="analyzer-panel flex-1 min-h-0 flex flex-col bg-card border border-border overflow-hidden">
      <div className="px-3 border-b border-border">
        {s.detailErrors?.map(error => <div key={error.endpoint} role="alert" className="pt-1.5 text-[12px] text-danger">Détail indisponible · {error.endpoint} · {error.message}</div>)}
        <div className="min-h-[38px] flex flex-wrap items-center gap-x-3 min-w-0">
          {['Ladder','Messages','Corrélation','Plan usager','Comparer'].map(key => <button key={key} onClick={()=>setTab(key)} className={`h-[38px] shrink-0 whitespace-nowrap text-[12.5px] border-b-2 ${tab===key?'border-[var(--app-accent)] text-foreground font-medium':'border-transparent text-muted-foreground hover:text-foreground'}`}>{t(key)}</button>)}
          <span className="ml-auto"/>
          <LadderFilter flow={d} value={mf} onApply={setMf}/>
          <LadderMore>{!s.provisional && <><button disabled={demo} onClick={()=>{window.location.href=apiPath(callflowExportPath(String(s.id), s.dataset_id));}} className={tb+" border-border"}>{t("Exporter")}</button><button disabled={demo || s.cap==='—'} onClick={()=>{if(window.confirm(t('Télécharger cet extrait pcap ?'))) window.location.href=apiPath(`/captures/${encodeURIComponent(s.cap)}/download`);}} className={tb+" border-border"}>PCAP</button></>}
          <button onClick={()=>setZoom(z=>Math.max(0.6,+(z-0.2).toFixed(1)))} title={t("Zoom arrière")} className={`${tb} border-border text-ink-2`}>−</button>
          <button onClick={()=>setZoom(1)} title={t("Ajuster à la largeur")} className={`${tb} border-border text-ink-2 tabular-nums`}>{zoom===1?t('Ajusté'):`${Math.round(zoom*100)} %`}</button>
          <button onClick={()=>setZoom(z=>Math.min(3,+(z+0.2).toFixed(1)))} title={t("Zoom avant")} className={`${tb} border-border text-ink-2`}>+</button>
          <button onClick={()=>setNasAttached(v=>!v)} aria-pressed={nasAttached} title="Le NAS imbriqué se lit sous le NAS-PDU de son NGAP ; désactiver pour revoir sa ligne" className={`${tb} ${nasAttached?'border-[var(--app-accent)] text-brand':'border-border text-ink-2'}`}>{t("NAS rattaché")}</button>
          <button onClick={()=>setTimers(v=>!v)} aria-pressed={timers} title="Afficher les délais entre messages" className={`${tb} ${timers?'border-[var(--app-accent)] text-brand':'border-border text-ink-2'}`}>{t("Délais")}</button>
          {!ui.full && <button onClick={()=>ui.setGridHidden(v=>!v)} className={`${tb} border-border text-ink-2 hover:bg-surface-2`}>{t(ui.gridHidden?'Afficher le tableau':'Masquer le tableau')}</button>}
</LadderMore>
          <button onClick={()=>step(-1)} title={t("Message précédent (↑)")} className={`${tb} shrink-0 border-border text-ink-2 hover:bg-surface-2`}>↑</button>
          <button onClick={()=>step(1)} title={t("Message suivant (↓)")} className={`${tb} shrink-0 border-border text-ink-2 hover:bg-surface-2`}>↓</button>
          <button onClick={()=>ui.setFull(v=>!v)} title={t("Plein écran (F)")} className={`${tb} shrink-0 ${ui.full?'border-transparent bg-[var(--app-accent)] text-white':'border-border text-ink-2 hover:bg-surface-2'}`}><I d={ui.full?'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5':'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} c="w-3.5 h-3.5"/>{t(ui.full?'Quitter':'Plein écran')}</button>
          {s.detailLoading && d.msgs.length===0
            ? <span className="shrink-0 whitespace-nowrap text-[12px] text-muted-foreground">{t("chargement…")}</span>
            : <span data-session-event-count title={`${shownIdx.length} ${t('messages affichés')}`} className="shrink-0 whitespace-nowrap text-[12px] text-muted-foreground"><span className="text-foreground tabular-nums">{s.detailLoading&&loadedEvents<totalEvents?`${loadedEvents} / ${totalEvents}`:loadedEvents}</span> {t(loadedEvents===1?'événement':'événements')}</span>}
        </div>
      </div>
      <div ref={ref} onScroll={e=>{if(tab==='Ladder')flowScroll.current={top:e.currentTarget.scrollTop,left:e.currentTarget.scrollLeft};}} className="flex-1 overflow-auto scroll-thin">
        {s.detailLoading && d.msgs.length===0 && <div role="status" className="p-6 text-center text-[12.5px] text-muted-foreground">{t("Chargement du déroulé de la session…")}</div>}
        {tab==='Ladder' && d.displayOrder==='probe' && <p className="px-3 py-1 text-[11.5px] text-muted-foreground">{t("Plusieurs sondes : messages regroupés par sonde, sans tri par heure entre sondes.")}</p>}
        {tab==='Ladder' && d.displayOrder==='canonical' && <p className="px-3 py-1 text-[11.5px] text-muted-foreground">{t("Heures incomplètes : ordre canonique (capture, séquence).")}</p>}
        {tab==='Ladder' && !(s.detailLoading && d.msgs.length===0) && <Ladder d={ladderFlow} sel={sel} setSel={setSel} lens={lens} hidden={hidden} collapsed={collapsed} width={width} zoom={zoom} timers={timers} allowed={shownSet}/>}
        {tab==='Messages' && <table className="w-full text-[12.5px]"><tbody>{d.msgs.map((m,k)=>[m,k]).filter(([,k])=>shownSet.has(k)).map(([m,k])=>(
          <tr key={k} onClick={()=>setSel(k)} className={`cursor-pointer ${sel===k?'bg-brand-soft':'hover:bg-surface-2'}`}>
            <td className="h-7 px-4 border-b border-border-subtle font-mono text-[11.5px] text-subtle w-12">{available(d.evidence?.[k]?.seq ?? (demoMessageNumber(d,k)))}</td><td className="px-2 border-b border-border-subtle w-20"><Tag i={m[0]} protocol={d.evidence?.[k]?.protocol}/></td>
            <td className="px-2 border-b border-border-subtle"><span className="inline-flex items-center gap-2">{m[1]}<ProbeTypeBadge probeType={d.evidence?.[k]?.probe_type}/></span>{m[3]&&<span className="text-muted-foreground"> · {m[3]}</span>}</td><td className="px-2 border-b border-border-subtle text-muted-foreground">{m[2]}</td>
            <td className="px-4 border-b border-border-subtle font-mono text-[11.5px] text-muted-foreground">{m[4]?`${m[4]} ${m[5]}`:''}</td></tr>))}</tbody></table>}
        {tab==='Corrélation' && <table className="w-full text-[12.5px]"><thead><tr>{['De','Vers','Clé','Messages','Statut'].map(h=><th key={h} className="h-8 px-4 text-left font-medium text-muted-foreground bg-surface-2 border-b border-border">{h}</th>)}</tr></thead><tbody>{d.links.map((l,k)=>(
          <tr key={k}><td className="h-8 px-4 border-b border-border-subtle"><Tag i={l[2]} protocol={d.evidence?.[l[0]]?.protocol}/></td><td className="px-4 border-b border-border-subtle"><Tag i={l[3]} protocol={d.evidence?.[l[1]]?.protocol}/></td><td className="px-4 border-b border-border-subtle font-mono text-[12px]">{l[4]}</td><td className="px-4 border-b border-border-subtle font-mono text-[12px] text-muted-foreground">{l[0]===null?'—':l[0]+1}{l[1]!==null?` ↔ ${l[1]+1}`:' → aucun'}</td><td className="px-4 border-b border-border-subtle"><Stat s={l[5]}/></td></tr>))}</tbody></table>}
        {(tab==='Plan usager'||tab==='Comparer') && <div className="p-8 text-[13px] text-muted-foreground">{tab==='Plan usager' ? `Volumes UL / DL par TEID, comparés aux règles et rapports d’usage ${interfaceProtocolLabel('N4')}.` : 'Choisis une session réussie de même procédure pour aligner les deux flux et voir le point de bifurcation.'}</div>}
      </div>
    
      <div className="analyzer-legend shrink-0 h-7 px-3 flex items-center gap-1.5 border-t border-border bg-card overflow-x-auto scroll-thin" aria-label={t("Légende des interfaces")}><span className="text-[11px] text-muted-foreground shrink-0">{t("Interfaces")}</span>{ifs.map(i=>{const off=hidden.includes(i); return <button key={i} aria-pressed={!off} onClick={()=>setHidden(off?hidden.filter(x=>x!==i):[...hidden,i])} title={`${t(off?'Afficher':'Masquer')} ${i}`} className={`h-6 px-0.5 rounded-md border transition ${off?'opacity-35 border-transparent':'border-border bg-card'}`}><Tag i={i}/></button>;})}</div>
    </section>
  );
}

function LiveTraceCallflow({traceId,onClose}) {
  const query = useLiveTraceCallflow(traceId);
  const [selectedMessage,setSelectedMessage] = useState(0);
  const [lens,setLens] = useState(null);
  const [full,setFull] = useState(false);
  const [gridHidden,setGridHidden] = useState(true);
  const body = query.data?.data;
  const detail = body ? toLegacyCallflow(body, body.procedures, {edges:body.correlation_edges}) : null;
  const session = detail ? {
    id: body.session_id,
    session_id: body.session_id,
    cap: body.capture_references?.[0] ?? '—',
    ue: '—',
    rat: body.technology ?? '—',
    cell: '—',
    provisional: true,
    d: detail,
    detailErrors: [],
    detailLoading: query.isFetching,
  } : null;
  const dropped = body?.dropped_events == null ? null : Number(body.dropped_events);
  return <main className="flex min-h-0 flex-1 flex-col gap-2 bg-surface-2 p-2">
    <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-border bg-card px-2 py-1">
      <Button type="button" size="sm" variant="ghost" onClick={onClose}>← Retour au Live</Button>
      <h1 className="text-[13px] font-semibold" title="Il ne contient que les événements rattachés depuis l’ouverture de la trace.">Call flow provisoire — issu de la trace</h1>
      {body?.complete === false && <span role="alert" className="rounded border border-warning-line bg-warning-soft px-2 py-1 text-xs text-warning">
        Call flow incomplet{dropped!==null&&Number.isFinite(dropped)?`, ${dropped} événements écartés`:''}
      </span>}
    </header>
    {query.isPending && <div role="status" className="px-2 py-1 text-xs text-muted-foreground">Chargement du call flow de la trace…</div>}
    {query.isError && <div role="alert" className="px-2 py-1 text-xs text-danger">Call flow indisponible · {query.error?.message ?? 'cause inconnue'}</div>}
    {session && <div className="flex-1 min-h-0 flex"><Detail s={session} sel={selectedMessage} setSel={setSelectedMessage} lens={lens} ui={{full,setFull,gridHidden,setGridHidden}} onOpenSession={()=>{}}/></div>}
  </main>;
}

// 2.9.1 (W5) — TMSI / GUTI n'est attribué que dans un Registration Accept
// (chiffré au lab) : « non observé » seul laissait croire à un défaut.
// 2.9.1 (W5 ; cœur 7390292424) — la cellule n'est connue que pour ce message.
const cellInMessage = cell => cell ? `${cell} (vu dans ce message)` : undefined;
const temporaryInMessage = value => /^non observé$/i.test(String(value ?? '')) ? 'non observé dans ce message' : value;
function Inspector({s,sel,lens,setLens,width,onHide}) {
  // Les anciennes préférences renvoient à leur panneau équivalent.
  const [tab,setTab] = useState(()=>{ try { const saved=localStorage.getItem('polaris-insp-tab')||'Décodage'; return saved==='Hex'?'Décodé':saved==='Identité'?'UE Info':saved; } catch(e) { return 'Décodage'; } });
  useEffect(()=>{ try { localStorage.setItem('polaris-insp-tab',tab); } catch(e) {} },[tab]);
  const labels = {'Décodage':'Arbre du message','Décodé':'Champs du paquet'};
  const d = s.d, m = d.msgs[Math.min(sel,d.msgs.length-1)];
  const evidence = d.evidence?.[Math.min(sel,d.msgs.length-1)];
  const identities=useSessionIdentities(s.session_id,true,s.dataset_id);
  const eventQuery = useEvent(evidence?.event_id ?? evidence?.id,true,s.dataset_id); const provenance = useProvenance(evidence?.event_id ?? evidence?.id,s.dataset_id); const packetRef=provenance.data?.data?.packet_references?.[0]??evidence?.packet_references?.[0]??{}; const packetCapture=provenance.data?.data?.capture_id??evidence?.capture_id; const packetNumber=packetRef.packet_number??evidence?.seq; const packets = usePackets({capture_id:packetCapture,packet_number:packetNumber}, packetCapture!=null && packetNumber!=null); const decoded = usePacketDecoded(packetCapture, packetNumber, tab==='Décodé'); const rules = useCorrelationRules(); const versions = useVersion();
  const proof = provenance.data?.data ?? evidence ?? {};
  const probeType = eventQuery.data?.data?.probe_type ?? evidence?.probe_type ?? proof?.probe_type;
  const ids=identities.data?.data??{};
  if (!m) return <aside className="p-4 text-muted-foreground">Non disponible</aside>;
  const shared = m[5] ? d.msgs.filter(x=>x[5]===m[5]).length : 0;
  return (
    <aside style={{width}} aria-label={t('Décodage')} className="analyzer-panel shrink-0 bg-card flex flex-col min-w-0 border border-border overflow-hidden">
      <div className="h-9 shrink-0 flex items-end gap-3 px-2 border-b border-border overflow-x-auto scroll-thin">
        {['Décodage','Preuves','Décodé','UE Info'].map(key => <button key={key} onClick={()=>setTab(key)} aria-pressed={tab===key} title={key==='Décodé'?t('Champs décodés autorisés du paquet'):undefined} className={`h-9 shrink-0 whitespace-nowrap text-[12.5px] border-b-2 ${tab===key?'border-[var(--app-accent)] text-foreground font-medium':'border-transparent text-muted-foreground hover:text-foreground'}`}>{t(labels[key]??key)}</button>)}
        <button onClick={onHide} title={t('Masquer le panneau')} className="ml-auto mb-2 w-7 h-7 shrink-0 rounded-md grid place-items-center text-subtle hover:bg-muted hover:text-foreground"><I d="M15 4v16M4 4h16v16H4z" c="w-3.5 h-3.5"/></button>
      </div>
      <div className="flex-1 min-h-0 overflow-auto scroll-thin p-2 text-[12px]">
        {tab==='Décodage' && <div className="space-y-3">
          <div><div className="flex items-center gap-2"><Tag i={m[0]} protocol={eventQuery.data?.data?.protocol ?? evidence?.protocol}/><ProbeTypeBadge probeType={probeType}/><span className="font-mono text-[11.5px] text-muted-foreground">message #<PayloadValue value={available(evidence?.seq ?? Math.min(sel,d.msgs.length-1)+1)}/></span>{evidence?.decoding_status && <span className="ml-auto text-[11px] font-semibold text-muted-foreground border border-border rounded px-1">{String(evidence.decoding_status)}</span>}</div>
            <div className="mt-1 text-[13px] font-semibold text-foreground leading-snug">{m[1]}</div><div className="text-muted-foreground text-[12px]">{m[2]}</div></div>
          {eventQuery.isPending && evidence && <div className="text-muted-foreground">{t("Chargement du décodage…")}</div>}
          {eventQuery.isError && <div role="alert" className="rounded-md border border-danger-line bg-danger-soft px-2 py-1.5 text-[11.5px] text-danger">Échec <span className="font-mono">GET {apiPath(`/events/${encodeURIComponent(String(evidence?.event_id ?? evidence?.id ?? ''))}`)}</span> → {eventQuery.error.status ? `HTTP ${eventQuery.error.status}` : 'réseau'}{eventQuery.error.code && eventQuery.error.code!=='HTTP_ERROR' ? ` · ${eventQuery.error.code}` : ''}{evidence?.decoded_ie_tree ? ' — arbre affiché depuis le callflow.' : ''}</div>}
          {(()=>{ const tree = eventQuery.data?.data?.decoded_ie_tree ?? evidence?.decoded_ie_tree; return (eventQuery.data || tree) ? <DecodeTree key={`${sel}:${evidence?.event_id ?? ""}`} defaultExpanded inspector translate={t} tree={tree&&typeof tree==='object'?tree:tree==null?{}:{valeur:tree}}/> : null; })()}
          {!eventQuery.data && !evidence?.decoded_ie_tree && <div className="rounded-md border border-border bg-surface-2 p-3 font-mono text-[11.5px] leading-[1.9] text-ink-2">
            <div>▾ {m[1].split(' ')[0]} PDU</div>
            <div className="pl-4">▾ {m[1].split(' ').slice(1).join(' ')}</div>
            {m[3] && <><div className="pl-8">▾ NAS-PDU</div><div className="pl-12">message : <PayloadValue value={m[3]}/></div></>}
            {m[4] && <div className="pl-8">{m[4]} : <PayloadValue value={m[5]}/></div>}
          </div>}
        </div>}
        {tab==='UE Info' && <div><Lbl>{t("Informations UE")}</Lbl><dl className="grid grid-cols-[100px_1fr] gap-y-0.5 text-[11.5px]">
            {[['IMSI / SUPI',observedIdentity(ids,'subscriber')],['TMSI / GUTI',temporaryInMessage(observedIdentity(ids,'temporary'))],['S-TMSI',observedIdentity(ids,'s_tmsi')],['M-TMSI',observedIdentity(ids,'m_tmsi')],['IMEI(SV) / PEI',observedIdentity(ids,'equipment')],['MSISDN / GPSI',observedIdentity(ids,'directory')],['Identifiant UE',s.ue],['Technologie',s.rat],['Cellule',cellInMessage(cellFromTree(eventQuery.data?.data?.decoded_ie_tree ?? evidence?.decoded_ie_tree))],['PCI',s.pci],['EARFCN / ARFCN',s.arfcn ?? s.earfcn ?? s.nr_arfcn],['MME / AMF',s.core_node ?? s.serving_node],['PDU Session ID',s.pdu_session_id]].map(([k,v])=><React.Fragment key={k}><dt className="text-muted-foreground">{k}</dt><dd className="flex min-w-0 items-center gap-1"><PayloadValue className="block min-w-0 truncate" value={available(v)} title={String(available(v))}/>{['Identifiant UE','IMSI / SUPI'].includes(k) && v && !/^(?:—|non observé|masqué)$/i.test(String(v)) && <CopyValue key={String(v)} value={String(v)} label={`Copier ${k}`}/>}</dd></React.Fragment>)}
          </dl></div>}
        {tab==='Preuves' && <div className="space-y-2">
          <details className="rounded-md border border-border"><summary className="px-2 h-7 flex items-center cursor-pointer text-[11.5px] font-medium text-ink-2">{t("Métadonnées techniques")}</summary>
            <dl className="grid grid-cols-[110px_1fr] gap-y-1 font-mono text-[11.5px] p-2 pt-0">
              <dt className="text-muted-foreground">capture_id</dt><dd><PayloadValue value={available(proof.capture_id)}/></dd><dt className="text-muted-foreground">seq</dt><dd><PayloadValue value={available(proof.seq)}/></dd>
              <dt className="text-muted-foreground">packet_number</dt><dd><PayloadValue value={available(proof.packet_number)}/></dd><dt className="text-muted-foreground">probe_type</dt><dd><PayloadValue value={available(probeType)}/></dd><dt className="text-muted-foreground">décodeurs</dt><dd><PayloadValue value={decoderVersions(versions.data?.data?.decoders)}/></dd>
            </dl></details>
          {m[5] && (isCause(m) ? <div className="rounded-md border border-danger-line bg-danger-soft p-3">
            <div className="flex items-center gap-2 font-medium text-danger"><I d="M12 8v5M12 16h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" c="w-4 h-4"/>Lentille de cause</div>
            <div className="text-muted-foreground mt-1"><span className="font-mono text-danger">{m[4].replace(/^cause /,'')} {m[5]}</span> — cause d'échec, pas une clé de corrélation. Présente dans {shared} message(s).</div>
            <button onClick={()=>setLens(lens===m[5]?null:m[5])} className={`mt-2 h-7 px-3 rounded-md text-[12px] font-medium ${lens===m[5]?'border border-border text-ink-2':'bg-danger text-white'}`}>{lens===m[5]?'Retirer le surlignage':'Surligner la cause'}</button>
          </div> : <div className="rounded-md border border-border p-3">
            <div className="flex items-center gap-2 font-medium text-foreground"><I d={ic.lens} c="w-4 h-4"/>Lentille de clé</div>
            <div className="text-muted-foreground mt-1"><span className="font-mono text-[11.5px] text-subtle">{m[4]}</span> <span className="font-mono text-warning">{m[5]}</span> apparaît dans {shared} message(s) de la session.</div>
            <button onClick={()=>setLens(lens===m[5]?null:m[5])} className={`mt-2 h-7 px-3 rounded-md text-[12px] font-medium ${lens===m[5]?'border border-border text-ink-2':'bg-[var(--app-accent)] text-white'}`}>{lens===m[5]?'Retirer le surlignage':'Surligner dans la session'}</button>
          </div>)}
          <div>event_id <PayloadValue value={available(proof.event_id ?? evidence?.id)}/> · seq <PayloadValue value={available(proof.seq)}/></div>{provenance.isError && <div>{provenance.error.message}</div>}{packets.data && <div>Paquets : {records(packets.data.data,'packets').length}</div>}<div>Règles : {rules.isError ? rules.error.message : JSON.stringify(rules.data?.data ?? [])}</div>{d.links.map((l,k)=>(
          <div key={k} className="rounded-md border border-border p-3"><div className="flex items-center gap-2"><Tag i={l[2]} protocol={d.evidence?.[l[0]]?.protocol}/><span className="text-subtle">→</span><Tag i={l[3]} protocol={d.evidence?.[l[1]]?.protocol}/><span className="ml-auto"><Stat s={l[5]}/></span></div>
          <div className="font-mono text-[11.5px] mt-2 text-ink-2">{l[4]}</div><div className="text-[11.5px] text-subtle mt-0.5">messages {l[0]===null?'—':l[0]+1}{l[1]!==null?` ↔ ${l[1]+1}`:` → aucun message ${interfaceProtocolLabel('N4')}`} · matched_rules : {JSON.stringify(l[6] ?? [])}</div></div>))}</div>}
        {tab==='Décodé' && (()=>{ if(decoded.isPending && decoded.fetchStatus!=='idle') return <div className="text-muted-foreground">{t("Chargement du décodage…")}</div>;
          if(!decoded.data && !decoded.error) return <div role="status" className="text-muted-foreground">Paquet non identifié : décodage indisponible.</div>;
          const view=decodedViewState(decoded.data?.data, decoded.error); if(view.kind!=='fields') return <div role="status" className={view.kind==='unavailable'?'text-muted-foreground':'rounded-md border border-border bg-surface-2 px-2 py-1.5 text-ink-2'}>{view.message}</div>;
          if(!view.fields.length) return <div role="status" className="text-muted-foreground">Aucun champ décodé sur la liste blanche.</div>;
          return <table className="w-full text-[11.5px]"><thead><tr className="text-left text-subtle"><th className="py-1 pr-2 font-medium">Protocole</th><th className="py-1 pr-2 font-medium">Champ</th><th className="py-1 font-medium">Valeur</th></tr></thead>
            <tbody>{view.fields.map((f,k)=><tr key={k} className="border-t border-border-subtle align-top"><td className="py-1 pr-2"><InterfaceBadge name={m[0]} protocol={f.protocol}/></td><td className="py-1 pr-2 font-mono text-ink-2 break-all">{f.field}</td><td className="py-1"><PayloadValue value={f.value}/></td></tr>)}</tbody></table>; })()}

      </div>
    </aside>
  );
}


/* ------------------------------ ACCUEIL ------------------------------ */
const IFACES = ['N2','N3','N4','SBI','N6','S1-MME','S1-U','S5-U','S11','S5-C','S6a','Sxa/Sxb'];
const Dot = ({st}) => <span className={`w-[8px] h-[8px] rounded-full ${st==='ok'?'bg-success':st==='warn'?'bg-warning':st==='error'?'bg-danger':'bg-track'}`}/>;
const Bar = ({v,warn=70,crit=85}) => <div className="flex items-center gap-2"><div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden"><div className={`h-full ${v>=crit?'bg-danger':v>=warn?'bg-warning':'bg-[var(--app-accent)]'}`} style={{width:`${v}%`}}/></div><span className="tabular-nums text-[12px] text-ink-2 w-9">{v} %</span></div>;
const fmtBytes = v => typeof v!=='number'?'—':v>=1024**3?`${(v/1024**3).toFixed(2)} GiB`:v>=1024**2?`${(v/1024**2).toFixed(1)} MiB`:v>=1024?`${(v/1024).toFixed(1)} KiB`:`${v} B`;
const Card = ({title,action,children,className=''}) => (
  <section className={`polaris-card ${className}`}>
    <div className="h-10 px-4 flex items-center border-b border-border-subtle"><h3 className="text-[15px] font-semibold text-foreground">{title}</h3>{action && <span className="ml-auto text-[12px] text-foreground font-medium cursor-pointer">{action}</span>}</div>
    {children}
  </section>
);

/* ---------------- PROBE MANAGER : liste des sondes, puis fiche détaillée ---------------- */
const PROBE_TABS = ['Général','Live Capture','Stockage et ingestion','Actions'];

function ProbeDetails({ node, onBack }) {
  const { demo } = usePolarisMode();
  const health = useHealth();
  const metrics = useMetrics(); const safety = useStorageSafety();
  const resources = useProbeResources(node.id ?? node.n);
  const runtime = useInterfaceRuntime();
  const [tab,setTab] = useState(PROBE_TABS[0]);
  const [target,setTarget] = useState(''); const [actionError,setActionError] = useState('');
  const capture = useCaptureAction();
  const doCapture = (action,id) => { if ((action==='start'||action==='stop') && !window.confirm('Confirmer cette action de capture ?')) return; capture.mutate({action,id,target},{onError:e=>setActionError(e.message)}); };
  const failure = (query,path) => query.isError ? `GET /api/v1${path} → ${query.error?.status ? `HTTP ${query.error.status}` : 'erreur réseau'}` : null;
  const raw = node.raw ?? {};
  const lifecycle = available(raw.lifecycle_state ?? raw.lifecycle ?? raw.state ?? raw.probe_state);
  const captureState = available(raw.capture_state ?? metrics.data?.data?.capture_state ?? health.data?.data?.capture_state);
  const storage = safety.data?.data ?? {}, filesystem = storage.filesystem ?? {};
  const freePercent = typeof storage.free_percent==='number' ? storage.free_percent : typeof filesystem.usage_percent==='number' ? Math.max(0,100-filesystem.usage_percent) : null;
  const diskAvailable = freePercent==null && filesystem.available_bytes==null ? null : `${freePercent==null?'—':freePercent.toFixed(2)+' %'} · ${fmtBytes(filesystem.available_bytes)} libres`;
  const online = node.st==='ok' || node.st==='warn';
  const ifaceRows = (() => {
    const scoped = records(resources.probeInterfaces.data?.data,'interfaces'), global = records(resources.interfaces.data?.data,'interfaces');
    const base = [...new Map([...global,...scoped].map(x => [String(x.name ?? x.interface ?? '—'), { ...global.find(g => String(g.name ?? g.interface ?? '—') === String(x.name ?? x.interface ?? '—')), ...x }])).values()];
    const rt = records(runtime.data?.data,'interfaces');
    return base.map(x => {
      const name = String(x.name ?? x.interface ?? '—');
      const r = rt.find(y => String(y.interface ?? y.name ?? '') === name) ?? {};
      return { name, protocol: x.protocol ?? r.protocol ?? null, source: x.device ?? x.bridge ?? r.device ?? x.capture_point ?? null,
               bpf: x.bpf_filter ?? x.filter ?? r.bpf_filter ?? null, active: typeof r.active==='boolean' ? r.active : null };
    });
  })();
  const captures = records(resources.captures.data?.data,'captures');
  const running = captures.find(c => ['CAPTURING','STARTING','RUNNING'].includes(String(c.state ?? c.status ?? '').toUpperCase())
    && String(c.probe_id ?? c.probe ?? c.node ?? '') === String(node.id ?? node.n));
  const row = (label,value) => <div className="flex justify-between gap-4 border-b border-border-subtle py-1.5 last:border-0"><span className="text-muted-foreground">{label}</span><span className="font-mono text-[12px] text-foreground text-right truncate" title={String(value)}>{value}</span></div>;
  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 flex-wrap">
        <button type="button" onClick={onBack} className="h-8 px-3 rounded-md border border-border bg-card text-[12.5px] text-ink-2 hover:bg-surface-2">← Sondes</button>
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h2 className="font-mono text-[15px] font-semibold text-foreground truncate">{node.n}</h2>
            <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-2"><Dot st={node.st}/>{online ? 'En ligne' : 'Hors ligne'}</span>
          </div>
          <div className="text-[11.5px] text-subtle mt-0.5">{available(node.role)} · {available(node.info)} · ID {available(node.id ?? node.n)}</div>
        </div>
      </div>
      <div role="tablist" aria-label="Fiche sonde" className="flex gap-1 border-b border-border overflow-x-auto scroll-thin">
        {PROBE_TABS.map(x => <button key={x} role="tab" aria-selected={tab===x} onClick={()=>setTab(x)} className={`relative shrink-0 h-9 px-3 text-[13px] ${tab===x?'text-foreground font-semibold':'text-muted-foreground hover:text-foreground'}`}>{x}{tab===x && <span className="absolute inset-x-3 bottom-0 h-[2px] bg-[var(--app-accent)]"/>}</button>)}
      </div>
      <div role="tabpanel" aria-label={tab} className="space-y-5">
        {tab==='Général' && <>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card title="Identité et état">
            <div className="p-4 text-[12.5px]">
              {row('Nom',available(node.n))}{row('ID',available(node.id ?? node.n))}{row('Type',available(node.role))}{row('Hôte',available(node.info))}
              {row('Version logicielle',`${available(node.ver)}${node.exp && String(node.ver).includes(node.exp) ? ' · ✓ attendue' : ''}`)}
              {row('État',online ? 'En ligne' : 'Hors ligne')}{row('Dernier battement',available(node.seen))}
              {row('État du cycle de vie',lifecycle)}{row('État de capture',captureState)}
            </div>
            {!demo && (resources.probe.isError || health.isError) && <div className="px-4 pb-4">{failure(resources.probe,'/probes/'+String(node.id ?? node.n)) ?? failure(health,'/health')}</div>}
          </Card>
          <Card title="Télémétrie de la sonde">
            <div className="p-4 space-y-3 text-[12.5px]">
              <div className="flex items-center justify-between gap-4"><span className="text-muted-foreground">CPU</span>{node.cpu==null ? <span className="text-faint">—</span> : <Bar v={Math.round(node.cpu)}/>}</div>
              <div className="flex items-center justify-between gap-4"><span className="text-muted-foreground">RAM</span>{node.memoryBytes==null ? <span className="text-faint">—</span> : <span className="font-mono text-[12px]">{fmtBytes(node.memoryBytes)}<span className="text-subtle"> · anon {fmtBytes(node.memoryAnonBytes)} · file {fmtBytes(node.memoryFileBytes)}</span></span>}</div>
              <div className="flex items-center justify-between gap-4"><span className="text-muted-foreground">Disque</span>{node.disk==null ? <span className="text-faint">—</span> : <div className="flex items-center gap-2"><Bar v={Math.round(node.disk)} warn={95} crit={99}/><span className="text-[11px] text-subtle">{fmtBytes(node.diskFreeBytes)} libres · seuils 95 / 99 %</span></div>}</div>
              <div className="pt-1 border-t border-border-subtle">{row('Disque disponible (plateforme)',available(diskAvailable))}{row('Segments ingérés',available(metrics.data?.data?.segments_ingested))}{row('Échecs ingestion',available(metrics.data?.data?.ingestion_failures))}</div>
            </div>
            {(safety.isError || metrics.isError) && <div className="px-4 pb-4">{failure(safety,'/storage/safety') ?? failure(metrics,'/metrics')}</div>}
          </Card>
        </div>
        <Card title="Interfaces et points de capture">
          <table className="w-full text-[12.5px]"><thead><tr>{['Interface','Protocole','Source de capture','Filtre BPF','Disponibilité'].map(h=><th key={h} className="h-8 px-4 text-left font-medium text-muted-foreground bg-surface-2 border-b border-border-subtle">{h}</th>)}</tr></thead>
            <tbody>{ifaceRows.map(x=><tr key={x.name} className="hover:bg-surface-2"><td className="h-8 px-4 border-b border-border-subtle"><InterfaceBadge name={x.name} protocol={x.protocol}/></td><td className="px-4 border-b border-border-subtle text-[12px] text-ink-2">{available(x.protocol)}</td><td className="px-4 border-b border-border-subtle"><TechnicalValue value={x.source}/></td><td className="px-4 border-b border-border-subtle"><BpfFilterDisplay filter={x.bpf}/></td>
              <td className="px-4 border-b border-border-subtle"><AvailabilityStatus active={x.active}/></td></tr>)}
              {!ifaceRows.length && <tr><td colSpan="5" className="p-4 text-subtle">{resources.probeInterfaces.isPending || resources.interfaces.isPending ? 'Connexion POLARIS…' : 'Aucune interface renvoyée par /probes/{id}/interfaces ni /interfaces'}</td></tr>}
            </tbody></table>
          <div className="px-4 py-3 text-[11.5px] text-subtle">{ifaceRows.length ? (records(resources.probeInterfaces.data?.data,'interfaces').length ? 'Liste fournie par /probes/{id}/interfaces · disponibilité par /interfaces/runtime.' : 'Liste fournie par /interfaces · disponibilité par /interfaces/runtime.') : (failure(resources.probeInterfaces,'/probes/'+String(node.id ?? node.n)+'/interfaces') ?? failure(resources.interfaces,'/interfaces'))}</div>
        </Card>
        </>}
        {tab==='Live Capture' && <LiveCapture probe={node}/>}
        {tab==='Stockage et ingestion' && <Card title="Stockage et ingestion">
          <div className="p-4 space-y-3 text-[12.5px]">{[['Disque disponible',diskAvailable],['Segments ingérés',metrics.data?.data?.segments_ingested],['Échecs ingestion',metrics.data?.data?.ingestion_failures],['Segments en attente',metrics.data?.data?.pending_segments],['Segments ouverts',metrics.data?.data?.open_segments]].map(([label,value])=><div key={label} className="flex justify-between border-b border-border-subtle py-1.5 last:border-0"><span className="text-muted-foreground">{label}</span><span className="font-mono text-[12px]">{available(value)}</span></div>)}</div>
          {(safety.isError || metrics.isError) && <div className="px-4 pb-4 text-danger">{failure(safety,'/storage/safety') ?? failure(metrics,'/metrics')}</div>}
          <div className="px-4 py-3 text-[11.5px] text-subtle">Endpoints plateforme : /storage/safety et /metrics.</div>
        </Card>}
        {tab==='Actions' && <Card title="Actions sur la sonde">
          <div className="p-4 space-y-4 text-[12.5px]">
            <div className="space-y-2">
              <Lbl>Capture</Lbl>
              <div className="flex items-center gap-2 flex-wrap">
                <input aria-label="Cible de capture" value={target} onChange={e=>setTarget(e.target.value)} placeholder="Cible de capture" className="h-8 px-3 border border-border rounded-md text-[12.5px]"/>
                <button type="button" onClick={()=>doCapture('validate')} className="h-8 px-3 rounded-md border border-border bg-card text-[12.5px] text-ink-2">Valider la capture</button>
                <button type="button" onClick={()=>doCapture('start')} className="h-8 px-3 rounded-md bg-[var(--app-accent)] text-white text-[12.5px] font-medium">Démarrer la capture</button>
                <button type="button" onClick={()=>doCapture('stop',running?.id ?? running?.capture_id)} className="h-8 px-3 rounded-md border border-danger-line bg-card text-[12.5px] text-danger">Arrêter la capture</button>
              </div>
              {actionError && <div role="alert" className="text-[12px] text-danger">{actionError}</div>}
            </div>
            {demo && <div><Lbl>Cycle de vie</Lbl><div className="text-[12px] text-subtle">Données de démo</div></div>}
          </div>
        </Card>}
      </div>
      <div className="text-[11.5px] text-subtle">{demo ? 'Données de démo' : 'POLARIS'}</div>
    </div>
  );
}

function Nodes({ initialOpen = null } = {}) {
  const { demo } = usePolarisMode(); const probes = useProbes();
  const metrics = useMetrics(); const safety = useStorageSafety(); const version = useVersion();
  const [open,setOpen] = useState(initialOpen);
  const [registering,setRegistering] = useState(false);
  const [menu,setMenu] = useState(null);
  const [managing,setManaging] = useState(null);
  const raw = records(probes.data?.data, 'probes');
  const nodes = raw.map((n,i)=>({ ...(demo ? n : toLegacyProbe(n,i,metrics.data?.data,safety.data?.data,version.data?.data?.backend_api)), raw:n }));
  const current = open==null ? null : nodes.find(n=>n.n===open) ?? null;
  const failure = (query,path) => query.isError ? `GET /api/v1${path} → ${query.error?.status ? `HTTP ${query.error.status}` : 'erreur réseau'}` : null;
  if (current) return <ProbeDetails node={current} onBack={()=>setOpen(null)}/>;
  return (
    <div className="space-y-2">
      <Card title="Sondes" action={<div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground tabular-nums">{failure(probes,'/probes') ?? `${nodes.length} sondes enregistrées`}</span>
        <Button type="button" variant="outline" size="sm" className="border-brand text-brand hover:bg-brand-soft hover:text-brand" onClick={()=>setRegistering(true)}>Ajouter une sonde</Button>
      </div>}>
        <table className="w-full text-[12.5px]">
          <thead><tr>{['Sonde','Rôle','État','Version servie','CPU','Mémoire','Disque','Dernier contact',''].map(h=><th key={h} className="h-8 px-4 text-left font-medium text-muted-foreground bg-surface-2 border-b border-border-subtle">{h}</th>)}</tr></thead>
          <tbody>
            {nodes.map(n => (
              <tr key={n.n} onClick={()=>setOpen(n.n)} className="cursor-pointer hover:bg-surface-2">
                <td className="h-11 px-4 py-3 border-b border-border-subtle"><div className="font-mono text-[12px] text-foreground">{n.n}</div><div className="text-[11.5px] text-subtle">{n.info}</div><InterfaceStrip names={n.interfaces ?? n.connected_interfaces}/></td>
                <td className="px-4 border-b border-border-subtle text-ink-2">{n.role}</td>
                <td className="px-4 border-b border-border-subtle"><span className="inline-flex items-center gap-1.5"><Dot st={n.st}/>{n.st==='ok'?'Opérationnel':n.st==='warn'?'Vigilance':'—'}</span></td>
                <td className="px-4 border-b border-border-subtle"><span className="font-mono text-[11.5px]">{n.ver}</span>{n.exp && n.ver.includes(n.exp) && <span className="ml-1.5 text-[11px] text-success">✓ attendue</span>}</td>
                <td className="px-4 border-b border-border-subtle">{n.cpu==null?<span className="text-faint">—</span>:<Bar v={Math.round(n.cpu)}/>}</td>
                <td className="px-4 border-b border-border-subtle">{n.memoryBytes==null?<span className="text-faint">—</span>:<div><div className="font-mono text-[11.5px]">{fmtBytes(n.memoryBytes)}</div><div className="text-[11px] text-subtle mt-0.5">anon {fmtBytes(n.memoryAnonBytes)} · file {fmtBytes(n.memoryFileBytes)}</div></div>}</td>
                <td className="px-4 border-b border-border-subtle">{n.disk==null?<span className="text-faint">—</span>:<div><Bar v={Math.round(n.disk)} warn={95} crit={99}/><div className="text-[11px] text-subtle mt-0.5">{fmtBytes(n.diskFreeBytes)} libres · seuils 95 / 99 %</div></div>}</td>
                <td className="px-4 border-b border-border-subtle text-muted-foreground">{n.seen}</td>
                <td className="relative px-4 border-b border-border-subtle text-right">{demo && <><button type="button" aria-label={`Actions ${n.n}`} onClick={event=>{event.stopPropagation();setMenu(menu===n.n?null:n.n);}} className="h-8 w-8 rounded-md text-[18px] leading-none hover:bg-muted">⋯</button>{menu===n.n&&<><button type="button" aria-label="Fermer le menu" onClick={event=>{event.stopPropagation();setMenu(null);}} className="fixed inset-0 z-40 cursor-default"/><div className="absolute right-3 top-9 z-50 w-52 rounded-md border border-border bg-card py-1 text-left shadow-lg"><button type="button" onClick={event=>{event.stopPropagation();setOpen(n.n);setMenu(null);}} className="w-full px-3 py-2 text-[12.5px] hover:bg-surface-2">Détails</button><button type="button" onClick={event=>{event.stopPropagation();setManaging({mode:'edit',node:n});setMenu(null);}} className="w-full px-3 py-2 text-[12.5px] hover:bg-surface-2">Modifier</button><button type="button" onClick={event=>{event.stopPropagation();setManaging({mode:'software',node:n});setMenu(null);}} className="w-full px-3 py-2 text-[12.5px] hover:bg-surface-2">Mettre à jour le logiciel</button><div className="my-1 border-t border-border"/><button type="button" onClick={event=>{event.stopPropagation();setManaging({mode:'delete',node:n});setMenu(null);}} className="w-full px-3 py-2 text-[12.5px] text-danger hover:bg-danger-soft">Supprimer</button></div></>}</>}</td>
              </tr>
            ))}
            {!nodes.length && <tr><td colSpan="9" className="px-4 py-8 text-center text-subtle">{probes.isPending ? 'Connexion au Node Manager…' : failure(probes,'/probes') ? `${failure(probes,'/probes')} · nouvelle tentative dans 5 s` : 'Aucune sonde renvoyée par /probes'}</td></tr>}
          </tbody>
        </table>
      </Card>
      {registering && <ProbeRegistration backendVersion={version.data?.data?.backend_api} onClose={()=>setRegistering(false)}/>}
      {managing && <ProbeManagement mode={managing.mode} node={managing.node} onClose={()=>setManaging(null)}/>}
      <div className="text-[11.5px] text-subtle">{demo&&"Données de démo"}</div>
    </div>
  );
}

const STARTERS = [
  ['Échecs du dernier run','Toutes les sessions en échec, triées par capture',[['Résultat','Échec']]],
  ['PDU Session 5G','Établissements de session de données en 5G SA',[['Procédure','PDU Session'],['RAT','5G SA']]],
  ['Attach LTE','Attachements 4G et bearers par défaut',[['Procédure','Attach'],['RAT','LTE']]],
  ['Plan de contrôle N4','Sessions avec échanges PFCP',[['Interface','N4']]],
];

const matchQ = (s,conds,join) => { const r = conds.map(c=>c[2]==='≠'?!test(s,c):test(s,c)); return join==='OU' ? (r.length===0 || r.some(Boolean)) : r.every(Boolean); };
const TPLS = [['Trace','Toutes les sessions d’un UE'],['Parcourir','Une ligne par session'],['Inspecter','Une ligne par message'],['Capture','Extrait pcap d’une session']];
const SCOPES = ['Run 5G #482','lte-run-976bd44b','Captures c41 → c43','Fenêtre horaire'];
const GROUPS = ['Aucun','Procédure','Résultat','Cause','Cellule','UE'];
const mkDraft = (o={}) => ({tpl:'Parcourir',scope:'',conds:[],join:'ET',group:'Aucun',name:'',rat:'5G SA',nodes:[],periodMode:'period',period:'1 h',timeAnchorMs:Date.now(),interfaces:[],variableColumns:[...CATALOG_DEFAULT_KEYS],customColumns:[],...o});

// Page « Requêtes » v2 (simulation) : les actions d'abord, la recherche dans la liste qu'elle filtre,
// et une ligne enregistrée peut être lancée, modifiée, mise en favori ou supprimée.
function savedScope(query,lang='fr') {
  const draft = query.draft;
  const rat = draft?.rat ?? query.c.find(condition=>condition[0]==='RAT')?.[1] ?? null;
  if(!draft) return [rat,query.p||null];
  const L = (fr,en) => lang==='en'?en:fr;
  const periods = {
    'personnalisée':L('période personnalisée','custom period'),
    '24 h':L('24 dernières heures','last 24 hours'),
    '15 min':L('15 dernières minutes','last 15 minutes'),
  };
  return [rat,draft.periodMode==='run' ? draft.scope||L('run non choisi','no run selected')
    : periods[draft.period] ?? L('dernière heure','last hour')];
}
function savedConditionPresentation(condition) {
  const [type,rawValue,operator,iface,,path,protocol,values] = condition;
  const identity = ['IMSI','TMSI','S-TMSI','M-TMSI','IMEI','MSISDN'].includes(type);
  const parameter = type==='Paramètre'&&path;
  const context = (parameter||type==='Message')&&iface ? interfaceProtocolLabel(iface,protocol) : '';
  const value = identity&&rawValue!=='masqué'&&String(rawValue).length>4 ? '••••'+String(rawValue).slice(-4)
    : parameter ? String(values).split(' | ').join(' ou ')
    : rawValue;
  return {field:context?`${context} · ${parameter?path:type}`:parameter?path:type,value,op:operator==='dans'?'∈':operator||'='};
}
const savedCondBadge = (condition,key) => <ConditionBadge key={key} {...savedConditionPresentation(condition)}/>;
const savedConditionSummary = condition => {
  const {field,op,value} = savedConditionPresentation(condition);
  return `${field} ${op} ${field==='Interface'?interfaceProtocolLabel(value):value}`;
};

const QUERY_SIDEBAR_WIDTH = libraryWidth.initial;
const QUERY_FILTERS = [
  ['all','Bibliothèque','Library',Layers],
  ['fav','Favoris','Favorites',Star],
  ['system','Requêtes système','System queries',Server],
  ['my','Mes requêtes','My queries',UserRound],
  ['shared','Requêtes partagées','Shared queries',UsersRound],
];
const QUERY_COLUMNS = [
  {key:'fav',fr:'Favori',en:'Favorite',width:44},
  {key:'n',fr:'Nom',en:'Name',width:290,min:170,sort:true},
  {key:'o',fr:'Propriétaire',en:'Owner',width:146,min:115,sort:true},
  {key:'t',fr:'Technologie',en:'Technology',width:104,min:88,sort:true},
  {key:'period',fr:'Période',en:'Period',width:140,min:105},
  {key:'conditions',fr:'Conditions',en:'Conditions'},
  {key:'last',fr:'Dernier lancement',en:'Last run',width:150,min:120},
  {key:'r',numeric:true,fr:'Sessions trouvées',en:'Sessions found',width:120,min:90,sort:true},
  {key:'fail',numeric:true,fr:'Échecs',en:'Failures',width:84,min:70},
  {key:'mod',fr:'Modifiée le',en:'Modified',width:140,min:110},
  {key:'actions',fr:'Actions',en:'Actions',width:150},
];
const dateOfExecution = value => {
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(value)) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
};
function queryResultCount(value) {
  const count = typeof value==='string'&&/^\d+$/.test(value) ? Number(value) : value;
  return Number.isSafeInteger(count)&&count>=0 ? count : null;
}
const queryKey = query => query.server?.id ? 'server:'+query.server.id : `${query.sys?'system':'saved'}:${query.n}`;


function QueryLibrary({saved,system=[],onNew,onOpen,onRun,onEdit,onToggleFav,onDelete,onTogglePub,onDuplicate,onRename,user,flt:fltProp,setFlt:setFltProp,onDisplayAll,executing=null,lang}) {
  const L = (fr,en) => lang==='en'?en:fr;
  const [q,setQ] = useState('');
  const [technology,setTechnology]=useState('');
  const [catLocal,setCatLocal] = useState('all');
  const legacy = {Toutes:'all','Mes requêtes':'my',Publiques:'shared',Favoris:'fav'};
  const cat = legacy[fltProp] ?? fltProp ?? catLocal;
  const setCat = setFltProp ?? setCatLocal;
  const [side,setSide] = useLibStore('polaris-query-side',true);
  const [storedSideWidth,setSideW] = useLibStore('polaris-query-sidew',QUERY_SIDEBAR_WIDTH);
  const sideW = Number.isFinite(storedSideWidth) ? Math.min(420,Math.max(200,storedSideWidth)) : QUERY_SIDEBAR_WIDTH;
  const [widths,setWidths] = useLibStore('polaris-query-column-widths', {});
  const [density,setDensity] = useLibStore('polaris-query-density','compact');
  const compact = density!=='comfortable';
  const [sel,setSel] = useState(null);
  const [modal,setModal] = useState(null);
  const [sort,setSort] = useState(['',1]);
  const mine = x => !x.sys && (!user || x.owner===user.id);
  const everything = [...system,...saved];
  const cats = {all:everything,fav:everything.filter(x=>x.fav),system,my:saved.filter(mine),shared:saved.filter(x=>!mine(x))};
  const needle = q.trim().toLowerCase();
  const match = x => !needle || [x.n,x.desc,x.sys?L('Système','System'):mine(x)?L('Vous','You'):userName(x.owner),...x.c.map(c=>[c.join(' '),c[0]==='Interface'?interfaceProtocolLabel(c[1]):interfaceProtocolLabel(c[3],c[6])].join(' ')),...savedScope(x,lang)].join(' ').toLowerCase().includes(needle);
  const val = (x,k) => k==='n'?x.n.toLowerCase():k==='o'?(x.sys?'0':mine(x)?'1':userName(x.owner)):k==='t'?(savedScope(x)[0]||''):k==='r'?(queryResultCount(x.r)??-1):'';
  const base = cats[cat] ?? everything;
  const list = base.filter(item=>match(item)&&(!technology||savedScope(item,lang)[0]===technology)).sort((a,b)=>sort[0]?(val(a,sort[0])>val(b,sort[0])?1:val(a,sort[0])<val(b,sort[0])?-1:0)*sort[1]:0);
  const [,frTitle,enTitle] = QUERY_FILTERS.find(([key])=>key===cat) ?? QUERY_FILTERS[0];
  const title = L(frTitle,enTitle);
  const run = x => {
    if(executing!==null) return;
    if(x.all) onDisplayAll?.();
    else (onRun||onOpen)(x);
  };
  const edit = x => (onEdit||onOpen)(x);
  const dup = x => x.sys
    ? onNew(mkDraft({tpl:'Parcourir',conds:x.c.map(y=>[y[0],y[1],'=']),name:x.n+L(' (copie)',' (copy)')}),x.n+L(' (copie)',' (copy)'))
    : (onDuplicate||edit)(x);
  const actions = x => {
    const own = x.canWrite ?? mine(x);
    return [
      (onEdit||onOpen)&&x.canWrite!==false&&[L('Modifier','Edit'),()=>x.sys?dup(x):edit(x)],
      own&&onRename&&[L('Renommer','Rename'),()=>setModal({k:'rename',x,name:x.n})],
      [L('Dupliquer','Duplicate'),()=>dup(x)],
      own&&onTogglePub&&[x.pub?L('Rendre privée','Make private'):L('Partager (rendre publique)','Share publicly'),()=>onTogglePub(x)],
      [L('Exporter (JSON)','Export (JSON)'),()=>setModal({k:'export',x})],
      own&&onDelete&&[L('Supprimer','Delete'),()=>setModal({k:'delete',x}),true],
    ];
  };
  const search = <LibrarySearch value={q} onChange={setQ} label={L('Rechercher une requête','Search queries')}
    placeholder={L('Rechercher une requête…','Search queries…')} clear={L('Effacer la recherche','Clear search')}/>;
  const empty = technology&&!needle ? L('Aucune requête pour cette technologie.','No queries for this technology.') : needle ? L(`Aucune requête ne correspond à « ${q.trim()} ».`,`No queries match “${q.trim()}”.`) : ({
    my:L('Aucune requête personnelle.','No personal queries.'),
    shared:L('Aucune requête partagée avec vous.','No queries shared with you.'),
    fav:L('Aucune requête favorite.','No favorite queries.'),
  }[cat] ?? L('Aucune requête.','No queries.'));
  const columns = QUERY_COLUMNS;
  const recordFormat = new Intl.DateTimeFormat(lang==='en'?'en-GB':'fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'UTC'});
  const numberFormat = new Intl.NumberFormat(lang==='en'?'en-GB':'fr-FR');
  const loadingAll = executing==='all';

  return <div className="kpi-module query-library flex flex-1 min-h-0 min-w-0">
    {side&&<>
      <aside aria-label={L('Bibliothèque de requêtes','Query library')} style={{width:sideW}} className="query-sidebar kpi-panel kpi-library">
        <LibrarySidebarHeading title={L('Requêtes','Queries')} hide={L('Masquer la bibliothèque','Hide query library')} onHide={()=>setSide(false)}/>
        <nav aria-label={L('Catégories de requêtes','Query categories')} className="kpi-tree-scroll scroll-thin">
          {QUERY_FILTERS.map(([key,fr,en,Icon])=>{
            const items=cats[key];
            return <TreeBranch key={key} label={L(fr,en)} count={items.length} icon={Icon} initialOpen={cat===key} active={cat===key} onSelect={()=>setCat(key)}>
              {items.map(x=><TreeLeaf key={queryKey(x)} label={x.n} icon={FileSearch} accessibleLabel={L(`Sélectionner ${x.n}`,`Select ${x.n}`)}
                active={sel===queryKey(x)} onSelect={()=>{setCat(key);setSel(queryKey(x));}} onDoubleClick={()=>run(x)}/>)}
            </TreeBranch>;
          })}
        </nav>
      </aside>
      <LibraryResizeHandle label={L('Largeur de la bibliothèque','Query library width')} value={sideW} min={200} max={420}
        onChange={setSideW} onReset={()=>setSideW(QUERY_SIDEBAR_WIDTH)} className="query-sidebar-resize"/>
    </>}
    <section aria-label={title} className="query-workspace">
      <div className="query-toolbar">
        {!side&&<Button variant="ghost" type="button" onClick={()=>setSide(true)} title={L('Afficher la bibliothèque','Show query library')} aria-label={L('Afficher la bibliothèque','Show query library')} className="query-icon-button"><PanelLeftOpen className="size-4"/></Button>}
        <h2 className="text-[14px] font-semibold whitespace-nowrap">{title}</h2>
        <span className="text-[12px] text-muted-foreground tabular-nums whitespace-nowrap">{list.length}{needle||technology?` / ${base.length}`:''} {L(list.length===1?'requête':'requêtes',list.length===1?'query':'queries')}</span>
        <div className="query-toolbar-actions">
          {onDisplayAll&&<Button variant="ghost" type="button" onClick={onDisplayAll} disabled={executing!==null} className="kpi-control">{loadingAll?L('Chargement…','Loading…'):L('Afficher toutes les sessions','Show all sessions')}</Button>}
          <Button variant="ghost" type="button" onClick={()=>onNew()} className="kpi-control query-primary"><Plus className="size-3.5" aria-hidden="true"/>{L('Nouvelle requête','New query')}</Button>
        </div>
      </div>
      <div className="query-filter-toolbar">
        {search}
        <LibraryTechnologyFilter value={technology} onChange={setTechnology} label={L('Technologie des requêtes','Query technology')} all={L('Toutes','All')}/>
        {(q||technology)&&<Button variant="ghost" type="button" onClick={()=>{setQ('');setTechnology('');}}>{L('Réinitialiser','Reset')}</Button>}
        <LibraryDensity compact={compact} onChange={setDensity} label={L('Densité','Density')}
          comfortable={L('Confortable','Comfortable')} compactLabel={L('Compact','Compact')}/>
      </div>
      <LibraryDataTable columns={columns} compact={compact} english={lang==='en'} widths={widths} sort={sort}
        onSort={key=>setSort(current=>[key,current[0]===key?-current[1]:1])}
        onWidth={(key,width)=>setWidths(current=>({...current,[key]:width}))}>
            {list.map(x=>{
              const [rat,period] = savedScope(x,lang);
              const conditions = x.c.filter(y=>y[0]!=='RAT');
              const key = queryKey(x);
              const running = executing===(x.all?'all':key);
              const recorded = dateOfExecution(x.last);
              const legacyTime = typeof x.last==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.last);
              const count = queryResultCount(x.r);
              // Only values the store/API actually serves; otherwise « — ».
              const failures = queryResultCount(x.failures);
              const modified = dateOfExecution(x.updated_at ?? x.modified);
              const owner = x.sys?L('Système','System'):mine(x)?L('Vous','You'):x.server?L(x.owner==='administrator'?'Administrateur':'Opérateur',x.owner==='administrator'?'Administrator':'Operator'):userName(x.owner);
              const visibility = x.pub?L('Partagée','Shared'):L('Privée','Private');
              return <tr key={key} aria-selected={sel===key} aria-busy={running||undefined} onClick={()=>setSel(key)} onDoubleClick={()=>run(x)}>
                <td><LibraryFavorite active={!!x.fav} disabled={!onToggleFav} onToggle={()=>onToggleFav?.(x)}
                  label={x.fav?L(`Retirer « ${x.n} » des favoris`,`Remove “${x.n}” from favorites`):L(`Ajouter « ${x.n} » aux favoris`,`Add “${x.n}” to favorites`)}
                  title={x.fav?L('Retirer des favoris','Remove from favorites'):L('Ajouter aux favoris','Add to favorites')}/></td>
                <td><span className="query-name" title={x.n}>{x.n}</span>{x.desc&&<span className="query-description" title={x.desc}>{x.desc}</span>}</td>
                <td><LibraryOwner label={owner} kind={x.sys?'system':mine(x)?'mine':'shared'}/>
                  {!x.sys&&<span className="query-visibility">{visibility}</span>}</td>
                <td>{rat?<LibraryRatBadge rat={rat}/>:<span className="text-muted-foreground">{L('Toutes','All')}</span>}</td>
                <td className="query-secondary"><span className="block truncate" title={period||undefined}>{period||'—'}</span></td>
                <td>{conditions.length?<span className="query-conditions">{conditions.slice(0,7).map(savedCondBadge)}{conditions.length>7&&<span className="query-condition-overflow"
                  title={conditions.map(savedConditionSummary).join('\n')} aria-label={conditions.map(savedConditionSummary).join(', ')}>+{conditions.length-7}</span>}</span>:<span className="query-secondary">{L('Toutes les sessions','All sessions')}</span>}</td>
                <td className="query-secondary whitespace-nowrap tabular-nums">{recorded?<time dateTime={recorded.toISOString()} title={recorded.toISOString()}>{recordFormat.format(recorded)} UTC</time>:legacyTime?x.last:'—'}</td>
                <td className={`text-right tabular-nums font-medium ${!count?'text-muted-foreground':''}`}>{count===null?'—':numberFormat.format(count)}</td>
                <td className={`text-right tabular-nums ${failures?'text-danger font-medium':'text-muted-foreground'}`}>{failures===null?'—':numberFormat.format(failures)}</td>
                <td className="query-secondary whitespace-nowrap tabular-nums">{modified?<time dateTime={modified.toISOString()} title={modified.toISOString()}>{recordFormat.format(modified)} UTC</time>:'—'}</td>
                <td onClick={event=>event.stopPropagation()} onDoubleClick={event=>event.stopPropagation()}>
                  <div className="flex items-center justify-end gap-1 relative whitespace-nowrap">
                    <Button type="button" variant="ghost" size="sm" onClick={()=>run(x)} disabled={executing!==null} className="query-run font-normal shadow-none" aria-busy={running||undefined} title={L('Exécuter et ouvrir dans un onglet','Run and open in a tab')}>
                      {running?<LoaderCircle className="size-3.5 motion-safe:animate-spin" aria-hidden="true"/>:<Play className="size-3.5" aria-hidden="true"/>}
                      {running?L('En cours…','Running…'):L('Exécuter','Run')}
                    </Button>
                    <ActionMenu label={L(`Actions pour ${x.n}`,`Actions for ${x.n}`)}>
                      {actions(x).filter(Boolean).map(([label,action,danger])=>{
                        const Icon = label===L('Modifier','Edit')||label===L('Renommer','Rename')?Pencil:label===L('Dupliquer','Duplicate')?Copy:label===L('Exporter (JSON)','Export (JSON)')?FileJson:danger?Trash2:x.pub?LockKeyhole:Share2;
                        return <React.Fragment key={label}>{danger&&<DropdownMenuSeparator/>}<DropdownMenuItem className={danger?'dashboard-action-danger':undefined} onSelect={action}><Icon/>{label}</DropdownMenuItem></React.Fragment>;
                      })}
                    </ActionMenu>
                  </div>
                </td>
              </tr>;
            })}
            {!list.length&&<tr><td colSpan={columns.length} className="query-empty">{empty}</td></tr>}
      </LibraryDataTable>
    </section>
      {modal?.k==='rename' && <LibModal title={L('Renommer la requête','Rename query')} onClose={()=>setModal(null)} footer={<><Button variant="ghost" className={libBtn} onClick={()=>setModal(null)}>{L('Annuler','Cancel')}</Button><Button variant="ghost" className={libBtnP} disabled={!modal.name.trim()||everything.some(y=>y.n===modal.name.trim()&&y!==modal.x)} onClick={()=>{ onRename(modal.x,modal.name.trim()); setModal(null); }}>{L('Renommer','Rename')}</Button></>}><input autoFocus value={modal.name} onChange={e=>setModal({...modal,name:e.target.value})} className={libInp}/>{everything.some(y=>y.n===modal.name.trim()&&y!==modal.x)&&<div className="text-[11.5px] text-warning">{L('Ce nom est déjà utilisé.','That name is already in use.')}</div>}</LibModal>}
      {modal?.k==='export' && <LibModal w={560} title={L(`Exporter « ${modal.x.n} » (JSON)`,`Export “${modal.x.n}” (JSON)`)} onClose={()=>setModal(null)} footer={<Button variant="ghost" className={libBtnP} onClick={()=>setModal(null)}>{L('Fermer','Close')}</Button>}><textarea readOnly onFocus={e=>e.target.select()} value={JSON.stringify({name:modal.x.n,join:modal.x.draft?.join||'ET',rat:savedScope(modal.x)[0],period:savedScope(modal.x)[1],conditions:modal.x.c.map(y=>['IMSI','TMSI','S-TMSI','M-TMSI','IMEI','MSISDN'].includes(y[0])?[y[0],'(identité non exportée)']:y)},null,1)} className="w-full h-[240px] rounded-[5px] border border-border p-2 font-mono text-[11.5px] outline-none"/></LibModal>}
      {modal?.k==='delete' && <LibModal title={L('Supprimer la requête','Delete query')} onClose={()=>setModal(null)} footer={<><Button variant="ghost" className={libBtn} onClick={()=>setModal(null)}>{L('Annuler','Cancel')}</Button><Button variant="ghost" className="h-[30px] px-3 rounded-[5px] bg-danger text-white text-[12.5px] font-semibold" onClick={()=>{ onDelete(modal.x); setModal(null); }}>{L('Supprimer','Delete')}</Button></>}><div className="text-[13px]">{L(`« ${modal.x.n} » sera supprimée. Cette action ne peut pas être annulée.`,`“${modal.x.n}” will be deleted permanently.`)}</div></LibModal>}
  </div>;
}

function QSec({n,title,sub,children}) {
  const [open,setOpen] = useState(true);
  return (
    <section className="polaris-card">
      <button onClick={()=>setOpen(!open)} className="w-full px-4 h-10 flex items-center gap-3 text-left">
        <span className="w-5 h-5 rounded-full bg-muted text-[11px] font-semibold grid place-items-center text-ink-2">{n}</span>
        <span className="text-[13px] font-semibold">{title}</span><span className="text-[11.5px] text-subtle">{sub}</span>
        <I d={ic.chev} c={`w-3.5 h-3.5 ml-auto text-subtle transition ${open?'':'-rotate-90'}`}/>
      </button>
      {open && <div className="px-5 pb-4">{children}</div>}
    </section>
  );
}

function QueryEditor({draft,setDraft,dirty,run,save,cancel,sessionRows=[]}) {
  const { demo } = usePolarisMode(); const datasets = useDatasets(); const causes = useAvailableCauses();
  const scopes = records(datasets.data?.data, 'datasets');
  const fieldList = demo ? FIELDS : [['Message',[]],['Cause',Array.isArray(causes.data?.data) ? causes.data.data.map(x=>typeof x==='string'?x:String(x.cause ?? x.code ?? '—')) : []],['Interface',FIELDS.find(x=>x[0]==='Interface')[1]],['UE',sessionRows.map(x=>x.ue)]];

  const [f,setF] = useState(fieldList[0][0]);
  const [v,setV] = useState(fieldList[0][1][0] || '');
  const [op,setOp] = useState('=');
  const [err,setErr] = useState('');
  const vals = (fieldList.find(x=>x[0]===f)||fieldList[0])[1];
  const up = o => setDraft({...draft,...o});
  const count = sessionRows.filter(s=>matchQ(s,draft.conds,draft.join)).length;
  const idField = x => x==='UE' || x==='IMSI';
  const exec = () => {
    const unsupported = q.server ? null : querySupport(draft,demo); if (unsupported) return setErr(unsupported);
    if (draft.tpl==='Trace' && !draft.conds.some(c=>c[0]==='UE')) return setErr('Le gabarit Trace exige une condition UE.');
    setErr(''); run();
  };
  return (
    <div className="flex-1 overflow-auto scroll-thin bg-surface-2">
      <div className="polaris-content-shell px-8 py-6 space-y-3">
        <div className="flex items-end gap-4 pb-1">
          <div><div className="text-[12px] text-muted-foreground">POLARIS Analyzer · Requête</div>
            <input value={draft.name} onChange={e=>up({name:e.target.value})} placeholder="Nouvelle requête" className="text-[24px] font-semibold tracking-[-0.02em] leading-[1.15] text-foreground mt-1 bg-transparent outline-none w-[520px] placeholder:text-foreground"/></div>
          <span className="ml-auto text-[12px] text-muted-foreground">{dirty && <span className="mr-3 inline-flex items-center gap-1.5 text-warning"><span className="w-1.5 h-1.5 rounded-full bg-warning"/>Modifications non enregistrées</span>}Aperçu : <b className="text-foreground tabular-nums">{demo ? count : '—'}</b> sessions</span>
        </div>
        <QSec n={1} title="Gabarit" sub="ce que la requête retourne">
          <div className="grid grid-cols-4 gap-2">{TPLS.map(([x,d]) => <button key={x} onClick={()=>up({tpl:x})} className={`text-left rounded-md border px-3 py-2 transition ${draft.tpl===x?'border-[var(--app-accent)] ring-1 ring-[var(--app-accent)]':'border-border hover:border-border-strong'}`}><div className="text-[13px] font-medium uppercase tracking-wide">{x}</div><div className="text-[11.5px] text-subtle mt-0.5">{d}</div></button>)}</div>
        </QSec>
        <QSec n={2} title="Portée" sub="run, captures ou fenêtre horaire">
          <div className="flex flex-wrap gap-2">{(demo ? SCOPES : scopes.map(x=>String(x.id))).map(x => <button key={x} onClick={()=>up({scope:x})} className={`h-8 px-3 rounded-md border text-[12.5px] ${draft.scope===x?'border-[var(--app-accent)] bg-[var(--app-accent)] text-white':'border-border text-ink-2 hover:border-border-strong'}`}>{x}</button>)}</div>
        </QSec>
        <QSec n={3} title="Conditions" sub="champ, opérateur, valeur">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[12px] text-muted-foreground">Combinaison
              <div className="flex rounded-md border border-border p-[2px]">{['ET','OU'].map(j=><button key={j} onClick={()=>up({join:j})} className={`h-6 px-2.5 rounded-[4px] text-[11.5px] ${draft.join===j?'bg-[var(--app-accent)] text-white font-medium':'text-muted-foreground'}`}>{j}</button>)}</div>
              <span className="text-subtle">· NON via l’opérateur ≠</span></div>
            <div className="flex flex-wrap gap-2 min-h-[32px]">
              {draft.conds.length===0 && <span className="text-[12.5px] text-subtle self-center">Aucune condition : toutes les sessions de la portée.</span>}
              {draft.conds.map((c,i) => <span key={i} className="inline-flex items-center h-8 rounded-md border border-border text-[12.5px] overflow-hidden">{i>0 && <span className="px-2 h-full flex items-center text-[11px] font-semibold text-subtle border-r border-border">{draft.join}</span>}<ConditionBadge field={c[0]} value={c[1]} op={c[2]||'='} size="md" className="rounded-none border-0 pr-0"><button onClick={()=>up({conds:draft.conds.filter((_,j)=>j!==i)})} aria-label="Retirer" className="w-7 h-full grid place-items-center opacity-70 hover:opacity-100 hover:text-danger"><I d={ic.x} c="w-3.5 h-3.5"/></button></ConditionBadge></span>)}
            </div>
            <div className="flex items-center gap-2">
              <select value={f} onChange={e=>{setF(e.target.value); setV(fieldList.find(x=>x[0]===e.target.value)[1][0] || '');}} className="h-8 rounded-md border border-border text-[12.5px] px-2 bg-card">{fieldList.map(x=><option key={x[0]}>{x[0]}</option>)}</select>
              <select value={op} onChange={e=>setOp(e.target.value)} className="h-8 rounded-md border border-border text-[12.5px] px-2 bg-card"><option>=</option><option>≠</option></select>
              <input value={v} onChange={e=>setV(e.target.value)} list="polaris-filter-values" className="h-8 rounded-md border border-border text-[12.5px] px-2 bg-card min-w-[180px]"/><datalist id="polaris-filter-values">{vals.map(x=><option key={x} value={x}/>)}</datalist>
              <button onClick={()=>up({conds:[...draft.conds,[f,v,op]]})} className="h-8 px-3 rounded-md border border-border text-[12.5px] hover:bg-surface-2 flex items-center gap-1.5"><I d={ic.plus} c="w-3.5 h-3.5"/>Ajouter</button>
            </div>
          </div>
        </QSec>
        {demo && <QSec n={4} title="Regrouper par" sub="facultatif"><div className="flex flex-wrap gap-2">{GROUPS.map(g=><button key={g} onClick={()=>up({group:g})} className={`h-8 px-3 rounded-md border text-[12.5px] ${draft.group===g?'border-[var(--app-accent)] text-foreground ring-1 ring-[var(--app-accent)]':'border-border text-muted-foreground hover:border-border-strong'}`}>{g}</button>)}</div></QSec>}
        <section className="polaris-card px-5 h-14 flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-muted text-[11px] font-semibold grid place-items-center text-ink-2">5</span><span className="text-[13px] font-semibold mr-3">Actions</span>
          {err && <span className="text-[12px] text-danger">{err}</span>}
          <button onClick={cancel} className="ml-auto h-9 px-3 rounded-md border border-border bg-card text-[12.5px] text-ink-2 hover:bg-muted">Annuler</button>
          <button onClick={save} className="h-9 px-3 rounded-md border border-border bg-card text-[12.5px] text-ink-2 hover:bg-muted">Enregistrer</button>
          <button onClick={exec} className="h-9 px-5 rounded-md bg-[var(--app-accent)] hover:opacity-90 text-white text-[13px] font-medium flex items-center gap-2"><I d={ic.play} c="w-3.5 h-3.5"/>Exécuter la requête</button>
        </section>
      </div>
    </div>
  );
}

const THEMES = APP_THEMES.map(t => [t.id, t.label, t.hex]);
function Settings({theme,setTheme,displayMode,setDisplayMode,lang,setLang,onClose,account}) {
  const version = useVersion();
  const [section,setSection]=useState('appearance');
  const label=(fr,en)=>lang==='en'?en:fr;
  const sections=[
    ['appearance',label('Apparence','Appearance')],
    ['language',label('Langue','Language')],
    ...(account?[['security',label('Mot de passe','Password')]]:[]),
    ...(account?.role==='administrator'?[['users',label('Utilisateurs','Users')]]:[]),
    ['about',label('À propos','About')],
  ];
  return <WatermarkedWorkspace>
    <div className="relative flex min-h-0 flex-1 flex-col p-2 text-[13px]">
      <header className="flex shrink-0 items-center gap-2 rounded-md border border-border bg-card px-2 py-1">
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>{label('← Retour','← Back')}</Button>
        <h1 className="font-semibold">{label('Paramètres','Settings')}</h1>
      </header>
      <div className="mt-2 flex min-h-0 flex-1 gap-2">
        <nav className="w-40 shrink-0 self-start rounded-md border border-border bg-card p-1" aria-label={label('Sections des paramètres','Settings sections')}>
          {sections.map(([key,name])=><button type="button" key={key} aria-current={section===key?'page':undefined} onClick={()=>setSection(key)}
            className="block h-8 w-full truncate rounded-sm border-l-2 border-transparent px-2 text-left text-muted-foreground hover:bg-surface-2 aria-[current=page]:border-brand aria-[current=page]:bg-brand-soft aria-[current=page]:font-medium aria-[current=page]:text-foreground">{name}</button>)}
        </nav>
        <div className="min-w-0 flex-1 overflow-auto scroll-thin">
          <section aria-labelledby="settings-section" className="rounded-md border border-border bg-card">
            <h2 id="settings-section" className="border-b border-border px-3 py-2 font-semibold">{sections.find(([key])=>key===section)?.[1]}</h2>
            {section==='appearance'&&<div className="space-y-3 p-3">
              <label className="flex items-center justify-between gap-3">
                {label('Thème','Theme')}
                <select value={displayMode} onChange={event=>setDisplayMode(event.target.value)} className="h-8 rounded-md border border-border bg-card px-2">
                  <option value="light">{label('Clair','Light')}</option>
                  <option value="dark">{label('Sombre','Dark')}</option>
                </select>
              </label>
              <fieldset><legend className="mb-1.5">{label('Couleur de l’application','Application accent')}</legend>
                <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                  {THEMES.map(([id,name,color])=><Button type="button" variant="outline" size="sm" key={id} aria-pressed={theme===id} onClick={()=>setTheme(id)}
                    className="justify-start aria-[pressed=true]:border-brand aria-[pressed=true]:bg-brand-soft">
                    <span className="size-3 rounded-sm border border-border" style={{backgroundColor:color}} aria-hidden="true"/>{t(name)}
                    {theme===id&&<span className="ml-auto text-brand" aria-hidden="true">✓</span>}
                  </Button>)}
                </div>
              </fieldset>
            </div>}
            {section==='language'&&<div className="flex flex-wrap gap-2 p-3">
              {[['fr','Français'],['en','English']].map(([key,name])=><Button key={key} type="button" variant="outline" size="sm" aria-pressed={lang===key} onClick={()=>setLang(key)}
                className="aria-[pressed=true]:border-brand aria-[pressed=true]:bg-brand-soft">{name}</Button>)}
            </div>}
            {section==='security'&&account&&<PasswordPanel english={lang==='en'}/>}
            {section==='users'&&account?.role==='administrator'&&<UserAdministration account={account} english={lang==='en'}/>}
            {section==='about'&&<dl className="divide-y divide-border">
              {versionComponents(version.data?.data,UI_VERSION).map(([name,value])=><div key={name} className="flex items-baseline justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">{name}</dt><dd className="min-w-0 break-all text-right font-mono text-brand">{value}</dd>
              </div>)}
            </dl>}
          </section>
        </div>
      </div>
    </div>
  </WatermarkedWorkspace>;
}

/* ---------------- Traffic (flux, santé TCP, applications, congestion) — démo ---------------- */
function Traffic({setPage}){
  const { TR_CATS, TR_APPS, TR_CELLS, TR_V, TR_FLOWS, seedRand } = useTrafficDemo();
  const [sel,setSel]=useState(0); const [by,setBy]=useState('cat');
  const f=TR_FLOWS[sel]; const card="polaris-card overflow-hidden";
  const head=(n,x)=><div className="h-10 px-4 flex items-center gap-2 border-b border-border-subtle"><h3 className="text-[13px] font-semibold text-foreground">{t(n)}</h3>{x}</div>;
  const r=seedRand('flow'+sel); const W=600; const pts=k=>Array.from({length:40},()=>r()*k);
  const line=(d,mx)=>d.map((v,i)=>`${i?'L':'M'}${(i*W/39).toFixed(1)},${(70-v/mx*62).toFixed(1)}`).join(' ');
  const bars = by==='cat'?TR_CATS.map(([n,v,c])=>[n,v,c]):by==='app'?TR_APPS.map(([n,v])=>[n,v,'var(--app-accent)']):by==='cell'?TR_CELLS.map((c,i)=>['Cellule '+c,[31,24,18,12,9,6][i],'var(--app-accent)']):by==='dnn'?[['internet',84.1,'var(--app-accent)'],['ims',4.3,'var(--app-accent)'],['iot',2.1,'var(--app-accent)']]:[['5QI 9',82.4,'var(--app-accent)'],['5QI 8',9.9,'var(--app-accent)'],['5QI 1',4.1,'var(--app-accent)'],['5QI 5',0.6,'var(--app-accent)']];
  const mx=Math.max(...bars.map(b=>b[1]));
  return (
    <div className="flex-1 overflow-auto scroll-thin bg-surface-2">
      <div className="polaris-content-shell px-8 py-7 space-y-5">
        <div className="flex flex-wrap items-end gap-6">
          <div><div className="text-[12px] text-muted-foreground">POLARIS Traffic</div><h1 className="text-[28px] font-semibold tracking-[-0.02em] leading-[1.15] text-foreground mt-1">Traffic</h1><div className="text-[14px] text-muted-foreground mt-1">{t("Débit, santé TCP, applications, congestion")}</div></div>
          <div className="ml-auto flex items-center gap-3"><span className="text-[11px] font-medium text-warning bg-warning-soft border border-warning-line rounded px-1.5 py-[1px]">{t("Données de démo")}</span><span className="text-[12px] text-subtle">{t("Aucune charge utile, aucune URL complète stockée.")}</span></div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          {[['Volume','412 Go'],['Débit DL','1,84 Gb/s'],['Flux actifs','18 240'],['Établissement TCP','98,6 %'],['RTT médian','31 ms'],['Flux congestionnés','6,2 %']].map(([n,v])=><div key={n} className="polaris-card px-4 py-3"><div className="text-[12px] text-subtle">{t(n)}</div><div className="text-[20px] font-semibold tabular-nums text-foreground mt-0.5">{v}</div></div>)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4">
          <div className={card}>
            {head("Vue d'ensemble",<div className="ml-auto flex gap-1">{[['cat','Catégorie'],['app','Application'],['cell','Cellule'],['dnn','DNN'],['qi','5QI']].map(([k,n])=><button key={k} onClick={()=>setBy(k)} className={`h-7 px-2.5 rounded-md text-[12px] ${by===k?'bg-muted font-semibold text-foreground':'text-muted-foreground'}`}>{t(n)}</button>)}</div>)}
            <div className="p-4 space-y-2.5">{bars.map(([n,v,c])=><div key={n} className="flex items-center gap-3 text-[12.5px]"><span className={`w-32 truncate ${n==='Non identifié'?'text-subtle italic':'text-ink-2'}`}>{t(n)}</span><div className="flex-1 h-2.5 rounded-full bg-muted"><div className="h-2.5 rounded-full" style={{width:(v/mx*100)+'%',background:c}}/></div><span className="w-14 text-right tabular-nums">{v} %</span></div>)}
              {by==='app'&&<div className="text-[11px] text-subtle pt-1">{t("Réseau réel : agrégé uniquement, sans historique par abonné.")}</div>}</div>
          </div>
          <div className={card}>
            {head("Santé TCP")}
            <div className="p-4 grid grid-cols-3 gap-4 text-[12px]">
              {[['SYN → SYN-ACK (réseau)','14 ms'],['SYN-ACK → ACK (UE/radio)','17 ms'],['Sans réponse','0,9 %'],['RST','0,5 %'],['Retransmissions','1,1 %'],['Déséquencements','0,3 %'],['ACK dupliqués','0,7 %'],['Fenêtre nulle','0,2 %'],['ECN CE','0,04 %'],['MSS médian','1 360'],['UDP/QUIC volume','38 %'],['QUIC durée méd.','42 s']].map(([n,v])=><div key={n}><div className="text-subtle">{t(n)}</div><div className="text-[15px] font-semibold tabular-nums text-foreground">{v}</div></div>)}
              <div className="col-span-3 text-[11px] text-subtle">{t("RTT intra-capture et même interface uniquement.")}</div>
            </div>
          </div>
        </div>
        <div className={card}>
          {head("Congestion cellules × temps",<span className="ml-auto flex gap-3 text-[11px]">{Object.values(TR_V).map(([n,c])=><span key={n} className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm" style={{background:c}}/>{t(n)}</span>)}</span>)}
          <div className="p-4"><table className="w-full text-[11px]"><tbody>{TR_CELLS.map(c=>{const rr=seedRand('cg'+c);return <tr key={c}><td className="pr-3 font-mono text-ink-2 w-14">{c}</td>{Array.from({length:48},(_,i)=>{const x=rr();const k=x>0.93?'RADIO':x>0.9?'CORE':x>0.88?'QOS':x>0.87?'IND':'OK';return <td key={i} className="p-[1px]"><div title={t(TR_V[k][0])} className="h-5 rounded-[2px]" style={{background:TR_V[k][1],opacity:k==='OK'?0.15:0.9}}/></td>;})}</tr>;})}</tbody></table>
          <div className="mt-2 flex justify-between text-[11px] text-subtle"><span>−12 h</span><span>{t("maintenant")}</span></div></div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-4 items-start">
          <div className={card}>
            {head("Flux")}
            <div className="overflow-x-auto"><table className="w-full text-[12px]"><thead><tr className="text-left text-[11px] text-subtle">{['UE','Proto','5-uplet','Application','Catégorie','Règle','Cellule','Débit','RTT','Retrans.','Verdict'].map(h=><th key={h} className="px-3 py-2 font-medium border-b border-border-subtle whitespace-nowrap">{t(h)}</th>)}</tr></thead>
            <tbody>{TR_FLOWS.map((x,i)=><tr key={i} onClick={()=>setSel(i)} className={`cursor-pointer whitespace-nowrap ${sel===i?'bg-surface-2 shadow-[inset_2px_0_0_var(--app-accent)]':'hover:bg-surface-2'}`}>
              <td className="px-3 py-2 font-mono">{x[0]}</td><td className="px-3">{x[1]}</td><td className="px-3 font-mono text-[11px] text-muted-foreground whitespace-nowrap">{x[2]} → {x[3]}</td><td className="px-3">{x[4]}</td><td className={`px-3 ${x[5]==='Non identifié'?'italic text-subtle':''}`}>{t(x[5])}</td><td className="px-3 font-mono text-[11px] text-subtle">{x[6]}</td><td className="px-3 font-mono">{x[8]}</td><td className="px-3 tabular-nums">{x[9]} Mb/s</td><td className="px-3 tabular-nums">{x[10]} ms</td><td className="px-3 tabular-nums">{x[11]} %</td>
              <td className="px-3"><span className="text-[11px] font-medium rounded px-1.5 py-[1px] text-white whitespace-nowrap" style={{background:TR_V[x[12]][1]}}>{t(TR_V[x[12]][0])}</span></td></tr>)}</tbody></table></div>
          </div>
          <div className={card}>
            {head("Détail du flux",<span className="ml-auto font-mono text-[11px] text-subtle">{f[0]} · {f[7]}</span>)}
            <div className="p-4 space-y-3">
              {[['Débit',f[9]*1.4,'Mb/s'],['RTT',f[10]*1.5,'ms'],['Retransmissions',Math.max(1,f[11]*2),'%']].map(([n,k,u])=><div key={n}><div className="text-[11.5px] text-subtle">{t(n)} ({u})</div><svg viewBox={`0 0 ${W} 72`} className="w-full h-[56px]"><path d={line(pts(k),k)} fill="none" stroke="var(--app-accent)" strokeWidth="1.6"/></svg></div>)}
              <div className="rounded-md border border-border-subtle p-3 text-[12px]"><div className="flex items-center gap-2"><span className="text-subtle">{t("Verdict")}</span><span className="text-[11px] font-medium rounded px-1.5 text-white" style={{background:TR_V[f[12]][1]}}>{t(TR_V[f[12]][0])}</span></div><div className="mt-1 text-ink-2">{f[13]}</div><div className="mt-1 text-[11px] text-subtle">{t("Règle appliquée")} : {f[6]} · {f[5]}</div></div>
              <button onClick={()=>setPage('sessions')} className="w-full h-9 rounded-md bg-[var(--app-accent)] hover:opacity-90 text-white text-[12.5px] font-medium">{t("Ouvrir la session dans l'Analyzer →")}</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- KPI & Anomalies ---------------- */
// Fiche KPI : [id, nom, version, unité, numérateur, dénominateur, événements sources, dimensions, dédup, invariant, requête]
function MockChart({data,unit}){
  const w=640,h=240,pad=28; const mn=Math.min(...data), mx=Math.max(...data); const lo=mn-(mx-mn)*0.1, hi=mx+(mx-mn)*0.1||1;
  const X=i=>pad+i*(w-pad*2)/(data.length-1), Y=v=>h-pad-(v-lo)/(hi-lo||1)*(h-pad*2);
  const line=data.map((v,i)=>`${i?'L':'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const avg=data.reduce((a,b)=>a+b,0)/data.length;
  return <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full">
    {[0,1,2,3].map(i=>{const y=pad+i*(h-pad*2)/3; const v=hi-(i/3)*(hi-lo); return <g key={i}><line x1={pad} x2={w-pad} y1={y} y2={y} stroke="#F2F2F2"/><text x={2} y={y+3} fontSize="9" fill="#A3A3A3">{fmtV(v,unit)}</text></g>;})}
    <path d={`${line} L${X(data.length-1)},${h-pad} L${X(0)},${h-pad} Z`} fill="var(--app-accent)" opacity="0.08"/>
    <path d={line} fill="none" stroke="var(--app-accent)" strokeWidth="1.8"/>
    <line x1={pad} x2={w-pad} y1={Y(avg)} y2={Y(avg)} stroke="#A3A3A3" strokeDasharray="3 3"/>
    {data.map((v,i)=>Math.abs(v-avg)>(mx-mn)*0.35?<circle key={i} cx={X(i)} cy={Y(v)} r="3.2" fill="#B42318"><title>{fmtV(v,unit)}</title></circle>:null)}
  </svg>;
}

function App({account}) {
  const { demo } = usePolarisMode();
  const version = useVersion(), metrics = useLiveMetrics();
  const kpis = useKpiCatalogue(); const demoLibrary = useDemoLibrary(); const sessionFilter = useSessionFilter();
  const authMe = useAuthMe(!demo);
  const admin = !demo && !authMe.isError && authMe.data?.data?.authenticated===true && authMe.data.data.role==='administrator';
  const health = useHealth();
  const storageSafety = useStorageSafety();
  const homeAlerts = demo ? [] : visibleHomeAlerts(metrics.data?.data,health.data?.data,storageSafety.data?.data,health.isError);
  const [alertFocus,setAlertFocus] = useState(0);
  const [requestError,setRequestError] = useState('');

  const [lang,setLangS] = useState(()=>{ try { return localStorage.getItem('polaris-lang')||'fr'; } catch(e) { return 'fr'; } });
  const setLang = l => { try { localStorage.setItem('polaris-lang',l); } catch(e) {} setLangS(l); };
  LANG = lang;
  const [theme,setThemeS] = useState(()=>{ try { return normalizeTheme(localStorage.getItem('polaris-theme')); } catch(e) { return DEFAULT_THEME; } });
  const setTheme = t => { try { localStorage.setItem('polaris-theme',t); } catch(e) {} setThemeS(t); };
  const [hiddenMods,setHiddenMods] = useState([]);
  useEffect(()=>{ setHiddenMods(loadHidden()); },[]);
  const navHidden = hiddenMods;
  const toggleMod = k => setHiddenMods(h=>{ const n=toggleHidden(h,k); saveHidden(n); return n; });
  const accent = accentOf(theme);
  const [displayMode,setDisplayMode] = useState(()=>{
    try {
      return localStorage.getItem('polaris-display-mode')==='dark'?'dark':'light';
    } catch { return 'light'; }
  });
  useEffect(()=>{
    try { localStorage.setItem('polaris-display-mode',displayMode); } catch {}
    const root = document.documentElement;
    root.classList.toggle('dark',displayMode==='dark');
    return ()=>root.classList.remove('dark');
  },[displayMode]);
  useEffect(()=>{
    const root = document.documentElement;
    root.style.setProperty('--app-accent',accent);
    root.style.setProperty('--polaris-teal',POLARIS_TEAL);
    return ()=>{
      root.style.removeProperty('--app-accent');
      root.style.removeProperty('--polaris-teal');
    };
  },[accent]);

    const readP = () => { const h=(location.hash||'').replace('#',''); if(h==='templates'){ try { localStorage.setItem('polaris-kpi-tab', JSON.stringify('dash')); location.hash = 'kpi'; } catch(e) {} return 'kpi'; } return (h!=='trafic'||TRAFFIC_ENABLED) && ['sessions','nodes','settings','kpi','live','trafic'].includes(h) ? h : 'home'; };
  const [requestedPage,setPageS] = useState(readP);
  const page = requestedPage==='nodes'&&!admin?'home':requestedPage;
  const [liveCallflowTraceId,setLiveCallflowTraceId] = useState(null);
  const setPage = p => { if(p==='trafic'&&!TRAFFIC_ENABLED) p='home'; if(p==='templates'){ try { localStorage.setItem('polaris-kpi-tab', JSON.stringify('dash')); } catch(e) {} p='kpi'; } try { location.hash = p; } catch(e) {} setPageS(p); };
  useEffect(()=>{ const f=()=>setPageS(readP()); window.addEventListener('hashchange',f); return ()=>window.removeEventListener('hashchange',f); },[]);
  const [tabs,setTabs] = useState([]);
  const seededDemo = useRef(false);
  useEffect(()=>{
    if (demo && !seededDemo.current) {
      seededDemo.current=true;
      setTabs(ts=>ts.length ? ts : demoLibrary.tabs.map(tab=>({...tab,demoOnly:true})));
    } else if (!demo) {
      seededDemo.current=false;
      setTabs(ts=>ts.filter(tab=>!tab.demoOnly));
    }
  },[demo]);
  const [tabId,setTabId] = useState('t1');
  const scopedStorage=account?{
    getItem:key=>localStorage.getItem(key+':'+account.user_id),
    setItem:(key,value)=>localStorage.setItem(key+':'+account.user_id,value),
  }:undefined;
  const [saved,setSaved] = useState(()=>loadSavedQueries(scopedStorage));
  // 2.9.3 (partie 1, CLAUDE1 7392876127) — écriture masquée des requêtes.
  useEffect(()=>{saveSavedQueries(saved,scopedStorage);},[saved]);
  const [savedMeta,setSavedMeta] = useState(()=>{ try { return JSON.parse((scopedStorage??localStorage).getItem(SAVED_META_KEY))||{}; } catch(e) { return {}; } });
  // 2.9.3 (c) — écrit sans identité, clés comprises (saveSavedMeta).
  useEffect(()=>{ try { saveSavedMeta(savedMeta,scopedStorage); } catch(e) {} },[savedMeta]);
  // 2.9.3 (cœur #13 7394347496 §3) — les comptes fictifs n'existent qu'en Démo. En mode réel,
  // l'utilisateur vient du proxy d'authentification (lecture seule) : aucune autorité locale.
  const [demoUser,setDemoUser] = useState(DEMO_USERS[0]); const [libFilter,setLibFilter] = useState('all');
  const user = demo ? demoUser : account ? {
    id:account.user_id,name:account.display_name||account.login,accountRole:roleLabel(account.role,lang==='en'),
    initials:(account.display_name||account.login).slice(0,2).toUpperCase(),
  } : realLibraryUser(authMe.data?.data);
  const logout=account?async()=>{
    try {await request('/auth/logout',{method:'POST'});location.reload();}
    catch {setRequestError(lang==='en'?'Sign-out failed. Try again.':'Déconnexion impossible. Réessayez.');}
  }:undefined;
  const setUser = demo ? setDemoUser : undefined;
  // 2.9.3 (d) — « Résultats » et « Dernière exécution » viennent de la dernière exécution réelle.
  const localSavedList = savedListWithMeta([...saved,...demoLibrary.saved.filter(x=>!saved.some(y=>y.n===x.n))],savedMeta).map(x=>{ const owner=demo?(x.owner||DEMO_OWNERS[x.n]||'u1'):user.id; return {...x,owner,pub:savedMeta[x.n]?.pub ?? !!x.shared,fav:savedMeta[user.id+'|'+x.n]?.fav ?? (demo?(owner===user.id&&user.id==='u1'?!!x.fav:false):!!x.fav)}; }).filter(x=>x.owner===user.id||x.pub);
  const scope = authMe.data?.data?.role ?? '';
  const serverEnabled = !demo && analyzerAtLeast(version.data?.data?.backend_api,59,0) && ['administrator','operator'].includes(scope);
  const serverSaved = useServerSavedQueries(serverEnabled,account?.user_id??scope);
  const [savingServer,setSavingServer] = useState(false);
  const serverWrite = useRef(false);
  const serverRows = (Array.isArray(serverSaved.data?.data) ? serverSaved.data.data : []).map(row=>{
    const draft=serverQueryDraft(row.query);
    const meta=savedMeta['server:'+row.id]??{};
    const updated=row.updated_at_ns ? new Date(Number(row.updated_at_ns)/1e6) : null;
    return {n:row.name,desc:row.description,c:draft.conds,draft,server:row,
      owner:row.owner_role===scope?user.id:row.owner_role,canWrite:row.owner_role===scope||scope==='administrator',
      pub:row.visibility==='shared',fav:savedMeta[user.id+'|server:'+row.id]?.fav??false,
      r:meta.r,last:meta.last,updated_at:updated&&Number.isFinite(updated.getTime())?updated.toISOString():undefined};
  });
  const savedList = serverEnabled ? [...serverRows,...localSavedList] : localSavedList;
  const mutateSaved = async (operation,onSuccess) => {
    if(serverWrite.current)return;
    serverWrite.current=true;
    setSavingServer(true);
    setRequestError('');
    try {
      const result=await operation();
      onSuccess?.(result.data);
      await serverSaved.refetch();
    } catch(error) {
      setRequestError(error.message);
      await serverSaved.refetch();
    } finally {serverWrite.current=false;setSavingServer(false);}
  };
  const changeServerQuery = (q,changes) => mutateSaved(()=>writeServerSavedQuery({
    name:q.server.name,description:q.server.description,visibility:q.server.visibility,query:q.server.query,...changes,
  },q.server));
  const migrationAttempt = useRef(new Set());
  useEffect(()=>{
    if(!serverEnabled||!serverSaved.isSuccess||!localSavedList.length||migrationAttempt.current.has(scope)||serverWrite.current)return;
    migrationAttempt.current.add(scope);
    const candidates=[...localSavedList];
    void mutateSaved(async()=>{
      let failures=0;
      for(const local of candidates) {
        try {
          const draft=local.draft??mkDraft({conds:local.c,rat:local.c.find(c=>c[0]==='RAT')?.[1]??'',period:''});
          const unsupported=querySupport(draft,false);
          if(unsupported)throw new Error(unsupported);
          const query=savedQueryFilter({...draft,timeAnchorMs:draft.timeAnchorMs??Date.now()});
          const visibility=local.pub?'shared':'private';
          const prior=serverRows.find(row=>row.server.owner_role===scope&&row.n===local.n&&row.server.visibility===visibility
            &&row.desc===(local.desc||undefined)&&equalSavedFilter(row.server.query,query));
          const id=prior?.server.id??(await writeServerSavedQuery({name:local.n,description:local.desc||undefined,visibility,query})).data.id;
          setSaved(current=>current.filter(item=>item.n!==local.n));
          setSavedMeta(current=>({...current,['server:'+id]:current[local.n],[user.id+'|server:'+id]:{fav:local.fav}}));
        } catch { failures++; }
      }
      if(failures)setRequestError(lang==='en'?'Some local queries could not be migrated and remain in this browser.':'Certaines requêtes locales n’ont pas pu être transférées et restent dans ce navigateur.');
      return {};
    });
  },[serverEnabled,serverSaved.isSuccess,scope,localSavedList.length]);
  const recordRun = (name,response) => {
    if(demo||!name) return;
    const total = response?.meta?.total;
    const r = total!=null&&total!==''&&Number.isFinite(Number(total)) ? Number(total) : records(response?.data,'sessions').length;
    const last = new Date().toISOString();
    setSavedMeta(meta=>({...meta,[name]:{...meta[name],r,last}}));
  };
  const libraryExecution = useRef(null);
  const [executing,setExecuting] = useState(null);
  const beginLibraryExecution = key => {
    if(libraryExecution.current!==null) return false;
    libraryExecution.current = key;
    setExecuting(key);
    return true;
  };
  const endLibraryExecution = () => {
    libraryExecution.current = null;
    setExecuting(null);
  };
  const toggleFav = q => setSavedMeta(m=>({...m,[user.id+'|'+(q.server?'server:'+q.server.id:q.n)]:{fav:!q.fav}}));
  const togglePub = q => q.server ? changeServerQuery(q,{visibility:q.pub?'private':'shared'}) : setSavedMeta(m=>({...m,[q.n]:{...m[q.n],pub:!q.pub}}));
  const deleteSaved = q => { if(q.server){mutateSaved(()=>deleteServerSavedQuery(q.server));return;} setSaved(sv=>sv.filter(x=>x.n!==q.n)); setSavedMeta(m=>({...m,[q.n]:{...m[q.n],deleted:true}})); };
  const [aview,setAview] = useState('queries');
  const active = tabs.find(x=>x.id===tabId);
  const view = aview==='queries' || !active ? 'library' : (active.mode==='edit' ? 'edit' : 'results');
  const conds = active ? active.conds : [];
  const setConds = c => active && setTabs(ts=>ts.map(x=>x.id===active.id?{...x,conds:c.map(y=>y.length>2?y:[y[0],y[1],'='])}:x));
  const sessionsQuery = useSessions({ page:1, page_size:100, sort:'capture_id', order:'asc' }, page==='sessions');
  const listedSessions = records(sessionsQuery.data?.data, 'sessions');
  const adaptSession = x => toLegacySession(x);
  const sourceRows = listedSessions.map(x=>demo ? x : adaptSession(x));
  const rows = useMemo(()=>{
    if (!active) return [];
    const ue = active.ue;
    const data = demo ? sourceRows : (active.apiRows ? active.apiRows.map(adaptSession) : sourceRows);
    const draftRat = active.ran && active.draft && !active.draft.legacyColumns ? active.draft.rat : null;
    return demo ? data.filter(s=>(!ue || (Array.isArray(ue)?ue.includes(s.ue):s.ue===ue)) && (!draftRat || s.rat===draftRat) && matchQ(s,active.conds,active.join)) : data;
  },[active?.apiRows,active?.ue,active?.ran,active?.draft?.legacyColumns,active?.draft?.rat,active?.conds,active?.join,demo,sessionsQuery.data]);
  const [sel,setSel] = useState(3);
  const s = rows.find(r=>(r.key ?? r.id)===sel) || rows.find(r=>r.id!=null);
  const selectedIdentities = useSessionIdentities(page==='sessions' && view==='results' && !demo ? s?.session_id : null, true, s?.dataset_id);
  const listIdentityMap = useMemo(()=>s?.session_id && selectedIdentities.data?.data ? {[s.session_id]:selectedIdentities.data.data} : {},[s?.session_id,selectedIdentities.data]);
  const bundle = useSessionBundle(page==='sessions' && view==='results' ? s?.id : null, s?.dataset_id);
  const detailSession = bundle.session.data?.data ? toLegacySession(bundle.session.data.data) : null;
  const detailErrors = s?.id == null ? [] : [['session',bundle.session],['events',bundle.events],['procedures',bundle.procedures],['callflow',bundle.callflow],['correlations',bundle.correlations]]
    .filter(([,query])=>query.isError)
    .map(([endpoint,query])=>({endpoint:`/sessions/${encodeURIComponent(String(s.id))}${endpoint==='session'?'':`/${endpoint}`}`,message:query.error?.message ?? 'Cause inconnue'}));
  const selected = s ? (demo ? s : {...s,...Object.fromEntries(Object.entries(detailSession ?? {}).filter(([key,v])=>key!=='d' && v!=null && v!=='—' && !(Array.isArray(v)&&!v.length))),id:detailSession?.id ?? s.id,session_id:detailSession?.session_id ?? s.session_id,d:bundle.detail || s.d,detailErrors,detailLoading:(bundle.callflow.isFetching || bundle.events.isFetching) && !(bundle.detail?.msgs?.length)}) : null;
  const nameOf = c => `${c.length?c.map(x=>x[1]).join(' · '):'Toutes les sessions'}${demo ? ' · run 482' : ''}`;
  const patch = (id,o) => setTabs(ts=>ts.map(x=>x.id===id?{...x,...o}:x));
  const newTab = (draft=mkDraft(),title) => { const id='q'+Date.now(); setTabs(ts=>[...ts,{id,k:'Requête',n:title||'Nouvelle requête',conds:[],mode:'edit',draft,dirty:!!title,demoOnly:demo}]); setTabId(id); setAview('tab'); };
  const openSaved = q => { const id='q'+Date.now(); const c=q.c.map(y=>[y[0],y[1],y[2]||'=',...y.slice(3)]); const draft=q.draft?mkDraft({...q.draft,conds:c,name:q.n}):mkDraft({tpl:q.g,scope:q.p,conds:c,name:q.n}); setTabs(ts=>[...ts,{id,k:'Requête',n:q.n,conds:c,join:draft.join||'ET',mode:demo?'results':'edit',draft,serverQuery:q.server,demoOnly:demo}]); setTabId(id); setAview('tab'); };
  const savedDraft = q => { const c=q.c.map(y=>[y[0],y[1],y[2]||'=',...y.slice(3)]); return q.draft?mkDraft({...q.draft,conds:c,name:q.n}):mkDraft({tpl:'Parcourir',scope:'',conds:c,name:q.n,rat:c.find(y=>y[0]==='RAT')?.[1]||'5G SA'}); };
  const editSaved = q => { const id='q'+Date.now(); const draft=savedDraft(q); setTabs(ts=>[...ts,{id,k:'Requête',n:q.n,conds:draft.conds,join:draft.join||'ET',mode:'edit',draft,serverQuery:q.server,demoOnly:demo}]); setTabId(id); setAview('tab'); };
  const sessionRequestError = error => setRequestError(error.code==='SESSION_FILTER_CACHE_WARMING'
    ? (lang==='en'?'The index is rebuilding. Try again in a minute.':'Index en cours de reconstruction. Réessayez dans une minute.')
    : error.message);
  const runSaved = q => {
    if(libraryExecution.current!==null||sessionFilter.isPending) return;
    const id='q'+Date.now(); const draft={...savedDraft(q),timeAnchorMs:Date.now()}; setRequestError('');
    // 2.9.3 (b) — ce que l'Analyzer ne sait pas faire, ou un IMSI masqué à ressaisir : l'éditeur s'ouvre avec la raison.
    const unsupported = q.server ? null : querySupport(draft,demo); if (unsupported) { editSaved(q); setRequestError(unsupported); return; }
    if(!beginLibraryExecution(queryKey(q))) return;
    sessionFilter.mutate(q.server?{...draft,storedFilter:q.server.query}:draft,{onSuccess:response=>{ recordRun(q.server?'server:'+q.server.id:q.n,response); setTabs(ts=>[...ts,{id,k:'Requête',n:q.n,conds:draft.conds,join:draft.join||'ET',mode:'results',ran:true,draft,serverQuery:q.server,dirty:false,demoOnly:demo,apiRows:demo?undefined:records(response.data,'sessions')}]); setTabId(id); setAview('tab'); },onError:sessionRequestError,onSettled:endLibraryExecution}); };
  const systemQueries = [{n:'Toutes les sessions',desc:'Sans critère : toutes les sessions du périmètre et de la période',c:[],all:true},...STARTERS.map(([n,desc,c])=>({n,desc,c}))].map(x=>({...x,sys:true,owner:'system',pub:true,last:savedMeta[x.n]?.last,r:savedMeta[x.n]?.r,fav:!!savedMeta[user.id+'|'+x.n]?.fav}));
  const renameSaved = (q,n) => { if(q.server){changeServerQuery(q,{name:n});return;} setSaved(sv=>[{n,desc:q.desc,g:q.g,p:q.p,c:q.c,draft:q.draft?{...q.draft,name:n}:undefined,owner:q.owner,last:q.last,r:q.r,shared:q.pub},...sv.filter(x=>x.n!==q.n&&x.n!==n)]); setSavedMeta(m=>({...m,[q.n]:{...m[q.n],deleted:true},[n]:{...m[n],deleted:false,pub:q.pub},[user.id+'|'+n]:{fav:q.fav}})); };
  const duplicateSaved = q => q.server ? mutateSaved(()=>writeServerSavedQuery({
    name:q.n+' (copie)',description:q.desc,query:q.server.query,visibility:'private',
  })) : editSaved({...q,n:q.n+' (copie)'});
  const editActive = () => { if (!active) return; patch(active.id,{mode:'edit',draft:active.draft||mkDraft({conds:active.conds,name:active.n,join:active.join||'ET'})}); };
  const setDraft = d => patch(active.id,{draft:d,dirty:true,n:d.name||'Nouvelle requête'});
  const runQuery = d => { const id=active.id;
    if(libraryExecution.current!==null||sessionFilter.isPending) return;
    setRequestError('');
    sessionFilter.mutate(active.serverQuery?{...d,storedFilter:editedSavedQueryFilter(d,active.serverQuery.query)}:d,{onSuccess:response=>{ if(active.serverQuery)recordRun('server:'+active.serverQuery.id,response); else if(saved.some(x=>x.n===d.name))recordRun(d.name,response); patch(id,{conds:d.conds,join:d.join,n:d.name||[d.rat,d.periodMode==='run'?d.scope:d.period].filter(Boolean).join(' · ')||nameOf(d.conds),mode:'results',ran:true,draft:d,apiRows:demo?undefined:records(response.data,'sessions')}); },onError:sessionRequestError});
  };
  const displayAllSessions = () => {
    const id='q'+Date.now(); const draft=mkDraft({name:'Toutes les sessions',legacyColumns:true});
    if(sessionFilter.isPending||!beginLibraryExecution('all')) return;
    setRequestError('');
    sessionFilter.mutate(draft,{onSuccess:response=>{
      recordRun(draft.name,response);
      setTabs(ts=>[...ts,{id,k:'Requête',n:'Toutes les sessions',conds:[],join:'ET',mode:'results',ran:true,draft,dirty:false,demoOnly:demo,apiRows:demo?undefined:records(response.data,'sessions')}]);
      setTabId(id); setAview('tab');
    },onError:sessionRequestError,onSettled:endLibraryExecution});
  };
  const saveQuery = d => { const n=d.name||nameOf(d.conds);
    const existing=savedList.find(query=>query.n===n);
    if(serverEnabled) {
      const id=active.id;
      const original=active.serverQuery??existing?.server;
      if(original&&original.owner_role!==scope&&scope!=='administrator')return;
      if(original && original.id!==active.serverQuery?.id && (!existing.canWrite||!window.confirm('Remplacer la requête enregistrée « '+n+' » ?'))) return;
      mutateSaved(()=>writeServerSavedQuery({
        name:n,description:original?.description,visibility:original?.visibility??(existing?.pub?'shared':'private'),
        query:savedQueryFilter(d,original?.query),
      },original),row=>{
        if(!original&&existing&&!existing.server)setSaved(current=>current.filter(item=>item.n!==n));
        patch(id,{dirty:false,n,draft:{...d,name:n},serverQuery:row});
      });
      return;
    }
    if(existing&&(existing.owner!==user.id||!window.confirm('Remplacer la requête enregistrée « '+n+' » ?'))) return;
    setSaved(sv=>[{...sv.find(query=>query.n===n),n,g:d.tpl,p:d.scope,c:d.conds,draft:d,owner:user.id},...sv.filter(x=>x.n!==n)]);
    setSavedMeta(m=>({...m,[n]:{...m[n],deleted:false}}));
    patch(active.id,{dirty:false,n,draft:{...d,name:n}}); };
  const cancelEdit = () => {
    if (active.ran || active.conds.length) { patch(active.id,{mode:'results'}); return; }
    const i = tabs.findIndex(x=>x.id===active.id);
    const nx = tabs.filter(x=>x.id!==active.id);
    setTabs(nx);
    setTabId(nx.length ? nx[Math.max(0,i-1)].id : null);
    setAview('queries');
  };
  const pickTab = id => { setTabId(id); setAview('tab'); };
  const closeTab = id => {
    const tb = tabs.find(x=>x.id===id);
    if (tb && tb.dirty && !window.confirm('Cet onglet contient des modifications non enregistrées. Fermer quand même ?')) return;
    const i = tabs.findIndex(x=>x.id===id);
    const nx = tabs.filter(x=>x.id!==id);
    setTabs(nx);
    if (id===tabId) {
      if (!nx.length) { setTabId(null); setAview('queries'); }
      else setTabId(nx[Math.max(0,i-1)].id);
    }
  };
  const [msg,setMsg] = useState(0);
  const [lens,setLens] = useState(null);
  // 2.9.1 (W3) — tailles relues du stockage (`layout.ts`), le Ladder d'abord par défaut.
  const L0 = (()=>{ try { return loadLayout(localStorage.getItem(LAYOUT_KEY)); } catch(e) { return loadLayout(null); } })();
  const DEF = LAYOUT_DEFAULTS;
  const [gridPct,setGridPct] = useState(L0.gridPct ?? DEF.gridPct);
  const [gridHidden,setGridHidden] = useState(L0.gridHidden ?? false);
  const [insPct,setInsPct] = useState(L0.insPct ?? DEF.insPct);
  const [anaPct,setAnaPct] = useState(L0.anaPct ?? DEF.anaPct);
  const [insHidden,setInsHidden] = useState(L0.insHidden ?? false);
  const [anaHidden,setAnaHidden] = useState(L0.anaHidden ?? false);
  const [jouPct,setJouPct] = useState(L0.jouPct ?? DEF.jouPct);
  const [jouHidden,setJouHidden] = useState(L0.jouHidden ?? true);
  const [geoPct,setGeoPct] = useState(L0.geoPct ?? DEF.geoPct);
  const [geoHidden,setGeoHidden] = useState(L0.geoHidden ?? true);
  const [geoMode,setGeoMode] = useState('standard');
  const [geoFullscreen,setGeoFullscreen] = useState(false);
  const [geoFocusPct,setGeoFocusPct] = useState(() => { try { return Math.min(64,Math.max(32,Number(localStorage.getItem('polaris-map-focus-width')) || 52)); } catch { return 52; } });
  useEffect(() => { try { localStorage.setItem('polaris-map-focus-width',String(geoFocusPct)); } catch {} },[geoFocusPct]);
  const geoActive = selected && !geoHidden;
  const geoSession = useMemo(() => {
    if (!s || demo) return s;
    const detail = bundle.session.data?.data;
    const present = Object.entries(detail ?? {}).filter(([key,value])=>key!=='d' && value!=null && value!=='—' && !(Array.isArray(value)&&!value.length));
    return {...s,...Object.fromEntries(present),d:bundle.detail || s.d};
  },[s,demo,bundle.session.data,bundle.detail]);
  const geoFocus = geoActive && geoMode === 'focus';
  const closeGeo = () => { setGeoHidden(true); setGeoMode('standard'); setGeoFullscreen(false); };
  const maxGeoWidth = geoFocus ? 64 : Math.max(18,Math.min(48,60-(insHidden?0:insPct)-(anaHidden?0:anaPct)-(jouHidden?0:jouPct)));
  const minGeoWidth = geoFocus ? 32 : 18;
  const geoWidth = Math.min(maxGeoWidth,geoFocus ? geoFocusPct : geoPct);
  const resizeGeo = value => (geoFocus ? setGeoFocusPct : setGeoPct)(Math.max(minGeoWidth,Math.min(maxGeoWidth,value)));
  const [full,setFull] = useState(false);
  useEffect(()=>{ try { localStorage.setItem(LAYOUT_KEY,JSON.stringify({gridPct,gridHidden,insPct,anaPct,insHidden,anaHidden,jouPct,jouHidden,geoPct,geoHidden})); } catch(e) {} },[gridPct,gridHidden,insPct,anaPct,insHidden,anaHidden,jouPct,jouHidden,geoPct,geoHidden]);
  const mainRef = useRef(null), lowRef = useRef(null), rowRef = useRef(null);
  const resetLayout = () => { setGridPct(DEF.gridPct); setInsPct(DEF.insPct); setAnaPct(DEF.anaPct); setJouPct(DEF.jouPct); setGeoPct(DEF.geoPct); };
  const drag = (e,kind) => { e.preventDefault(); const r = rowRef.current.getBoundingClientRect();
    const mv = ev => {
      const fromRight = (r.right-ev.clientX)/r.width*100;
      if(kind==='ana') setAnaPct(Math.min(40,Math.max(14,fromRight)));
      else if(kind==='jou') setJouPct(Math.min(45,Math.max(16,fromRight-(anaHidden?0:anaPct)-(insHidden?0:insPct))));
    };
    const up = () => { window.removeEventListener('mousemove',mv); window.removeEventListener('mouseup',up); document.body.style.cursor=''; };
    document.body.style.cursor = 'col-resize'; window.addEventListener('mousemove',mv); window.addEventListener('mouseup',up); };
  const ui = {full,setFull,gridHidden,setGridHidden};
  useEffect(()=>{ setMsg(0); setLens(null); },[s?.id]);
  return (
    <div style={{"--app-accent":accent}} className={`${['home','live','nodes','settings'].includes(page)?'polaris-engineering-workspace':''} polaris-app-shell bg-surface-2 text-foreground text-base`}>
      <TopBar onLogout={logout} page={page} setPage={setPage} onAnalyzer={()=>setAview('queries')} accent={accent} onSettings={()=>setPage('settings')} onAdministration={admin&&isVisible(navHidden,'nodes')?()=>setPage('nodes'):undefined} metrics={metrics} version={version} demo={demo} hidden={navHidden} user={user} onSwitchUser={setUser} displayMode={displayMode} onToggleDisplayMode={()=>setDisplayMode(mode=>mode==='dark'?'light':'dark')} alertCount={homeAlerts.length} onOpenAlerts={()=>{setPage('home');setAlertFocus(value=>value+1);}} onMine={()=>{ setPage('sessions'); setAview('queries'); setLibFilter('my'); }}/>
      <div className="polaris-main-workspace">
        {sessionFilter.publicationRetrySeconds != null
          ? <div role="status" className="polaris-workspace-notice border border-warning-line bg-warning-soft text-warning">Publication en cours, nouvel essai dans {sessionFilter.publicationRetrySeconds} s</div>
          : (requestError||(serverEnabled&&view==='library'&&serverSaved.error?.message))&&<div role="alert" className="polaris-workspace-notice border border-warning-line bg-warning-soft text-warning">{requestError||serverSaved.error?.message}</div>}
      {page==='settings' ? <Settings account={account} theme={theme} setTheme={setTheme} displayMode={displayMode} setDisplayMode={setDisplayMode} lang={lang} setLang={setLang} onClose={()=>setPage('home')}/> : page==='home' ? <Home hidden={navHidden} admin={admin} demo={demo} metrics={metrics} health={health} safety={storageSafety} alerts={homeAlerts} lang={lang} alertFocus={alertFocus} setPage={setPage} onNew={()=>{ setPage('sessions'); newTab(); }}/> : page==='kpi' ? <KpiModule t={t} admin={admin} lang={lang} setPage={setPage} KPIS={kpis.catalogue} mockSeries={kpis.mockSeries} MockChart={MockChart} fmtV={fmtV} user={user} userName={userName} DashboardView={<QueryLibrary saved={savedList} onNew={(d,tt)=>{setPage('sessions'); newTab(d,tt);}} onOpen={q=>{setPage('sessions'); openSaved(q);}}/>}/> : page==='live' ? (liveCallflowTraceId ? <LiveTraceCallflow traceId={liveCallflowTraceId} onClose={()=>setLiveCallflowTraceId(null)}/> : <LiveModule t={t} english={lang==='en'} setPage={setPage} onOpenTraceCallflow={setLiveCallflowTraceId}/>) : page==='trafic' ? (TRAFFIC_ENABLED && demo ? <Traffic setPage={setPage}/> : <div className="p-8">Non disponible : backend à venir</div>) : page==='nodes' ? <Administration Card={Card} nodeManager={<Nodes/>} hidden={hiddenMods} onToggle={toggleMod} onSettings={()=>setPage('settings')}/> : <>
      {!full && <Tabs tabs={tabs} active={view==='library'?null:tabId} home={view==='library'} onPick={pickTab} onClose={closeTab} onHome={()=>setAview('queries')} onNew={()=>newTab()}/>}
      {view==='library' ? <QueryLibrary saved={savedList} system={systemQueries} onRename={renameSaved} onNew={newTab} onOpen={openSaved} onRun={runSaved} onEdit={editSaved} onToggleFav={toggleFav} onDelete={deleteSaved} onTogglePub={togglePub} onDuplicate={duplicateSaved} user={user} flt={libFilter} setFlt={setLibFilter} onDisplayAll={displayAllSessions} executing={executing??(sessionFilter.isPending?'editor':null)} lang={lang}/> : view==='edit' ? <SessionQueryEditor key={active.id} english={lang==='en'} saved={savedList.some(query=>query.n===active.draft?.name)} draft={active.draft} setDraft={setDraft} dirty={active.dirty} run={runQuery} executing={sessionFilter.isPending} save={saveQuery} saving={savingServer||Boolean(active.serverQuery&&active.serverQuery.owner_role!==scope&&scope!=='administrator')} cancel={cancelEdit} sessionRows={sourceRows}/> : <div ref={rowRef} className={`analyzer-workspace polaris-engineering-workspace relative flex-1 flex min-h-0 p-2 bg-surface-2 ${geoFocus && !full ? "geo-workspace-focus" : ""}`}>
        <main inert={geoActive && geoFullscreen && !full ? true : undefined} ref={mainRef} className="flex-1 min-h-0 min-w-0 overflow-hidden flex flex-col">
          {!full && !gridHidden && <>
            <Grid key={active?.id} rows={rows} sel={s?.key ?? s?.id} setSel={setSel} conds={conds} setConds={setConds} onEdit={editActive} height={`${gridPct}%`} identityMap={listIdentityMap} queryDraft={active?.draft} onColumnsChange={variableColumns=>active&&patch(active.id,{draft:{...active.draft,variableColumns},dirty:true})} onDraftChange={draft=>active&&patch(active.id,{draft,dirty:true})} onColumnConfigInit={sessionColumns=>active?.draft&&patch(active.id,{draft:{...active.draft,sessionColumns}})}/>
            <div role="separator" aria-label={t('Hauteur du tableau des sessions')} aria-orientation="horizontal" aria-valuenow={Math.round(gridPct)} aria-valuemin={12} aria-valuemax={70} tabIndex={0}
              onKeyDown={event=>{
                const delta = event.key==='ArrowDown'?2:event.key==='ArrowUp'?-2:0;
                if(!delta) return;
                event.preventDefault();
                event.stopPropagation();
                setGridPct(value=>Math.min(70,Math.max(12,value+delta)));
              }}
              onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);}}
              onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;const r=mainRef.current.getBoundingClientRect();setGridPct(Math.min(70,Math.max(12,(e.clientY-r.top)/r.height*100)));}}
              onDoubleClick={()=>setGridPct(DEF.gridPct)} title={t('Hauteur du tableau des sessions')} className="analyzer-splitter group h-2 shrink-0 cursor-row-resize relative"><div className="absolute left-1/2 -translate-x-1/2 top-[3px] h-[2px] w-10 rounded-full bg-track group-hover:bg-[var(--app-accent)] group-hover:w-full transition-all"/></div>
          </>}
          <div ref={lowRef} className="flex-1 min-h-0 flex">
            <div className="flex-1 min-h-0 min-w-0 flex flex-col">{selected ? <Detail s={selected} sel={msg} setSel={setMsg} lens={lens} ui={ui} onOpenSession={id=>setSel(id)}/> : <div className="p-8 text-muted-foreground polaris-card flex-1">{sessionsQuery.isError ? sessionsQuery.error.message : sessionsQuery.isPending ? "Connexion POLARIS…" : "Aucune session"}</div>}</div>
          </div>
        </main>
        {geoActive && !full && <>
          <div hidden={geoFullscreen} role="separator" aria-label="Largeur Geolocating" aria-orientation="vertical"
            aria-valuemin={minGeoWidth} aria-valuemax={maxGeoWidth} aria-valuenow={Math.round(geoWidth)} tabIndex={0}
            className="group w-2 shrink-0 cursor-col-resize relative touch-none"
            onPointerDown={e=>{ e.currentTarget.dataset.start = String(e.clientX); e.currentTarget.dataset.width = String(geoWidth); e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerMove={e=>{ if(e.currentTarget.hasPointerCapture(e.pointerId)) resizeGeo(Number(e.currentTarget.dataset.width) + (Number(e.currentTarget.dataset.start)-e.clientX)/rowRef.current.clientWidth*100); }}
            onKeyDown={e=>{ if(e.key==='ArrowLeft'||e.key==='ArrowRight') { e.preventDefault(); resizeGeo(geoWidth+(e.key==='ArrowLeft'?2:-2)); } }}
            onDoubleClick={()=>resizeGeo(geoFocus?52:DEF.geoPct)}>
            <div className="absolute top-1/2 -translate-y-1/2 left-[3px] w-[2px] h-10 rounded-full bg-track group-hover:bg-[var(--app-accent)] group-hover:h-full transition-all"/>
          </div>
          <aside style={geoFullscreen?undefined:{width:`${geoWidth}%`}} aria-label="Geolocating"
            className={`${geoFullscreen?'absolute inset-2 z-30':'shrink-0'} bg-card flex flex-col min-w-0 rounded-xl border border-border overflow-hidden`}>
            <GeoPanel s={geoSession} msg={msg} setMsg={setMsg} onHide={closeGeo} focus={Boolean(geoFocus)} onFocus={()=>setGeoMode(geoFocus?'standard':'focus')}
              fullscreen={geoFullscreen} onFullscreen={()=>setGeoFullscreen(value=>!value)} displayMode={displayMode}/>
          </aside>
        </>}
        <div className="geo-side-panels contents" inert={geoActive && geoFullscreen && !full ? true : undefined}>
        {selected && !full && (jouHidden ? null : <><div onMouseDown={e=>drag(e,'jou')} onDoubleClick={resetLayout} title="Glisser pour redimensionner · double-clic pour restaurer" className="group w-2 shrink-0 cursor-col-resize relative"><div className="absolute top-1/2 -translate-y-1/2 left-[3px] w-[2px] h-10 rounded-full bg-track group-hover:bg-[var(--app-accent)] group-hover:h-full transition-all"/></div><aside style={{width:`${jouPct}%`}} aria-label="Parcours abonné" className="shrink-0 bg-card flex flex-col min-w-0 rounded-xl border border-border overflow-hidden"><div className="h-[42px] shrink-0 px-4 flex items-center border-b border-border"><span className="text-[13px] font-semibold text-foreground">Parcours abonné</span><button onClick={()=>setJouHidden(true)} title="Masquer Parcours abonné" className="ml-auto w-7 h-7 rounded-md grid place-items-center text-muted-foreground hover:bg-muted">×</button></div><div className="flex-1 overflow-auto scroll-thin"><SubscriberJourney s={selected} onOpen={id=>{ if(id) setSel(id); }}/></div></aside></>)}
        {selected && !full && (insHidden ? null : <><div role="separator" aria-label={t('Largeur du panneau de décodage')} aria-orientation="vertical"
          aria-valuemin={14} aria-valuemax={45} aria-valuenow={Math.round(insPct)} tabIndex={0}
          onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();e.currentTarget.dataset.x=String(e.clientX);e.currentTarget.dataset.width=String(insPct);e.currentTarget.setPointerCapture(e.pointerId);}}
          onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;setInsPct(Math.min(45,Math.max(14,Number(e.currentTarget.dataset.width)+(Number(e.currentTarget.dataset.x)-e.clientX)*100/rowRef.current.clientWidth)));}}
          onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();setInsPct(value=>Math.min(45,Math.max(14,value+(e.key==='ArrowLeft'?2:-2))));}}}
          onDoubleClick={()=>setInsPct(DEF.insPct)} title={t('Largeur du panneau de décodage')} className="analyzer-splitter group w-2 shrink-0 cursor-col-resize relative"><div className="absolute top-1/2 -translate-y-1/2 left-[3px] w-[2px] h-10 rounded-full bg-track group-hover:bg-[var(--app-accent)] group-hover:h-full transition-all"/></div><Inspector key={selected.id} s={selected} sel={msg} lens={lens} setLens={setLens} width={`${insPct}%`} onHide={()=>setInsHidden(true)}/></>)}
        {selected && !full && (anaHidden ? null : <><div onMouseDown={e=>drag(e,'ana')} onDoubleClick={resetLayout} title="Glisser pour redimensionner · double-clic pour restaurer" className="group w-2 shrink-0 cursor-col-resize relative"><div className="absolute top-1/2 -translate-y-1/2 left-[3px] w-[2px] h-10 rounded-full bg-track group-hover:bg-[var(--app-accent)] group-hover:h-full transition-all"/></div><SessionAnalysis onOpenSession={id=>setSel(id)} s={selected} width={`${anaPct}%`} loading={bundle.callflow.isFetching || bundle.events.isFetching} onPick={k=>setMsg(Math.max(0,k))} onHide={()=>setAnaHidden(true)}/></>)}
        </div>
        {selected && !full && <nav inert={geoActive && geoFullscreen ? true : undefined} aria-label={t('Panneaux')} className="ml-2 w-10 shrink-0 self-stretch bg-card rounded-xl border border-border flex flex-col items-center py-2 gap-1">
          {[['Geolocating',geoHidden,v=>{if(v) closeGeo(); else setGeoHidden(false);},'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5'],['Parcours abonné',jouHidden,setJouHidden,'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c0-3.3 3.6-6 8-6s8 2.7 8 6'],['Décodage',insHidden,setInsHidden,'M8 6l-6 6 6 6M16 6l6 6-6 6'],['Analyse sessions',anaHidden,setAnaHidden,'M4 20V10M10 20V4M16 20v-7M22 20H2']].map(([l,h,set,d])=><button key={l} type="button" onClick={()=>{ if(geoFocus && l!=='Geolocating') {setGeoMode('standard'); set(false);} else set(!h); }} aria-pressed={!h && (!geoFocus || l==='Geolocating')} title={`${t(h?'Afficher':'Masquer')} ${t(l)}`} className={`w-8 rounded-lg flex flex-col items-center gap-2 py-2.5 transition ${!h?'bg-brand-soft text-brand':'text-muted-foreground hover:bg-muted hover:text-foreground'}`}><I d={d} c="w-4 h-4"/><span className="[writing-mode:vertical-rl] text-[11.5px] font-medium">{t(l)}</span></button>)}
        </nav>}
      </div>}</>}
      </div>
      <StatusBar metrics={metrics.data?.data} pending={metrics.isPending} error={metrics.error}
        version={UI_VERSION} demo={demo} t={t}/>
    </div>
  );
}
export default function AuthenticatedWorkspace() {
  const {demo}=usePolarisMode();
  const auth=useAuthMe(!demo,true);
  const queryClient=useQueryClient();
  const lastAccount=useRef();
  const data=auth.data?.data;
  const account=data?.multi_user===true?data.user:null;
  const identity=account?.user_id??null;
  const changed=lastAccount.current!==undefined&&lastAccount.current!==identity;
  useEffect(()=>{
    if(data?.multi_user!==true)return;
    if(changed&&identity)location.reload();
    else if(changed) {
      const protectedQueries={predicate:query=>query.queryKey[2]!=='/auth/me'};
      void queryClient.cancelQueries(protectedQueries);
      queryClient.removeQueries(protectedQueries);
    } else if(identity)lastAccount.current=identity;
  },[data?.multi_user,identity,changed,queryClient]);
  const refetchAuth=auth.refetch;
  useEffect(()=>{
    if(data?.multi_user!==true)return;
    const verify=()=>void refetchAuth();
    const restore=event=>{if(event.persisted)location.reload();};
    window.addEventListener('polaris-session-expired',verify);
    window.addEventListener('pageshow',restore);
    return ()=>{
      window.removeEventListener('polaris-session-expired',verify);
      window.removeEventListener('pageshow',restore);
    };
  },[data?.multi_user,refetchAuth]);
  useEffect(()=>{
    if(!identity)return;
    let last=0;
    const activity=event=>{
      if(!event.isTrusted||Date.now()-last<15000)return;
      last=Date.now();
      void request('/auth/activity',{method:'POST'}).catch(()=>{});
    };
    window.addEventListener('pointerdown',activity,{passive:true});
    window.addEventListener('keydown',activity);
    return ()=>{
      window.removeEventListener('pointerdown',activity);
      window.removeEventListener('keydown',activity);
    };
  },[identity]);
  if(!demo&&auth.isPending)return <main className="grid min-h-dvh place-items-center bg-surface-2" role="status">POLARIS</main>;
  if(changed&&identity)return null;
  const authErrorStatus=auth.error instanceof PolarisApiError?auth.error.status:auth.isError?0:undefined;
  const preserveAccount=preserveAccountOnAuthError(Boolean(account),authErrorStatus);
  if(!demo&&!preserveAccount&&(data?.multi_user===true&&!account||auth.isError&&(!data||data.multi_user===true))){
    return <LoginScreen expired={data?.session_expired===true||authErrorStatus===401||Boolean(lastAccount.current)} unavailable={(auth.isError&&authErrorStatus!==401)||data?.service_unavailable===true}/>;
  }
  return <App key={identity??'legacy'} account={account}/>;
}

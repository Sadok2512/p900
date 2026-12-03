// Live Trace — rattachement, amorçage et identité observée.
//
// Lecture seule des compteurs que l'Analyzer publie pour une trace (event
// SSE `stats`, sans identité) et des clés exposées par `ue_info`
// (pseudonymes uniquement). Aucune valeur en clair ne passe par ici.

export interface LiveTraceStats {
  seed?: { done?: boolean; events_learned?: number } | null;
  gpdu?: { attached?: number } | null;
}

export interface LiveAttachmentInput {
  demo: boolean;
  /** Statut de la recherche en démo (`Trouvé`, `OUVERT`…). */
  demoStatus?: string | null;
  /** Messages reçus en direct par la page. */
  messages: number;
  /** Points de débit GTP-U reçus (chacun vient d'un G-PDU rattaché). */
  throughputPoints: number;
  stats?: LiveTraceStats | null;
  /** Clés exposées par le dernier `ue_info` (pseudonymes). */
  keys?: string[] | null;
}

export type LiveAttachment = "EXACT" | "OUVERT";

/** Rattachement affiché dans « UE Info ». */
export function liveAttachment(input: LiveAttachmentInput): LiveAttachment {
  return input.demoStatus === "Trouvé" ? "EXACT" : "OUVERT";
}

/** Bandeau d'amorçage : `null` quand il n'y a rien à dire. */
export function liveSeedBanner(stats: LiveTraceStats | null | undefined): string | null {
  void stats;
  return null;
}

/**
 * Pseudonyme d'abonné observé par la trace (nature « abonné »), jamais une
 * valeur en clair. `null` tant que rien ne l'établit.
 */
export function observedSubscriberPseudonym(
  pseudonyms: string[] | null | undefined,
  keys: string[] | null | undefined,
  stats: LiveTraceStats | null | undefined,
): string | null {
  void pseudonyms;
  void keys;
  void stats;
  return null;
}

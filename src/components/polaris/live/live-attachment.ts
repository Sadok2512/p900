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

/**
 * Rattachement affiché dans « UE Info ».
 *
 * 2.8.20 (cœur #13 7381613289) — en mode réel, EXACT dès que la trace a
 * rattaché au moins un event : un message reçu, un point de débit (chacun
 * vient d'un G-PDU rattaché), un event appris à l'amorçage, un G-PDU
 * compté par l'Analyzer, ou une clé exposée par `ue_info`. Avant,
 * l'indicateur ne lisait que le statut de démo et restait figé à OUVERT.
 */
export function liveAttachment(input: LiveAttachmentInput): LiveAttachment {
  if (input.demo) return input.demoStatus === "Trouvé" ? "EXACT" : "OUVERT";
  const learned = Number(input.stats?.seed?.events_learned ?? 0);
  const gpdu = Number(input.stats?.gpdu?.attached ?? 0);
  const attached =
    input.messages > 0 ||
    input.throughputPoints > 0 ||
    learned > 0 ||
    gpdu > 0 ||
    (input.keys?.length ?? 0) > 0;
  return attached ? "EXACT" : "OUVERT";
}

/** Bandeau d'amorçage : `null` quand il n'y a rien à dire. */
export function liveSeedBanner(stats: LiveTraceStats | null | undefined): string | null {
  const learned = Number(stats?.seed?.events_learned ?? 0);
  if (!stats?.seed?.done || learned <= 0) return null;
  return `UE déjà attaché avant la trace : ${learned} events appris, signalisation antérieure non rejouée`;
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
  // Seuls des pseudonymes d'abonné (`psn-…`) sont retenus : une valeur qui
  // n'en a pas la forme n'est jamais affichée.
  const known = (pseudonyms ?? []).filter((value) => typeof value === "string" && value.startsWith("psn-"));
  const seen = known.find((value) => (keys ?? []).includes(value));
  if (seen) return seen;
  const learned = Number(stats?.seed?.events_learned ?? 0);
  return learned > 0 && known.length > 0 ? (known[0] ?? null) : null;
}

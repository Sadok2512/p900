/*
 * 2.16.0 — Remote probes (R1): pure rules for the reception state served by
 * GET /probes (block `ingest`, Analyzer 2.67.59+) and for the enrollment answer
 * of POST /probes/{id}/enroll (Analyzer 2.67.57+). Nothing is inferred: a
 * missing block stays "not served", never "offline".
 */

export type IngestTone = "success" | "warning" | "danger" | "muted";

export type IngestView = {
  served: boolean;
  state: "ONLINE" | "ONLINE_IDLE" | "OFFLINE" | "NEVER_RECEIVED" | "UNKNOWN" | "NOT_SERVED" | "LOCAL";
  label: string;
  tone: IngestTone;
  segments: number | null;
  lastSegmentMs: number | null;
  lastSegmentRef: string | null;
  refusal: { status: number | null; code: string; atMs: number | null } | null;
  importState: string | null;
  importLabel: string | null;
};

type Rec = Record<string, unknown>;
const isRec = (value: unknown): value is Rec =>
  !!value && typeof value === "object" && !Array.isArray(value);
const num = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const str = (value: unknown): string | null =>
  typeof value === "string" && value.length ? value : null;

const STATE: Record<string, [string, IngestTone]> = {
  ONLINE: ["En ligne", "success"],
  // 2.16.3 — Analyzer 2.67.69-b: heartbeat present, no recent segment.
  ONLINE_IDLE: ["En ligne · au repos", "success"],
  OFFLINE: ["Hors ligne", "danger"],
  NEVER_RECEIVED: ["Jamais reçue", "warning"],
};

const IMPORT: Record<string, string> = {
  RUNNING: "import en cours",
  FAILED: "import en échec",
  STOPPED: "import arrêté",
  REFUSED: "import refusé",
  NOT_STARTED: "import non démarré",
};

/** 2.16.2 — a local probe (distributed === false) captures on the Analyzer host: it has no remote ingest. */
export const isLocalProbe = (probe: unknown): boolean => isRec(probe) && probe["distributed"] === false;

export function ingestView(probe: unknown): IngestView {
  if (isLocalProbe(probe)) {
    return {
      served: false,
      state: "LOCAL",
      label: "Locale (sans réception distante)",
      tone: "muted",
      segments: null,
      lastSegmentMs: null,
      lastSegmentRef: null,
      refusal: null,
      importState: null,
      importLabel: null,
    };
  }
  const block = isRec(probe) ? probe["ingest"] : undefined;
  if (!isRec(block)) {
    return {
      served: false,
      state: "NOT_SERVED",
      label: "—",
      tone: "muted",
      segments: null,
      lastSegmentMs: null,
      lastSegmentRef: null,
      refusal: null,
      importState: null,
      importLabel: null,
    };
  }
  const raw = str(block["state"]) ?? "";
  const known = STATE[raw];
  const last = isRec(block["last_segment"]) ? block["last_segment"] : null;
  const run = last ? str(last["run"]) : null;
  const seq = last ? num(last["seq"]) : null;
  const refusalRaw = isRec(block["last_refusal"]) ? block["last_refusal"] : null;
  const imp = isRec(block["import"]) ? str(block["import"]["state"]) : null;
  return {
    served: true,
    state: known ? (raw as IngestView["state"]) : "UNKNOWN",
    label: known ? known[0] : raw || "Inconnu",
    tone: known ? known[1] : "muted",
    segments: num(block["segments_received"]),
    lastSegmentMs: last ? num(last["received_at_ms"]) : null,
    lastSegmentRef: run != null || seq != null ? `${run ?? "?"} · seq ${seq ?? "?"}` : null,
    refusal: refusalRaw
      ? {
          status: num(refusalRaw["status"]),
          code: str(refusalRaw["code"]) ?? "refus",
          atMs: num(refusalRaw["at_ms"]),
        }
      : null,
    importState: imp,
    importLabel: imp ? (IMPORT[imp] ?? imp.toLowerCase()) : null,
  };
}

/** Relative age, French, from two epoch-ms values; null when unknown. */
export function ageLabel(atMs: number | null, nowMs: number): string | null {
  if (atMs == null) return null;
  const s = Math.max(0, Math.round((nowMs - atMs) / 1000));
  if (s < 60) return `il y a ${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 48) return `il y a ${h} h`;
  return `il y a ${Math.round(h / 24)} j`;
}

export type Enrollment = {
  probeId: string;
  bundleUrl: string;
  expiresInSeconds: number;
  installCommand: string;
  certificateSha256: string | null;
};

/** Reads the 201 answer of POST /probes/{id}/enroll; null when the shape is not the served one. */
export function enrollmentFrom(data: unknown): Enrollment | null {
  if (!isRec(data)) return null;
  const bundleUrl = str(data["bundle_url"]);
  const installCommand = str(data["install_command"]);
  const expires = num(data["expires_in_seconds"]);
  const probeId = str(data["probe_id"]);
  if (!bundleUrl || !installCommand || expires == null || !probeId) return null;
  // The link must stay same-origin under the relay: anything else is refused.
  if (!bundleUrl.startsWith("/api/v1/probes/")) return null;
  return {
    probeId,
    bundleUrl,
    expiresInSeconds: expires,
    installCommand,
    certificateSha256: str(data["certificate_sha256"]),
  };
}

/** Remaining seconds of a single-use link issued at `issuedAtMs`. */
export function remainingSeconds(
  enrollment: Enrollment,
  issuedAtMs: number,
  nowMs: number,
): number {
  return Math.max(0, Math.ceil(enrollment.expiresInSeconds - (nowMs - issuedAtMs) / 1000));
}

export function countdownLabel(seconds: number): string {
  const m = Math.floor(seconds / 60),
    s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

const ALREADY_ENROLLED =
  "Cette sonde a déjà un certificat (409). Retirez-la puis réenregistrez-la pour la réenrôler.";
const NOT_CONFIGURED = "L'enrôlement n'est pas configuré sur le central (503).";
const ENROLL_ERRORS: Record<string, string> = {
  PROBE_ALREADY_ENROLLED: ALREADY_ENROLLED,
  PROBE_ENROLL_NOT_CONFIGURED: NOT_CONFIGURED,
  PROBE_NOT_FOUND: "Sonde inconnue du registre (404).",
  PROBE_ID_INVALID: "Identifiant de sonde invalide pour un certificat (422).",
};

export function enrollErrorMessage(error: unknown): string {
  const code = isRec(error) ? str(error["code"]) : null;
  const status = isRec(error) ? num(error["status"]) : null;
  const known = code ? ENROLL_ERRORS[code] : undefined;
  if (known) return known;
  if (status === 409) return ALREADY_ENROLLED;
  if (status === 503) return NOT_CONFIGURED;
  if (status === 404) return "Enrôlement indisponible (404) : Analyzer 2.67.57 requis.";
  const message = isRec(error) ? str(error["message"]) : null;
  return message ?? "Échec de l'enrôlement.";
}

/** Path of the end-to-end sessions of one probe (Analyzer 2.67.60+). */
export function e2eSessionsPath(probeId: string): string {
  return `/e2e-sessions?probe_id=${encodeURIComponent(probeId)}`;
}

/** matching / total read from the meta of GET /e2e-sessions?probe_id=. */
export function e2eCount(
  meta: unknown,
): { matching: number; total: number | null; stale: boolean; computedAt: string | null } | null {
  if (!isRec(meta)) return null;
  const matching = num(meta["matching"]);
  if (matching == null) return null;
  // 2.16.1 — Analyzer 2.67.66 : pendant un calcul lourd, le rapport d'une génération
  // précédente est servi avec meta.stale=true et meta.computed_at ; on l'affiche comme tel.
  return {
    matching,
    total: num(meta["total"]),
    stale: meta["stale"] === true,
    computedAt: str(meta["computed_at"]),
  };
}

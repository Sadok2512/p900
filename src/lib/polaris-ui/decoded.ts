// Onglet « Décodé » : lecture de `GET /packets/:capture_id/:packet_number/decoded`
// (Analyzer 2.28.0-p0), dissection sur liste blanche, identités pseudonymisées.
// 2.8.21 (cœur OIRAN-POLARIS #13 7381796968 §2) — remplace l'onglet Hex
// désactivé (2.8.19). La route `dissect` reste coupée et n'est jamais appelée.

export const DECODED_MASKED = "Payload masqué : vecteur d'authentification";
export const DECODED_GUARD = 'Payload masqué : garde anti-clé';
export const DECODED_SBI_UNRESOLVED = 'Décodage SBI indisponible (en-têtes non résolus)';

export type DecodedField = { protocol: string; field: string; value: string };
export type DecodedState =
  | { kind: 'fields'; protocols: string[]; fields: DecodedField[] }
  | { kind: 'masked' | 'guard' | 'unavailable'; message: string };

const key = (value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text ? text : null;
};

/** Chemin de la route `decoded` d'un paquet, ou `null` s'il manque une clé. */
export function decodedPath(captureId: unknown, packetNumber: unknown): string | null {
  const capture = key(captureId);
  const packet = key(packetNumber);
  if (!capture || !packet) return null;
  return `/packets/${encodeURIComponent(capture)}/${encodeURIComponent(packet)}/decoded`;
}

/** État affiché par l'onglet, depuis la réponse ou l'erreur de la route.
 * Un message d'authentification est refusé PAR CONCEPTION (403
 * `DECODE_REFUSED_AUTH_VECTOR`) : c'est un état normal, pas une erreur. */
export function decodedViewState(
  data: unknown,
  error: { status?: number; code?: string } | null | undefined,
): DecodedState {
  if (error) {
    if (error.code === 'DECODE_REFUSED_AUTH_VECTOR') return { kind: 'masked', message: DECODED_MASKED };
    if (error.code === 'DECODE_GUARD_TRIPPED') return { kind: 'guard', message: DECODED_GUARD };
    // 2.8.22 (Analyzer 2.28.2) — en-têtes SBI non résolus : pas un vecteur d'authentification.
    if (error.code === 'DECODE_UNAVAILABLE_SBI_UNRESOLVED') return { kind: 'unavailable', message: DECODED_SBI_UNRESOLVED };
    const status = error.status ? `HTTP ${error.status}` : 'réseau';
    return { kind: 'unavailable', message: `Décodage indisponible · ${status}` };
  }
  const body = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  const protocols = Array.isArray(body['protocols']) ? body['protocols'].map(String) : [];
  const fields = Array.isArray(body['fields'])
    ? body['fields']
        .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
        .map((item) => ({ protocol: String(item['protocol'] ?? ''), field: String(item['field'] ?? ''), value: String(item['value'] ?? '') }))
    : [];
  return { kind: 'fields', protocols, fields };
}

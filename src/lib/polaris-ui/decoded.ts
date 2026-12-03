// Onglet « Décodé » : lecture de `GET /packets/:capture_id/:packet_number/decoded`
// (Analyzer 2.28.0-p0), dissection sur liste blanche, identités pseudonymisées.
import { DISSECTION_DISABLED } from './dissection';

export const DECODED_MASKED = "Payload masqué : vecteur d'authentification";
export const DECODED_GUARD = 'Payload masqué : garde anti-clé';

export type DecodedField = { protocol: string; field: string; value: string };
export type DecodedState =
  | { kind: 'fields'; protocols: string[]; fields: DecodedField[] }
  | { kind: 'masked' | 'guard' | 'unavailable'; message: string };

/** Chemin de la route `decoded` d'un paquet, ou `null` s'il manque une clé. */
export function decodedPath(captureId: unknown, packetNumber: unknown): string | null {
  void captureId;
  void packetNumber;
  return null;
}

/** État affiché par l'onglet, depuis la réponse ou l'erreur de la route. */
export function decodedViewState(
  data: unknown,
  error: { status?: number; code?: string } | null | undefined,
): DecodedState {
  void data;
  void error;
  return { kind: 'unavailable', message: DISSECTION_DISABLED };
}

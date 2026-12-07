import { redactScreenTree } from '@/lib/polaris-api/client';
import { identityValue, screenIdentityValue, type IdentityKind } from '@/lib/polaris-api/identities';

/** SSE timestamps come from the captured event. A missing timestamp stays unknown. */
export function liveTimestampUtc(timestamp: {seconds?: number; nanoseconds?: number} | null | undefined): string {
  const { seconds, nanoseconds = 0 } = timestamp ?? {};
  if (typeof seconds !== 'number' || !Number.isSafeInteger(seconds)
      || !Number.isInteger(nanoseconds) || nanoseconds < 0 || nanoseconds >= 1_000_000_000) return '—';
  const date = new Date(seconds * 1000 + Math.floor(nanoseconds / 1_000_000));
  return Number.isNaN(date.getTime()) ? '—' : date.toISOString().replace('T', ' ').slice(0, -1);
}

type ServedIe = { name?: string; source?: string; fields?: unknown[]; pseudonymized?: boolean };
const approved = (node: ServedIe | undefined) => node?.pseudonymized === true;
function removeMaskedLabels(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(removeMaskedLabels);
  if (!value || typeof value !== 'object') return value;
  const node = value as Record<string, unknown>;
  return Object.fromEntries(Object.entries(node).filter(([key]) => key !== 'label' || node['value'] !== 'masqué')
    .map(([key, child]) => [key, removeMaskedLabels(child)]));
}
const ie = (value: unknown): ServedIe | undefined => value && typeof value === 'object' ? value as ServedIe : undefined;

/** The grouped node is a structural wrapper. Every identifier value inside
 * it needs its own explicit boolean flag, regardless of the wrapper's flag.
 * The separate raw event identifiers are never merged into this display.
 */
export function liveDecodedTree(tree: unknown): unknown {
  if (!Array.isArray(tree)) return null;
  const screenNodes = (nodes: unknown[]): unknown[] => nodes.flatMap(item => {
    const node = ie(item);
    if (!node) return [item];
    const identifiers = node.source === 'session_identifiers' || node.name === 'session_identifiers';
    if (!Array.isArray(node.fields)) return !identifiers || approved(node) ? [item] : [];
    const fields = screenNodes(identifiers ? node.fields.filter(field => approved(ie(field))) : node.fields);
    if (!identifiers) return [{ ...node, fields }];
    return fields.length ? [{ name: 'session_identifiers', source: 'session_identifiers', fields }] : [];
  });
  const served = screenNodes(tree);
  return served.length ? removeMaskedLabels(redactScreenTree(served)) : null;
}

const opaqueIdentity = /^(?:psn-[0-9a-f]{16,64}|ue-[0-9a-f]{4}|evt-[0-9a-f]{16,64})$/i;

/** UE Info may show the observed IMSI/SUPI. Other identity rows only show pseudonyms. */
export function liveObservedIdentity(identities: Record<string, unknown>, kind: IdentityKind): string {
  const clear=screenIdentityValue(identities,kind);
  if(clear)return clear;
  const value = identityValue(identities, kind);
  return value && (kind === 'subscriber' || opaqueIdentity.test(value)) ? value : 'non observé';
}

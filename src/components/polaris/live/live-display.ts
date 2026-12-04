import { redact } from '@/lib/polaris-api/client';

/** SSE timestamps come from the captured event. A missing timestamp stays unknown. */
export function liveTimestampUtc(timestamp: {seconds?: number; nanoseconds?: number} | null | undefined): string {
  const { seconds, nanoseconds = 0 } = timestamp ?? {};
  if (typeof seconds !== 'number' || !Number.isSafeInteger(seconds)
      || !Number.isInteger(nanoseconds) || nanoseconds < 0 || nanoseconds >= 1_000_000_000) return '—';
  const date = new Date(seconds * 1000 + Math.floor(nanoseconds / 1_000_000));
  return Number.isNaN(date.getTime()) ? '—' : date.toISOString().replace('T', ' ').slice(0, -1);
}

type ServedIe = { source?: string; fields?: unknown[]; pseudonymized?: boolean };
const approved = (node: ServedIe | undefined) => !node || !('pseudonymized' in node) || node.pseudonymized === true;
function removeMaskedLabels(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(removeMaskedLabels);
  if (!value || typeof value !== 'object') return value;
  const node = value as Record<string, unknown>;
  return Object.fromEntries(Object.entries(node).filter(([key]) => key !== 'label' || node['value'] !== 'masqué')
    .map(([key, child]) => [key, removeMaskedLabels(child)]));
}
const ie = (value: unknown): ServedIe | undefined => value && typeof value === 'object' ? value as ServedIe : undefined;

/** Analyzer supplies this tree after pseudonym filtering and masking.
 * Never merge the separate raw event identifiers into the display.
 */
export function liveDecodedTree(tree: unknown): unknown {
  if (!Array.isArray(tree)) return null;
  const served = tree.filter(item => {
    const node = ie(item);
    return node?.source !== 'session_identifiers' || approved(node);
  }).map(item => {
    const node = ie(item);
    if (node?.source !== 'session_identifiers' || !Array.isArray(node.fields)) return item;
    return { ...node, fields: node.fields.filter(field => approved(ie(field))) };
  });
  return served.length ? removeMaskedLabels(redact(served)) : null;
}

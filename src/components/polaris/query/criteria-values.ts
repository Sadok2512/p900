export type CriteriaValue = { value: string; label?: string; observed?: boolean };

export function criteriaValues(items: unknown): CriteriaValue[] {
  if (!Array.isArray(items)) return [];
  const values = new Map<string, CriteriaValue>();
  for (const item of items) {
    if (!item || typeof item !== 'object' || typeof item.value !== 'string' || !item.value) continue;
    if (values.has(item.value)) continue;
    values.set(item.value, {
      value: item.value,
      ...(typeof item.label === 'string' && item.label ? { label:item.label } : {}),
      ...(typeof item.observed === 'boolean' ? { observed:item.observed } :
        typeof item.count === 'number' && item.count > 0 ? { observed:true } : {}),
    });
  }
  return [...values.values()];
}

export function acceptsManualCriterion(path: string, type: string, input: string): boolean {
  const value = input.trim();
  if (!['integer','number','float','string','text'].includes(type.toLowerCase())) return false;
  // The backend remains authoritative for field exposure. Do not offer a
  // free-text path around the dedicated identity search or catalogue guards.
  if (/(?:imsi|supi|msisdn|gpsi|imei|guti|tmsi|subscriber|auth.*vector|address|ue[_ -]?ip|(?:^|[\W_])(?:rand|autn|key|ipv[46])(?:$|[\W_]))/i.test(path)) return false;
  if (!value || value.length > 64 || /[|\x00-\x1f]|\d{14,}|(?:psn|imsi|supi|imei|msisdn)[-=:]|(?:\d{1,3}\.){3}\d{1,3}|(?:[0-9a-f]{0,4}:){2}|(?:0x)?[0-9a-f]{16,}/i.test(value)) return false;
  if (type.toLowerCase() === 'integer') return /^[-+]?\d+$/.test(value);
  if (['number','float'].includes(type.toLowerCase())) return /^[-+]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value);
  return true;
}

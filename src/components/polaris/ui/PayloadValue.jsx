import React from 'react';

const unavailable = new Set(['', '—', 'non observé', 'non disponible', 'n/a', 'masqué']);

export function PayloadValue({ value, children, title, className = '' }) {
  const text = value == null ? '—' : String(value);
  return <span className={`polaris-payload-value ${className}`} data-unavailable={unavailable.has(text.toLowerCase())} title={title}>
    {children ?? (text || '—')}
  </span>;
}

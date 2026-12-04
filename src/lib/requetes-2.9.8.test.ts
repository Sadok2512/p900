// 2.9.8 (cœur OIRAN-POLARIS #13 7406138035, 7406169955 ; Analyzer 2.38.1) —
// « Interfaces impliquées » dans la vue xDR, juste après RAT.
import { describe, expect, it } from 'vitest';
import { XDR_COLUMNS, XDR_ORDER, interfaceEventsOf } from './polaris-ui/column-catalog';

describe('2.9.8 — Interfaces impliquées', () => {
  it('sits right after RAT in the xDR view, served', () => {
    expect(XDR_ORDER[XDR_ORDER.indexOf('rat') + 1]).toBe('ifaces');
    expect(XDR_COLUMNS.find(column => column.key === 'ifaces')).toEqual({ key: 'ifaces', label: 'Interfaces impliquées', status: 'served' });
    expect(XDR_COLUMNS).toHaveLength(21);
  });
  it('reads interface_events, falls back to the interface names without inventing counts', () => {
    expect(interfaceEventsOf({ interface_events: [{ name: 'N2', events: 3 }, { name: 'N3', events: 2 }] })).toEqual([{ name: 'N2', events: 3 }, { name: 'N3', events: 2 }]);
    expect(interfaceEventsOf({ interfaces: ['N2', 'N4', 'N2'] })).toEqual([{ name: 'N2', events: null }, { name: 'N4', events: null }]);
    expect(interfaceEventsOf({})).toEqual([]);
  });
});

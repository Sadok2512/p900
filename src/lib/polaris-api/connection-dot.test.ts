import { describe, expect, it } from 'vitest';
import { connectionDot } from './connection-dot';

describe('2.9.3 — pastille d’état de connexion (cœur OIRAN-POLARIS #13 7395522501 §2)', () => {
  it('is green when connected, orange while connecting, red on error, absent in Demo', () => {
    expect(connectionDot({ demo: false, isPending: false, isError: false })).toEqual({ tone: 'success', className: 'bg-success' });
    expect(connectionDot({ demo: false, isPending: true, isError: false })).toEqual({ tone: 'warning', className: 'bg-warning' });
    expect(connectionDot({ demo: false, isPending: false, isError: true })).toEqual({ tone: 'danger', className: 'bg-danger' });
    expect(connectionDot({ demo: true, isPending: false, isError: false })).toBeNull();
  });
});

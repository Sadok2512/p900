import { describe, expect, it } from 'vitest';
import { PolarisApiError } from '@/lib/polaris-api/client';
import { chartRequestError } from './PolarisChart';

describe('chartRequestError', () => {
  it.each(['HEAVY_WORK_IN_PROGRESS', 'SESSION_FILTER_CACHE_WARMING', 'COLD_START_PUBLICATION_IN_PROGRESS'])('présente %s comme une publication en cours, pas comme un échec', code => {
    const status = chartRequestError(new PolarisApiError(code, 'x', 503, 5), false);
    expect(status.error).toBeUndefined();
    expect(status.text).toContain('Publication en cours');
  });
  it('garde l’échec pour une autre erreur', () => {
    expect(chartRequestError(new PolarisApiError('KPI_FAILED', 'x', 500), false)).toMatchObject({ error: true, text: 'Échec de la requête KPI' });
  });
});

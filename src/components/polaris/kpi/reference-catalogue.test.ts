import {describe,it,expect} from 'vitest';
import {REFERENCE_KPIS,REFERENCE_ROWS,canQueryCatalogueKpi} from './reference-catalogue';
import {NETWORK_KPIS} from './network-kpis';
describe('disconnected reference catalogue',()=>{
  it('includes all 103 document rows and all eight families',()=>{expect(REFERENCE_ROWS).toHaveLength(103);expect(new Set(REFERENCE_ROWS.map(k=>k.catalogueId.split('-')[0]))).toEqual(new Set(['PLT','GLB','LTE','NR','VOX','APP','TRP','REL']));});
  it('expands each service category into the four requested measures',()=>{expect(REFERENCE_KPIS.filter(k=>k.catalogueId==='APP-001').map(k=>k.code)).toEqual(['APP_VIDEO_STREAMING_VOL_DL','APP_VIDEO_STREAMING_VOL_UL','APP_VIDEO_STREAMING_SESSIONS','APP_VIDEO_STREAMING_TPUT_AVG']);expect(REFERENCE_KPIS).toHaveLength(133);});
  it('keeps all disconnected values null and refuses all their series requests',()=>{for(const kpi of REFERENCE_KPIS){expect(kpi.value).toBeNull();expect(canQueryCatalogueKpi(kpi)).toBe(false);}expect(canQueryCatalogueKpi(NETWORK_KPIS[0])).toBe(true);expect(canQueryCatalogueKpi(undefined)).toBe(false);});
  it('declares the 20 red document entries not_decoded',()=>{expect(REFERENCE_KPIS.filter(k=>k.status==='not_decoded')).toHaveLength(20);expect(REFERENCE_KPIS.find(k=>k.code==='VOX_RTP_LOSS')?.status).toBe('not_decoded');expect(REFERENCE_KPIS.find(k=>k.code==='GLB_TOTAL_SESSIONS')?.status).toBe('not_connected');});
  it('preserves supplied drop-rate exclusions and release causes without calculating them',()=>{expect(REFERENCE_KPIS.find(k=>k.code==='GLB_DATA_DROP_RATE')?.definition).toContain('Mobilité, refus, administratif exclus');expect(REFERENCE_KPIS.find(k=>k.code==='REL_NR_REJECT_SUB')?.definition).toBe('5GSM #27/#29/#33, 5GMM #7/#11/#12/#62');});
});
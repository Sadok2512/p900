import { describe, it, expect } from 'vitest';
import { extractGeo, coords, localCellReference, radioContext } from './geo';
describe('geolocation extraction', () => {
  it('keeps a browser reference distinct from decoded cell and UE locations', () => {
    const browser={latitude:45,longitude:10,accuracy:20} as GeolocationCoordinates;
    expect(localCellReference('C1',browser)).toMatchObject({
      kind:'local-reference',cellId:'C1',lat:45,lon:10,accuracy_m:20,serving:false,trackId:null,sector:null,
    });
    expect(localCellReference('C1',{...browser,latitude:NaN})).toBeNull();
  });
  it('returns nothing when no coordinates exist', () => { expect(extractGeo({ technology: '5G', cell_id: '42', timing_advance: 3 }, [{ message_name: 'X' }]).points).toEqual([]); });
  it('never treats a serving cell site as the UE position', () => { const g = extractGeo({ serving_cell: { cell_id: 'C1', latitude: 48.8, longitude: 2.3 } }); expect(g.points).toHaveLength(1); expect(g.points[0]?.kind).toBe('cell'); });
  it('marks GNSS UE positions actual and others estimated', () => {
    const g = extractGeo({}, [{ ue_location: { latitude: 48, longitude: 2, source: 'GNSS' } }, { ue_location: { latitude: 48.1, longitude: 2.1, source: 'E-CID' } }]);
    expect(g.points.map(p => p.kind)).toEqual(['ue-actual', 'ue-estimated']); expect(g.trajectory).toHaveLength(2);
  });
  it('distinguishes observed cells from explicit serving and neighbor cells', () => {
    const { points } = extractGeo({
      cells: [{ lat: 48, lon: 2, cell_id: 'a' }, { lat: 48, lon: 2, cell_id: 'b' }],
      serving_cell: { lat: 48, lon: 2, cell_id: 'c' },
      neighbor_cell: { lat: 48, lon: 2, cell_id: 'd' },
    });
    expect(points.map(p => [p.cellId, p.serving, p.neighbor])).toEqual([
      ['a', false, false], ['b', false, false], ['c', true, false], ['d', false, true],
    ]);
  });
  it('preserves timestamp order without treating an unverified report as GNSS', () => {
    const { trajectory } = extractGeo({}, [
      { timestamp: '2026-01-01T10:01:00Z', ue_location: { lat: 48, lon: 2, source: 'reported', accuracy_m: -2 } },
      { timestamp: '2026-01-01T10:00:00Z', ue_location: { lat: 48, lon: 3, source: 'GNSS' } },
    ]);
    expect(trajectory.map(p => [p.kind, p.accuracy_m, p.trackId])).toEqual([
      ['ue-actual', null, null], ['ue-estimated', null, null],
    ]);
  });
  it('requires supplied aperture and radius before displaying sector coverage', () => {
    const { points } = extractGeo({
      cells: [
        { lat: 48, lon: 2, cell_id: 'a', azimuth: 90, beamwidth_deg: 60 },
        { lat: 48, lon: 2, cell_id: 'b', azimuth: 90, beamwidth_deg: 60, coverage_radius_m: 300 },
      ],
    });
    expect(points.map(p => p.sector)).toEqual([null, { azimuth: 90, aperture: 60, radius: 300 }]);
  });
  it('ignores coordinate pairs with no radio or UE subject', () => {
    const { points } = extractGeo({}, [{ value: { latitude: 48, longitude: 2 } }]);
    expect(points).toEqual([]);
  });
  it('rejects invalid or null-island coordinates', () => { expect(coords({ lat: 0, lon: 0 })).toBeNull(); expect(coords({ lat: 91, lon: 2 })).toBeNull(); });
  it('uses an event index carried by the data to build the trajectory', () => {
    const g = extractGeo({ ue_track: [{ latitude: 48.89, longitude: 2.24, source: 'GNSS', event_index: 0 }, { latitude: 48.9, longitude: 2.23, source: 'GNSS', event_index: 8 }] });
    expect(g.points.map(p => p.eventIndex)).toEqual([0, 8]); expect(g.trajectory).toHaveLength(2);
  });
  it('reads radio identifiers from IE trees without inventing them', () => { const r = radioContext({ ies: [{ name: 'PCI', value: 301 }, { name: 'TAC', value: '0x01' }] }); expect(r.pci).toBe('301'); expect(r.tac).toBe('0x01'); expect(r.cellId).toBeNull(); });
});

import { describe, expect, it } from 'vitest';
import { interfaceProtocolLabel, interfaceSearchText } from './interfaceProtocol';
import { visibleMessages, emptyFilter } from '@/components/polaris/analyzer/analysis';

// 2.8.19 (cœur OIRAN-POLARIS #13 7359994937) — demande de Sadok, onglet
// Messages : toujours lire l'interface ET le protocole. Table attendue,
// écrite ici indépendamment du module : une entrée retirée du module fait
// rougir sa ligne.
const EXPECTED: Array<[string, string]> = [
  ['N1', 'N1: NAS-5GS'], ['N2', 'N2: NGAP'], ['N3', 'N3: GTP-U'], ['N4', 'N4: PFCP'], ['N6', 'N6: IP'], ['SBI', 'SBI: HTTP/2'],
  ['S1-MME', 'S1-MME: S1AP'], ['S1-U', 'S1-U: GTP-U'], ['S6a', 'S6a: Diameter'], ['S11', 'S11: GTPv2-C'],
  ['S5-C', 'S5-C: GTPv2-C'], ['S5-U', 'S5-U: GTP-U'], ['Sxa', 'Sxa: PFCP'], ['Sxb', 'Sxb: PFCP'], ['Sxab', 'Sxab: PFCP'],
  ['Sxa/Sxb', 'Sxa/Sxb: PFCP'], ['SGi', 'SGi: IP'], ['Gx', 'Gx: Diameter'], ['IMS', 'IMS: SIP'],
];

describe('libellé Interface: Protocole', () => {
  it.each(EXPECTED)('%s rend %s', (name, label) => {
    expect(interfaceProtocolLabel(name)).toBe(label);
  });

  it('an unknown interface keeps its name alone, no invented protocol', () => {
    expect(interfaceProtocolLabel('N9')).toBe('N9: GTP-U');
    expect(interfaceProtocolLabel('X2')).toBe('X2: X2AP');
    expect(interfaceProtocolLabel('Xn')).toBe('Xn: XnAP');
    expect(interfaceProtocolLabel('', 'GTP-U')).toBe('GTP-U');
    expect(interfaceProtocolLabel('lab0', 'PFCP')).toBe('lab0: PFCP');
    expect(interfaceProtocolLabel('eth3')).toBe('eth3');
    expect(interfaceProtocolLabel('')).toBe('');
    expect(interfaceProtocolLabel('N2·NGAP')).toBe('N2: NGAP');
  });

  it('keeps NAS on the observed control-plane interface and leaves a protocol-only record unpaired', () => {
    expect(interfaceProtocolLabel('N2','NAS-5GS')).toBe('N2: NGAP · NAS-5GS');
    expect(interfaceProtocolLabel('','HTTP/2')).toBe('HTTP/2');
  });

  it('the search text of a plane answers to its name, its protocol and the pair', () => {
    for (const query of ['n2', 'ngap', 'n2·ngap']) {
      expect(interfaceSearchText('N2').toLowerCase()).toContain(query);
    }
  });

  it('the Messages filter « NGAP » finds the N2 messages', () => {
    const flow = { msgs: [['N2', 'InitialUEMessage', 'UL', null, null, null], ['SBI', 'Nudm_UECM_Registration', 'UL', null, null, null], ['N2', 'DownlinkNASTransport', 'DL', null, null, null]], procs: [] } as never;
    expect(visibleMessages(flow, [], { ...emptyFilter(), text: 'NGAP' })).toEqual([0, 2]);
    expect(visibleMessages(flow, [], { ...emptyFilter(), text: 'N2·NGAP' })).toEqual([0, 2]);
    expect(visibleMessages(flow, [], { ...emptyFilter(), text: 'HTTP/2' })).toEqual([1]);
  });
});

it('normalizes the served SBI decoder name', () => {
  expect(interfaceProtocolLabel('SBI','SBI-HTTP2')).toBe('SBI: HTTP/2');
  expect(interfaceProtocolLabel('SBI: SBI-HTTP2')).toBe('SBI: HTTP/2');
});

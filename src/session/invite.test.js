// =============================================================================
// invite.test: o convite curto da sessão, ida e volta
// =============================================================================
// O QUE FAZ
//   Confere que as partes que mudam sobrevivem ao código, que ele cabe num QR pequeno e que um código estranho,
//   cortado ou adulterado dá o erro da tela em vez de um SDP torto.
//
// FUNÇÕES
//   sdpWith(candidates): uma oferta como a do Chromium, com os endereços pedidos.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { InviteError, candidateKinds, packInvite, unpackInvite } from './invite';

const PRINT = Array.from({ length: 32 }, (_, i) => (i * 7).toString(16).padStart(2, '0').toUpperCase()).join(':');
const NAME = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.local';

const sdpWith = (candidates) => [
  'v=0', 'o=- 46117317 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=extmap-allow-mixed', 'a=msid-semantic: WMS',
  'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', ...candidates,
  'a=ice-ufrag:Ab+/', 'a=ice-pwd:abcdefghijklmnopqrstuv+/', 'a=ice-options:trickle', `a=fingerprint:sha-256 ${PRINT}`,
  'a=setup:actpass', 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', '',
].join('\r\n');

const HOST = `a=candidate:2246539682 1 udp 2113937151 ${NAME} 51249 typ host generation 0 network-cost 999`;

describe('invite', () => {
  it('leva as partes que mudam, ida e volta', () => {
    const code = packInvite({ type: 'offer', sdp: sdpWith([HOST]), id: 4000000001 });
    const back = unpackInvite(code);
    expect(back.type).toBe('offer');
    expect(back.id).toBe(4000000001);
    for (const line of ['a=ice-ufrag:Ab+/', 'a=ice-pwd:abcdefghijklmnopqrstuv+/', `a=fingerprint:sha-256 ${PRINT}`, 'a=mid:0', 'a=setup:actpass']) expect(back.sdp).toContain(`${line}\r\n`);
    expect(back.sdp).toContain(`${NAME} 51249 typ host`);
    expect(packInvite({ ...back })).toBe(code);
  });

  it('cabe num QR pequeno', () => {
    expect(packInvite({ type: 'offer', sdp: sdpWith([HOST, HOST.replace('51249', '51250')]), id: 1 }).length).toBeLessThan(180);
  });

  it('leva IPv4, IPv6 e deixa o TCP de fora, na ordem de prioridade', () => {
    const sdp = sdpWith([
      'a=candidate:1 1 udp 100 192.168.0.12 40000 typ host',
      'a=candidate:2 1 udp 200 fe80::1:2 40001 typ host',
      'a=candidate:3 1 tcp 300 192.168.0.12 9 typ host tcptype active',
    ]);
    expect(candidateKinds(sdp)).toEqual({ ip6: 1, ip4: 1 });
    const back = unpackInvite(packInvite({ type: 'answer', sdp, id: 9 })).sdp;
    expect(back.indexOf('fe80:0000:0000:0000:0000:0000:0001:0002 40001')).toBeGreaterThan(0);
    expect(back.indexOf('fe80')).toBeLessThan(back.indexOf('192.168.0.12 40000'));
    expect(back).not.toContain('tcp');
    expect(back).toContain('a=setup:active');
  });

  it('recusa o que não é um convite, o cortado e o adulterado', () => {
    const code = packInvite({ type: 'offer', sdp: sdpWith([HOST]), id: 1 });
    for (const bad of ['', null, 'https://example.com', 'FB%%%', code.slice(0, 60), `${code}AAAA`, `FBAg${code.slice(5)}`]) expect(() => unpackInvite(bad)).toThrow(InviteError);
  });

  it('não deixa uma credencial carregar outra linha do SDP', () => {
    const evil = packInvite({ type: 'offer', sdp: sdpWith([HOST]).replace('a=ice-ufrag:Ab+/', 'a=ice-ufrag:A b='), id: 1 });
    expect(() => unpackInvite(evil)).toThrow(InviteError);
  });

  it('aceita o código colado com quebras de linha', () => {
    const code = packInvite({ type: 'offer', sdp: sdpWith([HOST]), id: 1 });
    expect(unpackInvite(` ${code.slice(0, 40)}\n${code.slice(40)} `).id).toBe(1);
  });

  it('avisa quando o aparelho não tem endereço', () => {
    expect(() => packInvite({ type: 'offer', sdp: sdpWith([]), id: 1 })).toThrow(/Wi-Fi/);
  });
});

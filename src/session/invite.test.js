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
import { InviteError, changesPorts, codeIn, codeLink, describeAddresses, gatewayOf, packInvite, placeOf, renewCandidates, sameNetwork, unpackInvite } from './invite';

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

  it('com cinco endereços ainda cabe no mesmo tamanho de QR, só com sinais do modo alfanumérico', () => {
    const ip = (n, address) => `a=candidate:${n} 1 udp ${900 - n} ${address} 4000${n} typ host`;
    const code = packInvite({ type: 'answer', sdp: sdpWith([ip(1, '2001:db8::1'), ip(2, '2001:db8::2'), ip(3, 'fd00::3'), ip(4, '192.168.0.12'), ip(5, '10.1.2.3')]), id: 1 });
    expect(code).toMatch(/^[0-9A-Z+\-./:]+$/);
    expect(code.length).toBeLessThanOrEqual(224);
  });

  it('diz de que rede vem cada endereço, sem mostrar o endereço', () => {
    const on = (n, address, cost) => `a=candidate:${n} 1 udp ${900 - n} ${address} 4000${n} typ host generation 0 network-id 1 network-cost ${cost}`;
    const sdp = sdpWith([on(1, '2001:db8::1', 900), on(2, '192.0.0.4', 250), on(3, '192.168.0.12', 10), on(4, '10.8.0.2', 11), on(5, 'fe80::1', 0), HOST]);
    expect(describeAddresses(sdp)).toEqual([
      'hidden', 'ip6 public on mobile data', 'ip4 carrier on mobile data', 'ip4 private on wifi', 'ip4 private on wifi with VPN', 'ip6 link on cable',
    ]);
    expect(describeAddresses(unpackInvite(packInvite({ type: 'offer', sdp, id: 1 })).sdp)[3]).toBe('ip4 private');
  });

  it('acha a rede local do aparelho, sem confundir com a dos dados móveis', () => {
    const at = (...list) => sdpWith(list.map((a, i) => `a=candidate:${i} 1 udp ${900 - i} ${a} 4000${i} typ host`));
    expect(gatewayOf(at('192.0.0.4', '2001:db8::1', '10.42.7.33'))).toBe('10.42.7.1');
    expect(gatewayOf(sdpWith([HOST]))).toBe(null);
  });

  it('diz quando o código é de outra versão do app', () => {
    expect(() => unpackInvite('FBAQAAAAABATAEQWIrLw')).toThrow(/different versions/);
  });

  it('renova os endereços com outra identidade e prioridade menor, no mesmo lugar', () => {
    const [one] = renewCandidates(sdpWith([HOST]), 1);
    const [two] = renewCandidates(sdpWith([HOST]), 2);
    for (const line of [one, two]) expect(line).toContain(` ${NAME} 51249 typ host`);
    expect(one.split(' ')[0]).not.toBe(two.split(' ')[0]);
    expect(Number(one.split(' ')[3])).toBeGreaterThan(Number(two.split(' ')[3]));
  });

  it('compara a rede dos dois lados', () => {
    const at = (...list) => sdpWith(list.map((a, i) => `a=candidate:${i} 1 udp ${100 - i} ${a} 40000 typ host`));
    expect(sameNetwork(at('192.168.0.12'), at('10.0.0.5', '192.168.0.77'))).toEqual(['ip4']);
    expect(sameNetwork(at('2001:db8:1:2::1'), at('2001:db8:1:2:9::1'))).toEqual(['ip6']);
    expect(sameNetwork(at('192.168.0.12'), at('192.168.1.12'))).toEqual([]);
    expect(sameNetwork(at('192.0.0.4', '2001:db8:1:2::1'), at('192.0.0.4', '2001:db8:1:3::1'))).toEqual([]);
    expect(sameNetwork(at('fe80::1'), at('fe80::2'))).toEqual([]);
    expect(sameNetwork(at('192.168.0.12'), sdpWith([HOST]))).toBe(null);
  });

  it('leva IPv4, IPv6 e deixa o TCP de fora, na ordem de prioridade', () => {
    const sdp = sdpWith([
      'a=candidate:1 1 udp 100 192.168.0.12 40000 typ host',
      'a=candidate:2 1 udp 200 fe80::1:2 40001 typ host',
      'a=candidate:3 1 tcp 300 192.168.0.12 9 typ host tcptype active',
    ]);
    expect(describeAddresses(sdp)).toHaveLength(2);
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

  it('acha o código num link e no meio de uma mensagem', () => {
    const code = packInvite({ type: 'offer', sdp: sdpWith([HOST]), id: 7 });
    expect(codeIn(codeLink('https://x.test', code))).toBe(code);
    expect(codeIn(`Here it is: ${code}\nthanks`)).toBe(code);
    expect(codeIn('https://x.test/join#abc')).toBeNull();
    expect(codeIn(null)).toBeNull();
  });

  it('guarda lugar para o endereço da internet e o do intermediário, mesmo com muitos da própria rede', () => {
    const own = Array.from({ length: 7 }, (_, i) => `a=candidate:${i} 1 udp ${2113937151 - i} 10.0.0.${i + 1} 5000 typ host`);
    const out = 'a=candidate:9 1 udp 1677729535 203.0.113.9 6000 typ srflx raddr 0.0.0.0 rport 0';
    const relay = 'a=candidate:10 1 udp 41885439 198.51.100.9 7000 typ relay raddr 0.0.0.0 rport 0';
    const { sdp } = unpackInvite(packInvite({ type: 'offer', sdp: sdpWith([...own, out, relay]), id: 1 }));
    expect(sdp).toContain('203.0.113.9 6000 typ srflx');
    expect(sdp).toContain('198.51.100.9 7000 typ relay');
    expect(sdp.match(/a=candidate/g)).toHaveLength(6);
  });

  it('diz onde está o outro e de quem é a rede difícil', () => {
    const at = (ip, port, net = 1) => `a=candidate:1 1 udp 1677729535 ${ip} ${port} typ srflx raddr 0.0.0.0 rport 0 generation 0 network-id ${net}`;
    expect(placeOf(sdpWith([at('203.0.113.9', 1)]), sdpWith([at('198.51.100.9', 2)]))).toBe('apart');
    expect(placeOf(sdpWith([at('203.0.113.9', 1)]), sdpWith([at('203.0.113.9', 2)]))).toBe('same');
    expect(placeOf(sdpWith([HOST]), sdpWith([at('203.0.113.9', 2)]))).toBeNull();
    expect(placeOf(sdpWith([at('203.0.113.9', 2)]), sdpWith([HOST.replace('0a1b2c3d', 'c8edb553')]))).toBeNull();
    expect(changesPorts(sdpWith([at('203.0.113.9', 1), at('203.0.113.9', 2)]))).toBe(true);
    expect(changesPorts(sdpWith([at('203.0.113.9', 1)]))).toBe(false);
  });
});

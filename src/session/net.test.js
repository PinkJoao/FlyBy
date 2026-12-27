// =============================================================================
// net.test: por onde passa a ligação, e o que os endereços dizem da rede
// =============================================================================
// O QUE FAZ
//   As regras puras do session/net: mesma rede, internet ou intermediário; a rede que aceita ligação de longe; e o endereço do intermediário.
//
// FUNÇÕES
//   c(type, address): um candidato como o getStats o dá. line(ip, port, net): uma linha de endereço de fora.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { kindOf, relayUrls, verdictOf } from './net';

const c = (candidateType, address) => ({ candidateType, address });
const line = (ip, port, net = 1) => `candidate:1 1 udp 1677729535 ${ip} ${port} typ srflx raddr 0.0.0.0 rport 0 generation 0 network-id ${net}`;

describe('net', () => {
  it('diz por onde passa a ligação', () => {
    expect(kindOf(c('host'), c('host', '192.168.0.7'))).toBe('same');
    expect(kindOf(c('host'), c('prflx', '10.0.0.4'))).toBe('same');
    expect(kindOf(c('srflx'), c('srflx', '203.0.113.9'), ['198.51.100.2'])).toBe('internet');
    expect(kindOf(c('host'), c('srflx', '198.51.100.2'), ['198.51.100.2'])).toBe('same');
    expect(kindOf(c('host'), c('host', '2804:14c:1:2::9'), ['2804:14c:1:2::5'])).toBe('same');
    expect(kindOf(c('host'), c('host', '2804:14c:1:3::9'), ['2804:14c:1:2::5'])).toBe('internet');
    expect(kindOf(c('relay'), c('srflx', '203.0.113.9'))).toBe('relay');
    expect(kindOf(c('srflx'), c('relay', '203.0.113.9'))).toBe('relay');
  });

  it('lê a rede pelos endereços que ela deu', () => {
    expect(verdictOf([])).toEqual({ verdict: 'blocked', ip6: false });
    expect(verdictOf(['c8edb553-96c1-4263-aac4-40235dbc9bcf', '4a6a5785-b68c-4570-ba66-4565490ae2f6'].map((n) => `candidate:1 1 udp 2113937151 ${n}.local 5000 typ host`)).verdict).toBe('blocked');
    expect(verdictOf([line('198.51.100.2', 5000)])).toEqual({ verdict: 'open', ip6: false });
    expect(verdictOf([line('198.51.100.2', 5000), line('198.51.100.2', 5001)])).toEqual({ verdict: 'hard', ip6: false });
    expect(verdictOf([line('198.51.100.2', 5000), line('198.51.100.2', 5001), line('2804:14c:1:2::5', 5002)])).toEqual({ verdict: 'hard', ip6: true });
  });

  it('duas redes no mesmo aparelho não são uma rede difícil', () => {
    expect(verdictOf([line('198.51.100.2', 5000, 1), line('198.51.100.2', 5001, 2)]).verdict).toBe('open');
  });

  it('aceita o endereço do intermediário como as pessoas o colam', () => {
    expect(relayUrls('relay.example.com')).toEqual(['turn:relay.example.com']);
    expect(relayUrls('turn:relay.example.com:3478, turns:relay.example.com:443?transport=tcp')).toHaveLength(2);
    expect(relayUrls('[2001:db8::1]:3478')).toEqual(['turn:[2001:db8::1]:3478']);
    for (const bad of ['', '   ', 'https://relay.example.com', 'turn:a b/c', 'turn:relay.example.com:abc']) expect(relayUrls(bad)).toBeNull();
  });
});

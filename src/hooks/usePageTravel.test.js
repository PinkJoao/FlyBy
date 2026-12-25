// =============================================================================
// usePageTravel.test: entre quais endereços o retrato viaja (DDL-0433)
// =============================================================================
// O QUE FAZ
//   Confere o travelOf: a ida só quando sai do card, a volta de qualquer jeito, e nada nas outras trocas. A viagem em si é
//   conferida no navegador (testing/ui/u0-motion.spec.js).
//
// FUNÇÕES
//   at(pathname, state): um endereço do router.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { TRAVEL, travelOf } from './usePageTravel';

/** Um endereço do router. */
const at = (pathname, state = null) => ({ pathname, state });

describe('travelOf', () => {
  it('vai do card à ficha e ao jogo', () => {
    expect(travelOf(at('/'), at('/build/abc', TRAVEL))).toBe('abc');
    expect(travelOf(at('/'), at('/play/abc', TRAVEL))).toBe('abc');
  });

  it('volta da ficha e do jogo, sem precisar de marca', () => {
    expect(travelOf(at('/build/abc', TRAVEL), at('/'))).toBe('abc');
    expect(travelOf(at('/play/abc'), at('/'))).toBe('abc');
  });

  it('não viaja sem card de onde sair, nem entre as outras páginas', () => {
    expect(travelOf(at('/'), at('/build/abc'))).toBeNull();
    expect(travelOf(at('/'), at('/build/abc/wizard', TRAVEL))).toBeNull();
    expect(travelOf(at('/build/abc/wizard'), at('/'))).toBeNull();
    expect(travelOf(at('/build/abc'), at('/play/abc'))).toBeNull();
    expect(travelOf(at('/'), at('/about'))).toBeNull();
    expect(travelOf(at('/about'), at('/'))).toBeNull();
    expect(travelOf(at('/adventure/abc'), at('/'))).toBeNull();
    expect(travelOf(at('/'), at('/'))).toBeNull();
  });
});

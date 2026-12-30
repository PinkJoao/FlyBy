// =============================================================================
// keyboard.test: a parte da página à vista com o teclado aberto
// =============================================================================
// O QUE FAZ
//   Confere quando há teclado, o arredondamento e a pinça de ampliar.
//
// FUNÇÕES
//   (nenhuma: só casos)
//
// DECISÕES E ARMADILHAS
//   - Os números do primeiro caso são os do Android 13.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { seenArea } from './keyboard';

describe('seenArea', () => {
  it('o teclado aberto deixa a parte de cima à vista', () => {
    expect(seenArea({ inner: 699, height: 383.33, top: 315.6, scale: 1 })).toEqual({ top: 316, height: 383 });
  });
  it('sem teclado, ou só com a barra do navegador que encolheu, nada muda', () => {
    expect(seenArea({ inner: 699, height: 699, top: 0, scale: 1 })).toBeNull();
    expect(seenArea({ inner: 755, height: 699, top: 0, scale: 1 })).toBeNull();
  });
  it('a pinça de ampliar não é um teclado', () => {
    expect(seenArea({ inner: 699, height: 350, top: 40, scale: 2 })).toBeNull();
  });
});

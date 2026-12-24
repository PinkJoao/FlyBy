// =============================================================================
// useListMotion.test: o que se moveu, entrou e saiu entre dois desenhos de uma lista
// =============================================================================
// O QUE FAZ
//   Confere o changesOf (DDL-0432): só o que mudou de lugar desliza, o que entrou e o que saiu saem pelas chaves, e uma lista
//   que carrega de uma vez não anima. O movimento na tela é do testing/ui/u0-motion.spec.js.
//
// FUNÇÕES
//   list(...rows): um mapa de linhas empilhadas, uma por chave.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { changesOf } from './useListMotion';

/** Um mapa de linhas empilhadas, de 50 em 50 px. */
const list = (...rows) => new Map(rows.map((key, i) => [key, { x: 0, y: i * 50 }]));

describe('changesOf', () => {
  it('quem ficou no lugar não se mexe', () => {
    expect(changesOf(list('a', 'b'), list('a', 'b'))).toEqual({ moved: [], entered: [], left: [] });
  });

  it('a linha que sai leva as de baixo para cima', () => {
    expect(changesOf(list('a', 'b', 'c'), list('a', 'c'))).toEqual({ moved: [{ key: 'c', dx: 0, dy: 50 }], entered: [], left: ['b'] });
  });

  it('a linha que entra no topo empurra as outras', () => {
    expect(changesOf(list('a'), list('n', 'a'))).toEqual({ moved: [{ key: 'a', dx: 0, dy: -50 }], entered: ['n'], left: [] });
  });

  it('na grade, o card muda de coluna também', () => {
    const prev = new Map([['a', { x: 200, y: 0 }]]);
    const now = new Map([['a', { x: 0, y: 120 }]]);
    expect(changesOf(prev, now).moved).toEqual([{ key: 'a', dx: 200, dy: -120 }]);
  });

  it('uma lista que carrega de uma vez não anima', () => {
    expect(changesOf(list(), list('a', 'b'))).toEqual({ moved: [], entered: [], left: [] });
  });
});

// =============================================================================
// packCards.test: os cartões em duas colunas
// =============================================================================
// O QUE FAZ
//   Nenhum cartão se perde nem passa da folha, a ordem se mantém em cada coluna, o cartão mais alto que a folha vai sozinho, e a primeira
//   folha respeita o que sobra embaixo da tabela.
//
// FUNÇÕES
//   cards(...heights): cartões com altura marcada. heightOf(card): essa altura. keys(pages): as páginas só com os números dos cartões.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { estimateCard, packCards } from './packCards';

const cards = (...heights) => heights.map((h, i) => ({ key: i, h }));
const heightOf = (c) => c.h;
const keys = (pages) => pages.map((p) => (p.wide ? p.wide.key : p.cols.map((c) => c.map((x) => x.key))));

describe('packCards', () => {
  it('põe cada cartão na coluna mais curta', () => {
    expect(keys(packCards(cards(60, 20, 50, 30), { height: 100, heightOf }))).toEqual([[[0, 3], [1, 2]]]);
  });
  it('abre outra folha quando não cabe em nenhuma coluna', () => {
    const pages = packCards(cards(70, 70, 70, 20), { height: 100, heightOf });
    expect(keys(pages)).toEqual([[[0], [1]], [[2], [3]]]);
    for (const p of pages) for (const col of p.cols) expect(col.reduce((n, c) => n + c.h, 0)).toBeLessThanOrEqual(100);
  });
  it('o cartão mais alto que a folha vai sozinho, na ordem', () => {
    expect(keys(packCards(cards(30, 150, 30), { height: 100, heightOf }))).toEqual([[[0], []], 1, [[2], []]]);
  });
  it('a primeira folha usa só o que sobra, e é pulada se nada couber', () => {
    expect(packCards(cards(40, 40, 40), { height: 100, first: 50, heightOf }).map((p) => p.fresh)).toEqual([false, true]);
    expect(packCards(cards(80), { height: 100, first: 50, heightOf })).toEqual([{ cols: [[{ key: 0, h: 80 }], []], fresh: true }]);
  });
  it('sem cartões, nenhuma folha; sem medida, uma estimativa', () => {
    expect(packCards([], { height: 100 })).toEqual([]);
    expect(estimateCard({ blocks: [{ type: 'p', runs: [{ text: 'x'.repeat(440) }] }] })).toBeGreaterThan(200);
  });
});

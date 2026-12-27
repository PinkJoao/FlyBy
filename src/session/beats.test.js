// =============================================================================
// beats.test: os avisos abertos no aparelho dos outros
// =============================================================================
// O QUE FAZ
//   Os prazos e a lista dos avisos abertos no aparelho dos outros (session/beats).
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { READ_MS, REACT_MS, readTime, seeWatch, STALE_MS, watchLife } from './beats';

describe('os avisos dos outros', () => {
  it('abre, muda de prazo e some', () => {
    const one = seeWatch([], { id: 'a', who: 'Aria', ms: 8000 });
    expect(one).toMatchObject([{ id: 'a', who: 'Aria', ms: 8000, end: null }]);
    const held = seeWatch(one, { id: 'a', who: 'Aria', ms: null });
    expect(held).toHaveLength(1);
    expect(held[0].ms).toBeNull();
    expect(held[0].n).toBeGreaterThan(one[0].n);
    expect(seeWatch(held, { id: 'a', end: 'passed' })).toEqual([]);
  });

  it('a reação fica à vista, e o fim do cartão que vem depois não a apaga', () => {
    const open = seeWatch([], { id: 'a', who: 'Aria', ms: 8000 });
    const reacted = seeWatch(open, { id: 'a', end: 'reacted' });
    expect(reacted).toMatchObject([{ who: 'Aria', end: 'reacted' }]);
    expect(seeWatch(reacted, { id: 'a', end: 'passed' })).toBe(reacted);
    expect(watchLife(reacted[0])).toBe(READ_MS);
  });

  it('escolhendo a reação, o prazo para; fechou sem usar, ele volta inteiro', () => {
    const open = seeWatch([], { id: 'a', who: 'Aria', ms: 8000 });
    const choosing = seeWatch(open, { id: 'a', ms: null, choosing: true });
    expect(choosing).toMatchObject([{ who: 'Aria', ms: null, choosing: true }]);
    expect(seeWatch(choosing, { id: 'a', ms: 8000 })).toMatchObject([{ ms: 8000, choosing: false }]);
    expect(seeWatch(choosing, { id: 'a', end: 'reacted', what: 'Shield' })).toMatchObject([{ end: 'reacted', what: 'Shield' }]);
  });

  it('o fim de um aviso que não se conhece não cria nada', () => {
    expect(seeWatch([], { id: 'x', end: 'reacted' })).toEqual([]);
  });

  it('o prazo sem notícia, e o tempo de um texto longo', () => {
    expect(watchLife({ ms: null })).toBe(STALE_MS);
    expect(watchLife({ ms: 8000 })).toBeGreaterThan(8000);
    expect(readTime(['8 damage'])).toBe(REACT_MS);
    expect(readTime(['x'.repeat(200)])).toBe(12_000);
    expect(readTime(['x'.repeat(2000)])).toBe(20_000);
  });
});

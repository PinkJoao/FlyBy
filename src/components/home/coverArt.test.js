// =============================================================================
// coverArt.test: a mesma campanha tem sempre a mesma paisagem, e o nome escolhe o lugar
// =============================================================================
// FUNÇÕES
//   (nenhuma: só os testes)
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { landscapeOf } from './coverArt';

describe('landscapeOf', () => {
  it('draws the same picture for the same name, and another for another', () => {
    expect(landscapeOf('Ember Road')).toEqual(landscapeOf('Ember Road'));
    expect(landscapeOf('Ember Road')).not.toEqual(landscapeOf('Ember Roads'));
  });

  it('reads the place in the name, in English and in Portuguese', () => {
    const kinds = { 'Saltmarsh nights': 'sea', 'The green wood': 'wood', 'Ashes of Narfell': 'dunes', 'The last king': 'towers', 'A floresta': 'wood', 'O rei morto': 'towers' };
    for (const [name, kind] of Object.entries(kinds)) expect(landscapeOf(name).kind).toBe(kind);
  });

  it('gives a whole picture for any name, even none', () => {
    for (const name of ['', 'x', 'Saga J.O.E', '冒険', 'The Lost Mine of the North']) {
      const art = landscapeOf(name);
      expect(art.layers).toHaveLength(3);
      for (const l of art.layers) expect(l.d).not.toMatch(/NaN|undefined/);
    }
  });
});

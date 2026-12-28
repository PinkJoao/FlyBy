// =============================================================================
// targetNames.test: vários nomes numa frase curta
// =============================================================================
// O QUE FAZ
//   Prova que os membros de um grupo viram um nome só, com os números.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { namesOf } from './targetNames';

describe('namesOf', () => {
  it('junta os do mesmo grupo e deixa os outros como estão', () => {
    expect(namesOf(['Hobgoblin Captain', 'Goblin Warrior 1', 'Goblin Warrior 3'])).toBe('Hobgoblin Captain, Goblin Warrior 1, 3');
    expect(namesOf(['Wolf 2'])).toBe('Wolf 2');
    expect(namesOf(['Brakka', 'Amara'])).toBe('Brakka, Amara');
    expect(namesOf([])).toBe('');
  });
});

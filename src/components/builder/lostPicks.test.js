// =============================================================================
// lostPicks.test: o que saiu quando a classe desceu de nível (DDL-0486)
// =============================================================================
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { lostPicks } from './lostPicks';

describe('o que saiu com o nível', () => {
  it('diz a subclasse e as escolhas pelo nome, uma vez cada', () => {
    const before = { subclassId: 'Evoker', choices: { skill: { picks: ['arcana', 'history'] }, inv: { picks: ['Agonizing Blast|XPHB', 'Agonizing Blast|XPHB', 'Devil\'s Sight|XPHB'] } } };
    const after = { subclassId: null, choices: { skill: { picks: ['arcana', 'history'] }, inv: { picks: ['Agonizing Blast|XPHB'] } } };
    expect(lostPicks(before, after)).toEqual(['Evoker', 'Agonizing Blast', "Devil's Sight"]);
  });

  it('nada mudou, nada a dizer', () => {
    const cls = { subclassId: 'Evoker', choices: { skill: { picks: ['arcana'] } } };
    expect(lostPicks(cls, cls)).toEqual([]);
  });
});

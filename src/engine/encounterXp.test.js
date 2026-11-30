// =============================================================================
// encounterXp.test: testes do orçamento de XP de uma cena
// =============================================================================
// O QUE FAZ
//   O XP por nível de desafio, a leitura da tabela do XDMG nos dados e o degrau da cena.
// -----------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import { budgetTable, creatureXp, difficulty, partyBudget } from './encounterXp';

const db = {
  'gendata-tables': {
    table: [{
      name: 'Determine Your XP Budget; XP Budget per Character',
      rows: [['4', '250', '375', '500'], ['5', '500', '750', '1,100']],
    }],
  },
};

describe('encounter XP', () => {
  it('gives the XP of a challenge rating in every form', () => {
    expect(creatureXp({ cr: '1/4' })).toBe(50);
    expect(creatureXp({ cr: '2' })).toBe(450);
    expect(creatureXp({ cr: { cr: '10', lair: '11' } })).toBe(5900);
    expect(creatureXp({ cr: { cr: '3', xp: 999 } })).toBe(999);
    expect(creatureXp({})).toBe(0);
  });

  it('reads the budget table from the data, with thousands separators', () => {
    expect(budgetTable(db)).toEqual({ 4: [250, 375, 500], 5: [500, 750, 1100] });
    expect(budgetTable({})).toBeNull();
  });

  it('sums the budget of the party', () => {
    const table = budgetTable(db);
    expect(partyBudget([{ level: 5 }, { level: 5 }, { level: 4 }], table)).toEqual({ low: 1250, moderate: 1875, high: 2700 });
    expect(partyBudget([], table)).toBeNull();
    expect(partyBudget([{ level: 9 }], table)).toBeNull();
  });

  it('places the total on a step', () => {
    const b = { low: 2000, moderate: 3000, high: 4400 };
    expect(difficulty(0, b)).toBe('none');
    expect(difficulty(1500, b)).toBe('low');
    expect(difficulty(2050, b)).toBe('moderate');
    expect(difficulty(4000, b)).toBe('high');
    expect(difficulty(5000, b)).toBe('beyond');
  });
});

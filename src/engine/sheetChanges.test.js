// =============================================================================
// sheetChanges.test: o que mudou na ficha, e as cartas de um nível
// =============================================================================
// O QUE FAZ
//   Prova a comparação de duas fichas derivadas e as cartas que um nível novo dá.
//
// FUNÇÕES
//   sheet(over): uma ficha derivada mínima.
//
// DECISÕES E ARMADILHAS
//   - A ficha é a mínima que a função lê; a derivação de verdade tem os testes dela.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { levelGains, sheetChanges } from './sheetChanges';

const sheet = (over = {}) => ({
  maxHp: 30, proficiencyBonus: 2, armorClass: { total: 12 }, scores: { str: 10, int: 16 }, itemSaveBonus: { bonus: 0 },
  spellcasting: { slots: { 1: 4, 2: 3 }, origins: [{ kind: 'class', saveDc: 13, attackBonus: 5, cantripLimit: 4, prepareLimit: 7 }] }, ...over,
});

describe('sheetChanges', () => {
  it('diz só o que mudou, de quanto para quanto', () => {
    expect(sheetChanges(sheet(), sheet({ armorClass: { total: 14 }, itemSaveBonus: { bonus: 1 } }))).toEqual([
      { key: 'ac', label: 'Armor Class', from: 12, to: 14 }, { key: 'saves', label: 'Saving throws', from: 0, to: 1 },
    ]);
    expect(sheetChanges(sheet(), sheet())).toEqual([]);
    expect(sheetChanges(null, sheet())).toEqual([]);
  });
});

describe('levelGains', () => {
  it('junta os PV, as features, a proficiência e a magia, sem o marco da subclasse', () => {
    const after = sheet({ maxHp: 37, proficiencyBonus: 3, spellcasting: { slots: { 1: 4, 2: 3, 3: 2 }, origins: [{ kind: 'class', cantripLimit: 4, prepareLimit: 9 }] } });
    const cards = levelGains({ before: sheet(), after, features: [{ key: 'c', name: 'Memorize Spell', entries: ['x'], from: 'class' }, { key: 'd', name: 'Wizard Subclass', entries: [] }] });
    expect(cards.map((c) => [c.kind, c.title, c.big])).toEqual([['hp', 'Hit Points', '+7'], ['feature', 'Memorize Spell', null], ['pb', 'Proficiency Bonus', '+3'], ['spells', 'Magic', null]]);
    expect(cards.at(-1).lines).toEqual(['+2 3rd-level slots', '+2 prepared spells']);
  });
  it('um nível que muda um atributo mostra o atributo', () => {
    expect(levelGains({ before: sheet(), after: sheet({ scores: { str: 10, int: 18 } }) })).toEqual([{ key: 'int', kind: 'score', title: 'Intelligence', big: '18', lines: ['16 to 18'] }]);
  });
});

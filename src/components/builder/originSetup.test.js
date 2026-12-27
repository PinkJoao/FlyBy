// =============================================================================
// originSetup.test: o resumo do que foi escolhido num talento de origem
// =============================================================================
// O QUE FAZ
//   Prova que cada formato de escolha guardada vira um nome no resumo do cartão, nunca "[object Object]".
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { pickedLine } from './originSetup';

describe('pickedLine', () => {
  it('escreve perícia e ferramenta misturadas pelo nome (o Skilled)', () => {
    const choices = [{ id: 'mixed-0', kind: 'mixed', pool: {} }];
    const bag = { 'mixed-0': { kind: 'mixed', picks: [{ kind: 'skill', value: 'acr' }, { kind: 'tool', value: "Thieves' Tools" }] } };
    expect(pickedLine(choices, bag)).toBe("Acrobatics, Thieves' Tools");
  });

  it('escreve o bônus de atributo, a opção pelo rótulo e a magia sem a fonte', () => {
    const choices = [
      { id: 'a', pool: { type: 'ability' } },
      { id: 'b', pool: { options: [{ value: 'w', label: 'Wizard Spells' }] } },
      { id: 'c', pool: {} },
    ];
    const bag = { a: { picks: [{ ability: 'str', amount: 1 }] }, b: { picks: ['w'] }, c: { picks: ['Light|XPHB'] } };
    expect(pickedLine(choices, bag)).toBe('+1 Strength, Wizard Spells, Light');
  });
});

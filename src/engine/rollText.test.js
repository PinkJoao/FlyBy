// =============================================================================
// rollText.test: a conta escrita no botão que já rola
// =============================================================================
// O QUE FAZ
//   Prova que a conta do botão soma o que é igual, troca as referências pelo valor, dobra os dados do crítico e diz a vantagem.
//
// FUNÇÕES
//   sword: a rolagem de dano dos testes.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { formulaText, rollLabel } from './rollText';

const sword = { kind: 'damage', parts: [{ label: 'Greatsword', formula: '2d6' }, { label: 'Str', formula: '@abilities.str.mod' }], rollData: { abilities: { str: { mod: 4 } } }, canCrit: true };

describe('a conta no botão', () => {
  it('soma o que é igual e troca as refs pelo valor', () => {
    expect(rollLabel({ dialog: sword })).toEqual({ text: '2d6 + 4', faces: 6, mode: 'normal' });
    const effects = [{ id: 'rage', defaultOn: true, part: { formula: '2' } }, { id: 'hex', defaultOn: true, part: { formula: '1d6' } }, { id: 'sneak', part: { formula: '3d6' } }];
    expect(rollLabel({ dialog: sword, effects }).text).toBe('3d6 + 6');
  });
  it('no crítico dobra os dados, e só eles', () => {
    expect(rollLabel({ dialog: { ...sword, defaultCritical: true } }).text).toBe('4d6 + 4');
    expect(rollLabel({ dialog: { ...sword, defaultCritical: true, canCrit: false } }).text).toBe('2d6 + 4');
  });
  it('guarda o que não sabe somar e o que tira', () => {
    expect(rollLabel({ dialog: { ...sword, parts: [{ formula: '1d8' }, { formula: '-1' }] } }).text).toBe('1d8 - 1');
    expect(rollLabel({ dialog: sword, effects: [{ id: 'gwf', defaultOn: true, diceMin: 3 }] }).text).toBe('2d6 + 4');
    expect(rollLabel({ dialog: { kind: 'damage', parts: [{ formula: '7' }] } })).toEqual({ text: '7', faces: null, mode: 'normal' });
  });
  it('o teste de d20 leva o bônus, e a vantagem à parte', () => {
    const save = { kind: 'd20', parts: [{ formula: 3 }, { formula: 2 }] };
    expect(rollLabel({ dialog: save })).toEqual({ text: '1d20 + 5', faces: 20, mode: 'normal' });
    expect(rollLabel({ dialog: save, effects: [{ id: 'a', defaultOn: true, adv: 1 }] })).toEqual({ text: '1d20 + 5', faces: 20, mode: 'advantage' });
    expect(rollLabel({ dialog: { kind: 'd20', parts: [] } }).text).toBe('1d20');
  });
  it('a janela mostra a fórmula inteira', () => {
    expect(formulaText(sword, { on: [], critical: true })).toBe('2d6 + 4 (dice doubled)');
    expect(formulaText({ kind: 'd20', parts: [{ formula: 5 }] }, { on: [{ rerollOnes: true }], mode: 'advantage', bonus: '1d4' })).toBe('2d20ro1kh + 5 + 1d4');
    expect(formulaText({ kind: 'damage', parts: [{ formula: '@scale.nope' }] }, { on: [] })).toBe('@scale.nope');
  });
});

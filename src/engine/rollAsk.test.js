// =============================================================================
// rollAsk.test: a janela que não abre à toa, e o Adjust com os mesmos dados
// =============================================================================
// O QUE FAZ
//   Prova quando a janela abre com "Roll at once", as opções de quem não a abriu, e que uma rolagem ajustada guarda os dados que já caíram.
//
// FUNÇÕES
//   from(...values), never(): os dados que caem, em ordem, e o rng que não pode ser chamado.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { rollAttackEvent, rollDamageEvent } from './playActions';
import { applyEffects } from './playEffects';
import { defaultOptions, diceOf, mustAsk, newTape, replayTape } from './rollAsk';

const catalog = { rollData: {} };
const attack = { key: 'w', name: 'Longsword', kind: 'weapon', toHit: { total: 5, parts: [{ label: 'Attack', formula: 5 }] }, attack: { bonus: 5 }, damage: { dice: '1d8', bonus: 3, types: ['slashing'] } };
const from = (...values) => {
  const left = [...values];
  return () => left.shift();
};
const never = () => {
  throw new Error('no new die expected');
};

describe('mustAsk', () => {
  const dialog = { kind: 'd20' };
  it('não abre para uma rolagem sem nada a decidir, com um efeito que já vem ligado', () => {
    expect(mustAsk({ dialog, effects: [{ id: 'bless', defaultOn: true }, { id: 'dwarf', adv: 1 }] })).toBe(false);
  });
  it('abre com alvos, um efeito opcional, dados da mesa, um tipo a escolher ou uma cura', () => {
    expect(mustAsk({ dialog, aim: { targets: [] } })).toBe(true);
    expect(mustAsk({ dialog, effects: [{ id: 'smite' }] })).toBe(true);
    expect(mustAsk({ dialog, physicalDice: 'd20' })).toBe(true);
    expect(mustAsk({ dialog: { kind: 'damage' }, physicalDice: 'd20' })).toBe(false);
    expect(mustAsk({ dialog: { kind: 'damage', damageTypes: ['fire', 'cold'] } })).toBe(true);
    expect(mustAsk({ dialog: { kind: 'damage', healOption: true } })).toBe(true);
  });
});

describe('defaultOptions', () => {
  it('são as da janela ao abrir', () => {
    const o = defaultOptions({ kind: 'damage', defaultCritical: true, versatileDice: '1d10', defaultGrip: 'two', damageTypes: ['fire'] }, [{ id: 'a', defaultOn: true }, { id: 'b' }]);
    expect(o).toMatchObject({ mode: 'normal', critical: true, versatile: true, effectIds: ['a'], damageType: 'fire' });
    expect(defaultOptions({ canCrit: false, defaultCritical: true }).critical).toBe(false);
  });
});

describe('a fita dos dados', () => {
  it('a vantagem depois guarda o primeiro d20 e só rola o segundo', () => {
    const tape = newTape();
    const first = rollAttackEvent({ catalog, attack, options: { ...defaultOptions(), tape }, rng: from(9) });
    expect(first.rolls.total).toBe(14);
    const again = replayTape(tape);
    const second = rollAttackEvent({ catalog, attack, options: { mode: 'advantage', tape: again }, rng: from(17) });
    expect(second.rolls.total).toBe(22);
    expect(again.fresh).toBe(true);
    const back = replayTape(tape);
    expect(rollAttackEvent({ catalog, attack, options: { mode: 'normal', tape: back }, rng: never }).rolls.total).toBe(14);
    expect(back.fresh).toBe(false);
    expect(rollAttackEvent({ catalog, attack, options: { mode: 'advantage', tape: replayTape(tape) }, rng: never }).rolls.total).toBe(22);
  });

  it('o crítico depois dobra com um dado novo; um bônus não muda dado nenhum', () => {
    const tape = newTape();
    rollDamageEvent({ catalog, attack, options: { tape }, rng: from(6) });
    expect(rollDamageEvent({ catalog, attack, options: { bonus: '2', tape: replayTape(tape) }, rng: never }).rolls.total).toBe(11);
    expect(rollDamageEvent({ catalog, attack, options: { critical: true, tape: replayTape(tape) }, rng: from(4) }).rolls.total).toBe(13);
  });

  it('os dados da mesa continuam da mesa, e não se repetem', () => {
    const tape = newTape();
    rollAttackEvent({ catalog, attack, options: { manual: [12], tape }, rng: never });
    const e = rollAttackEvent({ catalog, attack, options: { manual: [12], mode: 'advantage', tape: replayTape(tape) }, rng: from(3) });
    expect(e.rolls).toMatchObject({ total: 17, physical: true });
  });
});

describe('diceOf', () => {
  it('põe os dados e a conta numa linha', () => {
    const e = rollAttackEvent({ catalog, attack, options: { applied: applyEffects([{ id: 'b', defaultOn: true, part: { label: 'Bless', formula: '1d4' } }]) }, rng: from(17, 2) });
    expect(diceOf(e)).toMatch(/^1d20 \(17\) \+ 1d4 \(2\) \+ 5$/);
    expect(diceOf({ rolls: { total: 3, parts: [] } })).toBe('');
  });
});

// =============================================================================
// multiattack.test: o Multiattack lido em passos roláveis (engine/multiattack)
// =============================================================================
// O QUE FAZ
//   Prova os jeitos de escrever o Multiattack medidos no 5e.tools (2024, a lista depois de "makes three attacks:", o
//   "attacks twice with", o genérico, a lista de opções, o "can use its Frightful Presence" antes) e os ataques de uma
//   forma gravados como cards (multiattackEvents), com os dados da mesa em ordem.
//
// FUNÇÕES
//   block(actions): um bloco mínimo lido pelo creatureStats; atk(name, bonus, kind): uma ação de ataque;
//   multi(text): a ação Multiattack.
//
// DECISÕES E ARMADILHAS
//   - As ações seguem o formato do 5etools (as marcas `{@atkr m}`, `{@hit N}`, `{@damage}`), para passar pelo
//     parseAction de verdade.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { creatureStats } from './creature';
import { attackSteps, multiattackPlan, stem } from './multiattack';
import { multiattackEvents } from './sceneState';
import { sequenceRng } from './dice';

const atk = (name, bonus = 5, kind = 'm') => ({ name, entries: [`{@atkr ${kind}} {@hit ${bonus}}, reach 5 ft. {@h}7 ({@damage 1d8 + 3}) Slashing damage.`] });
const block = (actions) => creatureStats({ name: 'Test', source: 'XMM', cr: '5', str: 16, dex: 12, action: actions });
const multi = (text) => ({ name: 'Multiattack', entries: [text] });

describe('multiattackPlan', () => {
  it('reads the 2024 form with one or more named attacks', () => {
    const plan = multiattackPlan(block([multi('The dragon makes one Bite attack and two Claw attacks.'), atk('Bite', 7), atk('Claw', 7)]));
    expect(plan.options).toEqual([{ label: 'Bite + 2 × Claw', steps: [{ index: 1, name: 'Bite', count: 1 }, { index: 2, name: 'Claw', count: 2 }], uses: [] }]);
  });

  it('reads "in any combination" as every way to share the attacks', () => {
    const plan = multiattackPlan(block([multi('The hobgoblin makes two attacks, using Greatsword or Longbow in any combination.'), atk('Greatsword'), atk('Longbow', 5, 'r')]));
    expect(plan.options.map((o) => o.label)).toEqual(['2 × Greatsword', 'Greatsword + Longbow', '2 × Longbow']);
  });

  it('reads the 2014 list after "makes N attacks:" only when the pieces add up', () => {
    const plan = multiattackPlan(block([multi('The ghoul makes two attacks: one with its bite and one with its claws.'), atk('Bite'), atk('Claws')]));
    expect(plan.options[0].label).toBe('Bite + Claws');
    expect(multiattackPlan(block([multi('The beast makes three attacks: one with its bite and one with its claws.'), atk('Bite'), atk('Claws')]))).toBeNull();
  });

  it('splits the alternatives and opens a generic phrase into each attack of that kind', () => {
    const plan = multiattackPlan(block([multi('The spy makes two melee attacks, or it makes three ranged attacks with its daggers.'), atk('Rapier'), atk('Dagger', 5, 'm,r'), atk('Shortbow', 4, 'r')]));
    expect(plan.options.map((o) => o.label)).toEqual(['2 × Rapier', '2 × Dagger', '3 × Dagger']);
  });

  it('opens a list of options ("bite, spear, or longbow")', () => {
    const plan = multiattackPlan(block([multi('The gnoll makes two Bite, Spear, or Longbow attacks.'), atk('Bite'), atk('Spear'), atk('Longbow', 4, 'r')]));
    expect(plan.options.map((o) => o.label)).toEqual(['2 × Bite', '2 × Spear', '2 × Longbow']);
  });

  it('reads "attacks twice with its" and keeps the actions it only uses', () => {
    const wings = { name: 'Beating Wings', entries: ['{@actSave dex} {@dc 15} {@actSaveFail} 10 ({@damage 3d6}) Bludgeoning damage.'] };
    const plan = multiattackPlan(block([multi('The fomorian attacks twice with its greatclub or makes one Greatclub attack and uses Beating Wings once.'), atk('Greatclub', 9), wings]));
    expect(plan.options.map((o) => [o.label, o.uses])).toEqual([['2 × Greatclub', []], ['Greatclub', ['Beating Wings']]]);
  });

  it('skips the "can use its Frightful Presence" sentence and keeps it as a use', () => {
    const fear = { name: 'Frightful Presence', entries: ['Each creature must succeed on a {@dc 16} Wisdom saving throw.'] };
    const plan = multiattackPlan(block([multi('The dragon can use its Frightful Presence. It then makes three attacks: one with its bite and two with its claws.'), fear, atk('Bite', 11), atk('Claw', 11)]));
    expect(plan.options[0]).toMatchObject({ label: 'Bite + 2 × Claw', uses: ['Frightful Presence'] });
  });

  it('is null without a multiattack or with a count the text does not give', () => {
    expect(multiattackPlan(block([atk('Bite')]))).toBeNull();
    expect(multiattackPlan(block([multi('The hydra makes as many Bite attacks as it has heads.'), atk('Bite')]))).toBeNull();
  });

  it('reads a Multiataque the DM wrote in Portuguese', () => {
    const devour = { name: 'Devorar Memórias', entries: ['{@actSave int} {@dc 15} {@actSaveFail} 10 ({@damage 3d6}) Psychic damage.'] };
    const oblex = multiattackPlan(block([multi('O oblex faz dois ataques de Pseudópode e usa Devorar Memórias.'), atk('Pseudópode', 7), devour].map((a, i) => (i === 0 ? { ...a, name: 'Multiataque' } : a))));
    expect(oblex.options).toMatchObject([{ label: '2 × Pseudópode', uses: ['Devorar Memórias'] }]);
    const either = multiattackPlan(block([{ name: 'Multiataque', entries: ['Faz dois ataques, com o Machado de Muco ou com o Pseudópode.'] }, atk('Machado de Muco'), atk('Pseudópode')]));
    expect(either.options.map((o) => o.label)).toEqual(['2 × Machado de Muco', '2 × Pseudópode']);
    const list = multiattackPlan(block([{ name: 'Multiataque', entries: ['Faz dois ataques: um com a Mordida e um com as Garras.'] }, atk('Mordida'), atk('Garras')]));
    expect(list.options[0].label).toBe('Mordida + Garras');
    for (const who of ['A réplica', 'O grande oblex', 'Uma sombra']) {
      const said = multiattackPlan(block([{ name: 'Multiataque', entries: [`${who} faz dois ataques de Golpe.`] }, atk('Golpe')]));
      expect(said.options[0].label).toBe('2 × Golpe');
    }
  });

  it('compares names without plural or parentheses', () => {
    expect(stem('Claws (Hybrid Form Only)')).toBe('claw');
    expect(stem('Bite')).toBe('bite');
  });
});

describe('multiattackEvents', () => {
  it('makes one attack card per roll, each with the key of its action, and the table dice go in order', () => {
    const stats = block([multi('The dragon makes one Bite attack and two Claw attacks.'), atk('Bite', 7), atk('Claw', 6)]);
    const option = multiattackPlan(stats).options[0];
    expect(attackSteps(option).map((s) => `${s.name} ${s.n}/${s.of}`)).toEqual(['Bite 1/3', 'Claw 2/3', 'Claw 3/3']);
    const events = multiattackEvents({ member: 'm:D|XMM#1', name: 'Dragon', stats, option, options: { manual: [18] }, rng: sequenceRng([3, 11]) });
    expect(events.map((e) => [e.kind, e.label, e.rolls.natural, e.rolls.total, e.payload.attackKey])).toEqual([
      ['attack', 'Dragon: Bite (1 of 3)', 18, 25, 'm:D|XMM#1|actions:1'],
      ['attack', 'Dragon: Claw (2 of 3)', 3, 9, 'm:D|XMM#1|actions:2'],
      ['attack', 'Dragon: Claw (3 of 3)', 11, 17, 'm:D|XMM#1|actions:2'],
    ]);
  });

  it('gives every attack the conditions of the member and notes what it uses by hand', () => {
    const wings = { name: 'Beating Wings', entries: ['{@actSave dex} {@dc 15} 10 ({@damage 3d6}) Bludgeoning damage.'] };
    const stats = block([multi('The dragon makes one Bite attack and uses Beating Wings.'), atk('Bite', 7), wings]);
    const option = multiattackPlan(stats).options[0];
    const [e] = multiattackEvents({ member: 'm', name: 'Dragon', stats, option, conditions: ['Poisoned'], rng: sequenceRng([15, 4]) });
    expect(e.rolls.mode).toBe('disadvantage');
    expect(e.payload.lines).toEqual(['Multiattack: also Beating Wings']);
  });
});

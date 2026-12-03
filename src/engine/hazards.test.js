// =============================================================================
// hazards.test: os números de uma armadilha lidos do texto (engine/hazards, DDL-0400)
// =============================================================================
// O QUE FAZ
//   Prova o leitor nas formas do `trapshazards.json` (o Poisoned Needle e o Falling Net do XDMG, o Falling do XPHB):
//   Spot, Disarm só em armadilha e só na seção "Detect and Disarm", a salvaguarda, o dano, e as seções de fora; e o
//   pacote do SRD embutido com as 8 armadilhas e os 14 perigos do SRD 5.2, lidos pelo mesmo leitor (DDL-0402).
//
// FUNÇÕES
//   (só os testes)
//
// DECISÕES E ARMADILHAS
//   - Os textos são recortes curtos das entradas reais, com as mesmas tags.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { hazardRules, sectionsOf } from './hazards';
import bundle from '../data/srdBundle.json';

const needle = {
  name: 'Poisoned Needle',
  trapHazType: 'TRP',
  entries: [
    'The target must succeed on a {@dc 11} Constitution saving throw or take 5 ({@damage 1d10}) Poison damage.',
    { type: 'entries', name: 'Detect and Disarm', entries: [
      'A creature can make a {@dc 15} Wisdom ({@skill Perception|XPHB}) check, detecting the needle.',
      'Then a {@dc 15} Dexterity ({@skill Sleight of Hand|XPHB}) check removes it.',
    ] },
    { type: 'entries', name: 'At Higher Levels', entries: ['Increase the damage to 11 ({@damage 2d10}) Poison damage.'] },
  ],
};

const net = {
  name: 'Falling Net',
  trapHazType: 'TRP',
  entries: [
    'It escapes with a {@dc 10} Strength ({@skill Athletics|XPHB}) check.',
    { type: 'entries', name: 'Detect and Disarm', entries: ['A {@dc 11} Wisdom ({@skill Perception|XPHB}) check finds the wire, which can be easily cut.'] },
    { type: 'entries', name: 'Set the Trap', entries: ['A {@dc 13} Dexterity ({@skill Sleight of Hand|XPHB}) check sets it.'] },
  ],
};

describe('hazardRules', () => {
  it('reads spot, disarm, save and damage, leaving the higher levels out', () => {
    expect(hazardRules(needle)).toEqual({
      kind: 'trap',
      spot: { skill: 'Perception', dc: 15 },
      disarm: { skill: 'Sleight of Hand', dc: 15 },
      save: { ability: 'Constitution', dc: 11 },
      damage: [{ formula: '1d10', type: 'poison' }],
    });
  });

  it('a trap with no disarm check, and the escape and the setting are not disarming', () => {
    expect(hazardRules(net)).toMatchObject({ kind: 'trap', spot: { skill: 'Perception', dc: 11 }, disarm: null, save: null, damage: [] });
  });

  it('a hazard has no disarm', () => {
    const falling = { name: 'Falling', entries: ['A {@dc 15} Strength ({@skill Athletics|XPHB}) check stops the fall; {@damage 1d6} Bludgeoning damage per 10 feet.'] };
    expect(hazardRules(falling)).toEqual({ kind: 'hazard', spot: null, disarm: null, save: null, damage: [{ formula: '1d6', type: 'bludgeoning' }] });
    expect(hazardRules({ __kind: 'Trap', entries: [] }).kind).toBe('trap');
  });

  it('splits the text by section', () => {
    expect(sectionsOf(needle.entries).map((s) => s.name)).toEqual(['', 'Detect and Disarm', 'At Higher Levels']);
  });
});

describe('the embedded SRD (DDL-0402)', () => {
  const { trap, hazard } = bundle.trapshazards;

  it('carries the 8 traps and 14 hazards of the SRD 5.2, nothing else', () => {
    expect(trap).toHaveLength(8);
    expect(hazard).toHaveLength(14);
    expect(new Set([...trap, ...hazard].map((e) => e.source))).toEqual(new Set(['XDMG', 'XPHB']));
  });

  it('every trap has a spot check, and the numbers come from the text', () => {
    for (const t of trap) expect(hazardRules(t).spot, t.name).not.toBeNull();
    expect(hazardRules(trap.find((t) => t.name === 'Poisoned Needle'))).toMatchObject({
      disarm: { skill: 'Sleight of Hand', dc: 15 },
      save: { ability: 'Constitution', dc: 11 },
    });
    expect(hazardRules(trap.find((t) => t.name === 'Spiked Pit')).damage).toHaveLength(2);
  });
});

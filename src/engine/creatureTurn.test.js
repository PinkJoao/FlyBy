// =============================================================================
// creatureTurn.test: a lista de cada gasto do turno de um monstro
// =============================================================================
// O QUE FAZ
//   Confere a ordem das linhas, o que acabou, o ataque que uma ação lendária manda fazer, o custo dela, a magia sem uso e a reação de oportunidade.
//
// FUNÇÕES
//   view(spent): o membro com os gastos dados.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { creatureSpells } from './creatureSpells';
import { legendaryOps } from './sceneState';
import { followOf, legendaryCost, turnChoices } from './creatureTurn';

const rend = { name: 'Rend', attack: { bonus: 10, kind: 'melee' }, damage: [{ formula: '2d6 + 6', type: 'slashing' }], save: null, text: [] };
const breath = { name: 'Fire Breath {@recharge 5}', attack: null, damage: [{ formula: '16d6', type: 'fire' }], save: { ability: 'dex', dc: 17 }, recharge: 5, text: [] };
const pounce = { name: 'Pounce', attack: null, damage: [], save: null, text: ['The dragon moves up to half its {@variantrule Speed|XPHB}, and it makes one Rend attack.'] };
const multi = { name: 'Multiattack', attack: null, damage: [], save: null, text: ['The dragon makes three Rend attacks.'] };
const stats = { actions: [multi, breath, rend], bonus: [], reactions: [], legendary: [pounce, { ...pounce, name: 'Wing Storm (Costs 2 Actions)', text: ['Wind.'] }], legendaryActions: 3 };
const spells = [{ index: 0, cost: 'action', rows: [{ name: 'Command', use: { max: 1, key: 'spell:0:0:0' }, action: { save: { ability: 'wis', dc: 15 }, damage: [] } }, { name: 'Light', use: null, action: null }] }];
const view = (spent = {}) => ({ spent });

describe('o turno de um monstro', () => {
  it('o Multiattack, os ataques, o resto, as magias e as básicas', () => {
    const { action, bonus, reaction } = turnChoices({ stats, view: view(), plan: { index: 0 }, spells });
    expect(action.map((r) => r.name)).toEqual(['Multiattack', 'Rend', 'Fire Breath', 'Command', 'Light', 'Dash', 'Disengage', 'Dodge', 'Hide', 'Help']);
    expect(action[1].detail).toBe('+10 to hit, 2d6 + 6 slashing');
    expect(action[2].detail).toBe('16d6 fire, DC 17 Dexterity save. Recharge 5-6');
    expect(action[3].detail).toBe('DC 15 Wisdom save. 1 of 1 left');
    expect(bonus).toEqual([]);
    expect(reaction).toMatchObject([{ name: 'Opportunity attack', section: 'actions', index: 2, opportunity: true }]);
  });

  it('o que acabou fica desligado', () => {
    const { action, legendary } = turnChoices({ stats, view: view({ 'recharge:actions:1': 1, 'spell:0:0:0': 1, legendary: 2 }), spells });
    expect(action.filter((r) => r.out).map((r) => r.name)).toEqual(['Fire Breath', 'Command']);
    expect(legendary.map((r) => [r.name, r.cost, r.out])).toEqual([['Pounce', 1, false], ['Wing Storm', 2, true]]);
  });

  it('a ação lendária que manda atacar aponta o ataque', () => {
    expect(followOf(pounce, stats.actions)).toBe(2);
    expect(followOf({ text: ['It makes one Tail attack.'] }, stats.actions)).toBeNull();
    expect(legendaryCost('Wing Attack (Costs 2 Actions)')).toBe(2);
    expect(legendaryCost('Pounce')).toBe(1);
  });

  it('a ação lendária que lança uma magia vem com ela, e não se repete antes da próxima vez', () => {
    const dread = { name: 'Dread', attack: null, damage: [], save: null, text: ["The dragon uses {@action Spellcasting} to cast {@spell Command|XPHB} (level 2 version). The dragon can't take this action again until the start of its next turn."] };
    const own = { ...stats, legendary: [pounce, dread], spellcasting: [] };
    const casts = creatureSpells(own);
    expect(casts).toMatchObject([{ of: 1, cost: 'legendary', rows: [{ name: 'Command', version: 2, use: { legendary: 1, once: 'once:legendary:1' } }] }]);
    const rows = (spent) => turnChoices({ stats: own, view: view(spent), spells: casts }).legendary;
    expect(rows({})).toMatchObject([{ name: 'Pounce', out: false }, { name: 'Dread', out: false, once: 'once:legendary:1', cast: { row: { name: 'Command' } } }]);
    expect(rows({ 'once:legendary:1': 1 })[1]).toMatchObject({ out: true });
    expect(legendaryOps('m', 1, 'once:legendary:1')).toEqual([{ op: 'spend', member: 'm', key: 'legendary' }, { op: 'spend', member: 'm', key: 'once:legendary:1' }]);
  });
});

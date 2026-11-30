// =============================================================================
// creatureSpells.test: a conjuração de um monstro em jogo (engine/creatureSpells, DDL-0379)
// =============================================================================
// O QUE FAZ
//   Prova, nos blocos do SRD embutido (Mage, Priest, Lich, Drider), os grupos de conjuração (custo, CD, ataque, o
//   pool do dia, o uso por magia, a recarga, as ações lendárias), a magia com a versão de círculo maior, a CD pela
//   regra quando o bloco não a escreve, e o Cast na cena (o gasto, a concentração e o "Roll damage").
//
// FUNÇÕES
//   monster(name): o bloco do SRD pelo nome; groupsOf(name): os grupos com o db do SRD.
//
// DECISÕES E ARMADILHAS
//   - O db é o pacote do SRD embutido: as magias XPHB que os blocos citam estão nele.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import db from '../data/srdBundle.json';
import { creatureStats, parseAction } from './creature';
import { creatureSpells, spellOf, spellRecharges } from './creatureSpells';
import { applySceneEvent, castSpellEvent, emptySceneState, memberView, rechargeKeys } from './sceneState';

const monster = (name) => db.bestiary.monster.find((m) => m.name === name);
const groupsOf = (name) => creatureSpells(creatureStats(monster(name)), db);

describe('creatureSpells', () => {
  it('reads the name, source and version of a spell tag', () => {
    expect(spellOf('{@spell Fireball|XPHB} (level 4 version)')).toMatchObject({ name: 'Fireball', source: 'XPHB', version: 4 });
    expect(spellOf('{@spell Mage Armor|XPHB} (included in AC)')).toMatchObject({ name: 'Mage Armor', version: null, note: '(included in AC)' });
  });

  it('splits the Mage into its three groups, each with its cost, DC and uses', () => {
    const [main, misty, protect] = groupsOf('Mage');
    expect(main).toMatchObject({ name: 'Spellcasting', cost: 'action', dc: 14, pool: null });
    const fireball = main.rows.find((r) => r.name === 'Fireball');
    expect(fireball.use).toEqual({ key: 'spell:0:2e:0', max: 2 });
    expect(fireball.action).toMatchObject({ attack: null, damage: [{ formula: '9d6', type: 'fire' }], save: { ability: 'dex', dc: 14 } });
    expect(main.rows.find((r) => r.name === 'Light').use).toBeNull();
    expect(misty).toMatchObject({ cost: 'bonus', dc: 14, pool: { key: 'spell:1:3', max: 3 } });
    expect(protect.cost).toBe('reaction');
    expect(protect.rows.map((r) => r.use.key)).toEqual(['spell:2:3', 'spell:2:3']);
  });

  it('uses the rule for the DC when the block writes none (the Priest)', () => {
    const [main, aid] = groupsOf('Priest');
    expect(main.dc).toBe(13);
    expect(main.rows.find((r) => r.name === 'Spirit Guardians')).toMatchObject({ concentration: true, action: { save: { ability: 'wis', dc: 13 } } });
    expect(aid.pool).toEqual({ key: 'spell:1:3', max: 3 });
  });

  it('reads the legendary and the recharge groups, and the recharge joins the turn start', () => {
    const gaze = groupsOf('Lich').find((g) => g.name === 'Frightening Gaze');
    expect(gaze).toMatchObject({ cost: 'legendary', legendary: 1 });
    const drider = creatureStats(monster('Drider'));
    expect(creatureSpells(drider, db)[0].recharge).toEqual({ key: 'recharge:spell:0', value: 5 });
    expect(spellRecharges(drider)).toEqual([{ key: 'recharge:spell:0', name: 'Magic of the Spider Queen', recharge: 5 }]);
    expect(rechargeKeys(drider).map((r) => r.key)).toContain('recharge:spell:0');
  });

  it('reads the uses per day of a trait with a lair number', () => {
    expect(parseAction({ name: 'Legendary Resistance (3/Day, or 4/Day in Lair)', entries: [] }).perDay).toBe(3);
  });
});

describe('castSpellEvent', () => {
  const member = 'm:Priest|XMM#1';

  it('spends the pool of the group and starts the concentration', () => {
    const [main, aid] = groupsOf('Priest');
    const bless = aid.rows.findIndex((r) => r.name === 'Bless');
    const e = castSpellEvent({ state: emptySceneState(), member, name: 'Priest', group: aid, row: aid.rows[bless], index: bless });
    const s = applySceneEvent(emptySceneState(), e);
    expect(memberView(s, member, 38)).toMatchObject({ spent: { 'spell:1:3': 1 }, concentration: { name: 'Bless' } });
    expect(e.payload).toMatchObject({ way: '3/Day', concentration: true, lines: ['2 of 3 left for Divine Aid'] });
    const sg = main.rows.findIndex((r) => r.name === 'Spirit Guardians');
    const second = castSpellEvent({ state: s, member, name: 'Priest', group: main, row: main.rows[sg], index: sg });
    expect(second.payload).toMatchObject({ attackKey: `${member}|spell-0:${sg}`, spellDamage: true, save: { dc: 13, ability: 'wis' } });
    expect(applySceneEvent(s, second).members[member].concentration).toEqual({ name: 'Spirit Guardians' });
  });

  it('spends a legendary action for a legendary spell', () => {
    const gaze = groupsOf('Lich').find((g) => g.name === 'Frightening Gaze');
    const e = castSpellEvent({ state: emptySceneState(), member: 'l#1', name: 'Lich', group: gaze, row: gaze.rows[0], index: 0 });
    expect(e.ops[0]).toEqual({ op: 'spend', member: 'l#1', key: 'legendary', amount: 1 });
  });
});

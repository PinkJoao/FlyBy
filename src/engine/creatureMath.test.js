// =============================================================================
// creatureMath.test: o recálculo e o ajuste por ND de uma criatura (engine/creatureMath, engine/creatureSpellEdit)
// =============================================================================
// O QUE FAZ
//   Prova, em dois blocos escritos aqui, o que segue um atributo e o ND, o que fica como está por não seguir a regra, o
//   monstro noutro ND pelas medianas de um bestiário pequeno, e os grupos de magias lidos e escritos de volta.
//
// FUNÇÕES
//   ids(r), to(r, id): as mudanças de um resultado, e o valor novo de uma delas.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { applyChanges, crMedians, formulaConst, lineAbility, medianAt, recalc, scaleChanges, withConst, withDice } from './creatureMath';
import { applyCreaturePatch, tagValue } from './creaturePatch';
import { groupNumbers, newSpellGroup, spellRows, withNumbers, withSpellRows } from './creatureSpellEdit';

const brute = {
  name: 'Brute', source: 'T', size: ['L'], type: 'giant', ac: [11], hp: { average: 68, formula: '8d10 + 24' }, speed: { walk: 40 },
  str: 19, dex: 8, con: 16, int: 5, wis: 7, cha: 7, passive: 8, cr: '2', save: { str: '+6' }, skill: { athletics: '+6', perception: '+0' },
  action: [
    { name: 'Club', entries: ['{@atkr m} {@hit 6}, reach 5 ft. {@h}13 ({@damage 2d8 + 4}) Bludgeoning damage.'] },
    { name: 'Odd Horn', entries: ['{@atkr m} {@hit 9}, reach 5 ft. {@h}7 ({@damage 2d6}) Piercing damage.'] },
  ],
};
const caster = {
  ...brute, name: 'Mage', int: 17, skill: { arcana: '+7' }, save: {},
  action: [{ name: 'Bolt', entries: ['{@atkr r} {@hit 5}, range 120 ft. {@h}14 ({@damage 2d10 + 3}) Force damage.'] }],
  spellcasting: [
    { name: 'Spellcasting', ability: 'int', headerEntries: ['It casts using Intelligence (spell save {@dc 13}):'], will: ['{@spell Light|XPHB}'], daily: { '2e': ['{@spell Fireball|XPHB}'] } },
  ],
};
const ids = (r) => r.changes.map((c) => c.id);
const to = (r, id) => r.changes.find((c) => c.id === id)?.to;

describe('formulas', () => {
  it('reads and writes the fixed part and the dice', () => {
    expect(formulaConst('2d6 + 3')).toBe(3);
    expect(formulaConst('2d6')).toBe(0);
    expect(formulaConst('2d6 + 1d4')).toBeNull();
    expect(withConst('2d6 + 3', -1)).toBe('2d6 - 1');
    expect(withConst('2d6 + 3', 0)).toBe('2d6');
    expect(withDice('2d6 + 3', 4)).toBe('4d6 + 3');
  });
});

describe('lineAbility', () => {
  const stats = { mods: { str: 4, dex: -1, con: 3, int: -3, wis: -2, cha: -2 }, pb: 2, caster: null };
  it('finds the ability the attack follows, and gives up when none fits', () => {
    expect(lineAbility(brute.action[0], stats)).toBe('str');
    expect(lineAbility(brute.action[1], stats)).toBeNull();
    expect(lineAbility(brute.action[1], stats, 'dex')).toBe('dex');
    expect(lineAbility(brute.action[0], stats, 'none')).toBeNull();
  });
});

describe('recalc', () => {
  it('a new Strength moves the attack, the damage, the save and the skill, and names what stays', () => {
    const r = recalc(brute, {}, { scores: { str: 23 } });
    expect(ids(r)).toEqual(['save', 'skill', 'action:Club:hit', 'action:Club:damage']);
    expect([to(r, 'action:Club:hit'), to(r, 'action:Club:damage'), to(r, 'save')]).toEqual(['+8', '2d8 + 6', 'Strength +8']);
    expect(r.fixed).toContain('Odd Horn');
    const next = applyCreaturePatch(brute, applyChanges({ scores: { str: 23 } }, r.changes));
    expect(tagValue(next.action[0], 'hit')).toBe(8);
  });
  it('a new Constitution moves the hit points by the hit dice', () => {
    expect(recalc(brute, {}, { scores: { con: 18 } }).changes).toMatchObject([{ id: 'hp', to: '76', value: { average: 76, formula: '8d10 + 32' } }]);
  });
  it('a new challenge rating moves the proficiency bonus in every number that has it', () => {
    const r = recalc(caster, {}, { cr: '9' });
    expect([to(r, 'action:Bolt:hit'), to(r, 'skill'), to(r, 'spells')]).toEqual(['+7', 'Arcana +11', 'DC 15']);
  });
  it('nothing changes when the modifier is the same', () => {
    expect(recalc(brute, {}, { scores: { str: 18 } }).changes).toEqual([]);
  });
});

describe('scaleChanges', () => {
  const at = (cr, hp, hit, dmg) => [0, 1, 2].map((i) => ({ name: `M${cr}-${i}`, cr, hp: { average: hp + i }, ac: [12 + Number(cr)], action: [{ name: 'Hit', entries: [`{@atkr m} {@hit ${hit}} {@h}({@damage ${dmg}d8 + 4}) Bludgeoning damage.`] }] }));
  const table = crMedians([...at('2', 60, 6, 2), ...at('6', 140, 9, 4)]);
  it('reads a rating without monsters between its neighbours', () => {
    expect(medianAt(table, '4')).toMatchObject({ hp: 101, ac: 16, hit: 7.5 });
  });
  it('stronger raises the rating, the hit points and the damage, and never lowers a die', () => {
    const r = scaleChanges(brute, {}, '6', table);
    expect(to(r, 'cr')).toBe('6');
    expect(Number(to(r, 'hp'))).toBeGreaterThan(130);
    expect(Number(to(r, 'action:Club:hit'))).toBeGreaterThanOrEqual(8);
    expect(Number(to(r, 'action:Club:damage')[0])).toBeGreaterThan(2);
    const p = applyChanges({}, r.changes);
    expect(applyCreaturePatch(brute, p)).toMatchObject({ cr: '6' });
    expect(brute.hp.average).toBe(68);
  });
});

describe('spell groups', () => {
  it('reads the spells with their uses and writes them back', () => {
    const rows = spellRows(caster.spellcasting[0]);
    expect(rows.map((r) => [r.mode, r.n])).toEqual([['will', 0], ['each', 2]]);
    const next = withSpellRows(caster.spellcasting[0], [...rows, { tag: '{@spell Shield|XPHB}', mode: 'each', n: 1 }]);
    expect(next.daily).toMatchObject({ '2e': ['{@spell Fireball|XPHB}'], '1e': ['{@spell Shield|XPHB}'] });
    expect(spellRows(next)).toHaveLength(3);
  });
  it('changes the DC without touching the original, and a new group has its own numbers', () => {
    const list = withNumbers(caster.spellcasting, 0, { dc: 16 });
    expect(groupNumbers(list, 0).dc).toBe(16);
    expect(groupNumbers(caster.spellcasting, 0).dc).toBe(13);
    expect(groupNumbers([newSpellGroup({ ability: 'wis', dc: 12, hit: 4 })], 0)).toEqual({ dc: 12, hit: 4 });
  });
});

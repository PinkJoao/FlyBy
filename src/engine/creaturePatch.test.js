// =============================================================================
// creaturePatch.test: a edição pontual de um bloco (engine/creaturePatch)
// =============================================================================
// O QUE FAZ
//   Prova os números do topo, tirar e duplicar uma ação, o nome com a recarga, o ataque e a CD
//   mudados, o texto de um traço, o patch vazio, e que o núcleo da criatura lê o bloco mudado.
//
// FUNÇÕES
//   (só os testes)
//
// DECISÕES E ARMADILHAS
//   - O bloco de teste imita a forma do 5etools de 2024 (o Ogre e uma baforada com recarga).
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { applyCreaturePatch, averageOf, isEmptyPatch, patchFor, patchSet, slotsOf, tagValue, withMonsterPatch } from './creaturePatch';
import { creatureStats } from './creature';

const ogre = {
  name: 'Ogre',
  source: 'XMM',
  size: ['L'],
  type: 'giant',
  ac: [11],
  hp: { average: 68, formula: '8d10 + 24' },
  speed: { walk: 40 },
  str: 19, dex: 8, con: 16, int: 5, wis: 7, cha: 7,
  cr: '2',
  trait: [{ name: 'Brute', entries: ['A melee weapon deals one extra die.'] }],
  action: [
    { name: 'Greatclub', entries: ['{@atkr m} {@hit 6}, reach 5 ft. {@h}13 ({@damage 2d8 + 4}) Bludgeoning damage.'] },
    { name: 'Rock Throw {@recharge 5}', entries: ['{@actSave dex} {@dc 13}, each creature in a 10-foot cube. {@actSaveFail} 10 ({@damage 3d6}) Bludgeoning damage.'] },
  ],
};

describe('applyCreaturePatch', () => {
  it('leaves the block alone with an empty patch', () => {
    expect(applyCreaturePatch(ogre, {})).toBe(ogre);
    expect(isEmptyPatch({ items: {}, remove: [] })).toBe(true);
  });

  it('changes the numbers at the top and never the original', () => {
    const p = applyCreaturePatch(ogre, { hp: { average: 90 }, ac: 14, speed: { walk: 30, fly: 60 }, scores: { str: 21 } });
    expect(p).toMatchObject({ hp: { average: 90, formula: '8d10 + 24' }, ac: [14], speed: { walk: 30, fly: 60 }, str: 21 });
    expect(ogre.ac).toEqual([11]);
    const s = creatureStats(p);
    expect(s.hp.value).toBe(90);
    expect(s.ac.value).toBe(14);
    expect(s.mods.str).toBe(5);
  });

  it('a speed of 0 takes the speed away', () => {
    expect(applyCreaturePatch(ogre, { speed: { walk: 0 } }).speed).toEqual({});
  });

  it('removes and duplicates actions by name, and the copy keeps the recharge', () => {
    const patch = { remove: ['action:Greatclub'], duplicate: { 'action:Rock Throw': 1 } };
    const p = applyCreaturePatch(ogre, patch);
    expect(p.action.map((a) => a.name)).toEqual(['Rock Throw {@recharge 5}', 'Rock Throw (2) {@recharge 5}']);
    expect(slotsOf(ogre, 'action', patch).map((s) => [s.id, s.removed])).toEqual([
      ['action:Greatclub', true], ['action:Rock Throw', false], ['action:Rock Throw+1', false],
    ]);
  });

  it('renames keeping the recharge, and changes the hit, the damage and the DC', () => {
    const p = applyCreaturePatch(ogre, {
      items: {
        'action:Greatclub': { name: 'Tree Trunk', hit: 8, damage: '3d8 + 5' },
        'action:Rock Throw': { name: 'Boulder', dc: 15 },
      },
    });
    expect(p.action[0].name).toBe('Tree Trunk');
    expect(tagValue(p.action[0], 'hit')).toBe(8);
    expect(tagValue(p.action[0], 'damage')).toBe('3d8 + 5');
    expect(p.action[1].name).toBe('Boulder {@recharge 5}');
    expect(JSON.stringify(p.action[0].entries)).toContain('18 ({@damage 3d8 + 5})');
    const s = creatureStats(p);
    expect(s.actions[0]).toMatchObject({ attack: { bonus: 8 } });
    expect(s.actions[0].damage[0].formula).toBe('3d8 + 5');
    expect(s.actions[1]).toMatchObject({ recharge: 5, save: { dc: 15 } });
  });

  it('replaces the text of a trait', () => {
    const p = applyCreaturePatch(ogre, { items: { 'trait:Brute': { text: 'Hits like a cart.' } } });
    expect(p.trait[0].entries).toEqual(['Hits like a cart.']);
  });
});

describe('patchSet', () => {
  it('sets, removes and prunes empty branches', () => {
    let p = patchSet({}, ['items', 'action:Greatclub', 'hit'], 8);
    expect(p).toEqual({ items: { 'action:Greatclub': { hit: 8 } } });
    p = patchSet(p, ['items', 'action:Greatclub', 'hit'], undefined);
    expect(p).toEqual({});
  });
});

describe('the patch of a creature in the adventure', () => {
  const adventure = { monsters: [{ name: 'Ogre', source: 'XMM', patch: { ac: 14 } }] };
  it('finds the patch of an NPC and of a monster', () => {
    expect(patchFor({ kind: 'npc', npcId: 'n1' }, adventure, [{ id: 'n1', patch: { ac: 9 } }])).toEqual({ ac: 9 });
    expect(patchFor({ kind: 'monster', ref: { name: 'Ogre', source: 'XMM' } }, adventure)).toEqual({ ac: 14 });
    expect(patchFor({ kind: 'monster', ref: { name: 'Wolf', source: 'XMM' } }, adventure)).toEqual({});
  });
  it('puts a monster in the list with its patch, and an empty patch leaves only the reference', () => {
    expect(withMonsterPatch(adventure, { name: 'Wolf', source: 'XMM' }, { ac: 15 })).toEqual([...adventure.monsters, { name: 'Wolf', source: 'XMM', patch: { ac: 15 } }]);
    expect(withMonsterPatch(adventure, { name: 'Ogre', source: 'XMM' }, {})).toEqual([{ name: 'Ogre', source: 'XMM' }]);
  });
});

describe('averageOf', () => {
  it('reads simple formulas and refuses the rest', () => {
    expect(averageOf('3d8 + 5')).toBe(18);
    expect(averageOf('2d6')).toBe(7);
    expect(averageOf('1d4 - 1')).toBe(1);
    expect(averageOf('2d6 + @mod')).toBeNull();
  });
});

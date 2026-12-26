// =============================================================================
// creaturePatch.test: a edição pontual de um bloco (engine/creaturePatch)
// =============================================================================
// O QUE FAZ
//   Prova os números do topo, tirar e duplicar uma ação, o nome com a recarga, o ataque e a CD
//   mudados, o texto de um traço, o patch vazio, e que o núcleo da criatura lê o bloco mudado; o ND, as
//   salvaguardas, as perícias, as defesas, os sentidos e os idiomas (DDL-0377); a linha criada do zero (DDL-0378).
//
// FUNÇÕES
//   (só os testes)
//
// DECISÕES E ARMADILHAS
//   - O bloco de teste imita a forma do 5etools de 2024 (o Ogre e uma baforada com recarga).
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import {
  CR_STEPS, addLine, dropLine, lineEntries, applyCreaturePatch, averageOf, bonusListText, crOf, defenseNames, isEmptyPatch, parseBonusList, parseList, patchFor,
  patchSet, slotsOf, tagValue, withMonsterPatch, withMonsterFields } from './creaturePatch';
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

describe('the challenge rating, proficiencies, senses and defenses (DDL-0377)', () => {
  const guard = { ...ogre, save: { str: '+6' }, skill: { perception: '+2' }, resist: [{ resist: ['bludgeoning'], note: 'from nonmagical attacks' }], senses: ['darkvision 60 ft.'], passive: 12, languages: ['Giant'] };

  it('changes the CR, and the proficiency bonus and XP follow it', () => {
    const out = applyCreaturePatch(ogre, { cr: '5' });
    expect(crOf(out)).toBe('5');
    expect(creatureStats(out).pb).toBe(3);
    expect(crOf({ cr: { cr: '10', lair: '11' } })).toBe('10');
    expect(CR_STEPS.slice(0, 5)).toEqual(['0', '1/8', '1/4', '1/2', '1']);
  });

  it('replaces the saves and skills, and null takes them all away', () => {
    const out = applyCreaturePatch(guard, { save: { dex: 4, wis: -1 }, skill: null });
    expect(out.save).toEqual({ dex: '+4', wis: '-1' });
    expect(out.skill).toBeUndefined();
    expect(creatureStats(out).saves).toEqual({ dex: '+4', wis: '-1' });
  });

  it('reads what the DM typed, and says what it did not understand', () => {
    expect(parseBonusList('Dex +4, wisdom -1, Luck +2', 'save')).toEqual({ values: { dex: 4, wis: -1 }, unknown: ['Luck +2'] });
    expect(parseBonusList('Sleight of Hand +5; Perception+3', 'skill')).toEqual({ values: { 'sleight of hand': 5, perception: 3 }, unknown: [] });
    expect(bonusListText(guard.save, 'save')).toBe('Strength +6');
    expect(bonusListText({ 'sleight of hand': '+5' }, 'skill')).toBe('Sleight of Hand +5');
    expect(parseList(' Common, Draconic ,, ')).toEqual(['Common', 'Draconic']);
  });

  it('replaces defenses, senses and languages, keeps the null and reads a defense with a note by its types', () => {
    expect(defenseNames(guard, 'resist')).toEqual(['bludgeoning']);
    const out = applyCreaturePatch(guard, { resist: ['fire', 'cold'], conditionImmune: ['poisoned'], senses: null, passive: 15, languages: ['Common'] });
    expect(out).toMatchObject({ resist: ['fire', 'cold'], conditionImmune: ['poisoned'], passive: 15, languages: ['Common'] });
    expect(out.senses).toBeUndefined();
    expect(patchSet({}, ['resist'], null)).toEqual({ resist: null });
    expect(isEmptyPatch({ resist: null })).toBe(false);
    expect(applyCreaturePatch(guard, { resist: null }).resist).toBeUndefined();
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

describe('a line made in the editor (DDL-0378)', () => {
  const stats = creatureStats(ogre);

  it('starts from the creature numbers, in the 2024 shape the action parser reads', () => {
    const patch = addLine({}, 'action', 'Claw', lineEntries('melee', { type: 'slashing', pb: stats.pb, mods: stats.mods }));
    const out = creatureStats(applyCreaturePatch(ogre, patch));
    const claw = out.actions.find((a) => a.name === 'Claw');
    expect(claw.attack).toMatchObject({ bonus: 6, kind: 'melee' });
    expect(claw.damage).toEqual([{ formula: '1d8 + 4', type: 'slashing' }]);
    const save = creatureStats(applyCreaturePatch(ogre, addLine({}, 'action', 'Roar', lineEntries('save', { type: 'thunder', pb: 2, mods: stats.mods })))).actions.find((a) => a.name === 'Roar');
    expect(save.save).toEqual({ ability: 'dex', dc: 14 });
    expect(lineEntries('ranged', { pb: 2, mods: { dex: -1 } })[0]).toContain('{@hit 1}, range 80/320 ft. {@h}3 ({@damage 1d8 - 1}) Bludgeoning damage.');
  });

  it('makes a section the stat block lacks, keeps its id when renamed, and is edited like any line', () => {
    let patch = addLine({}, 'reaction', 'Parry', lineEntries('text'));
    patch = addLine(patch, 'action', 'Claw', lineEntries('melee', { pb: 2, mods: { str: 4 } }));
    expect(patch.added.map((a) => a.key)).toEqual([1, 2]);
    const id = slotsOf(ogre, 'action', patch).find((sl) => sl.added).id;
    expect(id).toBe('action:new#2');
    patch = patchSet(patch, ['items', id], { name: 'Bite', hit: 9 });
    const out = applyCreaturePatch(ogre, patch);
    expect(out.reaction.map((r) => r.name)).toEqual(['Parry']);
    expect(out.action.map((a) => a.name)).toEqual(['Greatclub', 'Rock Throw {@recharge 5}', 'Bite']);
    expect(tagValue(out.action[2], 'hit')).toBe(9);
  });

  it('a deleted line takes its changes, copies and removals with it', () => {
    let patch = addLine({}, 'action', 'Claw', lineEntries('melee', { pb: 2, mods: { str: 4 } }));
    const id = 'action:new#1';
    patch = patchSet(patch, ['items', id], { hit: 9 });
    patch = patchSet(patch, ['duplicate', id], 1);
    patch = patchSet(patch, ['remove'], [`${id}+1`, 'action:Greatclub']);
    expect(dropLine(patch, id)).toEqual({ remove: ['action:Greatclub'] });
  });
});

describe('os campos de um monstro na aventura (DDL-0450)', () => {
  const ref = { name: 'Ogre', source: 'XMM' };
  it('mudar o bloco guarda a imagem, e um monstro só da cena entra na lista', () => {
    const adventure = { monsters: withMonsterFields({ monsters: [] }, ref, { img: 'data:x' }) };
    expect(adventure.monsters).toEqual([{ ...ref, img: 'data:x' }]);
    expect(withMonsterPatch(adventure, ref, { ac: 14 })).toEqual([{ ...ref, img: 'data:x', patch: { ac: 14 } }]);
    expect(withMonsterFields(adventure, ref, { img: null, hideArt: true })).toEqual([{ ...ref, hideArt: true }]);
  });
});

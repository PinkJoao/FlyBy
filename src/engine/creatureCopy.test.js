// =============================================================================
// creatureCopy.test: as linhas levadas de uma criatura a outra, o membro separado do grupo e as criaturas do mestre
// =============================================================================
// O QUE FAZ
//   Prova o engine/creatureCopy (os números de quem recebe, a cena e o histórico com um membro separado) e o schema/ownCreature
//   (o bloco do mestre no bestiário, o que é citado num arquivo, a coerção). Os blocos são escritos aqui.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { convertLine, splitDoc, splitScene } from './creatureCopy';
import { tagValue } from './creaturePatch';
import { memberLabel, sceneGroups } from './sceneState';
import { migrateScene } from '../schema/adventure';
import { adventureFile, creaturesOf } from '../schema/dmFiles';
import { createOwn, isOwn, migrateOwn, ownIdsIn, ownRef, resolveOwn, sourceLabel, withOwn } from '../schema/ownCreature';

const wolf = { name: 'Dire Wolf', source: 'T', type: 'beast', hasToken: true, reprintedAs: ['Dire Wolf|XMM'], ac: [14], hp: { average: 22, formula: '3d10 + 6' }, cr: '1', str: 17, action: [{ name: 'Bite', entries: ['{@atkr m} {@hit 5}, reach 5 ft. {@h}8 ({@damage 1d10 + 3}) Piercing damage. The dire wolf holds on.'] }] };
const from = { mods: { str: 3, dex: 2, con: 2, int: -4, wis: 1, cha: -2 }, pb: 2, caster: null, noun: 'dire wolf' };
const to = { mods: { str: 5, dex: 0, con: 3, int: 0, wis: 0, cha: 0 }, pb: 3, caster: null, noun: 'ogre' };

describe('convertLine', () => {
  it('the attack and the damage take the numbers of who receives it, and the text its name', () => {
    const line = convertLine(wolf.action[0], from, to);
    expect(tagValue(line, 'hit')).toBe(8);
    expect(tagValue(line, 'damage')).toBe('1d10 + 5');
    expect(line.entries[0]).toContain('The ogre holds on.');
    expect(line.name).toBe('Bite');
  });
  it('a number that follows nothing stays as it was, and the recharge goes along', () => {
    const odd = { name: 'Roar {@recharge 5}', entries: ['{@actSave wis} {@dc 21}, one creature.'] };
    expect(convertLine(odd, from, to)).toEqual({ name: 'Roar {@recharge 5}', entries: odd.entries });
  });
});

describe('one of the group becomes another creature', () => {
  const ref = { name: 'Ogre 2', source: 'mine-abc' };
  const scene = migrateScene({ id: 's', adventureId: 'a', participants: [{ kind: 'monster', ref: { name: 'Ogre', source: 'XMM' }, count: 3 }] });
  const group = sceneGroups(scene, null)[0];
  it('the others keep their numbers', () => {
    const next = migrateScene(splitScene(scene, group, 'm:Ogre|XMM#2', ref));
    const [ogres, alone] = sceneGroups(next, null);
    expect(ogres.members).toEqual(['m:Ogre|XMM#1', 'm:Ogre|XMM#3']);
    expect(memberLabel(ogres, 'm:Ogre|XMM#3')).toBe('Ogre 3');
    expect(alone).toMatchObject({ id: 'm:Ogre 2|mine-abc', members: ['m:Ogre 2|mine-abc#1'] });
    const twice = sceneGroups(migrateScene(splitScene(next, ogres, 'm:Ogre|XMM#1', { name: 'Ogre 1', source: 'mine-d' })), null);
    expect(twice[0].members).toEqual(['m:Ogre|XMM#3']);
  });
  it('the history follows the member, and no other', () => {
    const doc = { events: [{ ops: [{ member: 'm:Ogre|XMM#2', amount: 7 }, { member: 'm:Ogre|XMM#20', amount: 1 }], payload: { attackKey: 'm:Ogre|XMM#2|actions:0' } }] };
    const next = splitDoc(doc, 'm:Ogre|XMM#2', 'm:Ogre 2|mine-abc#1');
    expect(next.events[0].ops.map((o) => o.member)).toEqual(['m:Ogre 2|mine-abc#1', 'm:Ogre|XMM#20']);
    expect(next.events[0].payload.attackKey).toBe('m:Ogre 2|mine-abc#1|actions:0');
  });
});

describe('own creatures', () => {
  const item = createOwn({ name: 'Fenris', base: { name: 'Dire Wolf', source: 'T' }, patch: { ac: 16 }, notes: 'Hungry.' });
  it('enters the bestiary as a block of its own, with the token of the book', () => {
    const m = resolveOwn(item, [wolf]);
    expect(m).toMatchObject({ name: 'Fenris', ac: [16], token: { name: 'Dire Wolf', source: 'T' }, own: { notes: 'Hungry.' } });
    expect(isOwn(m.source)).toBe(true);
    expect(sourceLabel(m.source)).toBe('Mine');
    expect(m.reprintedAs).toBeUndefined();
    expect(withOwn([wolf], [item]).map((x) => x.name)).toEqual(['Fenris', 'Dire Wolf']);
    expect(withOwn([], [item])).toEqual([]);
  });
  it('a file carries the ones it cites, with no text of the book', () => {
    const file = adventureFile({ monsters: [ownRef(item)] }, [], [], [], [item]);
    expect(ownIdsIn(file.adventure)).toEqual([item.id]);
    expect(creaturesOf(JSON.parse(JSON.stringify(file)))).toEqual([item]);
    expect(JSON.stringify(file)).not.toContain('Piercing');
    expect(migrateOwn({ id: 'x' })).toBeNull();
  });
});

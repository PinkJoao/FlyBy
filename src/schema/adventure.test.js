// =============================================================================
// adventure.test: testes do schema do lado do mestre
// =============================================================================
// O QUE FAZ
//   As fábricas e as migrações da aventura, do NPC e da cena (schema/adventure.js).
// -----------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import {
  createAdventure, migrateAdventure, createNpc, migrateNpc, createScene, migrateScene, createPlayer, partyLevels, adventureFile, copyAdventureFile,
  blankNpcBlock, attitudeOf, withAttitude, talkOf, createSecret, secretOf, createHazard, hazardOf,
} from './adventure';
import { creatureStats } from '../engine/creature';

describe('adventure schema', () => {
  it('creates an empty adventure with ISO dates', () => {
    const a = createAdventure({ name: 'Lost Mine' });
    expect(a.name).toBe('Lost Mine');
    expect(Number.isNaN(Date.parse(a.createdAt))).toBe(false);
  });

  it('migrates a partial adventure from another device without breaking', () => {
    const a = migrateAdventure({ id: 'x', name: 'A', characterIds: ['c1'] });
    expect(a.id).toBe('x');
    expect(a.notes).toBe('');
    expect(a.cover).toBeNull();
    expect(a.characterIds).toBeUndefined();
  });

  it('migrates garbage into a valid adventure', () => {
    const a = migrateAdventure(null);
    expect(typeof a.id).toBe('string');
    expect(a.name).toBe('');
  });

  it('keeps an NPC either a creature or a character, never both', () => {
    expect(createNpc('a', { creature: { name: 'Goblin', source: 'XMM' }, characterId: 'c1' }).creature).toBeNull();
    const n = migrateNpc({ adventureId: 'a', creature: { name: 'Goblin', source: 'XMM' }, patch: [1] });
    expect(n.creature).toEqual({ name: 'Goblin', source: 'XMM' });
    expect(n.patch).toEqual({});
    expect(migrateNpc({ adventureId: 'a', characterId: 'c1', creature: { name: 'Goblin' } }).creature).toBeNull();
  });

  it('keeps the own stat block of a blank NPC, and only when it has no bestiary creature (DDL-0377)', () => {
    const blank = createNpc('a', { name: 'Mira', block: blankNpcBlock('Mira') });
    expect(blank.block).toMatchObject({ name: 'Mira', source: 'Custom', ac: [10], cr: '0' });
    expect(blank.block.action[0].entries[0]).toContain('{@hit 2}');
    expect(migrateNpc(blank).block).toEqual(blank.block);
    expect(createNpc('a', { creature: { name: 'Goblin', source: 'XMM' }, block: blankNpcBlock() }).block).toBeNull();
    expect(migrateNpc({ adventureId: 'a', block: [1] }).block).toBeNull();
    const stats = creatureStats(blank.block);
    expect(stats.ac.value).toBe(10);
    expect(stats.actions[0]).toMatchObject({ attack: { bonus: 2 } });
    expect(stats.actions[0].damage[0]).toMatchObject({ formula: '1d6' });
  });

  it('drops invalid participants and items of a scene', () => {
    const s = migrateScene({
      adventureId: 'a',
      participants: [
        { kind: 'monster', ref: { name: 'Goblin', source: 'XMM' }, count: '3' },
        { kind: 'monster', ref: { name: 'Orc' }, count: 0 },
        { kind: 'character', ref: 'c1' },
        { kind: 'npc', ref: '' },
        { kind: 'dragon', ref: 'x' },
      ],
      items: [{ name: 'Potion of Healing', quantity: 2 }, { name: '' }],
      images: ['data:x', 5],
    });
    expect(s.participants).toEqual([
      { kind: 'monster', ref: { name: 'Goblin', source: 'XMM' }, count: 3 },
      { kind: 'monster', ref: { name: 'Orc', source: '' }, count: 1 },
      { kind: 'character', ref: 'c1' },
    ]);
    expect(s.items).toEqual([{ name: 'Potion of Healing', source: '', quantity: 2, givenTo: null }]);
    expect(s.images).toEqual(['data:x']);
  });

  it('keeps the attitude of a participant only when it is not the default of its kind (DDL-0397)', () => {
    const s = migrateScene({
      adventureId: 'a',
      participants: [
        { kind: 'monster', ref: { name: 'Bandit', source: 'XMM' }, count: 1, attitude: 'indifferent' },
        { kind: 'monster', ref: { name: 'Goblin', source: 'XMM' }, count: 1, attitude: 'hostile' },
        { kind: 'npc', ref: 'n1', attitude: 'friendly' },
        { kind: 'npc', ref: 'n2', attitude: 'grumpy' },
      ],
    });
    expect(s.participants.map((p) => p.attitude)).toEqual(['indifferent', undefined, 'friendly', undefined]);
    expect(s.participants.map(attitudeOf)).toEqual(['indifferent', 'hostile', 'friendly', 'indifferent']);
    expect(withAttitude(s.participants[2], 'indifferent')).toEqual({ kind: 'npc', ref: 'n1' });
  });

  it('keeps what a participant wants, knows and offers, only when written (DDL-0398)', () => {
    const s = migrateScene({ adventureId: 'a', participants: [{ kind: 'npc', ref: 'n1', wants: 'Quiet streets', knows: '  ', offers: 3 }] });
    expect(s.participants[0]).toEqual({ kind: 'npc', ref: 'n1', wants: 'Quiet streets' });
    expect(talkOf(s.participants[0])).toEqual({ wants: 'Quiet streets' });
  });

  it('keeps the secrets of a scene, coerced, with both ways stored (DDL-0399)', () => {
    expect(createScene('a').secrets).toEqual([]);
    expect(createSecret({ text: 'Forged' })).toMatchObject({ text: 'Forged', way: 'check', skill: 'Investigation', dc: 15, passive: false, from: null });
    const s = migrateScene({ secrets: [{ id: 'x', text: 'Runes', way: 'person', skill: 'Arcana', dc: '99', passive: 'yes', from: 'n:a' }, null, { text: 'Bare', dc: -2 }] });
    expect(s.secrets[0]).toEqual({ id: 'x', text: 'Runes', way: 'person', skill: 'Arcana', dc: 40, passive: false, from: 'n:a' });
    expect(s.secrets[1]).toMatchObject({ text: 'Bare', way: 'check', skill: 'Investigation', dc: 15 });
    expect(s.secrets[1].id).toBeTruthy();
    expect(secretOf('nope')).toBeNull();
  });

  it('keeps the hazards of a scene, coerced (DDL-0400)', () => {
    expect(createScene('a').hazards).toEqual([]);
    expect(createHazard()).toMatchObject({ kind: 'trap', ref: null, spot: { skill: 'Perception', dc: 15 }, disarm: null, save: null, damage: [] });
    expect(createHazard({ ref: { name: 'Thin Ice', source: 'XDMG' }, kind: 'hazard' }).spot).toBeNull();
    const s = migrateScene({ hazards: [
      { id: 'h', kind: 'weird', ref: { name: 'Hidden Pit', source: 'XDMG' }, spot: { skill: 'Investigation', dc: '15' }, save: { ability: '' }, damage: [{ formula: ' 1d6 ', type: 'Bludgeoning' }, { formula: '' }] },
      null,
    ] });
    expect(s.hazards).toEqual([{ id: 'h', kind: 'trap', name: 'Hidden Pit', text: '', ref: { name: 'Hidden Pit', source: 'XDMG' }, spot: { skill: 'Investigation', dc: 15 }, disarm: null, save: null, damage: [{ formula: '1d6', type: 'bludgeoning' }] }]);
    expect(hazardOf(3)).toBeNull();
  });

  it('creates a scene in the given order', () => {
    expect(createScene('a', { name: 'Ambush', order: 2 })).toMatchObject({ adventureId: 'a', name: 'Ambush', order: 2 });
  });


  it('keeps only the name and level of a player', () => {
    const a = migrateAdventure({ party: [{ id: 'p', name: 'Kira', level: 25, ac: 16, notes: 'x' }, null, { name: 'Bo', level: '0' }] });
    expect(a.party).toEqual([{ id: 'p', name: 'Kira', level: 20 }, { id: a.party[1].id, name: 'Bo', level: 1 }]);
    expect(createPlayer({ name: 'Theren', level: 5 })).toMatchObject({ name: 'Theren', level: 5 });
  });

  it('describes the party levels', () => {
    expect(partyLevels([])).toBe('');
    expect(partyLevels([{ level: 5 }, { level: 5 }])).toBe('level 5');
    expect(partyLevels([{ level: 4 }, { level: 6 }])).toBe('levels 4-6');
  });

  it('keeps the patch of a chosen monster, and drops a patch that is not an object', () => {
    const a = migrateAdventure({ monsters: [{ name: 'Ogre', source: 'XMM', patch: { ac: 14 } }, { name: 'Wolf', source: 'XMM', patch: [1] }] });
    expect(a.monsters).toEqual([{ name: 'Ogre', source: 'XMM', patch: { ac: 14 } }, { name: 'Wolf', source: 'XMM' }]);
  });

  it('keeps the world, images and chosen monsters', () => {
    const a = migrateAdventure({ world: 'A coast', images: ['u', 3], monsters: [{ name: 'Ogre', source: 'XMM' }, { source: 'X' }] });
    expect(a.world).toBe('A coast');
    expect(a.images).toEqual(['u']);
    expect(a.monsters).toEqual([{ name: 'Ogre', source: 'XMM' }]);
  });

  it('marks a scene as played only with true', () => {
    expect(migrateScene({ played: 'yes' }).played).toBe(false);
    expect(migrateScene({ played: true }).played).toBe(true);
  });

  it('copies an adventure file with new ids and remapped NPCs', () => {
    const adv = createAdventure({ name: 'Keep' });
    const npc = createNpc(adv.id, { name: 'Sildar' });
    const scene = { ...createScene(adv.id, { name: 'Cave' }), participants: [{ kind: 'npc', ref: npc.id }, { kind: 'npc', ref: 'gone' }, { kind: 'monster', ref: { name: 'Ogre', source: 'XMM' }, count: 2 }] };
    const copy = copyAdventureFile(adventureFile(adv, [scene], [npc]));
    expect(copy.adventure.id).not.toBe(adv.id);
    expect(copy.adventure.name).toBe('Keep');
    expect(copy.npcs[0].adventureId).toBe(copy.adventure.id);
    expect(copy.scenes[0].adventureId).toBe(copy.adventure.id);
    expect(copy.scenes[0].participants).toEqual([{ kind: 'npc', ref: copy.npcs[0].id }, { kind: 'monster', ref: { name: 'Ogre', source: 'XMM' }, count: 2 }]);
  });

  it('remaps who tells a secret, and drops an NPC that did not come (DDL-0399)', () => {
    const adv = createAdventure({ name: 'Keep' });
    const npc = createNpc(adv.id, { name: 'Sildar' });
    const secrets = [`n:${npc.id}`, 'n:gone', 'm:Ogre|XMM'].map((from) => ({ ...createSecret({ way: 'person' }), from }));
    const copy = copyAdventureFile(adventureFile(adv, [{ ...createScene(adv.id), secrets }], [npc]));
    expect(copy.scenes[0].secrets.map((x) => x.from)).toEqual([`n:${copy.npcs[0].id}`, null, 'm:Ogre|XMM']);
  });

  it('carries the history of the scenes with the new scene and NPC ids (DDL-0380)', () => {
    const adv = createAdventure({ name: 'Keep' });
    const npc = createNpc(adv.id, { name: 'Sildar' });
    const scene = { ...createScene(adv.id, { name: 'Cave' }), participants: [{ kind: 'npc', ref: npc.id }] };
    const key = `n:${npc.id}#1`;
    const play = { sceneId: scene.id, version: 1, baseline: { members: {}, initiative: {}, combat: { on: false } }, cursor: 1,
      events: [{ id: 'e1', kind: 'damage', label: 'Sildar takes damage', ops: [{ op: 'hp', member: key, damage: 3 }], payload: { targets: [key] } }] };
    const orphan = { ...play, sceneId: 'gone' };
    const copy = copyAdventureFile(adventureFile(adv, [scene], [npc], [play, orphan]));
    expect(copy.plays).toHaveLength(1);
    const moved = `n:${copy.npcs[0].id}#1`;
    expect(copy.plays[0].sceneId).toBe(copy.scenes[0].id);
    expect(copy.plays[0].events[0].ops[0].member).toBe(moved);
    expect(copy.plays[0].events[0].payload.targets).toEqual([moved]);
    expect(adventureFile(adv, [scene], [npc]).plays).toBeUndefined();
    expect(copyAdventureFile(adventureFile(adv, [scene], [npc])).plays).toEqual([]);
  });

  it('refuses a file that is not an adventure', () => {
    expect(() => copyAdventureFile({ type: 'character' })).toThrow();
  });
});

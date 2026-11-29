// =============================================================================
// adventure.test: testes do schema do lado do mestre
// =============================================================================
// O QUE FAZ
//   As fábricas e as migrações da aventura, do NPC e da cena (schema/adventure.js).
// -----------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import {
  createAdventure, migrateAdventure, createNpc, migrateNpc, createScene, migrateScene, adventureCharacterIds,
} from './adventure';

describe('adventure schema', () => {
  it('creates an empty adventure with ISO dates', () => {
    const a = createAdventure({ name: 'Lost Mine' });
    expect(a.name).toBe('Lost Mine');
    expect(a.characterIds).toEqual([]);
    expect(Number.isNaN(Date.parse(a.createdAt))).toBe(false);
  });

  it('migrates a partial adventure from another device without breaking', () => {
    const a = migrateAdventure({ id: 'x', name: 'A', characterIds: ['c1', 'c1', 3, '', 'c2'] });
    expect(a.id).toBe('x');
    expect(a.notes).toBe('');
    expect(a.cover).toBeNull();
    expect(a.characterIds).toEqual(['c1', 'c2']);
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

  it('creates a scene in the given order', () => {
    expect(createScene('a', { name: 'Ambush', order: 2 })).toMatchObject({ adventureId: 'a', name: 'Ambush', order: 2 });
  });

  it('collects the characters any adventure points at', () => {
    const ids = adventureCharacterIds([{ characterIds: ['a', 'b'] }, { characterIds: ['b', 'c'] }, {}]);
    expect([...ids].sort()).toEqual(['a', 'b', 'c']);
  });
});

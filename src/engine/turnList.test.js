// =============================================================================
// turnList.test: a ordem e os números da lista do turno
// =============================================================================
// O QUE FAZ
//   Confere que as armas vêm primeiro e tiram o Attack das básicas, que as magias e as features dizem o que resta, e que uma lista longa de magias
//   fica nos truques.
//
// FUNÇÕES
//   spell(name, level, extra), basic(name), ctx(spells): uma magia, uma ação básica e o contexto de um personagem com uma espada.
// -----------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import { turnList } from './turnList';

const sword = { key: 'weapon:s', name: 'Shortsword', kind: 'weapon', range: 'melee', damage: { dice: '1d6', bonus: 3 } };
const spell = (name, level, extra = {}) => ({ origin: { key: 'wiz' }, spell: { key: name, name, level, time: 'action', ...extra } });
const basic = (name) => ({ kind: 'basic', key: name, name, available: true, item: { name, costs: [{ cost: 'action' }] } });
const catalog = { features: [], resources: [{ key: 'slot:1', kind: 'slot', level: 1, max: 4 }, { key: 'pool:wind', max: 2 }] };
const wind = { kind: 'feature', key: 'w', name: 'Second Wind', available: true, action: { pool: null }, activity: { consumes: [{ key: 'pool:wind', amount: 1 }] } };
const ctx = (spells) => ({ attacks: [sword], melee: [sword], light: [], spells });

describe('a lista do turno', () => {
  const choices = { basics: [basic('Attack'), basic('Magic'), basic('Dodge')], features: [wind] };
  const state = { spent: { 'slot:1': 3 }, conditions: {} };

  it('a arma primeiro, sem o Attack nas básicas', () => {
    const r = turnList('action', choices, ctx([spell('Shield', 1, { time: 'reaction' }), spell('Magic Missile', 1), spell('Light', 0)]), catalog, state);
    expect(r.attacks.map((a) => [a.shown.name, a.from.name])).toEqual([['Shortsword', 'Attack']]);
    expect(r.basics.map((b) => b.name)).toEqual(['Magic', 'Dodge']);
    expect(r.spells.map((s) => s.spell.name)).toEqual(['Light', 'Magic Missile']);
    expect(r.spells[0].left).toBe(null);
    expect(r.spells[1].left).toBe('1/4');
    expect(r.features[0].left).toBe('2/2');
    expect(r.moreSpells).toBe(0);
  });

  it('com muitas magias, só os truques e quantas são', () => {
    const many = [spell('Light', 0), ...Array.from({ length: 10 }, (_, i) => spell(`S${i}`, 1))];
    const r = turnList('action', choices, ctx(many), catalog, state);
    expect(r.spells.map((s) => s.spell.name)).toEqual(['Light']);
    expect(r.moreSpells).toBe(11);
  });
});

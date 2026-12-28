// =============================================================================
// situation.test: o que o estado do alvo muda no ataque
// =============================================================================
// O QUE FAZ
//   Confere as condições, a cobertura e a distância na vantagem de um ataque, e o acerto que vira crítico.
//
// FUNÇÕES
//   at(key, conditions, guards): um alvo. mode(targets, keys, melee): o que o ataque ganha contra os alvos escolhidos.
//
// DECISÕES E ARMADILHAS
//   - Os números são os do texto da regra.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { applyEffects, effectsByAim } from './playEffects';
import { coverPart, guardsOf, landed, rangeEdges, readGuards, targetEdges } from './situation';
import { strikeOutcome } from './strikes';
import { startCombatEvent } from './sceneState';
import { tableFor } from './sessionTable';

const at = (key, conditions = [], guards = []) => ({ key, name: key, conditions, guards });
const mode = (targets, keys, melee) => {
  const a = applyEffects(effectsByAim(targetEdges(targets, { melee }), { targets }, keys));
  return [a.advantage, a.disadvantage, a.near];
};

describe('situation', () => {
  it('o Prone ajuda de perto e atrapalha de longe', () => {
    const list = [at('a', ['Prone'])];
    expect(mode(list, ['a'], true)).toEqual([1, 0, false]);
    expect(mode(list, ['a'], false)).toEqual([0, 1, false]);
  });

  it('Paralyzed e Unconscious: Advantage, e de perto o acerto é crítico', () => {
    expect(mode([at('a', ['Paralyzed'])], ['a'], true)).toEqual([1, 0, true]);
    expect(mode([at('a', ['Paralyzed'])], ['a'], false)).toEqual([1, 0, false]);
    expect(targetEdges([at('a', ['Unconscious'])], { melee: true }).map((e) => e.source).sort()).toEqual(['Prone', 'Unconscious']);
  });

  it('vale só contra o alvo escolhido, e com vários só quando vale em todos', () => {
    const list = [at('a', ['Restrained']), at('b'), at('c', ['Restrained'])];
    expect(mode(list, ['b'], true)).toEqual([0, 0, false]);
    expect(mode(list, [], true)).toEqual([0, 0, false]);
    expect(mode(list, ['a', 'c'], true)).toEqual([1, 0, false]);
    expect(mode(list, ['a', 'b'], true)).toEqual([0, 0, false]);
    expect(effectsByAim(targetEdges(list), null, [])).toEqual([]);
  });

  it('Dodge e Reckless Attack viajam pelo nome, e nada de fora entra', () => {
    expect(guardsOf([{ label: 'Dodge' }, { label: 'Rage' }, { label: 'Dodge' }])).toEqual(['Dodge']);
    expect(readGuards(['Dodge', 'constructor', 7, '<b>'])).toEqual(['Dodge']);
    expect(mode([at('a', [], ['Dodge'])], ['a'], true)).toEqual([0, 1, false]);
    expect(mode([at('a', [], ['Reckless Attack'])], ['a'], true)).toEqual([1, 0, false]);
  });

  it('o tiro oferece o inimigo perto e o alcance longo; o golpe não', () => {
    expect(rangeEdges({ kind: 'weapon', range: 'ranged', distance: '80/320' }).map((e) => e.label)).toEqual(['An enemy within 5 feet of you', 'Farther than 80 feet']);
    expect(rangeEdges({ kind: 'spell', range: null })).toHaveLength(1);
    expect(rangeEdges({ kind: 'weapon', range: 'melee' })).toEqual([]);
    expect(rangeEdges({ kind: 'spell', touch: true })).toEqual([]);
  });

  it('a cobertura soma na CA, e o crítico de perto só vale num acerto', () => {
    expect(strikeOutcome({ total: 15 }, 14)).toBe('hit');
    expect(strikeOutcome({ total: 15, cover: 'half' }, 14)).toBe('miss');
    expect(strikeOutcome({ total: 15, near: true }, 14)).toBe('crit');
    expect(strikeOutcome({ total: 15, near: true }, 20)).toBe('miss');
    expect(strikeOutcome({ total: 15 }, null)).toBe(null);
    expect(landed('miss', true)).toBe('miss');
    expect(coverPart('three').formula).toBe(5);
    expect(coverPart('total')).toBe(null);
  });

  it('quem foi pego de surpresa rola a iniciativa com Disadvantage', () => {
    const rolls = [18, 3, 18, 3];
    const event = startCombatEvent({ state: { members: {}, initiative: {}, combat: {} }, groups: [{ id: 'g', name: 'Ogre', kind: 'monster', members: ['g'] }, { id: 'p', name: 'Aria', kind: 'player', members: [] }], bonus: {}, surprised: ['g', 'p'], rng: () => rolls.shift() });
    expect(event.ops.filter((o) => o.op === 'initiative').map((o) => o.value)).toEqual([3, 3]);
    expect(event.payload.lines).toContain('Surprised: Ogre, Aria');
    const table = { rows: [], init: {} };
    expect(tableFor(table, 'x', 'id', [], true)).toMatchObject({ asked: 'id!', surprised: true });
    expect(tableFor(table, 'x', 'id')).not.toHaveProperty('surprised');
  });
});

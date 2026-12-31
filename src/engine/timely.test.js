// =============================================================================
// timely.test: os avisos na hora certa
// =============================================================================
// O QUE FAZ
//   Confere o que a ficha lembra pelo histórico: o espaço já gasto no turno, o Sneak Attack que vem ligado, o alvo do golpe e a passiva da mesa; e o
//   dano que perde o que uma reação rolou.
//
// FUNÇÕES
//   ev(kind, payload, label), por dentro: um evento curto. docOf(...events): um histórico.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { hitRiders, letdown, passiveNote, ridesHit, slotSpent, sneakEffects, sneakOn, struckLast } from './timely';
import { effectiveSpeed } from './playEffects';
import { applyOp, emptyPlayState } from './playState';
import { SOLO, soloClock } from './until';
import { nextCuts } from './playHealth';

const ev = (kind, payload = {}, label = kind) => ({ kind, payload, label });
const docOf = (...events) => ({ events, cursor: events.length });
const ROUND = ev('combat', { round: 2 });

describe('o que o turno já gastou', () => {
  const cast = ev('cast', { slotted: true }, 'Bless');

  it('o espaço vale até a vez voltar; reação e truque não contam', () => {
    expect(slotSpent(docOf(ROUND, cast))).toBe('Bless');
    expect(slotSpent(docOf(cast, ROUND))).toBeNull();
    expect(slotSpent(docOf(ROUND, ev('cast', { slotted: true, reaction: true }, 'Shield')))).toBeNull();
    expect(slotSpent(docOf(ROUND, ev('cast', { slotted: false }, 'Fire Bolt')))).toBeNull();
    expect(slotSpent({ events: [ROUND, cast], cursor: 1 })).toBeNull();
  });

  it('o Sneak Attack liga com vantagem, uma vez por turno, na arma certa', () => {
    const rapier = { properties: ['F'], range: 'melee' };
    const used = ev('damageRoll', { effects: ['Sneak Attack'] });
    expect(sneakOn({ attack: rapier, mode: 'advantage', doc: docOf(ROUND) })).toBe(true);
    expect(sneakOn({ attack: { properties: [], range: 'ranged' }, mode: 'advantage', doc: docOf(ROUND) })).toBe(true);
    expect(sneakOn({ attack: rapier, mode: 'normal', doc: docOf(ROUND) })).toBe(false);
    expect(sneakOn({ attack: { properties: ['H'], range: 'melee' }, mode: 'advantage', doc: docOf(ROUND) })).toBe(false);
    expect(sneakOn({ attack: rapier, mode: 'advantage', doc: docOf(ROUND, used) })).toBe(false);
    expect(sneakOn({ attack: rapier, mode: 'advantage', doc: docOf(used, ROUND) })).toBe(true);
    const list = [{ label: 'Sneak Attack', part: {} }, { label: 'Rage', part: {} }];
    expect(sneakEffects(list, true).map((e) => !!e.defaultOn)).toEqual([true, false]);
    expect(sneakEffects(list, false)).toBe(list);
  });
});

describe('o golpe de onde a feature vem', () => {
  it('lê o alvo do último ataque do turno', () => {
    expect(struckLast(docOf(ROUND, ev('attack', { at: [{ key: 'a' }] }), ev('attack', { at: [{ key: 'b' }] })))).toEqual(['b']);
    expect(struckLast(docOf(ev('attack', { at: [{ key: 'a' }] }), ROUND))).toEqual([]);
  });

  it('lê do texto se ela vem de um golpe', () => {
    expect(ridesHit(['Once per turn when you hit a creature with a Monk weapon, you can attempt a stunning strike.'])).toBe(true);
    expect(ridesHit(['As a Magic action, each creature in a 30-foot Emanation makes a save.'])).toBe(false);
  });
});

describe('a passiva da mesa', () => {
  const players = [{ name: 'Pim', id: 1 }, { name: 'Osric', id: 2 }, { name: 'Ada', id: 3 }];
  const vitalsOf = (p) => ({ 1: { passives: { prc: 16 } }, 2: { passives: { prc: 11 } } })[p.id];

  it('diz quem nota, ou que ninguém ligado nota', () => {
    expect(passiveNote(players, vitalsOf, 'Perception', 14)).toBe('Notices it: Pim (16).');
    expect(passiveNote(players, vitalsOf, 'Perception', 18)).toBe('Nobody linked has it: Pim 16, Osric 11.');
    expect(passiveNote([players[2]], vitalsOf, 'Perception', 10)).toBe('');
  });
});

describe('o próximo dano', () => {
  it('perde o que foi rolado e depois cai pela metade', () => {
    const state = { modifiers: [{ id: 'u', label: 'Uncanny Dodge', halveNext: true }, { id: 'd', label: 'Deflect Attacks', reduceNext: 4 }] };
    expect(nextCuts(state, 15)).toEqual({ left: 5, cuts: [{ id: 'd', label: 'Deflect Attacks', amount: 4 }, { id: 'u', label: 'Uncanny Dodge', amount: 6 }] });
    expect(nextCuts(state, 0)).toEqual({ left: 0, cuts: [] });
  });
});

describe('o fim do Haste', () => {
  const state = { ...emptyPlayState(), modifiers: [{ id: 'h', label: 'Haste', letdown: true }], combat: { round: 2, used: {} } };
  const end = ev('modifier', {}, 'Haste ends');
  end.ops = [{ op: 'modifier', remove: 'h' }];
  const over = (event, clock = soloClock(state.combat)) => letdown({ state, event, clock, you: SOLO });

  it('deixa Incapacitated e parado até o fim da próxima vez', () => {
    const after = over(end).ops.reduce(applyOp, state);
    expect(after.conditions.incapacitated).toBe(1);
    expect(after.until.incapacitated).toBeTruthy();
    expect(effectiveSpeed({ stats: { speed: 30 }, features: [] }, after)).toBe(0);
  });

  it('não vale fora do combate, nem quando é o combate que acaba, nem para outro efeito', () => {
    expect(over(end, null)).toBe(end);
    const done = { ...end, ops: [...end.ops, { op: 'combat', value: null }] };
    expect(over(done)).toBe(done);
    const other = { ...end, ops: [{ op: 'modifier', remove: 'x' }] };
    expect(over(other)).toBe(other);
  });
});

describe('o que o golpe ainda permite', () => {
  const stun = { name: 'Stunning Strike', entries: ['Once per turn when you hit a creature with a Monk weapon or an Unarmed Strike, you can expend 1 Focus Point. The target must make a Constitution saving throw.'] };
  const palm = { name: 'Open Hand Technique', entries: ['Whenever you hit a creature with an attack granted by your Flurry of Blows, you can impose one of the following effects on that target.'] };
  const topple = { id: 't', name: 'Topple', save: { ability: 'dex' }, activation: { type: 'none' } };
  const catalog = {
    rollData: { prof: 3, 'abilities.wis.mod': 3 },
    resources: [{ key: 'pool:monks-focus', kind: 'pool', item: "Monk's Focus", name: "Monk's Focus", max: 5 }],
    featureList: [stun, palm],
    actions: [{ key: 'palm', name: palm.name, activities: [{ id: 'a', name: 'Addle', activation: { type: 'none' } }, topple] }],
  };
  const fist = { kind: 'unarmed', martialArts: true };
  const hit = { ...ev('attack'), id: 'h1' };
  const names = (doc, attack = fist, state = emptyPlayState()) => hitRiders({ catalog, state, doc, event: hit, attack }).map((r) => r.name);

  it('Stunning Strike uma vez por turno, com Focus, e na arma certa', () => {
    expect(names(docOf(ROUND, hit))).toEqual(['Stunning Strike']);
    expect(hitRiders({ catalog, state: emptyPlayState(), doc: docOf(ROUND, hit), event: hit, attack: fist })[0].cost).toBe("1 Monk's Focus");
    expect(names(docOf(ROUND, ev('use', {}, 'Stunning Strike'), hit))).toEqual([]);
    expect(names(docOf(ROUND, hit), { kind: 'weapon' })).toEqual([]);
    expect(names(docOf(ROUND, hit), { kind: 'spell' })).toEqual([]);
    expect(names(docOf(ROUND, hit), fist, { ...emptyPlayState(), spent: { 'pool:monks-focus': 5 } })).toEqual([]);
  });

  it('a Open Hand Technique só depois do Flurry, uma por golpe', () => {
    const flurry = ev('use', {}, 'Flurry of Blows');
    expect(names(docOf(ROUND, flurry, hit))).toEqual(['Stunning Strike', 'Topple']);
    expect(names(docOf(ROUND, flurry, ev('use', {}, 'Open Hand Technique: Topple'), hit))).toEqual(['Stunning Strike', 'Topple']);
    expect(names(docOf(ROUND, flurry, hit, ev('use', {}, 'Open Hand Technique: Topple')))).toEqual(['Stunning Strike']);
  });
});

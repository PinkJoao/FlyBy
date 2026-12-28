// =============================================================================
// mastery.test: as masteries que mudam alguém, da ficha ao mestre
// =============================================================================
// O QUE FAZ
//   Confere o que cada mastery vira: o Vex na ficha, o dano do Graze, o efeito do Sap e do Slow, a salvaguarda do Topple, com o prazo do
//   texto; a salvaguarda da garra do ghoul; e o que o relógio da cena desfaz.
//
// FUNÇÕES
//   hit(...): um acerto com a propriedade. attack(mastery): um ataque de Força 18. clock: a ordem do teste. scene(ops): o estado da cena depois das operações.
//
// DECISÕES E ARMADILHAS
//   - O texto do ghoul é o do SRD.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { grazeEvent, masteryEffects, masteryOf, masteryRider, readMastery, vexOps } from './mastery';
import { makeModifier } from './playEffects';
import { damageLines } from './sessionAct';
import { applySceneOp, emptySceneState, hurtEvent, memberOf, nextTurnEvent, playerResultEvent, testEvent } from './sceneState';
import { riderOf } from './strikes';

const catalog = { rollData: { abilities: { str: { mod: 4 } } }, stats: { profBonus: 3 } };
const attack = (mastery) => ({ key: 'item:1', name: 'Greatsword', mastery, ability: 'str', damage: { types: ['slashing'] } });
const clock = { keys: ['p1', 'g|1'], turn: 'p1', round: 2 };
const scene = (ops, from = emptySceneState()) => ops.reduce(applySceneOp, from);
const ogre = { member: 'g|1', key: 'g|1', name: 'Ogre', max: 60, ac: 11 };
const hit = (effects) => playerResultEvent({ state: emptySceneState(), player: 'Ana', playerId: 'p1', what: 'Mace', mode: 'attack', targets: [ogre], damage: [{ amount: 5, type: 'bludgeoning' }], outcomes: { 'g|1': { hit: 'hit' } }, effects: effects.map((e) => ({ ...e, modifier: makeModifier(e.modifier) })), clock });

describe('o que a mastery faz', () => {
  it('só as que mudam alguém, com a conta', () => {
    expect(masteryOf(attack('Topple'), catalog)).toEqual({ id: 'topple', dc: 15 });
    expect(masteryOf(attack('Graze'), catalog)).toEqual({ id: 'graze', amount: 4, type: 'slashing' });
    expect(masteryOf(attack('Cleave'), catalog)).toBeNull();
    expect(masteryRider({ id: 'topple', dc: 15 })).toMatchObject({ ability: 'con', dc: 15, conditions: ['Prone'] });
    expect(readMastery({ id: 'topple', dc: 999 })).toBeNull();
  });

  it('o Vex marca o alvo até o fim da próxima vez de quem bateu', () => {
    const [{ add }] = vexOps({ state: {}, clock, you: 'p1', target: { key: 'g|1', name: 'Ogre' } });
    expect(add).toMatchObject({ once: true, mark: { key: 'g|1' }, until: { key: 'p1', when: 'end', round: 3 } });
  });

  it('o Graze dá o modificador, sem dado', () => {
    const e = grazeEvent({ attack: attack('Graze'), mastery: masteryOf(attack('Graze'), catalog) });
    expect(damageLines(e)).toEqual([{ amount: 4, type: 'slashing' }]);
  });
});

describe('na cena do mestre', () => {
  it('o Sap vale para um ataque só', () => {
    const state = scene(hit(masteryEffects({ id: 'sap' })).ops);
    const { modifiers } = memberOf(state, 'g|1');
    expect(modifiers).toMatchObject([{ label: 'Sap', until: { key: 'p1', when: 'start', round: 3 } }]);
    const swing = testEvent({ label: 'Greatclub', bonus: 6, kind: 'attack', modifiers, payload: { member: 'g|1' } });
    expect(swing.payload.mode).toBe('disadvantage');
    expect(memberOf(scene(swing.ops, state), 'g|1').modifiers).toEqual([]);
  });

  it('o Slow acaba no começo da próxima vez de quem bateu', () => {
    const order = [{ id: 'p1', kind: 'player', name: 'Ana', members: [] }, { id: 'g', kind: 'monster', name: 'Ogre', members: ['g|1'], max: 60 }];
    let state = scene([{ op: 'initiative', group: 'p1', value: 20 }, { op: 'initiative', group: 'g', value: 10 }, { op: 'combat', on: true, round: 2, turn: 'p1' }, ...hit(masteryEffects({ id: 'slow' })).ops]);
    const step = () => { state = scene(nextTurnEvent({ state, groups: order, statsOf: () => ({ traits: [], actions: [], reactions: [], legendaryActions: 0 }), maxOf: () => 60 }).ops, state); };
    step();
    expect(state.combat.turn).toBe('g');
    expect(Object.values(state.members).flatMap((m) => m.modifiers ?? [])).toHaveLength(1);
    step();
    expect(state.combat).toMatchObject({ turn: 'p1', round: 3 });
    expect(Object.values(state.members).flatMap((m) => m.modifiers ?? [])).toHaveLength(0);
  });

  it('o dano acorda quem dormia', () => {
    const state = scene([{ op: 'effect', member: 'g|1', name: 'Turn Undead', on: true, modifier: { label: 'Turn Undead', endsOnDamage: true, conditions: ['Frightened'] } }, { op: 'condition', member: 'g|1', name: 'Frightened', on: true }]);
    const after = memberOf(scene(hurtEvent({ state, targets: [ogre], amount: 3 }).ops, state), 'g|1');
    expect(after).toMatchObject({ conditions: [], modifiers: [] });
  });
});

describe('a salvaguarda do golpe de um monstro', () => {
  it('a garra do ghoul: Paralyzed até o fim da próxima vez do alvo', () => {
    const claw = { attack: { bonus: 4 }, save: { ability: 'constitution', dc: 10 }, text: ['If the target is a creature that isn\'t an Undead or elf, it is subjected to the following effect. {@actSave con} {@dc 10}. {@actSaveFail} The target has the {@condition Paralyzed|XPHB} condition until the end of its next turn.'] };
    expect(riderOf(claw, 'Ghoul')).toMatchObject({ ability: 'con', dc: 10, conditions: ['Paralyzed'], time: { whose: 'target', when: 'end' } });
  });
});

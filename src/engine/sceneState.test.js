// =============================================================================
// sceneState.test: o jogo da cena do mestre (engine/sceneState)
// =============================================================================
// O QUE FAZ
//   Prova o redutor, os grupos do elenco, a ordem de iniciativa, as condições na rolagem, o dano com
//   defesas e temporário, o começo do turno (recarga e lendárias) e o fim do combate.
//
// FUNÇÕES
//   apply(state, event): aplica um evento; rngOf(values): dados fixos.
//
// DECISÕES E ARMADILHAS
//   - Os dados vêm do sequenceRng do dice.js, para o número ser o do teste.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { sequenceRng } from './dice';
import { recordEvent, undoEvent } from './playState';
import {
  applySceneEvent, conditionRoll, createSceneDoc, currentSceneState, defensesOf, emptySceneState, endCombatEvent,
  healEvent, hurtEvent, initiativeOrder, markEvent, memberView, nextTurnEvent, normalizeSceneDoc, playerNoteEvent,
  rechargeEvent, sceneGroups, startCombatEvent, testEvent, spendEvent, damageRollEvent, memberRollEffects,
} from './sceneState';
import { applyEffects } from './playEffects';

const apply = (state, event) => applySceneEvent(state, event);
const rngOf = (values) => sequenceRng(values);

const adventure = { party: [{ id: 'a', name: 'Aria', level: 3 }, { id: 'b', name: 'Bram', level: 3 }] };
const npcs = [{ id: 'x', name: 'Mira', creature: { name: 'Guard', source: 'XMM' } }];
const scene = {
  participants: [
    { kind: 'monster', ref: { name: 'Ogre', source: 'XMM' }, count: 2 },
    { kind: 'npc', ref: 'x' },
  ],
};

describe('sceneGroups', () => {
  it('makes one group per player, NPC and monster, with a member per copy', () => {
    const groups = sceneGroups(scene, adventure, npcs);
    expect(groups.map((g) => g.id)).toEqual(['p:a', 'p:b', 'm:Ogre|XMM', 'n:x']);
    expect(groups[2].members).toEqual(['m:Ogre|XMM#1', 'm:Ogre|XMM#2']);
    expect(groups[3]).toMatchObject({ kind: 'npc', name: 'Mira', members: ['n:x#1'] });
    expect(groups[0].members).toEqual([]);
  });
});

describe('hit points', () => {
  it('temporary hit points take the damage first, then the hit points', () => {
    let s = emptySceneState();
    s = apply(s, healEvent({ state: s, member: 'o', name: 'Ogre', max: 59, kind: 'temp', amount: 5 }));
    s = apply(s, hurtEvent({ state: s, targets: [{ member: 'o', name: 'Ogre', max: 59 }], amount: 12 }));
    expect(memberView(s, 'o', 59)).toMatchObject({ current: 52, temp: 0 });
  });

  it('applies the defenses of each target and stops at 0', () => {
    let s = emptySceneState();
    const event = hurtEvent({
      state: s,
      targets: [
        { member: 'a', name: 'Fire elemental', max: 10, defenses: { immune: ['fire'] } },
        { member: 'b', name: 'Ogre', max: 10, defenses: {} },
      ],
      amount: 14,
      type: 'fire',
    });
    s = apply(s, event);
    expect(memberView(s, 'a', 10).current).toBe(10);
    expect(memberView(s, 'b', 10)).toMatchObject({ current: 0, down: true });
    expect(event.payload.lines[0]).toContain('immune');
  });

  it('heals up to the maximum and saves for half', () => {
    let s = emptySceneState();
    s = apply(s, hurtEvent({ state: s, targets: [{ member: 'o', name: 'Ogre', max: 20 }], amount: 9, save: 'saved' }));
    expect(memberView(s, 'o', 20).current).toBe(16);
    const heal = healEvent({ state: s, member: 'o', name: 'Ogre', max: 20, kind: 'heal', amount: 10 });
    expect(heal.payload).toMatchObject({ healed: 4, from: 16, to: 20 });
  });
});

describe('defensesOf', () => {
  it('reads plain and conditional defenses as lists of types', () => {
    const d = defensesOf({ defenses: { resist: ['cold', { resist: ['bludgeoning', 'piercing'], note: 'from nonmagical attacks' }], immune: ['Fire'], vulnerable: [] } });
    expect(d).toEqual({ resist: ['cold', 'bludgeoning', 'piercing'], immune: ['fire'], vulnerable: [] });
  });
});

describe('conditions on rolls', () => {
  it('poisoned gives disadvantage on attacks and checks; paralyzed fails Dexterity saves', () => {
    expect(conditionRoll(['Poisoned'], { kind: 'attack' })).toMatchObject({ disadvantage: 1, labels: ['Poisoned'] });
    expect(conditionRoll(['Paralyzed'], { kind: 'save', ability: 'dex' }).autoFail).toBe(true);
    expect(conditionRoll(['Paralyzed'], { kind: 'initiative' }).disadvantage).toBe(1);
  });

  it('an attack while poisoned rolls two d20 and keeps the lower', () => {
    const e = testEvent({ label: 'Ogre: Greatclub', bonus: 6, kind: 'attack', conditions: ['Poisoned'], rng: rngOf([15, 4]) });
    expect(e.kind).toBe('attack');
    expect(e.rolls).toMatchObject({ mode: 'disadvantage', natural: 4, total: 10 });
    expect(e.payload.effects).toEqual(['Poisoned']);
  });

  it('takes the roll dialog: advantage cancels the condition, the free bonus adds, the unticked condition does not count', () => {
    const effects = memberRollEffects(['Poisoned'], { kind: 'attack' });
    expect(effects).toEqual([expect.objectContaining({ id: 'cond:poisoned:attack', dis: 1, defaultOn: true })]);
    const both = testEvent({ label: 'Ogre: Greatclub', bonus: 6, kind: 'attack', conditions: ['Poisoned'], options: { mode: 'advantage', bonus: '2', applied: applyEffects(effects) }, rng: rngOf([15, 4]) });
    expect(both.rolls).toMatchObject({ mode: 'normal', natural: 15, total: 23 });
    const off = testEvent({ label: 'Ogre: Greatclub', bonus: 6, kind: 'attack', conditions: ['Poisoned'], options: { mode: 'advantage', applied: applyEffects(effects, []) }, rng: rngOf([4, 15]) });
    expect(off.rolls).toMatchObject({ mode: 'advantage', natural: 15, total: 21 });
    expect(off.payload.effects).toEqual([]);
  });

  it('keeps dice rolled at the table, so the roll does not animate', () => {
    const e = testEvent({ label: 'Ogre: Strength save', bonus: 4, kind: 'save', ability: 'str', options: { manual: [17] } });
    expect(e.rolls).toMatchObject({ natural: 17, total: 21, physical: true });
  });

  it('rolls damage with the free bonus and the critical from the dialog', () => {
    const e = damageRollEvent({ label: 'Ogre: Greatclub damage', damage: [{ formula: '2d8+4', type: 'bludgeoning' }], critical: true, options: { bonus: '1' }, rng: rngOf([1, 2, 3, 4]) });
    expect(e.rolls.total).toBe(1 + 2 + 3 + 4 + 4 + 1);
    expect(e.payload.critical).toBe(true);
  });
});

describe('marks and uses', () => {
  it('puts and takes conditions and effects', () => {
    let s = emptySceneState();
    s = apply(s, markEvent({ member: 'o', name: 'Ogre', what: 'condition', mark: 'Prone', on: true }));
    s = apply(s, markEvent({ member: 'o', name: 'Ogre', what: 'effect', mark: 'Bane', on: true }));
    expect(memberView(s, 'o', 10)).toMatchObject({ conditions: ['Prone'], effects: ['Bane'] });
    s = apply(s, markEvent({ member: 'o', name: 'Ogre', what: 'condition', mark: 'Prone', on: false }));
    expect(memberView(s, 'o', 10).conditions).toEqual([]);
  });

  it('spends a recharge and gets it back on the number', () => {
    const action = { name: 'Fire Breath', recharge: 5, damage: [] };
    let s = emptySceneState();
    s = apply(s, spendEvent({ member: 'd', name: 'Dragon', action, section: 'actions', index: 2 }));
    expect(memberView(s, 'd', 10).spent).toEqual({ 'recharge:actions:2': 1 });
    s = apply(s, rechargeEvent({ member: 'd', name: 'Dragon', action, key: 'recharge:actions:2', rng: rngOf([4]) }));
    expect(memberView(s, 'd', 10).spent).toEqual({ 'recharge:actions:2': 1 });
    s = apply(s, rechargeEvent({ member: 'd', name: 'Dragon', action, key: 'recharge:actions:2', rng: rngOf([5]) }));
    expect(memberView(s, 'd', 10).spent).toEqual({});
  });
});

describe('combat', () => {
  const groups = sceneGroups(scene, adventure, npcs);
  const bonus = { 'm:Ogre|XMM': -1, 'n:x': 1 };

  it('rolls one initiative per group, takes the players numbers, and starts with the highest', () => {
    let s = emptySceneState();
    const e = startCombatEvent({ state: s, groups, bonus, players: { 'p:a': 17, 'p:b': null }, rng: rngOf([9, 12, 10]) });
    s = apply(s, e);
    expect(s.initiative).toEqual({ 'p:a': 17, 'p:b': 9, 'm:Ogre|XMM': 11, 'n:x': 11 });
    expect(initiativeOrder(s, groups, bonus).map((g) => g.id)).toEqual(['p:a', 'n:x', 'm:Ogre|XMM', 'p:b']);
    expect(s.combat).toEqual({ on: true, round: 1, turn: 'p:a' });
  });

  it('the start of a monster turn rolls its recharges and gives back its legendary actions', () => {
    const stats = { actions: [{ name: 'Fire Breath', recharge: 5 }], legendaryActions: 3 };
    let s = emptySceneState();
    s = apply(s, startCombatEvent({ state: s, groups, bonus, players: { 'p:a': 20, 'p:b': 2 }, rng: rngOf([15, 1]) }));
    s = apply(s, spendEvent({ member: 'm:Ogre|XMM#1', name: 'Ogre 1', action: stats.actions[0], section: 'actions', index: 0 }));
    s = apply(s, { ops: [{ op: 'spend', member: 'm:Ogre|XMM#1', key: 'legendary', amount: 2 }] });
    const turn = nextTurnEvent({ state: s, groups, bonus, statsOf: () => stats, maxOf: () => 59, rng: rngOf([6]) });
    expect(turn.label).toBe("Ogre's turn");
    s = apply(s, turn);
    expect(s.combat.turn).toBe('m:Ogre|XMM');
    expect(memberView(s, 'm:Ogre|XMM#1', 59).spent).toEqual({});
    expect(turn.payload.lines).toContain('Ogre 1: Fire Breath recharged (6)');
  });

  it('wraps to a new round and ends combat forgetting the initiative', () => {
    let s = emptySceneState();
    s = apply(s, startCombatEvent({ state: s, groups: groups.slice(0, 2), players: { 'p:a': 10, 'p:b': 5 } }));
    s = apply(s, nextTurnEvent({ state: s, groups: groups.slice(0, 2), statsOf: () => null, maxOf: () => 0 }));
    s = apply(s, nextTurnEvent({ state: s, groups: groups.slice(0, 2), statsOf: () => null, maxOf: () => 0 }));
    expect(s.combat).toEqual({ on: true, round: 2, turn: 'p:a' });
    s = apply(s, endCombatEvent({ state: s }));
    expect(s.initiative).toEqual({});
    expect(s.combat.on).toBe(false);
  });
});

describe('player notes', () => {
  it('logs what a player did and, with apply, takes the hit points of the monster', () => {
    let s = emptySceneState();
    const e = playerNoteEvent({
      state: s, player: 'Aria', what: 'Attack', text: 'Longsword', amount: 8, type: 'slashing', apply: true,
      targets: [{ member: 'm:Ogre|XMM#1', name: 'Ogre 1', max: 59 }, { name: 'Bram' }],
    });
    s = apply(s, e);
    expect(memberView(s, 'm:Ogre|XMM#1', 59).current).toBe(51);
    expect(e.payload.lines).toEqual(['Longsword', 'Targets: Ogre 1, Bram', '8 slashing damage', 'Ogre 1: 8 damage, 59 to 51 HP']);
  });
});

describe('the document', () => {
  it('records, undoes and normalizes', () => {
    let doc = createSceneDoc('s1');
    doc = recordEvent(doc, markEvent({ member: 'o', name: 'Ogre', what: 'condition', mark: 'Prone', on: true })).doc;
    expect(memberView(currentSceneState(doc), 'o', 1).conditions).toEqual(['Prone']);
    doc = undoEvent(doc).doc;
    expect(memberView(currentSceneState(doc), 'o', 1).conditions).toEqual([]);
    const back = normalizeSceneDoc({ events: doc.events, cursor: 99 }, 's1');
    expect(back.cursor).toBe(1);
    expect(normalizeSceneDoc(null, 's2')).toEqual(createSceneDoc('s2'));
  });
});

// =============================================================================
// sceneMove.test: o movimento de um monstro na vez dele, o voltar uma vez e a vez de cada membro
// =============================================================================
// O QUE FAZ
//   Joga um combate curto pelos eventos de verdade e confere o Move e o Dash do monstro (os pés no membro, o que sobra,
//   o Dash marcando a ação, a vez seguinte dele devolvendo tudo), o previousTurnEvent (a vez e a rodada de antes, nada
//   na rodada 1 do primeiro, e o marcador de gasto que não renova com a volta) e a vez de cada membro de um grupo (o Next
//   turn passa ao membro seguinte, pula o caído, volta a ele, e o gasto renova só na vez do próprio membro).
//
// FUNÇÕES
//   run(...steps): aplica cada passo (uma função do estado que devolve o evento) e devolve o estado e o documento.
//   start, next, back, move(feet, dash): os passos (o começo, o Next turn, voltar uma vez, o Move ou o Dash do Ogre).
//   pair(...steps): o mesmo run sobre um grupo de dois Ogres (startPair, nextPair, backPair).
//
// DECISÕES E ARMADILHAS
//   - O Ogre (1 membro, deslocamento 40) age primeiro pela iniciativa fixa, depois a Aria; o statsOf é null, como um
//     bloco que a fonte atual não tem: a volta do movimento não depende dele.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { sequenceRng } from './dice';
import {
  applySceneEvent, splitEvent, turnMemberOf, creatureMoveEvent, creatureStandEvent, markEvent, emptySceneState, memberMoveLeft, memberOf, nextTurnEvent, previousTurnEvent, sceneGroups,
  initiativeOrder, startCombatEvent, testEvent, turnEconomy, turnSlots,
} from './sceneState';

const adventure = { party: [{ id: 'a', name: 'Aria', level: 3 }] };
const groups = sceneGroups({ participants: [{ kind: 'monster', ref: { name: 'Ogre', source: 'XMM' }, count: 1 }] }, adventure, []);
const OGRE = 'm:Ogre|XMM#1';
const OGRE_GROUP = groups.find((g) => g.kind !== 'player').id;
const ARIA = 'p:a';

/** Aplica cada passo (estado -> evento) e devolve o estado e o documento. */
function run(...steps) {
  let state = emptySceneState();
  const events = [];
  for (const step of steps) {
    const e = step(state);
    if (!e) continue;
    events.push(e);
    state = applySceneEvent(state, e);
  }
  return { state, doc: { events, cursor: events.length } };
}

const start = (state) => startCombatEvent({ state, groups, players: { [ARIA]: 5 }, rng: sequenceRng([18]) });
const next = (state) => nextTurnEvent({ state, groups, statsOf: () => null, maxOf: () => 59, rng: sequenceRng([1]) });
const back = (state) => previousTurnEvent({ state, groups });
const move = (feet, dash = false) => (state) => creatureMoveEvent({ state, member: OGRE, name: 'Ogre', feet, speed: 40, dash });

describe('creatureMoveEvent', () => {
  it('keeps the feet on the member and says what is left', () => {
    const { state, doc } = run(start, move(15));
    expect(memberOf(state, OGRE).spent.move).toBe(15);
    expect(memberMoveLeft(memberOf(state, OGRE), 40)).toBe(25);
    expect(doc.events[1].kind).toBe('move');
    expect(doc.events[1].payload).toMatchObject({ member: OGRE, moved: 15, left: 25 });
  });

  it('stands up: the Prone ends and half the speed is spent', () => {
    const { state, doc } = run(start, (s) => markEvent({ state: s, member: OGRE, name: 'Ogre', what: 'condition', mark: 'Prone', on: true }), (s) => creatureStandEvent({ state: s, member: OGRE, name: 'Ogre', feet: 20, speed: 40 }));
    expect(memberOf(state, OGRE).conditions).toEqual([]);
    expect(memberMoveLeft(memberOf(state, OGRE), 40)).toBe(20);
    expect(doc.events[2].label).toBe('Ogre: stood up');
  });

  it('adds one more speed with the Dash, and the Dash marks the action', () => {
    const { state, doc } = run(start, move(15), move(30, true));
    expect(memberMoveLeft(memberOf(state, OGRE), 40)).toBe(35);
    expect(doc.events[2].label).toBe('Ogre: Dash, 30 ft');
    expect(turnEconomy(doc, groups)[OGRE]).toEqual({ action: true, bonus: false, reaction: false });
  });

  it('gives the movement back on the next turn of the creature, not on the turn of another', () => {
    const mid = run(start, move(20, true), next);
    expect(memberOf(mid.state, OGRE).spent.move).toBe(20);
    const after = run(start, move(20, true), next, next);
    expect(after.state.combat.turn).toBe(OGRE_GROUP);
    expect(memberOf(after.state, OGRE).spent).toEqual({});
  });
});

describe('previousTurnEvent', () => {
  it('has nowhere to go on the first turn of round 1', () => {
    expect(back(run(start).state)).toBeNull();
  });

  it('goes back one place in the order, and to the last one of the round before', () => {
    const one = run(start, next, back);
    expect(one.state.combat).toMatchObject({ round: 1, turn: OGRE_GROUP });
    expect(one.doc.events[2].label).toMatch(/^Back to Ogre/);
    const two = run(start, next, next, back);
    expect(two.state.combat).toMatchObject({ round: 1, turn: ARIA });
  });

  it('does not renew the economy of whoever acts again', () => {
    const attack = () => testEvent({ label: 'Ogre: Greatclub', bonus: 6, kind: 'attack', payload: { attackKey: `${OGRE}|actions:0` }, rng: sequenceRng([12]) });
    const { doc } = run(start, attack, next, back);
    expect(turnEconomy(doc, groups)[OGRE]).toEqual({ action: true, bonus: false, reaction: false });
  });
});

const pairGroups = sceneGroups({ participants: [{ kind: 'monster', ref: { name: 'Ogre', source: 'XMM' }, count: 2 }] }, adventure, []);
const OGRES = pairGroups.find((g) => g.kind !== 'player');
const [O1, O2] = OGRES.members;
const startPair = (state) => startCombatEvent({ state, groups: pairGroups, players: { [ARIA]: 5 }, rng: sequenceRng([18]) });
const nextPair = (state) => nextTurnEvent({ state, groups: pairGroups, statsOf: () => null, maxOf: () => 59, rng: sequenceRng([1]) });
const backPair = (state) => previousTurnEvent({ state, groups: pairGroups, maxOf: () => 59 });

/** O run sobre um grupo de dois Ogres. */
function pair(...steps) {
  let state = emptySceneState();
  const events = [];
  for (const step of steps) {
    const e = step(state);
    if (!e) continue;
    events.push(e);
    state = applySceneEvent(state, e);
  }
  return { state, doc: { events, cursor: events.length } };
}

describe('the turn of each member of a group', () => {
  it('starts on the first member and passes to the next of the group before the next place', () => {
    const one = pair(startPair);
    expect(one.state.combat).toMatchObject({ turn: OGRES.id, member: O1 });
    expect(one.doc.events[0].payload.lines).toContain('First: Ogre 1');
    const two = pair(startPair, nextPair);
    expect(two.state.combat).toMatchObject({ round: 1, turn: OGRES.id, member: O2 });
    expect(two.doc.events[1].label).toBe("Ogre 2's turn");
    const three = pair(startPair, nextPair, nextPair);
    expect(three.state.combat).toMatchObject({ round: 1, turn: ARIA, member: null });
    const four = pair(startPair, nextPair, nextPair, nextPair);
    expect(four.state.combat).toMatchObject({ round: 2, turn: OGRES.id, member: O1 });
  });

  it('skips a member that is down, and goes back one member at a time', () => {
    const down = () => ({ kind: 'hp', ops: [{ op: 'hp', member: O2, damage: 59 }], payload: {} });
    const skipped = pair(startPair, down, nextPair);
    expect(skipped.state.combat).toMatchObject({ turn: ARIA });
    const back = pair(startPair, nextPair, backPair);
    expect(back.state.combat).toMatchObject({ round: 1, turn: OGRES.id, member: O1 });
    const wrap = pair(startPair, nextPair, nextPair, nextPair, backPair);
    expect(wrap.state.combat).toMatchObject({ round: 1, turn: ARIA });
  });

  it('a fallen group has no turn, unless its text counts on one at 0 HP', () => {
    const fall = (m) => () => ({ kind: 'hp', ops: [{ op: 'hp', member: m, damage: 59 }], payload: {} });
    const { state } = pair(startPair, nextPair, nextPair, fall(O1), fall(O2));
    const order = initiativeOrder(state, pairGroups);
    expect(turnSlots(state, order, () => 59).map((s) => s.unit.id)).toEqual([ARIA]);
    const troll = order.map((u) => (u.id === OGRES.id ? { ...u, stats: { traits: [{ name: 'Regeneration', entries: ["The troll dies only if it starts its turn with 0 {@variantrule Hit Points|XPHB} and doesn't regenerate."] }] } } : u));
    expect(turnSlots(state, troll, () => 59)).toHaveLength(3);
  });

  it('renews the economy of a member only on its own turn', () => {
    const attack = (m) => () => testEvent({ label: 'Ogre: Greatclub', bonus: 6, kind: 'attack', payload: { attackKey: `${m}|actions:0` }, rng: sequenceRng([12]) });
    const { doc } = pair(startPair, attack(O1), nextPair, attack(O2));
    const now = turnEconomy(doc, pairGroups);
    expect(now[O1]).toEqual({ action: true, bonus: false, reaction: false });
    expect(now[O2]).toEqual({ action: true, bonus: false, reaction: false });
    const later = turnEconomy(pair(startPair, attack(O1), nextPair, attack(O2), nextPair, nextPair).doc, pairGroups);
    expect(later[O1]).toBeUndefined();
    expect(later[O2]).toEqual({ action: true, bonus: false, reaction: false });
  });

  it('keeps the turn on a member that takes its own initiative on its turn', () => {
    const { state } = pair(startPair, (s) => splitEvent({ state: s, group: OGRES, member: O1, bonus: 0, rng: sequenceRng([3]) }));
    expect(state.combat).toMatchObject({ turn: O1, member: O1 });
    expect(turnMemberOf(state, { ...OGRES, members: [O2] })).toBe(O2);
  });
});

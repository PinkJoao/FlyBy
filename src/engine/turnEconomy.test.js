// =============================================================================
// turnEconomy.test: o marcador de ação, ação bônus e reação do combate (turnEconomy, economyOf; DDL-0413)
// =============================================================================
// O QUE FAZ
//   Joga um combate curto pelos eventos de verdade (o começo, a vez de cada um, os ataques do monstro por seção, o ataque
//   de oportunidade, a magia, o turno do jogador) e confere o que cada ator gastou desde a vez dele: o que renova na vez
//   nova, o que fica até ela, o card de dano que segue o ataque, o desfazer, o fim do combate.
//
// FUNÇÕES
//   play(events): o documento com os eventos em ordem e o cursor no fim.
//   run(...steps): aplica cada passo (uma função do estado que devolve o evento) e devolve o documento.
//   start, next, attack(section, i), damage(section, i), ariaTurn(economy): os passos (o começo do combate, o Next turn, o
//     ataque e o dano do Ogre por seção da chave, o turno da Aria com o gasto).
//
// DECISÕES E ARMADILHAS
//   - Os grupos vêm do sceneGroups e a iniciativa é rolada com dados fixos: o Ogre (1 membro) age primeiro, depois a Aria.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { sequenceRng } from './dice';
import {
  applySceneEvent, castSpellEvent, damageRollEvent, economyOf, emptySceneState, endCombatEvent, nextTurnEvent,
  playerResultEvent, reactionOp, sceneGroups, spendEvent, startCombatEvent, testEvent, turnEconomy,
} from './sceneState';

const adventure = { party: [{ id: 'a', name: 'Aria', level: 3 }] };
const groups = sceneGroups({ participants: [{ kind: 'monster', ref: { name: 'Ogre', source: 'XMM' }, count: 1 }] }, adventure, []);
const OGRE = 'm:Ogre|XMM#1';
const ARIA = 'p:a';

/** O documento com os eventos em ordem e o cursor no fim. */
const play = (events) => ({ events, cursor: events.length });

/** Aplica cada passo (estado -> evento) e devolve o documento. */
function run(...steps) {
  let state = emptySceneState();
  const events = [];
  for (const step of steps) {
    const e = step(state);
    if (!e) continue;
    events.push(e);
    state = applySceneEvent(state, e);
  }
  return play(events);
}

const start = (state) => startCombatEvent({ state, groups, players: { [ARIA]: 5 }, rng: sequenceRng([18]) });
const next = (state) => nextTurnEvent({ state, groups, statsOf: () => null, maxOf: () => 59, rng: sequenceRng([1]) });
const attack = (section, i = 0, extra = {}) => () => testEvent({ label: 'Ogre: Greatclub', bonus: 6, kind: 'attack', payload: { attackKey: `${OGRE}|${section}:${i}` }, rng: sequenceRng([12]), ...extra });
const damage = (section, i = 0) => () => damageRollEvent({ label: 'Ogre: Greatclub damage', damage: [{ formula: '2d8+4', type: 'bludgeoning' }], payload: { attackKey: `${OGRE}|${section}:${i}`, member: OGRE }, rng: sequenceRng([3, 4]) });
const ariaTurn = (economy) => (state) => playerResultEvent({ state, player: 'Aria', playerId: ARIA, mode: 'damage', targets: [{ member: OGRE, name: 'Ogre', max: 59 }], damage: [{ amount: 4 }], economy });

describe('turnEconomy (DDL-0413)', () => {
  it('is empty out of combat', () => {
    expect(turnEconomy(run(attack('actions')), groups)).toEqual({});
  });

  it('marks the action, the bonus action and the reaction of a monster by the section of the line', () => {
    const doc = run(start, attack('actions'), damage('actions'), attack('bonus'), () => spendEvent({ member: OGRE, name: 'Ogre', action: { name: 'Parry' }, section: 'reactions', index: 0, reaction: true }));
    expect(turnEconomy(doc, groups)[OGRE]).toEqual({ action: true, bonus: true, reaction: true });
  });

  it('reads an opportunity attack as the reaction, and its damage too, not as the action', () => {
    const doc = run(start, next, () => testEvent({ label: 'Opportunity attack: Greatclub', bonus: 6, kind: 'attack', payload: { attackKey: `${OGRE}|actions:0` }, ops: [reactionOp(OGRE)], rng: sequenceRng([12]) }), damage('actions'));
    expect(turnEconomy(doc, groups)[OGRE]).toEqual({ action: false, bonus: false, reaction: true });
  });

  it('marks the economy the player turn records, and nothing for a free action', () => {
    expect(turnEconomy(run(start, next, ariaTurn('bonus')), groups)[ARIA]).toEqual({ action: false, bonus: true, reaction: false });
    expect(turnEconomy(run(start, next, ariaTurn('free')), groups)[ARIA]).toBeUndefined();
  });

  it('renews on the actor own turn and keeps what was spent until then', () => {
    const doc = run(start, attack('actions'), next, ariaTurn('action'), attack('reactions'));
    const now = turnEconomy(doc, groups);
    expect(now[OGRE]).toEqual({ action: true, bonus: false, reaction: true });
    expect(now[ARIA]).toEqual({ action: true, bonus: false, reaction: false });
    const later = turnEconomy(run(start, attack('actions'), next, ariaTurn('action'), attack('reactions'), next), groups);
    expect(later[OGRE]).toBeUndefined();
    expect(later[ARIA]).toEqual({ action: true, bonus: false, reaction: false });
  });

  it('follows the cursor (undo) and forgets everything when the combat ends', () => {
    const doc = run(start, attack('actions'));
    expect(turnEconomy({ ...doc, cursor: 1 }, groups)).toEqual({});
    expect(turnEconomy(run(start, attack('actions'), (state) => endCombatEvent({ state })), groups)).toEqual({});
  });

  it('reads the cost of a spell, and a legendary one marks nothing', () => {
    const row = { name: 'Misty Step', use: null, action: null };
    const bonus = (state) => castSpellEvent({ state, member: OGRE, name: 'Ogre', group: { name: 'Spellcasting', cost: 'bonus', index: 0 }, row, index: 0 });
    const legendary = (state) => castSpellEvent({ state, member: OGRE, name: 'Ogre', group: { name: 'Legendary', cost: 'legendary', index: 1 }, row: { ...row, use: { legendary: 1 } }, index: 0 });
    expect(turnEconomy(run(start, bonus), groups)[OGRE]).toEqual({ action: false, bonus: true, reaction: false });
    expect(turnEconomy(run(start, legendary), groups)[OGRE]).toBeUndefined();
  });
});

describe('economyOf (DDL-0413)', () => {
  it('reads an old cast card by its lines, and a trait use as nothing', () => {
    expect(economyOf({ kind: 'cast', payload: { member: OGRE, lines: ['Reaction'] }, ops: [] })).toEqual([{ actor: OGRE, kind: 'reaction' }]);
    expect(economyOf({ kind: 'use', payload: { member: OGRE, actionKey: 'traits:0' }, ops: [] })).toEqual([]);
  });

  it('turns the player name of an old logged card into the player id, as an action', () => {
    expect(economyOf({ kind: 'note', payload: { logged: true, player: 'Aria' }, ops: [] }, groups)).toEqual([{ actor: ARIA, kind: 'action' }]);
  });
});

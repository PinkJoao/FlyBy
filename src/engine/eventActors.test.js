// =============================================================================
// eventActors.test: de quem é cada card da cena (eventActors, eventAbout; DDL-0409)
// =============================================================================
// O QUE FAZ
//   Prova o ator de cada tipo de card do jogo do mestre: as rolagens e o dano de um membro, as marcas, o turno do jogador
//   (quem age, os alvos, os jogadores alvo), a Influence, a iniciativa; os cards da cena e o "Combat starts" sem ninguém;
//   o rótulo só quando o card não grava o ator (os antigos); e o foco por grupo ou por membro.
//
// FUNÇÕES
//   actors(event): o eventActors do card sobre os grupos do teste, em ordem.
//
// DECISÕES E ARMADILHAS
//   - Os grupos são os do sceneGroups (os ids que a página de combate usa), não montados à mão.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { sequenceRng } from './dice';
import {
  clockEvent, damageRollEvent, emptySceneState, eventAbout, eventActors, healEvent, hurtEvent, influenceEvent, legendaryEvent,
  markEvent, playerInitiativeEvent, playerNoteEvent, playerResultEvent, rechargeEvent, sceneConditionEvent, sceneGroups,
  secretEvent, spendEvent, startCombatEvent, testEvent,
} from './sceneState';

const adventure = { party: [{ id: 'a', name: 'Aria', level: 3 }, { id: 'b', name: 'Bram', level: 3 }] };
const npcs = [{ id: 'x', name: 'Mira', creature: { name: 'Guard', source: 'XMM' } }];
const groups = sceneGroups({
  participants: [{ kind: 'monster', ref: { name: 'Ogre', source: 'XMM' }, count: 2 }, { kind: 'npc', ref: 'x' }],
}, adventure, npcs);
const OGRE1 = 'm:Ogre|XMM#1';
const OGRE2 = 'm:Ogre|XMM#2';
const ogres = groups.find((g) => g.id === 'm:Ogre|XMM');
const state = emptySceneState();
const actors = (e) => eventActors(e, groups).sort();

describe('eventActors (DDL-0409)', () => {
  it('reads the member of a roll, an old attack card by its attack key, and a damage roll', () => {
    expect(actors(testEvent({ label: 'Ogre 1: Strength save', bonus: 4, kind: 'save', payload: { member: OGRE1 }, rng: sequenceRng([10]) }))).toEqual([OGRE1]);
    expect(actors(testEvent({ label: 'Ogre 2: Greatclub', bonus: 6, kind: 'attack', payload: { attackKey: `${OGRE2}|actions:0` }, rng: sequenceRng([10]) }))).toEqual([OGRE2]);
    expect(actors(damageRollEvent({ label: 'Ogre 1: Greatclub damage', damage: [{ formula: '2d8+4', type: 'bludgeoning' }], payload: { member: OGRE1 }, rng: sequenceRng([3, 4]) }))).toEqual([OGRE1]);
  });

  it('reads the members of the ops: damage, healing, a mark, a use, the legendary actions, a failed recharge', () => {
    expect(actors(hurtEvent({ state, targets: [{ member: OGRE1, name: 'Ogre 1', max: 68 }, { member: OGRE2, name: 'Ogre 2', max: 68 }], amount: 5 }))).toEqual([OGRE1, OGRE2]);
    expect(actors(healEvent({ state, member: 'n:x#1', name: 'Mira', max: 30, kind: 'heal', amount: 3 }))).toEqual(['n:x#1']);
    expect(actors(markEvent({ member: OGRE2, name: 'Ogre 2', what: 'condition', mark: 'Prone', on: true }))).toEqual([OGRE2]);
    expect(actors(spendEvent({ member: OGRE1, name: 'Ogre 1', action: { name: 'Roar', perDay: 1 }, section: 'actions', index: 1 }))).toEqual([OGRE1]);
    expect(actors(legendaryEvent({ member: OGRE1, name: 'Ogre 1', mode: 'spend' }))).toEqual([OGRE1]);
    expect(actors(rechargeEvent({ member: OGRE1, name: 'Ogre 1', action: { name: 'Breath', recharge: 6 }, key: 'recharge:actions:2', rng: sequenceRng([2]) }))).toEqual([OGRE1]);
  });

  it('reads who acts and who is hit in a player turn: the player by name or id, the creatures and the players hit', () => {
    const note = playerNoteEvent({ state, player: 'Aria', what: 'Attack', targets: [{ member: OGRE1, name: 'Ogre 1', max: 68 }, { key: 'p:b', name: 'Bram' }], amount: 4, apply: true });
    expect(actors(note)).toEqual([OGRE1, 'p:a', 'p:b']);
    const result = playerResultEvent({ state, player: 'Bram', playerId: 'p:b', mode: 'damage', targets: [{ member: OGRE2, name: 'Ogre 2', max: 68 }], damage: [{ amount: 3 }] });
    expect(actors(result)).toEqual([OGRE2, 'p:b']);
    expect(actors(influenceEvent({ group: groups.find((g) => g.id === 'n:x'), player: 'Aria', skill: 'Persuasion', dc: 15, total: 17, success: true }))).toEqual(['n:x', 'p:a']);
    expect(actors(playerInitiativeEvent({ group: 'p:a', name: 'Aria', value: 14 }))).toEqual(['p:a']);
  });

  it('gives the cards of the scene and the start of the combat to nobody', () => {
    expect(actors(sceneConditionEvent({ name: 'Darkness', on: true }))).toEqual([]);
    expect(actors(secretEvent({ secret: { id: 's1', text: 'A key under the rug' }, outcome: 'found', by: ['Aria'] }))).toEqual([]);
    expect(actors(clockEvent({ state, seconds: 600 }))).toEqual([]);
    expect(actors(startCombatEvent({ state, groups, rng: sequenceRng([10, 10, 10, 10, 10]) }))).toEqual([]);
  });

  it('reads the label only when the card records nobody, by the longest name at its start', () => {
    expect(actors({ kind: 'check', label: 'Ogre 2: Strength save', payload: {} })).toEqual([OGRE2]);
    expect(actors({ kind: 'note', label: 'Aria: Shove', payload: { lines: [] } })).toEqual(['p:a']);
    expect(actors({ kind: 'note', label: 'Something odd happens', payload: {} })).toEqual([]);
  });
});

describe('eventAbout (DDL-0409)', () => {
  it('matches any member of a group in focus, or only the member picked', () => {
    expect(eventAbout([OGRE2], ogres)).toBe(true);
    expect(eventAbout([OGRE2], ogres, OGRE1)).toBe(false);
    expect(eventAbout(['p:a'], { id: 'p:a', members: [] })).toBe(true);
    expect(eventAbout([], ogres)).toBe(false);
  });
});

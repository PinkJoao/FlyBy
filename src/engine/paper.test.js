// =============================================================================
// paper.test: o que o mestre faz a quem não está ligado
// =============================================================================
// O QUE FAZ
//   Trava o par do sessionAsk para quem joga no papel: o que fica na cena, o que só se diz, e o turno que o atinge.
//
// FUNÇÕES
//   apply(state, event): o estado depois das operações do evento. lines(event): as linhas dele.
//
// DECISÕES E ARMADILHAS
//   - Os PV dele nunca entram na cena (DDL-0364).
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { newAsk } from './sessionAsk';
import { paperEvent, paperMarks } from './paper';
import { concentrationEvent, applySceneOp, emptySceneState, nextTurnEvent, playerResultEvent, startCombatEvent } from './sceneState';

const BRAM = { id: 'p:2', name: 'Bram' };
const apply = (state, event) => event.ops.reduce(applySceneOp, state);
const lines = (e) => e.payload.lines;

describe('quem joga no papel', () => {
  it('o dano e a cura só se dizem, e a cena não guarda PV', () => {
    const e = paperEvent({ state: emptySceneState(), player: BRAM, ask: newAsk('damage', { amount: 7, type: 'fire' }) });
    expect(e.label).toBe('Bram: 7 fire damage');
    expect(lines(e)).toEqual(['Not connected: tell them']);
    expect(e.ops ?? []).toEqual([]);
    expect(paperEvent({ state: emptySceneState(), player: BRAM, ask: newAsk('heal', { amount: 5 }) }).label).toBe('Bram: Heals 5 HP');
  });

  it('a condição e o efeito ficam na cena, e saem', () => {
    let s = emptySceneState();
    s = apply(s, paperEvent({ state: s, player: BRAM, ask: newAsk('condition', { condition: 'poisoned', level: 1 }) }));
    s = apply(s, paperEvent({ state: s, player: BRAM, ask: newAsk('effect', { modifier: { label: 'Bane', notes: ['-1d4'] } }) }));
    expect(paperMarks(s, BRAM)).toEqual([{ what: 'condition', name: 'Poisoned' }, { what: 'effect', name: 'Bane' }]);
    s = apply(s, paperEvent({ state: s, player: BRAM, ask: newAsk('condition', { condition: 'poisoned', level: 0 }) }));
    expect(paperMarks(s, BRAM)).toEqual([{ what: 'effect', name: 'Bane' }]);
  });

  it('a salvaguarda dita na mesa dá a metade, o todo ou nada, e lembra a concentração', () => {
    let s = emptySceneState();
    s = apply(s, concentrationEvent({ state: s, member: BRAM.id, name: 'Bram', spell: 'Bless' }));
    const save = (onSave, saved) => paperEvent({ state: s, player: BRAM, ask: newAsk('save', { ability: 'dex', dc: 15, onSave, amount: 28, type: 'fire' }), saved });
    expect(save('half', false).label).toBe('Bram: Dexterity save, DC 15: failed');
    expect(lines(save('half', false))).toEqual(['28 fire damage', 'Concentrating on Bless: DC 14 Constitution save', 'Not connected: tell them']);
    expect(lines(save('half', true))[0]).toBe('14 fire damage');
    expect(lines(save('none', true))).toEqual(['No damage', 'Not connected: tell them']);
  });

  it('o turno de outro que o atinge diz o que contar e marca a condição; a salvaguarda e o erro não marcam', () => {
    const state = emptySceneState();
    const at = { state, player: 'Ogre', targets: [{ key: BRAM.id, name: 'Bram', linked: false }], damage: [{ amount: 11, type: 'bludgeoning' }], effects: [{ kind: 'condition', name: 'Prone' }] };
    const hit = playerResultEvent({ ...at, mode: 'attack', outcomes: { [BRAM.id]: { hit: 'hit' } } });
    expect(lines(hit)).toContain('Bram: 11 bludgeoning damage; Prone. Not connected: tell them');
    expect(paperMarks(apply(state, hit), BRAM)).toEqual([{ what: 'condition', name: 'Prone' }]);
    const miss = playerResultEvent({ ...at, mode: 'attack', outcomes: { [BRAM.id]: { hit: 'miss' } } });
    expect(lines(miss)).toContain('Bram: miss');
    expect(paperMarks(apply(state, miss), BRAM)).toEqual([]);
    const save = playerResultEvent({ ...at, mode: 'save', save: { ability: 'str', dc: 13, onSave: 'half' } });
    expect(lines(save)).toContain('Bram: 11 bludgeoning damage on a failed save, 5 on a success; Prone on a failure. Not connected: tell them');
    expect(paperMarks(apply(state, save), BRAM)).toEqual([]);
  });

  it('a cura do turno de um jogador sobe os PV da criatura e se diz a quem está no papel', () => {
    const e = playerResultEvent({ state: emptySceneState(), player: 'Aria', what: 'Cure Wounds', mode: 'heal', targets: [{ member: 'n#1', name: 'Mira', max: 20 }, { key: BRAM.id, name: 'Bram', linked: false }], damage: [{ amount: 9, type: '' }] });
    expect(lines(e)).toEqual(['Mira: heals 0, 20 to 20 HP', 'Bram: heals 9. Not connected: tell them']);
  });

  it('um efeito com rodadas acaba sozinho', () => {
    const groups = [{ id: BRAM.id, kind: 'player', name: 'Bram', members: [] }, { id: 'm:Ogre', kind: 'monster', name: 'Ogre', max: 60, members: ['m:Ogre#1'] }];
    const next = (state) => apply(state, nextTurnEvent({ state, groups, statsOf: () => null, maxOf: () => 60 }));
    let s = emptySceneState();
    s = apply(s, startCombatEvent({ state: s, groups, players: { [BRAM.id]: 20 }, rng: () => 1 }));
    s = apply(s, paperEvent({ state: s, player: BRAM, ask: newAsk('effect', { modifier: { label: 'Slow', rounds: 1, startRound: 1 } }) }));
    expect(paperMarks(s, BRAM)).toHaveLength(1);
    expect(paperMarks(next(next(next(s))), BRAM)).toEqual([]);
  });
});

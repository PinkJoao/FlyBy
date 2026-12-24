// =============================================================================
// sessionAsk.test: o que o mestre manda à ficha de um jogador
// =============================================================================
// O QUE FAZ
//   Prova a leitura dos pedidos, os eventos que viram na ficha, a salvaguarda com o dano, o voltar atrás no meio do histórico e que um
//   pedido não vale duas vezes.
//
// FUNÇÕES
//   st(over): um estado de jogo. play(doc, ask, total): grava o pedido no documento e devolve { doc, state, events }.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { createPlayDoc, currentPlayState, emptyPlayState, recordEvent } from './playState';
import { askAnswer, askDone, askEvents, askNoteEvent, askText, dropAsk, hasAsk, newAsk, readAsk } from './sessionAsk';

const catalog = { stats: { hpMax: 30 }, checks: { concentration: { bonus: 3 } }, rollData: {}, defenses: { resist: ['fire'], immune: [], vulnerable: [] }, features: [] };
const st = (over = {}) => ({ ...emptyPlayState(), ...over });
const play = (doc, ask, total = null, evasion = false) => {
  const events = askEvents({ ask: readAsk(ask), state: currentPlayState(doc), catalog, total, evasion });
  const next = events.reduce((d, e) => recordEvent(d, e).doc, doc);
  return { doc: next, state: currentPlayState(next), events };
};

describe('o pedido do mestre', () => {
  it('lê só o que a ficha conhece', () => {
    expect(readAsk({ id: 'a', what: 'damage', amount: 8.9, type: 'fire', from: 'Ogre', extra: 1 })).toEqual({ id: 'a', what: 'damage', from: 'Ogre', amount: 8, type: 'fire', save: null, max: false });
    for (const bad of [null, {}, { id: 'a', what: 'damage' }, { id: 'a', what: 'heal', amount: 'x' }, { id: 'a', what: 'save', ability: 'luck', dc: 10 }, { id: 'a', what: 'rm' }, { what: 'heal', amount: 1 }]) {
      expect(readAsk(bad)).toBeNull();
    }
    const effect = readAsk({ id: 'a', what: 'effect', modifier: { label: 'Slow', effects: [{ targets: ['save:dex', '<b>'], formula: '-2', evil: 1 }, { targets: [] }], concentration: true, rounds: 10 } });
    expect(effect.rounds).toBe(10);
    expect(effect.modifier).toEqual({ label: 'Slow', source: 'spell', duration: 'manual', effects: [{ targets: ['save:dex'], formula: '-2' }], notes: [] });
  });

  it('diz o pedido em poucas palavras', () => {
    expect(askText(readAsk(newAsk('damage', { amount: 8, type: 'fire' })))).toBe('8 fire damage');
    expect(askText(readAsk(newAsk('save', { ability: 'dex', dc: 15 })))).toBe('Dexterity save, DC 15');
    expect(askText(readAsk(newAsk('condition', { condition: 'Prone', level: 0 })))).toBe('Prone ends');
  });

  it('o dano passa pelas defesas da ficha, e o mestre só ouve quando a conta mudou', () => {
    const fire = newAsk('damage', { amount: 8, type: 'fire', from: 'Ogre' });
    const a = play(createPlayDoc('x'), fire);
    expect(a.state.damage).toBe(4);
    expect(askDone(fire, a.events)).toBe('4 damage taken (resistant)');
    expect(askAnswer(fire, a.events)).toBe('8 fire damage, 4 damage taken (resistant)');
    const cold = newAsk('damage', { amount: 8, type: 'cold' });
    expect(askAnswer(cold, play(a.doc, cold).events)).toBeNull();
  });

  it('a salvaguarda: falhou, passou com metade, passou sem dano, e a Evasion', () => {
    const save = { ability: 'dex', dc: 15, amount: 10, type: 'cold' };
    const run = (extra, total, evasion) => play(createPlayDoc('x'), newAsk('save', { ...save, ...extra }), total, evasion).state.damage;
    expect([run({}, 14), run({}, 15), run({ onSave: 'none' }, 15), run({}, 15, true), run({}, 14, true), run({ ability: 'con' }, 15, true)]).toEqual([10, 5, 0, 0, 5, 5]);
    const ask = readAsk(newAsk('save', save));
    expect(askAnswer(ask, askEvents({ ask, state: st(), catalog, total: 9 }), 9)).toBe('Dexterity save, 9 against DC 15: failed. 10 damage taken');
  });

  it('voltar atrás tira só aquele pedido, mesmo no meio, e o resto da conta fica', () => {
    const [hit, heal, prone] = [newAsk('damage', { amount: 10 }), newAsk('heal', { amount: 3 }), newAsk('condition', { condition: 'prone', level: 1 })];
    let doc = play(createPlayDoc('x'), hit).doc;
    doc = play(doc, heal).doc;
    doc = play(doc, prone).doc;
    expect(hasAsk(doc, hit.id)).toBe(true);
    const back = dropAsk(doc, hit.id).doc;
    expect([hasAsk(back, hit.id), back.cursor, back.events.length]).toEqual([false, 2, 2]);
    expect(currentPlayState(back).conditions.prone).toBe(1);
    expect(currentPlayState(back).damage).toBe(0);
    expect(dropAsk(back, hit.id)).toBeNull();
  });

  it('o teste de perícia: lido, sem CD, e a resposta com o total', () => {
    const ask = readAsk({ ...newAsk('check', { skill: 'Perception', mode: 'advantage' }), dc: 15 });
    expect(ask).toMatchObject({ what: 'check', skill: 'Perception', mode: 'advantage' });
    expect(ask).not.toHaveProperty('dc');
    expect([askText(ask), askAnswer(ask, [], 17), askEvents({ ask, state: emptyPlayState(), catalog })]).toEqual(['Perception check', 'Perception check, 17', []]);
    expect(readAsk(newAsk('check', { skill: "Thieves' Tools" }))).toBeNull();
  });

  it('a cena guarda o que mandou, e a quem', () => {
    const ask = newAsk('heal', { amount: 5 });
    const e = askNoteEvent({ player: { id: 'p:1', name: 'Aria', characterId: 'c1' }, asks: [ask] });
    expect(e.label).toBe('Aria: Heals 5 HP');
    expect(e.payload.sent).toEqual([{ to: 'c1', ask }]);
  });
});

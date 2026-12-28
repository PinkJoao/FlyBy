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
import { askAnswer, damageFields, askDone, askEvents, askNoteEvent, askText, dropAsk, hasAsk, newAsk, readAsk } from './sessionAsk';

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

  it('um golpe de dois tipos é um pedido só, com a defesa de cada tipo e uma concentração', () => {
    const fields = damageFields([{ amount: 14, type: 'slashing' }, { amount: 7, type: 'fire' }]);
    expect(fields).toEqual({ amount: 21, type: '', parts: [{ amount: 14, type: 'slashing' }, { amount: 7, type: 'fire' }] });
    expect(damageFields([{ amount: 5, type: 'cold' }, { amount: 0, type: 'fire' }])).toEqual({ amount: 5, type: 'cold' });
    const ask = readAsk(newAsk('damage', fields));
    expect(askText(ask)).toBe('14 slashing + 7 fire damage');
    const events = askEvents({ ask, state: st({ concentration: { name: 'Bless' } }), catalog });
    expect(events).toHaveLength(1);
    expect(events[0].payload).toMatchObject({ taken: 17, concentrationDc: 10 });
    expect(askDone(ask, events)).toBe('17 damage taken (resistant to fire)');
    const down = st({ damage: 30 });
    expect(askEvents({ ask: readAsk(newAsk('damage', { ...fields, crit: true })), state: down, catalog })[0].ops.find((o) => o.op === 'death').failure).toBe(2);
    expect(askEvents({ ask, state: down, catalog })[0].ops.find((o) => o.op === 'death').failure).toBe(1);
    const [half] = askEvents({ ask: readAsk(newAsk('save', { ability: 'dex', dc: 15, onSave: 'half', ...fields })), state: st(), catalog, total: 18 });
    expect(half.payload.taken).toBe(8);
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
    expect(readAsk(newAsk('check', { skill: "Thieves' Tools" }))).toMatchObject({ skill: "Thieves' Tools", tool: "Thieves' Tools" });
    expect(readAsk(newAsk('check', { skill: 'Whistling' }))).toBeNull();
  });

  it('a queda: o dano, e Prone só para quem se machuca; e a salvaguarda de dois atributos', () => {
    const fall = readAsk(newAsk('damage', { amount: 9, type: 'bludgeoning', fell: 30 }));
    expect(askText(fall)).toBe('9 bludgeoning damage, a fall of 30 feet');
    expect(askEvents({ ask: fall, state: emptyPlayState(), catalog }).map((e) => e.kind)).toEqual(['damage', 'condition']);
    const save = readAsk(newAsk('save', { ability: 'str', or: 'dex', dc: 14, onSave: 'none', marks: ['prone'] }));
    expect(askText(save)).toBe('Strength or Dexterity save, DC 14');
  });

  it('a cena guarda o que mandou, e a quem', () => {
    const ask = newAsk('heal', { amount: 5 });
    const e = askNoteEvent({ player: { id: 'p:1', name: 'Aria', characterId: 'c1' }, asks: [ask] });
    expect(e.label).toBe('Aria: Heals 5 HP');
    expect(e.payload.sent).toEqual([{ to: 'c1', ask }]);
  });

  it('o efeito de uma magia chega inteiro depois de relido duas vezes (o Haste dado por um aliado)', () => {
    const once = readAsk({ id: 'g', what: 'effect', spell: 'Haste', ctx: { level: 3, mod: 4 }, modifier: { label: 'Haste' } });
    const twice = readAsk(JSON.parse(JSON.stringify(once)));
    expect(twice.modifier).toMatchObject({ label: 'Haste', ac: 2, speedTimes: 2 });
  });
});

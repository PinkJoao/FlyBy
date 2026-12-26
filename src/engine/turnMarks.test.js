// =============================================================================
// turnMarks.test: as garras e os dados de recarga da vez de um monstro
// =============================================================================
// O QUE FAZ
//   Prova o que o turnMarks conta desde o começo da vez, o que ele ignora, e o total de garras de um Multiattack.
//
// FUNÇÕES
//   doc(...events): um log com o cursor no fim. turn(member), hit(member, extra): os eventos.
//
// DECISÕES E ARMADILHAS
//   - Os eventos são os mínimos que a cena grava: só o que a função lê.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { strikeTotal, turnMarks } from './turnMarks';

const doc = (...events) => ({ events: events.map((e, i) => ({ id: `e${i}`, ...e })), cursor: events.length });
const turn = (member, payload = {}) => ({ kind: 'combat', ops: [{ op: 'combat', round: 1, turn: 'g', member }], payload });
const hit = (member, payload = {}, ops = []) => ({ kind: 'attack', ops, payload: { member, ...payload } });

describe('turnMarks', () => {
  it('conta os golpes desde a vez do membro, e não os lendários nem os de reação', () => {
    const d = doc(turn('a'), hit('a'), turn('b'), hit('b'), turn('a'), hit('a'), hit('a'), hit('a', { economy: 'legendary' }), hit('a', {}, [{ op: 'spend', member: 'a', key: 'reaction' }]));
    expect(turnMarks(d, 'a').strikes).toBe(2);
    expect(turnMarks({ ...d, cursor: 6 }, 'a').strikes).toBe(1);
  });
  it('a vez de outro não apaga as garras, e a própria sim', () => {
    expect(turnMarks(doc(turn('a'), hit('a'), turn('b')), 'a').strikes).toBe(1);
    expect(turnMarks(doc(turn('a'), hit('a'), turn('a')), 'a').strikes).toBe(0);
  });
  it('lê a recarga da vez, com a rolagem mais nova', () => {
    const d = doc(turn('a', { recharges: [{ member: 'a', key: 'k', total: 2, back: false }] }), { kind: 'recharge', ops: [], payload: { member: 'a', recharges: [{ member: 'a', key: 'k', total: 6, back: true }] } });
    expect(turnMarks(d, 'a').recharges).toEqual({ k: { total: 6, back: true, id: 'e1' } });
    expect(turnMarks(d, 'b').recharges).toEqual({});
  });
  it('o total é o da primeira forma, ou o da maior quando já passou dela', () => {
    const plan = { options: [{ steps: [{ count: 1 }, { count: 1 }] }, { steps: [{ count: 3 }] }] };
    expect([strikeTotal(plan), strikeTotal(plan, 3), strikeTotal(null)]).toEqual([2, 3, 0]);
  });
});

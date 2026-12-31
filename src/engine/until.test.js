// =============================================================================
// until.test: os prazos pela ordem da vez
// =============================================================================
// O QUE FAZ
//   Confere quando um prazo acaba, o que a janela oferece e o que se lê de um texto de regra.
//
// FUNÇÕES
//   clock(turn, round): o relógio de uma ordem de três.
//
// DECISÕES E ARMADILHAS
//   - Os números são os do texto da regra.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { endsOnDamage, isOver, later, minuteOf, readTime, readUntil, soloClock, timeOf, untilChoices, untilFor, untilOf, untilText } from './until';

const clock = (turn, round = 2) => ({ keys: ['a', 'b', 'c'], turn, round });
const B = { key: 'b', name: 'Ghoul 1' };

describe('until: o prazo pela vez', () => {
  it('a próxima vez de quem ainda não agiu é nesta rodada; a de quem age ou já agiu, na outra', () => {
    expect(untilOf(B, 'end', clock('a')).round).toBe(2);
    expect(untilOf(B, 'end', clock('b')).round).toBe(3);
    expect(untilOf(B, 'start', clock('c')).round).toBe(3);
  });

  it('o prazo pela vez do alvo passa a ser o de cada um; o da fonte fica', () => {
    const c = { key: 'c', name: 'Aria' };
    expect(untilFor(untilOf(B, 'end', clock('a')), B, c, clock('a'))).toEqual(untilOf(c, 'end', clock('a')));
    const source = untilOf({ key: 'a', name: 'Mage' }, 'start', clock('a'));
    expect(untilFor(source, B, c, clock('a'))).toBe(source);
    expect(untilFor(minuteOf(B, clock('a')), B, c, clock('a'))).toEqual(minuteOf(B, clock('a')));
    expect(untilFor(null, B, c, clock('a'))).toBeNull();
  });

  it('o começo acaba quando a vez chega, o fim quando ela passa', () => {
    const start = untilOf(B, 'start', clock('a'));
    const end = untilOf(B, 'end', clock('a'));
    expect([clock('a'), clock('b'), clock('c')].map((c) => isOver(start, c))).toEqual([false, true, true]);
    expect([clock('a'), clock('b'), clock('c')].map((c) => isOver(end, c))).toEqual([false, false, true]);
  });

  it('o último da ordem acaba na rodada seguinte, e quem saiu da ordem não prende ninguém', () => {
    const end = untilOf({ key: 'c', name: 'C' }, 'end', clock('a'));
    expect(isOver(end, clock('c'))).toBe(false);
    expect(isOver(end, clock('a', 3))).toBe(true);
    expect(isOver({ ...end, key: 'gone' }, clock('c'))).toBe(false);
    expect(isOver({ ...end, key: 'gone' }, clock('a', 3))).toBe(true);
  });

  it('um minuto são dez rodadas', () => {
    const m = minuteOf(B, clock('b'));
    expect(isOver(m, clock('a', 12))).toBe(false);
    expect(isOver(m, clock('b', 12))).toBe(true);
    expect(untilText(m)).toBe('For 1 minute (until round 12)');
  });

  it('diz de quem é a vez, e oferece as opções', () => {
    expect(untilText(untilOf(B, 'end', clock('a')), 'b')).toBe('Until the end of your next turn');
    expect(untilText(untilOf(B, 'start', clock('a')), 'a')).toBe("Until the start of Ghoul 1's next turn");
    expect(untilChoices({ target: B, source: { key: 'a', name: 'A' }, clock: clock('a') })).toHaveLength(5);
    expect(untilChoices({ target: B, source: B, clock: clock('a') })).toHaveLength(3);
  });

  it('lê o prazo do texto da regra', () => {
    expect(readTime('The target has the {@condition Paralyzed|XPHB} condition until the end of its next turn.', ['ghoul'])).toEqual({ whose: 'target', when: 'end' });
    expect(readTime("has the Poisoned condition until the start of the ghoul's next turn", ['Ghoul'])).toEqual({ whose: 'source', when: 'start' });
    expect(readTime('until the start of your next turn')).toEqual({ whose: 'source', when: 'start' });
    expect(readTime('have the Frightened condition for 1 minute')).toEqual({ minute: true });
    expect(readTime('has the Prone condition')).toBeNull();
    expect(timeOf({ whose: 'target', when: 'end' }, { target: B, source: null, clock: clock('a') })).toMatchObject({ key: 'b', when: 'end', round: 2 });
    expect(timeOf({ minute: true }, { target: B, clock: null })).toBeNull();
    expect(endsOnDamage('for 1 minute. This effect ends early on the creature if it takes any damage')).toBe(true);
    expect(endsOnDamage('takes 2d6 damage')).toBe(false);
  });

  it('confere o que chega, e o maior prazo vence', () => {
    const u = untilOf(B, 'end', clock('a'));
    expect(readUntil(u)).toEqual(u);
    expect(readUntil({ key: 'b', when: 'never', round: 2 })).toBeNull();
    expect(readUntil(null)).toBeNull();
    expect(later(u, { ...u, round: 5 }).round).toBe(5);
    expect(later(null, u)).toBeNull();
    expect(soloClock({ round: 4 })).toEqual({ keys: ['you'], turn: 'you', round: 4 });
    expect(soloClock(null)).toBeNull();
  });
});

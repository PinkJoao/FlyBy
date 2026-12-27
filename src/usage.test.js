// =============================================================================
// usage.test: a conta de aparelhos
// =============================================================================
// O QUE FAZ
//   Prova o dia de Brasília e os números de um mês: agora, hoje, na semana e no mês, com a virada do mês.
//
// FUNÇÕES
//   at(s): um instante no horário de Brasília.
// -----------------------------------------------------------------------------

import { expect, it } from 'vitest';
import { dayOf, summary } from './usage';

const at = (s) => Date.parse(`${s}-03:00`);

it('o dia vira à meia-noite de Brasília', () => {
  expect(dayOf(Date.parse('2027-01-01T02:59:00Z'))).toBe('2026-12-31');
  expect(dayOf(Date.parse('2027-01-01T03:00:00Z'))).toBe('2027-01-01');
});

it('conta cada aparelho uma vez em cada período', () => {
  const now = at('2027-01-03T12:00:00');
  const data = {
    '2026-12': { ua: { 27: at('2026-12-27T10:00:00'), 28: at('2026-12-28T10:00:00') }, ub: { 20: at('2026-12-20T10:00:00') } },
    '2027-01': { uc: { '01': at('2027-01-01T09:00:00'), '03': now - 60_000 }, ud: { '03': now - 3600_000 } },
  };
  expect(summary(data, now)).toEqual({
    now: 1, today: 2, week: 3, month: 2,
    days: [['2027-01-03', 2], ['2027-01-01', 1], ['2026-12-28', 1], ['2026-12-27', 1], ['2026-12-20', 1]],
  });
});

it('sem ninguém, tudo é zero', () => {
  expect(summary({ '2027-01': {} }, at('2027-01-03T12:00:00'))).toEqual({ now: 0, today: 0, week: 0, month: 0, days: [] });
});

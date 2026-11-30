// =============================================================================
// encounterXp: o orçamento de XP de uma cena (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   O XP de uma criatura pelo nível de desafio, a soma de uma cena e o orçamento do grupo
//   (Low, Moderate, High por jogador, somado), com o degrau em que a cena cai (M3 do
//   DDL-0356, a aba Cast da cena).
//
// FUNÇÕES
//   creatureXp(m): o XP de uma criatura pelo `cr` (texto, número ou o objeto do 5etools), ou 0.
//   budgetTable(db): a tabela "XP Budget per Character" lida do `gendata-tables` da fonte, como
//     { [nível]: [low, moderate, high] }, ou null.
//   partyBudget(party, table): a soma do orçamento dos jogadores, { low, moderate, high }, ou null.
//   num(s): o número de uma célula da tabela ("1,100" vira 1100).
//   difficulty(total, budget): 'none', 'low', 'moderate', 'high' ou 'beyond', o degrau da soma.
//
// DECISÕES E ARMADILHAS
//   - O XP por nível de desafio é do SRD 5.2 (a tabela da introdução dos monstros) e vive aqui; o
//     orçamento por jogador é do XDMG, que o SRD não publica: ele vem dos dados que o usuário configurou
//     (`gendata-tables`), nunca do código (§6.2 do manual). Sem ele, a cena mostra só a soma.
//   - Um `cr` com lair (`{ cr, lair }`) usa o `cr` de fora do covil; o `xp` explícito do bloco, quando
//     existe, vence a tabela.
//   - O degrau é o maior que a soma alcança: até o Low é "low", acima do High é "beyond".
// -----------------------------------------------------------------------------

import { crValue } from '../selector/entities/creature';

const XP_BY_CR = new Map([
  [0, 10], [0.125, 25], [0.25, 50], [0.5, 100], [1, 200], [2, 450], [3, 700], [4, 1100], [5, 1800],
  [6, 2300], [7, 2900], [8, 3900], [9, 5000], [10, 5900], [11, 7200], [12, 8400], [13, 10000],
  [14, 11500], [15, 13000], [16, 15000], [17, 18000], [18, 20000], [19, 22000], [20, 25000],
  [21, 33000], [22, 41000], [23, 50000], [24, 62000], [25, 75000], [26, 90000], [27, 105000],
  [28, 120000], [29, 135000], [30, 155000],
]);

const num = (s) => Number(String(s ?? '').replace(/[^\d.]/g, '')) || 0;

/** O XP de uma criatura, ou 0. */
export function creatureXp(m) {
  if (m?.cr && typeof m.cr === 'object' && Number.isFinite(m.cr.xp)) return m.cr.xp;
  const v = crValue(m?.cr);
  return v == null ? 0 : (XP_BY_CR.get(v) ?? 0);
}

/** A tabela de orçamento por jogador dos dados da fonte, ou null. */
export function budgetTable(db) {
  const t = (db?.['gendata-tables']?.table ?? []).find((x) => /XP Budget per Character/i.test(x?.name ?? ''));
  if (!t?.rows?.length) return null;
  const out = {};
  for (const row of t.rows) {
    const [lvl, low, mod, high] = row.map((c) => (typeof c === 'object' ? c?.roll?.exact ?? c?.entry ?? '' : c));
    const n = num(lvl);
    if (n) out[n] = [num(low), num(mod), num(high)];
  }
  return Object.keys(out).length ? out : null;
}

/** A soma do orçamento dos jogadores, ou null sem tabela ou sem grupo. */
export function partyBudget(party, table) {
  if (!table || !party?.length) return null;
  const sum = { low: 0, moderate: 0, high: 0 };
  for (const p of party) {
    const row = table[p.level];
    if (!row) return null;
    sum.low += row[0];
    sum.moderate += row[1];
    sum.high += row[2];
  }
  return sum;
}

/** O degrau em que a soma cai. */
export function difficulty(total, budget) {
  if (!budget || !total) return 'none';
  if (total > budget.high) return 'beyond';
  if (total > budget.moderate) return 'high';
  if (total > budget.low) return 'moderate';
  return 'low';
}

// =============================================================================
// abilityMethods: as regras dos métodos de geração de atributos
// =============================================================================
// O QUE FAZ
//   Point Buy e Standard Array são só RESTRIÇÕES de entrada sobre os scores base; a
//   derivação não muda. Este módulo isola a aritmética (custo do point buy,
//   orçamento, o array padrão) para o wizard e qualquer outra UI.
//
// FUNÇÕES
//   recommendedScores(classId): a recomendação de uma classe (cópia), ou null.
//   recommendedBoosts(classId, mode, allowed): os bônus de antecedente recomendados para a
//     classe (o +2 no atributo mais alto do array recomendado, o +1 no 13, que assim
//     vira 14 e sobe o modificador; ou +1 nos três mais altos), ou null sem classe. Com `allowed` (os três atributos de
//     um background pronto) só entre eles, e sem classe na ordem deles.
//   boostsEmpty(boosts): nenhum bônus tem atributo ainda?
//   isDefaultScores(scores, abilities): ainda é o padrão intocado (tudo 10)?
//   matchesAnyRecommendation(scores, abilities): bate EXATAMENTE com a
//     recomendação de alguma classe?
//   pointCost(score), pointsSpent(scores, abilities), pointsRemaining(scores,
//     abilities): a conta do point buy.
//   canPointBuyStep(scores, abilities, ability, delta): pode mover (faixa 8 a 15 e
//     orçamento)?
//   initialScores(method, abilities, classId): os scores de partida de um método.
//   rankedAbilities(scores, abilities): os atributos do maior valor para o menor.
//   moveAbility(scores, abilities, ability, to): leva um atributo a outro lugar dessa ordem.
//
// DECISÕES E ARMADILHAS
//   - RECOMMENDED_SCORES é a tabela "Standard Array by Class" do PHB 2024. Cada
//     linha é uma PERMUTAÇÃO do array padrão, então vale também no point buy (custa
//     exatamente 27) e como padrão manual: todos os métodos partem dela. O
//     Artificer não está no PHB; os valores dele são nossos.
//   - matchesAnyRecommendation existe para re-semear ao trocar de classe só um
//     spread reconhecidamente automático, nunca um digitado à mão.
//   - moveAbility não troca dois valores: os valores são dos LUGARES, e os atributos do caminho andam um. O resultado
//     continua sendo uma permutação do array.
// -----------------------------------------------------------------------------

export const POINT_BUY_BUDGET = 27;
export const POINT_BUY_MIN = 8;
export const POINT_BUY_MAX = 15;

export const POINT_BUY_COST = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };

export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];

export const RECOMMENDED_SCORES = {
  barbarian: { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 },
  bard: { str: 8, dex: 14, con: 12, int: 13, wis: 10, cha: 15 },
  cleric: { str: 14, dex: 8, con: 13, int: 10, wis: 15, cha: 12 },
  druid: { str: 8, dex: 12, con: 14, int: 13, wis: 15, cha: 10 },
  fighter: { str: 15, dex: 14, con: 13, int: 8, wis: 10, cha: 12 },
  monk: { str: 12, dex: 15, con: 13, int: 10, wis: 14, cha: 8 },
  paladin: { str: 15, dex: 10, con: 13, int: 8, wis: 12, cha: 14 },
  ranger: { str: 12, dex: 15, con: 13, int: 8, wis: 14, cha: 10 },
  rogue: { str: 12, dex: 15, con: 13, int: 14, wis: 10, cha: 8 },
  sorcerer: { str: 10, dex: 13, con: 14, int: 8, wis: 12, cha: 15 },
  warlock: { str: 8, dex: 14, con: 13, int: 12, wis: 10, cha: 15 },
  wizard: { str: 8, dex: 12, con: 13, int: 15, wis: 14, cha: 10 },
  artificer: { str: 14, dex: 12, con: 13, int: 15, wis: 10, cha: 8 },
};

/** A recomendação de uma classe (cópia), ou null. */
export function recommendedScores(classId) {
  const rec = RECOMMENDED_SCORES[classId];
  return rec ? { ...rec } : null;
}

/** Os bônus de antecedente recomendados para a classe, ou null. */
export function recommendedBoosts(classId, mode = '2-1', allowed = null) {
  const rec = RECOMMENDED_SCORES[classId];
  if (!rec && !allowed) return null;
  const ranked = rec ? Object.keys(rec).sort((a, b) => rec[b] - rec[a]) : [...allowed];
  const order = allowed ? ranked.filter((a) => allowed.includes(a)) : ranked;
  return mode === '1-1-1'
    ? order.slice(0, 3).map((ability) => ({ ability, amount: 1 }))
    : [
        { ability: order[0], amount: 2 },
        { ability: order.slice(1).find((a) => rec?.[a] % 2 === 1) ?? order[1], amount: 1 },
      ];
}

/** Nenhum bônus tem atributo ainda? */
export function boostsEmpty(boosts) {
  return !(boosts ?? []).some((b) => b?.ability);
}

/** Os scores ainda são o padrão do personagem novo (tudo 10)? */
export function isDefaultScores(scores, abilities) {
  return abilities.every((a) => scores[a] === 10);
}

/** Os scores batem exatamente com a recomendação de alguma classe? */
export function matchesAnyRecommendation(scores, abilities) {
  return Object.values(RECOMMENDED_SCORES).some((rec) => abilities.every((a) => scores[a] === rec[a]));
}

/** Custo de um score (0 abaixo do mínimo, Infinity acima). */
export function pointCost(score) {
  if (score in POINT_BUY_COST) return POINT_BUY_COST[score];
  return score < POINT_BUY_MIN ? 0 : Infinity;
}

/** Pontos gastos por um conjunto de scores. */
export function pointsSpent(scores, abilities) {
  return abilities.reduce((sum, a) => sum + pointCost(scores[a]), 0);
}

/** Pontos restantes do orçamento. */
export function pointsRemaining(scores, abilities) {
  return POINT_BUY_BUDGET - pointsSpent(scores, abilities);
}

/** Pode mover `ability` em `delta` sob o point buy? */
export function canPointBuyStep(scores, abilities, ability, delta) {
  const next = scores[ability] + delta;
  if (next < POINT_BUY_MIN || next > POINT_BUY_MAX) return false;
  return pointsSpent({ ...scores, [ability]: next }, abilities) <= POINT_BUY_BUDGET;
}

/**
 * Scores iniciais de um método, partindo da recomendação da classe.
 * @param {string} method
 * @param {string[]} abilities
 * @param {string|null} [classId]
 */
export function initialScores(method, abilities, classId = null) {
  const rec = classId ? RECOMMENDED_SCORES[classId] : null;
  if (rec) return Object.fromEntries(abilities.map((a) => [a, rec[a]]));
  if (method === 'point-buy') return Object.fromEntries(abilities.map((a) => [a, POINT_BUY_MIN]));
  if (method === 'standard-array') return Object.fromEntries(abilities.map((a, i) => [a, STANDARD_ARRAY[i]]));
  return Object.fromEntries(abilities.map((a) => [a, 10]));
}

/** Os atributos do maior valor para o menor; no empate, a ordem da ficha. */
export function rankedAbilities(scores, abilities) {
  return [...abilities].sort((a, b) => scores[b] - scores[a]);
}

/** Leva um atributo a outro lugar da ordem: os valores ficam nos lugares, e os outros atributos escorregam. */
export function moveAbility(scores, abilities, ability, to) {
  const order = rankedAbilities(scores, abilities);
  const values = order.map((a) => scores[a]);
  const rest = order.filter((a) => a !== ability);
  rest.splice(Math.max(0, Math.min(to, rest.length)), 0, ability);
  return { ...scores, ...Object.fromEntries(rest.map((a, i) => [a, values[i]])) };
}

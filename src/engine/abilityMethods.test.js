// =============================================================================
// abilityMethods.test: testes dos métodos de geração de atributos
// =============================================================================
// O QUE FAZ
//   Custos e limites do point buy, a troca do standard array (o resultado continua
//   uma permutação), o fato de toda recomendação custar exatamente o orçamento, e
//   que um spread digitado à mão não casa com recomendação nenhuma; e os bônus de
//   antecedente recomendados pela classe.
// -----------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import {
  pointCost,
  pointsSpent,
  pointsRemaining,
  canPointBuyStep,
  initialScores,
  moveAbility,
  rankedAbilities,
  recommendedScores,
  isDefaultScores,
  matchesAnyRecommendation,
  recommendedBoosts,
  boostsEmpty,
  RECOMMENDED_SCORES,
  STANDARD_ARRAY,
  POINT_BUY_BUDGET,
} from './abilityMethods';

const AB = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

describe('point buy', () => {
  it('custo por score segue a tabela 5e', () => {
    expect(pointCost(8)).toBe(0);
    expect(pointCost(13)).toBe(5);
    expect(pointCost(14)).toBe(7);
    expect(pointCost(15)).toBe(9);
  });

  it('todos em 8 gastam 0 → 27 restantes', () => {
    const s = initialScores('point-buy', AB);
    expect(pointsSpent(s, AB)).toBe(0);
    expect(pointsRemaining(s, AB)).toBe(27);
  });

  it('impede passar de 15 ou estourar o orçamento', () => {
    const s = { str: 15, dex: 8, con: 8, int: 8, wis: 8, cha: 8 };
    expect(canPointBuyStep(s, AB, 'str', 1)).toBe(false);
    const mid = { str: 15, dex: 8, con: 8, int: 8, wis: 8, cha: 8 };
    expect(canPointBuyStep(mid, AB, 'dex', 1)).toBe(true);
    const full = { str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 };
    expect(pointsSpent(full, AB)).toBe(27);
    expect(canPointBuyStep(full, AB, 'int', 1)).toBe(false);
  });
});

describe('standard array', () => {
  it('inicia como uma permutação do array padrão', () => {
    const s = initialScores('standard-array', AB);
    expect(AB.map((a) => s[a]).sort((x, y) => y - x)).toEqual([...STANDARD_ARRAY]);
  });

  it('levar um atributo a outro lugar faz os do caminho andarem um (mantém permutação)', () => {
    const s = initialScores('standard-array', AB);
    expect(rankedAbilities(s, AB)).toEqual(AB);
    const next = moveAbility(s, AB, 'cha', 0);
    expect(rankedAbilities(next, AB)).toEqual(['cha', 'str', 'dex', 'con', 'int', 'wis']);
    expect([next.cha, next.str, next.wis]).toEqual([15, 14, 8]);
    expect(rankedAbilities(moveAbility(s, AB, 'str', 2), AB)).toEqual(['dex', 'con', 'str', 'int', 'wis', 'cha']);
    expect(rankedAbilities(moveAbility(s, AB, 'dex', 9), AB).at(-1)).toBe('dex');
    expect(AB.map((a) => next[a]).sort((x, y) => y - x)).toEqual([...STANDARD_ARRAY]);
  });
});

describe('recomendação por classe', () => {
  it('toda recomendação é uma permutação do standard array (válida em qualquer método)', () => {
    for (const [classId, rec] of Object.entries(RECOMMENDED_SCORES)) {
      expect(AB.map((a) => rec[a]).sort((x, y) => y - x), classId).toEqual([...STANDARD_ARRAY]);
      expect(pointsSpent(rec, AB), classId).toBe(POINT_BUY_BUDGET);
    }
  });

  it('valores conferem com a tabela do PHB (amostra) + Artificer custom', () => {
    expect(recommendedScores('wizard')).toEqual({ str: 8, dex: 12, con: 13, int: 15, wis: 14, cha: 10 });
    expect(recommendedScores('barbarian')).toEqual({ str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 });
    expect(recommendedScores('artificer')).toEqual({ str: 14, dex: 12, con: 13, int: 15, wis: 10, cha: 8 });
    expect(recommendedScores('nope')).toBe(null);
  });

  it('initialScores parte da recomendação da classe em TODOS os métodos', () => {
    const wiz = RECOMMENDED_SCORES.wizard;
    for (const m of ['point-buy', 'standard-array', 'manual']) {
      expect(initialScores(m, AB, 'wizard')).toEqual(wiz);
    }
    expect(initialScores('point-buy', AB)).toEqual({ str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 });
    expect(initialScores('manual', AB, 'nope')).toEqual({ str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 });
  });

  it('isDefaultScores só p/ tudo-10; matchesAnyRecommendation reconhece auto-semeado', () => {
    expect(isDefaultScores({ str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, AB)).toBe(true);
    expect(isDefaultScores(RECOMMENDED_SCORES.cleric, AB)).toBe(false);
    expect(matchesAnyRecommendation(RECOMMENDED_SCORES.cleric, AB)).toBe(true);
    expect(matchesAnyRecommendation({ str: 16, dex: 16, con: 16, int: 8, wis: 8, cha: 8 }, AB)).toBe(false);
  });
});

describe('recommendedBoosts', () => {
  it('puts the +2 on the class top ability and the +1 on the next', () => {
    expect(recommendedBoosts('wizard')).toEqual([{ ability: 'int', amount: 2 }, { ability: 'con', amount: 1 }]);
    expect(recommendedBoosts('fighter', '1-1-1')).toEqual([
      { ability: 'str', amount: 1 },
      { ability: 'dex', amount: 1 },
      { ability: 'con', amount: 1 },
    ]);
  });
  it('gives nothing without a class, and tells empty boosts apart', () => {
    expect(recommendedBoosts(null)).toBeNull();
    expect(boostsEmpty([{ ability: '', amount: 2 }, { ability: '', amount: 1 }])).toBe(true);
    expect(boostsEmpty([{ ability: 'str', amount: 2 }, { ability: '', amount: 1 }])).toBe(false);
  });
});

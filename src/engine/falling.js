// =============================================================================
// falling: a queda
// =============================================================================
// O QUE FAZ
//   Uma queda causa 1d6 de dano de concussão a cada 10 pés, até 20d6, e quem se machuca cai Prone.
//
// FUNÇÕES
//   fallDice(feet): os dados ("3d6"), ou null abaixo de 10 pés. rollFall(feet, rng): o total rolado.
//
// DECISÕES E ARMADILHAS
//   - Quem não leva dano nenhum da queda não cai Prone: quem aplica confere o dano sofrido.
// -----------------------------------------------------------------------------

import { rollFormula } from './dice';

export const FALL_TYPE = 'bludgeoning';

/** Os dados de uma queda. */
export function fallDice(feet) {
  const n = Math.min(20, Math.floor((Number(feet) || 0) / 10));
  return n > 0 ? `${n}d6` : null;
}

/** O dano rolado de uma queda. */
export const rollFall = (feet, rng) => rollFormula(fallDice(feet), rng ? { rng } : {}).total;

// =============================================================================
// acRows: de onde vem a CA, em linhas
// =============================================================================
// FUNÇÕES
//   acRows(breakdown, effects): as linhas [nome, valor, mudado] do cartão da CA e da janela dela: as parcelas da derivação, com sinal quando somam, e
//     os efeitos do jogo ([{ label, value }]).
// -----------------------------------------------------------------------------

import { formatBonus } from '../../engine/math';

/** As linhas da soma da CA. */
export function acRows(breakdown, effects = []) {
  return [
    ...(breakdown ?? []).map((b) => [b.label, b.note === 'dex' || b.note === 'item' ? formatBonus(b.value) : b.value]),
    ...effects.map((e) => [e.label, formatBonus(e.value), true]),
  ];
}

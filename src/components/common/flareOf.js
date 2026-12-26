// =============================================================================
// flareOf: o 20 e o 1 naturais que o retrato mostra
// =============================================================================
// O QUE FAZ
//   Lê a última rolagem do histórico e diz se ela acende o retrato (um 20) ou o faz tremer (um 1). Vale para a ficha do personagem e
//   para a do monstro (PortraitLife, DDL-0484).
//
// FUNÇÕES
//   flareOf(event): `{ id, kind: 'crit' | 'fumble' }`, ou null.
// -----------------------------------------------------------------------------

/** O 20 ou o 1 natural de um evento. */
export function flareOf(event) {
  if (event?.rolls?.isCritical) return { id: event.id, kind: 'crit' };
  if (event?.rolls?.isFumble) return { id: event.id, kind: 'fumble' };
  return null;
}

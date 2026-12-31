// =============================================================================
// page: o papel da ficha PDF e o que cabe nele
// =============================================================================
// O QUE FAZ
//   As dimensões do A4 e do Carta em pontos, as margens, e a área que sobra para o conteúdo.
//
// FUNÇÕES
//   pageSize(id): `{ width, height, w, contentHeight }`, com o A4 como reserva.
// -----------------------------------------------------------------------------

const SIZES = { A4: [595.28, 841.89], LETTER: [612, 792] };

export const PAD = { top: 38, bottom: 40, side: 34 };

/** O papel e a área útil. */
export function pageSize(id) {
  const [width, height] = SIZES[id] ?? SIZES.A4;
  return { width, height, w: width - 2 * PAD.side, contentHeight: height - PAD.top - PAD.bottom };
}

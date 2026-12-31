// =============================================================================
// packCards: os cartões da ficha PDF encaixados em duas colunas
// =============================================================================
// O QUE FAZ
//   Puro. Recebe os cartões na ordem da tabela e a altura de cada um, e devolve as páginas: cada cartão vai para a coluna mais curta que o
//   comporta, e o que não cabe em nenhuma abre outra página.
//
// FUNÇÕES
//   estimateCard(card): a altura provável de um cartão, com folga, para quando ninguém mediu.
//   packCards(cards, { height, first, heightOf }): as páginas `{ cols: [[], []] }`, ou `{ wide: card }` para o cartão mais alto que a folha.
//
// DECISÕES E ARMADILHAS
//   - A altura de verdade vem de measure.jsx, com a fonte da ficha. A estimativa pelo número de letras erra para os dois lados (cartão que
//     transborda, página pela metade): ela só existe como reserva, e erra para mais.
//   - A ordem se mantém: um cartão curto nunca passa na frente para tapar um buraco, senão a magia não está onde se procura.
// -----------------------------------------------------------------------------

import { blocksText } from './entries';

const LINE_CHARS = 44;
const LINE_HEIGHT = 10.6;

/** A altura provável de um cartão, com folga. */
export function estimateCard(card) {
  const blocks = [...(card.blocks ?? []), ...(card.higher ?? []), ...(card.traits ?? []), ...(card.actions ?? [])];
  const lines = blocks.reduce((n, b) => n + (b.type === 'table' ? 2 * (b.rows.length + 2) : Math.ceil(blocksText([b]).length / LINE_CHARS) + 0.5), 0);
  return 96 + LINE_HEIGHT * lines;
}

/**
 * Os cartões em páginas de duas colunas.
 * @param {object[]} cards
 * @param {{ height: number, first?: number, heightOf?: (card: object) => number }} space `first` é o que sobra na primeira folha
 */
export function packCards(cards, { height, first = height, heightOf = estimateCard }) {
  const pages = [];
  let page = null;
  const open = (room) => {
    page = { cols: [[], []], used: [0, 0], room };
    pages.push(page);
  };
  for (const card of cards) {
    const h = heightOf(card);
    if (h > height) {
      pages.push({ wide: card });
      page = null;
      continue;
    }
    if (!page) open(pages.length ? height : first);
    const short = page.used[0] <= page.used[1] ? 0 : 1;
    let col = [short, 1 - short].find((k) => page.used[k] + h <= page.room);
    if (col === undefined) {
      if (!page.cols[0].length) pages.pop();
      open(height);
      col = 0;
    }
    page.cols[col].push(card);
    page.used[col] += h;
  }
  return pages.map((p) => (p.wide ? p : { cols: p.cols, fresh: p.room === height }));
}

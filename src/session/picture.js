// =============================================================================
// picture: uma imagem do mestre, em pedaços, até a tela de cada jogador
// =============================================================================
// O QUE FAZ
//   Corta a imagem que o mestre mostra em mensagens que cabem no canal, e a junta do outro lado.
//
// FUNÇÕES
//   cutPicture({ id, src }): as mensagens, na ordem; nenhuma se a imagem não pode ir.
//   createGather(onPicture): `take(msg)` junta os pedaços e chama `onPicture({ id, src })` quando o último chega.
//   safeSrc(src): se este endereço pode virar uma imagem na tela.
//
// DECISÕES E ARMADILHAS
//   - Uma imagem guardada no aparelho do mestre vai inteira; uma da internet vai só pelo endereço, e o celular do jogador a busca.
//   - O canal entrega em ordem: um pedaço fora de ordem é de uma imagem que ficou pela metade, e ela é largada (o mestre manda tudo
//     de novo a cada volta da ligação).
// -----------------------------------------------------------------------------

const PIECE = 40_000;
const MAX_PIECES = 80;
const SAFE = /^(https:\/\/|\/(?!\/)|data:image\/(webp|png|jpeg|gif|avif);base64,)/;

export const safeSrc = (src) => typeof src === 'string' && SAFE.test(src);

export function cutPicture({ id, src }) {
  const of = Math.ceil((src?.length ?? 0) / PIECE);
  if (!safeSrc(src) || of > MAX_PIECES) return [];
  return Array.from({ length: of }, (_, n) => ({ t: 'picture', id, n, of, data: src.slice(n * PIECE, (n + 1) * PIECE) }));
}

export function createGather(onPicture) {
  let id = null;
  let parts = [];
  return {
    take(msg) {
      if (msg.n === 0) {
        id = msg.id;
        parts = [];
      }
      if (msg.id !== id || msg.n !== parts.length) return;
      parts.push(msg.data);
      if (parts.length < msg.of) return;
      const src = parts.join('');
      id = null;
      if (safeSrc(src)) onPicture({ id: msg.id, src });
    },
  };
}

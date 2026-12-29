// =============================================================================
// picture: uma imagem da mesa, em pedaços, até a tela dos outros
// =============================================================================
// O QUE FAZ
//   Corta a imagem que alguém mostra em mensagens que cabem no canal, e a junta do outro lado.
//
// FUNÇÕES
//   cutPicture({ id, src, who, name, quiet, ago }): as mensagens, na ordem; nenhuma se a imagem não pode ir. `quiet`: a do cenário, que não é
//     notícia; `ago`, há quanto tempo ela foi mostrada, para quem a recebe depois.
//   createGather(onPicture): `take(msg)` junta os pedaços e chama `onPicture({ id, src, who, name, quiet, ago })` quando o último chega.
//   filePicture(file): a imagem de um arquivo, pronta para ir, ou null. lightPicture(src): a mesma, para uma que já está no app.
//   hashOf(src): o nome de uma imagem do cenário.
//   Por dentro: shrink(blob): até 1280 px, em WebP.
//   safeSrc(src): se este endereço pode virar uma imagem na tela.
//
// DECISÕES E ARMADILHAS
//   - Uma imagem guardada no aparelho do mestre vai inteira; uma da internet vai só pelo endereço, e o celular do jogador a busca.
//   - O canal entrega em ordem: um pedaço fora de ordem é de uma imagem que ficou pela metade, e ela é largada (o mestre manda tudo
//     de novo a cada volta da ligação).
//   - A imagem de um arquivo sempre passa pelo canvas: chega leve, e sem os dados de local que a câmera grava nela.
// -----------------------------------------------------------------------------

const PIECE = 40_000;
const HEAVY = 400_000;
const MAX_SIDE = 1280;
const MAX_PIECES = 80;
const SAFE = /^(https:\/\/|\/(?!\/)|data:image\/(webp|png|jpeg|gif|avif);base64,)/;

export const safeSrc = (src) => typeof src === 'string' && SAFE.test(src);

export function cutPicture({ id, src, ...about }) {
  const of = Math.ceil((src?.length ?? 0) / PIECE);
  if (!safeSrc(src) || of > MAX_PIECES) return [];
  return Array.from({ length: of }, (_, n) => ({ t: 'picture', id, n, of, data: src.slice(n * PIECE, (n + 1) * PIECE), ...about }));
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
      if (safeSrc(src)) onPicture({ id: msg.id, src, who: msg.who ?? '', name: msg.name ?? '', quiet: !!msg.quiet, ago: msg.ago ?? null });
    },
  };
}

/** Cabe no canal e não pesa: a imagem de um arquivo, ou a que é grande demais, em até 1280 px. */
async function shrink(blob) {
  const img = await createImageBitmap(blob);
  const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return canvas.toDataURL('image/webp', 0.8);
}

/** Um nome curto e estável para uma imagem: a mesma não vai duas vezes. */
export function hashOf(src) {
  let h = 5381;
  for (let i = 0; i < src.length; i += 1) h = ((h * 33) ^ src.charCodeAt(i)) >>> 0;
  return `${h.toString(36)}${src.length.toString(36)}`;
}

export async function lightPicture(src) {
  if (!safeSrc(src)) return null;
  if (!src.startsWith('data:') || src.length <= HEAVY) return src;
  return shrink(await (await fetch(src)).blob()).catch(() => src);
}

export const filePicture = (file) => shrink(file).catch(() => null);

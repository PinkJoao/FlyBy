// =============================================================================
// face: o retrato pequeno que viaja pela sessão
// =============================================================================
// O QUE FAZ
//   Reduz uma imagem a um quadrado de 128 px, que cabe numa mensagem só (uns 5 KB).
//
// FUNÇÕES
//   smallFace(src): a imagem pequena como data-URL, ou null se ela não abriu. Cada endereço é reduzido uma vez.
//   Por dentro: shrink(src): o corte e a redução.
//   isFace(src): se um texto que chegou é uma imagem pequena válida.
//
// DECISÕES E ARMADILHAS
//   - Vai sempre a cópia, nunca o endereço: o de um token tem o nome da criatura, que o mestre pode ter escondido num NPC, e assim
//     o celular do jogador não precisa de internet.
//   - O corte pega o alto da imagem, onde está o rosto.
//   - Um navegador que não grava WebP devolve PNG: acima do limite, tenta de novo em JPEG.
// -----------------------------------------------------------------------------

import { loadCorsImage, thumbUrl } from '../data/imageProxy';

const SIDE = 128;
const MAX = 40_000;
const FACE = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/;
const made = new Map();

export const isFace = (src) => typeof src === 'string' && src.length <= MAX && FACE.test(src);

/** Reduz uma imagem. */
async function shrink(src) {
  const img = await loadCorsImage(thumbUrl(src, SIDE * 2) ?? src).catch(() => loadCorsImage(src));
  const { naturalWidth: w, naturalHeight: h } = img;
  const side = Math.min(w, h);
  const canvas = document.createElement('canvas');
  canvas.width = SIDE;
  canvas.height = SIDE;
  canvas.getContext('2d').drawImage(img, (w - side) / 2, (h - side) * 0.15, side, side, 0, 0, SIDE, SIDE);
  return [['image/webp', 0.8], ['image/jpeg', 0.8]].map(([type, q]) => canvas.toDataURL(type, q)).find(isFace) ?? null;
}

/** O retrato pequeno de uma imagem, ou null. */
export function smallFace(src) {
  if (!src) return Promise.resolve(null);
  if (!made.has(src)) {
    made.set(src, shrink(src).catch(() => {
      made.delete(src);
      return null;
    }));
  }
  return made.get(src);
}

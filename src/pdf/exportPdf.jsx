// =============================================================================
// exportPdf: gera e baixa o PDF da ficha
// =============================================================================
// O QUE FAZ
//   Junta o documento e o @react-pdf/renderer e dispara o download. Separado do
//   componente por causa do react-refresh (um arquivo de componentes não exporta
//   funções). Os dois caem no mesmo chunk dinâmico, fora do bundle principal.
//
// FUNÇÕES
//   safeName(character): o nome de arquivo.
//   pdfPortrait(src): o retrato convertido para PNG pelo canvas, quando preciso.
//   creaturesOrNone(db): o bestiário da fonte ativa, para a seção Summons & forms;
//    só carrega com a seção ligada, e a falha deixa a seção vazia.
//   exportCharacterPdf(character, derived, db, options): registra as fontes, gera
//     a ficha com as opções do jogador e baixa.
//
// DECISÕES E ARMADILHAS
//   - O @react-pdf só lê PNG e JPEG, e o retrato do app é WebP (o upload é
//     reduzido para WebP em imageFile.js) ou GIF: sem a conversão ele sumia da
//     ficha. A conversão é do navegador (canvas), por isso mora aqui e não no
//     sheetModel, que é puro.
//   - Retrato remoto sem CORS (todo retrato sugerido, do i.pinimg.com) é lido pelo
//     cache wsrv.nl (loadCorsImage); se nem assim, sai sem imagem e nunca
//     derruba a ficha.
// -----------------------------------------------------------------------------

import { pdf } from '@react-pdf/renderer';
import CharacterSheet from './CharacterSheetDoc';
import { buildSheetModel } from './sheetModel';
import { measureSheet } from './measure';
import { registerPdfFonts } from './fonts';
import { loadCorsImage } from '../data/imageProxy';
import { normalizePdfOptions } from './pdfOptions';
import { creaturesFor } from '../data/creatures';
import { readSource } from '../data/dataSource';

/** Um nome de arquivo seguro. */
const safeName = (character) => (character.meta?.name || 'character').replace(/[^\w.-]+/g, '_');

const PORTRAIT_SIDE = 600;

/** O retrato num formato que o PDF lê (PNG ou JPEG), ou null. */
async function pdfPortrait(src) {
  if (!src) return null;
  if (/^data:image\/(png|jpe?g);/i.test(src)) return src;
  try {
    const img = await loadCorsImage(src);
    const scale = Math.min(1, PORTRAIT_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

/** O bestiário da fonte ativa para a seção Summons & forms; sem ele a seção sai vazia. */
async function creaturesOrNone(db) {
  try {
    return await creaturesFor(db, await readSource());
  } catch {
    return [];
  }
}

/**
 * Gera o PDF da ficha preenchida e baixa.
 * @param {object} character
 * @param {object} derived
 * @param {object} db
 * @param {object} [options] as opções do pdfOptions
 */
export async function exportCharacterPdf(character, derived, db, options) {
  registerPdfFonts();
  const portrait = await pdfPortrait(character.meta?.portrait);
  const bestiary = normalizePdfOptions(options).sections.creatures ? await creaturesOrNone(db) : [];
  const model = await measureSheet(buildSheetModel({ ...character, meta: { ...character.meta, portrait } }, derived, db, options, { bestiary }));
  const blob = await pdf(<CharacterSheet model={model} />).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName(character)}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}

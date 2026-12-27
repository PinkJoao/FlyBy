// =============================================================================
// creatureArt: a arte grande de uma criatura, pedida só quando alguém a abre
// =============================================================================
// O QUE FAZ
//   O bestiário do 5e.tools guarda a arte em arquivos à parte, um por livro. Ao tocar no token de uma criatura, lê o do livro dela
//   e devolve as imagens.
//
// FUNÇÕES
//   artOf(raw, source): as imagens ({ src, credit }), ou nenhuma. `source` é a fonte de dados configurada.
//   fileOf(book, base): as entradas de arte de um livro, lidas uma vez. entryOf(name, book, base, depth): a de uma criatura, seguindo o `_copy`.
//
// DECISÕES E ARMADILHAS
//   - Fica só na memória: são 5,7 MB no total, e cada livro é pequeno.
//   - Sem fonte configurada, sem arte: o pacote do SRD não traz imagens. Uma falha devolve nada, e a próxima vez tenta de novo.
// -----------------------------------------------------------------------------

import { imgUrl } from '../components/common/media';
import { fetchWithMirrors, MISSING } from './fetcher';

const MAX_COPIES = 4;
const files = new Map();

/** As entradas de arte de um livro. */
async function fileOf(book, base) {
  const read = async (path) => {
    const key = `${base}|${path}`;
    if (!files.has(key)) files.set(key, fetchWithMirrors(path, undefined, [base]).catch((e) => { files.delete(key); throw e; }));
    const got = await files.get(key);
    return got === MISSING ? null : got;
  };
  const name = (await read('bestiary/fluff-index.json'))?.[book];
  return name ? (await read(`bestiary/${name}`))?.monsterFluff ?? [] : [];
}

/** A entrada de arte de uma criatura, com as imagens de quem ela copia. */
async function entryOf(name, book, base, depth = 0) {
  const entry = (await fileOf(book, base)).find((f) => f.name === name && f.source === book);
  if (!entry?._copy || entry.images || depth >= MAX_COPIES) return entry ?? null;
  return entryOf(entry._copy.name, entry._copy.source, base, depth + 1);
}

/** As imagens grandes de uma criatura. */
export async function artOf(raw, source) {
  if (!source?.base || !raw?.name || !raw.source) return [];
  try {
    const own = await entryOf(raw.name, raw.source, source.base);
    return (own?.images ?? []).filter((i) => i.href).map((i) => ({ src: imgUrl(i.href), credit: i.credit }));
  } catch {
    return [];
  }
}

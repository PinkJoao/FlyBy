// =============================================================================
// ownCreature: uma criatura do mestre ("My creatures"), guardada no aparelho e válida em toda campanha
// =============================================================================
// O QUE FAZ
//   A criatura parte de uma do bestiário (`base`, só a referência) ou de um bloco em branco (`block`), com o patch, o nome, a
//   imagem e as notas dela (DDL-0472). No bestiário ela entra como um bloco comum, com a fonte `mine-<id>`: quem procura
//   uma criatura pelo nome e pela fonte acha a do mestre sem saber que é dele.
//
// FUNÇÕES
//   isOwn(source), ownId(source): a fonte é de uma criatura do mestre, e o id dela. sourceLabel(source): "Mine", ou a própria fonte.
//   ownRef(item): `{ name, source }`, o que a aventura guarda.
//   createOwn(opts), migrateOwn(raw): a criatura, e a coerção do que veio de um arquivo ou do banco (null se não serve).
//   baseOf(item, list): o bloco de partida, sem o patch, com o nome dela; null quando a fonte ativa não tem a criatura.
//   resolveOwn(item, list): o bloco pronto, com `own: { id, img, notes }`. withOwn(list, items): o bestiário com as dele.
//   ownIdsIn(value): os ids citados num arquivo, numa cena ou numa aventura. text(v): só texto.
//
// DECISÕES E ARMADILHAS
//   - Só a referência e as mudanças ficam guardadas: o texto do livro nunca vai para o arquivo de quem exporta (C7).
//   - O nome na referência é o de quando ela entrou na cena; a tela mostra o de agora, que vem do bloco. A busca é só pela fonte.
//   - O token do livro é montado pelo nome e pela fonte do bloco: a cópia o leva escrito, porque troca os dois.
// -----------------------------------------------------------------------------

import { applyCreaturePatch } from '../engine/creaturePatch';
import { makeId } from './character';

const PREFIX = 'mine-';
/** Só texto. */
const text = (v) => (typeof v === 'string' ? v : '');

/** A fonte é de uma criatura do mestre? */
export const isOwn = (source) => String(source ?? '').startsWith(PREFIX);

/** O id da criatura desta fonte, ou null. */
export const ownId = (source) => (isOwn(source) ? String(source).slice(PREFIX.length) : null);

/** A fonte como aparece na tela. */
export const sourceLabel = (source) => (isOwn(source) ? 'Mine' : source);

/** A referência que a aventura guarda. */
export const ownRef = (item) => ({ name: item.name, source: `${PREFIX}${item.id}` });

/** Uma criatura nova. */
export function createOwn({ name = 'New creature', base = null, block = null, patch = {}, img = null, notes = '' } = {}) {
  return { id: makeId(), name: text(name).trim() || 'New creature', base: block ? null : base, block, patch, img, notes, updatedAt: new Date().toISOString() };
}

/** A criatura salva na forma atual, ou null. */
export function migrateOwn(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const base = src.base && text(src.base.name) ? { name: src.base.name, source: text(src.base.source) } : null;
  const block = src.block && typeof src.block === 'object' ? src.block : null;
  if (!text(src.id) || (!base && !block)) return null;
  return {
    ...createOwn({ name: src.name, base, block, patch: src.patch && typeof src.patch === 'object' ? src.patch : {}, img: text(src.img) || null, notes: text(src.notes) }),
    id: src.id,
    updatedAt: text(src.updatedAt) || new Date().toISOString(),
  };
}

/** O bloco de partida, sem as mudanças. */
export function baseOf(item, list) {
  const book = item.block ?? (list ?? []).find((m) => m.name === item.base.name && m.source === item.base.source);
  if (!book) return null;
  const out = { ...book, name: item.name, ...(book.hasToken && !book.token ? { token: { name: book.name, source: book.source } } : {}) };
  delete out.reprintedAs;
  return out;
}

/** O bloco pronto, como o bestiário o entrega. */
export function resolveOwn(item, list) {
  const base = baseOf(item, list);
  return base && { ...applyCreaturePatch(base, item.patch), name: item.name, source: ownRef(item).source, own: { id: item.id, img: item.img, notes: item.notes } };
}

/** O bestiário com as criaturas do mestre na frente. */
export function withOwn(list, items) {
  if (!items?.length) return list ?? [];
  return [...items.map((x) => resolveOwn(x, list)).filter(Boolean), ...(list ?? [])];
}

/** Os ids das criaturas do mestre citadas neste valor. */
export const ownIdsIn = (value) => [...new Set([...JSON.stringify(value ?? null).matchAll(/"mine-([\w-]+)"/g)].map((m) => m[1]))];

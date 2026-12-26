// =============================================================================
// rowModel: o que uma linha do painel mostra, em que prateleira ela fica e como a busca a põe na ordem
// =============================================================================
// O QUE FAZ
//   Puro. Tira de uma entity os dados da linha (nome, frase, fatos, desenho), agrupa os resultados em prateleiras e ordena a busca pelo nome:
//   o igual, o que começa, o que contém e, à parte, o que só aparece no texto (DDL-0495).
//
// FUNÇÕES
//   rowOf(item, entity, db): { title, sub, subFull, line, facts, thumb }, com cache.
//   entriesOf(raw): as entradas da regra, também de um item que é só índice.
//   lineOf(raw, entity, db, card): a frase da linha. thumbOf(raw, entity, db): o desenho ou a arte.
//   textOf(raw): o texto corrido da regra, em minúsculas, para a busca; com cache.
//   nameRank(item, query): 0 igual, 1 começa, 2 começa uma palavra, 3 contém no nome, 4 contém no resto do que se busca, 5 só no texto.
//   searchShelves(items, query): as prateleiras de uma busca.
//   shelvesOf(items, entity, { query, sortValue, locked, recent }): as prateleiras: { key, label, items, folded }.
//   factsIn(row, shelf): os fatos da linha, sem o que o nome da prateleira já diz.
//   isFolded(shelf, folds): a prateleira está fechada? shownOf(shelves, { limit, folds, searching }): as linhas que cada uma desenha nesta leva.
//   factsOf(entity, raw, db): os fatos do livro por rótulo, para a comparação; o que não tem rótulo no `meta` entra em "Kind".
//
// DECISÕES E ARMADILHAS
//   - A entity não declara nada a mais para ter linha: a frase vem de `line`, senão do `text` do card, senão do começo do texto da regra, e os
//     fatos vêm do `meta` e das etiquetas do card. Uma entity nova já nasce legível.
//   - `entity.shelf` é { of(raw, db), label(key), order, sort }: `sort` é a ordem que a prateleira repete; com ela em uso, a ordem das
//     prateleiras é a dos resultados (do nível 9 ao 0), senão é a declarada.
//   - O que ainda não está aberto a esta ficha (`locked`) vai para o fim, numa prateleira fechada: avisa, nunca impede.
//   - Uma prateleira só não tem título: seria uma linha a menos na tela para não dizer nada.
//   - O cache é por item (o SelectorPanel cria os itens por entity e db), porque a mesma perícia tem cards diferentes em cada ficha.
// -----------------------------------------------------------------------------

import { imgUrl } from '../components/common/media';
import { flatText, saying } from './blurb';
import { cardTags } from './cardTags';
import { featureIcon } from './featureIcon';

export const LOCKED = 'locked';
export const RECENT = 'recent';

const rows = new WeakMap();
const texts = new WeakMap();

const entriesOf = (raw) => raw?.entries ?? raw?.ruleEntry?.entries ?? raw?.raw?.entries ?? raw?.glossary?.raw?.entries ?? raw?.glossary?.ruleEntry?.entries ?? [];

/** O texto corrido da regra, em minúsculas. */
export function textOf(raw) {
  let text = texts.get(raw);
  if (text === undefined) {
    text = flatText(entriesOf(raw)).toLowerCase();
    texts.set(raw, text);
  }
  return text;
}

/** A frase da linha. */
export function lineOf(raw, entity, db, card) {
  const own = entity.line?.(raw, db);
  if (own) return own;
  if (card.text) return card.text;
  const teaser = entity.teaser?.(raw, db);
  return saying(teaser?.length ? teaser : (entity.entries?.(raw, db) ?? entriesOf(raw))) || (entity.cardExtra?.(raw, db) ?? []).join(', ');
}

/** A miniatura: a da entity, a primeira arte do que tem carrossel, ou o desenho do que a coisa faz. */
export function thumbOf(raw, entity, db) {
  if (entity.thumb) return entity.thumb(raw, db);
  const icon = entity.icon?.(raw, db) ?? featureIcon(raw.name ?? '', flatText(entriesOf(raw)));
  const art = entity.carousel ? (entity.fluff?.(raw, db)?.images ?? []).find((i) => i.href) : null;
  return { src: art ? imgUrl(art.href) : null, icon, tint: entity.tint?.(raw, db) ?? null };
}

/** Os dados da linha de um item. */
export function rowOf(item, entity, db) {
  let row = rows.get(item);
  if (row) return row;
  const { raw } = item;
  const card = entity.card(raw, db);
  const tags = cardTags(raw?.srd51 ? { ...card, badges: [{ text: 'Legacy (SRD 5.1)', tone: 'neutral' }, ...(card.badges ?? [])] } : card);
  row = {
    title: card.title,
    sub: card.subtitle ?? null,
    subFull: card.subtitleFull ?? card.subtitle ?? null,
    line: lineOf(raw, entity, db, card),
    facts: [
      ...String(card.meta ?? '').split(' · ').filter(Boolean).map((text) => ({ text })),
      ...tags.map((t) => ({ ...t, tag: true })),
    ],
    thumb: thumbOf(raw, entity, db),
  };
  rows.set(item, row);
  return row;
}

/** Quão perto do nome a busca chega. */
export function nameRank(item, query) {
  const q = query.trim().toLowerCase();
  const name = String(item.raw?.name ?? '').toLowerCase();
  if (name === q) return 0;
  if (name.startsWith(q) || item.searchText.startsWith(q)) return 1;
  if (name.includes(` ${q}`)) return 2;
  if (name.includes(q)) return 3;
  return item.searchText.includes(q) ? 4 : 5;
}

/** As prateleiras de uma busca: o que casa pelo nome e o que só casa no texto. */
export function searchShelves(items, query) {
  const ranked = items.map((item, at) => ({ item, at, rank: nameRank(item, query) })).sort((a, b) => a.rank - b.rank || a.at - b.at);
  const best = ranked.filter((x) => x.rank < 5).map((x) => x.item);
  const inText = ranked.filter((x) => x.rank === 5).map((x) => x.item);
  return [
    best.length && { key: 'best', label: 'Best matches', items: best },
    inText.length && { key: 'text', label: 'Found in the text', items: inText },
  ].filter(Boolean);
}

/** As prateleiras dos resultados. */
export function shelvesOf(items, entity, { db, query = '', sortValue = null, locked = null, recent = [] } = {}) {
  if (query.trim()) return searchShelves(items, query);
  const open = locked ? items.filter((it) => !locked(it.raw)) : items;
  const shut = locked ? items.filter((it) => locked(it.raw)) : [];
  let out = [{ key: 'all', label: '', items: open }];
  if (entity.shelf) {
    const groups = new Map();
    for (const it of open) {
      const key = entity.pinned?.(it.raw) ? '' : entity.shelf.of(it.raw, db);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(it);
    }
    out = [...groups].map(([key, list]) => ({ key, label: key === '' ? '' : (entity.shelf.label?.(key) ?? key), items: list }));
    const order = entity.shelf.order;
    if (order && sortValue !== entity.shelf.sort) {
      const place = (key) => (key === '' ? -1 : order.includes(key) ? order.indexOf(key) : order.length);
      out.sort((a, b) => place(a.key) - place(b.key));
    }
  }
  out = out.filter((s) => s.items.length);
  if (recent.length) out.unshift({ key: RECENT, label: 'Read lately', items: recent });
  if (shut.length) out.push({ key: LOCKED, label: 'Not open yet', items: shut, folded: open.length > 0 });
  if (out.length === 1 && out[0].key !== LOCKED) return [{ ...out[0], label: '' }];
  return out.map((s) => (s.key === 'all' ? { ...s, label: 'Open to you' } : s));
}

/** Os fatos da linha, sem o que a prateleira já diz. */
export function factsIn(row, shelf) {
  const said = shelf.key === RECENT ? '' : shelf.label || '';
  return row.facts.filter((f) => !said || (f.text !== shelf.key && !said.toLowerCase().startsWith(f.text.toLowerCase())));
}

/** A prateleira está fechada? */
export function isFolded(shelf, folds) {
  return shelf.label !== '' && (folds?.[shelf.key] ?? !!shelf.folded);
}

/** O que cada prateleira mostra, até a leva acabar. */
export function shownOf(shelves, { limit, folds, searching }) {
  const out = [];
  let left = limit;
  for (const shelf of shelves) {
    const shut = !searching && isFolded(shelf, folds);
    const shown = shut ? [] : shelf.items.slice(0, Math.max(0, left));
    left -= shown.length;
    out.push({ shelf, shut, shown });
  }
  return out;
}

/** Os fatos de uma opção, por rótulo. */
export function factsOf(entity, raw, db) {
  const out = new Map();
  const card = entity.card(raw, db);
  for (const m of entity.meta?.(raw, db) ?? []) {
    const label = m.label ?? 'Kind';
    out.set(label, [out.get(label), String(m.value)].filter(Boolean).join(', '));
  }
  const line = lineOf(raw, entity, db, card);
  if (line) out.set('In short', line);
  if (raw.source) out.set('Source', raw.source);
  return out;
}

// =============================================================================
// roster: a busca, ordenação e agrupamento do roster
// =============================================================================
// O QUE FAZ
//   Extraído da Home para ser testável sem DOM: recebe os personagens e as opções
//   da barra, e devolve grupos { key, items } (um grupo `key: null` sem
//   agrupamento).
//
// FUNÇÕES
//   cap(s), nameOf(c): texto.
//   primaryClass(c): a classe principal (a original, ou a primeira com id).
//   stamp(v): uma data salva (ISO, ou número nos testes antigos) em milissegundos.
//   playedAt(c, seen): quando se jogou com ele pela última vez; sem isso, quando foi mexido ou criado.
//   shapeOf(c, snap): { hp, max, word } de quem está ferido, pela foto do rosterStore; null inteiro, sem foto, ou com a foto de outro nível.
//   orderRoster(characters, opts): os grupos; `seen` são as fotos (o "Last played"); `reverse` inverte a ordenação
//     escolhida (cada uma tem a sua direção natural: nível e criação, do maior e
//     do mais recente).
//   orderCampaigns(campaigns, opts): a lista do lado Campaigns, pela busca no nome
//     e pela ordem (nome, ou o mais recente mexido primeiro).
//
// DECISÕES E ARMADILHAS
//   - "Recent" comparava subtraindo as datas: com as strings ISO que o app grava dava
//     NaN e a ordem não mudava (os testes usavam números). Agora passa pelo stamp.
// -----------------------------------------------------------------------------

import { totalLevel } from '../schema/character';

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const nameOf = (c) => c?.meta?.name || '';

/** A classe principal de um personagem. */
export function primaryClass(c) {
  const classes = c?.classes ?? [];
  const cls = classes.find((x) => x.isOriginalClass && x.classId) ?? classes.find((x) => x.classId);
  return cls?.classId ? cap(cls.classId) : 'Unclassed';
}

/** Uma data salva em milissegundos (0 sem data). */
export function stamp(v) {
  if (typeof v === 'number') return v;
  const t = Date.parse(v ?? '');
  return Number.isNaN(t) ? 0 : t;
}

/** Quando se jogou com ele pela última vez. */
export const playedAt = (c, seen) => seen?.[c?.id]?.at ?? stamp(c?.meta?.updatedAt ?? c?.meta?.createdAt);

/** Como está quem não está inteiro; null para os outros. */
export function shapeOf(c, snap) {
  if (!snap?.max || snap.level !== totalLevel(c) || snap.hp >= snap.max) return null;
  const word = snap.hp <= 0 ? 'Down' : snap.hp * 2 <= snap.max ? 'Bloodied' : 'Hurt';
  return { hp: snap.hp, max: snap.max, word };
}

const SORTERS = {
  name: (a, b) => nameOf(a).localeCompare(nameOf(b)),
  level: (a, b) => totalLevel(b) - totalLevel(a) || nameOf(a).localeCompare(nameOf(b)),
  created: (a, b) => stamp(b?.meta?.createdAt) - stamp(a?.meta?.createdAt),
  class: (a, b) => primaryClass(a).localeCompare(primaryClass(b)) || nameOf(a).localeCompare(nameOf(b)),
};

/**
 * Os personagens filtrados, ordenados e agrupados.
 * @param {object[]} characters
 * @param {{ query?: string, sortBy?: string, reverse?: boolean, groupBy?: string, seen?: object }} opts
 * @returns {Array<{ key: string|null, items: object[] }>}
 */
export function orderRoster(characters, { query = '', sortBy = 'name', reverse = false, groupBy = 'none', seen = {} } = {}) {
  const q = query.trim().toLowerCase();
  let list = characters ?? [];
  if (q) list = list.filter((c) => nameOf(c).toLowerCase().includes(q) || (nameOf(c) === '' && 'unnamed'.includes(q)));

  const byPlay = (a, b) => playedAt(b, seen) - playedAt(a, seen) || nameOf(a).localeCompare(nameOf(b));
  const sorter = sortBy === 'played' ? byPlay : SORTERS[sortBy] ?? SORTERS.name;
  const sorted = [...list].sort(reverse ? (a, b) => sorter(b, a) : sorter);

  if (groupBy !== 'class') return [{ key: null, items: sorted }];

  const map = new Map();
  for (const c of sorted) {
    const k = primaryClass(c);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(c);
  }
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, items]) => ({ key, items }));
}

const CAMPAIGN_SORTERS = {
  name: (a, b) => (a?.name || '').localeCompare(b?.name || ''),
  recent: (a, b) => stamp(b?.updatedAt) - stamp(a?.updatedAt),
};

/**
 * As campanhas filtradas pela busca e ordenadas.
 * @param {object[]} campaigns
 * @param {{ query?: string, sortBy?: string, reverse?: boolean }} opts
 */
export function orderCampaigns(campaigns, { query = '', sortBy = 'recent', reverse = false } = {}) {
  const q = query.trim().toLowerCase();
  let list = campaigns ?? [];
  if (q) list = list.filter((a) => (a?.name || 'untitled campaign').toLowerCase().includes(q));
  const sorter = CAMPAIGN_SORTERS[sortBy] ?? CAMPAIGN_SORTERS.recent;
  return [...list].sort(reverse ? (a, b) => sorter(b, a) : sorter);
}

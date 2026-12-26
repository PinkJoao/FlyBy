// =============================================================================
// usePanelItems: os dados do painel: a busca, os filtros, a ordem e as prateleiras
// =============================================================================
// O QUE FAZ
//   Tira da entity os itens pré-computados, as opções de filtro com as contas, a ordem e as prateleiras dos resultados. O SelectorPanel só desenha.
//
// FUNÇÕES
//   usePanelItems({ entity, db, exclude, initialFilterState, chosen, locked, recent }): { items, query, setQuery, filterState, toggle, clear, options, counts,
//     sortOptions, sort, setSort, shelves, results, inTray, activeCount }; `search` é a busca que a lista já mostra (a digitação anda na frente).
//   optionsOf(entity, items), activeCountOf(state): as opções dos filtros e quantas estão ativas.
//   useRuleText(items, query): a função que dá o texto da regra à busca, depois que os textos foram lidos em pedaços.
//
// DECISÕES E ARMADILHAS
//   - Opção FIXA que nenhum item do catálogo carrega é REMOVIDA ("zero SEMPRE", contado no catálogo cru); opção que não alcança nada AGORA vira
//     chip DESABILITADO (facetCounts, "zero AGORA"; DDL-0077, DDL-0078). Catálogo vazio (db carregando) não poda nada. Em dev, uma opção morta ao
//     lado de um valor emitido sem opção acusa um valor DIGITADO errado ("Very Rare" x "Very rare").
//   - A conta de cada opção passa antes pelo `exclude` de quem chama (as formas fora do ND, o que já foi escolhido), para bater com a lista (DDL-0199).
//   - Uma entrada `pinned` (o Custom Background, DDL-0328) vem antes de tudo, fora dos filtros e da ordem; a busca ainda vale.
//   - O que já está na bandeja (`chosen`, os ids) fica na lista, marcado, mesmo que o `exclude` o tire: sumir da vista ao ser escolhido fazia a
//     lista andar debaixo do dedo. O que o `exclude` deixa passar pode ser escolhido de novo, e não leva marca.
//   - A busca chega ao texto da regra a partir de 3 letras, e só depois que os textos foram lidos (em pedaços, sem travar a digitação): são mais
//     de oito mil no glossário (DDL-0495).
// -----------------------------------------------------------------------------

import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { NAME_SORT, sortList } from '../sorting';
import { applyFilters, cycleOption, deriveOptions, facetCounts } from './filterModel';
import { shelvesOf, textOf } from './rowModel';

const TEXT_CHUNK = 600;
const TEXT_FROM = 3;

/** O texto da regra para a busca, quando já foi lido. */
function useRuleText(items, query) {
  const wanted = query.trim().length >= TEXT_FROM;
  const [readFor, setReadFor] = useState(null);
  useEffect(() => {
    if (!wanted || readFor === items) return undefined;
    let at = 0;
    let timer = 0;
    const step = () => {
      for (const it of items.slice(at, at + TEXT_CHUNK)) textOf(it.raw);
      at += TEXT_CHUNK;
      if (at < items.length) timer = setTimeout(step, 0);
      else setReadFor(items);
    };
    timer = setTimeout(step, 0);
    return () => clearTimeout(timer);
  }, [wanted, items, readFor]);
  return wanted && readFor === items ? textOf : undefined;
}

/** As opções de cada filtro, sem as que nenhum item carrega. */
function optionsOf(entity, items) {
  const declared = {};
  for (const f of entity.filters) {
    declared[f.id] = f.derive
      ? deriveOptions(items, f.id).map((v) => ({ value: v, label: v }))
      : (f.options ?? []).map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
  }
  if (items.length === 0) return declared;
  const total = facetCounts(items, { filterIds: entity.filters.map((f) => f.id) });
  const out = {};
  for (const f of entity.filters) {
    out[f.id] = declared[f.id].filter((o) => total[f.id][o.value]);
    if (import.meta.env?.DEV && out[f.id].length < declared[f.id].length) {
      const covered = new Set(declared[f.id].map((o) => o.value));
      const uncovered = Object.keys(total[f.id]).filter((v) => !covered.has(v));
      if (uncovered.length) {
        const dead = declared[f.id].filter((o) => !total[f.id][o.value]).map((o) => o.value);
        console.warn(
          `[SelectorPanel] ${entity.type}/${f.id}: opção sem nenhum item (${dead.join(', ')}) ` +
            `enquanto o filtro emite valor sem opção (${uncovered.join(', ')}). ` +
            'Provável divergência entre o valor declarado e o do precompute.',
        );
      }
    }
  }
  return out;
}

const NONE = [];

/** Os dados do painel. */
export default function usePanelItems({ entity, db, exclude, initialFilterState, chosen = null, locked = null, recent = NONE }) {
  const [query, setQuery] = useState('');
  const [filterState, setFilterState] = useState(initialFilterState ?? entity?.initialFilterState ?? {});

  const items = useMemo(() => entity.list(db).map((r) => ({ id: entity.idOf(r), raw: r, ...entity.precompute(r, db) })), [entity, db]);
  const options = useMemo(() => optionsOf(entity, items), [entity, items]);
  const search = useDeferredValue(query);
  const ruleText = useRuleText(items, search);

  const filtered = useMemo(() => applyFilters(items, { query: search, filterState, textOf: ruleText }), [items, search, filterState, ruleText]);
  const countable = useMemo(() => (exclude ? items.filter((it) => !exclude(it.raw)) : items), [items, exclude]);
  const counts = useMemo(
    () => facetCounts(countable, { query: search, filterState, filterIds: entity.filters.map((f) => f.id), textOf: ruleText }),
    [countable, search, filterState, entity.filters, ruleText],
  );

  const sortOptions = useMemo(() => {
    const own = (entity.sorts ?? []).map((o) => ({ ...o, keyOf: o.keyOf && ((raw) => o.keyOf(raw, db)) }));
    return entity.naturalSort ? [entity.naturalSort, NAME_SORT, ...own] : [NAME_SORT, ...own];
  }, [entity, db]);
  const [sort, setSort] = useState(() => ({ value: sortOptions[0].value, dir: sortOptions[0].defaultDir ?? 'asc' }));
  const activeSort = sortOptions.find((o) => o.value === sort.value) ?? sortOptions[0];

  const inTray = (it) => !!chosen?.has(it.id) && !!exclude?.(it.raw);
  const sorted = useMemo(() => {
    const kept = exclude ? filtered.filter((it) => chosen?.has(it.id) || !exclude(it.raw)) : filtered;
    const list = sortList(kept, { option: activeSort, dir: sort.dir, rawOf: (it) => it.raw });
    if (!entity.pinned) return list;
    const pinned = applyFilters(items, { query: search, filterState: {} }).filter((it) => entity.pinned(it.raw));
    return [...pinned, ...list.filter((it) => !entity.pinned(it.raw))];
  }, [filtered, exclude, chosen, activeSort, sort.dir, entity, items, search]);

  const lately = useMemo(() => recent.map((id) => items.find((it) => it.id === id)).filter(Boolean), [recent, items]);
  const shelves = useMemo(
    () => shelvesOf(sorted, entity, { db, query: search, sortValue: sort.value, locked, recent: activeCountOf(filterState) ? NONE : lately }),
    [sorted, entity, db, search, sort.value, locked, lately, filterState],
  );
  const results = useMemo(() => shelves.filter((s) => s.key !== 'recent').flatMap((s) => s.items), [shelves]);

  const toggle = (id, value, mode) => {
    setFilterState((prev) => {
      const next = { ...prev, [id]: { ...(prev[id] ?? {}) } };
      const to = mode === undefined ? cycleOption(next[id][value]) : mode;
      if (to) next[id][value] = to;
      else delete next[id][value];
      return next;
    });
  };

  return {
    items,
    query,
    search,
    setQuery,
    filterState,
    toggle,
    clear: () => setFilterState({}),
    options,
    counts,
    sortOptions,
    sort: { value: activeSort.value, dir: sort.dir },
    setSort,
    shelves,
    results,
    inTray,
    activeCount: activeCountOf(filterState),
  };
}

/** Quantas opções de filtro estão ativas. */
function activeCountOf(state) {
  return Object.values(state).reduce((n, opts) => n + Object.values(opts).filter(Boolean).length, 0);
}

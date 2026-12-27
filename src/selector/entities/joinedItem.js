// =============================================================================
// joinedItem: os itens com as variantes mágicas de um mesmo item numa linha só
// =============================================================================
// O QUE FAZ
//   As variantes geradas ("+1 Longsword", "+1 Dagger", mais de 2.700) viram a linha do item mágico de que saíram, "+1 Weapon": o catálogo cai de 4.529
//   para 2.184 linhas. É a base da loja (selector/shopEntity.js) e dos itens do glossário.
//
// FUNÇÕES
//   joinedItems(db): os itens, memoizado por db. variantsOf(raw): os itens de verdade de uma linha juntada, ou null.
//   priceText(raw, db): "from ~1,010gp". Exporta joinedItemEntity.
//
// DECISÕES E ARMADILHAS
//   - Só se juntam grupos de dois ou mais; o nome inteiro de uma variante continua achando a linha dela (o searchText leva todos).
//   - A linha juntada não é um item do catálogo: quem compra ou guarda precisa da variante.
// -----------------------------------------------------------------------------

import { itemValue } from '../../engine/magicItemPrice';
import itemEntity, { formatCopper } from './item';

const joins = new WeakMap();

/** Os itens de uma linha juntada. */
export function variantsOf(raw) {
  return raw?._variants ?? null;
}

/** Os itens com as variantes juntas. */
export function joinedItems(db) {
  let list = joins.get(db);
  if (list) return list;
  const groups = new Map();
  list = [];
  for (const raw of itemEntity.list(db)) {
    if (!raw._variantName) {
      list.push(raw);
      continue;
    }
    const key = `${raw._variantName}|${raw.source}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(raw);
  }
  for (const all of groups.values()) {
    if (all.length === 1) {
      list.push(all[0]);
      continue;
    }
    const [first] = all;
    const rarities = new Set(all.map((r) => r.rarity));
    list.push({ ...first, name: first._variantName, weight: undefined, baseItem: undefined, _variants: all, rarity: rarities.size === 1 ? first.rarity : 'varies' });
  }
  if (db) joins.set(db, list);
  return list;
}

/** O preço da linha: o menor das variantes, com "from" quando mudam. */
export function priceText(raw, db) {
  const values = variantsOf(raw).map((v) => itemValue(v, db)).filter((v) => v != null);
  if (!values.length) return null;
  const [min, max] = [Math.min(...values), Math.max(...values)];
  return `${min === max ? '' : 'from '}~${formatCopper(min)}`;
}

const joinedItemEntity = {
  ...itemEntity,
  list: joinedItems,
  precompute: (raw, db) => {
    const base = itemEntity.precompute(raw, db);
    const all = variantsOf(raw);
    if (!all) return base;
    const parts = all.map((v) => itemEntity.precompute(v, db));
    const filterValues = Object.fromEntries(Object.keys(base.filterValues).map((key) => [key, [...new Set(parts.flatMap((p) => p.filterValues[key] ?? []))]]));
    return { searchText: [base.searchText, ...all.map((v) => v.name.toLowerCase())].join(' '), filterValues };
  },
  line: (raw, db) => (variantsOf(raw) ? itemEntity.line({ ...variantsOf(raw)[0], rarity: 'rare' }, db) : itemEntity.line(raw, db)),
  card: (raw, db) => {
    const card = itemEntity.card(raw, db);
    const all = variantsOf(raw);
    return all ? { ...card, meta: [`${all.length} kinds`, priceText(raw, db)].filter(Boolean).join(' · ') } : card;
  },
  meta: (raw, db) => {
    const all = variantsOf(raw);
    if (!all) return itemEntity.meta(raw, db);
    const own = itemEntity.meta(all[0], db).filter((m) => ['Rarity', 'Attunement'].includes(m.label));
    const price = priceText(raw, db);
    return [...own, ...(price ? [{ label: 'Price', value: price }] : []), { label: 'Kinds', value: all.map((v) => v._baseName ?? v.name).join(', ') }];
  },
  window: (raw, opts) => {
    const all = variantsOf(raw);
    if (!all) return itemEntity.window(raw, opts);
    const { line, shown } = itemEntity.window(all[0], { ...opts, who: null });
    return { line: [{ text: `${all.length} kinds` }, ...line.slice(1)], shown };
  },
  entries: (raw, db) => (variantsOf(raw) ? variantsOf(raw)[0].entries ?? [] : itemEntity.entries(raw, db)),
};

export default joinedItemEntity;

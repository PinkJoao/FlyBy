// =============================================================================
// shopEntity: os itens como a loja os mostra: o que dá para pagar e o que se sabe usar
// =============================================================================
// O QUE FAZ
//   Os itens juntados (entities/joinedItem.js) com dois filtros desta ficha, "I can pay" e "I know how to use", e o aviso "Not trained" na linha.
//
// FUNÇÕES
//   makeShopEntity(db, { character, derived }): a entity.
//
// DECISÕES E ARMADILHAS
//   - "I can pay" conta a bolsa de quando a loja abriu, sem descontar o carrinho: a lista não pode encolher enquanto se compra.
//   - Não saber usar é um aviso na linha, nunca um impedimento: a compra pode ser para outra pessoa.
// -----------------------------------------------------------------------------

import { toCopper } from '../engine/currency';
import { itemValue } from '../engine/magicItemPrice';
import { itemWho } from '../engine/itemReading';
import { isTrained } from '../engine/whatIf';
import joinedItemEntity, { variantsOf } from './entities/joinedItem';

const PAY = 'I can pay';
const TRAINED = 'I know how to use';

/** A entity da loja. */
export function makeShopEntity(db, { character, derived }) {
  const purse = toCopper(character?.currency);
  const costs = new WeakMap();
  const costOf = (raw) => {
    if (!costs.has(raw)) costs.set(raw, (variantsOf(raw) ?? [raw]).map((v) => itemValue(v, db)).filter((v) => v != null).sort((a, b) => a - b)[0] ?? null);
    return costs.get(raw);
  };
  const trained = (raw) => (variantsOf(raw) ?? [raw]).some((v) => isTrained(derived, v));
  return {
    ...joinedItemEntity,
    type: 'shop',
    who: (raw) => itemWho({ character, derived, raw: variantsOf(raw)?.[0] ?? raw }),
    precompute: (raw) => {
      const base = joinedItemEntity.precompute(raw, db);
      const cost = costOf(raw);
      return { ...base, filterValues: { ...base.filterValues, pay: cost != null && cost <= purse ? [PAY] : [], use: trained(raw) ? [TRAINED] : [] } };
    },
    filters: [{ id: 'pay', header: 'Purse', options: [PAY] }, { id: 'use', header: 'Training', options: [TRAINED] }, ...joinedItemEntity.filters],
    quick: [['pay', PAY], ['use', TRAINED], ...joinedItemEntity.quick],
    card: (raw) => {
      const card = joinedItemEntity.card(raw, db);
      return trained(raw) ? card : { ...card, badges: [...(card.badges ?? []), { text: 'Not trained', tone: 'red' }] };
    },
    meta: (raw) => joinedItemEntity.meta(raw, db).filter((m) => m.label !== 'Kinds'),
    sorts: joinedItemEntity.sorts.map((s) => (s.value === 'price' ? { ...s, keyOf: costOf } : s)),
  };
}

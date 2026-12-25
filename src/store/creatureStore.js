// =============================================================================
// creatureStore: as criaturas do mestre abertas na tela (DDL-0472)
// =============================================================================
// O QUE FAZ
//   A lista das "My creatures", carregada na primeira vez que alguém pede o bestiário (useBestiary). Gravar muda a lista na
//   hora, e com ela o bloco em toda tela aberta.
//
// CAMPOS
//   items, loaded: a lista, e se já foi lida do aparelho.
//   load(), save(item), remove(id): lê, grava e apaga. getById(id): uma delas, ou null.
// -----------------------------------------------------------------------------

import { create } from 'zustand';
import * as repo from '../data/creatureRepo';

const useCreatureStore = create((set, get) => ({
  items: [],
  loaded: false,

  /** Lê a lista do aparelho. */
  load: async () => set({ items: await repo.listOwn(), loaded: true }),

  /** Grava uma criatura e devolve como ficou. */
  save: async (item) => {
    const saved = await repo.saveOwn(item);
    set({ items: [...get().items.filter((x) => x.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name)) });
    return saved;
  },

  /** Apaga uma criatura. */
  remove: async (id) => {
    await repo.removeOwn(id);
    set({ items: get().items.filter((x) => x.id !== id) });
  },

  /** Uma criatura pelo id. */
  getById: (id) => get().items.find((x) => x.id === id) ?? null,
}));

export default useCreatureStore;

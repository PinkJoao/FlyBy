// =============================================================================
// adventureStore: o estado das aventuras (Zustand)
// =============================================================================
// O QUE FAZ
//   A lista de aventuras em memória para a UI, sincronizada com o IndexedDB pelo
//   adventureRepo, como o characterStore para os personagens. O lado Adventures da
//   Home e a página da aventura leem daqui.
//
// FUNÇÕES
//   useAdventureStore: o store. Ações:
//     load(): carrega a lista (idempotente).
//     create(opts), save(adventure), remove(id, opts): o CRUD; remove devolve os ids
//       dos personagens apagados junto, para quem chama recarregar o characterStore.
//     getById(id): uma aventura da lista.
// -----------------------------------------------------------------------------

import { create } from 'zustand';
import { createAdventure } from '../schema/adventure';
import * as repo from '../data/adventureRepo';

const useAdventureStore = create((set, get) => ({
  adventures: [],
  loaded: false,

  /** Carrega a lista do IndexedDB. */
  load: async () => {
    const adventures = await repo.listAdventures();
    set({ adventures, loaded: true });
  },

  /** Cria, grava e devolve uma aventura nova. */
  create: async (opts) => {
    const saved = await repo.saveAdventure(createAdventure(opts));
    set({ adventures: [saved, ...get().adventures] });
    return saved;
  },

  /** Grava uma aventura já modificada. */
  save: async (adventure) => {
    const saved = await repo.saveAdventure(adventure);
    set({ adventures: [saved, ...get().adventures.filter((a) => a.id !== saved.id)] });
    return saved;
  },

  /** Apaga uma aventura (com `withCharacters`, os personagens só dela). */
  remove: async (id, opts) => {
    const removed = await repo.removeAdventure(id, opts);
    set({ adventures: get().adventures.filter((a) => a.id !== id) });
    return removed;
  },

  /** Uma aventura pelo id. */
  getById: (id) => get().adventures.find((a) => a.id === id) ?? null,
}));

export default useAdventureStore;

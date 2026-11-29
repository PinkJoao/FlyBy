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
//     link(adventureId, characterId), unlink(adventureId, characterId): põe e tira um
//       personagem de jogador da aventura (o personagem fica no lado Characters).
//     forgetCharacter(characterId): tira um personagem apagado de todas as aventuras.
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

  /** Põe um personagem de jogador na aventura. */
  link: async (adventureId, characterId) => {
    const a = get().getById(adventureId);
    if (!a || a.characterIds.includes(characterId)) return a;
    return get().save({ ...a, characterIds: [...a.characterIds, characterId] });
  },

  /** Tira um personagem de jogador da aventura. */
  unlink: async (adventureId, characterId) => {
    const a = get().getById(adventureId);
    if (!a || !a.characterIds.includes(characterId)) return a;
    return get().save({ ...a, characterIds: a.characterIds.filter((c) => c !== characterId) });
  },

  /** Tira de todas as aventuras um personagem apagado. */
  forgetCharacter: async (characterId) => {
    if (!get().loaded) await get().load();
    for (const a of get().adventures.filter((x) => x.characterIds.includes(characterId))) {
      await get().unlink(a.id, characterId);
    }
  },

  /** Uma aventura pelo id. */
  getById: (id) => get().adventures.find((a) => a.id === id) ?? null,
}));

export default useAdventureStore;

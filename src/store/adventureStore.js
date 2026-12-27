// =============================================================================
// adventureStore: o estado das campanhas e das aventuras (Zustand)
// =============================================================================
// O QUE FAZ
//   As campanhas e as aventuras em memória para a UI, sincronizadas com o IndexedDB pelo adventureRepo, como o characterStore para os
//   personagens. O lado Campaigns da Home e as páginas da campanha e da aventura leem daqui.
//
// FUNÇÕES
//   useAdventureStore: o store. Ações:
//     load(): carrega as listas (idempotente), dando uma campanha às aventuras que não têm.
//     create(opts), save(adventure), remove(id): o CRUD da aventura. getById(id): uma aventura da lista.
//     reorder(ids): a ordem das aventuras de uma campanha.
//     createCampaign(opts), saveCampaign(campaign), removeCampaign(id), getCampaign(id): o mesmo, da campanha.
//     move(id, campaignId): passa a aventura para outra campanha; a que ficou vazia some, e os jogadores dela entram pela outra.
//   showNow(set, get, key, doc): mostra a mudança na hora; por dentro.
//   useCampaignOf(adventureId): a campanha de uma aventura, ou null.
//
// DECISÕES E ARMADILHAS
//   - `save` e `saveCampaign` mostram a mudança na hora e gravam em seguida, pelo motivo do characterStore (letras perdidas na digitação).
//   - Cada aventura traz o `party` da campanha dela, posto aqui e na leitura: as cenas e o combate leem o grupo sem saber da campanha.
//     Mudar o grupo é gravar a campanha; o `party` de uma aventura gravada é ignorado.
// -----------------------------------------------------------------------------

import { create } from 'zustand';
import { createAdventure } from '../schema/adventure';
import { createCampaign } from '../schema/campaign';
import * as repo from '../data/adventureRepo';
import { dropDoor, joinDoors } from './campaignKeys';

/** Põe um documento na lista antes de gravar; devolve o que desfaz se a gravação falhar. */
const showNow = (set, get, key, doc) => {
  const before = get()[key].find((d) => d.id === doc.id);
  const swap = (from, to) => set({ [key]: get()[key].map((d) => (d === from ? to : d)) });
  if (before) swap(before, doc);
  return (error) => {
    if (before) swap(doc, before);
    throw error;
  };
};

const useAdventureStore = create((set, get) => ({
  adventures: [],
  campaigns: [],
  loaded: false,

  /** Carrega as listas do IndexedDB. */
  load: async () => {
    await repo.settleCampaigns();
    const [adventures, campaigns] = await Promise.all([repo.listAdventures(), repo.listCampaigns()]);
    set({ adventures, campaigns, loaded: true });
  },

  /** Cria, grava e devolve uma aventura nova. */
  create: async (opts) => get().save(createAdventure(opts)),

  /** Grava uma aventura já modificada. */
  save: async (adventure) => {
    const back = showNow(set, get, 'adventures', adventure);
    const row = await repo.saveAdventure(adventure).catch(back);
    const saved = { ...row, party: get().getCampaign(row.campaignId)?.party ?? [] };
    const now = get().getById(saved.id);
    if (!now || now === adventure) set({ adventures: [saved, ...get().adventures.filter((a) => a.id !== saved.id)] });
    return saved;
  },

  /** Apaga uma aventura com as cenas e os NPCs dela. */
  remove: async (id) => {
    await repo.removeAdventure(id);
    set({ adventures: get().adventures.filter((a) => a.id !== id) });
  },

  /** A ordem das aventuras de uma campanha. */
  reorder: async (ids) => {
    set({ adventures: get().adventures.map((a) => (ids.includes(a.id) ? { ...a, order: ids.indexOf(a.id) + 1 } : a)) });
    await repo.orderAdventures(ids);
  },

  /** Uma aventura pelo id. */
  getById: (id) => get().adventures.find((a) => a.id === id) ?? null,

  /** Cria, grava e devolve uma campanha nova. */
  createCampaign: async (opts) => get().saveCampaign(createCampaign(opts)),

  /** Grava uma campanha já modificada, e o grupo novo dela nas aventuras. */
  saveCampaign: async (campaign) => {
    const back = showNow(set, get, 'campaigns', campaign);
    const saved = await repo.saveCampaign(campaign).catch(back);
    const now = get().getCampaign(saved.id);
    if (now && now !== campaign) return saved;
    set({
      campaigns: [saved, ...get().campaigns.filter((c) => c.id !== saved.id)],
      adventures: get().adventures.map((a) => (a.campaignId === saved.id ? { ...a, party: saved.party } : a)),
    });
    return saved;
  },

  /** Apaga uma campanha com tudo que é dela. */
  removeCampaign: async (id) => {
    await repo.removeCampaign(id);
    dropDoor(id);
    set({ campaigns: get().campaigns.filter((c) => c.id !== id), adventures: get().adventures.filter((a) => a.campaignId !== id) });
  },

  /** Uma campanha pelo id. */
  getCampaign: (id) => get().campaigns.find((c) => c.id === id) ?? null,

  /** Passa uma aventura para outra campanha. */
  move: async (id, campaignId) => {
    const from = get().getById(id)?.campaignId;
    await repo.moveAdventure(id, campaignId);
    await get().load();
    if (from && !get().getCampaign(from)) joinDoors(from, campaignId);
  },
}));

export default useAdventureStore;

/** A campanha de uma aventura, ou null. */
export const useCampaignOf = (adventureId) => useAdventureStore((s) => {
  const id = s.adventures.find((a) => a.id === adventureId)?.campaignId;
  return s.campaigns.find((c) => c.id === id) ?? null;
});

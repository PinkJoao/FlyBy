// =============================================================================
// campaignKeys: as chaves das campanhas que este aparelho conduz ou joga
// =============================================================================
// O QUE FAZ
//   Guarda o QR fixo de cada campanha do mestre com o passe de cada jogador aceito, e, do lado do jogador, em quais campanhas cada
//   personagem está (DDL-0455).
//
// FUNÇÕES
//   useCampaignKeys: { doors, cards }.
//     doors: { [campanha]: { secret, passes: { [personagem]: passe }, shut } }: `shut` diz que a sala já sabe se está fechada.
//     cards: { [personagem]: [{ secret, pass, name, campaign }] }: `pass` é null antes do primeiro aceite.
//   useCards(characterId): as campanhas de um personagem. cardOf(characterId, secret): a deste convite, ou null.
//   saveCard(characterId, card, from): grava uma, no lugar da mesma campanha ou da chave antiga (`from`). dropCard(characterId, secret).
//   openDoor(campaignId, adopt): a chave da campanha, criada na primeira vez; `adopt` é a de uma sessão de antes do QR fixo.
//   keepPasses(campaignId, passes): os passes de agora. dropPass(campaignId, characterId): tira um.
//   shutDoor(campaignId, name): a sala que nunca abriu passa a dizer que está fechada, para quem ler o QR antes da primeira sessão.
//   renewDoor(campaignId): outro QR, com a sessão fechada. setSecret(campaignId, secret): a chave que a sessão aberta trocou.
//   joinDoors(from, to): os jogadores de uma campanha que entrou em outra. dropDoor(campaignId): a campanha foi apagada.
//   Por dentro: read(), change(part, id, value): o que fica no aparelho; without(all, id).
//
// DECISÕES E ARMADILHAS
//   - Fica fora da campanha e do personagem de propósito: nenhum arquivo exportado leva uma chave, e a cópia importada nasce com
//     outro QR (o id dela é outro).
//   - Cada gravação lê de novo o que está no aparelho: duas abas mexem nisto.
//   - O que depende da rede em joinDoors e dropDoor é tentativa: sem internet, quem tem o QR antigo pede de novo ao mestre.
// -----------------------------------------------------------------------------

import { create } from 'zustand';
import { forwardRoom, shutRoom } from '../session/host';
import { mailboxBase } from '../session/mailbox';
import { newSecret } from '../session/room';

const KEY = 'flyby-campaigns';
const NONE = [];

/** O que está no aparelho. */
function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
    return { doors: saved.doors ?? {}, cards: saved.cards ?? {} };
  } catch {
    return { doors: {}, cards: {} };
  }
}

const useCampaignKeys = create(() => read());
export default useCampaignKeys;

globalThis.addEventListener?.('storage', (e) => { if (e.key === KEY) useCampaignKeys.setState(read()); });

/** Uma cópia sem uma entrada. */
const without = (all, id) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== id));

/** Troca uma entrada (null apaga). */
function change(part, id, value) {
  const now = read();
  const rest = without(now[part], id);
  const next = { ...now, [part]: value ? { ...rest, [id]: value } : rest };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch { /* sem armazenamento, vale até recarregar */ }
  useCampaignKeys.setState(next);
  return value;
}

/** As campanhas de um personagem. */
export const useCards = (characterId) => useCampaignKeys((s) => s.cards[characterId] ?? NONE);

/** A campanha deste convite num personagem, ou null. */
export const cardOf = (characterId, secret) => useCampaignKeys.getState().cards[characterId]?.find((c) => c.secret === secret) ?? null;

/** Grava uma campanha num personagem. */
export function saveCard(characterId, card, from = card.secret) {
  const cards = useCampaignKeys.getState().cards[characterId] ?? [];
  const same = (c) => c.secret === from || c.secret === card.secret || (!!card.campaign && c.campaign === card.campaign);
  change('cards', characterId, [{ ...cards.find(same), ...card }, ...cards.filter((c) => !same(c))]);
}

/** Tira uma campanha de um personagem. */
export function dropCard(characterId, secret) {
  const rest = (useCampaignKeys.getState().cards[characterId] ?? []).filter((c) => c.secret !== secret);
  change('cards', characterId, rest.length ? rest : null);
}

/** A chave de uma campanha. */
export function openDoor(campaignId, adopt = null) {
  const door = read().doors[campaignId];
  return door ?? change('doors', campaignId, { secret: adopt?.secret ?? newSecret(), passes: adopt?.passes ?? {}, shut: !!adopt?.secret });
}

/** Os passes de agora. */
export const keepPasses = (campaignId, passes) => change('doors', campaignId, { ...openDoor(campaignId), passes, shut: true });

/** Tira o passe de um personagem. */
export function dropPass(campaignId, characterId) {
  const door = read().doors[campaignId];
  if (door) change('doors', campaignId, { ...door, passes: without(door.passes, characterId) });
}

/** A sala que nunca abriu passa a dizer que está fechada. */
export async function shutDoor(campaignId, name) {
  const { secret, shut } = openDoor(campaignId);
  const base = mailboxBase();
  if (shut || !base) return;
  await shutRoom({ base, secret, note: { name } });
  change('doors', campaignId, { ...openDoor(campaignId), shut: true });
}

/** A chave que a sessão aberta trocou. */
export const setSecret = (campaignId, secret) => change('doors', campaignId, { ...openDoor(campaignId), secret, shut: true });

/** Outro QR, com a sessão fechada. */
export async function renewDoor(campaignId, name) {
  const door = openDoor(campaignId);
  const next = { ...door, secret: newSecret(), shut: false };
  await forwardRoom({ base: mailboxBase(), from: door, to: next });
  change('doors', campaignId, next);
  await shutDoor(campaignId, name);
}

/** Os jogadores de uma campanha que entrou em outra. */
export function joinDoors(from, to) {
  const old = read().doors[from];
  if (!old) return;
  const door = openDoor(to);
  const next = change('doors', to, { ...door, passes: { ...old.passes, ...door.passes } });
  change('doors', from, null);
  const base = mailboxBase();
  if (base) forwardRoom({ base, from: old, to: next }).catch(() => {});
}

/** A campanha foi apagada: o QR dela deixa de valer. */
export function dropDoor(campaignId) {
  const door = read().doors[campaignId];
  if (!door) return;
  change('doors', campaignId, null);
  const base = mailboxBase();
  if (base) shutRoom({ base, secret: door.secret, note: { old: true } }).catch(() => {});
}

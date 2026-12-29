// =============================================================================
// adventureRepo: o repositório do lado do mestre (Dexie)
// =============================================================================
// O QUE FAZ
//   CRUD nas tabelas `campaigns`, `adventures`, `npcs`, `scenes` e `scenePlay` (db.js, versão 4),
//   com o migrate do schema em toda leitura, como o characterRepo.
//
// FUNÇÕES
//   settleCampaigns(): dá uma campanha a cada aventura que não tem, com uma cópia guardada das linhas antigas.
//   listCampaigns(), getCampaign(id), saveCampaign(campaign), removeCampaign(id): as campanhas; apagar leva as aventuras, os NPCs e a conversa da mesa. dropCampaign(id): por dentro.
//   listAdventures(): todas, a mexida por último primeiro, migradas, com o grupo da campanha.
//   getAdventure(id), saveAdventure(adventure): ler e gravar; gravar carimba updatedAt e deixa o grupo de fora.
//   removeAdventure(id): apaga a aventura com os NPCs, as cenas e o estado de jogo delas. dropAdventure(id): por dentro, numa transação aberta. stored(adventure): a linha, sem o grupo.
//   listNpcs(adventureId), saveNpc(npc), patchNpc(id, patch), removeNpc(id): os NPCs que as cenas de uma aventura usam: os dela e os da campanha.
//   listCampaignNpcs(campaignId): só os da campanha.
//   getScene(id): uma cena, migrada, ou null.
//   exportAdventure(id, { history }): o arquivo da aventura (com as cenas, os NPCs que elas usam e, com `history`, o histórico das
//     cenas), ou null; adventureHasHistory(id), scenePlays(id): se há e qual é o histórico guardado.
//   importAdventure(file, campaignId): grava a cópia de um arquivo de aventura, nesta campanha ou numa nova, e devolve a aventura.
//   exportCampaign(id, { history }), importCampaign(file): o mesmo, da campanha inteira. putParts(parts): por dentro, grava as peças.
//   hasCampaigns(): se há alguma, sem ler as campanhas (o menu, em qualquer tela).
//   restoreCampaign(file, { replace }): a campanha de volta com os ids dela, no lugar da que está aqui se `replace`; se ela já existe, uma cópia.
//     takenElsewhere(parts): por dentro, se um id dela já é de outra campanha (uma aventura que mudou): aí as peças ganham ids novos.
//   usedCreatures(parts), putCreatures(file): as criaturas do mestre que vão no arquivo, e as que chegam nele.
//   moveAdventure(id, toId): passa a aventura para outra campanha (schema/dmFiles.movedAdventure); a de onde ela saiu some se ficou vazia.
//   campaignScenes(adventureId): as cenas de todas as aventuras da campanha desta.
//   listScenes(adventureId), saveScene(scene), removeScene(id): as cenas de uma
//     aventura, na ordem do campo `order`; remover leva junto o estado de jogo.
//   sceneCounts(ids): quantas cenas cada aventura tem, quantas já foram e quando a última foi jogada.
//   orderAdventures(ids), orderScenes(ids): a ordem de cada uma, pela posição na lista. putOrder(table, ids): por dentro.
//   playedScenes(id): quando cada cena foi jogada; lastPlayed(adventures): a última cena jogada entre elas.
//   getScenePlay(sceneId), saveScenePlay(doc): o documento de jogo de uma cena (engine/sceneState),
//     normalizado na leitura; sem nada salvo, um documento novo.
//
// DECISÕES E ARMADILHAS
//   - Tudo numa transação só: uma falha no meio não deixa cena sem aventura.
//   - A criatura do mestre chega com o id dela; a que o aparelho já tem fica como está, porque ele pode tê-la mudado depois.
//   - A cópia das aventuras de antes das campanhas (`kv`, BEFORE) sai na primeira abertura seguinte em que toda aventura tem a campanha dela.
//   - A última aventura que sai de uma campanha leva tudo dela (o mundo, as imagens, os NPCs, os jogadores): por isso a campanha some.
// -----------------------------------------------------------------------------

import db from './db';
import { removeChat } from './chatRepo';
import { inOrder, migrateAdventure, migrateNpc, migrateScene } from '../schema/adventure';
import { createCampaign, migrateCampaign, splitAdventure } from '../schema/campaign';
import { adventureFile, campaignFile, copyAdventureFile, copyCampaignFile, creaturesOf, movedAdventure, npcsInScenes } from '../schema/dmFiles';
import { campaignAsIs } from '../schema/backup';
import { ownIdsIn } from '../schema/ownCreature';
import { normalizeSceneDoc, playedOf } from '../engine/sceneState';

const BEFORE = 'before-campaigns';
const ALL = [db.campaigns, db.adventures, db.npcs, db.scenes, db.scenePlay, db.creatures];

/** Dá uma campanha a cada aventura que não tem. */
export async function settleCampaigns() {
  await db.transaction('rw', [db.campaigns, db.adventures, db.kv], async () => {
    const [rows, known, kept] = await Promise.all([db.adventures.toArray(), db.campaigns.toCollection().primaryKeys(), db.kv.get(BEFORE)]);
    const have = new Set(known);
    const old = rows.filter((r) => !r.campaignId);
    const lost = rows.filter((r) => r.campaignId && !have.has(r.campaignId));
    if (!old.length && !lost.length) {
      if (kept) await db.kv.delete(BEFORE);
      return;
    }
    if (old.length) await db.kv.put({ key: BEFORE, at: new Date().toISOString(), adventures: [...(kept?.adventures ?? []), ...old] });
    const split = old.map(splitAdventure);
    const made = new Map([
      ...lost.map((r) => [r.campaignId, { ...createCampaign({ name: r.name }), id: r.campaignId }]),
      ...split.map((x) => [x.campaign.id, x.campaign]),
    ]);
    await db.campaigns.bulkPut([...made.values()].filter((c) => !have.has(c.id)));
    await db.adventures.bulkPut(split.map((x) => stored(x.adventure)));
  });
}

/** A aventura como fica gravada: sem o grupo, que é da campanha. */
function stored(adventure) {
  const row = { ...adventure };
  delete row.party;
  return row;
}

/** Todas as campanhas, a mexida por último primeiro. */
export async function listCampaigns() {
  const rows = await db.campaigns.orderBy('updatedAt').reverse().toArray();
  return rows.map(migrateCampaign);
}

/** Uma campanha pelo id, ou null. */
export async function getCampaign(id) {
  const raw = await db.campaigns.get(id ?? '');
  return raw ? migrateCampaign(raw) : null;
}

/** Grava a campanha, carimbando updatedAt. */
export async function saveCampaign(campaign) {
  const stamped = { ...migrateCampaign(campaign), updatedAt: new Date().toISOString() };
  await db.campaigns.put(stamped);
  return stamped;
}

/** Apaga a campanha e tudo dela, dentro de uma transação. */
async function dropCampaign(id) {
  for (const a of await db.adventures.where('campaignId').equals(id).primaryKeys()) await dropAdventure(a);
  await db.npcs.where('campaignId').equals(id).delete();
  await db.campaigns.delete(id);
}

/** Apaga a campanha, as aventuras e os NPCs dela. */
export async function removeCampaign(id) {
  await db.transaction('rw', ALL, () => dropCampaign(id));
  await removeChat(id);
}

/** Todas as aventuras, a mexida por último primeiro, com o grupo da campanha. */
export async function listAdventures() {
  const [rows, campaigns] = await Promise.all([db.adventures.orderBy('updatedAt').reverse().toArray(), listCampaigns()]);
  const party = new Map(campaigns.map((c) => [c.id, c.party]));
  return rows.map((r) => ({ ...migrateAdventure(r), party: party.get(r.campaignId) ?? [] }));
}

/** Uma aventura pelo id, com o grupo da campanha, ou null. */
export async function getAdventure(id) {
  const raw = await db.adventures.get(id);
  return raw ? { ...migrateAdventure(raw), party: (await getCampaign(raw.campaignId))?.party ?? [] } : null;
}

/** Grava a aventura, carimbando updatedAt. */
export async function saveAdventure(adventure) {
  const stamped = { ...migrateAdventure(adventure), updatedAt: new Date().toISOString() };
  await db.adventures.put(stored(stamped));
  return stamped;
}

/** Grava a ordem das aventuras (ou das cenas) pela posição na lista. */
async function putOrder(table, ids) {
  await db.transaction('rw', table, () => Promise.all(ids.map((id, i) => table.update(id, { order: i + 1 }))));
}

/** Grava a ordem das aventuras de uma campanha. */
export const orderAdventures = (ids) => putOrder(db.adventures, ids);

/** Grava a ordem das cenas de uma aventura. */
export const orderScenes = (ids) => putOrder(db.scenes, ids);

/** Apaga a aventura e o que é só dela, dentro de uma transação. */
async function dropAdventure(id) {
  const scenes = await db.scenes.where('adventureId').equals(id).primaryKeys();
  await db.scenePlay.bulkDelete(scenes);
  await db.scenes.bulkDelete(scenes);
  await db.npcs.where('adventureId').equals(id).delete();
  await db.adventures.delete(id);
}

/** Apaga a aventura e o que é só dela. */
export async function removeAdventure(id) {
  await db.transaction('rw', ALL, () => dropAdventure(id));
}

/** Os NPCs da campanha. */
export async function listCampaignNpcs(campaignId) {
  return (await db.npcs.where('campaignId').equals(campaignId).toArray()).map(migrateNpc);
}

/** Os NPCs que as cenas de uma aventura usam: os dela e os da campanha. */
export async function listNpcs(adventureId) {
  const [rows, adventure] = await Promise.all([db.npcs.where('adventureId').equals(adventureId).toArray(), db.adventures.get(adventureId)]);
  return [...rows.map(migrateNpc), ...(adventure?.campaignId ? await listCampaignNpcs(adventure.campaignId) : [])];
}

/** Grava um NPC. */
export async function saveNpc(npc) {
  const clean = migrateNpc(npc);
  await db.npcs.put(clean);
  return clean;
}

/** Grava só o patch de um NPC, sem tocar no nome, na imagem e nas notas. */
export async function patchNpc(id, patch) {
  await db.npcs.update(id, { patch });
}

/** Apaga um NPC. */
export async function removeNpc(id) {
  await db.npcs.delete(id);
}

/** Uma cena pelo id, ou null. */
export async function getScene(id) {
  const raw = await db.scenes.get(id);
  return raw ? migrateScene(raw) : null;
}

/** As cenas de uma aventura, na ordem. */
export async function listScenes(adventureId) {
  const rows = await db.scenes.where('adventureId').equals(adventureId).toArray();
  return rows.map(migrateScene).sort((a, b) => a.order - b.order);
}

/** As cenas de todas as aventuras da campanha desta aventura. */
export async function campaignScenes(adventureId) {
  const adventure = await db.adventures.get(adventureId);
  const ids = adventure?.campaignId ? await db.adventures.where('campaignId').equals(adventure.campaignId).primaryKeys() : [adventureId];
  return (await db.scenes.where('adventureId').anyOf(ids).toArray()).map(migrateScene);
}

/** Grava uma cena. */
export async function saveScene(scene) {
  const clean = migrateScene(scene);
  await db.scenes.put(clean);
  return clean;
}

/** Apaga uma cena e o estado de jogo dela. */
export async function removeScene(id) {
  await db.transaction('rw', db.scenes, db.scenePlay, async () => {
    await db.scenes.delete(id);
    await db.scenePlay.delete(id);
  });
}

/** O documento de jogo de uma cena (um novo se nada foi jogado). */
export async function getScenePlay(sceneId) {
  return normalizeSceneDoc(await db.scenePlay.get(sceneId), sceneId);
}

/** Grava o documento de jogo de uma cena. */
export async function saveScenePlay(doc) {
  await db.scenePlay.put(doc);
  return doc;
}

/** O histórico guardado das cenas de uma aventura (só os que têm algo). */
async function scenePlays(id) {
  const scenes = await listScenes(id);
  return (await db.scenePlay.bulkGet(scenes.map((s) => s.id))).filter((d) => d?.events?.length);
}

/** Quando cada cena de uma aventura foi jogada pela última vez: { sceneId: { at, round } }, só as jogadas. */
export async function playedScenes(id) {
  return Object.fromEntries((await scenePlays(id)).map((d) => [d.sceneId, playedOf(normalizeSceneDoc(d, d.sceneId))]).filter(([, p]) => p));
}

/** Quantas cenas cada aventura tem, quantas já foram e quando a última foi jogada: { id: { total, done, at } }. */
export async function sceneCounts(ids) {
  return Object.fromEntries(await Promise.all(ids.map(async (id) => {
    const [scenes, played] = await Promise.all([listScenes(id), playedScenes(id)]);
    return [id, { total: scenes.length, done: scenes.filter((s) => s.played || played[s.id]).length, at: Object.values(played).map((p) => p.at).sort().pop() ?? null }];
  })));
}

/** A última cena jogada entre estas aventuras: { adventure, scene, index, total, at, round }, ou null. */
export async function lastPlayed(adventures) {
  const found = await Promise.all(adventures.map(async (adventure) => {
    const [scenes, played] = await Promise.all([listScenes(adventure.id), playedScenes(adventure.id)]);
    return scenes.flatMap((scene, index) => (played[scene.id] ? [{ adventure, scene, index, total: scenes.length, ...played[scene.id] }] : []));
  }));
  return found.flat().reduce((a, b) => (a && a.at >= b.at ? a : b), null);
}

/** A aventura tem alguma cena com histórico? */
export async function adventureHasHistory(id) {
  return (await scenePlays(id)).length > 0;
}

/** O arquivo de uma aventura (com o histórico das cenas, se `history`), ou null. */
export async function exportAdventure(id, { history = true } = {}) {
  const adventure = await getAdventure(id);
  if (!adventure) return null;
  const scenes = await listScenes(id);
  const used = npcsInScenes(scenes);
  const npcs = (await listNpcs(id)).filter((n) => n.adventureId === id || used.has(n.id));
  return adventureFile(adventure, scenes, npcs, history ? await scenePlays(id) : [], await usedCreatures([adventure.monsters, scenes, npcs]));
}

/** As criaturas do mestre citadas nestas peças. */
async function usedCreatures(parts) {
  return (await db.creatures.bulkGet(ownIdsIn(parts))).filter(Boolean);
}

/** Grava as criaturas de um arquivo que este aparelho ainda não tem, dentro de uma transação. */
async function putCreatures(file) {
  const list = creaturesOf(file);
  const have = await db.creatures.bulkGet(list.map((c) => c.id));
  await db.creatures.bulkPut(list.filter((_, i) => !have[i]));
}

/** O arquivo de uma campanha inteira, ou null. */
export async function exportCampaign(id, { history = true } = {}) {
  const campaign = await getCampaign(id);
  if (!campaign) return null;
  const files = [];
  for (const a of inOrder((await listAdventures()).filter((x) => x.campaignId === id))) {
    const file = await exportAdventure(a.id, { history });
    files.push({ ...file, npcs: file.npcs.filter((n) => n.adventureId === a.id) });
  }
  const npcs = await listCampaignNpcs(id);
  return campaignFile(campaign, npcs, files, await usedCreatures(npcs));
}

/** Grava as peças de uma aventura, dentro de uma transação. */
async function putParts({ adventure, scenes, npcs, plays }) {
  await db.adventures.put(stored(adventure));
  await db.npcs.bulkPut(npcs);
  await db.scenes.bulkPut(scenes);
  await db.scenePlay.bulkPut(plays.map((p) => normalizeSceneDoc(p, p.sceneId)));
}

/** Grava a cópia de um arquivo de aventura (ids novos), nesta campanha ou numa nova, e devolve a aventura. */
export async function importAdventure(file, campaignId = null) {
  const parts = copyAdventureFile(file, { campaign: await getCampaign(campaignId) });
  await db.transaction('rw', ALL, async () => {
    await db.campaigns.put(parts.campaign);
    await putParts(parts);
    await putCreatures(file);
  });
  return parts.adventure;
}

/** Algum destes ids já é de outra campanha? */
async function takenElsewhere({ npcs, parts }) {
  const rows = await Promise.all([
    db.adventures.bulkGet(parts.map((p) => p.adventure.id)),
    db.scenes.bulkGet(parts.flatMap((p) => p.scenes.map((x) => x.id))),
    db.npcs.bulkGet([...npcs, ...parts.flatMap((p) => p.npcs)].map((x) => x.id)),
  ]);
  return rows.flat().some(Boolean);
}

/** Grava uma campanha de um arquivo com os ids dela, ou uma cópia se ela já está aqui e não é para trocar. */
export async function restoreCampaign(file, { replace = false } = {}) {
  const whole = campaignAsIs(file);
  const { id } = whole.campaign;
  if (!replace && await db.campaigns.get(id)) return importCampaign(file);
  await db.transaction('rw', ALL, async () => {
    await dropCampaign(id);
    const { campaign, npcs, parts } = await takenElsewhere(whole) ? copyCampaignFile(file, { sameId: true }) : whole;
    await db.campaigns.put(campaign);
    await db.npcs.bulkPut(npcs);
    for (const part of parts) await putParts(part);
    await putCreatures(file);
  });
  return whole.campaign;
}

/** Grava a cópia de um arquivo de campanha (ids novos) e devolve a campanha. */
export async function importCampaign(file) {
  const { campaign, npcs, parts } = copyCampaignFile(file);
  await db.transaction('rw', ALL, async () => {
    await db.campaigns.put(campaign);
    await db.npcs.bulkPut(npcs);
    for (const part of parts) await putParts(part);
    await putCreatures(file);
  });
  return campaign;
}

/** Passa a aventura para outra campanha. */
export async function moveAdventure(id, toId) {
  await db.transaction('rw', ALL, async () => {
    const adventure = await getAdventure(id);
    const [from, to] = await Promise.all([getCampaign(adventure?.campaignId), getCampaign(toId)]);
    if (!from || !to || from.id === to.id) return;
    const last = (await db.adventures.where('campaignId').equals(from.id).count()) === 1;
    const scenes = await listScenes(id);
    const plays = (await db.scenePlay.bulkGet(scenes.map((s) => s.id))).filter(Boolean);
    const moved = movedAdventure({ adventure, from, to, last, scenes, npcs: await listCampaignNpcs(from.id), plays });
    await db.campaigns.put({ ...moved.campaign, updatedAt: new Date().toISOString() });
    await putParts(moved);
    if (last) await db.campaigns.delete(from.id);
  });
}

/** Há alguma campanha neste aparelho? */
export const hasCampaigns = async () => (await db.campaigns.count()) > 0;

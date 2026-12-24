// =============================================================================
// adventureRepo: o repositório do lado do mestre (Dexie)
// =============================================================================
// O QUE FAZ
//   CRUD nas tabelas `adventures`, `npcs`, `scenes` e `scenePlay` (db.js, versão 3),
//   com o migrate do schema/adventure.js em toda leitura, como o characterRepo.
//
// FUNÇÕES
//   listAdventures(): todas, a mexida por último primeiro, migradas.
//   getAdventure(id), saveAdventure(adventure): ler e gravar; gravar carimba updatedAt.
//   removeAdventure(id): apaga a aventura com os NPCs, as cenas e o estado de jogo delas.
//   listNpcs(adventureId), saveNpc(npc), removeNpc(id): os NPCs de uma aventura.
//   getScene(id): uma cena, migrada, ou null.
//   exportAdventure(id, { history }): o arquivo da aventura (com as cenas, os NPCs e, com `history`, o histórico das
//     cenas, DDL-0380), ou null; adventureHasHistory(id), scenePlays(id): se há e qual é o histórico guardado.
//   importAdventure(file): grava a cópia de um arquivo de aventura (com o histórico, se veio) e devolve a aventura nova.
//   listScenes(adventureId), saveScene(scene), removeScene(id): as cenas de uma
//     aventura, na ordem do campo `order`; remover leva junto o estado de jogo.
//   playedScenes(id): quando cada cena foi jogada; lastPlayed(adventures): a última cena jogada entre elas (DDL-0450).
//   getScenePlay(sceneId), saveScenePlay(doc): o documento de jogo de uma cena (engine/sceneState),
//     normalizado na leitura; sem nada salvo, um documento novo.
//
// DECISÕES E ARMADILHAS
//   - Tudo numa transação só: uma falha no meio não deixa cena sem aventura.
// -----------------------------------------------------------------------------

import db from './db';
import { adventureFile, copyAdventureFile, migrateAdventure, migrateNpc, migrateScene } from '../schema/adventure';
import { normalizeSceneDoc, playedOf } from '../engine/sceneState';

/** Todas as aventuras, a mexida por último primeiro. */
export async function listAdventures() {
  const rows = await db.adventures.orderBy('updatedAt').reverse().toArray();
  return rows.map(migrateAdventure);
}

/** Uma aventura pelo id, ou null. */
export async function getAdventure(id) {
  const raw = await db.adventures.get(id);
  return raw ? migrateAdventure(raw) : null;
}

/** Grava a aventura, carimbando updatedAt. */
export async function saveAdventure(adventure) {
  const stamped = { ...migrateAdventure(adventure), updatedAt: new Date().toISOString() };
  await db.adventures.put(stamped);
  return stamped;
}

/**
 * Apaga a aventura e o que é só dela.
 * @param {string} id
 */
export async function removeAdventure(id) {
  await db.transaction('rw', [db.adventures, db.npcs, db.scenes, db.scenePlay], async () => {
    const scenes = await db.scenes.where('adventureId').equals(id).primaryKeys();
    await db.scenePlay.bulkDelete(scenes);
    await db.scenes.bulkDelete(scenes);
    await db.npcs.where('adventureId').equals(id).delete();
    await db.adventures.delete(id);
  });
}

/** Os NPCs de uma aventura. */
export async function listNpcs(adventureId) {
  const rows = await db.npcs.where('adventureId').equals(adventureId).toArray();
  return rows.map(migrateNpc);
}

/** Grava um NPC. */
export async function saveNpc(npc) {
  const clean = migrateNpc(npc);
  await db.npcs.put(clean);
  return clean;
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
  return adventureFile(adventure, await listScenes(id), await listNpcs(id), history ? await scenePlays(id) : []);
}

/** Grava a cópia de um arquivo de aventura (ids novos) e devolve a aventura. */
export async function importAdventure(file) {
  const { adventure, scenes, npcs, plays } = copyAdventureFile(file);
  await db.transaction('rw', [db.adventures, db.npcs, db.scenes, db.scenePlay], async () => {
    await db.adventures.put(adventure);
    await db.npcs.bulkPut(npcs);
    await db.scenes.bulkPut(scenes);
    await db.scenePlay.bulkPut(plays.map((p) => normalizeSceneDoc(p, p.sceneId)));
  });
  return adventure;
}

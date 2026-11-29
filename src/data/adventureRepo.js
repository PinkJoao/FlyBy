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
//   removeAdventure(id, opts): apaga a aventura com os NPCs, as cenas e o estado de
//     jogo delas; com `withCharacters`, também os personagens de jogador dela que
//     nenhuma outra aventura aponta (e o play deles).
//   listNpcs(adventureId), saveNpc(npc), removeNpc(id): os NPCs de uma aventura.
//   listScenes(adventureId), saveScene(scene), removeScene(id): as cenas de uma
//     aventura, na ordem do campo `order`; remover leva junto o estado de jogo.
//
// DECISÕES E ARMADILHAS
//   - Apagar a aventura PERGUNTA se apaga os personagens dela (DDL-0357): quem chama
//     decide e passa `withCharacters`; um personagem que outra aventura também aponta
//     nunca é apagado.
//   - Tudo numa transação só: uma falha no meio não deixa cena sem aventura.
// -----------------------------------------------------------------------------

import db from './db';
import { migrateAdventure, migrateNpc, migrateScene, adventureCharacterIds } from '../schema/adventure';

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
 * @param {{ withCharacters?: boolean }} [opts]
 * @returns {Promise<string[]>} os ids dos personagens apagados
 */
export async function removeAdventure(id, { withCharacters = false } = {}) {
  let removed = [];
  await db.transaction('rw', [db.adventures, db.npcs, db.scenes, db.scenePlay, db.characters, db.play], async () => {
    const adventure = await db.adventures.get(id);
    const scenes = await db.scenes.where('adventureId').equals(id).primaryKeys();
    await db.scenePlay.bulkDelete(scenes);
    await db.scenes.bulkDelete(scenes);
    await db.npcs.where('adventureId').equals(id).delete();
    await db.adventures.delete(id);
    if (withCharacters && adventure) {
      const others = adventureCharacterIds(await db.adventures.toArray());
      removed = (adventure.characterIds ?? []).filter((c) => !others.has(c));
      await db.characters.bulkDelete(removed);
      await db.play.bulkDelete(removed);
    }
  });
  return removed;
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

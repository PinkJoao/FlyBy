// =============================================================================
// creatureRepo: as criaturas do mestre no IndexedDB (a tabela `creatures`, DDL-0472)
// =============================================================================
// O QUE FAZ
//   Lê e grava as "My creatures". Quem usa é o creatureStore; o adventureRepo as lê e as grava com os arquivos.
//
// FUNÇÕES
//   listOwn(), saveOwn(item), removeOwn(id): a lista, a gravação (carimba updatedAt) e a exclusão.
// -----------------------------------------------------------------------------

import db from './db';
import { migrateOwn } from '../schema/ownCreature';

/** Todas as criaturas do mestre, pelo nome. */
export async function listOwn() {
  return (await db.creatures.toArray()).map(migrateOwn).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
}

/** Grava uma criatura. */
export async function saveOwn(item) {
  const clean = { ...migrateOwn(item), updatedAt: new Date().toISOString() };
  await db.creatures.put(clean);
  return clean;
}

/** Apaga uma criatura. */
export async function removeOwn(id) {
  await db.creatures.delete(id);
}

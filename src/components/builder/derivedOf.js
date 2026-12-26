// =============================================================================
// derivedOf: a ficha derivada, calculada uma vez por personagem (DDL-0486)
// =============================================================================
// O QUE FAZ
//   As listas de escolha (uma por feature, e as de dentro delas) precisam dos números da ficha para dar contexto: o bônus da
//   perícia, a nota do atributo. Cada personagem é um objeto novo a cada mudança, então a conta fica guardada por ele.
//
// FUNÇÕES
//   derivedOf(character, db): deriveFromDb com memória; sem ficha ou sem compêndio, null.
// -----------------------------------------------------------------------------

import { deriveFromDb } from '../../engine/resolve';

const cache = new WeakMap();

/** A ficha derivada deste personagem, guardada. */
export function derivedOf(character, db) {
  if (!character || !db) return null;
  const hit = cache.get(character);
  if (hit?.db === db) return hit.value;
  const value = deriveFromDb(character, db);
  cache.set(character, { db, value });
  return value;
}

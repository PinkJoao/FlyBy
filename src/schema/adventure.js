// =============================================================================
// adventure: o schema do lado do mestre (aventura, NPC, cena)
// =============================================================================
// O QUE FAZ
//   Os documentos que o modo Adventures guarda no IndexedDB (db.js, versão 3) e as
//   fábricas que os criam e migram, como o schema do personagem. O modelo é o do §7
//   e §8 do docs/FUTURE-DM-AND-MULTIPLAYER.md (DDL-0356, DDL-0357).
//
// FUNÇÕES
//   str(v, d), arr(v), now(): a coerção de texto e lista, e a data em ISO.
//   participantOf(p), sceneItemOf(i): um participante ou item de cena válido, ou null.
//   createAdventure(opts), migrateAdventure(raw): a aventura (nome, notas, capa,
//     os ids dos personagens de jogador, datas).
//   createNpc(adventureId, opts), migrateNpc(raw): um NPC da aventura (bloco do
//     bestiário com patch, ou um personagem do lado Characters).
//   createScene(adventureId, opts), migrateScene(raw): uma cena (cenário, imagens,
//     participantes, itens), na ordem da aventura.
//   adventureCharacterIds(adventures): o conjunto dos personagens que alguma
//     aventura aponta (a seção à parte do lado Characters, DDL-0357).
//
// CAMPOS (as regras que o tipo sozinho não diz)
//   - Adventure.characterIds: os personagens de jogador são personagens comuns
//     (tabela `characters`); a aventura só aponta para eles, e o personagem não ganha
//     campo (DDL-0357: a separação no lado Characters deriva daqui).
//   - Npc.creature: `{ name, source }` de uma criatura do bestiário; Npc.patch: as
//     mudanças pontuais sobre ela (M4 do plano), nunca a cópia do bloco. Npc.characterId:
//     um personagem do builder como NPC (A2); os dois são exclusivos.
//   - Scene.participants: `{ kind: 'character'|'npc'|'monster', ref, count }`; `ref` é o
//     id do personagem ou do NPC, ou `{ name, source }` do monstro; `count` só no monstro.
//     Scene.items: `{ name, source, quantity, givenTo }` (o tesouro, A3).
//
// DECISÕES E ARMADILHAS
//   - Datas em ISO (como o personagem): ordenar compara pelo Date.parse, nunca pela
//     subtração das strings (pages/roster.js).
//   - O migrate coage cada campo: um arquivo de aventura de outro aparelho (A5) pode
//     chegar faltando campos, e a tela nunca deve quebrar por isso.
// -----------------------------------------------------------------------------

import { makeId } from './character';

export const ADVENTURE_SCHEMA_VERSION = 1;

const str = (v, d = '') => (typeof v === 'string' ? v : d);
const arr = (v) => (Array.isArray(v) ? v : []);
const now = () => new Date().toISOString();

/**
 * Uma aventura nova.
 * @param {{ name?: string }} [opts]
 */
export function createAdventure({ name = '' } = {}) {
  const at = now();
  return {
    schemaVersion: ADVENTURE_SCHEMA_VERSION,
    id: makeId(),
    name,
    notes: '',
    cover: null,
    characterIds: [],
    createdAt: at,
    updatedAt: at,
  };
}

/** Coerção de uma aventura salva (ou vinda de um arquivo) para a forma atual. */
export function migrateAdventure(raw) {
  const base = createAdventure();
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    ...base,
    ...src,
    schemaVersion: ADVENTURE_SCHEMA_VERSION,
    id: str(src.id) || base.id,
    name: str(src.name),
    notes: str(src.notes),
    cover: str(src.cover) || null,
    characterIds: [...new Set(arr(src.characterIds).filter((id) => typeof id === 'string' && id))],
    createdAt: str(src.createdAt) || base.createdAt,
    updatedAt: str(src.updatedAt) || str(src.createdAt) || base.updatedAt,
  };
}

/**
 * Um NPC novo de uma aventura.
 * @param {string} adventureId
 * @param {{ name?: string, creature?: {name: string, source: string}|null, characterId?: string|null }} [opts]
 */
export function createNpc(adventureId, { name = '', creature = null, characterId = null } = {}) {
  return {
    id: makeId(),
    adventureId,
    name,
    img: null,
    notes: '',
    creature: characterId ? null : creature,
    patch: {},
    characterId,
  };
}

/** Coerção de um NPC salvo para a forma atual. */
export function migrateNpc(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const base = createNpc(str(src.adventureId));
  const characterId = str(src.characterId) || null;
  const creature = !characterId && src.creature && typeof src.creature === 'object' && str(src.creature.name)
    ? { name: src.creature.name, source: str(src.creature.source) }
    : null;
  return {
    ...base,
    ...src,
    id: str(src.id) || base.id,
    name: str(src.name),
    img: str(src.img) || null,
    notes: str(src.notes),
    creature,
    patch: src.patch && typeof src.patch === 'object' && !Array.isArray(src.patch) ? src.patch : {},
    characterId,
  };
}

const PARTICIPANT_KINDS = new Set(['character', 'npc', 'monster']);

/** Um participante de cena válido, ou null. */
function participantOf(p) {
  if (!p || !PARTICIPANT_KINDS.has(p.kind)) return null;
  if (p.kind === 'monster') {
    if (!p.ref || !str(p.ref.name)) return null;
    const count = Math.max(1, Math.floor(Number(p.count) || 1));
    return { kind: 'monster', ref: { name: p.ref.name, source: str(p.ref.source) }, count };
  }
  return str(p.ref) ? { kind: p.kind, ref: p.ref } : null;
}

/** Um item de cena válido, ou null. */
function sceneItemOf(i) {
  if (!i || !str(i.name)) return null;
  return {
    name: i.name,
    source: str(i.source),
    quantity: Math.max(1, Math.floor(Number(i.quantity) || 1)),
    givenTo: str(i.givenTo) || null,
  };
}

/**
 * Uma cena nova de uma aventura.
 * @param {string} adventureId
 * @param {{ name?: string, order?: number }} [opts]
 */
export function createScene(adventureId, { name = '', order = 0 } = {}) {
  return {
    id: makeId(),
    adventureId,
    order,
    name,
    setting: '',
    images: [],
    participants: [],
    items: [],
  };
}

/** Coerção de uma cena salva para a forma atual. */
export function migrateScene(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const base = createScene(str(src.adventureId));
  return {
    ...base,
    ...src,
    id: str(src.id) || base.id,
    order: Number.isFinite(src.order) ? src.order : 0,
    name: str(src.name),
    setting: str(src.setting),
    images: arr(src.images).filter((u) => typeof u === 'string' && u),
    participants: arr(src.participants).map(participantOf).filter(Boolean),
    items: arr(src.items).map(sceneItemOf).filter(Boolean),
  };
}

/**
 * Os ids dos personagens que alguma aventura aponta.
 * @param {Array<{characterIds?: string[]}>} adventures
 * @returns {Set<string>}
 */
export function adventureCharacterIds(adventures) {
  const ids = new Set();
  for (const a of adventures ?? []) for (const id of a?.characterIds ?? []) ids.add(id);
  return ids;
}

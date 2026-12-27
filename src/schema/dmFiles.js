// =============================================================================
// dmFiles: os arquivos do mestre e a mudança de campanha
// =============================================================================
// O QUE FAZ
//   Monta e lê o arquivo de uma aventura (A5) e o de uma campanha inteira, e passa uma aventura para outra
//   campanha. É onde os ids trocam: tudo que aponta para um NPC ou jogador é reescrito junto.
//
// FUNÇÕES
//   arr(v), now(): a coerção de lista e a data em ISO.
//   adventureFile(adventure, scenes, npcs, plays, creatures): o arquivo da aventura, com o histórico das cenas e as criaturas
//     do mestre que ela usa, se vierem. creaturesOf(file): as criaturas de um arquivo de aventura ou de campanha.
//   copyAdventureFile(file, { campaign, npcIds }): a cópia que o import grava, com ids novos: { campaign, adventure, scenes, npcs, plays }.
//     Com `campaign`, entra nela; sem, uma campanha nova com o nome da aventura. Erro se não for um arquivo de aventura do FlyBy.
//   campaignFile(campaign, npcs, adventures, creatures), copyCampaignFile(file, { sameId }): o mesmo, da campanha; `adventures` são arquivos de aventura.
//     Com `sameId`, a campanha guarda o id e as datas dela. A cópia: { campaign, npcs, parts }, `parts` uma cópia por aventura.
//   movedAdventure(opts): a aventura noutra campanha: { campaign, adventure, scenes, npcs, plays }, o que há a gravar.
//   npcsInScenes(scenes): os ids dos NPCs que estas cenas usam.
//   remapPlay(doc, sceneId, npcIds, playerIds): o histórico de uma cena com os ids novos. remapScene(scene, npcIds): a cena, igual;
//     um NPC que não veio sai do elenco, e o segredo que ele contava fica sem dono.
//
// DECISÕES E ARMADILHAS
//   - O arquivo de uma aventura leva o grupo dentro dela, como antes das campanhas; os NPCs da campanha que as cenas usam vão junto
//     e chegam como NPCs da aventura.
//   - A aventura de outra pessoa não traz os jogadores dela para uma campanha que já existe: só une os iguais.
//   - Um arquivo de antes das campanhas (schemaVersion 1) se separa como as aventuras do aparelho; numa campanha que já existe, o
//     mundo dele vira a história da aventura, para não se perder.
//   - Ao mudar de campanha, a última aventura leva a campanha inteira com ela; as outras levam cópias dos NPCs que usam.
// -----------------------------------------------------------------------------

import { makeId } from './character';
import { ADVENTURE_SCHEMA_VERSION, migrateAdventure, migrateNpc, migrateScene } from './adventure';
import { createCampaign, joinParty, migrateCampaign, splitAdventure } from './campaign';
import { migrateOwn } from './ownCreature';

export const ADVENTURE_FILE = 'flyby-adventure';
export const CAMPAIGN_FILE = 'flyby-campaign';

const arr = (v) => (Array.isArray(v) ? v : []);
const now = () => new Date().toISOString();
const NONE = new Map();

/** O arquivo de uma aventura (as imagens já vão dentro, como texto). */
export function adventureFile(adventure, scenes, npcs, plays = [], creatures = []) {
  return { kind: ADVENTURE_FILE, version: 1, adventure, scenes, npcs, ...(plays.length ? { plays } : {}), ...(creatures.length ? { creatures } : {}) };
}

/** O histórico de uma cena com o id dela e os NPCs e jogadores trocados (as chaves "n:<id>" e "p:<id>" do documento). */
function remapPlay(doc, sceneId, npcIds, playerIds = NONE) {
  let text = JSON.stringify(doc);
  for (const [kind, ids] of [['n', npcIds], ['p', playerIds]]) {
    for (const [from, to] of ids) if (from !== to) text = text.split(`${kind}:${from}`).join(`${kind}:${to}`);
  }
  return { ...JSON.parse(text), sceneId };
}

/** Uma cena com os NPCs trocados; `npcIds` tem de trazer todos os que existem. */
function remapScene(scene, npcIds) {
  return {
    ...scene,
    participants: scene.participants
      .map((p) => (p.kind === 'npc' ? (npcIds.has(p.ref) ? { ...p, ref: npcIds.get(p.ref) } : null) : p))
      .filter(Boolean),
    secrets: scene.secrets.map((x) => {
      if (!x.from?.startsWith('n:')) return x;
      const npc = npcIds.get(x.from.slice(2));
      return { ...x, from: npc ? `n:${npc}` : null };
    }),
  };
}

/** Os ids dos NPCs que estas cenas usam. */
export function npcsInScenes(scenes) {
  return new Set(scenes.flatMap((sc) => [
    ...sc.participants.filter((p) => p.kind === 'npc').map((p) => p.ref),
    ...sc.secrets.filter((x) => x.from?.startsWith('n:')).map((x) => x.from.slice(2)),
  ]));
}

/** A cópia do arquivo de uma aventura, com ids novos, pronta para gravar. */
export function copyAdventureFile(file, { campaign = null, npcIds: shared = NONE } = {}) {
  if (!file || file.kind !== ADVENTURE_FILE || !file.adventure) throw new Error('Not a FlyBy adventure file.');
  const at = now();
  const raw = file.adventure;
  let home;
  let base = migrateAdventure(raw);
  let playerIds = NONE;
  if (campaign) {
    const joined = joinParty(campaign.party, base.party, { all: false });
    home = { ...campaign, party: joined.party };
    playerIds = joined.ids;
  } else {
    const split = raw.schemaVersion >= ADVENTURE_SCHEMA_VERSION ? null : splitAdventure(raw);
    if (split) base = split.adventure;
    home = { ...(split?.campaign ?? { ...createCampaign({ name: base.name }), cover: base.cover, party: base.party }), id: makeId(), createdAt: at, updatedAt: at };
  }
  const adventure = { ...base, id: makeId(), campaignId: home.id, party: [], order: null, createdAt: at, updatedAt: at };
  const npcIds = new Map(shared);
  const npcs = arr(file.npcs).map((r) => {
    const n = migrateNpc(r);
    const id = makeId();
    npcIds.set(n.id, id);
    return { ...n, id, adventureId: adventure.id, campaignId: null };
  });
  const sceneIds = new Map();
  const scenes = arr(file.scenes).map((r) => {
    const sc = migrateScene(r);
    const id = makeId();
    sceneIds.set(sc.id, id);
    return { ...remapScene(sc, npcIds), id, adventureId: adventure.id };
  });
  const plays = arr(file.plays)
    .filter((p) => p && typeof p === 'object' && sceneIds.has(p.sceneId) && Array.isArray(p.events))
    .map((p) => remapPlay(p, sceneIds.get(p.sceneId), npcIds, playerIds));
  return { campaign: home, adventure, scenes, npcs, plays };
}

/** O arquivo de uma campanha: ela, os NPCs dela e o arquivo de cada aventura. */
export function campaignFile(campaign, npcs, adventures, creatures = []) {
  return { kind: CAMPAIGN_FILE, version: 1, campaign, npcs, adventures, ...(creatures.length ? { creatures } : {}) };
}

/** As criaturas do mestre que vieram num arquivo, já conferidas. */
export const creaturesOf = (file) => [file, ...arr(file?.adventures)].flatMap((f) => arr(f?.creatures)).map(migrateOwn).filter(Boolean);

/** A cópia do arquivo de uma campanha, com ids novos, pronta para gravar. */
export function copyCampaignFile(file, { sameId = false } = {}) {
  if (!file || file.kind !== CAMPAIGN_FILE || !file.campaign) throw new Error('Not a FlyBy campaign file.');
  const at = now();
  const campaign = { ...migrateCampaign(file.campaign), ...(sameId ? {} : { id: makeId(), createdAt: at, updatedAt: at }) };
  const npcIds = new Map();
  const npcs = arr(file.npcs).map((r) => {
    const n = migrateNpc(r);
    const id = makeId();
    npcIds.set(n.id, id);
    return { ...n, id, adventureId: '', campaignId: campaign.id };
  });
  const parts = arr(file.adventures).map((f, i) => {
    const part = copyAdventureFile(f, { campaign, npcIds });
    return { ...part, adventure: { ...part.adventure, createdAt: new Date(Date.parse(at) + i).toISOString() } };
  });
  return { campaign, npcs, parts };
}

/**
 * Uma aventura noutra campanha.
 * @param {{ adventure: object, from: object, to: object, last: boolean, scenes: object[], npcs: object[], plays: object[] }} opts
 *   `npcs` são os da campanha de onde ela sai; `last`, se é a única aventura de lá.
 */
export function movedAdventure({ adventure, from, to, last, scenes, npcs, plays }) {
  const { party, ids: playerIds } = joinParty(to.party, from.party, { all: last });
  const used = npcsInScenes(scenes);
  const npcIds = new Map();
  const moved = last
    ? npcs.map((n) => ({ ...n, campaignId: to.id }))
    : npcs.filter((n) => used.has(n.id)).map((n) => {
      const id = makeId();
      npcIds.set(n.id, id);
      return { ...n, id, adventureId: adventure.id, campaignId: null };
    });
  const world = last && from.world.trim() ? [to.world.trim(), `${from.name || 'Untitled campaign'}\n${from.world.trim()}`].filter(Boolean).join('\n\n') : to.world;
  const notes = last && from.notes.trim() ? [to.notes.trim(), from.notes.trim()].filter(Boolean).join('\n\n') : to.notes;
  const all = new Map([...[...used].map((id) => [id, id]), ...npcIds]);
  return {
    campaign: { ...to, party, world, notes, ...(last ? { images: [...to.images, ...from.images], cover: to.cover ?? from.cover } : {}) },
    adventure: { ...adventure, campaignId: to.id, order: null },
    npcs: moved,
    scenes: scenes.map((sc) => remapScene(sc, all)),
    plays: plays.map((p) => remapPlay(p, p.sceneId, npcIds, playerIds)),
  };
}

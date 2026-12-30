// =============================================================================
// backup: o arquivo do FlyBy com várias coisas dentro
// =============================================================================
// O QUE FAZ
//   Monta o arquivo que leva personagens, campanhas, criaturas do mestre e preferências, e lê um ou mais arquivos (deste ou dos outros
//   formatos que o app conhece) numa lista só, para a pessoa escolher o que entra.
//
// FUNÇÕES
//   backupFile(parts): o arquivo; as partes vazias ficam de fora. partsOf(file): as partes de um arquivo, já em listas.
//   splitParts(parts, how): os arquivos a baixar: 'one' (tudo junto), 'group' (um por grupo) ou 'each' (um por coisa): [{ name, parts }].
//   fileName(name, day): o nome no aparelho.
//   itemsOf(raw): o que um arquivo traz: [{ key, group, form, id, name, data }]. `form` diz como gravar: 'copy' (deste arquivo),
//     'actor' (o personagem do Foundry), 'campaign' ou 'adventure' (os arquivos do mestre). O que saiu do endereço antigo (moved.js) entra como 'copy'.
//   mergeItems(lists): os itens de vários arquivos, cada coisa uma vez só.
//   sameContent(a, b): os dois guardam o mesmo? stampOf(item): quando foi mexido, para dizer qual é o mais novo.
//   characterLine(character): "Fighter 5".
//   Por dentro: arr(v), isObject(v) e plain(v), que põe as chaves em ordem.
//   campaignAsIs(file): uma campanha com os ids dela: { campaign, npcs, parts }.
//
// DECISÕES E ARMADILHAS
//   - O personagem vai na forma do app, e não como ator do Foundry: volta igual, com o histórico de jogo e o que o Foundry não guarda.
//   - Os ids viajam: num aparelho novo tudo volta com os mesmos, e o jogador do grupo segue ligado à ficha dele.
//   - Fora do arquivo: as chaves das sessões e o intermediário da mesa (têm senha), e os dados do jogo (vêm da fonte).
//   - "O mesmo" é pelo conteúdo: cena e NPC não têm data, e uma cena mudada não muda a data da campanha.
// -----------------------------------------------------------------------------

import { classSummary, migrate } from './character';
import { migrateAdventure, migrateNpc, migrateScene } from './adventure';
import { migrateCampaign } from './campaign';
import { ADVENTURE_FILE, CAMPAIGN_FILE } from './dmFiles';
import { MOVE_FILE, movedParts } from './moved';
import { migrateOwn } from './ownCreature';
import { builderIdOf, isFoundryActor } from '../engine/foundryImport';

export const BACKUP_FILE = 'flyby-backup';
export const GROUPS = ['characters', 'campaigns', 'creatures', 'settings'];

const arr = (v) => (Array.isArray(v) ? v : []);
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** As partes de um arquivo, já em listas. */
function partsOf(file) {
  return {
    characters: arr(file?.characters).filter((x) => isObject(x?.character)),
    campaigns: arr(file?.campaigns).filter((x) => x?.kind === CAMPAIGN_FILE && isObject(x.campaign)),
    creatures: arr(file?.creatures).map(migrateOwn).filter(Boolean),
    settings: arr(file?.settings).filter((x) => ['preferences', 'source'].includes(x?.id) && isObject(x.value)),
  };
}

/** O arquivo com estas partes. */
export function backupFile(parts, at = new Date().toISOString()) {
  return { kind: BACKUP_FILE, version: 1, exportedAt: at, ...Object.fromEntries(GROUPS.filter((g) => parts[g]?.length).map((g) => [g, parts[g]])) };
}

const NAMES = {
  characters: (x) => x.character.meta?.name || 'Unnamed',
  campaigns: (x) => x.campaign.name || 'Untitled campaign',
  creatures: (x) => x.name,
  settings: (x) => (x.id === 'source' ? 'Game data source' : 'Preferences'),
};

/** Os arquivos a baixar, com o nome de cada um. */
export function splitParts(parts, how) {
  const used = GROUPS.filter((g) => parts[g]?.length);
  const total = used.reduce((n, g) => n + parts[g].length, 0);
  if (total === 1) return [{ name: NAMES[used[0]](parts[used[0]][0]), parts }];
  if (how === 'each') return used.flatMap((g) => parts[g].map((x) => ({ name: NAMES[g](x), parts: { [g]: [x] } })));
  if (how === 'group' || used.length === 1) return used.map((g) => ({ name: `FlyBy ${g}`, parts: { [g]: parts[g] } }));
  return [{ name: 'FlyBy', parts }];
}

/** O nome do arquivo no aparelho. */
export function fileName(name, day = new Date().toISOString().slice(0, 10)) {
  const clean = name.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '');
  return `${clean || 'FlyBy'}-${day}.flyby.json`;
}

/** O que um arquivo traz, ou uma lista vazia. */
export function itemsOf(raw) {
  if (!isObject(raw)) return [];
  if (raw.kind === MOVE_FILE) return itemsOf(backupFile(movedParts(raw)));
  if (raw.kind === BACKUP_FILE) {
    const parts = partsOf(raw);
    const ids = { characters: (x) => x.character.id, campaigns: (x) => x.campaign.id, creatures: (x) => x.id, settings: (x) => x.id };
    return GROUPS.flatMap((group) => parts[group].map((data) => ({ key: `${group}:${ids[group](data)}`, group, form: 'copy', id: ids[group](data), name: NAMES[group](data), data })));
  }
  if (raw.kind === CAMPAIGN_FILE && isObject(raw.campaign)) return [{ key: `campaigns:${raw.campaign.id}`, group: 'campaigns', form: 'campaign', id: raw.campaign.id, name: NAMES.campaigns(raw), data: raw }];
  if (raw.kind === ADVENTURE_FILE && isObject(raw.adventure)) return [{ key: `adventure:${raw.adventure.id}`, group: 'campaigns', form: 'adventure', id: null, name: raw.adventure.name || 'Untitled adventure', data: raw }];
  if (isFoundryActor(raw)) return [{ key: `characters:${builderIdOf(raw) ?? raw._id ?? raw.name}`, group: 'characters', form: 'actor', id: builderIdOf(raw) ?? null, name: raw.name || 'Unnamed', data: raw }];
  if (Array.isArray(raw.classes) || Number.isFinite(raw.schemaVersion)) return [{ key: `characters:${raw.id}`, group: 'characters', form: 'copy', id: raw.id ?? null, name: raw.meta?.name || 'Unnamed', data: { character: raw } }];
  return [];
}

/** Os itens de vários arquivos, cada coisa uma vez só (a do último arquivo). */
export function mergeItems(lists) {
  return [...new Map(lists.flat().map((x) => [x.key, x])).values()].sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group));
}

/** Um valor com as chaves em ordem e sem as vazias. */
function plain(v) {
  if (Array.isArray(v)) return v.map(plain);
  if (!isObject(v)) return v;
  return Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, plain(v[k])]));
}

/** Os dois guardam o mesmo? */
export const sameContent = (a, b) => JSON.stringify(plain(a)) === JSON.stringify(plain(b));

/** Quando a coisa foi mexida por último, ou null. */
export function stampOf({ group, data }) {
  if (group === 'characters') return [data.character?.meta?.updatedAt, ...arr(data.play?.events).map((e) => e?.at)].filter(Boolean).sort().pop() ?? null;
  if (group === 'campaigns') return [data.campaign?.updatedAt, ...arr(data.adventures).map((f) => f?.adventure?.updatedAt), ...arr(data.adventures).flatMap((f) => arr(f?.plays).flatMap((p) => arr(p?.events).map((e) => e?.at)))].filter(Boolean).sort().pop() ?? null;
  return data?.updatedAt ?? null;
}

/** "Fighter 5", para a linha de um personagem. */
export const characterLine = (character) => classSummary(migrate(character)) || 'No class yet';

/** Uma campanha com os ids dela, pronta para gravar. */
export function campaignAsIs(file) {
  const campaign = migrateCampaign(file.campaign);
  return {
    campaign,
    npcs: arr(file.npcs).map((n) => ({ ...migrateNpc(n), campaignId: campaign.id })),
    parts: arr(file.adventures).filter((f) => isObject(f?.adventure)).map((f) => ({
      adventure: { ...migrateAdventure(f.adventure), campaignId: campaign.id },
      npcs: arr(f.npcs).map(migrateNpc),
      scenes: arr(f.scenes).map(migrateScene),
      plays: arr(f.plays).filter((p) => isObject(p) && p.sceneId),
    })),
  };
}

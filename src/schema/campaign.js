// =============================================================================
// campaign: a campanha, o degrau acima da aventura
// =============================================================================
// O QUE FAZ
//   O que serve à mesa inteira e vale para todas as aventuras dela: o nome, a capa, o mundo, as imagens, as notas gerais e o
//   grupo (DDL-0454). As aventuras e os NPCs apontam para ela (`campaignId`).
//
// FUNÇÕES
//   str(v), arr(v), plain(name): a coerção de texto e lista, e o nome sem espaços nem maiúsculas.
//   createCampaign(opts), migrateCampaign(raw): uma campanha nova; a guardada, na forma atual.
//   samePlayer(a, b): se dois jogadores são o mesmo (o personagem, o id ou o nome).
//   joinParty(party, incoming, { all }): o grupo com os jogadores que chegam: { party, ids }, `ids` de quem chegou para quem já
//     estava. Sem `all`, quem não estava no grupo fica de fora.
//   splitAdventure(raw): uma aventura de antes das campanhas em { campaign, adventure }.
//
// DECISÕES E ARMADILHAS
//   - A campanha tirada de uma aventura antiga tem o MESMO id dela: passar duas vezes dá no mesmo, duas abas não criam duas, e uma
//     sessão conectada aberta antes da atualização continua valendo.
//   - A capa fica nas duas; o mundo, as imagens e o grupo sobem; as notas do mestre ficam na aventura.
// -----------------------------------------------------------------------------

import { makeId } from './character';
import { createPlayer, migrateAdventure, playerOf } from './adventure';

export const CAMPAIGN_SCHEMA_VERSION = 1;

const str = (v) => (typeof v === 'string' ? v : '');
const arr = (v) => (Array.isArray(v) ? v : []);

/** Uma campanha nova. */
export function createCampaign({ name = '' } = {}) {
  const at = new Date().toISOString();
  return { schemaVersion: CAMPAIGN_SCHEMA_VERSION, id: makeId(), name, cover: null, world: '', images: [], notes: '', party: [], createdAt: at, updatedAt: at };
}

/** Uma campanha guardada (ou de um arquivo) na forma atual. */
export function migrateCampaign(raw) {
  const base = createCampaign();
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    ...base,
    ...src,
    schemaVersion: CAMPAIGN_SCHEMA_VERSION,
    id: str(src.id) || base.id,
    name: str(src.name),
    cover: str(src.cover) || null,
    world: str(src.world),
    images: arr(src.images).filter((u) => typeof u === 'string' && u),
    notes: str(src.notes),
    party: arr(src.party).map(playerOf).filter(Boolean),
    createdAt: str(src.createdAt) || base.createdAt,
    updatedAt: str(src.updatedAt) || str(src.createdAt) || base.updatedAt,
  };
}

const plain = (name) => str(name).trim().toLowerCase();

/** Se dois jogadores são o mesmo. */
export function samePlayer(a, b) {
  if (a.characterId && b.characterId) return a.characterId === b.characterId;
  return a.id === b.id || (!!plain(a.name) && plain(a.name) === plain(b.name));
}

/** O grupo com os jogadores que chegam, unindo os iguais. */
export function joinParty(party, incoming, { all = true } = {}) {
  const out = [...party];
  const ids = new Map();
  for (const p of incoming) {
    const at = out.findIndex((x) => samePlayer(x, p));
    if (at >= 0) {
      ids.set(p.id, out[at].id);
      out[at] = { ...p, ...out[at] };
    } else if (all) {
      out.push(out.some((x) => x.id === p.id) ? { ...createPlayer(p), id: makeId() } : p);
      ids.set(p.id, out[out.length - 1].id);
    }
  }
  return { party: out, ids };
}

/** Uma aventura de antes das campanhas, separada na campanha e na aventura. */
export function splitAdventure(raw) {
  const { id, name, cover, createdAt, updatedAt } = migrateAdventure(raw);
  return {
    campaign: migrateCampaign({ id, name, cover, createdAt, updatedAt, world: raw?.world, images: raw?.images, party: raw?.party }),
    adventure: migrateAdventure({ ...raw, id, campaignId: id, world: '', images: [], party: [] }),
  };
}

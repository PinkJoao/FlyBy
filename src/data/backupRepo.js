// =============================================================================
// backupRepo: juntar o que vai no arquivo do FlyBy e gravar o que volta dele
// =============================================================================
// O QUE FAZ
//   A parte do banco do schema/backup.js: lê o que a pessoa marcou, diz o que já está no aparelho e grava cada item.
//
// FUNÇÕES
//   collect(ids, { history }): as partes do arquivo. `ids` tem as listas characters, campaigns e creatures; `history` leva o que
//     aconteceu em jogo, das fichas e das cenas.
//   clashOf(item): como o item está aqui: null (não está), 'same', 'newer' (o arquivo é o mais novo), 'older' ou 'here'.
//   hereOf(item): por dentro, o que está aqui com o mesmo id, na forma do arquivo. shapeOf(item): os dois na mesma forma.
//   restore(item, { replace, compendium, out }): grava um item; sem `replace`, o que já existe fica e entra uma cópia com id novo.
//
// DECISÕES E ARMADILHAS
//   - As datas do arquivo ficam: importar duas vezes o mesmo arquivo reconhece tudo como igual.
//   - Substituir um personagem por um arquivo sem histórico mantém o histórico daqui.
//   - As preferências não passam por aqui: moram no localStorage (settingsStore, tutorialStore).
// -----------------------------------------------------------------------------

import db from './db';
import { exportCampaign, importAdventure, restoreCampaign } from './adventureRepo';
import { getCharacter, importCharacter } from './characterRepo';
import { normalizePlayDoc } from '../engine/playState';
import { campaignAsIs, sameContent, stampOf } from '../schema/backup';
import { makeId, migrate } from '../schema/character';
import { migrateOwn } from '../schema/ownCreature';

/** As partes do arquivo, com o que está no banco. */
export async function collect({ characters = [], campaigns = [], creatures = [] }, { history = true } = {}) {
  const sheets = await Promise.all(characters.map(async (id) => {
    const [character, play] = await Promise.all([getCharacter(id), history ? db.play.get(id) : null]);
    return character && { character, ...(play ? { play } : {}) };
  }));
  const files = [];
  for (const id of campaigns) files.push(await exportCampaign(id, { history }));
  return { characters: sheets.filter(Boolean), campaigns: files.filter(Boolean), creatures: (await db.creatures.bulkGet(creatures)).filter(Boolean) };
}

/** O que está aqui com o mesmo id, na forma do arquivo, ou null. */
async function hereOf({ group, id, data }) {
  if (!id) return null;
  if (group === 'characters') {
    const character = await getCharacter(id);
    return character && { character, ...(data.play ? { play: await db.play.get(id) } : {}) };
  }
  if (group === 'campaigns') return exportCampaign(id, { history: (data.adventures ?? []).some((f) => f?.plays?.length) });
  return group === 'creatures' ? (await db.creatures.get(id)) ?? null : null;
}

/** O item na forma de agora, para comparar um arquivo antigo com o que está aqui. */
function shapeOf(group, id, data) {
  if (group === 'characters') return { character: migrate(data.character), ...(data.play ? { play: normalizePlayDoc(data.play, id) } : {}) };
  return group === 'campaigns' ? campaignAsIs(data) : migrateOwn(data);
}

/** Como o item está neste aparelho. */
export async function clashOf(item) {
  const here = await hereOf(item);
  if (!here) return null;
  if (item.form === 'actor') return 'here';
  if (sameContent(shapeOf(item.group, item.id, here), shapeOf(item.group, item.id, item.data))) return 'same';
  const [a, b] = [stampOf({ group: item.group, data: here }), stampOf(item)];
  return !a || !b || a === b ? 'here' : b > a ? 'newer' : 'older';
}

/** Grava um item do arquivo. */
export async function restore(item, { replace = false, compendium = null, out = null } = {}) {
  const { group, form, data } = item;
  if (form === 'adventure') return importAdventure(data);
  if (group === 'campaigns') return restoreCampaign(data, { replace });
  const table = db[group];
  const here = item.id ? await table.get(item.id) : null;
  if (form === 'actor') return importCharacter(data, compendium, out, { replaceId: here && replace ? item.id : null });
  const id = item.id && (!here || replace) ? item.id : makeId();
  if (group === 'creatures') return table.put({ ...data, id });
  return db.transaction('rw', db.characters, db.play, async () => {
    await db.characters.put({ ...migrate(data.character), id });
    if (data.play) await db.play.put({ ...normalizePlayDoc(data.play, id), characterId: id });
  });
}

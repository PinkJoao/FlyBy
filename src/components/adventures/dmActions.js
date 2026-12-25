// =============================================================================
// dmActions: o que se faz com uma campanha, uma aventura ou uma cena inteira
// =============================================================================
// O QUE FAZ
//   Renomear, mover, exportar e apagar, num lugar só (DDL-0464): o menu da página e o ⋯ dos cards leem daqui.
//
// FUNÇÕES
//   nameOf(record, noun): o nome, ou "Untitled campaign".
//   campaignItems(campaign, hooks), adventureItems(adventure, hooks), sceneItems(scene, hooks): os itens de menu.
//     `hooks`: `own` (os itens da tela, antes de apagar), `onRename(nome)` (a página com um rascunho em edição; sem ele, grava aqui),
//     `before()` (entre a confirmação e o apagar: soltar o rascunho), `after()` (depois) e `onMove(campanha, ultima)`.
//   askName(record, noun, onRename): pergunta o nome novo.
//   askDelete(record, noun, what, remove, hooks): pergunta e apaga.
//   askMove(adventure, onMove): passa a aventura para outra campanha.
//
// DECISÕES E ARMADILHAS
//   - A página grava com atraso (useLazySave): `before` solta o que estava pendente, senão ele voltaria depois do apagar.
//   - Apagar a campanha encerra a sessão dela; mover com a sessão aberta é recusado.
//   - A única aventura leva a campanha inteira junto, e a campanha de origem some (`ultima`).
// -----------------------------------------------------------------------------

import { removeScene, saveScene } from '../../data/adventureRepo';
import { downloadAdventure, downloadCampaign } from '../../hooks/useAdventureImport';
import useAdventureStore from '../../store/adventureStore';
import useSessionStore, { endHost } from '../../store/sessionStore';
import { ask, confirm, problem } from '../common/dialog';
import { notify } from '../common/notify';
import { askText } from './askText';

/** O nome, ou o de quem não tem. */
export const nameOf = (record, noun) => record.name || `Untitled ${noun}`;

/** Pergunta o nome novo. */
async function askName(record, noun, onRename) {
  const name = await askText(`Rename ${noun}`, `${noun[0].toUpperCase()}${noun.slice(1)} name`, record.name);
  if (name != null && name !== record.name) onRename(name);
}

/** Pergunta e apaga. */
async function askDelete(record, noun, what, remove, { before, after } = {}) {
  const ok = await confirm({ title: `Delete ${noun}`, message: `Delete "${nameOf(record, noun)}"${what}? This cannot be undone.`, confirmLabel: 'Delete', danger: true });
  if (!ok) return;
  before?.();
  await remove(record.id);
  after?.();
}

/** Os itens de uma campanha. */
export function campaignItems(campaign, { own = [], onRename, ...hooks } = {}) {
  const { getCampaign, saveCampaign, removeCampaign } = useAdventureStore.getState();
  const remove = (id) => {
    if (useSessionStore.getState().host?.campaignId === id) endHost();
    return removeCampaign(id);
  };
  return [
    ...own,
    { label: 'Rename', onClick: () => askName(campaign, 'campaign', onRename ?? ((name) => saveCampaign({ ...(getCampaign(campaign.id) ?? campaign), name }))) },
    { label: 'Export campaign', sub: 'With every adventure', onClick: () => downloadCampaign(campaign.id) },
    { label: 'Delete campaign', danger: true, onClick: () => askDelete(campaign, 'campaign', ' with its adventures, scenes and NPCs', remove, hooks) },
  ];
}

/** Passa a aventura para outra campanha. */
async function askMove(adventure, onMove) {
  const { adventures, campaigns, move } = useAdventureStore.getState();
  const from = campaigns.find((c) => c.id === adventure.campaignId);
  if (useSessionStore.getState().host?.campaignId === from.id) {
    await problem({ title: 'A session is on', message: 'End the session of this campaign first, then move the adventure.' });
    return;
  }
  const others = campaigns.filter((c) => c.id !== from.id);
  const last = adventures.filter((a) => a.campaignId === from.id).length === 1;
  const res = await ask({
    title: `Move ${nameOf(adventure, 'adventure')}`,
    message: last
      ? `It is the only adventure of ${nameOf(from, 'campaign')}, so the world, the pictures, the NPCs and the players go with it, and ${nameOf(from, 'campaign')} is removed. The same players become one.`
      : 'Its scenes, NPCs and history go with it. The players stay here: the ones with the same name there are matched.',
    fields: [{ type: 'select', name: 'to', label: 'Campaign', default: others[0].id, options: others.map((c) => ({ value: c.id, label: nameOf(c, 'campaign') })) }],
    actions: [{ label: 'Cancel', value: null }, { label: 'Move', value: 'ok', tone: 'primary' }],
    dismissValue: null,
  });
  if (res?.action !== 'ok') return;
  const to = campaigns.find((c) => c.id === res.values.to);
  await move(adventure.id, to.id);
  notify(`${nameOf(adventure, 'adventure')} is now in ${nameOf(to, 'campaign')}`);
  onMove?.(to, last);
}

/** Os itens de uma aventura. */
export function adventureItems(adventure, { own = [], onRename, onMove, ...hooks } = {}) {
  const { campaigns, getById, save, remove } = useAdventureStore.getState();
  return [
    ...own,
    { label: 'Rename', onClick: () => askName(adventure, 'adventure', onRename ?? ((name) => save({ ...(getById(adventure.id) ?? adventure), name }))) },
    ...(campaigns.length > 1 ? [{ label: 'Move to another campaign', onClick: () => askMove(adventure, onMove) }] : []),
    { label: 'Export adventure', sub: 'Scenes, NPCs, images', onClick: () => downloadAdventure(adventure.id) },
    { label: 'Delete adventure', danger: true, onClick: () => askDelete(adventure, 'adventure', ' with its scenes and NPCs', remove, hooks) },
  ];
}

/** Os itens de uma cena. */
export function sceneItems(scene, { own = [], onRename, ...hooks } = {}) {
  const rename = onRename ?? (async (name) => {
    await saveScene({ ...scene, name });
    hooks.after?.();
  });
  return [
    { label: 'Rename', onClick: () => askName(scene, 'scene', rename) },
    ...own,
    { label: 'Delete scene', danger: true, onClick: () => askDelete(scene, 'scene', '', removeScene, hooks) },
  ];
}

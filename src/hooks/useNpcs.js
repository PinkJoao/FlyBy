// =============================================================================
// useNpcs: os NPCs de uma campanha ou aventura, e o que se faz com eles
// =============================================================================
// O QUE FAZ
//   A lista e as ações que a aba NPCs da campanha e a aba Cast da aventura dividem.
//
// FUNÇÕES
//   useNpcs(campaignId, adventureId): { npcs, addFrom(creature), addBlank(), open(npc), menuOf(npc) }. Sem `adventureId`, os da campanha.
//     Por dentro: reload(), make(opts), rename(n), askRemove(n), keep(n).
//
// DECISÕES E ARMADILHAS
//   - "Blank NPC" (DDL-0377) cria o NPC com o bloco de partida (blankNpcBlock) e abre o editor dele em Build.
//   - "Keep in the campaign" troca a dona do NPC: ele entra nas cenas de todas as aventuras.
// -----------------------------------------------------------------------------

import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { askText } from '../components/adventures/askText';
import { confirm } from '../components/common/dialog';
import { notify } from '../components/common/notify';
import { listCampaignNpcs, listNpcs, removeNpc, saveNpc } from '../data/adventureRepo';
import { blankNpcBlock, createNpc } from '../schema/adventure';
import useModePrefix from './useModePrefix';

export default function useNpcs(campaignId, adventureId = null) {
  const navigate = useNavigate();
  const prefix = useModePrefix();
  const [npcs, setNpcs] = useState(null);
  const root = adventureId ? `/adventure/${adventureId}` : `/campaign/${campaignId}`;
  const reload = useCallback(() => (adventureId ? listNpcs(adventureId) : listCampaignNpcs(campaignId)).then(setNpcs), [adventureId, campaignId]);
  useEffect(() => {
    reload();
  }, [reload]);

  const make = (opts) => ({ ...createNpc(adventureId ?? '', opts), campaignId: adventureId ? null : campaignId });
  const rename = async (n) => {
    const name = await askText('Rename NPC', 'Name', n.name);
    if (name == null || name === n.name) return;
    await saveNpc({ ...n, name });
    reload();
  };
  const askRemove = async (n) => {
    const ok = await confirm({ title: 'Delete NPC', message: `Delete "${n.name || 'Unnamed'}"?${n.campaignId ? ' It leaves the scenes of every adventure of the campaign.' : ''}`, confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    await removeNpc(n.id);
    reload();
  };
  const keep = async (n) => {
    await saveNpc({ ...n, adventureId: '', campaignId });
    notify(`${n.name || 'The NPC'} is now in every adventure of the campaign`);
    reload();
  };

  return {
    npcs,
    open: (n) => navigate(`${root}${prefix}/creature/npc/${n.id}`),
    addFrom: async (m) => {
      await saveNpc(make({ name: m.name, creature: { name: m.name, source: m.source } }));
      reload();
    },
    addBlank: async () => {
      const npc = make({ name: 'New NPC', block: blankNpcBlock('New NPC') });
      await saveNpc(npc);
      navigate(`${root}/creature/npc/${npc.id}`);
    },
    menuOf: (n) => [
      { label: 'Rename', onClick: () => rename(n) },
      ...(n.campaignId ? [] : [{ label: 'Keep in the campaign', sub: 'For the scenes of every adventure', onClick: () => keep(n) }]),
      { label: 'Delete', danger: true, onClick: () => askRemove(n) },
    ],
  };
}

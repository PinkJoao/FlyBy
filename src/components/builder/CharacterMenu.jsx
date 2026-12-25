// =============================================================================
// CharacterMenu: o menu da página do personagem
// =============================================================================
// O QUE FAZ
//   O menu do app (AppMenu) com o que é DESTE personagem, igual nos modos ficha e jogo (DDL-0120): exportar, o guia, as campanhas
//   dele, duplicar e apagar.
//
// FUNÇÕES
//   CharacterMenu(props): o menu; `tour={false}` na cópia do topo compacto, para o tutorial apontar só o do topo.
//     setGuided(guided): liga ou desliga o guia do personagem.
//     rerun(): recomeça o guia de criação.
//
// DECISÕES E ARMADILHAS
//   - O que se faz com o personagem inteiro mora em characterActions, lido também pelo ⋯ da lista.
//   - Importar um personagem é da lista (Characters), onde o novo aparece: na ficha ele abria outro personagem (DDL-0464).
//   - setGuided lê o personagem do store: o menu fica aberto e ele muda embaixo.
// -----------------------------------------------------------------------------

import { useNavigate } from 'react-router-dom';
import { useCards } from '../../store/campaignKeys';
import useCharacterStore from '../../store/characterStore';
import AppMenu from '../common/AppMenu';
import { menu } from '../common/dialog';
import { notify } from '../common/notify';
import CharacterCampaigns from '../session/CharacterCampaigns';
import { guidanceActive } from '../wizard/guidancePendencies';
import { characterItems } from './characterActions';

/**
 * O menu da página do personagem.
 * @param {{ character: object, db: object, save: Function, tour?: boolean }} props
 */
export default function CharacterMenu({ character, db, save, tour = true }) {
  const navigate = useNavigate();
  const cards = useCards(character.id);
  const guided = guidanceActive(character);

  const setGuided = (on) => {
    const latest = useCharacterStore.getState().getById(character.id) ?? character;
    save({ ...latest, meta: { ...latest.meta, guided: on } });
  };
  const rerun = () => {
    save({ ...character, meta: { ...character.meta, creating: true } });
    navigate(`/build/${character.id}/wizard`);
  };

  return (
    <AppMenu
      tour={tour}
      subject={character.meta.name || 'Unnamed'}
      items={characterItems(character, db, {
        own: [
          { label: 'Guide for this character', checked: guided, toggle: true, onClick: () => setGuided(!guided) },
          { label: 'Re-run the creation guide', onClick: rerun },
          ...(cards.length ? [{ label: 'Campaigns', sub: cards.map((c) => c.name).join(', '), onClick: () => menu({ title: 'Campaigns', content: <CharacterCampaigns character={character} /> }) }] : []),
        ],
        onCopy: (copy) => copy && notify(`"${copy.meta.name}" is in your characters`),
        onDelete: () => navigate('/', { replace: true }),
      })}
    />
  );
}

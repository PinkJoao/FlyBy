// =============================================================================
// SceneLog: o histórico da cena em jogo, o chat do mestre
// =============================================================================
// O QUE FAZ
//   O painel do chat (chat/ChatPanel) sobre o documento de jogo da cena: ao lado da página ou na gaveta. Os cartões de dano de um monstro ganham o
//   "Apply to" e os de ataque o "Roll damage".
//
// FUNÇÕES
//   SceneLog({ play, actions, scene, campaignId, focus, tools, onClose }): `scene` é o id da cena; `focus` ({ name, event, line }), de quem é o terceiro filtro no
//     combate; `tools`, o botão do cenário; `onClose`, só na gaveta.
//
// DECISÕES E ARMADILHAS
//   - Sem "limpar": o histórico fica com a cena, para a próxima sessão lembrar.
//   - Desfazer e refazer seguem o documento inteiro, filtrado ou não.
// -----------------------------------------------------------------------------

import useAdventureStore from '../../store/adventureStore';
import { partyLook } from '../session/tableLook';
import ChatPanel, { ChatDrawer } from '../chat/ChatPanel';
import { undoOf } from './undoOf';

const NONE = [];

export default function SceneLog({ play, actions, scene, campaignId, focus = null, tools = null, onClose = null }) {
  const party = useAdventureStore((s) => s.campaigns.find((c) => c.id === campaignId)?.party) ?? NONE;
  if (!play.doc) return null;
  const props = {
    side: 'host',
    owner: campaignId,
    doc: play.doc,
    undo: undoOf(play),
    scene,
    focus,
    tools,
    look: partyLook(party),
    cards: { onDamage: actions.onDamage, live: { actionsOf: actions.actionsOf } },
    empty: 'Nothing happened yet. The rolls of the creatures and what you log of the players show here, and you can undo them.',
  };
  return onClose ? <ChatDrawer {...props} onClose={onClose} /> : <ChatPanel {...props} />;
}

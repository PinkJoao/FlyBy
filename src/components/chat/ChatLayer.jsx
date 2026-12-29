// =============================================================================
// ChatLayer: o chat por cima de qualquer página
// =============================================================================
// O QUE FAZ
//   O aviso de uma mensagem nova abre o chat onde ele está. Numa página que não tem o painel (a ficha em Build, a campanha), abre esta gaveta, com a
//   conversa e o que a mesa fez.
//
// FUNÇÕES
//   ChatLayer(): a gaveta, ou nada.
// -----------------------------------------------------------------------------

import useAdventureStore from '../../store/adventureStore';
import useChatStore, { closeLayer } from '../../store/chatStore';
import useCharacterStore from '../../store/characterStore';
import useSessionStore from '../../store/sessionStore';
import { guestLook, partyLook } from '../session/tableLook';
import { ChatDrawer } from './ChatPanel';

export default function ChatLayer() {
  const layer = useChatStore((s) => s.layer);
  const guest = useSessionStore((s) => s.guest);
  const party = useAdventureStore((s) => s.campaigns.find((c) => c.id === layer?.key)?.party);
  const meta = useCharacterStore((s) => s.characters.find((c) => c.id === layer?.key)?.meta);
  if (!layer) return null;
  const me = layer.host ? null : { name: meta?.name ?? '', key: guest?.table?.you, id: layer.key };
  const look = layer.host ? partyLook(party ?? []) : guestLook(guest, { name: 'You', side: 'ally', art: { src: meta?.portrait, icon: 'portrait' } });
  return <ChatDrawer side={layer.host ? 'host' : 'guest'} owner={layer.key} me={me} look={look} empty="Nothing yet. What the table says, shows and rolls appears here." onClose={closeLayer} />;
}

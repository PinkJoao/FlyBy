// =============================================================================
// useChat: as linhas da mesa de uma campanha ou de um personagem
// =============================================================================
// O QUE FAZ
//   Dá ao painel do chat as linhas da sessão ligada ou, sem ela, as que ficaram guardadas no aparelho (data/chatRepo).
//
// FUNÇÕES
//   useChat(side, owner): { feed, linked, talks, title, icon, clear }. `side`: 'host' ou 'guest'; `owner`, a campanha ou o personagem; `linked`, a
//     sessão é dele; `talks`, dá para escrever à mesa; `title` e `icon`, "Chat", ou "History" sem uma mesa; `clear()`, tira as rolagens e as notícias.
//
// DECISÕES E ARMADILHAS
//   - Limpar deixa a conversa e as imagens: apagadas aqui, as imagens voltariam na próxima ligação.
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import { getChat, saveChat } from '../data/chatRepo';
import { isTalk } from '../engine/chat';
import useChatStore, { setKept } from '../store/chatStore';
import useSessionStore, { clearNews, isOver } from '../store/sessionStore';

const NONE = [];

export default function useChat(side, owner) {
  const now = useSessionStore((s) => (owner && (side === 'host' ? s.host?.campaignId : s.guest?.characterId) === owner ? s[side] : null));
  const kept = useChatStore((s) => s.kept[owner]) ?? NONE;
  const on = !!now;
  useEffect(() => {
    if (on || !owner) return undefined;
    let live = true;
    getChat(owner).then((lines) => live && setKept(owner, lines)).catch(() => {});
    return () => {
      live = false;
    };
  }, [on, owner]);
  const linked = on && (side === 'host' || (!!now.adventure && !isOver(now.status)));
  const clear = () => {
    if (on) return clearNews(side);
    const lines = kept.filter(isTalk);
    setKept(owner, lines);
    return saveChat(owner, lines).catch(() => {});
  };
  return {
    feed: now?.feed ?? kept,
    linked,
    talks: linked && (side === 'host' || !!now.talks),
    title: linked ? 'Chat' : 'History',
    icon: linked ? 'chat' : 'history',
    clear,
  };
}

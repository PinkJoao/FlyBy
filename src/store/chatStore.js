// =============================================================================
// chatStore: o que se disse na mesa e ainda não foi lido
// =============================================================================
// O QUE FAZ
//   Conta as mensagens e as imagens que chegaram com o chat fechado, e dá o aviso curto que leva a elas.
//
// FUNÇÕES
//   useChatStore: { unread, reading, filters, kept, layer }: por chat (a campanha ou o personagem), quantas não lidas, quantos painéis abertos, o filtro
//     escolhido e as linhas lidas do banco (useChat); `layer`, o chat que o app abre por cima da página (chat/ChatLayer).
//   setFilter(key, filter), setKept(key, lines): os dois.
//   talkCame({ key, host, line }): chegou uma mensagem ou uma imagem.
//   openChat(key, host): abre o chat, pela porta da página ou por cima dela. closeLayer(): fecha o de cima.
//   useReading(key): o painel deste chat está à vista. useUnread(key): quantas ele tem por ler. useChatDoor(key, open): como esta página o abre.
//
// DECISÕES E ARMADILHAS
//   - Com o painel à vista não há aviso: a mensagem já apareceu nele. Abrir o chat tira o aviso que estava na tela, que cobria a própria mensagem.
//   - O aviso de uma imagem abre a imagem, que é o que se quer ver; ela conta como lida quando se abre o chat.
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import { create } from 'zustand';
import { notify } from '../components/common/notify';
import { newsLine } from '../engine/chat';
import { showImageViewer } from './imageViewerStore';
import useNoticeStore from './noticeStore';

const useChatStore = create(() => ({ unread: {}, reading: {}, layer: null, filters: {}, kept: {} }));
export default useChatStore;

const doors = new Map();

export function openChat(key, host) {
  const door = doors.get(key);
  if (door) door();
  else useChatStore.setState({ layer: { key, host } });
}

export const setFilter = (key, filter) => useChatStore.setState((s) => ({ filters: { ...s.filters, [key]: filter } }));
export const setKept = (key, lines) => useChatStore.setState((s) => ({ kept: { ...s.kept, [key]: lines } }));
export const closeLayer = () => useChatStore.setState({ layer: null });

export function talkCame({ key, host, line }) {
  const { reading, unread } = useChatStore.getState();
  if (reading[key] && globalThis.document?.visibilityState !== 'hidden') return;
  const n = (unread[key] ?? 0) + 1;
  useChatStore.setState({ unread: { ...unread, [key]: n } });
  notify(newsLine(line, n), {
    about: `chat:${key}`,
    icon: line.pic ? 'portrait' : 'chat',
    onTap: () => (line.pic ? showImageViewer([{ src: line.pic, alt: line.name || `From ${line.who}` }]) : openChat(key, host)),
  });
}

export function useReading(key) {
  useEffect(() => {
    if (!key) return undefined;
    const count = (by) => useChatStore.setState((s) => ({ reading: { ...s.reading, [key]: (s.reading[key] ?? 0) + by }, unread: { ...s.unread, [key]: 0 } }));
    count(1);
    useNoticeStore.getState().drop(`chat:${key}`);
    return () => count(-1);
  }, [key]);
}

export const useUnread = (key) => useChatStore((s) => s.unread[key] ?? 0);

export function useChatDoor(key, open) {
  useEffect(() => {
    if (!key || !open) return undefined;
    doors.set(key, open);
    return () => { if (doors.get(key) === open) doors.delete(key); };
  }, [key, open]);
}

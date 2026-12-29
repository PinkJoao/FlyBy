// =============================================================================
// useScenery: as imagens do cenário, de um lado e do outro
// =============================================================================
// FUNÇÕES
//   useScenery(characterId): as do jogador ({ id, pic, now, pinned }), da sessão ligada ou guardadas no aparelho.
//   useShowScenery(scene, adventure, on): com a mesa da campanha aberta e a cena em jogo (`on`), leva aos jogadores a imagem da cena e as fixadas.
//
// DECISÕES E ARMADILHAS
//   - Sem cenário na cena nova, a lista vai vazia: a imagem da anterior não fica.
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import { getChat } from '../data/chatRepo';
import useChatStore, { setKept } from '../store/chatStore';
import useSessionStore, { sceneryKey, showScenery } from '../store/sessionStore';

const NONE = [];

export default function useScenery(characterId) {
  const now = useSessionStore((s) => (s.guest?.characterId === characterId ? s.guest.scenery : null));
  const key = sceneryKey(characterId);
  const kept = useChatStore((s) => s.kept[key]);
  const known = !!now;
  useEffect(() => {
    if (known) return undefined;
    let live = true;
    getChat(key).then((list) => live && setKept(key, list)).catch(() => {});
    return () => {
      live = false;
    };
  }, [known, key]);
  return now ?? kept ?? NONE;
}

export function useShowScenery(scene, adventure, on) {
  const hosting = useSessionStore((s) => !!s.host && s.host.campaignId === adventure?.campaignId);
  const live = on && hosting && !!scene;
  const picture = scene?.scenery ?? null;
  const pinned = adventure?.pinned ?? NONE;
  useEffect(() => {
    if (live) showScenery([...new Set([picture, ...pinned])].filter(Boolean).map((src) => ({ src, now: src === picture, pinned: pinned.includes(src) })));
  }, [live, picture, pinned]);
}

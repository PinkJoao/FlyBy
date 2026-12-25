// =============================================================================
// useHostScene: a cena aberta em jogo é a que a mesa acompanha
// =============================================================================
// O QUE FAZ
//   Avisa a sessão conectada de qual cena o mestre abriu em jogo, e se ela tem combate. Sem sessão, nada.
//
// FUNÇÕES
//   useHostScene(sceneId, state, campaignId): `state` é o estado da cena, ou null se ela não está em jogo; `campaignId`, a campanha dela.
//
// DECISÕES E ARMADILHAS
//   - Avisa também quando a sessão começa com a cena já aberta: por isso o id da campanha da sessão está entre os gatilhos.
//   - Uma cena de outra campanha não vai para a mesa: o mestre pode espiar.
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import useSessionStore, { showScene } from '../store/sessionStore';

/** A cena em jogo, para a mesa. */
export default function useHostScene(sceneId, state, campaignId) {
  const hosting = useSessionStore((s) => !!s.host && s.host.campaignId === campaignId);
  const fighting = state ? state.combat.on : null;
  useEffect(() => {
    if (hosting && fighting != null) showScene(sceneId, fighting);
  }, [hosting, sceneId, fighting]);
}

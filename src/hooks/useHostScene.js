// =============================================================================
// useHostScene: a cena aberta em jogo é a que a mesa acompanha
// =============================================================================
// O QUE FAZ
//   Avisa a sessão conectada de qual cena o mestre abriu em jogo, e se ela tem combate. Sem sessão, nada.
//
// FUNÇÕES
//   useHostScene(sceneId, state): `state` é o estado da cena, ou null se ela não está em jogo.
//
// DECISÕES E ARMADILHAS
//   - Avisa também quando a sessão começa com a cena já aberta: por isso o id da aventura da sessão está entre os gatilhos.
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import useSessionStore, { showScene } from '../store/sessionStore';

/** A cena em jogo, para a mesa. */
export default function useHostScene(sceneId, state) {
  const hosting = useSessionStore((s) => s.host?.adventureId);
  const fighting = state ? state.combat.on : null;
  useEffect(() => {
    if (hosting && fighting != null) showScene(sceneId, fighting);
  }, [hosting, sceneId, fighting]);
}

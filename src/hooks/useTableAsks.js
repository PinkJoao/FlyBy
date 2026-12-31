// =============================================================================
// useTableAsks: a ficha em jogo rola o que o mestre pediu
// =============================================================================
// O QUE FAZ
//   Abre a rolagem da salvaguarda ou do teste que o jogador aceitou rolar, e entrega o total (store/sheetDesk). O resto do que o mestre manda a
//   ficha faz sozinha, em qualquer página (components/session/SessionSheet).
//
// FUNÇÕES
//   useTableAsks({ characterId, ready, catalog, record, rollAsked }): `rollAsked(ask)` abre a rolagem e resolve com o total, ou null.
//
// DECISÕES E ARMADILHAS
//   - Só a ficha aberta em jogo rola: ela tem os bônus, os efeitos e o dado na tela.
//   - Com o dado na tela, o que a salvaguarda decide (os PV que caem) espera ele parar (session/curtain).
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import { diceEnd } from '../session/curtain';
import useSessionStore, { setAsk } from '../store/sessionStore';
import { fulfil, isRolled } from '../store/sheetDesk';

const NONE = [];

export default function useTableAsks({ characterId, ready, catalog, record, rollAsked }) {
  const asks = useSessionStore((s) => (s.guest?.characterId === characterId ? s.guest.asks : null)) ?? NONE;

  useEffect(() => {
    const next = ready && asks.find((a) => a.go && !a.done && !a.back && isRolled(a.ask));
    if (!next) return;
    const { id, ask, go } = next;
    setAsk(id, { go: false });
    rollAsked(ask, go === 'quick').then(async (total) => {
      await diceEnd();
      if (total != null) fulfil({ ask, characterId, catalog, record, total });
    });
  }, [asks, ready, catalog, characterId, record, rollAsked]);
}

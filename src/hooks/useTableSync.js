// =============================================================================
// useTableSync: o combate da ficha no passo do combate do mestre
// =============================================================================
// O QUE FAZ
//   Numa sessão, a ficha começa o combate leve quando o mestre começa o dele, vira a rodada quando chega a vez do jogador (a
//   ação, a bônus e a reação voltam, e o que durava até ali termina) e o fecha quando o mestre encerra.
//
// FUNÇÕES
//   useTableSync({ characterId, state, catalog, record }): `record` grava um evento na ficha. Devolve o combate da mesa para os controles
//     da ficha: { mine, ending, end } ou null, sem combate na sessão ou sem lugar nele.
//
// DECISÕES E ARMADILHAS
//   - Os passos são do motor (engine/sessionTable, syncStep) e contam o que já foi tratado: desfazer na ficha não é refeito.
//   - Lê o `seen` de agora do store dentro do efeito: no modo de desenvolvimento ele roda duas vezes com a mesma foto.
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import { endCombatEvent, joinFightEvent, nextTurnEvent } from '../engine/playCombat';
import { syncStep, yourTurn } from '../engine/sessionTable';
import useSessionStore, { endTurn, markSeen } from '../store/sessionStore';

export default function useTableSync({ characterId, state, catalog, record }) {
  const guest = useSessionStore((s) => (s.guest?.characterId === characterId ? s.guest : null));
  const table = guest?.table ?? null;
  const seen = guest?.seen ?? null;

  useEffect(() => {
    if (!state) return;
    const step = syncStep({ table, combat: state.combat, seen: useSessionStore.getState().guest?.seen });
    if (!step) return;
    if (step.kind === 'end') {
      markSeen(null);
      if (state.combat) record(endCombatEvent({ state }));
      return;
    }
    markSeen({ fight: step.fight, round: step.round });
    if (step.kind === 'start' && step.on) record(joinFightEvent({ catalog, round: step.round, initiative: step.init }));
    if (step.kind === 'turn' && state.combat) record(nextTurnEvent({ state, round: step.round }));
  }, [table, seen, state, catalog, record]);

  if (!table?.fight || !table.you) return null;
  return { mine: yourTurn(table), ending: !!guest.ending, end: endTurn };
}

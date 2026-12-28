// =============================================================================
// useTableSync: o combate da ficha no passo do combate do mestre
// =============================================================================
// O QUE FAZ
//   Numa sessão, a ficha começa o combate leve quando o mestre começa o dele, vira a rodada quando chega a vez do jogador (a
//   ação, a bônus e a reação voltam, e o que durava até ali termina) e o fecha quando o mestre encerra. Entre uma vez e outra, tira
//   a condição cujo prazo passou (engine/until).
//
// FUNÇÕES
//   useTableSync({ characterId, state, catalog, record }): `record` grava um evento na ficha. Os controles do turno leem useTableTurn.
//
// DECISÕES E ARMADILHAS
//   - Vive na SessionSheet, acima das páginas: a rodada anda também com o jogador no Build.
//   - Os passos são do motor (engine/sessionTable, syncStep) e contam o que já foi tratado: desfazer na ficha não é refeito.
//   - Lê o `seen` de agora do store dentro do efeito: no modo de desenvolvimento ele roda duas vezes com a mesma foto.
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import { endCombatEvent, joinFightEvent, nextTurnEvent, timeUpEvent } from '../engine/playCombat';
import { clockOf, syncStep } from '../engine/sessionTable';
import useSessionStore, { markSeen } from '../store/sessionStore';

export default function useTableSync({ characterId, state, catalog, record }) {
  const guest = useSessionStore((s) => (s.guest?.characterId === characterId ? s.guest : null));
  const table = guest?.table ?? null;
  const seen = guest?.seen ?? null;

  useEffect(() => {
    if (!state) return;
    const step = syncStep({ table, combat: state.combat, seen: useSessionStore.getState().guest?.seen });
    if (!step) {
      const over = state.combat && table?.fight && !table.call ? timeUpEvent({ state, clock: clockOf(table) }) : null;
      if (over) record(over);
      return;
    }
    if (step.kind === 'end') {
      markSeen(null);
      if (state.combat) record(endCombatEvent({ state }));
      return;
    }
    markSeen({ fight: step.fight, round: step.round });
    if (step.kind === 'start' && step.on) record(joinFightEvent({ catalog, round: step.round, initiative: step.init }));
    if (step.kind === 'turn' && state.combat) record(nextTurnEvent({ state, round: step.round }));
  }, [table, seen, state, catalog, record]);
}

// =============================================================================
// useAskedChecks: pedir um teste às fichas ligadas, de dentro de uma janela do mestre
// =============================================================================
// O QUE FAZ
//   Dá às janelas de teste (um segredo, uma armadilha, a Influence) o botão de pedir a rolagem a quem está na sessão, e o total que
//   cada um rolou.
//
// FUNÇÕES
//   useAskedChecks(players, skill): { canAsk(player), stateOf(player), ask(players, mode) }. `stateOf` é null, 'asked' ou o total.
//
// DECISÕES E ARMADILHAS
//   - Fechar a janela tira da ficha o que ninguém rolou; um total que chega depois entra no histórico da cena.
//   - Só perícia: a ficha não sabe com que atributo o mestre quer uma ferramenta.
//   - Trocar a perícia na janela esquece o total da outra.
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import { skillCode } from '../engine/sessionAsk';
import { isTool } from '../engine/toolSkills';
import useSessionStore, { askChecks, endChecks, useSeats } from '../store/sessionStore';

export default function useAskedChecks(players, skill) {
  const seats = useSeats();
  const checks = useSessionStore((s) => s.host?.checks);
  useEffect(() => () => endChecks(), [skill]);
  const canAsk = (p) => !!(skillCode(skill) || isTool(skill)) && !!seats[p?.characterId];
  return {
    canAsk,
    stateOf: (p) => {
      const c = checks?.[p?.characterId];
      return c?.ask.skill === skill ? c.total ?? 'asked' : null;
    },
    ask: (list, mode = 'normal') => askChecks((list ?? players).filter(canAsk).map((p) => p.characterId), { skill, mode }),
  };
}

// =============================================================================
// useTableTurn: a vez do jogador no combate do mestre, para os controles da ficha
// =============================================================================
// O QUE FAZ
//   Diz aos controles do turno se é a vez deste personagem no combate da sessão, e passa a vez pelo mestre.
//
// FUNÇÕES
//   useTableTurn(characterId): { mine, round, ending, end }, com a rodada da mesa, ou null, sem combate na sessão ou sem lugar nele.
// -----------------------------------------------------------------------------

import { yourMove } from '../engine/sessionTable';
import useSessionStore, { endTurn } from '../store/sessionStore';

export default function useTableTurn(characterId) {
  const guest = useSessionStore((s) => (s.guest?.characterId === characterId ? s.guest : null));
  const table = guest?.table;
  if (!table?.fight || !table.you) return null;
  return { mine: yourMove(table), round: table.round, ending: !!guest.ending, end: endTurn };
}

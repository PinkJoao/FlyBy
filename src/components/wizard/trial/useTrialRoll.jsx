// =============================================================================
// useTrialRoll: a rolagem de uma prova do guia, com o dado do app
// =============================================================================
// O QUE FAZ
//   Mostra o dado de uma prova como o jogo mostra (3D ou direto no resultado, o que Settings diz) e só então entrega o
//   evento a quem pediu.
//
// FUNÇÕES
//   useTrialRoll(): { dice, roll(event, done), busy }; `dice` é o que se desenha na tela.
//
// DECISÕES E ARMADILHAS
//   - Nada disto entra no histórico nem na ficha: o evento nasce e morre na tela do guia.
//   - `done` roda uma vez só, quando o dado para, mesmo que o jogador toque para apressar.
// -----------------------------------------------------------------------------

import { useRef } from 'react';
import useRollStage from '../../../hooks/useRollStage';
import D20Overlay from '../../../dice3d/D20Overlay';

/** A rolagem de uma prova. */
export function useTrialRoll() {
  const { rollShow, stage, closeRoll } = useRollStage();
  const after = useRef(null);
  const roll = (event, done) => {
    if (after.current) return;
    if (!stage(event)) {
      done(event);
      return;
    }
    after.current = () => done(event);
  };
  const close = () => {
    closeRoll();
    const done = after.current;
    after.current = null;
    done?.();
  };
  return { roll, busy: !!rollShow, dice: rollShow?.kind === 'd20' ? <D20Overlay key={rollShow.event.id} show={rollShow.show} onDone={close} /> : null };
}

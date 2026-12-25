// =============================================================================
// useRollStage: o dado da rolagem na tela, e a mesa esperando por ele
// =============================================================================
// O QUE FAZ
//   Decide se uma rolagem mostra o d20 em destaque ou a bandeja (dice3d/rollShow, a preferência de Settings > Dice animation, o movimento
//   reduzido, o dado da mesa) e segura o que a sessão mandaria até ele sair (session/curtain). O mesmo para o jogador e para o mestre.
//
// FUNÇÕES
//   useRollStage(): { rollShow, stage(event), closeRoll }. `stage` diz se há dado a mostrar; `rollShow` é { show, event, kind }, com `kind` 'd20'
//     ou 'tray', para a página desenhar o overlay, que chama closeRoll.
//
// DECISÕES E ARMADILHAS
//   - Chame `stage` ANTES de gravar o evento: gravar já manda.
//   - Sair da página no meio do dado solta o que esperava.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { d20Show, shouldAnimate, shouldTray, trayShow } from '../dice3d/rollShow';
import { reducedMotion } from '../motion';
import { dropCurtain, raiseCurtain } from '../session/curtain';
import useSettingsStore from '../store/settingsStore';

export default function useRollStage() {
  const [rollShow, setRollShow] = useState(null);
  const setting = useSettingsStore((s) => s.diceAnimation);
  useEffect(() => dropCurtain, []);

  return {
    rollShow,
    stage: (event) => {
      const motion = { setting, reduced: reducedMotion() };
      const show = d20Show(event);
      const tray = show ? null : trayShow(event);
      const kind = shouldAnimate(show, motion) ? 'd20' : shouldTray(tray, motion) ? 'tray' : null;
      if (!kind) return false;
      raiseCurtain();
      setRollShow({ show: show ?? tray, event, kind });
      return true;
    },
    closeRoll: () => {
      setRollShow(null);
      dropCurtain();
    },
  };
}

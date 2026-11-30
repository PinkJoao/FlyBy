// =============================================================================
// SceneRollOverlay: os dados do jogador sobre a cena e a ficha da criatura
// =============================================================================
// O QUE FAZ
//   Desenha o d20 em destaque (D20Overlay) ou a bandeja (DiceTrayOverlay) da última rolagem que o
//   useSceneActions gravou (`actions.rollShow`), e fecha pelo `actions.closeRoll`. É o mesmo par de
//   overlays que o play mode do jogador abre no `record` do Play.jsx (DDL-0375).
//
// FUNÇÕES
//   SceneRollOverlay({ actions }): os overlays, ou nada quando não há rolagem a mostrar.
//
// DECISÕES E ARMADILHAS
//   - A chave é o id do evento: duas rolagens seguidas remontam a animação, como no jogo.
// -----------------------------------------------------------------------------

import D20Overlay from '../../dice3d/D20Overlay';
import DiceTrayOverlay from '../../dice3d/DiceTrayOverlay';

/** Os dados da última rolagem da cena. */
export default function SceneRollOverlay({ actions }) {
  const r = actions.rollShow;
  if (!r) return null;
  return r.kind === 'd20'
    ? <D20Overlay key={r.event.id} show={r.show} onDone={actions.closeRoll} />
    : <DiceTrayOverlay key={r.event.id} show={r.show} onDone={actions.closeRoll} />;
}

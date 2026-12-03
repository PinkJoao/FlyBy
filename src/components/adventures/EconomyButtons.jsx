// =============================================================================
// EconomyButtons: os quatro botões do turno de um jogador (o modo de combate do mestre, DDL-0394 e DDL-0403)
// =============================================================================
// O QUE FAZ
//   Action, Bonus action, Free action e Reaction, cada um com a cor do gasto (econ.module.css), numa grade de duas
//   colunas. O toque chama `onPick(gasto)`: quem usa abre a janela por etapas (PlayerActionPanel) com esse gasto.
//
// FUNÇÕES
//   EconomyButtons(props): a grade. `onPick(economy)`.
//
// DECISÕES E ARMADILHAS
//   - Uma peça só no cartão do jogador da página de combate (DDL-0407) e no painel do jogador (DDL-0403): os dois lugares abriam o turno de
//     jeitos diferentes até o painel deixar o compositor antigo.
// -----------------------------------------------------------------------------

import Button from '../common/Button';
import Icon from '../common/Icon';
import { ECONOMY_NAME } from './composerDraft';
import econ from '../play/econ.module.css';
import styles from './ScenePlay.module.css';

const ECONOMY = ['action', 'bonus', 'free', 'reaction'];

/**
 * Os quatro botões do turno.
 * @param {{ onPick: (economy: string) => void }} props
 */
export default function EconomyButtons({ onPick }) {
  return (
    <div className={styles.econGrid}>
      {ECONOMY.map((e) => (
        <Button key={e} className={`${styles.econBtn} ${econ[e] ?? ''}`} onClick={() => onPick(e)}>
          <Icon name="plus" />
          {ECONOMY_NAME[e]}
        </Button>
      ))}
    </div>
  );
}

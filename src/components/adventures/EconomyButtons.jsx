// =============================================================================
// EconomyButtons: os quatro botões do turno de um jogador (o modo de combate do mestre)
// =============================================================================
// O QUE FAZ
//   Action, Bonus action, Free action e Reaction, cada um com a cor do gasto (econ.module.css), numa grade de duas
//   colunas. O toque chama `onPick(gasto)`: quem usa abre a janela por etapas (PlayerActionPanel) com esse gasto.
//
// FUNÇÕES
//   EconomyButtons({ onPick }): a grade, no painel do jogador. Na página de combate os mesmos gastos são os botões que flutuam (SpendPod).
// -----------------------------------------------------------------------------

import Button from '../common/Button';
import Icon from '../common/Icon';
import { ECONOMY_NAME } from './composerDraft';
import econ from '../play/econ.module.css';
import styles from './ScenePlay.module.css';

const ECONOMY = ['action', 'bonus', 'free', 'reaction'];
const ICON = { action: 'econAction', bonus: 'econBonus', free: 'plus', reaction: 'econReaction' };
/**
 * Os quatro botões do turno.
 * @param {{ onPick: (economy: string) => void }} props
 */
export default function EconomyButtons({ onPick }) {
  return (
    <div className={styles.econGrid}>
      {ECONOMY.map((e) => (
        <Button key={e} className={`${styles.econBtn} ${econ[e] ?? ''}`} onClick={() => onPick(e)}>
          <Icon name={ICON[e]} />
          {ECONOMY_NAME[e]}
        </Button>
      ))}
    </div>
  );
}

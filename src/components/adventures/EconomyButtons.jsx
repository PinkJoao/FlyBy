// =============================================================================
// EconomyButtons: os quatro botões do turno de um jogador (o modo de combate do mestre, DDL-0394 e DDL-0403)
// =============================================================================
// O QUE FAZ
//   Action, Bonus action, Free action e Reaction, cada um com a cor do gasto (econ.module.css), numa grade de duas
//   colunas. O toque chama `onPick(gasto)`: quem usa abre a janela por etapas (PlayerActionPanel) com esse gasto.
//
// FUNÇÕES
//   EconomyButtons(props): a grade. `onPick(economy)`; `size="lg"` são os botões grandes da página de combate, com o que
//     entra em cada gasto numa linha abaixo (HINT, DDL-0416); o nome acessível segue só o nome do gasto (aria-label), a
//     linha vai ao title.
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
const HINT = {
  action: 'Attack, cast a spell, Dash, Help...',
  bonus: 'A bonus action spell or feature',
  free: 'Talk, drop or use an object',
  reaction: 'Opportunity attack, Shield...',
};

/**
 * Os quatro botões do turno.
 * @param {{ onPick: (economy: string) => void, size?: 'lg' }} props
 */
export default function EconomyButtons({ onPick, size }) {
  const lg = size === 'lg';
  return (
    <div className={lg ? `${styles.econGrid} ${styles.econLg}` : styles.econGrid}>
      {ECONOMY.map((e) => (
        <Button key={e} className={`${styles.econBtn} ${econ[e] ?? ''}`} onClick={() => onPick(e)} aria-label={lg ? ECONOMY_NAME[e] : undefined} title={lg ? HINT[e] : undefined}>
          <Icon name="plus" />
          {lg ? (
            <span className={styles.econText}>
              <span className={styles.econName}>{ECONOMY_NAME[e]}</span>
              <span className={styles.econHint}>{HINT[e]}</span>
            </span>
          ) : ECONOMY_NAME[e]}
        </Button>
      ))}
    </div>
  );
}

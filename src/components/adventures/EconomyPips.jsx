// =============================================================================
// EconomyPips: o marcador de ação, ação bônus e reação de um combatente (o painel de combate do mestre, DDL-0413)
// =============================================================================
// O QUE FAZ
//   Três marcas na cor de cada gasto (econ.module.css), ACESAS enquanto o combatente ainda tem a ação, a ação bônus e a
//   reação desta rodada e APAGADAS quando já gastou (turnEconomy do motor, lido do histórico), a regra dos botões de
//   gasto do play mode do jogador (DDL-0416). Não limitam nada: só lembram.
//   - por padrão: pontos que brilham, na lista de iniciativa e na faixa do celular (um desenho só, DDL-0416);
//   - `icons`: os ícones do play mode (econAction, econBonus, econReaction) em círculos, no topo da ficha em foco.
//
// FUNÇÕES
//   EconomyPips({ used, icons, className }): as marcas. `used` ({ action, bonus, reaction }, ou nada: nenhuma gasta; o
//     usedOf de economyOf.js), com o nome do usedText para o leitor de tela.
//
// DECISÕES E ARMADILHAS
//   - Um nome só para as três (role="img" e aria-label), sem um título por marca para o leitor de tela repetir.
//   - Até o DDL-0415 o cheio era o GASTO (letras A, B, R e pílulas com o nome); desde o DDL-0416 o aceso é o que SOBRA,
//     como no play mode do jogador, e o topo usa os mesmos ícones: as cores e o tutorial explicam.
//   - A marca que se apaga encolhe e volta uma vez (a animação da classe `used`, que só corre quando a classe entra); com
//     "reduzir movimento", não.
// -----------------------------------------------------------------------------

import Icon from '../common/Icon';
import econ from '../play/econ.module.css';
import { usedText } from './economyOf';
import styles from './EconomyPips.module.css';

const KINDS = [['action', 'econAction'], ['bonus', 'econBonus'], ['reaction', 'econReaction']];

/**
 * O marcador de gasto de um combatente.
 * @param {{ used?: { action?: boolean, bonus?: boolean, reaction?: boolean }|null, icons?: boolean, className?: string }} props
 */
export default function EconomyPips({ used = null, icons = false, className = '' }) {
  const text = usedText(used);
  return (
    <span className={`${styles.pips} ${icons ? styles.icons : styles.dots} ${className}`} role="img" aria-label={text} title={text}>
      {KINDS.map(([k, icon]) => (
        <span key={k} className={`${styles.pip} ${econ[k]} ${used?.[k] ? styles.used : ''}`} aria-hidden="true">
          {icons && <Icon name={icon} />}
        </span>
      ))}
    </span>
  );
}

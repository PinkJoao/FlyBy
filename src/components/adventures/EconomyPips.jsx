// =============================================================================
// EconomyPips: o marcador de ação, ação bônus e reação de um combatente (o painel de combate do mestre, DDL-0413)
// =============================================================================
// O QUE FAZ
//   Três marcas na cor de cada gasto (econ.module.css): vazadas enquanto o combatente ainda tem a ação, a ação bônus e a
//   reação desta rodada, cheias quando já gastou (turnEconomy do motor, lido do histórico). Não limitam nada: só lembram.
//   - `size="sm"`: bolinhas com a letra (A, B, R), nas linhas da lista de iniciativa.
//   - `size="xs"`: pontos sem letra, na faixa do celular.
//   - `labels`: pílulas com o nome e o visto, no topo da ficha em foco.
//
// FUNÇÕES
//   EconomyPips({ used, size, labels, className }): as marcas. `used` ({ action, bonus, reaction }, ou nada: nenhuma
//     gasta; o usedOf de economyOf.js), com o nome do usedText para o leitor de tela.
//
// DECISÕES E ARMADILHAS
//   - Um nome só para as três (role="img" e aria-label), sem um título por marca para o leitor de tela repetir.
//   - A marca que passa a cheia pulsa uma vez (a animação da classe `used`, que só corre quando a classe entra); com
//     "reduzir movimento", não.
// -----------------------------------------------------------------------------

import Icon from '../common/Icon';
import econ from '../play/econ.module.css';
import { usedText } from './economyOf';
import styles from './EconomyPips.module.css';

const KINDS = [['action', 'A', 'Action'], ['bonus', 'B', 'Bonus'], ['reaction', 'R', 'Reaction']];

/**
 * O marcador de gasto de um combatente.
 * @param {{ used?: { action?: boolean, bonus?: boolean, reaction?: boolean }|null, size?: 'xs'|'sm', labels?: boolean, className?: string }} props
 */
export default function EconomyPips({ used = null, size = 'sm', labels = false, className = '' }) {
  const text = usedText(used);
  return (
    <span className={`${styles.pips} ${labels ? styles.labels : styles[size]} ${className}`} role="img" aria-label={text} title={labels ? undefined : text}>
      {KINDS.map(([k, letter, name]) => (
        <span key={k} className={`${styles.pip} ${econ[k]} ${used?.[k] ? styles.used : ''}`} aria-hidden="true">
          {labels ? (
            <>
              {used?.[k] && <Icon name="check" />}
              {name}
            </>
          ) : size === 'xs' ? null : letter}
        </span>
      ))}
    </span>
  );
}

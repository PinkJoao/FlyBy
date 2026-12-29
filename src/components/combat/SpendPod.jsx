// =============================================================================
// SpendPod: os botões de ação do turno, os mesmos do jogador e do mestre
// =============================================================================
// O QUE FAZ
//   A ação, a Bonus Action e a reação numa coluna que flutua à esquerda, em qualquer tela: cada botão é também o indicador do que resta, e o toque abre a lista
//   do que aquele gasto paga. O monstro lendário ganha o quarto, com o número que resta; o jogador visto pelo mestre, o "+", do que não gasta nada.
//
// FUNÇÕES
//   SpendPod({ slots, onPick, round, tour }): `slots` são { slot, used, none, left }; `round` é a chave que acende os botões na rodada nova.
//
// DECISÕES E ARMADILHAS
//   - O gasto usado apaga mas ainda abre, e a lista avisa que já foi usado: liberdade com aviso, nunca trava. Só o que não tem nada a oferecer desliga.
//   - Vai por portal para o body: dentro da página, um ancestral com transform (a troca de modo, o deslize das abas) prenderia o fixed.
//   - No celular fica acima da barra do pé; fora dele, embaixo, na sobra à esquerda da ficha (o lugar é do CombatControls.module.css).
// -----------------------------------------------------------------------------

import { createPortal } from 'react-dom';
import Icon from '../common/Icon';
import styles from '../play/CombatControls.module.css';

const KIND = {
  action: { label: 'Action', icon: 'econAction' },
  bonus: { label: 'Bonus Action', icon: 'econBonus' },
  reaction: { label: 'Reaction', icon: 'econReaction' },
  legendary: { label: 'Legendary Actions', icon: 'sparkles' },
  free: { label: 'Something else', icon: 'plus' },
};

/**
 * A coluna dos gastos.
 * @param {{ slots: { slot: string, used?: boolean, none?: boolean, left?: number }[], onPick: (slot: string) => void, round?: number|null, tour?: string }} props
 */
export default function SpendPod({ slots, onPick, round = null, tour }) {
  return createPortal(
    <div key={round} data-floats="" data-spend="" data-flip="pod-spend" data-flip-from="left" className={`${styles.pod} ${styles.float} ${styles.left} ${styles.lighting}`} role="group" aria-label="Turn" data-tour={tour}>
      {slots.map(({ slot, used = false, none = false, left }) => {
        const { label, icon } = KIND[slot];
        const now = slot === 'free' ? null : none ? 'nothing to use' : left != null ? `${left} left` : used ? 'used' : 'available';
        return (
          <button
            key={slot}
            type="button"
            className={[styles.btn, styles[slot], used ? styles.spent : null].filter(Boolean).join(' ')}
            onClick={() => onPick(slot)}
            disabled={none}
            aria-label={now ? `${label}: ${now}` : label}
            title={now ? `${label} (${now})` : label}
          >
            <Icon name={icon} />
            {left != null && <span className={styles.count}>{left}</span>}
          </button>
        );
      })}
    </div>,
    document.body,
  );
}

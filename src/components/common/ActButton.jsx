// =============================================================================
// ActButton: o botão de uma janela de número ou de um cartão aberto (Hurt, Heal, Dash, Roll)
// =============================================================================
// O QUE FAZ
//   O ícone, o rótulo e o valor à direita, no tom do que ele faz: a cura verde, o dano vermelho, o resto na cor de destaque (DDL-0121).
//
// FUNÇÕES
//   ActButton(props): o botão.
// -----------------------------------------------------------------------------

import Icon from './Icon';
import styles from './ActButton.module.css';

/** Um botão: o ícone, o rótulo, o valor à direita e o tom. */
export default function ActButton({ icon, label, value, tone = 'neutral', onClick, disabled, title }) {
  return (
    <button type="button" className={`${styles.act} ${styles[tone]}`} onClick={onClick} disabled={disabled} title={title}>
      <span className={styles.actIcon} aria-hidden="true"><Icon name={icon} /></span>
      <span className={styles.actLabel}>{label}</span>
      {value != null && <span className={styles.actValue}>{value}</span>}
    </button>
  );
}

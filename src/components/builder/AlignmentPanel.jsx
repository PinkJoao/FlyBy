// =============================================================================
// AlignmentPanel: a escolha da tendência, na janela do cartão Alignment
// =============================================================================
// O QUE FAZ
//   As nove tendências na grade de sempre, do bem ao mal e da ordem ao caos. Tocar na escolhida a tira.
//
// FUNÇÕES
//   AlignmentPanel({ current }): a grade; fecha com o código, ou com '' quando a escolhida foi tirada. tone(code): por dentro, a tinta do eixo moral.
//
// DECISÕES E ARMADILHAS
//   - Uma janela, e não o verso do cartão (DDL-0484): nove botões de 40 px não cabem nele.
// -----------------------------------------------------------------------------

import { useDialogClose } from '../common/dialogContext';
import { ALIGNMENT_LABEL } from './labels';
import styles from './AlignmentPanel.module.css';

const ORDER = ['LG', 'NG', 'CG', 'LN', 'N', 'CN', 'LE', 'NE', 'CE'];
/** A tinta do eixo moral. */
const tone = (code) => (code.endsWith('G') ? styles.alignGood : code.endsWith('E') ? styles.alignEvil : styles.alignNeutral);

/** A grade das tendências. */
export default function AlignmentPanel({ current }) {
  const close = useDialogClose();
  return (
    <div className={styles.alignGrid}>
      {ORDER.map((code) => (
        <button
          key={code}
          type="button"
          aria-pressed={current === code}
          className={`${styles.alignBtn} ${tone(code)}${current === code ? ` ${styles.alignSel}` : ''}`}
          onClick={() => close(current === code ? '' : code)}
        >
          {ALIGNMENT_LABEL[code]}
        </button>
      ))}
    </div>
  );
}

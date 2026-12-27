// =============================================================================
// AlignmentGrid: a escolha da tendência, dentro do cartão Alignment
// =============================================================================
// O QUE FAZ
//   As nove tendências numa grade, do bem ao mal e da ordem ao caos. Tocar na escolhida a tira.
//
// FUNÇÕES
//   AlignmentGrid({ current, onSelect, axes }): a grade; `onSelect` recebe o código, ou '' quando a escolhida foi tirada. Com `axes`, o que
//     cada coluna e cada linha quer dizer, por extenso (o guia).
//   tone(code): por dentro, a tinta do eixo moral.
//
// DECISÕES E ARMADILHAS
//   - Num cartão estreito o botão mostra a sigla (LG), que é o que cabe com margem; o nome inteiro está no alto do cartão e no rótulo do
//     botão. Com lugar, as duas palavras aparecem (@container).
// -----------------------------------------------------------------------------

import { Fragment } from 'react';
import { ALIGNMENT_LABEL } from './labels';
import styles from './AlignmentGrid.module.css';

const ORDER = ['LG', 'NG', 'CG', 'LN', 'N', 'CN', 'LE', 'NE', 'CE'];
const COLUMNS = ['Rules matter', 'It depends', 'Freedom matters'];
const ROWS = ['Others come first', 'Somewhere in between', 'I come first'];
/** A tinta do eixo moral. */
const tone = (code) => (code.endsWith('G') ? styles.alignGood : code.endsWith('E') ? styles.alignEvil : styles.alignNeutral);

/** A grade das tendências. */
export default function AlignmentGrid({ current, onSelect, axes = false }) {
  return (
    <div className={styles.box}>
      <div className={styles.alignGrid} role="group" aria-label="Alignment">
        {axes && COLUMNS.map((name) => <span key={name} className={styles.column}>{name}</span>)}
        {ORDER.map((code, i) => (
          <Fragment key={code}>
            {axes && i % 3 === 0 && <span className={styles.row}>{ROWS[i / 3]}</span>}
            <button
              type="button"
              aria-pressed={current === code}
              aria-label={ALIGNMENT_LABEL[code]}
              title={ALIGNMENT_LABEL[code]}
              className={`${styles.alignBtn} ${tone(code)}${current === code ? ` ${styles.alignSel}` : ''}`}
              onClick={() => onSelect(current === code ? '' : code)}
            >
              <span className={styles.code}>{code}</span>
              <span className={styles.words}>{ALIGNMENT_LABEL[code]}</span>
            </button>
          </Fragment>
        ))}
      </div>
    </div>
  );
}

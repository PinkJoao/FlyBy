// =============================================================================
// Held: quanto há deste item e as cargas dele, na janela
// =============================================================================
// O QUE FAZ
//   "You have 3, worth 150 GP", com o contador em Build, e "Charges, 5 of 7" com um cristal por carga em Play. Ficava no rodapé da janela, ao lado dos
//   botões, e era o que os espremia.
//
// FUNÇÕES
//   Held(props): as linhas. Sem `onQty` é só leitura, e um item só, sem valor, não mostra nada.
//
// DECISÕES E ARMADILHAS
//   - O valor com "~" é o derivado da raridade: a fonte não dá o preço.
// -----------------------------------------------------------------------------

import Pips from '../common/Pips';
import Stepper from '../common/Stepper';
import { nameOf } from './inventoryDisplay';
import styles from './Held.module.css';

/** A quantidade, o valor e as cargas. */
export default function Held({ entry, value = null, rough = false, charge = null, onQty, onRemove }) {
  const n = entry.quantity ?? 1;
  const worth = value == null ? null : `${rough ? '~' : ''}${((value * n) / 100).toLocaleString('en-US')} GP`;
  return (
    <>
      {(onQty || n > 1 || worth) && (
        <div className={styles.row} data-held="">
          <span>You have {n}{worth ? `, worth ${worth}` : ''}</span>
          {onQty && <Stepper size="md" value={n} min={1} maxDigits={4} onChange={(v) => onQty(Math.max(1, v))} onMinReached={onRemove} ariaLabel={`Quantity of ${nameOf(entry)}`} />}
        </div>
      )}
      {charge && (
        <div className={`${styles.row} ${styles.wrap}`}>
          <span>Charges, {charge.left} of {charge.max}</span>
          {charge.max <= 12 && <Pips left={charge.left} max={charge.max} shape="gem" />}
        </div>
      )}
    </>
  );
}

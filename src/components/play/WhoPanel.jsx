// =============================================================================
// WhoPanel: a quem se dá alguma coisa
// =============================================================================
// O QUE FAZ
//   A janela de "Who gets it": os aliados da mesa, uma linha de contexto e, para um item de vários, quantos vão. Usada pelo Bardic Inspiration, pela
//   Heroic Inspiration, pela poção e pelo item que passa de uma ficha a outra.
//
// FUNÇÕES
//   WhoPanel({ aim, note, max, confirmLabel }): fecha com { at, n }, ou null.
//
// DECISÕES E ARMADILHAS
//   - Com um só aliado, ele já vem escolhido: um toque a menos.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { useDialogClose } from '../common/dialogContext';
import Button from '../common/Button';
import PanelFoot from '../common/PanelFoot';
import Stepper from '../common/Stepper';
import AimField from './AimField';
import styles from './PlayPanels.module.css';

export default function WhoPanel({ aim, note = null, max = 1, confirmLabel = 'Give' }) {
  const close = useDialogClose();
  const [at, setAt] = useState(aim.targets.length === 1 ? [aim.targets[0].key] : aim.picked);
  const [n, setN] = useState(1);
  const submit = (e) => {
    e.preventDefault();
    if (at.length) close({ at, n });
  };
  return (
    <form className={styles.form} onSubmit={submit}>
      {note && <p className={styles.note}>{note}</p>}
      <AimField aim={aim} value={at} onChange={setAt} />
      {max > 1 && (
        <div className={styles.field}>
          <span className={styles.label}>How many</span>
          <Stepper value={n} min={1} max={max} onChange={setN} ariaLabel="How many" />
        </div>
      )}
      <PanelFoot>
        <Button onClick={() => close(null)}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={!at.length}>{confirmLabel}</Button>
      </PanelFoot>
    </form>
  );
}

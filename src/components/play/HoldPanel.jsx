// =============================================================================
// HoldPanel: a janela do Grapple e do Shove
// =============================================================================
// O QUE FAZ
//   Diz a CD que o alvo precisa vencer, pergunta em quem e, no Shove, se derruba ou empurra.
//
// FUNÇÕES
//   HoldPanel({ hold, dc, aim }): fecha com { at, choice }, ou null.
//
// DECISÕES E ARMADILHAS
//   - Fora de um combate da mesa não há alvos: a janela diz a CD, e o mestre rola.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { useDialogClose } from '../common/dialogContext';
import Button from '../common/Button';
import PanelFoot from '../common/PanelFoot';
import SegmentedControl from '../common/SegmentedControl';
import AimField from './AimField';
import styles from './PlayPanels.module.css';

export default function HoldPanel({ hold, dc, aim }) {
  const close = useDialogClose();
  const [at, setAt] = useState(aim?.picked ?? []);
  const [choice, setChoice] = useState(hold.choices?.[0][0] ?? null);
  const submit = (e) => {
    e.preventDefault();
    close({ at, choice });
  };
  return (
    <form className={styles.form} onSubmit={submit}>
      <p className={styles.note}>The target makes a DC {dc} Strength or Dexterity saving throw, its choice. {hold.note}</p>
      {hold.choices && <SegmentedControl block ariaLabel="What it does" value={choice} onChange={setChoice} options={hold.choices} />}
      {aim && <AimField aim={aim} value={at} onChange={setAt} />}
      <PanelFoot>
        <Button onClick={() => close(null)}>Cancel</Button>
        <Button type="submit" variant="primary">{hold.label}</Button>
      </PanelFoot>
    </form>
  );
}

// =============================================================================
// ReorderBar: a ordem de uma lista do mestre, com setas em cada linha
// =============================================================================
// O QUE FAZ
//   Uma linha com um texto e o botão "Reorder", que põe duas setas em cada linha da lista; "Done" devolve a lista (DDL-0475).
//
// FUNÇÕES
//   ReorderBar({ text, on, onToggle, many }): a linha; com menos de duas coisas, só o texto.
//   MoveArrows({ name, index, total, onMove }): as setas de uma linha; onMove(-1 ou 1).
//
// DECISÕES E ARMADILHAS
//   - Setas, e não arrastar: funcionam igual no dedo, no mouse e no teclado, e não brigam com a rolagem. O foco fica na seta, então
//     levar uma cena ao topo é tocar no mesmo lugar... da linha, que sobe com ela (useListMotion).
// -----------------------------------------------------------------------------

import Button from '../common/Button';
import Icon from '../common/Icon';
import styles from './AdventureTabs.module.css';

export default function ReorderBar({ text, on, onToggle, many }) {
  if (!text && !many) return null;
  return (
    <div className={styles.orderBar}>
      <p className={styles.muted}>{on ? 'Use the arrows to change the order.' : text}</p>
      {many && <Button size="sm" variant={on ? 'primary' : undefined} onClick={onToggle}>{on ? 'Done' : 'Reorder'}</Button>}
    </div>
  );
}

/** As duas setas de uma linha. */
export function MoveArrows({ name, index, total, onMove }) {
  return (
    <>
      <Button icon size="sm" title="Move up" aria-label={`Move ${name} up`} disabled={index === 0} onClick={() => onMove(-1)}>
        <Icon name="chevronUp" />
      </Button>
      <Button icon size="sm" title="Move down" aria-label={`Move ${name} down`} disabled={index === total - 1} onClick={() => onMove(1)}>
        <Icon name="chevron" />
      </Button>
    </>
  );
}

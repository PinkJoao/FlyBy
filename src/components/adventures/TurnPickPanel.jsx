// =============================================================================
// TurnPickPanel: o que um gasto do turno do monstro pode fazer
// =============================================================================
// O QUE FAZ
//   A lista que um botão de turno da ficha do monstro abre (engine/creatureTurn): as ações do bloco, as magias e as ações básicas, em linhas
//   tocáveis. Fecha com a linha, 'mark' ("Mark ... as used") ou null.
//
// FUNÇÕES
//   TurnPickPanel({ rows, slotLabel, used, markable }): o painel. Row({ row, onPick }): uma linha.
//
// DECISÕES E ARMADILHAS
//   - Um gasto já usado só avisa: o mestre decide (DDL-0391).
//   - O desenho das linhas é o do SlotPanel do jogador (o mesmo CSS).
// -----------------------------------------------------------------------------

import { useDialogClose } from '../common/dialogContext';
import Button from '../common/Button';
import styles from '../play/ActionPanel.module.css';

const GROUPS = [
  ['Stat block', (r) => r.kind === 'multi' || r.kind === 'block'],
  ['Spells', (r) => r.kind === 'spell'],
  ['Any creature', (r) => r.kind === 'basic'],
];

/** Uma linha tocável. */
function Row({ row, onPick }) {
  return (
    <li>
      <button type="button" className={styles.pick} onClick={onPick} disabled={row.out}>
        <span className={styles.pickMain}>
          <span className={styles.pickName}>{row.name}</span>
          {row.detail && <span className={styles.pickDetail}>{row.detail}</span>}
        </span>
      </button>
    </li>
  );
}

/**
 * O painel de um gasto do turno de um monstro.
 * @param {{ rows: object[], slotLabel: string, used: boolean, markable?: boolean }} props
 */
export default function TurnPickPanel({ rows, slotLabel, used, markable = true }) {
  const close = useDialogClose();
  const groups = GROUPS.map(([title, of]) => [title, rows.filter(of)]).filter(([, list]) => list.length);
  return (
    <div className={styles.panel}>
      {used && <p className={styles.warn}>Already used this round.</p>}
      {groups.map(([title, list]) => (
        <div key={title} className={styles.group}>
          {groups.length > 1 && <h3 className={styles.heading}>{title}</h3>}
          <ul className={styles.list}>
            {list.map((row) => <Row key={row.key} row={row} onPick={() => close(row)} />)}
          </ul>
        </div>
      ))}
      {markable && !used && <Button variant="link" onClick={() => close('mark')}>{`Mark the ${slotLabel.toLowerCase()} as used`}</Button>}
    </div>
  );
}

// =============================================================================
// ClassTableView: a tabela de progressão da classe (linha atual e completa)
// =============================================================================
// O QUE FAZ
//   Onde um texto de feature cita "the ... Features table", a tabela aparece ao
//   lado. Por padrão só a LINHA do nível atual; um botão expande a tabela inteira,
//   com a linha atual destacada, e a altura desliza entre as duas (AutoHeight).
//   Reusa classTable (engine) e o TableViewer.
//
// FUNÇÕES
//   ClassTableView(props): a tabela.
//
// DECISÕES E ARMADILHAS
//   - A célula passa pelo `InlineEntry`, como o cabeçalho: a tabela de subclasse traz texto com tag
//     ("{@dice D10}" no dado do Psi Warrior e do Soulknife) e saía cru (U1 fora do SRD, DDL-0349).
// -----------------------------------------------------------------------------

import Button from './Button';
import { useState } from 'react';
import { classTable } from '../../engine/classProgression';
import { InlineEntry } from './EntryContent';
import TableViewer from './TableViewer';
import AutoHeight from './AutoHeight';
import styles from './ClassTableView.module.css';

export default function ClassTableView({ classObj, subclass = null, level }) {
  const [full, setFull] = useState(false);
  const table = classTable(classObj, subclass);
  if (!table) return null;

  const renderTable = (rows) => (
    <table className="data-table data-table--center">
      <thead>
        <tr>
          {table.cols.map((c, i) => (
            <th key={i}>
              <InlineEntry text={c} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row[0]} className={row[0] === String(level) ? styles.rowCurrent : undefined}>
            {row.map((v, i) => (
              <td key={i}>
                <InlineEntry text={v} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <AutoHeight>
      <TableViewer
        fullscreenChildren={renderTable(table.rows)}
        footer={
          <Button variant="link" block className={styles.tableToggle} onClick={() => setFull((v) => !v)}>
            {full ? 'Show current level only' : 'Show full table'}
          </Button>
        }
      >
        {renderTable(full ? table.rows : table.rows.slice(level - 1, level))}
      </TableViewer>
    </AutoHeight>
  );
}

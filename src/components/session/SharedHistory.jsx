// =============================================================================
// SharedHistory: o histórico de quem joga e o da mesa, no mesmo lugar
// =============================================================================
// O QUE FAZ
//   Numa sessão, põe por cima do histórico um alternador: o próprio, ou "Table", com as últimas rolagens de todos.
//
// FUNÇÕES
//   SharedHistory({ mine, host, children }): `mine` é o nome do próprio ("You", "Scene"); `host` diz de que lado se lê; `children`, o
//     histórico de sempre.
//   TableFeed({ feed }): as linhas da mesa.
//
// DECISÕES E ARMADILHAS
//   - Fora de uma sessão não muda nada: nem o alternador aparece.
//   - A lista da mesa vive na memória: ela serve ao agora, e o que vale fica no histórico de cada um.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import useSessionStore from '../../store/sessionStore';
import SegmentedControl from '../common/SegmentedControl';
import Tag from '../common/Tag';
import styles from './Session.module.css';

/** As rolagens da mesa. */
function TableFeed({ feed }) {
  if (!feed.length) return <p className={styles.meta}>Nobody rolled yet. What the table rolls shows up here.</p>;
  return (
    <ul className={styles.feed} aria-label="Rolls of the table">
      {feed.map((r) => (
        <li key={r.id}>
          <span className={styles.feedText}><b>{r.who}</b> {r.label}</span>
          {r.mark && <Tag tone={r.mark === 'critical' ? 'success' : 'danger'}>{r.mark === 'critical' ? 'Critical' : 'Natural 1'}</Tag>}
          <span className={styles.feedTotal}>{r.total}{r.what && <small> {r.what}</small>}</span>
        </li>
      ))}
    </ul>
  );
}

export default function SharedHistory({ mine, host = false, children }) {
  const feed = useSessionStore((s) => (host ? s.host : s.guest)?.feed);
  const [table, setTable] = useState(false);
  if (!feed) return children;
  return (
    <div className={styles.shared}>
      <SegmentedControl block size="row" ariaLabel="Whose rolls" value={table ? 'table' : 'mine'} onChange={(v) => setTable(v === 'table')} options={[['mine', mine], ['table', 'Table']]} />
      {table ? <TableFeed feed={feed} /> : children}
    </div>
  );
}

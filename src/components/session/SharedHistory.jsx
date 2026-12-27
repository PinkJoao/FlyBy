// =============================================================================
// SharedHistory: o histórico de quem joga e o da mesa, no mesmo lugar
// =============================================================================
// O QUE FAZ
//   Numa sessão, põe por cima do histórico um alternador: o próprio, ou "Table", com o que todos rolaram e fizeram (FeedList).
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
import FeedList from './FeedList';
import styles from './Session.module.css';

/** O que aconteceu na mesa. */
function TableFeed({ feed }) {
  if (!feed.length) return <p className={styles.meta}>Nothing yet. What the table rolls and does shows up here.</p>;
  return <FeedList feed={feed} label="Rolls of the table" />;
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

// =============================================================================
// TableCard: a mesa no alto da campanha
// =============================================================================
// O QUE FAZ
//   Os rostos do grupo e o que fazer agora: começar a sessão, ou abrir o QR para quem falta (DDL-0474).
//
// FUNÇÕES
//   TableCard({ campaign }): o cartão. start(): abre a sessão e a janela da mesa.
//
// DECISÕES E ARMADILHAS
//   - Uma sessão por aparelho: aberta em outra campanha, esta diz qual e só deixa encerrar.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import useAdventureStore from '../../store/adventureStore';
import useSessionStore from '../../store/sessionStore';
import Button from '../common/Button';
import { askEndSession, beginSession } from './sessionActions';
import { openTable } from './tableDialog';
import TableFaces from './TableFaces';
import styles from './Session.module.css';

export default function TableCard({ campaign }) {
  const host = useSessionStore((s) => s.host);
  const other = useAdventureStore((s) => (host && host.campaignId !== campaign.id ? s.campaigns.find((c) => c.id === host.campaignId) ?? {} : null));
  const [starting, setStarting] = useState(false);
  const start = async () => {
    setStarting(true);
    await beginSession(campaign.id);
    setStarting(false);
  };
  const on = Object.values(host?.seats ?? {}).filter((s) => s.state === 'connected').length;
  const size = Math.max(campaign.party.length, on);
  const line = other ? `A session is on in ${other.name || 'another campaign'}` : host ? `Session on. ${on} of ${size} connected` : null;
  return (
    <section className={styles.session} aria-label="Table">
      <div className={styles.tableText}>
        {line && (
          <span className={styles.status} role="status">
            <span className={`${styles.dot} ${styles.on}`} aria-hidden="true" />
            {line}
          </span>
        )}
        {!other && <TableFaces campaignId={campaign.id} />}
        {!line && !campaign.party.length && <span className={styles.meta}>Players join from their phones, and their hit points and AC show up here and in the initiative.</span>}
      </div>
      <div className={styles.askActions}>
        {!host && <Button variant="primary" busy={starting} busyLabel="Starting" onClick={start}>Start session</Button>}
        {host && !other && <Button variant={on < size || !size ? 'primary' : 'default'} onClick={() => openTable(campaign.id)}>Show the QR code</Button>}
        {host && <Button onClick={askEndSession}>End session</Button>}
      </div>
    </section>
  );
}

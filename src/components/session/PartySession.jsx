// =============================================================================
// PartySession: a sessão conectada no topo da aba Party
// =============================================================================
// O QUE FAZ
//   Antes, o convite para abrir uma sessão; com ela aberta, quantos do grupo estão ligados, o Invite e o End session.
//
// FUNÇÕES
//   PartySession({ campaign }): o card ou a faixa.
//     start(): abre a sessão e a janela do convite. end(): encerra, perguntando antes.
//
// DECISÕES E ARMADILHAS
//   - Uma sessão por aparelho: aberta em outra campanha, esta diz qual e só deixa encerrar.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { mailboxBase } from '../../session/mailbox';
import useAdventureStore from '../../store/adventureStore';
import useSessionStore, { endHost, startHost } from '../../store/sessionStore';
import Button from '../common/Button';
import { confirm } from '../common/dialog';
import { showCampaignCode, showInvite } from './inviteDialog';
import styles from './Session.module.css';

export default function PartySession({ campaign }) {
  const host = useSessionStore((s) => s.host);
  const other = useAdventureStore((s) => (host && host.campaignId !== campaign.id ? s.campaigns.find((c) => c.id === host.campaignId) : null));
  const [starting, setStarting] = useState(false);

  const start = async () => {
    setStarting(true);
    await startHost(campaign.id);
    setStarting(false);
    showInvite();
  };

  const end = async () => {
    if (await confirm({ title: 'End the session?', message: 'Every player is disconnected. The same QR code works next time.', confirmLabel: 'End session' })) endHost();
  };

  if (!host) {
    return (
      <section className={styles.session}>
        <div className={styles.askText}>
          <strong className={styles.askName}>Connected session</strong>
          <span className={styles.meta}>Players join from their phones, and their hit points and AC show up here and in the initiative.</span>
        </div>
        <div className={styles.askActions}>
          {mailboxBase() && <Button onClick={() => showCampaignCode(campaign.id)}>QR code</Button>}
          <Button variant="primary" busy={starting} onClick={start}>Start session</Button>
        </div>
      </section>
    );
  }
  const on = Object.values(host.seats).filter((s) => s.state === 'connected').length;
  return (
    <section className={styles.session} aria-label="Connected session">
      <span className={styles.status} role="status">
        <span className={`${styles.dot} ${styles.on}`} aria-hidden="true" />
        {other ? `A session is on in ${other.name || 'another campaign'}` : `Session on. ${on} of ${Math.max(campaign.party.length, on)} connected`}
      </span>
      <div className={styles.askActions}>
        {!other && <Button size="sm" variant="primary" onClick={showInvite}>Invite</Button>}
        <Button size="sm" onClick={end}>End session</Button>
      </div>
    </section>
  );
}

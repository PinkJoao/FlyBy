// =============================================================================
// GuestStrip: a sessão no topo da ficha do jogador
// =============================================================================
// O QUE FAZ
//   Uma faixa fina com o nome da aventura e o Leave, enquanto este personagem está numa sessão. Quando a ligação cai, diz que
//   dá para seguir jogando.
//
// FUNÇÕES
//   GuestStrip({ characterId }): a faixa; nada se este personagem não está numa sessão.
//
// DECISÕES E ARMADILHAS
//   - Nada trava com a ligação caída: a ficha é do aparelho, e o mestre recebe o estado de agora quando ela volta.
// -----------------------------------------------------------------------------

import { useNavigate } from 'react-router-dom';
import useSessionStore, { leaveSession } from '../../store/sessionStore';
import Button from '../common/Button';
import { confirm } from '../common/dialog';
import styles from './Session.module.css';

export default function GuestStrip({ characterId }) {
  const guest = useSessionStore((s) => s.guest);
  const navigate = useNavigate();
  if (guest?.characterId !== characterId || (!guest.adventure && guest.status !== 'on')) return null;
  const { status, adventure, fresh } = guest;
  const over = status === 'ended' || status === 'refused';

  const leave = async () => {
    if (over || (await confirm({ title: 'Leave the session?', message: 'The DM stops seeing your hit points and AC. To come back, ask to join again.', confirmLabel: 'Leave' }))) leaveSession();
  };

  return (
    <section className={styles.strip} aria-label="Session">
      <span className={styles.stripText} role="status">
        <span className={`${styles.dot} ${status === 'on' ? styles.on : styles.off}`} aria-hidden="true" />
        <span>
          {status === 'on' && `In session: ${adventure}`}
          {status === 'ended' && 'The DM ended the session.'}
          {status === 'refused' && 'The DM did not let this character back in.'}
          {!over && status !== 'on' && (fresh ? 'Connection lost. Ask the DM for a new code.' : 'Reconnecting. Keep playing: nothing is lost.')}
        </span>
      </span>
      {fresh && <Button size="sm" variant="primary" onClick={() => navigate('/join')}>Read a code</Button>}
      <Button size="sm" onClick={leave}>{over ? 'Close' : 'Leave'}</Button>
    </section>
  );
}

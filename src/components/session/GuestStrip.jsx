// =============================================================================
// GuestStrip: a sessão no topo da ficha do jogador
// =============================================================================
// O QUE FAZ
//   Uma faixa fina com o nome da campanha e o Leave, enquanto este personagem está numa sessão. No combate do mestre, a rodada, de
//   quem é a vez, o "End turn" na do jogador e a ordem. Quando a ligação cai, diz que dá para seguir jogando.
//
// FUNÇÕES
//   GuestStrip({ characterId }): a faixa; nada se este personagem não está numa sessão.
//   EARLY: a frase de cada estado de quem ainda está entrando pela ficha (CampaignStrip).
//   turnText(table): "Round 2. Your turn", ou de quem é, com o aviso de que o jogador é o próximo.
//
// DECISÕES E ARMADILHAS
//   - Nada trava com a ligação caída: a ficha é do aparelho, e o mestre recebe o estado de agora quando ela volta.
//   - Com a ligação caída a ordem fica à vista, apagada: ainda é a última que se sabe.
// -----------------------------------------------------------------------------

import { useNavigate } from 'react-router-dom';
import { actingRow, nextRow, yourTurn } from '../../engine/sessionTable';
import { showImageViewer } from '../../store/imageViewerStore';
import useSessionStore, { askAgain, endTurn, leaveSession } from '../../store/sessionStore';
import Button from '../common/Button';
import { confirm } from '../common/dialog';
import OrderStrip from './OrderStrip';
import styles from './Session.module.css';

/** O que se diz antes de entrar, por estado. */
const EARLY = {
  starting: (name) => `Joining ${name}`,
  linking: (name) => `Joining ${name}`,
  waiting: (name) => `Waiting for the DM of ${name}`,
  closed: (name) => `The DM has not started yet. You join ${name} as soon as they do.`,
  failed: () => 'The devices did not find each other. Check that both are on the same Wi-Fi.',
  offline: () => 'The request did not go out. Check your internet connection.',
};

/** A rodada e de quem é a vez. */
function turnText(table) {
  const acting = actingRow(table);
  const now = yourTurn(table) ? 'Your turn' : acting ? `${acting.name}'s turn` : '';
  const soon = !yourTurn(table) && table.you && nextRow(table)?.key === table.you ? ', you are next' : '';
  return `Round ${table.round}. ${now}${soon}`;
}

export default function GuestStrip({ characterId }) {
  const guest = useSessionStore((s) => s.guest);
  const navigate = useNavigate();
  if (guest?.characterId !== characterId || (!guest.adventure && guest.status !== 'on')) return null;
  const { status, adventure, fresh, table, ending } = guest;
  const fight = table?.fight ? table : null;
  const over = ['ended', 'refused', 'expired', 'removed'].includes(status);
  const early = EARLY[status]?.(adventure);

  const leave = async () => {
    if (over || early || (await confirm({ title: 'Leave the session?', message: 'The DM stops seeing your hit points and AC. While the session is on, this sheet has a Join button.', confirmLabel: 'Leave' }))) leaveSession();
  };

  const items = (fight?.rows ?? []).map((x) => ({
    key: x.key,
    name: x.key === fight.you ? 'You' : x.name,
    you: x.key === fight.you,
    v: x.hp,
    word: x.word,
    dot: x.conditions.join(', ') || null,
    now: x.key === fight.turn,
    down: x.word === 'Down',
    art: guest.faces?.[x.face] ? { src: guest.faces[x.face] } : null,
    side: x.side === 'other' ? null : x.side,
  }));

  return (
    <section className={styles.strip} aria-label="Session">
      <div className={styles.stripRow}>
      <span className={styles.stripText} role="status">
        <span className={`${styles.dot} ${status === 'on' ? styles.on : styles.off}`} aria-hidden="true" />
        <span>
          {status === 'on' && (fight ? turnText(fight) : `In session: ${adventure}`)}
          {status === 'ended' && 'The DM ended the session.'}
          {status === 'refused' && 'The DM did not let this character back in.'}
          {status === 'expired' && 'The DM changed the QR code. Ask for the new one.'}
          {status === 'removed' && 'The DM removed this character from the campaign.'}
          {early}
          {!over && !early && status !== 'on' && (fresh ? 'Connection lost. Ask the DM for a new code.' : 'Reconnecting. Keep playing: nothing is lost.')}
        </span>
      </span>
      {(status === 'failed' || status === 'offline') && <Button size="sm" variant="primary" onClick={askAgain}>Try again</Button>}
      {fresh && <Button size="sm" variant="primary" onClick={() => navigate('/join')}>Read a code</Button>}
      {guest.picture?.seen && <Button size="sm" onClick={() => showImageViewer([{ src: guest.picture.src, alt: 'From the DM' }])}>Picture</Button>}
      {fight && yourTurn(fight) && <Button size="sm" variant="primary" busy={ending} busyLabel="Ending" onClick={endTurn}>End turn</Button>}
      <Button size="sm" onClick={leave}>{over ? 'Close' : early ? 'Cancel' : 'Leave'}</Button>
      </div>
      <OrderStrip items={items} label="Initiative order" bars className={status === 'on' ? '' : styles.stale} />
    </section>
  );
}

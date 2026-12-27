// =============================================================================
// GuestStrip: a sessão no topo da ficha do jogador
// =============================================================================
// O QUE FAZ
//   Uma faixa fina com o nome da campanha e o Leave, enquanto este personagem está numa sessão. No combate do mestre, a rodada, de
//   quem é a vez, o "End turn" na do jogador e a ordem. Quando a ligação cai, diz que dá para seguir jogando.
//
// FUNÇÕES
//   GuestStrip({ characterId }): a faixa; nada se este personagem não está numa sessão.
//   turnText(table): "Round 2. Your turn", ou de quem é, com o aviso de que o jogador é o próximo.
//
// DECISÕES E ARMADILHAS
//   - As frases de cada estado moram em guestStatus, com a janela Session do menu.
//   - Nada trava com a ligação caída: a ficha é do aparelho, e o mestre recebe o estado de agora quando ela volta.
//   - Com a ligação caída a ordem fica à vista, apagada: ainda é a última que se sabe.
// -----------------------------------------------------------------------------

import { useNavigate } from 'react-router-dom';
import { actingRow, nextRow, yourTurn } from '../../engine/sessionTable';
import useTour from '../../hooks/useTour';
import { TUT } from '../../tutorial/anchors';
import { showImageViewer } from '../../store/imageViewerStore';
import useSessionStore, { askAgain, endTurn, isOver } from '../../store/sessionStore';
import Button from '../common/Button';
import OrderStrip from './OrderStrip';
import { earlyLine, statusLine } from './guestStatus';
import { askLeave } from './sessionActions';
import styles from './Session.module.css';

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
  const here = guest?.characterId === characterId && guest.status === 'on';
  useTour('session-player', here && !guest.table?.fight);
  useTour('session-order', here && !!guest.table?.fight);
  if (guest?.characterId !== characterId || (!guest.adventure && guest.status !== 'on')) return null;
  const { status, fresh, table, ending } = guest;
  const fight = table?.fight ? table : null;
  const over = isOver(status);
  const early = earlyLine(guest);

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
    <section className={styles.strip} aria-label="Session" data-tour={TUT.SESSION_STRIP}>
      <div className={styles.stripRow}>
      <span className={styles.stripText} role="status">
        <span className={`${styles.dot} ${status === 'on' ? styles.on : styles.off}`} aria-hidden="true" />
        <span>{status === 'on' && fight ? turnText(fight) : statusLine(guest)}</span>
      </span>
      {(status === 'failed' || status === 'offline') && <Button size="sm" variant="primary" onClick={askAgain}>Try again</Button>}
      {fresh && <Button size="sm" variant="primary" onClick={() => navigate('/join')}>Read a code</Button>}
      {guest.picture?.seen && <Button size="sm" onClick={() => showImageViewer([{ src: guest.picture.src, alt: 'From the DM' }])}>Picture</Button>}
      {fight && yourTurn(fight) && <Button size="sm" variant="primary" busy={ending} busyLabel="Ending" onClick={endTurn}>End turn</Button>}
      <Button size="sm" onClick={() => askLeave(guest)}>{over ? 'Close' : early ? 'Cancel' : 'Leave'}</Button>
      </div>
      <OrderStrip items={items} label="Initiative order" tour={TUT.SESSION_ORDER} bars className={status === 'on' ? '' : styles.stale} />
    </section>
  );
}

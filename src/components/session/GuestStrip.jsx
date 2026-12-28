// =============================================================================
// GuestStrip: a sessão no topo da ficha do jogador
// =============================================================================
// O QUE FAZ
//   Uma faixa fina com o nome da campanha e o Leave, enquanto este personagem está numa sessão. No combate do mestre ela vira o HUD do topo
//   (TurnHud). Quando a ligação cai, diz que dá para seguir jogando.
//
// FUNÇÕES
//   GuestStrip({ characterId }): a faixa; nada se este personagem não está numa sessão.
//   turnText(table): "Your turn", ou de quem é, com o aviso de que o jogador é o próximo.
//
// DECISÕES E ARMADILHAS
//   - As frases de cada estado moram em guestStatus, com a janela Session do menu.
//   - Nada trava com a ligação caída: a ficha é do aparelho, e o mestre recebe o estado de agora quando ela volta.
//   - Os botões descem de linha antes de espremer o texto: com a imagem do mestre, a rodada virava uma coluna de letras.
// -----------------------------------------------------------------------------

import { useNavigate } from 'react-router-dom';
import { actingRow, nextRow, yourMove, yourTurn } from '../../engine/sessionTable';
import useTour from '../../hooks/useTour';
import { TUT } from '../../tutorial/anchors';
import { showImageViewer } from '../../store/imageViewerStore';
import useSessionStore, { askAgain, endTurn, isOver } from '../../store/sessionStore';
import Button from '../common/Button';
import TurnHud from './TurnHud';
import { earlyLine, statusLine } from './guestStatus';
import { askLeave } from './sessionActions';
import styles from './Session.module.css';

/** De quem é a vez. */
function turnText(table) {
  const acting = actingRow(table);
  if (yourTurn(table)) return 'Your turn';
  const soon = !yourMove(table) && table.you && nextRow(table)?.key === table.you ? ', you are next' : '';
  return acting ? `${acting.name}'s turn${soon}` : `Round ${table.round}`;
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
  const mine = !!fight && yourMove(fight);
  const picture = guest.picture?.seen && <Button size="sm" onClick={() => showImageViewer([{ src: guest.picture.src, alt: 'From the DM' }])}>Picture</Button>;
  const leave = <Button size="sm" onClick={() => askLeave(guest)}>{over ? 'Close' : early ? 'Cancel' : 'Leave'}</Button>;
  const fix = (
    <>
      {(status === 'failed' || status === 'offline') && <Button size="sm" variant="primary" onClick={askAgain}>Try again</Button>}
      {fresh && <Button size="sm" variant="primary" onClick={() => navigate('/join')}>Read a code</Button>}
    </>
  );
  const dot = <span className={`${styles.dot} ${status === 'on' ? styles.on : styles.off}`} aria-hidden="true" />;

  if (fight) {
    return (
      <TurnHud guest={guest} dot={dot} line={status === 'on' ? turnText(fight) : statusLine(guest)} fix={fix}>
        {mine && <Button size="sm" variant="primary" busy={ending} busyLabel="Ending" onClick={endTurn}>End turn</Button>}
        {picture}
        {leave}
      </TurnHud>
    );
  }
  return (
    <section className={styles.strip} aria-label="Session" data-tour={TUT.SESSION_STRIP}>
      <span className={styles.stripText} role="status">
        {dot}
        <span>{status === 'on' && table?.ready != null ? `Initiative ${table.ready}. Waiting for the DM to start the combat.` : statusLine(guest)}</span>
      </span>
      <span className={styles.stripActions}>
        {fix}
        {picture}
        {leave}
      </span>
    </section>
  );
}

// =============================================================================
// GuestStrip: a sessão no topo da ficha do jogador
// =============================================================================
// O QUE FAZ
//   Uma faixa fina com o nome da campanha, enquanto este personagem está numa sessão. No combate do mestre, com a ficha em
//   Build, ela vira a ordem do alto (TableOrder); em Play quem desenha a ordem é a ficha (Play.jsx). Quando a ligação cai, diz que dá para seguir jogando.
//
// FUNÇÕES
//   GuestStrip({ characterId, play }): a faixa; nada se este personagem não está numa sessão, nem em Play com o combate em curso.
//
// DECISÕES E ARMADILHAS
//   - As frases de cada estado moram em guestStatus, com a janela Session do menu.
//   - Sair da mesa mora no menu, em Session ("Leave the table"): perto da vez, parecia sair do combate.
//   - Nada trava com a ligação caída: a ficha é do aparelho, e o mestre recebe o estado de agora quando ela volta.
//   - Os botões descem de linha antes de espremer o texto: com a imagem do mestre, a rodada virava uma coluna de letras.
// -----------------------------------------------------------------------------

import { yourMove } from '../../engine/sessionTable';
import useTour from '../../hooks/useTour';
import { TUT } from '../../tutorial/anchors';
import useSessionStore, { endTurn, isOver } from '../../store/sessionStore';
import Button from '../common/Button';
import { PlayerScenery } from '../chat/Scenery';
import OrderHud from '../combat/OrderHud';
import TableOrder, { FixButtons } from './TableOrder';
import { earlyLine, statusLine } from './guestStatus';
import { askLeave } from './sessionActions';
import styles from './Session.module.css';

export default function GuestStrip({ characterId, play = false }) {
  const guest = useSessionStore((s) => s.guest);
  const here = guest?.characterId === characterId && guest.status === 'on';
  useTour('session-player', here && !guest.table?.fight);
  useTour('session-order', here && !!guest.table?.fight);
  if (guest?.characterId !== characterId || (!guest.adventure && guest.status !== 'on')) return null;
  const { status, table, ending } = guest;
  const fight = table?.fight ? table : null;
  const over = isOver(status);
  const early = earlyLine(guest);
  const mine = !!fight && yourMove(fight);
  const picture = !play && <PlayerScenery characterId={characterId} />;
  const leave = (over || early) && <Button size="sm" onClick={() => askLeave(guest)}>{over ? 'Close' : 'Cancel'}</Button>;
  const dot = <span className={`${styles.dot} ${status === 'on' ? styles.on : styles.off}`} aria-hidden="true" />;

  if (fight) {
    if (play) return null;
    return (
      <TableOrder guest={guest} as={OrderHud}>
        {mine && <Button size="sm" variant="primary" busy={ending} busyLabel="Ending" onClick={endTurn}>End turn</Button>}
        {picture}
        {leave}
      </TableOrder>
    );
  }
  return (
    <section className={styles.strip} aria-label="Session" data-tour={TUT.SESSION_STRIP}>
      <span className={styles.stripText} role="status">
        {dot}
        <span>{status === 'on' && table?.ready != null ? `Initiative ${table.ready}. Waiting for the DM to start the combat.` : statusLine(guest)}</span>
      </span>
      <span className={styles.stripActions}>
        <FixButtons guest={guest} />
        {picture}
        {leave}
      </span>
    </section>
  );
}

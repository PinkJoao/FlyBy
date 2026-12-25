// =============================================================================
// SeatLine: um jogador ligado, visto pelo mestre
// =============================================================================
// O QUE FAZ
//   A linha com o ponto da ligação, a barra de PV, os PV e a CA que o celular do jogador mandou; sem ligação, desde quando.
//
// FUNÇÕES
//   SeatLine({ seat }): a linha; `seat` undefined é um jogador sem ligação nesta sessão.
//   sinceText(seen, now): "just now", "1 min ago".
//
// DECISÕES E ARMADILHAS
//   - Sem resposta, os últimos PV continuam à vista, apagados: ainda são o melhor que o mestre tem.
//   - "Not answering", nunca "asleep": deste lado não dá para saber se o celular dorme ou saiu da rede.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { vitalsView } from '../../engine/session';
import AnimatedNumber from '../common/AnimatedNumber';
import HpBar from '../common/HpBar';
import styles from './Session.module.css';

const TICK_MS = 20000;

/** Há quanto tempo. */
function sinceText(seen, now) {
  const min = Math.floor((now - seen) / 60000);
  return min < 1 ? 'just now' : `${min} min ago`;
}

export default function SeatLine({ seat }) {
  const lost = seat?.state === 'lost';
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!lost) return undefined;
    const t = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(t);
  }, [lost]);

  if (!seat) return <span className={styles.meta}>Not connected. Works as before.</span>;
  const v = seat.vitals ? vitalsView(seat.vitals) : null;
  return (
    <span className={lost ? `${styles.seat} ${styles.away}` : styles.seat}>
      <span className={`${styles.dot} ${seat.state === 'connected' ? styles.on : styles.off}`} aria-hidden="true" />
      {v && <HpBar v={v} className={styles.seatBar} />}
      {v && (
        <span className={styles.seatText}>
          {v.down ? 'down' : <><AnimatedNumber value={v.current} />/{v.max} HP</>}{v.temp ? ` +${v.temp}` : ''}
          {seat.vitals.ac != null ? ` · AC ${seat.vitals.ac}` : ''}
        </span>
      )}
      {!v && seat.state === 'connected' && <span className={styles.seatText}>Connected</span>}
      {seat.state === 'linking' && <span className={styles.seatText}>Connecting</span>}
      {lost && <span className={styles.seatText}>Not answering. Last seen {sinceText(seat.seen, Math.max(now, seat.seen))}.</span>}
    </span>
  );
}

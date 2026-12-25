// =============================================================================
// TurnSweep: "Your turn" atravessa a tela quando a vez chega
// =============================================================================
// O QUE FAZ
//   Mostra "Your turn" e a rodada numa faixa que passa em 1,5 s e some, sem segurar nenhum toque (DDL-0462). Numa sessão, quando o mestre chega na
//   vez do personagem; sem sessão, a cada rodada nova.
//
// FUNÇÕES
//   TurnSweep({ round, session }): a faixa; `round` é a rodada do combate (null sem ele) e `session`, o que o useTableSync devolve.
//
// DECISÕES E ARMADILHAS
//   - Não aparece ao abrir a página no meio de um combate, nem ao rolar a iniciativa (o cartão do resultado está na tela), nem ao desfazer uma rodada.
//   - É um enfeite (`aria-hidden`): a faixa da sessão e a rodada da barra já dizem o mesmo para o leitor de tela.
//   - Com "reduzir movimento", o texto só aparece e some, parado.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { DUR } from '../../motion';
import styles from './TurnSweep.module.css';

export default function TurnSweep({ round, session }) {
  const now = { round, table: !!session, mine: !!session?.mine };
  const [last, setLast] = useState(now);
  const [shown, setShown] = useState(null);
  if (now.round !== last.round || now.table !== last.table || now.mine !== last.mine) {
    setLast(now);
    const came = now.table ? last.table && now.mine && !last.mine : !last.table && last.round != null && now.round > last.round;
    if (came) setShown((n) => ({ key: (n?.key ?? 0) + 1, round: now.round }));
  }
  const key = shown?.key ?? null;
  useEffect(() => {
    if (!key) return undefined;
    const t = setTimeout(() => setShown((s) => (s?.key === key ? { ...s, done: true } : s)), DUR.sweep);
    return () => clearTimeout(t);
  }, [key]);
  if (!shown || shown.done) return null;
  return createPortal(
    <div key={shown.key} className={styles.sweep} aria-hidden="true" data-turn-sweep="">
      <span className={styles.text}>Your turn</span>
      {shown.round != null && <span className={styles.round}>Round {shown.round}</span>}
    </div>,
    document.body,
  );
}

// =============================================================================
// TableOrder: a ordem do combate do mestre na ficha do jogador
// =============================================================================
// O QUE FAZ
//   Lê a mesa que o mestre manda e a entrega à peça da ordem que serve às duas telas: de quem é a vez, a última notícia, as linhas e, com a ligação caída, os
//   botões que a refazem.
//
// FUNÇÕES
//   TableOrder({ guest, as, used, onAttack, onCondition, ...rest }): `as` é o OrderHud (celular, e a ficha em Build) ou o OrderPanel (a coluna do computador); `used` são os
//     gastos do jogador, da ficha dele. `onAttack(row, now)` e `onCondition(id)`, da ficha em Play, deixam tocar numa linha: abre o cartão dela (WhoCard),
//     `now` diz se é a vez dele. O resto vai para a peça.
//   turnText(table): "Your turn", ou de quem é. isNext(table): se o jogador é o próximo.
//   FixButtons({ guest }): tentar de novo, ou ler um código.
//
// DECISÕES E ARMADILHAS
//   - A região se chama "Session": é a mesma faixa que existe fora do combate (GuestStrip).
//   - Os botões que refazem a ligação ficam à vista sem abrir nada.
// -----------------------------------------------------------------------------

import { useNavigate } from 'react-router-dom';
import { headline, newsFor } from '../../engine/sessionFeed';
import { actingRow, nextRow, yourMove, yourTurn } from '../../engine/sessionTable';
import { askAgain } from '../../store/sessionStore';
import { TUT } from '../../tutorial/anchors';
import { tableRows } from '../combat/orderRows';
import Button from '../common/Button';
import { statusLine } from './guestStatus';
import { newsText } from './newsText';
import { showWho } from './showWho';
import styles from './Session.module.css';

/** De quem é a vez. */
function turnText(table) {
  const acting = actingRow(table);
  if (yourTurn(table)) return 'Your turn';
  return acting ? `${acting.name}'s turn` : `Round ${table.round}`;
}

/** O jogador é o próximo a agir? */
const isNext = (table) => !!actingRow(table) && !yourTurn(table) && !yourMove(table) && !!table.you && nextRow(table)?.key === table.you;

/** Os botões que refazem a ligação. */
export function FixButtons({ guest }) {
  const navigate = useNavigate();
  return (
    <>
      {(guest.status === 'failed' || guest.status === 'offline') && <Button size="sm" variant="primary" onClick={askAgain}>Try again</Button>}
      {guest.fresh && <Button size="sm" variant="primary" onClick={() => navigate('/join')}>Read a code</Button>}
    </>
  );
}

/**
 * A ordem da mesa.
 * @param {{ guest: object, as: Function, used?: object|null, onAttack?: Function|null, onCondition?: Function|null }} props
 */
export default function TableOrder({ guest, as: Order, used = null, onAttack = null, onCondition = null, ...rest }) {
  const { table, faces, status } = guest;
  const news = newsFor(guest.feed ?? [], table, guest.since);
  const last = headline(news);
  const pick = (row) => showWho({ row, last: news.find((x) => !x.turn && x.who === row.name) ?? null, attack: onAttack && row.side !== 'ally' && row.word !== 'Down' ? { label: yourMove(table) ? 'Attack' : 'Attack with your Reaction', onClick: () => onAttack(row, yourMove(table)) } : null, onCondition });
  return (
    <Order
      label="Session"
      rows={tableRows({ table, faces, used })}
      title={status === 'on' ? turnText(table) : statusLine(guest)}
      soon={status === 'on' && isNext(table) ? 'You are next' : null}
      news={last ? { id: last.id, text: newsText(last) } : null}
      dot={<span className={`${styles.dot} ${status === 'on' ? styles.on : styles.off}`} aria-hidden="true" />}
      onPick={onCondition && pick}
      stale={status !== 'on'}
      fix={<FixButtons guest={guest} />}
      tour={TUT.SESSION_ORDER}
      {...rest}
    />
  );
}

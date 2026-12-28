// =============================================================================
// TurnHud: a luta num HUD flutuante, no topo da ficha do jogador
// =============================================================================
// O QUE FAZ
//   No combate de uma sessão, uma barra que acompanha a rolagem: o rosto de quem age e de quem é a vez, a última notícia da luta (ou a rodada) e
//   os rostos de quem vem depois. Um toque abre, por cima da ficha, a ordem inteira, o que cada um fez e os botões da sessão.
//
// FUNÇÕES
//   TurnHud({ guest, dot, line, fix, children }): `dot` é o ponto da ligação, `line` a frase da vez (ou da ligação caída), `fix` os botões que
//     refazem a ligação, e `children` os da sessão (End turn, Picture, Leave).
//   comingRows(table): quem vem depois de quem age, na ordem, sem quem caiu.
//
// DECISÕES E ARMADILHAS
//   - Fica abaixo do topo da página e, com as abas presas no alto, abaixo delas: a posição vem do CSS (TurnHud.module.css).
//   - O painel aberto entra na pilha do voltar marcado (`card`): os cartões da mesa continuam aparecendo por cima dele, e o golpe não perde
//     o prazo da reação.
//   - Com a ligação caída a ordem fica à vista, apagada: ainda é a última que se sabe.
// -----------------------------------------------------------------------------

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { headline, newsFor } from '../../engine/sessionFeed';
import { actingRow, yourMove } from '../../engine/sessionTable';
import { useBackLayer } from '../../hooks/useBack';
import { TUT } from '../../tutorial/anchors';
import Icon from '../common/Icon';
import Token from '../common/Token';
import FeedList from './FeedList';
import OrderStrip from './OrderStrip';
import styles from './TurnHud.module.css';

const COMING = 3;
const LONG = 30;
const GAP = 8;

function comingRows(table) {
  const at = table.rows.findIndex((r) => r.key === table.turn);
  if (at === -1) return [];
  return [...table.rows.slice(at + 1), ...table.rows.slice(0, at)].filter((r) => r.hp || r.word !== 'Down').slice(0, COMING);
}

export default function TurnHud({ guest, dot, line, fix, children }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useBackLayer(open, () => setOpen(false), { card: true });
  useEffect(() => {
    if (!open) return undefined;
    const key = (e) => e.key === 'Escape' && setOpen(false);
    const tap = (e) => box.current?.contains(e.target) || e.target.closest?.('[role="alertdialog"]') || setOpen(false);
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', tap);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', tap);
    };
  }, [open]);
  useLayoutEffect(() => {
    const host = box.current.parentElement;
    const ro = new ResizeObserver(() => host.style.setProperty('--hud-room', `${box.current.offsetHeight + GAP}px`));
    ro.observe(box.current);
    return () => {
      ro.disconnect();
      host.style.removeProperty('--hud-room');
    };
  }, []);
  const { table, status, faces } = guest;
  const news = newsFor(guest.feed ?? [], table);
  const last = headline(news);
  const acting = actingRow(table);
  const nameOf = (r) => (r.key === table.you ? 'You' : r.name);
  const lookAt = (r) => ({ art: { src: faces?.[r.face] ?? null, icon: r.side === 'foe' ? 'creatureMonstrosity' : 'portrait' }, side: r.side === 'other' ? null : r.side });
  const look = (name) => {
    const row = table.rows.find((r) => nameOf(r) === name);
    return row && lookAt(row);
  };
  const items = table.rows.map((r) => ({
    key: r.key,
    name: nameOf(r),
    you: r.key === table.you,
    v: r.hp,
    word: r.word,
    dot: r.conditions.join(', ') || null,
    now: r.key === table.turn,
    down: r.word === 'Down',
    art: faces?.[r.face] ? { src: faces[r.face] } : null,
    side: r.side === 'other' ? null : r.side,
  }));

  return (
    <section ref={box} className={`${styles.hud} ${yourMove(table) ? styles.mine : ''} ${status === 'on' ? '' : styles.stale}`} aria-label="Session" data-tour={TUT.SESSION_STRIP}>
      <button type="button" className={styles.bar} onClick={() => setOpen(!open)} aria-expanded={open} data-tour={TUT.SESSION_ORDER}>
        {acting && <Token {...lookAt(acting)} size={36} />}
        <span className={styles.text}>
          <span className={styles.now} role="status">{dot}<span>{line}</span></span>
          <span key={last?.id ?? table.round} className={`${styles.last} motion-page`}>{!last ? `Round ${table.round}` : `${last.who} ${last.text ?? last.label}${last.total != null ? ` ${last.total}` : ''}${last.what ? ` ${last.what}` : ''}`}</span>
        </span>
        <span className={styles.coming} aria-hidden="true">
          {comingRows(table).map((r) => <Token key={r.key} {...lookAt(r)} size={24} />)}
        </span>
        <Icon name="chevron" className={styles.chevron} />
      </button>
      {status !== 'on' && <div className={styles.fix}>{fix}</div>}
      {open && (
        <div className={`${styles.panel} motion-pop`}>
          <OrderStrip items={items} label="Initiative order" bars />
          {news.length > 0 && <FeedList feed={news.slice(0, LONG)} look={look} label="What happened" live />}
          <div className={styles.actions}>{children}</div>
        </div>
      )}
    </section>
  );
}

// =============================================================================
// ReorderList: uma lista de prioridade que se arruma arrastando
// =============================================================================
// O QUE FAZ
//   Os LUGARES ficam parados à esquerda (o valor de cada um) e as linhas andam: arrastar uma linha a põe em outro lugar, e as do
//   caminho abrem espaço. Sem arrastar, um toque na linha mostra as setas de subir e descer; no teclado, as setas na alça.
//
// FUNÇÕES
//   rowsOf(list): as linhas na tela.
//   ReorderList({ ids, label, nameOf, rail, children, say, onMove }): `ids` na ordem de agora; `rail(i)` desenha o lugar i;
//     `children(id)`, a linha; `say(id, i)`, o que o leitor de tela ouve; `onMove(id, to)` grava a ordem nova.
//
// DECISÕES E ARMADILHAS
//   - A ordem só é gravada ao soltar. Durante o gesto, cada linha anda por `transform`; ao soltar, a nova ordem entra no mesmo
//     render em que o gesto acaba, e o que faltava andar termina numa animação (`starts`), senão a linha pulava.
//   - A linha inteira arrasta, também no toque (`touch-action: none`): quem começa não procura a alça. A página rola pelos lugares da
//     esquerda e por fora da lista, e sozinha quando a linha chega perto do pé ou do alto.
//   - `data-own-swipe`: arrastar aqui não troca de parada (useSwipeNav).
//   - Todas as linhas têm a mesma altura (CSS): é dela que sai o lugar em que a linha foi solta.
// -----------------------------------------------------------------------------

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DUR, play } from '../../motion';
import Button from './Button';
import Icon from './Icon';
import styles from './ReorderList.module.css';

const SLACK = 6;
const EDGE = 56;
const STEP = 7;

const rowsOf = (list) => [...(list?.children ?? [])];

export default function ReorderList({ ids, label, nameOf, rail, children, say, onMove }) {
  const list = useRef(null);
  const press = useRef(null);
  const starts = useRef(null);
  const [drag, setDrag] = useState(null);
  const [open, setOpen] = useState(null);
  const [said, setSaid] = useState('');

  useLayoutEffect(() => {
    const from = starts.current;
    if (!from) return;
    starts.current = null;
    for (const row of rowsOf(list.current)) {
      const y = from[row.dataset.item];
      if (y) play(row, [{ transform: `translateY(${y}px)` }, { transform: 'none' }], { duration: DUR.slide });
    }
  });
  useEffect(() => () => cancelAnimationFrame(press.current?.frame), []);

  const pitch = () => {
    const [a, b] = rowsOf(list.current);
    return b.offsetTop - a.offsetTop;
  };
  const commit = (id, to, lead) => {
    starts.current = lead;
    setSaid(say?.(id, to) ?? '');
    onMove(id, to);
  };
  const nudge = (id, by) => {
    const from = ids.indexOf(id);
    const to = from + by;
    if (to < 0 || to >= ids.length) return;
    commit(id, to, { [id]: -by * pitch(), [ids[to]]: by * pitch() });
  };

  const follow = () => {
    const p = press.current;
    if (!p?.moving) return;
    const box = p.scroller?.getBoundingClientRect();
    const by = !box ? 0 : p.y > box.bottom - EDGE ? STEP : p.y < box.top + EDGE ? -STEP : 0;
    if (by) p.scroller.scrollTop += by;
    const dy = p.y - p.startY + (p.scroller ? p.scroller.scrollTop - p.startScroll : 0);
    const to = Math.max(0, Math.min(ids.length - 1, p.from + Math.round(dy / p.pitch)));
    p.dy = dy;
    p.to = to;
    setDrag({ id: p.id, from: p.from, to, dy, pitch: p.pitch });
    p.frame = by ? requestAnimationFrame(follow) : 0;
  };
  const down = (e, id) => {
    if (e.button || e.target.closest('[data-nudge]')) return;
    const scroller = list.current.closest('main');
    press.current = { id, from: ids.indexOf(id), startY: e.clientY, y: e.clientY, pitch: pitch(), scroller, startScroll: scroller?.scrollTop ?? 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    const p = press.current;
    if (!p) return;
    p.y = e.clientY;
    if (!p.moving && Math.abs(p.y - p.startY) < SLACK) return;
    if (!p.moving) setOpen(null);
    p.moving = true;
    cancelAnimationFrame(p.frame);
    follow();
  };
  const up = (e) => {
    const p = press.current;
    if (!p) return;
    press.current = null;
    cancelAnimationFrame(p.frame);
    if (!p.moving) {
      if (e.type === 'pointerup') setOpen(open === p.id ? null : p.id);
      return;
    }
    setDrag(null);
    const to = e.type === 'pointerup' ? p.to : p.from;
    const lead = { [p.id]: p.dy - (to - p.from) * p.pitch };
    if (to === p.from) starts.current = lead;
    else commit(p.id, to, lead);
  };
  const keys = (e, id) => {
    const by = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    nudge(id, by);
  };
  const shift = (i) => {
    if (!drag) return 0;
    if (i === drag.from) return drag.dy;
    if (i > drag.from && i <= drag.to) return -drag.pitch;
    return i < drag.from && i >= drag.to ? drag.pitch : 0;
  };

  return (
    <div className={drag ? `${styles.box} ${styles.sorting}` : styles.box} data-own-swipe="">
      <div className={styles.rail} aria-hidden="true">
        {ids.map((id, i) => <span key={i} className={drag?.to === i ? `${styles.place} ${styles.aim}` : styles.place}>{rail(i)}</span>)}
      </div>
      <ul ref={list} className={styles.rows} aria-label={label}>
        {ids.map((id, i) => {
          const y = shift(i);
          return (
            <li
              key={id}
              data-item={id}
              className={drag?.id === id ? `${styles.row} ${styles.held}` : styles.row}
              style={y ? { transform: `translateY(${y}px)` } : undefined}
              onPointerDown={(e) => down(e, id)}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
            >
              {children(id, open === id)}
              {open === id && (
                <>
                  <Button icon data-nudge="" disabled={i === 0} onClick={() => nudge(id, -1)} aria-label={`Move ${nameOf(id)} up`}><Icon name="up" /></Button>
                  <Button icon data-nudge="" disabled={i === ids.length - 1} onClick={() => nudge(id, 1)} aria-label={`Move ${nameOf(id)} down`}><Icon name="down" /></Button>
                </>
              )}
              <button
                type="button"
                className={open === id ? `${styles.grip} ${styles.away}` : styles.grip}
                aria-label={`Move ${nameOf(id)}, place ${i + 1} of ${ids.length}`}
                aria-expanded={open === id}
                onKeyDown={(e) => keys(e, id)}
                onClick={(e) => e.detail === 0 && setOpen(open === id ? null : id)}
              >
                <Icon name="sort" />
              </button>
            </li>
          );
        })}
      </ul>
      <p className={styles.said} role="status">{said}</p>
    </div>
  );
}

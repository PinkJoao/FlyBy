// =============================================================================
// OrderList: a ordem do combate em linhas, a mesma do jogador e do mestre
// =============================================================================
// O QUE FAZ
//   Uma linha por lugar da ordem: a iniciativa, o rosto, o nome com os gastos da rodada, a barra de PV e como ele está. Serve à coluna da
//   esquerda no computador (OrderPanel) e ao HUD aberto no celular (OrderHud).
//
// FUNÇÕES
//   OrderList({ rows, label, tour, onPick, onHp, waiting, onJoin }): `rows` vêm de orderRows. Com `onPick` a linha é um botão; com `onHp` os PV são outro, que
//     abre a janela deles. `waiting` são os grupos do mestre que ainda não entraram, com o "Join combat".
//   Hp({ row, onHp }): os PV de uma linha, um botão quando dá para mudá-los.
//   scrollToRow(row): rola só a caixa que rola até a linha, sem mexer na página.
//
// DECISÕES E ARMADILHAS
//   - A vez é o fundo da linha e o foco é a borda da esquerda, nas duas telas.
//   - O botão da linha é uma camada por cima dela: os PV são outro botão, e um botão não cabe dentro de outro.
//   - Quem caiu fica riscado e apagado, sem sumir. Um lugar que muda na ordem desliza até o novo (useListMotion).
// -----------------------------------------------------------------------------

import { useEffect, useRef } from 'react';
import useListMotion from '../../hooks/useListMotion';
import { woundWord } from '../../engine/sessionTable';
import { reducedMotion } from '../../motion';
import EconomyPips from '../adventures/EconomyPips';
import AnimatedNumber from '../common/AnimatedNumber';
import Button from '../common/Button';
import HpBar from '../common/HpBar';
import Token from '../common/Token';
import styles from './Order.module.css';

/** Rola só a caixa que rola até a linha. */
function scrollToRow(row) {
  let box = row?.parentElement;
  while (box && !(/(auto|scroll)/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight + 1)) box = box.parentElement;
  if (!row || !box || box.contains(document.querySelector('[data-top-row]'))) return;
  const r = row.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  const top = r.top < b.top ? box.scrollTop - (b.top - r.top) - 8 : r.bottom > b.bottom ? box.scrollTop + (r.bottom - b.bottom) + 8 : null;
  if (top != null) box.scrollTo({ top, behavior: reducedMotion() ? 'auto' : 'smooth' });
}

/** Os PV de uma linha: o número, que é um botão quando dá para mudar. */
function Hp({ row, onHp }) {
  if (!row.v) return null;
  const text = row.v.current <= 0 && row.v.max > 0 ? 'Down' : <span><AnimatedNumber value={row.v.current} />/{row.v.max}</span>;
  if (!onHp || !row.canHp) return <span className={styles.hpText}>{text}</span>;
  return <button type="button" className={styles.hpTap} onClick={() => onHp(row)} aria-label={`Hit points of ${row.name}: ${row.v.current} of ${row.v.max}`}>{text}</button>;
}

/**
 * As linhas da ordem.
 * @param {{ rows: object[], label?: string, tour?: string, onPick?: Function|null, onHp?: Function|null, waiting?: object[], onJoin?: Function }} props
 */
export default function OrderList({ rows, label = 'Initiative order', tour, onPick = null, onHp = null, waiting = [], onJoin }) {
  const ref = useRef(null);
  const now = rows.find((r) => r.now)?.key ?? '';
  useListMotion(ref);
  useEffect(() => scrollToRow(ref.current?.querySelector('[data-now]')), [now]);
  return (
    <nav ref={ref} className={styles.list} aria-label={label} data-tour={tour}>
      {rows.map((r) => (
        <div
          key={r.key}
          data-motion-key={r.key}
          data-now={r.now ? '' : undefined}
          data-selected={r.selected ? 'true' : undefined}
          aria-current={!onPick && r.now ? 'true' : undefined}
          className={[styles.row, r.now && styles.now, r.shown && styles.shown, r.down && styles.down].filter(Boolean).join(' ')}
        >
          {onPick && !r.you && <button type="button" className={styles.hit} onClick={() => onPick(r)} aria-label={[r.name, r.state, r.v && (r.v.current > 0 ? `${r.v.current}/${r.v.max}` : 'Down')].filter(Boolean).join(', ')} aria-current={r.now ? 'true' : undefined} />}
          <span className={styles.init}>{r.init ?? '-'}</span>
          <Token art={r.art} size={36} side={r.side} wound={r.v ? woundWord(r.v) : r.word} hp={r.v?.current ?? null} />
          <span className={styles.body}>
            <span className={styles.top}>
              <span className={styles.name}>{r.name}</span>
              {r.used && <EconomyPips used={r.used} />}
            </span>
            {r.v && <HpBar v={r.v} className={styles.bar} />}
            <span className={styles.foot}>
              <span className={styles.state}>{r.state}</span>
              <Hp row={r} onHp={onHp} />
            </span>
          </span>
        </div>
      ))}
      {waiting.length > 0 && (
        <div className={styles.waiting}>
          <span className={styles.waitTitle}>Not in the fight yet</span>
          {waiting.map((g) => (
            <div key={g.id} className={styles.waitRow}>
              <span>{g.name}{g.members.length > 1 ? ` x${g.members.length}` : ''}</span>
              <Button size="sm" variant="primary" onClick={() => onJoin(g)}>Join combat</Button>
            </div>
          ))}
        </div>
      )}
    </nav>
  );
}

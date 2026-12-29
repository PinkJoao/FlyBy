// =============================================================================
// OrderHud: a ordem do combate no alto do celular, a mesma do jogador e do mestre
// =============================================================================
// O QUE FAZ
//   Um HUD que acompanha a rolagem: de quem é a vez com a última notícia da luta, e embaixo a ordem inteira em rostos, cada um com a iniciativa, os gastos e
//   os PV que se podem ver. O toque na linha abre a lista inteira por cima da ficha; o toque num rosto escolhe quem é.
//
// FUNÇÕES
//   OrderHud(props): `rows` (orderRows), `title` e `news` (a linha), `dot` (o ponto da ligação), `label` (o nome da região), `onPick`, `onHp`, `waiting` e
//     `onJoin` (como na OrderList), `chips` (o que pede resposta, sempre à vista), `fix` (os botões que refazem a ligação), `stale` (a ligação caiu),
//     `children` (os botões do pé da lista aberta), `tour` (o HUD) e `barTour` (a linha).
//   Faces({ rows, onPick }): a fileira de rostos.
//
// DECISÕES E ARMADILHAS
//   - Fica logo abaixo dos 56 px do topo e nunca sai dali: quem dá lugar são as abas, que prendem embaixo dele (--hud-room, no <html>).
//   - Aberto, a altura que ele ocupa na página não muda: a lista passa por cima da ficha, sem empurrá-la.
//   - A lista aberta entra na pilha do voltar marcada (`card`): os cartões da mesa continuam aparecendo por cima dela, e o golpe não perde o
//     prazo da reação.
//   - Com a ligação caída a ordem fica à vista, apagada: ainda é a última que se sabe.
//   - O fundo deixa ver um pouco do que passa por trás, com desfoque: a lista aberta é mais fechada, para se ler.
// -----------------------------------------------------------------------------

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { woundWord } from '../../engine/sessionTable';
import useActiveInView from '../../hooks/useActiveInView';
import { useBackLayer } from '../../hooks/useBack';
import EconomyPips from '../adventures/EconomyPips';
import HpBar from '../common/HpBar';
import Icon from '../common/Icon';
import Token from '../common/Token';
import OrderList from './OrderList';
import styles from './Order.module.css';

const GAP = 8;

/** A ordem em rostos. */
function Faces({ rows, onPick }) {
  const ref = useRef(null);
  const shown = rows.find((r) => r.shown) ?? null;
  useActiveInView(ref, shown?.key ?? rows.find((r) => r.now)?.key ?? '', shown ? '[data-shown="true"]' : undefined);
  return (
    <nav ref={ref} className={styles.faces} aria-label="Initiative order" data-wheel-x>
      {rows.map((r) => {
        const tap = onPick && !r.you;
        const Item = tap ? 'button' : 'span';
        return (
        <Item
          key={r.key}
          type={tap ? 'button' : undefined}
          className={[styles.face, r.now && styles.now, r.selected && styles.picked, r.down && styles.down].filter(Boolean).join(' ')}
          onClick={tap ? () => onPick(r) : undefined}
          role={tap ? undefined : 'img'}
          aria-label={`${r.name}${r.state ? `, ${r.state}` : ''}`}
          title={tap ? r.name : undefined}
          aria-current={r.now ? 'true' : undefined}
          data-active={r.now ? 'true' : undefined}
          data-selected={r.selected ? 'true' : undefined}
          data-shown={r.shown ? 'true' : undefined}
        >
          <span className={styles.faceToken}>
            <Token art={r.art} size={32} side={r.side} wound={r.v ? woundWord(r.v) : r.word} hp={r.v?.current ?? null} />
            {r.num && <span className={styles.num} aria-hidden="true">{r.num}</span>}
          </span>
          <span className={styles.faceSide}>
            <b>{r.init ?? '-'}</b>
            {r.used && <EconomyPips used={r.used} className={styles.facePips} />}
          </span>
          {r.v && <HpBar v={r.v} className={styles.faceBar} />}
        </Item>
        );
      })}
    </nav>
  );
}

/**
 * O HUD da ordem.
 * @param {{ rows: object[], title: string, news?: { id: string, text: string }|null, dot?: any, label?: string, onPick?: Function|null, onHp?: Function|null,
 *   waiting?: object[], onJoin?: Function, chips?: any[], fix?: any, stale?: boolean, children?: any, tour?: string, barTour?: string }} props
 */
export default function OrderHud({ rows, title, news = null, dot = null, label = 'Combat', onPick = null, onHp = null, waiting = [], onJoin, chips = [], fix = null, stale = false, children = null, tour, barTour }) {
  const [open, setOpen] = useState(false);
  const [height, setHeight] = useState(null);
  const box = useRef(null);
  useBackLayer(open, () => setOpen(false), { card: true });
  useEffect(() => {
    if (!open) return undefined;
    const key = (e) => e.key === 'Escape' && setOpen(false);
    const tap = (e) => box.current?.contains(e.target) || e.target.closest?.('[role="alertdialog"], [role="dialog"]') || setOpen(false);
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', tap);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', tap);
    };
  }, [open]);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const ro = new ResizeObserver(() => root.style.setProperty('--hud-room', `${box.current.offsetHeight + GAP}px`));
    ro.observe(box.current);
    return () => {
      ro.disconnect();
      root.style.removeProperty('--hud-room');
    };
  }, []);
  const toggle = () => {
    if (!open) setHeight(box.current.offsetHeight);
    setOpen(!open);
  };
  const pick = onPick && ((row) => {
    setOpen(false);
    onPick(row);
  });

  return (
    <section ref={box} className={`${styles.hud} ${open ? styles.open : ''} ${stale ? styles.stale : ''}`} style={open ? { height } : undefined} aria-label={label} data-tour={tour} data-order-hud="" data-flip="order" data-flip-from="top">
      <div className={styles.float}>
        <div className={styles.line} data-tour={barTour}>
          <button type="button" className={styles.hit} onClick={toggle} aria-expanded={open} aria-label="Initiative list" title={waiting.length ? `Initiative list (${waiting.length} not in the fight yet)` : 'Initiative list'} />
          {dot}
          <span className={styles.title} role="status">{title}</span>
          <span key={news?.id} className={`${styles.news} motion-page`}>{news?.text}</span>
          {waiting.length > 0 && <span className={styles.badge} aria-hidden="true">{waiting.length}</span>}
          <Icon name="chevron" className={styles.chevron} />
        </div>
        {stale && fix && <div className={styles.fix}>{fix}</div>}
        {open ? (
          <div className={`${styles.sheet} fade-scroll motion-page`}>
            <OrderList rows={rows} label="Initiative list" onPick={pick} onHp={onHp} waiting={waiting} onJoin={onJoin} />
          </div>
        ) : <Faces rows={rows} onPick={onPick} />}
        {chips.length > 0 && <div className={styles.chips} data-wheel-x>{chips}</div>}
        {open && children && <div className={styles.actions}>{children}</div>}
      </div>
    </section>
  );
}

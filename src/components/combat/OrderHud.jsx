// =============================================================================
// OrderHud: a ordem do combate no alto do celular, a mesma do jogador e do mestre
// =============================================================================
// O QUE FAZ
//   Um HUD de uma linha só, que acompanha a rolagem e rola de lado: a ordem inteira em rostos, cada um com a iniciativa, os gastos e os PV que se podem ver; quem
//   age tem o nome e a última notícia da luta ao lado do rosto. A seta abre a lista inteira por cima da ficha; o toque num rosto escolhe quem é.
//
// FUNÇÕES
//   OrderHud(props): `rows` (orderRows), `title` e `news` (de quem é a vez e o que aconteceu), `soon` (o aviso que vem antes da notícia), `dot` (o ponto da ligação), `label` (o nome da região), `onPick`, `onHp`, `waiting` e
//     `onJoin` (como na OrderList), `chips` (o que pede resposta, sempre à vista), `fix` (os botões que refazem a ligação), `stale` (a ligação caiu),
//     `children` (os botões do pé da lista aberta), `tour` (o HUD) e `barTour` (a faixa).
//   Faces({ rows, title, news, stale, onPick, tour }): a fileira de rostos.
//   Said({ you, name, title, news }): o nome de quem age (ou `title`, sem ninguém) e a notícia.
//
// DECISÕES E ARMADILHAS
//   - Fica logo abaixo dos 56 px do topo e nunca sai dali: quem dá lugar são as abas, que prendem embaixo dele (--hud-room, no <html>).
//   - A faixa leva quem age para a esquerda, e não para o meio: ao lado dele ficam os próximos. Quem o mestre escolheu olhar vai para o meio.
//   - Sem ninguém agindo, ou com a ligação caída, o que há a dizer vem antes dos rostos.
//   - O nome vai inteiro, sem "'s turn" à vista: o destaque já diz de quem é a vez, e a largura é dos próximos. O leitor de tela ouve a frase (role status).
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
/** Quanto se vê do rosto anterior a quem age: a largura do esmaecido da faixa (index.css). */
const PEEK = 28;

/** Quem age e a última notícia. */
function Said({ you = false, name = null, title, news }) {
  return (
    <span className={styles.said} aria-hidden="true">
      <b>{name && !you ? name : title}</b>
      {news && <small key={news.id} className="motion-page">{news.text}</small>}
    </span>
  );
}

/** A ordem em rostos. */
function Faces({ rows, title, news, stale, onPick, tour }) {
  const ref = useRef(null);
  const now = stale ? null : rows.find((r) => r.now) ?? null;
  const shown = stale ? null : rows.find((r) => r.shown && !r.now) ?? null;
  useActiveInView(ref, `${stale}|${shown?.key ?? now?.key ?? ''}`, shown ? '[data-shown="true"]' : now ? undefined : '[data-lead]', shown ? null : PEEK);
  return (
    <nav ref={ref} className={styles.faces} aria-label="Initiative order" data-wheel-x data-tour={tour}>
      {!now && <span className={styles.lead} data-lead=""><Said title={title} news={stale ? null : news} /></span>}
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
            <Token art={r.art} size={30} side={r.side} wound={r.v ? woundWord(r.v) : r.word} hp={r.v?.current ?? null} />
            {r.num && <span className={styles.num} aria-hidden="true">{r.num}</span>}
          </span>
          <span className={styles.faceSide}>
            <b>{r.init ?? '-'}</b>
            {r.used && <EconomyPips used={r.used} className={styles.facePips} />}
          </span>
          {r === now && <Said you={r.you} name={r.name} title={title} news={news} />}
          {r.v && <HpBar v={r.v} className={styles.faceBar} />}
        </Item>
        );
      })}
    </nav>
  );
}

/**
 * O HUD da ordem.
 * @param {{ rows: object[], title: string, news?: { id: string, text: string }|null, soon?: string|null, dot?: any, label?: string, onPick?: Function|null, onHp?: Function|null,
 *   waiting?: object[], onJoin?: Function, chips?: any[], fix?: any, stale?: boolean, children?: any, tour?: string, barTour?: string }} props
 */
export default function OrderHud({ rows, title, news = null, soon = null, dot = null, label = 'Combat', onPick = null, onHp = null, waiting = [], onJoin, chips = [], fix = null, stale = false, children = null, tour, barTour }) {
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
  const told = soon ? { id: `soon|${news?.id ?? ''}`, text: [soon, news?.text].filter(Boolean).join('. ') } : news;
  const pick = onPick && ((row) => {
    setOpen(false);
    onPick(row);
  });

  return (
    <section ref={box} className={`${styles.hud} ${open ? styles.open : ''} ${stale ? styles.stale : ''}`} style={open ? { height } : undefined} aria-label={label} data-tour={tour} data-order-hud="" data-flip="order" data-flip-from="top">
      <div className={styles.float}>
        <span className={styles.heard} role="status">{title === 'Your turn' ? 'You act now' : [title, soon].filter(Boolean).join(', ')}</span>
        <div className={styles.line}>
          {open ? (
            <span className={styles.opened}>
              <b>{title}</b>
              {told && <small>{told.text}</small>}
            </span>
          ) : <Faces rows={rows} title={title} news={told} stale={stale} onPick={onPick} tour={barTour} />}
          <button type="button" className={styles.more} onClick={toggle} aria-expanded={open} aria-label="Initiative list" title={waiting.length ? `Initiative list (${waiting.length} not in the fight yet)` : 'Initiative list'}>
            {dot}
            {waiting.length > 0 && <span className={styles.badge} aria-hidden="true">{waiting.length}</span>}
            <Icon name="chevron" className={styles.chevron} />
          </button>
        </div>
        {stale && fix && <div className={styles.fix}>{fix}</div>}
        {open && (
          <div className={`${styles.sheet} fade-scroll motion-page`}>
            <OrderList rows={rows} label="Initiative list" onPick={pick} onHp={onHp} waiting={waiting} onJoin={onJoin} />
          </div>
        )}
        {chips.length > 0 && <div className={styles.chips} data-wheel-x>{chips}</div>}
        {open && children && <div className={styles.actions}>{children}</div>}
      </div>
    </section>
  );
}

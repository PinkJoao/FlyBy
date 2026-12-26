// =============================================================================
// RosterShell: a lista da tela inicial, igual para personagens e campanhas
// =============================================================================
// O QUE FAZ
//   A busca e o "View", os cartões no jeito escolhido (List, Grid ou Carousel), o acampamento e a licença, tudo numa área que rola junta
//   (DDL-0480). No Carousel, diz qual cartão está no meio ("2 of 8"), com as setas.
//
// FUNÇÕES
//   RosterShell({ side, view, sorts, query, onQuery, total, count, newCard, foot, faces, children }): `total` é quantos existem e `count`
//     quantos a busca achou; `faces` se sentam na fogueira; `foot` é a licença.
//   EmptyRoster({ foot, children }): a mesma área sem nada ainda, só com os cartões de começar.
//   Position({ root, count }): "2 of 8" e as setas; marca o cartão do meio com `data-active`.
//
// DECISÕES E ARMADILHAS
//   - Com um item só não há o que buscar nem ordenar, e a linha some; o "View" só fica se a vista não é a List, para
//     ninguém ficar preso no Carousel.
//   - O `data-active` é posto no elemento pela rolagem, e não pelo React: a cada quadro de um arrastar, a lista inteira seria refeita.
//   - O cartão do meio é medido pelo offsetLeft: na troca de vista os cartões ainda estão voando (useListMotion), e o retângulo na tela mentia. O ResizeObserver
//     pega o recuo da lista, que só vale um quadro depois (cqw).
//   - O cartão de criar é o primeiro em List e o último nas outras (DDL-0474), e some durante uma busca.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from '../../motion';
import useCardTilt from '../../hooks/useCardTilt';
import useListMotion from '../../hooks/useListMotion';
import Button from '../common/Button';
import Icon from '../common/Icon';
import SearchField from '../common/SearchField';
import CampScene from './CampScene';
import useSettingsStore from '../../store/settingsStore';
import ViewButton from '../common/ViewButton';
import styles from './Roster.module.css';

const SHAPES = [{ id: 'list', label: 'List', shape: 'list' }, { id: 'grid', label: 'Grid', shape: 'grid' }, { id: 'carousel', label: 'Carousel', shape: 'carousel' }];

/** "2 of 8" e as setas do Carousel. */
function Position({ root, count }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    let frame = 0;
    const look = () => {
      frame = 0;
      const mid = el.scrollLeft + el.clientWidth / 2;
      let best = 0;
      let gap = Infinity;
      const items = [...el.children];
      items.forEach((li, i) => {
        const d = Math.abs(li.offsetLeft + li.offsetWidth / 2 - mid);
        if (d < gap) {
          gap = d;
          best = i;
        }
      });
      items.forEach((li, i) => li.toggleAttribute('data-active', i === best));
      setAt(best);
    };
    const soon = () => { frame ||= requestAnimationFrame(look); };
    soon();
    el.addEventListener('scroll', soon, { passive: true });
    const sized = new ResizeObserver(soon);
    sized.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('scroll', soon);
      sized.disconnect();
    };
  }, [root, count]);
  const go = (to) => root.current?.children[to]?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
  const last = root.current ? root.current.children.length - 1 : count;
  return (
    <div className={styles.position}>
      <Button icon onPage title="Previous" aria-label="Previous" disabled={at === 0} onClick={() => go(at - 1)}><Icon name="chevronLeft" /></Button>
      <span className={styles.place} aria-live="polite">{at < count ? `${at + 1} of ${count}` : 'New'}</span>
      <Button icon onPage title="Next" aria-label="Next" disabled={at >= last} onClick={() => go(at + 1)}><Icon name="chevronRight" /></Button>
    </div>
  );
}

/** A lista, com a busca, o acampamento e a licença. */
export default function RosterShell({ side, view, sorts, query, onQuery, total, count, newCard, foot, faces, children }) {
  const listRef = useRef(null);
  useListMotion(listRef, `${view}|${query}`);
  useCardTilt(listRef, view !== 'list');
  const reel = view === 'carousel';
  const setSelectorView = useSettingsStore((s) => s.setSelectorView);
  const setRosterSort = useSettingsStore((s) => s.setRosterSort);
  const saved = useSettingsStore((s) => s.rosterSort?.[side]);
  const sort = saved ?? { value: sorts[0].value, dir: sorts[0].defaultDir ?? 'asc' };
  return (
    <div className={`${styles.scroll} fade-scroll`} data-keep-scroll="roster">
      {(total > 1 || view !== 'list') && (
        <div className={styles.tools}>
          {total > 1 && <SearchField placeholder="Search…" ariaLabel={`Search ${side}`} value={query} onChange={onQuery} count={query ? count : null} className={styles.search} />}
          <ViewButton shapes={SHAPES} view={view} onView={(v) => setSelectorView('roster', v)} sorts={sorts} sort={sort} onSort={(next) => setRosterSort(side, next)} />
        </div>
      )}
      <ul ref={listRef} className={`${styles.list} ${styles[view === 'list' ? 'rows' : view] ?? styles.rows}`} data-wheel-x={reel ? '' : undefined}>
        {!query && view === 'list' && newCard}
        {children}
        {!query && view !== 'list' && newCard}
      </ul>
      {reel && count > 0 && <Position key={query} root={listRef} count={count} />}
      {count === 0 && query && <p className={styles.none}>{`No ${side} match your search.`}</p>}
      {!reel && <CampScene faces={faces} className={styles.camp} />}
      {foot}
    </div>
  );
}

/** A área sem nada ainda. */
export function EmptyRoster({ text, foot, children }) {
  return (
    <div className={`${styles.scroll} fade-scroll`}>
      <p className={styles.emptyText}>{text}</p>
      <ul className={`${styles.list} ${styles.rows}`}>{children}</ul>
      <CampScene className={styles.camp} />
      {foot}
    </div>
  );
}

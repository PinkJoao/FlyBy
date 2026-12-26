// =============================================================================
// SelectorFilters: os filtros do painel: a coluna (a gaveta, no celular) e os que ficam à mão
// =============================================================================
// O QUE FAZ
//   A coluna mostra cada grupo de filtro com as opções e quantos resultados cada uma alcança; um toque inclui, dois excluem. Os rápidos são uma faixa
//   de poucas opções das MESMAS, acima da lista, para o que mais se procura sem abrir nada (DDL-0495).
//
// FUNÇÕES
//   SelectorFilters({ entity, options, counts, state, onToggle, onClear, open, onClose }): a coluna; `open` e `onClose` são da gaveta.
//   QuickFilters({ list, options, counts, state, onToggle }): a faixa; `list` são os pares [filtro, valor] de `entity.quick`.
//
// DECISÕES E ARMADILHAS
//   - Um grupo sem opção some; a busca casa a opção ou o grupo; uma opção ATIVA nunca some nem desabilita, senão não daria para desmarcá-la.
//   - O puxador da gaveta fecha arrastando ou tocando, e um arrasto curto não vira clique. Ele e o cabeçalho ficam parados: só a lista rola.
//   - Tocar num filtro rápido só inclui e tira; excluir é da coluna, onde a legenda explica o vermelho.
// -----------------------------------------------------------------------------

import { useRef, useState } from 'react';
import Button from '../components/common/Button';
import Chip from '../components/common/Chip';
import SearchField from '../components/common/SearchField';
import { TUT } from '../tutorial/anchors';
import styles from './SelectorFilters.module.css';

const CLOSE_PX = 70;

/** Os que ficam à mão. */
export function QuickFilters({ list, options, counts, state, onToggle }) {
  const shown = (list ?? [])
    .map(([id, value]) => ({ id, opt: options[id]?.find((o) => o.value === value) }))
    .filter((x) => x.opt);
  if (shown.length < 2) return null;
  return (
    <div className={styles.quick} role="group" aria-label="Quick filters" data-wheel-x="">
      {shown.map(({ id, opt }) => {
        const on = state[id]?.[opt.value] === 'include';
        return (
          <Chip key={`${id}:${opt.value}`} active={on} disabled={!on && !counts[id]?.[opt.value]} className={styles.quickChip} onClick={() => onToggle(id, opt.value, on ? null : 'include')}>
            {opt.label}
          </Chip>
        );
      })}
    </div>
  );
}

/** A coluna, ou a gaveta. */
export default function SelectorFilters({ entity, options, counts, state, onToggle, onClear, open, onClose }) {
  const [find, setFind] = useState('');
  const [dragY, setDragY] = useState(0);
  const start = useRef(null);
  const by = useRef(0);
  const dragged = useRef(false);

  const close = () => {
    setDragY(0);
    onClose();
  };
  const onDown = (e) => {
    start.current = e.clientY;
    by.current = 0;
    dragged.current = false;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (start.current == null) return;
    by.current = Math.max(0, e.clientY - start.current);
    if (by.current > 4) dragged.current = true;
    setDragY(by.current);
  };
  const onEnd = () => {
    if (start.current == null) return;
    start.current = null;
    if (by.current > CLOSE_PX) close();
    else setDragY(0);
  };
  const onTap = () => {
    if (dragged.current) dragged.current = false;
    else close();
  };

  const q = find.trim().toLowerCase();
  const groups = entity.filters
    .map((f) => {
      const all = options[f.id] ?? [];
      const hit = !q || f.header.toLowerCase().includes(q);
      return { f, opts: hit ? all : all.filter((o) => o.label.toLowerCase().includes(q) || state[f.id]?.[o.value]) };
    })
    .filter((g) => g.opts.length > 0);
  const active = Object.values(state).some((opts) => Object.values(opts).some(Boolean));

  return (
    <aside
      className={open ? `${styles.filters} ${styles.open}` : styles.filters}
      data-tour={TUT.SELECTOR_FILTERS}
      style={dragY ? { transform: `translateY(${dragY}px)`, transition: 'none' } : undefined}
    >
      <div className={styles.grabber} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onEnd} onPointerCancel={onEnd} onClick={onTap} role="presentation">
        <span className={styles.grabberBar} />
      </div>

      <div className={styles.head}>
        <span className={styles.legend}>
          <span><em className={styles.dotInc} /> include</span>
          <span><em className={styles.dotExc} /> exclude</span>
        </span>
        <div className={styles.headRow}>
          <SearchField size="sm" placeholder="Search" ariaLabel="Search filters" value={find} onChange={setFind} />
          {active && <Button size="sm" onPage className={styles.clear} onClick={onClear}>Clear</Button>}
          <Button size="sm" variant="primary" onPage className={styles.apply} onClick={close}>Apply</Button>
        </div>
      </div>

      <div className={`${styles.list} fade-scroll`}>
        {groups.length === 0 && <p className={styles.none}>No filters match “{find}”.</p>}
        {groups.map(({ f, opts }) => (
          <div key={f.id} className={styles.group}>
            <h3>{f.header}</h3>
            <div className={styles.chips}>
              {opts.map((opt) => {
                const mode = state[f.id]?.[opt.value];
                const n = counts[f.id]?.[opt.value] ?? 0;
                const empty = !mode && !n;
                return (
                  <Chip
                    key={opt.value}
                    active={mode === 'include'}
                    tone={mode === 'exclude' ? 'danger' : undefined}
                    struck={mode === 'exclude'}
                    count={n}
                    disabled={empty}
                    title={empty ? 'No results with the current filters' : `${n} result${n === 1 ? '' : 's'} with this option and the other filters`}
                    onClick={() => onToggle(f.id, opt.value)}
                  >
                    {opt.label}
                  </Chip>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}

// =============================================================================
// ViewButton: como uma lista se mostra e em que ordem, numa janela só
// =============================================================================
// O QUE FAZ
//   O botão "View" e a janela dele: os jeitos de ver, cada um com um desenho, e a ordem. A troca vale na hora, atrás da janela. É o mesmo na
//   tela inicial (DDL-0480) e no painel de escolha (DDL-0495).
//
// FUNÇÕES
//   ViewButton({ shapes, view, onView, sorts, sort, onSort, closing, size, tour }): `shapes` são { id, label, shape } (`shape`: list, compact, grid ou
//     carousel); `sorts` as ordens, no formato de src/sorting.js; `sort` { value, dir }.
//   ViewPanel(props): o conteúdo da janela. iconOf(shapes, view): o ícone do jeito em uso.
//
// DECISÕES E ARMADILHAS
//   - A janela vive fora da árvore da lista e não recebe props novas: ela guarda a própria cópia do que está marcado e avisa a lista.
//   - `closing` fecha a janela antes de trocar o jeito de ver: a troca do painel de escolha é animada na página inteira, e a janela por cima
//     entraria na foto. A ordem nunca fecha: quem ordena costuma inverter logo depois.
//   - Tocar de novo na ordem escolhida inverte. Com um jeito só de ver, ou uma ordem só, a parte dele não aparece.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { dirLabel, nextSort } from '../../sorting';
import Button from './Button';
import Icon from './Icon';
import { menu } from './dialog';
import { useDialogClose } from './dialogContext';
import { DUR } from '../../motion';
import styles from './ViewButton.module.css';

const ICON = { list: 'viewList', compact: 'menu', grid: 'viewGrid', carousel: 'viewCards' };

/** O ícone do jeito em uso. */
function iconOf(shapes, view) {
  return ICON[shapes.find((s) => s.id === view)?.shape] ?? 'viewList';
}

/** O conteúdo da janela. */
function ViewPanel({ shapes, view, onView, sorts, sort, onSort, closing = false }) {
  const close = useDialogClose();
  const [shown, setShown] = useState(view);
  const [order, setOrder] = useState(sort);
  const pickView = (id) => {
    setShown(id);
    if (!closing) {
      onView(id);
      return;
    }
    close();
    setTimeout(() => onView(id), DUR.exit + 20);
  };
  const pickSort = (option) => {
    const next = nextSort(order, option);
    setOrder(next);
    onSort(next);
  };
  return (
    <div className={styles.panel}>
      {shapes.length > 1 && (
        <div className={styles.shapes} role="group" aria-label="Show as" style={{ '--cols': shapes.length }}>
          {shapes.map((v) => (
            <button key={v.id} type="button" className={styles.shape} aria-pressed={shown === v.id} data-press onClick={() => pickView(v.id)}>
              <span className={`${styles.mini} ${styles[v.shape]}`} aria-hidden="true"><i /><i /><i /><i /></span>
              {v.label}
            </button>
          ))}
        </div>
      )}
      {sorts.length > 1 && (
        <>
          <h3 className={styles.heading}>Order</h3>
          <div className={styles.sorts} role="radiogroup" aria-label="Order">
            {sorts.map((o) => {
              const on = o.value === order.value;
              return (
                <button key={o.value} type="button" role="radio" aria-checked={on} className={styles.sort} data-press onClick={() => pickSort(o)}>
                  <span>{o.label}</span>
                  {on && (
                    <span className={styles.dir}>
                      {dirLabel(o, order.dir)}
                      <Icon name={order.dir === 'asc' ? 'up' : 'down'} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/** O botão que abre a janela. */
export default function ViewButton({ tour, size, ...panel }) {
  return (
    <Button onPage={size !== 'sm'} size={size} data-tour={tour} onClick={() => menu({ title: 'View', maxWidth: 380, content: <ViewPanel {...panel} /> })}>
      <Icon name={iconOf(panel.shapes, panel.view)} />
      View
    </Button>
  );
}

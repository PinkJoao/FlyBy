// =============================================================================
// ViewButton: como a lista da tela inicial se mostra e em que ordem, numa janela só
// =============================================================================
// O QUE FAZ
//   O botão "View" ao lado da busca, e a janela dele: List, Grid ou Carousel, cada um com um desenho, e a ordem. A troca vale na hora,
//   atrás da janela (DDL-0480).
//
// FUNÇÕES
//   ViewButton({ side, sorts }): `side` é 'characters' ou 'campaigns'; `sorts` as ordens, no formato do SortButton.
//   ViewPanel({ side, sorts }): o conteúdo da janela.
//
// DECISÕES E ARMADILHAS
//   - A janela lê e grava o settingsStore: ela vive fora da árvore da lista e não recebe props novas.
//   - Tocar de novo na ordem escolhida inverte, como no SortButton.
// -----------------------------------------------------------------------------

import useSettingsStore from '../../store/settingsStore';
import { dirLabel, nextSort } from '../../sorting';
import Button from '../common/Button';
import Icon from '../common/Icon';
import { menu } from '../common/dialog';
import styles from './ViewButton.module.css';

const VIEWS = [
  { id: 'list', label: 'List', icon: 'viewList' },
  { id: 'grid', label: 'Grid', icon: 'viewGrid' },
  { id: 'carousel', label: 'Carousel', icon: 'viewCards' },
];

/** O conteúdo da janela. */
function ViewPanel({ side, sorts }) {
  const view = useSettingsStore((s) => s.selectorView?.roster ?? 'list');
  const setView = useSettingsStore((s) => s.setSelectorView);
  const sort = useSettingsStore((s) => s.rosterSort[side]);
  const setSort = useSettingsStore((s) => s.setRosterSort);
  const now = sort ?? { value: sorts[0].value, dir: sorts[0].defaultDir };
  return (
    <div className={styles.panel}>
      <div className={styles.shapes} role="group" aria-label="Show as">
        {VIEWS.map((v) => (
          <button key={v.id} type="button" className={styles.shape} aria-pressed={view === v.id} data-press onClick={() => setView('roster', v.id)}>
            <span className={`${styles.mini} ${styles[v.id]}`} aria-hidden="true"><i /><i /><i /><i /></span>
            {v.label}
          </button>
        ))}
      </div>
      <h3 className={styles.heading}>Order</h3>
      <div className={styles.sorts} role="radiogroup" aria-label="Order">
        {sorts.map((o) => {
          const on = o.value === now.value;
          return (
            <button key={o.value} type="button" role="radio" aria-checked={on} className={styles.sort} data-press onClick={() => setSort(side, nextSort(now, o))}>
              <span>{o.label}</span>
              {on && (
                <span className={styles.dir}>
                  {dirLabel(o, now.dir)}
                  <Icon name={now.dir === 'asc' ? 'up' : 'down'} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** O botão que abre a janela. */
export default function ViewButton({ side, sorts }) {
  const view = useSettingsStore((s) => s.selectorView?.roster ?? 'list');
  return (
    <Button onPage onClick={() => menu({ title: 'View', maxWidth: 380, content: <ViewPanel side={side} sorts={sorts} /> })}>
      <Icon name={VIEWS.find((v) => v.id === view)?.icon ?? 'viewList'} />
      View
    </Button>
  );
}

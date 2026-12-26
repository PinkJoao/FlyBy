// =============================================================================
// CostFilter: mostra só o que se paga com a ação, a ação bônus ou a reação
// =============================================================================
// O QUE FAZ
//   Uma fila de botões com a forma e o nome de cada gasto: filtra a lista e é a legenda das formas nas linhas (DDL-0486).
//
// FUNÇÕES
//   CostFilter(props): `costs` (os gastos que a lista tem), `value` ('all' ou um deles) e `onChange`.
//
// DECISÕES E ARMADILHAS
//   - Com um gasto só não há o que filtrar, e a fila some. O que não é ação, ação bônus ou reação (1 Minute) só aparece em "All".
// -----------------------------------------------------------------------------

import CostMark from '../common/CostMark';
import styles from './CostFilter.module.css';

const NAMES = [['action', 'Action'], ['bonus', 'Bonus'], ['reaction', 'Reaction']];

/** O filtro por gasto do turno. */
export default function CostFilter({ costs, value, onChange }) {
  const here = NAMES.filter(([key]) => costs.includes(key));
  if (costs.length < 2 || !here.length) return null;
  return (
    <div className={styles.row} role="group" aria-label="Show by cost">
      <button type="button" className={styles.pick} aria-pressed={value === 'all'} onClick={() => onChange('all')}>All</button>
      {here.map(([key, name]) => (
        <button key={key} type="button" className={styles.pick} aria-pressed={value === key} aria-label={name} onClick={() => onChange(value === key ? 'all' : key)}>
          <CostMark cost={key} label={name} /> {name}
        </button>
      ))}
    </div>
  );
}

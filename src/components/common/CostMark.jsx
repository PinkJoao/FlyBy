// =============================================================================
// CostMark: o gasto do turno numa forma e numa cor
// =============================================================================
// O QUE FAZ
//   Ação é um círculo azul, ação bônus um losango verde, reação um triângulo amarelo (DDL-0486), com o nome no título e no leitor de tela.
//   Qualquer outro gasto (1 Minute, Free) é a etiqueta com o nome.
//
// FUNÇÕES
//   CostMark(props): `cost` ('action', 'bonus', 'reaction' ou outro), `label` (o nome) e `title` (de onde vem o gasto).
//
// DECISÕES E ARMADILHAS
//   - Forma e cor juntas: quem não distingue as cores distingue as formas. O filtro das magias em Play mostra as três com o nome ao lado.
// -----------------------------------------------------------------------------

import Tag from './Tag';
import styles from './CostMark.module.css';

const SHAPES = new Set(['action', 'bonus', 'reaction']);

/** O gasto, em forma e cor. */
export default function CostMark({ cost, label, title }) {
  if (!SHAPES.has(cost)) return <Tag title={title}>{label}</Tag>;
  return (
    <span className={`${styles.mark} ${styles[cost]}`} title={title ?? label}>
      <i aria-hidden="true" />
      <span className={styles.name}>{title ?? label}</span>
    </span>
  );
}

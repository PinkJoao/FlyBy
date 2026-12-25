// =============================================================================
// NewCard: o cartão de criar, importar ou entrar numa mesa, nas listas da tela inicial
// =============================================================================
// O QUE FAZ
//   O cartão tracejado de "New Character" e "New Campaign", do tamanho dos outros da lista. Com a lista vazia, ele e os irmãos são a tela.
//
// FUNÇÕES
//   NewCard({ icon, title, sub, onClick }): o item da lista.
//
// DECISÕES E ARMADILHAS
//   - Em List ele é o primeiro; em Grid e Carousel, o último (DDL-0474): lá ele tem o tamanho de um retrato e empurrava os que existem.
// -----------------------------------------------------------------------------

import Icon from '../common/Icon';
import styles from './Roster.module.css';

/** O cartão de começar alguma coisa. */
export default function NewCard({ icon = 'plus', title, sub, onClick }) {
  return (
    <li className={`${styles.card} ${styles.newCard}`}>
      <button type="button" className={styles.start} data-press onClick={onClick}>
        <span className={styles.startIcon} aria-hidden="true"><Icon name={icon} /></span>
        <span className={styles.about}>
          <span className={styles.name}>{title}</span>
          <span className={styles.meta}>{sub}</span>
        </span>
      </button>
    </li>
  );
}

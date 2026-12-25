// =============================================================================
// NewCard: o card de criar (ou importar) das listas da tela inicial
// =============================================================================
// O QUE FAZ
//   O card tracejado de "New Character" e "New Campaign", no desenho dos outros cards da lista. Com a lista vazia, ele e o de importar são
//   a tela (DDL-0474).
//
// FUNÇÕES
//   NewCard({ icon, title, sub, onClick }): o item da lista. EmptyRoster({ text, children }): a lista sem nada, só com os cards de começar.
//
// DECISÕES E ARMADILHAS
//   - Em List ele é o primeiro; em Grid e Carousel, o último (DDL-0474): lá ele tem o tamanho de um retrato e empurrava os que existem.
//   - A lista vazia usa sempre o desenho de List: não há alternador na tela para sair dos outros.
// -----------------------------------------------------------------------------

import Icon from './Icon';
import styles from '../../pages/Home.module.css';

export default function NewCard({ icon = 'plus', title, sub, onClick }) {
  return (
    <li className={`${styles.card} ${styles.newCard}`}>
      <button type="button" className={styles.cardMain} data-press onClick={onClick}>
        <span className={`${styles.avatar} ${styles.newIcon}`} aria-hidden="true">
          <Icon name={icon} />
        </span>
        <span className={styles.info}>
          <span className={styles.name}>{title}</span>
          <span className={styles.newSub}>{sub}</span>
        </span>
      </button>
    </li>
  );
}

/** A lista sem nada ainda. */
export function EmptyRoster({ text, children }) {
  return (
    <div className={styles.listScroll}>
      <p className={styles.emptyText}>{text}</p>
      <ul className={styles.list}>{children}</ul>
    </div>
  );
}

// =============================================================================
// SelectorList: os resultados do painel em prateleiras que se fecham
// =============================================================================
// O QUE FAZ
//   Desenha as linhas (SelectorRow) agrupadas nas prateleiras de rowModel. O título de cada uma fica preso no alto enquanto ela passa, e tocar nele a
//   fecha; o painel lembra, por tipo de lista (DDL-0495).
//
// FUNÇÕES
//   SelectorList({ entity, db, shelves, limit, compact, folds, onFold, stateOf, handlersOf, endOf, sentinelRef }): `stateOf(item)` traz o estado
//     da linha, `handlersOf(item)` o que o toque faz e `endOf(item)` o encaixe do fim.
//
// DECISÕES E ARMADILHAS
//   - `limit` conta as linhas das prateleiras ABERTAS: com a loja inteira fechada não há nada a desenhar, e a leva seguinte não corre atrás do vazio.
//   - Numa busca as prateleiras não se fecham: quem procura quer ver o que achou.
//   - O título preso precisa de fundo opaco, e a caixa que rola não leva máscara no alto (a máscara o apagaria junto).
// -----------------------------------------------------------------------------

import Icon from '../components/common/Icon';
import { factsIn, LOCKED, rowOf, shownOf } from './rowModel';
import SelectorRow from './SelectorRow';
import styles from './SelectorList.module.css';

/** As prateleiras. */
export default function SelectorList({ entity, db, shelves, limit, compact = false, searching = false, folds, onFold, stateOf, handlersOf, endOf, hasMore = false, sentinelRef }) {
  const drawn = shownOf(shelves, { limit, folds, searching });
  return (
    <div className={styles.list} data-view={compact ? 'compact' : undefined}>
      {drawn.map(({ shelf, shut, shown }) => {
        if (!shut && !shown.length) return null;
        return (
          <section key={shelf.key} className={styles.shelf}>
            {shelf.label && (
              <h3 className={styles.head}>
                {searching ? (
                  <span className={styles.title}>{shelf.label} <small>{shelf.items.length}</small></span>
                ) : (
                  <button type="button" className={styles.title} aria-expanded={!shut} data-shelf={shelf.key} onClick={() => onFold(shelf.key, !shut)}>
                    <Icon name="chevron" />
                    {shelf.label} <small>{shelf.items.length}</small>
                  </button>
                )}
              </h3>
            )}
            {!shut && shelf.key === LOCKED && <p className={styles.note}>Your sheet does not meet the prerequisite yet. You can still choose one.</p>}
            {!shut && (
              <ul className={styles.rows}>
                {shown.map((item) => {
                  const row = rowOf(item, entity, db);
                  return <SelectorRow key={item.id} id={item.id} row={row} facts={factsIn(row, shelf)} locked={shelf.key === LOCKED} end={endOf?.(item)} {...stateOf(item)} {...handlersOf(item)} />;
                })}
              </ul>
            )}
          </section>
        );
      })}
      {hasMore && <div className={styles.sentinel} ref={sentinelRef} aria-hidden="true" />}
    </div>
  );
}

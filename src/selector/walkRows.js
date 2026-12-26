// =============================================================================
// walkRows: as setas do teclado andam pelas linhas do painel
// =============================================================================
// O QUE FAZ
//   Para cima e para baixo levam o foco à linha vizinha; o detalhe acompanha, porque a linha focada pelo teclado é a mostrada (DDL-0495).
//
// FUNÇÕES
//   walkRows(e): o onKeyDown da caixa das linhas.
// -----------------------------------------------------------------------------

/** As setas andam pelas linhas. */
export function walkRows(e) {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const rows = [...e.currentTarget.querySelectorAll('li[data-item-id] > button')];
  const at = rows.indexOf(document.activeElement?.closest('li')?.firstElementChild);
  const next = rows[at === -1 ? 0 : at + (e.key === 'ArrowDown' ? 1 : -1)];
  if (!next) return;
  e.preventDefault();
  next.focus();
  next.scrollIntoView({ block: 'nearest' });
}

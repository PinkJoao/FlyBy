// =============================================================================
// pageTop: volta ao alto da página
// =============================================================================
// FUNÇÕES
//   pageTop(): rola o .main do app até o começo, deslizando, ou de uma vez com "reduzir movimento".
// -----------------------------------------------------------------------------

import { reducedMotion } from '../../motion';

/** Volta ao alto da página. */
export function pageTop() {
  document.querySelector('main')?.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
}

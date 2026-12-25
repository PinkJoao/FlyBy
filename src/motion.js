// =============================================================================
// motion: o lado JS das animações (direção da troca e "reduzir movimento")
// =============================================================================
// O QUE FAZ
//   As classes de motion.css são escolhidas aqui quando dependem de estado: a
//   direção de uma troca de aba ou de passo, e se o sistema pede menos
//   movimento (a saída dos diálogos espera a animação só quando ela existe).
//
// FUNÇÕES
//   slideClass(dir): a classe de entrada para 'next', 'prev' ou nenhuma.
//   directionOf(from, to): 'next' se `to` vem depois de `from`, senão 'prev'.
//   reducedMotion(): o sistema pede menos movimento?
//   DUR, EASE: a escala do src/index.css (--dur-*, --ease), em ms, para o que o JS anima ou espera.
//
// DECISÕES E ARMADILHAS
//   - Sem direção (a primeira montagem) não há classe: a ficha não desliza ao
//     abrir, só esmaece com a página.
//   - Os números existem duas vezes (aqui e no CSS) porque a Web Animations API não lê var(); o motion.test.js compara os dois e
//     recusa um tempo escrito à mão fora da escala (DDL-0431).
// -----------------------------------------------------------------------------

export const DUR = { tap: 120, enter: 240, exit: 160, slide: 240, big: 400, sweep: 1500 };
export const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

/** A classe de entrada para 'next', 'prev' ou nenhuma. */
export function slideClass(dir) {
  if (dir === 'next') return 'motion-next';
  if (dir === 'prev') return 'motion-prev';
  return '';
}

/** 'next' se `to` vem depois de `from`, senão 'prev'. */
export function directionOf(from, to) {
  return to >= from ? 'next' : 'prev';
}

/** O sistema pede menos movimento? */
export function reducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

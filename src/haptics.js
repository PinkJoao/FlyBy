// =============================================================================
// haptics: a vibração do aparelho
// =============================================================================
// FUNÇÕES
//   buzz(pattern): vibra (ms, ou uma lista de ms), se o aparelho sabe e a preferência `haptics` está ligada.
//
// DECISÕES E ARMADILHAS
//   - Curta de propósito: diz que algo aconteceu, e quem está olhando para a mesa sente. Nada é dito só por ela.
//   - O iPhone não vibra por página: lá não acontece nada.
// -----------------------------------------------------------------------------

import useSettingsStore from './store/settingsStore';

/** Vibra o aparelho. */
export function buzz(pattern) {
  if (useSettingsStore.getState().haptics) navigator.vibrate?.(pattern);
}

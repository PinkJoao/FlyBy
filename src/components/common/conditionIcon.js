// =============================================================================
// conditionIcon: o ícone de cada condição
// =============================================================================
// FUNÇÕES
//   conditionIcon(id): o nome do ícone (iconsData) de uma condição pelo id do motor ('poisoned'); as que não conhecemos levam o das condições.
//
// DECISÕES E ARMADILHAS
//   - O nome da condição sempre está escrito perto ou no rótulo do leitor de tela: o ícone só ajuda a achar.
// -----------------------------------------------------------------------------

import { ICONS } from './iconsData';

/** O ícone de uma condição. */
export function conditionIcon(id) {
  if (id === 'concentration') return 'concentration';
  const name = `cond${String(id).replace(/^./, (c) => c.toUpperCase())}`;
  return ICONS[name] ? name : 'condition';
}

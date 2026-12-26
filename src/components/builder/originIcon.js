// =============================================================================
// originIcon: o emblema de uma origem de magia
// =============================================================================
// FUNÇÕES
//   originIcon(origin): o da classe, da espécie, do talento, do item ou da carga.
// -----------------------------------------------------------------------------

import { classIcon } from '../../selector/entities/class';

const ICONS = { race: 'originSpecies', feat: 'originFeat', item: 'itemWondrous', unassigned: 'itemAll' };

/** O emblema de uma origem de magia. */
export function originIcon(origin) {
  return origin.kind === 'class' ? classIcon(origin.classId ?? String(origin.key).replace(/^class:/, '')) : ICONS[origin.kind] ?? 'originClass';
}

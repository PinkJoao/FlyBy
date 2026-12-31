// =============================================================================
// originIcon: o emblema de uma origem de magia
// =============================================================================
// FUNÇÕES
//   originIcon(origin): o da classe, da espécie, do talento, do item ou da carga.
//   originTabs(origins): os botões de origem, com o "All" primeiro (Spellbook, Spells e Features).
//   originTile(group, onOpen): na vista "All" com números diferentes, o bloco de uma classe (a CD e o ataque dela); tocar abre a classe.
//   ALL: o id do "All".
//
// DECISÕES E ARMADILHAS
//   - O "All" é o que abre: junta tudo para achar sem saber de onde veio. Com uma origem só não há botões.
// -----------------------------------------------------------------------------

import { classIcon } from '../../selector/entities/class';

const ICONS = { race: 'originSpecies', feat: 'originFeat', item: 'itemWondrous', unassigned: 'itemAll' };

export const ALL = 'all';

/** O emblema de uma origem de magia. */
export function originIcon(origin) {
  return origin.kind === 'class' ? classIcon(origin.classId ?? String(origin.key).replace(/^class:/, '')) : ICONS[origin.kind] ?? 'originClass';
}

/** O bloco de uma classe na faixa da vista "All". */
export function originTile({ origin, name }, onOpen) {
  const { saveDc: dc, attackBonus: atk } = origin;
  return {
    key: origin.key,
    value: [dc != null ? `DC ${dc}` : null, atk != null ? (atk >= 0 ? `+${atk}` : `${atk}`) : null].filter(Boolean).join(' · '),
    label: name,
    title: `Only the ${name} spells`,
    onClick: () => onOpen(origin.key),
  };
}

/** Os botões de origem, com o "All" primeiro. */
export function originTabs(origins) {
  return [{ id: ALL, label: 'All', icon: 'itemAll' }, ...origins.map((o) => ({ id: o.key, label: o.label, icon: originIcon(o) }))];
}

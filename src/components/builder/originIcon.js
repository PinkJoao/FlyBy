// =============================================================================
// originIcon: o emblema de uma origem de magia
// =============================================================================
// FUNÇÕES
//   originIcon(origin): o da classe, da espécie, do talento, do item ou da carga.
//   originTabs(origins, counts): os botões de origem, com o "All" primeiro (Spellbook, Spells e Features); com `counts`, o "6/6" das magias em
//     cada classe e a soma no "All". countOf(origins): essa contagem, com o tom e o texto da dica.
//   spreadCells(spread, onClick): os dois números de três ou mais classes, "13 to 17"; tocar diz o de cada uma.
//   originTile(group, onOpen): na vista "All" com números diferentes, o bloco de uma classe (a CD e o ataque dela); tocar abre a classe.
//   ALL: o id do "All".
//
// DECISÕES E ARMADILHAS
//   - O "All" é o que abre: junta tudo para achar sem saber de onde veio. Com uma origem só não há botões.
//   - A contagem fica no botão, e não numa barra por classe: as barras saíam da borda com três classes, e nada avisava. Os
//     botões já rolam, e o "All" soma todas e leva o tom da pior, então o que falta aparece mesmo com o botão da classe fora da tela.
// -----------------------------------------------------------------------------

import { classIcon } from '../../selector/entities/class';
import { spellCount } from '../../engine/spellStats';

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

/** A CD e o ataque de três ou mais classes, do menor ao maior. */
export function spreadCells({ dc, atk }, onClick) {
  const text = ([min, max], sign = '') => (min === max ? `${sign}${min}` : `${sign}${min} to ${sign}${max}`);
  const title = 'The Save DC and the attack of each class';
  return [
    { key: 'dc', value: text(dc), label: 'Save DC', title, onClick },
    { key: 'atk', value: text(atk, '+'), label: 'Attack', title, onClick },
  ];
}

/** A contagem de magias num botão de origem. */
function countOf(origins) {
  const n = spellCount(origins);
  return n ? { tally: { value: n.have, text: `${n.have}/${n.max}`, tone: n.tone }, title: `${n.have} of ${n.max} spells chosen` } : {};
}

/** Os botões de origem, com o "All" primeiro. */
export function originTabs(origins, counts = false) {
  const classes = origins.filter((o) => o.kind === 'class');
  return [
    { id: ALL, label: 'All', icon: 'itemAll', ...(counts ? countOf(classes) : {}) },
    ...origins.map((o) => ({ id: o.key, label: o.label, icon: originIcon(o), ...(counts && o.kind === 'class' ? countOf([o]) : {}) })),
  ];
}

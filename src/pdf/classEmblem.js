// =============================================================================
// classEmblem: o emblema de cada classe na ficha PDF
// =============================================================================
// O QUE FAZ
//   O desenho que o app usa para a classe (iconsData), pronto para o @react-pdf, e o crédito do autor, que a licença CC BY 3.0 pede junto
//   do desenho.
//
// FUNÇÕES
//   keyOf(classId): o id em minúsculas.
//   emblemOf(classId): `{ viewBox, d }`, ou null quando não temos desenho para ela.
//   emblemCredit(classIds): a frase do crédito, ou '' sem emblema.
//
// DECISÕES E ARMADILHAS
//   - SLUG repete os nomes de scripts/gen-icons.js, porque o arquivo gerado guarda o autor pelo nome do desenho e não pelo da classe.
//     classEmblem.test.js acusa a classe sem desenho ou sem autor.
// -----------------------------------------------------------------------------

import { ICONS, ICON_CREDITS } from '../components/common/iconsData';

const SLUG = {
  artificer: 'tinker', barbarian: 'barbarian', bard: 'lyre', cleric: 'holy-symbol', druid: 'oak-leaf', fighter: 'swords-emblem', monk: 'meditation',
  paladin: 'templar-shield', ranger: 'bow-arrow', rogue: 'hooded-assassin', sorcerer: 'fire-ray', warlock: 'warlock-eye', wizard: 'wizard-face',
};

const keyOf = (classId) => String(classId ?? '').toLowerCase();

/** O desenho da classe, ou null. */
export function emblemOf(classId) {
  const key = keyOf(classId);
  if (!SLUG[key]) return null;
  const icon = ICONS[`class${key.charAt(0).toUpperCase()}${key.slice(1)}`];
  const d = icon?.body.match(/ d="([^"]+)"/)?.[1];
  return d ? { viewBox: icon.viewBox, d } : null;
}

/** O crédito dos emblemas que a ficha mostra. */
export function emblemCredit(classIds) {
  const slugs = classIds.filter(emblemOf).map((id) => SLUG[keyOf(id)]);
  const authors = [...new Set(slugs.map((s) => ICON_CREDITS.find((c) => c.icons.includes(s))?.author).filter(Boolean))];
  return authors.length ? `Class emblem by ${authors.join(' and ')}, game-icons.net, CC BY 3.0` : '';
}

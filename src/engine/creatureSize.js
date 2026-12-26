// =============================================================================
// creatureSize: o espaço que cada tamanho de criatura ocupa
// =============================================================================
// O QUE FAZ
//   Os lados do espaço de cada tamanho, em pés, da regra "Creature Size and Space" (XPHB), para o desenho do tamanho real.
//
// FUNÇÕES
//   spaceOf(sizes): { size, feet } do maior dos tamanhos do bloco ("Small or Medium"); null se nenhum é conhecido.
//
// DECISÕES E ARMADILHAS
//   - É o espaço que ela controla na luta, não a altura: o livro não dá a altura de um monstro.
// -----------------------------------------------------------------------------

const FEET = { Tiny: 2.5, Small: 5, Medium: 5, Large: 10, Huge: 15, Gargantuan: 20 };

/** O espaço do maior tamanho da lista. */
export function spaceOf(sizes = []) {
  const known = sizes.filter((s) => FEET[s]).sort((a, b) => FEET[b] - FEET[a]);
  return known.length ? { size: known[0], feet: FEET[known[0]] } : null;
}

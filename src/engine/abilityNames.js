// =============================================================================
// abilityNames: o nome de um atributo, por extenso
// =============================================================================
// O QUE FAZ
//   O texto da tela diz "Dexterity save", e não "DEX save" (DDL-0490): quem está começando não conhece as abreviações, e quase sempre cabe.
//
// FUNÇÕES
//   ABILITY_NAME: o nome por código. abilityName(code): idem, aceitando maiúsculas; o que não for atributo volta como veio.
//
// DECISÕES E ARMADILHAS
//   - Continuam curtos: a tabela de atributos do bloco de um monstro (seis colunas no celular), o PDF, e as notas das features em inglês dos
//     livros. HP, AC e DC são os nomes do jogo, e ficam.
// -----------------------------------------------------------------------------

export const ABILITY_NAME = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };

/** O nome por extenso. */
export function abilityName(code) {
  return ABILITY_NAME[String(code ?? '').toLowerCase()] ?? String(code ?? '');
}

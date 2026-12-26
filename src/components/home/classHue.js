// =============================================================================
// classHue: a cor de cada classe na tela inicial
// =============================================================================
// O QUE FAZ
//   Um matiz por classe, para o cartão do personagem (o fundo, o brilho, o emblema) e o lugar dele na fogueira (DDL-0480).
//
// FUNÇÕES
//   hueOf(classId): o matiz de uma classe (o brasão da aba Class).
//   classHue(character): o matiz (0 a 360) da primeira classe; sem classe, ou de uma que não conhecemos, o do app.
//
// DECISÕES E ARMADILHAS
//   - Só decora: nenhum texto depende da cor, e a classe está sempre escrita. A saturação e a luz são de cada tema, no CSS.
// -----------------------------------------------------------------------------

const HUES = {
  artificer: 28, barbarian: 6, bard: 322, cleric: 46, druid: 104, fighter: 18, monk: 186,
  paladin: 54, ranger: 146, rogue: 232, sorcerer: 348, warlock: 284, wizard: 212,
};
const APP = 270;

/** O matiz de uma classe. */
export function hueOf(classId) {
  return HUES[classId] ?? APP;
}

/** O matiz da primeira classe. */
export function classHue(character) {
  return hueOf(character?.classes?.[0]?.classId);
}

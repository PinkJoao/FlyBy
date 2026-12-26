// =============================================================================
// creatureHue: a cor de cada tipo de criatura
// =============================================================================
// O QUE FAZ
//   Um matiz por tipo, para a paisagem e a borda do retrato na ficha do monstro (DDL-0484), como o classHue na do personagem.
//
// FUNÇÕES
//   creatureHue(type): o matiz (0 a 360) do tipo ("swarm of Tiny beasts" é beast); sem tipo conhecido, o do app.
//
// DECISÕES E ARMADILHAS
//   - Só decora: o tipo está sempre escrito na linha do bloco.
// -----------------------------------------------------------------------------

const HUES = {
  aberration: 292, beast: 96, celestial: 48, construct: 206, dragon: 8, elemental: 24, fey: 164,
  fiend: 352, giant: 32, humanoid: 224, monstrosity: 262, ooze: 76, plant: 128, undead: 184,
};
const APP = 270;

/** O matiz de um tipo de criatura. */
export function creatureHue(type) {
  const s = String(type ?? '').toLowerCase();
  return HUES[Object.keys(HUES).find((k) => s.includes(k))] ?? APP;
}

// =============================================================================
// labels: os rótulos de UI de habilidades e perícias
// =============================================================================
// O QUE FAZ
//   Separados da lógica: um tradutor só troca estes mapas. As chaves (str, acr) são
//   estáveis; os valores são o que aparece na tela.
// -----------------------------------------------------------------------------

export const ABILITY_SHORT = {
  str: 'Str', dex: 'Dex', con: 'Con', int: 'Int', wis: 'Wis', cha: 'Cha',
};

export const ABILITY_FULL = {
  str: 'Strength', dex: 'Dexterity', con: 'Constitution',
  int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma',
};

export { SKILL_NAME as SKILL_LABEL } from '../../engine/proficiency';

/** Os deslocamentos. */
export const SPEED_LABEL = { walk: 'Walk', fly: 'Fly', swim: 'Swim', climb: 'Climb', burrow: 'Burrow' };

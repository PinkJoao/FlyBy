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

/** As tendências, pelo código. */
export const ALIGNMENT_LABEL = {
  LG: 'Lawful Good', NG: 'Neutral Good', CG: 'Chaotic Good',
  LN: 'Lawful Neutral', N: 'True Neutral', CN: 'Chaotic Neutral',
  LE: 'Lawful Evil', NE: 'Neutral Evil', CE: 'Chaotic Evil',
};

// =============================================================================
// actionIcon: o ícone de cada ação básica do jogo
// =============================================================================
// O QUE FAZ
//   O nome do ícone (common/Icon) que o card e a janela de uma ação mostram.
//
// FUNÇÕES
//   actionIcon(name): o ícone de uma ação; o d20 para a que não está aqui.
//
// DECISÕES E ARMADILHAS
//   - As que o app já desenha em outro lugar usam o mesmo desenho: o Dash do deslocamento, o escudo da CA, a concentração.
//   - Duas espadas só no Two-Weapon Fighting: o Attack é uma.
// -----------------------------------------------------------------------------

const ICON = {
  Attack: 'actAttack',
  Dash: 'dash',
  Disengage: 'actDisengage',
  Dodge: 'actDodge',
  Help: 'actHelp',
  Hide: 'actHide',
  Influence: 'featTalk',
  Magic: 'itemWand',
  Ready: 'actReady',
  Search: 'actSearch',
  Study: 'actStudy',
  Utilize: 'itemGear',
  'Opportunity Attack': 'actOpportunity',
  'Two-Weapon Fighting': 'itemWeapon',
  'Escape a Grapple': 'actEscape',
  'Don or Doff a Shield': 'armorClass',
  'End Concentration': 'concentration',
  'Improvising an Action': 'actImprovise',
};

/** O ícone de uma ação básica. */
export const actionIcon = (name) => ICON[name] ?? 'dice';

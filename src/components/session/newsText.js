// =============================================================================
// newsText: uma notícia da mesa numa frase
// =============================================================================
// FUNÇÕES
//   newsText({ who, text, label, total, what }): "Aria hits Ogre 1", "Bram Mace 17 to hit".
// -----------------------------------------------------------------------------

export const newsText = (x) => `${x.who} ${x.text ?? x.label}${x.total != null ? ` ${x.total}` : ''}${x.what ? ` ${x.what}` : ''}`;

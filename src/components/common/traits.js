// =============================================================================
// traits: os quatro traços de personalidade
// =============================================================================
// O QUE FAZ
//   A lista dos campos, com o nome, o ícone e a pergunta de quando estão vazios, e a leitura das frases de um campo.
//
// FUNÇÕES
//   TRAITS: [{ key, label, icon, placeholder }]. linesOf(value): as frases escritas, uma por linha.
// -----------------------------------------------------------------------------

export const TRAITS = [
  { key: 'personality', label: 'Personality Traits', icon: 'traitPersonality', placeholder: 'How do they behave? Habits, quirks, the way they talk.' },
  { key: 'ideals', label: 'Ideals', icon: 'traitIdeals', placeholder: 'What do they believe in, or strive for?' },
  { key: 'bonds', label: 'Bonds', icon: 'traitBonds', placeholder: 'Who or what do they care about most?' },
  { key: 'flaws', label: 'Flaws', icon: 'traitFlaws', placeholder: 'What weakness, fear or vice could bring them down?' },
];

/** As frases escritas de um campo. */
export function linesOf(value) {
  return String(value ?? '').split('\n').map((t) => t.trim()).filter(Boolean);
}

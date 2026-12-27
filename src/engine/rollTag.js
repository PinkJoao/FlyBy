// =============================================================================
// rollTag: o que uma marcação de dado do 5etools mostra ao leitor
// =============================================================================
// O QUE FAZ
//   A mesma leitura das marcações de dado para a tela, o PDF e as frases curtas das listas, que antes liam cada um do
//   seu jeito.
//
// FUNÇÕES
//   rollText(tag, content): o texto da marcação, ou null quando ela não é de dado.
//   shownOf(tag, content): o que qualquer marcação mostra. withoutTags(text): o texto sem as marcações, das de dentro para
//     as de fora (as frases curtas e o texto que vai para o Foundry).
//
// DECISÕES E ARMADILHAS
//   - `{@scaledamage 8d6|3-9|1d6}` é o dado base, os círculos e o que SOMA por círculo: o leitor vê o terceiro. A tela
//     mostrava o primeiro, e a Fireball dizia que o dano aumenta "8d6" por círculo. O quarto trecho ("psi") é o modo, e o
//     quinto, quando existe, o texto pronto.
//   - Em `{@dice a|b|c}` e `{@damage a|b}` o segundo trecho é o texto pronto ("2d6 + 3" no lugar de uma conta com o círculo
//     da invocação), e o terceiro só dá nome à rolagem.
//   - O texto do Foundry pegava sempre o primeiro trecho: saía "8d6 for each spell slot level", "a 15 Strength check" sem o
//     DC e "Sphere [Area of Effect]".
//   - `{@chance 25}` é "25 percent", como no livro.
// -----------------------------------------------------------------------------

/** O texto que uma marcação de dado mostra, ou null quando ela não é de dado. */
export function rollText(tag, content) {
  const parts = String(content ?? '').split('|').map((p) => p.trim());
  if (tag === 'scaledice' || tag === 'scaledamage') return parts[4] || parts[2] || parts[0];
  if (tag === 'dice' || tag === 'damage') return parts[1] || parts[0];
  if (tag === 'chance') return parts[1] || `${parts[0]} percent`;
  return null;
}

const TAG = /[{]@(\w+) ([^{}]*)[}]/;

/** O que uma marcação mostra ao leitor. */
export function shownOf(tag, content) {
  const roll = rollText(tag, content);
  if (roll != null) return roll;
  const parts = content.split('|');
  if (tag === 'dc') return `DC ${parts[0]}`;
  if (tag === 'hit') return `${Number(parts[0]) >= 0 ? '+' : ''}${Number(parts[0])}`;
  if (tag === 'filter' || tag === 'book' || tag === 'adventure' || tag === 'link') return parts[0];
  if (tag === 'quickref') return parts[4] || parts[0];
  return parts[2] || parts[0];
}

/** O texto sem as marcações do 5etools, das de dentro para as de fora. */
export function withoutTags(text) {
  let out = String(text ?? '');
  for (let i = 0; i < 400 && TAG.test(out); i++) out = out.replace(TAG, (m, tag, content) => shownOf(tag, content));
  return out;
}

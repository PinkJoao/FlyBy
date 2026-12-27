// =============================================================================
// plainWindow: a janela de leitura de quem não tem números
// =============================================================================
// O QUE FAZ
//   Feats, invocações, condições, backgrounds, línguas, ferramentas e o que mais for só texto: o que é, os fatos à vista (o pré-requisito, o bônus de
//   atributo), a regra inteira e a fonte, na mesma ordem das magias e dos itens.
//
// FUNÇÕES
//   plainWindow(lineOf, shown): a função `window` de uma entity. `lineOf(raw)` é a linha do que a coisa é, e `shown` os rótulos do meta já ditos nela.
//
// DECISÕES E ARMADILHAS
//   - `factsFirst`: aqui o fato vem antes da regra, porque é ele que diz se dá para escolher.
// -----------------------------------------------------------------------------

/** A função `window` de uma entity só de texto. */
export function plainWindow(lineOf = null, shown = []) {
  return (raw) => {
    const text = lineOf?.(raw) ?? null;
    return { line: text ? [{ text }] : [], shown: text ? shown : [], factsFirst: true };
  };
}

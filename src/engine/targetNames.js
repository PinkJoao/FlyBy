// =============================================================================
// targetNames: vários nomes numa frase curta
// =============================================================================
// O QUE FAZ
//   Junta os nomes de quem foi atingido: "Hobgoblin Captain, Goblin Warrior 1, 2, 3" no lugar de repetir o nome de cada um.
//
// FUNÇÕES
//   namesOf(names): a frase.
//
// DECISÕES E ARMADILHAS
//   - Os números ficam: é por eles que a mesa sabe quais do grupo.
// -----------------------------------------------------------------------------

export function namesOf(names) {
  const groups = [];
  for (const name of names) {
    const [, base, n] = /^(.*\S) (\d+)$/.exec(name) ?? [null, name, null];
    const same = n && groups.find((g) => g.base === base && g.ns.length);
    if (same) same.ns.push(n);
    else groups.push({ base, ns: n ? [n] : [] });
  }
  return groups.map((g) => [g.base, g.ns.join(', ')].filter(Boolean).join(' ')).join(', ');
}

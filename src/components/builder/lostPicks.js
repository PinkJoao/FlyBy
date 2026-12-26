// =============================================================================
// lostPicks: o que saiu da ficha quando a classe desceu de nível (DDL-0486)
// =============================================================================
// O QUE FAZ
//   Compara a entrada de classe de antes com a de depois da limpeza e diz, pelo nome, a subclasse e as escolhas que saíram.
//
// FUNÇÕES
//   nameOf(value): o nome de uma escolha.
//   lostPicks(before, after): os nomes, sem repetir.
//
// DECISÕES E ARMADILHAS
//   - A limpeza continua no Builder.setClasses (cleanupClassEntry): aqui só se lê a diferença, para o aviso.
//   - A sub-escolha de um talento ou invocação que saiu vai junto dele: só o nome dele aparece.
// -----------------------------------------------------------------------------

import { ABILITY_FULL, SKILL_LABEL } from './labels';

const nameOf = (value) => {
  const name = String(value).split('|')[0].split('#')[0];
  return SKILL_LABEL[name] ?? ABILITY_FULL[name] ?? name;
};

/** Os nomes do que saiu. */
export function lostPicks(before, after) {
  const out = new Set();
  if (before?.subclassId && !after?.subclassId) out.add(before.subclassId);
  for (const [id, entry] of Object.entries(before?.choices ?? {})) {
    const left = [...(after?.choices?.[id]?.picks ?? [])];
    for (const pick of entry?.picks ?? []) {
      const at = left.indexOf(pick);
      if (at >= 0) left.splice(at, 1);
      else out.add(nameOf(pick));
    }
  }
  return [...out];
}

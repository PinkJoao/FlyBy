// =============================================================================
// saveFile: um arquivo JSON do app para o aparelho, e de volta
// =============================================================================
// O QUE FAZ
//   O download de todo arquivo que o FlyBy escreve em JSON: o ator do Foundry, a aventura, a campanha e o arquivo de várias coisas.
//
// FUNÇÕES
//   saveJson(file, name, { compact }): baixa o arquivo; `compact` sem espaços, para os que levam muitas imagens.
//   readJson(file): o conteúdo de um arquivo escolhido, ou null se não é JSON.
// -----------------------------------------------------------------------------

/** Baixa um arquivo JSON. */
export function saveJson(file, name, { compact = false } = {}) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, compact ? 0 : 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** O conteúdo de um arquivo JSON, ou null. */
export async function readJson(file) {
  try {
    return JSON.parse(await file.text());
  } catch {
    return null;
  }
}

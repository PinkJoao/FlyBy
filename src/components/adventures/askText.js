// =============================================================================
// askText: pergunta um texto curto ao mestre
// =============================================================================
// O QUE FAZ
//   O diálogo de um campo só, para dar nome a campanhas, aventuras, cenas e NPCs.
//
// FUNÇÕES
//   askText(title, label, current): o texto sem espaços nas pontas, ou null se a pessoa desistiu.
// -----------------------------------------------------------------------------

import { ask } from '../common/dialog';

/** Pergunta um texto; devolve o texto, ou null se cancelou. */
export async function askText(title, label, current = '') {
  const res = await ask({
    title,
    fields: [{ type: 'text', name: 'value', label, default: current }],
    actions: [
      { label: 'Cancel', value: null },
      { label: 'Save', value: 'ok', tone: 'primary' },
    ],
    dismissValue: null,
  });
  if (!res || res.action !== 'ok') return null;
  return (res.values.value ?? '').trim();
}

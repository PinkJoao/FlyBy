// =============================================================================
// copyOut: copiar um convite
// =============================================================================
// O QUE FAZ
//   Copia o link ou o código da sessão e avisa; onde o navegador não deixa, mostra o texto para copiar à mão.
//
// FUNÇÕES
//   copyOut(text, what): `what` é o nome do que se copia ("Invite link").
// -----------------------------------------------------------------------------

import { alert } from '../common/dialog';
import { copyText, notify } from '../common/notify';

/** Copia um texto, ou o mostra. */
export async function copyOut(text, what) {
  if (await copyText(text)) notify(`${what} copied`);
  else await alert({ title: `${what} not copied`, message: `Select it here and copy it:\n\n${text}` });
}

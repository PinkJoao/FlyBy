// =============================================================================
// copyOut: copiar ou mandar um convite
// =============================================================================
// O QUE FAZ
//   Copia o link ou o código da sessão e avisa; onde o navegador não deixa, mostra o texto para copiar à mão.
//
// FUNÇÕES
//   copyOut(text, what): `what` é o nome do que se copia ("Invite link").
//   canSend(): este aparelho tem o "compartilhar" do sistema? sendOut(text, what): abre-o com um link ou um texto; sem ele, copia.
//
// DECISÕES E ARMADILHAS
//   - Só em tela de toque: no computador o "compartilhar" do Windows oferece quase nada, e colar na conversa é mais curto.
//   - Quem fecha a janela do sistema sem escolher não fez nada de errado: nenhum aviso.
// -----------------------------------------------------------------------------

import { alert } from '../common/dialog';
import { copyText, notify } from '../common/notify';

/** Copia um texto, ou o mostra. */
export async function copyOut(text, what) {
  if (await copyText(text)) notify(`${what} copied`);
  else await alert({ title: `${what} not copied`, message: `Select it here and copy it:\n\n${text}` });
}

/** Este aparelho tem o "compartilhar" do sistema? */
export const canSend = () => !!navigator.share && matchMedia('(pointer: coarse)').matches;

/** Manda um texto pelo aplicativo que a pessoa escolher. */
export async function sendOut(text, what) {
  try {
    await navigator.share(text.startsWith('http') ? { url: text } : { text });
  } catch (e) {
    if (e?.name !== 'AbortError') await copyOut(text, what);
  }
}

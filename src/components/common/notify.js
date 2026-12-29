// =============================================================================
// notify: avisar no pé da tela que algo deu certo
// =============================================================================
// O QUE FAZ
//   O atalho do aviso curto e o copiar que o usa.
//
// FUNÇÕES
//   notify(text): mostra o aviso por alguns segundos.
//   copyText(text): copia; devolve se conseguiu.
//
// DECISÕES E ARMADILHAS
//   - Só para o que DEU CERTO e não pede nada: um erro, uma escolha ou um texto que a pessoa precisa ler fica numa janela
//     (dialog.js), porque o aviso some sozinho.
//   - Fora de https o navegador não tem `navigator.clipboard`, e a leitura dele quebrava em vez de falhar: por isso o copyText.
// -----------------------------------------------------------------------------

import useNoticeStore from '../../store/noticeStore';

/** Mostra um aviso no pé da tela. */
export function notify(text, more) {
  useNoticeStore.getState().show(text, more);
}

/**
 * Copia um texto.
 * @returns {Promise<boolean>} se foi copiado
 */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

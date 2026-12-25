// =============================================================================
// waiting: rodar um trabalho com a espera à vista
// =============================================================================
// O QUE FAZ
//   O que é comum a quem mostra que está trabalhando (DDL-0429): dar tempo de o anel aparecer ANTES de o trabalho começar, e
//   não tirá-lo num relance. O botão (Button `busy`) e o item de menu (MenuList `busyLabel`) mostram neles mesmos; um
//   trabalho sem botão na tela, como o arquivo que acabou de ser escolhido, abre uma janela.
//
// FUNÇÕES
//   sleep(ms): uma pausa.
//   runShown(run): roda depois de a tela pintar e devolve o resultado depois de MIN_SHOWN, também quando falha.
//   withWaiting(title, run): o mesmo, com uma janela sem botões que fecha no fim.
//
// DECISÕES E ARMADILHAS
//   - Montar o PDF, exportar e importar ocupam a thread principal: sem a pausa de PAINT o anel só apareceria no fim.
//   - A falha sobe para quem chamou, com a janela já fechada: o aviso do erro nasce sozinho na tela.
// -----------------------------------------------------------------------------

import useDialogStore from '../../store/dialogStore';
import { MIN_SHOWN } from '../../hooks/useWaiting';

const PAINT = 60;

/** Uma pausa. */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Roda `run` com a espera já pintada e à vista pelo tempo mínimo. */
export async function runShown(run) {
  const start = Date.now();
  await sleep(PAINT);
  try {
    return await run();
  } finally {
    await sleep(Math.max(0, start + MIN_SHOWN - Date.now()));
  }
}

/** Roda `run` com uma janela de espera aberta. */
export async function withWaiting(title, run) {
  const store = useDialogStore.getState();
  store.open({ variant: 'alert', title, waiting: true, actions: [], dismissable: false });
  const { id } = useDialogStore.getState().dialogs.at(-1);
  try {
    return await runShown(run);
  } finally {
    useDialogStore.getState().resolve(id);
  }
}

// =============================================================================
// numberDialog: abre um painel numa janela pequena, e a janela de um número da ficha
// =============================================================================
// O QUE FAZ
//   A janela no centro, com X, que resolve com o que o painel fechar.
//
// FUNÇÕES
//   openPanel(title, content, maxWidth): abre um painel num diálogo; resolve com o que ele fechar, ou null.
//   askNumber(title, { rows, note, acts }): um número da ficha (NumberPanel).
//
// DECISÕES E ARMADILHAS
//   - Arquivo à parte por causa do react-refresh, e fora do adventures/: a ficha do personagem não carrega as telas do mestre.
// -----------------------------------------------------------------------------

import useDialogStore from '../../store/dialogStore';
import NumberPanel from './NumberPanel';

/** Abre um painel num diálogo; resolve com o que o painel fechar, ou null. */
export function openPanel(title, content, maxWidth = 440) {
  return useDialogStore.getState().open({
    variant: 'menu',
    title,
    message: content,
    dismissable: true,
    showClose: true,
    dismissValue: null,
    maxWidth,
  });
}

/** Um número da ficha, de onde ele vem e o que se faz com ele. */
export function askNumber(title, props) {
  return openPanel(title, <NumberPanel {...props} />);
}

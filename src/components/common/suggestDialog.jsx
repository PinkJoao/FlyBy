// =============================================================================
// suggestDialog: abre a janela das cartas de sugestão
// =============================================================================
// O QUE FAZ
//   A janela no centro, com X, que resolve com a frase escolhida.
//
// FUNÇÕES
//   showSuggestCards(props): `label`, `icon` e `draw(seen)`; resolve com o texto, ou null.
//
// DECISÕES E ARMADILHAS
//   - Arquivo à parte por causa do react-refresh.
// -----------------------------------------------------------------------------

import useDialogStore from '../../store/dialogStore';
import SuggestCards from './SuggestCards';

/** Abre as cartas; resolve com a frase escolhida, ou null. */
export function showSuggestCards({ label, ...props }) {
  return useDialogStore.getState().open({
    variant: 'menu',
    title: label,
    message: <SuggestCards {...props} />,
    dismissable: true,
    showClose: true,
    dismissValue: null,
    maxWidth: 800,
  });
}

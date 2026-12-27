// =============================================================================
// openClassHelp: abre a janela das três perguntas (ClassHelp)
// =============================================================================
// FUNÇÕES
//   openClassHelp({ db, onFits }): a janela.
// -----------------------------------------------------------------------------

import { menu } from '../common/dialog';
import ClassHelp from './ClassHelp';

/** Abre as perguntas. */
export function openClassHelp(props) {
  return menu({ title: 'Not sure what to play?', maxWidth: 480, content: <ClassHelp {...props} /> });
}

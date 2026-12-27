// =============================================================================
// openStopHelp: abre a janela do "?" de uma parada do guia
// =============================================================================
// O QUE FAZ
//   Põe o StopHelp numa janela com a pergunta da parada no título.
//
// FUNÇÕES
//   openStopHelp({ title, what, rule, classId, pick }): abre.
// -----------------------------------------------------------------------------

import { menu } from '../common/dialog';
import StopHelp from './StopHelp';

/** Abre a ajuda. */
export function openStopHelp({ title, ...props }) {
  return menu({ title, maxWidth: 440, content: <StopHelp {...props} /> });
}

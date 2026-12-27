// =============================================================================
// lessonDialog: abrir "How a session works"
// =============================================================================
// O QUE FAZ
//   Abre o SessionLesson na janela comum do app, de qualquer lugar (a janela Session, a entrada, a mesa, o Help).
//
// FUNÇÕES
//   openLesson(side): abre no lado 'player' ou 'dm'.
// -----------------------------------------------------------------------------

import { menu } from '../common/dialog';
import SessionLesson from './SessionLesson';

/** Abre o tutorial da sessão. */
export function openLesson(side = 'player') {
  return menu({ title: 'How a session works', maxWidth: 440, content: <SessionLesson side={side} /> });
}

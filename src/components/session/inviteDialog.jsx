// =============================================================================
// inviteDialog: abrir a janela "Invite players"
// =============================================================================
// O QUE FAZ
//   Abre o InvitePanel na janela comum do app.
//
// FUNÇÕES
//   showInvite(): abre a janela.
// -----------------------------------------------------------------------------

import { menu } from '../common/dialog';
import InvitePanel from './InvitePanel';

/** Abre a janela do convite. */
export function showInvite() {
  return menu({ title: 'Invite players', maxWidth: 480, content: <InvitePanel /> });
}

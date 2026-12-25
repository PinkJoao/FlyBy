// =============================================================================
// inviteDialog: abrir a janela "Invite players"
// =============================================================================
// O QUE FAZ
//   Abre o InvitePanel na janela comum do app.
//
// FUNÇÕES
//   showInvite(): abre a janela.
//   showCampaignCode(campaignId): só o QR da campanha, com a sessão fechada.
// -----------------------------------------------------------------------------

import { menu } from '../common/dialog';
import CampaignCode from './CampaignCode';
import InvitePanel from './InvitePanel';

/** Abre a janela do convite. */
export function showInvite() {
  return menu({ title: 'Invite players', maxWidth: 480, content: <InvitePanel /> });
}

/** Abre o QR da campanha. */
export function showCampaignCode(campaignId) {
  return menu({ title: 'QR code of the campaign', maxWidth: 480, content: <CampaignCode campaignId={campaignId} /> });
}

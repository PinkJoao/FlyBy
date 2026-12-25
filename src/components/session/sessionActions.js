// =============================================================================
// sessionActions: começar, encerrar e sair da sessão, com as perguntas de cada um
// =============================================================================
// O QUE FAZ
//   O que o cartão e a janela da mesa, a tira da ficha e a janela Session do menu fazem do mesmo jeito (DDL-0464).
//
// FUNÇÕES
//   beginSession(campaignId, show): começa a sessão e mostra o QR (`show` falso: a janela dele já está aberta).
//   askEndSession(): encerra para todos, perguntando antes.
//   askLeave(guest): o jogador sai; pergunta só quando ele está dentro.
// -----------------------------------------------------------------------------

import { endHost, isOver, leaveSession, startHost } from '../../store/sessionStore';
import { confirm } from '../common/dialog';
import { earlyLine } from './guestStatus';
import { openTable } from './tableDialog';

/** Começa a sessão e mostra o QR. */
export async function beginSession(campaignId, show = true) {
  await startHost(campaignId);
  if (show) openTable(campaignId);
}

/** Encerra a sessão, perguntando antes. */
export async function askEndSession() {
  if (await confirm({ title: 'End the session?', message: 'Every player is disconnected. The same QR code works next time.', confirmLabel: 'End session' })) endHost();
}

/** Sai da sessão, perguntando só a quem está dentro. */
export async function askLeave(guest) {
  const inside = !isOver(guest.status) && !earlyLine(guest);
  if (!inside || (await confirm({ title: 'Leave the session?', message: 'The DM stops seeing your hit points and AC. While the session is on, this sheet has a Join button.', confirmLabel: 'Leave' }))) leaveSession();
}

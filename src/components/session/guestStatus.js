// =============================================================================
// guestStatus: o que dizer de cada estado da sessão no aparelho do jogador
// =============================================================================
// O QUE FAZ
//   As frases da tira da ficha (GuestStrip) e da janela Session do menu, num lugar só.
//
// FUNÇÕES
//   earlyLine(guest): a frase de antes de entrar, ou undefined.
//   statusLine(guest): a frase de qualquer estado; `on` diz só em qual sessão se está.
// -----------------------------------------------------------------------------

/** O que se diz antes de entrar, por estado. */
const EARLY = {
  starting: (name) => `Joining ${name}`,
  linking: (name) => `Joining ${name}`,
  waiting: (name) => `Waiting for the DM of ${name}`,
  closed: (name) => `The DM has not started yet. You join ${name} as soon as they do.`,
  failed: () => 'The devices did not find each other. Check that both are on the same Wi-Fi.',
  offline: () => 'The request did not go out. Check your internet connection.',
};

const OVER = {
  ended: 'The DM ended the session.',
  refused: 'The DM did not let this character back in.',
  expired: 'The DM changed the QR code. Ask for the new one.',
  removed: 'The DM removed this character from the campaign.',
};

/** A frase de antes de entrar. */
export const earlyLine = ({ status, adventure }) => EARLY[status]?.(adventure);

/** A frase do estado de agora. */
export function statusLine(guest) {
  if (guest.status === 'on') return `In session: ${guest.adventure}`;
  return OVER[guest.status] ?? earlyLine(guest) ?? (guest.fresh ? 'Connection lost. Ask the DM for a new code.' : 'Reconnecting. Keep playing: nothing is lost.');
}

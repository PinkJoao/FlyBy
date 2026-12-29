// =============================================================================
// showPlayers: "Show to the players" de qualquer imagem
// =============================================================================
// FUNÇÕES
//   showPlayers(src): manda a imagem à mesa, onde ela cai no chat de todos, e diz se foi.
// -----------------------------------------------------------------------------

import { sendPicture } from '../../store/sessionStore';
import { notify } from './notify';

export async function showPlayers(src) {
  notify((await sendPicture('host', { src })) ? 'The players can see it' : 'This picture cannot be sent');
}

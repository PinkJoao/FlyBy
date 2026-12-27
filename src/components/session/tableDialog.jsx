// =============================================================================
// tableDialog: abrir a janela da mesa
// =============================================================================
// O QUE FAZ
//   Abre o TablePanel na janela comum do app, uma vez só.
//
// FUNÇÕES
//   openTable(campaignId): abre a janela.
// -----------------------------------------------------------------------------

import { closeAll, menu } from '../common/dialog';
import TablePanel from './TablePanel';

let shown = false;

/** Abre a janela da mesa. */
export async function openTable(campaignId) {
  if (shown) return;
  shown = true;
  await menu({ title: 'Join the table', maxWidth: 480, content: <TablePanel campaignId={campaignId} onFull={closeAll} /> });
  shown = false;
}

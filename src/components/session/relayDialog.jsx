// =============================================================================
// relayDialog: abrir o intermediário da mesa
// =============================================================================
// O QUE FAZ
//   Abre o RelayPanel na janela comum do app.
//
// FUNÇÕES
//   openRelay(): a janela.
// -----------------------------------------------------------------------------

import { menu } from '../common/dialog';
import RelayPanel from './RelayPanel';

/** Abre o intermediário da mesa. */
export const openRelay = () => menu({ title: 'Relay for hard networks', maxWidth: 480, content: <RelayPanel /> });

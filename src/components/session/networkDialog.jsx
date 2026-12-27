// =============================================================================
// networkDialog: abrir "Check my network"
// =============================================================================
// O QUE FAZ
//   Abre o NetworkCheck na janela comum do app, de qualquer lugar (Settings, a entrada, a mesa).
//
// FUNÇÕES
//   openNetworkCheck(): a janela, já medindo.
// -----------------------------------------------------------------------------

import { menu } from '../common/dialog';
import NetworkCheck from './NetworkCheck';

/** Abre a conferência da rede. */
export const openNetworkCheck = () => menu({ title: 'Check my network', maxWidth: 440, content: <NetworkCheck /> });

// =============================================================================
// pdfExportDialog: abre as opções da ficha PDF num diálogo
// =============================================================================
// O QUE FAZ
//   O atalho que a Home e o Builder chamam no "Export PDF": o painel de opções
//   (PdfExportPanel) dentro de um menu() do diálogo. O painel gera a ficha e mostra que
//   está trabalhando (DDL-0429). Arquivo à parte por causa do react-refresh (um arquivo
//   de componentes não exporta funções).
//
// FUNÇÕES
//   showPdfExport(onExport): abre o painel; onExport recebe as opções e gera a ficha.
// -----------------------------------------------------------------------------

import { menu } from './dialog';
import PdfExportPanel from './PdfExportPanel';

/** Abre o painel num diálogo; `onExport` recebe as opções escolhidas. */
export function showPdfExport(onExport) {
  return menu({
    title: 'Export PDF',
    maxWidth: 520,
    content: <PdfExportPanel onExport={onExport} />,
  });
}

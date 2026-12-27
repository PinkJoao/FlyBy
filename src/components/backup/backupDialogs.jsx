// =============================================================================
// backupDialogs: abrir Export e Import
// =============================================================================
// O QUE FAZ
//   As duas janelas do arquivo do FlyBy, de qualquer lugar.
//
// FUNÇÕES
//   openExport(): a janela Export. openImport(items, bad): a Import, já sabendo o que está neste aparelho.
// -----------------------------------------------------------------------------

import { clashOf } from '../../data/backupRepo';
import { sameSource } from '../../data/dataSource';
import { menu } from '../common/dialog';
import ExportPanel from './ExportPanel';
import ImportPanel from './ImportPanel';

/** A janela Export. */
export const openExport = () => menu({ title: 'Export', maxWidth: 520, content: <ExportPanel /> });

/** A janela Import. */
export async function openImport(items, { bad = [], source = null } = {}) {
  const seen = await Promise.all(items.map(async (x) => ({ ...x, clash: x.key === 'settings:source' ? (sameSource(source, x.data.value) ? 'same' : null) : await clashOf(x) })));
  return menu({ title: 'Import', maxWidth: 520, content: <ImportPanel items={seen} bad={bad} /> });
}

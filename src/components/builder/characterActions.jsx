// =============================================================================
// characterActions: o que se faz com um personagem inteiro
// =============================================================================
// O QUE FAZ
//   Exportar, duplicar e apagar, num lugar só: o menu da ficha e o ⋯ dos cards da lista leem daqui.
//
// FUNÇÕES
//   characterItems(character, db, { own, onCopy, onDelete }): os itens de menu; `own` são os da ficha, entre exportar e duplicar;
//     `onCopy(copia)` e `onDelete()` rodam a seguir (a ficha sai da tela antes de o personagem sumir).
//   exportFoundry(character, db): baixa o ator do Foundry.
//   exportPdf(character, db): a janela do PDF.
//   exportCopy(character): baixa o arquivo do FlyBy, com o histórico de jogo.
//   openExport(character, db): a janela com os três.
//   askDelete(character, onDelete): apaga, perguntando antes.
//
// DECISÕES E ARMADILHAS
//   - O arquivo do FlyBy volta igual; o do Foundry é o formato de troca com outros programas. O PDF é importado dinamicamente, fora do bundle principal.
//   - Apagar o personagem que está numa sessão sai dela antes: senão o aparelho seguiria a responder por ele.
// -----------------------------------------------------------------------------

import { deriveFromDb } from '../../engine/resolve';
import { assembleFoundryActor } from '../../engine/foundryActor';
import { loadFoundryMechanics } from '../../engine/foundryMechanicsData';
import { foundryProblem } from '../../problems';
import { collect } from '../../data/backupRepo';
import { saveJson } from '../../saveFile';
import { backupFile, fileName } from '../../schema/backup';
import { classSummary } from '../../schema/character';
import { portraitIcon } from '../common/portraitIcon';
import useCharacterStore from '../../store/characterStore';
import useSessionStore, { leaveSession } from '../../store/sessionStore';
import MenuList from '../common/MenuList';
import { confirm, menu, problem } from '../common/dialog';
import { showPdfExport } from '../common/pdfExportDialog';

/** Baixa o ator do Foundry. */
async function exportFoundry(character, db) {
  await loadFoundryMechanics();
  saveJson(assembleFoundryActor(character, db), `${(character.meta.name || 'character').replace(/[^\w.-]+/g, '_')}.json`);
}

/** Baixa a cópia do FlyBy, com o histórico de jogo. */
async function exportCopy(character) {
  saveJson(backupFile(await collect({ characters: [character.id] })), fileName(character.meta.name || 'Unnamed'), { compact: true });
}

/** Abre a janela do PDF. */
const exportPdf = (character, db) =>
  showPdfExport(async (options) => {
    const { exportCharacterPdf } = await import('../../pdf/exportPdf');
    await exportCharacterPdf(character, deriveFromDb(character, db), db, options);
  }, { name: character.meta?.name, sub: classSummary(character), portrait: character.meta?.portrait ?? null, icon: portraitIcon(character) });

/** Abre a janela com os três formatos. */
const openExport = (character, db) =>
  menu({
    title: 'Export',
    content: (
      <MenuList
        items={[
          { label: 'Export for FlyBy', sub: 'A full copy with the play history, for a backup or another device', busyLabel: 'Creating the file…', onClick: () => exportCopy(character) },
          {
            label: 'Export to Foundry VTT',
            sub: 'Foundry actor JSON. FlyBy imports it back too',
            busyLabel: 'Creating the file…',
            onClick: () => exportFoundry(character, db),
            onProblem: (e) => {
              console.error('Failed to export the character', e);
              problem(foundryProblem(e));
            },
          },
          { label: 'Export PDF', sub: 'Printable character sheet', onClick: () => exportPdf(character, db) },
        ]}
      />
    ),
  });

/** Apaga o personagem, perguntando antes. */
async function askDelete(character, onDelete) {
  const ok = await confirm({
    title: 'Delete character',
    message: `Delete "${character.meta.name || 'Unnamed'}"? This cannot be undone.`,
    confirmLabel: 'Delete',
    danger: true,
  });
  if (!ok) return;
  if (useSessionStore.getState().guest?.characterId === character.id) leaveSession();
  onDelete?.();
  await useCharacterStore.getState().remove(character.id);
}

/** Os itens de menu de um personagem. */
export const characterItems = (character, db, { own = [], onCopy = null, onDelete = null } = {}) => [
  { label: 'Export', sub: 'FlyBy, Foundry VTT or PDF', onClick: () => openExport(character, db) },
  ...own,
  { label: 'Duplicate', onClick: async () => onCopy?.(await useCharacterStore.getState().duplicate(character.id)) },
  { label: 'Delete character', danger: true, onClick: () => askDelete(character, onDelete) },
];

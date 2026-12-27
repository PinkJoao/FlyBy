// =============================================================================
// useImport: importar qualquer arquivo que o FlyBy conhece, um ou vários
// =============================================================================
// O QUE FAZ
//   O "Import" da tela inicial e das Settings. Um arquivo só de personagem, de aventura ou de campanha segue o caminho de
//   sempre (useCharacterImport, useAdventureImport) e abre o que chegou; o arquivo de várias coisas, ou vários de uma vez, abre a janela
//   Import para escolher.
//
// FUNÇÕES
//   useImport(): { inputProps, pickFile }: a página monta <input {...inputProps} />, e o item de menu chama pickFile.
// -----------------------------------------------------------------------------

import { useCallback, useRef } from 'react';
import { openImport } from '../components/backup/backupDialogs';
import { problem } from '../components/common/dialog';
import { withWaiting } from '../components/common/waiting';
import { useData } from '../data/dataContext';
import { fileKindOf, importProblem } from '../problems';
import { readJson } from '../saveFile';
import { itemsOf, mergeItems } from '../schema/backup';
import { useBringDm } from './useAdventureImport';
import { useBringCharacter } from './useCharacterImport';

/** O import de tudo. */
export default function useImport() {
  const inputRef = useRef(null);
  const { source } = useData();
  const bringCharacter = useBringCharacter();
  const bringDm = useBringDm();
  const pickFile = useCallback(() => inputRef.current?.click(), []);
  const onChange = async (e) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = '';
    if (!files.length) return;
    const read = async () => Promise.all(files.map(async (f) => ({ name: f.name, raw: await readJson(f) })));
    const all = files.length > 1 ? await withWaiting('Reading the files', read) : await read();
    if (all.length === 1) {
      const kind = fileKindOf(all[0].raw);
      if (kind === 'character') return bringCharacter(all[0].raw);
      if (kind === 'campaign' || kind === 'adventure') return bringDm(all[0].raw);
    }
    const lists = all.map((f) => itemsOf(f.raw));
    if (!lists.some((l) => l.length)) return problem(importProblem(all[0].raw, 'any'));
    return openImport(mergeItems(lists), { bad: all.filter((_, i) => !lists[i].length).map((f) => f.name), source });
  };
  return { inputProps: { ref: inputRef, type: 'file', accept: 'application/json,.json', multiple: true, hidden: true, onChange }, pickFile };
}

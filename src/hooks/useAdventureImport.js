// =============================================================================
// useAdventureImport: o import do arquivo de uma aventura (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Lê um arquivo de aventura do FlyBy (A5, DDL-0366), grava a cópia com ids novos
//   (adventureRepo.importAdventure), recarrega a lista e abre a aventura. No molde do
//   useCharacterImport: o item de menu chama pickFile e a página monta o input.
//
// FUNÇÕES
//   useAdventureImport(): { inputRef, onFileChange, pickFile }.
//   downloadAdventure(id): baixa o arquivo de uma aventura (o "Export" do card); com histórico nas cenas, pergunta se
//     ele vai junto (DDL-0380).
//
// DECISÕES E ARMADILHAS
//   - O import sempre cria uma aventura nova (ids novos): importar o mesmo arquivo duas vezes dá
//     duas cópias, nunca sobrescreve a que o mestre já tem no aparelho.
//   - O arquivo leva as imagens dentro (como texto), então pode ser grande; os jogadores vão só
//     com nome e nível (DDL-0364). O histórico das cenas vai se o mestre quiser (sem ele, uma cópia limpa para
//     outra mesa), e o import o traz para as cenas novas.
// -----------------------------------------------------------------------------

import { useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ask, problem } from '../components/common/dialog';
import { importProblem } from '../problems';
import { withWaiting } from '../components/common/waiting';
import { adventureHasHistory, exportAdventure, importAdventure } from '../data/adventureRepo';
import useAdventureStore from '../store/adventureStore';

/** Baixa o arquivo de uma aventura; com histórico nas cenas, pergunta se ele vai junto. */
export async function downloadAdventure(id) {
  let history = false;
  if (await adventureHasHistory(id)) {
    const choice = await ask({
      title: 'Export adventure',
      message: 'Some scenes have a history (what happened in play). Take it in the file too? Leave it out to share a clean copy of the adventure.',
      actions: [{ label: 'Without it', value: 'no' }, { label: 'With the history', value: 'yes', tone: 'primary' }],
    });
    if (!choice) return;
    history = choice === 'yes';
  }
  const file = await withWaiting('Exporting adventure', () => exportAdventure(id, { history }));
  if (!file) return;
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(file.adventure.name || 'adventure').replace(/[^\w.-]+/g, '_')}.flyby-adventure.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/** O import do arquivo de uma aventura. */
export default function useAdventureImport() {
  const navigate = useNavigate();
  const reload = useAdventureStore((s) => s.load);
  const inputRef = useRef(null);
  const pickFile = useCallback(() => inputRef.current?.click(), []);

  const onFileChange = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      let raw = null;
      try {
        raw = JSON.parse(await file.text());
      } catch {
        raw = null;
      }
      try {
        const adventure = await withWaiting('Importing adventure', async () => {
          const made = await importAdventure(raw);
          await reload();
          return made;
        });
        navigate(`/adventure/${adventure.id}`);
      } catch (err) {
        console.error('Failed to import adventure', err);
        await problem(importProblem(raw, 'adventure', err));
      }
    },
    [navigate, reload],
  );

  return { inputRef, onFileChange, pickFile };
}

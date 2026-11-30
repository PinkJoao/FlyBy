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
//   downloadAdventure(id): baixa o arquivo de uma aventura (o "Export" do card).
//
// DECISÕES E ARMADILHAS
//   - O import sempre cria uma aventura nova (ids novos): importar o mesmo arquivo duas vezes dá
//     duas cópias, nunca sobrescreve a que o mestre já tem no aparelho.
//   - O arquivo leva as imagens dentro (como texto), então pode ser grande; os jogadores vão só
//     com nome e nível (DDL-0364).
// -----------------------------------------------------------------------------

import { useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { alert } from '../components/common/dialog';
import { exportAdventure, importAdventure } from '../data/adventureRepo';
import useAdventureStore from '../store/adventureStore';

/** Baixa o arquivo de uma aventura. */
export async function downloadAdventure(id) {
  const file = await exportAdventure(id);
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
      try {
        const adventure = await importAdventure(JSON.parse(await file.text()));
        await reload();
        navigate(`/adventure/${adventure.id}`);
      } catch (err) {
        console.error('Failed to import adventure', err);
        await alert({ title: 'Import failed', message: 'That file is not a FlyBy adventure file.' });
      }
    },
    [navigate, reload],
  );

  return { inputRef, onFileChange, pickFile };
}

// =============================================================================
// useCharacterImport: o import de um personagem só
// =============================================================================
// O QUE FAZ
//   Recebe o conteúdo de um arquivo de personagem (um ator Foundry em JSON, ou um backup antigo), cria um personagem NOVO e
//   navega até ele. Quem lê o arquivo é o useImport.
//
// FUNÇÕES
//   useBringCharacter(): bringCharacter(raw), que grava, abre e trata o erro.
//   askReplace(existing): pergunta "Replace" ou "Keep both"; devolve a escolha ou null.
//
// DECISÕES E ARMADILHAS
//   - Os AVISOS da conversão (o que o ator trazia e o nosso modelo não guarda)
//     não interrompem o import, mas são mostrados: o jogador não pode descobrir
//     depois que um conteúdo sumiu.
//   - Um arquivo com o id de um personagem que já está neste aparelho (`builderIdOf`, o
//     jogador que subiu de nível) pergunta se substitui: "Replace" mantém o id
//     (as aventuras seguem apontando), "Keep both" cria uma cópia com id novo.
// -----------------------------------------------------------------------------

import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import useCharacterStore from '../store/characterStore';
import { useData } from '../data/dataContext';
import { alert, ask, closeAll, problem } from '../components/common/dialog';
import { importProblem } from '../problems';
import { withWaiting } from '../components/common/waiting';
import { builderIdOf } from '../engine/foundryImport';

/** Pergunta se o arquivo substitui o personagem que já existe. */
async function askReplace(existing) {
  return ask({
    title: 'Character already here',
    message: `"${existing.meta?.name || 'Unnamed'}" is already on this device. Replace it with this file, or keep both?`,
    actions: [
      { label: 'Cancel', value: null },
      { label: 'Keep both', value: 'both' },
      { label: 'Replace', value: 'replace', tone: 'primary' },
    ],
    dismissValue: null,
  });
}

/** O import de um personagem já lido. */
export function useBringCharacter() {
  const navigate = useNavigate();
  const importJson = useCharacterStore((s) => s.importJson);
  const getById = useCharacterStore((s) => s.getById);
  const { db } = useData();
  return useCallback(async (raw) => {
    const existing = getById(builderIdOf(raw));
    let replaceId = null;
    if (existing) {
      const choice = await askReplace(existing);
      if (choice == null) return;
      if (choice === 'replace') replaceId = existing.id;
    }
    try {
      const out = {};
      const imported = await withWaiting('Importing character', () => importJson(raw, db, out, { replaceId }));
      if (out.warnings?.length) {
        await alert({ title: 'Imported with notes', message: out.warnings.join('\n\n') });
      }
      closeAll();
      navigate(`/build/${imported.id}`);
    } catch (err) {
      console.error('Failed to import character', err);
      await problem(importProblem(raw, 'character', err));
    }
  }, [importJson, getById, db, navigate]);
}

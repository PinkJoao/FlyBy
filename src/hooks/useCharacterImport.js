// =============================================================================
// useCharacterImport: o import de personagem, compartilhado pela Home, pelo Builder e pela aventura
// =============================================================================
// O QUE FAZ
//   O import é sempre um ator Foundry em JSON (DDL-0005): cria um personagem NOVO
//   e navega até ele. Ler o arquivo, converter, navegar e tratar o erro vivem aqui
//   para não duplicar entre os menus sanduíche da Home e da ficha.
//
//   Uso:
//     const { inputRef, onFileChange, pickFile } = useCharacterImport();
//     o item de menu chama pickFile, e a página monta
//     <input ref={inputRef} type="file" accept="application/json,.json" hidden
//            onChange={onFileChange} />
//   Com `onImported(character)`, quem chama decide o que fazer depois (a aventura liga
//   o personagem e fica na página) em vez de navegar até a ficha.
//
// FUNÇÕES
//   useCharacterImport(opts): { inputRef, onFileChange, pickFile }.
//   askReplace(existing): pergunta "Replace" ou "Keep both"; devolve a escolha ou null.
//
// DECISÕES E ARMADILHAS
//   - O input é zerado depois de cada leitura, para permitir reimportar o mesmo
//     arquivo.
//   - Os AVISOS da conversão (o que o ator trazia e o nosso modelo não guarda)
//     não interrompem o import, mas são mostrados: o jogador não pode descobrir
//     depois que um conteúdo sumiu (DDL-0080).
//   - Um arquivo com o id de um personagem que já está neste aparelho (`builderIdOf`, o
//     jogador que subiu de nível, DDL-0359) pergunta se substitui: "Replace" mantém o id
//     (as aventuras seguem apontando), "Keep both" cria uma cópia com id novo.
// -----------------------------------------------------------------------------

import { useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import useCharacterStore from '../store/characterStore';
import { useData } from '../data/dataContext';
import { alert, ask } from '../components/common/dialog';
import { builderIdOf } from '../engine/foundryImport';

/** Pergunta se o arquivo substitui o personagem que já existe. */
async function askReplace(existing) {
  return ask({
    title: 'Character already here',
    message: `"${existing.meta?.name || 'Unnamed'}" is already on this device. Replace it with this file (adventures keep it), or keep both?`,
    actions: [
      { label: 'Cancel', value: null },
      { label: 'Keep both', value: 'both' },
      { label: 'Replace', value: 'replace', tone: 'primary' },
    ],
    dismissValue: null,
  });
}

/**
 * O import de personagem.
 * @param {{ onImported?: (character: object) => void }} [opts]
 */
export default function useCharacterImport({ onImported } = {}) {
  const navigate = useNavigate();
  const importJson = useCharacterStore((s) => s.importJson);
  const getById = useCharacterStore((s) => s.getById);
  const { db } = useData();
  const inputRef = useRef(null);

  const pickFile = useCallback(() => inputRef.current?.click(), []);

  const onFileChange = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      let raw;
      try {
        raw = JSON.parse(await file.text());
      } catch {
        raw = null;
      }
      const existing = raw ? getById(builderIdOf(raw)) : null;
      let replaceId = null;
      if (existing) {
        const choice = await askReplace(existing);
        if (choice == null) return;
        if (choice === 'replace') replaceId = existing.id;
      }
      try {
        if (!raw) throw new Error('Not JSON');
        const out = {};
        const imported = await importJson(raw, db, out, { replaceId });
        if (out.warnings?.length) {
          await alert({ title: 'Imported with notes', message: out.warnings.join('\n\n') });
        }
        if (onImported) onImported(imported);
        else navigate(`/build/${imported.id}`);
      } catch (err) {
        console.error('Failed to import character', err);
        await alert({
          title: 'Import failed',
          message:
            'That file could not be imported. Make sure it is a Foundry VTT actor JSON (or one exported from this app).',
        });
      }
    },
    [importJson, getById, db, navigate, onImported],
  );

  return { inputRef, onFileChange, pickFile };
}

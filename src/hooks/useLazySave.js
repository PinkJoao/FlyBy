// =============================================================================
// useLazySave: edita um documento do mestre e grava quando a digitação para
// =============================================================================
// O QUE FAZ
//   A página da campanha e a da aventura editam texto sem botão de salvar: o que muda aparece na hora e vai ao banco 400 ms depois da
//   última tecla, ou ao sair da página.
//
// FUNÇÕES
//   useLazySave(id, stored, { latest, save }): `latest(id)` lê o documento mais novo do store e `save(doc)` grava. Devolve:
//     value: o documento com o que está sendo digitado. update(change): muda campos e agenda. saveNow(change): grava já.
//     forget(): esquece o que esperava (antes de apagar).
//
// DECISÕES E ARMADILHAS
//   - O rascunho guarda SÓ os campos que mudaram, e a gravação junta-os ao documento mais novo do store: com ele inteiro no rascunho,
//     uma mudança feita por outro caminho (a capa, um monstro) enquanto a gravação esperava voltaria atrás.
//   - Gravado, o rascunho sai: guardado até o fim, ele esconderia o que outro caminho muda depois (o jogador que entra na sessão
//     conectada passa a ser do grupo; DDL-0444).
//   - A espera existe porque gravar a cada tecla subiria o documento ao topo da lista e refaria o carimbo a cada letra.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';

const SAVE_DELAY = 400;

/** O documento em edição, com a gravação atrasada. */
export default function useLazySave(id, stored, { latest, save }) {
  const [draft, setDraft] = useState(null);
  const timer = useRef(null);
  const pending = useRef(null);

  useEffect(() => () => {
    clearTimeout(timer.current);
    const now = pending.current && latest(id);
    if (now) save({ ...now, ...pending.current });
    pending.current = null;
  }, [id, latest, save]);

  const update = (change) => {
    const patch = { ...(draft?.id === id ? draft.patch : {}), ...change };
    setDraft({ id, patch });
    pending.current = patch;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      pending.current = null;
      const now = latest(id);
      if (now) save({ ...now, ...patch }).then(() => setDraft((d) => (d?.patch === patch ? null : d)));
    }, SAVE_DELAY);
  };

  const saveNow = (change) => {
    const now = latest(id);
    return now ? save({ ...now, ...change }) : null;
  };

  const forget = () => {
    clearTimeout(timer.current);
    pending.current = null;
  };

  return { value: stored && draft?.id === id ? { ...stored, ...draft.patch } : stored, update, saveNow, forget };
}

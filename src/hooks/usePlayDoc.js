// =============================================================================
// usePlayDoc: o documento de jogo de um personagem, vivo na tela
// =============================================================================
// O QUE FAZ
//   Lê do dono dos documentos (store/liveDocs, tabela `play`) o log de eventos do
//   personagem e expõe o estado no cursor (engine/playState) com as três ações do
//   play mode: gravar um evento, desfazer e refazer. Cada mudança grava no banco,
//   que compacta pela janela do histórico das configurações.
//
// FUNÇÕES
//   usePlayDoc(characterId): { doc, state, record(event), undo(), redo(), clear(),
//     edit(id, make), canUndo, canRedo }. edit troca um evento no lugar e devolve { event, was } (engine/rollEdit). clear() limpa o histórico guardando o estado atual. undo e redo devolvem { event, conflicts }, ou null
//     quando não há o que fazer.
//
// DECISÕES E ARMADILHAS
//   - O documento é um só para o app inteiro (store/liveDocs): dois toques rápidos partem do
//     documento do toque anterior, nunca de um render antigo, e a sessão conectada grava no mesmo.
//   - Operações de PERSONAGEM (inventário, moedas) vão para o personagem pelo
//     characterStore ao gravar, desfazer e refazer (applyCharacterOps); as que
//     conflitam voltam em `conflicts` para a tela avisar, e o cursor anda mesmo
//     assim (pergunta 3).
//   - clear() não mexe no personagem: o que já foi gasto (poção, moedas) fica gasto;
//     só o desfazer acaba.
// -----------------------------------------------------------------------------

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { editInDoc } from '../engine/rollEdit';
import useCharacterStore from '../store/characterStore';
import { playDocs } from '../store/liveDocs';
import {
  currentPlayState, recordEvent, undoEvent, redoEvent, canUndo, canRedo, characterOps, applyCharacterOps, clearPlayHistory,
} from '../engine/playState';

/**
 * O documento de jogo de um personagem, com gravar, desfazer e refazer.
 * @param {string} characterId
 */
export default function usePlayDoc(characterId) {
  const saveCharacter = useCharacterStore((s) => s.save);
  const subscribe = useCallback((fn) => playDocs.subscribe(characterId, fn), [characterId]);
  const doc = useSyncExternalStore(subscribe, () => playDocs.read(characterId));

  const applyToCharacter = (ops, direction) => {
    if (!ops.length) return [];
    const character = useCharacterStore.getState().getById(characterId);
    if (!character) return ops;
    const { character: next, conflicts } = applyCharacterOps(character, ops, direction);
    if (conflicts.length < ops.length) saveCharacter(next);
    return conflicts;
  };

  const record = (event) => {
    const conflicts = applyToCharacter(characterOps(event), 'forward');
    playDocs.change(characterId, (cur) => recordEvent(cur, event), { wait: true });
    return conflicts;
  };

  const move = (step, direction) => {
    const r = playDocs.change(characterId, step);
    return r ? { event: r.event, conflicts: applyToCharacter(characterOps(r.event), direction) } : null;
  };

  const state = useMemo(() => (doc ? currentPlayState(doc) : null), [doc]);

  return {
    doc,
    state,
    record,
    undo: () => move(undoEvent, 'backward'),
    redo: () => move(redoEvent, 'forward'),
    edit: (id, make) => playDocs.change(characterId, (cur) => editInDoc(cur, id, currentPlayState, make)),
    clear: () => {
      playDocs.change(characterId, (cur) => ({ doc: clearPlayHistory(cur) }));
    },
    canUndo: !!doc && canUndo(doc),
    canRedo: !!doc && canRedo(doc),
  };
}

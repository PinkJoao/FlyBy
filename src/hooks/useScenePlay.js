// =============================================================================
// useScenePlay: o documento de jogo de uma cena do mestre, vivo na tela
// =============================================================================
// O QUE FAZ
//   Lê do dono dos documentos (store/liveDocs, tabela `scenePlay`) o log de eventos da cena e expõe o estado no
//   cursor (engine/sceneState) com gravar, desfazer e refazer, como o usePlayDoc do jogador.
//   Sem `sceneId` (a ficha de uma criatura aberta fora de uma cena), o documento vive só na memória.
//
// FUNÇÕES
//   useScenePlay(sceneId): { doc, state, record(event), undo(), redo(), canUndo, canRedo }.
//   looseDocs(): o documento só de memória da criatura fora de uma cena.
//
// DECISÕES E ARMADILHAS
//   - O documento é um só para o app inteiro (store/liveDocs): a cena, o combate e a ficha da criatura leem e gravam
//     o mesmo, e a sessão conectada também.
//   - O evento com `payload.sent` leva os pedidos às fichas dos jogadores ligados ao ser gravado ou refeito, e os tira ao ser desfeito
//     (DDL-0446).
//   - Sem janela de histórico: o log da cena fica inteiro com ela, para a próxima sessão lembrar.
// -----------------------------------------------------------------------------

import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { sendAsks, takeBackAsks } from '../store/sessionStore';
import { createLiveDocs, sceneDocs } from '../store/liveDocs';
import { canRedo, canUndo, recordEvent, redoEvent, undoEvent } from '../engine/playState';
import { createSceneDoc, currentSceneState } from '../engine/sceneState';

const LOOSE = 'loose';

/** Um documento só de memória, para a criatura aberta fora de uma cena. */
function looseDocs() {
  const docs = createLiveDocs();
  docs.put(LOOSE, createSceneDoc(null));
  return docs;
}

/**
 * O documento de jogo de uma cena, com gravar, desfazer e refazer.
 * @param {string|null} sceneId
 */
export default function useScenePlay(sceneId) {
  const [loose] = useState(looseDocs);
  const docs = sceneId ? sceneDocs : loose;
  const id = sceneId || LOOSE;
  const subscribe = useCallback((fn) => docs.subscribe(id, fn), [docs, id]);
  const doc = useSyncExternalStore(subscribe, () => docs.read(id));
  const state = useMemo(() => (doc ? currentSceneState(doc) : null), [doc]);

  return {
    doc,
    state,
    record: (event) => {
      if (!event) return;
      docs.change(id, (cur) => recordEvent(cur, event), { wait: true });
      sendAsks(event.payload?.sent);
    },
    undo: () => takeBackAsks(docs.change(id, undoEvent)?.event.payload?.sent),
    redo: () => sendAsks(docs.change(id, redoEvent)?.event.payload?.sent),
    canUndo: !!doc && canUndo(doc),
    canRedo: !!doc && canRedo(doc),
  };
}

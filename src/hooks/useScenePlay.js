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
//   went(event): o que um evento que passou a valer manda aos jogadores, e o cartão que ele resolve.
//
// DECISÕES E ARMADILHAS
//   - O documento é um só para o app inteiro (store/liveDocs): a cena, o combate e a ficha da criatura leem e gravam
//     o mesmo, e a sessão conectada também.
//   - O evento com `payload.sent` leva os pedidos às fichas dos jogadores ligados ao ser gravado ou refeito, e os tira ao ser desfeito
//     (DDL-0446).
//   - O evento com `payload.item` (o que chegou da ficha de um jogador) tira o cartão dele ao valer e o devolve ao ser desfeito.
//   - Sem janela de histórico: o log da cena fica inteiro com ela, para a próxima sessão lembrar.
// -----------------------------------------------------------------------------

import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { keepAct, sendAsks, shareRoll, takeAct, takeBackAsks } from '../store/sessionStore';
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

/** Um evento que passou a valer: o que ele manda aos jogadores, o cartão que ele resolve, e a rolagem que a mesa vê. */
function went(event) {
  const { sent, item } = event?.payload ?? {};
  sendAsks(sent);
  if (item) takeAct(item);
  shareRoll(event);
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
      went(event);
    },
    undo: () => {
      const event = docs.change(id, undoEvent)?.event;
      const { sent, item } = event?.payload ?? {};
      shareRoll(event, { gone: true });
      takeBackAsks(sent);
      if (item) keepAct(item);
    },
    redo: () => went(docs.change(id, redoEvent)?.event),
    canUndo: !!doc && canUndo(doc),
    canRedo: !!doc && canRedo(doc),
  };
}

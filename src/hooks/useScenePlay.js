// =============================================================================
// useScenePlay: o documento de jogo de uma cena do mestre, vivo na tela
// =============================================================================
// O QUE FAZ
//   Carrega da tabela `scenePlay` (data/adventureRepo) o log de eventos da cena e expõe o estado no
//   cursor (engine/sceneState) com gravar, desfazer e refazer, como o usePlayDoc do jogador.
//   Sem `sceneId` (a ficha de uma criatura aberta fora de uma cena), o documento vive só na memória.
//
// FUNÇÕES
//   useScenePlay(sceneId): { doc, state, record(event), undo(), redo(), canUndo, canRedo }.
//
// DECISÕES E ARMADILHAS
//   - O documento mais recente mora num ref (dois toques rápidos partem do último) e as gravações
//     entram numa fila, na ordem das ações, como no usePlayDoc.
//   - Sem janela de histórico: o log da cena fica inteiro com ela, para a próxima sessão lembrar.
// -----------------------------------------------------------------------------

import { useEffect, useMemo, useRef, useState } from 'react';
import { getScenePlay, saveScenePlay } from '../data/adventureRepo';
import { canRedo, canUndo, recordEvent, redoEvent, undoEvent } from '../engine/playState';
import { createSceneDoc, currentSceneState } from '../engine/sceneState';

/**
 * O documento de jogo de uma cena, com gravar, desfazer e refazer.
 * @param {string|null} sceneId
 */
export default function useScenePlay(sceneId) {
  const [doc, setDoc] = useState(() => (sceneId ? null : createSceneDoc(null)));
  const docRef = useRef(doc);
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    if (!sceneId) return undefined;
    let live = true;
    getScenePlay(sceneId).then((d) => {
      if (!live) return;
      docRef.current = d;
      setDoc(d);
    });
    return () => {
      live = false;
    };
  }, [sceneId]);

  const commit = (next) => {
    docRef.current = next;
    setDoc(next);
    if (sceneId) queue.current = queue.current.then(() => saveScenePlay(next)).catch(() => {});
  };

  const move = (step) => {
    const r = docRef.current ? step(docRef.current) : null;
    if (r) commit(r.doc);
    return r;
  };

  const state = useMemo(() => (doc ? currentSceneState(doc) : null), [doc]);

  return {
    doc,
    state,
    record: (event) => {
      if (event && docRef.current) commit(recordEvent(docRef.current, event).doc);
    },
    undo: () => move(undoEvent),
    redo: () => move(redoEvent),
    canUndo: !!doc && canUndo(doc),
    canRedo: !!doc && canRedo(doc),
  };
}

// =============================================================================
// undoOf: o desfazer e o refazer de um documento de jogo, para os botões
// =============================================================================
// FUNÇÕES
//   undoOf(play): { onUndo, onRedo, canUndo, canRedo, last, next } de um usePlayDoc ou useScenePlay; `last` e `next`, os nomes do que muda.
// -----------------------------------------------------------------------------

export const undoOf = (play) => ({
  onUndo: play.undo,
  onRedo: play.redo,
  canUndo: play.canUndo,
  canRedo: play.canRedo,
  last: play.doc?.events[play.doc.cursor - 1]?.label,
  next: play.doc?.events[play.doc.cursor]?.label,
});

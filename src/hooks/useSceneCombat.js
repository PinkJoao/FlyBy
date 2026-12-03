// =============================================================================
// useSceneCombat: o combate em curso numa cena da aventura (o modo de combate do mestre, DDL-0388)
// =============================================================================
// O QUE FAZ
//   Lê os documentos de jogo das cenas de uma aventura e devolve a cena cujo combate está em curso (a mais recente,
//   se houver mais de uma), para a página da aventura mostrar o pod "Back to combat" que leva à página de combate dela (DDL-0407).
//
// FUNÇÕES
//   useSceneCombat(adventureId): { id, name, round } ou null.
//   lastAt(doc): a hora do último evento valendo de um documento ('' sem evento).
//
// DECISÕES E ARMADILHAS
//   - Só lê ao abrir a página (as cenas não mudam enquanto a aventura está aberta, a não ser em outra aba), como o
//     useNpcCarry.
//   - Sair da cena nunca encerra o combate (K-P3 da proposta): só "End combat" encerra, e o pod some.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { getScenePlay, listScenes } from '../data/adventureRepo';
import { currentSceneState } from '../engine/sceneState';

/** A hora do último evento valendo de um documento ('' sem evento). */
function lastAt(doc) {
  const events = (doc?.events ?? []).slice(0, doc?.cursor ?? 0);
  return events.length ? events[events.length - 1].at ?? '' : '';
}

/**
 * A cena da aventura com o combate em curso.
 * @param {string|undefined} adventureId
 */
export default function useSceneCombat(adventureId) {
  const [found, setFound] = useState(null);
  useEffect(() => {
    if (!adventureId) return undefined;
    let live = true;
    (async () => {
      let best = null;
      for (const scene of await listScenes(adventureId)) {
        const doc = await getScenePlay(scene.id);
        if (!doc?.events?.length) continue;
        const st = currentSceneState(doc);
        if (!st.combat.on) continue;
        const at = lastAt(doc);
        if (!best || best.at < at) best = { id: scene.id, name: scene.name || 'A scene', round: st.combat.round, at };
      }
      if (live) setFound(best);
    })();
    return () => {
      live = false;
    };
  }, [adventureId]);
  return found;
}

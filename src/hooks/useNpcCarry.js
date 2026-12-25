// =============================================================================
// useNpcCarry: o estado de um NPC deixado em outra cena da aventura (o FlyBy do mestre, DDL-0384)
// =============================================================================
// O QUE FAZ
//   O estado de jogo é por cena (cada cena tem o seu documento), mas um NPC é da aventura ou da campanha: o Caetano derrotado
//   na mina não deve voltar com o PV cheio na câmara seguinte. Este hook lê os documentos de jogo das OUTRAS
//   cenas da campanha que têm o NPC no elenco e devolve, por membro, o estado mais recente que não é o
//   descansado (a cena e o membro), para a lista de combatentes oferecer "Carry over".
//
// FUNÇÕES
//   useNpcCarry({ scene, groups }): { [membro]: { scene, state, at } }.
//   lastAt(doc): a hora do último evento valendo (até o cursor) de um documento.
//
// DECISÕES E ARMADILHAS
//   - Só NPCs: um monstro do bestiário em outra cena é outra criatura; o NPC é o mesmo (o membro `n:<npc>#1` é o
//     mesmo em toda cena, sceneGroups).
//   - Nada muda sozinho (liberdade com aviso, §6.4): o mestre toca "Carry over" e o carryOverEvent grava o estado
//     nesta cena, com desfazer. O hook só lê quando a cena abre em Play (as outras cenas não mudam enquanto esta está
//     aberta, a não ser em outra aba).
//   - "Mais recente" é o último evento valendo de cada documento, não a ordem das cenas: o mestre pode jogar fora
//     da ordem.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { campaignScenes, getScenePlay } from '../data/adventureRepo';
import { currentSceneState, isFresh, memberOf } from '../engine/sceneState';

/** A hora do último evento valendo de um documento ('' sem evento). */
export function lastAt(doc) {
  const events = (doc?.events ?? []).slice(0, doc?.cursor ?? 0);
  return events.length ? events[events.length - 1].at ?? '' : '';
}

/**
 * O estado mais recente de cada NPC da cena deixado em outra cena da aventura.
 * @param {{ scene: object|null, groups: object[] }} opts
 */
export default function useNpcCarry({ scene, groups }) {
  const [carry, setCarry] = useState({});
  const members = groups.filter((g) => g.kind === 'npc').flatMap((g) => g.members);
  const key = members.join(',');
  useEffect(() => {
    if (!scene?.adventureId || !key) return undefined;
    let live = true;
    (async () => {
      const wanted = key.split(',');
      const out = {};
      const others = (await campaignScenes(scene.adventureId)).filter((s) => s.id !== scene.id);
      for (const other of others) {
        const doc = await getScenePlay(other.id);
        if (!doc?.events?.length) continue;
        const st = currentSceneState(doc);
        const at = lastAt(doc);
        for (const m of wanted) {
          const there = memberOf(st, m);
          if (isFresh(there)) continue;
          if (!out[m] || out[m].at < at) out[m] = { scene: other.name || 'another scene', state: there, at };
        }
      }
      if (live) setCarry(out);
    })();
    return () => {
      live = false;
    };
  }, [scene?.adventureId, scene?.id, key]);
  return carry;
}

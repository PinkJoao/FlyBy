// =============================================================================
// SessionTable: a cena do mestre ligada à mesa, em qualquer página
// =============================================================================
// O QUE FAZ
//   Enquanto há sessão e uma cena em jogo, manda a ordem, a rodada e a vez aos jogadores a cada mudança, e trata o que eles
//   mandam: a iniciativa que rolaram, o fim da vez deles e o resultado de uma salvaguarda. Não desenha nada.
//
// FUNÇÕES
//   SessionTable({ adventureId, scene }): `scene` é { id, at }: a cena em jogo e quando foi aberta (relida a cada abertura).
//
// DECISÕES E ARMADILHAS
//   - Fica no App, não na página do combate: o mestre abre o Party no meio da luta e a mesa não pode parar.
//   - O fim da vez só vale se ainda é a vez dele, no mesmo combate e na mesma rodada: um "End turn" que esperou a ligação voltar
//     não pode passar a vez de outro.
//   - A iniciativa que chega depois de o combate começar troca a que o app rolou por ele, mas não a que o mestre digitou.
//   - Uma mensagem por vez, conferida na lista de agora: no modo de desenvolvimento o efeito roda duas vezes.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { getScene, listNpcs } from '../../data/adventureRepo';
import { initiativeOrder, nextTurnEvent, playerInitiativeEvent } from '../../engine/sceneState';
import { answerNoteEvent } from '../../engine/sessionAsk';
import { tableOf } from '../../engine/sessionTable';
import useSceneCast from '../../hooks/useSceneCast';
import useScenePlay from '../../hooks/useScenePlay';
import useAdventureStore from '../../store/adventureStore';
import useSessionStore, { setCall, showTable, takeInbox, useSeats } from '../../store/sessionStore';

export default function SessionTable({ adventureId, scene: open }) {
  const adventure = useAdventureStore((s) => s.adventures.find((a) => a.id === adventureId) ?? null);
  const inbox = useSessionStore((s) => s.host?.inbox);
  const seats = useSeats();
  const [read, setRead] = useState(null);

  useEffect(() => {
    let live = true;
    Promise.all([getScene(open.id), listNpcs(adventureId)]).then(([scene, npcs]) => live && setRead({ scene, npcs }));
    return () => {
      live = false;
    };
  }, [adventureId, open.id, open.at]);

  const play = useScenePlay(open.id);
  const cast = useSceneCast(read?.scene ?? null, adventure, read?.npcs);
  const { state, doc } = play;
  const ready = !!state && !!adventure && !!read && !cast.loading;
  const order = ready ? initiativeOrder(state, cast.groups, cast.bonus) : [];
  const text = ready ? JSON.stringify(tableOf({ doc, state, order, maxOf: cast.maxOf, seats })) : null;

  useEffect(() => {
    if (text) showTable(JSON.parse(text));
  }, [text]);

  useEffect(() => {
    const now = useSessionStore.getState().host;
    const next = ready ? now?.inbox[0] : null;
    if (!next) return;
    const { from, msg } = next;
    const unit = cast.groups.find((g) => g.characterId === from);
    takeInbox(next.id);
    if (!unit) return;
    if (msg.t === 'initiative') {
      const wanted = now.calls[from] === 'asked' || state.initiative[unit.id] == null;
      if (!state.combat.on) setCall(from, msg.total);
      else if (wanted) {
        play.record(playerInitiativeEvent({ group: unit.id, name: unit.name, value: msg.total, by: 'Rolled on their own device' }));
        setCall(from, null);
      }
    }
    if (msg.t === 'answer') play.record(answerNoteEvent({ player: unit, text: msg.text }));
    if (msg.t === 'endTurn') {
      const table = JSON.parse(text);
      if (table.fight === msg.fight && table.round === msg.round && state.combat.turn === unit.id) {
        play.record(nextTurnEvent({ state, groups: cast.groups, bonus: cast.bonus, statsOf: cast.statsOf, maxOf: cast.maxOf }));
      }
    }
  }, [ready, inbox, state, cast, play, text]);

  return null;
}

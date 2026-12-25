// =============================================================================
// SessionTable: a cena do mestre ligada à mesa, em qualquer página
// =============================================================================
// O QUE FAZ
//   Enquanto há sessão e uma cena em jogo, manda a ordem, a rodada e a vez aos jogadores a cada mudança, e trata o que eles
//   mandam: a iniciativa que rolaram, o fim da vez deles e o resultado de uma salvaguarda. Não desenha nada.
//
// FUNÇÕES
//   SessionTable({ campaignId, scene }): `scene` é { id, at }: a cena em jogo e quando foi aberta (relida a cada abertura).
//
// DECISÕES E ARMADILHAS
//   - Os retratos vão reduzidos (session/face), à parte da mesa: ela muda a cada golpe, e eles não. Um escondido vai como nada.
//   - O que um jogador desfez sai da cena mesmo depois de aplicado, com um aviso; se só o dano saiu, o ataque volta a esperar.
//   - A concentração que acaba na ficha acaba na cena (os efeitos ligados a ela saem), mas só quando muda lá: a que o mestre anotou
//     por um jogador que não a lançou no app fica.
//   - Fica no App, não na página do combate: o mestre abre o Party no meio da luta e a mesa não pode parar.
//   - O fim da vez só vale se ainda é a vez dele, no mesmo combate e na mesma rodada: um "End turn" que esperou a ligação voltar
//     não pode passar a vez de outro.
//   - A iniciativa que chega depois de o combate começar troca a que o app rolou por ele, mas não a que o mestre digitou.
//   - Uma mensagem por vez, conferida na lista de agora: no modo de desenvolvimento o efeito roda duas vezes.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { getScene, listNpcs } from '../../data/adventureRepo';
import { concentrationEvent, initiativeOrder, memberOf, nextTurnEvent, playerInitiativeEvent } from '../../engine/sceneState';
import { dropAct, unact } from '../../engine/sessionAct';
import { answerNoteEvent } from '../../engine/sessionAsk';
import { tableOf } from '../../engine/sessionTable';
import { smallFace } from '../../session/face';
import useSceneCast from '../../hooks/useSceneCast';
import useScenePlay from '../../hooks/useScenePlay';
import useAdventureStore from '../../store/adventureStore';
import { sceneDocs } from '../../store/liveDocs';
import useSessionStore, { hearAct, hearCheck, hearUnact, keepAct, setCall, showFaces, showTable, takeBackAsks, takeInbox, useSeats } from '../../store/sessionStore';
import { notify } from '../common/notify';

export default function SessionTable({ campaignId, scene: open }) {
  const inbox = useSessionStore((s) => s.host?.inbox);
  const seats = useSeats();
  const [read, setRead] = useState(null);
  const adventure = useAdventureStore((s) => s.adventures.find((a) => a.id === read?.scene?.adventureId && a.campaignId === campaignId) ?? null);

  useEffect(() => {
    let live = true;
    getScene(open.id).then(async (scene) => {
      const npcs = scene ? await listNpcs(scene.adventureId) : [];
      if (live) setRead({ scene, npcs });
    });
    return () => {
      live = false;
    };
  }, [open.id, open.at]);

  const play = useScenePlay(open.id);
  const cast = useSceneCast(read?.scene ?? null, adventure, read?.npcs);
  const { state, doc } = play;
  const ready = !!state && !!adventure && !!read && !cast.loading;
  const order = ready ? initiativeOrder(state, cast.groups, cast.bonus) : [];
  const text = ready ? JSON.stringify(tableOf({ doc, state, order, maxOf: cast.maxOf, seats })) : null;

  useEffect(() => {
    if (text) showTable(JSON.parse(text));
  }, [text]);

  const looks = ready ? JSON.stringify(cast.groups.map((g) => [g.id, g.hideArt ? null : g.art?.src ?? null])) : null;
  useEffect(() => {
    for (const [key, src] of JSON.parse(looks ?? '[]')) smallFace(src).then((small) => showFaces({ [key]: small }));
  }, [looks]);

  const held = useRef({});
  useEffect(() => {
    if (!ready) return;
    for (const unit of cast.groups.filter((g) => seats[g.characterId]?.vitals)) {
      const now = seats[unit.characterId].vitals.concentration;
      const was = held.current[unit.characterId];
      held.current[unit.characterId] = now;
      if (was && was !== now && memberOf(state, unit.id).concentration?.name === was) play.record(concentrationEvent({ state, member: unit.id, name: unit.name }));
    }
  }, [ready, seats, cast, state, play]);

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
    if (msg.t === 'act') hearAct(from, msg.act);
    if (msg.t === 'unact' && !hearUnact(from, msg.id)) {
      const dropped = sceneDocs.change(open.id, (cur) => dropAct(cur, from, msg.id))?.dropped;
      if (dropped) {
        const { item, sent } = dropped.payload;
        takeBackAsks(sent);
        unact([item], from, msg.id).forEach(keepAct);
        notify(`${unit.name} took back: ${item.act.name}`);
      }
    }
    if (msg.t === 'answer' && !hearCheck(from, msg)) play.record(answerNoteEvent({ player: unit, text: msg.text }));
    if (msg.t === 'endTurn') {
      const table = JSON.parse(text);
      if (table.fight === msg.fight && table.round === msg.round && state.combat.turn === unit.id) {
        play.record(nextTurnEvent({ state, groups: cast.groups, bonus: cast.bonus, statsOf: cast.statsOf, maxOf: cast.maxOf }));
      }
    }
  }, [ready, inbox, state, cast, play, text, open.id]);

  return null;
}

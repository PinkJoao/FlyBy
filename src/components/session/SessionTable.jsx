// =============================================================================
// SessionTable: a cena do mestre ligada à mesa, em qualquer página
// =============================================================================
// O QUE FAZ
//   Enquanto há sessão e uma cena em jogo, manda a ordem, a rodada e a vez aos jogadores a cada mudança, e trata o que eles
//   mandam (store/sceneDesk). Não desenha nada.
//
// FUNÇÕES
//   SessionTable({ campaignId, scene }): `scene` é { id, at }: a cena em jogo e quando foi aberta (relida a cada abertura).
//
// DECISÕES E ARMADILHAS
//   - Os retratos vão reduzidos (session/face), à parte da mesa: ela muda a cada golpe, e eles não. Um escondido vai como nada.
//   - A concentração que acaba na ficha acaba na cena (os efeitos ligados a ela saem), mas só quando muda lá: a que o mestre anotou
//     por um jogador que não a lançou no app fica.
//   - Fica no App, não na página do combate: o mestre abre o Party no meio da luta e a mesa não pode parar.
//   - Uma mensagem por vez, conferida na lista de agora: no modo de desenvolvimento o efeito roda duas vezes.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { getScene, listNpcs } from '../../data/adventureRepo';
import { concentrationEvent, initiativeOrder, memberOf, turnEconomy } from '../../engine/sceneState';
import { tableOf } from '../../engine/sessionTable';
import { smallFace } from '../../session/face';
import useSceneCast from '../../hooks/useSceneCast';
import useAllies from '../../hooks/useAllies';
import useScenePlay from '../../hooks/useScenePlay';
import { usedOf } from '../adventures/economyOf';
import useAdventureStore from '../../store/adventureStore';
import { serveInbox } from '../../store/sceneDesk';
import useSessionStore, { showFaces, showTable, useSeats } from '../../store/sessionStore';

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

  const { play, cast } = useAllies(useScenePlay(open.id), useSceneCast(read?.scene ?? null, adventure, read?.npcs));
  const { state, doc } = play;
  const ready = !!state && !!adventure && !!read && !cast.loading;
  const order = ready ? initiativeOrder(state, cast.groups, cast.bonus) : [];
  const economy = ready ? turnEconomy(doc, cast.groups) : null;
  const text = ready ? JSON.stringify(tableOf({ doc, state, order, maxOf: cast.maxOf, seats, spent: (key) => usedOf(economy, state, key) })) : null;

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
    if (ready && inbox?.length) serveInbox({ sceneId: open.id, play, cast, table: JSON.parse(text) });
  }, [ready, inbox, cast, play, text, open.id]);

  return null;
}

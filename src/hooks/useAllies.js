// =============================================================================
// useAllies: a cena do mestre com o que os jogadores ligados invocaram
// =============================================================================
// O QUE FAZ
//   Junta ao elenco e ao estado da cena os invocados que as fichas contam (engine/allies), cada um logo depois do dono, e manda de volta à ficha
//   o que a cena grava neles. As páginas do mestre e a mesa usam o par { play, cast } que ele devolve no lugar dos dois de antes.
//
// FUNÇÕES
//   useAllies(play, cast, on): { play, cast }. `on` falso (uma criatura aberta fora de uma cena) devolve os mesmos.
//
// DECISÕES E ARMADILHAS
//   - Sem nenhum invocado, devolve os objetos recebidos, sem refazer nada.
//   - O bloco vem do bestiário do mestre com o contexto de quem invocou; se a fonte dele não tem a criatura, vale o bloco mínimo que a ficha manda.
//   - O bônus de iniciativa é o do dono, para o empate deixar o invocado junto dele; o que rola a própria usa o seu.
// -----------------------------------------------------------------------------

import { useMemo } from 'react';
import { allyBase, placeAllies, plainBlock, routeAllies, withAllies } from '../engine/allies';
import { pickCreature } from '../selector/entities/creature';
import { useSeats } from '../store/sessionStore';
import { castOf, groupOf } from './useSceneCast';

export default function useAllies(play, cast, on = true) {
  const seats = useSeats();
  const known = on ? JSON.stringify(cast.groups.filter((g) => g.kind === 'player' && seats[g.characterId]?.vitals?.allies?.length).map((g) => [g.id, seats[g.characterId].vitals.allies])) : '[]';

  const full = useMemo(() => {
    const made = JSON.parse(known).flatMap(([id, allies]) => {
      const player = cast.byId.get(id);
      return allies.map((ally) => {
        const raw = pickCreature(cast.bestiary, ally.ref.name, ally.ref.source) ?? plainBlock(ally);
        const group = groupOf(allyBase(ally, player), raw, ally.ctx);
        return { ...group, xp: 0, ac: ally.ac ?? group.ac, max: group.max || ally.members[0].max, bonus: ally.order === 'own' ? group.bonus : cast.bonus[id] ?? 0 };
      });
    });
    return made.length ? castOf(placeAllies(cast.groups, made), cast.loading, cast.bestiary) : cast;
  }, [known, cast]);

  const state = useMemo(() => withAllies(play.state, full.groups), [play.state, full]);
  return useMemo(() => (state === play.state && full === cast ? { play, cast } : { play: { ...play, state, record: (event) => play.record(routeAllies(event, full.groups)) }, cast: full }), [play, cast, state, full]);
}

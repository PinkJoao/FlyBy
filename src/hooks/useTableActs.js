// =============================================================================
// useTableActs: o que a ficha rola, a caminho do mestre
// =============================================================================
// O QUE FAZ
//   Numa sessão com um combate em curso, dá ao diálogo de rolagem os alvos da mesa e manda ao mestre o ataque, o dano, a cura e a
//   magia que o jogador rolou; desfazer na ficha tira de lá, e refazer manda de novo.
//
// FUNÇÕES
//   useTableActs(characterId): { aimOf(kind), aimed(event, aim, keys), mark(event, cost), tell(event), untell(event) }.
//     aimOf(kind): o que o diálogo mostra ({ targets, picked, single, heal }), ou null fora de um combate da sessão. `kind`: 'one' (uma
//       rolagem de ataque), 'many' (salvaguarda ou área) ou 'heal'.
//     aimed(event, aim, keys): o evento com os alvos escolhidos (`payload.at`), que ficam lembrados para a rolagem seguinte.
//     mark(event, cost): o evento com a mensagem dele (`payload.act`), e o combate e a rodada de agora (`payload.actAt`). tell e untell a mandam e a tiram.
//   withPayload(event, more): o evento com mais campos no payload.
//
// DECISÕES E ARMADILHAS
//   - O alvo do ataque já vem marcado no dano que o segue; numa rolagem de ataque, vários alvos lembrados não valem como um.
//   - A mensagem mora no próprio evento: desfazer e refazer sabem o que tirar e o que mandar, mesmo depois de recarregar.
//   - Fora de um combate da sessão nada muda e nada é mandado.
// -----------------------------------------------------------------------------

import { actOf } from '../engine/sessionAct';
import useSessionStore, { sayAct, sayUnact, setAim, shareRoll } from '../store/sessionStore';

const withPayload = (event, more) => ({ ...event, payload: { ...event.payload, ...more } });

export default function useTableActs(characterId) {
  const guest = useSessionStore((s) => (s.guest?.characterId === characterId ? s.guest : null));
  const table = guest?.table?.fight ? guest.table : null;
  const live = !!table && table.rows.some((r) => r.key === table.you);

  return {
    aimOf: (kind) => {
      if (!live || !kind) return null;
      const heal = kind === 'heal';
      const side = (r) => (r.side === 'ally') === heal;
      const rows = table.rows.filter((r) => r.key !== table.you && (heal || r.word !== 'Down'));
      const targets = [...rows.filter(side), ...rows.filter((r) => !side(r))].map((r) => ({ key: r.key, name: r.name, hp: r.word === 'Unhurt' ? '' : r.word, hurt: r.word ? r.word !== 'Unhurt' : null, side: r.side === 'other' ? null : r.side, art: { src: guest.faces?.[r.face] ?? null, icon: r.side === 'foe' ? 'creatureMonstrosity' : 'portrait' } }));
      const last = (guest.aim?.[heal ? 'heal' : 'harm'] ?? []).filter((k) => targets.some((t) => t.key === k));
      const standing = heal ? [] : targets.filter((t) => t.side === 'foe');
      const picked = kind === 'one' && last.length > 1 ? [] : last;
      return targets.length ? { targets, heal, single: kind === 'one', picked: !picked.length && standing.length === 1 ? [standing[0].key] : picked } : null;
    },
    aimed: (event, aim, keys) => {
      setAim({ [aim.heal ? 'heal' : 'harm']: keys });
      return withPayload(event, { at: aim.targets.filter((t) => keys.includes(t.key)).map(({ key, name }) => ({ key, name })) });
    },
    mark: (event, cost) => {
      const act = live ? actOf(event, { targets: (event.payload?.at ?? []).map((t) => t.key), economy: cost }) : null;
      return act || event.payload?.act ? withPayload(event, { act, actAt: act && { fight: table.fight, round: table.round } }) : event;
    },
    tell: (event) => {
      shareRoll(event, { characterId });
      if (event?.payload?.act) sayAct(event.payload.act, event.payload.actAt ?? {});
    },
    untell: (event) => {
      shareRoll(event, { characterId, gone: true });
      if (event?.payload?.act) sayUnact(event.payload.act.id);
    },
  };
}

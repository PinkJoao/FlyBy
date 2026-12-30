// =============================================================================
// useTableActs: o que a ficha rola, a caminho do mestre e dos outros jogadores
// =============================================================================
// O QUE FAZ
//   Numa sessão com um combate em curso, dá ao diálogo de rolagem os alvos da mesa e manda ao mestre o ataque, o dano, a cura e a
//   magia que o jogador rolou; desfazer na ficha tira de lá, e refazer manda de novo. O que é para outro jogador (uma cura, um efeito, um item) vai
//   direto à ficha dele (engine/gifts), com combate ou sem.
//
// FUNÇÕES
//   useTableActs(characterId): { aimOf(kind), giveTo(gift, aim), give(event, gift, keys), aimed(event, aim, keys), mark(event, cost), remark(event), tell(event), retell(event, was), untell(event), you, mates, foes }.
//     aimOf(kind): o que o diálogo mostra ({ targets, picked, single, heal }), ou null fora de um combate da sessão. `kind`: 'one' (uma
//       rolagem de ataque), 'many' (salvaguarda ou área) ou 'heal' (que fora do combate mostra os outros jogadores).
//     giveTo(gift, aim): quem pode receber isso (`gift`: { limit, single, self, aura, linked }; com `linked`, só quem tem a ficha ligada): o próprio, os outros jogadores e, em combate, os aliados do mestre;
//       null sem ninguém. Com `aim`, os alvos dele e o próprio: a magia que também vale contra quem não quer (Polymorph).
//     give(event, { label, asks, conc, round, by }, keys): o evento com o que ele dá aos jogadores (`payload.gift`), e os aliados do mestre como alvos; com um inimigo entre eles
//       (`payload.unwilling`), a salvaguarda vai junto.
//     aimed(event, aim, keys): o evento com os alvos escolhidos (`payload.at`), que ficam lembrados para a rolagem seguinte.
//     mark(event, cost): o evento com a mensagem dele (`payload.act`), e o combate e a rodada de agora (`payload.actAt`). tell e untell a mandam e a tiram.
//     remark(event), retell(event, was): o mesmo para uma rolagem mudada à mão (engine/rollEdit): a mensagem nova leva `edit`, que a faz valer no lugar da anterior.
//     `you`: a chave do próprio personagem entre os alvos. `mates`: os outros jogadores ligados. `foes`: os inimigos de pé no combate da mesa.
//   withPayload(event, more): o evento com mais campos no payload.
//   chip(row, faces): um alvo como a janela o mostra.
//
// DECISÕES E ARMADILHAS
//   - No combate, a chave de um jogador é a do lugar na ordem; fora dele, a do grupo (`mates`), que é também o nome do retrato (`face`).
//   - O alvo do ataque já vem marcado no dano que o segue; numa rolagem de ataque, vários alvos lembrados não valem como um.
//   - O último alvo se lê do store na hora: o cartão da ordem (WhoCard) o escolhe e abre a janela no mesmo gesto, antes de a tela se refazer.
//   - A mensagem mora no próprio evento: desfazer e refazer sabem o que tirar e o que mandar, mesmo depois de recarregar.
//   - A cura num jogador ligado não passa pelo cartão do mestre: entra na ficha dele, com aviso e Undo. A de um aliado do mestre passa.
//   - Fora de uma sessão nada muda e nada é mandado.
// -----------------------------------------------------------------------------

import { giftId, limitText } from '../engine/gifts';
import { castingOf } from '../engine/counter';
import { actOf } from '../engine/sessionAct';
import useCharacterStore from '../store/characterStore';
import useSessionStore, { dropHits, sayAct, sayCasting, sayGift, sayUnact, sayUngift, setAim, shareRoll } from '../store/sessionStore';

const withPayload = (event, more) => ({ ...event, payload: { ...event.payload, ...more } });
const NONE = [];

/** Um alvo da mesa. */
const chip = (r, faces) => ({
  key: r.key,
  name: r.name,
  hp: r.word === 'Unhurt' ? '' : r.word,
  hurt: r.word ? r.word !== 'Unhurt' : null,
  conditions: r.conditions ?? [],
  guards: r.guards ?? [],
  side: r.side === 'other' ? null : r.side,
  art: { src: faces?.[r.face] ?? null, icon: r.side === 'foe' ? 'creatureMonstrosity' : 'portrait' },
});

export default function useTableActs(characterId) {
  const guest = useSessionStore((s) => (s.guest?.characterId === characterId ? s.guest : null));
  const portrait = useCharacterStore((s) => s.characters.find((c) => c.id === characterId)?.meta?.portrait ?? null);
  const table = guest?.table?.fight ? guest.table : null;
  const live = !!table && table.rows.some((r) => r.key === table.you);
  const mates = guest?.table?.mates ?? NONE;
  const you = live ? table.you : 'you';
  const rows = live ? table.rows : NONE;
  const rowOf = (m) => rows.find((r) => r.face === m.key);
  const mateOf = (key) => mates.find((m) => (rowOf(m)?.key ?? m.key) === key);
  const others = [
    ...mates.map((m) => chip(rowOf(m) ?? { key: m.key, name: m.name, side: 'ally', word: null, face: m.key }, guest?.faces)),
    ...rows.filter((r) => r.side === 'ally' && r.key !== you && !mateOf(r.key)).map((r) => chip(r, guest?.faces)),
  ];

  return {
    you,
    mates: others.slice(0, mates.length),
    foes: rows.filter((r) => r.side === 'foe' && r.word !== 'Down').map((r) => chip(r, guest.faces)),
    aimOf: (kind) => {
      if (kind === 'heal' && !live) return mates.length ? { targets: others, heal: true, single: false, picked: [] } : null;
      if (!live || !kind) return null;
      const heal = kind === 'heal';
      const side = (r) => (r.side === 'ally') === heal;
      const there = rows.filter((r) => r.key !== you && (heal || r.word !== 'Down'));
      const targets = [...there.filter(side), ...there.filter((r) => !side(r))].map((r) => chip(r, guest.faces));
      const last = (useSessionStore.getState().guest?.aim?.[heal ? 'heal' : 'harm'] ?? []).filter((k) => targets.some((t) => t.key === k));
      const standing = heal ? [] : targets.filter((t) => t.side === 'foe');
      const picked = kind === 'one' && last.length > 1 ? [] : last;
      return targets.length ? { targets, heal, single: kind === 'one', picked: !picked.length && standing.length === 1 ? [standing[0].key] : picked } : null;
    },
    giveTo: (gift, aim = null) => {
      if (!others.length) return null;
      const me = gift.self ? [{ key: you, name: 'You', hp: '', side: 'ally', art: { src: portrait, icon: 'portrait' } }] : [];
      const near = others.slice(0, mates.length);
      const targets = aim ? [...aim.targets, ...me] : [...me, ...(gift.linked ? near : others)];
      return { targets, single: gift.single, label: aim ? null : limitText(gift), picked: gift.aura ? near.map((t) => t.key) : aim?.picked ?? [] };
    },
    give: (event, { label, asks, conc = false, round = null, by = event.id }, keys) => {
      const to = keys.filter(mateOf);
      const rest = [...others, ...rows.filter((r) => r.side !== 'ally' && r.key !== you)].filter((t) => keys.includes(t.key) && !mateOf(t.key));
      return withPayload(event, {
        gave: label,
        ...(to.length ? { gaveTo: to } : {}),
        ...(rest.length ? { at: rest.map(({ key, name }) => ({ key, name })) } : {}),
        ...(rest.some((t) => t.side !== 'ally') ? { unwilling: true } : {}),
        ...(to.length && asks.length ? { gift: { to: to.map((k) => mateOf(k).key), names: others.filter((t) => to.includes(t.key)).map((t) => t.name), label, conc, round, by, asks: asks.map((a, i) => ({ ...a, id: giftId(event.id, i) })) } } : {}),
      });
    },
    aimed: (event, aim, keys) => {
      setAim({ [aim.heal ? 'heal' : 'harm']: keys });
      return withPayload(event, { at: aim.targets.filter((t) => keys.includes(t.key)).map(({ key, name }) => ({ key, name })) });
    },
    mark: (event, cost) => {
      const at = (event.payload?.at ?? []).map((t) => t.key);
      let act = live || at.some(mateOf) ? actOf(event, { targets: at, economy: cost }) : null;
      let gift = event.payload?.gift ?? null;
      if (act?.kind === 'heal' && at.some(mateOf)) {
        const to = at.filter(mateOf).map((k) => mateOf(k).key);
        gift = { to, names: mates.filter((m) => to.includes(m.key)).map((m) => m.name), label: `${act.total} HP`, asks: [{ id: giftId(event.id, 0), what: 'heal', amount: act.total }] };
        act = act.targets.length > to.length ? { ...act, targets: at.filter((k) => !mateOf(k)) } : null;
      }
      if (!live || (event.payload?.gaveTo && !at.length)) act = null;
      return act || gift || event.payload?.act ? withPayload(event, { act, actAt: act && { fight: table.fight, round: table.round }, ...(gift ? { gift } : {}) }) : event;
    },
    remark: (event) => {
      const p = event.payload ?? {};
      if (!p.act && !p.gift) return event;
      const edit = Date.now();
      const healed = p.heals ?? event.rolls.total;
      const at = p.at?.map((t) => t.key) ?? p.act?.targets ?? [];
      const act = p.act && (!p.actAt || p.actAt.fight === table?.fight) ? actOf(event, { targets: at, economy: p.act.economy }) : null;
      const heal = p.gift?.asks.length === 1 && p.gift.asks[0].what === 'heal' ? { ...p.gift, label: `${healed} HP`, asks: [{ id: giftId(event.id, edit), what: 'heal', amount: healed }] } : p.gift;
      return withPayload(event, { ...(p.act ? { act: act && { ...act, edit }, actAt: act && p.actAt } : {}), ...(p.gift ? { gift: heal } : {}) });
    },
    retell: (event, was) => {
      shareRoll(event, { characterId });
      if (event.payload?.act) {
        dropHits((h) => h.id === event.id);
        sayAct(event.payload.act, event.payload.actAt ?? {});
      }
      if (event.payload?.gift && event.payload.gift.asks[0]?.id !== was.payload.gift.asks[0]?.id) {
        sayUngift(was);
        sayGift(event);
      }
    },
    tell: (event) => {
      shareRoll(event, { characterId });
      const casting = live ? castingOf(event) : null;
      if (casting) sayCasting(casting);
      if (event?.payload?.act) sayAct(event.payload.act, event.payload.actAt ?? {});
      if (event?.payload?.gift) sayGift(event);
    },
    untell: (event) => {
      shareRoll(event, { characterId, gone: true });
      if (event?.payload?.act) sayUnact(event.payload.act.id);
      if (event?.payload?.gift) sayUngift(event);
    },
  };
}

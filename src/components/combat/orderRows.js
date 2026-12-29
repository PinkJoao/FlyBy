// =============================================================================
// orderRows: as linhas da ordem do combate, iguais no jogador e no mestre
// =============================================================================
// O QUE FAZ
//   Monta, de três fontes, as mesmas linhas para a peça da ordem (OrderHud e OrderPanel): a cena do mestre, a mesa que o jogador recebe, e
//   o combate de quem joga sem mesa.
//
// FUNÇÕES
//   Cada linha: { key, name, num, init, art, side, v, word, conditions, conc, state, used, now, selected, shown, down, you }. `v` são os PV da barra, `word` como
//     ele está quando os PV não se veem, `state` a linha de baixo, `used` o que já gastou na rodada (null: não se sabe).
//   dmRows({ order, state, turn, turnMember, economy, seats, focus }): a cena; cada linha leva também `unit` e `member`. `focus` é
//     { shown, selected }, as chaves "unidade|membro".
//   tableRows({ table, faces, used }): a mesa; `used` são os gastos do próprio jogador, da ficha dele.
//   soloRows({ state, hp, art }): sem mesa: ele e o que ele invocou.
//   spendSlots(used, none): os três gastos de um turno para o SpendPod; `none` diz quais não têm o que pagar.
//   lastLine(doc): o último evento do histórico numa linha, sem as passagens de turno (turned), ou null.
//   Por dentro: numbered(rows) põe o número de quem divide o nome ("Ogre 1" e "Ogre 2").
//
// DECISÕES E ARMADILHAS
//   - A mesma linha não quer dizer o mesmo dado: a CA e os PV de um monstro só existem nas do mestre, porque a mesa nunca os manda.
//   - O número só aparece quando há outro com o mesmo nome: "Goblin 7" sozinho pode ser o nome dele.
//   - Os gastos de um jogador ligado vêm da ficha dele; os do papel, do que o mestre registrou.
// -----------------------------------------------------------------------------

import { memberLabel, memberOf, memberView, orderPlaces, sideOf } from '../../engine/sceneState';
import { paperMarks } from '../../engine/paper';
import { conditionList, conditionName } from '../../engine/playEffects';
import { spentOf } from '../../engine/playCombat';
import { vitalsView } from '../../engine/session';
import { rollOf } from '../../engine/sessionFeed';
import { woundWord } from '../../engine/sessionTable';
import { usedOf } from '../adventures/economyOf';

const NUMBER = /^(.*\S) (\d+)$/;

/** O número de quem divide o nome com outro. */
function numbered(rows) {
  const count = new Map();
  for (const { name } of rows) {
    const base = NUMBER.exec(name)?.[1];
    if (base) count.set(base, (count.get(base) ?? 0) + 1);
  }
  return rows.map((r) => {
    const [, base, num] = NUMBER.exec(r.name) ?? [];
    return { ...r, num: base && count.get(base) > 1 ? num : null };
  });
}

/** As linhas da cena do mestre. */
export function dmRows({ order, state, turn, turnMember = null, economy = {}, seats = {}, focus = {} }) {
  return numbered(orderPlaces(order).map(({ unit, member }) => {
    const key = `${unit.id}|${member ?? ''}`;
    const player = unit.kind === 'player';
    const seat = player ? seats[unit.characterId] : null;
    const vitals = seat?.vitals ?? null;
    const seen = !player && member && unit.max != null ? memberView(state, member, unit.max) : null;
    const v = vitals ? vitalsView(vitals) : seen;
    const conditions = player ? [...new Set([...(vitals?.conditions ?? []), ...paperMarks(state, unit).map((m) => m.name)])] : seen?.conditions ?? [];
    const conc = memberOf(state, player ? unit.id : member).concentration?.name ?? vitals?.concentration ?? null;
    const ac = unit.ac ?? vitals?.ac;
    const where = !player ? null : seat?.state === 'lost' ? 'Away' : vitals ? null : 'On paper';
    return {
      key,
      unit,
      member,
      name: member && unit.members.length > 1 ? memberLabel(unit, member) : unit.name,
      init: state.initiative[unit.id] ?? null,
      art: unit.art,
      side: sideOf(state, unit),
      v,
      word: null,
      conditions,
      conc,
      state: [ac != null && `AC ${ac}`, where, ...conditions, conc && 'Concentrating'].filter(Boolean).join(', '),
      used: vitals?.used ?? usedOf(economy, state, player ? unit.id : member) ?? {},
      now: unit.id === turn && (player || member === turnMember || unit.members.length <= 1),
      selected: key === focus.selected,
      shown: key === focus.shown,
      down: !!v?.down,
      you: false,
      canHp: !!v,
    };
  }));
}

/** As linhas da mesa, do lado do jogador. */
export function tableRows({ table, faces = {}, used = null }) {
  return numbered(table.rows.map((r) => {
    const you = r.key === table.you;
    return {
      key: r.key,
      name: r.name,
      init: r.init ?? null,
      art: { src: faces[r.face] ?? null, icon: r.icon ?? (r.side === 'foe' ? 'creatureMonstrosity' : 'portrait') },
      side: r.side === 'other' ? null : r.side,
      v: r.hp,
      word: r.word,
      conditions: r.conditions,
      conc: null,
      state: [r.word, ...r.conditions].filter(Boolean).join(', '),
      used: you ? used ?? r.used ?? null : r.used ?? null,
      now: r.key === table.turn,
      selected: false,
      shown: false,
      down: r.word === 'Down',
      you,
    };
  })).map((r) => (r.you ? { ...r, name: 'You' } : r));
}

/** As linhas de quem joga sem mesa. */
export function soloRows({ state, hp, art }) {
  const { combat } = state;
  const conditions = conditionList(state).ids.map(conditionName);
  const row = (key, name, more) => ({ key, name, num: null, art: null, side: 'ally', conditions: [], conc: null, state: '', used: null, now: false, selected: false, shown: false, down: false, you: false, word: null, v: null, init: null, ...more });
  const word = woundWord(hp);
  return [
    row('you', 'You', { init: combat.initiative ?? null, art, v: hp, word, conditions, conc: state.concentration?.name ?? null, state: [word, ...conditions, state.concentration && 'Concentrating'].filter(Boolean).join(', '), used: spentOf(combat.used), now: true, down: word === 'Down', you: true }),
    ...(state.summons ?? []).map((g) => row(`s:${g.id}`, g.label, { art: { src: null, icon: 'creatureBeast' }, state: g.turn?.order === 'after' ? 'Right after you' : g.turn?.order === 'shared' ? 'On your turn' : '' })),
  ];
}

/** Os três gastos de um turno, prontos para o SpendPod. */
export const spendSlots = (used, none = {}) => ['action', 'bonus', 'reaction'].map((slot) => ({ slot, used: !!used?.[slot], none: !!none[slot] }));

/** Só passou a vez, ou abriu o combate? */
const turned = (e) => e.kind === 'combat' && (e.payload?.round != null || !!e.payload?.started || (e.ops ?? []).some((o) => o.op === 'combat' && (o.turn != null || o.on != null)));

/** O último evento numa linha, sem contar as passagens de turno. */
export function lastLine(doc) {
  const event = (doc?.events ?? []).slice(0, doc?.cursor ?? 0).findLast((e) => !turned(e));
  if (!event) return null;
  const roll = rollOf(event);
  return { id: event.id, text: roll ? `${event.label}, ${roll.total}${roll.what ? ` ${roll.what}` : ''}` : event.label };
}

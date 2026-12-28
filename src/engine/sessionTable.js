// =============================================================================
// sessionTable: o que a mesa vê do combate do mestre
// =============================================================================
// O QUE FAZ
//   Da cena em combate, monta o que vai para os celulares: a ordem, a rodada, a vez e o pouco que cada um pode saber de cada
//   lugar (N3). Também lê essa mesa do lado do jogador.
//
// FUNÇÕES
//   fightOf(doc): o id do combate em curso (o do evento que o começou), ou null.
//   tableOf({ doc, state, order, maxOf, seats }): a mesa inteira, sem dono: { fight, round, turn, rows, init }.
//     Em cada linha, `face` é o nome do retrato (session/face), que vai uma vez só, à parte.
//   tableFor(table, characterId, asked, mates): a mensagem para um jogador, com o lugar dele (`you`) e, se a iniciativa dele é pedida, o id do pedido.
//     `mates` são os outros jogadores ligados; matesOf(party, seats): todos eles, com a aura que dão.
//   woundWord(view): "Unhurt", "Hurt", "Bloodied" ou "Down"; null sem PV conhecidos.
//   actingRow(table), nextRow(table): quem age agora e quem vem depois; `yourTurn(table)`: é a vez deste jogador?
//   canReact(table): este jogador ainda pode usar uma Reação?
//   syncStep({ table, combat, seen }): o que a ficha faz para acompanhar a mesa: { kind: 'start'|'turn'|'end', fight, round, init } ou null.
//
// DECISÕES E ARMADILHAS
//   - A CA, os PV de quem não é jogador, as notas do mestre e quem ainda não entrou no combate nunca saem daqui: a linha é
//     montada campo a campo, nunca copiada do grupo.
//   - O combate é reconhecido pelo evento que o começou: desfazer e refazer dá o mesmo id, e um combate novo dá outro.
//   - `syncStep` compara com o que já foi tratado (`seen`), não só com a ficha: senão desfazer a rodada na ficha a traria de volta
//     no mesmo instante.
// -----------------------------------------------------------------------------

import { conditionId } from './playEffects';
import { actsAtZero, memberView, orderPlaces, sideOf, slotName, turnMemberOf } from './sceneState';
import { vitalsView } from './session';

/** O combate em curso, pelo evento que o começou. */
export function fightOf(doc) {
  const events = (doc?.events ?? []).slice(0, doc?.cursor ?? 0);
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const { kind, payload, ops, id } = events[i];
    if (kind !== 'combat') continue;
    if (payload?.started) return id;
    if ((ops ?? []).some((o) => o.op === 'combat' && o.on === false)) return null;
  }
  return null;
}

/** Como alguém está, numa palavra. */
export function woundWord({ current, max }) {
  if (!max) return null;
  if (current <= 0) return 'Down';
  if (current >= max) return 'Unhurt';
  return current * 2 <= max ? 'Bloodied' : 'Hurt';
}

/** A mesa inteira de um combate, ou sem combate. */
export function tableOf({ doc, state, order, maxOf, seats = {} }) {
  const fight = state?.combat.on ? fightOf(doc) : null;
  if (!fight) return { fight: null, round: 1, turn: null, rows: [], init: {} };
  const rows = orderPlaces(order).map(({ unit, member }) => {
    const key = member ?? unit.id;
    const name = slotName({ unit, member });
    if (unit.kind === 'player') {
      const vitals = seats[unit.characterId]?.vitals;
      const hp = vitals ? vitalsView(vitals) : null;
      return { key, name, face: unit.id, side: 'ally', who: unit.characterId ?? null, hp: hp && { current: hp.current, max: hp.max, temp: hp.temp }, word: hp && woundWord(hp), conditions: vitals?.conditions ?? memberView(state, key, 0).conditions };
    }
    const v = memberView(state, member, maxOf(unit));
    return { key, name, face: unit.groupId ?? unit.id, side: sideOf(state, unit) ?? 'other', hp: null, word: woundWord(v), conditions: v.conditions, ...(v.down && actsAtZero(unit.stats) ? { rises: true } : {}) };
  });
  const unit = order.find((u) => u.id === state.combat.turn) ?? null;
  const init = Object.fromEntries(order.filter((u) => u.characterId).map((u) => [u.characterId, state.initiative[u.id]]));
  return { fight, round: state.combat.round, turn: unit ? turnMemberOf(state, unit, maxOf) ?? unit.id : null, rows, init };
}

/** Os jogadores ligados, com quem uma ficha pode agir: `who` é o personagem, `key` o lugar dele no grupo. */
export function matesOf(party, seats) {
  return (party ?? []).filter((p) => p.characterId && seats[p.characterId]?.hello).map((p) => ({ key: `p:${p.id}`, who: p.characterId, name: p.name || seats[p.characterId].hello.name, aura: seats[p.characterId].vitals?.aura ?? null }));
}

/** A mensagem da mesa para um jogador. */
export function tableFor(table, characterId, asked = null, mates = []) {
  const { init, rows, ...rest } = table;
  return {
    t: 'table',
    ...rest,
    mates: mates.filter((m) => m.who !== characterId).map(({ key, name, aura }) => ({ key, name, ...(aura ? { aura } : {}) })),
    call: !!asked,
    ...(asked ? { asked } : {}),
    you: rows.find((r) => r.who === characterId)?.key ?? null,
    init: init[characterId] ?? null,
    rows: rows.map((row) => {
      const seen = { ...row };
      delete seen.who;
      return seen;
    }),
  };
}

/** Quem age agora. */
export const actingRow = (table) => table.rows.find((r) => r.key === table.turn) ?? null;

/** Quem age depois, pulando quem caiu do outro lado. */
export function nextRow(table) {
  const at = table.rows.findIndex((r) => r.key === table.turn);
  if (at === -1) return null;
  for (let i = 1; i < table.rows.length; i += 1) {
    const row = table.rows[(at + i) % table.rows.length];
    if (row.hp || row.word !== 'Down' || row.rises) return row;
  }
  return null;
}

/** É a vez deste jogador? */
export const yourTurn = (table) => !!table?.fight && !!table.you && table.turn === table.you;

const NO_REACTION = ['incapacitated', 'paralyzed', 'petrified', 'stunned', 'unconscious'];

/** Este jogador pode usar uma Reação? Não a 0 PV, nem com uma condição que o deixa sem agir. */
export function canReact(table) {
  const row = table?.rows?.find((r) => r.key === table.you);
  return !row || (row.word !== 'Down' && !(row.conditions ?? []).some((name) => NO_REACTION.includes(conditionId(name))));
}

/** O que a ficha faz para acompanhar a mesa, ou null. */
export function syncStep({ table, combat, seen }) {
  if (!table) return null;
  if (seen?.fight && table.fight !== seen.fight) return { kind: 'end', fight: seen.fight };
  if (!table.fight || !table.you || table.call) return null;
  if (!seen?.fight) return { kind: 'start', fight: table.fight, round: table.round, init: table.init, on: !combat };
  if (yourTurn(table) && table.round > seen.round) return { kind: 'turn', fight: table.fight, round: table.round };
  return null;
}

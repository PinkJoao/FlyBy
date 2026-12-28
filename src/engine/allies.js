// =============================================================================
// allies: o que um jogador invoca, na ordem do mestre
// =============================================================================
// O QUE FAZ
//   Leva o familiar, o companheiro e as criaturas conjuradas da ficha do jogador à mesa: a ficha conta quem são e como estão
//   (alliesOf, readAllies), a cena do mestre os vê como um grupo do elenco, logo depois do dono (allyBase, placeAllies, withAllies), e o
//   dano, a cura e as condições que o mestre põe neles voltam à ficha como pedidos (routeAllies, allyEvent).
//
// FUNÇÕES
//   allyKey(characterId, id): a chave do grupo na cena. ownerOf(key): o personagem dono de um lugar, ou null.
//   alliesOf(views): os invocados com PV, das vistas do play mode (summonGroupView), como viajam nos sinais da ficha.
//   readAllies(raw): a lista recebida, campo a campo. Por dentro: readCtx(raw), readMember(raw); int, text: um número e um texto no limite.
//   plainBlock(ally): um bloco mínimo, para quando a fonte do mestre não tem a criatura.
//   allyBase(ally, player): o grupo da cena, sem o bloco lido.
//   placeAllies(groups, made): os grupos com os de cada jogador logo depois dele.
//   withAllies(state, groups): o estado da cena com os PV e as condições que a ficha conta, a iniciativa do dono e a vez que não se perde.
//   routeAllies(event, groups): o evento da cena com o que é da ficha do jogador tirado das operações e posto em `payload.sent`.
//   allyEvent({ ask, state, now }): o pedido na ficha do dono. allyText(ask): "Owl: 3 damage".
//
// DECISÕES E ARMADILHAS
//   - A ficha do jogador continua dona dos PV: a cena nunca os guarda, só os lê, como os do próprio jogador. Um só lugar grava, então os dois
//     aparelhos não brigam pelo número. Das condições a cena guarda só o prazo (`until`), que corre no relógio dela.
//   - O grupo é um combatente como os outros para as telas do mestre (alvo, salvaguarda, dano, condição): a troca acontece só na gravação.
//   - Sem número próprio, ele entra logo depois do dono, com a iniciativa dele: é a regra da maioria ("immediately after yours"), e quem rola a
//     própria (o familiar) rola quando o combate começa.
//   - O que divide a vez do dono ("shares your Initiative", "acts during your turn") está na ordem e é alvo, mas não pede um "End turn" a mais
//     (`rides`).
//   - A vez que era de quem foi dispensado volta ao dono: sem isso a ordem recomeçaria do primeiro.
//   - A instância sem bloco (a Flaming Sphere) não é criatura: não entra.
// -----------------------------------------------------------------------------

import { makeEvent } from './playState';
import { makeId } from '../schema/character';

const MAX = 8;
const ORDERS = ['after', 'shared', 'own'];
const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const CTX_NUMBERS = ['spellLevel', 'classLevel', 'pb', 'spellAttack', 'spellDc', 'spellMod'];

const int = (v, min, max) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.trunc(v))) : null);
const text = (v, max = 60) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

export const allyKey = (characterId, id) => `a:${characterId}:${id}`;

/** O personagem dono de um lugar da ordem ("a:<personagem>:<invocado>#1"), ou null. */
export const ownerOf = (key) => String(key ?? '').match(/^a:([^:]+):/)?.[1] ?? null;

/** Os invocados que a mesa vê, como viajam. */
export function alliesOf(views) {
  return (views ?? []).filter((v) => v.stats && v.members.length && v.members.every((m) => m.max != null)).slice(0, MAX).map(({ group, stats, members }) => ({
    id: group.id,
    name: group.label,
    ref: group.ref,
    ctx: group.ctx ?? {},
    order: group.turn?.order ?? null,
    ac: stats.ac.value ?? null,
    mods: stats.mods,
    members: members.map((m) => ({ hp: m.current, max: m.max, temp: m.temp ?? 0, conditions: m.conditions })),
  }));
}

function readCtx(raw) {
  const out = { variant: text(raw?.variant, 40) || null, mods: Object.fromEntries(ABILITIES.map((a) => [a, int(raw?.mods?.[a], -5, 15) ?? 0])) };
  for (const k of CTX_NUMBERS) out[k] = int(raw?.[k], -5, 60);
  return out;
}

function readMember(raw) {
  const max = int(raw?.max, 1, 9999);
  if (max == null) return null;
  return { hp: int(raw.hp, 0, max) ?? max, max, temp: int(raw.temp, 0, 9999) ?? 0, conditions: (Array.isArray(raw.conditions) ? raw.conditions : []).slice(0, 12).map((c) => text(c, 40)).filter(Boolean) };
}

/** Os invocados de um jogador, conferidos. */
export function readAllies(raw) {
  return (Array.isArray(raw) ? raw : []).slice(0, MAX).flatMap((a) => {
    const id = text(a?.id, 64);
    const members = (Array.isArray(a?.members) ? a.members : []).slice(0, 12).map(readMember);
    if (!id || /[:#|]/.test(id) || !members.length || members.includes(null)) return [];
    return [{
      id,
      name: text(a.name) || 'Companion',
      ref: { name: text(a.ref?.name, 80), source: text(a.ref?.source, 40) },
      ctx: readCtx(a.ctx),
      order: ORDERS.includes(a.order) ? a.order : null,
      ac: int(a.ac, 0, 99),
      mods: Object.fromEntries(ABILITIES.map((k) => [k, int(a.mods?.[k], -5, 15) ?? 0])),
      members,
    }];
  });
}

/** O bloco mínimo de um invocado cuja criatura a fonte do mestre não tem. */
export const plainBlock = (ally) => ({
  name: ally.name,
  source: ally.ref.source,
  ac: [ally.ac ?? 10],
  hp: { average: ally.members[0].max },
  ...Object.fromEntries(ABILITIES.map((a) => [a, 10 + 2 * ally.mods[a]])),
});

/** O grupo da cena de um invocado de `player` (um grupo de jogador). */
export function allyBase(ally, player) {
  const id = allyKey(player.characterId, ally.id);
  return {
    id,
    kind: 'ally',
    name: `${player.name}'s ${ally.name}`,
    owner: player.id,
    ownerId: player.characterId,
    ally,
    rides: ally.order === 'shared',
    attitude: 'friendly',
    img: null,
    members: ally.members.map((_, i) => `${id}#${i + 1}`),
  };
}

/** Os grupos com os aliados de cada jogador logo depois dele. */
export const placeAllies = (groups, made) => (made.length ? groups.flatMap((g) => [g, ...made.filter((a) => a.owner === g.id)]) : groups);

/** A cena com o que as fichas contam dos invocados. */
export function withAllies(state, groups) {
  if (!state) return state;
  const allies = groups.filter((g) => g.ally);
  const turn = state.combat?.turn;
  const lost = ownerOf(turn) && !allies.some((g) => g.id === turn || g.members.includes(turn));
  if (!allies.length && !lost) return state;
  const members = { ...state.members };
  const initiative = { ...state.initiative };
  for (const g of allies) {
    if (initiative[g.id] == null && initiative[g.owner] != null) initiative[g.id] = initiative[g.owner];
    g.ally.members.forEach((m, i) => {
      const was = members[g.members[i]];
      const until = Object.fromEntries(Object.entries(was?.until ?? {}).filter(([name]) => m.conditions.includes(name)));
      members[g.members[i]] = { ...was, until, maxDelta: m.max - g.max, damage: m.max - m.hp, temp: m.temp, conditions: m.conditions };
    });
  }
  const owner = lost ? groups.find((g) => g.kind === 'player' && g.characterId === ownerOf(turn)) : null;
  return { ...state, members, initiative, ...(owner ? { combat: { ...state.combat, turn: owner.id, member: null } } : {}) };
}

/** O evento da cena com o que é das fichas dos jogadores mandado a elas. */
export function routeAllies(event, groups) {
  const allies = groups.filter((g) => g.ally);
  if (!event || !allies.length) return event;
  const homeOf = (member) => allies.find((g) => g.members.includes(member));
  const asks = new Map();
  const ops = (event.ops ?? []).filter((op) => {
    const g = ['hp', 'condition'].includes(op.op) ? homeOf(op.member) : null;
    if (!g) return true;
    const a = asks.get(op.member) ?? { id: makeId(), what: 'ally', ally: g.ally.id, at: g.members.indexOf(op.member), name: g.ally.name, damage: 0, temp: 0, max: 0, on: [], off: [], to: g.ownerId };
    if (op.op === 'hp') for (const k of ['damage', 'temp', 'max']) a[k] += op[k] ?? 0;
    else a[op.on === false ? 'off' : 'on'].push(op.name);
    asks.set(op.member, a);
    return op.op !== 'hp';
  });
  if (!asks.size) return event;
  const sent = [...asks.values()].map(({ to, ...ask }) => ({ to, ask }));
  return { ...event, ops, payload: { ...event.payload, sent: [...(event.payload?.sent ?? []), ...sent] } };
}

/** O que um pedido faz ao invocado, em poucas palavras. */
export function allyText(ask) {
  const hurt = ask.damage - ask.temp;
  const parts = [
    ask.damage < 0 ? `${-ask.damage} healed` : hurt > 0 ? `${hurt} damage` : ask.temp > 0 ? `${ask.temp} temporary HP` : '',
    ask.max > 0 ? `+${ask.max} maximum HP` : '',
    ...ask.on,
    ...ask.off.map((c) => `${c} ends`),
  ].filter(Boolean);
  return `${ask.name}: ${parts.join(', ') || 'no change'}`;
}

/** O pedido na ficha do dono, ou null se o invocado já não está lá. */
export function allyEvent({ ask, state, now = new Date() }) {
  const group = (state.summons ?? []).find((g) => g.id === ask.ally);
  if (!group?.members?.[ask.at]) return null;
  const base = { op: 'summon', id: ask.ally, member: ask.at };
  const ops = [
    ...(ask.damage || ask.temp || ask.max ? [{ ...base, damage: ask.damage, temp: ask.temp, max: ask.max }] : []),
    ...ask.on.map((c) => ({ ...base, condition: c, on: true })),
    ...ask.off.map((c) => ({ ...base, condition: c, on: false })),
  ];
  return makeEvent('summon', { label: allyText(ask), ops, payload: { summon: group.label, member: ask.at } }, now);
}

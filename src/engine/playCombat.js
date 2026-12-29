// =============================================================================
// playCombat: o modo combate leve do play mode
// =============================================================================
// O QUE FAZ
//   O combate do ponto de vista do personagem (pergunta 5):
//   começar rola a iniciativa e abre a rodada 1; "Next turn" avança a rodada,
//   devolve a ação, a ação bônus e a reação, e tira o que expirou por rodada (os
//   efeitos com duração e a concentração da magia que acabou); terminar fecha o
//   combate. A economia do turno (ação, bônus, reação) é marcada sozinha quando um
//   ataque, uma feature ou uma magia a gasta, e pode ser mexida à mão.
//
// FUNÇÕES
//   roundsOf(duration): uma duração do 5etools em rodadas (1 minuto são 10).
//   costOfActivation(type): o custo do turno de uma ativação ('action', 'bonus',
//     'reaction') ou null.
//   startCombatEvent(args): rola a iniciativa e abre a rodada 1. joinFightEvent(args): entra no combate do mestre, na rodada em
//     que ele está (a sessão). firstDamageOps(catalog, now): a redução do primeiro dano, que os dois ligam.
//   nextTurnEvent(args): a rodada seguinte (ou `round`), com a economia de volta e o que expirou.
//   endCombatEvent(args): fecha o combate.
//   overOps(state, clock): o que o relógio acabou (engine/until). timeUpEvent(args): o mesmo como evento, no relógio da mesa.
//   economyOp(state, cost, used): marca ou desmarca um custo do turno.
//   economyEvent(args): marcar ou desmarcar um custo à mão, como evento.
//   withRounds(modifier, state, rounds): o efeito com a duração em rodadas, se em combate.
//   movementLeft(state, speed): os pés que sobram neste turno (o Dash soma um
//     deslocamento inteiro).
//   moveEvent(args), dashEvent(args): andar e o Dash (que pode já andar `feet`
//     pés no mesmo evento, e gasta o `cost` dado: a ação, a Bonus Action do
//     Cunning Action, ou nada quando uma feature já gastou).
//   standFeet(speed, features): os pés que levantar custa. standUpEvent(args): levanta, tira o Prone e gasta os pés.
//   spentOf(used): os três gastos do turno, usados ou não, como os pontos da ordem os leem.
//   actionFree(used), spendUsed(used, cost), extraActionOp(state, entries): a ação a mais do Action Surge (`used.spare`), que a segunda ação gasta.
//   readyEvent(args), readiedReactionEvent(args): o Ready (gasta o custo e guarda o
//     gatilho em `used.readied`) e o gatilho acontecendo (gasta a reação).
//
// DECISÕES E ARMADILHAS
//   - "The first time you take damage after you roll Initiative, you reduce the damage you take by your level" (Nose
//     for Trouble, Vulpera; lido do texto): rolar a iniciativa põe um modificador `reduceNext`, que o
//     primeiro dano consome (playHealth); o fim do combate o tira se não foi usado.
//   - Começo do turno: cada "Next turn" é o começo do turno do personagem. O modificador com `turnTemp`
//     (Heroism: o modificador de conjuração em PV temporários) dá os temporários ali; não somam, fica o maior
//     ("you keep whichever"), e o cartão da rodada mostra quanto entrou (`tempHp`).
//   - O combate é do PERSONAGEM, não da mesa: a rodada avança quando o jogador diz
//     que o turno dele começa ("Next turn"); a ordem dos outros é do mestre.
//   - Expira no começo do turno em que a rodada passa do fim: um efeito de 1
//     minuto (10 rodadas) lançado na rodada 2 some no começo da rodada 12. A
//     concentração da magia que expirou termina junto, com os efeitos dela.
//   - A reação volta no começo do SEU turno (regra), junto com a ação e o bônus.
//   - ECONOMY são os três custos que a barra mostra; SPENDS tem também a ação a mais do Haste (`used.haste`), que não paga outra coisa além
//     do que o efeito lista (`extraAction`).
//   - O MOVIMENTO do turno mora na economia (`used.move` em pés, `used.dash` em
//     vezes): o "Next turn" o zera junto com a ação. O Dash marca a ação (quem usa
//     o Cunning Action desmarca à mão e marca o bônus). Andar mais do que sobra
//     é permitido e aparece negativo (liberdade com aviso).
//   - Levantar custa metade do Speed, para baixo, ou os pés que uma feature diz (Athlete, Drunken Master: 5), lidos do
//     texto dela. Com Speed 0 a regra não deixa levantar: `standFeet` dá null e a linha da condição explica.
//   - O gatilho do Ready mora em `used.readied`: o "Next turn" zera `used` e ele
//     some junto, como manda a regra (vale até o começo do seu próximo turno).
//   - Fora de combate, nada disso pesa: durações por rodada só nascem em combate,
//     e a economia não é marcada.
// -----------------------------------------------------------------------------

import { d20Test } from './dice';
import { makeEvent } from './playState';
import { bonusParts, rngFor, d20Options, testParts } from './playActions';
import { conditionEvent, conditionName, endConcentrationOps } from './playEffects';
import { isOver, soloClock } from './until';
import { plainText } from './playFeatures';

export const ECONOMY = ['action', 'bonus', 'reaction'];

/** Os custos que o turno conta: os três e a ação a mais do Haste. */
export const SPENDS = [...ECONOMY, 'haste'];

const UNIT_ROUNDS = { round: 1, minute: 10, hour: 600 };

/** Uma duração do 5etools em rodadas, ou null (instantânea, permanente, especial). */
export function roundsOf(duration) {
  const d = Array.isArray(duration) ? duration[0] : duration;
  if (d?.type !== 'timed') return null;
  const per = UNIT_ROUNDS[d.duration?.type];
  return per ? per * (Number(d.duration?.amount) || 1) : null;
}

/** O custo do turno de uma ativação. */
export function costOfActivation(type) {
  return ECONOMY.includes(type) ? type : null;
}

/** A feature que reduz o primeiro dano do combate, ligada quando ele começa. */
function firstDamageOps(catalog, now) {
  const nose = (catalog.featureList ?? []).find((f) => FIRST_DAMAGE.test(plainText(f.entries ?? [])));
  const level = Number(catalog.rollData?.details?.level) || 0;
  if (!nose || !level) return [];
  return [{ op: 'modifier', add: { id: `first-damage:${now.getTime?.() ?? Date.now()}`, label: nose.name, source: 'feature', duration: 'manual', reduceNext: level, notes: [`The first damage you take this combat is reduced by ${level}`], effects: [] } }];
}

/** Entra no combate do mestre com a iniciativa que ele já tem, na rodada em que está. */
export function joinFightEvent({ catalog, round = 1, initiative = null, now = new Date() }) {
  return makeEvent('combat', {
    label: 'Combat started',
    ops: [{ op: 'combat', value: { round, initiative, used: {} } }, ...firstDamageOps(catalog, now)],
    payload: { started: true, session: true, effects: [] },
  }, now);
}

/** Rola a iniciativa (com os efeitos) e abre a rodada 1. */
export function startCombatEvent({ catalog, options = {}, rng, now = new Date() }) {
  const rolls = d20Test({
    parts: [...testParts(catalog, { type: 'initiative' }), ...(options.applied?.parts ?? []), ...bonusParts(options)],
    ...d20Options(options),
    data: catalog.rollData,
    rng: rngFor(options, rng),
  });
  return makeEvent('combat', {
    label: 'Combat started',
    ops: [{ op: 'combat', value: { round: 1, initiative: rolls.total, used: {} } }, ...firstDamageOps(catalog, now)],
    payload: { started: true, effects: options.applied?.labels ?? [] },
    rolls,
  }, now);
}

/** A rodada seguinte (ou `round`, a do mestre): a economia volta e o que expirou por rodada sai. */
export function nextTurnEvent({ state, round: to = null, now = new Date() }) {
  const c = state.combat;
  if (!c) return null;
  const round = to ?? c.round + 1;
  const ops = [{ op: 'combat', value: { ...c, round, used: {} } }];
  const ended = [];
  for (const m of state.modifiers ?? []) {
    if (m.rounds && m.startRound != null && round >= m.startRound + m.rounds && !m.concentration) {
      ops.push({ op: 'modifier', remove: m.id });
      ended.push(m.label);
    }
  }
  for (const g of state.summons ?? []) {
    if (g.expiresRound != null && round >= g.expiresRound && !g.concentration) {
      ops.push({ op: 'summon', remove: g.id });
      ended.push(g.label);
    }
  }
  const over = overOps(state, soloClock({ round }));
  ops.push(...over.ops);
  ended.push(...over.ended);
  const conc = state.concentration;
  if (conc?.expiresRound != null && round >= conc.expiresRound) {
    ops.push(...endConcentrationOps(state));
    ended.push(conc.name);
  }
  const removed = new Set(ops.filter((o) => o.op === 'modifier' && o.remove).map((o) => o.remove));
  const turnTemp = Math.max(0, ...(state.modifiers ?? []).filter((m) => !removed.has(m.id)).map((m) => Number(m.turnTemp) || 0));
  const gained = turnTemp > (state.tempHp ?? 0) ? turnTemp - (state.tempHp ?? 0) : 0;
  if (gained) ops.push({ op: 'hp', temp: gained });
  const gone = new Set(ops.filter((o) => o.op === 'summon' && o.remove).map((o) => o.remove));
  const after = (state.summons ?? []).filter((g) => !gone.has(g.id) && (g.turn?.order === 'after' || g.turn?.order === 'shared')).map((g) => g.label);
  return makeEvent('combat', { label: `Round ${round}`, ops, payload: { round, ended, after, ...(gained ? { tempHp: gained } : {}) } }, now);
}

/** Fecha o combate; o que durava até uma vez acaba com ele. */
export function endCombatEvent({ state, now = new Date() }) {
  const unused = (state.modifiers ?? []).filter((m) => m.reduceNext || m.halveNext).map((m) => ({ op: 'modifier', remove: m.id }));
  const over = overOps(state);
  return makeEvent('combat', { label: 'Combat ended', ops: [{ op: 'combat', value: null }, ...unused, ...over.ops], payload: { rounds: state.combat?.round ?? 0, ended: over.ended } }, now);
}

/** O que acabou pelo relógio (sem ele, tudo o que tem prazo): { ops, ended }. */
function overOps(state, clock = null) {
  const done = (until) => until && (!clock || isOver(until, clock));
  const ids = Object.keys(state.until ?? {}).filter((id) => done(state.until[id]));
  const mods = (state.modifiers ?? []).filter((m) => done(m.until));
  return {
    ops: [...ids.map((id) => ({ op: 'condition', id, level: 0 })), ...mods.map((m) => ({ op: 'modifier', remove: m.id }))],
    ended: [...ids.map(conditionName), ...mods.map((m) => m.label)],
  };
}

/** O que acabou no relógio da mesa, entre uma vez e outra; null sem nada. */
export function timeUpEvent({ state, clock, now = new Date() }) {
  const { ops, ended } = overOps(state, clock);
  return ops.length ? makeEvent('condition', { label: `${ended.join(', ')} ended`, ops, payload: { timeUp: true } }, now) : null;
}

const FIRST_DAMAGE = /first time you take damage after you roll initiative, you reduce the damage you take by your level/i;

/** A ação está livre: ainda não foi usada, ou uma feature deu outra. */
export const actionFree = (used) => !used?.action || (used.spare ?? 0) > 0;

/** Os três gastos do turno, usados ou não. */
export const spentOf = (used) => ({ action: !actionFree(used), bonus: !!used?.bonus, reaction: !!used?.reaction });

/** O gasto do turno com mais um custo; a segunda ação sai das que uma feature deu. */
export function spendUsed(used, cost) {
  const spare = cost === 'action' && used?.action ? used.spare ?? 0 : 0;
  return { ...(used ?? {}), [cost]: true, ...(spare > 0 ? { spare: spare - 1 } : {}) };
}

/** A ação a mais de uma feature ("you can take one additional action"), ou null. */
export function extraActionOp(state, entries) {
  if (!state.combat || !/you can take one additional action/i.test(plainText(entries ?? []))) return null;
  const used = state.combat.used ?? {};
  return { op: 'combat', value: { ...state.combat, used: { ...used, spare: (used.spare ?? 0) + 1 } } };
}

/** Marca (ou desmarca) um custo do turno; fora de combate, nada. */
export function economyOp(state, cost, used = true) {
  if (!state.combat || !SPENDS.includes(cost)) return null;
  return { op: 'combat', value: { ...state.combat, used: used ? spendUsed(state.combat.used, cost) : { ...(state.combat.used ?? {}), [cost]: used } } };
}

/** Marcar ou desmarcar à mão um custo do turno (o ataque de oportunidade, o engano). */
export function economyEvent({ state, cost, used, now = new Date() }) {
  const op = economyOp(state, cost, used);
  const name = cost === 'bonus' ? 'Bonus action' : cost === 'reaction' ? 'Reaction' : 'Action';
  return makeEvent('combat', { label: `${name} ${used ? 'used' : 'back'}`, ops: op ? [op] : [], payload: { economy: cost, used } }, now);
}

/** O efeito com a duração em rodadas, contada desta rodada; fora de combate, igual. */
export function withRounds(modifier, state, rounds) {
  if (!state.combat || !rounds) return modifier;
  return { ...modifier, rounds, startRound: state.combat.round };
}

/** Os pés que sobram neste turno; fora de combate, o deslocamento inteiro. */
export function movementLeft(state, speed) {
  const used = state.combat?.used ?? {};
  return (speed ?? 0) * (1 + (used.dash ?? 0)) - (used.move ?? 0);
}

/** Gastar `feet` pés de movimento neste turno; `text` diz o que se fez ("Climbed 15 ft") e `rule` a regra que o histórico abre. */
export function moveEvent({ state, feet, speed, text = null, rule = null, now = new Date() }) {
  const used = state.combat?.used ?? {};
  const move = Math.max(0, (used.move ?? 0) + Math.trunc(Number(feet) || 0));
  const ops = state.combat ? [{ op: 'combat', value: { ...state.combat, used: { ...used, move } } }] : [];
  const left = (speed ?? 0) * (1 + (used.dash ?? 0)) - move;
  return makeEvent('combat', { label: text ?? `Moved ${feet} ft`, ops, payload: { moved: Number(feet), left, ...(rule ? { rule } : {}) } }, now);
}

const CHEAP_STAND = /(?:right yourself with only|stand up by spending|standing up uses only) (\d+) feet/i;

/** Os pés que levantar custa: metade do Speed ou os de uma feature, o que for menor; null com Speed 0. */
export function standFeet(speed, features = []) {
  if (!(speed > 0)) return null;
  const cheap = features.map((f) => Number(plainText(f.entries ?? []).match(CHEAP_STAND)?.[1])).filter((n) => n > 0);
  return Math.min(Math.floor(speed / 2), ...cheap);
}

/** Levantar: o Prone acaba e os pés saem do turno. */
export function standUpEvent({ state, feet, speed, now = new Date() }) {
  const move = moveEvent({ state, feet, speed, now });
  return { ...move, label: 'Stood up', ops: [...conditionEvent({ state, id: 'prone', level: 0, now }).ops, ...move.ops] };
}

/** O Dash: mais um deslocamento neste turno, gastando a ação; `feet` já anda junto. */
export function dashEvent({ state, speed, feet = 0, text = null, cost = 'action', now = new Date() }) {
  const used = state.combat?.used ?? {};
  const dash = (used.dash ?? 0) + 1;
  const moved = Math.max(0, Math.trunc(Number(feet) || 0));
  const move = (used.move ?? 0) + moved;
  const spent = SPENDS.includes(cost) ? spendUsed(used, cost) : used;
  const ops = state.combat ? [{ op: 'combat', value: { ...state.combat, used: { ...spent, dash, move } } }] : [];
  const left = (speed ?? 0) * (1 + dash) - move;
  return makeEvent('combat', { label: moved ? `Dash, ${text ? text.toLowerCase() : `${moved} ft`}` : 'Dash', ops, payload: { dash: true, moved, left } }, now);
}

/**
 * O Ready: gasta o custo agora e guarda o gatilho até o seu próximo turno.
 * @param {{ state: object, trigger: string, cost?: string, now?: Date }} args
 */
export function readyEvent({ state, trigger, cost = 'action', now = new Date() }) {
  const text = String(trigger ?? '').trim() || 'a trigger';
  const used = state.combat?.used ?? {};
  const spent = ECONOMY.includes(cost) ? spendUsed(used, cost) : used;
  const ops = state.combat ? [{ op: 'combat', value: { ...state.combat, used: { ...spent, readied: text } } }] : [];
  return makeEvent('combat', { label: `Ready: ${text}`, ops, payload: { readied: text } }, now);
}

/** O gatilho do Ready aconteceu: gasta a reação e esquece o gatilho. */
export function readiedReactionEvent({ state, now = new Date() }) {
  const used = { ...(state.combat?.used ?? {}) };
  const text = used.readied ?? null;
  delete used.readied;
  const ops = state.combat ? [{ op: 'combat', value: { ...state.combat, used: { ...used, reaction: true } } }] : [];
  return makeEvent('combat', { label: text ? `Readied action: ${text}` : 'Readied action', ops, payload: { readied: text } }, now);
}

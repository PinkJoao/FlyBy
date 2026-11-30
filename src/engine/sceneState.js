// =============================================================================
// sceneState: o jogo de uma cena do mestre como LOG de eventos (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   O documento de jogo de uma cena (tabela `scenePlay`) no molde do play mode do jogador
//   (engine/playState): `{ sceneId, version, baseline, events, cursor }`; o estado é o baseline
//   com os eventos até o cursor, e desfazer, refazer e gravar são os mesmos de lá. O estado:
//   - `members`: um por monstro ou NPC em jogo, com o dano, o temporário, o ajuste do máximo,
//     as condições, os efeitos e o gasto (`recharge:<seção>:<i>`, `day:<seção>:<i>`, `legendary`);
//   - `initiative`: a iniciativa de cada grupo, só enquanto o combate dura (DDL-0364);
//   - `combat`: `{ on, round, turn }`, o turno pelo id do grupo.
//   Os GRUPOS vêm do elenco da cena (sceneGroups): um grupo por monstro (com um membro por
//   cópia), um por NPC e um por jogador (sem membro: do jogador nada é guardado além da iniciativa).
//
// FUNÇÕES
//   num(n), clamp(n, lo, hi), cap(word), signed(n): números e textos.
//   Estado e documento
//     emptySceneState(), emptyMember(): o estado e o membro descansados.
//     applySceneOp(state, op), applySceneEvent(state, event): o redutor puro.
//     createSceneDoc(sceneId), normalizeSceneDoc(raw, sceneId), currentSceneState(doc).
//   Leitura
//     sceneGroups(scene, adventure, npcs): os grupos do elenco, na ordem do elenco.
//     memberOf(state, id), memberView(state, id, max): o membro e o PV atual.
//     defensesOf(stats): as defesas do bloco como listas de tipos (o formato do playHealth).
//     initiativeOrder(state, groups): os grupos com iniciativa, da maior para a menor.
//     conditionRoll(conditions, roll): a vantagem, a desvantagem e a falha automática das condições.
//     memberRollEffects(conditions, roll): as mesmas condições como efeitos do diálogo de rolagem do jogador.
//     rechargeKeys(stats): as ações com recarga, pela chave do gasto.
//   Eventos (o que a tela grava)
//     testEvent(opts): um teste de d20 (ataque, teste, salvaguarda, iniciativa) de um membro.
//     damageRollEvent(opts): a rolagem de dano de uma ação.
//     hurtEvent(opts): dano em um ou vários membros (o Hurt e o "Apply to").
//     healEvent(opts): cura, temporário ou máximo num membro.
//     markEvent(opts): uma condição ou um efeito posto ou tirado.
//     spendEvent(opts), rechargeEvent(opts), legendaryEvent(opts): gastar e recuperar.
//     startCombatEvent(opts), nextTurnEvent(opts), endCombatEvent(opts): o combate.
//     playerInitiativeEvent(opts): a iniciativa de um jogador mudada à mão.
//     playerNoteEvent(opts): o que um jogador fez, anotado pelo mestre.
//
// DECISÕES E ARMADILHAS
//   - O redutor só aplica as operações que o evento leva; quem cria o evento lê o bloco (o máximo,
//     as defesas, as recargas). O replay não muda se o bloco mudar depois (como o playState).
//   - `hp` { member, damage, temp, max }: somas, com piso 0 no dano e no temporário; o criador prende
//     o dano ao máximo. `max` soma ao ajuste do máximo (`maxDelta`).
//   - `combat` com `on: false` esquece a iniciativa de todos (o número dos jogadores só vale no combate).
//   - Operação desconhecida é ignorada e o evento fica (carga, §6.3), como no playState.
//   - Os cards usam os tipos de evento do PlayHistory do jogador (check, attack, damageRoll, damage,
//     heal, tempHp, condition, modifier, use, combat) e três novos (recharge, legendary, note).
//   - O começo do turno de um grupo (E5): o nextTurnEvent rola a recarga de cada ação gasta e devolve as
//     ações lendárias de cada membro vivo, no mesmo evento (um desfazer desfaz tudo).
//   - As condições mudam a rolagem pelas CONDITIONS do play mode (engine/playEffects): o `includes`
//     (Paralyzed traz Incapacitated) é seguido; a Exhaustion ainda não tem conta aqui.
//   - Na iniciativa, o empate fica com quem tem o bônus maior, depois com a ordem do elenco.
//   - testEvent e damageRollEvent recebem as `options` do diálogo de rolagem do jogador (DDL-0375): o modo (vantagem e
//     desvantagem somam às das condições, como no play mode), o bônus livre e os dados da mesa (`manual`), pelos
//     mesmos bonusParts, modeFlags e rngFor do engine/playActions. A parte fixa leva o nome que o jogo usa
//     (PART_LABEL), e o d20 em destaque a mostra. Com o diálogo, as condições chegam como efeitos já escolhidos
//     (`options.applied`, de memberRollEffects + applyEffects): o mestre pode desligar uma; sem ele (o atalho com Shift,
//     a iniciativa do começo do combate) valem todas, pelo conditionRoll.
// -----------------------------------------------------------------------------

import { d20Test, rollFormula, rollParts } from './dice';
import { adjustDamage, saveDamage, traitFor } from './playHealth';
import { CONDITIONS, conditionEffects, conditionId } from './playEffects';
import { makeEvent } from './playState';
import { bonusParts, modeFlags, rngFor } from './playActions';

const PART_LABEL = { attack: 'Attack', save: 'Save bonus', check: 'Modifier', initiative: 'Initiative bonus' };

export const SCENE_DOC_VERSION = 1;

const num = (n) => (Number.isFinite(Number(n)) ? Number(n) : 0);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const cap = (word) => String(word ?? '').replace(/^./, (c) => c.toUpperCase());
const signed = (n) => (n >= 0 ? `+${n}` : String(n));

/** O estado de uma cena sem nada jogado. */
export function emptySceneState() {
  return { members: {}, initiative: {}, combat: { on: false, round: 0, turn: null } };
}

/** Um membro sem dano, sem marcas e sem gasto. */
export function emptyMember() {
  return { damage: 0, temp: 0, maxDelta: 0, conditions: [], effects: [], spent: {} };
}

/** O membro no estado (o vazio se ainda não foi tocado). */
export function memberOf(state, id) {
  return { ...emptyMember(), ...(state.members?.[id] ?? {}) };
}

/** O redutor: aplica uma operação e devolve o estado novo. */
export function applySceneOp(state, op) {
  if (!op || typeof op !== 'object') return state;
  const withMember = (id, fn) => ({ ...state, members: { ...state.members, [id]: fn(memberOf(state, id)) } });
  switch (op.op) {
    case 'hp':
      return withMember(op.member, (m) => ({
        ...m,
        damage: Math.max(0, m.damage + num(op.damage)),
        temp: Math.max(0, m.temp + num(op.temp)),
        maxDelta: m.maxDelta + num(op.max),
      }));
    case 'condition':
    case 'effect': {
      const field = op.op === 'condition' ? 'conditions' : 'effects';
      return withMember(op.member, (m) => ({
        ...m,
        [field]: op.on ? [...m[field].filter((x) => x !== op.name), op.name] : m[field].filter((x) => x !== op.name),
      }));
    }
    case 'spend':
      return withMember(op.member, (m) => {
        const left = Math.max(0, num(m.spent[op.key]) + num(op.amount ?? 1));
        const spent = { ...m.spent };
        if (left) spent[op.key] = left;
        else delete spent[op.key];
        return { ...m, spent };
      });
    case 'restore':
      return withMember(op.member, (m) => {
        const spent = { ...m.spent };
        delete spent[op.key];
        return { ...m, spent };
      });
    case 'initiative': {
      const initiative = { ...state.initiative };
      if (op.value == null) delete initiative[op.group];
      else initiative[op.group] = num(op.value);
      return { ...state, initiative };
    }
    case 'combat': {
      const combat = { ...state.combat };
      for (const k of ['on', 'round', 'turn']) if (k in op) combat[k] = op[k];
      return { ...state, combat, ...(op.on === false ? { initiative: {} } : {}) };
    }
    default:
      return state;
  }
}

/** Aplica todas as operações de um evento. */
export function applySceneEvent(state, event) {
  return (event?.ops ?? []).reduce(applySceneOp, state);
}

/** Um documento de jogo novo para a cena. */
export function createSceneDoc(sceneId) {
  return { sceneId, version: SCENE_DOC_VERSION, baseline: emptySceneState(), events: [], cursor: 0 };
}

/** Coerção defensiva de um documento salvo (ou ausente). */
export function normalizeSceneDoc(raw, sceneId) {
  if (!raw || typeof raw !== 'object') return createSceneDoc(sceneId);
  const b = raw.baseline && typeof raw.baseline === 'object' ? raw.baseline : {};
  const base = emptySceneState();
  const baseline = {
    members: b.members && typeof b.members === 'object' ? { ...b.members } : {},
    initiative: b.initiative && typeof b.initiative === 'object' ? { ...b.initiative } : {},
    combat: { ...base.combat, ...(b.combat && typeof b.combat === 'object' ? b.combat : {}) },
  };
  const events = Array.isArray(raw.events) ? raw.events.filter((e) => e && typeof e === 'object') : [];
  const cursor = clamp(Number.isInteger(raw.cursor) ? raw.cursor : events.length, 0, events.length);
  return { sceneId: raw.sceneId ?? sceneId, version: SCENE_DOC_VERSION, baseline, events, cursor };
}

/** O estado no cursor. */
export function currentSceneState(doc) {
  return doc.events.slice(0, doc.cursor).reduce(applySceneEvent, doc.baseline);
}

/**
 * Os grupos da cena: os jogadores do grupo da aventura, os NPCs e os monstros do elenco.
 * @returns {{ id: string, kind: 'player'|'npc'|'monster', name: string, ref: object|string, members: string[] }[]}
 */
export function sceneGroups(scene, adventure, npcs = []) {
  const groups = (adventure?.party ?? []).map((p) => ({ id: `p:${p.id}`, kind: 'player', name: p.name || 'Unnamed player', ref: p.id, members: [] }));
  for (const p of scene?.participants ?? []) {
    if (p.kind === 'npc') {
      const npc = npcs.find((n) => n.id === p.ref);
      if (!npc) continue;
      const id = `n:${npc.id}`;
      groups.push({ id, kind: 'npc', name: npc.name || npc.creature?.name || 'Unnamed NPC', ref: npc.creature, npcId: npc.id, members: [`${id}#1`] });
    } else if (p.kind === 'monster') {
      const id = `m:${p.ref.name}|${p.ref.source}`;
      const count = Math.max(1, num(p.count) || 1);
      groups.push({ id, kind: 'monster', name: p.ref.name, ref: p.ref, members: Array.from({ length: count }, (_, i) => `${id}#${i + 1}`) });
    }
  }
  return groups;
}

/** O PV de um membro: atual, máximo e temporário, e se caiu. */
export function memberView(state, id, baseMax) {
  const m = memberOf(state, id);
  const max = Math.max(0, num(baseMax) + m.maxDelta);
  const current = clamp(max - m.damage, 0, max);
  return { ...m, current, max, down: max > 0 && current === 0 };
}

/** As defesas do bloco como listas de tipos; uma defesa condicional entra pelos tipos que nomeia. */
export function defensesOf(stats) {
  const flat = (list, key) => (list ?? []).flatMap((x) => (typeof x === 'string' ? [x] : flat(x?.[key], key)));
  const d = stats?.defenses ?? {};
  return {
    resist: [...new Set(flat(d.resist, 'resist').map((t) => t.toLowerCase()))],
    immune: [...new Set(flat(d.immune, 'immune').map((t) => t.toLowerCase()))],
    vulnerable: [...new Set(flat(d.vulnerable, 'vulnerable').map((t) => t.toLowerCase()))],
  };
}

/**
 * A ordem do combate: os grupos com iniciativa, da maior para a menor.
 * @param {object} state
 * @param {{ id: string }[]} groups
 * @param {Record<string, number>} [bonus] o bônus de iniciativa de cada grupo, para o empate.
 */
export function initiativeOrder(state, groups, bonus = {}) {
  const at = new Map(groups.map((g, i) => [g.id, i]));
  return groups
    .filter((g) => state.initiative?.[g.id] != null)
    .sort((a, b) => state.initiative[b.id] - state.initiative[a.id] || num(bonus[b.id]) - num(bonus[a.id]) || at.get(a.id) - at.get(b.id));
}

/**
 * O que as condições fazem numa rolagem de d20.
 * @param {string[]} conditions os nomes das condições do membro.
 * @param {{ kind: 'attack'|'check'|'save'|'initiative', ability?: string }} roll
 */
export function conditionRoll(conditions, roll) {
  const ids = new Set();
  const visit = (id) => {
    if (!CONDITIONS[id] || ids.has(id)) return;
    ids.add(id);
    for (const inner of CONDITIONS[id].includes ?? []) visit(inner);
  };
  for (const name of conditions ?? []) visit(conditionId(name));
  const out = { advantage: 0, disadvantage: 0, autoFail: false, labels: [] };
  for (const id of ids) {
    const c = CONDITIONS[id];
    const mode = roll.kind === 'attack' ? c.attack : roll.kind === 'check' ? c.check : roll.kind === 'initiative' ? c.initiative : null;
    const saveDis = roll.kind === 'save' && (c.saveDis ?? []).includes(roll.ability);
    const fails = roll.kind === 'save' && (c.autoFail ?? []).includes(roll.ability);
    if (mode === 'adv') out.advantage += 1;
    if (mode === 'dis' || saveDis) out.disadvantage += 1;
    if (fails) out.autoFail = true;
    if (mode || saveDis || fails) out.labels.push(c.name);
  }
  return out;
}

/** As ações com recarga do bloco: a chave do gasto, o nome e o número que a devolve. */
export function rechargeKeys(stats) {
  const out = [];
  for (const section of ['actions', 'bonus', 'reactions', 'legendary']) {
    (stats?.[section] ?? []).forEach((a, i) => {
      if (a.recharge) out.push({ key: `recharge:${section}:${i}`, name: a.name, recharge: a.recharge });
    });
  }
  return out;
}

/**
 * Os efeitos das condições de um membro numa rolagem, no formato do diálogo de rolagem do jogador (sem a exaustão).
 * @param {string[]} conditions os nomes das condições do membro.
 * @param {{ kind: 'attack'|'check'|'save'|'initiative', ability?: string }} roll
 */
export function memberRollEffects(conditions, roll) {
  return conditionEffects({ conditions: Object.fromEntries((conditions ?? []).map((n) => [conditionId(n), 1])) }, roll, { exhaustion: false });
}

/**
 * Um teste de d20 de um membro: ataque, teste, salvaguarda ou iniciativa.
 * @param {{ label: string, bonus: number, kind: 'attack'|'check'|'save'|'initiative', ability?: string, conditions?: string[], options?: object, payload?: object, rng?: Function, now?: Date }} opts
 */
export function testEvent({ label, bonus, kind, ability, conditions = [], options = {}, payload = {}, rng, now = new Date() }) {
  const a = options.applied;
  const effects = a ? { advantage: a.advantage, disadvantage: a.disadvantage, autoFail: a.autoFail, labels: a.labels } : conditionRoll(conditions, { kind, ability });
  const mode = modeFlags(options.mode);
  const rolls = d20Test({
    parts: [{ label: PART_LABEL[kind] ?? 'Modifier', formula: num(bonus) }, ...bonusParts(options)],
    advantage: effects.advantage + mode.advantage,
    disadvantage: effects.disadvantage + mode.disadvantage,
    physical: (options.manual ?? []).some((v) => Number.isFinite(v)),
    rng: rngFor(options, rng),
  });
  return makeEvent(kind === 'attack' ? 'attack' : 'check', {
    label,
    rolls,
    payload: { ...payload, mode: rolls.mode, effects: effects.labels, ...(effects.autoFail ? { autoFail: true } : {}) },
  }, now);
}

/**
 * A rolagem de dano de uma ação (todas as partes dela; o crítico dobra os dados).
 * @param {{ label: string, damage: { formula: string, type?: string }[], critical?: boolean, options?: object, payload?: object, rng?: Function, now?: Date }} opts
 */
export function damageRollEvent({ label, damage, critical = false, options = {}, payload = {}, rng, now = new Date() }) {
  const parts = [...damage.map((d) => ({ label: d.type ? cap(d.type) : 'Damage', formula: d.formula })), ...bonusParts(options)];
  const rolls = rollParts(parts, { critical, rng: rngFor(options, rng) });
  const types = [...new Set(damage.map((d) => d.type).filter(Boolean))];
  return makeEvent('damageRoll', { label, rolls, payload: { ...payload, types, critical } }, now);
}

/**
 * Dano em um ou vários membros, cada um pelas defesas dele; o temporário absorve primeiro.
 * @param {{ state: object, targets: { member: string, name: string, max: number, defenses?: object }[], amount: number, type?: string, save?: string|null, affectMax?: boolean, label?: string, now?: Date }} opts
 */
export function hurtEvent({ state, targets, amount, type = '', save = null, affectMax = false, label, now = new Date() }) {
  const ops = [];
  const lines = [];
  let first = null;
  for (const t of targets) {
    const v = memberView(state, t.member, t.max);
    const trait = traitFor({ defenses: t.defenses ?? {} }, type);
    const taken = adjustDamage(saveDamage(amount, save), trait);
    const toTemp = Math.min(v.temp, taken);
    const toHp = Math.min(taken - toTemp, v.current);
    ops.push({ op: 'hp', member: t.member, damage: toHp, temp: -toTemp, ...(affectMax ? { max: -(taken - toTemp) } : {}) });
    const to = Math.max(0, v.current - toHp);
    const extra = [trait && { immune: 'immune', resist: 'resisted', vulnerable: 'vulnerable', 'resist+vulnerable': 'resisted, vulnerable' }[trait], toTemp && `${toTemp} from temporary`].filter(Boolean);
    lines.push(`${t.name}: ${taken} damage${extra.length ? ` (${extra.join(', ')})` : ''}, ${v.current} to ${to} HP${to === 0 ? ', down' : ''}`);
    first ??= { taken, trait };
  }
  const single = targets.length === 1;
  return makeEvent('damage', {
    label: label ?? (single ? `${targets[0].name} takes damage` : `Damage to ${targets.length} creatures`),
    ops,
    payload: {
      taken: single ? first?.taken ?? 0 : num(amount),
      type: type || undefined,
      ...(single && first?.trait ? { trait: first.trait } : {}),
      ...(save ? { notes: [save === 'saved' ? 'Saved: half damage' : 'Failed the save'] } : {}),
      lines,
      targets: targets.map((t) => t.member),
    },
  }, now);
}

/**
 * Cura, temporário ou máximo num membro (o que o HealPanel devolve).
 * @param {{ state: object, member: string, name: string, max: number, kind: 'heal'|'temp'|'max', amount: number, replace?: boolean, now?: Date }} opts
 */
export function healEvent({ state, member, name, max, kind, amount, replace = false, now = new Date() }) {
  const v = memberView(state, member, max);
  const n = Math.max(0, Math.floor(num(amount)));
  if (kind === 'temp') {
    const to = replace ? n : Math.max(v.temp, n);
    return makeEvent('tempHp', {
      label: `${name}: temporary hit points`,
      ops: [{ op: 'hp', member, temp: to - v.temp }],
      payload: { from: v.temp, to, amount: n, ...(to === v.temp && v.temp > n ? { kept: true } : {}) },
    }, now);
  }
  if (kind === 'max') {
    return makeEvent('maxHp', {
      label: `${name}: hit point maximum`,
      ops: [{ op: 'hp', member, max: n }],
      payload: { amount: n, from: v.max, to: v.max + n },
    }, now);
  }
  const healed = Math.min(n, v.max - v.current);
  return makeEvent('heal', {
    label: `${name} heals`,
    ops: [{ op: 'hp', member, damage: -healed }],
    payload: { healed, from: v.current, to: v.current + healed },
  }, now);
}

/** Uma condição ou um efeito posto (`on`) ou tirado num membro. */
export function markEvent({ member, name, what, mark, on, now = new Date() }) {
  const condition = what === 'condition';
  return makeEvent(condition ? 'condition' : 'modifier', {
    label: on ? `${name}: ${mark}` : `${name}: ${mark} ended`,
    ops: [{ op: condition ? 'condition' : 'effect', member, name: mark, on }],
    payload: { lines: [on ? (condition ? 'Condition added' : 'Effect added') : (condition ? 'Condition removed' : 'Effect removed')] },
  }, now);
}

/**
 * Usar uma ação com recarga ou com usos por dia: gasta, e o card diz a CD.
 * @param {{ member: string, name: string, action: object, section: string, index: number, now?: Date }} opts
 */
export function spendEvent({ member, name, action, section, index, now = new Date() }) {
  const ops = [];
  if (action.recharge) ops.push({ op: 'spend', member, key: `recharge:${section}:${index}` });
  if (action.perDay) ops.push({ op: 'spend', member, key: `day:${section}:${index}` });
  return makeEvent('use', {
    label: `${name}: ${action.name}`,
    ops,
    payload: {
      ...(action.save ? { save: { dc: action.save.dc, abilities: [String(action.save.ability ?? '').toUpperCase()] } } : {}),
      types: action.damage?.map((d) => d.type).filter(Boolean) ?? [],
      lines: [action.recharge ? 'Spent until it recharges' : action.perDay ? `${action.perDay} per day` : 'Used'].filter(Boolean),
      member,
      actionKey: `${section}:${index}`,
    },
  }, now);
}

/** Rola a recarga (1d6) de uma ação gasta; com o número, ela volta. */
export function rechargeEvent({ member, name, action, key, rng, now = new Date() }) {
  const roll = rollFormula('1d6', rng ? { rng } : {});
  const back = roll.total >= action.recharge;
  return makeEvent('recharge', {
    label: `${name}: ${action.name} recharge`,
    rolls: { total: roll.total, parts: [{ label: `Recharge ${action.recharge === 6 ? '6' : `${action.recharge}-6`}`, formula: '1d6', total: roll.total, groups: roll.groups }] },
    ops: back ? [{ op: 'restore', member, key }] : [],
    payload: { lines: [back ? 'Ready again' : 'Still spent'] },
  }, now);
}

/** Gastar uma ação lendária (`spend`) ou devolver todas (`refill`). */
export function legendaryEvent({ member, name, mode, now = new Date() }) {
  return makeEvent('legendary', {
    label: mode === 'spend' ? `${name}: legendary action` : `${name}: legendary actions back`,
    ops: [mode === 'spend' ? { op: 'spend', member, key: 'legendary' } : { op: 'restore', member, key: 'legendary' }],
    payload: { lines: [mode === 'spend' ? 'One spent' : 'All back'] },
  }, now);
}

/**
 * Começa o combate: cada monstro e NPC rola a iniciativa do grupo (uma por grupo, a regra do DMG,
 * com as condições do primeiro membro); cada jogador traz o número que disse ou um d20 puro.
 * @param {{ state: object, groups: object[], bonus: Record<string, number>, conditions?: Record<string, string[]>, players?: Record<string, number|null>, rng?: Function, now?: Date }} opts
 */
export function startCombatEvent({ state, groups, bonus = {}, conditions = {}, players = {}, rng, now = new Date() }) {
  const ops = [];
  const parts = [];
  const lines = [];
  const after = { ...state, initiative: {} };
  for (const g of groups) {
    let value;
    if (g.kind === 'player') {
      const said = players[g.id];
      if (said != null && Number.isFinite(Number(said))) {
        value = num(said);
        lines.push(`${g.name}: ${value}`);
      } else {
        const r = d20Test(rng ? { rng } : {});
        value = r.total;
        parts.push({ ...r.parts[0], label: g.name, total: r.total });
      }
    } else {
      const fx = conditionRoll(conditions[g.id] ?? [], { kind: 'initiative' });
      const r = d20Test({ parts: [{ label: 'Initiative', formula: num(bonus[g.id]) }], advantage: fx.advantage, disadvantage: fx.disadvantage, ...(rng ? { rng } : {}) });
      value = r.total;
      parts.push({ label: g.name, formula: `1d20${signed(num(bonus[g.id]))}`, total: r.total, groups: r.parts.flatMap((p) => p.groups) });
    }
    ops.push({ op: 'initiative', group: g.id, value });
    after.initiative[g.id] = value;
  }
  const order = initiativeOrder(after, groups, bonus);
  ops.push({ op: 'combat', on: true, round: 1, turn: order[0]?.id ?? null });
  return makeEvent('combat', {
    label: 'Combat starts',
    rolls: parts.length ? { parts } : null,
    ops,
    payload: { round: 1, started: true, lines: [...lines, order[0] ? `First: ${order[0].name}` : ''].filter(Boolean) },
  }, now);
}

/**
 * O próximo turno: a vez passa ao próximo grupo (depois do último, a rodada sobe). No começo do turno
 * de um monstro ou NPC, cada membro vivo rola a recarga do que gastou e recupera as ações lendárias.
 * @param {{ state: object, groups: object[], bonus?: Record<string, number>, statsOf: (group: object) => object|null, maxOf: (group: object) => number, rng?: Function, now?: Date }} opts
 */
export function nextTurnEvent({ state, groups, bonus = {}, statsOf, maxOf, rng, now = new Date() }) {
  const order = initiativeOrder(state, groups, bonus);
  if (!order.length) return null;
  const at = order.findIndex((g) => g.id === state.combat.turn);
  const wrap = at === -1 || at === order.length - 1;
  const next = wrap ? order[0] : order[at + 1];
  const round = wrap && at !== -1 ? state.combat.round + 1 : Math.max(1, state.combat.round);
  const ops = [{ op: 'combat', round, turn: next.id }];
  const parts = [];
  const lines = [];
  const stats = next.kind === 'player' ? null : statsOf(next);
  if (stats) {
    const recharges = rechargeKeys(stats);
    next.members.forEach((member, i) => {
      const v = memberView(state, member, maxOf(next));
      if (v.down) return;
      const who = next.members.length > 1 ? `${next.name} ${i + 1}` : next.name;
      for (const r of recharges) {
        if (!v.spent[r.key]) continue;
        const roll = rollFormula('1d6', rng ? { rng } : {});
        const back = roll.total >= r.recharge;
        parts.push({ label: `${who}: ${r.name}`, formula: '1d6', total: roll.total, groups: roll.groups });
        lines.push(`${who}: ${r.name} ${back ? 'recharged' : 'still spent'} (${roll.total})`);
        if (back) ops.push({ op: 'restore', member, key: r.key });
      }
      if (stats.legendaryActions && v.spent.legendary) {
        ops.push({ op: 'restore', member, key: 'legendary' });
        lines.push(`${who}: legendary actions back`);
      }
    });
  }
  return makeEvent('combat', {
    label: `${next.name}'s turn`,
    rolls: parts.length ? { parts } : null,
    ops,
    payload: { round, turn: next.id, lines: [wrap && at !== -1 ? `Round ${round}` : '', ...lines].filter(Boolean) },
  }, now);
}

/** Fim do combate: a iniciativa de todos é esquecida. */
export function endCombatEvent({ state, now = new Date() }) {
  return makeEvent('combat', {
    label: 'Combat ends',
    ops: [{ op: 'combat', on: false, round: 0, turn: null }],
    payload: { lines: [`After ${state.combat.round} round${state.combat.round === 1 ? '' : 's'}`] },
  }, now);
}

/** A iniciativa de um jogador mudada à mão, durante o combate. */
export function playerInitiativeEvent({ group, name, value, now = new Date() }) {
  return makeEvent('combat', {
    label: `${name}: initiative ${value}`,
    ops: [{ op: 'initiative', group, value: num(value) }],
    payload: { lines: ['Set by hand'] },
  }, now);
}

/**
 * O que um jogador fez, anotado pelo mestre: o que, um texto, os alvos e o dano. Com `apply`, o
 * dano tira os PV dos monstros e NPCs alvo (os jogadores alvo só entram no texto).
 * @param {{ state: object, player: string, what: string, text?: string, targets?: object[], amount?: number, type?: string, apply?: boolean, now?: Date }} opts
 */
export function playerNoteEvent({ state, player, what, text = '', targets = [], amount = 0, type = '', apply = false, now = new Date() }) {
  const n = Math.max(0, Math.floor(num(amount)));
  const hits = apply && n > 0 ? hurtEvent({ state, targets: targets.filter((t) => t.member), amount: n, type }) : null;
  const names = targets.map((t) => t.name);
  const lines = [
    text,
    names.length ? `Target${names.length === 1 ? '' : 's'}: ${names.join(', ')}` : '',
    n > 0 ? `${n}${type ? ` ${type}` : ''} damage` : '',
    ...(hits?.payload.lines ?? []),
  ].filter(Boolean);
  return makeEvent('note', {
    label: `${player}: ${what}`,
    ops: hits?.ops ?? [],
    payload: { lines, logged: true, player },
  }, now);
}

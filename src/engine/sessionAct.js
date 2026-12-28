// =============================================================================
// sessionAct: o que o jogador fez, a caminho do histórico do mestre
// =============================================================================
// O QUE FAZ
//   Tira de uma rolagem da ficha (ataque, dano, cura, magia com salvaguarda) o que o mestre precisa para aplicá-la: os totais, os tipos de
//   dano, a CD e os alvos escolhidos; lê o que chega, junta o dano ao ataque dele e o transforma no turno já preenchido do mestre.
//
// FUNÇÕES
//   actOf(event, { targets, economy }): a mensagem de um evento da ficha, ou null quando não há o que mandar.
//   damageLines(event): o dano por tipo, na ordem das partes.
//   readAct(raw): a mensagem recebida, ou null.
//   actText(act): "18 to hit", "9 slashing + 4 fire damage, DC 15 Dexterity save", "9 HP healed".
//   mergeAct(acts, item): a lista do mestre com mais um `{ from, act, fight, round }`: o dano entra no ataque da mesma arma que o esperava no
//     mesmo combate, e uma rolagem refeita troca a antiga; a que já está na lista não entra de novo.
//   ageOf(item, stage): 'late' (de um combate que acabou, ou de outro), a rodada em que foi feito, se já passou, ou null.
//   unact(acts, from, id): a lista sem o que o jogador desfez, ou null se não estava nela; o ataque volta quando só o dano saiu.
//   draftOf(base, act, targets): o rascunho do turno (composerDraft) preenchido, na última etapa.
//   dropAct(doc, from, id): a cena sem o evento já aplicado, com ele em `dropped`, ou null.
//   resultText(name, log): o que o jogador ouve de volta ("Longsword: Ogre 1 hit"), ou null.
//   hitOfAct(act, outcome, targets), readHit(raw): o resultado de um ataque para a ficha ('hit', 'crit' ou 'miss'), e a leitura dele.
//   healActEvent({ player, act, state, targets }): a cura de um jogador em criaturas da cena, e o que vai aos jogadores ligados.
//   sentOf(player, log): os pedidos que o turno de um jogador manda aos outros jogadores ligados que ele atingiu.
//   Por dentro: int(v, min, max), word(v, max): um número e um texto dentro do limite. baseName(name): sem o "(reroll)" e parecidos.
//     swap(acts, at, act): a lista com outra ação num lugar.
//
// DECISÕES E ARMADILHAS
//   - O tipo de cada parte do dano está no rótulo dela, entre parênteses ("Divine Smite (radiant)") ou sozinho ("fire", numa feature);
//     sem ele, é o do ataque.
//   - Numa feature com dano e salvaguarda, passar vale metade: a exceção cabe no "Change".
//   - Sem alvo escolhido a mensagem vai assim mesmo, e o mestre escolhe; a cura só vai com alvo, porque a própria ficha já aplica a dela.
//   - Uma marca (Hex, Hunter's Mark) vai como magia sem salvaguarda, com o alvo e a escolha: o mestre a põe na criatura.
//   - Nada aqui muda um PV: o mestre toca em Apply. A cobertura, uma reação ou uma regra da casa cabem no "Change" do cartão.
//   - `hit` (o ataque já juntado) só nasce em mergeAct: o que vier de fora com esse nome é ignorado.
//   - O jogador ouve só acertou, errou, salvou ou falhou: nunca a CA, os PV nem a resistência.
//   - Num dano de tipos misturados com salvaguarda, o pedido a outro jogador leva o total sem tipo: é uma salvaguarda só.
// -----------------------------------------------------------------------------

import { healEvent, TELL } from './sceneState';
import { newAsk } from './sessionAsk';
import { makeEvent } from './playState';
import { ABILITY_NAME } from './playChecks';
import { DAMAGE_TYPES } from './playEffects';

const TYPE_AT_END = /(?:\(|^)(\w+)(?:,[^()]*)?\)?\s*$/;
const KINDS = ['attack', 'damage', 'heal', 'cast'];
const ECONOMY = ['action', 'bonus', 'reaction'];

/** Um inteiro entre `min` e `max`, ou null. */
const int = (v, min, max) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.trunc(v))) : null);
/** Um texto de até `max` letras. */
const word = (v, max = 60) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** A lista com outra ação num lugar. */
const swap = (acts, at, act) => acts.map((a, i) => (i === at ? { ...a, act } : a));
/** O nome sem o que a ficha pendura nele. */
const baseName = (name) => String(name).replace(/( \((reroll|raised|again)\))+$/, '');

/** O dano de uma rolagem, por tipo. */
export function damageLines(event) {
  const main = event.payload?.types?.[0] ?? '';
  const by = new Map();
  for (const p of event.rolls?.parts ?? []) {
    const own = String(p.label).match(TYPE_AT_END)?.[1]?.toLowerCase();
    const type = DAMAGE_TYPES.includes(own) ? own : main;
    by.set(type, (by.get(type) ?? 0) + p.total);
  }
  return [...by].filter(([, amount]) => amount > 0).map(([type, amount]) => ({ amount, type }));
}

/** O que o mestre recebe de um evento da ficha, ou null. */
export function actOf(event, { targets = [], economy = null } = {}) {
  const p = event.payload ?? {};
  const name = baseName(event.label);
  const base = { id: event.id, key: p.attackKey ?? p.spellKey ?? name, name, targets, economy, of: p.reroll?.of ?? null };
  if (event.kind === 'attack') return { ...base, kind: 'attack', total: event.rolls.total, critical: !!p.critical, fumble: !!event.rolls.isFumble };
  if (event.kind === 'damageRoll') {
    const save = p.save?.dc ? { ability: p.save.ability, dc: p.save.dc, onSave: p.save.onSave ?? 'half' } : null;
    return { ...base, kind: 'damage', lines: damageLines(event), critical: !!p.critical, save };
  }
  if (p.marked && targets.length) {
    const save = p.save?.dc ? { ability: p.save.ability, dc: p.save.dc, onSave: 'none' } : null;
    return { ...base, name: p.marked.name, kind: 'cast', level: p.level ?? null, save, choice: p.marked.choice ?? null };
  }
  if (p.gave && targets.length) return { ...base, name: p.gave, kind: 'cast', level: p.level ?? null, save: p.unwilling && p.save?.dc ? { ability: p.save.ability, dc: p.save.dc, onSave: 'none' } : null };
  if (event.kind === 'item' && event.rolls && !p.healed && targets.length) return { ...base, kind: 'heal', total: event.rolls.total };
  if (event.kind === 'use') {
    const use = { ...base, key: `use:${p.actionKey}|${p.activityId}` };
    const lines = damageLines(event);
    const dc = p.save?.dc;
    const save = dc ? { ability: p.save.abilities?.[0], dc, onSave: lines.length ? 'half' : 'none' } : null;
    if (p.attack) return { ...use, kind: 'attack', total: p.attack.total, critical: !!p.attack.critical, fumble: p.attack.natural === 1 };
    if ((p.types ?? []).length && lines.length) return { ...use, kind: 'damage', lines, critical: false, save };
    if (p.heals) return targets.length ? { ...use, kind: 'heal', total: p.heals } : null;
    return save ? { ...use, kind: 'cast', save } : null;
  }
  if (event.kind === 'healRoll' && !p.healed && targets.length) return { ...base, kind: 'heal', total: event.rolls.total };
  if (event.kind === 'cast' && p.save?.dc && !p.damage && !p.attack && !p.heal) return { ...base, kind: 'cast', level: p.level ?? null, save: { ability: p.save.ability, dc: p.save.dc, onSave: 'none' } };
  return null;
}

/** A mensagem recebida, ou null. */
export function readAct(raw) {
  const id = word(raw?.id, 64);
  const name = word(raw?.name);
  if (!id || !name || !KINDS.includes(raw.kind)) return null;
  const dc = int(raw.save?.dc, 1, 60);
  return {
    id,
    name,
    kind: raw.kind,
    key: word(raw.key, 200) || name,
    economy: ECONOMY.includes(raw.economy) ? raw.economy : null,
    targets: (Array.isArray(raw.targets) ? raw.targets : []).filter((t) => typeof t === 'string').slice(0, 40).map((t) => t.slice(0, 200)),
    total: int(raw.total, -99, 9999),
    critical: !!raw.critical,
    fumble: !!raw.fumble,
    of: word(raw.of, 64) || null,
    level: int(raw.level, 0, 9),
    choice: word(raw.choice, 20) || null,
    lines: (Array.isArray(raw.lines) ? raw.lines : []).slice(0, 13).map((l) => ({ amount: int(l?.amount, 0, 9999) ?? 0, type: DAMAGE_TYPES.includes(l?.type) ? l.type : '' })).filter((l) => l.amount > 0),
    save: dc && Object.hasOwn(ABILITY_NAME, raw.save.ability) ? { ability: raw.save.ability, dc, onSave: raw.save.onSave === 'none' ? 'none' : 'half' } : null,
  };
}

/** O que foi feito, em poucas palavras. */
export function actText(act) {
  const parts = [];
  if (act.hit) parts.push(`${act.hit.total} to hit${act.hit.critical ? ', critical' : ''}`);
  if (act.kind === 'attack') parts.push(`${act.total} to hit${act.critical ? ', critical' : ''}`);
  if (act.lines.length) parts.push(`${act.lines.map((l) => `${l.amount}${l.type ? ` ${l.type}` : ''}`).join(' + ')} damage`);
  if (act.kind === 'heal') parts.push(`${act.total} HP healed`);
  if (act.save) parts.push(`DC ${act.save.dc} ${ABILITY_NAME[act.save.ability]} save`);
  return parts.join(', ');
}

/** Os cartões do mestre com mais um. */
export function mergeAct(acts, item) {
  const { from, act } = item;
  const mine = (a) => a.from === from && a.fight === item.fight;
  if (acts.some((a) => a.from === from && (a.act.id === act.id || a.act.hit?.id === act.id))) return acts;
  const old = act.of ? acts.findIndex((a) => mine(a) && (a.act.id === act.of || a.act.hit?.id === act.of)) : -1;
  if (old !== -1) {
    const was = acts[old].act;
    const next = was.id === act.of ? { ...act, ...(was.hit ? { hit: was.hit } : {}) } : { ...was, hit: act };
    return swap(acts, old, next);
  }
  const at = act.kind === 'damage' ? acts.findLastIndex((a) => mine(a) && a.act.kind === 'attack' && a.act.key === act.key) : -1;
  if (at === -1) return [...acts, item];
  const hit = acts[at].act;
  return swap(acts, at, { ...act, hit, targets: act.targets.length ? act.targets : hit.targets, economy: act.economy ?? hit.economy });
}

/** De quando é uma ação, para o mestre: 'late', a rodada que já passou, ou null. */
export function ageOf({ fight, round }, stage) {
  if (!stage.fight || fight !== stage.fight) return 'late';
  return round && round < stage.round ? round : null;
}

/** Os cartões sem o que o jogador desfez, ou null. */
export function unact(acts, from, id) {
  const at = acts.findIndex((a) => a.from === from && (a.act.id === id || a.act.hit?.id === id));
  if (at === -1) return null;
  const { hit, ...act } = acts[at].act;
  if (act.id !== id) return swap(acts, at, act);
  return hit ? swap(acts, at, hit) : acts.filter((_, i) => i !== at);
}

/** O turno preenchido, para a janela do mestre. */
export function draftOf(base, act, targets) {
  const known = new Set(targets.map((t) => t.key));
  const chosen = act.targets.filter((k) => known.has(k));
  const hit = act.kind === 'attack' ? act : act.hit ?? null;
  const mode = act.save ? 'save' : hit ? 'attack' : act.kind === 'cast' ? 'effect' : 'damage';
  const fixed = hit?.critical ? 'crit' : hit?.ruled ?? (hit?.fumble ? 'miss' : null);
  const back = mode === 'save' ? 'details' : 'targets';
  return {
    ...base,
    economy: act.economy,
    reaction: act.economy === 'reaction',
    kind: base.source ? 'cast' : 'attack',
    mode,
    what: act.name,
    chosen,
    hits: fixed ? Object.fromEntries(chosen.map((k) => [k, fixed])) : {},
    total: hit ? String(hit.total) : '',
    ...(act.save ? { ability: act.save.ability, dc: String(act.save.dc), onSave: base.source ? base.onSave : act.save.onSave } : {}),
    damage: act.lines.length ? act.lines.map((l) => ({ amount: String(l.amount), type: l.type })) : [{ amount: '', type: '' }],
    step: mode === 'save' ? 'saves' : chosen.length ? 'details' : 'targets',
    trail: mode !== 'save' && !chosen.length ? [] : [back],
  };
}

/** A cena sem o turno que o jogador desfez, ou null. */
export function dropAct(doc, from, id) {
  const is = (e) => e.payload?.item?.from === from && (e.payload.item.act.id === id || e.payload.item.act.hit?.id === id);
  const dropped = doc.events.slice(0, doc.cursor).find(is);
  if (!dropped) return null;
  const live = doc.events.slice(0, doc.cursor).filter((e) => e !== dropped);
  return { doc: { ...doc, events: [...live, ...doc.events.slice(doc.cursor)], cursor: live.length }, dropped };
}

/** O que o jogador ouve do turno aplicado, ou null. */
export function resultText(name, log) {
  const said = log.targets.filter((t) => t.member).map((t) => {
    const o = log.outcomes[t.member] ?? {};
    if (log.mode === 'attack') return `${t.name} ${o.hit === 'miss' ? 'missed' : o.hit === 'crit' ? 'critically hit' : 'hit'}`;
    if (log.mode === 'save') return `${t.name} ${o.saved || o.lrKey ? 'saved' : 'failed'}`;
    return `${t.name} takes it`;
  });
  return said.length ? `${name}: ${said.join(', ')}` : null;
}

/** O resultado de um ataque, para a ficha saber o que rolar: { id, key, name, total, outcome, targets }. */
export function hitOfAct(act, outcome, targets) {
  return { id: act.id, key: act.key, name: act.name, total: act.total, outcome, targets: targets.map(({ key, name }) => ({ key, name })) };
}

/** O resultado que chegou, conferido, ou null. */
export function readHit(raw) {
  const id = word(raw?.id, 64);
  if (!id || !word(raw.name) || !['hit', 'crit', 'miss'].includes(raw.outcome)) return null;
  const targets = (Array.isArray(raw.targets) ? raw.targets : []).slice(0, 40).map((t) => ({ key: word(t?.key, 200), name: word(t?.name) })).filter((t) => t.key && t.name);
  return { id, key: word(raw.key, 200), name: word(raw.name), total: int(raw.total, -99, 9999), outcome: raw.outcome, targets };
}

/** O que um turno manda às fichas dos outros jogadores. */
export function sentOf(player, log) {
  const from = player.name;
  const { save, damage, effects } = log;
  const marks = effects.map((e) => (e.kind === 'condition' ? { what: 'condition', condition: e.name, level: 1 } : e.modifier && { what: 'effect', modifier: e.modifier })).filter(Boolean);
  if (log.mode === 'heal') {
    const amount = damage.reduce((n, d) => n + d.amount, 0);
    const heals = [...(amount ? [{ what: 'heal', amount }] : []), ...marks];
    return log.targets.filter((t) => t.linked).flatMap((t) => heals.map(({ what, ...fields }) => ({ to: t.characterId, ask: newAsk(what, { ...fields, from }) })));
  }
  const asks = save
    ? [{ what: 'save', ...save, ...(damage.length ? { amount: damage.reduce((n, d) => n + d.amount, 0), type: damage.length === 1 ? damage[0].type : '' } : {}), marks: effects.filter((e) => e.kind === 'condition').map((e) => e.name) }]
    : [...damage.map((d) => ({ what: 'damage', ...d })), ...marks];
  return log.targets.filter((t) => t.linked && log.outcomes?.[t.key]?.hit !== 'miss').flatMap((t) => asks.map(({ what, ...fields }) => ({ to: t.characterId, ask: newAsk(what, { ...fields, from }) })));
}

/** A cura que um jogador fez nos outros. */
export function healActEvent({ player, act, state, targets, now = new Date() }) {
  const creatures = targets.filter((t) => t.member).map((t) => ({ t, event: healEvent({ state, member: t.member, name: t.name, max: t.max, kind: 'heal', amount: act.total, now }) }));
  const linked = targets.filter((t) => t.linked);
  const others = targets.filter((t) => !t.member && !t.linked);
  const sent = linked.map((t) => ({ to: t.characterId, ask: newAsk('heal', { amount: act.total, from: player.name }) }));
  const lines = [
    ...creatures.map(({ t, event }) => `${t.name} heals ${event.payload.healed}, to ${event.payload.to} HP`),
    ...linked.map((t) => `${t.name} heals ${act.total}, on their sheet`),
    ...others.map((t) => `${t.name} heals ${act.total}. ${TELL}`),
  ];
  const players = targets.filter((t) => !t.member).map((t) => t.key);
  return makeEvent('note', {
    label: `${player.name}: ${act.name}`,
    ops: creatures.flatMap((c) => c.event.ops),
    payload: { lines, player: player.name, playerId: player.id, targets: creatures.map((c) => c.t.member), ...(players.length ? { players } : {}), ...(sent.length ? { sent } : {}) },
  }, now);
}

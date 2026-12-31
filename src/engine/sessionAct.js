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
//   handLines(act): "Changed by hand, rolled 9", do que o jogador mudou depois de rolar (`was`, o total de antes).
//   mergeAct(acts, item): a lista do mestre com mais um `{ from, act, fight, round }`: o dano entra no ataque da mesma arma que o esperava no
//     mesmo combate, e uma rolagem refeita troca a antiga; a que já está na lista não entra de novo.
//   ageOf(item, stage): 'late' (de um combate que acabou, ou de outro), a rodada em que foi feito, se já passou, ou null.
//   unact(acts, from, id): a lista sem o que o jogador desfez, ou null se não estava nela; o ataque volta quando só o dano saiu.
//   formEffect(act): a forma que uma magia dá a um monstro, como efeito.
//   nearCrits(hit, chosen): os alvos que um golpe de perto, sem julgamento do mestre, acerta em cheio (Unconscious, Paralyzed).
//   draftOf(base, act, targets): o rascunho do turno (composerDraft) preenchido, na última etapa.
//   splitLog(log): uma conta por alvo, quando cada um leva um número (`shares`, os dardos do Magic Missile); splitAct(act): uma ação por alvo.
//     Por dentro: sharesOf(event), quanto cada um leva; whole(id), a ação de que um pedaço saiu; sentOne, o sentOf de uma conta só.
//   dropAct(doc, from, id): a cena sem o evento já aplicado, com ele em `dropped`, ou null.
//   resultText(name, log): o que o jogador ouve de volta ("Longsword: Ogre 1 hit"), ou null.
//   hitOfAct(act, outcome, targets), readHit(raw): o resultado de um ataque para a ficha ('hit', 'crit' ou 'miss'), e a leitura dele.
//   healActEvent({ player, act, state, targets }): a cura de um jogador em criaturas da cena, e o que vai aos jogadores ligados.
//   sentOf(player, log, clock): os pedidos que o turno de um jogador manda aos outros jogadores ligados que ele atingiu, com os prazos
//     (engine/until). asksOf(log, who): por dentro, os de um alvo; a salvaguarda que segue o golpe vai junto (`riders`). bothOf(ability): "str/dex", o alvo rola a melhor.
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
//   - `after` é o ataque de onde o dano saiu: dois raios da mesma magia têm a mesma `key`, e sem ele o dano de um levaria o do outro.
//   - `hit` (o ataque já juntado) só nasce em mergeAct: o que vier de fora com esse nome é ignorado.
//   - O jogador ouve só acertou, errou, salvou ou falhou: nunca a CA, os PV nem a resistência.
//   - Num dano de tipos misturados com salvaguarda, o pedido a outro jogador leva o total sem tipo: é uma salvaguarda só.
// -----------------------------------------------------------------------------

import { COVER, coverBonus, landed } from './situation';
import { healEvent, TELL } from './sceneState';
import { damageFields, newAsk } from './sessionAsk';
import { makeEvent } from './playState';
import { ABILITY_NAME } from './playChecks';
import { DAMAGE_TYPES } from './playEffects';
import { masteryEffects, masteryRider, readMastery } from './mastery';
import { timedEffect } from './until';

const TYPE_AT_END = /(?:\(|^)(\w+)(?:,[^()]*)?\)?\s*$/;
const KINDS = ['attack', 'damage', 'heal', 'cast'];
const ECONOMY = ['action', 'bonus', 'reaction'];

/** Um inteiro entre `min` e `max`, ou null. */
const int = (v, min, max) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.trunc(v))) : null);
/** Um texto de até `max` letras. */
const word = (v, max = 60) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** A lista com outra ação num lugar. */
const swap = (acts, at, act) => acts.map((a, i) => (i === at ? { ...a, act } : a));
/** A id da ação de que um pedaço (splitAct) saiu. */
const whole = (id) => String(id).split('|')[0];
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

/** Quanto cada alvo leva de uma rolagem com uma parte por alvo; o que não é de nenhum vai no primeiro. */
function sharesOf(event) {
  const { shares } = event.payload;
  const { parts, total } = event.rolls;
  const own = shares.map((_, i) => parts[i]?.total ?? 0);
  const rest = total - own.reduce((a, b) => a + b, 0);
  return shares.map(({ key }, i) => ({ key, amount: Math.max(0, own[i] + (i ? 0 : rest)) }));
}

/** O que o mestre recebe de um evento da ficha, ou null. */
export function actOf(event, { targets = [], economy = null } = {}) {
  const p = event.payload ?? {};
  const name = baseName(event.label);
  const base = { id: event.id, key: p.attackKey ?? p.spellKey ?? name, name, targets, economy, of: p.reroll?.of ?? null, ...(p.counter ? { counter: p.counter } : {}), ...(p.edited && Number.isFinite(p.edited.from) ? { was: p.edited.from } : {}) };
  if (event.kind === 'attack') return { ...base, kind: 'attack', total: event.rolls.total, critical: !!p.critical, fumble: !!event.rolls.isFumble, near: !!p.near, cover: p.cover ?? null, mode: p.mode ?? null, mastery: p.mastery ?? null, ...(p.reach ? { reach: p.reach } : {}), ...(p.smite ? { smite: true } : {}) };
  if (event.kind === 'damageRoll') {
    const save = p.save?.dc ? { ability: p.save.ability, dc: p.save.dc, onSave: p.save.onSave ?? 'half' } : null;
    return { ...base, kind: 'damage', ...(p.after ? { after: p.after } : {}), lines: damageLines(event), ...(p.shares ? { shares: sharesOf(event) } : {}), critical: !!p.critical, save, mastery: p.mastery ?? null, ...(p.melee ? { melee: true } : {}) };
  }
  if (p.marked && targets.length) {
    const save = p.save?.dc ? { ability: p.save.ability, dc: p.save.dc, onSave: 'none' } : null;
    return { ...base, name: p.marked.name, kind: 'cast', level: p.level ?? null, save, choice: p.marked.choice ?? null };
  }
  if (p.gave && targets.length) return { ...base, name: p.gave, kind: 'cast', level: p.level ?? null, save: p.unwilling && p.save?.dc ? { ability: p.save.ability, dc: p.save.dc, onSave: 'none' } : null, ...(p.beast ? { form: p.beast } : {}) };
  if (event.kind === 'item' && event.rolls && !p.healed && targets.length) return { ...base, kind: 'heal', total: event.rolls.total };
  if (event.kind === 'use') {
    const use = { ...base, key: `use:${p.actionKey}|${p.activityId}` };
    const lines = damageLines(event);
    const dc = p.save?.dc;
    const save = dc ? { ability: p.save.abilities?.[0], dc, onSave: lines.length ? 'half' : 'none' } : null;
    if (p.attack) return { ...use, kind: 'attack', total: p.attack.total, critical: !!p.attack.critical, fumble: p.attack.natural === 1 };
    if ((p.types ?? []).length && lines.length) return { ...use, kind: 'damage', lines, critical: false, save };
    if (p.heals) return targets.length ? { ...use, kind: 'heal', total: p.heals } : null;
    return save ? { ...use, kind: 'cast', save, ...(p.choice ? { choice: p.choice } : {}) } : null;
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
    near: !!raw.near,
    ...(raw.melee ? { melee: true } : {}),
    ...(['melee', 'ranged'].includes(raw.reach) ? { reach: raw.reach } : {}),
    ...(raw.smite ? { smite: true } : {}),
    mode: ['advantage', 'disadvantage'].includes(raw.mode) ? raw.mode : null,
    cover: COVER.some((c) => c.value === raw.cover && c.value !== 'none') ? raw.cover : null,
    of: word(raw.of, 64) || null,
    ...(word(raw.after, 64) ? { after: word(raw.after, 64) } : {}),
    ...(Number.isSafeInteger(raw.edit) && raw.edit > 0 ? { edit: raw.edit } : {}),
    ...(int(raw.was, -99, 9999) !== null ? { was: int(raw.was, -99, 9999) } : {}),
    level: int(raw.level, 0, 9),
    ...(word(raw.counter, 64) ? { counter: word(raw.counter, 64) } : {}),
    choice: word(raw.choice, 20) || null,
    mastery: readMastery(raw.mastery),
    ...(word(raw.form?.name, 120) ? { form: { name: word(raw.form.name, 120), source: word(raw.form.source, 40) || null, temp: int(raw.form.temp, 0, 9999) ?? 0 } } : {}),
    lines: (Array.isArray(raw.lines) ? raw.lines : []).slice(0, 13).map((l) => ({ amount: int(l?.amount, 0, 9999) ?? 0, type: DAMAGE_TYPES.includes(l?.type) ? l.type : '' })).filter((l) => l.amount > 0),
    ...(Array.isArray(raw.shares) && raw.shares.length > 1 ? { shares: raw.shares.slice(0, 40).map((s) => ({ key: word(s?.key, 200), amount: int(s?.amount, 0, 9999) ?? 0 })).filter((s) => s.key) } : {}),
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

/** O que o jogador mudou à mão, para o mestre ver. */
export const handLines = (act) => [act.hit?.was != null && `To hit changed by hand, rolled ${act.hit.was}`, act.was != null && `Changed by hand, rolled ${act.was}`].filter(Boolean);

/** A ação de vários alvos em um pedaço por alvo, para o mestre mudar um só. */
export function splitAct(act) {
  return act.targets.map((key, i) => {
    const { shares, ...one } = act;
    return { ...one, id: `${act.id}|${i}`, targets: [key], lines: [{ amount: shares.find((s) => s.key === key)?.amount ?? 0, type: act.lines[0]?.type ?? '' }] };
  });
}

/** O turno de um jogador com quanto cada alvo leva, uma conta por alvo; sem `shares`, ele mesmo. */
export function splitLog(log) {
  if (!log.shares) return [log];
  return log.targets.map((t) => {
    const amount = log.shares.find((s) => s.key === t.key)?.amount ?? 0;
    return { ...log, shares: null, targets: [t], damage: amount ? [{ amount, type: log.damage[0]?.type ?? '' }] : [] };
  });
}

/** Os cartões do mestre com mais um. */
export function mergeAct(before, item) {
  const { from, act } = item;
  const acts = before.filter((a) => a.from !== from || a.act.id === act.id || whole(a.act.id) !== act.id);
  const mine = (a) => a.from === from && a.fight === item.fight;
  const known = acts.findIndex((a) => a.from === from && (a.act.id === act.id || a.act.hit?.id === act.id));
  if (known !== -1) {
    const was = acts[known].act;
    const same = was.id === act.id ? was : was.hit;
    if ((act.edit ?? 0) <= (same.edit ?? 0)) return acts;
    return swap(acts, known, same === was.hit ? { ...was, hit: act } : { ...act, targets: act.targets.length ? act.targets : was.targets, economy: act.economy ?? was.economy, ...(was.hit ? { hit: was.hit } : {}) });
  }
  const old = act.of ? acts.findIndex((a) => mine(a) && (a.act.id === act.of || a.act.hit?.id === act.of)) : -1;
  if (old !== -1) {
    const was = acts[old].act;
    const next = was.id === act.of ? { ...act, ...(was.hit ? { hit: was.hit } : {}) } : { ...was, hit: act };
    return swap(acts, old, next);
  }
  const blow = (a) => mine(a) && a.act.kind === 'attack' && a.act.key === act.key;
  const own = act.after ? acts.findIndex((a) => blow(a) && a.act.id === act.after) : -1;
  const at = own !== -1 || act.kind !== 'damage' ? own : acts.findLastIndex(blow);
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
  if (at === -1) return acts.some((a) => a.from === from && whole(a.act.id) === id) ? acts.filter((a) => a.from !== from || whole(a.act.id) !== id) : null;
  const { hit, ...act } = acts[at].act;
  if (act.id !== id) return swap(acts, at, act);
  return hit ? swap(acts, at, hit) : acts.filter((_, i) => i !== at);
}

/** A forma que uma magia dá a um monstro (Polymorph), como efeito. */
function formEffect(act) {
  const label = `${act.name}: ${act.form.name}`;
  return { kind: 'effect', name: label, modifier: { label, form: act.form, notes: [`Uses the ${act.form.name} stat block and keeps its own Hit Points; ends with no Temporary Hit Points left`] } };
}

/** De perto, quem o total acerta num alvo sem defesa leva um crítico. */
const nearCrits = (hit, chosen) => Object.fromEntries(chosen.filter((t) => t.ac != null && hit.total >= t.ac + coverBonus(hit.cover)).map((t) => [t.key, 'crit']));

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
    ...(act.form ? { effects: [...(base.effects ?? []), formEffect(act)] } : {}),
    what: act.name,
    chosen,
    hits: fixed ? Object.fromEntries(chosen.map((k) => [k, landed(fixed, hit.near)])) : hit?.near ? nearCrits(hit, targets.filter((t) => chosen.includes(t.key))) : {},
    ...(hit?.cover ? { cover: Object.fromEntries(chosen.map((k) => [k, coverBonus(hit.cover)])) } : {}),
    total: hit ? String(hit.total) : '',
    ...(act.save ? { ability: act.save.ability, dc: String(act.save.dc), onSave: base.source ? base.onSave : act.save.onSave } : {}),
    ...(act.shares ? { shares: act.shares } : {}),
    damage: act.lines.length ? act.lines.map((l) => ({ amount: String(l.amount), type: l.type })) : [{ amount: '', type: '' }],
    step: mode === 'save' ? 'saves' : chosen.length ? 'details' : 'targets',
    trail: mode !== 'save' && !chosen.length ? [] : [back],
    ...(act.mastery ? { effects: [...(base.effects ?? []), ...masteryEffects(act.mastery)], riders: [masteryRider(act.mastery)].filter(Boolean) } : {}),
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
  const graze = outcome === 'miss' && act.mastery?.id === 'graze' ? { graze: act.mastery } : {};
  return { id: act.id, key: act.key, name: act.name, total: act.total, outcome, targets: targets.map(({ key, name }) => ({ key, name })), ...graze, ...(act.smite && outcome !== 'miss' ? { smite: true } : {}) };
}

/** O resultado que chegou, conferido, ou null. */
export function readHit(raw) {
  const id = word(raw?.id, 64);
  if (!id || !word(raw.name) || !['hit', 'crit', 'miss'].includes(raw.outcome)) return null;
  const targets = (Array.isArray(raw.targets) ? raw.targets : []).slice(0, 40).map((t) => ({ key: word(t?.key, 200), name: word(t?.name) })).filter((t) => t.key && t.name);
  return { id, key: word(raw.key, 200), name: word(raw.name), total: int(raw.total, -99, 9999), outcome: raw.outcome, targets, ...(raw.graze?.id === 'graze' ? { graze: readMastery(raw.graze) } : {}), ...(raw.smite ? { smite: true } : {}) };
}

/** O que um turno manda às fichas dos outros jogadores. */
export const sentOf = (player, log, clock = null) => splitLog(log).flatMap((one) => sentOne(player, one, clock));

/** O mesmo, de uma conta só. */
function sentOne(player, log, clock) {
  const from = player.name;
  return log.targets.filter((t) => t.linked && log.outcomes?.[t.key]?.hit !== 'miss').flatMap((t) => {
    const who = { target: { key: t.key, name: t.name }, source: player.id ? { key: player.id, name: player.name } : null, clock };
    return asksOf(log, who, log.outcomes?.[t.key]?.hit === 'crit').map(({ what, ...fields }) => ({ to: t.characterId, ask: newAsk(what, { ...fields, from }) }));
  });
}

/** "str/dex": o alvo rola a melhor das duas. */
const bothOf = (ability) => {
  const [first, or] = String(ability).split('/');
  return { ability: first, ...(or ? { or } : {}) };
};

/** Os pedidos de um turno a um alvo. */
function asksOf(log, who, crit = false) {
  const { save, damage } = log;
  const effects = log.effects.map((e) => timedEffect(e, who));
  const marks = effects.map((e) => (e.kind === 'condition' ? { what: 'condition', condition: e.name, level: 1, ...(e.until ? { until: e.until } : {}) } : e.modifier && { what: 'effect', modifier: e.modifier })).filter(Boolean);
  if (log.mode === 'heal') {
    const amount = damage.reduce((n, d) => n + d.amount, 0);
    return [...(amount ? [{ what: 'heal', amount }] : []), ...marks];
  }
  const until = effects.map((e) => e.until ?? e.modifier?.until).find(Boolean);
  const asks = save
    ? [{ what: 'save', ...save, ...bothOf(save.ability), ...damageFields(damage), marks: effects.flatMap((e) => (e.kind === 'condition' ? [e.name] : e.modifier?.conditions ?? [])), ...(until ? { until } : {}) }]
    : [...(damage.some((d) => d.amount > 0) ? [{ what: 'damage', ...damageFields(damage), ...(crit ? { crit: true } : {}) }] : []), ...marks];
  return [...asks, ...(log.riders ?? []).map((r) => {
    const time = timedEffect({ time: r.time }, who).until;
    return { what: 'save', ability: r.ability, dc: r.dc, onSave: 'none', marks: r.conditions, ...(time ? { until: time } : {}) };
  })];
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

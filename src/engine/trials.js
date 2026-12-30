// =============================================================================
// trials: o que o ambiente cobra de cada um, na vez e quando o tempo passa
// =============================================================================
// O QUE FAZ
//   Os eventos da cena do mestre que o ambiente pede: o fogo no começo da vez, a falta de ar no fim, o gelo, a queda de quem voava, o gelo fino que
//   quebra, e o tempo que passa com as salvaguardas do frio, do calor e da água e com a fome e a sede no fim do dia.
//
// FUNÇÕES
//   STEPS: os tempos que o mestre deixa passar, em segundos.
//   sceneTests({ places, clock, seconds, who }): as salvaguardas que o lugar pede de alguém nesse tempo, [{ name, dcs, spared, dis }].
//   passTimeEvent({ state, seconds, people, exposed, dry, hungry, starved }): o tempo passando, com o que cada um sofreu e o que vai às fichas.
//     `people`: [{ key, name, linked, characterId, con, save, exhaustion, conditions, resist, swims, heavy, modifiers }].
//   putOutEvent(opts), burnEvent(opts), chokeEvent(opts), iceEvent(opts), landEvent(opts), fallEvent(opts): um membro, num toque.
//   iceOutcome({ state, member, name, saved }): quem fica de pé ou cai no gelo, também para o total mudado à mão (engine/rollEdit).
//   fallDice(feet): os dados de uma queda. iceHoldsEvent(), iceBreaksEvent({ state }): o gelo fino.
//   burnRoll(rng): o 1d4 do fogo. fallRoll(feet, rng): o dano de uma queda.
//   Por dentro: untilNow(at, clock, unit), rollAll(person, tests, rng), endureOne(person, ctx), tell(text).
//
// DECISÕES E ARMADILHAS
//   - Uma salvaguarda só, de um jogador ligado: ele a rola no aparelho dele. Mais de uma (8 horas de frio são 8): o app rola todas com o bônus que a
//     ficha mandou e envia só os níveis de Exhaustion. Pedir oito vezes parava a mesa.
//   - O calor conta as horas desde que o lugar entrou na cena (`at`), e não desde o toque: a CD sobe 1 por hora.
//   - Quem para em 6 níveis morreu: as rolagens param ali.
//   - A fome e a sede marcam Malnutrition e Dehydration, que seguram a Exhaustion no descanso longo (playRest); comer e beber no dia seguinte as tira.
//   - `trial` no payload é a chave do lembrete já respondido.
// -----------------------------------------------------------------------------

import { rollFormula } from './dice';
import { conditionId } from './playEffects';
import { makeEvent } from './playState';
import { TELL, clockEndOps, fmtClock, hurtEvent, memberOf, memberSave, memberView, sceneClock, sceneOf } from './sceneState';
import { newAsk } from './sessionAsk';

export const STEPS = [
  { value: 60, label: '1 min', text: '1 minute' },
  { value: 600, label: '10 min', text: '10 minutes' },
  { value: 3600, label: '1 hour', text: '1 hour' },
  { value: 28800, label: '8 hours', text: '8 hours' },
  { value: 86400, label: '1 day', text: '1 day' },
];
const DAY = 86400;
const HOUR = 3600;
const ARMORED = { id: 'heat', label: 'Medium or Heavy armor', effects: [{ targets: ['save:con'], mode: 'disadvantage' }] };

/** Quantas horas (ou minutos) já se completaram no lugar. */
const untilNow = (at, clock, unit) => Math.floor(Math.max(0, clock - at) / unit);

/** As salvaguardas de Constitution que o lugar pede de alguém nesse tempo. */
export function sceneTests({ places, clock, seconds, who }) {
  const out = [];
  for (const { name, at } of places) {
    const from = at ?? clock;
    const between = (unit) => ({ a: untilNow(from, clock, unit), b: untilNow(from, clock + seconds, unit) });
    const add = (dcs, spared, dis = false) => dcs.length && out.push({ name, dcs, spared: spared || null, dis });
    const resists = (type) => (who.resist?.includes(type) ? `resists ${type}` : null);
    if (name === 'Extreme Cold' || name === 'Deep Water') {
      const { a, b } = between(HOUR);
      add(Array(b - a).fill(10), name === 'Deep Water' ? who.swims && 'has a Swim Speed' : resists('cold'));
    } else if (name === 'Extreme Heat') {
      const { a, b } = between(HOUR);
      add(Array.from({ length: b - a }, (_, i) => 5 + a + i), resists('fire'), !!who.heavy);
    } else if (name === 'Frigid Water') {
      const { a, b } = between(60);
      add(Array(Math.max(0, b - Math.max(a, who.con ?? 10))).fill(10), resists('cold'));
    }
  }
  return out;
}

/** Rola uma lista de testes de alguém, parando em 6 níveis. */
function rollAll(person, tests, rng) {
  let tired = person.exhaustion ?? 0;
  const lines = [];
  const failed = new Set();
  for (const t of tests) {
    const totals = [];
    for (const dc of t.dcs) {
      if (tired >= 6) break;
      const others = (person.conditions ?? []).map((c) => c.replace(/ \d+$/, '')).filter((c) => conditionId(c) !== 'exhaustion');
      const view = { conditions: tired ? [...others, 'Exhaustion'] : others, exhaustion: tired, modifiers: [...(person.modifiers ?? []), ...(t.dis ? [ARMORED] : [])] };
      const r = memberSave({ name: person.name, ability: 'con', dc, bonus: person.save ?? 0, view, rng });
      if (!r.saved) {
        tired += 1;
        failed.add(t.name);
      }
      totals.push(r.rolls.total);
    }
    const [low, high] = [t.dcs[0], t.dcs[totals.length - 1]];
    if (totals.length) lines.push(`${t.name}: ${totals.join(', ')} against DC ${low === high ? low : `${low} to ${high}`}`);
  }
  return { gained: tired - (person.exhaustion ?? 0), lines, failed };
}

const tell = (text) => `${text}. ${TELL}`;

/** O que o tempo fez com uma pessoa: { ops, lines, sent }. */
function endureOne(p, { state, seconds, places, clock, exposed, dry, hungry, starved, rng }) {
  const all = exposed ? sceneTests({ places, clock, seconds, who: p }) : [];
  const has = (name) => (p.conditions ?? []).some((c) => c.replace(/ \d+$/, '') === name);
  const day = seconds >= DAY;
  const tests = [...all.filter((t) => !t.spared), ...(hungry && !starved ? [{ name: 'Malnutrition', dcs: [10] }] : [])];
  const sure = (dry ? 1 : 0) + (starved ? 1 : 0);
  const marks = [...(dry ? ['Dehydration'] : []), ...(starved ? ['Malnutrition'] : [])];
  const over = day ? [...(!dry && has('Dehydration') ? ['Dehydration'] : []), ...(!hungry && !starved && has('Malnutrition') ? ['Malnutrition'] : [])] : [];
  const lines = all.filter((t) => t.spared).map((t) => `${p.name}: ${t.name}, ${t.spared}`);
  const sent = [];
  const ops = [];
  const count = tests.reduce((n, t) => n + t.dcs.length, 0);
  let gained = sure;
  if (p.linked && count === 1) {
    const [t] = tests;
    sent.push(newAsk('save', { ability: 'con', dc: t.dcs[0], onSave: 'none', from: t.name, marks: ['exhaustion', ...(t.name === 'Malnutrition' ? ['malnutrition'] : [])], ...(t.dis ? { mode: 'disadvantage' } : {}) }));
    lines.push(`${p.name}: ${t.name}, asked for a DC ${t.dcs[0]} Constitution save`);
  } else if (count && p.save == null) {
    for (const t of tests) lines.push(tell(`${p.name}: ${t.name}, ${t.dcs.length > 1 ? `${t.dcs.length} Constitution saves` : 'a Constitution save'}, DC ${t.dcs[0]}${t.dcs.at(-1) !== t.dcs[0] ? ` to ${t.dcs.at(-1)}` : ''}, 1 Exhaustion on each failure`));
  } else if (count) {
    const r = rollAll({ ...p, exhaustion: Math.min(6, (p.exhaustion ?? 0) + sure) }, tests, rng);
    gained += r.gained;
    if (r.failed.has('Malnutrition')) marks.push('Malnutrition');
    lines.push(...r.lines.map((l) => `${p.name}: ${l}`));
  }
  const was = p.exhaustion ?? 0;
  const now = Math.min(6, was + gained);
  if (p.linked) {
    if (gained) sent.push(newAsk('condition', { condition: 'exhaustion', level: 1, more: Math.min(6, gained), from: marks[0] ?? tests[0]?.name ?? 'the DM' }));
    sent.push(...marks.filter((m) => !has(m)).map((m) => newAsk('condition', { condition: conditionId(m), level: 1 })), ...over.map((m) => newAsk('condition', { condition: conditionId(m), level: 0 })));
  } else {
    if (now !== was) ops.push({ op: 'exhaustion', member: p.key, level: now });
    ops.push(...[...marks.map((m) => [m, true]), ...over.map((m) => [m, false])].filter(([m, on]) => memberOf(state, p.key).conditions.includes(m) !== on).map(([name, on]) => ({ op: 'condition', member: p.key, name, on })));
  }
  if (gained) lines.push(`${p.name}: Exhaustion ${was} to ${now}${now === 6 ? ', which kills' : ''}${marks.length ? ` (${marks.join(', ')})` : ''}`);
  lines.push(...over.map((m) => `${p.name}: ${m} ends`));
  return { ops, lines, sent: p.linked ? sent.map((ask) => ({ to: p.characterId, ask })) : [] };
}

/** O tempo que passa na cena. */
export function passTimeEvent({ state, seconds, people = [], exposed = [], dry = [], hungry = [], starved = [], rng, now = new Date() }) {
  const clock = sceneClock(state);
  const places = Object.values(sceneOf(state).conditions);
  const { ops, lines, after } = clockEndOps(state, seconds);
  const day = seconds >= DAY;
  const text = STEPS.find((s) => s.value === seconds)?.text ?? fmtClock(seconds);
  const each = people.map((p) => endureOne(p, { state, seconds, places, clock, exposed: exposed.includes(p.key), dry: day && dry.includes(p.key), hungry: day && hungry.includes(p.key), starved: day && starved.includes(p.key), rng }));
  const sent = each.flatMap((x) => x.sent);
  return makeEvent('clock', {
    label: `${text} ${/^1 /.test(text) ? 'passes' : 'pass'}`,
    ops: [...ops, ...each.flatMap((x) => x.ops)],
    payload: { scene: true, lines: [...lines, ...each.flatMap((x) => x.lines), `${fmtClock(after)} in this scene`], ...(sent.length ? { sent } : {}) },
  }, now);
}

/** Apaga o próprio fogo: a ação, e cair Prone. */
export function putOutEvent({ member, name, now = new Date() }) {
  return makeEvent('condition', {
    label: `${name}: puts out the fire`,
    ops: [{ op: 'condition', member, name: 'Burning', on: false }, { op: 'condition', member, name: 'Prone', on: true }],
    payload: { member, economy: 'action', lines: ['Rolls on the ground: Prone, no longer burning'] },
  }, now);
}

/** O dano do fogo. */
export const burnRoll = (rng) => rollFormula('1d4', rng ? { rng } : {}).total;

/** O fogo no começo da vez de um membro. */
export function burnEvent({ state, target, trial, rng, now = new Date() }) {
  const e = hurtEvent({ state, targets: [target], amount: burnRoll(rng), type: 'fire', label: `${target.name}: burning`, now });
  return { ...e, payload: { ...e.payload, trial } };
}

/** O fim da vez de quem está sem ar. */
export function chokeEvent({ state, member, name, trial = null, now = new Date() }) {
  const from = memberOf(state, member).exhaustion;
  const to = Math.min(6, from + 1);
  return makeEvent('condition', {
    label: `${name}: no air`,
    ops: to === from ? [] : [{ op: 'exhaustion', member, level: to }, { op: 'spend', member, key: 'choked' }],
    payload: { member, trial, lines: [`Exhaustion ${from} to ${to}${to === 6 ? ': the creature dies' : ''}`] },
  }, now);
}

/** O gelo escorregadio. */
export function iceEvent({ state, member, name, bonus, trial, rng, now = new Date() }) {
  const v = memberView(state, member, 0);
  const r = memberSave({ name, ability: 'dex', dc: 10, bonus, view: v, rng });
  const { ops, lines } = iceOutcome({ state, member, name, saved: r.saved });
  return makeEvent('repeatSave', {
    label: `${name}: Slippery Ice`,
    rolls: r.rolls,
    ops,
    payload: { member, trial, saved: r.saved, lines: [r.line, ...lines] },
  }, now);
}

/** O que o gelo faz com quem falhou: { ops, lines }. */
export function iceOutcome({ state, member, name, saved }) {
  const falls = !saved && !memberView(state, member, 0).conditions.includes('Prone');
  return { ops: falls ? [{ op: 'condition', member, name: 'Prone', on: true }] : [], lines: falls ? [`${name}: Prone`] : [] };
}

/** Pousou (ou não estava no ar). */
export const landEvent = ({ member, name, trial, now = new Date() }) => makeEvent('hazard', { label: `${name} is on the ground`, payload: { member, trial, lines: ['No fall'] } }, now);

/** Os dados de uma queda. */
export const fallDice = (feet) => Math.min(20, Math.floor(feet / 10));

/** O dano de uma queda. */
export const fallRoll = (feet, rng) => (fallDice(feet) ? rollFormula(`${fallDice(feet)}d6`, rng ? { rng } : {}).total : 0);

/** Cai: 1d6 a cada 10 pés, e Prone. */
export function fallEvent({ state, target, feet, trial, rng, now = new Date() }) {
  const dice = fallDice(feet);
  const roll = fallRoll(feet, rng);
  const e = hurtEvent({ state, targets: [target], amount: roll, type: 'bludgeoning', fell: feet, now });
  return { ...e, payload: { ...e.payload, trial, lines: [`${dice}d6: ${roll} Bludgeoning`, ...e.payload.lines] } };
}

/** Quanto o gelo fino aguenta. */
export function iceHoldsEvent({ rng, now = new Date() } = {}) {
  const pounds = rollFormula('3d10', rng ? { rng } : {}).total * 10;
  return makeEvent('hazard', { label: `Thin Ice holds ${pounds} lb`, payload: { scene: true, lines: ['On this 10-foot square. A Medium creature with its gear is often 150 to 250 lb'] } }, now);
}

/** O gelo fino quebra: embaixo, água gelada. */
export function iceBreaksEvent({ now = new Date() } = {}) {
  return makeEvent('condition', {
    label: 'The ice breaks',
    ops: [{ op: 'sceneCondition', name: 'Thin Ice', on: false }, { op: 'sceneCondition', name: 'Frigid Water', source: 'XDMG', on: true }],
    payload: { scene: true, lines: ['Everyone on it falls through, into frigid water', 'Safe there for as many minutes as the Constitution score'] },
  }, now);
}

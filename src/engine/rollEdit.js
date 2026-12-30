// =============================================================================
// rollEdit: mudar à mão o resultado de uma rolagem já gravada, e voltar ao que caiu
// =============================================================================
// O QUE FAZ
//   Troca o valor de cada dado, ou soma um número ao total, de qualquer rolagem do histórico: um d20, um dano, uma cura, um dado de vida.
//   O evento muda NO LUGAR: o que dependia do número (a cura, a concentração, o teste contra a morte, a iniciativa, a recarga) é refeito
//   sobre o estado de antes dele, e o resto do histórico segue.
//
// FUNÇÕES
//   editableDice(event): os dados que contam, [{ id, part, label, faces, value, was }].
//   canEditRoll(event): se há o que mudar. hasOneTotal(event): se a rolagem tem um total só, que aceita um número a mais.
//   shownTotal(event): o número grande do cartão. handOf(event): o que já foi somado à mão.
//   changeText(event): o que foi mudado, numa linha ("d20 3 to 17, +2"), ou null.
//   previewTotal(event, change): o total com a mudança, para a janela.
//   editedRoll({ event, change, before, ctx }): o evento mudado, ou o original quando nada difere dele. `change` é { dice: { id: valor }, by };
//     `before`, o estado antes do evento; `ctx`, { catalog } na ficha ou { groups, bonus, maxOf } na cena.
//   editInDoc(doc, id, stateOf, make): o documento com o evento trocado, { doc, event, was }, ou null.
//   Por dentro: changedRolls(rolls, change), as rolagens novas; attackParts(event), quantas partes são do ataque de uma feature;
//     withOutcome(event, old, before, ctx), o que depende do número; swapHeal, a cura; onSheet e onScene, o que é de cada lado. signed(n): "+3".
//     partsOf(event): as partes da rolagem. traded, healPart, hiddenOp, carried: as trocas de uma operação só (a cura, o Hide, a iniciativa).
//
// DECISÕES E ARMADILHAS
//   - A rolagem original fica inteira em `payload.edited.was` (rolagens, operações e payload): voltar é devolvê-la, e mudar de novo parte dela.
//   - Os dados continuam à vista: o trocado guarda o valor que caiu (`was`), e o número somado é uma parte a mais, "Changed by hand".
//   - O que já foi aplicado a partir da rolagem (o dano num monstro) é outro evento, e não muda sozinho.
//   - O crítico que começa antes do 20 (o Champion) segue valendo do natural que o deu para cima: o limite não está gravado no evento.
//   - Mudar a iniciativa troca também a que os turnos seguintes levaram no `combat`, senão ela voltaria na rodada seguinte.
// -----------------------------------------------------------------------------

import { deathSaveOutcome, healOutcome, insteadOps, tempHpOutcome } from './playHealth';
import { endConcentrationOps } from './playEffects';
import { hideOps } from './hiding';
import { deepEqual } from './playState';
import { endMemberConcentrationOps, initiativeOrder, repeatSaveOutcome, slotName, turnSlots } from './sceneState';
import { iceOutcome } from './trials';
import { recallOutcome } from './playCast';

export const BY_HAND = 'Changed by hand';

const signed = (n) => (n < 0 ? String(n) : `+${n}`);
const partsOf = (event) => event?.rolls?.parts ?? [];

export function editableDice(event) {
  return partsOf(event).flatMap((part, p) => (part.groups ?? []).flatMap((group, g) => (group.results ?? []).flatMap((r, i) => (
    r.kept && !r.rerolled && group.faces ? [{ id: `${p}.${g}.${i}`, part: p, label: part.label, faces: group.faces, value: r.value, was: r.was ?? null }] : []
  ))));
}

/** O número grande do cartão. */
export const shownTotal = (event) => event?.payload?.attack?.total ?? event?.rolls?.total ?? null;

/** Se a rolagem tem um total só (a iniciativa de todos e os dados de vida têm um por parte). */
export const hasOneTotal = (event) => Number.isFinite(shownTotal(event)) && !['hitDice', 'shortRest', 'recharge'].includes(event.kind);

export const canEditRoll = (event) => editableDice(event).length > 0 || (partsOf(event).length > 0 && hasOneTotal(event));

/** O que já foi somado à mão. */
export const handOf = (event) => partsOf(event).find((p) => p.label === BY_HAND)?.total ?? 0;

/** O que foi mudado, numa linha, ou null. */
export function changeText(event) {
  const edited = event?.payload?.edited;
  if (!edited) return null;
  const moved = editableDice(event).filter((d) => d.was != null).map((d) => `d${d.faces} ${d.was} to ${d.value}`);
  const by = handOf(event);
  return `Changed by hand${hasOneTotal(event) ? `, rolled ${edited.from}` : ''} (${[...moved, ...(by ? [signed(by)] : [])].join(', ')})`;
}

/** Quantas partes são do ataque, numa feature que rolou o ataque e o dano juntos. */
function attackParts({ payload, rolls }) {
  if (!payload?.attack || rolls.damage == null) return rolls.parts.length;
  let sum = 0;
  for (let k = 0; k < rolls.parts.length; k += 1) {
    sum += rolls.parts[k].total;
    if (sum === rolls.total && rolls.parts.slice(k + 1).reduce((n, p) => n + p.total, 0) === rolls.damage) return k + 1;
  }
  return rolls.parts.length;
}

/** As rolagens com os dados e o número trocados. */
function changedRolls(event, { dice = {}, by = 0 }) {
  const { rolls } = event;
  const own = attackParts(event);
  const moved = [];
  const parts = rolls.parts.map((part, p) => {
    let delta = 0;
    const groups = (part.groups ?? []).map((group, g) => {
      let here = 0;
      const results = group.results.map((r, i) => {
        const value = dice[`${p}.${g}.${i}`];
        if (value == null || value === r.value) return r;
        here += value - r.value;
        const { raw, ...rest } = r;
        return { ...rest, value, was: raw ?? r.value };
      });
      delta += here;
      return here || results.some((r, i) => r !== group.results[i]) ? { ...group, results, total: group.total + here } : group;
    });
    moved.push(delta);
    return delta || groups.some((x, i) => x !== part.groups[i]) ? { ...part, groups, total: part.total + delta } : part;
  });
  if (by) parts.splice(own, 0, { label: BY_HAND, formula: signed(by), total: by, groups: [] });
  const sum = (from, to) => moved.slice(from, to).reduce((n, d) => n + d, 0);
  const next = { ...rolls, parts };
  if (rolls.raisedFrom != null) next.total = Math.max(rolls.total, rolls.raisedFrom + sum(0, own)) + by;
  else if (Number.isFinite(rolls.total)) next.total = rolls.total + sum(0, own) + by;
  if (rolls.damage != null) next.damage = rolls.damage + sum(own);
  if (rolls.natural == null) return next;
  const d20 = parts[0]?.groups?.[0]?.results?.find((r) => r.kept);
  if (d20?.was == null) return next;
  const natural = d20.value;
  return { ...next, natural, isCritical: natural === 20 || (!!rolls.isCritical && natural >= rolls.natural), isFumble: natural === 1 };
}

/** As operações sem as de antes, com as novas no fim. */
const traded = (ops, old, next) => [...ops.filter((o) => !old.some((x) => deepEqual(x, o))), ...next];

/** A parte da rolagem que cura (ou protege), pelo número que ela deu. */
function healPart(event, amount) {
  const at = event.payload.attack || partsOf(event).length > 1 ? partsOf(event).findIndex((p) => p.total === amount) : -1;
  return (rolls) => Math.max(0, at === -1 ? rolls.total : rolls.parts[at].total);
}

/** A cura ou os temporários refeitos: { ops, summary }. */
function swapHeal({ ops, payload, label }, summary, temp, amount, before, catalog) {
  const redo = (n) => (temp ? tempHpOutcome(before, n, { catalog }) : healOutcome(before, catalog, n));
  const old = redo(summary.amount - (summary.bonus?.value ?? 0));
  const next = redo(amount);
  const instead = (s) => (temp ? [] : insteadOps(payload.feature ?? label, s, before));
  const kept = ops.filter((o) => o.op !== 'hp' || (temp ? o.temp : o.damage) == null);
  return { ops: traded(kept, [...old.ops, ...instead(old.summary)], [...next.ops, ...instead(next.summary)]), summary: next.summary };
}

/** O que muda na ficha. */
function onSheet(event, old, before, { catalog }) {
  const { rolls, kind } = event;
  const p = event.payload;
  if (kind === 'deathSave') {
    const next = deathSaveOutcome(before, catalog, { natural: rolls.natural, total: rolls.total });
    const was = deathSaveOutcome(before, catalog, { natural: old.rolls.natural, total: old.rolls.total });
    return { ops: traded(event.ops.filter((o) => o.op !== 'death'), was.ops, next.ops), payload: { ...p, result: next.result } };
  }
  if (kind === 'concentrationCheck') {
    const kept = rolls.total >= p.dc;
    const ends = before.concentration ? endConcentrationOps(before) : [];
    return { ops: traded(event.ops, ends, kept ? [] : ends), payload: { ...p, kept } };
  }
  if (kind === 'hitDice' || kind === 'shortRest') {
    const parts = rolls.parts.map((x, i) => (x === old.rolls.parts[i] ? x : { ...x, total: Math.max(/\+ Constitution/.test(x.label) ? 1 : 0, x.total) }));
    const add = (list) => list.reduce((n, x) => n + x.total, 0);
    const heal = swapHeal(event, { amount: add(old.rolls.parts) }, false, add(parts), before, catalog);
    const { healed, from, to } = heal.summary;
    const lines = p.lines?.map((l) => (l.name === 'Hit Point Dice' ? { ...l, detail: l.detail.replace(/\d+ HP regained/, `${healed} HP regained`) } : l));
    return { ops: heal.ops, rolls: { ...rolls, parts, total: healed }, payload: { ...p, from, to, ...(lines ? { lines } : { healed }) } };
  }
  if (kind === 'combat') {
    return { ops: event.ops.map((o) => (o.op === 'combat' && o.value ? { ...o, value: { ...o.value, initiative: rolls.total } } : o)) };
  }
  if (p.recall) {
    const { ops, lines } = recallOutcome(p.recall, rolls.total);
    return { ops, payload: { ...p, lines } };
  }
  if (p.hide) return { ops: [...event.ops.filter((o) => !hiddenOp(o, before)), ...hideOps(before, rolls.total)] };
  if (p.healed?.amount != null || p.temp?.amount != null) {
    const temp = !p.healed;
    const s = p.healed ?? p.temp;
    const amount = healPart(old, s.amount - (s.bonus?.value ?? 0))(rolls);
    const heal = swapHeal(event, s, temp, amount, before, catalog);
    return { ops: heal.ops, payload: { ...p, [temp ? 'temp' : 'healed']: heal.summary } };
  }
  const cut = event.ops.find((o) => o.op === 'modifier' && o.add?.reduceNext);
  if (cut) {
    const amount = healPart(old, cut.add.reduceNext)(rolls);
    return {
      ops: event.ops.map((o) => (o === cut ? { ...o, add: { ...o.add, reduceNext: amount, notes: [`The next damage you take is reduced by ${amount}`] } } : o)),
      payload: { ...p, ...(p.reduces != null ? { reduces: rolls.total } : {}) },
    };
  }
  if (p.heals != null) return { payload: { ...p, heals: healPart(old, p.heals)(rolls) } };
  return {};
}

/** Se uma operação veio de se esconder. */
const hiddenOp = (o, before) => o.op === 'modifier' && (o.add?.label === 'Hidden' || (before.modifiers ?? []).some((m) => m.label === 'Hidden' && m.id === o.remove));

/** O que muda na cena do mestre. */
function onScene(event, old, before, { groups = [], bonus = {}, maxOf, last = true }) {
  const { rolls, kind } = event;
  const p = event.payload;
  if (kind === 'concentrationCheck') {
    const kept = !p.autoFail && rolls.total >= p.dc;
    const ends = p.name ? endMemberConcentrationOps(before, p.member) : [];
    return { ops: traded(event.ops, ends, kept ? [] : ends), payload: { ...p, kept } };
  }
  if (p.rolledFor) {
    const { dc } = p.rolledFor.ask;
    return { payload: { ...p, lines: [`${rolls.total >= dc ? 'Saved' : 'Failed'} against DC ${dc}. Rolled for them`] } };
  }
  if (kind === 'repeatSave') {
    const said = p.lines[0].match(/(-?\d+) vs DC (\d+), (?:saved|failed)/);
    if (!said) return {};
    const saved = rolls.total >= Number(said[2]);
    const line = p.lines[0].replace(said[0], `${rolls.total} vs DC ${said[2]}, ${saved ? 'saved' : 'failed'}`);
    const name = p.lines[0].split(': ')[0];
    const next = p.effect ? repeatSaveOutcome({ state: before, member: p.member, name, label: p.effect, saved }) : iceOutcome({ state: before, member: p.member, name, saved });
    return { ops: next.ops, payload: { ...p, saved, lines: [line, ...next.lines] } };
  }
  if (p.recharges?.length) {
    const list = p.recharges.map((r, i) => {
      const total = rolls.parts[i].total;
      const need = r.need ?? Number(rolls.parts[i].label.match(/(\d)(?:-6)?$/)?.[1] ?? 6);
      return { ...r, total, back: total >= need };
    });
    const mine = (o) => o.op === 'restore' && list.some((r) => r.member === o.member && r.key === o.key);
    const lines = kind === 'recharge'
      ? [list[0].back ? 'Ready again' : 'Still spent']
      : p.lines.map((l) => {
        const i = rolls.parts.findIndex((x) => l.startsWith(`${x.label} recharged (`) || l.startsWith(`${x.label} still spent (`));
        return i === -1 ? l : `${rolls.parts[i].label} ${list[i].back ? 'recharged' : 'still spent'} (${list[i].total})`;
      });
    return {
      rolls: kind === 'recharge' ? { ...rolls, total: rolls.parts[0].total } : rolls,
      ops: [...event.ops.filter((o) => !mine(o)), ...list.filter((r) => r.back).map(({ member, key }) => ({ op: 'restore', member, key }))],
      payload: { ...p, recharges: list, lines },
    };
  }
  if (kind === 'combat') {
    const ids = p.rolled ?? event.ops.filter((o) => o.op === 'initiative' && o.value != null).map((o) => o.group);
    const totals = new Map(ids.map((id, i) => [id, p.rolled ? rolls.parts[i].total : rolls.total]));
    let ops = event.ops.map((o) => (o.op === 'initiative' && totals.has(o.group) && o.value != null ? { ...o, value: totals.get(o.group) } : o));
    let lines = p.lines.map((l) => l.replace(/^Initiative -?\d+/, `Initiative ${rolls.total}`));
    if (p.started && last) {
      const after = { ...before, initiative: Object.fromEntries(ops.filter((o) => o.op === 'initiative').map((o) => [o.group, o.value])), combat: { ...before.combat, turn: null, member: null } };
      const [first] = turnSlots(after, initiativeOrder(after, groups, bonus), maxOf);
      if (first) {
        ops = ops.map((o) => (o.op === 'combat' && o.on ? { ...o, turn: first.unit.id, member: first.member ?? null } : o));
        lines = lines.map((l) => (l.startsWith('First: ') ? `First: ${slotName(first)}` : l));
      }
    }
    return { ops, payload: { ...p, lines } };
  }
  return {};
}

/** O evento com o que o número novo faz. */
function withOutcome(event, old, before, ctx) {
  const p = event.payload;
  const crit = event.rolls.isCritical;
  let payload = p;
  if (event.kind === 'attack' && p.critical != null) payload = { ...payload, critical: crit };
  if (p.attack) payload = { ...payload, attack: { ...p.attack, total: event.rolls.total, natural: event.rolls.natural, critical: crit } };
  const base = { ...event, payload };
  return { ...base, ...(ctx.catalog ? onSheet : onScene)(base, old, before, ctx) };
}

/** A rolagem que caiu, sem o que foi mudado à mão. */
const original = (event) => (event.payload?.edited ? { ...event, ...event.payload.edited.was } : event);

export const previewTotal = (event, change) => shownTotal({ payload: null, rolls: changedRolls(original(event), change) });

/** O evento mudado à mão; o original, quando nada difere dele. */
export function editedRoll({ event, change, before, ctx }) {
  const old = original(event);
  const values = new Map(editableDice(old).map((d) => [d.id, d]));
  const dice = Object.fromEntries(Object.entries(change.dice ?? {}).filter(([id, v]) => values.has(id) && v !== values.get(id).value).map(([id, v]) => [id, Math.min(values.get(id).faces, Math.max(1, Math.trunc(v)))]));
  const by = hasOneTotal(old) ? Math.trunc(change.by ?? 0) : 0;
  if (!Object.keys(dice).length && !by) return old;
  const { rolls, ops, payload } = old;
  const next = withOutcome({ ...old, rolls: changedRolls(old, { dice, by }) }, old, before, ctx);
  return { ...next, payload: { ...next.payload, edited: { from: shownTotal(old), was: { rolls, ops, payload } } } };
}

/** Um evento seguinte, com a iniciativa nova no lugar da antiga. */
function carried(event, from, to) {
  if (from == null || from === to) return event;
  return { ...event, ops: (event.ops ?? []).map((o) => (o.op === 'combat' && o.value?.initiative === from ? { ...o, value: { ...o.value, initiative: to } } : o)) };
}

export function editInDoc(doc, id, stateOf, make) {
  const at = doc.events.findIndex((e) => e.id === id);
  if (at === -1 || at >= doc.cursor) return null;
  const was = doc.events[at];
  const event = make(was, stateOf({ ...doc, cursor: at }), at === doc.cursor - 1);
  if (!event || event === was) return null;
  const ini = (e) => (e.kind === 'combat' ? (e.ops ?? []).find((o) => o.op === 'combat' && o.value)?.value.initiative ?? null : null);
  const events = doc.events.map((e, i) => (i < at ? e : i === at ? event : carried(e, ini(was), ini(event))));
  return { doc: { ...doc, events }, event, was };
}

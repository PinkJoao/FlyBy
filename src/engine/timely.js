// =============================================================================
// timely: o que vale lembrar na hora certa
// =============================================================================
// O QUE FAZ
//   As perguntas que a tela faz para avisar no momento em que a regra pesa: se um espaço de magia já foi gasto neste turno, que magias se somam ao
//   golpe que acabou de acertar, se o Sneak Attack vale, em quem foi o último golpe e quem da mesa já nota pela passiva.
//
// FUNÇÕES
//   turnEvents(doc): os eventos valendo desde que a vez do personagem começou, do mais novo ao mais velho.
//   slotSpent(doc): a magia que já gastou um espaço neste turno, ou null.
//   hitSpells({ catalog, state, conditionOf, melee }): as magias que se lançam logo depois de acertar (Divine Smite), com espaço e ação bônus livres.
//   sneakOn({ attack, mode, doc }): o Sneak Attack já vem ligado? sneakEffects(effects, on): os efeitos com ele ligado.
//   struckLast(doc): as chaves de quem recebeu o último ataque deste turno. ridesHit(entries): a feature vem de um golpe que acertou.
//   letdown({ state, event, clock, you }): o evento que acaba com o Haste deixa Incapacitated e parado até o fim da próxima vez.
//   passiveNote(players, vitalsOf, skill, dc): quem da mesa ligada tem a passiva que basta, numa frase, ou ''; com `dim` (surroundings.dimmed), o lugar que tirou 5.
//
// DECISÕES E ARMADILHAS
//   - Tudo sai do histórico, e nada novo se guarda no estado: desfazer desfaz o aviso junto.
//   - A magia lançada como reação não conta no turno do personagem: ela quase sempre cai na vez de outro.
//   - O Sneak Attack só vem ligado com o que a ficha sabe: Finesse ou à distância, rolado com vantagem e sem ter saído neste turno. O aliado ao
//     lado do alvo a ficha não vê, e ali o jogador liga.
// -----------------------------------------------------------------------------

import { castWays } from './playCast';
import { makeModifier } from './playEffects';
import { plainText } from './playFeatures';
import { skillCode } from './sessionAsk';
import { untilOf } from './until';

const RIDES = /\b(?:when|after) you (?:\w+ ){0,3}hit\b|\bhits? a (?:creature|target) with\b/i;

export function turnEvents(doc) {
  const out = [];
  for (const e of (doc?.events ?? []).slice(0, doc?.cursor ?? 0).reverse()) {
    if (e.kind === 'combat' && (e.payload?.round != null || e.payload?.started || e.payload?.rounds != null)) break;
    out.push(e);
  }
  return out;
}

export const slotSpent = (doc) => turnEvents(doc).find((e) => e.kind === 'cast' && e.payload?.slotted && !e.payload.reaction)?.label ?? null;

export function hitSpells({ catalog, state, conditionOf, melee }) {
  if (state.combat?.used?.bonus) return [];
  return catalog.spells.flatMap((origin) => origin.spells
    .filter((s) => s.prepared !== false && s.time === 'bonus' && s.mechanics?.damage?.onHit && /ranged/i.test(conditionOf(s) ?? '') !== melee)
    .filter((s) => castWays(catalog, state, s).some((w) => w.left == null || w.left > 0))
    .map((spell) => ({ origin, spell })));
}

const SNEAK = 'Sneak Attack';

export function sneakOn({ attack, mode, doc }) {
  const fits = (attack?.properties ?? []).includes('F') || attack?.range === 'ranged';
  return fits && mode === 'advantage' && !turnEvents(doc).some((e) => e.kind === 'damageRoll' && (e.payload?.effects ?? []).includes(SNEAK));
}

export const sneakEffects = (effects, on) => (on ? effects.map((e) => (e.label === SNEAK && e.part ? { ...e, defaultOn: true } : e)) : effects);

export const struckLast = (doc) => (turnEvents(doc).find((e) => e.kind === 'attack')?.payload?.at ?? []).map((t) => t.key);

export const ridesHit = (entries) => RIDES.test(plainText(entries ?? []));

export function passiveNote(players, vitalsOf, skill, dc) {
  const code = skillCode(skill);
  const known = players.map((p) => ({ name: p.name, score: vitalsOf(p)?.passives?.[code], dim: code === 'prc' ? vitalsOf(p)?.dim : null })).filter((x) => Number.isFinite(x.score));
  if (!known.length) return '';
  const sees = known.filter((x) => x.score >= dc);
  const dim = known.find((x) => x.dim)?.dim;
  const why = dim ? ` ${dim} takes 5 from ${known.every((x) => x.dim) ? 'each' : `${known.filter((x) => x.dim).map((x) => x.name).join(', ')}`}.` : '';
  return (sees.length ? `Notices it: ${sees.map((x) => `${x.name} (${x.score})`).join(', ')}.` : `Nobody linked has it: ${known.map((x) => `${x.name} ${x.score}`).join(', ')}.`) + why;
}

export function letdown({ state, event, clock, you }) {
  const ends = (event.ops ?? []).some((o) => o.op === 'combat' && o.value === null);
  const over = clock && !ends && (event.ops ?? []).some((o) => o.op === 'modifier' && o.remove && (state.modifiers ?? []).some((m) => m.id === o.remove && m.letdown));
  if (!over) return event;
  const until = untilOf({ key: you, name: 'You' }, 'end', clock);
  const slow = makeModifier({ label: 'Lethargy (Haste ended)', speedTimes: 0, until, notes: ['Speed 0 and Incapacitated until the end of your next turn'] });
  const lines = [...(event.payload?.lines ?? []), 'Haste ends: Incapacitated and Speed 0 until the end of your next turn'];
  return { ...event, ops: [...event.ops, { op: 'modifier', add: slow }, { op: 'condition', id: 'incapacitated', level: 1, until }], payload: { ...event.payload, lines } };
}

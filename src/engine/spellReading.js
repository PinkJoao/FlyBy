// =============================================================================
// spellReading: a janela de uma magia em números e passos
// =============================================================================
// O QUE FAZ
//   Lê os campos da magia e a conjuração de quem abre a janela e devolve, sem texto de livro nem tela, o que a janela põe no alto: a linha do
//   que ela é, os números que decidem (já com os de quem lê), os círculos em que o efeito muda e os passos do uso. O que só o texto sabe fica no texto.
//
// FUNÇÕES
//   spellWho(origin, spellcasting, opts): quem lê, a partir de uma origem derivada: { whose, numbers, mod, ability, level, slots, base }.
//   spellReading(raw, opts): { line, tiles, levels, level, when, steps }. `who` é quem lê (ou nada: só o que o livro diz) e `level` o círculo escolhido.
//     `slot` falso é a magia de um item ou de uma criatura: sem espaço na conta, sem Ritual, sem material e sem círculo a escolher.
//   playWho(origin, derived, level): quem lê em Play, de uma origem do catálogo (a conjuração de um item não tem a derivada). creatureWho(stats, group, at): a criatura. Cada tile é { key, value, label, how, tone, tint }; cada passo, { cost, text }.
//   castLevels(raw): os círculos em que um número da magia muda, ou null.
//   areaOf(raw): a área em palavras ("20-foot sphere"), da forma do dado e do tamanho no texto, ou null.
//   rangeTile(raw), durationShort(raw), costOf(raw): o alcance com a área, a duração curta ("10 min") e o gasto do turno.
//   plain(raw), plainOf(entries): o texto corrido, sem as marcações.
//   sumText(number): a conta por extenso ("DC 15 = 8, +3 proficiency, +4 Intelligence").
//   damageAt(raw, level, who): { value, label, tint } do dano no círculo, com o modificador quando o texto o soma.
//   Por dentro: signed(n), cap(s), joined(list), withMod(dice, mod), tight(dice), healAt(raw, level, who), mine(n, book), targetStep(raw), effectSteps(raw, parts).
//
// DECISÕES E ARMADILHAS
//   - Nada por nome de magia, fora dos registros que o jogo já usa para rolar (PROJECTILES, SPELL_TEMP): a janela e a rolagem dizem o mesmo número.
//   - Sem `who`, a janela diz só o que o livro diz: "Dexterity save", nunca uma CD inventada.
//   - "Metade no sucesso" só aparece quando o texto diz; senão o passo manda ler a regra. O dano que vem depois (`damage.later`) também.
//   - O cantrip não tem círculo a escolher: o dado é o do nível de quem lê, e a conta diz em que níveis cresce.
//   - Dois danos no mesmo golpe ("5d6 Fire and 5d6 Radiant") somam no mesmo número; os que vêm em momentos diferentes (Ice Knife) aparecem lado a
//     lado, com a conta dizendo que a regra diz quando; três ou mais (Prismatic Spray) não têm um número: "Varies".
// -----------------------------------------------------------------------------

import { ABILITY, addDice, onSaveOf, spellDamageLines, spellHealLine } from './targetEffects';
import { spellMechanics } from './playCatalog';
import { projectileCount, spellTempFormula } from './playCast';
import { spellNumbers } from './spellStats';
import { castingTimeLabel, isConcentration, isRitual, materialText, schoolName } from './spells';

const FULL = Object.fromEntries(Object.entries(ABILITY).map(([full, k]) => [k, full[0].toUpperCase() + full.slice(1)]));
const SHAPES = { S: 'sphere', N: 'cone', C: 'cube', L: 'line', Y: 'cylinder', R: 'circle', H: 'hemisphere', Q: 'square', E: 'emanation' };
const COSTS = { action: 'action', bonus: 'bonus', reaction: 'reaction' };

const signed = (n) => (n >= 0 ? `+${n}` : String(n));
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const joined = (list) => (list.length < 3 ? list.join(' and ') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
const tight = (dice) => String(dice).replace(/\s*([+-])\s*/g, '$1');
const withMod = (dice, mod) => (mod ? `${dice}${mod > 0 ? '+' : '-'}${Math.abs(mod)}` : dice);

/** O texto corrido de uma lista de entradas, sem as marcações. */
export function plainOf(entries) {
  return JSON.stringify(entries ?? []).replace(/[{]@\w+ ([^|}]*)[^}]*[}]/g, '$1').replace(/ \[Area of Effect\]/g, '');
}

const plain = (raw) => plainOf(raw?.entries);

/** Quem lê a janela, a partir de uma origem de conjuração. */
export function spellWho(origin, spellcasting, { level = 1, prof = 2, whose = 'your' } = {}) {
  if (!origin) return null;
  const slots = Object.entries(spellcasting?.slots ?? {}).filter(([, n]) => n > 0).map(([k]) => Number(k));
  const pact = spellcasting?.pactSlots?.slots ? spellcasting.pactSlots.level : 0;
  return { whose, numbers: spellNumbers(origin, prof), mod: origin.abilityMod ?? null, ability: origin.ability ?? null, level, slots: Math.max(0, pact, ...slots) };
}

/** Quem lê em Play, de uma origem do catálogo. */
export function playWho(origin, derived, level = 1) {
  if (!origin) return null;
  const source = (derived?.spellcasting?.origins ?? []).find((o) => o.key === origin.key);
  if (source) return spellWho({ ...source, saveDc: origin.saveDc, attackBonus: origin.attackBonus }, derived.spellcasting, { level, prof: derived.proficiencyBonus });
  return {
    whose: "the item's",
    numbers: [['dc', origin.saveDc], ['atk', origin.attackBonus]].filter(([, v]) => v != null).map(([key, value]) => ({ key, value, parts: [] })),
    mod: origin.abilityMod ?? null, ability: origin.ability ?? null, level, slots: 9,
  };
}

/** Uma criatura que lança a magia no círculo `at`. */
export function creatureWho(stats, group, at = 0) {
  const mod = group.ability ? stats?.mods?.[group.ability] ?? 0 : null;
  const parts = [{ key: 'prof', value: stats?.pb ?? 0 }, ...(group.ability ? [{ key: group.ability, value: mod }] : [])];
  const base = (stats?.pb ?? 0) + (mod ?? 0);
  const numbers = [];
  if (group.dc != null) numbers.push({ key: 'dc', value: group.dc, parts: group.dc === 8 + base ? [{ key: 'base', value: 8 }, ...parts] : [] });
  if (group.attack != null) numbers.push({ key: 'atk', value: group.attack, parts: group.attack === base ? parts : [] });
  const name = String(stats?.name ?? 'creature');
  return { whose: `the ${name}${name.endsWith('s') ? "'" : "'s"}`, numbers, mod, ability: group.ability ?? null, level: 1, slots: 9, at };
}

/** A conta por extenso de um número com parcelas. */
export function sumText(number) {
  if (!number?.parts?.length) return null;
  const parts = number.parts.filter((p) => p.value).map((p) => {
    if (p.key === 'base') return String(p.value);
    const name = p.label ?? (p.key === 'prof' ? 'proficiency' : p.key === 'items' ? (p.sources?.length ? p.sources.join(', ') : 'items') : FULL[p.key] ?? p.key);
    return `${signed(p.value)} ${name}`;
  });
  return `${number.key === 'dc' ? number.value : signed(number.value)} = ${parts.join(', ')}.`;
}

/** Os círculos em que um número da magia muda, ou null. */
export function castLevels(raw) {
  if (!(raw?.level > 0)) return null;
  const m = spellMechanics(raw, 1);
  const grows = (m.upcast && (m.damage?.dice || m.heal)) || (projectileCount(raw, raw.level)?.count ?? 0) !== (projectileCount(raw, 9)?.count ?? 0) || spellTempFormula(raw, raw.level) !== spellTempFormula(raw, 9);
  return grows ? Array.from({ length: 10 - raw.level }, (_, i) => raw.level + i) : null;
}

/** O dano no círculo, com o modificador quando o texto o soma, ou null. */
export function damageAt(raw, level, who = null) {
  const m = spellMechanics(raw, who?.level ?? 1);
  const lines = spellDamageLines(raw, level, who?.level ?? 1).filter((l) => l.dice);
  if (!lines.length) return null;
  const mod = m.damage.addMod ? who?.mod ?? 0 : 0;
  const options = lines[0].typeOptions;
  const together = lines.filter((l, i) => !i || l.joined);
  const apart = lines.filter((l, i) => i && !l.joined);
  const varies = lines.length > 2 && apart.length > 0;
  const first = together.map((l, i) => tight(i ? l.dice : withMod(l.dice, mod))).join(' + ');
  const types = lines.map((l) => cap(l.type)).filter(Boolean);
  return {
    value: varies ? 'Varies' : [first, ...apart.map((l) => tight(l.dice))].join(', '),
    label: varies ? 'damage' : options ? 'type of your choice' : apart.length ? types.join(', ') : joined(types),
    options: options ?? null,
    addMod: !!m.damage.addMod,
    later: !!m.damage.later || varies,
    apart: apart.length > 0,
    varies,
    tint: options || varies ? null : lines[0].type || null,
  };
}

/** A cura no círculo, ou null. */
function healAt(raw, level, who) {
  const line = spellHealLine(raw, level);
  if (!line) return null;
  const adds = / \+ spellcasting modifier$/.test(line.dice);
  const dice = line.dice.replace(/ \+ spellcasting modifier$/, '');
  return { value: withMod(dice, adds ? who?.mod ?? 0 : 0), adds, fixed: !/d/.test(dice) };
}

/** A área em palavras, da forma do dado e do tamanho no texto. */
export function areaOf(raw) {
  const r = raw?.range;
  if (r?.type && !['point', 'special'].includes(r.type)) return r.distance?.type === 'feet' ? `${r.distance.amount}-foot ${r.type === 'radius' ? 'radius' : r.type}` : null;
  const shapes = (raw?.areaTags ?? []).filter((t) => SHAPES[t]);
  if (!shapes.length) return null;
  const text = plain(raw);
  let best = null;
  for (const t of shapes) {
    const re = 'SYR'.includes(t) ? /(\d+)[- ]foot[- ]radius/i : t === 'L' ? /(\d+)[- ]f(?:oo|ee)t[- ](?:long|line)|line [^.]{0,30}?(\d+) feet long/i : new RegExp(`(\\d+)[- ]foot(?:[- ]square)?[- ]${SHAPES[t]}`, 'i');
    const hit = text.match(re);
    if (hit && (!best || hit.index < best.index)) best = { index: hit.index, text: `${hit[1] ?? hit[2]}-foot ${SHAPES[t]}` };
  }
  return best?.text ?? null;
}

/** O alcance e a área: { value, label, how }. */
export function rangeTile(raw) {
  const r = raw?.range;
  const d = r?.distance ?? {};
  const area = areaOf(raw);
  const single = !area && !!raw?.areaTags?.includes('ST') && !raw.areaTags.includes('MT');
  if (r?.type === 'special') return { value: 'Special', label: 'range', how: 'The rule says where it reaches.' };
  if (r?.type && r.type !== 'point') {
    const around = ['emanation', 'radius', 'sphere'].includes(r.type);
    return { value: `${d.amount} ${d.type === 'miles' ? (d.amount === 1 ? 'mile' : 'miles') : 'ft'}`, label: around ? 'around you' : `${r.type} from you`, how: around ? 'It starts on you and reaches this far.' : `The ${r.type} starts on you.` };
  }
  if (d.type === 'self') return { value: 'Self', label: area ?? 'you', how: area ? 'It starts on you.' : 'It affects you.' };
  if (d.type === 'touch') return { value: 'Touch', label: area ?? (single ? 'one target' : 'range'), how: 'You need to touch the target.' };
  if (d.type === 'sight' || d.type === 'unlimited') return { value: cap(d.type), label: area ?? 'range', how: d.type === 'sight' ? 'Anywhere you can see.' : 'It has no limit of distance.' };
  return {
    value: `${d.amount} ${d.type === 'miles' ? (d.amount === 1 ? 'mile' : 'miles') : 'ft'}`,
    label: area ?? (single ? 'one target' : 'range'),
    how: area ? `The distance to the point, then the size of the area: ${area}.` : 'How far from you the target can be.',
  };
}

/** A duração curta ("10 min", "1 round"), ou null na instantânea. */
export function durationShort(raw) {
  const d = raw?.duration?.[0];
  if (d?.type === 'permanent') return 'Until dispelled';
  if (d?.type === 'special') return 'Special';
  if (d?.type !== 'timed' || !d.duration) return null;
  const n = d.duration.amount ?? 1;
  return d.duration.type === 'minute' ? `${n} min` : `${n} ${d.duration.type}${n > 1 ? 's' : ''}`;
}

/** O gasto do turno: { cost, label }; `cost` só na ação, na bônus e na reação. */
export function costOf(raw) {
  const t = raw?.time?.[0];
  return { cost: COSTS[t?.unit] ?? null, label: COSTS[t?.unit] ? castingTimeLabel(raw).replace(/^1 /, '') : castingTimeLabel(raw) };
}

/** O primeiro passo: o que custa e onde mira. */
function targetStep(raw) {
  const r = raw.range;
  const d = r?.distance ?? {};
  const far = d.type === 'feet' ? `${d.amount} feet` : d.type === 'miles' ? `${d.amount} mile${d.amount === 1 ? '' : 's'}` : null;
  const area = areaOf(raw);
  if (!r || r.type === 'special') return 'Cast it where the rule says.';
  if (r.type !== 'point') return `Cast it: ${/^[aeiou8]/i.test(area ?? '') ? 'an' : 'a'} ${area ?? r.type}, starting on you.`;
  if (d.type === 'self') return 'Cast it on yourself.';
  if (d.type === 'touch') return 'Touch the target.';
  if (area) return far ? `Choose a point within ${far}: the area is a ${area}.` : `Choose a point ${d.type === 'sight' ? 'you can see' : 'anywhere'}: the area is a ${area}.`;
  const what = raw.areaTags?.includes('MT') ? 'the targets' : 'a target';
  return far ? `Choose ${what} within ${far}.` : `Choose ${what}${d.type === 'sight' ? ' you can see' : ''}.`;
}

/** Os passos do efeito: o que se rola e o que acontece. */
function effectSteps(raw, { damage, heal, temp, shots, dc, atk, save }) {
  const out = [];
  const hurt = !damage ? null : damage.varies ? 'as the rule lists it' : `${damage.value} ${damage.options ? 'damage of the type you choose' : `${damage.label} damage`}`;
  const later = damage?.varies ? 'The rule lists the damage of each part.' : damage?.apart ? `The damage, ${hurt}, comes in two moments: the rule says when.` : damage?.later ? `The damage, ${hurt}, comes when the rule says.` : null;
  const each = shots ? ` for each ${shots.noun}` : '';
  if (raw.spellAttack?.length) {
    out.push(`Roll to hit${shots && shots.count > 1 ? `, once${each}` : ''}: 1d20${atk ? ` ${signed(atk.value).replace(/^([+-])/, '$1 ')}` : ' plus the spell attack bonus'}.`);
    if (hurt) out.push(later ?? `On a hit: ${hurt}.`);
  } else if (save) {
    out.push(`The target rolls a ${save} save against ${dc ? `DC ${dc.value}` : 'the spell save DC'}.`);
    if (hurt && !later) out.push(onSaveOf(raw) === 'half' ? `Failed: ${hurt}. Succeeded: half.` : `Failed: ${hurt}.`);
    else if (hurt) out.push(later);
  } else if (hurt) out.push(later ?? (shots ? `Each ${shots.noun} deals ${hurt}.` : `The damage is ${hurt}, as the rule says.`));
  if (heal) out.push(`${heal.fixed ? 'It restores' : 'Roll'} ${heal.value} Hit Points${heal.fixed ? '' : ' to restore'}.`);
  if (temp) out.push(`You gain ${temp} Temporary Hit Points.`);
  return out;
}

/** A janela da magia. */
export function spellReading(raw, { who = null, level = null, slot = true } = {}) {
  const levels = castLevels(raw);
  const at = levels ? Math.min(9, Math.max(raw.level, level ?? raw.level)) : raw.level;
  const paid = slot ? `With a level ${at} slot.` : `At level ${at}.`;
  const number = (key) => who?.numbers?.find((n) => n.key === key) ?? null;
  const [dc, atk] = [number('dc'), number('atk')];
  const damage = damageAt(raw, at, who);
  const heal = healAt(raw, at, who);
  const temp = spellTempFormula(raw, at)?.replace(/\s*\+\s*/g, '+') ?? null;
  const shots = projectileCount(raw, at, who?.level ?? 1);
  const abilities = (raw.savingThrow ?? []).map((a) => cap(a));
  const save = raw.spellAttack?.length || !abilities.length ? null : abilities.join(' or ');
  const tiles = [];
  const mine = (n, book) => (n ? sumText(n) ?? `${cap(who.whose)} own number for this spell.` : book);
  if (raw.spellAttack?.length) {
    const kind = raw.spellAttack[0] === 'M' ? 'Melee' : 'Ranged';
    tiles.push(atk
      ? { key: 'attack', value: signed(atk.value), label: 'to hit', how: `${mine(atk)} A ${kind.toLowerCase()} spell attack.` }
      : { key: 'attack', value: kind, label: 'spell attack', how: 'Roll 1d20 plus the spell attack bonus of who casts it.' });
  } else if (save) {
    tiles.push(dc
      ? { key: 'save', value: `DC ${dc.value}`, label: `${save} save`, how: mine(dc) }
      : { key: 'save', value: save.length > 12 ? 'Save' : save, label: save.length > 12 ? save : 'saving throw', how: 'The target rolls 1d20 plus this save against the spell save DC of who casts it.' });
  }
  if (damage) {
    const grows = raw.level === 0 && slot ? ' It grows at character levels 5, 11 and 17.' : '';
    const adds = damage.addMod ? (who?.mod ? ` The ${signed(who.mod)} is ${who.whose} ${FULL[who.ability] ?? 'spellcasting'} modifier.` : ' Add the spellcasting ability modifier.') : '';
    tiles.push({
      key: 'damage', value: damage.value, label: shots && shots.count > 1 ? `${damage.label}, ${shots.count} ${shots.noun}s` : damage.label, tint: damage.tint,
      how: damage.varies ? 'Each part of the spell has its own damage: read the rule.' : `${damage.apart ? 'In two moments: the rule says when. ' : ''}${damage.options ? `Choose ${damage.options.slice(0, -1).map(cap).join(', ')} or ${cap(damage.options.at(-1))}.` : raw.level === 0 ? (slot ? `At ${who ? `level ${who.level}` : 'level 1'}.` : 'As it is cast here.') : paid}${grows}${shots && shots.count > 1 ? ` That is for each ${shots.noun}.` : ''}${adds}`,
    });
  }
  if (heal) tiles.push({ key: 'heal', value: heal.value, label: 'Hit Points back', tint: 'heal', how: `${paid}${heal.adds ? (who?.mod ? ` The ${signed(who.mod)} is ${who.whose} ${FULL[who.ability] ?? 'spellcasting'} modifier.` : ' Add the spellcasting ability modifier.') : ''}` });
  if (temp) tiles.push({ key: 'temp', value: temp, label: 'Temporary Hit Points', how: paid });
  tiles.push({ key: 'range', ...rangeTile(raw) });
  const lasts = durationShort(raw);
  if (lasts && tiles.length < 4) tiles.push({ key: 'duration', value: lasts, label: isConcentration(raw) ? 'Concentration' : 'duration', how: isConcentration(raw) ? 'Up to this long. Another Concentration spell ends it, and damage may break it.' : 'How long it lasts.' });
  if (slot && isRitual(raw) && tiles.length < 4) tiles.push({ key: 'ritual', value: 'Ritual', label: 'no slot', tone: 'ok', how: 'Cast as a Ritual, it takes 10 minutes more and spends no spell slot.' });

  const long = lasts?.replace(/^(\d+) min$/, (_, n) => `${n} minute${n === '1' ? '' : 's'}`);
  const cost = costOf(raw);
  const trigger = raw.time?.[0]?.condition;
  const steps = [{ cost: cost.cost, text: `${cost.cost ? '' : `Take ${cost.label.toLowerCase()} to cast it. `}${targetStep(raw)}` }];
  if (trigger) steps.unshift({ cost: 'reaction', text: `It is a Reaction, ${plainOf([trigger]).slice(2, -2)}.` });
  if (trigger) steps[1].cost = null;
  steps.push(...effectSteps(raw, { damage, heal, temp, shots, dc, atk, save }).map((text) => ({ cost: null, text })));
  if (lasts) steps.push({ cost: null, text: isConcentration(raw) ? `It lasts up to ${long}, while you concentrate.` : lasts === 'Special' ? 'The rule says how long it lasts.' : `It lasts ${lasts === 'Until dispelled' ? 'until dispelled' : long}.` });
  if (slot && isRitual(raw)) steps.push({ cost: null, text: 'With 10 minutes more, cast it as a Ritual and keep the slot.' });
  const m = raw.components?.m;
  if (slot && m && typeof m === 'object' && (m.cost || m.consume)) steps.push({ cost: null, text: `You need ${plainOf([materialText(raw)]).slice(2, -2)}.${m.consume === true && !/consume/i.test(materialText(raw)) ? ' The spell consumes it.' : ''}` });

  return {
    line: raw.level === 0 ? `${schoolName(raw.school)} cantrip` : `Level ${raw.level} ${schoolName(raw.school)}`,
    tiles,
    levels: levels && slot ? levels.map((n) => ({ value: n, far: !!who && n > (who.slots ?? 9) })) : null,
    level: at,
    when: [cost.label, isConcentration(raw) ? `Concentration, ${lasts}` : lasts].filter(Boolean),
    cost: cost.cost,
    steps,
  };
}

export { FULL as ABILITY_NAME, addDice };

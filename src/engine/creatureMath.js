// =============================================================================
// creatureMath: os números de um bloco que seguem de outros (o atributo, o ND), e o ajuste por ND
// =============================================================================
// O QUE FAZ
//   Mudar a Força ou o ND de um monstro diz o que mais muda (DDL-0471): os PV pelos dados de vida e a Constituição, as salvaguardas,
//   as perícias, o ataque, o dano e a CD de cada linha, a CD das magias. O que o bloco não faz pela regra fica como está, "fixed".
//   E `scaleChanges` leva o monstro a outro ND pelas medianas dos monstros CARREGADOS: nenhum número de livro mora aqui.
//
// FUNÇÕES
//   linesOf(raw, patch): cada linha viva `{ id, field, item }`, já com as mudanças.
//   lineAbility(item, stats, chosen): o atributo que a linha segue: o escolhido pelo mestre, ou o adivinhado; null se nenhum bate.
//   formulaConst(formula), withConst(formula, n), withDice(formula, n): a parte fixa de "2d6 + 3", e a fórmula com outra, ou outros dados.
//   recalc(raw, patch, { scores, cr }): `{ changes, fixed }` ao trocar atributos e ND; cada mudança é `{ id, label, from, to, path, value }`.
//   applyChanges(patch, changes): o patch com elas.
//   crMedians(list): as medianas por ND `{ hp, ac, hit, dc, damage }` de um bestiário; medianAt(table, cr): as de um ND, ou do vizinho.
//   scaleChanges(raw, patch, cr, table): `{ scores, changes, fixed }` para outro ND.
//   numbersOf(raw, next), casterAbility(raw), hpParts(raw), spellChange(...), damageTotal(item), median(list), crNumber(cr), signed(n): as peças.
//
// DECISÕES E ARMADILHAS
//   - Medido nos 503 monstros de 2024: PV por dados + CON 100%, salvaguardas 100%, ataque = mod + PB 99,8%, dano com o mesmo mod 96,7%,
//     CD 94,3%. Por isso a regra manda, e a linha fora dela nunca é tocada.
//   - 36% dos ataques têm dois atributos com o mesmo modificador: a adivinhação segue o tipo (corpo a corpo FOR, à distância DES, sopro
//     CON, magia o atributo dela), e a janela da linha a mostra e deixa trocar (`items[id].ability`; 'none' é "não segue nenhum").
//   - O ajuste por ND sobe os ATRIBUTOS que as linhas seguem, e o resto vem pela regra: o monstro continua recalculável depois.
// -----------------------------------------------------------------------------

import { abilityName } from './abilityNames';
import { PATCH_FIELDS, SCORES, applyCreaturePatch, averageOf, bareName, crOf, patchSet, slotsOf, tagValue } from './creaturePatch';
import { SKILL_NAME_TO_CODE } from './classData';
import { SKILL_ABILITY } from './proficiency';
import { abilityMod, crPb, parseAction } from './creature';
import { groupNumbers, withNumbers } from './creatureSpellEdit';

/** "+4" ou "-1". */
const signed = (n) => (n >= 0 ? `+${n}` : String(n));
const NAME = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };

/** O atributo com que o bloco conjura, ou null. */
export const casterAbility = (raw) => raw?.spellcasting?.find((sc) => sc.ability)?.ability ?? null;

/** As linhas vivas do bloco. */
export function linesOf(raw, patch = {}) {
  const shown = applyCreaturePatch(raw, patch);
  return PATCH_FIELDS.flatMap(([field]) => slotsOf(raw, field, patch).filter((s) => !s.removed).map((s, i) => ({ id: s.id, field, item: shown?.[field]?.[i] ?? s.item })));
}

/** A parte fixa de uma fórmula: 3 em "2d6 + 3", 0 em "2d6"; null quando a fórmula é outra coisa. */
export function formulaConst(formula) {
  const m = String(formula ?? '').replace(/\s+/g, '').match(/^\d+d\d+([+-]\d+)?$/);
  return m ? Number(m[1] ?? 0) : null;
}

/** A fórmula com outra parte fixa. */
export function withConst(formula, n) {
  const dice = String(formula).match(/\d+d\d+/)[0];
  return n ? `${dice} ${n > 0 ? '+' : '-'} ${Math.abs(n)}` : dice;
}

/** A fórmula com outra quantidade de dados. */
export const withDice = (formula, n) => String(formula).replace(/\d+(?=d\d)/, String(Math.max(1, n)));

/** O atributo que uma linha segue, ou null. */
export function lineAbility(item, stats, chosen = null) {
  if (chosen) return chosen === 'none' ? null : chosen;
  const act = parseAction(item);
  const hit = tagValue(item, 'hit');
  const dc = tagValue(item, 'dc');
  const base = act.attack && hit != null ? hit : dc != null ? dc - 8 : null;
  if (base == null) return null;
  const caster = stats.caster;
  const breath = act.recharge || act.perDay || /Cone|Line|Emanation|Sphere|Poisoned/.test(JSON.stringify(item.entries ?? []));
  const order = act.attack && hit != null
    ? act.attack.kind === 'ranged' ? ['dex', caster, 'str'] : act.attack.kind === 'melee' ? ['str', 'dex', caster] : ['str', 'dex', caster]
    : [breath ? 'con' : caster, caster, 'str', 'con', 'dex', 'cha', 'wis', 'int'];
  const rest = ['int', 'wis', 'cha', 'con'];
  return [...order, ...rest].find((a) => a && stats.mods[a] + stats.pb === base) ?? null;
}

/** Os dados de vida do bloco em partes, ou null quando não seguem a regra. */
function hpParts(raw, conMod) {
  const m = String(raw?.hp?.formula ?? '').replace(/\s+/g, '').match(/^(\d+)d(\d+)([+-]\d+)?$/);
  if (!m || raw.hp.average !== averageOf(raw.hp.formula) || Number(m[3] ?? 0) !== Number(m[1]) * conMod) return null;
  return { n: Number(m[1]), die: Number(m[2]) };
}

/** A CD e o ataque de cada grupo de conjuração, na regra. */
function spellChange(raw, before, after) {
  let list = raw.spellcasting ?? [];
  const from = [];
  const to = [];
  const fixed = [];
  list.forEach((sc, gi) => {
    const own = JSON.stringify(sc.headerEntries ?? []);
    if (!/[{]@(dc|hit) /.test(own)) return;
    const ability = sc.ability ?? casterAbility(raw);
    const { dc, hit } = groupNumbers(list, gi);
    const was = before.mods[ability] + before.pb;
    const now = after.mods[ability] + after.pb;
    const next = { ...(dc === 8 + was ? { dc: 8 + now } : {}), ...(hit === was ? { hit: now } : {}) };
    if (!ability || !Object.keys(next).length) {
      fixed.push(bareName(sc.name ?? 'Spellcasting'));
      return;
    }
    if (was === now) return;
    from.push([next.dc && `DC ${dc}`, next.hit != null && signed(hit)].filter(Boolean).join(', '));
    to.push([next.dc && `DC ${next.dc}`, next.hit != null && signed(next.hit)].filter(Boolean).join(', '));
    list = withNumbers(list, gi, next);
  });
  return { change: from.length ? { id: 'spells', label: 'Spells', from: from.join('; '), to: to.join('; '), path: ['spellcasting'], value: list } : null, fixed };
}

/** Os números do bloco que a regra usa. */
function numbersOf(raw, { scores = {}, cr } = {}) {
  const mods = Object.fromEntries(SCORES.map((k) => [k, abilityMod(scores[k] ?? raw[k] ?? 10)]));
  return { mods, pb: crPb(cr ?? crOf(raw)), caster: casterAbility(raw) };
}

/**
 * O que muda no bloco com outros atributos ou outro ND.
 * @param {object} raw o bloco do bestiário; @param {object} patch as mudanças de hoje
 * @param {{ scores?: Record<string, number>, cr?: string }} next
 * @returns {{ changes: object[], fixed: string[] }}
 */
export function recalc(raw, patch, next) {
  const shown = applyCreaturePatch(raw, patch);
  const before = numbersOf(shown);
  const after = numbersOf(shown, next);
  const changes = [];
  const fixed = [];
  const put = (id, label, from, to, path, value) => String(from) !== String(to) && changes.push({ id, label, from: String(from), to: String(to), path, value });

  if (before.mods.con !== after.mods.con && shown.hp?.average != null) {
    const p = hpParts(shown, before.mods.con);
    if (p) {
      const formula = withConst(shown.hp.formula, p.n * after.mods.con);
      const average = Math.max(1, averageOf(formula));
      put('hp', 'Hit points', shown.hp.average, average, ['hp'], { average, formula });
    } else fixed.push('Hit points');
  }
  const acNow = typeof shown.ac?.[0] === 'number' ? shown.ac[0] : shown.ac?.[0]?.ac;
  if (before.mods.dex !== after.mods.dex && acNow != null) {
    if (acNow === 10 + before.mods.dex) put('ac', 'Armor class', acNow, 10 + after.mods.dex, ['ac'], 10 + after.mods.dex);
    else fixed.push('Armor class');
  }
  const bonuses = (key, label, abilityOf) => {
    const values = {};
    const moved = [];
    for (const [k, v] of Object.entries(shown[key] ?? {})) {
      const a = abilityOf(k);
      const n = Number(String(v).replace(/[^-\d]/g, ''));
      if (!a) continue;
      const times = [1, 2].find((x) => n === before.mods[a] + x * before.pb);
      values[k] = times ? after.mods[a] + times * after.pb : n;
      if (values[k] !== n) moved.push([k, n, values[k]]);
      else if (!times && (before.mods[a] !== after.mods[a] || before.pb !== after.pb)) fixed.push(`${k.replace(/^./, (c) => c.toUpperCase())} ${label}`);
    }
    const name = (k) => (key === 'save' ? abilityName(k) : k.replace(/(^|\s)\w/g, (c) => c.toUpperCase()));
    if (moved.length) put(key, key === 'save' ? 'Saving throws' : 'Skills', moved.map(([k, n]) => `${name(k)} ${signed(n)}`).join(', '), moved.map(([k, , n]) => `${name(k)} ${signed(n)}`).join(', '), [key], values);
    return values;
  };
  bonuses('save', 'save', (k) => (SCORES.includes(k) ? k : null));
  const skills = bonuses('skill', 'skill', (k) => SKILL_ABILITY[SKILL_NAME_TO_CODE[k.toLowerCase()]] ?? null);
  if (shown.passive != null) {
    const old = Number(String(shown.skill?.perception ?? before.mods.wis).replace(/[^-\d]/g, ''));
    if (shown.passive === 10 + old) put('passive', 'Passive Perception', shown.passive, 10 + (skills.perception ?? after.mods.wis), ['passive'], 10 + (skills.perception ?? after.mods.wis));
  }
  for (const { id, item } of linesOf(raw, patch)) {
    const hit = tagValue(item, 'hit');
    const dc = tagValue(item, 'dc');
    const damage = tagValue(item, 'damage');
    const name = bareName(item.name);
    if (hit == null && dc == null) continue;
    const a = lineAbility(item, before, patch?.items?.[id]?.ability);
    if (!a) {
      fixed.push(name);
      continue;
    }
    const was = before.mods[a] + before.pb;
    const now = after.mods[a] + after.pb;
    if (hit != null) {
      if (hit === was) put(`${id}:hit`, `${name}: to hit`, signed(hit), signed(now), ['items', id, 'hit'], now);
      else fixed.push(`${name}: to hit`);
    }
    if (dc != null) {
      if (dc === 8 + was) put(`${id}:dc`, `${name}: DC`, dc, 8 + now, ['items', id, 'dc'], 8 + now);
      else if (hit == null) fixed.push(`${name}: DC`);
    }
    if (hit != null && damage && before.mods[a] !== after.mods[a]) {
      if (formulaConst(damage) != null && formulaConst(damage) === before.mods[a]) {
        const formula = withConst(damage, after.mods[a]);
        put(`${id}:damage`, `${name}: damage`, damage, formula, ['items', id, 'damage'], formula);
      } else if (formulaConst(damage) !== 0) fixed.push(`${name}: damage`);
    }
  }
  const spells = spellChange(shown, before, after);
  if (spells.change) changes.push(spells.change);
  if (JSON.stringify(before) !== JSON.stringify(after)) fixed.push(...spells.fixed);
  return { changes, fixed: [...new Set(fixed)] };
}

/** O patch com as mudanças. */
export const applyChanges = (patch, changes) => changes.reduce((p, c) => patchSet(p, c.path, c.value), patch ?? {});

/** A mediana de uma lista. */
function median(list) {
  if (!list.length) return null;
  const s = [...list].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** O ND como número. */
const crNumber = (cr) => (String(cr).includes('/') ? 1 / Number(String(cr).split('/')[1]) : Number(cr));

/** O dano médio de uma linha, somando os pedaços dela. */
const damageTotal = (item) => parseAction(item).damage.filter((d) => !d.condition).reduce((n, d) => n + (averageOf(d.formula) ?? 0), 0);

/**
 * As medianas por ND de um bestiário carregado.
 * @returns {Map<number, { hp: number, ac: number, hit: number|null, dc: number|null, damage: number|null }>}
 */
export function crMedians(list) {
  const by = new Map();
  for (const m of list ?? []) {
    if (m.cr == null || m.summonedBySpell || m.summonedByClass || m.hp?.average == null) continue;
    const cr = crNumber(crOf(m));
    if (!Number.isFinite(cr)) continue;
    const row = by.get(cr) ?? { hp: [], ac: [], hit: [], dc: [], damage: [] };
    const ac = typeof m.ac?.[0] === 'number' ? m.ac[0] : m.ac?.[0]?.ac;
    row.hp.push(m.hp.average);
    if (ac != null) row.ac.push(ac);
    for (const a of m.action ?? []) {
      const hit = tagValue(a, 'hit');
      const dc = tagValue(a, 'dc');
      if (hit != null) row.hit.push(hit);
      if (dc != null) row.dc.push(dc);
      const total = hit != null ? damageTotal(a) : 0;
      if (total) row.damage.push(total);
    }
    by.set(cr, row);
  }
  return new Map([...by].filter(([, r]) => r.hp.length >= 3).map(([cr, r]) => [cr, Object.fromEntries(Object.entries(r).map(([k, v]) => [k, median(v)]))]));
}

/** As medianas de um ND: as dele, ou a reta entre os vizinhos que têm. */
export function medianAt(table, cr) {
  const x = crNumber(cr);
  const keys = [...table.keys()].sort((a, b) => a - b);
  const one = (key) => {
    const have = keys.filter((k) => table.get(k)[key] != null);
    if (!have.length) return null;
    const lo = [...have].reverse().find((k) => k <= x) ?? have[0];
    const hi = have.find((k) => k >= x) ?? have[have.length - 1];
    const [a, b] = [table.get(lo)[key], table.get(hi)[key]];
    return hi === lo ? a : a + ((b - a) * (x - lo)) / (hi - lo);
  };
  return Object.fromEntries(['hp', 'ac', 'hit', 'dc', 'damage'].map((k) => [k, one(k)]));
}

/**
 * O monstro noutro ND, pelas medianas do bestiário.
 * @param {object} raw; @param {object} patch; @param {string} cr o ND novo; @param {Map} table crMedians(lista)
 * @returns {{ changes: object[], fixed: string[] }}
 */
export function scaleChanges(raw, patch, cr, table) {
  const shown = applyCreaturePatch(raw, patch);
  const now = medianAt(table, crOf(shown));
  const then = medianAt(table, cr);
  const before = numbersOf(shown);
  const up = crNumber(cr) > crNumber(crOf(shown));
  const step = Math.round((then.hit ?? 0) - (now.hit ?? 0)) - (crPb(cr) - before.pb);
  const raise = up ? Math.max(0, step) : Math.min(0, step);
  const lines = linesOf(raw, patch);
  const main = new Set([...lines.map((l) => lineAbility(l.item, before, patch?.items?.[l.id]?.ability)), before.caster].filter(Boolean));
  const scores = raise ? Object.fromEntries([...main].map((a) => [a, Math.min(30, Math.max(1, (shown[a] ?? 10) + raise * 2))])) : {};
  const { changes, fixed } = recalc(raw, patch, { scores, cr });
  const out = [{ id: 'cr', label: 'Challenge rating', from: crOf(shown), to: String(cr), path: ['cr'], value: String(cr) }];
  for (const [a, v] of Object.entries(scores)) if (v !== shown[a]) out.push({ id: a, label: NAME[a], from: String(shown[a] ?? 10), to: String(v), path: ['scores', a], value: v });
  const conMod = abilityMod(scores.con ?? shown.con);
  const p = hpParts(shown, before.mods.con);
  if (shown.hp?.average != null && now.hp && then.hp) {
    const target = Math.max(1, Math.round((shown.hp.average * then.hp) / now.hp));
    const dice = p && Math.max(1, Math.round(target / Math.max(0.5, (p.die + 1) / 2 + conMod)));
    const formula = p && withConst(`${dice}d${p.die}`, dice * conMod);
    const average = p ? Math.max(1, averageOf(formula)) : target;
    out.push({ id: 'hp', label: 'Hit points', from: String(shown.hp.average), to: String(average), path: ['hp'], value: p ? { average, formula } : { average } });
  }
  const ac = typeof shown.ac?.[0] === 'number' ? shown.ac[0] : shown.ac?.[0]?.ac;
  const acTo = ac + Math.round((then.ac ?? 0) - (now.ac ?? 0));
  if (ac != null && acTo !== ac) out.push({ id: 'ac', label: 'Armor class', from: String(ac), to: String(acTo), path: ['ac'], value: acTo });
  const ratio = now.damage && then.damage ? then.damage / now.damage : 1;
  const changed = new Map(changes.map((c) => [c.id, c]));
  for (const { id, item } of lines) {
    const damage = tagValue(item, 'damage');
    if (!damage) continue;
    const formula = changed.get(`${id}:damage`)?.value ?? damage;
    const [, n, die] = formula.match(/^(\d+)d(\d+)/) ?? [];
    if (!n || formulaConst(formula) == null) {
      fixed.push(`${bareName(item.name)}: damage`);
      continue;
    }
    const others = damageTotal(item) - (averageOf(damage) ?? 0);
    const want = damageTotal(item) * ratio - others - formulaConst(formula);
    const count = Math.max(1, Math.round(want / ((Number(die) + 1) / 2)));
    const next = withDice(formula, up ? Math.max(Number(n), count) : Math.min(Number(n), count));
    if (next !== damage) changed.set(`${id}:damage`, { id: `${id}:damage`, label: `${bareName(item.name)}: damage`, from: damage, to: next, path: ['items', id, 'damage'], value: next });
  }
  return { changes: [...out, ...[...changed.values()].filter((c) => !['hp', 'ac'].includes(c.id))], fixed: [...new Set(fixed)].filter((x) => x !== 'Hit points' && x !== 'Armor class') };
}
